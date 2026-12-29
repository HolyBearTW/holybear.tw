// @vitest-environment jsdom

import { Group } from 'three'
import { createApp, nextTick, ref } from 'vue'
import { expect, it, onTestFinished, vi } from 'vitest'
import MapleForest from '../.vitepress/theme/maplestory/MapleForest.vue'
import { addCabinDesk } from '../.vitepress/theme/maplestory/components/forestCabinDesk'
import { addCabinLounge } from '../.vitepress/theme/maplestory/components/forestCabinLounge'

const lang = ref('zh-TW')
vi.mock('vitepress', () => ({
  useData: () => ({ isDark: ref(false), lang }),
  useRoute: () => ({ path: '/' }),
}))
const buildForest = vi.hoisted(() => vi.fn())
vi.mock('../.vitepress/theme/maplestory/components/forestScene', () => ({ buildForest }))

// Mount the actual HUD and key listeners with the cabin's real interaction radii.
async function cabin() {
  vi.useFakeTimers()
  lang.value = 'zh-TW'
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: true }))
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const home = new Group()
  const desk = addCabinDesk(home)
  const sofa = addCabinLounge(home)
  context.mockReturnValue({ getExtension: () => null } as unknown as WebGL2RenderingContext)
  const noop = () => {}
  const none = () => null
  const scene = {
    draw: vi.fn(), palette: noop, resize: noop, dispose: noop, resetOrbitYaw: noop,
    setCameraMode: vi.fn(), setActiveCharacter: vi.fn(), setWalkMarker: vi.fn(),
    isNearDeskChair: desk.isNearDeskChair, setSittingDesk: vi.fn(desk.setActive),
    triggerDeskType: vi.fn(desk.triggerTypePulse),
    isNearSofa: sofa.isNearSofa, setSittingSofa: vi.fn(sofa.setActive),
    isNearHearth: vi.fn(() => false), isHearthFrozen: vi.fn(() => false),
    stokeHearth: vi.fn(() => ({ stoked: true, reignitedFromFreeze: true })),
    isInHearthFire: none, isNearWardrobe: none, isNearLoftBed: none, isNearTelescope: none,
    nearbyDoor: () => -1, getNearbyLadder: none, getNearbyNpc: none, HENESYS_STOPS: [],
    nearbyMonster: none, nearbyCrate: none, nearbyShopCrate: none, nearbyOutdoorPotion: none,
    castIceFreeze: vi.fn(), huntMonster: vi.fn(), triggerPlayerAttack: vi.fn(),
    setPlayerAnkleCharm: noop, setPlayerShowWeapon: noop, setPlayerOutfit: noop,
    setPlayerVariantMode: noop, setPlayerBodyType: noop, setPlayerWeapon: noop,
    setHoyoungShowWeapon: noop, setHoyoungOutfit: noop, setHoyoungBodyType: noop,
    setHoyoungMode: noop, setHolyBearMode: noop, setHolyBearDown: noop, setHoyoungDown: noop,
    setPeacefulMode: noop, setCompanionCombatHandler: noop, setCompanionBoss: noop,
    getCompanionPosition: none, clearCombatSkills: noop,
  }
  buildForest.mockReturnValue(scene)
  document.body.innerHTML = '<div id="maple-scene-host"></div><div id="app"></div>'
  const app = createApp(MapleForest, { henesys: false })
  app.provide('mapleForestControls', ref(null))
  const vm = app.mount('#app')
  onTestFinished(() => {
    app.unmount()
    desk.dispose()
    sofa.dispose()
    document.body.replaceChildren()
    localStorage.clear()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
  await vi.advanceTimersByTimeAsync(40)
  await vi.dynamicImportSettled()
  const dialog = document.querySelector('dialog')!
  dialog.showModal = () => { dialog.open = true }
  document.querySelector<HTMLButtonElement>('.forest-enter')!.click()
  await nextTick()

  // Seed player position and health without a WebGL renderer or a walk across the map.
  const { setupState: state } = vm.$ as typeof vm.$ & { setupState: {
    walk: { x: number; z: number; vx: number; vz: number; airborne: boolean }
    x: number; y: number; targetX: number; targetY: number
    injuries: number; hoyoungInjuries: number; currentHearts: number; hoyoungCurrentHearts: number
    autoWalkTarget: { x: number; z: number } | null; canAutoWalk: boolean
    refresh(): void; draw(now: number): void; castSkill(): void; huntNearby(): void; triggerJump(): void
  } }
  async function standAt(x: number, z: number) {
    Object.assign(state.walk, { x, z })
    state.refresh()
    await nextTick()
  }
  async function key(code: string) {
    const event = new KeyboardEvent('keydown', { code, cancelable: true })
    window.dispatchEvent(event)
    await nextTick()
    return event
  }
  const actions = () => Array.from(dialog.querySelectorAll<HTMLButtonElement>('.forest-actions button'))
  const action = (label: string) => actions().find(button => button.textContent.includes(label))!
  const toast = () => dialog.querySelector('.forest-toast')?.textContent
  return { scene, state, dialog, standAt, key, actions, action, toast }
}

it('gives E to the closest seat, keeps both clickable and prioritizes breaking the ice', async () => {
  const p = await cabin()
  const shortcut = () => p.actions().filter(button => button.getAttribute('aria-keyshortcuts') === 'E')
  await p.standAt(-1.1, 5.35)
  expect(shortcut()).toEqual([p.action('坐上電腦椅')])
  expect(p.action('坐上電腦椅').textContent).toContain('· E')
  expect(p.action('坐沙發').textContent).not.toContain('· E')
  await p.key('KeyE')
  expect(p.scene.setSittingDesk).toHaveBeenCalledWith(true)
  await p.key('Space')
  p.action('坐沙發').click()
  expect(p.scene.setSittingSofa).toHaveBeenCalledWith(true)
  await p.key('Space')

  await p.standAt(-.9, 5.96)
  expect(shortcut()).toEqual([p.action('坐沙發')])
  expect(p.action('坐上電腦椅').textContent).not.toContain('· E')
  await p.key('KeyE')
  expect(p.scene.setSittingSofa).toHaveBeenLastCalledWith(true)
  await p.key('KeyE')
  p.action('坐上電腦椅').click()
  expect(p.scene.setSittingDesk).toHaveBeenLastCalledWith(true)
  await p.key('KeyE')

  await p.standAt(-.85, 6.56)
  expect(p.action('坐上電腦椅')).toBeUndefined()
  expect(shortcut()).toEqual([p.action('坐沙發')])
  p.scene.isNearHearth.mockReturnValue(true)
  p.scene.isHearthFrozen.mockReturnValue(true)
  await p.standAt(-1.1, 5.35)
  expect(shortcut()).toEqual([p.action('破冰點火')])
  await p.key('KeyE')
  expect(p.scene.stokeHearth).toHaveBeenCalledOnce()
})

it('types and changes views by keyboard or button without leaving the chair', async () => {
  const p = await cabin()
  await p.standAt(-1.1, 4.55)
  expect(p.action('坐沙發')).toBeUndefined()
  await p.key('KeyE')
  expect(p.toast()).toContain('坐上電腦椅')
  expect(p.actions()).toHaveLength(3)
  await p.key('KeyV')
  expect(p.scene.setCameraMode).toHaveBeenLastCalledWith('first')
  for (const line of ['holybear.tw', 'BOSS 攻略表', '方塊機率表', '鍵盤聲', '虎影探頭', 'holybear.tw']) {
    await p.key('KeyX')
    expect(p.toast()).toContain(line)
  }
  expect(p.scene.triggerDeskType).toHaveBeenCalledTimes(6)
  p.action('第三人稱視角').click()
  await nextTick()
  expect(p.scene.setCameraMode).toHaveBeenLastCalledWith('third')
  p.action('敲鍵盤打字').click()
  expect(p.scene.triggerDeskType).toHaveBeenCalledTimes(7)
  expect(p.scene.setSittingDesk).toHaveBeenCalledExactlyOnceWith(true)
  p.action('起身離開').click()
  expect(p.scene.setSittingDesk).toHaveBeenLastCalledWith(false)
})

it('lets Hoyoung type in English with HolyBear looking over his shoulder', async () => {
  const p = await cabin()
  lang.value = 'en'
  await p.standAt(-1.1, 4.55)
  await p.key('Tab')
  await p.key('KeyE')
  expect(p.toast()).toContain('Press X')
  for (const line of ['holybear.tw', 'BOSS', 'Cube odds', 'keys', 'HolyBear']) {
    await p.key('KeyX')
    expect(p.toast()).toContain(line)
  }
  expect(p.scene.triggerDeskType).toHaveBeenCalledTimes(5)
})

it('heals half a heart per hero every 2.2 seconds, caps health and stops on stand or teleport', async () => {
  const p = await cabin()
  await p.standAt(-1.1, 4.55)
  p.state.injuries = .75
  p.state.hoyoungInjuries = 2
  const hearts = () => [p.state.currentHearts, p.state.hoyoungCurrentHearts]
  await p.key('KeyE')
  vi.advanceTimersByTime(2199)
  expect(hearts()).toEqual([1.25, 2])
  vi.advanceTimersByTime(1)
  expect(hearts()).toEqual([1.75, 2.5])
  vi.advanceTimersByTime(2200)
  expect(hearts()).toEqual([2, 3])
  await p.key('Space')
  vi.advanceTimersByTime(2200)
  expect(hearts()).toEqual([2, 3])
  await p.key('KeyE')
  p.dialog.querySelector<HTMLButtonElement>('.places button')!.click()
  expect(p.scene.setSittingDesk).toHaveBeenLastCalledWith(false)
  vi.advanceTimersByTime(4400)
  expect(hearts()).toEqual([2, 3])
})

it('stops walking, hides movement controls and blocks attacks, skills, jumping and swapping', async () => {
  const p = await cabin()
  await p.standAt(-1.1, 4.55)
  p.state.autoWalkTarget = { x: 0, z: 3 }
  p.state.walk.vz = 2
  await p.key('KeyE')
  expect(p.scene.setWalkMarker).toHaveBeenCalledWith(null)
  expect(p.state.canAutoWalk).toBe(false)
  expect(p.dialog.querySelector<HTMLElement>('.forest-dpad')!.style.display).toBe('none')
  expect(p.dialog.querySelector('.forest-pad-actions')).toBeNull()
  expect(p.dialog.querySelector<HTMLButtonElement>('[aria-keyshortcuts="Tab"]')!.disabled).toBe(true)
  await p.key('Tab')
  await p.key('KeyZ')
  p.state.castSkill()
  p.state.huntNearby()
  p.state.triggerJump()
  p.state.draw(performance.now() + 80)
  expect(p.scene.setActiveCharacter).not.toHaveBeenCalled()
  expect(p.scene.castIceFreeze).not.toHaveBeenCalled()
  expect(p.scene.huntMonster).not.toHaveBeenCalled()
  expect(p.state.walk).toMatchObject({ x: -1.1, z: 4.55, vx: 0, vz: 0, airborne: false })
})

it('consumes each stand-up key and restores the original position and facing without jumping', async () => {
  const p = await cabin()
  await p.standAt(-1.1, 4.55)
  p.state.x = p.state.targetX = 1.24
  p.state.y = p.state.targetY = -.22
  for (const code of ['Space', 'KeyE', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'Escape']) {
    await p.key('KeyE')
    expect(p.scene.setSittingDesk).toHaveBeenLastCalledWith(true)
    Object.assign(p.state.walk, { x: -2, z: 5 })
    expect((await p.key(code)).defaultPrevented).toBe(true)
    expect(p.scene.setSittingDesk).toHaveBeenLastCalledWith(false)
    expect(p.state.walk).toMatchObject({ x: -1.1, z: 4.55, vx: 0, vz: 0, airborne: false })
    expect(p.scene.draw.mock.lastCall!.slice(1, 3)).toEqual([1.24, -.22])
  }
})
