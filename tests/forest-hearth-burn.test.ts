import { stripTypeScriptTypes } from 'node:module'
import { Group, MathUtils, Texture, TextureLoader } from 'three'
import { computed, ref, shallowReactive, watch } from 'vue'
import { expect, it, onTestFinished, vi } from 'vitest'
import forest from '../.vitepress/theme/maplestory/MapleForest.vue?raw'
import { addCabinAppliances } from '../.vitepress/theme/maplestory/components/forestCabinAppliances'
import { resolveCabinFurnitureCollision } from '../.vitepress/theme/maplestory/components/forestCabinCollision'
import { addCabinLounge } from '../.vitepress/theme/maplestory/components/forestCabinLounge'
import { FOREST_FPS, forestSampleMs } from '../.vitepress/theme/maplestory/components/forestGovernor'
import { isInConnectorMouth, nearestHenesysStopIndex } from '../.vitepress/theme/maplestory/components/forestHenesysWorld'
import { createForestNavigation } from '../.vitepress/theme/maplestory/components/forestScene'
import sceneSource from '../.vitepress/theme/maplestory/components/forestScene.ts?raw'

// Run the real scene physics, hearth bindings and SFC input/frame loop without WebGL.
const simulation = stripTypeScriptTypes(`
  function setup() {
    const empty = () => [], none = () => null, noop = () => {}
    const library = { x: 40, z: 40 }, wsAnchor = { doorX: 40, doorZ: 40 }
    const bowmanSchool = { getFloorHits: empty, isInside: () => false }, magicLibrary = { getFloorHits: empty }
    const weaponShop = { isInside: () => false, getDoorOpen: () => 0 }, townShops = { getFloorHeightAt: none }
    const windmillCottages = { cottages: [] }, entrances = [{ ...wsAnchor, nx: 0, nz: 1 }]
    const WALKABLE_DISTANT_HOUSES = [], nearestDoor = none, manuallyClosed = null
    const playerPose = { airborne: false }, leaderGroundY = 1.45, hasChristmasTree = false
    ${sceneSource.slice(sceneSource.indexOf('  const queryAllSurfaces ='), sceneSource.indexOf('  const nearestDoor ='))}
    const sceneApi = {
      ${sceneSource.slice(sceneSource.indexOf('    isNearHearth: cabinAppliances'), sceneSource.indexOf('    nearbyShopCrate: weaponShop'))}
      resolveOpenWorldStep, queryAllSurfaces, draw: (t) => cabinAppliances.update(t, false),
      castIceFreeze: () => ({ bossFrozen: false }), damageMonstersInRadius: empty,
      castHoyoungTempest: noop, getTempestCenter: none, clearCombatSkills: noop,
      setHolyBearDown: noop, setHoyoungDown: noop, setActiveCharacter: noop, setCompanionBoss: noop,
      nearbyMonster: none, getCompanionPosition: none, bossAt: none, lethalAt: none,
      nearbyDoor: () => -1, getNearbyLadder: none, getNearbyNpc: none, isNearTelescope: none,
      nearbyCrate: none, nearbyOutdoorPotion: none, nearbyShopCrate: none, isNearSofa: lounge.isNearSofa,
      isNearWardrobe: none, isNearLoftBed: none, resize: noop, palette: noop,
    }
    const isDark = ref(false), lang = ref('zh-TW'), defineProps = () => ({}), defineEmits = () => noop
    const ArrowLeft = null, ArrowUp = null, ArrowRight = null, ArrowDown = null
    const HTMLElement = class {}, HTMLInputElement = HTMLElement, HTMLTextAreaElement = HTMLElement, HTMLSelectElement = HTMLElement
    const document = { hidden: false }, requestAnimationFrame = () => 1, cancelAnimationFrame = noop
    const innerWidth = 800, innerHeight = 600, scrollTarget = 0
    let scrollCurrent = 0
    ${forest.slice(forest.indexOf('const en = computed'), forest.indexOf('const places = ref'))}
    scene = sceneApi
    motion = { matches: false }
    exploring.value = available.value = true
    draw(performance.now())
    return { walk, hearthFrozen, currentHearts, hoyoungCurrentHearts, walkState, gameOverMeta, defeatedBy,
      activeCharacter, passThroughMobs, toastText, lightHurt, playerShowWeapon, hoyoungOutfit, tigerMode,
      lang, draw, retryWalk, resolveCompanionSpot, playerPose, scene, nearSofa, hearthShortcut,
      key: (code, shiftKey = false) => press({ code, shiftKey, preventDefault: noop }),
      face: (yaw) => { x = targetX = yaw },
    }
  }
`)

function cabin() {
  vi.useFakeTimers()
  vi.advanceTimersByTime(1)
  const homeCabin = new Group()
  const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
  const cabinAppliances = addCabinAppliances(homeCabin)
  load.mockRestore()
  const lounge = addCabinLounge(homeCabin)
  onTestFinished(() => {
    lounge.dispose()
    cabinAppliances.dispose()
    vi.useRealTimers()
  })
  const audio = { unlock: vi.fn(), update: vi.fn(), playStoke: vi.fn() }
  const bindings = {
    ...createForestNavigation(), MathUtils, isInConnectorMouth, nearestHenesysStopIndex,
    homeCabin, cabinAppliances, lounge, resolveCabinFurnitureCollision, createHearthAudio: () => audio,
    computed, ref, shallowReactive, watch, FOREST_FPS, forestSampleMs,
  }
  const game = new Function(...Object.keys(bindings), simulation + 'return setup()')(...Object.values(bindings))
  function advance(ms: number, frameMs = 20) {
    for (let elapsed = 0; elapsed < ms; elapsed += frameMs) {
      vi.advanceTimersByTime(Math.min(ms - elapsed, frameMs))
      game.draw(performance.now())
    }
  }
  return { ...game, audio, advance }
}

const fire = { x: 2.02, z: 7.16 }

it('freezes the hearth with Z, silences it and gives one cold toast per entry until E relights it', () => {
  const p = cabin()
  Object.assign(p.walk, { x: .2, z: 5.5 })
  p.playerShowWeapon.value = false
  p.key('KeyZ')
  expect(p.scene.isHearthFrozen()).toBe(false)
  p.playerShowWeapon.value = true
  p.key('KeyZ')
  expect(p.scene.getHearthFreezeRemaining()).toBe(25)
  expect(p.toastText.value).toContain('虎影打哆嗦')
  expect(p.audio.update).toHaveBeenLastCalledWith(expect.any(Number), 99, false, 0)
  Object.assign(p.walk, fire)
  p.advance(100)
  expect(p.toastText.value).toContain('完全不燙')
  p.advance(7100)
  expect(p.toastText.value).toBe('')
  expect(p.currentHearts.value).toBe(2)
  expect(p.hearthFrozen.value).toBe(true)
  expect(p.audio.update).toHaveBeenLastCalledWith(expect.any(Number), 99, false, 0)
  p.key('KeyZ')
  p.advance(20)
  expect(p.toastText.value).toContain('寒霜延長')
  expect(p.scene.getHearthFreezeRemaining()).toBeCloseTo(24.98)
  p.key('KeyE')
  expect(p.toastText.value).toContain('敲碎寒霜')
  expect(p.audio.playStoke).toHaveBeenCalledOnce()
  expect(p.hearthFrozen.value).toBe(false)
  p.advance(260)
  expect(p.audio.update.mock.lastCall?.[2]).toBe(true)
  expect(p.currentHearts.value).toBe(1.5)
  p.advance(560)
  expect(p.currentHearts.value).toBe(1)
})

it('runs from the living room into the fire and burns through Safe Walk without relaying', () => {
  const p = cabin()
  expect(p.passThroughMobs.value).toBe(true)
  Object.assign(p.walk, { x: .65, z: 6.2 })
  p.face(Math.PI - Math.atan2(fire.x - p.walk.x, fire.z - p.walk.z))
  p.key('KeyW', true)
  p.advance(400, 80)
  expect(p.walk.x).toBeCloseTo(fire.x, 1)
  expect(p.walk.z).toBeCloseTo(fire.z, 1)
  p.advance(200)
  expect(p.currentHearts.value).toBe(1.5)
  expect(p.lightHurt.value).toBe(true)
  expect(p.walkState.value).toBe('hurt')
  p.advance(600)
  expect(p.walkState.value).toBe('ready')
  expect(p.currentHearts.value).toBe(1.5)
  p.advance(300)
  expect(p.currentHearts.value).toBe(1)
  p.advance(1700)
  expect(p.currentHearts.value).toBe(0)
  expect(p.hoyoungCurrentHearts.value).toBe(4)
  expect(p.activeCharacter.value).toBe('holybear')
  expect(p.walkState.value).toBe('defeated')
  expect(p.defeatedBy.value).toMatchObject({ skillKind: 'hearthBurn', victim: 'holybear' })
  expect(p.gameOverMeta.value).toMatchObject({ theme: 'amber', eyebrow: 'TOASTED ALIVE · 烤焦出爐' })
  expect(p.gameOverMeta.value.quote).toContain('炭烤小熊')
  p.retryWalk()
  expect(p.scene.isInHearthFire(p.walk.x, p.walk.feetY, p.walk.z)).toBe(false)
  Object.assign(p.walk, fire)
  p.advance(240)
  expect(p.currentHearts.value).toBe(2)
  p.advance(20)
  expect(p.currentHearts.value).toBe(1.5)
})

it('prioritizes E to relight a frozen hearth where the sofa and hearth ranges overlap', () => {
  const p = cabin()
  Object.assign(p.walk, { x: .3, z: 6.5 })
  p.advance(20)
  expect(p.nearSofa.value).toBe(true)
  expect(p.hearthShortcut.value).toBe(false)
  p.key('KeyZ')
  expect(p.hearthShortcut.value).toBe(true)
  p.key('KeyE')
  expect(p.hearthFrozen.value).toBe(false)
  expect(p.hearthShortcut.value).toBe(false)
})

it('resets the first burn delay on exit and never freezes the hearth from the loft', () => {
  const p = cabin()
  Object.assign(p.walk, fire)
  p.advance(220)
  Object.assign(p.walk, { x: .65, z: 6.2 })
  p.advance(40)
  Object.assign(p.walk, fire)
  p.advance(240)
  expect(p.currentHearts.value).toBe(2)
  p.advance(20)
  expect(p.currentHearts.value).toBe(1.5)
  Object.assign(p.walk, { x: .2, z: 6.7, feetY: 1.45 })
  p.key('KeyZ')
  expect(p.scene.isHearthFrozen()).toBe(false)
})

it('lets Hoyoung fan a lit hearth and preserves the outfit-specific defeat even with a living partner', () => {
  const p = cabin()
  Object.assign(p.walk, fire)
  p.key('Tab')
  p.hoyoungOutfit.value = 'whiteBriefs'
  p.key('KeyZ')
  expect(p.toastText.value).toContain('捲雲暴風')
  expect(p.scene.getHearthStokeLevel()).toBe(1)
  p.advance(820)
  expect(p.hoyoungCurrentHearts.value).toBe(3)
  expect(p.toastText.value).toContain('純白三角褲')
  p.advance(3400)
  expect(p.defeatedBy.value).toMatchObject({ skillKind: 'hearthBurn', victim: 'hoyoung', bothBoxers: true })
  expect(p.gameOverMeta.value.quote).toContain('純白三角褲')
  expect(p.gameOverMeta.value.cause).toContain('炭烤老虎')
  p.lang.value = 'en'
  expect(p.gameOverMeta.value.quote).toContain('white briefs')
  expect(p.gameOverMeta.value.tip).toContain('Polar Freeze')
})

it('keeps a frozen fire safe through Nimbus Tempest and resumes damage after natural thaw', () => {
  const p = cabin()
  Object.assign(p.walk, fire)
  p.tigerMode.value = { id: 'lounge' }
  p.key('KeyZ')
  expect(p.toastText.value).toContain('25 秒後融化')
  p.key('Tab')
  p.key('KeyZ')
  p.advance(25000, 40)
  expect(p.hoyoungCurrentHearts.value).toBe(4)
  p.advance(260)
  expect(p.hearthFrozen.value).toBe(false)
  expect(p.hoyoungCurrentHearts.value).toBe(3.5)
})

it('keeps the companion clear of the sofa and bed and on the loft when the leader jumps', () => {
  const p = cabin()
  for (const [x, z, y] of [[-1.54, 6.76, -1.73], [-1.2, 6.87, 1.45]]) {
    const leader = { x: -.2, z: 6.5, feetY: y, yaw: 0 }
    const spot = p.resolveCompanionSpot(leader, x, z)
    expect(spot.y).toBe(y)
    expect(Math.hypot(spot.x - x, spot.z - z)).toBeGreaterThan(.4)
    expect(resolveCabinFurnitureCollision(spot.x, spot.z, y)).toEqual([spot.x, spot.z])
    if (y > 0) {
      p.playerPose.airborne = true
      leader.feetY += 1.1
      expect(p.resolveCompanionSpot(leader, x, z)).toEqual(spot)
    }
  }
})

it('blocks the large furniture on both floors and slides diagonally along the bed', () => {
  const p = cabin()
  for (const [x, z, y] of [
    [-1.54, 6.76, -1.73], [-.41, 6.74, -1.73], [-2.6, 4.74, -1.73], [0, 8.2, -1.73],
    [2.66, 5.76, -1.73], [1.26, 7.71, -1.73], [2.52, 6.27, -1.73],
    [-1.2, 6.87, 1.45], [-.46, 7.42, 1.45], [1.96, 7.12, 1.45], [-2.42, 6.95, 1.45],
  ]) {
    const step = p.scene.resolveOpenWorldStep(x, z, x, z, y)
    expect(Math.hypot(step.x - x, step.z - z), `${x},${z} at ${y}`).toBeGreaterThan(.12)
  }
  Object.assign(p.walk, { x: -.2, z: 6.25, feetY: 1.45 })
  p.face(-3 * Math.PI / 4)
  p.key('KeyW')
  p.advance(340)
  expect(p.walk.x).toBeCloseTo(-.55)
  expect(p.walk.z).toBeGreaterThan(6.8)
  expect(p.walk.feetY).toBe(1.45)
})
