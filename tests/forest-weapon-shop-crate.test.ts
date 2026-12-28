import { Group } from 'three'
import { expect, it } from 'vitest'
import { addWeaponShopV3 } from '../.vitepress/theme/maplestory/components/forestWeaponShopV3'

it('blocks indoor hits and restocks broken and confiscated crates after 60 seconds', () => {
  const shop = addWeaponShopV3(new Group(), { x: 0, y: 0, z: 0, yaw: 0 })
  const front = [-1.58, 0, 1.8] as const
  const nearby = () => shop.nearbyShopCrate(...front)
  shop.update(10, false)
  expect(nearby()).toMatchObject({ hp: 3, maxHp: 3, x: -1.58, y: 0.22, z: 1.12 })
  expect(shop.nearbyShopCrate(-1, 0, 0.5)).toBeNull()
  expect(shop.hitShopCrate(-1, 0, 0.5).hit).toBe(false)
  expect(shop.nearbyShopCrate(...front, 0.5)).toBeNull()
  expect(shop.nearbyShopCrate(-1.58, 2, 1.8)).toBeNull()

  for (const hp of [2, 1, 0]) {
    expect(shop.hitShopCrate(...front)).toEqual({ hit: true, broken: hp === 0, hp, maxHp: 3 })
    shop.update(13 - hp, false)
  }
  expect(nearby()).toBeNull()
  shop.update(71.99, false)
  expect(nearby()).toBeNull()
  shop.update(72.1, false)
  expect(nearby()?.hp).toBe(3)
  shop.update(73, false)
  shop.hitShopCrate(...front)
  shop.update(73.05, false)
  shop.confiscateShopCrate()
  expect(nearby()).toBeNull()
  shop.update(133, false)
  expect(nearby()).toBeNull()
  shop.update(134, false)
  expect(nearby()?.hp).toBe(3)
  expect(() => shop.dispose()).not.toThrow()
})
