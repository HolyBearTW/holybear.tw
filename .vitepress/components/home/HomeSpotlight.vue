<script setup lang="ts">
import { vGlass } from '../../theme/fuwari/utils/liquidGlass'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { withBase } from 'vitepress'
import avatar from '../../theme/assets/images/holybear-ice.webp?url'

const props = defineProps<{
  en: boolean
  paused: boolean
  themeId: string
}>()

const halloween = computed(() => props.themeId === 'halloween')
const cssHalo = ref(true)
const stage = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()

const stats = computed(() => props.en
  ? [
      { value: '80+', label: 'Interactive themes' },
      { value: '3D', label: 'Walkable open world' },
      { value: '100%', label: 'Free open-source tools' },
    ]
  : [
      { value: '80+', label: '互動佈景主題' },
      { value: '3D', label: '可漫遊開放世界' },
      { value: '100%', label: '免費開源工具' },
    ])

let dispose: (() => void) | undefined
let refreshScene: (() => void) | undefined

function is3dScene(themeId: string) {
  return themeId === 'mapleforest' || themeId === 'henesys'
}

onMounted(() => {
  const stageEl = stage.value
  if (!stageEl) return

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  const compact = window.matchMedia('(max-width: 959px), (pointer: coarse)')
  const coarse = window.matchMedia('(hover: none), (pointer: coarse), (max-width: 720px)')
  const rig = stageEl.querySelector<HTMLElement>('.hb-spotlight-rig')

  let portal: ReturnType<typeof import('../crystalPortal').createPortal> | undefined
  let loading = false
  let fps = 24
  let x = 0
  let y = 0
  let time = 0
  let last = 0
  let frame = 0
  let visible = false
  let tiltX = 0
  let tiltY = 0
  let tiltFrame = 0
  let tilting = false
  let idleId = 0
  let idleTimer = 0
  let alive = true

  function motionOff() {
    return props.paused || reduce.matches
  }

  function skipPortal() {
    const theme = props.themeId || document.documentElement.dataset.backgroundTheme || ''
    return compact.matches
      || document.documentElement.classList.contains('holy-bear-constrained-device')
      || reduce.matches
      || is3dScene(theme)
  }

  function cancelIdle() {
    if (idleId) {
      window.cancelIdleCallback?.(idleId)
      idleId = 0
    }
    if (idleTimer) {
      window.clearTimeout(idleTimer)
      idleTimer = 0
    }
  }

  function scheduleIdle(task: () => void) {
    cancelIdle()
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(() => {
        idleId = 0
        task()
      }, { timeout: 1400 })
      return
    }
    idleTimer = window.setTimeout(() => {
      idleTimer = 0
      task()
    }, 1400)
  }

  function surfaceEl() {
    return canvas.value
  }

  function palette() {
    const surface = surfaceEl()
    const style = getComputedStyle(stageEl)
    const html = document.documentElement
    const width = surface?.clientWidth || stageEl.clientWidth
    fps = width < 480 || ['gravityfield', 'coretower', 'sunsetskycity', 'mapleforest'].includes(html.dataset.backgroundTheme || '') ? 20 : 24
    const a = style.getPropertyValue('--hb-a').trim() || style.getPropertyValue('--a').trim() || '#7ad7ea'
    const b = style.getPropertyValue('--hb-b').trim() || style.getPropertyValue('--b').trim() || '#c9b6ff'
    portal?.palette(a, b, html.classList.contains('dark'))
    refresh()
  }

  function dropPortal() {
    cancelAnimationFrame(frame)
    frame = 0
    last = 0
    portal?.dispose()
    portal = undefined
    loading = false
    cssHalo.value = true
  }

  async function start() {
    if (!alive || loading || portal || skipPortal()) return
    const surface = surfaceEl()
    if (!surface) return
    loading = true
    const { createPortal } = await import('../crystalPortal')
    if (!alive || !surface.isConnected || skipPortal()) {
      loading = false
      cssHalo.value = true
      return
    }
    const context = surface.getContext('webgl2', { alpha: true, antialias: true })
    if (!context) {
      loading = false
      cssHalo.value = true
      return
    }
    portal = createPortal(surface, context)
    cssHalo.value = false
    loading = false
    resize()
  }

  function draw(now: number) {
    frame = 0
    const elapsed = now - last
    if (elapsed >= 1000 / fps - 1 || !last) {
      time += Math.min(elapsed, 60) / 1000
      last = now
      portal!.draw(time, x, y, 0)
    }
    if (visible && !motionOff() && !document.hidden) frame = requestAnimationFrame(draw)
  }

  function refresh() {
    cancelAnimationFrame(frame)
    frame = 0
    last = 0
    if (skipPortal()) {
      cancelIdle()
      if (portal) dropPortal()
      else cssHalo.value = true
      return
    }
    if (!portal) {
      cssHalo.value = true
      return
    }
    if (!visible || document.hidden) return
    if (!motionOff()) draw(performance.now())
  }

  function resize() {
    const surface = surfaceEl()
    if (!surface || !portal) return
    const pixels = Math.min(720, Math.round(surface.clientWidth * Math.min(window.devicePixelRatio, 1.5)))
    portal.resize(pixels)
    palette()
  }

  function canTilt(event?: PointerEvent) {
    if (reduce.matches || coarse.matches) return false
    if (event && event.pointerType === 'touch') return false
    return true
  }

  function applyTilt() {
    tiltFrame = 0
    if (!rig) return
    rig.style.transform = `perspective(1000px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`
  }

  function queueTilt() {
    if (!tiltFrame) tiltFrame = requestAnimationFrame(applyTilt)
  }

  function resetTilt() {
    tilting = false
    tiltX = 0
    tiltY = 0
    x = 0
    y = 0
    stageEl.style.setProperty('--mx', '50%')
    stageEl.style.setProperty('--my', '42%')
    if (!rig) return
    rig.style.transition = reduce.matches ? 'none' : 'transform 420ms cubic-bezier(.2,.8,.2,1)'
    queueTilt()
  }

  function move(event: PointerEvent) {
    if (!canTilt(event)) return
    const box = stageEl.getBoundingClientRect()
    if (!box.width || !box.height) return
    const nx = Math.max(-1, Math.min(1, (event.clientX - box.left) / box.width * 2 - 1))
    const ny = Math.max(-1, Math.min(1, (event.clientY - box.top) / box.height * 2 - 1))
    x = nx
    y = ny
    tiltY = nx * 6
    tiltX = -ny * 6
    stageEl.style.setProperty('--mx', ((event.clientX - box.left) / box.width * 100).toFixed(1) + '%')
    stageEl.style.setProperty('--my', ((event.clientY - box.top) / box.height * 100).toFixed(1) + '%')
    if (rig) {
      if (!tilting) {
        tilting = true
        rig.style.transition = 'none'
      }
      queueTilt()
    }
  }

  function preparePortal() {
    if (!alive || skipPortal() || portal || loading) {
      refresh()
      return
    }
    void start()
  }

  function motionChanged() {
    if (reduce.matches || coarse.matches) resetTilt()
    if (skipPortal()) {
      cancelIdle()
      refresh()
      return
    }
    if (!portal && !loading) scheduleIdle(preparePortal)
    refresh()
  }

  const size = new ResizeObserver(() => {
    if (portal) resize()
  })
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    refresh()
  })
  const themeObserver = new MutationObserver(() => {
    motionChanged()
    palette()
  })

  size.observe(stageEl)
  view.observe(stageEl)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-background-theme'] })
  stageEl.addEventListener('pointermove', move)
  stageEl.addEventListener('pointerleave', resetTilt)
  document.addEventListener('visibilitychange', refresh)
  reduce.addEventListener('change', motionChanged)
  compact.addEventListener('change', motionChanged)
  coarse.addEventListener('change', motionChanged)
  refreshScene = () => {
    if (skipPortal()) {
      cancelIdle()
      refresh()
      return
    }
    if (!portal && !loading) scheduleIdle(preparePortal)
    refresh()
  }

  cssHalo.value = true
  if (!skipPortal()) scheduleIdle(preparePortal)
  else refresh()

  dispose = () => {
    alive = false
    cancelIdle()
    cancelAnimationFrame(frame)
    cancelAnimationFrame(tiltFrame)
    view.disconnect()
    size.disconnect()
    themeObserver.disconnect()
    stageEl.removeEventListener('pointermove', move)
    stageEl.removeEventListener('pointerleave', resetTilt)
    document.removeEventListener('visibilitychange', refresh)
    reduce.removeEventListener('change', motionChanged)
    compact.removeEventListener('change', motionChanged)
    coarse.removeEventListener('change', motionChanged)
    portal?.dispose()
    portal = undefined
    refreshScene = undefined
  }
})

watch(() => props.paused, () => refreshScene?.())
watch(() => props.themeId, () => refreshScene?.())

onUnmounted(() => {
  dispose?.()
})
</script>

<template>
  <section
    class="hb-spotlight-section"
    :class="{ paused, halloween, 'css-halo': cssHalo }"
    :aria-label="en ? 'About the builder' : '站長立繪與理念'"
  >
    <div ref="stage" class="hb-spotlight-stage">
      <div class="hb-spotlight-vignette" aria-hidden="true"></div>
      <div class="hb-spotlight-frame">
        <div class="hb-spotlight-rig">
          <canvas ref="canvas" aria-hidden="true"></canvas>
          <div class="hb-spotlight-halo" aria-hidden="true">
            <span class="hb-spotlight-halo-glow"></span>
            <span class="hb-spotlight-orbit hb-spotlight-orbit-outer"></span>
            <span class="hb-spotlight-orbit hb-spotlight-orbit-inner"></span>
          </div>
          <div class="hb-spotlight-pool" aria-hidden="true"></div>
          <div class="hb-spotlight-art">
            <div class="hb-spotlight-photo">
              <img
                v-if="!halloween"
                class="no-zoom"
                :src="avatar"
                :alt="en ? 'HolyBear character artwork' : '聖小熊立繪'"
                width="1040"
                height="693"
                decoding="async"
              >
              <img
                v-else
                class="seasonal no-zoom"
                src="../../theme/background/assets/halloween/halloween-tech-island-character.png"
                :alt="en ? 'HolyBear Halloween artwork' : '聖小熊萬聖節立繪'"
                width="720"
                height="720"
                loading="lazy"
                decoding="async"
              >
              <span class="hb-spotlight-sheen" aria-hidden="true"></span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="hb-spotlight-copy">
      <p class="hb-spotlight-kicker">HOLYBEARTW · INDEPENDENT BUILDER</p>
      <h2>
        <template v-if="en"><span>Tools born from passion,</span> <span>a site built like a world.</span></template>
        <template v-else><span>把興趣寫成工具，</span><span>把網站打造成世界。</span></template>
      </h2>
      <p class="hb-spotlight-lead">
        <template v-if="en">
          <a :href="withBase('/en/company')">HolyBearTW</a> builds web tools and interactive experiences for players and makers.
          Reach the studio at <a href="mailto:holybear@holybear.tw">holybear@holybear.tw</a>.
        </template>
        <template v-else>
          <a :href="withBase('/company')">HolyBearTW</a> 開發網頁工具與互動體驗，提供遊戲資料查詢、戰力分析與 AI 輔助內容功能。
          聯絡信箱 <a href="mailto:holybear@holybear.tw">holybear@holybear.tw</a>。
        </template>
      </p>
      <div class="hb-spotlight-stats">
        <article v-for="item in stats" :key="item.value + item.label" class="hb-spotlight-card">
          <strong>{{ item.value }}</strong>
          <span>{{ item.label }}</span>
        </article>
      </div>
      <div class="hb-spotlight-actions">
        <a v-glass="'lens'" class="hb-glass-cta" :href="withBase(en ? '/en/about' : '/about')">
          {{ en ? 'Meet the builder →' : '認識站長 →' }}
        </a>
        <a v-glass="'lens'" class="hb-glass-cta" :href="withBase(en ? '/en/sponsor' : '/sponsor')">
          {{ en ? 'Support this work' : '贊助支持' }}
        </a>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hb-spotlight-section {
  --ink: var(--hb-home-title, var(--hb-surface-ink, #1d1d1f));
  --sub: var(--hb-home-muted, color-mix(in srgb, var(--ink) 72%, transparent));
  --accent: var(--hb-home-accent, #7ad7ea);
  --line: var(--hb-surface-edge, color-mix(in srgb, var(--ink) 14%, transparent));
  --wash: color-mix(in srgb, var(--accent) 6%, transparent);
  --mx: 50%;
  --my: 42%;
  display: grid;
  grid-template-columns: minmax(0, 1.618fr) minmax(0, 1fr);
  align-items: center;
  gap: clamp(28px, 4vw, 64px);
  width: min(1180px, 92%);
  margin: 0 auto;
  padding: clamp(28px, 4vw, 48px) 0 clamp(24px, 3.5vw, 40px);
  color: var(--ink);
  text-shadow: var(--hb-home-shadow, none);
  font-variant-numeric: tabular-nums;
}
.hb-spotlight-stage {
  position: relative;
  isolation: isolate;
  min-height: auto;
  display: grid;
  place-items: center;
  perspective: 1000px;
}
.hb-spotlight-vignette {
  position: absolute;
  inset: -22% -28%;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 56% 60% at 50% 50%, rgb(0 8 16 / 50%) 0%, rgb(0 10 18 / 26%) 34%, rgb(0 8 14 / 10%) 62%, rgb(0 8 14 / 3%) 82%, transparent 100%);
}
.hb-spotlight-frame {
  position: relative;
  z-index: 1;
  width: min(100%, 560px);
  aspect-ratio: 3 / 2;
}
.hb-spotlight-rig {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  transform: perspective(1000px) rotateX(0deg) rotateY(0deg);
  transform-style: preserve-3d;
  will-change: transform;
}
.hb-spotlight-pool {
  position: absolute;
  inset: 10% 6%;
  pointer-events: none;
  background: radial-gradient(ellipse 68% 72% at 50% 46%, rgb(4 10 18 / 46%) 0%, rgb(4 10 18 / 18%) 46%, rgb(4 10 18 / 6%) 72%, transparent 100%);
  filter: blur(14px);
}
.hb-spotlight-stage canvas {
  position: absolute;
  inset: -6%;
  width: 112%;
  height: 112%;
  opacity: .38;
  pointer-events: none;
  filter: saturate(.82);
}
.hb-spotlight-section.css-halo canvas {
  opacity: 0;
  visibility: hidden;
}
.hb-spotlight-halo {
  position: absolute;
  inset: -6%;
  pointer-events: none;
  opacity: 0;
}
.hb-spotlight-section.css-halo .hb-spotlight-halo {
  opacity: 1;
}
.hb-spotlight-halo-glow {
  position: absolute;
  inset: 10%;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 44%, color-mix(in srgb, var(--accent) 18%, transparent) 0%, color-mix(in srgb, var(--accent) 6%, transparent) 38%, transparent 68%);
  opacity: .9;
}
.hb-spotlight-orbit {
  position: absolute;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--accent) 26%, transparent);
  transform: rotate(0deg);
  will-change: transform;
}
.hb-spotlight-orbit-outer {
  inset: 5%;
  animation: hb-spotlight-orbit 36s linear infinite;
}
.hb-spotlight-orbit-inner {
  inset: 13%;
  border-color: color-mix(in srgb, var(--accent) 16%, transparent);
  animation: hb-spotlight-orbit 48s linear infinite reverse;
}
.hb-spotlight-orbit::before {
  content: '';
  position: absolute;
  top: -2px;
  left: 50%;
  width: 4px;
  height: 4px;
  margin-left: -2px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--accent) 72%, #fff);
  opacity: .72;
}
.hb-spotlight-section.paused .hb-spotlight-orbit {
  animation-play-state: paused;
}
@keyframes hb-spotlight-orbit {
  to { transform: rotate(360deg); }
}
.hb-spotlight-art {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
  background: none;
  box-shadow: none;
  border-radius: 0;
}
.hb-spotlight-photo {
  position: relative;
  width: 100%;
  border-radius: 32px;
  overflow: hidden;
  border: 1px solid rgb(186 248 255 / 42%);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 55%),
    0 24px 60px -14px rgb(2 16 28 / 52%),
    0 0 0 1px rgb(255 255 255 / 12%);
}
.hb-spotlight-art img {
  display: block;
  width: 100%;
  height: auto;
  max-height: 100%;
  margin: 0;
  object-fit: contain;
  mix-blend-mode: normal;
  pointer-events: none;
}
.hb-spotlight-art .seasonal {
  object-fit: contain;
  mix-blend-mode: normal;
}
.hb-spotlight-sheen {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: radial-gradient(220px circle at var(--mx) var(--my), rgb(255 255 255 / 18%), transparent 65%);
  mix-blend-mode: screen;
  opacity: .75;
}
.hb-spotlight-copy {
  position: relative;
  isolation: isolate;
}
.hb-spotlight-copy::before {
  content: '';
  position: absolute;
  inset: -96px -88px;
  z-index: -1;
  pointer-events: none;
  opacity: 0;
  background: radial-gradient(ellipse 46% 44% at 50% 50%, rgb(4 16 28 / 38%) 0%, rgb(4 16 28 / 16%) 48%, transparent 94%);
}
.hb-spotlight-kicker {
  margin: 0 0 14px;
  color: var(--sub);
  font: 650 12px/1.4 ui-monospace, "Maple Mono", monospace;
  letter-spacing: .16em;
  text-shadow: var(--hb-home-shadow, none);
}
.hb-spotlight-copy h2 {
  margin: 0 0 16px;
  padding: 0;
  border: 0;
  color: var(--ink);
  font-size: clamp(28px, 3.4vw, 44px);
  line-height: 1.08;
  letter-spacing: -.035em;
  font-weight: 700;
  text-wrap: pretty;
  text-shadow: var(--hb-home-shadow, none);
}
.hb-spotlight-copy h2 span { display: inline-block; }
.hb-spotlight-lead {
  margin: 0 0 28px;
  max-width: 36em;
  color: var(--sub);
  font-size: 16px;
  line-height: 1.65;
  text-shadow: var(--hb-home-shadow, none);
}
.hb-spotlight-lead a {
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 3px;
  text-shadow: var(--hb-home-shadow, none);
}
.hb-spotlight-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  margin-bottom: 28px;
  padding-top: 22px;
  border-top: 1px solid color-mix(in srgb, currentColor 18%, transparent);
}
.hb-spotlight-card {
  display: grid;
  gap: 8px;
  padding: 0 18px 0 0;
  border: 0;
  border-radius: 0;
  background: none;
  box-shadow: none;
  color: var(--ink);
  text-shadow: var(--hb-home-shadow, none);
}
.hb-spotlight-card + .hb-spotlight-card {
  padding-left: 18px;
  border-left: 1px solid color-mix(in srgb, currentColor 18%, transparent);
}
.hb-spotlight-card strong {
  color: var(--ink);
  font-size: clamp(2rem, 3.2vw, 2.75rem);
  font-weight: 650;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.hb-spotlight-card span {
  color: var(--sub);
  font-size: 12px;
  line-height: 1.4;
  text-shadow: var(--hb-home-shadow, none);
}
.hb-spotlight-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.hb-glass-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 44px;
  padding: 10px 18px;
  border-radius: 99px;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}
:where(.hb-glass-cta) {
  color: var(--accent);
  background: var(--wash);
  border: 1px solid var(--line);
}
.hb-spotlight-section :is(a, button):focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 3px;
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .hb-glass-cta { transition: transform .22s ease, border-color .22s ease; }
  .hb-glass-cta:hover { transform: translateY(-2px); border-color: var(--accent); }
}
@media (width > 900px) {
  .hb-spotlight-stage { align-self: end; }
}
@media (max-width: 900px) {
  .hb-spotlight-section {
    --ink: var(--hb-surface-ink, #091d2c);
    --sub: var(--hb-surface-muted, #2f4558);
    width: calc(100% - 28px);
    grid-template-columns: minmax(0, 1fr);
    margin: 18px auto 14px;
    padding: 14px 16px 22px;
    gap: 18px;
    border-radius: 26px;
    border: 1px solid var(--hb-surface-edge, var(--line));
    background: var(--hb-surface-fill, rgb(245 251 255 / 72%));
    -webkit-backdrop-filter: var(--hb-surface-filter, blur(10px) saturate(135%));
    backdrop-filter: var(--hb-surface-filter, blur(10px) saturate(135%));
    box-shadow: var(--hb-surface-shadow, 0 8px 28px #0924390a);
    text-shadow: none;
  }
  .hb-spotlight-stage { min-height: 0; }
  .hb-spotlight-frame { width: 100%; }
  .hb-spotlight-photo { border-radius: 18px; }
  .hb-spotlight-halo,
  .hb-spotlight-vignette,
  .hb-spotlight-pool { display: none; }
  .hb-spotlight-copy { text-align: left; }
  .hb-spotlight-copy::before { display: none !important; }
  .hb-spotlight-copy,
  .hb-spotlight-copy :is(h2, p, a, span, strong, article) {
    text-shadow: none !important;
  }
  .hb-spotlight-copy h2 {
    font-size: clamp(23px, 6.4vw, 30px);
    line-height: 1.24;
  }
  .hb-spotlight-stats {
    margin-bottom: 0;
    padding-top: 16px;
    border-top: 1px solid color-mix(in srgb, var(--hb-surface-ink, currentColor) 14%, transparent);
  }
  .hb-spotlight-card {
    padding: 2px 8px;
    text-align: center;
    overflow-wrap: anywhere;
  }
  .hb-spotlight-card + .hb-spotlight-card {
    padding-left: 8px;
    border-left: 1px solid color-mix(in srgb, var(--hb-surface-ink, currentColor) 14%, transparent);
  }
  .hb-spotlight-card strong { font-size: clamp(22px, 6.2vw, 28px); }
  .hb-spotlight-card span {
    font-size: 11.5px;
    line-height: 1.35;
  }
  .hb-spotlight-actions {
    margin-top: 18px;
    flex-wrap: nowrap;
  }
}
@media (prefers-reduced-motion: reduce) {
  .hb-spotlight-rig,
  .hb-glass-cta { transition: none !important; }
  .hb-spotlight-sheen { display: none; }
  .hb-spotlight-orbit { animation: none; will-change: auto; }
  .hb-glass-cta:hover { transform: none; }
}
</style>
