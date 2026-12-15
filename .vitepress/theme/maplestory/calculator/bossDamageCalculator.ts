export const BOSS_DATA_META = {
  version: 'V284',
  releaseName: 'OVERDRIVE',
  updatedAt: '2026/12/10',
} as const;

export type BossDifficulty = '簡單' | '一般' | '普通' | '困難' | '混沌' | '極限';

export interface BossHealthRow {
  name: string;
  difficulty: BossDifficulty;
  hpTrillion: number;
  timeLimitMinutes: number;
  formula: string;
  previousHpTrillion?: number;
}

export interface StoredBossMeasurement {
  bossName: string;
  difficulty: BossDifficulty;
  measuredHpTrillion?: number;
  // Written only by a new measurement. savedAt is an autosave timestamp, not provenance.
  measurementVersion?: string;
}

export interface BossDamageResult {
  elapsedSeconds: number;
  dpsTrillion: number;
  dpmTrillion: number;
  projectedDamageTrillion: number;
}

export interface EligibleBoss extends BossHealthRow {
  timeLimitSeconds: number;
  estimatedSeconds: number;
  marginPercent: number;
  capacityTrillion: number;
  combat: BossCombatMultiplier;
  adjustmentRatio: number;
}

export type BossForceType = 'arc' | 'aut' | null;

export interface BossPlayerContext { level: number; arc: number; aut: number }

export interface BossCombatRequirement {
  bossLevel: number;
  forceType: BossForceType;
  forceRequired: number | null;
}

export interface BossCombatMultiplier extends BossCombatRequirement {
  levelMultiplier: number;
  forceMultiplier: number;
  combinedMultiplier: number;
  requirementKnown: boolean;
  forceRequirementKnown: boolean;
}

export interface BossDamageAiSnapshot {
  measuredBoss: {
    name: string;
    difficulty: BossDifficulty;
    hpTrillion: number;
    totalSeconds: number;
    remainingSeconds: number;
    elapsedSeconds: number;
  };
  personal: {
    damageTrillion: number;
    dpsTrillion: number;
    dpmTrillion: number;
    neutralDpsTrillion: number;
  };
  team: {
    memberCount: number;
    damageTrillion: number;
    dpsTrillion: number;
  } | null;
  apiCombat: BossPlayerContext;
  sourceCombat: BossCombatMultiplier;
  soloEligible: Array<{
    name: string;
    difficulty: BossDifficulty;
    estimatedSeconds: number;
    timeLimitSeconds: number;
    marginPercent: number;
    adjustmentRatio: number;
    combat: BossCombatMultiplier;
  }>;
  soloHighestByBoss: Record<string, {
    difficulty: BossDifficulty;
    estimatedSeconds: number;
    timeLimitSeconds: number;
    marginPercent: number;
    adjustmentRatio: number;
    combat: BossCombatMultiplier;
  }>;
  recordedAt: number | null;
}

const requirementKey = (name: string, difficulty: BossDifficulty) => `${name}|${difficulty}`;

// 多階段 BOSS 採用該難度最高的地圖需求，避免低估實戰所需輸出。
const BOSS_COMBAT_REQUIREMENTS: Record<string, BossCombatRequirement> = {
  [requirementKey('史烏', '普通')]: { bossLevel: 210, forceType: null, forceRequired: null },
  [requirementKey('史烏', '困難')]: { bossLevel: 210, forceType: null, forceRequired: null },
  [requirementKey('史烏', '極限')]: { bossLevel: 285, forceType: null, forceRequired: null },
  [requirementKey('戴米安', '普通')]: { bossLevel: 210, forceType: null, forceRequired: null },
  [requirementKey('戴米安', '困難')]: { bossLevel: 210, forceType: null, forceRequired: null },
  [requirementKey('守護天使綠水靈', '普通')]: { bossLevel: 220, forceType: null, forceRequired: null },
  [requirementKey('守護天使綠水靈', '混沌')]: { bossLevel: 250, forceType: null, forceRequired: null },
  [requirementKey('露希妲', '簡單')]: { bossLevel: 230, forceType: 'arc', forceRequired: 360 },
  [requirementKey('露希妲', '普通')]: { bossLevel: 230, forceType: 'arc', forceRequired: 360 },
  [requirementKey('露希妲', '困難')]: { bossLevel: 230, forceType: 'arc', forceRequired: 360 },
  [requirementKey('威爾', '簡單')]: { bossLevel: 235, forceType: 'arc', forceRequired: 560 },
  [requirementKey('威爾', '普通')]: { bossLevel: 250, forceType: 'arc', forceRequired: 760 },
  [requirementKey('威爾', '困難')]: { bossLevel: 250, forceType: 'arc', forceRequired: 760 },
  [requirementKey('戴斯克', '普通')]: { bossLevel: 255, forceType: 'arc', forceRequired: 730 },
  [requirementKey('戴斯克', '混沌')]: { bossLevel: 255, forceType: 'arc', forceRequired: 730 },
  [requirementKey('頓凱爾', '普通')]: { bossLevel: 265, forceType: 'arc', forceRequired: 850 },
  [requirementKey('頓凱爾', '困難')]: { bossLevel: 265, forceType: 'arc', forceRequired: 850 },
  [requirementKey('真希拉', '普通')]: { bossLevel: 250, forceType: 'arc', forceRequired: 820 },
  [requirementKey('真希拉', '困難')]: { bossLevel: 250, forceType: 'arc', forceRequired: 900 },
  [requirementKey('黑魔法師', '困難')]: { bossLevel: 275, forceType: 'arc', forceRequired: 1320 },
  [requirementKey('黑魔法師', '極限')]: { bossLevel: 280, forceType: 'arc', forceRequired: 1320 },
  [requirementKey('受選的賽蓮', '普通')]: { bossLevel: 270, forceType: 'aut', forceRequired: 200 },
  [requirementKey('受選的賽蓮', '困難')]: { bossLevel: 275, forceType: 'aut', forceRequired: 200 },
  [requirementKey('受選的賽蓮', '極限')]: { bossLevel: 280, forceType: 'aut', forceRequired: 200 },
  [requirementKey('監視者卡洛斯', '簡單')]: { bossLevel: 270, forceType: 'aut', forceRequired: 200 },
  [requirementKey('監視者卡洛斯', '普通')]: { bossLevel: 280, forceType: 'aut', forceRequired: 300 },
  [requirementKey('監視者卡洛斯', '混沌')]: { bossLevel: 285, forceType: 'aut', forceRequired: 330 },
  [requirementKey('監視者卡洛斯', '極限')]: { bossLevel: 285, forceType: 'aut', forceRequired: 440 },
  [requirementKey('最初的敵對者', '簡單')]: { bossLevel: 270, forceType: 'aut', forceRequired: 220 },
  [requirementKey('最初的敵對者', '普通')]: { bossLevel: 280, forceType: 'aut', forceRequired: 320 },
  [requirementKey('最初的敵對者', '困難')]: { bossLevel: 285, forceType: 'aut', forceRequired: 340 },
  [requirementKey('最初的敵對者', '極限')]: { bossLevel: 290, forceType: 'aut', forceRequired: 460 },
  [requirementKey('咖凌', '簡單')]: { bossLevel: 275, forceType: 'aut', forceRequired: 230 },
  [requirementKey('咖凌', '普通')]: { bossLevel: 285, forceType: 'aut', forceRequired: 330 },
  [requirementKey('咖凌', '困難')]: { bossLevel: 285, forceType: 'aut', forceRequired: 350 },
  [requirementKey('咖凌', '極限')]: { bossLevel: 285, forceType: 'aut', forceRequired: 480 },
  [requirementKey('燦爛的凶星', '普通')]: { bossLevel: 270, forceType: 'aut', forceRequired: 400 },
  [requirementKey('燦爛的凶星', '困難')]: { bossLevel: 280, forceType: 'aut', forceRequired: 550 },
  [requirementKey('林波', '普通')]: { bossLevel: 285, forceType: 'aut', forceRequired: 500 },
  [requirementKey('林波', '困難')]: { bossLevel: 285, forceType: 'aut', forceRequired: 500 },
  [requirementKey('巴德利斯', '普通')]: { bossLevel: 290, forceType: 'aut', forceRequired: 700 },
  [requirementKey('巴德利斯', '困難')]: { bossLevel: 290, forceType: 'aut', forceRequired: 700 },
  [requirementKey('尤比太', '普通')]: { bossLevel: 295, forceType: 'aut', forceRequired: 810 },
  [requirementKey('尤比太', '困難')]: { bossLevel: 295, forceType: 'aut', forceRequired: 810 },
  [requirementKey('瑪麗西亞', '普通')]: { bossLevel: 250, forceType: null, forceRequired: null },
  [requirementKey('瑪麗西亞', '極限')]: { bossLevel: 250, forceType: null, forceRequired: null },
  [requirementKey('貝蘿娜', '簡單')]: { bossLevel: 280, forceType: 'aut', forceRequired: 400 },
  [requirementKey('貝蘿娜', '普通')]: { bossLevel: 280, forceType: 'aut', forceRequired: 450 },
  [requirementKey('貝蘿娜', '困難')]: { bossLevel: 280, forceType: 'aut', forceRequired: 550 },
  [requirementKey('梅琳', '普通')]: { bossLevel: 270, forceType: null, forceRequired: null },
  [requirementKey('梅琳', '困難')]: { bossLevel: 280, forceType: null, forceRequired: null },
  [requirementKey('凱伊', '普通')]: { bossLevel: 235, forceType: null, forceRequired: null },
  [requirementKey('凱伊', '困難')]: { bossLevel: 280, forceType: null, forceRequired: null },
  [requirementKey('西格諾斯', '簡單')]: { bossLevel: 140, forceType: null, forceRequired: null },
  [requirementKey('濃姬', '普通')]: { bossLevel: 180, forceType: null, forceRequired: null },
  [requirementKey('森蘭丸', '普通')]: { bossLevel: 129, forceType: null, forceRequired: null },
  [requirementKey('森蘭丸', '混沌')]: { bossLevel: 195, forceType: null, forceRequired: null },
  [requirementKey('拉圖斯', '簡單')]: { bossLevel: 125, forceType: null, forceRequired: null },
  [requirementKey('拉圖斯', '普通')]: { bossLevel: 155, forceType: null, forceRequired: null },
  [requirementKey('拉圖斯', '混沌')]: { bossLevel: 190, forceType: null, forceRequired: null },
  [requirementKey('卡翁', '普通')]: { bossLevel: 180, forceType: null, forceRequired: null },
  [requirementKey('西格諾斯', '普通')]: { bossLevel: 190, forceType: null, forceRequired: null },
  [requirementKey('粉豆', '普通')]: { bossLevel: 180, forceType: null, forceRequired: null },
  [requirementKey('粉豆', '混沌')]: { bossLevel: 190, forceType: null, forceRequired: null },
  [requirementKey('梅格耐斯', '簡單')]: { bossLevel: 110, forceType: null, forceRequired: null },
  [requirementKey('梅格耐斯', '普通')]: { bossLevel: 130, forceType: null, forceRequired: null },
  [requirementKey('梅格耐斯', '困難')]: { bossLevel: 190, forceType: null, forceRequired: null },
  [requirementKey('阿卡伊農', '簡單')]: { bossLevel: 130, forceType: null, forceRequired: null },
  [requirementKey('阿卡伊農', '普通')]: { bossLevel: 170, forceType: null, forceRequired: null },
  [requirementKey('凡雷恩', '簡單')]: { bossLevel: 120, forceType: null, forceRequired: null },
  [requirementKey('凡雷恩', '普通')]: { bossLevel: 120, forceType: null, forceRequired: null },
  [requirementKey('凡雷恩', '困難')]: { bossLevel: 120, forceType: null, forceRequired: null },
  [requirementKey('貝倫', '普通')]: { bossLevel: 130, forceType: null, forceRequired: null },
  [requirementKey('貝倫', '混沌')]: { bossLevel: 190, forceType: null, forceRequired: null },
  [requirementKey('血腥皇后', '普通')]: { bossLevel: 120, forceType: null, forceRequired: null },
  [requirementKey('血腥皇后', '混沌')]: { bossLevel: 190, forceType: null, forceRequired: null },
  [requirementKey('斑斑', '普通')]: { bossLevel: 120, forceType: null, forceRequired: null },
  [requirementKey('斑斑', '混沌')]: { bossLevel: 190, forceType: null, forceRequired: null },
  [requirementKey('比艾樂', '普通')]: { bossLevel: 120, forceType: null, forceRequired: null },
  [requirementKey('比艾樂', '混沌')]: { bossLevel: 190, forceType: null, forceRequired: null },
  [requirementKey('希拉', '普通')]: { bossLevel: 110, forceType: null, forceRequired: null },
  [requirementKey('希拉', '困難')]: { bossLevel: 190, forceType: null, forceRequired: null },
  [requirementKey('暗黑龍王', '簡單')]: { bossLevel: 130, forceType: null, forceRequired: null },
  [requirementKey('暗黑龍王', '普通')]: { bossLevel: 160, forceType: null, forceRequired: null },
  [requirementKey('暗黑龍王', '混沌')]: { bossLevel: 160, forceType: null, forceRequired: null },
  [requirementKey('殘暴炎魔', '簡單')]: { bossLevel: 50, forceType: null, forceRequired: null },
  [requirementKey('殘暴炎魔', '一般')]: { bossLevel: 110, forceType: null, forceRequired: null },
  [requirementKey('殘暴炎魔', '混沌')]: { bossLevel: 180, forceType: null, forceRequired: null },
};

const apiNumber = (value: unknown): number => {
  const parsed = Number(String(value ?? '').replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};

export function createBossPlayerContext(data: any): BossPlayerContext {
  const finalStats = Array.isArray(data?.stat?.final_stat) ? data.stat.final_stat : [];
  const symbols = Array.isArray(data?.symbolEquipment?.symbol) ? data.symbolEquipment.symbol : [];
  const finalValue = (names: string[]) => apiNumber(finalStats.find((stat: any) => names.includes(stat?.stat_name))?.stat_value);
  const symbolValue = (patterns: RegExp[]) => symbols.reduce((sum: number, symbol: any) => (
    patterns.some((pattern) => pattern.test(String(symbol?.symbol_name || ''))) ? sum + apiNumber(symbol?.symbol_force) : sum
  ), 0);
  return {
    level: Math.max(0, Math.floor(apiNumber(data?.basic?.character_level))),
    arc: finalValue(['神祕力量', '神秘力量', 'Arcane Power']) || symbolValue([/神秘/, /祕法/i, /Arcane/i]),
    aut: finalValue(['真實之力', '真實力量', 'Authentic Force']) || symbolValue([/真實/, /異常/i, /Authentic/i]),
  };
}

export function estimateTeammateDamage(
  personalDamageTrillion: number,
  selfCombatPower: number,
  teammateCombatPower: number,
  selfCombatMultiplier = 1,
  teammateCombatMultiplier = 1,
): number {
  if (personalDamageTrillion <= 0 || selfCombatPower <= 0 || teammateCombatPower <= 0) return 0;
  const safeSelfMultiplier = selfCombatMultiplier > 0 ? selfCombatMultiplier : 1;
  const safeTeammateMultiplier = teammateCombatMultiplier > 0 ? teammateCombatMultiplier : 1;
  return personalDamageTrillion
    * (teammateCombatPower / selfCombatPower)
    * (safeTeammateMultiplier / safeSelfMultiplier);
}

export function getLevelDamageMultiplier(playerLevel: number, bossLevel: number): number {
  const difference = Math.floor(playerLevel) - Math.floor(bossLevel);
  if (difference >= 5) return 1.2;
  if (difference >= 0) return 1.1 + difference * 0.02;
  if (difference >= -4) return 1.1 + difference * 0.05;
  if (difference <= -40) return 0;
  return 1 + difference * 0.025;
}

export function getArcDamageMultiplier(playerArc: number, requiredArc: number): number {
  const ratio = requiredArc > 0 ? playerArc / requiredArc : 1;
  if (ratio >= 1.5) return 1.5;
  if (ratio >= 1.3) return 1.3;
  if (ratio >= 1.1) return 1.1;
  if (ratio >= 1) return 1;
  if (ratio >= 0.7) return 0.8;
  if (ratio >= 0.5) return 0.7;
  if (ratio >= 0.3) return 0.6;
  if (ratio >= 0.1) return 0.3;
  return 0.1;
}

export function getAutDamageMultiplier(playerAut: number, requiredAut: number): number {
  const difference = playerAut - requiredAut;
  return difference >= 0 ? Math.min(1.25, 1 + difference / 200) : Math.max(0.05, 1 + difference / 100);
}

export function getBossCombatMultiplier(row: BossHealthRow, player: BossPlayerContext): BossCombatMultiplier {
  const requirement = BOSS_COMBAT_REQUIREMENTS[requirementKey(row.name, row.difficulty)];
  if (!requirement) {
    // 目前清單最高 BOSS 為 Lv.295；角色達 Lv.300 時可確定所有未列力量需求的 BOSS 均吃滿 120% 等級增傷。
    const levelMultiplier = player.level >= 300 ? 1.2 : 1;
    return { bossLevel: 0, forceType: null, forceRequired: null, levelMultiplier, forceMultiplier: 1, combinedMultiplier: levelMultiplier, requirementKnown: false, forceRequirementKnown: true };
  }
  const levelMultiplier = getLevelDamageMultiplier(player.level, requirement.bossLevel);
  const hasNoForceRequirement = requirement.forceType === null;
  const forceRequirementKnown = hasNoForceRequirement || requirement.forceRequired !== null;
  const forceMultiplier = hasNoForceRequirement || !forceRequirementKnown ? 1 : requirement.forceType === 'arc'
    ? getArcDamageMultiplier(player.arc, requirement.forceRequired!)
    : getAutDamageMultiplier(player.aut, requirement.forceRequired!);
  return { ...requirement, levelMultiplier, forceMultiplier, combinedMultiplier: levelMultiplier * forceMultiplier, requirementKnown: true, forceRequirementKnown };
}

// 台版 V284 OVERDRIVE。血量參考台版 V284 血量表、MapleKit 與 Maple Tool 的各階段資料，單位為兆。
// 攻略時限依台版公告及 BOSS 資料。梅琳為挑戰者 S4 賽季 BOSS，時限 20 分鐘。
export const BOSS_HEALTH_DATA: BossHealthRow[] = [
  { name: '巴德利斯', difficulty: '困難', hpTrillion: 12629.7, timeLimitMinutes: 20, formula: '3620.5兆+3856.4兆+5152.8兆', previousHpTrillion: 20271 },
  { name: '巴德利斯', difficulty: '普通', hpTrillion: 5621.8, timeLimitMinutes: 20, formula: '1612.9兆+1716兆+2292.9兆', previousHpTrillion: 9364 },
  { name: '林波', difficulty: '困難', hpTrillion: 8391.5, timeLimitMinutes: 20, formula: '2547.4兆×2+3296.7兆', previousHpTrillion: 12553 },
  { name: '林波', difficulty: '普通', hpTrillion: 4368.3, timeLimitMinutes: 20, formula: '1310.5兆+1310.4兆+1747.4兆', previousHpTrillion: 6480 },
  { name: '燦爛的凶星', difficulty: '困難', hpTrillion: 10023.2, timeLimitMinutes: 20, formula: '2004.64兆+4009.28兆×2', previousHpTrillion: 14740 },
  { name: '燦爛的凶星', difficulty: '普通', hpTrillion: 2235.84, timeLimitMinutes: 20, formula: '447.168兆+894.336兆×2', previousHpTrillion: 3288 },
  { name: '咖凌', difficulty: '極限', hpTrillion: 28723.86, timeLimitMinutes: 20, formula: '3672.18兆×3+4228.65兆+3171.51兆×3+3964.14兆', previousHpTrillion: 54571 },
  { name: '咖凌', difficulty: '困難', hpTrillion: 6873.3, timeLimitMinutes: 20, formula: '621.7兆×3+957.3兆+957.3兆×3+1179兆', previousHpTrillion: 12091 },
  { name: '咖凌', difficulty: '普通', hpTrillion: 2254.1, timeLimitMinutes: 20, formula: '270.5兆×3+317.3兆+270.7兆×3+313.2兆', previousHpTrillion: 3926 },
  { name: '咖凌', difficulty: '簡單', hpTrillion: 531.085, timeLimitMinutes: 20, formula: '65.495兆×3+71.19兆+63.22兆×3+73.75兆', previousHpTrillion: 921 },
  { name: '尤比太', difficulty: '困難', hpTrillion: 32000, timeLimitMinutes: 20, formula: '1.0688京×2+1.0624京', previousHpTrillion: 49400 },
  { name: '尤比太', difficulty: '普通', hpTrillion: 6980.81, timeLimitMinutes: 20, formula: '2331.59兆×2+2317.63兆', previousHpTrillion: 10266 },
  { name: '貝蘿娜', difficulty: '困難', hpTrillion: 13716, timeLimitMinutes: 20, formula: '2782兆+2782兆+4076兆+4076兆' },
  { name: '貝蘿娜', difficulty: '普通', hpTrillion: 4122, timeLimitMinutes: 20, formula: '826兆+826兆+1235兆+1235兆' },
  { name: '貝蘿娜', difficulty: '簡單', hpTrillion: 779, timeLimitMinutes: 20, formula: '158兆+158兆+231.5兆+231.5兆' },
  { name: '梅琳', difficulty: '困難', hpTrillion: 580, timeLimitMinutes: 20, formula: '290兆+290兆' },
  { name: '梅琳', difficulty: '普通', hpTrillion: 117.85, timeLimitMinutes: 20, formula: '58.925兆+58.925兆' },
  { name: '凱伊', difficulty: '普通', hpTrillion: 12.6, timeLimitMinutes: 20, formula: '6.3兆×2', previousHpTrillion: 126 },
  { name: '最初的敵對者', difficulty: '極限', hpTrillion: 22753.2, timeLimitMinutes: 20, formula: '6834兆×2+9085.2兆', previousHpTrillion: 25580 },
  { name: '最初的敵對者', difficulty: '困難', hpTrillion: 7177.9, timeLimitMinutes: 20, formula: '2156兆×2+2865.9兆', previousHpTrillion: 10450 },
  { name: '最初的敵對者', difficulty: '普通', hpTrillion: 1115.2, timeLimitMinutes: 20, formula: '335兆×2+445.2兆', previousHpTrillion: 1650 },
  { name: '最初的敵對者', difficulty: '簡單', hpTrillion: 386.5, timeLimitMinutes: 20, formula: '116兆×2+154.5兆', previousHpTrillion: 570 },
  { name: '監視者卡洛斯', difficulty: '極限', hpTrillion: 14407.9, timeLimitMinutes: 20, formula: '3987.9兆+1京420兆', previousHpTrillion: 21570 },
  { name: '監視者卡洛斯', difficulty: '混沌', hpTrillion: 3420, timeLimitMinutes: 20, formula: '708兆+2712兆', previousHpTrillion: 5120 },
  { name: '監視者卡洛斯', difficulty: '普通', hpTrillion: 704.8, timeLimitMinutes: 20, formula: '224.4兆+480.4兆', previousHpTrillion: 1056 },
  { name: '監視者卡洛斯', difficulty: '簡單', hpTrillion: 238.3, timeLimitMinutes: 20, formula: '63.1兆+175.2兆', previousHpTrillion: 357 },
  { name: '受選的賽蓮', difficulty: '極限', hpTrillion: 4399.9, timeLimitMinutes: 20, formula: '896.3兆+3503.6兆', previousHpTrillion: 6480 },
  { name: '受選的賽蓮', difficulty: '困難', hpTrillion: 328, timeLimitMinutes: 20, formula: '85.6兆+242.4兆', previousHpTrillion: 483 },
  { name: '受選的賽蓮', difficulty: '普通', hpTrillion: 141.2, timeLimitMinutes: 20, formula: '35.6兆+105.6兆', previousHpTrillion: 208 },
  { name: '黑魔法師', difficulty: '極限', hpTrillion: 3257.0437, timeLimitMinutes: 20, formula: '798.86兆+806.3037兆+869.945兆+781.935兆', previousHpTrillion: 4811 },
  { name: '黑魔法師', difficulty: '困難', hpTrillion: 165.8475, timeLimitMinutes: 20, formula: '22.113兆+40.5405兆+55.2825兆+47.9115兆', previousHpTrillion: 472.5 },
  { name: '頓凱爾', difficulty: '困難', hpTrillion: 108.2, timeLimitMinutes: 20, formula: '108.2兆', previousHpTrillion: 157.5 },
  { name: '頓凱爾', difficulty: '普通', hpTrillion: 17.8, timeLimitMinutes: 20, formula: '17.8兆', previousHpTrillion: 26 },
  { name: '瑪麗西亞', difficulty: '極限', hpTrillion: 108888, timeLimitMinutes: 20, formula: '9586兆+4108兆+1京4258兆+7京2360兆+8576兆' },
  { name: '瑪麗西亞', difficulty: '普通', hpTrillion: 119.26, timeLimitMinutes: 20, formula: '32.83兆+14.07兆+37.52兆+16.08兆+18.76兆', previousHpTrillion: 178 },
  { name: '真希拉', difficulty: '困難', hpTrillion: 122.451, timeLimitMinutes: 20, formula: '122.451兆', previousHpTrillion: 176 },
  { name: '真希拉', difficulty: '普通', hpTrillion: 61.2255, timeLimitMinutes: 20, formula: '61.2255兆', previousHpTrillion: 88 },
  { name: '戴斯克', difficulty: '混沌', hpTrillion: 86, timeLimitMinutes: 20, formula: '86兆', previousHpTrillion: 127.5 },
  { name: '戴斯克', difficulty: '普通', hpTrillion: 17.197, timeLimitMinutes: 20, formula: '17.197兆', previousHpTrillion: 25.5 },
  { name: '威爾', difficulty: '困難', hpTrillion: 84.546, timeLimitMinutes: 20, formula: '28.182兆+21.1365兆+35.2275兆', previousHpTrillion: 126 },
  { name: '威爾', difficulty: '普通', hpTrillion: 16.9092, timeLimitMinutes: 20, formula: '5.6364兆+4.2273兆+7.0455兆', previousHpTrillion: 25.2 },
  { name: '威爾', difficulty: '簡單', hpTrillion: 11.2728, timeLimitMinutes: 20, formula: '3.7576兆+2.8182兆+4.697兆', previousHpTrillion: 16.8 },
  { name: '露希妲', difficulty: '困難', hpTrillion: 87.732, timeLimitMinutes: 20, formula: '36.322兆+38.61兆+12.8兆', previousHpTrillion: 117.6079 },
  { name: '露希妲', difficulty: '普通', hpTrillion: 16.44, timeLimitMinutes: 20, formula: '8.22兆+8.22兆', previousHpTrillion: 24 },
  { name: '露希妲', difficulty: '簡單', hpTrillion: 8.22, timeLimitMinutes: 20, formula: '4.11兆+4.11兆', previousHpTrillion: 12 },
  { name: '守護天使綠水靈', difficulty: '混沌', hpTrillion: 61.74, timeLimitMinutes: 20, formula: '61.74兆', previousHpTrillion: 115.5 },
  { name: '守護天使綠水靈', difficulty: '普通', hpTrillion: 3.43, timeLimitMinutes: 20, formula: '3.43兆', previousHpTrillion: 5 },
  { name: '戴米安', difficulty: '困難', hpTrillion: 24.66, timeLimitMinutes: 20, formula: '17.262兆+7.398兆', previousHpTrillion: 36 },
  { name: '戴米安', difficulty: '普通', hpTrillion: 0.822, timeLimitMinutes: 20, formula: '5754億+2466億', previousHpTrillion: 1.2 },
  { name: '史烏', difficulty: '極限', hpTrillion: 1227.2, timeLimitMinutes: 20, formula: '369.5兆×2+488.2兆', previousHpTrillion: 1810 },
  { name: '史烏', difficulty: '困難', hpTrillion: 22.8, timeLimitMinutes: 20, formula: '6.84兆+6.84兆+9.12兆', previousHpTrillion: 33.5 },
  { name: '史烏', difficulty: '普通', hpTrillion: 1.0737, timeLimitMinutes: 20, formula: '3214億×2+4309億', previousHpTrillion: 1.57 },
  { name: '西格諾斯', difficulty: '普通', hpTrillion: 0.063, timeLimitMinutes: 30, formula: '630億' },
  { name: '粉豆', difficulty: '混沌', hpTrillion: 0.0693, timeLimitMinutes: 30, formula: '693億' },
  { name: '粉豆', difficulty: '普通', hpTrillion: 0.0021, timeLimitMinutes: 30, formula: '21億' },
  { name: '濃姬', difficulty: '普通', hpTrillion: 0.351368, timeLimitMinutes: 20, formula: '3513.68億', previousHpTrillion: 0.5 },
  { name: '阿卡伊農', difficulty: '普通', hpTrillion: 0.0126, timeLimitMinutes: 30, formula: '126億' },
  { name: '阿卡伊農', difficulty: '簡單', hpTrillion: 0.0021, timeLimitMinutes: 30, formula: '21億' },
  { name: '暗黑龍王', difficulty: '混沌', hpTrillion: 0.0266, timeLimitMinutes: 30, formula: '33億+33億+200億=266億' },
  { name: '暗黑龍王', difficulty: '普通', hpTrillion: 0.00275, timeLimitMinutes: 30, formula: '3.3億+3.3億+20.9億=27.5億' },
  { name: '暗黑龍王', difficulty: '簡單', hpTrillion: 0.0010176, timeLimitMinutes: 30, formula: '1億+1億+8.176億=10.176億' },
  { name: '凡雷恩', difficulty: '困難', hpTrillion: 0.0105, timeLimitMinutes: 30, formula: '105億' },
  { name: '凡雷恩', difficulty: '普通', hpTrillion: 0.0063, timeLimitMinutes: 30, formula: '63億' },
  { name: '凡雷恩', difficulty: '簡單', hpTrillion: 0.0007, timeLimitMinutes: 30, formula: '7億' },
  { name: '貝倫', difficulty: '混沌', hpTrillion: 0.2, timeLimitMinutes: 20, formula: '2000億' },
  { name: '貝倫', difficulty: '普通', hpTrillion: 0.00055, timeLimitMinutes: 15, formula: '5.5億' },
  { name: '血腥皇后', difficulty: '混沌', hpTrillion: 0.14, timeLimitMinutes: 20, formula: '1400億' },
  { name: '血腥皇后', difficulty: '普通', hpTrillion: 0.000315, timeLimitMinutes: 15, formula: '3.15億' },
  { name: '斑斑', difficulty: '混沌', hpTrillion: 0.1, timeLimitMinutes: 10, formula: '1000億', previousHpTrillion: 0.1008 },
  { name: '斑斑', difficulty: '普通', hpTrillion: 0.000315, timeLimitMinutes: 8, formula: '3.15億' },
  { name: '比艾樂', difficulty: '混沌', hpTrillion: 0.08, timeLimitMinutes: 20, formula: '800億' },
  { name: '比艾樂', difficulty: '普通', hpTrillion: 0.000315, timeLimitMinutes: 15, formula: '3.15億' },
  { name: '拉圖斯', difficulty: '混沌', hpTrillion: 0.346248, timeLimitMinutes: 20, formula: '2596.86億+865.62億', previousHpTrillion: 0.504 },
  { name: '拉圖斯', difficulty: '普通', hpTrillion: 0.0166, timeLimitMinutes: 30, formula: '124.5億+41.5億' },
  { name: '拉圖斯', difficulty: '簡單', hpTrillion: 0.0004, timeLimitMinutes: 30, formula: '3億+1億=4億' },
  { name: '卡翁', difficulty: '普通', hpTrillion: 0.00168, timeLimitMinutes: 30, formula: '16.8億' },
  { name: '森蘭丸', difficulty: '混沌', hpTrillion: 0.084, timeLimitMinutes: 60, formula: '840億', previousHpTrillion: 0.0105 },
  { name: '森蘭丸', difficulty: '普通', hpTrillion: 0.001, timeLimitMinutes: 60, formula: '10億' },
  { name: '希拉', difficulty: '困難', hpTrillion: 0.0168, timeLimitMinutes: 30, formula: '168億' },
  { name: '希拉', difficulty: '普通', hpTrillion: 0.0005, timeLimitMinutes: 30, formula: '5億' },
  { name: '梅格耐斯', difficulty: '困難', hpTrillion: 0.08196, timeLimitMinutes: 20, formula: '819.6億', previousHpTrillion: 0.12 },
  { name: '梅格耐斯', difficulty: '普通', hpTrillion: 0.006, timeLimitMinutes: 30, formula: '60億' },
  { name: '梅格耐斯', difficulty: '簡單', hpTrillion: 0.0004, timeLimitMinutes: 30, formula: '4億' },
  { name: '殘暴炎魔', difficulty: '混沌', hpTrillion: 0.0567, timeLimitMinutes: 20, formula: '567億', previousHpTrillion: 0.0945 },
  { name: '殘暴炎魔', difficulty: '一般', hpTrillion: 0.000007, timeLimitMinutes: 30, formula: '700萬', previousHpTrillion: 0.0000077 },
  { name: '殘暴炎魔', difficulty: '簡單', hpTrillion: 0.0000022, timeLimitMinutes: 20, formula: '220萬', previousHpTrillion: 0.000002404 },
];

// 這些已移除的難度只用於回算舊存檔。
const RETIRED_BOSS_ROWS: BossHealthRow[] = [
  { name: '凱伊', difficulty: '困難', hpTrillion: 483, timeLimitMinutes: 30, formula: '241.5兆×2=483兆' },
  { name: '西格諾斯', difficulty: '簡單', hpTrillion: 0.0105, timeLimitMinutes: 30, formula: '105億' },
];

export const BOSS_NAMES = [
  '尤比太',
  ...[...new Set(BOSS_HEALTH_DATA.map((row) => row.name))].filter((name) => name !== '尤比太'),
];

export function bossDamageStorageRoot(characterName: string): string {
  return `holybear_boss_damage_v1_${characterName || 'shared'}`;
}

export function restoreBossMeasurement(saved: Partial<StoredBossMeasurement>) {
  const matches = (row: BossHealthRow) => row.name === saved.bossName && row.difficulty === saved.difficulty;
  const row = BOSS_HEALTH_DATA.find(matches) ?? RETIRED_BOSS_ROWS.find(matches);
  if (!row) return null;
  return {
    row,
    isCurrent: saved.measurementVersion === BOSS_DATA_META.version
      && BOSS_HEALTH_DATA.includes(row)
      && saved.measuredHpTrillion === row.hpTrillion,
    hpTrillion: typeof saved.measuredHpTrillion === 'number' && saved.measuredHpTrillion > 0
      ? saved.measuredHpTrillion
      : (row.previousHpTrillion ?? row.hpTrillion),
  };
}

export function calculateBossDamage(
  row: Pick<BossHealthRow, 'hpTrillion'>,
  totalSeconds: number,
  remainingSeconds: number,
): BossDamageResult | null {
  const elapsedSeconds = totalSeconds - remainingSeconds;
  if (!Number.isFinite(totalSeconds) || !Number.isFinite(remainingSeconds) || totalSeconds <= 0 || remainingSeconds < 0 || elapsedSeconds <= 0) return null;
  const dpsTrillion = row.hpTrillion / elapsedSeconds;
  return {
    elapsedSeconds,
    dpsTrillion,
    dpmTrillion: dpsTrillion * 60,
    projectedDamageTrillion: dpsTrillion * totalSeconds,
  };
}

export function getEligibleBosses(
  teamDamageTrillion: number,
  sourceTotalSeconds: number,
  sourceRow?: BossHealthRow,
  player?: BossPlayerContext,
): EligibleBoss[] {
  if (!Number.isFinite(teamDamageTrillion) || teamDamageTrillion <= 0 || !Number.isFinite(sourceTotalSeconds) || sourceTotalSeconds <= 0) return [];
  const measuredTeamDps = teamDamageTrillion / sourceTotalSeconds;
  const sourceCombat = sourceRow && player ? getBossCombatMultiplier(sourceRow, player) : null;
  const sourceMultiplier = sourceCombat && sourceCombat.combinedMultiplier > 0 ? sourceCombat.combinedMultiplier : 1;
  const neutralTeamDps = measuredTeamDps / sourceMultiplier;
  return BOSS_HEALTH_DATA.map((row) => {
    const timeLimitSeconds = row.timeLimitMinutes * 60;
    const combat = player ? getBossCombatMultiplier(row, player) : getBossCombatMultiplier(row, { level: 0, arc: 0, aut: 0 });
    // 無 ARC／AUT 場地需求的 BOSS 採實測基準，不額外套用力量倍率。
    const targetMultiplier = player ? combat.combinedMultiplier : sourceMultiplier;
    const teamDps = neutralTeamDps * targetMultiplier;
    const capacityTrillion = teamDps * timeLimitSeconds;
    return {
      ...row,
      timeLimitSeconds,
      capacityTrillion,
      estimatedSeconds: row.hpTrillion / teamDps,
      marginPercent: (capacityTrillion / row.hpTrillion - 1) * 100,
      combat,
      adjustmentRatio: targetMultiplier / sourceMultiplier,
    };
  }).filter((row) => row.hpTrillion <= row.capacityTrillion)
    .sort((left, right) => right.hpTrillion - left.hpTrillion);
}

export function formatBossNumber(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('zh-TW', { maximumFractionDigits: value >= 1000 ? 2 : 3 });
}

export function formatBossHp(hpTrillion: number): string {
  if (hpTrillion >= 10000) return `${formatBossNumber(hpTrillion / 10000)} 京（${formatBossNumber(hpTrillion)}兆）`;
  if (hpTrillion >= 1) return `${formatBossNumber(hpTrillion)} 兆`;
  const hundredMillion = hpTrillion * 10000;
  if (hundredMillion >= 1) return `${formatBossNumber(hundredMillion)} 億`;
  return `${formatBossNumber(hpTrillion * 100000000)} 萬`;
}

export function formatBossTime(seconds: number): string {
  const rounded = Math.max(0, Math.round(seconds));
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
}

export function readBossDamageAiSnapshot(characterName: string, player: BossPlayerContext = { level: 0, arc: 0, aut: 0 }): BossDamageAiSnapshot | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${bossDamageStorageRoot(characterName)}_auto`);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (saved?.measurementConfirmed !== true) return null;

    const timeParts = [saved.total?.min, saved.total?.sec, saved.remaining?.min, saved.remaining?.sec];
    if (timeParts.some((part) => part == null || part === '')) return null;
    const totalSeconds = Math.max(0, Number(saved.total?.min || 0) * 60 + Math.min(59, Number(saved.total?.sec || 0)));
    const remainingSeconds = Math.max(0, Number(saved.remaining?.min || 0) * 60 + Math.min(59, Number(saved.remaining?.sec || 0)));
    const measurement = restoreBossMeasurement(saved);
    if (!measurement?.isCurrent) return null;
    const { row, hpTrillion } = measurement;
    const measured = calculateBossDamage(measurement, totalSeconds, remainingSeconds);
    if (!measured) return null;

    const personalDamage = saved.selfAuto === false
      ? Math.max(0, Number(saved.selfDamage) || 0)
      : measured.projectedDamageTrillion;
    if (!Number.isFinite(personalDamage) || personalDamage <= 0) return null;

    const sourceCombat = getBossCombatMultiplier(row, player);
    const sourceMultiplier = sourceCombat.combinedMultiplier > 0 ? sourceCombat.combinedMultiplier : 1;
    const teammates = Array.isArray(saved.teammates)
      ? saved.teammates.slice(0, 5).map((value: unknown) => {
        if (!value || typeof value !== 'object') return Math.max(0, Number(value) || 0);
        const entry = value as Record<string, unknown>;
        if (entry.auto === true && Number(entry.combatPower) > 0 && Number(entry.level) > 0 && Number(saved.selfCombatPower) > 0) {
          const teammateCombat = getBossCombatMultiplier(row, {
            level: Number(entry.level) || 0,
            arc: Number(entry.arc) || 0,
            aut: Number(entry.aut) || 0,
          });
          return estimateTeammateDamage(
            personalDamage,
            Number(saved.selfCombatPower),
            Number(entry.combatPower),
            sourceMultiplier,
            teammateCombat.combinedMultiplier,
          );
        }
        return Math.max(0, Number(entry.damage) || 0);
      })
      : [];
    const teamDamage = personalDamage + teammates.reduce((sum: number, value: number) => sum + value, 0);
    const soloEligibleRows = getEligibleBosses(personalDamage, totalSeconds, row, player);
    const soloEligible = soloEligibleRows.map((item) => ({
      name: item.name,
      difficulty: item.difficulty,
      estimatedSeconds: item.estimatedSeconds,
      timeLimitSeconds: item.timeLimitSeconds,
      marginPercent: item.marginPercent,
      adjustmentRatio: item.adjustmentRatio,
      combat: item.combat,
    }));
    const soloHighestByBoss: BossDamageAiSnapshot['soloHighestByBoss'] = {};
    for (const item of soloEligible) {
      if (!soloHighestByBoss[item.name]) {
        soloHighestByBoss[item.name] = {
          difficulty: item.difficulty,
          estimatedSeconds: item.estimatedSeconds,
          timeLimitSeconds: item.timeLimitSeconds,
          marginPercent: item.marginPercent,
          adjustmentRatio: item.adjustmentRatio,
          combat: item.combat,
        };
      }
    }

    return {
      measuredBoss: {
        name: row.name,
        difficulty: row.difficulty,
        hpTrillion,
        totalSeconds,
        remainingSeconds,
        elapsedSeconds: measured.elapsedSeconds,
      },
      personal: {
        damageTrillion: personalDamage,
        dpsTrillion: personalDamage / totalSeconds,
        dpmTrillion: personalDamage / totalSeconds * 60,
        neutralDpsTrillion: personalDamage / totalSeconds / sourceMultiplier,
      },
      team: teammates.length > 0 ? {
        memberCount: teammates.length + 1,
        damageTrillion: teamDamage,
        dpsTrillion: teamDamage / totalSeconds,
      } : null,
      apiCombat: player,
      sourceCombat,
      soloEligible,
      soloHighestByBoss,
      recordedAt: Number.isFinite(Number(saved.savedAt)) ? Number(saved.savedAt) : null,
    };
  } catch {
    return null;
  }
}
