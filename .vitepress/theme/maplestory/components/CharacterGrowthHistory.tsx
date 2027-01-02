import MapleTabs from './MapleTabs';
import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Info, RefreshCw, TrendingUp } from 'lucide-react';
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
import './resultSections.css';

interface CharacterGrowthHistoryProps {
  data: DashboardData;
  apiKey: string;
}

type TrendRange = 7 | 30 | 90;

const DAY_MS = 24 * 60 * 60 * 1000;
const HEAT_COLORS = [
  'is-heat-0',
  'is-heat-1',
  'is-heat-2',
  'is-heat-3',
  'is-heat-4',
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
        className="maple-growth-permanent-hint inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs transition-colors"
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
            className="maple-growth-notice w-full max-w-md rounded-xl border p-5 text-left shadow-2xl"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="growth-permanent-backfill-title" className="maple-growth-notice-title text-base font-bold">永久回補條件</h2>
            <p className="maple-growth-notice-body mt-3 text-sm leading-6">
              一般角色的成長概覽只顯示近一年。已列入永久回補的角色，標題會改成「角色成長歷史概覽」，日期下面會標出來，下面的天數、日曆和大事記都會改看完整歷史。
            </p>
            <p className="maple-growth-notice-muted mt-3 text-sm leading-6">
              網站維護成本目前比較吃緊，所以預設先做到近一年。如果可以的話，想幫某個角色留下更早的紀錄，請先到網站上方的{' '}
              <a className="maple-growth-notice-link underline underline-offset-2" href="/sponsor">贊助</a>
              {' '}頁，用 PayPal 或 Buy Me a Coffee 贊助，再把付款收據（付款成功畫面或確認信）和角色名稱寄到{' '}
              <a className="maple-growth-notice-link underline underline-offset-2" href="mailto:support@holybear.tw">support@holybear.tw</a>
              。金額不限，不影響目前已經能看的資料。
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                autoFocus
                onClick={close}
                className="maple-growth-notice-primary rounded-lg px-3 py-2 text-sm font-bold transition-colors"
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
    <div className="maple-rs-timeline">
      <span className="maple-growth-timeline-line" aria-hidden="true" />
      {events.map((growthEvent, index) => {
        const from = formatGrowthEventValue(growthEvent, 'before');
        const to = formatGrowthEventValue(growthEvent, 'after');
        const hideBeforeValue = growthEvent.type === 'destiny_phase2' && !growthEvent.from;
        const latest = page === 1 && index === 0;
        return (
          <div key={`${growthEvent.date}-${growthEvent.type}-${index}`} className="maple-rs-timeline-item">
            <div className="maple-rs-timeline-dot-col">
              <span className={`maple-growth-timeline-node ${latest ? 'is-latest' : ''}`} />
            </div>
            <article className="maple-rs-timeline-body">
              <div className="maple-rs-timeline-head">
                <div className="flex items-baseline gap-2">
                  <h5 className="maple-rs-timeline-title">{growthEventTitle(growthEvent)}</h5>
                  {latest && <span className="maple-growth-latest-badge">最新</span>}
                </div>
                <time className="maple-growth-event-date">{growthEvent.date}</time>
              </div>
              <div className="maple-rs-timeline-diff">
                {!hideBeforeValue && (
                  <>
                    <span className="maple-growth-event-before">{from}</span>
                    <span className="maple-rs-timeline-arrow" aria-label="變更為">→</span>
                  </>
                )}
                <span className="maple-growth-event-after">{to}</span>
              </div>
            </article>
          </div>
        );
      })}
    </div>
    <nav className="maple-pagination maple-growth-event-pagination maple-rs-pagination" aria-label="角色成長大事記頁數">
      <span>共 {total.toLocaleString()} 筆・第 {page} / {totalPages} 頁</span>
      <form onSubmit={onSubmitPage} className="maple-pagination-controls maple-rs-pagination-controls">
        <button
          type="button"
          disabled={page <= 1 || loading}
          onClick={() => onStep(page - 1)}
          className="maple-rs-pagination-btn"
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
          className="maple-pagination-page-input maple-rs-pagination-input"
        />
        <button
          type="submit"
          disabled={loading}
          className="maple-pagination-go-button maple-rs-pagination-go"
        >
          前往
        </button>
        <button
          type="button"
          disabled={page >= totalPages || loading}
          onClick={() => onStep(page + 1)}
          className="maple-rs-pagination-btn"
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
    <div className="maple-growth-tooltip">
      <div className="font-semibold">{point.date}</div>
      <div className="maple-rs-tooltip-accent">
        {point.expPending
          ? '當日增量等待 Nexon 歷史資料更新'
          : growthPercent === null
            ? `當日增加經驗（${compactNumber(point.expGain)} EXP）`
            : `當日增加經驗 ${growthPercent}%（${compactNumber(point.expGain)} EXP）`}
      </div>
      <div className="maple-rs-tooltip-sub">Lv.{point.level} · {point.expRate}%</div>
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
    ? { r: 3, fill: 'var(--rs-chart-line)', strokeWidth: 0 }
    : chartDays.length <= 30
      ? { r: 2.25, fill: 'var(--rs-chart-line)', strokeWidth: 0 }
      : false;

  return (
    <div className="maple-rs-growth-insights">
      <div className="maple-rs-growth-chart-col flex min-w-0 flex-col">
        <div className="maple-rs-subhead">
          <div>
            <h3 className="maple-rs-subhead-title">經驗趨勢</h3>
            <p className="maple-rs-muted mt-0.5">每日等級與經驗進度變化</p>
          </div>
          {allowRangeSelection ? (
            <MapleTabs label="經驗趨勢天數" className="maple-trend-tabs" minSlot={54}
              tabs={([7, 30, 90] as TrendRange[]).map(key => ({key, label: key + ' 日'}))}
              value={trendRange} onChange={setTrendRange} />
          ) : (
            <span className="maple-rs-meta-count">近 7 日</span>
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
                tick={{ fill: 'var(--rs-chart-tick)', fontSize: 10.5 }}
                tickLine={false}
                axisLine={{ stroke: 'var(--rs-chart-axis)' }}
                interval="preserveStartEnd"
                minTickGap={24}
                padding={{ left: 8, right: 8 }}
              />
              <YAxis
                width={44}
                tick={{ fill: 'var(--rs-chart-tick)', fontSize: 10.5 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatProgressTick}
                tickCount={5}
                domain={['dataMin - 0.01', 'dataMax + 0.01']}
              />
              <Tooltip content={<GrowthTooltip />} cursor={{ stroke: 'var(--rs-line-strong)', strokeDasharray: '4 4' }} />
              <Line
                type="monotone"
                dataKey="progress"
                stroke="var(--rs-chart-line)"
                strokeWidth={2.5}
                dot={pointStyle}
                activeDot={{ r: 5, fill: 'var(--rs-chart-line)' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="maple-rs-growth-eta-col">
        <div>
          <h3 className="maple-rs-subhead-title">
            <Clock3 aria-hidden="true" />
            升級預估時間
          </h3>
          <p className="maple-rs-muted mt-1">
            近 {eta.sampleDays || 0} 天平均每日 {compactNumber(eta.averageDailyExp || 0)} EXP
          </p>
        </div>
        <div className="maple-rs-eta-display">
          {eta.maxLevel ? (
            <span className="maple-rs-muted">目前已達最高等級</span>
          ) : eta.days == null ? (
            <span className="maple-rs-muted">累積資料不足，暫時無法預估</span>
          ) : (
            <>
              <div className="maple-rs-eta-target">距離 Lv.{data.basic.character_level + 1}</div>
              <div className="maple-rs-eta-value">約 {eta.days < 1 ? '1 天內' : `${eta.days.toFixed(1)} 天`}</div>
            </>
          )}
        </div>
        <p className="maple-rs-note">依目前 Nexon 經驗值與近期平均成長速度估算，實際時間可能因活動與練等狀況不同。</p>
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
  const [desktopCalYear, setDesktopCalYear] = useState<string>('recent');
  const [mobileMonthIndex, setMobileMonthIndex] = useState<number>(-1);
  const [selectedMobileDate, setSelectedMobileDate] = useState<string | null>(null);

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

  const calendarRange = useMemo(() => {
    if (!deferredHistory || !historyDays) return null;
    const end = parseDate(fullHistory ? deferredHistory.end : (deferredHistory.availableEndDate || deferredHistory.end));
    const oneYearStart = addDays(end, -364);
    const archiveStart = fullHistory ? parseDate(deferredHistory.start) : oneYearStart;
    const start = archiveStart.getTime() <= end.getTime() ? archiveStart : oneYearStart;
    const totalDays = Math.floor((end.getTime() - start.getTime()) / DAY_MS) + 1;
    const totalWeeks = Math.ceil((start.getUTCDay() + totalDays) / 7);
    const years: string[] = [];
    for (let y = end.getUTCFullYear(); y >= start.getUTCFullYear(); y -= 1) {
      years.push(String(y));
    }
    const dayMap = new Map(historyDays.map((day) => [day.date, day]));

    // 手機版按月清單（由舊到新），每個月對應標準 7 欄月曆資料
    const months: Array<{
      key: string;
      year: number;
      month: number;
      label: string;
      activeDays: number;
      leading: number;
      days: Array<{ date: string; dayNum: number; day: GrowthHistoryDay | null; inRange: boolean }>;
    }> = [];
    let cursorY = start.getUTCFullYear();
    let cursorM = start.getUTCMonth();
    const endY = end.getUTCFullYear();
    const endM = end.getUTCMonth();
    while (cursorY < endY || (cursorY === endY && cursorM <= endM)) {
      const firstOfMonth = new Date(Date.UTC(cursorY, cursorM, 1));
      const daysInMonth = new Date(Date.UTC(cursorY, cursorM + 1, 0)).getUTCDate();
      const leading = firstOfMonth.getUTCDay();
      const monthDays: Array<{ date: string; dayNum: number; day: GrowthHistoryDay | null; inRange: boolean }> = [];
      let activeDays = 0;
      for (let d = 1; d <= daysInMonth; d += 1) {
        const dt = new Date(Date.UTC(cursorY, cursorM, d));
        const key = formatDate(dt);
        const inRange = dt.getTime() >= start.getTime() && dt.getTime() <= end.getTime();
        const found = inRange ? (dayMap.get(key) || null) : null;
        if (found && !found.expPending && Number(found.expGain) > 0) activeDays += 1;
        monthDays.push({ date: key, dayNum: d, day: found, inRange });
      }
      months.push({
        key: `${cursorY}-${String(cursorM + 1).padStart(2, '0')}`,
        year: cursorY,
        month: cursorM + 1,
        label: `${cursorY} 年 ${cursorM + 1} 月`,
        activeDays,
        leading,
        days: monthDays,
      });
      cursorM += 1;
      if (cursorM >= 12) {
        cursorM = 0;
        cursorY += 1;
      }
    }

    return { start, end, totalWeeks, years, dayMap, months };
  }, [deferredHistory, fullHistory, historyDays]);

  useEffect(() => {
    setDesktopCalYear('recent');
    setMobileMonthIndex(-1);
    setSelectedMobileDate(null);
  }, [deferredHistory?.end, fullHistory]);

  const calendar = useMemo(() => {
    if (!calendarRange) return null;
    const { start: fullStart, end: fullEnd, totalWeeks, years, dayMap } = calendarRange;
    const needsYearSplit = totalWeeks > 66 && years.length > 1;
    let viewStart = fullStart;
    let viewEnd = fullEnd;
    if (needsYearSplit) {
      if (desktopCalYear === 'recent') {
        const oneYearAgo = addDays(fullEnd, -364);
        viewStart = oneYearAgo.getTime() > fullStart.getTime() ? oneYearAgo : fullStart;
      } else {
        const y = Number(desktopCalYear);
        if (Number.isFinite(y)) {
          const yearStart = new Date(Date.UTC(y, 0, 1));
          const yearEnd = new Date(Date.UTC(y, 11, 31));
          viewStart = yearStart.getTime() > fullStart.getTime() ? yearStart : fullStart;
          viewEnd = yearEnd.getTime() < fullEnd.getTime() ? yearEnd : fullEnd;
        }
      }
    }

    const dayCount = Math.max(1, Math.floor((viewEnd.getTime() - viewStart.getTime()) / DAY_MS) + 1);
    const leading = viewStart.getUTCDay();
    const cells: Array<{ key: string; day: GrowthHistoryDay | null; empty?: boolean }> = [];
    for (let index = 0; index < leading; index += 1) {
      cells.push({ key: `empty-${index}`, day: null, empty: true });
    }
    for (let index = 0; index < dayCount; index += 1) {
      const date = formatDate(addDays(viewStart, index));
      cells.push({ key: date, day: dayMap.get(date) || null });
    }
    const monthLabels: Array<{ key: string; label: string; week: number }> = [];
    let previousMonth = -1;
    let previousYear = -1;
    for (let index = 0; index < dayCount; index += 1) {
      const date = addDays(viewStart, index);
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
      start: formatDate(viewStart),
      end: formatDate(viewEnd),
      cells,
      monthLabels,
      weekCount: Math.ceil(cells.length / 7),
      needsYearSplit,
      years,
    };
  }, [calendarRange, desktopCalYear]);

  if ((loading || historyRenderPending || weeklyLoading) && !deferredHistory && !weeklyDays.length) {
    return (
      <div className="maple-result-surface maple-rs-card maple-growth-state mt-6 flex min-h-24 items-center justify-center text-sm" style={{ color: 'var(--rs-muted)' }}>
        <RefreshCw className="mr-2 h-4 w-4 animate-spin" style={{ color: 'var(--rs-cyan)' }} />讀取成長紀錄中...
      </div>
    );
  }

  if (error && !weeklyDays.length) {
    return (
      <div className="maple-result-surface maple-rs-card maple-growth-state is-error mt-6 text-sm text-rose-600 dark:text-rose-300">
        {error}
      </div>
    );
  }

  if (!deferredHistory && weeklyDays.length) {
    return (
      <section className="maple-result-surface maple-rs-card maple-growth-history mt-6">
        <header>
          <div className="maple-rs-head">
            <div className="maple-rs-head-main">
              <span className="maple-rs-head-icon" aria-hidden="true"><TrendingUp /></span>
              <h2 className="maple-rs-title">經驗成長資訊</h2>
              <span className="maple-rs-head-rule" aria-hidden="true" />
            </div>
          </div>
          <p className="maple-rs-subtitle">直接使用 Nexon 近 7 日資料；生成成長檔案後可再查看年度日曆與角色大事記。</p>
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
    <section className="maple-result-surface maple-rs-card maple-growth-history mt-6">
      <header>
        <div className="maple-rs-head">
          <div className="maple-rs-head-main">
            <span className="maple-rs-head-icon" aria-hidden="true"><TrendingUp /></span>
            <h2 className="maple-rs-title">{fullHistory ? '角色成長歷史' : '近一年成長紀錄'}</h2>
            <span className="maple-rs-head-rule" aria-hidden="true" />
          </div>
          <div className="maple-rs-head-actions">
            <PermanentBackfillHint />
          </div>
        </div>
        <p className="maple-rs-subtitle">
          資料更新至 {deferredHistory.lastSyncedDate || deferredHistory.end} · 涵蓋 {deferredHistory.start} 至 {deferredHistory.end}
        </p>
        {fullHistory && (
          <p className="maple-growth-permanent-note mb-3">
            此角色已列入永久回補名單，下面顯示的是完整歷史。
            {archiveFilling ? '回補還在進行，還沒補到的日期會先顯示為無資料。' : ''}
          </p>
        )}
      </header>

      <GrowthInsightPanels
        data={data}
        days={insightDays}
        trendRange={trendRange}
        setTrendRange={setTrendRange}
        allowRangeSelection
      />

      <div className="maple-rs-divider">
        <div className="maple-rs-subhead">
          <h3 className="maple-rs-subhead-title">{fullHistory ? '角色成長歷史概覽' : '近一年成長概覽'}</h3>
        </div>
        <dl className="maple-rs-kpi-strip is-4col has-dividers">
          {[
            ['活躍天數', `${deferredHistory.stats.activeDays} 天`, undefined, false],
            ['最長連續', `${deferredHistory.stats.longestStreak} 天`, undefined, false],
            ['等級成長', `+${deferredHistory.stats.levelGain} Lv`, undefined, true],
            ['單日最高', bestDay ? compactNumber(bestDay.expGain) : '尚無資料', bestDay?.date, true],
          ].map(([label, value, note, accent]) => (
            <div key={String(label)} className="maple-rs-kpi-item">
              <dt className="maple-rs-kpi-label">{label}</dt>
              <dd className={`maple-rs-kpi-value ${accent ? 'is-accent' : ''}`}>{value}</dd>
              {note && <div className="maple-rs-kpi-note">{note}</div>}
            </div>
          ))}
        </dl>
      </div>

      <div className="maple-rs-divider">
        <div className="maple-rs-subhead">
          <div>
            <h4 className="maple-rs-subhead-title">
              <CalendarDays aria-hidden="true" />
              年度成長日曆
            </h4>
            <p className="maple-rs-muted mt-0.5">
              {fullHistory
                ? '顯示永久回補後的完整歷史；角色建立前或還沒回補到的日期會顯示為無資料。'
                : '顯示近一年；角色建立前或可查詢範圍外的日期會顯示為無資料。'}
            </p>
          </div>
          {calendar.needsYearSplit && (
            <div className="hidden md:block">
              <MapleTabs
                label="年度日曆年份切換"
                className="maple-compact-tabs"
                minSlot={64}
                value={desktopCalYear}
                onChange={setDesktopCalYear}
                tabs={[
                  { key: 'recent', label: '近一年' },
                  ...calendar.years.map((y) => ({ key: y, label: y })),
                ]}
              />
            </div>
          )}
        </div>

        {/* 桌機版：完整年度熱力圖，依容器寬度等比鋪滿，無橫向拉桿 */}
        <div className="maple-rs-calendar-desktop hidden md:block">
          <div className="w-full">
            <div
              className="maple-rs-note ml-10 grid h-5 gap-[3px] overflow-hidden"
              style={{ gridTemplateColumns: `repeat(${calendar.weekCount}, minmax(0, 1fr))` }}
            >
              {calendar.monthLabels.map((month, idx) => {
                const next = calendar.monthLabels[idx + 1];
                if (next && next.week - month.week < 3) return null;
                const nearRightEdge = calendar.weekCount - month.week < 4;
                if (nearRightEdge && idx === calendar.monthLabels.length - 1 && calendar.monthLabels.length > 1) {
                  return null;
                }
                return (
                  <span key={month.key} className="whitespace-nowrap" style={{ gridColumnStart: month.week + 1, gridRow: 1 }}>
                    {month.label}
                  </span>
                );
              })}
            </div>
            <div className="flex items-start">
              <div className="maple-rs-note mr-2 grid w-8 shrink-0 grid-rows-7 gap-[3px] leading-3" aria-hidden="true">
                <span />
                <span>週一</span>
                <span />
                <span>週三</span>
                <span />
                <span>週五</span>
                <span />
              </div>
              <div
                className="grid min-w-0 flex-1 grid-flow-col grid-rows-7 gap-[3px]"
                style={{ gridTemplateColumns: `repeat(${calendar.weekCount}, minmax(0, 1fr))` }}
              >
                {calendar.cells.map((cell) => {
                  if (cell.empty) return <span key={cell.key} className="aspect-square w-full max-w-[14px] justify-self-center" />;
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
                      className={`maple-growth-calendar-cell aspect-square w-full max-w-[14px] justify-self-center ${cell.day ? HEAT_COLORS[bucket] : 'is-unavailable'}`}
                    />
                  );
                })}
              </div>
            </div>
            <div className="maple-rs-note mt-3 flex items-center justify-end gap-1">
              <span>較少</span>{HEAT_COLORS.map((color) => <span key={color} className={`maple-growth-calendar-cell h-3 w-3 ${color}`} />)}<span>較多</span>
            </div>
          </div>
        </div>

        {/* 手機版：按月大格觸控月曆，無橫向拉桿且可直接點選檢視當日成長 */}
        {calendarRange && calendarRange.months.length > 0 && (() => {
          const months = calendarRange.months;
          const activeIdx = mobileMonthIndex >= 0 && mobileMonthIndex < months.length
            ? mobileMonthIndex
            : months.length - 1;
          const activeMonth = months[activeIdx];
          const defaultDay = [...activeMonth.days].reverse().find((d) => d.day) || activeMonth.days.find((d) => d.inRange);
          const pickedEntry = activeMonth.days.find((d) => d.date === selectedMobileDate) || defaultDay || null;
          return (
            <div className="maple-rs-mobile-cal block md:hidden" aria-label="手機月份成長日曆">
              <div className="maple-rs-mobile-cal-nav">
                <button
                  type="button"
                  data-no-glass=""
                  className="maple-rs-mobile-cal-btn"
                  aria-label="上一個月"
                  disabled={activeIdx <= 0}
                  onClick={() => {
                    setMobileMonthIndex(Math.max(0, activeIdx - 1));
                    setSelectedMobileDate(null);
                  }}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="text-center">
                  <div className="maple-rs-mobile-cal-title">{activeMonth.label}</div>
                  <div className="maple-rs-note">本月活躍 {activeMonth.activeDays} 天</div>
                </div>
                <button
                  type="button"
                  data-no-glass=""
                  className="maple-rs-mobile-cal-btn"
                  aria-label="下一個月"
                  disabled={activeIdx >= months.length - 1}
                  onClick={() => {
                    setMobileMonthIndex(Math.min(months.length - 1, activeIdx + 1));
                    setSelectedMobileDate(null);
                  }}
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="maple-rs-mobile-cal-weekdays" aria-hidden="true">
                {['日', '一', '二', '三', '四', '五', '六'].map((wd) => (
                  <span key={wd}>{wd}</span>
                ))}
              </div>

              <div className="maple-rs-mobile-cal-grid">
                {Array.from({ length: activeMonth.leading }, (_, i) => (
                  <span key={`lead-${i}`} aria-hidden="true" />
                ))}
                {activeMonth.days.map((item) => {
                  const bucket = Math.max(0, Math.min(4, item.day?.growthBucket || 0));
                  const isSelected = pickedEntry?.date === item.date;
                  const toneClass = !item.inRange
                    ? 'is-outside'
                    : item.day
                      ? HEAT_COLORS[bucket]
                      : 'is-unavailable';
                  return (
                    <button
                      key={item.date}
                      type="button"
                      data-no-glass=""
                      disabled={!item.inRange}
                      aria-pressed={isSelected}
                      aria-label={item.day
                        ? `${item.date} Lv.${item.day.level} +${compactNumber(item.day.expGain)} EXP`
                        : `${item.date} 無資料`}
                      onClick={() => setSelectedMobileDate(item.date)}
                      className={`maple-growth-calendar-cell maple-rs-mobile-cal-cell ${toneClass}${isSelected ? ' is-selected' : ''}`}
                    >
                      {item.dayNum}
                    </button>
                  );
                })}
              </div>

              {pickedEntry && (
                <div className="maple-rs-mobile-cal-detail">
                  <div className="font-mono font-bold" style={{ color: 'var(--rs-ink)' }}>{pickedEntry.date}</div>
                  {pickedEntry.day ? (
                    <div className="mt-0.5 text-xs" style={{ color: 'var(--rs-muted)' }}>
                      <span className="font-mono font-bold" style={{ color: 'var(--rs-cyan)' }}>
                        {pickedEntry.day.expPending
                          ? '當日增量尚未結算'
                          : `+${compactNumber(pickedEntry.day.expGain)} EXP`}
                      </span>
                      {' · '}Lv.{pickedEntry.day.level} ({pickedEntry.day.expRate}%)
                    </div>
                  ) : (
                    <div className="mt-0.5 text-xs" style={{ color: 'var(--rs-muted)' }}>當日無成長資料</div>
                  )}
                </div>
              )}

              <div className="maple-rs-note mt-3 flex items-center justify-end gap-1">
                <span>較少</span>{HEAT_COLORS.map((color) => <span key={color} className={`maple-growth-calendar-cell h-3 w-3 ${color}`} />)}<span>較多</span>
              </div>
            </div>
          );
        })()}
      </div>

      <div className="maple-rs-divider">
        <h4 className="maple-rs-subhead-title">角色成長大事記</h4>
        <p className="maple-rs-muted mt-1">
          {fullHistory
            ? '記錄升級、改名、職業、世界、公會、解放狀態、命運武器、武陵、靈魂武器及阿斯特拉輔助武器變化。這裡是永久回補後的全部紀錄，每頁最多 5 筆。'
            : '記錄升級、改名、職業、世界、公會、解放狀態、命運武器、武陵、靈魂武器及阿斯特拉輔助武器變化。這裡列出成長檔案裡的全部紀錄，包含超過一年的舊變化；首次生成仍只抓近一年，之後的每日更新會繼續保留。'}
        </p>
        {eventsLoading && !eventPageData ? (
          <div className="maple-rs-empty">讀取大事記中...</div>
        ) : eventsError && !eventPageData ? (
          <div className="maple-rs-empty text-rose-600 dark:text-rose-300">{eventsError}</div>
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
          <div className="maple-rs-empty">目前尚無角色重大變化</div>
        )}
        {eventsError && eventPageData && (
          <p className="mt-2 text-xs text-rose-600 dark:text-rose-300">{eventsError}</p>
        )}
      </div>
    </section>
  );
};

export default React.memo(CharacterGrowthHistory);
