import React from 'react';
import { Check, Database, Info, Loader2 } from 'lucide-react';
import {
  createGrowthProfile,
  fetchGrowthSiteKey,
  fetchGrowthHistoryStatus,
  resumeGrowthTracking,
  GrowthHistoryStatus,
} from '../services/growthService';
import './resultSections.css';
import './growthTracker.css';

type TurnstileWidget = {
  render: (container: HTMLElement, options: {
    sitekey: string;
    appearance?: 'interaction-only';
    callback: (token: string) => void;
    'expired-callback'?: () => void;
    'error-callback'?: () => void;
  }) => string;
  reset?: (widgetId?: string) => void;
  remove?: (widgetId?: string) => void;
};

type TurnstileWindow = Window & { turnstile?: TurnstileWidget };

const TURNSTILE_SCRIPT_TIMEOUT_MS = 10000;

const loadTurnstileScript = () => new Promise<void>((resolve, reject) => {
  if ((window as TurnstileWindow).turnstile) {
    resolve();
    return;
  }

  const existing = document.querySelector<HTMLScriptElement>('script[data-hb-turnstile]');
  const script = existing ?? document.createElement('script');
  const readyState = (script as HTMLScriptElement & { readyState?: string }).readyState;

  if (existing?.dataset.hbTurnstileState === 'error' || (!existing?.dataset.hbTurnstileState && (readyState === 'loaded' || readyState === 'complete'))) {
    reject(new Error('turnstile_script_failed'));
    return;
  }

  let settled = false;
  let timer: number;
  const cleanup = () => {
    window.clearTimeout(timer);
    script.removeEventListener('load', handleLoad);
    script.removeEventListener('error', handleError);
  };
  const finish = (error?: Error) => {
    if (settled) return;
    settled = true;
    cleanup();
    if (error) reject(error);
    else resolve();
  };
  const handleLoad = () => {
    script.dataset.hbTurnstileState = 'loaded';
    finish((window as TurnstileWindow).turnstile ? undefined : new Error('turnstile_script_failed'));
  };
  const handleError = () => {
    script.dataset.hbTurnstileState = 'error';
    finish(new Error('turnstile_script_failed'));
  };

  script.addEventListener('load', handleLoad, { once: true });
  script.addEventListener('error', handleError, { once: true });
  timer = window.setTimeout(() => finish(new Error('turnstile_script_timeout')), TURNSTILE_SCRIPT_TIMEOUT_MS);

  if (!existing) {
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.dataset.hbTurnstile = 'true';
    script.dataset.hbTurnstileState = 'loading';
    document.head.appendChild(script);
  }
});

interface GrowthTrackerProps {
  ocid: string;
  characterName: string;
  onTrackingComplete?: () => void;
  createButtonRef?: React.Ref<HTMLButtonElement>;
  onTrackingStatusChange?: (status: 'loading' | 'tracked' | 'untracked' | 'unavailable') => void;
}

const isCreating = (status: GrowthHistoryStatus | null) => {
  return status?.job?.status === 'pending' || status?.job?.status === 'running';
};

const isEquipmentHistoryUpdating = (status: GrowthHistoryStatus | null) => (
  Boolean(status?.tracked && status.equipmentSync
    && Object.values(status.equipmentSync)
      .some((sync) => sync.status === 'pending' || sync.status === 'running' || sync.status === 'retry'))
);

const isSyncing = (status: GrowthHistoryStatus | null) => (
  !status?.trackingPaused && (isCreating(status) || isEquipmentHistoryUpdating(status))
);

const parseStatusDate = (value?: string | null) => {
  if (!value) return null;
  const timestamp = Date.parse(`${value.split('T')[0]}T00:00:00Z`);
  return Number.isFinite(timestamp) ? timestamp : null;
};

const calculateCreationProgress = (status: GrowthHistoryStatus | null) => {
  if (typeof status?.progress === 'number' && Number.isFinite(status.progress)) {
    return Math.max(0, Math.min(100, status.progress));
  }
  const start = parseStatusDate(status?.historyStartDate);
  const end = parseStatusDate(status?.availableEndDate);
  const processed = parseStatusDate(status?.job?.lastProcessedDate);
  if (start === null || end === null || processed === null || end <= start) return null;
  return Math.max(0, Math.min(100, ((processed - start) / (end - start)) * 100));
};

export const GrowthBackfillNotice = ({
  characterName,
  onConfirm,
  onClose,
}: {
  characterName: string;
  onConfirm: () => void;
  onClose: () => void;
}) => {
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/60 px-4 py-6 sm:items-center"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="growth-backfill-title"
        className="maple-growth-notice maple-growth-backfill-notice w-full max-w-md rounded-xl border p-5 text-left shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="growth-backfill-title" className="maple-growth-notice-title text-base font-bold">生成前先看一下資料範圍</h2>
        <p className="maple-growth-notice-body mt-3 text-sm leading-6">
          這次會整理 {characterName} 近一年的官方紀錄，之後在角色仍有效時每天自動更新。一年以前的日期，不會在這次生成裡回補。
        </p>
        <p className="maple-growth-notice-muted mt-3 text-sm leading-6">
          網站維護成本目前比較吃緊，所以預設先做到這裡。如果可以的話，想留下更早的紀錄，請先到網站的{' '}
          <a className="maple-growth-notice-link underline underline-offset-2" href="/sponsor">贊助</a>
          {' '}頁，用 PayPal 或 Buy Me a Coffee 贊助，再把付款收據和角色名稱寄到{' '}
          <a className="maple-growth-notice-link underline underline-offset-2" href="mailto:support@holybear.tw">support@holybear.tw</a>
          。收據是贊助當下的付款成功畫面或確認信。金額不限，不影響這次生成。
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            data-no-glass=""
            onClick={onClose}
            className="maple-growth-notice-secondary rounded-lg border px-3 py-2 text-sm transition-colors"
          >
            先不要
          </button>
          <button
            type="button"
            data-no-glass=""
            autoFocus
            onClick={onConfirm}
            className="maple-growth-notice-primary rounded-lg px-3 py-2 text-sm font-bold transition-colors"
          >
            開始生成
          </button>
        </div>
      </div>
    </div>
  );
};

const formatGrowthTrackerError = (error: unknown, fallback: string) => {
  const message = error instanceof Error ? error.message : '';
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return '成長檔案服務暫時無法連線，請稍後再試';
  }
  return message || fallback;
};

const GrowthTracker: React.FC<GrowthTrackerProps> = ({
  ocid,
  characterName,
  onTrackingComplete,
  createButtonRef,
  onTrackingStatusChange,
}) => {
  const [status, setStatus] = React.useState<GrowthHistoryStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState<'create' | 'resume' | null>(null);
  const [completionMessage, setCompletionMessage] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [showNote, setShowNote] = React.useState(false);
  const [siteKey, setSiteKey] = React.useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = React.useState('');
  const [captchaState, setCaptchaState] = React.useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle');
  const [captchaActive, setCaptchaActive] = React.useState(false);
  const [noticeOpen, setNoticeOpen] = React.useState(false);
  const captchaRef = React.useRef<HTMLDivElement>(null);
  const widgetIdRef = React.useRef<string | null>(null);
  const pendingGenerateRef = React.useRef(false);
  const startingGenerateRef = React.useRef(false);
  const completionNotifiedRef = React.useRef(false);

  const notifyTrackingComplete = React.useCallback((message: string) => {
    if (completionNotifiedRef.current) return;
    completionNotifiedRef.current = true;
    setCompletionMessage(message);
    window.dispatchEvent(new CustomEvent('maple-growth-profile-updated', { detail: { ocid } }));
    onTrackingComplete?.();
  }, [ocid, onTrackingComplete]);

  const loadStatus = React.useCallback(async () => {
    const result = await fetchGrowthHistoryStatus(ocid);
    setStatus(result);
    return result;
  }, [ocid]);

  React.useEffect(() => {
    let active = true;
    completionNotifiedRef.current = false;
    setCompletionMessage('');
    setStatus(null);
    setLoading(true);
    setSubmitted(null);
    setError(null);
    setShowNote(false);
    setSiteKey(null);
    setTurnstileToken('');
    setCaptchaState('idle');
    setCaptchaActive(false);
    setNoticeOpen(false);
    pendingGenerateRef.current = false;
    startingGenerateRef.current = false;

    fetchGrowthHistoryStatus(ocid)
      .then((result) => {
        if (active) setStatus(result);
      })
      .catch((err: unknown) => {
        if (active) setError(formatGrowthTrackerError(err, '無法確認成長檔案狀態'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ocid]);

  const resetCaptcha = React.useCallback(() => {
    setTurnstileToken('');
    const turnstile = (window as TurnstileWindow).turnstile;
    if (widgetIdRef.current && turnstile?.reset) turnstile.reset(widgetIdRef.current);
  }, []);

  React.useEffect(() => {
    if (!captchaActive || captchaState !== 'loading') return undefined;
    let cancelled = false;
    fetchGrowthSiteKey()
      .then(async (configuredSiteKey) => {
        if (cancelled) return;
        if (!configuredSiteKey) {
          pendingGenerateRef.current = false;
          setCaptchaState('unavailable');
          setSubmitting(false);
          setError('目前無法準備安全驗證，請稍後再試');
          return;
        }
        await loadTurnstileScript();
        if (cancelled) return;
        setSiteKey(configuredSiteKey);
        setCaptchaState('ready');
      })
      .catch(() => {
        if (!cancelled) {
          pendingGenerateRef.current = false;
          setCaptchaState('unavailable');
          setSiteKey(null);
          setSubmitting(false);
          setError('目前無法準備安全驗證，請稍後再試');
        }
      });
    return () => { cancelled = true; };
  }, [captchaActive, captchaState]);

  const submitWithToken = React.useCallback(async (token: string) => {
    if (!pendingGenerateRef.current || !token) return;
    pendingGenerateRef.current = false;
    setTurnstileToken(token);
    setCaptchaActive(false);
    setCaptchaState('idle');
    setSiteKey(null);
    try {
      await createGrowthProfile(ocid, token);
      setSubmitted('create');
      window.dispatchEvent(new CustomEvent('maple-growth-profile-updated', { detail: { ocid } }));
      const result = await loadStatus();
      if (result.tracked && !isSyncing(result)) {
        notifyTrackingComplete('成長檔案已建立。');
      }
    } catch (err) {
      setError(formatGrowthTrackerError(err, '生成成長檔案失敗'));
    } finally {
      resetCaptcha();
      setSubmitting(false);
    }
  }, [loadStatus, notifyTrackingComplete, ocid, resetCaptcha]);

  React.useEffect(() => {
    if (!captchaActive || captchaState !== 'ready' || !siteKey || !captchaRef.current || widgetIdRef.current) {
      return undefined;
    }
    const turnstile = (window as TurnstileWindow).turnstile;
    if (!turnstile) {
      pendingGenerateRef.current = false;
      setCaptchaState('unavailable');
      setSiteKey(null);
      setSubmitting(false);
      setError('目前無法準備安全驗證，請稍後再試');
      return undefined;
    }
    widgetIdRef.current = turnstile.render(captchaRef.current, {
      sitekey: siteKey,
      appearance: 'interaction-only',
      callback: (token) => {
        setTurnstileToken(token);
        setError(null);
        void submitWithToken(token);
      },
      'expired-callback': () => {
        pendingGenerateRef.current = false;
        setTurnstileToken('');
        setSubmitting(false);
        setError('安全驗證已過期，請重新驗證');
      },
      'error-callback': () => {
        pendingGenerateRef.current = false;
        setTurnstileToken('');
        setSubmitting(false);
        setError('安全驗證暫時無法完成，請重新嘗試');
      },
    });
    return () => {
      if (widgetIdRef.current && turnstile.remove) turnstile.remove(widgetIdRef.current);
      widgetIdRef.current = null;
    };
  }, [captchaActive, captchaState, siteKey, submitWithToken]);

  React.useEffect(() => {
    if (loading) {
      onTrackingStatusChange?.('loading');
    } else if (status) {
      onTrackingStatusChange?.(status.tracked ? 'tracked' : 'untracked');
    } else {
      onTrackingStatusChange?.('unavailable');
    }
  }, [loading, onTrackingStatusChange, status]);

  React.useEffect(() => {
    if (!isSyncing(status)) return;

    const timer = window.setInterval(() => {
      loadStatus()
        .then((result) => {
          setError(null);
          if (result.tracked && !isSyncing(result)) {
            const created = submitted === 'create' || (!submitted && !status?.lastSyncedDate);
            notifyTrackingComplete(created ? '成長檔案已建立。' : '成長資料已更新。');
          }
        })
        .catch((err: unknown) => {
          setError(formatGrowthTrackerError(err, '無法更新成長檔案狀態'));
        });
    }, 5000);

    return () => window.clearInterval(timer);
  }, [loadStatus, notifyTrackingComplete, status, submitted]);

  const handleResume = async () => {
    if (submitting || startingGenerateRef.current) return;
    startingGenerateRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const result = await resumeGrowthTracking(ocid);
      setStatus(result);
      setSubmitted('resume');
    } catch (err) {
      setError(formatGrowthTrackerError(err, '無法繼續追蹤成長報告'));
    } finally {
      setSubmitting(false);
      startingGenerateRef.current = false;
    }
  };

  const handleCreate = async () => {
    if (submitting || startingGenerateRef.current) return;
    startingGenerateRef.current = true;
    setError(null);
    try {
      // Recheck immediately after the user's click so a stale untracked view
      // cannot start verification for a profile created in another tab.
      const latest = await loadStatus();
      if (latest.tracked) return;

      pendingGenerateRef.current = true;
      setSubmitting(true);
      setCaptchaActive(true);
      if (widgetIdRef.current) {
        setCaptchaState('ready');
        const turnstile = (window as TurnstileWindow).turnstile;
        if (turnstile?.reset) turnstile.reset(widgetIdRef.current);
      } else {
        setCaptchaState('loading');
      }
    } catch (err) {
      pendingGenerateRef.current = false;
      setError(formatGrowthTrackerError(err, '無法確認成長檔案狀態'));
      setSubmitting(false);
    } finally {
      startingGenerateRef.current = false;
    }
  };

  if (loading) return null;
  if (status?.trackingPaused) return (
    <div className="maple-rs-tracker">
      <div className="relative w-full">
        <button
          type="button"
          disabled={submitting || !ocid}
          onClick={() => { void handleResume(); }}
          className="maple-growth-create-button"
        >
          {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.5 w-3.5" />}
          {submitting ? '正在繼續追蹤...' : '繼續追蹤成長報告'}
        </button>
      </div>
      <p className="maple-growth-resume-hint mt-1.5 text-center text-[11px] leading-4">
        超過一個月沒有查詢，追蹤已暫停。已保存的紀錄還在。按下後會從上次停下的日期繼續，近一年以外不會補。
      </p>
      {error && <p role="alert" className="mt-1.5 text-[11px] text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
  if (status?.tracked && status.job?.status === 'failed' && !isEquipmentHistoryUpdating(status)) return (
    <p role="status" className="mb-2.5 text-xs leading-relaxed" style={{ color: 'var(--rs-amber)' }}>自動更新已停止：{status.job.error || '角色資料目前無法確認'}。已儲存的成長報告仍保留。</p>
  );
  if (status?.tracked && !submitted && !completionMessage && !isSyncing(status)) return null;

  const creatingProfile = isCreating(status);
  const updatingEquipmentHistory = isEquipmentHistoryUpdating(status);
  const creating = creatingProfile || updatingEquipmentHistory || (submitting && !captchaActive);
  const isInitialBackfill = !status?.lastSyncedDate;
  const equipmentProgress = status?.equipmentSync
    ? Math.min(status.equipmentSync.soul.progress, status.equipmentSync.astra.progress)
    : null;
  const creationProgress = creatingProfile ? calculateCreationProgress(status)
    : updatingEquipmentHistory ? equipmentProgress : null;
  const dailyProgress = status?.dailyLimit
    ? `今日已送出 ${status.dailySubmitted ?? 0} / ${status.dailyLimit}`
    : null;

  const inProgressCard = Boolean(creating || submitted || status?.tracked);

  const note = (
    <div className="absolute right-1.5 top-1/2 z-10 -translate-y-1/2">
      <button
        type="button"
        data-no-glass=""
        aria-label="顯示成長檔案說明"
        aria-expanded={showNote}
        onMouseEnter={() => setShowNote(true)}
        onMouseLeave={() => setShowNote(false)}
        onFocus={() => setShowNote(true)}
        onBlur={() => setShowNote(false)}
        onClick={() => setShowNote(true)}
        className={`maple-growth-note-button ${inProgressCard ? 'maple-growth-note-button-progress' : ''}`}
      >
        <Info className="h-4 w-4" />
      </button>
      {showNote && (
        <div
          role="note"
          className="maple-growth-create-tooltip absolute bottom-full right-0 z-50 mb-2 w-[min(18rem,calc(100vw-3rem))] px-3 py-2.5 text-left text-xs leading-5"
        >
          <p>{`由本站使用 NEXON 官方歷史資料為 ${characterName} 建立成長檔案；角色仍有效時會由伺服器每日自動更新。改名或識別碼失效時會停止舊資料的更新。`}</p>
          {creating && isInitialBackfill && (
            <p className="maple-growth-create-tooltip-meta mt-1">生成會在背景自動進行，可以關閉此頁面，稍後再回來查看。</p>
          )}
          {dailyProgress && <p className="maple-growth-create-tooltip-meta mt-1">{dailyProgress}</p>}
        </div>
      )}
    </div>
  );

  if (creating || submitted || status?.tracked) {
    return (
      <div className="maple-rs-tracker relative">
        {status?.tracked && status.job?.status === 'failed' && (
          <p role="status" className="mb-2 text-xs leading-relaxed" style={{ color: 'var(--rs-amber)' }}>自動更新已停止：{status.job.error || '角色資料目前無法確認'}。已儲存的成長報告仍保留。</p>
        )}
        <div className="maple-growth-progress-card flex min-h-10 w-full items-center justify-center text-xs">
          {creating ? (
            <div className="flex w-full flex-col items-center gap-1.5">
              <div className="maple-growth-progress-header flex w-full items-center justify-between gap-2 text-xs">
                <span>{updatingEquipmentHistory && !creatingProfile ? '大事記資料同步中' : isInitialBackfill ? '正在生成成長檔案' : '資料更新中'}</span>
                {creationProgress !== null && <span className="maple-growth-progress-percent font-mono">{Math.round(creationProgress)}%</span>}
              </div>
              {creationProgress !== null && <div
                className="maple-growth-progress-track h-1.5 w-full overflow-hidden rounded-full"
                role="progressbar"
                aria-label="成長檔案同步進度"
                aria-valuenow={creationProgress}
              >
                <div
                  className="maple-growth-progress-fill h-full rounded-full"
                  style={{ transform: `scaleX(${creationProgress / 100})` }}
                />
              </div>}
              {status?.currentProcessingDate && status.job?.phase ? (
                <span className="maple-growth-progress-meta text-[11px]">
                  {status.job.phase === 'basic' ? '基本資料' : '武陵資料'} · 正在處理 {status.currentProcessingDate.replace(/-/g, '/')}
                </span>
              ) : status?.job?.lastProcessedDate ? (
                <span className="maple-growth-progress-date text-[11px]">
                  {isInitialBackfill ? '已處理至' : '目前已同步至'} {status.job.lastProcessedDate.replace(/-/g, '/')}
                </span>
              ) : null}
              {updatingEquipmentHistory && !creatingProfile && (
                <span className="maple-growth-progress-meta text-[11px]">
                  正在同步靈魂武器、阿斯特拉與命運武器紀錄
                </span>
              )}
              {isInitialBackfill && (
                <span className="maple-growth-progress-hint w-full text-center text-[11px] leading-4">
                  可以關閉此頁面；歷史資料會在背景自動分批整理，實際完成時間會依待處理資料量而定，完成後即可查看成長報告。
                </span>
              )}
            </div>
          ) : completionMessage ? (
            <span role="status" className="maple-growth-complete">
              <Check size={16} strokeWidth={3} aria-hidden="true" />
              <span>{completionMessage}</span>
            </span>
          ) : submitted === 'resume' ? '已繼續追蹤成長報告。' : '成長檔案已送出。'}
        </div>
        {note}
      </div>
    );
  }

  return (
    <div className="maple-rs-tracker">
      <div className="relative w-full">
        <button
          ref={createButtonRef}
          type="button"
          disabled={creating || submitting || !ocid}
          onClick={() => setNoticeOpen(true)}
          className="maple-growth-create-button"
        >
          {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.5 w-3.5" />}
          {submitting ? '正在驗證並生成...' : '生成成長檔案'}
        </button>
        {note}
      </div>
      {captchaActive && <div ref={captchaRef} className="mt-1 flex min-h-0 justify-center" aria-live="polite" />}
      {captchaActive && captchaState === 'loading' && <p className="maple-rs-note mt-1 text-center">正在準備安全驗證…</p>}
      {captchaActive && captchaState === 'unavailable' && <p className="mt-1 text-center text-[11px] text-rose-600 dark:text-rose-400">目前無法準備安全驗證，請稍後再試。</p>}
      {error && <p role="alert" className="mt-1.5 text-[11px] text-rose-600 dark:text-rose-400">{error}</p>}
      {noticeOpen && (
        <GrowthBackfillNotice
          characterName={characterName}
          onClose={() => setNoticeOpen(false)}
          onConfirm={() => {
            setNoticeOpen(false);
            void handleCreate();
          }}
        />
      )}
    </div>
  );
};

export default GrowthTracker;
