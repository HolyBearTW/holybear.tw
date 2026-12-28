import { Group, InstancedMesh, Matrix4, Points, Vector3, type BufferGeometry, type MeshBasicMaterial, type PointsMaterial } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { addCabinNewYear, isNewYearSeason } from '../.vitepress/theme/maplestory/components/forestCabinNewYear'

describe('cabin New Year', () => {
  it('uses Taiwan midnight boundaries and mounts nothing outside the season', () => {
    expect(isNewYearSeason(Date.parse('2026-12-28T15:59:59Z'))).toBe(false)
    expect(isNewYearSeason(Date.parse('2026-12-28T16:00:00Z'))).toBe(true)
    expect(isNewYearSeason(Date.parse('2027-01-03T15:59:59Z'))).toBe(true)
    expect(isNewYearSeason(Date.parse('2027-01-03T16:00:00Z'))).toBe(false)
    vi.spyOn(Date, 'now').mockReturnValueOnce(Date.UTC(2027, 5, 1))
    const parent = new Group()
    const handle = addCabinNewYear(parent)
    vi.restoreAllMocks()
    handle.update(1, false)
    expect(parent.children).toHaveLength(0)
    handle.dispose()
  })

  it('hangs pairs of bulbs from 12 wires clear of the rear loft furniture', () => {
    const parent = new Group()
    const handle = addCabinNewYear(parent, true)
    expect(parent.getObjectByName('nyConfetti')).toBeUndefined()
    for (const name of ['nyBanners', 'nyBalloons', 'nyPennants', 'nyPartyHat'])
      expect(parent.getObjectByName(name)).toBeDefined()
    const bulbs = parent.getObjectByName('loftFairyCurtain') as InstancedMesh<BufferGeometry, MeshBasicMaterial>
    const wires = parent.getObjectByName('loftFairyWires') as InstancedMesh
    expect(bulbs).toBeInstanceOf(InstancedMesh)
    expect(bulbs.count).toBe(24)
    const matrix = new Matrix4()
    let bulbIndex = 0
    for (let i = 0; i < wires.count; i++) {
      wires.getMatrixAt(i, matrix)
      const top = new Vector3(0, -0.5, 0).applyMatrix4(matrix)
      const end = new Vector3(0, 0.5, 0).applyMatrix4(matrix)
      if (top.y - end.y < 0.22) continue
      expect(top.y - end.y).toBeLessThanOrEqual(0.52)
      expect(end.z).toBeLessThan(5.55)
      expect(end.x).toBeGreaterThan(-1.5)
      expect(Math.hypot(end.x, end.z - 5.55)).toBeCloseTo(2.546)
      for (const fraction of [0.48, 1]) {
        bulbs.getMatrixAt(bulbIndex++, matrix)
        const pos = new Vector3().setFromMatrixPosition(matrix)
        expect(pos.distanceTo(top.clone().lerp(end, fraction))).toBeLessThan(1e-5)
      }
    }
    expect(bulbIndex).toBe(bulbs.count)
    handle.dispose()
  })

  it('animates two distant bursts and lights, freezes both, then releases resources once', () => {
    const parent = new Group()
    const handle = addCabinNewYear(parent, true)
    const show = parent.getObjectByName('newYearFireworks') as Points<BufferGeometry, PointsMaterial>
    const bulbs = parent.getObjectByName('loftFairyCurtain') as InstancedMesh<BufferGeometry, MeshBasicMaterial>
    const wires = parent.getObjectByName('loftFairyWires') as InstancedMesh
    expect(show).toBeInstanceOf(Points)
    const pos = show.geometry.getAttribute('position')
    const tint = show.geometry.getAttribute('color')
    expect(pos.count).toBe(96)
    const state = () => [pos.array.slice(), tint.array.slice(), bulbs.instanceColor!.array.slice()]
    const before = state()
    handle.update(0.75, false)
    const after = state()
    after.forEach((values, i) => expect(values).not.toEqual(before[i]))
    handle.update(2, true)
    expect(state()).toEqual(after)

    let nearest = Infinity
    for (let step = 0; step < 144; step++) {
      handle.update(step / 10, false)
      for (let i = 0; i < pos.count; i++)
        nearest = Math.min(nearest, Math.hypot(pos.getX(i), pos.getZ(i) - 5.55))
    }
    expect(nearest).toBeGreaterThan(14)
    const resources = [show.geometry, show.material, show.material.map!, bulbs, bulbs.geometry, bulbs.material, wires, wires.geometry]
    const disposals = resources.map(resource => vi.spyOn(resource, 'dispose'))
    handle.dispose()
    handle.dispose()
    expect(parent.children).toHaveLength(0)
    for (const spy of disposals) expect(spy).toHaveBeenCalledTimes(1)
  })
})
