import React, { useMemo, useState } from 'react';
import { Box, ExternalLink } from 'lucide-react';
import {
  CUBE_SOURCE_URLS,
  FAMILIAR_SAMPLE_ROWS,
  OFFICIAL_CUBES,
  UNPUBLISHED_CUBE_EXCLUSIONS,
  type CubeCategory,
  type OfficialCubeEntry,
} from '../data/officialCubeRates';
import officialCubeLinesJson from '../data/officialCubeLines.json';
import './modals.css';

const CATEGORY_TABS: ReadonlyArray<{ id: CubeCategory; label: string; url: string }> = [
  { id: 'main', label: '商城主潛方塊', url: CUBE_SOURCE_URLS.main },
  { id: 'bonus', label: '商城附加方塊', url: CUBE_SOURCE_URLS.bonus },
  { id: 'craft', label: '工匠／名匠', url: CUBE_SOURCE_URLS.craft },
  { id: 'familiar', label: '萌獸方塊', url: CUBE_SOURCE_URLS.familiar },
];

type UpgradePath = 'specialToRare' | 'rareToEpic' | 'epicToLegendary';

const UPGRADE_PATHS: ReadonlyArray<{ id: UpgradePath; label: string }> = [
  { id: 'specialToRare', label: '特殊 → 稀有' },
  { id: 'rareToEpic', label: '稀有 → 罕見' },
  { id: 'epicToLegendary', label: '罕見 → 傳說' },
];

type CubeLineCategory = Exclude<CubeCategory, 'familiar'>;

interface OfficialCubeLineRow {
  tier: string;
  cat: string;
  slot: string;
  opt: string;
  type: string;
  rates: Record<string, string>;
}

interface OfficialCubeLinesFile {
  main: OfficialCubeLineRow[];
  bonus: OfficialCubeLineRow[];
  craft: OfficialCubeLineRow[];
}

const officialCubeLines = officialCubeLinesJson as OfficialCubeLinesFile;

const LINE_RATE_COLUMNS: Record<CubeLineCategory, ReadonlyArray<{ key: string; label: string }>> = {
  main: [
    { key: 'recovery', label: '恢復' },
    { key: 'mirror', label: '閃耀鏡射' },
    { key: 'hexa', label: '閃炫' },
    { key: 'equality', label: '新對等' },
    { key: 'uni', label: '結合' },
  ],
  bonus: [
    { key: 'precious', label: '珍貴附加' },
    { key: 'recoveryB', label: '恢復附加' },
    { key: 'shiny', label: '閃亮附加' },
    { key: 'abs', label: '絕對附加' },
    { key: 'uniB', label: '結合附加' },
  ],
  craft: [
    { key: 'artisan', label: '工匠' },
    { key: 'meister', label: '名匠' },
  ],
};

const LINE_PAGE_SIZE = 40;

function uniqueInOrder(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}

const ink = 'var(--mm-ink, var(--dash-ink, #16323d))';
const muted = 'var(--mm-muted, var(--dash-muted, #47626d))';
const cyan = 'var(--mm-cyan, var(--dash-cyan, #00687c))';
const line = 'var(--mm-line, var(--dash-line, #08697d33))';
const fill = 'var(--mm-surface-sub, var(--dash-fill, #e8f5f7))';
const surface = 'var(--mm-surface, var(--vp-c-bg, #f7fcfc))';
const elevated = 'var(--mm-surface-elevated, #ffffff)';
const cyanSoft = 'var(--mm-cyan-soft, var(--dash-glow, #dff4f7))';
const inputBg = 'var(--mm-input-bg, var(--dash-fill, #ffffff))';

function formatRate(value?: number): string {
  if (value === undefined) return '—';
  return `${value.toFixed(2)}%`;
}

function getBaseUpgradePercent(cube: OfficialCubeEntry, path: UpgradePath): number {
  if (path === 'specialToRare') {
    return (cube.fromSpecial.rare ?? 0) + (cube.fromSpecial.epic ?? 0) + (cube.fromSpecial.legendary ?? 0);
  }
  if (path === 'rareToEpic') {
    return (cube.fromRare.epic ?? 0) + (cube.fromRare.legendary ?? 0);
  }
  return cube.fromEpic.legendary ?? 0;
}

function calcStepMetrics(basePercent: number, incrementPercent: number, targetDraws: number) {
  if (!(basePercent > 0)) return null;
  const p0 = basePercent / 100;
  const inc = Math.max(0, incrementPercent) / 100;

  if (inc === 0) {
    const expected = 1 / p0;
    const atQuantile = (q: number) => Math.ceil(Math.log(1 - q) / Math.log(1 - p0));
    const chanceAtDraws = targetDraws > 0 ? (1 - (1 - p0) ** targetDraws) * 100 : 0;
    return {
      expected,
      p50: atQuantile(0.5),
      p90: atQuantile(0.9),
      p99: atQuantile(0.99),
      chanceAtDraws,
    };
  }

  // 官方已公布每次遞增（如閃亮附加），但未公布保底上限；此處以不設未核實保底之精確遞增累積計算。
  let survival = 1;
  let expected = 0;
  let p50: number | null = null;
  let p90: number | null = null;
  let p99: number | null = null;
  let chanceAtDraws = 0;
  const maxSteps = Math.max(2000, targetDraws);
  for (let n = 1; n <= maxSteps && survival > 1e-12; n += 1) {
    expected += survival;
    const p = Math.min(1, p0 + (n - 1) * inc);
    survival *= 1 - p;
    const cdf = 1 - survival;
    if (p50 === null && cdf >= 0.5) p50 = n;
    if (p90 === null && cdf >= 0.9) p90 = n;
    if (p99 === null && cdf >= 0.99) p99 = n;
    if (n === targetDraws) chanceAtDraws = cdf * 100;
  }
  return {
    expected,
    p50: p50 ?? 0,
    p90: p90 ?? 0,
    p99: p99 ?? 0,
    chanceAtDraws: targetDraws >= maxSteps ? (1 - survival) * 100 : chanceAtDraws,
  };
}

export default function CubeRateTool() {
  const [category, setCategory] = useState<CubeCategory>('main');
  const [selectedCubeId, setSelectedCubeId] = useState<string>('recovery');
  const [upgradePath, setUpgradePath] = useState<UpgradePath>('epicToLegendary');
  const [drawsInput, setDrawsInput] = useState<string>('50');
  const [lineTier, setLineTier] = useState<string>('all');
  const [lineCat, setLineCat] = useState<string>('all');
  const [lineQuery, setLineQuery] = useState<string>('');
  const [lineVisibleCount, setLineVisibleCount] = useState<number>(LINE_PAGE_SIZE);

  const categoryCubes = useMemo(
    () => OFFICIAL_CUBES.filter((cube) => cube.category === category),
    [category],
  );

  const selectedCube = useMemo(() => {
    if (category === 'familiar') return null;
    return categoryCubes.find((cube) => cube.id === selectedCubeId) ?? categoryCubes[0] ?? null;
  }, [category, categoryCubes, selectedCubeId]);

  const parsedDraws = useMemo(() => {
    const n = Number.parseInt(drawsInput.trim(), 10);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(2000, n);
  }, [drawsInput]);

  const calc = useMemo(() => {
    if (!selectedCube) return null;
    const basePercent = getBaseUpgradePercent(selectedCube, upgradePath);
    const incPercent = selectedCube.incrementPerUse?.[upgradePath] ?? 0;
    return {
      basePercent,
      incPercent,
      metrics: calcStepMetrics(basePercent, incPercent, parsedDraws),
    };
  }, [selectedCube, upgradePath, parsedDraws]);

  const activeCategoryMeta = CATEGORY_TABS.find((t) => t.id === category) ?? CATEGORY_TABS[0];

  const lineCategory: CubeLineCategory | null = category === 'familiar' ? null : category;
  const lineRows = lineCategory ? officialCubeLines[lineCategory] : [];
  const lineRateColumns = lineCategory ? LINE_RATE_COLUMNS[lineCategory] : [];

  const lineTierOptions = useMemo(
    () => uniqueInOrder(lineRows.map((row) => row.tier)),
    [lineRows],
  );
  const lineCatOptions = useMemo(
    () => uniqueInOrder(lineRows.map((row) => row.cat)),
    [lineRows],
  );

  const filteredLineRows = useMemo(() => {
    const query = lineQuery.trim().toLowerCase();
    return lineRows.filter((row) => {
      if (lineTier !== 'all' && row.tier !== lineTier) return false;
      if (lineCat !== 'all' && row.cat !== lineCat) return false;
      if (!query) return true;
      return [row.opt, row.slot, row.type].some((value) => value.toLowerCase().includes(query));
    });
  }, [lineRows, lineTier, lineCat, lineQuery]);

  const visibleLineRows = filteredLineRows.slice(0, lineVisibleCount);
  const hasMoreLineRows = filteredLineRows.length > lineVisibleCount;

  return (
    <section
      aria-labelledby="cube-rate-tool-title"
      className="box-border w-full max-w-full min-w-0 space-y-4 overflow-x-hidden p-0 text-sm"
      style={{ color: ink }}
    >
      <header className="min-w-0 space-y-1">
        <h2 id="cube-rate-tool-title" className="m-0 flex items-center gap-2 text-lg font-extrabold tracking-tight sm:text-xl">
          <Box size={20} aria-hidden="true" style={{ color: cyan }} />
          官方方塊機率查表
        </h2>
        <p className="m-0 text-xs leading-relaxed sm:text-sm" style={{ color: muted }}>
          完整轉錄台服官方 beanfun「機率型道具說明」公開數值（四捨五入至小數點後兩位，加總不一定恰好 100%）。
        </p>
      </header>

      <div className="flex min-w-0 flex-wrap items-center gap-1.5" role="tablist" aria-label="方塊分類">
        {CATEGORY_TABS.map((tab) => {
          const active = tab.id === category;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              className="min-h-10 rounded-xl px-3 py-1.5 text-xs font-bold sm:text-sm"
              style={{
                border: `1px solid ${active ? cyan : line}`,
                background: active ? cyanSoft : fill,
                color: active ? cyan : ink,
              }}
              onClick={() => {
                setCategory(tab.id);
                const first = OFFICIAL_CUBES.find((c) => c.category === tab.id);
                if (first) setSelectedCubeId(first.id);
                setLineTier('all');
                setLineCat('all');
                setLineQuery('');
                setLineVisibleCount(LINE_PAGE_SIZE);
              }}
            >
              {tab.label}
            </button>
          );
        })}
        <a
          href={activeCategoryMeta.url}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold no-underline"
          style={{ border: `1px solid ${line}`, background: fill, color: cyan }}
        >
          官方來源頁
          <ExternalLink size={12} aria-hidden="true" />
        </a>
      </div>

      {category === 'familiar' ? (
        <section
          className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
          style={{ border: `1px solid ${line}`, background: surface }}
        >
          <p className="m-0 text-xs leading-relaxed sm:text-sm" style={{ color: muted }}>
            台服官方萌獸方塊頁面（eventAdId=8420）僅公開各等級潛能詞條出現機率，<strong>未公布跳框機率</strong>。以下節錄「萌獸方塊／萌獸恢復」代表性輸出詞條（兩者機率相同）。
          </p>
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full min-w-[440px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr style={{ borderBottom: `1px solid ${line}`, color: muted }}>
                  <th className="py-2 pr-3 font-bold">階級</th>
                  <th className="py-2 pr-3 font-bold">代表詞條</th>
                  <th className="py-2 pr-3 font-bold">一般萌獸</th>
                  <th className="py-2 pr-3 font-bold">特殊萌獸</th>
                  <th className="py-2 text-right font-bold">機率</th>
                </tr>
              </thead>
              <tbody>
                {FAMILIAR_SAMPLE_ROWS.map((row) => (
                  <tr key={`${row.tier}-${row.stat}`} style={{ borderBottom: `1px solid ${line}` }}>
                    <td className="py-2 pr-3 font-bold">{row.tier}</td>
                    <td className="py-2 pr-3">{row.stat}</td>
                    <td className="py-2 pr-3 tabular-nums">{row.normalValue}</td>
                    <td className="py-2 pr-3 tabular-nums">{row.specialValue}</td>
                    <td className="py-2 text-right font-bold tabular-nums" style={{ color: cyan }}>{row.rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <>
          <section
            className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
            style={{ border: `1px solid ${line}`, background: surface }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="m-0 text-base font-extrabold">等級上升（跳框）機率表</h3>
              {categoryCubes[0] && (
                <span className="text-xs" style={{ color: muted }}>官方最新編修：{categoryCubes[0].updatedAt}</span>
              )}
            </div>
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr style={{ borderBottom: `1px solid ${line}`, color: muted }}>
                    <th className="py-2 pr-2 font-bold">方塊名稱</th>
                    <th className="py-2 pr-2 text-right font-bold">特殊→稀有</th>
                    <th className="py-2 pr-2 text-right font-bold">特殊→罕見</th>
                    <th className="py-2 pr-2 text-right font-bold">特殊→傳說</th>
                    <th className="py-2 pr-2 text-right font-bold">稀有→罕見</th>
                    <th className="py-2 pr-2 text-right font-bold">稀有→傳說</th>
                    <th className="py-2 text-right font-bold">罕見→傳說</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryCubes.map((cube) => {
                    const isSelected = selectedCube?.id === cube.id;
                    return (
                      <tr
                        key={cube.id}
                        style={{
                          borderBottom: `1px solid ${line}`,
                          background: isSelected ? cyanSoft : undefined,
                        }}
                      >
                        <td className="py-2 pr-2 font-bold">
                          <button
                            type="button"
                            className="cursor-pointer bg-transparent p-0 text-left font-bold"
                            style={{ color: isSelected ? cyan : ink }}
                            onClick={() => setSelectedCubeId(cube.id)}
                          >
                            {cube.name}
                          </button>
                        </td>
                        <td className="py-2 pr-2 text-right tabular-nums">{formatRate(cube.fromSpecial.rare)}</td>
                        <td className="py-2 pr-2 text-right tabular-nums">{formatRate(cube.fromSpecial.epic)}</td>
                        <td className="py-2 pr-2 text-right tabular-nums">{formatRate(cube.fromSpecial.legendary)}</td>
                        <td className="py-2 pr-2 text-right tabular-nums">{formatRate(cube.fromRare.epic)}</td>
                        <td className="py-2 pr-2 text-right tabular-nums">{formatRate(cube.fromRare.legendary)}</td>
                        <td className="py-2 text-right font-bold tabular-nums" style={{ color: cyan }}>
                          {formatRate(cube.fromEpic.legendary)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {selectedCube && (
            <section
              className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
              style={{ border: `1px solid ${line}`, background: surface }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="m-0 text-base font-extrabold">跳框期望試算：{selectedCube.name}</h3>
                <div className="flex flex-wrap gap-1">
                  {UPGRADE_PATHS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={upgradePath === item.id}
                      className="rounded-lg px-2.5 py-1 text-xs font-bold"
                      style={{
                        border: `1px solid ${upgradePath === item.id ? cyan : line}`,
                        background: upgradePath === item.id ? cyanSoft : fill,
                        color: upgradePath === item.id ? cyan : ink,
                      }}
                      onClick={() => setUpgradePath(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {calc && calc.metrics ? (
                <div className="space-y-3">
                  <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="rounded-xl p-2.5" style={{ border: `1px solid ${line}`, background: elevated }}>
                      <div className="text-[11px]" style={{ color: muted }}>
                        單次跳框合計機率{calc.incPercent > 0 ? '（起始）' : ''}
                      </div>
                      <div className="mt-0.5 text-base font-extrabold tabular-nums" style={{ color: cyan }}>
                        {calc.basePercent.toFixed(2)}%
                      </div>
                      {calc.incPercent > 0 && (
                        <div className="text-[11px]" style={{ color: muted }}>每次 +{calc.incPercent}%</div>
                      )}
                    </div>
                    <div className="rounded-xl p-2.5" style={{ border: `1px solid ${line}`, background: elevated }}>
                      <div className="text-[11px]" style={{ color: muted }}>期望顆數</div>
                      <div className="mt-0.5 text-base font-extrabold tabular-nums">
                        {calc.metrics.expected.toFixed(1)} 顆
                      </div>
                    </div>
                    <div className="rounded-xl p-2.5" style={{ border: `1px solid ${line}`, background: elevated }}>
                      <div className="text-[11px]" style={{ color: muted }}>50%／90% 顆數</div>
                      <div className="mt-0.5 text-base font-extrabold tabular-nums">
                        {calc.metrics.p50} / {calc.metrics.p90} 顆
                      </div>
                    </div>
                    <div className="rounded-xl p-2.5" style={{ border: `1px solid ${line}`, background: elevated }}>
                      <div className="text-[11px]" style={{ color: muted }}>99% 顆數</div>
                      <div className="mt-0.5 text-base font-extrabold tabular-nums">
                        {calc.metrics.p99} 顆
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 rounded-xl px-3 py-2.5" style={{ border: `1px solid ${line}`, background: elevated }}>
                    <label className="flex items-center gap-2 text-xs font-bold sm:text-sm">
                      試算投入
                      <input
                        type="number"
                        min="0"
                        max="2000"
                        step="1"
                        inputMode="numeric"
                        aria-label="試算投入顆數"
                        value={drawsInput}
                        onChange={(event) => setDrawsInput(event.target.value)}
                        className="w-24 rounded-lg px-2.5 py-1.5 text-sm font-bold outline-none"
                        style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
                      />
                      顆
                    </label>
                    <span className="text-xs font-bold sm:text-sm" style={{ color: cyan }}>
                      至少跳框一次機率：{calc.metrics.chanceAtDraws.toFixed(2)}%
                    </span>
                  </div>
                </div>
              ) : (
                <p className="m-0 rounded-xl px-3 py-2 text-xs leading-relaxed" style={{ border: `1px solid ${line}`, background: elevated, color: muted }}>
                  此方塊在「{UPGRADE_PATHS.find((p) => p.id === upgradePath)?.label}」官方機率為 0.00%（不跳框）。
                </p>
              )}

              {selectedCube.notes.length > 0 && (
                <ul className="m-0 list-disc space-y-1 pl-5 text-xs leading-relaxed" style={{ color: muted }}>
                  {selectedCube.notes.map((note) => <li key={note}>{note}</li>)}
                </ul>
              )}

              {selectedCube.specialLineRuleSummary && (
                <p className="m-0 rounded-xl px-3 py-2 text-xs leading-relaxed" style={{ border: `1px solid ${line}`, background: elevated }}>
                  <strong>欄位等級套用規則：</strong>{selectedCube.specialLineRuleSummary}
                </p>
              )}

              {selectedCube.lineRules && (
                <div className="min-w-0 overflow-x-auto">
                  <table className="w-full min-w-[420px] border-collapse text-left text-xs">
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${line}`, color: muted }}>
                        <th className="py-1.5 pr-2 font-bold">裝備階級（第一排 100% 同階）</th>
                        <th className="py-1.5 pr-2 text-right font-bold">第二排同階／低階</th>
                        <th className="py-1.5 text-right font-bold">第三排同階／低階</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedCube.lineRules.map((rule) => (
                        <tr key={rule.tier} style={{ borderBottom: `1px solid ${line}` }}>
                          <td className="py-1.5 pr-2 font-bold">{rule.tier}</td>
                          <td className="py-1.5 pr-2 text-right tabular-nums">{rule.line2Same} / {rule.line2Lower}</td>
                          <td className="py-1.5 text-right tabular-nums">{rule.line3Same} / {rule.line3Lower}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {lineCategory && (
            <section
              className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
              style={{ border: `1px solid ${line}`, background: surface }}
            >
              <h3 className="m-0 text-base font-extrabold">各部位詞條出現機率查詢</h3>
              <p className="m-0 text-xs leading-relaxed" style={{ color: muted }}>
                機率為官方單排／單條出現率（四捨五入至小數點後兩位）；實際洗裝受排數等級套用規則及重複上限影響，請對照上方規則
              </p>

              <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-3">
                <label className="flex min-w-0 flex-col gap-1 text-xs font-bold">
                  潛能階級
                  <select
                    aria-label="潛能階級"
                    value={lineTier}
                    onChange={(event) => {
                      setLineTier(event.target.value);
                      setLineVisibleCount(LINE_PAGE_SIZE);
                    }}
                    className="min-h-10 w-full min-w-0 rounded-lg px-2.5 py-1.5 text-sm font-bold outline-none"
                    style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
                  >
                    <option value="all">全部</option>
                    {lineTierOptions.map((tier) => (
                      <option key={tier} value={tier}>{tier}</option>
                    ))}
                  </select>
                </label>
                <label className="flex min-w-0 flex-col gap-1 text-xs font-bold">
                  裝備分類
                  <select
                    aria-label="裝備分類"
                    value={lineCat}
                    onChange={(event) => {
                      setLineCat(event.target.value);
                      setLineVisibleCount(LINE_PAGE_SIZE);
                    }}
                    className="min-h-10 w-full min-w-0 rounded-lg px-2.5 py-1.5 text-sm font-bold outline-none"
                    style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
                  >
                    <option value="all">全部</option>
                    {lineCatOptions.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </label>
                <label className="flex min-w-0 flex-col gap-1 text-xs font-bold">
                  關鍵字搜尋
                  <input
                    type="search"
                    aria-label="關鍵字搜尋詞條、部位或類型"
                    placeholder="詞條、部位或類型"
                    value={lineQuery}
                    onChange={(event) => {
                      setLineQuery(event.target.value);
                      setLineVisibleCount(LINE_PAGE_SIZE);
                    }}
                    className="min-h-10 w-full min-w-0 rounded-lg px-2.5 py-1.5 text-sm font-bold outline-none"
                    style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
                  />
                </label>
              </div>

              <p className="m-0 text-xs" style={{ color: muted }}>
                顯示 {visibleLineRows.length} / {filteredLineRows.length} 筆
              </p>

              <div className="min-w-0 overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${line}`, color: muted }}>
                      <th className="py-2 pr-2 font-bold whitespace-nowrap">階級</th>
                      <th className="py-2 pr-2 font-bold">部位</th>
                      <th className="py-2 pr-2 font-bold">詞條</th>
                      <th className="py-2 pr-2 font-bold whitespace-nowrap">類型</th>
                      {lineRateColumns.map((column) => (
                        <th key={column.key} className="py-2 pr-2 text-right font-bold whitespace-nowrap">
                          {column.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleLineRows.length === 0 ? (
                      <tr>
                        <td
                          className="py-3 text-xs"
                          colSpan={4 + lineRateColumns.length}
                          style={{ color: muted }}
                        >
                          沒有符合條件的詞條
                        </td>
                      </tr>
                    ) : (
                      visibleLineRows.map((row, index) => (
                        <tr
                          key={`${row.tier}-${row.cat}-${row.slot}-${row.opt}-${row.type}-${index}`}
                          style={{ borderBottom: `1px solid ${line}` }}
                        >
                          <td className="py-2 pr-2 font-bold whitespace-nowrap">{row.tier}</td>
                          <td className="max-w-[12rem] py-2 pr-2 break-words sm:max-w-[16rem]">{row.slot}</td>
                          <td className="py-2 pr-2 break-words">{row.opt}</td>
                          <td className="py-2 pr-2 whitespace-nowrap">{row.type}</td>
                          {lineRateColumns.map((column) => (
                            <td
                              key={column.key}
                              className="py-2 pr-2 text-right font-bold tabular-nums whitespace-nowrap"
                              style={{ color: cyan }}
                            >
                              {row.rates[column.key] ?? '—'}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {hasMoreLineRows && (
                <button
                  type="button"
                  className="min-h-10 rounded-xl px-3 py-1.5 text-xs font-bold sm:text-sm"
                  style={{ border: `1px solid ${line}`, background: fill, color: cyan }}
                  onClick={() => setLineVisibleCount((count) => count + LINE_PAGE_SIZE)}
                >
                  顯示更多
                </button>
              )}
            </section>
          )}
        </>
      )}

      <section
        className="min-w-0 space-y-1.5 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <h3 className="m-0 text-sm font-extrabold">未收錄項目（官方未完整公布）</h3>
        <ul className="m-0 list-disc space-y-1 pl-5 text-xs leading-relaxed" style={{ color: muted }}>
          {UNPUBLISHED_CUBE_EXCLUSIONS.map((item) => <li key={item}>{item}</li>)}
        </ul>
      </section>
    </section>
  );
}
