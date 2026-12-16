<script setup lang="ts">
import { computed, inject, onMounted, onUnmounted, ref, watch, type Ref } from 'vue'
import { useData, useRoute } from 'vitepress'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Maximize2, Pause, Play, X } from 'lucide-vue-next'
import fallbackUrl from './assets/map-banners/101000000.webp?url'

// 工具頁提供的控制列位置；其他頁面為空，控制列固定在左下角。
const controlsSlot = inject<Ref<HTMLElement | null>>('mapleForestControls')!
// 由 Layout 保存，重新進入時不再嘗試建立 WebGL。
const fallback = inject<Ref<boolean>>('mapleForestFallback')!
const route = useRoute()
const { isDark, lang } = useData()
const en = computed(() => lang.value.startsWith('en'))
const canvas = ref<HTMLCanvasElement>()
const viewer = ref<HTMLDialogElement>()
const exploring = ref(false)
const destination = ref(0)
const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
const paused = ref(motion.matches)
const available = ref(false)
let scene: ReturnType<typeof import('./components/forestScene').buildForest> | undefined
let context: WebGL2RenderingContext | null = null
const arrows = [['ArrowLeft', ArrowLeft, '往左', 'Left'], ['ArrowUp', ArrowUp, '前進', 'Forward'], ['ArrowDown', ArrowDown, '後退', 'Back'], ['ArrowRight', ArrowRight, '往右', 'Right']] as const
const held = new Set<string>()
const walk = { x: 0, z: 0, vx: 0, vz: 0, bob: 0 }
let running = false, stride = 0
let frame = 0, time = 0, last = 0, x = 0, y = 0, targetX = 0, targetY = 0, view = 0

function step(seconds: number) {
  const speed = running ? 8.5 : 4.8
  const ease = Math.min(1,seconds*5)
  walk.vx += ((Number(held.has('ArrowRight'))-Number(held.has('ArrowLeft')))*speed*.75-walk.vx)*ease
  walk.vz += ((Number(held.has('ArrowUp'))-Number(held.has('ArrowDown')))*speed-walk.vz)*ease
  const side = view*6.85, start = 14.75-Math.abs(view)*3.4
  // 樹屋前方可左右走動；越過吊橋後，路會收窄成林間棧道，並一路往深處延伸。
  const depth = Math.min(15.5,start-walk.z-walk.vz*seconds)
  const open = Math.max(0,Math.min(1,(depth-3)/3.5))
  const width = .8+1.3*Math.max(0,Math.min(1,(depth+12)/6))+open*open*(3-2*open)*5.4
  walk.z = start-depth
  walk.x = Math.max(-width,Math.min(width,side+walk.x+walk.vx*seconds))-side
  const pace = Math.hypot(walk.vx,walk.vz)
  stride += pace*seconds*1.9
  walk.bob = paused.value ? 0 : Math.sin(stride)*Math.min(1,pace/5)*.075
}
function walking() { return exploring.value && (held.size > 0 || Math.hypot(walk.vx,walk.vz) > .02) }
function press(event: KeyboardEvent) {
  running = event.shiftKey
  if (!event.key.startsWith('Arrow')) return
  event.preventDefault()
  if (!event.repeat) go(event.key)
}
function release(event: KeyboardEvent) {
  running = event.shiftKey
  held.delete(event.key)
}
function go(key: string) {
  const idle = paused.value && !walking()
  held.add(key)
  if (idle) refresh()
}
function stop() { held.clear() }
function resetWalk() {
  stop()
  Object.assign(walk,{ x: 0, z: 0, vx: 0, vz: 0, bob: 0 })
}
function visit(index: number) {
  resetWalk()
  destination.value = index
  refresh()
}

function draw(now: number) {
  const elapsed = now-last
  if (!last || elapsed >= (innerWidth < 768 ? 32 : exploring.value ? 14 : 32)) {
    if (last && !paused.value) time += Math.min(80,elapsed)/1000
    if (last && exploring.value) step(Math.min(80,elapsed)/1000)
    last = now
    x += (targetX-x)*.09
    y += (targetY-y)*.09
    view += (destination.value-view)*(paused.value ? 1 : .085)
    scene!.draw(time,x,y,view,exploring.value,walk)
  }
  if (!paused.value || walking()) frame = requestAnimationFrame(draw)
}
function refresh() {
  cancelAnimationFrame(frame)
  last = 0
  if (!scene || document.hidden) return
  scene.palette(isDark.value)
  draw(performance.now())
}
function resize() {
  scene?.resize(innerWidth,innerHeight)
  refresh()
}
function move(event: PointerEvent) {
  if (paused.value || (event.pointerType === 'touch' && !exploring.value)) return
  targetX = event.clientX/innerWidth*2-1
  targetY = event.clientY/innerHeight*2-1
}
function setMotion() { paused.value = motion.matches }

watch([isDark,paused,destination,exploring], refresh)
const announceWalk = (walking: boolean) => window.dispatchEvent(new CustomEvent('holybear-forest-walk', { detail: walking }))
watch(exploring, announceWalk)
watch(() => route.path, () => viewer.value?.close())
onMounted(async () => {
  if (fallback.value) return
  const surface = canvas.value!
  context = surface.getContext('webgl2', { antialias: true, alpha: false })
  if (!context) { fallback.value = true; return }
  const { buildForest } = await import('./components/forestScene')
  if (!surface.isConnected) return
  scene = buildForest(surface,context,refresh)
  available.value = true
  resize()
  window.addEventListener('resize',resize)
  window.addEventListener('blur',stop)
  window.addEventListener('pointermove',move)
  document.addEventListener('visibilitychange',refresh)
  motion.addEventListener('change',setMotion)
})
onUnmounted(() => {
  if (exploring.value) announceWalk(false)
  cancelAnimationFrame(frame)
  window.removeEventListener('resize',resize)
  window.removeEventListener('blur',stop)
  window.removeEventListener('pointermove',move)
  document.removeEventListener('visibilitychange',refresh)
  motion.removeEventListener('change',setMotion)
  scene?.dispose()
  scene = undefined
  context?.getExtension('WEBGL_lose_context')?.loseContext()
})
</script>

<template>
  <dialog ref="viewer" class="forest-viewer" :aria-label="en ? 'Forest walk' : '森林漫遊'" @keydown="press" @keyup="release" @close="exploring = false; visit(0)">
    <div class="forest-controls places">
      <button v-for="(place,i) in (en ? ['Ladders','Bridge','Village'] : ['林間木梯','林間吊橋','樹屋村落'])" :key="place" :aria-pressed="destination === i-1" @click="visit(i-1)">{{ place }}</button>
      <button :aria-label="en ? 'Close' : '返回頁面'" @click="viewer?.close()"><X :size="18" /></button>
    </div>
    <p class="forest-hint">{{ en ? 'Arrow keys to walk, Shift to run, mouse to look around' : '方向鍵走動，按住 Shift 奔跑，移動滑鼠環顧四周' }}</p>
    <div class="forest-controls forest-pad">
      <button v-for="[key,icon,zh,label] in arrows" :key="key" :aria-label="en ? label : zh" @pointerdown.prevent="go(key)" @pointerup="held.delete(key)" @pointerleave="held.delete(key)" @pointercancel="held.delete(key)" @contextmenu.prevent><component :is="icon" :size="22" /></button>
    </div>
  </dialog>
  <Teleport :to="exploring ? viewer! : '#maple-scene-host'">
    <img v-if="fallback" class="forest-world" :src="fallbackUrl" alt="">
    <canvas v-else ref="canvas" class="forest-world" aria-hidden="true"></canvas>
  </Teleport>
  <Teleport :to="controlsSlot" :disabled="!controlsSlot">
  <div v-if="!fallback" class="forest-controls" :class="{ 'global-forest': !controlsSlot }">
    <button :disabled="!available" @click="exploring = true; viewer?.showModal()"><Maximize2 :size="15" />{{ en ? 'Forest walk' : '森林漫遊' }}</button>
    <button :aria-label="paused ? (en ? 'Play' : '播放場景動畫') : (en ? 'Pause' : '暫停場景動畫')" @click="paused = !paused"><component :is="paused ? Play : Pause" :size="16" /></button>
  </div>
  </Teleport>
</template>

<style>
.forest-world, .forest-viewer {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100dvh;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: none;
  background: linear-gradient(#355765, #8fc6b1);
}
.forest-controls-slot { display: flow-root }
.theme-mapleforest .forest-controls-slot { min-height: 64px }
.forest-world { z-index: -1; pointer-events: none; object-fit: cover }
.forest-viewer[open] { touch-action: none; isolation: isolate }
body:has(.forest-viewer[open]) { overflow: hidden }
.forest-controls {
  z-index: 31;
  width: fit-content;
  margin: 18px auto 0;
  display: flex;
  padding: 4px;
  gap: 2px;
  border: 1px solid #00ffee55;
  border-radius: 18px;
  background: #0d222ce8;
  color: #e4ffff;
  box-shadow: 0 8px 24px #021a2540;
}
.forest-controls.global-forest { position: fixed; bottom: max(12px, env(safe-area-inset-bottom)); left: 12px }
body:has(.VPNavScreen) .global-forest { visibility: hidden }
.forest-controls.places { position: fixed; bottom: max(12px, env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%) }
.forest-controls button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 11px;
  border-radius: 13px;
  font: 600 13px/1.2 var(--vp-font-family-base);
  white-space: nowrap;
  color: inherit;
}
.forest-controls button:is(:hover,:focus-visible,[aria-pressed="true"]) { background: var(--vp-c-brand); color: #172c3b }
.forest-hint {
  position: fixed;
  z-index: 31;
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + 58px);
  left: 50%;
  width: max-content;
  max-width: calc(100vw - 24px);
  margin: 0;
  transform: translateX(-50%);
  color: #fff;
  font-size: 13px;
  text-align: center;
  text-shadow: 0 1px 3px #021522, 0 0 10px #021522;
  pointer-events: none;
}
.forest-controls.forest-pad { display: none }
@media (pointer: coarse) {
  .forest-hint { display: none }
  .forest-controls.forest-pad { position: fixed; display: flex; left: 50%; bottom: calc(max(12px, env(safe-area-inset-bottom)) + 64px); transform: translateX(-50%) }
  .forest-controls.forest-pad button { justify-content: center; width: 56px; min-height: 52px; touch-action: none; user-select: none }
}
@media (max-width: 600px) {
  .forest-controls { margin-top: 12px }
  .forest-controls button { font-size: 12px; padding: 0 8px; min-height: 42px }
}
@media (max-width: 1199px) {
  .forest-controls.global-forest {
    left: var(--hb-floating-control-right, 10px);
    bottom: max(var(--hb-floating-music-bottom, 24px), calc(12px + env(safe-area-inset-bottom)));
    flex-direction: column;
    align-items: center;
    box-sizing: border-box;
    width: 46px;
    margin: 0;
    padding: 4px 1px;
    gap: 4px;
    border-radius: 16px;
  }
  .forest-controls.global-forest button {
    justify-content: center;
    width: 42px;
    min-width: 42px;
    height: 48px;
    min-height: 42px;
    padding: 0;
    gap: 0;
    border-radius: 13px;
    font-size: 0;
    line-height: 0;
  }
}
body:has(.forest-world) .maple-landscape::before { background: linear-gradient(110deg, #102538 20%, #24514b99) }
body:has(.forest-world) #maplestory-root .maple-landscape { background: #13253b55; min-height: 0; padding-block: 16px; border-color: #00ffee50 }
body:has(.forest-world) .maple-stage.is-prompt { background: var(--stage-bg); padding: 8px 14px }
#maplestory-root > div > div:has(> .maple-landscape) { padding-top: 16px; gap: 16px }
#maplestory-root .maple-search-secondary { margin-top: -4px }
body:has(.forest-world) #maplestory-root .maple-sync-notice { background: var(--vp-c-bg) !important }
html body:has(.forest-world) #app .VPNav .VPNavBar.top :is(.VPNavBarTitle .title, .VPNavBarMenuLink, .VPFlyout > .button, .VPSocialLink) {
  color: #fff !important;
  text-shadow: 0 1px 3px #021522, 0 0 8px #021522 !important;
}
html body:has(.forest-world) #app .VPNavBar.top .VPNavBarHamburger :is(.top,.middle,.bottom) {
  background: white !important;
  box-shadow: 0 1px 3px #021522;
}
</style>
