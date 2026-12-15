import React, { useState, useRef, useEffect } from 'react';
import { Search, Loader2, TrendingUp, Star, History, X, AlertCircle } from 'lucide-react';
import { SERVER_ICONS } from '../constants';
import { fetchHolyBearCharacterRank, HolyBearCharacterRank } from '../services/holyBearService';
import { fetchCharacterBasic } from '../services/nexonService';
import { CharacterBasic } from '../types';
import CharacterAvatar from './CharacterAvatar';
import './SearchForm.css';

interface SearchFormProps {
    apiKey?: string | null;
    selectedDate: string;
    setSelectedDate: (date: string) => void;
    characterName: string;
    setCharacterName: (name: string) => void;
    handleSearch: (e?: React.FormEvent, nameOverride?: string) => void;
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
    handleBestSearch,
    loading,
    isScanningBest,
    data,
    favorites,
    toggleFavorite,
    searchHistory,
    setSearchHistory
}) => {
    const [showHistory, setShowHistory] = useState(false);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const lastLocallyEditedName = useRef(characterName);
    const deferredNameTimer = useRef<number | null>(null);
    const [characterRanks, setCharacterRanks] = useState<Record<string, HolyBearCharacterRank | null>>({});
    const [rankUnavailable, setRankUnavailable] = useState<Set<string>>(() => new Set());
    const [characterBasics, setCharacterBasics] = useState<Record<string, CharacterBasic | null>>({});

    useEffect(() => {
        if (characterName !== lastLocallyEditedName.current) {
            lastLocallyEditedName.current = characterName;
            if (searchInputRef.current) searchInputRef.current.value = characterName;
        }
    }, [characterName]);

    useEffect(() => () => {
        if (deferredNameTimer.current !== null) window.clearTimeout(deferredNameTimer.current);
    }, []);

    useEffect(() => {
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
    }, [favorites, searchHistory]);

    useEffect(() => {
        if (!showHistory) return;
        const names = Array.from(new Set([...favorites, ...searchHistory]));
        const rankingLookupPending = names.some((name) => (
            !Object.prototype.hasOwnProperty.call(characterRanks, name) && !rankUnavailable.has(name)
        ));
        if (rankingLookupPending) return;

        const namesMissingBasic = names.filter((name) => (
            !characterRanks[name]?.entry
            && !Object.prototype.hasOwnProperty.call(characterBasics, name)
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
    }, [apiKey, characterBasics, characterRanks, favorites, rankUnavailable, searchHistory, showHistory]);

    const renderCharacterMeta = (name: string) => {
        const rankInfo = characterRanks[name];
        const entry = rankInfo?.entry;
        const basic = characterBasics[name];
        const hasRankLookup = Object.prototype.hasOwnProperty.call(characterRanks, name);
        const isRankUnavailable = rankUnavailable.has(name);
        const characterImage = entry?.characterImage || basic?.character_image;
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
                    <div className="maple-query-item-meta mt-0.5 flex items-center gap-1 text-xs">
                        {isRankUnavailable ? <span>排名暫時無法取得</span> : !hasRankLookup ? <span>排名資料查詢中…</span> : rankInfo ? <><span>第 {rankInfo.rank.toLocaleString()} 名</span><span>・</span><span>{entry.combatPower.toLocaleString()}</span></> : <span>未列入近期戰力排名</span>}
                    </div>
                </div>
            </>
        );
    };

    const removeFromHistory = (name: string) => {
        searchInputRef.current?.focus();
        const newHistory = searchHistory.filter(h => h !== name);
        setSearchHistory(newHistory);
        localStorage.setItem('maple_search_history', JSON.stringify(newHistory));
    };

    const submitSearch = (e: React.FormEvent) => {
        const draftName = searchInputRef.current?.value ?? characterName;
        const name = draftName.trim();
        if (deferredNameTimer.current !== null) window.clearTimeout(deferredNameTimer.current);
        setShowHistory(false);
        searchInputRef.current?.blur();
        if (name) localStorage.setItem('maple_last_search_name', name);
        setCharacterName(draftName);
        handleSearch(e, draftName);
    };

    const startBestSearch = () => {
        const draftName = searchInputRef.current?.value ?? characterName;
        const name = draftName.trim();
        if (deferredNameTimer.current !== null) window.clearTimeout(deferredNameTimer.current);
        setShowHistory(false);
        searchInputRef.current?.blur();
        if (name) localStorage.setItem('maple_last_search_name', name);
        setCharacterName(draftName);
        handleBestSearch(draftName);
    };

    const updateDraftName = (name: string) => {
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
        if (searchInputRef.current) searchInputRef.current.value = name;
        setCharacterName(name);
        setShowHistory(false);
        searchInputRef.current?.blur();
        handleSearch(undefined, name);
    };

    const quickNames = Array.from(new Set([...favorites, ...searchHistory])).slice(0, 8);

    return (
        <div className="maple-search-form maple-query-card">
            <form
                onSubmit={submitSearch}
                onBlur={(e) => {
                    if (e.currentTarget.contains(e.relatedTarget)) return;
                    setTimeout(() => setShowHistory(false), 200);
                }}
                onKeyDown={(e) => {
                    if (e.key !== 'Escape' || !showHistory) return;
                    searchInputRef.current?.focus();
                    setShowHistory(false);
                }}
            >
                <div className="maple-query-heading">
                    <label htmlFor="maple-character-name">角色名稱</label>
                    {data && <span className="maple-query-data-date">資料日期<strong>{data.lastUpdated}</strong></span>}
                </div>
                <div className="maple-query-row">
                    <div className="maple-query-field">
                        <Search className="maple-search-leading-icon" aria-hidden="true" />
                        <input
                            id="maple-character-name"
                            ref={searchInputRef}
                            defaultValue={characterName}
                            onChange={(e) => updateDraftName(e.target.value)}
                            onFocus={() => React.startTransition(() => setShowHistory(true))}
                            onBlur={() => {
                                const name = (searchInputRef.current?.value ?? characterName).trim();
                                if (name) localStorage.setItem('maple_last_search_name', name);
                            }}
                            placeholder="輸入角色名稱"
                            onClick={() => setShowHistory(true)}
                            enterKeyHint="search"
                            className="maple-character-search-input"
                        />
                    </div>
                    <button type="submit" disabled={loading || isScanningBest} className="maple-query-submit">
                        {loading && !isScanningBest && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
                        查詢
                    </button>
                </div>

                {(showHistory && (searchHistory.length > 0 || favorites.length > 0)) && (
                    // 保留輸入框焦點，避免捲動或點選清單時因 blur 提前關閉。
                    <div onMouseDown={(e) => e.preventDefault()} className="maple-search-history-panel animate-in fade-in slide-in-from-top-2">
                        {favorites.length > 0 && (
                            <div className="maple-query-group">
                                <div className="maple-query-group-title">
                                    <span><Star className="maple-query-star w-3.5 h-3.5" aria-hidden="true" /> 收藏角色</span>
                                </div>
                                {favorites.map((name) => (
                                    <div key={name} className="maple-query-item group/item">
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
                                    <button type="button" onClick={() => { searchInputRef.current?.focus(); setSearchHistory([]); localStorage.removeItem('maple_search_history'); }} className="maple-query-clear">清除全部</button>
                                </div>
                                {searchHistory.map((name) => (
                                    <div key={name} className="maple-query-item group/item">
                                        <button type="button" onClick={() => selectHistoryName(name)} className="maple-query-item-main">{renderCharacterMeta(name)}</button>
                                        <button type="button" onClick={() => removeFromHistory(name)} className="maple-query-item-action" aria-label={`移除搜尋紀錄 ${name}`}><X className="w-4 h-4" /></button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </form>

            <div className="maple-query-options">
                <label className="maple-date-control">
                    <span>指定日期（選填）</span>
                    <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
                </label>
                <button
                    type="button"
                    onClick={startBestSearch}
                    disabled={loading || isScanningBest}
                    className="maple-search-best"
                    title="自動搜尋近七日最高戰力"
                >
                    {isScanningBest ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <TrendingUp className="w-4 h-4" aria-hidden="true" />}
                    近七日最高戰力
                </button>
            </div>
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
      <div className="maple-stage" role="status">
        <span className="maple-stage-spinner" aria-hidden="true" />
        {isScanningBest ? '正在比對近七日的戰力…' : '正在讀取角色資料…'}
      </div>
    );
  }

  if (!error || error.includes('AI') || error.includes('Quota')) return null;

  return (
    <div className="maple-stage is-error">
      <AlertCircle size={20} aria-hidden="true" />
      <div role="alert">
        <strong>無法讀取角色資料</strong>
        <div>{error}</div>
      </div>
      <button type="button" onClick={() => handleSearch()}>重試</button>
    </div>
  );
};

