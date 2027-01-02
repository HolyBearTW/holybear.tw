import MapleTabs from './MapleTabs';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Plus, RotateCcw, Trash2 } from 'lucide-react';
import './modals.css';
import './dashboard.css';

const STORAGE_KEY = 'maple:exp-goal';
const TAIPEI_TZ = 'Asia/Taipei';
const MAX_LOGS = 90;
const MAX_DAILY_ITEMS = 12;

type Mode = 'percent' | 'numeric';

interface DailyItem {
  id: string;
  name: string;
  value: string;
}

interface ProgressLog {
  id: string;
  date: string;
  mode: Mode;
  current: string;
  daily: string;
  note: string;
}

interface SavedState {
  mode: Mode;
  currentPercent: string;
  targetPercent: string;
  dailyPercent: string;
  totalExp: string;
  currentExp: string;
  dailyItems: DailyItem[];
  logs: ProgressLog[];
}

const DEFAULT_ITEMS: DailyItem[] = [
  { id: 'grind', name: '練等', value: '' },
  { id: 'daily', name: '每日任務', value: '' },
  { id: 'event', name: '活動', value: '' },
];

const DEFAULT_STATE: SavedState = {
  mode: 'percent',
  currentPercent: '',
  targetPercent: '100',
  dailyPercent: '',
  totalExp: '',
  currentExp: '',
  dailyItems: DEFAULT_ITEMS,
  logs: [],
};

const taipeiYmd = new Intl.DateTimeFormat('sv-SE', { timeZone: TAIPEI_TZ });
const taipeiDisplay = new Intl.DateTimeFormat('zh-TW', {
  timeZone: TAIPEI_TZ,
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
});

const inputClass =
  'mt-1 block w-full min-w-0 rounded-[10px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-input-bg,var(--vp-c-bg,#fff))] px-3 py-2 text-base text-[var(--mm-ink,var(--dash-ink))] outline-none focus:border-[var(--mm-cyan,var(--dash-cyan))]';
const labelClass = 'block min-w-0 text-xs font-semibold text-[var(--mm-muted,var(--dash-muted))]';
const cardClass =
  'min-w-0 rounded-[12px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface-elevated,var(--dash-fill))] p-3';

function taipeiToday(): string {
  return taipeiYmd.format(new Date());
}

function addTaipeiDays(days: number): Date {
  const [year, month, day] = taipeiToday().split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days, 4, 0, 0));
}

function formatTaipeiDate(daysFromToday: number): string {
  return taipeiDisplay.format(addTaipeiDays(daysFromToday));
}

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isBlank(raw: string): boolean {
  return raw.trim() === '';
}

function parseFinite(raw: string): { ok: true; value: number } | { ok: false; reason: string } {
  const trimmed = raw.trim().replaceAll(',', '');
  if (trimmed === '') return { ok: false, reason: '尚未填寫' };
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmed)) {
    return { ok: false, reason: '不是有效數字' };
  }
  const value = Number(trimmed);
  if (Number.isNaN(value)) return { ok: false, reason: '不是有效數字（NaN）' };
  if (!Number.isFinite(value)) return { ok: false, reason: '數值超出可計算範圍（Infinity）' };
  return { ok: true, value };
}

function ceilDays(remaining: number, daily: number): number | null {
  if (!(daily > 0) || !Number.isFinite(remaining) || !Number.isFinite(daily)) return null;
  const raw = remaining / daily;
  if (!Number.isFinite(raw) || raw < 0) return null;
  return Math.ceil(raw - 1e-10);
}

function formatNumber(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('zh-TW', { maximumFractionDigits: digits });
}

function sanitizeItems(raw: unknown): DailyItem[] {
  if (!Array.isArray(raw)) return DEFAULT_ITEMS.map(item => ({ ...item }));
  const items = raw.flatMap((entry, index) => {
    if (!entry || typeof entry !== 'object') return [];
    const row = entry as Partial<DailyItem>;
    const name = typeof row.name === 'string' ? row.name.slice(0, 24) : `項目 ${index + 1}`;
    const value = typeof row.value === 'string' ? row.value.slice(0, 32) : '';
    const id = typeof row.id === 'string' && row.id ? row.id : newId();
    return [{ id, name, value }];
  }).slice(0, MAX_DAILY_ITEMS);
  return items.length > 0 ? items : DEFAULT_ITEMS.map(item => ({ ...item }));
}

function sanitizeLogs(raw: unknown): ProgressLog[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap(entry => {
    if (!entry || typeof entry !== 'object') return [];
    const row = entry as Partial<ProgressLog>;
    if (typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) return [];
    const mode: Mode = row.mode === 'numeric' ? 'numeric' : 'percent';
    return [{
      id: typeof row.id === 'string' && row.id ? row.id : newId(),
      date: row.date,
      mode,
      current: typeof row.current === 'string' ? row.current.slice(0, 32) : '',
      daily: typeof row.daily === 'string' ? row.daily.slice(0, 32) : '',
      note: typeof row.note === 'string' ? row.note.slice(0, 80) : '',
    }];
  }).slice(0, MAX_LOGS);
}

function readSaved(): SavedState {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_STATE, dailyItems: DEFAULT_ITEMS.map(item => ({ ...item })) };
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_STATE, dailyItems: DEFAULT_ITEMS.map(item => ({ ...item })) };
    }
    const data = parsed as Partial<SavedState>;
    return {
      mode: data.mode === 'numeric' ? 'numeric' : 'percent',
      currentPercent: typeof data.currentPercent === 'string' ? data.currentPercent : '',
      targetPercent: typeof data.targetPercent === 'string' && data.targetPercent !== '' ? data.targetPercent : '100',
      dailyPercent: typeof data.dailyPercent === 'string' ? data.dailyPercent : '',
      totalExp: typeof data.totalExp === 'string' ? data.totalExp : '',
      currentExp: typeof data.currentExp === 'string' ? data.currentExp : '',
      dailyItems: sanitizeItems(data.dailyItems),
      logs: sanitizeLogs(data.logs),
    };
  } catch {
    return { ...DEFAULT_STATE, dailyItems: DEFAULT_ITEMS.map(item => ({ ...item })) };
  }
}

function writeSaved(state: SavedState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* 隱私模式或配額不足時略過 */
  }
}

function clearSaved(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

interface CalcOk {
  status: 'ok' | 'done';
  remainingLabel: string;
  remainingValue: string;
  currentLabel?: string;
  days: number;
  dateLabel: string;
  extra?: string;
}

interface CalcWait {
  status: 'idle' | 'error';
  message: string;
}

type CalcResult = CalcOk | CalcWait;

function calcPercent(currentRaw: string, targetRaw: string, dailyRaw: string): CalcResult {
  if (isBlank(currentRaw) && isBlank(dailyRaw) && (isBlank(targetRaw) || targetRaw.trim() === '100')) {
    return { status: 'idle', message: '請填入目前經驗 % 與每日平均取得 %。' };
  }
  const current = parseFinite(currentRaw);
  const target = parseFinite(isBlank(targetRaw) ? '100' : targetRaw);
  const daily = parseFinite(dailyRaw);
  if (!current.ok) return { status: currentRaw.trim() === '' ? 'idle' : 'error', message: `目前經驗 %：${current.reason}` };
  if (!target.ok) return { status: 'error', message: `目標 %：${target.reason}` };
  if (!daily.ok) return { status: dailyRaw.trim() === '' ? 'idle' : 'error', message: `每日平均取得 %：${daily.reason}` };
  if (current.value < 0 || target.value < 0 || daily.value < 0) {
    return { status: 'error', message: '百分比不可為負數。' };
  }
  if (current.value > 99.999) {
    return { status: 'error', message: '目前經驗 % 請填 0～99.999（已滿請改填下一級的 0）。' };
  }
  if (target.value <= 0) {
    return { status: 'error', message: '目標 % 必須大於 0。預設 100% 代表升 1 級。' };
  }
  const remaining = target.value - current.value;
  if (remaining <= 0) {
    return {
      status: 'done',
      remainingLabel: '剩餘 %',
      remainingValue: '0%',
      days: 0,
      dateLabel: formatTaipeiDate(0),
      extra: '目前進度已達或超過目標。',
    };
  }
  if (daily.value === 0) {
    return { status: 'error', message: '每日平均取得 % 為 0，無法估算天數與達成日期。請填入大於 0 的每日進度。' };
  }
  const days = ceilDays(remaining, daily.value);
  if (days === null) {
    return { status: 'error', message: '無法計算所需天數（除以 0 或結果無效）。' };
  }
  return {
    status: 'ok',
    remainingLabel: '剩餘 %',
    remainingValue: `${formatNumber(remaining)}%`,
    days,
    dateLabel: formatTaipeiDate(days),
    extra: target.value > 100
      ? '目標超過 100% 時，是以「目前這一條經驗條」的百分比累加估算。各等級實際經驗不同，跨級請改用數值模式並依遊戲內顯示填入。'
      : undefined,
  };
}

function calcNumeric(totalRaw: string, currentRaw: string, items: DailyItem[]): CalcResult {
  const filledItems = items.filter(item => !isBlank(item.value));
  if (isBlank(totalRaw) && isBlank(currentRaw) && filledItems.length === 0) {
    return { status: 'idle', message: '請依遊戲內顯示填入升級所需總經驗、目前累積經驗與每日取得經驗。' };
  }
  const total = parseFinite(totalRaw);
  const current = parseFinite(currentRaw);
  if (!total.ok) return { status: totalRaw.trim() === '' ? 'idle' : 'error', message: `升級所需總經驗：${total.reason}` };
  if (!current.ok) return { status: currentRaw.trim() === '' ? 'idle' : 'error', message: `目前累積經驗：${current.reason}` };
  if (total.value < 0 || current.value < 0) {
    return { status: 'error', message: '經驗值不可為負數。' };
  }
  if (total.value === 0) {
    return { status: 'error', message: '升級所需總經驗為 0，無法計算目前 %（除以 0）。請依遊戲內顯示填入。' };
  }
  if (current.value > total.value) {
    return { status: 'error', message: '目前累積經驗不可大於升級所需總經驗。' };
  }

  let dailySum = 0;
  for (const item of items) {
    if (isBlank(item.value)) continue;
    const parsed = parseFinite(item.value);
    if (!parsed.ok) return { status: 'error', message: `${item.name || '每日項目'}：${parsed.reason}` };
    if (parsed.value < 0) return { status: 'error', message: `${item.name || '每日項目'} 不可為負數。` };
    dailySum += parsed.value;
    if (!Number.isFinite(dailySum)) {
      return { status: 'error', message: '每日取得經驗加總超出可計算範圍（Infinity）。' };
    }
  }

  const percent = (current.value / total.value) * 100;
  if (!Number.isFinite(percent)) {
    return { status: 'error', message: '目前 % 計算結果無效。' };
  }
  const remaining = total.value - current.value;
  if (remaining <= 0) {
    return {
      status: 'done',
      remainingLabel: '尚缺經驗',
      remainingValue: '0',
      currentLabel: `目前 ${formatNumber(percent)}%`,
      days: 0,
      dateLabel: formatTaipeiDate(0),
      extra: '目前累積經驗已達升級所需總經驗。',
    };
  }
  if (filledItems.length === 0) {
    return { status: 'idle', message: `目前 ${formatNumber(percent)}%，尚缺 ${formatNumber(remaining, 0)} 經驗。請再填每日取得經驗以估算天數。` };
  }
  if (dailySum === 0) {
    return { status: 'error', message: '每日固定取得經驗合計為 0，無法估算天數與達成日期。請填入大於 0 的每日取得量。' };
  }
  const days = ceilDays(remaining, dailySum);
  if (days === null) {
    return { status: 'error', message: '無法計算所需天數（除以 0 或結果無效）。' };
  }
  return {
    status: 'ok',
    remainingLabel: '尚缺經驗',
    remainingValue: formatNumber(remaining, 0),
    currentLabel: `目前 ${formatNumber(percent)}%`,
    days,
    dateLabel: formatTaipeiDate(days),
    extra: `每日合計 ${formatNumber(dailySum, 0)} 經驗。`,
  };
}

export default function ExpGoalTool() {
  const resetDialog = useRef<HTMLDialogElement>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>('percent');
  const [currentPercent, setCurrentPercent] = useState('');
  const [targetPercent, setTargetPercent] = useState('100');
  const [dailyPercent, setDailyPercent] = useState('');
  const [totalExp, setTotalExp] = useState('');
  const [currentExp, setCurrentExp] = useState('');
  const [dailyItems, setDailyItems] = useState<DailyItem[]>(() => DEFAULT_ITEMS.map(item => ({ ...item })));
  const [logs, setLogs] = useState<ProgressLog[]>([]);
  const [note, setNote] = useState('');
  const [storageHint, setStorageHint] = useState('');

  useEffect(() => {
    const saved = readSaved();
    setMode(saved.mode);
    setCurrentPercent(saved.currentPercent);
    setTargetPercent(saved.targetPercent);
    setDailyPercent(saved.dailyPercent);
    setTotalExp(saved.totalExp);
    setCurrentExp(saved.currentExp);
    setDailyItems(saved.dailyItems);
    setLogs(saved.logs);
    setReady(true);
  }, []);

  const snapshot: SavedState = useMemo(() => ({
    mode, currentPercent, targetPercent, dailyPercent, totalExp, currentExp, dailyItems, logs,
  }), [mode, currentPercent, targetPercent, dailyPercent, totalExp, currentExp, dailyItems, logs]);

  useEffect(() => {
    if (!ready) return;
    writeSaved(snapshot);
  }, [ready, snapshot]);

  const result = mode === 'percent'
    ? calcPercent(currentPercent, targetPercent, dailyPercent)
    : calcNumeric(totalExp, currentExp, dailyItems);

  const dailyNumericTotal = dailyItems.reduce((sum, item) => {
    if (isBlank(item.value)) return sum;
    const parsed = parseFinite(item.value);
    return parsed.ok && parsed.value >= 0 ? sum + parsed.value : sum;
  }, 0);

  function recordToday() {
    const date = taipeiToday();
    const current = mode === 'percent' ? currentPercent.trim() : currentExp.trim();
    const daily = mode === 'percent' ? dailyPercent.trim() : String(dailyNumericTotal || '');
    if (!current) {
      setStorageHint(mode === 'percent' ? '請先填目前經驗 % 再記錄。' : '請先填目前累積經驗再記錄。');
      return;
    }
    const parsed = parseFinite(current);
    if (!parsed.ok || parsed.value < 0) {
      setStorageHint('目前進度不是有效的非負數字，無法記錄。');
      return;
    }
    const entry: ProgressLog = {
      id: newId(),
      date,
      mode,
      current,
      daily,
      note: note.trim().slice(0, 80),
    };
    setLogs(prev => [entry, ...prev.filter(item => !(item.date === date && item.mode === mode))].slice(0, MAX_LOGS));
    setNote('');
    setStorageHint(`已記錄 ${date}（台灣時間）的進度。`);
  }

  function closeResetDialog() {
    const dialog = resetDialog.current!;
    if (dialog.close) dialog.close();
    else dialog.open = false;
  }

  function resetAll() {
    closeResetDialog();
    clearSaved();
    setMode('percent');
    setCurrentPercent('');
    setTargetPercent('100');
    setDailyPercent('');
    setTotalExp('');
    setCurrentExp('');
    setDailyItems(DEFAULT_ITEMS.map(item => ({ ...item })));
    setLogs([]);
    setNote('');
    setStorageHint('已重置本機紀錄。');
  }

  function updateItem(id: string, patch: Partial<DailyItem>) {
    setDailyItems(prev => prev.map(item => item.id === id ? { ...item, ...patch } : item));
  }

  return (
    <section
      aria-label="每日經驗目標與升級日期計算機"
      className="maple-dashboard mx-auto w-full min-w-0 max-w-full overflow-x-hidden text-[var(--mm-ink,var(--dash-ink))]"
    >
      <header className="mb-3 min-w-0">
        <h2 className="m-0 flex items-center gap-2 text-base font-bold">
          <CalendarDays size={18} className="shrink-0 text-[var(--mm-cyan,var(--dash-cyan))]" aria-hidden="true" />
          <span className="min-w-0 break-words">每日經驗目標與升級日期計算機</span>
        </h2>
        <p className="mt-2 rounded-[10px] border border-[var(--mm-warn-line,#8a4b0052)] bg-[var(--mm-warn-bg,#fef6e4)] px-3 py-2 text-xs leading-relaxed text-[var(--mm-warn,#8a4b00)]">
          不含未核實之各等級經驗表，請依遊戲內顯示填入。本工具只依你輸入的百分比或經驗值估算，不會查表或猜測各級所需經驗。
        </p>
      </header>

      <MapleTabs label="計算模式" value={mode} onChange={setMode}
        tabs={[{key: 'percent', label: '百分比模式'}, {key: 'numeric', label: '數值模式'}]} />

      {mode === 'percent' ? (
        <div className={`${cardClass} space-y-3`}>
          <p className="m-0 text-xs leading-relaxed text-[var(--mm-muted,var(--dash-muted))]">
            無須查經驗表。目標預設 100% 代表升 1 級；也可改成 50% 等中途目標。
          </p>
          <div className="grid grid-cols-1 gap-3 min-[376px]:grid-cols-2">
            <label className={labelClass}>
              目前經驗 %（0～99.999）
              <input className={inputClass} inputMode="decimal" autoComplete="off" value={currentPercent}
                onChange={event => setCurrentPercent(event.target.value)} placeholder="例如 37.5" />
            </label>
            <label className={labelClass}>
              目標 %（預設 100%，升 1 級）
              <input className={inputClass} inputMode="decimal" autoComplete="off" value={targetPercent}
                onChange={event => setTargetPercent(event.target.value)} placeholder="100" />
            </label>
            <label className={`${labelClass} min-[376px]:col-span-2`}>
              每日平均取得 %
              <input className={inputClass} inputMode="decimal" autoComplete="off" value={dailyPercent}
                onChange={event => setDailyPercent(event.target.value)} placeholder="例如 2.5" />
            </label>
          </div>
        </div>
      ) : (
        <div className={`${cardClass} space-y-3`}>
          <p className="m-0 text-xs leading-relaxed text-[var(--mm-muted,var(--dash-muted))]">
            請打開遊戲角色視窗，把升級所需總經驗與目前累積經驗原樣填入。
          </p>
          <div className="grid grid-cols-1 gap-3 min-[376px]:grid-cols-2">
            <label className={labelClass}>
              升級所需總經驗
              <input className={inputClass} inputMode="decimal" autoComplete="off" value={totalExp}
                onChange={event => setTotalExp(event.target.value)} placeholder="依遊戲內顯示填入" />
            </label>
            <label className={labelClass}>
              目前累積經驗
              <input className={inputClass} inputMode="decimal" autoComplete="off" value={currentExp}
                onChange={event => setCurrentExp(event.target.value)} placeholder="依遊戲內顯示填入" />
            </label>
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm">每日固定取得經驗（可分項）</strong>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-btn-bg,var(--dash-fill))] px-2 py-1 text-xs font-semibold"
                onClick={() => {
                  if (dailyItems.length >= MAX_DAILY_ITEMS) return;
                  setDailyItems(prev => [...prev, { id: newId(), name: `項目 ${prev.length + 1}`, value: '' }]);
                }}
              >
                <Plus size={14} aria-hidden="true" />新增項目
              </button>
            </div>
            {dailyItems.map(item => (
              <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] items-end gap-2">
                <label className={labelClass}>
                  名稱
                  <input className={inputClass} value={item.name} maxLength={24}
                    onChange={event => updateItem(item.id, { name: event.target.value })} />
                </label>
                <label className={labelClass}>
                  每日經驗
                  <input className={inputClass} inputMode="decimal" autoComplete="off" value={item.value}
                    onChange={event => updateItem(item.id, { value: event.target.value })} placeholder="0" />
                </label>
                <button
                  type="button"
                  aria-label={`刪除 ${item.name || '項目'}`}
                  className="mb-0.5 rounded-[10px] border border-[var(--mm-line,var(--dash-line))] p-2 text-[var(--mm-muted,var(--dash-muted))]"
                  onClick={() => setDailyItems(prev => prev.length <= 1 ? prev : prev.filter(row => row.id !== item.id))}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className={`${cardClass} mt-3`} aria-live="polite">
        {result.status === 'ok' || result.status === 'done' ? (
          <dl className="m-0 grid grid-cols-1 gap-2 min-[376px]:grid-cols-2">
            {result.currentLabel && (
              <div className="min-w-0">
                <dt className="text-xs text-[var(--mm-muted,var(--dash-muted))]">目前進度</dt>
                <dd className="m-0 break-words text-lg font-bold text-[var(--mm-cyan,var(--dash-cyan))]">{result.currentLabel}</dd>
              </div>
            )}
            <div className="min-w-0">
              <dt className="text-xs text-[var(--mm-muted,var(--dash-muted))]">{result.remainingLabel}</dt>
              <dd className="m-0 break-words text-lg font-bold">{result.remainingValue}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-[var(--mm-muted,var(--dash-muted))]">預估所需天數</dt>
              <dd className="m-0 break-words text-lg font-bold">
                {result.status === 'done' ? '已達成' : `約 ${result.days} 天`}
              </dd>
            </div>
            <div className="min-w-0 min-[376px]:col-span-2">
              <dt className="text-xs text-[var(--mm-muted,var(--dash-muted))]">預計達成日期（台灣時間 Asia/Taipei）</dt>
              <dd className="m-0 break-words text-lg font-bold text-[var(--mm-cyan,var(--dash-cyan))]">{result.dateLabel}</dd>
            </div>
            {result.extra && (
              <p className="m-0 text-xs leading-relaxed text-[var(--mm-muted,var(--dash-muted))] min-[376px]:col-span-2">{result.extra}</p>
            )}
            <p className="m-0 text-xs leading-relaxed text-[var(--mm-muted,var(--dash-muted))] min-[376px]:col-span-2">
              天數以無條件進位計算；達成日 = 台灣當日 + 所需天數。若今日經驗尚未取得，請先把當日進度算進每日取得量。
            </p>
          </dl>
        ) : (
          <p className={`m-0 text-sm leading-relaxed ${result.status === 'error' ? 'text-[var(--mm-danger,#b4233b)]' : 'text-[var(--mm-muted,var(--dash-muted))]'}`}>
            {result.status === 'error' || result.status === 'idle' ? result.message : ''}
          </p>
        )}
      </div>

      <div className={`${cardClass} mt-3 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-sm">記錄每日進度</strong>
          <span className="text-xs text-[var(--mm-muted,var(--dash-muted))]">儲存於本機 maple:exp-goal</span>
        </div>
        <label className={labelClass}>
          備註（選填）
          <input className={inputClass} value={note} maxLength={80} onChange={event => setNote(event.target.value)}
            placeholder="例如：今天有加倍" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-[10px] bg-[var(--mm-cyan-solid,var(--dash-accent-btn))] px-3 py-2 text-sm font-bold text-[var(--mm-cyan-on,#fff)]"
            onClick={recordToday}
          >
            記錄今日進度
          </button>
          <button
            type="button" data-no-glass aria-haspopup="dialog"
            className="maple-ui-btn-danger inline-flex items-center gap-1.5 px-3 py-2 text-sm font-bold"
            onClick={() => {
              const dialog = resetDialog.current!;
              if (dialog.showModal) dialog.showModal();
              else dialog.open = true;
            }}
          >
            <RotateCcw size={14} aria-hidden="true" />重置
          </button>
          <dialog
            ref={resetDialog}
            aria-labelledby="maple-exp-reset-title"
            aria-describedby="maple-exp-reset-message"
            className="m-auto w-[calc(100%_-_2rem)] max-w-sm rounded-[18px] border border-[var(--mm-line-strong)] bg-[var(--mm-surface-elevated)] p-0 text-[var(--mm-ink)] shadow-xl backdrop:bg-[var(--mm-backdrop)]"
            onClick={event => { if (event.target === event.currentTarget) closeResetDialog(); }}
            onKeyDown={event => {
              event.stopPropagation();
              if (event.key === 'Escape') {
                event.preventDefault();
                closeResetDialog();
              }
            }}
            onCancel={event => event.stopPropagation()}
            onClose={event => event.stopPropagation()}
          >
            <div className="p-5">
              <h3 id="maple-exp-reset-title" className="m-0 text-base font-bold">重置經驗目標與每日紀錄？</h3>
              <p id="maple-exp-reset-message" className="mt-2 text-sm">此動作無法復原。</p>
              <div className="mt-5 flex justify-end gap-2 text-sm font-bold">
                <button type="button" data-no-glass className="maple-ui-btn px-4 py-2" onClick={closeResetDialog}>取消</button>
                <button type="button" data-no-glass className="maple-ui-btn-danger px-4 py-2" onClick={resetAll}>確認重置</button>
              </div>
            </div>
          </dialog>
        </div>
        {storageHint && <p className="m-0 text-xs text-[var(--mm-muted,var(--dash-muted))]">{storageHint}</p>}
        {logs.length === 0 ? (
          <p className="m-0 text-xs text-[var(--mm-muted,var(--dash-muted))]">尚無每日紀錄。</p>
        ) : (
          <ul className="m-0 max-h-48 list-none space-y-2 overflow-y-auto p-0">
            {logs.map(log => (
              <li key={log.id} className="flex min-w-0 items-start justify-between gap-2 rounded-[10px] bg-[var(--mm-surface-sub,var(--dash-fill))] px-3 py-2 text-xs">
                <div className="min-w-0 break-words">
                  <strong>{log.date}</strong>
                  <span className="text-[var(--mm-muted,var(--dash-muted))]"> · {log.mode === 'percent' ? '百分比' : '數值'}</span>
                  <div>目前 {log.current || '—'}{log.daily ? ` · 每日 ${log.daily}` : ''}</div>
                  {log.note && <div className="text-[var(--mm-muted,var(--dash-muted))]">{log.note}</div>}
                </div>
                <button
                  type="button"
                  data-no-glass=""
                  aria-label={`刪除 ${log.date} 紀錄`}
                  className="shrink-0 rounded-lg p-1 text-[var(--mm-muted,var(--dash-muted))] hover:text-[var(--mm-danger)] focus-visible:text-[var(--mm-danger)]"
                  onClick={() => setLogs(prev => prev.filter(item => item.id !== log.id))}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
