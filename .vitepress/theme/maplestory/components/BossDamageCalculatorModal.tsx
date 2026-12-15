import React from 'react';
import { createPortal } from 'react-dom';
import { Calculator, Check, ChevronDown, Loader2, Plus, RefreshCcw, Save, Search, Trash2, Users, X } from 'lucide-react';
import {
  BOSS_DATA_META,
  BOSS_HEALTH_DATA,
  BOSS_NAMES,
  bossDamageStorageRoot,
  calculateBossDamage,
  createBossPlayerContext,
  estimateTeammateDamage,
  formatBossHp,
  formatBossNumber,
  formatBossTime,
  getEligibleBosses,
  getBossCombatMultiplier,
  restoreBossMeasurement,
} from '../calculator/bossDamageCalculator';
import type { BossDifficulty, BossHealthRow, StoredBossMeasurement } from '../calculator/bossDamageCalculator';
import { fetchBossTeammateProfile } from '../services/nexonService';
import type { DashboardData } from '../types';

interface BossDamageCalculatorModalProps {
  data: DashboardData;
  apiKey: string;
  onClose: () => void;
}

interface TimeValue { min: string; sec: string }

interface TeammateEntry {
  id: string;
  name: string;
  damage: string;
  auto: boolean;
  characterClass?: string;
  combatPower?: number;
  level?: number;
  arc?: number;
  aut?: number;
}

interface StoredBossCalculator extends StoredBossMeasurement {
  total: TimeValue;
  remaining: TimeValue;
  selfAuto: boolean;
  selfDamage: string;
  selfCombatPower: number;
  teammates: Array<string | TeammateEntry>;
  measurementConfirmed: boolean;
  savedAt?: number;
}

const DEFAULT_BOSS = BOSS_HEALTH_DATA.find((row) => row.name === '尤比太' && row.difficulty === '普通')!;
const DEFAULT_REMAINING = { min: '', sec: '' };
// 新楓之谷圖示由 MapleKit 資料頁取得，遊戲圖像 © NEXON Korea Corporation。
const BOSS_ICON_FILES: Record<string, string> = {
  巴德利斯: 'Baldrix_icon.png',
  林波: 'Limbo_icon.png',
  燦爛的凶星: 'RadiantMaleficStar_icon.png',
  咖凌: 'Kaling_icon.png',
  尤比太: 'Jupiter_icon.png',
  貝蘿娜: 'Bellona_icon.png',
  梅琳: 'Maerin_icon.png',
  凱伊: 'Kai_S4_icon.png',
  最初的敵對者: 'FirstAdversary_icon.png',
  監視者卡洛斯: 'Kalos_icon.png',
  受選的賽蓮: 'Seren_icon.png',
  黑魔法師: 'BlackMage_icon.png',
  頓凱爾: 'Darknell_icon.png',
  瑪麗西亞: 'Malitia_icon.png',
  真希拉: 'VerusHilla_icon.png',
  戴斯克: 'Gloom_icon.png',
  威爾: 'Will_icon.png',
  露希妲: 'Lucid_icon.png',
  守護天使綠水靈: 'GuardianAngelSlime_icon.png',
  戴米安: 'Damien_icon.png',
  史烏: 'Lotus_icon.png',
  西格諾斯: 'Cygnus_icon.png',
  粉豆: 'PinkBean_icon.png',
  濃姬: 'PrincessNo_icon.png',
  阿卡伊農: 'Arkarium_icon.png',
  暗黑龍王: 'Horntail_icon.png',
  凡雷恩: 'VonLeon_icon.png',
  貝倫: 'Vellum_icon.png',
  血腥皇后: 'CrimsonQueen_icon.png',
  斑斑: 'VonBon_icon.png',
  比艾樂: 'Pierre_icon.png',
  拉圖斯: 'Papulatus_icon.png',
  卡翁: 'OMNICLN_icon.png',
  森蘭丸: 'MoriRanmaru_icon.png',
  希拉: 'Hilla_icon.png',
  梅格耐斯: 'Magnus_icon.png',
  殘暴炎魔: 'Zakum_icon.png',
};
const BOSS_NOTES: Partial<Record<string, string>> = {
  凱伊: '挑戰者伺服器 S4',
  梅琳: '挑戰者伺服器 S4',
};
let teammateSequence = 0;
const createTeammate = (value: Partial<TeammateEntry> = {}): TeammateEntry => ({
  id: value.id || `teammate-${Date.now()}-${teammateSequence++}`,
  name: value.name || '',
  damage: String(value.damage || ''),
  auto: value.auto === true,
  characterClass: value.characterClass,
  combatPower: value.combatPower,
  level: value.level,
  arc: value.arc,
  aut: value.aut,
});

const DIFFICULTY_STYLE: Record<string, string> = {
  簡單: 'border-white/30 bg-gradient-to-b from-[#b3b3b3] to-[#5f5f5f] text-white',
  一般: 'border-cyan-100/40 bg-gradient-to-b from-[#44d7ee] to-[#1c93b0] text-white',
  普通: 'border-cyan-100/40 bg-gradient-to-b from-[#44d7ee] to-[#1c93b0] text-white',
  困難: 'border-rose-200/45 bg-gradient-to-b from-[#e73556] to-[#a91334] text-white',
  混沌: 'border-amber-100/30 bg-gradient-to-b from-[#7d6e61] to-[#41352c] text-[#ffe7bf]',
  極限: 'border-rose-500/60 bg-gradient-to-b from-[#181818] to-[#030303] text-[#ff405c] shadow-[inset_0_1px_0_rgba(255,255,255,.12),0_0_8px_rgba(255,35,65,.18)]',
};

const DIFFICULTY_TEXT_STYLE: React.CSSProperties = {
  fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif',
  fontWeight: 1000,
  textShadow: '0 1px 1px rgba(0, 0, 0, .72)',
  WebkitTextStroke: '0.18px currentColor',
};

function difficultyTextTone(difficulty: BossDifficulty): string {
  if (difficulty === '混沌') return 'maple-boss-difficulty-text-chaos';
  if (difficulty === '極限') return 'maple-boss-difficulty-text-extreme';
  return 'maple-boss-difficulty-text-light';
}

function combatMultiplierText(combat: ReturnType<typeof getBossCombatMultiplier>): string {
  const level = `等級 ${formatBossNumber(combat.levelMultiplier * 100)}%`;
  if (!combat.forceType) return `${level} × 無 ARC／AUT = ${formatBossNumber(combat.combinedMultiplier * 100)}%`;
  if (!combat.forceRequirementKnown) return `${level} × ${combat.forceType.toUpperCase()} 需求未公開`;
  return `${level} × ${combat.forceType.toUpperCase()} ${formatBossNumber(combat.forceMultiplier * 100)}% = ${formatBossNumber(combat.combinedMultiplier * 100)}%`;
}

function relativeDamageText(ratio: number): string {
  const differencePercent = (ratio - 1) * 100;
  if (Math.abs(differencePercent) < 0.05) return '預估傷害不變';
  return differencePercent > 0
    ? `預估傷害多 ${formatBossNumber(differencePercent)}%`
    : `預估傷害少 ${formatBossNumber(Math.abs(differencePercent))}%`;
}

const FIELD_CLASS = 'maple-boss-calculator-field h-11 w-full rounded-lg border border-slate-700 bg-[#0a0e17] px-3 text-sm font-bold text-slate-100 outline-none transition focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/10';

function secondsOf(value: TimeValue): number {
  const min = Math.max(0, Number.parseInt(value.min || '0', 10) || 0);
  const sec = Math.min(59, Math.max(0, Number.parseInt(value.sec || '0', 10) || 0));
  return min * 60 + sec;
}

function bossTimeValue(row: BossHealthRow): TimeValue {
  return { min: String(row.timeLimitMinutes), sec: '00' };
}

function normalizeTime(value: TimeValue): TimeValue {
  return {
    min: value.min === '' ? '' : String(Math.max(0, Number.parseInt(value.min, 10) || 0)),
    sec: value.sec === '' ? '' : String(Math.min(59, Math.max(0, Number.parseInt(value.sec, 10) || 0))).padStart(2, '0'),
  };
}

function cleanDigits(value: string, maxLength: number): string {
  return value.replace(/\D/g, '').slice(0, maxLength);
}

function TimeInput({ value, onChange, label, readOnly }: { value: TimeValue; onChange: (value: TimeValue) => void; label: string; readOnly: boolean }) {
  return (
    <div className="flex items-center gap-2" aria-label={label}>
      <input
        className={`${FIELD_CLASS} min-w-0 flex-1 px-2 text-center font-mono`}
        value={value.min}
        onChange={(event) => onChange({ ...value, min: cleanDigits(event.target.value, 3) })}
        readOnly={readOnly}
        onBlur={() => { if (!readOnly) onChange(normalizeTime(value)); }}
        inputMode="numeric"
        placeholder="分"
        aria-label={`${label}分鐘`}
      />
      <span className="text-xl font-black text-slate-300">:</span>
      <input
        className={`${FIELD_CLASS} min-w-0 flex-1 px-2 text-center font-mono`}
        value={value.sec}
        onChange={(event) => {
          const cleaned = cleanDigits(event.target.value, 2);
          onChange({ ...value, sec: cleaned === '' ? '' : String(Math.min(59, Number(cleaned))) });
        }}
        readOnly={readOnly}
        onBlur={() => { if (!readOnly) onChange(normalizeTime(value)); }}
        inputMode="numeric"
        placeholder="秒"
        aria-label={`${label}秒數`}
      />
    </div>
  );
}

function BossIcon({ name, compact = false }: { name: string; compact?: boolean }) {
  const file = BOSS_ICON_FILES[name];
  if (!file) return null;
  return (
    <img
      src={'/maplestory/boss-icons/' + file}
      alt=""
      width={compact ? 24 : 66}
      height={compact ? 24 : 67}
      loading="lazy"
      decoding="async"
      className={'shrink-0 rounded-md object-contain ' + (compact ? 'h-6 w-6' : 'h-[67px] w-[66px]')}
    />
  );
}

function BossPicker({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const [highlightedIndex, setHighlightedIndex] = React.useState<number | null>(null);
  const selectedIndex = BOSS_NAMES.indexOf(value);
  const lastIndex = BOSS_NAMES.length - 1;
  const open = highlightedIndex !== null;
  const labelId = React.useId();
  const valueId = React.useId();
  const listId = React.useId();
  const highlightedOption = React.useRef<HTMLLIElement>(null);

  React.useEffect(() => {
    highlightedOption.current?.scrollIntoView({ block: 'nearest' });
  }, [highlightedIndex]);

  const choose = (name: string) => {
    setHighlightedIndex(null);
    if (name !== value) onChange(name);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const offset = event.key === 'ArrowDown' ? 1 : -1;
        setHighlightedIndex(highlightedIndex === null
          ? selectedIndex
          : Math.max(0, Math.min(lastIndex, highlightedIndex + offset)));
        break;
      }
      case 'Home':
      case 'End':
        event.preventDefault();
        setHighlightedIndex(event.key === 'Home' ? 0 : lastIndex);
        break;
      case 'Enter':
      case ' ':
        if (highlightedIndex !== null) {
          event.preventDefault();
          choose(BOSS_NAMES[highlightedIndex]);
        }
        break;
      case 'Escape':
        if (open) {
          event.preventDefault();
          event.stopPropagation();
          setHighlightedIndex(null);
        }
        break;
    }
  };

  return (
    <div className="relative min-w-0">
      <span id={labelId} className="mb-1.5 block text-xs font-bold text-slate-500">BOSS</span>
      <button
        type="button"
        role="combobox"
        aria-labelledby={labelId + ' ' + valueId}
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? listId + '-' + highlightedIndex : undefined}
        className={FIELD_CLASS + ' flex items-center gap-2 text-left'}
        onClick={() => setHighlightedIndex(open ? null : selectedIndex)}
        onKeyDown={handleKeyDown}
        onBlur={() => setHighlightedIndex(null)}
      >
        <BossIcon name={value} compact />
        <span id={valueId} className="min-w-0 flex-1 truncate">{value}</span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-70" aria-hidden="true" />
      </button>
      <ul
        id={listId}
        role="listbox"
        aria-labelledby={labelId}
        hidden={!open}
        className="maple-boss-picker-list absolute inset-x-0 top-full z-30 m-0 mt-1 max-h-[min(18rem,50dvh)] list-none overflow-y-auto overscroll-contain rounded-lg border border-slate-700 bg-[#111722] p-1 shadow-lg"
      >
        {BOSS_NAMES.map((name, index) => (
          <li
            id={listId + '-' + index}
            key={name}
            ref={index === highlightedIndex ? highlightedOption : undefined}
            role="option"
            aria-selected={name === value}
            className={'maple-boss-picker-option flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-100 hover:bg-cyan-950/70'
              + (index === highlightedIndex ? ' is-highlighted bg-cyan-950/80' : '')}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(name)}
          >
            <BossIcon name={name} compact />
            <span className="min-w-0 flex-1">{name}</span>
            {name === value && <Check className="h-4 w-4 shrink-0 text-cyan-500" aria-hidden="true" />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function DifficultyBadge({ difficulty }: { difficulty: BossDifficulty }) {
  return (
    <span style={DIFFICULTY_TEXT_STYLE} className={`maple-boss-difficulty-label ${difficultyTextTone(difficulty)} inline-flex min-w-[72px] items-center justify-center rounded-full border px-3 py-1 text-[11px] leading-none ${DIFFICULTY_STYLE[difficulty] || DIFFICULTY_STYLE.普通}`}>
      {difficulty}
    </span>
  );
}

function StatCard({ label, value, unit, tone = 'text-white', children }: { label: string; value: string; unit: string; tone?: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1117]/80 p-3.5">
      <div className="text-xs font-bold text-slate-500">{label}</div>
      <div className={`mt-1.5 break-words font-mono text-xl font-black sm:text-2xl ${tone}`}>{value}</div>
      <div className="mt-1 text-[11px] text-slate-500">{unit}</div>
      {children}
    </div>
  );
}

const BossDamageCalculatorModal: React.FC<BossDamageCalculatorModalProps> = ({ data, apiKey, onClose }) => {
  const characterName = data.basic.character_name || '';
  const [measurement, setMeasurement] = React.useState({ row: DEFAULT_BOSS, hpTrillion: DEFAULT_BOSS.hpTrillion });
  const [total, setTotal] = React.useState(() => bossTimeValue(DEFAULT_BOSS));
  const [remaining, setRemaining] = React.useState<TimeValue>(DEFAULT_REMAINING);
  const [selfAuto, setSelfAuto] = React.useState(true);
  const [selfDamage, setSelfDamage] = React.useState('');
  const [teammates, setTeammates] = React.useState<TeammateEntry[]>([]);
  const [teammateLookup, setTeammateLookup] = React.useState<Record<string, { loading: boolean; message: string; error?: boolean }>>({});
  const [measurementConfirmed, setMeasurementConfirmed] = React.useState(false);
  const [historicalRecord, setHistoricalRecord] = React.useState<Partial<StoredBossCalculator> | null>(null);
  const [slot, setSlot] = React.useState(1);
  const [saveNotice, setSaveNotice] = React.useState('');
  const [hydrated, setHydrated] = React.useState(false);

  const storageRoot = React.useMemo(() => bossDamageStorageRoot(characterName), [characterName]);
  const { row, hpTrillion: measuredHpTrillion } = measurement;
  const { name: bossName, difficulty } = row;
  const availableRows = BOSS_HEALTH_DATA.filter((item) => item.name === bossName);
  const retiredDifficulty = !availableRows.includes(row);
  const player = React.useMemo(() => createBossPlayerContext(data), [data]);
  const sourceCombat = React.useMemo(() => getBossCombatMultiplier(row, player), [player, row]);
  const totalSeconds = secondsOf(total);
  const remainingSeconds = secondsOf(remaining);
  const hasCompleteMeasuredTime = total.min !== '' && total.sec !== '' && remaining.min !== '' && remaining.sec !== '';
  const result = hasCompleteMeasuredTime ? calculateBossDamage(measurement, totalSeconds, remainingSeconds) : null;
  const automaticDamage = result?.projectedDamageTrillion || 0;
  const personalDamage = selfAuto ? automaticDamage : Math.max(0, Number(selfDamage) || 0);
  const selfCombatPower = React.useMemo(() => {
    const raw = data.stat?.final_stat?.find((stat) => ['戰鬥力', 'Combat Power'].includes(stat.stat_name))?.stat_value;
    const parsed = Number(String(raw ?? '').replace(/,/g, ''));
    return Number.isFinite(parsed) ? parsed : 0;
  }, [data.stat]);
  const teammateDamage = React.useCallback((entry: TeammateEntry) => {
    if (!entry.auto || !entry.combatPower || !entry.level) return Math.max(0, Number(entry.damage) || 0);
    const teammateCombat = getBossCombatMultiplier(row, {
      level: entry.level,
      arc: entry.arc || 0,
      aut: entry.aut || 0,
    });
    return estimateTeammateDamage(
      personalDamage,
      selfCombatPower,
      entry.combatPower,
      sourceCombat.combinedMultiplier,
      teammateCombat.combinedMultiplier,
    );
  }, [personalDamage, row, selfCombatPower, sourceCombat.combinedMultiplier]);
  const teamDamage = personalDamage + teammates.reduce((sum, entry) => sum + teammateDamage(entry), 0);
  const eligibleBosses = historicalRecord || !result ? [] : getEligibleBosses(teamDamage, totalSeconds, row, player);

  const payload = React.useCallback((): StoredBossCalculator => ({
    bossName, difficulty, measuredHpTrillion, measurementVersion: BOSS_DATA_META.version, total, remaining,
    selfAuto, selfDamage, selfCombatPower, teammates, measurementConfirmed, savedAt: Date.now(),
  }), [bossName, difficulty, measuredHpTrillion, total, remaining, selfAuto, selfDamage, selfCombatPower, teammates, measurementConfirmed]);

  const applyStored = React.useCallback((stored: Partial<StoredBossCalculator>) => {
    const savedMeasurement = stored.measurementConfirmed ? restoreBossMeasurement(stored) : null;
    setMeasurement(savedMeasurement ?? { row: DEFAULT_BOSS, hpTrillion: DEFAULT_BOSS.hpTrillion });
    setTotal(savedMeasurement && stored.total
      ? normalizeTime(stored.total)
      : bossTimeValue(savedMeasurement?.row ?? DEFAULT_BOSS));
    setRemaining(savedMeasurement && stored.remaining ? normalizeTime(stored.remaining) : DEFAULT_REMAINING);
    setSelfAuto(stored.selfAuto !== false);
    setSelfDamage(String(stored.selfDamage || ''));
    setTeammates(Array.isArray(stored.teammates) ? stored.teammates.slice(0, 5).map((entry) => (
      typeof entry === 'string' ? createTeammate({ damage: entry }) : createTeammate(entry)
    )) : []);
    setTeammateLookup({});
    setMeasurementConfirmed(Boolean(savedMeasurement));
    setHistoricalRecord(savedMeasurement && !savedMeasurement.isCurrent ? stored : null);
  }, []);

  React.useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    try {
      const raw = localStorage.getItem(`${storageRoot}_auto`);
      if (raw) applyStored(JSON.parse(raw));
    } catch { /* 保留預設值 */ }
    setHydrated(true);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
    };
  }, [applyStored, onClose, storageRoot]);

  React.useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(`${storageRoot}_auto`, JSON.stringify(historicalRecord ?? payload())); } catch { /* 儲存空間不可用時仍可計算 */ }
  }, [hydrated, historicalRecord, payload, storageRoot]);

  const selectBoss = (nextRow: BossHealthRow) => {
    if (historicalRecord) {
      setSelfAuto(true);
      setSelfDamage('');
      setTeammates([]);
      setTeammateLookup({});
      setSaveNotice('');
    }
    setHistoricalRecord(null);
    setMeasurement({ row: nextRow, hpTrillion: nextRow.hpTrillion });
    setTotal(bossTimeValue(nextRow));
    setRemaining(DEFAULT_REMAINING);
    setMeasurementConfirmed(false);
  };

  const changeBoss = (nextBoss: string) => {
    const available = BOSS_HEALTH_DATA.filter((item) => item.name === nextBoss);
    selectBoss(available.find((item) => item.difficulty === difficulty) ?? available[0]);
  };

  const saveSlot = () => {
    if (historicalRecord) return;
    if (!result) {
      setSaveNotice('請先填完有效的一場總時間與結束時剩餘時間');
      return;
    }
    try {
      localStorage.setItem(`${storageRoot}_slot_${slot}`, JSON.stringify({ ...payload(), measurementConfirmed: true }));
      setMeasurementConfirmed(true);
      setSaveNotice(`已儲存到存檔 ${slot}`);
    } catch { setSaveNotice('儲存失敗'); }
  };

  const loadSlot = () => {
    try {
      const raw = localStorage.getItem(`${storageRoot}_slot_${slot}`);
      if (!raw) { setSaveNotice(`存檔 ${slot} 是空白的`); return; }
      applyStored(JSON.parse(raw));
      setSaveNotice(`已載入存檔 ${slot}`);
    } catch { setSaveNotice('載入失敗'); }
  };

  const reset = () => {
    selectBoss(DEFAULT_BOSS);
    setSelfAuto(true); setSelfDamage(''); setTeammates([]);
    setTeammateLookup({});
    setSaveNotice('已重置目前計算；存檔不受影響');
  };

  const lookupTeammate = async (id: string) => {
    const entry = teammates.find((item) => item.id === id);
    if (!entry) return;
    if (!entry.name.trim()) {
      setTeammateLookup((current) => ({ ...current, [id]: { loading: false, message: '請先輸入隊友暱稱', error: true } }));
      return;
    }
    setTeammateLookup((current) => ({ ...current, [id]: { loading: true, message: '正在讀取角色資料…' } }));
    try {
      const profile = await fetchBossTeammateProfile(entry.name, apiKey);
      const teammateCombat = getBossCombatMultiplier(row, profile);
      const estimated = estimateTeammateDamage(
        personalDamage,
        selfCombatPower,
        profile.combatPower,
        sourceCombat.combinedMultiplier,
        teammateCombat.combinedMultiplier,
      );
      if (estimated <= 0) throw new Error(result ? '目前資料不足，請改用手動輸入' : '請先填完自己的實際擊殺時間');
      setTeammates((current) => current.map((item) => item.id === id ? {
        ...item,
        name: profile.characterName,
        damage: String(Number(estimated.toFixed(6))),
        auto: true,
        characterClass: profile.characterClass,
        combatPower: profile.combatPower,
        level: profile.level,
        arc: profile.arc,
        aut: profile.aut,
      } : item));
      setTeammateLookup((current) => ({
        ...current,
        [id]: { loading: false, message: `已帶入 Lv.${profile.level} ${profile.characterClass}・戰力 ${formatBossNumber(profile.combatPower / 10000)} 萬` },
      }));
    } catch (error) {
      setTeammateLookup((current) => ({
        ...current,
        [id]: { loading: false, message: error instanceof Error ? error.message : '隊友資料讀取失敗', error: true },
      }));
    }
  };

  return createPortal((
    <div
      className="maple-calculator-backdrop fixed inset-0 z-[10000] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="boss-damage-calculator-title"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="maple-calculator-panel maple-boss-calculator-panel flex max-h-[94vh] w-full max-w-[1240px] flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#111722] shadow-2xl shadow-black/70">
        <header className="maple-calculator-titlebar flex shrink-0 items-start justify-between gap-3 border-b border-slate-800 bg-[#111722] px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 rounded-xl bg-rose-500/15 p-2.5 text-rose-300"><Calculator className="h-5 w-5" /></span>
            <div className="min-w-0">
              <h2 id="boss-damage-calculator-title" className="truncate text-lg font-black text-white">BOSS 傷害計算機</h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>{characterName ? `${characterName}・` : ''}依實際擊殺時間反推平均輸出，估算目前能擊破的 BOSS</span>
                <span
                  className="maple-calculator-version rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-300"
                  title={['台版', BOSS_DATA_META.releaseName, BOSS_DATA_META.version, BOSS_DATA_META.updatedAt].join(' ')}
                >
                  <span className="hidden sm:inline">資料更新 {BOSS_DATA_META.updatedAt}・{BOSS_DATA_META.version}</span>
                  <span className="sm:hidden">資料 {BOSS_DATA_META.updatedAt.slice(5)}・{BOSS_DATA_META.version}</span>
                </span>
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="maple-boss-calculator-close rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white" aria-label="關閉 BOSS 傷害計算機"><X className="h-5 w-5" /></button>
        </header>

        <div className="maple-calculator-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <BossPicker value={bossName} onChange={changeBoss} />
            <label className="block"><span className="mb-1.5 block text-xs font-bold text-slate-500">難度</span><select style={DIFFICULTY_TEXT_STYLE} className={`${FIELD_CLASS} maple-boss-difficulty-select ${difficultyTextTone(difficulty)} ${DIFFICULTY_STYLE[difficulty]}`} value={difficulty} onChange={(event) => selectBoss(availableRows.find((item) => item.difficulty === event.target.value)!)}>
              {retiredDifficulty && <option value={difficulty} disabled>{difficulty}（舊存檔）</option>}
              {availableRows.map((item) => <option key={item.difficulty}>{item.difficulty}</option>)}</select></label>
            <label className="block"><span className="mb-1.5 block text-xs font-bold text-slate-500">一場總時間</span><TimeInput readOnly={Boolean(historicalRecord)} value={total} onChange={(value) => { setTotal(value); setMeasurementConfirmed(true); }} label="一場總時間" /></label>
            <label className="block"><span className="mb-1.5 block text-xs font-bold text-slate-500">結束時剩餘時間</span><TimeInput readOnly={Boolean(historicalRecord)} value={remaining} onChange={(value) => { setRemaining(value); setMeasurementConfirmed(true); }} label="結束時剩餘時間" /></label>
          </section>

          {historicalRecord ? (
            <div role="status" className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-950/20 px-3 py-2 text-xs font-bold text-amber-200">
              <span>這筆紀錄不適用目前版本的試算，請重新實測並輸入。</span>
              {!retiredDifficulty && <button type="button" onClick={() => selectBoss(row)} className="rounded-md border border-amber-400/35 px-2 py-1">開始新版實測</button>}
              {retiredDifficulty && <span>這個難度已移除，請選擇現行的 BOSS 難度。</span>}
            </div>
          ) : !hasCompleteMeasuredTime ? (
            <div className="mt-3 rounded-lg border border-cyan-400/20 bg-cyan-950/15 px-3 py-2 text-xs font-bold text-cyan-200">請填寫實際通關後顯示的剩餘分鐘與秒數，完成後才會開始計算。</div>
          ) : !result ? (
            <div role="alert" className="mt-3 rounded-lg border border-rose-400/25 bg-rose-950/20 px-3 py-2 text-xs font-bold text-rose-200">剩餘時間必須小於一場總時間，且時間不可為負數。</div>
          ) : null}

          <section className="mt-3 flex items-start gap-3 rounded-xl border border-slate-800 bg-[#0d1117]/65 p-3">
            <BossIcon name={row.name} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-sm font-black text-white">
                <span>{row.name}</span><DifficultyBadge difficulty={row.difficulty} /><span className="text-slate-300">{historicalRecord ? '紀錄回算血量' : '總血量'} {formatBossHp(measuredHpTrillion)}</span>
                {BOSS_NOTES[row.name] && <span className="text-xs text-slate-400">{BOSS_NOTES[row.name]}</span>}
                {!historicalRecord && !retiredDifficulty && <span className="text-slate-400">時限 {formatBossTime(row.timeLimitMinutes * 60)}</span>}
              </div>
              {!historicalRecord && <>
                <div className="mt-1.5 text-xs text-slate-500">血量計算 {row.formula}</div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-bold text-cyan-300">
                  <span>角色能力：Lv.{player.level}・ARC {formatBossNumber(player.arc)}・AUT {formatBossNumber(player.aut)}</span>
                  <span>這次通關紀錄的傷害環境：{combatMultiplierText(sourceCombat)}</span>
                </div>
              </>}
            </div>
          </section>

          <section className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-[#0d1117]/65 p-3 text-xs">
            <span className="font-black text-slate-300">數據存檔</span>
            <select className="h-9 min-w-36 flex-1 rounded-lg border border-slate-700 bg-[#0a0e17] px-3 font-bold text-slate-200 sm:flex-none" value={slot} onChange={(event) => { setSlot(Number(event.target.value)); setSaveNotice(''); }}>{Array.from({ length: 10 }, (_, index) => <option key={index + 1} value={index + 1}>存檔 {index + 1}</option>)}</select>
            <button type="button" onClick={saveSlot} disabled={Boolean(historicalRecord)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 font-bold text-emerald-200 disabled:opacity-50"><Save className="h-3.5 w-3.5" />儲存</button>
            <button type="button" onClick={loadSlot} className="h-9 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 font-bold text-cyan-200">載入</button>
            <button type="button" onClick={reset} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 font-bold text-amber-200"><RefreshCcw className="h-3.5 w-3.5" />重置</button>
            {saveNotice && <span role="status" className="basis-full text-[11px] font-bold text-slate-400">{saveNotice}</span>}
          </section>

          <section className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="實際戰鬥時間" value={result ? formatBossTime(result.elapsedSeconds) : '—'} unit="總時間 − 剩餘時間" />
            {!historicalRecord && <>
              <StatCard label="每秒平均傷害" value={result ? formatBossNumber(result.dpsTrillion) : '—'} unit="兆 / 秒" tone="text-emerald-300" />
              <StatCard label="每分鐘平均傷害" value={result ? formatBossNumber(result.dpmTrillion) : '—'} unit="兆 / 分鐘" tone="text-emerald-300" />
              <StatCard label={`${totalSeconds % 60 === 0 ? `${totalSeconds / 60} 分鐘` : formatBossTime(totalSeconds)}傷害量`} value={result ? formatBossNumber(teamDamage) : '—'} unit={teammates.length ? `兆（隊伍 ${teammates.length + 1} 人合計）` : '兆（個人）'} tone="text-amber-300">
                <button type="button" disabled={teammates.length >= 5} onClick={() => setTeammates((current) => [...current, createTeammate()])} className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-2 text-[11px] font-black text-amber-200 disabled:cursor-not-allowed disabled:opacity-50"><Plus className="h-3.5 w-3.5" />{teammates.length >= 5 ? '隊伍已滿（6人）' : '增加隊友傷害量'}</button>
              </StatCard>
            </>}
          </section>

          {!historicalRecord && teammates.length > 0 && (
            <section className="mt-3 rounded-xl border border-amber-400/20 bg-amber-950/10 p-3.5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2 font-black text-white"><Users className="h-4 w-4 text-amber-300" />隊伍傷害量 <span className="text-[11px] font-bold text-slate-500">自己＋最多 5 位隊友</span></div><span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1 text-xs font-black text-amber-200">總計 {formatBossNumber(teamDamage)} 兆</span></div>
              <div className="space-y-2">
                <div className="grid grid-cols-[58px_minmax(0,1fr)_30px_auto] items-center gap-2"><span className="text-xs font-black text-slate-300">自己</span><input className={FIELD_CLASS} type="number" min="0" value={selfAuto ? (result ? String(Number(automaticDamage.toFixed(6))) : '') : selfDamage} onChange={(event) => { setSelfAuto(false); setSelfDamage(event.target.value); }} /><span className="text-xs font-bold text-slate-500">兆</span><button type="button" onClick={() => setSelfAuto(true)} className="h-9 rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-2 text-[10px] font-black text-cyan-200">帶入計算值</button></div>
                {teammates.map((entry, index) => (
                  <div key={entry.id} className="maple-boss-teammate-row rounded-xl border border-amber-400/15 bg-black/10 p-2.5">
                    <div className="grid gap-2 sm:grid-cols-[58px_minmax(140px,1fr)_auto] sm:items-center">
                      <span className="text-xs font-black text-slate-300">隊友 {index + 1}</span>
                      <input
                        className={FIELD_CLASS}
                        type="text"
                        placeholder="輸入隊友暱稱"
                        value={entry.name}
                        onChange={(event) => {
                          const name = event.target.value;
                          setTeammates((current) => current.map((item) => item.id === entry.id ? { ...item, name, auto: false } : item));
                          setTeammateLookup((current) => ({ ...current, [entry.id]: { loading: false, message: '' } }));
                        }}
                        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); lookupTeammate(entry.id); } }}
                        aria-label={`隊友 ${index + 1} 暱稱`}
                      />
                      <button type="button" disabled={teammateLookup[entry.id]?.loading} onClick={() => lookupTeammate(entry.id)} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 text-xs font-black text-cyan-200 disabled:cursor-wait disabled:opacity-60">
                        {teammateLookup[entry.id]?.loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}讀取角色
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-[58px_minmax(0,1fr)_30px_auto] items-center gap-2">
                      <span className="text-[11px] font-bold text-slate-500">傷害量</span>
                      <input className={FIELD_CLASS} type="number" min="0" placeholder="也可手動輸入" value={entry.auto ? String(Number(teammateDamage(entry).toFixed(6))) : entry.damage} onChange={(event) => setTeammates((current) => current.map((item) => item.id === entry.id ? { ...item, damage: event.target.value, auto: false } : item))} />
                      <span className="text-xs font-bold text-slate-500">兆</span>
                      <button type="button" onClick={() => { setTeammates((current) => current.filter((item) => item.id !== entry.id)); setTeammateLookup((current) => { const next = { ...current }; delete next[entry.id]; return next; }); }} className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-400/25 bg-rose-500/10 px-2 text-[10px] font-black text-rose-200"><Trash2 className="h-3 w-3" />移除</button>
                    </div>
                    {teammateLookup[entry.id]?.message && <div role="status" className={`mt-2 text-[11px] font-bold ${teammateLookup[entry.id].error ? 'text-rose-300' : 'text-cyan-300'}`}>{teammateLookup[entry.id].message}</div>}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-500">輸入暱稱並按「讀取角色」後，會依隊友與自己的官方戰鬥力比例，再套用來源 BOSS 的等級、ARC／AUT 倍率估算；職業輸出、裝備操作與實戰差異仍需手動修正。</p>
            </section>
          )}

          {!historicalRecord && <section className="mt-5">
            <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
              <div><div className="font-black text-white">依目前輸出可擊破的 BOSS <span className="ml-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-300">{eligibleBosses.length} 個</span></div><div className="mt-1 max-w-3xl text-[11px] text-slate-500">依各 BOSS 難度的時限、等級及 ARC／AUT 需求換算。</div></div>
            </div>
            <div className="max-h-[460px] overflow-auto rounded-xl border border-slate-800">
              <table className="w-full min-w-[940px] border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-[#161d29] text-[11px] text-slate-500"><tr><th className="p-3">BOSS</th><th className="p-3">難度</th><th className="p-3 text-right">總血量</th><th className="p-3 text-right">換到這隻 BOSS</th><th className="p-3 text-right">預估所需時間</th><th className="p-3 text-right">時限輸出餘裕</th></tr></thead>
                <tbody>{eligibleBosses.map((item) => (
                  <tr key={`${item.name}-${item.difficulty}`} className="border-t border-slate-800/80 text-slate-300 transition hover:bg-slate-800/35">
                    <td className="p-3 font-bold text-white">
                      <div className="flex items-center gap-2">
                        <BossIcon name={item.name} />
                        <div>
                          {item.name}
                          {BOSS_NOTES[item.name] && <div className="mt-1 text-[10px] font-normal text-slate-400">{BOSS_NOTES[item.name]}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="p-3"><DifficultyBadge difficulty={item.difficulty} /></td>
                    <td className={`p-3 text-right font-mono ${item.hpTrillion / item.capacityTrillion > 0.8 ? 'font-bold text-amber-300' : ''}`}>{formatBossHp(item.hpTrillion)}</td>
                    <td className="p-3 text-right font-mono"><span className={`font-black ${item.adjustmentRatio >= 1 ? 'text-emerald-300' : 'text-amber-300'}`}>{relativeDamageText(item.adjustmentRatio)}</span><div className="mt-1 text-[10px] text-slate-500">這隻王倍率 {formatBossNumber(item.combat.combinedMultiplier * 100)}%・換算 ×{formatBossNumber(item.adjustmentRatio)}</div><div className="text-[10px] text-slate-500">{item.combat.requirementKnown ? `Lv.${item.combat.bossLevel}・${combatMultiplierText(item.combat)}` : combatMultiplierText(item.combat)}</div></td>
                    <td className="p-3 text-right font-mono">
                      {formatBossTime(item.estimatedSeconds)}
                      <div className="mt-1 text-[10px] text-slate-500">時限 {formatBossTime(item.timeLimitSeconds)}</div>
                    </td>
                    <td className="p-3 text-right font-mono font-black text-emerald-300">+{formatBossNumber(item.marginPercent)}%</td>
                  </tr>
                ))}</tbody>
              </table>
              {eligibleBosses.length === 0 && <div className="px-4 py-10 text-center text-sm text-slate-500">輸入有效擊殺時間後，這裡會列出可擊破的 BOSS。</div>}
            </div>
          </section>}

          <div className="mt-4 rounded-xl border border-indigo-400/20 bg-indigo-950/20 p-3 text-xs leading-relaxed text-slate-400">
            血量會把同一難度列出的所有階段全部相加；需要 ARC／AUT 的 BOSS 會依目前角色 API 自動修正，多階段採最高力量需求。沒有 ARC／AUT 場地需求的 BOSS 不額外套用力量倍率。隊伍模式只能以目前查詢角色的倍率近似全隊；實際通關仍會受到防禦率、機制、無敵時間、死亡與輸出空窗影響。
            <a href="https://script.google.com/macros/s/AKfycbxohYZ7oByYB6K7ffQj_GMgidn8c10DvTxATeuSeFiBlX3ogtkmM02IFfm0e2jvH-Uf/exec" target="_blank" rel="noreferrer" className="ml-1 font-semibold text-indigo-300 hover:text-indigo-200 hover:underline">MapleEZ 原始公式</a>
            <a href="https://forum.gamer.com.tw/C.php?bsn=7650&amp;snA=1024013" target="_blank" rel="noreferrer" className="ml-2 font-semibold text-indigo-300 hover:text-indigo-200 hover:underline">台版 V284 血量表</a>
            <a href="https://maple-kit.com/data/bosses" target="_blank" rel="noreferrer" className="ml-2 font-semibold text-indigo-300 hover:text-indigo-200 hover:underline">MapleKit 血量與圖示</a>
            <a href="https://maplet.me/boss" target="_blank" rel="noreferrer" className="ml-2 font-semibold text-indigo-300 hover:text-indigo-200 hover:underline">Maple Tool BOSS 資料</a>
            <a href="https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=20389" target="_blank" rel="noreferrer" className="ml-2 font-semibold text-indigo-300 hover:text-indigo-200 hover:underline">台版改版公告</a>
            <span className="ml-2">新楓之谷圖示 © NEXON</span>
          </div>
        </div>
      </div>
    </div>
  ), document.body);
};

export default BossDamageCalculatorModal;
