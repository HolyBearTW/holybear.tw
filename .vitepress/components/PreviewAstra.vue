<script setup lang="ts">
import { vGlass } from '../theme/fuwari/utils/liquidGlass'
import { computed, onMounted, onUnmounted, ref, useId } from 'vue'
import { useData, withBase } from 'vitepress'
import { ArrowUpRight, BookOpen, CodeXml, Gamepad2, Layers, Languages, PenLine, Pause, Play } from 'lucide-vue-next'
import './portraitLight.css'
import avatar from '../theme/assets/images/holybear-ice.webp?url'
import siteLogo from '../theme/assets/animations/logo.webp?url'
import christmasLogo from '../theme/background/assets/christmas/christmas-logo.webp?url'
import { THEME_CHANGE_EVENT } from '../theme/background/themes'

const { lang } = useData()
const en = computed(() => lang.value.startsWith('en'))
const sparkleId = 'hb-title-sparkle-' + useId()
const owner = computed(() => en.value ? "HolyBear's" : '聖小熊的')
const baseTitle = computed(() => en.value ? 'Secret Base' : '秘密基地')
const entries = [
  [BookOpen, '日誌', 'Journal', '看看最近在做什麼、踩了哪些坑', 'Life, project updates and lessons learned', '/blog/'],
  [CodeXml, '技術文件', 'Docs', '找系統設定教學與除錯筆記', 'Setup guides and debugging notes', '/docs/'],
  [Gamepad2, '新楓之谷戰力分析', 'MapleStory', '查詢角色戰力、裝備與能力值', 'Explore characters, gear and stats', '/maplestory', '新楓之谷'],
  [Layers, '作品集', 'Portfolio', '探索 HyperOS 模組、字體與主題', 'HyperOS modules, fonts and themes', '/mod'],
  [PenLine, '文章編輯器', 'Editor', '撰寫 Markdown，即時預覽排版', 'Write and preview Markdown', '/editmd'],
  [Languages, '簡繁轉換', 'Converter', '在繁體與簡體中文之間轉換', 'Convert simplified and traditional Chinese', '/converter']
] as const

const root = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const active = ref(0)
const current = computed(() => entries[active.value])
const links = computed(() => entries.map(entry => {
  const url = entry[5]
  return withBase(en.value && (url === '/blog/' || url === '/mod') ? '/en' + url : url)
}))
const paused = ref(false)
const footerVisible = ref(false)
const logo = ref(siteLogo)
let restartGuide: () => void
let stopHeader: () => void
let dispose: (() => void) | undefined
let refreshScene: (() => void) | undefined

onMounted(() => {
  const page = root.value!
  const surface = canvas.value!
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  paused.value = reduce.matches
  page.querySelector('.copy')!.classList.add('enter')
  function updateLogo(event?: Event) {
    const theme = event ? (event as CustomEvent).detail.theme : document.documentElement.dataset.backgroundTheme
    logo.value = theme === 'halloween' ? withBase('/halloween_logo.png')
      : theme === 'christmas' ? christmasLogo : siteLogo
  }
  updateLogo()
  window.addEventListener(THEME_CHANGE_EVENT, updateLogo)
  const footerView = new IntersectionObserver(([entry]) => {
    footerVisible.value = entry.intersectionRatio >= 0.99
  }, { threshold: 0.99 })
  footerView.observe(document.querySelector('.BlogVPFooter')!)
  let timer: number
  restartGuide = () => {
    window.clearInterval(timer)
    if (paused.value) return
    timer = window.setInterval(() => {
      if (document.hidden || page.querySelector('.portal:is(:hover,:focus), .guide:is(:hover,:focus)')) return
      active.value = (active.value + 1) % entries.length
    }, 4200)
  }
  restartGuide()
  stopHeader = () => {
    footerView.disconnect()
    window.clearInterval(timer)
    window.removeEventListener(THEME_CHANGE_EVENT, updateLogo)
  }
  let portal: ReturnType<typeof import('./crystalPortal').createPortal> | undefined
  let loading = false
  function palette() {
    const style = getComputedStyle(page)
    const html = document.documentElement
    fps = surface.clientWidth < 480 || ['gravityfield', 'coretower', 'sunsetskycity', 'mapleforest'].includes(html.dataset.backgroundTheme!) ? 24 : 30
    portal?.palette(style.getPropertyValue('--a').trim(), style.getPropertyValue('--b').trim(),
      html.classList.contains('dark'))
    refresh()
  }
  const themeObserver = new MutationObserver(palette)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-background-theme'] })
  async function start() {
    if (loading) return
    loading = true
    const context = surface.getContext('webgl2', { alpha: true, antialias: true })
    if (!context) return
    const { createPortal } = await import('./crystalPortal')
    if (!surface.isConnected) return
    portal = createPortal(surface, context)
    resize()
  }
  let fps = 30, x = 0, y = 0, time = 0, last = 0, frame = 0, visible = false
  function draw(now: number) {
    frame = 0
    const elapsed = now - last
    if (elapsed >= 1000 / fps - 1 || !last) {
      time += Math.min(elapsed, 60) / 1000
      last = now
      portal!.draw(time, x, y, active.value)
    }
    if (visible && !paused.value && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function refresh() {
    cancelAnimationFrame(frame)
    last = 0
    if (!visible || document.hidden) return
    if (portal) draw(performance.now())
    else if (!paused.value) void start()
  }
  function resize() {
    const pixels = Math.min(960, Math.round(surface.clientWidth * Math.min(window.devicePixelRatio, 2)))
    portal?.resize(pixels)
    palette()
  }
  const size = new ResizeObserver(resize)
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    refresh()
  })
  function move(event: PointerEvent) {
    if (paused.value || event.pointerType === 'touch') return
    const box = surface.getBoundingClientRect()
    x = Math.max(-1, Math.min(1, (event.clientX-box.left)/box.width*2-1))
    y = Math.max(-1, Math.min(1, (event.clientY-box.top)/box.height*2-1))
    const card = (event.target as Element).closest<HTMLElement>('.portal, .guide')
    if (card) {
      const bounds = card.getBoundingClientRect()
      card.style.setProperty('--mx', (event.clientX-bounds.left)+'px')
      card.style.setProperty('--my', (event.clientY-bounds.top)+'px')
      if (card.classList.contains('portal')) {
        card.style.setProperty('--pull-x', ((event.clientX - bounds.left) / bounds.width - .5) * 12 + 'px')
        card.style.setProperty('--pull-y', ((event.clientY - bounds.top) / bounds.height - .5) * 8 + 'px')
      }
    }
  }
  function reset() { x = y = 0 }
  function motionChanged() {
    paused.value = reduce.matches
    restartGuide()
    refresh()
  }
  reduce.addEventListener('change', motionChanged)
  refreshScene = refresh
  size.observe(surface)
  view.observe(surface)
  page.addEventListener('pointermove', move)
  page.addEventListener('pointerleave', reset)
  document.addEventListener('visibilitychange', refresh)
  dispose = () => {
    cancelAnimationFrame(frame)
    view.disconnect()
    size.disconnect()
    page.removeEventListener('pointermove', move)
    page.removeEventListener('pointerleave', reset)
    document.removeEventListener('visibilitychange', refresh)
    reduce.removeEventListener('change', motionChanged)
    themeObserver.disconnect()
    portal?.dispose()
  }
})
onUnmounted(() => {
  stopHeader()
  dispose?.()
})
</script>

<template>
  <div ref="root" class="astra" :class="{ english: en, paused, 'footer-visible': footerVisible }">
    <div class="stage">
      <section class="copy">
        <div class="site-mark">
          <img class="no-zoom" :src="logo" alt="" />
          HOLYBEAR.TW
        </div>
        <h1 :aria-label="owner + (en ? ' ' : '') + baseTitle">
          <span aria-hidden="true" class="owner">
            <b v-for="(letter, i) in owner" :key="i" :style="{ '--i': i }">{{ letter }}</b>
            <svg aria-hidden="true" class="title-sparkle" viewBox="0 0 64 64">
              <defs>
                <radialGradient :id="sparkleId">
                  <stop stop-color="#fff" />
                  <stop offset=".46" stop-color="var(--title-start)" />
                  <stop offset="1" stop-color="var(--title-end)" />
                </radialGradient>
              </defs>
              <g class="gem">
                <path :fill="`url(#${sparkleId})`" d="M27 3C30 26 31 28 51 32C31 35 30 38 27 61C24 38 23 35 3 32C23 28 24 26 27 3Z" />
                <path fill="#fff" opacity=".84" d="M27 12L28 31L44 32L28 33L27 52L26 33L10 32L26 31Z" />
              </g>
              <path class="satellite" :fill="`url(#${sparkleId})`" d="M53 2C54 10 55 11 61 12C55 13 54 14 53 22C52 14 51 13 45 12C51 11 52 10 53 2Z" />
              <circle class="dust" cx="8" cy="51" r="3" :fill="`url(#${sparkleId})`" />
            </svg>
          </span><span aria-hidden="true" class="base">{{ baseTitle }}</span>
        </h1>
        <a v-glass="'lens'" class="guide" draggable="false" :href="links[active]" @pointerleave="restartGuide()" @blur="restartGuide()">
          <span class="step">0{{ active + 1 }} / 06
            <span class="ticks" aria-hidden="true"><i v-for="(_, i) in entries" :key="i" :class="{ lit: active === i }" /></span>
          </span>
          <strong :key="active">{{ current[en ? 2 : 1] }}</strong>
          <span :key="'desc-' + active" class="description">{{ current[en ? 4 : 3] }}</span>
          <ArrowUpRight :size="18" />
        </a>
        <div class="actions">
          <a v-glass="'lens'" draggable="false" :href="withBase(en ? '/en/about' : '/about')"><span>{{ en ? 'About me' : '關於我' }}</span> <ArrowUpRight :size="17" /></a>
          <button v-glass="'lens'" type="button" :aria-label="paused ? (en ? 'Play animation' : '播放動畫') : (en ? 'Pause animation' : '暫停動畫')" @click="paused = !paused; restartGuide(); refreshScene?.()">
            <component :is="paused ? Play : Pause" :size="13" fill="currentColor" />
          </button>
        </div>
      </section>
      <nav class="space" :aria-label="en ? 'Explore' : '基地入口'">
        <div class="art">
          <img class="no-zoom" :src="avatar" alt="HolyBear" fetchpriority="high" />
          <img class="seasonal no-zoom" src="../theme/background/assets/halloween/halloween-tech-island-character.png" alt="HolyBear" loading="lazy" />
        </div>
        <canvas ref="canvas" aria-hidden="true"></canvas>
        <a v-for="([icon, title, name, desc, description, , shortTitle], i) in entries" :key="name"
           v-glass="'lens'" class="portal" draggable="false" :class="['p'+i, { selected: active === i }]" :href="links[i]"
           :aria-description="en ? description : desc"
           @pointerenter="active = i" @focus="active = i" @pointerleave="restartGuide()" @blur="restartGuide()">
          <component :is="icon" :size="19" />{{ en ? name : shortTitle ?? title }}<ArrowUpRight :size="14" />
        </a>
      </nav>
    </div>
  </div>
</template>

<style scoped>

.astra {
  --a: var(--hb-a);
  --b: var(--hb-b);
  --shine: color-mix(in srgb, var(--a) 72%, white);
  --title-start: color-mix(in srgb, var(--a) 66%, #110f36);
  --title-end: color-mix(in srgb, var(--b) 72%, #110f36);
  --ink: #181933;
  --sub: #30354f;
  --line: #6879bb38;
  --glass: #ffffff80;
  --accent: color-mix(in srgb, var(--b) 50%, var(--ink));
  --base: rgb(243 250 255 / 82%);
  --mono: "Maple Mono", "Cascadia Mono", monospace;
  position: relative;
  isolation: isolate;
  overflow: clip;
  color: var(--ink);
}
html:not(.dark)[data-background-theme="hyperos"] .astra {
  --title-start: #123475;
  --title-end: #123f62;
  --shine: #16628c;
}
:is(.dark, [data-background-theme="coretower"], [data-background-theme="gravityfield"]) .astra {
  --shine: var(--title-start);
  --highlight: white;
  --title-start: color-mix(in srgb, var(--a) 58%, white);
  --title-end: color-mix(in srgb, var(--b) 52%, white);
  --ink: #f8f8ff;
  --mark-shadow: #03051c;
  --sub: #bec6e2;
  --line: #b2caff36;
  --glass: #22244288;
  --accent: color-mix(in srgb, var(--a) 42%, var(--ink));
  --base: #090b209c;
}
html:not(.dark) body:not(.theme-coretower, .theme-gravityfield) .astra {
  --base: rgb(226 249 255 / 32%);
  --line: rgb(10 64 90 / 44%);
  --ink: #031220;
  --sub: #062135;
  --accent: #00435d;

  & .guide .description { font-weight: 600 }
  & .guide strong { font-weight: 800 }
  & .guide .step { font-weight: 700 }
  & .ticks i:not(.lit) { opacity: .42 }
  & :is(.guide, .portal, .actions) svg, & .ticks i {
    filter: drop-shadow(0 0 2px rgb(255 255 255 / 96%)) drop-shadow(0 0 5px rgb(235 250 255 / 82%));
  }

  & :is(.portal, .guide, .actions a, .actions button) {
    --lg-rim-opacity: 1;
    /* Lift the text area over shaded foliage without frosting the edges. */
    --hb-vote-glints: radial-gradient(ellipse at center, #e5faff59 28%, transparent 76%);
    text-shadow: 0 0 1.5px rgb(255 255 255 / 98%), 0 0 6px rgb(240 251 255 / 94%), 0 1px 10px rgb(228 248 255 / 80%);

    &.guide { --hb-vote-glints: radial-gradient(ellipse at center, #e5faff66 46%, transparent 82%) }

    &:is(:hover, :focus-visible, .selected) {
      --base: rgb(234 251 255 / 46%);
      border-color: #006384;
    }
  }
}
@media (prefers-reduced-motion: no-preference) {
  html:not(.dark, .hb-switching, [data-lg-scrolling]) body:not(.theme-coretower, .theme-gravityfield) .astra :is(.portal, .guide, .actions a, .actions button)[data-lg-refract]:not([data-lg-offscreen]) {
    --lg-filter: var(--lg-refraction) !important;
  }
}
/* Let VitePress's flex layout reserve the footer's natural height. */
:global(.VPContent:has(.astra)), :global(.VPContent :has(.astra)), .astra {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}
:global(body:has(.astra.footer-visible) .global-scroll-cue) { display: none !important }
:global(body:has(.astra) .BlogVPFooter .footer-commit) { white-space: nowrap }
:global(body:is(.theme-christmas, .theme-halloween):has(.astra) .BlogVPFooter .footer-line) {
  text-shadow: 0 1px 2px #04081c, 0 0 5px #04081c, 0 0 9px #04081c;
}
:global(body:has(.astra) .BlogVPFooter) {
  padding-bottom: max(12px, var(--player-space, 0px));
}
@media (max-width: 1199px) {
  :global(body:has(.astra):has(.music-container:not(.info-hidden))) {
    --player-space: calc(228px + env(safe-area-inset-bottom));
  }
}
@media (max-width: 899px) {
  :global(body:has(.astra) .BlogVPFooter) {
    padding-bottom: calc(12px + var(--player-space, 0px));
  }
}
.stage {
  width: min(88%, 1280px);
  margin: auto;
  display: grid;
  grid-template-columns: 42% 58%;
  align-items: center;
  padding: 20px 0;
}
.site-mark { display: flex; align-items: center; gap: 10px; color: var(--title-ink, var(--ink)); text-shadow: 0 1px 3px var(--mark-shadow, #fffd); font: 700 13px/1.6 var(--mono); letter-spacing: .15em }
.site-mark img { width: 48px; height: 48px; object-fit: contain }
/* 聖誕 Logo 是滿版方圖，比去背 Logo 顯大，單獨縮小並加大圓角 */
[data-background-theme="christmas"] .site-mark img { width: 40px; height: 40px; border-radius: 26% }
.astra h1 { font-size: clamp(64px, 7.9vw, 110px); font-weight: 900; line-height: 1.09; margin: 24px 0; letter-spacing: -.025em; color: var(--title-ink, var(--ink)) !important; text-shadow: none !important }
.english h1 { letter-spacing: -.06em; font-size: min(5.5vw, 80px) }
/* Keep the silhouette legible over moving artwork, without shading the scene. */
:is(.theme-uponthesky, .theme-halloween, .theme-coretower, .theme-gravityfield) .astra {
  --title-ink: white;
  --shine: var(--title-start);
  --mark-shadow: #03051c;
  --title-start: #9effff;
  --title-end: #ffceab;
}
[data-background-theme="halloween"] .astra { --title-start: #ffbd52; --title-end: #f3afff }
:is(.theme-uponthesky, .theme-halloween, .theme-coretower, .theme-gravityfield) .astra h1 {
  filter: drop-shadow(0 2px 2px #08102fea) drop-shadow(0 3px 10px #0b102ba6);
}
html:not(.dark) .theme-christmas .astra {
  --title-ink: white;
  --shine: var(--title-start);
  --mark-shadow: #03051c;
  --title-start: color-mix(in srgb, var(--a) 58%, white);
  --title-end: color-mix(in srgb, var(--b) 52%, white);
}
html:not(.dark) .theme-christmas .astra h1 {
  filter: drop-shadow(0 2px 2px #08102fea) drop-shadow(0 3px 10px #0b102ba6);
}
.astra h1 > span {
  display: block;
  white-space: nowrap;
  text-shadow: none;
  width: fit-content;
}
.owner { font-size: .64em; font-weight: 750; line-height: 1.35; letter-spacing: -.035em }
.title-sparkle { display: none }
@media (min-width: 851px) and (prefers-reduced-motion: no-preference) {
  .title-sparkle > :is(g, path, circle) { transform-box: fill-box; transform-origin: center }
  .gem { animation: sparkle-breathe 3s ease-in-out infinite alternate }
  .satellite { animation: sparkle-flash 1.9s ease-in-out -1.4s infinite alternate }
  .dust { animation: sparkle-flash 2.4s ease-in-out -.5s infinite alternate }
  .astra.paused .title-sparkle > * { animation-play-state: paused }
}
@keyframes sparkle-breathe {
  from { transform: rotate(-4deg) scale(.95) }
  to { transform: rotate(4deg) scale(1.07) }
}
@keyframes sparkle-flash {
  from { opacity: .45; transform: scale(.72) }
  to { opacity: 1; transform: scale(1.16) }
}
.owner b { display: inline-block; font-weight: inherit }
.base {
  --foil: linear-gradient(110deg, var(--title-start), var(--title-end) 32%, var(--title-start) 68%, var(--title-end));
  background-image:
    linear-gradient(112deg, transparent 39%, var(--shine) 47%, var(--title-ink, var(--highlight, currentColor)) 50%, var(--title-end) 53%, transparent 61%),
    var(--foil);
  background-size: 270% 100%, 200% 100%;
  background-position: 68% 50%, 25% 50%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  padding-right: .08em;
}
@media (min-width: 851px) {
  .title-sparkle {
    display: inline-block;
    width: .68em;
    height: .68em;
    margin-left: .2em;
    vertical-align: .12em;
    overflow: visible;
    filter: drop-shadow(0 2px 3px #04182a73) drop-shadow(0 0 8px color-mix(in srgb, var(--title-start) 72%, white));
  }
  .site-mark::after { content: ""; width: clamp(54px, 8vw, 124px); height: 1px; background: linear-gradient(90deg,currentColor,transparent); opacity: .6 }
}
.enter .base { animation: title-flow 5.6s linear -.37s infinite }
.paused .enter .base { animation-play-state: paused }
/* 光暈的起訖點保留同色、只把模糊與透明度歸零；寫成 filter: none 會讓 Chrome 從黑色內插 */
@keyframes title-flow {
  0%, 100% { background-position: 100% 50%, 0% 50%; filter: drop-shadow(0 0 0 rgb(from var(--shine) r g b / 0)) }
  15% { background-position: 50% 50%, 18% 50%; filter: drop-shadow(0 0 .1em color-mix(in srgb, var(--shine) 44%, transparent)) }
  32% { background-position: 0% 50%, 64% 50%; filter: drop-shadow(0 0 0 rgb(from var(--shine) r g b / 0)) }
  52% { background-position: 0% 50%, 100% 50% }
}
.guide, .portal, .actions :is(a, button) {
  -webkit-user-select: none;
  user-select: none;
  background: var(--hb-vote-glints), var(--hb-vote-fill), var(--base);
  box-shadow: var(--hb-card-shadow);
  -webkit-backdrop-filter: var(--hb-control-optics);
  backdrop-filter: var(--lg-filter, ) var(--hb-control-optics);
}
.guide {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 4px 16px;
  width: min(94%, 390px);
  min-height: 86px;
  padding: 14px 20px;
  text-align: left;
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 16px;

}
.guide:hover, .guide:focus-visible { border-color: var(--a) }
.step { grid-row: 1 / 3; font: 600 12px var(--mono); color: var(--accent); white-space: nowrap }
.ticks { display: flex; gap: 3px; margin-top: 7px }
.ticks i { flex: 1; height: 3px; background: currentColor; opacity: .24; border-radius: 2px }
.ticks .lit { flex: 2.5; opacity: 1 }
.description { grid-area: 2 / 2 / 3 / 3; color: var(--sub); font-size: 14px; line-height: 1.5 }
.guide svg { grid-area: 1 / 3 / 3 / 4; color: var(--accent) }
.actions { display: flex; gap: 14px; margin-top: 30px }
.actions a, .actions button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 22px;
  border: 1px solid var(--line);
  border-radius: 50px;
  height: 46px;
  color: var(--ink);
  font-size: 15px;
  font-weight: 700;
  transition: transform .25s;
}
.actions a { padding: 0 23px }
/* LINESeed 的中文字形偏上，只把文字往下移，讓字與箭頭都落在按鈕中線 */
.actions a span { translate: 0 .08em }
.actions button { width: 46px; cursor: pointer }
.actions :is(a,button):hover { transform: translateY(-3px) }
.space {
  width: min(100%, max(440px, min(100svh - 275px, (100svh - 254px) * 1.18)));
  aspect-ratio: 1.18;
  position: relative;
  justify-self: end;
  isolation: isolate;
}
.space::before, .space::after {
  content: "";
  position: absolute;
  border: 1px solid color-mix(in srgb, var(--b) 42%, transparent);
  inset: 4% 8%;
  border-radius: 50%;
  pointer-events: none;
}
.space::after { inset: 0 12%; transform: rotate(52deg); border-style: dashed; opacity: .6 }
.space canvas { position: absolute; width: 100%; height: 118%; top: -9%; left: 0; pointer-events: none }
.art {
  position: absolute;
  inset: 10% 16%;
  border-radius: 50%;
  background: radial-gradient(circle,#090012 48%,#30104d 64%,var(--b) 74%);
  box-shadow: 0 0 0 1px #c6a8ff, 0 0 45px color-mix(in srgb,var(--b) 54%,transparent), 0 0 95px color-mix(in srgb,var(--a) 30%,transparent);
  overflow: hidden;
}
.art img { width: 100%; height: 100%; object-fit: cover; object-position: 57% center; mix-blend-mode: screen; pointer-events: none }
.art .seasonal { display: none; object-fit: contain }
[data-background-theme="halloween"] .art img:first-child { display: none }
[data-background-theme="halloween"] .art .seasonal { display: block }
.portal {
  position: absolute;
  z-index: 1;
  left: var(--x);
  top: var(--y);
  translate: -50% -50%;
  display: flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  gap: 10px;
  padding: 15px 18px;
  min-width: 145px;
  color: var(--ink);
  font-size: 16px;
  font-weight: 750;

  border: 1px solid color-mix(in srgb, var(--b) 38%, var(--glass));
  border-radius: 16px;

  transition: transform .25s, box-shadow .25s;
}
.portal svg:first-child { color: var(--accent) }
.portal.selected svg:first-child { filter: drop-shadow(0 0 5px var(--a)) }
.astra :is(a,button):focus-visible { outline: 3px solid var(--ink); outline-offset: 4px }
.guide:is(:hover,:focus-visible) {
  background: radial-gradient(150px circle at var(--mx,50%) var(--my,50%), color-mix(in srgb,var(--a) 20%,transparent), transparent), var(--hb-vote-glints), var(--hb-vote-fill), var(--base);
}
.portal svg:last-child { opacity: .6; margin-left: auto }
.portal.selected, .portal:is(:hover,:focus-visible) {
  transform: translateY(-4px) scale(1.045);
  border-color: var(--a);
  box-shadow: var(--hb-card-shadow), 0 0 32px color-mix(in srgb,var(--a) 42%,transparent);
  background: radial-gradient(125px circle at var(--mx,50%) var(--my,50%), color-mix(in srgb,var(--a) 24%,transparent), transparent), var(--hb-vote-glints), var(--hb-vote-fill), var(--base);
}
/* Keep press feedback independent of the portal's positioning and hover lift. */
.astra :is(.portal, .guide, .actions > a, .actions > button):is(:active, [data-hb-touch]) {
  border-color: var(--a);
}
@media (prefers-reduced-motion: no-preference) {
  .astra:not(.paused) .enter .owner b { animation: reveal .55s cubic-bezier(.2,.8,.2,1) calc(var(--i) * 38ms) backwards }
  .astra:not(.paused) .guide :is(strong,.description) { animation: reveal .32s ease-out backwards }
  .astra:not(.paused) .ticks i { transition: flex-grow .35s, opacity .35s }
  .astra:not(.paused) .guide svg { transition: transform .25s }
  .astra:not(.paused) .guide:is(:hover,:focus-visible) svg { transform: translate(3px,-3px) }
  @keyframes reveal {
    from { opacity: 0; transform: translateY(.3em) }
  }
  @media (hover: hover) and (pointer: fine) {
    .astra:not(.paused) .portal:hover { transform: translate(var(--pull-x,0px),calc(var(--pull-y,0px) - 4px)) scale(1.045) }
  }
  .astra :is(.portal, .guide, .actions > a, .actions > button) {
    transition: transform .25s, box-shadow .25s, scale var(--hb-press-spring);
  }
  .astra :is(.portal, .guide, .actions > a, .actions > button):is(:active, [data-hb-touch]) {
    scale: var(--hb-press-scale);
    transition-duration: 110ms;
  }
}
.p0,.p4 { --x: 24% }
.p1,.p5 { --x: 76% }
.p0,.p1 { --y: 10% }
.p2,.p3 { --y: 50% }
.p2 { --x: 7% }
.p3 { --x: 93% }
.p4,.p5 { --y: 90% }
@media(max-width: 1120px), (max-height: 790px) {
  .portal { min-width: 125px; font-size: 14px; padding: 12px; gap: 7px }
  .astra h1 { font-size: min(7.6vw, 86px) }
  .english h1 { font-size: min(5.5vw, 80px) }
  .space { justify-self: center }
}
@media (min-width: 851px) and (max-width: 1199px) {
  .portal { min-width: 0; padding: 12px; gap: 7px; font-size: 14px }
  .portal svg:last-child { display: none }
  .space { translate: 2% 0 }
  .guide { width: 90% }
  .p2 { --x: 12% }
  .p3 { --x: 88% }
}
@media(max-width: 850px) {
  .stage { display: flex; flex-direction: column; justify-content: center; width: 94%; padding: 18px 0; gap: 20px }
  .copy { text-align: center; width: 100% }
  .guide { min-height: 62px; padding: 7px 14px; margin: auto; gap: 0 10px; font-size: 14px }
  .description { font-size: 13px }
  .site-mark, .actions { justify-content: center; margin-inline: auto }
  .site-mark { font-size: 11px }
  .site-mark img { width: 32px; height: 32px }
  [data-background-theme="christmas"] .site-mark img { width: 28px; height: 28px }
  .astra h1 { font-size: min(10vw,66px); margin: 16px 0 }
  .astra h1 > span { display: inline-block }
  .owner { font-size: .85em; line-height: inherit }
  .english h1 { font-size: min(7vw,54px) }
  .english h1 span + span { margin-left: .2em }
  .space { width: min(95%, clamp(290px, 100svh - 546px, 485px)); aspect-ratio: 1 }
  .space canvas { height: 100%; top: 0 }
  .art { inset: 16% }
  .actions { margin-top: 13px }
  .actions a, .actions button { height: 36px; font-size: 13px }
  .actions button { width: 36px }
  .p2 { --x: 13% }
  .p3 { --x: 87% }
}
@media(max-width: 550px) {
  .portal { min-width: 0; padding: 10px; font-size: 13px; gap: 6px; border-radius: 12px; min-height: 44px }
  .portal svg:last-child { display: none }
  .portal svg:first-child { width: 16px }
  .english .portal { font-size: 12px }
  .stage { gap: 20px; padding-top: 22px }
}
@media(max-width: 850px) and (max-height: 1050px) {
  .stage { gap: 14px; padding-top: 18px }
  .astra h1 { margin: 10px 0; font-size: min(10vw, 44px) }
  .english h1 { font-size: min(7vw,36px) }
  .actions { margin-top: 10px }
  .portal { min-width: 0; gap: 5px; font-size: 13px; padding: 10px }
  .portal svg:last-child { display: none }
}
@media(max-width: 850px) and (max-height: 775px) {
  .guide { grid-column: 1 / -1; display: flex; justify-content: center; padding: 5px; font-size: 12px; min-height: 32px; width: 100% }
  .guide .step, .guide svg { display: none }
  .description { font-size: 11px }
  .stage { padding-top: 8px; gap: 12px }
  .copy { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 4px; width: 94% }
  .site-mark { gap: 6px; font-size: 9px }

  .actions { grid-area: 1 / 2; margin: 0; gap: 6px }
  .actions a { gap: 5px; padding: 0 10px }
  .astra h1 { grid-column: 1 / -1; margin: 6px 0 }
  .english h1 { font-size: 6.6vw }
  .space { width: min(94%, clamp(245px, 100svh - 419px, 350px)) }
}
@media(max-width: 1199px) {
  .step { grid-row: 1 }
  .ticks { display: none }
  .description { grid-column: 1 / 3 }
}
@media (max-width: 370px) {
  .english .p2 { --x: 19% }
  .english .p3 { --x: 82% }
}
@media(prefers-reduced-motion: reduce) {
  .astra *, .enter .base { transition: none !important; animation: none }
  .portal.selected, .portal:is(:hover,:focus-visible), .actions :is(a,button):hover { transform: none }
}
</style>
