import { expect, it } from 'vitest'
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, Vector3 } from 'three'
import { addMonsters } from '../.vitepress/theme/maplestory/components/forestMonsters'

it('selects visible living monsters in world space on mirrored trail sections', () => {
  const scene = new Scene()
  const section = new Group()
  section.position.set(12, 4, -50)
  section.scale.x = -1
  scene.add(section)
  const mobs = addMonsters(scene, [section], () => {})
  mobs.move(1, 1)
  const mesh = section.children[0]
  const { x, y, z } = mesh.getWorldPosition(new Vector3())
  expect(mobs.freezeInRadius(x, z, 1, 1, y + 3)).toEqual([])
  section.visible = false
  expect(mobs.freezeInRadius(x, z, 1, 1)).toEqual([])
  section.visible = true
  const hits = mobs.freezeInRadius(x, z + 1, 1, 1, y)
  expect(hits).toEqual([{ id: expect.any(Number), x, y, z, radius: Math.abs(mesh.scale.x) / 2, zh: '斧木妖', en: 'Axe Stump' }])
  expect(mobs.isMonsterFrozen(hits[0].id)).toBe(true)
  expect(mobs.isMonsterFrozen(mesh)).toBe(true)
  expect(mobs.hunt(x, y, z, 1, 999)?.killed).toBe(true)
  expect(mobs.isMonsterFrozen(mesh)).toBe(false)
  expect(mobs.freezeInRadius(x, z, 1, 1)).toEqual([])
  mobs.dispose()
})

it('pauses patrol and animation independently, then resumes without jumping', () => {
  const scene = new Scene()
  const mobs = addMonsters(scene, [], () => {})
  mobs.light(true)
  mobs.move(0, 1)
  const mesh = scene.children[0] as Mesh<PlaneGeometry, MeshBasicMaterial>
  const position = mesh.position.clone()
  const uv = mesh.geometry.attributes.uv.array.slice()
  const outside = scene.children[2]
  const start = outside.position.clone()
  mobs.freezeInRadius(position.x, position.z, .5, .35)
  mobs.freezeInRadius(position.x, position.z, .5, .05)
  for (const t of [.1, .2, .3]) {
    mobs.move(t, 1)
    expect(mesh.position).toEqual(position)
    expect(mesh.geometry.attributes.uv.array).toEqual(uv)
    expect(mesh.material.color.getHex()).toBe(0x8be9ff)
  }
  expect(outside.position).not.toEqual(start)
  mobs.move(.4, 1)
  expect(mobs.isMonsterFrozen(0)).toBe(false)
  expect(mesh.position.x - position.x).toBeGreaterThan(0)
  expect(mesh.position.x - position.x).toBeLessThan(.1)
  expect(mesh.material.color.getHex()).toBe(0x8ca6cc)
  mobs.dispose()
})

it('suppresses contact and chase while allowing attacks and immediate thaw', () => {
  const scene = new Scene()
  const mobs = addMonsters(scene, [], () => {})
  mobs.move(1, 1)
  const mesh = scene.children[0] as Mesh<PlaneGeometry, MeshBasicMaterial>
  const position = mesh.position.clone()
  const { x, y, z } = position
  mobs.freezeInRadius(x, z, .5, 1)
  expect(mobs.nearby(x, y, z, .5, true)).toBeNull()
  expect(mobs.nearby(x, y, z, .5)).toBeTruthy()
  expect(mobs.hunt(x + .2, y, z, .5)?.killed).toBe(false)
  mobs.light(true)
  mobs.move(1.1, 1, { x: x + 2, y, z })
  expect(mesh.position).toEqual(position)
  expect(mesh.material.color.getHex()).toBe(0x8be9ff)
  mobs.clearFreeze()
  expect(mesh.material.color.getHex()).toBe(0x8ca6cc)
  expect(mobs.nearby(x, y, z, .5, true)).toBeTruthy()
  mobs.dispose()
})
