import { Box3, DataTexture, Group, Mesh, MeshStandardMaterial, Vector3, type BufferGeometry } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { addBowmanSchool } from '../.vitepress/theme/maplestory/components/forestBowmanSchool'
import { addHenesysTownShops } from '../.vitepress/theme/maplestory/components/forestHenesysTownShops'
import { createNpc3DModel, type Npc3DKind } from '../.vitepress/theme/maplestory/components/forestNpcModels'
import {
  addTownNpcs, buildDefaultHenesysNpcPlacements, TOWN_NPC_CATALOG,
} from '../.vitepress/theme/maplestory/components/forestTownNpcs'

const kinds: Npc3DKind[] = [
  'grendel', 'athena', 'elfMerchant', 'blacksmith', 'chiefStan',
  'mrsMingMing', 'potionClerk', 'bigHeadward', 'nursePretty', 'fmGuide',
]

describe('forest NPC models in Node without a DOM', () => {
  it.each(kinds)('%s has volume, grounded feet, independent motion and owned PBR resources', (kind) => {
    const model = createNpc3DModel(kind)
    const { group, headPivot, headTopY } = model
    const box = new Box3().setFromObject(group, true)
    expect(box.min.y).toBeCloseTo(0, 6)
    expect(box.max.y).toBeCloseTo(headTopY, 6)
    expect(box.max.z - box.min.z).toBeGreaterThan(headTopY * .3)
    expect(headTopY).toBeGreaterThanOrEqual(1.44)
    expect(headTopY).toBeLessThanOrEqual(1.85)

    const resources = new Set<BufferGeometry | MeshStandardMaterial | DataTexture>()
    group.traverse(node => {
      if (!(node instanceof Mesh)) return
      expect(node.material).toBeInstanceOf(MeshStandardMaterial)
      resources.add(node.geometry)
      resources.add(node.material)
    })
    const face = headPivot.getObjectByName('face') as Mesh<BufferGeometry, MeshStandardMaterial>
    expect(face.material.map).toBeInstanceOf(DataTexture)
    resources.add(face.material.map as DataTexture)
    const disposals = [...resources].map(resource => vi.spyOn(resource, 'dispose'))

    model.update(1, 1 / 60, false, true, 1, -.15)
    expect(face.material.emissiveIntensity).toBeGreaterThan(0)
    expect(headPivot.rotation.y).toBeGreaterThan(0)
    expect(headPivot.rotation.y).toBeLessThan(.65)
    expect(headPivot.rotation.x).toBeLessThan(0)
    expect(new Box3().setFromObject(group, true).min.y).toBeCloseTo(0, 6)
    const rotation = headPivot.rotation.clone()
    model.update(2, .1, true, false, -1)
    expect(headPivot.rotation.equals(rotation)).toBe(true)
    expect(face.material.emissiveIntensity).toBe(0)
    model.dispose()
    for (const dispose of disposals) expect(dispose).toHaveBeenCalledTimes(1)
  })

  it('scales a counter merchant from the floor and animates the floating crystal separately', () => {
    const merchant = createNpc3DModel('elfMerchant', { height: 1.12, bustOnly: true })
    const box = new Box3().setFromObject(merchant.group, true)
    expect(box.min.y).toBeCloseTo(0)
    expect(box.max.y).toBeCloseTo(1.12)
    merchant.dispose()

    const wizard = createNpc3DModel('grendel')
    const orb = wizard.group.getObjectByName('crystalOrb')!
    const startY = orb.position.y
    wizard.update(1, .1, false, false)
    expect(orb.rotation.y).toBeGreaterThan(0)
    expect(orb.position.y).not.toBe(startY)
    wizard.dispose()
  })

  it('grounds Athena at her dialogue anchor and turns her head independently of the nameplate', () => {
    const scene = new Group()
    const school = addBowmanSchool(scene)
    const model = scene.getObjectByName('npc_3d_athena')!
    const pivot = model.parent!
    const head = model.getObjectByName('head')!
    const plate = scene.getObjectByName('npc_athena_plate')!
    const face = head.getObjectByName('face') as Mesh<BufferGeometry, MeshStandardMaterial>
    const dispose = vi.spyOn(face.material.map!, 'dispose')
    const { x, y, z } = school.getAthenaWorldPos()
    expect(model.getWorldPosition(new Vector3()).distanceTo(new Vector3(x, y, z))).toBeCloseTo(0)
    const box = new Box3().setFromObject(model, true)
    expect(box.min.y).toBeCloseTo(y, 6)
    expect(box.max.z - box.min.z).toBeGreaterThan(.5)
    expect(plate.getWorldPosition(new Vector3()).y).toBeCloseTo(box.max.y + .16)

    const camera = pivot.localToWorld(new Vector3(2, 2, 0))
    for (let i = 0; i < 90; i++) school.update(i / 60, 1 / 60, false, false, 0, camera)
    expect(pivot.rotation.y).toBeCloseTo(.55, 3)
    expect(head.rotation.y).toBeGreaterThan(.4)
    expect(head.rotation.x).toBeLessThan(0)
    const toCamera = camera.clone().sub(plate.getWorldPosition(new Vector3())).normalize()
    expect(plate.getWorldDirection(new Vector3()).dot(toCamera)).toBeCloseTo(1)
    const rotation = head.rotation.clone()
    school.update(2, .1, true, true, 1, { x, y, z })
    expect(head.rotation.equals(rotation)).toBe(true)
    expect(face.material.emissiveIntensity).toBeGreaterThan(0)
    school.update(3, .1, false, false, 0, { x: 200, y, z })
    expect(scene.getObjectByName('bowman_school_interior_details')!.visible).toBe(false)
    expect(head.rotation.equals(rotation)).toBe(true)
    school.dispose()
    school.dispose()
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(scene.children).toHaveLength(0)
  })

  it('fits all four 3D merchants under the awnings and animates only the visible market', () => {
    const scene = new Group()
    const shops = addHenesysTownShops(scene, { specOverrides: { freeMarket: { x: 0, y: 0, z: 0, yaw: 0 } } })
    const interior = scene.getObjectByName('free_market_interior')!
    const merchants = interior.children.filter(child => child.name.startsWith('fm_elf_'))
    expect(merchants).toHaveLength(4)
    const floorY = .16
    const camera = new Vector3(0, 1.5, 0)
    shops.update(1, .1, false, true, 1, camera)
    const checks = merchants.map(merchant => {
      const head = merchant.getObjectByName('head')!
      const face = head.getObjectByName('face') as Mesh<BufferGeometry, MeshStandardMaterial>
      const box = new Box3().setFromObject(merchant, true)
      expect(merchant.getWorldDirection(new Vector3()).x).toBeCloseTo(-Math.sign(merchant.position.x))
      expect(box.max.x - box.min.x).toBeGreaterThan(.4)
      expect(box.max.y - floorY).toBeLessThan(1.667)
      for (const name of ['leftHand', 'rightHand']) {
        const hand = new Box3().setFromObject(merchant.getObjectByName(name)!, true)
        expect(hand.min.y - floorY).toBeGreaterThan(.72)
      }
      expect(head.rotation.x).toBeGreaterThan(0)
      expect(face.material.emissiveIntensity).toBeGreaterThan(0)
      return { head, pitch: head.rotation.x, face, dispose: vi.spyOn(face.material.map!, 'dispose') }
    })
    shops.update(2, .1, false, false, 0, new Vector3(100, 1, 0))
    expect(interior.visible).toBe(false)
    for (const { head, pitch, face } of checks) {
      expect(head.rotation.x).toBe(pitch)
      expect(face.material.emissiveIntensity).toBeGreaterThan(0)
    }
    shops.update(3, .1, true, false, 0, camera)
    for (const { head, pitch, face } of checks) {
      expect(head.rotation.x).toBe(pitch)
      expect(face.material.emissiveIntensity).toBe(0)
    }
    shops.dispose()
    shops.dispose()
    for (const { dispose } of checks) expect(dispose).toHaveBeenCalledTimes(1)
    expect(scene.children).toHaveLength(0)
  })

  it('keeps town portraits, ground shadows and camera-facing labels independent of the body', () => {
    const anchor = { x: 2, y: 3, z: 4, yaw: 0 }
    const placements = buildDefaultHenesysNpcPlacements({
      weaponShop: anchor, chiefHouse: anchor, potionShop: anchor, hairSalon: anchor,
      beautyShop: anchor, freeMarket: anchor,
    })
    const scene = new Group()
    const town = addTownNpcs(scene, placements)
    expect(placements).toHaveLength(7)
    for (const { id, kind, height } of placements) {
      expect(TOWN_NPC_CATALOG[kind].url).toContain('.webp')
      expect(town.group.getObjectByName('npc_3d_' + kind)).toBeDefined()
      expect(town.group.getObjectByName('town_npc_shadow_' + id)).toBeDefined()
      expect(town.group.getObjectByName('town_npc_plate_' + id)!.position.y).toBeCloseTo(height! + .16)
    }
    const { id, x, y, z } = placements[0]
    const root = town.group.getObjectByName('town_npc_' + id)!
    const body = root.getObjectByName('town_npc_pivot_' + id)!
    const head = root.getObjectByName('head')!
    const plate = root.getObjectByName('town_npc_plate_' + id)!
    const camera = new Vector3(x + 2, y + 2, z)
    for (let i = 0; i < 90; i++) town.update(i / 60, false, false, camera)
    expect(body.rotation.y).toBeCloseTo(.55, 3)
    expect(head.rotation.y).toBeCloseTo(.55, 3)
    const toCamera = camera.clone().sub(plate.getWorldPosition(new Vector3())).normalize()
    expect(plate.getWorldDirection(new Vector3()).dot(toCamera)).toBeCloseTo(1)
    camera.set(x, y + 1, z - 2)
    for (let i = 90; i < 180; i++) town.update(i / 60, false, true, camera)
    expect(body.rotation.y).toBeCloseTo(0, 3)
    expect(head.rotation.y).toBeCloseTo(0, 3)
    expect(plate.getWorldDirection(new Vector3()).z).toBeLessThan(-.9)
    town.update(4, false, true, { x: 200, y, z })
    expect(root.visible).toBe(false)
    town.update(5, false, true, camera)
    expect(root.visible).toBe(true)
    town.dispose()
    expect(scene.children).toHaveLength(0)
  })
})
