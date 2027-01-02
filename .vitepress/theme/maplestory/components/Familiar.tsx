import React, { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckSquare, Link2, PawPrint, Sparkles, Square } from 'lucide-react';
import { FAMILIAR_UI_ASSETS, resolveFamiliarGradeUi, resolveFamiliarMedia } from '../data/familiarAssets';
import { getTaiwanDate } from '../services/nexonService';
import { formatCrystalExpiry } from '../services/mapleExpiry';
import type { DashboardData, FamiliarInfo, FamiliarOption } from '../types';
import './modals.css';

const slotIds = ['1', '2', '3', 'vip'];
const grades = ['傳說', '罕見', '稀有', '普通'] as const;

// https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=15968（羈絆）
// https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=8420（召喚，含普通與稀有）
// 每列依序為一般、傲天、一般羈絆、傲天羈絆。各欄由傳說往下排，省略不適用的低階。
// 官方另有「特殊」潛能階級，與特殊萌獸不同，不將它併入普通或稀有。
const gradeTable = [
  [/^(STR|DEX|INT|LUK|全屬性|所有屬性|爆擊機?率%)$/i, [20, 10, 8, 2], [25, 12, 10], [4, 2], [5, 3]],
  [/^(物理攻擊力|魔法攻擊力|攻擊力|魔力)$/, [20, 10, 8, 3], [25, 12, 8], [4, 2], [5, 3]],
  [/^Max[HM]P$/i, [300, 150, 100, 25], [500, 200, 150], [40, 20], [50, 30]],
  [/^防禦力$/, [300, 140, 100, 25], [300, 140, 100], [40, 20], [40, 20]],
  [/^最終傷害%$/, [20, 10, 8, 2], [25, 12, 10], [2, 1], [2.5, 1.5]],
  [/^(STR|DEX|INT|LUK|Max[HM]P|物理攻擊力|魔法攻擊力|攻擊力|魔力)%$/i, [14, 5, 4], [20, 8, 5], [4, 2], [5, 3]],
  [/^(全屬性|所有屬性)%$/, [10, 5, 4], [12, 6, 5], [4, 2], [5, 3]],
  [/^防禦力%$/, [14, 5, 4], [14, 5, 4], [3, 1], [3, 1]],
  [/^無視(?:怪物)?防禦率?%$/, [45, 10, 7], [50, 20, 10], [5, 1], [6, 2]],
  [/^加持(?:技能)?持續時間%$/, [50, 30], [55, 40], [5, 3], [6, 4]],
  [/^(增加被動技能等級|被動技能增加)$/, [2, 1], [2, 1], [2, 1], [2, 1]],
  [/^一定秒數內恢復[HM]P$/, [20, 18, 16, 10], [20, 18, 16], [10, 5], [10, 5]],
  [/^依照角色一定的(?:攻擊力|屬性)來追加萌獸攻擊力%$/, [90, 60, 40], [90, 60, 40], [10, 5], [10, 5]],
  [/^攻擊時有一定的?機率恢復[HM]P$/, ['3/50', '3/26', '3/22'], ['3/50', '3/26', '3/22'], ['3/20', '3/10'], ['3/20', '3/10']],
  [/^(中毒|暈眩|緩慢|闇黑|冰結|封印)效果$/, ['12/3', '9/3', '5/3'], ['12/3', '9/3', '5/3'], ['14/3', '10/3'], ['14/3', '10/3']],
] as const;

export function formatFamiliarOption(option: FamiliarOption) {
  const name = option.option_name?.trim() || `選項 ${option.option_no ?? ''}`;
  const label = name.replace(/\s*(?:[（(]\s*[%％]\s*[）)]|[%％]+)$/, '').trim()
    .replace(/^攻擊時有一定的?機率發動一定等級的/, '');
  const raw = option.option_value?.trim().replace(/％/g, '%') || '';
  const pair = raw.match(/^(\d+)%?\s*[/／]\s*(\d+)$/);
  if (pair) {
    const value = label.endsWith('效果') ? `${pair[1]}% 機率 · Lv.${pair[2]}` : `${pair[1]}% 機率 · ${pair[2]}`;
    return { label, value, stat: label, amount: `${pair[1]}/${pair[2]}` };
  }
  const numeric = raw.match(/^([+-]?\d+(?:\.\d+)?)\s*%*$/);
  if (!numeric) return { label, value: raw, stat: label, amount: null };

  const percent = /[%％]/.test(name + raw)
    || /^(最終傷害|爆擊機?率|無視(?:怪物)?防禦率?|加持(?:技能)?持續時間|依照角色一定的(?:攻擊力|屬性)來追加萌獸攻擊力)$/.test(label);
  const unit = percent ? '%' : '';
  const num = Number(numeric[1]);
  // 官方對大量未召喚／無數值效果潛能直接回傳 "0"，不硬印多餘的 "+0"。
  if (num === 0) return { label, value: '', stat: label + unit, amount: 0 };
  const sign = /^[+-]/.test(numeric[1]) || label.endsWith('效果') ? '' : '+';
  return { label, value: sign + numeric[1] + unit, stat: label + unit, amount: num };
}

export function inferFamiliarGrade(card: FamiliarInfo) {
  const bonded = card.summoned_flag !== 'true' && slotIds.includes(card.slot_id?.toLowerCase() ?? '');
  const special = card.familiar_special_flag === 'true';
  const column = bonded ? (special ? 4 : 3) : (special ? 2 : 1);
  let grade: typeof grades[number] | undefined;
  for (const option of card.option ?? []) {
    const { stat, amount } = formatFamiliarOption(option);
    if (amount === null) continue;
    const row = gradeTable.find(([pattern]) => pattern.test(stat.replace(/\s+/g, '')));
    if (!row) continue;
    const match = row[column].findIndex(value => value === amount);
    if (match < 0 || (grade && grade !== grades[match])) return '階級未知';
    grade = grades[match];
  }
  return grade ?? '階級未知';
}

function UiImage({ src, className, fallback }: {
  src?: string | null;
  className?: string;
  fallback?: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  if (!src || failed) return <>{fallback ?? null}</>;
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      aria-hidden="true"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}

function EmptySlotVisual({ isVip, expired }: { isVip: boolean; expired: boolean }) {
  const slotSrc = expired ? FAMILIAR_UI_ASSETS.linkSlotLocked : FAMILIAR_UI_ASSETS.linkSlotEmpty;
  return (
    <div className={`maple-familiar-slot-empty-col ${isVip ? 'is-vip' : ''}`}>
      <div className={`maple-familiar-slot-empty-wrap ${isVip ? 'is-vip' : ''}`}>
        <div className="maple-familiar-slot-empty-stage" aria-hidden="true">
          <UiImage
            src={slotSrc}
            className="maple-familiar-ui-img maple-familiar-slot-empty-bg"
            fallback={(
              <span className={`maple-familiar-slot-empty-fallback ${isVip ? 'is-vip' : ''}`}>
                <PawPrint size={20} />
              </span>
            )}
          />
          {isVip && (
            <UiImage
              src={FAMILIAR_UI_ASSETS.linkSlotVipMark}
              className="maple-familiar-ui-img maple-familiar-slot-vip-mark"
              fallback={<span className="maple-familiar-vip-fallback-tag">VIP</span>}
            />
          )}
        </div>
        <span className="maple-familiar-slot-empty-label">尚未放入萌獸</span>
      </div>
      <div className="maple-familiar-options" aria-hidden="true">
        {[0, 1, 2].map(idx => (
          <div key={idx} className="maple-familiar-option maple-familiar-option-placeholder">
            <span>—</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function FamiliarArt({ src, large = false, cardEdgeUrl, isVip = false }: {
  src: string | null;
  large?: boolean;
  cardEdgeUrl?: string | null;
  isVip?: boolean;
}) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  return (
    <span className={`maple-familiar-art ${large ? 'is-large' : ''} ${isVip ? 'is-vip' : ''}`} aria-hidden="true">
      {status !== 'ready' && <PawPrint size={large ? 44 : 20} />}
      {src && status !== 'failed' && (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          className={`maple-familiar-media-img ${status === 'ready' ? 'is-ready' : ''}`}
          onLoad={() => setStatus('ready')}
          onError={() => setStatus('failed')}
        />
      )}
      {!large && cardEdgeUrl && (
        <UiImage src={cardEdgeUrl} className="maple-familiar-ui-img maple-familiar-card-edge" />
      )}
      {!large && isVip && (
        <UiImage
          src={FAMILIAR_UI_ASSETS.linkSlotVipMark}
          className="maple-familiar-ui-img maple-familiar-card-vip-mark"
          fallback={<span className="maple-familiar-vip-fallback-tag">VIP</span>}
        />
      )}
    </span>
  );
}

function FamiliarOptions({ card }: { card: FamiliarInfo }) {
  if (!card.option?.length) return <span className="maple-familiar-empty block px-2 py-3 text-center text-xs">無萌獸潛能資料</span>;
  return (
    <span className="maple-familiar-options">
      {card.option.slice(0, 3).map((option, index) => {
        const { label, value } = formatFamiliarOption(option);
        return (
          <span key={index} className="maple-familiar-option">
            <span className="maple-familiar-option-label">{label}</span>
            {value && <span className="maple-familiar-option-value">{value}</span>}
          </span>
        );
      })}
    </span>
  );
}

function SpecialSkill({ card }: { card: FamiliarInfo }) {
  return (
    <span className="maple-familiar-special-box">
      <Sparkles size={14} aria-hidden="true" />
      <span>傲天額外技能　{card.skill_name || '無技能資料'}</span>
    </span>
  );
}

interface Preview {
  anchor: HTMLButtonElement;
  card: FamiliarInfo;
  pinned: boolean;
}

type SetPreview = React.Dispatch<React.SetStateAction<Preview | null>>;

function FamiliarDetail({ preview, setPreview }: { preview: Preview; setPreview: SetPreview }) {
  const { anchor, card, pinned } = preview;
  const ref = useRef<HTMLDivElement>(null);
  const media = resolveFamiliarMedia(card.familiar_name, card.look_name);
  const original = card.familiar_name || '未知萌獸';
  const nickname = card.familiar_nickname !== original && card.familiar_nickname;
  const special = card.familiar_special_flag === 'true';
  const grade = inferFamiliarGrade(card);
  const gradeUi = resolveFamiliarGradeUi(grade, special);

  useLayoutEffect(() => {
    const popup = ref.current!;
    const position = () => {
      const rect = anchor.getBoundingClientRect();
      const { width, height } = popup.getBoundingClientRect();
      const vw = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth);
      const vh = window.innerHeight;
      const left = rect.left + (rect.width - width) / 2;
      const top = rect.top >= height + 20 ? rect.top - height - 8 : rect.bottom + 8;
      popup.style.left = `${Math.max(12, Math.min(left, vw - width - 12))}px`;
      popup.style.top = `${Math.max(12, Math.min(top, vh - height - 12))}px`;
    };
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [anchor]);

  useEffect(() => {
    const dismiss = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!anchor.contains(target) && !ref.current?.contains(target)) setPreview(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreview(null);
    };
    document.addEventListener('click', dismiss, true);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('click', dismiss, true);
      document.removeEventListener('keydown', escape);
    };
  }, [anchor, setPreview]);

  return createPortal(
    <div ref={ref} id={`${anchor.id}-detail`} role="tooltip" data-no-glass=""
      className={`maple-familiar-detail ${pinned ? 'is-pinned' : ''} ${special ? 'is-special' : ''}`}>
      <div className="maple-familiar-portrait">
        <FamiliarArt key={media.spriteUrl} src={media.spriteUrl} large />
        <UiImage src={FAMILIAR_UI_ASSETS.tooltipMask} className="maple-familiar-ui-img maple-familiar-tooltip-mask" />
        {gradeUi.symbolUrl && (
          <div className="maple-familiar-symbol-corner">
            <UiImage
              src={gradeUi.symbolUrl}
              className="maple-familiar-ui-img maple-familiar-symbol-img"
              fallback={<span className="maple-familiar-grade" data-grade={grade}>{grade}</span>}
            />
          </div>
        )}
      </div>
      <div className="maple-familiar-identity">
        <strong>{nickname || `「${original}」`}</strong>
        {nickname && <span className="maple-familiar-detail-original">「{original}」</span>}
        {card.look_name && (
          <span className="maple-familiar-appearance-bar">
            <UiImage src={FAMILIAR_UI_ASSETS.tooltipAppearance} className="maple-familiar-ui-img maple-familiar-appearance-bg" />
            <span className="maple-familiar-look">外型：{card.look_name}</span>
          </span>
        )}
        {card.look_name && media.matchedBy === 'name' && <small>此外型尚無圖資，顯示原始萌獸</small>}
        {media.matchedBy === 'none' && <small>尚無圖資</small>}
      </div>
      {gradeUi.tooltipGradeUrl && (
        <div className="maple-familiar-grade-banner">
          <UiImage
            src={gradeUi.tooltipGradeUrl}
            className="maple-familiar-ui-img maple-familiar-grade-banner-img"
            fallback={<span className="maple-familiar-grade-banner-fallback" data-grade={grade}>{special ? `特別萌獸 · ${grade}` : grade}</span>}
          />
        </div>
      )}
      {special && <SpecialSkill card={card} />}
      <FamiliarOptions card={card} />
    </div>,
    document.body,
  );
}

interface EntryProps {
  id: string;
  card: FamiliarInfo;
  compact?: boolean;
  isVip?: boolean;
  expanded: boolean;
  setPreview: SetPreview;
}

// 預覽只重繪開啟與關閉的卡片，即使在「顯示全部」時也不重算整份清單。
const FamiliarEntry = memo(function FamiliarEntry({ id, card, compact, isVip = false, expanded, setPreview }: EntryProps) {
  const original = card.familiar_name || '未知萌獸';
  const name = card.familiar_nickname || original;
  const media = resolveFamiliarMedia(card.familiar_name, card.look_name);
  const linked = card.slot_id?.toLowerCase();
  const special = card.familiar_special_flag === 'true';
  const grade = inferFamiliarGrade(card);
  const gradeUi = resolveFamiliarGradeUi(grade, special);
  const show = (event: React.SyntheticEvent<HTMLButtonElement>) => {
    const anchor = event.currentTarget;
    setPreview(prev => prev?.pinned ? prev : { anchor, card, pinned: false });
  };
  const hide = () => setPreview(prev => prev?.anchor.id === id && !prev.pinned ? null : prev);

  return (
    <button id={id} type="button" data-no-glass="" className="maple-familiar-name-btn"
      aria-expanded={expanded} aria-describedby={expanded ? `${id}-detail` : undefined}
      onMouseEnter={show} onMouseLeave={hide} onFocus={show}
      onBlur={event => {
        if (event.relatedTarget) setPreview(prev => prev?.anchor.id === id ? null : prev);
        else hide();
      }}
      onClick={event => {
        const anchor = event.currentTarget;
        setPreview(prev => prev?.anchor === anchor && prev.pinned ? null : { anchor, card, pinned: true });
      }}>
      <span className="maple-familiar-heading">
        <FamiliarArt key={media.iconUrl} src={media.iconUrl} cardEdgeUrl={gradeUi.cardEdgeUrl} isVip={isVip} />
        <span className="maple-familiar-heading-meta min-w-0 flex-1">
          <strong className="block">{name}</strong>
          {name !== original && <span className="maple-familiar-original">「{original}」</span>}
          {card.look_name && <span className="maple-familiar-look">外型：{card.look_name}</span>}
        </span>
      </span>
      {!compact && (
        <>
          <span className="maple-familiar-badges">
            {special && <span className="maple-ui-badge-warn maple-familiar-special-badge">傲天</span>}
            {card.summoned_flag === 'true' && (
              <span className="maple-ui-badge-ok maple-familiar-summoned-badge">
                <UiImage src={FAMILIAR_UI_ASSETS.markSummoned} className="maple-familiar-ui-img maple-familiar-mark-icon" />
                召喚中
              </span>
            )}
            {linked && slotIds.includes(linked) && (
              <span className="maple-ui-badge-pink maple-familiar-linked-badge">
                <UiImage src={FAMILIAR_UI_ASSETS.markLinked} className="maple-familiar-ui-img maple-familiar-mark-icon" />
                已放入{linked === 'vip' ? 'VIP' : `羈絆 ${linked}`}
              </span>
            )}
          </span>
          {special && <SpecialSkill card={card} />}
        </>
      )}
      <FamiliarOptions card={card} />
    </button>
  );
});

export function getFamiliarGridClass(count: number) {
  if (count <= 0) return 'grid-cols-1';
  return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5';
}

const Familiar: React.FC<{ data: DashboardData }> = ({ data }) => {
  const [showAll, setShowAll] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const prefix = useId();
  const fam = data.familiar;
  const { sorted, important, slots } = useMemo(() => {
    const cards = fam?.familiar_info?.length ? fam.familiar_info : fam?.familiar_list ?? [];
    const slots = slotIds.map(id => {
      const slot = fam?.familiar_link_slot?.find(item => item.slot_id?.toLowerCase() === id);
      const match = cards.find(card => card.slot_id?.toLowerCase() === id);
      const card = match ?? (slot?.familiar_name ? { familiar_name: slot.familiar_name } : undefined);
      return { id, slot, card };
    });

    const isDemonAvenger = data.basic?.character_class?.includes('惡魔復仇者');
    const stats = data.stat?.final_stat ?? [];
    const statValue = (name: string) => Number(stats.find(item => item.stat_name === name)?.stat_value ?? 0);
    const mainStat = ['STR', 'DEX', 'INT', 'LUK'].sort((a, b) => statValue(b) - statValue(a))[0];
    const sorted = cards.map((card, index) => {
      const slotId = card.slot_id?.toLowerCase() ?? '';
      const linked = slotIds.includes(slotId);
      const active = slots.some(({ id, slot }) => id === slotId && slot?.active_flag === 'true');
      const usage = card.summoned_flag === 'true' ? 2 : active ? 1 : 0;
      let score = 0;
      let important = usage > 0 || linked;
      const categories = new Set<string>();
      for (const option of card.option ?? []) {
        const { stat, amount } = formatFamiliarOption(option);
        const text = stat.replace(/\s+/g, '').toUpperCase();
        if (/效果|MAX[HM]P|防禦力|(?:秒內|攻擊時).*恢復[HM]P/.test(text)) continue;

        // 同類戰鬥潛能出現兩條時，即使都低於門檻也保留。
        const category = text.match(/終傷|魔法攻擊力|魔力|攻擊力|無視(?:怪物)?防禦|加持(?:技能)?持續時間/)?.[0]
          .replace('魔法攻擊力', '魔力').replace('怪物', '').replace('技能', '');
        if (category) {
          if (categories.has(category)) important = true;
          categories.add(category);
        }
        if (typeof amount !== 'number' || amount <= 0) continue;
        if (amount >= 10) important = true;
        if (/最終傷害|終傷|BOSS.*傷害|無視(?:怪物)?防禦/.test(text)) score += 6 * amount;
        else if (/爆擊傷害|爆傷/.test(text) || text === `${mainStat}%`) score += 5 * amount;
        else if (/爆擊機?率|攻擊力%|魔力%|加持(?:技能)?持續時間|被動技能|全屬性%|所有屬性%/.test(text)) score += 4 * amount;
        else if (/^(STR|DEX|INT|LUK)%$/.test(text) || (isDemonAvenger && text.includes('HP%'))) score += 3 * amount;
      }
      return { id: `${prefix}-card-${index}`, card, usage, score, important };
    }).sort((a, b) => b.usage - a.usage || b.score - a.score
      || (a.card.familiar_name || a.card.familiar_nickname || '').localeCompare(b.card.familiar_name || b.card.familiar_nickname || '', 'zh-Hant'));
    return { sorted, important: sorted.filter(item => item.important), slots };
  }, [fam, data.basic?.character_class, data.stat?.final_stat, prefix]);

  const displayed = showAll ? sorted : important;
  const day = data.lastUpdated?.slice(0, 10);
  // Nexon 的歷史資料是台灣時間當日 00:00 的快照。
  const reference = day && day !== getTaiwanDate() ? Date.parse(`${day}T00:00:00+08:00`) : Date.now();
  const hasData = sorted.length > 0 || Boolean(fam?.familiar_link_slot?.length);
  return (
    <div className="maple-result-surface maple-ui-panel maple-familiar-section p-6 w-full min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <PawPrint className="maple-familiar-title-icon" size={20} aria-hidden="true" />
          <h3 className="maple-familiar-title text-lg font-bold">萌獸資訊</h3>
        </div>
        {sorted.length > 0 && (
          <button type="button" data-no-glass="" aria-pressed={showAll} onClick={() => setShowAll(value => !value)}
            className={`maple-familiar-toggle-btn ${showAll ? 'is-active' : ''} text-xs font-semibold px-2.5 py-1.5 flex items-center gap-1.5`}>
            {showAll ? <CheckSquare size={15} /> : <Square size={15} />}
            {showAll ? '篩選重要萌獸' : '顯示全部'}（{displayed.length} / {sorted.length}）
          </button>
        )}
      </div>
      {!hasData ? <div className="maple-familiar-empty text-sm text-center py-6">無萌獸資料</div> : (
        <div className="maple-familiar-slots">
          {slots.map(({ id, card, slot }) => {
            const active = slot?.active_flag === 'true';
            const expiry = slot?.expire_date;
            const iso = expiry?.length === 10 ? `${expiry}T00:00:00` : expiry;
            const expires = iso ? Date.parse(/(?:Z|[+-]\d\d:?\d\d)$/.test(iso) ? iso : `${iso}+08:00`) : NaN;
            const expired = !active && expires < reference;
            const state = expired ? '已過期' : !card ? '未配置' : active ? '啟用中' : '未啟用';
            const buttonId = `${prefix}-slot-${id}`;
            return (
              <div key={id} data-slot-id={id}
                className={`maple-familiar-slot ${active && card ? 'is-active' : ''} ${id === 'vip' ? 'is-vip' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="maple-familiar-slot-title flex items-center gap-2 text-sm font-bold">
                    <Link2 size={16} aria-hidden="true" />{id === 'vip' ? 'VIP' : `羈絆 ${id}`}
                  </span>
                  <span className={`maple-familiar-slot-status ${expired ? 'is-expired' : active && card ? 'is-active' : ''}`}>{state}</span>
                </div>
                {card ? (
                  <FamiliarEntry
                    id={buttonId}
                    card={card}
                    compact
                    isVip={id === 'vip'}
                    expanded={preview?.anchor.id === buttonId}
                    setPreview={setPreview}
                  />
                ) : (
                  <EmptySlotVisual isVip={id === 'vip'} expired={expired} />
                )}
                {Number.isFinite(expires) && <time className="maple-familiar-expiry" dateTime={expiry!}>截止 {formatCrystalExpiry(new Date(expires).toISOString())}</time>}
              </div>
            );
          })}
        </div>
      )}
      {sorted.length > 0 && (
        <div className={`maple-familiar-cards ${getFamiliarGridClass(displayed.length)}`}>
          {displayed.length ? displayed.map(({ card, id }) => (
            <div key={id} className={`maple-familiar-card ${card.familiar_special_flag === 'true' ? 'is-special' : ''}`}>
              <FamiliarEntry id={id} card={card} expanded={preview?.anchor.id === id} setPreview={setPreview} />
            </div>
          )) : (
            <div className="maple-familiar-empty col-span-full px-4 py-8 text-center text-sm">沒有符合顯示條件的萌獸</div>
          )}
        </div>
      )}
      {preview && <FamiliarDetail preview={preview} setPreview={setPreview} />}
    </div>
  );
};

export default Familiar;
