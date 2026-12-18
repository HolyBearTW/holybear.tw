import {
  BufferGeometry, Color, DodecahedronGeometry, DoubleSide, Float32BufferAttribute, Group,
  InstancedMesh, Mesh, MeshStandardMaterial, Object3D, ShaderMaterial, UniformsLib, UniformsUtils,
} from 'three'
import { route, LEFT_FORK, leftHouseWalk, type Pose } from './forestVillage'

type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }

export const HENESYS_ENTRY_Z = 1.28
export const HENESYS_EYE_HEIGHT = 1.40
export const HENESYS_RIVER_Y = -2.65
export const HENESYS_RIVER_BED_Y = -3.35

export type HenesysStop = { key: string; zh: string; en: string; progress: number; from: number; to: number }
export type HenesysBridgeSpec = {
  readonly key: 'westBridge' | 'eastBridge'
  readonly cx: number; readonly cz: number; readonly yaw: number
  readonly dx: number; readonly dz: number
  readonly span: number; readonly halfSpan: number; readonly halfW: number
  readonly yStart: number; readonly yEnd: number; readonly archRise: number; readonly deckThick: number
  readonly start: readonly [number, number]; readonly end: readonly [number, number]
}
export type HenesysTreeSpec = {
  readonly zone: 'parkBackdrop' | 'riverPocket' | 'southRidge' | 'westGrove' | 'eastGrove'
  readonly x: number; readonly y: number; readonly z: number; readonly scale: number
}
type Building = {
  readonly key: string; readonly x: number; readonly y: number; readonly z: number; readonly yaw: number
  readonly footprintR: number; readonly wallR: number; readonly blendR: number
  readonly innerRecessR?: number; readonly innerRecessDepth?: number
  readonly sideExitLocalYaw?: number
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

export const HENESYS_BUILDINGS = {
  cabin: { key: 'cabin', x: 0, y: -1.73, z: 5.55, yaw: 0, footprintR: 4.8, wallR: 3.95, blendR: 2.2, innerRecessR: 3.55, innerRecessDepth: 0.06 },
  clock: { key: 'clock', x: -11.6, y: -1.2, z: 6, yaw: 0.14, footprintR: 2, wallR: 1.55, blendR: 1.8 },
  park: { key: 'park', x: -11, y: -1.1, z: 14.8, yaw: 2.8, footprintR: 5.6, wallR: 0, blendR: 2, sideExitLocalYaw: 3.0497 },
  yellow: { key: 'yellow', x: -21.2, y: -0.25, z: 27.6, yaw: 0.56, footprintR: 2.8, wallR: 1.85, blendR: 2.4 },
  windmill: { key: 'windmill', x: -4.6, y: 0.85, z: 28.4, yaw: -2.92, footprintR: 3.4, wallR: 2.35, blendR: 2.8 },
  orange: { key: 'orange', x: 2.4, y: 0.55, z: 25.4, yaw: -2.96, footprintR: 2.8, wallR: 1.85, blendR: 2.4 },
  halfTimber: { key: 'halfTimber', x: 9.2, y: 0.95, z: 22, yaw: -2.62, footprintR: 2.8, wallR: 1.85, blendR: 0.95 },
  blue: { key: 'blue', x: 16.8, y: -0.3, z: 18.7, yaw: -2.38, footprintR: 2.8, wallR: 1.8, blendR: 2 },
  weaponShop: { key: 'weaponShop', x: 9.6, y: -1.05, z: 9.2, yaw: -2.9, footprintR: 3.6, wallR: 2.45, blendR: 1.8 },
} as const satisfies Record<string, Building>

const BUILDING_LIST: Building[] = Object.values(HENESYS_BUILDINGS)
const RIVER_PTS: readonly (readonly [number, number])[] = [
  [-44, 14.2], [-30, 17.2], [-21.5, 20.4], [-15.2, 23.2], [-9.8, 23.25], [-3.4, 19.15],
  [0.2, 14], [6, 15.6], [11, 15.8], [14.8, 13.35], [20.2, 11.8], [28, 12.6], [36, 13.6], [44, 15],
]

function monotoneSlopes(pts: readonly (readonly [number, number])[]) {
  const d: number[] = []
  for (let i = 0; i < pts.length - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]))
  const m = new Array<number>(pts.length).fill(0)
  m[0] = d[0]
  m[pts.length - 1] = d[d.length - 1]
  for (let i = 1; i < pts.length - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) * 0.5
  return m
}
const RIVER_SLOPES = monotoneSlopes(RIVER_PTS)

export function riverCenterZ(x: number): number {
  return riverCenterAndSlope(x)[0]
}
function riverCenterAndSlope(x: number): [number, number] {
  const last = RIVER_PTS.length - 1
  if (x <= RIVER_PTS[0][0]) return [RIVER_PTS[0][1] + RIVER_SLOPES[0] * (x - RIVER_PTS[0][0]), RIVER_SLOPES[0]]
  if (x >= RIVER_PTS[last][0]) return [RIVER_PTS[last][1] + RIVER_SLOPES[last] * (x - RIVER_PTS[last][0]), RIVER_SLOPES[last]]
  let i = 0
  while (i < last - 1 && x > RIVER_PTS[i + 1][0]) i++
  const [x0, z0] = RIVER_PTS[i]
  const [x1, z1] = RIVER_PTS[i + 1]
  const h = x1 - x0
  const t = (x - x0) / h
  const t2 = t * t
  const t3 = t2 * t
  const m0 = RIVER_SLOPES[i] * h
  const m1 = RIVER_SLOPES[i + 1] * h
  const z = (2 * t3 - 3 * t2 + 1) * z0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * z1 + (t3 - t2) * m1
  const dz = ((6 * t2 - 6 * t) * z0 + (3 * t2 - 4 * t + 1) * m0 + (-6 * t2 + 6 * t) * z1 + (3 * t2 - 2 * t) * m1) / h
  return [z, dz]
}

export function riverHalfWidth(x: number) {
  const base = 1.94 + 0.24 * Math.sin(x * 0.16 + 0.5)
  const pinchW = 0.28 * Math.exp(-(((x + 14.5) / 3.4) ** 2))
  const pinchM = 0.24 * Math.exp(-(((x + 5.2) / 3.2) ** 2))
  const pinchH = 0.26 * Math.exp(-(((x - 8.6) / 2.6) ** 2))
  const pinchE = 0.44 * Math.exp(-(((x - 13) / 4.8) ** 2))
  return clamp(base - pinchW - pinchM - pinchH - pinchE, 1.62, 2.26)
}

type RiverSample = { x: number; z: number; nx: number; nz: number; hw: number }
const RIVER_SAMPLES: RiverSample[] = []
for (let x = -44; x <= 44; x += 0.25) {
  const [z, dz] = riverCenterAndSlope(x)
  const len = Math.hypot(1, dz)
  RIVER_SAMPLES.push({ x, z, nx: -dz / len, nz: 1 / len, hw: riverHalfWidth(x) })
}

export function sampleRiverInfo(x: number, z: number) {
  const guess = clamp(Math.round((x + 44) / 0.25), 0, RIVER_SAMPLES.length - 1)
  let best = RIVER_SAMPLES[guess]
  let bestD = Infinity
  const a = Math.max(0, guess - 36)
  const b = Math.min(RIVER_SAMPLES.length - 1, guess + 36)
  for (let i = a; i <= b; i++) {
    const s = RIVER_SAMPLES[i]
    const d = (x - s.x) ** 2 + (z - s.z) ** 2
    if (d < bestD) { bestD = d; best = s }
  }
  const signed = (x - best.x) * best.nx + (z - best.z) * best.nz
  const absDist = Math.abs(signed)
  return { signed, absDist, halfWidth: best.hw, inWater: absDist < best.hw, bankDist: absDist - best.hw, waterY: HENESYS_RIVER_Y, bedY: HENESYS_RIVER_BED_Y }
}

export function northWallZ(x: number) {
  const base = 2.45 + 0.95 * (1 - Math.exp(-((x / 9.5) ** 2)))
  const notchB = 1.95 * Math.exp(-(((x - 7.3) / 1.9) ** 2))
  const notchA = 1 * Math.exp(-(((x - 11.1) / 1.8) ** 2))
  const porchPinch = 0.28 * Math.exp(-((x / 2.2) ** 2))
  return clamp(base + notchB + notchA - porchPinch, 2, 5.2)
}

function makeBridge(key: HenesysBridgeSpec['key'], cx: number, cz: number, yaw: number, span: number, halfW: number, yStart: number, yEnd: number): HenesysBridgeSpec {
  const dx = Math.sin(yaw)
  const dz = Math.cos(yaw)
  const hs = span / 2
  return {
    key, cx, cz, yaw, dx, dz, span, halfSpan: hs, halfW, yStart, yEnd, archRise: 0.28, deckThick: 0.34,
    start: [cx - dx * hs, cz - dz * hs], end: [cx + dx * hs, cz + dz * hs],
  }
}
export const HENESYS_BRIDGES = {
  west: makeBridge('westBridge', -14.55, riverCenterZ(-14.55), Math.atan2(-0.56, 0.8285), 6.1, 1.1, -1.06, -0.82),
  east: makeBridge('eastBridge', 13.65, riverCenterZ(13.65), Math.atan2(-0.08, -0.9968), 6.4, 1.15, -0.72, -0.94),
}
export function bridgeDeckY(bridge: HenesysBridgeSpec, u: number) {
  return lerp(bridge.yStart, bridge.yEnd, (u + 1) * 0.5) + bridge.archRise * (1 - u * u)
}
const DECK_OFFSET = 0.04
const PATH_HALF_WIDTH = 0.675
const PARK_HALF_WIDTH = 1.2
const PATH_LIFT = 0.02

function queryBridge(x: number, z: number) {
  for (const bridge of [HENESYS_BRIDGES.west, HENESYS_BRIDGES.east]) {
    const rx = x - bridge.cx
    const rz = z - bridge.cz
    const along = rx * bridge.dx + rz * bridge.dz
    const across = Math.abs(rx * bridge.dz - rz * bridge.dx)
    if (Math.abs(along) <= bridge.halfSpan && across <= bridge.halfW) return { bridge, u: along / bridge.halfSpan, deckY: bridgeDeckY(bridge, along / bridge.halfSpan) }
  }
  return null
}

// Grade the bank up to the end of the deck, including both corners of the landing.
function bridgeLandingY(x: number, z: number, ground: number) {
  for (const b of Object.values(HENESYS_BRIDGES)) {
    const along = (x - b.cx) * b.dx + (z - b.cz) * b.dz
    const across = Math.abs((x - b.cx) * b.dz - (z - b.cz) * b.dx)
    const endDist = Math.abs(along) - b.halfSpan
    if (Math.abs(endDist) >= 0.85 || across >= b.halfW + 0.35) continue
    const landing = (along < 0 ? b.yStart : b.yEnd) + DECK_OFFSET - PATH_LIFT
    const weight = (1 - smoothstep(b.halfW, b.halfW + 0.35, across)) * (1 - smoothstep(0, 0.85, Math.abs(endDist)))
    return lerp(ground, landing, weight)
  }
  return ground
}

const park = HENESYS_BUILDINGS.park
export const parkFront = park.yaw
export const parkBack = park.yaw + park.sideExitLocalYaw
export const parkRadius = 2.95
export function parkPose(angle: number): Pose {
  // 面向沿弧前進的切線。相機 yaw = -pose[3]，視線要等於 (cos θ, -sin θ)。
  return [park.x - .2 * Math.sin(park.yaw) + parkRadius * Math.sin(angle),
    park.y + HENESYS_EYE_HEIGHT, park.z - .2 * Math.cos(park.yaw) + parkRadius * Math.cos(angle),
    Math.PI / 2 - angle, -.14]
}
export const HENESYS_POSES: Pose[] = [
  [-0.88, -0.33, HENESYS_ENTRY_Z, -Math.PI / 2, -0.14],
  [-1.5, -0.33, 1.28, -1.7127, -0.13],
  [-2.2, -0.31, 1.4, -1.8828, -0.11],
  [-3.05, -0.26, 1.78, -2.0516, -0.1],
  [-4.05, -0.18, 2.48, -2.177, -0.09],
  [-5.2, -0.08, 3.4, -2.2632, -0.08],
  [-6.45, 0.02, 4.45, -2.3544, -0.06],
  [-7.6, 0.12, 5.55, -2.4745, -0.02],
  [-8.4, 0.18, 6.95, -2.5842, -0.04],
  [-8.95, 0.24, 8.4, -2.6435, -0.06],
  [-9.3661, 0.28, 10.0042, -2.6692, -0.06],
  [-9.5261, 0.3, 10.6542, -2.6854, -0.06],
  ...[0, 1, 2, 3, 4].map((i): Pose => parkPose(parkFront + (parkBack - parkFront) * i / 4)),
  [-12.6921, 0.3, 18.4746, -2.7754, -0.05],
  [-12.9321, 0.3, 18.9746, -2.7904, -0.06],
  [-12.842, 0.34, 20.789, -2.8054, -0.04],
  [-13.626, 0.61, 21.949, -2.8204, 0.02],
  [-14.55, 0.74, 23.316, -2.8354, 0],
  [-15.474, 0.73, 24.683, -2.8508, -0.06],
  [-16.258, 0.58, 25.843, -2.8757, -0.04],
  [-17.15, 0.72, 26.55, -2.9843, -0.02],
  [-17.98, 0.86, 27.65, -3.3851, 0],
  [-17.4, 0.94, 28.8, -4.1191, 0],
  [-16.2, 1, 28.73, -4.6779, 0],
  [-15.4, 1.06, 27.88, -4.8936, 0],
  [-14.35, 1.14, 26.65, -4.9469, 0],
  [-12.6, 1.26, 26, -4.9655, 0.02],
  [-10.4, 1.4, 25.95, -4.9815, 0.04],
  [-8.4, 1.56, 25.85, -5.0004, 0.06],
  [-6.65, 1.7, 25.1, -5.0227, 0.08],
  [-4.9, 1.82, 24.3, -5.0425, 0.1],
  [-2.55, 1.8, 23.4, -5.0589, 0.06],
  [-0.05, 1.74, 22.35, -5.074, 0.04],
  [2.3, 1.66, 21.65, -5.0891, 0.04],
  [4.75, 1.52, 20.65, -5.1041, 0.02],
  [6.95, 1.34, 19.35, -5.1191, 0.02],
  [8.95, 1.16, 18.6, -5.1352, 0.08],
  [11.2, 1.02, 18.6, -5.1672, 0],
  [12.7, 0.88, 18.3, -5.28, -0.02],
  [13.55, 0.76, 17.95, -5.5645, -0.02],
  [13.906, 0.68, 17.338, -5.9482, -0.04],
  [13.778, 0.835, 15.7429, -6.2106, 0.02],
  [13.65, 0.85, 14.148, -6.3119, 0],
  [13.522, 0.725, 12.5531, -6.3434, -0.06],
  [13.394, 0.46, 10.958, -6.3714, -0.04],
  [13.6, 0.4, 9.25, -6.4547, -0.04],
  [13.35, 0.37, 7.35, -6.6674, -0.04],
  [12.7, 0.35, 5.75, -6.9908, -0.02],
  [11.75, 0.35, 5.6, -7.2785, -0.02],
  [10.05, 0.35, 5.3, -7.424, -0.02],
  [8.25, 0.28, 5.45, -7.4725, -0.04],
  [7.35, 0.16, 6, -7.4918, -0.04],
  [6.25, -0.02, 5.45, -7.5071, -0.04],
  [5.15, -0.13, 4.3, -7.5221, -0.06],
  [4.3, -0.22, 3, -7.5375, -0.08],
  [3.4, -0.27, 2.05, -7.5588, -0.1],
  [2.5, -0.3, 1.52, -7.6077, -0.12],
  [1.7, -0.32, 1.3, -7.7112, -0.13],
  [0.88, -0.33, HENESYS_ENTRY_Z, -Math.PI * 2.5, -0.14],
]
export const henesysLoop = route(HENESYS_POSES)

const STOP_DEFS = [
  [0, 'porchLeft', '門廊左', 'Left Porch'],
  [7, 'clock', '菇菇鐘', 'Mushroom Clock'],
  [15, 'cupid', '邱比特公園', 'Cupid Park'],
  [25, 'yellow', '灰磚黃菇屋', 'Yellow Brick Mushroom House'],
  [34, 'windmill', '黃菇風車', 'Yellow Mushroom Windmill'],
  [37, 'orange', '雙喇叭橘菇屋', 'Twin-Horn Mushroom House'],
  [40, 'halfTimber', '半木尖頂屋', 'Half-Timbered House'],
  [43, 'blue', '天藍蘑菇屋', 'Sky Blue Mushroom House'],
  [53, 'shop', '武器商店', 'Weapon & Armor Shop'],
  [62, 'porchRight', '門廊右', 'Right Porch'],
] as const
export const HENESYS_STOPS: HenesysStop[] = STOP_DEFS.map(([index, key, zh, en], i) => {
  const progress = henesysLoop.progressOf(index)
  const from = i === 0 ? 0 : (henesysLoop.progressOf(STOP_DEFS[i - 1][0]) + progress) / 2
  const to = i === STOP_DEFS.length - 1 ? 1 : (progress + henesysLoop.progressOf(STOP_DEFS[i + 1][0])) / 2
  return { key, zh, en, progress, from, to }
})

function buildConnector(start: Pose, joinIndex: number) {
  const joinU = Number(henesysLoop.progressOf(joinIndex).toFixed(4))
  const end = henesysLoop.pose(joinU)
  const dx = end[0] - start[0]
  const dz = end[2] - start[2]
  const len = Math.hypot(dx, dz) || 1
  const dir: readonly [number, number] = [Number((dx / len).toFixed(4)), Number((dz / len).toFixed(4))]
  const yaw = Math.atan2(dir[0], -dir[1])
  const keys: Pose[] = []
  for (let i = 0; i <= 4; i++) {
    const t = i / 4
    const s = t * t * (3 - 2 * t)
    const py = i === 0 ? start[1] : i === 4 ? end[1] : lerp(start[1], end[1], s)
    const pitch = i === 0 ? 0.06 : i === 4 ? -0.14 : lerp(0.08, -0.08, t)
    keys.push([lerp(start[0], end[0], t), py, lerp(start[2], end[2], t), yaw, pitch])
  }
  return { route: route(keys), joinU, dir }
}
// The low log walk and the village path use different eye heights.
export const westLink = buildConnector(leftHouseWalk.pose(LEFT_FORK), 5)
export const eastLink = buildConnector([7.72, .4, 2.55, 0, 0], 54)
const ropeConn = buildConnector([11.45, -0.4, 3.4, 0, 0], 52)
const shortConn = buildConnector([7.22, -1.14, 4.18, 0, 0], 55)
export const HENESYS_ROPE_U = ropeConn.joinU
export const HENESYS_SHORT_U = shortConn.joinU
export const ROPE_BRIDGE_DIR = ropeConn.dir
export const SHORT_BRIDGE_DIR = shortConn.dir
export const ropeBridge = ropeConn.route
export const shortBridge = shortConn.route
export const HENESYS_CONNECTORS = {
  shortBridge: { route: shortBridge, joinU: HENESYS_SHORT_U, dir: SHORT_BRIDGE_DIR, climbIndex: 1 as const },
  ropeBridge: { route: ropeBridge, joinU: HENESYS_ROPE_U, dir: ROPE_BRIDGE_DIR, climbIndex: 3 as const },
} as const

type PathSample = { u: number; x: number; z: number; gy: number; onBridge: boolean }
const PATH_SAMPLES: PathSample[] = []
for (let i = 0; i <= 480; i++) {
  const u = i / 480
  const [x, eye, z] = henesysLoop.pose(u)
  PATH_SAMPLES.push({ u, x, z, gy: eye - HENESYS_EYE_HEIGHT, onBridge: Boolean(queryBridge(x, z)) })
}
const PATH_BUCKETS = new Map<string, number[]>()
for (let i = 0; i < PATH_SAMPLES.length; i++) {
  const key = `${Math.round(PATH_SAMPLES[i].x / 2)}_${Math.round(PATH_SAMPLES[i].z / 2)}`
  const list = PATH_BUCKETS.get(key)
  if (list) list.push(i)
  else PATH_BUCKETS.set(key, [i])
}

export function samplePathDist(x: number, z: number) {
  let bestD = Infinity
  let bestGy = -1.1
  let bestU = 0
  let bestBr = false
  const cx = Math.round(x / 2)
  const cz = Math.round(z / 2)
  for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
    const ids = PATH_BUCKETS.get(`${cx + ox}_${cz + oz}`)
    if (!ids) continue
    for (const i of ids) {
      const a = PATH_SAMPLES[i]
      const b = PATH_SAMPLES[Math.min(PATH_SAMPLES.length - 1, i + 1)]
      const dx = b.x - a.x
      const dz = b.z - a.z
      const l2 = dx * dx + dz * dz
      const t = l2 < 1e-8 ? 0 : clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1)
      const d = Math.hypot(x - (a.x + t * dx), z - (a.z + t * dz))
      if (d < bestD) {
        bestD = d
        bestGy = lerp(a.gy, b.gy, t)
        bestU = lerp(a.u, b.u, t)
        bestBr = a.onBridge && b.onBridge
      }
    }
  }
  return { dist: bestD, groundY: bestGy, u: bestU, onBridge: bestBr }
}

export function isInBuildingFootprint(x: number, z: number, pad = 0) {
  for (const b of BUILDING_LIST) if (Math.hypot(x - b.x, z - b.z) <= b.footprintR + pad) return true
  return false
}

function rawTerrainY(x: number, z: number) {
  const southT = smoothstep(3, 29, z)
  const farHill = smoothstep(27, 48, z) * (2.8 + 0.9 * Math.sin(x * 0.11 + 0.3))
  const sideRise = smoothstep(20, 42, Math.abs(x)) * 1.15
  const wave = 0.26 * Math.sin(x * 0.11 + 0.4) * Math.cos(z * 0.12 - 0.5) + 0.12 * Math.sin((x - z) * 0.18 + 1)
  let y = lerp(-1.58, 0.32, southT) + farHill + sideRise + wave
  let weight = 0
  let target = y
  for (const b of BUILDING_LIST) {
    const d = Math.hypot(x - b.x, z - b.z)
    if (d >= b.footprintR + b.blendR) continue
    const inner = b.footprintR + 0.55
    const w = 1 - smoothstep(inner, inner + b.blendR, d)
    let ty = b.y
    if (b.innerRecessR && d < b.innerRecessR + 0.45) ty -= b.innerRecessDepth! * (1 - smoothstep(b.innerRecessR, b.innerRecessR + 0.45, d))
    if (w > weight) { weight = w; target = ty }
  }
  if (weight > 0) y = lerp(y, target, weight)
  const rv = sampleRiverInfo(x, z)
  const onPad = BUILDING_LIST.some(b => Math.hypot(x - b.x, z - b.z) < b.footprintR + 0.7)
  if (!onPad && rv.absDist < rv.halfWidth + 2.35) {
    // 水道內保持完整河床，房屋的整地權重只在岸上生效。
    const tBank = smoothstep(-.15, 2.35, rv.bankDist)
    const tBed = Math.min(1, rv.absDist / rv.halfWidth)
    const profile = lerp(HENESYS_RIVER_BED_Y, HENESYS_RIVER_Y + .05, tBed * tBed)
    y = lerp(profile, y, Math.max(tBank, weight * smoothstep(-.25, 1, rv.bankDist)))
  }
  if (Math.abs(x) <= 1.72 && z >= 0.8 && z <= 2.65) {
    const px = 1 - smoothstep(1.5, 1.75, Math.abs(x))
    const pz = 1 - smoothstep(2.4, 2.7, z)
    y = lerp(y, -1.79, px * pz * 0.95)
  }
  const wz = northWallZ(x)
  if (z < wz) y = lerp(y, -12, smoothstep(wz - 0.15, wz - 1.55, z))
  return y
}

export function sampleHenesysGroundY(x: number, z: number) {
  let y = rawTerrainY(x, z)
  const pd = samplePathDist(x, z)
  if (!pd.onBridge && pd.dist < 2.2) {
    const rv = sampleRiverInfo(x, z)
    if (rv.bankDist > 0) {
      const wz = northWallZ(x)
      let keep = 1
      for (const b of BUILDING_LIST) {
        const d = Math.hypot(x - b.x, z - b.z)
        if (d < b.footprintR + 0.3) keep = Math.min(keep, smoothstep(b.footprintR, b.footprintR + 0.3, d))
      }
      const shoulder = (1 - smoothstep(0.85, 2.2, pd.dist)) * smoothstep(wz - 0.05, wz + 0.45, z) * smoothstep(0.2, 0.72, rv.bankDist) * keep
      // Keep the full tread on a ledge where the bank or a building pad cuts across it.
      const tread = (1 - smoothstep(PATH_HALF_WIDTH + 0.08, 1.05, pd.dist)) * smoothstep(0, 0.2, rv.bankDist)
      y = lerp(y, pd.groundY, Math.max(shoulder, tread))
    }
  }
  const park = HENESYS_BUILDINGS.park
  const parkDist = Math.hypot(x - park.x, z - park.z)
  y = lerp(park.y, y, smoothstep(park.footprintR, park.footprintR + 0.55, parkDist))
  // Keep the soil below the timber porch even where the path flattens the bank.
  const porch = (1 - smoothstep(1.72, 2.12, Math.abs(x))) * (1 - smoothstep(2.5, 2.85, z))
  return bridgeLandingY(x, z, Math.min(y, lerp(y, -1.79, porch)))
}

export const HENESYS_TREES: readonly HenesysTreeSpec[] = [
  { zone: 'parkBackdrop', x: -19.18, y: -0.94, z: 13.12, scale: 1.07 },
  { zone: 'parkBackdrop', x: -16.7, y: -1.79, z: 5.63, scale: 0.92 },
  { zone: 'parkBackdrop', x: -18.56, y: -0.46, z: 17.48, scale: 1.04 },
  { zone: 'parkBackdrop', x: -16.51, y: -1.37, z: 9.9, scale: 0.94 },
  { zone: 'riverPocket', x: 17.07, y: -1.16, z: 7.99, scale: 0.86 },
  { zone: 'riverPocket', x: -5.94, y: -1.56, z: 8.4, scale: 0.8 },
  { zone: 'riverPocket', x: 3.72, y: -1.37, z: 10.87, scale: 0.8 },
  { zone: 'riverPocket', x: -2.73, y: -1.51, z: 11.52, scale: 0.85 },
  { zone: 'southRidge', x: -1.12, y: 1.74, z: 37.24, scale: 1.22 },
  { zone: 'southRidge', x: 7.32, y: 1.35, z: 34.92, scale: 1.25 },
  { zone: 'southRidge', x: 11.52, y: 2.03, z: 37.41, scale: 1.12 },
  { zone: 'southRidge', x: -13.5, y: 1.74, z: 40.72, scale: 1.05 },
  { zone: 'southRidge', x: 3.89, y: 2.57, z: 39.78, scale: 1.21 },
  { zone: 'southRidge', x: -21.07, y: 1.22, z: 35.53, scale: 1.28 },
  { zone: 'southRidge', x: 19.55, y: 2.56, z: 40.3, scale: 1.31 },
  { zone: 'southRidge', x: 1.81, y: 0.74, z: 31.9, scale: 1.13 },
  { zone: 'southRidge', x: 17.98, y: 0.71, z: 32.96, scale: 1.28 },
  { zone: 'southRidge', x: -9.05, y: 1.16, z: 35.53, scale: 1.32 },
  { zone: 'southRidge', x: -8.45, y: 1.85, z: 40.46, scale: 1.28 },
  { zone: 'southRidge', x: -15.81, y: 1.22, z: 36.5, scale: 1.09 },
  { zone: 'southRidge', x: 13.46, y: 0.45, z: 31.68, scale: 1.18 },
  { zone: 'southRidge', x: 12.33, y: 3.28, z: 41.71, scale: 0.99 },
  { zone: 'southRidge', x: 22.76, y: 0.72, z: 32.28, scale: 1.03 },
  { zone: 'southRidge', x: -18.09, y: 1.93, z: 41.89, scale: 1.06 },
  { zone: 'westGrove', x: -29.59, y: 1.5, z: 33.18, scale: 1.12 },
  { zone: 'westGrove', x: -31.91, y: -0.5, z: 12.19, scale: 1 },
  { zone: 'westGrove', x: -30.46, y: -0.86, z: 8.11, scale: 0.97 },
  { zone: 'westGrove', x: -31.23, y: 0.48, z: 21.83, scale: 1.23 },
  { zone: 'westGrove', x: -26.43, y: 0.74, z: 29.29, scale: 1.01 },
  { zone: 'westGrove', x: -26.11, y: 1.82, z: 36.97, scale: 1.13 },
  { zone: 'westGrove', x: -32.57, y: 2.39, z: 36.58, scale: 1.03 },
  { zone: 'westGrove', x: -34.76, y: 1.29, z: 29.01, scale: 0.98 },
  { zone: 'westGrove', x: -34.74, y: -0.46, z: 9.31, scale: 1.05 },
  { zone: 'westGrove', x: -30.6, y: 0.93, z: 27.91, scale: 0.94 },
  { zone: 'eastGrove', x: 33.56, y: 0.47, z: 19.09, scale: 1.06 },
  { zone: 'eastGrove', x: 28.13, y: 1.67, z: 35.74, scale: 1.24 },
  { zone: 'eastGrove', x: 33.7, y: 1.34, z: 26.62, scale: 0.95 },
  { zone: 'eastGrove', x: 26.91, y: 0.59, z: 24.39, scale: 0.98 },
  { zone: 'eastGrove', x: 26.84, y: 0.86, z: 30.26, scale: 1.18 },
  { zone: 'eastGrove', x: 32.33, y: 2.29, z: 37.96, scale: 1.02 },
  { zone: 'eastGrove', x: 32.23, y: 1.58, z: 31.82, scale: 1.11 },
  { zone: 'eastGrove', x: 29.02, y: 0.41, z: 20.78, scale: 0.99 },
  { zone: 'eastGrove', x: 23.68, y: 1.7, z: 37.2, scale: 0.98 },
  { zone: 'eastGrove', x: 23.21, y: 0.35, z: 27.22, scale: 1.11 },
  { zone: 'eastGrove', x: 27.09, y: -0.16, z: 17.29, scale: 1.03 },
]

export const HENESYS_LAYOUT = {
  buildings: HENESYS_BUILDINGS,
  bridges: HENESYS_BRIDGES,
  rainbow: { x: -1.1, y: -0.6, z: 35.5, innerR: 13.8, outerR: 17.6, yaw: 0 },
  southView: { position: [-0.4, 12.6, -4.6] as const, target: [-0.4, 1.8, 22] as const, fov: 62 },
  trees: HENESYS_TREES,
}

export interface HenesysWorldHandle {
  update(t: number, paused: boolean): void
  setNight(dark: boolean, bloom?: boolean): void
  dispose(): void
}

function pushQuad(pos: number[], nrm: number[], uv: number[], idx: number[], ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number) {
  const base = pos.length / 3
  pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz)
  // 法線必須跟三角形 0-1-2 同一個方向。以前用對角點去算法線，頂面朝下，所以路心是黑的、只有側面發白。
  const ux = bx - ax, uy = by - ay, uz = bz - az
  const vx = cx - ax, vy = cy - ay, vz = cz - az
  let nx = uy * vz - uz * vy
  let ny = uz * vx - ux * vz
  let nz = ux * vy - uy * vx
  const len = Math.hypot(nx, ny, nz) || 1
  nx /= len; ny /= len; nz /= len
  for (let i = 0; i < 4; i++) nrm.push(nx, ny, nz)
  uv.push(0, 0, 1, 0, 1, 1, 0, 1)
  idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
}

export function addHenesysWorld(parent: Object3D, pbr?: PbrLike): HenesysWorldHandle {
  const root = new Group()
  root.name = 'Henesys World'
  parent.add(root)
  const geos: BufferGeometry[] = []
  const mats: MeshStandardMaterial[] = []
  const pbrMats = new Set<MeshStandardMaterial>()
  const mat = (opts: Record<string, unknown>) => {
    if (pbr) {
      const created = pbr.create(opts)
      pbrMats.add(created)
      return created
    }
    const created = new MeshStandardMaterial({ color: (opts.color as number) ?? 0xffffff, roughness: (opts.roughness as number) ?? 0.85 })
    mats.push(created)
    return created
  }
  const grass = mat({ kind: 'meadow-grass', vertexColors: true, roughness: 0.92, metalness: 0, tileScale: 0.42, albedoStrength: 0.55, normalScale: 0.45, side: DoubleSide })
  const flag = mat({ kind: 'stone-flagstone', roughness: 0.72, metalness: 0, tileScale: 0.58, color: 0xd4c7b4, normalScale: 0.54, albedoStrength: 0.88, envMapIntensity: 0.72 })
  // 擋土牆是單面平面且法線朝南（+z）；不設 DoubleSide 時從門口／北側看會被背面剔除，石帶看起來懸空斷段。
  const bridgeMat = mat({ kind: 'stone-carved', roughness: 0.72, metalness: 0.02, tileScale: 0.8, color: 0xc8c3ba })

  const tPos: number[] = []
  const tCol: number[] = []
  const tIdx: number[] = []
  const SX = 176
  const SZ = 108
  const cols = SX + 1
  for (let iz = 0; iz <= SZ; iz++) {
    for (let ix = 0; ix <= SX; ix++) {
      const x = -44 + 88 * ix / SX
      const z = 0.15 + 48.6 * iz / SZ
      let y = sampleHenesysGroundY(x, z)
      if (ix === 0 || ix === SX || iz === SZ) y = -14
      tPos.push(x, y, z)
      const bank = smoothstep(HENESYS_RIVER_Y, HENESYS_RIVER_Y + .62, y)
      const g = .55 + .08 * Math.sin(x * .3 + z * .2)
      tCol.push(lerp(.48,.36,bank), lerp(.38,g,bank), lerp(.25,.24,bank))
    }
  }
  for (let iz = 0; iz < SZ; iz++) for (let ix = 0; ix < SX; ix++) {
    const a = iz * cols + ix
    tIdx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1)
  }
  const terrainGeo = new BufferGeometry()
  terrainGeo.setAttribute('position', new Float32BufferAttribute(tPos, 3))
  terrainGeo.setAttribute('color', new Float32BufferAttribute(tCol, 3))
  terrainGeo.setIndex(tIdx)
  terrainGeo.computeVertexNormals()
  geos.push(terrainGeo)
  const terrain = new Mesh(terrainGeo, grass)
  terrain.receiveShadow = true
  terrain.name = 'Henesys Ground'
  root.add(terrain)

  // 取與實際河床相交的同一組三角形，沿岸的水深插值就會準確落在水線。
  const rPos: number[] = [], rUv: number[] = [], rIdx: number[] = []
  const waterIds = new Map<number, number>()
  for (let i = 0; i < tIdx.length; i += 3) {
    const start = tIdx[i] * 3
    if (tPos[start+2] < 7 || tPos[start+2] > 28 || Math.abs(tPos[start]) > 43) continue
    if (Math.min(tPos[start+1], tPos[tIdx[i+1]*3+1], tPos[tIdx[i+2]*3+1]) >= HENESYS_RIVER_Y) continue
    for (let j = i; j < i+3; j++) {
      const id = tIdx[j]
      let k = waterIds.get(id)
      if (k === undefined) {
        const x = tPos[id*3], z = tPos[id*3+2]
        k = rPos.length / 3
        waterIds.set(id, k)
        rPos.push(x, HENESYS_RIVER_Y, z)
        rUv.push(sampleRiverInfo(x,z).signed, HENESYS_RIVER_Y - tPos[id*3+1])
      }
      rIdx.push(k)
    }
  }
  const riverGeo = new BufferGeometry()
  riverGeo.setAttribute('position', new Float32BufferAttribute(rPos, 3))
  riverGeo.setAttribute('uv', new Float32BufferAttribute(rUv, 2))
  riverGeo.setIndex(rIdx)
  riverGeo.computeVertexNormals()
  geos.push(riverGeo)
  const water = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: UniformsUtils.merge([UniformsLib.fog, { time: { value: 0 }, night: { value: 0 } }]),
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vFlow;
      varying vec3 vView;
      void main() {
        vFlow = vec3(position.x, uv.x, uv.y);
        vView = cameraPosition - position;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float time, night;
      varying vec3 vFlow;
      varying vec3 vView;
      float hash(vec2 p) {
        vec3 v = fract(p.xyx * vec3(.1031, .103, .0973));
        v += dot(v, v.yzx + 33.33);
        return fract((v.x + v.y) * v.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x),
                   mix(hash(i + vec2(0.,1.)), hash(i + 1.), f.x), f.y);
      }
      void main() {
        float depth = vFlow.z;
        vec2 p = vFlow.xy;
        p.x -= time * .42;
        float swell = noise(p * vec2(.92, 2.1));
        p.y += .22 * swell + .05 * sin(p.x * 2.8 + time);
        float ripple = noise(p * vec2(2.5, 13.) - vec2(time*.58, 0.));
        float glint = smoothstep(.73, .92, ripple) * smoothstep(.33, .65, swell);
        float edge = depth + (ripple-.5)*.075 + (swell-.5)*.09;
        float foam = 1. - smoothstep(.018, .105, edge);
        float fresnel = pow(1. - clamp(normalize(vView).y, 0., 1.), 3.);
        float streak = noise(vec2(p.x * .55 - time * .9, p.y * 6.5));
        vec3 col = mix(vec3(.10,.72,.66), vec3(.004,.22,.48), smoothstep(.02,.69,depth));
        col = mix(col, vec3(.55,.92,1.), smoothstep(.62,.9,streak) * .38);
        col *= .76 + swell * .32 + ripple * .22;
        col = mix(col, vec3(.45,.83,1.), fresnel*.7);
        col = mix(col, vec3(.82,1.,1.), clamp(glint + foam*(.44+.47*ripple),0.,1.));
        col = mix(col, col * vec3(.19,.26,.48), night);
        float alpha = (.72 + .23 * smoothstep(.02, .4, depth)) * smoothstep(-0.02, 0.03, depth);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const river = new Mesh(riverGeo, water)
  river.name = 'Henesys Stream'
  river.renderOrder = 1
  river.userData.noShadow = true
  root.add(river)

  // 岸石成簇點綴在水線兩側。整條溪流共用同一批次。
  const cobble = new DodecahedronGeometry(.5)
  geos.push(cobble)
  const pebbles = new InstancedMesh(cobble, mat({ kind: 'stone-carved', roughness: .94 }), Math.ceil(RIVER_SAMPLES.length * 1.2))
  pebbles.count = 0
  const stonePart = new Object3D()
  const tint = new Color()
  for (let i = 2; i < RIVER_SAMPLES.length - 2; i += 4) {
    const s = RIVER_SAMPLES[i]
    const side = Math.sin(i * 2.37) > 0 ? 1 : -1
    for (let j = 0; j < 4; j++) {
      const d = side * (s.hw + .21 * Math.sin(i * 7 + j * 2.7))
      const x = s.x + s.nx*d + s.nz*j*.19, z = s.z + s.nz*d - s.nx*j*.19
      if (Math.abs(x) > 42 || queryBridge(x,z)) continue
      const y = sampleHenesysGroundY(x,z)
      if (y > HENESYS_RIVER_Y+.35) continue
      const size = .25 + .13*Math.sin(i * 6.3 + j * 8.1)
      stonePart.position.set(x,y,z)
      stonePart.scale.set(size*1.3,size*.83,size)
      stonePart.rotation.set(.25*j,i*1.76,.15*j)
      stonePart.updateMatrix()
      pebbles.setMatrixAt(pebbles.count, stonePart.matrix)
      pebbles.setColorAt(pebbles.count++, tint.setHex([0x927e62,0x867e6e,0xa8a085,0x68736a][j]))
    }
  }
  pebbles.receiveShadow = true
  root.add(pebbles)
  const sPos: number[] = []
  const sN: number[] = []
  const sUv: number[] = []
  const sIdx: number[] = []
  // 同一橫截面由前後兩段共用。橋面直接接入村道，公園內交給噴泉環道鋪面。
  let previous: { lx: number; lz: number; rx: number; rz: number; y: number; bottom: number } | undefined
  function section(x: number, y: number, z: number, dx: number, dz: number, halfWidth: number, bottom = y - .28) {
    const scale = halfWidth / Math.hypot(dx, dz)
    const a = previous
    const b = { lx: x - dz * scale, lz: z + dx * scale, rx: x + dz * scale, rz: z - dx * scale, y, bottom }
    previous = b
    if (!a) return
    pushQuad(sPos, sN, sUv, sIdx, a.lx, a.y, a.lz, b.lx, b.y, b.lz, b.rx, b.y, b.rz, a.rx, a.y, a.rz)
    pushQuad(sPos, sN, sUv, sIdx, a.rx, a.bottom, a.rz, b.rx, b.bottom, b.rz, b.lx, b.bottom, b.lz, a.lx, a.bottom, a.lz)
    pushQuad(sPos, sN, sUv, sIdx, a.lx, a.bottom, a.lz, b.lx, b.bottom, b.lz, b.lx, b.y, b.lz, a.lx, a.y, a.lz)
    pushQuad(sPos, sN, sUv, sIdx, a.rx, a.y, a.rz, b.rx, b.y, b.rz, b.rx, b.bottom, b.rz, a.rx, a.bottom, a.rz)
  }
  function path(start: number, end: number) {
    const from = henesysLoop.progressOf(start), to = henesysLoop.progressOf(end)
    const count = Math.ceil((to - from) * 220)
    for (let i = 0; i <= count; i++) {
      const u = lerp(from, to, i / count)
      const [x,,z] = henesysLoop.pose(u)
      const [ax,,az] = henesysLoop.pose(Math.max(0, u - .006))
      const [bx,,bz] = henesysLoop.pose(Math.min(1, u + .006))
      const underPorch = z < 2.5 ? 1 - smoothstep(1.9, 2.32, Math.abs(x)) : 0
      const top = sampleHenesysGroundY(x,z) + PATH_LIFT - underPorch * .07
      section(x, top, z, bx - ax, bz - az, PATH_HALF_WIDTH, top - 0.05)
    }
  }
  function bridgeDeck(b: HenesysBridgeSpec) {
    for (let i = 0; i <= 44; i++) {
      const u = i / 22 - 1
      // 拱腹與路面共用橫截面，拱腳埋入河床，保留中心流水通道。
      // 拱線平滑收至橋台（舊版 u=±1 底面跳回路面下 .28、下一段直墜河床，
      // 橋端形成陡峭楔形接縫）；橋端底面落河床，與村道橫截面間即橋台面。
      const top = bridgeDeckY(b,u) + DECK_OFFSET
      const spring = HENESYS_RIVER_BED_Y - .08
      const arch = Math.sqrt(Math.max(0, 1 - (u / .96) ** 2)) ** .75
      const bottom = lerp(spring,top - b.deckThick,arch)
      section(b.cx + b.dx*u*b.halfSpan, top, b.cz + b.dz*u*b.halfSpan, b.dx,b.dz,b.halfW,bottom)
    }
  }
  const park = HENESYS_BUILDINGS.park
  const front = park.yaw, back = front + park.sideExitLocalYaw
  path(0, 9)
  section(park.x + Math.sin(front)*5.5, park.y + .032, park.z + Math.cos(front)*5.5, -Math.sin(front), -Math.cos(front), PARK_HALF_WIDTH)
  previous = undefined
  section(park.x + Math.sin(back)*5.4, park.y + .032, park.z + Math.cos(back)*5.4, Math.sin(back), Math.cos(back), 1.1)
  bridgeDeck(HENESYS_BRIDGES.west)
  path(24, 42)
  bridgeDeck(HENESYS_BRIDGES.east)
  path(49, HENESYS_POSES.length - 1)
  previous = undefined
  const stoneGeo = new BufferGeometry()
  stoneGeo.setAttribute('position', new Float32BufferAttribute(sPos, 3))
  stoneGeo.setAttribute('normal', new Float32BufferAttribute(sN, 3))
  stoneGeo.setAttribute('uv', new Float32BufferAttribute(sUv, 2))
  stoneGeo.setIndex(sIdx)
  geos.push(stoneGeo)
  const stone = new Mesh(stoneGeo, flag)
  stone.castShadow = true
  stone.receiveShadow = true
  // 整條石帶是單一網格；關閉視錐剔除避免包圍球在門口近距離／轉頭時整段忽隱忽現（成本僅 2 個網格）。
  stone.frustumCulled = false
  root.add(stone)

  const stepPos: number[] = []
  const stepN: number[] = []
  const stepUv: number[] = []
  const stepIdx: number[] = []
  const addBox = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    const y0 = Math.min(y, sampleHenesysGroundY(x, z) - .14)
    const y1 = y + h
    for (const sign of [-1, 1]) {
      const a = sign * w, b = sign * d
      pushQuad(stepPos, stepN, stepUv, stepIdx, x-a,y0,z+b, x+a,y0,z+b, x+a,y1,z+b, x-a,y1,z+b)
      pushQuad(stepPos, stepN, stepUv, stepIdx, x+a,y0,z+b, x+a,y0,z-b, x+a,y1,z-b, x+a,y1,z+b)
    }
    pushQuad(stepPos, stepN, stepUv, stepIdx, x - w, y1, z + d, x + w, y1, z + d, x + w, y1, z - d, x - w, y1, z - d)
    pushQuad(stepPos, stepN, stepUv, stepIdx, x - w, y0, z - d, x + w, y0, z - d, x + w, y0, z + d, x - w, y0, z + d)
  }
  const timber = HENESYS_BUILDINGS.halfTimber
  const fx = Math.sin(timber.yaw)
  const fz = Math.cos(timber.yaw)
  for (let i = 0; i < 7; i++) {
    const dist = 3.15 - i * 0.38
    addBox(timber.x + fx * dist, -0.24 + i * 0.17, timber.z + fz * dist, 0.7, 0.16, 0.22)
  }
  for (const connector of [ropeBridge, shortBridge]) {
    for (let i = 0; i <= 4; i++) {
      const [x, eye, z] = connector.pose(i / 4)
      addBox(x, eye - HENESYS_EYE_HEIGHT - 0.08, z, 0.7, 0.12, 0.28)
    }
  }
  const stepGeo = new BufferGeometry()
  stepGeo.setAttribute('position', new Float32BufferAttribute(stepPos, 3))
  stepGeo.setAttribute('normal', new Float32BufferAttribute(stepN, 3))
  stepGeo.setAttribute('uv', new Float32BufferAttribute(stepUv, 2))
  stepGeo.setIndex(stepIdx)
  geos.push(stepGeo)
  const steps = new Mesh(stepGeo, bridgeMat)
  steps.castShadow = true
  steps.receiveShadow = true
  root.add(steps)


  return {
    update(t: number) { water.uniforms.time.value = t },
    setNight(dark: boolean) { water.uniforms.night.value = Number(dark) },
    dispose() {
      root.removeFromParent()
      pebbles.dispose()
      water.dispose()
      for (const geo of geos) geo.dispose()
      for (const item of mats) if (!pbrMats.has(item)) item.dispose()
    },
  }
}
