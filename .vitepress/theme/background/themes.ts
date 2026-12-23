// 背景主題配置文件
export const themeCategories = [
  ['all', '全部', 'All'],
  ['world', '楓之谷', 'MapleStory'],
  ['light', '星空光影', 'Light'],
  ['abstract', '抽象漸層', 'Abstract'],
  ['tech', '科技幾何', 'Geometry'],
  ['flow', '粒子流體', 'Flow'],
  ['season', '節慶', 'Seasonal']
] as const

type Category = Exclude<typeof themeCategories[number][0], 'all'> | 'none'

// 中文名稱、英文名稱、主題 ID、圖示、選單分類
export const backgroundThemes = [
  ['🌳 魔法森林世界', '🌳 Ellinia Forest', 'mapleforest', '🌳', 'world'],
  ['🌇 夕陽天空之城', '🌇 Sunset Sky City', 'sunsetskycity', '🌇', 'world'],
  ['✈️ 往天空之城', '✈️ To the Sky City', 'uponthesky', '✈️', 'world'],
  ['🏙️ 核心塔', '🏙️ Core Tower', 'coretower', '🏙️', 'world'],
  ['🪩 液態金屬', '🪩 Liquid Chrome', 'liquidchrome', '🪩', 'flow'],
  ['⌨️ 字元故障', '⌨️ Letter Glitch', 'letterglitch', '⌨️', 'tech'],
  ['🔮 幻彩光球', '🔮 Orb', 'orb', '🔮', 'light'],
  ['🌀 網格扭曲', '🌀 Grid Distortion', 'griddistortion', '🌀', 'tech'],
  ['🟣 漸層點場', '🟣 Dot Field', 'dotfield', '🟣', 'tech'],
  ['🎨 磨砂流彩', '🎨 Grainient', 'grainient', '🎨', 'abstract'],
  ['〽️ 浮光曲線', '〽️ Floating Lines', 'floatinglines', '〽️', 'flow'],
  ['🏔️ 數位山脈', '🏔️ Topography', 'topography', '🏔️', 'tech'],
  ['🌠 流光天柱', '🌠 Light Pillar', 'lightpillar', '🌠', 'light'],
  ['🔮 魔法光環', '🔮 Magic Rings', 'magicrings', '🔮', 'light'],
  ['🎗️ 光影絲帶', '🎗️ Beams', 'beams', '🎗️', 'light'],
  ['🌌 柔和極光', '🌌 Soft Aurora', 'softaurora', '🌌', 'light'],
  ['🌈 流動幻彩', '🌈 Color Bends', 'colorbends', '🌈', 'abstract'],
  ['💠 漣漪網格', '💠 Ripple Grid', 'ripplegrid', '💠', 'tech'],
  ['💎 七彩稜鏡', '💎 Prism', 'prism', '💎', 'light'],
  ['🪟 光影百葉窗', '🪟 Gradient Blinds', 'gradientblinds', '🪟', 'abstract'],
  ['🌊 線條波浪', '🌊 Waves', 'waves', '🌊', 'flow'],
  ['🌌 極光', '🌌 Aurora', 'aurora', '🌌', 'light'],
  ['✨ 浩瀚星河', '✨ Galaxy', 'galaxy', '✨', 'light'],
  ['🪻 流光絲綢', '🪻 Silk', 'silk', '🪻', 'abstract'],
  ['🌙 暗夜帷幕', '🌙 Dark Veil', 'darkveil', '🌙', 'light'],
  ['☀️ 晨曦光束', '☀️ Light Rays', 'lightrays', '☀️', 'light'],
  ['❄️ 像素飄雪', '❄️ Pixel Snow', 'pixelsnow', '❄️', 'flow'],
  ['🛣️ 極速公路', '🛣️ Hyperspeed', 'hyperspeed', '🛣️', 'tech'],
  ['🫧 漂浮粒子', '🫧 Particles', 'particles', '🫧', 'flow'],
  ['🌊 液態星雲', '🌊 Liquid Ether', 'liquidether', '🌊', 'flow'],
  ['🔹 彈性點陣', '🔹 Dot Grid', 'dotgrid', '🔹', 'tech'],
  ['🌈 幻彩流光', '🌈 Iridescence', 'iridescence', '🌈', 'abstract'],
  ['〰️ 光纖波浪', '〰️ Threads', 'threads', '〰️', 'flow'],
  ['⚡ 科技感', '⚡ Tech', 'tech', '⚡', 'tech'],
  ['🌌 引力場', '🌌 Gravity Field', 'gravityfield', '🌌', 'flow'],
  ['🌊 柔和抽象', '🌊 Soft Abstract', 'animated', '🌊', 'abstract'],
  ['🎮 電競RGB', '🎮 Gaming RGB', 'gaming', '🎮', 'tech'],
  ['🌟 螢火蟲', '🌟 Fireflies', 'slow3dfly', '🌟', 'flow'],
  ['💧 圓點光暈', '💧 Halo Dots', 'halo', '💧', 'flow'],
  ['📱 HyperOS', '📱 HyperOS', 'hyperos', '📱', 'abstract'],
  ['📱 HyperOS 2', '📱 HyperOS 2', 'hyperos2', '📱', 'abstract'],
  ['🎃 萬聖節', '🎃 Halloween', 'halloween', '🎃', 'season'],
  ['🎄 聖誕節', '🎄 Christmas', 'christmas', '🎄', 'season'],
  ['⬜ 無背景', '⬜ No BG', 'none', '⬜', 'none'],
] as const satisfies readonly (readonly [string, string, string, string, Category])[]

// 主題本地存儲鍵名
export const THEME_STORAGE_KEY = 'vitepress-background-theme'

// 每個活動階段只重設一次，之後保留使用者在該階段的手動選擇。
export const THEME_RESET_VERSION_KEY = 'vitepress-background-theme-reset-version'
export const THEME_RESET_VERSION = 'sunset-sky-city-default-v1'

export const BACKGROUND_THEME_BOOTSTRAP = {
  ids: backgroundThemes.map(([, , themeId]) => themeId),
  storageKey: THEME_STORAGE_KEY,
  resetKey: THEME_RESET_VERSION_KEY,
  phases: [
    { startsAt: 0, theme: 'sunsetskycity', resetVersion: THEME_RESET_VERSION },
    {
      startsAt: Date.parse('2026-10-24T00:00:00+08:00'),
      theme: 'halloween',
      resetVersion: 'halloween-2026-start-v1'
    },
    {
      startsAt: Date.parse('2026-11-01T00:00:00+08:00'),
      theme: 'sunsetskycity',
      resetVersion: 'halloween-2026-end-v1'
    },
    {
      startsAt: Date.parse('2026-12-04T00:00:00+08:00'),
      theme: 'christmas',
      resetVersion: 'christmas-2026-start-v2'
    },
    {
      startsAt: Date.parse('2026-12-26T00:00:00+08:00'),
      theme: 'mapleforest',
      resetVersion: 'christmas-2026-end-v1'
    }
  ]
}

type ThemeSelectionStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

// Self-contained so the head bootstrap can serialize the same resolver.
// Select the phase at visitor runtime, even when the site was built earlier.
export function resolveBackgroundThemeSelection(
  config: typeof BACKGROUND_THEME_BOOTSTRAP,
  storage: ThemeSelectionStorage | null,
  now: number
) {
  let phase = config.phases[0]
  let nextChangeAt: number | null = null
  for (const candidate of config.phases) {
    if (candidate.startsAt > now) {
      nextChangeAt = candidate.startsAt
      break
    }
    phase = candidate
  }

  let theme = phase.theme
  if (storage) {
    try {
      if (storage.getItem(config.resetKey) !== phase.resetVersion) {
        storage.removeItem(config.storageKey)
        storage.setItem(config.storageKey, theme)
        storage.setItem(config.resetKey, phase.resetVersion)
      } else {
        const savedTheme = storage.getItem(config.storageKey)
        if (savedTheme && config.ids.includes(savedTheme as typeof config.ids[number])) {
          theme = savedTheme
        } else {
          storage.setItem(config.storageKey, theme)
        }
      }
    } catch {
      // Storage may be unavailable; the scheduled default still applies.
    }
  }
  return { theme, resetVersion: phase.resetVersion, nextChangeAt }
}

export function getBackgroundThemeSelection(now = Date.now()) {
  let storage: ThemeSelectionStorage | null = null
  if (typeof window !== 'undefined') {
    try { storage = window.localStorage } catch {}
  }
  return resolveBackgroundThemeSelection(BACKGROUND_THEME_BOOTSTRAP, storage, now)
}

// This is also evaluated at browser startup, rather than fixed by the build.
export const defaultTheme = resolveBackgroundThemeSelection(BACKGROUND_THEME_BOOTSTRAP, null, Date.now()).theme

// 主題切換事件名稱
export const THEME_CHANGE_EVENT = 'theme-change'

export function getInitialBackgroundTheme() {
  return getBackgroundThemeSelection().theme
}

// 生成導航欄配置 (供 config.mts 使用)
export function generateNavThemes(locale: 'zh-TW' | 'en' = 'zh-TW') {
  return backgroundThemes.map(([zhName, enName, id]) => ({
    text: locale === 'en' ? enName : zhName,
    link: `#theme-${id}`
  }))
}

// 獲取主題信息
export function getThemeById(id: string) {
  return backgroundThemes.find(([_, __, themeId]) => themeId === id)
}

// 獲取所有主題ID
export function getAllThemeIds() {
  return backgroundThemes.map(([_, __, id]) => id)
}
