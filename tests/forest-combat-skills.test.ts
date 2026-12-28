import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InstancedMesh, Matrix4, Mesh, Points, RingGeometry } from 'three'
import { createForestCombatSkills } from '../.vitepress/theme/maplestory/components/forestCombatSkills'

describe('forest combat skills', () => {
  const origin = { x: 1, y: 2, z: 3 }
  const targets = Array.from({ length: 10 }, (_, x) => ({ x, y: .75, z: 4, radius: .6 }))
  let skills: ReturnType<typeof createForestCombatSkills>
  beforeEach(() => { skills = createForestCombatSkills() })
  afterEach(() => { skills.dispose() })

  function expectIdle() {
    skills.root.traverse(node => expect(node.visible).toBe(false))
    expect(skills.isIceFreezeActive()).toBe(false)
    expect(skills.isTempestActive()).toBe(false)
    expect(skills.getTempestCenter()).toBeNull()
  }

  it('starts hidden', expectIdle)

  it('expands the shockwave and freezes at most eight targets until expiry', () => {
    skills.triggerIceFreeze(origin, targets)
    expect(skills.isIceFreezeActive()).toBe(true)
    const pools = skills.root.children.filter(node => node instanceof InstancedMesh)
    expect(pools.map(pool => pool.count)).toEqual([8, 8])
    const matrix = new Matrix4()
    pools[0].getMatrixAt(7, matrix)
    expect(matrix.elements.slice(12, 15)).toEqual([7, .75, 4])
    expect(matrix.elements[0]).toBeGreaterThan(1)
    const wave = skills.root.children.find(node => node instanceof Mesh
      && node.geometry instanceof RingGeometry && node.scale.x === .6)!
    skills.update(.325)
    expect(wave.scale.x).toBeCloseTo(4.05)
    skills.update(.325)
    expect(wave.visible).toBe(false)
    skills.update(3.55)
    pools[0].getMatrixAt(0, matrix)
    expect(matrix.elements[0]).toBeLessThan(1)
    skills.update(.31)
    expectIdle()
  })

  it('sweeps, pauses, tracks, releases and expires', () => {
    skills.triggerHoyoungTempest(origin, Math.PI / 2)
    expect(skills.isTempestActive()).toBe(true)
    expect(skills.getTempestCenter()!.x).toBeCloseTo(3.6)
    skills.update(4, true)
    skills.update(1)
    expect(skills.getTempestCenter()!.x).toBeCloseTo(4.7)
    skills.setTempestTarget({ x: 0, y: 2, z: 10 })
    skills.update(.5)
    const { x, z } = skills.getTempestCenter()!
    expect(x).toBeGreaterThan(0)
    expect(x).toBeLessThan(4.7)
    expect(z).toBeGreaterThan(3)
    expect(z).toBeLessThan(10)
    skills.setTempestTarget()
    skills.update(.5)
    expect(skills.getTempestCenter()!.x).toBeCloseTo(x + .55)
    skills.update(1)
    expectIdle()
  })

  it('shares the draw budget and clears both effects immediately', () => {
    skills.triggerIceFreeze(origin, targets, 2)
    skills.triggerHoyoungTempest(origin, 0, 1)
    let draws = 0
    const counts: number[] = []
    skills.root.traverseVisible(node => {
      if (node instanceof Mesh || node instanceof Points) draws++
      if (node instanceof Points) counts.push(node.geometry.attributes.position.count)
    })
    expect(draws).toBeLessThanOrEqual(12)
    expect(counts.sort()).toEqual([24, 32])
    skills.update(1)
    expect(skills.isIceFreezeActive()).toBe(true)
    expect(skills.isTempestActive()).toBe(false)
    skills.triggerHoyoungTempest(origin, 0)
    skills.clear()
    expectIdle()
  })

  it('releases all buffers, materials and the shared texture', () => {
    const disposed = vi.fn()
    skills.root.traverse(node => {
      if (node instanceof Mesh || node instanceof Points) {
        node.geometry.addEventListener('dispose', disposed)
        node.material.addEventListener('dispose', disposed)
        if (node instanceof Points) node.material.map.addEventListener('dispose', disposed)
        if (node instanceof InstancedMesh) node.addEventListener('dispose', disposed)
      }
    })
    skills.dispose()
    expect(disposed).toHaveBeenCalledTimes(10 * 2 + 2 + 1)
    expectIdle()
  })
})
