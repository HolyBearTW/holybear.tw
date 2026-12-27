import clockDialBgUrl from '../assets/clock-dial-bg.webp?url'
import clockHenesysPlaqueUrl from '../assets/clock-henesys-plaque.webp?url'
import clockMushroomFaceUrl from '../assets/clock-mushroom-face.webp?url'
import lanternWarmGlassUrl from '../assets/lantern-warm-glass.webp?url'
import atlas3GillUrl from '../assets/atlas3-gill.webp?url'
import atlas3CrateUrl from '../assets/atlas3-crate.webp?url'
import flowerTuftUrl from '../assets/pbr/flower-tuft.webp?url'
import { maplePennant } from './forestBanners'
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  ClampToEdgeWrapping,
  Color,
  CylinderGeometry,
  DataTexture,
  DodecahedronGeometry,
  DoubleSide,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  Object3D,
  PlaneGeometry,
  PointLight,
  Quaternion,
  RGBAFormat,
  SRGBColorSpace,
  Shape,
  Sphere,
  SphereGeometry,
  TextureLoader,
  TorusGeometry,
  TubeGeometry,
  Uint16BufferAttribute,
  Uint32BufferAttribute,
  UnsignedByteType,
  Vector2,
  Vector3,
  type Material,
  type MeshStandardMaterialParameters,
  type Side,
  type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export interface MushroomClockPlace {
  x: number
  y: number
  z: number
  yaw: number
  scale?: number
}

export interface NearbyCrateInfo {
  readonly id: number
  readonly hp: number
  readonly maxHp: number
  readonly dist: number
}

export interface CrateHitResult {
  readonly id: number
  readonly hp: number
  readonly maxHp: number
  readonly broken: boolean
}

export interface MushroomClockHandle {
  nearbyCrate(wx: number, wy: number, wz: number, radius?: number): NearbyCrateInfo | null
  hitCrate(wx: number, wy: number, wz: number, radius?: number): CrateHitResult | null
  group: Object3D
  update: (t: number, paused: boolean, night?: boolean, bloom?: boolean, dusk?: number) => void
  dispose: () => void
}

type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }

type PbrKind =
  | 'stone-carved'
  | 'cottage-brick'
  | 'stone-crazy-wall'
  | 'timber-carved'
  | 'wood-plank'
  | 'plaster-cream'
  | 'mushroom-cap'
  | 'meadow-grass'
  | 'fabric-woven'
  | 'aged-brass'
  | 'clock-enamel'
  | 'ancient-moss'
  | null

interface PbrMatOpts extends Record<string, unknown> {
  kind?: PbrKind
  color?: number
  roughness?: number
  metalness?: number
  envMapIntensity?: number
  normalScale?: number
  tileScale?: number
  triplanar?: boolean
  uvMapped?: boolean
  albedoStrength?: number
  normalOnly?: boolean
  flatShading?: boolean
  vertexColors?: boolean
  side?: Side
  transparent?: boolean
  opacity?: number
  alphaTest?: number
  depthWrite?: boolean
  map?: Texture | null
  emissive?: number
  emissiveMap?: Texture | null
  emissiveIntensity?: number
  subsurface?: number
  base?: MeshStandardMaterialParameters
}

const TAU = Math.PI * 2

// 主要結構基準座標（單位 m，y = 0 為平地，鐘面朝 +Z）
const BASE_BOTTOM_Y = -0.35
const LOWER_WALL_TOP_Y = 0.215
const LOWER_COPING_TOP_Y = 0.272
const UPPER_WALL_TOP_Y = 0.415
const UPPER_COPING_TOP_Y = 0.48
const DRUM_Y = 1.48
const DRUM_Z = 0.04
const DIAL_Z = 0.574 // 與鐘身正面 0.560 m 相距 14 mm
const BALCONY_FLOOR_Y = 2.34
const BALCONY_TOP_Y = 2.371
const ARCH_CENTER_Y = 2.655
const ARCH_R = 0.165
const DOOR_HINGE_X = 0.16
const DOOR_HINGE_Z = 0.558
const DOOR_W = DOOR_HINGE_X
const STAGE_Y = BALCONY_TOP_Y + 0.038
const STAGE_Z = 0.638
const DOOR_BOTTOM_Y = STAGE_Y + 0.002
const DOOR_TOP_Y = 2.644
const DOOR_CENTER_Y = (DOOR_BOTTOM_Y + DOOR_TOP_Y) / 2
const CAP_APEX_Y = 3.94
const KEY_PIVOT_Y = 3.82

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const u = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return u * u * (3 - 2 * u)
}

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return s - Math.floor(s)
}

function createFallbackStandard(opts: PbrMatOpts): MeshStandardMaterial {
  const params: Record<string, unknown> = opts.base ? { ...opts.base } : {}
  if (opts.color !== undefined) params.color = opts.color
  if (opts.roughness !== undefined) params.roughness = opts.roughness
  if (opts.metalness !== undefined) params.metalness = opts.metalness
  if (opts.envMapIntensity !== undefined) params.envMapIntensity = opts.envMapIntensity
  if (opts.flatShading !== undefined) params.flatShading = opts.flatShading
  if (opts.vertexColors !== undefined) params.vertexColors = opts.vertexColors
  if (opts.side !== undefined) params.side = opts.side
  if (opts.transparent !== undefined) params.transparent = opts.transparent
  if (opts.opacity !== undefined) params.opacity = opts.opacity
  if (opts.alphaTest !== undefined) params.alphaTest = opts.alphaTest
  if (opts.depthWrite !== undefined) params.depthWrite = opts.depthWrite
  if (opts.map !== undefined) params.map = opts.map
  if (opts.emissive !== undefined) params.emissive = opts.emissive
  if (opts.emissiveMap !== undefined) params.emissiveMap = opts.emissiveMap
  if (opts.emissiveIntensity !== undefined) params.emissiveIntensity = opts.emissiveIntensity
  return new MeshStandardMaterial(params)
}

// ============================================================================
// 幾何合併桶：烘焙變換、線性頂點色／AO 與安全法線，並立即釋放暫存幾何
// ============================================================================

type ColorEval = (wx: number, wy: number, wz: number, nx: number, ny: number, nz: number, out: Color) => void

interface BakedChunk {
  pos: Float32Array
  nor: Float32Array
  uv: Float32Array
  col: Float32Array | null
  idx: Uint32Array
  vertCount: number
}

const _m4 = new Matrix4()
const _m3 = new Matrix3()
const _q = new Quaternion()
const _e = new Euler()
const _vPos = new Vector3()
const _vNor = new Vector3()
const _vScl = new Vector3()
const _vP = new Vector3()
const _vA = new Vector3()
const _vB = new Vector3()
const _vC = new Vector3()
const _colTmp = new Color()
const _colBase = new Color()
const _colA = new Color()
const _colB = new Color()
const _colC = new Color()
const _upY = new Vector3(0, 1, 0)

interface TransformSpec {
  px?: number
  py?: number
  pz?: number
  rx?: number
  ry?: number
  rz?: number
  sx?: number
  sy?: number
  sz?: number
  matrix?: Matrix4
}

class GeoBucket {
  private chunks: BakedChunk[] = []
  private readonly useColors: boolean

  constructor(useColors: boolean) {
    this.useColors = useColors
  }

  /** 將暫存幾何烘焙進桶內並立刻呼叫 dispose()（除非 keep = true）。 */
  add(
    geo: BufferGeometry,
    xform?: TransformSpec,
    colorOrFn?: number | ColorEval,
    keep = false,
  ): void {
    const posAttr = geo.getAttribute('position')
    if (!posAttr || posAttr.count === 0) {
      if (!keep) geo.dispose()
      return
    }
    if (!geo.getAttribute('normal')) {
      geo.computeVertexNormals()
    }
    const norAttr = geo.getAttribute('normal')
    const uvAttr = geo.getAttribute('uv')
    const srcColAttr = geo.getAttribute('color')

    if (xform?.matrix) {
      _m4.copy(xform.matrix)
    } else if (xform) {
      _vPos.set(xform.px ?? 0, xform.py ?? 0, xform.pz ?? 0)
      _e.set(xform.rx ?? 0, xform.ry ?? 0, xform.rz ?? 0)
      _q.setFromEuler(_e)
      _vScl.set(xform.sx ?? 1, xform.sy ?? 1, xform.sz ?? 1)
      _m4.compose(_vPos, _q, _vScl)
    } else {
      _m4.identity()
    }
    _m3.getNormalMatrix(_m4)
    const flipped = _m4.determinant() < 0

    const count = posAttr.count
    const pos = new Float32Array(count * 3)
    const nor = new Float32Array(count * 3)
    const uv = new Float32Array(count * 2)
    const col = this.useColors ? new Float32Array(count * 3) : null

    const colorFn = typeof colorOrFn === 'function' ? colorOrFn : null
    if (typeof colorOrFn === 'number') {
      _colBase.setHex(colorOrFn)
    } else {
      _colBase.setRGB(1, 1, 1)
    }

    for (let i = 0; i < count; i++) {
      _vP.fromBufferAttribute(posAttr, i).applyMatrix4(_m4)
      const wx = Number.isFinite(_vP.x) ? _vP.x : 0
      const wy = Number.isFinite(_vP.y) ? _vP.y : 0
      const wz = Number.isFinite(_vP.z) ? _vP.z : 0
      pos[i * 3] = wx
      pos[i * 3 + 1] = wy
      pos[i * 3 + 2] = wz

      _vNor.fromBufferAttribute(norAttr, i).applyMatrix3(_m3)
      const nLen = _vNor.length()
      if (Number.isFinite(nLen) && nLen > 1e-6) {
        _vNor.divideScalar(nLen)
      } else {
        _vNor.set(0, 1, 0)
      }
      nor[i * 3] = _vNor.x
      nor[i * 3 + 1] = _vNor.y
      nor[i * 3 + 2] = _vNor.z

      if (uvAttr) {
        const u = uvAttr.getX(i)
        const v = uvAttr.getY(i)
        uv[i * 2] = Number.isFinite(u) ? u : 0
        uv[i * 2 + 1] = Number.isFinite(v) ? v : 0
      }

      if (col) {
        if (colorFn) {
          _colTmp.setRGB(1, 1, 1)
          colorFn(wx, wy, wz, _vNor.x, _vNor.y, _vNor.z, _colTmp)
          col[i * 3] = _colTmp.r
          col[i * 3 + 1] = _colTmp.g
          col[i * 3 + 2] = _colTmp.b
        } else if (srcColAttr) {
          col[i * 3] = srcColAttr.getX(i) * _colBase.r
          col[i * 3 + 1] = srcColAttr.getY(i) * _colBase.g
          col[i * 3 + 2] = srcColAttr.getZ(i) * _colBase.b
        } else {
          col[i * 3] = _colBase.r
          col[i * 3 + 1] = _colBase.g
          col[i * 3 + 2] = _colBase.b
        }
      }
    }

    const srcIdx = geo.index
    const idxCount = srcIdx ? srcIdx.count : count
    const idx = new Uint32Array(idxCount)
    if (srcIdx) {
      const arr = srcIdx.array
      for (let i = 0; i < idxCount; i++) idx[i] = arr[i] as number
    } else {
      for (let i = 0; i < idxCount; i++) idx[i] = i
    }
    if (flipped) {
      for (let i = 0; i + 2 < idxCount; i += 3) {
        const tmp = idx[i + 1]
        idx[i + 1] = idx[i + 2]
        idx[i + 2] = tmp
      }
    }

    this.chunks.push({ pos, nor, uv, col, idx, vertCount: count })
    if (!keep) geo.dispose()
  }

  build(): BufferGeometry {
    let totalV = 0
    let totalI = 0
    for (const c of this.chunks) {
      totalV += c.vertCount
      totalI += c.idx.length
    }
    const pos = new Float32Array(totalV * 3)
    const nor = new Float32Array(totalV * 3)
    const uv = new Float32Array(totalV * 2)
    const col = this.useColors ? new Float32Array(totalV * 3) : null
    const useU32 = totalV > 65535
    const idx = useU32 ? new Uint32Array(totalI) : new Uint16Array(totalI)

    let vOff = 0
    let iOff = 0
    for (const c of this.chunks) {
      pos.set(c.pos, vOff * 3)
      nor.set(c.nor, vOff * 3)
      uv.set(c.uv, vOff * 2)
      if (col && c.col) col.set(c.col, vOff * 3)
      for (let k = 0; k < c.idx.length; k++) {
        idx[iOff + k] = c.idx[k] + vOff
      }
      vOff += c.vertCount
      iOff += c.idx.length
    }
    this.chunks.length = 0

    const merged = new BufferGeometry()
    merged.setAttribute('position', new Float32BufferAttribute(pos, 3))
    merged.setAttribute('normal', new Float32BufferAttribute(nor, 3))
    merged.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    if (col) merged.setAttribute('color', new Float32BufferAttribute(col, 3))
    merged.setIndex(useU32 ? new Uint32BufferAttribute(idx as Uint32Array, 1) : new Uint16BufferAttribute(idx as Uint16Array, 1))
    merged.computeBoundingBox()
    merged.computeBoundingSphere()
    return merged
  }
}

function solidAoY(hex: number, y0: number, y1: number, ao0: number, ao1 = 1): ColorEval {
  const base = new Color(hex)
  return (_x, y, _z, _nx, _ny, _nz, out) => {
    const ao = lerp(ao0, ao1, smoothstep(y0, y1, y))
    out.setRGB(base.r * ao, base.g * ao, base.b * ao)
  }
}

// ============================================================================
// 程式化高解析貼圖（無 DOM 環境安全退化為 1×1 DataTexture）
// ============================================================================

function makePlaceholderTexture(r: number, g: number, b: number, a = 255): DataTexture {
  const data = new Uint8Array([r, g, b, a])
  const tex = new DataTexture(data, 1, 1, RGBAFormat, UnsignedByteType)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** 柔和徑向暗影遮罩貼圖（給雙階石圓台外緣羽化接地暗影環使用）。 */
function createContactShadowAlphaTexture(size = 64): DataTexture {
  const data = new Uint8Array(size * 4)
  for (let i = 0; i < size; i++) {
    const u = i / (size - 1)
    const inner = smoothstep(0.0, 0.14, u)
    const outer = 1 - smoothstep(0.16, 1.0, u)
    const alpha = Math.round(clamp(inner * outer * outer * 255, 0, 255))
    data[i * 4] = 255
    data[i * 4 + 1] = 255
    data[i * 4 + 2] = 255
    data[i * 4 + 3] = alpha
  }
  const tex = new DataTexture(data, size, 1, RGBAFormat, UnsignedByteType)
  tex.colorSpace = NoColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

/** 建立 60° 三翼星形去背手繪花卡幾何（底緣微嵌防浮空，柔化朝上法線使雙面受光自然）。 */
function createFlowerTuftCardGeo(): BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    const base = k * 4
    const corners: readonly (readonly [number, number, number, number])[] = [
      [-0.5, -0.025, 0, 0],
      [0.5, -0.025, 1, 0],
      [0.58, 1.0, 1, 1],
      [-0.58, 1.0, 0, 1],
    ]
    for (const [lx, ly, u, v] of corners) {
      positions.push(lx * ca, ly, -lx * sa)
      const nx = lx * ca * 0.24
      const nz = -lx * sa * 0.24
      const ny = 0.96
      const inv = 1 / Math.hypot(nx, ny, nz)
      normals.push(nx * inv, ny * inv, nz * inv)
      uvs.push(u, v)
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  return geo
}

/** 建立平滑微擾苔墊原型（IcosahedronGeometry(1,2) 底平頂圓微起伏，取代低模多面體青苔）。 */
function createSoftMossPadGeo(): BufferGeometry {
  const geo = new IcosahedronGeometry(1, 2)
  const pos = geo.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const ripple = 1 + 0.08 * Math.sin(x * 3.8 + z * 2.7) + 0.06 * Math.cos(y * 4.1 - x * 3.3)
    const flatY = y < 0 ? y * 0.44 : y * 0.92
    pos.setXYZ(i, x * ripple, flatY * ripple, z * ripple)
  }
  geo.computeVertexNormals()
  return geo
}

/** 建立精巧微彎心形葉片幾何（葉柄在原點、葉身沿 +Y 舒展並朝 +Z 自然微彎、中央葉脈微折，雙面薄體零破面）。 */
function createCurvedHeartLeafGeo(): BufferGeometry {
  const shape = new Shape()
  shape.moveTo(0, 0.0)
  shape.bezierCurveTo(0.28, -0.06, 0.56, 0.16, 0.50, 0.48)
  shape.bezierCurveTo(0.45, 0.72, 0.18, 0.88, 0.0, 1.0)
  shape.bezierCurveTo(-0.18, 0.88, -0.45, 0.72, -0.50, 0.48)
  shape.bezierCurveTo(-0.56, 0.16, -0.28, -0.06, 0, 0.0)

  const geo = new ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 1,
    curveSegments: 10,
  })
  geo.translate(0, 0, -0.03)
  const pos = geo.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const t = clamp(y, 0, 1)
    // 沿葉長自然微弧下垂 + 葉脈 V 型微摺
    const archZ = 0.24 * t * (1 - 0.65 * t) - 0.14 * t * t
    const foldZ = Math.abs(x) * 0.18
    pos.setXYZ(i, x, y, z + archZ + foldZ)
  }
  geo.computeVertexNormals()
  return geo
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  return { canvas, ctx }
}

/** 繪製對稱復古楓葉剪影（原點置於葉心，半徑約 s）。 */
function drawMapleLeaf(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  const pts: readonly (readonly [number, number])[] = [
    [0, -1.0],
    [0.14, -0.68],
    [0.27, -0.76],
    [0.22, -0.34],
    [0.52, -0.58],
    [0.56, -0.4],
    [0.86, -0.42],
    [0.68, -0.14],
    [0.82, 0.02],
    [0.42, 0.16],
    [0.52, 0.34],
    [0.16, 0.34],
    [0.08, 0.44],
    [0.04, 0.92],
    [-0.04, 0.92],
    [-0.08, 0.44],
    [-0.16, 0.34],
    [-0.52, 0.34],
    [-0.42, 0.16],
    [-0.82, 0.02],
    [-0.68, -0.14],
    [-0.86, -0.42],
    [-0.56, -0.4],
    [-0.52, -0.58],
    [-0.22, -0.34],
    [-0.27, -0.76],
    [-0.14, -0.68],
  ]
  ctx.beginPath()
  for (let i = 0; i < pts.length; i++) {
    const px = cx + pts[i][0] * s
    const py = cy + pts[i][1] * s
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

/** 繪製鐘面最上層鐵道刻度、外圈 r=446 分鐘數字、正立羅馬數字與內圈阿拉伯時數（R2 0 遮擋驗證定案參數，不可改動）。 */
function drawDialMarkings(ctx: CanvasRenderingContext2D, half: number): void {
  const drawRing = (r: number, width: number, color: string) => {
    ctx.beginPath()
    ctx.arc(half, half, r, 0, TAU)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  // 鐵道刻度上下邊軌
  drawRing(485, 2.5, '#4c2c18')
  drawRing(466, 3.5, '#4c2c18')

  // 鐵道式 60 分刻度（置於分鐘數字外側）＋水平正立分鐘數字（05..60）
  ctx.save()
  ctx.translate(half, half)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#5c361d'
  ctx.font = '700 20px Georgia, "Times New Roman", serif'
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU - Math.PI / 2
    const isHour = i % 5 === 0
    const isMajor = i % 15 === 0
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * (isHour ? 460 : 466), Math.sin(a) * (isHour ? 460 : 466))
    ctx.lineTo(Math.cos(a) * 485, Math.sin(a) * 485)
    ctx.strokeStyle = isMajor ? '#2c170b' : '#4a2a16'
    ctx.lineWidth = isMajor ? 8 : isHour ? 5.5 : 2.6
    ctx.stroke()

    if (isHour) {
      const label = i === 0 ? '60' : String(i).padStart(2, '0')
      ctx.fillText(label, Math.cos(a) * 446, Math.sin(a) * 446)
    }
  }

  // 12 個復古羅馬數字主刻度＋內圈小阿拉伯時數
  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU
    const isMajor = i % 3 === 0
    ctx.fillStyle = isMajor ? '#2b160a' : '#3d2212'
    ctx.font = `${isMajor ? '700 66px' : '700 54px'} Georgia, "Times New Roman", serif`
    ctx.fillText(romans[i], Math.sin(a) * 386, -Math.cos(a) * 386, i === 0 ? 120 : 76)

    const ar = i === 0 ? '12' : String(i)
    const ang = a - Math.PI / 2
    ctx.fillStyle = 'rgba(116, 70, 32, 0.72)'
    ctx.font = '700 23px Georgia, "Times New Roman", serif'
    ctx.fillText(ar, Math.cos(ang) * 310, Math.sin(ang) * 310)
  }
  ctx.restore()
}

/** 1024×1024 復古象牙金箔楓葉暗雕高解析鐘面（同步安全繪製＋非同步升級為 clock-dial-bg.webp，保留 100% R2 刻度排版）。 */
function createDialTexture(
  isDisposed: () => boolean,
  registerCleanup: (fn: () => void) => void,
  onLoad?: () => void,
): Texture {
  const size = 1024
  const half = size / 2
  const pair = makeCanvas(size, size)
  if (!pair) return makePlaceholderTexture(248, 236, 210)
  const { canvas, ctx } = pair

  // 1. 溫潤奶油白羊皮紙徑向底色＋微暖外緣內陰影（同步初始畫面，確保零黑屏）
  const bg = ctx.createRadialGradient(half, half * 0.94, half * 0.08, half, half, half)
  bg.addColorStop(0, '#fffcf5')
  bg.addColorStop(0.56, '#fbf1dc')
  bg.addColorStop(0.84, '#f0dcba')
  bg.addColorStop(1, '#d8b784')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, size, size)

  // 細緻放射狀微紋理（復古琺瑯拉絲感）
  ctx.save()
  ctx.translate(half, half)
  ctx.strokeStyle = 'rgba(154, 108, 52, 0.045)'
  ctx.lineWidth = 1.5
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * 145, Math.sin(a) * 145)
    ctx.lineTo(Math.cos(a) * 335, Math.sin(a) * 335)
    ctx.stroke()
  }
  ctx.restore()

  // 2. 中央楓葉暗紋與葉脈
  ctx.save()
  drawMapleLeaf(ctx, half, half + 12, 235)
  const leafGrad = ctx.createRadialGradient(half, half, 30, half, half, 240)
  leafGrad.addColorStop(0, 'rgba(206, 134, 48, 0.22)')
  leafGrad.addColorStop(1, 'rgba(182, 108, 34, 0.11)')
  ctx.fillStyle = leafGrad
  ctx.fill()
  ctx.strokeStyle = 'rgba(164, 96, 30, 0.20)'
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.strokeStyle = 'rgba(164, 96, 30, 0.16)'
  ctx.lineWidth = 2.4
  const veins: readonly (readonly [number, number, number, number])[] = [
    [0, 88, 0, -195],
    [0, 48, 135, -70],
    [0, 48, -135, -70],
    [0, 62, 128, 30],
    [0, 62, -128, 30],
  ]
  for (const [x0, y0, x1, y1] of veins) {
    ctx.beginPath()
    ctx.moveTo(half + x0, half + 12 + y0)
    ctx.lineTo(half + x1, half + 12 + y1)
    ctx.stroke()
  }
  ctx.restore()

  // 3. 復古暖金細同心框線
  const drawRing = (r: number, width: number, color: string) => {
    ctx.beginPath()
    ctx.arc(half, half, r, 0, TAU)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  drawRing(492, 6, 'rgba(104, 62, 24, 0.42)')
  drawRing(488, 3.5, '#d9a436')
  drawRing(338, 4.5, '#d49d2e')
  drawRing(329, 2, 'rgba(82, 46, 20, 0.55)')
  drawRing(292, 1.5, 'rgba(176, 122, 42, 0.42)')

  // 4 & 5. 鐵道刻度、外圈 r=446 分鐘數字、正立羅馬數字與內圈阿拉伯時數
  drawDialMarkings(ctx, half)

  // 6. 中央 12 齒復古黃銅裝飾齒輪環（同步初始層）
  ctx.save()
  ctx.translate(half, half)
  const teeth = 12
  const seg = TAU / teeth
  ctx.beginPath()
  for (let i = 0; i < teeth; i++) {
    const a0 = i * seg
    const a1 = a0 + seg * 0.17
    const a2 = a0 + seg * 0.31
    const a3 = a0 + seg * 0.69
    const a4 = a0 + seg * 0.83
    const r0 = 114
    const r1 = 148
    if (i === 0) ctx.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0)
    else ctx.lineTo(Math.cos(a0) * r0, Math.sin(a0) * r0)
    ctx.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0)
    ctx.lineTo(Math.cos(a2) * r1, Math.sin(a2) * r1)
    ctx.lineTo(Math.cos(a3) * r1, Math.sin(a3) * r1)
    ctx.lineTo(Math.cos(a4) * r0, Math.sin(a4) * r0)
  }
  ctx.closePath()
  ctx.moveTo(78, 0)
  ctx.arc(0, 0, 78, 0, TAU, true)
  const gearGrad = ctx.createRadialGradient(-20, -24, 18, 0, 0, 152)
  gearGrad.addColorStop(0, '#f3ca5a')
  gearGrad.addColorStop(0.65, '#d59d2e')
  gearGrad.addColorStop(1, '#9f6e18')
  ctx.fillStyle = gearGrad
  ctx.fill('evenodd')
  ctx.strokeStyle = 'rgba(92, 56, 16, 0.72)'
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.restore()

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4

  // 瀏覽器端非同步載入華麗象牙金箔楓葉暗雕底圖，載入完成後滿版繪於底層並重疊最上層刻度與數字
  if (typeof Image !== 'undefined') {
    const img = new Image()
    img.onload = () => {
      if (isDisposed()) return
      ctx.clearRect(0, 0, size, size)
      ctx.drawImage(img, 0, 0, size, size)
      drawDialMarkings(ctx, half)
      tex.needsUpdate = true
      onLoad?.()
    }
    img.onerror = () => {
      // 載入失敗時維持同步繪製的奶油白復古鐘面，絕不黑屏
    }
    registerCleanup(() => {
      img.onload = null
      img.onerror = null
    })
    img.src = clockDialBgUrl
  }

  return tex
}

/** 512×512 厚實奶油白放射狀菌褶貼圖（非同步疊入 atlas3-gill.webp 強化放射立體感）。 */
function createGillTexture(
  isDisposed: () => boolean,
  registerCleanup: (fn: () => void) => void,
  onLoad?: () => void,
): Texture {
  const size = 512
  const half = size / 2
  const pair = makeCanvas(size, size)
  if (!pair) return makePlaceholderTexture(236, 220, 190)
  const { canvas, ctx } = pair

  const drawRadialBase = () => {
    ctx.fillStyle = '#ede0c4'
    ctx.fillRect(0, 0, size, size)

    const ridges = 48
    const step = TAU / (ridges * 2)
    for (let i = 0; i < ridges * 2; i++) {
      ctx.beginPath()
      ctx.moveTo(half, half)
      ctx.arc(half, half, half, i * step, (i + 1) * step)
      ctx.closePath()
      ctx.fillStyle = i % 2 === 0 ? '#f6ebd4' : '#9b7752'
      ctx.fill()
    }

    // 細微主菌褶深縫線，強化立體折褶感
    ctx.strokeStyle = 'rgba(72, 44, 24, 0.42)'
    ctx.lineWidth = 1.6
    for (let i = 0; i < ridges; i++) {
      const a = (i * 2 + 1.5) * step
      ctx.beginPath()
      ctx.moveTo(half + Math.cos(a) * half * 0.34, half + Math.sin(a) * half * 0.34)
      ctx.lineTo(half + Math.cos(a) * half, half + Math.sin(a) * half)
      ctx.stroke()
    }
  }

  const drawContactAo = () => {
    // 內側塔頸交界與外側捲緣柔和接觸 AO
    const ao = ctx.createRadialGradient(half, half, half * 0.34, half, half, half)
    ao.addColorStop(0, 'rgba(62, 36, 18, 0.62)')
    ao.addColorStop(0.24, 'rgba(62, 36, 18, 0.12)')
    ao.addColorStop(0.84, 'rgba(62, 36, 18, 0.08)')
    ao.addColorStop(1, 'rgba(68, 32, 16, 0.56)')
    ctx.fillStyle = ao
    ctx.fillRect(0, 0, size, size)
  }

  drawRadialBase()
  drawContactAo()

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4

  // 瀏覽器端非同步疊入 atlas3-gill.webp（以 4 象限放射貼合圓盤 UV 並柔色相乘，保留 48 瓣立體明暗）
  if (typeof Image !== 'undefined') {
    const img = new Image()
    img.onload = () => {
      if (isDisposed()) return
      ctx.save()
      ctx.clearRect(0, 0, size, size)
      drawRadialBase()
      const sectors = 4
      const sectorSpan = TAU / sectors
      for (let s = 0; s < sectors; s++) {
        ctx.save()
        ctx.translate(half, half)
        ctx.rotate(s * sectorSpan)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.arc(0, 0, half, -Math.PI / 2 - sectorSpan / 2, -Math.PI / 2 + sectorSpan / 2)
        ctx.closePath()
        ctx.clip()
        ctx.globalCompositeOperation = 'multiply'
        ctx.globalAlpha = 0.62
        ctx.drawImage(img, -half * 0.72, -half, half * 1.44, half)
        ctx.globalCompositeOperation = 'overlay'
        ctx.globalAlpha = 0.16
        ctx.drawImage(img, -half * 0.72, -half, half * 1.44, half)
        ctx.restore()
      }
      ctx.restore()
      drawContactAo()
      tex.needsUpdate = true
      onLoad?.()
    }
    img.onerror = () => {
      // 載入失敗時保留同步繪製的放射菌褶貼圖
    }
    registerCleanup(() => {
      img.onload = null
      img.onerror = null
    })
    img.src = atlas3GillUrl
  }

  return tex
}

/** 512×512 咕咕門暖金磨砂玻璃背光貼圖（同步暖金漸層＋非同步載入 lantern-warm-glass.webp）。 */
function createWarmGlassTexture(
  isDisposed: () => boolean,
  registerCleanup: (fn: () => void) => void,
  onLoad?: () => void,
): Texture {
  const size = 512
  const half = size / 2
  const pair = makeCanvas(size, size)
  if (!pair) return makePlaceholderTexture(255, 218, 152)
  const { canvas, ctx } = pair

  const grad = ctx.createRadialGradient(half, half, size * 0.08, half, half, half * 1.1)
  grad.addColorStop(0, '#fff7dc')
  grad.addColorStop(0.55, '#ffd485')
  grad.addColorStop(1, '#d98a36')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4

  if (typeof Image !== 'undefined') {
    const img = new Image()
    img.onload = () => {
      if (isDisposed()) return
      ctx.clearRect(0, 0, size, size)
      ctx.drawImage(img, 0, 0, size, size)
      tex.needsUpdate = true
      onLoad?.()
    }
    img.onerror = () => {
      // 載入失敗時維持同步暖金漸層，零黑屏
    }
    registerCleanup(() => {
      img.onload = null
      img.onerror = null
    })
    img.src = lanternWarmGlassUrl
  }

  return tex
}

// ============================================================================
// 專用參數化高模幾何建構器
// ============================================================================

/** 建立單塊倒角梯形扇環壓頂石（局部座標以 -Z 為徑向外側、+Y 為上，底面於 y = 0）。 */
function createWedgeCapstoneGeo(
  rInner: number,
  rOuter: number,
  dTheta: number,
  gap: number,
  thickness: number,
  bevel: number,
): ExtrudeGeometry {
  const halfSin = Math.sin(dTheta / 2)
  const wIn = Math.max(0.015, rInner * halfSin - gap / 2 - bevel)
  const wOut = Math.max(0.02, rOuter * halfSin - gap / 2 - bevel)
  const rIn = rInner + bevel
  const rOut = rOuter - bevel

  const shape = new Shape()
  shape.moveTo(-wIn, rIn)
  shape.lineTo(wIn, rIn)
  shape.lineTo(wOut, rOut)
  shape.lineTo(-wOut, rOut)
  shape.closePath()

  const coreDepth = Math.max(0.01, thickness - bevel * 2)
  const geo = new ExtrudeGeometry(shape, {
    depth: coreDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  })
  // rotateX(-π/2) 將 (x, y, z) -> (x, z, -y)，再平移使底面落於 y = 0
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, bevel, 0)
  geo.computeVertexNormals()
  return geo
}

/** 建立 40 邊帶微幅手工野石起伏的收分圓台牆面（底部開放省面）。 */
function createWildStoneDrumGeo(
  rBot: number,
  rTop: number,
  yBot: number,
  yTop: number,
  radialSegs: number,
  heightSegs: number,
  seed: number,
): BufferGeometry {
  const cols = radialSegs + 1
  const rows = heightSegs + 1
  const positions = new Float32Array(cols * rows * 3)
  const uvs = new Float32Array(cols * rows * 2)
  const indices: number[] = []

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs
    const y = lerp(yBot, yTop, v)
    const baseR = lerp(rBot, rTop, v)
    const wobbleEnv = smoothstep(0.0, 0.25, v) * (1 - 0.5 * smoothstep(0.85, 1.0, v))
    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs
      const a = u * TAU
      const w = (Math.sin(a * 7 + seed) * 0.5 + Math.cos(a * 13 - seed * 1.7 + v * 4) * 0.5) * 0.008 * wobbleEnv
      const r = baseR + w
      const idx = iy * cols + ix
      positions[idx * 3] = Math.sin(a) * r
      positions[idx * 3 + 1] = y
      positions[idx * 3 + 2] = Math.cos(a) * r
      uvs[idx * 2] = u
      uvs[idx * 2 + 1] = v
    }
  }
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * cols + ix
      const b = a + 1
      const c = a + cols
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

// 蘑菇大傘帽參數化輪廓 [r, y]（u ∈ [0, 1]：內捲唇 → 胖圓外緣 → 微尖帽頂）
const CAP_CURVE_PTS: readonly (readonly [number, number])[] = [
  [1.16, 2.99],
  [1.24, 2.955],
  [1.305, 2.975],
  [1.33, 3.045],
  [1.315, 3.14],
  [1.25, 3.25],
  [1.12, 3.37],
  [0.94, 3.50],
  [0.72, 3.64],
  [0.48, 3.77],
  [0.24, 3.88],
  [0.002, CAP_APEX_Y],
]

function capWaveScalar(theta: number): number {
  return Math.sin(theta * 5 + 0.35) * 0.68 + Math.cos(theta * 3 - 0.75) * 0.32
}

function capSample(uRaw: number, theta: number, out: Vector3): Vector3 {
  const u = clamp(uRaw, 0, 1)
  const n = CAP_CURVE_PTS.length - 1
  const scaled = u * n
  const i0 = Math.min(n - 1, Math.floor(scaled))
  const f = scaled - i0
  // Catmull-Rom 1D 內插讓輪廓更圓潤無折角
  const pM = CAP_CURVE_PTS[Math.max(0, i0 - 1)]
  const p0 = CAP_CURVE_PTS[i0]
  const p1 = CAP_CURVE_PTS[i0 + 1]
  const p2 = CAP_CURVE_PTS[Math.min(n, i0 + 2)]
  const f2 = f * f
  const f3 = f2 * f
  const cr = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f2 + (-a + 3 * b - 3 * c + d) * f3)

  const baseR = Math.max(0.001, cr(pM[0], p0[0], p1[0], p2[0]))
  const baseY = cr(pM[1], p0[1], p1[1], p2[1])
  const env = smoothstep(0.0, 0.22, u) * (1 - smoothstep(0.32, 0.78, u))
  const w = capWaveScalar(theta)
  const r = baseR + w * 0.026 * env
  const y = baseY + w * 0.024 * env
  return out.set(Math.sin(theta) * r, y, Math.cos(theta) * r)
}

function capNormal(u: number, theta: number, out: Vector3): Vector3 {
  const du = 0.004
  const dt = 0.008
  const p0 = capSample(clamp(u - du, 0.0005, 0.9995), theta, new Vector3())
  const p1 = capSample(clamp(u + du, 0.0005, 0.9995), theta, new Vector3())
  const q0 = capSample(clamp(u, 0.002, 0.995), theta - dt, new Vector3())
  const q1 = capSample(clamp(u, 0.002, 0.995), theta + dt, new Vector3())
  p1.sub(p0) // dP/du（沿帽緣往帽頂）
  q1.sub(q0) // dP/dtheta（沿 +X 轉往 -Z 的切線）
  // 驗證：(sin t, 0, cos t) 的 d/dt = (cos t, 0, -sin t)；dP/du 向上 (0, +1, 0) → dP/du × dP/dt = (-sin t, 0, -cos t)（向內），故取 dP/dt × dP/du 向外！
  out.crossVectors(q1, p1)
  const len = out.length()
  if (!Number.isFinite(len) || len < 1e-6) return out.set(0, 1, 0)
  return out.divideScalar(len)
}

/** 建立 48 邊高細分胖橘菇傘帽（含柔和 5 瓣波浪與漸層頂點色）。 */
function createMushroomCapGeo(radialSegs = 48, ringSegs = 28): BufferGeometry {
  const cols = radialSegs + 1
  const rows = ringSegs + 1
  const positions = new Float32Array(cols * rows * 3)
  const normals = new Float32Array(cols * rows * 3)
  const uvs = new Float32Array(cols * rows * 2)
  const colors = new Float32Array(cols * rows * 3)
  const indices: number[] = []

  const cUnder = new Color(0x9a3014)
  const cMid = new Color(0xe86b2c)
  const cWarm = new Color(0xf27d36)
  const cTop = new Color(0xcf4a1d)

  for (let ir = 0; ir <= ringSegs; ir++) {
    const u = ir / ringSegs
    // 依高度混色，強化傘帽體積與下緣暗部 AO
    if (u < 0.24) {
      _colTmp.lerpColors(cUnder, cMid, smoothstep(0.0, 0.24, u))
    } else if (u < 0.62) {
      _colTmp.lerpColors(cMid, cWarm, smoothstep(0.24, 0.62, u))
    } else {
      _colTmp.lerpColors(cWarm, cTop, smoothstep(0.62, 1.0, u))
    }
    for (let it = 0; it <= radialSegs; it++) {
      const v = it / radialSegs
      const theta = v * TAU
      capSample(u, theta, _vA)
      capNormal(u, theta, _vB)
      const idx = ir * cols + it
      positions[idx * 3] = _vA.x
      positions[idx * 3 + 1] = _vA.y
      positions[idx * 3 + 2] = _vA.z
      normals[idx * 3] = _vB.x
      normals[idx * 3 + 1] = _vB.y
      normals[idx * 3 + 2] = _vB.z
      uvs[idx * 2] = v
      uvs[idx * 2 + 1] = u
      colors[idx * 3] = _colTmp.r
      colors[idx * 3 + 1] = _colTmp.g
      colors[idx * 3 + 2] = _colTmp.b
    }
  }
  for (let ir = 0; ir < ringSegs; ir++) {
    for (let it = 0; it < radialSegs; it++) {
      const a = ir * cols + it
      const b = a + 1
      const c = a + cols
      const d = c + 1
      indices.push(a, b, d, a, d, c)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  return geo
}

/** 建立完全貼合波浪傘帽曲面的微凸奶油白圓斑（邊緣微嵌 -8 mm，中心凸起 +20..26 mm）。 */
function createConformalSpotGeo(
  uCenter: number,
  thetaCenter: number,
  worldRadius: number,
  bumpHeight: number,
): BufferGeometry {
  // 估算局部切向弧長比例，使圓斑在曲面上呈現正圓
  const pC = capSample(uCenter, thetaCenter, new Vector3())
  const pU = capSample(Math.min(0.98, uCenter + 0.02), thetaCenter, new Vector3())
  const dsDu = Math.max(0.05, pU.distanceTo(pC) / 0.02)
  const horizR = Math.max(0.08, Math.hypot(pC.x, pC.z))

  const rings = 5
  const segs = 20
  const vertCount = 1 + rings * segs
  const positions = new Float32Array(vertCount * 3)
  const uvs = new Float32Array(vertCount * 2)
  const colors = new Float32Array(vertCount * 3)
  const indices: number[] = []

  const cCenter = new Color(0xfff1c4)
  const cEdge = new Color(0xf4d896)

  const nC = capNormal(uCenter, thetaCenter, new Vector3())
  positions[0] = pC.x + nC.x * bumpHeight
  positions[1] = pC.y + nC.y * bumpHeight
  positions[2] = pC.z + nC.z * bumpHeight
  uvs[0] = 0.5
  uvs[1] = 0.5
  colors[0] = cCenter.r
  colors[1] = cCenter.g
  colors[2] = cCenter.b

  for (let ir = 1; ir <= rings; ir++) {
    const frac = ir / rings
    // 柔軟枕頭狀剖面：中心平滑隆起，最外圈微嵌 -0.008 m 貼合無縫
    const lift = lerp(-0.008, bumpHeight, Math.cos(frac * Math.PI * 0.5) ** 0.82)
    _colTmp.lerpColors(cCenter, cEdge, smoothstep(0.55, 1.0, frac))
    for (let is = 0; is < segs; is++) {
      const ang = (is / segs) * TAU
      const du = (Math.cos(ang) * worldRadius * frac) / dsDu
      const dTheta = (Math.sin(ang) * worldRadius * frac) / horizR
      const u = clamp(uCenter + du, 0.24, 0.96)
      const th = thetaCenter + dTheta
      capSample(u, th, _vA)
      capNormal(u, th, _vB)
      const vi = 1 + (ir - 1) * segs + is
      positions[vi * 3] = _vA.x + _vB.x * lift
      positions[vi * 3 + 1] = _vA.y + _vB.y * lift
      positions[vi * 3 + 2] = _vA.z + _vB.z * lift
      uvs[vi * 2] = 0.5 + Math.cos(ang) * 0.5 * frac
      uvs[vi * 2 + 1] = 0.5 + Math.sin(ang) * 0.5 * frac
      colors[vi * 3] = _colTmp.r
      colors[vi * 3 + 1] = _colTmp.g
      colors[vi * 3 + 2] = _colTmp.b
    }
  }

  for (let is = 0; is < segs; is++) {
    const next = (is + 1) % segs
    indices.push(0, 1 + next, 1 + is)
  }
  for (let ir = 1; ir < rings; ir++) {
    const r0 = 1 + (ir - 1) * segs
    const r1 = 1 + ir * segs
    for (let is = 0; is < segs; is++) {
      const next = (is + 1) % segs
      indices.push(r0 + is, r0 + next, r1 + next, r0 + is, r1 + next, r1 + is)
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** 建立厚實立體放射折褶菌褶底面（外緣鎖定傘帽波浪曲線，法線朝下）。 */
function createGillUndersideGeo(): BufferGeometry {
  const radialSegs = 96
  const ringSegs = 8
  const cols = radialSegs + 1
  const rows = ringSegs + 1
  const positions = new Float32Array(cols * rows * 3)
  const uvs = new Float32Array(cols * rows * 2)
  const indices: number[] = []

  const rIn = 0.45
  const rOut = 1.245

  for (let ir = 0; ir <= ringSegs; ir++) {
    const t = ir / ringSegs
    const baseR = lerp(rIn, rOut, t)
    // 略呈微凹鐘腹，讓平視角度能看見飽滿立體菌褶
    const baseY = lerp(3.065, 2.978, smoothstep(0, 1, t))
    const fluteEnv = Math.sin(t * Math.PI) ** 0.7
    const waveEnv = smoothstep(0.55, 1.0, t)
    for (let it = 0; it <= radialSegs; it++) {
      const theta = (it / radialSegs) * TAU
      const w = capWaveScalar(theta)
      const r = baseR + w * 0.018 * waveEnv
      const flute = Math.cos(theta * 48) * 0.011 * fluteEnv
      const y = baseY + w * 0.014 * waveEnv - flute
      const idx = ir * cols + it
      positions[idx * 3] = Math.sin(theta) * r
      positions[idx * 3 + 1] = y
      positions[idx * 3 + 2] = Math.cos(theta) * r
      const uvR = 0.49 * (r / rOut)
      uvs[idx * 2] = 0.5 + Math.cos(theta) * uvR
      uvs[idx * 2 + 1] = 0.5 + Math.sin(theta) * uvR
    }
  }
  // 確保法線朝下 (-Y)：(a->b) 沿 +theta、(a->c) 沿 +r，(dP/dt) × (dP/dr) 指向 -Y
  for (let ir = 0; ir < ringSegs; ir++) {
    for (let it = 0; it < radialSegs; it++) {
      const a = ir * cols + it
      const b = a + 1
      const c = a + cols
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

/** 建立 32 邊雙層厚壁圓潤鈴鐺 LatheGeometry（開口朝下、捲邊飽滿，單面 FrontSide 即可）。 */
function createBellDomeGeo(): LatheGeometry {
  const pts: Vector2[] = [
    // 內壁頂部 → 內壁側腹 → 圓潤捲唇 → 外壁胖腹 → 外壁頂部
    new Vector2(0.002, 0.258),
    new Vector2(0.055, 0.255),
    new Vector2(0.19, 0.24),
    new Vector2(0.31, 0.16),
    new Vector2(0.365, 0.04),
    new Vector2(0.362, -0.025),
    new Vector2(0.39, -0.045),
    new Vector2(0.422, -0.025),
    new Vector2(0.425, 0.03),
    new Vector2(0.40, 0.125),
    new Vector2(0.335, 0.22),
    new Vector2(0.23, 0.29),
    new Vector2(0.11, 0.326),
    new Vector2(0.002, 0.338),
  ]
  const geo = new LatheGeometry(pts, 32)
  geo.computeVertexNormals()
  return geo
}

/** 建立 12 齒復古黃銅鏤空齒輪（單位半徑 1.0，軸向 Z，含輪輻、輪轂與 4 顆螺帽）。 */
function createSpokedGearGeo(): BufferGeometry {
  const bucket = new GeoBucket(true)
  const teeth = 12
  const seg = TAU / teeth
  const rRoot = 0.78
  const rTip = 1.0
  const shape = new Shape()
  for (let i = 0; i < teeth; i++) {
    const a0 = i * seg
    const a1 = a0 + seg * 0.16
    const a2 = a0 + seg * 0.3
    const a3 = a0 + seg * 0.7
    const a4 = a0 + seg * 0.84
    if (i === 0) shape.moveTo(Math.cos(a0) * rRoot, Math.sin(a0) * rRoot)
    else shape.lineTo(Math.cos(a0) * rRoot, Math.sin(a0) * rRoot)
    shape.lineTo(Math.cos(a1) * rRoot, Math.sin(a1) * rRoot)
    shape.lineTo(Math.cos(a2) * rTip, Math.sin(a2) * rTip)
    shape.lineTo(Math.cos(a3) * rTip, Math.sin(a3) * rTip)
    shape.lineTo(Math.cos(a4) * rRoot, Math.sin(a4) * rRoot)
  }
  shape.closePath()

  // 4 個扇形鏤空減重孔，展現精緻機械層次
  const holes = 4
  for (let h = 0; h < holes; h++) {
    const aStart = (h / holes) * TAU + 0.18
    const aEnd = ((h + 1) / holes) * TAU - 0.18
    const hole = new Shape()
    hole.absarc(0, 0, 0.58, aStart, aEnd, false)
    hole.absarc(0, 0, 0.32, aEnd, aStart, true)
    hole.closePath()
    shape.holes.push(hole)
  }

  const depth = 0.62
  const rim = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.085,
    bevelSize: 0.025,
    bevelSegments: 1,
    curveSegments: 5,
  })
  rim.translate(0, 0, -depth / 2)
  bucket.add(rim, undefined, 0xdca832)

  // 中央凸輪轂與前後 4 顆亮金螺帽
  bucket.add(new CylinderGeometry(0.32, 0.34, 1.02, 18), { rx: Math.PI / 2 }, 0x8e6622)
  bucket.add(new CylinderGeometry(0.14, 0.14, 1.18, 14), { rx: Math.PI / 2 }, 0x5d4418)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4
    const bx = Math.cos(a) * 0.22
    const by = Math.sin(a) * 0.22
    bucket.add(new SphereGeometry(0.055, 8, 6), { px: bx, py: by, pz: 0.51, sz: 0.6 }, 0xf6d358)
    bucket.add(new SphereGeometry(0.055, 8, 6), { px: bx, py: by, pz: -0.51, sz: 0.6 }, 0xf6d358)
  }

  return bucket.build()
}

/** 建立立體倒角箭頭指針（樞紐於原點，指向 +Y，置中於 z = 0）。 */
function createArrowHandGeo(): BufferGeometry {
  const shape = new Shape()
  shape.moveTo(-0.022, -0.095)
  shape.lineTo(0.022, -0.095)
  shape.lineTo(0.027, 0.285)
  shape.lineTo(0.072, 0.268)
  shape.lineTo(0, 0.44)
  shape.lineTo(-0.072, 0.268)
  shape.lineTo(-0.027, 0.285)
  shape.closePath()

  const depth = 0.012
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.0045,
    bevelSegments: 2,
  })
  geo.translate(0, 0, -depth / 2)

  const bucket = new GeoBucket(true)
  // 保留倒角陰影，由各實例分別指定針色。
  bucket.add(geo, undefined, (_x, _y, _z, _nx, _ny, nz, out) => {
    out.setScalar(lerp(0.35, 1, smoothstep(0.1, 0.85, Math.abs(nz))))
  })
  return bucket.build()
}

/** 建立單扇上下對稱的倒角咕咕木門（樞紐於 x = 0，門扇延伸至 x = +DOOR_W，便於右門繞 Z 轉 π 零翻轉共用）。 */
function createCuckooDoorGeo(): BufferGeometry {
  const bucket = new GeoBucket(true)
  const h = DOOR_TOP_Y - DOOR_BOTTOM_Y
  // 主門板（倒角 0.011 消除開合初段中線微疊）
  bucket.add(
    new RoundedBoxGeometry(DOOR_W, h, 0.022, 2, 0.011),
    { px: DOOR_W / 2 },
    0x7e4c30,
  )
  // 上下左右立體鑲邊線框（嚴格上下對稱）
  const frameT = 0.022
  bucket.add(new RoundedBoxGeometry(DOOR_W - 0.006, frameT, 0.03, 1, 0.003), { px: DOOR_W / 2, py: h / 2 - frameT / 2 - 0.004 }, 0x5c3622)
  bucket.add(new RoundedBoxGeometry(DOOR_W - 0.006, frameT, 0.03, 1, 0.003), { px: DOOR_W / 2, py: -h / 2 + frameT / 2 + 0.004 }, 0x5c3622)
  bucket.add(new RoundedBoxGeometry(frameT, h - 0.012, 0.03, 1, 0.003), { px: frameT / 2 + 0.003 }, 0x5c3622)
  bucket.add(new RoundedBoxGeometry(frameT, h - 0.012, 0.03, 1, 0.003), { px: DOOR_W - frameT / 2 - 0.003 }, 0x5c3622)
  // 中央小金銅拉門圓鈕（正反雙面）
  bucket.add(new SphereGeometry(0.011, 8, 6), { px: DOOR_W - 0.022, pz: 0.018 }, 0xe8b93a)
  bucket.add(new SphereGeometry(0.011, 8, 6), { px: DOOR_W - 0.022, pz: -0.018 }, 0xe8b93a)
  return bucket.build()
}

/** 建立頂部標誌性 ∞ 雙環金色大發條鑰匙（高約 0.84 m，底端於 y = 0）。 */
function createWindupKeyGeo(): BufferGeometry {
  const bucket = new GeoBucket(true)
  // 粗軸與裝飾環
  bucket.add(new CylinderGeometry(0.056, 0.068, 0.56, 22), { py: 0.28 }, 0xeec03e)
  bucket.add(new TorusGeometry(0.074, 0.018, 12, 26), { py: 0.25, rx: Math.PI / 2 }, 0xd6a228)
  bucket.add(new SphereGeometry(0.09, 18, 14), { py: 0.55 }, 0xf5cc4c)
  bucket.add(new SphereGeometry(0.044, 14, 10), { py: 0.655 }, 0xfae078)
  // 左右兩片飽滿圓潤 TorusGeometry 雙環（高至 y ≈ 0.84 m）
  for (const side of [-1, 1]) {
    bucket.add(
      new TorusGeometry(0.198, 0.055, 18, 36),
      { px: side * 0.222, py: 0.555, sx: 0.96, sy: 1.12, sz: 1.0 },
      (_x, y, _z, _nx, _ny, _nz, out) => {
        _colA.setHex(0xd49d24)
        _colB.setHex(0xf8d458)
        out.lerpColors(_colA, _colB, smoothstep(0.32, 0.78, y))
      },
    )
    // 環內小裝飾鉚肩
    bucket.add(new SphereGeometry(0.032, 10, 8), { px: side * 0.09, py: 0.555 }, 0xfae078)
  }
  return bucket.build()
}

/** 建立報時橘菇暖奶油菌柄（精準映射 clock-mushroom-face.webp 下半部手繪表情與粉紅腮紅，正面朝 +Z，雙眼高度鎖定 y = 0.101）。 */
function createOrangeMushroomBodyGeo(): BufferGeometry {
  const bucket = new GeoBucket(true)
  const body = [
    [0, 0], [0.043, 0], [0.057, 0.003], [0.069, 0.011], [0.076, 0.026],
    [0.078, 0.046], [0.076, 0.072], [0.07, 0.096], [0.062, 0.118],
    [0.056, 0.14], [0, 0.142],
  ].map(([r, y]) => new Vector2(r, y))
  // phiStart = π 將 UV 接縫置於正後方 (-Z)，正前方 (+Z) 落於 u = 0.50 且由左 (-X) 至右 (+X) 正立無鏡像
  const stemGeo = new LatheGeometry(body, 36, Math.PI, TAU)
  const posAttr = stemGeo.getAttribute('position')
  const uvAttr = stemGeo.getAttribute('uv')
  if (posAttr && uvAttr) {
    for (let i = 0; i < posAttr.count; i++) {
      const t = uvAttr.getX(i)
      const py = posAttr.getY(i)
      // 貼圖雙眼中心位於 u = 0.407 / 0.591、v = 0.284；對應正面 ±28°、y = 0.101（與原 3D 雙眼同高）
      // 上界 clamp 至 0.452（帽底柔影交界以下，不滲橘帽色），下界 clamp 至 0.015（均勻暖奶油底色）
      const u = clamp(0.5 + (t - 0.5) * 1.18, 0.02, 0.98)
      const v = clamp(0.284 + (py - 0.101) * 4.8, 0.015, 0.452)
      uvAttr.setXY(i, u, v)
    }
    uvAttr.needsUpdate = true
  }
  bucket.add(stemGeo, { sz: 0.95 }, (_x, y, _z, _nx, _ny, _nz, out) => {
    // 臉部維持純白 (1,1,1) 原汁呈現手繪腮紅與暖奶油筆觸，僅腳底接觸木台處微壓柔和 AO
    const ao = lerp(0.86, 1.0, smoothstep(0, 0.032, y))
    out.setRGB(ao, ao, ao)
  })
  return bucket.build()
}

/** 依場景橘菇圖集塑形橘傘帽、立體圓斑與放射菌褶（腳底中心在原點，正面朝 +Z；菌柄表情由 createOrangeMushroomBodyGeo 承接，避免雙眼重影）。 */
function createOrangeMushroomGeo(): BufferGeometry {
  const bucket = new GeoBucket(true)

  // 壓短前後深度，保留正面的寬帽沿與跳躍時的護欄淨空。
  const capDepth = 0.79
  const cap = [new Vector2(0.094, 0.124), new Vector2(0.1, 0.122), new Vector2(0.106, 0.126)]
  for (let i = 0; i <= 12; i++) {
    const a = i * Math.PI / 24
    cap.push(new Vector2(0.108 * Math.cos(a), 0.135 + 0.087 * Math.sin(a)))
  }
  const rim = new Color(0xc44114)
  const orange = new Color(0xf27622)
  const crown = new Color(0xff9a3c)
  bucket.add(new LatheGeometry(cap, 32), { sz: capDepth }, (_x, y, _z, _nx, _ny, _nz, out) => {
    out.lerpColors(rim, orange, smoothstep(0.122, 0.16, y)).lerp(crown, smoothstep(0.16, 0.222, y))
  })

  // 在橢球面上依經緯角定位，各斑點的短軸沿帽面法線。
  const spots = [
    [0, 0.58, 0.024], [-0.91, 0.32, 0.017], [0.94, 0.36, 0.018],
    [-1.48, 1.01, 0.016], [1.52, 0.94, 0.017], [-2.36, 0.48, 0.02], [2.66, 0.64, 0.021],
  ]
  const cream = new Color(0xfff4a8)
  const yellow = new Color(0xfad84a)
  const forward = new Vector3(0, 0, 1)
  for (const [azimuth, elevation, radius] of spots) {
    const x = Math.sin(azimuth) * Math.cos(elevation)
    const y = Math.sin(elevation)
    const z = Math.cos(azimuth) * Math.cos(elevation)
    const normal = new Vector3(x / 0.108, y / 0.087, z / (0.108 * capDepth)).normalize()
    const center = new Vector3(0.108 * x, 0.135 + 0.087 * y, 0.108 * capDepth * z)
    center.addScaledVector(normal, -0.004)
    const matrix = new Matrix4().compose(center, new Quaternion().setFromUnitVectors(forward, normal), new Vector3(radius, radius, 0.0065))
    bucket.add(new SphereGeometry(1, 16, 10), { matrix }, (_x, wy, _z, _nx, _ny, _nz, out) => {
      out.lerpColors(yellow, cream, smoothstep(center.y - radius, center.y + radius, wy))
    })
  }

  // 淺凹的傘底與放射菌褶，外端接入捲邊。
  const underside = [new Vector2(0.054, 0.137), new Vector2(0.078, 0.128), new Vector2(0.094, 0.124)]
  bucket.add(new LatheGeometry(underside, 32), { sz: capDepth }, 0xffe6b0)
  for (let i = 0; i < 18; i++) {
    const a = TAU * i / 18
    const fold = new SphereGeometry(1, 8, 6)
    fold.scale(0.0025, 0.002, 0.019)
    fold.rotateX(0.29).translate(0, 0.128, 0.076).rotateY(a)
    bucket.add(fold, { sz: capDepth }, i % 2 ? 0xb47543 : 0xf6cf8f)
  }

  return bucket.build()
}

/** 新增一顆可愛迷你橘菇點綴（直接併入現有靜態桶，零額外 DC）。 */
function addMiniMushroom(
  plaster: GeoBucket,
  cap: GeoBucket,
  x: number,
  y: number,
  z: number,
  scale: number,
  yaw: number,
): void {
  const m = new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(0, yaw, 0)),
    new Vector3(scale, scale, scale),
  )
  const local = (px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): Matrix4 =>
    new Matrix4().copy(m).multiply(
      new Matrix4().compose(
        new Vector3(px, py, pz),
        new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
        new Vector3(sx, sy, sz),
      ),
    )

  plaster.add(new CylinderGeometry(0.038, 0.048, 0.08, 12), { matrix: local(0, 0.04, 0) }, 0xf6ead2)
  cap.add(new SphereGeometry(0.088, 14, 10, 0, TAU, 0, Math.PI * 0.56), { matrix: local(0, 0.068, 0) }, 0xe86b2c)
  const spots: readonly (readonly [number, number, number])[] = [
    [-0.04, 0.128, 0.042],
    [0.044, 0.124, 0.036],
    [0, 0.142, -0.044],
  ]
  for (const [sx, sy, sz] of spots) {
    _vA.set(sx, sy - 0.068, sz).normalize()
    const qSpot = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), _vA)
    const sm = new Matrix4().copy(m).multiply(
      new Matrix4().compose(new Vector3(sx, sy, sz), qSpot, new Vector3(0.022, 0.022, 0.009)),
    )
    cap.add(new SphereGeometry(1, 8, 6), { matrix: sm }, 0xfff1c4)
  }
}

/** 計算圓柱塔頸在高度 y 的半徑。 */
function neckRadiusAt(y: number): number {
  const t = clamp((y - 2.0) / 1.12, 0, 1)
  return lerp(0.515, 0.465, t) + Math.sin(t * Math.PI) * 0.016
}

// ============================================================================
// 主建構函式：高模升級版菇菇鐘 V3（17 DC：11 靜態合併＋6 動態）
// ============================================================================

export function addMushroomClockV3(
  parent: Object3D,
  place: MushroomClockPlace,
  pbr?: PbrLike,
  onTextureLoad?: () => void,
): MushroomClockHandle {
  const { x, y, z, yaw = 0, scale = 1 } = place

  let disposed = false
  const isDisposed = () => disposed
  const asyncCleanups: (() => void)[] = []
  const registerCleanup = (fn: () => void) => {
    asyncCleanups.push(fn)
  }

  const geometries = new Set<BufferGeometry>()
  const ownedMaterials = new Set<Material>()
  const textures = new Set<Texture>()
  const instancedMeshes = new Set<InstancedMesh>()

  const trackGeo = <T extends BufferGeometry>(geo: T): T => {
    geometries.add(geo)
    return geo
  }
  const trackTex = <T extends Texture>(tex: T): T => {
    textures.add(tex)
    return tex
  }
  const makeMat = (opts: PbrMatOpts): MeshStandardMaterial => {
    if (pbr) return pbr.create(opts)
    const mat = createFallbackStandard(opts)
    ownedMaterials.add(mat)
    return mat
  }

  const root = new Object3D()
  root.name = 'forestMushroomClockV3'
  root.position.set(x, y, z)
  root.rotation.y = yaw
  root.scale.setScalar(scale)
  parent.add(root)

  // 共用高解析貼圖（1024×1024 鐘面、512×512 放射菌褶、512×512 暖金磨砂玻璃、綠底金邊旗面、木箱與去背花卡）
  const dialTex = trackTex(createDialTexture(isDisposed, registerCleanup, onTextureLoad))
  const gillTex = trackTex(createGillTexture(isDisposed, registerCleanup, onTextureLoad))
  const warmGlassTex = trackTex(createWarmGlassTexture(isDisposed, registerCleanup, onTextureLoad))
  const bannerTex = trackTex(typeof document === 'undefined' ? makePlaceholderTexture(7, 65, 58) : maplePennant(isDisposed))
  const cratePlaceholderTex = trackTex(makePlaceholderTexture(182, 126, 74))
  const flowerPlaceholderTex = trackTex(makePlaceholderTexture(0, 0, 0, 0))
  const plaquePlaceholderTex = trackTex(makePlaceholderTexture(186, 144, 72))
  const mushroomFacePlaceholderTex = trackTex(makePlaceholderTexture(248, 232, 200))
  const contactShadowAlphaTex = trackTex(createContactShadowAlphaTexture(64))

  // 靜態 PBR 材質
  const matStoneWall = makeMat({
    kind: 'stone-crazy-wall',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.0,
    normalScale: 0.78,
    tileScale: 0.95,
    albedoStrength: 0.56,
    envMapIntensity: 0.52,
    triplanar: true,
  })
  const matStoneCarved = makeMat({
    kind: 'stone-carved',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.0,
    normalScale: 0.62,
    tileScale: 1.15,
    albedoStrength: 0.42,
    envMapIntensity: 0.55,
    triplanar: true,
  })
  const matPlaster = makeMat({
    kind: 'plaster-cream',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.0,
    normalScale: 0.24,
    tileScale: 1.05,
    albedoStrength: 0.42,
    envMapIntensity: 0.6,
    triplanar: true,
  })
  const matTimber = makeMat({
    kind: 'timber-carved',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.74,
    metalness: 0.0,
    normalScale: 0.62,
    tileScale: 1.35,
    albedoStrength: 0.44,
    envMapIntensity: 0.56,
    triplanar: true,
  })
  // 復古朱漆紅外框（0xa82e26）與溫潤古董蜜金銅鐘耳（0xd8aa42）共用古董漆釉 PBR 材質（roughness 0.42 告別塑膠感）
  const matEnamel = makeMat({
    kind: 'clock-enamel',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.12,
    normalScale: 0.48,
    tileScale: 1.4,
    albedoStrength: 0.42,
    envMapIntensity: 0.62,
    triplanar: true,
  })
  const matCrate = makeMat({
    kind: 'timber-carved',
    map: cratePlaceholderTex,
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.0,
    normalScale: 0.45,
    tileScale: 1.0,
    normalOnly: true,
    albedoStrength: 0,
    envMapIntensity: 0.54,
    uvMapped: true,
    triplanar: false,
  })
  const matMetal = makeMat({
    kind: 'aged-brass',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.84,
    normalScale: 0.68,
    tileScale: 1.5,
    albedoStrength: 0.56,
    envMapIntensity: 0.9,
    triplanar: true,
  })
  const matMushroomCap = makeMat({
    kind: 'mushroom-cap',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.0,
    normalScale: 0.26,
    tileScale: 0.78,
    albedoStrength: 0.58,
    envMapIntensity: 0.66,
    subsurface: 0.16,
    triplanar: true,
  })
  const matGill = makeMat({
    kind: 'mushroom-cap',
    map: gillTex,
    roughness: 0.76,
    metalness: 0.0,
    normalScale: 0.45,
    base: { bumpMap: gillTex, bumpScale: 0.12 },
    tileScale: 1.1,
    normalOnly: true,
    albedoStrength: 0,
    envMapIntensity: 0.54,
    triplanar: true,
  })
  const matFoliage = makeMat({
    kind: 'ancient-moss',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.0,
    normalScale: 0.26,
    tileScale: 1.25,
    albedoStrength: 0.55,
    envMapIntensity: 0.56,
    subsurface: 0.18,
    triplanar: true,
  })
  const matDial = makeMat({
    kind: 'clock-enamel',
    map: dialTex,
    emissiveMap: dialTex,
    emissive: 0xffe4b5,
    emissiveIntensity: 0.24,
    roughness: 0.5,
    metalness: 0.02,
    normalScale: 0.25,
    tileScale: 2.2,
    normalOnly: true,
    albedoStrength: 0,
    envMapIntensity: 0.36,
    // uvMapped 讓 clock-enamel 法線/粗度載入（triplanar:false 且無 uvMapped 時 kind 會被略過）。
    uvMapped: true,
    triplanar: false,
    base: { bumpMap: dialTex, bumpScale: 0.04 },
  })
  if (!matDial.emissiveMap) {
    matDial.emissiveMap = dialTex
    matDial.needsUpdate = true
  }
  // 咕咕門暖金背板：套用 lantern-warm-glass.webp（map + emissiveMap）呈現溫潤發光磨砂玻璃背光
  const matDoorBack = makeMat({
    color: 0x8c5628,
    map: warmGlassTex,
    emissive: 0xffb85c,
    emissiveMap: warmGlassTex,
    emissiveIntensity: 1.2,
    roughness: 0.38,
    metalness: 0.0,
    envMapIntensity: 0.32,
    triplanar: false,
    base: { toneMapped: false },
  })
  if (!matDoorBack.emissiveMap) {
    matDoorBack.emissiveMap = warmGlassTex
    matDoorBack.needsUpdate = true
  }
  matDoorBack.toneMapped = false

  // 動態件 PBR 材質（一律 triplanar: false + uvMapped: true 防紋理滑動）
  const matDynKey = makeMat({
    kind: 'aged-brass',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.24,
    metalness: 0.88,
    normalScale: 0.68,
    tileScale: 1.8,
    albedoStrength: 0.56,
    envMapIntensity: 0.96,
    uvMapped: true,
    triplanar: false,
  })
  const matDynGear = makeMat({
    kind: 'aged-brass',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.3,
    metalness: 0.82,
    normalScale: 0.68,
    tileScale: 1.6,
    albedoStrength: 0.56,
    envMapIntensity: 0.88,
    uvMapped: true,
    triplanar: false,
  })
  // 烤藍鋼時分針（metalness 0.68, roughness 0.28）＋暗赤銅秒針（metalness 0.55，零額外 DC）
  const matDynHand = makeMat({
    kind: 'aged-brass',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.68,
    normalScale: 0.35,
    tileScale: 3,
    normalOnly: true,
    albedoStrength: 0,
    envMapIntensity: 0.82,
    uvMapped: true,
    triplanar: false,
  })
  const prevHandCompile = matDynHand.onBeforeCompile
  matDynHand.customProgramCacheKey = () => 'clock_hand_antique_metal_v1'
  matDynHand.onBeforeCompile = (shader: { fragmentShader: string }, renderer: unknown) => {
    prevHandCompile?.call(matDynHand, shader as never, renderer as never)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      '#include <metalnessmap_fragment>\n#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\n  if (vColor.r > vColor.b * 1.15) metalnessFactor = 0.55;\n#endif',
    )
  }
  const matDynDoor = makeMat({
    kind: 'timber-carved',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.0,
    normalScale: 0.34,
    albedoStrength: 0.24,
    envMapIntensity: 0.56,
    uvMapped: true,
    triplanar: false,
  })
  // 報時立體橘菇：由 clock-enamel 改為柔霧 mushroom-cap（roughness 0.64, normalScale 0.55 徹底去油光與臉部法線噪點）
  const matDynMushroom = makeMat({
    kind: 'mushroom-cap',
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.64,
    metalness: 0.0,
    normalScale: 0.55,
    tileScale: 1.8,
    albedoStrength: 0.36,
    envMapIntensity: 0.52,
    subsurface: 0.14,
    uvMapped: true,
    triplanar: false,
  })
  // 報時立體橘菇菌柄正面手繪表情與粉紅腮紅材質（柔霧無油光、純淨呈現 clock-mushroom-face.webp）
  const matDynMushroomFace = new MeshStandardMaterial({
    map: mushroomFacePlaceholderTex,
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.66,
    metalness: 0.0,
    envMapIntensity: 0.48,
  })
  matDynMushroomFace.userData.triplanar = false
  ownedMaterials.add(matDynMushroomFace)

  // 底座正面「HENESYS」古銅浮雕銘牌材質
  const matPlaque = new MeshStandardMaterial({
    map: plaquePlaceholderTex,
    color: 0xffffff,
    roughness: 0.36,
    metalness: 0.62,
    envMapIntensity: 0.85,
  })
  matPlaque.userData.triplanar = false
  ownedMaterials.add(matPlaque)
  // 底座去背手繪花卡材質（alphaTest: 0.42, depthWrite: true, transparent: false, DoubleSide）
  const matFlowerTuft = new MeshStandardMaterial({
    map: flowerPlaceholderTex,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.45,
    alphaTest: 0.42,
    depthWrite: true,
    transparent: false,
    side: DoubleSide,
  })
  matFlowerTuft.userData.triplanar = false
  ownedMaterials.add(matFlowerTuft)

  // 雙階石圓台外緣羽化接地接觸暗影環材質
  const matContactShadow = new MeshBasicMaterial({
    vertexColors: true,
    alphaMap: contactShadowAlphaTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  ownedMaterials.add(matContactShadow)

  // SSR 安全非同步載入 atlas3-crate.webp 與 flower-tuft.webp
  if (typeof document !== 'undefined') {
    const loader = new TextureLoader()
    const loadAsyncTex = (url: string, apply: (tex: Texture) => void): void => {
      const pending = loader.load(
        url,
        (tex: Texture) => {
          if (disposed) {
            tex.dispose()
            return
          }
          tex.colorSpace = SRGBColorSpace
          tex.wrapS = ClampToEdgeWrapping
          tex.wrapT = ClampToEdgeWrapping
          tex.anisotropy = 4
          tex.needsUpdate = true
          trackTex(tex)
          apply(tex)
          onTextureLoad?.()
        },
        undefined,
        () => { /* 載入失敗時維持佔位底圖 */ },
      )
      trackTex(pending)
    }
    loadAsyncTex(atlas3CrateUrl, (tex) => {
      matCrate.map = tex
      matCrate.needsUpdate = true
    })
    loadAsyncTex(flowerTuftUrl, (tex) => {
      matFlowerTuft.map = tex
      matFlowerTuft.needsUpdate = true
    })
    loadAsyncTex(clockHenesysPlaqueUrl, (tex) => {
      matPlaque.map = tex
      matPlaque.needsUpdate = true
    })
    loadAsyncTex(clockMushroomFaceUrl, (tex) => {
      matDynMushroomFace.map = tex
      matDynMushroomFace.needsUpdate = true
    })
  }
  const matBanner = makeMat({
    kind: 'fabric-woven',
    map: bannerTex,
    side: DoubleSide,
    alphaTest: 0.5,
    emissive: 0x381216,
    emissiveIntensity: 0.12,
    roughness: 0.62,
    metalness: 0.0,
    normalScale: 0.45,
    tileScale: 2.4,
    normalOnly: false,
    albedoStrength: 0.36,
    envMapIntensity: 0.38,
    uvMapped: true,
    triplanar: false,
  })

  // 靜態合併桶（實體投影桶；鐘面與暖光背板另為 2 個 noShadow 獨立 Mesh）
  const bWall = new GeoBucket(true)
  const bCarved = new GeoBucket(true)
  const bPlaster = new GeoBucket(true)
  const bTimber = new GeoBucket(true)
  const bEnamel = new GeoBucket(true)
  const bMetal = new GeoBucket(true)
  const bCap = new GeoBucket(true)
  const bFoliage = new GeoBucket(true)

  // =========================================================================
  // 1. 紮實雙階石砌圓台基座（y = -0.35..0.48 m，外半徑 1.65 m）
  // =========================================================================
  // 下階 40 邊野石圓台（底部接觸 AO 壓深至 0.62）
  bWall.add(
    createWildStoneDrumGeo(1.64, 1.595, BASE_BOTTOM_Y, LOWER_WALL_TOP_Y, 40, 5, 1.2),
    undefined,
    (wx, wy, wz, _nx, _ny, _nz, out) => {
      _colC.setHex(0xdcd6cb)
      const ao = wy <= 0 ? lerp(0.58, 0.62, smoothstep(BASE_BOTTOM_Y, 0, wy)) : lerp(0.62, 1.0, smoothstep(0, LOWER_WALL_TOP_Y, wy))
      const jitter = 0.96 + 0.08 * hash1(Math.round(wx * 9) * 13 + Math.round(wz * 9) * 7 + Math.round(wy * 11))
      out.setRGB(_colC.r * ao * jitter, _colC.g * ao * jitter, _colC.b * ao * jitter)
    },
  )
  // 下階 14 mm 暗縫內縮灰漿底環（頂面 0.256 m，低於壓頂石頂面 16 mm 防共面）
  bWall.add(new CylinderGeometry(1.622, 1.616, 0.068, 40, 1, false), { py: 0.222 }, 0x4f4a43)

  // 下階 28 塊逐塊倒角 stone-carved 壓頂圓環石塊（14 mm 清晰暗縫，外半徑 1.65 m）
  const lowerCapCount = 28
  const lowerCapStep = TAU / lowerCapCount
  const lowerWedgeProto = createWedgeCapstoneGeo(1.2, 1.65, lowerCapStep, 0.014, 0.072, 0.008)
  for (let i = 0; i < lowerCapCount; i++) {
    const a = (i + 0.5) * lowerCapStep
    const dy = (hash1(i * 3.7 + 1) - 0.5) * 0.004
    const tint = 0.91 + hash1(i * 5.3 + 9) * 0.12
    const stoneBase = new Color(0xe4dfd4)
    bCarved.add(
      lowerWedgeProto,
      { py: 0.2 + dy, ry: a },
      (_wx, wy, _wz, _nx, _ny, _nz, out) => {
        const ao = lerp(0.76, 1.0, smoothstep(0.2, LOWER_COPING_TOP_Y, wy)) * tint
        out.setRGB(stoneBase.r * ao, stoneBase.g * ao, stoneBase.b * ao)
      },
      true,
    )
  }
  lowerWedgeProto.dispose()

  // 上階 40 邊野石圓台（底部接觸 AO 壓深至 0.68）
  bWall.add(
    createWildStoneDrumGeo(1.23, 1.195, 0.24, UPPER_WALL_TOP_Y, 40, 4, 6.4),
    undefined,
    (wx, wy, wz, _nx, _ny, _nz, out) => {
      _colC.setHex(0xdad4c9)
      const ao = lerp(0.68, 1.0, smoothstep(0.26, UPPER_WALL_TOP_Y, wy))
      const jitter = 0.96 + 0.08 * hash1(Math.round(wx * 10) * 11 + Math.round(wz * 10) * 5)
      out.setRGB(_colC.r * ao * jitter, _colC.g * ao * jitter, _colC.b * ao * jitter)
    },
  )
  // 上階暗縫灰漿底環（頂面 0.462 m，低於上階壓頂石 18 mm）
  bWall.add(new CylinderGeometry(1.234, 1.228, 0.064, 40, 1, false), { py: 0.43 }, 0x4f4a43)

  // 上階 22 塊逐塊倒角 stone-carved 壓頂圓環石塊（14 mm 暗縫，外半徑 1.26 m）
  const upperCapCount = 22
  const upperCapStep = TAU / upperCapCount
  const upperWedgeProto = createWedgeCapstoneGeo(0.88, 1.26, upperCapStep, 0.014, 0.07, 0.008)
  for (let i = 0; i < upperCapCount; i++) {
    const a = i * upperCapStep
    const dy = (hash1(i * 4.1 + 17) - 0.5) * 0.003
    const tint = 0.92 + hash1(i * 7.9 + 3) * 0.11
    const stoneBase = new Color(0xe7e2d7)
    bCarved.add(
      upperWedgeProto,
      { py: 0.41 + dy, ry: a },
      (_wx, wy, _wz, _nx, _ny, _nz, out) => {
        const ao = lerp(0.78, 1.0, smoothstep(0.41, UPPER_COPING_TOP_Y, wy)) * tint
        out.setRGB(stoneBase.r * ao, stoneBase.g * ao, stoneBase.b * ao)
      },
      true,
    )
  }
  upperWedgeProto.dispose()

  // 上階中央鋪面石盤（頂面 0.468 m，內縮 12 mm 與壓頂石形成立體層次）
  bCarved.add(new CylinderGeometry(0.905, 0.91, 0.068, 36), { py: 0.434 }, (wx, _wy, wz, _nx, _ny, _nz, out) => {
    _colC.setHex(0xe0dbd0)
    const r = Math.hypot(wx, wz)
    const ao = lerp(0.72, 0.94, smoothstep(0.65, 0.9, r))
    out.setRGB(_colC.r * ao, _colC.g * ao, _colC.b * ao)
  })

  // 前方 3 階圓角小石階（朝 +Z，最外緣半徑 ≈ 1.91 m <= 2.0 m）
  const stepSpecs: readonly { w: number; d: number; zCenter: number; yBot: number; yTop: number }[] = [
    { w: 0.98, d: 0.4, zCenter: 1.66, yBot: BASE_BOTTOM_Y, yTop: 0.158 },
    { w: 0.86, d: 0.42, zCenter: 1.45, yBot: 0.04, yTop: 0.312 },
    { w: 0.74, d: 0.42, zCenter: 1.25, yBot: 0.22, yTop: 0.464 },
  ]
  for (let i = 0; i < stepSpecs.length; i++) {
    const s = stepSpecs[i]
    const treadH = 0.044
    const riserH = s.yTop - s.yBot - treadH * 0.6
    bCarved.add(
      new RoundedBoxGeometry(s.w - 0.024, riserH, s.d - 0.02, 2, 0.018),
      { py: s.yBot + riserH / 2, pz: s.zCenter - 0.008 },
      solidAoY(0xd8d2c6, Math.max(0, s.yBot), s.yTop - 0.03, i === 0 ? 0.62 : 0.76, 0.94),
    )
    bCarved.add(
      new RoundedBoxGeometry(s.w, treadH, s.d, 3, 0.014),
      { py: s.yTop - treadH / 2, pz: s.zCenter },
      solidAoY(0xe8e3d8, s.yTop - treadH, s.yTop, 0.86, 1.0),
    )
  }
  // 石階兩側階梯狀矮護石
  for (const side of [-1, 1]) {
    bCarved.add(
      new RoundedBoxGeometry(0.11, 0.56, 0.24, 2, 0.02),
      { px: side * 0.515, py: BASE_BOTTOM_Y + 0.28, pz: 1.66 },
      solidAoY(0xdad4c8, 0, 0.21, 0.64, 0.96),
    )
    bCarved.add(
      new RoundedBoxGeometry(0.11, 0.34, 0.24, 2, 0.02),
      { px: side * 0.455, py: 0.2, pz: 1.44 },
      solidAoY(0xdcd6ca, 0.12, 0.37, 0.74, 0.97),
    )
  }

  // 周圍小木箱（左前主箱呼應原圖＋右後小箱，箱體套用 atlas3-crate.webp）與迷你橘菇點綴
  const maxHp = 3
  function addWoodenCrate(id: number, x: number, z: number, w: number, h: number, d: number, yaw: number) {
    const group = new Object3D()
    group.name = `wooden_crate_${id}`
    group.position.set(x, LOWER_COPING_TOP_Y + h / 2, z)
    group.rotation.y = yaw
    root.add(group)

    const body = new GeoBucket(true)
    const timber = new GeoBucket(true)
    const metal = new GeoBucket(true)
    body.add(new BoxGeometry(w - 0.010, h - 0.010, d - 0.010), undefined, 0xffffff)
    const rail = 0.032
    const out = 0.012
    for (const sy of [-1, 1]) {
      for (const sign of [-1, 1]) {
        timber.add(new RoundedBoxGeometry(w + out * 2, rail, rail, 1, 0.005), {
          py: sy * (h / 2 - rail / 2 + 0.002), pz: sign * (d / 2 + out * 0.25),
        }, 0x5d3724)
        timber.add(new RoundedBoxGeometry(rail, rail, d - rail * 1.4, 1, 0.005), {
          py: sy * (h / 2 - rail / 2 + 0.0005), px: sign * (w / 2 + out * 0.25),
        }, 0x5d3724)
      }
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        timber.add(new RoundedBoxGeometry(rail, h - rail * 2 + 0.002, rail, 1, 0.005), {
          px: sx * (w / 2 - rail * 0.35), pz: sz * (d / 2 - rail * 0.35),
        }, 0x543120)
        metal.add(new SphereGeometry(0.008, 6, 5), {
          px: sx * (w / 2 + out + 0.002), py: h / 2 - rail / 2 + 0.002, pz: sz * (d / 2 + out * 0.25),
        }, 0x6c747c)
      }
    }
    const diagLen = Math.hypot(w - rail * 2.5, h - rail * 2.5)
    const diagAng = Math.atan2(h - rail * 2.5, w - rail * 2.5)
    for (const sign of [-1, 1]) {
      timber.add(new BoxGeometry(diagLen, 0.026, 0.008), { pz: sign * d / 2, rz: sign * diagAng }, 0x6d4129)
    }
    for (const [bucket, mat] of [[body, matCrate], [timber, matTimber], [metal, matMetal]] as const) {
      const mesh = new Mesh(trackGeo(bucket.build()), mat)
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    const flash = new PointLight(0xffcb79, 0, 1.2)
    flash.position.copy(group.position)
    flash.visible = false
    root.add(flash)
    return { id, group, flash, hp: maxHp, shake: 0, respawnTimer: 0, pop: 0 }
  }

  const crates = [
    addWoodenCrate(0, -0.96, 1.04, 0.28, 0.26, 0.28, 0.36),
    addWoodenCrate(1, 1.14, -0.82, 0.24, 0.22, 0.24, -0.52),
  ]
  const center = new Vector3()
  const chipGeo = trackGeo(new BoxGeometry(1, 1, 1))
  const chipMat = new MeshStandardMaterial({ color: 0xbd8048 })
  ownedMaterials.add(chipMat)
  const chips: { mesh: Mesh, velocity: Vector3, age: number, size: number }[] = []
  let lastTime: number | undefined

  function nearbyCrate(wx: number, wy: number, wz: number, radius = 2.8): NearbyCrateInfo | null {
    root.updateWorldMatrix(true, false)
    let nearest: NearbyCrateInfo | null = null
    for (const { id, group, hp } of crates) {
      if (!hp) continue
      root.localToWorld(center.copy(group.position))
      if (Math.abs(wy - center.y) > 2.2) continue
      const dist = Math.hypot(wx - center.x, wy - center.y, wz - center.z)
      if (dist <= radius && (!nearest || dist < nearest.dist)) nearest = { id, hp, maxHp, dist }
    }
    return nearest
  }

  addMiniMushroom(bPlaster, bCap, -0.72, LOWER_COPING_TOP_Y, 1.24, 1.25, 0.42)

  // 2 支復古綠底金邊直立小旗幟木桿、橫桿與小橘菇頂飾（旗布為動態 InstancedMesh）
  const bannerSpecs: readonly { x: number; z: number; yaw: number; phase: number }[] = [
    { x: -1.31, z: 0.58, yaw: -0.22, phase: 0 },
    { x: 1.31, z: 0.58, yaw: 0.22, phase: 1.35 },
  ]
  const poleBaseY = LOWER_COPING_TOP_Y
  const poleH = 0.96
  const crossBarLocalY = 0.89
  const crossBarLocalZ = 0.028
  for (const bs of bannerSpecs) {
    const bm = new Matrix4().compose(
      new Vector3(bs.x, poleBaseY, bs.z),
      new Quaternion().setFromEuler(new Euler(0, bs.yaw, 0)),
      new Vector3(1, 1, 1),
    )
    const sub = (px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0): Matrix4 =>
      new Matrix4().copy(bm).multiply(
        new Matrix4().compose(new Vector3(px, py, pz), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(1, 1, 1)),
      )
    bTimber.add(new CylinderGeometry(0.048, 0.068, 0.048, 12), { matrix: sub(0, 0.024, 0) }, 0x4c2d1e)
    bTimber.add(new CylinderGeometry(0.022, 0.028, poleH, 12), { matrix: sub(0, poleH / 2, 0) }, 0x5c3724)
    bTimber.add(new CylinderGeometry(0.015, 0.015, 0.39, 10), { matrix: sub(0, crossBarLocalY, crossBarLocalZ, 0, 0, Math.PI / 2) }, 0x6b412a)
    bMetal.add(new SphereGeometry(0.024, 10, 8), { matrix: sub(-0.195, crossBarLocalY, crossBarLocalZ) }, 0xefc03c)
    bMetal.add(new SphereGeometry(0.024, 10, 8), { matrix: sub(0.195, crossBarLocalY, crossBarLocalZ) }, 0xefc03c)
    bMetal.add(new TorusGeometry(0.028, 0.008, 6, 14), { matrix: sub(0, poleH - 0.03, 0, Math.PI / 2) }, 0xdba82e)
    addMiniMushroom(bPlaster, bCap, bs.x, poleBaseY + poleH - 0.004, bs.z, 0.62, bs.yaw + 0.3)
  }

  // 青苔團塊與零星小花點綴（避開正前方石階區域）
  const mossSpecs: readonly { deg: number; r: number; y: number; sx: number; sy: number; sz: number; hex: number }[] = [
    // 下階接地緣
    { deg: 34, r: 1.56, y: 0.04, sx: 0.14, sy: 0.075, sz: 0.12, hex: 0x3e7a42 },
    { deg: 62, r: 1.59, y: 0.035, sx: 0.13, sy: 0.07, sz: 0.11, hex: 0x589949 },
    { deg: 96, r: 1.58, y: 0.045, sx: 0.16, sy: 0.085, sz: 0.13, hex: 0x386f3c },
    { deg: 132, r: 1.57, y: 0.04, sx: 0.15, sy: 0.08, sz: 0.12, hex: 0x529246 },
    { deg: 168, r: 1.58, y: 0.038, sx: 0.14, sy: 0.075, sz: 0.12, hex: 0x417e43 },
    { deg: -154, r: 1.59, y: 0.04, sx: 0.15, sy: 0.08, sz: 0.13, hex: 0x5a9c4a },
    { deg: -116, r: 1.57, y: 0.045, sx: 0.16, sy: 0.082, sz: 0.12, hex: 0x39703d },
    { deg: -78, r: 1.58, y: 0.035, sx: 0.13, sy: 0.07, sz: 0.11, hex: 0x62a44c },
    { deg: -36, r: 1.56, y: 0.04, sx: 0.14, sy: 0.072, sz: 0.12, hex: 0x407c42 },
    // 下階與上階交界縫
    { deg: 48, r: 1.24, y: 0.285, sx: 0.12, sy: 0.06, sz: 0.11, hex: 0x579848 },
    { deg: 112, r: 1.25, y: 0.285, sx: 0.13, sy: 0.065, sz: 0.11, hex: 0x3d7841 },
    { deg: 156, r: 1.24, y: 0.285, sx: 0.12, sy: 0.06, sz: 0.1, hex: 0x63a54d },
    { deg: -138, r: 1.25, y: 0.285, sx: 0.14, sy: 0.068, sz: 0.12, hex: 0x3f7a42 },
    { deg: -88, r: 1.24, y: 0.285, sx: 0.12, sy: 0.058, sz: 0.1, hex: 0x599b49 },
    // 上階木環旁
    { deg: 72, r: 1.01, y: 0.488, sx: 0.1, sy: 0.048, sz: 0.09, hex: 0x4a8a46 },
    { deg: -102, r: 1.02, y: 0.488, sx: 0.11, sy: 0.052, sz: 0.09, hex: 0x60a14b },
    { deg: 176, r: 1.01, y: 0.488, sx: 0.1, sy: 0.048, sz: 0.095, hex: 0x3b743f },
  ]
  const mossProto = createSoftMossPadGeo()
  mossSpecs.forEach((ms, i) => {
    const a = (ms.deg * Math.PI) / 180
    bFoliage.add(
      mossProto,
      { px: Math.sin(a) * ms.r, py: ms.y, pz: Math.cos(a) * ms.r, rx: i * 0.14, ry: a, rz: i * 0.11, sx: ms.sx, sy: ms.sy, sz: ms.sz },
      solidAoY(ms.hex, ms.y - ms.sy * 0.6, ms.y + ms.sy * 0.5, 0.68, 1.02),
      true,
    )
  })
  // 雙階石圓台外緣不規則碎石與延伸苔痕（避開正前方石階區域，破除完美同心圓感）
  const rimPebbleProto = new DodecahedronGeometry(1, 0)
  const rimPebbles: readonly { deg: number; r: number; sx: number; sy: number; sz: number; hex: number }[] = [
    { deg: 30, r: 1.72, sx: 0.11, sy: 0.044, sz: 0.09, hex: 0xc8c0b4 },
    { deg: 44, r: 1.67, sx: 0.085, sy: 0.036, sz: 0.072, hex: 0xb5ada1 },
    { deg: 74, r: 1.75, sx: 0.125, sy: 0.048, sz: 0.098, hex: 0xd0c9bc },
    { deg: 105, r: 1.69, sx: 0.095, sy: 0.040, sz: 0.082, hex: 0xb8b0a3 },
    { deg: 124, r: 1.78, sx: 0.078, sy: 0.032, sz: 0.068, hex: 0xcbc4b7 },
    { deg: 152, r: 1.71, sx: 0.118, sy: 0.046, sz: 0.095, hex: 0xbfb7aa },
    { deg: 174, r: 1.68, sx: 0.092, sy: 0.038, sz: 0.076, hex: 0xd3ccc0 },
    { deg: -164, r: 1.74, sx: 0.108, sy: 0.044, sz: 0.088, hex: 0xb7afa2 },
    { deg: -136, r: 1.70, sx: 0.122, sy: 0.046, sz: 0.096, hex: 0xccc5b8 },
    { deg: -108, r: 1.76, sx: 0.086, sy: 0.034, sz: 0.074, hex: 0xc0b8ab },
    { deg: -84, r: 1.68, sx: 0.112, sy: 0.045, sz: 0.092, hex: 0xd2cbc0 },
    { deg: -56, r: 1.73, sx: 0.096, sy: 0.038, sz: 0.080, hex: 0xb9b1a4 },
    { deg: -32, r: 1.71, sx: 0.105, sy: 0.042, sz: 0.086, hex: 0xc9c2b5 },
    { deg: 19, r: 1.88, sx: 0.074, sy: 0.030, sz: 0.062, hex: 0xbeb6a9 },
  ]
  rimPebbles.forEach((pb, i) => {
    const a = (pb.deg * Math.PI) / 180
    bCarved.add(
      rimPebbleProto,
      { px: Math.sin(a) * pb.r, py: pb.sy * 0.35, pz: Math.cos(a) * pb.r, rx: i * 0.35, ry: a + i * 0.8, rz: i * 0.22, sx: pb.sx, sy: pb.sy, sz: pb.sz },
      solidAoY(pb.hex, -0.02, pb.sy, 0.66, 0.98),
      true,
    )
  })
  rimPebbleProto.dispose()

  const outerMossPatches: readonly { deg: number; r: number; sx: number; sy: number; sz: number; hex: number }[] = [
    { deg: 52, r: 1.71, sx: 0.18, sy: 0.042, sz: 0.13, hex: 0x4b8944 },
    { deg: 118, r: 1.70, sx: 0.19, sy: 0.044, sz: 0.14, hex: 0x3e7a40 },
    { deg: -172, r: 1.72, sx: 0.17, sy: 0.040, sz: 0.13, hex: 0x589748 },
    { deg: -128, r: 1.70, sx: 0.20, sy: 0.046, sz: 0.14, hex: 0x448042 },
    { deg: -64, r: 1.72, sx: 0.18, sy: 0.042, sz: 0.13, hex: 0x529146 },
    { deg: -44, r: 1.69, sx: 0.16, sy: 0.038, sz: 0.12, hex: 0x3f7b40 },
  ]
  outerMossPatches.forEach((mp, i) => {
    const a = (mp.deg * Math.PI) / 180
    bFoliage.add(
      mossProto,
      { px: Math.sin(a) * mp.r, py: mp.sy * 0.38, pz: Math.cos(a) * mp.r, ry: a + i * 0.5, sx: mp.sx, sy: mp.sy, sz: mp.sz },
      solidAoY(mp.hex, 0.0, mp.sy, 0.70, 1.02),
      true,
    )
  })
  mossProto.dispose()

  // 底座 6 朵棒棒糖球花 → 改用去背手繪花卡 flower-tuft.webp（1 個輕量 InstancedMesh，稍後於根節點掛載）
  const flowerCardSpecs: readonly { x: number; y: number; z: number; sx: number; sy: number; yaw: number; tint: number }[] = [
    { x: 0.88, y: LOWER_COPING_TOP_Y, z: 1.12, sx: 0.23, sy: 0.22, yaw: 0.4, tint: 0xfff5f8 },
    { x: 1.02, y: LOWER_COPING_TOP_Y, z: 1.02, sx: 0.20, sy: 0.19, yaw: 1.5, tint: 0xfff9e6 },
    { x: -1.16, y: LOWER_COPING_TOP_Y, z: -0.86, sx: 0.22, sy: 0.21, yaw: 2.3, tint: 0xf4f8ff },
    { x: 1.38, y: LOWER_COPING_TOP_Y, z: -0.18, sx: 0.21, sy: 0.20, yaw: -0.8, tint: 0xfff4f8 },
    { x: -0.88, y: LOWER_COPING_TOP_Y, z: -1.14, sx: 0.22, sy: 0.21, yaw: 3.1, tint: 0xfff8e8 },
    { x: -0.62, y: LOWER_COPING_TOP_Y, z: 1.32, sx: 0.19, sy: 0.18, yaw: -1.6, tint: 0xffffff },
  ]

  // =========================================================================
  // 2. 飽滿鐘樓奶油塔身（y = 0.48..3.15 m）與紅白大錶盤、雙亮黃鈴鐺
  // =========================================================================
  // 精雕深木底環（48 邊線腳 LatheGeometry，穩坐於上階石盤 y = 0.468..0.588 m）
  const baseRingPts: Vector2[] = [
    new Vector2(0.56, 0.464),
    new Vector2(0.995, 0.464),
    new Vector2(1.01, 0.49),
    new Vector2(0.985, 0.515),
    new Vector2(0.96, 0.535),
    new Vector2(0.975, 0.558),
    new Vector2(0.945, 0.582),
    new Vector2(0.88, 0.592),
    new Vector2(0.56, 0.592),
  ]
  bTimber.add(new LatheGeometry(baseRingPts, 48), undefined, solidAoY(0x5a3524, 0.468, 0.588, 0.72, 1.0))
  bMetal.add(new TorusGeometry(0.96, 0.014, 10, 48), { py: 0.558, rx: Math.PI / 2 }, 0xddb038)

  // 下方暗鐵／灰銀機械基座與左右雙斜切齒輪托架（呼應原圖底部機械結構）
  bMetal.add(new CylinderGeometry(0.79, 0.86, 0.2, 36), { py: 0.675 }, solidAoY(0x555d66, 0.58, 0.76, 0.72, 1.0))
  // 底部正中標誌性古銅梯形銘牌背座與金邊框（左右對稱等腰梯形深嵌暗鐵基座，正面嚴格止於 z = 0.874，矩形金框涵蓋 z = 0.852..0.896）
  const plaqueBaseShape = new Shape()
  plaqueBaseShape.moveTo(-0.196, -0.092)
  plaqueBaseShape.lineTo(0.196, -0.092)
  plaqueBaseShape.lineTo(0.168, 0.092)
  plaqueBaseShape.lineTo(-0.168, 0.092)
  plaqueBaseShape.closePath()
  bMetal.add(
    new ExtrudeGeometry(plaqueBaseShape, { depth: 0.132, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }),
    { px: 0, py: 0.68, pz: 0.734 },
    0xe8b93a,
  )
  bMetal.add(new RoundedBoxGeometry(0.336, 0.172, 0.044, 2, 0.007), { px: 0, py: 0.682, pz: 0.874 }, 0xf0c64c)
  for (const side of [-1, 1]) {
    bMetal.add(new SphereGeometry(0.0075, 8, 6), { px: side * 0.159, py: 0.682, pz: 0.897, sz: 0.6 }, 0xb58420)
    // 左右下方斜切灰鐵齒輪外護板與圓形螺絲浮雕
    bMetal.add(
      new RoundedBoxGeometry(0.32, 0.42, 0.26, 2, 0.025),
      { px: side * 0.69, py: 0.79, pz: 0.26, rz: -side * 0.24 },
      solidAoY(0x6e7780, 0.58, 0.98, 0.74, 1.0),
    )
    bMetal.add(
      new RoundedBoxGeometry(0.32, 0.42, 0.24, 2, 0.025),
      { px: side * 0.69, py: 0.79, pz: -0.22, rz: -side * 0.24 },
      solidAoY(0x666f78, 0.58, 0.98, 0.72, 0.98),
    )
    // 齒輪固定粗軸
    bMetal.add(new CylinderGeometry(0.068, 0.068, 0.54, 14), { px: side * 0.79, py: 0.9, pz: 0.06, rx: Math.PI / 2 }, 0x8e969e)
    // 前護板一字圓螺絲頭
    bMetal.add(new CylinderGeometry(0.052, 0.058, 0.04, 16), { px: side * 0.64, py: 0.73, pz: 0.39, rx: Math.PI / 2 }, 0x9aa2aa)
    bMetal.add(new BoxGeometry(0.082, 0.014, 0.018), { px: side * 0.64, py: 0.73, pz: 0.408, rz: side * 0.45 }, 0x454c54)
  }

  // 主 48 邊圓潤奶油白大圓盤鐘身（軸向 Z，正面 z = +0.56 m，背面柔和弧形隆起）
  const drumPts: Vector2[] = [
    new Vector2(0.002, -0.62),
    new Vector2(0.28, -0.605),
    new Vector2(0.56, -0.565),
    new Vector2(0.76, -0.505),
    new Vector2(0.865, -0.445),
    new Vector2(0.915, -0.35),
    new Vector2(0.935, -0.14),
    new Vector2(0.935, 0.2),
    new Vector2(0.915, 0.39),
    new Vector2(0.865, 0.48),
    new Vector2(0.79, 0.52),
    new Vector2(0.002, 0.52),
  ]
  bPlaster.add(
    new LatheGeometry(drumPts, 48),
    { px: 0, py: DRUM_Y, pz: DRUM_Z, rx: Math.PI / 2 },
    (wx, wy, wz, _nx, ny, _nz, out) => {
      _colC.setHex(0xf5e9d0)
      const botAo = lerp(0.8, 1.0, smoothstep(0.62, 1.15, wy))
      const underAo = lerp(0.9, 1.0, smoothstep(-0.85, 0.25, ny))
      const rimAo = lerp(0.92, 1.0, smoothstep(0.78, 0.94, Math.hypot(wx, wy - DRUM_Y)))
      const backTone = lerp(0.94, 1.0, smoothstep(-0.55, 0.15, wz))
      const k = botAo * underAo * rimAo * backTone
      out.setRGB(_colC.r * k, _colC.g * k, _colC.b * k)
    },
  )

  // 上半部 48 邊微鼓奶油白圓柱塔頸（y = 2.00..3.12 m，穩固銜接大圓盤與菇帽）
  const neckPts: Vector2[] = []
  for (let i = 0; i <= 10; i++) {
    const py = lerp(2.0, 3.12, i / 10)
    neckPts.push(new Vector2(neckRadiusAt(py), py))
  }
  bPlaster.add(
    new LatheGeometry(neckPts, 48),
    undefined,
    (_wx, wy, _wz, _nx, _ny, _nz, out) => {
      _colC.setHex(0xf6ebd4)
      const lowAo = lerp(0.86, 1.0, smoothstep(2.22, 2.5, wy))
      const topAo = lerp(0.78, 1.0, smoothstep(3.04, 2.74, wy))
      const k = lowAo * topAo
      out.setRGB(_colC.r * k, _colC.g * k, _colC.b * k)
    },
  )

  // 精雕深木頂環（緊貼菇帽菌褶下方 y = 2.97..3.10 m）與黃銅細飾環
  const topRingPts: Vector2[] = [
    new Vector2(0.45, 2.97),
    new Vector2(0.545, 2.975),
    new Vector2(0.57, 3.005),
    new Vector2(0.555, 3.04),
    new Vector2(0.578, 3.072),
    new Vector2(0.54, 3.10),
    new Vector2(0.44, 3.10),
  ]
  bTimber.add(new LatheGeometry(topRingPts, 48), undefined, solidAoY(0x5c3624, 2.97, 3.09, 0.94, 0.72))
  bMetal.add(new TorusGeometry(0.548, 0.015, 10, 48), { py: 2.975, rx: Math.PI / 2 }, 0xe2b43a)

  // 背面（-Z）復古黃銅機械檢修框、深木背板與 3 支齒輪固定軸
  bTimber.add(new CylinderGeometry(0.44, 0.44, 0.05, 32), { py: DRUM_Y, pz: -0.545, rx: Math.PI / 2 }, 0x4f2e1e)
  bMetal.add(new TorusGeometry(0.455, 0.032, 12, 36), { py: DRUM_Y, pz: -0.562 }, 0xcfa02e)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU
    bMetal.add(new SphereGeometry(0.018, 8, 6), { px: Math.cos(a) * 0.455, py: DRUM_Y + Math.sin(a) * 0.455, pz: -0.59, sz: 0.6 }, 0xf3cc52)
  }
  const backAxles: readonly (readonly [number, number])[] = [
    [-0.17, 1.62],
    [0.15, 1.4],
    [-0.18, 1.27],
  ]
  for (const [ax, ay] of backAxles) {
    bMetal.add(new CylinderGeometry(0.032, 0.036, 0.13, 12), { px: ax, py: ay, pz: -0.605, rx: Math.PI / 2 }, 0x9c7224)
  }

  // 雙層圓潤倒角復古朱漆紅大錶盤外框（0xa82e26，r = 0.552..0.76 m，48 邊；逆時針剖面確保法線朝外）
  const bezelPts: Vector2[] = [
    new Vector2(0.552, 0.55),
    new Vector2(0.76, 0.55),
    new Vector2(0.756, 0.6),
    new Vector2(0.728, 0.632),
    new Vector2(0.675, 0.642),
    new Vector2(0.624, 0.632),
    new Vector2(0.608, 0.616), // 雙層分界凹槽
    new Vector2(0.592, 0.628),
    new Vector2(0.568, 0.622),
    new Vector2(0.552, 0.598),
    new Vector2(0.552, 0.55),
  ]
  bEnamel.add(
    new LatheGeometry(bezelPts, 48),
    { px: 0, py: DRUM_Y, pz: 0, rx: Math.PI / 2 },
    (wx, wy, _wz, _nx, _ny, _nz, out) => {
      const r = Math.hypot(wx, wy - DRUM_Y)
      const groove = Math.exp(-(((r - 0.608) / 0.012) ** 2))
      _colA.setHex(0xa82e26)
      _colB.setHex(0x6e1915)
      out.lerpColors(_colA, _colB, groove * 0.72)
    },
  )
  // 內外黃銅細框線
  bMetal.add(new TorusGeometry(0.558, 0.012, 12, 48), { py: DRUM_Y, pz: 0.588 }, 0xedc03e)
  bMetal.add(new TorusGeometry(0.758, 0.009, 10, 48), { py: DRUM_Y, pz: 0.568 }, 0xdba82e)
  // 紅框 12 / 3 / 6 / 9 點 4 顆大黃銅圓鉚釘（呼應原圖）
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU
    bMetal.add(
      new SphereGeometry(0.042, 14, 10),
      { px: Math.sin(a) * 0.684, py: DRUM_Y + Math.cos(a) * 0.684, pz: 0.64, sz: 0.55 },
      0xf3cb4e,
    )
  }
  // 鐘面 12 顆立體黃銅圓釘置於相鄰小時之間（避開外圈分鐘數字，距鐘面 10 mm 防 Z-fighting）
  const studMajorProto = new SphereGeometry(0.015, 8, 6)
  const studMinorProto = new SphereGeometry(0.012, 8, 6)
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TAU
    const isMajor = i % 3 === 0
    bMetal.add(
      isMajor ? studMajorProto : studMinorProto,
      { px: Math.sin(a) * 0.49, py: DRUM_Y + Math.cos(a) * 0.49, pz: DIAL_Z + 0.01, sz: 0.55 },
      isMajor ? 0xf6d156 : 0xdba830,
      true,
    )
  }
  studMajorProto.dispose()
  studMinorProto.dispose()

  // 中央指針軸心與分層金帽（位於分針 z = 0.630 前方）
  bMetal.add(new CylinderGeometry(0.026, 0.026, 0.082, 14), { py: DRUM_Y, pz: 0.61, rx: Math.PI / 2 }, 0xcfa02c)
  bEnamel.add(new CylinderGeometry(0.068, 0.078, 0.018, 24), { py: DRUM_Y, pz: 0.65, rx: Math.PI / 2 }, 0xfaf3e3)
  bMetal.add(new TorusGeometry(0.074, 0.01, 10, 24), { py: DRUM_Y, pz: 0.648 }, 0xe8b93a)
  bMetal.add(new SphereGeometry(0.056, 20, 14), { py: DRUM_Y, pz: 0.658, sz: 0.62 }, 0xf5ce48)

  // 左右兩顆超大飽滿古董蜜金銅鐘耳／鈴鐺（32 邊 LatheGeometry，溫潤蜜金銅 0xd8aa42）
  const bellProto = createBellDomeGeo()
  for (const side of [-1, 1]) {
    const tilt = -side * 0.92
    const bm = new Matrix4().compose(
      new Vector3(side * 1.0, 1.94, 0.05),
      new Quaternion().setFromEuler(new Euler(0, 0, tilt)),
      new Vector3(1, 1, 1),
    )
    const sub = (px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0): Matrix4 =>
      new Matrix4().copy(bm).multiply(
        new Matrix4().compose(new Vector3(px, py, pz), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(1, 1, 1)),
      )

    bEnamel.add(
      bellProto,
      { matrix: bm },
      (wx, wy, _wz, _nx, _ny, _nz, out) => {
        // 鈴鐺內凹底面壓暖古銅 AO，外壁呈溫潤古董蜜金銅 0xd8aa42
        const dx = wx - side * 1.0
        const dy = wy - 1.94
        const alongAxis = dx * (side * Math.sin(0.92)) + dy * Math.cos(0.92)
        _colA.setHex(0x9c7220)
        _colB.setHex(0xd8aa42)
        out.lerpColors(_colA, _colB, smoothstep(-0.02, 0.18, alongAxis))
      },
      true,
    )
    // 粗黃銅支架桿、鐘身法蘭座與鈴頂金鈕
    bMetal.add(new CylinderGeometry(0.064, 0.074, 0.56, 16), { matrix: sub(0, -0.02, 0) }, 0xc89828)
    bMetal.add(new CylinderGeometry(0.105, 0.14, 0.075, 20), { matrix: sub(0, -0.17, 0) }, 0x8d6822)
    bMetal.add(new TorusGeometry(0.088, 0.016, 10, 20), { matrix: sub(0, -0.12, 0, Math.PI / 2) }, 0xefc03c)
    bMetal.add(new CylinderGeometry(0.076, 0.088, 0.032, 16), { matrix: sub(0, 0.34, 0) }, 0xdba82e)
    bMetal.add(new SphereGeometry(0.06, 16, 12), { matrix: sub(0, 0.38, 0, 0, 0, 0) }, 0xf6d254)

    // 內側彎曲黃銅打鈴小鎚（自塔肩伸出，停於鈴鐺內緣旁約 3 cm）
    const hammerCurve = new CatmullRomCurve3([
      new Vector3(side * 0.5, 2.24, 0.14),
      new Vector3(side * 0.59, 2.4, 0.15),
      new Vector3(side * 0.72, 2.45, 0.11),
    ])
    bMetal.add(new TubeGeometry(hammerCurve, 14, 0.021, 10, false), undefined, 0xd4a22c)
    bMetal.add(new SphereGeometry(0.036, 10, 8), { px: side * 0.5, py: 2.24, pz: 0.14 }, 0x9c7222)
    bMetal.add(
      new CylinderGeometry(0.048, 0.048, 0.12, 14),
      { px: side * 0.75, py: 2.44, pz: 0.1, rx: 0.15, rz: -side * 0.55 },
      0xf3cb4c,
    )
    bMetal.add(new SphereGeometry(0.049, 12, 8), { px: side * 0.78, py: 2.39, pz: 0.095 }, 0xf8da68)
    bMetal.add(new SphereGeometry(0.049, 12, 8), { px: side * 0.72, py: 2.49, pz: 0.105 }, 0xf8da68)
  }
  bellProto.dispose()

  // =========================================================================
  // 3. 橘菇報時拱門陽台（y ≈ 2.28..2.92 m）
  // =========================================================================
  // 陽台倒角深木底板（底 2.309，頂 2.371，後緣深埋入塔頸防漏縫）
  bTimber.add(new RoundedBoxGeometry(0.61, 0.062, 0.42, 2, 0.012), { py: BALCONY_FLOOR_Y, pz: 0.57 }, 0x583422)
  // 底板下方小牛腿斜托 ×2（避開 12 點紅框鉚釘與紅框外緣）
  for (const side of [-1, 1]) {
    bTimber.add(
      new RoundedBoxGeometry(0.062, 0.052, 0.22, 2, 0.01),
      { px: side * 0.19, py: 2.28, pz: 0.585, rx: -0.34 },
      0x4e2d1e,
    )
  }
  // 門檻略低於圓木台，門扇下緣留 2 mm 淨空。
  bTimber.add(new BoxGeometry(0.32, 0.037, 0.056), { py: BALCONY_TOP_Y + 0.0185, pz: 0.538 }, 0x64361e)
  bTimber.add(new CylinderGeometry(0.084, 0.088, 0.038, 32), { py: STAGE_Y - 0.019, pz: STAGE_Z }, 0xb6753c)
  // 前護欄內側 z = 0.736，頂桿降至 2.425 且台前中央留空，正面與側視仰望皆不遮菇菇雙眼。
  for (const side of [-1, 1]) {
    bTimber.add(new RoundedBoxGeometry(0.18, 0.024, 0.038, 2, 0.006), { px: side * 0.21, py: 2.425, pz: 0.755 }, 0xb57840)
    for (const bx of [0.134, 0.206]) {
      bTimber.add(new RoundedBoxGeometry(0.024, 0.05, 0.024, 1, 0.005), { px: side * bx, py: 2.396, pz: 0.755 }, 0x6f432b)
    }
    bTimber.add(new RoundedBoxGeometry(0.038, 0.024, 0.3, 2, 0.006), { px: side * 0.278, py: 2.425, pz: 0.625 }, 0xb57840)
    bTimber.add(new RoundedBoxGeometry(0.046, 0.068, 0.046, 2, 0.008), { px: side * 0.278, py: 2.404, pz: 0.755 }, 0x543120)
    // 角柱頂金珠
    bMetal.add(new SphereGeometry(0.028, 12, 10), { px: side * 0.278, py: 2.458, pz: 0.755 }, 0xf4cc4c)
    // 兩側小欄柱 ×2
    bTimber.add(new RoundedBoxGeometry(0.024, 0.05, 0.024, 1, 0.005), { px: side * 0.278, py: 2.396, pz: 0.67 }, 0x6f432b)
    bTimber.add(new RoundedBoxGeometry(0.024, 0.05, 0.024, 1, 0.005), { px: side * 0.278, py: 2.396, pz: 0.585 }, 0x6f432b)
  }

  // 雙層倒角深木拱門框＋後伸拱筒＋細黃銅拱內線＋拱頂金珠（內框退至 pz=0.518 避開鉸鏈）
  for (const side of [-1, 1]) {
    bTimber.add(new RoundedBoxGeometry(0.072, 0.3, 0.18, 2, 0.012), { px: side * 0.212, py: 2.52, pz: 0.488 }, 0x563220)
    bTimber.add(new RoundedBoxGeometry(0.036, 0.295, 0.048, 1, 0.006), { px: side * 0.172, py: 2.52, pz: 0.518 }, 0x70432b)
  }
  // 拱門筒身（由塔頸內部 z = 0.38 伸至正面 0.545，側面繞看零漏縫）
  const archRingShape = new Shape()
  archRingShape.absarc(0, ARCH_CENTER_Y, 0.244, 0, Math.PI, false)
  archRingShape.lineTo(-0.164, ARCH_CENTER_Y)
  archRingShape.absarc(0, ARCH_CENTER_Y, 0.164, Math.PI, 0, true)
  archRingShape.closePath()
  bTimber.add(new ExtrudeGeometry(archRingShape, { depth: 0.165, bevelEnabled: false, curveSegments: 24 }), { pz: 0.38 }, 0x52301f)
  // 雙層立體圓弧拱框線條
  bTimber.add(new TorusGeometry(0.212, 0.042, 12, 28, Math.PI), { py: ARCH_CENTER_Y, pz: 0.542 }, 0x5a3522)
  bTimber.add(new TorusGeometry(0.178, 0.022, 10, 24, Math.PI), { py: ARCH_CENTER_Y, pz: 0.558 }, 0x74462c)
  // 細黃銅拱內線＋拱頂楔石金珠
  bMetal.add(new TorusGeometry(0.16, 0.01, 8, 28, Math.PI), { py: ARCH_CENTER_Y, pz: 0.56 }, 0xf1c744)
  bMetal.add(new SphereGeometry(0.026, 12, 10), { py: ARCH_CENTER_Y + 0.252, pz: 0.562 }, 0xf4cc4c)

  // 塔頸右側捲曲翠綠藤蔓與 2 朵小粉花（呼應原圖經典細節）
  const vinePts: Vector3[] = []
  for (let i = 0; i <= 8; i++) {
    const u = i / 8
    const vy = lerp(2.26, 2.78, u)
    const phi = ((42 + u * 62 + Math.sin(u * Math.PI * 2.5) * 6) * Math.PI) / 180
    const vr = neckRadiusAt(vy) + 0.018
    vinePts.push(new Vector3(Math.sin(phi) * vr, vy, Math.cos(phi) * vr))
  }
  const vineCurve = new CatmullRomCurve3(vinePts)
  bFoliage.add(new TubeGeometry(vineCurve, 22, 0.016, 8, false), undefined, 0x356d3d)
  const heartLeafProto = createCurvedHeartLeafGeo()
  for (let i = 0; i < 8; i++) {
    const u = (i + 0.5) / 8.5
    vineCurve.getPoint(u, _vA)
    const side = i % 2 === 0 ? 1 : -1
    _vB.set(_vA.x, 0, _vA.z).normalize()
    // 葉柄貼附藤蔓，微彎心形葉朝外上方／外下方自然舒展
    _vC.copy(_vB).multiplyScalar(0.82).add(new Vector3(0, side * 0.58, 0)).normalize()
    const ql = new Quaternion().setFromUnitVectors(_upY, _vC)
    const twistQ = new Quaternion().setFromAxisAngle(_upY, side * 0.45 + (i % 3) * 0.18)
    ql.multiply(twistQ)
    const leafScale = 0.068 + (i % 3) * 0.010
    const lm = new Matrix4().compose(
      _vA.clone().addScaledVector(_vB, 0.014).add(new Vector3(0, side * 0.010, 0)),
      ql,
      new Vector3(leafScale * 0.88, leafScale * 1.12, leafScale * 0.92),
    )
    bFoliage.add(heartLeafProto, { matrix: lm }, i % 2 === 0 ? 0x5da04a : 0x458344, true)
  }
  heartLeafProto.dispose()
  for (const fu of [0.28, 0.72]) {
    vineCurve.getPoint(fu, _vA)
    _vB.set(_vA.x, 0.25, _vA.z).normalize()
    const qf = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), _vB)
    const fm = new Matrix4().compose(_vA.clone().addScaledVector(_vB, 0.026), qf, new Vector3(0.036, 0.036, 0.016))
    bFoliage.add(new SphereGeometry(1, 8, 6), { matrix: fm }, 0xffa4be)
    const cm = new Matrix4().compose(_vA.clone().addScaledVector(_vB, 0.038), qf, new Vector3(0.016, 0.016, 0.012))
    bFoliage.add(new SphereGeometry(1, 6, 5), { matrix: cm }, 0xffe066)
  }

  // =========================================================================
  // 4. 超飽滿胖橘菇鐘頂（48 邊波浪傘帽＋12 顆貼面奶油白圓斑＋厚實菌褶）＋發條底座
  // =========================================================================
  bCap.add(createMushroomCapGeo(48, 28))

  // 12 顆柔和微凸奶油白圓斑（分三圈錯落排布，正面視野豐富且互不重疊）
  const spotSpecs: readonly (readonly [number, number, number, number])[] = [
    // [u, thetaDeg, radiusM, bumpM]
    // 下中圈 5 顆大圓斑
    [0.52, -38, 0.205, 0.025],
    [0.54, 34, 0.195, 0.024],
    [0.5, 108, 0.21, 0.025],
    [0.53, 178, 0.2, 0.024],
    [0.51, -112, 0.205, 0.025],
    // 上中圈 4 顆中圓斑
    [0.72, -2, 0.165, 0.022],
    [0.71, 78, 0.16, 0.022],
    [0.73, 146, 0.17, 0.023],
    [0.7, -148, 0.165, 0.022],
    // 帽冠圈 3 顆小圓斑（與頂端發條底座保留清晰淨空）
    [0.81, -72, 0.108, 0.018],
    [0.8, 36, 0.104, 0.018],
    [0.81, -178, 0.106, 0.018],
  ]
  for (const [su, deg, sr, sb] of spotSpecs) {
    bCap.add(createConformalSpotGeo(su, (deg * Math.PI) / 180, sr, sb))
  }

  // 帽頂發條靜態黃銅套筒底座（讓上方旋轉發條穩固插接）
  const grommetPts: Vector2[] = [
    new Vector2(0.06, 3.88),
    new Vector2(0.165, 3.88),
    new Vector2(0.155, 3.935),
    new Vector2(0.125, 3.965),
    new Vector2(0.11, 4.005),
    new Vector2(0.078, 4.015),
    new Vector2(0.06, 3.99),
  ]
  bMetal.add(new LatheGeometry(grommetPts, 28), undefined, 0xd8a62a)

  // =========================================================================
  // 掛載 10 個靜態合併 Mesh（8 個實體投影 + 2 個 noShadow 鐘面／暖光背板）
  // =========================================================================
  const addStaticMesh = (name: string, geo: BufferGeometry, mat: Material, cast: boolean, receive: boolean): Mesh => {
    trackGeo(geo)
    const mesh = new Mesh(geo, mat)
    mesh.name = name
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    if (!cast) mesh.userData.noShadow = true
    root.add(mesh)
    return mesh
  }

  addStaticMesh('static_stone_wall', bWall.build(), matStoneWall, true, true)
  addStaticMesh('static_stone_carved', bCarved.build(), matStoneCarved, true, true)
  addStaticMesh('static_plaster', bPlaster.build(), matPlaster, true, true)
  addStaticMesh('static_timber', bTimber.build(), matTimber, true, true)
  addStaticMesh('static_enamel', bEnamel.build(), matEnamel, true, true)
  addStaticMesh('static_metal', bMetal.build(), matMetal, true, true)
  addStaticMesh('static_mushroom_cap', bCap.build(), matMushroomCap, true, true)
  addStaticMesh('static_mushroom_gill', createGillUndersideGeo(), matGill, true, true)
  addStaticMesh('static_foliage', bFoliage.build(), matFoliage, true, true)

  // 底座去背手繪花卡（1 個輕量 InstancedMesh，noShadow: true, noAo: true）
  {
    const flowerGeo = trackGeo(createFlowerTuftCardGeo())
    const flowerInst = new InstancedMesh(flowerGeo, matFlowerTuft, flowerCardSpecs.length)
    flowerInst.name = 'clock_flower_cards'
    flowerInst.castShadow = false
    flowerInst.receiveShadow = true
    flowerInst.userData.noShadow = true
    flowerInst.userData.noAo = true

    const fm = new Matrix4()
    const fp = new Vector3()
    const fq = new Quaternion()
    const fe = new Euler()
    const fs = new Vector3()
    const fc = new Color()
    for (let i = 0; i < flowerCardSpecs.length; i++) {
      const f = flowerCardSpecs[i]
      fp.set(f.x, f.y, f.z)
      fe.set(0, f.yaw, 0)
      fq.setFromEuler(fe)
      fs.set(f.sx, f.sy, f.sx)
      fm.compose(fp, fq, fs)
      flowerInst.setMatrixAt(i, fm)
      fc.setHex(f.tint)
      flowerInst.setColorAt(i, fc)
    }
    flowerInst.instanceMatrix.needsUpdate = true
    if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true
    instancedMeshes.add(flowerInst)
    root.add(flowerInst)
  }

  // 雙階石圓台外緣羽化接地接觸暗影環（y = 0.012，有機微擾半徑破除完美同心圓感）
  {
    const segU = 48
    const segR = 4
    const stride = segU + 1
    const sPos: number[] = []
    const sNor: number[] = []
    const sUv: number[] = []
    const sCol: number[] = []
    const sIdx: number[] = []

    for (let ir = 0; ir <= segR; ir++) {
      const rt = ir / segR
      const shade = lerp(0.06, 0.22, rt)
      for (let iu = 0; iu <= segU; iu++) {
        const a = (iu / segU) * TAU
        // 正前方石階方向略為向外柔和延伸，其餘角度帶微幅有機波浪
        const frontBoost = Math.pow(Math.max(0, Math.cos(a)), 6) * 0.28
        const organic = 0.045 * Math.sin(a * 5 + 0.7) + 0.025 * Math.cos(a * 9 - 0.4)
        const inR = 1.56 + frontBoost * 0.85
        const outR = 2.12 + frontBoost + organic
        const r = lerp(inR, outR, rt)
        sPos.push(Math.sin(a) * r, 0.012, Math.cos(a) * r)
        sNor.push(0, 1, 0)
        sUv.push(rt, iu / segU)
        sCol.push(shade * 0.90, shade * 0.96, shade * 0.98)
      }
    }
    for (let ir = 0; ir < segR; ir++) {
      const rowA = ir * stride
      const rowB = rowA + stride
      for (let iu = 0; iu < segU; iu++) {
        const a = rowA + iu
        const b = rowB + iu
        const c = rowB + iu + 1
        const d = rowA + iu + 1
        sIdx.push(a, b, d, b, c, d)
      }
    }

    const contactGeo = trackGeo(new BufferGeometry())
    contactGeo.setAttribute('position', new Float32BufferAttribute(sPos, 3))
    contactGeo.setAttribute('normal', new Float32BufferAttribute(sNor, 3))
    contactGeo.setAttribute('uv', new Float32BufferAttribute(sUv, 2))
    contactGeo.setAttribute('color', new Float32BufferAttribute(sCol, 3))
    contactGeo.setIndex(sIdx)
    contactGeo.computeBoundingSphere()

    const contactMesh = new Mesh(contactGeo, matContactShadow)
    contactMesh.name = 'clock_contact_shadow'
    contactMesh.castShadow = false
    contactMesh.receiveShadow = false
    contactMesh.userData.noShadow = true
    contactMesh.userData.noAo = true
    contactMesh.renderOrder = 1
    root.add(contactMesh)
  }

  // 1024×1024 高解析復古鐘面（noShadow）
  const dialGeo = new CircleGeometry(0.562, 48)
  dialGeo.translate(0, DRUM_Y, DIAL_Z)
  addStaticMesh('static_dial', dialGeo, matDial, false, true)

  // 底座正面「HENESYS」古銅浮雕銘牌面（2:1 正立 [0,1] UV，法線朝 +Z，浮出古銅背框正面 2.5 mm 防 Z-fighting）
  const plaqueGeo = new PlaneGeometry(0.3, 0.15)
  plaqueGeo.translate(0, 0.682, 0.8985)
  addStaticMesh('static_henesys_plaque', plaqueGeo, matPlaque, false, true)

  // 暖金背光拱門洞口背板（toneMapped: false, noShadow）
  const doorBackShape = new Shape()
  doorBackShape.moveTo(-ARCH_R, BALCONY_TOP_Y - 0.002)
  doorBackShape.lineTo(ARCH_R, BALCONY_TOP_Y - 0.002)
  doorBackShape.lineTo(ARCH_R, ARCH_CENTER_Y)
  doorBackShape.absarc(0, ARCH_CENTER_Y, ARCH_R, 0, Math.PI, false)
  doorBackShape.closePath()
  const doorBackGeo = new ExtrudeGeometry(doorBackShape, { depth: 0.08, bevelEnabled: false, curveSegments: 20 })
  // 將 ExtrudeGeometry 預設世界空間 UV 正規化至 [0, 1]²，使 lantern-warm-glass.webp 光暈居中滿版涵蓋拱門洞口
  const dbPos = doorBackGeo.getAttribute('position')
  const dbUv = doorBackGeo.getAttribute('uv')
  if (dbPos && dbUv) {
    const yMin = BALCONY_TOP_Y - 0.002
    const ySpan = ARCH_CENTER_Y + ARCH_R - yMin
    for (let i = 0; i < dbPos.count; i++) {
      const u = clamp((dbPos.getX(i) + ARCH_R) / (ARCH_R * 2), 0, 1)
      const v = clamp((dbPos.getY(i) - yMin) / ySpan, 0, 1)
      dbUv.setXY(i, u, v)
    }
    dbUv.needsUpdate = true
  }
  doorBackGeo.translate(0, 0, 0.443) // 正面 z = 0.523，露出實心塔頸，位於收合門扇後方。
  addStaticMesh('static_door_back', doorBackGeo, matDoorBack, false, false)

  // =========================================================================
  // 掛載 6 個動態件（一律 castShadow = false, userData.noShadow = true, triplanar = false）
  // 總計：11 靜態 + 6 動態 = 17 DC（<= 18 DC）
  // =========================================================================
  const markDynamic = <T extends Mesh>(mesh: T, name: string): T => {
    mesh.name = name
    mesh.castShadow = false
    mesh.receiveShadow = true
    mesh.userData.noShadow = true
    mesh.userData.dynamic = true
    root.add(mesh)
    return mesh
  }

  // (12) 頂部金色 ∞ 大發條鑰匙（高約 0.84 m，緩慢繞 Y 軸旋轉）
  const keyMesh = markDynamic(new Mesh(trackGeo(createWindupKeyGeo()), matDynKey), 'dyn_windup_key')
  keyMesh.position.set(0, KEY_PIVOT_Y, 0)

  // (13) 兩側與背後 5 顆嚙合復古黃銅齒輪（InstancedMesh = 1 DC）
  const gearSpecs: readonly { x: number; y: number; z: number; r: number; d: number; speed: number; phase: number }[] = [
    { x: -0.79, y: 0.9, z: 0.06, r: 0.285, d: 0.145, speed: 0.42, phase: 0 },
    { x: 0.79, y: 0.9, z: 0.06, r: 0.285, d: 0.145, speed: -0.42, phase: Math.PI / 12 },
    { x: -0.17, y: 1.62, z: -0.625, r: 0.24, d: 0.055, speed: 0.55, phase: 0.1 },
    { x: 0.15, y: 1.4, z: -0.625, r: 0.2, d: 0.055, speed: -0.66, phase: Math.PI / 12 + 0.15 },
    { x: -0.18, y: 1.27, z: -0.625, r: 0.15, d: 0.055, speed: -0.88, phase: Math.PI / 12 + 0.05 },
  ]
  const gearInst = markDynamic(new InstancedMesh(trackGeo(createSpokedGearGeo()), matDynGear, gearSpecs.length), 'dyn_gears')
  instancedMeshes.add(gearInst)

  // (14) 本地時間古董烤藍鋼時分針（0x1f3d68）與暗赤銅秒針（0xb83822）（InstancedMesh = 1 DC）
  const handInst = markDynamic(new InstancedMesh(trackGeo(createArrowHandGeo()), matDynHand, 3), 'dyn_clock_hands')
  handInst.setColorAt(0, new Color(0x1f3d68))
  handInst.setColorAt(1, new Color(0x1f3d68))
  handInst.setColorAt(2, new Color(0xb83822))
  instancedMeshes.add(handInst)

  // (15) 雙開咕咕木門（InstancedMesh = 1 DC，右門繞 Z 轉 π 保持正縮放無翻面）
  const doorInst = markDynamic(new InstancedMesh(trackGeo(createCuckooDoorGeo()), matDynDoor, 2), 'dyn_cuckoo_doors')
  instancedMeshes.add(doorInst)

  // (16) 報時橘菇（腳底中心為縮放與跳躍原點；傘帽與手繪表情菌柄同步運動）
  const mushroomMesh = markDynamic(new Mesh(trackGeo(createOrangeMushroomGeo()), matDynMushroom), 'dyn_orange_mushroom')
  const mushroomBodyMesh = new Mesh(trackGeo(createOrangeMushroomBodyGeo()), matDynMushroomFace)
  mushroomBodyMesh.name = 'dyn_orange_mushroom_body'
  mushroomBodyMesh.castShadow = false
  mushroomBodyMesh.receiveShadow = true
  mushroomBodyMesh.userData.noShadow = true
  mushroomBodyMesh.userData.dynamic = true
  mushroomMesh.add(mushroomBodyMesh)

  // (17) 2 面隨風微擺復古綠底金邊旗布（InstancedMesh = 1 DC）
  const flagW = 0.34
  const flagH = flagW * (352 / 256)
  const flagGeo = new PlaneGeometry(flagW, flagH, 4, 6)
  flagGeo.translate(0, -flagH / 2, 0)
  // 布面停在橫桿外側。波紋只往外鼓，不會倒捲穿進旗桿。
  const fPos = flagGeo.getAttribute('position')
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i)
    const fy = fPos.getY(i)
    const v = clamp(-fy / flagH, 0, 1)
    const ripple = Math.sin((fx / flagW) * Math.PI * 2)
    fPos.setZ(i, 0.017 + v * (0.008 + 0.005 * ripple) + v * v * 0.01)
  }
  flagGeo.computeVertexNormals()
  const bannerInst = markDynamic(new InstancedMesh(trackGeo(flagGeo), matBanner, bannerSpecs.length), 'dyn_banners')
  bannerInst.userData.noAo = true
  instancedMeshes.add(bannerInst)

  // 動畫專用暫存物件（零每幀配置）
  const aMat = new Matrix4()
  const aPos = new Vector3()
  const aQuat = new Quaternion()
  const aQuatB = new Quaternion()
  const aScl = new Vector3()
  const axisX = new Vector3(1, 0, 0)
  const axisY = new Vector3(0, 1, 0)
  const axisZ = new Vector3(0, 0, 1)
  const qFlipZ = new Quaternion().setFromAxisAngle(axisZ, Math.PI)

  const now = new Date()
  const syncHands = (): number => {
    now.setTime(Date.now())
    const sec = now.getSeconds() + now.getMilliseconds() / 1000
    const min = now.getMinutes() + sec / 60
    const hr = (now.getHours() % 12) + min / 60

    // 面向 +Z 時，順時針為 -Z 旋轉
    const hrAngle = -TAU * hr / 12
    const minAngle = -TAU * min / 60
    const secAngle = -TAU * sec / 60

    aPos.set(0, DRUM_Y, 0.606)
    aQuat.setFromAxisAngle(axisZ, hrAngle)
    aScl.set(1.22, 0.72, 1.05)
    aMat.compose(aPos, aQuat, aScl)
    handInst.setMatrixAt(0, aMat)

    aPos.set(0, DRUM_Y, 0.63)
    aQuat.setFromAxisAngle(axisZ, minAngle)
    aScl.set(0.88, 1.02, 0.9)
    aMat.compose(aPos, aQuat, aScl)
    handInst.setMatrixAt(1, aMat)

    aPos.set(0, DRUM_Y, 0.642)
    aQuat.setFromAxisAngle(axisZ, secAngle)
    aScl.set(0.16, 1.13, 0.18)
    aMat.compose(aPos, aQuat, aScl)
    handInst.setMatrixAt(2, aMat)

    handInst.instanceMatrix.needsUpdate = true
    return sec
  }

  const syncGears = (t: number): void => {
    for (let i = 0; i < gearSpecs.length; i++) {
      const g = gearSpecs[i]
      aPos.set(g.x, g.y, g.z)
      aQuat.setFromAxisAngle(axisZ, t * g.speed + g.phase)
      aScl.set(g.r, g.r, g.d)
      aMat.compose(aPos, aQuat, aScl)
      gearInst.setMatrixAt(i, aMat)
    }
    gearInst.instanceMatrix.needsUpdate = true
  }

  const syncDoors = (doorOpen: number): void => {
    aScl.set(1, 1, 1)
    // 左門：樞紐 (-DOOR_HINGE_X)，-doorOpen 向 +Z 敞開
    aPos.set(-DOOR_HINGE_X, DOOR_CENTER_Y, DOOR_HINGE_Z)
    aQuat.setFromAxisAngle(axisY, -doorOpen)
    aMat.compose(aPos, aQuat, aScl)
    doorInst.setMatrixAt(0, aMat)

    // 右門：先繞 Z 轉 π 使門扇指向內側 (-X)，再繞 Y 轉 +doorOpen 向 +Z 敞開
    aPos.set(DOOR_HINGE_X, DOOR_CENTER_Y, DOOR_HINGE_Z)
    aQuat.setFromAxisAngle(axisY, doorOpen).multiply(qFlipZ)
    aMat.compose(aPos, aQuat, aScl)
    doorInst.setMatrixAt(1, aMat)

    doorInst.instanceMatrix.needsUpdate = true
  }

  const syncBanners = (t: number): void => {
    aScl.set(1, 1, 1)
    for (let i = 0; i < bannerSpecs.length; i++) {
      const bs = bannerSpecs[i]
      const sinY = Math.sin(bs.yaw)
      const cosY = Math.cos(bs.yaw)
      aPos.set(bs.x + sinY * crossBarLocalZ, poleBaseY + crossBarLocalY, bs.z + cosY * crossBarLocalZ)
      // 只向桿外擺。正角會把布甩回旗桿裡。
      const gust = 0.5 + 0.5 * Math.sin(t * 1.85 + bs.phase)
      const sway = -0.008 - gust * 0.065 - 0.012 * (0.5 + 0.5 * Math.sin(t * 3.7 + bs.phase * 1.3))
      aQuat.setFromAxisAngle(axisY, bs.yaw)
      aQuatB.setFromAxisAngle(axisX, sway)
      aQuat.multiply(aQuatB)
      aMat.compose(aPos, aQuat, aScl)
      bannerInst.setMatrixAt(i, aMat)
    }
    bannerInst.instanceMatrix.needsUpdate = true
  }

  // 只依本地秒數決定演出進度，載入或恢復動畫時直接對齊當下。
  const syncChime = (sec: number, light: number): void => {
    const open = smoothstep(0, 0.42, sec) * (1 - smoothstep(3.7, 4.2, sec))
    syncDoors(1.62 * open)
    matDoorBack.emissiveIntensity = light * (1 + 0.65 * open)

    const pop = smoothstep(0.32, 0.78, sec) * (1 - smoothstep(3.25, 3.75, sec))
    mushroomMesh.visible = pop > 0
    if (!mushroomMesh.visible) return

    // 進退各畫一段弧線。中央三跳的腳底軌跡為拋物線，落地時壓扁、躍起時拉長。
    const jumps = 3 * clamp((sec - 0.78) / (3.25 - 0.78), 0, 1)
    const phase = jumps % 1
    const jump = 4 * phase * (1 - phase)
    const lean = Math.sin(Math.PI * jumps)
    const sy = 1 - 0.09 * Math.cos(TAU * phase)
    const sxz = 1 / Math.sqrt(sy)
    mushroomMesh.scale.set(pop * sxz, pop * sy, pop * sxz)
    mushroomMesh.position.set(0, STAGE_Y + 0.055 * jump + 0.18 * pop * (1 - pop) + 0.2 * (1 - pop), lerp(0.536, STAGE_Z, pop))
    mushroomMesh.rotation.set(0, 0.24 * lean, -0.105 * lean)
  }

  // 建構結尾初始化所有實例矩陣與包圍盒，並為動態指針／門板指定涵蓋完整旋轉範圍的固定包圍球防誤剔除。
  syncChime(syncHands(), 1.18)
  syncGears(0)
  syncBanners(0)
  for (const inst of instancedMeshes) {
    inst.computeBoundingBox()
    inst.computeBoundingSphere()
  }
  handInst.boundingSphere = new Sphere(new Vector3(0, DRUM_Y, 0.624), 0.51)
  doorInst.boundingSphere = new Sphere(new Vector3(0, DOOR_CENTER_Y, DOOR_HINGE_Z), 0.27)

  return {
    group: root,
    nearbyCrate,
    hitCrate(wx, wy, wz, radius = 2.8) {
      const target = nearbyCrate(wx, wy, wz, radius)
      if (!target) return null
      const crate = crates[target.id]
      const broken = --crate.hp === 0
      crate.shake = 0.28
      crate.pop = 0
      if (broken) {
        crate.group.visible = false
        crate.respawnTimer = 45
        crate.flash.visible = true
        crate.flash.intensity = 0.6
      }
      for (let i = 0; i < (broken ? 24 : 8); i++) {
        const mesh = new Mesh(chipGeo, chipMat)
        const size = (i < 8 ? 0.035 : 0.105) * (0.7 + Math.random() * 0.6)
        const angle = Math.random() * Math.PI * 2
        const speed = 0.6 + Math.random()
        const velocity = new Vector3(Math.cos(angle) * speed, 0.8 + Math.random() * 1.5, Math.sin(angle) * speed)
        mesh.position.copy(crate.group.position).addScaledVector(velocity, 0.09)
        mesh.scale.set(size, size * 0.35, size * 0.18)
        mesh.rotation.y = angle
        root.add(mesh)
        chips.push({ mesh, velocity, age: 0, size })
      }
      return { id: crate.id, hp: crate.hp, maxHp, broken }
    },
    update(t: number, paused: boolean, night = false, bloom = false, dusk = 0): void {
      if (disposed) return
      const sec = syncHands()
      const dt = lastTime === undefined ? 0 : clamp(t - lastTime, 0, 0.1)
      lastTime = t
      if (paused) return

      for (const crate of crates) {
        const { group, flash } = crate
        if (crate.shake > 0) {
          crate.shake = Math.max(0, crate.shake - dt)
          const wave = Math.sin(crate.shake * 72) * (crate.shake / 0.28) ** 2
          group.rotation.z = wave * 0.14
          group.scale.setScalar(1 - wave * 0.09)
          if (flash.visible) {
            flash.intensity = 0.6 * (crate.shake / 0.28) ** 3
            flash.visible = crate.shake > 0
          }
        }
        if (crate.respawnTimer > 0) {
          crate.respawnTimer = Math.max(0, crate.respawnTimer - dt)
          if (crate.respawnTimer === 0) {
            crate.hp = maxHp
            group.visible = true
            group.scale.setScalar(0)
            crate.pop = 0.4
          }
        } else if (crate.pop > 0) {
          crate.pop = Math.max(0, crate.pop - dt)
          const remaining = crate.pop / 0.4
          group.scale.setScalar(1 - remaining ** 2 * Math.cos((1 - remaining) * Math.PI * 2))
        }
      }
      for (let i = chips.length - 1; i >= 0; i--) {
        const chip = chips[i]
        const { mesh, velocity } = chip
        chip.age += dt
        if (chip.age >= 0.7) {
          root.remove(mesh)
          chips.splice(i, 1)
          continue
        }
        if (mesh.position.y > LOWER_COPING_TOP_Y) {
          velocity.y -= 9.8 * dt
          mesh.position.addScaledVector(velocity, dt)
          mesh.position.y = Math.max(LOWER_COPING_TOP_Y, mesh.position.y)
          mesh.rotation.x += 12 * dt
        }
        const size = chip.size * (1 - (chip.age / 0.7) ** 2)
        mesh.scale.set(size, size * 0.35, size * 0.18)
      }

      // 日夜、黃昏與 Bloom 發光強度微調
      const bloomBoost = bloom ? 1.18 : 1.0
      const duskWeight = smoothstep(0.15, 0.85, clamp(dusk, 0, 1))
      const nightWeight = night ? 1.0 : duskWeight
      matDial.emissiveIntensity = lerp(0.24, 0.56, nightWeight) * bloomBoost

      // 1. 頂部 ∞ 金色大發條緩轉
      keyMesh.rotation.y = t * 0.52

      // 2. 5 顆嚙合復古黃銅齒輪轉動
      syncGears(t)

      // 3. 每分鐘 00.00–04.20 秒開門報時
      syncChime(sec, lerp(1.18, 1.82, nightWeight) * bloomBoost)

      // 4. 2 面綠底金邊小旗幟微風輕擺
      syncBanners(t)
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      for (const cleanup of asyncCleanups) cleanup()
      asyncCleanups.length = 0
      parent.remove(root)
      for (const { flash } of crates) flash.dispose()
      for (const { mesh } of chips) root.remove(mesh)
      chips.length = 0
      for (const inst of instancedMeshes) inst.dispose()
      for (const geo of geometries) geo.dispose()
      for (const mat of ownedMaterials) mat.dispose()
      for (const tex of textures) tex.dispose()
      instancedMeshes.clear()
      geometries.clear()
      ownedMaterials.clear()
      textures.clear()
    },
  }
}
