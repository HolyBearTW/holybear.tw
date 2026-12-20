// 台服官方 beanfun「機率型道具說明」Verbatim 轉錄資料（核實日期：2026-12-21）
// 注意：官方頁註明機率四捨五入至小數點後兩位，加總不一定恰好 100.00%。
// 未收錄：可疑的方塊、可疑的附加方塊、楓方塊、閃亮附加保底顆數、暗影／黑色方塊（官方頁未完整公布）。

export type CubeCategory = 'main' | 'bonus' | 'craft' | 'familiar';
export type PotentialTier = '特殊' | '稀有' | '罕見' | '傳說';

export interface TierUpDistribution {
  special?: number;
  rare?: number;
  epic?: number;
  legendary?: number;
}

export interface LineRankRule {
  tier: '特殊' | '稀有' | '罕見' | '傳說';
  line2Same: string;
  line2Lower: string;
  line3Same: string;
  line3Lower: string;
}

export interface OfficialCubeEntry {
  id: string;
  name: string;
  category: Exclude<CubeCategory, 'familiar'>;
  sourceUrl: string;
  updatedAt: string;
  fromSpecial: TierUpDistribution;
  fromRare: TierUpDistribution;
  fromEpic: TierUpDistribution;
  incrementPerUse?: {
    specialToRare: number;
    rareToEpic: number;
    epicToLegendary: number;
  };
  notes: string[];
  lineRules?: LineRankRule[];
  specialLineRuleSummary?: string;
}

export interface FamiliarSampleRow {
  tier: '普通' | '特殊' | '稀有' | '罕見' | '傳說';
  stat: string;
  normalValue: string;
  specialValue: string;
  rate: string;
}

export const CUBE_SOURCE_URLS = {
  main: 'https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=8421',
  bonus: 'https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=8422',
  craft: 'https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=8630',
  familiar: 'https://beanfun-event.beanfun.com/EventAD_Mobile/EventAD?eventAdId=8420',
} as const;

export const OFFICIAL_CUBES: readonly OfficialCubeEntry[] = [
  {
    id: 'recovery',
    name: '恢復方塊',
    category: 'main',
    sourceUrl: CUBE_SOURCE_URLS.main,
    updatedAt: '2026/04/08',
    fromSpecial: { special: 0, rare: 97.7, epic: 2.0, legendary: 0.3 },
    fromRare: { rare: 91.4, epic: 8.0, legendary: 0.6 },
    fromEpic: { epic: 97.9, legendary: 2.1 },
    notes: [
      '官方備註：特殊→罕見 (2.00%)、特殊→傳說 (0.30%)、稀有→傳說 (0.60%) 之連跳機率不會套用跳框加倍效果（2025/07/09 更新）。',
    ],
    lineRules: [
      { tier: '特殊', line2Same: '100.00%', line2Lower: '0.00%', line3Same: '100.00%', line3Lower: '0.00%' },
      { tier: '稀有', line2Same: '20.00%', line2Lower: '80.00%', line3Same: '15.00%', line3Lower: '85.00%' },
      { tier: '罕見', line2Same: '20.00%', line2Lower: '80.00%', line3Same: '10.00%', line3Lower: '90.00%' },
      { tier: '傳說', line2Same: '20.00%', line2Lower: '80.00%', line3Same: '5.00%', line3Lower: '95.00%' },
    ],
  },
  {
    id: 'mirror',
    name: '閃耀鏡射方塊',
    category: 'main',
    sourceUrl: CUBE_SOURCE_URLS.main,
    updatedAt: '2026/04/08',
    fromSpecial: { special: 3.0, rare: 97.0 },
    fromRare: { rare: 97.75, epic: 2.25 },
    fromEpic: { epic: 99.01, legendary: 0.99 },
    notes: ['官方備註：第二排潛能以 20% 機率複製第一排；不受「最多設定兩個」之屬性重複限制。'],
    lineRules: [
      { tier: '特殊', line2Same: '100.00%', line2Lower: '0.00%', line3Same: '100.00%', line3Lower: '0.00%' },
      { tier: '稀有', line2Same: '20.00%', line2Lower: '80.00%', line3Same: '15.00%', line3Lower: '85.00%' },
      { tier: '罕見', line2Same: '20.00%', line2Lower: '80.00%', line3Same: '10.00%', line3Lower: '90.00%' },
      { tier: '傳說', line2Same: '20.00%', line2Lower: '80.00%', line3Same: '5.00%', line3Lower: '95.00%' },
    ],
  },
  {
    id: 'hexa-cube',
    name: '閃炫方塊',
    category: 'main',
    sourceUrl: CUBE_SOURCE_URLS.main,
    updatedAt: '2026/04/08',
    fromSpecial: { special: 3.0, rare: 97.0 },
    fromRare: { rare: 97.0, epic: 3.0 },
    fromEpic: { epic: 98.65, legendary: 1.35 },
    notes: ['每次出現 6 條潛能供挑選 3 條；各欄位等級套用規則如右。'],
    specialLineRuleSummary: '第 1／4 個：相同 100.00%／低階 0.00%；第 2／5 個：相同 20.00%／低階 80.00%；第 3／6 個：相同 15.00%／低階 85.00%。',
  },
  {
    id: 'equality',
    name: '新對等方塊',
    category: 'main',
    sourceUrl: CUBE_SOURCE_URLS.main,
    updatedAt: '2026/04/08',
    fromSpecial: { special: 3.0, rare: 97.0 },
    fromRare: { rare: 97.0, epic: 3.0 },
    fromEpic: { epic: 98.65, legendary: 1.35 },
    notes: ['第一、二、三排皆固定 100.00% 套用相同等級。'],
    lineRules: [
      { tier: '特殊', line2Same: '100.00%', line2Lower: '0.00%', line3Same: '100.00%', line3Lower: '0.00%' },
      { tier: '稀有', line2Same: '100.00%', line2Lower: '0.00%', line3Same: '100.00%', line3Lower: '0.00%' },
      { tier: '罕見', line2Same: '100.00%', line2Lower: '0.00%', line3Same: '100.00%', line3Lower: '0.00%' },
      { tier: '傳說', line2Same: '100.00%', line2Lower: '0.00%', line3Same: '100.00%', line3Lower: '0.00%' },
    ],
  },
  {
    id: 'uni',
    name: '結合方塊',
    category: 'main',
    sourceUrl: CUBE_SOURCE_URLS.main,
    updatedAt: '2026/04/08',
    fromSpecial: { special: 100.0, rare: 0.0 },
    fromRare: { rare: 100.0, epic: 0.0 },
    fromEpic: { epic: 100.0, legendary: 0.0 },
    notes: ['不會跳框；第 1／2／3 個欄位皆為相同等級 15.00%／低階等級 85.00%，潛能設定機率各 33.33%。'],
  },
  {
    id: 'precious-bonus',
    name: '珍貴附加方塊',
    category: 'bonus',
    sourceUrl: CUBE_SOURCE_URLS.bonus,
    updatedAt: '2026/09/30',
    fromSpecial: { special: 95.24, rare: 4.76 },
    fromRare: { rare: 98.04, epic: 1.96 },
    fromEpic: { epic: 99.5, legendary: 0.5 },
    notes: ['第一排 100.00% 維持同一等級。'],
    lineRules: [
      { tier: '特殊', line2Same: '1.96%', line2Lower: '98.04%', line3Same: '1.96%', line3Lower: '98.04%' },
      { tier: '稀有', line2Same: '4.76%', line2Lower: '95.24%', line3Same: '4.76%', line3Lower: '95.24%' },
      { tier: '罕見', line2Same: '1.96%', line2Lower: '98.04%', line3Same: '1.96%', line3Lower: '98.04%' },
      { tier: '傳說', line2Same: '0.50%', line2Lower: '99.50%', line3Same: '0.50%', line3Lower: '99.50%' },
    ],
  },
  {
    id: 'recovery-bonus',
    name: '恢復附加方塊',
    category: 'bonus',
    sourceUrl: CUBE_SOURCE_URLS.bonus,
    updatedAt: '2026/09/30',
    fromSpecial: { special: 95.24, rare: 4.76 },
    fromRare: { rare: 98.04, epic: 1.96 },
    fromEpic: { epic: 99.5, legendary: 0.5 },
    notes: ['第一排 100.00% 維持同一等級；可選擇是否套用新潛能。'],
    lineRules: [
      { tier: '特殊', line2Same: '1.96%', line2Lower: '98.04%', line3Same: '1.96%', line3Lower: '98.04%' },
      { tier: '稀有', line2Same: '4.76%', line2Lower: '95.24%', line3Same: '4.76%', line3Lower: '95.24%' },
      { tier: '罕見', line2Same: '1.96%', line2Lower: '98.04%', line3Same: '1.96%', line3Lower: '98.04%' },
      { tier: '傳說', line2Same: '0.50%', line2Lower: '99.50%', line3Same: '0.50%', line3Lower: '99.50%' },
    ],
  },
  {
    id: 'shiny-bonus',
    name: '閃亮附加方塊',
    category: 'bonus',
    sourceUrl: CUBE_SOURCE_URLS.bonus,
    updatedAt: '2026/09/30',
    fromSpecial: { special: 95.3, rare: 4.7 },
    fromRare: { rare: 98.2, epic: 1.8 },
    fromEpic: { epic: 99.7, legendary: 0.3 },
    incrementPerUse: {
      specialToRare: 0.05,
      rareToEpic: 0.01,
      epicToLegendary: 0.005,
    },
    notes: [
      '官方已公布每次使用跳框機率增加：特殊→稀有 +0.05%、稀有→罕見 +0.01%、罕見→傳說 +0.005%。',
      '官方機率頁未公布保底顆數上限，本工具僅依已公告之基礎機率與每次遞增試算，不套用未核實保底顆數。',
    ],
    lineRules: [
      { tier: '特殊', line2Same: '1.96%', line2Lower: '98.04%', line3Same: '1.96%', line3Lower: '98.04%' },
      { tier: '稀有', line2Same: '4.76%', line2Lower: '95.24%', line3Same: '4.76%', line3Lower: '95.24%' },
      { tier: '罕見', line2Same: '1.96%', line2Lower: '98.04%', line3Same: '1.96%', line3Lower: '98.04%' },
      { tier: '傳說', line2Same: '0.50%', line2Lower: '99.50%', line3Same: '0.50%', line3Lower: '99.50%' },
    ],
  },
  {
    id: 'uni-bonus',
    name: '結合附加方塊',
    category: 'bonus',
    sourceUrl: CUBE_SOURCE_URLS.bonus,
    updatedAt: '2026/09/30',
    fromSpecial: { special: 100.0, rare: 0.0 },
    fromRare: { rare: 100.0, epic: 0.0 },
    fromEpic: { epic: 100.0, legendary: 0.0 },
    notes: ['不會跳框；第一／二／三排皆為同一等級 0.50%／下位等級 99.50%，潛能設定機率各 33.33%。'],
  },
  {
    id: 'artisan',
    name: '工匠方塊',
    category: 'craft',
    sourceUrl: CUBE_SOURCE_URLS.craft,
    updatedAt: '2025/10/01',
    fromSpecial: { special: 95.24, rare: 4.76, epic: 0, legendary: 0 },
    fromRare: { rare: 98.81, epic: 1.19, legendary: 0 },
    fromEpic: { epic: 100.0, legendary: 0 },
    notes: ['最高可達罕見等級，無法跳至傳說等級。'],
    lineRules: [
      { tier: '特殊', line2Same: '16.67%', line2Lower: '83.33%', line3Same: '16.67%', line3Lower: '83.33%' },
      { tier: '稀有', line2Same: '4.76%', line2Lower: '95.24%', line3Same: '4.76%', line3Lower: '95.24%' },
      { tier: '罕見', line2Same: '1.19%', line2Lower: '98.81%', line3Same: '1.19%', line3Lower: '98.81%' },
      { tier: '傳說', line2Same: '-', line2Lower: '-', line3Same: '-', line3Lower: '-' },
    ],
  },
  {
    id: 'meister',
    name: '名匠方塊',
    category: 'craft',
    sourceUrl: CUBE_SOURCE_URLS.craft,
    updatedAt: '2025/10/01',
    fromSpecial: { special: 92.0, rare: 8.0, epic: 0, legendary: 0 },
    fromRare: { rare: 98.3, epic: 1.7, legendary: 0 },
    fromEpic: { epic: 99.8, legendary: 0.2 },
    notes: ['原表「特殊等級」第二／三排原文標為同一等級 16.67%／下位等級 93.33%（原表如此，請以官方頁面為準）。'],
    lineRules: [
      { tier: '特殊', line2Same: '16.67%', line2Lower: '93.33%', line3Same: '16.67%', line3Lower: '93.33%' },
      { tier: '稀有', line2Same: '8.00%', line2Lower: '92.00%', line3Same: '8.00%', line3Lower: '92.00%' },
      { tier: '罕見', line2Same: '1.70%', line2Lower: '98.30%', line3Same: '1.70%', line3Lower: '98.30%' },
      { tier: '傳說', line2Same: '0.20%', line2Lower: '99.80%', line3Same: '0.20%', line3Lower: '99.80%' },
    ],
  },
];

// 萌獸方塊（eventAdId=8420）：官方頁僅公開詞條機率，未列跳框機率。此處僅摘要代表輸出詞條。
export const FAMILIAR_SAMPLE_ROWS: readonly FamiliarSampleRow[] = [
  { tier: '普通', stat: '物理／魔法攻擊力', normalValue: '3', specialValue: '-', rate: '6.25%' },
  { tier: '普通', stat: '爆擊機率%', normalValue: '2', specialValue: '-', rate: '6.25%' },
  { tier: '普通', stat: '最終傷害%', normalValue: '2', specialValue: '-', rate: '6.25%' },
  { tier: '特殊', stat: '物理／魔法攻擊力%', normalValue: '2', specialValue: '-', rate: '2.44%' },
  { tier: '特殊', stat: '無視怪物防禦率%', normalValue: '5', specialValue: '-', rate: '1.83%' },
  { tier: '稀有', stat: '物理／魔法攻擊力%', normalValue: '4', specialValue: '5', rate: '3.39%' },
  { tier: '稀有', stat: '無視怪物防禦率%', normalValue: '7', specialValue: '10', rate: '2.54%' },
  { tier: '稀有', stat: '爆擊機率%', normalValue: '8', specialValue: '10', rate: '2.54%' },
  { tier: '罕見', stat: '物理／魔法攻擊力%', normalValue: '5', specialValue: '8', rate: '3.27%' },
  { tier: '罕見', stat: '無視怪物防禦率%', normalValue: '10', specialValue: '20', rate: '2.61%' },
  { tier: '罕見', stat: '爆擊機率%', normalValue: '10', specialValue: '12', rate: '3.27%' },
  { tier: '傳說', stat: '物理／魔法攻擊力%', normalValue: '14', specialValue: '20', rate: '4.17%' },
  { tier: '傳說', stat: '無視怪物防禦率%', normalValue: '45', specialValue: '50', rate: '2.78%' },
  { tier: '傳說', stat: '爆擊機率%', normalValue: '20', specialValue: '25', rate: '3.61%' },
];

export const UNPUBLISHED_CUBE_EXCLUSIONS: readonly string[] = [
  '可疑的方塊、可疑的附加方塊（上述官方機率頁未列出）',
  '楓方塊（官方未公布跳框／詞條機率，社群數據屬實測）',
  '閃亮附加方塊保底顆數（官方機率頁僅列基礎機率與每次遞增，未公告保底次數）',
  '暗影／黑色方塊（台服現行官方方塊表未列此名稱，不拿韓服或 GMS 替代）',
  '絕對附加方塊之跳框率（官方表標示為「-」）',
];
