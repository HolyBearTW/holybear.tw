import React, { useMemo, useState } from 'react';
import { Copy, Plus, Trash2, Users } from 'lucide-react';
import './modals.css';

type AmountUnit = 'meso' | 'yi';
type LootMode = 'direct' | 'items';
type FeeMode = 'none' | 'custom';
type CopyState = 'idle' | 'ok' | 'fallback' | 'manual';

interface AmountRow {
  id: string;
  name: string;
  amountText: string;
  unit: AmountUnit;
}

const YI = 100_000_000;
const MAX_MESO = 1_000_000_000_000_000; // 1 京，避免溢位成 Infinity
const PLAYER_COUNTS = [1, 2, 3, 4, 5, 6] as const;
const COST_PRESETS = ['拍賣保證金', '代拍費', '車錢'] as const;

let rowSeq = 0;
const nextId = (prefix: string) => `${prefix}-${Date.now()}-${rowSeq++}`;

const createRow = (name = ''): AmountRow => ({
  id: nextId('row'),
  name,
  amountText: '',
  unit: 'yi',
});

function isFiniteNumber(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseNonNegativeDecimal(text: string): { whole: string; frac: string } | null {
  if (!text || text === '.' || text.startsWith('-')) return null;
  if (!/^\d+(\.\d+)?$/.test(text) && !/^\.\d+$/.test(text)) return null;
  const [wholeRaw, fracRaw = ''] = text.split('.');
  const whole = wholeRaw === '' ? '0' : wholeRaw.replace(/^0+(?=\d)/, '');
  if (whole.length > 16) return null;
  return { whole, frac: fracRaw };
}

/** 將輸入轉成整數楓幣；無效則回傳 null。支援千分位、小數與「億」後綴。 */
function parseAmountToMeso(raw: string, unit: AmountUnit): number | null {
  let text = raw.trim().replace(/,/g, '').replace(/\s/g, '').replace(/楓幣/g, '');
  if (!text) return null;

  let useYi = unit === 'yi';
  if (text.endsWith('億')) {
    useYi = true;
    text = text.slice(0, -1);
  }

  const parsed = parseNonNegativeDecimal(text);
  if (!parsed) return null;

  const whole = Number(parsed.whole);
  if (!isFiniteNumber(whole) || whole < 0) return null;

  let meso: number;
  if (useYi) {
    const fracPadded = (parsed.frac + '00000000').slice(0, 8);
    const fracMeso = Number(fracPadded);
    const extra = parsed.frac.slice(8);
    meso = whole * YI + fracMeso;
    if (extra && Number(extra[0]) >= 5) meso += 1;
  } else {
    const fracValue = parsed.frac ? Number(`0.${parsed.frac}`) : 0;
    meso = whole + fracValue;
  }

  if (!isFiniteNumber(meso) || meso < 0 || meso > MAX_MESO) return null;
  return Math.round(meso);
}

function parsePercent(raw: string): number | null {
  const text = raw.trim().replace(/%/g, '').replace(/,/g, '').replace(/\s/g, '');
  if (!text) return null;
  if (!/^\d+(\.\d+)?$/.test(text) && !/^\.\d+$/.test(text)) return null;
  const value = Number(text);
  if (!isFiniteNumber(value) || value < 0 || value > 100) return null;
  return value;
}

function formatMeso(value: number): string {
  if (!isFiniteNumber(value)) return '—';
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  const yi = Math.floor(abs / YI);
  const rest = abs % YI;
  if (yi > 0 && rest === 0) return `${sign}${yi.toLocaleString('zh-TW')} 億`;
  if (yi > 0) return `${sign}${yi.toLocaleString('zh-TW')} 億 ${rest.toLocaleString('zh-TW')}`;
  return `${sign}${abs.toLocaleString('zh-TW')}`;
}

function formatMesoFull(value: number): string {
  if (!isFiniteNumber(value)) return '—';
  return `${Math.round(value).toLocaleString('zh-TW')} 楓幣`;
}

function sumRows(rows: AmountRow[]): { total: number; invalidCount: number; filledCount: number } {
  let total = 0;
  let invalidCount = 0;
  let filledCount = 0;
  for (const row of rows) {
    const empty = row.amountText.trim() === '';
    if (empty) continue;
    filledCount += 1;
    const parsed = parseAmountToMeso(row.amountText, row.unit);
    if (parsed === null) {
      invalidCount += 1;
      continue;
    }
    total += parsed;
    if (!isFiniteNumber(total) || total > MAX_MESO) {
      return { total: 0, invalidCount: invalidCount + 1, filledCount };
    }
  }
  return { total, invalidCount, filledCount };
}

async function copyPlainText(text: string): Promise<CopyState> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return 'ok';
    } catch {
      // 權限或非安全內容時改走 fallback
    }
  }

  if (typeof document === 'undefined') return 'manual';

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(area);
    if (copied) return 'fallback';
  } catch {
    // 改為請使用者手動複製
  }
  return 'manual';
}

const fieldClass =
  'maple-ui-input h-11 w-full min-w-0 rounded-[10px] px-3 text-sm font-bold outline-none';
const labelClass = 'mb-1.5 block text-xs font-bold text-[var(--mm-muted)]';
const cardClass =
  'min-w-0 rounded-[12px] border border-[var(--mm-line)] bg-[var(--mm-surface-sub)] p-3 sm:p-4';
const btnClass =
  'maple-ui-btn inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] px-3 text-sm font-bold';
const btnPrimaryClass =
  'maple-ui-btn-primary inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] px-3 text-sm font-bold';

function UnitToggle({
  unit,
  onChange,
  labelledBy,
}: {
  unit: AmountUnit;
  onChange: (unit: AmountUnit) => void;
  labelledBy: string;
}) {
  return (
    <div className="flex shrink-0 overflow-hidden rounded-[10px] border border-[var(--mm-line-strong)]" role="group" aria-labelledby={labelledBy}>
      {([
        ['yi', '億'],
        ['meso', '楓幣'],
      ] as const).map(([value, label]) => {
        const active = unit === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            className={`min-h-11 min-w-[3.25rem] px-2.5 text-xs font-extrabold ${
              active
                ? 'bg-[var(--mm-cyan-solid)] text-[var(--mm-cyan-on)]'
                : 'bg-[var(--mm-btn-bg)] text-[var(--mm-ink)]'
            }`}
            onClick={() => onChange(value)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function AmountRowEditor({
  row,
  namePlaceholder,
  onChange,
  onRemove,
}: {
  row: AmountRow;
  namePlaceholder: string;
  onChange: (next: AmountRow) => void;
  onRemove: () => void;
}) {
  const amountId = `${row.id}-amount`;
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto_auto] sm:items-end">
      <label className="min-w-0">
        <span className={labelClass}>名稱</span>
        <input
          className={fieldClass}
          value={row.name}
          maxLength={24}
          placeholder={namePlaceholder}
          onChange={(event) => onChange({ ...row, name: event.target.value })}
        />
      </label>
      <label className="min-w-0">
        <span className={labelClass} id={amountId}>金額</span>
        <input
          className={fieldClass}
          inputMode="decimal"
          autoComplete="off"
          placeholder={row.unit === 'yi' ? '例如 1.5' : '例如 150000000'}
          value={row.amountText}
          aria-labelledby={amountId}
          onChange={(event) => onChange({ ...row, amountText: event.target.value })}
        />
      </label>
      <UnitToggle unit={row.unit} labelledBy={amountId} onChange={(unit) => onChange({ ...row, unit })} />
      <button type="button" className={`${btnClass} w-full sm:w-11 sm:px-0`} aria-label={`刪除 ${row.name || '項目'}`} onClick={onRemove}>
        <Trash2 size={16} aria-hidden="true" />
        <span className="sm:hidden">刪除</span>
      </button>
    </div>
  );
}

export default function MesoSplitTool() {
  const [lootMode, setLootMode] = useState<LootMode>('direct');
  const [directAmount, setDirectAmount] = useState('');
  const [directUnit, setDirectUnit] = useState<AmountUnit>('yi');
  const [lootItems, setLootItems] = useState<AmountRow[]>([]);
  const [draftLoot, setDraftLoot] = useState<AmountRow>(() => createRow(''));
  const [playerCount, setPlayerCount] = useState(6);
  const [costItems, setCostItems] = useState<AmountRow[]>([]);
  const [draftCost, setDraftCost] = useState<AmountRow>(() => createRow(''));
  const [feeMode, setFeeMode] = useState<FeeMode>('none');
  const [feePercentText, setFeePercentText] = useState('');
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const [manualCopyText, setManualCopyText] = useState('');
  const [lootDraftError, setLootDraftError] = useState('');
  const [costDraftError, setCostDraftError] = useState('');

  const lootSum = useMemo(() => sumRows(lootItems), [lootItems]);
  const costSum = useMemo(() => sumRows(costItems), [costItems]);

  const result = useMemo(() => {
    const warnings: string[] = [];
    const notes: string[] = [];

    let gross: number | null = null;
    if (lootMode === 'direct') {
      if (directAmount.trim() === '') {
        notes.push('請輸入戰利品總金額。');
      } else {
        gross = parseAmountToMeso(directAmount, directUnit);
        if (gross === null) warnings.push('戰利品總金額格式無效，請輸入 0 以上的數字，可使用小數或「億」。');
      }
    } else if (lootItems.length === 0) {
      notes.push('請新增至少一筆戰利品，系統會自動加總。');
    } else if (lootSum.invalidCount > 0) {
      warnings.push('有戰利品金額無法辨識，請修正後再計算。');
    } else if (lootSum.filledCount === 0) {
      notes.push('請填寫戰利品金額。');
    } else {
      gross = lootSum.total;
    }

    if (costSum.invalidCount > 0) warnings.push('有扣除項目金額無法辨識，請修正後再計算。');

    const feePercent = feeMode === 'custom' ? parsePercent(feePercentText) : 0;
    if (feeMode === 'custom' && feePercentText.trim() === '') {
      notes.push('已選擇自訂手續費，請依遊戲當下系統顯示自行填入百分比。');
    } else if (feeMode === 'custom' && feePercent === null) {
      warnings.push('手續費百分比無效，請輸入 0～100 之間的數字。');
    }

    const ready =
      gross !== null &&
      costSum.invalidCount === 0 &&
      (feeMode === 'none' || feePercent !== null) &&
      warnings.length === 0;

    const safeGross = ready && gross !== null ? gross : 0;
    const safeFeePercent = ready && feePercent !== null ? feePercent : 0;
    const feeAmount = ready ? Math.round(safeGross * (safeFeePercent / 100)) : 0;
    const costTotal = ready ? costSum.total : 0;
    const deducted = feeAmount + costTotal;
    const net = ready ? safeGross - deducted : 0;
    const count = PLAYER_COUNTS.includes(playerCount as (typeof PLAYER_COUNTS)[number]) ? playerCount : 6;
    const perPerson = ready && count > 0 ? Math.trunc(net / count) : 0;
    const remainder = ready && count > 0 ? net - perPerson * count : 0;

    if (ready && net < 0) warnings.push('扣除手續費與成本後淨額為負，請檢查金額後再分帳。');
    if (ready && net >= 0 && remainder !== 0) {
      warnings.push(`淨額無法被 ${count} 人整除，剩餘 ${formatMeso(remainder)} 需另行處理。`);
    }
    if (ready && safeGross === 0) notes.push('目前戰利品總額為 0。');

    return {
      ready,
      warnings,
      notes,
      gross: safeGross,
      feePercent: safeFeePercent,
      feeAmount: isFiniteNumber(feeAmount) ? feeAmount : 0,
      costTotal: isFiniteNumber(costTotal) ? costTotal : 0,
      deducted: isFiniteNumber(deducted) ? deducted : 0,
      net: isFiniteNumber(net) ? net : 0,
      count,
      perPerson: isFiniteNumber(perPerson) ? perPerson : 0,
      remainder: isFiniteNumber(remainder) ? remainder : 0,
    };
  }, [
    lootMode,
    directAmount,
    directUnit,
    lootItems.length,
    lootSum,
    costSum,
    feeMode,
    feePercentText,
    playerCount,
  ]);

  const summaryText = useMemo(() => {
    const lines = [
      '【楓幣分帳／BOSS 戰利品分配】',
      `戰利品總額：${result.ready ? `${formatMeso(result.gross)}（${formatMesoFull(result.gross)}）` : '尚未完成輸入'}`,
      `分帳人數：${result.count} 人`,
      feeMode === 'none'
        ? '手續費：無手續費（面交）'
        : `手續費：自訂 ${result.ready ? result.feePercent : feePercentText || '—'}%`,
      `總手續費：${result.ready ? formatMeso(result.feeAmount) : '—'}`,
      `扣除成本：${result.ready ? formatMeso(result.costTotal) : '—'}`,
    ];

    if (costItems.length > 0) {
      for (const item of costItems) {
        const parsed = parseAmountToMeso(item.amountText, item.unit);
        lines.push(`  - ${item.name.trim() || '未命名扣除'}：${parsed === null ? '（金額無效）' : formatMeso(parsed)}`);
      }
    }

    lines.push(`扣除合計：${result.ready ? formatMeso(result.deducted) : '—'}`);
    lines.push(`可分配淨額：${result.ready ? formatMeso(result.net) : '—'}`);
    lines.push(`每人實領：${result.ready ? formatMeso(result.perPerson) : '—'}`);
    if (result.ready && result.remainder !== 0) {
      lines.push(`無法整除餘額：${formatMeso(result.remainder)}`);
    }
    if (result.warnings.length > 0) {
      lines.push('注意：');
      for (const warning of result.warnings) lines.push(`- ${warning}`);
    }
    lines.push('手續費請以遊戲當下系統顯示為準，本工具不預設拍賣費率。');
    return lines.join('\n');
  }, [result, feeMode, feePercentText, costItems]);

  const addLootItem = () => {
    const parsed = parseAmountToMeso(draftLoot.amountText, draftLoot.unit);
    if (parsed === null) {
      setLootDraftError('請輸入有效的戰利品金額後再加入。');
      return;
    }
    setLootDraftError('');
    setLootItems((prev) => [...prev, { ...draftLoot, id: nextId('loot'), name: draftLoot.name.trim() }]);
    setDraftLoot(createRow(''));
    setLootMode('items');
  };

  const addCostItem = (presetName?: string) => {
    const source = presetName ? { ...draftCost, name: presetName } : draftCost;
    const parsed = parseAmountToMeso(source.amountText, source.unit);
    if (parsed === null) {
      if (presetName) setDraftCost((prev) => ({ ...prev, name: presetName }));
      setCostDraftError('請先填寫扣除金額，再加入項目。');
      return;
    }
    setCostDraftError('');
    setCostItems((prev) => [...prev, { ...source, id: nextId('cost'), name: source.name.trim() || presetName || '扣除項目' }]);
    setDraftCost(createRow(''));
  };

  const handleCopy = async () => {
    const state = await copyPlainText(summaryText);
    setCopyState(state);
    setManualCopyText(state === 'manual' ? summaryText : '');
    window.setTimeout(() => setCopyState('idle'), 2400);
  };

  return (
    <section
      aria-label="楓幣分帳／BOSS 戰利品分配"
      className="maple-ui-panel box-border w-full max-w-full min-w-0 overflow-x-hidden rounded-[18px] border border-[var(--mm-line)] bg-[var(--mm-surface)] p-3 text-[var(--mm-ink)] sm:p-5"
      style={{ color: 'var(--mm-ink, var(--dash-ink, #16323d))' }}
    >
      <header className="mb-4 min-w-0">
        <h2 className="m-0 text-lg font-extrabold leading-snug text-[var(--mm-ink)] sm:text-xl">楓幣分帳／BOSS 戰利品分配</h2>
        <p className="mt-1.5 mb-0 text-sm leading-relaxed text-[var(--mm-muted)]">
          輸入戰利品、人數與自行確認的手續費後，計算均分結果。拍賣手續費請依遊戲當下系統顯示填入，本工具不預設任何固定費率。
        </p>
      </header>

      <div className="grid min-w-0 gap-3">
        <section className={cardClass} aria-labelledby="meso-split-loot-title">
          <h3 id="meso-split-loot-title" className="m-0 mb-3 text-sm font-extrabold text-[var(--mm-ink)]">1. 戰利品總金額</h3>
          <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="戰利品輸入方式">
            {([
              ['direct', '直接輸入總額'],
              ['items', '累加多筆戰利品'],
            ] as const).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={lootMode === mode}
                className={lootMode === mode ? btnPrimaryClass : btnClass}
                onClick={() => setLootMode(mode)}
              >
                {label}
              </button>
            ))}
          </div>

          {lootMode === 'direct' ? (
            <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <label className="min-w-0">
                <span className={labelClass} id="meso-split-direct-amount">總金額（可填小數，例如 1.5）</span>
                <input
                  className={fieldClass}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={directUnit === 'yi' ? '例如 12.5' : '例如 1250000000'}
                  value={directAmount}
                  aria-labelledby="meso-split-direct-amount"
                  onChange={(event) => setDirectAmount(event.target.value)}
                />
              </label>
              <UnitToggle unit={directUnit} labelledBy="meso-split-direct-amount" onChange={setDirectUnit} />
            </div>
          ) : (
            <div className="grid min-w-0 gap-3">
              <AmountRowEditor
                row={draftLoot}
                namePlaceholder="例如 戒指、靈魂"
                onChange={setDraftLoot}
                onRemove={() => setDraftLoot(createRow(''))}
              />
              <button type="button" className={`${btnPrimaryClass} w-full sm:w-auto`} onClick={addLootItem}>
                <Plus size={16} aria-hidden="true" />
                加入這筆戰利品
              </button>
              {lootDraftError && <p role="alert" className="m-0 text-sm text-[var(--mm-danger)]">{lootDraftError}</p>}
              {lootItems.length > 0 && (
                <ul className="m-0 grid list-none gap-2 p-0">
                  {lootItems.map((item) => {
                    const parsed = parseAmountToMeso(item.amountText, item.unit);
                    return (
                      <li key={item.id} className="flex min-w-0 items-start justify-between gap-2 rounded-[10px] border border-[var(--mm-line)] bg-[var(--mm-surface-elevated)] px-3 py-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-[var(--mm-ink)]">{item.name || '未命名戰利品'}</div>
                          <div className="break-all text-xs text-[var(--mm-muted)]">
                            {parsed === null ? '金額無效' : `${formatMeso(parsed)}（${formatMesoFull(parsed)}）`}
                          </div>
                        </div>
                        <button
                          type="button"
                          className={`${btnClass} shrink-0`}
                          aria-label={`刪除戰利品 ${item.name || ''}`}
                          onClick={() => setLootItems((prev) => prev.filter((row) => row.id !== item.id))}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                          刪除
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="m-0 text-sm font-bold text-[var(--mm-cyan)]">
                戰利品合計：{lootSum.invalidCount > 0 ? '—' : formatMeso(lootSum.total)}
              </p>
            </div>
          )}
        </section>

        <section className={cardClass} aria-labelledby="meso-split-party-title">
          <h3 id="meso-split-party-title" className="m-0 mb-3 flex items-center gap-2 text-sm font-extrabold text-[var(--mm-ink)]">
            <Users size={16} aria-hidden="true" />
            2. 分帳人數與扣除項目
          </h3>
          <div className="mb-3">
            <span className={labelClass} id="meso-split-count-label">分帳人數（1～6 人）</span>
            <div className="grid grid-cols-6 gap-1.5" role="group" aria-labelledby="meso-split-count-label">
              {PLAYER_COUNTS.map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={playerCount === count}
                  className={`min-h-11 rounded-[10px] text-sm font-extrabold ${
                    playerCount === count
                      ? 'bg-[var(--mm-cyan-solid)] text-[var(--mm-cyan-on)]'
                      : 'border border-[var(--mm-line-strong)] bg-[var(--mm-btn-bg)] text-[var(--mm-ink)]'
                  }`}
                  onClick={() => setPlayerCount(count)}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-0 mb-2 text-xs leading-relaxed text-[var(--mm-muted)]">
            可加入拍賣保證金、代拍費、車錢等自訂扣除。請填實際金額，不會套用任何預設數字。
          </p>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {COST_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`${btnClass} min-h-9 px-2.5 text-xs`}
                onClick={() => setDraftCost((prev) => ({ ...prev, name: preset }))}
              >
                {preset}
              </button>
            ))}
          </div>
          <AmountRowEditor
            row={draftCost}
            namePlaceholder="扣除項目名稱"
            onChange={setDraftCost}
            onRemove={() => setDraftCost(createRow(''))}
          />
          <button type="button" className={`${btnClass} mt-2 w-full sm:w-auto`} onClick={() => addCostItem()}>
            <Plus size={16} aria-hidden="true" />
            加入扣除項目
          </button>
          {costDraftError && <p role="alert" className="mt-2 mb-0 text-sm text-[var(--mm-danger)]">{costDraftError}</p>}
          {costItems.length > 0 && (
            <ul className="mt-3 mb-0 grid list-none gap-2 p-0">
              {costItems.map((item) => {
                const parsed = parseAmountToMeso(item.amountText, item.unit);
                return (
                  <li key={item.id} className="flex min-w-0 items-start justify-between gap-2 rounded-[10px] border border-[var(--mm-line)] bg-[var(--mm-surface-elevated)] px-3 py-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{item.name || '未命名扣除'}</div>
                      <div className="break-all text-xs text-[var(--mm-muted)]">
                        {parsed === null ? '金額無效' : `${formatMeso(parsed)}（${formatMesoFull(parsed)}）`}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`${btnClass} shrink-0`}
                      aria-label={`刪除扣除 ${item.name || ''}`}
                      onClick={() => setCostItems((prev) => prev.filter((row) => row.id !== item.id))}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                      刪除
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={cardClass} aria-labelledby="meso-split-fee-title">
          <h3 id="meso-split-fee-title" className="m-0 mb-3 text-sm font-extrabold text-[var(--mm-ink)]">3. 手續費設定</h3>
          <div className="grid min-w-0 gap-2" role="radiogroup" aria-label="手續費模式">
            <label className="flex min-w-0 cursor-pointer items-start gap-2 rounded-[10px] border border-[var(--mm-line)] bg-[var(--mm-surface-elevated)] px-3 py-2.5">
              <input
                type="radio"
                name="meso-split-fee"
                className="mt-1"
                checked={feeMode === 'none'}
                onChange={() => setFeeMode('none')}
              />
              <span className="min-w-0">
                <span className="block text-sm font-bold">無手續費（面交）</span>
                <span className="block text-xs text-[var(--mm-muted)]">預設選項，不扣除拍賣手續費。</span>
              </span>
            </label>
            <label className="flex min-w-0 cursor-pointer items-start gap-2 rounded-[10px] border border-[var(--mm-line)] bg-[var(--mm-surface-elevated)] px-3 py-2.5">
              <input
                type="radio"
                name="meso-split-fee"
                className="mt-1"
                checked={feeMode === 'custom'}
                onChange={() => setFeeMode('custom')}
              />
              <span className="min-w-0">
                <span className="block text-sm font-bold">自訂手續費 %</span>
                <span className="block text-xs text-[var(--mm-muted)]">請打開遊戲拍賣或交易畫面，依當下顯示的費率自行填入。</span>
              </span>
            </label>
          </div>
          {feeMode === 'custom' && (
            <label className="mt-3 block min-w-0">
              <span className={labelClass}>手續費百分比（請自行填入）</span>
              <input
                className={fieldClass}
                inputMode="decimal"
                autoComplete="off"
                placeholder="依系統顯示填入，例如畫面上的 %"
                value={feePercentText}
                onChange={(event) => setFeePercentText(event.target.value)}
              />
            </label>
          )}
        </section>

        <section className={cardClass} aria-labelledby="meso-split-result-title">
          <h3 id="meso-split-result-title" className="m-0 mb-3 text-sm font-extrabold text-[var(--mm-ink)]">4. 均分結果</h3>
          <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
            {[
              ['戰利品總額', result.ready ? formatMeso(result.gross) : '—', result.ready ? formatMesoFull(result.gross) : '等待有效輸入'],
              ['總手續費', result.ready ? formatMeso(result.feeAmount) : '—', feeMode === 'none' ? '面交，未扣手續費' : result.ready ? `自訂 ${result.feePercent}%` : '請填入手續費 %'],
              ['扣除成本', result.ready ? formatMeso(result.costTotal) : '—', '保證金／代拍費／車錢等'],
              ['扣除合計', result.ready ? formatMeso(result.deducted) : '—', '手續費 + 成本'],
              ['可分配淨額', result.ready ? formatMeso(result.net) : '—', result.ready ? formatMesoFull(result.net) : '總額 − 扣除合計'],
              ['每人實領', result.ready ? formatMeso(result.perPerson) : '—', result.ready ? `${result.count} 人均分` : '淨額 ÷ 人數'],
            ].map(([label, value, hint]) => (
              <div key={label} className="min-w-0 rounded-[10px] border border-[var(--mm-line)] bg-[var(--mm-surface-elevated)] p-3">
                <div className="text-xs font-bold text-[var(--mm-muted)]">{label}</div>
                <div className="mt-1 break-all text-lg font-black tabular-nums text-[var(--mm-ink)]">{value}</div>
                <div className="mt-1 break-all text-xs text-[var(--mm-muted)]">{hint}</div>
              </div>
            ))}
          </div>

          {result.notes.map((note) => (
            <p key={note} className="maple-ui-callout mt-3 mb-0 px-3 py-2 text-sm leading-relaxed">{note}</p>
          ))}
          {result.warnings.map((warning) => (
            <p
              key={warning}
              role="alert"
              className={`mt-3 mb-0 rounded-[12px] border px-3 py-2 text-sm leading-relaxed ${
                result.net < 0
                  ? 'border-[var(--mm-danger-line)] bg-[var(--mm-danger-bg)] text-[var(--mm-danger)]'
                  : 'border-[var(--mm-warn-line)] bg-[var(--mm-warn-bg)] text-[var(--mm-warn)]'
              }`}
            >
              {warning}
            </p>
          ))}
        </section>

        <section className={cardClass} aria-labelledby="meso-split-copy-title">
          <h3 id="meso-split-copy-title" className="m-0 mb-3 text-sm font-extrabold">5. 複製分帳摘要</h3>
          <pre className="mb-3 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-[10px] border border-[var(--mm-line)] bg-[var(--mm-input-bg)] p-3 text-xs leading-relaxed text-[var(--mm-ink)]">
            {summaryText}
          </pre>
          <button type="button" className={`${btnPrimaryClass} w-full`} onClick={handleCopy}>
            <Copy size={16} aria-hidden="true" />
            {copyState === 'ok' || copyState === 'fallback' ? '已複製分帳摘要' : '一鍵複製分帳摘要'}
          </button>
          {copyState === 'fallback' && (
            <p className="mt-2 mb-0 text-xs text-[var(--mm-muted)]">瀏覽器剪貼簿權限受限，已改用備援方式複製，可貼到 Discord／Line。</p>
          )}
          {copyState === 'manual' && (
            <div className="mt-3">
              <p className="mt-0 mb-2 text-sm text-[var(--mm-warn)]">無法自動寫入剪貼簿，請手動全選下方文字後複製。</p>
              <textarea
                className="maple-ui-input min-h-32 w-full min-w-0 rounded-[10px] p-3 text-xs"
                readOnly
                value={manualCopyText || summaryText}
                onFocus={(event) => event.currentTarget.select()}
              />
            </div>
          )}
        </section>
      </div>
    </section>
  );
}

export { MesoSplitTool };
