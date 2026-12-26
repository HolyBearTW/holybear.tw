import cottageWindowArchUrl from '../assets/cottage-window-arch.webp?url'
import lanternWarmGlassUrl from '../assets/lantern-warm-glass.webp?url'
import villageFlowersUrl from '../assets/village-flowers.webp?url'
import leafOliveSprayUrl from '../assets/pbr/leaf-olive-spray.webp?url'
import cabinCakeTopUrl from '../assets/cabin-cake-top.webp?url'
import cabinCakeSideUrl from '../assets/cabin-cake-side.webp?url'
import cabinPotionGlowUrl from '../assets/cabin-potion-glow.webp?url'
import cabinFireplaceFlameUrl from '../assets/cabin-fireplace-flame.webp?url'
import atlas3BarrelUrl from '../assets/atlas3-barrel.webp?url'
import atlas3ShieldUrl from '../assets/atlas3-shield.webp?url'
import loftLibraryUrl from '../assets/loft-library.webp?url'
import atlas2ParchmentMapUrl from '../assets/atlas2-parchment-map.webp?url'
import atlas2GlobeUrl from '../assets/atlas2-globe.webp?url'
import atlas2KnitBlueUrl from '../assets/atlas2-knit-blue.webp?url'
import {
  AdditiveBlending,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  ClampToEdgeWrapping,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Path,
  PlaneGeometry,
  PointLight,
  Quaternion,
  RepeatWrapping,
  RGBAFormat,
  RingGeometry,
  SRGBColorSpace,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TextureLoader,
  TorusGeometry,
  TubeGeometry,
  UnsignedByteType,
  Vector2,
  Vector3,
  type Material,
  type MeshStandardMaterialParameters,
  type Side,
  type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { InteriorLight } from './forestScene'

export type Place = { x: number; y: number; z: number; yaw: number; scale?: number }
export type CottageVariant = 'orange' | 'yellow' | 'blue' | 'halfTimber'
export type CottageKey = 'windmill' | CottageVariant

export interface InteriorZone {
  kind: 'circle' | 'box'
  cx: number
  cz: number
  radius?: number
  halfW?: number
  halfD?: number
  yaw?: number
  obstacles?: readonly { cx: number; cz: number; radius: number }[]
}

export interface CottageDoorInteriorInfo {
  readonly key: CottageKey
  readonly label: string
  readonly center: Readonly<{ x: number; y: number; z: number }>
  readonly yaw: number
  readonly scale: number
  readonly doorWorld: Readonly<{ x: number; y: number; z: number }>
  readonly doorNormal: Readonly<{ x: number; z: number }>
  readonly doorHalfWidth: number
  readonly outsideStand: Readonly<{ x: number; y: number; z: number }>
  readonly insideStand: Readonly<{ x: number; y: number; z: number }>
  readonly collisionRadius: number
  readonly interiorRadius: number
  readonly interiorZones: readonly InteriorZone[]
  readonly floorWorldY: number
  readonly interiorEyeHeight: number
  readonly interiorShowDist: number
  readonly state: {
    interiorVisible: boolean
    doorOpen: boolean
    openAmount: number
    playerInside: boolean
  }
}

export interface ProximityUpdateOpts {
  autoOpen?: boolean
  autoOpenDist?: number
  paused?: boolean
}

export interface ProximityUpdateResult {
  nearestDoorIdx: number
  insideCottageKey: CottageKey | null
  floorY: number | null
  eyeHeight: number | null
}

export interface CollisionResolveResult {
  x: number
  z: number
  hitWall: boolean
  insideKey: CottageKey | null
  floorY: number | null
  eyeHeight: number | null
}

export interface WindmillCottagesOpts {
  externalInteriorLight?: boolean
  windmill: Place
  houses: (Place & { variant: CottageVariant })[]
  rainbow?: { x: number; y: number; z: number; innerR: number; outerR: number; yaw?: number }
}

export interface WindmillCottagesHandle {
  readonly interiorLight: InteriorLight
  group: Object3D
  readonly cottages: readonly CottageDoorInteriorInfo[]
  update: (
    t: number,
    storm: number,
    gust: number,
    night: boolean,
    dusk: number,
    dread: number,
    overcast: number,
    fogColor: Color,
    fogNear: number,
    fogFar: number,
    paused: boolean,
    bloom: boolean,
  ) => void
  updateProximity: (
    px: number,
    py: number,
    pz: number,
    dt: number,
    opts?: ProximityUpdateOpts,
  ) => ProximityUpdateResult
  setDoorOpen: (key: CottageKey, open: boolean) => void
  resolveCollision: (
    prevWx: number,
    prevWz: number,
    nextWx: number,
    nextWz: number,
    playerRadius?: number,
  ) => CollisionResolveResult
  dispose: () => void
}

type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }

type PbrKind =
  | 'stone-carved'
  | 'cottage-brick'
  | 'stone-crazy-wall'
  | 'stone-flagstone'
  | 'timber-carved'
  | 'wood-plank'
  | 'plaster-cream'
  | 'mushroom-cap'
  | 'roof-shingle'
  | 'meadow-grass'
  | 'ancient-moss'
  | 'fabric-woven'
  | 'forged-iron'
  | 'aged-brass'
  | 'clock-enamel'
  | null

interface PbrMatOpts {
  kind: PbrKind
  color?: number
  roughness?: number
  metalness?: number
  envMapIntensity?: number
  normalScale?: number
  tileScale?: number
  triplanar?: boolean
  uvMapped?: boolean
  normalOnly?: boolean
  albedoStrength?: number
  flatShading?: boolean
  vertexColors?: boolean
  side?: Side
  transparent?: boolean
  opacity?: number
  depthWrite?: boolean
  emissive?: number
  emissiveIntensity?: number
  subsurface?: number
  base?: MeshStandardMaterialParameters
}

type StaticBucket =
  | 'brick'
  | 'crazyStone'
  | 'carvedStone'
  | 'timber'
  | 'plank'
  | 'plaster'
  | 'mushroom'
  | 'roofShingle'
  | 'foliage'
  | 'soil'
  | 'terracotta'
  | 'eggshell'
  | 'flowerCards'
  | 'leafCards'
  | 'enamel'
  | 'metal'
  | 'glowWindow'
  | 'glowLamp'

type RotorBucket = 'rotorWood' | 'rotorSail'
type BucketKey = StaticBucket | RotorBucket

type ProfilePt = readonly [number, number]
type ColorFn = (lx: number, ly: number, lz: number, nx: number, ny: number, nz: number, out: Color) => void

const PI = Math.PI
const TAU = PI * 2
const WHITE = 0xffffff
const BASE_SINK_Y = -0.35

// ── 色彩表（對應 6 張 UE5 弓箭手村參考原圖） ──
const C_YELLOW_CAP = 0xf2de72
const C_YELLOW_CAP_H = 0xf5e585
const C_YELLOW_CAP_L = 0xe7ce56
const C_YELLOW_RIM = 0xfcf2ca

const C_ORANGE_CAP = 0xe87b42
const C_ORANGE_CAP_RED = 0xe46b38
const C_ORANGE_CAP_TOP = 0xf2935a
const C_ORANGE_CAP_LOW = 0xd65e2e
const C_ORANGE_RIM = 0xf9e8c8

const C_BLUE_CAP = 0x4d92d6
const C_BLUE_CAP_TOP = 0x6eaee6
const C_BLUE_CAP_LOW = 0x3b79bc
const C_BLUE_RIM = 0xe9f2fb

const C_GILL_DARK = 0x6f4324
const C_GILL_CREAM = 0xf6e8c8
const C_SPOT_CREAM = 0xf8e5ad
const C_SPOT_BLUE = 0xf6f2e6

const C_BRICK_LIGHT = 0xc5c3be
const C_BRICK_WARM = 0xbcb8b1
const C_BRICK_BASE = 0xa9a59e
const C_STONE_CRAZY = 0x9ea2a6
const C_STONE_CARVED = 0xb4b7bb
const C_STONE_ARCH = 0xc2c5c8

const C_PLASTER = 0xf4ead8
const C_PLASTER_WARM = 0xf7ebd6
const C_TIMBER_DARK = 0x523426
const C_TIMBER_MID = 0x6a4431
const C_TIMBER_INNER = 0x3c2419
const C_PLANK_DOOR = 0x7b4f36
const C_PLANK_HONEY = 0xa6744e
const C_PLANK_END = 0xdab082
const C_FENCE_WHITE = 0xeae1cf
const C_FENCE_RAIL = 0xdfd4bf
const C_FENCE_MOSS = 0x6f754c
const C_FENCE_MUD = 0x7c6a4f
const C_SAIL_CREAM = 0xf7eedc
const C_SAIL_STRIPE = 0xebe0c9

const C_NEST_BASE = 0x7f6835
const C_NEST_MID = 0x9b8248
const C_NEST_LIGHT = 0xb79d5f
const C_EGG_WHITE = 0xf4eee2
const C_POT_PINK = 0xd9806c
const C_POT_RIM = 0xe4927f
const C_SOIL = 0x4a3325
const C_MAILBOX_RED = 0xd84b45
const C_MAILBOX_SLOT = 0x1d1410

const C_LEAF_DEEP = 0x3f7a2f
const C_LEAF_MID = 0x599b3c
const C_LEAF_BRIGHT = 0x7ec04c
const C_FLOWER_WHITE = 0xfcf0f4
const C_FLOWER_PINK = 0xf7b9ce
const C_FLOWER_LILAC = 0xb9c2f5
const C_FLOWER_YELLOW = 0xffe484

const C_BRASS = 0xe6b960
const C_IRON = 0x9aa2ad
const C_FORGED_IRON = 0x3b4048

const C_GLOW_WIN = 0xffe296
const C_GLOW_WIN_SOFT = 0xffd578
const C_GLOW_LAMP = 0xfff0b8
const C_GLOW_RIM = 0xffecb5

// ── 確定性亂數與數學輔助 ──
function createRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453
  return n - Math.floor(n)
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = MathUtils.clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function contactAo(localY: number, minAo = 0.62, topY = 0.72): number {
  return MathUtils.lerp(minAo, 1.0, smoothstep(-0.04, topY, localY))
}

function createFallbackStandard(opts: PbrMatOpts): MeshStandardMaterial {
  const params: MeshStandardMaterialParameters = opts.base ? { ...opts.base } : {}
  if (opts.color !== undefined) params.color = opts.color
  if (opts.roughness !== undefined) params.roughness = opts.roughness
  if (opts.metalness !== undefined) params.metalness = opts.metalness
  if (opts.envMapIntensity !== undefined) params.envMapIntensity = opts.envMapIntensity
  if (opts.flatShading !== undefined) params.flatShading = opts.flatShading
  if (opts.vertexColors !== undefined) params.vertexColors = opts.vertexColors
  if (opts.side !== undefined) params.side = opts.side
  if (opts.transparent !== undefined) params.transparent = opts.transparent
  if (opts.opacity !== undefined) params.opacity = opts.opacity
  if (opts.depthWrite !== undefined) params.depthWrite = opts.depthWrite
  if (opts.emissive !== undefined) params.emissive = opts.emissive
  if (opts.emissiveIntensity !== undefined) params.emissiveIntensity = opts.emissiveIntensity
  return new MeshStandardMaterial(params)
}

function makeSolidSrgbTexture(r: number, g: number, b: number): DataTexture {
  const tex = new DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, RGBAFormat, UnsignedByteType)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

/** 依幾何局部 XY 包圍盒正規化平面 UV 至 [uMin, uMax] × [vMin, vMax]，讓手繪拱窗貼圖清晰不拉伸。 */
function normalizePlanarXYUv(
  geo: BufferGeometry,
  uMin = 0,
  uMax = 1,
  vMin = 0,
  vMax = 1,
): BufferGeometry {
  const pos = geo.getAttribute('position') as Float32BufferAttribute | undefined
  if (!pos || pos.count === 0) return geo
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  const spanX = Math.max(1e-6, maxX - minX)
  const spanY = Math.max(1e-6, maxY - minY)
  const uvs = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    const tx = (pos.getX(i) - minX) / spanX
    const ty = (pos.getY(i) - minY) / spanY
    uvs[i * 2] = MathUtils.lerp(uMin, uMax, tx)
    uvs[i * 2 + 1] = MathUtils.lerp(vMin, vMax, ty)
  }
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  return geo
}

// ── 幾何安全工具 ──
function makeLathe(profile: readonly ProfilePt[], segments: number, phiStart = 0, phiLength = TAU): BufferGeometry {
  const pts = profile.map(([r, y]) => new Vector2(Math.max(0.0008, r), y))
  const geo = new LatheGeometry(pts, segments, phiStart, phiLength)
  geo.computeVertexNormals()
  return geo
}

interface ArchCutout {
  centerPhi: number
  halfWidth: number
  baseY: number
  rectH: number
  archR: number
}

function archHalfWidthAtY(c: ArchCutout, y: number): number {
  const crownY = c.baseY + c.rectH + c.archR
  if (y < c.baseY - 1e-5 || y > crownY + 1e-5) return 0
  const springY = c.baseY + c.rectH
  if (y <= springY) return c.halfWidth
  const dy = Math.min(c.archR, Math.max(0, y - springY))
  const ratio = dy / Math.max(1e-6, c.archR)
  return c.halfWidth * Math.sqrt(Math.max(0, 1 - ratio * ratio))
}

function sampleProfileAtY(profile: readonly ProfilePt[], y: number): { r: number; nr: number; ny: number } {
  const n = profile.length
  if (n === 0) return { r: 0.001, nr: 1, ny: 0 }
  if (n === 1) return { r: Math.max(0.0008, profile[0][0]), nr: 1, ny: 0 }

  // 計算各頂點平滑外法線
  const segNormals: [number, number][] = []
  for (let i = 0; i < n - 1; i++) {
    const dr = profile[i + 1][0] - profile[i][0]
    const dy = profile[i + 1][1] - profile[i][1]
    const len = Math.max(1e-6, Math.hypot(dr, dy))
    segNormals.push([dy / len, -dr / len])
  }
  const vertNormals: [number, number][] = []
  for (let i = 0; i < n; i++) {
    if (i === 0) vertNormals.push(segNormals[0])
    else if (i === n - 1) vertNormals.push(segNormals[n - 2])
    else {
      const nx = segNormals[i - 1][0] + segNormals[i][0]
      const ny = segNormals[i - 1][1] + segNormals[i][1]
      const l = Math.max(1e-6, Math.hypot(nx, ny))
      vertNormals.push([nx / l, ny / l])
    }
  }

  if (y <= profile[0][1]) return { r: Math.max(0.0008, profile[0][0]), nr: vertNormals[0][0], ny: vertNormals[0][1] }
  if (y >= profile[n - 1][1]) {
    return { r: Math.max(0.0008, profile[n - 1][0]), nr: vertNormals[n - 1][0], ny: vertNormals[n - 1][1] }
  }
  for (let i = 0; i < n - 1; i++) {
    const y0 = profile[i][1]
    const y1 = profile[i + 1][1]
    if (y >= y0 - 1e-6 && y <= y1 + 1e-6) {
      const t = MathUtils.clamp((y - y0) / Math.max(1e-6, y1 - y0), 0, 1)
      const r = Math.max(0.0008, MathUtils.lerp(profile[i][0], profile[i + 1][0], t))
      const nr = MathUtils.lerp(vertNormals[i][0], vertNormals[i + 1][0], t)
      const ny = MathUtils.lerp(vertNormals[i][1], vertNormals[i + 1][1], t)
      const l = Math.max(1e-6, Math.hypot(nr, ny))
      return { r, nr: nr / l, ny: ny / l }
    }
  }
  return { r: Math.max(0.0008, profile[n - 1][0]), nr: 1, ny: 0 }
}

function clipPolyLinear(
  poly: readonly (readonly [number, number])[],
  evalF: (phi: number, y: number) => number,
): [number, number][] {
  if (poly.length < 3) return []
  const out: [number, number][] = []
  const pushUnique = (phi: number, y: number) => {
    if (out.length > 0) {
      const prev = out[out.length - 1]
      if (Math.hypot(phi - prev[0], y - prev[1]) <= 1e-8) return
    }
    out.push([phi, y])
  }
  const n = poly.length
  for (let i = 0; i < n; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % n]
    const fa = evalF(a[0], a[1])
    const fb = evalF(b[0], b[1])
    const inA = fa >= -1e-7
    const inB = fb >= -1e-7
    if (inA && inB) {
      pushUnique(b[0], b[1])
    } else if (inA && !inB) {
      const denom = fa - fb
      const t = Math.abs(denom) > 1e-12 ? MathUtils.clamp(fa / denom, 0, 1) : 0
      pushUnique(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    } else if (!inA && inB) {
      const denom = fa - fb
      const t = Math.abs(denom) > 1e-12 ? MathUtils.clamp(fa / denom, 0, 1) : 0
      pushUnique(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
      pushUnique(b[0], b[1])
    }
  }
  if (out.length >= 2) {
    const first = out[0]
    const last = out[out.length - 1]
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 1e-8) out.pop()
  }
  return out.length >= 3 ? out : []
}

function polySignedArea2(poly: readonly (readonly [number, number])[]): number {
  let a = 0
  const n = poly.length
  for (let i = 0; i < n; i++) {
    const p0 = poly[i]
    const p1 = poly[(i + 1) % n]
    a += p0[0] * p1[1] - p1[0] * p0[1]
  }
  return a
}

/**
 * 針對環帶 [y0, y1] 中固定角度 phi（|phi - cPhi| 介於 d0 與 d1 之間）的垂直邊交點，
 * 以單調二分法精確求解真圓拱曲線方程式 r(y) * sin(|phi - cPhi|) = archHalfWidthAtY(c, y)，
 * 使每一顆圓拱邊界頂點 100% 精準落在真圓拱輪廓上（誤差 < 1e-9 m）且相鄰格子共享一致交點。
 */
function solveExactArchIntersectionY(
  c: ArchCutout,
  absDPhi: number,
  y0: number,
  y1: number,
  r0: number,
  r1: number,
): number | null {
  const sinD = Math.sin(Math.min(PI * 0.5, Math.max(0, absDPhi)))
  const evalG = (y: number): number => {
    const t = MathUtils.clamp((y - y0) / Math.max(1e-9, y1 - y0), 0, 1)
    const r = MathUtils.lerp(r0, r1, t)
    return r * sinD - archHalfWidthAtY(c, y)
  }
  const g0 = evalG(y0)
  const g1 = evalG(y1)
  if (Math.abs(g0) <= 1e-10) return y0
  if (Math.abs(g1) <= 1e-10) return y1
  if (g0 * g1 > 0) return null
  let lo = y0
  let hi = y1
  let gLo = g0
  for (let iter = 0; iter < 28; iter++) {
    const mid = 0.5 * (lo + hi)
    const gMid = evalG(mid)
    if (Math.abs(gMid) <= 1e-11) return mid
    if (gLo * gMid <= 0) {
      hi = mid
    } else {
      lo = mid
      gLo = gMid
    }
  }
  return 0.5 * (lo + hi)
}

/**
 * 建立帶精準真圓拱門洞開孔的旋轉體（支援多個開孔與法線朝內/朝外切換）：
 * 依每一高度 y 精準計算圓拱開孔半角 Δφ(y) = arcsin(min(0.99, w(y)/r(y)))，
 * 跳過洞內 quad 並以精確半平面裁切與圓拱二分求根鉗位鄰接頂點緊貼真圓拱輪廓，絕無拱肩破洞、鋸齒或 T-junction。
 */
function makeLatheWithArchCutout(
  profile: readonly ProfilePt[],
  segments: number,
  cutouts: readonly ArchCutout[],
  invertNormals = false,
): BufferGeometry {
  if (cutouts.length === 0 && !invertNormals) return makeLathe(profile, segments)

  const yMin = profile[0][1]
  const yMax = profile[profile.length - 1][1]
  const criticalYs: number[] = []
  const auxYs: number[] = []
  for (const [, y] of profile) auxYs.push(y)

  const archSteps = 24
  for (const c of cutouts) {
    const springY = c.baseY + c.rectH
    const crownY = springY + c.archR
    const pushCrit = (yv: number) => {
      if (yv > yMin + 1e-5 && yv < yMax - 1e-5) criticalYs.push(yv)
    }
    const pushAux = (yv: number) => {
      if (yv > yMin + 1e-4 && yv < yMax - 1e-4) auxYs.push(yv)
    }
    pushCrit(c.baseY)
    // 直牆段補 2 道橫環貼合曲面
    pushAux(c.baseY + c.rectH * 0.35)
    pushAux(c.baseY + c.rectH * 0.70)
    pushCrit(springY)
    for (let k = 1; k < archSteps; k++) {
      const th = (k / archSteps) * (PI * 0.5)
      pushCrit(springY + Math.sin(th) * c.archR)
    }
    pushCrit(crownY)
  }

  // 優先保留開孔關鍵高度（baseY / springY / 圓拱分段 / crownY），再補入不與關鍵高度近距重疊的剖面高度
  criticalYs.sort((a, b) => a - b)
  const ys: number[] = []
  for (const y of criticalYs) {
    if (ys.length === 0 || y - ys[ys.length - 1] > 5e-5) ys.push(y)
  }
  const hasNear = (arr: readonly number[], y: number, tol: number): boolean => {
    for (let i = 0; i < arr.length; i++) {
      if (Math.abs(arr[i] - y) <= tol) return true
    }
    return false
  }
  for (const y of auxYs) {
    if (Math.abs(y - yMin) <= 1e-5 || Math.abs(y - yMax) <= 1e-5 || !hasNear(ys, y, 2e-4)) {
      ys.push(y)
    }
  }
  ys.sort((a, b) => a - b)
  const uniqueYs: number[] = []
  for (const y of ys) {
    if (uniqueYs.length === 0 || y - uniqueYs[uniqueYs.length - 1] > 5e-5) uniqueYs.push(y)
  }
  const rings = uniqueYs.map((y) => ({ y, ...sampleProfileAtY(profile, y) }))

  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const dPhi = TAU / segments
  const ySpan = Math.max(1e-4, yMax - yMin)

  const evalVertex3D = (
    phi: number,
    y: number,
    r0: number,
    r1: number,
    y0: number,
    y1: number,
    nr0: number,
    ny0: number,
    nr1: number,
    ny1: number,
  ) => {
    const t = MathUtils.clamp((y - y0) / Math.max(1e-6, y1 - y0), 0, 1)
    const r = MathUtils.lerp(r0, r1, t)
    const nr = MathUtils.lerp(nr0, nr1, t)
    const ny = MathUtils.lerp(ny0, ny1, t)
    const nLen = Math.max(1e-6, Math.hypot(nr, ny))
    const snr = (nr / nLen) * (invertNormals ? -1 : 1)
    const sny = (ny / nLen) * (invertNormals ? -1 : 1)
    const sp = Math.sin(phi)
    const cp = Math.cos(phi)
    return {
      x: r * sp,
      y,
      z: r * cp,
      nx: snr * sp,
      ny: sny,
      nz: snr * cp,
      u: phi / TAU,
      v: (y - yMin) / ySpan,
    }
  }

  for (let j = 0; j < rings.length - 1; j++) {
    const ring0 = rings[j]
    const ring1 = rings[j + 1]
    const y0 = ring0.y
    const y1 = ring1.y
    const yMid = 0.5 * (y0 + y1)
    const dy = y1 - y0
    if (dy < 1e-6) continue

    // 篩選垂直方向與本環帶重疊的開孔
    const active: { cutout: ArchCutout; centerPhi: number; d0: number; d1: number }[] = []
    for (const c of cutouts) {
      const crownY = c.baseY + c.rectH + c.archR
      if (yMid > c.baseY && yMid < crownY) {
        const w0 = archHalfWidthAtY(c, y0)
        const w1 = archHalfWidthAtY(c, y1)
        const d0 = Math.asin(Math.min(0.99, w0 / Math.max(1e-4, ring0.r)))
        const d1 = Math.asin(Math.min(0.99, w1 / Math.max(1e-4, ring1.r)))
        if (d0 > 1e-5 || d1 > 1e-5) {
          active.push({ cutout: c, centerPhi: c.centerPhi, d0, d1 })
        }
      }
    }

    for (let i = 0; i < segments; i++) {
      const phiA = i * dPhi
      const phiB = (i + 1) * dPhi
      const phiMid = 0.5 * (phiA + phiB)

      let polys: [number, number][][] = [
        [
          [phiA, y0],
          [phiB, y0],
          [phiB, y1],
          [phiA, y1],
        ],
      ]

      for (const act of active) {
        let cPhi = act.centerPhi
        while (cPhi - phiMid > PI) cPhi -= TAU
        while (cPhi - phiMid < -PI) cPhi += TAU

        const dMax = Math.max(act.d0, act.d1)
        if (phiB <= cPhi - dMax + 1e-7 || phiA >= cPhi + dMax - 1e-7) continue
        const dMin = Math.min(act.d0, act.d1)
        if (phiA >= cPhi - dMin - 1e-7 && phiB <= cPhi + dMin + 1e-7) {
          polys = []
          break
        }

        const nextPolys: [number, number][][] = []
        const { cutout, d0, d1 } = act
        const fLeft = (phi: number, y: number) => {
          const t = (y - y0) / dy
          return cPhi - (d0 + (d1 - d0) * t) - phi
        }
        const fRight = (phi: number, y: number) => {
          const t = (y - y0) / dy
          return phi - (cPhi + (d0 + (d1 - d0) * t))
        }
        const snapInteriorCutVerts = (poly: [number, number][]) => {
          for (let vIdx = 0; vIdx < poly.length; vIdx++) {
            const pt = poly[vIdx]
            if (pt[1] > y0 + 1e-7 && pt[1] < y1 - 1e-7) {
              const absD = Math.abs(pt[0] - cPhi)
              if (absD > Math.min(d0, d1) - 1e-6 && absD < Math.max(d0, d1) + 1e-6) {
                const exactY = solveExactArchIntersectionY(cutout, absD, y0, y1, ring0.r, ring1.r)
                if (exactY !== null) pt[1] = exactY
              }
            }
          }
        }
        for (const p of polys) {
          const leftP = clipPolyLinear(p, fLeft)
          if (leftP.length >= 3) {
            snapInteriorCutVerts(leftP)
            if (polySignedArea2(leftP) > 1e-9) nextPolys.push(leftP)
          }
          const rightP = clipPolyLinear(p, fRight)
          if (rightP.length >= 3) {
            snapInteriorCutVerts(rightP)
            if (polySignedArea2(rightP) > 1e-9) nextPolys.push(rightP)
          }
        }
        polys = nextPolys
        if (polys.length === 0) break
      }

      for (const p of polys) {
        const p0 = p[0]
        const v0 = evalVertex3D(p0[0], p0[1], ring0.r, ring1.r, y0, y1, ring0.nr, ring0.ny, ring1.nr, ring1.ny)
        for (let k = 1; k < p.length - 1; k++) {
          const pa = p[k]
          const pb = p[k + 1]
          const area2D = (pa[0] - p0[0]) * (pb[1] - p0[1]) - (pa[1] - p0[1]) * (pb[0] - p0[0])
          if (area2D <= 1e-10) continue
          const va = evalVertex3D(pa[0], pa[1], ring0.r, ring1.r, y0, y1, ring0.nr, ring0.ny, ring1.nr, ring1.ny)
          const vb = evalVertex3D(pb[0], pb[1], ring0.r, ring1.r, y0, y1, ring0.nr, ring0.ny, ring1.nr, ring1.ny)
          const first = invertNormals ? vb : va
          const second = invertNormals ? va : vb
          const e1x = first.x - v0.x
          const e1y = first.y - v0.y
          const e1z = first.z - v0.z
          const e2x = second.x - v0.x
          const e2y = second.y - v0.y
          const e2z = second.z - v0.z
          const cx = e1y * e2z - e1z * e2y
          const cy = e1z * e2x - e1x * e2z
          const cz = e1x * e2y - e1y * e2x
          if (cx * cx + cy * cy + cz * cz <= 1e-18) continue
          positions.push(v0.x, v0.y, v0.z, first.x, first.y, first.z, second.x, second.y, second.z)
          normals.push(v0.nx, v0.ny, v0.nz, first.nx, first.ny, first.nz, second.nx, second.ny, second.nz)
          uvs.push(v0.u, v0.v, first.u, first.v, second.u, second.v)
        }
      }
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  return geo
}

/**
 * 建置圓拱門洞厚度側壁（Jamb）：自外牆輪廓精準掃掠至室內內牆輪廓，法線朝向門洞內側。
 */
function makeLatheArchJamb(
  outerProfile: readonly ProfilePt[],
  innerProfile: readonly ProfilePt[],
  cutout: ArchCutout,
  archSegs = 48,
  outerBias = 0.015,
  innerBias = -0.012,
): BufferGeometry {
  const springY = cutout.baseY + cutout.rectH
  const contour: [number, number][] = []
  // 左側直牆自底至起拱
  const jambSteps = 4
  for (let i = 0; i <= jambSteps; i++) {
    const y = MathUtils.lerp(cutout.baseY, springY, i / jambSteps)
    contour.push([-cutout.halfWidth, y])
  }
  // 半圓拱自左起拱經頂點至右起拱
  for (let i = 1; i < archSegs; i++) {
    const a = PI - (i / archSegs) * PI
    contour.push([Math.cos(a) * cutout.halfWidth, springY + Math.sin(a) * cutout.archR])
  }
  // 右側直牆自起拱至底
  for (let i = 0; i <= jambSteps; i++) {
    const y = MathUtils.lerp(springY, cutout.baseY, i / jambSteps)
    contour.push([cutout.halfWidth, y])
  }

  const outerPts: Vector3[] = []
  const innerPts: Vector3[] = []
  for (const [wSigned, y] of contour) {
    const rO = Math.max(0.05, sampleProfileAtY(outerProfile, y).r + outerBias)
    const rI = Math.max(0.05, sampleProfileAtY(innerProfile, y).r + innerBias)
    const phiO = cutout.centerPhi + Math.asin(MathUtils.clamp(wSigned / rO, -0.99, 0.99))
    const phiI = cutout.centerPhi + Math.asin(MathUtils.clamp(wSigned / rI, -0.99, 0.99))
    outerPts.push(new Vector3(rO * Math.sin(phiO), y, rO * Math.cos(phiO)))
    innerPts.push(new Vector3(rI * Math.sin(phiI), y, rI * Math.cos(phiI)))
  }

  const positions: number[] = []
  const uvs: number[] = []
  const totalSegs = contour.length - 1
  for (let i = 0; i < totalSegs; i++) {
    const o0 = outerPts[i]
    const i0 = innerPts[i]
    const i1 = innerPts[i + 1]
    const o1 = outerPts[i + 1]
    const v0 = i / totalSegs
    const v1 = (i + 1) / totalSegs
    // CCW (o0, i0, i1) 與 (o0, i1, o1) 法線均朝門洞內部
    positions.push(
      o0.x, o0.y, o0.z, i0.x, i0.y, i0.z, i1.x, i1.y, i1.z,
      o0.x, o0.y, o0.z, i1.x, i1.y, i1.z, o1.x, o1.y, o1.z,
    )
    uvs.push(
      0, v0, 1, v0, 1, v1,
      0, v0, 1, v1, 0, v1,
    )
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.computeVertexNormals()
  return geo
}

/** 建立左右半拱形 Shape（side = -1 左半扇 x∈[-hw,0]，side = +1 右半扇 x∈[0,+hw]），供風車雙開門拆分。 */
function makeHalfArchShape(hw: number, rectH: number, side: -1 | 1, segs = 12, seamGap = 0.004): Shape {
  const s = new Shape()
  if (side === -1) {
    const rightX = -seamGap
    s.moveTo(-hw, 0)
    s.lineTo(rightX, 0)
    s.lineTo(rightX, rectH + hw)
    for (let i = 1; i <= segs; i++) {
      const a = PI * 0.5 + (i / segs) * (PI * 0.5)
      s.lineTo(Math.min(rightX, Math.cos(a) * hw), rectH + Math.sin(a) * hw)
    }
    s.lineTo(-hw, rectH)
    s.closePath()
  } else {
    const leftX = seamGap
    s.moveTo(leftX, 0)
    s.lineTo(hw, 0)
    s.lineTo(hw, rectH)
    for (let i = 1; i <= segs; i++) {
      const a = (i / segs) * (PI * 0.5)
      s.lineTo(Math.max(leftX, Math.cos(a) * hw), rectH + Math.sin(a) * hw)
    }
    s.lineTo(leftX, rectH + hw)
    s.closePath()
  }
  return s
}

/** 以 ExtrudeGeometry（Shape + 圓拱 holes）建立帶真圓拱開口之方盒主牆（z 置中於 [-depth/2, +depth/2]）。 */
function makeWallWithArchHole(
  wallW: number,
  yBottom: number,
  yTop: number,
  holeCenterX: number,
  holeHw: number,
  holeRectH: number,
  holeYBottom: number,
  depth: number,
  archSegs = 32,
): BufferGeometry {
  const hw = wallW * 0.5
  const outer = new Shape()
  // 外框下緣略低於洞底（埋入地板／石門檻內）以確保 Shape.holes 嚴格內含於外框，零退化邊
  const safeBottom = Math.min(yBottom, holeYBottom - 0.035)
  outer.moveTo(-hw, safeBottom)
  outer.lineTo(hw, safeBottom)
  outer.lineTo(hw, yTop)
  outer.lineTo(-hw, yTop)
  outer.closePath()

  const hole = new Path()
  const hx0 = holeCenterX - holeHw
  const hx1 = holeCenterX + holeHw
  const springY = holeYBottom + holeRectH
  hole.moveTo(hx0, holeYBottom)
  hole.lineTo(hx0, springY)
  for (let i = 1; i < archSegs; i++) {
    const a = PI - (i / archSegs) * PI
    hole.lineTo(holeCenterX + Math.cos(a) * holeHw, springY + Math.sin(a) * holeHw)
  }
  hole.lineTo(hx1, springY)
  hole.lineTo(hx1, holeYBottom)
  hole.closePath()
  outer.holes.push(hole)

  const geo = new ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: false,
    curveSegments: archSegs,
  })
  geo.translate(0, 0, -depth * 0.5)
  geo.computeVertexNormals()
  return geo
}

function sampleProfile(profile: readonly ProfilePt[], u: number): { r: number; y: number; nr: number; ny: number } {
  const clamped = MathUtils.clamp(u, 0, 1)
  const lens: number[] = [0]
  let total = 0
  for (let i = 1; i < profile.length; i++) {
    const dr = profile[i][0] - profile[i - 1][0]
    const dy = profile[i][1] - profile[i - 1][1]
    total += Math.hypot(dr, dy)
    lens.push(total)
  }
  const target = clamped * total
  let idx = 1
  while (idx < lens.length - 1 && lens[idx] < target) idx++
  const segLen = Math.max(1e-6, lens[idx] - lens[idx - 1])
  const frac = (target - lens[idx - 1]) / segLen
  const p0 = profile[idx - 1]
  const p1 = profile[idx]
  const r = MathUtils.lerp(p0[0], p1[0], frac)
  const y = MathUtils.lerp(p0[1], p1[1], frac)
  const dr = p1[0] - p0[0]
  const dy = p1[1] - p0[1]
  const len = Math.max(1e-6, Math.hypot(dr, dy))
  // 從下往上排列時外法線為 (dy, -dr)
  return { r, y, nr: dy / len, ny: -dr / len }
}

/** 建立圓拱形 Shape（底邊中心在 (0, 0)，寬 2*hw，直牆高 rectH，上方接半圓拱 r = hw）。 */
function makeArchShape(hw: number, rectH: number, segs = 18): Shape {
  const s = new Shape()
  s.moveTo(-hw, 0)
  s.lineTo(hw, 0)
  s.lineTo(hw, rectH)
  for (let i = 1; i < segs; i++) {
    const a = (i / segs) * PI
    s.lineTo(Math.cos(a) * hw, rectH + Math.sin(a) * hw)
  }
  s.lineTo(-hw, rectH)
  s.closePath()
  return s
}

/** 建立 U 形空心圓拱框 Shape（外框 - 內孔）。 */
function makeArchFrameShape(outerHw: number, outerRectH: number, thick: number, segs = 20): Shape {
  const innerHw = Math.max(0.02, outerHw - thick)
  const s = new Shape()
  s.moveTo(-outerHw, 0)
  s.lineTo(-innerHw, 0)
  s.lineTo(-innerHw, outerRectH)
  for (let i = 1; i <= segs; i++) {
    const a = PI - (i / segs) * PI
    s.lineTo(Math.cos(a) * innerHw, outerRectH + Math.sin(a) * innerHw)
  }
  s.lineTo(innerHw, 0)
  s.lineTo(outerHw, 0)
  s.lineTo(outerHw, outerRectH)
  for (let i = 1; i <= segs; i++) {
    const a = (i / segs) * PI
    s.lineTo(Math.cos(a) * outerHw, outerRectH + Math.sin(a) * outerHw)
  }
  s.closePath()
  return s
}

/** 建立倒 U 波浪鐘形（bell/ogee）拱形門簷截面 Shape（中心在 x = 0，兩端微外翻）。 */
function makeBellAwningShape(spanHw: number, archH: number, flareW: number, thick: number, segs = 28): Shape {
  const sampleCenter = (t: number): [number, number] => {
    // t in [-1, 1]
    const x = t * (spanHw + flareW)
    const at = Math.abs(t)
    // 中央圓潤高拱，兩側平緩外翻並略微下壓
    const bell = Math.cos(Math.min(1, at / 0.72) * PI * 0.5)
    const y = at <= 0.72
      ? archH * (0.28 + 0.72 * Math.pow(bell, 1.18))
      : archH * 0.28 * (1 - smoothstep(0.72, 1.0, at) * 0.86)
    return [x, y]
  }

  const topPts: [number, number][] = []
  const botPts: [number, number][] = []
  const eps = 0.008
  for (let i = 0; i <= segs; i++) {
    const t = -1 + (2 * i) / segs
    const [cx, cy] = sampleCenter(t)
    const [px, py] = sampleCenter(Math.max(-1, t - eps))
    const [nx0, ny0] = sampleCenter(Math.min(1, t + eps))
    const tx = nx0 - px
    const ty = ny0 - py
    const tl = Math.max(1e-6, Math.hypot(tx, ty))
    const ux = -ty / tl
    const uy = tx / tl
    const endTaper = 1 - 0.14 * smoothstep(0.82, 1.0, Math.abs(t))
    const ht = thick * 0.5 * endTaper
    topPts.push([cx + ux * ht, cy + uy * ht])
    botPts.push([cx - ux * ht, cy - uy * ht])
  }

  const s = new Shape()
  s.moveTo(topPts[0][0], topPts[0][1])
  for (let i = 1; i < topPts.length; i++) s.lineTo(topPts[i][0], topPts[i][1])
  for (let i = botPts.length - 1; i >= 0; i--) s.lineTo(botPts[i][0], botPts[i][1])
  s.closePath()
  return s
}

/** 建立小尖頂拱形老虎窗帽簷（原圖橘菇屋頂部可愛微翹貓耳弧）。 */
function makePeakedAwningShape(hw: number, rectH: number, peakH: number, thick: number): Shape {
  const s = new Shape()
  const outer = (t: number): [number, number] => {
    const u = Math.abs(t)
    const x = t * (hw + thick * 0.9)
    const y = rectH + (hw + thick * 0.9) * Math.pow(1 - u, 1.45) + peakH * Math.pow(1 - u, 3.2)
    return [x, y]
  }
  const inner = (t: number): [number, number] => {
    const u = Math.abs(t)
    const x = t * hw
    const y = rectH + hw * Math.sqrt(Math.max(0, 1 - u * u))
    return [x, y]
  }
  const segs = 20
  s.moveTo(-(hw + thick * 0.9), rectH - 0.02)
  for (let i = 0; i <= segs; i++) {
    const [x, y] = outer(-1 + (2 * i) / segs)
    s.lineTo(x, y)
  }
  s.lineTo(hw + thick * 0.9, rectH - 0.02)
  s.lineTo(hw, rectH - 0.02)
  for (let i = segs; i >= 0; i--) {
    const [x, y] = inner(-1 + (2 * i) / segs)
    s.lineTo(x, y)
  }
  s.lineTo(-hw, rectH - 0.02)
  s.closePath()
  return s
}

/** 建立半圓拱形蘑菇帽簷（用於副塔老虎窗上方）。 */
function makeDomeAwningShape(innerR: number, thick: number, dropH: number, segs = 20): Shape {
  const outerR = innerR + thick
  const s = new Shape()
  s.moveTo(-outerR, -dropH)
  s.lineTo(-innerR, -dropH)
  for (let i = 0; i <= segs; i++) {
    const a = PI - (i / segs) * PI
    s.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR)
  }
  s.lineTo(innerR, -dropH)
  s.lineTo(outerR, -dropH)
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * PI
    s.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR)
  }
  s.closePath()
  return s
}

/** 建立半圓頂蘑菇側棚屋頂截面（原圖半木屋右側馬鞍滑落弧）。 */
function makeSideShedRoofShape(): Shape {
  // 在 XY 平面（之後繞 Y 轉使 Z 對應前後，X 對應擠出寬度）
  // 這裡 x 對應屋頂前後深度（-0.58 後脊 .. +0.76 前簷），y 對應高度（相對於側屋頂基準）
  const spine: [number, number][] = [
    [-0.58, 0.30],
    [-0.48, 0.62],
    [-0.30, 0.78],
    [-0.08, 0.80],
    [0.14, 0.68],
    [0.34, 0.44],
    [0.54, 0.22],
    [0.74, 0.14],
  ]
  const top: [number, number][] = []
  const bot: [number, number][] = []
  const thick = 0.15
  for (let i = 0; i < spine.length; i++) {
    const p0 = spine[Math.max(0, i - 1)]
    const p1 = spine[Math.min(spine.length - 1, i + 1)]
    const dx = p1[0] - p0[0]
    const dy = p1[1] - p0[1]
    const l = Math.max(1e-6, Math.hypot(dx, dy))
    const nx = -dy / l
    const ny = dx / l
    const edgeScale = i === 0 || i === spine.length - 1 ? 0.78 : 1.0
    const ht = thick * 0.5 * edgeScale
    top.push([spine[i][0] + nx * ht, spine[i][1] + ny * ht])
    bot.push([spine[i][0] - nx * ht, spine[i][1] - ny * ht])
  }
  const s = new Shape()
  s.moveTo(top[0][0], top[0][1])
  for (let i = 1; i < top.length; i++) s.lineTo(top[i][0], top[i][1])
  for (let i = bot.length - 1; i >= 0; i--) s.lineTo(bot[i][0], bot[i][1])
  s.closePath()
  return s
}

/** 建立斜切三角深木托架（corbel）Shape（在 XY 平面，擠出沿 Z）。 */
function makeCorbelShape(depth: number, height: number): Shape {
  const s = new Shape()
  s.moveTo(0, 0)
  s.lineTo(depth, 0)
  s.lineTo(depth, -height * 0.22)
  s.lineTo(depth * 0.34, -height)
  s.lineTo(0, -height)
  s.closePath()
  return s
}

/** 建立圓角尖頂白木柵欄單片 Shape。 */
function makePicketShape(w: number, h: number, tipH: number): Shape {
  const hw = w * 0.5
  const s = new Shape()
  s.moveTo(-hw, 0)
  s.lineTo(hw, 0)
  s.lineTo(hw, h - tipH)
  s.quadraticCurveTo(hw * 0.9, h - tipH * 0.45, 0, h)
  s.quadraticCurveTo(-hw * 0.9, h - tipH * 0.45, -hw, h - tipH)
  s.closePath()
  return s
}

function extrudeCentered(
  shape: Shape,
  depth: number,
  bevelSize = 0.014,
  bevelThickness = 0.014,
  bevelSegments = 1,
  curveSegments = 12,
): BufferGeometry {
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0 && bevelThickness > 0,
    bevelSize,
    bevelThickness,
    bevelSegments,
    curveSegments,
  })
  geo.translate(0, 0, -depth * 0.5)
  geo.computeVertexNormals()
  return geo
}

/** 建立沿 Y 軸向上、中心在原點的卵形蛋幾何（20×16）。 */
function makeEggGeometry(radiusX: number, height: number): BufferGeometry {
  const rings = 16
  const pts: Vector2[] = []
  for (let i = 0; i <= rings; i++) {
    const t = i / rings // 0 底 .. 1 頂
    const theta = t * PI
    // 卵形係數：下方較圓潤、上方略收尖
    const taper = 1 - 0.26 * Math.cos(theta)
    const r = Math.max(0.0008, Math.sin(theta) * radiusX * taper)
    const y = (t - 0.5) * height
    pts.push(new Vector2(r, y))
  }
  const geo = new LatheGeometry(pts, 20)
  geo.computeVertexNormals()
  return geo
}

// ── 幾何收集器（支援層級局部矩陣堆疊 + 線性頂點色 + 接觸 AO + NaN 防護） ──
const _tmpColor = new Color()
const _tmpC1 = new Color()
const _tmpRawV = new Vector3()
const _tmpRawN = new Vector3()
const _tmpV = new Vector3()
const _tmpQ = new Quaternion()
const _tmpE = new Euler()
const _tmpS = new Vector3(1, 1, 1)
const _tmpM = new Matrix4()
const _tmpLocalM = new Matrix4()
const _upY = new Vector3(0, 1, 0)

class BatchBuilder {
  private readonly buckets: Record<BucketKey, BufferGeometry[]>
  private readonly placeMatrix = new Matrix4()
  private readonly stack: Matrix4[] = [new Matrix4()]

  constructor() {
    this.buckets = {
      brick: [],
      crazyStone: [],
      carvedStone: [],
      timber: [],
      plank: [],
      plaster: [],
      mushroom: [],
      roofShingle: [],
      foliage: [],
      soil: [],
      terracotta: [],
      eggshell: [],
      flowerCards: [],
      leafCards: [],
      enamel: [],
      metal: [],
      glowWindow: [],
      glowLamp: [],
      rotorWood: [],
      rotorSail: [],
    }
  }

  setPlace(place: Place | null): void {
    this.stack.length = 1
    this.stack[0].identity()
    if (!place) {
      this.placeMatrix.identity()
      return
    }
    const sc = place.scale ?? 1
    _tmpE.set(0, place.yaw, 0)
    _tmpQ.setFromEuler(_tmpE)
    _tmpV.set(place.x, place.y, place.z)
    _tmpS.set(sc, sc, sc)
    this.placeMatrix.compose(_tmpV, _tmpQ, _tmpS)
  }

  pushTransform(
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ): void {
    _tmpE.set(rx, ry, rz, 'YXZ')
    _tmpQ.setFromEuler(_tmpE)
    _tmpV.set(x, y, z)
    _tmpS.set(Math.max(0.001, sx), Math.max(0.001, sy), Math.max(0.001, sz))
    const m = new Matrix4().compose(_tmpV, _tmpQ, _tmpS)
    m.premultiply(this.stack[this.stack.length - 1])
    this.stack.push(m)
  }

  popTransform(): void {
    if (this.stack.length > 1) this.stack.pop()
  }

  /** 將暫存幾何正規化、上色、套用目前建築局部矩陣與 Place 矩陣後推入對應合批槽，並立刻銷毀原始原型。 */
  add(
    bucket: BucketKey,
    srcGeo: BufferGeometry,
    colorOrFn: number | ColorFn,
    opts?: {
      x?: number
      y?: number
      z?: number
      rx?: number
      ry?: number
      rz?: number
      sx?: number
      sy?: number
      sz?: number
      quat?: Quaternion
      ao?: boolean
      aoMin?: number
      aoTop?: number
      jitter?: number
      keepSrc?: boolean
    },
  ): void {
    const geo = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone()
    if (!opts?.keepSrc) srcGeo.dispose()

    const pos = geo.getAttribute('position') as Float32BufferAttribute | undefined
    if (!pos || pos.count === 0) {
      geo.dispose()
      return
    }
    if (!geo.getAttribute('normal')) geo.computeVertexNormals()
    const norm = geo.getAttribute('normal') as Float32BufferAttribute
    if (!geo.getAttribute('uv')) {
      geo.setAttribute('uv', new Float32BufferAttribute(new Float32Array(pos.count * 2), 2))
    }

    // 組合局部變換（相對於目前建築原點，供 AO 與漸層色使用）
    if (opts?.quat) {
      _tmpQ.copy(opts.quat)
    } else {
      _tmpE.set(opts?.rx ?? 0, opts?.ry ?? 0, opts?.rz ?? 0, 'YXZ')
      _tmpQ.setFromEuler(_tmpE)
    }
    _tmpV.set(opts?.x ?? 0, opts?.y ?? 0, opts?.z ?? 0)
    _tmpS.set(
      Math.max(0.001, opts?.sx ?? 1),
      Math.max(0.001, opts?.sy ?? 1),
      Math.max(0.001, opts?.sz ?? 1),
    )
    _tmpLocalM.compose(_tmpV, _tmpQ, _tmpS)
    _tmpLocalM.premultiply(this.stack[this.stack.length - 1])

    const colors = new Float32Array(pos.count * 3)
    const isFn = typeof colorOrFn === 'function'
    if (!isFn) _tmpC1.setHex(colorOrFn)
    const useAo = opts?.ao === true
    const aoMin = opts?.aoMin ?? 0.62
    const aoTop = opts?.aoTop ?? 0.72
    const jitter = opts?.jitter ?? 0

    for (let i = 0; i < pos.count; i++) {
      _tmpRawV.fromBufferAttribute(pos, i)
      _tmpRawN.fromBufferAttribute(norm, i)
      if (!Number.isFinite(_tmpRawN.x) || !Number.isFinite(_tmpRawN.y) || !Number.isFinite(_tmpRawN.z) || _tmpRawN.lengthSq() < 1e-8) {
        _tmpRawN.set(0, 1, 0)
      }
      _tmpV.copy(_tmpRawV).applyMatrix4(_tmpLocalM)
      if (isFn) {
        colorOrFn(_tmpRawV.x, _tmpRawV.y, _tmpRawV.z, _tmpRawN.x, _tmpRawN.y, _tmpRawN.z, _tmpColor)
      } else {
        _tmpColor.copy(_tmpC1)
      }
      let mul = 1
      if (useAo) mul *= contactAo(_tmpV.y, aoMin, aoTop)
      if (jitter > 0) mul *= 1 + (hash3(_tmpV.x * 7.3, _tmpV.y * 7.3, _tmpV.z * 7.3) - 0.5) * 2 * jitter
      colors[i * 3] = Math.max(0, _tmpColor.r * mul)
      colors[i * 3 + 1] = Math.max(0, _tmpColor.g * mul)
      colors[i * 3 + 2] = Math.max(0, _tmpColor.b * mul)
    }
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3))

    // 烘焙完整變換（含 Place）
    _tmpM.copy(this.placeMatrix).multiply(_tmpLocalM)
    geo.applyMatrix4(_tmpM)

    // 清理多餘屬性並防範 NaN 頂點/法線
    for (const key of Object.keys(geo.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') {
        geo.deleteAttribute(key)
      }
    }
    const finalPos = geo.getAttribute('position') as Float32BufferAttribute
    const finalNorm = geo.getAttribute('normal') as Float32BufferAttribute
    for (let i = 0; i < finalPos.count; i++) {
      if (!Number.isFinite(finalPos.getX(i)) || !Number.isFinite(finalPos.getY(i)) || !Number.isFinite(finalPos.getZ(i))) {
        finalPos.setXYZ(i, 0, 0, 0)
      }
      const nx = finalNorm.getX(i)
      const ny = finalNorm.getY(i)
      const nz = finalNorm.getZ(i)
      const l2 = nx * nx + ny * ny + nz * nz
      if (!Number.isFinite(l2) || l2 < 1e-8) {
        finalNorm.setXYZ(i, 0, 1, 0)
      } else if (Math.abs(l2 - 1) > 1e-3) {
        const inv = 1 / Math.sqrt(l2)
        finalNorm.setXYZ(i, nx * inv, ny * inv, nz * inv)
      }
    }

    this.buckets[bucket].push(geo)
  }

  mergeBucket(key: BucketKey): BufferGeometry | null {
    const list = this.buckets[key]
    if (list.length === 0) return null
    const merged = list.length === 1 ? list[0] : mergeGeometries(list, false)
    if (list.length > 1) {
      for (const g of list) g.dispose()
    }
    list.length = 0
    if (!merged) return null
    merged.computeBoundingBox()
    merged.computeBoundingSphere()
    return merged
  }

  disposeRemaining(): void {
    for (const key of Object.keys(this.buckets) as BucketKey[]) {
      for (const g of this.buckets[key]) g.dispose()
      this.buckets[key].length = 0
    }
  }
}

/** 局部空間幾何合批收集器（供動態門扇與 5 棟獨立 interiorGroup 使用，維持最低 Draw Call 與一致頂點色／AO／NaN 防護）。 */
class LocalBatchCollector<K extends string> {
  private readonly buckets = new Map<K, BufferGeometry[]>()
  private readonly stack: Matrix4[] = [new Matrix4()]

  pushTransform(
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ): void {
    _tmpE.set(rx, ry, rz, 'YXZ')
    _tmpQ.setFromEuler(_tmpE)
    _tmpV.set(x, y, z)
    _tmpS.set(Math.max(0.001, sx), Math.max(0.001, sy), Math.max(0.001, sz))
    const m = new Matrix4().compose(_tmpV, _tmpQ, _tmpS)
    m.premultiply(this.stack[this.stack.length - 1])
    this.stack.push(m)
  }

  popTransform(): void {
    if (this.stack.length > 1) this.stack.pop()
  }

  add(
    bucket: K,
    srcGeo: BufferGeometry,
    colorOrFn: number | ColorFn,
    opts?: {
      x?: number
      y?: number
      z?: number
      rx?: number
      ry?: number
      rz?: number
      sx?: number
      sy?: number
      sz?: number
      quat?: Quaternion
      ao?: boolean
      aoMin?: number
      aoTop?: number
      jitter?: number
      keepSrc?: boolean
    },
  ): void {
    const geo = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone()
    if (!opts?.keepSrc) srcGeo.dispose()

    const pos = geo.getAttribute('position') as Float32BufferAttribute | undefined
    if (!pos || pos.count === 0) {
      geo.dispose()
      return
    }
    if (!geo.getAttribute('normal')) geo.computeVertexNormals()
    const norm = geo.getAttribute('normal') as Float32BufferAttribute
    if (!geo.getAttribute('uv')) {
      geo.setAttribute('uv', new Float32BufferAttribute(new Float32Array(pos.count * 2), 2))
    }

    if (opts?.quat) {
      _tmpQ.copy(opts.quat)
    } else {
      _tmpE.set(opts?.rx ?? 0, opts?.ry ?? 0, opts?.rz ?? 0, 'YXZ')
      _tmpQ.setFromEuler(_tmpE)
    }
    _tmpV.set(opts?.x ?? 0, opts?.y ?? 0, opts?.z ?? 0)
    _tmpS.set(
      Math.max(0.001, opts?.sx ?? 1),
      Math.max(0.001, opts?.sy ?? 1),
      Math.max(0.001, opts?.sz ?? 1),
    )
    _tmpLocalM.compose(_tmpV, _tmpQ, _tmpS)
    _tmpLocalM.premultiply(this.stack[this.stack.length - 1])

    const colors = new Float32Array(pos.count * 3)
    const isFn = typeof colorOrFn === 'function'
    if (!isFn) _tmpC1.setHex(colorOrFn)
    const useAo = opts?.ao === true
    const aoMin = opts?.aoMin ?? 0.68
    const aoTop = opts?.aoTop ?? 0.65
    const jitter = opts?.jitter ?? 0

    for (let i = 0; i < pos.count; i++) {
      _tmpRawV.fromBufferAttribute(pos, i)
      _tmpRawN.fromBufferAttribute(norm, i)
      if (!Number.isFinite(_tmpRawN.x) || !Number.isFinite(_tmpRawN.y) || !Number.isFinite(_tmpRawN.z) || _tmpRawN.lengthSq() < 1e-8) {
        _tmpRawN.set(0, 1, 0)
      }
      _tmpV.copy(_tmpRawV).applyMatrix4(_tmpLocalM)
      if (isFn) {
        colorOrFn(_tmpRawV.x, _tmpRawV.y, _tmpRawV.z, _tmpRawN.x, _tmpRawN.y, _tmpRawN.z, _tmpColor)
      } else {
        _tmpColor.copy(_tmpC1)
      }
      let mul = 1
      if (useAo) mul *= contactAo(_tmpV.y, aoMin, aoTop)
      if (jitter > 0) mul *= 1 + (hash3(_tmpV.x * 7.3, _tmpV.y * 7.3, _tmpV.z * 7.3) - 0.5) * 2 * jitter
      colors[i * 3] = Math.max(0, _tmpColor.r * mul)
      colors[i * 3 + 1] = Math.max(0, _tmpColor.g * mul)
      colors[i * 3 + 2] = Math.max(0, _tmpColor.b * mul)
    }
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
    geo.applyMatrix4(_tmpLocalM)

    for (const key of Object.keys(geo.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') {
        geo.deleteAttribute(key)
      }
    }
    const finalPos = geo.getAttribute('position') as Float32BufferAttribute
    const finalNorm = geo.getAttribute('normal') as Float32BufferAttribute
    for (let i = 0; i < finalPos.count; i++) {
      if (!Number.isFinite(finalPos.getX(i)) || !Number.isFinite(finalPos.getY(i)) || !Number.isFinite(finalPos.getZ(i))) {
        finalPos.setXYZ(i, 0, 0, 0)
      }
      const nx = finalNorm.getX(i)
      const ny = finalNorm.getY(i)
      const nz = finalNorm.getZ(i)
      const l2 = nx * nx + ny * ny + nz * nz
      if (!Number.isFinite(l2) || l2 < 1e-8) {
        finalNorm.setXYZ(i, 0, 1, 0)
      } else if (Math.abs(l2 - 1) > 1e-3) {
        const inv = 1 / Math.sqrt(l2)
        finalNorm.setXYZ(i, nx * inv, ny * inv, nz * inv)
      }
    }

    let arr = this.buckets.get(bucket)
    if (!arr) {
      arr = []
      this.buckets.set(bucket, arr)
    }
    arr.push(geo)
  }

  mergeBucket(key: K): BufferGeometry | null {
    const list = this.buckets.get(key)
    if (!list || list.length === 0) return null
    const merged = list.length === 1 ? list[0] : mergeGeometries(list, false)
    if (list.length > 1) {
      for (const g of list) g.dispose()
    }
    list.length = 0
    if (!merged) return null
    merged.computeBoundingBox()
    merged.computeBoundingSphere()
    return merged
  }

  keys(): K[] {
    return Array.from(this.buckets.keys())
  }

  disposeRemaining(): void {
    for (const list of this.buckets.values()) {
      for (const g of list) g.dispose()
      list.length = 0
    }
    this.buckets.clear()
  }
}

// ── 通用建築細部組裝元件 ──

function makeCapColorFn(
  lowHex: number,
  midHex: number,
  topHex: number,
  rimHex: number,
  gillHex: number,
  yMin: number,
  yRim: number,
  yMax: number,
  cx: number,
  cz: number,
  rRim: number,
): ColorFn {
  const cLow = new Color(lowHex)
  const cMid = new Color(midHex)
  const cTop = new Color(topHex)
  const cRim = new Color(rimHex)
  const cGill = new Color(gillHex)
  return (lx, ly, lz, _nx, ny, _nz, out) => {
    const r = Math.hypot(lx - cx, lz - cz)
    if (ny < -0.32 && ly < yRim + 0.04) {
      // 帽底菌褶：內側壓深、靠外緣漸變為柔和奶油反光
      const radial = smoothstep(rRim * 0.56, rRim * 0.94, r)
      const angle = Math.atan2(lz - cz, lx - cx)
      const rib = 0.90 + 0.10 * Math.sin(angle * 38)
      out.copy(cGill).multiplyScalar(rib).lerp(cRim, radial)
      return
    }
    const h = MathUtils.clamp((ly - yMin) / Math.max(1e-4, yMax - yMin), 0, 1)
    if (h < 0.22 && ny < 0.18) {
      out.copy(cRim).lerp(cLow, smoothstep(0.02, 0.22, h))
    } else if (h < 0.52) {
      out.copy(cLow).lerp(cMid, smoothstep(0.18, 0.52, h))
    } else {
      out.copy(cMid).lerp(cTop, smoothstep(0.52, 0.96, h))
    }
  }
}

/** 建置 2 片正交交叉的去背手繪花束卡（復用 village-flowers.webp，低 Draw Call 合併入 flowerCards）。 */
function addFlowerCardCluster(
  b: BatchBuilder,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  tintHex: number,
  yaw: number,
  tiltX = 0,
  tiltZ = 0,
): void {
  b.pushTransform(x, y, z, tiltX, yaw, tiltZ)
  const card = new PlaneGeometry(width, height)
  card.translate(0, height * 0.45, 0)
  b.add('flowerCards', card, tintHex, { ry: 0, keepSrc: true })
  b.add('flowerCards', card, tintHex, { ry: PI * 0.5, rx: 0.06 })
  b.popTransform()
}

/** 建置 2 片正交交叉的去背手繪橄欖葉枝卡（復用 leaf-olive-spray.webp，低 Draw Call 合併入 leafCards）。 */
function addLeafCardCluster(
  b: BatchBuilder,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  tintHex: number,
  yaw: number,
  tiltX = 0,
  tiltZ = 0,
): void {
  b.pushTransform(x, y, z, tiltX, yaw, tiltZ)
  const card = new PlaneGeometry(width, height)
  card.translate(0, height * 0.42, 0)
  b.add('leafCards', card, tintHex, { ry: 0, rx: 0.08, keepSrc: true })
  b.add('leafCards', card, tintHex, { ry: PI * 0.5, rz: -0.06 })
  b.popTransform()
}

/** 在目前座標原點（面向 +Z）建置一簇去背手繪小花卡（保留既有呼叫介面，徹底淘汰壓扁球體花瓣）。 */
function addTinyFlower(
  b: BatchBuilder,
  x: number,
  y: number,
  z: number,
  stemH: number,
  petalR: number,
  petalHex: number,
  tiltX: number,
  tiltZ: number,
): void {
  const size = Math.max(0.11, petalR * 4.4 + stemH * 0.55)
  const yaw = (x * 13.7 + z * 19.3) % TAU
  addFlowerCardCluster(b, x, y, z, size, size * 0.92, petalHex, yaw, tiltX, tiltZ)
}

/** 在指定位置（局部 +Z 朝外）建置帶花槽彩花的暖金發光圓拱窗。 */
function addArchedGlowWindow(
  b: BatchBuilder,
  hw: number,
  rectH: number,
  frameThick: number,
  frameDepth: number,
  withFlowerBox: boolean,
  flowerBoxBucket: 'timber' | 'carvedStone',
  rng: () => number,
  boxDropY = 0,
): void {
  // 外層厚實倒角深木拱框
  const outerFrame = extrudeCentered(makeArchFrameShape(hw + frameThick, rectH, frameThick, 14), frameDepth, 0.016, 0.016, 1)
  b.add('timber', outerFrame, C_TIMBER_DARK, { z: frameDepth * 0.32 })

  // 內層微縮倒角次框（增加層次）
  const innerFrame = extrudeCentered(makeArchFrameShape(hw + frameThick * 0.36, rectH, frameThick * 0.42, 12), frameDepth * 0.72, 0.010, 0.010, 1)
  b.add('timber', innerFrame, C_TIMBER_MID, { z: frameDepth * 0.20 })

  // 暖金發光圓拱玻璃（置於圓牆外緣且明確淨空在窗櫺後方，正規化 [0,1] 平面 UV 呈現手繪彩繪拱窗）
  const glass = normalizePlanarXYUv(extrudeCentered(makeArchShape(hw * 0.96, rectH, 16), 0.018, 0, 0, 1))
  b.add('glowWindow', glass, WHITE, { z: 0.028 })

  // 十字木窗櫺（位於玻璃前方 >= 20 mm）
  const mullionZ = frameDepth * 0.30 + 0.036
  b.add('timber', new RoundedBoxGeometry(0.036, rectH + hw * 0.92, 0.032, 1, 0.008), C_TIMBER_MID, {
    y: (rectH + hw * 0.92) * 0.5,
    z: mullionZ,
  })
  b.add('timber', new RoundedBoxGeometry(hw * 1.9, 0.036, 0.032, 1, 0.008), C_TIMBER_MID, {
    y: rectH * 0.68,
    z: mullionZ,
  })

  // 突出厚實倒角窗台
  const sillW = (hw + frameThick) * 2.24
  const sillD = frameDepth + 0.11
  b.add('timber', new RoundedBoxGeometry(sillW, 0.075, sillD, 1, 0.016), C_TIMBER_DARK, {
    y: -0.025,
    z: frameDepth * 0.42,
  })

  if (withFlowerBox) {
    const by = -0.11 + boxDropY
    const bw = sillW * 0.88
    const bh = 0.15
    const bd = 0.20
    const bz = frameDepth * 0.48 + 0.07
    const boxHex = flowerBoxBucket === 'carvedStone' ? C_STONE_CARVED : C_TIMBER_MID
    b.add(flowerBoxBucket, new RoundedBoxGeometry(bw, bh, bd, 2, 0.018), boxHex, { y: by - bh * 0.5, z: bz })
    b.add(flowerBoxBucket, new RoundedBoxGeometry(bw + 0.04, 0.035, bd + 0.04, 2, 0.010), boxHex, { y: by - 0.015, z: bz })
    b.add('soil', new RoundedBoxGeometry(bw - 0.04, 0.028, bd - 0.04, 1, 0.006), C_SOIL, { y: by - 0.004, z: bz })

    const leafTints = [0xdaf0c4, 0xeef8d8, 0xc9e6b4]
    for (let i = 0; i < 5; i++) {
      const fx = MathUtils.lerp(-bw * 0.36, bw * 0.36, i / 4) + (rng() - 0.5) * 0.03
      const fz = bz + (rng() - 0.5) * 0.06
      addLeafCardCluster(
        b,
        fx,
        by + 0.006,
        fz,
        0.19 + rng() * 0.05,
        0.17 + rng() * 0.04,
        leafTints[i % leafTints.length],
        rng() * TAU,
        0.16 + (rng() - 0.5) * 0.14,
        (rng() - 0.5) * 0.22,
      )
    }
    const flowerTints = [0xffffff, 0xfff0d4, 0xffdfe8, 0xece8ff]
    for (let i = 0; i < 4; i++) {
      const fx = MathUtils.lerp(-bw * 0.30, bw * 0.30, i / 3)
      const fz = bz + (i % 2 === 0 ? 0.028 : -0.018)
      addFlowerCardCluster(
        b,
        fx,
        by + 0.018,
        fz,
        0.17 + (i % 2) * 0.03,
        0.16 + (i % 2) * 0.03,
        flowerTints[i % flowerTints.length],
        rng() * TAU,
        0.14,
        (rng() - 0.5) * 0.24,
      )
    }
  }
}

/** 建置深凹圓拱百葉窗（風車主高塔用）。 */
function addLouveredArchWindow(b: BatchBuilder, hw: number, rectH: number, frameThick: number, depth: number): void {
  const outer = extrudeCentered(makeArchFrameShape(hw + frameThick, rectH, frameThick, 20), depth, 0.018, 0.018, 2)
  b.add('timber', outer, C_TIMBER_DARK, { z: depth * 0.30 })

  const inner = extrudeCentered(makeArchFrameShape(hw + frameThick * 0.35, rectH, frameThick * 0.38, 18), depth * 0.66, 0.012, 0.012, 2)
  b.add('timber', inner, C_TIMBER_MID, { z: depth * 0.14 })

  // 內凹深木底背與暖金柔光底（置於圓塔外緣避免穿牆，正規化 [0,1] 平面 UV）
  const backWall = extrudeCentered(makeArchShape(hw * 0.98, rectH, 16), 0.06, 0, 0, 1)
  b.add('timber', backWall, C_TIMBER_INNER, { z: -0.02 })
  const backGlow = normalizePlanarXYUv(extrudeCentered(makeArchShape(hw * 0.92, rectH, 16), 0.016, 0, 0, 1))
  b.add('glowWindow', backGlow, 0xf6ebd4, { z: 0.024 })

  // 傾斜百葉片（與暖光底間隔 >= 30 mm）
  const louverCount = 5
  for (let i = 0; i < louverCount; i++) {
    const t = (i + 0.6) / louverCount
    const ly = t * (rectH + hw * 0.25)
    const span = ly <= rectH ? hw * 1.82 : Math.max(0.14, Math.sqrt(Math.max(0, hw * hw - (ly - rectH) ** 2)) * 1.78)
    b.add('timber', new RoundedBoxGeometry(span, 0.028, 0.072, 1, 0.006), C_TIMBER_INNER, {
      y: ly,
      z: depth * 0.34,
      rx: 0.42,
    })
  }

  // 突出厚實圓角窗台
  b.add('timber', new RoundedBoxGeometry((hw + frameThick) * 2.28, 0.085, depth + 0.12, 2, 0.020), C_TIMBER_DARK, {
    y: -0.025,
    z: depth * 0.38,
  })
}

// 靜態門套和動態鉸鏈共用室內端的位置，避免拱頂旋入門套。
const doorSleeveDepth = { windmill: 0.29, orange: 0.31, yellow: 0.32, blue: 0.31, halfTimber: 0.16 }

/** 建置靜態雙層倒角圓拱木門框（含加長門框套貼合內牆；門扇本體由 buildDynamicDoorPivots 拆離至獨立 Pivot）。 */
function addArchedWoodDoor(
  b: BatchBuilder,
  hw: number,
  rectH: number,
  sleeveBackDepth: number,
): void {
  const frameT = 0.075
  const frameD = 0.14
  // 扣除倒角後，洞口半寬依序為 hw - 8mm（門套）、hw + 8mm（外框）、hw + 22mm（內框）。
  b.add('timber', extrudeCentered(makeArchFrameShape(hw + frameT, rectH, frameT - 0.023, 24), frameD, 0.015, 0.015, 1), C_TIMBER_DARK, {
    z: frameD * 0.35,
  })
  // 僅門套形成洞內壁。
  const totalSleeveD = Math.max(frameD * 0.7, sleeveBackDepth + 0.08)
  const sleeveCenterZ = 0.08 - totalSleeveD * 0.5
  b.add('timber', extrudeCentered(makeArchFrameShape(hw + frameT * 0.44, rectH, frameT * 0.44, 24), totalSleeveD, 0.008, 0.008, 1), C_TIMBER_MID, {
    z: sleeveCenterZ,
  })
  // 室內側微凸收邊門框（深度 0.072 m 涵蓋弧形內牆曲率退縮，確保自拱頂至左右門腳均緊密貼合內牆零離縫）
  b.add('timber', extrudeCentered(makeArchFrameShape(hw + frameT * 0.78, rectH, frameT * 0.78 - 0.032, 24), 0.072, 0.010, 0.010, 1), C_TIMBER_DARK, {
    z: -sleeveBackDepth + 0.036 - 0.012,
  })
}

interface DynamicDoorMats {
  wood: Material
  metal: Material
  window: Material
}

interface BuiltDoorPivots {
  pivots: { group: Group; openAngle: number }[]
}

/**
 * 建立獨立可向內推開的動態門扇 Pivot（單門右鉸鏈轉 -1.48 rad、風車雙門左右各轉 +1.48 / -1.48 rad）。
 * 所有動態門扇嚴格採用 triplanar: false 共用材質（rotorWoodMat / dynamicMetalMat / double-sided glowWindowMat），
 * 設 castShadow = false, userData.noShadow = true，門背（-Z）補 Z 型木撐與內側黃銅門把。
 */
function buildDynamicDoorPivots(
  spec: {
    name: string
    hw: number
    rectH: number
    doubleLeaf: boolean
    sleeveBackDepth: number
    /** 門框基準原點於建築局部空間的位置與朝向 */
    frameX: number
    frameY: number
    frameZ: number
    frameYaw: number
    /** 門底相對 frameY 的偏移與門扇局部 Z */
    leafFloorOffsetY: number
    doorLocalZ: number
  },
  mats: DynamicDoorMats,
  ownedGeos: BufferGeometry[],
): { mount: Group; result: BuiltDoorPivots } {
  const mount = new Group()
  mount.name = `${spec.name} DoorMount`
  mount.position.set(spec.frameX, spec.frameY, spec.frameZ)
  mount.rotation.y = spec.frameYaw

  const { hw, rectH, doubleLeaf, leafFloorOffsetY, doorLocalZ } = spec
  // 另留 6–7mm 門板倒角及門背五金的旋轉空間。
  const leafRadius = hw - 0.025
  const hingeX = hw - 0.032
  // 鉸鏈越過門套背面 8mm 倒角，再留 4mm 給門扇拱肩。
  const hingeZ = doorLocalZ - spec.sleeveBackDepth - 0.012
  const pivots: { group: Group; openAngle: number }[] = []

  const finalizeCollector = (col: LocalBatchCollector<'wood' | 'metal' | 'window'>, pivot: Group, leafLabel: string) => {
    const entries: readonly ['wood' | 'metal' | 'window', Material, string][] = [
      ['wood', mats.wood, `${leafLabel} Wood`],
      ['metal', mats.metal, `${leafLabel} Metal`],
      ['window', mats.window, `${leafLabel} Window`],
    ]
    for (const [k, m, n] of entries) {
      const geo = col.mergeBucket(k)
      if (!geo) continue
      ownedGeos.push(geo)
      const mesh = new Mesh(geo, m)
      mesh.name = n
      mesh.castShadow = false
      mesh.receiveShadow = k !== 'window'
      mesh.userData.noShadow = true
      if (k === 'window') mesh.userData.noAo = true
      pivot.add(mesh)
    }
    col.disposeRemaining()
  }

  if (doubleLeaf) {
    // 風車雙開門左右對稱向內推。
    for (const side of [-1, 1] as const) {
      const pivot = new Group()
      pivot.name = `${spec.name} ${side < 0 ? 'Left' : 'Right'}DoorPivot`
      pivot.position.set(side * hingeX, leafFloorOffsetY, hingeZ)
      pivot.userData.noShadow = true
      mount.add(pivot)

      const col = new LocalBatchCollector<'wood' | 'metal' | 'window'>()
      col.pushTransform(-side * hingeX, 0, 0)

      // 半拱門扇本體（門厚 0.048，中心 z = +0.018 使轉 -85°/+85° 時門面內收遠離門框零穿模）
      col.add(
        'wood',
        extrudeCentered(makeHalfArchShape(leafRadius, rectH, side, 12, 0.012), 0.048, 0.006, 0.006, 1),
        C_PLANK_DOOR,
        { z: 0.018 },
      )

      // 門面垂直拼縫條
      const seamX = side * hw * 0.48
      const seamH = Math.max(0.18, rectH + Math.sqrt(Math.max(0, (hw * 0.92) ** 2 - seamX * seamX)) - 0.04)
      col.add('wood', new RoundedBoxGeometry(0.014, seamH, 0.010, 1, 0.003), C_TIMBER_INNER, {
        x: seamX,
        y: 0.02 + seamH * 0.5,
        z: 0.050,
      })

      // 左門附中縫蓋口木壓條
      if (side === -1) {
        col.add('wood', new RoundedBoxGeometry(0.022, rectH + hw * 0.90, 0.014, 1, 0.004), C_TIMBER_INNER, {
          x: -0.014,
          y: (rectH + hw * 0.90) * 0.5,
          z: 0.054,
        })
      }

      // 門背（-Z）Z 型木板背撐（上橫條、下橫條、斜撐條）
      const leafW = hw * 0.84
      const leafCx = side * (hw * 0.50)
      const braceZ = -0.014
      const topBraceY = rectH * 0.82
      const botBraceY = rectH * 0.20
      col.add('wood', new RoundedBoxGeometry(leafW, 0.052, 0.016, 1, 0.004), C_TIMBER_MID, {
        x: leafCx,
        y: topBraceY,
        z: braceZ,
      })
      col.add('wood', new RoundedBoxGeometry(leafW, 0.052, 0.016, 1, 0.004), C_TIMBER_MID, {
        x: leafCx,
        y: botBraceY,
        z: braceZ,
      })
      const diagDx = leafW * 0.72
      const diagDy = topBraceY - botBraceY
      const diagLen = Math.hypot(diagDx, diagDy)
      const diagAng = Math.atan2(diagDx, diagDy) * (side < 0 ? -1 : 1)
      col.add('wood', new RoundedBoxGeometry(0.044, diagLen, 0.014, 1, 0.004), C_TIMBER_DARK, {
        x: leafCx,
        y: (topBraceY + botBraceY) * 0.5,
        z: braceZ - 0.003,
        rz: diagAng,
      })

      // 門面鍛鐵橫鉸鏈帶 + 鉚釘
      const strapLen = hw * 0.62
      const strapCx = side * (hw * 0.90 - strapLen * 0.5)
      for (const sy of [rectH * 0.26, rectH * 0.74]) {
        col.add('metal', new RoundedBoxGeometry(strapLen, 0.036, 0.012, 1, 0.004), C_FORGED_IRON, {
          x: strapCx,
          y: sy,
          z: 0.052,
        })
        for (const rOff of [-strapLen * 0.30, strapLen * 0.28]) {
          col.add('metal', new SphereGeometry(0.010, 6, 5), C_FORGED_IRON, {
            x: strapCx + rOff,
            y: sy,
            z: 0.060,
          })
        }
      }

      // 外側 & 內側（-Z）黃銅圓門把
      col.add('metal', new SphereGeometry(0.030, 10, 8), C_BRASS, {
        x: side * 0.075,
        y: rectH * 0.60,
        z: 0.078,
      })
      col.add('metal', new RoundedBoxGeometry(0.038, 0.088, 0.010, 1, 0.004), C_BRASS, {
        x: side * 0.075,
        y: rectH * 0.60,
        z: -0.016,
      })
      col.add('metal', new SphereGeometry(0.028, 10, 8), C_BRASS, {
        x: side * 0.075,
        y: rectH * 0.60,
        z: -0.044,
      })

      col.popTransform()
      finalizeCollector(col, pivot, `${spec.name} ${side < 0 ? 'Left' : 'Right'}Leaf`)
      pivots.push({ group: pivot, openAngle: side < 0 ? 1.48 : -1.48 })
    }
  } else {
    // 4 棟單門繞右鉸鏈向內推。
    const pivot = new Group()
    pivot.name = `${spec.name} SingleDoorPivot`
    pivot.position.set(hingeX, leafFloorOffsetY, hingeZ)
    pivot.userData.noShadow = true
    mount.add(pivot)

    const col = new LocalBatchCollector<'wood' | 'metal' | 'window'>()
    col.pushTransform(-hingeX, 0, 0)

    // 單門本體（厚 0.048，中心 z = +0.018）
    col.add(
      'wood',
      extrudeCentered(makeArchShape(leafRadius, rectH, 24), 0.048, 0.007, 0.007, 1),
      C_PLANK_DOOR,
      { z: 0.018 },
    )

    const winR = hw * 0.50
    const winY = rectH * 0.86

    // 門面垂直拼縫條
    for (const sx of [-hw * 0.46, 0, hw * 0.46]) {
      const archTopAtX = rectH + Math.sqrt(Math.max(0, (hw * 0.93) ** 2 - sx * sx))
      const seamTop = Math.abs(sx) < winR + 0.015 ? winY - 0.022 : archTopAtX - 0.02
      const seamH = Math.max(0.18, seamTop - 0.02)
      col.add('wood', new RoundedBoxGeometry(0.015, seamH, 0.010, 1, 0.003), C_TIMBER_INNER, {
        x: sx,
        y: 0.02 + seamH * 0.5,
        z: 0.050,
      })
    }

    // 門背（-Z）Z 型木板背撐（避開上部半圓小窗）
    const braceW = hw * 1.66
    const braceZ = -0.015
    const topBraceY = rectH * 0.72
    const botBraceY = rectH * 0.18
    col.add('wood', new RoundedBoxGeometry(braceW, 0.058, 0.018, 1, 0.004), C_TIMBER_MID, {
      y: topBraceY,
      z: braceZ,
    })
    col.add('wood', new RoundedBoxGeometry(braceW, 0.058, 0.018, 1, 0.004), C_TIMBER_MID, {
      y: botBraceY,
      z: braceZ,
    })
    const diagDx = braceW * 0.78
    const diagDy = topBraceY - botBraceY
    const diagLen = Math.hypot(diagDx, diagDy)
    const diagAng = Math.atan2(diagDx, diagDy)
    col.add('wood', new RoundedBoxGeometry(0.052, diagLen, 0.016, 1, 0.004), C_TIMBER_DARK, {
      y: (topBraceY + botBraceY) * 0.5,
      z: braceZ - 0.003,
      rz: diagAng,
    })

    // 門面鍛鐵橫鉸鏈帶 + 圓頭鉚釘
    const strapLen = hw * 1.18
    const strapCx = hw * 0.92 - strapLen * 0.5
    for (const sy of [rectH * 0.26, rectH * 0.74]) {
      col.add('metal', new RoundedBoxGeometry(strapLen, 0.040, 0.012, 1, 0.004), C_FORGED_IRON, {
        x: strapCx,
        y: sy,
        z: 0.052,
      })
      for (const rOff of [-strapLen * 0.34, 0, strapLen * 0.34]) {
        col.add('metal', new SphereGeometry(0.011, 6, 5), C_FORGED_IRON, {
          x: strapCx + rOff,
          y: sy,
          z: 0.062,
        })
      }
    }

    // 單門上部半圓暖金小窗（內外雙面可視，使用雙面 glowWindowMat + 深木半圓窗框）
    const semi = new Shape()
    semi.moveTo(-winR, 0)
    semi.lineTo(winR, 0)
    for (let i = 1; i < 14; i++) {
      const a = (i / 14) * PI
      semi.lineTo(Math.cos(a) * winR, Math.sin(a) * winR)
    }
    semi.closePath()
    const semiGeo = normalizePlanarXYUv(extrudeCentered(semi, 0.012, 0, 0, 1), 0.04, 0.96, 0.48, 0.98)
    col.add('window', semiGeo, WHITE, { y: winY, z: 0.056, keepSrc: true })
    col.add('window', semiGeo, WHITE, { y: winY, z: -0.018 })
    const archTrim = extrudeCentered(makeDomeAwningShape(winR * 0.96, 0.032, 0.012, 14), 0.022, 0.005, 0.005, 1)
    col.add('wood', archTrim, C_TIMBER_DARK, { y: winY, z: 0.062, keepSrc: true })
    col.add('wood', archTrim, C_TIMBER_DARK, { y: winY, z: -0.022 })
    const sillTrim = new RoundedBoxGeometry(winR * 2.15, 0.026, 0.024, 1, 0.005)
    col.add('wood', sillTrim, C_TIMBER_DARK, { y: winY - 0.006, z: 0.062, keepSrc: true })
    col.add('wood', sillTrim, C_TIMBER_DARK, { y: winY - 0.006, z: -0.022 })

    // 外側黃銅圓門把與背板
    col.add('metal', new RoundedBoxGeometry(0.048, 0.11, 0.012, 1, 0.005), C_BRASS, {
      x: -hw * 0.56,
      y: rectH * 0.58,
      z: 0.056,
    })
    col.add('metal', new SphereGeometry(0.032, 10, 8), C_BRASS, {
      x: -hw * 0.56,
      y: rectH * 0.60,
      z: 0.086,
    })

    // 內側（-Z）黃銅圓門把與背板
    col.add('metal', new RoundedBoxGeometry(0.046, 0.104, 0.012, 1, 0.005), C_BRASS, {
      x: -hw * 0.56,
      y: rectH * 0.58,
      z: -0.016,
    })
    col.add('metal', new SphereGeometry(0.030, 10, 8), C_BRASS, {
      x: -hw * 0.56,
      y: rectH * 0.60,
      z: -0.046,
    })

    col.popTransform()
    finalizeCollector(col, pivot, `${spec.name} Leaf`)
    pivots.push({ group: pivot, openAngle: -1.48 })
  }

  return { mount, result: { pivots } }
}

/** 建置波浪拱形蘑菇門簷 + 門廊雙柱 + 圓木檁條 + 暖燈（用於 orange / yellow / blue）。 */
function addBellPorch(
  b: BatchBuilder,
  capHex: number,
  rimHex: number,
  sideWallBucket: 'brick' | 'crazyStone' | 'plaster',
  sideWallHex: number,
  porchDepth: number,
  hangingLamp: boolean,
): void {
  const colX = 0.58
  const colH = 1.04
  const frontZ = porchDepth

  // 兩側門廊矮側牆（深度向後多延伸確保外移 6cm 後仍牢牢嵌入主牆無裂縫，底部下探 BASE_SINK_Y）
  for (const s of [-1, 1]) {
    b.add(sideWallBucket, new RoundedBoxGeometry(0.14, colH - BASE_SINK_Y, porchDepth + 0.44, 2, 0.022), sideWallHex, {
      x: s * (colX - 0.02),
      y: (colH + BASE_SINK_Y) * 0.5,
      z: frontZ * 0.5 - 0.16,
      ao: true,
    })
    // 前方粗深木門廊立柱
    b.add('timber', new RoundedBoxGeometry(0.15, colH + 0.10 - BASE_SINK_Y, 0.15, 3, 0.034), C_TIMBER_MID, {
      x: s * colX,
      y: (colH + 0.10 + BASE_SINK_Y) * 0.5,
      z: frontZ - 0.06,
      ao: true,
      aoMin: 0.68,
    })
    // 朝 +Z 伸出的圓木水平檁條
    b.add('timber', new CylinderGeometry(0.072, 0.076, porchDepth + 0.46, 12), C_PLANK_HONEY, {
      x: s * colX,
      y: colH + 0.04,
      z: frontZ * 0.5 - 0.06,
      rx: PI * 0.5,
    })
    // 圓木端面（淺木年輪色，淨空 >= 10 mm）
    b.add('plank', new CylinderGeometry(0.062, 0.062, 0.016, 12), C_PLANK_END, {
      x: s * colX,
      y: colH + 0.04,
      z: frontZ + 0.18,
      rx: PI * 0.5,
    })
  }

  // 厚實波浪鐘形蘑菇屋簷（外層主色 + 內底柔和暖白緣）
  const awningLen = porchDepth + 0.52
  const outerAwning = extrudeCentered(makeBellAwningShape(0.68, 0.78, 0.30, 0.18, 28), awningLen, 0.036, 0.036, 3)
  b.add('mushroom', outerAwning, capHex, {
    y: colH - 0.14,
    z: frontZ * 0.5,
  })
  const innerAwning = extrudeCentered(makeBellAwningShape(0.66, 0.75, 0.28, 0.07, 26), awningLen - 0.08, 0.016, 0.016, 2)
  b.add('mushroom', innerAwning, rimHex, {
    y: colH - 0.21,
    z: frontZ * 0.5,
  })

  // 門廊拱頂暖金燈
  const lampY = colH + 0.50
  const lampZ = frontZ * 0.56
  if (hangingLamp) {
    b.add('metal', new CylinderGeometry(0.012, 0.012, 0.16, 8), C_BRASS, { y: lampY - 0.02, z: lampZ })
    b.add('metal', new CylinderGeometry(0.08, 0.11, 0.04, 12), C_BRASS, { y: lampY - 0.10, z: lampZ })
    b.add('glowLamp', new SphereGeometry(0.078, 12, 10), C_GLOW_LAMP, { y: lampY - 0.16, z: lampZ, sy: 0.78 })
  } else {
    b.add('timber', new CylinderGeometry(0.11, 0.125, 0.032, 14), C_TIMBER_DARK, { y: lampY - 0.04, z: lampZ })
    b.add('glowLamp', new SphereGeometry(0.095, 12, 10), C_GLOW_LAMP, { y: lampY - 0.08, z: lampZ, sy: 0.48 })
  }

  // 門前紮實貼地石踏板（向後延展覆蓋門扇正下方，頂面精準 y = 0.11 承托拱門底緣）
  const stepDepth = frontZ + 0.44
  // 藍菇屋前坡低至局部 -0.40 m，連圓角都要埋進坡面，門柱與屋基維持原深度。
  const stepBottom = -0.60
  b.add('carvedStone', new RoundedBoxGeometry(1.18, 0.11 - stepBottom, stepDepth, 3, 0.032), C_STONE_CARVED, {
    y: (0.11 + stepBottom) * 0.5,
    z: frontZ + 0.33 - stepDepth * 0.5,
    ao: true,
    aoMin: 0.65,
    aoTop: 0.24,
  })
}

/** 建置沿蘑菇帽面法線精確貼合的圓潤微凸圓斑。 */
function addCapSpots(
  b: BatchBuilder,
  profile: readonly ProfilePt[],
  spots: readonly (readonly [number, number, number])[], // [u, angleRad, radius]
  spotHex: number,
): void {
  const unit = new SphereGeometry(1, 14, 10)
  for (let i = 0; i < spots.length; i++) {
    const [u, ang, rad] = spots[i]
    const { r, y, nr, ny } = sampleProfile(profile, u)
    const dir = new Vector3(Math.sin(ang) * nr, ny, Math.cos(ang) * nr).normalize()
    const quat = new Quaternion().setFromUnitVectors(_upY, dir)
    // 球心沿法線略微嵌入 -0.012 m，確保與曲面密合不懸空且無 Z-fighting
    const px = Math.sin(ang) * r + dir.x * (-0.010)
    const py = y + dir.y * (-0.010)
    const pz = Math.cos(ang) * r + dir.z * (-0.010)
    b.add('mushroom', unit, spotHex, {
      x: px,
      y: py,
      z: pz,
      quat,
      sx: rad,
      sy: rad * 0.19,
      sz: rad * 0.88,
      keepSrc: i < spots.length - 1,
    })
  }
}

/** 建置可愛的迷你蘑菇（側棚頂與點綴用）。 */
function addMiniMushroom(
  b: BatchBuilder,
  x: number,
  y: number,
  z: number,
  scale: number,
  capHex: number,
  tiltX: number,
  tiltZ: number,
): void {
  b.pushTransform(x, y, z, tiltX, 0, tiltZ, scale, scale, scale)
  const stem: ProfilePt[] = [
    [0.055, -0.02],
    [0.048, 0.08],
    [0.036, 0.18],
  ]
  b.add('mushroom', makeLathe(stem, 12), C_GILL_CREAM)
  const cap: ProfilePt[] = [
    [0.032, 0.16],
    [0.14, 0.155],
    [0.16, 0.185],
    [0.13, 0.25],
    [0.06, 0.30],
    [0, 0.32],
  ]
  b.add('mushroom', makeLathe(cap, 16), capHex)
  b.popTransform()
}

/** 建置 1 圈底部突出圓角石塊踢腳（支援單區或多區排除角，避免石塊穿入門洞或連通道）。 */
function addStonePlinthRing(
  b: BatchBuilder,
  radius: number,
  count: number,
  skipAngles?: { center: number; halfWidth: number } | readonly { center: number; halfWidth: number }[],
  seed = 11,
): void {
  const rng = createRng(seed)
  const skips = !skipAngles ? [] : Array.isArray(skipAngles) ? skipAngles : [skipAngles]
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU
    let excluded = false
    for (const sk of skips) {
      let da = a - sk.center
      while (da > PI) da -= TAU
      while (da < -PI) da += TAU
      if (Math.abs(da) < sk.halfWidth) {
        excluded = true
        break
      }
    }
    if (excluded) continue
    const bw = (TAU * radius) / count * (0.86 + rng() * 0.18)
    const bh = 0.28 + rng() * 0.11 - BASE_SINK_Y
    const bd = 0.20 + rng() * 0.06
    const hex = i % 2 === 0 ? C_STONE_CARVED : C_STONE_CRAZY
    b.add('carvedStone', new RoundedBoxGeometry(bw, bh, bd, 1, 0.032), hex, {
      x: Math.sin(a) * radius,
      y: BASE_SINK_Y + bh * 0.5,
      z: Math.cos(a) * radius,
      ry: a,
      ao: true,
      aoMin: 0.62,
      aoTop: 0.38,
      jitter: 0.04,
    })
  }
}

/** 建置一簇翠綠手繪去背花葉簇團（以交錯葉枝卡與花束卡取代壓扁球體，保留自然立體蓬鬆感）。 */
function addMossCluster(
  b: BatchBuilder,
  cx: number,
  cy: number,
  cz: number,
  spread: number,
  leafCount: number,
  rng: () => number,
  flowers = 0,
): void {
  const clusterCount = Math.max(4, Math.min(9, Math.round(leafCount * 0.42)))
  const leafTints = [0xcbe6b4, 0xdff2c8, 0xbcdca6]
  for (let i = 0; i < clusterCount; i++) {
    const ang = rng() * TAU
    const dist = Math.sqrt(rng()) * spread * 0.85
    const sz = 0.20 + rng() * 0.11
    addLeafCardCluster(
      b,
      cx + Math.cos(ang) * dist,
      cy + (rng() - 0.45) * spread * 0.28,
      cz + Math.sin(ang) * dist,
      sz,
      sz * 0.82,
      leafTints[i % leafTints.length],
      rng() * TAU,
      (rng() - 0.5) * 0.55,
      (rng() - 0.5) * 0.55,
    )
  }
  const fTints = [0xf0e8ff, 0xffffff, 0xffdfe8]
  for (let i = 0; i < flowers; i++) {
    const ang = rng() * TAU
    const dist = rng() * spread * 0.7
    addFlowerCardCluster(
      b,
      cx + Math.cos(ang) * dist,
      cy + 0.02,
      cz + Math.sin(ang) * dist,
      0.16 + rng() * 0.04,
      0.15 + rng() * 0.04,
      fTints[i % fTints.length],
      rng() * TAU,
      (rng() - 0.5) * 0.35,
      (rng() - 0.5) * 0.35,
    )
  }
}

/** 建置一條沿 3D 曲線垂掛的青苔常春藤（細藤 + 去背手繪葉片卡）。 */
function addHangingVine(b: BatchBuilder, pts: Vector3[], leaves: number, rng: () => number): void {
  const curve = new CatmullRomCurve3(pts)
  b.add('foliage', new TubeGeometry(curve, Math.max(8, leaves * 2), 0.011, 5, false), C_LEAF_DEEP)
  const cardCount = Math.max(4, Math.min(7, Math.round(leaves * 0.72)))
  const tints = [0xd4ecbc, 0xe8f6d2, 0xc0e0aa]
  for (let i = 0; i < cardCount; i++) {
    const t = MathUtils.lerp(0.08, 0.96, i / Math.max(1, cardCount - 1))
    const p = curve.getPoint(t)
    const side = i % 2 === 0 ? 1 : -1
    const sz = MathUtils.lerp(0.18, 0.12, t) * (0.88 + rng() * 0.24)
    addLeafCardCluster(
      b,
      p.x + side * sz * 0.16,
      p.y - sz * 0.28,
      p.z + (rng() - 0.5) * 0.025,
      sz,
      sz * 0.90,
      tints[i % tints.length],
      rng() * TAU,
      0.35 + (rng() - 0.5) * 0.35,
      side * 0.38,
    )
  }
}

/** 建置一頂迷你蘑菇小煙囪（用於黃菇屋與藍菇屋）。 */
function addMiniChimney(b: BatchBuilder, capHex: number, rimHex: number, twoBands: boolean, scale = 1): void {
  b.pushTransform(0, 0, 0, 0, 0, 0, scale, scale, scale)
  // 深木圓柱煙囪
  b.add('timber', new CylinderGeometry(0.145, 0.175, 0.72, 16), C_TIMBER_MID, { y: 0.32 })
  // 小斜木撐
  b.add('timber', new RoundedBoxGeometry(0.09, 0.46, 0.09, 2, 0.02), C_TIMBER_DARK, {
    x: -0.18,
    y: 0.16,
    rz: -0.58,
  })
  // 淺灰金屬箍環
  const bandYs = twoBands ? [0.24, 0.48] : [0.36]
  for (const by of bandYs) {
    b.add('metal', new TorusGeometry(0.162, 0.024, 8, 20), C_IRON, { y: by, rx: PI * 0.5 })
  }
  // 頂端迷你胖蘑菇小帽
  const cap: ProfilePt[] = [
    [0.12, 0.64],
    [0.32, 0.635],
    [0.37, 0.675],
    [0.34, 0.76],
    [0.24, 0.85],
    [0.11, 0.94],
    [0, 1.00],
  ]
  b.add('mushroom', makeLathe(cap, 24), makeCapColorFn(capHex, capHex, capHex, rimHex, C_GILL_DARK, 0.63, 0.68, 1.00, 0, 0, 0.36))
  b.popTransform()
}

// ── 1. 黃菇雙塔風車（footprintR <= 3.4 m） ──
const ROTOR_HUB_LOCAL = new Vector3(0.36, 5.56, 1.44)

const CUTOUT_ORANGE: ArchCutout = { centerPhi: 0, halfWidth: 0.38, baseY: 0.11, rectH: 0.78, archR: 0.38 }
const CUTOUT_YELLOW: ArchCutout = { centerPhi: 0, halfWidth: 0.38, baseY: 0.11, rectH: 0.78, archR: 0.38 }
const CUTOUT_BLUE: ArchCutout = { centerPhi: 0, halfWidth: 0.36, baseY: 0.11, rectH: 0.76, archR: 0.36 }
const CUTOUT_WINDMILL_DOOR: ArchCutout = { centerPhi: -0.22, halfWidth: 0.345, baseY: 0.12, rectH: 0.62, archR: 0.345 }
const CUTOUT_WINDMILL_SUB_PASSAGE: ArchCutout = { centerPhi: 2.333, halfWidth: 0.39, baseY: 0.12, rectH: 1.10, archR: 0.39 }
const CUTOUT_WINDMILL_MAIN_PASSAGE: ArchCutout = { centerPhi: -0.809, halfWidth: 0.39, baseY: 0.12, rectH: 1.10, archR: 0.39 }

const ORANGE_INNER_PROFILE: readonly ProfilePt[] = [
  [1.46, 0.11],
  [1.46, 0.42],
  [1.48, 0.84],
  [1.44, 1.34],
  [1.30, 1.82],
  [1.20, 2.00],
]
const YELLOW_INNER_PROFILE: readonly ProfilePt[] = [
  [1.40, 0.11],
  [1.40, 0.38],
  [1.37, 1.20],
  [1.30, 2.02],
]
const BLUE_INNER_PROFILE: readonly ProfilePt[] = [
  [1.36, 0.11],
  [1.36, 0.46],
  [1.39, 0.88],
  [1.34, 1.34],
  [1.22, 1.78],
  [1.14, 1.96],
]
const WINDMILL_SUB_INNER_PROFILE: readonly ProfilePt[] = [
  [0.77, 0.12],
  [0.77, 0.24],
  [0.75, 1.15],
  [0.73, 1.96],
]
const WINDMILL_MAIN_INNER_PROFILE: readonly ProfilePt[] = [
  [1.04, 0.12],
  [1.04, 0.24],
  [1.01, 1.45],
  [0.96, 2.16],
]

function buildWindmill(b: BatchBuilder): void {
  const rng = createRng(101)
  const mx = 0.36
  const mz = -0.34

  // ── 主高塔（總高 ~6.8 m，40 邊微上收石磚，向副塔連通處開精準真圓拱洞） ──
  b.pushTransform(mx, 0, mz)

  const lowerWall: ProfilePt[] = [
    [1.18, BASE_SINK_Y],
    [1.18, 0.20],
    [1.13, 1.45],
    [1.04, 2.75],
  ]
  b.add('brick', makeLatheWithArchCutout(lowerWall, 40, [CUTOUT_WINDMILL_MAIN_PASSAGE]), C_BRICK_WARM, {
    ao: true,
    aoMin: 0.62,
    aoTop: 0.78,
  })
  // 修正主塔踢腳石環排除區涵蓋連通道（center: -0.809, halfWidth: 0.56），防止石塊穿入連通道地板
  addStonePlinthRing(b, 1.21, 18, { center: -0.809, halfWidth: 0.56 }, 17)

  // 中層下道深木腰環
  const waistWoodLow: ProfilePt[] = [
    [1.02, 2.66],
    [1.17, 2.69],
    [1.22, 2.80],
    [1.19, 2.94],
    [1.04, 2.98],
  ]
  b.add('timber', makeLathe(waistWoodLow, 40), C_TIMBER_DARK)

  // 中層胖黃菇裙環（還原圖 1 / 圖 2 標誌性雙層黃裙！）
  const midSkirt: ProfilePt[] = [
    [1.00, 2.94],
    [1.26, 2.95],
    [1.36, 3.04],
    [1.36, 3.18],
    [1.26, 3.34],
    [1.08, 3.45],
    [0.95, 3.49],
  ]
  b.add(
    'mushroom',
    makeLathe(midSkirt, 44),
    makeCapColorFn(C_YELLOW_CAP_L, C_YELLOW_CAP, C_YELLOW_CAP_H, C_YELLOW_RIM, C_GILL_CREAM, 2.94, 3.04, 3.49, 0, 0, 1.36),
  )
  // 中層裙環下柔和暖光細環
  b.add('glowLamp', new TorusGeometry(1.24, 0.022, 8, 40), C_GLOW_RIM, { y: 2.94, rx: PI * 0.5 })

  // 上段石磚塔身（40 邊微上收）
  const upperWall: ProfilePt[] = [
    [0.97, 3.44],
    [0.92, 4.15],
    [0.86, 4.86],
  ]
  b.add('brick', makeLathe(upperWall, 40), C_BRICK_WARM)

  // 2 扇深凹圓拱百葉窗（正前微偏右 & 右側）
  for (const yaw of [0.22, 1.48]) {
    b.pushTransform(Math.sin(yaw) * 0.95, 3.74, Math.cos(yaw) * 0.95, 0, yaw, 0)
    addLouveredArchWindow(b, 0.27, 0.42, 0.088, 0.22)
    b.popTransform()
  }

  // 上層雙道倒角深木頸環
  const neckLow: ProfilePt[] = [
    [0.85, 4.74],
    [1.06, 4.77],
    [1.11, 4.89],
    [1.07, 5.02],
    [0.92, 5.05],
  ]
  b.add('timber', makeLathe(neckLow, 40), C_TIMBER_DARK)

  const neckHigh: ProfilePt[] = [
    [0.91, 5.01],
    [1.14, 5.04],
    [1.20, 5.15],
    [1.16, 5.26],
    [1.00, 5.29],
  ]
  b.add('timber', makeLathe(neckHigh, 40), C_TIMBER_MID)

  // 主塔頂部雙層圓潤黃菇帽（48 邊，總高 ~6.80 m）
  const mainCap: ProfilePt[] = [
    [0.96, 5.16],
    [1.36, 5.13],
    [1.56, 5.20],
    [1.64, 5.34],
    [1.62, 5.56],
    [1.52, 5.84],
    [1.34, 6.14],
    [1.08, 6.40],
    [0.74, 6.60],
    [0.36, 6.74],
    [0, 6.80],
  ]
  b.add(
    'mushroom',
    makeLathe(mainCap, 48),
    makeCapColorFn(C_YELLOW_CAP_L, C_YELLOW_CAP, C_YELLOW_CAP_H, C_YELLOW_RIM, C_GILL_DARK, 5.13, 5.32, 6.80, 0, 0, 1.64),
  )

  // 主帽裙邊下 14 顆暖金微光小串珠
  const beadGeo = new SphereGeometry(0.052, 8, 6)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU
    b.add('glowLamp', beadGeo, C_GLOW_LAMP, {
      x: Math.sin(a) * 1.40,
      y: 5.11,
      z: Math.cos(a) * 1.40,
      sy: 0.85,
      keepSrc: i < 13,
    })
  }

  // 靜態風車轉軸殼（朝 +Z 伸出，含 2 道黃銅軸箍）
  const hubLocalY = ROTOR_HUB_LOCAL.y
  const hubLocalZ = ROTOR_HUB_LOCAL.z - mz // 1.78
  b.add('timber', new CylinderGeometry(0.24, 0.30, 0.92, 20), C_TIMBER_DARK, {
    y: hubLocalY,
    z: hubLocalZ - 0.56,
    rx: PI * 0.5,
  })
  for (const bz of [hubLocalZ - 0.24, hubLocalZ - 0.62]) {
    b.add('metal', new TorusGeometry(0.265, 0.032, 10, 24), C_BRASS, {
      y: hubLocalY,
      z: bz,
    })
  }

  b.popTransform() // 結束主高塔

  // ── 副矮塔（緊鄰主塔左前側） ──
  const sx = -0.96
  const sz = 0.92
  b.pushTransform(sx, 0, sz)

  const subWall: ProfilePt[] = [
    [0.92, BASE_SINK_Y],
    [0.92, 0.20],
    [0.89, 1.15],
    [0.86, 2.04],
  ]
  b.add(
    'brick',
    makeLatheWithArchCutout(subWall, 40, [CUTOUT_WINDMILL_DOOR, CUTOUT_WINDMILL_SUB_PASSAGE]),
    C_BRICK_LIGHT,
    { ao: true, aoMin: 0.62, aoTop: 0.72 },
  )
  // 副塔正門洞厚壁 Jamb（緊貼副塔內牆殼，48 段拱弧對齊開孔輪廓）
  b.add('brick', makeLatheArchJamb(subWall, WINDMILL_SUB_INNER_PROFILE, CUTOUT_WINDMILL_DOOR, 48, 0.018, -0.012), C_BRICK_LIGHT)
  // 排除正門與連通主塔雙區段踢腳石，避免石塊凸入連通道地板
  addStonePlinthRing(
    b,
    0.95,
    12,
    [
      { center: -0.22, halfWidth: 0.72 },
      { center: 2.333, halfWidth: 0.62 },
    ],
    29,
  )

  // 副塔深胡桃木腰環
  const subNeck: ProfilePt[] = [
    [0.84, 1.96],
    [0.99, 1.99],
    [1.03, 2.12],
    [0.99, 2.25],
    [0.86, 2.28],
  ]
  b.add('timber', makeLathe(subNeck, 40), C_TIMBER_DARK)

  // 副塔圓潤黃菇帽（48 邊，頂部 y = 3.00，留給鳥巢與白蛋）
  const subCap: ProfilePt[] = [
    [0.82, 2.18],
    [1.04, 2.18],
    [1.13, 2.27],
    [1.14, 2.40],
    [1.06, 2.58],
    [0.90, 2.76],
    [0.64, 2.90],
    [0.32, 2.98],
    [0, 3.00],
  ]
  b.add(
    'mushroom',
    makeLathe(subCap, 48),
    makeCapColorFn(C_YELLOW_CAP_L, C_YELLOW_CAP, C_YELLOW_CAP_H, C_YELLOW_RIM, C_GILL_DARK, 2.18, 2.34, 3.00, 0, 0, 1.14),
  )
  b.add('glowLamp', new TorusGeometry(1.00, 0.018, 8, 36), C_GLOW_RIM, { y: 2.18, rx: PI * 0.5 })

  // 副塔正面：厚實倒角灰石大門拱 + 深凹弧頂雙木門（朝 yaw = -0.22）
  const doorYaw = -0.22
  b.pushTransform(Math.sin(doorYaw) * 0.86, 0, Math.cos(doorYaw) * 0.86, 0, doorYaw, 0)
  // 門洞石基墊
  b.add('carvedStone', new RoundedBoxGeometry(1.12, 0.12 - BASE_SINK_Y, 0.56, 3, 0.032), C_STONE_CARVED, {
    y: (0.12 + BASE_SINK_Y) * 0.5,
    z: 0.22,
    ao: true,
    aoMin: 0.64,
    aoTop: 0.26,
  })
  // 外層厚實多邊形灰石大門拱（y = -0.12 + rectH = 0.88 → 起拱精準對齊 y = 0.76；innerHw=0.39 扣 bevel 0.034 後實內半寬 0.356 > 門洞 0.345）
  b.add('crazyStone', extrudeCentered(makeArchFrameShape(0.56, 0.88, 0.17, 24), 0.36, 0.034, 0.034, 3), C_STONE_ARCH, {
    y: -0.12,
    z: 0.16,
    ao: true,
    aoMin: 0.64,
    aoTop: 0.68,
  })
  // 內層倒角雕刻石門拱（起拱 y = 0.76；innerHw=0.364 扣 bevel 0.018 後實內半寬 0.346 精準齊平門洞 0.345 零內伸）
  b.add('carvedStone', extrudeCentered(makeArchFrameShape(0.425, 0.76, 0.061, 24), 0.32, 0.018, 0.018, 2), C_STONE_CARVED, {
    z: 0.14,
    ao: true,
    aoMin: 0.66,
    aoTop: 0.62,
  })
  // 9 塊立體倒角楔形石拱（圓心對齊外石拱 y = 0.76、半徑 0.47 位於外石拱環正中線）
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * PI
    const isKey = i === 4
    b.add(
      'carvedStone',
      new RoundedBoxGeometry(isKey ? 0.17 : 0.135, isKey ? 0.20 : 0.165, 0.075, 1, 0.020),
      i % 2 === 0 ? C_STONE_ARCH : C_STONE_CARVED,
      {
        x: Math.cos(a) * 0.47,
        y: 0.76 + Math.sin(a) * 0.47,
        z: 0.355,
        rz: a - PI * 0.5,
      },
    )
  }
  // 深凹弧頂雙木門靜態框套（門底 y = 0.12 貼合石基墊頂面；sleeve 延伸 0.29 m 完整咬合副塔弧形內牆）
  b.pushTransform(0, 0.12, 0.09)
  addArchedWoodDoor(b, 0.33, 0.61, doorSleeveDepth.windmill)
  b.popTransform()
  b.popTransform()

  // ── 副塔原圖同款立體深框倒角老虎窗（外移 r = 1.12 坐落菇帽肩部並補後箱體，與正門石拱拉開 >= 29cm 間距） ──
  const dormYaw = -0.22
  b.pushTransform(Math.sin(dormYaw) * 1.12, 1.96, Math.cos(dormYaw) * 1.12, 0, dormYaw, 0)
  // 向後延伸深入副塔黃菇帽與塔身的 dormer 拱形箱體（局部 z = -0.58 .. +0.10，無縫切入帽體）
  b.add('brick', extrudeCentered(makeArchShape(0.28, 0.56, 18), 0.68, 0.012, 0.012, 2), C_BRICK_LIGHT, {
    z: -0.24,
  })
  // 頂部胖嘟嘟黃菇弧形小帽簷（深度加長至 0.78 m 深入副塔菇帽）
  b.add('mushroom', extrudeCentered(makeDomeAwningShape(0.24, 0.095, 0.18, 22), 0.78, 0.026, 0.026, 3), C_YELLOW_CAP, {
    y: 0.58,
    z: -0.04,
  })
  // 雙層倒角深胡桃木圓拱厚框
  b.add('timber', extrudeCentered(makeArchFrameShape(0.25, 0.54, 0.064, 22), 0.32, 0.018, 0.018, 3), C_TIMBER_DARK, {
    z: 0.17,
  })
  b.add('timber', extrudeCentered(makeArchFrameShape(0.20, 0.53, 0.034, 20), 0.22, 0.012, 0.012, 2), C_TIMBER_MID, {
    z: 0.16,
  })
  // 內凹深木底背 + 完整外露的彩繪玻璃暖窗（局部 z = 0.125 → r = 1.245 m > 副塔最大半徑 1.14 m，100% 無遮擋）
  b.add('timber', extrudeCentered(makeArchShape(0.185, 0.52, 16), 0.03, 0, 0, 1), C_TIMBER_INNER, { z: 0.095 })
  b.add(
    'glowWindow',
    normalizePlanarXYUv(extrudeCentered(makeArchShape(0.155, 0.46, 16), 0.014, 0, 0, 1)),
    0xf8eed8,
    { y: 0.04, z: 0.125 },
  )
  // 中段纖細水平深木橫檔（偏上部不遮擋窗心）
  b.add('timber', new RoundedBoxGeometry(0.35, 0.028, 0.056, 2, 0.008), C_TIMBER_MID, { y: 0.46, z: 0.165 })
  // 厚實突出倒角深木窗台板
  b.add('timber', new RoundedBoxGeometry(0.60, 0.088, 0.46, 3, 0.022), C_TIMBER_MID, { y: -0.038, z: 0.18 })
  // 底下 2 塊斜切三角形深木托架（corbels，高 0.24 m、底緣 y = 1.644 m，距正門楔形石拱頂 1.35 m 淨空 29.4 cm！）
  for (const cs of [-1, 1]) {
    const corbel = extrudeCentered(makeCorbelShape(0.42, 0.24), 0.072, 0.014, 0.014, 2)
    b.add('timber', corbel, C_TIMBER_DARK, { x: cs * 0.19, y: -0.076, z: -0.06, ry: -PI * 0.5 })
  }
  // 小巧梯形啞光陶土花盆（掛設於窗台前緣下方小托座，花束輕拂窗台底緣而不遮擋彩繪玻璃窗面！）
  b.pushTransform(0, -0.148, 0.30)
  b.add('timber', new RoundedBoxGeometry(0.24, 0.024, 0.17, 2, 0.006), C_TIMBER_DARK, { y: -0.012 })
  b.add('terracotta', new CylinderGeometry(0.135, 0.112, 0.105, 4), C_POT_PINK, { y: 0.052, ry: PI * 0.25, sz: 0.72 })
  b.add('terracotta', new RoundedBoxGeometry(0.21, 0.028, 0.155, 2, 0.008), C_POT_RIM, { y: 0.104 })
  b.add('soil', new RoundedBoxGeometry(0.17, 0.016, 0.115, 1, 0.004), C_SOIL, { y: 0.115 })
  addLeafCardCluster(b, -0.038, 0.110, 0.006, 0.12, 0.095, 0xd8f0c0, 0.35, 0.14, 0.18)
  addLeafCardCluster(b, 0.040, 0.110, -0.006, 0.12, 0.095, 0xe8f6d2, 1.85, 0.10, -0.16)
  addFlowerCardCluster(b, 0.0, 0.118, 0.0, 0.12, 0.105, 0xffffff, 0.42, 0.08, 0.04)
  addFlowerCardCluster(b, -0.052, 0.115, 0.016, 0.098, 0.09, 0xffdde8, 1.68, 0.14, 0.22)
  addFlowerCardCluster(b, 0.055, 0.115, -0.008, 0.095, 0.088, 0xfff3d8, 2.74, 0.12, -0.24)
  b.popTransform()
  b.popTransform()

  // ── 副塔帽頂精細鳥巢與 2 顆白蛋（還原 1_1797586114570.jpg！嚴禁金頂飾！） ──
  b.pushTransform(0, 2.97, 0)
  // 鳥巢碗狀暗底襯墊（避免從細枝縫透出黃帽）
  const nestBowl: ProfilePt[] = [
    [0.01, 0.01],
    [0.24, 0.02],
    [0.28, 0.08],
    [0.26, 0.14],
    [0.20, 0.12],
    [0.14, 0.05],
    [0.01, 0.04],
  ]
  b.add('timber', makeLathe(nestBowl, 22), C_NEST_BASE)

  // 12 圈交錯細 TorusGeometry 環形枯草枝
  const nestColors = [C_NEST_MID, C_NEST_LIGHT, C_NEST_BASE]
  for (let i = 0; i < 12; i++) {
    const t = i / 11
    const r = MathUtils.lerp(0.20, 0.275, Math.sin(t * PI * 0.72 + 0.3))
    const ty = 0.03 + t * 0.125
    b.add('timber', new TorusGeometry(r, 0.013 + rng() * 0.006, 5, 22), nestColors[i % 3], {
      x: (rng() - 0.5) * 0.025,
      y: ty,
      z: (rng() - 0.5) * 0.025,
      rx: PI * 0.5 + (rng() - 0.5) * 0.28,
      ry: rng() * TAU,
      rz: (rng() - 0.5) * 0.24,
    })
  }
  // 42 根交錯斜插細短枯草枝（細圓枝營造毛茸茸輪廓！）
  const twigGeo = new CylinderGeometry(0.008, 0.010, 0.15, 5)
  twigGeo.rotateX(PI * 0.5)
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * TAU + (rng() - 0.5) * 0.18
    const layer = (i % 4) / 3
    const r = 0.22 + layer * 0.065 + (rng() - 0.5) * 0.02
    const ty = 0.035 + layer * 0.115 + (rng() - 0.5) * 0.02
    b.add('timber', twigGeo, nestColors[(i * 2) % 3], {
      x: Math.cos(a) * r,
      y: ty,
      z: Math.sin(a) * r,
      ry: -a + (rng() - 0.5) * 0.9,
      rx: (rng() - 0.5) * 0.95,
      rz: (rng() - 0.5) * 0.6,
      sz: 0.75 + rng() * 0.55,
      keepSrc: i < 41,
    })
  }
  // 2 顆溫潤微啞卵殼白蛋（拆離 smoothMat，改走 eggshell 材質 roughness: 0.56）
  b.add('eggshell', makeEggGeometry(0.078, 0.215), C_EGG_WHITE, {
    x: -0.078,
    y: 0.155,
    z: 0.018,
    rz: 0.34,
    rx: 0.10,
  })
  b.add('eggshell', makeEggGeometry(0.092, 0.265), C_EGG_WHITE, {
    x: 0.068,
    y: 0.182,
    z: -0.012,
    rz: -0.18,
    rx: -0.08,
  })
  b.popTransform()

  // 副塔帽緣垂掛翠綠青苔常春藤葉（還原圖 2 & 圖 3）
  addMossCluster(b, 0.22, 2.94, 0.36, 0.28, 22, rng)
  addMossCluster(b, 0.48, 2.82, 0.46, 0.26, 18, rng)
  const vineDefs: Vector3[][] = [
    [new Vector3(0.18, 2.96, 0.36), new Vector3(0.32, 2.86, 0.68), new Vector3(0.42, 2.58, 1.02), new Vector3(0.46, 2.18, 1.08), new Vector3(0.44, 1.84, 1.04)],
    [new Vector3(0.34, 2.90, 0.34), new Vector3(0.56, 2.74, 0.62), new Vector3(0.72, 2.46, 0.86), new Vector3(0.76, 2.10, 0.90)],
    [new Vector3(0.04, 2.98, 0.42), new Vector3(0.14, 2.88, 0.78), new Vector3(0.18, 2.60, 1.10), new Vector3(0.16, 2.34, 1.12)],
    [new Vector3(0.52, 2.80, 0.20), new Vector3(0.80, 2.58, 0.42), new Vector3(0.98, 2.28, 0.54), new Vector3(1.00, 1.98, 0.56)],
    [new Vector3(0.46, 2.86, 0.54), new Vector3(0.62, 2.64, 0.88), new Vector3(0.68, 2.32, 0.98), new Vector3(0.66, 2.02, 0.96)],
  ]
  for (const pts of vineDefs) addHangingVine(b, pts, 9, rng)

  b.popTransform() // 結束副矮塔

  // ── 底部半圈可愛圓角矮白柵欄（留出副塔正門入口） ──
  const picketGeo = extrudeCentered(makePicketShape(0.14, 0.56 - BASE_SINK_Y, 0.14), 0.052, 0.014, 0.014, 2)
  const fenceAngles: number[] = []
  const totalFence = 22
  for (let i = 0; i < totalFence; i++) {
    const a = -PI * 0.82 + (i / (totalFence - 1)) * (PI * 1.64)
    // 留出副塔正門前方通道（約 a in [-0.78, -0.22]）
    if (a > -0.82 && a < -0.20) continue
    fenceAngles.push(a)
  }
  const fcx = -0.14
  const fcz = 0.24
  const frx = 2.32
  const frz = 2.22
  const cFenceIvory = new Color(C_FENCE_WHITE)
  const cFenceMoss = new Color(C_FENCE_MOSS)
  const cFenceMud = new Color(C_FENCE_MUD)
  for (let i = 0; i < fenceAngles.length; i++) {
    const a = fenceAngles[i]
    const px = fcx + Math.sin(a) * frx
    const pz = fcz + Math.cos(a) * frz
    const hScale = 0.94 + (i % 3) * 0.045
    const mossMix = (i % 2 === 0 ? 0.58 : 0.36)
    b.add(
      'plank',
      picketGeo,
      (lx, ly, _lz, _nx, _ny, _nz, out) => {
        // 柵欄局部 y 基準從 BASE_SINK_Y (-0.35) 起算，轉為距地面高度並加強底部泥漬／青苔接地漸層
        const worldY = BASE_SINK_Y + ly * hScale
        const groundFade = 1 - smoothstep(-0.02, 0.20, worldY)
        const baseStain = out.copy(cFenceMud).lerp(cFenceMoss, mossMix + (lx > 0 ? 0.08 : -0.06))
        out.copy(cFenceIvory).lerp(baseStain, groundFade * 0.72)
      },
      {
        x: px,
        y: BASE_SINK_Y,
        z: pz,
        ry: a,
        sy: hScale,
        ao: true,
        aoMin: 0.76,
        aoTop: 0.36,
        keepSrc: i < fenceAngles.length - 1,
      },
    )
  }
  // 兩段連續弧形橫檔（避開入口缺口，同調為暖象牙白）
  const segments: number[][] = [[], []]
  for (const a of fenceAngles) segments[a < -0.5 ? 0 : 1].push(a)
  for (const seg of segments) {
    if (seg.length < 2) continue
    for (const ryH of [0.18, 0.38]) {
      const curvePts = seg.map((a) => new Vector3(fcx + Math.sin(a) * (frx - 0.055), ryH, fcz + Math.cos(a) * (frz - 0.055)))
      const curve = new CatmullRomCurve3(curvePts)
      b.add('plank', new TubeGeometry(curve, seg.length * 3, 0.024, 6, false), C_FENCE_RAIL)
    }
  }
}

/** 建立旋轉風車四葉 rotor（位於局部原點，繞 +Z 旋轉，triplanar 嚴禁啟用）。 */
function buildWindmillRotor(b: BatchBuilder): void {
  b.setPlace(null)
  // 中心旋轉圓木帽蓋與軸盤
  b.add('rotorWood', new CylinderGeometry(0.19, 0.23, 0.20, 18), C_TIMBER_DARK, { rx: PI * 0.5 })
  b.add('rotorWood', new SphereGeometry(0.18, 16, 12), C_TIMBER_MID, { z: 0.09, sz: 0.55 })

  const bladeLen = 2.26
  const sparW = 0.092
  const rungRs = [0.58, 1.12, 1.66, 2.18]
  const rungLens = [0.38, 0.43, 0.48, 0.52]

  for (let i = 0; i < 4; i++) {
    const armAngle = i * (PI * 0.5) + PI * 0.25
    // 每片葉片繞自身徑向軸微轉 0.16 rad 形成自然迎風螺距
    b.pushTransform(0, 0, 0.02, 0, 0, armAngle)
    b.pushTransform(0, 0, 0, 0, 0.16, 0)

    // 主木臂桁（實尺寸 RoundedBoxGeometry）
    b.add('rotorWood', new RoundedBoxGeometry(sparW, bladeLen, sparW, 2, 0.022), C_TIMBER_DARK, {
      y: bladeLen * 0.5 + 0.08,
    })

    // 4 根單側偏移深木橫檔（還原原圖單側帆布梯架）
    for (let r = 0; r < rungRs.length; r++) {
      const rl = rungLens[r]
      b.add('rotorWood', new RoundedBoxGeometry(rl + 0.08, 0.052, 0.054, 1, 0.012), C_TIMBER_MID, {
        x: rl * 0.5 + 0.01,
        y: rungRs[r],
      })
    }

    // 外緣細拉木條
    b.add('rotorWood', new RoundedBoxGeometry(0.032, 1.66, 0.032, 1, 0.008), C_TIMBER_DARK, {
      x: 0.46,
      y: 1.38,
      rz: -0.086,
    })

    // 3 格微弧奶油帆布格紋片（與橫檔明確錯開 >= 12 mm）
    for (let s = 0; s < 3; s++) {
      const y0 = rungRs[s] + 0.03
      const y1 = rungRs[s + 1] - 0.03
      const w0 = rungLens[s] - 0.04
      const w1 = rungLens[s + 1] - 0.04
      const sail = buildSailPanel(0.055, w0, w1, y0, y1, 0.034)
      b.add('rotorSail', sail, (lx, ly, _lz, _nx, _ny, _nz, out) => {
        const stripe = ((Math.floor(lx * 14) + Math.floor(ly * 14)) & 1) === 0
        out.setHex(stripe ? C_SAIL_CREAM : C_SAIL_STRIPE)
      }, { z: 0.016 })
    }

    b.popTransform()
    b.popTransform()
  }
}

function buildSailPanel(xStart: number, w0: number, w1: number, y0: number, y1: number, bulge: number): BufferGeometry {
  const segX = 4
  const segY = 3
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY
    const y = MathUtils.lerp(y0, y1, v)
    const w = MathUtils.lerp(w0, w1, v)
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX
      const x = xStart + u * w
      const z = Math.sin(u * PI) * Math.sin(v * PI) * bulge
      positions.push(x, y, z)
      uvs.push(u, v)
    }
  }
  const row = segX + 1
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * row + ix
      const b = a + 1
      const c = a + row
      const d = c + 1
      indices.push(a, b, d, a, d, c)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// ── 2. halfTimber 半木尖頂橘菇屋（footprintR <= 2.8 m） ──
function buildHalfTimberHouse(b: BatchBuilder): void {
  const rng = createRng(202)
  const tx = -0.38
  const tz = 0.04
  const bw = 1.62
  const bd = 1.52
  const baseH = 0.50
  const wallH = 2.28

  b.pushTransform(tx, 0, tz)

  // 底部 stone-crazy-wall 四面厚 0.18m 圍框基座，門檻低於地板 12mm，外側由世界地形的石階平台承接。
  const baseOuterW = bw + 0.18 // 1.80
  const baseOuterD = bd + 0.18 // 1.70
  const baseT = 0.18
  const baseFullH = baseH - BASE_SINK_Y
  const baseFullCy = (baseH + BASE_SINK_Y) * 0.5
  const sillTop = 0.248
  const holeBottom = sillTop - 0.012
  const sillH = sillTop - BASE_SINK_Y
  const sillCy = (sillTop + BASE_SINK_Y) * 0.5
  // 背面 (-Z) 與左側 (-X) 完整圍框
  b.add('crazyStone', new RoundedBoxGeometry(baseOuterW, baseFullH, baseT, 2, 0.03), C_STONE_CRAZY, {
    y: baseFullCy,
    z: -(baseOuterD * 0.5 - baseT * 0.5),
    ao: true,
    aoMin: 0.62,
    aoTop: 0.62,
  })
  b.add('crazyStone', new RoundedBoxGeometry(baseT, baseFullH, baseOuterD, 2, 0.03), C_STONE_CRAZY, {
    x: -(baseOuterW * 0.5 - baseT * 0.5),
    y: baseFullCy,
    ao: true,
    aoMin: 0.62,
    aoTop: 0.62,
  })
  // 正面 (+Z) 左右分段基座 + 中央門檻 (x∈[-0.36,+0.36])
  const frontSideW = baseOuterW * 0.5 - 0.36 // 0.54
  for (const s of [-1, 1]) {
    b.add('crazyStone', new RoundedBoxGeometry(frontSideW, baseFullH, baseT, 2, 0.03), C_STONE_CRAZY, {
      x: s * (0.36 + frontSideW * 0.5),
      y: baseFullCy,
      z: baseOuterD * 0.5 - baseT * 0.5,
      ao: true,
      aoMin: 0.62,
      aoTop: 0.62,
    })
  }
  b.add('crazyStone', new RoundedBoxGeometry(0.76, sillH, baseT + 0.08, 2, 0.02), C_STONE_CARVED, {
    y: sillCy,
    z: baseOuterD * 0.5 - baseT * 0.5 + 0.02,
    ao: true,
    aoMin: 0.64,
    aoTop: 0.32,
  })
  // 右側 (+X) 前後分段基座 + 連通側棚門檻 (z∈[-0.36,+0.36])
  const rightSideD = baseOuterD * 0.5 - 0.36 // 0.49
  for (const s of [-1, 1]) {
    b.add('crazyStone', new RoundedBoxGeometry(baseT, baseFullH, rightSideD, 2, 0.03), C_STONE_CRAZY, {
      x: baseOuterW * 0.5 - baseT * 0.5,
      y: baseFullCy,
      z: s * (0.36 + rightSideD * 0.5),
      ao: true,
      aoMin: 0.62,
      aoTop: 0.62,
    })
  }
  b.add('crazyStone', new RoundedBoxGeometry(baseT + 0.06, sillH, 0.74, 1, 0.015), C_STONE_CARVED, {
    x: baseOuterW * 0.5 - baseT * 0.5,
    y: sillCy,
  })

  // 奶油灰泥主牆拆四面厚 0.12m 外牆（正面與右側均以 ExtrudeGeometry Shape+holes 挖出真圓拱洞）
  const wallT = 0.12
  const wallTopY = baseH + wallH - 0.04 // 2.74
  const wallBotY = 0.26
  const solidWallH = wallTopY - wallBotY
  const solidWallCy = (wallTopY + wallBotY) * 0.5
  // 背面 (-Z) 與左側 (-X) 實心外牆
  b.add('plaster', new RoundedBoxGeometry(bw, solidWallH, wallT, 2, 0.018), C_PLASTER, {
    y: solidWallCy,
    z: -(bd * 0.5 - wallT * 0.5),
  })
  b.add('plaster', new RoundedBoxGeometry(wallT, solidWallH, bd, 2, 0.018), C_PLASTER, {
    x: -(bw * 0.5 - wallT * 0.5),
    y: solidWallCy,
  })
  // 洞底埋入石檻，兩道拱的起拱高度維持不變。
  b.add('plaster', makeWallWithArchHole(bw, wallBotY, wallTopY, 0, 0.35, 1.02 - holeBottom, holeBottom, wallT, 32), C_PLASTER, {
    z: bd * 0.5 - wallT * 0.5,
  })
  // 右側 (+X) 外牆連通口
  b.add('plaster', makeWallWithArchHole(bd, wallBotY, wallTopY, 0, 0.36, 1.12 - holeBottom, holeBottom, wallT, 32), C_PLASTER, {
    x: bw * 0.5 - wallT * 0.5,
    ry: PI * 0.5,
  })

  // 局部微露石磚（上移至側棚屋脊上方 y >= 2.12，避免與側棚馬鞍屋頂交疊）
  for (let i = 0; i < 4; i++) {
    b.add('brick', new RoundedBoxGeometry(0.24, 0.14, 0.04, 1, 0.008), C_BRICK_BASE, {
      x: bw * 0.5 + 0.004,
      y: 2.48 - i * 0.11,
      z: (i % 2 === 0 ? 0.12 : -0.02),
      ry: PI * 0.5,
    })
  }
  b.add('brick', new RoundedBoxGeometry(0.22, 1.05, 0.05, 2, 0.01), C_BRICK_BASE, {
    x: -bw * 0.5 + 0.16,
    y: 0.96,
    z: bd * 0.5 + 0.008,
  })

  // 四角粗深胡桃木柱
  const colH = wallH + 0.14
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.add('timber', new RoundedBoxGeometry(0.17, colH, 0.17, 3, 0.032), C_TIMBER_DARK, {
        x: sx * (bw * 0.5 - 0.02),
        y: baseH + colH * 0.5 - 0.08,
        z: sz * (bd * 0.5 - 0.02),
      })
    }
  }

  // 底/中/頂 3 圈水平橫樑（by = 0.54, 1.66, 2.68）改為沿外牆周緣排列之框條，by = 0.54 於正門與右牆連通拱精準斷開
  const beamT = 0.10
  const beamH = 0.14
  const beamOuterW = bw + 0.12 // 1.74
  const beamOuterD = bd + 0.12 // 1.64
  const beamZ = beamOuterD * 0.5 - beamT * 0.5 // 0.77
  const beamX = beamOuterW * 0.5 - beamT * 0.5 // 0.82
  for (const by of [baseH + 0.04, 1.66, baseH + wallH - 0.10]) {
    // 背面 (-Z) 與左側 (-X) 框條
    b.add('timber', new RoundedBoxGeometry(beamOuterW, beamH, beamT, 2, 0.018), C_TIMBER_DARK, { y: by, z: -beamZ })
    b.add('timber', new RoundedBoxGeometry(beamT, beamH, beamOuterD, 2, 0.018), C_TIMBER_DARK, { x: -beamX, y: by })
    if (by < 1.0) {
      // by = 0.54：正面 (+Z) 於正門洞 x∈[-0.415,+0.415] 精準斷開
      const fSegW = beamOuterW * 0.5 - 0.415
      for (const s of [-1, 1]) {
        b.add('timber', new RoundedBoxGeometry(fSegW, beamH, beamT, 2, 0.018), C_TIMBER_DARK, {
          x: s * (0.415 + fSegW * 0.5),
          y: by,
          z: beamZ,
        })
      }
      // by = 0.54：右側 (+X) 於連通側棚拱洞 z∈[-0.38,+0.38] 精準斷開
      const rSegD = beamOuterD * 0.5 - 0.38
      for (const s of [-1, 1]) {
        b.add('timber', new RoundedBoxGeometry(beamT, beamH, rSegD, 2, 0.018), C_TIMBER_DARK, {
          x: beamX,
          y: by,
          z: s * (0.38 + rSegD * 0.5),
        })
      }
    } else {
      b.add('timber', new RoundedBoxGeometry(beamOuterW, beamH, beamT, 2, 0.018), C_TIMBER_DARK, { y: by, z: beamZ })
      b.add('timber', new RoundedBoxGeometry(beamT, beamH, beamOuterD, 2, 0.018), C_TIMBER_DARK, { x: beamX, y: by })
    }
  }
  // 頂部微外挑厚木簷帶
  b.add('timber', new RoundedBoxGeometry(bw + 0.34, 0.22, bd + 0.34, 3, 0.038), C_TIMBER_MID, {
    y: baseH + wallH + 0.04,
  })

  // 左側與背面維持全高 X 型斜木骨（使用 rz + ry: PI/2 在 YXZ 順序下 100% 平貼牆面）；右側改為緊貼側棚屋脊上方（y >= 2.00 m）的半高分層 X 型斜木骨，徹底杜絕刺穿馬鞍屋頂！
  const braceLen = 1.32
  const braceGeo = new RoundedBoxGeometry(0.11, braceLen, 0.042, 1, 0.008)
  const leftFaceX = -(bw * 0.5 + 0.014)
  b.add('timber', braceGeo, C_TIMBER_DARK, { x: leftFaceX, y: 2.17, rz: 0.72, ry: PI * 0.5, keepSrc: true })
  b.add('timber', braceGeo, C_TIMBER_DARK, { x: leftFaceX - 0.014, y: 2.17, rz: -0.72, ry: PI * 0.5, keepSrc: true })
  // 背面交叉斜木骨
  b.add('timber', braceGeo, C_TIMBER_DARK, { y: 2.17, z: -(bd * 0.5 + 0.014), rz: 0.72, keepSrc: true })
  b.add('timber', braceGeo, C_TIMBER_DARK, { y: 2.17, z: -(bd * 0.5 + 0.028), rz: -0.72 })

  // 右側屋脊上方分層橫樑（y = 1.98）與上層 X 型斜木骨（平貼右牆面 x ≈ 0.444，y ∈ [2.01, 2.66]，高於側棚最高點 1.936 m 逾 7 cm）
  const rightFaceX = bw * 0.5 + 0.014
  b.add('timber', new RoundedBoxGeometry(0.06, 0.085, bd + 0.06, 2, 0.016), C_TIMBER_DARK, {
    x: bw * 0.5 + 0.01,
    y: 1.98,
  })
  const rightBraceGeo = new RoundedBoxGeometry(0.095, 0.80, 0.040, 1, 0.008)
  b.add('timber', rightBraceGeo, C_TIMBER_DARK, { x: rightFaceX, y: 2.34, rz: 0.76, ry: PI * 0.5, keepSrc: true })
  b.add('timber', rightBraceGeo, C_TIMBER_DARK, { x: rightFaceX + 0.014, y: 2.34, rz: -0.76, ry: PI * 0.5 })

  // 飽滿雙層微尖橘菇主帽（48 邊，還原圖 5 洋蔥/水滴圓尖！）
  const mainCap: ProfilePt[] = [
    [0.88, 2.78],
    [1.40, 2.80],
    [1.60, 2.94],
    [1.64, 3.16],
    [1.54, 3.44],
    [1.26, 3.74],
    [0.86, 4.02],
    [0.48, 4.30],
    [0.20, 4.56],
    [0, 4.74],
  ]
  b.add(
    'roofShingle',
    makeLathe(mainCap, 48),
    makeCapColorFn(C_ORANGE_CAP_LOW, C_ORANGE_CAP, C_ORANGE_CAP_TOP, C_ORANGE_RIM, C_GILL_DARK, 2.78, 3.04, 4.74, 0, 0, 1.64),
  )
  // 帽緣暖金柔光細環（還原圖 5 發光細邊！）
  b.add('glowLamp', new TorusGeometry(1.46, 0.026, 10, 48), C_GLOW_RIM, { y: 2.84, rx: PI * 0.5 })

  // 正面雙層倒角木門靜態框套（y = 0.26 齊室內地板；動態單門置於獨立 Pivot）
  b.pushTransform(0, 0.26, bd * 0.5 + 0.01)
  addArchedWoodDoor(b, 0.34, 0.76, doorSleeveDepth.halfTimber)
  b.popTransform()

  // 正面超飽滿小橘菇門簷（底下嵌 1 顆暖金半圓發光燈泡！）
  b.pushTransform(0, 1.44, bd * 0.5 + 0.04)
  const miniCap: ProfilePt[] = [
    [0.08, 0.0],
    [0.64, 0.01],
    [0.74, 0.09],
    [0.72, 0.22],
    [0.54, 0.36],
    [0.26, 0.44],
    [0, 0.47],
  ]
  b.add('roofShingle', makeLathe(miniCap, 32, -PI * 0.5, PI), makeCapColorFn(C_ORANGE_CAP_LOW, C_ORANGE_CAP, C_ORANGE_CAP_TOP, C_ORANGE_RIM, C_GILL_DARK, 0, 0.12, 0.47, 0, 0, 0.74), {
    sx: 1.02,
    sz: 0.96,
  })
  // 小門簷暖金柔光細環
  b.add('glowLamp', new TorusGeometry(0.68, 0.020, 8, 28, PI), C_GLOW_RIM, { y: 0.025, rx: PI * 0.5 })
  // 2 根深木斜撐
  for (const s of [-1, 1]) {
    b.add('timber', new RoundedBoxGeometry(0.09, 0.36, 0.09, 2, 0.018), C_TIMBER_DARK, {
      x: s * 0.48,
      y: -0.14,
      z: 0.18,
      rx: 0.56,
    })
  }
  // 底下嵌 1 顆暖金半圓發光燈泡
  b.add('timber', new CylinderGeometry(0.14, 0.16, 0.028, 16), C_TIMBER_DARK, { y: -0.008, z: 0.34 })
  b.add('glowLamp', new SphereGeometry(0.135, 16, 12), C_GLOW_LAMP, { y: -0.045, z: 0.34, sy: 0.48 })
  b.popTransform()

  // 二樓正面暖金發光圓拱窗
  b.pushTransform(0, 1.98, bd * 0.5 + 0.02)
  addArchedGlowWindow(b, 0.20, 0.24, 0.068, 0.14, false, 'timber', rng)
  b.popTransform()

  // 主塔角柱垂掛青苔藤與小藍紫花
  addMossCluster(b, bw * 0.5 + 0.02, 1.72, bd * 0.5 + 0.02, 0.24, 16, rng, 3)
  addHangingVine(b, [
    new Vector3(bw * 0.48, 2.45, bd * 0.48),
    new Vector3(bw * 0.54, 1.95, bd * 0.54),
    new Vector3(bw * 0.52, 1.38, bd * 0.56),
    new Vector3(bw * 0.54, 0.86, bd * 0.52),
  ], 10, rng)
  addHangingVine(b, [
    new Vector3(-bw * 0.46, 1.48, bd * 0.52),
    new Vector3(-bw * 0.52, 1.08, bd * 0.56),
    new Vector3(-bw * 0.50, 0.62, bd * 0.54),
  ], 7, rng)

  b.popTransform() // 結束主方塔

  // ── 右側可愛斜弧橘菇側棚 ──
  const shedX = 1.12
  const shedZ = 0.04
  const shedW = 1.42
  const shedD = 1.08
  const shedH = 1.06
  b.pushTransform(shedX, 0, shedZ)

  // 右側棚改為北(-Z)／東(+X)／南(+Z)三面圍牆打通室內，徹底去除西牆與水平實心夾層板
  const sbT = 0.14
  const sbH = 0.38 - BASE_SINK_Y
  const sbCy = (0.38 + BASE_SINK_Y) * 0.5
  const sbOuterW = shedW + 0.10
  const sbOuterD = shedD + 0.10
  // 北／南石基圍牆
  for (const sz of [-1, 1]) {
    b.add('crazyStone', new RoundedBoxGeometry(sbOuterW, sbH, sbT, 2, 0.024), C_STONE_CRAZY, {
      y: sbCy,
      z: sz * (sbOuterD * 0.5 - sbT * 0.5),
      ao: true,
      aoMin: 0.62,
    })
  }
  // 東石基圍牆
  b.add('crazyStone', new RoundedBoxGeometry(sbT, sbH, sbOuterD, 2, 0.024), C_STONE_CRAZY, {
    x: sbOuterW * 0.5 - sbT * 0.5,
    y: sbCy,
    ao: true,
    aoMin: 0.62,
  })
  // 側棚北／東／南三面厚 0.10m 灰泥外牆（底接 y = 0.26、北牆微抬密合馬鞍屋頂後坡避免漏光）
  const spT = 0.10
  const spSouthH = shedH - 0.26
  const spNorthH = shedH + 0.16 - 0.26
  b.add('plaster', new RoundedBoxGeometry(shedW, spSouthH, spT, 2, 0.016), C_PLASTER, {
    y: 0.26 + spSouthH * 0.5,
    z: shedD * 0.5 - spT * 0.5,
  })
  b.add('plaster', new RoundedBoxGeometry(shedW, spNorthH, spT, 2, 0.016), C_PLASTER, {
    y: 0.26 + spNorthH * 0.5,
    z: -(shedD * 0.5 - spT * 0.5),
  })
  b.add('plaster', new RoundedBoxGeometry(spT, spSouthH, shedD, 2, 0.016), C_PLASTER, {
    x: shedW * 0.5 - spT * 0.5,
    y: 0.26 + spSouthH * 0.5,
  })
  // 側棚深木柱與北／東／南三面外緣上樑（不封閉中央屋頂淨空）
  for (const sx of [shedW * 0.5 - 0.04]) {
    for (const sz of [-shedD * 0.48, shedD * 0.48]) {
      b.add('timber', new RoundedBoxGeometry(0.13, shedH - BASE_SINK_Y, 0.13, 2, 0.025), C_TIMBER_DARK, {
        x: sx,
        y: (shedH + BASE_SINK_Y) * 0.5,
        z: sz,
        ao: true,
        aoMin: 0.66,
      })
    }
  }
  const sBeamW = shedW + 0.12
  const sBeamD = shedD + 0.12
  const sBeamT = 0.11
  for (const sz of [-1, 1]) {
    b.add('timber', new RoundedBoxGeometry(sBeamW, 0.14, sBeamT, 2, 0.018), C_TIMBER_DARK, {
      y: shedH,
      z: sz * (sBeamD * 0.5 - sBeamT * 0.5),
    })
  }
  b.add('timber', new RoundedBoxGeometry(sBeamT, 0.14, sBeamD, 2, 0.018), C_TIMBER_DARK, {
    x: sBeamW * 0.5 - sBeamT * 0.5,
    y: shedH,
  })

  // 斜弧馬鞍魚鱗木瓦側棚屋頂（左端略收剛好切入主塔右牆內 5 cm，絕不貫穿主塔斜木骨）
  const shedRoof = extrudeCentered(makeSideShedRoofShape(), shedW + 0.12, 0.042, 0.042, 3)
  b.add('roofShingle', shedRoof, C_ORANGE_CAP, { x: 0.06, y: shedH - 0.04, ry: -PI * 0.5 })
  // 側棚山牆木封板
  const gable = new Shape()
  gable.moveTo(-0.52, 0)
  gable.lineTo(0.62, 0)
  gable.quadraticCurveTo(0.20, 0.68, -0.18, 0.72)
  gable.quadraticCurveTo(-0.46, 0.62, -0.52, 0)
  b.add('timber', extrudeCentered(gable, 0.08, 0.012, 0.012, 2), C_TIMBER_INNER, {
    x: shedW * 0.5 - 0.02,
    y: shedH - 0.02,
    ry: -PI * 0.5,
  })

  // 側棚頂 3 朵迷你橘白/黃白小蘑菇（還原圖 5，精準立於屋脊表面 y ≈ shedH + 0.90！）
  addMiniMushroom(b, -0.22, shedH + 0.87, -0.14, 1.05, C_ORANGE_CAP_RED, 0.10, 0.20)
  addMiniMushroom(b, 0.04, shedH + 0.89, -0.18, 1.25, C_YELLOW_CAP, 0.06, -0.12)
  addMiniMushroom(b, 0.28, shedH + 0.86, -0.12, 0.88, C_ORANGE_CAP_TOP, 0.14, -0.24)

  // 側棚頂翠綠青苔葉團與垂藤
  addMossCluster(b, 0.02, shedH + 0.88, -0.12, 0.36, 20, rng, 3)
  addHangingVine(b, [
    new Vector3(-0.24, shedH + 0.86, 0.02),
    new Vector3(-0.28, shedH + 0.62, 0.30),
    new Vector3(-0.30, shedH + 0.36, 0.56),
  ], 7, rng)
  addHangingVine(b, [
    new Vector3(0.08, shedH + 0.88, 0.04),
    new Vector3(0.12, shedH + 0.60, 0.34),
    new Vector3(0.14, shedH + 0.32, 0.62),
  ], 7, rng)

  // 側棚前方可愛迷你矮木欄杆
  for (const fx of [-0.46, 0.04, 0.52]) {
    b.add('timber', new CylinderGeometry(0.044, 0.048, 0.62 - BASE_SINK_Y, 8), C_PLANK_HONEY, {
      x: fx,
      y: (0.62 + BASE_SINK_Y) * 0.5,
      z: shedD * 0.5 + 0.26,
      ao: true,
      aoMin: 0.68,
    })
  }
  for (const ryH of [0.22, 0.44]) {
    b.add('timber', new CylinderGeometry(0.030, 0.030, 1.18, 8), C_PLANK_DOOR, {
      x: 0.03,
      y: ryH,
      z: shedD * 0.5 + 0.26,
      rz: PI * 0.5,
    })
  }

  // 基座邊緣青苔點綴
  addMossCluster(b, 0.58, 0.14, shedD * 0.5 + 0.08, 0.24, 14, rng, 2)

  b.popTransform()
}

// ── 3. orange 雙喇叭橘菇屋（footprintR <= 2.8 m） ──
function buildOrangeHouse(b: BatchBuilder): void {
  const rng = createRng(303)

  // stone-crazy-wall 圓角基座（開真圓拱門洞）
  const base: ProfilePt[] = [
    [1.68, BASE_SINK_Y],
    [1.68, 0.24],
    [1.62, 0.42],
    [1.54, 0.46],
  ]
  b.add('crazyStone', makeLatheWithArchCutout(base, 40, [CUTOUT_ORANGE]), C_STONE_CRAZY, {
    ao: true,
    aoMin: 0.62,
    aoTop: 0.58,
  })

  // 40 邊微鼓奶油灰泥胖肚身（開真圓拱門洞 + 門洞厚壁 Jamb 貼合內牆）
  const body: ProfilePt[] = [
    [1.58, 0.38],
    [1.64, 0.84],
    [1.58, 1.34],
    [1.42, 1.82],
    [1.30, 2.04],
  ]
  b.add('plaster', makeLatheWithArchCutout(body, 40, [CUTOUT_ORANGE]), C_PLASTER_WARM, {
    ao: true,
    aoMin: 0.78,
    aoTop: 0.75,
  })
  const orangeJambOuter: ProfilePt[] = [
    [1.68, 0.11],
    [1.68, 0.24],
    [1.64, 0.42],
    [1.64, 0.84],
    [1.58, 1.34],
  ]
  b.add('plaster', makeLatheArchJamb(orangeJambOuter, ORANGE_INNER_PROFILE, CUTOUT_ORANGE, 48, 0.018, -0.014), C_PLASTER_WARM)

  // 頸部深木厚圓環 + 暖光細縫
  const neck: ProfilePt[] = [
    [1.26, 1.94],
    [1.48, 1.98],
    [1.54, 2.10],
    [1.48, 2.22],
    [1.30, 2.26],
  ]
  b.add('timber', makeLathe(neck, 40), C_TIMBER_DARK)
  b.add('glowLamp', new TorusGeometry(1.42, 0.020, 8, 40), C_GLOW_RIM, { y: 1.94, rx: PI * 0.5 })

  // 超飽滿巨型奶油橘紅蘑菇帽（48 邊）
  const capProfile: ProfilePt[] = [
    [1.18, 2.18],
    [1.92, 2.12],
    [2.24, 2.26],
    [2.34, 2.50],
    [2.28, 2.82],
    [2.06, 3.16],
    [1.66, 3.50],
    [1.14, 3.80],
    [0.58, 4.00],
    [0, 4.10],
  ]
  b.add(
    'mushroom',
    makeLathe(capProfile, 48),
    makeCapColorFn(C_ORANGE_CAP_LOW, C_ORANGE_CAP_RED, C_ORANGE_CAP_TOP, C_ORANGE_RIM, C_GILL_DARK, 2.12, 2.42, 4.10, 0, 0, 2.34),
  )

  // 16 顆圓潤柔和微凸奶油白圓斑（下層 10 + 上層 6，避開正面老虎窗）
  const spots: [number, number, number][] = []
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.30
    spots.push([0.42 + (i % 2) * 0.08, a, 0.27 + (i % 3) * 0.04])
  }
  for (let i = 0; i < 6; i++) {
    const a = 0.58 + (i / 5) * (TAU - 1.16)
    spots.push([0.66 + (i % 2) * 0.06, a, 0.22 + (i % 2) * 0.04])
  }
  addCapSpots(b, capProfile, spots, C_SPOT_CREAM)

  // 帽頂 2 支標誌性復古橘紅大喇叭（平滑 LatheGeometry）
  b.pushTransform(0, 4.02, -0.02)
  // 深木橫支架與底座
  b.add('timber', new CylinderGeometry(0.24, 0.32, 0.22, 16), C_TIMBER_DARK, { y: 0.06 })
  b.add('timber', new RoundedBoxGeometry(1.42, 0.09, 0.12, 2, 0.02), C_TIMBER_MID, { y: 0.22 })
  for (const s of [-1, 1]) {
    b.add('timber', new RoundedBoxGeometry(0.10, 0.26, 0.10, 2, 0.02), C_TIMBER_DARK, { x: s * 0.34, y: 0.14 })
    b.pushTransform(s * 0.44, 0.46, 0.06, -0.44, s * 0.36, 0)
    // 喇叭外壁（沿 +Y 朝外展開，所以先繞 X 轉 PI/2 朝前再往上翹）
    b.pushTransform(0, 0, 0, PI * 0.5, 0, 0)
    const hornOuter: ProfilePt[] = [
      [0.06, -0.34],
      [0.10, -0.22],
      [0.11, -0.06],
      [0.15, 0.10],
      [0.24, 0.26],
      [0.36, 0.40],
      [0.40, 0.46],
      [0.36, 0.47],
      [0.22, 0.30],
      [0.09, 0.04],
      [0.04, -0.10],
    ]
    b.add('mushroom', makeLathe(hornOuter, 28), (rx, ry, rz, nx, _ny, nz, out) => {
      // 依徑向法線朝內/朝外區分：內壁呈柔和奶油白，外壁呈復古橘紅
      const radialDot = rx * nx + rz * nz
      if (radialDot < -0.002 && ry > -0.10) out.setHex(C_ORANGE_RIM)
      else out.setHex(C_ORANGE_CAP_LOW)
    })
    // 口緣奶油白烤漆細圓箍
    b.add('enamel', new TorusGeometry(0.38, 0.024, 8, 28), C_SPOT_BLUE, { y: 0.465, rx: PI * 0.5 })
    // 中央相位錐
    b.add('mushroom', new CylinderGeometry(0.015, 0.075, 0.18, 12), C_ORANGE_CAP_RED, { y: 0.14 })
    b.popTransform()
    b.popTransform()
  }
  b.popTransform()

  // 正面可愛小尖頂圓拱老虎窗（外移至菇帽表皮外 z = 1.90, rx = 0 並補上深入帽體的 dormer 側牆與屋頂箱體，100% 完整露面！）
  b.pushTransform(0, 3.14, 1.90, 0, 0, 0)
  // 向後切入菇帽的 dormer 奶油灰泥主箱體 + 深木角柱（局部 z = -0.82 .. +0.20，完全無縫咬合帽體）
  b.add('plaster', extrudeCentered(makeArchShape(0.30, 0.14, 18), 1.02, 0.012, 0.012, 2), C_PLASTER_WARM, {
    z: -0.31,
  })
  for (const s of [-1, 1]) {
    b.add('timber', new RoundedBoxGeometry(0.055, 0.24, 0.96, 1, 0.010), C_PLANK_HONEY, {
      x: s * 0.305,
      y: 0.09,
      z: -0.28,
    })
  }
  // 向後延伸深入橘菇帽的小尖頂屋頂（深度 1.12 m，局部 z = -0.82 .. +0.30）
  b.add('mushroom', extrudeCentered(makePeakedAwningShape(0.30, 0.06, 0.18, 0.14), 1.12, 0.028, 0.028, 3), C_ORANGE_CAP_RED, {
    z: -0.26,
  })
  b.add('timber', extrudeCentered(makeArchFrameShape(0.29, 0.12, 0.055, 18), 0.24, 0.012, 0.012, 2), C_PLANK_HONEY, {
    z: 0.22,
  })
  // 彩繪玻璃位於世界 z = 1.90 + 0.26 = 2.16 m（高於該高度菇帽最大半徑 2.073 m 逾 8.7 cm，完全零遮擋）
  b.add(
    'glowWindow',
    normalizePlanarXYUv(extrudeCentered(makeArchShape(0.24, 0.12, 16), 0.016, 0, 0, 1)),
    WHITE,
    { z: 0.26 },
  )
  b.add('timber', new RoundedBoxGeometry(0.032, 0.34, 0.026, 1, 0.006), C_PLANK_HONEY, { y: 0.18, z: 0.288 })
  b.add('timber', new RoundedBoxGeometry(0.46, 0.032, 0.026, 1, 0.006), C_PLANK_HONEY, { y: 0.14, z: 0.288 })
  b.add('timber', new RoundedBoxGeometry(0.68, 0.075, 0.44, 2, 0.018), C_PLANK_HONEY, { y: -0.02, z: 0.18 })
  b.popTransform()

  // 正面飽滿小橘菇波浪拱門簷 + 雙層倒角圓拱門框（整組外移 6cm、門底抬至石踏板頂面 y = 0.11，sleeve 0.31 m 緊貼弧形內牆）
  b.pushTransform(0, 0, 1.69)
  addBellPorch(b, C_ORANGE_CAP_RED, C_ORANGE_RIM, 'crazyStone', C_STONE_CRAZY, 0.58, false)
  b.pushTransform(0, 0.11, 0.02)
  addArchedWoodDoor(b, 0.36, 0.78, doorSleeveDepth.orange)
  b.popTransform()
  b.popTransform()

  // 門右側迷你珊瑚紅小信箱（補上投遞口暗槽、金屬拱形框邊、翻蓋壓條與拉鈕）
  b.pushTransform(1.02, 0, 1.82, 0, -0.32, 0)
  b.add('timber', new RoundedBoxGeometry(0.065, 0.44 - BASE_SINK_Y, 0.065, 2, 0.014), C_TIMBER_DARK, {
    y: (0.44 + BASE_SINK_Y) * 0.5,
    ao: true,
    aoMin: 0.68,
  })
  b.add('enamel', extrudeCentered(makeArchShape(0.11, 0.12, 14), 0.28, 0.018, 0.018, 2), C_MAILBOX_RED, { y: 0.42 })
  // 正面鍛鐵／黃銅金屬拱形外框邊
  b.add('metal', extrudeCentered(makeArchFrameShape(0.106, 0.112, 0.016, 14), 0.014, 0.003, 0.003, 1), C_FORGED_IRON, {
    y: 0.424,
    z: 0.160,
  })
  // 投遞口暗槽與上方金屬翻蓋壓條、小黃銅拉手
  b.add('timber', new RoundedBoxGeometry(0.132, 0.026, 0.016, 1, 0.003), C_MAILBOX_SLOT, {
    y: 0.558,
    z: 0.164,
  })
  b.add('metal', new RoundedBoxGeometry(0.146, 0.014, 0.018, 1, 0.003), C_BRASS, {
    y: 0.578,
    z: 0.168,
  })
  b.add('metal', new SphereGeometry(0.012, 8, 6), C_BRASS, { y: 0.502, z: 0.172 })
  // 側邊小白旗標與金屬轉軸釘
  b.add('enamel', new RoundedBoxGeometry(0.14, 0.09, 0.012, 1, 0.003), C_FENCE_WHITE, { x: 0.126, y: 0.52, ry: PI * 0.5 })
  b.add('metal', new SphereGeometry(0.011, 6, 5), C_BRASS, { x: 0.134, y: 0.49, z: -0.02 })
  b.popTransform()

  // 左右 2 扇帶花槽彩花的暖金發光圓拱窗
  for (const yaw of [-1.26, 1.26]) {
    b.pushTransform(Math.sin(yaw) * 1.63, 0.72, Math.cos(yaw) * 1.63, 0, yaw, 0)
    addArchedGlowWindow(b, 0.28, 0.34, 0.072, 0.16, true, 'timber', rng)
    b.popTransform()
  }
}

// ── 4. yellow 黃菇屋（footprintR <= 2.8 m） ──
function buildYellowHouse(b: BatchBuilder): void {
  const rng = createRng(404)

  // stone-carved 圓角基座（開真圓拱門洞）
  const base: ProfilePt[] = [
    [1.62, BASE_SINK_Y],
    [1.62, 0.22],
    [1.56, 0.38],
    [1.50, 0.42],
  ]
  b.add('carvedStone', makeLatheWithArchCutout(base, 40, [CUTOUT_YELLOW]), C_STONE_CARVED, {
    ao: true,
    aoMin: 0.62,
    aoTop: 0.54,
  })

  // 40 邊 cottage-brick 淺灰暖磚牆（開真圓拱門洞 + 門洞厚壁 Jamb 貼合內牆）
  const wall: ProfilePt[] = [
    [1.54, 0.34],
    [1.51, 1.20],
    [1.44, 2.08],
  ]
  b.add('brick', makeLatheWithArchCutout(wall, 40, [CUTOUT_YELLOW]), C_BRICK_LIGHT, {
    ao: true,
    aoMin: 0.74,
    aoTop: 0.72,
  })
  const yellowJambOuter: ProfilePt[] = [
    [1.62, 0.11],
    [1.62, 0.22],
    [1.56, 0.38],
    [1.51, 1.20],
    [1.49, 1.35],
  ]
  b.add('brick', makeLatheArchJamb(yellowJambOuter, YELLOW_INNER_PROFILE, CUTOUT_YELLOW, 48, 0.018, -0.014), C_BRICK_LIGHT)

  // 頸部淺棕木厚圓環 + 柔和暖白細光縫
  const neck: ProfilePt[] = [
    [1.40, 1.98],
    [1.64, 2.02],
    [1.70, 2.16],
    [1.64, 2.30],
    [1.44, 2.34],
  ]
  b.add('plank', makeLathe(neck, 40), C_PLANK_HONEY)
  b.add('glowLamp', new TorusGeometry(1.56, 0.022, 8, 44), C_GLOW_RIM, { y: 1.97, rx: PI * 0.5 })

  // 超飽滿奶油檸檬黃圓蘑菇大帽（48 邊，帽底柔和暖白反光）
  const capProfile: ProfilePt[] = [
    [1.26, 2.24],
    [1.98, 2.20],
    [2.26, 2.36],
    [2.32, 2.62],
    [2.24, 2.94],
    [1.98, 3.28],
    [1.54, 3.58],
    [0.98, 3.80],
    [0.44, 3.92],
    [0, 3.96],
  ]
  const C_YELLOW_CAP_BRIGHT = 0xf2df74
  b.add(
    'mushroom',
    makeLathe(capProfile, 48),
    makeCapColorFn(C_YELLOW_CAP_L, C_YELLOW_CAP_BRIGHT, C_YELLOW_CAP_H, C_YELLOW_RIM, C_GILL_DARK, 2.20, 2.48, 3.96, 0, 0, 2.32),
  )
  // 帽底柔和暖白反光細環
  b.add('glowLamp', new TorusGeometry(2.08, 0.028, 10, 48), C_GLOW_LAMP, { y: 2.26, rx: PI * 0.5 })

  // 頂部迷你黃菇小煙囪／小塔飾（偏右後方，還原圖 6）
  b.pushTransform(0.76, 3.68, -0.52, 0, 0.45, 0)
  addMiniChimney(b, C_YELLOW_CAP_BRIGHT, C_YELLOW_RIM, true, 1.0)
  b.popTransform()

  // 正面標誌性厚實拱形波浪黃菇門簷 + 暖金吊燈 + 雙層倒角圓拱木門框（sleeve 0.32 m 緊貼弧形內牆）
  b.pushTransform(0, 0, 1.61)
  addBellPorch(b, C_YELLOW_CAP_BRIGHT, C_YELLOW_RIM, 'brick', C_BRICK_LIGHT, 0.62, true)
  b.pushTransform(0, 0.11, 0.02)
  addArchedWoodDoor(b, 0.36, 0.78, doorSleeveDepth.yellow)
  b.popTransform()
  b.popTransform()

  // 左右 2 扇帶石花槽彩花的暖金圓拱窗
  for (const yaw of [-1.32, 1.32]) {
    b.pushTransform(Math.sin(yaw) * 1.54, 0.70, Math.cos(yaw) * 1.54, 0, yaw, 0)
    addArchedGlowWindow(b, 0.28, 0.34, 0.075, 0.16, true, 'carvedStone', rng, -0.04)
    b.popTransform()
  }
}

// ── 5. blue 藍菇小屋（footprintR <= 2.8 m） ──
function buildBlueHouse(b: BatchBuilder): void {
  const rng = createRng(505)

  // cottage-brick 基座（開真圓拱門洞）
  const base: ProfilePt[] = [
    [1.58, BASE_SINK_Y],
    [1.58, 0.28],
    [1.52, 0.48],
    [1.46, 0.52],
  ]
  b.add('brick', makeLatheWithArchCutout(base, 40, [CUTOUT_BLUE]), C_BRICK_BASE, {
    ao: true,
    aoMin: 0.62,
    aoTop: 0.62,
  })

  // 40 邊奶油灰泥胖肚身（開真圓拱門洞 + 門洞厚壁 Jamb 貼合內牆）
  const body: ProfilePt[] = [
    [1.48, 0.44],
    [1.54, 0.88],
    [1.48, 1.34],
    [1.36, 1.78],
    [1.26, 2.00],
  ]
  b.add('plaster', makeLatheWithArchCutout(body, 40, [CUTOUT_BLUE]), C_PLASTER, {
    ao: true,
    aoMin: 0.78,
    aoTop: 0.75,
  })
  const blueJambOuter: ProfilePt[] = [
    [1.58, 0.11],
    [1.58, 0.28],
    [1.54, 0.50],
    [1.54, 0.88],
    [1.48, 1.34],
  ]
  b.add('plaster', makeLatheArchJamb(blueJambOuter, BLUE_INNER_PROFILE, CUTOUT_BLUE, 48, 0.018, -0.014), C_PLASTER)

  // 頸部深木厚圓環 + 暖光細縫
  const neck: ProfilePt[] = [
    [1.22, 1.90],
    [1.44, 1.94],
    [1.48, 2.06],
    [1.42, 2.18],
    [1.26, 2.22],
  ]
  b.add('timber', makeLathe(neck, 40), C_TIMBER_DARK)
  b.add('glowLamp', new TorusGeometry(1.38, 0.018, 8, 40), C_GLOW_RIM, { y: 1.90, rx: PI * 0.5 })

  // 飽滿粉藍寶石色蘑菇大帽（48 邊，0x4d92d6）
  const capProfile: ProfilePt[] = [
    [1.14, 2.14],
    [1.82, 2.08],
    [2.10, 2.22],
    [2.18, 2.46],
    [2.12, 2.76],
    [1.90, 3.10],
    [1.52, 3.42],
    [1.02, 3.68],
    [0.50, 3.84],
    [0, 3.90],
  ]
  b.add(
    'mushroom',
    makeLathe(capProfile, 48),
    makeCapColorFn(C_BLUE_CAP_LOW, C_BLUE_CAP, C_BLUE_CAP_TOP, C_BLUE_RIM, C_GILL_DARK, 2.08, 2.38, 3.90, 0, 0, 2.18),
  )

  // 12 顆奶油白圓斑（下層 8 + 上層 4）
  const spots: [number, number, number][] = []
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.22
    spots.push([0.42 + (i % 2) * 0.08, a, 0.26 + (i % 2) * 0.04])
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.68
    spots.push([0.68, a, 0.22])
  }
  addCapSpots(b, capProfile, spots, C_SPOT_BLUE)

  // 頂部小巧藍菇小煙囪（偏左後側，避開圓斑）
  b.pushTransform(-0.62, 3.62, -0.48, 0, -0.4, 0)
  addMiniChimney(b, C_BLUE_CAP, C_BLUE_RIM, false, 0.82)
  b.popTransform()

  // 正面小藍菇波浪拱門簷 + 暖燈 + 雙層倒角圓拱木門框（sleeve 0.31 m 緊貼弧形內牆）
  b.pushTransform(0, 0, 1.59)
  addBellPorch(b, C_BLUE_CAP, C_BLUE_RIM, 'plaster', C_PLASTER, 0.56, false)
  b.pushTransform(0, 0.11, 0.02)
  addArchedWoodDoor(b, 0.34, 0.76, doorSleeveDepth.blue)
  b.popTransform()
  b.popTransform()

  // 左右 2 扇帶花槽彩花的暖金圓拱窗
  for (const yaw of [-1.28, 1.28]) {
    b.pushTransform(Math.sin(yaw) * 1.54, 0.70, Math.cos(yaw) * 1.54, 0, yaw, 0)
    addArchedGlowWindow(b, 0.26, 0.32, 0.070, 0.15, true, 'timber', rng)
    b.popTransform()
  }
}

// ── 5B. 5 棟近距立體室內建置器（預設 visible = false，近距 <= 9.5m 顯示，遠距 0 DC） ──
type InteriorBucket =
  | 'brick'
  | 'crazyStone'
  | 'carvedStone'
  | 'timber'
  | 'plank'
  | 'plaster'
  | 'fabric'
  | 'terracotta'
  | 'enamel'
  | 'metal'
  | 'soil'
  | 'glowWindow'
  | 'glowLamp'
  | 'flowerCards'
  | 'leafCards'
  | 'cakeTop'
  | 'cakeSide'
  | 'fireplaceFlame'
  | 'potionGlow'
  | 'library'
  | 'parchmentMap'
  | 'globe'
  | 'knitBlue'
  | 'barrel'
  | 'shield'

type InteriorMatMap = Record<InteriorBucket, Material>

function finalizeInteriorGroup(
  col: LocalBatchCollector<InteriorBucket>,
  mats: InteriorMatMap,
  targetGroup: Group,
  prefix: string,
  ownedGeos: BufferGeometry[],
): void {
  for (const key of col.keys()) {
    const geo = col.mergeBucket(key)
    if (!geo) continue
    ownedGeos.push(geo)
    const mesh = new Mesh(geo, mats[key])
    mesh.name = `${prefix} ${key}`
    mesh.castShadow = false
    mesh.receiveShadow = false
    mesh.userData.noShadow = true
    if (key === 'glowWindow' || key === 'glowLamp' || key === 'fireplaceFlame' || key === 'potionGlow') {
      mesh.userData.noAo = true
    }
    if (key === 'fireplaceFlame') mesh.renderOrder = 2
    targetGroup.add(mesh)
  }
  col.disposeRemaining()
}

/** 室內專用：於內牆對應外窗處補貼發光彩繪暖窗與室內木框（局部 +Z 朝向室內中心）。 */
function addInteriorWallWindow(
  col: LocalBatchCollector<InteriorBucket>,
  hw: number,
  rectH: number,
): void {
  const glass = normalizePlanarXYUv(extrudeCentered(makeArchShape(hw * 0.94, rectH, 14), 0.014, 0, 0, 1))
  col.add('glowWindow', glass, WHITE, { z: 0.012 })
  const frame = extrudeCentered(makeArchFrameShape(hw + 0.048, rectH, 0.052, 14), 0.048, 0.008, 0.008, 1)
  col.add('timber', frame, C_TIMBER_DARK, { z: 0.022 })
  col.add('timber', new RoundedBoxGeometry(0.026, rectH + hw * 0.88, 0.022, 1, 0.005), C_TIMBER_MID, {
    y: (rectH + hw * 0.88) * 0.5,
    z: 0.032,
  })
  col.add('timber', new RoundedBoxGeometry(hw * 1.84, 0.026, 0.022, 1, 0.005), C_TIMBER_MID, {
    y: rectH * 0.66,
    z: 0.032,
  })
  col.add('timber', new RoundedBoxGeometry((hw + 0.055) * 2.15, 0.048, 0.088, 1, 0.010), C_TIMBER_DARK, {
    y: -0.02,
    z: 0.036,
  })
}

/** 室內專用：鍛鐵暖壁燈（局部 +Z 朝室內方向）。 */
function addInteriorWallSconce(col: LocalBatchCollector<InteriorBucket>): void {
  col.add('metal', new RoundedBoxGeometry(0.065, 0.14, 0.020, 1, 0.005), C_FORGED_IRON, { z: 0.010 })
  col.add('metal', new CylinderGeometry(0.010, 0.012, 0.14, 8), C_FORGED_IRON, { y: 0.01, z: 0.075, rx: PI * 0.5 })
  col.add('metal', new CylinderGeometry(0.048, 0.032, 0.026, 10), C_BRASS, { y: 0.025, z: 0.135 })
  col.add('metal', new CylinderGeometry(0.026, 0.058, 0.032, 10), C_FORGED_IRON, { y: 0.145, z: 0.135 })
  col.add('glowLamp', new CylinderGeometry(0.042, 0.036, 0.105, 10), C_GLOW_LAMP, { y: 0.082, z: 0.135 })
}

/** 室內專用：鼓脹綁口麵粉麻袋。 */
function addFlourSack(col: LocalBatchCollector<InteriorBucket>, x: number, y: number, z: number, scale = 1, yaw = 0): void {
  col.pushTransform(x, y, z, 0, yaw, 0, scale, scale, scale)
  const sackProfile: ProfilePt[] = [
    [0.01, 0.0],
    [0.145, 0.01],
    [0.175, 0.11],
    [0.165, 0.24],
    [0.115, 0.34],
    [0.055, 0.40],
    [0.088, 0.47],
    [0.055, 0.49],
    [0.008, 0.46],
  ]
  col.add('fabric', makeLathe(sackProfile, 16), 0xe6d6b8, { sx: 1.0, sz: 0.86 })
  col.add('timber', new TorusGeometry(0.058, 0.012, 6, 14), C_TIMBER_MID, { y: 0.40, rx: PI * 0.5 })
  col.popTransform()
}

/** 室內專用：帶圖鑑書脊貼圖之木製書架（寬 w, 高 h, 深 d，局部 +Z 朝前）。 */
function addInteriorBookshelf(
  col: LocalBatchCollector<InteriorBucket>,
  w: number,
  h: number,
  d: number,
  shelves = 3,
): void {
  const sideT = 0.042
  for (const s of [-1, 1]) {
    col.add('timber', new RoundedBoxGeometry(sideT, h, d, 1, 0.008), C_TIMBER_DARK, {
      x: s * (w * 0.5 - sideT * 0.5),
      y: h * 0.5,
    })
  }
  col.add('timber', new RoundedBoxGeometry(w + 0.05, 0.052, d + 0.04, 1, 0.010), C_TIMBER_DARK, { y: h })
  col.add('timber', new RoundedBoxGeometry(w, h, 0.024, 1, 0.005), C_TIMBER_INNER, { y: h * 0.5, z: -d * 0.5 + 0.012 })
  for (let i = 0; i <= shelves; i++) {
    const sy = 0.06 + (i / shelves) * (h - 0.14)
    col.add('plank', new RoundedBoxGeometry(w - sideT, 0.032, d - 0.02, 1, 0.006), C_TIMBER_MID, { y: sy })
  }
  // 書架層格貼上 loft-library.webp 手繪書脊貼圖面
  const bayW = w - sideT * 2.1
  for (let i = 0; i < shelves; i++) {
    const y0 = 0.078 + (i / shelves) * (h - 0.14)
    const y1 = 0.042 + ((i + 1) / shelves) * (h - 0.14)
    const bayH = Math.max(0.12, y1 - y0)
    col.add('library', new PlaneGeometry(bayW, bayH), WHITE, {
      y: (y0 + y1) * 0.5,
      z: d * 0.34,
    })
  }
}

/** 室內專用：室內葉片與小花交叉卡（直接收進 interiorGroup）。 */
function addInteriorFlowerCluster(
  col: LocalBatchCollector<InteriorBucket>,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  tintHex: number,
  yaw: number,
  rx = 0,
  rz = 0,
): void {
  col.pushTransform(x, y, z, rx, yaw, rz)
  const card = new PlaneGeometry(w, h)
  card.translate(0, h * 0.44, 0)
  col.add('flowerCards', card, tintHex, { ry: 0, keepSrc: true })
  col.add('flowerCards', card, tintHex, { ry: PI * 0.5, rx: 0.06 })
  col.popTransform()
}

function addInteriorLeafCluster(
  col: LocalBatchCollector<InteriorBucket>,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  tintHex: number,
  yaw: number,
  rx = 0,
  rz = 0,
): void {
  col.pushTransform(x, y, z, rx, yaw, rz)
  const card = new PlaneGeometry(w, h)
  card.translate(0, h * 0.42, 0)
  col.add('leafCards', card, tintHex, { ry: 0, rx: 0.08, keepSrc: true })
  col.add('leafCards', card, tintHex, { ry: PI * 0.5, rz: -0.06 })
  col.popTransform()
}

interface WindmillInteriorResult {
  group: Group
  millShaftPivot: Group
  millPinionPivot: Group
}

/** 室內 1：windmill（風車磨坊 — 副塔石壁玄關＋連通深木拱門＋主塔動態旋轉石磨與咬合冠狀齒輪）。 */
function buildWindmillInterior(
  mats: InteriorMatMap,
  dynamicMats: { wood: Material; stone: Material; metal: Material },
  ownedGeos: BufferGeometry[],
): WindmillInteriorResult {
  const group = new Group()
  group.name = 'Windmill Interior'
  group.visible = false

  const col = new LocalBatchCollector<InteriorBucket>()
  const floorY = 0.13
  const sx = -0.96
  const sz = 0.92
  const mx = 0.36
  const mz = -0.34

  // ── A. 副塔石壁玄關 ──
  col.pushTransform(sx, 0, sz)
  col.add(
    'brick',
    makeLatheWithArchCutout(
      WINDMILL_SUB_INNER_PROFILE,
      40,
      [CUTOUT_WINDMILL_DOOR, CUTOUT_WINDMILL_SUB_PASSAGE],
      true,
    ),
    0xdad0c2,
  )
  // 原木圓地板與玄關編織墊
  col.add('plank', new CylinderGeometry(0.79, 0.79, 0.04, 32), C_PLANK_HONEY, { y: floorY - 0.02 })
  col.add('fabric', new CylinderGeometry(0.40, 0.40, 0.012, 24), 0xc89a64, { y: floorY + 0.006, sx: 1.0, sz: 0.78, ry: -0.22 })
  // 副塔天花與交叉木樑（y = 1.94）
  col.add('plank', new CylinderGeometry(0.76, 0.76, 0.04, 28), C_TIMBER_MID, { y: 1.95 })
  for (const ang of [0.35, 1.92]) {
    col.add('timber', new RoundedBoxGeometry(1.44, 0.085, 0.095, 1, 0.012), C_TIMBER_DARK, { y: 1.90, ry: ang })
  }
  // 玄關左後麵粉麻袋 2 袋（遠離正門雙開門扇與連通道）
  addFlourSack(col, -0.45, floorY, -0.20, 0.88, 0.4)
  addFlourSack(col, -0.30, floorY, -0.42, 0.76, 1.3)
  // 副塔鍛鐵暖壁燈
  const subLampYaw = 1.10
  col.pushTransform(Math.sin(subLampYaw) * 0.72, 1.34, Math.cos(subLampYaw) * 0.72, 0, subLampYaw + PI, 0)
  addInteriorWallSconce(col)
  col.popTransform()
  col.popTransform()

  // ── B. 副塔↔主塔連通深木拱門 ──
  const passYaw = 2.333
  const passS = 0.78
  const passX = sx + Math.sin(passYaw) * passS
  const passZ = sz + Math.cos(passYaw) * passS
  col.pushTransform(passX, 0, passZ, 0, passYaw, 0)
  // 橋板高出兩端圓地板 10mm
  col.add('plank', new RoundedBoxGeometry(0.92, 0.04, 0.74, 1, 0.006), C_PLANK_HONEY, { y: floorY + 0.010 - 0.02 })
  // 深木厚連通拱門（完整包裹雙塔交疊磚牆，零雜邊穿出）
  col.add('timber', extrudeCentered(makeArchFrameShape(0.55, 1.10, 0.16, 18), 0.46, 0.016, 0.016, 1), C_TIMBER_DARK, {
    y: floorY - 0.01,
  })
  // 拱門上方橫封板（封住 y ∈ [1.62, 1.96] 雙塔接縫）
  col.add('timber', new RoundedBoxGeometry(1.14, 0.34, 0.42, 1, 0.012), C_TIMBER_MID, { y: 1.78 })
  col.popTransform()

  // ── C. 主塔磨坊大廳 ──
  col.pushTransform(mx, 0, mz)
  col.add(
    'plaster',
    makeLatheWithArchCutout(WINDMILL_MAIN_INNER_PROFILE, 40, [CUTOUT_WINDMILL_MAIN_PASSAGE], true),
    0xefe2cc,
  )
  // 主廳木紋護牆踢腳木環（避開連通道口）
  col.add('plank', new CylinderGeometry(1.06, 1.06, 0.04, 36), C_PLANK_HONEY, { y: floorY - 0.02 })
  // 中央磨坊圓石台座
  col.add('carvedStone', new CylinderGeometry(0.41, 0.44, 0.04, 24), C_STONE_CARVED, { y: floorY + 0.02 })

  // 靜態下石磨定盤＋重木承架＋接粉木槽
  col.add('timber', new CylinderGeometry(0.35, 0.38, 0.32, 16), C_TIMBER_DARK, { y: floorY + 0.18 })
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + PI * 0.25
    col.add('timber', new RoundedBoxGeometry(0.10, 0.34, 0.10, 1, 0.014), C_TIMBER_MID, {
      x: Math.sin(a) * 0.31,
      y: floorY + 0.19,
      z: Math.cos(a) * 0.31,
      ry: a,
    })
  }
  col.add('carvedStone', new CylinderGeometry(0.325, 0.335, 0.18, 24), C_STONE_ARCH, { y: floorY + 0.43 })
  // 接粉木槽（朝右前側伸出，內置奶油色麵粉堆）
  col.pushTransform(0.36, floorY + 0.34, 0.12, 0, 0.32, 0)
  col.add('plank', new RoundedBoxGeometry(0.30, 0.035, 0.18, 1, 0.006), C_PLANK_HONEY, { rz: -0.22 })
  col.add('plank', new RoundedBoxGeometry(0.30, 0.08, 0.024, 1, 0.004), C_TIMBER_MID, { y: 0.03, z: 0.082, rz: -0.22 })
  col.add('plank', new RoundedBoxGeometry(0.30, 0.08, 0.024, 1, 0.004), C_TIMBER_MID, { y: 0.03, z: -0.082, rz: -0.22 })
  col.add('fabric', new SphereGeometry(0.085, 10, 8), 0xfaf3e3, { x: 0.06, y: 0.01, sy: 0.42 })
  col.popTransform()

  // 主廳四周 4 袋麵粉麻袋（避開連通道口 phi = -0.809）
  const sackAngles = [0.48, 1.05, 2.28, -2.52]
  for (let i = 0; i < sackAngles.length; i++) {
    const a = sackAngles[i]
    addFlourSack(col, Math.sin(a) * 0.78, floorY, Math.cos(a) * 0.78, 0.92 + (i % 2) * 0.12, a + 0.4)
  }

  // 主廳 2 盞鍛鐵暖壁燈
  for (const lYaw of [0.95, -2.35]) {
    col.pushTransform(Math.sin(lYaw) * 0.97, 1.46, Math.cos(lYaw) * 0.97, 0, lYaw + PI, 0)
    addInteriorWallSconce(col)
    col.popTransform()
  }

  // 中央開圓井放射木樑天花（y = 2.14，外環 r∈[0.58,1.03] 完全遮蔽副塔帽重疊處，內開 r=0.58 圓井呈現高空齒輪室！）
  const ringCeil = new RingGeometry(0.58, 1.03, 36, 1)
  ringCeil.rotateX(PI * 0.5)
  col.add('plank', ringCeil, C_TIMBER_MID, { y: 2.14 })
  col.add('timber', new TorusGeometry(0.58, 0.048, 10, 32), C_TIMBER_DARK, { y: 2.13, rx: PI * 0.5 })
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU
    col.add('timber', new RoundedBoxGeometry(0.075, 0.085, 0.44, 1, 0.012), C_TIMBER_DARK, {
      x: Math.sin(a) * 0.80,
      y: 2.10,
      z: Math.cos(a) * 0.80,
      ry: a,
    })
  }
  // 高空齒輪室深木井壁與頂蓋（r = 0.62 < 0.685，100% 無副塔帽穿模）
  const loftDrum: ProfilePt[] = [
    [0.62, 2.13],
    [0.62, 2.82],
  ]
  col.add('timber', makeLatheWithArchCutout(loftDrum, 28, [], true), C_TIMBER_MID)
  col.add('timber', new CylinderGeometry(0.64, 0.64, 0.04, 24), C_TIMBER_DARK, { y: 2.83 })

  col.popTransform() // 結束主塔靜態部分
  finalizeInteriorGroup(col, mats, group, 'Windmill Interior', ownedGeos)

  // ── D. 主塔中央動態旋轉石磨＋垂直木軸＋高空冠狀木齒輪（使用 triplanar:false 材質！） ──
  const millShaftPivot = new Group()
  millShaftPivot.name = 'Windmill Interior MillShaft'
  millShaftPivot.position.set(mx, 0, mz)
  millShaftPivot.userData.noShadow = true
  group.add(millShaftPivot)

  const shaftCol = new LocalBatchCollector<'wood' | 'stone' | 'metal'>()
  // 旋轉上石磨盤（y = 0.66..0.80）＋ 鍛鐵箍環 ＋ 木質進料漏斗
  shaftCol.add('stone', new CylinderGeometry(0.315, 0.320, 0.135, 24), C_STONE_CARVED, { y: floorY + 0.595 })
  shaftCol.add('metal', new TorusGeometry(0.320, 0.016, 8, 24), C_FORGED_IRON, { y: floorY + 0.595, rx: PI * 0.5 })
  // 上磨盤表面 6 條石紋凸肋讓旋轉肉眼清晰可見
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    shaftCol.add('stone', new RoundedBoxGeometry(0.032, 0.018, 0.24, 1, 0.004), C_STONE_CRAZY, {
      x: Math.sin(a) * 0.18,
      y: floorY + 0.668,
      z: Math.cos(a) * 0.18,
      ry: a,
    })
  }
  shaftCol.add('wood', new CylinderGeometry(0.18, 0.11, 0.16, 12), C_PLANK_HONEY, { y: floorY + 0.74 })
  // 中央粗八角垂直橡木轉軸（y = 0.80..2.80）＋ 鍛鐵軸箍
  shaftCol.add('wood', new CylinderGeometry(0.082, 0.092, 2.02, 8), C_TIMBER_MID, { y: 1.80 })
  for (const by of [1.10, 1.72, 2.18]) {
    shaftCol.add('metal', new TorusGeometry(0.090, 0.014, 6, 16), C_FORGED_IRON, { y: by, rx: PI * 0.5 })
  }
  // 高空冠狀木齒輪（y = 2.30，外環 r = 0.40 + 4 輻條 + 16 枚朝上木輪齒）
  const crownY = 2.30
  shaftCol.add('wood', new TorusGeometry(0.37, 0.042, 8, 28), C_TIMBER_DARK, { y: crownY, rx: PI * 0.5 })
  shaftCol.add('wood', new CylinderGeometry(0.14, 0.14, 0.09, 12), C_TIMBER_DARK, { y: crownY })
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU
    shaftCol.add('wood', new RoundedBoxGeometry(0.055, 0.055, 0.72, 1, 0.008), C_TIMBER_MID, { y: crownY, ry: a })
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU
    shaftCol.add('wood', new RoundedBoxGeometry(0.042, 0.095, 0.048, 1, 0.008), C_PLANK_HONEY, {
      x: Math.sin(a) * 0.37,
      y: crownY + 0.072,
      z: Math.cos(a) * 0.37,
      ry: a,
    })
  }
  for (const [k, m, n] of [
    ['wood', dynamicMats.wood, 'Windmill MillShaft Wood'],
    ['stone', dynamicMats.stone, 'Windmill MillStone Upper'],
    ['metal', dynamicMats.metal, 'Windmill MillShaft Metal'],
  ] as const) {
    const geo = shaftCol.mergeBucket(k)
    if (!geo) continue
    ownedGeos.push(geo)
    const mesh = new Mesh(geo, m)
    mesh.name = n
    mesh.castShadow = false
    mesh.receiveShadow = false
    mesh.userData.noShadow = true
    millShaftPivot.add(mesh)
  }
  shaftCol.disposeRemaining()

  // ── E. 高空咬合從動齒輪（繞 Z 軸旋轉，與外部 rotor.rotation.z 直接同步咬合冠狀齒輪！） ──
  const millPinionPivot = new Group()
  millPinionPivot.name = 'Windmill Interior PinionGear'
  millPinionPivot.position.set(mx, crownY + 0.22, mz + 0.36)
  millPinionPivot.userData.noShadow = true
  group.add(millPinionPivot)

  const pinCol = new LocalBatchCollector<'wood' | 'metal'>()
  pinCol.add('wood', new CylinderGeometry(0.056, 0.056, 0.42, 10), C_TIMBER_DARK, { z: 0.06, rx: PI * 0.5 })
  pinCol.add('wood', new CylinderGeometry(0.145, 0.145, 0.072, 18), C_TIMBER_MID, { rx: PI * 0.5 })
  pinCol.add('metal', new TorusGeometry(0.062, 0.012, 6, 14), C_BRASS, { z: -0.05 })
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU
    pinCol.add('wood', new RoundedBoxGeometry(0.036, 0.072, 0.054, 1, 0.006), C_PLANK_HONEY, {
      x: Math.cos(a) * 0.165,
      y: Math.sin(a) * 0.165,
      rz: a - PI * 0.5,
    })
  }
  for (const [k, m, n] of [
    ['wood', dynamicMats.wood, 'Windmill Pinion Wood'],
    ['metal', dynamicMats.metal, 'Windmill Pinion Metal'],
  ] as const) {
    const geo = pinCol.mergeBucket(k)
    if (!geo) continue
    ownedGeos.push(geo)
    const mesh = new Mesh(geo, m)
    mesh.name = n
    mesh.castShadow = false
    mesh.receiveShadow = false
    mesh.userData.noShadow = true
    millPinionPivot.add(mesh)
  }
  pinCol.disposeRemaining()

  return { group, millShaftPivot, millPinionPivot }
}

/** 室內 2：orange（麵包／點心橘菇屋 — 石砌拱暖爐、雙層奶油草莓蛋糕餐桌、食譜書架、格紋小床、放射木樑穹頂）。 */
function buildOrangeInterior(mats: InteriorMatMap, ownedGeos: BufferGeometry[]): Group {
  const group = new Group()
  group.name = 'Orange Cottage Interior'
  group.visible = false

  const col = new LocalBatchCollector<InteriorBucket>()
  const floorY = 0.12

  // 內牆暖奶油灰泥圓筒（精準圓拱門洞 + 法線朝內）
  col.add('plaster', makeLatheWithArchCutout(ORANGE_INNER_PROFILE, 40, [CUTOUT_ORANGE], true), 0xf8ecd8)
  // 原木地板 + 溫馨圓編織地毯
  col.add('plank', new CylinderGeometry(1.48, 1.48, 0.04, 36), C_PLANK_HONEY, { y: floorY - 0.02 })
  col.add('fabric', new CylinderGeometry(0.64, 0.64, 0.012, 28), 0xd88e64, { x: -0.18, y: floorY + 0.006, z: 0.12 })
  col.add('fabric', new RingGeometry(0.54, 0.62, 28), 0xf4dec0, { x: -0.18, y: floorY + 0.020, z: 0.12, rx: -PI * 0.5 })

  // 室內左右 2 扇彩繪暖窗（對齊外部 yaw = ±1.26, y = 0.72）
  for (const yaw of [-1.26, 1.26]) {
    col.pushTransform(Math.sin(yaw) * 1.44, 0.72, Math.cos(yaw) * 1.44, 0, yaw + PI, 0)
    addInteriorWallWindow(col, 0.25, 0.32)
    col.popTransform()
  }

  // 放射木樑穹頂與中央暖吊燈（y = 1.98..2.62）
  const domeProfile: ProfilePt[] = [
    [1.22, 1.98],
    [1.10, 2.22],
    [0.82, 2.44],
    [0.42, 2.57],
    [0.01, 2.62],
  ]
  col.add('plaster', makeLatheWithArchCutout(domeProfile, 36, [], true), 0xf4e4c8)
  col.add('timber', new TorusGeometry(1.22, 0.052, 8, 36), C_TIMBER_DARK, { y: 1.98, rx: PI * 0.5 })
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU
    const ribPts = [
      new Vector3(Math.sin(a) * 1.22, 1.97, Math.cos(a) * 1.22),
      new Vector3(Math.sin(a) * 0.88, 2.36, Math.cos(a) * 0.88),
      new Vector3(Math.sin(a) * 0.20, 2.58, Math.cos(a) * 0.20),
    ]
    col.add('timber', new TubeGeometry(new CatmullRomCurve3(ribPts), 10, 0.036, 6, false), C_TIMBER_DARK)
  }
  // 中央暖吊燈
  col.add('timber', new CylinderGeometry(0.14, 0.16, 0.06, 14), C_TIMBER_DARK, { y: 2.58 })
  col.add('metal', new CylinderGeometry(0.014, 0.014, 0.36, 8), C_BRASS, { y: 2.40 })
  col.add('metal', new CylinderGeometry(0.08, 0.16, 0.06, 14), C_BRASS, { y: 2.20 })
  col.add('glowLamp', new SphereGeometry(0.115, 14, 10), C_GLOW_LAMP, { y: 2.12, sy: 0.85 })

  // 1. 正後方石砌拱暖爐＋發光炭火（x = 0, z = -1.16）
  col.pushTransform(0, floorY, -1.16)
  col.add('carvedStone', new RoundedBoxGeometry(0.84, 0.08, 0.44, 2, 0.016), C_STONE_CARVED, { y: 0.04, z: 0.04 })
  col.add('crazyStone', extrudeCentered(makeArchFrameShape(0.40, 0.42, 0.15, 16), 0.34, 0.018, 0.018, 1), C_STONE_CRAZY, { y: 0.06 })
  col.add('crazyStone', new RoundedBoxGeometry(0.76, 0.30, 0.34, 2, 0.02), C_STONE_CARVED, { y: 0.94 })
  col.add('crazyStone', new RoundedBoxGeometry(0.46, 0.92, 0.28, 2, 0.02), C_STONE_CRAZY, { y: 1.54, z: -0.02 })
  col.add('timber', new RoundedBoxGeometry(0.92, 0.075, 0.40, 2, 0.016), C_TIMBER_DARK, { y: 1.11, z: 0.03 })
  // 爐膛暗背 + 炭火發光木柴 + cabin-fireplace-flame 交叉火舌
  col.add('timber', new RoundedBoxGeometry(0.48, 0.56, 0.06, 1, 0.008), 0x261a16, { y: 0.34, z: -0.14 })
  col.add('timber', new CylinderGeometry(0.032, 0.036, 0.34, 8), 0x3b2418, { y: 0.12, z: -0.02, rz: PI * 0.44, ry: 0.25 })
  col.add('timber', new CylinderGeometry(0.030, 0.034, 0.32, 8), 0x3b2418, { y: 0.13, z: 0.01, rz: -PI * 0.42, ry: -0.20 })
  col.add('glowLamp', new SphereGeometry(0.11, 10, 8), 0xff8a38, { y: 0.13, z: 0.0, sx: 1.45, sy: 0.52, sz: 0.95 })
  const flameCard = new PlaneGeometry(0.32, 0.34)
  col.add('fireplaceFlame', flameCard, 0xffd28a, { y: 0.28, z: 0.02, keepSrc: true })
  col.add('fireplaceFlame', flameCard, 0xffb866, { y: 0.27, z: 0.01, ry: 0.65 })
  // 壁爐台陶瓷小罐與小燭台
  col.add('terracotta', new CylinderGeometry(0.045, 0.055, 0.11, 12), C_POT_PINK, { x: -0.26, y: 1.20, z: 0.04 })
  col.add('enamel', new CylinderGeometry(0.038, 0.044, 0.095, 12), 0xf6ebd4, { x: 0.24, y: 1.195, z: 0.04 })
  col.popTransform()

  // 2. 左中圓木餐桌＋雙層奶油草莓蛋糕（cabin-cake-top/side）＋茶壺茶杯＋2 張圓木矮椅（留出右前開門淨空）
  col.pushTransform(-0.50, floorY, 0.16)
  col.add('plank', new CylinderGeometry(0.36, 0.36, 0.048, 24), C_PLANK_HONEY, { y: 0.54 })
  col.add('timber', new CylinderGeometry(0.068, 0.095, 0.50, 12), C_TIMBER_DARK, { y: 0.26 })
  col.add('timber', new CylinderGeometry(0.24, 0.28, 0.048, 16), C_TIMBER_DARK, { y: 0.024 })
  // 陶瓷蛋糕盤 + 雙層奶油草莓蛋糕
  col.add('enamel', new CylinderGeometry(0.165, 0.135, 0.020, 20), 0xfaf4e8, { x: -0.02, y: 0.574, z: -0.02 })
  // 下層蛋糕
  col.add('cakeSide', new CylinderGeometry(0.128, 0.128, 0.088, 24, 1, true), WHITE, { x: -0.02, y: 0.628, z: -0.02 })
  col.add('cakeTop', new CircleGeometry(0.128, 24), WHITE, { x: -0.02, y: 0.673, z: -0.02, rx: -PI * 0.5 })
  // 上層蛋糕
  col.add('cakeSide', new CylinderGeometry(0.084, 0.084, 0.068, 20, 1, true), WHITE, { x: -0.02, y: 0.708, z: -0.02 })
  col.add('cakeTop', new CircleGeometry(0.084, 20), WHITE, { x: -0.02, y: 0.743, z: -0.02, rx: -PI * 0.5 })
  // 頂部新鮮草莓點綴
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4
    col.add('enamel', new SphereGeometry(0.018, 8, 6), 0xe03a48, {
      x: -0.02 + Math.cos(a) * 0.036,
      y: 0.758,
      z: -0.02 + Math.sin(a) * 0.036,
      sy: 1.25,
    })
  }
  // 圓潤瓷茶壺 + 2 只小茶杯
  col.add('enamel', new SphereGeometry(0.062, 12, 10), 0xffe6cc, { x: 0.18, y: 0.618, z: 0.08, sy: 0.88 })
  col.add('enamel', new CylinderGeometry(0.034, 0.030, 0.022, 10), 0xf08c64, { x: 0.18, y: 0.672, z: 0.08 })
  col.add('enamel', new CylinderGeometry(0.012, 0.018, 0.068, 8), 0xffe6cc, { x: 0.24, y: 0.635, z: 0.08, rz: -0.68 })
  for (const [cx, cz] of [[0.14, -0.14], [-0.18, 0.15]] as const) {
    col.add('enamel', new CylinderGeometry(0.030, 0.024, 0.044, 12), 0xfff8ee, { x: cx, y: 0.586, z: cz })
    col.add('enamel', new CylinderGeometry(0.044, 0.038, 0.008, 12), 0xf4dec4, { x: cx, y: 0.566, z: cz })
  }
  // 2 張圓木矮椅
  for (const [sx, sz] of [[0.38, 0.24], [-0.36, -0.22]] as const) {
    col.pushTransform(sx, 0, sz)
    col.add('plank', new CylinderGeometry(0.145, 0.145, 0.038, 16), C_PLANK_HONEY, { y: 0.34 })
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.3
      col.add('timber', new CylinderGeometry(0.018, 0.022, 0.34, 8), C_TIMBER_DARK, {
        x: Math.cos(a) * 0.092,
        y: 0.165,
        z: Math.sin(a) * 0.092,
        rx: Math.sin(a) * 0.12,
        rz: -Math.cos(a) * 0.12,
      })
    }
    col.popTransform()
  }
  col.popTransform()

  // 3. 右後食譜書架（x = 0.86, z = -0.76，貼弧面向室內）
  col.pushTransform(0.86, floorY, -0.76, 0, -0.78, 0)
  addInteriorBookshelf(col, 0.64, 1.38, 0.24, 3)
  col.popTransform()

  // 4. 左後溫馨格紋小床（x = -0.84, z = -0.72）
  col.pushTransform(-0.84, floorY, -0.72, 0, 0.72, 0)
  col.add('timber', new RoundedBoxGeometry(0.62, 0.18, 1.04, 2, 0.02), C_TIMBER_DARK, { y: 0.16 })
  col.add('timber', new RoundedBoxGeometry(0.64, 0.56, 0.06, 2, 0.016), C_TIMBER_MID, { y: 0.34, z: -0.50 })
  col.add('timber', new RoundedBoxGeometry(0.64, 0.34, 0.055, 2, 0.014), C_TIMBER_MID, { y: 0.24, z: 0.50 })
  // 奶油床墊 + 格紋暖橘被毯 + 膨鬆枕頭
  col.add('fabric', new RoundedBoxGeometry(0.56, 0.12, 0.96, 2, 0.03), 0xfaf0dc, { y: 0.29 })
  col.add('fabric', new RoundedBoxGeometry(0.58, 0.11, 0.64, 2, 0.035), 0xd86b4a, { y: 0.31, z: 0.15 })
  col.add('fabric', new RoundedBoxGeometry(0.585, 0.025, 0.16, 1, 0.008), 0xf2ca85, { y: 0.355, z: -0.06 })
  col.add('fabric', new RoundedBoxGeometry(0.42, 0.11, 0.22, 2, 0.04), 0xfff5e4, { y: 0.38, z: -0.34, rx: 0.16 })
  col.popTransform()

  finalizeInteriorGroup(col, mats, group, 'Orange Interior', ownedGeos)
  return group
}

/** 室內 3：yellow（植物／藥草學家黃菇屋 — 4 層 9 瓶發光魔藥書櫃、藥草工作桌、大青瓷花瓶、倒掛乾燥花草、花冠暖吊燈）。 */
function buildYellowInterior(mats: InteriorMatMap, ownedGeos: BufferGeometry[]): Group {
  const group = new Group()
  group.name = 'Yellow Cottage Interior'
  group.visible = false

  const col = new LocalBatchCollector<InteriorBucket>()
  const floorY = 0.12

  // 內牆暖奶油黃灰泥圓筒（精準圓拱門洞 + 法線朝內）
  col.add('plaster', makeLatheWithArchCutout(YELLOW_INNER_PROFILE, 40, [CUTOUT_YELLOW], true), 0xf7f0d4)
  // 原木地板 + 草綠編織圓墊
  col.add('plank', new CylinderGeometry(1.42, 1.42, 0.04, 36), C_PLANK_HONEY, { y: floorY - 0.02 })
  col.add('fabric', new CylinderGeometry(0.66, 0.66, 0.012, 28), 0x6fa058, { y: floorY + 0.006, z: -0.04 })
  col.add('fabric', new RingGeometry(0.54, 0.62, 28), 0xb8d88a, { y: floorY + 0.020, z: -0.04, rx: -PI * 0.5 })

  // 室內左右 2 扇彩繪暖窗（對齊外部 yaw = ±1.32, y = 0.70）
  for (const yaw of [-1.32, 1.32]) {
    col.pushTransform(Math.sin(yaw) * 1.35, 0.70, Math.cos(yaw) * 1.35, 0, yaw + PI, 0)
    addInteriorWallWindow(col, 0.25, 0.32)
    col.popTransform()
  }

  // 挑高木樑穹頂 + 天花倒掛乾燥花草 + 中央花冠暖吊燈
  const domeProfile: ProfilePt[] = [
    [1.30, 2.02],
    [1.14, 2.28],
    [0.82, 2.48],
    [0.42, 2.60],
    [0.01, 2.65],
  ]
  col.add('plaster', makeLatheWithArchCutout(domeProfile, 36, [], true), 0xf6eed0)
  col.add('timber', new TorusGeometry(1.29, 0.052, 8, 36), C_TIMBER_MID, { y: 2.02, rx: PI * 0.5 })
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU
    const ribPts = [
      new Vector3(Math.sin(a) * 1.28, 2.01, Math.cos(a) * 1.28),
      new Vector3(Math.sin(a) * 0.88, 2.38, Math.cos(a) * 0.88),
      new Vector3(Math.sin(a) * 0.18, 2.60, Math.cos(a) * 0.18),
    ]
    col.add('timber', new TubeGeometry(new CatmullRomCurve3(ribPts), 10, 0.034, 6, false), C_PLANK_HONEY)
  }
  // 6 束天花倒掛乾燥花草（複用 flowerCards / leafCards 倒掛垂墜）
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.35
    const hx = Math.sin(a) * 0.78
    const hz = Math.cos(a) * 0.78
    col.add('timber', new CylinderGeometry(0.008, 0.008, 0.24, 6), C_TIMBER_MID, { x: hx, y: 2.20, z: hz })
    addInteriorLeafCluster(col, hx, 2.10, hz, 0.22, 0.26, 0xc8d89a, a, PI, 0.08)
    addInteriorFlowerCluster(col, hx, 2.04, hz, 0.18, 0.20, i % 2 === 0 ? 0xffebb8 : 0xf4cfe8, a + 0.6, PI, -0.06)
  }
  // 中央花冠暖吊燈
  col.add('metal', new CylinderGeometry(0.014, 0.014, 0.44, 8), C_BRASS, { y: 2.42 })
  col.add('metal', new TorusGeometry(0.24, 0.018, 8, 24), C_BRASS, { y: 2.18, rx: PI * 0.5 })
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    addInteriorLeafCluster(col, Math.sin(a) * 0.24, 2.14, Math.cos(a) * 0.24, 0.16, 0.13, 0xd4eeb8, a, 0.35, 0)
    if (i % 2 === 0) {
      addInteriorFlowerCluster(col, Math.sin(a) * 0.25, 2.16, Math.cos(a) * 0.25, 0.13, 0.12, 0xfff0c8, a + 0.4, 0.25, 0)
    }
  }
  col.add('glowLamp', new SphereGeometry(0.11, 14, 10), C_GLOW_LAMP, { y: 2.12, sy: 0.88 })

  // 共用立體魔藥瓶輪廓
  const flaskProfile: ProfilePt[] = [
    [0.01, 0.0],
    [0.042, 0.008],
    [0.056, 0.048],
    [0.046, 0.095],
    [0.020, 0.122],
    [0.022, 0.155],
    [0.028, 0.164],
  ]
  const addPotionBottle = (bx: number, by: number, bz: number, tintHex: number, sc = 1) => {
    col.pushTransform(bx, by, bz, 0, 0, 0, sc, sc, sc)
    col.add('potionGlow', makeLathe(flaskProfile, 14), tintHex)
    col.add('timber', new CylinderGeometry(0.018, 0.015, 0.026, 8), C_PLANK_HONEY, { y: 0.172 })
    col.popTransform()
  }

  // 1. 正後方 4 層藥水書櫃（9 只立體紅／藍／翠綠發光魔藥瓶 + 圖鑑）
  col.pushTransform(0, floorY, -1.08)
  addInteriorBookshelf(col, 0.90, 1.56, 0.26, 4)
  // 在第 2、3、4 層架前緣整齊排列 9 只紅／藍／翠綠立體發光魔藥瓶（3×3）
  const potionTints = [0xff586c, 0x56b8ff, 0x54f096]
  for (let row = 0; row < 3; row++) {
    const sy = 0.078 + ((row + 1) / 4) * (1.56 - 0.14)
    for (let k = 0; k < 3; k++) {
      const px = (k - 1) * 0.24 + (row % 2 === 0 ? 0.02 : -0.02)
      const tint = potionTints[(row + k) % 3]
      addPotionBottle(px, sy, 0.055, tint, 0.95 + ((row + k) % 2) * 0.14)
    }
  }
  col.popTransform()

  // 2. 左側藥草工作桌（研缽、筆記、藥水、小花瓶）
  col.pushTransform(-0.80, floorY, -0.06, 0, PI * 0.5, 0)
  col.add('plank', new RoundedBoxGeometry(0.84, 0.048, 0.38, 2, 0.010), C_PLANK_HONEY, { y: 0.62 })
  for (const lx of [-0.36, 0.36]) {
    for (const lz of [-0.14, 0.14]) {
      col.add('timber', new RoundedBoxGeometry(0.055, 0.60, 0.055, 1, 0.010), C_TIMBER_DARK, { x: lx, y: 0.30, z: lz })
    }
  }
  // 石研缽與研杵
  const mortarProf: ProfilePt[] = [[0.01, 0], [0.062, 0.005], [0.078, 0.05], [0.070, 0.088], [0.054, 0.088], [0.042, 0.032], [0.01, 0.028]]
  col.add('carvedStone', makeLathe(mortarProf, 14), C_STONE_CARVED, { x: -0.22, y: 0.644, z: 0.04 })
  col.add('carvedStone', new CylinderGeometry(0.014, 0.020, 0.13, 8), C_STONE_ARCH, { x: -0.19, y: 0.71, z: 0.05, rz: -0.52 })
  // 攤開的藥草筆記本
  col.add('timber', new RoundedBoxGeometry(0.22, 0.014, 0.16, 1, 0.003), C_TIMBER_DARK, { x: 0.02, y: 0.651, z: 0.02, ry: 0.12 })
  col.add('enamel', new RoundedBoxGeometry(0.20, 0.016, 0.145, 1, 0.003), 0xfff8e6, { x: 0.02, y: 0.658, z: 0.02, ry: 0.12 })
  // 桌邊 2 瓶小魔藥 + 小花瓶
  addPotionBottle(0.22, 0.644, -0.08, 0x54f096, 0.85)
  addPotionBottle(0.31, 0.644, -0.02, 0x56b8ff, 0.76)
  col.add('terracotta', new CylinderGeometry(0.032, 0.044, 0.11, 12), C_POT_PINK, { x: -0.32, y: 0.698, z: -0.08 })
  addInteriorFlowerCluster(col, -0.32, 0.74, -0.08, 0.18, 0.18, 0xfff0d4, 0.4)
  col.popTransform()

  // 3. 右後大青瓷花瓶花束（x = 0.80, z = -0.68）
  col.pushTransform(0.80, floorY, -0.68)
  const vaseProf: ProfilePt[] = [
    [0.01, 0.0],
    [0.12, 0.01],
    [0.18, 0.16],
    [0.19, 0.34],
    [0.11, 0.50],
    [0.085, 0.60],
    [0.115, 0.66],
    [0.095, 0.67],
  ]
  col.add('enamel', makeLathe(vaseProf, 20), 0x7cb8ad)
  addInteriorLeafCluster(col, 0, 0.64, 0, 0.44, 0.42, 0xd4efc0, 0.2, 0.10, 0.08)
  addInteriorFlowerCluster(col, 0.03, 0.68, 0.02, 0.38, 0.36, 0xfff3d8, 0.8, 0.08, -0.08)
  addInteriorFlowerCluster(col, -0.05, 0.67, -0.03, 0.34, 0.32, 0xffdfe8, 2.1, -0.10, 0.12)
  col.popTransform()

  // 4. 左前陶土花盆（x = -0.76, z = 0.70，嚴格留空門內右前側）
  col.pushTransform(-0.76, floorY, 0.70)
  col.add('terracotta', new CylinderGeometry(0.18, 0.13, 0.26, 16), C_POT_PINK, { y: 0.13 })
  col.add('terracotta', new CylinderGeometry(0.20, 0.19, 0.045, 16), C_POT_RIM, { y: 0.255 })
  col.add('soil', new CylinderGeometry(0.165, 0.165, 0.024, 14), C_SOIL, { y: 0.268 })
  addInteriorLeafCluster(col, 0, 0.27, 0, 0.36, 0.34, 0xc8e8b0, 0.5, 0.08, 0.08)
  addInteriorFlowerCluster(col, 0.02, 0.30, 0.02, 0.28, 0.26, 0xffffff, 1.4, -0.06, -0.08)
  col.popTransform()

  finalizeInteriorGroup(col, mats, group, 'Yellow Interior', ownedGeos)
  return group
}

/** 室內 4：blue（星象／旅行者藍菇屋 — 鑲金深藍圓地毯、羊皮紙地圖與黃銅地球儀星象桌、望遠鏡、針織旅床、星點穹頂）。 */
function buildBlueInterior(mats: InteriorMatMap, ownedGeos: BufferGeometry[]): Group {
  const group = new Group()
  group.name = 'Blue Cottage Interior'
  group.visible = false

  const col = new LocalBatchCollector<InteriorBucket>()
  const floorY = 0.12

  // 內牆星光米藍灰泥圓筒（精準圓拱門洞 + 法線朝內）
  col.add('plaster', makeLatheWithArchCutout(BLUE_INNER_PROFILE, 40, [CUTOUT_BLUE], true), 0xeaf0fa)
  // 原木地板 + 中央鑲金深藍圓地毯
  col.add('plank', new CylinderGeometry(1.38, 1.38, 0.04, 36), 0x8d6346, { y: floorY - 0.02 })
  col.add('fabric', new CylinderGeometry(0.68, 0.68, 0.012, 28), 0x223863, { y: floorY + 0.006, z: -0.02 })
  col.add('metal', new RingGeometry(0.61, 0.66, 32), C_BRASS, { y: floorY + 0.020, z: -0.02, rx: -PI * 0.5 })
  col.add('metal', new RingGeometry(0.28, 0.30, 24), C_BRASS, { y: floorY + 0.020, z: -0.02, rx: -PI * 0.5 })

  // 室內左右 2 扇彩繪暖窗（對齊外部 yaw = ±1.28, y = 0.70）
  for (const yaw of [-1.28, 1.28]) {
    col.pushTransform(Math.sin(yaw) * 1.33, 0.70, Math.cos(yaw) * 1.33, 0, yaw + PI, 0)
    addInteriorWallWindow(col, 0.24, 0.30)
    col.popTransform()
  }

  // 星點木樑穹頂與星形暖吊燈（y = 1.94..2.56）
  const domeProfile: ProfilePt[] = [
    [1.16, 1.94],
    [1.04, 2.18],
    [0.76, 2.39],
    [0.38, 2.51],
    [0.01, 2.56],
  ]
  col.add('plaster', makeLatheWithArchCutout(domeProfile, 36, [], true), 0x243456)
  col.add('timber', new TorusGeometry(1.16, 0.048, 8, 36), C_TIMBER_DARK, { y: 1.94, rx: PI * 0.5 })
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU
    const ribPts = [
      new Vector3(Math.sin(a) * 1.16, 1.93, Math.cos(a) * 1.16),
      new Vector3(Math.sin(a) * 0.80, 2.32, Math.cos(a) * 0.80),
      new Vector3(Math.sin(a) * 0.16, 2.52, Math.cos(a) * 0.16),
    ]
    col.add('timber', new TubeGeometry(new CatmullRomCurve3(ribPts), 10, 0.032, 6, false), C_TIMBER_DARK)
  }
  // 穹頂 24 顆微光金色星點
  const starGeo = new SphereGeometry(0.016, 6, 5)
  const starRng = createRng(555)
  for (let i = 0; i < 24; i++) {
    const u = 0.25 + starRng() * 0.68
    const ang = starRng() * TAU
    const { r, y } = sampleProfile(domeProfile, u)
    col.add('glowLamp', starGeo, 0xffe8a6, {
      x: Math.sin(ang) * (r - 0.02),
      y: y - 0.015,
      z: Math.cos(ang) * (r - 0.02),
      keepSrc: i < 23,
    })
  }
  // 中央星形暖吊燈
  col.add('metal', new CylinderGeometry(0.014, 0.014, 0.46, 8), C_BRASS, { y: 2.32 })
  for (let i = 0; i < 4; i++) {
    col.add('metal', new RoundedBoxGeometry(0.42, 0.022, 0.022, 1, 0.005), C_BRASS, { y: 2.08, ry: (i / 4) * PI })
  }
  col.add('glowLamp', new SphereGeometry(0.10, 14, 10), C_GLOW_LAMP, { y: 2.05 })

  // 1. 中後星象木桌（展開羊皮紙地圖捲軸 + 黃銅地球儀 + 小燭燈）
  col.pushTransform(-0.04, floorY, -0.60)
  col.add('plank', new RoundedBoxGeometry(0.84, 0.048, 0.48, 2, 0.012), C_TIMBER_MID, { y: 0.62 })
  for (const lx of [-0.36, 0.36]) {
    for (const lz of [-0.18, 0.18]) {
      col.add('timber', new RoundedBoxGeometry(0.056, 0.60, 0.056, 1, 0.010), C_TIMBER_DARK, { x: lx, y: 0.30, z: lz })
    }
  }
  // 展開羊皮紙地圖捲軸（atlas2-parchment-map.webp）
  col.add('parchmentMap', new PlaneGeometry(0.40, 0.30), WHITE, { x: -0.14, y: 0.648, z: 0.02, rx: -PI * 0.5, ry: 0.08 })
  for (const s of [-1, 1]) {
    col.add('timber', new CylinderGeometry(0.018, 0.018, 0.32, 10), C_TIMBER_DARK, {
      x: -0.14 + s * 0.20,
      y: 0.658,
      z: 0.02,
      rx: PI * 0.5,
      ry: 0.08,
    })
  }
  // 黃銅地球儀（atlas2-globe.webp）
  col.pushTransform(0.24, 0.644, -0.04, 0, -0.35, 0)
  col.add('metal', new CylinderGeometry(0.068, 0.078, 0.026, 14), C_BRASS, { y: 0.013 })
  col.add('metal', new CylinderGeometry(0.014, 0.016, 0.075, 8), C_BRASS, { y: 0.058 })
  col.add('metal', new TorusGeometry(0.118, 0.010, 8, 22, PI * 1.15), C_BRASS, { y: 0.18, rz: -0.38 })
  col.add('globe', new SphereGeometry(0.104, 18, 14), WHITE, { y: 0.18, rz: -0.36 })
  col.popTransform()
  // 桌前小燭燈
  col.add('metal', new CylinderGeometry(0.048, 0.056, 0.022, 12), C_BRASS, { x: 0.20, y: 0.655, z: 0.14 })
  col.add('glowLamp', new CylinderGeometry(0.024, 0.026, 0.085, 10), C_GLOW_LAMP, { x: 0.20, y: 0.704, z: 0.14 })
  col.popTransform()

  // 2. 右後星圖書架與黃銅望遠鏡
  col.pushTransform(0.76, floorY, -0.66, 0, -0.78, 0)
  addInteriorBookshelf(col, 0.60, 1.36, 0.22, 3)
  col.popTransform()
  // 黃銅望遠鏡（置於右中靠窗，留出 z > 0.55 給開門淨空）
  col.pushTransform(0.78, floorY, -0.02, 0, 1.15, 0)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU
    col.add('timber', new CylinderGeometry(0.014, 0.018, 0.74, 8), C_TIMBER_DARK, {
      x: Math.cos(a) * 0.13,
      y: 0.35,
      z: Math.sin(a) * 0.13,
      rx: Math.sin(a) * 0.32,
      rz: -Math.cos(a) * 0.32,
    })
  }
  col.add('metal', new CylinderGeometry(0.038, 0.024, 0.46, 14), C_BRASS, { y: 0.78, rx: PI * 0.36 })
  col.add('metal', new TorusGeometry(0.039, 0.008, 6, 14), C_FORGED_IRON, { y: 0.86, z: 0.19, rx: -0.44 })
  col.popTransform()

  // 3. 左側深藍針織旅行者床鋪（atlas2-knit-blue.webp）與旅行皮箱
  col.pushTransform(-0.80, floorY, 0.06, 0, 1.48, 0)
  col.add('timber', new RoundedBoxGeometry(0.54, 0.16, 0.96, 2, 0.018), C_TIMBER_DARK, { y: 0.15 })
  col.add('timber', new RoundedBoxGeometry(0.56, 0.52, 0.055, 2, 0.014), C_TIMBER_MID, { y: 0.32, z: -0.46 })
  col.add('fabric', new RoundedBoxGeometry(0.48, 0.11, 0.88, 2, 0.025), 0xf6f2e8, { y: 0.27 })
  col.add('knitBlue', new RoundedBoxGeometry(0.50, 0.105, 0.62, 2, 0.03), WHITE, { y: 0.295, z: 0.14 })
  col.add('fabric', new RoundedBoxGeometry(0.38, 0.10, 0.20, 2, 0.035), 0xfff8ee, { y: 0.36, z: -0.32, rx: 0.16 })
  col.popTransform()
  // 左前旅行皮箱（嚴格置於左前，避開右側開門區）
  col.pushTransform(-0.68, floorY, 0.78, 0, 0.52, 0)
  col.add('timber', new RoundedBoxGeometry(0.44, 0.24, 0.28, 2, 0.024), 0x6b3e26, { y: 0.12 })
  for (const sx of [-0.14, 0.14]) {
    col.add('metal', new RoundedBoxGeometry(0.026, 0.248, 0.288, 1, 0.005), C_BRASS, { x: sx, y: 0.12 })
  }
  col.add('metal', new RoundedBoxGeometry(0.052, 0.044, 0.020, 1, 0.004), C_BRASS, { y: 0.16, z: 0.146 })
  col.popTransform()

  finalizeInteriorGroup(col, mats, group, 'Blue Interior', ownedGeos)
  return group
}

/** 室內 5：halfTimber（弓箭手村旅棧／工坊半木屋 — 主方塔大廳酒桌盾弓＋打通右側棚旅棧吧檯與 3 座橡木酒桶）。 */
function buildHalfTimberInterior(mats: InteriorMatMap, ownedGeos: BufferGeometry[]): Group {
  const group = new Group()
  group.name = 'HalfTimber Interior'
  group.visible = false

  const col = new LocalBatchCollector<InteriorBucket>()
  const floorY = 0.26
  const tx = -0.38
  const tz = 0.04
  const shedX = 1.12
  const shedZ = 0.04

  // ── A. 主方塔大廳（towerLocal x∈[-0.69,+0.69], z∈[-0.64,+0.64]） ──
  col.pushTransform(tx, 0, tz)
  // 原木連續地板（y = 0.26）
  col.add('plank', new RoundedBoxGeometry(1.48, 0.04, 1.38, 1, 0.006), C_PLANK_HONEY, { y: floorY - 0.02 })
  // 室內木護牆板踢腳線（背面與左側完整、右側避開連通拱、正面避開門洞）
  col.add('timber', new RoundedBoxGeometry(1.38, 0.54, 0.024, 1, 0.004), C_TIMBER_MID, { y: floorY + 0.27, z: -0.625 })
  col.add('timber', new RoundedBoxGeometry(0.024, 0.54, 1.28, 1, 0.004), C_TIMBER_MID, { x: -0.675, y: floorY + 0.27 })
  // 右牆連通拱深木拱框收邊（z∈[-0.36,+0.36], y∈[0.26,1.48]）
  col.add('timber', extrudeCentered(makeArchFrameShape(0.42, 0.86, 0.065, 16), 0.16, 0.010, 0.010, 1), C_TIMBER_DARK, {
    x: 0.75,
    y: floorY,
    ry: PI * 0.5,
  })
  // 主廳暴露木樑天花（y = 2.46）與二樓正面彩繪暖窗內面
  col.add('plank', new RoundedBoxGeometry(1.44, 0.04, 1.36, 1, 0.006), C_TIMBER_MID, { y: 2.48 })
  for (const bz of [-0.42, 0, 0.42]) {
    col.add('timber', new RoundedBoxGeometry(1.42, 0.095, 0.095, 1, 0.012), C_TIMBER_DARK, { y: 2.42, z: bz })
  }
  col.pushTransform(0, 1.98, 0.625, 0, PI, 0)
  addInteriorWallWindow(col, 0.19, 0.24)
  col.popTransform()

  // 主廳圓木桌＋2 只啤酒杯＋2 張木凳（置於偏左中，留空門內右前側給門扇 -85° 推開）
  col.pushTransform(-0.26, floorY, -0.15)
  col.add('plank', new CylinderGeometry(0.30, 0.30, 0.046, 20), C_PLANK_HONEY, { y: 0.58 })
  col.add('timber', new CylinderGeometry(0.062, 0.088, 0.54, 12), C_TIMBER_DARK, { y: 0.28 })
  col.add('timber', new CylinderGeometry(0.20, 0.24, 0.044, 14), C_TIMBER_DARK, { y: 0.022 })
  for (const [mx0, mz0] of [[-0.09, -0.06], [0.11, 0.08]] as const) {
    col.add('timber', new CylinderGeometry(0.036, 0.042, 0.098, 12), C_PLANK_DOOR, { x: mx0, y: 0.652, z: mz0 })
    col.add('metal', new TorusGeometry(0.039, 0.006, 6, 12), C_FORGED_IRON, { x: mx0, y: 0.635, z: mz0, rx: PI * 0.5 })
    col.add('enamel', new SphereGeometry(0.036, 10, 8), 0xfff6dc, { x: mx0, y: 0.706, z: mz0, sy: 0.58 })
  }
  for (const [sx0, sz0] of [[-0.28, -0.26], [0.24, -0.32]] as const) {
    col.add('plank', new CylinderGeometry(0.135, 0.135, 0.036, 14), C_PLANK_HONEY, { x: sx0, y: 0.34, z: sz0 })
    col.add('timber', new CylinderGeometry(0.042, 0.052, 0.32, 10), C_TIMBER_DARK, { x: sx0, y: 0.16, z: sz0 })
    col.add('timber', new CylinderGeometry(0.11, 0.12, 0.03, 12), C_TIMBER_DARK, { x: sx0, y: 0.015, z: sz0 })
  }
  col.popTransform()

  // 後牆壁掛紋章圓盾（atlas3-shield.webp）＋交叉長弓＋掛牆箭筒
  col.pushTransform(0.0, floorY + 1.12, -0.61)
  // 交叉雙長弓
  for (const s of [-1, 1]) {
    const bowPts = [
      new Vector3(-0.34, -0.44, 0),
      new Vector3(-0.08, -0.14, 0.03),
      new Vector3(0.0, 0.0, 0.035),
      new Vector3(-0.08, 0.14, 0.03),
      new Vector3(-0.34, 0.44, 0),
    ]
    col.add('timber', new TubeGeometry(new CatmullRomCurve3(bowPts), 14, 0.018, 6, false), C_PLANK_HONEY, {
      rz: s * 0.62,
      z: 0.012,
    })
    col.add('fabric', new CylinderGeometry(0.004, 0.004, 0.88, 6), 0xf2ead6, {
      x: -0.30 * Math.cos(s * 0.62),
      y: -0.30 * Math.sin(s * 0.62),
      z: 0.010,
      rz: s * 0.62,
    })
  }
  // 紋章圓盾（鍛鐵背框 + atlas3-shield.webp 盾面 + 中央鐵臍）
  col.add('metal', new CylinderGeometry(0.245, 0.245, 0.032, 22), C_FORGED_IRON, { z: 0.038, rx: PI * 0.5 })
  col.add('shield', new CircleGeometry(0.225, 22), WHITE, { z: 0.056 })
  col.add('metal', new SphereGeometry(0.042, 10, 8), C_BRASS, { z: 0.062, sz: 0.45 })
  // 掛牆皮革箭筒＋羽箭
  col.pushTransform(-0.44, -0.16, 0.04, 0, 0, -0.22)
  col.add('timber', new CylinderGeometry(0.058, 0.042, 0.34, 12), 0x693a20, { y: 0 })
  col.add('metal', new TorusGeometry(0.056, 0.008, 6, 12), C_BRASS, { y: 0.14, rx: PI * 0.5 })
  for (let a = -1; a <= 1; a++) {
    col.add('plank', new CylinderGeometry(0.006, 0.006, 0.18, 6), C_PLANK_END, { x: a * 0.020, y: 0.23, rz: a * 0.08 })
    col.add('enamel', new RoundedBoxGeometry(0.028, 0.055, 0.006, 1, 0.002), a === 0 ? 0xe04848 : 0xf4eee0, {
      x: a * 0.024,
      y: 0.29,
      rz: a * 0.08,
    })
  }
  col.popTransform()
  col.popTransform()

  // 主廳 2 盞鍛鐵暖壁燈
  col.pushTransform(-0.66, floorY + 1.20, 0.06, 0, PI * 0.5, 0)
  addInteriorWallSconce(col)
  col.popTransform()
  col.pushTransform(0.42, floorY + 1.20, -0.61, 0, 0, 0)
  addInteriorWallSconce(col)
  col.popTransform()

  col.popTransform() // 結束主方塔大廳

  // ── B. 右側棚旅棧吧檯區（打通主廳，北／東／南三面圍牆） ──
  col.pushTransform(shedX, 0, shedZ)
  // 西緣 x = 0.36 與主廳地板齊邊，避免側門下方兩塊頂面重疊。
  col.add('plank', new RoundedBoxGeometry(1.46, 0.04, 1.00, 1, 0.006), C_PLANK_HONEY, { x: -0.03, y: floorY - 0.02 })
  // 側棚內壁斜屋頂木椽（呼應馬鞍側棚屋頂曲線，零漏光）
  for (const rxPos of [-0.46, 0.02, 0.48]) {
    const rPts = [
      new Vector3(rxPos, 1.30, -0.48),
      new Vector3(rxPos, 1.66, -0.10),
      new Vector3(rxPos, 1.44, 0.26),
      new Vector3(rxPos, 1.14, 0.50),
    ]
    col.add('timber', new TubeGeometry(new CatmullRomCurve3(rPts), 12, 0.032, 6, false), C_TIMBER_DARK)
  }

  // 原木吧檯櫃台（置於側棚北側 z = -0.28，留出 z∈[-0.10,+0.44] 寬敞動線讓玩家走入吧檯區並近看酒桶！）
  col.pushTransform(-0.10, floorY, -0.28)
  col.add('timber', new RoundedBoxGeometry(0.84, 0.66, 0.26, 2, 0.014), C_TIMBER_MID, { y: 0.33 })
  col.add('plank', new RoundedBoxGeometry(0.90, 0.056, 0.34, 2, 0.012), C_PLANK_HONEY, { y: 0.68 })
  col.add('metal', new CylinderGeometry(0.014, 0.014, 0.80, 8), C_BRASS, { y: 0.14, z: 0.175, rz: PI * 0.5 })
  // 吧檯上 2 只酒杯 + 黃銅小暖燈
  for (const bx of [-0.24, -0.08]) {
    col.add('timber', new CylinderGeometry(0.034, 0.038, 0.092, 12), C_PLANK_DOOR, { x: bx, y: 0.752, z: 0.04 })
    col.add('enamel', new SphereGeometry(0.034, 10, 8), 0xfff6dc, { x: bx, y: 0.80, z: 0.04, sy: 0.55 })
  }
  col.add('metal', new CylinderGeometry(0.052, 0.062, 0.024, 12), C_BRASS, { x: 0.22, y: 0.720, z: -0.02 })
  col.add('glowLamp', new CylinderGeometry(0.036, 0.032, 0.095, 10), C_GLOW_LAMP, { x: 0.22, y: 0.780, z: -0.02 })
  col.add('metal', new CylinderGeometry(0.024, 0.052, 0.028, 12), C_FORGED_IRON, { x: 0.22, y: 0.840, z: -0.02 })
  col.popTransform()

  // 東牆 3 座鍛鐵箍橡木酒桶（atlas3-barrel.webp）
  const barrelProf: ProfilePt[] = [
    [0.01, 0.0],
    [0.145, 0.005],
    [0.178, 0.14],
    [0.185, 0.24],
    [0.178, 0.34],
    [0.145, 0.475],
    [0.01, 0.48],
  ]
  const barrelGeo = makeLathe(barrelProf, 20)
  const barrelZs = [-0.28, 0.02, 0.32]
  for (let i = 0; i < barrelZs.length; i++) {
    const bz = barrelZs[i]
    col.pushTransform(0.45, floorY, bz)
    col.add('barrel', barrelGeo, WHITE, { keepSrc: i < barrelZs.length - 1 })
    for (const hy of [0.10, 0.38]) {
      col.add('metal', new TorusGeometry(0.172, 0.012, 6, 20), C_FORGED_IRON, { y: hy, rx: PI * 0.5 })
    }
    // 面向西側吧檯的黃銅酒龍頭
    col.add('metal', new CylinderGeometry(0.014, 0.016, 0.075, 8), C_BRASS, { x: -0.19, y: 0.14, rz: PI * 0.5 })
    col.add('metal', new CylinderGeometry(0.010, 0.010, 0.045, 8), C_BRASS, { x: -0.22, y: 0.125 })
    col.popTransform()
  }

  col.popTransform() // 結束右側棚
  finalizeInteriorGroup(col, mats, group, 'HalfTimber Interior', ownedGeos)
  return group
}

// ── 6. 夢幻七色彩虹（ShaderMaterial，外紅內紫粉彩柔和漸層） ──
const RAINBOW_VERT = /* glsl */ `
varying vec2 vSt;
varying float vDepth;
void main() {
  vSt = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vDepth = -mvPos.z;
  gl_Position = projectionMatrix * mvPos;
}
`

const RAINBOW_FRAG = /* glsl */ `
varying vec2 vSt;
varying float vDepth;
uniform float opacity;
uniform vec3 fogColor;
uniform float fogNear;
uniform float fogFar;

void main() {
  // vSt.y: 0 = 內緣（淡紫）, 1 = 外緣（柔紅）
  float band = (1.0 - vSt.y) * 6.0;
  vec3 cRed    = vec3(0.98, 0.42, 0.48);
  vec3 cOrange = vec3(1.00, 0.66, 0.38);
  vec3 cYellow = vec3(0.99, 0.92, 0.44);
  vec3 cGreen  = vec3(0.46, 0.90, 0.60);
  vec3 cCyan   = vec3(0.40, 0.76, 0.98);
  vec3 cIndigo = vec3(0.52, 0.56, 0.96);
  vec3 cViolet = vec3(0.76, 0.52, 0.96);

  vec3 col = mix(cRed, cOrange, smoothstep(0.0, 1.0, band));
  col = mix(col, cYellow, smoothstep(1.0, 2.0, band));
  col = mix(col, cGreen, smoothstep(2.0, 3.0, band));
  col = mix(col, cCyan, smoothstep(3.0, 4.0, band));
  col = mix(col, cIndigo, smoothstep(4.0, 5.0, band));
  col = mix(col, cViolet, smoothstep(5.0, 6.0, band));

  // 柔和夢幻粉彩提白，呼應 UE5 原圖空氣感
  col = mix(col, vec3(0.98, 0.99, 1.0), 0.22);

  float radialFade = smoothstep(0.0, 0.20, min(vSt.y, 1.0 - vSt.y));
  float arcFade = smoothstep(0.0, 0.24, min(vSt.x, 1.0 - vSt.x));
  float fogAmt = smoothstep(fogNear, max(fogNear + 1.0, fogFar * 1.45), vDepth);
  col = mix(col, fogColor, fogAmt * 0.18);

  float alpha = opacity * radialFade * arcFade * (1.0 - fogAmt * 0.30);
  if (alpha < 0.001) discard;

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

function buildRainbowMesh(spec: NonNullable<WindmillCottagesOpts['rainbow']>): {
  mesh: Mesh
  geo: BufferGeometry
  mat: ShaderMaterial
} {
  const segs = 96
  const innerR = Math.max(0.1, spec.innerR)
  const outerR = Math.max(innerR + 0.1, spec.outerR)
  const geo = new RingGeometry(innerR, outerR, segs, 1, 0, PI)
  const uv = geo.getAttribute('uv') as Float32BufferAttribute
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    uv.setXY(i, u, 0)
    uv.setXY(segs + 1 + i, u, 1)
  }
  uv.needsUpdate = true

  const mat = new ShaderMaterial({
    uniforms: {
      opacity: { value: 0 },
      fogColor: { value: new Color(0xcfe4f7) },
      fogNear: { value: 30 },
      fogFar: { value: 90 },
    },
    vertexShader: RAINBOW_VERT,
    fragmentShader: RAINBOW_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
  })

  const mesh = new Mesh(geo, mat)
  mesh.name = 'Henesys Rainbow'
  mesh.position.set(spec.x, spec.y, spec.z)
  mesh.rotation.y = spec.yaw ?? 0
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  mesh.userData.noShadow = true
  mesh.userData.noAo = true
  return { mesh, geo, mat }
}

// ── 主匯出函式 ──
export function addWindmillCottages(
  parent: Object3D,
  opts: WindmillCottagesOpts,
  pbr?: PbrLike,
): WindmillCottagesHandle {
  const root = new Group()
  root.name = 'Forest Windmill & Cottages'

  const ownedGeos: BufferGeometry[] = []
  const ownedMats: Material[] = []
  const ownedTextures = new Set<Texture>()
  const pbrOwned = new Set<Material>()
  let disposed = false

  const makePbr = (matOpts: PbrMatOpts): MeshStandardMaterial => {
    if (pbr) {
      const m = pbr.create(matOpts as unknown as Record<string, unknown>)
      pbrOwned.add(m)
      return m
    }
    const m = createFallbackStandard(matOpts)
    ownedMats.push(m)
    return m
  }

  // 共用材質表（靜態 14 + 動態 rotor 2 = 16，加彩虹最多 17 DC）
  const brickMat = makePbr({
    kind: 'cottage-brick',
    color: WHITE,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0,
    envMapIntensity: 0.42,
    normalScale: 0.82,
    tileScale: 0.90,
    albedoStrength: 0.78,
  })
  const crazyStoneMat = makePbr({
    kind: 'stone-crazy-wall',
    color: WHITE,
    vertexColors: true,
    roughness: 0.90,
    metalness: 0,
    envMapIntensity: 0.42,
    normalScale: 0.85,
    tileScale: 0.85,
    albedoStrength: 0.68,
  })
  const carvedStoneMat = makePbr({
    kind: 'stone-carved',
    color: WHITE,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0,
    envMapIntensity: 0.46,
    normalScale: 0.78,
    tileScale: 0.75,
    albedoStrength: 0.64,
  })
  const timberMat = makePbr({
    kind: 'timber-carved',
    color: WHITE,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0,
    envMapIntensity: 0.30,
    normalScale: 0.74,
    tileScale: 0.95,
    albedoStrength: 0.56,
  })
  const plankMat = makePbr({
    kind: 'wood-plank',
    color: WHITE,
    vertexColors: true,
    roughness: 0.80,
    metalness: 0,
    envMapIntensity: 0.28,
    normalScale: 0.68,
    tileScale: 1.0,
    albedoStrength: 0.68,
  })
  const plasterMat = makePbr({
    kind: 'plaster-cream',
    color: WHITE,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0,
    envMapIntensity: 0.38,
    normalScale: 0.42,
    tileScale: 1.1,
    albedoStrength: 0.46,
  })
  const mushroomMat = makePbr({
    kind: 'mushroom-cap',
    color: WHITE,
    vertexColors: true,
    roughness: 0.52,
    metalness: 0,
    envMapIntensity: 0.44,
    normalScale: 0.48,
    tileScale: 0.95,
    albedoStrength: 0.66,
    subsurface: 0.18,
  })
  const roofShingleMat = makePbr({
    kind: 'roof-shingle',
    color: WHITE,
    vertexColors: true,
    roughness: 0.70,
    metalness: 0,
    envMapIntensity: 0.56,
    normalScale: 0.85,
    tileScale: 0.90,
    albedoStrength: 0.78,
  })
  const foliageMat = makePbr({
    kind: 'ancient-moss',
    color: WHITE,
    vertexColors: true,
    roughness: 0.76,
    metalness: 0,
    envMapIntensity: 0.48,
    normalScale: 0.62,
    tileScale: 0.85,
    albedoStrength: 0.62,
    subsurface: 0.22,
  })
  const soilMat = makePbr({
    kind: 'meadow-grass',
    color: WHITE,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0,
    normalScale: 0.72,
    tileScale: 1.4,
    albedoStrength: 0.36,
    envMapIntensity: 0.22,
  })
  const terracottaMat = makePbr({
    kind: 'plaster-cream',
    color: WHITE,
    vertexColors: true,
    roughness: 0.82,
    metalness: 0,
    normalScale: 0.50,
    tileScale: 1.5,
    albedoStrength: 0.42,
    envMapIntensity: 0.32,
  })
  const eggshellMat = makePbr({
    kind: 'plaster-cream',
    color: WHITE,
    vertexColors: true,
    roughness: 0.56,
    metalness: 0,
    normalScale: 0.20,
    tileScale: 1.8,
    albedoStrength: 0.25,
    envMapIntensity: 0.42,
  })

  // 去背手繪花葉交叉卡片材質（單一合併 Mesh 控管 Draw Call，alphaTest: 0.40, depthWrite: true, transparent: false, DoubleSide）
  const flowerPlaceholderTex = makeSolidSrgbTexture(247, 185, 206)
  const leafPlaceholderTex = makeSolidSrgbTexture(110, 165, 76)
  ownedTextures.add(flowerPlaceholderTex)
  ownedTextures.add(leafPlaceholderTex)

  const makeCutoutCardMat = (placeholder: Texture, roughness: number): MeshStandardMaterial => {
    const mat = new MeshStandardMaterial({
      color: WHITE,
      map: placeholder,
      vertexColors: true,
      alphaTest: 0.40,
      depthWrite: true,
      transparent: false,
      side: DoubleSide,
      roughness,
      metalness: 0.0,
    })
    mat.onBeforeCompile = (shader: { fragmentShader: string }) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
         normal = normalize(mix(normal, normalize(mat3(viewMatrix) * vec3(0., 1., 0.)), 0.72));`,
      )
    }
    ownedMats.push(mat)
    return mat
  }
  const flowerCardsMat = makeCutoutCardMat(flowerPlaceholderTex, 0.88)
  const leafCardsMat = makeCutoutCardMat(leafPlaceholderTex, 0.84)
  const enamelMat = makePbr({
    kind: 'clock-enamel',
    color: WHITE,
    vertexColors: true,
    roughness: 0.30,
    metalness: 0.08,
    normalScale: 0.42,
    tileScale: 1.8,
    albedoStrength: 0.48,
    envMapIntensity: 0.68,
  })
  const metalMat = makePbr({
    kind: 'forged-iron',
    color: WHITE,
    vertexColors: true,
    roughness: 0.32,
    metalness: 0.82,
    normalScale: 0.85,
    tileScale: 2.0,
    albedoStrength: 0.62,
    envMapIntensity: 0.82,
  })

  // 動態風車葉片與動態門扇／石磨共用材質：嚴禁 triplanar: true，必須明確設為 false！
  const rotorWoodMat = makePbr({
    kind: 'timber-carved',
    uvMapped: true,
    triplanar: false,
    color: WHITE,
    vertexColors: true,
    roughness: 0.76,
    metalness: 0,
    envMapIntensity: 0.30,
    normalScale: 0.65,
    albedoStrength: 0.50,
  })
  const rotorSailMat = makePbr({
    kind: 'fabric-woven',
    uvMapped: true,
    triplanar: false,
    color: WHITE,
    vertexColors: true,
    roughness: 0.90,
    metalness: 0,
    envMapIntensity: 0.40,
    normalScale: 0.75,
    albedoStrength: 0.76,
    side: DoubleSide,
    transparent: true,
    opacity: 0.90,
    depthWrite: true,
    subsurface: 0.24,
  })
  const dynamicMetalMat = makePbr({
    kind: 'forged-iron',
    uvMapped: true,
    triplanar: false,
    color: WHITE,
    vertexColors: true,
    roughness: 0.32,
    metalness: 0.82,
    normalScale: 0.85,
    albedoStrength: 0.62,
    envMapIntensity: 0.82,
  })
  const dynamicStoneMat = makePbr({
    kind: 'stone-carved',
    uvMapped: true,
    triplanar: false,
    color: WHITE,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0,
    normalScale: 0.78,
    albedoStrength: 0.64,
    envMapIntensity: 0.46,
  })
  const fabricMat = makePbr({
    kind: 'fabric-woven',
    color: WHITE,
    vertexColors: true,
    roughness: 0.90,
    metalness: 0,
    normalScale: 0.65,
    tileScale: 1.6,
    albedoStrength: 0.58,
    envMapIntensity: 0.28,
  })

  // 發光窗燈與暖燈罩（手繪彩繪玻璃拱窗 + 暖金磨砂提燈玻璃，雙面支援動態門小窗內外可視，toneMapped: false）
  const windowPlaceholderTex = makeSolidSrgbTexture(255, 226, 150)
  const lampPlaceholderTex = makeSolidSrgbTexture(255, 240, 184)
  const cakeTopPlaceholderTex = makeSolidSrgbTexture(252, 232, 214)
  const cakeSidePlaceholderTex = makeSolidSrgbTexture(246, 216, 188)
  const potionPlaceholderTex = makeSolidSrgbTexture(220, 246, 255)
  const flamePlaceholderTex = makeSolidSrgbTexture(255, 178, 86)
  const barrelPlaceholderTex = makeSolidSrgbTexture(138, 92, 58)
  const shieldPlaceholderTex = makeSolidSrgbTexture(196, 162, 108)
  const libraryPlaceholderTex = makeSolidSrgbTexture(132, 92, 64)
  const parchmentPlaceholderTex = makeSolidSrgbTexture(236, 214, 172)
  const globePlaceholderTex = makeSolidSrgbTexture(168, 186, 198)
  const knitBluePlaceholderTex = makeSolidSrgbTexture(58, 92, 148)
  ownedTextures.add(windowPlaceholderTex)
  ownedTextures.add(lampPlaceholderTex)
  ownedTextures.add(cakeTopPlaceholderTex)
  ownedTextures.add(cakeSidePlaceholderTex)
  ownedTextures.add(potionPlaceholderTex)
  ownedTextures.add(flamePlaceholderTex)
  ownedTextures.add(barrelPlaceholderTex)
  ownedTextures.add(shieldPlaceholderTex)
  ownedTextures.add(libraryPlaceholderTex)
  ownedTextures.add(parchmentPlaceholderTex)
  ownedTextures.add(globePlaceholderTex)
  ownedTextures.add(knitBluePlaceholderTex)

  const glowWindowMat = new MeshBasicMaterial({
    color: WHITE,
    map: windowPlaceholderTex,
    vertexColors: true,
    side: DoubleSide,
    toneMapped: false,
  })
  glowWindowMat.color.setScalar(0.82)
  const glowLampMat = new MeshBasicMaterial({
    color: WHITE,
    map: lampPlaceholderTex,
    vertexColors: true,
    toneMapped: false,
  })
  glowLampMat.color.setScalar(0.88)

  const makeInteriorPropMat = (placeholder: Texture, roughness = 0.78, metalness = 0.04, side: Side = DoubleSide): MeshStandardMaterial => {
    const mat = new MeshStandardMaterial({
      color: WHITE,
      map: placeholder,
      vertexColors: true,
      roughness,
      metalness,
      envMapIntensity: 0.45,
      side,
    })
    ownedMats.push(mat)
    return mat
  }

  const cakeTopMat = makeInteriorPropMat(cakeTopPlaceholderTex, 0.62, 0.02)
  const cakeSideMat = makeInteriorPropMat(cakeSidePlaceholderTex, 0.66, 0.02)
  const barrelMat = makeInteriorPropMat(barrelPlaceholderTex, 0.80, 0.06)
  const shieldMat = makeInteriorPropMat(shieldPlaceholderTex, 0.48, 0.24)
  const libraryMat = makeInteriorPropMat(libraryPlaceholderTex, 0.86, 0.02)
  const parchmentMapMat = makeInteriorPropMat(parchmentPlaceholderTex, 0.88, 0.0)
  const globeMat = makeInteriorPropMat(globePlaceholderTex, 0.44, 0.14)
  const knitBlueMat = makeInteriorPropMat(knitBluePlaceholderTex, 0.92, 0.0)

  const potionGlowMat = new MeshBasicMaterial({
    color: WHITE,
    map: potionPlaceholderTex,
    vertexColors: true,
    toneMapped: false,
  })
  potionGlowMat.color.setScalar(1.06)

  const fireplaceFlameMat = new MeshBasicMaterial({
    color: WHITE,
    map: flamePlaceholderTex,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
  })
  fireplaceFlameMat.color.setScalar(1.22)

  ownedMats.push(glowWindowMat, glowLampMat, potionGlowMat, fireplaceFlameMat)

  // SSR/SSG 安全非同步載入彩繪玻璃拱窗、磨砂提燈玻璃、去背手繪花葉與 5 棟室內精繪貼圖
  if (typeof document !== 'undefined') {
    const loader = new TextureLoader()
    const loadMap = (
      url: string,
      targetMat: MeshBasicMaterial | MeshStandardMaterial,
      wrapS: typeof ClampToEdgeWrapping | typeof RepeatWrapping = ClampToEdgeWrapping,
    ): void => {
      const pending = loader.load(
        url,
        (tex: Texture) => {
          if (disposed) {
            tex.dispose()
            return
          }
          tex.colorSpace = SRGBColorSpace
          tex.wrapS = wrapS
          tex.wrapT = ClampToEdgeWrapping
          tex.anisotropy = 4
          tex.needsUpdate = true
          ownedTextures.add(tex)
          targetMat.map = tex
          targetMat.needsUpdate = true
        },
        undefined,
        () => {
          /* 載入失敗時維持佔位貼圖 */
        },
      )
      ownedTextures.add(pending)
    }
    loadMap(cottageWindowArchUrl, glowWindowMat)
    loadMap(lanternWarmGlassUrl, glowLampMat)
    loadMap(villageFlowersUrl, flowerCardsMat)
    loadMap(leafOliveSprayUrl, leafCardsMat)
    loadMap(cabinCakeTopUrl, cakeTopMat)
    loadMap(cabinCakeSideUrl, cakeSideMat)
    loadMap(cabinPotionGlowUrl, potionGlowMat)
    loadMap(cabinFireplaceFlameUrl, fireplaceFlameMat)
    loadMap(atlas3BarrelUrl, barrelMat, RepeatWrapping)
    loadMap(atlas3ShieldUrl, shieldMat)
    loadMap(loftLibraryUrl, libraryMat)
    loadMap(atlas2ParchmentMapUrl, parchmentMapMat)
    loadMap(atlas2GlobeUrl, globeMat)
    loadMap(atlas2KnitBlueUrl, knitBlueMat)
  }

  // 建置所有建築並依材質分槽
  const builder = new BatchBuilder()
  try {
    builder.setPlace(opts.windmill)
    buildWindmill(builder)

    for (const house of opts.houses) {
      builder.setPlace(house)
      switch (house.variant) {
        case 'halfTimber':
          buildHalfTimberHouse(builder)
          break
        case 'orange':
          buildOrangeHouse(builder)
          break
        case 'yellow':
          buildYellowHouse(builder)
          break
        case 'blue':
          buildBlueHouse(builder)
          break
      }
    }

    // 建置動態 rotor（局部座標以樞紐為原點）
    buildWindmillRotor(builder)
  } catch (err) {
    disposed = true
    builder.disposeRemaining()
    for (const m of ownedMats) m.dispose()
    for (const tex of ownedTextures) tex.dispose()
    ownedMats.length = 0
    ownedTextures.clear()
    throw err
  }

  const staticEntries: readonly [StaticBucket, Material, string, boolean][] = [
    ['brick', brickMat, 'Cottages Brick', false],
    ['crazyStone', crazyStoneMat, 'Cottages CrazyStone', false],
    ['carvedStone', carvedStoneMat, 'Cottages CarvedStone', false],
    ['timber', timberMat, 'Cottages Timber', false],
    ['plank', plankMat, 'Cottages Plank', false],
    ['plaster', plasterMat, 'Cottages Plaster', false],
    ['mushroom', mushroomMat, 'Cottages Mushroom', false],
    ['roofShingle', roofShingleMat, 'Cottages RoofShingle', false],
    ['foliage', foliageMat, 'Cottages Foliage', false],
    ['soil', soilMat, 'Cottages Soil', false],
    ['terracotta', terracottaMat, 'Cottages Terracotta', false],
    ['eggshell', eggshellMat, 'Cottages Eggshell', false],
    ['flowerCards', flowerCardsMat, 'Cottages FlowerCards', false],
    ['leafCards', leafCardsMat, 'Cottages LeafCards', false],
    ['enamel', enamelMat, 'Cottages Enamel', false],
    ['metal', metalMat, 'Cottages Metal', false],
    ['glowWindow', glowWindowMat, 'Cottages GlowWindow', true],
    ['glowLamp', glowLampMat, 'Cottages GlowLamp', true],
  ]

  for (const [key, mat, name, isGlow] of staticEntries) {
    const geo = builder.mergeBucket(key)
    if (!geo) continue
    ownedGeos.push(geo)
    const mesh = new Mesh(geo, mat)
    mesh.name = name
    mesh.castShadow = !isGlow
    mesh.receiveShadow = !isGlow
    if (isGlow) {
      mesh.userData.noShadow = true
      mesh.userData.noAo = true
    }
    root.add(mesh)
  }

  // 掛載動態風車轉軸（依風車 Place 定位）
  const windmillPivot = new Group()
  windmillPivot.name = 'Windmill Pivot'
  windmillPivot.position.set(opts.windmill.x, opts.windmill.y, opts.windmill.z)
  windmillPivot.rotation.y = opts.windmill.yaw
  windmillPivot.scale.setScalar(opts.windmill.scale ?? 1)
  root.add(windmillPivot)

  const rotor = new Group()
  rotor.name = 'Windmill Rotor'
  rotor.position.copy(ROTOR_HUB_LOCAL)
  rotor.userData.noShadow = true
  windmillPivot.add(rotor)

  const rotorEntries: readonly [RotorBucket, Material, string, boolean][] = [
    ['rotorWood', rotorWoodMat, 'Windmill Rotor Wood', false],
    ['rotorSail', rotorSailMat, 'Windmill Rotor Sail', true],
  ]
  for (const [key, mat, name, isTransparent] of rotorEntries) {
    const geo = builder.mergeBucket(key)
    if (!geo) continue
    ownedGeos.push(geo)
    const mesh = new Mesh(geo, mat)
    mesh.name = name
    mesh.castShadow = false
    mesh.receiveShadow = true
    mesh.userData.noShadow = true
    if (isTransparent) mesh.userData.noAo = true
    rotor.add(mesh)
  }

  builder.disposeRemaining()

  // ── 建置 5 棟獨立動態門扇與近距立體室內 interiorGroup ──
  const interiorMats: InteriorMatMap = {
    brick: brickMat,
    crazyStone: crazyStoneMat,
    carvedStone: carvedStoneMat,
    timber: timberMat,
    plank: plankMat,
    plaster: plasterMat,
    fabric: fabricMat,
    terracotta: terracottaMat,
    enamel: enamelMat,
    metal: metalMat,
    soil: soilMat,
    glowWindow: glowWindowMat,
    glowLamp: glowLampMat,
    flowerCards: flowerCardsMat,
    leafCards: leafCardsMat,
    cakeTop: cakeTopMat,
    cakeSide: cakeSideMat,
    fireplaceFlame: fireplaceFlameMat,
    potionGlow: potionGlowMat,
    library: libraryMat,
    parchmentMap: parchmentMapMat,
    globe: globeMat,
    knitBlue: knitBlueMat,
    barrel: barrelMat,
    shield: shieldMat,
  }
  const doorMats: DynamicDoorMats = {
    wood: rotorWoodMat,
    metal: dynamicMetalMat,
    window: glowWindowMat,
  }

  type ExteriorShape =
    | { kind: 'circle'; cx: number; cz: number; radius: number }
    | { kind: 'box'; cx: number; cz: number; halfW: number; halfD: number; yaw: number }

  interface CottageRuntime {
    info: CottageDoorInteriorInfo
    interiorGroup: Group
    doorPivots: { group: Group; openAngle: number }[]
    lightWorldPos: Vector3
    exteriorShapes: ExteriorShape[]
  }

  const runtimes: CottageRuntime[] = []
  let windmillInterior: WindmillInteriorResult | null = null

  const localToWorld = (place: Place, lx: number, ly: number, lz: number): { x: number; y: number; z: number } => {
    const sc = place.scale ?? 1
    const c = Math.cos(place.yaw)
    const s = Math.sin(place.yaw)
    return {
      x: place.x + (lx * c + lz * s) * sc,
      y: place.y + ly * sc,
      z: place.z + (-lx * s + lz * c) * sc,
    }
  }

  const mountPlaceGroup = (name: string, place: Place): Group => {
    const g = new Group()
    g.name = name
    g.position.set(place.x, place.y, place.z)
    g.rotation.y = place.yaw
    g.scale.setScalar(place.scale ?? 1)
    root.add(g)
    return g
  }

  const registerCottage = (key: CottageKey, place: Place): void => {
    const sc = place.scale ?? 1
    const host = mountPlaceGroup(`CottageHost_${key}`, place)
    let interiorGroup: Group
    let doorMount: Group
    let doorPivots: { group: Group; openAngle: number }[]
    let label: string
    let doorLocal: [number, number, number]
    let doorLocalYaw: number
    let doorHalfWidth: number
    let outsideLocal: [number, number, number]
    let insideLocal: [number, number, number]
    let collisionRadius: number
    let interiorRadius: number
    let floorLocalY: number
    let interiorEyeHeight: number
    let lightLocal: [number, number, number]
    let interiorZones: InteriorZone[]
    let exteriorShapes: ExteriorShape[]

    if (key === 'windmill') {
      label = '風車磨坊'
      const built = buildWindmillInterior(
        interiorMats,
        { wood: rotorWoodMat, stone: dynamicStoneMat, metal: dynamicMetalMat },
        ownedGeos,
      )
      windmillInterior = built
      interiorGroup = built.group
      const doorYaw = -0.22
      const sx = -0.96
      const sz = 0.92
      const builtDoor = buildDynamicDoorPivots(
        {
          name: 'Windmill',
          hw: 0.33,
          rectH: 0.595,
          sleeveBackDepth: doorSleeveDepth.windmill,
          doubleLeaf: true,
          frameX: sx + Math.sin(doorYaw) * 0.86,
          frameY: 0,
          frameZ: sz + Math.cos(doorYaw) * 0.86,
          frameYaw: doorYaw,
          leafFloorOffsetY: 0.138,
          doorLocalZ: 0.09,
        },
        doorMats,
        ownedGeos,
      )
      doorMount = builtDoor.mount
      doorPivots = builtDoor.result.pivots
      floorLocalY = 0.13
      doorLocalYaw = doorYaw
      doorLocal = [sx + Math.sin(doorYaw) * 0.95, floorLocalY, sz + Math.cos(doorYaw) * 0.95]
      doorHalfWidth = 0.345 * sc
      outsideLocal = [sx + Math.sin(doorYaw) * 1.95, 0.12, sz + Math.cos(doorYaw) * 1.95]
      insideLocal = [sx + Math.sin(doorYaw) * 0.12, floorLocalY, sz + Math.cos(doorYaw) * 0.12]
      collisionRadius = 2.28 * sc
      interiorRadius = 1.00 * sc
      interiorEyeHeight = 1.06 * sc
      lightLocal = [0.16, floorLocalY + 1.56, -0.14]
      const subW = localToWorld(place, sx, floorLocalY, sz)
      const mainW = localToWorld(place, 0.36, floorLocalY, -0.34)
      const passW = localToWorld(place, -0.30, floorLocalY, 0.29)
      interiorZones = [
        { kind: 'circle', cx: subW.x, cz: subW.z, radius: 0.74 * sc },
        { kind: 'box', cx: passW.x, cz: passW.z, halfW: 0.38 * sc, halfD: 0.82 * sc, yaw: place.yaw + 2.333 },
        {
          kind: 'circle',
          cx: mainW.x,
          cz: mainW.z,
          radius: 1.00 * sc,
          obstacles: [{ cx: mainW.x, cz: mainW.z, radius: 0.34 * sc }],
        },
      ]
      exteriorShapes = [
        { kind: 'circle', cx: mainW.x, cz: mainW.z, radius: 1.24 * sc },
        { kind: 'circle', cx: subW.x, cz: subW.z, radius: 1.00 * sc },
      ]
    } else if (key === 'orange') {
      label = '麵包點心橘菇屋'
      interiorGroup = buildOrangeInterior(interiorMats, ownedGeos)
      const builtDoor = buildDynamicDoorPivots(
        {
          name: 'Orange',
          hw: 0.36,
          rectH: 0.765,
          sleeveBackDepth: doorSleeveDepth.orange,
          doubleLeaf: false,
          frameX: 0,
          frameY: 0,
          frameZ: 1.69,
          frameYaw: 0,
          leafFloorOffsetY: 0.130,
          doorLocalZ: 0.02,
        },
        doorMats,
        ownedGeos,
      )
      doorMount = builtDoor.mount
      doorPivots = builtDoor.result.pivots
      floorLocalY = 0.12
      doorLocalYaw = 0
      doorLocal = [0, floorLocalY, 1.71]
      doorHalfWidth = 0.38 * sc
      outsideLocal = [0, 0.11, 2.55]
      insideLocal = [-0.08, floorLocalY, 0.76]
      collisionRadius = 1.78 * sc
      interiorRadius = 1.38 * sc
      interiorEyeHeight = 1.12 * sc
      lightLocal = [0, 1.84, -0.08]
      interiorZones = [{ kind: 'circle', cx: place.x, cz: place.z, radius: 1.38 * sc }]
      exteriorShapes = [{ kind: 'circle', cx: place.x, cz: place.z, radius: 1.78 * sc }]
    } else if (key === 'yellow') {
      label = '藥草魔藥黃菇屋'
      interiorGroup = buildYellowInterior(interiorMats, ownedGeos)
      const builtDoor = buildDynamicDoorPivots(
        {
          name: 'Yellow',
          hw: 0.36,
          rectH: 0.765,
          sleeveBackDepth: doorSleeveDepth.yellow,
          doubleLeaf: false,
          frameX: 0,
          frameY: 0,
          frameZ: 1.61,
          frameYaw: 0,
          leafFloorOffsetY: 0.130,
          doorLocalZ: 0.02,
        },
        doorMats,
        ownedGeos,
      )
      doorMount = builtDoor.mount
      doorPivots = builtDoor.result.pivots
      floorLocalY = 0.12
      doorLocalYaw = 0
      doorLocal = [0, floorLocalY, 1.63]
      doorHalfWidth = 0.38 * sc
      outsideLocal = [0, 0.11, 2.48]
      insideLocal = [-0.08, floorLocalY, 0.72]
      collisionRadius = 1.74 * sc
      interiorRadius = 1.34 * sc
      interiorEyeHeight = 1.12 * sc
      lightLocal = [0, 1.84, -0.06]
      interiorZones = [{ kind: 'circle', cx: place.x, cz: place.z, radius: 1.34 * sc }]
      exteriorShapes = [{ kind: 'circle', cx: place.x, cz: place.z, radius: 1.74 * sc }]
    } else if (key === 'blue') {
      label = '星象旅行藍菇屋'
      interiorGroup = buildBlueInterior(interiorMats, ownedGeos)
      const builtDoor = buildDynamicDoorPivots(
        {
          name: 'Blue',
          hw: 0.34,
          rectH: 0.745,
          sleeveBackDepth: doorSleeveDepth.blue,
          doubleLeaf: false,
          frameX: 0,
          frameY: 0,
          frameZ: 1.59,
          frameYaw: 0,
          leafFloorOffsetY: 0.130,
          doorLocalZ: 0.02,
        },
        doorMats,
        ownedGeos,
      )
      doorMount = builtDoor.mount
      doorPivots = builtDoor.result.pivots
      floorLocalY = 0.12
      doorLocalYaw = 0
      doorLocal = [0, floorLocalY, 1.61]
      doorHalfWidth = 0.36 * sc
      outsideLocal = [0, 0.11, 2.08]
      insideLocal = [-0.08, floorLocalY, 0.68]
      collisionRadius = 1.70 * sc
      interiorRadius = 1.30 * sc
      interiorEyeHeight = 1.10 * sc
      lightLocal = [0, 1.80, -0.08]
      interiorZones = [{ kind: 'circle', cx: place.x, cz: place.z, radius: 1.30 * sc }]
      exteriorShapes = [{ kind: 'circle', cx: place.x, cz: place.z, radius: 1.70 * sc }]
    } else {
      label = '弓箭手村半木旅棧'
      interiorGroup = buildHalfTimberInterior(interiorMats, ownedGeos)
      const builtDoor = buildDynamicDoorPivots(
        {
          name: 'HalfTimber',
          hw: 0.34,
          rectH: 0.750,
          sleeveBackDepth: doorSleeveDepth.halfTimber,
          doubleLeaf: false,
          frameX: -0.38,
          frameY: 0,
          frameZ: 0.81,
          frameYaw: 0,
          leafFloorOffsetY: 0.270,
          doorLocalZ: 0.0,
        },
        doorMats,
        ownedGeos,
      )
      doorMount = builtDoor.mount
      doorPivots = builtDoor.result.pivots
      floorLocalY = 0.26
      doorLocalYaw = 0
      doorLocal = [-0.38, floorLocalY, 0.81]
      doorHalfWidth = 0.35 * sc
      outsideLocal = [-0.38, 0.224, 1.35]
      insideLocal = [-0.46, floorLocalY, 0.04]
      collisionRadius = 1.85 * sc
      interiorRadius = 1.20 * sc
      interiorEyeHeight = 1.08 * sc
      lightLocal = [-0.14, 1.58, 0.04]
      const hallW = localToWorld(place, -0.38, floorLocalY, 0.04)
      const passW = localToWorld(place, 0.36, floorLocalY, 0.04)
      const shedWPos = localToWorld(place, 1.10, floorLocalY, 0.04)
      const shedExtPos = localToWorld(place, 1.12, floorLocalY, 0.04)
      interiorZones = [
        { kind: 'box', cx: hallW.x, cz: hallW.z, halfW: 0.67 * sc, halfD: 0.62 * sc, yaw: place.yaw },
        { kind: 'box', cx: passW.x, cz: passW.z, halfW: 0.80 * sc, halfD: 0.36 * sc, yaw: place.yaw },
        { kind: 'box', cx: shedWPos.x, cz: shedWPos.z, halfW: 0.62 * sc, halfD: 0.44 * sc, yaw: place.yaw },
      ]
      exteriorShapes = [
        { kind: 'box', cx: hallW.x, cz: hallW.z, halfW: 0.92 * sc, halfD: 0.86 * sc, yaw: place.yaw },
        { kind: 'box', cx: shedExtPos.x, cz: shedExtPos.z, halfW: 0.74 * sc, halfD: 0.58 * sc, yaw: place.yaw },
      ]
    }

    host.add(interiorGroup)
    host.add(doorMount)

    const doorWorld = localToWorld(place, doorLocal[0], doorLocal[1], doorLocal[2])
    const outsideStand = localToWorld(place, outsideLocal[0], outsideLocal[1], outsideLocal[2])
    const insideStand = localToWorld(place, insideLocal[0], insideLocal[1], insideLocal[2])
    const lightWorld = localToWorld(place, lightLocal[0], lightLocal[1], lightLocal[2])
    const worldDoorYaw = place.yaw + doorLocalYaw
    const doorNormal = { x: Math.sin(worldDoorYaw), z: Math.cos(worldDoorYaw) }

    const info: CottageDoorInteriorInfo = {
      key,
      label,
      center: { x: place.x, y: place.y, z: place.z },
      yaw: place.yaw,
      scale: sc,
      doorWorld,
      doorNormal,
      doorHalfWidth,
      outsideStand,
      insideStand,
      collisionRadius,
      interiorRadius,
      interiorZones,
      floorWorldY: place.y + floorLocalY * sc,
      interiorEyeHeight,
      interiorShowDist: 9.5,
      state: {
        interiorVisible: false,
        doorOpen: false,
        openAmount: 0,
        playerInside: false,
      },
    }

    runtimes.push({
      info,
      interiorGroup,
      doorPivots,
      lightWorldPos: new Vector3(lightWorld.x, lightWorld.y, lightWorld.z),
      exteriorShapes,
    })
  }

  registerCottage('windmill', opts.windmill)
  for (const house of opts.houses) {
    registerCottage(house.variant, house)
  }

  const localLamp = opts.externalInteriorLight ? undefined : new PointLight(0xffcb88, 0, 5.2, 1.8)
  if (localLamp) {
    localLamp.name = 'Cottages Shared Interior WarmLight'
    root.add(localLamp)
  }
  const interiorLight: InteriorLight = localLamp ?? {
    position: new Vector3(), color: new Color(0xffcb88), intensity: 0, distance: 5.2, decay: 1.8,
  }

  // ── 室內外區域與碰撞幾何輔助 ──
  const applyDoorPivots = (rt: CottageRuntime): void => {
    const amt = MathUtils.clamp(rt.info.state.openAmount, 0, 1)
    for (const p of rt.doorPivots) {
      p.group.rotation.y = p.openAngle * amt
    }
  }

  const toDoorLocal = (info: CottageDoorInteriorInfo, wx: number, wz: number): { lat: number; fwd: number } => {
    const dx = wx - info.doorWorld.x
    const dz = wz - info.doorWorld.z
    const nx = info.doorNormal.x
    const nz = info.doorNormal.z
    return {
      fwd: dx * nx + dz * nz,
      lat: dx * nz - dz * nx,
    }
  }

  const fromDoorLocal = (info: CottageDoorInteriorInfo, lat: number, fwd: number): { x: number; z: number } => {
    const nx = info.doorNormal.x
    const nz = info.doorNormal.z
    return {
      x: info.doorWorld.x + fwd * nx + lat * nz,
      z: info.doorWorld.z + fwd * nz - lat * nx,
    }
  }

  const isPointInZone = (z: InteriorZone, wx: number, wz: number, margin: number): boolean => {
    if (z.kind === 'circle') {
      const r = Math.max(0.05, (z.radius ?? 1) - margin)
      const dx = wx - z.cx
      const dz = wz - z.cz
      return dx * dx + dz * dz <= r * r
    }
    const yaw = z.yaw ?? 0
    const c = Math.cos(yaw)
    const s = Math.sin(yaw)
    const dx = wx - z.cx
    const dz = wz - z.cz
    const lx = dx * c - dz * s
    const lz = dx * s + dz * c
    const hw = z.halfW ?? 0.5
    const hd = z.halfD ?? 0.5
    const mx = hw <= 0.42 ? Math.min(margin, 0.14) : margin
    const mz = hd <= 0.42 ? Math.min(margin, 0.14) : margin
    return Math.abs(lx) <= Math.max(0.05, hw - mx) && Math.abs(lz) <= Math.max(0.05, hd - mz)
  }

  const clampPointToZone = (z: InteriorZone, wx: number, wz: number, margin: number): { x: number; z: number; distSq: number } => {
    if (z.kind === 'circle') {
      const r = Math.max(0.05, (z.radius ?? 1) - margin)
      const dx = wx - z.cx
      const dz = wz - z.cz
      const d = Math.hypot(dx, dz)
      if (d <= r) return { x: wx, z: wz, distSq: 0 }
      const inv = r / Math.max(1e-6, d)
      const cx = z.cx + dx * inv
      const cz = z.cz + dz * inv
      const ex = cx - wx
      const ez = cz - wz
      return { x: cx, z: cz, distSq: ex * ex + ez * ez }
    }
    const yaw = z.yaw ?? 0
    const c = Math.cos(yaw)
    const s = Math.sin(yaw)
    const dx = wx - z.cx
    const dz = wz - z.cz
    const lx = dx * c - dz * s
    const lz = dx * s + dz * c
    const hw = z.halfW ?? 0.5
    const hd = z.halfD ?? 0.5
    const mx = hw <= 0.42 ? Math.min(margin, 0.14) : margin
    const mz = hd <= 0.42 ? Math.min(margin, 0.14) : margin
    const limX = Math.max(0.05, hw - mx)
    const limZ = Math.max(0.05, hd - mz)
    const clx = MathUtils.clamp(lx, -limX, limX)
    const clz = MathUtils.clamp(lz, -limZ, limZ)
    const rx = z.cx + clx * c + clz * s
    const rz = z.cz - clx * s + clz * c
    const ex = rx - wx
    const ez = rz - wz
    return { x: rx, z: rz, distSq: ex * ex + ez * ez }
  }

  const isInsideAnyZone = (info: CottageDoorInteriorInfo, wx: number, wz: number, margin: number): boolean => {
    for (const z of info.interiorZones) {
      if (isPointInZone(z, wx, wz, margin)) return true
    }
    return false
  }

  const pushOutObstacles = (
    info: CottageDoorInteriorInfo,
    wx: number,
    wz: number,
    pad: number,
  ): { x: number; z: number; hit: boolean } => {
    let rx = wx
    let rz = wz
    let hit = false
    for (const z of info.interiorZones) {
      if (!z.obstacles) continue
      for (const obs of z.obstacles) {
        const dx = rx - obs.cx
        const dz = rz - obs.cz
        const minR = obs.radius + pad
        const d = Math.hypot(dx, dz)
        if (d < minR) {
          hit = true
          if (d > 1e-6) {
            const inv = minR / d
            rx = obs.cx + dx * inv
            rz = obs.cz + dz * inv
          } else {
            rx = obs.cx + info.doorNormal.x * minR
            rz = obs.cz + info.doorNormal.z * minR
          }
        }
      }
    }
    return { x: rx, z: rz, hit }
  }

  const pushOutExterior = (
    rt: CottageRuntime,
    wx: number,
    wz: number,
    pad: number,
  ): { x: number; z: number; hit: boolean } => {
    let rx = wx
    let rz = wz
    let hit = false
    for (let iter = 0; iter < 2; iter++) {
      for (const sh of rt.exteriorShapes) {
        if (sh.kind === 'circle') {
          const dx = rx - sh.cx
          const dz = rz - sh.cz
          const minR = sh.radius + pad
          const d = Math.hypot(dx, dz)
          if (d < minR) {
            hit = true
            if (d > 1e-6) {
              const inv = minR / d
              rx = sh.cx + dx * inv
              rz = sh.cz + dz * inv
            } else {
              rx = sh.cx + rt.info.doorNormal.x * minR
              rz = sh.cz + rt.info.doorNormal.z * minR
            }
          }
        } else {
          const c = Math.cos(sh.yaw)
          const s = Math.sin(sh.yaw)
          const dx = rx - sh.cx
          const dz = rz - sh.cz
          const lx = dx * c - dz * s
          const lz = dx * s + dz * c
          const limW = sh.halfW + pad
          const limD = sh.halfD + pad
          if (Math.abs(lx) < limW && Math.abs(lz) < limD) {
            hit = true
            const penX = limW - Math.abs(lx)
            const penZ = limD - Math.abs(lz)
            let nlx = lx
            let nlz = lz
            if (penX < penZ) nlx = lx >= 0 ? limW : -limW
            else nlz = lz >= 0 ? limD : -limD
            rx = sh.cx + nlx * c + nlz * s
            rz = sh.cz - nlx * s + nlz * c
          }
        }
      }
    }
    return { x: rx, z: rz, hit }
  }

  const cottagesReadonly: readonly CottageDoorInteriorInfo[] = runtimes.map((r) => r.info)

  // 選配七色彩虹
  let rainbowMesh: Mesh | null = null
  let rainbowMat: ShaderMaterial | null = null
  if (opts.rainbow) {
    const built = buildRainbowMesh(opts.rainbow)
    rainbowMesh = built.mesh
    rainbowMat = built.mat
    ownedGeos.push(built.geo)
    ownedMats.push(built.mat)
    root.add(rainbowMesh)
  }

  parent.add(root)

  let lastTime = 0
  let hasUpdated = false
  let rainbowAlpha = -1
  let currentWarmGain = 1.0

  return {
    group: root,
    interiorLight,
    cottages: cottagesReadonly,
    update(
      t: number,
      storm: number,
      gust: number,
      night: boolean,
      dusk: number,
      dread: number,
      overcast: number,
      fogColor: Color,
      fogNear: number,
      fogFar: number,
      paused: boolean,
      bloom: boolean,
    ): void {
      if (disposed) return

      const rawDt = hasUpdated ? t - lastTime : 0
      lastTime = t
      hasUpdated = true
      const dt = paused ? 0 : MathUtils.clamp(rawDt, 0, 2)

      // 風車四葉隨風平順旋轉，paused 時凍結
      if (dt > 0) {
        const speed = 0.34 + Math.max(0, gust) * 0.14 + Math.max(0, storm) * 0.22
        rotor.rotation.z -= dt * speed
      }

      // 同步驅動風車室內石磨盤、垂直木軸、冠狀木齒輪與咬合從動齒輪（10:16 齒比即時咬合）
      if (windmillInterior) {
        windmillInterior.millPinionPivot.rotation.z = rotor.rotation.z
        windmillInterior.millShaftPivot.rotation.y = rotor.rotation.z * 0.625
      }

      // 發光窗燈、魔藥瓶與暖燈罩亮度：白天自然溫潤，黃昏至夜晚平滑升溫
      const warm = Math.max(night ? 1 : 0, MathUtils.clamp(dusk, 0, 1))
      const dreadDim = 1 - 0.35 * MathUtils.clamp(dread, 0, 1)
      const nightWin = bloom ? 1.56 : 1.26
      const nightLamp = bloom ? 1.72 : 1.38
      const flicker = paused ? 1.0 : 1.0 + 0.028 * Math.sin(t * 2.7 + 0.4) + 0.012 * Math.sin(t * 6.3 + 1.9)
      const winGain = MathUtils.lerp(0.82, nightWin * flicker, warm) * dreadDim
      const lampGain = MathUtils.lerp(0.88, nightLamp * flicker, warm) * dreadDim
      glowWindowMat.color.setScalar(winGain)
      glowLampMat.color.setScalar(lampGain)
      potionGlowMat.color.setScalar(MathUtils.lerp(1.04, (bloom ? 1.48 : 1.24) * flicker, warm) * dreadDim)
      fireplaceFlameMat.color.setScalar((1.16 + 0.14 * flicker) * dreadDim)
      currentWarmGain = MathUtils.lerp(1.85, 2.55, warm) * dreadDim

      // 夢幻七色彩虹：晴天淡雅（~0.31），隨 night / overcast / dread / storm 平滑漸淡至 0
      if (rainbowMesh && rainbowMat) {
        const daylight = night ? 0 : MathUtils.clamp(1 - dusk, 0, 1)
        const clearSky = MathUtils.clamp(1 - overcast, 0, 1)
        const calm = MathUtils.clamp(1 - dread, 0, 1) * MathUtils.clamp(1 - storm, 0, 1)
        const vis = smoothstep(20, 32, fogFar)
        const target = 0.31 * daylight * clearSky * calm * vis

        if (rainbowAlpha < 0) {
          rainbowAlpha = target
        } else if (!paused && dt > 0) {
          const blend = 1 - Math.exp(-dt * 2.2)
          rainbowAlpha += (target - rainbowAlpha) * blend
          if (target === 0 && rainbowAlpha < 0.0004) rainbowAlpha = 0
        }

        rainbowMat.uniforms.opacity.value = rainbowAlpha
        rainbowMat.uniforms.fogColor.value.copy(fogColor)
        rainbowMat.uniforms.fogNear.value = fogNear
        rainbowMat.uniforms.fogFar.value = fogFar
        rainbowMesh.visible = rainbowAlpha > 0.0005
      }
    },
    updateProximity(
      px: number,
      py: number,
      pz: number,
      dt: number,
      proxOpts?: ProximityUpdateOpts,
    ): ProximityUpdateResult {
      if (disposed || runtimes.length === 0) {
        return { nearestDoorIdx: -1, insideCottageKey: null, floorY: null, eyeHeight: null }
      }
      const autoOpen = proxOpts?.autoOpen !== false
      const autoOpenDist = proxOpts?.autoOpenDist ?? 1.60
      const paused = proxOpts?.paused === true
      const safeDt = paused ? 0 : MathUtils.clamp(dt, 0, 0.25)

      let nearestDoorIdx = -1
      let nearestDoorDist = Infinity
      let nearestCenterRt: CottageRuntime | null = null
      let nearestCenterDist = Infinity
      let insideRt: CottageRuntime | null = null

      for (let i = 0; i < runtimes.length; i++) {
        const rt = runtimes[i]
        const info = rt.info
        const st = info.state

        // 1. 遲滯距離切換室內可見性（<= 9.5m 開、> 10.2m 關 → 遠距 0 DC）
        const centerDist = Math.hypot(px - info.center.x, (py - info.center.y) * 0.35, pz - info.center.z)
        if (!st.interiorVisible && centerDist <= info.interiorShowDist) {
          st.interiorVisible = true
        } else if (st.interiorVisible && centerDist > info.interiorShowDist + 0.7) {
          st.interiorVisible = false
        }
        rt.interiorGroup.visible = st.interiorVisible

        if (centerDist < nearestCenterDist) {
          nearestCenterDist = centerDist
          nearestCenterRt = rt
        }

        // 2. 偵測玩家是否已在室內或位於門前扇區
        const doorDist = Math.hypot(px - info.doorWorld.x, pz - info.doorWorld.z)
        if (doorDist < nearestDoorDist) {
          nearestDoorDist = doorDist
          nearestDoorIdx = i
        }
        const { lat, fwd } = toDoorLocal(info, px, pz)
        const inZone = isInsideAnyZone(info, px, pz, -0.02)
        const inOpenThreshold = (st.doorOpen || st.openAmount >= 0.45) && Math.abs(lat) <= info.doorHalfWidth && fwd >= -0.55 && fwd <= 0.05
        const isInside = inZone || inOpenThreshold
        st.playerInside = isInside
        if (isInside && !insideRt) insideRt = rt

        if (autoOpen) {
          const inFrontSector =
            doorDist <= autoOpenDist &&
            fwd >= -0.25 &&
            fwd <= autoOpenDist &&
            Math.abs(lat) <= Math.max(1.15, info.doorHalfWidth + 0.75)
          const insideNearDoor = isInside && doorDist <= 1.35
          if (inFrontSector || insideNearDoor) {
            st.doorOpen = true
          } else if (!isInside && doorDist > 2.6) {
            st.doorOpen = false
          }
        }

        // 3. 平滑更新門扇開合角
        const targetOpen = st.doorOpen ? 1 : 0
        if (safeDt > 0) {
          const blend = 1 - Math.exp(-safeDt * 6.5)
          st.openAmount += (targetOpen - st.openAmount) * blend
          if (Math.abs(targetOpen - st.openAmount) < 0.002) st.openAmount = targetOpen
        }
        applyDoorPivots(rt)
      }

      // 4. 共用跟隨式室內暖光 PointLight：僅距最近 1 棟 < 5.5m 且門已開或已在室內時點亮
      const activeLightRt = insideRt ?? nearestCenterRt
      const activeLightDist = activeLightRt
        ? Math.hypot(px - activeLightRt.info.center.x, pz - activeLightRt.info.center.z)
        : Infinity
      if (
        activeLightRt &&
        activeLightDist < 5.5 &&
        activeLightRt.info.state.interiorVisible &&
        (activeLightRt.info.state.playerInside || activeLightRt.info.state.doorOpen || activeLightRt.info.state.openAmount > 0.05)
      ) {
        const w = activeLightRt.info.state.playerInside
          ? 1.0
          : MathUtils.clamp(activeLightRt.info.state.openAmount, 0.18, 1.0)
        interiorLight.position.copy(activeLightRt.lightWorldPos)
        interiorLight.intensity = currentWarmGain * w
      } else {
        interiorLight.intensity = 0
      }

      return {
        nearestDoorIdx,
        insideCottageKey: insideRt ? insideRt.info.key : null,
        floorY: insideRt ? insideRt.info.floorWorldY : null,
        eyeHeight: insideRt ? insideRt.info.interiorEyeHeight : null,
      }
    },
    setDoorOpen(key: CottageKey, open: boolean): void {
      if (disposed) return
      for (const rt of runtimes) {
        if (rt.info.key === key) {
          rt.info.state.doorOpen = open
          rt.info.state.openAmount = open ? 1 : 0
          applyDoorPivots(rt)
        }
      }
    },
    resolveCollision(
      prevWx: number,
      prevWz: number,
      nextWx: number,
      nextWz: number,
      playerRadius = 0.28,
    ): CollisionResolveResult {
      let x = nextWx
      let z = nextWz
      let hitWall = false
      let insideKey: CottageKey | null = null
      let floorY: number | null = null
      let eyeHeight: number | null = null

      const pRad = MathUtils.clamp(playerRadius, 0.08, 0.55)
      const wallMargin = Math.min(pRad, 0.22)

      for (const rt of runtimes) {
        const info = rt.info
        const boundR = info.collisionRadius + pRad + 1.8
        const dPrev = Math.hypot(prevWx - info.center.x, prevWz - info.center.z)
        const dNext = Math.hypot(x - info.center.x, z - info.center.z)
        if (dPrev > boundR && dNext > boundR) continue

        const doorPassable = info.state.doorOpen || info.state.openAmount >= 0.45
        const channelHalfW = Math.max(0.10, info.doorHalfWidth - 0.14)
        const prevD = toDoorLocal(info, prevWx, prevWz)
        const nextD = toDoorLocal(info, x, z)

        const prevInZones = isInsideAnyZone(info, prevWx, prevWz, 0.0)
        const prevInDoorPocket = doorPassable && Math.abs(prevD.lat) <= channelHalfW && prevD.fwd >= -0.75 && prevD.fwd <= 0.08
        const wasInside = prevInZones || prevInDoorPocket

        // 檢查段 prev -> next 是否有穿越門洞中線 fwd = 0 且落在 |lateral| <= doorHalfWidth - 0.14 通道內
        let crossedDoorChannel = false
        if (doorPassable) {
          if (Math.abs(nextD.lat) <= channelHalfW && nextD.fwd >= -0.75 && nextD.fwd <= 0.95) {
            crossedDoorChannel = true
          } else if ((prevD.fwd >= 0 && nextD.fwd < 0) || (prevD.fwd <= 0 && nextD.fwd > 0)) {
            const tCross = prevD.fwd / Math.max(1e-6, prevD.fwd - nextD.fwd)
            const crossLat = prevD.lat + (nextD.lat - prevD.lat) * tCross
            if (Math.abs(crossLat) <= channelHalfW) crossedDoorChannel = true
          }
        }

        if (wasInside) {
          // 已在屋內：若門開且沿門洞通道向外走出則放行
          if (doorPassable && Math.abs(nextD.lat) <= channelHalfW && nextD.fwd >= -0.75) {
            if (nextD.fwd > 0.28) {
              // 已順利步出門外
              continue
            }
            // 正穿越門檻，放行並回報本屋地板高度
            if (nextD.fwd <= 0.05) {
              insideKey = info.key
              floorY = info.floorWorldY
              eyeHeight = info.interiorEyeHeight
            }
            continue
          }

          // 仍於室內：檢查是否落在合法室內區域聯集（或門開時的門檻入口袋）
          const inOpenEntry = doorPassable && Math.abs(nextD.lat) <= channelHalfW && nextD.fwd >= -0.75 && nextD.fwd <= 0.28
          if (!isInsideAnyZone(info, x, z, wallMargin) && !inOpenEntry) {
            let bestX = x
            let bestZ = z
            let bestD2 = Infinity
            for (const zone of info.interiorZones) {
              const clamped = clampPointToZone(zone, x, z, wallMargin)
              if (clamped.distSq < bestD2) {
                bestD2 = clamped.distSq
                bestX = clamped.x
                bestZ = clamped.z
              }
            }
            if (doorPassable && nextD.fwd > -0.75 && nextD.fwd < 0.35 && Math.abs(nextD.lat) < info.doorHalfWidth + 0.30) {
              const cLat = MathUtils.clamp(nextD.lat, -channelHalfW, channelHalfW)
              const cFwd = MathUtils.clamp(nextD.fwd, -0.75, 0.25)
              const pt = fromDoorLocal(info, cLat, cFwd)
              const ex = pt.x - x
              const ez = pt.z - z
              const d2 = ex * ex + ez * ez
              if (d2 < bestD2) {
                bestD2 = d2
                bestX = pt.x
                bestZ = pt.z
              }
            }
            x = bestX
            z = bestZ
            hitWall = true
          }

          // 避開室內中央障礙（如風車中央石磨）
          const obsRes = pushOutObstacles(info, x, z, wallMargin)
          if (obsRes.hit) {
            x = obsRes.x
            z = obsRes.z
            hitWall = true
          }

          insideKey = info.key
          floorY = info.floorWorldY
          eyeHeight = info.interiorEyeHeight
          continue
        }

        // 原在屋外：若門開且對準門洞通道進入室內，則放行並進行室內防穿壁檢查
        if (doorPassable && crossedDoorChannel) {
          if (nextD.fwd < 0) {
            if (!isInsideAnyZone(info, x, z, wallMargin) && !(Math.abs(nextD.lat) <= channelHalfW && nextD.fwd >= -0.75)) {
              let bestX = x
              let bestZ = z
              let bestD2 = Infinity
              for (const zone of info.interiorZones) {
                const clamped = clampPointToZone(zone, x, z, wallMargin)
                if (clamped.distSq < bestD2) {
                  bestD2 = clamped.distSq
                  bestX = clamped.x
                  bestZ = clamped.z
                }
              }
              x = bestX
              z = bestZ
              hitWall = true
            }
            const obsRes = pushOutObstacles(info, x, z, wallMargin)
            if (obsRes.hit) {
              x = obsRes.x
              z = obsRes.z
              hitWall = true
            }
            insideKey = info.key
            floorY = info.floorWorldY
            eyeHeight = info.interiorEyeHeight
          }
          continue
        }

        // 原在屋外且門關閉或未對準門洞：執行外牆實體阻擋
        const extRes = pushOutExterior(rt, x, z, pRad)
        if (extRes.hit) {
          x = extRes.x
          z = extRes.z
          hitWall = true
        }
      }

      return { x, z, hitWall, insideKey, floorY, eyeHeight }
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      interiorLight.intensity = 0
      localLamp?.dispose()
      root.removeFromParent()
      for (const geo of ownedGeos) geo.dispose()
      for (const mat of ownedMats) {
        if (!pbrOwned.has(mat)) mat.dispose()
      }
      for (const tex of ownedTextures) tex.dispose()
      ownedGeos.length = 0
      ownedMats.length = 0
      ownedTextures.clear()
      pbrOwned.clear()
      runtimes.length = 0
      windmillInterior = null
      root.clear()
    },
  }
}
