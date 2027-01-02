import { GlassButton, GlassCard } from '@zakisheriff/liquid-glass';
import React, { useState, useRef, useEffect } from 'react';
import { Loader2, TrendingUp, Star, History, X, AlertCircle, LayoutGrid, ArrowLeft, Wrench, Search, CircleX } from 'lucide-react';
import { SERVER_ICONS } from '../constants';
import { fetchHolyBearCharacterRank, HolyBearCharacterRank } from '../services/holyBearService';
import { fetchCharacterBasic } from '../services/nexonService';
import { CharacterBasic } from '../types';
import UtilityToolsModal from './UtilityToolsModal';
import CharacterAvatar from './CharacterAvatar';
import frenzyTotemIcon from '../assets/newyear2027-frenzy-totem.webp?url';
import yetiWeaponIcon from '../assets/newyear2027-yeti-weapon.webp?url';
import labyrinthRingIcon from '../assets/newyear2027-labyrinth-ring.webp?url';
import './SearchForm.css';

// 2027 羊年大吉「新年的氣息」活動結束時間（台灣時間 UTC+8），活動結束後自動隱藏入口按鈕
const NEW_YEAR_EVENT_END_MS = new Date('2027-01-12T23:59:59+08:00').getTime();

export const NewYearEventBanner: React.FC<{ variant?: 'home' | 'result' }> = ({ variant = 'home' }) => {
    const [visible, setVisible] = useState(() => Date.now() <= NEW_YEAR_EVENT_END_MS);

    useEffect(() => {
        const remaining = NEW_YEAR_EVENT_END_MS - Date.now();
        if (remaining <= 0) {
            setVisible(false);
            return;
        }
        const delay = Math.min(remaining + 1000, 2147483647);
        const timer = window.setTimeout(() => {
            if (Date.now() > NEW_YEAR_EVENT_END_MS) setVisible(false);
        }, delay);
        return () => window.clearTimeout(timer);
    }, []);

    if (!visible) return null;

    const waveId = `maple-ny-wave-${variant}`;
    const cloudId = `maple-ny-cloud-${variant}`;
    const hornId = `maple-ny-horn-${variant}`;
    const starId = `maple-ny-star-${variant}`;

    return (
        <a
            href="/MSnewyear2027"
            data-no-glass
            className={`maple-newyear-cta${variant === 'result' ? ' maple-newyear-cta--result' : ''}`}
            title="前往 2027 羊年大吉・新年的氣息模擬器（2027/01/01 ～ 2027/01/12）"
        >
            <svg className="maple-newyear-waves" aria-hidden="true" width="100%" height="100%">
                <defs>
                    <pattern id={waveId} width="56" height="28" patternUnits="userSpaceOnUse" stroke="#ffe09e" fill="none" strokeWidth="1">
                        <path d="M0 28a28 28 0 0 1 56 0M5 28a23 23 0 0 1 46 0M10 28a18 18 0 0 1 36 0" />
                    </pattern>
                </defs>
                <rect width="100%" height="100%" fill={`url(#${waveId})`} />
            </svg>
            <svg className="maple-newyear-watermark" viewBox="0 0 560 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                <defs>
                    <g id={cloudId} fill="none" stroke="#ffe2a3" strokeWidth="2.2" strokeLinecap="round">
                        <path d="M0 30h96a10 10 0 0 0 0-20h-7A20 20 0 0 0 51 14a13 13 0 0 0-23 9H9" />
                        <path d="M22 38h54M44 23a6 6 0 1 0-10 0" />
                    </g>
                    <g id={hornId} fill="none" stroke="#ffe5aa" strokeWidth="2.6" strokeLinejoin="round">
                        <path d="M123 71C106 19 45 54 64 99c11 26 48 19 45-6-2-18-27-17-23-2 8-9 16 9 2 8-19-2-11-37 10-27l10 12Z" />
                        <path d="M107 111q-30-11-46 10 23 27 47 7" />
                    </g>
                    <path id={starId} d="M0-9Q1-1 8 0 1 1 0 9-1 1-8 0-1-1 0-9" fill="#fff0b5" />
                </defs>
                {/* 左右祥雲飄帶與星芒 */}
                <use href={`#${cloudId}`} transform="translate(56 44) scale(.92)" opacity=".72" />
                <use href={`#${cloudId}`} transform="translate(504 44) scale(-.92 .92)" opacity=".72" />
                <use href={`#${starId}`} x="170" y="30" opacity=".82" />
                <use href={`#${starId}`} x="390" y="30" opacity=".82" />
                <use href={`#${starId}`} transform="translate(135 88) scale(.72)" opacity=".65" />
                <use href={`#${starId}`} transform="translate(425 88) scale(.72)" opacity=".65" />
                {/* 置中 2027 羊年剪紙圖騰徽記 */}
                <g transform="translate(182 -14) scale(.65)">
                    <circle cx="150" cy="115" r="96" fill="#ffda8e" fillOpacity=".10" stroke="#ffe4a8" strokeWidth="2.2" />
                    <circle cx="150" cy="115" r="88" fill="none" stroke="#ffd885" strokeWidth="2.4" strokeDasharray="3 6" />
                    <use href={`#${hornId}`} />
                    <use href={`#${hornId}`} transform="translate(300) scale(-1 1)" />
                    <g fill="#ffe9b8" fillOpacity=".18" stroke="#ffebb8" strokeWidth="2.6" strokeLinejoin="round">
                        <path d="M90 112q-8-39 40-43h44q43 7 36 43 14 19-1 33-3 20-25 20-16 16-34 6-20 10-34-6-22 0-25-20-16-14-1-33Z" />
                        <path d="M95 101a21 21 0 0 1 13-31q2-20 24-18 17-18 36 0 22-2 24 18a21 21 0 0 1 13 31q-13 15-28 4-8 10-18 5-21 12-36-5-16 11-28-4Z" fillOpacity=".24" />
                    </g>
                    <path d="M147 84c-5-10 13-13 14-1 2 18-27 17-25-2q1-10 10-13" fill="none" stroke="#ffebb8" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M119 126q6-10 13 0m36 0q6-10 13 0m-41 11q4 7 10 0 6 7 10 0" fill="none" stroke="#ffebb8" strokeWidth="2.6" strokeLinecap="round" />
                    <path d="M145 132h10l-5 5Z" fill="#ffebb8" />
                </g>
            </svg>
            <span className="maple-newyear-cta-left">
                <span className="maple-newyear-icon" aria-hidden="true">🐑</span>
                <strong className="maple-newyear-title">新年的氣息</strong>
                <span className="maple-newyear-badge">2027 限定</span>
                <span className="maple-newyear-sub">超越箱 機率UP!</span>
            </span>
            <span className="maple-newyear-prizes" aria-label="超越箱大獎">
                <span className="maple-newyear-prize is-grand">
                    <img src={frenzyTotemIcon} alt="" aria-hidden="true" className="maple-newyear-prize-img is-pixel" />
                    <span>輪迴碑石</span>
                </span>
                <span className="maple-newyear-prize">
                    <img src={yetiWeaponIcon} alt="" aria-hidden="true" className="maple-newyear-prize-img" />
                    <span>小雪人武器選擇券</span>
                </span>
                <span className="maple-newyear-prize">
                    <img src={labyrinthRingIcon} alt="" aria-hidden="true" className="maple-newyear-prize-img is-wide" />
                    <span>迷宮主人動態名牌/聊天戒指</span>
                </span>
            </span>
            <span className="maple-newyear-go" aria-hidden="true">立即試抽 →</span>
        </a>
    );
};

interface SearchFormProps {
    apiKey?: string | null;
    selectedDate: string;
    setSelectedDate: (date: string) => void;
    characterName: string;
    setCharacterName: (name: string) => void;
    handleSearch: (e?: React.FormEvent, nameOverride?: string) => void;
    onToolsSearch: (name: string) => void;
    toolsOnly: boolean;
    handleBestSearch: (nameOverride?: string) => void;
    loading: boolean;
    isScanningBest: boolean;
    data: any;
    favorites: string[];
    toggleFavorite: (e: React.MouseEvent | undefined | null, name: string) => void;
    searchHistory: string[];
    setSearchHistory: (history: string[]) => void;
}

const SearchForm: React.FC<SearchFormProps> = ({
    apiKey,
    selectedDate,
    setSelectedDate,
    characterName,
    setCharacterName,
    handleSearch,
    onToolsSearch, toolsOnly, handleBestSearch,
    loading,
    isScanningBest,
    data,
    favorites,
    toggleFavorite,
    searchHistory,
    setSearchHistory
}) => {
    const [loadRanks, setLoadRanks] = useState(false);
    const [showHistory, setShowHistory] = useState(false);
    const [showUtilityTools, setShowUtilityTools] = useState(false);
    const utilityToolsTriggerRef = useRef<HTMLButtonElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const historyPanelRef = useRef<HTMLDivElement>(null);
    const [activeRow, setActiveRow] = useState<{ key: string; keyboard: boolean } | null>(null);
    const favoriteRows = favorites.map(name => ({ key: 'favorite:' + name, name }));
    const historyRows = searchHistory.map(name => ({ key: 'history:' + name, name }));
    const rows = [...favoriteRows, ...historyRows];
    const historyOpen = showHistory && rows.length > 0;
    const activeIndex = historyOpen ? rows.findIndex(row => row.key === activeRow?.key) : -1;
    const [draft, setDraft] = useState(characterName);
    const lastLocallyEditedName = useRef(characterName);
    const deferredNameTimer = useRef<number | null>(null);
    const [characterRanks, setCharacterRanks] = useState<Record<string, HolyBearCharacterRank | null>>({});
    const [rankUnavailable, setRankUnavailable] = useState<Set<string>>(() => new Set());
    const [characterBasics, setCharacterBasics] = useState<Record<string, CharacterBasic | null>>({});

    useEffect(() => {
        if (characterName !== lastLocallyEditedName.current) {
            lastLocallyEditedName.current = characterName;
            setDraft(characterName);
        }
    }, [characterName]);

    useEffect(() => () => {
        if (deferredNameTimer.current !== null) window.clearTimeout(deferredNameTimer.current);
    }, []);

    useEffect(() => {
        if (!loadRanks) return;
        const names = Array.from(new Set([...favorites, ...searchHistory]));
        if (names.length === 0) {
            setCharacterRanks({});
            setRankUnavailable(new Set());
            return;
        }

        let active = true;
        Promise.all(names.map(async (name) => {
            try {
                return { name, rank: await fetchHolyBearCharacterRank(name), unavailable: false };
            } catch {
                return { name, rank: null, unavailable: true };
            }
        }))
            .then((results) => {
                if (!active) return;
                React.startTransition(() => {
                    setCharacterRanks(Object.fromEntries(results.filter((result) => !result.unavailable).map((result) => [result.name, result.rank])));
                    setRankUnavailable(new Set(results.filter((result) => result.unavailable).map((result) => result.name)));
                });
            });

        return () => {
            active = false;
        };
    }, [favorites, searchHistory, loadRanks]);

    useEffect(() => {
        if (!showHistory) return;
        const names = Array.from(new Set([...favorites, ...searchHistory]));
        const namesMissingBasic = names.filter((name) => (
            !Object.prototype.hasOwnProperty.call(characterBasics, name)
        ));
        if (namesMissingBasic.length === 0) return;

        let active = true;
        Promise.all(namesMissingBasic.map(async (name) => [name, await fetchCharacterBasic(name, apiKey || '')] as const))
            .then((results) => {
                if (!active) return;
                React.startTransition(() => {
                    setCharacterBasics((current) => ({ ...current, ...Object.fromEntries(results) }));
                });
            });
        return () => { active = false; };
    }, [apiKey, characterBasics, favorites, searchHistory, showHistory]);

    const renderCharacterMeta = (name: string) => {
        const rankInfo = characterRanks[name];
        const entry = rankInfo?.entry;
        const basic = data?.basic.character_name === name ? data.basic : characterBasics[name];
        const hasRankLookup = Object.prototype.hasOwnProperty.call(characterRanks, name);
        const isRankUnavailable = rankUnavailable.has(name);
        const characterImage = basic?.character_image || entry?.characterImage;
        const characterClass = entry?.jobName || basic?.character_class || '';
        const worldName = entry?.worldName || basic?.world_name;
        return (
            <>
                <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-slate-800 ring-1 ring-slate-600/60">
                    {characterImage ? (
                        <CharacterAvatar characterName={name} characterClass={characterClass} characterImage={characterImage} alt="" className="absolute left-1/2 top-1/2 z-10 h-[72px] w-[72px] -translate-x-1/2 -translate-y-1/2 object-cover" aria-hidden="true" />
                    ) : <span className="flex h-full w-full items-center justify-center text-[10px] text-slate-500">?</span>}
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                        {worldName && SERVER_ICONS[worldName] ? <img src={SERVER_ICONS[worldName]} alt="" width={12} height={12} className="shrink-0" aria-hidden="true" /> : null}
                        <span className="truncate">{name}</span>
                    </div>
                    {loadRanks && <div className="maple-query-item-meta mt-0.5 flex items-center gap-1 text-xs">
                        {isRankUnavailable ? <span>排名暫時無法取得</span> : !hasRankLookup ? <span>排名資料查詢中…</span> : rankInfo ? <><span>第 {rankInfo.rank.toLocaleString()} 名</span><span>・</span><span>{entry.combatPower.toLocaleString()}</span></> : <span>未列入近期戰力排名</span>}
                    </div>}
                </div>
            </>
        );
    };

    const safeSetStorage = (key: string, value: string) => {
        try { localStorage.setItem(key, value); } catch { /* ignore storage errors */ }
    };
    const safeRemoveStorage = (key: string) => {
        try { localStorage.removeItem(key); } catch { /* ignore storage errors */ }
    };

    const removeFromHistory = (name: string) => {
        searchInputRef.current?.focus();
        const newHistory = searchHistory.filter(h => h !== name);
        setSearchHistory(newHistory);
        safeSetStorage('maple_search_history', JSON.stringify(newHistory));
    };

    const submitSearch = (e: React.FormEvent) => {
        const draftName = searchInputRef.current?.value ?? characterName;
        const name = draftName.trim();
        if (deferredNameTimer.current !== null) window.clearTimeout(deferredNameTimer.current);
        setShowHistory(false);
        searchInputRef.current?.blur();
        if (name) safeSetStorage('maple_last_search_name', name);
        setCharacterName(draftName);
        handleSearch(e, draftName);
    };

    const startSearch = (search: (name: string) => void) => {
        const draftName = searchInputRef.current?.value ?? characterName;
        const name = draftName.trim();
        if (deferredNameTimer.current !== null) window.clearTimeout(deferredNameTimer.current);
        setShowHistory(false);
        searchInputRef.current?.blur();
        if (name) safeSetStorage('maple_last_search_name', name);
        setCharacterName(draftName);
        search(draftName);
    };

    const updateDraftName = (name: string) => {
        setDraft(name);
        setActiveRow(null);
        setShowHistory(false);
        lastLocallyEditedName.current = name;
        if (deferredNameTimer.current !== null) window.clearTimeout(deferredNameTimer.current);
        deferredNameTimer.current = window.setTimeout(() => {
            deferredNameTimer.current = null;
            React.startTransition(() => setCharacterName(name));
        }, 250);
    };

    const selectHistoryName = (name: string) => {
        if (deferredNameTimer.current !== null) window.clearTimeout(deferredNameTimer.current);
        lastLocallyEditedName.current = name;
        setDraft(name);
        setCharacterName(name);
        setShowHistory(false);
        searchInputRef.current?.blur();
        handleSearch(undefined, name);
    };

    React.useLayoutEffect(() => {
        if (!activeRow?.keyboard || activeIndex < 0) return;
        const panel = historyPanelRef.current;
        const item = panel?.querySelector('.maple-query-item.is-active');
        if (!panel || !item) return;
        // 只捲動清單，避免連帶移動整個頁面。
        const bounds = panel.getBoundingClientRect();
        const rect = item.getBoundingClientRect();
        if (rect.top < bounds.top + 8) panel.scrollTop += rect.top - bounds.top - 8;
        else if (rect.bottom > bounds.bottom - 8) panel.scrollTop += rect.bottom - bounds.bottom + 8;
    }, [activeIndex, activeRow, loadRanks]);

    const handleHistoryKey = (e: React.KeyboardEvent<HTMLFormElement>) => {
        if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
        if (e.key === 'Escape' && historyOpen) {
            e.preventDefault();
            searchInputRef.current?.focus();
            setActiveRow(null);
            setShowHistory(false);
            return;
        }
        if (e.target !== searchInputRef.current || !rows.length || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const step = e.key === 'ArrowDown' ? 1 : -1;
            const next = activeIndex < 0 && step < 0 ? rows.length - 1 : (activeIndex + step + rows.length) % rows.length;
            setShowHistory(true);
            setActiveRow({ key: rows[next].key, keyboard: true });
        } else if (e.key === 'Enter' && activeIndex >= 0) {
            e.preventDefault();
            if (!loading && !isScanningBest) selectHistoryName(rows[activeIndex].name);
        }
    };

    const rowProps = (key: string) => ({
        className: 'maple-query-item group/item' + (activeRow?.key === key ? ' is-active' : ''),
        onPointerMove: (e: React.PointerEvent) => {
            if (e.pointerType === 'mouse' && (activeRow?.key !== key || activeRow.keyboard)) {
                setActiveRow({ key, keyboard: false });
            }
        },
        onPointerLeave: () => {
            if (activeRow?.key === key && !activeRow.keyboard) setActiveRow(null);
        },
    });

    const quickNames = Array.from(new Set([...favorites, ...searchHistory])).slice(0, 8);

    return (
        <div className="maple-search-form maple-query-card">
            {!data && <div aria-hidden="true" className="maple-query-glass" />}
            <form
                autoComplete="off"
                onSubmit={submitSearch}
                onBlur={(e) => {
                    if (e.currentTarget.contains(e.relatedTarget)) return;
                    const form = e.currentTarget;
                    setTimeout(() => {
                        if (!form.contains(document.activeElement)) setShowHistory(false);
                    }, 200);
                }}
                onKeyDown={handleHistoryKey}
            >
                <div className="maple-query-heading">
                    <label htmlFor="maple-character-name">角色名稱</label>
                    {data && <span className="maple-query-data-date">資料日期<strong>{data.lastUpdated}</strong></span>}
                </div>
                <div className="maple-query-row">
                    <div className="maple-query-field">
                        {/* Use the package's CSS only. Hidden 5.x canvases still capture the dashboard. */}
                        <div className="lg-input maple-character-search-input">
                            <div className="lg-glass lg-input__field" onClick={() => searchInputRef.current?.focus()}>
                                <span className="lg-input__icon"><Search size={20} aria-hidden="true" /></span>
                                <input
                                    id="maple-character-name"
                                    type="search"
                                    autoComplete="off"
                                    autoCorrect="off"
                                    autoCapitalize="none"
                                    spellCheck={false}
                                    ref={searchInputRef}
                                    value={draft}
                                    onChange={(e) => updateDraftName(e.target.value)}
                                    aria-controls={historyOpen ? 'maple-search-history' : undefined}
                                    onFocus={() => setShowHistory(true)}
                                    onBlur={() => {
                                        setActiveRow(null);
                                        const name = (searchInputRef.current?.value ?? characterName).trim();
                                        if (name) safeSetStorage('maple_last_search_name', name);
                                    }}
                                    placeholder="輸入角色名稱"
                                    onClick={() => setShowHistory(true)}
                                    enterKeyHint="search"
                                />
                                {draft && (
                                    <button type="button" className="lg-input__clear" data-no-glass aria-label="清除角色名稱"
                                        onPointerDown={event => event.preventDefault()} onClick={() => updateDraftName('')}>
                                        <CircleX size={18} />
                                    </button>
                                )}
                            </div>
                        </div>
                        {historyOpen && (
                            // 保留輸入框焦點，避免捲動或點選清單時因 blur 提前關閉。
                            <div id="maple-search-history" ref={historyPanelRef} role="group" aria-label="收藏與搜尋紀錄" onMouseDown={(e) => e.preventDefault()} className="maple-search-history-panel animate-in fade-in slide-in-from-top-2">
                                <span className="sr-only" role="status">
                                    {activeRow?.keyboard && activeIndex >= 0 && `${activeIndex < favorites.length ? '收藏角色' : '搜尋紀錄'} ${rows[activeIndex].name}，第 ${activeIndex + 1} 筆，共 ${rows.length} 筆`}
                                </span>
                                {!loadRanks && <button type="button" className="px-3 py-2 text-sm" onClick={() => setLoadRanks(true)}>載入收藏與紀錄的近期排名</button>}
                                {favorites.length > 0 && (
                                    <div className="maple-query-group">
                                        <div className="maple-query-group-title">
                                            <span><Star className="maple-query-star w-3.5 h-3.5" aria-hidden="true" /> 收藏角色</span>
                                        </div>
                                        {favoriteRows.map(({ name, key }) => (
                                            <div key={key} {...rowProps(key)}>
                                                <button type="button" onClick={() => selectHistoryName(name)} className="maple-query-item-main">{renderCharacterMeta(name)}</button>
                                                <button type="button" onClick={(e) => { searchInputRef.current?.focus(); toggleFavorite(e, name); }} className="maple-query-item-action" aria-label={`取消收藏 ${name}`}>
                                                    <Star className="maple-query-star w-4 h-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                {searchHistory.length > 0 && (
                                    <div className="maple-query-group">
                                        <div className="maple-query-group-title">
                                            <span><History className="w-3.5 h-3.5" aria-hidden="true" /> 搜尋紀錄</span>
                                            <button type="button" onClick={() => { searchInputRef.current?.focus(); setSearchHistory([]); safeRemoveStorage('maple_search_history'); }} className="maple-query-clear">清除全部</button>
                                        </div>
                                        {historyRows.map(({ name, key }) => (
                                            <div key={key} {...rowProps(key)}>
                                                <button type="button" onClick={() => selectHistoryName(name)} className="maple-query-item-main">{renderCharacterMeta(name)}</button>
                                                <button type="button" onClick={() => removeFromHistory(name)} className="maple-query-item-action" aria-label={`移除搜尋紀錄 ${name}`}><X className="w-4 h-4" /></button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    <button type="submit" disabled={loading || isScanningBest} className="lg-glass lg-button lg-button--filled maple-query-submit">
                        {loading && !isScanningBest && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
                        查詢
                    </button>
                </div>
            </form>

            <div className="maple-query-options">
                <label className="maple-date-control">
                    <span>指定日期（選填）</span>
                    <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
                </label>
                <div className="maple-query-actions">
                <button type="button" disabled={loading || isScanningBest} className="lg-glass lg-button maple-search-best maple-query-tools"
                    title={toolsOnly ? '返回角色完整分析' : '開啟健檢、符文、核心、比較與功課'}
                    onClick={() => startSearch(onToolsSearch)}>
                    {toolsOnly ? <ArrowLeft size={16} /> : <LayoutGrid size={16} />}
                    {toolsOnly ? '返回完整分析' : '角色工具'}
                </button>
                <button
                    type="button"
                    onClick={() => startSearch(handleBestSearch)}
                    disabled={loading || isScanningBest}
                    className="lg-glass lg-button maple-search-best"
                    title="自動搜尋近七日最高戰力"
                >
                    {isScanningBest ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <TrendingUp className="w-4 h-4" aria-hidden="true" />}
                    近七日最高戰力
                </button>
                <button
                    type="button"
                    ref={utilityToolsTriggerRef}
                    onClick={() => setShowUtilityTools(true)}
                    className="lg-glass lg-button maple-search-best"
                    title="開啟楓幣分帳、每日經驗、無視防禦、HEXA 查表與 BOSS 資料庫"
                    aria-haspopup="dialog"
                >
                    <Wrench size={16} aria-hidden="true" />
                    實用工具
                </button>
                </div>
            </div>
            {!data && <NewYearEventBanner variant="home" />}
            {showUtilityTools && (
              <UtilityToolsModal
                sourceRef={utilityToolsTriggerRef}
                onClose={() => setShowUtilityTools(false)}
                onSelectCharacter={(name) => {
                  setShowUtilityTools(false);
                  setCharacterName(name);
                  handleSearch(undefined, name);
                }}
              />
            )}
            {!data && quickNames.length > 0 && (
                <div className="maple-query-quick" aria-label="收藏與最近查詢">
                    {quickNames.map((name) => (
                        <button key={name} type="button" disabled={loading || isScanningBest} onClick={() => selectHistoryName(name)}>
                            {favorites.includes(name) ? <Star className="maple-query-star w-3.5 h-3.5" aria-hidden="true" /> : <History className="w-3.5 h-3.5" aria-hidden="true" />}
                            {name}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default SearchForm;
export interface SearchStatusProps {
  loading: boolean;
  isScanningBest: boolean;
  data: any;
  error: string | null;
  handleSearch: () => void;
}

export const SearchStatus: React.FC<SearchStatusProps> = ({
  loading,
  isScanningBest,
  error,
  handleSearch,
}) => {
  if (loading) {
    return (
      <GlassCard className="maple-stage" padding="0" radius="18px" role="status">
        <div className="maple-stage-inner">
          <span className="maple-stage-spinner" aria-hidden="true" />
          <span className="maple-loading-text">{isScanningBest ? '正在比對近七日的戰力…' : '正在讀取角色資料…'}</span>
        </div>
      </GlassCard>
    );
  }

  if (!error || error.includes('AI') || error.includes('Quota')) return null;

  return (
    <GlassCard className="maple-stage is-error" padding="0" radius="18px">
      <div className="maple-stage-inner">
        <AlertCircle size={20} aria-hidden="true" />
        <div role="alert">
          <strong>無法讀取角色資料</strong>
          <div>{error}</div>
        </div>
        <GlassButton type="button" onClick={() => handleSearch()}>重試</GlassButton>
      </div>
    </GlassCard>
  );
};

