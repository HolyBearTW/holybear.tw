import type {
  CharacterBasic, CharacterEquipment, CharacterSkill, CharacterStat, DashboardData, OcidResponse
} from '../types';
import { normalizeCharacterBasic } from './growthEventFormat';
import { maintenanceFetch } from './maintenanceAccess';

export { normalizeCharacterBasic };

// Official data is proxied through Pages Functions so NEXON_API_KEY never enters
// the browser bundle. Existing apiKey parameters now carry only the maintenance
// bypass credential to avoid a broad component-prop migration.
const BASE_URL = '/api/nexon';

const readNexonJson = async <T>(response: Response | undefined): Promise<T | undefined> =>
  response?.ok ? (await response.json() as T | null) ?? undefined : undefined;

const readNexonOcid = async (response: Response) => {
  const payload = await readNexonJson<OcidResponse>(response);
  return typeof payload?.ocid === 'string' ? payload.ocid : undefined;
};

// Helper to get date in Taiwan timezone (UTC+8)
export const getTaiwanDate = (offsetDays = 0) => {
  const now = new Date();
  const twTimestamp = now.getTime() + (3600000 * 8); 
  const twDate = new Date(twTimestamp);
  
  twDate.setUTCDate(twDate.getUTCDate() - offsetDays);
  
  // === 必須要有這段檢查，否則晚上12點後會報錯 ===
  const checkDate = new Date(now.getTime() + (3600000 * 8));
  if (twDate > checkDate) {
      twDate.setUTCDate(twDate.getUTCDate() - 1);
  }
  // ===========================================

  const year = twDate.getUTCFullYear();
  const month = String(twDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(twDate.getUTCDate()).padStart(2, '0');
  
  return `${year}-${month}-${day}`;
};

const comparisonPaths = {
  hexaMatrix: '/character/hexamatrix',
  symbolEquipment: '/character/symbol-equipment',
  vMatrix: '/character/vmatrix',
  union: '/user/union',
  unionArtifact: '/user/union-artifact',
  unionChampion: '/user/union-champion',
  unionRaider: '/user/union-raider',
  skill5: '/character/skill',
  skill6: '/character/skill',
};

const comparisonDetailPaths = {
  dojang: '/character/dojang',
  popularity: '/character/popularity',
  hexaStat: '/character/hexamatrix-stat',
} as const;

const readFiniteNumber = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value.replace(/,/g, ''));
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
};

const existingPopularity = (data: Partial<DashboardData>) => {
  const fromPop = readFiniteNumber(data.stat?.pop);
  if (fromPop != null) return fromPop;
  const raw = data.stat?.final_stat?.find(item => item.stat_name === 'Popularity' || item.stat_name === '名聲')?.stat_value;
  return readFiniteNumber(raw);
};

/** On-demand dojang / popularity / HEXA stat fetch for the advanced comparison tab. */
export async function fetchComparisonDetail(
  data: Pick<DashboardData, 'ocid' | 'lastUpdated' | 'stat'> & Partial<DashboardData>,
): Promise<Partial<DashboardData>> {
  const date = data.lastUpdated === getTaiwanDate() ? undefined : data.lastUpdated;
  const knownPopularity = existingPopularity(data);
  const [dojo, popularityPayload, hexaMatrixStat] = await Promise.all([
    data.dojo
      ? Promise.resolve(data.dojo)
      : maintenanceFetch(buildUrl(comparisonDetailPaths.dojang, data.ocid, date)).then(response =>
        readNexonJson<DashboardData['dojo']>(response)),
    knownPopularity != null
      ? Promise.resolve(undefined)
      : maintenanceFetch(buildUrl(comparisonDetailPaths.popularity, data.ocid, date)).then(response =>
        readNexonJson<{ popularity?: number | string | null }>(response)),
    data.hexaMatrixStat
      ? Promise.resolve(data.hexaMatrixStat)
      : maintenanceFetch(buildUrl(comparisonDetailPaths.hexaStat, data.ocid, date)).then(response =>
        readNexonJson<DashboardData['hexaMatrixStat']>(response)),
  ]);
  const result: Partial<DashboardData> = {};
  if (dojo) result.dojo = dojo;
  if (hexaMatrixStat) result.hexaMatrixStat = hexaMatrixStat;
  const popularity = knownPopularity ?? readFiniteNumber(popularityPayload?.popularity);
  if (popularity != null && data.stat) result.stat = { ...data.stat, pop: popularity };
  return result;
}

export async function fetchComparisonSection(
  data: Pick<DashboardData, 'ocid' | 'lastUpdated'> & Partial<DashboardData>,
  section: 'hexaMatrix' | 'symbolEquipment' | 'union' | 'vMatrix',
): Promise<Partial<DashboardData>> {
  const date = data.lastUpdated === getTaiwanDate() ? undefined : data.lastUpdated;
  const keys: (keyof typeof comparisonPaths)[] = section === 'union'
    ? ['union', 'unionArtifact', 'unionChampion', 'unionRaider']
    : section === 'hexaMatrix'
      ? ['hexaMatrix', 'skill6']
      : section === 'vMatrix'
        ? ['vMatrix', 'skill5']
        : [section];
  const entries = await Promise.all(keys.map(async key => {
    if (data[key]) return [key, data[key]] as const;
    const base = buildUrl(comparisonPaths[key], data.ocid, date);
    const url = key === 'skill6' ? `${base}&character_skill_grade=6`
      : key === 'skill5' ? `${base}&character_skill_grade=5`
        : base;
    const response = await maintenanceFetch(url);
    return [key, await readNexonJson<DashboardData[typeof key]>(response)] as const;
  }));
  return Object.fromEntries(entries);
}

export const fetchHexaSkills = async (data: DashboardData) => {
  const date = data.lastUpdated === getTaiwanDate() ? undefined : data.lastUpdated;
  const response = await maintenanceFetch(buildUrl('/character/skill', data.ocid, date) + '&character_skill_grade=6');
  return readNexonJson<DashboardData['skill6']>(response);
};

export const fetchPreviousWeekBasic = async (data: DashboardData) => {
  const previous = new Date(data.lastUpdated);
  previous.setUTCDate(previous.getUTCDate() - 7);
  const url = buildUrl('/character/basic', data.ocid, previous.toISOString().slice(0, 10));
  const response = await maintenanceFetch(url);
  return readNexonJson<CharacterBasic>(response);
};

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Simple in-memory cache for OCID to save API calls
const ocidCache: Record<string, string> = {};
const basicCharacterCache: Record<string, CharacterBasic> = {};

/** Fetch only the lightweight basic profile used by search history/favorites. */
export const fetchCharacterBasic = async (characterName: string, apiKey: string): Promise<CharacterBasic | null> => {
  const normalizedName = characterName.trim().normalize('NFC').toLocaleLowerCase();
  if (!normalizedName) return null;
  if (Object.prototype.hasOwnProperty.call(basicCharacterCache, normalizedName)) {
    return basicCharacterCache[normalizedName];
  }

  try {
    let ocid = ocidCache[characterName];
    if (!ocid) {
      const ocidRes = await fetchWithRetry(`${BASE_URL}/id?character_name=${encodeURIComponent(characterName)}`, {
        headers: { 'x-bypass-key': apiKey, accept: 'application/json' },
      });
      const resolvedOcid = await readNexonOcid(ocidRes);
      if (!resolvedOcid) throw new Error('OCID lookup failed');
      ocid = resolvedOcid;
      ocidCache[characterName] = ocid;
    }

    const basicRes = await fetchWithRetry(`${BASE_URL}/character/basic?ocid=${encodeURIComponent(ocid)}`, {
      headers: { 'x-bypass-key': apiKey, accept: 'application/json' },
    });
    const profile = await readNexonJson<CharacterBasic>(basicRes);
    if (!profile) throw new Error('Basic profile lookup failed');
    const basic = normalizeCharacterBasic(profile);
    basicCharacterCache[normalizedName] = basic;
    return basic;
  } catch {
    // Do not permanently cache a maintenance or transient API failure. Once
    // public access is restored, the next request must be allowed to retry.
    return null;
  }
};

export interface BossTeammateApiProfile {
  characterName: string;
  characterClass: string;
  level: number;
  combatPower: number;
  arc: number;
  aut: number;
}

/**
 * Helper to build the URL.
 * Only appends the 'date' parameter if it is explicitly provided.
 * This allows fetching "current" data by omitting the date.
 */
const buildUrl = (endpoint: string, ocid: string, date?: string) => {
  let url = `${BASE_URL}${endpoint}?ocid=${ocid}`;
  if (date) {
    url += `&date=${date}`;
  }
  return url;
};

const fetchWithRetry = async (url: string, options: RequestInit, retries = 3, backoff = 1000): Promise<Response> => {
  let lastStatus: number | null = null;
  const headers = new Headers(options.headers || {});
  headers.set('Cache-Control', 'no-cache');
  headers.set('Pragma', 'no-cache');
  
  const newOptions = { ...options, headers, cache: 'no-store' as RequestCache };

  for (let i = 0; i < retries; i++) {
    try {
      const res = await maintenanceFetch(url, newOptions);
      lastStatus = res.status;
      
      if (res.ok) return res;

      // Maintenance authentication failures are terminal. The shared request
      // wrapper has already removed the saved key and returned the UI to the
      // maintenance card, so never retry them.
      if (res.status === 401 || res.status === 503) return res;
      
      // If 429 (Too Many Requests), wait and retry
      if (res.status === 429) {
        const retryAfter = res.headers.get('Retry-After');
        const waitTime = retryAfter ? parseInt(retryAfter) * 1000 : backoff * Math.pow(2, i);
        console.warn(`Rate limited on ${url}. Retrying in ${waitTime}ms...`);
        await wait(waitTime);
        continue;
      }

      // If 400 Bad Request (Invalid Parameter), usually means date is invalid or data not ready
      if (res.status === 400) {
         try {
            const clone = res.clone();
            const errBody = await clone.text();
            console.error(`Bad Request (400) on ${url}:`, errBody);
         } catch (e) {
            console.warn(`Failed to read error body for ${url}`, e);
         }
         return res; 
      }

      // If 5xx (Server Error), wait and retry
      if (res.status >= 500) {
        console.warn(`Server error ${res.status} on ${url}. Retrying...`);
        await wait(backoff * (i + 1));
        continue;
      }

      // Ignore 403 for Dojo/Union (Privacy settings or no data)
      if (res.status === 403) {
        return res; 
      }

      return res;
    } catch (err) {
      console.warn(`Network error on ${url}: ${err}. Retrying...`);
      if (i === retries - 1) throw err;
      await wait(backoff * (i + 1));
    }
  }
  throw new Error(`Failed to fetch ${url} after ${retries} retries. Last Status: ${lastStatus}`);
};

export const fetchBossTeammateProfile = async (characterName: string, apiKey: string): Promise<BossTeammateApiProfile> => {
  const normalizedName = characterName.trim();
  if (!normalizedName) throw new Error('請先輸入隊友暱稱');

  const headers = { 'x-bypass-key': apiKey, accept: 'application/json' };
  let ocid = ocidCache[normalizedName];
  if (!ocid) {
    const response = await fetchWithRetry(`${BASE_URL}/id?character_name=${encodeURIComponent(normalizedName)}`, { headers });
    const resolvedOcid = await readNexonOcid(response);
    if (!resolvedOcid) throw new Error('找不到這個角色暱稱');
    ocid = resolvedOcid;
    ocidCache[normalizedName] = ocid;
  }

  const [basicResponse, statResponse, symbolResponse] = await Promise.all([
    fetchWithRetry(buildUrl('/character/basic', ocid), { headers }),
    fetchWithRetry(buildUrl('/character/stat', ocid), { headers }),
    fetchWithRetry(buildUrl('/character/symbol-equipment', ocid), { headers }),
  ]);
  const basic = await readNexonJson<CharacterBasic>(basicResponse);
  const stat = await readNexonJson<CharacterStat>(statResponse);
  if (!basic || !stat) throw new Error('無法讀取隊友目前資料');

  const symbolEquipment = await readNexonJson<DashboardData['symbolEquipment']>(symbolResponse);
  const stats = stat.final_stat ?? [];
  const statNumber = (names: string[]) => {
    const raw = stats.find(item => names.includes(item.stat_name))?.stat_value;
    const parsed = Number(String(raw ?? '').replace(/,/g, ''));
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const symbols = symbolEquipment?.symbol ?? [];
  const symbolNumber = (patterns: RegExp[]) => symbols.reduce((sum, symbol) => {
    if (!patterns.some((pattern) => pattern.test(String(symbol?.symbol_name || '')))) return sum;
    const parsed = Number(String(symbol?.symbol_force ?? '').replace(/,/g, ''));
    return sum + (Number.isFinite(parsed) ? parsed : 0);
  }, 0);

  const combatPower = statNumber(['戰鬥力', 'Combat Power']);
  if (combatPower <= 0) throw new Error('API 未提供這名角色的戰鬥力');
  return {
    characterName: String(basic?.character_name || normalizedName),
    characterClass: String(basic?.character_class || ''),
    level: Math.max(0, Number(basic?.character_level) || 0),
    combatPower,
    arc: statNumber(['神祕力量', '神秘力量', 'Arcane Power']) || symbolNumber([/神秘/, /祕法/i, /Arcane/i]),
    aut: statNumber(['真實之力', '真實力量', 'Authentic Force']) || symbolNumber([/真實/, /異常/i, /Authentic/i]),
  };
};

// Keep the existing skill0 … skill6 properties for consumers of the full dashboard.
export const SKILL_GRADES = [
  { grade: '0', key: 'skill0' },
  { grade: '1', key: 'skill1' },
  { grade: '1.5', key: 'skill1_5' },
  { grade: '2', key: 'skill2' },
  { grade: '2.5', key: 'skill2_5' },
  { grade: '3', key: 'skill3' },
  { grade: '4', key: 'skill4' },
  { grade: 'hyperpassive', key: 'skillHyperPassive' },
  { grade: 'hyperactive', key: 'skillHyperActive' },
  { grade: '5', key: 'skill5' },
  { grade: '6', key: 'skill6' },
] as const;

type SkillGroups = Partial<Record<(typeof SKILL_GRADES)[number]['key'], CharacterSkill>>;
export type SkillDashboardData = DashboardData & SkillGroups;

const skillGradesFor = (basic: CharacterBasic) => {
  const job = basic.character_class?.trim().toLowerCase();
  const dualBlade = job === '影武者' || job === 'dual blade';
  const advancement = readFiniteNumber(basic.character_class_level);
  // Some profiles omit the advancement. A name-only profile has no job to query.
  const includeHyper = advancement == null ? Boolean(job) : advancement >= 4;
  return SKILL_GRADES.filter(({ grade }) => {
    if (grade === '1.5' || grade === '2.5') return dualBlade;
    if (grade === 'hyperpassive' || grade === 'hyperactive') return includeHyper;
    return true;
  });
};

export const fetchCharacterData = async (characterName: string, apiKey: string, specificDate?: string, mode: 'full' | 'tools' | 'compare' = 'full'): Promise<SkillDashboardData> => {
  const headers = {
    'x-bypass-key': apiKey,
    'accept': 'application/json'
  };

  // 1. Get OCID (Check cache first)
  let ocid = ocidCache[characterName];
  
  if (!ocid) {
    // Note: OCID endpoint does not take a date parameter
    const ocidUrl = `${BASE_URL}/id?character_name=${encodeURIComponent(characterName)}`;
    const ocidRes = await fetchWithRetry(ocidUrl, { headers });
    
    const resolvedOcid = await readNexonOcid(ocidRes);
    if (!resolvedOcid) {
      const errorData: unknown = ocidRes.ok ? undefined : await ocidRes.json().catch(() => undefined);
      if (errorData) console.warn('OCID Fetch Error:', errorData);
      throw new Error('該角色在資料庫中找不到');
    }
    
    ocid = resolvedOcid;
    ocidCache[characterName] = ocid;
  }

  // 2. Prepare Date Parameters
  // If specificDate is undefined, we simply don't pass it to buildUrl, 
  // which tells the API to fetch the "latest" available data (approx 15 min delay).
  // Nexon's current-day data must be requested without an explicit date.
  // Normalize it here so every caller (including the best-record search) is safe.
  const dateParam = specificDate === getTaiwanDate() ? undefined : specificDate;
  
  const urls = [
    buildUrl('/character/basic', ocid, dateParam),
    buildUrl('/character/stat', ocid, dateParam),
    buildUrl('/character/item-equipment', ocid, dateParam),
  ];
  if (mode !== 'compare') urls.push(
    buildUrl('/character/ability', ocid, dateParam),
    buildUrl('/character/hyper-stat', ocid, dateParam),
    buildUrl('/user/union-artifact', ocid, dateParam),
    buildUrl('/character/pet-equipment', ocid, dateParam),
    buildUrl('/character/symbol-equipment', ocid, dateParam),
    buildUrl('/character/hexamatrix', ocid, dateParam),
    buildUrl('/character/cashitem-equipment', ocid, dateParam),
  );
  if (mode === 'full') urls.push(
    buildUrl('/character/link-skill', ocid, dateParam),
    buildUrl('/user/union', ocid, dateParam),
    buildUrl('/user/union-raider', ocid, dateParam),
    buildUrl('/user/union-champion', ocid, dateParam),
    buildUrl('/character/familiar', ocid, dateParam),
    buildUrl('/character/set-effect', ocid, dateParam),
    buildUrl('/character/vmatrix', ocid, dateParam),
    buildUrl('/character/dojang', ocid, dateParam),
    buildUrl('/character/popularity', ocid, dateParam),
    buildUrl('/character/hexamatrix-stat', ocid, dateParam),
    buildUrl('/character/beauty-equipment', ocid, dateParam),
    buildUrl('/character/android-equipment', ocid, dateParam),
  );

  const BATCH_SIZE = 5;
  const fetchBatch = (batch: string[]) => Promise.all(batch.map(async (url, idx) => {
    await wait(idx * 50);
    try {
      return await fetchWithRetry(url, { headers });
    } catch (err) {
      console.warn(`[Partial Failure] Failed to fetch ${url}. Ignoring.`, err);
      return new Response(JSON.stringify({}), { status: 404, statusText: "Partial Failure" });
    }
  }));

  // Reuse the first batch's profile to schedule only relevant skills for this date.
  const [basicRes, ...responses] = await fetchBatch(urls.slice(0, BATCH_SIZE));
  const profile = await readNexonJson<CharacterBasic>(basicRes);
  if (!profile) throw new Error('Failed to fetch basic character details. API might be unstable or maintenance.');
  const basic = normalizeCharacterBasic(profile);
  const grades = mode === 'full' ? skillGradesFor(basic) : [];
  for (const { grade } of grades) {
    urls.push(`${buildUrl('/character/skill', ocid, dateParam)}&character_skill_grade=${grade}`);
  }
  for (let i = BATCH_SIZE; i < urls.length; i += BATCH_SIZE) {
    await wait(500);
    responses.push(...await fetchBatch(urls.slice(i, i + BATCH_SIZE)));
  }

  const [
    statRes, equipRes, abilityRes, hyperRes, artifactRes, petRes, symbolRes, hexaRes, cashItemRes,
    linkRes, unionRes, unionRaiderRes, unionChampionRes, familiarRes, setRes, vmatrixRes, dojoRes,
    popularityRes, hexaStatRes, beautyRes, androidRes, ...skillResponses
  ] = responses;
  const skills: SkillGroups = {};
  for (const [index, { key }] of grades.entries()) {
    skills[key] = await readNexonJson<CharacterSkill>(skillResponses[index]);
  }

  if (!dateParam) basicCharacterCache[characterName] = basic;
  const date = basic.date ?? null;
  const stat: CharacterStat = await readNexonJson<CharacterStat>(statRes) ?? {
    date, character_class: basic.character_class, final_stat: [], remain_ap: null,
  };
  const equipment: CharacterEquipment = await readNexonJson<CharacterEquipment>(equipRes) ?? {
    date, character_class: basic.character_class, character_gender: basic.character_gender,
    preset_no: null, item_equipment: [], title: null,
  };
  const ability = await readNexonJson<DashboardData['ability']>(abilityRes) ?? {
    date, ability_grade: 'Hidden', ability_info: [], remain_fame: null,
  };
  const hyperStat = await readNexonJson<DashboardData['hyperStat']>(hyperRes) ?? {
    character_class: basic.character_class, hyper_stat_preset_1: [], hyper_stat_preset_1_remain_point: null,
  };
  const linkSkill = await readNexonJson<DashboardData['linkSkill']>(linkRes) ?? {
    character_link_skill: [], character_owned_link_skill: null,
  };

  const popularity = (await readNexonJson<{ popularity: number | string | null }>(popularityRes))?.popularity
    ?? stat.final_stat?.find(s => s.stat_name === 'Popularity' || s.stat_name === '名聲')?.stat_value;
  if (popularity != null) stat.pop = typeof popularity === 'string' ? parseInt(popularity, 10) : popularity;

  let lastUpdated: string = specificDate || '';
  if (!lastUpdated) {
      if (basic.date) {
          lastUpdated = basic.date.split('T')[0];
      } else {
          lastUpdated = getTaiwanDate();
      }
  }

  return {
    ocid, basic, stat, equipment, ability, hyperStat, linkSkill,
    union: await readNexonJson<DashboardData['union']>(unionRes),
    unionRaider: await readNexonJson<DashboardData['unionRaider']>(unionRaiderRes),
    unionArtifact: await readNexonJson<DashboardData['unionArtifact']>(artifactRes),
    unionChampion: await readNexonJson<DashboardData['unionChampion']>(unionChampionRes),
    petEquipment: await readNexonJson<DashboardData['petEquipment']>(petRes),
    familiar: await readNexonJson<DashboardData['familiar']>(familiarRes),
    symbolEquipment: await readNexonJson<DashboardData['symbolEquipment']>(symbolRes),
    setEffect: await readNexonJson<DashboardData['setEffect']>(setRes),
    vMatrix: await readNexonJson<DashboardData['vMatrix']>(vmatrixRes),
    hexaMatrix: await readNexonJson<DashboardData['hexaMatrix']>(hexaRes),
    hexaMatrixStat: await readNexonJson<DashboardData['hexaMatrixStat']>(hexaStatRes),
    dojo: await readNexonJson<DashboardData['dojo']>(dojoRes),
    ...skills,
    cashItemEquipment: await readNexonJson<DashboardData['cashItemEquipment']>(cashItemRes),
    beautyEquipment: await readNexonJson<DashboardData['beautyEquipment']>(beautyRes),
    androidEquipment: await readNexonJson<DashboardData['androidEquipment']>(androidRes),
    lastUpdated,
  };
};

export const findBestDateInPastWeek = async (characterName: string, apiKey: string): Promise<{ date: string, combatPower: number } | null> => {
  const headers = { 'x-bypass-key': apiKey, 'accept': 'application/json' };

  let ocid = ocidCache[characterName];
  if (!ocid) {
    const ocidUrl = `${BASE_URL}/id?character_name=${encodeURIComponent(characterName)}`;
    try {
      const res = await maintenanceFetch(ocidUrl, { headers });
      const resolvedOcid = await readNexonOcid(res);
      if (!resolvedOcid) throw new Error('無法取得 OCID');
      ocid = resolvedOcid;
      ocidCache[characterName] = ocid;
    } catch (e) {
      console.error('OCID fetch failed inside findBestDate', e);
      throw new Error('無法找到該角色，請確認 ID 是否正確');
    }
  }

  const dates = Array.from({ length: 7 }, (_, i) => getTaiwanDate(i));
  const currentDate = dates[0];

  const requests = dates.map(async (date) => {
    try {
      const url = date === currentDate
        ? `${BASE_URL}/character/stat?ocid=${ocid}`
        : `${BASE_URL}/character/stat?ocid=${ocid}&date=${date}`;
      const res = await maintenanceFetch(url, { headers, cache: 'no-store' });
      const data = await readNexonJson<CharacterStat>(res);
      const cpStat = data?.final_stat?.find(s => s.stat_name === '戰鬥力' || s.stat_name === 'Combat Power');
      if (!cpStat || cpStat.stat_value == null) return null;
      const combatPower = parseInt(String(cpStat.stat_value).replace(/,/g, ''), 10);
      return { date, combatPower };
    } catch (err) {
      return null;
    }
  });

  const results = await Promise.all(requests);
  const validRecords = results.filter(r => r !== null);
  
  if (validRecords.length === 0) return null;

  validRecords.sort((a, b) => b.combatPower - a.combatPower);
  return validRecords[0];
};

/**
 * 取得過去 7 天的等級與經驗值變化
 * 修正版：包含「今天」的最新資料
 */
const fetchWeeklyHistoryUncached = async (characterName: string, apiKey: string) => {
  const headers = { 'x-bypass-key': apiKey, 'accept': 'application/json' };

  let ocid = ocidCache[characterName];
  if (!ocid) {
    const ocidUrl = `${BASE_URL}/id?character_name=${encodeURIComponent(characterName)}`;
    try {
      const res = await maintenanceFetch(ocidUrl, { headers });
      const resolvedOcid = await readNexonOcid(res);
      if (!resolvedOcid) throw new Error('無法取得 OCID');
      ocid = resolvedOcid;
      ocidCache[characterName] = ocid;
    } catch (e) { return []; }
  }

  // 1. 初始請求
  const rawData = new Array(8).fill(null);
  const requests = [];
  for (let i = 0; i < 8; i++) { 
    requests.push((async () => {
      try {
        const queryDate = getTaiwanDate(i);
        const url = (i === 0) 
          ? `${BASE_URL}/character/basic?ocid=${ocid}`
          : `${BASE_URL}/character/basic?ocid=${ocid}&date=${queryDate}`;

        const res = await maintenanceFetch(url, { headers, cache: 'no-store' });
        const dateObj = new Date(queryDate);
        const displayDate = `${dateObj.getMonth() + 1}/${dateObj.getDate()}`;

        const data = await readNexonJson<CharacterBasic>(res);
        if (!data) {
            return { 
                success: false, 
                diffDays: i, 
                date: displayDate,
                fullDate: queryDate 
            };
        } 

        return {
          success: true,
          date: displayDate,
          fullDate: queryDate,
          level: data.character_level,
          exp: Number(data.character_exp) || 0,
          expRate: parseFloat(data.character_exp_rate),
          diffDays: i,
          // The undated endpoint is the latest live value, while the most recent
          // dated response is not a reliable Taiwan-midnight baseline. Keep the
          // live percentage on the chart, but do not label their difference as
          // today's EXP gain until Nexon publishes the completed daily snapshot.
          expPending: i === 0,
        };
      } catch (e) {
        return { success: false, diffDays: i };
      }
    })());
  }

  const results = await Promise.all(requests);

  results.forEach(r => {
      if (r && typeof r.diffDays === 'number') {
          rawData[r.diffDays] = r;
      }
  });

  // 2. 執行「線性插值」修補，並強制修正小數位數
  for (let i = 7; i >= 0; i--) {
      const current = rawData[i];

      if (!current || !current.success) {
          let prevValid = null;
          for (let p = i + 1; p < 8; p++) {
              if (rawData[p] && rawData[p].success) {
                  prevValid = rawData[p];
                  break;
              }
          }

          let nextValid = null;
          for (let n = i - 1; n >= 0; n--) {
              if (rawData[n] && rawData[n].success) {
                  nextValid = rawData[n];
                  break;
              }
          }

          if (prevValid && nextValid) {
              // === 關鍵修正：強制 3 位小數 ===
              const avg = (prevValid.expRate + nextValid.expRate) / 2;
              const interpolatedExp = parseFloat(avg.toFixed(3));
              
              rawData[i] = {
                  ...current,
                  success: true,
                  isInterpolated: true,
                  level: nextValid.level,
                  exp: null,
                  expRate: interpolatedExp,
                  expPending: true
              };
          }
          else if (prevValid) {
              rawData[i] = {
                  ...current,
                  success: true,
                  isEstimated: true,
                  level: prevValid.level,
                  exp: null,
                  expRate: prevValid.expRate,
                  expPending: true
              };
          }
          else if (nextValid) {
              rawData[i] = {
                  ...current,
                  success: true,
                  isEstimated: true,
                  level: nextValid.level,
                  exp: null,
                  expRate: nextValid.expRate,
                  expPending: true
              };
          }
      }
  }

  return rawData
    .filter(r => r && r.success)
    .sort((a, b) => b.diffDays - a.diffDays);
};

const WEEKLY_HISTORY_CACHE_MS = 60 * 1000;
const weeklyHistoryRequests = new Map<string, { expiresAt: number; request: ReturnType<typeof fetchWeeklyHistoryUncached> }>();

export const fetchWeeklyHistory = (characterName: string, apiKey: string) => {
  const cacheKey = `${characterName.trim().toLocaleLowerCase('zh-TW')}:${apiKey.slice(-8)}:${getTaiwanDate()}`;
  const cached = weeklyHistoryRequests.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.request;

  const request = fetchWeeklyHistoryUncached(characterName, apiKey);
  weeklyHistoryRequests.set(cacheKey, {
    expiresAt: Date.now() + WEEKLY_HISTORY_CACHE_MS,
    request,
  });
  request.catch(() => weeklyHistoryRequests.delete(cacheKey));
  return request;
};
