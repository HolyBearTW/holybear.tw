import React, { useMemo, useState } from 'react';
import { Minus, Plus, Shield, Trash2 } from 'lucide-react';
import './modals.css';

type InputMode = 'panel' | 'sources';

interface IedSource {
  id: string;
  label: string;
  value: string;
  enabled: boolean;
}

type ParsedNumber =
  | { status: 'empty' }
  | { status: 'invalid'; message: string }
  | { status: 'ok'; value: number };

const EPS = 1e-10;
let sourceSeq = 0;

const createSource = (value = '', label = ''): IedSource => ({
  id: `ied-source-${Date.now()}-${sourceSeq++}`,
  label,
  value,
  enabled: true,
});

const parseRawNumber = (raw: string): ParsedNumber => {
  const text = raw.trim().replace(/%/g, '').replace(/,/g, '').replace(/\s/g, '');
  if (text === '') return { status: 'empty' };
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(text)) return { status: 'invalid', message: '請輸入有效數字' };
  const value = Number(text);
  if (!Number.isFinite(value)) return { status: 'invalid', message: '請輸入有效數字' };
  return { status: 'ok', value };
};

const parseIedPercent = (raw: string, label: string): ParsedNumber => {
  const parsed = parseRawNumber(raw);
  if (parsed.status !== 'ok') return parsed;
  if (parsed.value < 0) return { status: 'invalid', message: `${label}不可為負數` };
  if (parsed.value > 100) return { status: 'invalid', message: `${label}不可超過 100%` };
  return parsed;
};

const parseDefensePercent = (raw: string): ParsedNumber => {
  const parsed = parseRawNumber(raw);
  if (parsed.status !== 'ok') return parsed;
  if (parsed.value < 0) return { status: 'invalid', message: '目標防禦率不可為負數' };
  return parsed;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** 面板總無視防禦 = (1 - Π(1 - s_i / 100)) * 100 */
const combineIedSources = (sources: number[]): number => {
  const residual = sources.reduce((remaining, value) => remaining * (1 - clamp01(value / 100)), 1);
  return (1 - residual) * 100;
};

/** 實戰傷害占比（對防禦率 D%）= max(0, 1 - (D / 100) * (1 - IED / 100)) * 100 */
const combatDamageShare = (iedPercent: number, defensePercent: number): number => {
  const ied = clamp01(iedPercent / 100);
  const defense = Math.max(0, defensePercent) / 100;
  return Math.max(0, 1 - defense * (1 - ied)) * 100;
};

const applyIedSource = (currentPercent: number, sourcePercent: number): number =>
  combineIedSources([currentPercent, sourcePercent]);

const removeIedSource = (
  currentPercent: number,
  sourcePercent: number,
): { ok: true; value: number } | { ok: false; message: string } => {
  const current = clamp01(currentPercent / 100);
  const source = clamp01(sourcePercent / 100);
  if (source >= 1 - EPS) {
    if (current >= 1 - EPS) {
      return { ok: false, message: '目前總無視已達 100%，且要移除的來源也是 100%，無法由面板總值反推剩餘無視' };
    }
    return { ok: false, message: '要移除的來源為 100% 時，目前總無視應為 100%' };
  }
  const remainingResidual = (1 - current) / (1 - source);
  if (remainingResidual > 1 + 1e-8) {
    return { ok: false, message: '要移除的來源大於目前總無視，無法反推' };
  }
  return { ok: true, value: (1 - clamp01(remainingResidual)) * 100 };
};

/** needed = 1 - (1 - T/100) / (1 - current/100)，回傳百分比 */
const neededIedSource = (
  currentPercent: number,
  targetPercent: number,
): { ok: true; reached: true } | { ok: true; reached: false; value: number } | { ok: false; message: string } => {
  const current = clamp01(currentPercent / 100);
  const target = clamp01(targetPercent / 100);
  if (current + EPS >= target) return { ok: true, reached: true };
  if (current >= 1 - EPS) return { ok: false, message: '目前總無視已達 100%，無法再靠新增來源提升' };
  const needed = (1 - (1 - target) / (1 - current)) * 100;
  if (!Number.isFinite(needed)) return { ok: false, message: '計算時發生除以 0，請檢查輸入' };
  return { ok: true, reached: false, value: needed };
};

const formatPercent = (value: number, digits = 4): string => {
  if (!Number.isFinite(value)) return '—';
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return `${rounded}%`;
};

const formatDelta = (value: number): string => {
  if (!Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatPercent(value).replace('%', '')}%`;
};

const relativeDamageChange = (
  before: number,
  after: number,
): { kind: 'same' | 'fromZero' | 'ratio'; value?: number } => {
  if (Math.abs(after - before) < 1e-9) return { kind: 'same' };
  if (before <= EPS) return { kind: 'fromZero' };
  return { kind: 'ratio', value: (after / before - 1) * 100 };
};

const fieldClass =
  'mt-1 block w-full min-w-0 rounded-[var(--mm-radius-sm,10px)] border border-[var(--mm-line,var(--dash-line,#08697d33))] bg-[var(--mm-input-bg,var(--mm-surface-elevated,#fff))] px-2.5 py-2 text-sm text-[var(--mm-ink,var(--dash-ink,#16323d))] outline-none focus:border-[var(--mm-cyan,var(--dash-cyan,#00687c))]';
const cardClass =
  'min-w-0 rounded-[var(--mm-radius-md,12px)] border border-[var(--mm-line,var(--dash-line,#08697d33))] bg-[var(--mm-surface-sub,var(--dash-fill,#edf5f7))] p-3 sm:p-4';
const mutedClass = 'text-[var(--mm-muted,var(--dash-muted,#455f6b))]';
const inkClass = 'text-[var(--mm-ink,var(--dash-ink,#16323d))]';
const cyanClass = 'text-[var(--mm-cyan,var(--dash-cyan,#00687c))]';
const btnClass =
  'inline-flex items-center justify-center gap-1.5 rounded-[var(--mm-radius-sm,10px)] border border-[var(--mm-line-strong,var(--dash-line,#08697d55))] bg-[var(--mm-btn-bg,var(--dash-fill,#eef5f7))] px-3 py-2 text-sm font-semibold text-[var(--mm-ink,var(--dash-ink,#16323d))] hover:bg-[var(--mm-btn-hover,var(--dash-glow,#dff2f5))]';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-[var(--mm-danger,#b4233b)]">{message}</p>;
}

function ResultRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <dt className={`text-xs font-semibold ${mutedClass}`}>{label}</dt>
      <dd className={`text-right text-sm font-bold tabular-nums ${inkClass}`}>
        {value}
        {hint ? <span className={`mt-0.5 block text-[11px] font-medium ${mutedClass}`}>{hint}</span> : null}
      </dd>
    </div>
  );
}

export default function IedCalculatorTool() {
  const [mode, setMode] = useState<InputMode>('panel');
  const [panelIed, setPanelIed] = useState('');
  const [sources, setSources] = useState<IedSource[]>(() => [createSource(), createSource()]);
  const [defense, setDefense] = useState('');
  const [addSource, setAddSource] = useState('');
  const [removeSource, setRemoveSource] = useState('');
  const [targetIed, setTargetIed] = useState('');

  const parsedPanel = parseIedPercent(panelIed, '面板總無視');
  const parsedDefense = parseDefensePercent(defense);
  const parsedAdd = parseIedPercent(addSource, '新增來源');
  const parsedRemove = parseIedPercent(removeSource, '移除來源');
  const parsedTarget = parseIedPercent(targetIed, '目標總無視');

  const sourceParse = useMemo(() => {
    const enabledValues: number[] = [];
    const errors: string[] = [];
    sources.forEach((source, index) => {
      if (!source.enabled) return;
      const parsed = parseIedPercent(source.value, `第 ${index + 1} 條來源`);
      if (parsed.status === 'empty') return;
      if (parsed.status === 'invalid') errors.push(parsed.message);
      else enabledValues.push(parsed.value);
    });
    return { enabledValues, errors };
  }, [sources]);

  const currentIed = useMemo(() => {
    if (mode === 'panel') return parsedPanel.status === 'ok' ? parsedPanel.value : null;
    if (sourceParse.errors.length > 0) return null;
    return combineIedSources(sourceParse.enabledValues);
  }, [mode, parsedPanel, sourceParse]);

  const defenseValue = parsedDefense.status === 'ok' ? parsedDefense.value : null;
  const damageShare = currentIed !== null && defenseValue !== null ? combatDamageShare(currentIed, defenseValue) : null;

  const addResult = useMemo(() => {
    if (currentIed === null || parsedAdd.status !== 'ok') return null;
    const nextIed = applyIedSource(currentIed, parsedAdd.value);
    const nextDamage = defenseValue !== null ? combatDamageShare(nextIed, defenseValue) : null;
    const change = damageShare !== null && nextDamage !== null ? relativeDamageChange(damageShare, nextDamage) : null;
    return { nextIed, nextDamage, change };
  }, [currentIed, parsedAdd, defenseValue, damageShare]);

  const removeResult = useMemo(() => {
    if (currentIed === null || parsedRemove.status !== 'ok') return null;
    const removed = removeIedSource(currentIed, parsedRemove.value);
    if (!removed.ok) return removed;
    const nextDamage = defenseValue !== null ? combatDamageShare(removed.value, defenseValue) : null;
    const change = damageShare !== null && nextDamage !== null ? relativeDamageChange(damageShare, nextDamage) : null;
    return { ok: true as const, nextIed: removed.value, nextDamage, change };
  }, [currentIed, parsedRemove, defenseValue, damageShare]);

  const targetResult = useMemo(() => {
    if (currentIed === null || parsedTarget.status !== 'ok') return null;
    return neededIedSource(currentIed, parsedTarget.value);
  }, [currentIed, parsedTarget]);

  const updateSource = (id: string, patch: Partial<IedSource>) => {
    setSources(prev => prev.map(source => (source.id === id ? { ...source, ...patch } : source)));
  };

  const changeLabel = (change: { kind: 'same' | 'fromZero' | 'ratio'; value?: number } | null, nextDamage: number | null) => {
    if (!change || nextDamage === null) return '請先填入目標防禦率';
    if (change.kind === 'same') return '傷害占比無變化';
    if (change.kind === 'fromZero') return `由 0% 提升至 ${formatPercent(nextDamage)}（無法計算相對增幅）`;
    return formatDelta(change.value ?? 0);
  };

  return (
    <section
      aria-label="無視防禦計算機（IED）"
      className={`maple-ui-panel box-border w-full max-w-full min-w-0 space-y-3 overflow-x-hidden rounded-[18px] border border-[var(--mm-line,var(--dash-line,#08697d33))] bg-[var(--mm-surface,var(--vp-c-bg,#f7fcfc))] p-3 text-sm sm:p-5 ${inkClass}`}
      style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--mm-ink, var(--dash-ink, #16323d))' }}
    >
      <header className="min-w-0 space-y-1.5">
        <h2 className={`!m-0 flex items-center gap-2 text-base font-bold sm:text-lg ${inkClass}`}>
          <Shield size={18} className={cyanClass} />
          無視防禦計算機（IED）
        </h2>
        <p className={`text-xs leading-relaxed ${mutedClass}`}>
          使用楓之谷標準確定乘法：多條無視來源以剩餘防禦連乘合併。未計入職業特定被動覆蓋或版本例外時請以遊戲面板為準。
        </p>
      </header>

      <div className="grid grid-cols-2 gap-2">
        {([
          ['panel', '輸入面板總無視'],
          ['sources', '多條來源清單'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            onClick={() => setMode(key)}
            className={`rounded-[var(--mm-radius-sm,10px)] border px-2.5 py-2 text-xs font-bold sm:text-sm ${
              mode === key
                ? 'border-[var(--mm-cyan,var(--dash-cyan,#00687c))] bg-[var(--mm-cyan-soft,var(--dash-glow,#dff4f7))] text-[var(--mm-cyan,var(--dash-cyan,#00687c))]'
                : 'border-[var(--mm-line,var(--dash-line,#08697d33))] bg-[var(--mm-btn-bg,var(--dash-fill,#eef5f7))] text-[var(--mm-muted,var(--dash-muted,#455f6b))]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'panel' ? (
        <section className={cardClass}>
          <label className={`block text-xs font-semibold ${mutedClass}`}>
            目前面板總無視 %
            <input
              type="text"
              inputMode="decimal"
              aria-label="目前面板總無視"
              className={fieldClass}
              placeholder="例如 93.5"
              value={panelIed}
              onChange={e => setPanelIed(e.target.value)}
            />
          </label>
          <FieldError message={parsedPanel.status === 'invalid' ? parsedPanel.message : undefined} />
        </section>
      ) : (
        <section className={`${cardClass} space-y-2`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className={`!m-0 text-sm font-bold ${inkClass}`}>無視來源清單</h3>
            <button type="button" className={btnClass} onClick={() => setSources(prev => [...prev, createSource()])}>
              <Plus size={14} />新增來源
            </button>
          </div>
          <ul className="space-y-2">
            {sources.map((source, index) => {
              const parsed = parseIedPercent(source.value, `第 ${index + 1} 條來源`);
              return (
                <li
                  key={source.id}
                  className="grid min-w-0 grid-cols-1 gap-2 rounded-[var(--mm-radius-sm,10px)] border border-[var(--mm-line,var(--dash-line,#08697d33))] bg-[var(--mm-surface-elevated,var(--mm-surface,#fff))] p-2.5 sm:grid-cols-[auto_minmax(0,1fr)_7.5rem_auto] sm:items-center"
                >
                  <label className={`inline-flex items-center gap-1.5 text-xs font-semibold ${mutedClass}`}>
                    <input
                      type="checkbox"
                      checked={source.enabled}
                      onChange={e => updateSource(source.id, { enabled: e.target.checked })}
                      aria-label={`啟用第 ${index + 1} 條來源`}
                    />
                    啟用
                  </label>
                  <input
                    type="text"
                    aria-label={`第 ${index + 1} 條來源名稱`}
                    className={`${fieldClass} mt-0`}
                    placeholder={`來源 ${index + 1}`}
                    value={source.label}
                    onChange={e => updateSource(source.id, { label: e.target.value })}
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`第 ${index + 1} 條無視防禦`}
                    className={`${fieldClass} mt-0`}
                    placeholder="無視 %"
                    value={source.value}
                    onChange={e => updateSource(source.id, { value: e.target.value })}
                    disabled={!source.enabled}
                  />
                  <button
                    type="button"
                    className={`${btnClass} px-2.5`}
                    aria-label={`刪除第 ${index + 1} 條來源`}
                    onClick={() => setSources(prev => (prev.length <= 1 ? [createSource()] : prev.filter(item => item.id !== source.id)))}
                  >
                    <Trash2 size={14} />
                    <span className="sm:hidden">刪除</span>
                  </button>
                  {source.enabled && parsed.status === 'invalid' ? (
                    <div className="sm:col-span-4">
                      <FieldError message={parsed.message} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <p className={`text-xs ${mutedClass}`}>停用的來源不列入連乘。空白列會略過。</p>
        </section>
      )}

      <section className={cardClass}>
        <label className={`block text-xs font-semibold ${mutedClass}`}>
          目標防禦率 %
          <input
            type="text"
            inputMode="decimal"
            aria-label="目標防禦率"
            className={fieldClass}
            placeholder="請自行填入，可超過 100"
            value={defense}
            onChange={e => setDefense(e.target.value)}
          />
        </label>
        <FieldError message={parsedDefense.status === 'invalid' ? parsedDefense.message : undefined} />
        <p className={`mt-2 text-xs leading-relaxed ${mutedClass}`}>
          請依遊戲或已核實資料填入目標防禦率，本工具不預填未核實之個別 BOSS 防禦率。
        </p>
      </section>

      <section className={cardClass}>
        <h3 className={`!m-0 mb-2 text-sm font-bold ${inkClass}`}>目前試算</h3>
        <dl className="space-y-2">
          <ResultRow
            label="面板總無視防禦"
            value={currentIed === null ? '—' : formatPercent(currentIed)}
            hint={mode === 'sources' ? '由已啟用來源連乘得出' : undefined}
          />
          <ResultRow
            label="實戰傷害占比"
            value={damageShare === null ? '—' : formatPercent(damageShare)}
            hint={defenseValue === null ? '填入目標防禦率後顯示' : `對防禦率 ${formatPercent(defenseValue)}`}
          />
        </dl>
        {mode === 'panel' && parsedPanel.status === 'empty' ? (
          <p className={`mt-2 text-xs ${mutedClass}`}>請輸入目前面板總無視，或改用來源清單。</p>
        ) : null}
        {mode === 'sources' && sourceParse.enabledValues.length === 0 && sourceParse.errors.length === 0 ? (
          <p className={`mt-2 text-xs ${mutedClass}`}>尚未填入任何啟用中的來源，總無視以 0% 計算。</p>
        ) : null}
      </section>

      <section className={`${cardClass} space-y-3`}>
        <h3 className={`!m-0 text-sm font-bold ${inkClass}`}>新增一條無視來源</h3>
        <label className={`block text-xs font-semibold ${mutedClass}`}>
          新增來源 %
          <input
            type="text"
            inputMode="decimal"
            aria-label="新增一條無視來源"
            className={fieldClass}
            placeholder="例如 30"
            value={addSource}
            onChange={e => setAddSource(e.target.value)}
          />
        </label>
        <FieldError message={parsedAdd.status === 'invalid' ? parsedAdd.message : undefined} />
        {addResult ? (
          <dl className="space-y-2">
            <ResultRow label="新總無視" value={formatPercent(addResult.nextIed)} />
            <ResultRow label="新實戰傷害占比" value={addResult.nextDamage === null ? '—' : formatPercent(addResult.nextDamage)} />
            <ResultRow label="實際傷害提升相對增幅" value={changeLabel(addResult.change, addResult.nextDamage)} />
          </dl>
        ) : (
          <p className={`text-xs ${mutedClass}`}>填入目前總無視與新增來源後即可試算。</p>
        )}
      </section>

      <section className={`${cardClass} space-y-3`}>
        <h3 className={`!m-0 flex items-center gap-1.5 text-sm font-bold ${inkClass}`}>
          <Minus size={16} className={cyanClass} />
          移除一條無視來源
        </h3>
        <label className={`block text-xs font-semibold ${mutedClass}`}>
          移除來源 %
          <input
            type="text"
            inputMode="decimal"
            aria-label="移除一條無視來源"
            className={fieldClass}
            placeholder="例如 30"
            value={removeSource}
            onChange={e => setRemoveSource(e.target.value)}
          />
        </label>
        <FieldError message={parsedRemove.status === 'invalid' ? parsedRemove.message : undefined} />
        {removeResult ? (
          removeResult.ok ? (
            <dl className="space-y-2">
              <ResultRow label="新總無視" value={formatPercent(removeResult.nextIed)} />
              <ResultRow label="新實戰傷害占比" value={removeResult.nextDamage === null ? '—' : formatPercent(removeResult.nextDamage)} />
              <ResultRow label="實際傷害變化相對增幅" value={changeLabel(removeResult.change, removeResult.nextDamage)} />
            </dl>
          ) : (
            <p className="text-xs text-[var(--mm-danger,#b4233b)]">{removeResult.message}</p>
          )
        ) : (
          <p className={`text-xs ${mutedClass}`}>由面板總無視反推時，移除值不可大於目前總無視；來源為 100% 時可能無法唯一反推。</p>
        )}
      </section>

      <section className={`${cardClass} space-y-3`}>
        <h3 className={`!m-0 text-sm font-bold ${inkClass}`}>達成目標所需無視</h3>
        <label className={`block text-xs font-semibold ${mutedClass}`}>
          目標實戰總無視 %
          <input
            type="text"
            inputMode="decimal"
            aria-label="目標實戰總無視"
            className={fieldClass}
            placeholder="例如 96"
            value={targetIed}
            onChange={e => setTargetIed(e.target.value)}
          />
        </label>
        <FieldError message={parsedTarget.status === 'invalid' ? parsedTarget.message : undefined} />
        {targetResult ? (
          targetResult.ok ? (
            targetResult.reached ? (
              <p className="rounded-[var(--mm-radius-sm,10px)] border border-[var(--mm-ok-line,rgba(4,108,78,0.3))] bg-[var(--mm-ok-bg,#e7f7f1)] px-3 py-2 text-sm font-semibold text-[var(--mm-ok,#046c4e)]">
                已達目標
              </p>
            ) : (
              <dl className="space-y-2">
                <ResultRow label="還需一條無視來源" value={formatPercent(targetResult.value)} />
              </dl>
            )
          ) : (
            <p className="text-xs text-[var(--mm-danger,#b4233b)]">{targetResult.message}</p>
          )
        ) : (
          <p className={`text-xs ${mutedClass}`}>公式：還需來源 = 1 − (1 − 目標/100) / (1 − 目前/100)。</p>
        )}
      </section>

      <aside className={`space-y-1.5 rounded-[var(--mm-radius-md,12px)] border border-[var(--mm-warn-line,rgba(138,75,0,0.32))] bg-[var(--mm-warn-bg,#fef6e4)] p-3 text-xs leading-relaxed text-[var(--mm-warn,#8a4b00)]`}>
        <p>未計入職業特定被動覆蓋或版本例外時請以遊戲面板為準。</p>
        <p>面板總無視 = (1 − Π(1 − 各來源/100)) × 100；實戰傷害占比 = max(0, 1 − 防禦率/100 × (1 − 無視/100)) × 100。</p>
        <p>0%、100%、負數、超過 100%、非數字與除以 0 都會在對應欄位提示，不會輸出無效結果。</p>
      </aside>
    </section>
  );
}
