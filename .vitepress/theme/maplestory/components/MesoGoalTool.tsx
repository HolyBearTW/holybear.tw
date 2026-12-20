import React, { useEffect, useMemo, useState } from 'react';
import { Coins, FolderOpen, Plus, Save, Trash2 } from 'lucide-react';
import './modals.css';
import './dashboard.css';

const STORAGE_KEY = 'maple:meso-goals';
const TAIPEI_TZ = 'Asia/Taipei';
const MAX_GOALS = 10;
const MAX_NAME = 24;
const MAX_AMOUNT_TEXT = 32;
const YI = 100_000_000;
const MAX_MESO = 1_000_000_000_000_000; // 1 京，避免溢位成 Infinity

interface GoalFields {
  name: string;
  targetYi: string;
  currentYi: string;
  dailyYi: string;
  weeklyYi: string;
  oneTimeYi: string;
}

interface SavedGoal extends GoalFields {
  id: string;
  savedAt: string;
}

type ParsedYi =
  | { status: 'empty' }
  | { status: 'invalid'; message: string }
  | { status: 'ok'; yi: number; meso: number };

type CalcIdle = { status: 'idle'; message: string };
type CalcError = { status: 'error'; message: string };
type CalcDone = {
  status: 'done' | 'ok' | 'no-income';
  remainingMeso: number;
  remainingYi: number;
  progress: number;
  days: number | null;
  dateLabel: string;
  dailyIncomeMeso: number;
  dailyIncomeYi: number;
  weeklyDailyMeso: number;
  fundedMeso: number;
  targetMeso: number;
  extra?: string;
  incomeHint?: string;
};
type CalcResult = CalcIdle | CalcError | CalcDone;

const EMPTY_FIELDS: GoalFields = {
  name: '',
  targetYi: '',
  currentYi: '',
  dailyYi: '',
  weeklyYi: '',
  oneTimeYi: '',
};

const taipeiYmd = new Intl.DateTimeFormat('sv-SE', { timeZone: TAIPEI_TZ });
const taipeiDisplay = new Intl.DateTimeFormat('zh-TW', {
  timeZone: TAIPEI_TZ,
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
});

const fieldClass =
  'maple-ui-input mt-1 block h-11 w-full min-w-0 rounded-[10px] px-3 text-sm font-bold outline-none';
const labelClass = 'block min-w-0 text-xs font-bold text-[var(--mm-muted,var(--dash-muted))]';
const cardClass =
  'min-w-0 rounded-[12px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface-sub,var(--dash-fill))] p-3 sm:p-4';
const btnClass =
  'maple-ui-btn inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] px-3 text-sm font-bold';
const btnPrimaryClass =
  'maple-ui-btn-primary inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] px-3 text-sm font-bold';

let goalSeq = 0;

function newId(): string {
  goalSeq += 1;
  return `meso-goal-${Date.now().toString(36)}-${goalSeq}`;
}

function isFiniteNumber(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value);
}

function clamp(value: number, min: number, max: number): number {
  if (!isFiniteNumber(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function taipeiToday(): string {
  return taipeiYmd.format(new Date());
}

function addTaipeiDays(days: number): Date {
  const [year, month, day] = taipeiToday().split('-').map(Number);
  const safeDays = isFiniteNumber(days) ? Math.max(0, Math.trunc(days)) : 0;
  return new Date(Date.UTC(year, month - 1, day + safeDays, 4, 0, 0));
}

function formatTaipeiDate(daysFromToday: number): string {
  const date = addTaipeiDays(daysFromToday);
  if (Number.isNaN(date.getTime())) return '—';
  return taipeiDisplay.format(date);
}

function parseNonNegativeDecimal(text: string): { whole: string; frac: string } | null {
  if (!text || text === '.' || text.startsWith('-') || text.startsWith('+')) return null;
  if (!/^\d+(\.\d+)?$/.test(text) && !/^\.\d+$/.test(text)) return null;
  const [wholeRaw, fracRaw = ''] = text.split('.');
  const whole = wholeRaw === '' ? '0' : wholeRaw.replace(/^0+(?=\d)/, '');
  if (whole.length > 16) return null;
  return { whole, frac: fracRaw };
}

/** 將「億楓幣」輸入轉成整數楓幣；空白回傳 empty。支援千分位、小數與「億」後綴。 */
function parseYiAmount(raw: string, label: string): ParsedYi {
  let text = raw.trim().replace(/,/g, '').replace(/\s/g, '').replace(/楓幣/g, '');
  if (!text) return { status: 'empty' };
  if (text.startsWith('-')) return { status: 'invalid', message: `${label}不可為負數。` };
  if (text.endsWith('億')) text = text.slice(0, -1);
  if (!text) return { status: 'invalid', message: `${label}格式無效。` };

  const parsed = parseNonNegativeDecimal(text);
  if (!parsed) {
    const asNumber = Number(text);
    if (Number.isNaN(asNumber)) return { status: 'invalid', message: `${label}不是有效數字（NaN）。` };
    if (!Number.isFinite(asNumber)) return { status: 'invalid', message: `${label}超出可計算範圍（Infinity）。` };
    return { status: 'invalid', message: `${label}格式無效，請輸入 0 以上的數字，可使用小數或千分位。` };
  }

  const whole = Number(parsed.whole);
  if (!isFiniteNumber(whole) || whole < 0) {
    return { status: 'invalid', message: `${label}不是有效的非負數字。` };
  }

  const fracPadded = (parsed.frac + '00000000').slice(0, 8);
  const fracMeso = Number(fracPadded);
  const extra = parsed.frac.slice(8);
  let meso = whole * YI + fracMeso;
  if (extra && Number(extra[0]) >= 5) meso += 1;

  if (!isFiniteNumber(meso) || meso < 0) {
    return { status: 'invalid', message: `${label}計算結果無效。` };
  }
  if (meso > MAX_MESO) {
    return { status: 'invalid', message: `${label}超出可計算範圍。` };
  }

  const rounded = Math.round(meso);
  const yi = rounded / YI;
  if (!isFiniteNumber(yi) || !isFiniteNumber(rounded)) {
    return { status: 'invalid', message: `${label}計算結果無效。` };
  }
  return { status: 'ok', yi, meso: rounded };
}

function optionalMeso(parsed: ParsedYi): { ok: true; meso: number } | { ok: false; message: string } {
  if (parsed.status === 'empty') return { ok: true, meso: 0 };
  if (parsed.status === 'invalid') return { ok: false, message: parsed.message };
  if (parsed.meso < 0 || !isFiniteNumber(parsed.meso)) {
    return { ok: false, message: '金額不可為負數或無效數字。' };
  }
  return { ok: true, meso: parsed.meso };
}

function formatYi(meso: number): string {
  if (!isFiniteNumber(meso)) return '—';
  const yi = meso / YI;
  if (!isFiniteNumber(yi)) return '—';
  return `${yi.toLocaleString('zh-TW', { maximumFractionDigits: 8 })} 億`;
}

function formatMesoFull(meso: number): string {
  if (!isFiniteNumber(meso)) return '—';
  return `${Math.round(meso).toLocaleString('zh-TW')} 楓幣`;
}

function formatPercent(value: number): string {
  if (!isFiniteNumber(value)) return '—';
  const clamped = clamp(value, 0, 100);
  return `${clamped.toLocaleString('zh-TW', { maximumFractionDigits: 2, minimumFractionDigits: 0 })}%`;
}

function ceilDays(remaining: number, daily: number): number | null {
  if (!(daily > 0) || !isFiniteNumber(remaining) || !isFiniteNumber(daily)) return null;
  if (remaining <= 0) return 0;
  const raw = remaining / daily;
  if (!isFiniteNumber(raw) || raw < 0) return null;
  const days = Math.ceil(raw - 1e-10);
  if (!isFiniteNumber(days) || days < 0) return null;
  return days;
}

function sanitizeText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function sanitizeGoal(raw: unknown): SavedGoal | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Partial<SavedGoal>;
  const id = typeof row.id === 'string' && row.id ? row.id.slice(0, 64) : newId();
  return {
    id,
    name: sanitizeText(row.name, MAX_NAME),
    targetYi: sanitizeText(row.targetYi, MAX_AMOUNT_TEXT),
    currentYi: sanitizeText(row.currentYi, MAX_AMOUNT_TEXT),
    dailyYi: sanitizeText(row.dailyYi, MAX_AMOUNT_TEXT),
    weeklyYi: sanitizeText(row.weeklyYi, MAX_AMOUNT_TEXT),
    oneTimeYi: sanitizeText(row.oneTimeYi, MAX_AMOUNT_TEXT),
    savedAt: typeof row.savedAt === 'string' ? row.savedAt.slice(0, 32) : '',
  };
}

function readGoals(): SavedGoal[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry) => {
      const goal = sanitizeGoal(entry);
      return goal ? [goal] : [];
    }).slice(0, MAX_GOALS);
  } catch {
    return [];
  }
}

function writeGoals(goals: SavedGoal[]): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(goals.slice(0, MAX_GOALS)));
    return true;
  } catch {
    return false;
  }
}

function calcGoal(fields: GoalFields): CalcResult {
  const target = parseYiAmount(fields.targetYi, '目標金額');
  const current = parseYiAmount(fields.currentYi, '目前已有');
  const daily = parseYiAmount(fields.dailyYi, '每日固定收入');
  const weekly = parseYiAmount(fields.weeklyYi, '每週固定收入');
  const oneTime = parseYiAmount(fields.oneTimeYi, '一次性預計收入');

  const allEmpty =
    fields.targetYi.trim() === '' &&
    fields.currentYi.trim() === '' &&
    fields.dailyYi.trim() === '' &&
    fields.weeklyYi.trim() === '' &&
    fields.oneTimeYi.trim() === '';
  if (allEmpty) {
    return { status: 'idle', message: '請填入目標金額（億）。目前已有、每日／每週收入與一次性收入可留空，空白視為 0。' };
  }

  if (target.status === 'empty') return { status: 'idle', message: '請填入目標金額（億）。' };
  if (target.status === 'invalid') return { status: 'error', message: target.message };
  if (target.meso <= 0) return { status: 'error', message: '目標金額必須大於 0，否則無法計算進度（除以 0）。' };

  const currentMeso = optionalMeso(current);
  const dailyMeso = optionalMeso(daily);
  const weeklyMeso = optionalMeso(weekly);
  const oneTimeMeso = optionalMeso(oneTime);
  if (!currentMeso.ok) return { status: 'error', message: currentMeso.message };
  if (!dailyMeso.ok) return { status: 'error', message: dailyMeso.message };
  if (!weeklyMeso.ok) return { status: 'error', message: weeklyMeso.message };
  if (!oneTimeMeso.ok) return { status: 'error', message: oneTimeMeso.message };

  const fundedMeso = currentMeso.meso + oneTimeMeso.meso;
  if (!isFiniteNumber(fundedMeso) || fundedMeso < 0) {
    return { status: 'error', message: '目前已有與一次性收入加總無效。' };
  }

  const remainingRaw = target.meso - fundedMeso;
  if (!isFiniteNumber(remainingRaw)) {
    return { status: 'error', message: '尚缺金額計算結果無效。' };
  }
  const remainingMeso = Math.max(0, remainingRaw);

  const progressRaw = (fundedMeso / target.meso) * 100;
  if (!isFiniteNumber(progressRaw)) {
    return { status: 'error', message: '完成百分比計算結果無效（除以 0 或溢位）。' };
  }
  const progress = clamp(progressRaw, 0, 100);

  const weeklyDailyMeso = weeklyMeso.meso / 7;
  if (!isFiniteNumber(weeklyDailyMeso) || weeklyDailyMeso < 0) {
    return { status: 'error', message: '每週收入換算日均時發生無效結果。' };
  }

  const dailyIncomeMeso = dailyMeso.meso + weeklyDailyMeso;
  if (!isFiniteNumber(dailyIncomeMeso) || dailyIncomeMeso < 0) {
    return { status: 'error', message: '每日收入合計無效。' };
  }

  const remainingYi = remainingMeso / YI;
  const dailyIncomeYi = dailyIncomeMeso / YI;
  if (!isFiniteNumber(remainingYi) || !isFiniteNumber(dailyIncomeYi)) {
    return { status: 'error', message: '金額換算結果無效。' };
  }

  if (remainingMeso <= 0) {
    return {
      status: 'done',
      remainingMeso: 0,
      remainingYi: 0,
      progress: 100,
      days: 0,
      dateLabel: formatTaipeiDate(0),
      dailyIncomeMeso,
      dailyIncomeYi,
      weeklyDailyMeso,
      fundedMeso,
      targetMeso: target.meso,
      extra: fundedMeso > target.meso ? '目前已有與一次性收入合計已超過目標金額。' : '目前已有與一次性收入合計已達目標金額。',
    };
  }

  if (dailyIncomeMeso === 0) {
    return {
      status: 'no-income',
      remainingMeso,
      remainingYi,
      progress,
      days: null,
      dateLabel: '—',
      dailyIncomeMeso,
      dailyIncomeYi,
      weeklyDailyMeso,
      fundedMeso,
      targetMeso: target.meso,
      incomeHint: '每日固定收入與每週固定收入合計為 0，無法估算所需天數與達成日期。請填入大於 0 的收入，或確認一次性收入是否已足夠。',
    };
  }

  const days = ceilDays(remainingMeso, dailyIncomeMeso);
  if (days === null) {
    return { status: 'error', message: '無法計算所需天數（除以 0 或結果無效）。' };
  }

  return {
    status: 'ok',
    remainingMeso,
    remainingYi,
    progress,
    days,
    dateLabel: formatTaipeiDate(days),
    dailyIncomeMeso,
    dailyIncomeYi,
    weeklyDailyMeso,
    fundedMeso,
    targetMeso: target.meso,
  };
}

function fieldsFromGoal(goal: SavedGoal): GoalFields {
  return {
    name: goal.name,
    targetYi: goal.targetYi,
    currentYi: goal.currentYi,
    dailyYi: goal.dailyYi,
    weeklyYi: goal.weeklyYi,
    oneTimeYi: goal.oneTimeYi,
  };
}

function hasCalcNumbers(result: CalcResult): result is CalcDone {
  return result.status === 'ok' || result.status === 'done' || result.status === 'no-income';
}

export default function MesoGoalTool() {
  const [ready, setReady] = useState(false);
  const [fields, setFields] = useState<GoalFields>(EMPTY_FIELDS);
  const [goals, setGoals] = useState<SavedGoal[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [storageHint, setStorageHint] = useState('');

  useEffect(() => {
    setGoals(readGoals());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!writeGoals(goals)) {
      setStorageHint('無法寫入本機儲存（隱私模式或配額不足），目標僅保留在本次畫面。');
    }
  }, [ready, goals]);

  const result = useMemo(() => calcGoal(fields), [fields]);
  const displayName = fields.name.trim() || '未命名目標';
  const hasNumbers = hasCalcNumbers(result);

  const updateField = (key: keyof GoalFields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: key === 'name' ? value.slice(0, MAX_NAME) : value.slice(0, MAX_AMOUNT_TEXT) }));
  };

  const saveGoal = () => {
    const target = parseYiAmount(fields.targetYi, '目標金額');
    if (target.status !== 'ok' || target.meso <= 0) {
      setStorageHint('請先填入有效且大於 0 的目標金額，再保存。');
      return;
    }
    const checks = [
      parseYiAmount(fields.currentYi, '目前已有'),
      parseYiAmount(fields.dailyYi, '每日固定收入'),
      parseYiAmount(fields.weeklyYi, '每週固定收入'),
      parseYiAmount(fields.oneTimeYi, '一次性預計收入'),
    ];
    for (const parsed of checks) {
      if (parsed.status === 'invalid') {
        setStorageHint(parsed.message);
        return;
      }
    }

    const payload: SavedGoal = {
      id: activeId ?? newId(),
      name: fields.name.trim().slice(0, MAX_NAME),
      targetYi: fields.targetYi.trim(),
      currentYi: fields.currentYi.trim(),
      dailyYi: fields.dailyYi.trim(),
      weeklyYi: fields.weeklyYi.trim(),
      oneTimeYi: fields.oneTimeYi.trim(),
      savedAt: taipeiToday(),
    };

    const without = goals.filter((item) => item.id !== payload.id);
    if (!activeId && without.length >= MAX_GOALS) {
      setStorageHint(`最多只能保存 ${MAX_GOALS} 筆目標，請先刪除舊目標。`);
      return;
    }
    setGoals([payload, ...without].slice(0, MAX_GOALS));
    setActiveId(payload.id);
    setStorageHint(`已保存「${payload.name || '未命名目標'}」（最多 ${MAX_GOALS} 筆，儲存於本機 ${STORAGE_KEY}）。`);
  };

  const loadGoal = (goal: SavedGoal) => {
    setFields(fieldsFromGoal(goal));
    setActiveId(goal.id);
    setStorageHint(`已載入「${goal.name.trim() || '未命名目標'}」。`);
  };

  const deleteGoal = (goal: SavedGoal) => {
    setGoals((prev) => prev.filter((item) => item.id !== goal.id));
    if (activeId === goal.id) setActiveId(null);
    setStorageHint(`已刪除「${goal.name.trim() || '未命名目標'}」。`);
  };

  const startNew = () => {
    setFields(EMPTY_FIELDS);
    setActiveId(null);
    setStorageHint('已清空表單，可新增下一筆目標。');
  };

  const progressWidth = hasNumbers ? result.progress : 0;

  return (
    <section
      aria-label="楓幣存款目標計算機"
      className="maple-dashboard maple-ui-panel box-border w-full max-w-full min-w-0 overflow-x-hidden rounded-[18px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface,var(--vp-c-bg,#f7fcfc))] p-3 text-[var(--mm-ink,var(--dash-ink))] sm:p-5"
      style={{ color: 'var(--mm-ink, var(--dash-ink, #16323d))' }}
    >
      <header className="mb-4 min-w-0">
        <h2 className="m-0 flex items-center gap-2 text-lg font-extrabold leading-snug text-[var(--mm-ink,var(--dash-ink))] sm:text-xl">
          <Coins size={20} className="shrink-0 text-[var(--mm-cyan,var(--dash-cyan))]" aria-hidden="true" />
          <span className="min-w-0 break-words">楓幣存款目標計算機</span>
        </h2>
        <p className="mt-1.5 mb-0 text-sm leading-relaxed text-[var(--mm-muted,var(--dash-muted))]">
          以億楓幣純算術估算尚缺金額、進度與達成日期。金額支援小數與千分位；每週收入會除以 7 換成日均。本工具不查詢角色、不呼叫 API。
        </p>
      </header>

      <div className="grid min-w-0 gap-3">
        <section className={cardClass} aria-labelledby="meso-goal-input-title">
          <h3 id="meso-goal-input-title" className="m-0 mb-3 text-sm font-extrabold">1. 輸入目標</h3>
          <div className="grid min-w-0 grid-cols-1 gap-3 min-[376px]:grid-cols-2">
            <label className={`${labelClass} min-[376px]:col-span-2`}>
              目標名稱（選填）
              <input
                className={fieldClass}
                value={fields.name}
                maxLength={MAX_NAME}
                placeholder="例如 換武器、換戒指"
                autoComplete="off"
                onChange={(event) => updateField('name', event.target.value)}
              />
            </label>
            <label className={labelClass}>
              目標金額（億）
              <input
                className={fieldClass}
                inputMode="decimal"
                autoComplete="off"
                placeholder="例如 12.5 或 1,200"
                value={fields.targetYi}
                onChange={(event) => updateField('targetYi', event.target.value)}
              />
            </label>
            <label className={labelClass}>
              目前已有（億）
              <input
                className={fieldClass}
                inputMode="decimal"
                autoComplete="off"
                placeholder="空白視為 0"
                value={fields.currentYi}
                onChange={(event) => updateField('currentYi', event.target.value)}
              />
            </label>
            <label className={labelClass}>
              每日固定收入（億）
              <input
                className={fieldClass}
                inputMode="decimal"
                autoComplete="off"
                placeholder="例如 0.35"
                value={fields.dailyYi}
                onChange={(event) => updateField('dailyYi', event.target.value)}
              />
            </label>
            <label className={labelClass}>
              每週固定收入（億）
              <input
                className={fieldClass}
                inputMode="decimal"
                autoComplete="off"
                placeholder="日均 = 週收入 ÷ 7"
                value={fields.weeklyYi}
                onChange={(event) => updateField('weeklyYi', event.target.value)}
              />
            </label>
            <label className={`${labelClass} min-[376px]:col-span-2`}>
              一次性預計收入（億，如出售裝備）
              <input
                className={fieldClass}
                inputMode="decimal"
                autoComplete="off"
                placeholder="空白視為 0"
                value={fields.oneTimeYi}
                onChange={(event) => updateField('oneTimeYi', event.target.value)}
              />
            </label>
          </div>
          <p className="mt-3 mb-0 text-xs leading-relaxed text-[var(--mm-muted,var(--dash-muted))]">
            可輸入 1.5、1,250.25 或 1.5億。負數、非數字、NaN、Infinity 會被拒絕，不會輸出無效結果。
          </p>
        </section>

        <section className={cardClass} aria-labelledby="meso-goal-result-title" aria-live="polite">
          <h3 id="meso-goal-result-title" className="m-0 mb-3 text-sm font-extrabold">2. 計算結果</h3>
          {hasNumbers ? (
            <div className="grid min-w-0 gap-3">
              <div className="min-w-0">
                <div className="mb-1.5 flex min-w-0 flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--mm-muted,var(--dash-muted))]">
                    {displayName} 完成進度
                  </span>
                  <strong className="tabular-nums text-[var(--mm-cyan,var(--dash-cyan))]">{formatPercent(result.progress)}</strong>
                </div>
                <div
                  className="h-3 w-full min-w-0 overflow-hidden rounded-full bg-[var(--mm-btn-bg,var(--dash-fill))]"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progressWidth)}
                  aria-label="存款目標完成百分比"
                >
                  <div
                    className="h-full max-w-full rounded-full"
                    style={{
                      width: `${clamp(progressWidth, 0, 100)}%`,
                      background: 'var(--dash-bar, var(--mm-cyan-solid))',
                    }}
                  />
                </div>
              </div>

              <div className="grid min-w-0 grid-cols-1 gap-2 min-[376px]:grid-cols-2">
                <div className="min-w-0 rounded-[10px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface-elevated,#fff)] p-3">
                  <div className="text-xs font-bold text-[var(--mm-muted,var(--dash-muted))]">尚缺金額</div>
                  <div className="mt-1 break-all text-lg font-black tabular-nums">{formatYi(result.remainingMeso)}</div>
                  <div className="mt-1 break-all text-xs text-[var(--mm-muted,var(--dash-muted))]">{formatMesoFull(result.remainingMeso)}</div>
                </div>
                <div className="min-w-0 rounded-[10px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface-elevated,#fff)] p-3">
                  <div className="text-xs font-bold text-[var(--mm-muted,var(--dash-muted))]">已籌得（目前 + 一次性）</div>
                  <div className="mt-1 break-all text-lg font-black tabular-nums">{formatYi(result.fundedMeso)}</div>
                  <div className="mt-1 break-all text-xs text-[var(--mm-muted,var(--dash-muted))]">目標 {formatYi(result.targetMeso)}</div>
                </div>
                <div className="min-w-0 rounded-[10px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface-elevated,#fff)] p-3">
                  <div className="text-xs font-bold text-[var(--mm-muted,var(--dash-muted))]">每日合計收入</div>
                  <div className="mt-1 break-all text-lg font-black tabular-nums">{formatYi(result.dailyIncomeMeso)}</div>
                  <div className="mt-1 break-all text-xs text-[var(--mm-muted,var(--dash-muted))]">
                    含週收入日均 {formatYi(result.weeklyDailyMeso)}
                  </div>
                </div>
                <div className="min-w-0 rounded-[10px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface-elevated,#fff)] p-3">
                  <div className="text-xs font-bold text-[var(--mm-muted,var(--dash-muted))]">預估所需天數</div>
                  <div className="mt-1 break-all text-lg font-black tabular-nums">
                    {result.status === 'done'
                      ? '已達成'
                      : result.days === null
                        ? '—'
                        : `約 ${result.days.toLocaleString('zh-TW')} 天`}
                  </div>
                  <div className="mt-1 break-all text-xs text-[var(--mm-muted,var(--dash-muted))]">尚缺 ÷ 每日合計，無條件進位</div>
                </div>
                <div className="min-w-0 rounded-[10px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface-elevated,#fff)] p-3 min-[376px]:col-span-2">
                  <div className="text-xs font-bold text-[var(--mm-muted,var(--dash-muted))]">預計達成日期（台灣時間 Asia/Taipei）</div>
                  <div className="mt-1 break-words text-lg font-black text-[var(--mm-cyan,var(--dash-cyan))]">{result.dateLabel}</div>
                  <div className="mt-1 text-xs text-[var(--mm-muted,var(--dash-muted))]">達成日 = 台灣當日 + 所需天數</div>
                </div>
              </div>

              {result.extra && (
                <p className="m-0 rounded-[10px] border border-[var(--mm-ok-line)] bg-[var(--mm-ok-bg)] px-3 py-2 text-sm leading-relaxed text-[var(--mm-ok)]">
                  {result.extra}
                </p>
              )}
              {result.incomeHint && (
                <p role="alert" className="m-0 rounded-[10px] border border-[var(--mm-warn-line)] bg-[var(--mm-warn-bg)] px-3 py-2 text-sm leading-relaxed text-[var(--mm-warn)]">
                  {result.incomeHint}
                </p>
              )}
            </div>
          ) : (
            <p
              className={`m-0 text-sm leading-relaxed ${
                result.status === 'error'
                  ? 'text-[var(--mm-danger,#b4233b)]'
                  : 'text-[var(--mm-muted,var(--dash-muted))]'
              }`}
              role={result.status === 'error' ? 'alert' : undefined}
            >
              {result.message}
            </p>
          )}
        </section>

        <section className={cardClass} aria-labelledby="meso-goal-save-title">
          <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
            <h3 id="meso-goal-save-title" className="m-0 text-sm font-extrabold">3. 本機目標（最多 {MAX_GOALS} 筆）</h3>
            <span className="text-xs text-[var(--mm-muted,var(--dash-muted))]">儲存於 {STORAGE_KEY}</span>
          </div>
          <div className="flex min-w-0 flex-wrap gap-2">
            <button type="button" className={`${btnPrimaryClass} min-w-0 flex-1 sm:flex-none`} onClick={saveGoal}>
              <Save size={16} aria-hidden="true" />
              {activeId ? '更新目前目標' : '保存目前目標'}
            </button>
            <button type="button" className={`${btnClass} min-w-0 flex-1 sm:flex-none`} onClick={startNew}>
              <Plus size={16} aria-hidden="true" />
              新增空白目標
            </button>
          </div>
          {storageHint && (
            <p className="mt-2 mb-0 text-xs leading-relaxed text-[var(--mm-muted,var(--dash-muted))]">{storageHint}</p>
          )}
          {goals.length === 0 ? (
            <p className="mt-3 mb-0 text-xs text-[var(--mm-muted,var(--dash-muted))]">尚無已保存目標。</p>
          ) : (
            <ul className="mt-3 mb-0 grid list-none gap-2 p-0">
              {goals.map((goal) => (
                <li
                  key={goal.id}
                  className="flex min-w-0 flex-col gap-2 rounded-[10px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface-elevated,#fff)] px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{goal.name.trim() || '未命名目標'}</div>
                    <div className="break-all text-xs text-[var(--mm-muted,var(--dash-muted))]">
                      目標 {goal.targetYi || '—'} 億
                      {goal.currentYi ? ` · 已有 ${goal.currentYi} 億` : ''}
                      {goal.savedAt ? ` · ${goal.savedAt}` : ''}
                    </div>
                  </div>
                  <div className="flex min-w-0 shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      className={`${btnClass} min-w-0 flex-1 sm:flex-none`}
                      onClick={() => loadGoal(goal)}
                    >
                      <FolderOpen size={16} aria-hidden="true" />
                      載入
                    </button>
                    <button
                      type="button"
                      className={`${btnClass} min-w-0 flex-1 sm:flex-none`}
                      aria-label={`刪除 ${goal.name.trim() || '未命名目標'}`}
                      onClick={() => deleteGoal(goal)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                      刪除
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}

export { MesoGoalTool };
