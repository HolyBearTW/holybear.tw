import { describe, expect, it } from 'vitest'
import {
  getJobEquipmentMap,
  getJobBackgroundMap,
  getJobFallbackVillageMap,
  MAP_SCENE_OPTIONS,
} from '../.vitepress/theme/maplestory/constants'

describe('MapleStory job village scenes', () => {
  it('uses Maple Hill for the Akatsuki profile and village scenes', () => {
    expect(getJobBackgroundMap('劍豪')).toBe('807000000')
    expect(getJobBackgroundMap('陰陽師')).toBe('807000000')
    expect(getJobFallbackVillageMap('劍豪')).toBe('807000000')
    expect(getJobFallbackVillageMap('陰陽師')).toBe('807000000')
  })

  it('keeps the original Akatsuki scene as the equipment default', () => {
    expect(getJobEquipmentMap('劍豪')).toBe('807000000')
    expect(getJobEquipmentMap('陰陽師')).toBe('807000000')
  })

  it('uses the Lethe Mansion scene and a mage village fallback for Lethe', () => {
    expect(getJobBackgroundMap('蕾媞')).toBe('301080000')
    expect(getJobEquipmentMap('蕾媞')).toBe('301080000')
    expect(getJobFallbackVillageMap('蕾媞')).toBe('101000000')
    expect(MAP_SCENE_OPTIONS).toContainEqual(['301080000', '蕾媞的宅邸'])
  })

  it('keeps the original Akatsuki equipment scene available', () => {
    expect(MAP_SCENE_OPTIONS.some(([mapId]) => mapId === '807000000')).toBe(true)
  })
})
