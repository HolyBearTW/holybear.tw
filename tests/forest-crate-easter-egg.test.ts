import { Mesh, Object3D, Vector3 } from 'three'
import { afterAll, describe, expect, it } from 'vitest'
import { addMushroomClockV3 } from '../.vitepress/theme/maplestory/components/forestMushroomClockV3'

describe('菇菇鐘木箱', () => {
  const clock = addMushroomClockV3(new Object3D(), { x: 7, y: 2, z: -3, yaw: Math.PI / 2, scale: 2 })
  const main = [7 + 2 * 1.04, 2 + 2 * 0.402, -3 + 2 * 0.96] as const
  const small = [7 - 2 * 0.82, 2 + 2 * 0.382, -3 - 2 * 1.14] as const
  afterAll(() => clock.dispose())

  it('依世界座標、半徑與高度篩選兩座木箱', () => {
    expect(clock.nearbyCrate(...main, 0.01)?.id).toBe(0)
    expect(clock.nearbyCrate(...small, 0.01)?.id).toBe(1)
    expect(clock.nearbyCrate(main[0], main[1] + 2.3, main[2])).toBeNull()
    expect(clock.nearbyCrate(main[0] + 1, main[1], main[2], 0.9)).toBeNull()
  })

  it('靜態內箱每側內縮 5mm，三軸均小於外框', () => {
    for (const [id, w, h] of [[0, 0.28, 0.26], [1, 0.24, 0.22]]) {
      const [body, frame] = clock.group.getObjectByName(`wooden_crate_${id}`)!.children as Mesh[]
      body.geometry.computeBoundingBox()
      frame.geometry.computeBoundingBox()
      const inner = body.geometry.boundingBox!.getSize(new Vector3()).toArray()
      const outer = frame.geometry.boundingBox!.getSize(new Vector3()).toArray()
      for (const [axis, length] of [w, h, w].entries()) {
        expect(inner[axis]).toBeCloseTo(length - 0.010, 6)
        expect(inner[axis]).toBeLessThan(outer[axis])
      }
    }
  })

  it('三擊破壞，暫停時凍結倒數，45 秒後恢復滿血', () => {
    for (const hp of [2, 1, 0]) {
      expect(clock.hitCrate(...main)).toEqual({ id: 0, hp, maxHp: 3, broken: hp === 0 })
    }
    expect(clock.nearbyCrate(...main)).toBeNull()
    expect(clock.hitCrate(...main)).toBeNull()
    expect(clock.nearbyCrate(...small)?.hp).toBe(3)
    clock.update(0, false)
    for (let i = 1; i <= 500; i++) clock.update(i / 10, true)
    for (let i = 1; i <= 449; i++) clock.update(50 + i / 10, false)
    expect(clock.nearbyCrate(...main)).toBeNull()
    for (let i = 450; i <= 456; i++) clock.update(50 + i / 10, false)
    expect(clock.nearbyCrate(...main)).toMatchObject({ id: 0, hp: 3 })
    expect(clock.group.getObjectByName('wooden_crate_0')!.scale.x).toBe(1)
  })
})
