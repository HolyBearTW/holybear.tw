import React, { useState } from 'react';
import { GlassCard } from '@zakisheriff/liquid-glass';
import { Construction } from 'lucide-react';
import SurveyCard from './components/SurveyCard';
import SearchForm, { NewYearEventBanner, SearchStatus } from './components/SearchForm';
import UpdateLogBoard from './components/UpdateLogBoard';
import HeroHeader from './components/HeroHeader';
import KeySettingsModal from './components/KeySettingsModal';
import RecentPowerRanking from './components/RecentPowerRanking';
import MapleAdPlacement, { MapleContainerResponsiveAdPlacement, MapleResponsiveAdPlacement } from './components/MapleAdPlacement';
import MapleSideAdsOverlay from './components/MapleSideAdsOverlay';
import { MAPLESTORY_AD_SLOTS } from './adsenseSlots';

import { useMapleSearch } from './hooks/useMapleSearch';
import { useAiAnalysis } from './hooks/useAiAnalysis';
import { useCharacterStats } from './hooks/useCharacterStats';
import { mapleAsset } from './assets';
import {
  BYPASS_STORAGE_KEY,
  BYPASS_EXPIRY_STORAGE_KEY,
  lockMaintenanceView,
  MAINTENANCE_LOCK_EVENT,
  readBypassExpiresAt,
  readSavedBypassKey,
  saveBypassKey,
  validateMaintenanceBypass,
} from './services/maintenanceAccess';

const MapleTools = React.lazy(() => import('./components/MapleTools'));
const loadMainDashboard = () => import('./components/MainDashboard');
const loadCharacterGrowthHistory = () => import('./components/CharacterGrowthHistory');
const loadAiAnalysisPanel = () => import('./components/AiAnalysisPanel');
const loadCharacterDetails = () => import('./components/CharacterDetails');

const MainDashboard = React.lazy(loadMainDashboard);
const CharacterGrowthHistory = React.lazy(loadCharacterGrowthHistory);
const AiAnalysisPanel = React.lazy(loadAiAnalysisPanel);
const CharacterDetails = React.lazy(loadCharacterDetails);
const ShareModal = React.lazy(() => import('./components/ShareModal'));

const preloadResultSections = () => Promise.allSettled([
  loadMainDashboard(),
  loadCharacterGrowthHistory(),
  loadAiAnalysisPanel(),
  loadCharacterDetails(),
]);

const ResultLoading = () => {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 350);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;
  return (
    <GlassCard className="maple-stage maple-character-result-loading my-4" padding="0" radius="18px" role="status">
      <div className="maple-stage-inner">
        <span className="maple-stage-spinner" aria-hidden="true" />
        <span>正在準備角色分析介面…</span>
      </div>
    </GlassCard>
  );
};

// Only the ticker entries expire; their announcement pages remain available.
const SERVICE_NOTICE_EXPIRATIONS = [
  Date.parse('2026-10-12T00:00:00+08:00'),
  Date.parse('2026-10-08T00:00:00+08:00'),
  Date.parse('2026-11-21T00:00:00+08:00'), // 2026/10/21 MIT 授權正式公告（滿一個月自動隱藏）
];

const ServiceAdjustmentNotice = () => {
  const [noticeTime, setNoticeTime] = React.useState(Date.now);
  const [selectedNotice, setSelectedNotice] = React.useState(0);
  const visibleNotices = React.useMemo(
    () => SERVICE_NOTICE_EXPIRATIONS.flatMap((expiresAt, index) => noticeTime < expiresAt ? [index] : []),
    [noticeTime],
  );
  const activeNotice = visibleNotices.includes(selectedNotice) ? selectedNotice : visibleNotices[0];

  React.useEffect(() => {
    const nextExpiration = Math.min(...SERVICE_NOTICE_EXPIRATIONS.filter((expiresAt) => expiresAt > noticeTime));
    if (!Number.isFinite(nextExpiration)) return;

    const refreshTime = () => setNoticeTime(Date.now());
    const timer = window.setTimeout(refreshTime, Math.min(Math.max(0, nextExpiration - Date.now()), 2_147_483_647));
    document.addEventListener('visibilitychange', refreshTime);
    window.addEventListener('focus', refreshTime);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refreshTime);
      window.removeEventListener('focus', refreshTime);
    };
  }, [noticeTime]);

  React.useEffect(() => {
    if (visibleNotices.length < 2) return;
    const timer = window.setInterval(() => {
      setSelectedNotice((current) => {
        const currentIndex = Math.max(0, visibleNotices.indexOf(current));
        return visibleNotices[(currentIndex + 1) % visibleNotices.length];
      });
    }, 6500);
    return () => window.clearInterval(timer);
  }, [visibleNotices]);

  if (visibleNotices.length === 0) return null;

  const isRedNotice = activeNotice === 0 || activeNotice === 1;
  const targetHref = activeNotice === 0
    ? '/maplestory/2026-09-12'
    : activeNotice === 2
      ? '/maplestory/license-update'
      : '/maplestory/service-notice';
  const ariaLabel = activeNotice === 0
    ? '新楓之谷戰力分析工具服務重新開放及資料來源取得方式說明'
    : activeNotice === 2
      ? '網站程式碼授權調整公告'
      : '服務調整與說明';

  return (
    <a
      className="maple-sync-notice maple-sync-ticker text-inherit no-underline"
      aria-live="polite"
      href={targetHref}
      aria-label={ariaLabel}
    >
      <span
        className="maple-sync-notice-icon"
        aria-hidden="true"
        style={isRedNotice ? { color: '#dc2626', borderColor: 'rgba(220, 38, 38, 0.42)' } : undefined}
      >
        i
      </span>
      <div className="maple-sync-ticker-track">
        {visibleNotices.includes(0) && (
          <div className={`maple-sync-ticker-item ${activeNotice === 0 ? 'is-active' : ''}`} aria-hidden={activeNotice !== 0}>
            <p><strong style={{ color: '#dc2626' }}>服務重新開放及資料來源說明</strong>：楓之谷戰力分析已重新開放，現以 NEXON 官方 API 與本站資料處理流程提供分析結果。</p>
          </div>
        )}
        {visibleNotices.includes(1) && (
          <div className={`maple-sync-ticker-item ${activeNotice === 1 ? 'is-active' : ''}`} aria-hidden={activeNotice !== 1}>
            <p><strong style={{ color: '#dc2626' }}>服務調整與說明</strong>：關於先前 MapleKit API 的使用與後續爭議，我重新檢視了當時的做法與處理態度。對於先前沒有確認清楚服務使用界線就進行整合，以及後續處理事情時不好的態度，我在這裡正式向 MapleKit 作者道歉。</p>
          </div>
        )}
        <div className={`maple-sync-ticker-item ${activeNotice === 2 ? 'is-active' : ''}`} aria-hidden={activeNotice !== 2}>
          <p><strong>網站程式碼授權調整公告</strong>：經原始範本相關開發者與本站程式碼貢獻者公開同意，網站具備重新授權權利的程式碼已改採 MIT 授權；Blog 文章及第三方素材維持各自的授權，詳情請見公告。</p>
        </div>
      </div>
    </a>
  );
};

const AuthorizedApp: React.FC<{ bypassKey: string }> = ({ bypassKey }) => {
  const apiKey = bypassKey;
  
  const [error, setError] = useState<string | null>(null);

  const {
    characterName, setCharacterName,
    selectedDate, setSelectedDate,
    data, toolsOnly, hasFullData,
    loading,
    isScanningBest,
    searchHistory, setSearchHistory,
    favorites,
    handleSearch, handleBestSearch,
    toggleFavorite
  } = useMapleSearch(apiKey, () => {}, setError);

  // useMapleSearch recreates handleSearch with the latest search history on each render.
  const searchRef = React.useRef(handleSearch);
  React.useLayoutEffect(() => {
    searchRef.current = handleSearch;
  }, [handleSearch]);
  const selectCharacter = React.useCallback((name: string) => {
    setCharacterName(name);
    void searchRef.current(undefined, name);
  }, [setCharacterName]);
  const selectDashboardCharacter = React.useCallback((name: string) => {
    selectCharacter(name);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [selectCharacter]);

  const {
    geminiKey, setGeminiKey,
    openAiKey, setOpenAiKey,
    compatibleAiKey, setCompatibleAiKey,
    compatibleAiBaseUrl, setCompatibleAiBaseUrl,
    compatibleAiModel, setCompatibleAiModel,
    geminiModel, setGeminiModel,
    modelOptions, modelSyncStatus, refreshModels,
    aiAnalysis,
    analyzing,
    elapsedTime,
    progressMessage,
    dropRateWarningData, setDropRateWarningData,
    aiResultRef, isHighScore, handleAiAnalyze
  } = useAiAnalysis(data, setError, error);

  const keySettingsRef = React.useRef<HTMLDialogElement>(null);
  const openKeySettings = () => {
    keySettingsRef.current?.showModal();
    if (geminiKey || openAiKey) refreshModels();
  };

  const {
    abilityPreset, setAbilityPreset,
    showShareModal, setShowShareModal,
    getStatVal, detailedStats, getAbilityStyle, currentAbilityInfo
  } = useCharacterStats(data);

  // Keep the first result paint responsive. The primary dashboard renders at once,
  // while the much larger detail tree is prepared as interruptible background work.
  const deferredData = React.useDeferredValue(data);
  const deferredDetailsData = deferredData === data ? deferredData : null;

  React.useEffect(() => {
    if (!loading) return;
    if (toolsOnly) { void import('./components/MapleTools'); return; }
    void preloadResultSections();
  }, [loading, toolsOnly]);

  return (
    <div className="relative min-h-screen bg-transparent text-slate-200 font-sans">
      <MapleSideAdsOverlay />

      {/* Key Settings Modal */}
      <KeySettingsModal
        dialogRef={keySettingsRef}
        geminiKey={geminiKey}
        setGeminiKey={setGeminiKey}
        openAiKey={openAiKey}
        setOpenAiKey={setOpenAiKey}
        compatibleAiKey={compatibleAiKey}
        setCompatibleAiKey={setCompatibleAiKey}
        compatibleAiBaseUrl={compatibleAiBaseUrl}
        setCompatibleAiBaseUrl={setCompatibleAiBaseUrl}
        compatibleAiModel={compatibleAiModel}
        setCompatibleAiModel={setCompatibleAiModel}
        geminiModel={geminiModel}
        setGeminiModel={setGeminiModel}
        modelOptions={modelOptions}
        modelSyncStatus={modelSyncStatus}
      />

      {/* Search Section */}
      <div className={`max-w-[1600px] mx-auto px-6 pt-8 pb-4 flex flex-col items-center gap-6 relative${data ? ' maple-topbar' : ' maple-home-search'}`}>
        <HeroHeader compact={!!data} onShowKeySettings={openKeySettings} />

        <SearchForm 
          apiKey={apiKey}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          characterName={characterName}
          setCharacterName={setCharacterName}
          handleSearch={handleSearch}
          toolsOnly={toolsOnly}
          onToolsSearch={name => handleSearch(undefined, name.trim() || data?.basic.character_name, { lightweight: !toolsOnly })}
          handleBestSearch={handleBestSearch}
          loading={loading}
          isScanningBest={isScanningBest}
          data={data}
          favorites={favorites}
          toggleFavorite={toggleFavorite}
          searchHistory={searchHistory}
          setSearchHistory={setSearchHistory}
        />
        {!data && (
          <div className="maple-search-secondary">
            <SurveyCard source="home" />
            <ServiceAdjustmentNotice />
          </div>
        )}
      </div>
      {data && <div className="maple-result-notice"><ServiceAdjustmentNotice /></div>}
      {data && (
        <div className="maple-result-newyear-wrap max-w-[1600px] mx-auto px-6">
          <NewYearEventBanner variant="result" />
        </div>
      )}

      <div className="maple-manual-ad-inline maple-manual-ad-below-ticker" aria-label="跑馬燈下方廣告">
        <MapleResponsiveAdPlacement
          desktopSlotId={MAPLESTORY_AD_SLOTS.belowTicker}
          mobileSlotId={MAPLESTORY_AD_SLOTS.belowTickerMobile}
          desktopMinWidth={768}
          desktopWidth={672}
        />
      </div>

      <main data-maple-result={data && !loading ? 'true' : undefined} className={`maple-result-content relative max-w-[1600px] mx-auto px-6 pb-6 ${data ? 'pt-2 mt-0' : error ? 'pt-6 mt-4' : 'pt-0 mt-0'}`}>
        <SearchStatus 
          loading={loading}
          isScanningBest={isScanningBest}
          data={data}
          error={error}
          handleSearch={() => handleSearch(undefined, undefined, { lightweight: toolsOnly })}
        />

        {data && !loading && toolsOnly && <React.Suspense fallback={<ResultLoading />}>
          <MapleTools data={data} favorites={favorites} toggleFavorite={toggleFavorite} toolsOnly onFull={() => { setCharacterName(data.basic.character_name); void handleSearch(undefined, data.basic.character_name); }} />
        </React.Suspense>}
        {data && !loading && hasFullData && (
          <div style={{ display: toolsOnly ? 'none' : 'contents' }}>
            <React.Suspense fallback={<ResultLoading />}>
            <MainDashboard
              data={data}
              apiKey={apiKey || ''}
              loading={loading}
              isScanningBest={isScanningBest}
              getStatVal={getStatVal}
              detailedStats={detailedStats}
              favorites={favorites}
              toggleFavorite={toggleFavorite}
              setShowShareModal={setShowShareModal}
              analyzing={analyzing}
              handleAiAnalyze={handleAiAnalyze}
              aiAnalysis={aiAnalysis}
              abilityPreset={abilityPreset}
              setAbilityPreset={setAbilityPreset}
              currentAbilityInfo={currentAbilityInfo}
              getAbilityStyle={getAbilityStyle}
              onSelectCharacter={selectDashboardCharacter}
            />
            <SurveyCard source="result" />
            </React.Suspense>

            <React.Suspense fallback={null}>
            <CharacterGrowthHistory data={data} apiKey={apiKey || ''} />
            </React.Suspense>

            <React.Suspense fallback={null}>
            <AiAnalysisPanel
              analyzing={analyzing}
              aiAnalysis={aiAnalysis}
              error={error}
              dropRateWarningData={dropRateWarningData}
              isHighScore={isHighScore}
              aiResultRef={aiResultRef}
              handleAiAnalyze={handleAiAnalyze}
              onShowKeySettings={openKeySettings}
              setDropRateWarningData={setDropRateWarningData}
              geminiModel={geminiModel}
              elapsedTime={elapsedTime}
              progressMessage={progressMessage}
            />
            </React.Suspense>

          {deferredDetailsData && (
            <React.Suspense fallback={null}>
              <CharacterDetails
                data={deferredDetailsData}
                apiKey={apiKey || ''} // 傳入 apiKey
              />
            </React.Suspense>
          )}
          {showShareModal && (
            <React.Suspense fallback={null}>
              <ShareModal characterName={data.basic.character_name} onClose={() => setShowShareModal(false)} />
            </React.Suspense>
          )}
          </div>
        )}

        {!data && !loading && !error && (
          <>
            <RecentPowerRanking
              queryName={characterName}
              onSelectCharacter={selectCharacter}
            />
          </>
        )}
      </main>
          {(!data && !loading && !error) && (
            <UpdateLogBoard />
          )}
          <div className="maple-manual-ad-inline maple-manual-ad-bottom" aria-label="頁尾廣告">
            <MapleContainerResponsiveAdPlacement
              fixedSlotId={MAPLESTORY_AD_SLOTS.pageBottom}
              responsiveSlotId={MAPLESTORY_AD_SLOTS.pageBottomMobile}
            />
          </div>
          <style>{`
            .custom-vp-tip-danger {
               box-sizing: border-box;
               max-width: 28rem;
               margin-left: 1rem;
               margin-right: 1rem;
               padding-left: 1rem;
               padding-right: 1rem;
               display: block;
            }
            .custom-vp-tip {
              background: rgba(0,255,238,0.12);
              /* #00FFEE 主題色系 */
              box-sizing: border-box;
              width: 100%;
              max-width: 42rem;
              margin-left: auto;
              margin-right: auto;
              padding-left: 1rem;
              padding-right: 1rem;
              display: block;
              border-left: 4px solid #00FFEE;
              color: #b8fff9;
            }
            @media (min-width: 640px) {
              .custom-vp-tip-danger,
              .custom-vp-tip {
                max-width: 42rem;
                margin-left: auto;
                margin-right: auto;
                padding-left: 1.5rem;
                padding-right: 1.5rem;
              }
            }
            .custom-vp-tip .font-bold {
              color: #00FFEE;
            }
            .custom-vp-tip li {
              color: #b8fff9;
            }
            .dark .custom-vp-tip {
              background: rgba(0,255,238,0.18) !important;
              border-left: 4px solid #00FFEE !important;
              color: #99ffff !important;
            }
            .dark .custom-vp-tip .font-bold {
              color: #00FFEE !important;
            }
            .dark .custom-vp-tip li {
              color: #99ffff !important;
            }
            .custom-vp-tip .font-bold {
              color: #0ea5e9;
            }
            .custom-vp-tip li {
              color: #0369a1;
            }
            .dark .custom-vp-tip {
              background: linear-gradient(90deg, #0f172a 0%, #164e63 100%);
              border-left: 4px solid #38bdf8;
              color: #bae6fd;
            }
            .dark .custom-vp-tip .font-bold {
              color: #38bdf8;
            }
            .dark .custom-vp-tip li {
              color: #bae6fd;
            }
            .dark .custom-vp-tip {
              background: linear-gradient(90deg, #23263a 0%, #1e2130 100%);
            }
          `}</style>
    </div>
  );
};

const MaintenanceView: React.FC<{
  onUnlock: (key: string) => Promise<void>;
  unlocking: boolean;
  unlockError: string;
}> = ({ onUnlock, unlocking, unlockError }) => {
  const clickCount = React.useRef(0);
  const resetTimer = React.useRef<number | null>(null);

  React.useEffect(() => () => {
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
  }, []);

  const handleTitleClick = () => {
    clickCount.current += 1;
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => {
      clickCount.current = 0;
    }, 3000);

    if (clickCount.current < 5) return;
    clickCount.current = 0;
    const enteredKey = window.prompt('請輸入維護專用密碼')?.trim();
    if (enteredKey) void onUnlock(enteredKey);
  };

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-[1600px] flex-col items-center justify-center px-6 py-16 text-slate-200">
      <div
        className="maple-maintenance-brand mb-8 flex select-none items-center gap-3 rounded-lg"
        onClick={handleTitleClick}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            handleTitleClick();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label="新楓之谷戰力分析"
      >
        <span className="flex h-12 w-12 items-center justify-center">
          <img
            src={mapleAsset('Maple_Icon.webp')}
            alt=""
            className="h-12 w-12 object-contain"
            decoding="async"
          />
        </span>
        <h1 className="maple-hero-title m-0 text-2xl font-bold text-white">新楓之谷戰力分析</h1>
      </div>
      <section className="maple-maintenance-card w-full max-w-2xl rounded-2xl border border-slate-700/80 bg-[#161b22]/95 px-6 py-10 text-center shadow-2xl shadow-black/20 backdrop-blur-sm sm:px-10 sm:py-12">
        <div className="maple-maintenance-icon mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/10 text-amber-300 shadow-lg shadow-amber-950/20" aria-hidden="true">
          <Construction className="h-7 w-7" strokeWidth={1.8} />
        </div>
        <h2 className="maple-maintenance-heading m-0 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
          系統維護與架構重構中
        </h2>
        <p className="maple-maintenance-copy mx-auto mt-5 max-w-xl text-sm leading-7 text-slate-400 sm:text-base">
          戰力分析與相關角色工具目前暫停服務，進行後端架構升級與最佳化，敬請見諒。
        </p>
        {unlocking && <p className="mt-4 text-sm font-medium text-cyan-400">正在驗證密碼…</p>}
        {!unlocking && unlockError && <p className="mt-4 text-sm font-medium text-rose-400">{unlockError}</p>}
      </section>
    </main>
  );
};

const MaintenanceStatusLoading = () => {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 350);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <main
      className="mx-auto flex min-h-[70vh] max-w-[1600px] items-center justify-center px-6 py-16"
      aria-busy="true"
      aria-label="正在確認戰力分析服務狀態"
    >
      {visible && (
        <div className="flex items-center text-sm font-medium text-slate-400">
          <span className="mr-3 h-5 w-5 animate-spin rounded-full border-2 border-cyan-400/25 border-t-cyan-400" aria-hidden="true" />
          正在確認服務狀態…
        </div>
      )}
    </main>
  );
};

const getInitialBypassKey = () => {
  if (typeof window === 'undefined') return '';
  return readSavedBypassKey();
};

const App: React.FC = () => {
  const [bypassKey, setBypassKey] = useState(getInitialBypassKey);
  const [maintenanceEnabled, setMaintenanceEnabled] = useState<boolean | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  const unlock = React.useCallback(async (key: string) => {
    setUnlocking(true);
    setUnlockError('');
    try {
      if (!await validateMaintenanceBypass(key)) {
        setUnlockError('密碼錯誤或已失效，請重新輸入。');
        return;
      }
      saveBypassKey(key);
      setBypassKey(key);
    } catch {
      setUnlockError('無法連線至驗證服務，請稍後再試。');
    } finally {
      setUnlocking(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    const loadMaintenanceStatus = async () => {
      try {
        const response = await fetch('/api/maintenance/status', {
          cache: 'no-store',
          headers: { accept: 'application/json' },
        });
        if (!response.ok) throw new Error(`Maintenance status failed: ${response.status}`);
        const payload = await response.json() as { maintenance?: unknown };
        if (!cancelled) setMaintenanceEnabled(payload.maintenance === true);
      } catch {
        // Fail closed if the status endpoint is unavailable so a deployment
        // cannot accidentally expose the tool while its lock state is unknown.
        if (!cancelled) setMaintenanceEnabled(true);
      }
    };

    void loadMaintenanceStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    const url = new URL(window.location.href);
    const queryKey = url.searchParams.get('bypass_key')?.trim();
    if (queryKey) {
      url.searchParams.delete('bypass_key');
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
      void unlock(queryKey);
    }

    const handleMaintenanceLock = () => setBypassKey('');
    const handleStorage = (event: StorageEvent) => {
      if (event.key === BYPASS_STORAGE_KEY || event.key === BYPASS_EXPIRY_STORAGE_KEY) {
        setBypassKey(readSavedBypassKey());
      }
    };
    window.addEventListener(MAINTENANCE_LOCK_EVENT, handleMaintenanceLock);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(MAINTENANCE_LOCK_EVENT, handleMaintenanceLock);
      window.removeEventListener('storage', handleStorage);
    };
  }, [unlock]);

  React.useEffect(() => {
    if (!bypassKey) return;
    const remaining = readBypassExpiresAt() - Date.now();
    if (remaining <= 0) {
      lockMaintenanceView();
      return;
    }
    const timer = window.setTimeout(lockMaintenanceView, remaining);
    return () => window.clearTimeout(timer);
  }, [bypassKey]);

  if (maintenanceEnabled === false) return <AuthorizedApp bypassKey="" />;
  if (bypassKey) return <AuthorizedApp bypassKey={bypassKey} />;
  if (maintenanceEnabled === null) return <MaintenanceStatusLoading />;
  return <MaintenanceView onUnlock={unlock} unlocking={unlocking} unlockError={unlockError} />;
};

export default App;
