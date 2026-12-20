import React, { useMemo, useState } from 'react';
import { ExternalLink, Sparkles } from 'lucide-react';
import officialAuraAndExtras from '../data/officialAuraAndExtras.json';
import './modals.css';

type TabId = 'flame' | 'aura' | 'pet' | 'totem' | 'levelLimit';

interface AuraTierUp {
  from: string;
  stay: string;
  up: string;
  to: string;
}

interface AuraLine {
  tier: string;
  stat: string;
  line1: string;
  line2: string;
  line3: string;
}

interface TotemRow {
  region: string;
  expBonus: string;
  rate: string;
}

interface LevelLimitRow {
  source: string;
  tier: string;
  category: string;
  slot: string;
  option: string;
  minLevel: number;
}

interface OfficialAuraAndExtras {
  aura: {
    sourceUrl: string;
    tierUp: AuraTierUp[];
    lines: AuraLine[];
  };
  totem: {
    sourceUrl: string;
    updatedAt: string;
    rows: TotemRow[];
  };
  levelLimits: LevelLimitRow[];
  levelLimitUpdatedAt: string;
}

const DATA = officialAuraAndExtras as OfficialAuraAndExtras;

const FLAME_SOURCE_URL = 'https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=8389';
const PET_SOURCE_URL = 'https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=8424';
const LEVEL_LIMIT_SOURCE_URL = 'https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=12246';

const TABS: ReadonlyArray<{ id: TabId; label: string; sourceUrl: string }> = [
  { id: 'flame', label: '星火附加屬性', sourceUrl: FLAME_SOURCE_URL },
  { id: 'aura', label: '魔法靈氣', sourceUrl: DATA.aura.sourceUrl },
  { id: 'pet', label: '寵物強化箱', sourceUrl: PET_SOURCE_URL },
  { id: 'totem', label: '圖騰屬性卷軸', sourceUrl: DATA.totem.sourceUrl },
  { id: 'levelLimit', label: '裝備潛能等級限制', sourceUrl: LEVEL_LIMIT_SOURCE_URL },
];

const FLAME_LEVEL_RATES: ReadonlyArray<{
  name: string;
  rates: readonly [string, string, string, string, string];
}> = [
  { name: '強力的輪迴星火', rates: ['50%', '30%', '20%', '0%', '0%'] },
  { name: '永遠的輪迴星火', rates: ['44.44%', '33.33%', '22.22%', '0%', '0%'] },
  { name: '覺醒的輪迴星火(一般裝備)', rates: ['97.36%', '1.50%', '0.58%', '0.33%', '0.23%'] },
  { name: '覺醒的暗黑輪迴星火(一般裝備)', rates: ['0.00%', '85.00%', '13.00%', '1.50%', '0.50%'] },
];

const FLAME_BOSS_NOTE =
  '覺醒的輪迴星火、覺醒的暗黑輪迴星火在 BOSS 裝備，會從決定的等級 +2 等級進行計算來作為 3~7 等級。';

const FLAME_COUNT_RATES: ReadonlyArray<{
  kind: string;
  rates: readonly [string, string, string, string];
}> = [
  { kind: '一般裝備', rates: ['40%', '40%', '15%', '5%'] },
  { kind: 'Boss裝備', rates: ['0%', '0%', '0%', '100%'] },
];

const FLAME_WEAPON_STATS: readonly string[] = [
  'STR',
  'DEX',
  'INT',
  'LUK',
  'STR+DEX',
  'STR+INT',
  'STR+LUK',
  'DEX+INT',
  'DEX+LUK',
  'INT+LUK',
  '最大 HP',
  '最大 MP',
  '穿戴等級減少',
  '防禦力',
  '攻擊力',
  '魔力',
  '攻擊BOSS怪物時傷害%',
  '傷害%',
  '全屬性%',
];

const FLAME_OTHER_STATS: readonly string[] = [
  'STR',
  'DEX',
  'INT',
  'LUK',
  'STR+DEX',
  'STR+INT',
  'STR+LUK',
  'DEX+INT',
  'DEX+LUK',
  'INT+LUK',
  '最大 HP',
  '最大 MP',
  '穿戴等級減少',
  '防禦力',
  '攻擊力',
  '魔力',
  '移動速度',
  '跳躍力',
  '全屬性%',
];

const PET_RATES: ReadonlyArray<{ option: string; rate: string }> = [
  { option: '攻擊力/魔力', rate: '20%' },
  { option: '攻擊BOSS怪物時傷害增加%', rate: '15%' },
  { option: '無視怪物防禦率%', rate: '15%' },
  { option: '暴擊機率%', rate: '20%' },
  { option: '提升最大HP/MP%', rate: '20%' },
  { option: '獲得經驗值%', rate: '10%' },
];

const AURA_TIERS = ['全部階段', '1階段', '2階段', '3階段', '4階段'] as const;
const TOTEM_REGIONS = [
  '全部地區',
  '賽爾尼溫',
  '阿爾克斯',
  '奧迪溫',
  '桃源境',
  '阿爾特利亞',
  '卡爾西溫',
  '塔拉哈特',
] as const;

const LEVEL_LIMIT_SOURCES = ['全部來源', '商城主潛', '附加潛能', '工匠／名匠'] as const;
const LEVEL_LIMIT_TIERS = ['全部等級', '特殊等級', '稀有等級', '罕見等級', '傳說等級'] as const;

const ink = 'var(--mm-ink, var(--dash-ink, #16323d))';
const muted = 'var(--mm-muted, var(--dash-muted, #47626d))';
const cyan = 'var(--mm-cyan, var(--dash-cyan, #00687c))';
const line = 'var(--mm-line, var(--dash-line, #08697d33))';
const fill = 'var(--mm-surface-sub, var(--dash-fill, #e8f5f7))';
const surface = 'var(--mm-surface, var(--vp-c-bg, #f7fcfc))';
const elevated = 'var(--mm-surface-elevated, #ffffff)';
const cyanSoft = 'var(--mm-cyan-soft, var(--dash-glow, #dff4f7))';
const inputBg = 'var(--mm-input-bg, var(--dash-fill, #ffffff))';

function matchesKeyword(haystack: string, keyword: string): boolean {
  if (!keyword) return true;
  return haystack.toLowerCase().includes(keyword);
}

function SourceLink({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-9 max-w-full items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold no-underline"
      style={{ border: `1px solid ${line}`, background: fill, color: cyan }}
    >
      官方來源頁
      <ExternalLink size={12} aria-hidden="true" />
    </a>
  );
}

function FilterSelect({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-bold" htmlFor={id}>
      <span style={{ color: muted }}>{label}</span>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-10 w-full min-w-0 rounded-xl px-2.5 py-1.5 text-sm font-bold outline-none"
        style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function SearchField({
  id,
  label,
  value,
  placeholder,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 flex-[2] flex-col gap-1 text-xs font-bold" htmlFor={id}>
      <span style={{ color: muted }}>{label}</span>
      <input
        id={id}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-10 w-full min-w-0 rounded-xl px-2.5 py-1.5 text-sm outline-none"
        style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
      />
    </label>
  );
}

function EmptyResult({ text }: { text: string }) {
  return (
    <p
      className="m-0 rounded-xl px-3 py-2 text-xs leading-relaxed"
      style={{ border: `1px solid ${line}`, background: elevated, color: muted }}
    >
      {text}
    </p>
  );
}

function FlamePanel() {
  return (
    <div className="min-w-0 space-y-3">
      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <h3 className="m-0 text-base font-extrabold">附加屬性等級設定機率</h3>
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid ${line}`, color: muted }}>
                <th className="py-2 pr-3 font-bold">星火</th>
                <th className="py-2 pr-2 text-right font-bold">1等級</th>
                <th className="py-2 pr-2 text-right font-bold">2等級</th>
                <th className="py-2 pr-2 text-right font-bold">3等級</th>
                <th className="py-2 pr-2 text-right font-bold">4等級</th>
                <th className="py-2 text-right font-bold">5等級</th>
              </tr>
            </thead>
            <tbody>
              {FLAME_LEVEL_RATES.map((row) => (
                <tr key={row.name} style={{ borderBottom: `1px solid ${line}` }}>
                  <td className="py-2 pr-3 font-bold">{row.name}</td>
                  {row.rates.map((rate, index) => (
                    <td
                      key={`${row.name}-${index}`}
                      className={`py-2 text-right tabular-nums ${index === 4 ? '' : 'pr-2'} ${index === 0 ? 'font-bold' : ''}`}
                      style={index === 0 ? { color: cyan } : undefined}
                    >
                      {rate}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p
          className="m-0 rounded-xl px-3 py-2 text-xs leading-relaxed"
          style={{ border: `1px solid ${line}`, background: elevated }}
        >
          <strong>官方備註：</strong>
          {FLAME_BOSS_NOTE}
        </p>
      </section>

      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <h3 className="m-0 text-base font-extrabold">附加屬性數量設定機率</h3>
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[360px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid ${line}`, color: muted }}>
                <th className="py-2 pr-3 font-bold">裝備類型</th>
                <th className="py-2 pr-2 text-right font-bold">1個</th>
                <th className="py-2 pr-2 text-right font-bold">2個</th>
                <th className="py-2 pr-2 text-right font-bold">3個</th>
                <th className="py-2 text-right font-bold">4個</th>
              </tr>
            </thead>
            <tbody>
              {FLAME_COUNT_RATES.map((row) => (
                <tr key={row.kind} style={{ borderBottom: `1px solid ${line}` }}>
                  <td className="py-2 pr-3 font-bold">{row.kind}</td>
                  {row.rates.map((rate, index) => (
                    <td
                      key={`${row.kind}-${index}`}
                      className={`py-2 text-right tabular-nums ${index === 3 ? '' : 'pr-2'}`}
                    >
                      {rate}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <h3 className="m-0 text-base font-extrabold">各裝備類別屬性種類</h3>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="min-w-0 rounded-xl p-3" style={{ border: `1px solid ${line}`, background: elevated }}>
            <h4 className="m-0 mb-2 text-sm font-extrabold">武器</h4>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {FLAME_WEAPON_STATS.map((stat) => (
                <li
                  key={`weapon-${stat}`}
                  className="rounded-lg px-2 py-1 text-xs font-bold"
                  style={{ border: `1px solid ${line}`, background: fill, color: ink }}
                >
                  {stat}
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 rounded-xl p-3" style={{ border: `1px solid ${line}`, background: elevated }}>
            <h4 className="m-0 mb-2 text-sm font-extrabold">其他裝備</h4>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {FLAME_OTHER_STATS.map((stat) => (
                <li
                  key={`other-${stat}`}
                  className="rounded-lg px-2 py-1 text-xs font-bold"
                  style={{ border: `1px solid ${line}`, background: fill, color: ink }}
                >
                  {stat}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

function AuraPanel() {
  const [tier, setTier] = useState<(typeof AURA_TIERS)[number]>('全部階段');
  const [keyword, setKeyword] = useState('');

  const filteredLines = useMemo(() => {
    const needle = keyword.trim().toLowerCase();
    return DATA.aura.lines.filter((row) => {
      if (tier !== '全部階段' && row.tier !== tier) return false;
      return matchesKeyword(`${row.tier} ${row.stat} ${row.line1} ${row.line2} ${row.line3}`, needle);
    });
  }, [keyword, tier]);

  return (
    <div className="min-w-0 space-y-3">
      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <h3 className="m-0 text-base font-extrabold">等級上升機率</h3>
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[360px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid ${line}`, color: muted }}>
                <th className="py-2 pr-3 font-bold">目前階段</th>
                <th className="py-2 pr-3 text-right font-bold">維持</th>
                <th className="py-2 pr-3 text-right font-bold">上升</th>
                <th className="py-2 font-bold">上升後</th>
              </tr>
            </thead>
            <tbody>
              {DATA.aura.tierUp.map((row) => (
                <tr key={`${row.from}-${row.to}`} style={{ borderBottom: `1px solid ${line}` }}>
                  <td className="py-2 pr-3 font-bold">
                    {row.from.replace('階段', '')}→{row.to.replace('階段', '')}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{row.stay}</td>
                  <td className="py-2 pr-3 text-right font-bold tabular-nums" style={{ color: cyan }}>
                    {row.up}
                  </td>
                  <td className="py-2">{row.to}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <h3 className="m-0 text-base font-extrabold">1–4 階段詞條</h3>
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
          <FilterSelect
            id="aura-tier-filter"
            label="篩選階段"
            value={tier}
            options={AURA_TIERS}
            onChange={(value) => setTier(value as (typeof AURA_TIERS)[number])}
          />
          <SearchField
            id="aura-keyword-search"
            label="關鍵字搜尋"
            value={keyword}
            placeholder="搜尋詞條，例如 STR、攻擊力"
            onChange={setKeyword}
          />
        </div>
        {filteredLines.length === 0 ? (
          <EmptyResult text="沒有符合目前篩選條件的官方詞條。" />
        ) : (
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr style={{ borderBottom: `1px solid ${line}`, color: muted }}>
                  <th className="py-2 pr-3 font-bold">階段</th>
                  <th className="py-2 pr-3 font-bold">詞條</th>
                  <th className="py-2 pr-2 text-right font-bold">第一排</th>
                  <th className="py-2 pr-2 text-right font-bold">第二排</th>
                  <th className="py-2 text-right font-bold">第三排</th>
                </tr>
              </thead>
              <tbody>
                {filteredLines.map((row, index) => (
                  <tr key={`${row.tier}-${row.stat}-${index}`} style={{ borderBottom: `1px solid ${line}` }}>
                    <td className="py-2 pr-3 font-bold">{row.tier}</td>
                    <td className="py-2 pr-3">{row.stat}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{row.line1}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{row.line2}</td>
                    <td className="py-2 text-right font-bold tabular-nums" style={{ color: cyan }}>
                      {row.line3}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="m-0 text-xs" style={{ color: muted }}>
          顯示 {filteredLines.length} / {DATA.aura.lines.length} 筆官方詞條。
        </p>
      </section>
    </div>
  );
}

function PetPanel() {
  return (
    <section
      className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
      style={{ border: `1px solid ${line}`, background: surface }}
    >
      <h3 className="m-0 text-base font-extrabold">寵物強化箱出現機率</h3>
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[280px] border-collapse text-left text-xs sm:text-sm">
          <thead>
            <tr style={{ borderBottom: `1px solid ${line}`, color: muted }}>
              <th className="py-2 pr-3 font-bold">屬性</th>
              <th className="py-2 text-right font-bold">機率</th>
            </tr>
          </thead>
          <tbody>
            {PET_RATES.map((row) => (
              <tr key={row.option} style={{ borderBottom: `1px solid ${line}` }}>
                <td className="py-2 pr-3 font-bold">{row.option}</td>
                <td className="py-2 text-right font-bold tabular-nums" style={{ color: cyan }}>
                  {row.rate}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function TotemPanel() {
  const [region, setRegion] = useState<(typeof TOTEM_REGIONS)[number]>('全部地區');

  const filteredRows = useMemo(() => {
    if (region === '全部地區') return DATA.totem.rows;
    return DATA.totem.rows.filter((row) => row.region === region);
  }, [region]);

  return (
    <section
      className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
      style={{ border: `1px solid ${line}`, background: surface }}
    >
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 text-base font-extrabold">挑戰者的圖騰屬性卷軸</h3>
        <span className="text-xs" style={{ color: muted }}>
          更新日期 {DATA.totem.updatedAt}
        </span>
      </div>
      <FilterSelect
        id="totem-region-filter"
        label="篩選地區"
        value={region}
        options={TOTEM_REGIONS}
        onChange={(value) => setRegion(value as (typeof TOTEM_REGIONS)[number])}
      />
      {filteredRows.length === 0 ? (
        <EmptyResult text="沒有符合目前地區的官方資料。" />
      ) : (
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[280px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid ${line}`, color: muted }}>
                <th className="py-2 pr-3 font-bold">地區</th>
                <th className="py-2 pr-3 text-right font-bold">經驗值上升量</th>
                <th className="py-2 text-right font-bold">機率</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row, index) => (
                <tr key={`${row.region}-${row.expBonus}-${index}`} style={{ borderBottom: `1px solid ${line}` }}>
                  <td className="py-2 pr-3 font-bold">{row.region}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{row.expBonus}</td>
                  <td className="py-2 text-right font-bold tabular-nums" style={{ color: cyan }}>
                    {row.rate}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="m-0 text-xs" style={{ color: muted }}>
        顯示 {filteredRows.length} / {DATA.totem.rows.length} 筆官方資料。
      </p>
    </section>
  );
}

function LevelLimitPanel() {
  const [source, setSource] = useState<(typeof LEVEL_LIMIT_SOURCES)[number]>('全部來源');
  const [tier, setTier] = useState<(typeof LEVEL_LIMIT_TIERS)[number]>('全部等級');
  const [keyword, setKeyword] = useState('');

  const filteredRows = useMemo(() => {
    const needle = keyword.trim().toLowerCase();
    return DATA.levelLimits.filter((row) => {
      if (source !== '全部來源' && row.source !== source) return false;
      if (tier !== '全部等級' && row.tier !== tier) return false;
      return matchesKeyword(
        `${row.source} ${row.tier} ${row.category} ${row.slot} ${row.option} ${row.minLevel}`,
        needle,
      );
    });
  }, [keyword, source, tier]);

  return (
    <section
      className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
      style={{ border: `1px solid ${line}`, background: surface }}
    >
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 text-base font-extrabold">裝備潛能詞條最低裝備等級</h3>
        <span className="text-xs" style={{ color: muted }}>
          更新日期 {DATA.levelLimitUpdatedAt}
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
        <FilterSelect
          id="level-limit-source-filter"
          label="來源"
          value={source}
          options={LEVEL_LIMIT_SOURCES}
          onChange={(value) => setSource(value as (typeof LEVEL_LIMIT_SOURCES)[number])}
        />
        <FilterSelect
          id="level-limit-tier-filter"
          label="等級"
          value={tier}
          options={LEVEL_LIMIT_TIERS}
          onChange={(value) => setTier(value as (typeof LEVEL_LIMIT_TIERS)[number])}
        />
        <SearchField
          id="level-limit-keyword-search"
          label="關鍵字搜尋"
          value={keyword}
          placeholder="搜尋詞條、部位或類別"
          onChange={setKeyword}
        />
      </div>
      {filteredRows.length === 0 ? (
        <EmptyResult text="沒有符合目前篩選條件的官方等級限制。" />
      ) : (
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid ${line}`, color: muted }}>
                <th className="py-2 pr-2 font-bold">來源</th>
                <th className="py-2 pr-2 font-bold">潛能等級</th>
                <th className="py-2 pr-2 font-bold">類別</th>
                <th className="py-2 pr-2 font-bold">部位</th>
                <th className="py-2 pr-2 font-bold">詞條</th>
                <th className="py-2 text-right font-bold">最低裝備等級</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row, index) => (
                <tr
                  key={`${row.source}-${row.tier}-${row.slot}-${row.option}-${row.minLevel}-${index}`}
                  style={{ borderBottom: `1px solid ${line}` }}
                >
                  <td className="py-2 pr-2 font-bold">{row.source}</td>
                  <td className="py-2 pr-2">{row.tier}</td>
                  <td className="py-2 pr-2">{row.category}</td>
                  <td className="max-w-[180px] py-2 pr-2 break-words">{row.slot}</td>
                  <td className="max-w-[220px] py-2 pr-2 break-words">{row.option}</td>
                  <td className="py-2 text-right font-bold tabular-nums" style={{ color: cyan }}>
                    {row.minLevel}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="m-0 text-xs" style={{ color: muted }}>
        顯示 {filteredRows.length} / {DATA.levelLimits.length} 筆官方等級限制。
      </p>
    </section>
  );
}

export default function OfficialExtrasTool() {
  const [tab, setTab] = useState<TabId>('flame');
  const activeTab = TABS.find((item) => item.id === tab) ?? TABS[0];

  return (
    <section
      aria-labelledby="official-extras-tool-title"
      className="box-border w-full max-w-full min-w-0 space-y-4 overflow-x-hidden p-0 text-sm"
      style={{ color: ink }}
    >
      <header className="min-w-0 space-y-1">
        <h2
          id="official-extras-tool-title"
          className="m-0 flex min-w-0 items-center gap-2 text-lg font-extrabold tracking-tight sm:text-xl"
        >
          <Sparkles size={20} aria-hidden="true" style={{ color: cyan }} />
          官方機率百科
        </h2>
        <p className="m-0 text-xs leading-relaxed sm:text-sm" style={{ color: muted }}>
          完整轉錄台服官方 beanfun 公開數值，純前端查表，資料皆來自官方頁面。
        </p>
      </header>

      <div className="flex min-w-0 flex-wrap items-center gap-1.5" role="tablist" aria-label="官方機率百科分頁">
        {TABS.map((item) => {
          const active = item.id === tab;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              className="min-h-10 max-w-full rounded-xl px-3 py-1.5 text-xs font-bold sm:text-sm"
              style={{
                border: `1px solid ${active ? cyan : line}`,
                background: active ? cyanSoft : fill,
                color: active ? cyan : ink,
              }}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          );
        })}
        <div className="ml-auto">
          <SourceLink href={activeTab.sourceUrl} />
        </div>
      </div>

      {tab === 'flame' && <FlamePanel />}
      {tab === 'aura' && <AuraPanel />}
      {tab === 'pet' && <PetPanel />}
      {tab === 'totem' && <TotemPanel />}
      {tab === 'levelLimit' && <LevelLimitPanel />}
    </section>
  );
}
