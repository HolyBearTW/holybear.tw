import React, { useMemo, useState } from 'react';
import { HEXA_SETTINGS } from '../services/hexaProgress';
import './modals.css';

type HexaCoreKey = keyof typeof HEXA_SETTINGS;

const CORE_TABS: Array<{ key: HexaCoreKey; label: string; hint: string }> = [
  { key: 'SKILL', label: '技能核心', hint: 'Lv.1–30；0→1 為 0' },
  { key: 'MASTERY', label: '精通核心', hint: 'Lv.1–30' },
  { key: 'ENHANCEMENT', label: '強化核心', hint: 'Lv.1–30' },
  { key: 'COMMON', label: '共用核心 I／II', hint: '雅努斯／赫卡忒' },
  { key: 'COMMON_3', label: '共用核心 III', hint: '第三共通技' },
];

const THRESHOLD_LEVELS = new Set([10, 20, 30]);
const SOURCE_NOTE = '依站內已核實台服 HEXA 分級消耗表顯示；未收錄第 3 技能核心等尚未公布之消耗表';
const OFFICIAL_SOURCE = 'https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=9913';

const ink = 'var(--mm-ink, var(--dash-ink, #16323d))';
const muted = 'var(--mm-muted, var(--dash-muted, #47626d))';
const cyan = 'var(--mm-cyan, var(--dash-cyan, #00687c))';
const line = 'var(--mm-line, var(--dash-line, #08697d33))';
const fill = 'var(--mm-surface-sub, var(--dash-fill, #e8f5f7))';
const surface = 'var(--mm-surface, var(--vp-c-bg, #f7fcfc))';
const elevated = 'var(--mm-surface-elevated, #ffffff)';
const cyanSoft = 'var(--mm-cyan-soft, var(--dash-glow, #dff4f7))';
const amber = 'var(--mm-warn, var(--dash-amber, #934900))';
const warnBg = 'var(--mm-warn-bg, #fef6e4)';
const inputBg = 'var(--mm-input-bg, var(--dash-fill, #ffffff))';

const formatNumber = (value: number) => value.toLocaleString('zh-TW');

const sumSlice = (values: readonly number[], from: number, to: number) =>
  values.slice(from, to).reduce((total, value) => total + value, 0);

export default function HexaTableTool() {
  const [coreKey, setCoreKey] = useState<HexaCoreKey>('SKILL');
  const [fromLevel, setFromLevel] = useState(0);
  const [toLevel, setToLevel] = useState(30);

  const setting = HEXA_SETTINGS[coreKey];
  const activeTab = CORE_TABS.find((tab) => tab.key === coreKey) ?? CORE_TABS[0];

  const rows = useMemo(() => {
    let cumulativeFragments = 0;
    let cumulativeErda = 0;
    return setting.costs.map((fragments, index) => {
      const erda = setting.erdaCosts[index] ?? 0;
      cumulativeFragments += fragments;
      cumulativeErda += erda;
      const to = index + 1;
      return {
        from: index,
        to,
        fragments,
        erda,
        cumulativeFragments,
        cumulativeErda,
        threshold: THRESHOLD_LEVELS.has(to),
      };
    });
  }, [setting]);

  const rangeFragments = sumSlice(setting.costs, fromLevel, toLevel);
  const rangeErda = sumSlice(setting.erdaCosts, fromLevel, toLevel);
  const rangeValid = fromLevel < toLevel;

  const changeFrom = (next: number) => {
    setFromLevel(next);
    if (next >= toLevel) setToLevel(Math.min(30, next + 1));
  };

  const changeTo = (next: number) => {
    setToLevel(next);
    if (next <= fromLevel) setFromLevel(Math.max(0, next - 1));
  };

  return (
    <section
      className="w-full space-y-4"
      style={{ color: ink }}
      aria-labelledby="hexa-table-tool-title"
    >
      <header className="space-y-1">
        <h2 id="hexa-table-tool-title" className="text-lg font-extrabold tracking-tight sm:text-xl">
          HEXA 消耗查表
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: muted }}>
          查詢台服已核實的五類核心分級消耗，並試算任意等級區間所需的靈魂艾爾達碎片與靈魂艾爾達。
        </p>
      </header>

      <div
        role="tablist"
        aria-label="核心分類"
        className="flex flex-wrap gap-1.5"
      >
        {CORE_TABS.map((tab) => {
          const selected = tab.key === coreKey;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              id={`hexa-tab-${tab.key}`}
              aria-controls="hexa-table-panel"
              className="min-h-10 rounded-xl px-3 py-2 text-left text-sm font-bold transition"
              style={{
                border: `1px solid ${selected ? cyan : line}`,
                background: selected ? cyanSoft : fill,
                color: selected ? cyan : ink,
              }}
              onClick={() => setCoreKey(tab.key)}
            >
              <span className="block leading-tight">{tab.label}</span>
              <span className="mt-0.5 block text-[11px] font-medium" style={{ color: selected ? cyan : muted }}>
                {tab.hint}
              </span>
            </button>
          );
        })}
      </div>

      <div
        id="hexa-table-panel"
        role="tabpanel"
        aria-labelledby={`hexa-tab-${coreKey}`}
        className="space-y-4"
      >
        <section
          className="space-y-3 rounded-2xl p-3 sm:p-4"
          style={{ border: `1px solid ${line}`, background: surface }}
        >
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold">區間試算</h3>
              <p className="text-xs" style={{ color: muted }}>
                {activeTab.label}
                {coreKey === 'COMMON' ? '（雅努斯／赫卡忒）' : ''}
                {' · '}
                {activeTab.hint}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                [0, 10],
                [0, 20],
                [0, 30],
                [10, 20],
                [20, 30],
              ] as const).map(([from, to]) => (
                <button
                  key={`${from}-${to}`}
                  type="button"
                  className="rounded-lg px-2 py-1 text-xs font-bold"
                  style={{
                    border: `1px solid ${fromLevel === from && toLevel === to ? cyan : line}`,
                    background: fromLevel === from && toLevel === to ? cyanSoft : fill,
                    color: fromLevel === from && toLevel === to ? cyan : ink,
                  }}
                  onClick={() => {
                    setFromLevel(from);
                    setToLevel(to);
                  }}
                >
                  {from}→{to}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 min-[375px]:grid-cols-2">
            <label className="block text-sm font-bold">
              起始等級
              <select
                className="mt-1 block w-full rounded-xl px-3 py-2.5 text-base font-semibold outline-none"
                style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
                value={fromLevel}
                onChange={(event) => changeFrom(Number(event.target.value))}
              >
                {Array.from({ length: 30 }, (_, level) => (
                  <option key={level} value={level}>Lv.{level}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-bold">
              目標等級
              <select
                className="mt-1 block w-full rounded-xl px-3 py-2.5 text-base font-semibold outline-none"
                style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
                value={toLevel}
                onChange={(event) => changeTo(Number(event.target.value))}
              >
                {Array.from({ length: 30 }, (_, index) => {
                  const level = index + 1;
                  return <option key={level} value={level}>Lv.{level}</option>;
                })}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2 min-[375px]:grid-cols-2">
            <output
              className="rounded-xl px-3 py-3"
              style={{ background: fill, border: `1px solid ${line}` }}
            >
              <span className="block text-xs font-semibold" style={{ color: muted }}>靈魂艾爾達碎片</span>
              <strong className="mt-1 block text-xl tabular-nums" style={{ color: cyan }}>
                {rangeValid ? formatNumber(rangeFragments) : '—'}
              </strong>
            </output>
            <output
              className="rounded-xl px-3 py-3"
              style={{ background: fill, border: `1px solid ${line}` }}
            >
              <span className="block text-xs font-semibold" style={{ color: muted }}>靈魂艾爾達</span>
              <strong className="mt-1 block text-xl tabular-nums" style={{ color: cyan }}>
                {rangeValid ? formatNumber(rangeErda) : '—'}
              </strong>
            </output>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: muted }}>
            合計 Lv.{fromLevel} 升至 Lv.{toLevel} 所需素材。
            {coreKey === 'SKILL' ? ' 技能核心 0→1 消耗為 0。' : ''}
          </p>
        </section>

        <section
          className="overflow-hidden rounded-2xl"
          style={{ border: `1px solid ${line}`, background: surface }}
        >
          <div className="space-y-1 px-3 py-3 sm:px-4" style={{ borderBottom: `1px solid ${line}` }}>
            <h3 className="text-base font-extrabold">分級消耗表</h3>
            <p className="text-xs leading-relaxed" style={{ color: muted }}>
              列出 Lv.0→1 至 Lv.29→30 的單級消耗與自 Lv.0 起的累計消耗。標示 10／20／30 為關鍵門檻；目前選取區間會高亮。
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-left text-xs sm:text-sm">
              <caption
                className="px-3 py-2 text-left text-xs font-semibold"
                style={{ color: muted, captionSide: 'top' }}
              >
                {activeTab.label}：單級消耗與自 Lv.0 起累計
              </caption>
              <thead>
                <tr style={{ background: fill, color: muted }}>
                  <th scope="col" className="whitespace-nowrap px-2 py-2 font-bold sm:px-3">等級</th>
                  <th scope="col" className="whitespace-nowrap px-2 py-2 text-right font-bold sm:px-3">單級碎片</th>
                  <th scope="col" className="whitespace-nowrap px-2 py-2 text-right font-bold sm:px-3">單級艾爾達</th>
                  <th scope="col" className="whitespace-nowrap px-2 py-2 text-right font-bold sm:px-3">累計碎片</th>
                  <th scope="col" className="whitespace-nowrap px-2 py-2 text-right font-bold sm:px-3">累計艾爾達</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const inRange = row.from >= fromLevel && row.to <= toLevel;
                  return (
                    <tr
                      key={row.to}
                      style={{
                        background: inRange ? cyanSoft : row.threshold ? warnBg : elevated,
                        color: ink,
                        borderTop: `1px solid ${line}`,
                      }}
                    >
                      <th scope="row" className="whitespace-nowrap px-2 py-2 font-bold sm:px-3">
                        <span>Lv.{row.from}→{row.to}</span>
                        {row.threshold && (
                          <span
                            className="ml-1.5 inline-block rounded-md px-1.5 py-0.5 text-[10px] font-extrabold"
                            style={{ color: amber, border: `1px solid ${line}` }}
                          >
                            {row.to} 門檻
                          </span>
                        )}
                      </th>
                      <td className="px-2 py-2 text-right tabular-nums sm:px-3">{formatNumber(row.fragments)}</td>
                      <td className="px-2 py-2 text-right tabular-nums sm:px-3">{formatNumber(row.erda)}</td>
                      <td className="px-2 py-2 text-right tabular-nums font-semibold sm:px-3">{formatNumber(row.cumulativeFragments)}</td>
                      <td className="px-2 py-2 text-right tabular-nums font-semibold sm:px-3">{formatNumber(row.cumulativeErda)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <p className="text-xs leading-relaxed" style={{ color: muted }}>
        {SOURCE_NOTE}
        {' '}
        資料來源：
        <a
          href={OFFICIAL_SOURCE}
          target="_blank"
          rel="noreferrer"
          className="font-semibold underline underline-offset-2"
          style={{ color: cyan }}
        >
          台服 HEXA 分級消耗表
        </a>
        。
      </p>
    </section>
  );
}
