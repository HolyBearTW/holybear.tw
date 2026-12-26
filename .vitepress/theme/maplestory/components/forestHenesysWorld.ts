import {
  BufferGeometry, ClampToEdgeWrapping, Color, DataTexture, DoubleSide, Float32BufferAttribute, Group,
  IcosahedronGeometry, InstancedMesh, LinearFilter, Mesh, MeshStandardMaterial, NoColorSpace, Object3D,
  RedFormat, ShaderMaterial, UniformsLib, UniformsUtils, UnsignedByteType, Vector2, Vector3, Vector4,
  type Texture,
} from 'three'
import { route, LEFT_FORK, leftHouseWalk, type Pose } from './forestVillage'
import { HENESYS_TOWN_SHOP_SPECS } from './forestHenesysTownShops'
import { BOWMAN_SCHOOL_SPEC } from './forestBowmanSchool'

type PbrLike = {
  create(opts: Record<string, unknown>): MeshStandardMaterial
  setTerrainHeightMap?: (tex: Texture, bounds: [number, number, number, number], minY: number, maxY: number) => void
}

export const HENESYS_ENTRY_Z = 1.28
export const HENESYS_EYE_HEIGHT = 1.40
export const HENESYS_RIVER_Y = -2.65
export const HENESYS_RIVER_BED_Y = -3.35

export type HenesysStop = {
  key: string
  zh: string
  en: string
  progress: number
  from: number
  to: number
  lookYaw?: number
  lookPitch?: number
}
export type ParkBranchSide = -1 | 1
export type ParkBranchSample = {
  x: number
  y: number
  z: number
  tx: number
  tz: number
  poseYaw: number
  angle: number
  progress: number
  dist: number
  length: number
}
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

const [potionShop, hairSalon, beautyShop, freeMarket] = HENESYS_TOWN_SHOP_SPECS
export const HENESYS_BUILDINGS = {
  potionShop, hairSalon, beautyShop, freeMarket,
  bowmanSchool: BOWMAN_SCHOOL_SPEC,
  cabin: { key: 'cabin', x: 0, y: -1.73, z: 5.55, yaw: 0, footprintR: 4.8, wallR: 3.95, blendR: 2.2, innerRecessR: 3.55, innerRecessDepth: 0.06 },
  clock: { key: 'clock', x: -11.6, y: -1.2, z: 6, yaw: 1.682825, footprintR: 2, wallR: 1.55, blendR: 1.8 },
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
  return clamp(base - pinchW - pinchM - pinchH - pinchE, 1.62, 2.26) * (1 - 0.68 * smoothstep(42.5, 44, Math.abs(x)))
}

type RiverSample = { x: number; z: number; tx: number; tz: number; nx: number; nz: number; hw: number; arcS: number }
const RIVER_SAMPLES: RiverSample[] = []
{
  let accS = 0
  for (let x = -44; x <= 44; x += 0.25) {
    const [z, dz] = riverCenterAndSlope(x)
    const len = Math.hypot(1, dz)
    if (RIVER_SAMPLES.length > 0) {
      const prev = RIVER_SAMPLES[RIVER_SAMPLES.length - 1]
      accS += Math.hypot(x - prev.x, z - prev.z)
    }
    RIVER_SAMPLES.push({ x, z, tx: 1 / len, tz: dz / len, nx: -dz / len, nz: 1 / len, hw: riverHalfWidth(x), arcS: accS })
  }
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
  const along = (x - best.x) * best.tx + (z - best.z) * best.tz
  const absDist = Math.abs(signed)
  return {
    signed, absDist, halfWidth: best.hw, inWater: absDist < best.hw, bankDist: absDist - best.hw,
    waterY: HENESYS_RIVER_Y, bedY: HENESYS_RIVER_BED_Y,
    arcS: best.arcS + along, tx: best.tx, tz: best.tz,
  }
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
export const DECK_OFFSET = 0.04
const PATH_HALF_WIDTH = 0.675
const PARK_HALF_WIDTH = 1.2
const PATH_LIFT = 0.02

export function queryBridge(x: number, z: number) {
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
export const parkRadius = 2.68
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
export const PARK_ENTRY_U = henesysLoop.progressOf(11)
export const PARK_EXIT_U = henesysLoop.progressOf(17)

type ParkBranchPoint = { s: number; x: number; y: number; z: number; tx: number; tz: number; angle: number }
type ParkBranchTable = { pts: ParkBranchPoint[]; length: number }

function buildParkBranch(side: ParkBranchSide): ParkBranchTable {
  const ringCx = park.x - 0.2 * Math.sin(park.yaw)
  const ringCz = park.z - 0.2 * Math.cos(park.yaw)
  const eyeY = park.y + HENESYS_EYE_HEIGHT
  const delta = 0.27
  const handle = 0.55228
  const thetaIn = parkFront + side * delta
  const thetaOut = side === 1 ? parkBack - delta : (parkBack - Math.PI * 2) + delta

  const entryX = HENESYS_POSES[11][0], entryZ = HENESYS_POSES[11][2]
  const exitX = HENESYS_POSES[17][0], exitZ = HENESYS_POSES[17][2]
  const arcInX = ringCx + parkRadius * Math.sin(thetaIn)
  const arcInZ = ringCz + parkRadius * Math.cos(thetaIn)
  const arcOutX = ringCx + parkRadius * Math.sin(thetaOut)
  const arcOutZ = ringCz + parkRadius * Math.cos(thetaOut)

  const inDirX = -Math.sin(parkFront), inDirZ = -Math.cos(parkFront)
  const arcInDirX = side * Math.cos(thetaIn), arcInDirZ = -side * Math.sin(thetaIn)
  const arcOutDirX = side * Math.cos(thetaOut), arcOutDirZ = -side * Math.sin(thetaOut)
  const outDirX = Math.sin(parkBack), outDirZ = Math.cos(parkBack)

  // 解兩條切線交點 P0 + s1 * d0 = P3 - s2 * d1，再以 handle = 0.55228 放置 3 次 Bézier 控制點。
  const solveBezier = (
    p0x: number, p0z: number, d0x: number, d0z: number,
    p3x: number, p3z: number, d1x: number, d1z: number,
  ) => {
    const dx = p3x - p0x, dz = p3z - p0z
    const det = d0x * d1z - d0z * d1x
    const s1 = Math.max(0.25, (dx * d1z - dz * d1x) / det)
    const s2 = Math.max(0.25, (d0x * dz - d0z * dx) / det)
    return {
      p0x, p0z,
      p1x: p0x + d0x * s1 * handle, p1z: p0z + d0z * s1 * handle,
      p2x: p3x - d1x * s2 * handle, p2z: p3z - d1z * s2 * handle,
      p3x, p3z,
    }
  }
  const evalBezier = (b: ReturnType<typeof solveBezier>, t: number) => {
    const mt = 1 - t
    const mt2 = mt * mt, t2 = t * t
    const x = mt2 * mt * b.p0x + 3 * mt2 * t * b.p1x + 3 * mt * t2 * b.p2x + t2 * t * b.p3x
    const z = mt2 * mt * b.p0z + 3 * mt2 * t * b.p1z + 3 * mt * t2 * b.p2z + t2 * t * b.p3z
    const dtx = 3 * mt2 * (b.p1x - b.p0x) + 6 * mt * t * (b.p2x - b.p1x) + 3 * t2 * (b.p3x - b.p2x)
    const dtz = 3 * mt2 * (b.p1z - b.p0z) + 6 * mt * t * (b.p2z - b.p1z) + 3 * t2 * (b.p3z - b.p2z)
    const len = Math.hypot(dtx, dtz) || 1
    return { x, z, tx: dtx / len, tz: dtz / len }
  }

  const frontBez = solveBezier(entryX, entryZ, inDirX, inDirZ, arcInX, arcInZ, arcInDirX, arcInDirZ)
  const backBez = solveBezier(arcOutX, arcOutZ, arcOutDirX, arcOutDirZ, exitX, exitZ, outDirX, outDirZ)

  const pts: ParkBranchPoint[] = []
  const push = (x: number, z: number, tx: number, tz: number) => {
    const prev = pts[pts.length - 1]
    const s = prev ? prev.s + Math.hypot(x - prev.x, z - prev.z) : 0
    pts.push({ s, x, y: eyeY, z, tx, tz, angle: Math.atan2(x - ringCx, z - ringCz) })
  }

  const N_ENTRY = 40
  const N_ARC = 80
  const N_EXIT = 40
  for (let i = 0; i <= N_ENTRY; i++) {
    const p = evalBezier(frontBez, i / N_ENTRY)
    push(p.x, p.z, p.tx, p.tz)
  }
  for (let i = 1; i <= N_ARC; i++) {
    const theta = lerp(thetaIn, thetaOut, i / N_ARC)
    push(
      ringCx + parkRadius * Math.sin(theta),
      ringCz + parkRadius * Math.cos(theta),
      side * Math.cos(theta),
      -side * Math.sin(theta),
    )
  }
  for (let i = 1; i <= N_EXIT; i++) {
    const p = evalBezier(backBez, i / N_EXIT)
    push(p.x, p.z, p.tx, p.tz)
  }
  return { pts, length: pts[pts.length - 1].s }
}

const PARK_BRANCHES: Record<ParkBranchSide, ParkBranchTable> = {
  [-1]: buildParkBranch(-1),
  [1]: buildParkBranch(1),
}

export function parkBranchLength(side: ParkBranchSide): number {
  return PARK_BRANCHES[side].length
}

export function sampleParkBranch(side: ParkBranchSide, dist: number): ParkBranchSample {
  const { pts, length } = PARK_BRANCHES[side]
  const d = clamp(dist, 0, length)
  let lo = 0, hi = pts.length - 1
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1
    if (pts[mid].s <= d) lo = mid
    else hi = mid
  }
  const a = pts[lo], b = pts[hi]
  const span = b.s - a.s
  const t = span > 1e-8 ? clamp((d - a.s) / span, 0, 1) : 0
  const x = lerp(a.x, b.x, t)
  const y = lerp(a.y, b.y, t)
  const z = lerp(a.z, b.z, t)
  let tx = lerp(a.tx, b.tx, t)
  let tz = lerp(a.tz, b.tz, t)
  const tLen = Math.hypot(tx, tz) || 1
  tx /= tLen
  tz /= tLen
  const ringCx = park.x - 0.2 * Math.sin(park.yaw)
  const ringCz = park.z - 0.2 * Math.cos(park.yaw)
  return {
    x, y, z, tx, tz,
    poseYaw: Math.atan2(tx, -tz),
    angle: Math.atan2(x - ringCx, z - ringCz),
    progress: lerp(PARK_ENTRY_U, PARK_EXIT_U, length > 0 ? d / length : 0),
    dist: d,
    length,
  }
}

type StopDef = readonly [number, string, string, string, number?, number?]
const shopPose = HENESYS_POSES[53]
const shop = HENESYS_BUILDINGS.weaponShop
// 相機 yaw = -(poseYaw + lookYaw)，其前向量為 (-sin(yaw), -cos(yaw))。
const shopLookYaw = Math.atan2(shop.x - shopPose[0], shopPose[2] - shop.z) - shopPose[3]
const STOP_DEFS: readonly StopDef[] = [
  [0, 'porchLeft', '門廊左', 'Left Porch'],
  [7, 'clock', '菇菇鐘', 'Mushroom Clock', 0.791675, -0.3],
  [14, 'cupid', '邱比特公園', 'Cupid Park'],
  [25, 'yellow', '灰磚黃菇屋', 'Yellow Brick Mushroom House'],
  [34, 'windmill', '黃菇風車', 'Yellow Mushroom Windmill'],
  [37, 'orange', '村長的家', "Chief Stan's House"],
  [40, 'halfTimber', '半木尖頂屋', 'Half-Timbered House'],
  [43, 'blue', '天藍蘑菇屋', 'Sky Blue Mushroom House'],
  [53, 'shop', '武器商店', 'Weapon & Armor Shop', shopLookYaw],
  [HENESYS_POSES.length - 1, 'porchRight', '門廊右', 'Right Porch'],
]
const PARK_STOP_BOUNDARY = henesysLoop.progressOf(9)
export const HENESYS_STOPS: HenesysStop[] = STOP_DEFS.map(([index, key, zh, en, lookYaw, lookPitch], i) => {
  const progress = henesysLoop.progressOf(index)
  let from = i === 0 ? 0 : (henesysLoop.progressOf(STOP_DEFS[i - 1][0]) + progress) / 2
  let to = i === STOP_DEFS.length - 1 ? 1 : (progress + henesysLoop.progressOf(STOP_DEFS[i + 1][0])) / 2
  if (key === 'clock') to = PARK_STOP_BOUNDARY
  if (key === 'cupid') from = PARK_STOP_BOUNDARY
  return {
    key, zh, en, progress, from, to,
    ...(lookYaw !== undefined ? { lookYaw } : {}),
    ...(lookPitch !== undefined ? { lookPitch } : {}),
  }
})
// 環線外的商店與培訓中心可直接傳送，站點與門前錨點共用同一順序。
const OFF_LOOP_STOPS = [...HENESYS_TOWN_SHOP_SPECS, { ...BOWMAN_SCHOOL_SPEC, en: 'Bowman School' }]
for (const { key, zh, en } of OFF_LOOP_STOPS) {
  HENESYS_STOPS.push({ key, zh, en, progress: 1, from: 1, to: 1 })
}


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
  let schoolWeight = 0
  for (const b of BUILDING_LIST) {
    const d = Math.hypot(x - b.x, z - b.z)
    if (d >= b.footprintR + b.blendR) continue
    // 校門前與天藍蘑菇屋的緩坡重疊。沿既有草坡漸升，避免兩塊地基切換時出現高差。
    if (b === BOWMAN_SCHOOL_SPEC) {
      schoolWeight = 1 - smoothstep(b.footprintR, b.footprintR + b.blendR, d)
      continue
    }
    const inner = b.footprintR + 0.55
    const w = 1 - smoothstep(inner, inner + b.blendR, d)
    let ty = b.y
    if (b.innerRecessR && d < b.innerRecessR + 0.45) ty -= b.innerRecessDepth! * (1 - smoothstep(b.innerRecessR, b.innerRecessR + 0.45, d))
    if (w > weight) { weight = w; target = ty }
  }
  if (weight > 0) y = lerp(y, target, weight)
  if (schoolWeight > 0) y = lerp(y, BOWMAN_SCHOOL_SPEC.y, schoolWeight)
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
  const edge = Math.max(Math.abs(x), z - 5)
  y -= 0.18 * smoothstep(42.6, 43.5, edge)
  return lerp(y, -12, smoothstep(43.5, 44, edge))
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
  { zone: 'riverPocket', x: 15.85, y: -1.16, z: 7.99, scale: 0.86 },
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
  { zone: 'southRidge', x: -6.75, y: 1.16, z: 35.53, scale: 1.32 },
  { zone: 'southRidge', x: -8.45, y: 1.85, z: 40.46, scale: 1.28 },
  { zone: 'southRidge', x: -18.1, y: 1.22, z: 36.5, scale: 1.09 },
  { zone: 'southRidge', x: 13.46, y: 0.45, z: 31.68, scale: 1.18 },
  { zone: 'southRidge', x: 12.33, y: 3.28, z: 41.71, scale: 0.99 },
  { zone: 'southRidge', x: 25.93, y: 2.59, z: 41.61, scale: 1.03 },
  { zone: 'southRidge', x: -18.09, y: 1.93, z: 41.89, scale: 1.06 },
  { zone: 'westGrove', x: -29.59, y: 1.5, z: 33.18, scale: 1.12 },
  { zone: 'westGrove', x: -33.75, y: -0.5, z: 12.19, scale: 1 },
  { zone: 'westGrove', x: -32.55, y: -0.86, z: 8.11, scale: 0.97 },
  { zone: 'westGrove', x: -31.23, y: 0.48, z: 21.83, scale: 1.23 },
  { zone: 'westGrove', x: -26.43, y: 0.74, z: 29.29, scale: 1.01 },
  { zone: 'westGrove', x: -26.11, y: 1.82, z: 36.97, scale: 1.13 },
  { zone: 'westGrove', x: -32.57, y: 2.39, z: 36.58, scale: 1.03 },
  { zone: 'westGrove', x: -34.76, y: 1.29, z: 29.01, scale: 0.98 },
  { zone: 'westGrove', x: -34.74, y: -0.46, z: 9.31, scale: 1.05 },
  { zone: 'westGrove', x: -30.6, y: 0.93, z: 27.91, scale: 0.94 },
  { zone: 'eastGrove', x: 33.56, y: 0.47, z: 19.09, scale: 1.06 },
  { zone: 'eastGrove', x: 28.13, y: 1.67, z: 35.74, scale: 1.24 },
  { zone: 'eastGrove', x: 36.21, y: 1.27, z: 24.08, scale: 0.95 },
  { zone: 'eastGrove', x: 37.83, y: 1.83, z: 30.33, scale: 0.98 },
  { zone: 'eastGrove', x: 35.99, y: 2.19, z: 34.67, scale: 1.18 },
  { zone: 'eastGrove', x: 32.33, y: 2.29, z: 37.96, scale: 1.02 },
  { zone: 'eastGrove', x: 32.23, y: 1.58, z: 31.82, scale: 1.11 },
  { zone: 'eastGrove', x: 39.2, y: 0.85, z: 19.89, scale: 0.99 },
  { zone: 'eastGrove', x: 23.68, y: 1.7, z: 37.2, scale: 0.98 },
  { zone: 'eastGrove', x: 17.52, y: 0.04, z: 27.09, scale: 1.11 },
  { zone: 'eastGrove', x: 27.09, y: -0.16, z: 17.29, scale: 1.03 },
]

export const HENESYS_LAYOUT = {
  buildings: HENESYS_BUILDINGS,
  bridges: HENESYS_BRIDGES,
  rainbow: { x: -1.1, y: -0.6, z: 35.5, innerR: 13.8, outerR: 17.6, yaw: 0 },
  southView: { position: [-0.4, 12.6, -4.6] as const, target: [-0.4, 1.8, 22] as const, fov: 62 },
  trees: HENESYS_TREES,
}

// ============================================================================
// 開放世界連續行走高度、滑牆碰撞、河水溺斃偵測與 2D 站點查詢
// ============================================================================

const HENESYS_BRIDGE_LIST: readonly HenesysBridgeSpec[] = [HENESYS_BRIDGES.west, HENESYS_BRIDGES.east]
const PARK_COS = Math.cos(park.yaw)
const PARK_SIN = Math.sin(park.yaw)
const PARK_SIDE_SIN = Math.sin(park.sideExitLocalYaw)
const PARK_SIDE_COS = Math.cos(park.sideExitLocalYaw)
const HALF_TIMBER_FX = Math.sin(HENESYS_BUILDINGS.halfTimber.yaw)
const HALF_TIMBER_FZ = Math.cos(HENESYS_BUILDINGS.halfTimber.yaw)

const PARK_FENCE_R = 5.35
const PARK_FENCE_ARCS: readonly (readonly [number, number])[] = [
  [-2.7681, -1.0716],
  [0.7226, 1.3718],
  [1.7698, 2.4190],
]
const PARK_FENCE_ENDPOINTS: readonly (readonly [number, number])[] = PARK_FENCE_ARCS.flatMap(([a0, a1]) => [
  [Math.sin(a0) * PARK_FENCE_R, Math.cos(a0) * PARK_FENCE_R] as const,
  [Math.sin(a1) * PARK_FENCE_R, Math.cos(a1) * PARK_FENCE_R] as const,
])
const PARK_BENCHES: readonly {
  readonly cx: number
  readonly cz: number
  readonly tx: number
  readonly tz: number
  readonly rx: number
  readonly rz: number
}[] = [1.04, 1.98, 2.4697, -1.04].map((ang) => ({
  cx: Math.sin(ang) * 3.75,
  cz: -0.2 + Math.cos(ang) * 3.75,
  tx: Math.cos(ang),
  tz: -Math.sin(ang),
  rx: Math.sin(ang),
  rz: Math.cos(ang),
}))
const PARK_FLOWER_BEDS: readonly {
  readonly cx: number
  readonly cz: number
  readonly cos: number
  readonly sin: number
}[] = [
  { cx: 2.45, cz: 3.22, cos: Math.cos(-0.52), sin: Math.sin(-0.52) },
  { cx: -2.45, cz: 3.22, cos: Math.cos(0.52), sin: Math.sin(0.52) },
]
const PARK_TREES: readonly (readonly [number, number, number])[] = [
  [3.92, 2.86, 0.96],
  [4.52, -1.78, 1.08],
  [2.05, -4.35, 1.02],
  [-2.52, -4.16, 1.10],
  [-4.08, 2.62, 0.94],
]

const CLOCK_COS = Math.cos(HENESYS_BUILDINGS.clock.yaw)
const CLOCK_SIN = Math.sin(HENESYS_BUILDINGS.clock.yaw)

const localToWorld2D = (b: { x: number; z: number; yaw: number }, lx: number, lz: number): readonly [number, number] => {
  const c = Math.cos(b.yaw)
  const s = Math.sin(b.yaw)
  return [b.x + lx * c + lz * s, b.z - lx * s + lz * c]
}

// 正門偏屋心 0.38m。平台伸入石檻下，覆蓋開門時室內地板判定的 0.85m 半徑。
const timber = HENESYS_BUILDINGS.halfTimber
const doorOffsetX = -0.38
const [stairX, stairZ] = localToWorld2D(timber, doorOffsetX, 0)
const stairHalfW = 0.56
const stairBack = 0.87
const landingEnd = 1.67
const treadDepth = 0.19
const stairCount = 8
const stairFoot = landingEnd + (stairCount - 1) * treadDepth
const landingY = timber.y + 0.224
// 村道有橫坡，兩端分別等分高差，讓最後一級左右都能順接石板。
const [roadLeft, roadRight] = [-stairHalfW, stairHalfW].map(side =>
  sampleHenesysGroundY(...localToWorld2D(timber, doorOffsetX + side, stairFoot)) + PATH_LIFT)
const timberStairs = Array.from({ length: stairCount }, (_, i) => ({
  back: i === 0 ? stairBack : landingEnd + (i - 1) * treadDepth,
  front: landingEnd + i * treadDepth,
  left: lerp(landingY, roadLeft, i / stairCount),
  right: lerp(landingY, roadRight, i / stairCount),
}))

function timberStairY(along: number, across: number) {
  const step = timberStairs.find(s => along < s.front)!
  return lerp(step.left, step.right, (across + stairHalfW) / (2 * stairHalfW))
}

const WEAPON_SHOP_OBSTACLES: readonly (readonly [number, number, number])[] = (
  [
    [1.78, 0.34, 0.72],
    [2.18, 1.40, 0.52],
    [0.98, 1.72, 0.32],
    [-2.46, 0.85, 0.22],
    [-1.58, 1.12, 0.22],
    [2.04, -0.58, 0.24],
  ] as const
).map(([lx, lz, r]) => {
  const [wx, wz] = localToWorld2D(HENESYS_BUILDINGS.weaponShop, lx, lz)
  return [wx, wz, r] as const
})

const ORANGE_MAILBOX_WORLD = localToWorld2D(HENESYS_BUILDINGS.orange, 1.02, 1.82)

const WINDMILL_COS = Math.cos(HENESYS_BUILDINGS.windmill.yaw)
const WINDMILL_SIN = Math.sin(HENESYS_BUILDINGS.windmill.yaw)
const WINDMILL_FENCE_CX = -0.14
const WINDMILL_FENCE_CZ = 0.24
const WINDMILL_FENCE_RX = 2.32
const WINDMILL_FENCE_RZ = 2.22
const WINDMILL_FENCE_MAX_A = Math.PI * 0.82
const WINDMILL_FENCE_ENDPOINTS: readonly (readonly [number, number])[] = [
  -WINDMILL_FENCE_MAX_A,
  -0.82,
  -0.20,
  WINDMILL_FENCE_MAX_A,
].map((a) => [
  WINDMILL_FENCE_CX + Math.sin(a) * WINDMILL_FENCE_RX,
  WINDMILL_FENCE_CZ + Math.cos(a) * WINDMILL_FENCE_RZ,
] as const)

// 石板網格和可走北界共用橫截面，斜向路段的半寬也會改變邊線的 x 座標。
function roadSections(start: number, end: number) {
  const from = henesysLoop.progressOf(start), to = henesysLoop.progressOf(end)
  const count = Math.ceil((to - from) * 220)
  return Array.from({ length: count + 1 }, (_, i) => {
    const u = lerp(from, to, i / count)
    const [x, , z] = henesysLoop.pose(u)
    const [ax, , az] = henesysLoop.pose(Math.max(0, u - 0.006))
    const [bx, , bz] = henesysLoop.pose(Math.min(1, u + 0.006))
    return { x, z, dx: bx - ax, dz: bz - az }
  })
}
const westWing = roadSections(0, 9)
const eastWing = roadSections(49, HENESYS_POSES.length - 1)
const WING_NORTH_PTS = [...eastWing, ...westWing].reverse().map(({ x, z, dx, dz }) => {
  const scale = PATH_HALF_WIDTH / Math.hypot(dx, dz)
  return [x - dz * scale, z + dx * scale] as const
})

function sampleWingNorthZ(x: number): number {
  const first = WING_NORTH_PTS[0]
  if (x <= first[0]) return first[1]
  const last = WING_NORTH_PTS[WING_NORTH_PTS.length - 1]
  if (x >= last[0]) return last[1]
  for (let i = 0; i < WING_NORTH_PTS.length - 1; i++) {
    const a = WING_NORTH_PTS[i]
    const b = WING_NORTH_PTS[i + 1]
    if (x <= b[0]) {
      const span = b[0] - a[0]
      const t = span > 1e-8 ? (x - a[0]) / span : 0
      return lerp(a[1], b[1], t)
    }
  }
  return last[1]
}

// 2D 地標／建築中心錨點，嚴格對齊 HENESYS_STOPS 順序
const STOP_ANCHORS_2D: readonly (readonly [number, number])[] = [
  [HENESYS_POSES[0][0], HENESYS_POSES[0][2]],
  [HENESYS_BUILDINGS.clock.x, HENESYS_BUILDINGS.clock.z],
  [HENESYS_BUILDINGS.park.x, HENESYS_BUILDINGS.park.z],
  [HENESYS_BUILDINGS.yellow.x, HENESYS_BUILDINGS.yellow.z],
  [HENESYS_BUILDINGS.windmill.x, HENESYS_BUILDINGS.windmill.z],
  [HENESYS_BUILDINGS.orange.x, HENESYS_BUILDINGS.orange.z],
  [HENESYS_BUILDINGS.halfTimber.x, HENESYS_BUILDINGS.halfTimber.z],
  [HENESYS_BUILDINGS.blue.x, HENESYS_BUILDINGS.blue.z],
  [HENESYS_BUILDINGS.weaponShop.x, HENESYS_BUILDINGS.weaponShop.z],
  [HENESYS_POSES[HENESYS_POSES.length - 1][0], HENESYS_POSES[HENESYS_POSES.length - 1][2]],
  ...OFF_LOOP_STOPS.map(b => [b.x + Math.sin(b.yaw) * b.wallR, b.z + Math.cos(b.yaw) * b.wallR] as const),
]

export function sampleHenesysWalkY(x: number, z: number): number {
  // 1. 兩座石橋橋面優先，與橋頭 bridgeLandingY + PATH_LIFT 精準 0.000m 誤差銜接
  for (const b of HENESYS_BRIDGE_LIST) {
    const rx = x - b.cx
    const rz = z - b.cz
    const along = rx * b.dx + rz * b.dz
    const across = Math.abs(rx * b.dz - rz * b.dx)
    if (Math.abs(along) <= b.halfSpan && across <= b.halfW + 0.05) {
      return bridgeDeckY(b, clamp(along / b.halfSpan, -1, 1)) + DECK_OFFSET
    }
  }

  return sampleHenesysGroundWalkY(x, z)
}

export function sampleHenesysGroundWalkY(x: number, z: number): number {
  // 2. 草地基底＋石板路平滑抬升（橋頭引道區與 bridgeLandingY 權重同步，保證 u = ±1 處 C⁰ 嚴格連續）
  let y = sampleHenesysGroundY(x, z)
  const pd = samplePathDist(x, z)
  let roadW = pd.onBridge ? 0 : 1 - smoothstep(PATH_HALF_WIDTH, PATH_HALF_WIDTH + 0.28, pd.dist)
  let bridgeApproachW = 0
  for (const b of HENESYS_BRIDGE_LIST) {
    const rx = x - b.cx
    const rz = z - b.cz
    const along = rx * b.dx + rz * b.dz
    const across = Math.abs(rx * b.dz - rz * b.dx)
    const endDist = Math.abs(along) - b.halfSpan
    if (endDist > 0 && endDist < 0.85 && across < b.halfW + 0.35) {
      const approachW = (1 - smoothstep(b.halfW, b.halfW + 0.35, across)) * (1 - smoothstep(0, 0.85, endDist))
      if (approachW > bridgeApproachW) bridgeApproachW = approachW
    }
  }
  if (bridgeApproachW > roadW) roadW = bridgeApproachW
  y += PATH_LIFT * roadW

  // 3. 邱比特公園地坪與環形石板／前後門鋪面平滑疊加（橋頭引道區優先維持橋面銜接）
  const parkDx = x - park.x
  const parkDz = z - park.z
  const parkDist = Math.hypot(parkDx, parkDz)
  if (parkDist < park.footprintR + 0.55) {
    const lx = parkDx * PARK_COS - parkDz * PARK_SIN
    const lz = parkDx * PARK_SIN + parkDz * PARK_COS
    const ringR = Math.hypot(lx, lz + 0.2)
    const ringW = smoothstep(1.90, 2.08, ringR) * (1 - smoothstep(3.22, 3.42, ringR))
    const frontW = smoothstep(2.15, 2.45, lz) * (1 - smoothstep(5.45, 5.75, lz)) * (1 - smoothstep(1.15, 1.38, Math.abs(lx)))
    const sAlong = lx * PARK_SIDE_SIN + lz * PARK_SIDE_COS
    const sAcross = Math.abs(lx * PARK_SIDE_COS - lz * PARK_SIDE_SIN)
    const backW = smoothstep(2.15, 2.45, sAlong) * (1 - smoothstep(5.35, 5.65, sAlong)) * (1 - smoothstep(1.05, 1.28, sAcross))
    const parkPaveW = Math.max(ringW, frontW, backW)
    const parkZoneW = (1 - smoothstep(park.footprintR - 0.15, park.footprintR + 0.55, parkDist)) * (1 - bridgeApproachW)
    y = lerp(y, park.y + 0.028 * parkPaveW, parkZoneW)
  }

  // 4. 半木屋入口依實際踏面取高，石檻前緣在局部 z = 0.95。
  const hdx = x - stairX
  const hdz = z - stairZ
  const hAlong = hdx * HALF_TIMBER_FX + hdz * HALF_TIMBER_FZ
  const hAcross = hdx * HALF_TIMBER_FZ - hdz * HALF_TIMBER_FX
  if (hAlong >= 0.65 && hAlong < 0.95 && Math.abs(hAcross) <= 0.36) {
    y = timber.y + (hAlong < 0.73 ? 0.260 : 0.248)
  } else if (hAlong >= stairBack && hAlong < stairFoot && Math.abs(hAcross) <= stairHalfW) {
    y = timberStairY(hAlong, hAcross)
  }

  // 5. 門廊交界區域（|x| <= 2.12, z <= 2.85）平滑抬回 -1.73（與 deckHeight 完全零誤差對齊）
  if (Math.abs(x) <= 2.12 && z <= 2.85) {
    const porchW = (1 - smoothstep(1.72, 2.12, Math.abs(x))) * (1 - smoothstep(2.5, 2.85, z))
    y = lerp(y, -1.73, porchW)
  }

  return y
}

export function isOnHenesysBridge(x: number, z: number, feetY?: number): boolean {
  const hit = queryBridge(x, z)
  return !!hit && (feetY === undefined || feetY >= hit.deckY + DECK_OFFSET - 0.48)
}

const CONNECTOR_SEGMENTS: readonly (readonly [number, number, number, number])[] = [
  westLink.route,
  eastLink.route,
  shortBridge,
  ropeBridge,
].map((r) => {
  const a = r.pose(0)
  const b = r.pose(1)
  return [a[0], a[2], b[0], b[2]] as const
})

export function henesysNorthEdge(x: number) {
  // 北崖留 0.20m，石板外沿多覆蓋 1cm，讓網格邊線也能穩定落腳。
  return Math.min(northWallZ(x) + 0.20, sampleWingNorthZ(x) - 0.01)
}

export function isInConnectorMouth(x: number, z: number): boolean {
  for (const [ax, az, bx, bz] of CONNECTOR_SEGMENTS) {
    const abx = bx - ax
    const abz = bz - az
    const l2 = abx * abx + abz * abz
    const u = ((x - ax) * abx + (z - az) * abz) / l2
    if (u < -0.06 || u > 1.06) continue
    const t = clamp(u, 0, 1)
    const d = Math.hypot(x - (ax + abx * t), z - (az + abz * t))
    if (d <= 0.62) return true
  }
  return false
}

export interface HenesysWorldCollisionResult {
  x: number
  z: number
  hit: boolean
  onBridge: boolean
  drowning: boolean
  waterDepth: number
  inPorchExit: boolean
  offCliff: boolean
}

export function resolveHenesysWorldCollision(
  x: number,
  z: number,
  prevX: number,
  prevZ: number,
  playerR = 0.35,
  allowCliffDrop: boolean | { allowCliffDrop?: boolean; feetY?: number; airborne?: boolean } = false,
): HenesysWorldCollisionResult {
  const canCliffDrop = typeof allowCliffDrop === 'boolean' ? allowCliffDrop : Boolean(allowCliffDrop?.allowCliffDrop)
  const { feetY, airborne } = typeof allowCliffDrop === 'boolean' ? {} : allowCliffDrop
  let cx = prevX
  let cz = prevZ
  let anyHit = false
  let anyOffCliff = false

  const totalDx = x - prevX
  const totalDz = z - prevZ
  const totalDist = Math.hypot(totalDx, totalDz)
  const steps = totalDist > 0.22 ? Math.min(512, Math.ceil(totalDist / 0.20)) : 1
  const stepDx = totalDx / steps
  const stepDz = totalDz / steps

  const pushCircle = (px: number, pz: number, ox: number, oz: number, r: number): [number, number, boolean] => {
    const dx = px - ox
    const dz = pz - oz
    const d2 = dx * dx + dz * dz
    if (d2 >= r * r) return [px, pz, false]
    if (d2 > 1e-12) {
      const s = r / Math.sqrt(d2)
      return [ox + dx * s, oz + dz * s, true]
    }
    return [ox, oz + r, true]
  }

  const pushCapsule = (
    px: number, pz: number,
    ax: number, az: number,
    bx: number, bz: number,
    r: number,
  ): [number, number, boolean] => {
    const abx = bx - ax
    const abz = bz - az
    const l2 = abx * abx + abz * abz
    const t = l2 > 1e-12 ? clamp(((px - ax) * abx + (pz - az) * abz) / l2, 0, 1) : 0
    return pushCircle(px, pz, ax + abx * t, az + abz * t, r)
  }

  const pushRoundedOBB = (
    px: number, pz: number,
    ox: number, oz: number,
    ux: number, uz: number,
    vx: number, vz: number,
    hw: number, hd: number,
    r: number,
  ): [number, number, boolean] => {
    const dx = px - ox
    const dz = pz - oz
    const u = dx * ux + dz * uz
    const v = dx * vx + dz * vz
    const cu = clamp(u, -hw, hw)
    const cv = clamp(v, -hd, hd)
    const du = u - cu
    const dv = v - cv
    if (du !== 0 || dv !== 0) {
      const d2 = du * du + dv * dv
      if (d2 >= r * r) return [px, pz, false]
      const s = r / Math.sqrt(d2)
      const nu = cu + du * s
      const nv = cv + dv * s
      return [ox + nu * ux + nv * vx, oz + nu * uz + nv * vz, true]
    }
    const penU = hw - Math.abs(u)
    const penV = hd - Math.abs(v)
    let nu = u
    let nv = v
    if (penU <= penV) nu = (u >= 0 ? 1 : -1) * (hw + r)
    else nv = (v >= 0 ? 1 : -1) * (hd + r)
    return [ox + nu * ux + nv * vx, oz + nu * uz + nv * vz, true]
  }

  const cabin = HENESYS_BUILDINGS.cabin
  const clock = HENESYS_BUILDINGS.clock
  const windmill = HENESYS_BUILDINGS.windmill

  for (let s = 0; s < steps; s++) {
    const subPrevX = cx
    const subPrevZ = cz
    cx += stepDx
    cz += stepDz

    // 預先計算子步起點於公園與風車局部座標，用於判斷薄柵欄內外側推離方向
    const prevParkDx = subPrevX - park.x
    const prevParkDz = subPrevZ - park.z
    const prevParkLx = prevParkDx * PARK_COS - prevParkDz * PARK_SIN
    const prevParkLz = prevParkDx * PARK_SIN + prevParkDz * PARK_COS
    const prevParkR = Math.hypot(prevParkLx, prevParkLz)

    const prevWmDx = subPrevX - windmill.x
    const prevWmDz = subPrevZ - windmill.z
    const prevWmLx = prevWmDx * WINDMILL_COS - prevWmDz * WINDMILL_SIN
    const prevWmLz = prevWmDx * WINDMILL_SIN + prevWmDz * WINDMILL_COS
    const prevWmEr = Math.hypot(
      (prevWmLx - WINDMILL_FENCE_CX) / WINDMILL_FENCE_RX,
      (prevWmLz - WINDMILL_FENCE_CZ) / WINDMILL_FENCE_RZ,
    )

    for (let iter = 0; iter < 3; iter++) {
      // 2. 北側石崖牆＋門廊左右石板翼走廊特判（扣除門廊主通道與 4 條支橋口區域）
      if (!isInConnectorMouth(cx, cz)) {
        const zMin = henesysNorthEdge(cx)
        if (cz < zMin) {
          const isPorchCenter = Math.abs(cx) <= 1.25
          if (!isPorchCenter) anyOffCliff = true
          if (!canCliffDrop) {
            cz = zMin
            anyHit = true
          }
        }
      }

      // 3. 兩座石橋橋側護欄保護（沿橋橫法線推回，安全不側摔落水）
      for (const b of HENESYS_BRIDGE_LIST) {
        const rx = cx - b.cx
        const rz = cz - b.cz
        const along = rx * b.dx + rz * b.dz
        const acrossSigned = rx * b.dz - rz * b.dx
        const prx = subPrevX - b.cx
        const prz = subPrevZ - b.cz
        const prevAlong = prx * b.dx + prz * b.dz
        if (Math.abs(along) > b.halfSpan + 0.08) continue
        const deck = bridgeDeckY(b, clamp(along / b.halfSpan, -1, 1)) + DECK_OFFSET
        if (airborne && feetY !== undefined && feetY >= deck + 0.55) continue
        const prevAcross = prx * b.dz - prz * b.dx
        const inside = Math.abs(prevAcross) <= b.halfW - 0.04
        let target = acrossSigned
        if (inside && (feetY === undefined || feetY >= deck - 0.48)) {
          const limit = b.halfW - playerR - 0.04
          target = clamp(acrossSigned, -limit, limit)
        } else if (!inside && (Math.abs(prevAlong) <= b.halfSpan + 0.14 || (feetY !== undefined && feetY < deck - 0.45))) {
          const side = Math.sign(prevAcross)
          // 藍菇屋門前與橋頭的碰撞半徑重疊，只阻擋朝橋身的位移。
          const limit = Math.min(Math.abs(prevAcross), b.halfW + playerR + 0.06)
          target = side * Math.max(side * acrossSigned, limit)
        }
        if (target !== acrossSigned) {
          cx += (target - acrossSigned) * b.dz
          cz -= (target - acrossSigned) * b.dx
          anyHit = true
        }
      }

      const hAlong = (cx - stairX) * HALF_TIMBER_FX + (cz - stairZ) * HALF_TIMBER_FZ
      if (feetY !== undefined && hAlong >= stairBack && hAlong < stairFoot) {
        const across = (cx - stairX) * HALF_TIMBER_FZ - (cz - stairZ) * HALF_TIMBER_FX
        const prev = (subPrevX - stairX) * HALF_TIMBER_FZ - (subPrevZ - stairZ) * HALF_TIMBER_FX
        // 草坡在村道整坡後低於地基取樣，步行時兩側都沿梯身滑動，跳躍才檢查越過邊緣的高度。
        let target = across
        if (Math.abs(prev) <= stairHalfW && !airborne) {
          const limit = Math.max(Math.abs(prev), stairHalfW - playerR)
          target = clamp(across, -limit, limit)
        } else if (Math.abs(prev) > stairHalfW && (!airborne || feetY < timberStairY(hAlong, Math.sign(prev) * stairHalfW))) {
          const limit = Math.min(Math.abs(prev), stairHalfW + playerR)
          target = Math.sign(prev) * Math.max(Math.sign(prev) * across, limit)
        }
        if (target !== across) {
          const delta = target - across
          cx += delta * HALF_TIMBER_FZ
          cz -= delta * HALF_TIMBER_FX
          anyHit = true
        }
      }

      // 4. 邱比特公園全實體碰撞（外圈 3 段木柵欄、石柱、路燈、鐵門扇、噴泉、4 長椅、2 花圃、5 公園樹）
      const parkDx = cx - park.x
      const parkDz = cz - park.z
      if (parkDx * parkDx + parkDz * parkDz < (7.2 + playerR) ** 2) {
        let lx = parkDx * PARK_COS - parkDz * PARK_SIN
        let lz = parkDx * PARK_SIN + parkDz * PARK_COS
        let parkChanged = false

        // 4a. 外圈 3 段弧形白色木柵欄（開放正門、側門與東西呼吸口 4 處真實缺口）
        const fenceHalfT = 0.044 + playerR
        const rPark = Math.hypot(lx, lz)
        if (Math.abs(rPark - PARK_FENCE_R) < fenceHalfT && rPark > 1e-6) {
          const theta = Math.atan2(lx, lz)
          for (const [a0, a1] of PARK_FENCE_ARCS) {
            if (theta >= a0 && theta <= a1) {
              const pushOut = Math.abs(prevParkR - PARK_FENCE_R) > 1e-4 ? prevParkR >= PARK_FENCE_R : rPark >= PARK_FENCE_R
              const targetR = pushOut ? PARK_FENCE_R + fenceHalfT : Math.max(0.1, PARK_FENCE_R - fenceHalfT)
              const sR = targetR / rPark
              lx *= sR
              lz *= sR
              parkChanged = true
              break
            }
          }
        }
        for (const [epx, epz] of PARK_FENCE_ENDPOINTS) {
          const [nx, nz, h] = pushCircle(lx, lz, epx, epz, fenceHalfT)
          if (h) { lx = nx; lz = nz; parkChanged = true }
        }

        // 4b. 正門雙石柱、雙路燈與敞開雙鐵門扇線段
        for (const side of [-1, 1] as const) {
          let res = pushCircle(lx, lz, side * 1.56, 4.4, 0.40 + playerR)
          if (res[2]) { lx = res[0]; lz = res[1]; parkChanged = true }
          res = pushCircle(lx, lz, side * 2.22, 4.24, 0.16 + playerR)
          if (res[2]) { lx = res[0]; lz = res[1]; parkChanged = true }
          res = pushCapsule(lx, lz, side * 1.26, 4.71, side * 1.089, 5.837, 0.04 + playerR)
          if (res[2]) { lx = res[0]; lz = res[1]; parkChanged = true }
        }

        // 4c. 中央噴泉水池
        {
          const [nx, nz, h] = pushCircle(lx, lz, 0, -0.2, 1.72 + playerR)
          if (h) { lx = nx; lz = nz; parkChanged = true }
        }

        // 4d. 4 張胡桃木長椅精準旋轉 OBB
        for (const bench of PARK_BENCHES) {
          const [nx, nz, h] = pushRoundedOBB(
            lx, lz,
            bench.cx, bench.cz,
            bench.tx, bench.tz,
            bench.rx, bench.rz,
            0.71, 0.30, playerR,
          )
          if (h) { lx = nx; lz = nz; parkChanged = true }
        }

        // 4e. 2 處拱門內側矮磚花圃（旋轉橢圓）
        const bedA = 0.90 + playerR
        const bedB = 0.70 + playerR
        for (const bed of PARK_FLOWER_BEDS) {
          const bdx = lx - bed.cx
          const bdz = lz - bed.cz
          const u = bdx * bed.cos - bdz * bed.sin
          const v = bdx * bed.sin + bdz * bed.cos
          const k = Math.hypot(u / bedA, v / bedB)
          if (k < 1) {
            let nu: number
            let nv: number
            if (k > 1e-6) {
              nu = u / k
              nv = v / k
            } else {
              nu = 0
              nv = bedB
            }
            lx = bed.cx + nu * bed.cos + nv * bed.sin
            lz = bed.cz - nu * bed.sin + nv * bed.cos
            parkChanged = true
          }
        }

        // 4f. 5 棵公園大樹樹幹
        for (const [tx, tz, sc] of PARK_TREES) {
          const [nx, nz, h] = pushCircle(lx, lz, tx, tz, 0.24 * sc + playerR)
          if (h) { lx = nx; lz = nz; parkChanged = true }
        }

        if (parkChanged) {
          cx = park.x + lx * PARK_COS + lz * PARK_SIN
          cz = park.z - lx * PARK_SIN + lz * PARK_COS
          anyHit = true
        }
      }

      // 5. cabin 英雄屋南側外牆圓（北側仍留出門廊出入通道）
      {
        const [nx, nz, h] = pushCircle(cx, cz, cabin.x, cabin.z, 3.95 + playerR)
        if (h) { cx = nx; cz = nz; anyHit = true }
      }

      // 6. clock 菇菇鐘圓台＋前方 3 階石階局部 OBB
      {
        const [nx, nz, h] = pushCircle(cx, cz, clock.x, clock.z, 1.68 + playerR)
        if (h) { cx = nx; cz = nz; anyHit = true }
        const cdx = cx - clock.x
        const cdz = cz - clock.z
        if (cdx * cdx + cdz * cdz < (2.4 + playerR) ** 2) {
          const clx = cdx * CLOCK_COS - cdz * CLOCK_SIN
          const clz = cdx * CLOCK_SIN + cdz * CLOCK_COS
          const xMax = 0.55 + playerR
          const zMax = 1.88 + playerR
          if (clx > -xMax && clx < xMax && clz > 1.15 && clz < zMax) {
            const dLeft = clx + xMax
            const dRight = xMax - clx
            const dFront = zMax - clz
            let nlx = clx
            let nlz = clz
            if (dFront <= dLeft && dFront <= dRight) nlz = zMax
            else if (dLeft <= dRight) nlx = -xMax
            else nlx = xMax
            cx = clock.x + nlx * CLOCK_COS + nlz * CLOCK_SIN
            cz = clock.z - nlx * CLOCK_SIN + nlz * CLOCK_COS
            anyHit = true
          }
        }
      }

      // 7. 武器店外部獨立障礙圓（不動正門玄關與主屋圓，主屋與開門交由 weaponShop.resolveCollision）
      for (const [ox, oz, baseR] of WEAPON_SHOP_OBSTACLES) {
        const [nx, nz, h] = pushCircle(cx, cz, ox, oz, baseR + playerR)
        if (h) { cx = nx; cz = nz; anyHit = true }
      }

      // 8. 風車外圈矮白柵欄橢圓環（留出正門真實缺口 a ∈ (-0.82, -0.20)）
      {
        const wdx = cx - windmill.x
        const wdz = cz - windmill.z
        if (wdx * wdx + wdz * wdz < (3.4 + playerR) ** 2) {
          let wlx = wdx * WINDMILL_COS - wdz * WINDMILL_SIN
          let wlz = wdx * WINDMILL_SIN + wdz * WINDMILL_COS
          let wmChanged = false
          const wmHalfT = 0.05 + playerR
          const ex = (wlx - WINDMILL_FENCE_CX) / WINDMILL_FENCE_RX
          const ez = (wlz - WINDMILL_FENCE_CZ) / WINDMILL_FENCE_RZ
          const er = Math.hypot(ex, ez)
          if (er > 1e-6) {
            const a = Math.atan2(ex, ez)
            if (Math.abs(a) <= WINDMILL_FENCE_MAX_A && !(a > -0.82 && a < -0.20)) {
              const rEff = Math.hypot(wlx - WINDMILL_FENCE_CX, wlz - WINDMILL_FENCE_CZ) / er
              const dEll = (er - 1) * rEff
              if (Math.abs(dEll) < wmHalfT) {
                const pushOut = Math.abs(prevWmEr - 1) > 1e-4 ? prevWmEr >= 1 : er >= 1
                const targetEr = pushOut ? 1 + wmHalfT / rEff : Math.max(0.05, 1 - wmHalfT / rEff)
                wlx = WINDMILL_FENCE_CX + (ex / er) * targetEr * WINDMILL_FENCE_RX
                wlz = WINDMILL_FENCE_CZ + (ez / er) * targetEr * WINDMILL_FENCE_RZ
                wmChanged = true
              }
            }
          }
          for (const [epx, epz] of WINDMILL_FENCE_ENDPOINTS) {
            const [nx, nz, h] = pushCircle(wlx, wlz, epx, epz, wmHalfT)
            if (h) { wlx = nx; wlz = nz; wmChanged = true }
          }
          if (wmChanged) {
            cx = windmill.x + wlx * WINDMILL_COS + wlz * WINDMILL_SIN
            cz = windmill.z - wlx * WINDMILL_SIN + wlz * WINDMILL_COS
            anyHit = true
          }
        }
      }

      // 9. 橘菇屋右前紅信箱
      {
        const [nx, nz, h] = pushCircle(cx, cz, ORANGE_MAILBOX_WORLD[0], ORANGE_MAILBOX_WORLD[1], 0.18 + playerR)
        if (h) { cx = nx; cz = nz; anyHit = true }
      }

      // 10. 全村 45 棵大樹樹幹圓
      for (const tree of HENESYS_TREES) {
        const [nx, nz, h] = pushCircle(cx, cz, tree.x, tree.z, 0.32 * tree.scale + playerR)
        if (h) { cx = nx; cz = nz; anyHit = true }
      }

      if (Math.abs(cx) > 43.5 || cz > 48.5) {
        anyOffCliff = true
        if (!canCliffDrop) {
          cx = clamp(cx, -43.5, 43.5)
          cz = Math.min(cz, 48.5)
          anyHit = true
        }
      }
    }
  }

  // 懸崖跨出最終判定（扣除門廊與 4 條支橋口）
  const finalNorthEdge = henesysNorthEdge(cx)
  const finalOutNorth = Math.abs(cx) > 1.25 && !isInConnectorMouth(cx, cz) && cz < finalNorthEdge
  const offCliff = anyOffCliff || finalOutNorth

  // 河流開放走入＆溺水判定（不設河岸空氣牆；懸崖外不計河水深度）
  const onBridge = isOnHenesysBridge(cx, cz, feetY)
  const rv = sampleRiverInfo(cx, cz)
  const inRiverBand = !onBridge && !offCliff && rv.bankDist < 0.35
  const waterDepth = inRiverBand ? Math.max(0, HENESYS_RIVER_Y - sampleHenesysGroundY(cx, cz)) : 0
  const drowning = inRiverBand && (rv.bankDist < -0.24 || (rv.inWater && waterDepth >= 0.26))
  const inPorchExit = Math.abs(cx) <= 0.88 && cz >= 0.86 && cz <= 1.75

  return { x: cx, z: cz, hit: anyHit, onBridge, drowning, waterDepth, inPorchExit, offCliff }
}

export function nearestHenesysStopIndex(x: number, z: number, currentIdx = -1, hysteresis = 1.8): number {
  const parkThreshold = currentIdx === 2 ? 6.6 : 5.8
  if (Math.hypot(x - park.x, z - park.z) <= parkThreshold) return 2
  let bestIdx = 0
  let bestD2 = Infinity
  for (let i = 0; i < STOP_ANCHORS_2D.length; i++) {
    const [ax, az] = STOP_ANCHORS_2D[i]
    const d2 = (x - ax) * (x - ax) + (z - az) * (z - az)
    if (d2 < bestD2) {
      bestD2 = d2
      bestIdx = i
    }
  }
  if (hysteresis > 0 && currentIdx >= 0 && currentIdx < STOP_ANCHORS_2D.length && bestIdx !== currentIdx) {
    const [cx, cz] = STOP_ANCHORS_2D[currentIdx]
    const currentDist = Math.hypot(x - cx, z - cz)
    if (currentDist <= Math.sqrt(bestD2) + hysteresis) return currentIdx
  }
  return bestIdx
}

export interface HenesysWorldHandle {
  update(t: number, paused?: boolean, sunDir?: { x: number; y: number; z: number }, dusk?: number, dread?: number): void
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
    const created = new MeshStandardMaterial({
      color: (opts.color as number) ?? 0xffffff,
      roughness: (opts.roughness as number) ?? 0.85,
      metalness: (opts.metalness as number) ?? 0,
      vertexColors: Boolean(opts.vertexColors),
      ...(opts.side !== undefined ? { side: opts.side as MeshStandardMaterial['side'] } : {}),
    })
    mats.push(created)
    return created
  }

  // 共享動態環境 Uniforms（溪流、焦散共用，嚴格遵守 paused 狀態）
  const uSimTime = { value: 0 }
  const uNight = { value: 0 }
  const uDusk = { value: 0 }
  const uDread = { value: 0 }
  const uSunDir = { value: new Vector3(5, 12, 5).normalize() }

  const ensureVTriPos = (shader: { vertexShader: string; fragmentShader: string }) => {
    if (!shader.fragmentShader.includes('vTriPos')) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTriPos;\n')
        .replace(
          '#include <worldpos_vertex>',
          '#include <worldpos_vertex>\nvTriPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n',
        )
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vTriPos;\n',
      )
    }
  }

  const grass = mat({ kind: 'meadow-grass', vertexColors: true, roughness: 0.92, metalness: 0, tileScale: 0.42, albedoStrength: 0.72, normalScale: 0.45, side: DoubleSide })
  // 河岸三層無縫過渡（草地 → 濕潤深泥石 → 水線水膜微光），鏈式保留 pbr.create() 既有 onBeforeCompile 與 cacheKey
  const prevGrassCompile = grass.onBeforeCompile
  const prevGrassCacheKey = grass.customProgramCacheKey
  grass.customProgramCacheKey = () =>
    `${prevGrassCacheKey ? prevGrassCacheKey.call(grass) : 'std'}:henesys-wetbank-v1`
  grass.onBeforeCompile = (shader, renderer) => {
    if (prevGrassCompile) prevGrassCompile.call(grass, shader, renderer)
    ensureVTriPos(shader)
    shader.uniforms.uWetRiverY = { value: HENESYS_RIVER_Y }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */`#include <common>
uniform float uWetRiverY;
float hwBank_hash(vec2 p) {
  vec3 v = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}
float hwBank_noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hwBank_hash(i), hwBank_hash(i + vec2(1.0, 0.0)), f.x),
    mix(hwBank_hash(i + vec2(0.0, 1.0)), hwBank_hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float hwBank_fbm(vec2 p) {
  float a = 0.0;
  float w = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    a += w * hwBank_noise(p);
    p = rot * p * 2.13 + vec2(13.7, 7.3);
    w *= 0.5;
  }
  return a;
}
`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */`#include <color_fragment>
float hwWetBand = 0.0;
{
  float hwHAbove = vTriPos.y - uWetRiverY;
  float hwRiverZone = smoothstep(6.2, 9.2, vTriPos.z) * (1.0 - smoothstep(26.5, 29.8, vTriPos.z));
  if (hwHAbove < 1.05 && hwRiverZone > 0.001) {
    float hwFbm = hwBank_fbm(vTriPos.xz * 1.95);
    float hwFbmHi = hwBank_fbm(vTriPos.xz * 5.8 + vec2(4.2, -3.1));
    float hwBreak = (hwFbm - 0.5) * 0.34 + (hwFbmHi - 0.5) * 0.12;
    float hwMudBand = (1.0 - smoothstep(0.06, 0.85, hwHAbove + hwBreak)) * hwRiverZone;
    hwWetBand = (1.0 - smoothstep(-0.04, 0.34, hwHAbove + hwBreak * 0.55)) * hwRiverZone;
    vec3 hwMudCol = mix(vec3(0.21, 0.17, 0.13), vec3(0.34, 0.28, 0.21), hwFbmHi);
    diffuseColor.rgb = mix(diffuseColor.rgb, hwMudCol, hwMudBand * 0.72);
    diffuseColor.rgb *= mix(1.0, 0.45, hwWetBand);
  }
}
`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        /* glsl */`if (hwWetBand > 0.001) {
  roughnessFactor = mix(roughnessFactor, 0.24, hwWetBand * 0.88);
}
#include <metalnessmap_fragment>
`,
      )
  }

  const flag = mat({ kind: 'stone-flagstone', roughness: 0.72, metalness: 0, tileScale: 0.58, color: 0xd4c7b4, normalScale: 0.54, albedoStrength: 0.88, envMapIntensity: 0.72 })
  const bridgeWallMat = mat({ kind: 'stone-crazy-wall', roughness: 0.88, metalness: 0.01, tileScale: 0.82, color: 0xdcd5c9, normalScale: 0.88, albedoStrength: 0.8, envMapIntensity: 0.58 })
  const riverbedMat = mat({ kind: 'riverbed-pebbles', roughness: 0.72, metalness: 0.02, tileScale: 0.85, color: 0xefe7d8, normalScale: 0.78, albedoStrength: 0.82, envMapIntensity: 0.55 })
  riverbedMat.polygonOffset = true
  riverbedMat.polygonOffsetFactor = -1
  riverbedMat.polygonOffsetUnits = -1

  // 彩石河床動態陽光色散焦散光網（0 額外 DC），鏈式保留 pbr.create() 既有 onBeforeCompile 與 cacheKey
  const uBridgeW = new Vector4(HENESYS_BRIDGES.west.cx, HENESYS_BRIDGES.west.cz, HENESYS_BRIDGES.west.dx, HENESYS_BRIDGES.west.dz)
  const uBridgeWSize = new Vector2(HENESYS_BRIDGES.west.halfSpan, HENESYS_BRIDGES.west.halfW)
  const uBridgeE = new Vector4(HENESYS_BRIDGES.east.cx, HENESYS_BRIDGES.east.cz, HENESYS_BRIDGES.east.dx, HENESYS_BRIDGES.east.dz)
  const uBridgeESize = new Vector2(HENESYS_BRIDGES.east.halfSpan, HENESYS_BRIDGES.east.halfW)
  const prevBedCompile = riverbedMat.onBeforeCompile
  const prevBedCacheKey = riverbedMat.customProgramCacheKey
  riverbedMat.customProgramCacheKey = () =>
    `${prevBedCacheKey ? prevBedCacheKey.call(riverbedMat) : 'std'}:henesys-caustics-v1`
  riverbedMat.onBeforeCompile = (shader, renderer) => {
    if (prevBedCompile) prevBedCompile.call(riverbedMat, shader, renderer)
    ensureVTriPos(shader)
    shader.uniforms.uCausticTime = uSimTime
    shader.uniforms.uCausticRiverY = { value: HENESYS_RIVER_Y }
    shader.uniforms.uCausticNight = uNight
    shader.uniforms.uCausticDusk = uDusk
    shader.uniforms.uCausticDread = uDread
    shader.uniforms.uCausticSunDir = uSunDir
    shader.uniforms.uBridgeW = { value: uBridgeW }
    shader.uniforms.uBridgeWSize = { value: uBridgeWSize }
    shader.uniforms.uBridgeE = { value: uBridgeE }
    shader.uniforms.uBridgeESize = { value: uBridgeESize }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */`#include <common>
uniform float uCausticTime;
uniform float uCausticRiverY;
uniform float uCausticNight;
uniform float uCausticDusk;
uniform float uCausticDread;
uniform vec3 uCausticSunDir;
uniform vec4 uBridgeW;
uniform vec2 uBridgeWSize;
uniform vec4 uBridgeE;
uniform vec2 uBridgeESize;

vec2 hwCaus_hash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float hwCaus_voronoi(vec2 x, float t) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float f1 = 8.0;
  float f2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hwCaus_hash2(n + g);
      o = 0.5 + 0.44 * sin(t * 1.35 + 6.2831 * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < f1) {
        f2 = f1;
        f1 = d;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  float edge = sqrt(f2) - sqrt(f1);
  return pow(clamp(1.0 - smoothstep(0.0, 0.34, edge), 0.0, 1.0), 2.4);
}
float hwCaus_layer(vec2 uv, float t) {
  mat2 rot = mat2(0.84, -0.54, 0.54, 0.84);
  float c1 = hwCaus_voronoi(uv * 1.38 + vec2(-t * 0.24, t * 0.09), t);
  float c2 = hwCaus_voronoi(rot * uv * 2.02 + vec2(-t * 0.36, -t * 0.14), t * 1.18 + 2.1);
  return clamp(c1 * 0.58 + c2 * 0.52 + c1 * c2 * 0.65, 0.0, 1.35);
}
float hwCaus_bridgeMask(vec2 xz, vec4 br, vec2 sz) {
  vec2 r = xz - br.xy;
  float along = abs(dot(r, br.zw));
  float across = abs(r.x * br.w - r.y * br.z);
  float mA = 1.0 - smoothstep(sz.x * 0.78, sz.x + 0.65, along);
  float mC = 1.0 - smoothstep(sz.y * 0.82, sz.y + 0.95, across);
  return mA * mC;
}
`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */`#include <emissivemap_fragment>
{
  float hwDepth = uCausticRiverY - vTriPos.y;
  if (hwDepth > 0.005) {
    vec3 hwSun = normalize(uCausticSunDir);
    vec2 hwUv = vTriPos.xz - vTriPos.y * (hwSun.xz / max(hwSun.y, 0.28)) * 0.42;
    vec2 hwDisp = vec2(0.028, 0.016) * clamp(hwDepth * 1.8, 0.2, 1.0);
    float cR = hwCaus_layer(hwUv + hwDisp, uCausticTime);
    float cG = hwCaus_layer(hwUv, uCausticTime);
    float cB = hwCaus_layer(hwUv - hwDisp, uCausticTime);
    vec3 hwCaustic = vec3(cR, cG, cB);
    float hwDepthAtten = smoothstep(0.01, 0.14, hwDepth) * exp(-hwDepth * 1.1);
    float hwBrAO = max(
      hwCaus_bridgeMask(vTriPos.xz, uBridgeW, uBridgeWSize),
      hwCaus_bridgeMask(vTriPos.xz, uBridgeE, uBridgeESize)
    );
    float hwOpen = 1.0 - hwBrAO * 0.92;
    vec3 hwDayTint = vec3(1.0, 0.96, 0.82);
    vec3 hwDuskTint = vec3(1.0, 0.66, 0.34);
    vec3 hwNightTint = vec3(0.28, 0.54, 0.88);
    vec3 hwTint = mix(mix(hwDayTint, hwDuskTint, uCausticDusk), hwNightTint, uCausticNight);
    float hwEnergy = mix(mix(0.92, 0.60, uCausticDusk), 0.06, uCausticNight) * mix(1.0, 0.25, uCausticDread);
    totalEmissiveRadiance += hwCaustic * hwTint * (hwDepthAtten * hwOpen * hwEnergy);
  }
}
`,
      )
  }

  // 擋土牆是單面平面且法線朝南（+z）；不設 DoubleSide 時從門口／北側看會被背面剔除，石帶看起來懸空斷段。
  const bridgeMat = mat({ kind: 'stone-carved', roughness: 0.72, metalness: 0.02, tileScale: 0.8, color: 0xc8c3ba, normalScale: 0.78, albedoStrength: 0.76 })

  // 烘焙 128×128 地形高度圖交給 pbr.setTerrainHeightMap?.(...) 以啟動全村建築牆腳 Contact AO
  const HM_SIZE = 128
  const hmRaw = new Float32Array(HM_SIZE * HM_SIZE)
  let hmMinY = Infinity
  let hmMaxY = -Infinity
  for (let iy = 0; iy < HM_SIZE; iy++) {
    const z = ((iy + 0.5) / HM_SIZE) * 49
    for (let ix = 0; ix < HM_SIZE; ix++) {
      const x = -44 + ((ix + 0.5) / HM_SIZE) * 88
      const y = Math.max(-4.5, sampleHenesysGroundY(x, z))
      hmRaw[iy * HM_SIZE + ix] = y
      if (y < hmMinY) hmMinY = y
      if (y > hmMaxY) hmMaxY = y
    }
  }
  const hmSpan = Math.max(1e-4, hmMaxY - hmMinY)
  const hmBytes = new Uint8Array(HM_SIZE * HM_SIZE)
  for (let i = 0; i < hmRaw.length; i++) {
    hmBytes[i] = Math.round(clamp((hmRaw[i] - hmMinY) / hmSpan, 0, 1) * 255)
  }
  const heightTex = new DataTexture(hmBytes, HM_SIZE, HM_SIZE, RedFormat, UnsignedByteType)
  heightTex.colorSpace = NoColorSpace
  heightTex.magFilter = LinearFilter
  heightTex.minFilter = LinearFilter
  heightTex.wrapS = ClampToEdgeWrapping
  heightTex.wrapT = ClampToEdgeWrapping
  heightTex.generateMipmaps = false
  heightTex.needsUpdate = true
  pbr?.setTerrainHeightMap?.(heightTex, [-44, 44, 0, 49], hmMinY, hmMaxY)

  // 預建一般村道中心線樣本（與 path() 石板標高完全一致），供地形頂點路肩收緊貼合，徹底消除 0.5×0.45m 網格跨坡穿路
  type RoadSeg = { ax: number; az: number; ay: number; bx: number; bz: number; by: number; hw: number }
  const roadSegs: RoadSeg[] = []
  const sampleRoadTopY = (x: number, z: number) => {
    const underPorch = z < 2.5 ? 1 - smoothstep(1.9, 2.32, Math.abs(x)) : 0
    return sampleHenesysGroundY(x, z) + PATH_LIFT - underPorch * 0.07
  }
  const addLoopRoadSegs = (startIdx: number, endIdx: number) => {
    const from = henesysLoop.progressOf(startIdx)
    const to = henesysLoop.progressOf(endIdx)
    const count = Math.ceil((to - from) * 220)
    let prev: { x: number; z: number; y: number } | null = null
    for (let i = 0; i <= count; i++) {
      const u = lerp(from, to, i / count)
      const [x, , z] = henesysLoop.pose(u)
      const y = sampleRoadTopY(x, z)
      if (prev) roadSegs.push({ ax: prev.x, az: prev.z, ay: prev.y, bx: x, bz: z, by: y, hw: PATH_HALF_WIDTH })
      prev = { x, z, y }
    }
    return prev
  }
  const park = HENESYS_BUILDINGS.park
  const front = park.yaw
  const back = front + park.sideExitLocalYaw
  const endSeg0 = addLoopRoadSegs(0, 9)
  if (endSeg0) {
    roadSegs.push({
      ax: endSeg0.x, az: endSeg0.z, ay: endSeg0.y,
      bx: park.x + Math.sin(front) * 5.5, bz: park.z + Math.cos(front) * 5.5, by: park.y + 0.032,
      hw: PARK_HALF_WIDTH,
    })
  }
  addLoopRoadSegs(24, 42)
  addLoopRoadSegs(49, HENESYS_POSES.length - 1)

  const roadBuckets = new Map<string, number[]>()
  for (let i = 0; i < roadSegs.length; i++) {
    const s = roadSegs[i]
    const minBx = Math.floor((Math.min(s.ax, s.bx) - 2.4) / 2)
    const maxBx = Math.floor((Math.max(s.ax, s.bx) + 2.4) / 2)
    const minBz = Math.floor((Math.min(s.az, s.bz) - 2.4) / 2)
    const maxBz = Math.floor((Math.max(s.az, s.bz) + 2.4) / 2)
    for (let bx = minBx; bx <= maxBx; bx++) {
      for (let bz = minBz; bz <= maxBz; bz++) {
        const key = `${bx}_${bz}`
        const list = roadBuckets.get(key)
        if (list) list.push(i)
        else roadBuckets.set(key, [i])
      }
    }
  }
  const queryRoadSeg = (x: number, z: number) => {
    const list = roadBuckets.get(`${Math.floor(x / 2)}_${Math.floor(z / 2)}`)
    if (!list) return null
    let bestD = Infinity
    let bestY = 0
    let bestHw = PATH_HALF_WIDTH
    for (let k = 0; k < list.length; k++) {
      const s = roadSegs[list[k]]
      const dx = s.bx - s.ax
      const dz = s.bz - s.az
      const l2 = dx * dx + dz * dz
      const t = l2 < 1e-8 ? 0 : clamp(((x - s.ax) * dx + (z - s.az) * dz) / l2, 0, 1)
      const d = Math.hypot(x - (s.ax + t * dx), z - (s.az + t * dz))
      if (d < bestD) {
        bestD = d
        bestY = lerp(s.ay, s.by, t)
        bestHw = s.hw
      }
    }
    return bestD < Infinity ? { dist: bestD, topY: bestY, hw: bestHw } : null
  }
  const bridgeBodyMask = (x: number, z: number) => {
    let m = 0
    for (const b of [HENESYS_BRIDGES.west, HENESYS_BRIDGES.east]) {
      const rx = x - b.cx
      const rz = z - b.cz
      const along = Math.abs(rx * b.dx + rz * b.dz)
      const across = Math.abs(rx * b.dz - rz * b.dx)
      const mA = 1 - smoothstep(b.halfSpan - 0.35, b.halfSpan + 0.15, along)
      const mC = 1 - smoothstep(b.halfW + 0.25, b.halfW + 1.05, across)
      m = Math.max(m, mA * mC)
    }
    return m
  }

  // 與 forestScene 的 CONNECTOR_DECKS 一致，依水平投影從苔岩頂線性爬升至村道。
  // 路線 pose 的眼高和進度都不是腳下坡面。
  const stepHalfWidth = 0.70
  const stepOverlap = 0.02
  const mouthHalfWidth = stepHalfWidth - 0.01
  const approaches = ([[ropeBridge, -1.50], [shortBridge, -2.18]] as const).map(([route, startY]) => {
    const [ax, , az] = route.pose(0)
    const [bx, , bz] = route.pose(1)
    const length = Math.hypot(bx - ax, bz - az)
    const dx = (bx - ax) / length, dz = (bz - az) / length
    const endY = sampleHenesysWalkY(bx, bz)
    const along = (x: number, z: number) => (x - ax) * dx + (z - az) * dz
    const across = (x: number, z: number) => (x - ax) * dz - (z - az) * dx
    const deckY = (s: number) => lerp(startY, endY, s / length)
    const point = (s: number, side: number, y: number) =>
      new Vector3(ax + dx * s + dz * side, y, az + dz * s - dx * side)
    return { route, length, along, across, deckY, point }
  })
  // 只在支橋下方讓出踏面。多留一格，避免相鄰三角形從側邊穿出石階。
  function underSteps(x: number, y: number, z: number) {
    const margin = 0.57
    for (const a of approaches) {
      const s = a.along(x, z)
      if (s < -margin || s > a.length + margin || Math.abs(a.across(x, z)) > stepHalfWidth + margin) continue
      y = Math.min(y, a.deckY(s) - 0.025)
    }
    return y
  }

  const tPos: number[] = []
  const tCol: number[] = []
  const tIdx: number[] = []
  const SX = 176
  const SZ = 108
  const cols = SX + 1
  for (let iz = 0; iz <= SZ; iz++) {
    for (let ix = 0; ix <= SX; ix++) {
      const x = -44 + 88 * ix / SX
      const z = iz === SZ ? 49 : 0.15 + 48.35 * iz / (SZ - 1)
      let y = sampleHenesysGroundY(x, z)
      if (ix === 0 || ix === SX || iz === SZ) {
        y = -12
      } else {
        const rq = queryRoadSeg(x, z)
        if (rq && rq.dist < 2.25) {
          const rv = sampleRiverInfo(x, z)
          const bankW = smoothstep(0.05, 0.45, rv.bankDist)
          const brW = 1 - bridgeBodyMask(x, z)
          const innerR = Math.max(1.25, rq.hw + 0.55)
          const outerR = innerR + 0.95
          const distW = rq.dist <= innerR ? 1 : 1 - smoothstep(innerR, outerR, rq.dist)
          const w = distW * bankW * brW
          if (w > 0) {
            const targetY = rq.topY - 0.03
            const inPorch = Math.abs(x) < 1.85 && z < 2.65
            y = lerp(y, inPorch ? Math.min(y, targetY) : targetY, w)
            if (rq.dist <= innerR && bankW > 0.45 && brW > 0.45) {
              y = Math.min(y, rq.topY - 0.025)
            }
          }
        }
      }
      y = underSteps(x, y, z)
      tPos.push(x, y, z)
      const bank = smoothstep(HENESYS_RIVER_Y, HENESYS_RIVER_Y + 0.62, y)
      const g = 0.55 + 0.08 * Math.sin(x * 0.3 + z * 0.2)
      tCol.push(lerp(0.48, 0.36, bank), lerp(0.38, g, bank), lerp(0.25, 0.24, bank))
    }
  }
  for (let iz = 0; iz < SZ; iz++) for (let ix = 0; ix < SX; ix++) {
    const a = iz * cols + ix
    tIdx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1)
  }

  // O(1) 地形網格雙線性高度查詢，供石砌擋土邊裙與岸石貼地精準鎖定實際網格標高
  const sampleTerrainMeshY = (gx: number, gz: number) => {
    const fx = clamp(((gx + 44) / 88) * SX, 0, SX - 1e-4)
    const fz = clamp(gz > 48.5 ? SZ - 1 + (gz - 48.5) * 2 : ((gz - 0.15) / 48.35) * (SZ - 1), 0, SZ - 1e-4)
    const ix = Math.floor(fx)
    const iz = Math.floor(fz)
    const tx = fx - ix
    const tz = fz - iz
    const i00 = (iz * cols + ix) * 3 + 1
    const i10 = (iz * cols + ix + 1) * 3 + 1
    const i01 = ((iz + 1) * cols + ix) * 3 + 1
    const i11 = ((iz + 1) * cols + ix + 1) * 3 + 1
    return lerp(lerp(tPos[i00], tPos[i10], tx), lerp(tPos[i01], tPos[i11], tx), tz)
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

  // 先計算水蝕扁圓岸石佈局（含兩座石橋拱腳旁小礫石緩衝帶），同步提供入水障礙物給溪流 Voronoi 浪花屬性 aObstacle
  type PebblePlacement = { x: number; y: number; z: number; sx: number; sy: number; sz: number; rx: number; ry: number; rz: number; hex: number }
  type WaterObstacle = { x: number; z: number; r: number }
  const pebblePlacements: PebblePlacement[] = []
  const waterObstacles: WaterObstacle[] = []
  const PEBBLE_HEXES = [0x8b785f, 0x7d7669, 0x9e957d, 0x626e65, 0x766c5e]

  // 兩座石橋入水拱腳（每座橋 4 處拱腳柱位）
  for (const b of [HENESYS_BRIDGES.west, HENESYS_BRIDGES.east]) {
    const px = -b.dz
    const pz = b.dx
    for (const uEnd of [-0.78, 0.78]) {
      for (const sSide of [-0.72, 0.72]) {
        waterObstacles.push({
          x: b.cx + b.dx * uEnd * b.halfSpan + px * sSide * b.halfW,
          z: b.cz + b.dz * uEnd * b.halfSpan + pz * sSide * b.halfW,
          r: 0.56,
        })
      }
    }
  }

  for (let i = 2; i < RIVER_SAMPLES.length - 2; i += 4) {
    const s = RIVER_SAMPLES[i]
    const side = Math.sin(i * 2.37) > 0 ? 1 : -1
    for (let j = 0; j < 4; j++) {
      const d = side * (s.hw + 0.21 * Math.sin(i * 7 + j * 2.7))
      const x = s.x + s.nx * d + s.nz * j * 0.19
      const z = s.z + s.nz * d - s.nx * j * 0.19
      if (Math.abs(x) > 42 || queryBridge(x, z)) continue
      const y = sampleTerrainMeshY(x, z)
      if (y > HENESYS_RIVER_Y + 0.36) continue
      const size = 0.25 + 0.13 * Math.sin(i * 6.3 + j * 8.1)
      const sx = size * (1.22 + 0.22 * Math.sin(i * 3.1 + j))
      const sy = size * (0.76 + 0.16 * Math.cos(i * 5.7 + j * 2.1))
      const sz = size * (0.98 + 0.18 * Math.sin(i * 2.9 - j * 1.4))
      pebblePlacements.push({
        x, y: y - size * 0.04, z, sx, sy, sz,
        rx: 0.18 * Math.sin(i + j * 1.7),
        ry: i * 1.76 + j * 0.85,
        rz: 0.14 * Math.cos(i * 1.3 + j),
        hex: PEBBLE_HEXES[(i + j) % PEBBLE_HEXES.length],
      })
      if (y < HENESYS_RIVER_Y + 0.10) {
        waterObstacles.push({ x, z, r: size * 0.58 })
      }
    }
  }

  // 兩座石橋拱腳旁加密小礫石緩衝帶（落於橋拱入水岸緣 u ≈ ±0.64，自然過渡橋墩入水與濕潤河岸）
  for (let bi = 0; bi < 2; bi++) {
    const b = bi === 0 ? HENESYS_BRIDGES.west : HENESYS_BRIDGES.east
    const px = -b.dz
    const pz = b.dx
    for (const uEnd of [-0.66, 0.66]) {
      for (const sSide of [-1, 1]) {
        const anchorX = b.cx + b.dx * uEnd * b.halfSpan + px * sSide * (b.halfW + 0.36)
        const anchorZ = b.cz + b.dz * uEnd * b.halfSpan + pz * sSide * (b.halfW + 0.36)
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2 + bi * 1.1 + uEnd * 0.7
          const rad = 0.22 + 0.68 * (((k * 37 + bi * 13) % 11) / 10)
          const x = anchorX + Math.cos(ang) * rad
          const z = anchorZ + Math.sin(ang) * rad
          if (Math.abs(x) > 42 || queryBridge(x, z)) continue
          const rq = queryRoadSeg(x, z)
          if (rq && rq.dist < rq.hw + 0.18) continue
          const y = sampleTerrainMeshY(x, z)
          if (y > HENESYS_RIVER_Y + 0.85 || y < HENESYS_RIVER_BED_Y - 0.15) continue
          const size = 0.13 + 0.13 * (0.5 + 0.5 * Math.sin(k * 4.3 + bi * 2.7 + sSide))
          pebblePlacements.push({
            x, y: y - size * 0.03, z,
            sx: size * 1.32, sy: size * 0.68, sz: size * 1.05,
            rx: 0.15 * Math.sin(k * 2.1),
            ry: ang + k * 0.9,
            rz: 0.12 * Math.cos(k * 3.4),
            hex: PEBBLE_HEXES[(k + bi * 2) % PEBBLE_HEXES.length],
          })
          if (y < HENESYS_RIVER_Y + 0.10) {
            waterObstacles.push({ x, z, r: size * 0.52 })
          }
        }
      }
    }
  }

  // 取與實際河床相交的同一組三角形：同步產生水面網格與水下貼地微抬 0.015m 的鵝卵石河床網帶（岸側柔和沉入地形，零破洞、零 Z-fighting）。
  const rPos: number[] = []
  const rUv: number[] = []
  const rStream: number[] = []
  const rObs: number[] = []
  const rIdx: number[] = []
  const bedPos: number[] = []
  const bedIdx: number[] = []
  const waterIds = new Map<number, number>()

  const calcBridgeUnderAO = (x: number, z: number) => {
    let ao = 0
    for (const b of [HENESYS_BRIDGES.west, HENESYS_BRIDGES.east]) {
      const rx = x - b.cx
      const rz = z - b.cz
      const along = Math.abs(rx * b.dx + rz * b.dz)
      const across = Math.abs(rx * b.dz - rz * b.dx)
      const mA = 1 - smoothstep(b.halfSpan * 0.78, b.halfSpan + 0.65, along)
      const mC = 1 - smoothstep(b.halfW * 0.85, b.halfW + 0.95, across)
      ao = Math.max(ao, mA * mC)
    }
    return ao
  }

  for (let i = 0; i < tIdx.length; i += 3) {
    const start = tIdx[i] * 3
    if (tPos[start + 2] < 7 || tPos[start + 2] > 28) continue
    if (Math.abs(tPos[start]) >= 43.5 && sampleRiverInfo(tPos[start], tPos[start + 2]).bankDist > 0.8) continue
    if (Math.min(tPos[start + 1], tPos[tIdx[i + 1] * 3 + 1], tPos[tIdx[i + 2] * 3 + 1]) >= HENESYS_RIVER_Y) continue
    for (let j = i; j < i + 3; j++) {
      const id = tIdx[j]
      let k = waterIds.get(id)
      if (k === undefined) {
        const x = tPos[id * 3]
        const y = tPos[id * 3 + 1]
        const z = tPos[id * 3 + 2]
        const rv = sampleRiverInfo(x, z)
        // Sample the river mouth instead of flooding the entire outer cliff face.
        const spill = Math.abs(x) === 44
        const depth = spill ? -rv.bankDist : HENESYS_RIVER_Y - y
        const brAO = calcBridgeUnderAO(x, z)
        let minObsDist = 4.0
        let wakeDir = 0
        for (let oi = 0; oi < waterObstacles.length; oi++) {
          const o = waterObstacles[oi]
          const dx = x - o.x
          const dz = z - o.z
          const rawD = Math.hypot(dx, dz)
          const d = Math.max(0, rawD - o.r)
          if (d < minObsDist) {
            minObsDist = d
            wakeDir = rawD > 1e-4 ? (dx * rv.tx + dz * rv.tz) / rawD : 0
          }
        }
        k = rPos.length / 3
        waterIds.set(id, k)
        rPos.push(x, spill ? -12 : HENESYS_RIVER_Y, z)
        rUv.push(rv.signed, depth)
        rStream.push(rv.arcS, rv.signed, depth, brAO)
        rObs.push(minObsDist, wakeDir)
        // 所有河床頂點嚴格壓在水面下至少 3cm，水下平滑微抬 1.5cm，岸緣沉入地形下 5cm 杜絕任何穿出水面。
        const bedY = y < HENESYS_RIVER_Y - 0.02
          ? Math.min(HENESYS_RIVER_Y - 0.03, y + 0.015)
          : Math.min(y - 0.05, HENESYS_RIVER_Y - 0.03)
        bedPos.push(x, bedY, z)
      }
      rIdx.push(k)
      bedIdx.push(k)
    }
  }
  const riverbedGeo = new BufferGeometry()
  riverbedGeo.setAttribute('position', new Float32BufferAttribute(bedPos, 3))
  riverbedGeo.setIndex(bedIdx)
  riverbedGeo.computeVertexNormals()
  geos.push(riverbedGeo)
  const riverbed = new Mesh(riverbedGeo, riverbedMat)
  riverbed.name = 'Henesys Riverbed'
  riverbed.receiveShadow = true
  riverbed.castShadow = false
  root.add(riverbed)

  const riverGeo = new BufferGeometry()
  riverGeo.setAttribute('position', new Float32BufferAttribute(rPos, 3))
  riverGeo.setAttribute('uv', new Float32BufferAttribute(rUv, 2))
  riverGeo.setAttribute('aStream', new Float32BufferAttribute(rStream, 4))
  riverGeo.setAttribute('aObstacle', new Float32BufferAttribute(rObs, 2))
  riverGeo.setIndex(rIdx)
  riverGeo.computeVertexNormals()
  geos.push(riverGeo)

  // BOTW 沿流向物理吸收溪流 Shader：翡翠→孔雀青藍 Beer-Lambert 吸收、銳邊雙波岸線、橋墩/岸石 Voronoi 蕾絲浪花、法線 Fresnel 反射與碎鑽星芒
  // 注意 UniformsUtils.merge 會深拷貝欄位，因此於 merge 後直接掛載共享 uniform 參考，確保溪流與河床焦散同步受 paused 與時段控制
  const waterUniforms = UniformsUtils.merge([UniformsLib.fog])
  waterUniforms.time = uSimTime
  waterUniforms.night = uNight
  waterUniforms.uDusk = uDusk
  waterUniforms.uDread = uDread
  waterUniforms.uSunDir = uSunDir
  const water = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: waterUniforms,
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      attribute vec4 aStream;
      attribute vec2 aObstacle;
      varying vec4 vStream;
      varying vec2 vObstacle;
      varying vec3 vWorldPos;
      varying vec3 vViewVec;
      void main() {
        vStream = aStream;
        vObstacle = aObstacle;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vViewVec = cameraPosition - worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <fog_pars_fragment>
      uniform float time;
      uniform float night;
      uniform float uDusk;
      uniform float uDread;
      uniform vec3 uSunDir;
      varying vec4 vStream;
      varying vec2 vObstacle;
      varying vec3 vWorldPos;
      varying vec3 vViewVec;

      float hash21(vec2 p) {
        vec3 v = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
        v += dot(v, v.yzx + 33.33);
        return fract((v.x + v.y) * v.z);
      }
      vec2 hash22(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.xx + p3.yz) * p3.zy);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      vec2 voronoiF1F2(vec2 x, float t) {
        vec2 n = floor(x);
        vec2 f = fract(x);
        float f1 = 8.0;
        float f2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash22(n + g);
            o = 0.5 + 0.42 * sin(t + 6.2831 * o);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < f1) {
              f2 = f1;
              f1 = d;
            } else if (d < f2) {
              f2 = d;
            }
          }
        }
        return vec2(sqrt(f1), sqrt(f2));
      }
      // 沿流向雙層波高場（同時輸出解析高度，供中心差分推算平滑世界空間法線）
      float waveHeight(vec2 streamUv, vec2 worldXz, float t) {
        vec2 uv1 = streamUv * vec2(1.15, 2.30) - vec2(t * 0.92, 0.0);
        float w1 = vnoise(uv1) * 0.55 + 0.14 * sin(streamUv.x * 2.4 - t * 2.1 + streamUv.y * 1.9);
        mat2 rot = mat2(0.86, -0.51, 0.51, 0.86);
        vec2 uv2 = rot * (streamUv * vec2(2.35, 3.85)) - vec2(t * 1.38, t * 0.22);
        float w2 = vnoise(uv2) * 0.34;
        float w3 = 0.11 * sin(worldXz.x * 3.7 - worldXz.y * 2.6 - t * 2.65);
        return w1 + w2 + w3;
      }

      void main() {
        float arcS = vStream.x;
        float signedPos = vStream.y;
        float depth = vStream.z;
        float bridgeAO = vStream.w;
        float obsDist = vObstacle.x;
        float obsWake = vObstacle.y;
        float dPos = max(0.0, depth);

        // 1. 沿 arcS 雙層流向波紋＋解析波浪法線
        vec2 flowUv = vec2(arcS, signedPos);
        float eps = 0.09;
        float hC = waveHeight(flowUv, vWorldPos.xz, time);
        float hX = waveHeight(flowUv + vec2(eps, 0.0), vWorldPos.xz + vec2(eps, 0.0), time);
        float hZ = waveHeight(flowUv + vec2(0.0, eps), vWorldPos.xz + vec2(0.0, eps), time);
        vec2 grad = vec2(hX - hC, hZ - hC) / eps;
        float waveAmp = mix(0.11, 0.22, smoothstep(0.02, 0.45, dPos));
        vec3 N = normalize(vec3(-grad.x * waveAmp, 1.0, -grad.y * waveAmp));

        // 2. Beer-Lambert 物理水深色帶（淺灘翡翠透亮 → 深水孔雀青藍）
        vec3 absorb = exp(-dPos * vec3(2.90, 0.86, 0.58));
        vec3 shallowDay = vec3(0.16, 0.84, 0.72);
        vec3 deepDay = vec3(0.012, 0.26, 0.46);
        vec3 shallowDusk = vec3(0.24, 0.68, 0.62);
        vec3 deepDusk = vec3(0.028, 0.19, 0.36);
        vec3 shallowNight = vec3(0.05, 0.24, 0.34);
        vec3 deepNight = vec3(0.006, 0.06, 0.16);
        vec3 shallowCol = mix(mix(shallowDay, shallowDusk, uDusk), shallowNight, night);
        vec3 deepCol = mix(mix(deepDay, deepDusk, uDusk), deepNight, night);
        float depthBlend = clamp(absorb.g * 0.62 + absorb.r * 0.38, 0.0, 1.0);
        vec3 bodyCol = mix(deepCol, shallowCol, depthBlend);
        bodyCol = mix(bodyCol, vec3(0.08, 0.16, 0.20), uDread * 0.55);

        // 沿流向絲帶微光紋理
        float streak = vnoise(vec2(arcS * 0.85 - time * 1.15, signedPos * 5.2 + hC * 0.9));
        bodyCol += vec3(0.09, 0.22, 0.24) * smoothstep(0.58, 0.88, streak) * (1.0 - night * 0.72);

        // 3. BOTW 銳邊雙波岸線＋橋墩／入水石 Voronoi 蕾絲泡沫
        vec2 vorCell = voronoiF1F2(vec2(arcS * 2.35 - time * 1.55, signedPos * 3.6 + sin(arcS * 1.3) * 0.25), time * 1.4);
        float lace = smoothstep(0.24, 0.03, vorCell.y - vorCell.x);
        float bubbleHole = smoothstep(0.28, 0.58, vorCell.x);
        float vorFoam = clamp(lace * 0.78 + bubbleHole * 0.42, 0.0, 1.0);

        // 岸線外波（緊貼岸邊）與內波（週期輕拍岸線的 BOTW 雙波帶）
        float shoreWave = 0.024 * sin(arcS * 2.2 - time * 2.35) + (hC - 0.5) * 0.055;
        float shoreOuter = 1.0 - smoothstep(0.015, 0.072, dPos + shoreWave * 0.65);
        float innerBandCenter = 0.125 + 0.032 * sin(arcS * 1.55 - time * 2.1);
        float shoreInner = (1.0 - smoothstep(0.012, 0.044, abs(dPos - innerBandCenter + shoreWave)))
          * smoothstep(0.32, 0.62, vorFoam) * smoothstep(0.02, 0.07, dPos);

        // 橋墩與入水岸石撞擊白浪（上游緊湊，下游拉長 V 型 Voronoi 蕾絲尾流）
        float wakeReach = mix(0.34, 0.92, smoothstep(-0.25, 0.85, obsWake));
        float obsMask = 1.0 - smoothstep(0.04, wakeReach, obsDist + (hC - 0.5) * 0.14);
        float upstreamHit = (1.0 - smoothstep(0.02, 0.26, obsDist)) * smoothstep(0.35, -0.45, obsWake);
        float wakeLace = obsMask * smoothstep(0.26, 0.62, vorFoam);
        float obsFoam = clamp(upstreamHit * 0.95 + wakeLace * 0.88, 0.0, 1.0);

        // BOTW 風格銳邊泡沫匯總
        float rawFoam = clamp(shoreOuter * (0.72 + 0.28 * vorFoam) + shoreInner * 0.72 + obsFoam * 0.92, 0.0, 1.0);
        float crispFoam = smoothstep(0.28, 0.62, rawFoam);

        // 4. 波浪法線 Fresnel 天空反射（聯動日／黃昏／夜／dread）
        vec3 V = normalize(vViewVec);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = 0.035 + 0.965 * pow(1.0 - ndotv, 4.0);
        vec3 skyDay = mix(vec3(0.40, 0.79, 0.98), vec3(0.80, 0.95, 1.0), fresnel);
        vec3 skyDusk = mix(vec3(0.96, 0.54, 0.32), vec3(0.66, 0.42, 0.70), 0.38);
        vec3 skyNight = vec3(0.08, 0.17, 0.34);
        vec3 skyRefl = mix(mix(skyDay, skyDusk, uDusk), skyNight, night);
        skyRefl = mix(skyRefl, vec3(0.18, 0.24, 0.30), uDread * 0.65);

        // 5. 逆光陽光碎鑽星芒（橋洞壓暗 AO 下自動收斂）
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        float bridgeShade = mix(1.0, 0.40, bridgeAO);
        float specBroad = pow(max(dot(N, H), 0.0), 88.0);
        float micro1 = vnoise(vec2(arcS * 6.5 - time * 2.8, signedPos * 9.5 + time * 0.6));
        float micro2 = vnoise(vec2(arcS * 11.0 - time * 3.6, signedPos * 14.0 - time * 0.9));
        vec3 Nspark = normalize(N + vec3((micro1 - 0.5) * 0.36, 0.0, (micro2 - 0.5) * 0.36));
        float diamond = pow(max(dot(Nspark, H), 0.0), 280.0) * smoothstep(0.54, 0.88, micro1 * micro2 * 1.9);
        vec3 sunSpecCol = mix(mix(vec3(1.0, 0.97, 0.88), vec3(1.0, 0.72, 0.42), uDusk), vec3(0.58, 0.74, 0.98), night);
        float sunEnergy = mix(mix(1.0, 0.85, uDusk), 0.24, night) * mix(1.0, 0.28, uDread) * (1.0 - bridgeAO * 0.92);

        // 6. 合成水體色彩、橋洞 AO 與物理透明度（淺灘 alpha ≈ 0.14 清晰見底彩石 → 深水 ≈ 0.82）
        vec3 foamDay = vec3(0.93, 0.99, 0.98);
        vec3 foamDusk = vec3(0.98, 0.86, 0.76);
        vec3 foamNight = vec3(0.32, 0.46, 0.64);
        vec3 foamCol = mix(mix(foamDay, foamDusk, uDusk), foamNight, night) * mix(1.0, 0.55, uDread);

        vec3 col = mix(bodyCol, skyRefl, clamp(fresnel * 0.74, 0.0, 0.82));
        col *= bridgeShade;
        col += sunSpecCol * (specBroad * 0.55 + diamond * 2.4) * sunEnergy;
        col = mix(col, foamCol * mix(1.0, 0.68, bridgeAO), crispFoam * 0.90);

        float depthT = 1.0 - exp(-dPos * 3.15);
        float waterAlpha = mix(0.14, 0.82, depthT) * smoothstep(-0.015, 0.03, depth);
        float alpha = clamp(max(waterAlpha, crispFoam * 0.86 * smoothstep(-0.015, 0.02, depth)) + fresnel * 0.12 * smoothstep(0.0, 0.06, dPos), 0.0, 0.94);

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

  // 平滑有機微擾扁圓水蝕石（IcosahedronGeometry(1, 1) + 非均勻變形 + 共用平滑法線 + 底部入水濕潤深色頂點漸層）
  const cobble = new IcosahedronGeometry(1, 1)
  {
    const posAttr = cobble.attributes.position
    const vCount = posAttr.count
    const cColors = new Float32Array(vCount * 3)
    let minVy = Infinity
    let maxVy = -Infinity
    for (let i = 0; i < vCount; i++) {
      let vx = posAttr.getX(i)
      let vy = posAttr.getY(i)
      let vz = posAttr.getZ(i)
      // 有機多頻擾動 + 扁圓水蝕軸向變形（底部略壓平更貼地）
      const organic = 1
        + 0.11 * Math.sin(vx * 4.5 + vy * 3.2) * Math.cos(vz * 4.1 - 0.5)
        + 0.055 * Math.sin((vx - vz) * 6.8 + vy * 5.1)
      vx *= 0.56 * organic
      vy *= (vy < 0 ? 0.30 : 0.36) * organic
      vz *= 0.47 * organic
      posAttr.setXYZ(i, vx, vy, vz)
      if (vy < minVy) minVy = vy
      if (vy > maxVy) maxVy = vy
    }
    const vySpan = Math.max(1e-4, maxVy - minVy)
    for (let i = 0; i < vCount; i++) {
      const h = clamp((posAttr.getY(i) - minVy) / vySpan, 0, 1)
      const dry = smoothstep(0.08, 0.72, h)
      cColors[i * 3] = lerp(0.40, 1.0, dry)
      cColors[i * 3 + 1] = lerp(0.39, 0.99, dry)
      cColors[i * 3 + 2] = lerp(0.38, 0.96, dry)
    }
    cobble.setAttribute('color', new Float32BufferAttribute(cColors, 3))
    // Non-indexed 幾何按共用頂點累加面法線，算出圓潤水蝕平滑法線
    cobble.computeVertexNormals()
    const nAttr = cobble.attributes.normal
    const smoothMap = new Map<string, [number, number, number]>()
    const vKey = (i: number) => `${Math.round(posAttr.getX(i) * 1000)}_${Math.round(posAttr.getY(i) * 1000)}_${Math.round(posAttr.getZ(i) * 1000)}`
    for (let i = 0; i < vCount; i++) {
      const key = vKey(i)
      const acc = smoothMap.get(key)
      if (acc) {
        acc[0] += nAttr.getX(i)
        acc[1] += nAttr.getY(i)
        acc[2] += nAttr.getZ(i)
      } else {
        smoothMap.set(key, [nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i)])
      }
    }
    for (let i = 0; i < vCount; i++) {
      const acc = smoothMap.get(vKey(i))!
      const l = Math.hypot(acc[0], acc[1], acc[2]) || 1
      nAttr.setXYZ(i, acc[0] / l, acc[1] / l, acc[2] / l)
    }
    nAttr.needsUpdate = true
  }
  geos.push(cobble)

  const pebbleMat = mat({
    kind: 'stone-crazy-wall',
    vertexColors: true,
    roughness: 0.52,
    metalness: 0.02,
    tileScale: 1.05,
    albedoStrength: 0.72,
    normalScale: 0.76,
    envMapIntensity: 0.68,
  })
  const pebbles = new InstancedMesh(cobble, pebbleMat, Math.max(1, pebblePlacements.length))
  pebbles.count = 0
  const stonePart = new Object3D()
  const tint = new Color()
  for (let i = 0; i < pebblePlacements.length; i++) {
    const p = pebblePlacements[i]
    stonePart.position.set(p.x, p.y, p.z)
    stonePart.scale.set(p.sx, p.sy, p.sz)
    stonePart.rotation.set(p.rx, p.ry, p.rz)
    stonePart.updateMatrix()
    pebbles.setMatrixAt(pebbles.count, stonePart.matrix)
    pebbles.setColorAt(pebbles.count++, tint.setHex(p.hex))
  }
  pebbles.receiveShadow = true
  root.add(pebbles)

  const sPos: number[] = []
  const sN: number[] = []
  const sUv: number[] = []
  const sIdx: number[] = []
  const bwPos: number[] = []
  const bwN: number[] = []
  const bwUv: number[] = []
  const bwIdx: number[] = []
  // 同一橫截面由前後兩段共用。橋面直接接入村道，橋側拱牆／橋墩與一般村道石砌擋土邊裙共用 bridgeWallMat（stone-crazy-wall）。
  type RoadSection = {
    lx: number; lz: number; rx: number; rz: number
    y: number; bottom: number; skirtL: number; skirtR: number; isBridge: boolean
  }
  let previous: RoadSection | undefined
  // 村道斜跨橋口，只裁掉被石階覆蓋的部分。沿三條切線補上擋土牆，保留原路面坡度。
  function approachSection(a: RoadSection, b: RoadSection, stair: typeof approaches[number]) {
    // 在 CONNECTOR_DECKS 的末端緩衝範圍內接回原村道橫坡，外側石板不變形。
    const blendEnd = (p: Vector3) => stair.along(p.x, p.z) - stair.length * 1.06
    const landing = (p: Vector3) => stair.along(p.x, p.z) - stair.length - stepOverlap / 2
    const cuts = [
      blendEnd, landing,
      (p: Vector3) => stair.across(p.x, p.z) - mouthHalfWidth,
      (p: Vector3) => -stair.across(p.x, p.z) - mouthHalfWidth,
    ]
    type Face = 'top' | 'lip' | 'wall'
    const emit = (polygon: Vector3[], kind: Face) => {
      const pos = kind === 'wall' ? bwPos : sPos, normal = kind === 'wall' ? bwN : sN
      const uv = kind === 'wall' ? bwUv : sUv, idx = kind === 'wall' ? bwIdx : sIdx
      const base = pos.length / 3
      const [p, q, r] = polygon
      const n = q.clone().sub(p).cross(r.clone().sub(p)).normalize()
      for (const v of polygon) {
        pos.push(v.x, v.y, v.z)
        normal.push(n.x, n.y, n.z)
        uv.push(v.x, kind === 'top' ? v.z : v.y)
      }
      for (let i = 2; i < polygon.length; i++) idx.push(base, base + i - 1, base + i)
    }
    const trim = (polygon: Vector3[], kind: Face) => {
      for (const distance of cuts) {
        const outside: Vector3[] = [], inside: Vector3[] = []
        let exit: Vector3 | undefined, enter: Vector3 | undefined
        for (const [i, p] of polygon.entries()) {
          const q = polygon[(i + 1) % polygon.length]
          const u = distance(p), v = distance(q)
          if (u >= 0) outside.push(p)
          if (u <= 0) inside.push(p)
          if (u * v < 0) {
            const intersection = p.clone().lerp(q, u / (u - v))
            // 短橋接到有橫坡的村道，將切口上緣收平，讓兩側也能順接最後一階。
            if (kind === 'top' && distance === landing) {
              const side = Math.abs(stair.across(intersection.x, intersection.z))
              if (side < stepHalfWidth) intersection.y = stair.deckY(stair.length)
            }
            outside.push(intersection)
            inside.push(intersection)
            if (u > 0) enter = intersection
            else exit = intersection
          }
        }
        if (outside.length >= 3) emit(outside, kind)
        if (kind === 'top' && distance !== blendEnd && enter && exit) {
          pushQuad(bwPos, bwN, bwUv, bwIdx, enter.x, enter.y - 0.78, enter.z, exit.x, exit.y - 0.78, exit.z,
            exit.x, exit.y, exit.z, enter.x, enter.y, enter.z)
        }
        polygon = inside
        if (polygon.length < 3) break
      }
    }
    const al = new Vector3(a.lx, a.y, a.lz), bl = new Vector3(b.lx, b.y, b.lz)
    const ar = new Vector3(a.rx, a.y, a.rz), br = new Vector3(b.rx, b.y, b.rz)
    const lipA = al.clone().setY(a.bottom), lipB = bl.clone().setY(b.bottom)
    trim([al, bl, br], 'top')
    trim([al, br, ar], 'top')
    trim([lipA, lipB, bl, al], 'lip')
    trim([al.clone().setY(a.skirtL), bl.clone().setY(b.skirtL), lipB, lipA], 'wall')
  }
  function section(x: number, y: number, z: number, dx: number, dz: number, halfWidth: number, bottom = y - 0.28, isBridge = false) {
    const scale = halfWidth / Math.hypot(dx, dz)
    const lx = x - dz * scale
    const lz = z + dx * scale
    const rx = x + dz * scale
    const rz = z - dx * scale
    const baseSkirt = y - 0.78
    const skirtL = isBridge ? bottom : Math.min(baseSkirt, Math.max(y - 4.5, sampleTerrainMeshY(lx, lz) - 0.14))
    const skirtR = isBridge ? bottom : Math.min(baseSkirt, Math.max(y - 4.5, sampleTerrainMeshY(rx, rz) - 0.14))
    const a = previous
    const b = { lx, lz, rx, rz, y, bottom, skirtL, skirtR, isBridge }
    previous = b
    if (!a) return
    const useWall = isBridge || a.isBridge
    const atSteps = !useWall && approaches.find(c => {
      const sides = [c.across(a.lx, a.lz), c.across(a.rx, a.rz), c.across(lx, lz), c.across(rx, rz)]
      if (Math.min(...sides) >= mouthHalfWidth || Math.max(...sides) <= -mouthHalfWidth) return false
      const ends = [c.along(a.lx, a.lz), c.along(a.rx, a.rz), c.along(lx, lz), c.along(rx, rz)]
      return Math.max(...ends) > 0 && Math.min(...ends) < c.length + stepOverlap / 2
    })
    if (atSteps) approachSection(a, b, atSteps)
    else pushQuad(sPos, sN, sUv, sIdx, a.lx, a.y, a.lz, b.lx, b.y, b.lz, b.rx, b.y, b.rz, a.rx, a.y, a.rz)
    if (useWall) {
      const aL = a.isBridge ? a.bottom : a.skirtL
      const aR = a.isBridge ? a.bottom : a.skirtR
      const bL = b.isBridge ? b.bottom : b.skirtL
      const bR = b.isBridge ? b.bottom : b.skirtR
      pushQuad(bwPos, bwN, bwUv, bwIdx, a.rx, aR, a.rz, b.rx, bR, b.rz, b.lx, bL, b.lz, a.lx, aL, a.lz)
      pushQuad(bwPos, bwN, bwUv, bwIdx, a.lx, aL, a.lz, b.lx, bL, b.lz, b.lx, b.y, b.lz, a.lx, a.y, a.lz)
      pushQuad(bwPos, bwN, bwUv, bwIdx, a.rx, a.y, a.rz, b.rx, b.y, b.rz, b.rx, bR, b.rz, a.rx, aR, a.rz)
    } else {
      // 保留 5cm 石板邊唇（flagstone），下方接石砌擋土邊裙（curb skirt，向下延伸 ≥ 0.78m 深埋地形，套用 bridgeWallMat）
      if (!atSteps) {
        pushQuad(sPos, sN, sUv, sIdx, a.lx, a.bottom, a.lz, b.lx, b.bottom, b.lz, b.lx, b.y, b.lz, a.lx, a.y, a.lz)
        pushQuad(bwPos, bwN, bwUv, bwIdx, a.lx, a.skirtL, a.lz, b.lx, b.skirtL, b.lz, b.lx, b.bottom, b.lz, a.lx, a.bottom, a.lz)
      }
      pushQuad(sPos, sN, sUv, sIdx, a.rx, a.y, a.rz, b.rx, b.y, b.rz, b.rx, b.bottom, b.rz, a.rx, a.bottom, a.rz)
      pushQuad(bwPos, bwN, bwUv, bwIdx, a.rx, a.bottom, a.rz, b.rx, b.bottom, b.rz, b.rx, b.skirtR, b.rz, a.rx, a.skirtR, a.rz)
      pushQuad(bwPos, bwN, bwUv, bwIdx, a.rx, a.skirtR, a.rz, b.rx, b.skirtR, b.rz, b.lx, b.skirtL, b.lz, a.lx, a.skirtL, a.lz)
    }
  }
  function path(sections: typeof westWing) {
    for (const { x, z, dx, dz } of sections) {
      const top = sampleRoadTopY(x, z)
      section(x, top, z, dx, dz, PATH_HALF_WIDTH, top - 0.05)
    }
  }
  function bridgeDeck(b: HenesysBridgeSpec) {
    for (let i = 0; i <= 44; i++) {
      const u = i / 22 - 1
      // 拱腹與路面共用橫截面，拱腳埋入河床，保留中心流水通道。
      // 拱線平滑收至橋台（舊版 u=±1 底面跳回路面下 .28、下一段直墜河床，
      // 橋端形成陡峭楔形接縫）；橋端底面落河床，與村道橫截面間即橋台面。
      const top = bridgeDeckY(b, u) + DECK_OFFSET
      const spring = HENESYS_RIVER_BED_Y - 0.08
      const arch = Math.sqrt(Math.max(0, 1 - (u / 0.96) ** 2)) ** 0.75
      const bottom = lerp(spring, top - b.deckThick, arch)
      section(b.cx + b.dx * u * b.halfSpan, top, b.cz + b.dz * u * b.halfSpan, b.dx, b.dz, b.halfW, bottom, true)
    }
  }
  path(westWing)
  section(park.x + Math.sin(front) * 5.5, park.y + 0.032, park.z + Math.cos(front) * 5.5, -Math.sin(front), -Math.cos(front), PARK_HALF_WIDTH, park.y + 0.032 - 0.05)
  previous = undefined
  section(park.x + Math.sin(back) * 5.4, park.y + 0.032, park.z + Math.cos(back) * 5.4, Math.sin(back), Math.cos(back), 1.1, park.y + 0.032 - 0.05)
  bridgeDeck(HENESYS_BRIDGES.west)
  path(roadSections(24, 42))
  bridgeDeck(HENESYS_BRIDGES.east)
  path(eastWing)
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

  const bridgeWallGeo = new BufferGeometry()
  bridgeWallGeo.setAttribute('position', new Float32BufferAttribute(bwPos, 3))
  bridgeWallGeo.setAttribute('normal', new Float32BufferAttribute(bwN, 3))
  bridgeWallGeo.setAttribute('uv', new Float32BufferAttribute(bwUv, 2))
  bridgeWallGeo.setIndex(bwIdx)
  geos.push(bridgeWallGeo)
  const bridgeWalls = new Mesh(bridgeWallGeo, bridgeWallMat)
  bridgeWalls.name = 'Henesys Bridge Walls'
  bridgeWalls.castShadow = true
  bridgeWalls.receiveShadow = true
  bridgeWalls.frustumCulled = false
  root.add(bridgeWalls)

  // 道路整坡會把實際草地網格壓到地形取樣值以下。石梯共用一個深埋的實心基座，
  // 僅封外表面，每對踏面間只留一片垂直踢面。
  const w = stairHalfW
  let bottom = Infinity
  for (const z of [stairBack, ...timberStairs.map(s => s.front)]) {
    for (const side of [-w, w]) {
      const xz = localToWorld2D(timber, doorOffsetX + side, z)
      bottom = Math.min(bottom, sampleHenesysGroundY(...xz), sampleTerrainMeshY(...xz))
    }
  }
  bottom -= 0.25
  const stairs: [number[], number[], number[], number[]] = [[], [], [], []]
  pushQuad(...stairs, w, bottom, stairBack, -w, bottom, stairBack, -w, landingY, stairBack, w, landingY, stairBack)
  for (const [i, { back: a, front: b, left: l, right: r }] of timberStairs.entries()) {
    const next = timberStairs[i + 1]
    pushQuad(...stairs, -w, l, b, w, r, b, w, r, a, -w, l, a)
    pushQuad(...stairs, -w, next?.left ?? bottom, b, w, next?.right ?? bottom, b, w, r, b, -w, l, b)
    pushQuad(...stairs, -w, bottom, a, -w, bottom, b, -w, l, b, -w, l, a)
    pushQuad(...stairs, w, bottom, b, w, bottom, a, w, r, a, w, r, b)
    pushQuad(...stairs, -w, bottom, a, w, bottom, a, w, bottom, b, -w, bottom, b)
  }
  const stairGeo = new BufferGeometry()
  stairGeo.setAttribute('position', new Float32BufferAttribute(stairs[0], 3))
  stairGeo.setAttribute('normal', new Float32BufferAttribute(stairs[1], 3))
  stairGeo.setAttribute('uv', new Float32BufferAttribute(stairs[2], 2))
  stairGeo.setIndex(stairs[3])
  geos.push(stairGeo)
  const stairMesh = new Mesh(stairGeo, bridgeMat)
  stairMesh.name = 'HalfTimber Stone Stairs'
  stairMesh.position.set(stairX, 0, stairZ)
  stairMesh.rotation.y = timber.yaw
  stairMesh.castShadow = stairMesh.receiveShadow = true
  root.add(stairMesh)

  const stepPos: number[] = []
  const stepN: number[] = []
  const stepUv: number[] = []
  const stepIdx: number[] = []
  const face = (a: Vector3, b: Vector3, c: Vector3, d: Vector3) =>
    pushQuad(stepPos, stepN, stepUv, stepIdx, a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z)
  for (const { route, length, along, deckY, point } of approaches) {
    const centers = Array.from({ length: 5 }, (_, i) => {
      const [x, , z] = route.pose(i / 4)
      return along(x, z)
    })
    for (const [i, center] of centers.entries()) {
      const back = i === 0 ? -stepOverlap : (centers[i - 1] + center) / 2
      const front = (i === centers.length - 1 ? length : (center + centers[i + 1]) / 2) + stepOverlap
      // 每級中心貼合坡道，兩端留下小踢面。向上階底下搭接 2 cm，錯開側面避免共面。
      const top = (s: number) => deckY(s) + (center - s) * 0.04
      const w = stepHalfWidth - i * 0.002
      const corners = [
        point(front, -w, top(front)), point(front, w, top(front)),
        point(back, w, top(back)), point(back, -w, top(back)),
      ] as const
      let base = Infinity
      for (const s of [back, front]) {
        // 北崖中段可能比兩角更低，沿底邊每隔約 9 cm 取樣。
        for (let j = 0; j <= 16; j++) {
          const { x, y, z } = point(s, lerp(-w, w, j / 16), top(s))
          base = Math.min(base, y, sampleHenesysGroundY(x, z), sampleTerrainMeshY(x, z))
        }
      }
      const foot = corners.map(p => p.clone().setY(base - 0.25))
      face(...corners)
      face(foot[3], foot[2], foot[1], foot[0])
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4
        face(foot[j], foot[k], corners[k], corners[j])
      }
    }
  }
  const stepGeo = new BufferGeometry()
  stepGeo.setAttribute('position', new Float32BufferAttribute(stepPos, 3))
  stepGeo.setAttribute('normal', new Float32BufferAttribute(stepN, 3))
  stepGeo.setAttribute('uv', new Float32BufferAttribute(stepUv, 2))
  stepGeo.setIndex(stepIdx)
  geos.push(stepGeo)
  const steps = new Mesh(stepGeo, bridgeMat)
  steps.name = 'Henesys Connector Stone Stairs'
  steps.castShadow = true
  steps.receiveShadow = true
  root.add(steps)

  let prevT: number | null = null
  let simTime = 0

  return {
    update(t: number, paused = false, sunDir?: { x: number; y: number; z: number }, dusk?: number, dread?: number) {
      if (Number.isFinite(t)) {
        if (prevT === null) {
          prevT = t
          if (!paused) simTime = t
        } else {
          const dt = Math.max(0, Math.min(0.25, t - prevT))
          prevT = t
          if (!paused) simTime += dt
        }
        uSimTime.value = simTime
      }
      if (sunDir) {
        uSunDir.value.set(sunDir.x, sunDir.y, sunDir.z)
        if (uSunDir.value.lengthSq() > 1e-6) uSunDir.value.normalize()
        else uSunDir.value.set(5, 12, 5).normalize()
      }
      if (dusk !== undefined && Number.isFinite(dusk)) uDusk.value = clamp(dusk, 0, 1)
      if (dread !== undefined && Number.isFinite(dread)) uDread.value = clamp(dread, 0, 1)
    },
    setNight(dark: boolean) {
      uNight.value = Number(dark)
    },
    dispose() {
      root.removeFromParent()
      pebbles.dispose()
      water.dispose()
      heightTex.dispose()
      for (const geo of geos) geo.dispose()
      for (const item of mats) if (!pbrMats.has(item)) item.dispose()
    },
  }
}
