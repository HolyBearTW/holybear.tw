import { Scene } from 'three'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { addBowmanSchool } from '../.vitepress/theme/maplestory/components/forestBowmanSchool'
import { addHenesysTownShops } from '../.vitepress/theme/maplestory/components/forestHenesysTownShops'
import { HENESYS_BUILDINGS as B, sampleHenesysGroundY } from '../.vitepress/theme/maplestory/components/forestHenesysWorld'
import { addForestMagicLibrary, MAGIC_LIBRARY_CENTER } from '../.vitepress/theme/maplestory/components/forestMagicLibrary'
import { createForestNavigation, createNpcLookup } from '../.vitepress/theme/maplestory/components/forestScene'
import { buildDefaultHenesysNpcPlacements } from '../.vitepress/theme/maplestory/components/forestTownNpcs'
import { addWeaponShopV3 } from '../.vitepress/theme/maplestory/components/forestWeaponShopV3'
import { addWindmillCottages } from '../.vitepress/theme/maplestory/components/forestWindmillCottages'

const placements = buildDefaultHenesysNpcPlacements(B)
const scene = new Scene()
let lookup: ReturnType<typeof createNpcLookup>
let outdoor: typeof lookup
let athena: ReturnType<ReturnType<typeof addBowmanSchool>['getAthenaWorldPos']>
const buildings: { dispose(): void }[] = []

beforeAll(() => {
  const weapon = addWeaponShopV3(scene, B.weaponShop)
  const shops = addHenesysTownShops(scene, { getGroundY: sampleHenesysGroundY })
  const cottages = addWindmillCottages(scene, {
    windmill: B.windmill,
    houses: (['orange', 'yellow', 'blue', 'halfTimber'] as const).map(variant => ({ ...B[variant], variant })),
  })
  const library = addForestMagicLibrary(scene)
  const school = addBowmanSchool(scene, { getGroundY: sampleHenesysGroundY })
  athena = school.getAthenaWorldPos()
  const handles = [weapon, shops, cottages, library, school] as const
  buildings.push(...handles)
  const navigation = createForestNavigation()
  lookup = createNpcLookup(navigation, placements, ...handles)
  // No outdoor speaker in the current roster. Move one outside the orange cottage.
  outdoor = createNpcLookup(navigation, [
    { ...placements[0], x: B.orange.x + 2.2, y: B.orange.y, z: B.orange.z },
    { ...placements[1], x: 3.9, y: B.cabin.y, z: B.cabin.z },
    { ...placements[2], x: -6.9, y: 2.08, z: .45 },
  ], ...handles)
  const inside = vi.spyOn(weapon, 'isInside')
  lookup(100, 0, 100)
  expect(inside).not.toHaveBeenCalled()
  inside.mockRestore()
}, 30000)

afterAll(() => { for (const building of buildings) building.dispose() })

const homes = {
  blacksmith: B.weaponShop, chiefStan: B.orange, mrsMingMing: B.orange,
  potionClerk: B.potionShop, bigHeadward: B.hairSalon, nursePretty: B.beautyShop, fmGuide: B.freeMarket,
}

it.each(placements)('isolates $id from the nearest exterior wall', npc => {
  const home = homes[npc.kind]
  const dx = npc.x - home.x, dz = npc.z - home.z
  const scale = (home.wallR + .1) / Math.hypot(dx, dz)
  const x = home.x + dx * scale, z = home.z + dz * scale
  expect(Math.hypot(x - npc.x, z - npc.z)).toBeLessThan(3.6)
  expect(lookup(npc.x + .3 * Math.sin(npc.baseYaw), npc.y, npc.z + .3 * Math.cos(npc.baseYaw))?.id).toBe(npc.id)
  expect(lookup(x, npc.y, z)).toBeNull()
  expect(lookup(npc.x, npc.y + 1.36, npc.z)).toBeNull()
})

it('keeps Grendel on the library ground floor', () => {
  const { x, y, z } = MAGIC_LIBRARY_CENTER
  expect(lookup(x + 2, y + .28, z)?.id).toBe('npc-grendel')
  expect(lookup(x + 6.2, y + .28, z)).toBeNull()
  expect(lookup(x + 2.79, y + 3.95, z)).toBeNull()
})

it('keeps Athena upstairs and inside the school', () => {
  const { x, y, z } = athena
  const dx = x - B.bowmanSchool.x, dz = z - B.bowmanSchool.z
  expect(lookup(x - dx * .3, y, z - dz * .3)?.id).toBe('athena')
  expect(lookup(x + dx * 1.7, y, z + dz * 1.7)).toBeNull()
  expect(lookup(x, y - 2.35, z)).toBeNull()
  expect(lookup(x, y - 1.36, z)).toBeNull()
})

it('allows conversation through the permanently open market arch', () => {
  const { x, y, z, yaw } = B.freeMarket
  expect(lookup(x + 3.3 * Math.sin(yaw), y, z + 3.3 * Math.cos(yaw))?.kind).toBe('fmGuide')
})

it('blocks an outdoor speaker from inside the cottage', () => {
  const { x, y, z } = B.orange
  expect(outdoor(x + 2.5, y, z)?.id).toBe(placements[0].id)
  expect(outdoor(x + 1, y, z)).toBeNull()
})

it('isolates the cabin and near treehouse interiors from their outdoor speakers', () => {
  expect(outdoor(4, B.cabin.y, B.cabin.z)?.id).toBe(placements[1].id)
  expect(outdoor(3, B.cabin.y, B.cabin.z)).toBeNull()
  expect(outdoor(-6.8, 2.08, .45)?.id).toBe(placements[2].id)
  expect(outdoor(-5.38, 2.08, .45)).toBeNull()
})
