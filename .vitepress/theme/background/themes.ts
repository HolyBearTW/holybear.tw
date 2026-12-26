// 背景主題配置文件
export const themeCategories = [
  ['all', '全部', 'All'],
  ['world', '楓之谷', 'MapleStory'],
  ['space', '星空極光', 'Cosmos'],
  ['light', '光束稜鏡', 'Beams'],
  ['abstract', '漸層色彩', 'Gradients'],
  ['flow', '流體金屬', 'Fluids'],
  ['fabric', '絲綢光線', 'Ribbons'],
  ['waves', '波紋曲線', 'Waves'],
  ['particle', '粒子物理', 'Particles'],
  ['geometry', '幾何形態', 'Geometry'],
  ['grid', '網格點陣', 'Grids'],
  ['tech', '科技掃描', 'Tech'],
  ['retro', '復古螢幕', 'Retro'],
  ['digital', '字元終端', 'Type'],
  ['depth', '奇幻特效', 'Fantasy'],
  ['texture', '光柵材質', 'Textures'],
  ['photo', '影像', 'Photo'],
  ['season', '節慶', 'Seasonal'],
] as const

type Category = Exclude<typeof themeCategories[number][0], 'all'> | 'none'

// 中文名稱、英文名稱、主題 ID、圖示、選單分類
export const backgroundThemes = [
  ['🌳 魔法森林世界', '🌳 Ellinia Forest', 'mapleforest', '🌳', 'world'],
  ['🏹 弓箭手村世界', '🏹 Henesys World', 'henesys', '🏹', 'world'],
  ['🌇 夕陽天空之城', '🌇 Sunset Sky City', 'sunsetskycity', '🌇', 'world'],
  ['✈️ 往天空之城', '✈️ To the Sky City', 'uponthesky', '✈️', 'world'],
  ['🏙️ 核心塔', '🏙️ Core Tower', 'coretower', '🏙️', 'world'],
  ['🪩 液態金屬', '🪩 Liquid Chrome', 'liquidchrome', '🪩', 'flow'],
  ['⌨️ 字元故障', '⌨️ Letter Glitch', 'letterglitch', '⌨️', 'digital'],
  ['🔮 幻彩光球', '🔮 Orb', 'orb', '🔮', 'space'],
  ['🌀 網格扭曲', '🌀 Grid Distortion', 'griddistortion', '🌀', 'photo'],
  ['🟣 漸層點場', '🟣 Dot Field', 'dotfield', '🟣', 'grid'],
  ['🎨 磨砂流彩', '🎨 Grainient', 'grainient', '🎨', 'abstract'],
  ['〽️ 浮光曲線', '〽️ Floating Lines', 'floatinglines', '〽️', 'fabric'],
  ['🏔️ 數位山脈', '🏔️ Topography', 'topography', '🏔️', 'tech'],
  ['🌠 流光天柱', '🌠 Light Pillar', 'lightpillar', '🌠', 'light'],
  ['🔮 魔法光環', '🔮 Magic Rings', 'magicrings', '🔮', 'geometry'],
  ['🎗️ 光影絲帶', '🎗️ Beams', 'beams', '🎗️', 'light'],
  ['🌌 柔和極光', '🌌 Soft Aurora', 'softaurora', '🌌', 'space'],
  ['🌈 流動幻彩', '🌈 Color Bends', 'colorbends', '🌈', 'abstract'],
  ['💠 漣漪網格', '💠 Ripple Grid', 'ripplegrid', '💠', 'grid'],
  ['💎 七彩稜鏡', '💎 Prism', 'prism', '💎', 'light'],
  ['🪟 光影百葉窗', '🪟 Gradient Blinds', 'gradientblinds', '🪟', 'texture'],
  ['🌊 線條波浪', '🌊 Waves', 'waves', '🌊', 'waves'],
  ['🌌 極光', '🌌 Aurora', 'aurora', '🌌', 'space'],
  ['✨ 浩瀚星河', '✨ Galaxy', 'galaxy', '✨', 'space'],
  ['🪻 流光絲綢', '🪻 Silk', 'silk', '🪻', 'fabric'],
  ['🌙 暗夜帷幕', '🌙 Dark Veil', 'darkveil', '🌙', 'space'],
  ['☀️ 晨曦光束', '☀️ Light Rays', 'lightrays', '☀️', 'light'],
  ['❄️ 像素飄雪', '❄️ Pixel Snow', 'pixelsnow', '❄️', 'particle'],
  ['🛣️ 極速公路', '🛣️ Hyperspeed', 'hyperspeed', '🛣️', 'depth'],
  ['🫧 漂浮粒子', '🫧 Particles', 'particles', '🫧', 'particle'],
  ['🌊 液態星雲', '🌊 Liquid Ether', 'liquidether', '🌊', 'flow'],
  ['🔹 彈性點陣', '🔹 Dot Grid', 'dotgrid', '🔹', 'grid'],
  ['🌈 幻彩流光', '🌈 Iridescence', 'iridescence', '🌈', 'abstract'],
  ['〰️ 光纖波浪', '〰️ Threads', 'threads', '〰️', 'fabric'],
  ['🌌 星光瀑布', '🌌 Lightfall', 'lightfall', '🌌', 'space'],
  ['🔆 側向光束', '🔆 Side Rays', 'siderays', '🔆', 'light'],
  ['🔆 稜彩迸發', '🔆 Prismatic Burst', 'prismaticburst', '🔆', 'light'],
  ['🎨 漸層浪潮', '🎨 Gradient Waves', 'gradientwaves', '🎨', 'abstract'],
  ['🌊 磁性流體', '🌊 Ferrofluid', 'ferrofluid', '🌊', 'flow'],
  ['🌊 熔融金屬', '🌊 Molten Metal', 'moltenmetal', '🌊', 'flow'],
  ['🌊 電漿', '🌊 Plasma', 'plasma', '🌊', 'flow'],
  ['🌊 電漿波', '🌊 Plasma Wave', 'plasmawave', '🌊', 'flow'],
  ['🌊 熱浪', '🌊 Heatwave', 'heatwave', '🌊', 'flow'],
  ['🧵 流動線束', '🧵 Flux Lines', 'fluxlines', '🧵', 'fabric'],
  ['🧵 幽光纖維', '🧵 Ghost Fibers', 'ghostfibers', '🧵', 'fabric'],
  ['🧵 蛛網光絲', '🧵 Web Threads', 'webthreads', '🧵', 'fabric'],
  ['〰️ 線波', '〰️ Line Waves', 'linewaves', '〰️', 'waves'],
  ['〰️ 圖紋波浪', '〰️ Pattern Waves', 'patternwaves', '〰️', 'waves'],
  ['〰️ 形狀波浪', '〰️ Shape Waves', 'shapewaves', '〰️', 'waves'],
  ['〰️ 切片波浪', '〰️ Sliced Waves', 'slicedwaves', '〰️', 'waves'],
  ['〰️ 螺旋線', '〰️ Line Spiral', 'linespiral', '〰️', 'waves'],
  ['✨ 反重力', '✨ Antigravity', 'antigravity', '✨', 'particle'],
  ['✨ 彈力球池', '✨ Ballpit', 'ballpit', '✨', 'particle'],
  ['✨ 粒子光束', '✨ Particle Rays', 'particlerays', '✨', 'particle'],
  ['💠 迷幻方塊', '💠 Acid Squares', 'acidsquares', '💠', 'geometry'],
  ['💠 漂浮碎片', '💠 Aero Shards', 'aeroshards', '💠', 'geometry'],
  ['💠 磁力線', '💠 Magnet Lines', 'magnetlines', '💠', 'geometry'],
  ['🔹 幾何網格', '🔹 Shape Grid', 'shapegrid', '🔹', 'grid'],
  ['🔹 網格掃描', '🔹 Grid Scan', 'gridscan', '🔹', 'grid'],
  ['📡 雷達', '📡 Radar', 'radar', '📡', 'tech'],
  ['📡 掃描光帶', '📡 Scanner', 'scanner', '📡', 'tech'],
  ['📺 映像管扭曲', '📺 CRT Warp', 'crtwarp', '📺', 'retro'],
  ['📺 復古網點', '📺 Dither', 'dither', '📺', 'retro'],
  ['📺 像素爆破', '📺 Pixel Blast', 'pixelblast', '📺', 'retro'],
  ['📺 復古漩渦', '📺 Balatro', 'balatro', '📺', 'retro'],
  ['⌨️ 故障終端', '⌨️ Faulty Terminal', 'faultyterminal', '⌨️', 'digital'],
  ['⌨️ 漸層字元', '⌨️ Gradient ASCII', 'gradientascii', '⌨️', 'digital'],
  ['⌨️ 霓虹字形', '⌨️ Neon Glyphs', 'neonglyphs', '⌨️', 'digital'],
  ['🛣️ 光隧道', '🛣️ Light Tunnel', 'lighttunnel', '🛣️', 'depth'],
  ['🛣️ 閃電', '🛣️ Lightning', 'lightning', '🛣️', 'depth'],
  ['🛣️ 魔眼', '🛣️ Evil Eye', 'evileye', '🛣️', 'depth'],
  ['🪟 全息馬賽克', '🪟 Holo Mosaic', 'holomosaic', '🪟', 'texture'],
  ['🪟 微型光柵', '🪟 Micro Slats', 'microslats', '🪟', 'texture'],
  ['🖼️ 流動相片牆', '🖼️ Grid Motion', 'gridmotion', '🖼️', 'photo'],
  ['⚡ 科技感', '⚡ Tech', 'tech', '⚡', 'tech'],
  ['🌌 引力場', '🌌 Gravity Field', 'gravityfield', '🌌', 'particle'],
  ['🌊 柔和抽象', '🌊 Soft Abstract', 'animated', '🌊', 'abstract'],
  ['🎮 電競RGB', '🎮 Gaming RGB', 'gaming', '🎮', 'tech'],
  ['🌟 螢火蟲', '🌟 Fireflies', 'slow3dfly', '🌟', 'particle'],
  ['💧 圓點光暈', '💧 Halo Dots', 'halo', '💧', 'geometry'],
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

export function selectBackgroundTheme(theme: string, userInitiated = true) {
  try { localStorage.setItem(THEME_STORAGE_KEY, theme) } catch {}
  window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: { theme, userInitiated } }))
}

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
