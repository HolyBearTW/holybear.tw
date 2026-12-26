

import { mapleAsset } from '../assets';
import { getJobBackgroundMap, SERVER_ICONS } from '../constants';
import React from 'react';
import { calculateWeeklyGrowth } from './ExpTrendChart';
import { ThumbsUp, Star, Globe, Zap, Info, Mail, Share2, Loader2, Wand2, Sword, Shield, Flame, Calculator, ImageDown, LayoutGrid, X } from 'lucide-react';
import StatCard from './StatCard';
import './dashboard.css';
import MapleTools from './MapleTools';
import StatRadarChart from './StatRadarChart';
import PresetSwitcher from './PresetSwitcher';
import StatTooltip from './StatTooltip';
import DetailedStats from './DetailedStats';
import EquipmentGrid from './EquipmentGrid';
import CashEquipmentGrid from './CashEquipmentGrid';
import {
  fetchHolyBearCharacterRank,
  invalidateHolyBearRankingCache,
  HolyBearCharacterRank,
} from '../services/holyBearService';
import GrowthTracker from './GrowthTracker';
import MapleFeatureTour, { GrowthTrackingState } from './MapleFeatureTour';
import { fetchWeeklyHistory, findBestDateInPastWeek } from '../services/nexonService';
import { getStatBreakdown } from '../services/statCalculator';
import RelatedCharacters from './RelatedCharacters';
import CharacterAvatar, { useCharacterMapScene } from './CharacterAvatar';
import { resetCharacterMapScene, storeCharacterMapScene } from '../mapScenePreference';
import {
  buildCharacterAppearanceUrl,
  CharacterAppearanceSettings,
  readCharacterAppearance,
  storeCharacterAppearance,
} from '../characterAppearance';
import { getJobArtwork } from '../jobArtwork';
import JobArtworkDecoration from './JobArtworkDecoration';
import PowerTicker from './PowerTicker';
import { formatCharacterLiberationStage } from '../services/growthEventFormat';

// Keep the calculator and its formula code out of the character result's first paint.
const CharacterCalculatorModal = React.lazy(() => import('./CharacterCalculatorModal'));
const BossDamageCalculatorModal = React.lazy(() => import('./BossDamageCalculatorModal'));
const CharacterCardModal = React.lazy(() => import('./CharacterCardModal'));
const GuildLookupModal = React.lazy(() => import('./GuildLookupModal'));

interface MainDashboardProps {
    data: any;
    apiKey: string;
    loading: boolean;
    isScanningBest: boolean;
    getStatVal: (key: string) => string | number;
    detailedStats: any[];
    favorites?: string[];
    toggleFavorite?: (e: any, name: string) => void;
    setShowShareModal?: (show: boolean) => void;
    analyzing?: boolean;
    handleAiAnalyze?: () => void;
    aiAnalysis?: string | null;
    abilityPreset?: number;
    setAbilityPreset?: (preset: number) => void;
    currentAbilityInfo?: any[];
    getAbilityStyle?: (grade: string) => string;
    onSelectCharacter: (name: string) => void;
}

const formatNumber = (val: string | number) => {
  if (val === '-' || val == null) return '-';
  const valStr = String(val);
  return parseInt(valStr.replace(/,/g, '') || '0').toLocaleString();
};

interface RecentPowerRankHandle {
  refresh: () => void;
}

interface RecentPowerRankStatusProps {
  characterName: string;
  characterLevel: number;
  ocid?: string;
}

const RecentPowerRankStatus = React.forwardRef<RecentPowerRankHandle, RecentPowerRankStatusProps>(({
  characterName,
  characterLevel,
  ocid,
}, ref) => {
  const [recentPowerRank, setRecentPowerRank] = React.useState<HolyBearCharacterRank | null>(null);
  const [status, setStatus] = React.useState<'loading' | 'syncing' | 'found' | 'not-found' | 'error'>('loading');
  const [refreshKey, setRefreshKey] = React.useState(0);

  React.useImperativeHandle(ref, () => ({
    refresh: () => {
      invalidateHolyBearRankingCache();
      setRefreshKey((current) => current + 1);
    },
  }), []);

  React.useEffect(() => {
    let active = true;
    setRecentPowerRank(null);
    setStatus('loading');

    fetchHolyBearCharacterRank(characterName)
      .then((result) => {
        if (!active) return;
        setRecentPowerRank(result);
        setStatus(result ? 'found' : 'not-found');
      })
      .catch(() => {
        if (!active) return;
        setRecentPowerRank(null);
        setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [characterName, refreshKey]);

  if (status === 'loading') return <span className="text-slate-500">正在查詢近期排名...</span>;
  if (status === 'syncing') return <span className="text-emerald-400">正在同步近期戰力排名中...</span>;
  if (status === 'found' && recentPowerRank) {
    return (
      <span className="maple-focus-power-rank font-semibold text-yellow-300">
        近期戰力排名：第 {recentPowerRank.rank.toLocaleString()} / {recentPowerRank.total.toLocaleString()} 名
      </span>
    );
  }
  if (status === 'error') return <span className="text-slate-500">近期排名暫時無法取得</span>;
  return <span className="text-slate-500">未列入近期戰力排名</span>;
});

RecentPowerRankStatus.displayName = 'RecentPowerRankStatus';

const WeeklyGrowthValue = React.memo(({ characterName, apiKey }: { characterName: string; apiKey: string }) => {
  const [historyData, setHistoryData] = React.useState<any[] | null>(null);

  React.useEffect(() => {
    let active = true;
    fetchWeeklyHistory(characterName, apiKey)
      .then((history) => {
        if (active) setHistoryData(history || []);
      })
      .catch(() => {
        if (active) setHistoryData([]);
      });
    return () => {
      active = false;
    };
  }, [characterName, apiKey]);

  return <>{historyData ? calculateWeeklyGrowth(historyData) : '- %'}</>;
});

WeeklyGrowthValue.displayName = 'WeeklyGrowthValue';

function CombatPowerDisplay({ characterName, apiKey, current }: {
  characterName: string;
  apiKey: string;
  current: string | number;
}) {
  const [record, setRecord] = React.useState<{ date: string; combatPower: number } | null>(null);
  const [mode, setMode] = React.useState<'current' | 'loading' | 'best' | 'error'>('current');
  const best = mode === 'best' ? record : null;

  async function togglePower() {
    if (mode === 'loading') return;
    if (record) {
      setMode(best ? 'current' : 'best');
      return;
    }
    setMode('loading');
    try {
      const result = await findBestDateInPastWeek(characterName, apiKey);
      setRecord(result);
      setMode(result ? 'best' : 'error');
    } catch {
      setMode('error');
    }
  }

  return (
    <button type="button" data-no-glass="" className="maple-power-toggle"
      aria-busy={mode === 'loading'} aria-disabled={mode === 'loading'} onClick={togglePower}>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold">
        <span className="inline-flex items-center gap-1">
          <Flame size={17} aria-hidden="true" />
          {characterName} 的{best ? '近七日最高戰力' : '戰鬥力'}
        </span>
        {best && <time className="text-xs" dateTime={best.date}>{best.date.replace(/-/g, '/')}</time>}
        <span className="text-xs underline underline-offset-4">
          {best ? '切回原戰力' : mode === 'loading' ? '查詢中…' : mode === 'error' ? '查詢失敗，重試' : '查近七日最高'}
        </span>
      </span>
      <span className="maple-power-value block" aria-live="polite">
        <PowerTicker value={best?.combatPower ?? current} />
      </span>
    </button>
  );
}

function allowMotion() {
  return !document.documentElement.classList.contains('holy-bear-constrained-device') &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const MainDashboard: React.FC<MainDashboardProps> = ({
    data,
    apiKey,
    loading,
    isScanningBest,
    getStatVal,
    detailedStats,
    favorites = [],
    toggleFavorite = () => {},
    setShowShareModal = () => {},
    analyzing = false,
    handleAiAnalyze = () => {},
    aiAnalysis = null,
    abilityPreset = 1,
    setAbilityPreset = () => {},
    currentAbilityInfo = [],
    getAbilityStyle = () => '',
    onSelectCharacter,
}) => {
    const hasRecentLogin = String(data.basic.access_flag).toLowerCase() === 'true';
    const [showRecentLoginStatus, setShowRecentLoginStatus] = React.useState(false);
    const [showCalculator, setShowCalculator] = React.useState(false);
    const [showBossDamageCalculator, setShowBossDamageCalculator] = React.useState(false);
    const [showCharacterCard, setShowCharacterCard] = React.useState(false);
    const [showGuildLookup, setShowGuildLookup] = React.useState(false);
    const [growthTrackingState, setGrowthTrackingState] = React.useState<GrowthTrackingState>('loading');
    const recentPowerRankRef = React.useRef<RecentPowerRankHandle>(null);
    const growthButtonRef = React.useRef<HTMLButtonElement>(null);
    const toolsButtonRef = React.useRef<HTMLButtonElement>(null);
    const toolsDialog = React.useRef<HTMLDialogElement>(null);
    const [showTools, setShowTools] = React.useState(false);
    const abilityList = React.useRef<HTMLDivElement>(null);
    const previousPreset = React.useRef(abilityPreset);
    const portraitFrame = React.useRef<number | null>(null);
    const portraitPointer = React.useRef({ x: 0, y: 0 });
    const cancelPortraitFrame = React.useCallback(() => {
      if (portraitFrame.current !== null) window.cancelAnimationFrame(portraitFrame.current);
      portraitFrame.current = null;
    }, []);
    React.useLayoutEffect(() => cancelPortraitFrame, [cancelPortraitFrame]);

    function movePortrait(event: React.PointerEvent<HTMLDivElement>) {
      if (event.pointerType !== 'mouse') return;
      const pointer = portraitPointer.current;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (portraitFrame.current !== null) return;
      const banner = event.currentTarget;
      portraitFrame.current = window.requestAnimationFrame(() => {
        portraitFrame.current = null;
        if (!allowMotion()) return;
        const box = banner.getBoundingClientRect();
        banner.style.setProperty('--portrait-x', String(pointer.x - box.left - box.width / 2));
        banner.style.setProperty('--portrait-y', String(pointer.y - box.top - box.height / 2));
      });
    }

    React.useLayoutEffect(() => {
      const from = previousPreset.current;
      previousPreset.current = abilityPreset;
      if (from === abilityPreset || !allowMotion()) return;
      const animation = abilityList.current!.animate([
        { opacity: .25, transform: `translateX(${abilityPreset > from ? 16 : -16}px)` },
        { opacity: 1, transform: 'none' },
      ], { duration: 230, easing: 'cubic-bezier(.2,.8,.2,1)' });
      return () => animation.cancel();
    }, [abilityPreset]);

    function animateTools(closing: boolean) {
      const panel = toolsDialog.current!;
      if (!allowMotion()) {
        if (closing) panel.close();
        return;
      }
      const source = toolsButtonRef.current!.getBoundingClientRect();
      const box = panel.getBoundingClientRect();
      const dx = source.left + source.width / 2 - box.left - box.width / 2;
      const dy = source.top + source.height / 2 - box.top - box.height / 2;
      const motion = panel.animate([
        { opacity: 0, transform: `translate(${dx}px,${dy}px) scale(${source.width / box.width},${source.height / box.height})` },
        { opacity: 1, transform: 'none' },
      ], {
        duration: closing ? 190 : 320, direction: closing ? 'reverse' : 'normal',
        easing: closing ? 'ease-in' : 'cubic-bezier(.2,.82,.24,1)',
      });
      if (closing) motion.onfinish = () => panel.close();
    }
    React.useLayoutEffect(() => {
      if (!showTools) return;
      toolsDialog.current!.showModal();
      animateTools(false);
    }, [showTools]);
    const characterCardButtonRef = React.useRef<HTMLButtonElement>(null);
    const aiCheckButtonRef = React.useRef<HTMLButtonElement>(null);
    const calculatorButtonRef = React.useRef<HTMLButtonElement>(null);
    const bossCalculatorButtonRef = React.useRef<HTMLButtonElement>(null);
    const appearanceCharacterKey = String(data.ocid || data.basic.character_name || '');
    const [appearanceState, setAppearanceState] = React.useState<{
      characterKey: string;
      settings: CharacterAppearanceSettings;
    }>(() => ({
      characterKey: appearanceCharacterKey,
      settings: readCharacterAppearance(appearanceCharacterKey),
    }));
    const appearanceSettings = appearanceState.characterKey === appearanceCharacterKey
      ? appearanceState.settings
      : readCharacterAppearance(appearanceCharacterKey);
    const characterAppearanceImage = React.useMemo(
      () => buildCharacterAppearanceUrl(data.basic.character_image, appearanceSettings),
      [appearanceSettings, data.basic.character_image],
    );
    const hasJobArtwork = Boolean(getJobArtwork(data.basic.character_class));
    const guildName = String(data.basic.character_guild_name || '').trim();
    const guildWorldName = String(data.basic.world_name || '').trim();
    const { android_preset_1, android_preset_2, android_preset_3 } = data.androidEquipment ?? {};
    const androidPresets = [android_preset_1, android_preset_2, android_preset_3];
    const activeAndroid = androidPresets[(data.equipment.preset_no || 1) - 1] ?? android_preset_1 ?? undefined;
    const profileMapId = getJobBackgroundMap(data.basic.character_class);
    const profileBannerScene = mapleAsset(`map-banners/${profileMapId}.webp`);
    const selectedMapId = useCharacterMapScene(
      data.basic.character_name,
      data.basic.character_class,
    );

    React.useEffect(() => {
      setAppearanceState({
        characterKey: appearanceCharacterKey,
        settings: readCharacterAppearance(appearanceCharacterKey),
      });
    }, [appearanceCharacterKey]);

    const handleAppearanceSettingsChange = React.useCallback((settings: CharacterAppearanceSettings) => {
      setAppearanceState({ characterKey: appearanceCharacterKey, settings });
      storeCharacterAppearance(appearanceCharacterKey, settings);
    }, [appearanceCharacterKey]);

    const handleSelectedMapIdChange = React.useCallback((mapId: string) => {
      storeCharacterMapScene(data.basic.character_name, mapId);
    }, [data.basic.character_name]);

    const handleResetMapScene = React.useCallback(() => {
      resetCharacterMapScene(data.basic.character_name, data.basic.character_class);
    }, [data.basic.character_class, data.basic.character_name]);

    React.useEffect(() => {
      setGrowthTrackingState('loading');
      setShowGuildLookup(false);
    }, [data.ocid]);

    const handleTrackingComplete = React.useCallback(() => {
      recentPowerRankRef.current?.refresh();
    }, []);

    return (
        <div className="maple-dashboard grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="maple-power-board maple-result-surface lg:col-span-12" aria-label="戰力總覽">
              <div className="maple-power-summary relative">
                 <CombatPowerDisplay key={data.basic.character_name} characterName={data.basic.character_name}
                   apiKey={apiKey} current={getStatVal('Combat Power')} />
                 <div className="mt-2 text-xs" role="status">
                   <RecentPowerRankStatus
                     ref={recentPowerRankRef}
                     characterName={data.basic?.character_name || ''}
                     characterLevel={Number(data.basic?.character_level || 0)}
                     ocid={data.ocid}
                   />
                 </div>
              </div>
              <div className="maple-force-stats">
                <StatCard label="星力" value={getStatVal('Star Force')} icon={<Star size={14} />} highlight />
                <StatCard label="神祕力量" subValue="ARC" value={getStatVal('Arcane Power')} />
                <StatCard label="真實之力" subValue="AUT" value={getStatVal('Authentic Force')} />
              </div>
            </section>
            <div className="h-full space-y-4 lg:col-span-3" data-maple-side-ad-anchor="profile">
               <div className={`maple-result-surface relative h-full ${hasJobArtwork ? 'overflow-visible' : 'overflow-hidden'} rounded-xl border border-t-0 border-slate-800 bg-[#161b22] shadow-xl group`}>
                  <div className={`maple-profile-banner relative -mt-px h-[calc(8rem+1px)] overflow-hidden bg-transparent ${hasJobArtwork ? 'maple-profile-banner--artwork' : ''}`}
                    onPointerMove={movePortrait}
                    onPointerLeave={event => {
                      cancelPortraitFrame();
                      event.currentTarget.style.removeProperty('--portrait-x');
                      event.currentTarget.style.removeProperty('--portrait-y');
                    }}>
                      <div className="maple-profile-scene absolute -inset-px overflow-hidden">
                        <img
                          key={profileMapId}
                          src={profileBannerScene}
                          alt=""
                          data-profile-map-scene={profileMapId}
                          aria-hidden="true"
                          loading="eager"
                          decoding="async"
                          className="maple-profile-city absolute inset-0 h-full w-full object-cover object-center opacity-[0.68]"
                        />
                        <div className="maple-profile-shade absolute inset-0 bg-gradient-to-b from-transparent to-[#161b22]"></div>
                      </div>
                      <JobArtworkDecoration
                        jobName={data.basic.character_class}
                        characterGender={data.basic.character_gender}
                        characterKey={appearanceCharacterKey}
                      />
                  </div>
                  <div className="px-5 relative z-10 -mt-16 flex flex-col items-center pb-5">
                      <button
                        type="button"
                        className="maple-avatar-button relative z-10 mb-3"
                        aria-label={`近7日登入狀態：${hasRecentLogin ? '有登入' : '未登入'}`}
                        onMouseEnter={() => setShowRecentLoginStatus(true)}
                        onMouseLeave={() => setShowRecentLoginStatus(false)}
                        onFocus={() => setShowRecentLoginStatus(true)}
                        onBlur={() => setShowRecentLoginStatus(false)}
                        onClick={() => setShowRecentLoginStatus(true)}
                      >
                          <span
                            className={`maple-recent-login-ring pointer-events-none absolute inset-0.5 z-10 rounded-full border-[3px] animate-pulse ${hasRecentLogin
                              ? 'border-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9),0_0_18px_rgba(34,197,94,0.5)]'
                              : 'border-red-400 shadow-[0_0_8px_rgba(248,113,113,0.9),0_0_18px_rgba(239,68,68,0.5)]'
                            }`}
                            aria-hidden="true"
                          />
                          <div className="relative w-32 h-32 rounded-full bg-[#0a0c10] border-4 border-[#1f242e] shadow-2xl overflow-hidden flex items-center justify-center">
                              <CharacterAvatar
                                characterName={data.basic.character_name}
                                characterClass={data.basic.character_class}
                                characterImage={characterAppearanceImage}
                                alt="Character"
                                className="relative z-10 w-[150%] h-[150%] object-cover mt-8"
                              />
                          </div>
                          {showRecentLoginStatus && (
                            <span
                              role="status"
                              className={`maple-recent-login-tooltip pointer-events-none absolute left-1/2 -top-10 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border bg-[#0d1117]/95 px-3 py-1.5 text-xs font-bold shadow-lg backdrop-blur-sm ${hasRecentLogin
                                ? 'border-emerald-400/40 text-emerald-300 shadow-emerald-950/40'
                                : 'border-red-400/40 text-red-300 shadow-red-950/40'
                              }`}
                            >
                              近7日登入：{hasRecentLogin ? '有登入' : '未登入'}
                            </span>
                          )}
                      </button>
                      <h2 className="text-2xl font-bold text-white mb-1 text-center">{data.basic.character_name}</h2>
                      <div className="flex flex-wrap justify-center items-center gap-2 text-xs text-slate-400 mb-6">
                         <span className="flex items-center gap-1"><ThumbsUp className="w-3 h-3" /> {data.stat.pop || 0}</span>
                         <span className="text-slate-600">|</span>
                         <span className="flex items-center gap-1">
                           {data.basic.character_gender === 'male' || data.basic.character_gender === '男' ? (
                             <span style={{color:'#3b82f6'}}>♂</span>
                           ) : data.basic.character_gender === 'female' || data.basic.character_gender === '女' ? (
                             <span style={{color:'#f472b6'}}>♀</span>
                           ) : (
                             <span style={{color:'#64748b'}}>?</span>
                           )}
                         </span>
                         <span className="text-slate-600">|</span>
                         {guildName ? (
                           <button
                             type="button"
                             className="underline decoration-dotted underline-offset-2 hover:text-indigo-300 focus-visible:text-indigo-300 focus-visible:outline-none"
                             aria-label={`查詢公會 ${guildName}`}
                             onClick={() => setShowGuildLookup(true)}
                           >
                             {guildName}
                           </button>
                         ) : (
                           <span>無公會</span>
                         )}
                         <span className="text-slate-600">|</span>
                         <span className="flex items-center gap-1">
                           {SERVER_ICONS[data.basic.world_name] ? <img src={SERVER_ICONS[data.basic.world_name]} alt={data.basic.world_name} className="w-4 h-4 object-contain align-middle" /> : <Globe className="w-3 h-3 text-indigo-400 align-middle" />}
                           <span className="text-indigo-400">{data.basic.world_name}</span>
                         </span>
                         <div className="maple-profile-actions">
                         <button type="button" aria-label="收藏角色" aria-pressed={favorites.includes(data.basic.character_name)} onClick={(e) => toggleFavorite(e, data.basic.character_name)} className={`maple-favorite p-1 rounded-full ${favorites.includes(data.basic.character_name) ? 'text-yellow-400' : 'text-slate-400'}`}><Star className={`w-4 h-4 ${favorites.includes(data.basic.character_name) ? 'fill-yellow-400' : ''}`} /></button>
                         <button type="button" aria-label="分享角色" onClick={() => setShowShareModal(true)} className="p-1 text-slate-400 hover:text-indigo-400"><Share2 className="w-4 h-4" /></button>
                         </div>
                      </div>
                      
                      <div className="maple-profile-level w-full mb-4 p-3 bg-[#0d1117]/80 rounded-xl border border-slate-800">
                         <div className="flex justify-between items-baseline mb-1">
                            <span className="text-sm font-bold text-white">{data.basic.character_class}</span>
                            <span className="text-xs text-slate-500">{data.basic.character_exp_rate}%</span>
                         </div>
                         <div className="text-2xl font-mono font-bold text-white mb-2">LV. {data.basic.character_level}</div>
                         <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div className="maple-exp-fill h-full bg-gradient-to-r from-indigo-500 to-cyan-400" style={{ transform: `scaleX(${Math.min(parseFloat(data.basic.character_exp_rate) || 0, 100) / 100})` }} />
                         </div>
                      </div>

                      <div className="maple-profile-facts w-full space-y-2 text-xs text-slate-400 mb-6 bg-[#0d1117]/50 p-3 rounded-lg border border-slate-800/50">
                         <div className="flex justify-between border-b border-slate-800/50 pb-1.5">
                            <span>建立日期</span>
                            <span className="text-slate-300 font-mono">{data.basic.character_date_create ? data.basic.character_date_create.split('T')[0] : '2021-03-24'}</span>
                         </div>
                         <div className="flex items-center justify-between border-b border-slate-800/50 pb-1.5">
                           <span className="whitespace-nowrap">七日成長</span>
                           <span className="text-slate-300 font-mono text-right w-24">
                            <WeeklyGrowthValue key={data.basic.character_name} characterName={data.basic.character_name} apiKey={apiKey} />
                           </span>
                         </div>
                         <div className="flex justify-between border-b border-slate-800/50 pb-1.5">
                            <span>聯盟戰地</span>
                            <span className="text-slate-300 font-mono">{data.union?.union_level ?? '尚無資料'}</span>
                         </div>
                         <div className="flex justify-between border-b border-slate-800/50 pb-1.5">
                            <span>神器等級</span>
                            <span className="text-slate-300 font-mono">{data.unionArtifact?.union_artifact_level ?? data.unionArtifact?.level ?? data.union?.union_artifact_level ?? 0}</span>
                         </div>
                         <div className="flex justify-between border-b border-slate-800/50 pb-1.5">
                            <span>武陵道場</span>
                            <span className="text-slate-300 font-mono">{data.dojo?.dojang_best_floor ? `${data.dojo.dojang_best_floor} 層` : '無紀錄'}</span>
                         </div>
                         <div className="flex justify-between border-b border-slate-800/50 pb-1.5">
                            <span>武器解放</span>
                            <span className="text-slate-300 font-mono">{formatCharacterLiberationStage(data.basic, data.equipment)}</span>
                         </div>
                         <div className="flex justify-between pt-0.5">
                            <span>更新時間</span>
                            <span className="text-slate-500 font-mono">{data.lastUpdated}</span>
                         </div>
                      </div>

                      <div className="maple-tool-grid">
                        <button type="button" ref={toolsButtonRef} className="maple-open-tools col-span-2 flex items-center justify-center font-bold"
                          aria-haspopup="dialog" onClick={() => setShowTools(true)}>
                          <LayoutGrid size={18} />角色工具
                        </button>
                      </div>
                      <GrowthTracker
                        ocid={data.ocid}
                        characterName={data.basic.character_name}
                        onTrackingComplete={handleTrackingComplete}
                        createButtonRef={growthButtonRef}
                        onTrackingStatusChange={setGrowthTrackingState}
                      />

                      <div className="maple-tool-grid">
                      <button ref={characterCardButtonRef} onClick={() => setShowCharacterCard(true)} aria-label={`生成 ${data.basic.character_name} 的角色圖卡`} className="maple-character-card-button w-full py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-violet-900/20 hover:translate-y-[-1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
                         <ImageDown className="w-4 h-4" aria-hidden="true" />
                         生成角色圖卡
                      </button>
                      <button ref={aiCheckButtonRef} onClick={handleAiAnalyze} disabled={analyzing} className="maple-ai-check-button mt-2.5 w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-900/20 hover:translate-y-[-1px]">
                         {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                         {analyzing ? '分析中，查看結果' : aiAnalysis ? '重新分析' : 'AI 健檢'}
                      </button>
                      <button ref={calculatorButtonRef} onClick={() => setShowCalculator(true)} className="maple-calculator-open-button mt-2.5 w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-900/20 hover:translate-y-[-1px]">
                         <Calculator className="w-4 h-4" />
                         戰力計算機
                      </button>
                      <button ref={bossCalculatorButtonRef} onClick={() => setShowBossDamageCalculator(true)} className="maple-boss-calculator-open-button mt-2.5 w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-rose-900/20 hover:translate-y-[-1px]">
                         <Flame className="w-4 h-4" />
                         BOSS 傷害計算機
                      </button>
                      </div>
                   </div>
               </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:col-span-9 lg:grid-cols-9">
            <div className="flex flex-col gap-6 lg:col-span-5">
               <div className="maple-focus-panel maple-result-surface bg-[#161b22] border border-slate-800 rounded-xl p-5 flex flex-col">
                  <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                     <Sword className="w-4 h-4" /> 焦點屬性
                  </h3>
                  <dl className="maple-key-stats">
                    <div><dt>最終傷害</dt><dd>{getStatVal('Final Damage')}%</dd></div>
                    <div><dt>BOSS 傷害</dt><dd><StatTooltip label="BOSS 傷害" breakdown={getStatBreakdown(data, 'BOSS怪物傷害')}>{getStatVal('Boss Damage')}%</StatTooltip></dd></div>
                    <div><dt>無視防禦率</dt><dd><StatTooltip label="無視防禦率" breakdown={getStatBreakdown(data, '無視防禦率')}>{getStatVal('Ignore Defense Rate')}%</StatTooltip></dd></div>
                    <div><dt>爆擊傷害</dt><dd><StatTooltip label="爆擊傷害" breakdown={getStatBreakdown(data, '爆擊傷害')}>{getStatVal('Critical Damage')}%</StatTooltip></dd></div>
                  </dl>
                  <div className="maple-combat-stats">
                     <div className="flex justify-between items-center text-sm border-b border-slate-800/50 pb-2">
                        <span className="flex items-center gap-2 text-slate-400"><Sword className="w-3.5 h-3.5 text-red-400" /> 傷害</span>
                        <span className="font-mono text-white">
                           <StatTooltip label="傷害" breakdown={getStatBreakdown(data, '傷害')}>
                              {getStatVal('傷害')}%
                           </StatTooltip>
                        </span>
                     </div>
                     <div className="flex justify-between items-center text-sm border-b border-slate-800/50 pb-2">
                        <span className="flex items-center gap-2 text-slate-400"><Sword className="w-3.5 h-3.5 text-slate-400" /> 一般怪物傷害</span>
                        <span className="font-mono text-white">{getStatVal('一般怪物傷害')}%</span>
                     </div>
                     <div className="flex justify-between items-center text-sm border-b border-slate-800/50 pb-2">
                        <span className="flex items-center gap-2 text-slate-400"><Sword className="w-3.5 h-3.5 text-slate-300" /> 攻擊力 / 魔攻</span>
                        <span className="font-mono text-white">
                           <StatTooltip label="攻擊力" breakdown={getStatBreakdown(data, '攻擊力')}>
                               {formatNumber(getStatVal('Attack Power'))}
                           </StatTooltip> 
                           <span className="mx-1">/</span> 
                           <StatTooltip label="魔法攻擊力" breakdown={getStatBreakdown(data, '魔法攻擊力')}>
                               {formatNumber(getStatVal('Magic Power'))}
                           </StatTooltip>
                        </span>
                     </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                      <Zap className="w-4 h-4 text-yellow-500" /> 內在潛能
                    </h3>
                    
                    <PresetSwitcher 
                      currentPreset={abilityPreset}
                      onPresetChange={setAbilityPreset}
                      activePresetNo={data.ability.preset_no ? parseInt(data.ability.preset_no) : 1}
                      label="潛能預設"
                      showBase={false} 
                    />

                    <div key={abilityPreset} ref={abilityList} className="maple-ability-list space-y-2 mb-2 mt-2" aria-live="polite">
                      {currentAbilityInfo.map((a: any, i: number) => (
                        <div key={i} className={`p-2.5 rounded text-xs font-medium border ${getAbilityStyle(a.ability_grade)} shadow-sm`}>
                          <span className="ability-grade">{a.ability_grade}</span>
                          <span>{a.ability_value}</span>
                        </div>
                      ))}
                      {currentAbilityInfo.length === 0 && (
                        <div className="text-center text-slate-500 py-4 text-xs">此預設未配置潛能</div>
                      )}
                    </div>
                  </div>
               </div>
               <div className="maple-radar-panel maple-result-surface"><StatRadarChart data={data} /></div>
            </div>

            <div className="flex flex-col gap-6 lg:col-span-4 [&>*]:min-h-0 [&>*]:grow [&>*]:basis-auto" data-maple-side-ad-anchor="equipment">
                      <EquipmentGrid 
                 equipment={data.equipment} 
                 setEffect={data.setEffect}
                 characterImage={characterAppearanceImage}
                 androidEquipment={activeAndroid}
                 appearanceSettings={appearanceSettings}
                 onAppearanceSettingsChange={handleAppearanceSettingsChange}
                 selectedMapId={selectedMapId}
                 onSelectedMapIdChange={handleSelectedMapIdChange}
                 onResetMapScene={handleResetMapScene}
               />
                     {data.cashItemEquipment && <CashEquipmentGrid cashEquipment={data.cashItemEquipment} beautyEquipment={data.beautyEquipment} characterImage={data.basic.character_image} />}
            </div>
            </div>
            <section className="maple-detail-panel maple-result-surface lg:col-span-12" aria-label="詳細屬性">
              <DetailedStats data={data} detailedStats={detailedStats} getStatVal={getStatVal} />
              {/* Notice / Disclaimer */}
              <div className="maple-source-note text-slate-500">
                <div className="flex gap-2 items-start">
                  <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
                  <p className="leading-relaxed">資料來源為 Nexon Open API，所有數據皆為每 15 分鐘更新一次。 若顯示舊資料請稍後再試。</p>
                </div>
                <div className="flex gap-2 items-start">
                  <Mail className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
                  <p className="leading-relaxed">若數值與遊戲內不符，請聯繫站長聖小熊：<a href="mailto:support@holybear.tw" className="text-indigo-400 hover:underline hover:text-indigo-300 transition-colors">support@holybear.tw</a></p>
                </div>
              </div>
            </section>
            <div className="lg:col-span-12">
              <RelatedCharacters
                data={data}
                onSelectCharacter={onSelectCharacter}
              />
            </div>
            <dialog ref={toolsDialog} className="maple-tools-dialog" aria-labelledby="maple-tools-title"
              onClose={() => setShowTools(false)}
              onCancel={e => { e.preventDefault(); animateTools(true); }}
              onClick={e => { if (e.target === e.currentTarget) animateTools(true); }}>
              <header>
                <h2 id="maple-tools-title"><LayoutGrid size={19} />角色工具 · {data.basic.character_name}</h2>
                <button type="button" aria-label="關閉角色工具" onClick={() => animateTools(true)}><X size={20} /></button>
              </header>
              {showTools && <MapleTools data={data} favorites={favorites} toolsOnly={false} />}
            </dialog>
            {showCalculator && (
              <React.Suspense fallback={(
                <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 backdrop-blur-sm">
                  <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-[#161b22] px-5 py-3 text-sm font-bold text-emerald-300 shadow-2xl">
                    <Loader2 className="h-4 w-4 animate-spin" /> 正在開啟計算機...
                  </div>
                </div>
              )}>
                <CharacterCalculatorModal data={data} onClose={() => setShowCalculator(false)} />
              </React.Suspense>
            )}
            {showBossDamageCalculator && (
              <React.Suspense fallback={(
                <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 backdrop-blur-sm">
                  <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-[#161b22] px-5 py-3 text-sm font-bold text-rose-300 shadow-2xl">
                    <Loader2 className="h-4 w-4 animate-spin" /> 正在開啟 BOSS 傷害計算機...
                  </div>
                </div>
              )}>
                <BossDamageCalculatorModal data={data} apiKey={apiKey} onClose={() => setShowBossDamageCalculator(false)} />
              </React.Suspense>
            )}
            {showGuildLookup && guildName ? (
              <React.Suspense fallback={(
                <div className="fixed inset-0 z-[10020] flex items-center justify-center bg-black/70 backdrop-blur-sm">
                  <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-[#161b22] px-5 py-3 text-sm font-bold text-cyan-200 shadow-2xl">
                    <Loader2 className="h-4 w-4 animate-spin" /> 正在開啟公會查詢...
                  </div>
                </div>
              )}>
                <GuildLookupModal
                  onClose={() => setShowGuildLookup(false)}
                  initialGuildName={guildName}
                  initialWorldName={guildWorldName}
                  onSelectCharacter={(name) => {
                    setShowGuildLookup(false);
                    onSelectCharacter(name);
                  }}
                />
              </React.Suspense>
            ) : null}
            {showCharacterCard && (
              <React.Suspense fallback={(
                <div className="fixed inset-0 z-[10020] flex items-center justify-center bg-black/70 backdrop-blur-sm">
                  <div className="maple-character-card-loading flex items-center gap-2 rounded-xl border border-slate-700 bg-[#161b22] px-5 py-3 text-sm font-bold text-cyan-200 shadow-2xl">
                    <Loader2 className="h-4 w-4 animate-spin" /> 正在準備角色圖卡...
                  </div>
                </div>
              )}>
                <CharacterCardModal
                  data={data}
                  characterImage={characterAppearanceImage}
                  onClose={() => setShowCharacterCard(false)}
                />
              </React.Suspense>
            )}
            <MapleFeatureTour
              toolsTargetRef={toolsButtonRef}
              characterKey={data.ocid || data.basic.character_name}
              growthTrackingState={growthTrackingState}
              growthTargetRef={growthButtonRef}
              characterCardTargetRef={characterCardButtonRef}
              aiTargetRef={aiCheckButtonRef}
              calculatorTargetRef={calculatorButtonRef}
              bossCalculatorTargetRef={bossCalculatorButtonRef}
            />
          </div>
    );
};

export default React.memo(MainDashboard);
