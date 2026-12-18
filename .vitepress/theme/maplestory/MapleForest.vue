<script setup lang="ts">
import { computed, inject, onMounted, onUnmounted, ref, shallowReactive, watch, type Ref } from 'vue'
import { useData, useRoute } from 'vitepress'
import { ArrowDown, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUp, CloudSun, Compass, Maximize2, Pause, Play, X } from 'lucide-vue-next'
import type { Backdrop, Weather } from './components/forestScene'
import { LEFT_LADDER_MAX, LEFT_LADDER_MIN, LEFT_LADDER_STOP } from './components/forestVillage'

// 工具頁提供的控制列位置；其他頁面為空，控制列固定在左下角。
const controlsSlot = inject<Ref<HTMLElement | null>>('mapleForestControls')!
const route = useRoute()
const { isDark, lang } = useData()
const en = computed(() => lang.value.startsWith('en'))
const canvas = ref<HTMLCanvasElement>()
const viewer = ref<HTMLDialogElement>()
const viewTools = ref<HTMLElement>()
const exploring = ref(false)
const weather = ref<Weather>('auto')
const backdrop = ref<Backdrop>('forest')
const destination = ref(0)
const encounter = ref('')
const choosing = ref(false)
const level = ref<'upper' | 'lower' | ''>('')
let motion: MediaQueryList
const paused = ref(false)
const available = ref(false)
let scene: ReturnType<typeof import('./components/forestScene').buildForest> | undefined
const ladders = computed(() => available.value ? scene!.villageClimbs : [])
let context: WebGL2RenderingContext | null = null
const arrows = [['ArrowLeft', ArrowLeft, '往左', 'Left'], ['ArrowUp', ArrowUp, '前進', 'Forward'], ['ArrowDown', ArrowDown, '後退', 'Back'], ['ArrowRight', ArrowRight, '往右', 'Right']] as const
const moveKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD'])
const held = new Set<string>()
const walk = shallowReactive({ x: 0, z: 4.9, vx: 0, vz: 0, sway: 0, bob: 0, path: null as number | 'bridge' | 'henesys' | 'shortBridge' | 'ropeBridge' | null, height: 0, across: 0, pan: 0, returning: false })
const junction = computed(() => walk.z >= -.3 && walk.z <= .55 ? 'village' : walk.z >= .85 && walk.z <= 2.3 ? 'porch' : walk.z < -3 && walk.z > -13.8 ? 'bridge' : '')
const henesysStops = computed(() => available.value ? scene!.HENESYS_STOPS : [])
const currentHenesysIdx = computed(() => {
  const list = henesysStops.value
  if (!list.length) return -1
  const i = list.findIndex(stop => walk.across >= stop.from && walk.across <= stop.to)
  return i >= 0 ? i : list.length - 1
})
const currentHenesysStop = computed(() => currentHenesysIdx.value >= 0 ? henesysStops.value[currentHenesysIdx.value] : null)
const nearHenesysShort = computed(() => walk.path === 'henesys' && available.value && Math.abs(walk.across - scene!.HENESYS_SHORT_U) <= .015)
const nearHenesysRope = computed(() => walk.path === 'henesys' && available.value && Math.abs(walk.across - scene!.HENESYS_ROPE_U) <= .015)
const climbing = ref(0)
const nearLeftLadder = computed(() => walk.path === 0 && walk.height < 0 && walk.across >= LEFT_LADDER_MIN && walk.across <= LEFT_LADDER_MAX)
const nearShortLadder = computed(() => walk.path === 2 && walk.height === 0)
const nearHighLogLadder = computed(() => walk.path === 4 && walk.height === 1 && Math.abs(walk.across) <= .6)
const nearBridgeLeft = computed(() => walk.path === 'bridge' && walk.across <= -4.2)
const nearBridgeRight = computed(() => walk.path === 'bridge' && walk.across >= -.8)
const LEFT_DECK_Z_MIN = -11.2, LEFT_DECK_Z_MAX = -9.85
const atLeftDeck = computed(() => walk.path === 'bridge' && walk.across === -5 && !level.value && available.value && Math.abs(walk.height - scene!.LEFT_DECK_H) < 1e-4)
const nearLeftDeckEntry = computed(() => walk.path === null && walk.x <= 0 && walk.z >= LEFT_DECK_Z_MIN && walk.z <= LEFT_DECK_Z_MAX)
const atLadder = computed(() =>
  nearLeftLadder.value
  || nearHighLogLadder.value
  || nearBridgeLeft.value
  || nearBridgeRight.value
  || (walk.across === 0 && typeof walk.path === 'number' && walk.height >= 0)
)
const facingLadder = computed(() =>
  (typeof walk.path === 'number' && walk.height === 0 && (walk.path === 1 || walk.path === 2 || walk.path === 3 || walk.path === 4))
  || (typeof walk.path === 'number' && walk.height > 0 && walk.height < 1)
  || (walk.path === 'bridge' && !level.value)
)
const canTurnLeave = computed(() => (walk.path === 'bridge' && !walk.height && !walk.across) || atLeftDeck.value || (typeof walk.path === 'number' && !walk.height))
const canClimbUp = computed(() =>
  walk.path === 'bridge' ? level.value !== 'upper'
    : nearLeftLadder.value || (typeof walk.path === 'number' && walk.height >= 0 && walk.height < 1)
)
const canClimbDown = computed(() =>
  walk.path === 'bridge' ? level.value !== 'lower'
    : nearShortLadder.value || nearHighLogLadder.value || (typeof walk.path === 'number' && walk.height > 0 && walk.across === 0)
)
let running = false, stride = 0
let frame = 0, time = 0, last = 0, x = 0, y = 0, targetX = 0, targetY = 0
let drag: { id: number; x: number; y: number } | null = null
let turning = false
let weatherPointer = false

function step(seconds: number) {
  const speed = running ? 8.5 : 4.8
  const ease = Math.min(1,seconds*5)
  const horizontal = Number(held.has('ArrowRight') || held.has('KeyD'))-Number(held.has('ArrowLeft') || held.has('KeyA'))
  const forward = Number(held.has('ArrowUp') || held.has('KeyW'))-Number(held.has('ArrowDown') || held.has('KeyS'))
  const canSteer = !drag && forward > 0 && horizontal !== 0 && (!facingLadder.value || canTurnLeave.value)
  turning = canSteer
  if (turning) {
    if (walk.pan) {
      x += walk.pan
      targetX += walk.pan
      walk.pan = 0
    }
    const turnSpeed = running ? 2.8 : 2.1
    targetX += horizontal * turnSpeed * seconds
  }
  // 撞欄杆或抓住梯子時 vx 立即歸零，鏡頭側傾另外緩動才不會跳一下；自由行走以相機本地側移驅動，轉向直走不歪頭。
  const strafe = walk.path === null ? walk.vx*Math.cos(x)-walk.vz*Math.sin(x) : walk.vx
  walk.sway = paused.value ? 0 : walk.sway+(strafe-walk.sway)*ease
  if (walk.path !== null) {
    const isShaft = () =>
      (typeof walk.path === 'number' && !walk.across && walk.height > 0 && walk.height < 1)
      || (walk.path === 'bridge' && !level.value && (walk.across !== 0 || walk.height !== 0) && !atLeftDeck.value)
    const wasShaft = isShaft()
    const moveH = turning ? 0 : horizontal
    const moveF = turning ? (canTurnLeave.value ? 0 : forward * .6) : forward
    const result = scene!.moveOnLadder(walk, moveH, moveF, seconds*speed, climbing.value, x, turning)
    if (result === 'balcony') stop()
    else if (result === 'exit') {
      // 從岔路按鈕直接上梯時仍停在主路座標，爬回平台要以梯口為準。
      let preservedYaw: number | null = null
      if (walk.path === 'bridge') {
        if (walk.across === -5) {
          walk.x = -.95
          walk.z = -10.25
          if (!paused.value) { x -= .1655; y -= .23 }
        } else {
          walk.x = 3.32
          walk.z = -10.15
        }
      } else if (walk.path === 'henesys' && available.value) {
        preservedYaw = scene!.henesysYaw(walk.across) - walk.pan - x
        walk.x = walk.across > .5 ? .88 : -.88
        walk.z = scene!.HENESYS_ENTRY_Z
        walk.sway = 0
      } else if ((walk.path === 0 || walk.path === 2) && available.value) {
        preservedYaw = scene!.pathYaw(walk.path) - walk.pan - x
        walk.x = walk.path === 0 ? -.95 : .95
        walk.z = .35
        walk.sway = 0
      }
      // 走回來時保留拖曳中的視角，只有 E 鍵與按鈕才回正。
      stop()
      enterPath(null, true)
      if (preservedYaw !== null) x = targetX = Math.atan2(Math.sin(-preservedYaw), Math.cos(-preservedYaw))
    }
    else if (result !== level.value) {
      if (result) stop()
      level.value = result
    }
    if (!wasShaft && isShaft() && !drag) {
      x = Math.atan2(Math.sin(x), Math.cos(x))
      targetX = targetY = 0
    }
    return
  }
  const cos = Math.cos(x), sin = Math.sin(x)
  const lateral = turning ? 0 : horizontal*.75
  const thrust = turning ? forward*.65 : forward
  const moveX = lateral*cos+thrust*sin
  const moveZ = thrust*cos-lateral*sin
  walk.vx += (moveX*speed-walk.vx)*ease
  walk.vz += (moveZ*speed-walk.vz)*ease
  const sideIntent = Math.abs(moveX) > .01 && Math.abs(moveX) >= Math.abs(moveZ)*.99
  // 漫遊從聖小熊專屬小屋起步，經門廊踏上主吊橋與林道；抵達牆面或欄杆時只停止該方向，不瞬移。
  const platform = walk.x > .95 && walk.z < -9
  const maxZ = platform ? -9.76 : walk.z <= .35 && Math.abs(walk.x) > .88 ? .35 : 6.1
  const minZ = platform ? -10.4-1.4*Math.max(0,1-(walk.x-.95)/1.25)
    : walk.z >= 3.1 && Math.abs(walk.x) > .88 ? 3.1 : -Infinity
  let depth = Math.max(minZ,Math.min(maxZ,walk.z-walk.vz*seconds))
  const hitZ = depth === maxZ || depth === minZ
  const nextX = walk.x+walk.vx*seconds
  if (!turning && sideIntent && junction.value === 'village') {
    // 先沿橋走到梯口再上梯，不直接瞬移過去。
    const glide = seconds*speed*.75
    depth = walk.z < .35 ? Math.min(.35,walk.z+glide) : Math.max(.35,walk.z-glide)
    walk.vz = 0
    if (depth === .35 && Math.sign(moveX)*nextX >= .95) {
      const path = moveX < 0 ? 0 : 2
      const curYaw = -walk.sway * .04 - x
      const shouldStop = forward < 0 || (Math.abs(Math.atan2(Math.sin(x), Math.cos(x))) > Math.PI / 2 && (path === 0 ? horizontal > 0 : horizontal < 0))
      enterPath(path, true)
      walk.sway = 0
      walk.height = -1
      // 保留玩家進入前的世界朝向，不強制拉正視角。
      if (available.value) {
        const pYaw = scene!.pathYaw(path)
        x = targetX = Math.atan2(Math.sin(pYaw - curYaw), Math.cos(pYaw - curYaw))
      }
      if (shouldStop) stop()
      return
    }
  }
  walk.z = depth
  if (junction.value !== 'village') choosing.value = false
  const inCabin = depth > 3.1 || (depth === 3.1 && Math.abs(walk.x) > .88)
  const onPorch = !inCabin && depth > .35
  const left = inCabin ? -1.5 : onPorch ? -.88 : -.95
  const right = inCabin ? 1.5 : onPorch ? .88
    : platform || (moveX > .01 && depth >= -11.8 && depth <= -9.76) ? 3.32 : .95
  walk.x = Math.max(left,Math.min(right,nextX))
  if (!turning && sideIntent && onPorch && available.value) {
    const entryZ = scene!.HENESYS_ENTRY_Z
    if (Math.abs(walk.z - entryZ) <= .42 && ((walk.x === -.88 && moveX < 0) || (walk.x === .88 && moveX > 0))) {
      const rightSide = walk.x > 0
      const glide = seconds * speed * .75
      walk.z = walk.z < entryZ ? Math.min(entryZ, walk.z + glide) : Math.max(entryZ, walk.z - glide)
      walk.vx = walk.vz = 0
      if (walk.z === entryZ) enterHenesys(rightSide ? 1 : 0, true)
      return
    }
  }
  if (walk.x === 3.32 && moveX > 0) {
    // 先沿平台邊走到梯口再抓梯，不在一幀內側移。
    const glide = seconds*speed*.75
    walk.z = walk.z < -10.15 ? Math.min(-10.15,walk.z+glide) : Math.max(-10.15,walk.z-glide)
    walk.vx = walk.vz = 0
    if (walk.z === -10.15) {
      enterPath('bridge', true)
      stop()
    }
    return
  }
  if (!turning && sideIntent && walk.x === -.95 && moveX < 0 && walk.z >= LEFT_DECK_Z_MIN && walk.z <= LEFT_DECK_Z_MAX && available.value) {
    // 主路左側護繩缺口可直接抓上左林間繩梯，對齊後先停於橋面高度供選擇上下。
    const glide = seconds*speed*.75
    walk.z = walk.z < -10.25 ? Math.min(-10.25,walk.z+glide) : Math.max(-10.25,walk.z-glide)
    walk.vx = walk.vz = 0
    if (walk.z === -10.25) {
      enterPath('bridge', true)
      walk.across = -5
      walk.height = scene!.LEFT_DECK_H
      if (!paused.value) { x += .1655; y += .23 }
      stop()
    }
    return
  }
  if (nextX !== walk.x) walk.vx = 0
  if (hitZ) walk.vz = 0
  const pace = Math.hypot(walk.vx,walk.vz)
  stride += pace*seconds*1.9
  walk.bob = paused.value ? 0 : Math.sin(stride)*Math.min(1,pace/5)*.075
}
function walking() { return exploring.value && (climbing.value !== 0 || held.size > 0 || Math.hypot(walk.vx,walk.vz) > .02 || Math.abs(targetX - x) > .002 || Math.abs(targetY - y) > .002) }
function press(event: KeyboardEvent) {
  if (!exploring.value) return
  if (event.target instanceof HTMLSelectElement) return
  running = event.shiftKey
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.code === 'KeyR') resetLook()
  if (event.code === 'KeyQ' && !event.repeat) turnAround()
  if (event.code === 'KeyE' && !event.repeat) {
    if (walk.path !== null) enterPath(null)
    else if (nearLeftDeckEntry.value) enterLeftLadder()
    else if (junction.value === 'bridge') enterPath('bridge')
    else if (junction.value === 'village') choosing.value = !choosing.value
  }
  if (atLadder.value && (event.code === 'PageUp' || event.code === 'PageDown')) {
    event.preventDefault()
    if (!event.repeat) climb(event.code === 'PageUp' ? 1 : -1)
    return
  }
  if (!moveKeys.has(event.code)) return
  event.preventDefault()
  if (!event.repeat) go(event.code)
}
function release(event: KeyboardEvent) {
  if (!exploring.value) return
  running = event.shiftKey
  held.delete(event.code)
}
function climb(direction: number) {
  if ((direction > 0 && !canClimbUp.value) || (direction < 0 && !canClimbDown.value)) return
  held.clear()
  climbing.value = climbing.value === direction ? 0 : direction
  if (paused.value) refresh()
}
function go(key: string) {
  climbing.value = 0
  const idle = paused.value && !walking()
  held.add(key)
  if (idle) refresh()
}
function stop() {
  climbing.value = 0
  held.clear()
  running = false
  turning = false
}
function enterHenesys(progress: number, walkingIn = false, lookYaw?: number) {
  if (!available.value) return
  const curYaw = (walk.path === null ? -walk.sway * .04 : 0) - x
  enterPath('henesys', walkingIn)
  walk.across = progress
  if (walkingIn) {
    walk.sway = 0
    const pYaw = scene!.henesysYaw(progress)
    x = targetX = Math.atan2(Math.sin(pYaw - curYaw), Math.cos(pYaw - curYaw))
    targetY = 0
  } else if (lookYaw !== undefined) {
    x = targetX = lookYaw
  }
  if (paused.value) refresh()
}
function stepHenesys(dir: -1 | 1) {
  const list = henesysStops.value
  if (!list.length) return
  const next = (currentHenesysIdx.value + dir + list.length) % list.length
  enterHenesys(list[next].progress, false, 0)
}
function enterConnector(target: 'shortBridge' | 'ropeBridge', startAcross: 0 | 1) {
  if (!available.value) return
  enterPath(target)
  walk.across = startAcross
  if (startAcross === 1) x = targetX = Math.PI
  if (paused.value) refresh()
}
function enterLeftLadder() {
  if (!available.value) return
  enterPath('bridge')
  walk.across = -5
  walk.height = scene!.LEFT_DECK_H
  if (!paused.value) { x += .1655; y += .23 }
  if (paused.value) refresh()
}
function enterPath(path: typeof walk.path, walkingIn = false) {
  if (!walkingIn) stop()
  const leavingLeftDeck = !walkingIn && path === null && atLeftDeck.value
  if (!walkingIn && path === null && walk.path === 'henesys' && available.value) {
    walk.x = 0
    walk.z = scene!.HENESYS_ENTRY_Z
  }
  if (!walkingIn && path === null && (walk.path === 'shortBridge' || walk.path === 'ropeBridge')) {
    walk.x = .95
    walk.z = .35
  }
  if (!walkingIn && path === null && walk.path === 'bridge' && walk.across === -5) {
    walk.x = -.95
    walk.z = -10.25
  }
  if (typeof path === 'number') {
    walk.x = path === 0 ? -.95 : .95
    walk.z = .35
  }
  if (!walkingIn) {
    walk.sway = 0
    resetLook()
    if (leavingLeftDeck && !paused.value) { x -= .1655; y -= .23 }
  } else if (path !== null) {
    x = Math.atan2(Math.sin(x), Math.cos(x))
    targetX = targetY = 0
  }
  choosing.value = false
  walk.returning = false
  walk.path = path
  level.value = ''
  walk.vx = walk.vz = walk.bob = walk.height = walk.across = walk.pan = 0
  // 選單直接選「左樹屋梯」時停在左橋頭梯口，可選擇爬上左梯或續往石榴紅樹屋。
  if (!walkingIn && path === 0) {
    walk.height = -1
    walk.across = LEFT_LADDER_STOP
  }
}
function visit(index: number) {
  if (index === 4 && !available.value) return
  destination.value = index
  if (index === 0 || index === 2) {
    enterPath(null)
    walk.x = 0
    walk.z = index === 0 ? 4.9 : .35
  } else if (index === 4) {
    walk.x = 0
    walk.z = scene!.HENESYS_ENTRY_Z
    const stop = henesysStops.value[1]
    enterHenesys(stop ? stop.progress : 0, false, 0)
  } else {
    enterPath(index === 1 ? 0 : 2)
    if (index === 1) {
      walk.height = -1
      walk.across = .25
    } else walk.height = -.8
  }
  refresh()
}

function draw(now: number) {
  const elapsed = now-last
  if (!last || elapsed >= (innerWidth < 768 ? 32 : exploring.value ? 14 : 32)) {
    const dt = last ? Math.min(80, elapsed) : 0
    if (dt && !paused.value) time += dt / 1000
    if (dt && exploring.value) step(dt / 1000)
    last = now
    const follow = exploring.value ? (paused.value ? 1 : 1 - Math.exp(-dt / (drag ? 48 : turning ? 70 : Math.abs(targetX - x) > .6 ? 380 : 140))) : .09
    let stepX = (targetX - x) * follow
    if (exploring.value && !paused.value && !drag && !turning && facingLadder.value && Math.abs(targetX - x) > .6) {
      const cap = 2.6 * dt / 1000
      stepX = Math.max(-cap, Math.min(cap, stepX))
    }
    x += stepX
    y += (targetY-y)*follow
    const boss = scene!.draw(time,x,y,exploring.value,walk,weather.value,paused.value,backdrop.value)
    encounter.value = boss ? (en.value ? boss.en : boss.zh) : ''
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
function resetLook() {
  walk.pan = x = y = targetX = targetY = 0
  if (paused.value) refresh()
}
function turnAround() {
  if (facingLadder.value && !canTurnLeave.value) return
  if (walk.pan) { x += walk.pan; targetX += walk.pan; walk.pan = 0 }
  const base = Math.atan2(Math.sin(targetX), Math.cos(targetX))
  x += base - targetX
  targetX = base + Math.PI
  if (paused.value) { x = targetX; refresh() }
}
function startLook(event: PointerEvent) {
  // 另一手按著方向鍵時，拖曳的手指不是主要指標。
  if (drag || event.button !== 0) return
  viewer.value!.setPointerCapture(event.pointerId)
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
}
function move(event: PointerEvent) {
  if (exploring.value) {
    if (drag?.id !== event.pointerId) return
    targetX += (event.clientX-drag.x)*Math.PI*2/innerWidth
    targetY = Math.max(-1.35,Math.min(1.35,targetY+(event.clientY-drag.y)*Math.PI/innerHeight))
    drag.x = event.clientX
    drag.y = event.clientY
    if (paused.value && !walking()) refresh()
    return
  }
  if (paused.value || event.pointerType === 'touch') return
  targetX = event.clientX/innerWidth*2-1
  targetY = event.clientY/innerHeight*2-1
}
function setMotion() { paused.value = motion.matches }

watch([isDark,paused,exploring,weather,backdrop,() => walk.path], refresh)
const announceWalk = (walking: boolean) => window.dispatchEvent(new CustomEvent('holybear-forest-walk', { detail: walking }))
watch(exploring, announceWalk)
watch(() => route.path, () => viewer.value?.close())
// 部分頁面間是整頁重載，天氣與背景視角存在分頁裡才能延續。
watch(weather, value => sessionStorage.setItem('hb-forest-weather',value))
watch(backdrop, value => sessionStorage.setItem('hb-forest-backdrop',value))
onMounted(async () => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  setMotion()
  weather.value = sessionStorage.getItem('hb-forest-weather') as Weather ?? 'auto'
  const savedBackdrop = sessionStorage.getItem('hb-forest-backdrop')
  if (savedBackdrop === 'forest' || savedBackdrop === 'henesys') backdrop.value = savedBackdrop
  const surface = canvas.value!
  context = surface.getContext('webgl2', { antialias: true, alpha: false })
  if (!context) return
  const { buildForest } = await import('./components/forestScene')
  if (!surface.isConnected) return
  scene = buildForest(surface,context,refresh)
  available.value = true
  resize()
  window.addEventListener('resize',resize)
  window.addEventListener('blur',stop)
  // 岔路按鈕會隨位置卸載，按住方向鍵經過時仍要收到放開事件。
  window.addEventListener('keydown',press)
  window.addEventListener('keyup',release)
  window.addEventListener('pointermove',move)
  document.addEventListener('visibilitychange',refresh)
  motion.addEventListener('change',setMotion)
})
onUnmounted(() => {
  if (exploring.value) announceWalk(false)
  cancelAnimationFrame(frame)
  window.removeEventListener('resize',resize)
  window.removeEventListener('blur',stop)
  window.removeEventListener('keydown',press)
  window.removeEventListener('keyup',release)
  window.removeEventListener('pointermove',move)
  document.removeEventListener('visibilitychange',refresh)
  motion.removeEventListener('change',setMotion)
  scene?.dispose()
  scene = undefined
  context?.getExtension('WEBGL_lose_context')?.loseContext()
  context = null
})
</script>

<template>
  <dialog ref="viewer" class="forest-viewer" :class="{ 'boss-near': encounter }" :aria-label="en ? 'Forest walk' : '森林漫遊'"
    @pointerdown.self="startLook" @lostpointercapture.self="drag = null" @dblclick.self="resetLook"
    @close="drag = null; exploring = false; visit(0)">
    <div ref="viewTools" class="forest-controls forest-view-tools">
      <button :aria-label="en ? 'Reset view' : '視角回正'" title="R" @click="resetLook"><Compass :size="18" /></button>
    </div>
    <div v-if="junction || walk.path !== null" class="forest-controls forest-routes">
      <template v-if="walk.path !== null">
        <template v-if="walk.path === 'henesys'">
          <button @click="stepHenesys(-1)">← {{ en ? 'Prev' : '上一站' }}</button>
          <span>{{ currentHenesysStop ? (en ? currentHenesysStop.en : currentHenesysStop.zh) : (en ? 'Henesys' : '弓箭手村') }}</span>
          <button v-if="nearHenesysShort" class="forest-climb-cta" @click="enterConnector('shortBridge', 1)">{{ en ? '← Short ladder' : '← 下往右短梯' }}</button>
          <button v-else-if="nearHenesysRope" class="forest-climb-cta" @click="enterConnector('ropeBridge', 1)">{{ en ? '← Rope ladder' : '← 下往長繩梯' }}</button>
          <button @click="stepHenesys(1)">{{ en ? 'Next' : '下一站' }} →</button>
        </template>
        <template v-else-if="walk.path === 'shortBridge' || walk.path === 'ropeBridge'">
          <span>{{ walk.path === 'shortBridge' ? (en ? 'Short ladder stairs' : '右短梯灰石階') : (en ? 'Rope ladder stairs' : '長繩梯灰石階') }}</span>
        </template>
        <template v-else-if="level === 'upper' && nearBridgeLeft">
          <span>{{ en ? 'Canopy left' : '橫橋左端' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Left ladder' : '↓ 爬下左繩梯' }}</button>
        </template>
        <template v-else-if="level === 'upper' && nearBridgeRight">
          <span>{{ en ? 'Canopy' : '橫橋' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Climb to trail' : '↓ 爬回主路' }}</button>
        </template>
        <template v-else-if="level === 'lower' && nearBridgeLeft">
          <span>{{ en ? 'Lower left' : '下層左端' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Canopy' : '↑ 爬上橫橋' }}</button>
        </template>
        <template v-else-if="level === 'lower' && nearBridgeRight">
          <span>{{ en ? 'Lower deck' : '下層棧道' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Climb to trail' : '↑ 爬回主路' }}</button>
        </template>
        <span v-else-if="level">{{ level === 'upper' ? (en ? 'Canopy · Look & walk' : '橫橋 · 拖曳轉向後前進') : (en ? 'Lower deck · Look & walk' : '下層棧道 · 拖曳轉向後前進') }}</span>
        <template v-else-if="walk.path === 'bridge' && !walk.height && !walk.across">
          <span>{{ en ? 'Rope ladder' : '林間繩梯' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Canopy' : '↑ 橫橋' }}</button>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Lower' : '↓ 下層' }}</button>
        </template>
        <template v-else-if="atLeftDeck">
          <span>{{ en ? 'Left ladder · Trail' : '左繩梯 · 橋面' }}</span>
          <button class="forest-climb-cta" @click="enterPath(null)">{{ en ? '→ Step to trail' : '→ 下到橋面' }}</button>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Canopy' : '↑ 橫橋' }}</button>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Lower' : '↓ 下層' }}</button>
        </template>
        <span v-else-if="walk.path === 'bridge' && nearBridgeLeft">{{ en ? 'Left rope ladder · Canopy / lower' : '左繩梯 · 往橫橋或下層' }}</span>
        <span v-else-if="walk.path === 'bridge'">{{ en ? 'Rope ladder · Canopy / lower' : '林間繩梯 · 往橫橋或下層' }}</span>
        <template v-else-if="walk.path === 4 && walk.height === 1">
          <span>{{ en ? 'Canopy log bridge' : '高空圓木道' }}</span>
          <button v-if="nearHighLogLadder" class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Descend' : '↓ 爬下' }}</button>
        </template>
        <template v-else-if="walk.path === 4 && !walk.height">
          <span>{{ en ? 'Canopy log ladder' : '高空圓木梯' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Climb up' : '↑ 爬上圓木道' }}</button>
        </template>
        <span v-else-if="walk.path === 0 && walk.height === 1 && walk.across > 0">{{ en ? 'Upper-left balcony · Toward log ladder' : '左上陽台 · 往高空圓木梯' }}</span>
        <template v-else-if="walk.path === 0 && walk.height === 1">
          <span>{{ en ? 'Left balcony' : '左樹屋陽台' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Descend' : '↓ 爬下左梯' }}</button>
        </template>
        <template v-else-if="nearLeftLadder">
          <span>{{ en ? 'Left bridge' : '左橋頭' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Left ladder' : '↑ 左樹屋梯' }}</button>
        </template>
        <span v-else-if="walk.path === 0 && walk.height < 0">{{ walk.across >= .99 ? (en ? 'Garnet balcony' : '石榴紅樹屋陽台') : (en ? 'Garnet path' : '石榴紅樹屋步道') }}</span>
        <template v-else-if="walk.path === 3 && walk.height === 1">
          <span>{{ en ? 'Rope ladder top' : '長繩梯頂' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Descend' : '↓ 爬下' }}</button>
        </template>
        <span v-else-if="walk.path === 2 && walk.across > 0">{{ en ? 'Upper-right balcony · Between ladders' : '右上陽台 · 連通兩梯' }}</span>
        <template v-else-if="walk.path === 2 && walk.height === 1">
          <span>{{ en ? 'Sky ladder top' : '空中木梯頂' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Descend' : '↓ 爬下' }}</button>
        </template>
        <template v-else-if="nearShortLadder">
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Sky ladder' : '↑ 空中木梯' }}</button>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Short ladder' : '↓ 右短梯' }}</button>
        </template>
        <span v-else-if="walk.path === 2 && walk.height < 0">{{ en ? 'Sky ladder path' : '空中木梯步道' }}</span>
        <template v-else-if="(walk.path === 1 || walk.path === 3) && !walk.height">
          <span>{{ en ? ladders[walk.path].en : ladders[walk.path].zh }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Balcony' : '↑ 爬上陽台' }}</button>
          <button class="forest-climb-cta" @click="enterConnector(walk.path === 1 ? 'shortBridge' : 'ropeBridge', 0)">{{ en ? '→ Henesys bridge' : '→ 弓箭手村石橋' }}</button>
        </template>
        <span v-else-if="walk.path === 1 || walk.path === 3">{{ en ? `${ladders[walk.path].en} · Climbing` : `${ladders[walk.path].zh} · 攀爬中` }}</span>
        <span v-else>{{ typeof walk.path === 'number' && ladders[walk.path] ? (en ? `${ladders[walk.path].en} · Climbing` : `${ladders[walk.path].zh} · 攀爬中`) : (en ? 'Climbing ladder' : '攀爬梯子') }}</span>
        <button v-if="!atLeftDeck" @click="enterPath(null)">{{ walk.path === 'henesys' ? (en ? 'Back to porch' : '回門廊') : (en ? 'Back to trail' : '回主路') }}</button>
      </template>
      <template v-else-if="junction === 'porch'">
        <button @click="enterHenesys(0, false, 0)">← {{ en ? 'Clock · Park' : '菇菇鐘・公園' }}</button>
        <button @click="enterHenesys(1, false, Math.PI)">{{ en ? 'Weapon Shop' : '武器商店' }} →</button>
      </template>
      <template v-else-if="junction === 'bridge'">
        <span>{{ walk.x > .95 ? (en ? '→ Keep going · E' : '→ 續走上梯 · E')
          : nearLeftDeckEntry ? (en ? '← Left ladder · Right deck →' : '← 左繩梯 · 右支平台 →')
          : walk.z <= -9.76 && walk.z >= -11.8 ? (en ? 'Right to side deck → · E' : '往右走上支平台 → · E')
          : (en ? 'Side deck ahead →' : '前方右轉支平台 →') }}</span>
        <button v-if="nearLeftDeckEntry" class="forest-climb-cta" @click="enterLeftLadder">{{ en ? '← Left ladder' : '← 攀左繩梯' }}</button>
        <button @click="enterPath('bridge')">{{ en ? 'Rope ladder · Canopy / lower deck' : '攀繩梯 · 橫橋／下層棧道' }}</button>
      </template>
      <template v-else>
        <span v-if="!choosing">← {{ en ? 'Left house' : '左樹屋' }} · {{ en ? 'Right house' : '右樹屋' }} →</span>
        <button :aria-expanded="choosing" @click="choosing = !choosing">{{ en ? 'Climb a treehouse' : '爬樹屋梯' }} {{ choosing ? '−' : '+' }}</button>
        <button v-for="(ladder,i) in choosing ? ladders : []" :key="ladder.zh" @click="enterPath(i)">{{ en ? ladder.en : ladder.zh }}</button>
      </template>
    </div>
    <p v-if="encounter" class="forest-guardian" role="status">
      <span>WARNING · BOSS</span>{{ encounter }}
    </p>
    <div class="forest-controls places">
      <button v-for="(place,i) in (en ? ['My cabin','Ladders','Bridge','Village','Henesys'] : ['我的小屋','林間木梯','林間吊橋','樹屋村落','弓箭手村'])" :key="place" :aria-pressed="destination === i" @click="visit(i)">{{ place }}</button>
      <button :aria-label="en ? 'Close' : '返回頁面'" @click="viewer?.close()"><X :size="18" /></button>
    </div>
    <p class="forest-hint keyboard">{{ atLeftDeck
      ? (en ? 'W/S climb · →/D/E step to trail · Up+L/R turn' : 'W/S 上下 · → / D / E 下到橋面 · 上+左/右轉向')
      : facingLadder ? (canTurnLeave
      ? (en ? 'W/S, ↑/↓ or Page Up/Down to climb · Up+L/R turn to leave' : 'W/S・↑/↓ 或 Page Up/Down 爬梯 · 上+左/右轉向離開')
      : (en ? 'W/S, ↑/↓ or Page Up/Down to climb · Press again to stop' : 'W/S・↑/↓ 或 Page Up/Down 爬梯 · 再按停下'))
      : atLadder ? (en ? 'Face ladder & press ↑/↓ or W/S, or click Climb' : '對準梯子按 ↑/↓・W/S 或點按鈕爬梯')
      : (en ? 'WASD/Arrows walk · Up+L/R turn · Q 180° · R reset' : 'WASD / 方向鍵走動 · 上+左/右轉向 · Q 回頭 · R 回正') }}</p>
    <p class="forest-hint touch">{{ atLadder ? (en ? 'Tap Climb above or right · Arrows to walk' : '點上方／右側爬上爬下 · 方向鍵走動')
      : (en ? 'Hold arrows to walk · Drag to look · Double-tap to reset' : '按住方向鍵走動 · 拖曳環視 · 雙擊回正') }}</p>
    <div v-if="atLadder" class="forest-controls forest-climb">
      <button :disabled="!canClimbUp" :aria-pressed="climbing === 1" aria-keyshortcuts="PageUp" title="Page Up" @click="climb(1)">
        <ArrowUp :size="17" />{{ en ? 'Climb up' : '爬上' }}
      </button>
      <button :disabled="!canClimbDown" :aria-pressed="climbing === -1" aria-keyshortcuts="PageDown" title="Page Down" @click="climb(-1)">
        <ArrowDown :size="17" />{{ en ? 'Climb down' : '爬下' }}
      </button>
    </div>
    <div class="forest-controls forest-pad">
      <button v-for="[key,icon,zh,label] in arrows" :key="key" :aria-label="en ? label : zh"
        @pointerdown.prevent="($event.target as Element).releasePointerCapture($event.pointerId); go(key)"
        @pointerenter="$event.pointerType === 'touch' && $event.buttons && go(key)"
        @pointerup="held.delete(key)" @pointerleave="held.delete(key)" @pointercancel="held.delete(key)"
        @contextmenu.prevent><component :is="icon" :size="22" /></button>
    </div>
  </dialog>
  <Teleport :to="exploring ? viewer! : '#maple-scene-host'">
    <canvas ref="canvas" class="forest-world" aria-hidden="true"></canvas>
  </Teleport>
  <Teleport :to="controlsSlot" :disabled="!controlsSlot">
  <div v-if="available" class="forest-controls" :class="{ 'global-forest': !controlsSlot }">
    <button @click="x = y = targetX = targetY = 0; exploring = true; viewer?.showModal()"><Maximize2 :size="15" />{{ en ? 'Forest walk' : '森林漫遊' }}</button>
    <button :aria-label="backdrop === 'henesys' ? (en ? 'Switch backdrop to Ellinia' : '目前：弓箭手村，點擊切換為魔法森林') : (en ? 'Switch backdrop to Henesys' : '目前：魔法森林，點擊切換為弓箭手村')"
      :title="backdrop === 'henesys' ? (en ? 'Current: Henesys · Switch to Ellinia' : '目前：弓箭手村 · 點擊切至魔法森林') : (en ? 'Current: Ellinia · Switch to Henesys' : '目前：魔法森林 · 點擊切至弓箭手村')"
      @click="backdrop = backdrop === 'henesys' ? 'forest' : 'henesys'"><ArrowLeftRight :size="15" />{{ backdrop === 'henesys' ? (en ? 'To Ellinia' : '切至魔法森林') : (en ? 'To Henesys' : '切至弓箭手村') }}</button>
    <Teleport :to="viewTools!" :disabled="!exploring">
      <label class="forest-weather">
        <CloudSun :size="17" aria-hidden="true" />
        <select v-model="weather" :aria-label="en ? 'Weather' : '天氣'" @pointerdown="weatherPointer = true" @keydown="weatherPointer = false" @change="if (exploring && weatherPointer) { weatherPointer = false; ($event.target as HTMLSelectElement).blur(); viewer?.focus() }">
          <option value="auto">{{ en ? 'Auto weather' : '自動天氣' }}</option>
          <option value="clear">{{ en ? 'Clear' : '晴天' }}</option>
          <option value="rain">{{ en ? 'Rain' : '下雨' }}</option>
          <option value="snow">{{ en ? 'Snow' : '下雪' }}</option>
          <option value="blizzard">{{ en ? 'Blizzard' : '暴風雪' }}</option>
        </select>
      </label>
    </Teleport>
    <button :aria-label="paused ? (en ? 'Play animation' : '播放場景動畫') : (en ? 'Pause animation' : '暫停場景動畫')" @click="paused = !paused"><component :is="paused ? Play : Pause" :size="16" /></button>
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
.forest-world { z-index: -1; pointer-events: none }
.forest-viewer[open] { touch-action: none; isolation: isolate; cursor: grab }
.forest-viewer:active { cursor: grabbing }
/* 暗角只蓋住場景，控制列維持清楚。 */
.forest-viewer::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 48%, transparent 34%, #14020bb8 78%, #080106f2);
  opacity: 0;
  transition: opacity 1.4s;
}
.forest-viewer.boss-near::after { opacity: 1 }
@keyframes boss-arrive {
  from { opacity: 0; letter-spacing: .6em; filter: blur(8px) }
}
@keyframes boss-title-leave { to { opacity: 0 } }
.forest-guardian {
  position: fixed;
  z-index: 2;
  top: max(11vh, env(safe-area-inset-top));
  /* 報出名字後淡出，走近時不遮住 BOSS。 */
  animation: boss-arrive 1.1s cubic-bezier(.2,.8,.2,1), boss-title-leave .9s 2.6s forwards;
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  text-align: center;
  color: #ffe9e4;
  font: 700 clamp(24px, 3vw, 36px)/1.5 var(--vp-font-family-base);
  letter-spacing: .12em;
  white-space: nowrap;
  text-shadow: 0 2px 4px #150309, 0 0 22px #d11a3a;
  pointer-events: none;
}
.forest-guardian span {
  display: block;
  color: #ff5a6c;
  font-size: 12px;
  letter-spacing: .24em;
}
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
.forest-controls.forest-routes {
  position: fixed;
  top: max(12px, env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  width: max-content;
  max-width: calc(100vw - 24px);
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  font-size: 13px;
}
.forest-routes span { padding-inline: 10px }
.forest-routes:has([aria-expanded="true"]) { flex-direction: column }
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
.forest-controls button.forest-climb-cta { background: color-mix(in srgb, var(--vp-c-brand) 22%, transparent); border: 1px solid color-mix(in srgb, var(--vp-c-brand) 65%, transparent) }
.forest-controls button:is(:active,:focus-visible,[aria-pressed="true"]) { background: var(--vp-c-brand); border-color: var(--vp-c-brand); color: #172c3b }
/* 觸控放開後 :hover 會殘留，只給滑鼠使用。 */
@media (hover: hover) {
  .forest-controls button:hover { background: var(--vp-c-brand); border-color: var(--vp-c-brand); color: #172c3b }
}
.forest-controls button:disabled { opacity: .42; cursor: default; background: transparent; color: inherit }
.forest-controls button svg { pointer-events: none }
.forest-controls.forest-view-tools {
  position: fixed;
  top: max(12px, env(safe-area-inset-top));
  left: max(12px, env(safe-area-inset-left));
  margin: 0;
  align-items: center;
  cursor: auto;
}
.forest-weather { display: flex; align-items: center; justify-content: center; padding-inline: 5px; position: relative }
.forest-weather select {
  appearance: auto;
  background: transparent;
  color: inherit;
  padding: 0 5px;
  font: 600 13px var(--vp-font-family-base);
  min-height: 38px;
  cursor: pointer;
}
.forest-weather select:focus-visible { outline: 2px solid currentColor; border-radius: 10px }
.forest-weather option { background: var(--vp-c-bg); color: var(--vp-c-text-1) }
/* 窄螢幕與手機橫向時移至左側，避開頂部路線列。 */
@media (max-width: 800px), (max-height: 500px) {
  .forest-controls.forest-view-tools { top: 50%; transform: translateY(-50%); flex-direction: column }
  .forest-view-tools .forest-weather { padding-inline: 2px }
  .forest-view-tools select { max-width: 112px; font-size: 12px }
  .forest-view-tools .forest-weather svg { display: none }
}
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
  line-height: 1.4;
  text-align: center;
  text-shadow: 0 1px 3px #021522, 0 0 10px #021522;
  pointer-events: none;
}
.forest-controls.forest-climb {
  position: fixed;
  right: max(12px, env(safe-area-inset-right));
  top: 50%;
  transform: translateY(-50%);
  flex-direction: column;
  margin: 0;
}
.forest-controls.forest-pad, .forest-hint.touch { display: none }
@media (pointer: coarse) {
  .forest-hint.keyboard { display: none }
  .forest-hint.touch { display: block; bottom: calc(max(12px, env(safe-area-inset-bottom)) + 134px) }
  .forest-controls.forest-pad { position: fixed; display: flex; left: 50%; bottom: calc(max(12px, env(safe-area-inset-bottom)) + 64px); transform: translateX(-50%) }
  .forest-controls.forest-pad button { justify-content: center; width: 56px; min-height: 52px; touch-action: none; user-select: none }
}
@media (max-width: 600px) {
  .forest-hint { font-size: 12px }
  .forest-controls { margin-top: 12px }
  .forest-controls-slot > .forest-controls { max-width: calc(100vw - 16px); flex-wrap: wrap; justify-content: center }
  .forest-controls button { justify-content: center; min-width: 36px; font-size: 12px; padding: 0 8px; min-height: 42px }
  .forest-controls.places { max-width: calc(100vw - 12px); overflow-x: auto; scrollbar-width: none }
  .forest-controls.places button { padding: 0 6.5px; font-size: 11px; min-width: 32px; flex: 0 0 auto }
  .forest-controls.forest-routes { gap: 4px; padding: 4px 6px; font-size: 12px }
  .forest-routes span { padding-inline: 6px; line-height: 1.3 }
  .forest-routes button { min-height: 32px; padding: 0 9px; font-size: 12px }
  /* 小螢幕展開六顆選梯鈕時收斂高度，避免碰觸左側工具列。 */
  .forest-routes:has([aria-expanded="true"]) { gap: 3px; padding: 4px }
  .forest-routes:has([aria-expanded="true"]) button { min-height: 30px; padding: 0 6px; font-size: 11px }
}
@media (max-width: 380px) {
  .forest-controls.places { gap: 2px; padding: 3px }
  .forest-controls.places button { padding: 0 4.5px; font-size: 10.5px; min-width: 28px }
  .forest-controls.forest-routes { max-width: calc(100vw - 16px); gap: 3px; padding: 4px; font-size: 11.5px }
  .forest-routes span { padding-inline: 4px }
  .forest-routes button { min-height: 30px; padding: 0 7px; font-size: 11px }
  .forest-routes:has([aria-expanded="true"]) button { min-height: 28px; padding: 0 5px; font-size: 10.5px }
}
@media (max-width: 1199px) {
  .global-forest .forest-weather,
  body:has([data-maple-result="true"]) .forest-controls-slot > .forest-controls .forest-weather { width: 42px; height: 40px; padding-inline: 0 }
  .global-forest .forest-weather select,
  body:has([data-maple-result="true"]) .forest-controls-slot > .forest-controls .forest-weather select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0 }
  .global-forest .forest-weather:focus-within,
  body:has([data-maple-result="true"]) .forest-controls-slot > .forest-controls .forest-weather:focus-within { outline: 2px solid currentColor; border-radius: 12px }
  .forest-controls.global-forest,
  body:has([data-maple-result="true"]) .forest-controls-slot > .forest-controls {
    position: fixed;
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
  .forest-controls.global-forest button,
  body:has([data-maple-result="true"]) .forest-controls-slot > .forest-controls button {
    justify-content: center;
    width: 42px;
    min-width: 42px;
    height: 40px;
    min-height: 38px;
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
