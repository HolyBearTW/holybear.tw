import MapleTabs from './MapleTabs';
import { isPermanentExpiry, formatCrystalExpiry } from '../services/mapleExpiry';
import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import type { CharacterUnionArtifact, DashboardData, PetEquipment, UnionChampionInfo } from '../types';
import {
  normalizeUnionCrystalName, resolveUnionArtifactCrystalUrl, resolveUnionArtifactGradeUrl,
  resolveUnionBadgeUrl, unionArtifactCrystalNames,
} from '../data/unionAssets';
import { getHyperStatPreset, getLinkSkillPreset, matchLinkSkillPreset, PRESET_NOS, type PresetNo } from '../services/statCalculator';
import { 
  Zap, Star, Crown, Layers, Gem, PawPrint, Hexagon, Sword, Info,
  CheckSquare, Square, Trophy, User, Link, Atom 
} from 'lucide-react';
import Familiar from './Familiar';
import { PetEquipmentTooltip } from './EquipmentTooltip';
import './championCard.css';
import UnionRaiderSection from './UnionRaiderSection';
import { mapleAsset } from '../assets';
import { fetchCharacterBasic } from '../services/nexonService';
import { calculateHexaProgress } from '../services/hexaProgress';
import './resultSections.css';

interface CharacterDetailsProps {
  data: DashboardData & {
    skillHyper?: DashboardData['skill4'];
    unionArtifact?: DashboardData['unionArtifact'] & { union_artifact_point?: number | null };
    vMatrix?: DashboardData['vMatrix'] & { character_v_matrix_remain_slot_upgrade_point?: number | null };
  };
  apiKey: string;
}

// ---------------------------
// 1. 常數與設定
// ---------------------------

const championAsset = (name: string) => mapleAsset(`unionChampion/${name}`);
const HEXA_STAT_CORE_ICONS = [
  mapleAsset('hexa/hexa-stat1.png'),
  mapleAsset('hexa/hexa-stat2.png'),
  mapleAsset('hexa/hexa-stat3.png'),
];
const HEXA_DAMAGE = /^(?:傷害(?:增加)?|Damage)$/i;

const LINK_SKILL_DATA: Record<string, (lv: number) => Record<string, number>> = {
  '狂暴鬥氣': (lv) => ({ '傷害': lv * 5 }),
  '惡魔之怒': (lv) => ({ 'BOSS 傷害': lv === 1 ? 10 : 15 }),
  '滲透': (lv) => ({ '無視防禦率': lv === 1 ? 10 : 15 }),
  '判斷': (lv) => ({ '爆擊傷害': lv * 2 }),
  '紫扇傳授': (lv) => ({ '傷害': lv * 5 }),
  '氣魄': (lv) => ({ '全屬性': lv === 1 ? 15 : 25, '攻擊力': lv === 1 ? 10 : 15, '魔法攻擊力': lv === 1 ? 10 : 15 }),
  '精靈集中': (lv) => ({ 'BOSS 傷害': lv === 1 ? 4 : 7, '爆擊率': lv === 1 ? 4 : 7, '最大HP': lv === 1 ? 3 : 4, '最大MP': lv === 1 ? 3 : 4 }),
  '合成邏輯': (lv) => ({ '全屬性': lv === 1 ? 5 : 10 }),
  '致命本能': (lv) => ({ '爆擊率': lv === 1 ? 10 : 15 }),
  '精靈的祝福': (lv) => ({ '獲得經驗值': lv === 1 ? 10 : 15 }),
  '大自然夥伴': (lv) => ({ '傷害': lv === 1 ? 3 : 5 }),
  '自信心': (lv) => ({ '無視防禦率': lv === 1 ? 5 : 10 }),
  '鋼鐵意志': (lv) => ({ '最大HP': lv === 1 ? 5 : 10 }),
  '光之守護': (lv) => ({ '攻擊力': lv === 1 ? 10 : 15, '魔法攻擊力': lv === 1 ? 10 : 15 }),
  '海盜的祝福': (lv) => ({ '全屬性': lv === 6 ? 70 : lv * 10, '最大HP': lv === 6 ? 15 : lv * 2, '最大MP': lv === 6 ? 15 : lv * 2 }),
  '西格諾斯祝福': (lv) => ({ '攻擊力': lv === 10 ? 25 : lv * 2, '魔法攻擊力': lv === 10 ? 25 : lv * 2, '狀態異常抗性': lv === 10 ? 15 : lv }),
};

const CONDITIONAL_SKILLS = [
    '靈魂契約', '契約', '實戰的知識', '小偷的狡詐', '集中狂攻',
    '戰鬥的流動', '無我', '貴族', '事前準備', '天賦', 
    '不屈的信念', '自由精神', '連續擊殺優勢', '輪之堅持', '光之守護',
    '蒼刃傳授', '紫扇傳授'
];

const CHAMPION_SMOKE: Record<string, string> = { '06.png': '#a35cff', '07.png': '#c9dcff', '08.png': '#ff7434', '09.png': '#38d3ff', '10.png': '#62f59a' };

const getChampionBgImage = (jobClass: string) => {
    const thief = ['夜使者', '暗影神偷', '影武者', '暗夜行者', '幻影俠盜', '卡蒂娜', '虎影', '卡莉'];
    const pirate = ['槍神', '拳霸', '重砲指揮官', '閃雷悍將', '隱月', '機甲戰神', '天使破壞者', '亞克', '墨玄', '傑諾'];
    const mage = ['主教', '大魔導士（冰、雷）', '大魔導士（火、毒）', '烈焰巫師', '龍魔導士', '夜光', '煉獄巫師', '伊利恩', '菈菈', '凱內西斯', '陰陽師', '琳恩', '蕾媞'];
    const archer = ['箭神', '神射手', '開拓者', '破風使者', '精靈遊俠', '狂豹獵人', '凱殷'];

    if (thief.some(k => jobClass.includes(k))) return '06.png';
    if (pirate.some(k => jobClass.includes(k))) return '07.png';
    if (mage.some(k => jobClass.includes(k))) return '09.png';
    if (archer.some(k => jobClass.includes(k))) return '10.png';
    return '08.png'; 
};

// ---------------------------
// 3. 子元件
// ---------------------------

const SectionHeader: React.FC<{
  icon: React.ReactNode;
  title: string;
  presetState?: { current: PresetNo; setCurrent: (n: PresetNo) => void; active: PresetNo };
  meta?: React.ReactNode;
}> = ({ icon, title, presetState, meta }) => (
  <div className="maple-rs-head">
    <div className="maple-rs-head-main">
      <span className="maple-rs-head-icon" aria-hidden="true">{icon}</span>
      <h3 className="maple-rs-title">{title}</h3>
      <span className="maple-rs-head-rule" aria-hidden="true" />
    </div>
    {(presetState || meta) && (
      <div className="maple-rs-head-actions min-w-0 max-w-full" data-no-glass="">
        {meta}
        {presetState && (
          <MapleTabs<PresetNo> label={title + ' 預設切換'} className="maple-number-tabs" minSlot={40}
            value={presetState.current} onChange={presetState.setCurrent}
            tabs={PRESET_NOS.map(key => ({key, label: <span>{key}
              {presetState.active === key && <span className="maple-tab-live" aria-label="目前套用中" />}
            </span>}))} />
        )}
      </div>
    )}
  </div>
);

function UnionBadge({ grade }: { grade?: string | null }) {
  const [failed, setFailed] = useState(false);
  const src = resolveUnionBadgeUrl(grade);
  if (!grade || !src || failed) return <Layers />;
  return (
    <img src={src} alt={grade} width={64} height={64} className="w-16 h-16 object-contain drop-shadow-md"
      loading="lazy" decoding="async" onError={() => setFailed(true)} />
  );
}

function artifactSlots(crystals: CharacterUnionArtifact['union_artifact_crystal']) {
  // 保留 API 排序，僅用未出現過的水晶補空位。
  const present = new Set(crystals.map(crystal => normalizeUnionCrystalName(crystal?.name)));
  const missing = unionArtifactCrystalNames.filter(name => !present.has(name));
  return unionArtifactCrystalNames.map((_, index) => {
    const crystal = crystals[index];
    return { crystal, name: crystal?.name?.trim() || `水晶：${missing.shift()}` };
  });
}

function ArtifactCrystalArt({ name, level, active }: { name: string; level: number; active: boolean }) {
  const [failed, setFailed] = useState(false);
  const src = resolveUnionArtifactCrystalUrl(name, level, active);
  if (!src || failed) {
    return <span className="maple-rs-crystal-img flex items-center justify-center" aria-hidden="true"><Gem size={24} /></span>;
  }
  const small = active && resolveUnionArtifactCrystalUrl(name, level, true, 'small');
  const grade = resolveUnionArtifactGradeUrl(level, active ? 'small' : 'disabled');
  const gradeLarge = active && resolveUnionArtifactGradeUrl(level, 'enabled');
  return (
    <div className="flex w-[52px] shrink-0 flex-col items-center gap-1">
      <img src={src} srcSet={small ? `${small} 1x, ${src} 2x` : undefined} alt={name}
        className="maple-rs-crystal-img" width={52} height={52}
        loading="lazy" decoding="async" onError={() => setFailed(true)} />
      {grade && (
        <img src={grade} srcSet={gradeLarge ? `${gradeLarge} 2x` : undefined} alt=""
          className="maple-rs-crystal-grade h-3.5 max-w-full object-contain drop-shadow-sm" loading="lazy" decoding="async"
          onError={event => { event.currentTarget.style.display = 'none'; }} />
      )}
    </div>
  );
}

const CoreItem: React.FC<{ icon?: string; name: string; level: number; children?: React.ReactNode }> = ({ icon, name, level, children }) => (
  <div className="maple-core-item">
    {icon ? <img src={icon} alt="" className="w-8 h-8 mb-1 rounded object-contain" /> : <div className="w-8 h-8 mb-1 rounded flex items-center justify-center text-[10px]" style={{ background: 'var(--rs-fill)', color: 'var(--rs-muted)' }}>?</div>}
    <div className="maple-rs-core-name">{name}</div>
    <div className="maple-rs-core-lv">Lv.{level}</div>
    {children}
  </div>
);

// 連結技能區塊
const LinkSkillSection = ({ linkSkill }: Pick<DashboardData, 'linkSkill'>) => {
  const activePresetNo = matchLinkSkillPreset(linkSkill);
  const [selectedPreset, setSelectedPreset] = useState<'active' | PresetNo>('active');
  useEffect(() => setSelectedPreset('active'), [linkSkill]);
  const { skills: currentSkills, owned: ownedSkill } = getLinkSkillPreset(linkSkill, selectedPreset);
  const totals: Record<string, number> = {};
  const addStat = (name: string, val: number) => { totals[name] = (totals[name] || 0) + val; };
  const skillsToCalculate = ownedSkill ? [ownedSkill, ...currentSkills] : currentSkills;
  skillsToCalculate.forEach(skill => {
      if (CONDITIONAL_SKILLS.includes(skill.skill_name)) return;
      if (skill.skill_name === '連續擊殺優勢' || skill.skill_name === '連續擊殺優勢（狂狼勇士）') return;
      let matched = false;
      const desc = skill.skill_effect || skill.skill_description;
      if (desc) {
          const patterns = [
              { regex: /(?:Boss|BOSS).*(?:傷害|攻擊力)[^0-9]*(\d+)%?/i, name: 'BOSS 傷害' },
              { regex: /無視.*防禦率\s*(?:\+|:)?\s*(\d+)%?/, name: '無視防禦率' },
              { regex: /(\d+)%?\s*爆擊(?:機)?率/, name: '爆擊率' },
              { regex: /爆擊(?:機)?率\s*(?:\+|:)?\s*(\d+)%?/, name: '爆擊率' },
              { regex: /(\d+)%?\s*爆擊傷害/, name: '爆擊傷害' },
              { regex: /爆擊傷害\s*(?:\+|:)?\s*(\d+)%?/, name: '爆擊傷害' },
              { regex: /最大(?:增加)?\s*HP\s*(?:\+|:)?\s*(\d+)%/, name: '最大HP' },
              { regex: /最大(?:增加)?\s*MP\s*(?:\+|:)?\s*(\d+)%/, name: '最大MP' },
              { regex: /(?:全屬性|所有屬性)\s*(?:\+|:)?\s*(\d+)/, name: '全屬性' },
              { regex: /魔法攻擊力\s*(?:\+|:)?\s*(\d+)/, name: '魔法攻擊力' },
              { regex: /攻擊力\s*(?:\+|:)?\s*(\d+)/, name: '攻擊力', exclude: ['Boss', 'BOSS', '魔法'] },
              { regex: /經驗值.*?(\d+)%?/, name: '獲得經驗值' },
              { regex: /狀態異常抗性\s*(?:\+|:)?\s*(\d+)/, name: '狀態異常抗性' },
              { regex: /(\d+)%?\s*傷害/, name: '傷害', exclude: ['Boss', 'BOSS', '爆擊', '受到'] },
              { regex: /傷害\s*(?:\+|:)?\s*(\d+)%?/, name: '傷害', exclude: ['Boss', 'BOSS', '爆擊', '受到'] },
          ];
          patterns.forEach(p => {
              if (p.exclude && p.exclude.some(ex => desc.toLowerCase().includes(ex.toLowerCase()))) return;
              const match = desc.match(p.regex);
              if (match) { addStat(p.name, parseInt(match[1], 10)); matched = true; }
          });
          if (desc.includes('STR') && desc.includes('DEX') && desc.match(/\+(\d+)/)) {
              const match = desc.match(/\+(\d+)/);
              if (match) { addStat('全屬性', parseInt(match[1], 10)); matched = true; }
          }
      }
      if (!matched && LINK_SKILL_DATA[skill.skill_name]) {
          const stats = LINK_SKILL_DATA[skill.skill_name](skill.skill_level);
          Object.entries(stats).forEach(([key, val]) => addStat(key, val));
      }
  });

  return (
    <div className="maple-result-surface maple-rs-card maple-link-section w-full min-w-0 h-full">
      <SectionHeader icon={<Link />} title="連結技能 (Link Skills)" meta={
        <MapleTabs<'active' | PresetNo> label="連結技能預設切換" className="maple-number-tabs" minSlot={40}
          value={selectedPreset} onChange={setSelectedPreset}
          tabs={[
            {
              key: 'active',
              label: (
                <span title="目前生效" aria-label="目前生效">
                  0{activePresetNo == null && <span className="maple-tab-live" aria-hidden="true" />}
                </span>
              ),
            },
            ...PRESET_NOS.map(key => {
              const live = activePresetNo === key;
              const title = `預設 ${key}${live ? '（目前生效）' : ''}`;
              return {
                key,
                label: (
                  <span title={title} aria-label={title}>
                    {key}{live && <span className="maple-tab-live" aria-hidden="true" />}
                  </span>
                ),
              };
            }),
          ]} />
      } />
      {Object.keys(totals).length > 0 && (
        <div className="mb-5">
            <div className="maple-rs-subhead">
              <h4 className="maple-rs-subhead-title"><Star aria-hidden="true" /> 連結技能總和 (估算)</h4>
              <span className="maple-rs-note">* 文字分析估算，未列入條件觸發效果</span>
            </div>
              <div className="maple-rs-stat-grid is-wide">
                {Object.entries(totals).map(([name, val], idx) => {
                    const isPercent = ['BOSS 傷害', '無視防禦率', '爆擊率', '爆擊傷害', '最大HP', '最大MP', '獲得經驗值', '傷害'].includes(name);
                    return (
                        <div key={idx} className="maple-rs-stat-row">
                            <span className="maple-rs-stat-name">{name}</span>
                            <span className="maple-rs-stat-val font-mono">+{isPercent ? val + '%' : val}</span>
                        </div>
                    );
                })}
            </div>
        </div>
      )}
      {skillsToCalculate.length > 0 ? (
        <div className="maple-rs-link-grid" key={selectedPreset}>
          {skillsToCalculate.map((skill, index) => {
            const owned = skill === ownedSkill;
            const effect = String(skill.skill_effect || '').replace(/\\n/g, ' ');
            const description = String(skill.skill_description || '').replace(/\\n/g, ' ');
            const header = <>
              {skill.skill_icon && <img src={skill.skill_icon} alt="" className="maple-rs-link-icon" />}
              <span className="flex-1 min-w-0">
                <span className="maple-rs-link-head">
                  <span className="maple-rs-link-name">{skill.skill_name}</span>
                  {owned && <span className="maple-rs-link-own">自身</span>}
                  <span className="maple-rs-link-lv">Lv.{skill.skill_level}</span>
                </span>
                <span className="maple-rs-link-effect">{effect || description}</span>
              </span>
            </>;
            const key = skill.skill_name + index;
            const style = 'maple-rs-link-item' + (owned ? ' is-owned' : '');
            return description && effect ? (
              <details key={key} className={style}>
                <summary data-no-glass="">{header}</summary>
                <p className="maple-rs-link-desc">{description}</p>
              </details>
            ) : <div key={key} className={style}>{header}</div>;
          })}
        </div>
      ) : (<div className="maple-rs-empty">無連結技能資料</div>)}
    </div>
  );
};

// 極限屬性區塊
const HyperStatSection = ({ hyperStat }: Pick<DashboardData, 'hyperStat'>) => {
  const [selectedPreset, setSelectedPreset] = useState<PresetNo>();
  useEffect(() => setSelectedPreset(undefined), [hyperStat]);
  const { activePresetNo, presetNo, stats, remainPoints } = getHyperStatPreset(hyperStat, selectedPreset);
  const activeStats = stats.filter(stat => stat.stat_level > 0).sort((a, b) => b.stat_level - a.stat_level);
  
  return (
    <>
      <SectionHeader
        icon={<CheckSquare />}
        title="極限屬性 (Hyper Stats)"
        presetState={{ current: presetNo, setCurrent: setSelectedPreset, active: activePresetNo }}
        meta={<>
          {hyperStat?.use_available_hyper_stat != null && <span className="maple-rs-meta-inline">可用點數 <strong className="font-mono">{hyperStat.use_available_hyper_stat}</strong></span>}
          {remainPoints != null && <span className="maple-rs-meta-inline">預設 {presetNo} 剩餘點數 <strong className="font-mono">{remainPoints}</strong></span>}
        </>}
      />
      {activeStats.length > 0 ? (
        <div className="maple-rs-hyper-grid" key={presetNo}>
          {activeStats.map((stat, idx) => (
            <div key={idx} className="maple-rs-hyper-item">
              <div className="maple-rs-hyper-top">
                <span className="maple-rs-hyper-name">{stat.stat_type}</span>
                <span className="maple-rs-hyper-lv">Lv.{stat.stat_level} / 15</span>
              </div>
              <div className="rs-level-meter" aria-hidden="true">
                {Array.from({ length: 15 }, (_, i) => (
                  <span key={i} className={i < Number(stat.stat_level) ? 'is-filled' : undefined} />
                ))}
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="maple-rs-hyper-val">{stat.stat_increase}</span>
                {stat.stat_point != null && <span className="maple-rs-note">已分配 {stat.stat_point} 點</span>}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="maple-rs-empty">此預設未配置屬性</div>
      )}
    </>
  );
};

// [修正後] 冠軍卡片 (使用 maplestorytw 路徑)
const ChampionCard: React.FC<{
    champ: UnionChampionInfo & { character_image?: string; champion_level?: number };
    apiKey: string;
}> = ({ champ, apiKey }) => {
    const [image, setImage] = useState<string | undefined>(champ.character_image);
    const [championLevel, setChampionLevel] = useState<number | undefined>(champ.champion_level);
    const bgImage = getChampionBgImage(champ.champion_class);

    useEffect(() => {
      if ((image && championLevel !== undefined) || !champ.champion_name) return;

      const fetchImgAndLevel = async () => {
        try {
          const basicData = await fetchCharacterBasic(champ.champion_name, apiKey);
          if (!basicData) return;
          if (basicData.character_image) setImage(basicData.character_image);
          const level = Number(basicData.character_level);
          if (Number.isFinite(level)) setChampionLevel(level);
        } catch (e) { console.error("API Error:", e); }
      };
      fetchImgAndLevel();
    }, [champ.champion_name, apiKey, image, championLevel]);

    const effects = champ.champion_badge_info ?? [];
    const findStat = (...keywords: string[]) =>
      effects.find(b => keywords.some(k => b.stat.toLowerCase().includes(k.toLowerCase())))?.stat;

    const badges = [
      ['01.png', '全屬性', findStat('全屬性', 'All Stat')],
      ['02.png', '攻擊力/魔力', findStat('攻擊力', '魔力', 'Attack')],
      ['03.png', 'BOSS 傷害', findStat('Boss')],
      ['04.png', '爆擊傷害', findStat('爆擊傷害', 'Critical Damage')],
      ['05.png', '無視防禦', findStat('無視', 'Ignore')],
    ] as const;

    const [activeFlag, setActiveFlag] = useState<{ label: string; stat?: string; anchor: HTMLElement } | null>(null);
    const flagTooltipRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
      if (!activeFlag || !flagTooltipRef.current) return;
      const position = () => {
        const tip = flagTooltipRef.current;
        if (!tip) return;
        const rect = activeFlag.anchor.getBoundingClientRect();
        const { width, height } = tip.getBoundingClientRect();
        const vw = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth);
        const left = Math.max(10, Math.min(rect.left + rect.width / 2 - width / 2, vw - width - 10));
        const top = rect.top >= height + 12 ? rect.top - height - 8 : rect.bottom + 8;
        tip.style.left = `${left}px`;
        tip.style.top = `${Math.max(10, top)}px`;
      };
      position();
      window.addEventListener('resize', position);
      window.addEventListener('scroll', position, true);
      return () => {
        window.removeEventListener('resize', position);
        window.removeEventListener('scroll', position, true);
      };
    }, [activeFlag]);

    return (
      <div className="maple-champion-card">
        <div className="maple-champion-top">
          <span className="maple-rs-champion-grade">{champ.champion_grade}</span>
          <span className="maple-champion-level">Lv.{championLevel ?? '-'}</span>
        </div>
        <div className="maple-champion-stage" style={{ '--smoke': CHAMPION_SMOKE[bgImage], '--smoke-image': `url("${championAsset('smoke.webp')}")` } as React.CSSProperties}>
          <span className="maple-champion-smoke" aria-hidden="true"><i /><i /></span>
          <img src={championAsset(bgImage)} alt="" className="maple-champion-statue" />
          {image && <img src={`${image.split('?')[0]}?width=300&height=300`} alt={champ.champion_name} className="maple-champion-character" />}
          <span className="maple-champion-smoke is-front" aria-hidden="true"><i /></span>
        </div>
        <div className="maple-champion-name">
          <span className="maple-rs-champion-meta">{champ.champion_slot != null && `欄位 ${champ.champion_slot} · `}{champ.champion_class}</span>
          <span className="maple-rs-champion-name">{champ.champion_name}</span>
        </div>
        <div className="maple-champion-flags">
          {badges.map(([file, label, stat]) => {
            const active = Boolean(stat);
            const tipText = stat ? `${label}：${stat}` : `${label}：尚未獲得`;
            return (
              <button
                key={file}
                type="button"
                data-no-glass=""
                className="maple-champion-flag-btn"
                title={tipText}
                aria-label={tipText}
                onMouseEnter={e => setActiveFlag({ label, stat, anchor: e.currentTarget })}
                onMouseLeave={() => setActiveFlag(cur => (cur?.label === label ? null : cur))}
                onFocus={e => setActiveFlag({ label, stat, anchor: e.currentTarget })}
                onBlur={() => setActiveFlag(cur => (cur?.label === label ? null : cur))}
                onClick={e => {
                  e.stopPropagation();
                  setActiveFlag(cur => (cur?.label === label ? null : { label, stat, anchor: e.currentTarget }));
                }}
              >
                <img src={championAsset(file)} alt={label} className={active ? 'is-active' : undefined} />
              </button>
            );
          })}
        </div>
        {activeFlag && typeof document !== 'undefined' && createPortal(
          <div ref={flagTooltipRef} role="tooltip" className="maple-champion-flag-tooltip">
            <div className="maple-champion-flag-tooltip-title">{activeFlag.label}</div>
            <div className={activeFlag.stat ? 'maple-champion-flag-tooltip-stat' : 'maple-champion-flag-tooltip-empty'}>
              {activeFlag.stat || '尚未獲得此徽章'}
            </div>
          </div>,
          document.body,
        )}
      </div>
    );
};

// ---------------------------
// 4. 主元件 CharacterDetails
// ---------------------------

// 寵物裝備 Tooltip：統一採用站內裝備區深色遊戲 Tooltip 風格 + Portal 智慧定位
const PetEquipDisplay: React.FC<{ equip: PetEquipment }> = ({ equip }) => {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [posStyle, setPosStyle] = useState<React.CSSProperties>({ visibility: 'hidden' });
  const visible = pinned || hovered;

  const hasVisibleContent = Boolean(
    equip?.item_icon || equip?.item_shape_icon ||
    equip?.item_name ||
    equip?.item_description ||
    (typeof equip?.scroll_upgrade === 'number' && equip.scroll_upgrade > 0) ||
    (typeof equip?.scroll_upgradable === 'number' && equip.scroll_upgradable > 0) ||
    (Array.isArray(equip?.item_option) && equip.item_option.length > 0)
  );

  useEffect(() => {
    if (!pinned) return;
    const onOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !tooltipRef.current?.contains(target)) setPinned(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPinned(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [pinned]);

  useLayoutEffect(() => {
    if (!visible) return;
    const updatePosition = () => {
      const trigger = triggerRef.current;
      const tip = tooltipRef.current;
      if (!trigger || !tip) return;
      const rect = trigger.getBoundingClientRect();
      const tipRect = tip.getBoundingClientRect();
      const vw = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth);
      const vh = window.innerHeight;
      const padding = 10;
      const width = tipRect.width || 272;
      const height = tipRect.height || 180;
      const left = Math.max(padding, Math.min(rect.left + rect.width / 2 - width / 2, vw - width - padding));
      const top = rect.top >= height + 14 ? rect.top - height - 10 : Math.min(vh - height - padding, rect.bottom + 10);
      setPosStyle({ left, top: Math.max(padding, top), visibility: 'visible' });
    };
    updatePosition();
    const frame = window.requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [visible]);

  if (!equip || !hasVisibleContent) return null;
  const iconSrc = equip.item_icon || equip.item_shape_icon || undefined;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-no-glass=""
        aria-expanded={visible}
        aria-label={`檢視寵物裝備：${equip.item_name || '寵物裝備'}`}
        className="shrink-0 w-9 h-9 rounded-lg p-1 flex items-center justify-center cursor-pointer transition-colors"
        style={{ background: 'var(--rs-fill)', border: '1px solid var(--rs-line)' }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        onClick={event => {
          event.stopPropagation();
          setPinned(value => !value);
        }}
      >
        {iconSrc && <img src={iconSrc} alt={equip.item_name || '寵物裝備'} className="w-7 h-7 object-contain" />}
      </button>

      {visible && typeof document !== 'undefined' && createPortal(
        <div
          ref={tooltipRef}
          role="tooltip"
          style={posStyle}
          className={`fixed z-[20000] w-[280px] max-w-[calc(100vw-20px)] ${pinned ? 'pointer-events-auto' : 'pointer-events-none'}`}
        >
          <PetEquipmentTooltip equip={equip} />
        </div>,
        document.body,
      )}
    </>
  );
};

const formatPetDate = (value?: string) => {
  if (!value) return '-';
  if (isPermanentExpiry(value)) return '永久';
  return value.replace('T', ' ').replace('+08:00', '');
};

const PET_PERCENT_TYPE_PATTERN = /%|％|傷害|經驗值獲得量|爆擊機?率|無視.*防禦率|楓幣獲得量|道具掉落率|加持技能持續時間|最大\s*HP|最大\s*MP/i;

// 台版專屬「寵物強化箱」官方 1/2/3 隻重疊遞增累加表（Nexon API 多隻重疊時會重複回傳最高階數值，需依序還原）
const TMS_PET_REINFORCEMENT_TABLE: readonly {
  pattern: RegExp;
  unit: '%' | '';
  tiers: readonly [number, number, number];
}[] = [
  { pattern: /物理攻擊力|魔法攻擊力|攻擊力|魔力/i, unit: '', tiers: [3, 6, 9] },
  { pattern: /boss|首領/i, unit: '%', tiers: [5, 7, 8] },
  { pattern: /無視/i, unit: '%', tiers: [5, 7, 8] },
  { pattern: /爆擊|暴擊/i, unit: '%', tiers: [7, 10, 13] },
  { pattern: /hp|mp/i, unit: '%', tiers: [7, 10, 13] },
  { pattern: /經驗/i, unit: '%', tiers: [5, 7, 8] },
];

const formatPetPotentialValue = (raw: string | number, isPercent: boolean): string => {
  const text = String(raw).trim();
  if (!text) return '';
  if (!/\d/.test(text)) return text;
  const hasPercentUnit = isPercent || /[%％]/.test(text);
  let core = text.replace(/[%％]/g, '').replace(/^\++/, '+').trim();
  if (!/^[+-]/.test(core)) core = `+${core}`;
  return hasPercentUnit ? `${core}%` : core;
};

const parseNumericPotential = (raw?: string | number | null): number | null => {
  if (raw == null) return null;
  const cleaned = String(raw).replace(/[+%％\s]/g, '');
  if (!cleaned || !/^-?\d+(?:\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
};

interface ResolvedPetPotential {
  step: string;
  type: string;
  values: string;
  numericValue: number | null;
  unit: '%' | '';
}

const resolvePetReinforcements = (petEquipment?: PetEquipment | null) => {
  const perPet: Record<1 | 2 | 3, ResolvedPetPotential[]> = { 1: [], 2: [], 3: [] };
  if (!petEquipment) return { perPet, totals: [] as { type: string; total: number; unit: '%' | ''; breakdown: string[] }[] };

  const activePets = ([1, 2, 3] as const).filter(num => Boolean(petEquipment[`pet_${num}_name`]));
  const typeCount = new Map<string, number>();

  activePets.forEach(num => {
    const seenInPet = new Set<string>();
    (petEquipment[`pet_${num}_potential`] ?? []).forEach(potential => {
      const type = potential?.potential_type?.trim();
      if (!type || seenInPet.has(type)) return;
      seenInPet.add(type);
      typeCount.set(type, (typeCount.get(type) ?? 0) + 1);
    });
  });

  const runningRank = new Map<string, number>();
  const summaryMap = new Map<string, { type: string; total: number; unit: '%' | ''; breakdown: string[] }>();

  activePets.forEach(num => {
    const list = (petEquipment[`pet_${num}_potential`] ?? []).flatMap((potential, index) => {
      if (!potential) return [];
      const type = potential.potential_type?.trim() ?? '';
      const raw1 = potential.potential_increase1 ?? potential.potential_increase_1;
      const raw2 = potential.potential_increase2 ?? potential.potential_increase_2;
      const rawList = [raw1, raw2].filter((value): value is string | number => value != null && String(value).trim() !== '');
      if (!type && rawList.length === 0) return [];

      const rule = type ? TMS_PET_REINFORCEMENT_TABLE.find(item => item.pattern.test(type)) : undefined;
      const isPercent = rule ? rule.unit === '%' : PET_PERCENT_TYPE_PATTERN.test(type);
      const unit: '%' | '' = isPercent ? '%' : '';
      const apiStepNum = Number.parseInt(String(potential.potential_step ?? '').trim(), 10);
      const totalPetsWithType = type ? (typeCount.get(type) ?? 0) : 0;
      const num1 = parseNumericPotential(raw1);
      const num2 = parseNumericPotential(raw2);

      // Nexon API 在 2/3 隻重疊時會把每隻都回傳為「最高階與最高階增量」，若吻合台版官方表則依序還原 1/2/3 階
      const matchesStackedApi =
        Boolean(rule) &&
        totalPetsWithType >= 2 &&
        totalPetsWithType <= 3 &&
        apiStepNum === totalPetsWithType &&
        num1 !== null &&
        num1 === rule!.tiers[apiStepNum - 1] &&
        (num2 === null || num2 === rule!.tiers[apiStepNum - 1]);

      if (matchesStackedApi && rule && type) {
        const rank = Math.min(3, (runningRank.get(type) ?? 0) + 1);
        runningRank.set(type, rank);
        const tierVal = rule.tiers[rank - 1];
        const formattedSingle = formatPetPotentialValue(tierVal, isPercent);
        const values = num2 !== null ? `${formattedSingle} / ${formattedSingle}` : formattedSingle;
        const entry = summaryMap.get(type) ?? { type, total: 0, unit, breakdown: [] };
        entry.total += tierVal;
        entry.breakdown.push(`${tierVal}${unit}`);
        summaryMap.set(type, entry);
        return [{ step: String(rank), type, values, numericValue: tierVal, unit }];
      }

      const values = rawList.map(value => formatPetPotentialValue(value, isPercent)).join(' / ');
      const step = String(potential.potential_step || index + 1).trim();
      if (type && num1 !== null && num2 === null) {
        const entry = summaryMap.get(type) ?? { type, total: 0, unit, breakdown: [] };
        entry.total += num1;
        entry.breakdown.push(`${num1}${unit}`);
        summaryMap.set(type, entry);
      }
      return [{ step, type, values, numericValue: num1, unit }];
    });

    perPet[num] = list;
  });

  const totals = Array.from(summaryMap.values()).filter(item => item.breakdown.length >= 2);
  return { perPet, totals };
};

const CharacterDetails: React.FC<CharacterDetailsProps> = ({ data, apiKey }) => {
  const { union, unionArtifact, symbolEquipment, petEquipment, familiar, setEffect, vMatrix, hexaMatrix, hexaMatrixStat, dojo, linkSkill, skill0, skill1, skill2, skill3, skill4, skillHyper, skill5, skill6, hyperStat, unionChampion } = data;
  const artifactExp = unionArtifact?.union_artifact_exp ?? union?.union_artifact_exp;
  const artifactPoints = union?.union_artifact_point ?? unionArtifact?.union_artifact_point;
  const crystals = unionArtifact ? artifactSlots(unionArtifact.union_artifact_crystal ?? []) : [];
  const slotPoints = vMatrix?.character_v_matrix_remain_slot_upgrade_point;
  const [includeJanus, setIncludeJanus] = useState(true);
  const [includeHecate, setIncludeHecate] = useState(true);
  const [hexaPreset, setHexaPreset] = useState(0);
  useEffect(() => setHexaPreset(0), [hexaMatrixStat]);
  const savedCores = [hexaMatrixStat?.preset_hexa_stat_core, hexaMatrixStat?.preset_hexa_stat_core_2, hexaMatrixStat?.preset_hexa_stat_core_3];
  const savedCount = Math.max(...savedCores.map(group => group?.length ?? 0));
  const hexaCores = hexaPreset
    ? savedCores.map(group => group?.[hexaPreset - 1])
    : [hexaMatrixStat?.character_hexa_stat_core?.[0], hexaMatrixStat?.character_hexa_stat_core_2?.[0], hexaMatrixStat?.character_hexa_stat_core_3?.[0]];
  const commonSkillFlags = { JANUS: includeJanus, HECATE: includeHecate };

  const commonSkillButtons = [
    { key: 'JANUS', active: includeJanus, onClick: () => setIncludeJanus(!includeJanus), label: '靈魂雅努斯' },
    { key: 'HECATE', active: includeHecate, onClick: () => setIncludeHecate(!includeHecate), label: '靈魂赫卡忒' },
  ];

  const findSkillIcon = (name: string) => {
      if (!name) return undefined;
      const cleanName = name.replace(/ Node$/, '').split('/')[0].trim();
      const searchIn = (skills?: any) => {
          if (!skills?.character_skill) return undefined;
          let found = skills.character_skill.find((s: any) => s.skill_name === cleanName);
          if (!found) found = skills.character_skill.find((s: any) => {
            const skillName = String(s?.skill_name || '');
            return Boolean(skillName) && (cleanName.includes(skillName) || skillName.includes(cleanName));
          });
          return found?.skill_icon;
      };
      return searchIn(skill6) || searchIn(skill5) || searchIn(skillHyper) || searchIn(skill4) || searchIn(skill3) || searchIn(skill2) || searchIn(skill1) || searchIn(skill0);
  };

  const calculateHexaStatValue = (name: string, level: number, isMain: boolean = false): number => {
    if (level === 0) return 0;
    let units = level;
    if (isMain && level <= 10) {
        const curve = [0, 1, 2, 3, 4, 6, 8, 10, 13, 16, 20];
        units = curve[level] || level;
    }
    let unitValue = 0;
    const label = String(name || '');
    if (['STR', 'DEX', 'INT', 'LUK'].some(s => label.includes(s)) || label.includes('主要屬性')) unitValue = 100;
    else if (label.toLowerCase().includes('boss') || label.includes('無視') || label.includes('防禦')) unitValue = 1;
    else if (label.includes('爆擊傷害') || label.includes('Critical Damage')) unitValue = 0.35;
    else if (HEXA_DAMAGE.test(label)) unitValue = 0.75;
    else if (label.includes('攻擊力') || label.includes('Attack') || label.includes('魔法') || label.includes('魔力')) unitValue = 5;
    return units * unitValue;
  };

  const formatHexaValue = (label: string, val: number) => {
    const isPercent = /boss|無視|防禦|爆擊傷害|Critical/i.test(label) || HEXA_DAMAGE.test(label);
    return isPercent ? `+${val.toFixed(2)}%` : `+${val}`;
  };

  const getHexaStatValue = (name: string, level: number, isMain = false) => {
    const val = calculateHexaStatValue(name, level, isMain);
    return val ? formatHexaValue(name, val) : level > 0 ? `Lv.${level}` : '';
  };

  return (
    <div className="maple-character-details flex flex-col gap-6 mt-6">
      <div className="maple-result-surface maple-rs-card min-w-0 w-full">
        <HyperStatSection hyperStat={hyperStat} />
      </div>

      {/* 連結技能 - w-full + min-w-0 */}
      <div className="w-full min-w-0">
        <LinkSkillSection linkSkill={linkSkill} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <div className="flex flex-col gap-6 min-w-0">

      {/* Union & Artifact - w-full + min-w-0 */}
      <div className="maple-result-surface maple-rs-card w-full max-w-full min-w-0">
        <SectionHeader icon={<UnionBadge key={union?.union_grade} grade={union?.union_grade} />} title="聯盟 & 神器" />
        {(union || unionArtifact) && (
          <dl className="maple-rs-kpi-strip has-dividers">
            {union && (
              <div className="maple-rs-kpi-item">
                <dt className="maple-rs-kpi-label">聯盟等級</dt>
                <dd className="maple-rs-kpi-value is-accent">{union.union_level ?? '尚無資料'}</dd>
                <div className="maple-rs-kpi-note">{union.union_grade ?? '尚無資料'}</div>
              </div>
            )}
            {(unionArtifact || union?.union_artifact_level != null || artifactExp != null || artifactPoints != null) && (
              <div className="maple-rs-kpi-item">
                <dt className="maple-rs-kpi-label">神器等級</dt>
                <dd className="maple-rs-kpi-value">
                  {unionArtifact?.union_artifact_level ?? unionArtifact?.level ?? union?.union_artifact_level ?? '-'}
                </dd>
                {artifactExp != null && <div className="maple-rs-kpi-note">神器經驗值 {artifactExp.toLocaleString()}</div>}
                {artifactPoints != null && <div className="maple-rs-kpi-note">神器點數 {artifactPoints.toLocaleString()}</div>}
              </div>
            )}
          </dl>
        )}

        {unionArtifact && (
          <>
            <div className="maple-rs-divider">
              <div className="maple-rs-crystal-grid">
                {crystals.map(({ crystal, name }, idx) => {
                  const expired = crystal?.validity_flag === '1';
                  const level = crystal?.level ?? 0;
                  const active = level > 0 && !expired;
                  const isLastSingleMobile = idx === crystals.length - 1 && crystals.length % 2 === 1;

                  return (
                    <div key={`${idx}-${name}`} className={`maple-rs-crystal-item ${active ? '' : 'is-inactive'} ${isLastSingleMobile ? 'col-span-2 lg:col-span-1' : ''}`}>
                      <ArtifactCrystalArt key={`${level}-${active}`} name={name} level={level} active={active} />
                      <div className="flex-1 min-w-0">
                        <div className="maple-rs-crystal-name">
                          {name} <span style={{ color: active ? 'var(--rs-cyan)' : 'var(--rs-muted)' }}>Lv.{level}</span>
                          {expired && <strong style={{ color: 'var(--hb-error)' }}> 已過期</strong>}
                        </div>
                        {crystal && (active || expired) ? (
                          <>
                            <div className="maple-rs-crystal-opt">{crystal?.crystal_option_name_1}</div>
                            <div className="maple-rs-crystal-opt">{crystal?.crystal_option_name_2}</div>
                            <div className="maple-rs-crystal-opt">{crystal?.crystal_option_name_3}</div>
                            {crystal.date_expire && <time className="maple-rs-crystal-opt" dateTime={crystal.date_expire}>到期 {formatCrystalExpiry(crystal.date_expire)}</time>}
                          </>
                        ) : (
                          <div className="maple-rs-crystal-opt">未啟用</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {!!unionArtifact.union_artifact_effect?.length && (
              <div className="maple-rs-divider">
                <div className="maple-rs-subhead">
                  <h4 className="maple-rs-subhead-title"><Star aria-hidden="true" /> 神器效果總和</h4>
                </div>
                <div className="maple-rs-stat-grid">
                  {unionArtifact.union_artifact_effect.map((effect, i) => (
                    <div key={i} className="maple-rs-stat-row">
                      <span className="maple-rs-stat-name" style={{ color: 'var(--rs-ink)' }}>{effect.name}</span>
                      {effect.level != null && <span className="maple-rs-stat-val font-mono">Lv.{effect.level}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Pets - left column card */}
      <div className="maple-result-surface maple-rs-card w-full min-w-0">
        <SectionHeader icon={<PawPrint />} title="寵物資訊" />
        {petEquipment ? (() => {
          const { perPet, totals } = resolvePetReinforcements(petEquipment);
          return (
          <div>
            {totals.length > 0 && (
              <div className="maple-rs-pet-summary" aria-label="寵物強化效果總和">
                <div className="maple-rs-pet-summary-head">
                  <span className="maple-rs-pet-summary-title">寵物強化總和</span>
                  <span className="maple-rs-note">依台版 1～3 隻遞增累加計算</span>
                </div>
                <div className="maple-rs-pet-summary-list">
                  {totals.map(item => (
                    <div key={item.type} className="maple-rs-pet-summary-row">
                      <span className="maple-rs-pet-summary-name">{item.type}</span>
                      <span className="maple-rs-pet-summary-val font-mono">
                        +{item.total}{item.unit}
                        <span className="maple-rs-pet-summary-break">({item.breakdown.join(' + ')})</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {([1, 2, 3] as const).map(num => {
              const petName = petEquipment[`pet_${num}_name`];
              if (!petName) return null;
              const petNick = petEquipment[`pet_${num}_nickname`];
              const petIcon = petEquipment[`pet_${num}_icon`];
              const petDescription = petEquipment[`pet_${num}_description`];
              const petType = petEquipment[`pet_${num}_pet_type`];
              const petSkills = petEquipment[`pet_${num}_skill`];
              const petExpire = petEquipment[`pet_${num}_date_expire`];
              const petAppearance = petEquipment[`pet_${num}_appearance`];
              const petAppearanceIcon = petEquipment[`pet_${num}_appearance_icon`];
              const petAuto = petEquipment[`pet_${num}_auto_skill`];
              const petEquip = petEquipment[`pet_${num}_equipment`];
              const potentials = perPet[num];
              return (
                <div key={num} className="maple-rs-pet-item">
                  <div className="flex items-start gap-3">
                    <img src={petIcon} alt={petName} className="maple-rs-pet-avatar" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <div className="font-bold text-sm break-words" style={{ color: 'var(--rs-ink)' }}>{petNick || petName}</div>
                        {petType && <span className="maple-pet-type-badge">{petType}</span>}
                      </div>
                      {petNick && petNick !== petName && <div className="maple-rs-note mt-0.5">名稱：{petName}</div>}
                      {petDescription && <div className="maple-rs-muted mt-1">{petDescription}</div>}
                    </div>
                    {petEquip && <PetEquipDisplay equip={petEquip} />}
                  </div>

                  <div className="maple-rs-pet-meta-grid">
                    <div className="space-y-1">
                      <div>魔法時間：<span className="maple-rs-pet-val font-mono">{formatPetDate(petExpire)}</span></div>
                      <div className="flex items-center gap-1.5">
                        <span>外型：<span className="maple-rs-pet-val">{petAppearance || '-'}</span></span>
                        {petAppearanceIcon && <img src={petAppearanceIcon} alt={petAppearance || petName} className="w-4 h-4 rounded object-contain" />}
                      </div>
                      {(petEquip?.item_shape || petEquip?.item_shape_icon) && (
                        <div className="flex items-center gap-1.5">
                          <span>裝備外型：<span className="maple-rs-pet-val">{petEquip.item_shape}</span></span>
                          {petEquip.item_shape_icon && <img src={petEquip.item_shape_icon} alt={petEquip.item_shape || '裝備外型'} className="w-5 h-5 object-contain" />}
                        </div>
                      )}
                      <div>技能：<span className="maple-rs-pet-val">{petSkills && petSkills.length > 0 ? petSkills.join('、') : '-'}</span></div>
                    </div>

                    <div className="space-y-1.5">
                      <div>
                        <div className="font-bold mb-1" style={{ color: 'var(--rs-ink)' }}>自動加持技能</div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            {petAuto?.skill_1_icon && <img src={petAuto.skill_1_icon} className="w-4 h-4" />}
                            <span className="maple-rs-pet-val">{petAuto?.skill_1 || '-'}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {petAuto?.skill_2_icon && <img src={petAuto.skill_2_icon} className="w-4 h-4" />}
                            <span className="maple-rs-pet-val">{petAuto?.skill_2 || '-'}</span>
                          </div>
                        </div>
                      </div>
                      <div className="pt-1">
                        <div className="font-bold mb-1" style={{ color: 'var(--rs-ink)' }}>寵物強化</div>
                        {potentials.length ? (
                          <div className="space-y-1">
                            {potentials.map(({ step, type, values }, idx) => (
                              <div key={`${step}-${idx}`} className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                                <span className="maple-pet-step-badge">
                                  {/^\d+$/.test(step) ? `${step} 階` : step}
                                </span>
                                <span className="maple-rs-pet-val">
                                  {[type, values].filter(Boolean).join(' ')}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="maple-rs-note">尚未強化</div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          );
        })() : (<div className="maple-rs-empty">無寵物資料</div>)}
      </div>

      </div>

      <div className="flex flex-col gap-6 min-w-0">

      {/* Symbols - right column top card */}
      <div className="maple-result-surface maple-rs-card w-full min-w-0">
        <SectionHeader icon={<Hexagon />} title="符文 & 力量" />
        {symbolEquipment && (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {symbolEquipment.symbol.map((sym, idx) => (
              <CoreItem key={idx} icon={sym.symbol_icon} name={sym.symbol_name} level={sym.symbol_level} />
            ))}
          </div>
        )}
        {symbolEquipment && (() => {
          const parseApiNumber = (val: string | undefined | null): number => {
            if (!val) return 0;
            const cleanVal = String(val).replace(/[^0-9.-]/g, '');
            const num = Number(cleanVal);
            return isNaN(num) ? 0 : num;
          };
          type SymbolRates = Partial<Record<`symbol_${'drop' | 'meso' | 'exp'}_rate${'' | 'string'}`, string>>;
          const symbols: (typeof symbolEquipment.symbol[number] & SymbolRates)[] = symbolEquipment.symbol || [];
          let arcData = { force: 0, stat: 0 };
          let autData = { force: 0, stat: 0 };
          let rates = { drop: 0, meso: 0, exp: 0 };
          symbols.forEach(sym => {
            const force = parseApiNumber(sym.symbol_force);
            const name = sym.symbol_name || '';
            const currentStatTotal = parseApiNumber(sym.symbol_str) + parseApiNumber(sym.symbol_dex) + parseApiNumber(sym.symbol_int) + parseApiNumber(sym.symbol_luk) + parseApiNumber(sym.symbol_hp);
            rates.drop += parseApiNumber(sym.symbol_drop_ratestring || sym.symbol_drop_rate);
            rates.meso += parseApiNumber(sym.symbol_meso_ratestring || sym.symbol_meso_rate);
            rates.exp += parseApiNumber(sym.symbol_exp_ratestring || sym.symbol_exp_rate);
            if (name.includes('神秘') || name.includes('祕法') || name.includes('Arcane')) {
              arcData.force += force;
              arcData.stat += currentStatTotal;
            } else if (name.includes('真實') || name.includes('異常') || name.includes('Authentic')) { 
              autData.force += force;
              autData.stat += currentStatTotal;
            }
          });
          const finalArcStat = data?.stat?.final_stat?.find((s: any) => s.stat_name === '神祕力量' || s.stat_name === '神秘力量' || s.stat_name === 'Arcane Power');
          const finalAutStat = data?.stat?.final_stat?.find((s: any) => s.stat_name === '真實之力' || s.stat_name === 'Authentic Force');
          const finalArcValue = parseApiNumber(finalArcStat?.stat_value);
          const finalAutValue = parseApiNumber(finalAutStat?.stat_value);
          const arcDiff = Math.max(0, finalArcValue - arcData.force);
          const autDiff = Math.max(0, finalAutValue - autData.force);
          const hasRates = rates.drop > 0 || rates.meso > 0 || rates.exp > 0;

          return (
            <div className="maple-rs-divider">
              <div className="maple-rs-subhead">
                <h4 className="maple-rs-subhead-title"><Hexagon aria-hidden="true" /> 符文詳細統計</h4>
              </div>
              <div className="maple-rs-force-grid">
                <div className="maple-rs-force-col">
                  <div className="maple-rs-force-title">ARC · 神秘力量</div>
                  <div className="maple-rs-force-main">
                    <span className="maple-rs-muted">力量總和</span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="maple-rs-force-num font-mono">{arcData.force.toLocaleString()}</span>
                      {arcDiff > 0 && <span className="maple-rs-force-bonus font-mono" title={`來自公會技能/極限屬性/稱號: +${arcDiff}`}>+{arcDiff}</span>}
                    </div>
                  </div>
                  <div className="maple-rs-force-row">
                    <span>屬性加成</span>
                    <strong className="font-mono">+{arcData.stat.toLocaleString()}</strong>
                  </div>
                </div>
                <div className="maple-rs-force-col">
                  <div className="maple-rs-force-title">AUT · 真實力量</div>
                  <div className="maple-rs-force-main">
                    <span className="maple-rs-muted">力量總和</span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="maple-rs-force-num font-mono">{autData.force.toLocaleString()}</span>
                      {autDiff > 0 && <span className="maple-rs-force-bonus font-mono" title={`來自公會技能/極限屬性/稱號: +${autDiff}`}>+{autDiff}</span>}
                    </div>
                  </div>
                  <div className="maple-rs-force-row">
                    <span>屬性加成</span>
                    <strong className="font-mono">+{autData.stat.toLocaleString()}</strong>
                  </div>
                  {hasRates && (
                    <>
                      {rates.drop > 0 && <div className="maple-rs-force-row"><span>道具掉落率</span><strong className="font-mono" style={{ color: 'var(--rs-cyan)' }}>+{rates.drop}%</strong></div>}
                      {rates.meso > 0 && <div className="maple-rs-force-row"><span>楓幣獲得量</span><strong className="font-mono" style={{ color: 'var(--rs-cyan)' }}>+{rates.meso}%</strong></div>}
                      {rates.exp > 0 && <div className="maple-rs-force-row"><span>經驗值獲得量</span><strong className="font-mono" style={{ color: 'var(--rs-cyan)' }}>+{rates.exp}%</strong></div>}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Set Effects - right column middle card */}
      <div className="maple-result-surface maple-rs-card w-full min-w-0">
        <SectionHeader icon={<Crown />} title="套裝效果" />
        <div>
          {setEffect?.set_effect.map((set, idx) => {
            const pending = (set.set_option_full ?? []).filter(info => info.set_count > set.total_set_count);
            const nextCount = Math.min(...pending.map(info => info.set_count));
            return (
              <div key={idx} className="maple-rs-set-group">
                <div className="maple-rs-set-head">
                  <span className="maple-rs-set-name">{set.set_name}</span>
                  <span className="maple-set-count-badge">已穿戴 {set.total_set_count} 件</span>
                </div>
                <div className="space-y-1">
                  {set.set_effect_info.map((info, i) => (
                    <div key={i} className="maple-rs-set-line">
                      <span className="maple-rs-set-count">{info.set_count}件</span>
                      <span className="min-w-0 flex-1" style={{ color: 'var(--rs-ink)' }}>{info.set_option}</span>
                    </div>
                  ))}
                  {pending.filter(info => info.set_count === nextCount).map((info, i) => (
                    <div key={i} className="maple-rs-set-line pt-1" style={{ borderTop: '1px dashed var(--rs-line)' }}>
                      <span className="maple-rs-set-count" style={{ color: 'var(--rs-muted)' }}>{info.set_count}件</span>
                      <span className="min-w-0 flex-1">下一階（還差 {nextCount - set.total_set_count} 件） {info.set_option}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dojo - right column bottom card */}
      <div className="maple-result-surface maple-rs-card w-full min-w-0">
           <SectionHeader icon={<Sword />} title="武陵道場" />
           {dojo ? (
             <div>
               <dl className="maple-rs-kpi-strip has-dividers">
                 <div className="maple-rs-kpi-item">
                   <dt className="maple-rs-kpi-label">最高樓層</dt>
                   <dd className="maple-rs-kpi-value is-accent font-mono">{dojo.dojang_best_floor}F</dd>
                 </div>
                 <div className="maple-rs-kpi-item">
                   <dt className="maple-rs-kpi-label">通關時間</dt>
                   <dd className="maple-rs-kpi-value font-mono">{Math.floor(dojo.dojang_best_time / 60)}分 {dojo.dojang_best_time % 60}秒</dd>
                 </div>
               </dl>
               <div className="maple-rs-note mt-3 text-right">紀錄日期：{dojo.date_dojang_record ? dojo.date_dojang_record.split('T')[0] : '-'}</div>
             </div>
           ) : (<div className="maple-rs-empty">無武陵道場紀錄</div>)}
      </div>

      </div>
      </div>

      <div className="space-y-6">
      {/* Skills (V/Hexa) - full width 6-column grid so upper 2-column masonry stays balanced */}
      <div className="maple-result-surface maple-rs-card maple-core-skills w-full min-w-0">
        {hexaMatrix && hexaMatrix.character_hexa_core_equipment && hexaMatrix.character_hexa_core_equipment.length > 0 && (
          <div>
            {(() => {
                const progress = calculateHexaProgress(hexaMatrix, commonSkillFlags);
                return (
                    <div className="mb-4">
                        <SectionHeader icon={<Atom />} title="核心技能 (V/Hexa)" />
                        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="maple-rs-subhead-title">HEXA 矩陣</h4>
                              {commonSkillButtons.map(button => (
                                <button key={button.key} type="button" data-no-glass="" aria-pressed={button.active} onClick={button.onClick} className={`maple-core-toggle ${button.active ? 'is-active' : ''}`}>
                                  {button.active ? <CheckSquare className="w-3 h-3" /> : <Square className="w-3 h-3" />}
                                  {button.active ? `計算${button.label}` : `排除${button.label}`}
                                </button>
                              ))}
                            </div>
                            <div className="min-w-0 md:text-right">
                                <div className="flex flex-wrap items-baseline gap-x-2 md:justify-end">
                                  <span className="maple-rs-muted">技能進度</span>
                                  <span className="maple-rs-hexa-progress-num font-mono">{progress.percent.toFixed(1)}%</span>
                                  <span className="maple-rs-note font-mono">({progress.current.toLocaleString()} / {progress.total.toLocaleString()} 碎片)</span>
                                </div>
                                <div className="maple-rs-progress-track mt-1.5 mb-1.5 md:ml-auto md:w-64">
                                  <div className="maple-rs-progress-fill" style={{ width: `${Math.min(progress.percent, 100)}%` }} />
                                </div>
                                <div className="maple-rs-note font-mono">
                                  距離滿級還需 <strong style={{ color: 'var(--rs-ink)' }}>{progress.remainingFragments.toLocaleString()}</strong> 碎片 / <strong style={{ color: 'var(--rs-cyan)' }}>{progress.remainingErda.toLocaleString()}</strong> 靈魂艾爾達
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {hexaMatrix.character_hexa_core_equipment.map((core, idx) => (
                   <CoreItem key={idx} icon={findSkillIcon(core.hexa_core_name)} name={core.hexa_core_name} level={core.hexa_core_level}>
                     {!!core.linked_skill?.length && (
                       <div className="maple-rs-note mt-1 w-full" style={{ overflowWrap: 'anywhere' }}>
                         關聯技能 ID {core.linked_skill.map(skill => skill.hexa_skill_id).join('、')}
                       </div>
                     )}
                   </CoreItem>
              ))}
            </div>
          </div>
        )}
        {(!hexaMatrix || !hexaMatrix.character_hexa_core_equipment || hexaMatrix.character_hexa_core_equipment.length === 0) && <SectionHeader icon={<Zap />} title="核心技能 (V/Hexa)" />}
        {vMatrix && vMatrix.character_v_core_equipment && (
          <div className={hexaMatrix && hexaMatrix.character_hexa_core_equipment && hexaMatrix.character_hexa_core_equipment.length > 0 ? 'maple-rs-divider' : ''}>
            <div className="maple-rs-subhead">
              <h4 className="maple-rs-subhead-title">V 矩陣</h4>
              {slotPoints != null && <span className="maple-rs-meta-inline">剩餘欄位強化點數 <strong>{slotPoints}</strong></span>}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {[...vMatrix.character_v_core_equipment].sort((a, b) => b.slot_level - a.slot_level).map(core => {
                const skills = [core.v_core_skill_1, core.v_core_skill_2, core.v_core_skill_3].filter(Boolean);
                return (
                  <CoreItem key={core.slot_id} icon={findSkillIcon(core.v_core_name)} name={core.v_core_name} level={core.v_core_level}>
                    <div className="maple-rs-note mt-1">{core.v_core_type} · 欄位強化 +{core.slot_level}</div>
                    {skills.length > 0 && <div className="maple-rs-note w-full" style={{ overflowWrap: 'anywhere' }}>強化技能 {skills.join('、')}</div>}
                  </CoreItem>
                );
              })}
            </div>
          </div>
        )}
      </div>

        <Familiar data={{ ...data, familiar }} />

        {/* HEXA Stats - full width like LinkSkillSection */}
        {hexaMatrixStat && (
        <div className="maple-result-surface maple-rs-card maple-hexa-stats w-full min-w-0">
          <SectionHeader icon={<Hexagon />} title="HEXA 屬性" meta={savedCount > 0 && (
            <MapleTabs<number> label="HEXA 屬性預設切換" className="maple-number-tabs" minSlot={40}
              value={hexaPreset} onChange={setHexaPreset}
              tabs={Array.from({ length: savedCount + 1 }, (_, key) => {
                const title = key === 0 ? '目前生效' : `儲存預設 ${key}`;
                return {
                  key,
                  label: (
                    <span title={title} aria-label={title}>
                      {key}{key === 0 && <span className="maple-tab-live" aria-hidden="true" />}
                    </span>
                  ),
                };
              })} />
          )} />
          {(() => {
            const totals: Record<string, number> = {};
            hexaCores.forEach(core => {
              if (!core) return;
              const addStat = (name: string, level: number, isMain: boolean = false) => {
                if (!name || level === 0) return;
                const val = calculateHexaStatValue(name, level, isMain);
                const key = HEXA_DAMAGE.test(name) ? '傷害增加' : name;
                if (val) totals[key] = (totals[key] || 0) + val;
              };
              addStat(core.main_stat_name, core.main_stat_level, true);
              addStat(core.sub_stat_name_1, core.sub_stat_level_1);
              addStat(core.sub_stat_name_2, core.sub_stat_level_2);
            });
            if (Object.keys(totals).length === 0) return null;
            return (
              <div className="mb-5">
                <div className="maple-rs-subhead">
                  <h4 className="maple-rs-subhead-title"><Star aria-hidden="true" /> 屬性總和</h4>
                </div>
                <div className="maple-rs-stat-grid is-wide">
                  {Object.entries(totals).map(([name, val]) => (
                      <div key={name} className="maple-rs-stat-row">
                        <span className="maple-rs-stat-name">{name.replace(/boss/gi, 'BOSS')}</span>
                        <span className="maple-rs-stat-val font-mono">{formatHexaValue(name, val)}</span>
                      </div>
                  ))}
                </div>
              </div>
            );
          })()}

          <div className="maple-rs-hexa-cores">
            {hexaCores.map((stat, coreIndex) => {
              if (!stat) {
                return (
                  <div key={coreIndex} className="maple-rs-hexa-core-empty">
                    <img src={HEXA_STAT_CORE_ICONS[coreIndex]} alt={`HEXA 屬性核心 ${coreIndex + 1}`} className="w-8 h-8 mb-2 object-contain opacity-60" />
                    <div className="text-sm font-bold">HEXA 屬性核心 {coreIndex + 1}</div>
                    <div className="maple-rs-note mt-0.5">{hexaPreset ? '此核心未儲存預設' : '未解鎖或無資料'}</div>
                  </div>
                );
              }
              return (
                <div key={coreIndex} className="maple-hexa-core">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img src={HEXA_STAT_CORE_ICONS[coreIndex]} alt={`HEXA 屬性核心 ${coreIndex + 1}`} className="w-8 h-8 object-contain flex-shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate" style={{ color: 'var(--rs-ink)' }}>HEXA 屬性核心 {coreIndex + 1}</div>
                        <div className="maple-rs-note">欄位 {stat.slot_id}</div>
                      </div>
                    </div>
                    <span className="maple-rs-meta-count">階級 {stat.stat_grade}</span>
                  </div>
                  <div>
                    <div className="maple-hexa-stat-row is-main">
                      <div className="flex justify-between items-baseline mb-0.5"><span className="maple-rs-hexa-row-tag">主屬性</span><span className="maple-rs-note font-mono">Lv.{stat.main_stat_level}</span></div>
                      <div className="flex justify-between items-baseline gap-2"><span className="text-sm font-semibold" style={{ color: 'var(--rs-ink)' }}>{String(stat.main_stat_name || '').replace(/boss/gi, 'BOSS')}</span><span className="maple-rs-hexa-row-val">{getHexaStatValue(stat.main_stat_name, stat.main_stat_level, true)}</span></div>
                      <div className="maple-rs-progress-track mt-1.5" style={{ height: '4px' }}><div className="maple-rs-progress-fill" style={{ width: `${(stat.main_stat_level / 10) * 100}%` }} /></div>
                    </div>
                    <div className="maple-hexa-stat-row">
                      <div className="flex justify-between items-baseline mb-0.5"><span className="maple-rs-hexa-row-tag">附加屬性 Ⅰ</span><span className="maple-rs-note font-mono">Lv.{stat.sub_stat_level_1}</span></div>
                      <div className="flex justify-between items-baseline gap-2"><span className="text-xs" style={{ color: 'var(--rs-muted)' }}>{String(stat.sub_stat_name_1 || '').replace(/boss/gi, 'BOSS')}</span><span className="maple-rs-hexa-row-val">{getHexaStatValue(stat.sub_stat_name_1, stat.sub_stat_level_1)}</span></div>
                      <div className="maple-rs-progress-track mt-1.5" style={{ height: '4px' }}><div className="maple-rs-progress-fill" style={{ width: `${(stat.sub_stat_level_1 / 10) * 100}%`, opacity: 0.65 }} /></div>
                    </div>
                    <div className="maple-hexa-stat-row">
                      <div className="flex justify-between items-baseline mb-0.5"><span className="maple-rs-hexa-row-tag">附加屬性 Ⅱ</span><span className="maple-rs-note font-mono">Lv.{stat.sub_stat_level_2}</span></div>
                      <div className="flex justify-between items-baseline gap-2"><span className="text-xs" style={{ color: 'var(--rs-muted)' }}>{String(stat.sub_stat_name_2 || '').replace(/boss/gi, 'BOSS')}</span><span className="maple-rs-hexa-row-val">{getHexaStatValue(stat.sub_stat_name_2, stat.sub_stat_level_2)}</span></div>
                      <div className="maple-rs-progress-track mt-1.5" style={{ height: '4px' }}><div className="maple-rs-progress-fill" style={{ width: `${(stat.sub_stat_level_2 / 10) * 100}%`, opacity: 0.65 }} /></div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        )}

        {/* --- Union Champion (聯盟冠軍) full width like LinkSkillSection --- */}
        {unionChampion && (
        <div className="maple-result-surface maple-rs-card w-full min-w-0">
          <SectionHeader icon={<Trophy />} title="聯盟冠軍" />

          <div className="maple-rs-champion-layout">

            {/* Left Column: 冠軍角色卡片 */}
            <div className="flex flex-col gap-3 min-w-0">
            <h4 className="maple-rs-subhead-title">
              <User aria-hidden="true" /> 冠軍角色
            </h4>
            {unionChampion.union_champion && unionChampion.union_champion.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {unionChampion.union_champion.map(champ => (
                  <ChampionCard key={champ.champion_name} champ={champ} apiKey={apiKey} />
                ))}
              </div>
            ) : (
              <div className="maple-rs-empty">無冠軍資料</div>
            )}
            </div>

            {/* Right Column: 冠軍徽章效果列表 */}
            <div className="flex flex-col gap-3 min-w-0">
            <h4 className="maple-rs-subhead-title">
              <Layers aria-hidden="true" /> 冠軍徽章效果
            </h4>
            <div className="maple-rs-badge-list">
              {unionChampion.champion_badge_total_info && unionChampion.champion_badge_total_info.length > 0 ? (
                unionChampion.champion_badge_total_info.map((info: any, idx: number) => {
                  const parts = info.stat.split(/(\d+(?:\.\d+)?(?:%|)?)/);
                  return (
                    <div key={idx} className="maple-rs-badge-row">
                      <span style={{ color: 'var(--rs-cyan)' }}>•</span>
                      <span>
                        {parts.map((part: string, i: number) => (
                          /\d/.test(part) ? <span key={i} className="maple-rs-badge-num">{part}</span> : <span key={i}>{part}</span>
                        ))}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="maple-rs-empty">無徽章效果</div>
              )}
            </div>
            </div>

          </div>
        </div>
        )}

        </div>

      <UnionRaiderSection union={union} unionRaider={data.unionRaider} />

    </div>
  );
};

export default React.memo(CharacterDetails);
