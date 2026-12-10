import type { CharacterUnionRaider } from '../types';

export const UNION_STAT_PRESET_COUNT = 10;
export const LEGACY_UNION_PRESET_COUNT = 5;

// Taiwan V284 replaced occupation effects with allocated Union stats on 2026-12-02.
export const isLegacyUnionSnapshot = (raider: CharacterUnionRaider) =>
  Boolean(raider.date && raider.date.slice(0, 10) < '2026-12-02');

export const getLegacyUnionPreset = (raider: CharacterUnionRaider, presetNo: number) =>
  raider[`union_raider_preset_${presetNo as 1 | 2 | 3 | 4 | 5}`]
  ?? (Number(raider.use_preset_no) === presetNo ? raider : undefined);

export const getActiveUnionStats = (raider?: CharacterUnionRaider) =>
  raider?.union_state_stat ?? (raider && isLegacyUnionSnapshot(raider) ? raider.union_occupied_stat ?? null : null);
