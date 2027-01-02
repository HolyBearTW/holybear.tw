import PowerTicker from './PowerTicker';
import MapleTabs from './MapleTabs';
import React, { useEffect, useState } from 'react';
import { fetchHexaSkills } from '../services/nexonService';
import { calculateHexaProgress, getHexaSetting } from '../services/hexaProgress';
import { useFullCharacterImage } from '../hooks/useFullCharacterImage';
import type { DashboardData } from '../types';
import MapleCheckup from './MapleCheckup';
import MapleSymbols from './MapleSymbols';
import MapleCompare from './MapleCompare';
import MapleTasks from './MapleTasks';
import MaplePropensity from './MaplePropensity';
import MentorshipPanel from './MentorshipPanel';
import CashSkillsPanel from './CashSkillsPanel';
import LinkSkillPanel from './LinkSkillPanel';
import SkillSearchPanel from './SkillSearchPanel';
import { Activity, ArrowUpRight, BookOpen, CalendarCheck, Flame, Gem, GitCompareArrows, Hexagon, Star } from 'lucide-react';
import { mapleAsset } from '../assets';
import { getJobBackgroundMap } from '../constants';
import './dashboard.css';
import './mapleTools.css';

const quantities = ['目標總量', '已有', '每日取得'];
const tools = [
  ['角色健檢', Activity], ['符文進度', Gem], ['HEXA 資源', Hexagon],
  ['角色比較', GitCompareArrows], ['我的功課', CalendarCheck], ['技能傳授', BookOpen],
] as const;
const shortTools = ['健檢', '符文', 'HEXA', '比較', '功課', '傳授'];
const ACTIVE_TAB_KEY = 'maple:tools-active-tab';

function readSavedActiveTab(): string {
  if (typeof localStorage === 'undefined') return tools[0][0];
  try {
    const saved = localStorage.getItem(ACTIVE_TAB_KEY);
    if (saved && tools.some(([label]) => label === saved)) return saved;
  } catch { /* ignore storage errors */ }
  return tools[0][0];
}

function readSavedTargets(ocid: string): Record<string, number> {
  if (typeof localStorage === 'undefined' || !ocid) return {};
  try {
    const parsed = JSON.parse(localStorage.getItem('maple:hexa-plan:' + ocid) ?? '{}');
    if (!parsed || typeof parsed !== 'object') return {};
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, number] =>
        typeof entry[1] === 'number' && Number.isInteger(entry[1]) && entry[1] >= 1 && entry[1] <= 30),
    );
  } catch {
    return {};
  }
}

export default function MapleTools({ data, favorites, toggleFavorite, toolsOnly, onFull }: {
  data: DashboardData;
  favorites: string[];
  toggleFavorite?: (event: React.MouseEvent, name: string) => void;
  toolsOnly: boolean;
  onFull?: () => void;
}) {
  const [active, setActive] = useState<string>(readSavedActiveTab);
  const selectTab = (tool: string) => {
    setActive(tool);
    if (typeof localStorage === 'undefined') return;
    try { localStorage.setItem(ACTIVE_TAB_KEY, tool); } catch { /* ignore storage errors */ }
  };
  const [skillView, setSkillView] = useState('傳授配置');
  const [resources, setResources] = useState<Record<string, number>>({});
  const cores = data.hexaMatrix?.character_hexa_core_equipment;
  const [common, setCommon] = useState({ JANUS: true, HECATE: true });
  const [custom, setCustom] = useState(false);
  const [planning, setPlanning] = useState(false);
  const hexaActive = active === 'HEXA 資源';
  const [editedTargets, setEditedTargets] = useState<Record<string, number>>();
  const targets = React.useMemo<Record<string, number>>(() => hexaActive ? editedTargets ?? readSavedTargets(data.ocid) : {},
    [hexaActive, editedTargets, data.ocid]);
  const [loaded, setLoaded] = useState<{ data: DashboardData; skills: DashboardData['skill6'] }>();

  useEffect(() => {
    setEditedTargets(undefined);
    setResources({});
    setCommon({ JANUS: true, HECATE: true });
    setPlanning(false);
    setCustom(false);
  }, [data.ocid]);

  const setTargets = (next: Record<string, number>) => {
    setEditedTargets(next);
    if (typeof localStorage === 'undefined' || !data.ocid) return;
    try {
      const cleaned = Object.fromEntries(Object.entries(next).filter(([, lv]) => Number.isInteger(lv) && lv >= 1 && lv <= 30));
      if (Object.keys(cleaned).length > 0) localStorage.setItem('maple:hexa-plan:' + data.ocid, JSON.stringify(cleaned));
      else localStorage.removeItem('maple:hexa-plan:' + data.ocid);
    } catch { /* ignore storage errors */ }
  };

  useEffect(() => {
    if (!hexaActive || !toolsOnly || !cores?.length || data.skill6 || loaded?.data === data) return;
    let current = true;
    fetchHexaSkills(data).then(skills => {
      if (current) setLoaded({ data, skills });
    }).catch(() => { /* 核心名稱和等級仍可使用 */ });
    return () => { current = false; };
  }, [hexaActive, toolsOnly, cores, data, loaded]);

  const skills = data.skill6 ?? (loaded?.data === data ? loaded.skills : undefined);
  const icons = React.useMemo(() => {
    if (!hexaActive || !cores?.length) return null;
    const sixth = new Map(skills?.character_skill?.map(skill => [skill.skill_name, skill.skill_icon]));
    const fifth = new Map<string, string>();
    for (const skill of data.skill5?.character_skill ?? []) {
      if (!fifth.has(skill.skill_name)) fifth.set(skill.skill_name, skill.skill_icon);
    }
    return new Map(cores.map(core => {
      const base = core.hexa_core_name.split('/')[0].trim();
      return [core.hexa_core_name, sixth.get(base) ?? sixth.get('強化' + base) ?? fifth.get(base)];
    }));
  }, [hexaActive, cores, skills, data.skill5]);

  const plan = React.useMemo(() => {
    if (!hexaActive || !cores?.length) return [];
    return cores.flatMap(core => {
      const setting = getHexaSetting(core);
      const level = Number(core.hexa_core_level);
      if (!setting || !Number.isInteger(level) || level < 1 || level >= 30) return [];
      const target = Math.max(level, Math.min(30, targets[core.hexa_core_name] ?? level));
      return [{
        name: core.hexa_core_name,
        type: core.hexa_core_type,
        level,
        target,
        fragments: setting.costs.slice(level, target).reduce((a, b) => a + b, 0),
        erda: setting.erdaCosts.slice(level, target).reduce((a, b) => a + b, 0),
      }];
    });
  }, [hexaActive, cores, targets]);
  const plannedCount = React.useMemo(() => plan.filter(row => row.target > row.level).length, [plan]);
  const stockFragments = Number.isFinite(resources['靈魂艾爾達碎片已有']) && resources['靈魂艾爾達碎片已有'] >= 0 ? resources['靈魂艾爾達碎片已有'] : null;
  const stockErda = Number.isFinite(resources['靈魂艾爾達已有']) && resources['靈魂艾爾達已有'] >= 0 ? resources['靈魂艾爾達已有'] : null;
  const planStatus = React.useMemo(() => {
    if (!hexaActive || !planning) return [];
    let runningFragments = stockFragments ?? 0;
    let runningErda = stockErda ?? 0;
    return plan.map(row => {
      if (row.target <= row.level) return '';
      if (stockFragments === null && stockErda === null) return '';
      const needFrag = stockFragments !== null ? Math.max(0, row.fragments - runningFragments) : 0;
      const needErda = stockErda !== null ? Math.max(0, row.erda - runningErda) : 0;
      if (needFrag === 0 && needErda === 0) {
        if (stockFragments !== null) runningFragments -= row.fragments;
        if (stockErda !== null) runningErda -= row.erda;
        return '庫存可完成';
      }
      const lacks = [];
      if (needFrag > 0) lacks.push(`缺 ${needFrag.toLocaleString()} 碎片`);
      if (needErda > 0) lacks.push(`缺 ${needErda.toLocaleString()} 艾爾達`);
      return lacks.join(' · ');
    });
  }, [hexaActive, planning, plan, stockFragments, stockErda]);

  const progress = React.useMemo(() => hexaActive && cores?.length ? calculateHexaProgress(data.hexaMatrix, common) : null,
    [hexaActive, cores, data.hexaMatrix, common]);
  const auto = progress !== null && !custom;
  const complete = auto && !planning && progress.remainingFragments === 0 && progress.remainingErda === 0;
  const { basic } = data;
  const fullFigure = useFullCharacterImage(toolsOnly ? basic.character_image : undefined);
  const power = data.stat.final_stat?.find(stat => ['戰鬥力', 'Combat Power'].includes(stat.stat_name))?.stat_value;

  return <section aria-label="角色工具" className="maple-dashboard maple-result-surface maple-tools" data-no-glass="">
    {toolsOnly && <header className="mt-profile" style={{ ['--mt-banner-image' as string]: `url(${mapleAsset('map-banners/' + getJobBackgroundMap(basic.character_class) + '.webp')})` }}>
      {basic.character_image && <div className="mt-profile-avatar">
        <img
          src={fullFigure?.src || basic.character_image}
          alt=""
          className={fullFigure ? 'is-full-figure' : undefined}
          style={fullFigure ? {
            ['--fig-w' as string]: `${fullFigure.width}px`,
            ['--fig-cx' as string]: `${fullFigure.centerX}px`,
            ['--fig-below' as string]: `${fullFigure.belowFeet}px`,
          } : undefined}
        />
      </div>}
      <div className="mt-name"><strong className="flex items-center gap-2">{basic.character_name}
        {toggleFavorite && <button type="button" aria-label="收藏角色" aria-pressed={favorites.includes(basic.character_name)}
          className="mt-fav-btn maple-favorite p-1" onClick={e => toggleFavorite(e, basic.character_name)}>
          <Star size={20} fill={favorites.includes(basic.character_name) ? 'currentColor' : 'none'} />
        </button>}
      </strong>
        <span>Lv.{basic.character_level} · {basic.character_class} · {basic.world_name}</span>
      </div>
      <div className="mt-power"><span><Flame size={16} /> 戰鬥力</span>
        <strong>{power ? <PowerTicker value={power} grouped /> : '—'}</strong>
      </div>
      <div className="mt-detail">
        {onFull && <button type="button" onClick={onFull}>完整分析 <ArrowUpRight size={16} /></button>}
        <time>{data.lastUpdated}</time>
      </div>
    </header>}
    <MapleTabs label="選擇角色工具" className="maple-tools-nav" minSlot={44}
      tabs={tools.map(([key, Icon], i) => ({ key, label: <>
        <Icon aria-hidden="true" size={18} />
        <span className="maple-tab-full">{key}</span>
        <span className="maple-tab-short" aria-label={key}>{shortTools[i]}</span>
      </> }))}
      value={active} onChange={selectTab} />
    {active && <div className="mt-content">
      {active === '角色健檢' && <div className="space-y-5">
        <MapleCheckup key={data.ocid} data={data} />
        <MaplePropensity key={data.ocid + ':' + data.lastUpdated} data={data} />
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <MentorshipPanel key={data.ocid + ':' + data.lastUpdated + ':mentorship'} data={data} />
          <CashSkillsPanel key={data.ocid + ':' + data.lastUpdated + ':cash-skills'} data={data} />
        </div>
      </div>}
      {active === '符文進度' && <MapleSymbols key={data.ocid} data={data} />}
      {active === '角色比較' && <MapleCompare key={data.ocid} data={data} favorites={favorites} />}
      {active === '我的功課' && <MapleTasks key={data.ocid} data={data} favorites={favorites} />}
      {active === '技能傳授' && <div className="mt-skills space-y-3">
        <MapleTabs label="技能分類" tabs={['傳授配置', '職業技能'].map(key => ({ key, label: key }))}
          value={skillView} onChange={setSkillView} />
        <div hidden={skillView !== '傳授配置'}>
          <LinkSkillPanel key={data.ocid + ':' + data.lastUpdated + ':link-skill'} data={data} />
        </div>
        <div hidden={skillView !== '職業技能'}>
          <SkillSearchPanel key={data.ocid + ':' + data.lastUpdated + ':skill-search'} data={data} />
        </div>
      </div>}
      {hexaActive && <div className="space-y-3 text-sm">
        {progress && <section className="mt-hexa-summary">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>技能進度 {progress.percent.toFixed(1)}% · {progress.current.toLocaleString()} / {progress.total.toLocaleString()} 碎片</strong>
            <div className="flex flex-wrap items-center gap-2">
              {plan.length > 0 && <button type="button" className="mt-action" onClick={() => { setCustom(false); setPlanning(!planning); }}>
                {planning ? '返回滿級試算' : '逐顆規劃'}
              </button>}
              <button type="button" data-no-glass="" className="font-bold text-[var(--dash-cyan)]" onClick={() => { setPlanning(false); setCustom(!custom); }}>
                {custom ? '使用滿級需求' : '自訂目標'}
              </button>
            </div>
          </div>
          <progress aria-label="HEXA 技能進度" value={progress.current} max={progress.total} />
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {(['JANUS', 'HECATE'] as const).map(key => <label key={key} className="flex items-center gap-2">
              <input type="checkbox" checked={common[key]} onChange={() => setCommon({ ...common, [key]: !common[key] })} />
              計入靈魂{key === 'JANUS' ? '雅努斯' : '赫卡忒'}
            </label>)}
          </div>
          {complete && <strong>已選核心全部滿級，無需再準備碎片或靈魂艾爾達。</strong>}
        </section>}
        {planning && <section className="mt-plan space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>已裝備核心目標（已設定 {plannedCount} / {plan.length} 顆）</strong>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="mt-action" onClick={() => setTargets(Object.fromEntries(plan.map(row => [row.name, row.level + 1])))}>各升一級</button>
              <button type="button" className="mt-action" onClick={() => setTargets(Object.fromEntries(plan.map(row => [row.name, 30])))}>全部升滿</button>
              <button type="button" className="mt-action" onClick={() => setTargets({})}>清除目標</button>
            </div>
          </div>
          <p className="text-xs text-[var(--dash-muted)]">消耗依台服官方 HEXA 分級消耗表計算，規劃保存在本機瀏覽器。填寫下方「已有」庫存後，依列表順序標記是否足夠。</p>
          <div className="space-y-2">
            {plan.map((row, index) => {
              const icon = icons?.get(row.name);
              const status = planStatus[index];
              return <div className="mt-plan-row" key={row.name}>
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  {icon ? <img src={icon} alt="" width="28" height="28" className="shrink-0 rounded" /> : <Hexagon size={28} className="shrink-0 text-[var(--dash-muted)]" />}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{row.name} <span className="text-[var(--dash-muted)]">· Lv.{row.level}</span></div>
                    <progress className="mt-1 h-1.5 w-full" aria-label={row.name + '目前等級'} value={row.level} max={30} />
                  </div>
                </div>
                <select aria-label={row.name + '目標等級'} value={row.target} onChange={e => setTargets({ ...targets, [row.name]: Number(e.target.value) })}>
                  {Array.from({ length: 31 - row.level }, (_, i) => <option key={i} value={row.level + i}>{i ? 'Lv.' + (row.level + i) : '維持'}</option>)}
                </select>
                <span className="mt-plan-cost tabular-nums">
                  {row.fragments.toLocaleString()} 碎片 · {row.erda.toLocaleString()} 艾爾達
                  {status && <small className={status === '庫存可完成' ? 'block text-[var(--dash-cyan)]' : 'block text-[var(--dash-amber)]'}>{status}</small>}
                </span>
              </div>;
            })}
          </div>
        </section>}
        {!complete && <>
        <p>{planning ? '只合計上方已指定的升級項目。' : auto ? '已帶入升到滿級所需的資源。' : '請填入自訂目標所需的資源。'}輸入庫存與每日取得量，即可估算還需要幾天。</p>
        <div className="grid gap-4 lg:grid-cols-2">
        {['靈魂艾爾達碎片', '靈魂艾爾達'].map((name, index) => {
          const [target, stock, daily] = quantities.map(label => resources[name + label]);
          const total = planning ? plan.reduce((sum, row) => sum + (index === 0 ? row.fragments : row.erda), 0)
            : auto ? (index === 0 ? progress.remainingFragments : progress.remainingErda) : target;
          const owned = stock ?? 0;
          const missing = total >= 0 && owned >= 0 ? Math.max(0, total - owned) : null;
          const summary = [];
          if (planning && plannedCount === 0) {
            summary.push('尚未指定升級目標');
          } else {
            if (missing === 0) summary.push('數量已足夠');
            if (missing !== null && missing > 0) {
              if (owned > 0) summary.push(`尚缺 ${missing.toLocaleString()}`);
              if (daily > 0) summary.push(`約 ${Math.ceil(missing / daily)} 天`);
            }
          }
          return <fieldset key={name} className="mt-budget">
            <legend className="font-bold">{name}</legend>
            {auto && <div>{planning ? '目標所需' : '滿級尚需'}<strong className="block mt-1 text-lg text-[var(--dash-cyan)]">{total.toLocaleString()}</strong></div>}
            {quantities.slice(auto ? 1 : 0).map(label => <label key={label}>{label}
              <input type="number" min="0" step="1" className="mt-1 block w-28 rounded-lg border border-[var(--dash-line)] bg-transparent p-2 text-base"
                placeholder={label === '已有' ? '0' : undefined} value={Number.isFinite(resources[name + label]) ? resources[name + label] : ''}
                onChange={event => setResources({ ...resources, [name + label]: event.target.validity.valid ? event.target.valueAsNumber : NaN })} />
            </label>)}
            {summary.length > 0 && <output className="font-bold text-[var(--dash-cyan)]">{summary.join(' · ')}</output>}
          </fieldset>;
        })}
        </div></>}
        <h3><Hexagon size={18} />已裝備核心（{cores?.length ?? 0}）</h3>
        <div className="mt-cores">
          {cores?.length ? cores.map(core => {
            const icon = icons?.get(core.hexa_core_name);
            return <span key={core.hexa_core_name} className="flex items-center gap-3">
              {icon ? <img src={icon} alt="" width="32" height="32" className="shrink-0" /> : <Hexagon size={32} className="shrink-0 text-[var(--dash-muted)]" />}
              <span className="flex-1">{core.hexa_core_name}<small className="block text-[var(--dash-muted)]">{core.hexa_core_type}</small></span>
              <b>Lv.{core.hexa_core_level ?? '—'}</b>
            </span>;
          }) : '這次查詢沒有 HEXA 核心資料。'}
        </div>
      </div>}
    </div>}
  </section>;
}
