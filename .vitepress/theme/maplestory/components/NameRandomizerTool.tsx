import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Dices, History, Plus, RotateCcw, Sparkles, Star, Trash2 } from 'lucide-react';
import { JOB_ARTWORK_MAPPING } from '../jobArtwork';
import { BOSS_HEALTH_DATA } from '../calculator/bossDamageCalculator';
import './modals.css';

const CONFIG_KEY = 'maple:name-randomizer-config';
const HISTORY_KEY = 'maple:name-randomizer-history';
const FAVORITES_KEY = 'maple:name-randomizer-favorites';
const MAX_HISTORY = 40;
const MAX_FAVORITES = 80;
const MAX_SLOTS = 4;
const DRAW_COUNTS = [1, 3, 5, 6, 10] as const;

type DrawCount = (typeof DRAW_COUNTS)[number];
type PatternMode = 'element-slots' | 'prefix-core' | 'fixed-core' | 'core-suffix' | 'full' | 'double-core' | 'custom-only';
type CaseMode = 'keep' | 'title' | 'lower';
type CopyState = { key: string; status: 'ok' | 'fallback' | 'manual' } | null;

interface ElementGroup {
  id: string;
  label: string;
  role: 'prefix' | 'core' | 'suffix';
  words: readonly string[];
}

interface ElementSlot {
  id: string;
  label: string;
  elements: string[];
  optional: boolean;
}

interface SavedConfig {
  mode: PatternMode;
  fixedPrefix: string;
  fixedSuffix: string;
  separator: string;
  maxLength: string;
  randomDigits: number;
  caseMode: CaseMode;
  drawCount: DrawCount;
  unique: boolean;
  customOnly: boolean;
  selectedElements: string[];
  slots: ElementSlot[];
  customPrefixes: string;
  customCores: string;
  customSuffixes: string;
}

interface HistoryRecord {
  id: string;
  at: number;
  names: string[];
}

const CUSTOM_ELEMENT_IDS = {
  prefix: 'custom-prefix',
  core: 'custom-core',
  suffix: 'custom-suffix',
} as const;

const MAPLE_JOB_WORDS: readonly string[] = Array.from(new Set(Object.keys(JOB_ARTWORK_MAPPING)));
const MAPLE_BOSS_WORDS: readonly string[] = Array.from(new Set(BOSS_HEALTH_DATA.map((row) => row.name)));
// 經典怪物名單取自站內 forestMonsters.ts（MONSTER_LOOT）、CharacterDetails.tsx（artifactCrystalNames）與 jobArtwork.ts
const MAPLE_MONSTER_WORDS: readonly string[] = [
  '菇菇寶貝', '綠水靈', '綠菇菇', '刺菇菇', '木妖', '斧木妖',
  '風獨眼獸', '冰獨眼獸', '猴子', '藍水靈', '超級綠水靈',
  '石巨人', '巴洛古', '殘暴炎魔', '粉豆', '拉圖斯', '皮卡啾', '雪吉拉',
];

const ELEMENT_GROUPS: readonly ElementGroup[] = [
  {
    id: 'color',
    label: '顏色氛圍',
    role: 'prefix',
    words: ['奶白', '墨黑', '霧灰', '冰藍', '櫻粉', '蜜橘', '薄荷', '薰紫', '琥珀', '銀白', '緋紅', '靛青', '鵝黃', '玫瑰', '蔚藍', '星耀', '淺藍', '茶棕', '雪白', '赤焰'],
  },
  {
    id: 'weather',
    label: '天氣自然',
    role: 'prefix',
    words: ['微風', '晨露', '晴空', '雲朵', '白雪', '初雪', '雨霧', '雨滴', '深海', '海風', '秋葉', '山嵐', '極光', '浪花', '薄霧', '霜雪', '朝陽', '晚霞', '雷鳴', '微雨'],
  },
  {
    id: 'cosmos',
    label: '星月宇宙',
    role: 'prefix',
    words: ['星辰', '月光', '新月', '繁星', '星痕', '孤月', '流星', '銀河', '星海', '蒼穹', '夜幕', '曉光', '彗星', '星環', '永夜', '日蝕', '流光', '晨星'],
  },
  {
    id: 'flora',
    label: '花卉植物',
    role: 'core',
    words: ['櫻花', '楓葉', '玫瑰', '向日葵', '鬱金香', '桔梗', '紫藤', '茶花', '蒲公英', '鈴蘭', '茉莉', '薰衣草', '幸運草', '銀杏', '竹影', '松風', '蓮花', '薄荷草'],
  },
  {
    id: 'animal',
    label: '動物萌物',
    role: 'core',
    words: ['小熊', '貓咪', '橘貓', '黑貓', '白貓', '柴犬', '兔兔', '海獺', '企鵝', '水豚', '刺蝟', '狐狸', '倉鼠', '小鹿', '白鶴', '綿羊', '鴨鴨', '雪貂', '松鼠', '小狼', '飛鳥'],
  },
  {
    id: 'food',
    label: '甜點飲品',
    role: 'core',
    words: ['奶蓋', '可麗', '布丁', '麻糬', '泡芙', '珍珠', '抹茶', '可可', '拿鐵', '歐蕾', '奶茶', '大福', '吐司', '團子', '舒芙蕾', '可頌', '馬卡龍', '雪糕', '果凍', '鬆餅', '芋泥', '草莓', '焦糖', '起司', '蜜桃', '烏龍', '餅乾', '蛋糕'],
  },
  {
    id: 'trait',
    label: '個性氣質',
    role: 'prefix',
    words: ['呆萌', '軟綿', '迷糊', '小笨', '乖巧', '微甜', '可愛', 'Q彈', '暖呼', '咕溜', '寂靜', '冷冽', '溫柔', '慵懶', '傲嬌', '元氣', '淡定', '自由', '勇敢', '神祕', '優雅', '輕盈'],
  },
  {
    id: 'action',
    label: '動作狀態',
    role: 'prefix',
    words: ['漫步', '流浪', '逐風', '凝望', '沉睡', '飛行', '閃耀', '微醺', '迷路', '打盹', '奔跑', '低語', '守望', '追光', '漂浮', '綻放', '呼呼', '慢活'],
  },
  {
    id: 'fantasy',
    label: '奇幻冒險',
    role: 'core',
    words: ['秘法', '星界', '蒼炎', '幻夢', '黎明', '潮汐', '聖域', '精靈', '符文', '時光', '極地', '微光', '風語', '羽翼', '劍士', '旅人', '詠唱', '騎士', '行者', '遊俠', '使者', '幻影', '星使', '刃心', '弓手', '魔導', '詩人', '領主'],
  },
  {
    id: 'suffix-zh',
    label: '可愛尾綴',
    role: 'suffix',
    words: ['醬', '喵', '熊', '仔', '君', '桑', '兒', '糖', '茶', '寶', '翼', '心', '奈', '羽', '汐', '凜', '嵐', '璃', '音', '綾'],
  },
  {
    id: 'en-prefix',
    label: '英文氛圍',
    role: 'prefix',
    words: ['Aqua', 'Luna', 'Nova', 'Misty', 'Mint', 'Echo', 'Velo', 'Kira', 'Snow', 'Sky', 'Aria', 'Nyx', 'Yuki', 'Sora', 'Lulu', 'Momo', 'Iris', 'Velvet', 'Clover', 'Cloud'],
  },
  {
    id: 'en-core',
    label: '英文尾詞',
    role: 'suffix',
    words: ['Bear', 'Cat', 'Fox', 'Star', 'Moon', 'Wind', 'Leaf', 'Milk', 'Cake', 'Soul', 'Rain', 'Mist', 'Wave', 'Wing', 'Bell', 'Song', 'x', 'oO', 'ii', 'tw'],
  },
  {
    id: 'maple-job',
    label: '楓之谷職業',
    role: 'core',
    words: MAPLE_JOB_WORDS,
  },
  {
    id: 'maple-monster',
    label: '楓之谷怪物',
    role: 'core',
    words: MAPLE_MONSTER_WORDS,
  },
  {
    id: 'maple-boss',
    label: '楓之谷 BOSS',
    role: 'core',
    words: MAPLE_BOSS_WORDS,
  },
];

const CUSTOM_ELEMENT_OPTIONS: ReadonlyArray<{ id: string; label: string }> = [
  { id: CUSTOM_ELEMENT_IDS.prefix, label: '我的前綴詞' },
  { id: CUSTOM_ELEMENT_IDS.core, label: '我的核心詞' },
  { id: CUSTOM_ELEMENT_IDS.suffix, label: '我的後綴詞' },
];

const ELEMENT_MAP = new Map<string, ElementGroup>(ELEMENT_GROUPS.map((g) => [g.id, g]));
const ALL_VALID_ELEMENT_IDS = new Set([
  ...ELEMENT_GROUPS.map((g) => g.id),
  ...CUSTOM_ELEMENT_OPTIONS.map((o) => o.id),
]);

const DEFAULT_SLOTS: ElementSlot[] = [
  { id: 'slot-1', label: '位置 1', elements: ['color', 'trait'], optional: false },
  { id: 'slot-2', label: '位置 2', elements: ['animal', 'food'], optional: false },
  { id: 'slot-3', label: '位置 3', elements: ['suffix-zh'], optional: true },
];

const RECIPES: ReadonlyArray<{ id: string; label: string; desc: string; slots: ElementSlot[]; separator?: string }> = [
  {
    id: 'cute-pet',
    label: '療癒萌系',
    desc: '個性 + 動物 + 尾綴',
    slots: [
      { id: 'slot-1', label: '位置 1', elements: ['trait', 'color'], optional: false },
      { id: 'slot-2', label: '位置 2', elements: ['animal'], optional: false },
      { id: 'slot-3', label: '位置 3', elements: ['suffix-zh'], optional: true },
    ],
  },
  {
    id: 'jp-nature',
    label: '日系自然',
    desc: '天氣/星月 + 花卉/動作',
    slots: [
      { id: 'slot-1', label: '位置 1', elements: ['weather', 'cosmos'], optional: false },
      { id: 'slot-2', label: '位置 2', elements: ['flora'], optional: false },
    ],
  },
  {
    id: 'cafe-sweet',
    label: '甜點咖啡',
    desc: '顏色/個性 + 甜點',
    slots: [
      { id: 'slot-1', label: '位置 1', elements: ['color', 'trait'], optional: false },
      { id: 'slot-2', label: '位置 2', elements: ['food'], optional: false },
    ],
  },
  {
    id: 'cool-fantasy',
    label: '冷冽帥氣',
    desc: '星月/動作 + 奇幻稱號',
    slots: [
      { id: 'slot-1', label: '位置 1', elements: ['cosmos', 'action'], optional: false },
      { id: 'slot-2', label: '位置 2', elements: ['fantasy'], optional: false },
    ],
  },
  {
    id: 'en-short',
    label: '簡短英文',
    desc: '英文氛圍 + 英文尾詞',
    slots: [
      { id: 'slot-1', label: '位置 1', elements: ['en-prefix'], optional: false },
      { id: 'slot-2', label: '位置 2', elements: ['en-core'], optional: false },
    ],
  },
  {
    id: 'mix-free',
    label: '動物甜點混搭',
    desc: '顏色 + 甜點 + 動物',
    slots: [
      { id: 'slot-1', label: '位置 1', elements: ['color', 'weather'], optional: false },
      { id: 'slot-2', label: '位置 2', elements: ['food'], optional: false },
      { id: 'slot-3', label: '位置 3', elements: ['animal'], optional: false },
    ],
  },
  {
    id: 'maple-job-mix',
    label: '楓谷職業控',
    desc: '個性/顏色 + 楓之谷職業',
    slots: [
      { id: 'slot-1', label: '位置 1', elements: ['trait', 'color'], optional: false },
      { id: 'slot-2', label: '位置 2', elements: ['maple-job'], optional: false },
    ],
  },
  {
    id: 'maple-mob-mix',
    label: '楓谷怪物黨',
    desc: '甜點/個性 + 經典怪物',
    slots: [
      { id: 'slot-1', label: '位置 1', elements: ['food', 'trait'], optional: false },
      { id: 'slot-2', label: '位置 2', elements: ['maple-monster'], optional: false },
    ],
  },
  {
    id: 'maple-boss-mix',
    label: 'BOSS 挑戰者',
    desc: '動作/星月 + BOSS',
    slots: [
      { id: 'slot-1', label: '位置 1', elements: ['action', 'cosmos'], optional: false },
      { id: 'slot-2', label: '位置 2', elements: ['maple-boss'], optional: false },
    ],
  },
];

const PATTERN_OPTIONS: ReadonlyArray<{ id: PatternMode; label: string; example: string }> = [
  { id: 'element-slots', label: '自選元素拼裝', example: '自由搭配 1–4 槽' },
  { id: 'prefix-core', label: '前綴 + 核心', example: '微甜小熊' },
  { id: 'fixed-core', label: '固定前綴 + 核心', example: '熊熊小鹿' },
  { id: 'core-suffix', label: '核心 + 尾綴', example: '柴犬喵' },
  { id: 'full', label: '前綴 + 核心 + 尾綴', example: '星痕旅人tw' },
  { id: 'double-core', label: '核心 + 核心', example: '楓葉奶茶' },
  { id: 'custom-only', label: '單抽自訂詞', example: '從清單直抽' },
];

const DEFAULT_CONFIG: SavedConfig = {
  mode: 'element-slots',
  fixedPrefix: '',
  fixedSuffix: '',
  separator: '',
  maxLength: '',
  randomDigits: 0,
  caseMode: 'keep',
  drawCount: 5,
  unique: true,
  customOnly: false,
  selectedElements: ['color', 'trait', 'weather', 'animal', 'food', 'flora', 'suffix-zh'],
  slots: DEFAULT_SLOTS,
  customPrefixes: '',
  customCores: '',
  customSuffixes: '',
};

const VALID_MODES = new Set<PatternMode>(PATTERN_OPTIONS.map((item) => item.id));
const VALID_CASES = new Set<CaseMode>(['keep', 'title', 'lower']);

const ink = 'var(--mm-ink, var(--dash-ink, #16323d))';
const muted = 'var(--mm-muted, var(--dash-muted, #47626d))';
const cyan = 'var(--mm-cyan, var(--dash-cyan, #00687c))';
const line = 'var(--mm-line, var(--dash-line, #08697d33))';
const fill = 'var(--mm-surface-sub, var(--dash-fill, #e8f5f7))';
const surface = 'var(--mm-surface, var(--vp-c-bg, #f7fcfc))';
const elevated = 'var(--mm-surface-elevated, #ffffff)';
const cyanSoft = 'var(--mm-cyan-soft, var(--dash-glow, #dff4f7))';
const inputBg = 'var(--mm-input-bg, var(--dash-fill, #ffffff))';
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

function parseTokens(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[\n\r,，、;；\t ]+/)) {
    const token = part.trim();
    if (!token || seen.has(token)) continue;
    seen.add(token);
    result.push(token);
  }
  return result;
}

function uniqueWords(words: readonly string[]): string[] {
  return Array.from(new Set(words.filter(Boolean)));
}

function randomInt(max: number): number {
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

function pickOne<T>(list: readonly T[]): T {
  return list[randomInt(list.length)];
}

function formatEnglishCase(text: string, caseMode: CaseMode): string {
  if (caseMode === 'lower') return text.replace(/[A-Za-z]+/g, (word) => word.toLowerCase());
  if (caseMode === 'title') {
    return text.replace(/[A-Za-z]+/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
  }
  return text;
}

function buildRandomDigits(digits: number): string {
  if (digits <= 0) return '';
  let out = '';
  for (let i = 0; i < digits; i += 1) out += String(randomInt(10));
  return out;
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* ignore */ }
}

function removeKey(key: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(key);
  } catch { /* ignore */ }
}

function sanitizeSlots(raw: unknown): ElementSlot[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_SLOTS;
  const cleaned = raw.slice(0, MAX_SLOTS).flatMap((entry, index) => {
    if (!entry || typeof entry !== 'object') return [];
    const row = entry as Partial<ElementSlot>;
    const elements = Array.isArray(row.elements)
      ? row.elements.filter((id): id is string => typeof id === 'string' && ALL_VALID_ELEMENT_IDS.has(id))
      : [];
    return [{
      id: typeof row.id === 'string' && row.id ? row.id.slice(0, 24) : `slot-${index + 1}`,
      label: `位置 ${index + 1}`,
      elements,
      optional: Boolean(row.optional),
    }];
  });
  return cleaned.length > 0 ? cleaned : DEFAULT_SLOTS;
}

function sanitizeConfig(raw: unknown): SavedConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_CONFIG;
  const row = raw as Partial<SavedConfig> & {
    selectedPrefixGroups?: string[];
    selectedCoreGroups?: string[];
    selectedSuffixGroups?: string[];
  };
  const drawCount = DRAW_COUNTS.includes(row.drawCount as DrawCount) ? (row.drawCount as DrawCount) : DEFAULT_CONFIG.drawCount;
  const randomDigits = typeof row.randomDigits === 'number' && Number.isInteger(row.randomDigits)
    ? Math.max(0, Math.min(4, row.randomDigits))
    : 0;
  const selectedElements = Array.isArray(row.selectedElements)
    ? row.selectedElements.filter((id): id is string => typeof id === 'string' && ELEMENT_MAP.has(id))
    : DEFAULT_CONFIG.selectedElements;
  return {
    mode: VALID_MODES.has(row.mode as PatternMode) ? (row.mode as PatternMode) : DEFAULT_CONFIG.mode,
    fixedPrefix: typeof row.fixedPrefix === 'string' ? row.fixedPrefix.slice(0, 16) : '',
    fixedSuffix: typeof row.fixedSuffix === 'string' ? row.fixedSuffix.slice(0, 16) : '',
    separator: typeof row.separator === 'string' ? row.separator.slice(0, 4) : '',
    maxLength: typeof row.maxLength === 'string' ? row.maxLength.slice(0, 3) : '',
    randomDigits,
    caseMode: VALID_CASES.has(row.caseMode as CaseMode) ? (row.caseMode as CaseMode) : 'keep',
    drawCount,
    unique: typeof row.unique === 'boolean' ? row.unique : true,
    customOnly: typeof row.customOnly === 'boolean' ? row.customOnly : false,
    selectedElements,
    slots: sanitizeSlots(row.slots),
    customPrefixes: typeof row.customPrefixes === 'string' ? row.customPrefixes.slice(0, 2000) : '',
    customCores: typeof row.customCores === 'string' ? row.customCores.slice(0, 2000) : '',
    customSuffixes: typeof row.customSuffixes === 'string' ? row.customSuffixes.slice(0, 2000) : '',
  };
}

function sanitizeHistory(raw: unknown): HistoryRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const row = entry as Partial<HistoryRecord>;
    if (typeof row.id !== 'string' || typeof row.at !== 'number' || !Number.isFinite(row.at) || !Array.isArray(row.names)) return [];
    const names = row.names.filter((name): name is string => typeof name === 'string' && name.trim().length > 0).slice(0, 10);
    if (names.length === 0) return [];
    return [{ id: row.id.slice(0, 48), at: row.at, names }];
  }).slice(0, MAX_HISTORY);
}

function sanitizeFavorites(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return uniqueWords(raw.filter((name): name is string => typeof name === 'string' && name.trim().length > 0).map((name) => name.trim())).slice(0, MAX_FAVORITES);
}

async function copyText(text: string): Promise<'ok' | 'fallback' | 'manual'> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return 'ok';
    } catch { /* fallback below */ }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (copied) return 'fallback';
    } catch { /* manual copy hint */ }
  }
  return 'manual';
}

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function NameRandomizerTool() {
  const [config, setConfig] = useState<SavedConfig>(DEFAULT_CONFIG);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [results, setResults] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [copyState, setCopyState] = useState<CopyState>(null);

  useEffect(() => {
    setConfig(sanitizeConfig(readJson<unknown>(CONFIG_KEY, null)));
    setHistory(sanitizeHistory(readJson<unknown>(HISTORY_KEY, null)));
    setFavorites(sanitizeFavorites(readJson<unknown>(FAVORITES_KEY, null)));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    writeJson(CONFIG_KEY, config);
  }, [config, ready]);

  useEffect(() => {
    if (!ready) return;
    if (history.length > 0) writeJson(HISTORY_KEY, history);
    else removeKey(HISTORY_KEY);
  }, [history, ready]);

  useEffect(() => {
    if (!ready) return;
    if (favorites.length > 0) writeJson(FAVORITES_KEY, favorites);
    else removeKey(FAVORITES_KEY);
  }, [favorites, ready]);

  const customPrefixWords = useMemo(() => parseTokens(config.customPrefixes), [config.customPrefixes]);
  const customCoreWords = useMemo(() => parseTokens(config.customCores), [config.customCores]);
  const customSuffixWords = useMemo(() => parseTokens(config.customSuffixes), [config.customSuffixes]);

  const wordsForElement = (id: string): readonly string[] => {
    if (id === CUSTOM_ELEMENT_IDS.prefix) return customPrefixWords;
    if (id === CUSTOM_ELEMENT_IDS.core) return customCoreWords;
    if (id === CUSTOM_ELEMENT_IDS.suffix) return customSuffixWords;
    if (config.customOnly) return [];
    return ELEMENT_MAP.get(id)?.words ?? [];
  };

  const prefixPool = useMemo(() => {
    const builtIn = config.customOnly
      ? []
      : ELEMENT_GROUPS.filter((g) => g.role === 'prefix' && config.selectedElements.includes(g.id)).flatMap((g) => g.words);
    return uniqueWords([...builtIn, ...customPrefixWords]);
  }, [config.customOnly, config.selectedElements, customPrefixWords]);

  const corePool = useMemo(() => {
    const builtIn = config.customOnly
      ? []
      : ELEMENT_GROUPS.filter((g) => g.role === 'core' && config.selectedElements.includes(g.id)).flatMap((g) => g.words);
    return uniqueWords([...builtIn, ...customCoreWords]);
  }, [config.customOnly, config.selectedElements, customCoreWords]);

  const suffixPool = useMemo(() => {
    const builtIn = config.customOnly
      ? []
      : ELEMENT_GROUPS.filter((g) => g.role === 'suffix' && config.selectedElements.includes(g.id)).flatMap((g) => g.words);
    return uniqueWords([...builtIn, ...customSuffixWords]);
  }, [config.customOnly, config.selectedElements, customSuffixWords]);

  const customFlatPool = useMemo(() => uniqueWords([
    ...customPrefixWords,
    ...customCoreWords,
    ...customSuffixWords,
  ]), [customCoreWords, customPrefixWords, customSuffixWords]);

  const slotPools = useMemo(() => config.slots.map((slot) => uniqueWords(
    slot.elements.flatMap((id) => wordsForElement(id)),
  )), [config.slots, config.customOnly, customPrefixWords, customCoreWords, customSuffixWords]);

  const maxLenLimit = useMemo(() => {
    const trimmed = config.maxLength.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed) || parsed <= 0) return null;
    return parsed;
  }, [config.maxLength]);

  const updateConfig = <K extends keyof SavedConfig>(key: K, value: SavedConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const toggleElement = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      selectedElements: prev.selectedElements.includes(id)
        ? prev.selectedElements.filter((item) => item !== id)
        : [...prev.selectedElements, id],
    }));
  };

  const toggleSlotElement = (slotIndex: number, elementId: string) => {
    setConfig((prev) => ({
      ...prev,
      slots: prev.slots.map((slot, index) => {
        if (index !== slotIndex) return slot;
        const exists = slot.elements.includes(elementId);
        return {
          ...slot,
          elements: exists ? slot.elements.filter((item) => item !== elementId) : [...slot.elements, elementId],
        };
      }),
    }));
  };

  const toggleSlotOptional = (slotIndex: number) => {
    setConfig((prev) => ({
      ...prev,
      slots: prev.slots.map((slot, index) => (index === slotIndex ? { ...slot, optional: !slot.optional } : slot)),
    }));
  };

  const addSlot = () => {
    setConfig((prev) => {
      if (prev.slots.length >= MAX_SLOTS) return prev;
      const nextIndex = prev.slots.length + 1;
      return {
        ...prev,
        slots: [...prev.slots, { id: newId(), label: `位置 ${nextIndex}`, elements: ['suffix-zh'], optional: true }],
      };
    });
  };

  const removeSlot = (slotIndex: number) => {
    setConfig((prev) => {
      if (prev.slots.length <= 1) return prev;
      return {
        ...prev,
        slots: prev.slots.filter((_, index) => index !== slotIndex).map((slot, index) => ({
          ...slot,
          label: `位置 ${index + 1}`,
        })),
      };
    });
  };

  const applyRecipe = (recipe: (typeof RECIPES)[number]) => {
    setConfig((prev) => ({
      ...prev,
      mode: 'element-slots',
      customOnly: false,
      slots: recipe.slots.map((slot, index) => ({ ...slot, id: `slot-${index + 1}`, elements: [...slot.elements] })),
      separator: recipe.separator ?? prev.separator,
    }));
    setError('');
  };

  const assembleCandidate = (): string | null => {
    const parts: string[] = [];
    const fixedPre = config.fixedPrefix.trim();
    const fixedSuf = config.fixedSuffix.trim();

    if (fixedPre) parts.push(fixedPre);

    if (config.mode === 'element-slots') {
      const pickedWords: string[] = [];
      for (let i = 0; i < config.slots.length; i += 1) {
        const slot = config.slots[i];
        const pool = slotPools[i];
        if (!pool || pool.length === 0) {
          if (slot.optional) continue;
          return null;
        }
        if (slot.optional && randomInt(2) === 0) continue;
        let word = pickOne(pool);
        if (config.unique && pickedWords.includes(word) && pool.length > 1) {
          let guard = 0;
          while (pickedWords.includes(word) && guard < 16) {
            word = pickOne(pool);
            guard += 1;
          }
        }
        pickedWords.push(word);
        parts.push(word);
      }
      if (pickedWords.length === 0) return null;
    } else if (config.mode === 'custom-only') {
      if (customFlatPool.length === 0) return null;
      parts.push(pickOne(customFlatPool));
    } else if (config.mode === 'prefix-core') {
      if (prefixPool.length === 0 || corePool.length === 0) return null;
      parts.push(pickOne(prefixPool), pickOne(corePool));
    } else if (config.mode === 'fixed-core') {
      if (corePool.length === 0) return null;
      parts.push(pickOne(corePool));
    } else if (config.mode === 'core-suffix') {
      if (corePool.length === 0 || suffixPool.length === 0) return null;
      parts.push(pickOne(corePool), pickOne(suffixPool));
    } else if (config.mode === 'full') {
      if (prefixPool.length === 0 || corePool.length === 0 || suffixPool.length === 0) return null;
      parts.push(pickOne(prefixPool), pickOne(corePool), pickOne(suffixPool));
    } else if (config.mode === 'double-core') {
      if (corePool.length < 2) return null;
      const first = pickOne(corePool);
      let second = pickOne(corePool);
      if (config.unique) {
        let guard = 0;
        while (second === first && guard < 20) {
          second = pickOne(corePool);
          guard += 1;
        }
      }
      parts.push(first, second);
    }

    if (fixedSuf) parts.push(fixedSuf);

    const joined = formatEnglishCase(parts.join(config.separator), config.caseMode);
    const digits = buildRandomDigits(config.randomDigits);
    return digits ? `${joined}${digits}` : joined;
  };

  const handleDraw = () => {
    if (config.mode === 'element-slots') {
      const hasAnyPool = slotPools.some((pool) => pool.length > 0);
      const missingRequired = config.slots.find((slot, i) => !slot.optional && slotPools[i].length === 0);
      if (!hasAnyPool || missingRequired) {
        setResults([]);
        setError(missingRequired
          ? `「${missingRequired.label}」目前沒有可用詞彙，請至少點選一個元素，或改勾選「可略過」。`
          : '請至少在一個元素位置點選元素，或輸入自訂詞彙並勾選加入位置。');
        return;
      }
    } else if (config.mode === 'custom-only' && customFlatPool.length === 0) {
      setResults([]);
      setError('「單抽自訂詞」模式需要先在下方任一自訂詞彙欄輸入至少一個元素。');
      return;
    } else if ((config.mode === 'prefix-core' || config.mode === 'full') && prefixPool.length === 0) {
      setResults([]);
      setError('目前沒有可用的前綴詞彙，請勾選內建元素或在「自訂前綴／元素」輸入詞彙。');
      return;
    } else if (config.mode !== 'custom-only' && corePool.length === 0) {
      setResults([]);
      setError('目前沒有可用的核心詞彙，請勾選內建元素或在「自訂核心詞彙」輸入詞彙。');
      return;
    } else if (config.mode === 'double-core' && corePool.length < 2) {
      setResults([]);
      setError('「核心 + 核心」模式至少需要 2 個核心詞彙。');
      return;
    } else if ((config.mode === 'core-suffix' || config.mode === 'full') && suffixPool.length === 0) {
      setResults([]);
      setError('目前沒有可用的尾綴詞彙，請勾選內建元素或在「自訂後綴詞彙」輸入詞彙。');
      return;
    }

    const picked: string[] = [];
    const seen = new Set<string>();
    const maxAttempts = Math.max(400, config.drawCount * 160);

    for (let attempt = 0; attempt < maxAttempts && picked.length < config.drawCount; attempt += 1) {
      const candidate = assembleCandidate();
      if (!candidate) continue;
      if (maxLenLimit !== null && Array.from(candidate).length > maxLenLimit) continue;
      if (config.unique && seen.has(candidate)) continue;
      seen.add(candidate);
      picked.push(candidate);
    }

    if (picked.length === 0) {
      setResults([]);
      setError(maxLenLimit !== null
        ? `沒有符合 ${maxLenLimit} 字上限的組合，請放寬字數上限、減少固定前後綴或位置數量。`
        : '目前元素組合無法產生結果，請檢查勾選與輸入內容。');
      return;
    }

    setResults(picked);
    setError(picked.length < config.drawCount ? `目前條件下最多只能抽出 ${picked.length} 個不重複暱稱。` : '');
    setCopyState(null);
    setHistory((prev) => [{ id: newId(), at: Date.now(), names: picked }, ...prev].slice(0, MAX_HISTORY));
  };

  const handleCopy = async (key: string, text: string) => {
    const status = await copyText(text);
    setCopyState({ key, status });
  };

  const toggleFavorite = (name: string) => {
    setFavorites((prev) => (prev.includes(name)
      ? prev.filter((item) => item !== name)
      : [name, ...prev].slice(0, MAX_FAVORITES)));
  };

  const handleResetConfig = () => {
    setConfig(DEFAULT_CONFIG);
    setError('');
  };

  const chipStyle = (selected: boolean) => ({
    border: `1px solid ${selected ? cyan : line}`,
    background: selected ? cyanSoft : fill,
    color: selected ? cyan : ink,
  });

  const copyLabel = (key: string, idle = '複製') => {
    if (copyState?.key !== key) return idle;
    if (copyState.status === 'manual') return '請手動複製';
    return '已複製';
  };

  const roleLabel = (role: ElementGroup['role']) => (role === 'prefix' ? '前' : role === 'core' ? '核' : '尾');

  return (
    <section
      aria-labelledby="name-randomizer-title"
      className="box-border w-full max-w-full min-w-0 space-y-4 overflow-x-hidden p-0 text-sm"
      style={{ color: ink }}
    >
      <header className="min-w-0 space-y-1">
        <h2 id="name-randomizer-title" className="m-0 flex items-center gap-2 text-lg font-extrabold tracking-tight sm:text-xl">
          <Sparkles size={20} aria-hidden="true" style={{ color: cyan }} />
          暱稱隨機抽選器
        </h2>
        <p className="m-0 text-xs leading-relaxed sm:text-sm" style={{ color: muted }}>
          純前端本地元素庫拼裝，零 AI Token、零 API 消耗。提供 {ELEMENT_GROUPS.length} 種內建元素包與自訂詞彙，自由決定每個位置要抽哪些元素。
        </p>
      </header>

      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 text-base font-extrabold">組合方式與條件</h3>
          <button
            type="button"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
            style={{ border: `1px solid ${line}`, background: fill, color: ink }}
            onClick={handleResetConfig}
          >
            <RotateCcw size={14} aria-hidden="true" />
            恢復預設
          </button>
        </div>

        <div className="flex min-w-0 flex-wrap gap-1.5" role="group" aria-label="組合模式">
          {PATTERN_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={config.mode === option.id}
              className="min-h-10 rounded-xl px-3 py-1.5 text-left text-xs font-bold sm:text-sm"
              style={chipStyle(config.mode === option.id)}
              onClick={() => updateConfig('mode', option.id)}
            >
              {option.label}
              <span className="ml-1.5 text-[11px] font-medium" style={{ color: muted }}>{option.example}</span>
            </button>
          ))}
        </div>

        {config.mode === 'element-slots' && (
          <div className="space-y-3 rounded-xl p-3" style={{ border: `1px solid ${line}`, background: elevated }}>
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <strong className="block text-sm">自選元素拼裝槽（{config.slots.length} / {MAX_SLOTS}）</strong>
                <span className="text-xs" style={{ color: muted }}>點選每個位置想混抽的元素；也可把「我的前綴／核心／後綴詞」加進任意位置。</span>
              </div>
              <button
                type="button"
                disabled={config.slots.length >= MAX_SLOTS}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold disabled:opacity-45"
                style={{ border: `1px solid ${line}`, background: fill, color: ink }}
                onClick={addSlot}
              >
                <Plus size={14} aria-hidden="true" />
                新增位置
              </button>
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-1.5" role="group" aria-label="快速風格配方">
              <span className="text-xs font-semibold" style={{ color: muted }}>一鍵配方：</span>
              {RECIPES.map((recipe) => (
                <button
                  key={recipe.id}
                  type="button"
                  className="rounded-lg px-2.5 py-1 text-xs font-bold"
                  style={{ border: `1px solid ${line}`, background: fill, color: cyan }}
                  title={recipe.desc}
                  onClick={() => applyRecipe(recipe)}
                >
                  {recipe.label}
                </button>
              ))}
            </div>

            <div className="grid min-w-0 gap-2.5">
              {config.slots.map((slot, slotIndex) => (
                <div
                  key={slot.id}
                  className="min-w-0 space-y-2 rounded-xl p-2.5"
                  style={{ border: `1px solid ${line}`, background: surface }}
                >
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-xs font-extrabold">{slot.label}</strong>
                      <span className="text-[11px]" style={{ color: muted }}>
                        已選 {slot.elements.length} 種 · 可抽 {slotPools[slotIndex]?.length ?? 0} 詞
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex cursor-pointer items-center gap-1 text-xs font-semibold" style={{ color: muted }}>
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5"
                          checked={slot.optional}
                          onChange={() => toggleSlotOptional(slotIndex)}
                        />
                        可略過
                      </label>
                      {config.slots.length > 1 && (
                        <button
                          type="button"
                          aria-label={`移除${slot.label}`}
                          className="rounded-lg px-2 py-1 text-xs font-bold"
                          style={{ border: `1px solid ${line}`, background: fill, color: muted }}
                          onClick={() => removeSlot(slotIndex)}
                        >
                          移除
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-wrap gap-1">
                    {ELEMENT_GROUPS.map((group) => {
                      const active = slot.elements.includes(group.id);
                      return (
                        <button
                          key={group.id}
                          type="button"
                          disabled={config.customOnly}
                          aria-pressed={active && !config.customOnly}
                          className="rounded-lg px-2 py-1 text-xs font-semibold disabled:opacity-40"
                          style={chipStyle(active && !config.customOnly)}
                          onClick={() => toggleSlotElement(slotIndex, group.id)}
                        >
                          {group.label}
                        </button>
                      );
                    })}
                    {CUSTOM_ELEMENT_OPTIONS.map((opt) => {
                      const active = slot.elements.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          className="rounded-lg px-2 py-1 text-xs font-bold"
                          style={chipStyle(active)}
                          onClick={() => toggleSlotElement(slotIndex, opt.id)}
                        >
                          {opt.label}（{wordsForElement(opt.id).length}）
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-3">
          <label className="block min-w-0">
            <span className="mb-1 block text-xs font-semibold" style={{ color: muted }}>固定前綴（選填）</span>
            <input
              type="text"
              maxLength={16}
              value={config.fixedPrefix}
              onChange={(event) => updateConfig('fixedPrefix', event.target.value)}
              placeholder="例如 熊熊、小、TW"
              className="box-border block w-full min-w-0 rounded-[10px] px-3 py-2 text-base outline-none"
              style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-xs font-semibold" style={{ color: muted }}>固定後綴（選填）</span>
            <input
              type="text"
              maxLength={16}
              value={config.fixedSuffix}
              onChange={(event) => updateConfig('fixedSuffix', event.target.value)}
              placeholder="例如 x、醬、oO"
              className="box-border block w-full min-w-0 rounded-[10px] px-3 py-2 text-base outline-none"
              style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-xs font-semibold" style={{ color: muted }}>連接分隔符（選填）</span>
            <input
              type="text"
              maxLength={4}
              value={config.separator}
              onChange={(event) => updateConfig('separator', event.target.value)}
              placeholder="預設無，或填 _ / 空白"
              className="box-border block w-full min-w-0 rounded-[10px] px-3 py-2 text-base outline-none"
              style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
            />
          </label>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-3">
          <label className="block min-w-0">
            <span className="mb-1 block text-xs font-semibold" style={{ color: muted }}>最大字數篩選（選填）</span>
            <input
              type="number"
              min="1"
              max="32"
              step="1"
              inputMode="numeric"
              value={config.maxLength}
              onChange={(event) => updateConfig('maxLength', event.target.value)}
              placeholder="留空不限（例如 6 或 12）"
              className="box-border block w-full min-w-0 rounded-[10px] px-3 py-2 text-base outline-none"
              style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-xs font-semibold" style={{ color: muted }}>尾端隨機數字</span>
            <select
              value={config.randomDigits}
              onChange={(event) => updateConfig('randomDigits', Number(event.target.value))}
              className="box-border block w-full min-w-0 rounded-[10px] px-3 py-2 text-base outline-none"
              style={{ border: `1px solid ${line}`, background: inputBg, color: ink, appearance: 'auto' }}
            >
              <option value={0}>不加數字</option>
              <option value={1}>1 位（0–9）</option>
              <option value={2}>2 位（00–99）</option>
              <option value={3}>3 位（000–999）</option>
              <option value={4}>4 位（0000–9999）</option>
            </select>
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-xs font-semibold" style={{ color: muted }}>英文大小寫</span>
            <select
              value={config.caseMode}
              onChange={(event) => updateConfig('caseMode', event.target.value as CaseMode)}
              className="box-border block w-full min-w-0 rounded-[10px] px-3 py-2 text-base outline-none"
              style={{ border: `1px solid ${line}`, background: inputBg, color: ink, appearance: 'auto' }}
            >
              <option value="keep">保留原樣</option>
              <option value="title">首字大寫</option>
              <option value="lower">全部小寫</option>
            </select>
          </label>
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap gap-1.5" role="group" aria-label="抽選數量">
            {DRAW_COUNTS.map((count) => (
              <button
                key={count}
                type="button"
                aria-pressed={config.drawCount === count}
                className="min-h-9 min-w-[3.75rem] rounded-xl px-3 py-1.5 text-xs font-bold sm:text-sm"
                style={chipStyle(config.drawCount === count)}
                onClick={() => updateConfig('drawCount', count)}
              >
                {count === 1 ? '單抽 1' : `連抽 ${count}`}
              </button>
            ))}
          </div>
          <label className="flex min-w-0 cursor-pointer items-center gap-2 text-xs font-semibold sm:text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 shrink-0"
              checked={config.unique}
              onChange={(event) => updateConfig('unique', event.target.checked)}
            />
            本次不重複
          </label>
        </div>

        <button
          type="button"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold"
          style={{ background: 'var(--mm-cyan-solid, #0c8499)', color: 'var(--mm-cyan-on, #ffffff)' }}
          onClick={handleDraw}
        >
          <Dices size={16} aria-hidden="true" />
          {config.drawCount === 1 ? '開始抽選 1 個暱稱' : `開始抽選 ${config.drawCount} 個暱稱`}
        </button>

        {error && (
          <p
            role="alert"
            className="m-0 rounded-xl px-3 py-2 text-xs font-semibold leading-relaxed"
            style={{ background: warnBg, color: warn, border: '1px solid var(--mm-warn-line, rgba(138, 75, 0, 0.32))' }}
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
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 text-base font-extrabold">抽選結果</h3>
          {results.length > 0 && (
            <button
              type="button"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
              style={{ border: `1px solid ${line}`, background: fill, color: ink }}
              onClick={() => void handleCopy('all-results', results.join('\n'))}
            >
              {copyState?.key === 'all-results' && copyState.status !== 'manual' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              {copyLabel('all-results', '複製全部')}
            </button>
          )}
        </div>
        {results.length === 0 ? (
          <p className="m-0 text-sm" style={{ color: muted }}>按下「開始抽選」後會顯示生成的暱稱，可一鍵複製或加入收藏。</p>
        ) : (
          <ol className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
            {results.map((name, index) => {
              const isFav = favorites.includes(name);
              const cKey = `res-${index}-${name}`;
              return (
                <li
                  key={cKey}
                  className="flex min-w-0 items-center gap-2 rounded-xl px-3 py-2.5"
                  style={{ border: `1px solid ${line}`, background: elevated }}
                >
                  <span
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-black"
                    style={{ background: cyanSoft, color: cyan }}
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong className="block break-all text-sm font-extrabold leading-snug">{name}</strong>
                    <span className="text-[11px]" style={{ color: muted }}>{Array.from(name).length} 字</span>
                  </div>
                  <button
                    type="button"
                    aria-label={isFav ? `取消收藏 ${name}` : `收藏 ${name}`}
                    aria-pressed={isFav}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ border: `1px solid ${line}`, background: isFav ? cyanSoft : fill, color: isFav ? cyan : muted }}
                    onClick={() => toggleFavorite(name)}
                  >
                    <Star size={14} fill={isFav ? 'currentColor' : 'none'} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-bold"
                    style={{ border: `1px solid ${line}`, background: fill, color: ink }}
                    onClick={() => void handleCopy(cKey, name)}
                  >
                    <Copy size={12} aria-hidden="true" />
                    {copyLabel(cKey)}
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section
        className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
        style={{ border: `1px solid ${line}`, background: surface }}
      >
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="m-0 text-base font-extrabold">內建元素庫與我的自訂詞彙</h3>
            <p className="m-0 mt-0.5 text-xs" style={{ color: muted }}>
              {config.mode === 'element-slots'
                ? '下方可編輯自訂詞彙；於上方「自選元素拼裝槽」即可把任意元素包或自訂詞彙放入指定位置。'
                : `目前可用：前綴 ${prefixPool.length} · 核心 ${corePool.length} · 尾綴 ${suffixPool.length}（快捷模式依下方勾選的元素分類組成）`}
            </p>
          </div>
          <label className="flex min-w-0 cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold" style={{ border: `1px solid ${line}`, background: fill }}>
            <input
              type="checkbox"
              className="h-4 w-4 shrink-0"
              checked={config.customOnly}
              onChange={(event) => updateConfig('customOnly', event.target.checked)}
            />
            僅使用我的自訂詞彙
          </label>
        </div>

        {config.mode !== 'element-slots' && (
          <div className="flex min-w-0 flex-wrap gap-1.5" role="group" aria-label="快捷模式元素分類">
            {ELEMENT_GROUPS.map((group) => {
              const active = !config.customOnly && config.selectedElements.includes(group.id);
              return (
                <button
                  key={group.id}
                  type="button"
                  disabled={config.customOnly}
                  aria-pressed={active}
                  className="rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-45"
                  style={chipStyle(active)}
                  onClick={() => toggleElement(group.id)}
                >
                  [{roleLabel(group.role)}] {group.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-3">
          <label className="block min-w-0 rounded-xl p-3" style={{ border: `1px solid ${line}`, background: elevated }}>
            <span className="mb-1 block text-sm font-bold">自訂前綴／元素（{customPrefixWords.length}）</span>
            <span className="mb-1.5 block text-xs" style={{ color: muted }}>逗號、空白或換行分隔</span>
            <textarea
              rows={3}
              value={config.customPrefixes}
              onChange={(event) => updateConfig('customPrefixes', event.target.value)}
              placeholder="例如：微醺, 奶蓋, 緋色&#10;或每行一個詞"
              className="box-border block w-full min-w-0 rounded-[10px] px-3 py-2 text-sm outline-none"
              style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
            />
          </label>

          <label className="block min-w-0 rounded-xl p-3" style={{ border: `1px solid ${line}`, background: elevated }}>
            <span className="mb-1 block text-sm font-bold">自訂核心詞彙（{customCoreWords.length}）</span>
            <span className="mb-1.5 block text-xs" style={{ color: muted }}>逗號、空白或換行分隔</span>
            <textarea
              rows={3}
              value={config.customCores}
              onChange={(event) => updateConfig('customCores', event.target.value)}
              placeholder="例如：小熊, 橘貓, 拿鐵&#10;或填入你喜歡的元素"
              className="box-border block w-full min-w-0 rounded-[10px] px-3 py-2 text-sm outline-none"
              style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
            />
          </label>

          <label className="block min-w-0 rounded-xl p-3" style={{ border: `1px solid ${line}`, background: elevated }}>
            <span className="mb-1 block text-sm font-bold">自訂後綴詞彙（{customSuffixWords.length}）</span>
            <span className="mb-1.5 block text-xs" style={{ color: muted }}>逗號、空白或換行分隔</span>
            <textarea
              rows={3}
              value={config.customSuffixes}
              onChange={(event) => updateConfig('customSuffixes', event.target.value)}
              placeholder="例如：喵, tw, oO, 醬"
              className="box-border block w-full min-w-0 rounded-[10px] px-3 py-2 text-sm outline-none"
              style={{ border: `1px solid ${line}`, background: inputBg, color: ink }}
            />
          </label>
        </div>

        <p className="m-0 text-xs leading-relaxed" style={{ color: muted }}>
          說明：設定與紀錄皆僅保存於此瀏覽器本機；本工具不查詢遊戲伺服器，無法保證暱稱未被使用或符合官方禁字規定，實際可用性請以遊戲創角或改名畫面為準。
        </p>
      </section>

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <section
          className="min-w-0 space-y-3 rounded-2xl p-3 sm:p-4"
          style={{ border: `1px solid ${line}`, background: surface }}
        >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 flex items-center gap-2 text-base font-extrabold">
              <Star size={16} aria-hidden="true" style={{ color: cyan }} />
              收藏暱稱（{favorites.length}）
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className="inline-flex min-h-9 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold disabled:opacity-50"
                style={{ border: `1px solid ${line}`, background: fill, color: ink }}
                disabled={favorites.length === 0}
                onClick={() => void handleCopy('all-favs', favorites.join('\n'))}
              >
                <Copy size={13} aria-hidden="true" />
                {copyLabel('all-favs', '複製全部')}
              </button>
              <button
                type="button"
                className="inline-flex min-h-9 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold disabled:opacity-50"
                style={{ border: `1px solid ${line}`, background: fill, color: ink }}
                disabled={favorites.length === 0}
                onClick={() => setFavorites([])}
              >
                <Trash2 size={13} aria-hidden="true" />
                清空
              </button>
            </div>
          </div>
          {favorites.length === 0 ? (
            <p className="m-0 text-sm" style={{ color: muted }}>尚無收藏。點選抽選結果旁的星號即可暫存候選暱稱。</p>
          ) : (
            <ul className="m-0 max-h-64 list-none space-y-1.5 overflow-y-auto overscroll-contain p-0">
              {favorites.map((name) => {
                const cKey = `fav-${name}`;
                return (
                  <li
                    key={cKey}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-xl px-3 py-2"
                    style={{ border: `1px solid ${line}`, background: elevated }}
                  >
                    <span className="min-w-0 break-all text-sm font-bold">{name}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        className="rounded-lg px-2 py-1 text-xs font-bold"
                        style={{ border: `1px solid ${line}`, background: fill, color: ink }}
                        onClick={() => void handleCopy(cKey, name)}
                      >
                        {copyLabel(cKey)}
                      </button>
                      <button
                        type="button"
                        aria-label={`移除收藏 ${name}`}
                        className="rounded-lg px-2 py-1 text-xs font-bold"
                        style={{ border: `1px solid ${line}`, background: fill, color: muted }}
                        onClick={() => toggleFavorite(name)}
                      >
                        移除
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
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
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold disabled:opacity-50"
              style={{ border: `1px solid ${line}`, background: fill, color: ink }}
              disabled={history.length === 0}
              onClick={() => setHistory([])}
            >
              <Trash2 size={14} aria-hidden="true" />
              清除紀錄
            </button>
          </div>
          {history.length === 0 ? (
            <p className="m-0 text-sm" style={{ color: muted }}>尚無抽選紀錄。紀錄會保存在此瀏覽器。</p>
          ) : (
            <ol className="m-0 max-h-64 list-none space-y-2 overflow-y-auto overscroll-contain p-0">
              {history.map((record) => (
                <li
                  key={record.id}
                  className="min-w-0 rounded-xl p-2.5"
                  style={{ border: `1px solid ${line}`, background: elevated }}
                >
                  <p className="m-0 text-xs font-semibold" style={{ color: muted }}>
                    {taipeiTime.format(new Date(record.at))} · {record.names.length} 筆
                  </p>
                  <p className="m-0 mt-1 break-words text-sm font-bold leading-relaxed">
                    {record.names.join('、')}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </section>
  );
}
