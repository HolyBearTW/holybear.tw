import { readFileSync } from 'node:fs'
import { Group, MathUtils } from 'three'
import { stripTypeScriptTypes } from 'node:module'
import { expect, it } from 'vitest'
import { addForestMagicLibrary, MAGIC_LIBRARY_CENTER as library } from '../.vitepress/theme/maplestory/components/forestMagicLibrary'
import { LOFT_BED, NIGHTSTAND } from '../.vitepress/theme/maplestory/components/forestLoftLayout'
import * as world from '../.vitepress/theme/maplestory/components/forestHenesysWorld'

const root = '.vitepress/theme/maplestory/'
const scene = readFileSync(root + 'components/forestScene.ts', 'utf8')
const vue = readFileSync(root + 'MapleForest.vue', 'utf8')

// Execute the actual movement closures without a WebGL renderer.
function compile(body: string, scope: Record<string, unknown>) {
  const js = stripTypeScriptTypes('function factory() {' + body + '}') + ' return factory()'
  return new Function(...Object.keys(scope), js)(...Object.values(scope))
}

function physics(magicLibrary: ReturnType<typeof addForestMagicLibrary>) {
  const empty = () => []
  const resolveCollision = (_px: number, _pz: number, x: number, z: number) => ({ x, z })
  return compile(
    scene.slice(scene.indexOf('  const NEAR_TREEHOUSES'), scene.indexOf('  const forestBridgeSurfaces')) +
    scene.slice(scene.indexOf('  const queryAllSurfaces'), scene.indexOf('  const resolveOpenWorldStep =')) +
    'return { CONNECTOR_DECKS, resolvePhysicalAt, nearDoorOpen, NEAR_TREEHOUSES, queryAllSurfaces, windmillCottages }', {
      library, magicLibrary, MathUtils, ...world, WALKABLE_DISTANT_HOUSES: [],
      deckHeight: () => -10, forestBridgeSurfaces: empty,
      bowmanSchool: { resolveCollision, getFloorHits: empty },
      townShops: { resolveCollision, getFloorHeightAt: () => null }, windmillCottages: { resolveCollision, cottages: [] },
      entrances: [{ nx: 0, nz: 1 }], wsAnchor: { doorX: 40, doorZ: 40 },
      weaponShop: { resolveCollision, isInside: () => false, getDoorOpen: () => 0 },
    })
}

it.for(['westLink', 'eastLink'])('walks all three %s lanes to Henesys and back', (key, { onTestFinished }) => {
  const model = addForestMagicLibrary(new Group())
  onTestFinished(() => model.dispose())
  const { CONNECTOR_DECKS, resolvePhysicalAt } = physics(model)
  const deck = CONNECTOR_DECKS.find((c: { key: string }) => c.key === key)
  const { ax, az, dx, dz } = deck
  const length = Math.hypot(dx, dz)
  for (const lat of [-.55, 0, .55]) {
    let x = ax + dx * .05 - lat * dz / length
    let z = az + dz * .05 + lat * dx / length
    let feet = deck.surface(x, z).y
    for (const target of [1.25, .05]) {
      const direction = target === 1.25 ? 1 : -1
      for (let remaining = 1.2 * length; remaining > 1e-8; remaining -= .08) {
        const offset = direction * Math.min(.08, remaining) / length
        const hit = resolvePhysicalAt(x, z, x + dx * offset, z + dz * offset, feet, true)
        const label = `lat=${lat} u=${deck.project(x, z)} toward ${target}`
        expect(hit.offCliff, label).toBe(false)
        expect(hit.bestSurf, label).toBeTruthy()
        expect(direction * ((hit.cx - x) * dx + (hit.cz - z) * dz) / length, label).toBeGreaterThan(0)
        x = hit.cx
        z = hit.cz
        feet = hit.bestSurf.y
      }
      expect(deck.project(x, z)).toBeCloseTo(target)
      if (target === 1.25) expect(feet).toBeCloseTo(world.sampleHenesysGroundWalkY(x, z))
    }
  }
})

it('blocks the library wall and closed leaves, then walks through and climbs past 19° onto the gallery', ({ onTestFinished }) => {
  const model = addForestMagicLibrary(new Group())
  onTestFinished(() => model.dispose())
  const { resolvePhysicalAt: step } = physics(model)
  const { x, y, z } = library
  let outside = x + 6.5
  for (let i = 0; i < 30; i++) outside = step(outside, z, outside - .05, z, y, false).cx
  expect(outside).toBeGreaterThan(x + 5.7)
  expect(step(6.87, z, 7.1, z, y, false).cx).toBeLessThan(7.1)
  model.update(0, 0, true, false, 0)
  let doorX = 6.87
  for (let i = 0; i < 30; i++) doorX = step(doorX, z, doorX + .05, z, y, false).cx
  expect(doorX).toBeCloseTo(8.37)
  for (let i = 0; i < 30; i++) doorX = step(doorX, z, doorX - .05, z, y, false).cx
  expect(doorX).toBeCloseTo(6.87)
  // Reading table and the telescope base occupy different floors.
  const table = step(x - 1.65, z - 1.68, x - 1.65, z - 1.76, y, false)
  expect(table.cz).toBeGreaterThan(z - 1.76)
  const telescope = step(x, z - 4.2, x, z - 4.28, y + 3.95, false)
  expect(telescope.cz).toBeCloseTo(z - 4.24)
  const point = (degrees: number) => [x + 4.69 * Math.cos(degrees * Math.PI / 180), z + 4.69 * Math.sin(degrees * Math.PI / 180)]
  let [px, pz] = point(128)
  let feet = y
  for (let angle = 127.5; angle >= 8; angle -= .5) {
    const [nx, nz] = point(angle)
    const hit = step(px, pz, nx, nz, feet, false)
    expect(Math.hypot(hit.cx - nx, hit.cz - nz), String(angle)).toBeLessThan(.01)
    expect(hit.bestSurf.y).toBeGreaterThanOrEqual(feet)
    px = hit.cx
    pz = hit.cz
    feet = hit.bestSurf.y
  }
  expect(feet).toBeCloseTo(4.25)
})

it('keeps both cabin walls solid and all three stair lanes clear through the left turn', ({ onTestFinished }) => {
  const model = addForestMagicLibrary(new Group())
  onTestFinished(() => model.dispose())
  const { resolvePhysicalAt: step, nearDoorOpen, NEAR_TREEHOUSES } = physics(model)
  expect(step(4.27, 5.55, 4.21, 5.55, -1.73, false).cx).toBeCloseTo(4.27)
  expect(step(0, 9.82, 0, 9.76, -1.73, false).cz).toBeCloseTo(9.82)
  expect(step(0, 2.3, 0, 2.4, -1.73, false).cz).toBeCloseTo(2.4)
  for (const [i, h] of NEAR_TREEHOUSES.entries()) {
    const pos = (r: number) => [h.wx + Math.sin(h.doorA) * r, h.wz + Math.cos(h.doorA) * r]
    const move = () => step(...pos(h.wallR + .19), ...pos(h.wallR + .14), h.y, false)
    expect(move().cz).toBeCloseTo(pos(h.wallR + .19)[1])
    nearDoorOpen[i] = 1
    expect(move().cz).toBeCloseTo(pos(h.wallR + .14)[1])
    expect(step(h.wx, h.wz, h.wx, h.wz, h.y, false).bestSurf.y).toBeCloseTo(h.baseY + .145 * h.scale)
  }
  const furniture = compile('return (prevX,prevZ,nextX,nextZ,feetY) => { const walk={feetY,airborne:false}, loftLift=3.18; ' +
    vue.slice(vue.indexOf('  const onLoft ='), vue.indexOf('\n', vue.indexOf('  const onLoft ='))) +
    vue.slice(vue.indexOf('  const prevCabinR ='), vue.indexOf('  // 門廊與支橋口')) +
    'return [nextX,nextZ] }', { LOFT_BED, NIGHTSTAND })
  for (const lane of [.98, 1.25, 1.52]) {
    let x = lane, z = 3.58, feet = -1.73
    for (let i = 0; i < 82; i++) {
      const nx = i < 72 ? x : x - .05
      const nz = i < 72 ? z + .05 : z
      const [tx, tz] = furniture(x, z, nx, nz, feet)
      const hit = step(x, z, tx, tz, feet, false)
      expect(hit.cx).toBeCloseTo(nx)
      expect(hit.cz).toBeCloseTo(nz)
      x = hit.cx
      z = hit.cz
      feet = hit.bestSurf.y
    }
    expect(feet).toBeCloseTo(1.45)
  }
})

it('uses current cottage coordinates and actual door opening for the threshold', ({ onTestFinished }) => {
  const model = addForestMagicLibrary(new Group())
  onTestFinished(() => model.dispose())
  const { queryAllSurfaces, windmillCottages } = physics(model)
  const state = { playerInside: true, doorOpen: true, openAmount: .4 }
  windmillCottages.cottages.push({
    state, doorWorld: { x: 20, z: 20 }, doorNormal: { x: 0, z: 1 }, doorHalfWidth: .5,
    interiorZones: [{ kind: 'circle', cx: 20, cz: 18.5, radius: 1 }], floorWorldY: 1, interiorEyeHeight: 1.12,
  })
  const room = (x: number, z: number) => queryAllSurfaces(x, z).find((h: { kind: string }) => h.kind === 'villageRoom')
  expect(room(20, 19.9)).toBeUndefined()
  state.openAmount = 1
  expect(room(20.4, 19.9)).toBeUndefined()
  expect(room(20, 20.1)).toBeUndefined()
  expect(room(20, 19.9)).toMatchObject({ y: 1, eyeOffset: 1.12 })
  state.playerInside = false
  expect(room(20, 19)).toBeDefined()
})

it('allows oblique forward movement on the east stairs and upper balcony only where intended', () => {
  const route = scene.slice(scene.indexOf('function routeDot'), scene.indexOf('type Shape ='))
  for (const prefix of ['const along = routeStep(forward, camYaw, tx, tz, west', 'const dir = routeStep(forward, -upperBalcony']) {
    const call = scene.slice(scene.indexOf(prefix)).split('\n')[0].split(' = ')[1]
    const camYaw = Math.acos(.25)
    const move = compile(route + 'return (east) => ' + call, {
      camYaw, forward: 1, tx: 0, tz: -1, west: false, lookX: 0, walk: { pan: 0 }, u: .5,
      upperBalcony: { pose: () => [0, 0, 0, -camYaw] },
    })
    expect(move(true)).toBeGreaterThan(0)
    if (prefix.includes('along')) expect(move(false)).toBe(0)
  }
})
