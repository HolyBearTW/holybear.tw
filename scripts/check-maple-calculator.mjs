const moduleUrl = process.env.MAPLE_CALCULATOR_MODULE_URL
  || 'http://localhost:5173/.vitepress/theme/maplestory/calculator/mapleCombatCalculator.ts';

const response = await fetch(moduleUrl);
if (!response.ok) throw new Error(`無法讀取計算機模組：HTTP ${response.status}`);
const referenceUrl = new URL('../data/tmsRadarReference.json', moduleUrl);
const referenceResponse = await fetch(referenceUrl);
if (!referenceResponse.ok) throw new Error(`無法讀取台版雷達參考資料：HTTP ${referenceResponse.status}`);
const referenceData = await referenceResponse.json();
const source = (await response.text()).replace(
  /import tmsRadarReference from "[^"]*tmsRadarReference\.json\?import[^"]*";/,
  `const tmsRadarReference = ${JSON.stringify(referenceData)};`,
);
const calculator = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const profile = {
  characterName: '公式測試角色',
  jobName: '公式測試英雄',
  category: 'normal',
  mainStat: 'STR',
  subStat: 'DEX',
  currentCombatPower: 100_000_000,
  main: 50_000,
  baseHp: 0,
  sub: 10_000,
  secondSub: 0,
  mainPercent: 300,
  subPercent: 100,
  secondSubPercent: 0,
  attack: 5_000,
  equipmentAttackPercent: 100,
  familiarAttackPercent: 0,
  attackPercent: 100,
  damage: 100,
  bossDamage: 400,
  criticalDamage: 100,
  finalDamage: 50,
  familiarFinalDamageSources: [20, 20, 2],
  familiarFinalDamageEquivalent: 42,
  ignoreDefense: 95,
  usesMagic: false,
  confidence: 'calibrated',
};

const baseline = calculator.calculateProjection(profile, { ...calculator.EMPTY_ADJUSTMENT });
if (baseline.projectedPower !== profile.currentCombatPower) {
  throw new Error(`官方戰力校準失敗：${baseline.projectedPower}`);
}

const radar = calculator.calculateRadarEquivalentProfile(profile);
const radarScores = Object.fromEntries(radar.axes.map((axis) => [axis.key, axis.equivalentMain]));
const expectedRadarScores = {
  main: 50_000,
  attack: 26_250,
  attackPercent: 26_250,
  bossTotal: 43_750,
  criticalDamage: 52_500 * 100 / 235,
  ignoreDefense: 52_500 * 0.81,
};
if (radar.overallEquivalentMain !== 52_500 || radar.axes.length !== 6) {
  throw new Error(`雷達圖整體等價換算失敗：${JSON.stringify(radar)}`);
}
for (const [key, expected] of Object.entries(expectedRadarScores)) {
  if (Math.abs(radarScores[key] - expected) > 1e-8) {
    throw new Error(`雷達圖 ${key} 等價換算失敗：${radarScores[key]}，預期 ${expected}`);
  }
}

const referencedRadar = calculator.calculateRadarEquivalentProfile({ ...profile, jobName: '英雄' });
if (referencedRadar.referenceSampleSize < 1 || referencedRadar.referenceTotalSize < referencedRadar.referenceSampleSize) {
  throw new Error(`台版雷達樣本資料失敗：${JSON.stringify(referencedRadar)}`);
}
if (!referencedRadar.axes.every((axis) => Number.isFinite(axis.equivalentMain) && axis.equivalentMain >= 0)) {
  throw new Error(`台版雷達分位換算失敗：${JSON.stringify(referencedRadar.axes)}`);
}

const finalDamage = calculator.calculateProjection(profile, {
  ...calculator.EMPTY_ADJUSTMENT,
  finalDamage: 10,
});
if (finalDamage.projectedPower !== 110_000_000) {
  throw new Error(`最終傷害乘算失敗：${finalDamage.projectedPower}`);
}

const familiarDamage = calculator.calculateProjection(profile, {
  ...calculator.EMPTY_ADJUSTMENT,
  familiarFinalDamage: 20,
});
const currentFamiliarMultiplierForDelta = calculator.familiarMultiplierFromSources([20, 20, 2]);
const expectedFamiliarMultiplierWithDelta = Math.fround(
  currentFamiliarMultiplierForDelta + Math.fround(20 / 100),
);
const expectedFamiliarPower = Math.round(
  100_000_000 * (expectedFamiliarMultiplierWithDelta / currentFamiliarMultiplierForDelta),
);
if (familiarDamage.projectedPower !== expectedFamiliarPower) {
  throw new Error(`萌獸終傷加算差值失敗：${familiarDamage.projectedPower}`);
}

const negative = calculator.calculateProjection(profile, {
  ...calculator.EMPTY_ADJUSTMENT,
  attackFlat: -100_000,
});
if (negative.projectedPower < 0 || !Number.isFinite(negative.projectedPower)) {
  throw new Error(`負值保護失敗：${negative.projectedPower}`);
}

for (const fixture of [
  [725, 16, 841],
  [100, 13, 113],
  [25, 16, 29],
  [3450, 82, 6279],
]) {
  const [base, percent, expected] = fixture;
  const actual = calculator.floorPercentApplied(base, percent);
  if (actual !== expected) throw new Error(`百分比取整失敗：${base}, ${percent} => ${actual}`);
}

const familiarMultiplier = calculator.familiarMultiplierFromSources([20, 20, 2]);
let expectedFamiliarMultiplier = 1;
for (const source of [20, 20, 2]) {
  expectedFamiliarMultiplier = Math.fround(expectedFamiliarMultiplier + Math.fround(source / 100));
}
if (familiarMultiplier !== expectedFamiliarMultiplier) {
  throw new Error(`萌獸 float32 加法失敗：${familiarMultiplier}`);
}

const familiarProfile = calculator.createCalculatorProfile({
  basic: { character_name: '萌獸測試', character_class: '英雄' },
  stat: {
    final_stat: [
      { stat_name: '戰鬥力', stat_value: '100000000' },
      { stat_name: 'STR', stat_value: '50000' },
      { stat_name: 'DEX', stat_value: '10000' },
      { stat_name: '攻擊力', stat_value: '5000' },
      { stat_name: '傷害', stat_value: '100' },
      { stat_name: 'BOSS怪物傷害', stat_value: '400' },
      { stat_name: '爆擊傷害', stat_value: '100' },
      { stat_name: '最終傷害', stat_value: '50' },
    ],
  },
  equipment: { preset_no: 0, item_equipment: [] },
  familiar: {
    familiar_list: [
      { slot_id: '1', summoned_flag: 'false', familiar_grade: '傳說', familiar_special_flag: 'false', option: [{ option_name: '最終傷害', option_value: '+20%' }, { option_name: '物理攻擊力', option_value: '+14%' }] },
      { slot_id: '2', summoned_flag: 'true', familiar_grade: '傳說', familiar_special_flag: 'false', option: [{ option_name: '最終傷害', option_value: '+20%' }, { option_name: '攻擊力', option_value: '+14%' }] },
      { slot_id: '3', summoned_flag: 'false', option: [{ option_name: '最終傷害', option_value: '+25%' }, { option_name: '魔法攻擊力', option_value: '+25%' }] },
    ],
    familiar_link_slot: [{ slot_id: '1', active_flag: 'true' }],
  },
});
if (familiarProfile.familiarFinalDamageSources.join(',') !== '2,20') {
  throw new Error(`萌獸召喚／啟用插槽判定失敗：${familiarProfile.familiarFinalDamageSources}`);
}
if (familiarProfile.equipmentAttackPercent !== 0 || familiarProfile.familiarAttackPercent !== 18 || familiarProfile.attackPercent !== 18) {
  throw new Error(`萌獸攻魔% 判定失敗：${JSON.stringify({
    equipment: familiarProfile.equipmentAttackPercent,
    familiar: familiarProfile.familiarAttackPercent,
    total: familiarProfile.attackPercent,
  })}`);
}

const letheProfile = calculator.createCalculatorProfile({
  basic: { character_name: '蕾媞測試', character_class: '蕾媞' },
  stat: {
    final_stat: [
      { stat_name: 'INT', stat_value: '50000' },
      { stat_name: 'LUK', stat_value: '10000' },
      { stat_name: 'STR', stat_value: '1000' },
      { stat_name: '攻擊力', stat_value: '1200' },
      { stat_name: '魔法攻擊力', stat_value: '5000' },
    ],
  },
});
if (!letheProfile.usesMagic || letheProfile.mainStat !== 'INT' || letheProfile.subStat !== 'LUK'
  || letheProfile.main !== 50000 || letheProfile.sub !== 10000 || letheProfile.attack !== 5000) {
  throw new Error('蕾媞應使用 INT、LUK 與魔法攻擊力');
}

const xenonProfile = {
  ...profile,
  jobName: '傑諾',
  category: 'xenon',
  main: 50_000,
  sub: 40_000,
  secondSub: 30_000,
  mainPercent: 0,
  subPercent: 0,
  secondSubPercent: 0,
};
const xenonResult = calculator.calculateProjection(xenonProfile, {
  ...calculator.EMPTY_ADJUSTMENT,
  mainFlat: 1_000,
});
if (xenonResult.projectedPower !== Math.round(100_000_000 * (121_000 / 120_000))) {
  throw new Error(`傑諾三屬公式失敗：${xenonResult.projectedPower}`);
}

const daProfile = {
  ...profile,
  jobName: '惡魔復仇者',
  category: 'da',
  main: 100_000,
  baseHp: 10_000,
  sub: 10_000,
  mainPercent: 0,
  subPercent: 0,
};
const daBaseEquivalent = 10_000 / 3.5 + ((100_000 - 10_000) / 3.5) * 0.8;
const daNewEquivalent = 10_000 / 3.5 + ((103_500 - 10_000) / 3.5) * 0.8;
const daResult = calculator.calculateProjection(daProfile, {
  ...calculator.EMPTY_ADJUSTMENT,
  mainFlat: 3_500,
});
const expectedDaPower = Math.round(
  100_000_000 * ((daNewEquivalent + 10_000) / (daBaseEquivalent + 10_000)),
);
if (daResult.projectedPower !== expectedDaPower) {
  throw new Error(`惡魔復仇者 HP 等值公式失敗：${daResult.projectedPower}`);
}

console.log(
  `Maple calculator checks passed (formula ${calculator.CALCULATOR_FORMULA_META.sourceVersion}, verified ${calculator.CALCULATOR_FORMULA_META.verifiedAt}).`,
);

const bossModuleUrl = process.env.MAPLE_BOSS_CALCULATOR_MODULE_URL
  || 'http://localhost:5173/.vitepress/theme/maplestory/calculator/bossDamageCalculator.ts';
const bossResponse = await fetch(bossModuleUrl);
if (!bossResponse.ok) throw new Error(`無法讀取 BOSS 計算機模組：HTTP ${bossResponse.status}`);
const bossSource = await bossResponse.text();
const bossCalculator = await import(`data:text/javascript;base64,${Buffer.from(bossSource).toString('base64')}`);

const sourceBoss = bossCalculator.BOSS_HEALTH_DATA.find(
  (row) => row.name === '最初的敵對者' && row.difficulty === '普通',
);
if (bossCalculator.BOSS_NAMES[0] !== '尤比太') {
  throw new Error(`BOSS 預設排序錯誤：${bossCalculator.BOSS_NAMES[0]}`);
}
const yupitaNormal = bossCalculator.BOSS_HEALTH_DATA.find((row) => row.name === '尤比太' && row.difficulty === '普通');
if (yupitaNormal?.hpTrillion !== 6980.81) {
  throw new Error(`尤比太普通資料錯誤：${JSON.stringify(yupitaNormal)}`);
}
const yupitaCombat = bossCalculator.getBossCombatMultiplier(yupitaNormal, { level: 300, arc: 0, aut: 810 });
if (yupitaCombat.bossLevel !== 295 || yupitaCombat.forceRequired !== 810 || yupitaCombat.combinedMultiplier !== 1.2) {
  throw new Error(`尤比太等級／AUT 倍率錯誤：${JSON.stringify(yupitaCombat)}`);
}
const lotusNormal = bossCalculator.BOSS_HEALTH_DATA.find((row) => row.name === '史烏' && row.difficulty === '普通');
const lotusCombat = bossCalculator.getBossCombatMultiplier(lotusNormal, { level: 300, arc: 0, aut: 0 });
if (lotusCombat.bossLevel !== 210 || lotusCombat.levelMultiplier !== 1.2 || lotusCombat.forceMultiplier !== 1 || lotusCombat.combinedMultiplier !== 1.2) {
  throw new Error(`無 ARC／AUT BOSS 等級倍率錯誤：${JSON.stringify(lotusCombat)}`);
}
const bossResult = bossCalculator.calculateBossDamage(sourceBoss, 1200, 664);
if (!bossResult || bossResult.elapsedSeconds !== 536) {
  throw new Error(`BOSS 實際戰鬥時間計算失敗：${bossResult?.elapsedSeconds}`);
}
const expectedDps = 1115.2 / 536;
if (Math.abs(bossResult.dpsTrillion - expectedDps) > 1e-12) {
  throw new Error(`BOSS DPS 反推失敗：${bossResult.dpsTrillion}`);
}
if (Math.abs(bossResult.projectedDamageTrillion - expectedDps * 1200) > 1e-9) {
  throw new Error(`BOSS 總時間傷害量計算失敗：${bossResult.projectedDamageTrillion}`);
}
const teammateEstimate = bossCalculator.estimateTeammateDamage(6000, 100_000_000, 150_000_000, 1.2, 0.8);
if (Math.abs(teammateEstimate - 6000) > 1e-9) {
  throw new Error(`隊友戰力比例／角色傷害倍率估算失敗：${teammateEstimate}`);
}

const eligible = bossCalculator.getEligibleBosses(
  bossResult.projectedDamageTrillion,
  1200,
);
if (!eligible.some((row) => row.name === '最初的敵對者' && row.difficulty === '普通')) {
  throw new Error('BOSS 可擊破清單缺少來源 BOSS');
}
const blackMage = eligible.find((row) => row.name === '黑魔法師' && row.difficulty === '困難');
if (blackMage?.timeLimitSeconds !== 1200 || blackMage.hpTrillion !== 165.8475) {
  throw new Error('困難黑魔法師的 V284 血量或時限錯誤');
}

const longFight = bossCalculator.getEligibleBosses(0.048, 1200);
const ranmaru = longFight.find((row) => row.name === '森蘭丸' && row.difficulty === '混沌');
if (ranmaru?.timeLimitSeconds !== 3600 || ranmaru.estimatedSeconds <= 1200) {
  throw new Error('每日 BOSS 的 60 分鐘時限未用於通關判定');
}
const fifteenMinuteVonBon = bossCalculator.getEligibleBosses(0.1, 900);
if (fifteenMinuteVonBon.some((row) => row.name === '斑斑' && row.difficulty === '混沌')) {
  throw new Error('混沌斑斑應採 10 分鐘開場時限');
}

const newBosses = [
  ['貝蘿娜', '簡單', 779, 280, 400],
  ['貝蘿娜', '普通', 4122, 280, 450],
  ['貝蘿娜', '困難', 13716, 280, 550],
  ['梅琳', '普通', 117.85, 270, null],
  ['梅琳', '困難', 580, 280, null],
];
for (const [name, difficulty, hp, level, force] of newBosses) {
  const row = bossCalculator.BOSS_HEALTH_DATA.find((item) => item.name === name && item.difficulty === difficulty);
  if (row?.hpTrillion !== hp || row.timeLimitMinutes !== 20) {
    throw new Error(name + difficulty + '的血量或時限錯誤');
  }
  const combat = bossCalculator.getBossCombatMultiplier(row, { level, arc: 0, aut: force ?? 0 });
  if (combat.bossLevel !== level || combat.forceRequired !== force || combat.forceMultiplier !== 1) {
    throw new Error(name + difficulty + '的 BOSS 等級或 AUT 需求錯誤');
  }
}

if (bossCalculator.BOSS_HEALTH_DATA.some((row) => row.name === '西格諾斯' && row.difficulty === '簡單')
  || bossCalculator.restoreBossMeasurement({ bossName: '西格諾斯', difficulty: '簡單' })?.hpTrillion !== 0.0105) {
  throw new Error('簡單西格諾斯只應在舊版實測中保留');
}

const apiCombat = bossCalculator.createBossPlayerContext({
  basic: { character_level: 280 },
  stat: { final_stat: [
    { stat_name: '神秘力量', stat_value: '1,320' },
    { stat_name: '真實之力', stat_value: '350' },
  ] },
  symbolEquipment: { symbol: [] },
});
if (apiCombat.level !== 280 || apiCombat.arc !== 1320 || apiCombat.aut !== 350) {
  throw new Error(`BOSS API 等級／力量讀取失敗：${JSON.stringify(apiCombat)}`);
}
if (bossCalculator.getLevelDamageMultiplier(280, 280) !== 1.1
  || bossCalculator.getLevelDamageMultiplier(275, 280) !== 0.875
  || bossCalculator.getLevelDamageMultiplier(240, 280) !== 0) {
  throw new Error('BOSS 等級壓制倍率失敗');
}
if (bossCalculator.getArcDamageMultiplier(1320, 1320) !== 1
  || bossCalculator.getArcDamageMultiplier(1980, 1320) !== 1.5
  || bossCalculator.getAutDamageMultiplier(350, 320) !== 1.15
  || bossCalculator.getAutDamageMultiplier(220, 320) !== 0.05) {
  throw new Error('BOSS ARC／AUT 倍率失敗');
}
const sourceAdjusted = bossCalculator.getEligibleBosses(
  bossResult.projectedDamageTrillion,
  1200,
  sourceBoss,
  apiCombat,
);
const adjustedSourceBoss = sourceAdjusted.find((row) => row.name === '最初的敵對者' && row.difficulty === '普通');
if (!adjustedSourceBoss || Math.abs(adjustedSourceBoss.adjustmentRatio - 1) > 1e-12 || Math.abs(adjustedSourceBoss.estimatedSeconds - 536) > 1e-9) {
  throw new Error(`來源 BOSS 倍率被重複計算：${JSON.stringify(adjustedSourceBoss)}`);
}

const bossStorage = new Map();
globalThis.localStorage = {
  getItem: (key) => bossStorage.get(key) ?? null,
  setItem: (key, value) => bossStorage.set(key, String(value)),
  removeItem: (key) => bossStorage.delete(key),
};
const aiStorageKey = `${bossCalculator.bossDamageStorageRoot('公式測試角色')}_auto`;
const oldMeasurement = {
  bossName: '最初的敵對者',
  difficulty: '普通',
  total: { min: '30', sec: '00' },
  remaining: { min: '21', sec: '04' },
  normalLimit: { min: '30', sec: '00' },
  blackMageMinutes: '60',
  selfAuto: true,
  selfDamage: '',
  teammates: ['100'],
  measurementConfirmed: true,
  savedAt: 1,
};
const restoredOld = bossCalculator.restoreBossMeasurement(oldMeasurement);
if (!restoredOld || restoredOld.isCurrent || restoredOld.hpTrillion !== 1650) {
  throw new Error('舊存檔應保留原實測血量，但不可用於新版通關判定');
}
for (const invalid of [
  { ...oldMeasurement, savedAt: Date.now() },
  { ...oldMeasurement, measurementVersion: 'V283' },
  { ...oldMeasurement, measurementVersion: 'V999' },
  { ...oldMeasurement, measurementVersion: bossCalculator.BOSS_DATA_META.version, measuredHpTrillion: 1650 },
  { ...oldMeasurement, measurementVersion: bossCalculator.BOSS_DATA_META.version, bossName: '西格諾斯', difficulty: '簡單', measuredHpTrillion: 0.0105 },
]) {
  bossStorage.set(aiStorageKey, JSON.stringify(invalid));
  if (bossCalculator.readBossDamageAiSnapshot('公式測試角色', apiCombat) !== null) {
    throw new Error('AI 不應讀取舊版、版本不明、資料不符或移除難度的實測紀錄');
  }
}
const currentMeasurement = {
  ...oldMeasurement,
  measurementVersion: bossCalculator.BOSS_DATA_META.version,
  total: { min: '20', sec: '00' },
  remaining: { min: '11', sec: '04' },
  measuredHpTrillion: 1115.2,
};
bossStorage.set(aiStorageKey, JSON.stringify(currentMeasurement));
const currentSnapshot = bossCalculator.readBossDamageAiSnapshot('公式測試角色', apiCombat);
if (!currentSnapshot || Math.abs(currentSnapshot.personal.dpsTrillion - expectedDps) > 1e-12
  || currentSnapshot.team?.memberCount !== 2 || currentSnapshot.team.damageTrillion <= currentSnapshot.personal.damageTrillion
  || currentSnapshot.soloHighestByBoss['黑魔法師']?.timeLimitSeconds !== 1200) {
  throw new Error('AI 未採用新存檔的實測血量');
}
bossStorage.set(aiStorageKey, JSON.stringify({ ...currentMeasurement, remaining: { min: '11', sec: '' } }));
if (bossCalculator.readBossDamageAiSnapshot('公式測試角色', apiCombat) !== null) {
  throw new Error('AI 不應使用尚未填完的實測時間');
}

bossStorage.set(aiStorageKey, JSON.stringify({ ...currentMeasurement, measurementConfirmed: false }));
if (bossCalculator.readBossDamageAiSnapshot('公式測試角色', apiCombat) !== null) {
  throw new Error('AI 不應讀取尚未確認的 BOSS 預設資料');
}

console.log(`Boss damage calculator checks passed (${bossCalculator.BOSS_HEALTH_DATA.length} health rows).`);
