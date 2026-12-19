import {
  BufferGeometry,
  ClampToEdgeWrapping,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  type Material,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three'
import leafAUrl from '../assets/pbr/leaf-cluster-a.webp?url'
import leafBUrl from '../assets/pbr/leaf-cluster-b.webp?url'
import grassUrl from '../assets/pbr/grass-tuft.webp?url'
import flowerUrl from '../assets/pbr/flower-tuft.webp?url'
import { MEADOW_TREES } from './forestHenesysRiver'
import { northWallZ } from './forestHenesysWorld'
import { ancientCrownClearance, treeHouseClearance } from './forestTrees'
import type { AncientCrownPuff, AncientCrownSpecs } from './forestTrees'

export type QualityTier = 'high' | 'mid' | 'low'

export interface FoliageUpgradeFrame {
  t: number
  paused: boolean
  storm: number
  gust: number
  sunDir?: Vector3
  sunColor?: Color
  sunIntensity: number
  night: number // 0..1
  dusk: number // 0..1
  overcast: number // 0..1
  dread: number // 0..1
  henesysVisible: boolean
  cabinVisible: boolean
  forestVisible: boolean
}

export type FoliageFrame = FoliageUpgradeFrame

export interface FoliageUpgradeOptions {
  tier: QualityTier
  ancientCrowns?: AncientCrownSpecs
  maxAnisotropy?: number
  onTextureLoad?: () => void
  /** 是否建構已由 forestHenesysNature.ts 接管的南側弓箭手村群組；預設 false 以回收 2,500+ 閒置實例顯存與啟動計算。 */
  enableHenesys?: boolean
}

export interface FoliageUpgradeHandle {
  update(frame: FoliageUpgradeFrame): void
  setTier(tier: QualityTier): void
  dispose(): void
}

const { PI, sin, cos, abs, max, min, hypot, floor, sqrt, atan2, tan, round } = Math
const TAU = PI * 2
const DEG = PI / 180

// ============================================================================
// 1. 地形／河道／建築／路線常數（12 棵小樹樹冠座標直接匯入 forestHenesysRiver.ts 的 MEADOW_TREES）
// ============================================================================

const RIVER_Y = -4.75
const TERRAIN_W = 64
const Z_MIN = 1.5
const Z_MAX = 36.0
const NORTH_END = 5.5
const RIVER_BED_Y = -5.65
const NORTH_DIP_Y = -11.5
const TERRAIN_SEGS_X = 68
const TERRAIN_SEGS_Z = 48

type BuildingFootprint = {
  readonly name: string
  readonly x: number
  readonly z: number
  readonly r: number
  readonly bottom: number
}

const BUILDINGS: readonly BuildingFootprint[] = [
  { name: 'cabin', x: 0.0, z: 5.55, r: 4.2, bottom: -2.0 },
  { name: 'clock', x: -5.6, z: 2.5, r: 0.9, bottom: -2.0 },
  { name: 'park', x: -11.4, z: 10.6, r: 4.2, bottom: -2.58 },
  { name: 'weaponShop', x: 9.8, z: 9.4, r: 2.9, bottom: -2.38 },
  { name: 'windmill', x: -7.2, z: 20.6, r: 3.0, bottom: -0.98 },
  { name: 'orange', x: 2.4, z: 20.8, r: 2.0, bottom: -1.18 },
  { name: 'yellow', x: -16.8, z: 18.2, r: 2.0, bottom: -1.78 },
  { name: 'blue', x: 15.2, z: 12.8, r: 2.0, bottom: -1.78 },
  { name: 'halfTimber', x: 11.4, z: 19.6, r: 2.0, bottom: -1.38 },
]

const ANCIENT_TREES_SOUTH: readonly (readonly [number, number])[] = [
  [21, 7], [-20, 8], [23, 15], [-24, 14], [19, 25], [-24, 21], [22, 18],
  [15, 24], [-12, 29], [-16, 29], [8, 29], [26, 9], [-25, 8], [-26, 23],
]

const RIVER_PTS: readonly (readonly [number, number])[] = [
  [1.0, -15.6],
  [4.0, -13.0],
  [9.0, -7.5],
  [14.0, -0.5],
  [19.0, 6.2],
  [26.0, 4.0],
  [35.0, 1.0],
  [38.0, -0.1],
]

const RIVER_SLOPES: readonly number[] = RIVER_PTS.map((_, i) => {
  if (i === 0) return (RIVER_PTS[1][1] - RIVER_PTS[0][1]) / (RIVER_PTS[1][0] - RIVER_PTS[0][0])
  const last = RIVER_PTS.length - 1
  if (i === last) return (RIVER_PTS[last][1] - RIVER_PTS[last - 1][1]) / (RIVER_PTS[last][0] - RIVER_PTS[last - 1][0])
  const s0 = (RIVER_PTS[i][1] - RIVER_PTS[i - 1][1]) / (RIVER_PTS[i][0] - RIVER_PTS[i - 1][0])
  const s1 = (RIVER_PTS[i + 1][1] - RIVER_PTS[i][1]) / (RIVER_PTS[i + 1][0] - RIVER_PTS[i][0])
  return 0.5 * (s0 + s1)
})

const PARK_X = -11.4
const PARK_Y = -1.0
const PARK_Z = 10.6
const PARK_YAW = 2.303
const DRAIN_TILT = 0.14

// 7 座灰石環橋圓台 [x, y, z, radius]
const LANDINGS: readonly (readonly [number, number, number, number])[] = [
  [-4.2844, -1.55, 2.2551, 0.55],
  [-15.0240, -0.20, 16.3148, 0.81],
  [-5.9706, 0.60, 17.1420, 0.925],
  [2.2004, 0.40, 18.0646, 1.04],
  [10.2548, 0.20, 17.1752, 0.90],
  [13.3045, -0.20, 11.2477, 0.85],
  [7.3011, -1.15, 6.9175, 0.90],
]

type Pose5 = readonly [number, number, number, number, number]

// 弓箭手村環線眼位點（對應 forestHenesysPaths.ts，用於精確重現橋面、34 根橋墩與公園眼位淨空）
const HENESYS_POSES: readonly Pose5[] = [
  [-0.88, -0.33, 1.28, -1.571, -0.14],
  [-1.42, -0.33, 1.28, -1.67, -0.13],
  [-1.80, -0.33, 1.355, -1.94, -0.12],
  [-2.40, -0.31, 1.56, -1.916, -0.10],
  [-3.10, -0.26, 1.905, -1.82, -0.09],
  [-3.40, -0.23, 2.04, -1.97, -0.12],
  [-3.68, -0.20, 2.25, -1.70, -0.14],
  [-3.89, -0.16, 2.61, -2.56, -0.12],
  [-4.04, -0.12, 2.99, -2.79, -0.10],
  [-4.20, -0.07, 3.45, -2.72, -0.08],
  [-4.55, 0, 4.05, -2.54, -0.07],
  [-5.21, 0.11, 4.74, -2.36, -0.06],
  // 12–26 邱比特公園拱門與池畔踏石
  [-6.417190, 0.265, 6.120982, -2.303, -0.08],
  [-7.569929, 0.394, 7.157173, -2.303, -0.08],
  [-8.276447, 0.47, 7.792257, -2.303, -0.08],
  [-9.027587, 0.423, 8.467453, -2.303, -0.08],
  [-9.362254, 0.423, 8.768282, -2.303, -0.08],
  [-9.901438, 0.40, 9.252952, -2.303, 0.16],
  [-10.120831, 0.40, 9.450163, -2.303, 0.10],
  [-9.896627, 0.40, 9.894046, -3.85, 0.08],
  [-9.694065, 0.40, 10.478400, -3.53, 0.04],
  [-9.691469, 0.40, 11.094592, -3.23, -0.05],
  [-9.870956, 0.40, 11.672765, -3.00, -0.09],
  [-10.179716, 0.40, 12.152001, -2.98, -0.13],
  [-10.367352, 0.40, 12.683714, -3.39, -0.08],
  [-10.189233, 0.40, 13.128684, -3.79, -0.06],
  [-9.583062, 0.405, 13.713284, -3.90, -0.05],
  // 27–39 公園側門向西至黃菇屋
  [-9.20, 0.545, 14.48, -3.29, -0.03],
  [-9.43, 0.665, 15.13, -2.44, -0.03],
  [-10.16, 0.775, 15.44, -1.78, -0.03],
  [-11.10, 0.935, 15.42, -1.56, -0.03],
  [-12.30, 1.07, 15.23, -1.68, -0.03],
  [-13.50, 1.18, 15.21, -1.93, -0.04],
  [-14.41, 1.20, 15.48, -2.20, -0.05],
  [-14.92, 1.20, 16.16, -2.386, -0.08],
  [-14.30, 1.20, 16.97, -3.89, -0.05],
  [-13.54, 1.22, 17.48, -4.20, -0.04],
  [-12.73, 1.32, 17.67, -4.74, 0.02],
  [-11.50, 1.49, 17.50, -4.91, 0.10],
  [-10.15, 1.62, 17.41, -4.79, 0.17],
  // 40–54 黃菇風車與雙喇叭屋
  [-8.74, 1.67, 16.95, -5.35, 0.18],
  [-7.94, 1.71, 15.91, -4.84, 0.24],
  [-7.12, 1.78, 15.26, -3.58, 0.32],
  [-6.42, 1.88, 15.59, -3.07, 0.34],
  [-5.92, 1.98, 16.47, -3.64, 0.26],
  [-5.34, 2, 17.22, -4.23, 0.11],
  [-4.40, 1.97, 16.98, -5.17, 0.08],
  [-3.80, 1.92, 15.95, -4.87, 0.12],
  [-1.60, 1.80, 15.28, -4.32, 0.10],
  [0.20, 1.80, 15.32, -4.08, 0.10],
  [1.20, 1.80, 15.58, -3.75, 0.08],
  [1.85, 1.80, 16.10, -3.258, 0.01],
  [2.18, 1.80, 17.24, -3.45, 0.05],
  [2.96, 1.80, 17.87, -4.25, 0.05],
  [4.64, 1.78, 17.96, -4.63, 0.04],
  // 55–64 半木屋與天藍屋
  [6.62, 1.68, 17.48, -4.54, 0.03],
  [8.43, 1.60, 17.10, -3.92, 0.01],
  [10.13, 1.60, 16.98, -3.78, -0.06],
  [11.24, 1.60, 16.25, -5.03, -0.04],
  [11.38, 1.51, 15.28, -6.05, -0.02],
  [11.32, 1.39, 14.23, -5.75, -0.02],
  [11.68, 1.27, 12.92, -5.02, -0.02],
  [12.32, 1.20, 12.00, -4.48, -0.03],
  [13.05, 1.20, 11.31, -4.35, -0.06],
  [13.62, 1.20, 10.45, -5.69, -0.02],
  // 65–73 武器商店外側
  [13.90, 1.05, 9.19, -6.48, 0],
  [13.72, 0.86, 7.68, -6.94, 0],
  [12.85, 0.64, 6.15, -7.32, 0],
  [11.54, 0.45, 5.29, -7.98, 0],
  [10.52, 0.34, 5.19, -8.53, 0],
  [9.48, 0.25, 5.46, -9.38, 0.03],
  [8.45, 0.25, 6.04, -9.43, 0.04],
  [7.72, 0.25, 6.49, -8.88, 0.03],
  [7.1281, 0.25, 6.6626, -7.96, 0.02],
  // 74–85 右線回門廊
  [6.46, 0.25, 6.22, -7.38, 0.08],
  [5.89, 0.19, 5.79, -7.109, 0.10],
  [5.16, 0.06, 5.09, -7.105, 0.09],
  [4.66, -0.02, 4.32, -6.785, -0.05],
  [4.24, -0.10, 3.42, -6.765, -0.06],
  [3.89, -0.16, 2.77, -6.805, -0.08],
  [3.57, -0.21, 2.26, -6.925, -0.08],
  [3.10, -0.26, 1.905, -7.385, -0.09],
  [2.40, -0.31, 1.56, -7.465, -0.10],
  [1.80, -0.33, 1.355, -7.485, -0.12],
  [1.42, -0.33, 1.28, -7.755, -0.13],
  [0.88, -0.33, 1.28, -PI * 2.5, -0.14],
]

const BRIDGE_ENTRY_SECTIONS = [
  [1.66, 1.170, 1.66, 1.775, -1.724],
  [2.40, 1.170, 2.40, 1.960, -1.710],
  [2.83, 1.170, 2.60, 2.130, -1.687],
] as const

// 東側兩座灰石階梯支橋的 4 根落谷支撐短柱 XZ（與 forestHenesysPaths.ts 一致）
const CONNECTOR_POST_XZ: readonly (readonly [number, number])[] = [
  [10.9833 + -0.42 * -0.0679 + -0.48 * -0.9977, 4.5777 + -0.42 * 0.9977 + -0.48 * -0.0679],
  [10.9833 + -0.42 * -0.0679 + 0.48 * -0.9977, 4.5777 + -0.42 * 0.9977 + 0.48 * -0.0679],
  [8.2442 + -0.48 * 0.5239 + -0.46 * -0.8518, 5.3595 + -0.48 * 0.8518 + -0.46 * 0.5239],
  [8.2442 + -0.48 * 0.5239 + 0.46 * -0.8518, 5.3595 + -0.48 * 0.8518 + 0.46 * 0.5239],
]

// ============================================================================
// 2. 確定性 PRNG、幾何數學、離散 68×48 地形網格與灰石橋淨空模型
// ============================================================================

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function smooth(x: number, a: number, b: number): number {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

function riverSample(z: number): [number, number] {
  const last = RIVER_PTS.length - 1
  if (z <= RIVER_PTS[0][0]) return [RIVER_PTS[0][1] + RIVER_SLOPES[0] * (z - RIVER_PTS[0][0]), RIVER_SLOPES[0]]
  if (z >= RIVER_PTS[last][0]) return [RIVER_PTS[last][1] + RIVER_SLOPES[last] * (z - RIVER_PTS[last][0]), RIVER_SLOPES[last]]
  let i = 0
  while (i < last - 1 && z > RIVER_PTS[i + 1][0]) i++
  const [z0, x0] = RIVER_PTS[i]
  const [z1, x1] = RIVER_PTS[i + 1]
  const dz = z1 - z0
  const t = (z - z0) / dz
  const t2 = t * t
  const t3 = t2 * t
  const m0 = RIVER_SLOPES[i] * dz
  const m1 = RIVER_SLOPES[i + 1] * dz
  const x = (2 * t3 - 3 * t2 + 1) * x0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * x1 + (t3 - t2) * m1
  const dx = ((6 * t2 - 6 * t) * x0 + (3 * t2 - 4 * t + 1) * m0 + (-6 * t2 + 6 * t) * x1 + (3 * t2 - 2 * t) * m1) / dz
  return [x, dx]
}

function riverHalfW(z: number): number {
  return 2.38 + 0.78 * smooth(z, 4, 34) + 0.16 * sin(z * 0.37 + 0.8) + 0.08 * cos(z * 0.71)
}

function riverOffset(x: number, z: number): [number, number, number] {
  const [cx, dx] = riverSample(z)
  const sec = hypot(1, dx)
  return [(x - cx) / sec, riverHalfW(z), sec]
}

function landHeight(x: number, z: number): number {
  const [sd, hw] = riverOffset(x, z)
  const dist = abs(sd)
  const roll =
    0.28 * sin(x * 0.21 + z * 0.17 + 0.4) +
    0.16 * cos(x * 0.34 - z * 0.26 - 0.9) +
    0.07 * sin(x * 0.53 + z * 0.48)
  const outerX = smooth(abs(x), 18.8, 31.2)
  const outerZ = smooth(z, 24.8, 35.5)
  const outer = 1 - (1 - outerX) * (1 - outerZ)
  const valleyMask = smooth(dist, hw * 1.15, hw * 3.15)
  const hill = outer * valleyMask * (2.4 + 0.9 * (0.5 + 0.5 * sin(x * 0.18 - z * 0.22 + 0.7)))
  let h = -4.3 + roll + hill

  for (const b of BUILDINGS) {
    const d = hypot(x - b.x, z - b.z)
    if (d < b.r + 3.2) {
      const w = 1 - smooth(d, b.r + 0.6, b.r + 3.2)
      const cap = min(-3.85, b.bottom - 1.75)
      if (h > cap) h = MathUtils.lerp(h, cap, w)
    }
  }

  const bed = 1 - smooth(dist, hw * 0.22, hw * 1.18)
  const bedY = RIVER_BED_Y + 0.07 * sin(x * 0.7 + z * 0.5)
  return MathUtils.lerp(h, bedY, bed)
}

function continuousTerrainY(x: number, z: number): number {
  return MathUtils.lerp(NORTH_DIP_Y, landHeight(x, z), smooth(z, Z_MIN, NORTH_END))
}

/**
 * 預先計算與 forestHenesysRiver.ts `PlaneGeometry(64, 34.5, 68, 48)` 完全一致的
 * (69 × 49) 頂點高度網格，並依 PlaneGeometry 對角線剖分 (u + v <= 1) 執行精確重心插值。
 */
function buildTerrainGrid() {
  const cols = TERRAIN_SEGS_X + 1
  const rows = TERRAIN_SEGS_Z + 1
  const heights = new Float32Array(cols * rows)
  const stepX = TERRAIN_W / TERRAIN_SEGS_X
  const stepZ = (Z_MAX - Z_MIN) / TERRAIN_SEGS_Z

  for (let iy = 0; iy < rows; iy++) {
    const z = Z_MIN + iy * stepZ
    for (let ix = 0; ix < cols; ix++) {
      const x = -TERRAIN_W * 0.5 + ix * stepX
      heights[iy * cols + ix] = continuousTerrainY(x, z)
    }
  }

  const meshTerrainY = (x: number, z: number): number => {
    const fx = MathUtils.clamp((x + TERRAIN_W * 0.5) / stepX, 0, TERRAIN_SEGS_X - 1e-6)
    const fz = MathUtils.clamp((z - Z_MIN) / stepZ, 0, TERRAIN_SEGS_Z - 1e-6)
    const ix = floor(fx)
    const iz = floor(fz)
    const u = fx - ix
    const v = fz - iz
    const yA = heights[iz * cols + ix]
    const yD = heights[iz * cols + ix + 1]
    const yB = heights[(iz + 1) * cols + ix]
    const yC = heights[(iz + 1) * cols + ix + 1]
    // PlaneGeometry 索引剖分為 (a, b, d) 與 (b, c, d)
    if (u + v <= 1) {
      return yA * (1 - u - v) + yD * u + yB * v
    }
    return yC * (u + v - 1) + yB * (1 - u) + yD * (1 - v)
  }

  const meshTerrainNormal = (x: number, z: number): [number, number, number] => {
    const fx = MathUtils.clamp((x + TERRAIN_W * 0.5) / stepX, 0, TERRAIN_SEGS_X - 1e-6)
    const fz = MathUtils.clamp((z - Z_MIN) / stepZ, 0, TERRAIN_SEGS_Z - 1e-6)
    const ix = floor(fx)
    const iz = floor(fz)
    const u = fx - ix
    const v = fz - iz
    const yA = heights[iz * cols + ix]
    const yD = heights[iz * cols + ix + 1]
    const yB = heights[(iz + 1) * cols + ix]
    const yC = heights[(iz + 1) * cols + ix + 1]
    let dydx: number
    let dydz: number
    if (u + v <= 1) {
      dydx = (yD - yA) / stepX
      dydz = (yB - yA) / stepZ
    } else {
      dydx = (yC - yB) / stepX
      dydz = (yC - yD) / stepZ
    }
    const nx = -dydx
    const ny = 1
    const nz = -dydz
    const inv = 1 / max(1e-6, hypot(nx, ny, nz))
    return [nx * inv, ny * inv, nz * inv]
  }

  return { meshTerrainY, meshTerrainNormal }
}

function localToWorldXZ(cx: number, cz: number, yaw: number, lx: number, lz: number): [number, number] {
  const c = cos(yaw)
  const s = sin(yaw)
  return [cx + lx * c + lz * s, cz - lx * s + lz * c]
}

function computeCupidDrainSplashes(): readonly [readonly [number, number], readonly [number, number]] {
  const cosT = cos(DRAIN_TILT)
  const sinT = sin(DRAIN_TILT)
  const make = (side: -1 | 1): readonly [number, number] => {
    const oy = side * 0.5
    const co = cos(oy)
    const so = sin(oy)
    const endY = -0.872 - 0.885 * cosT
    const endZ = 0.269 + 0.885 * sinT
    const endWorldY = PARK_Y - 0.94 + endY
    const dropDist = (endWorldY - RIVER_Y) / cosT
    const lz = endZ + dropDist * sinT
    const px = side * 2.15 + lz * so
    const pz = 2.73 + lz * co
    return localToWorldXZ(PARK_X, PARK_Z, PARK_YAW, px, pz)
  }
  return [make(1), make(-1)]
}

function buildRoute(keys: readonly Pose5[]) {
  const at = [0]
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]
    const b = keys[i]
    at.push(at[i - 1] + hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + abs(b[3] - a[3]) * 0.5)
  }
  const last = keys.length - 1
  const length = at[last]
  const slope = (i: number, axis: number) =>
    i === 0 || i === last ? 0 : (keys[i + 1][axis] - keys[i - 1][axis]) / (at[i + 1] - at[i - 1])
  return {
    length,
    progressOf: (index: number) => at[index] / length,
    pose(progress: number): [number, number, number] {
      const d = progress * length
      let i = 0
      while (i < last - 1 && d > at[i + 1]) i++
      const span = at[i + 1] - at[i]
      const t = (d - at[i]) / span
      const ease = t * t * (3 - 2 * t)
      const evalAxis = (axis: number) =>
        keys[i][axis] +
        (keys[i + 1][axis] - keys[i][axis]) * ease +
        span * t * (1 - t) * ((1 - t) * slope(i, axis) - t * slope(i + 1, axis))
      return [evalAxis(0), evalAxis(1), evalAxis(2)]
    },
  }
}

interface BridgeSpatialData {
  deckPoints: readonly (readonly [number, number, number])[]
  pierFootprints: readonly (readonly [number, number])[]
}

/**
 * 精確重現 forestHenesysPaths.ts 灰石環橋中心排點與 34 根橋墩柱腳 (+ 4 根支橋柱腳)。
 */
function computeBridgeSpatialData(): BridgeSpatialData {
  const loop = buildRoute(HENESYS_POSES)
  const deckPoints: [number, number, number][] = []
  const pierFootprints: [number, number][] = []
  const point = (u: number): Vector3 => {
    const [x, y, z] = loop.pose(u)
    return new Vector3(x, y - 1.4, z)
  }
  const across = ([a, b]: readonly [Vector3, Vector3], t: number): Vector3 => a.clone().lerp(b, t)

  for (const [start, end] of [
    [4, 15],
    [26, 81],
  ] as const) {
    const left = start === 4
    const first = loop.progressOf(start)
    const last = loop.progressOf(end)
    const slices = Math.ceil(((last - first) * loop.length) / 0.04)
    const step = (last - first) / slices
    const distance = [0]
    let prev = point(first)
    for (let i = 1; i <= slices; i++) {
      const p = point(first + i * step)
      distance.push(distance[i - 1] + p.distanceTo(prev))
      prev = p
    }
    const length = distance[slices]
    const rows = round(length / 0.32)
    const centers: Vector3[] = []
    let k = 1
    for (let i = 0; i <= rows; i++) {
      const s = (length * i) / rows
      while (k < slices && distance[k] < s) k++
      const u = first + step * (k - 1 + (s - distance[k - 1]) / max(1e-6, distance[k] - distance[k - 1]))
      centers.push(point(u))
    }

    const sections: [Vector3, Vector3][] = centers.map((p, i) => {
      const dir = centers[min(rows, i + 3)].clone().sub(centers[max(0, i - 3)])
      const side = new Vector3(dir.z, 0, -dir.x).setLength(0.7)
      return [p.clone().sub(side), p.clone().add(side)]
    })
    const sign = left ? -1 : 1
    const porch: [Vector3, Vector3][] = BRIDGE_ENTRY_SECTIONS.map(([ax, az, bx, bz, y]) => [
      new Vector3(sign * ax, y, az),
      new Vector3(sign * bx, y, bz),
    ])
    if (left) {
      sections[0] = [new Vector3(-3.3991, -1.66, 1.2721), new Vector3(-2.8009, -1.66, 2.5379)]
      sections.unshift(...porch)
    } else {
      sections[rows] = [new Vector3(3.4559, -1.66, 1.3022), new Vector3(2.7441, -1.66, 2.5078)]
      sections.push(...porch.reverse())
    }

    for (const [a, b] of sections) {
      deckPoints.push([(a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5])
    }

    const count = sections.length - 1
    const startPier = left ? porch.length + 2 : 3
    const endPier = left ? count - 3 : rows - 2
    const spans = round((((endPier - startPier) * length) / rows) / 4.8)
    const piers = Array.from({ length: spans + 1 }, (_, i) => startPier + round(((endPier - startPier) * i) / spans))
    for (const i of piers) {
      for (const t of [0.19, 0.81]) {
        const p = across(sections[i], t)
        pierFootprints.push([p.x, p.z])
      }
    }
  }

  for (const [cx, cz] of CONNECTOR_POST_XZ) {
    pierFootprints.push([cx, cz])
  }

  return { deckPoints, pierFootprints }
}

function minDist3DToPoints(
  x: number,
  y: number,
  z: number,
  pts: readonly (readonly [number, number, number])[],
): number {
  let bestSq = Infinity
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const dx = x - p[0]
    const dy = y - p[1]
    const dz = z - p[2]
    const d2 = dx * dx + dy * dy + dz * dz
    if (d2 < bestSq) bestSq = d2
  }
  return sqrt(bestSq)
}

function pointSegDist2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax
  const vz = bz - az
  const len2 = vx * vx + vz * vz
  const t = len2 > 1e-6 ? MathUtils.clamp(((px - ax) * vx + (pz - az) * vz) / len2, 0, 1) : 0
  return hypot(px - (ax + vx * t), pz - (az + vz * t))
}

function pointSegDist3D(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  const vx = bx - ax
  const vy = by - ay
  const vz = bz - az
  const len2 = vx * vx + vy * vy + vz * vz
  const t = len2 > 1e-6 ? MathUtils.clamp(((px - ax) * vx + (py - ay) * vy + (pz - az) * vz) / len2, 0, 1) : 0
  return hypot(px - (ax + vx * t), py - (ay + vy * t), pz - (az + vz * t))
}

function clearOfLandings(x: number, y: number, z: number, margin: number): boolean {
  for (let i = 0; i < LANDINGS.length; i++) {
    const [lx, ly, lz, lr] = LANDINGS[i]
    if (abs(y - ly) > 1.0) continue
    if (hypot(x - lx, z - lz) < lr + margin) return false
  }
  return true
}

// ============================================================================
// 3. 低面數 Instanced 幾何體
// ============================================================================

/** 微拱葉片卡片（5 vertices / 4 triangles）：從側面斜看具立體厚度不薄成一條線。 */
function buildLeafCardGeometry(): BufferGeometry {
  const positions = new Float32Array([
    -0.5, -0.5, -0.06,
    0.5, -0.5, -0.06,
    0.5, 0.5, -0.06,
    -0.5, 0.5, -0.06,
    0.0, 0.0, 0.08,
  ])
  const uvs = new Float32Array([
    0, 0,
    1, 0,
    1, 1,
    0, 1,
    0.5, 0.5,
  ])
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4])
  geo.computeVertexNormals()
  return geo
}

/** 60° 三翼星形草叢（12 vertices / 6 triangles）：底緣 -0.035m 埋土防浮空，頂端微外張成花束弧度。 */
function buildGrassTuftGeometry(): BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let k = 0; k < 3; k++) {
    const a = (k * PI) / 3
    const ca = cos(a)
    const sa = sin(a)
    const base = k * 4

    // 底左、底右、頂右、頂左（頂緣兩角外張 ±0.08）
    const corners: readonly (readonly [number, number, number, number])[] = [
      [-0.5, -0.035, 0, 0],
      [0.5, -0.035, 1, 0],
      [0.58, 1.0, 1, 1],
      [-0.58, 1.0, 0, 1],
    ]
    for (const [lx, ly, u, v] of corners) {
      positions.push(lx * ca, ly, -lx * sa)
      uvs.push(u, v)
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// ============================================================================
// 4. 實例紀錄、分層交錯排列與 InstancedMesh 工廠
// ============================================================================

interface InstanceRecord {
  readonly matrix: Matrix4
  readonly colorHex: number
  readonly colorScale: number
  readonly sphereNormal: readonly [number, number, number]
  readonly swayPhase: number
  readonly swayAmp: number
  readonly sssWeight: number
  readonly aoBias: number
}

interface StratifiedBucket {
  readonly items: readonly InstanceRecord[]
  readonly lowCount: number
  readonly midCount?: number
}

interface StratifiedResult {
  readonly ordered: InstanceRecord[]
  readonly lowCount: number
  readonly midCount: number
  readonly highCount: number
}

const MID_LERP_RATIO = 0.68

/**
 * 3 檔分層交錯排列（Stratified Permutation）：
 * [0 .. lowCount-1] 為 low 均勻覆蓋全場，[lowCount .. midCount-1] 為 mid 均勻增補，
 * [midCount .. highCount-1] 為 high 滿配增補。setTier 僅修改 mesh.count，零 GC、零重建。
 */
function stratifyBuckets(buckets: readonly StratifiedBucket[], rng: () => number): StratifiedResult {
  const tier0: InstanceRecord[] = []
  const tier1: InstanceRecord[] = []
  const tier2: InstanceRecord[] = []

  for (const bucket of buckets) {
    const copy = bucket.items.slice()
    // 確定性 Fisher-Yates 洗牌確保各區域在 low/mid 檔均勻覆蓋
    for (let i = copy.length - 1; i > 0; i--) {
      const j = floor(rng() * (i + 1))
      const tmp = copy[i]
      copy[i] = copy[j]
      copy[j] = tmp
    }
    const n = copy.length
    const lowN = MathUtils.clamp(bucket.lowCount, 0, n)
    const midN = MathUtils.clamp(bucket.midCount ?? round(lowN + (n - lowN) * MID_LERP_RATIO), lowN, n)
    for (let i = 0; i < lowN; i++) tier0.push(copy[i])
    for (let i = lowN; i < midN; i++) tier1.push(copy[i])
    for (let i = midN; i < n; i++) tier2.push(copy[i])
  }

  const ordered = [...tier0, ...tier1, ...tier2]
  return {
    ordered,
    lowCount: tier0.length,
    midCount: tier0.length + tier1.length,
    highCount: ordered.length,
  }
}

type TexSlot = 'leafA' | 'leafB' | 'grass' | 'flower'

interface ManagedInstancedMesh {
  readonly mesh: InstancedMesh
  readonly geometry: BufferGeometry
  readonly slot: TexSlot
  readonly counts: { readonly low: number; readonly mid: number; readonly high: number }
}

function createManagedInstancedMesh(
  name: string,
  kind: 'canopy' | 'ground',
  material: MeshLambertMaterial,
  slot: TexSlot,
  data: StratifiedResult,
  parent: Group,
): ManagedInstancedMesh {
  const geo = kind === 'canopy' ? buildLeafCardGeometry() : buildGrassTuftGeometry()
  const count = data.highCount
  const sphereNormals = new Float32Array(count * 3)
  const swayPhases = new Float32Array(count)
  const foliageAttr = new Float32Array(count * 4)

  const mesh = new InstancedMesh(geo, material, count)
  mesh.name = name
  mesh.castShadow = false
  mesh.receiveShadow = kind === 'ground'
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.userData.noShadow = true
  mesh.userData.noAo = true

  const tint = new Color()
  for (let i = 0; i < count; i++) {
    const rec = data.ordered[i]
    mesh.setMatrixAt(i, rec.matrix)
    tint.setHex(rec.colorHex).multiplyScalar(rec.colorScale)
    mesh.setColorAt(i, tint)

    sphereNormals[i * 3] = rec.sphereNormal[0]
    sphereNormals[i * 3 + 1] = rec.sphereNormal[1]
    sphereNormals[i * 3 + 2] = rec.sphereNormal[2]

    swayPhases[i] = rec.swayPhase

    foliageAttr[i * 4] = rec.swayPhase
    foliageAttr[i * 4 + 1] = rec.swayAmp
    foliageAttr[i * 4 + 2] = rec.sssWeight
    foliageAttr[i * 4 + 3] = rec.aoBias
  }

  geo.setAttribute('aSphereNormal', new InstancedBufferAttribute(sphereNormals, 3))
  geo.setAttribute('aSwayPhase', new InstancedBufferAttribute(swayPhases, 1))
  geo.setAttribute('aFoliage', new InstancedBufferAttribute(foliageAttr, 4))

  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  parent.add(mesh)

  return {
    mesh,
    geometry: geo,
    slot,
    counts: {
      low: data.lowCount,
      mid: data.midCount,
      high: data.highCount,
    },
  }
}

// ============================================================================
// 5. 四大植被分層建構器
// ============================================================================

const SUNLIT_LEAF_PALETTE = [0xc4dc74, 0xcde37e, 0xd5e888, 0xdced92, 0xe2ef9c] as const
const PARK_TREE_LEAF_PALETTE = [0xcfe386, 0xbdd66e, 0xdceb9a, 0xc7df7c, 0xd6e890] as const
const SOUTH_CANOPY_PALETTE = [0xa8cc62, 0xb1d269, 0xbcd871, 0xc4dd77, 0xcce27e] as const
const FOREST_LEAF_PALETTE = [0x8fb854, 0x99c05a, 0xa3c760, 0xadd066, 0xb6d46c] as const
const MAX_CANOPY_SWAY = 2.8 * hypot(1.3, .35)
const GRASS_PALETTE = [0xc8e27c, 0xd0e685, 0xd8eb8e, 0xdfee96, 0xe6f29e] as const
const FLOWER_PALETTE = [0xffffff, 0xfff5ec, 0xffeef4, 0xfff9e2, 0xfef4f8] as const

const _tmpPos = new Vector3()
const _tmpDir = new Vector3()
const _tmpUp = new Vector3(0, 1, 0)
const _tmpRight = new Vector3()
const _tmpForward = new Vector3()
const _tmpLocalUp = new Vector3()
const _tmpQuat = new Quaternion()
const _tmpRollQuat = new Quaternion()
const _tmpTiltQuat = new Quaternion()
const _tmpEuler = new Euler(0, 0, 0, 'YXZ')
const _tmpScale = new Vector3()
const _tmpMatBasis = new Matrix4()

function makeCanopyRecord(
  px: number,
  py: number,
  pz: number,
  cx: number,
  cy: number,
  cz: number,
  sizeW: number,
  sizeH: number,
  palette: readonly number[],
  swayAmp: number,
  sssBase: number,
  rng: () => number,
  tiltSpan = 0.54,
  outwardLift = 0.0,
): InstanceRecord {
  // 球面輻射法線（自球心指出並混入 25% 世界 +Y）
  _tmpDir.set(px - cx, py - cy, pz - cz)
  if (_tmpDir.lengthSq() < 1e-6) _tmpDir.set(0, 1, 0)
  else _tmpDir.normalize()

  const snx = _tmpDir.x * 0.75
  const sny = _tmpDir.y * 0.75 + 0.25
  const snz = _tmpDir.z * 0.75
  const snInv = 1 / max(1e-6, hypot(snx, sny, snz))
  const sphereNormal: [number, number, number] = [snx * snInv, sny * snInv, snz * snInv]

  // 卡片正面朝外並可略微朝上微抬，搭配適度切向微傾與隨機自旋，各角度皆飽滿無薄切紙片邊
  _tmpForward.copy(_tmpDir)
  if (outwardLift !== 0) {
    _tmpForward.y += outwardLift
    if (_tmpForward.lengthSq() < 1e-6) _tmpForward.set(0, 1, 0)
    else _tmpForward.normalize()
  }
  if (abs(_tmpForward.y) > 0.94) _tmpRight.set(1, 0, 0)
  else _tmpRight.crossVectors(_tmpUp, _tmpForward).normalize()
  _tmpLocalUp.crossVectors(_tmpForward, _tmpRight).normalize()
  _tmpMatBasis.makeBasis(_tmpRight, _tmpLocalUp, _tmpForward)
  _tmpQuat.setFromRotationMatrix(_tmpMatBasis)

  _tmpTiltQuat.setFromEuler(_tmpEuler.set((rng() - 0.5) * tiltSpan, (rng() - 0.5) * tiltSpan, 0, 'YXZ'))
  _tmpRollQuat.setFromAxisAngle(_tmpForward, rng() * TAU)
  _tmpQuat.premultiply(_tmpRollQuat).multiply(_tmpTiltQuat)

  _tmpPos.set(px, py, pz)
  _tmpScale.set(sizeW, sizeH, 1)
  const matrix = new Matrix4().compose(_tmpPos, _tmpQuat, _tmpScale)

  const colorHex = palette[floor(rng() * palette.length)]
  const topLift = MathUtils.clamp(sphereNormal[1] * 0.5 + 0.5, 0, 1)
  const colorScale = MathUtils.lerp(0.92, 1.06, topLift) * (0.96 + rng() * 0.08)

  return {
    matrix,
    colorHex,
    colorScale,
    sphereNormal,
    swayPhase: rng() * TAU,
    swayAmp,
    sssWeight: sssBase * (0.85 + rng() * 0.3),
    aoBias: MathUtils.lerp(0.90, 1.04, topLift),
  }
}

function makeGroundRecord(
  px: number,
  py: number,
  pz: number,
  width: number,
  height: number,
  isFlower: boolean,
  surfNormal: readonly [number, number, number],
  swayAmp: number,
  rng: () => number,
): InstanceRecord {
  const yaw = rng() * TAU
  const tiltX = (rng() - 0.5) * 0.14
  const tiltZ = (rng() - 0.5) * 0.14
  _tmpEuler.set(tiltX, yaw, tiltZ, 'YXZ')
  _tmpQuat.setFromEuler(_tmpEuler)
  _tmpPos.set(px, py, pz)
  _tmpScale.set(width, height, width)
  const matrix = new Matrix4().compose(_tmpPos, _tmpQuat, _tmpScale)

  // 草叢法線以 (0, 0.92, 0) 微偏散射並柔和貼合地表坡度，消除硬暗折線
  const scatterAng = rng() * TAU
  const scatterHoriz = sqrt(max(0, 1 - 0.92 * 0.92))
  const sx = cos(scatterAng) * scatterHoriz * 0.78 + surfNormal[0] * 0.22
  const sy = 0.92 * 0.78 + surfNormal[1] * 0.22
  const sz = sin(scatterAng) * scatterHoriz * 0.78 + surfNormal[2] * 0.22
  const inv = 1 / max(1e-6, hypot(sx, sy, sz))

  const palette = isFlower ? FLOWER_PALETTE : GRASS_PALETTE
  const colorHex = palette[floor(rng() * palette.length)]
  const colorScale = isFlower ? 0.94 + rng() * 0.12 : 0.92 + rng() * 0.16

  return {
    matrix,
    colorHex,
    colorScale,
    sphereNormal: [sx * inv, sy * inv, sz * inv],
    swayPhase: rng() * TAU,
    swayAmp,
    sssWeight: isFlower ? 0.65 + rng() * 0.2 : 0.85 + rng() * 0.3,
    aoBias: 0.88 + rng() * 0.16,
  }
}

/**
 * 層 A：12 棵弓箭手村陽光圓冠小樹（直連 MEADOW_TREES 48 顆樹冠球，×36 = 432 張）
 *      ＋邱比特公園 2 棵園樹（配合 0.58× 縮核暗芯，提升至 ×32 = 64 張）
 */
function buildLayerA(rng: () => number): {
  bucketsA: StratifiedBucket[]
  bucketsB: StratifiedBucket[]
} {
  const bucketsA: StratifiedBucket[] = []
  const bucketsB: StratifiedBucket[] = []
  const goldenAngle = PI * (3 - sqrt(5))

  // 1) 12 棵陽光圓冠小樹（直接以 MEADOW_TREES.canopies 的精確 { x, y, z, r } 為唯一真相來源）
  MEADOW_TREES.forEach((tree, treeIdx) => {
    const crownCenterY = tree.y + 0.62 * tree.scale
    const itemsA: InstanceRecord[] = []
    const itemsB: InstanceRecord[] = []
    let toggle = treeIdx % 2

    tree.canopies.forEach((canopy, puffIdx) => {
      const cardCount = puffIdx === 0 ? 12 : 8
      const rLo = puffIdx === 0 ? 0.84 : 0.82
      const rHi = puffIdx === 0 ? 1.06 : 1.04
      const sHi = puffIdx === 0 ? 1.38 : 1.34

      // Fibonacci 均勻球面包覆並以零殘差校準質心，確保全部 48 顆樹冠球與葉片群中心偏移嚴格為 0.000 m
      const offsets: [number, number, number][] = []
      let sumX = 0
      let sumY = 0
      let sumZ = 0
      for (let j = 0; j < cardCount; j++) {
        const fy = 1 - ((j + 0.5) / cardCount) * 2
        const rad = sqrt(max(0, 1 - fy * fy))
        const theta = goldenAngle * (j + puffIdx * 5 + treeIdx * 7) + (rng() - 0.5) * 0.28
        const shell = MathUtils.lerp(rLo, rHi, rng())
        const dx = cos(theta) * rad * canopy.r * shell
        const dy = fy * canopy.r * 0.9 * shell
        const dz = sin(theta) * rad * canopy.r * shell
        offsets.push([dx, dy, dz])
        sumX += dx
        sumY += dy
        sumZ += dz
      }
      const meanX = sumX / cardCount
      const meanY = sumY / cardCount
      const meanZ = sumZ / cardCount

      for (let j = 0; j < cardCount; j++) {
        const [dx, dy, dz] = offsets[j]
        const size = canopy.r * MathUtils.lerp(1.0, sHi, rng())
        const aspect = 0.92 + rng() * 0.16
        const rec = makeCanopyRecord(
          canopy.x + dx - meanX,
          canopy.y + dy - meanY,
          canopy.z + dz - meanZ,
          tree.x,
          crownCenterY,
          tree.z,
          size * aspect,
          size / aspect,
          SUNLIT_LEAF_PALETTE,
          0.08 + rng() * 0.06,
          0.95,
          rng,
          0.44,
          0.12,
        )
        if ((toggle++ & 1) === 0) itemsA.push(rec)
        else itemsB.push(rec)
      }
    })

    // 12 棵中前 11 棵每組 low 取 10，最後 1 棵取 9 → 11*10 + 9 = 119 A + 119 B = 238
    const lowPerSide = treeIdx < 11 ? 10 : 9
    bucketsA.push({ items: itemsA, lowCount: min(lowPerSide, itemsA.length) })
    bucketsB.push({ items: itemsB, lowCount: min(lowPerSide, itemsB.length) })
  })

  // 2) 邱比特公園 2 棵園內小樹（每棵 32 張 = A 16 + B 16，均勻包裹 0.58× 縮核球面；low 各保留 9 A + 9 B）
  const parkEyePoses = HENESYS_POSES.slice(12, 28)
  const parkSubPuffs: readonly (readonly [number, number, number, number])[] = [
    [-0.37, 1.234, -0.155, 10],
    [0.0, 1.57, 0.0, 12],
    [0.37, 1.234, 0.155, 10],
  ]

  for (const side of [-1, 1] as const) {
    const [tx, tz] = localToWorldXZ(PARK_X, PARK_Z, PARK_YAW, side * 2.273, -1.655)
    const crownCx = tx
    const crownCy = PARK_Y + 1.35
    const crownCz = tz
    const itemsA: InstanceRecord[] = []
    const itemsB: InstanceRecord[] = []
    let toggle = side < 0 ? 0 : 1

    const isClearOfParkEyes = (wx: number, wy: number, wz: number, halfSpan: number): boolean => {
      const minClear = 0.71 + halfSpan
      for (let i = 0; i < parkEyePoses.length; i++) {
        const ep = parkEyePoses[i]
        if (hypot(wx - ep[0], wy - ep[1], wz - ep[2]) < minClear) return false
      }
      return true
    }

    for (let pIdx = 0; pIdx < parkSubPuffs.length; pIdx++) {
      const [lx, ly, lz, targetCards] = parkSubPuffs[pIdx]
      const [px0, pz0] = localToWorldXZ(PARK_X, PARK_Z, PARK_YAW, side * 2.273 + lx, -1.655 + lz)
      const py0 = PARK_Y + ly
      let placed = 0
      for (let attempt = 0; attempt < 180 && placed < targetCards; attempt++) {
        const u = (placed + 0.5) / targetCards
        const fy = MathUtils.clamp(
          MathUtils.lerp(0.94, -0.58, u) + (attempt >= targetCards ? (rng() - 0.5) * 0.25 : 0),
          -0.64,
          0.96,
        )
        const rad = sqrt(max(0, 1 - fy * fy))
        const theta = goldenAngle * (placed + pIdx * 13 + attempt * 3) + (rng() - 0.5) * 0.3
        const shell = MathUtils.lerp(0.76, 1.0, rng())
        const wx = px0 + cos(theta) * rad * 0.544 * shell
        const wy = py0 + fy * 0.551 * shell
        const wz = pz0 + sin(theta) * rad * 0.514 * shell
        const size = 0.5 + rng() * 0.18
        if (!isClearOfParkEyes(wx, wy, wz, size * 0.5)) continue

        const rec = makeCanopyRecord(
          wx,
          wy,
          wz,
          crownCx,
          crownCy,
          crownCz,
          size * (0.95 + rng() * 0.12),
          size * (0.93 + rng() * 0.12),
          PARK_TREE_LEAF_PALETTE,
          0.06 + rng() * 0.04,
          1.0,
          rng,
          0.34,
          0.2,
        )
        if ((toggle++ & 1) === 0) itemsA.push(rec)
        else itemsB.push(rec)
        placed++
      }
    }

    bucketsA.push({ items: itemsA, lowCount: min(9, itemsA.length) })
    bucketsB.push({ items: itemsB, lowCount: min(9, itemsB.length) })
  }

  return { bucketsA, bucketsB }
}

/**
 * 層 D-南：緊貼南側 4 棵近中景畫框巨樹實心螺旋表皮的附生叢簇（每簇 4 張緊密交叉成團）。
 * 嚴格排除邱比特愛心正後方視線（x ∈ [-20, -4], z > 16）與高空全景邊角懸空散葉。
 */
function buildLayerDSouth(
  bridge: BridgeSpatialData,
  rng: () => number,
): { bucketsA: StratifiedBucket[]; bucketsB: StratifiedBucket[] } {
  // 對應 forestScene.ts back (rotation.y = PI, scale.y = 1.6) 之 4 棵近中景實心巨樹
  const southTrees: readonly {
    readonly localX: number
    readonly localZ: number
    readonly index: number
    readonly turn: number
    readonly girth: number
    readonly yMin: number
    readonly yMax: number
    readonly tufts: number
  }[] = [
    // 西側（邱比特公園右外緣）：世界 (-20, 8) 與 (-24, 14)
    { localX: 20, localZ: -8, index: 9, turn: 2.0, girth: 1.25, yMin: 1.8, yMax: 4.5, tufts: 6 },
    { localX: 24, localZ: -14, index: 6, turn: 3.8, girth: 1.9, yMin: 2.0, yMax: 4.5, tufts: 6 },
    // 東側（武器商店／天藍屋外緣）：世界 (21, 7) 與 (23, 15)
    { localX: -21, localZ: -7, index: 8, turn: 0.7, girth: 1.15, yMin: 1.8, yMax: 4.5, tufts: 6 },
    { localX: -23, localZ: -15, index: 7, turn: 0.3, girth: 1.9, yMin: 2.0, yMax: 4.5, tufts: 6 },
  ]

  // southView 鳥瞰相機望向 5 大地標的 3D 視線管保護
  const southCam: readonly [number, number, number] = [1.1, 7.6, -0.25]
  const landmarks: readonly (readonly [number, number, number])[] = [
    [-11.4, 0.5, 10.6], // 邱比特噴水池
    [-7.2, 3.5, 20.6], // 黃菇風車
    [9.8, 0.8, 9.4], // 武器商店
    [2.4, 2.0, 20.8], // 雙喇叭橘菇屋
    [1.0, -4.75, 18.0], // 小河中段
  ]

  const bucketsA: StratifiedBucket[] = []
  const bucketsB: StratifiedBucket[] = []

  const southTreePointAt = (
    tr: (typeof southTrees)[number],
    y: number,
    theta: number,
    attachShell: number,
  ) => {
    const yLocal = (y - 2) / 1.6
    const pitch = 1 + tr.girth * 0.55
    const sway = sin((yLocal * 0.2) / pitch + tr.index * 2) * tr.girth * 0.32
    const coreLx = sway
    const coreLz = -tr.girth * 0.2
    const zScale = sin(theta) > 0 ? 0.68 : 0.85
    const offLx = cos(theta) * tr.girth * 0.98 * attachShell
    const offLz = sin(theta) * tr.girth * zScale * attachShell
    const rot = tr.turn + PI
    const c = cos(rot)
    const s = sin(rot)
    const wx0 = -tr.localX
    const wz0 = -tr.localZ
    const axisX = wx0 + coreLx * c + coreLz * s
    const axisZ = wz0 - coreLx * s + coreLz * c
    const px = axisX + offLx * c + offLz * s
    const pz = axisZ - offLx * s + offLz * c
    return { axisX, axisZ, px, pz }
  }

  const isClear = (x: number, y: number, z: number, radius: number): boolean => {
    // 嚴格移除邱比特公園愛心正後方視線禁區 (x ∈ [-20, -4], z > 16) 與高空全景遠角散葉
    if (x + radius >= -20 && x - radius <= -4 && z + radius > 16) return false
    if (y > 5.0 || z > 17.0) return false
    for (let i = 0; i < BUILDINGS.length; i++) {
      const b = BUILDINGS[i]
      if (hypot(x - b.x, z - b.z) < b.r + 2.4) return false
    }
    if (minDist3DToPoints(x, y, z, bridge.deckPoints) < 2.8) return false
    for (let i = 0; i < landmarks.length; i++) {
      const lm = landmarks[i]
      if (pointSegDist3D(x, y, z, southCam[0], southCam[1], southCam[2], lm[0], lm[1], lm[2]) < radius + 2.1) {
        return false
      }
    }
    return true
  }

  const cardsPerTuft = 4
  let tuftGlobalIdx = 0

  for (let tIdx = 0; tIdx < southTrees.length; tIdx++) {
    const tr = southTrees[tIdx]
    const placedAnchors: [number, number, number][] = []
    let placedTufts = 0
    for (let attempt = 0; attempt < tr.tufts * 60 && placedTufts < tr.tufts; attempt++) {
      const ay = MathUtils.lerp(tr.yMin, tr.yMax, rng())
      const theta = rng() * TAU
      const attachShell = MathUtils.lerp(0.74, 0.94, rng())
      const { axisX, axisZ, px: ax, pz: az } = southTreePointAt(tr, ay, theta, attachShell)
      const minAnchorDist = attempt > tr.tufts * 35 ? 0.55 : 0.85
      if (placedAnchors.some(([ox, oy, oz]) => hypot(ax - ox, ay - oy, az - oz) < minAnchorDist)) continue

      const outDx = ax - axisX
      const outDz = az - axisZ
      const outLen = max(1e-5, hypot(outDx, outDz))
      const rx = outDx / outLen
      const rz = outDz / outLen
      const tx = -rz
      const tz = rx

      const tuftA: InstanceRecord[] = []
      const tuftB: InstanceRecord[] = []
      let tuftOk = true

      for (let k = 0; k < cardsPerTuft; k++) {
        const ang = (k / cardsPerTuft) * TAU + rng() * 0.45
        const tangOff = cos(ang) * (0.22 + rng() * 0.16)
        const vertOff = sin(ang) * (0.20 + rng() * 0.16)
        const radOff = 0.04 + rng() * 0.16
        const px = ax + tx * tangOff + rx * radOff
        const py = ay + vertOff
        const pz = az + tz * tangOff + rz * radOff
        const size = 1.08 + rng() * 0.46

        if (hypot(px - axisX, pz - axisZ) > tr.girth * 1.16 || !isClear(px, py, pz, size * 0.5)) {
          tuftOk = false
          break
        }

        const rec = makeCanopyRecord(
          px,
          py,
          pz,
          axisX,
          ay - 0.25,
          axisZ,
          size * (0.94 + rng() * 0.14),
          size * (0.88 + rng() * 0.14),
          SOUTH_CANOPY_PALETTE,
          0.09 + rng() * 0.05,
          0.88,
          rng,
          0.6,
          0.16,
        )
        if ((k & 1) === 0) tuftA.push(rec)
        else tuftB.push(rec)
      }

      if (!tuftOk) continue
      placedAnchors.push([ax, ay, az])
      // 以整個叢簇為原子單位配給 low 檔，確保任何畫質分檔皆無單片孤立漂浮
      const keepInLow = (tuftGlobalIdx & 1) === 0
      bucketsA.push({ items: tuftA, lowCount: keepInLow ? tuftA.length : 0 })
      bucketsB.push({ items: tuftB, lowCount: keepInLow ? tuftB.length : 0 })
      tuftGlobalIdx++
      placedTufts++
    }
  }

  return { bucketsA, bucketsB }
}

/**
 * 層 B：9 座草盤（邱比特公園＋7 座 Henesys 建築草盤歸入 henesys；起點蘑菇屋草盤獨立歸入 cabin）
 */
function buildLayerB(
  bridge: BridgeSpatialData,
  rng: () => number,
  includeHenesys = true,
): {
  henesysGrassBuckets: StratifiedBucket[]
  henesysFlowerBuckets: StratifiedBucket[]
  cabinGrassBuckets: StratifiedBucket[]
  cabinFlowerBuckets: StratifiedBucket[]
} {
  const henesysGrassBuckets: StratifiedBucket[] = []
  const henesysFlowerBuckets: StratifiedBucket[] = []
  const cabinGrassBuckets: StratifiedBucket[] = []
  const cabinFlowerBuckets: StratifiedBucket[] = []

  const flatUp: readonly [number, number, number] = [0, 1, 0]
  const parkEyes = HENESYS_POSES.slice(12, 28)

  // 邱比特公園 3 張長椅中心與切向
  const parkBenches = [-1.47, PI, 1.47].map((angle) => ({
    x: 2.65 * sin(angle),
    z: 2.54 * cos(angle),
    yaw: angle + PI,
  }))
  // 邱比特公園 14 朵向日葵局部位置
  const parkSunflowers: [number, number][] = []
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      parkSunflowers.push([s * (1.923 + (i % 4) * 0.298), 1.564 - floor(i / 4) * 0.316])
    }
  }
  // 邱比特公園 2 扇敞開鐵門線段
  const parkGateSegments = ([-1, 1] as const).map((s) => {
    const gx = s * 1.49 - s * 0.26
    const gz = 2.055
    const a = s * 1.25
    const dx = -s * 1.18 * cos(a)
    const dz = s * 1.18 * sin(a)
    return [gx, gz, gx + dx, gz + dz] as const
  })

  type DiscSpec = {
    readonly id: string
    readonly x: number
    readonly y: number
    readonly z: number
    readonly yaw: number
    readonly grassCount: number
    readonly grassLow: number
    readonly flowerCount: number
    readonly flowerLow: number
    readonly grassH: readonly [number, number]
    readonly grassW: readonly [number, number]
    readonly flowerH: readonly [number, number]
    readonly flowerW: readonly [number, number]
    readonly swayAmp: readonly [number, number]
    readonly minDistG: number
    readonly minDistF: number
    readonly clusterRatio: number
    readonly sampleLocal: () => [number, number]
    readonly localClear: (lx: number, lz: number) => boolean
    readonly worldExtraClear?: (wx: number, wy: number, wz: number) => boolean
  }

  const sampleAnnulus = (rMin: number, rMax: number): [number, number] => {
    const a = rng() * TAU
    const r = sqrt(MathUtils.lerp(rMin * rMin, rMax * rMax, rng()))
    return [cos(a) * r, sin(a) * r]
  }

  const sampleEllipse = (rx: number, rz: number): [number, number] => {
    const a = rng() * TAU
    const rad = sqrt(rng())
    return [cos(a) * rx * rad, sin(a) * rz * rad]
  }

  const henesysDiscs: readonly DiscSpec[] = [
    {
      // 邱比特公園（重點：148 草 + 64 花）
      id: 'cupidPark',
      x: PARK_X,
      y: PARK_Y,
      z: PARK_Z,
      yaw: PARK_YAW,
      grassCount: 148,
      grassLow: 96,
      flowerCount: 64,
      flowerLow: 42,
      grassH: [0.34, 0.58],
      grassW: [0.34, 0.56],
      flowerH: [0.26, 0.44],
      flowerW: [0.28, 0.46],
      swayAmp: [0.055, 0.09],
      minDistG: 0.22,
      minDistF: 0.24,
      clusterRatio: 0.7,
      sampleLocal: () => sampleEllipse(3.66, 3.04),
      localClear: (lx, lz) => {
        if ((lx / 3.74) ** 2 + (lz / 3.12) ** 2 > 1) return false
        // 噴水池＋環形踏石
        if (hypot(lx, lz + 0.15) < 2.02) return false
        // 正門石階／踏石步道
        if (abs(lx) < 0.94 && lz > 1.38) return false
        // 拱門雙柱與雙路燈
        if (hypot(abs(lx) - 1.49, lz - 2.015) < 0.52) return false
        if (hypot(abs(lx) - 2.14, lz - 1.875) < 0.34) return false
        // 兩扇敞開鐵門
        for (const [ax, az, bx, bz] of parkGateSegments) {
          if (pointSegDist2D(lx, lz, ax, az, bx, bz) < 0.34) return false
        }
        // 3 張長椅（轉入長椅局部矩形）
        for (const b of parkBenches) {
          const dx = lx - b.x
          const dz = lz - b.z
          const cb = cos(-b.yaw)
          const sb = sin(-b.yaw)
          const bx = dx * cb + dz * sb
          const bz = -dx * sb + dz * cb
          if (abs(bx) < 0.86 && abs(bz) < 0.46) return false
        }
        // 2 棵園樹幹
        if (hypot(abs(lx) - 2.273, lz + 1.655) < 0.38) return false
        // 向日葵主莖中心微距避讓（保留花旁草環）
        for (const [sx, sz] of parkSunflowers) {
          if (hypot(lx - sx, lz - sz) < 0.14) return false
        }
        return true
      },
      worldExtraClear: (wx, _wy, wz) => {
        for (let i = 0; i < parkEyes.length; i++) {
          const ep = parkEyes[i]
          if (hypot(wx - ep[0], wz - ep[2]) < 0.68) return false
        }
        return true
      },
    },
    {
      // 武器商店（58 草 + 22 花）
      id: 'weaponShop',
      x: 9.8,
      y: -1.15,
      z: 9.4,
      yaw: -2.316,
      grassCount: 58,
      grassLow: 38,
      flowerCount: 22,
      flowerLow: 14,
      grassH: [0.28, 0.46],
      grassW: [0.3, 0.48],
      flowerH: [0.22, 0.36],
      flowerW: [0.24, 0.4],
      swayAmp: [0.05, 0.085],
      minDistG: 0.22,
      minDistF: 0.24,
      clusterRatio: 0.68,
      sampleLocal: () => sampleAnnulus(1.58, 2.58),
      localClear: (lx, lz) => {
        const r = hypot(lx, lz)
        if (r < 1.58 || r > 2.58) return false
        if (abs(lx) < 0.62 && lz > 1.45) return false
        if (hypot(lx - 1.844, lz - 0.382) < 0.92) return false // 拱爐鐵砧
        if (hypot(lx - 1.112, lz - 1.609) < 0.72) return false // 短劍架
        if (hypot(lx + 1.54, lz - 1.68) < 0.45) return false // 左木箱
        if (hypot(lx - 2.23, lz + 0.44) < 0.42) return false // 右木桶
        if (hypot(lx + 1.65, lz - 0.72) < 0.34) return false // 老藤根
        return true
      },
    },
    {
      // 菇菇鐘（14 草 + 5 花；草高壓低至 0.16–0.24 m）
      id: 'mushroomClock',
      x: -5.6,
      y: -1.55,
      z: 2.5,
      yaw: 1.92,
      grassCount: 14,
      grassLow: 9,
      flowerCount: 5,
      flowerLow: 3,
      grassH: [0.16, 0.24],
      grassW: [0.18, 0.26],
      flowerH: [0.14, 0.21],
      flowerW: [0.16, 0.24],
      swayAmp: [0.035, 0.055],
      minDistG: 0.14,
      minDistF: 0.18,
      clusterRatio: 0.6,
      sampleLocal: () => sampleAnnulus(0.54, 0.74),
      localClear: (lx, lz) => {
        const r = hypot(lx, lz)
        if (r < 0.54 || r > 0.74) return false
        if (abs(lx) < 0.38 && lz > 0.35) return false
        if (hypot(abs(lx) - 0.7, lz - 0.28) < 0.2) return false // 雙旗幟
        if (hypot(lx + 0.46, lz - 0.5) < 0.18) return false // 小橘菇
        if (hypot(lx - 0.48, lz - 0.46) < 0.2) return false // 小木箱
        return true
      },
    },
    {
      // 黃菇風車（64 草 + 26 花）
      id: 'windmill',
      x: -7.2,
      y: 0.6,
      z: 20.6,
      yaw: 2.8,
      grassCount: 64,
      grassLow: 42,
      flowerCount: 26,
      flowerLow: 17,
      grassH: [0.3, 0.5],
      grassW: [0.32, 0.5],
      flowerH: [0.24, 0.4],
      flowerW: [0.26, 0.42],
      swayAmp: [0.05, 0.09],
      minDistG: 0.22,
      minDistF: 0.24,
      clusterRatio: 0.68,
      sampleLocal: () => sampleAnnulus(0.35, 2.74),
      localClear: (lx, lz) => {
        const r = hypot(lx, lz)
        if (r > 2.76) return false
        if (hypot(lx - 0.74, lz + 0.45) < 1.24) return false // 主塔
        if (hypot(lx + 1.15, lz - 0.75) < 1.02) return false // 副塔
        // 副塔正前門徑（副塔 yaw = -0.25，門朝 +Z 略偏 -X）
        if (pointSegDist2D(lx, lz, -1.42, 1.72, -1.78, 2.85) < 0.55) return false
        // 前緣矮石牆開口與石塊環
        if (abs(lx) < 0.48 && lz > 1.85) return false
        if (lz > 1.35 && abs(r - 2.49) < 0.22 && abs(lx) > 0.44 && abs(lx) < 2.2) return false
        return true
      },
    },
    {
      // 雙喇叭橘菇屋（30 草 + 12 花）
      id: 'orangeHouse',
      x: 2.4,
      y: 0.4,
      z: 20.8,
      yaw: -3.025,
      grassCount: 30,
      grassLow: 19,
      flowerCount: 12,
      flowerLow: 8,
      grassH: [0.26, 0.44],
      grassW: [0.28, 0.46],
      flowerH: [0.22, 0.36],
      flowerW: [0.24, 0.38],
      swayAmp: [0.05, 0.08],
      minDistG: 0.2,
      minDistF: 0.22,
      clusterRatio: 0.65,
      sampleLocal: () => sampleAnnulus(1.18, 1.68),
      localClear: (lx, lz) => {
        const r = hypot(lx, lz)
        if (r < 1.18 || r > 1.68) return false
        if (abs(lx) < 0.62 && lz > 0.9) return false
        if (hypot(lx - 0.91, lz - 1.036) < 0.38) return false // 紅信箱
        return true
      },
    },
    {
      // 灰磚黃菇屋（30 草 + 12 花）
      id: 'yellowHouse',
      x: -16.8,
      y: -0.2,
      z: 18.2,
      yaw: 2.386,
      grassCount: 30,
      grassLow: 20,
      flowerCount: 12,
      flowerLow: 8,
      grassH: [0.26, 0.44],
      grassW: [0.28, 0.46],
      flowerH: [0.22, 0.36],
      flowerW: [0.24, 0.38],
      swayAmp: [0.05, 0.08],
      minDistG: 0.2,
      minDistF: 0.22,
      clusterRatio: 0.65,
      sampleLocal: () => sampleAnnulus(1.18, 1.74),
      localClear: (lx, lz) => {
        const r = hypot(lx, lz)
        if (r < 1.18 || r > 1.74) return false
        if (abs(lx) < 0.72 && lz > 0.9) return false // 門廊柱與門墊
        if (hypot(lx - 1.208, lz - 0.332) < 0.36) return false // 木桶 1
        if (hypot(lx - 1.03, lz - 0.839) < 0.36) return false // 木桶 2
        if (hypot(lx + 0.992, lz - 0.821) < 0.42) return false // 左木箱
        return true
      },
    },
    {
      // 天藍蘑菇屋（26 草 + 10 花）
      id: 'blueHouse',
      x: 15.2,
      y: -0.2,
      z: 12.8,
      yaw: -2.257,
      grassCount: 26,
      grassLow: 17,
      flowerCount: 10,
      flowerLow: 6,
      grassH: [0.25, 0.42],
      grassW: [0.26, 0.44],
      flowerH: [0.2, 0.34],
      flowerW: [0.22, 0.36],
      swayAmp: [0.05, 0.08],
      minDistG: 0.19,
      minDistF: 0.22,
      clusterRatio: 0.65,
      sampleLocal: () => sampleAnnulus(1.18, 1.6),
      localClear: (lx, lz) => {
        const r = hypot(lx, lz)
        if (r < 1.18 || r > 1.6) return false
        if (abs(lx) < 0.62 && lz > 0.9) return false
        return true
      },
    },
    {
      // 半木尖頂屋（28 草 + 12 花）
      id: 'halfTimber',
      x: 11.4,
      y: 0.2,
      z: 19.6,
      yaw: -2.607,
      grassCount: 28,
      grassLow: 18,
      flowerCount: 12,
      flowerLow: 8,
      grassH: [0.26, 0.44],
      grassW: [0.28, 0.46],
      flowerH: [0.22, 0.36],
      flowerW: [0.24, 0.38],
      swayAmp: [0.05, 0.08],
      minDistG: 0.19,
      minDistF: 0.22,
      clusterRatio: 0.65,
      sampleLocal: () => sampleAnnulus(0.75, 1.76),
      localClear: (lx, lz) => {
        if (hypot(lx, lz) > 1.76) return false
        // 主屋矩形與右側棚屋
        if (lx > -1.14 && lx < 0.64 && lz > -0.92 && lz < 0.7) return false
        if (lx > 0.4 && lx < 1.56 && lz > -0.78 && lz < 0.64) return false
        // 偏移正門通道
        if (abs(lx + 0.25) < 0.65 && lz > 0.55) return false
        return true
      },
    },
  ]

  // 起點蘑菇屋草盤（獨立綁定 cabinVisible，防止 southView 隱藏蘑菇屋時懸空）
  const cabinYardObstacles: readonly (readonly [number, number, number])[] = [
    [-2.36, 2.58 - 5.55, 0.42], // 鳥屋
    [-2.74, 3.06 - 5.55, 0.38], // 木桶
    [-2.98, 3.44 - 5.55, 0.4], // 木箱
    [-2.1, 2.49 - 5.55, 0.3], // 左小橘菇
    [2.26, 2.48 - 5.55, 0.42], // 紅信箱
    [2.66, 2.86 - 5.55, 0.32], // 右小橘菇
    [2.86, 3.24 - 5.55, 0.36], // 綠水靈
    [2.12, 2.58 - 5.55, 0.36], // 迎賓牌
    [-2.0, 2.24 - 5.55, 0.38], // 左旗桿
    [2.0, 2.24 - 5.55, 0.38], // 右旗桿
  ]

  const cabinDisc: DiscSpec = {
    id: 'homeCabin',
    x: 0.0,
    y: -1.788,
    z: 5.55,
    yaw: 0.0,
    grassCount: 64,
    grassLow: 42,
    flowerCount: 24,
    flowerLow: 16,
    grassH: [0.26, 0.44],
    grassW: [0.28, 0.46],
    flowerH: [0.22, 0.36],
    flowerW: [0.24, 0.38],
    swayAmp: [0.05, 0.08],
    minDistG: 0.2,
    minDistF: 0.22,
    clusterRatio: 0.7,
    sampleLocal: () => sampleAnnulus(4.05, 4.38),
    localClear: (lx, lz) => {
      const r = hypot(lx, lz)
      // 絕對禁止侵入室內／底座 (r < 4.05，底座半徑 3.94)
      if (r < 4.05 || r > 4.38) return false
      const phiDeg = ((atan2(lx, lz) / DEG) + 360) % 360
      // 避開正前門廊與雙橋口
      if (phiDeg > 142 && phiDeg < 218) return false
      for (let i = 0; i < cabinYardObstacles.length; i++) {
        const [ox, oz, or] = cabinYardObstacles[i]
        if (hypot(lx - ox, lz - oz) < or) return false
      }
      return true
    },
  }

  const populateDisc = (
    spec: DiscSpec,
    grassOut: StratifiedBucket[],
    flowerOut: StratifiedBucket[],
  ) => {
    const grassLocal: [number, number][] = []
    const grassRecs: InstanceRecord[] = []
    const flowerLocal: [number, number][] = []
    const flowerRecs: InstanceRecord[] = []

    const testCandidate = (lx: number, lz: number): [number, number] | null => {
      if (!spec.localClear(lx, lz)) return null
      const [wx, wz] = localToWorldXZ(spec.x, spec.z, spec.yaw, lx, lz)
      // 北側石牆帶整條排除：石帽 z ∈ [northWallZ(x)-0.28, +0.28]（小屋草盤前側環帶與時鐘草盤皆會切過）。
      if (wz < northWallZ(wx) + 0.85) return null
      if (minDist3DToPoints(wx, spec.y, wz, bridge.deckPoints) < 0.85) return null
      if (!clearOfLandings(wx, spec.y, wz, 0.15)) return null
      if (spec.worldExtraClear && !spec.worldExtraClear(wx, spec.y, wz)) return null
      return [wx, wz]
    }

    // 1) 採樣草叢（兩段放寬最小間距，但絕不妥協任何障礙物／橋面淨空）
    const maxAttemptsG = spec.grassCount * 75
    for (let attempt = 0; attempt < maxAttemptsG && grassRecs.length < spec.grassCount; attempt++) {
      const [lx, lz] = spec.sampleLocal()
      const world = testCandidate(lx, lz)
      if (!world) continue
      const minD = attempt > maxAttemptsG * 0.65 ? spec.minDistG * 0.55 : spec.minDistG
      let tooClose = false
      for (let i = 0; i < grassLocal.length; i++) {
        if (hypot(lx - grassLocal[i][0], lz - grassLocal[i][1]) < minD) {
          tooClose = true
          break
        }
      }
      if (tooClose) continue
      grassLocal.push([lx, lz])
      const h = MathUtils.lerp(spec.grassH[0], spec.grassH[1], rng())
      const w = MathUtils.lerp(spec.grassW[0], spec.grassW[1], rng())
      const amp = MathUtils.lerp(spec.swayAmp[0], spec.swayAmp[1], rng())
      grassRecs.push(makeGroundRecord(world[0], spec.y, world[1], w, h, false, flatUp, amp, rng))
    }

    // 2) 採樣野花（多數簇生在草叢旁形成花草邊框）
    const maxAttemptsF = spec.flowerCount * 90
    for (let attempt = 0; attempt < maxAttemptsF && flowerRecs.length < spec.flowerCount; attempt++) {
      let lx: number
      let lz: number
      if (grassLocal.length > 0 && rng() < spec.clusterRatio) {
        const anchor = grassLocal[floor(rng() * grassLocal.length)]
        const a = rng() * TAU
        const d = 0.14 + rng() * 0.32
        lx = anchor[0] + cos(a) * d
        lz = anchor[1] + sin(a) * d
      } else {
        ;[lx, lz] = spec.sampleLocal()
      }
      const world = testCandidate(lx, lz)
      if (!world) continue
      const minD = attempt > maxAttemptsF * 0.65 ? spec.minDistF * 0.55 : spec.minDistF
      let tooClose = false
      for (let i = 0; i < flowerLocal.length; i++) {
        if (hypot(lx - flowerLocal[i][0], lz - flowerLocal[i][1]) < minD) {
          tooClose = true
          break
        }
      }
      if (tooClose) continue
      flowerLocal.push([lx, lz])
      const h = MathUtils.lerp(spec.flowerH[0], spec.flowerH[1], rng())
      const w = MathUtils.lerp(spec.flowerW[0], spec.flowerW[1], rng())
      const amp = MathUtils.lerp(spec.swayAmp[0], spec.swayAmp[1], rng()) * 0.9
      flowerRecs.push(makeGroundRecord(world[0], spec.y, world[1], w, h, true, flatUp, amp, rng))
    }

    grassOut.push({ items: grassRecs, lowCount: min(spec.grassLow, grassRecs.length) })
    flowerOut.push({ items: flowerRecs, lowCount: min(spec.flowerLow, flowerRecs.length) })
  }

  if (includeHenesys) {
    for (const spec of henesysDiscs) {
      populateDisc(spec, henesysGrassBuckets, henesysFlowerBuckets)
    }
  }
  populateDisc(cabinDisc, cabinGrassBuckets, cabinFlowerBuckets)

  return {
    henesysGrassBuckets,
    henesysFlowerBuckets,
    cabinGrassBuckets,
    cabinFlowerBuckets,
  }
}

/**
 * 層 C：南側陽光草地平原（1,560 草 + 280 花；low 檔 35% = 546 草 + 98 花）
 * 使用 68×48 離散三角面重心插值 meshTerrainY(x, z)，物理零浮空、零穿水、零侵入橋墩與支柱。
 */
function buildLayerC(
  meshTerrainY: (x: number, z: number) => number,
  meshTerrainNormal: (x: number, z: number) => [number, number, number],
  bridge: BridgeSpatialData,
  rng: () => number,
): {
  grassBuckets: StratifiedBucket[]
  flowerBuckets: StratifiedBucket[]
} {
  const splashes = computeCupidDrainSplashes()

  const isPlainClear = (x: number, z: number, isFlower: boolean): number | null => {
    if (x < -23.8 || x > 23.8 || z < 6.2 || z > 30.8) return null
    const [sd, hw] = riverOffset(x, z)
    if (abs(sd) < hw + (isFlower ? 1.05 : 0.95)) return null
    const y = meshTerrainY(x, z)
    // 最低高於河面 +0.28m（-4.47m），最高 <= -3.28m 避開外圍陡坡遠丘
    if (y < RIVER_Y + 0.28 || y > -3.28) return null

    for (let i = 0; i < BUILDINGS.length; i++) {
      const b = BUILDINGS[i]
      if (hypot(x - b.x, z - b.z) < b.r + 0.18) return null
    }
    for (let i = 0; i < bridge.pierFootprints.length; i++) {
      const p = bridge.pierFootprints[i]
      if (hypot(x - p[0], z - p[1]) < 0.42) return null
    }
    for (let i = 0; i < MEADOW_TREES.length; i++) {
      const tr = MEADOW_TREES[i]
      if (hypot(x - tr.x, z - tr.z) < 0.55) return null
    }
    for (let i = 0; i < ANCIENT_TREES_SOUTH.length; i++) {
      const at = ANCIENT_TREES_SOUTH[i]
      if (hypot(x - at[0], z - at[1]) < 1.8) return null
    }
    for (let i = 0; i < splashes.length; i++) {
      const sp = splashes[i]
      if (hypot(x - sp[0], z - sp[1]) < 1.35) return null
    }
    return y
  }

  // 簡易 2D 空間雜湊表（加速 1,560 叢草叢之最小間距檢查）
  const cellSize = 0.5
  const hashKey = (cx: number, cz: number) => cx * 4096 + cz
  const makeGrid = () => {
    const map = new Map<number, [number, number][]>()
    return {
      isFarEnough(x: number, z: number, minD: number): boolean {
        const minD2 = minD * minD
        const cx = floor(x / cellSize)
        const cz = floor(z / cellSize)
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            const list = map.get(hashKey(cx + dx, cz + dz))
            if (!list) continue
            for (let i = 0; i < list.length; i++) {
              const ex = x - list[i][0]
              const ez = z - list[i][1]
              if (ex * ex + ez * ez < minD2) return false
            }
          }
        }
        return true
      },
      add(x: number, z: number): void {
        const k = hashKey(floor(x / cellSize), floor(z / cellSize))
        let list = map.get(k)
        if (!list) {
          list = []
          map.set(k, list)
        }
        list.push([x, z])
      },
    }
  }

  const grassGrid = makeGrid()
  const flowerGrid = makeGrid()
  const grassSpots: [number, number][] = []
  const bankGrassRecs: InstanceRecord[] = []
  const plainGrassRecs: InstanceRecord[] = []
  const flowerRecs: InstanceRecord[] = []

  // 1) 河岸外緣肥沃草帶（30% = 468 叢；low = 164）
  const bankTarget = 468
  for (let attempt = 0; attempt < 18000 && bankGrassRecs.length < bankTarget; attempt++) {
    const z = MathUtils.lerp(6.2, 30.5, rng())
    const side = rng() < 0.5 ? -1 : 1
    const [cx, dx] = riverSample(z)
    const sec = hypot(1, dx)
    const hw = riverHalfW(z)
    const perp = side * (hw + 0.98 + rng() * 2.8)
    const x = cx + perp * sec
    const y = isPlainClear(x, z, false)
    if (y === null) continue
    const minD = attempt > 12000 ? 0.16 : 0.25
    if (!grassGrid.isFarEnough(x, z, minD)) continue
    grassGrid.add(x, z)
    grassSpots.push([x, z])
    const h = 0.44 + rng() * 0.34
    const w = 0.46 + rng() * 0.3
    const norm = meshTerrainNormal(x, z)
    bankGrassRecs.push(makeGroundRecord(x, y, z, w, h, false, norm, 0.09 + rng() * 0.06, rng))
  }

  // 2) 主平原草地（70% = 1,092 叢；low = 382）
  const plainTarget = 1560 - bankGrassRecs.length
  for (let attempt = 0; attempt < 36000 && plainGrassRecs.length < plainTarget; attempt++) {
    const x = MathUtils.lerp(-23.8, 23.8, rng())
    const z = MathUtils.lerp(6.2, 30.5, rng())
    const y = isPlainClear(x, z, false)
    if (y === null) continue
    const minD = attempt > 24000 ? 0.18 : 0.28
    if (!grassGrid.isFarEnough(x, z, minD)) continue
    grassGrid.add(x, z)
    grassSpots.push([x, z])
    const h = 0.42 + rng() * 0.36
    const w = 0.44 + rng() * 0.32
    const norm = meshTerrainNormal(x, z)
    plainGrassRecs.push(makeGroundRecord(x, y, z, w, h, false, norm, 0.09 + rng() * 0.06, rng))
  }

  // 3) 平原野花（280 朵，62% 聚落式點綴在草叢旁；low = 98）
  const flowerTarget = 280
  for (let attempt = 0; attempt < 18000 && flowerRecs.length < flowerTarget; attempt++) {
    let x: number
    let z: number
    if (grassSpots.length > 0 && rng() < 0.62) {
      const anchor = grassSpots[floor(rng() * grassSpots.length)]
      const a = rng() * TAU
      const d = 0.18 + rng() * 0.57
      x = anchor[0] + cos(a) * d
      z = anchor[1] + sin(a) * d
    } else {
      x = MathUtils.lerp(-23.6, 23.6, rng())
      z = MathUtils.lerp(6.2, 30.5, rng())
    }
    const y = isPlainClear(x, z, true)
    if (y === null) continue
    const minD = attempt > 12000 ? 0.2 : 0.3
    if (!flowerGrid.isFarEnough(x, z, minD)) continue
    flowerGrid.add(x, z)
    const h = 0.36 + rng() * 0.26
    const w = 0.36 + rng() * 0.26
    const norm = meshTerrainNormal(x, z)
    flowerRecs.push(makeGroundRecord(x, y, z, w, h, true, norm, 0.08 + rng() * 0.05, rng))
  }

  return {
    grassBuckets: [
      { items: bankGrassRecs, lowCount: 164 },
      { items: plainGrassRecs, lowCount: 382 },
    ],
    flowerBuckets: [{ items: flowerRecs, lowCount: 98 }],
  }
}

function buildAncientLeaves(puffs: AncientCrownPuff[], rng: () => number) {
  const bucketsA: StratifiedBucket[] = [], bucketsB: StratifiedBucket[] = []
  const shade = [0x87ba74, 0x99c981, 0xaad382, 0xb4db8d]
  const light = [0xc1e980, 0xd8f390, 0xe8f7a2, 0xfff3a7]
  let total = 0
  for (const p of puffs) {
    const hero = p.tier === 'hero'
    const core = p.outer ? 0 : hero ? 4 : p.tier === 'mid' ? 2 : 1
    const fringe = hero ? (p.outer ? 2 : 3) : 1
    const inner: InstanceRecord[] = [], outer: InstanceRecord[] = []
    const start = rng() * TAU
    const heading = atan2(p.z - p.crownCz, p.x - p.crownCx)
    for (let i = 0; i < core + fringe; i++) {
      // 葉心交疊，透光層沿枝端向外打散。用葉簇自身的橢球法線，避免整個樹冠同向。
      const rim = i >= core
      const a = start + i * 2.39996
      const spread = p.outer ? .35 : rim ? .61 + rng() * .25 : .18 + rng() * .24
      const dx = cos(a) * spread + (rim ? cos(heading) * .16 : 0)
      const dz = sin(a) * spread + (rim ? sin(heading) * .16 : 0)
      const dy = rim ? .13 + rng() * .78 : -.48 + rng() * .82
      const x = p.x + p.rx * dx, y = p.y + p.ry * dy, z = p.z + p.rz * dz
      const sway = (rim ? .067 : .038) + rng() * .025
      // 最強陣風 2.8 倍，水平位移上限 1.3、垂直 .35，另預留微拱卡片的厚度。
      const room = ancientCrownClearance(x, y, z) - sway * MAX_CANOPY_SWAY
      const aspect = .78 + rng() * .18
      const width = min(
        p.rx * ((rim ? 1.55 : 2.08) + rng() * .38) * (hero ? 1 : 1.22),
        2 * (room - .08) / hypot(1, aspect),
      )
      if (width < .38) continue
      const rec = makeCanopyRecord(
        x, y, z, p.x, p.y - .12 * p.ry, p.z, width, width * aspect,
        rim ? light : shade, sway, rim ? 1.05 : .64, rng, .82, rim ? .24 : .08,
      )
      if (rim) outer.push(rec)
      else inner.push(rec)
    }
    // 每簇保留深色骨架，按累計數分配零頭，避免遠景小簇各自四捨五入後失去層次。
    const n = inner.length + outer.length
    const low = round((total + n) * .45) - round(total * .45)
    const mid = max(low, round((total + n) * .70) - round(total * .70))
    const lowA = min(low, round(inner.length * .5))
    const midA = MathUtils.clamp(min(mid - (low - lowA), round(inner.length * .75)), lowA, inner.length)
    const lowB = low - lowA
    const midB = MathUtils.clamp(mid - midA, lowB, outer.length)
    if (inner.length) bucketsA.push({ items: inner, lowCount: lowA, midCount: midA })
    if (outer.length) bucketsB.push({ items: outer, lowCount: lowB, midCount: midB })
    total += n
  }
  return { bucketsA, bucketsB }
}

/**
 * 層 D-北：魔法森林北側近中景 8 棵實心巨樹附生叢簇（每簇 4 張緊密交叉貼皮，徹底移除懸空散葉）。
 * 嚴格執行 4 重淨空：首頁中央安全窗（含左右極值視差）、布條 A/B 視線走廊、
 * 18 段橋樑／梯子／棧道／支橋與 10 座樹屋球形保護區。
 */
function buildLayerDNorth(rng: () => number): {
  bucketsA: StratifiedBucket[]
  bucketsB: StratifiedBucket[]
} {
  // 直接對應 forestTrees.ts TREES 陣列中 8 棵近中景實心巨樹（嚴格貼合真實螺旋樹幹，無任何無樹空位）
  const northTrees: readonly {
    readonly index: number
    readonly tx: number
    readonly tz: number
    readonly girth: number
    readonly yMin: number
    readonly yMax: number
    readonly tufts: number
    readonly sizeRange: readonly [number, number]
  }[] = [
    // 左翼近中景實心巨樹
    { index: 1, tx: -8.0, tz: -4.0, girth: 1.75, yMin: 2.8, yMax: 10.6, tufts: 10, sizeRange: [1.1, 1.65] },
    { index: 6, tx: -15.2, tz: -8.0, girth: 1.9, yMin: 2.6, yMax: 9.8, tufts: 10, sizeRange: [1.15, 1.75] },
    { index: 10, tx: -11.5, tz: -15.5, girth: 1.8, yMin: 4.2, yMax: 11.2, tufts: 6, sizeRange: [1.15, 1.7] },
    { index: 2, tx: -4.75, tz: -7.65, girth: 1.06, yMin: 7.8, yMax: 11.2, tufts: 3, sizeRange: [1.0, 1.4] },
    // 右翼近中景實心巨樹（右前樹避開下方與右側紅屋區，僅貼於實心樹幹上半部）
    { index: 0, tx: 7.6, tz: -2.7, girth: 1.5, yMin: 6.4, yMax: 10.6, tufts: 10, sizeRange: [1.05, 1.6] },
    { index: 7, tx: 15.0, tz: -9.0, girth: 1.9, yMin: 2.8, yMax: 9.8, tufts: 10, sizeRange: [1.15, 1.75] },
    { index: 11, tx: 11.0, tz: -17.0, girth: 1.9, yMin: 4.2, yMax: 11.2, tufts: 6, sizeRange: [1.15, 1.7] },
    { index: 3, tx: 3.85, tz: -6.2, girth: 1.04, yMin: 7.8, yMax: 11.2, tufts: 3, sizeRange: [1.0, 1.4] },
  ]

  const northTreePointAt = (
    tr: (typeof northTrees)[number],
    y: number,
    theta: number,
    attachShell: number,
  ) => {
    const yLocal = y - 2
    const pitch = 1 + tr.girth * 0.55
    const sway = sin((yLocal * 0.2) / pitch + tr.index * 2) * tr.girth * 0.32
    const axisX = tr.tx + sway
    const axisZ = tr.tz - tr.girth * 0.2
    const zScale = sin(theta) > 0 ? 0.68 : 0.85
    const px = axisX + cos(theta) * tr.girth * 0.98 * attachShell
    const pz = axisZ + sin(theta) * tr.girth * zScale * attachShell
    return { axisX, axisZ, px, pz }
  }

  // 1) 首頁真實 PerspectiveCamera（桌機 16:9 中央＋左右極值視差）
  const makeCam = (px: number, py: number, pz: number, lx: number, ly: number, lz: number, aspect: number) => {
    const cam = new PerspectiveCamera(52, aspect, 0.1, 70)
    cam.position.set(px, py, pz)
    cam.lookAt(lx, ly, lz)
    cam.updateMatrixWorld(true)
    cam.updateProjectionMatrix()
    return cam
  }
  const desktopCams = [
    makeCam(0, 2.2, 14.75, 0, 2.45, 0, 16 / 9),
    makeCam(-1.45, 2.2, 14.75, -0.36, 2.45, 0, 16 / 9),
    makeCam(1.45, 2.2, 14.75, 0.36, 2.45, 0, 16 / 9),
  ]
  const tanHalfFov = tan((52 * DEG) * 0.5)

  // 2) 布條 A / B 視線走廊（含手機 9:16 相機 x = 6.6）
  const sightOrigins: readonly (readonly [number, number, number])[] = [
    [0, 2.2, 14.75],
    [-1.45, 2.2, 14.75],
    [1.45, 2.2, 14.75],
    [6.6, 2.2, 14.75],
  ]
  const bannerTargets: readonly (readonly [number, number, number])[] = [
    // 布條 A（中心與四角）
    [0, 4.66, -1.15],
    [-1.35, 5.08, -1.15],
    [1.35, 5.08, -1.15],
    [-1.35, 4.24, -1.15],
    [1.35, 4.24, -1.15],
    // 布條 B（中心與四角）
    [0.663, 2.95, -11.07],
    [-0.23, 3.24, -10.92],
    [1.55, 3.24, -11.22],
    [-0.23, 2.66, -10.92],
    [1.55, 2.66, -11.22],
  ]

  // 3) 18 段路線／橋樑／圓木道／支橋／梯子（3D 線段陣列 [ax, ay, az, bx, by, bz]）
  const walkwaySegs: readonly (readonly [number, number, number, number, number, number])[] = [
    // 主棧道（斜坡＋水平）
    [0, -1.73, 0.5, 0, 0.3, -9.0],
    [0, 0.3, -9.0, 0, 0.3, -24.0],
    // 主吊橋左右翼
    [-4.7, -1.0, 0.35, 0, -1.78, 0.35],
    [0, -1.78, 0.35, 4.7, -1.0, 0.35],
    // 高空圓木道（左中右三段近似波浪弧）
    [-7.65, 5.92, -1.15, -3.5, 5.16, -1.15],
    [-3.5, 5.16, -1.15, 3.5, 6.32, -1.15],
    [3.5, 6.32, -1.15, 7.65, 5.56, -1.15],
    // 遠景上層樹冠橋與下層圓木棧道
    [-3.6, 5.21, -10.6, 0.71, 4.26, -11.32],
    [0.71, 4.26, -11.32, 5.02, 4.81, -12.04],
    [-3.95, -2.02, -10.5, 4.83, -1.38, -11.6],
    // 左右林間繩梯（遠景）
    [-1.94, -1.9, -10.5, -1.94, 4.85, -10.5],
    [3.3, -1.5, -11.4, 3.3, 4.9, -11.4],
    // 5 座村落梯子
    [-5.45, -0.86, 0.8, -4.2, 2.06, 1.38], // 左樹屋梯
    [-3.75, 2.04, 0.68, -2.025, 5.42, -0.45], // 高空圓木梯
    [7.16, -2.18, 3.23, 7.02, -0.58, 2.64], // 右短梯
    [8.22, -0.62, 2.19, 8.77, 2.36, 2.13], // 空中木梯
    [10.66, -1.5, 2.37, 10.66, 2.36, 2.37], // 長繩梯
    // 2 座東側支橋
    [11.45, -1.8, 3.4, 10.94, -1.02, 5.18],
    [7.22, -2.54, 4.18, 8.55, -1.15, 5.98],
  ]

  const projVec = new Vector3()
  const isNorthCardSafe = (x: number, y: number, z: number, cardRadius: number): boolean => {
    // 1. 桌機首頁（含左右極限視差）中央安全窗檢查
    for (let i = 0; i < desktopCams.length; i++) {
      const cam = desktopCams[i]
      projVec.set(x, y, z)
      const camSpaceZ = -(projVec.clone().applyMatrix4(cam.matrixWorldInverse).z)
      if (camSpaceZ <= 0.5) continue
      projVec.project(cam)
      const ndcRy = cardRadius / (camSpaceZ * tanHalfFov)
      const ndcRx = ndcRy / cam.aspect
      if (abs(projVec.x) - ndcRx < 0.36 && projVec.y + ndcRy > -0.45 && projVec.y - ndcRy < 0.56) {
        return false
      }
    }

    // 2. 布條 A / B 視線走廊檢查
    const bannerClear = cardRadius + 1.15
    for (let i = 0; i < sightOrigins.length; i++) {
      const o = sightOrigins[i]
      for (let j = 0; j < bannerTargets.length; j++) {
        const tg = bannerTargets[j]
        if (pointSegDist3D(x, y, z, o[0], o[1], o[2], tg[0], tg[1], tg[2]) < bannerClear) {
          return false
        }
      }
    }

    // 3. 18 段橋樑／梯子／棧道／支橋淨空檢查
    const pathClear = cardRadius + 0.85
    for (let i = 0; i < walkwaySegs.length; i++) {
      const s = walkwaySegs[i]
      if (pointSegDist3D(x, y, z, s[0], s[1], s[2], s[3], s[4], s[5]) < pathClear) {
        return false
      }
    }

    return true
  }

  const bucketsA: StratifiedBucket[] = []
  const bucketsB: StratifiedBucket[] = []
  const cardsPerTuft = 4
  let tuftGlobalIdx = 0

  for (let tIdx = 0; tIdx < northTrees.length; tIdx++) {
    const tr = northTrees[tIdx]
    const placedAnchors: [number, number, number][] = []
    let placedTufts = 0

    for (let attempt = 0; attempt < tr.tufts * 80 && placedTufts < tr.tufts; attempt++) {
      const ay = MathUtils.lerp(tr.yMin, tr.yMax, rng())
      const theta = rng() * TAU
      const attachShell = MathUtils.lerp(0.72, 0.94, rng())
      const { axisX, axisZ, px: ax, pz: az } = northTreePointAt(tr, ay, theta, attachShell)
      const minAnchorDist = attempt > tr.tufts * 45 ? 0.55 : 0.9
      if (placedAnchors.some(([ox, oy, oz]) => hypot(ax - ox, ay - oy, az - oz) < minAnchorDist)) continue

      const outDx = ax - axisX
      const outDz = az - axisZ
      const outLen = max(1e-5, hypot(outDx, outDz))
      const rx = outDx / outLen
      const rz = outDz / outLen
      const tx = -rz
      const tz = rx

      const tuftA: InstanceRecord[] = []
      const tuftB: InstanceRecord[] = []
      let tuftOk = true

      for (let k = 0; k < cardsPerTuft; k++) {
        const ang = (k / cardsPerTuft) * TAU + rng() * 0.45
        const tangOff = cos(ang) * (0.22 + rng() * 0.16)
        const vertOff = sin(ang) * (0.22 + rng() * 0.16)
        const radOff = 0.04 + rng() * 0.16
        const px = ax + tx * tangOff + rx * radOff
        const py = ay + vertOff
        const pz = az + tz * tangOff + rz * radOff
        const size = MathUtils.lerp(tr.sizeRange[0], tr.sizeRange[1], rng())

        if (hypot(px - axisX, pz - axisZ) > tr.girth * 1.16 || !isNorthCardSafe(px, py, pz, size * 0.55)) {
          tuftOk = false
          break
        }

        const width = size * (0.94 + rng() * 0.14)
        const height = size * (0.88 + rng() * 0.14)
        const sway = 0.08 + rng() * 0.06
        if (treeHouseClearance(px, py, pz) < hypot(width / 2, height / 2, .06) + sway * MAX_CANOPY_SWAY) {
          tuftOk = false
          break
        }
        const rec = makeCanopyRecord(
          px,
          py,
          pz,
          axisX,
          ay - 0.3,
          axisZ,
          width,
          height,
          FOREST_LEAF_PALETTE,
          sway,
          0.78,
          rng,
          0.6,
          0.14,
        )
        if ((k & 1) === 0) tuftA.push(rec)
        else tuftB.push(rec)
      }

      if (!tuftOk) continue
      placedAnchors.push([ax, ay, az])
      const keepInLow = (tuftGlobalIdx & 1) === 0
      bucketsA.push({ items: tuftA, lowCount: keepInLow ? tuftA.length : 0 })
      bucketsB.push({ items: tuftB, lowCount: keepInLow ? tuftB.length : 0 })
      tuftGlobalIdx++
      placedTufts++
    }
  }

  return { bucketsA, bucketsB }
}

// ============================================================================
// 6. Three.js r187 MeshLambertMaterial + onBeforeCompile 著色器注入
// ============================================================================

interface FoliageSharedUniforms {
  uTime: { value: number }
  uWindStrength: { value: number }
  uWindDir: { value: Vector2 }
  uSunDir: { value: Vector3 }
  uSunColor: { value: Color }
  uSunIntensity: { value: number }
  uNight: { value: number }
  uDusk: { value: number }
  uOvercast: { value: number }
  uDread: { value: number }
}

const VERT_COMMON_INJECT = /* glsl */ `
#include <common>
attribute vec4 aFoliage;
attribute vec3 aSphereNormal;
attribute float aSwayPhase;
uniform float uTime;
uniform float uWindStrength;
uniform float uIsCanopy;
uniform vec2 uWindDir;
varying vec3 vWorldPos;
varying vec3 vCustomNormal;
varying vec3 vWorldNormal;
varying vec4 vFoliage;
varying vec2 vLeafUv;
`

const VERT_PROJECT_INJECT = /* glsl */ `
vec4 localPos = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  localPos = batchingMatrix * localPos;
#endif
#ifdef USE_INSTANCING
  localPos = instanceMatrix * localPos;
#endif
vec4 wp = modelMatrix * localPos;

vec2 leafUv = uv;

if ( uIsCanopy < 0.5 ) {
  // 草叢／野花：uv.y = 0 根部完全鎖死，草尖隨世界行進風波拋物線搖曳
  float bend = smoothstep( 0.02, 1.0, leafUv.y );
  bend *= bend;
  float wave = sin( uTime * 1.9 + dot( wp.xz, vec2( 0.42, 0.31 ) ) + aSwayPhase );
  float flutter = 0.35 * sin( uTime * 4.3 + wp.x * 1.7 - wp.z * 1.3 + aSwayPhase * 2.1 );
  vec2 swayXZ = uWindDir * ( wave * 0.65 + 0.35 + flutter ) * aFoliage.y * uWindStrength * bend;
  wp.xz += swayXZ;
  wp.y -= length( swayXZ ) * 0.16;
} else {
  // 樹冠葉片：整簇呼吸搖曳＋葉緣微顫
  float edge = 0.45 + 0.55 * clamp( length( leafUv - 0.5 ) * 2.0, 0.0, 1.0 );
  float wave = sin( uTime * 1.45 + dot( wp.xyz, vec3( 0.35, 0.25, 0.31 ) ) + aSwayPhase );
  float micro = 0.30 * sin( uTime * 3.8 + wp.x * 1.3 + wp.y * 1.9 + aSwayPhase * 3.0 );
  wp.xz += uWindDir * ( wave + micro ) * aFoliage.y * uWindStrength * edge;
  wp.y += 0.35 * cos( uTime * 1.8 + aSwayPhase + wp.z * 0.4 ) * aFoliage.y * uWindStrength * edge;
}

vWorldPos = wp.xyz;
vFoliage = aFoliage;
vLeafUv = leafUv;
vec3 wnRaw = mat3( modelMatrix ) * aSphereNormal;
vec3 wn = length( wnRaw ) > 1e-5 ? normalize( wnRaw ) : vec3( 0.0, 1.0, 0.0 );
vWorldNormal = wn;
vec3 vnRaw = ( viewMatrix * vec4( wn, 0.0 ) ).xyz;
vCustomNormal = length( vnRaw ) > 1e-5 ? normalize( vnRaw ) : vec3( 0.0, 0.0, 1.0 );
// 使後續 shadowmap_vertex 採樣法線偏移也沿朝上／球面法線，杜絕雙面卡片背面陰影條紋
transformedNormal = vCustomNormal;

vec4 mvPosition = viewMatrix * wp;
gl_Position = projectionMatrix * mvPosition;
`

const VERT_WORLDPOS_INJECT = /* glsl */ `
#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
  vec4 worldPosition = wp;
#endif
`

const FRAG_COMMON_INJECT = /* glsl */ `
#include <common>
uniform float uTime;
uniform float uWindStrength;
uniform vec2 uWindDir;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform float uNight;
uniform float uDusk;
uniform float uOvercast;
uniform float uDread;
uniform float uIsCanopy;
varying vec3 vWorldPos;
varying vec3 vCustomNormal;
varying vec3 vWorldNormal;
varying vec4 vFoliage;
varying vec2 vLeafUv;
`

const FRAG_ALPHATEST_INJECT = /* glsl */ `
#ifdef USE_ALPHATEST
  float mipBias = 0.0;
  #ifdef USE_FOG
    mipBias = clamp( vFogDepth * 0.0045, 0.0, 0.14 );
  #endif
  if ( diffuseColor.a < max( uIsCanopy > 0.5 ? 0.40 : 0.24, alphaTest - mipBias ) ) discard;
#endif
`

const FRAG_NORMAL_BEGIN_INJECT = /* glsl */ `
// 保留 faceDirection 宣告但不翻轉雙面法線，統一使用球面／朝上散射法線消除硬暗折線
float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
vec3 normal = length( vCustomNormal ) > 1e-5 ? normalize( vCustomNormal ) : vec3( 0.0, 0.0, 1.0 );
vec3 nonPerturbedNormal = normal;
`

const FRAG_OPAQUE_INJECT = /* glsl */ `
float ao = uIsCanopy > 0.5
  ? mix( 0.78, 1.06, clamp( vWorldNormal.y * 0.5 + 0.5, 0.0, 1.0 ) )
  : mix( 0.66, 1.06, smoothstep( 0.0, 0.78, vLeafUv.y ) );
outgoingLight *= ao * vFoliage.w;

vec3 toCam = cameraPosition - vWorldPos;
vec3 viewDir = length( toCam ) > 1e-5 ? normalize( toCam ) : vec3( 0.0, 0.0, 1.0 );
float viewBack = pow( clamp( dot( -viewDir, uSunDir ), 0.0, 1.0 ), 3.0 );
float wrapBack = clamp( dot( -vWorldNormal, uSunDir ) * 0.5 + 0.5, 0.0, 1.0 );
vec3 viewPosDir = length( vViewPosition ) > 1e-5 ? normalize( vViewPosition ) : vec3( 0.0, 0.0, 1.0 );
float rim = pow( clamp( 1.0 - abs( dot( normal, viewPosDir ) ), 0.0, 1.0 ), 2.0 ) * 0.30;
float tipMask = uIsCanopy > 0.5 ? 1.0 : smoothstep( 0.14, 0.95, vLeafUv.y );
float sssMask = ( viewBack * 0.90 + wrapBack * 0.22 + rim * viewBack ) * vFoliage.z * tipMask;

vec3 baseSssTint = mix( vec3( 0.42, 0.52, 0.14 ), vec3( 0.62, 0.36, 0.12 ), uDusk * ( 1.0 - uNight ) );
vec3 sssTint = baseSssTint * mix( vec3( 1.0 ), clamp( uSunColor, vec3( 0.55 ), vec3( 1.20 ) ), 0.35 );
float sssEnv = uSunIntensity * ( 1.0 - uNight ) * ( 1.0 - uOvercast * 0.7 ) * ( 1.0 - uDread );
vec3 sssGlow = diffuseColor.rgb * sssTint * sssMask * sssEnv;

// BOTW 風浪葉尖亮帶（Traveling Wind Gust Sheen）：世界空間行進風波於葉尖疊加柔和暖金綠微光。
float gustCoord = dot( vWorldPos.xz, uWindDir ) * 0.24 - uTime * 1.45;
float gustCross = dot( vWorldPos.xz, vec2( -uWindDir.y, uWindDir.x ) ) * 0.11;
float gustWave = 0.5 + 0.5 * sin( gustCoord + sin( gustCross + uTime * 0.35 ) * 0.95 );
float gustCrest = smoothstep( 0.52, 0.96, gustWave );
float gustWindBoost = clamp( ( uWindStrength - 0.6 ) * 0.55, 0.35, 1.35 );
float sheenTip = uIsCanopy > 0.5
  ? ( 0.42 + 0.58 * clamp( length( vLeafUv - 0.5 ) * 2.0, 0.0, 1.0 ) ) * clamp( vWorldNormal.y * 0.45 + 0.65, 0.25, 1.0 )
  : smoothstep( 0.38, 0.98, vLeafUv.y );
vec3 sheenTint = mix( vec3( 0.72, 0.94, 0.36 ), vec3( 0.96, 0.72, 0.34 ), uDusk * ( 1.0 - uNight ) );
float sheenAmt = gustCrest * sheenTip * gustWindBoost * sssEnv * ( uIsCanopy > 0.5 ? 0.19 : 0.24 );
vec3 gustSheen = mix( diffuseColor.rgb, vec3( 0.85, 0.95, 0.52 ), 0.35 ) * sheenTint * sheenAmt;

// 線性上限嚴格壓在 < 1.04（EffectComposer Bloom 門檻 1.12 以下），防過曝爆白
outgoingLight = min( outgoingLight + sssGlow + gustSheen, vec3( 1.03 ) );

#include <opaque_fragment>
`

function createFoliageMaterial(
  kind: 'canopy' | 'ground',
  shared: FoliageSharedUniforms,
): MeshLambertMaterial {
  const mat = new MeshLambertMaterial({
    color: 0xffffff,
    fog: true,
    side: DoubleSide,
    transparent: false,
    alphaTest: 0.42,
    depthWrite: true,
  })
  const isCanopyVal = kind === 'canopy' ? 1.0 : 0.0
  const cacheKey = kind === 'canopy' ? 'maple-foliage-canopy-v2' : 'maple-foliage-ground-v2'
  mat.customProgramCacheKey = () => cacheKey
  mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uTime = shared.uTime
    shader.uniforms.uWindStrength = shared.uWindStrength
    shader.uniforms.uWindDir = shared.uWindDir
    shader.uniforms.uSunDir = shared.uSunDir
    shader.uniforms.uSunColor = shared.uSunColor
    shader.uniforms.uSunIntensity = shared.uSunIntensity
    shader.uniforms.uNight = shared.uNight
    shader.uniforms.uDusk = shared.uDusk
    shader.uniforms.uOvercast = shared.uOvercast
    shader.uniforms.uDread = shared.uDread
    shader.uniforms.uIsCanopy = { value: isCanopyVal }

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', VERT_COMMON_INJECT)
      .replace('#include <project_vertex>', VERT_PROJECT_INJECT)
      .replace('#include <worldpos_vertex>', VERT_WORLDPOS_INJECT)

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FRAG_COMMON_INJECT)
      .replace('#include <alphatest_fragment>', FRAG_ALPHATEST_INJECT)
      .replace('#include <normal_fragment_begin>', FRAG_NORMAL_BEGIN_INJECT)
      .replace('#include <opaque_fragment>', FRAG_OPAQUE_INJECT)
  }
  return mat
}

// ============================================================================
// 7. 主匯出函式：addFoliageUpgrade
// ============================================================================

const DEFAULT_SUN_DIR = new Vector3(5, 12, 5).normalize()

export function addFoliageUpgrade(
  parent: Object3D,
  opts: FoliageUpgradeOptions,
): FoliageUpgradeHandle {
  const rng = mulberry32(20261219)
  const maxAniso = max(1, opts.maxAnisotropy ?? 4)
  const enableHenesys = opts.enableHenesys ?? false
  let currentTier: QualityTier = opts.tier
  let disposed = false

  const root = new Group()
  root.name = 'Forest Foliage Upgrade'
  root.userData.noShadow = true
  root.userData.noAo = true

  const henesysGroup = new Group()
  henesysGroup.name = 'Henesys Foliage Upgrade'
  henesysGroup.visible = false
  henesysGroup.userData.noShadow = true
  henesysGroup.userData.noAo = true

  const cabinGroup = new Group()
  cabinGroup.name = 'Cabin Foliage Upgrade'
  cabinGroup.visible = false
  cabinGroup.userData.noShadow = true
  cabinGroup.userData.noAo = true

  const forestGroup = new Group()
  forestGroup.name = 'Forest Canopy Upgrade'
  forestGroup.visible = false
  forestGroup.userData.noShadow = true
  forestGroup.userData.noAo = true

  root.add(henesysGroup, cabinGroup, forestGroup)
  parent.add(root)

  const shared: FoliageSharedUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 1.0 },
    uWindDir: { value: new Vector2(0.84, 0.54).normalize() },
    uSunDir: { value: DEFAULT_SUN_DIR.clone() },
    uSunColor: { value: new Color(1, 1, 1) },
    uSunIntensity: { value: 1.0 },
    uNight: { value: 0.0 },
    uDusk: { value: 0.0 },
    uOvercast: { value: 0.0 },
    uDread: { value: 0.0 },
  }

  // 4 個材質（共用最多 2 份 shader program：canopy / ground）
  const matLeafA = createFoliageMaterial('canopy', shared)
  const matLeafB = createFoliageMaterial('canopy', shared)
  const matGrass = createFoliageMaterial('ground', shared)
  const matFlower = createFoliageMaterial('ground', shared)
  const slotMaterials: Record<TexSlot, MeshLambertMaterial> = {
    leafA: matLeafA,
    leafB: matLeafB,
    grass: matGrass,
    flower: matFlower,
  }

  // 建構灰石環橋淨空資料；僅在 enableHenesys 啟用時才計算 68×48 地形網格與 2,500+ 閒置弓箭手村實例
  const bridge = computeBridgeSpatialData()
  const managed: ManagedInstancedMesh[] = []

  if (enableHenesys) {
    const { meshTerrainY, meshTerrainNormal } = buildTerrainGrid()
    const layerA = buildLayerA(rng)
    const layerDSouth = buildLayerDSouth(bridge, rng)
    const layerB = buildLayerB(bridge, rng, true)
    const layerC = buildLayerC(meshTerrainY, meshTerrainNormal, bridge, rng)
    managed.push(
      createManagedInstancedMesh(
        'henesysCanopyA',
        'canopy',
        matLeafA,
        'leafA',
        stratifyBuckets([...layerA.bucketsA, ...layerDSouth.bucketsA], rng),
        henesysGroup,
      ),
      createManagedInstancedMesh(
        'henesysCanopyB',
        'canopy',
        matLeafB,
        'leafB',
        stratifyBuckets([...layerA.bucketsB, ...layerDSouth.bucketsB], rng),
        henesysGroup,
      ),
      createManagedInstancedMesh(
        'henesysGrass',
        'ground',
        matGrass,
        'grass',
        stratifyBuckets([...layerB.henesysGrassBuckets, ...layerC.grassBuckets], rng),
        henesysGroup,
      ),
      createManagedInstancedMesh(
        'henesysFlowers',
        'ground',
        matFlower,
        'flower',
        stratifyBuckets([...layerB.henesysFlowerBuckets, ...layerC.flowerBuckets], rng),
        henesysGroup,
      ),
      createManagedInstancedMesh(
        'cabinGrass',
        'ground',
        matGrass,
        'grass',
        stratifyBuckets(layerB.cabinGrassBuckets, rng),
        cabinGroup,
      ),
      createManagedInstancedMesh(
        'cabinFlowers',
        'ground',
        matFlower,
        'flower',
        stratifyBuckets(layerB.cabinFlowerBuckets, rng),
        cabinGroup,
      ),
    )
  } else {
    const layerB = buildLayerB(bridge, rng, false)
    managed.push(
      createManagedInstancedMesh(
        'cabinGrass',
        'ground',
        matGrass,
        'grass',
        stratifyBuckets(layerB.cabinGrassBuckets, rng),
        cabinGroup,
      ),
      createManagedInstancedMesh(
        'cabinFlowers',
        'ground',
        matFlower,
        'flower',
        stratifyBuckets(layerB.cabinFlowerBuckets, rng),
        cabinGroup,
      ),
    )
  }

  const layerDNorth = buildLayerDNorth(rng)
  managed.push(
    createManagedInstancedMesh(
      'forestCanopyA',
      'canopy',
      matLeafA,
      'leafA',
      stratifyBuckets(layerDNorth.bucketsA, rng),
      forestGroup,
    ),
    createManagedInstancedMesh(
      'forestCanopyB',
      'canopy',
      matLeafB,
      'leafB',
      stratifyBuckets(layerDNorth.bucketsB, rng),
      forestGroup,
    ),
  )

  if (opts.ancientCrowns) {
    const { bucketsA, bucketsB } = buildAncientLeaves(opts.ancientCrowns.forestPuffs, rng)
    managed.push(
      createManagedInstancedMesh('forestCrownA', 'canopy', matLeafA, 'leafA', stratifyBuckets(bucketsA, rng), forestGroup),
      createManagedInstancedMesh('forestCrownB', 'canopy', matLeafB, 'leafB', stratifyBuckets(bucketsB, rng), forestGroup),
    )
  }

  // 追蹤貼圖載入狀態，載入完成前對應 InstancedMesh 嚴格維持 visible = false 防黑塊閃現
  const texLoaded: Record<TexSlot, boolean> = {
    leafA: false,
    leafB: false,
    grass: false,
    flower: false,
  }
  const textures = new Set<Texture>()
  let loadNotifyTimer: ReturnType<typeof setTimeout> | null = null

  const targetAnisotropy = (tier: QualityTier): number => min(tier === 'high' ? 4 : 2, maxAniso)

  const applyTier = (tier: QualityTier): void => {
    currentTier = tier
    for (let i = 0; i < managed.length; i++) {
      const item = managed[i]
      item.mesh.count = min(item.counts[tier], item.counts.high)
    }
    const aniso = targetAnisotropy(tier)
    for (const tex of textures) {
      if (tex.anisotropy !== aniso) {
        tex.anisotropy = aniso
        tex.needsUpdate = true
      }
    }
  }
  applyTier(currentTier)

  const syncMeshVisibility = (): void => {
    for (let i = 0; i < managed.length; i++) {
      const item = managed[i]
      item.mesh.visible = texLoaded[item.slot]
    }
  }

  const scheduleTextureLoadNotify = (): void => {
    if (!opts.onTextureLoad || disposed) return
    if (loadNotifyTimer !== null) clearTimeout(loadNotifyTimer)
    loadNotifyTimer = setTimeout(() => {
      loadNotifyTimer = null
      if (!disposed) opts.onTextureLoad?.()
    }, 16)
  }

  // 非同步載入 4 張 WebP 貼圖（SSR 安全：無 document 時跳過）
  if (typeof document !== 'undefined') {
    const loader = new TextureLoader()
    const entries: readonly (readonly [TexSlot, string])[] = [
      ['leafA', leafAUrl],
      ['leafB', leafBUrl],
      ['grass', grassUrl],
      ['flower', flowerUrl],
    ]
    for (const [slot, url] of entries) {
      loader.load(url, (tex: Texture) => {
        if (disposed) {
          tex.dispose()
          return
        }
        tex.colorSpace = SRGBColorSpace
        tex.wrapS = ClampToEdgeWrapping
        tex.wrapT = ClampToEdgeWrapping
        tex.generateMipmaps = true
        tex.anisotropy = targetAnisotropy(currentTier)
        textures.add(tex)

        const mat = slotMaterials[slot]
        mat.map = tex
        mat.needsUpdate = true

        texLoaded[slot] = true
        syncMeshVisibility()
        scheduleTextureLoadNotify()
      })
    }
  }

  let windTime = 0
  let lastTime: number | null = null

  return {
    update(frame: FoliageUpgradeFrame): void {
      if (disposed) return

      const dt = lastTime === null || frame.paused ? 0 : MathUtils.clamp(frame.t - lastTime, 0, 0.1)
      lastTime = frame.t
      if (dt > 0) {
        windTime += dt
        shared.uTime.value = windTime
      }

      const windFactor = max(MathUtils.clamp(frame.storm, 0, 1), MathUtils.clamp(frame.gust / 13.0, 0, 1))
      shared.uWindStrength.value = MathUtils.lerp(1.0, 2.8, windFactor)

      if (frame.sunDir && frame.sunDir.lengthSq() > 1e-8) {
        shared.uSunDir.value.copy(frame.sunDir).normalize()
      } else {
        shared.uSunDir.value.copy(DEFAULT_SUN_DIR)
      }

      if (frame.sunColor) {
        shared.uSunColor.value.copy(frame.sunColor)
      } else {
        shared.uSunColor.value.setRGB(1, 1, 1)
      }

      shared.uSunIntensity.value = MathUtils.clamp(frame.sunIntensity / 2.65, 0, 1.4)
      shared.uNight.value = MathUtils.clamp(frame.night, 0, 1)
      shared.uDusk.value = MathUtils.clamp(frame.dusk, 0, 1)
      shared.uOvercast.value = MathUtils.clamp(frame.overcast, 0, 1)
      shared.uDread.value = MathUtils.clamp(frame.dread, 0, 1)

      henesysGroup.visible = enableHenesys && frame.henesysVisible
      cabinGroup.visible = frame.cabinVisible
      forestGroup.visible = frame.forestVisible
    },

    setTier(tier: QualityTier): void {
      if (disposed || tier === currentTier) return
      applyTier(tier)
    },

    dispose(): void {
      if (disposed) return
      disposed = true

      if (loadNotifyTimer !== null) {
        clearTimeout(loadNotifyTimer)
        loadNotifyTimer = null
      }

      root.removeFromParent()
      forestGroup.clear()

      const meshSet = new Set<InstancedMesh>()
      const geoSet = new Set<BufferGeometry>()
      const matSet = new Set<Material>([matLeafA, matLeafB, matGrass, matFlower])

      for (let i = 0; i < managed.length; i++) {
        meshSet.add(managed[i].mesh)
        geoSet.add(managed[i].geometry)
      }

      for (const m of meshSet) m.dispose()
      for (const g of geoSet) g.dispose()
      for (const mat of matSet) mat.dispose()
      for (const tex of textures) tex.dispose()

      meshSet.clear()
      geoSet.clear()
      matSet.clear()
      textures.clear()
      managed.length = 0
      root.clear()
    },
  }
}
