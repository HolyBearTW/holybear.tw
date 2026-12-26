import { describe, expect, it } from 'vitest'
import { createForestGovernor, createQualityNoticeGate } from '../.vitepress/theme/maplestory/components/forestGovernor'

describe('forest frame budget', () => {
  for (const exploring of [true, false]) {
    it('preserves quality at 54 FPS and above, exploring=' + exploring, () => {
      const sample = createForestGovernor()
      for (const fps of [60, 59, 55, 54]) {
        for (let i = 0; i < fps * 5; i++) expect(sample(1000 / fps, exploring, false)).toBe(0)
      }
    })
    it('steps down gradually under sustained load and stops on recovery, exploring=' + exploring, () => {
      const sample = createForestGovernor()
      const drops: number[] = []
      for (let i = 0; i < 53 * 7; i++) {
        const fps = sample(1000 / 53, exploring, false)
        if (fps) {
          expect(fps).toBeCloseTo(53)
          drops.push(i)
        }
      }
      expect(drops).toHaveLength(2)
      expect(drops[1] - drops[0]).toBeGreaterThan(53 * 2.5)
      for (let i = 0; i < 600; i++) expect(sample(1000 / 60, exploring, false)).toBe(0)
    })
  }
  it('discards isolated stalls, pauses and scene changes', () => {
    const sample = createForestGovernor()
    for (let i = 0; i < 240; i++) expect(sample(i === 110 ? 180 : 1000 / 60, false, false)).toBe(0)
    for (let i = 0; i < 300; i++) expect(sample(32, true, true)).toBe(0)
    for (let i = 0; i < 60; i++) expect(sample(32, true, false)).toBe(0)
    for (let i = 0; i < 60; i++) expect(sample(32, false, false)).toBe(0)
    expect(sample(1500, false, false)).toBe(0)
  })
})

it('coalesces repeated quality notices until both cooldown and recovery', () => {
  const notify = createQualityNoticeGate()
  expect(notify(20, true, false)).toBe(true)
  for (let i = 0; i < 1000; i++) notify(20, false, false)
  expect(notify(20, true, false)).toBe(false)
  for (let i = 0; i < 4000; i++) expect(notify(20, i % 150 === 0, false)).toBe(false)
  expect(notify(20, true, false)).toBe(false)
  for (let i = 0; i < 900; i++) notify(1000 / 60, false, false)
  expect(notify(20, true, false)).toBe(true)
})
