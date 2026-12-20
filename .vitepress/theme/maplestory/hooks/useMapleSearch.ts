import { useState, useEffect, useRef, useCallback } from 'react';
import { fetchCharacterData, findBestDateInPastWeek } from '../services/nexonService';
import { DashboardData } from '../types';
import { fetchHolyBearCharacter } from '../services/holyBearService';

const buildCacheKey = (name: string, date: string) =>
  `${name.trim().normalize('NFC').toLocaleLowerCase()}|${date}`;
const MAX_FULL_CACHE = 3;

export const useMapleSearch = (
  apiKey: string | null,
  onSearchStart: () => void,
  setError: (error: string | null) => void
) => {
  const [characterName, setCharacterName] = useState('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [data, setData] = useState<DashboardData | null>(null);
  const [toolsOnly, setToolsOnly] = useState(false);
  const [fullQueryDate, setFullQueryDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isScanningBest, setIsScanningBest] = useState(false); 
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  
  const initialSearchDone = useRef(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const fullCacheRef = useRef<Map<string, DashboardData>>(new Map());
  const stateRef = useRef({ data, toolsOnly, selectedDate, fullQueryDate, loading });
  stateRef.current = { data, toolsOnly, selectedDate, fullQueryDate, loading };
  const handleSearchRef = useRef<((e?: React.FormEvent, overrideName?: string, opts?: { skipHistoryPush?: boolean; lightweight?: boolean }) => Promise<void>) | null>(null);

  const rememberFullData = (name: string, date: string, result: DashboardData) => {
    const cache = fullCacheRef.current;
    const keys = new Set([buildCacheKey(name, date), buildCacheKey(result.basic.character_name, date)]);
    for (const key of keys) {
      cache.delete(key);
      cache.set(key, result);
    }
    while (cache.size > MAX_FULL_CACHE * 2) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) break;
      cache.delete(oldest);
    }
  };

  useEffect(() => {
    const lastSearchName = localStorage.getItem('maple_last_search_name');
    if (lastSearchName) {
      setCharacterName(lastSearchName);
    }
    const history = localStorage.getItem('maple_search_history');
    if (history) {
      setSearchHistory(JSON.parse(history));
    }
    const favs = localStorage.getItem('maple_favorites');
    if (favs) {
      setFavorites(JSON.parse(favs));
    }
  }, []);

  useEffect(() => {
    let lastHandledLocation = '';

    const resetToMapleHome = () => {
      setData(null);
      setToolsOnly(false);
      setFullQueryDate(null);
      setCharacterName('');
      setSelectedDate('');
      setLoading(false);
      setIsScanningBest(false);
      setShowHistory(false);
      setError(null);
    };

    const syncSearchFromLocation = () => {
       if (lastHandledLocation === window.location.href) return;
       lastHandledLocation = window.location.href;

       const lightweight = window.location.hash.startsWith('#tools/');
       const hashName = decodeURIComponent(window.location.hash.slice(lightweight ? 7 : 1));
       if (hashName) {
          setCharacterName(hashName);
          void handleSearchRef.current?.(undefined, hashName, { skipHistoryPush: true, lightweight });
       } else {
          resetToMapleHome();
       }
    };

    const handleMapleHomeClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      const link = target?.closest('a');
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;

      const url = new URL(link.href, window.location.href);
      const normalizedPath = url.pathname.replace(/\/+$/, '') || '/';
      const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';

      if (normalizedPath === '/maplestory' && currentPath === '/maplestory' && !url.hash) {
        lastHandledLocation = url.href;
        resetToMapleHome();
      }
    };

    if (typeof window !== 'undefined' && window.location.hash && !initialSearchDone.current) {
      initialSearchDone.current = true;
      syncSearchFromLocation();
    }

    window.addEventListener('popstate', syncSearchFromLocation);
    window.addEventListener('hashchange', syncSearchFromLocation);
    document.addEventListener('click', handleMapleHomeClick, true);
    return () => {
      window.removeEventListener('popstate', syncSearchFromLocation);
      window.removeEventListener('hashchange', syncSearchFromLocation);
      document.removeEventListener('click', handleMapleHomeClick, true);
    };
  }, [apiKey]);

  const addToHistory = (name: string) => {
    const newHistory = [name, ...searchHistory.filter(h => h !== name)].slice(0, 5);
    setSearchHistory(newHistory);
    localStorage.setItem('maple_search_history', JSON.stringify(newHistory));
  };

  const removeFromHistory = (e: React.MouseEvent, name: string) => {
    e.stopPropagation();
    const newHistory = searchHistory.filter(h => h !== name);
    setSearchHistory(newHistory);
    localStorage.setItem('maple_search_history', JSON.stringify(newHistory));
  };

  const toggleFavorite = useCallback((e: React.MouseEvent | undefined | null, name: string) => {
    e?.stopPropagation(); 
    let newFavs;
    if (favorites.includes(name)) {
      newFavs = favorites.filter(f => f !== name);
    } else {
      newFavs = [...favorites, name];
    }
    setFavorites(newFavs);
    localStorage.setItem('maple_favorites', JSON.stringify(newFavs));
  }, [favorites]);

  const handleSearch = async (e?: React.FormEvent, overrideName?: string, { skipHistoryPush, lightweight = false }: { skipHistoryPush?: boolean; lightweight?: boolean } = {}) => {
    if (e) e.preventDefault();
    
    const targetName = (overrideName !== undefined ? overrideName : characterName).trim();
    const targetKey = apiKey || '';
    const activeDate = stateRef.current.selectedDate;
    const currentData = stateRef.current.data;
    const currentFullDate = stateRef.current.fullQueryDate;

    if (!targetName || stateRef.current.loading) return;

    const hash = (lightweight ? 'tools/' : '') + encodeURIComponent(targetName);
    const cacheKey = buildCacheKey(targetName, activeDate);
    const currentKey = currentData ? buildCacheKey(currentData.basic.character_name, activeDate) : null;
    const matchesCurrentFull = currentData && currentFullDate === activeDate && currentKey === cacheKey;
    const cachedFull = matchesCurrentFull ? currentData : fullCacheRef.current.get(cacheKey);
    const currentToolsOnly = stateRef.current.toolsOnly;
    const reuseFull = Boolean(cachedFull) && (currentToolsOnly !== lightweight || Boolean(skipHistoryPush) || !currentData);
    setToolsOnly(lightweight);
    setShowHistory(false);
    if (reuseFull && cachedFull) {
      if (currentData !== cachedFull) setData(cachedFull);
      setFullQueryDate(activeDate);
      if (!skipHistoryPush && window.location.hash.slice(1) !== hash) {
        window.history.pushState({ character: targetName }, '', '#' + hash);
      }
      return;
    }
    onSearchStart();
    setLoading(true);
    setIsScanningBest(false);
    setError(null);
    setData(null);

    try {
      if (!lightweight) void fetchHolyBearCharacter(targetName).catch((discoveryError) => {
        console.warn('HolyBear character discovery is temporarily unavailable', discoveryError);
      });
      const result = await fetchCharacterData(targetName, targetKey, activeDate || undefined, lightweight ? 'tools' : 'full');
      if (lightweight) {
        setFullQueryDate(null);
      } else {
        setFullQueryDate(activeDate);
        rememberFullData(targetName, activeDate, result);
      }
      setData(result);
      if (!lightweight) addToHistory(targetName);
      if (!skipHistoryPush && window.location.hash.slice(1) !== hash) {
        window.history.pushState({ character: targetName }, '', '#' + hash);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || '發生非預期的錯誤，請檢查名稱或 API Key。');
    } finally {
      setLoading(false);
    }
  };
  handleSearchRef.current = handleSearch;

  const handleBestSearch = async (overrideName?: string) => {
    const targetName = overrideName !== undefined ? overrideName : characterName;
    const targetKey = apiKey || '';
    if (!targetName.trim()) return;
    
    onSearchStart();
    setToolsOnly(false);
    setIsScanningBest(true);
    setLoading(true);
    setError(null);
    setData(null);
    setShowHistory(false);

    try {
      void fetchHolyBearCharacter(targetName).catch((discoveryError) => {
        console.warn('HolyBear character discovery is temporarily unavailable', discoveryError);
      });
      const bestRecord = await findBestDateInPastWeek(targetName, targetKey);

      if (!bestRecord) {
        throw new Error('過去七天內找不到該角色的有效資料 (可能未登入或資料庫維護中)');
      }

      setSelectedDate(bestRecord.date);

      const result = await fetchCharacterData(targetName, targetKey, bestRecord.date);
      setFullQueryDate(bestRecord.date);
      rememberFullData(targetName, bestRecord.date, result);
      
      setData(result);
      addToHistory(targetName);
      
      const currentHash = decodeURIComponent(window.location.hash.substring(1));
      if (currentHash !== targetName) {
           window.history.pushState({ character: targetName }, '', `#${targetName}`);
      }

    } catch (err: any) {
      console.error(err);
      setError(err.message || '搜尋巔峰紀錄失敗');
    } finally {
      setIsScanningBest(false);
      setLoading(false);
    }
  };

  return {
    characterName, setCharacterName,
    selectedDate, setSelectedDate,
    data, setData, toolsOnly, hasFullData: fullQueryDate !== null,
    loading, setLoading,
    isScanningBest, setIsScanningBest,
    searchHistory, setSearchHistory,
    showHistory, setShowHistory,
    favorites, setFavorites,
    searchInputRef,
    handleSearch, handleBestSearch,
    addToHistory, removeFromHistory, toggleFavorite
  };
};
