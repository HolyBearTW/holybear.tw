import { describe, expect, it } from 'vitest'
import {
  CABIN_GROUND_COLLIDERS, CABIN_LOFT_COLLIDERS, resolveCabinFurnitureCollision as resolve,
} from '../.vitepress/theme/maplestory/components/forestCabinCollision'

function fire(x: number, z: number): [number, number] {
  const c = Math.cos(0.88), s = Math.sin(0.88)
  return [2.02 + c * x + s * z, 7.16 - s * x + c * z]
}

function expectPoint(actual: number[], expected: number[]) {
  expect(actual[0]).toBeCloseTo(expected[0], 10)
  expect(actual[1]).toBeCloseTo(expected[1], 10)
}

describe('cabin furniture', () => {
  it.each([
    [-1.54, 6.76], [-0.41, 6.74], [-2.60, 4.74], [0, 8.20],
    [2.66, 5.76], [1.26, 7.71], [2.52, 6.27],
  ])('blocks ground furniture at %f, %f', (x, z) => {
    const [a, b] = resolve(x, z, -1.4)
    expect(Math.hypot(a - x, b - z)).toBeGreaterThan(0.13)
  })

  it.each([
    [-1.2, 6.87], [-0.46, 7.42], [1.96, 7.12], [-2.42, 6.95], [1.32, 7.72], [0.26, 7.85],
  ])('blocks loft furniture at %f, %f', (x, z) => {
    const [a, b] = resolve(x, z, 1.05)
    expect(Math.hypot(a - x, b - z)).toBeGreaterThan(0.12)
  })

  it.each([
    [0, 3, -1.4], [0, 5.3, -1.4], [-0.95, 6.75, -1.4], [1.24, 3.55, -1.4],
    [1.24, 6.08, 1.45], [-0.2, 6.7, 1.45], [1.35, 6.65, 1.45],
  ])('keeps %f, %f clear at height %f', (x, z, y) => {
    expect(resolve(x, z, y)).toEqual([x, z])
  })

  it('leaves stair travel clear throughout the intermediate heights', () => {
    expect(CABIN_GROUND_COLLIDERS).toHaveLength(18)
    expect(CABIN_LOFT_COLLIDERS).toHaveLength(8)
    for (const y of [-0.95, 0, 1.049]) {
      for (const { x, z } of [...CABIN_GROUND_COLLIDERS, ...CABIN_LOFT_COLLIDERS,
        { x: 0.90, z: 3.44 }, { x: 1.24, z: 5 }, { x: 1.58, z: 6.08 }]) {
        expect(resolve(x, z, y)).toEqual([x, z])
      }
    }
  })

  it('allows a straight approach through the hearth to the fire', () => {
    for (let i = -80; i <= 2; i++) {
      const p = fire(0, i / 100)
      expectPoint(resolve(...p, -1.4), p)
    }
  })

  it.each([-1, 1])('stops lateral movement into pier %i', sign => {
    for (const x of [0.18, 0.35]) {
      expectPoint(resolve(...fire(sign * x, -0.1), -1.4), fire(sign * 0.15, -0.1))
    }
  })

  it('stops at the back wall after reaching the fire', () => {
    expectPoint(resolve(...fire(0, 0.16), -1.4), fire(0, 0.02))
  })

  it('slides around the rounded corner of the bookcase', () => {
    const d = 0.22 / Math.SQRT2
    expectPoint(resolve(-1.37, 7.90, -1.4), [-1.27 - d, 8 - d])
  })

  it('respects player size and skips positions beyond the cabin', () => {
    expectPoint(resolve(-0.31, 6.74, -1.4, 0.1), [-0.01, 6.74])
    expect(resolve(0, 8.91, -1.4, 1)).toEqual([0, 8.91])
  })
})
