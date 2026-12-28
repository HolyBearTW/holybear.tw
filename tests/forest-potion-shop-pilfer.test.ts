import { Scene } from 'three'
import { expect, it } from 'vitest'
import { addHenesysTownShops } from '../.vitepress/theme/maplestory/components/forestHenesysTownShops'

it('only allows outdoor pilfering and restocks each visible bottle after 50 seconds', () => {
  const scene = new Scene()
  const shops = addHenesysTownShops(scene, {
    specOverrides: { potionShop: { x: 0, y: 2, z: 0, yaw: 0 } },
  })
  const front = [-1.24, 2, 2.38] as const
  const nearby = () => shops.nearbyOutdoorPotion(...front)
  const take = () => shops.pilferOutdoorPotion(...front)
  const bottles = [0, 1, 2, 3].map(i => scene.getObjectByName(`potion_display_${i}`)!)
  let time = 0
  const advance = (dt: number) => {
    time += dt
    shops.update(time, dt, false, false, 0)
  }

  expect(nearby()).toEqual({
    x: -1.24, y: 2.44, z: 1.88, dist: 0.5, remaining: 4, total: 4, nextKind: 'redPotion',
  })
  expect(shops.nearbyOutdoorPotion(-0.6, 2, 1)).toBeNull()
  expect(shops.pilferOutdoorPotion(-0.6, 2, 1).taken).toBe(false)
  expect(shops.nearbyOutdoorPotion(...front, 0.4)).toBeNull()
  expect(shops.nearbyOutdoorPotion(-1.24, 4, 2.38)).toBeNull()

  for (const [i, kind] of ['redPotion', 'bluePotion', 'elixir', 'redPotion'].entries()) {
    expect(nearby()?.nextKind).toBe(kind)
    expect(take()).toEqual({ taken: true, kind, remaining: 3 - i, total: 4 })
    expect(bottles[i].visible).toBe(false)
    expect(bottles.filter(b => b.visible)).toHaveLength(3 - i)
  }
  expect(nearby()).toBeNull()
  expect(take()).toEqual({ taken: false, kind: null, remaining: 0, total: 4 })
  shops.update(time, 51, true, false, 0)
  advance(49)
  expect(nearby()).toBeNull()
  advance(1)
  expect(bottles[0].scale.x).toBeLessThan(1)
  advance(0.25)
  expect(bottles.every(b => b.visible && b.scale.x === 1)).toBe(true)
  expect(nearby()?.remaining).toBe(4)

  take()
  advance(10)
  shops.confiscateOutdoorPotions()
  expect(nearby()).toBeNull()
  expect(bottles.every(b => !b.visible)).toBe(true)
  advance(40)
  expect(nearby()?.remaining).toBe(1)
  advance(10.5)
  expect(nearby()?.remaining).toBe(4)
  expect(() => shops.dispose()).not.toThrow()
  expect(scene.children).toHaveLength(0)
})
