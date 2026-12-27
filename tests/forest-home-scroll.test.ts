import { Box3, InstancedMesh, Matrix4, Scene, Texture, TextureLoader } from 'three'
import { addBridges } from '../.vitepress/theme/maplestory/components/forestBridges'
import { addForestSky } from '../.vitepress/theme/maplestory/components/forestSky'
import { addFoliageUpgrade } from '../.vitepress/theme/maplestory/components/forestFoliageUpgrade'
import { expect, it, vi } from 'vitest'
import { computeBackdropCameraPose as pose } from '../.vitepress/theme/maplestory/components/forestScene'
import { HENESYS_BUILDINGS, HENESYS_LAYOUT } from '../.vitepress/theme/maplestory/components/forestHenesysWorld'
import { addAncientTrees, treeHouseClearance } from '../.vitepress/theme/maplestory/components/forestTrees'
import { deckHeight } from '../.vitepress/theme/maplestory/components/forestTrail'

it('preserves the original framing, parallax and bob at zero', () => {
  const bob = Math.sin(.35) * .08
  for (const [aspect, center] of [[2, 0], [.6, 6.6]]) {
    expect(pose(false, aspect, 1, -1, 1)).toEqual({
      position: [center + 1.45, 2.2 - .68 + bob, 14.75],
      target: [center + .36, 2.45 + .48, 0],
    })
  }
  const { position, target } = HENESYS_LAYOUT.southView
  expect(pose(true, 2, 0, 0, 0)).toEqual({ position, target })
})

it.each([false, true])('clamps and eases the entire track (south=%s)', south => {
  const at = (p: number) => pose(south, 1.3, .4, -.2, 1, p)
  expect(at(-1)).toEqual(at(0))
  expect(at(2)).toEqual(at(1))
  expect(at(1).position[2]).toBeCloseTo(south ? 3.38 : 6.8)
  let previous = at(0)
  for (let i = 1; i <= 100; i++) {
    const current = at(i / 100)
    expect([...current.position, ...current.target].every(Number.isFinite)).toBe(true)
    const dz = (current.position[2] - previous.position[2]) * (south ? 1 : -1)
    expect(dz).toBeGreaterThan(0)
    expect(dz).toBeLessThan(i === 1 || i === 100 ? .003 : .12)
    expect(Math.hypot(...current.position.map((v, j) => v - previous.position[j]))).toBeLessThan(.14)
    previous = current
  }
})

it('clears forest exclusion volumes, deck and visible village footprints at pointer extremes', () => {
  let gap = Infinity
  for (const aspect of [.6, 1.25, 2]) for (const x of [-1, 0, 1]) for (const y of [-1, 1]) {
    for (let i = 0; i <= 200; i++) {
      const p = i / 200
      const [fx, fy, fz] = pose(false, aspect, x, y, -Math.PI / .7, p).position
      gap = Math.min(gap, treeHouseClearance(fx, fy, fz), fy - deckHeight(fz))
      const [sx, , sz] = pose(true, aspect, x, y, 0, p).position
      for (const building of Object.values(HENESYS_BUILDINGS)) {
        // The cabin is hidden in both backdrop views.
        if (building !== HENESYS_BUILDINGS.cabin)
          gap = Math.min(gap, Math.hypot(sx - building.x, sz - building.z) - building.footprintR)
      }
    }
  }
  expect(gap).toBeGreaterThan(.5)
})

it('keeps the nearest forest camera ahead of bridge posts, trees and windblown leaves', ({ onTestFinished }) => {
  const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
  const scene = new Scene()
  const sky = addForestSky(new Scene(), { tier: 'low' })
  const trees = addAncientTrees(scene, sky.uniforms)
  let front = -Infinity
  const bridges = addBridges((_, __, x, y, z, w, h, d) => {
    front = Math.max(front, z + Math.hypot(w, h, d) / 2)
  }, undefined, scene)
  front = Math.max(front, new Box3().setFromObject(scene, true).max.z)
  const leaves = addFoliageUpgrade(scene, { tier: 'high', ancientCrowns: trees.crownSpecs })
  onTestFinished(() => {
    leaves.dispose()
    bridges()
    trees.dispose()
    sky.dispose()
    load.mockRestore()
  })
  scene.updateMatrixWorld(true)
  const matrix = new Matrix4()
  for (const name of ['forestCanopyA', 'forestCanopyB', 'forestCrownA', 'forestCrownB']) {
    const mesh = scene.getObjectByName(name) as InstancedMesh
    mesh.geometry.computeBoundingBox()
    const foliage = mesh.geometry.getAttribute('aFoliage')
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      const box = mesh.geometry.boundingBox!.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld))
      front = Math.max(front, box.max.z + 1.3 * 2.8 * foliage.getY(i))
    }
  }
  expect(front).toBeLessThan(pose(false, 2, 0, 0, 0, 1).position[2] - .5)
})
