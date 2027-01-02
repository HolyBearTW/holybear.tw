import MapleTabs from './MapleTabs';
import { GlassSwitch } from '@zakisheriff/liquid-glass';
import { fetchCharacterBasic, fetchCharacterData, fetchComparisonDetail, fetchComparisonSection, getTaiwanDate } from '../services/nexonService';
import { comparisonTabs, comparisonMetrics, advancedComparisonMetrics, optionSources, optionLabels, type Metric, type ExtraSection } from './mapleComparison';
import { useFullCharacterImage } from '../hooks/useFullCharacterImage';
import './mapleCompare.css';
import { Crown, Plus, Star, X } from 'lucide-react';
import React from 'react';
import type { DashboardData, EquipmentItem } from '../types';
import { GRADE_ORDER, normalizeGrade } from '../potentialInference';
import EquipmentTooltip from './EquipmentTooltip';

const fields = [
  ['戰鬥力', 'Combat Power'], ['星力', 'Star Force'],
  ['BOSS怪物傷害', 'Boss Damage', '%'], ['無視防禦率', 'Ignore Defense Rate', '%'],
  ['爆擊傷害', 'Critical Damage', '%'], ['最終傷害', 'Final Damage', '%'],
  ['攻擊力', 'Attack Power'], ['魔法攻擊力', 'Magic Power'],
  ['神祕力量', 'Arcane Power', '', '神秘力量'], ['真實之力', 'Authentic Force'],
  ['STR'], ['DEX'], ['INT'], ['LUK'],
];

function snapshot(data: DashboardData) {
  const { basic, stat, equipment, ocid, lastUpdated } = data;
  const date = lastUpdated.slice(0, 10);
  const values = fields.map(names => {
    const raw = stat.final_stat?.find(s => names.includes(s.stat_name))?.stat_value;
    const number = raw != null && String(raw).trim() ? Number(String(raw).replaceAll(',', '').replace(/%$/, '')) : NaN;
    return Number.isFinite(number) ? number : null;
  });
  return {
    id: ocid + '/' + date, date, name: basic.character_name,
    image: basic.character_image, job: basic.character_class, level: basic.character_level, values,
    data,
    presets: [equipment.item_equipment, equipment.item_equipment_preset_1, equipment.item_equipment_preset_2, equipment.item_equipment_preset_3]
      .map(items => new Map(items?.map(item => [item.item_equipment_slot, item]))),
  };
}

// 只在此分頁保留三個對照組，第四欄永遠留給目前查詢。
let pinned: ReturnType<typeof snapshot>[] = [];
const numberFormat = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 6 });
const difference = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 6, signDisplay: 'exceptZero' });
const optionKeys = Object.keys(optionLabels) as (keyof typeof optionLabels)[];
const gearFields = [
  'item_name', 'starforce', 'potential_option_grade', 'additional_potential_option_grade',
  'potential_option_1', 'potential_option_2', 'potential_option_3',
  'additional_potential_option_1', 'additional_potential_option_2', 'additional_potential_option_3',
  'special_ring_level', 'soul_name', 'soul_option', 'soul_weapon_grade', 'soul_weapon_level',
  'soul_weapon_power_increase', 'soul_weapon_option',
] as const;

function optionValue(item: EquipmentItem, field: keyof typeof optionSources, key: keyof typeof optionLabels) {
  const raw = item[field]?.[key];
  return raw == null || raw === '' ? null : Number(raw);
}
const sections = new WeakMap<DashboardData, Map<ExtraSection, Promise<Map<string, Metric>>>>();
const advancedSections = new WeakMap<DashboardData, Promise<Map<string, Metric>>>();

function loadMetrics(data: DashboardData, tab: ExtraSection) {
  const cache = sections.get(data) ?? new Map<ExtraSection, Promise<Map<string, Metric>>>();
  sections.set(data, cache);
  const existing = cache.get(tab);
  if (existing) return existing;
  const request = fetchComparisonSection(data, tab).then(result => {
    const metrics = comparisonMetrics({ ...data, ...result }, tab);
    if (!result[tab]) cache.delete(tab);
    return metrics;
  }).catch(error => {
    cache.delete(tab);
    throw error;
  });
  cache.set(tab, request);
  return request;
}

function loadAdvancedMetrics(data: DashboardData) {
  const existing = advancedSections.get(data);
  if (existing) return existing;
  const request = fetchComparisonDetail(data).then(result =>
    advancedComparisonMetrics({ ...data, ...result }),
  ).catch(error => {
    advancedSections.delete(data);
    throw error;
  });
  advancedSections.set(data, request);
  return request;
}

function enhancements(item?: EquipmentItem) {
  const main = normalizeGrade(item?.potential_option_grade);
  const extra = normalizeGrade(item?.additional_potential_option_grade);
  return [
    item?.starforce != null && item.starforce !== '' ? Number(item.starforce) : NaN,
    main ? GRADE_ORDER.indexOf(main) : NaN,
    extra ? GRADE_ORDER.indexOf(extra) : NaN,
  ];
}

function FighterPortrait({ image }: { image?: string }) {
  const figure = useFullCharacterImage(image);
  if (!image) return null;
  return (
    <span className="mt-fighter-figure">
      <img
        src={figure?.src || image}
        alt=""
        className={figure ? 'is-full-figure' : undefined}
        style={figure ? {
          ['--fig-w' as string]: `${figure.width}px`,
          ['--fig-cx' as string]: `${figure.centerX}px`,
          ['--fig-below' as string]: `${figure.belowFeet}px`,
        } : undefined}
      />
    </span>
  );
}

export default function MapleCompare({ data, favorites }: { data: DashboardData; favorites: string[] }) {
  const [saved, setSaved] = React.useState(pinned);
  const current = React.useMemo(() => snapshot(data), [data]);
  const [name, setName] = React.useState('');
  const [manual, setManual] = React.useState(false);
  const fromFavorites = favorites.length > 0 && !manual;
  const [date, setDate] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [tab, setTab] = React.useState<keyof typeof comparisonTabs>('stat');
  const gear = tab === 'equipment';
  const [preset, setPreset] = React.useState<Record<string, number>>({});
  const [own, setOwn] = React.useState(false);
  const [source, setSource] = React.useState<keyof typeof optionSources>('item_total_option');
  const [showStats, setShowStats] = React.useState(false);
  const [onlyChanges, setOnlyChanges] = React.useState(false);
  const tooltip = React.useRef<HTMLDivElement>(null);
  const [detail, setDetail] = React.useState<{ item: EquipmentItem; job: string; side: number; pinned: boolean }>();
  const [opponentId, setOpponentId] = React.useState('');
  const [fetchedAvatars, setFetchedAvatars] = React.useState<Record<string, string>>({});
  const [wantFavoriteAvatars, setWantFavoriteAvatars] = React.useState(false);
  const opponents = saved.filter(s => s.id !== current.id);
  const cachedAvatars = React.useMemo(() => {
    const map: Record<string, string> = {};
    if (current.image) map[current.name] = current.image;
    for (const entry of saved) if (entry.image) map[entry.name] = entry.image;
    return map;
  }, [current, saved]);
  const favoriteAvatars = { ...fetchedAvatars, ...cachedAvatars };
  React.useEffect(() => {
    if (!wantFavoriteAvatars || !fromFavorites) return;
    let active = true;
    const missing = favorites.filter(player => !cachedAvatars[player] && !fetchedAvatars[player]);
    missing.forEach(player => {
      fetchCharacterBasic(player, '').then(basic => {
        if (active && basic?.character_image) {
          setFetchedAvatars(prev => prev[player] ? prev : { ...prev, [player]: basic.character_image });
        }
      }).catch(() => { /* 頭像失敗時仍可用角色名選取 */ });
    });
    return () => { active = false; };
  }, [wantFavoriteAvatars, fromFavorites, favorites, cachedAvatars, fetchedAvatars]);
  const alternative = current.presets.findIndex((items, i) => i > 0 && items.size && i !== data.equipment.preset_no);
  const self = own && gear && alternative > 0;
  const opponent = self ? { ...current, id: current.id + '/preset' } : opponents.find(s => s.id === opponentId) ?? opponents[0];
  const [metrics, setMetrics] = React.useState<Map<string, Metric>[]>();
  const [failed, setFailed] = React.useState(false);
  const [retry, setRetry] = React.useState(0);
  const rival = opponent?.data;
  const extra = tab === 'hexaMatrix' || tab === 'symbolEquipment' || tab === 'union' || tab === 'vMatrix';
  const advanced = tab === 'advanced';
  const metricTab = extra || advanced;
  React.useEffect(() => {
    if (!metricTab || !rival) return;
    setMetrics(undefined);
    setFailed(false);
    let active = true;
    const request = extra
      ? Promise.all([loadMetrics(data, tab), loadMetrics(rival, tab)])
      : Promise.all([loadAdvancedMetrics(data), loadAdvancedMetrics(rival)]);
    request.then(result => {
      if (active) setMetrics(result);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [tab, extra, metricTab, data, rival, retry]);
  const gearPair = opponent ? [current, opponent].map((s, i) => s.presets[preset[s.id] ?? (self && i ? alternative : 0)]) : [];
  const rows = metricTab ? [...new Set(metrics?.flatMap(m => [...m.keys()]))].map(label => ({
    label, unit: '', cells: metrics!.map(m => m.get(label)),
  })) : fields.map(([label, , unit], index) => ({
    label, unit, cells: [current, opponent].map(s => ({ value: s?.values[index] } as Metric)),
  }));
  const scores = [0, 0];
  let compared = 0;
  if (opponent) rows.forEach(({ cells }) => {
    const [left, right] = cells.map(c => c?.value);
    if (left == null || right == null) return;
    compared++;
    if (left !== right) scores[left > right ? 0 : 1]++;
  });
  const visibleRows = onlyChanges ? rows.filter(({ cells: [a, b] }) =>
    (a?.value ?? null) !== (b?.value ?? null) || (a?.note ?? '') !== (b?.note ?? '')
  ) : rows;
  const slots = gear ? [...new Set(gearPair.flatMap(items => [...items.keys()]))] : [];
  const visibleSlots = onlyChanges ? slots.filter(slot => {
    const [a, b] = gearPair.map(pair => pair.get(slot));
    if (!a || !b || gearFields.some(key => (a[key] ?? '') !== (b[key] ?? ''))) return true;
    return optionKeys.some(key => optionValue(a, 'item_total_option', key) !== optionValue(b, 'item_total_option', key)
      || (showStats && source !== 'item_total_option' && optionValue(a, source, key) !== optionValue(b, source, key)));
  }) : slots;
  const count = gear ? visibleSlots.length : visibleRows.length;
  const columns = [current, ...opponents];
  const update = (next: typeof pinned) => {
    pinned = next;
    setSaved(next);
  };
  const full = columns.length === 4;

  return (
    <section className="mt-compare space-y-4 text-sm">
      {alternative > 0 && <button type="button" className="mt-preset-mode" aria-pressed={self}
        onClick={() => { setOwn(!self); setTab(self ? 'stat' : 'equipment'); }}>
        {self ? '返回角色比較' : '比較自己的裝備預設'}
      </button>}
      {!self &&
      <div className={opponent ? "mt-pair has-rival" : "mt-pair"}>
        {!opponent && <div className="mt-base">
          {current.image && <img src={current.image} alt="" />}
          <div><small>比較基準 · {current.date}</small>
            <strong>{current.name}</strong>
            <span>Lv.{current.level} {current.job} · 戰鬥力 {current.values[0]?.toLocaleString() ?? '—'}</span>
          </div>
        </div>}
        <form onSubmit={async event => {
          event.preventDefault();
          if (!name.trim() && !date) { setError('請選擇或輸入比較對象，或選擇自己的歷史日期。'); return; }
          const target = name.trim() || current.name;
          setError('');
          if (date && columns.some(c => c.name === target && c.date === date)) {
            setError('此角色與日期已在比較中，請改選其他日期或角色。');
            return;
          }
          setLoading(true);
          try {
            const other = snapshot(await fetchCharacterData(target, '', date || undefined, 'compare'));
            if (columns.some(c => c.id === other.id)) {
              setError('這筆角色資料已在比較中。');
              return;
            }
            update([...opponents, other]);
            setOpponentId(other.id);
            setName('');
            setDate('');
          } catch {
            setError('無法取得比較資料，請確認角色名稱與日期。');
          } finally {
            setLoading(false);
          }
        }}>
          <div>
            <div className="mt-source">
              <span>{fromFavorites ? <><Star size={15} fill="currentColor" />收藏玩家</> : '比較對象'}</span>
              {favorites.length > 0 && <button type="button" data-no-glass="" disabled={loading || full}
                onClick={() => { setManual(!manual); setName(''); setError(''); }}>
                {fromFavorites ? '手動輸入' : '從收藏選擇'}
              </button>}
            </div>
            {fromFavorites ? <>
              <select aria-label="收藏玩家" value={name} disabled={loading || full}
                onFocus={() => setWantFavoriteAvatars(true)}
                onChange={e => setName(e.target.value)}>
                <option value="">選擇收藏玩家</option>
                {favorites.map(player => <option key={player} value={player}>{player}{player === current.name ? '（自己）' : ''}</option>)}
              </select>
              <div className="mt-fav-picks" role="group" aria-label="收藏玩家快速選取"
                onPointerEnter={() => setWantFavoriteAvatars(true)}
                onFocusCapture={() => setWantFavoriteAvatars(true)}>
                {favorites.map(player => <button key={player} type="button" disabled={loading || full}
                  aria-pressed={name === player} aria-label={`選擇收藏玩家 ${player}`}
                  onClick={() => { setName(player); setWantFavoriteAvatars(true); }}>
                  {favoriteAvatars[player]
                    ? <img src={favoriteAvatars[player]} alt="" />
                    : <span className="mt-fav-fallback" aria-hidden="true">{player.slice(0, 1)}</span>}
                  <span>{player}{player === current.name ? '（自己）' : ''}</span>
                </button>)}
              </div>
            </> : <input aria-label="比較對象" value={name} onChange={e => setName(e.target.value)} placeholder="輸入角色名稱" disabled={loading || full} />}
          </div>
          <label>資料日期（選填）<input type="date" min="2025-10-15" max={getTaiwanDate()} value={date} onChange={e => setDate(e.target.value)} disabled={loading || full} /></label>
          <button type="submit" className="mt-compare-add" disabled={loading || full}>{!full && <Plus size={16} />}{loading ? '查詢中…' : full ? '已滿 4 人' : '加入比較'}</button>
          <p role="status">{error || (full ? '移除一位比較對象後即可新增。' : <>
            {!favorites.length && '點角色名稱旁的星號收藏玩家，下次就能從清單選取。'}
            只選日期可與自己的過去比較。每次最多比較 4 筆，重新整理後清除。
          </>)}</p>
        </form>
      </div>}
      {opponent && <>
        {!self && <div className="mt-switch">
          <MapleTabs label="角色比較項目" minSlot={96} value={tab} onChange={setTab}
            tabs={(Object.keys(comparisonTabs) as (keyof typeof comparisonTabs)[]).map(key => ({ key, label: comparisonTabs[key] }))} />
          {opponents.length > 1 && <label>對手
            <select value={opponent.id} onChange={e => setOpponentId(e.target.value)}>
              {opponents.map(s => <option key={s.id} value={s.id}>{s.name} · {s.date}</option>)}
            </select>
          </label>}
        </div>}
        <p className="text-[var(--dash-muted)]">{gear
          ? '每個部位分別比較星力、主潛與附加潛能階級。領先項目較多者獲得皇冠，缺少的項目不計分。點選裝備查看詳情。'
          : advanced
            ? '每列數值較高的一方獲得皇冠並得 1 分。平手或資料不全時，雙方都不計分。武陵道場以最高層數比較，紀錄時間只作附註；同層時較短較快。'
            : '每列數值較高的一方獲得皇冠並得 1 分。平手或資料不全時，雙方都不計分。'}</p>
        <div className="mt-gear-options">
          <label><GlassSwitch aria-label="只看差異" checked={onlyChanges} onChange={setOnlyChanges} /> 只看差異</label>
          {gear && <label><GlassSwitch aria-label="顯示屬性差異" checked={showStats} onChange={setShowStats} /> 顯示屬性差異</label>}
          {gear && showStats && <label>比較來源 <select value={source} onChange={e => setSource(e.target.value as keyof typeof optionSources)}>
            {Object.entries(optionSources).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>}
          {(!metricTab || metrics) && <span role="status">顯示 {count} / {gear ? slots.length : rows.length} 項</span>}
        </div>
        {metricTab && (failed || metrics?.some(m => !m.size)) && <p role="status">部分角色沒有可比較的資料。 <button type="button" data-no-glass="" onClick={() => setRetry(retry + 1)}>重新載入</button></p>}
        {metricTab && !failed && !metrics && <p role="status">正在讀取{comparisonTabs[tab]}…</p>}
        <table className="mt-duel" aria-label={comparisonTabs[tab]}>
          <thead><tr>
            {[current, opponent].map((s, i) => <React.Fragment key={s.id}>
              {i === 1 && <th scope="col" className="mt-versus">
                {gear || !compared ? 'VS' : <>{scores[0]} : {scores[1]}</>}
                {!gear && <small>{!compared ? '無可比資料' : scores[0] === scores[1] ? '平手' : '領先項目'}</small>}
              </th>}
              <th scope="col">
                <div className="mt-fighter">
                  <FighterPortrait image={s.image || undefined} />
                  <div>
                    <small>{i ? self ? '比較預設' : '對手' : '基準'} · {s.date}</small>
                    <strong>{!gear && scores[i] > scores[1 - i] &&
                      <Crown className="mt-crown" size={20} role="img" aria-label="能力對戰冠軍" />}{s.name}</strong>
                    <span>Lv.{s.level} {s.job}</span>
                  </div>
                  {i === 1 && !self && <button type="button" disabled={loading} aria-label={`移除 ${s.name} ${s.date}`}
                    onClick={() => update(saved.filter(entry => entry.id !== s.id))}><X size={16} /></button>}
                </div>
                {gear && s.presets.some((items, n) => n && items.size) && <select className="mt-gear-select"
                  aria-label={i ? '右側裝備預設' : '左側裝備預設'} value={preset[s.id] ?? (self && i ? alternative : 0)}
                  onChange={e => setPreset({ ...preset, [s.id]: Number(e.target.value) })}>
                  {s.presets.map((items, n) => (n === 0 || items.size > 0) && <option key={n} value={n}>{n ? '預設 ' + n : '使用中'}</option>)}
                </select>}
              </th>
            </React.Fragment>)}
          </tr></thead>
          <tbody>
            {onlyChanges && !count && (!metricTab || metrics?.every(m => m.size)) &&
              <tr><td colSpan={3} className="mt-no-diff">{!gear && !compared ? '沒有可比較的數值' : '沒有不同的項目'}</td></tr>}
            {!gear && visibleRows.map(({ label, unit, cells }) => {
              const [left, right] = cells.map(c => c?.value);
              const delta = left == null || right == null ? null : right - left;
              const max = delta == null ? 0 : Math.max(Math.abs(left!), Math.abs(right!));
              return <tr key={label}>
                {[left, right].map((value, i) => <React.Fragment key={i}>
                  {i === 1 && <th scope="row">{label}
                    <small>{delta == null ? '資料不全' : delta !== 0 ? difference.format(delta) + (unit ? ' 百分點' : '')
                      : cells[0]?.note !== cells[1]?.note ? '數值相同，明細不同' : '平手'}</small>
                  </th>}
                  <td title={cells[i]?.description}>
                    {cells[i]?.icon && <img className="mt-metric-icon" src={cells[i]?.icon} alt="" />}
                    <b className="mt-score">
                      {delta != null && (i === 0 ? delta < 0 : delta > 0) &&
                        <Crown className="mt-crown" size={16} role="img" aria-label={label + '領先'} />}
                      {value == null ? '—' : numberFormat.format(value) + (unit || '')}
                    </b>
                    {cells[i]?.note && <small>{cells[i]?.note}</small>}
                    {(!metricTab || delta != null) && <div className="mt-track" aria-hidden="true">
                      <span style={{ transform: `scaleX(${max && value != null ? Math.abs(value) / max : 0})` }} />
                    </div>}
                  </td>
                </React.Fragment>)}
              </tr>;
            })}
            {gear && visibleSlots.map(slot => {
              const items = gearPair.map(pair => pair.get(slot));
              const [left, right] = items.map(enhancements);
              const margins = left.map((value, index) => value - right[index]).filter(Number.isFinite);
              const wins = [margins.filter(n => n > 0).length, margins.filter(n => n < 0).length];
              return <React.Fragment key={slot}><tr>
                {[current, opponent].map((s, i) => {
                  const item = items[i];
                  return <React.Fragment key={s.id}>
                    {i === 1 && <th scope="row">{slot}<small>{!margins.length ? '無可比資料' : wins[0] === wins[1] ? '平手' : wins.join(' : ')}</small></th>}
                    <td>{item ? <button type="button" data-no-glass="" className="mt-item" aria-label={s.name + ' ' + slot + ' ' + item.item_name}
                      data-anchor={detail?.item === item && detail.side === i || undefined}
                      onPointerEnter={event => {
                        const node = tooltip.current;
                        if (event.pointerType !== 'mouse' || innerWidth < 720 || !node || (detail?.pinned && typeof node.matches === 'function' && node.matches(':popover-open'))) return;
                        setDetail({ item, job: s.job, side: i, pinned: false });
                        if (typeof node.showPopover === 'function') node.showPopover();
                      }}
                      onPointerLeave={() => {
                        const node = tooltip.current;
                        if (!detail?.pinned && typeof node?.hidePopover === 'function') node.hidePopover();
                      }}
                      onClick={() => {
                        setDetail({ item, job: s.job, side: i, pinned: true });
                        if (typeof tooltip.current?.showPopover === 'function') tooltip.current.showPopover();
                      }}>
                      {item.item_icon && <img src={item.item_icon} alt="" />}
                      <span><b>{wins[i] > wins[1 - i] && <Crown className="mt-crown" size={17} role="img" aria-label={slot + '強化領先'} />}{item.item_name}</b>
                        <small>{item.starforce && <span className="mt-starforce">★{item.starforce} </span>}
                          {item.potential_option_grade && <span>主潛{item.potential_option_grade} </span>}
                          {item.additional_potential_option_grade && <span>附加{item.additional_potential_option_grade}</span>}</small>
                      </span>
                    </button> : '—'}</td>
                  </React.Fragment>;
                })}
              </tr>
              {showStats && items[0] && items[1] && optionKeys.map(key => {
                const a = optionValue(items[0]!, source, key);
                const b = optionValue(items[1]!, source, key);
                if (a === b) return null;
                return <tr key={key} className="mt-option-row">
                  <td className="tabular-nums">{a == null ? '—' : numberFormat.format(a)}</td>
                  <th scope="row">{optionLabels[key]}<small>{a == null || b == null ? '資料不全' : difference.format(b - a)}</small></th>
                  <td className="tabular-nums">{b == null ? '—' : numberFormat.format(b)}</td>
                </tr>;
              })}
              </React.Fragment>;
            })}
          </tbody>
        </table>
        {gear && <div ref={tooltip} popover="auto" className="mt-equipment-detail" data-side={detail?.side}>
          {detail && <>
            {detail.pinned && <button type="button" onClick={() => {
              if (typeof tooltip.current?.hidePopover === 'function') tooltip.current.hidePopover();
              else setDetail(undefined);
            }}>關閉 <X size={16} /></button>}
            <EquipmentTooltip key={detail.item.item_name} item={detail.item} characterJob={detail.job} showSetEffect={false}
              slotType={/副武器|輔助武器|盾牌/.test(detail.item.item_equipment_slot) ? 'Secondary' : /能源|徽章/.test(detail.item.item_equipment_slot) ? 'Emblem' : undefined} />
          </>}
        </div>}
        {!gear && <p className="text-center text-xs text-[var(--dash-muted)]">每列以較大數值為滿格。差額為對手減去基準，百分比以百分點顯示。</p>}
      </>}
    </section>
  );
}
