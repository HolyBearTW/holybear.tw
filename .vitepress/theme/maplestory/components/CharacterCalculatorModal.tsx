import React from 'react';
import { createPortal } from 'react-dom';
import {
  Calculator,
  BookOpen,
  ChevronDown,
  Crown,
  Download,
  Gauge,
  Info,
  Layers3,
  PanelsTopLeft,
  RotateCcw,
  RefreshCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Sword,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DashboardData } from '../types';
import FullMapleCombatEmbed from './FullMapleCombatEmbed';
import type { FullMapleCombatEmbedHandle, MapleCombatSectionResult } from './FullMapleCombatEmbed';
import {
  calculateProjection,
  CALCULATOR_FORMULA_META,
  createCalculatorProfile,
  EMPTY_ADJUSTMENT,
  type CalculatorAdjustment,
} from '../calculator/mapleCombatCalculator';
import './modals.css';

interface CharacterCalculatorModalProps {
  data: DashboardData;
  onClose: () => void;
}

type CalculatorTab =
  | 'character'
  | 'buffs'
  | 'weighted'
  | 'guide'
  | 'adjust'
  | 'equipment'
  | 'efficiency';

interface SavedScenario {
  id: string;
  name: string;
  adjustment: CalculatorAdjustment;
  projectedPower: number;
  costHundredMillion?: number;
}

type ScenarioSortKey = 'latest' | 'deltaDesc' | 'costAsc' | 'efficiencyDesc';

const MAX_SAVED_SCENARIOS = 12;

const SCENARIO_SORT_OPTIONS: Array<{ key: ScenarioSortKey; label: string }> = [
  { key: 'latest', label: '最新' },
  { key: 'deltaDesc', label: '戰力提升最多' },
  { key: 'costAsc', label: '成本最低' },
  { key: 'efficiencyDesc', label: '每億楓幣效益最高' },
];

const parseOptionalNonNegativeCost = (value: unknown): number | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim() !== ''
      ? Number(value)
      : Number.NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
};

const sanitizeAdjustment = (raw: unknown): CalculatorAdjustment | null => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const cleaned: CalculatorAdjustment = { ...EMPTY_ADJUSTMENT };
  for (const key of Object.keys(EMPTY_ADJUSTMENT) as Array<keyof CalculatorAdjustment>) {
    const val = record[key];
    const num = typeof val === 'number'
      ? val
      : typeof val === 'string' && val.trim() !== ''
        ? Number(val)
        : 0;
    cleaned[key] = Number.isFinite(num) ? num : 0;
  }
  return cleaned;
};

const sanitizeSavedScenarios = (raw: unknown): SavedScenario[] => {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: SavedScenario[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const id = typeof record.id === 'string' ? record.id.trim() : '';
    if (!id || seenIds.has(id)) continue;
    const adjustment = sanitizeAdjustment(record.adjustment);
    if (!adjustment) continue;
    const rawName = typeof record.name === 'string' ? record.name : '';
    const projectedPower = typeof record.projectedPower === 'number'
      && Number.isFinite(record.projectedPower)
      && record.projectedPower >= 0
      ? record.projectedPower
      : 0;
    const costHundredMillion = parseOptionalNonNegativeCost(record.costHundredMillion);
    const scenario: SavedScenario = {
      id,
      name: rawName || `方案 ${result.length + 1}`,
      adjustment,
      projectedPower,
    };
    if (costHundredMillion !== undefined) {
      scenario.costHundredMillion = costHundredMillion;
    }
    seenIds.add(id);
    result.push(scenario);
    if (result.length >= MAX_SAVED_SCENARIOS) break;
  }
  return result;
};

const readSavedScenarios = (storageKey: string): SavedScenario[] => {
  if (typeof window === 'undefined') return [];
  try {
    return sanitizeSavedScenarios(JSON.parse(localStorage.getItem(storageKey) || '[]'));
  } catch {
    return [];
  }
};

const persistSavedScenarios = (storageKey: string, scenarios: SavedScenario[]) => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(scenarios));
  } catch {
    // 忽略儲存空間不足或受限環境的寫入例外，不中斷介面操作。
  }
};

const formatEfficiency = (value: number): string => {
  if (value >= 100) return Math.round(value).toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: value < 10 ? 2 : 1 });
};

const formatSignedPercent = (value: number): string =>
  `${value >= 0 ? '+' : ''}${value.toFixed(3)}%`;

const nextScenarioName = (scenarios: SavedScenario[]): string => {
  let maxNumber = 0;
  for (const scenario of scenarios) {
    const match = scenario.name.trim().match(/^方案\s*(\d+)$/);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed > maxNumber) maxNumber = parsed;
    }
  }
  return `方案 ${Math.max(maxNumber, scenarios.length) + 1}`;
};

const ScenarioCostInput = ({
  id,
  name,
  value,
  onChange,
}: {
  id: string;
  name: string;
  value?: number;
  onChange: (nextCost: number | undefined) => void;
}) => {
  const [draft, setDraft] = React.useState<string>(() => (value === undefined ? '' : String(value)));
  const lastEmittedRef = React.useRef<number | undefined>(value);

  React.useEffect(() => {
    if (value === lastEmittedRef.current) return;
    lastEmittedRef.current = value;
    setDraft(value === undefined ? '' : String(value));
  }, [value]);

  const emit = (nextCost: number | undefined) => {
    lastEmittedRef.current = nextCost;
    onChange(nextCost);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    setDraft(raw);
    const trimmed = raw.trim();
    if (trimmed === '') {
      emit(undefined);
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) {
      emit(undefined);
      return;
    }
    emit(parsed);
  };

  const handleBlur = () => {
    const trimmed = draft.trim();
    if (trimmed === '') {
      setDraft('');
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setDraft('');
      emit(undefined);
      return;
    }
    setDraft(String(parsed));
  };

  return (
    <div className="relative min-w-0 flex-1">
      <input
        id={`scenario-cost-${id}`}
        type="number"
        inputMode="decimal"
        min="0"
        step="any"
        placeholder="預估花費"
        aria-label={`${name || '方案'}預估花費（億楓幣）`}
        value={draft}
        onChange={handleChange}
        onBlur={handleBlur}
        className="maple-ui-input w-full min-w-0 py-1.5 pl-2.5 pr-12 font-mono text-xs font-bold outline-none"
      />
      <span className="maple-ui-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold">
        億楓幣
      </span>
    </div>
  );
};

interface CalculatorActionNotice {
  type: 'clear' | 'reset';
  message: string;
}

const formatPower = (value: number) => Math.round(value || 0).toLocaleString();
const formatSigned = (value: number) => `${value >= 0 ? '+' : ''}${Math.round(value).toLocaleString()}`;

const NumberInput = ({
  label,
  value,
  onChange,
  suffix,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
}) => (
  <label className="maple-calculator-input flex min-w-0 flex-col gap-2 p-3 transition">
    <span className="maple-ui-label text-xs font-semibold">{label}</span>
    <span className="maple-calculator-input-control flex min-w-0 items-center gap-2 px-2.5 py-2 transition">
      <input
        type="number"
        inputMode="decimal"
        aria-label={`${label}差值`}
        value={Number.isFinite(value) ? value : 0}
        onChange={(event) => onChange(Number(event.target.value) || 0)}
        className="min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-sm font-bold outline-none"
      />
      {suffix && <span className="maple-ui-accent text-xs font-bold">{suffix}</span>}
    </span>
  </label>
);

const ResultSummary = ({
  officialPower,
  currentPower,
  projectedPower,
  difference,
  percentChange,
  actualPercentChange,
  projectedLabel = '模擬後戰力',
  showProjection = true,
}: ReturnType<typeof calculateProjection> & {
  officialPower: number;
  actualPercentChange?: number | null;
  projectedLabel?: string;
  showProjection?: boolean;
}) => {
  const positive = difference >= 0;
  // 來源顯示三欄需手動填寫；未填時公式必為 0，不當成真實戰力或誤差顯示。
  const needsInput = currentPower === 0;
  const formulaError = currentPower - officialPower;
  const formulaErrorPercent = officialPower > 0 ? (formulaError / officialPower) * 100 : 0;
  const formulaMatched = officialPower > 0 && Math.abs(formulaErrorPercent) < 0.001;
  return (
    <div className={`maple-ui-subcard maple-calculator-result grid grid-cols-2 gap-2 p-2.5 sm:gap-3 sm:p-3 ${showProjection ? 'sm:grid-cols-5' : 'sm:grid-cols-3'}`}>
      <div className="min-w-0">
        <div className="maple-ui-label text-[11px] font-semibold">官方面板戰力</div>
        <div className="maple-ui-title mt-1 truncate font-mono text-xs font-bold min-[420px]:text-sm sm:text-lg">{formatPower(officialPower)}</div>
      </div>
      <div className="min-w-0">
        <div className="maple-ui-label text-[11px] font-semibold">公式估算戰力</div>
        <div className="maple-ui-accent mt-1 truncate font-mono text-xs font-bold min-[420px]:text-sm sm:text-lg">{needsInput ? '待填寫' : formatPower(currentPower)}</div>
      </div>
      <div className="min-w-0">
        <div className="maple-ui-label text-[11px] font-semibold">與官方誤差</div>
        <div className={`mt-1 truncate font-mono text-xs font-bold min-[420px]:text-sm sm:text-lg ${formulaMatched ? 'maple-ui-ok' : 'maple-ui-warn'}`}>
          {needsInput
            ? '—'
            : <>{formatSigned(formulaError)} <span className="text-[10px] sm:text-sm">({formulaErrorPercent >= 0 ? '+' : ''}{formulaErrorPercent.toFixed(3)}%)</span></>}
        </div>
      </div>
      {showProjection && <>
        <div className="min-w-0">
          <div className="maple-ui-label text-[11px] font-semibold">{projectedLabel}</div>
          <div className="maple-ui-accent mt-1 truncate font-mono text-xs font-bold min-[420px]:text-sm sm:text-lg">{formatPower(projectedPower)}</div>
          <div className={`mt-0.5 truncate font-mono text-[10px] font-bold ${positive ? 'maple-ui-accent' : 'maple-ui-danger'}`}>
            {formatSigned(difference)} ({percentChange >= 0 ? '+' : ''}{percentChange.toFixed(3)}%)
          </div>
        </div>
        <div className="min-w-0">
          <div className="maple-ui-label text-[11px] font-semibold">實際增幅</div>
          <div className="maple-ui-ok mt-1 truncate font-mono text-xs font-bold min-[420px]:text-sm sm:text-lg">
            {actualPercentChange === null || actualPercentChange === undefined
              ? '—'
              : `${actualPercentChange >= 0 ? '+' : ''}${actualPercentChange.toFixed(3)}%`}
          </div>
        </div>
      </>}
      {needsInput && (
        <div className="maple-ui-label col-span-full text-xs leading-relaxed">
          請先依遊戲「詳細屬性 → 來源顯示」填寫主要能力值與攻擊力，填完就會算出戰力。
        </div>
      )}
    </div>
  );
};

const QuickSimulationSummary = ({
  currentPower,
  projectedPower,
  difference,
  percentChange,
}: ReturnType<typeof calculateProjection>) => {
  const positive = difference >= 0;
  return (
    <div className="maple-ui-subcard maple-calculator-result grid grid-cols-2 gap-2 p-2.5 sm:grid-cols-3 sm:gap-3 sm:p-3">
      <div className="min-w-0">
        <div className="maple-ui-label text-[11px] font-semibold">目前面板戰力</div>
        <div className="maple-ui-title mt-1 truncate font-mono text-xs font-bold min-[420px]:text-sm sm:text-lg">{formatPower(currentPower)}</div>
      </div>
      <div className="min-w-0">
        <div className="maple-ui-label text-[11px] font-semibold">模擬後戰力</div>
        <div className="maple-ui-accent mt-1 truncate font-mono text-xs font-bold min-[420px]:text-sm sm:text-lg">{formatPower(projectedPower)}</div>
      </div>
      <div className="min-w-0">
        <div className="maple-ui-label text-[11px] font-semibold">本次模擬變化</div>
        <div className={`mt-1 truncate font-mono text-xs font-bold min-[420px]:text-sm sm:text-lg ${positive ? 'maple-ui-accent' : 'maple-ui-danger'}`}>
          {formatSigned(difference)} <span className="text-[10px] sm:text-sm">({percentChange >= 0 ? '+' : ''}{percentChange.toFixed(3)}%)</span>
        </div>
      </div>
    </div>
  );
};

const adjustmentKeys: Array<{
  key: keyof CalculatorAdjustment;
  label: (main: string, sub: string, second?: string, magic?: boolean) => string;
  suffix?: string;
}> = [
  { key: 'mainFlat', label: (main) => `${main} 固定值` },
  { key: 'mainPercent', label: (main) => `${main} 百分比`, suffix: '%' },
  { key: 'subFlat', label: (_, sub) => `${sub} 固定值` },
  { key: 'subPercent', label: (_, sub) => `${sub} 百分比`, suffix: '%' },
  { key: 'secondSubFlat', label: (_, __, second) => `${second || '第二副屬'} 固定值` },
  { key: 'secondSubPercent', label: (_, __, second) => `${second || '第二副屬'} 百分比`, suffix: '%' },
  { key: 'attackFlat', label: (_, __, ___, magic) => magic ? '魔法攻擊力' : '攻擊力' },
  { key: 'attackPercent', label: (_, __, ___, magic) => magic ? '魔法攻擊力 %' : '攻擊力 %', suffix: '%' },
  { key: 'damage', label: () => '傷害', suffix: '%' },
  { key: 'bossDamage', label: () => 'BOSS 傷害', suffix: '%' },
  { key: 'criticalDamage', label: () => '爆擊傷害', suffix: '%' },
  { key: 'familiarFinalDamage', label: () => '萌獸終傷加算差值', suffix: '%' },
  { key: 'finalDamage', label: () => '新增獨立終傷倍率', suffix: '%' },
];

const CharacterCalculatorModal: React.FC<CharacterCalculatorModalProps> = ({ data, onClose }) => {
  const fullCalculatorRef = React.useRef<FullMapleCombatEmbedHandle>(null);
  const dataMenuRef = React.useRef<HTMLDivElement>(null);
  const importInputRef = React.useRef<HTMLInputElement>(null);
  const [fullCalculatorReady, setFullCalculatorReady] = React.useState(false);
  const [dataMenuOpen, setDataMenuOpen] = React.useState(false);
  const profile = React.useMemo(() => createCalculatorProfile(data), [data]);
  const draftKey = `maple_calculator_draft_${profile.characterName}`;
  const [tab, setTab] = React.useState<CalculatorTab>('character');
  const [adjustment, setAdjustment] = React.useState<CalculatorAdjustment>(() => {
    if (typeof window === 'undefined') return { ...EMPTY_ADJUSTMENT };
    try {
      return sanitizeAdjustment(JSON.parse(localStorage.getItem(draftKey) || '{}'));
    } catch {
      return { ...EMPTY_ADJUSTMENT };
    }
  });
  const [fullCalculatorDirty, setFullCalculatorDirty] = React.useState(false);
  const [fullResult, setFullResult] = React.useState<MapleCombatSectionResult | null>(null);
  const [actionNotice, setActionNotice] = React.useState<CalculatorActionNotice | null>(null);
  const actionNoticeTimerRef = React.useRef<number | null>(null);
  const handleFullDirtyChange = React.useCallback((dirty: boolean) => setFullCalculatorDirty(dirty), []);
  const handleFullResultChange = React.useCallback((next: MapleCombatSectionResult) => setFullResult(next), []);
  const storageKey = `maple_calculator_scenarios_${profile.characterName}`;
  const [savedScenarios, setSavedScenarios] = React.useState<SavedScenario[]>(() => readSavedScenarios(storageKey));
  const [scenarioSort, setScenarioSort] = React.useState<ScenarioSortKey>('latest');

  React.useEffect(() => {
    try {
      localStorage.setItem(draftKey, JSON.stringify(adjustment));
    } catch { /* ignore storage quota or privacy errors */ }
  }, [adjustment, draftKey]);

  React.useEffect(() => () => {
    if (actionNoticeTimerRef.current !== null) window.clearTimeout(actionNoticeTimerRef.current);
  }, []);

  const announceAction = React.useCallback((notice: CalculatorActionNotice) => {
    if (actionNoticeTimerRef.current !== null) window.clearTimeout(actionNoticeTimerRef.current);
    setActionNotice(notice);
    actionNoticeTimerRef.current = window.setTimeout(() => {
      setActionNotice(null);
      actionNoticeTimerRef.current = null;
    }, 6000);
  }, []);

  const requestClose = React.useCallback(() => {
    const hasQuickDraft = Object.values(adjustment).some((value) => Math.abs(Number(value) || 0) > 0);
    if (fullCalculatorDirty || hasQuickDraft) {
      const confirmed = window.confirm(
        '目前輸入已自動保存，下次打開會接著使用。確定要關閉戰力計算機嗎？',
      );
      if (!confirmed) return;
    }
    onClose();
  }, [adjustment, fullCalculatorDirty, onClose]);

  React.useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [requestClose]);

  React.useEffect(() => {
    if (!dataMenuOpen) return;
    const closeMenu = (event: MouseEvent) => {
      if (!dataMenuRef.current?.contains(event.target as Node)) setDataMenuOpen(false);
    };
    document.addEventListener('mousedown', closeMenu);
    return () => document.removeEventListener('mousedown', closeMenu);
  }, [dataMenuOpen]);

  const handleExportBackup = async () => {
    setDataMenuOpen(false);
    try {
      await fullCalculatorRef.current?.exportBackup();
    } catch (error) {
      window.alert(`匯出失敗：${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const handleImportBackup = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      await fullCalculatorRef.current?.importBackup(file);
      window.alert('備份資料已匯入。');
    } catch (error) {
      window.alert(`匯入失敗：${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const result = React.useMemo(
    () => calculateProjection(profile, adjustment),
    [profile, adjustment],
  );
  const hasQuickAdjustment = React.useMemo(
    () => Object.values(adjustment).some((value) => Math.abs(Number(value) || 0) > 0),
    [adjustment],
  );

  const embeddedSection = tab === 'character'
    ? 'character'
    : tab === 'buffs'
      ? 'buffs'
      : tab === 'weighted'
        ? 'weighted'
        : tab === 'equipment'
          ? 'equipment'
          : tab === 'efficiency'
            ? 'efficiency'
            : null;

  const sectionLabels: Partial<Record<CalculatorTab, string>> = {
    character: '公式估算戰力',
    buffs: '套用 Buff 後戰力',
    weighted: '加權後戰力',
    equipment: '換裝後戰力',
    efficiency: '目前公式戰力',
  };

  const displayedResult = React.useMemo(() => {
    if (!embeddedSection || fullResult?.section !== embeddedSection) {
      return { ...result, actualPercentChange: null };
    }
    const currentPower = Math.max(0, Math.round(fullResult.baselinePower));
    const projectedPower = Math.max(0, Math.round(fullResult.projectedPower));
    const difference = projectedPower - currentPower;
    return {
      currentPower,
      projectedPower,
      difference,
      percentChange: currentPower > 0
        ? (difference / currentPower) * 100
        : 0,
      rawRatio: currentPower > 0 ? projectedPower / currentPower : 1,
      actualPercentChange: fullResult.actualPercentChange,
    };
  }, [embeddedSection, fullResult, result]);

  const updateAdjustment = (key: keyof CalculatorAdjustment, value: number) => {
    setAdjustment((current) => ({ ...current, [key]: value }));
  };

  const handleClearAll = () => {
    const cleared = fullCalculatorRef.current?.clearAll() ?? false;
    if (!cleared) return;
    setAdjustment({ ...EMPTY_ADJUSTMENT });
    announceAction({
      type: 'clear',
      message: '已清空計算機、Buff 情境與數值模擬。',
    });
  };

  const handleResetFromCharacter = () => {
    const summary = fullCalculatorRef.current?.resetFromCharacter();
    if (!summary) return;
    setAdjustment({ ...EMPTY_ADJUSTMENT });
    announceAction({
      type: 'reset',
      message: `${summary}。這是刷新角色基準，不是套用增益，因此增幅維持 0% 是正常的。`,
    });
  };

  const updateSavedScenarios = React.useCallback((updater: (current: SavedScenario[]) => SavedScenario[]) => {
    setSavedScenarios((current) => {
      const updated = updater(current);
      persistSavedScenarios(storageKey, updated);
      return updated;
    });
  }, [storageKey]);

  const saveScenario = () => {
    const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    updateSavedScenarios((current) => {
      const next: SavedScenario = {
        id: uniqueId,
        name: nextScenarioName(current),
        adjustment: { ...adjustment },
        projectedPower: calculateProjection(profile, adjustment).projectedPower,
      };
      return [next, ...current].slice(0, MAX_SAVED_SCENARIOS);
    });
  };

  const updateScenarioName = (id: string, name: string) => {
    updateSavedScenarios((current) => current.map((scenario) => (
      scenario.id === id ? { ...scenario, name } : scenario
    )));
  };

  const updateScenarioCost = (id: string, costHundredMillion: number | undefined) => {
    updateSavedScenarios((current) => current.map((scenario) => {
      if (scenario.id !== id) return scenario;
      if (costHundredMillion === undefined) {
        const rest: SavedScenario = { ...scenario };
        delete rest.costHundredMillion;
        return rest;
      }
      return { ...scenario, costHundredMillion };
    }));
  };

  const removeScenario = (id: string) => {
    updateSavedScenarios((current) => current.filter((scenario) => scenario.id !== id));
  };

  const currentBaselinePower = result.currentPower;
  const scenarioAnalysis = React.useMemo(() => {
    const hasValidBaseline = currentBaselinePower > 0;
    const entries = savedScenarios.map((scenario, index) => {
      const projection = calculateProjection(profile, scenario.adjustment);
      const projectedPower = projection.projectedPower;
      const delta = projectedPower - currentBaselinePower;
      const percentChange = hasValidBaseline ? projection.percentChange : null;
      const hasValidCost = typeof scenario.costHundredMillion === 'number'
        && Number.isFinite(scenario.costHundredMillion)
        && scenario.costHundredMillion > 0;
      const rawEfficiency = hasValidBaseline && hasValidCost && delta > 0
        ? delta / scenario.costHundredMillion!
        : null;
      const efficiency = rawEfficiency !== null && Number.isFinite(rawEfficiency) && rawEfficiency > 0
        ? rawEfficiency
        : null;
      const adjustmentSummary = adjustmentKeys
        .filter((field) => !field.key.startsWith('secondSub') || profile.secondSubStat)
        .map((field) => ({
          label: field.label(profile.mainStat, profile.subStat, profile.secondSubStat, profile.usesMagic),
          suffix: field.suffix || '',
          value: Number(scenario.adjustment[field.key]) || 0,
        }))
        .filter((item) => Math.abs(item.value) > 0)
        .map((item) => `${item.label} ${item.value > 0 ? '+' : ''}${item.value}${item.suffix}`);

      return {
        scenario,
        index,
        projectedPower,
        delta,
        percentChange,
        hasValidCost,
        efficiency,
        adjustmentSummary,
      };
    });

    let bestScenarioId: string | null = null;
    let bestEfficiency = -Infinity;
    for (const entry of entries) {
      if (entry.efficiency !== null && entry.efficiency > bestEfficiency) {
        bestEfficiency = entry.efficiency;
        bestScenarioId = entry.scenario.id;
      }
    }

    const sorted = [...entries].sort((left, right) => {
      if (scenarioSort === 'deltaDesc') {
        if (!hasValidBaseline) return left.index - right.index;
        return right.delta - left.delta || left.index - right.index;
      }
      if (scenarioSort === 'costAsc') {
        if (left.hasValidCost && right.hasValidCost) {
          return left.scenario.costHundredMillion! - right.scenario.costHundredMillion! || left.index - right.index;
        }
        if (left.hasValidCost) return -1;
        if (right.hasValidCost) return 1;
        return left.index - right.index;
      }
      if (scenarioSort === 'efficiencyDesc') {
        if (left.efficiency !== null && right.efficiency !== null) {
          return right.efficiency - left.efficiency || left.index - right.index;
        }
        if (left.efficiency !== null) return -1;
        if (right.efficiency !== null) return 1;
        return left.index - right.index;
      }
      return left.index - right.index;
    });

    return { hasValidBaseline, bestScenarioId, sorted };
  }, [currentBaselinePower, profile, savedScenarios, scenarioSort]);

  return createPortal((
    <div
      className="maple-ui-backdrop maple-calculator-backdrop fixed inset-0 z-[10020] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="maple-calculator-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div className="maple-ui-modal maple-calculator-panel flex max-h-[94vh] w-full max-w-[1240px] flex-col overflow-hidden">
        <div className="maple-ui-header maple-calculator-sticky-head shrink-0 border-b">
          <header className="maple-calculator-titlebar flex items-start justify-between gap-3 px-4 pb-2 pt-3 sm:gap-4 sm:px-6 sm:pt-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="maple-ui-icon-badge mt-0.5 p-2.5"><Calculator className="h-5 w-5" /></span>
              <div className="min-w-0">
                <h2 id="maple-calculator-title" className="maple-ui-title truncate text-lg font-black">角色戰力計算機</h2>
                <div className="maple-ui-subtitle mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                  <span>{profile.characterName}・{profile.jobName}・已讀取 API 可確認資料；來源顯示欄位請依遊戲核對</span>
                  <span
                    className="maple-calculator-version rounded-full px-2.5 py-0.5 font-semibold"
                    title={`已對照 ${CALCULATOR_FORMULA_META.source} ${CALCULATOR_FORMULA_META.sourceVersion}（上游更新 ${CALCULATOR_FORMULA_META.sourceUpdatedAt}，commit ${CALCULATOR_FORMULA_META.sourceCommit.slice(0, 7)}）`}
                  >
                    <span className="hidden sm:inline">公式核對 {CALCULATOR_FORMULA_META.verifiedAt.replace(/-/g, '/')}・v{CALCULATOR_FORMULA_META.sourceVersion}</span>
                    <span className="sm:hidden">公式 {CALCULATOR_FORMULA_META.verifiedAt.slice(5).replace('-', '/')}・v{CALCULATOR_FORMULA_META.sourceVersion}</span>
                  </span>
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleClearAll}
                disabled={!fullCalculatorReady}
                aria-label="清空計算機輸入"
                title="清空計算機輸入"
                className="maple-ui-btn-danger maple-calculator-clear-input inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{actionNotice?.type === 'clear' ? '已清空' : '清空輸入'}</span>
              </button>
              <div ref={dataMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setDataMenuOpen((open) => !open)}
                  disabled={!fullCalculatorReady}
                  aria-expanded={dataMenuOpen}
                  aria-haspopup="menu"
                  title="匯入或匯出計算機備份"
                  className="maple-ui-btn maple-calculator-data-menu-trigger inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" /> <span className="hidden sm:inline">資料管理</span><ChevronDown className={`h-3.5 w-3.5 transition-transform ${dataMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {dataMenuOpen && (
                  <div role="menu" className="maple-calculator-data-menu absolute right-0 top-full z-50 mt-2 w-44 overflow-hidden p-1.5">
                    <button type="button" role="menuitem" onClick={handleExportBackup} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-bold transition">
                      <Download className="h-4 w-4" /> 匯出備份
                    </button>
                    <button type="button" role="menuitem" onClick={() => { setDataMenuOpen(false); importInputRef.current?.click(); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-bold transition">
                      <Upload className="h-4 w-4" /> 匯入備份
                    </button>
                  </div>
                )}
                <input ref={importInputRef} type="file" accept="application/json,.json" className="hidden" onChange={handleImportBackup} />
              </div>
              <button
                type="button"
                onClick={handleResetFromCharacter}
                disabled={!fullCalculatorReady}
                aria-label="重新帶入 API 可確認的角色資料"
                title="重新帶入 API 可確認資料；不覆蓋需依遊戲來源顯示填寫的欄位"
                className="maple-ui-btn-cyan maple-calculator-reset-autofill inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCcw className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{actionNotice?.type === 'reset' ? '已重新帶入' : '重新帶入角色資料'}</span>
              </button>
              <button type="button" onClick={requestClose} className="maple-ui-btn-close p-2" aria-label="關閉計算機">
                <X className="h-5 w-5" />
              </button>
            </div>
          </header>

          <div className="px-3 pb-3 sm:px-6 sm:pb-4">
            {actionNotice && (
              <div
                role="status"
                aria-live="polite"
                className={`maple-ui-callout maple-calculator-action-notice mb-2 flex items-start gap-2 px-3 py-2 text-xs font-semibold leading-relaxed ${actionNotice.type === 'clear' ? 'maple-ui-callout-danger' : 'maple-ui-callout-cyan'}`}
              >
                {actionNotice.type === 'clear' ? <Trash2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <RefreshCcw className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                <span>{actionNotice.message}</span>
              </div>
            )}
            {tab === 'adjust' && hasQuickAdjustment && (
              <QuickSimulationSummary {...result} />
            )}
            {tab !== 'guide' && tab !== 'adjust' && (
              <ResultSummary
                {...displayedResult}
                officialPower={profile.currentCombatPower}
                projectedLabel={sectionLabels[tab] || '模擬後戰力'}
                showProjection={tab !== 'character'}
              />
            )}
            <div className="maple-ui-tabs mt-2 flex gap-1 overflow-x-auto">
              {([
                ['character', PanelsTopLeft, '角色資料'],
                ['buffs', Sparkles, 'Buff 與情境'],
                ['weighted', Layers3, '加權比較'],
                ['adjust', SlidersHorizontal, '數值模擬'],
                ['equipment', Sword, '裝備替換'],
                ['efficiency', Gauge, '效率與戒指'],
                ['guide', BookOpen, '使用教學'],
              ] as const).map(([key, Icon, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`maple-calculator-tab flex min-w-max flex-1 items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold transition ${tab === key ? 'is-active' : ''}`}
                >
                  <Icon className="h-4 w-4" /> {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="maple-calculator-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {!embeddedSection && (
            <div className="maple-ui-subcard maple-calculator-autofill mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-xs">
              <span className="maple-ui-accent flex items-center gap-1.5 font-bold"><Sparkles className="h-3.5 w-3.5" /> 已自動帶入</span>
              <span className="maple-ui-muted">職業、裝備、武器、新版靈魂與使用中萌獸等 API 可確認資料；來源顯示三欄保留手動輸入</span>
              <span className="maple-ui-muted">
                召喚中／啟用羈絆萌獸終傷：{profile.familiarFinalDamageSources.length > 0
                  ? `${profile.familiarFinalDamageSources.map((value) => `${value}%`).join(' + ')}（加總 ${profile.familiarFinalDamageEquivalent.toFixed(2)}%）`
                  : '無終傷詞條'}
              </span>
            </div>
          )}

          <div className={embeddedSection ? 'block' : 'hidden'}>
            <FullMapleCombatEmbed
              ref={fullCalculatorRef}
              data={data}
              section={embeddedSection || 'character'}
              onDirtyChange={handleFullDirtyChange}
              onResultChange={handleFullResultChange}
              onReadyChange={setFullCalculatorReady}
            />
          </div>

          {tab === 'guide' && (
            <section className="mt-5 space-y-4">
              <div className="maple-ui-subcard maple-calculator-guide-hero p-4">
                <h3 className="maple-ui-title flex items-center gap-2 font-black"><BookOpen className="maple-ui-accent h-4 w-4" /> 先確認資料，再挑你要比較的功能</h3>
                <p className="maple-ui-muted mt-2 text-sm leading-relaxed">
                  計算機會從公式欄位獨立算出戰力，官方面板只拿來顯示誤差，不會反向縮放結果。裝備、新版靈魂武器與使用中萌獸等 API 能精確確認的內容會自動帶入；主要能力值必須依遊戲「詳細屬性 → 來源顯示」最上方三欄填寫，來源中的「技能」則另填到「技能・消耗」。所有手動輸入都會保存在這隻角色名下。
                </p>
                <p className="maple-ui-muted mt-2 text-xs leading-relaxed">
                  本教學依 MapleCombat 作者的使用說明整理，並調整為本站「查詢後自動帶入」的操作流程。
                  <a className="maple-ui-link ml-1 font-bold" href="https://forum.gamer.com.tw/C.php?bsn=7650&snA=1037207" target="_blank" rel="noreferrer">查看巴哈完整原文</a>
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {[
                  {
                    step: '1',
                    title: '角色資料',
                    body: '先在遊戲開啟「詳細屬性」，把滑鼠移到主副屬與攻擊力。將「套用中的數值」的基本、%、%未套用三欄填入同名欄位，再把來源中的「技能」填到技能・消耗；不要直接填面板總值。',
                  },
                  {
                    step: '2',
                    title: 'Buff 與情境',
                    body: '原始公式不會把主動技能、公會技能或藥水當成已開啟。只勾實戰確定會使用且等級正確的項目；公會技能 API 讀不到，不會替你假設四招滿等。武公與規範可另存成爆發情境。',
                  },
                  {
                    step: '3',
                    title: '加權比較',
                    body: '最多保存 5 種實戰情境，可重新命名或複製。填入各情境輸出占比，把常駐、武公與規範等狀態合併；占比加總應為 100%。',
                  },
                  {
                    step: '4',
                    title: '數值模擬',
                    body: '只想快速試一條屬性時，在這裡填「相對目前的差值」。例如 BOSS 傷害 380% 變 410% 填 +30，拔掉 20% 就填 -20。',
                  },
                  {
                    step: '5',
                    title: '裝備替換',
                    body: '選擇身上的部位，再填新裝備的完整總屬性；舊裝備會自動扣除。戰力變化與實際增幅可能方向相反，請一起比較，並切換常駐或爆發情境確認。',
                  },
                  {
                    step: '6',
                    title: '效率與戒指',
                    body: '查看屬性換算、規範與永續戒指效益。攻擊力%會被武公、規範大幅稀釋，最好依實際情境做加權；規範平均效益要填測試週期內未開戒指的爆發占比。',
                  },
                ].map((item) => (
                  <div key={item.step} className="maple-ui-subcard maple-calculator-guide-card p-4">
                    <span className="maple-ui-badge flex h-7 w-7 items-center justify-center rounded-lg text-xs font-black">{item.step}</span>
                    <h4 className="maple-ui-title mt-3 text-sm font-black">{item.title}</h4>
                    <p className="maple-ui-muted mt-1.5 text-sm leading-relaxed">{item.body}</p>
                  </div>
                ))}
              </div>

              <details className="maple-ui-subcard maple-calculator-guide-details p-4">
                <summary className="maple-ui-title cursor-pointer select-none text-base font-black">作者特別提醒：戰力增幅不等於實際增傷</summary>
                <div className="mt-3 grid gap-3 md:grid-cols-3">
                  {[
                    ['含 Buff 戰力怎麼看', '共通 Buff 納入公式後，倍率常會明顯高於原始戰力，但那不是傷害直接乘上同樣倍率。倍率較低通常代表角色原有能力受到共通 Buff 的稀釋較大。'],
                    ['為什麼要做情境加權', '武公、規範與爆發 Buff 會改變攻擊力%等屬性的價值；只看單一常駐或全開狀態容易高估，因此應按實際輸出時間分配占比。原文以 5 分 40 秒、3 次爆發中未開規範的 20 秒輸出占比作為填寫範例。'],
                    ['換裝結果方向不同', '例如攻擊力%換成 BOSS 傷害時，可能出現官方戰力上升、實際效益反而下降。這不是計算錯誤，而是原始戰力對不同屬性的權重與實戰不同。'],
                  ].map(([title, body]) => (
                    <div key={title} className="maple-ui-callout p-3">
                      <div className="maple-ui-accent text-sm font-bold">{title}</div>
                      <p className="maple-ui-muted mt-1.5 text-sm leading-relaxed">{body}</p>
                    </div>
                  ))}
                </div>
              </details>

              <details className="maple-ui-subcard maple-calculator-guide-details p-4">
                <summary className="maple-ui-title cursor-pointer select-none text-base font-black">進階觀念：為什麼同戰力不一定同輸出？</summary>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {[
                    ['原始戰力的用途', '公式會排除部分技能與消耗來源，主要反映裝備與後天培養；它適合比較養成方案，但沒有完整涵蓋傳授、會技、無視、塔戒、六轉進度與玩家操作。'],
                    ['能力組成會造成稀釋', '相同戰力若 B／總傷、攻擊力%、爆傷、屬性與萌獸終傷的比例不同，套用同一組 Buff 後仍會有差距，不能只用原始戰力直接判定誰的實戰輸出較高。'],
                    ['作者觀察到的傾向', '原文整理的常見虛高傾向大致由 B／總傷、攻擊力%與爆傷開始，但排序會隨機體改變。最可靠的方式仍是在裝備替換中換成實際效益相近的數值測試。'],
                    ['跨職業比較要更保守', '惡復與傑諾的係數可能隨戰力區間變化；不同職業還有武器校正與海外職業例外。本站保留公式校正資訊，結果應視為方案估算，不是跨職業排行榜。'],
                  ].map(([title, body]) => (
                    <div key={title} className="maple-ui-callout p-3">
                      <div className="maple-ui-accent text-sm font-bold">{title}</div>
                      <p className="maple-ui-muted mt-1.5 text-sm leading-relaxed">{body}</p>
                    </div>
                  ))}
                </div>
              </details>

              <div className="maple-ui-subcard maple-calculator-guide-api p-4">
                <h4 className="maple-ui-title text-base font-black">哪些資料仍需要你手動確認？</h4>
                <p className="maple-ui-muted mt-1.5 text-sm leading-relaxed">
                  Nexon API 只提供結算後面板總值，沒有提供上游公式要求的完整來源拆分。下面項目請以遊戲「來源顯示」與角色當下狀態為準。
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {[
                    ['主要能力值', '照遊戲來源顯示最上方的基本數值、% 數值、% 未套用數值逐欄填入；本站來源分析只供參考。'],
                    ['技能・消耗', '把來源顯示中「技能」列出的數值與百分比填入；飛鏢、箭矢與彈丸不列入。'],
                    ['活動與挑戰 Buff', '活動 Buff、挑戰者 Buff、結界與師徒數值會隨狀態改變，需要自行確認。'],
                    ['實戰資料', '先在遊戲內切到要比較的常駐或爆發狀態，再依面板填入對應情境。'],
                  ].map(([title, body], index) => (
                    <div key={title} className="maple-ui-callout flex gap-3 p-3">
                      <span className="maple-ui-badge-warn flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-black">{index + 1}</span>
                      <div>
                        <div className="maple-ui-title text-sm font-bold">{title}</div>
                        <p className="maple-ui-muted mt-1 text-sm leading-relaxed">{body}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <details className="maple-ui-subcard maple-calculator-guide-details p-4">
                <summary className="maple-ui-title cursor-pointer select-none text-base font-black">容易漏掉的面板與職業例外</summary>
                <p className="maple-ui-muted mt-2 text-sm leading-relaxed">
                  下列是作者文章列出的常見誤差來源。本站能從 API 明確判斷時會自動處理；公式仍對不上官方戰力時，再依遊戲面板逐項核對。
                </p>
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  {[
                    ['技能／消耗', '兩欄都填面板明細中的合計值；飛鏢、箭矢與彈丸雖出現在消耗明細，但不用併入要扣除的消耗數值。'],
                    ['阿戴爾「貴族」', '組隊人數增加的傷害可能不會出現在技能傷害明細；使用這項傳授或角色本身是阿戴爾時，需把額外傷害補進技能／消耗傷害。單人時為額外 2%，初始 BOSS 傷害不必重複補。'],
                    ['萌獸純攻擊力', '純攻擊力應視為「% 未套用攻擊力」。若面板把它放進基本數值，需從基本數值扣除，再把同額數值移到未套用欄。'],
                    ['投入屬性型內潛', '「依投入某屬性的比例增加另一屬性」屬於 % 未套用數值；若面板歸在基本數值，也要移到對應的未套用欄。'],
                    ['神之子武器', '依當下持有的琉或璃填攻擊；武器基礎 B／總傷只填白字加星火，不含潛能，而且只需填一把武器。'],
                    ['惡復與傑諾', '惡復基本 HP 指 AP 血量；星力轉換欄要填被動實際增加的 HP／屬性，不是星力顆數。傑諾通常會是裝備星力換算後的三屬增量。'],
                    ['惡復內襯 HP', '若內襯 HP 沒被面板裝備明細納入，需將每件內襯 HP 除以 2 後無條件捨去，再逐件補回。'],
                    ['萌獸終傷微小誤差', '多條終傷會按來源逐條累加；總和輸入仍有極小差距時，打開齒輪改成逐條輸入來源。'],
                  ].map(([title, body]) => (
                    <div key={title} className="maple-ui-callout p-3">
                      <div className="maple-ui-warn text-sm font-bold">{title}</div>
                      <p className="maple-ui-muted mt-1 text-sm leading-relaxed">{body}</p>
                    </div>
                  ))}
                </div>
              </details>

              <div className="maple-ui-subcard maple-calculator-guide-examples p-4">
                <h4 className="maple-ui-title text-sm font-black">填寫與保存規則</h4>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="maple-ui-callout p-3">
                    <div className="maple-ui-accent text-xs font-bold">只補 API 無法判斷的狀態</div>
                    <p className="maple-ui-muted mt-1.5 text-xs leading-relaxed">
                      API 可精確確認的裝備與系統資料會帶入；來源顯示三欄、技能・消耗、活動 Buff 與實戰情境仍需依遊戲核對。若數值明顯超出合理範圍，計算機會顯示防呆提醒。
                    </p>
                  </div>
                  <div className="maple-ui-callout p-3">
                    <div className="maple-ui-accent text-xs font-bold">差值與總值不要混用</div>
                    <p className="maple-ui-muted mt-1.5 text-xs leading-relaxed">
                      「數值模擬」填增加或減少的差值；「裝備替換」則填新裝備完整總值，系統會自行計算新舊差異。
                    </p>
                  </div>
                  <div className="maple-ui-callout p-3">
                    <div className="maple-ui-accent text-xs font-bold">萌獸與獨立終傷分開</div>
                    <p className="maple-ui-muted mt-1.5 text-xs leading-relaxed">
                      萌獸各條終傷依 MapleCombat 的加算規則處理；技能或裝備提供的獨立終傷則依乘算處理，請填在對應欄位。
                    </p>
                  </div>
                  <div className="maple-ui-callout p-3">
                    <div className="maple-ui-accent text-xs font-bold">自動保存與匯入</div>
                    <p className="maple-ui-muted mt-1.5 text-xs leading-relaxed">
                      關閉前會提醒，但輸入內容早已自動保存在瀏覽器。再次開啟同一角色會接續上次進度，也能從右上角「資料管理」匯出或匯入備份。
                    </p>
                  </div>
                  <div className="maple-ui-callout p-3 sm:col-span-2">
                    <div className="maple-ui-accent text-xs font-bold">巴哈原文與目前版本的差異</div>
                    <p className="maple-ui-muted mt-1.5 text-xs leading-relaxed">
                      原文的無魂／滿魂操作屬於先前靈魂寶珠流程；官方系統改版後，本站會讀取新版靈魂武器屬性，不再要求為了使用計算機硬性切成舊制滿魂狀態。
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button type="button" onClick={() => setTab('character')} className="maple-ui-btn-primary px-4 py-2.5 text-sm font-bold">
                  先檢查角色資料
                </button>
              </div>
            </section>
          )}

          {tab === 'adjust' && (
            <section className="mt-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="maple-ui-title font-bold">想增加或減少什麼？</h3>
                  <p className="maple-ui-muted mt-1 text-xs">輸入相對目前角色的差值；基準數值都已由查詢結果帶入。</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAdjustment({ ...EMPTY_ADJUSTMENT })} className="maple-ui-btn flex items-center gap-1.5 px-3 py-2 text-xs font-bold">
                    <RotateCcw className="h-3.5 w-3.5" /> 清除
                  </button>
                  <button
                    type="button"
                    onClick={saveScenario}
                    title={savedScenarios.length >= MAX_SAVED_SCENARIOS ? `已達 ${MAX_SAVED_SCENARIOS} 筆上限，再儲存將取代最舊方案` : `儲存目前模擬方案（上限 ${MAX_SAVED_SCENARIOS} 筆）`}
                    className="maple-ui-btn-primary flex items-center gap-1.5 px-3 py-2 text-xs font-bold"
                  >
                    <Save className="h-3.5 w-3.5" /> 儲存方案
                  </button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {adjustmentKeys
                  .filter((field) => !field.key.startsWith('secondSub') || profile.secondSubStat)
                  .map((field) => (
                    <NumberInput
                      key={field.key}
                      label={field.label(profile.mainStat, profile.subStat, profile.secondSubStat, profile.usesMagic)}
                      value={adjustment[field.key]}
                      suffix={field.suffix}
                      onChange={(value) => updateAdjustment(field.key, value)}
                    />
                  ))}
              </div>

              {savedScenarios.length > 0 && (
                <div className="mt-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <h4 className="maple-ui-title text-sm font-black">方案比較與投資效益</h4>
                      <span className="maple-ui-badge-neutral rounded-full px-2 py-0.5 font-mono text-[11px] font-bold">
                        {savedScenarios.length} / {MAX_SAVED_SCENARIOS}
                      </span>
                    </div>
                    <div role="group" aria-label="方案排序方式" className="flex flex-wrap gap-1.5">
                      {SCENARIO_SORT_OPTIONS.map((option) => {
                        const active = scenarioSort === option.key;
                        return (
                          <button
                            key={option.key}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setScenarioSort(option.key)}
                            className={`${active ? 'maple-ui-btn-active' : 'maple-ui-btn'} px-2.5 py-1.5 text-[11px] font-bold`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {!scenarioAnalysis.hasValidBaseline && (
                    <div role="status" className="maple-ui-callout maple-ui-callout-warn flex items-start gap-2 px-3 py-2.5 text-xs font-semibold leading-relaxed">
                      <Info className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>官方面板或基準戰力尚未完整取得，無法計算準確增幅。</span>
                    </div>
                  )}

                  <div className="grid gap-3 md:grid-cols-2">
                    {scenarioAnalysis.sorted.map(({
                      scenario,
                      projectedPower,
                      delta,
                      percentChange,
                      efficiency,
                      adjustmentSummary,
                    }) => {
                      const isBest = scenarioAnalysis.bestScenarioId === scenario.id;
                      const positiveDelta = delta > 0;
                      const negativeDelta = delta < 0;
                      const deltaToneClass = !scenarioAnalysis.hasValidBaseline
                        ? 'maple-ui-muted'
                        : positiveDelta
                          ? 'maple-ui-ok'
                          : negativeDelta
                            ? 'maple-ui-danger'
                            : 'maple-ui-muted';
                      const displayName = scenario.name.trim() || '未命名方案';
                      return (
                        <article
                          key={scenario.id}
                          className={`${isBest ? 'maple-ui-callout maple-ui-callout-warn' : 'maple-ui-subcard'} flex min-w-0 flex-col gap-3 p-3`}
                        >
                          <div className="flex min-w-0 flex-col gap-2">
                            {isBest && (
                              <div className="flex items-center">
                                <span className="maple-ui-badge-warn inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black">
                                  <Crown className="h-3.5 w-3.5 shrink-0" />
                                  每億楓幣效益最高
                                </span>
                              </div>
                            )}
                            <div className="flex min-w-0 items-center gap-2">
                              <input
                                type="text"
                                value={scenario.name}
                                placeholder="輸入方案名稱（如：換武器）"
                                aria-label={`編輯方案名稱：${displayName}`}
                                onChange={(event) => updateScenarioName(scenario.id, event.target.value)}
                                className="maple-ui-input min-w-0 flex-1 px-2.5 py-1.5 text-xs font-bold outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => removeScenario(scenario.id)}
                                className="maple-ui-btn-danger shrink-0 p-2"
                                aria-label={`刪除${displayName}`}
                                title={`刪除${displayName}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            <div className="min-w-0">
                              <div className="maple-ui-label text-[11px] font-semibold">模擬後戰力</div>
                              <div className="maple-ui-accent mt-0.5 truncate font-mono text-sm font-bold">
                                {formatPower(projectedPower)}
                              </div>
                            </div>
                            <div className="min-w-0">
                              <div className="maple-ui-label text-[11px] font-semibold">戰力提升</div>
                              <div className={`mt-0.5 truncate font-mono text-sm font-bold ${deltaToneClass}`}>
                                {scenarioAnalysis.hasValidBaseline ? formatSigned(delta) : '—'}
                              </div>
                              <div className={`truncate font-mono text-[11px] font-semibold ${deltaToneClass}`}>
                                {percentChange !== null ? formatSignedPercent(percentChange) : '—'}
                              </div>
                            </div>
                            <div className="col-span-2 min-w-0 sm:col-span-1">
                              <div className="maple-ui-label text-[11px] font-semibold">每億楓幣戰力提升</div>
                              <div className={`mt-0.5 truncate font-mono text-sm font-bold ${efficiency === null ? 'maple-ui-muted' : isBest ? 'maple-ui-warn' : 'maple-ui-ok'}`}>
                                {efficiency !== null ? `+${formatEfficiency(efficiency)}` : '—'}
                              </div>
                            </div>
                          </div>

                          {adjustmentSummary.length > 0 ? (
                            <p className="maple-ui-muted break-words text-[11px] leading-relaxed">
                              {adjustmentSummary.join('・')}
                            </p>
                          ) : (
                            <p className="maple-ui-muted text-[11px]">尚未設定調整差值</p>
                          )}

                          <div className="maple-ui-divider flex flex-wrap items-center gap-2 border-t pt-2.5">
                            <label htmlFor={`scenario-cost-${scenario.id}`} className="maple-ui-label shrink-0 text-[11px] font-semibold">
                              預估花費
                            </label>
                            <ScenarioCostInput
                              id={scenario.id}
                              name={displayName}
                              value={scenario.costHundredMillion}
                              onChange={(nextCost) => updateScenarioCost(scenario.id, nextCost)}
                            />
                            <button
                              type="button"
                              onClick={() => setAdjustment({ ...scenario.adjustment })}
                              className="maple-ui-btn-cyan ml-auto shrink-0 px-3 py-1.5 text-xs font-bold"
                            >
                              套用方案
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          <div className="maple-ui-callout maple-calculator-note mt-5 flex gap-2 p-3 text-xs leading-relaxed">
            <Info className="maple-ui-accent mt-0.5 h-4 w-4 shrink-0" />
            <p className="maple-ui-muted">
              戰力由 MapleCombat 公式獨立計算，Nexon Open API 的官方面板值只用於顯示誤差，不參與校準或比例縮放。API 能精確確認的裝備、新版靈魂武器及使用中萌獸會自動讀取；上游要求的「來源顯示」三欄、技能・消耗、公會技能、活動 Buff 與部分職業特殊值需依遊戲補齊。重新帶入不會覆蓋這些手動欄位。結果適合比較方案，不代表實際打王秒數。
              <a className="maple-ui-link ml-1 font-semibold" href="https://github.com/centre173/MapleCombat" target="_blank" rel="noreferrer">公式參考 MapleCombat</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  ), document.body);
};

export default CharacterCalculatorModal;
