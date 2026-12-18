import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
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
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
  type MeshStandardMaterialParameters,
  type Side,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Place = { x: number; y: number; z: number; yaw: number; scale?: number }
export type CottageVariant = 'orange' | 'yellow' | 'blue' | 'halfTimber'

export interface WindmillCottagesOpts {
  windmill: Place
  houses: (Place & { variant: CottageVariant })[]
  rainbow?: { x: number; y: number; z: number; innerR: number; outerR: number; yaw?: number }
}

export interface WindmillCottagesHandle {
  group: Object3D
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
  | 'fabric-woven'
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
  | 'foliage'
  | 'smooth'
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
const C_FENCE_WHITE = 0xf4f1ea
const C_SAIL_CREAM = 0xf7eedc
const C_SAIL_STRIPE = 0xebe0c9

const C_NEST_BASE = 0x7f6835
const C_NEST_MID = 0x9b8248
const C_NEST_LIGHT = 0xb79d5f
const C_EGG_WHITE = 0xf7f4ec
const C_POT_PINK = 0xe88a78
const C_POT_RIM = 0xf09c8a
const C_SOIL = 0x4a3325
const C_MAILBOX_RED = 0xd84b45

const C_LEAF_DEEP = 0x3f7a2f
const C_LEAF_MID = 0x599b3c
const C_LEAF_BRIGHT = 0x7ec04c
const C_FLOWER_WHITE = 0xfcf0f4
const C_FLOWER_PINK = 0xf7b9ce
const C_FLOWER_LILAC = 0xb9c2f5
const C_FLOWER_YELLOW = 0xffe484

const C_BRASS = 0xe6b960
const C_IRON = 0x9aa2ad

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

// ── 幾何安全工具 ──
function makeLathe(profile: readonly ProfilePt[], segments: number, phiStart = 0, phiLength = TAU): BufferGeometry {
  const pts = profile.map(([r, y]) => new Vector2(Math.max(0.0008, r), y))
  const geo = new LatheGeometry(pts, segments, phiStart, phiLength)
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
      foliage: [],
      smooth: [],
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

/** 在目前座標原點（面向 +Z）建置一朵 5 瓣立體小花。 */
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
  b.pushTransform(x, y, z, tiltX, 0, tiltZ)
  b.add('foliage', new CylinderGeometry(0.008, 0.011, stemH, 5), C_LEAF_DEEP, { y: stemH * 0.5 })
  const headY = stemH
  const petalGeo = new SphereGeometry(petalR, 5, 4)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU
    b.add('smooth', petalGeo, petalHex, {
      x: Math.cos(a) * petalR * 1.05,
      y: headY,
      z: Math.sin(a) * petalR * 1.05,
      sx: 1.05,
      sy: 0.36,
      sz: 0.78,
      ry: -a,
      rx: 0.18,
      keepSrc: i < 4,
    })
  }
  b.add('smooth', new SphereGeometry(petalR * 0.58, 5, 4), C_FLOWER_YELLOW, { y: headY + petalR * 0.2, sy: 0.55 })
  b.popTransform()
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

  // 暖金發光圓拱玻璃（置於圓牆外緣且明確淨空在窗櫺後方）
  const glass = extrudeCentered(makeArchShape(hw * 0.96, rectH, 16), 0.018, 0, 0, 1)
  b.add('glowWindow', glass, C_GLOW_WIN, { z: 0.028 })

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
    b.add('smooth', new RoundedBoxGeometry(bw - 0.04, 0.028, bd - 0.04, 1, 0.006), C_SOIL, { y: by - 0.004, z: bz })

    const leafGeo = new SphereGeometry(0.055, 7, 5)
    const leafColors = [C_LEAF_DEEP, C_LEAF_MID, C_LEAF_BRIGHT]
    for (let i = 0; i < 8; i++) {
      const fx = MathUtils.lerp(-bw * 0.36, bw * 0.36, i / 7) + (rng() - 0.5) * 0.03
      const fz = bz + (rng() - 0.5) * 0.08
      b.add('foliage', leafGeo, leafColors[i % leafColors.length], {
        x: fx,
        y: by + 0.032 + rng() * 0.025,
        z: fz,
        sx: 1.0 + rng() * 0.4,
        sy: 0.55,
        sz: 0.85,
        ry: rng() * TAU,
        rx: (rng() - 0.5) * 0.45,
        keepSrc: i < 7,
      })
    }
    const palette = [C_FLOWER_PINK, C_FLOWER_WHITE, C_FLOWER_LILAC, C_FLOWER_YELLOW]
    for (let i = 0; i < 4; i++) {
      const fx = MathUtils.lerp(-bw * 0.30, bw * 0.30, i / 3)
      const fz = bz + (i % 2 === 0 ? 0.025 : -0.02)
      addTinyFlower(b, fx, by + 0.02, fz, 0.075 + (i % 2) * 0.035, 0.028, palette[i % palette.length], 0.14, (rng() - 0.5) * 0.25)
    }
  }
}

/** 建置深凹圓拱百葉窗（風車主高塔用）。 */
function addLouveredArchWindow(b: BatchBuilder, hw: number, rectH: number, frameThick: number, depth: number): void {
  const outer = extrudeCentered(makeArchFrameShape(hw + frameThick, rectH, frameThick, 20), depth, 0.018, 0.018, 2)
  b.add('timber', outer, C_TIMBER_DARK, { z: depth * 0.30 })

  const inner = extrudeCentered(makeArchFrameShape(hw + frameThick * 0.35, rectH, frameThick * 0.38, 18), depth * 0.66, 0.012, 0.012, 2)
  b.add('timber', inner, C_TIMBER_MID, { z: depth * 0.14 })

  // 內凹深木底背與暖金柔光底（置於圓塔外緣避免穿牆）
  const backWall = extrudeCentered(makeArchShape(hw * 0.98, rectH, 16), 0.06, 0, 0, 1)
  b.add('timber', backWall, C_TIMBER_INNER, { z: -0.02 })
  const backGlow = extrudeCentered(makeArchShape(hw * 0.92, rectH, 16), 0.016, 0, 0, 1)
  b.add('glowWindow', backGlow, C_GLOW_WIN_SOFT, { z: 0.024 })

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

/** 建置雙層倒角圓拱木門（含上部半圓暖金小窗與黃銅門把）。 */
function addArchedWoodDoor(b: BatchBuilder, hw: number, rectH: number, doubleLeaf: boolean): void {
  const frameT = 0.075
  const frameD = 0.14
  b.add('timber', extrudeCentered(makeArchFrameShape(hw + frameT, rectH, frameT, 14), frameD, 0.015, 0.015, 1), C_TIMBER_DARK, {
    z: frameD * 0.35,
  })
  b.add('timber', extrudeCentered(makeArchFrameShape(hw + frameT * 0.3, rectH, frameT * 0.35, 14), frameD * 0.7, 0.010, 0.010, 1), C_TIMBER_MID, {
    z: frameD * 0.22,
  })

  // 門扇本體
  b.add('plank', extrudeCentered(makeArchShape(hw * 0.96, rectH, 18), 0.055, 0.008, 0.008, 2), C_PLANK_DOOR, {
    z: 0.02,
    ao: true,
    aoMin: 0.72,
    aoTop: 0.45,
  })

  if (doubleLeaf) {
    // 雙門中縫壓條（淨空 >= 12 mm）
    b.add('timber', new RoundedBoxGeometry(0.024, rectH + hw * 0.92, 0.018, 1, 0.005), C_TIMBER_INNER, {
      y: (rectH + hw * 0.92) * 0.5,
      z: 0.062,
    })
    // 雙門黃銅把手
    for (const s of [-1, 1]) {
      b.add('metal', new SphereGeometry(0.032, 10, 8), C_BRASS, { x: s * 0.075, y: rectH * 0.62, z: 0.088 })
    }
  } else {
    // 單門上部半圓暖金小窗（還原圖 5 / 圖 6）
    const winR = hw * 0.50
    const winY = rectH * 0.86
    const semi = new Shape()
    semi.moveTo(-winR, 0)
    semi.lineTo(winR, 0)
    for (let i = 1; i < 14; i++) {
      const a = (i / 14) * PI
      semi.lineTo(Math.cos(a) * winR, Math.sin(a) * winR)
    }
    semi.closePath()
    b.add('glowWindow', extrudeCentered(semi, 0.014, 0, 0, 1), C_GLOW_WIN, { y: winY, z: 0.064 })
    b.add('timber', extrudeCentered(makeDomeAwningShape(winR * 0.96, 0.032, 0.012, 14), 0.026, 0.006, 0.006, 1), C_TIMBER_DARK, {
      y: winY,
      z: 0.072,
    })
    b.add('timber', new RoundedBoxGeometry(winR * 2.15, 0.028, 0.028, 1, 0.006), C_TIMBER_DARK, {
      y: winY - 0.006,
      z: 0.072,
    })
    // 黃銅圓門把與背板
    b.add('metal', new RoundedBoxGeometry(0.048, 0.11, 0.014, 1, 0.005), C_BRASS, { x: -hw * 0.56, y: rectH * 0.58, z: 0.064 })
    b.add('metal', new SphereGeometry(0.034, 10, 8), C_BRASS, { x: -hw * 0.56, y: rectH * 0.60, z: 0.095 })
  }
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

  // 兩側門廊矮側牆（微嵌入主體避免露縫，底部下探 BASE_SINK_Y）
  for (const s of [-1, 1]) {
    b.add(sideWallBucket, new RoundedBoxGeometry(0.14, colH - BASE_SINK_Y, porchDepth + 0.34, 2, 0.022), sideWallHex, {
      x: s * (colX - 0.02),
      y: (colH + BASE_SINK_Y) * 0.5,
      z: frontZ * 0.5 - 0.12,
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
    b.add('timber', new CylinderGeometry(0.072, 0.076, porchDepth + 0.42, 12), C_PLANK_HONEY, {
      x: s * colX,
      y: colH + 0.04,
      z: frontZ * 0.5 - 0.04,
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
  const awningLen = porchDepth + 0.48
  const outerAwning = extrudeCentered(makeBellAwningShape(0.68, 0.78, 0.30, 0.18, 28), awningLen, 0.036, 0.036, 3)
  b.add('mushroom', outerAwning, capHex, {
    y: colH - 0.14,
    z: frontZ * 0.5 + 0.02,
  })
  const innerAwning = extrudeCentered(makeBellAwningShape(0.66, 0.75, 0.28, 0.07, 26), awningLen - 0.08, 0.016, 0.016, 2)
  b.add('mushroom', innerAwning, rimHex, {
    y: colH - 0.21,
    z: frontZ * 0.5 + 0.02,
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

  // 門前紮實貼地石踏板
  b.add('carvedStone', new RoundedBoxGeometry(1.18, 0.11 - BASE_SINK_Y, 0.46, 3, 0.032), C_STONE_CARVED, {
    y: (0.11 + BASE_SINK_Y) * 0.5,
    z: frontZ + 0.10,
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

/** 建置 1 圈底部突出圓角石塊踢腳。 */
function addStonePlinthRing(
  b: BatchBuilder,
  radius: number,
  count: number,
  skipAngle?: { center: number; halfWidth: number },
  seed = 11,
): void {
  const rng = createRng(seed)
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU
    if (skipAngle) {
      let da = a - skipAngle.center
      while (da > PI) da -= TAU
      while (da < -PI) da += TAU
      if (Math.abs(da) < skipAngle.halfWidth) continue
    }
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

/** 建置一簇翠綠立體青苔葉團（可選點綴小花）。 */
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
  const unit = new SphereGeometry(1, 5, 4)
  const greens = [C_LEAF_DEEP, C_LEAF_MID, C_LEAF_BRIGHT]
  for (let i = 0; i < leafCount; i++) {
    const ang = rng() * TAU
    const dist = Math.sqrt(rng()) * spread
    const r = 0.042 + rng() * 0.038
    b.add('foliage', unit, greens[i % greens.length], {
      x: cx + Math.cos(ang) * dist,
      y: cy + (rng() - 0.35) * spread * 0.42,
      z: cz + Math.sin(ang) * dist,
      sx: r * 1.15,
      sy: r * 0.55,
      sz: r * 0.88,
      ry: rng() * TAU,
      rx: (rng() - 0.5) * 0.7,
      rz: (rng() - 0.5) * 0.7,
      keepSrc: i < leafCount - 1,
    })
  }
  const fColors = [C_FLOWER_LILAC, C_FLOWER_WHITE, C_FLOWER_PINK]
  for (let i = 0; i < flowers; i++) {
    const ang = rng() * TAU
    const dist = rng() * spread * 0.7
    addTinyFlower(
      b,
      cx + Math.cos(ang) * dist,
      cy + 0.02,
      cz + Math.sin(ang) * dist,
      0.065 + rng() * 0.03,
      0.024,
      fColors[i % fColors.length],
      (rng() - 0.5) * 0.3,
      (rng() - 0.5) * 0.3,
    )
  }
}

/** 建置一條沿 3D 曲線垂掛的青苔常春藤（細藤 + 葉片）。 */
function addHangingVine(b: BatchBuilder, pts: Vector3[], leaves: number, rng: () => number): void {
  const curve = new CatmullRomCurve3(pts)
  b.add('foliage', new TubeGeometry(curve, Math.max(8, leaves * 2), 0.011, 5, false), C_LEAF_DEEP)
  const unit = new SphereGeometry(1, 5, 4)
  const greens = [C_LEAF_MID, C_LEAF_BRIGHT, C_LEAF_DEEP]
  for (let i = 0; i < leaves; i++) {
    const t = MathUtils.lerp(0.06, 0.98, i / Math.max(1, leaves - 1))
    const p = curve.getPoint(t)
    const side = i % 2 === 0 ? 1 : -1
    const sz = MathUtils.lerp(0.052, 0.030, t) * (0.85 + rng() * 0.3)
    b.add('foliage', unit, greens[i % greens.length], {
      x: p.x + side * sz * 0.65,
      y: p.y,
      z: p.z + (rng() - 0.5) * 0.025,
      sx: sz * 1.1,
      sy: sz * 0.42,
      sz: sz * 0.82,
      rx: 0.45 + (rng() - 0.5) * 0.4,
      ry: rng() * TAU,
      rz: side * 0.5,
      keepSrc: i < leaves - 1,
    })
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

function buildWindmill(b: BatchBuilder): void {
  const rng = createRng(101)
  const mx = 0.36
  const mz = -0.34

  // ── 主高塔（總高 ~6.8 m，40 邊微上收石磚） ──
  b.pushTransform(mx, 0, mz)

  const lowerWall: ProfilePt[] = [
    [1.18, BASE_SINK_Y],
    [1.18, 0.20],
    [1.13, 1.45],
    [1.04, 2.75],
  ]
  b.add('brick', makeLathe(lowerWall, 40), C_BRICK_WARM, { ao: true, aoMin: 0.62, aoTop: 0.78 })
  addStonePlinthRing(b, 1.21, 18, { center: -2.35, halfWidth: 0.62 }, 17)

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
  b.add('brick', makeLathe(subWall, 40), C_BRICK_LIGHT, { ao: true, aoMin: 0.62, aoTop: 0.72 })
  addStonePlinthRing(b, 0.95, 12, { center: -0.22, halfWidth: 0.72 }, 29)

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
  // 外層厚實多邊形灰石大門拱
  b.add('crazyStone', extrudeCentered(makeArchFrameShape(0.56, 0.78, 0.18, 22), 0.36, 0.034, 0.034, 3), C_STONE_ARCH, {
    y: BASE_SINK_Y * 0.35,
    z: 0.16,
    ao: true,
    aoMin: 0.64,
    aoTop: 0.68,
  })
  // 內層倒角雕刻石門拱
  b.add('carvedStone', extrudeCentered(makeArchFrameShape(0.41, 0.76, 0.065, 20), 0.32, 0.018, 0.018, 2), C_STONE_CARVED, {
    z: 0.14,
    ao: true,
    aoMin: 0.66,
    aoTop: 0.62,
  })
  // 9 塊立體倒角楔形石拱
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * PI
    const isKey = i === 4
    b.add(
      'carvedStone',
      new RoundedBoxGeometry(isKey ? 0.17 : 0.135, isKey ? 0.20 : 0.165, 0.075, 1, 0.020),
      i % 2 === 0 ? C_STONE_ARCH : C_STONE_CARVED,
      {
        x: Math.cos(a) * 0.47,
        y: 0.78 + Math.sin(a) * 0.47,
        z: 0.355,
        rz: a - PI * 0.5,
      },
    )
  }
  // 深凹弧頂雙木門（置於圓牆外緣避免被弧牆穿模）
  b.pushTransform(0, 0.02, 0.09)
  addArchedWoodDoor(b, 0.33, 0.70, true)
  b.popTransform()
  b.popTransform()

  // ── 副塔原圖同款立體深框倒角老虎窗（還原 1_1797586294205.jpg！） ──
  const dormYaw = -0.22
  b.pushTransform(Math.sin(dormYaw) * 0.89, 1.72, Math.cos(dormYaw) * 0.89, 0, dormYaw, 0)
  // 頂部胖嘟嘟黃菇弧形小帽簷
  b.add('mushroom', extrudeCentered(makeDomeAwningShape(0.24, 0.095, 0.18, 22), 0.38, 0.026, 0.026, 3), C_YELLOW_CAP, {
    y: 0.78,
    z: 0.14,
  })
  // 雙層倒角深胡桃木瘦高圓拱厚框
  b.add('timber', extrudeCentered(makeArchFrameShape(0.25, 0.76, 0.068, 22), 0.34, 0.018, 0.018, 3), C_TIMBER_DARK, {
    z: 0.13,
  })
  b.add('timber', extrudeCentered(makeArchFrameShape(0.20, 0.75, 0.036, 20), 0.24, 0.012, 0.012, 2), C_TIMBER_MID, {
    z: 0.12,
  })
  // 內凹深木底背（稍微暗暖，再疊一層微暖金底光）
  b.add('timber', extrudeCentered(makeArchShape(0.18, 0.74, 16), 0.03, 0, 0, 1), C_TIMBER_INNER, { z: 0.035 })
  b.add('glowWindow', extrudeCentered(makeArchShape(0.145, 0.62, 16), 0.012, 0, 0, 1), C_GLOW_WIN_SOFT, { y: 0.06, z: 0.062 })
  // 中段水平深木橫檔（還原特寫圖！）
  b.add('timber', new RoundedBoxGeometry(0.36, 0.048, 0.072, 2, 0.014), C_TIMBER_MID, { y: 0.62, z: 0.12 })
  // 厚實突出倒角深木窗台板
  b.add('timber', new RoundedBoxGeometry(0.60, 0.088, 0.42, 3, 0.022), C_TIMBER_MID, { y: -0.038, z: 0.18 })
  // 底下 2 塊斜切三角形深木托架（corbels）
  for (const cs of [-1, 1]) {
    const corbel = extrudeCentered(makeCorbelShape(0.32, 0.28), 0.072, 0.014, 0.014, 2)
    b.add('timber', corbel, C_TIMBER_DARK, { x: cs * 0.19, y: -0.076, z: 0.04, ry: -PI * 0.5 })
  }
  // 小巧梯形橘粉色倒角花盆（還原特寫圖！）
  b.pushTransform(0, 0.006, 0.24)
  b.add('smooth', new CylinderGeometry(0.135, 0.112, 0.105, 4), C_POT_PINK, { y: 0.052, ry: PI * 0.25, sz: 0.72 })
  b.add('smooth', new RoundedBoxGeometry(0.21, 0.028, 0.155, 2, 0.008), C_POT_RIM, { y: 0.104 })
  b.add('smooth', new RoundedBoxGeometry(0.17, 0.016, 0.115, 1, 0.004), C_SOIL, { y: 0.115 })
  // 盆內小嫩葉
  const pLeaf = new SphereGeometry(0.022, 6, 5)
  for (let i = 0; i < 6; i++) {
    const la = (i / 6) * TAU
    b.add('foliage', pLeaf, i % 2 === 0 ? C_LEAF_MID : C_LEAF_BRIGHT, {
      x: Math.cos(la) * 0.048,
      y: 0.13,
      z: Math.sin(la) * 0.032,
      sy: 0.45,
      keepSrc: i < 5,
    })
  }
  // 3 朵 5 瓣小白粉花（1 高 2 低，還原特寫圖！）
  addTinyFlower(b, 0.0, 0.12, 0.0, 0.115, 0.024, C_FLOWER_WHITE, 0.08, 0.04)
  addTinyFlower(b, -0.052, 0.12, 0.016, 0.072, 0.017, C_FLOWER_PINK, 0.14, 0.24)
  addTinyFlower(b, 0.055, 0.12, -0.008, 0.068, 0.016, C_FLOWER_WHITE, 0.12, -0.26)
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
  // 2 顆光滑溫潤微斜的奶油白蛋（20×16 卵形 LatheGeometry）
  b.add('smooth', makeEggGeometry(0.078, 0.215), C_EGG_WHITE, {
    x: -0.078,
    y: 0.155,
    z: 0.018,
    rz: 0.34,
    rx: 0.10,
  })
  b.add('smooth', makeEggGeometry(0.092, 0.265), C_EGG_WHITE, {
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
  for (let i = 0; i < fenceAngles.length; i++) {
    const a = fenceAngles[i]
    const px = fcx + Math.sin(a) * frx
    const pz = fcz + Math.cos(a) * frz
    const hScale = 0.94 + (i % 3) * 0.045
    b.add('plank', picketGeo, C_FENCE_WHITE, {
      x: px,
      y: BASE_SINK_Y,
      z: pz,
      ry: a,
      sy: hScale,
      ao: true,
      aoMin: 0.72,
      aoTop: 0.30,
      keepSrc: i < fenceAngles.length - 1,
    })
  }
  // 兩段連續弧形橫檔（避開入口缺口）
  const segments: number[][] = [[], []]
  for (const a of fenceAngles) segments[a < -0.5 ? 0 : 1].push(a)
  for (const seg of segments) {
    if (seg.length < 2) continue
    for (const ryH of [0.18, 0.38]) {
      const curvePts = seg.map((a) => new Vector3(fcx + Math.sin(a) * (frx - 0.055), ryH, fcz + Math.cos(a) * (frz - 0.055)))
      const curve = new CatmullRomCurve3(curvePts)
      b.add('plank', new TubeGeometry(curve, seg.length * 3, 0.024, 6, false), 0xeae5db)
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

  // 底部 stone-crazy-wall 圓角石基座
  b.add('crazyStone', new RoundedBoxGeometry(bw + 0.18, baseH - BASE_SINK_Y, bd + 0.18, 4, 0.09), C_STONE_CRAZY, {
    y: (baseH + BASE_SINK_Y) * 0.5,
    ao: true,
    aoMin: 0.62,
    aoTop: 0.62,
  })

  // 奶油灰泥圓角方塔身
  b.add('plaster', new RoundedBoxGeometry(bw, wallH, bd, 3, 0.055), C_PLASTER, {
    y: baseH + wallH * 0.5 - 0.04,
  })

  // 局部微露石磚（還原圖 5 灰泥角隅質感，淨空 >= 12 mm）
  for (let i = 0; i < 4; i++) {
    b.add('brick', new RoundedBoxGeometry(0.24, 0.14, 0.04, 1, 0.008), C_BRICK_BASE, {
      x: bw * 0.5 + 0.004,
      y: 2.22 - i * 0.16,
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

  // 底/中/頂 3 圈水平橫樑
  for (const by of [baseH + 0.04, 1.66, baseH + wallH - 0.10]) {
    b.add('timber', new RoundedBoxGeometry(bw + 0.12, 0.14, bd + 0.12, 2, 0.024), C_TIMBER_DARK, { y: by })
  }
  // 頂部微外挑厚木簷帶
  b.add('timber', new RoundedBoxGeometry(bw + 0.34, 0.22, bd + 0.34, 3, 0.038), C_TIMBER_MID, {
    y: baseH + wallH + 0.04,
  })

  // 左右兩側與背面 X 型交叉斜木骨（兩根斜木前後錯層 14 mm >= 10 mm！）
  const braceLen = 1.32
  const braceGeo = new RoundedBoxGeometry(0.11, braceLen, 0.042, 1, 0.008)
  for (const side of [-1, 1]) {
    const faceX = side * (bw * 0.5 + 0.014)
    b.add('timber', braceGeo, C_TIMBER_DARK, { x: faceX, y: 2.17, rx: 0.72, ry: PI * 0.5, keepSrc: true })
    b.add('timber', braceGeo, C_TIMBER_DARK, { x: faceX + side * 0.014, y: 2.17, rx: -0.72, ry: PI * 0.5, keepSrc: true })
  }
  // 背面交叉斜木骨
  b.add('timber', braceGeo, C_TIMBER_DARK, { y: 2.17, z: -(bd * 0.5 + 0.014), rz: 0.72, keepSrc: true })
  b.add('timber', braceGeo, C_TIMBER_DARK, { y: 2.17, z: -(bd * 0.5 + 0.028), rz: -0.72 })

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
    'mushroom',
    makeLathe(mainCap, 48),
    makeCapColorFn(C_ORANGE_CAP_LOW, C_ORANGE_CAP, C_ORANGE_CAP_TOP, C_ORANGE_RIM, C_GILL_DARK, 2.78, 3.04, 4.74, 0, 0, 1.64),
  )
  // 帽緣暖金柔光細環（還原圖 5 發光細邊！）
  b.add('glowLamp', new TorusGeometry(1.46, 0.026, 10, 48), C_GLOW_RIM, { y: 2.84, rx: PI * 0.5 })

  // 正面雙層倒角木門（y = 0.08 坐落在石踏階上）
  b.pushTransform(0, 0.24, bd * 0.5 + 0.01)
  addArchedWoodDoor(b, 0.34, 0.76, false)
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
  b.add('mushroom', makeLathe(miniCap, 32, -PI * 0.5, PI), makeCapColorFn(C_ORANGE_CAP_LOW, C_ORANGE_CAP, C_ORANGE_CAP_TOP, C_ORANGE_RIM, C_GILL_DARK, 0, 0.12, 0.47, 0, 0, 0.74), {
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

  // 前方 3 塊逐塊圓角 stone-carved 入口踏階（寬度微漸增，紮實貼地）
  for (let i = 0; i < 3; i++) {
    const sw = 1.08 + i * 0.18
    const topY = 0.26 - i * 0.095
    const sh = topY - BASE_SINK_Y
    b.add('carvedStone', new RoundedBoxGeometry(sw, sh, 0.32, 3, 0.036), i % 2 === 0 ? C_STONE_CARVED : C_STONE_ARCH, {
      y: BASE_SINK_Y + sh * 0.5,
      z: bd * 0.5 + 0.24 + i * 0.29,
      ao: true,
      aoMin: 0.62,
      aoTop: 0.28,
    })
  }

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

  b.add('crazyStone', new RoundedBoxGeometry(shedW + 0.10, 0.38 - BASE_SINK_Y, shedD + 0.10, 3, 0.06), C_STONE_CRAZY, {
    y: (0.38 + BASE_SINK_Y) * 0.5,
    ao: true,
    aoMin: 0.62,
  })
  b.add('plaster', new RoundedBoxGeometry(shedW, shedH - 0.30, shedD, 2, 0.04), C_PLASTER, {
    y: 0.34 + (shedH - 0.30) * 0.5,
  })
  // 側棚深木柱與上樑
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
  b.add('timber', new RoundedBoxGeometry(shedW + 0.12, 0.14, shedD + 0.12, 2, 0.024), C_TIMBER_DARK, { y: shedH })

  // 斜弧馬鞍橘菇側棚屋頂（繞 Y 轉 -PI/2 使擠出方向沿 X）
  const shedRoof = extrudeCentered(makeSideShedRoofShape(), shedW + 0.24, 0.042, 0.042, 3)
  b.add('mushroom', shedRoof, C_ORANGE_CAP, { y: shedH - 0.04, ry: -PI * 0.5 })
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

  // stone-crazy-wall 圓角基座
  const base: ProfilePt[] = [
    [1.68, BASE_SINK_Y],
    [1.68, 0.24],
    [1.62, 0.42],
    [1.54, 0.46],
  ]
  b.add('crazyStone', makeLathe(base, 40), C_STONE_CRAZY, { ao: true, aoMin: 0.62, aoTop: 0.58 })

  // 40 邊微鼓奶油灰泥胖肚身
  const body: ProfilePt[] = [
    [1.58, 0.38],
    [1.64, 0.84],
    [1.58, 1.34],
    [1.42, 1.82],
    [1.30, 2.04],
  ]
  b.add('plaster', makeLathe(body, 40), C_PLASTER_WARM, { ao: true, aoMin: 0.78, aoTop: 0.75 })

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
    // 口緣奶油白細圓箍
    b.add('smooth', new TorusGeometry(0.38, 0.024, 8, 28), C_SPOT_BLUE, { y: 0.465, rx: PI * 0.5 })
    // 中央相位錐
    b.add('mushroom', new CylinderGeometry(0.015, 0.075, 0.18, 12), C_ORANGE_CAP_RED, { y: 0.14 })
    b.popTransform()
    b.popTransform()
  }
  b.popTransform()

  // 正面可愛小尖頂圓拱老虎窗（還原圖 1）
  b.pushTransform(0, 3.10, 1.38, -0.14, 0, 0)
  b.add('mushroom', extrudeCentered(makePeakedAwningShape(0.30, 0.06, 0.18, 0.14), 0.48, 0.028, 0.028, 3), C_ORANGE_CAP_RED, {
    z: 0.04,
  })
  b.add('timber', extrudeCentered(makeArchFrameShape(0.29, 0.12, 0.055, 18), 0.24, 0.012, 0.012, 2), C_PLANK_HONEY, {
    z: 0.14,
  })
  b.add('glowWindow', extrudeCentered(makeArchShape(0.24, 0.12, 16), 0.016, 0, 0, 1), C_GLOW_WIN, { z: 0.18 })
  b.add('timber', new RoundedBoxGeometry(0.032, 0.34, 0.026, 1, 0.006), C_PLANK_HONEY, { y: 0.18, z: 0.205 })
  b.add('timber', new RoundedBoxGeometry(0.46, 0.032, 0.026, 1, 0.006), C_PLANK_HONEY, { y: 0.14, z: 0.205 })
  b.add('timber', new RoundedBoxGeometry(0.68, 0.075, 0.36, 2, 0.018), C_PLANK_HONEY, { y: -0.02, z: 0.14 })
  b.popTransform()

  // 正面飽滿小橘菇波浪拱門簷 + 雙層倒角圓拱門
  b.pushTransform(0, 0, 1.63)
  addBellPorch(b, C_ORANGE_CAP_RED, C_ORANGE_RIM, 'crazyStone', C_STONE_CRAZY, 0.58, false)
  addArchedWoodDoor(b, 0.36, 0.78, false)
  b.popTransform()

  // 門右側迷你珊瑚紅小信箱（還原圖 1）
  b.pushTransform(1.02, 0, 1.78, 0, -0.32, 0)
  b.add('timber', new RoundedBoxGeometry(0.065, 0.44 - BASE_SINK_Y, 0.065, 2, 0.014), C_TIMBER_DARK, {
    y: (0.44 + BASE_SINK_Y) * 0.5,
    ao: true,
    aoMin: 0.68,
  })
  b.add('smooth', extrudeCentered(makeArchShape(0.11, 0.12, 14), 0.28, 0.018, 0.018, 2), C_MAILBOX_RED, { y: 0.42 })
  b.add('smooth', new RoundedBoxGeometry(0.14, 0.09, 0.012, 1, 0.003), C_FENCE_WHITE, { x: 0.126, y: 0.52, ry: PI * 0.5 })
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

  // stone-carved 圓角基座
  const base: ProfilePt[] = [
    [1.62, BASE_SINK_Y],
    [1.62, 0.22],
    [1.56, 0.38],
    [1.50, 0.42],
  ]
  b.add('carvedStone', makeLathe(base, 40), C_STONE_CARVED, { ao: true, aoMin: 0.62, aoTop: 0.54 })

  // 40 邊 cottage-brick 淺灰暖磚牆
  const wall: ProfilePt[] = [
    [1.54, 0.34],
    [1.51, 1.20],
    [1.44, 2.08],
  ]
  b.add('brick', makeLathe(wall, 40), C_BRICK_LIGHT, { ao: true, aoMin: 0.74, aoTop: 0.72 })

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

  // 正面標誌性厚實拱形波浪黃菇門簷 + 暖金吊燈 + 雙層倒角圓拱木門
  b.pushTransform(0, 0, 1.55)
  addBellPorch(b, C_YELLOW_CAP_BRIGHT, C_YELLOW_RIM, 'brick', C_BRICK_LIGHT, 0.62, true)
  addArchedWoodDoor(b, 0.36, 0.78, false)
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

  // cottage-brick 基座
  const base: ProfilePt[] = [
    [1.58, BASE_SINK_Y],
    [1.58, 0.28],
    [1.52, 0.48],
    [1.46, 0.52],
  ]
  b.add('brick', makeLathe(base, 40), C_BRICK_BASE, { ao: true, aoMin: 0.62, aoTop: 0.62 })

  // 40 邊奶油灰泥胖肚身
  const body: ProfilePt[] = [
    [1.48, 0.44],
    [1.54, 0.88],
    [1.48, 1.34],
    [1.36, 1.78],
    [1.26, 2.00],
  ]
  b.add('plaster', makeLathe(body, 40), C_PLASTER, { ao: true, aoMin: 0.78, aoTop: 0.75 })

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

  // 正面小藍菇波浪拱門簷 + 暖燈 + 雙層倒角圓拱木門
  b.pushTransform(0, 0, 1.53)
  addBellPorch(b, C_BLUE_CAP, C_BLUE_RIM, 'plaster', C_PLASTER, 0.56, false)
  addArchedWoodDoor(b, 0.34, 0.76, false)
  b.popTransform()

  // 左右 2 扇帶花槽彩花的暖金圓拱窗
  for (const yaw of [-1.28, 1.28]) {
    b.pushTransform(Math.sin(yaw) * 1.54, 0.70, Math.cos(yaw) * 1.54, 0, yaw, 0)
    addArchedGlowWindow(b, 0.26, 0.32, 0.070, 0.15, true, 'timber', rng)
    b.popTransform()
  }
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
  const pbrOwned = new Set<Material>()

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

  // 共用材質表（靜態 12 + 動態 rotor 2 = 14，加彩虹最多 15 DC）
  const brickMat = makePbr({
    kind: 'cottage-brick',
    color: WHITE,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0,
    envMapIntensity: 0.42,
    normalScale: 0.82,
    tileScale: 0.90,
    albedoStrength: 0.62,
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
    normalScale: 0.62,
    tileScale: 1.0,
    albedoStrength: 0.40,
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
    normalScale: 0.38,
    tileScale: 0.95,
    albedoStrength: 0.32,
    subsurface: 0.18,
  })
  const foliageMat = makePbr({
    kind: 'meadow-grass',
    color: WHITE,
    vertexColors: true,
    roughness: 0.74,
    metalness: 0,
    envMapIntensity: 0.48,
    normalScale: 0.46,
    tileScale: 0.85,
    albedoStrength: 0.38,
    subsurface: 0.22,
  })
  const smoothMat = makePbr({
    kind: 'plaster-cream',
    color: WHITE,
    vertexColors: true,
    roughness: 0.36,
    metalness: 0.02,
    normalScale: 0.3,
    tileScale: 1.6,
    albedoStrength: 0.35,
    envMapIntensity: 0.55,
  })
  const metalMat = makePbr({
    kind: 'stone-carved',
    color: WHITE,
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.80,
    normalScale: 0.35,
    tileScale: 2.4,
    normalOnly: true,
    albedoStrength: 0,
    envMapIntensity: 0.78,
  })

  // 動態風車葉片材質：嚴禁 triplanar: true，必須明確設為 false！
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
    normalScale: 0.45,
    albedoStrength: 0.36,
    side: DoubleSide,
    transparent: true,
    opacity: 0.90,
    depthWrite: true,
    subsurface: 0.24,
  })

  // 發光窗燈與暖燈罩（toneMapped: false，隨 bloom / night 調整亮度）
  const glowWindowMat = new MeshBasicMaterial({
    color: WHITE,
    vertexColors: true,
    toneMapped: false,
  })
  const glowLampMat = new MeshBasicMaterial({
    color: WHITE,
    vertexColors: true,
    toneMapped: false,
  })
  ownedMats.push(glowWindowMat, glowLampMat)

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
    builder.disposeRemaining()
    for (const m of ownedMats) m.dispose()
    ownedMats.length = 0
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
    ['foliage', foliageMat, 'Cottages Foliage', false],
    ['smooth', smoothMat, 'Cottages Smooth', false],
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

  let disposed = false
  let lastTime = 0
  let hasUpdated = false
  let rainbowAlpha = -1

  return {
    group: root,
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

      // 發光窗燈與暖燈罩亮度隨 bloom / night / dusk / dread 調整
      const warm = Math.max(night ? 1 : 0, MathUtils.clamp(dusk, 0, 1))
      const dreadDim = 1 - 0.35 * MathUtils.clamp(dread, 0, 1)
      const bloomScale = bloom ? 1.0 : 0.78
      glowWindowMat.color.setScalar(MathUtils.lerp(1.06, 1.62, warm) * dreadDim * bloomScale)
      glowLampMat.color.setScalar(MathUtils.lerp(1.12, 1.78, warm) * dreadDim * bloomScale)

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
    dispose(): void {
      if (disposed) return
      disposed = true
      root.removeFromParent()
      for (const geo of ownedGeos) geo.dispose()
      for (const mat of ownedMats) {
        if (!pbrOwned.has(mat)) mat.dispose()
      }
      ownedGeos.length = 0
      ownedMats.length = 0
      pbrOwned.clear()
      root.clear()
    },
  }
}
