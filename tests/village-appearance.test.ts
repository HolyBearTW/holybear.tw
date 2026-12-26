// @vitest-environment jsdom

import { compile, createApp, h, inject, nextTick, ref } from 'vue'
import { useDark } from '@vueuse/core'
import { getBackgroundThemeSelection, selectBackgroundTheme } from '../.vitepress/theme/background/themes'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { loadConfigFromFile, transformWithOxc } from 'vite'
import { compileScript, compileStyle, parse } from 'vue/compiler-sfc'
import { readFileSync } from 'node:fs'
import { MANUAL_APPEARANCE_KEY, resolveVillageAppearance } from '../.vitepress/theme/background/villageAppearance'
import MapleForest from '../.vitepress/theme/maplestory/MapleForest.vue'

vi.mock('vitepress', () => ({
  useData: () => ({ isDark: inject('forestDark'), lang: ref('zh-TW') }),
  useRoute: () => ({ path: '/' }),
}))
const palette = vi.fn()
vi.mock('../.vitepress/theme/maplestory/components/forestScene', () => ({
  buildForest: () => ({
    palette, resize() {}, draw() {}, dispose() {},
    nearbyDoor: () => -1, getNearbyLadder: () => null, HENESYS_STOPS: [], villageClimbs: [],
  }),
}))

const at = (hour: number, minute = 0) => new Date(2027, 0, 5, hour, minute)
const appearance = 'vitepress-theme-appearance'
const restore = 'holybear-halloween-appearance-restore'
const migration = 'holybear-appearance-default-migration'

describe.each(['mapleforest', 'henesys', 'uponthesky'])('%s', theme => {
  it.each([
    [5, 59, true], [6, 0, false], [18, 29, false], [18, 30, true],
  ] as const)('follows local time at %i:%i', (hour, minute, dark) => {
    expect(resolveVillageAppearance(theme, 'auto', at(hour, minute), false)).toBe(dark)
  })

  it.each(['auto', 'rain', 'snow', 'blizzard', 'invalid', null])('uses the clock for %s', weather => {
    expect(resolveVillageAppearance(theme, weather, at(12), false)).toBe(false)
    expect(resolveVillageAppearance(theme, weather, at(22), false)).toBe(true)
  })

  it.each(['sunny', 'sunset', 'clear', 'starry'])('handles fixed forest weather %s', weather => {
    for (const hour of [0, 12]) {
      expect(resolveVillageAppearance(theme, weather, at(hour), false)).toBe(theme === 'uponthesky' ? hour === 0 : weather === 'starry')
    }
  })
})

it.each(['none', 'sunsetskycity', 'gridscan', 'aurora'])('only resets %s to light when leaving a village', theme => {
  expect(resolveVillageAppearance(theme, 'starry', at(22), false)).toBeNull()
  expect(resolveVillageAppearance(theme, 'starry', at(22), false, true)).toBe(false)
  expect(resolveVillageAppearance(theme, 'sunny', at(12), true, true)).toBeNull()
})

it('never overrides a manual selection or the Halloween lock', () => {
  for (const theme of ['mapleforest', 'henesys', 'none', 'uponthesky']) {
    for (const weather of ['starry', 'auto', 'sunny']) {
      for (const hour of [0, 12]) {
        expect(resolveVillageAppearance(theme, weather, at(hour), true)).toBeNull()
      }
    }
  }
  expect(resolveVillageAppearance('halloween', 'sunny', at(12), false, true)).toBeNull()
})

const loaded = await loadConfigFromFile({ command: 'serve', mode: 'test' }, '.vitepress/config.mts')
const head = loaded!.config.head as [string, Record<string, string>, string][]
const boot = head.find(tag => tag[1]?.id === 'holy-bear-boot-script')![2]!

function storage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  }
}

function openPage(local: ReturnType<typeof storage> | null, hour: number, hash = '', weather: string | null = null, minute = 0, reduced = true) {
  const darkChanges: boolean[] = []
  const preloads: string[] = []
  const sessionReads: string[] = []
  const root = {
    dataset: {} as Record<string, string>,
    classList: {
      toggle(name: string, value: boolean) {
        if (name === 'dark') darkChanges.push(value)
      },
    },
  }
  const context = {
    Date: class extends Date {
      constructor() { super(at(hour, minute)) }
      static now() { return at(hour, minute).getTime() }
    },
    get localStorage() {
      if (!local) throw new Error('blocked')
      return local
    },
    get sessionStorage() {
      if (!local) throw new Error('blocked')
      return { getItem(key: string) {
        sessionReads.push(key)
        return key === 'hb-forest-weather' ? weather : null
      } }
    },
    document: {
      documentElement: root, addEventListener() {}, createElement: () => ({}),
      head: {
        appendChild(link: HTMLLinkElement) {
          if (link.rel === 'preload' && link.as === 'image') preloads.push(link.href)
        },
      },
    },
    navigator: {},
    window: {
      location: { hash, pathname: '/docs/' },
      matchMedia: (query: string) => ({ matches: reduced && query.includes('reduced-motion') }),
      addEventListener() {}, requestAnimationFrame() {}, setTimeout() {},
    },
  }
  runInNewContext(boot, context)
  return { theme: root.dataset.backgroundTheme, darkChanges, preloads, sessionReads }
}

describe('serialized VitePress head', () => {
  it('sets the initial palette once before the loading style, including hash overrides and saved themes', () => {
    expect(head.find(tag => tag[0] === 'script')?.[2]).toBe(boot)
    expect(head.findIndex(tag => tag[2] === boot)).toBeLessThan(head.findIndex(tag => tag[1]?.id === 'holy-bear-boot-style'))
    const local = storage()
    expect(openPage(local, 12, '#theme-henesys', 'starry')).toMatchObject({ theme: 'henesys', darkChanges: [true] })
    expect(local.getItem(appearance)).toBe('dark')
    expect(openPage(local, 23, '', 'sunset')).toMatchObject({ theme: 'henesys', darkChanges: [false] })
    expect(local.getItem(appearance)).toBe('light')
    expect(local.getItem(MANUAL_APPEARANCE_KEY)).toBeNull()
  })

  it('paints uponthesky once at each boundary without reading forest weather, including reloads', () => {
    const local = storage()
    for (const [hour, minute, dark] of [[18, 29, false], [18, 30, true], [5, 59, true], [6, 0, false]] as const) {
      const hash = hour === 18 && minute === 29 ? '#theme-uponthesky' : ''
      const page = openPage(local, hour, hash, dark ? 'sunny' : 'starry', minute)
      expect(page.theme).toBe('uponthesky')
      expect(page.darkChanges).toEqual([dark])
      expect(page.sessionReads).not.toContain('hb-forest-weather')
      expect(local.getItem(appearance)).toBe(dark ? 'dark' : 'light')
      expect(local.getItem(MANUAL_APPEARANCE_KEY)).toBeNull()
    }
  })

  it.each(['mapleforest', 'henesys'])('preloads only the active %s still images with reduced motion', theme => {
    const hash = '#theme-' + theme
    const day = [
      '/themes/upon-the-sky/floating-islands-day.webp',
      '/themes/upon-the-sky/back/grassySoil-1.png',
      '/themes/upon-the-sky/ship-still-day.webp',
    ]
    const night = [
      '/themes/upon-the-sky/floating-islands-night.webp',
      '/themes/upon-the-sky/night/moon.png',
      '/themes/upon-the-sky/ship-still-night.webp',
    ]
    expect(openPage(storage(), 12, hash, null, 0, false).preloads).toEqual([...day, '/themes/upon-the-sky/ship-frames-day.webp'])
    expect(openPage(storage(), 22, hash, null, 0, false).preloads).toEqual([...night, '/themes/upon-the-sky/ship-frames-night.webp'])
    expect(openPage(storage(), 12, hash).preloads).toEqual(day)
    expect(openPage(storage(), 22, hash).preloads).toEqual(night)
    expect(openPage(storage(), 12, hash, 'starry').preloads).toEqual(night)
    expect(openPage(storage(), 22, hash, 'sunny').preloads).toEqual(day)
  })

  it('keeps the sunsetskycity intro preloads', () => {
    expect(openPage(storage(), 12, '#theme-sunsetskycity').preloads).toEqual([
      '/themes/sunset-sky-city/intro-clouds.webp',
      '/themes/sunset-sky-city/intro-cloud-band.webp',
    ])
  })

  it.each([null, 'light', 'auto'])('keeps %s automatic across a night, a reload and sunrise', saved => {
    const local = storage()
    local.setItem(migration, 'light-default-v2')
    if (saved) local.setItem(appearance, saved)
    for (const hour of [22, 2, 6]) {
      expect(openPage(local, hour).darkChanges).toEqual([hour !== 6])
      expect(local.getItem(appearance)).toBe(hour === 6 ? 'light' : 'dark')
      expect(local.getItem(MANUAL_APPEARANCE_KEY)).toBeNull()
    }
    openPage(local, 23)
    expect(openPage(local, 23, '#theme-gridscan').darkChanges).toEqual([false])
  })

  it.each([null, 'light-default-v2'])('migrates an existing dark preference once (prior migration %s)', version => {
    const local = storage()
    if (version) local.setItem(migration, version)
    local.setItem(appearance, 'dark')
    expect(openPage(local, 12).darkChanges).toEqual([true])
    expect(local.getItem(MANUAL_APPEARANCE_KEY)).toBe('1')
    expect(openPage(local, 12, '#theme-henesys', 'sunny').darkChanges).toEqual([true])
  })

  it('does not mistake a Halloween lock for manual dark and re-evaluates the village on exit', () => {
    const local = storage()
    local.setItem(appearance, 'dark')
    local.setItem(restore, JSON.stringify({ hasValue: true, value: 'light', wasDark: false }))
    expect(openPage(local, 12, '#theme-halloween').darkChanges).toEqual([true])
    expect(openPage(local, 21, '#theme-henesys').darkChanges).toEqual([true])
    expect(local.getItem(restore)).toBeNull()
    openPage(local, 22, '#theme-halloween')
    expect(openPage(local, 12, '#theme-mapleforest').darkChanges).toEqual([false])
    expect(local.getItem(MANUAL_APPEARANCE_KEY)).toBeNull()
  })

  it.each(['mapleforest', 'henesys', 'uponthesky'])('returns to light immediately from %s through Halloween to none', theme => {
    const local = storage()
    expect(openPage(local, 23, '#theme-' + theme).darkChanges).toEqual([true])
    expect(openPage(local, 23, '#theme-halloween').darkChanges).toEqual([true])
    expect(openPage(local, 23, '#theme-none').darkChanges).toEqual([false])
    expect(local.getItem(appearance)).toBe('light')
    expect(local.getItem(restore)).toBeNull()
    expect(local.getItem(MANUAL_APPEARANCE_KEY)).toBeNull()
  })

  it.each(['henesys', 'uponthesky'])('restores manual light on %s after Halloween even at night', theme => {
    const local = storage()
    local.setItem(appearance, 'light')
    local.setItem(MANUAL_APPEARANCE_KEY, '1')
    expect(openPage(local, 22, '#theme-halloween').darkChanges).toEqual([true])
    expect(openPage(local, 22, '#theme-' + theme, 'starry').darkChanges).toEqual([false])
    expect(local.getItem(appearance)).toBe('light')
    expect(local.getItem(restore)).toBeNull()
  })

  it('runs without a DOM or access to browser storage', () => {
    expect(() => runInNewContext(boot, {})).not.toThrow()
    expect(openPage(null, 23, '#theme-henesys').darkChanges).toEqual([true])
    expect(openPage(null, 23, '#theme-uponthesky').darkChanges).toEqual([true])
    expect(openPage(null, 12, '#theme-mapleforest').darkChanges).toEqual([false])
    expect(openPage(null, 12, '#theme-halloween').darkChanges).toEqual([true])
  })
})

async function mountLayout(initialTheme?: string, now = at(18, 29)) {
  let isDark!: ReturnType<typeof useDark>
  // Mount the real AUTO template and script setup without the rest of the page.
  const source = readFileSync('.vitepress/theme/MyCustomLayout.vue', 'utf8')
  const { descriptor } = parse(source)
  const ast = compileScript(descriptor, { id: 'layout' }).scriptSetupAst!
  const start = ast.findLast(node => node.type === 'ImportDeclaration')!.end!
  const { code } = await transformWithOxc(descriptor.scriptSetup!.content.slice(start), 'MyCustomLayout.ts')
  const bindings = {
    ...await import('vue'),
    ...await import('../.vitepress/theme/background/themes'),
    resolveVillageAppearance, MANUAL_APPEARANCE_KEY,
    useData: () => ({ isDark, page: { value: {} }, lang: { value: 'zh-TW' } }),
    useRoute: () => ({ path: '/' }), useAuthors: () => ({ isEnglish: ref(false) }), useButtonGlass() {},
  }
  const setup = new Function(...Object.keys(bindings), code + '\nreturn { autoAppearanceTargets, autoAppearanceLabel, manualAppearance, toggleAutoAppearance }')
  const teleport = descriptor.template!.content.match(/<Teleport\b[^>]*>[\s\S]*?<\/Teleport>/)![0]
  vi.useFakeTimers()
  vi.setSystemTime(now)
  if (initialTheme) {
    getBackgroundThemeSelection()
    selectBackgroundTheme(initialTheme, false)
  }
  vi.stubGlobal('__GIT_COMMIT_HASH__', 'test')
  vi.stubGlobal('__GIT_COMMIT_DATE__', 'test')
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduced-motion'), addEventListener() {}, removeEventListener() {},
  }))
  const button = {
    setup() {
      const toggle = inject<() => void>('toggle-appearance')!
      return () => h('button', { onClick: toggle })
    },
  }
  const Layout = {
    setup: () => setup(...Object.values(bindings)),
    components: { AppearanceSwitch: button },
    render: compile('<AppearanceSwitch />' + teleport),
  }
  const page = {
    setup() {
      isDark = useDark({ storageKey: appearance })
      return () => h(Layout)
    },
  }
  let app = createApp(page)
  const host = document.createElement('div')
  const nav = document.createElement('header')
  nav.className = 'VPNav'
  nav.innerHTML = '<div class="VPNavAppearance VPNavBarAppearance"></div>'
  document.body.append(nav)
  const weather = (detail: string) => window.dispatchEvent(new CustomEvent('holybear-forest-weather', { detail }))
  onTestFinished(() => {
    app.unmount()
    nav.remove()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    localStorage.clear()
    sessionStorage.clear()
  })
  app.mount(host)
  return {
    host, weather, nav,
    get isDark() { return isDark },
    reload() {
      app.unmount()
      app = createApp(page)
      app.mount(host)
    },
  }
}

async function mountForest(theme: 'mapleforest' | 'henesys', now: Date) {
  const { host, isDark, nav } = await mountLayout(theme, now)
  const target = document.createElement('div')
  target.id = 'maple-scene-host'
  document.body.append(target)
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue({ getExtension: () => null } as WebGL2RenderingContext)
  const forest = createApp(MapleForest, { henesys: theme === 'henesys' })
  forest.provide('mapleForestControls', ref(null))
  forest.provide('forestDark', isDark)
  const controls = document.createElement('div')
  onTestFinished(() => {
    forest.unmount()
    target.remove()
    context.mockRestore()
  })
  palette.mockClear()
  forest.mount(controls)
  await vi.advanceTimersByTimeAsync(40)
  await vi.dynamicImportSettled()
  controls.querySelector<HTMLButtonElement>('.forest-toggle')!.click()
  await nextTick()
  const select = controls.querySelector('select')!
  return {
    isDark, select, auto: nav.querySelector<HTMLButtonElement>('.hb-nav-auto-btn')!,
    async choose(value: string) {
      select.value = value
      select.dispatchEvent(new Event('change'))
      await nextTick()
    },
    async toggle() {
      palette.mockClear()
      host.querySelector('button')!.click()
      await nextTick()
      expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBe('1')
    },
  }
}

it('mounts AUTO only for the two villages, including menus created after mount', async () => {
  const { nav } = await mountLayout('none')
  const screen = document.createElement('div')
  screen.className = 'VPNavAppearance VPNavScreenAppearance'
  for (const theme of ['mapleforest', 'uponthesky', 'sunsetskycity', 'henesys', 'gridscan', 'halloween', 'none']) {
    selectBackgroundTheme(theme)
    await nextTick()
    const village = theme === 'mapleforest' || theme === 'henesys'
    expect(nav.querySelectorAll('.hb-nav-auto-btn')).toHaveLength(village ? 1 : 0)
    nav.append(screen)
    await Promise.resolve()
    await nextTick()
    expect(screen.querySelectorAll('.hb-nav-auto-btn')).toHaveLength(village ? 1 : 0)
    screen.remove()
    await Promise.resolve()
    await nextTick()
    expect(screen.querySelector('.hb-nav-auto-btn')).toBeNull()
  }
})

it.each([
  ['mapleforest', 5, 59, 'sunny', true],
  ['henesys', 18, 29, 'starry', false],
] as const)('restores %s weather, appearance and clock with one AUTO click', async (theme, hour, minute, weather, dark) => {
  const { auto, isDark, select, choose, toggle } = await mountForest(theme, at(hour, minute))
  expect(auto.getAttribute('aria-pressed')).toBe('true')
  await toggle()
  expect(isDark.value).toBe(!dark)
  expect(auto.getAttribute('aria-pressed')).toBe('false')
  await choose(weather)
  auto.click()
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBeNull()
  await nextTick()
  expect(auto.getAttribute('aria-pressed')).toBe('true')
  expect(isDark.value).toBe(dark)
  expect(palette).toHaveBeenLastCalledWith(dark)
  expect(select.value).toBe('auto')
  expect(sessionStorage.getItem('hb-forest-weather')).toBe('auto')
  await vi.advanceTimersByTimeAsync(60_000)
  expect(isDark.value).toBe(!dark)
  await choose('rain')
  auto.click()
  await nextTick()
  expect(select.value).toBe('rain')
  auto.click()
  await nextTick()
  expect(select.value).toBe('auto')
})

it.each([
  ['mapleforest', 5, 59, true],
  ['henesys', 18, 29, false],
] as const)('locks %s across a clock boundary until AUTO is clicked again', async (theme, hour, minute, dark) => {
  const { auto, isDark } = await mountForest(theme, at(hour, minute))
  expect(auto.getAttribute('aria-pressed')).toBe('true')
  expect(isDark.value).toBe(dark)
  localStorage.setItem(appearance, 'auto')
  auto.click()
  await nextTick()
  expect(auto.getAttribute('aria-pressed')).toBe('false')
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBe('1')
  expect(localStorage.getItem(appearance)).toBe(dark ? 'dark' : 'light')
  expect(isDark.value).toBe(dark)
  await vi.advanceTimersByTimeAsync(60_000)
  document.dispatchEvent(new Event('visibilitychange'))
  await nextTick()
  expect(isDark.value).toBe(dark)
  expect(palette).toHaveBeenLastCalledWith(dark)
  auto.click()
  await nextTick()
  expect(auto.getAttribute('aria-pressed')).toBe('true')
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBeNull()
  expect(isDark.value).toBe(!dark)
  expect(palette).toHaveBeenLastCalledWith(!dark)
})

it.each(['mapleforest', 'henesys'] as const)('redraws %s on clock and manual changes without dropping rain or snow', async theme => {
  const { isDark, select, choose, toggle } = await mountForest(theme, at(18, 29))
  expect(palette).toHaveBeenLastCalledWith(false)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(palette).toHaveBeenLastCalledWith(true)
  for (const value of ['auto', 'rain', 'snow', 'blizzard']) {
    await choose(value)
    for (const dark of [false, true]) {
      await toggle()
      expect(isDark.value).toBe(dark)
      expect(palette.mock.calls).toEqual([[dark]])
      expect(select.value).toBe(value)
    }
  }
})

it.each(['starry', 'sunny', 'sunset', 'clear'])('releases conflicting %s only on a manual toggle and keeps the lock', async value => {
  const night = value === 'starry'
  const { isDark, select, choose, toggle } = await mountForest('mapleforest', at(night ? 12 : 22))
  await choose(value)
  expect(isDark.value).toBe(night)
  expect(select.value).toBe(value)
  await toggle()
  expect(palette.mock.calls).toEqual([[!night]])
  expect(select.value).toBe('auto')
  expect(sessionStorage.getItem('hb-forest-weather')).toBe('auto')
  await choose(value)
  expect(isDark.value).toBe(!night)
  expect(palette).toHaveBeenLastCalledWith(night)
  await toggle()
  expect(select.value).toBe(value)
  await choose('auto')
  await vi.advanceTimersByTimeAsync(60_000)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(isDark.value).toBe(night)
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBe('1')
  selectBackgroundTheme('none')
  selectBackgroundTheme('mapleforest')
  await nextTick()
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBeNull()
  expect(palette).toHaveBeenLastCalledWith(!night)
})

it('reads forest weather only on entering a forest and keeps uponthesky on local time', async () => {
  sessionStorage.setItem('hb-forest-weather', 'starry')
  const reads = vi.spyOn(Storage.prototype, 'getItem')
  onTestFinished(() => { reads.mockRestore() })
  const { isDark, weather } = await mountLayout('uponthesky')
  expect(reads).not.toHaveBeenCalledWith('hb-forest-weather')
  expect(isDark.value).toBe(false)
  weather('starry')
  expect(isDark.value).toBe(false)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(isDark.value).toBe(true)
  weather('sunny')
  expect(isDark.value).toBe(true)
  vi.setSystemTime(at(5, 59))
  await vi.advanceTimersByTimeAsync(60_000)
  expect(isDark.value).toBe(false)
  expect(reads).not.toHaveBeenCalledWith('hb-forest-weather')

  selectBackgroundTheme('henesys')
  expect(reads).toHaveBeenCalledWith('hb-forest-weather')
  expect(isDark.value).toBe(true)
  reads.mockClear()
  selectBackgroundTheme('uponthesky')
  expect(isDark.value).toBe(false)
  expect(reads).not.toHaveBeenCalledWith('hb-forest-weather')
  vi.setSystemTime(at(22))
  document.dispatchEvent(new Event('visibilitychange'))
  expect(isDark.value).toBe(true)
})

it('keeps a manual sky preference across reloads, same-theme selections and scheduled changes', async () => {
  const layout = await mountLayout('uponthesky', at(22))
  expect(layout.isDark.value).toBe(true)
  layout.host.querySelector('button')!.click()
  await nextTick()
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBe('1')
  layout.reload()
  selectBackgroundTheme('uponthesky')
  await vi.advanceTimersByTimeAsync(60_000)
  expect(layout.isDark.value).toBe(false)
  selectBackgroundTheme('halloween', false)
  expect(layout.isDark.value).toBe(true)
  selectBackgroundTheme('uponthesky', false)
  expect(layout.isDark.value).toBe(false)
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBe('1')
  selectBackgroundTheme('mapleforest')
  expect(layout.isDark.value).toBe(true)
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBeNull()
})

it.each(['mapleforest', 'henesys', 'uponthesky'])('immediately clears automatic night on leaving %s directly or via Halloween', async theme => {
  const { isDark } = await mountLayout(theme, at(22))
  expect(isDark.value).toBe(true)
  selectBackgroundTheme('none')
  expect(isDark.value).toBe(false)
  selectBackgroundTheme(theme)
  expect(isDark.value).toBe(true)
  selectBackgroundTheme('halloween')
  await nextTick()
  selectBackgroundTheme('none')
  expect(isDark.value).toBe(false)
  expect(document.documentElement.classList.contains('dark')).toBe(false)
  expect(localStorage.getItem(appearance)).toBe('light')
  expect(localStorage.getItem(restore)).toBeNull()
})

it('syncs the mounted layout and restores manual light after scheduled Halloween exit', async () => {
  const { host, weather, isDark } = await mountLayout()
  expect(isDark.value).toBe(false)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(isDark.value).toBe(true)
  weather('sunny')
  expect(isDark.value).toBe(false)
  weather('starry')
  expect(isDark.value).toBe(true)
  selectBackgroundTheme('none')
  await nextTick()
  expect(isDark.value).toBe(false)
  selectBackgroundTheme('henesys')
  await nextTick()
  expect(isDark.value).toBe(true)
  weather('auto')
  vi.setSystemTime(at(6))
  document.dispatchEvent(new Event('visibilitychange'))
  expect(isDark.value).toBe(false)
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBeNull()
  selectBackgroundTheme('halloween')
  await nextTick()
  host.querySelector('button')!.click()
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBeNull()
  vi.setSystemTime(at(22))
  selectBackgroundTheme('henesys')
  await nextTick()
  expect(document.documentElement.classList.contains('dark')).toBe(true)
  expect(localStorage.getItem(appearance)).toBe('dark')
  weather('starry')
  host.querySelector('button')!.click()
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBe('1')
  await nextTick()
  expect(localStorage.getItem(appearance)).toBe('light')
  selectBackgroundTheme('halloween', false)
  await nextTick()
  expect(isDark.value).toBe(true)
  selectBackgroundTheme('mapleforest', false)
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBe('1')
  await nextTick()
  weather('starry')
  await vi.advanceTimersByTimeAsync(30_000)
  expect(isDark.value).toBe(false)
  expect(localStorage.getItem(appearance)).toBe('light')
  expect(localStorage.getItem(restore)).toBeNull()
})

it('uses fixed weather immediately when returning to a village during daylight', async () => {
  const { host, weather, isDark } = await mountLayout()
  weather('starry')
  host.querySelector('button')!.click()
  await nextTick()
  expect(isDark.value).toBe(false)
  selectBackgroundTheme('none')
  await nextTick()
  selectBackgroundTheme('henesys')
  expect(isDark.value).toBe(true)
  await nextTick()
  weather('auto')
  expect(isDark.value).toBe(false)
})

it.each([
  ['none', 'mapleforest', 22, true],
  ['sunsetskycity', 'henesys', 12, false],
  ['halloween', 'mapleforest', 22, true],
  ['mapleforest', 'henesys', 12, false],
  ['none', 'uponthesky', 22, true],
  ['halloween', 'uponthesky', 12, false],
  ['mapleforest', 'uponthesky', 12, false],
] as const)('resumes automatic appearance from %s to %s at %i', async (via, target, hour, dark) => {
  const layout = await mountLayout()
  vi.setSystemTime(at(hour))
  selectBackgroundTheme('mapleforest')
  await nextTick()
  layout.weather('auto')
  expect(layout.isDark.value).toBe(dark)
  layout.host.querySelector('button')!.click()
  await nextTick()
  layout.reload()
  selectBackgroundTheme('mapleforest')
  layout.weather(dark ? 'starry' : 'sunny')
  await nextTick()
  expect(layout.isDark.value).toBe(!dark)
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBe('1')

  selectBackgroundTheme(via)
  await nextTick()
  layout.weather('auto')
  expect(layout.isDark.value).toBe(via === 'halloween' || !dark)
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBe('1')

  selectBackgroundTheme(target)
  expect(layout.isDark.value).toBe(dark)
  expect(localStorage.getItem(MANUAL_APPEARANCE_KEY)).toBeNull()
  expect(localStorage.getItem(restore)).toBeNull()
  await nextTick()
  expect(localStorage.getItem(appearance)).toBe(dark ? 'dark' : 'light')
  vi.setSystemTime(dark ? at(5, 59) : at(18, 29))
  await vi.advanceTimersByTimeAsync(60_000)
  expect(layout.isDark.value).toBe(!dark)
  layout.weather(dark ? 'starry' : 'sunny')
  expect(layout.isDark.value).toBe(target === 'uponthesky' ? !dark : dark)
})

it('scopes ship styles to the capsule', () => {
  const filename = '.vitepress/theme/maplestory/ForestBackdrop.vue'
  const source = parse(readFileSync(filename, 'utf8')).descriptor.styles[0].content
  const { code, errors } = compileStyle({ filename, source, scoped: true, id: 'data-v-test' })
  expect(errors).toEqual([])
  for (const selector of ['html.dark', 'html.hb-ship-frames-day-ready:not(.dark)', 'html.dark.hb-ship-frames-night-ready']) {
    expect(code).toContain(selector + ' .forest-loading-ship[data-v-test]')
  }
  expect(code).not.toMatch(/html[.\w-]+\s*\{[^{}]*(?:ship-|village-flight)/)
})
