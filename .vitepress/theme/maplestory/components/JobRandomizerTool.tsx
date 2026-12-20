import React, { useEffect, useMemo, useState } from 'react';
import { Dices, History, RotateCcw, Search, Trash2 } from 'lucide-react';
import {
  JOB_ARTWORK_MAPPING,
  normalizeJobArtworkName,
  resolveJobArtworkUrl,
} from '../jobArtwork';
import './modals.css';

const HISTORY_KEY = 'maple:job-randomizer-history';
const MAX_HISTORY = 40;
const DRAW_COUNTS = [1, 3, 5, 6] as const;

/** 站內 jobArtwork 已收錄的搜尋別名，僅用於關鍵字比對。 */
const JOB_SEARCH_ALIASES: Record<string, string[]> = {
  '大魔導士（冰、雷）': ['冰雷', '大魔導士冰雷'],
  '大魔導士（火、毒）': ['火毒', '大魔導士火毒'],
  菈菈: ['拉拉'],
  惡魔復仇者: ['da', 'DA'],
  傑諾: ['xenon', 'Xenon'],
  蕾媞: ['lethe', 'Lethe'],
};

type DrawCount = (typeof DRAW_COUNTS)[number];

interface JobEntry {
  name: string;
  searchTerms: string[];
}

interface HistoryRecord {
  id: string;
  at: number;
  count: DrawCount;
  unique: boolean;
  jobs: string[];
}

const ALL_JOBS: JobEntry[] = Object.keys(JOB_ARTWORK_MAPPING).map((name) => ({
  name,
  searchTerms: [name, ...(JOB_SEARCH_ALIASES[name] ?? [])].map(normalizeJobArtworkName),
}));

const JOB_NAME_SET = new Set(ALL_JOBS.map((job) => job.name));

const ink = 'var(--mm-ink, var(--dash-ink, #16323d))';
const muted = 'var(--mm-muted, var(--dash-muted, #47626d))';
const cyan = 'var(--mm-cyan, var(--dash-cyan, #00687c))';
const line = 'var(--mm-line, var(--dash-line, #08697d33))';
const fill = 'var(--mm-surface-sub, var(--dash-fill, #e8f5f7))';
const surface = 'var(--mm-surface, var(--vp-c-bg, #f7fcfc))';
const elevated = 'var(--mm-surface-elevated, #ffffff)';
const cyanSoft = 'var(--mm-cyan-soft, var(--dash-glow, #dff4f7))';
const inputBg = 'var(--mm-input-bg, var(--dash-fill, #ffffff))';
const danger = 'var(--mm-danger, #b4233b)';
const warn = 'var(--mm-warn, var(--dash-amber, #934900))';
const warnBg = 'var(--mm-warn-bg, #fef6e4)';

const taipeiTime = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'Asia/Taipei',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function isDrawCount(value: unknown): value is DrawCount {
  return DRAW_COUNTS.includes(value as DrawCount);
}

function randomIndex(max: number): number {
  if (max <= 1) return 0;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buffer = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / max) * max;
    let value = 0;
    do {
      crypto.getRandomValues(buffer);
      value = buffer[0];
    } while (value >= limit);
    return value % max;
  }
  return Math.floor(Math.random() * max);
}

function shuffleCopy<T>(items: T[]): T[] {
  const next = items.slice();
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function drawJobs(pool: string[], count: DrawCount, unique: boolean): string[] {
  if (pool.length === 0) return [];
  if (unique) return shuffleCopy(pool).slice(0, Math.min(count, pool.length));
  return Array.from({ length: count }, () => pool[randomIndex(pool.length)]);
}

function sanitizeHistory(raw: unknown): HistoryRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const row = entry as Partial<HistoryRecord>;
    if (typeof row.id !== 'string' || typeof row.at !== 'number' || !Number.isFinite(row.at)) return [];
    if (!isDrawCount(row.count) || typeof row.unique !== 'boolean' || !Array.isArray(row.jobs)) return [];
    const jobs = row.jobs.filter((name): name is string => typeof name === 'string' && JOB_NAME_SET.has(name));
    if (jobs.length === 0) return [];
    return [{
      id: row.id.slice(0, 48),
      at: row.at,
      count: row.count,
      unique: row.unique,
      jobs: jobs.slice(0, 6),
    }];
  }).slice(0, MAX_HISTORY);
}

function readHistory(): HistoryRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    return sanitizeHistory(JSON.parse(localStorage.getItem(HISTORY_KEY) ?? 'null'));
  } catch {
    return [];
  }
}

function writeHistory(records: HistoryRecord[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, MAX_HISTORY)));
  } catch {
    /* 隱私模式或配額不足時略過 */
  }
}

function clearHistoryStorage(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* ignore */
  }
}

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function JobArtworkThumb({ jobName }: { jobName: string }) {
  const url = resolveJobArtworkUrl(jobName, undefined, jobName);
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return (
      <span
        className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xs font-black"
        style={{ background: cyanSoft, color: cyan }}
        aria-hidden="true"
      >
        {jobName.slice(0, 1)}
      </span>
    );
  }
  return (
    <img
      src={url}
      alt=""
      width={48}
      height={48}
      className="h-12 w-12 shrink-0 rounded-xl object-contain"
      style={{ background: fill }}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

export default function JobRandomizerTool() {
  const [query, setQuery] = useState('');
  const [excluded, setExcluded] = useState<string[]>([]);
  const [drawCount, setDrawCount] = useState<DrawCount>(1);
  const [unique, setUnique] = useState(true);
  const [results, setResults] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [historyReady, setHistoryReady] = useState(false);

  useEffect(() => {
    setHistory(readHistory());
    setHistoryReady(true);
  }, []);

  useEffect(() => {
    if (!historyReady) return;
    writeHistory(history);
  }, [history, historyReady]);

  const excludedSet = useMemo(() => new Set(excluded), [excluded]);
  const normalizedQuery = normalizeJobArtworkName(query);

  const visibleJobs = useMemo(() => {
    if (!normalizedQuery) return ALL_JOBS;
    return ALL_JOBS.filter((job) => job.searchTerms.some((term) => term.includes(normalizedQuery)));
  }, [normalizedQuery]);

  const pool = useMemo(
    () => ALL_JOBS.filter((job) => !excludedSet.has(job.name)).map((job) => job.name),
    [excludedSet],
  );

  const toggleExclude = (name: string) => {
    setExcluded((prev) => (prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]));
  };

  const excludeVisible = () => {
    setExcluded((prev) => Array.from(new Set([...prev, ...visibleJobs.map((job) => job.name)])));
  };

  const includeVisible = () => {
    const visible = new Set(visibleJobs.map((job) => job.name));
    setExcluded((prev) => prev.filter((name) => !visible.has(name)));
  };

  const handleDraw = () => {
    if (pool.length === 0) {
      setResults([]);
      setError('目前沒有可抽選的職業，請取消部分排除。');
      return;
    }
    if (unique && pool.length < drawCount) {
      setResults([]);
      setError(`不重複抽取需要至少 ${drawCount} 個可抽職業，目前只剩 ${pool.length} 個。`);
      return;
    }
    const next = drawJobs(pool, drawCount, unique);
    setResults(next);
    setError('');
    setHistory((prev) => [{
      id: newId(),
      at: Date.now(),
      count: drawCount,
      unique,
      jobs: next,
    }, ...prev].slice(0, MAX_HISTORY));
  };

  const handleClearHistory = () => {
    setHistory([]);
    clearHistoryStorage();
  };

  return (
    <section
      aria-labelledby="job-randomizer-title"
      className="box-border w-full max-w-full min-w-0 space-y-4 overflow-x-hidden p-0 text-sm"
      style={{ color: ink }}
    >
      <header className="min-w-0 space-y-1">
        <h2 id="job-randomizer-title" className="m-0 flex items-center gap-2 text-lg font-extrabold tracking-tight sm:text-xl">
          <Dices size={20} aria-hidden="true" style={{ color: cyan }} />
          職業隨機抽選器
        </h2>
        <p className="m-0 text-xs leading-relaxed sm:text-sm" style={{ color: muted }}>
          依站內台服職業立繪對照表抽選，共 {ALL_JOBS.length} 個職業。可搜尋、排除不想抽中的職業，並選擇單抽或連抽。
        </p>
      </header>

      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <div className="flex min-w-0 flex-wrap items-end justify-between gap-2">
          <div className="min-w-0">
            <h3 className="m-0 text-base font-extrabold">抽選設定</h3>
            <p className="m-0 mt-0.5 text-xs" style={{ color: muted }}>
              可抽 {pool.length}／{ALL_JOBS.length} 職
              {excluded.length > 0 ? ` · 已排除 ${excluded.length}` : ''}
            </p>
          </div>
          <button
            type="button"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            style={{ border: `1px solid ${line}`, background: fill, color: ink }}
            onClick={() => setExcluded([])}
            disabled={excluded.length === 0}
          >
            <RotateCcw size={14} aria-hidden="true" />
            清除排除
          </button>
        </div>

        <div className="flex min-w-0 flex-wrap gap-1.5" role="group" aria-label="抽選人數">
          {DRAW_COUNTS.map((count) => {
            const selected = drawCount === count;
            return (
              <button
                key={count}
                type="button"
                aria-pressed={selected}
                className="min-h-10 min-w-[4.25rem] flex-1 rounded-xl px-3 py-2 text-sm font-bold sm:flex-none"
                style={{
                  border: `1px solid ${selected ? cyan : line}`,
                  background: selected ? cyanSoft : fill,
                  color: selected ? cyan : ink,
                }}
                onClick={() => setDrawCount(count)}
              >
                {count === 1 ? '單抽 1' : `連抽 ${count}`}
              </button>
            );
          })}
        </div>

        <label className="flex min-w-0 items-start gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 shrink-0"
            checked={unique}
            onChange={(event) => setUnique(event.target.checked)}
          />
          <span className="min-w-0 leading-snug">
            不重複抽取
            <span className="mt-0.5 block text-xs font-medium" style={{ color: muted }}>
              連抽時同一職業不會出現兩次；關閉後可重複抽中。
            </span>
          </span>
        </label>

        <button
          type="button"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold"
          style={{ background: 'var(--mm-cyan-solid, #0c8499)', color: 'var(--mm-cyan-on, #ffffff)' }}
          onClick={handleDraw}
        >
          <Dices size={16} aria-hidden="true" />
          {drawCount === 1 ? '開始單抽' : `開始連抽 ${drawCount} 名`}
        </button>

        {error && (
          <p
            role="alert"
            className="m-0 rounded-xl px-3 py-2 text-xs font-semibold leading-relaxed"
            style={{ background: warnBg, color: warn, border: `1px solid var(--mm-warn-line, rgba(138, 75, 0, 0.32))` }}
          >
            {error}
          </p>
        )}
      </section>

      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
        aria-live="polite"
      >
        <h3 className="m-0 text-base font-extrabold">抽選結果</h3>
        {results.length === 0 ? (
          <p className="m-0 text-sm" style={{ color: muted }}>尚未抽選。按下上方按鈕後會顯示結果。</p>
        ) : (
          <ol className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
            {results.map((jobName, index) => (
              <li
                key={`${jobName}-${index}`}
                className="flex min-w-0 items-center gap-3 rounded-xl p-2.5"
                style={{ border: `1px solid ${line}`, background: elevated }}
              >
                <span
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black"
                  style={{ background: cyanSoft, color: cyan }}
                >
                  {index + 1}
                </span>
                <JobArtworkThumb jobName={jobName} />
                <span className="min-w-0 break-words text-sm font-extrabold leading-snug">{jobName}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <div className="min-w-0 space-y-1">
          <h3 className="m-0 text-base font-extrabold">搜尋與排除</h3>
          <p className="m-0 text-xs leading-relaxed" style={{ color: muted }}>
            站內職業資料為扁平名單，因此以關鍵字搜尋與勾選排除。勾選代表本次不抽中。
          </p>
        </div>

        <label className="block min-w-0">
          <span className="mb-1 flex items-center gap-1.5 text-xs font-semibold" style={{ color: muted }}>
            <Search size={14} aria-hidden="true" />
            搜尋職業
          </span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="例如 英雄、冰雷、菈菈"
            className="box-border block w-full min-w-0 rounded-[10px] px-3 py-2 text-base outline-none"
            style={{
              border: `1px solid ${line}`,
              background: inputBg,
              color: ink,
            }}
          />
        </label>

        <div className="flex min-w-0 flex-wrap gap-1.5">
          <button
            type="button"
            className="min-h-10 rounded-xl px-3 py-2 text-xs font-bold"
            style={{ border: `1px solid ${line}`, background: fill, color: ink }}
            onClick={excludeVisible}
            disabled={visibleJobs.length === 0}
          >
            排除目前搜尋結果
          </button>
          <button
            type="button"
            className="min-h-10 rounded-xl px-3 py-2 text-xs font-bold"
            style={{ border: `1px solid ${line}`, background: fill, color: ink }}
            onClick={includeVisible}
            disabled={visibleJobs.length === 0}
          >
            取消排除目前搜尋結果
          </button>
        </div>

        <p className="m-0 text-xs" style={{ color: muted }}>
          顯示 {visibleJobs.length} 個職業
        </p>

        <ul className="m-0 grid max-h-72 list-none grid-cols-1 gap-1.5 overflow-y-auto overscroll-contain p-0 sm:grid-cols-2">
          {visibleJobs.map((job) => {
            const isExcluded = excludedSet.has(job.name);
            return (
              <li key={job.name} className="min-w-0">
                <label
                  className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2"
                  style={{
                    border: `1px solid ${isExcluded ? 'var(--mm-danger-line, rgba(180, 35, 59, 0.32))' : line}`,
                    background: isExcluded ? 'var(--mm-danger-bg, #fef0f2)' : elevated,
                    color: isExcluded ? danger : ink,
                  }}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0"
                    checked={isExcluded}
                    onChange={() => toggleExclude(job.name)}
                  />
                  <span className="min-w-0 break-words text-sm font-semibold leading-snug">{job.name}</span>
                </label>
              </li>
            );
          })}
        </ul>
        {visibleJobs.length === 0 && (
          <p className="m-0 text-sm" style={{ color: muted }}>沒有符合的職業，請換個關鍵字。</p>
        )}
      </section>

      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 flex items-center gap-2 text-base font-extrabold">
            <History size={16} aria-hidden="true" style={{ color: cyan }} />
            最近抽選紀錄
          </h3>
          <button
            type="button"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            style={{ border: `1px solid ${line}`, background: fill, color: ink }}
            onClick={handleClearHistory}
            disabled={history.length === 0}
          >
            <Trash2 size={14} aria-hidden="true" />
            清除紀錄
          </button>
        </div>
        {history.length === 0 ? (
          <p className="m-0 text-sm" style={{ color: muted }}>尚無抽選紀錄。紀錄會保存在此瀏覽器。</p>
        ) : (
          <ol className="m-0 max-h-80 list-none space-y-2 overflow-y-auto overscroll-contain p-0">
            {history.map((record) => (
              <li
                key={record.id}
                className="min-w-0 rounded-xl p-2.5"
                style={{ border: `1px solid ${line}`, background: elevated }}
              >
                <p className="m-0 text-xs font-semibold" style={{ color: muted }}>
                  {taipeiTime.format(new Date(record.at))}
                  {' · '}
                  {record.count === 1 ? '單抽' : `連抽 ${record.count}`}
                  {record.unique ? ' · 不重複' : ' · 可重複'}
                </p>
                <p className="m-0 mt-1 break-words text-sm font-bold leading-relaxed">
                  {record.jobs.join('、')}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </section>
  );
}
