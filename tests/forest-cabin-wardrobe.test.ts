import { Box3, Group, Mesh, Vector3 } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { addCabinWardrobe, LOFT_WARDROBE, LOFT_WARDROBE_SCALE } from '../.vitepress/theme/maplestory/components/forestCabinWardrobe'

describe('loft wardrobe', () => {
  it('fits on the loft clear of the bookshelf and stair railing', () => {
    const { x, y, z, yaw } = LOFT_WARDROBE
    expect(LOFT_WARDROBE).toEqual({ x: 1.96, y: 1.45, z: 7.12, yaw: -2.28 })
    expect(LOFT_WARDROBE_SCALE).toBe(.88)
    const wardrobe = addCabinWardrobe(new Group())
    const { root } = wardrobe
    expect(root.position.toArray()).toEqual([x, y, z])
    expect(root.rotation.y).toBe(yaw)
    expect(root.children.length).toBeLessThanOrEqual(12)
    root.rotation.y = 0
    const bounds = new Box3().setFromObject(root)
    expect(bounds.min.y).toBeCloseTo(1.45)
    const size = bounds.getSize(new Vector3())
    expect(size.x).toBeCloseTo(.86 * LOFT_WARDROBE_SCALE)
    expect(size.y).toBeCloseTo(1.48 * LOFT_WARDROBE_SCALE)
    expect(size.z).toBeCloseTo(.42 * LOFT_WARDROBE_SCALE)
    root.rotation.y = yaw
    for (const dx of [bounds.min.x - x, bounds.max.x - x]) {
      for (const dz of [bounds.min.z - z, bounds.max.z - z]) {
        const px = x + dx * Math.cos(yaw) + dz * Math.sin(yaw)
        const pz = z - dx * Math.sin(yaw) + dz * Math.cos(yaw)
        expect(Math.hypot(px, pz - 5.55)).toBeLessThan(2.98)
        expect(pz).toBeGreaterThan(6.35)
        // Separating axis along the wardrobe width, nearest shelf post corner.
        expect((px - 1.648) * Math.cos(yaw) - (pz - 7.54) * Math.sin(yaw)).toBeLessThan(0)
      }
    }
    wardrobe.dispose()
  })

  it('requires a visible cabin, indoor loft height and horizontal proximity', () => {
    const cabin = new Group()
    const { isNearWardrobe, dispose } = addCabinWardrobe(cabin)
    expect(isNearWardrobe(1.2, 1.45, 6.8)).toBe(true)
    expect(isNearWardrobe(1.2, 1.05, 6.8)).toBe(true)
    expect(isNearWardrobe(1.2, 2.4, 6.8)).toBe(true)
    expect(isNearWardrobe(1.2, 2.41, 6.8)).toBe(false)
    expect(isNearWardrobe(1.2, -1.73, 6.8)).toBe(false)
    expect(isNearWardrobe(4, 1.45, 6.8, 5)).toBe(false)
    expect(isNearWardrobe(1.2, 1.45, 8.6)).toBe(false)
    expect(isNearWardrobe(-2.4, 1.45, 6.8)).toBe(false)
    expect(isNearWardrobe(1.2, 1.45, 6.8, .5)).toBe(false)
    cabin.visible = false
    expect(isNearWardrobe(1.2, 1.45, 6.8)).toBe(false)
    dispose()
  })

  it('detaches and releases every shared resource once', () => {
    const cabin = new Group()
    const { root, dispose } = addCabinWardrobe(cabin)
    const resources = new Set(root.children.flatMap(child =>
      child instanceof Mesh ? [child.geometry, child.material] : []))
    const spies = [...resources].map(resource => vi.spyOn(resource, 'dispose'))
    expect(dispose).not.toThrow()
    expect(cabin.children).toHaveLength(0)
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1)
  })
})
