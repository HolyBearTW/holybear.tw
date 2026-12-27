import { describe, expect, it } from 'vitest'
import {
  decodeForestSaveCode,
  encodeForestSaveCode,
  FOREST_SAVE_PREFIX,
  type ForestRpgSaveData,
} from '../.vitepress/theme/maplestory/forestSaveCode'

describe('forestSaveCode', () => {
  it('round-trips a full RPG save payload including unicode keys', () => {
    const sample: ForestRpgSaveData = {
      mesos: 12850,
      ownedGear: ['mapleSword', 'elvenBow', 'paladinPlate'],
      equippedWeapon: 'elvenBow',
      equippedArmor: 'paladinPlate',
      redPotions: 14,
      bonusHearts: 5,
      shopHeartsBought: 2,
      defeatedBossKeys: ['boss-Guardian Angel Slime', 'boss-Zakum'],
      claimedRewards: ['discover-magicLibrary', 'quest-漢斯'],
      passThroughMobs: false,
    }
    const code = encodeForestSaveCode(sample)
    expect(code.startsWith(FOREST_SAVE_PREFIX)).toBe(true)

    // Tolerates accidental whitespace / line breaks from messaging apps.
    const decoded = decodeForestSaveCode(`  ${code.slice(0, 18)}\n  ${code.slice(18)}  `)
    expect(decoded).toEqual({ ok: true, data: sample })
  })

  it('keeps beginner equipment only when owned', () => {
    const sample: ForestRpgSaveData = {
      mesos: 0,
      ownedGear: ['beginnerSword', 'beginnerTunic'],
      equippedWeapon: 'beginnerSword',
      equippedArmor: 'beginnerTunic',
      redPotions: 0,
      bonusHearts: 0,
      shopHeartsBought: 0,
      defeatedBossKeys: [],
      claimedRewards: [],
      passThroughMobs: false,
    }
    expect(decodeForestSaveCode(encodeForestSaveCode(sample))).toEqual({ ok: true, data: sample })
    const unowned = { ...sample, ownedGear: [] }
    expect(decodeForestSaveCode(encodeForestSaveCode(unowned))).toEqual({
      ok: true, data: { ...unowned, equippedWeapon: '', equippedArmor: '' },
    })
  })

  it('rejects empty, malformed, oversized, and tampered codes', () => {
    expect(decodeForestSaveCode('   ')).toEqual({ ok: false, reason: 'empty' })
    expect(decodeForestSaveCode('INVALID-CODE')).toEqual({ ok: false, reason: 'format' })
    expect(decodeForestSaveCode(`${FOREST_SAVE_PREFIX}${'a'.repeat(5000)}`)).toEqual({ ok: false, reason: 'format' })

    const code = encodeForestSaveCode({
      mesos: 500,
      ownedGear: [],
      equippedWeapon: '',
      equippedArmor: '',
      redPotions: 2,
      bonusHearts: 0,
      shopHeartsBought: 0,
      defeatedBossKeys: [],
      claimedRewards: [],
      passThroughMobs: true,
    })
    const tampered = `${code.slice(0, -1)}${code.endsWith('A') ? 'B' : 'A'}`
    const result = decodeForestSaveCode(tampered)
    expect(result.ok).toBe(false)
  })

  it('sanitizes out-of-range numbers and unknown gear IDs', () => {
    const code = encodeForestSaveCode({
      mesos: -999,
      ownedGear: ['mapleSword', 'hackedWeapon', 'mapleSword'],
      equippedWeapon: 'workGlove', // not owned
      equippedArmor: 'hackedArmor',
      redPotions: 99999,
      bonusHearts: 99,
      shopHeartsBought: 99,
      defeatedBossKeys: ['boss-Slime', 'boss-Slime'],
      claimedRewards: [''],
      passThroughMobs: true,
    })
    const decoded = decodeForestSaveCode(code)
    expect(decoded).toEqual({
      ok: true,
      data: {
        mesos: 0,
        ownedGear: ['mapleSword'],
        equippedWeapon: '',
        equippedArmor: '',
        redPotions: 999,
        bonusHearts: 8,
        shopHeartsBought: 2,
        defeatedBossKeys: ['boss-Slime'],
        claimedRewards: [],
        passThroughMobs: true,
      },
    })
  })
})
