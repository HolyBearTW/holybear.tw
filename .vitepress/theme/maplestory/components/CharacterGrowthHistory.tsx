import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock3, Info, RefreshCw, TrendingUp } from 'lucide-react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardData } from '../types';
import {
  fetchGrowthCharacterHistory,
  fetchGrowthEvents,
  fetchGrowthHistoryStatus,
  GrowthCharacterHistory,
} from '../services/growthService';
import type { GrowthEventPage, GrowthHistoryDay, GrowthHistoryEvent } from '../services/growthTypes';
import { formatGrowthEventValue } from '../services/growthEventFormat';
import { fetchWeeklyHistory } from '../services/nexonService';

interface CharacterGrowthHistoryProps {
  data: DashboardData;
  apiKey: string;
}

type TrendRange = 7 | 30 | 90;

const DAY_MS = 24 * 60 * 60 * 1000;
const HEAT_COLORS = [
  'is-heat-0 bg-slate-800/60',
  'is-heat-1 bg-emerald-950',
  'is-heat-2 bg-emerald-800',
  'is-heat-3 bg-emerald-600',
  'is-heat-4 bg-emerald-400',
];

const parseDate = (value: string) => new Date(`${value.slice(0, 10)}T00:00:00Z`);
const formatDate = (date: Date) => date.toISOString().slice(0, 10);
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);
const getTaiwanDateKey = () => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const compactNumber = (value: string | number) => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return new Intl.NumberFormat('zh-TW', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(Number.isFinite(parsed) ? parsed : 0);
};

const formatDailyGrowthPercent = (value: number | null | undefined) => {
  if (value == null || !Number.isFinite(value) || value < 0) return null;
  return new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 3 }).format(value);
};

const eventLabels: Record<string, string> = {
  level: '角色升級',
  name: '角色改名',
  class: '職業變更',
  world: '世界變更',
  guild: '公會變更',
  liberation: '解放任務完成狀態',
  dojang: '武陵紀錄變更',
  soul_conversion: '靈魂武器完成轉換',
  soul_grade: '靈魂武器升階',
  astra_acquired: '阿斯特拉輔助武器取得',
};

const growthEventTitle = (growthEvent: GrowthHistoryEvent) => (
  growthEvent.type === 'destiny_phase2'
    ? growthEvent.from ? eventLabels.liberation : '首次觀測到命運二階'
    : eventLabels[growthEvent.type] || growthEvent.title || growthEvent.type
);

export const PermanentBackfillHint = () => {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-400/10 px-2 py-1 text-xs text-amber-200 transition-colors hover:bg-amber-400/20"
      >
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
        永久回補說明
      </button>
      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/60 px-4 py-6 sm:items-center"
          role="presentation"
          onMouseDown={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="growth-permanent-backfill-title"
            className="w-full max-w-md rounded-xl border border-slate-700 bg-[#161b22] p-5 text-left shadow-2xl"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="growth-permanent-backfill-title" className="text-base font-bold text-slate-100">永久回補條件</h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              一般角色的成長概覽只顯示近一年。已列入永久回補的角色，標題會改成「角色成長歷史概覽」，日期下面會標出來，下面的天數、日曆和大事記都會改看完整歷史。
            </p>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              網站維護成本目前比較吃緊，所以預設先做到近一年。如果可以的話，想幫某個角色留下更早的紀錄，請先到網站上方的{' '}
              <a className="text-amber-300 underline decoration-amber-300/40 underline-offset-2 hover:text-amber-200" href="/sponsor">贊助</a>
              {' '}頁，用 PayPal 或 Buy Me a Coffee 贊助，再把付款收據（付款成功畫面或確認信）和角色名稱寄到{' '}
              <a className="text-amber-300 underline decoration-amber-300/40 underline-offset-2 hover:text-amber-200" href="mailto:support@holybear.tw">support@holybear.tw</a>
              。金額不限，不影響目前已經能看的資料。
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                autoFocus
                onClick={close}
                className="rounded-lg bg-amber-500 px-3 py-2 text-sm font-bold text-white transition-colors hover:bg-amber-400"
              >
                知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const GrowthEventChronicle = ({
  events,
  page,
  pageInput,
  total,
  totalPages,
  loading,
  onPageInput,
  onSubmitPage,
  onStep,
}: {
  events: GrowthHistoryEvent[];
  page: number;
  pageInput: string;
  total: number;
  totalPages: number;
  loading: boolean;
  onPageInput: (value: string) => void;
  onSubmitPage: (event: React.FormEvent) => void;
  onStep: (page: number) => void;
}) => (
  <>
    <div className="relative mt-5">
      <span className="maple-growth-timeline-line absolute bottom-5 left-[11px] top-3 w-px bg-gradient-to-b from-emerald-400 via-emerald-700 to-slate-800" aria-hidden="true" />
      {events.map((growthEvent, index) => {
        const from = formatGrowthEventValue(growthEvent, 'before');
        const to = formatGrowthEventValue(growthEvent, 'after');
        const hideBeforeValue = growthEvent.type === 'destiny_phase2' && !growthEvent.from;
        const latest = page === 1 && index === 0;
        return (
          <div key={`${growthEvent.date}-${growthEvent.type}-${index}`} className={`relative flex gap-4 ${index < events.length - 1 ? 'pb-5' : ''}`}>
            <div className="relative z-10 flex w-6 shrink-0 justify-center pt-4">
              <span className={`maple-growth-timeline-node h-3 w-3 rounded-full border-[3px] bg-[#161b22] shadow-[0_0_0_4px_rgba(22,27,34,1)] ${latest ? 'is-latest border-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.55)]' : 'border-emerald-600'}`} />
            </div>
            <span className="maple-growth-timeline-connector absolute left-5 top-[21px] h-px w-4 bg-emerald-800" aria-hidden="true" />
            <article className="maple-growth-event-card min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-900/55 p-4 transition-colors hover:border-emerald-800/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h5 className="text-sm font-bold text-slate-200">{growthEventTitle(growthEvent)}</h5>
                  {latest && <span className="maple-growth-latest-badge rounded-full bg-emerald-950 px-2 py-0.5 text-[10px] font-bold text-emerald-300">最新</span>}
                </div>
                <time className="maple-growth-event-date rounded-md bg-slate-950/70 px-2 py-1 font-mono text-[11px] text-slate-500">{growthEvent.date}</time>
              </div>
              <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2 text-xs">
                {!hideBeforeValue && (
                  <>
                    <span className="maple-growth-event-before max-w-full break-words rounded-md border border-slate-700 bg-slate-950/70 px-2.5 py-1.5 text-slate-400">{from}</span>
                    <span className="font-bold text-emerald-500" aria-label="變更為">→</span>
                  </>
                )}
                <span className="maple-growth-event-after max-w-full break-words rounded-md border border-emerald-900/70 bg-emerald-950/30 px-2.5 py-1.5 font-semibold text-emerald-300">{to}</span>
              </div>
            </article>
          </div>
        );
      })}
    </div>
    <nav className="maple-pagination maple-growth-event-pagination mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3 text-xs text-slate-300" aria-label="角色成長大事記頁數">
      <span>共 {total.toLocaleString()} 筆・第 {page} / {totalPages} 頁</span>
      <form onSubmit={onSubmitPage} className="maple-pagination-controls flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          disabled={page <= 1 || loading}
          onClick={() => onStep(page - 1)}
          className="rounded border border-indigo-400/50 px-2 py-1 transition-colors hover:border-indigo-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          上一頁
        </button>
        <label htmlFor="growth-events-page" className="sr-only">輸入大事記頁次</label>
        <input
          id="growth-events-page"
          type="number"
          min={1}
          max={totalPages}
          value={pageInput}
          onChange={(inputEvent) => onPageInput(inputEvent.target.value)}
          className="maple-pagination-page-input w-16 rounded border border-indigo-400/50 bg-transparent px-2 py-1 text-center outline-none focus:border-indigo-300"
        />
        <button
          type="submit"
          disabled={loading}
          className="maple-pagination-go-button rounded bg-indigo-600 px-2 py-1 font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          前往
        </button>
        <button
          type="button"
          disabled={page >= totalPages || loading}
          onClick={() => onStep(page + 1)}
          className="rounded border border-indigo-400/50 px-2 py-1 transition-colors hover:border-indigo-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          下一頁
        </button>
      </form>
    </nav>
  </>
);

const GrowthTooltip = ({ active, payload }: any) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  const growthPercent = formatDailyGrowthPercent(point.growthPercent);
  return (
    <div className="maple-growth-tooltip rounded-lg border border-slate-700 bg-[#11151b] px-3 py-2 text-xs shadow-xl">
      <div className="font-semibold text-slate-200">{point.date}</div>
      <div className="mt-1 font-semibold text-emerald-400">
        {point.expPending
          ? '當日增量等待 Nexon 歷史資料更新'
          : growthPercent === null
            ? `當日增加經驗（${compactNumber(point.expGain)} EXP）`
            : `當日增加經驗 ${growthPercent}%（${compactNumber(point.expGain)} EXP）`}
      </div>
      <div className="mt-0.5 text-slate-400">Lv.{point.level} · {point.expRate}%</div>
    </div>
  );
};

interface GrowthInsightPanelsProps {
  data: DashboardData;
  days: GrowthHistoryDay[];
  trendRange: TrendRange;
  setTrendRange: (range: TrendRange) => void;
  allowRangeSelection: boolean;
}

const GrowthInsightPanels: React.FC<GrowthInsightPanelsProps> = ({
  data,
  days,
  trendRange,
  setTrendRange,
  allowRangeSelection,
}) => {
  const chartDays = useMemo(
    () => days.filter((day) => !day.expPending).slice(-trendRange),
    [days, trendRange],
  );
  const eta = useMemo(() => {
    const sample = days.slice(-30);
    const gains = sample.slice(1).filter((day) => !day.expPending && Number.isFinite(Number(day.expGain)));
    const averageDailyExp = gains.reduce((total, day) => total + Math.max(0, Number(day.expGain) || 0), 0)
      / Math.max(1, gains.length);
    const currentLevel = data.basic.character_level;
    const currentExp = Number(data.basic.character_exp);
    const currentRate = Number(data.basic.character_exp_rate);
    if (currentLevel >= 300) return { maxLevel: true, averageDailyExp, sampleDays: gains.length, days: 0 };
    if (averageDailyExp <= 0 || currentExp <= 0 || currentRate <= 0) {
      return { maxLevel: false, averageDailyExp, sampleDays: gains.length, days: null };
    }
    const requiredExp = currentExp / (currentRate / 100);
    return {
      maxLevel: false,
      averageDailyExp,
      sampleDays: gains.length,
      days: Math.max(0, (requiredExp - currentExp) / averageDailyExp),
    };
  }, [data.basic.character_exp, data.basic.character_exp_rate, data.basic.character_level, days]);

  const formatProgressTick = (value: number) => {
    const rate = ((value % 1) + 1) % 1;
    return `${(rate * 100).toFixed(1)}%`;
  };

  const pointStyle = chartDays.length <= 14
    ? { r: 3, fill: '#34d399', strokeWidth: 0 }
    : chartDays.length <= 30
      ? { r: 2.25, fill: '#34d399', strokeWidth: 0 }
      : false;

  return (
    <div className="grid items-stretch gap-5 lg:grid-cols-2">
      <div className="maple-growth-panel flex min-w-0 flex-col rounded-xl border border-slate-800 bg-slate-950/30 p-4">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="font-semibold text-slate-200">經驗趨勢</h3>
            <p className="mt-1 text-xs text-slate-500">每日等級與經驗進度變化</p>
          </div>
          {allowRangeSelection ? (
            <div className="flex gap-1 rounded-lg bg-slate-900 p-1">
              {([7, 30, 90] as TrendRange[]).map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setTrendRange(range)}
                  className={`maple-growth-range-button rounded-md px-3 py-1 text-xs transition ${trendRange === range ? 'is-current bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  {range} 日
                </button>
              ))}
            </div>
          ) : (
            <span className="rounded-md bg-slate-900 px-3 py-1 text-xs text-slate-400">近 7 日</span>
          )}
        </div>
        <div className="maple-growth-chart h-56 w-full outline-none">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartDays.map((day) => ({
                ...day,
                progress: day.level + (Number(day.expRate) || 0) / 100,
              }))}
              margin={{ top: 12, right: 12, left: 0, bottom: 0 }}
              accessibilityLayer={false}
              style={{ outline: 'none' }}
            >
              <XAxis
                dataKey="date"
                tickFormatter={(value) => value.slice(5)}
                tick={{ fill: '#64748b', fontSize: 10 }}
                tickLine={false}
                axisLine={{ stroke: '#334155' }}
                interval="preserveStartEnd"
                minTickGap={24}
                padding={{ left: 8, right: 8 }}
              />
              <YAxis
                width={42}
                tick={{ fill: '#64748b', fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatProgressTick}
                tickCount={5}
                domain={['dataMin - 0.01', 'dataMax + 0.01']}
              />
              <Tooltip content={<GrowthTooltip />} cursor={{ stroke: '#475569', strokeDasharray: '4 4' }} />
              <Line
                type="monotone"
                dataKey="progress"
                stroke="#34d399"
                strokeWidth={2.5}
                dot={pointStyle}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="maple-growth-panel flex min-w-0 flex-col rounded-xl border border-slate-800 bg-slate-950/30 p-4">
        <div className="flex items-center justify-center gap-2 text-center">
          <Clock3 className="h-4 w-4 text-emerald-400" />
          <h3 className="font-semibold text-slate-200">升級預估時間</h3>
        </div>
        <p className="mt-2 text-center text-xs text-slate-500">
          近 {eta.sampleDays || 0} 天平均每日 {compactNumber(eta.averageDailyExp || 0)} EXP
        </p>
        <div className="maple-growth-eta mt-4 flex flex-1 flex-col items-center justify-center rounded-lg border border-slate-800 bg-slate-900/60 px-4 py-5 text-center">
          {eta.maxLevel ? (
            <span className="text-sm text-slate-400">目前已達最高等級</span>
          ) : eta.days == null ? (
            <span className="text-sm text-slate-400">累積資料不足，暫時無法預估</span>
          ) : (
            <>
              <div className="text-sm font-semibold text-slate-200">Lv.{data.basic.character_level + 1}</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400">約 {eta.days < 1 ? '1 天內' : `${eta.days.toFixed(1)} 天`}</div>
            </>
          )}
        </div>
        <p className="mt-2 text-center text-[11px] text-slate-600">依目前 Nexon 經驗值與近期平均成長速度估算，實際時間可能因活動與練等狀況不同。</p>
      </div>
    </div>
  );
};

const CharacterGrowthHistory: React.FC<CharacterGrowthHistoryProps> = ({ data, apiKey }) => {
  const [history, setHistory] = useState<GrowthCharacterHistory | null>(null);
  const [weeklyHistory, setWeeklyHistory] = useState<any[]>([]);
  const [weeklyLoading, setWeeklyLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trendRange, setTrendRange] = useState<TrendRange>(30);
  const [eventPage, setEventPage] = useState(1);
  const [eventPageInput, setEventPageInput] = useState('1');
  const [eventPageData, setEventPageData] = useState<GrowthEventPage | null>(null);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [fullHistory, setFullHistory] = useState(false);
  const [archiveFilling, setArchiveFilling] = useState(false);

  useEffect(() => {
    let active = true;
    setWeeklyHistory([]);
    setWeeklyLoading(true);
    fetchWeeklyHistory(data.basic.character_name, apiKey)
      .then((result) => {
        if (active) setWeeklyHistory(result || []);
      })
      .catch(() => {
        if (active) setWeeklyHistory([]);
      })
      .finally(() => {
        if (active) setWeeklyLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiKey, data.basic.character_name]);

  useEffect(() => {
    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;

    const load = async () => {
      try {
        setError(null);
        const status = await fetchGrowthHistoryStatus(data.ocid);
        if (cancelled) return;
        const jobStatus = status.job?.status;
        const updating = jobStatus === 'pending' || jobStatus === 'running';
        const permanent = Boolean(status.fullHistory);
        setFullHistory(permanent);
        setArchiveFilling(permanent && updating);
        if (!status.tracked || (updating && !status.lastSyncedDate && !permanent)) {
          setHistory(null);
          setLoading(false);
          if (status.tracked) {
            pollTimer = setTimeout(load, 5000);
          }
          return;
        }

        // During a later incremental sync, keep showing the already persisted
        // report and poll server-side progress.  Only the first backfill has no
        // usable history yet. A permanent archive keeps the saved days visible
        // while the earlier dates are fetched again.
        const endDate = permanent
          ? (status.lastSyncedDate || status.availableEndDate)
          : updating
            ? status.lastSyncedDate
            : (status.availableEndDate || status.lastSyncedDate);
        if (!endDate) {
          setLoading(false);
          return;
        }

        const calendarStart = formatDate(addDays(parseDate(endDate), -364));
        const requestStart = permanent && status.scanStartDate
          ? status.scanStartDate
          : status.historyStartDate && status.historyStartDate > calendarStart
            ? status.historyStartDate
            : calendarStart;
        const result = await fetchGrowthCharacterHistory(data.ocid, requestStart, endDate);
        if (!cancelled) {
          setHistory(result);
          setLoading(false);
          if (updating) pollTimer = setTimeout(load, 5000);
        }
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : '成長紀錄讀取失敗');
          setLoading(false);
        }
      }
    };

    const handleProfileUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<{ ocid?: string }>;
      if (!customEvent.detail?.ocid || customEvent.detail.ocid === data.ocid) {
        if (pollTimer) clearTimeout(pollTimer);
        setLoading(true);
        load();
      }
    };

    load();
    window.addEventListener('maple-growth-profile-updated', handleProfileUpdate);
    return () => {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
      window.removeEventListener('maple-growth-profile-updated', handleProfileUpdate);
    };
  }, [data.ocid]);

  useEffect(() => {
    setEventPage(1);
    setEventPageInput('1');
    setEventPageData(null);
    setEventsError(null);
    setFullHistory(false);
    setArchiveFilling(false);
  }, [data.ocid]);

  useEffect(() => {
    if (!history) return undefined;
    let cancelled = false;
    setEventsLoading(true);
    fetchGrowthEvents(data.ocid, eventPage)
      .then((result) => {
        if (cancelled) return;
        setEventPageData(result);
        setEventsError(null);
        if (result.page !== eventPage) {
          setEventPage(result.page);
          setEventPageInput(String(result.page));
        }
      })
      .catch((caught) => {
        if (!cancelled) setEventsError(caught instanceof Error ? caught.message : '成長大事記讀取失敗');
      })
      .finally(() => {
        if (!cancelled) setEventsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [data.ocid, eventPage, history]);

  const changeEventPage = (nextPage: number) => {
    const totalPages = eventPageData?.totalPages ?? 1;
    const normalizedPage = Math.min(Math.max(nextPage, 1), totalPages);
    setEventPage(normalizedPage);
    setEventPageInput(String(normalizedPage));
  };

  const submitEventPage = (formEvent: React.FormEvent) => {
    formEvent.preventDefault();
    const totalPages = eventPageData?.totalPages ?? 1;
    const requestedPage = Number.parseInt(eventPageInput, 10);
    changeEventPage(Number.isFinite(requestedPage) ? requestedPage : eventPage);
    if (!Number.isFinite(requestedPage)) setEventPageInput(String(Math.min(Math.max(eventPage, 1), totalPages)));
  };

  // Building the chart, 365 calendar cells and event timeline is intentionally
  // deferred so the ranking and primary dashboard remain responsive when the
  // history request completes at nearly the same time.
  const deferredHistory = React.useDeferredValue(history);
  const historyRenderPending = history !== deferredHistory;
  const weeklyDays = useMemo<GrowthHistoryDay[]>(() => weeklyHistory.map((day, index) => {
    const previous = weeklyHistory[index - 1];
    const currentExp = Number(day.exp);
    const currentExpAvailable = day.exp !== null && day.exp !== undefined && day.exp !== '' && Number.isFinite(currentExp);
    const previousExp = Number(previous?.exp);
    const previousExpAvailable = Boolean(previous)
      && previous.exp !== null
      && previous.exp !== undefined
      && previous.exp !== ''
      && Number.isFinite(previousExp);
    const expPending = Boolean(day.expPending || previous?.expPending || !previous || !currentExpAvailable || !previousExpAvailable);
    let expGain = 0;
    let growthPercent: number | null = null;
    if (!expPending && previous) {
      const levelDiff = Number(day.level) - Number(previous.level);
      const currentRate = Number(day.expRate);
      const previousRate = Number(previous.expRate);
      if (levelDiff === 0) {
        expGain = Math.max(0, currentExp - previousExp);
        growthPercent = Math.max(0, currentRate - previousRate);
      } else if (levelDiff === 1 && previousRate > 0) {
        const previousRequiredExp = previousExp / (previousRate / 100);
        expGain = Math.max(0, previousRequiredExp - previousExp + currentExp);
        growthPercent = Math.max(0, 100 - previousRate + currentRate);
      }
    }
    return {
      date: day.fullDate || day.date,
      level: Number(day.level) || 0,
      exp: currentExpAvailable ? String(currentExp) : '',
      expRate: String(Number(day.expRate) || 0),
      expGain: String(Math.round(expGain)),
      expPending,
      growthPercent,
      growthBucket: 0,
      active: !expPending && expGain > 0,
    };
  }), [weeklyHistory]);
  const historyDays = useMemo<GrowthHistoryDay[] | null>(() => {
    if (!deferredHistory) return null;
    const today = getTaiwanDateKey();
    return deferredHistory.days.map((day) => day.date.slice(0, 10) === today
      ? {
          ...day,
          expGain: '0',
          expPending: true,
          growthBucket: 0,
          active: false,
        }
      : day);
  }, [deferredHistory]);
  const insightDays = historyDays ?? weeklyDays;

  const calendar = useMemo(() => {
    if (!deferredHistory || !historyDays) return null;
    const end = parseDate(fullHistory ? deferredHistory.end : (deferredHistory.availableEndDate || deferredHistory.end));
    const oneYearStart = addDays(end, -364);
    const archiveStart = fullHistory ? parseDate(deferredHistory.start) : oneYearStart;
    const start = archiveStart.getTime() <= end.getTime() ? archiveStart : oneYearStart;
    const dayCount = Math.floor((end.getTime() - start.getTime()) / DAY_MS) + 1;
    const dayMap = new Map(historyDays.map((day) => [day.date, day]));
    const leading = start.getUTCDay();
    const cells: Array<{ key: string; day: GrowthHistoryDay | null; empty?: boolean }> = [];
    for (let index = 0; index < leading; index += 1) {
      cells.push({ key: `empty-${index}`, day: null, empty: true });
    }
    for (let index = 0; index < dayCount; index += 1) {
      const date = formatDate(addDays(start, index));
      cells.push({ key: date, day: dayMap.get(date) || null });
    }
    const monthLabels: Array<{ key: string; label: string; week: number }> = [];
    let previousMonth = -1;
    let previousYear = -1;
    for (let index = 0; index < dayCount; index += 1) {
      const date = addDays(start, index);
      const month = date.getUTCMonth();
      const year = date.getUTCFullYear();
      if (index === 0 || month !== previousMonth || year !== previousYear) {
        monthLabels.push({
          key: `${year}-${month}`,
          label: year !== previousYear ? `${year}/${month + 1}` : `${month + 1}月`,
          week: Math.floor((leading + index) / 7),
        });
      }
      previousMonth = month;
      previousYear = year;
    }
    return {
      start: formatDate(start),
      end: formatDate(end),
      cells,
      monthLabels,
      weekCount: Math.ceil(cells.length / 7),
    };
  }, [deferredHistory, fullHistory, historyDays]);

  if ((loading || historyRenderPending || weeklyLoading) && !deferredHistory && !weeklyDays.length) {
    return (
      <div className="maple-result-surface maple-growth-state mt-6 flex min-h-28 items-center justify-center rounded-xl border border-slate-800 bg-[#161b22] text-sm text-slate-500">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />讀取成長紀錄中...
      </div>
    );
  }

  if (error && !weeklyDays.length) {
    return (
      <div className="maple-growth-state is-error mt-6 rounded-xl border border-rose-900/50 bg-rose-950/20 px-5 py-4 text-sm text-rose-300">
        {error}
      </div>
    );
  }

  if (!deferredHistory && weeklyDays.length) {
    return (
      <section className="maple-result-surface maple-growth-history mt-6 space-y-5 rounded-xl border border-slate-800 bg-[#161b22] p-5 shadow-xl">
        <header>
          <div className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <TrendingUp className="h-5 w-5 text-emerald-400" />經驗成長資訊
          </div>
          <p className="mt-1 text-xs text-slate-500">直接使用 Nexon 近 7 日資料；生成成長檔案後可再查看年度日曆與角色大事記。</p>
        </header>
        <GrowthInsightPanels
          data={data}
          days={weeklyDays}
          trendRange={7}
          setTrendRange={setTrendRange}
          allowRangeSelection={false}
        />
      </section>
    );
  }

  if (!deferredHistory || !historyDays || !calendar) return null;

  const bestDay = historyDays.reduce<{ date: string; expGain: string } | null>((best, day) => {
    if (day.expPending || Number(day.expGain) <= 0) return best;
    return !best || Number(day.expGain) > Number(best.expGain)
      ? { date: day.date, expGain: day.expGain }
      : best;
  }, null);
  return (
    <section className="maple-result-surface maple-growth-history mt-6 space-y-5 rounded-xl border border-slate-800 bg-[#161b22] p-5 shadow-xl">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <TrendingUp className="h-5 w-5 text-emerald-400" />{fullHistory ? '角色成長歷史' : '近一年成長紀錄'}
          </div>
          <p className="mt-1 text-xs text-slate-500">資料更新至 {deferredHistory.lastSyncedDate || deferredHistory.end}</p>
        </div>
      </header>

      <GrowthInsightPanels
        data={data}
        days={insightDays}
        trendRange={trendRange}
        setTrendRange={setTrendRange}
        allowRangeSelection
      />

      <div className="maple-growth-panel space-y-4 rounded-xl border border-slate-800 bg-slate-950/30 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold text-slate-200">{fullHistory ? '角色成長歷史概覽' : '近一年成長概覽'}</h3>
            <p className="mt-1 text-xs text-slate-500">{deferredHistory.start} 至 {deferredHistory.end}</p>
            {fullHistory && (
              <p className="mt-2 inline-flex rounded-md bg-amber-400/15 px-2 py-1 text-xs font-medium text-amber-100 ring-1 ring-amber-300/50">
                此角色已列入永久回補名單，下面顯示的是完整歷史。
                {archiveFilling ? '回補還在進行，還沒補到的日期會先顯示為無資料。' : ''}
              </p>
            )}
          </div>
          <PermanentBackfillHint />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ['活躍天數', `${deferredHistory.stats.activeDays} 天`],
            ['最長連續', `${deferredHistory.stats.longestStreak} 天`],
            ['等級成長', `+${deferredHistory.stats.levelGain} Lv`],
            ['單日最高', bestDay ? compactNumber(bestDay.expGain) : '尚無資料', bestDay?.date],
          ].map(([label, value, note]) => (
            <div key={label} className="maple-growth-summary-card rounded-lg border border-slate-800 bg-slate-900/50 p-3">
              <div className="text-xs text-slate-500">{label}</div>
              <div className="mt-1 text-lg font-bold text-slate-200">{value}</div>
              {note && <div className="mt-0.5 text-[11px] text-slate-600">{note}</div>}
            </div>
          ))}
        </div>

        <div>
          <div className="mb-3 flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-emerald-400" />
            <div>
              <h4 className="text-sm font-semibold text-slate-200">年度成長日曆</h4>
              <p className="mt-0.5 text-xs text-slate-500">
                {fullHistory
                  ? '顯示永久回補後的完整歷史；角色建立前或還沒回補到的日期會顯示為無資料。'
                  : '顯示近一年；角色建立前或可查詢範圍外的日期會顯示為無資料。'}
              </p>
            </div>
          </div>
          <div className="overflow-x-auto pb-2">
            <div style={{ minWidth: Math.max(890, calendar.weekCount * 17) }}>
              <div className="ml-10 grid h-5 gap-1 text-[11px] text-slate-500" style={{ gridTemplateColumns: `repeat(${calendar.weekCount}, minmax(0, 1fr))` }}>
                {calendar.monthLabels.map((month) => (
                  <span key={month.key} className="whitespace-nowrap" style={{ gridColumnStart: month.week + 1, gridRow: 1 }}>
                    {month.label}
                  </span>
                ))}
              </div>
              <div className="flex items-start">
                <div className="mr-2 grid w-8 shrink-0 grid-rows-7 gap-1 text-[10px] leading-3 text-slate-500" aria-hidden="true">
                  <span />
                  <span>週一</span>
                  <span />
                  <span>週三</span>
                  <span />
                  <span>週五</span>
                  <span />
                </div>
                <div className="grid min-w-0 flex-1 grid-flow-col grid-rows-7 gap-1" style={{ gridTemplateColumns: `repeat(${calendar.weekCount}, minmax(0, 1fr))` }}>
                  {calendar.cells.map((cell) => {
                    if (cell.empty) return <span key={cell.key} className="h-3 w-3 justify-self-center" />;
                    const bucket = Math.max(0, Math.min(4, cell.day?.growthBucket || 0));
                    const label = cell.day
                      ? cell.day.expPending
                        ? `${cell.key} · Lv.${cell.day.level} · ${cell.day.expRate}% · 當日增量尚未結算`
                        : `${cell.key} · Lv.${cell.day.level} · ${cell.day.expRate}% · +${compactNumber(cell.day.expGain)} EXP`
                      : `${cell.key} · 無資料`;
                    return (
                      <span
                        key={cell.key}
                        title={label}
                        className={`maple-growth-calendar-cell h-3 w-3 justify-self-center rounded-[3px] ring-1 ring-slate-700/40 ${cell.day ? HEAT_COLORS[bucket] : 'is-unavailable bg-slate-900/40 opacity-50'}`}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="mt-3 flex items-center justify-end gap-1 text-[11px] text-slate-500">
                <span>較少</span>{HEAT_COLORS.map((color) => <span key={color} className={`maple-growth-calendar-cell h-3 w-3 rounded-[3px] ${color}`} />)}<span>較多</span>
              </div>
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-slate-200">角色成長大事記</h4>
          <p className="mt-1 text-xs text-slate-500">
            {fullHistory
              ? '記錄升級、改名、職業、世界、公會、解放狀態、命運武器、武陵、靈魂武器及阿斯特拉輔助武器變化。這裡是永久回補後的全部紀錄，每頁最多 5 筆。'
              : '記錄升級、改名、職業、世界、公會、解放狀態、命運武器、武陵、靈魂武器及阿斯特拉輔助武器變化。這裡列出成長檔案裡的全部紀錄，包含超過一年的舊變化；首次生成仍只抓近一年，之後的每日更新會繼續保留。'}
          </p>
          {eventsLoading && !eventPageData ? (
            <div className="mt-4 rounded-lg border border-dashed border-slate-800 px-4 py-6 text-center text-sm text-slate-500">讀取大事記中...</div>
          ) : eventsError && !eventPageData ? (
            <div className="mt-4 rounded-lg border border-rose-900/50 bg-rose-950/20 px-4 py-6 text-center text-sm text-rose-300">{eventsError}</div>
          ) : eventPageData && eventPageData.total > 0 ? (
            <GrowthEventChronicle
              events={eventPageData.events}
              page={eventPageData.page}
              pageInput={eventPageInput}
              total={eventPageData.total}
              totalPages={eventPageData.totalPages}
              loading={eventsLoading}
              onPageInput={setEventPageInput}
              onSubmitPage={submitEventPage}
              onStep={changeEventPage}
            />
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-slate-800 px-4 py-6 text-center text-sm text-slate-500">目前尚無角色重大變化</div>
          )}
          {eventsError && eventPageData && (
            <p className="mt-2 text-xs text-rose-300">{eventsError}</p>
          )}
        </div>
      </div>
    </section>
  );
};

export default React.memo(CharacterGrowthHistory);
