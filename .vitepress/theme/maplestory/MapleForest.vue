<script setup lang="ts">
import { LOFT_BED, NIGHTSTAND } from './components/forestLoftLayout'
import { computed, inject, onMounted, onUnmounted, ref, shallowReactive, watch, type Ref } from 'vue'
import { useData, useRoute } from 'vitepress'
import { ArrowDown, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUp, CloudSun, Compass, Heart, Maximize2, Pause, Play, Volume2, VolumeX, X } from 'lucide-vue-next'
import type { Backdrop, Weather } from './components/forestScene'
import { WEST_LADDER_RANGE, LEFT_FORK, LEFT_LADDER_MAX, LEFT_LADDER_MIN, LEFT_LADDER_STOP } from './components/forestVillage'

// 工具頁提供的控制列位置；其他頁面為空，控制列固定在左下角。
const controlsSlot = inject<Ref<HTMLElement | null>>('mapleForestControls')!
const route = useRoute()
const { isDark, lang } = useData()
const en = computed(() => lang.value.startsWith('en'))
const canvas = ref<HTMLCanvasElement>()
const viewer = ref<HTMLDialogElement>()
const viewTools = ref<HTMLElement>()
const exploring = ref(false)
const thunderEnabled = ref(false)
let thunderAudio: AudioContext | undefined
let rumble: AudioBufferSourceNode | undefined
function stopThunder() {
  rumble?.stop()
  rumble = undefined
}
async function toggleThunder() {
  if (thunderEnabled.value) {
    stopThunder()
    thunderEnabled.value = false
    return
  }
  if (!window.AudioContext) return
  thunderAudio ??= new AudioContext()
  await thunderAudio.resume()
  thunderEnabled.value = thunderAudio.state === 'running'
}
function playThunder() {
  const ctx = thunderAudio
  if (!thunderEnabled.value || !ctx || ctx.state !== 'running' || document.hidden) return
  stopThunder()
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const low = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  const start = ctx.currentTime + .65 + Math.random() * .85
  low.type = 'lowpass'
  low.frequency.setValueAtTime(470, start)
  low.frequency.exponentialRampToValueAtTime(85, start + 1.8)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(.78, start + .08)
  gain.gain.exponentialRampToValueAtTime(.24, start + .48)
  gain.gain.linearRampToValueAtTime(.48, start + .81)
  gain.gain.exponentialRampToValueAtTime(.001, start + 3.95)
  source.connect(low).connect(gain).connect(ctx.destination)
  source.start(start)
  rumble = source
}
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
const injuries = ref(0)
const walkState = ref<'ready' | 'air' | 'hurt' | 'lost' | 'fatal' | 'strike' | 'defeated'>('ready')
const gameOver = computed(() => walkState.value === 'lost' || walkState.value === 'fatal' || walkState.value === 'defeated')
const locked = computed(() => airborne.value || gameOver.value || walkState.value === 'strike')
const airborne = computed(() => walkState.value === 'air')
let jump: ReturnType<NonNullable<typeof scene>['canopyJump']> | undefined
let walkTimer: ReturnType<typeof setTimeout> | undefined
const ladders = computed(() => available.value ? scene!.villageClimbs : [])
let context: WebGL2RenderingContext | null = null
const arrows = [['ArrowLeft', ArrowLeft, '往左', 'Left'], ['ArrowUp', ArrowUp, '前進', 'Forward'], ['ArrowDown', ArrowDown, '後退', 'Back'], ['ArrowRight', ArrowRight, '往右', 'Right']] as const
const moveKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD'])
const held = new Set<string>()
// Start ahead of the rotated sofa collision volume, including the player radius.
const cabinStartZ = 3.36
const walk = shallowReactive({ x: 0, z: cabinStartZ, vx: 0, vz: 0, sway: 0, bob: 0, path: null as number | 'bridge' | 'henesys' | 'shortBridge' | 'ropeBridge' | 'eastLink' | 'westLink' | null, height: 0, across: 0, pan: 0, returning: false, frontClimb: false, logOffset: 0, parkAngle: null as number | null, room: -1, entry: 0 })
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
const nearLeftLadder = computed(() => walk.path === 'westLink' ? walk.across <= WEST_LADDER_RANGE : walk.path === 0 && walk.height < 0 && walk.across >= LEFT_LADDER_MIN && walk.across <= LEFT_LADDER_MAX)
const nearShortLadder = computed(() => walk.path === 2 && walk.height === 0)
const nearHighLogLadder = computed(() => walk.path === 4 && walk.height === 1 && Math.abs(walk.across) <= .6)
const nearBridgeLeft = computed(() => walk.path === 'bridge' && walk.across <= -4.2)
const nearBridgeRight = computed(() => walk.path === 'bridge' && walk.across >= -.8)
const LEFT_DECK_Z_MIN = -11.2, LEFT_DECK_Z_MAX = -9.85
const atLeftDeck = computed(() => walk.path === 'bridge' && walk.across === -5 && !level.value && available.value && Math.abs(walk.height - scene!.LEFT_DECK_H) < 1e-4)
const nearLeftDeckEntry = computed(() => walk.path === null && walk.x <= 0 && walk.z >= LEFT_DECK_Z_MIN && walk.z <= LEFT_DECK_Z_MAX)
const nearbyDoor = computed(() => available.value ? scene!.nearbyDoor(walk) : -1)
const doorwayDirection = ref(0)
function toggleDoor() {
  if (nearbyDoor.value < 0) return
  stop()
  if (walk.room < 0) {
    walk.room = nearbyDoor.value
    doorwayDirection.value = 1
  } else doorwayDirection.value = doorwayDirection.value < 0 ? 1 : -1
  targetX = targetY = 0
  if (paused.value) refresh()
}
const atLadder = computed(() => walk.room < 0 && (
  nearLeftLadder.value
  || nearHighLogLadder.value
  || nearBridgeLeft.value
  || nearBridgeRight.value
  || (walk.across === 0 && typeof walk.path === 'number' && walk.height >= 0)
))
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
  const inStairs = walk.path === null && walk.x >= .98 && walk.x <= 1.52 && walk.z >= 3.44 && walk.z < 6.04
  const speed = inStairs ? 1.85 : running ? 8.5 : 4.8
  const ease = Math.min(1,seconds*5)
  const horizontal = Number(held.has('ArrowRight') || held.has('KeyD'))-Number(held.has('ArrowLeft') || held.has('KeyA'))
  const forward = Number(held.has('ArrowUp') || held.has('KeyW'))-Number(held.has('ArrowDown') || held.has('KeyS'))
  if (walk.room >= 0) {
    if (!doorwayDirection.value && forward) doorwayDirection.value = Math.cos(x) * forward < 0 ? -1 : 1
    if (horizontal) targetX += horizontal * seconds * 1.9
    walk.entry = Math.min(1, Math.max(0, walk.entry + doorwayDirection.value * seconds * .8))
    if (walk.entry === 0 || walk.entry === 1) {
      if (!walk.entry) walk.room = -1
      doorwayDirection.value = 0
      held.clear()
    }
    return
  }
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
    if (result === 'jump') return leap()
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
      x = walk.path === 0 ? 0 : Math.atan2(Math.sin(x + walk.pan), Math.cos(x + walk.pan))
      walk.pan = 0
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
  // 一樓到閣樓的高度差與木階共用。
  const loftLift = 3.18 // 樓板面 1.45 - 一樓地板 -1.73
  const onLoft = walk.height > loftLift * .55
  const prevX = walk.x, prevZ = walk.z
  const maxZ = platform ? -9.76 : walk.z <= .35 && Math.abs(walk.x) > .88 ? .35 : onLoft ? 8.08 : 7.58 // 閣樓可走到後圓窗窗邊座前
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
  const left = inCabin ? (onLoft ? -2.38 : -1.5) : onPorch ? -.88 : -.95 // 閣樓樓板近完整，圓形邊界另行把關
  const right = inCabin ? (onLoft ? 2.38 : 1.5) : onPorch ? .88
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
  // 小屋碰撞（僅小屋範圍，路徑／橋面不套用）：軸向分離，先 Z 後 X，
  // 撞牆只擋該軸、另一軸照常滑動；矩形／圓柱用掃掠區間擋，幀距大也不穿透。
  // 以下座標皆為身體中心可達界（已含身體半徑擴張），不是幾何表面本身。
  if (Math.max(prevZ, walk.z) > 2.4 && Math.min(Math.abs(prevX), Math.abs(walk.x)) < 3.2) {
    const eps = .001
    // 平面穿越：origin 在平面任一側、destination 跨到另一側才擋，夾回 origin 側。
    const planeZ = (plane: number, blockedX: boolean) => {
      if (!blockedX) return
      if (prevZ <= plane && walk.z > plane) { walk.z = plane - eps; walk.vz = 0 }
      else if (prevZ >= plane && walk.z < plane) { walk.z = plane + eps; walk.vz = 0 }
    }
    // 矩形掃掠：固定軸座標在矩形範圍內且移動區間掃過矩形，夾回進入邊；
    // origin 已在矩形內不擋（可自行走出，不困死）。
    const rectZ = (x0: number, x1: number, z0: number, z1: number) => {
      if (prevX <= x0 || prevX >= x1 || (prevZ > z0 && prevZ < z1)) return
      if (Math.min(prevZ, walk.z) < z1 && Math.max(prevZ, walk.z) > z0) {
        walk.z = prevZ <= z0 ? z0 - eps : z1 + eps
        walk.vz = 0
      }
    }
    const rectX = (x0: number, x1: number, z0: number, z1: number) => {
      if (walk.z <= z0 || walk.z >= z1 || (prevX > x0 && prevX < x1)) return
      if (Math.min(prevX, walk.x) < x1 && Math.max(prevX, walk.x) > x0) {
        walk.x = prevX <= x0 ? x0 - eps : x1 + eps
        walk.vx = 0
      }
    }
    // 支撐柱圓柱掃掠（預設 r .30，立扇傳 .40）：同矩形，夾回圓弦進入邊。
    const postZ = (cx: number, cz: number, r = .30) => {
      const dx = prevX - cx
      if (Math.abs(dx) >= r || Math.hypot(dx, prevZ - cz) < r) return
      const dz = Math.sqrt(r * r - dx * dx)
      if (Math.min(prevZ, walk.z) < cz + dz && Math.max(prevZ, walk.z) > cz - dz) {
        walk.z = prevZ <= cz ? cz - dz - eps : cz + dz + eps
        walk.vz = 0
      }
    }
    const postX = (cx: number, cz: number, r = .30) => {
      const dz = walk.z - cz
      if (Math.abs(dz) >= r || Math.hypot(prevX - cx, dz) < r) return
      const dx = Math.sqrt(r * r - dz * dz)
      if (Math.min(prevX, walk.x) < cx + dx && Math.max(prevX, walk.x) > cx - dx) {
        walk.x = prevX <= cx ? cx - dx - eps : cx + dx + eps
        walk.vx = 0
      }
    }
    // 旋轉矩形（OBB）掃掠：床／沙發皆斜放，用 AABB 會封死前橋，故以局部座標求
    // 固定軸下進入區間再夾回進入邊；origin 已在內不擋（可自行走出，不困死）。
    // 半長／半寬已含身體半徑 .15 擴張（同上方矩形慣例）。
    const obbSpan = (a: number, b: number, h: number): [number, number] | null => {
      // |a + b*t| <= h 的 t 區間
      if (Math.abs(b) < 1e-9) return Math.abs(a) <= h ? [-Infinity, Infinity] : null
      const t0 = (-h - a) / b, t1 = (h - a) / b
      return t0 <= t1 ? [t0, t1] : [t1, t0]
    }
    const obbZ = (cx: number, cz: number, yaw: number, hx: number, hz: number) => {
      const c = Math.cos(yaw), s = Math.sin(yaw), dx = prevX - cx
      // 局部座標（對齊 forestCabin localToWorld）：lx = dx*c - (z-cz)*s、lz = dx*s + (z-cz)*c
      if (Math.abs(dx * c - (prevZ - cz) * s) < hx && Math.abs(dx * s + (prevZ - cz) * c) < hz) return
      const sx = obbSpan(dx * c + cz * s, -s, hx), sz = obbSpan(dx * s - cz * c, c, hz)
      if (!sx || !sz) return
      const z0 = Math.max(sx[0], sz[0]), z1 = Math.min(sx[1], sz[1])
      if (z0 >= z1 || Math.min(prevZ, walk.z) >= z1 || Math.max(prevZ, walk.z) <= z0) return
      walk.z = prevZ <= z0 ? z0 - eps : z1 + eps
      walk.vz = 0
    }
    const obbX = (cx: number, cz: number, yaw: number, hx: number, hz: number) => {
      const c = Math.cos(yaw), s = Math.sin(yaw), dz = walk.z - cz
      if (Math.abs((prevX - cx) * c - dz * s) < hx && Math.abs((prevX - cx) * s + dz * c) < hz) return
      const sx = obbSpan(-cx * c - dz * s, c, hx), sz = obbSpan(-cx * s + dz * c, s, hz)
      if (!sx || !sz) return
      const x0 = Math.max(sx[0], sz[0]), x1 = Math.min(sx[1], sz[1])
      if (x0 >= x1 || Math.min(prevX, walk.x) >= x1 || Math.max(prevX, walk.x) <= x0) return
      walk.x = prevX <= x0 ? x0 - eps : x1 + eps
      walk.vx = 0
    }
    // 支撐柱實際位置（forestCabin）：壁爐正前方的舊柱 (1.35,6.35)/(2.55,6.35) 已移除、
    // 改右牆邊 (2.72,6.35)，爐口前方保持可達，不要再加回舊柱 footprint。
    const posts = [[-2.28, 6.35], [2.60, 6.35]] as const
    // --- Z 軸 ---
    planeZ(2.54, Math.abs(prevX) > .80) // 大門：開口 x[-.80,.80]
    // 閣樓畫廊欄杆 z=5.98（中心界 6.04）：樓梯口 x[.92,1.52] 可通過，其餘擋（開口外即擋，不留縫）。
    if (!onLoft && prevZ >= 6.04) planeZ(6.04, prevX > .74)
    if (onLoft) planeZ(6.04, prevX < .98 || prevX > 1.52)
    else if (prevX > .74 && prevX < .98) planeZ(3.58, true)
    if (onLoft) {
      rectZ(1.43, 2.61, 6.54, 7.78) // 壁爐煙罩領口（視覺 x[1.58,2.46] z[6.69,7.63] 擴張後）
      rectZ(-1.65, 1.65, 7.40, 8.53) // 後圓窗窗邊座 (0.02,8.24)
      // 只在閣樓高度擋，床正下方一樓不套用（一樓舊床位已改沙發，見下）。
      obbZ(LOFT_BED.x, LOFT_BED.z, LOFT_BED.yaw, .97, .62)
      obbZ(-2.42, 6.95, 2.09, .51, .27) // 左牆小書架
      postZ(NIGHTSTAND.x, NIGHTSTAND.z, .32) // 床頭小圓桌
      postZ(0.58, 8.02, .30) // 窗邊小盆栽
      postZ(2.45, 6.32, .28) // 東畫廊角落落地燈
    } else {
      // 一樓沙發（舊床位，中心 -1.86,7.36 yaw -1.06，幾何半長/半寬 .81/.34）：
      // 只在一樓擋；其 footprint z>=6.28 本在步行上限 z<=6.1 外，此為防 bounds 放寬後穿沙發。
      obbZ(-1.54, 6.76, -1.76, .96, .49) // 沙發正對電視（移離繩梯區）
      // 立扇 (-1.35,4.05)：底座 r.175、扇頭 r.215 擺頭 ±.55 包絡 r~.26，
      // 加身體半徑取 r.40；東側與門口動線（x~0）不受影響。
      postZ(-0.41, 6.74, .48) // 茶几（沙發與電視之間）
      postZ(-1.35, 4.05, .40)
      postZ(-2.59, 5.85, .52) // 聖誕樹（電腦桌北端旁，樹冠 r.38+身體半徑；非聖誕檔期亦擋該角落）
    }
    // 支撐柱只到閣樓樓板下（抬升 1.91），樓梯上段／閣樓高度不擋，否則封死樓梯口。
    if (walk.height < 2.93) for (const [cx, cz] of posts) postZ(cx, cz)
    // 閣樓圓形邊界 hypot(x,z-5.55)<=2.62（另有 |x|<=2.38、z<=8.08 由上方 clamp）。
    if (onLoft && Math.abs(prevX) < 2.62 && Math.hypot(prevX, prevZ - 5.55) <= 2.62 && Math.hypot(prevX, walk.z - 5.55) > 2.62) {
      const dz = Math.sqrt(2.62 * 2.62 - prevX * prevX)
      walk.z = prevZ >= 5.55 ? 5.55 + dz - eps : 5.55 - dz + eps
      walk.vz = 0
    }
    // --- X 軸（以 Z 軸結算後的 z 為準） ---
    // 只從木階兩端進出，不能從側邊跳上半層。
    if (walk.z > 3.58 && walk.z < 6.04 && prevX >= .98 && prevX <= 1.52) {
      walk.x = Math.max(.98, Math.min(1.52, walk.x)); walk.vx = 0
    } else if (walk.z > 3.58 && walk.z < 6.04 && prevX < .98 && walk.x > .74) {
      walk.x = Math.min(prevX, .74)
      walk.vx = 0
    }
    if (onLoft) {
      rectX(1.43, 2.61, 6.54, 7.78)
      rectX(-1.65, 1.65, 7.40, 8.53)
      obbX(LOFT_BED.x, LOFT_BED.z, LOFT_BED.yaw, .97, .62) // 二樓床（同 Z 軸，僅閣樓高度）
      obbX(-2.42, 6.95, 2.09, .51, .27) // 左牆小書架
      postX(NIGHTSTAND.x, NIGHTSTAND.z, .32)
      postX(0.58, 8.02, .30)
      postX(2.45, 6.32, .28)
    } else {
      obbX(-1.54, 6.76, -1.76, .96, .49) // 沙發（僅一樓）
      postX(-0.41, 6.74, .48) // 茶几
      postX(-1.35, 4.05, .40) // 立扇（同 Z 軸）
      postX(-2.59, 5.85, .52) // 聖誕樹（同 Z 軸）
    }
    if (walk.height < 2.93) for (const [cx, cz] of posts) postX(cx, cz)
    if (onLoft && Math.abs(walk.z - 5.55) < 2.62 && Math.hypot(prevX, walk.z - 5.55) <= 2.62 && Math.hypot(walk.x, walk.z - 5.55) > 2.62) {
      const dx = Math.sqrt(2.62 * 2.62 - (walk.z - 5.55) * (walk.z - 5.55))
      walk.x = Math.sign(prevX || walk.x) * (dx - eps)
      walk.vx = 0
    }
  }
  if (inCabin && walk.x >= .98 && walk.x <= 1.52 && walk.z <= 6.04) {
    walk.height = loftLift * Math.max(0, Math.min(1, (walk.z - 3.58) / 2.4))
  } else {
    walk.height = inCabin && walk.z >= 6.04 && onLoft ? loftLift : 0
  }
  const pace = Math.hypot(walk.vx,walk.vz)
  stride += pace*seconds*1.9
  walk.bob = paused.value ? 0 : Math.sin(stride)*Math.min(1,pace/5)*.075
}
function leap() {
  if (!scene || !exploring.value || walk.path !== 4 || walk.height !== 1 || jump) return
  clearTimeout(walkTimer)
  stop()
  drag = null
  jump = scene.canopyJump(walk.across, x + walk.pan, walk.logOffset)
  walkState.value = 'air'
  if (paused.value) refresh()
}
function finishWalk(reason: 'lost' | 'fatal' | 'defeated') {
  walkState.value = reason
  clearTimeout(walkTimer)
  walkTimer = setTimeout(() => viewer.value?.close(), 2600)
}
function bossStrike() {
  stop()
  drag = null
  walk.vx = walk.vz = 0
  clearTimeout(walkTimer)
  walkState.value = 'strike'
  walkTimer = setTimeout(() => finishWalk('defeated'), motion.matches ? 550 : 1350)
}
function updateJump(seconds: number) {
  if (!jump || !airborne.value) return
  jump.elapsed = Math.min(jump.duration, jump.elapsed + seconds)
  if (jump.elapsed < jump.duration) return
  if (jump.onBridge) injuries.value++
  if (!jump.onBridge || injuries.value >= 2) {
    finishWalk(jump.onBridge ? 'fatal' : 'lost')
    return
  }
  const landing = jump
  jump = undefined
  stop()
  enterPath(landing.path, true)
  walk.x = landing.x
  walk.z = landing.z
  if (landing.path !== null) {
    walk.height = landing.path === 0 ? -1 : landing.progress - 1
    walk.across = landing.path === 0 ? landing.progress : 0
  }
  destination.value = 2
  x = targetX = landing.yaw - landing.baseYaw
  y = targetY = 0
  walkState.value = 'hurt'
  walkTimer = setTimeout(() => { walkState.value = 'ready' }, 1700)
}
function endWalk() {
  clearTimeout(walkTimer)
  jump = undefined
  walkState.value = 'ready'
  injuries.value = 0
  drag = null
  exploring.value = false
  visit(0)
}
function walking() { return exploring.value && (airborne.value || doorwayDirection.value !== 0 || climbing.value !== 0 || held.size > 0 || Math.hypot(walk.vx,walk.vz) > .02 || Math.abs(targetX - x) > .002 || Math.abs(targetY - y) > .002) }
function press(event: KeyboardEvent) {
  if (!exploring.value) return
  if (event.target instanceof HTMLSelectElement) return
  running = event.shiftKey
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (locked.value) {
    if (event.code === 'Space') event.preventDefault()
    return
  }
  if (event.code === 'Space' && walk.path === 4 && walk.height === 1) {
    event.preventDefault()
    if (!event.repeat) leap()
    return
  }
  if (event.code === 'KeyR') resetLook()
  if (event.code === 'KeyQ' && !event.repeat) turnAround()
  if (event.code === 'KeyE' && !event.repeat) {
    if (nearbyDoor.value >= 0) return toggleDoor()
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
  if (atLadder.value) {
    const direction = key === 'ArrowUp' && canClimbUp.value ? 1
      : key === 'ArrowDown' && canClimbDown.value ? -1 : 0
    if (direction) {
      if (climbing.value !== direction) climb(direction)
      return
    }
  }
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
function enterConnector(target: 'shortBridge' | 'ropeBridge' | 'eastLink' | 'westLink', startAcross: 0 | 1) {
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
  if (!walkingIn && path === null && walk.path === 'westLink') {
    walk.x = -.95
    walk.z = .35
  }
  if (!walkingIn && path === null && (walk.path === 'eastLink' || walk.path === 'shortBridge' || walk.path === 'ropeBridge')) {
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
  walk.frontClimb = false
  walk.logOffset = 0
  walk.parkAngle = null
  walk.room = -1
  walk.entry = doorwayDirection.value = 0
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
  if (index === 5) {
    enterPath(null)
    walk.x = 1.12
    walk.z = 6.085
    walk.height = 3.18
    x = targetX = -2.54
    y = targetY = .12
  } else if (index === 0 || index === 2) {
    enterPath(null)
    walk.x = 0
    walk.z = index === 0 ? cabinStartZ : .35
  } else if (index === 4) {
    walk.x = 0
    walk.z = scene!.HENESYS_ENTRY_Z
    const stop = henesysStops.value[1]
    enterHenesys(stop ? stop.progress : 0, false, 0)
  } else {
    enterPath(index === 1 ? 0 : 2)
    if (index !== 1) walk.height = -.8
  }
  refresh()
}

function draw(now: number) {
  const elapsed = now-last
  if (!last || elapsed >= (innerWidth < 768 ? 32 : exploring.value ? 14 : 32)) {
    const dt = last ? Math.min(80, elapsed) : 0
    if (dt && !paused.value) time += dt / 1000
    if (dt && exploring.value) {
      if (jump) updateJump(dt / 1000)
      else if (!locked.value) {
        step(dt / 1000)
        if (walk.path === null && scene!.lethalAt(walk.z)) bossStrike()
      }
    }
    last = now
    const follow = exploring.value ? (paused.value ? 1 : 1 - Math.exp(-dt / (drag ? 48 : turning ? 70 : Math.abs(targetX - x) > .6 ? 380 : 140))) : .09
    let stepX = (targetX - x) * follow
    if (exploring.value && !paused.value && !drag && !turning && facingLadder.value && Math.abs(targetX - x) > .6) {
      const cap = 2.6 * dt / 1000
      stepX = Math.max(-cap, Math.min(cap, stepX))
    }
    x += stepX
    y += (targetY-y)*follow
    const boss = scene!.draw(time,x,y,exploring.value,walk,weather.value,paused.value,backdrop.value,jump)
    encounter.value = boss ? (en.value ? boss.en : boss.zh) : ''
  }
  if (!paused.value || walking()) frame = requestAnimationFrame(draw)
}
function refresh() {
  if (document.hidden) stopThunder()
  cancelAnimationFrame(frame)
  last = 0
  if (!scene || document.hidden) return
  scene.palette(weather.value === 'starry' || (isDark.value && weather.value !== 'sunny' && weather.value !== 'sunset'))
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

watch([weather, paused], stopThunder)
watch([isDark,paused,exploring,weather,backdrop,() => walk.path], refresh)
const announceWalk = (walking: boolean) => window.dispatchEvent(new CustomEvent('holybear-forest-walk', { detail: walking }))
const announceTreehouse = (inside: boolean) => window.dispatchEvent(new CustomEvent('holybear-treehouse', { detail: inside }))
const inTreeHollow = computed(() => walk.room >= 0 || (exploring.value && walk.path === null && walk.height > 2.7))
watch(exploring, announceWalk)
watch(inTreeHollow, announceTreehouse)
watch(() => route.path, () => viewer.value?.close())
// 部分頁面間是整頁重載，天氣與背景視角存在分頁裡才能延續。
watch(weather, value => sessionStorage.setItem('hb-forest-weather',value))
watch(backdrop, value => sessionStorage.setItem('hb-forest-backdrop',value))
onMounted(async () => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  setMotion()
  const savedWeather = sessionStorage.getItem('hb-forest-weather')
  weather.value = savedWeather === 'sunny' || savedWeather === 'sunset' || savedWeather === 'starry' || savedWeather === 'clear' || savedWeather === 'rain' || savedWeather === 'snow' || savedWeather === 'blizzard' ? savedWeather : 'auto' // 預設自動天氣；舊/壞值一律回 auto
  const savedBackdrop = sessionStorage.getItem('hb-forest-backdrop')
  if (savedBackdrop === 'forest' || savedBackdrop === 'henesys') backdrop.value = savedBackdrop
  const surface = canvas.value!
  context = surface.getContext('webgl2', { antialias: true, alpha: false })
  if (!context) return
  const { buildForest } = await import('./components/forestScene')
  if (!surface.isConnected) return
  scene = buildForest(surface,context,refresh, playThunder)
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
  stopThunder()
  void thunderAudio?.close()
  clearTimeout(walkTimer)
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
    @close="endWalk">
    <div v-if="locked" class="forest-fall" :class="{ ended: gameOver }" role="status">
      <div v-if="walkState === 'strike'" class="forest-strike">
        <i v-for="n in 3" :key="n"></i>
        <b>{{ en ? 'Dark magic' : '黑暗魔法' }}</b>
      </div>
      <template v-if="gameOver">
        <strong>GAME OVER</strong>
        <span>{{ walkState === 'defeated' ? (en ? 'Defeated by the Black Mage' : '被黑魔法師擊殺') : walkState === 'lost' ? (en ? 'Fell into the valley' : '墜入谷底') : (en ? 'Two hard landings' : '第二次摔傷') }}</span>
        <button @click="viewer?.close()">{{ en ? 'Exit walk' : '結束漫遊' }}</button>
      </template>
    </div>
    <div v-else-if="injuries || (walk.path === 4 && walk.height === 1)" class="forest-hearts" role="status">
      <Heart v-for="n in 2" :key="n" :size="18" :fill="n <= 2 - injuries ? 'currentColor' : 'none'" />
      <span v-if="injuries">{{ en ? 'Injured · One life left' : '摔傷了 · 剩一顆心' }}</span>
    </div>
    <div v-if="walkState === 'hurt'" class="forest-impact" aria-hidden="true"></div>
    <div :inert="locked" :style="{ display: locked ? 'none' : 'contents' }">
    <div ref="viewTools" class="forest-controls forest-view-tools">
      <button :aria-label="en ? 'Reset view' : '視角回正'" title="R" @click="resetLook"><Compass :size="18" /></button>
    </div>
    <div v-if="junction || walk.path !== null" class="forest-controls forest-routes">
      <template v-if="walk.path !== null">
        <button v-if="nearbyDoor >= 0" class="forest-climb-cta" aria-keyshortcuts="E" @click="toggleDoor">
          {{ walk.room >= 0 ? (en ? 'Exit room' : '走出樹屋') : (en ? 'Open door' : '開門進屋') }} · E
        </button>
        <span v-if="walk.room >= 0">{{ en ? 'Treehouse' : '樹屋內' }}</span>
        <template v-else-if="walk.path === 'henesys'">
          <button @click="stepHenesys(-1)">← {{ en ? 'Prev' : '上一站' }}</button>
          <span>{{ currentHenesysStop ? (en ? currentHenesysStop.en : currentHenesysStop.zh) : (en ? 'Henesys' : '弓箭手村') }}</span>
          <button v-if="available && Math.abs(walk.across - scene!.WEST_JOIN) < .015" class="forest-climb-cta" @click="enterConnector('westLink', 1)">{{ en ? 'Left treehouse' : '往左樹屋' }}</button>
          <button v-if="available && Math.abs(walk.across - scene!.EAST_JOIN) < .009" class="forest-climb-cta" @click="enterConnector('eastLink', 1)">{{ en ? 'Right treehouse' : '往右樹屋' }}</button>
          <button v-if="nearHenesysShort" class="forest-climb-cta" @click="enterConnector('shortBridge', 1)">{{ en ? '← Short ladder' : '← 下往右短梯' }}</button>
          <button v-else-if="nearHenesysRope" class="forest-climb-cta" @click="enterConnector('ropeBridge', 1)">{{ en ? '← Rope ladder' : '← 下往長繩梯' }}</button>
          <button @click="stepHenesys(1)">{{ en ? 'Next' : '下一站' }} →</button>
        </template>
        <template v-else-if="walk.path === 'westLink'">
          <span>{{ en ? 'Village steps' : '弓箭手村木階' }}</span>
          <button v-if="nearLeftLadder" class="forest-climb-cta" @click="climb(1)">{{ en ? '↑ Left ladder' : '↑ 左樹屋梯' }}</button>
        </template>
        <span v-else-if="walk.path === 'eastLink'">{{ en ? 'Weapon shop stairs' : '武器店木階' }}</span>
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
          <span>{{ en ? 'Canopy logs' : '高空圓木道' }}</span>
          <button class="forest-jump" aria-keyshortcuts="Space" @click="leap">{{ en ? 'Jump ↓' : '往下跳 ↓' }}</button>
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
        <template v-else-if="walk.path === 0 && walk.height < 0 && Math.abs(walk.across - LEFT_FORK) < .09">
          <button class="forest-climb-cta" @click="enterConnector('westLink', 0)">{{ en ? '← Henesys' : '← 弓箭手村' }}</button>
          <span>{{ en ? 'Garnet path' : '石榴紅樹屋步道' }}</span>
          <button v-if="nearLeftLadder" @click="climb(1)">{{ en ? '↑ Left ladder' : '↑ 左樹屋梯' }}</button>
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
          <button class="forest-climb-cta" @click="enterConnector('eastLink', 0)">{{ en ? 'Henesys' : '往弓箭手村' }}</button>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Sky ladder' : '↑ 空中木梯' }}</button>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Short ladder' : '↓ 右短梯' }}</button>
        </template>
        <template v-else-if="walk.path === 2 && walk.height < 0">
          <span>{{ en ? 'Sky ladder path' : '空中木梯步道' }}</span>
          <button v-if="walk.height > -.1" @click="enterConnector('eastLink', 0)">{{ en ? 'Henesys' : '往弓箭手村' }}</button>
        </template>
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
      <button v-for="(place,i) in (en ? ['My cabin','Ladders','Bridge','Village','Henesys','Loft'] : ['我的小屋','林間木梯','林間吊橋','樹屋村落','弓箭手村','二樓臥室'])" :key="place" :aria-pressed="destination === i" @click="visit(i)">{{ place }}</button>
      <button :aria-label="en ? 'Close' : '返回頁面'" @click="viewer?.close()"><X :size="18" /></button>
    </div>
    <p class="forest-hint keyboard">{{ walk.room >= 0 ? (en ? 'A / D to look around · E to leave' : 'A / D 或拖曳環視 · E 出屋')
      : walk.path === 4 && walk.height === 1
      ? (en ? 'Walk over the edge or press Space · Two hits end the walk' : '朝邊緣直走或按空白鍵跳下 · 摔傷兩次會死亡')
      : atLeftDeck
      ? (en ? 'W/S climb · →/D/E step to trail · Up+L/R turn' : 'W/S 上下 · → / D / E 下到橋面 · 上+左/右轉向')
      : facingLadder ? (canTurnLeave
      ? (en ? 'W/S, ↑/↓ or Page Up/Down to climb · Up+L/R turn to leave' : 'W/S・↑/↓ 或 Page Up/Down 爬梯 · 上+左/右轉向離開')
      : (en ? '↑/↓ to climb · Tap the active climb button to stop' : '↑ / ↓ 爬梯 · 點亮起的爬梯按鈕暫停'))
      : atLadder ? (en ? '↑/↓ to climb · W/S to walk' : '↑ / ↓ 直接爬梯 · W / S 沿路走')
      : (en ? 'WASD/Arrows walk · Up+L/R turn · Q 180° · R reset' : 'WASD / 方向鍵走動 · 上+左/右轉向 · Q 回頭 · R 回正') }}</p>
    <p class="forest-hint touch">{{ walk.room >= 0 ? (en ? 'Drag to look around · Tap Exit room to leave' : '拖曳環視 · 點上方走出樹屋') : atLadder ? (en ? 'Tap Climb above or right · Arrows to walk' : '點 ↑ / ↓ 爬梯或使用右側按鈕')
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
          <option value="sunny">{{ en ? 'Sunshine' : '陽光' }}</option>
          <option value="sunset">{{ en ? 'Sunset' : '夕陽' }}</option>
          <option value="starry">{{ en ? 'Starry night' : '星夜' }}</option>
          <option value="rain">{{ en ? 'Rain' : '下雨' }}</option>
          <option value="snow">{{ en ? 'Snow' : '下雪' }}</option>
          <option value="blizzard">{{ en ? 'Blizzard' : '暴風雪' }}</option>
        </select>
      </label>
      <button v-if="weather === 'auto' || weather === 'rain'" :aria-pressed="thunderEnabled"
        :aria-label="en ? 'Thunder sound' : '雷聲'" :title="thunderEnabled ? (en ? 'Mute thunder' : '關閉雷聲') : (en ? 'Enable thunder' : '開啟雷聲')"
        @click="toggleThunder"><component :is="thunderEnabled ? Volume2 : VolumeX" :size="16" /></button>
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
.forest-strike {
  position: absolute; inset: 0; display: grid; place-items: center; overflow: hidden;
  background: radial-gradient(ellipse, transparent 10%, #4a021bb0 58%, #0c0316 92%);
  animation: forest-eclipse 1.35s ease-in forwards;
}
.forest-strike i {
  position: absolute; width: 150vmax; height: 3px; background: #fff1db;
  box-shadow: 0 0 8px 4px #ff3c66, 0 0 38px 11px #b40552;
  transform: rotate(-26deg); animation: forest-slash .76s .17s both;
}
.forest-strike i:nth-child(2) { transform: rotate(36deg); animation-delay: .32s }
.forest-strike i:nth-child(3) { transform: rotate(-8deg); animation-delay: .49s }
.forest-strike b { align-self: end; margin-bottom: 21vh; font-size: 22px; letter-spacing: .2em; text-shadow: 0 0 12px #ff4477 }
@keyframes forest-slash {
  from { clip-path: inset(0 100% 0 0) }
  45% { clip-path: inset(0); opacity: 1 }
  to { clip-path: inset(0 0 0 100%); opacity: 0 }
}
@keyframes forest-eclipse { to { background-color: #100515 } }
@media (prefers-reduced-motion: reduce) {
  .forest-strike, .forest-strike i { animation: none }
  .forest-strike i { display: none }
}
.forest-fall, .forest-impact {
  position: fixed; inset: 0; z-index: 55; display: grid; place-items: center;
  align-content: center; gap: 14px; color: #fff4d5;
}
.forest-fall.ended { background: #140d1cd9; backdrop-filter: blur(6px); cursor: default }
.forest-fall strong { font: 1000 clamp(36px, 8vw, 92px)/1.1 system-ui; letter-spacing: .045em; text-shadow: 0 4px #a33533, 0 8px #481827 }
.forest-fall button { color: inherit; padding: 8px 22px; border: 1px solid #ffe6a58c; border-radius: 24px; cursor: pointer }
.forest-hearts {
  position: fixed; top: calc(env(safe-area-inset-top) + 96px); left: 50%; transform: translateX(-50%);
  z-index: 32; display: flex; gap: 6px; align-items: center; padding: 7px 12px;
  color: #ff7671; background: #291d2ed9; border-radius: 20px; pointer-events: none; white-space: nowrap;
}
.forest-hearts span { color: #fff4d5; font-size: 13px }
.forest-impact { pointer-events: none; box-shadow: inset 0 0 12vmin #cc2020; animation: forest-impact .8s ease-out forwards }
@keyframes forest-impact { to { opacity: 0 } }
.forest-viewer .forest-routes .forest-jump { color: #fff; background: #a33a30; border-radius: 12px; font-weight: 700 }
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
