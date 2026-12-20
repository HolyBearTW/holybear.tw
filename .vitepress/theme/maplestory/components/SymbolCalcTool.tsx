import React, { useEffect, useMemo, useState } from 'react';
import { FolderOpen, Gem, Plus, Save, Trash2 } from 'lucide-react';
import './modals.css';
import './dashboard.css';

// 升級顆數公式與 MapleSymbols.tsx 相同、已交叉核實：
// - 祕法符文 Lv.1→20：每級升級顆數 = level^2 + 11（滿級合計 2,679 顆）
// - 真實／豪華真實符文 Lv.1→11：每級升級顆數 = 9 * level^2 + 20 * level（滿級合計 4,565 顆）
// 台服官方未公布逐級楓幣表，本工具僅計算已核實之顆數與天數，不推測楓幣金額。

const STORAGE_KEY = 'maple:symbol-calc';
const TAIPEI_TZ = 'Asia/Taipei';
const MAX_SAVED = 14;
const MAX_NAME = 24;
const MAX_COUNT_TEXT = 12;
const MAX_COUNT = 1_000_000;
const MESO_NOTE = '台服官方未公布逐級楓幣表，本工具僅計算已核實之顆數與天數，不推測楓幣金額。';

type SymbolKind = 'arcane' | 'sacred' | 'grand';
type TableKind = 'arcane' | 'sacred';

interface CalcFields {
  name: string;
  kind: SymbolKind;
  startLevel: string;
  targetLevel: string;
  owned: string;
  daily: string;
  weekly: string;
}

interface SavedSymbol extends CalcFields {
  id: string;
  savedAt: string;
}

type ParsedCount =
  | { status: 'empty' }
  | { status: 'invalid'; message: string }
  | { status: 'ok'; value: number };

type CalcIdle = { status: 'idle'; message: string };
type CalcError = { status: 'error'; message: string };
type CalcDone = {
  status: 'ok' | 'done' | 'no-income';
  kind: SymbolKind;
  startLevel: number;
  targetLevel: number;
  owned: number;
  nextCost: number;
  remainingNext: number;
  remainingTarget: number;
  totalNeeded: number;
  progress: number;
  dailyRate: number;
  weeklyDaily: number;
  days: number | null;
  dateLabel: string;
  extra?: string;
  incomeHint?: string;
};
type CalcResult = CalcIdle | CalcError | CalcDone;

const KIND_OPTIONS: Array<{ key: SymbolKind; label: string }> = [
  { key: 'arcane', label: '祕法' },
  { key: 'sacred', label: '真實' },
  { key: 'grand', label: '豪華真實' },
];

const EMPTY_FIELDS: CalcFields = {
  name: '',
  kind: 'arcane',
  startLevel: '1',
  targetLevel: '20',
  owned: '',
  daily: '',
  weekly: '',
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

let symbolSeq = 0;

function newId(): string {
  symbolSeq += 1;
  return `symbol-calc-${Date.now().toString(36)}-${symbolSeq}`;
}

function isFiniteNumber(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value);
}

function clamp(value: number, min: number, max: number): number {
  if (!isFiniteNumber(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function isArcane(kind: SymbolKind): boolean {
  return kind === 'arcane';
}

function maxLevelOf(kind: SymbolKind): number {
  return isArcane(kind) ? 20 : 11;
}

function startMaxOf(kind: SymbolKind): number {
  return maxLevelOf(kind) - 1;
}

function kindLabel(kind: SymbolKind): string {
  if (kind === 'arcane') return '祕法';
  if (kind === 'sacred') return '真實';
  return '豪華真實';
}

/** 與 MapleSymbols.tsx 相同：祕法 level^2+11；真實／豪華真實 9*level^2+20*level */
function upgradeCost(kind: SymbolKind, level: number): number {
  if (!Number.isInteger(level) || level < 1) return 0;
  return isArcane(kind) ? level * level + 11 : 9 * level * level + 20 * level;
}

function totalCostFromTo(kind: SymbolKind, fromLevel: number, toLevel: number): number {
  if (!Number.isInteger(fromLevel) || !Number.isInteger(toLevel) || toLevel <= fromLevel) return 0;
  let total = 0;
  for (let lv = fromLevel; lv < toLevel; lv += 1) {
    total += upgradeCost(kind, lv);
  }
  return total;
}

function levelRows(kind: TableKind): Array<{ level: number; cost: number; cumulative: number }> {
  const max = kind === 'arcane' ? 20 : 11;
  const rows: Array<{ level: number; cost: number; cumulative: number }> = [];
  let cumulative = 0;
  for (let level = 1; level < max; level += 1) {
    const cost = upgradeCost(kind, level);
    cumulative += cost;
    rows.push({ level, cost, cumulative });
  }
  return rows;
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

function formatCount(value: number): string {
  if (!isFiniteNumber(value)) return '—';
  return Math.round(value).toLocaleString('zh-TW');
}

function formatRate(value: number): string {
  if (!isFiniteNumber(value)) return '—';
  return value.toLocaleString('zh-TW', { maximumFractionDigits: 4, minimumFractionDigits: 0 });
}

function formatPercent(value: number): string {
  if (!isFiniteNumber(value)) return '—';
  return `${clamp(value, 0, 100).toLocaleString('zh-TW', { maximumFractionDigits: 2, minimumFractionDigits: 0 })}%`;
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

function parseNonNegativeInt(raw: string, label: string, allowEmpty: boolean): ParsedCount {
  const text = raw.trim().replace(/,/g, '').replace(/\s/g, '');
  if (!text) return allowEmpty ? { status: 'empty' } : { status: 'invalid', message: `請填入${label}。` };
  if (text.startsWith('-')) return { status: 'invalid', message: `${label}不可為負數。` };
  if (!/^\d+$/.test(text)) {
    const asNumber = Number(text);
    if (Number.isNaN(asNumber)) return { status: 'invalid', message: `${label}不是有效數字（NaN）。` };
    if (!Number.isFinite(asNumber)) return { status: 'invalid', message: `${label}超出可計算範圍（Infinity）。` };
    return { status: 'invalid', message: `${label}請輸入 0 以上的整數。` };
  }
  const value = Number(text);
  if (!isFiniteNumber(value)) return { status: 'invalid', message: `${label}超出可計算範圍（Infinity）。` };
  if (value < 0) return { status: 'invalid', message: `${label}不可為負數。` };
  if (value > MAX_COUNT) return { status: 'invalid', message: `${label}超出可計算範圍。` };
  return { status: 'ok', value };
}

function parseLevel(raw: string, label: string, min: number, max: number): ParsedCount {
  const parsed = parseNonNegativeInt(raw, label, false);
  if (parsed.status !== 'ok') {
    if (parsed.status === 'empty') return { status: 'invalid', message: `請填入${label}。` };
    return parsed;
  }
  if (parsed.value < min || parsed.value > max) {
    return { status: 'invalid', message: `${label}須為 ${min}–${max} 的整數。` };
  }
  return parsed;
}

function optionalCount(parsed: ParsedCount, label: string): { ok: true; value: number } | { ok: false; message: string } {
  if (parsed.status === 'empty') return { ok: true, value: 0 };
  if (parsed.status === 'invalid') return { ok: false, message: parsed.message };
  if (parsed.value < 0 || !isFiniteNumber(parsed.value)) {
    return { ok: false, message: `${label}不可為負數或無效數字。` };
  }
  return { ok: true, value: parsed.value };
}

function sanitizeText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function sanitizeKind(value: unknown): SymbolKind {
  return value === 'sacred' || value === 'grand' || value === 'arcane' ? value : 'arcane';
}

function sanitizeSaved(raw: unknown): SavedSymbol | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Partial<SavedSymbol>;
  const id = typeof row.id === 'string' && row.id ? row.id.slice(0, 64) : newId();
  return {
    id,
    name: sanitizeText(row.name, MAX_NAME),
    kind: sanitizeKind(row.kind),
    startLevel: sanitizeText(row.startLevel, 4),
    targetLevel: sanitizeText(row.targetLevel, 4),
    owned: sanitizeText(row.owned, MAX_COUNT_TEXT),
    daily: sanitizeText(row.daily, MAX_COUNT_TEXT),
    weekly: sanitizeText(row.weekly, MAX_COUNT_TEXT),
    savedAt: typeof row.savedAt === 'string' ? row.savedAt.slice(0, 32) : '',
  };
}

function readSaved(): SavedSymbol[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry) => {
      const item = sanitizeSaved(entry);
      return item ? [item] : [];
    }).slice(0, MAX_SAVED);
  } catch {
    return [];
  }
}

function writeSaved(items: SavedSymbol[]): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_SAVED)));
    return true;
  } catch {
    return false;
  }
}

function calcSymbol(fields: CalcFields): CalcResult {
  const maxLevel = maxLevelOf(fields.kind);
  const startMax = startMaxOf(fields.kind);
  const start = parseLevel(fields.startLevel, '起始等級', 1, startMax);
  const target = parseLevel(fields.targetLevel, '目標等級', 2, maxLevel);
  const owned = parseNonNegativeInt(fields.owned, '目前已有顆數', true);
  const daily = parseNonNegativeInt(fields.daily, '每日固定取得顆數', true);
  const weekly = parseNonNegativeInt(fields.weekly, '每週額外取得顆數', true);

  if (start.status !== 'ok') return { status: start.status === 'empty' ? 'idle' : 'error', message: start.status === 'empty' ? '請填入起始等級。' : start.message };
  if (target.status !== 'ok') return { status: target.status === 'empty' ? 'idle' : 'error', message: target.status === 'empty' ? '請填入目標等級。' : target.message };
  if (target.value <= start.value) {
    return { status: 'error', message: '目標等級必須高於起始等級。' };
  }

  const ownedCount = optionalCount(owned, '目前已有顆數');
  const dailyCount = optionalCount(daily, '每日固定取得顆數');
  const weeklyCount = optionalCount(weekly, '每週額外取得顆數');
  if (ownedCount.ok === false) return { status: 'error', message: ownedCount.message };
  if (dailyCount.ok === false) return { status: 'error', message: dailyCount.message };
  if (weeklyCount.ok === false) return { status: 'error', message: weeklyCount.message };

  const nextCost = upgradeCost(fields.kind, start.value);
  if (!isFiniteNumber(nextCost) || nextCost <= 0) {
    return { status: 'error', message: '下一級所需顆數計算結果無效。' };
  }

  const totalNeeded = totalCostFromTo(fields.kind, start.value, target.value);
  if (!isFiniteNumber(totalNeeded) || totalNeeded <= 0) {
    return { status: 'error', message: '目標等級總需求計算結果無效（除以 0 或溢位）。' };
  }

  const remainingNext = Math.max(0, nextCost - ownedCount.value);
  const remainingTarget = Math.max(0, totalNeeded - ownedCount.value);
  if (!isFiniteNumber(remainingNext) || !isFiniteNumber(remainingTarget)) {
    return { status: 'error', message: '尚缺顆數計算結果無效。' };
  }

  const progressRaw = ((totalNeeded - remainingTarget) / totalNeeded) * 100;
  if (!isFiniteNumber(progressRaw)) {
    return { status: 'error', message: '進度計算結果無效（除以 0 或溢位）。' };
  }
  const progress = clamp(progressRaw, 0, 100);

  const weeklyDaily = weeklyCount.value / 7;
  if (!isFiniteNumber(weeklyDaily) || weeklyDaily < 0) {
    return { status: 'error', message: '每週顆數換算日均時發生無效結果。' };
  }
  const dailyRate = dailyCount.value + weeklyDaily;
  if (!isFiniteNumber(dailyRate) || dailyRate < 0) {
    return { status: 'error', message: '每日取得合計無效。' };
  }

  if (remainingTarget <= 0) {
    return {
      status: 'done',
      kind: fields.kind,
      startLevel: start.value,
      targetLevel: target.value,
      owned: ownedCount.value,
      nextCost,
      remainingNext: 0,
      remainingTarget: 0,
      totalNeeded,
      progress: 100,
      dailyRate,
      weeklyDaily,
      days: 0,
      dateLabel: formatTaipeiDate(0),
      extra: ownedCount.value > totalNeeded
        ? '目前已有顆數已超過升至目標等級所需合計。'
        : '目前已有顆數已足夠升至目標等級。',
    };
  }

  if (dailyRate === 0) {
    return {
      status: 'no-income',
      kind: fields.kind,
      startLevel: start.value,
      targetLevel: target.value,
      owned: ownedCount.value,
      nextCost,
      remainingNext,
      remainingTarget,
      totalNeeded,
      progress,
      dailyRate,
      weeklyDaily,
      days: null,
      dateLabel: '—',
      incomeHint: '每日固定取得與每週額外取得合計為 0，無法估算天數與達成日期。請填入大於 0 的取得量。',
    };
  }

  const days = ceilDays(remainingTarget, dailyRate);
  if (days === null) {
    return { status: 'error', message: '無法計算所需天數（除以 0 或結果無效）。' };
  }

  return {
    status: 'ok',
    kind: fields.kind,
    startLevel: start.value,
    targetLevel: target.value,
    owned: ownedCount.value,
    nextCost,
    remainingNext,
    remainingTarget,
    totalNeeded,
    progress,
    dailyRate,
    weeklyDaily,
    days,
    dateLabel: formatTaipeiDate(days),
  };
}

function fieldsFromSaved(item: SavedSymbol): CalcFields {
  return {
    name: item.name,
    kind: item.kind,
    startLevel: item.startLevel,
    targetLevel: item.targetLevel,
    owned: item.owned,
    daily: item.daily,
    weekly: item.weekly,
  };
}

function remainingOfSaved(item: SavedSymbol): number | null {
  const result = calcSymbol(fieldsFromSaved(item));
  if (result.status === 'ok' || result.status === 'done' || result.status === 'no-income') {
    return result.remainingTarget;
  }
  return null;
}

function hasCalcNumbers(result: CalcResult): result is CalcDone {
  return result.status === 'ok' || result.status === 'done' || result.status === 'no-income';
}

function defaultTarget(kind: SymbolKind): string {
  return String(maxLevelOf(kind));
}

export default function SymbolCalcTool() {
  const [ready, setReady] = useState(false);
  const [fields, setFields] = useState<CalcFields>(EMPTY_FIELDS);
  const [saved, setSaved] = useState<SavedSymbol[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [storageHint, setStorageHint] = useState('');
  const [tableKind, setTableKind] = useState<TableKind>('arcane');

  useEffect(() => {
    setSaved(readSaved());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!writeSaved(saved)) {
      setStorageHint('無法寫入本機儲存（隱私模式或配額不足），清單僅保留在本次畫面。');
    }
  }, [ready, saved]);

  const result = useMemo(() => calcSymbol(fields), [fields]);
  const hasNumbers = hasCalcNumbers(result);
  const displayName = fields.name.trim() || `${kindLabel(fields.kind)}符文`;
  const tableRows = useMemo(() => levelRows(tableKind), [tableKind]);
  const tableTotal = tableRows.length ? tableRows[tableRows.length - 1].cumulative : 0;
  const savedRemaining = useMemo(() => {
    let total = 0;
    let valid = 0;
    for (const item of saved) {
      const remaining = remainingOfSaved(item);
      if (remaining === null) continue;
      total += remaining;
      valid += 1;
    }
    return { total, valid };
  }, [saved]);

  const updateField = (key: keyof CalcFields, value: string) => {
    setFields((prev) => {
      if (key === 'name') return { ...prev, name: value.slice(0, MAX_NAME) };
      if (key === 'kind') return prev;
      return { ...prev, [key]: value.slice(0, MAX_COUNT_TEXT) };
    });
  };

  const changeKind = (kind: SymbolKind) => {
    setFields((prev) => {
      const startMax = startMaxOf(kind);
      const maxLevel = maxLevelOf(kind);
      const startNum = Number(prev.startLevel);
      const targetNum = Number(prev.targetLevel);
      const startLevel = Number.isInteger(startNum) ? String(clamp(startNum, 1, startMax)) : '1';
      const nextStart = Number(startLevel);
      const targetLevel = Number.isInteger(targetNum) && targetNum > nextStart && targetNum <= maxLevel
        ? String(targetNum)
        : defaultTarget(kind);
      return { ...prev, kind, startLevel, targetLevel };
    });
    setTableKind(kind === 'arcane' ? 'arcane' : 'sacred');
  };

  const changeStartLevel = (value: string) => {
    setFields((prev) => {
      const startLevel = value.slice(0, 4);
      const startNum = Number(startLevel);
      const maxLevel = maxLevelOf(prev.kind);
      const targetNum = Number(prev.targetLevel);
      const targetLevel = Number.isInteger(startNum) && Number.isInteger(targetNum) && targetNum <= startNum
        ? String(Math.min(maxLevel, startNum + 1))
        : prev.targetLevel;
      return { ...prev, startLevel, targetLevel };
    });
  };

  const saveCurrent = () => {
    const check = calcSymbol(fields);
    if (check.status === 'idle' || check.status === 'error') {
      setStorageHint(check.message);
      return;
    }
    const payload: SavedSymbol = {
      id: activeId ?? newId(),
      name: fields.name.trim().slice(0, MAX_NAME),
      kind: fields.kind,
      startLevel: fields.startLevel.trim(),
      targetLevel: fields.targetLevel.trim(),
      owned: fields.owned.trim(),
      daily: fields.daily.trim(),
      weekly: fields.weekly.trim(),
      savedAt: taipeiToday(),
    };
    const without = saved.filter((item) => item.id !== payload.id);
    if (!activeId && without.length >= MAX_SAVED) {
      setStorageHint(`最多只能保存 ${MAX_SAVED} 筆符文，請先刪除舊紀錄。`);
      return;
    }
    setSaved([payload, ...without].slice(0, MAX_SAVED));
    setActiveId(payload.id);
    setStorageHint(`已保存「${payload.name || `${kindLabel(payload.kind)}符文`}」（最多 ${MAX_SAVED} 筆，儲存於本機 ${STORAGE_KEY}）。`);
  };

  const loadItem = (item: SavedSymbol) => {
    setFields(fieldsFromSaved(item));
    setActiveId(item.id);
    setTableKind(item.kind === 'arcane' ? 'arcane' : 'sacred');
    setStorageHint(`已載入「${item.name.trim() || `${kindLabel(item.kind)}符文`}」。`);
  };

  const deleteItem = (item: SavedSymbol) => {
    setSaved((prev) => prev.filter((row) => row.id !== item.id));
    if (activeId === item.id) setActiveId(null);
    setStorageHint(`已刪除「${item.name.trim() || `${kindLabel(item.kind)}符文`}」。`);
  };

  const startNew = () => {
    setFields({ ...EMPTY_FIELDS, targetLevel: defaultTarget('arcane') });
    setActiveId(null);
    setStorageHint('已清空表單，可新增下一筆符文。');
  };

  const progressWidth = hasNumbers ? result.progress : 0;
  const startOptions = Array.from({ length: startMaxOf(fields.kind) }, (_, index) => index + 1);
  const targetOptions = Array.from({ length: maxLevelOf(fields.kind) - 1 }, (_, index) => index + 2);

  return (
    <section
      aria-label="符文升級計算機"
      className="maple-dashboard maple-ui-panel box-border w-full max-w-full min-w-0 overflow-x-hidden rounded-[18px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface,var(--vp-c-bg,#f7fcfc))] p-3 text-[var(--mm-ink,var(--dash-ink))] sm:p-5"
      style={{ color: 'var(--mm-ink, var(--dash-ink, #16323d))' }}
    >
      <header className="mb-4 min-w-0">
        <h2 className="m-0 flex items-center gap-2 text-lg font-extrabold leading-snug text-[var(--mm-ink,var(--dash-ink))] sm:text-xl">
          <Gem size={20} className="shrink-0 text-[var(--mm-cyan,var(--dash-cyan))]" aria-hidden="true" />
          <span className="min-w-0 break-words">符文升級計算機</span>
        </h2>
        <p className="mt-1.5 mb-0 text-sm leading-relaxed text-[var(--mm-muted,var(--dash-muted))]">
          免查角色的純前端試算：依已核實顆數公式計算尚缺顆數、進度與台灣時間達成日。每週額外取得會除以 7 換成日均。本工具不查詢角色、不呼叫 API。
        </p>
        <p className="mt-2 mb-0 rounded-[10px] border border-[var(--mm-warn-line)] bg-[var(--mm-warn-bg)] px-3 py-2 text-sm leading-relaxed text-[var(--mm-warn)]">
          {MESO_NOTE}
        </p>
      </header>

      <div className="grid min-w-0 gap-3">
        <section className={cardClass} aria-labelledby="symbol-calc-input-title">
          <h3 id="symbol-calc-input-title" className="m-0 mb-3 text-sm font-extrabold">1. 輸入符文</h3>
          <div className="grid min-w-0 grid-cols-1 gap-3 min-[376px]:grid-cols-2">
            <label className={`${labelClass} min-[376px]:col-span-2`}>
              符文名稱（選填）
              <input
                className={fieldClass}
                value={fields.name}
                maxLength={MAX_NAME}
                placeholder="例如 消逝的旅途、賽爾尼溫"
                autoComplete="off"
                onChange={(event) => updateField('name', event.target.value)}
              />
            </label>
            <fieldset className={`${labelClass} min-[376px]:col-span-2 m-0 border-0 p-0`}>
              <legend className="mb-1 text-xs font-bold text-[var(--mm-muted,var(--dash-muted))]">符文類型</legend>
              <div className="grid min-w-0 grid-cols-1 gap-2 min-[376px]:grid-cols-3">
                {KIND_OPTIONS.map((option) => {
                  const active = fields.kind === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      className={`${active ? 'maple-ui-btn-active' : 'maple-ui-btn'} inline-flex min-h-11 min-w-0 items-center justify-center rounded-[10px] px-3 text-sm font-bold`}
                      aria-pressed={active}
                      onClick={() => changeKind(option.key)}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <label className={labelClass}>
              起始等級
              <select
                className={fieldClass}
                value={fields.startLevel}
                onChange={(event) => changeStartLevel(event.target.value)}
              >
                {startOptions.map((level) => (
                  <option key={level} value={String(level)}>Lv.{level}</option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              目標等級（預設滿等）
              <select
                className={fieldClass}
                value={fields.targetLevel}
                onChange={(event) => updateField('targetLevel', event.target.value)}
              >
                {targetOptions.filter((level) => level > Number(fields.startLevel) || String(level) === fields.targetLevel).map((level) => (
                  <option key={level} value={String(level)}>
                    Lv.{level}{level === maxLevelOf(fields.kind) ? '（滿等）' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              目前已有顆數
              <input
                className={fieldClass}
                inputMode="numeric"
                autoComplete="off"
                placeholder="空白視為 0"
                value={fields.owned}
                onChange={(event) => updateField('owned', event.target.value)}
              />
            </label>
            <label className={labelClass}>
              每日固定取得顆數（可選）
              <input
                className={fieldClass}
                inputMode="numeric"
                autoComplete="off"
                placeholder="空白視為 0"
                value={fields.daily}
                onChange={(event) => updateField('daily', event.target.value)}
              />
            </label>
            <label className={`${labelClass} min-[376px]:col-span-2`}>
              每週額外取得顆數（可選，日均 = 週取得 ÷ 7）
              <input
                className={fieldClass}
                inputMode="numeric"
                autoComplete="off"
                placeholder="例如每週任務額外顆數"
                value={fields.weekly}
                onChange={(event) => updateField('weekly', event.target.value)}
              />
            </label>
          </div>
          <p className="mt-3 mb-0 text-xs leading-relaxed text-[var(--mm-muted,var(--dash-muted))]">
            目前已有顆數指起始等級的成長進度。負數、非數字、NaN、Infinity 會被拒絕。每日與每週皆為 0 時只顯示顆數，不估算天數。
          </p>
        </section>

        <section className={cardClass} aria-labelledby="symbol-calc-result-title" aria-live="polite">
          <h3 id="symbol-calc-result-title" className="m-0 mb-3 text-sm font-extrabold">2. 計算結果</h3>
          {hasNumbers ? (
            <div className="grid min-w-0 gap-3">
              <div className="min-w-0">
                <div className="mb-1.5 flex min-w-0 flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--mm-muted,var(--dash-muted))]">
                    {displayName} 升至 Lv.{result.targetLevel} 進度
                  </span>
                  <strong className="tabular-nums text-[var(--mm-cyan,var(--dash-cyan))]">{formatPercent(result.progress)}</strong>
                </div>
                <div
                  className="h-3 w-full min-w-0 overflow-hidden rounded-full bg-[var(--mm-btn-bg,var(--dash-fill))]"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progressWidth)}
                  aria-label="符文升級完成百分比"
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
                  <div className="text-xs font-bold text-[var(--mm-muted,var(--dash-muted))]">距離下一級尚缺</div>
                  <div className="mt-1 break-all text-lg font-black tabular-nums">{formatCount(result.remainingNext)} 顆</div>
                  <div className="mt-1 break-all text-xs text-[var(--mm-muted,var(--dash-muted))]">
                    Lv.{result.startLevel} → Lv.{result.startLevel + 1} 需 {formatCount(result.nextCost)} 顆
                  </div>
                </div>
                <div className="min-w-0 rounded-[10px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface-elevated,#fff)] p-3">
                  <div className="text-xs font-bold text-[var(--mm-muted,var(--dash-muted))]">距離目標等級總計尚缺</div>
                  <div className="mt-1 break-all text-lg font-black tabular-nums">{formatCount(result.remainingTarget)} 顆</div>
                  <div className="mt-1 break-all text-xs text-[var(--mm-muted,var(--dash-muted))]">
                    Lv.{result.startLevel} → Lv.{result.targetLevel} 合計 {formatCount(result.totalNeeded)} 顆
                  </div>
                </div>
                <div className="min-w-0 rounded-[10px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface-elevated,#fff)] p-3">
                  <div className="text-xs font-bold text-[var(--mm-muted,var(--dash-muted))]">每日合計取得</div>
                  <div className="mt-1 break-all text-lg font-black tabular-nums">{formatRate(result.dailyRate)} 顆</div>
                  <div className="mt-1 break-all text-xs text-[var(--mm-muted,var(--dash-muted))]">
                    含週取得日均 {formatRate(result.weeklyDaily)} 顆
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

        <section className={cardClass} aria-labelledby="symbol-calc-save-title">
          <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
            <h3 id="symbol-calc-save-title" className="m-0 text-sm font-extrabold">3. 多顆符文清單（最多 {MAX_SAVED} 筆）</h3>
            <span className="text-xs text-[var(--mm-muted,var(--dash-muted))]">儲存於 {STORAGE_KEY}</span>
          </div>
          <div className="flex min-w-0 flex-wrap gap-2">
            <button type="button" className={`${btnPrimaryClass} min-w-0 flex-1 sm:flex-none`} onClick={saveCurrent}>
              <Save size={16} aria-hidden="true" />
              {activeId ? '更新目前符文' : '保存目前符文'}
            </button>
            <button type="button" className={`${btnClass} min-w-0 flex-1 sm:flex-none`} onClick={startNew}>
              <Plus size={16} aria-hidden="true" />
              新增空白符文
            </button>
          </div>
          {storageHint && (
            <p className="mt-2 mb-0 text-xs leading-relaxed text-[var(--mm-muted,var(--dash-muted))]">{storageHint}</p>
          )}
          <p className="mt-3 mb-0 text-sm font-bold text-[var(--mm-ink,var(--dash-ink))]">
            已保存符文合計尚缺 {formatCount(savedRemaining.total)} 顆
            <span className="ml-1 text-xs font-semibold text-[var(--mm-muted,var(--dash-muted))]">
              （有效 {savedRemaining.valid} / {saved.length} 筆）
            </span>
          </p>
          {saved.length === 0 ? (
            <p className="mt-3 mb-0 text-xs text-[var(--mm-muted,var(--dash-muted))]">尚無已保存符文。</p>
          ) : (
            <ul className="mt-3 mb-0 grid list-none gap-2 p-0">
              {saved.map((item) => {
                const remaining = remainingOfSaved(item);
                const title = item.name.trim() || `${kindLabel(item.kind)}符文`;
                return (
                  <li
                    key={item.id}
                    className="flex min-w-0 flex-col gap-2 rounded-[10px] border border-[var(--mm-line,var(--dash-line))] bg-[var(--mm-surface-elevated,#fff)] px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{title}</div>
                      <div className="break-all text-xs text-[var(--mm-muted,var(--dash-muted))]">
                        {kindLabel(item.kind)} · Lv.{item.startLevel || '—'} → Lv.{item.targetLevel || '—'}
                        {item.owned ? ` · 已有 ${item.owned} 顆` : ' · 已有 0 顆'}
                        {remaining === null ? ' · 資料無效' : ` · 尚缺 ${formatCount(remaining)} 顆`}
                        {item.savedAt ? ` · ${item.savedAt}` : ''}
                      </div>
                    </div>
                    <div className="flex min-w-0 shrink-0 flex-wrap gap-2">
                      <button
                        type="button"
                        className={`${btnClass} min-w-0 flex-1 sm:flex-none`}
                        onClick={() => loadItem(item)}
                      >
                        <FolderOpen size={16} aria-hidden="true" />
                        載入
                      </button>
                      <button
                        type="button"
                        className={`${btnClass} min-w-0 flex-1 sm:flex-none`}
                        aria-label={`刪除 ${title}`}
                        onClick={() => deleteItem(item)}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                        刪除
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={cardClass} aria-labelledby="symbol-calc-table-title">
          <h3 id="symbol-calc-table-title" className="m-0 mb-3 text-sm font-extrabold">4. 逐級顆數對照表</h3>
          <div className="mb-3 grid min-w-0 grid-cols-1 gap-2 min-[376px]:grid-cols-2">
            <button
              type="button"
              className={`${tableKind === 'arcane' ? 'maple-ui-btn-active' : 'maple-ui-btn'} inline-flex min-h-11 min-w-0 items-center justify-center rounded-[10px] px-3 text-sm font-bold`}
              aria-pressed={tableKind === 'arcane'}
              onClick={() => setTableKind('arcane')}
            >
              祕法 Lv.1→20
            </button>
            <button
              type="button"
              className={`${tableKind === 'sacred' ? 'maple-ui-btn-active' : 'maple-ui-btn'} inline-flex min-h-11 min-w-0 items-center justify-center rounded-[10px] px-3 text-sm font-bold`}
              aria-pressed={tableKind === 'sacred'}
              onClick={() => setTableKind('sacred')}
            >
              真實 Lv.1→11
            </button>
          </div>
          <p className="mt-0 mb-3 text-xs leading-relaxed text-[var(--mm-muted,var(--dash-muted))]">
            {tableKind === 'arcane'
              ? '祕法每級升級顆數 = 等級² + 11。滿級合計 2,679 顆。'
              : '真實／豪華真實每級升級顆數 = 9 × 等級² + 20 × 等級。滿級合計 4,565 顆。'}
          </p>
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full min-w-0 border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--mm-line,var(--dash-line))] text-xs text-[var(--mm-muted,var(--dash-muted))]">
                  <th className="px-2 py-2 font-bold">目前等級</th>
                  <th className="px-2 py-2 font-bold">升至下一級</th>
                  <th className="px-2 py-2 font-bold">自 Lv.1 累計</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row) => (
                  <tr key={row.level} className="border-b border-[var(--mm-line,var(--dash-line))]">
                    <td className="px-2 py-2 tabular-nums">Lv.{row.level}</td>
                    <td className="px-2 py-2 tabular-nums">{formatCount(row.cost)} 顆</td>
                    <td className="px-2 py-2 tabular-nums">{formatCount(row.cumulative)} 顆</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="px-2 py-2 font-extrabold">滿級合計</td>
                  <td className="px-2 py-2 font-extrabold tabular-nums" colSpan={2}>
                    {formatCount(tableTotal)} 顆
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-3 mb-0 text-xs leading-relaxed text-[var(--mm-muted,var(--dash-muted))]">
            {MESO_NOTE}
          </p>
        </section>
      </div>
    </section>
  );
}
