import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  ClampToEdgeWrapping,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  ShaderMaterial,
  Shape,
  TextureLoader,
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
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import plaqueBgUrl from '../assets/cupid-park-plaque-bg.webp?url'
import lanternGlassUrl from '../assets/lantern-warm-glass.webp?url'
import flowerTuftUrl from '../assets/pbr/flower-tuft.webp?url'
import grassTuftUrl from '../assets/pbr/grass-tuft.webp?url'

export interface CupidParkOptions {
  x: number
  y: number
  z: number
  yaw: number
  sideExitAngle?: number
}

export interface CupidParkHandle {
  group: Object3D
  update: (
    t: number,
    night: boolean,
    dusk: number,
    dread: number,
    fogColor: Color,
    fogNear: number,
    fogFar: number,
    paused: boolean,
    bloom: boolean,
    sunDir?: Vector3,
  ) => void
  dispose: () => void
}

export interface CupidParkTreeAnchor {
  readonly x: number
  readonly z: number
  readonly scale: number
  readonly variant: number
}

export interface CupidParkFlowerBed {
  readonly x: number
  readonly z: number
  readonly r: number
  readonly radius: number
  readonly innerR: number
  readonly outerR: number
  readonly angleStart: number
  readonly angleEnd: number
}

type PbrKind =
  | 'stone-carved'
  | 'cottage-brick'
  | 'stone-crazy-wall'
  | 'stone-flagstone'
  | 'timber-carved'
  | 'wood-plank'
  | 'plaster-cream'
  | 'meadow-grass'
  | 'forged-iron'
  | 'aged-brass'
  | 'mushroom-cap'
  | 'ancient-moss'
  | null

type PbrLike = {
  create(opts: Record<string, unknown>): MeshStandardMaterial
}

type PbrOpts = {
  kind: PbrKind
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
  emissiveIntensity?: number
  subsurface?: number
  toneMapped?: boolean
}

const { PI, sin, cos, abs, max, min, hypot, atan2, sqrt } = Math
const TAU = PI * 2

const FOUNTAIN_X = 0
const FOUNTAIN_Z = -0.2
const GATE_Z = 4.4
const DEFAULT_SIDE_EXIT_ANGLE = 3.0497

/** 5 棵公園外圈真實大樹的局部座標，避開正門拱門、側出口、噴泉與環形步道。 */
export const CUPID_PARK_TREE_ANCHORS: readonly CupidParkTreeAnchor[] = [
  { x: 3.92, z: 2.86, scale: 0.96, variant: 0 },
  { x: 4.52, z: -1.78, scale: 1.08, variant: 1 },
  { x: 2.05, z: -4.35, scale: 1.02, variant: 2 }, // 舊 (1.38,-4.64) 距側出口鋪面中心線僅 0.95 < 半寬 1.1，樹幹整棵站在石板上
  { x: -2.52, z: -4.16, scale: 1.1, variant: 0 },
  { x: -4.08, z: 2.62, scale: 0.94, variant: 2 },
] as const

/** 拱門內側左右 2 處弧形矮磚花圃的局部中心與半徑，供外部系統填入向日葵與花草。 */
export const CUPID_PARK_FLOWER_BEDS: readonly CupidParkFlowerBed[] = [
  {
    x: 2.45,
    z: 3.22,
    r: 0.72,
    radius: 0.72,
    innerR: 0.56,
    outerR: 0.78,
    angleStart: 0.42,
    angleEnd: 0.88,
  },
  {
    x: -2.45,
    z: 3.22,
    r: 0.72,
    radius: 0.72,
    innerR: 0.56,
    outerR: 0.78,
    angleStart: -0.88,
    angleEnd: -0.42,
  },
] as const

const STD_MAT_KEYS = new Set<string>([
  'color',
  'roughness',
  'metalness',
  'envMapIntensity',
  'flatShading',
  'vertexColors',
  'side',
  'transparent',
  'opacity',
  'alphaTest',
  'depthWrite',
  'map',
  'emissive',
  'emissiveIntensity',
  'toneMapped',
])

function hash1(n: number): number {
  const s = sin(n * 127.1 + 311.7) * 43758.5453123
  return s - Math.floor(s)
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = MathUtils.clamp((x - e0) / max(e1 - e0, 1e-6), 0, 1)
  return t * t * (3 - 2 * t)
}

function wrapAngleDiff(a: number, b: number): number {
  let d = (a - b) % TAU
  if (d > PI) d -= TAU
  if (d < -PI) d += TAU
  return d
}

function safeFinite(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback
}

function makeMatrix(
  px = 0,
  py = 0,
  pz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): Matrix4 {
  const q = new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'XYZ'))
  return new Matrix4().compose(new Vector3(px, py, pz), q, new Vector3(sx, sy, sz))
}

function makeLathe(profile: readonly (readonly [number, number])[], segments = 24): BufferGeometry {
  const pts = profile.map(([r, y]) => new Vector2(max(0, r), y))
  const geo = new LatheGeometry(pts, segments)
  geo.computeVertexNormals()
  return geo
}

/**
 * 以平行傳輸框架建構平滑變半徑圓管（含圓滑半球封口，杜絕扭轉與零長度法線）。
 */
function buildTaperedTube(
  points: readonly (readonly [number, number, number])[],
  tubularSegments: number,
  radialSegments: number,
  radiusAt: (t: number) => number,
  capStart = true,
  capEnd = true,
): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)))
  const centers: Vector3[] = []
  const tangents: Vector3[] = []
  const normals: Vector3[] = []
  const binormals: Vector3[] = []
  const radii: number[] = []

  const t0 = curve.getTangent(0).normalize()
  const ref = abs(t0.y) < 0.92 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)
  const n0 = new Vector3().crossVectors(ref, t0).normalize()

  const q = new Quaternion()
  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments
    const p = curve.getPoint(u)
    const tang = curve.getTangent(u).normalize()
    let norm: Vector3
    if (i === 0) {
      norm = n0.clone()
    } else {
      q.setFromUnitVectors(tangents[i - 1], tang)
      norm = normals[i - 1].clone().applyQuaternion(q)
      norm.addScaledVector(tang, -norm.dot(tang))
      if (norm.lengthSq() < 1e-8) {
        const alt = abs(tang.y) < 0.92 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)
        norm.crossVectors(alt, tang)
      }
      norm.normalize()
    }
    const binorm = new Vector3().crossVectors(tang, norm).normalize()
    centers.push(p)
    tangents.push(tang)
    normals.push(norm)
    binormals.push(binorm)
    radii.push(max(0.001, radiusAt(u)))
  }

  type RingDef = {
    center: Vector3
    tang: Vector3
    norm: Vector3
    binorm: Vector3
    r: number
    v: number
    capDir: number
  }
  const rings: RingDef[] = []

  if (capStart) {
    const r0 = radii[0]
    const steps = 3
    for (let k = steps; k >= 1; k--) {
      const phi = (k / steps) * (PI * 0.5)
      const axial = -sin(phi) * r0
      const rad = cos(phi) * r0
      rings.push({
        center: centers[0].clone().addScaledVector(tangents[0], axial),
        tang: tangents[0],
        norm: normals[0],
        binorm: binormals[0],
        r: max(0.0001, rad),
        v: 0,
        capDir: -sin(phi),
      })
    }
  }

  for (let i = 0; i <= tubularSegments; i++) {
    rings.push({
      center: centers[i],
      tang: tangents[i],
      norm: normals[i],
      binorm: binormals[i],
      r: radii[i],
      v: i / tubularSegments,
      capDir: 0,
    })
  }

  if (capEnd) {
    const last = tubularSegments
    const rL = radii[last]
    const steps = 3
    for (let k = 1; k <= steps; k++) {
      const phi = (k / steps) * (PI * 0.5)
      const axial = sin(phi) * rL
      const rad = cos(phi) * rL
      rings.push({
        center: centers[last].clone().addScaledVector(tangents[last], axial),
        tang: tangents[last],
        norm: normals[last],
        binorm: binormals[last],
        r: max(0.0001, rad),
        v: 1,
        capDir: sin(phi),
      })
    }
  }

  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const stride = radialSegments + 1
  const radialVec = new Vector3()
  const vertPos = new Vector3()
  const vertNor = new Vector3()

  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const ring = rings[rIdx]
    const radialScale = sqrt(max(0, 1 - ring.capDir * ring.capDir))
    for (let j = 0; j <= radialSegments; j++) {
      const a = (j / radialSegments) * TAU
      const ca = cos(a)
      const sa = sin(a)
      radialVec.set(0, 0, 0).addScaledVector(ring.norm, ca).addScaledVector(ring.binorm, sa)
      vertPos.copy(ring.center).addScaledVector(radialVec, ring.r)
      vertNor.copy(radialVec).multiplyScalar(radialScale).addScaledVector(ring.tang, ring.capDir)
      if (vertNor.lengthSq() < 1e-8) vertNor.copy(ring.tang)
      vertNor.normalize()
      pos.push(vertPos.x, vertPos.y, vertPos.z)
      nor.push(vertNor.x, vertNor.y, vertNor.z)
      uv.push(j / radialSegments, ring.v)
    }
  }

  for (let rIdx = 0; rIdx < rings.length - 1; rIdx++) {
    const rowA = rIdx * stride
    const rowB = (rIdx + 1) * stride
    for (let j = 0; j < radialSegments; j++) {
      const a = rowA + j
      const b = rowB + j
      const c = rowB + j + 1
      const d = rowA + j + 1
      idx.push(a, d, b, b, d, c)
    }
  }

  const geo = new BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return geo
}

/** 沿兩點建立筆直平滑圓柱桿。 */
function buildRodBetween(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  rBottom: number,
  rTop = rBottom,
  radialSegs = 10,
): BufferGeometry {
  const va = new Vector3(a[0], a[1], a[2])
  const vb = new Vector3(b[0], b[1], b[2])
  const dir = new Vector3().subVectors(vb, va)
  const len = max(dir.length(), 1e-4)
  const geo = new CylinderGeometry(rTop, rBottom, len, radialSegs, 1, false)
  const mid = va.add(vb).multiplyScalar(0.5)
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize())
  geo.applyMatrix4(new Matrix4().compose(mid, q, new Vector3(1, 1, 1)))
  return geo
}

/** 清理幾何屬性、補齊 UV / 法線 / 頂點色、轉換成統一索引格式並保證零 NaN。 */
function preparePartGeometry(
  source: BufferGeometry,
  matrix: Matrix4 | null,
  hexColor: number,
  colorScale = 1,
  aoFn?: (x: number, y: number, z: number) => number,
): BufferGeometry {
  const geo = source.clone()
  if (matrix) geo.applyMatrix4(matrix)
  if (!geo.attributes.normal) geo.computeVertexNormals()

  const posAttr = geo.attributes.position
  const count = posAttr.count
  const cleanPos = new Float32Array(count * 3)
  const cleanNor = new Float32Array(count * 3)
  const cleanUv = new Float32Array(count * 2)
  const cleanCol = new Float32Array(count * 3)

  const norAttr = geo.attributes.normal
  const uvAttr = geo.attributes.uv
  const existingCol = geo.attributes.color
  const baseColor = new Color(hexColor).multiplyScalar(colorScale)

  for (let i = 0; i < count; i++) {
    const px = safeFinite(posAttr.getX(i), 0)
    const py = safeFinite(posAttr.getY(i), 0)
    const pz = safeFinite(posAttr.getZ(i), 0)
    cleanPos[i * 3] = px
    cleanPos[i * 3 + 1] = py
    cleanPos[i * 3 + 2] = pz

    let nx = norAttr ? safeFinite(norAttr.getX(i), 0) : 0
    let ny = norAttr ? safeFinite(norAttr.getY(i), 1) : 1
    let nz = norAttr ? safeFinite(norAttr.getZ(i), 0) : 0
    const len = hypot(nx, ny, nz)
    if (len < 1e-5 || !Number.isFinite(len)) {
      nx = 0
      ny = 1
      nz = 0
    } else {
      nx /= len
      ny /= len
      nz /= len
    }
    cleanNor[i * 3] = nx
    cleanNor[i * 3 + 1] = ny
    cleanNor[i * 3 + 2] = nz

    cleanUv[i * 2] = uvAttr ? safeFinite(uvAttr.getX(i), 0) : 0
    cleanUv[i * 2 + 1] = uvAttr ? safeFinite(uvAttr.getY(i), 0) : 0

    const ao = aoFn ? safeFinite(aoFn(px, py, pz), 1) : 1
    const er = existingCol ? safeFinite(existingCol.getX(i), 1) : 1
    const eg = existingCol ? safeFinite(existingCol.getY(i), 1) : 1
    const eb = existingCol ? safeFinite(existingCol.getZ(i), 1) : 1
    cleanCol[i * 3] = baseColor.r * er * ao
    cleanCol[i * 3 + 1] = baseColor.g * eg * ao
    cleanCol[i * 3 + 2] = baseColor.b * eb * ao
  }

  const out = new BufferGeometry()
  out.setAttribute('position', new Float32BufferAttribute(cleanPos, 3))
  out.setAttribute('normal', new Float32BufferAttribute(cleanNor, 3))
  out.setAttribute('uv', new Float32BufferAttribute(cleanUv, 2))
  out.setAttribute('color', new Float32BufferAttribute(cleanCol, 3))

  if (geo.index) {
    const srcIdx = geo.index.array
    const useU32 = count > 65535
    const idxArr = useU32 ? new Uint32Array(srcIdx.length) : new Uint16Array(srcIdx.length)
    for (let i = 0; i < srcIdx.length; i++) idxArr[i] = srcIdx[i]
    out.setIndex(useU32 ? new Uint32BufferAttribute(idxArr, 1) : new Uint16BufferAttribute(idxArr, 1))
  } else {
    const useU32 = count > 65535
    const idxArr = useU32 ? new Uint32Array(count) : new Uint16Array(count)
    for (let i = 0; i < count; i++) idxArr[i] = i
    out.setIndex(useU32 ? new Uint32BufferAttribute(idxArr, 1) : new Uint16BufferAttribute(idxArr, 1))
  }

  geo.dispose()
  return out
}

/** 使用 mergeGeometries 合批並立即銷毀所有暫存零件幾何。 */
function mergeAndDisposeParts(parts: BufferGeometry[]): BufferGeometry {
  if (parts.length === 0) return new BufferGeometry()
  const merged = mergeGeometries(parts, false)
  for (const g of parts) g.dispose()
  parts.length = 0
  if (!merged) {
    throw new Error('forestCupidPark: mergeGeometries failed due to mismatched attributes')
  }
  merged.computeBoundingSphere()
  return merged
}

/** 繪製 1024×384 拱門「邱比特公園 / Henesys Park」浮雕貼圖與高度圖（含無 DOM 環境安全退化與巴洛克石雕底圖非同步合成）。 */
function buildParkSignTextures(isDisposed: () => boolean): {
  signMap: Texture
  signBumpMap: Texture
  cancel: () => void
} {
  if (typeof document === 'undefined') {
    const blank = new Uint8Array(16)
    const signMap = new DataTexture(blank, 2, 2, RGBAFormat, UnsignedByteType)
    signMap.colorSpace = SRGBColorSpace
    signMap.needsUpdate = true
    const signBumpMap = new DataTexture(blank.slice(), 2, 2, RGBAFormat, UnsignedByteType)
    signBumpMap.colorSpace = NoColorSpace
    signBumpMap.needsUpdate = true
    return { signMap, signBumpMap, cancel: () => {} }
  }

  const W = 1024
  const H = 384
  const signCanvas = document.createElement('canvas')
  signCanvas.width = W
  signCanvas.height = H
  const sign = signCanvas.getContext('2d')!

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = W
  bumpCanvas.height = H
  const bump = bumpCanvas.getContext('2d')!

  const fallbackLines = [
    [
      '邱比特公園',
      "900 176px 'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', sans-serif",
      138,
      16,
    ],
    ['Henesys Park', "700 84px 'Georgia', 'Times New Roman', serif", 292, 10],
  ] as const

  const plaqueLines = [
    [
      '邱比特公園',
      "900 118px 'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', sans-serif",
      158,
      9,
      710,
    ],
    ['Henesys Park', "700 56px 'Georgia', 'Times New Roman', serif", 258, 5, 680],
  ] as const

  sign.textAlign = 'center'
  sign.textBaseline = 'middle'
  sign.lineJoin = 'round'

  const drawFrameRule = (ctx: CanvasRenderingContext2D, y: number, color: string, width: number) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(86, y)
    ctx.lineTo(W - 86, y)
    ctx.stroke()
  }
  drawFrameRule(sign, 30, 'rgba(54, 58, 68, 0.62)', 3)
  drawFrameRule(sign, 33, 'rgba(255, 252, 244, 0.72)', 2)
  drawFrameRule(sign, 344, 'rgba(54, 58, 68, 0.62)', 3)
  drawFrameRule(sign, 347, 'rgba(255, 252, 244, 0.72)', 2)

  for (const [label, font, y, strokeW] of fallbackLines) {
    sign.font = font
    // 1. 明顯右下石刻浮雕投影，對標陽光從左上斜射的立體感。
    sign.save()
    sign.shadowColor = 'rgba(26, 30, 40, 0.80)'
    sign.shadowBlur = 9
    sign.shadowOffsetX = 6
    sign.shadowOffsetY = 8
    sign.strokeStyle = '#363a46'
    sign.lineWidth = strokeW + 3
    sign.strokeText(label, 515, y + 7, 964)
    sign.restore()

    // 2. 清晰深灰石邊收口。
    sign.strokeStyle = '#484d59'
    sign.lineWidth = strokeW
    sign.strokeText(label, 512, y, 964)

    // 3. 右下陰影斜角與左上亮光受光邊。
    sign.fillStyle = '#9aa0a8'
    sign.fillText(label, 514, y + 3, 964)
    sign.fillStyle = '#ffffff'
    sign.fillText(label, 510, y - 2, 964)

    // 4. 暖灰白雕刻石字面漸層。
    if (typeof sign.createLinearGradient === 'function') {
      const grad = sign.createLinearGradient(0, y - 74, 0, y + 74)
      grad.addColorStop(0, '#ffffff')
      grad.addColorStop(0.55, '#eef0f2')
      grad.addColorStop(1, '#d3d7dc')
      sign.fillStyle = grad
    } else {
      sign.fillStyle = '#f2f4f6'
    }
    sign.fillText(label, 512, y, 964)
  }

  // 極細石刻微粒紋理（僅疊加於字面，不污染透明背景）。
  sign.save()
  sign.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < 420; i++) {
    const px = (i * 197 + 41) % W
    const py = (i * 113 + 29) % H
    const sz = 2 + (i % 3)
    sign.fillStyle = i % 2 ? 'rgba(92, 96, 106, 0.10)' : 'rgba(255, 255, 255, 0.14)'
    sign.fillRect(px, py, sz, sz)
  }
  sign.restore()

  const drawBumpText = (
    targetLines: readonly (readonly [string, string, number, number, number?])[],
    withFrameRules: boolean,
  ) => {
    bump.fillStyle = '#000000'
    bump.fillRect(0, 0, W, H)
    bump.textAlign = 'center'
    bump.textBaseline = 'middle'
    bump.lineJoin = 'round'
    if (withFrameRules) {
      drawFrameRule(bump, 32, '#787878', 5)
      drawFrameRule(bump, 346, '#787878', 5)
    }
    for (const [label, font, y, strokeW, maxW] of targetLines) {
      const limitW = maxW ?? 964
      bump.font = font
      bump.save()
      bump.shadowColor = '#666666'
      bump.shadowBlur = 12
      bump.strokeStyle = '#5a5a5a'
      bump.lineWidth = strokeW + 6
      bump.strokeText(label, 512, y, limitW)
      bump.fillStyle = '#6c6c6c'
      bump.fillText(label, 512, y, limitW)
      bump.restore()

      bump.save()
      bump.shadowColor = '#b8b8b8'
      bump.shadowBlur = 5
      bump.strokeStyle = '#acacac'
      bump.lineWidth = max(4, strokeW * 0.45)
      bump.strokeText(label, 512, y, limitW)
      bump.fillStyle = '#bdbdbd'
      bump.fillText(label, 512, y, limitW)
      bump.restore()

      bump.fillStyle = '#f5f5f5'
      bump.fillText(label, 512, y, limitW)
    }

    for (let i = 0; i < 360; i++) {
      const px = (i * 223 + 17) % W
      const py = (i * 139 + 53) % H
      bump.fillStyle = i % 2 ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'
      bump.fillRect(px, py, 3, 2)
    }
  }

  // 同步建立灰階浮雕高度圖（NoColorSpace）。
  drawBumpText(fallbackLines, true)

  const signMap = new CanvasTexture(signCanvas)
  signMap.colorSpace = SRGBColorSpace
  signMap.anisotropy = 4
  const signBumpMap = new CanvasTexture(bumpCanvas)
  signBumpMap.colorSpace = NoColorSpace
  signBumpMap.anisotropy = 4

  let bgImg: HTMLImageElement | null = null
  let cancelled = false

  if (typeof Image !== 'undefined') {
    bgImg = new Image()
    bgImg.decoding = 'async'
    bgImg.onload = () => {
      if (cancelled || isDisposed() || !bgImg) return
      sign.clearRect(0, 0, W, H)
      sign.drawImage(bgImg, 0, 0, W, H)

      sign.textAlign = 'center'
      sign.textBaseline = 'middle'
      sign.lineJoin = 'round'

      // 於巴洛克石雕橫匾中央留白處重繪深青銅／鎏金立體雕刻字樣。
      for (const [label, font, y, strokeW, maxW] of plaqueLines) {
        sign.font = font
        // 1. 柔和右下立體投影 + 深古銅基底描邊。
        sign.save()
        sign.shadowColor = 'rgba(34, 21, 9, 0.56)'
        sign.shadowBlur = 6
        sign.shadowOffsetX = 3
        sign.shadowOffsetY = 5
        sign.strokeStyle = '#33200f'
        sign.lineWidth = strokeW + 2
        sign.strokeText(label, 513, y + 3, maxW)
        sign.restore()

        // 2. 左上微暖鎏金受光斜邊。
        sign.fillStyle = '#f2d38a'
        sign.fillText(label, 510.5, y - 2, maxW)

        // 3. 深青銅外輪廓收口。
        sign.strokeStyle = '#3f2814'
        sign.lineWidth = strokeW
        sign.strokeText(label, 512, y, maxW)

        // 4. 深青銅鎏金縱向金屬漸層字面。
        if (typeof sign.createLinearGradient === 'function') {
          const halfH = y === 158 ? 56 : 28
          const grad = sign.createLinearGradient(0, y - halfH, 0, y + halfH)
          grad.addColorStop(0, '#9c7132')
          grad.addColorStop(0.28, '#5a3a18')
          grad.addColorStop(0.58, '#855c24')
          grad.addColorStop(0.84, '#432910')
          grad.addColorStop(1, '#2a1808')
          sign.fillStyle = grad
        } else {
          sign.fillStyle = '#4e3114'
        }
        sign.fillText(label, 512, y, maxW)

        // 5. 細緻鎏金內亮邊提昇金屬光澤。
        sign.strokeStyle = 'rgba(236, 198, 118, 0.42)'
        sign.lineWidth = 1.6
        sign.strokeText(label, 511.5, y - 1, maxW)
      }

      // 同步重繪浮雕高度圖，確保文字凹凸精準對齊橫匾留白區域。
      drawBumpText(plaqueLines, false)
      signMap.needsUpdate = true
      signBumpMap.needsUpdate = true
      bgImg = null
    }
    bgImg.onerror = () => {
      bgImg = null
    }
    bgImg.src = plaqueBgUrl
  }

  return {
    signMap,
    signBumpMap,
    cancel: () => {
      cancelled = true
      if (bgImg) {
        bgImg.onload = null
        bgImg.onerror = null
        bgImg = null
      }
    },
  }
}

/** 柔和徑向暗影遮罩貼圖（給噴泉底部接觸暗影環使用，確保邊緣自然羽化）。 */
function buildContactShadowAlphaTexture(): Texture {
  const size = 64
  const data = new Uint8Array(size * 4)
  for (let i = 0; i < size; i++) {
    // u = 0 在池牆內側，u = 1 在外緣淡出
    const u = i / (size - 1)
    const inner = smoothstep(0.0, 0.14, u)
    const outer = 1 - smoothstep(0.18, 1.0, u)
    const alpha = Math.round(MathUtils.clamp(inner * outer * outer * 255, 0, 255))
    data[i * 4] = 255
    data[i * 4 + 1] = 255
    data[i * 4 + 2] = 255
    data[i * 4 + 3] = alpha
  }
  const tex = new DataTexture(data, size, 1, RGBAFormat, UnsignedByteType)
  tex.colorSpace = NoColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * 將既有去背高質感花卡（flower-tuft.webp）與草叢卡（grass-tuft.webp）合批為單一 2×1 Atlas 貼圖，
 * 讓拱門內側雙花圃繁花與托底草葉共處單一 InstancedMesh（1 DC），並確保 SSR 安全與釋放前可取消載入。
 */
function buildFlowerBedAtlasTexture(
  isDisposed: () => boolean,
  onReady: () => void,
): {
  atlasTex: Texture
  cancel: () => void
} {
  if (typeof document === 'undefined') {
    const blank = new Uint8Array(16)
    const tex = new DataTexture(blank, 2, 2, RGBAFormat, UnsignedByteType)
    tex.colorSpace = SRGBColorSpace
    tex.needsUpdate = true
    return { atlasTex: tex, cancel: () => {} }
  }

  const TILE = 512
  const canvas = document.createElement('canvas')
  canvas.width = TILE * 2
  canvas.height = TILE
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, TILE * 2, TILE)

  const atlasTex = new CanvasTexture(canvas)
  atlasTex.colorSpace = SRGBColorSpace
  atlasTex.wrapS = ClampToEdgeWrapping
  atlasTex.wrapT = ClampToEdgeWrapping
  atlasTex.anisotropy = 4

  let cancelled = false
  let flowerImg: HTMLImageElement | null = null
  let grassImg: HTMLImageElement | null = null
  let notified = false

  const notifyReady = () => {
    atlasTex.needsUpdate = true
    if (!notified) {
      notified = true
      onReady()
    }
  }

  if (typeof Image !== 'undefined') {
    flowerImg = new Image()
    flowerImg.decoding = 'async'
    flowerImg.onload = () => {
      if (cancelled || isDisposed() || !flowerImg) return
      ctx.clearRect(0, 0, TILE, TILE)
      ctx.drawImage(flowerImg, 0, 0, TILE, TILE)
      flowerImg = null
      notifyReady()
    }
    flowerImg.onerror = () => {
      flowerImg = null
    }
    flowerImg.src = flowerTuftUrl

    grassImg = new Image()
    grassImg.decoding = 'async'
    grassImg.onload = () => {
      if (cancelled || isDisposed() || !grassImg) return
      ctx.clearRect(TILE, 0, TILE, TILE)
      ctx.drawImage(grassImg, TILE, 0, TILE, TILE)
      grassImg = null
      notifyReady()
    }
    grassImg.onerror = () => {
      grassImg = null
    }
    grassImg.src = grassTuftUrl
  }

  return {
    atlasTex,
    cancel: () => {
      cancelled = true
      if (flowerImg) {
        flowerImg.onload = null
        flowerImg.onerror = null
        flowerImg = null
      }
      if (grassImg) {
        grassImg.onload = null
        grassImg.onerror = null
        grassImg = null
      }
    },
  }
}

/** 複合立體交叉繁花叢幾何（2 片花卡 [左半 UV] + 2 片低矮托底草葉卡 [右半 UV]，朝上柔和法線）。 */
function buildFlowerBedTuftGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = []
  const makeCard = (
    w: number,
    h: number,
    yaw: number,
    tiltX: number,
    uMin: number,
    uMax: number,
    offsetY = 0,
  ): BufferGeometry => {
    const g = new PlaneGeometry(w, h, 1, 1)
    g.translate(0, h * 0.5 + offsetY, 0)
    if (tiltX !== 0) g.rotateX(tiltX)
    g.rotateY(yaw)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i)
      const v = uv.getY(i)
      uv.setXY(i, MathUtils.lerp(uMin, uMax, u), MathUtils.lerp(0.004, 0.996, v))
    }
    // 朝上柔和法線避免雙面交叉卡片在背光面變黑
    const nor = g.attributes.normal
    for (let i = 0; i < nor.count; i++) {
      nor.setXYZ(i, 0, 1, 0)
    }
    return g
  }

  // 左半 [0.004, 0.496] 對應 flower-tuft.webp：雙片立體交錯花叢
  parts.push(makeCard(0.56, 0.56, 0.12, 0.08, 0.004, 0.496, 0))
  parts.push(makeCard(0.52, 0.50, PI * 0.54, -0.09, 0.004, 0.496, -0.01))
  // 右半 [0.504, 0.996] 對應 grass-tuft.webp：底座斜展飽滿嫩草嚴實覆蓋沃土
  parts.push(makeCard(0.62, 0.36, PI * 0.28, 0.14, 0.504, 0.996, -0.015))
  parts.push(makeCard(0.58, 0.34, PI * 0.78, -0.14, 0.504, 0.996, -0.015))

  const merged = mergeGeometries(parts, false)
  for (const g of parts) g.dispose()
  if (!merged) {
    throw new Error('forestCupidPark: failed to merge flower bed tuft geometry')
  }
  merged.computeBoundingSphere()
  return merged
}

/** 不規則貼地圓潤苔石／碎石幾何（用於柱基、環道外緣、長椅腳邊緣自然過渡，0 額外 DC）。 */
function buildCobbleStone(rx: number, ry: number, rz: number, seed: number): BufferGeometry {
  const geo = makeLathe(
    [
      [0, -0.35],
      [0.72, -0.32],
      [0.98, -0.05],
      [0.96, 0.30],
      [0.76, 0.68],
      [0.38, 0.94],
      [0, 1.0],
    ],
    10,
  )
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const a = atan2(z, x)
    const bump =
      1 +
      0.16 * sin(a * 2 + seed * 3.1) +
      0.10 * cos(a * 3 - seed * 4.7) +
      0.06 * sin(y * 5.0 + seed * 2.3)
    const topFlat = y > 0.6 ? 0.92 : 1.0
    pos.setXYZ(i, x * rx * bump, y * ry * topFlat, z * rz * bump)
  }
  geo.computeVertexNormals()
  return geo
}

// ============================================================================
// 水系 Shader（100% NaN 防護 + tonemapping → colorspace → 0 偏差雙管線霧色）
// ============================================================================

const WATER_COMMON_GLSL = `
  float h21(vec2 p) {
    vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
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
      mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
      mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float fbm3(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.04 + vec2(13.7, 7.3);
      a *= 0.5;
    }
    return v;
  }
  float voronoiCaustic(vec2 p, float t) {
    vec2 n = floor(p);
    vec2 f = fract(p);
    float md = 8.0;
    float md2 = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        o = 0.5 + 0.44 * sin(t + 6.2831853 * o);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < md) {
          md2 = md;
          md = d;
        } else if (d < md2) {
          md2 = d;
        }
      }
    }
    float edge = sqrt(max(md2, 1e-6)) - sqrt(max(md, 1e-6));
    return pow(max(clamp(1.0 - smoothstep(0.0, 0.34, edge), 0.0, 1.0), 1e-4), 2.1);
  }
`

const WATERFALL_VERTEX = `
  uniform float uTime;
  attribute float aLayer;
  varying vec2 vUv;
  varying float vLayer;
  varying float vDepth;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  void main() {
    vUv = uv;
    vLayer = aLayer;
    // 微幅有機波盪（上盆唇緣與水面接觸端鎖定為 0，中段柔順起伏）
    float a = uv.x * 6.2831853;
    float v = clamp(uv.y, 0.0, 1.0);
    float waveMask = sin(v * 3.14159265);
    float swell = (sin(a * 7.0 + v * 6.5 - uTime * 3.8 + aLayer * 1.7) * 0.0068
                 + cos(a * 13.0 - v * 9.0 - uTime * 5.2) * 0.0038) * waveMask;
    vec3 displaced = position + normal * swell;
    vec4 world = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = world.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal + vec3(0.0, 0.0, 1e-6));
    vec4 view = viewMatrix * world;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`

const WATERFALL_FRAGMENT = `
  uniform float uTime, uNight, uDusk, uDread, uFogNear, uFogFar;
  uniform vec3 uFogColor, uSunDir;
  varying vec2 vUv;
  varying float vLayer;
  varying float vDepth;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  ${WATER_COMMON_GLSL}

  void main() {
    // vUv.y: 0.0 = 上盆唇緣溢流，1.0 = 撞擊下池水面
    float a = vUv.x * 6.2831853;
    float v = clamp(vUv.y, 0.0, 1.0);
    float layerPhase = vLayer * 2.13;
    float speed = mix(1.0, 1.24, vLayer);
    // 重力微加速感：越往下流速越快
    float fallDist = pow(max(v, 0.0001), 0.86);
    float t1 = uTime * 3.1 * speed;
    float t2 = uTime * 4.7 * speed;
    float t3 = uTime * 6.4 * speed;

    float sway = sin(a * 9.0 + v * 5.0 - t1 * 0.7 + layerPhase) * 0.018
               + sin(a * 17.0 - v * 7.0 + t1 * 0.5) * 0.011;

    // 3 頻段高密度晶瑩細白水絲（柱狀流束 + 中細絲 + 高速極細銀絲）
    float angA = a + sway;
    float nCol = vnoise(vec2(vUv.x * 26.0 + layerPhase, fallDist * 2.8 - t1 * 0.65));
    float ribbon = smoothstep(0.54, 0.96, sin(angA * 34.0 + nCol * 2.6 + layerPhase) * 0.5 + 0.5);
    float midThread = smoothstep(0.62, 0.98, sin(angA * 72.0 - fallDist * 4.5 + t2 * 0.35 + layerPhase) * 0.5 + 0.5);
    float fineSilk = smoothstep(0.66, 0.99, sin(angA * 138.0 + nCol * 3.4 - t3 * 0.25) * 0.5 + 0.5);

    // 垂直速度差與斷續晶瑩水珠閃耀
    float dropBreak1 = vnoise(vec2(vUv.x * 44.0 + layerPhase, fallDist * 9.5 - t2));
    float dropBreak2 = vnoise(vec2(vUv.x * 88.0 - layerPhase, fallDist * 14.5 - t3));
    float threads = clamp(
      ribbon * (0.48 + 0.52 * dropBreak1) * 0.62
      + midThread * (0.40 + 0.60 * dropBreak2) * 0.58
      + fineSilk * dropBreak2 * 0.52,
      0.0,
      1.0
    );

    // 上方圓弧溢流白唇與下緣撞擊水霧
    float lipWave = sin(a * 14.0 + uTime * 2.2) * 0.025 + (nCol - 0.5) * 0.04;
    float topLip = (1.0 - smoothstep(0.0, 0.16, v + lipWave)) * (0.72 + 0.28 * dropBreak1);
    float botSplash = smoothstep(0.76, 0.98, v - lipWave * 0.9) * (0.58 + 0.42 * dropBreak2);
    float endSoft = (1.0 - smoothstep(0.955, 1.0, v)) * smoothstep(0.0, 0.022, v);

    vec3 V = normalize(cameraPosition - vWorldPos + vec3(0.0, 0.0, 1e-6));
    vec3 N = normalize(vWorldNormal + vec3(0.0, 0.0, 1e-6));
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.4);

    float whiteAmt = clamp(threads * 0.88 + topLip * 0.78 + botSplash * 0.72 + fresnel * 0.22, 0.0, 1.0);
    vec3 aquaDay = vec3(0.36, 0.78, 0.97);
    vec3 aquaNight = vec3(0.14, 0.34, 0.58);
    vec3 aqua = mix(aquaDay, aquaNight, uNight);
    aqua = mix(aqua, aqua * vec3(1.06, 0.84, 0.70), uDusk * (1.0 - uNight) * 0.45);

    vec3 foamDay = vec3(0.96, 0.99, 1.02);
    vec3 foamNight = vec3(0.52, 0.70, 0.92);
    vec3 foamCol = mix(foamDay, foamNight, uNight);
    foamCol = mix(foamCol, vec3(1.02, 0.86, 0.72), uDusk * (1.0 - uNight) * 0.40);

    float light = 1.0 - 0.22 * uDusk * (1.0 - uNight) - 0.30 * uNight - 0.45 * uDread;
    vec3 col = mix(aqua, foamCol, whiteAmt) * max(light, 0.25);

    // 逆光次表面透光（Backlit SSS）：穿透薄水簾透出翡翠青金日光
    vec3 sunDir = normalize(uSunDir + vec3(0.0, 1e-6, 0.0));
    vec3 viewDir = normalize(vWorldPos - cameraPosition + vec3(0.0, 0.0, 1e-6));
    vec3 backDir = normalize(sunDir + N * 0.32);
    float sssPhase = pow(max(clamp(dot(viewDir, backDir), 0.0, 1.0), 1e-4), 2.8);
    float thinness = (1.0 - whiteAmt * 0.42) * (0.48 + 0.52 * fresnel) * sin(v * 3.14159265);
    vec3 sssDay = mix(vec3(0.42, 0.95, 1.04), vec3(1.12, 0.96, 0.68), 0.38);
    vec3 sssCol = mix(sssDay, vec3(1.18, 0.76, 0.42), uDusk * (1.0 - uNight));
    float sssSun = smoothstep(-0.08, 0.28, sunDir.y) * (1.0 - 0.84 * uNight) * (1.0 - 0.72 * uDread);
    col += sssCol * sssPhase * thinness * sssSun * 0.68;

    float layerAlphaScale = mix(1.0, 0.62, vLayer);
    float alpha = clamp((0.18 + 0.56 * whiteAmt + 0.16 * fresnel + sssPhase * sssSun * 0.12) * layerAlphaScale * endSoft, 0.0, 0.92);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    float fogFactor = smoothstep(uFogNear, max(uFogNear + 0.001, uFogFar), vDepth);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uFogColor, 1.0)).rgb, fogFactor);
  }
`

const FOAM_RING_VERTEX = `
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`

const FOAM_RING_FRAGMENT = `
  uniform float uTime, uNight, uDusk, uDread, uFogNear, uFogFar;
  uniform vec3 uFogColor;
  varying vec2 vUv;
  varying float vDepth;
  ${WATER_COMMON_GLSL}

  void main() {
    float u = vUv.x;
    float r = clamp(vUv.y, 0.0, 1.0);
    float a = u * 6.2831853;

    // 雙向翻湧雪白氣泡團（週期連續，無接縫）
    vec2 ringPos = vec2(cos(a), sin(a));
    float b1 = vnoise(ringPos * 8.5 + vec2(r * 3.8 - uTime * 1.45, uTime * 0.85));
    float b2 = vnoise(ringPos * 16.0 - vec2(r * 5.2 - uTime * 2.1, -uTime * 1.15));
    float b3 = vnoise(ringPos * 28.0 + vec2(uTime * 1.6, r * 6.5 - uTime * 2.6));
    float bubbles = clamp(b1 * 0.46 + b2 * 0.34 + b3 * 0.28, 0.0, 1.0);

    // 中心翻湧濃密，內外緣以雜訊擾動軟羽化（零硬邊）
    float radialBell = sin(r * 3.14159265);
    float edgeMask = smoothstep(0.18, 0.86, radialBell * (0.72 + 0.58 * bubbles));
    float crest = smoothstep(0.46, 0.82, bubbles * radialBell * 1.42);

    vec3 foamDay = mix(vec3(0.76, 0.93, 1.0), vec3(1.0, 1.02, 1.04), crest);
    vec3 foamNight = mix(vec3(0.32, 0.50, 0.74), vec3(0.62, 0.78, 0.96), crest);
    vec3 col = mix(foamDay, foamNight, uNight);
    col = mix(col, col * vec3(1.04, 0.88, 0.76), uDusk * (1.0 - uNight) * 0.42);
    float light = 1.0 - 0.18 * uDusk * (1.0 - uNight) - 0.28 * uNight - 0.45 * uDread;
    col *= max(light, 0.25);

    float alpha = clamp(edgeMask * (0.58 + 0.36 * crest), 0.0, 0.90);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    float fogFactor = smoothstep(uFogNear, max(uFogNear + 0.001, uFogFar), vDepth);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uFogColor, 1.0)).rgb, fogFactor);
  }
`

const POOL_WATER_VERTEX = `
  attribute float aBasin;
  varying vec2 vLocalXZ;
  varying float vBasin;
  varying float vDepth;
  varying vec3 vWorldPos;
  void main() {
    vLocalXZ = position.xz;
    vBasin = aBasin;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    vec4 view = viewMatrix * world;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`

const POOL_WATER_FRAGMENT = `
  uniform float uTime, uNight, uDusk, uDread, uFogNear, uFogFar;
  uniform vec3 uFogColor, uSunDir;
  varying vec2 vLocalXZ;
  varying float vBasin;
  varying float vDepth;
  varying vec3 vWorldPos;
  ${WATER_COMMON_GLSL}

  void main() {
    float r = length(vLocalXZ);
    float ang = atan(vLocalXZ.y, vLocalXZ.x);

    // 下池（aBasin = 0）以瀑布落圈 r = 0.89 向內外擴散同心漣漪；上盆（aBasin = 1）從中心向外擴散
    float splashDist = mix(abs(r - 0.89), r, vBasin);
    float ripFreq = mix(24.0, 20.0, vBasin);
    float rip1 = sin(splashDist * ripFreq - uTime * 4.4 + sin(ang * 5.0) * 0.45);
    float rip2 = sin(r * 34.0 - uTime * 5.6 - cos(ang * 7.0) * 0.5);
    float ripFade = mix(exp(-splashDist * 2.1), smoothstep(0.08, 0.72, r), vBasin);
    float ripple = (rip1 * 0.62 + rip2 * 0.38) * ripFade;

    float n1 = vnoise(vLocalXZ * 6.5 + vec2(uTime * 0.42, -uTime * 0.35));
    float n2 = vnoise(vLocalXZ * 13.0 - vec2(uTime * 0.58, uTime * 0.48));
    float caustic = pow(clamp(n1 * 0.55 + n2 * 0.45 + ripple * 0.14, 0.0, 1.0), 3.0);

    // 法線微擾用於天空 Fresnel 反射與日光高光
    float dr = (cos(splashDist * ripFreq - uTime * 4.4) * 0.14 + (n1 - 0.5) * 0.16) * (0.45 + 0.55 * ripFade);
    vec2 dirXZ = vLocalXZ / max(r, 0.001);
    vec3 N = normalize(vec3(-dirXZ.x * dr, 1.0, -dirXZ.y * dr));
    vec3 V = normalize(cameraPosition - vWorldPos + vec3(0.0, 0.0, 1e-6));
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(max(1.0 - ndv, 1e-4), 3.0);

    vec3 sunDir = normalize(uSunDir + vec3(0.0, 1e-6, 0.0));
    vec3 H = normalize(sunDir + V + vec3(0.0, 0.0, 1e-6));
    float spec = pow(max(clamp(dot(N, H), 0.0, 1.0), 1e-4), 46.0) * smoothstep(-0.05, 0.25, sunDir.y) * (1.0 - 0.65 * uNight) * (1.0 - 0.72 * uDread);

    // 池壁與中央石柱腳的細膩動態白沫貼邊
    float foamBreath = sin(ang * 7.0 + uTime * 1.9) * 0.014 + (vnoise(vLocalXZ * 18.0 - vec2(uTime * 1.15, -uTime * 0.95)) - 0.5) * 0.036;
    float lowerOuterWall = smoothstep(1.255, 1.362, r + foamBreath);
    float lowerPillarEdge = 1.0 - smoothstep(0.355, 0.455, r - foamBreath);
    float upperOuterWall = smoothstep(0.675, 0.758, r + foamBreath * 0.75);
    float upperPillarEdge = 1.0 - smoothstep(0.115, 0.205, r - foamBreath * 0.7);
    float edgeBand = mix(max(lowerOuterWall, lowerPillarEdge), max(upperOuterWall, upperPillarEdge), vBasin);
    float laceNoise = vnoise(vec2(cos(ang) * 9.0 + uTime * 0.45, sin(ang) * 9.0 - uTime * 0.38)) * 0.55
                    + vnoise(vLocalXZ * 24.0 + vec2(uTime * 1.1, uTime * 0.8)) * 0.45;
    float wallFoam = smoothstep(0.28, 0.86, edgeBand * (0.68 + 0.64 * laceNoise));

    // 通透淺青藍水色（正視透見深灰青石池底與動態焦散，斜視呈鏡面天空反射）
    vec3 shallowDay = vec3(0.42, 0.82, 0.92);
    vec3 deepDay = vec3(0.16, 0.54, 0.72);
    vec3 baseDay = mix(deepDay, shallowDay, clamp(0.30 + 0.48 * smoothstep(0.32, 1.32, r) + 0.24 * vBasin, 0.0, 1.0));
    vec3 baseNight = mix(vec3(0.06, 0.17, 0.32), vec3(0.15, 0.33, 0.52), clamp(0.4 + 0.4 * vBasin, 0.0, 1.0));
    vec3 baseCol = mix(baseDay, baseNight, uNight);
    baseCol = mix(baseCol, baseCol * vec3(1.06, 0.84, 0.68), uDusk * (1.0 - uNight) * 0.42);

    vec3 skyRefl = mix(vec3(0.68, 0.88, 1.02), vec3(0.18, 0.30, 0.52), uNight);
    skyRefl = mix(skyRefl, vec3(0.95, 0.68, 0.46), uDusk * (1.0 - uNight) * 0.50);

    vec3 col = mix(baseCol, skyRefl, clamp(fresnel * 0.74, 0.0, 0.78));
    col += mix(vec3(0.84, 0.96, 1.0), vec3(0.42, 0.62, 0.88), uNight) * clamp(caustic * 0.32 + max(ripple, 0.0) * 0.20, 0.0, 0.42);
    col += mix(vec3(1.05, 1.02, 0.95), vec3(1.05, 0.78, 0.52), uDusk) * spec * 0.92;

    // 瀑布撞擊區與貼邊白沫柔亮水光
    float rimGlow = mix(1.0 - smoothstep(0.04, 0.26, abs(r - 0.89)), smoothstep(0.56, 0.76, r), vBasin);
    vec3 foamTint = mix(vec3(0.94, 0.99, 1.02), vec3(0.48, 0.66, 0.88), uNight);
    foamTint = mix(foamTint, vec3(1.02, 0.88, 0.74), uDusk * (1.0 - uNight) * 0.38);
    col = mix(col, foamTint, clamp(rimGlow * 0.28 + wallFoam * 0.74, 0.0, 0.86));

    float light = 1.0 - 0.20 * uDusk * (1.0 - uNight) - 0.22 * uNight - 0.45 * uDread;
    col *= max(light, 0.25);

    // 正視 alpha = 0.34 通透見底與焦散光網，斜視 Fresnel 維持 0.84
    float alpha = clamp(mix(0.34, 0.84, fresnel) + rimGlow * 0.08 + wallFoam * 0.34 + spec * 0.14, 0.32, 0.88);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    float fogFactor = smoothstep(uFogNear, max(uFogNear + 0.001, uFogFar), vDepth);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uFogColor, 1.0)).rgb, fogFactor);
  }
`

const CAUSTICS_VERTEX = `
  attribute float aZone;
  varying vec3 vLocalPos;
  varying float vZone;
  varying float vFade;
  varying float vDepth;
  void main() {
    vLocalPos = position;
    vZone = aZone;
    vFade = uv.y;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec4 view = viewMatrix * world;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`

const CAUSTICS_FRAGMENT = `
  uniform float uTime, uNight, uDusk, uDread, uFogNear, uFogFar;
  uniform vec3 uSunDir;
  varying vec3 vLocalPos;
  varying float vZone;
  varying float vFade;
  varying float vDepth;
  ${WATER_COMMON_GLSL}

  void main() {
    vec2 pXZ = vLocalPos.xz;
    float r = length(pXZ);
    float ang = atan(pXZ.y, pXZ.x);
    vec2 dirXZ = pXZ / max(r, 0.001);

    vec3 sunDir = normalize(uSunDir + vec3(0.0, 1e-6, 0.0));
    // 隨太陽入射斜角產生池底焦散折射偏移
    vec2 sunShift = -sunDir.xz / max(sunDir.y + 0.35, 0.45) * 0.24;

    // 下池底 (aZone=0) 與中央石柱水下環帶 (aZone=1) 由落水圈 r=0.89 擴散漣漪扭曲焦散；上盆 (aZone=2) 由中心擴散
    float isUpper = step(1.5, vZone);
    float isPillar = step(0.5, vZone) * (1.0 - isUpper);
    float splashDist = mix(abs(r - 0.89), r, isUpper);
    float ripWave = sin(splashDist * 22.0 - uTime * 4.2 + sin(ang * 6.0) * 0.55) * exp(-splashDist * 1.45);
    vec2 rippleWarp = dirXZ * ripWave * 0.22;

    // 雙層反向流動 Voronoi 焦散光網
    vec2 baseCoord = mix(pXZ + sunShift, vec2(ang * 0.58, vLocalPos.y * 2.6), isPillar);
    vec2 uv1 = baseCoord * mix(3.4, 5.2, isUpper) + rippleWarp + vec2(uTime * 0.26, -uTime * 0.19);
    vec2 uv2 = baseCoord * mix(5.4, 7.6, isUpper) - rippleWarp * 0.85 + vec2(-uTime * 0.22, uTime * 0.31);
    float c1 = voronoiCaustic(uv1, uTime * 1.45);
    float c2 = voronoiCaustic(uv2 + vec2(3.7, 1.9), uTime * 1.85 + 1.4);
    float net = clamp(c1 * 0.62 + c2 * 0.54 + c1 * c2 * 0.92, 0.0, 1.35);

    // 搖曳青金光網色彩（白天翡翠青＋暖金峰，黃昏琥珀金青，夜晚微弱月藍）
    vec3 dayCyan = vec3(0.24, 0.82, 0.92);
    vec3 dayGold = vec3(1.06, 0.94, 0.62);
    vec3 colDay = mix(dayCyan, dayGold, smoothstep(0.32, 1.05, net));
    vec3 colDusk = mix(vec3(0.45, 0.72, 0.78), vec3(1.12, 0.78, 0.42), smoothstep(0.25, 0.95, net));
    vec3 colNight = vec3(0.14, 0.36, 0.58);

    vec3 col = mix(colDay, colDusk, uDusk * (1.0 - uNight));
    col = mix(col, colNight, uNight);

    float sunStrength = mix(smoothstep(-0.05, 0.35, sunDir.y) * 0.95 + 0.15, 0.22, uNight);
    float zoneWeight = mix(0.72, 0.54, isPillar);
    zoneWeight = mix(zoneWeight, 0.64, isUpper);
    float intensity = net * vFade * zoneWeight * sunStrength * (1.0 - 0.72 * uDread);
    if (intensity < 0.008) discard;

    // AdditiveBlending 隨霧距衰減至 0，避免遠距發亮色塊
    float fogFactor = smoothstep(uFogNear, max(uFogNear + 0.001, uFogFar), vDepth);
    vec3 outCol = col * intensity * (1.0 - fogFactor);

    gl_FragColor = vec4(outCol, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const SPLASH_DROPS_VERTEX = `
  uniform float uTime;
  attribute vec4 aDropData;   // x: angle, y: phase, z: speed, w: peakH (0.16..0.34)
  attribute vec4 aDropStyle;  // x: radVel, y: tanVel, z: size, w: r0
  varying vec2 vUv;
  varying float vLife;
  varying float vDepth;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    float life = fract(uTime * aDropData.z + aDropData.y);
    vLife = life;

    float a = aDropData.x;
    float ca = cos(a);
    float sa = sin(a);
    vec2 radial = vec2(ca, sa);
    vec2 tangent = vec2(-sa, ca);

    // 週期拋物線彈跳 16–34 cm，起落於水面 y = 0.455
    float peakH = aDropData.w;
    float yPos = 0.455 + 4.0 * peakH * life * (1.0 - life);
    float rPos = aDropStyle.w + aDropStyle.x * life;
    vec2 xzPos = radial * rPos + tangent * (aDropStyle.y * life);

    // 起落平滑縮放（無突兀閃現）
    float scaleFade = smoothstep(0.0, 0.14, life) * (1.0 - smoothstep(0.76, 1.0, life));
    float dropSize = aDropStyle.z * scaleFade;

    // 朝向相機 Billboard（純 GPU 驅動，0 CPU 負擔）
    vec4 centerWorld = modelMatrix * vec4(xzPos.x, yPos, xzPos.y, 1.0);
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    // 依上升/下墜微幅縱向拉長水滴動態感
    float vy = abs(1.0 - 2.0 * life);
    vec3 worldPos = centerWorld.xyz
      + camRight * (position.x * dropSize)
      + camUp * (position.y * dropSize * (1.0 + 0.32 * vy));

    vWorldPos = worldPos;
    vec4 viewPos = viewMatrix * vec4(worldPos, 1.0);
    vDepth = -viewPos.z;
    gl_Position = projectionMatrix * viewPos;
  }
`

const SPLASH_DROPS_FRAGMENT = `
  uniform float uNight, uDusk, uDread, uFogNear, uFogFar;
  uniform vec3 uFogColor, uSunDir;
  varying vec2 vUv;
  varying float vLife;
  varying float vDepth;
  varying vec3 vWorldPos;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;

    // 柔邊圓潤晶瑩水珠＋偏上高光點
    float softDisc = smoothstep(1.0, 0.12, d);
    float specDot = smoothstep(0.46, 0.0, length(p - vec2(-0.24, 0.28)));

    vec3 sunDir = normalize(uSunDir + vec3(0.0, 1e-6, 0.0));
    vec3 viewDir = normalize(vWorldPos - cameraPosition + vec3(0.0, 0.0, 1e-6));
    float backlit = pow(max(clamp(dot(viewDir, sunDir), 0.0, 1.0), 1e-4), 3.0) * (1.0 - 0.8 * uNight);

    vec3 dropDay = mix(vec3(0.76, 0.94, 1.02), vec3(1.08, 1.06, 1.02), clamp(specDot * 0.8 + backlit * 0.55, 0.0, 1.0));
    vec3 dropNight = mix(vec3(0.36, 0.56, 0.82), vec3(0.74, 0.88, 1.02), specDot);
    vec3 col = mix(dropDay, dropNight, uNight);
    col = mix(col, col * vec3(1.08, 0.88, 0.72), uDusk * (1.0 - uNight) * 0.45);
    float light = 1.0 - 0.16 * uDusk * (1.0 - uNight) - 0.24 * uNight - 0.45 * uDread;
    col *= max(light, 0.28);

    float lifeFade = smoothstep(0.0, 0.12, vLife) * (1.0 - smoothstep(0.78, 1.0, vLife));
    float alpha = clamp(softDisc * (0.64 + 0.32 * specDot + 0.18 * backlit) * lifeFade, 0.0, 0.92);
    if (alpha < 0.015) discard;

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    float fogFactor = smoothstep(uFogNear, max(uFogNear + 0.001, uFogFar), vDepth);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uFogColor, 1.0)).rgb, fogFactor);
  }
`

const MIST_HALO_VERTEX = `
  attribute float aPart;
  varying vec2 vUv;
  varying float vPart;
  varying float vDepth;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vPart = aPart;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    vec4 view = viewMatrix * world;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`

const MIST_HALO_FRAGMENT = `
  uniform float uTime, uNight, uDusk, uDread, uFogNear, uFogFar;
  uniform vec3 uFogColor, uSunDir;
  varying vec2 vUv;
  varying float vPart;
  varying float vDepth;
  varying vec3 vWorldPos;
  ${WATER_COMMON_GLSL}

  void main() {
    float a = vUv.x * 6.2831853;
    float v = clamp(vUv.y, 0.0, 1.0);

    // 雙層反向旋轉 fBm 羽化（圓周連續無接縫）
    float a1 = a + uTime * 0.24;
    float a2 = a - uTime * 0.19;
    vec2 ring1 = vec2(cos(a1), sin(a1)) * 2.4 + vec2(0.0, v * 1.9 - uTime * 0.34);
    vec2 ring2 = vec2(cos(a2), sin(a2)) * 3.8 + vec2(v * 2.2, -uTime * 0.48);
    float n1 = fbm3(ring1);
    float n2 = fbm3(ring2 + vec2(4.3, 2.7));
    float mist = smoothstep(0.24, 0.84, n1 * 0.56 + n2 * 0.44);

    // 垂直霧幕 (aPart = 0) 底部柔入水面、頂部羽化；水平霧暈 (aPart = 1) 內外雙緣羽化
    float profile = mix(
      smoothstep(0.0, 0.24, v) * pow(max(1.0 - smoothstep(0.22, 1.0, v), 1e-4), 1.4),
      sin(v * 3.14159265) * sin(v * 3.14159265),
      vPart
    );

    // 逆光米氏散射（Henyey-Greenstein Mie Phase）
    vec3 sunDir = normalize(uSunDir + vec3(0.0, 1e-6, 0.0));
    vec3 viewDir = normalize(vWorldPos - cameraPosition + vec3(0.0, 0.0, 1e-6));
    float g = 0.62;
    float mu = clamp(dot(viewDir, sunDir), -1.0, 1.0);
    float denom = max(1.0 + g * g - 2.0 * g * mu, 0.08);
    float mie = (1.0 - g * g) / (12.5663706 * pow(denom, 1.5));
    float sunUp = smoothstep(-0.08, 0.26, sunDir.y);
    float mieGlow = clamp(mie * 1.35, 0.0, 1.8) * sunUp * (1.0 - 0.80 * uNight) * (1.0 - 0.72 * uDread);

    vec3 mistDay = vec3(0.84, 0.95, 1.02);
    vec3 mistNight = vec3(0.32, 0.48, 0.72);
    vec3 col = mix(mistDay, mistNight, uNight);
    col = mix(col, vec3(1.02, 0.84, 0.68), uDusk * (1.0 - uNight) * 0.48);

    vec3 scatterCol = mix(vec3(1.08, 0.98, 0.80), vec3(1.18, 0.78, 0.44), uDusk * (1.0 - uNight));
    col += scatterCol * mieGlow * 0.52;
    float light = 1.0 - 0.16 * uDusk * (1.0 - uNight) - 0.26 * uNight - 0.46 * uDread;
    col *= max(light, 0.25);

    float alpha = clamp(profile * mist * (0.22 + 0.24 * mieGlow), 0.0, 0.54);
    if (alpha < 0.008) discard;

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    float fogFactor = smoothstep(uFogNear, max(uFogNear + 0.001, uFogFar), vDepth);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uFogColor, 1.0)).rgb, fogFactor);
  }
`

const WARM_POOL_VERTEX = `
  attribute float aKind;
  varying vec2 vUv;
  varying float vKind;
  varying float vDepth;
  void main() {
    vUv = uv;
    vKind = aKind;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec4 view = viewMatrix * world;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`

const WARM_POOL_FRAGMENT = `
  uniform float uTime, uNight, uDusk, uDread, uBloom, uFogNear, uFogFar;
  varying vec2 vUv;
  varying float vKind;
  varying float vDepth;

  void main() {
    // 僅於黃昏（dusk）至夜晚（night）平滑浮現，白天完全透明 0 干擾
    float nightBlend = clamp(max(uNight, smoothstep(0.08, 0.85, uDusk)), 0.0, 1.0);
    if (nightBlend < 0.002) discard;

    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d >= 1.0) discard;

    float isSignWash = step(0.5, vKind);
    // 路燈地面光池：柔和暖金中心向暖橘外緣平滑羽化；石匾洗牆暖暈：向下略偏的微弱柔和洗牆光
    float lampFalloff = exp(-d * d * 3.1) * (1.0 - smoothstep(0.52, 1.0, d));
    vec2 washP = vec2(p.x * 1.05, (p.y + 0.14) * 1.18);
    float washD = length(washP);
    float washFalloff = exp(-washD * washD * 2.8) * (1.0 - smoothstep(0.45, 1.0, washD)) * smoothstep(0.95, -0.35, p.y);
    float falloff = mix(lampFalloff, washFalloff, isSignWash);

    // 輕微古典燈火呼吸感
    float flicker = 0.965 + 0.035 * sin(uTime * 2.0 + vKind * 2.3) * cos(uTime * 1.35 + vUv.x * 1.8);
    vec3 coreCol = mix(vec3(1.02, 0.78, 0.40), vec3(1.0, 0.74, 0.38), isSignWash);
    vec3 rimCol = vec3(0.92, 0.46, 0.14);
    vec3 col = mix(rimCol, coreCol, clamp(falloff * 1.35, 0.0, 1.0));

    float baseGain = mix(0.42, 0.22, isSignWash);
    float bloomScale = mix(1.0, 0.84, uBloom);
    float fogFactor = smoothstep(uFogNear, max(uFogNear + 0.001, uFogFar), vDepth);
    float strength = falloff * nightBlend * baseGain * bloomScale * flicker * (1.0 - 0.55 * uDread) * (1.0 - fogFactor);
    if (strength < 0.004) discard;

    gl_FragColor = vec4(col * strength, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

/** 建立雙層拋物線外拋弧面水簾幾何（合併於單一 Geometry，以 aLayer 區分內外層）。 */
function buildWaterfallCurtainGeometry(): BufferGeometry {
  const segU = 64
  const segV = 22
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const layers: number[] = []
  const idx: number[] = []

  // 外層主弧面：自上盆唇緣 (r=0.745, y=1.474) 翻越 (0.798, 1.455) 優雅外拋落入下池 (0.905, 0.435)
  const outerProfile: readonly (readonly [number, number])[] = [
    [0.745, 1.474],
    [0.774, 1.475],
    [0.798, 1.456],
    [0.816, 1.415],
    [0.834, 1.32],
    [0.855, 1.16],
    [0.875, 0.96],
    [0.891, 0.74],
    [0.902, 0.55],
    [0.905, 0.435],
  ]
  // 內層輔助細簾：內縮 24..34 mm，絕不與外層共面或穿插
  const innerProfile: readonly (readonly [number, number])[] = [
    [0.768, 1.448],
    [0.785, 1.425],
    [0.804, 1.34],
    [0.822, 1.18],
    [0.841, 0.98],
    [0.856, 0.76],
    [0.866, 0.56],
    [0.87, 0.435],
  ]

  const sampleProfile = (prof: readonly (readonly [number, number])[], t: number): [number, number, number, number] => {
    const scaled = MathUtils.clamp(t, 0, 1) * (prof.length - 1)
    const i0 = min(prof.length - 2, Math.floor(scaled))
    const f = scaled - i0
    const r = MathUtils.lerp(prof[i0][0], prof[i0 + 1][0], f)
    const y = MathUtils.lerp(prof[i0][1], prof[i0 + 1][1], f)
    const dr = prof[i0 + 1][0] - prof[i0][0]
    const dy = prof[i0 + 1][1] - prof[i0][1]
    // 沿下墜方向切線 (dr, dy)，外法線為 (-dy, dr)
    let nr = -dy
    let ny = dr
    const len = hypot(nr, ny)
    if (len > 1e-6) {
      nr /= len
      ny /= len
    } else {
      nr = 1
      ny = 0
    }
    return [r, y, nr, ny]
  }

  const addSheet = (prof: readonly (readonly [number, number])[], layerVal: number) => {
    const baseVert = pos.length / 3
    const stride = segU + 1
    for (let iv = 0; iv <= segV; iv++) {
      const vt = iv / segV
      const [r, y, nr, ny] = sampleProfile(prof, vt)
      for (let iu = 0; iu <= segU; iu++) {
        const ut = iu / segU
        const a = ut * TAU
        const ca = cos(a)
        const sa = sin(a)
        pos.push(ca * r, y, sa * r)
        nor.push(ca * nr, ny, sa * nr)
        uv.push(ut, vt)
        layers.push(layerVal)
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseVert + iv * stride + iu
        const b = a + stride
        const c = b + 1
        const d = a + 1
        idx.push(a, d, b, b, d, c)
      }
    }
  }

  addSheet(outerProfile, 0)
  addSheet(innerProfile, 1)

  const geo = new BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('aLayer', new Float32BufferAttribute(layers, 1))
  return geo
}

/** 建立上下兩圈軟羽化翻湧浪沫環（合併為單一 Geometry）。 */
function buildFoamRingsGeometry(): BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const idx: number[] = []

  const addRing = (innerR: number, outerR: number, y: number, segU: number, segR: number) => {
    const base = pos.length / 3
    const stride = segU + 1
    for (let ir = 0; ir <= segR; ir++) {
      const rt = ir / segR
      const r = MathUtils.lerp(innerR, outerR, rt)
      // 中央微拱 6mm，增加翻湧浪花的立體厚度感
      const lift = sin(rt * PI) * 0.006
      for (let iu = 0; iu <= segU; iu++) {
        const ut = iu / segU
        const a = ut * TAU
        pos.push(cos(a) * r, y + lift, sin(a) * r)
        nor.push(0, 1, 0)
        uv.push(ut, rt)
      }
    }
    for (let ir = 0; ir < segR; ir++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = base + ir * stride + iu
        const b = a + stride
        const c = b + 1
        const d = a + 1
        idx.push(a, d, b, b, d, c)
      }
    }
  }

  // 下池撞擊浪沫環：y = 0.455（高於水面 0.445 達 10mm），寬 0.26 m
  addRing(0.77, 1.03, 0.455, 64, 6)
  // 上盆溢流白沫細環：y = 1.484（高於水簾頂 1.474 達 10mm、高於上盆水面 1.468 達 16mm），寬 0.08 m
  addRing(0.715, 0.795, 1.484, 64, 4)

  const geo = new BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return geo
}

/** 建立下池（y = 0.445）＋上盆（y = 1.468）水面雙圓盤（合併為單一 Geometry）。 */
function buildPoolWaterGeometry(): BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const basins: number[] = []
  const idx: number[] = []

  const addDisc = (radius: number, y: number, segU: number, segR: number, basinVal: number) => {
    const centerIdx = pos.length / 3
    pos.push(0, y, 0)
    nor.push(0, 1, 0)
    uv.push(0.5, 0.5)
    basins.push(basinVal)

    const ringStart = pos.length / 3
    const stride = segU + 1
    for (let ir = 1; ir <= segR; ir++) {
      const r = (ir / segR) * radius
      for (let iu = 0; iu <= segU; iu++) {
        const a = (iu / segU) * TAU
        const ca = cos(a)
        const sa = sin(a)
        pos.push(ca * r, y, sa * r)
        nor.push(0, 1, 0)
        uv.push(0.5 + ca * 0.5 * (ir / segR), 0.5 + sa * 0.5 * (ir / segR))
        basins.push(basinVal)
      }
    }

    for (let iu = 0; iu < segU; iu++) {
      idx.push(centerIdx, ringStart + iu + 1, ringStart + iu)
    }
    for (let ir = 0; ir < segR - 1; ir++) {
      const rowA = ringStart + ir * stride
      const rowB = rowA + stride
      for (let iu = 0; iu < segU; iu++) {
        const a = rowA + iu
        const b = rowB + iu
        const c = rowB + iu + 1
        const d = rowA + iu + 1
        idx.push(a, d, b, b, d, c)
      }
    }
  }

  addDisc(1.365, 0.445, 48, 10, 0)
  addDisc(0.76, 1.468, 48, 6, 1)

  const geo = new BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('aBasin', new Float32BufferAttribute(basins, 1))
  return geo
}

/**
 * 噴泉雙池底與中央水下石柱環帶單一焦散投影幾何（1 DC）：
 * - aZone = 0：下池底（y = 0.146，高於池底石板 0.14 達 6mm）
 * - aZone = 1：中央水下石柱環帶（貼合柱身外偏 8mm，y ∈ [0.145, 0.438]）
 * - aZone = 2：上盆內底（貼合上盆內碗高於石面 8mm，y ∈ [1.330, 1.462]）
 */
function buildCausticsProjectionGeometry(): BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const zones: number[] = []
  const idx: number[] = []

  const addRevolvedBand = (
    rings: readonly (readonly [number, number, number])[], // [r, y, fade]
    segU: number,
    zoneVal: number,
    upwardNormal: boolean,
  ) => {
    const base = pos.length / 3
    const stride = segU + 1
    for (let ir = 0; ir < rings.length; ir++) {
      const [r, y, fade] = rings[ir]
      for (let iu = 0; iu <= segU; iu++) {
        const ut = iu / segU
        const a = ut * TAU
        const ca = cos(a)
        const sa = sin(a)
        pos.push(ca * r, y, sa * r)
        if (upwardNormal) nor.push(0, 1, 0)
        else nor.push(ca, 0.18, sa)
        uv.push(ut, fade)
        zones.push(zoneVal)
      }
    }
    for (let ir = 0; ir < rings.length - 1; ir++) {
      const rowA = base + ir * stride
      const rowB = rowA + stride
      for (let iu = 0; iu < segU; iu++) {
        const a = rowA + iu
        const b = rowB + iu
        const c = rowB + iu + 1
        const d = rowA + iu + 1
        idx.push(a, d, b, b, d, c)
      }
    }
  }

  // 1. 下池底（y = 0.146）：從石柱腳 r = 0.435 鋪至池壁 r = 1.360，兩端柔化淡出
  addRevolvedBand(
    [
      [0.435, 0.146, 0.18],
      [0.54, 0.146, 0.92],
      [0.89, 0.146, 1.0],
      [1.18, 0.146, 0.88],
      [1.36, 0.146, 0.10],
    ],
    48,
    0,
    true,
  )

  // 2. 中央水下石柱環帶（貼合 pedestalAndBasin 水下區段外偏 ~8mm）
  addRevolvedBand(
    [
      [0.448, 0.145, 0.25],
      [0.448, 0.24, 0.85],
      [0.413, 0.28, 0.95],
      [0.380, 0.36, 0.82],
      [0.354, 0.438, 0.08],
    ],
    40,
    1,
    false,
  )

  // 3. 上盆內底（貼合上盆內凹碗面，高於石面 ~8mm）
  addRevolvedBand(
    [
      [0.148, 1.330, 0.16],
      [0.28, 1.334, 0.88],
      [0.47, 1.344, 1.0],
      [0.648, 1.390, 0.84],
      [0.696, 1.458, 0.12],
    ],
    40,
    2,
    true,
  )

  const geo = new BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('aZone', new Float32BufferAttribute(zones, 1))
  geo.computeBoundingSphere()
  return geo
}

/** 建立 GPU 驅動拋物線飛濺水珠幾何（140 顆實例共用單一 Plane + InstancedBufferAttribute）。 */
function buildSplashDropGeometry(count: number): BufferGeometry {
  const geo = new PlaneGeometry(1, 1, 1, 1)
  const dropData = new Float32Array(count * 4)
  const dropStyle = new Float32Array(count * 4)

  for (let i = 0; i < count; i++) {
    const h1 = hash1(i * 19.7 + 3.1)
    const h2 = hash1(i * 37.3 + 11.7)
    const h3 = hash1(i * 53.9 + 5.3)
    const h4 = hash1(i * 71.1 + 17.9)
    const h5 = hash1(i * 89.3 + 2.3)

    // 均勻分佈於落水圈 r = 0.89 並附帶自然角度抖動
    const angle = ((i + h1 * 0.85) / count) * TAU
    const phase = h2
    const speed = 1.18 + h3 * 0.68 // 週期 ~0.54..0.85 s
    const peakH = 0.16 + h4 * 0.18 // 嚴格 16..34 cm

    // 多數向外微濺、少數向內彈跳，營造自然立體水花層次
    const radVel = -0.11 + h5 * 0.41
    const tanVel = (hash1(i * 101.7 + 9.1) - 0.5) * 0.14
    const size = 0.024 + hash1(i * 127.3 + 4.7) * 0.024
    const r0 = 0.855 + hash1(i * 149.9 + 1.9) * 0.075

    dropData[i * 4] = angle
    dropData[i * 4 + 1] = phase
    dropData[i * 4 + 2] = speed
    dropData[i * 4 + 3] = peakH

    dropStyle[i * 4] = radVel
    dropStyle[i * 4 + 1] = tanVel
    dropStyle[i * 4 + 2] = size
    dropStyle[i * 4 + 3] = r0
  }

  geo.setAttribute('aDropData', new InstancedBufferAttribute(dropData, 4))
  geo.setAttribute('aDropStyle', new InstancedBufferAttribute(dropStyle, 4))
  return geo
}

/** 落水環柔邊水霧光暈幾何（垂直霧幕 aPart=0 + 水平貼水霧暈 aPart=1 合併為 1 DC）。 */
function buildMistHaloGeometry(): BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const parts: number[] = []
  const idx: number[] = []
  const segU = 56

  const addRingStrip = (
    profile: readonly (readonly [number, number, number])[], // [r, y, v]
    partVal: number,
  ) => {
    const base = pos.length / 3
    const stride = segU + 1
    for (let iv = 0; iv < profile.length; iv++) {
      const [r, y, vt] = profile[iv]
      for (let iu = 0; iu <= segU; iu++) {
        const ut = iu / segU
        const a = ut * TAU
        const ca = cos(a)
        const sa = sin(a)
        pos.push(ca * r, y, sa * r)
        nor.push(ca, partVal > 0.5 ? 1 : 0.25, sa)
        uv.push(ut, vt)
        parts.push(partVal)
      }
    }
    for (let iv = 0; iv < profile.length - 1; iv++) {
      const rowA = base + iv * stride
      const rowB = rowA + stride
      for (let iu = 0; iu < segU; iu++) {
        const a = rowA + iu
        const b = rowB + iu
        const c = rowB + iu + 1
        const d = rowA + iu + 1
        idx.push(a, d, b, b, d, c)
      }
    }
  }

  // 垂直微外張水霧環幕（沿落水圈 r = 0.89 升騰至 y = 0.96）
  addRingStrip(
    [
      [0.86, 0.435, 0.0],
      [0.91, 0.56, 0.28],
      [0.98, 0.74, 0.65],
      [1.06, 0.96, 1.0],
    ],
    0,
  )

  // 水平貼水柔邊水霧暈帶（浮於水面 y = 0.49..0.55，橫跨 r = 0.64..1.20）
  addRingStrip(
    [
      [0.64, 0.485, 0.0],
      [0.78, 0.535, 0.30],
      [0.92, 0.548, 0.56],
      [1.06, 0.525, 0.80],
      [1.20, 0.485, 1.0],
    ],
    1,
  )

  const geo = new BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('aPart', new Float32BufferAttribute(parts, 1))
  geo.computeBoundingSphere()
  return geo
}

/**
 * 雙古典路燈夜間地面暖光池（aKind = 0）與拱門巴洛克石匾下方微弱洗牆暖暈（aKind = 1）
 * 合批為單一 AdditiveBlending 幾何（1 DC）。
 */
function buildWarmLightPoolsGeometry(lintelY: number): BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const kinds: number[] = []
  const idx: number[] = []

  const addGroundDisc = (cx: number, y: number, cz: number, radius: number, kindVal: number) => {
    const base = pos.length / 3
    // 4×4 細分正方形面片（Shader 內圓形高斯羽化，零方形邊）
    const seg = 4
    const stride = seg + 1
    for (let iz = 0; iz <= seg; iz++) {
      const vt = iz / seg
      const dz = (vt * 2 - 1) * radius
      for (let ix = 0; ix <= seg; ix++) {
        const ut = ix / seg
        const dx = (ut * 2 - 1) * radius
        pos.push(cx + dx, y, cz + dz)
        nor.push(0, 1, 0)
        uv.push(ut, vt)
        kinds.push(kindVal)
      }
    }
    for (let iz = 0; iz < seg; iz++) {
      const rowA = base + iz * stride
      const rowB = rowA + stride
      for (let ix = 0; ix < seg; ix++) {
        const a = rowA + ix
        const b = rowB + ix
        const c = rowB + ix + 1
        const d = rowA + ix + 1
        idx.push(a, b, d, b, c, d)
      }
    }
  }

  // 1. 兩盞古典路燈正下方暖金地面光池（y = 0.056 高於入口石板 0.042 達 14mm，杜絕 Z-fighting）
  for (const s of [-1, 1] as const) {
    addGroundDisc(s * 2.22, 0.056, GATE_Z - 0.16, 2.05, 0)
  }

  // 2. 拱門巴洛克石匾下方曲面微弱洗牆暖暈（貼合招牌拱弧，淨空 z = GATE_Z + 0.228）
  {
    const base = pos.length / 3
    const segX = 16
    const segY = 4
    const stride = segX + 1
    const w = 2.45
    const h = 1.18
    const centerY = lintelY + 2.54
    const planeZ = GATE_Z + 0.228
    for (let iy = 0; iy <= segY; iy++) {
      const vt = iy / segY
      const ly = (vt - 0.5) * h
      for (let ix = 0; ix <= segX; ix++) {
        const ut = ix / segX
        const lx = (ut - 0.5) * w
        const archY = centerY + ly - 0.115 * lx * lx
        pos.push(lx, archY, planeZ)
        nor.push(0, 0, 1)
        uv.push(ut, vt)
        kinds.push(1)
      }
    }
    for (let iy = 0; iy < segY; iy++) {
      const rowA = base + iy * stride
      const rowB = rowA + stride
      for (let ix = 0; ix < segX; ix++) {
        const a = rowA + ix
        const b = rowA + ix + 1
        const c = rowB + ix + 1
        const d = rowB + ix
        idx.push(a, b, d, b, c, d)
      }
    }
  }

  const geo = new BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('aKind', new Float32BufferAttribute(kinds, 1))
  geo.computeBoundingSphere()
  return geo
}

/** 噴泉底部柔和接觸暗影環（y = 0.008，位於石踢腳環外緣至環道內緣之間，零共面）。 */
function buildContactShadowRingGeometry(): BufferGeometry {
  const segU = 48
  const segR = 4
  const innerR = 1.58
  const outerR = 2.02
  const y = 0.008

  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const col: number[] = []
  const idx: number[] = []
  const stride = segU + 1

  for (let ir = 0; ir <= segR; ir++) {
    const rt = ir / segR
    const r = MathUtils.lerp(innerR, outerR, rt)
    // 徑向頂點色由深暖暗影自然過渡
    const shade = MathUtils.lerp(0.08, 0.24, rt)
    for (let iu = 0; iu <= segU; iu++) {
      const a = (iu / segU) * TAU
      pos.push(cos(a) * r, y, sin(a) * r)
      nor.push(0, 1, 0)
      uv.push(rt, iu / segU)
      col.push(shade * 0.9, shade * 1.0, shade * 0.92)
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
      idx.push(a, d, b, b, d, c)
    }
  }

  const geo = new BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new Float32BufferAttribute(col, 3))
  return geo
}

/** 精雕常春藤心形尖葉幾何（雙面立體微弧葉片，專供 InstancedMesh）。 */
function buildIvyLeafGeometry(): BufferGeometry {
  const shape = new Shape()
  shape.moveTo(0, -0.34)
  shape.bezierCurveTo(0.28, -0.38, 0.56, -0.14, 0.54, 0.14)
  shape.bezierCurveTo(0.52, 0.36, 0.26, 0.42, 0.18, 0.54)
  shape.quadraticCurveTo(0.08, 0.78, 0, 1.0)
  shape.quadraticCurveTo(-0.08, 0.78, -0.18, 0.54)
  shape.bezierCurveTo(-0.26, 0.42, -0.52, 0.36, -0.54, 0.14)
  shape.bezierCurveTo(-0.56, -0.14, -0.28, -0.38, 0, -0.34)
  shape.closePath()

  const geo = new ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: false,
    curveSegments: 6,
  })
  geo.translate(0, 0.34, -0.0225)
  // 沿葉身與葉寬施加優雅微拱彎曲，讓葉片立體生動
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const bendZ = -0.18 * y * y + 0.14 * abs(x)
    pos.setZ(i, z + bendZ)
  }
  geo.computeVertexNormals()
  return geo
}

/** 精雕弧形彎曲尖端羽毛幾何（供邱比特層疊雙翼使用）。 */
function buildFeatherGeometry(length: number, width: number, curveAmt: number): BufferGeometry {
  const shape = new Shape()
  shape.moveTo(0, 0)
  shape.bezierCurveTo(width * 0.48, length * 0.18, width * 0.54, length * 0.62, width * 0.18, length * 0.90)
  shape.quadraticCurveTo(0.05 * width, length * 0.98, 0, length)
  shape.quadraticCurveTo(-0.14 * width, length * 0.94, -width * 0.34, length * 0.72)
  shape.bezierCurveTo(-width * 0.44, length * 0.45, -width * 0.36, length * 0.15, 0, 0)
  shape.closePath()

  const geo = new ExtrudeGeometry(shape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.0035,
    bevelSize: 0.0035,
    bevelSegments: 2,
    curveSegments: 8,
  })
  geo.translate(0, 0, -0.004)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const t = MathUtils.clamp(y / max(length, 1e-4), 0, 1)
    // 羽片向後優雅彎弧且中軸微拱
    pos.setZ(i, z - curveAmt * t * t + 0.005 * (1 - min(1, abs(x) / max(width * 0.5, 1e-4))))
  }
  geo.computeVertexNormals()
  return geo
}

/** 計算愛心框局部點位（中心 X = 0，底尖 y = 1.72，頂拱 y = 2.86，寬 1.18 m）。 */
function sampleHeartPoint(u: number): [number, number] {
  const sx = 1.18 / 32.0
  const rawX = 16.0 * sin(u) ** 3
  const rawY = 13.0 * cos(u) - 4.2 * cos(2 * u) - 1.8 * cos(3 * u) - 0.8 * cos(4 * u)
  const sy = 1.14 / 28.02
  const y0 = 1.72 + 16.2 * sy
  return [rawX * sx, y0 + rawY * sy]
}

/** 出入口以公園原點為準，內緣沿偏心噴泉的環道切弧，整個路寬都搭入環道。 */
function buildPavingApronGeometry(yaw: number, width: number, endRadius: number): BufferGeometry {
  const fx = FOUNTAIN_X * cos(yaw) - FOUNTAIN_Z * sin(yaw)
  const fz = FOUNTAIN_X * sin(yaw) + FOUNTAIN_Z * cos(yaw)
  const joinRadius = 3.16
  const shape = new Shape()
  shape.moveTo(-width / 2, -endRadius)
  for (let i = 0; i <= 12; i++) {
    const x = width * (i / 12 - 0.5)
    const z = fz + sqrt(joinRadius ** 2 - (x - fx) ** 2)
    shape.lineTo(x, -z)
  }
  shape.lineTo(width / 2, -endRadius)
  shape.closePath()

  // 石基埋入地面，頂面保留原踏石高度，略高於村道 (0.032) 和環道 (0.025) 以免共面閃爍。
  const top = 0.042
  const base = -0.10
  const bevel = 0.008
  const geo = new ExtrudeGeometry(shape, {
    depth: top - base - bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
  })
  return geo.rotateX(-PI / 2).rotateY(yaw).translate(0, base, 0)
}

/** 建立弧形矮磚花圃石緣與蓋板幾何。 */
function buildArcFlowerBedCurb(
  innerR: number,
  outerR: number,
  height: number,
  yBottom: number,
  bevel: boolean,
): BufferGeometry {
  // 優雅柔和橢圓彎月花圃圍緣（以局部中心 (0,0) 對稱，x 略長、z 略收）
  const makeLoop = (r: number): Vector2[] => {
    const pts: Vector2[] = []
    const segs = 32
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU
      const ex = cos(a) * r * 1.12
      const ez = sin(a) * r * 0.86
      // 沿公園半徑微彎成柔和月牙弧度
      const bend = -0.09 * ex * ex
      pts.push(new Vector2(ex, ez + bend))
    }
    return pts
  }

  const outerPts = makeLoop(outerR)
  const innerPts = makeLoop(innerR).reverse()
  const shape = new Shape(outerPts)
  shape.closePath()
  const hole = new Shape(innerPts)
  hole.closePath()
  shape.holes.push(hole)

  const bt = bevel ? 0.012 : 0
  const bs = bevel ? 0.012 : 0
  const depth = max(0.01, height - bt * 2)
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel,
    bevelThickness: bt,
    bevelSize: bs,
    bevelSegments: bevel ? 2 : 1,
    curveSegments: 2,
  })
  geo.rotateX(-PI / 2)
  geo.translate(0, yBottom + bt, 0)
  return geo
}

/** 建立花圃內部微隆沃土圓餅（點序由下而上、由外而內，確保頂面法線朝 +Y）。 */
function buildFlowerBedSoil(innerR: number): BufferGeometry {
  const geo = makeLathe(
    [
      [innerR * 1.02, -0.01],
      [innerR * 1.02, 0.09],
      [innerR * 0.82, 0.132],
      [innerR * 0.45, 0.15],
      [0, 0.155],
    ],
    28,
  )
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 1.12
    const z = pos.getZ(i) * 0.86
    pos.setX(i, x)
    pos.setZ(i, z - 0.09 * x * x)
  }
  geo.computeVertexNormals()
  return geo
}

export function addCupidPark(
  parent: Object3D,
  opts: CupidParkOptions,
  pbr?: PbrLike,
): CupidParkHandle {
  const sideExitAngle = opts.sideExitAngle ?? DEFAULT_SIDE_EXIT_ANGLE

  const root = new Group()
  root.name = 'Cupid Park'
  root.position.set(opts.x, opts.y, opts.z)
  root.rotation.y = opts.yaw

  const pbrOwned = new Set<Material>()
  const ownedResources = new Set<BufferGeometry | Material | Texture | InstancedMesh>()
  let disposed = false

  const makePbrMat = (matOpts: PbrOpts): MeshStandardMaterial => {
    if (pbr) {
      const m = pbr.create(matOpts as Record<string, unknown>)
      pbrOwned.add(m)
      return m
    }
    const params: MeshStandardMaterialParameters = {}
    for (const [k, v] of Object.entries(matOpts)) {
      if (v !== undefined && STD_MAT_KEYS.has(k)) {
        ;(params as Record<string, unknown>)[k] = v
      }
    }
    const m = new MeshStandardMaterial(params)
    ownedResources.add(m)
    return m
  }

  // ============================================================================
  // 語意材質（嚴格控管總 Draw Calls <= 18）
  // ============================================================================
  const brickMat = makePbrMat({
    kind: 'cottage-brick',
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.0,
    normalScale: 0.82,
    tileScale: 1.35,
    triplanar: true,
    albedoStrength: 0.66,
    envMapIntensity: 0.64,
  })

  const carvedStoneMat = makePbrMat({
    kind: 'stone-carved',
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.0,
    normalScale: 0.48,
    tileScale: 0.9,
    triplanar: true,
    albedoStrength: 0.68,
    envMapIntensity: 0.78,
  })

  const wetStoneMat = makePbrMat({
    kind: 'stone-carved',
    vertexColors: true,
    roughness: 0.38,
    metalness: 0.04,
    normalScale: 0.58,
    tileScale: 1.35,
    triplanar: true,
    albedoStrength: 0.75,
    envMapIntensity: 0.96,
  })

  const flagstoneMat = makePbrMat({
    kind: 'stone-flagstone',
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.0,
    normalScale: 0.54,
    tileScale: 0.58,
    triplanar: true,
    albedoStrength: 0.72,
    envMapIntensity: 0.72,
  })

  const ironMat = makePbrMat({
    kind: 'forged-iron',
    vertexColors: true,
    color: 0xffffff,
    metalness: 0.78,
    roughness: 0.28,
    normalScale: 0.85,
    tileScale: 2.4,
    albedoStrength: 0.65,
    envMapIntensity: 1.0,
    triplanar: true,
  })

  const bronzeStatueMat = makePbrMat({
    kind: 'aged-brass',
    vertexColors: true,
    color: 0xffffff,
    metalness: 0.72,
    roughness: 0.34,
    normalScale: 0.72,
    tileScale: 1.7,
    albedoStrength: 0.58,
    triplanar: true,
    envMapIntensity: 0.98,
  })

  const goldBronzeMat = makePbrMat({
    kind: 'aged-brass',
    vertexColors: true,
    color: 0xffffff,
    metalness: 0.75,
    roughness: 0.3,
    normalScale: 0.72,
    tileScale: 3,
    albedoStrength: 0.58,
    envMapIntensity: 1.08,
    triplanar: true,
  })

  const woodMat = makePbrMat({
    kind: 'wood-plank',
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.0,
    normalScale: 0.38,
    tileScale: 1.05,
    triplanar: true,
    albedoStrength: 0.68,
    envMapIntensity: 0.66,
  })

  const plasterCapMat = makePbrMat({
    kind: 'mushroom-cap',
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.04,
    normalScale: 0.24,
    tileScale: 0.8,
    triplanar: true,
    albedoStrength: 0.58,
    envMapIntensity: 0.8,
  })

  const organicMat = makePbrMat({
    kind: 'ancient-moss',
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.0,
    normalScale: 0.42,
    tileScale: 1.2,
    triplanar: true,
    albedoStrength: 0.65,
    subsurface: 0.14,
    envMapIntensity: 0.58,
  })

  const ivyLeafMat = makePbrMat({
    kind: 'meadow-grass',
    color: 0xffffff,
    roughness: 0.66,
    metalness: 0.0,
    normalScale: 0.28,
    tileScale: 2.4,
    uvMapped: true,
    triplanar: false,
    albedoStrength: 0.55,
    subsurface: 0.28,
    side: DoubleSide,
    envMapIntensity: 0.65,
  })

  const { signMap, signBumpMap, cancel: cancelSignLoad } = buildParkSignTextures(() => disposed)
  ownedResources.add(signMap)
  ownedResources.add(signBumpMap)
  // 招牌 canvas 面疊 stone-carved PBR 法線/粗度（uvMapped），保留原浮雕 bump。
  const signMat = makePbrMat({
    kind: 'stone-carved',
    map: signMap,
    alphaTest: 0.32,
    roughness: 0.52,
    metalness: 0.04,
    normalScale: 0.35,
    tileScale: 2,
    normalOnly: true,
    albedoStrength: 0,
    uvMapped: true,
    triplanar: false,
    envMapIntensity: 0.78,
  })
  signMat.bumpMap = signBumpMap
  signMat.bumpScale = 0.024
  signMat.needsUpdate = true

  const lampGlowMat = new MeshStandardMaterial({
    color: 0xfff2cc,
    emissive: 0xffdf88,
    emissiveIntensity: 1.45,
    roughness: 0.22,
    metalness: 0.0,
    envMapIntensity: 0.25,
    toneMapped: false,
  })
  ownedResources.add(lampGlowMat)
  if (typeof document !== 'undefined') {
    const lampGlassTex = new TextureLoader().load(lanternGlassUrl, (loaded: Texture) => {
      if (disposed) {
        loaded.dispose()
        return
      }
      loaded.colorSpace = SRGBColorSpace
      loaded.wrapS = RepeatWrapping
      loaded.wrapT = RepeatWrapping
      loaded.needsUpdate = true
      lampGlowMat.map = loaded
      lampGlowMat.emissiveMap = loaded
      lampGlowMat.needsUpdate = true
    })
    lampGlassTex.colorSpace = SRGBColorSpace
    lampGlassTex.wrapS = RepeatWrapping
    lampGlassTex.wrapT = RepeatWrapping
    ownedResources.add(lampGlassTex)
  }

  const contactAlphaTex = buildContactShadowAlphaTexture()
  ownedResources.add(contactAlphaTex)
  const contactShadowMat = new MeshBasicMaterial({
    vertexColors: true,
    alphaMap: contactAlphaTex,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  })
  ownedResources.add(contactShadowMat)

  const DEFAULT_SUN_DIR = new Vector3(0.45, 0.78, 0.42).normalize()
  const makeWaterUniforms = () => ({
    uTime: { value: 0 },
    uNight: { value: 0 },
    uDusk: { value: 0 },
    uDread: { value: 0 },
    uFogColor: { value: new Color(0xcfe4f8) },
    uFogNear: { value: 18 },
    uFogFar: { value: 58 },
    uSunDir: { value: DEFAULT_SUN_DIR.clone() },
  })

  const waterfallMat = new ShaderMaterial({
    uniforms: makeWaterUniforms(),
    vertexShader: WATERFALL_VERTEX,
    fragmentShader: WATERFALL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })
  const foamRingMat = new ShaderMaterial({
    uniforms: makeWaterUniforms(),
    vertexShader: FOAM_RING_VERTEX,
    fragmentShader: FOAM_RING_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })
  const poolWaterMat = new ShaderMaterial({
    uniforms: makeWaterUniforms(),
    vertexShader: POOL_WATER_VERTEX,
    fragmentShader: POOL_WATER_FRAGMENT,
    transparent: true,
    depthWrite: false,
  })
  const causticsMat = new ShaderMaterial({
    uniforms: makeWaterUniforms(),
    vertexShader: CAUSTICS_VERTEX,
    fragmentShader: CAUSTICS_FRAGMENT,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })
  const splashDropsMat = new ShaderMaterial({
    uniforms: makeWaterUniforms(),
    vertexShader: SPLASH_DROPS_VERTEX,
    fragmentShader: SPLASH_DROPS_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })
  const mistHaloMat = new ShaderMaterial({
    uniforms: makeWaterUniforms(),
    vertexShader: MIST_HALO_VERTEX,
    fragmentShader: MIST_HALO_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })
  const warmLightPoolsMat = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNight: { value: 0 },
      uDusk: { value: 0 },
      uDread: { value: 0 },
      uBloom: { value: 0 },
      uFogNear: { value: 18 },
      uFogFar: { value: 58 },
    },
    vertexShader: WARM_POOL_VERTEX,
    fragmentShader: WARM_POOL_FRAGMENT,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })
  ownedResources.add(waterfallMat)
  ownedResources.add(foamRingMat)
  ownedResources.add(poolWaterMat)
  ownedResources.add(causticsMat)
  ownedResources.add(splashDropsMat)
  ownedResources.add(mistHaloMat)
  ownedResources.add(warmLightPoolsMat)

  // 各材質靜態合批桶
  const brickParts: BufferGeometry[] = []
  const carvedStoneParts: BufferGeometry[] = []
  const wetStoneParts: BufferGeometry[] = []
  const flagstoneParts: BufferGeometry[] = []
  const ironParts: BufferGeometry[] = []
  const bronzeStatueParts: BufferGeometry[] = []
  const goldBronzeParts: BufferGeometry[] = []
  const woodParts: BufferGeometry[] = []
  const plasterCapParts: BufferGeometry[] = []
  const organicParts: BufferGeometry[] = []
  const lampGlowParts: BufferGeometry[] = []

  const pushPart = (
    bucket: BufferGeometry[],
    proto: BufferGeometry,
    matrix: Matrix4 | null,
    colorHex: number,
    colorScale = 1,
    aoFn?: (x: number, y: number, z: number) => number,
    disposeProto = true,
  ) => {
    bucket.push(preparePartGeometry(proto, matrix, colorHex, colorScale, aoFn))
    if (disposeProto) proto.dispose()
  }

  // ============================================================================
  // 1. 公園核心：邱比特噴泉（中心 (0, 0, -0.2)，外半徑 ~1.72 m）
  // ============================================================================
  const fMat = makeMatrix(FOUNTAIN_X, 0, FOUNTAIN_Z)

  // 1a. 底部石踢腳環（微微下沉收邊，與接觸暗影環相接）
  const plinthRing = makeLathe(
    [
      [1.52, -0.02],
      [1.645, -0.02],
      [1.645, 0.028],
      [1.622, 0.048],
      [1.575, 0.055],
      [1.52, 0.055],
    ],
    48,
  )
  pushPart(carvedStoneParts, plinthRing, fMat, 0x4c535b, 1, (_, y) =>
    MathUtils.lerp(0.72, 1.0, smoothstep(-0.01, 0.055, y)),
  )

  // 1b. 下池 48 邊圓牆（cottage-brick，底部頂點色壓深 0.62 做真實接觸 AO）
  const lowerWall = makeLathe(
    [
      [1.36, -0.015],
      [1.58, -0.015],
      [1.58, 0.46],
      [1.36, 0.46],
      [1.36, 0.12],
    ],
    48,
  )
  pushPart(brickParts, lowerWall, fMat, 0x5a626b, 1, (_, y) => {
    const botAo = MathUtils.lerp(0.62, 1.0, smoothstep(0.0, 0.24, y))
    const topAo = MathUtils.lerp(1.0, 0.80, smoothstep(0.36, 0.46, y))
    return botAo * topAo
  })

  // 1c. 內縮深灰水泥襯環（置於 16 塊上緣石下方，14mm 暗縫絕不露空）
  const mortarRing = makeLathe(
    [
      [1.385, 0.43],
      [1.665, 0.43],
      [1.665, 0.545],
      [1.385, 0.545],
    ],
    48,
  )
  pushPart(carvedStoneParts, mortarRing, fMat, 0x4a5058, 1)

  // 1d. 上緣 16 塊統一淺灰圓潤倒角扇形梯塊（14mm 清晰等寬暗縫，徹底消滅雙色條紋）
  const copingBevelSize = 0.014
  const copingBevelThick = 0.018
  const copingGapHalf = 0.007 // 相鄰留 14 mm 暗縫
  const copingInnerR = 1.374 // 加 bevelSize 後實尺寸 1.360
  const copingOuterR = 1.706 // 加 bevelSize 後實尺寸 1.720
  const halfSector = PI / 16
  const trimIn = (copingBevelSize + copingGapHalf) / copingInnerR
  const trimOut = (copingBevelSize + copingGapHalf) / copingOuterR

  const copingShape = new Shape()
  copingShape.absarc(0, 0, copingOuterR, -halfSector + trimOut, halfSector - trimOut, false)
  copingShape.absarc(0, 0, copingInnerR, halfSector - trimIn, -halfSector + trimIn, true)
  copingShape.closePath()
  const copingProto = new ExtrudeGeometry(copingShape, {
    depth: 0.094,
    bevelEnabled: true,
    bevelThickness: copingBevelThick,
    bevelSize: copingBevelSize,
    bevelSegments: 3,
    curveSegments: 6,
  })
  copingProto.rotateX(-PI / 2)
  // 頂面高精確為 0.450 + 0.018 + 0.094 + 0.018 = 0.580 m
  copingProto.translate(0, 0.468, 0)

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * TAU
    const shade = 1 + (hash1(i * 19.37 + 4.1) * 2 - 1) * 0.035
    const m = makeMatrix(FOUNTAIN_X, 0, FOUNTAIN_Z, 0, angle, 0)
    pushPart(carvedStoneParts, copingProto, m, 0xd6dade, shade, undefined, false)
  }
  copingProto.dispose()

  // 1e. 內池底（深灰青石板，y = 0.14 m，點序由外而內確保頂面法線朝 +Y）
  const basinFloor = makeLathe(
    [
      [1.372, 0.105],
      [1.372, 0.14],
      [0, 0.14],
    ],
    48,
  )
  pushPart(flagstoneParts, basinFloor, fMat, 0x3d4b54, 1)

  // 1f. 中央雙層曲線石柱與寬闊上盆（48 邊平滑 LatheGeometry，上盆 r = 0.78 m, y = 1.48 m）
  const pedestalAndBasin = makeLathe(
    [
      [0.44, 0.11],
      [0.44, 0.24],
      [0.405, 0.28],
      [0.372, 0.36],
      [0.34, 0.48],
      [0.308, 0.58],
      [0.276, 0.70],
      [0.266, 0.81],
      [0.296, 0.92],
      [0.358, 1.02],
      [0.465, 1.12],
      [0.595, 1.205],
      [0.705, 1.275],
      [0.764, 1.325],
      [0.782, 1.385],
      [0.782, 1.446],
      [0.768, 1.472],
      [0.742, 1.48],
      [0.706, 1.464],
      [0.656, 1.382],
      [0.47, 1.334],
      [0.18, 1.322],
      [0, 1.322],
    ],
    48,
  )
  pushPart(wetStoneParts, pedestalAndBasin, fMat, 0x566068, 1, (_, y) => {
    const submerge = MathUtils.lerp(0.68, 1.0, smoothstep(0.14, 0.52, y))
    const underBowl = 1 - 0.14 * smoothstep(0.88, 1.16, y) * (1 - smoothstep(1.24, 1.36, y))
    return submerge * underBowl
  })

  // 1g. 古典捲腳金屬基座（y = 1.46..1.76）與暗銀灰鍛鐵愛心框（y = 1.72..2.86, 寬 1.18 m）
  const ironTint = 0x4b535b
  const ironPedestal = makeLathe(
    [
      [0.145, 1.34],
      [0.145, 1.48],
      [0.118, 1.505],
      [0.082, 1.555],
      [0.072, 1.62],
      [0.088, 1.685],
      [0.128, 1.73],
      [0.142, 1.745],
      [0.142, 1.762],
      [0.128, 1.765],
      [0, 1.765],
    ],
    24,
  )
  pushPart(ironParts, ironPedestal, fMat, ironTint, 1)

  // 左右對稱古典 C 形捲腳金屬支座
  for (const s of [-1, 1] as const) {
    const scrollCurve = new CatmullRomCurve3([
      new Vector3(s * 0.068, 1.715, 0),
      new Vector3(s * 0.125, 1.64, 0),
      new Vector3(s * 0.138, 1.555, 0),
      new Vector3(s * 0.182, 1.515, 0),
      new Vector3(s * 0.214, 1.548, 0),
      new Vector3(s * 0.186, 1.585, 0),
      new Vector3(s * 0.155, 1.568, 0),
    ])
    const scrollGeo = new TubeGeometry(scrollCurve, 26, 0.016, 10, false)
    pushPart(ironParts, scrollGeo, fMat, ironTint, 1)
  }

  // 鍛鐵愛心主框（r = 0.028 m，80 段平滑閉合曲線）
  const heartCurvePts: Vector3[] = []
  const heartSamples = 80
  for (let i = 0; i < heartSamples; i++) {
    const u = (i / heartSamples) * TAU
    const [hx, hy] = sampleHeartPoint(u)
    heartCurvePts.push(new Vector3(hx, hy, 0))
  }
  const heartCurve = new CatmullRomCurve3(heartCurvePts, true)
  const heartFrameGeo = new TubeGeometry(heartCurve, 80, 0.028, 14, true)
  pushPart(ironParts, heartFrameGeo, fMat, ironTint, 1)

  // 愛心框細纏繞藤絲（左右兩側螺旋環繞在鍛鐵管外側，絕不與管壁共面）
  for (const sideIdx of [0, 1]) {
    for (let strand = 0; strand < 2; strand++) {
      const vinePts: Vector3[] = []
      const steps = 36
      const uStart = sideIdx === 0 ? 0.16 : PI + 0.18
      const uEnd = sideIdx === 0 ? PI - 0.22 : TAU - 0.16
      for (let i = 0; i <= steps; i++) {
        const frac = i / steps
        const u = MathUtils.lerp(uStart, uEnd, frac)
        const [hx, hy] = sampleHeartPoint(u)
        const [nx0, ny0] = sampleHeartPoint(u + 0.02)
        const tx = nx0 - hx
        const ty = ny0 - hy
        const tLen = max(hypot(tx, ty), 1e-4)
        const px = -ty / tLen
        const py = tx / tLen
        const spiral = frac * PI * 7.5 + strand * PI + sideIdx * 1.1
        const rad = 0.032 + 0.004 * sin(frac * PI * 3)
        vinePts.push(new Vector3(hx + px * cos(spiral) * rad, hy + py * cos(spiral) * rad, sin(spiral) * rad))
      }
      const vineGeo = new TubeGeometry(new CatmullRomCurve3(vinePts), 44, 0.0062, 6, false)
      pushPart(organicParts, vineGeo, fMat, 0x355a27, 1)
    }
  }

  // 140 片愛心框常春藤葉 ＋ 兩處迎賓花圃磚緣共 96 片垂墜常春藤葉（合併單一 InstancedMesh，0 額外 DC）
  const ivyLeafProto = buildIvyLeafGeometry()
  ownedResources.add(ivyLeafProto)
  const HEART_IVY_COUNT = 140
  const BED_IVY_PER_BED = 48
  const IVY_COUNT = HEART_IVY_COUNT + CUPID_PARK_FLOWER_BEDS.length * BED_IVY_PER_BED
  const ivyMesh = new InstancedMesh(ivyLeafProto, ivyLeafMat, IVY_COUNT)
  ivyMesh.name = 'CupidHeartIvy'
  ivyMesh.castShadow = true
  ivyMesh.receiveShadow = true
  ownedResources.add(ivyMesh)

  const ivyPalette = [
    new Color(0x8bc64c), // 暖嫩綠
    new Color(0x69ac3f), // 亮草綠
    new Color(0x4c9134), // 鮮翠綠
    new Color(0x35702c), // 深翠綠
  ]
  const tmpMat = new Matrix4()
  const tmpPos = new Vector3()
  const tmpQuat = new Quaternion()
  const tmpScale = new Vector3()
  const tmpEuler = new Euler()

  for (let i = 0; i < HEART_IVY_COUNT; i++) {
    // 避開愛心最底端（u ≈ PI ± 0.24），均勻分佈於左右兩翼與上雙拱
    const halfCount = HEART_IVY_COUNT / 2
    const isRight = i < halfCount
    const localFrac = (isRight ? i : i - halfCount) / (halfCount - 1)
    const u = isRight
      ? MathUtils.lerp(0.10, PI - 0.26, localFrac)
      : MathUtils.lerp(PI + 0.26, TAU - 0.10, localFrac)

    const [hx, hy] = sampleHeartPoint(u)
    const [hx2, hy2] = sampleHeartPoint(u + 0.025)
    const tx = hx2 - hx
    const ty = hy2 - hy
    const tLen = max(hypot(tx, ty), 1e-4)
    const outX = -ty / tLen
    const outY = tx / tLen

    const h1 = hash1(i * 13.7 + 1.3)
    const h2 = hash1(i * 29.1 + 7.9)
    const h3 = hash1(i * 47.3 + 2.7)

    const wrapAngle = i * 2.399963 + h1 * 1.2
    const ringR = 0.032 + h2 * 0.024
    const lx = FOUNTAIN_X + hx + outX * cos(wrapAngle) * ringR
    const ly = hy + outY * cos(wrapAngle) * ringR
    const lz = FOUNTAIN_Z + sin(wrapAngle) * ringR

    const tangentAngle = atan2(ty, tx)
    const leafSize = 0.036 + h3 * 0.026
    tmpPos.set(lx, ly, lz)
    tmpEuler.set(
      (h1 - 0.5) * 1.15 + sin(wrapAngle) * 0.55,
      (h2 - 0.5) * 1.35 + (isRight ? 0.3 : -0.3),
      tangentAngle - PI * 0.5 + (h3 - 0.5) * 1.1,
    )
    tmpQuat.setFromEuler(tmpEuler)
    tmpScale.set(leafSize, leafSize * (1.05 + h1 * 0.28), leafSize)
    tmpMat.compose(tmpPos, tmpQuat, tmpScale)
    ivyMesh.setMatrixAt(i, tmpMat)
    ivyMesh.setColorAt(i, ivyPalette[i % ivyPalette.length])
  }
  root.add(ivyMesh)

  // ============================================================================
  // 1h. 高細分精雕古青銅包漿邱比特雕像（站姿拉弓朝 -X，高度 1.76..2.62 m）
  // ============================================================================
  const cupidBaseY = 1.76
  const cupidOrigin = makeMatrix(FOUNTAIN_X, cupidBaseY, FOUNTAIN_Z)
  const patinaVerdigris = new Color(0x46635b) // 凹槽／背光處孔雀銅綠氧化
  const patinaWarmBronze = new Color(0x8c734b) // 受光凸面暖金青銅
  const patinaColorTmp = new Color()
  const patinaSunRef = new Vector3(0.45, 0.78, 0.42).normalize()

  const pushBronzePart = (
    proto: BufferGeometry,
    matrix: Matrix4 | null,
    colorScale = 1,
    warmBias = 0,
    disposeProto = true,
  ) => {
    const geo = preparePartGeometry(proto, matrix, 0xffffff, 1)
    if (disposeProto) proto.dispose()
    const pos = geo.attributes.position
    const nor = geo.attributes.normal
    const col = geo.attributes.color
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i)
      const py = pos.getY(i)
      const pz = pos.getZ(i)
      const nx = nor.getX(i)
      const ny = nor.getY(i)
      const nz = nor.getZ(i)

      // 結合斜陽受光方向、朝上凸面法線與距雕像核心的外凸度，形成自然古銅包漿過渡
      const ndotl = nx * patinaSunRef.x + ny * patinaSunRef.y + nz * patinaSunRef.z
      const relX = px - FOUNTAIN_X
      const relY = py - cupidBaseY
      const relZ = pz - FOUNTAIN_Z
      const outness = smoothstep(0.035, 0.16, hypot(relX, relZ))
      const heightExposure = smoothstep(0.06, 0.74, relY)
      const mottle = 0.08 * sin(px * 27.0 + py * 19.0) * cos(pz * 23.0 - py * 17.0)
      const warmT = MathUtils.clamp(
        0.46 + 0.34 * ndotl + 0.20 * ny + 0.12 * outness + 0.10 * heightExposure + warmBias + mottle,
        0,
        1,
      )
      patinaColorTmp.lerpColors(patinaVerdigris, patinaWarmBronze, warmT).multiplyScalar(colorScale)
      col.setXYZ(i, patinaColorTmp.r, patinaColorTmp.g, patinaColorTmp.b)
    }
    col.needsUpdate = true
    bronzeStatueParts.push(geo)
  }

  // 軀幹與連身短袍（24 邊平滑 LatheGeometry + 有機解剖雕塑微變形）
  const torsoGeo = makeLathe(
    [
      [0, 0.245],
      [0.056, 0.252],
      [0.074, 0.278],
      [0.080, 0.312],
      [0.075, 0.352],
      [0.068, 0.392],
      [0.074, 0.435],
      [0.078, 0.472],
      [0.064, 0.502],
      [0.036, 0.518],
      [0.033, 0.562],
      [0, 0.568],
    ],
    24,
  )
  {
    const pos = torsoGeo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i)
      const y = pos.getY(i)
      let z = pos.getZ(i)
      const waistT = smoothstep(0.25, 0.52, y)
      // 柔和的嬰兒小肚腩（朝 -X 微挺）與圓潤臀部（朝 +X 微翹），微微側身姿態
      const belly = -0.016 * sin(waistT * PI) * smoothstep(0.0, -0.04, x)
      const hipCurve = 0.015 * (1 - waistT) * smoothstep(0.0, 0.04, x)
      const leanX = -0.022 * waistT + 0.018 * (1 - waistT)
      z *= 0.94 + 0.14 * smoothstep(0.38, 0.49, y)
      x = x * 0.92 + leanX + belly + hipCurve
      pos.setXYZ(i, x, y, z)
    }
    torsoGeo.computeVertexNormals()
  }
  pushBronzePart(torsoGeo, cupidOrigin, 1.0, 0.04)

  // 連身小短袍斜肩帶與腰束褶飾（凹折處略增孔雀銅綠氧化感）
  const sashCurve = new CatmullRomCurve3([
    new Vector3(-0.045, 0.492, -0.042),
    new Vector3(-0.064, 0.422, 0.008),
    new Vector3(-0.028, 0.348, 0.064),
    new Vector3(0.048, 0.338, 0.046),
    new Vector3(0.076, 0.376, -0.024),
    new Vector3(0.032, 0.468, -0.056),
  ], true)
  pushBronzePart(new TubeGeometry(sashCurve, 32, 0.011, 8, true), cupidOrigin, 0.96, -0.14)

  // 支撐腿（左腿單腳俏皮踮立，從髖部流暢收至足尖 y = 0.002）
  const standLegGeo = buildTaperedTube(
    [
      [0.004, 0.285, 0.024],
      [-0.015, 0.185, 0.020],
      [-0.002, 0.102, 0.015],
      [0.006, 0.046, 0.011],
      [-0.012, 0.012, 0.008],
    ],
    22,
    16,
    (t) => {
      if (t < 0.42) return MathUtils.lerp(0.043, 0.033, t / 0.42)
      if (t < 0.82) return MathUtils.lerp(0.033, 0.022, (t - 0.42) / 0.4)
      return MathUtils.lerp(0.022, 0.018, (t - 0.82) / 0.18)
    },
    true,
    true,
  )
  pushBronzePart(standLegGeo, cupidOrigin, 1.0, -0.06)

  // 支撐足掌
  const standFoot = buildTaperedTube(
    [
      [0.014, 0.018, 0.011],
      [-0.010, 0.012, 0.008],
      [-0.038, 0.014, 0.006],
    ],
    10,
    12,
    (t) => MathUtils.lerp(0.021, 0.015, t),
    true,
    true,
  )
  pushBronzePart(standFoot, cupidOrigin, 0.96, -0.18)

  // 後翹腿（右腿俏皮向後彎膝上翹！）
  const kickLegGeo = buildTaperedTube(
    [
      [0.028, 0.280, -0.024],
      [0.088, 0.205, -0.032],
      [0.125, 0.172, -0.038],
      [0.168, 0.206, -0.042],
      [0.202, 0.228, -0.045],
    ],
    24,
    16,
    (t) => {
      if (t < 0.45) return MathUtils.lerp(0.042, 0.031, t / 0.45)
      return MathUtils.lerp(0.031, 0.020, (t - 0.45) / 0.55)
    },
    true,
    true,
  )
  pushBronzePart(kickLegGeo, cupidOrigin, 1.0, -0.04)

  // 後翹可愛小腳掌
  const kickFoot = buildTaperedTube(
    [
      [0.198, 0.226, -0.045],
      [0.222, 0.214, -0.046],
      [0.240, 0.194, -0.046],
    ],
    10,
    12,
    (t) => MathUtils.lerp(0.019, 0.013, t),
    true,
    true,
  )
  pushBronzePart(kickFoot, cupidOrigin, 0.96, -0.10)

  // 持弓手臂（左前臂前伸握弓）與拉弦手臂（右臂彎肘拉弦至頰前）
  const gripPt: readonly [number, number, number] = [-0.268, 0.498, -0.008]
  const drawPt: readonly [number, number, number] = [-0.078, 0.502, 0.036]

  const leftArmGeo = buildTaperedTube(
    [
      [-0.018, 0.478, -0.056],
      [-0.105, 0.472, -0.044],
      [-0.188, 0.484, -0.024],
      gripPt,
    ],
    20,
    16,
    (t) => MathUtils.lerp(0.031, 0.019, t),
    true,
    true,
  )
  pushBronzePart(leftArmGeo, cupidOrigin, 1.0, 0.05)

  const rightArmGeo = buildTaperedTube(
    [
      [0.012, 0.476, 0.060],
      [0.076, 0.486, 0.095],
      [0.028, 0.505, 0.088],
      drawPt,
    ],
    22,
    16,
    (t) => MathUtils.lerp(0.031, 0.019, t),
    true,
    true,
  )
  pushBronzePart(rightArmGeo, cupidOrigin, 1.0, 0.06)

  // 圓潤小手掌（16 邊小平滑橢球，無粗糙球塊）
  const handProto = makeLathe(
    [
      [0, -0.024],
      [0.018, -0.020],
      [0.025, -0.004],
      [0.024, 0.012],
      [0.015, 0.023],
      [0, 0.026],
    ],
    16,
  )
  for (const hp of [gripPt, drawPt]) {
    const hm = makeMatrix(FOUNTAIN_X + hp[0], cupidBaseY + hp[1], FOUNTAIN_Z + hp[2], 0, 0, PI * 0.5)
    pushBronzePart(handProto, hm, 1.03, 0.12, false)
  }
  handProto.dispose()

  // 豐滿圓潤嬰兒頭顱（32 邊高細分平滑 LatheGeometry + 臉頰／柔和眉弓／眼窩／小下巴雕塑）
  const headCx = -0.026
  const headCy = 0.674
  const headCz = 0.002
  const headYaw = -PI * 0.5 + 0.24 // 面向 -X 射箭方向，微微轉頭朝外更具立體神韻
  const headMatrix = makeMatrix(FOUNTAIN_X + headCx, cupidBaseY + headCy, FOUNTAIN_Z + headCz, 0.06, headYaw, 0)

  const headGeo = makeLathe(
    [
      [0, -0.106],
      [0.042, -0.101],
      [0.078, -0.082],
      [0.098, -0.056],
      [0.106, -0.026],
      [0.109, -0.002],
      [0.108, 0.016],
      [0.107, 0.036],
      [0.102, 0.056],
      [0.093, 0.076],
      [0.068, 0.101],
      [0.034, 0.112],
      [0, 0.115],
    ],
    32,
  )
  {
    const pos = headGeo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i)
      let y = pos.getY(i)
      let z = pos.getZ(i)
      // 局部 +Z 為臉部正面：豐滿嘟嘟臉頰、柔和弧形眉弓、立體眼窩與微垂眼瞼、柔和小下巴
      if (z > 0) {
        const frontMask = smoothstep(0.035, 0.095, z)
        const ax = abs(x)

        const cheekMask = smoothstep(0.02, 0.09, z) * (1 - smoothstep(-0.07, 0.04, abs(y + 0.028)))
        const cheekOut = smoothstep(0.015, 0.075, ax) * (1 - smoothstep(0.075, 0.11, ax))
        z += cheekMask * cheekOut * 0.014
        x += Math.sign(x) * cheekMask * cheekOut * 0.008

        // 柔和對稱眼窩內凹 + 溫柔微隆眼瞼輪廓（提升近拍神韻）
        const eyeDx = (ax - 0.036) / 0.021
        const eyeDy = (y - 0.010) / 0.016
        const eyeSocket = Math.exp(-(eyeDx * eyeDx + eyeDy * eyeDy))
        const lidDx = (ax - 0.035) / 0.011
        const lidDy = (y - 0.007) / 0.009
        const eyeLid = Math.exp(-(lidDx * lidDx + lidDy * lidDy))
        z += frontMask * (-eyeSocket * 0.0115 + eyeLid * 0.0052)

        // 弧形柔和眉弓隆起與鼻梁山根過渡
        const browCurveY = 0.030 - 0.006 * ((ax - 0.034) / 0.030) ** 2
        const browDx = (ax - 0.036) / 0.026
        const browDy = (y - browCurveY) / 0.011
        const browArch = Math.exp(-(browDx * browDx + browDy * browDy))
        const bridge = Math.exp(-((ax / 0.013) ** 2 + ((y - 0.006) / 0.018) ** 2))
        z += frontMask * (browArch * 0.0092 + bridge * 0.0042)
        y += frontMask * browArch * 0.0018

        // 微微收尖的小下巴
        const chin = smoothstep(-0.055, -0.10, y) * smoothstep(0.02, 0.08, z)
        z += chin * 0.008
      } else {
        // 飽滿後腦勺
        z *= 1.06
      }
      pos.setXYZ(i, x, y, z)
    }
    headGeo.computeVertexNormals()
  }
  pushBronzePart(headGeo, headMatrix, 1.04, 0.14)

  // 可愛小圓鼻、微微笑小唇與雙耳（均在頭顱局部座標內，+Z 為正面）
  const noseGeo = makeLathe(
    [
      [0, -0.014],
      [0.013, -0.010],
      [0.016, 0.0],
      [0.012, 0.011],
      [0, 0.015],
    ],
    14,
  )
  const noseMat = headMatrix.clone().multiply(makeMatrix(0, -0.016, 0.111, 0.15, 0, 0, 1.05, 0.92, 1.15))
  pushBronzePart(noseGeo, noseMat, 1.06, 0.24)

  const lipGeo = buildTaperedTube(
    [
      [-0.020, -0.048, 0.098],
      [0, -0.052, 0.106],
      [0.020, -0.048, 0.098],
    ],
    10,
    10,
    (t) => 0.0055 + 0.003 * sin(t * PI),
    true,
    true,
  )
  pushBronzePart(lipGeo, headMatrix, 0.98, 0.08)

  const earProto = makeLathe(
    [
      [0, -0.020],
      [0.016, -0.014],
      [0.020, 0.0],
      [0.015, 0.015],
      [0, 0.020],
    ],
    12,
  )
  for (const s of [-1, 1] as const) {
    const em = headMatrix.clone().multiply(makeMatrix(s * 0.104, -0.012, -0.008, 0, 0, -s * 0.18, 0.55, 1.0, 0.85))
    pushBronzePart(earProto, em, 0.98, -0.05, false)
  }
  earProto.dispose()

  // 28 顆錯落小圓捲髮團（包覆頭頂、額前瀏海與後腦勺，還原可愛蓬鬆小捲毛）
  const curlProto = makeLathe(
    [
      [0, -0.044],
      [0.028, -0.038],
      [0.043, -0.014],
      [0.045, 0.012],
      [0.034, 0.034],
      [0.016, 0.044],
      [0, 0.047],
    ],
    14,
  )
  const curlSpecs: readonly (readonly [number, number, number, number])[] = [
    // 頭頂冠部（高點在局部 y ≈ 0.138 → 世界 y ≈ 2.61 m）
    [0.0, 0.128, 0.008, 1.16],
    [0.052, 0.118, 0.028, 1.06],
    [-0.052, 0.118, 0.028, 1.06],
    [0.0, 0.116, -0.058, 1.12],
    [0.066, 0.104, -0.042, 1.02],
    [-0.066, 0.104, -0.042, 1.02],
    // 額前蓬鬆捲瀏海（露可愛圓額頭）
    [0.0, 0.094, 0.078, 1.08],
    [0.048, 0.088, 0.078, 0.98],
    [-0.048, 0.088, 0.078, 0.98],
    [0.086, 0.066, 0.056, 0.94],
    [-0.086, 0.066, 0.056, 0.94],
    // 兩側蓬鬆側捲與鬢角
    [0.106, 0.052, 0.004, 1.02],
    [-0.106, 0.052, 0.004, 1.02],
    [0.108, 0.012, -0.032, 0.96],
    [-0.108, 0.012, -0.032, 0.96],
    [0.098, 0.028, 0.042, 0.86],
    [-0.098, 0.028, 0.042, 0.86],
    // 後腦勺飽滿層疊捲毛
    [0.0, 0.078, -0.104, 1.14],
    [0.056, 0.066, -0.094, 1.04],
    [-0.056, 0.066, -0.094, 1.04],
    [0.094, 0.044, -0.074, 0.98],
    [-0.094, 0.044, -0.074, 0.98],
    [0.0, 0.026, -0.118, 1.10],
    [0.054, 0.018, -0.106, 1.00],
    [-0.054, 0.018, -0.106, 1.00],
    // 後頸下方收尾捲毛
    [0.0, -0.028, -0.106, 0.96],
    [0.056, -0.030, -0.088, 0.88],
    [-0.056, -0.030, -0.088, 0.88],
  ]
  for (let i = 0; i < curlSpecs.length; i++) {
    const [cx, cy, cz, sc] = curlSpecs[i]
    const h = hash1(i * 17.3 + 5.1)
    const shade = 0.94 + h * 0.12
    const cm = headMatrix.clone().multiply(
      makeMatrix(cx, cy, cz, h * 0.6, i * 0.5, (h - 0.5) * 0.5, sc, sc * 0.92, sc * 1.04),
    )
    // 頭頂捲髮受光偏暖金、後腦與髮縫偏孔雀銅綠氧化
    pushBronzePart(curlProto, cm, shade, cy > 0.06 ? 0.08 : -0.12, false)
  }
  curlProto.dispose()

  // 層疊羽毛雙翼（左右各 8 片，共 16 片弧形彎曲尖端 ExtrudeGeometry 羽毛）
  for (const s of [-1, 1] as const) {
    const wingRoot = makeMatrix(
      FOUNTAIN_X + 0.052,
      cupidBaseY + 0.455,
      FOUNTAIN_Z + s * 0.042,
      s * 0.28,
      -s * 0.42,
      -0.38,
    )
    // 上層主飛羽：5 片優雅展開扇形羽弧（羽尖暖金光澤）
    for (let i = 0; i < 5; i++) {
      const len = 0.215 - i * 0.024
      const wid = 0.044 - i * 0.0035
      const featherGeo = buildFeatherGeometry(len, wid, 0.026 - i * 0.003)
      const fm = wingRoot.clone().multiply(
        makeMatrix(
          0.012 + i * 0.008,
          0.010 - i * 0.018,
          s * (0.008 + i * 0.004),
          s * (0.12 - i * 0.05),
          s * (0.20 + i * 0.07),
          -0.55 - i * 0.24,
        ),
      )
      pushBronzePart(featherGeo, fm, 1.05 - i * 0.025, 0.08 - i * 0.04)
    }
    // 下層覆羽：3 片錯落覆蓋於外側翼根（疊縫氧化銅綠層次）
    for (let i = 0; i < 3; i++) {
      const len = 0.128 - i * 0.018
      const wid = 0.038 - i * 0.003
      const covertGeo = buildFeatherGeometry(len, wid, 0.016)
      const fm = wingRoot.clone().multiply(
        makeMatrix(
          0.016 + i * 0.008,
          0.002 - i * 0.016,
          s * (0.022 + i * 0.004),
          s * (0.18 - i * 0.04),
          s * (0.28 + i * 0.06),
          -0.68 - i * 0.26,
        ),
      )
      pushBronzePart(covertGeo, fm, 0.96 + i * 0.02, -0.16)
    }
  }

  // 優雅反曲長弓＋細弦＋愛心羽箭（暖金青銅 0x9c824e）
  const bowColor = 0x9c824e
  const bowTop: readonly [number, number, number] = [-0.282, 0.725, -0.008]
  const bowBot: readonly [number, number, number] = [-0.282, 0.272, -0.008]
  const recurveBowGeo = buildTaperedTube(
    [
      bowBot,
      [-0.245, 0.314, -0.008],
      [-0.290, 0.400, -0.008],
      gripPt,
      [-0.290, 0.596, -0.008],
      [-0.245, 0.682, -0.008],
      bowTop,
    ],
    36,
    12,
    (t) => 0.0075 + 0.0065 * sin(t * PI),
    true,
    true,
  )
  pushPart(goldBronzeParts, recurveBowGeo, cupidOrigin, bowColor, 1)

  // 緊繃細弓弦（上下兩段接至拉弦手 drawPt）
  pushPart(goldBronzeParts, buildRodBetween(bowTop, drawPt, 0.0032, 0.0032, 8), cupidOrigin, 0xc9b17b, 1)
  pushPart(goldBronzeParts, buildRodBetween(bowBot, drawPt, 0.0032, 0.0032, 8), cupidOrigin, 0xc9b17b, 1)

  // 箭桿、3 片尾羽與愛心箭頭（精確由拉弦手瞄準 -X 射出）
  const arrowTip: readonly [number, number, number] = [-0.432, 0.500, -0.018]
  const arrowTail: readonly [number, number, number] = [-0.056, 0.502, 0.040]
  pushPart(goldBronzeParts, buildRodBetween(arrowTail, arrowTip, 0.0055, 0.0048, 10), cupidOrigin, 0xb89a5c, 1)

  // 愛心箭頭（對標圖 3 邱比特愛心之箭）
  const miniHeartPts: Vector2[] = []
  for (let i = 0; i < 24; i++) {
    const u = (i / 24) * TAU
    const hx = 16 * sin(u) ** 3 * 0.0018
    const hy = (13 * cos(u) - 5 * cos(2 * u) - 2 * cos(3 * u) - cos(4 * u) + 17) * 0.0018
    miniHeartPts.push(new Vector2(hx, hy))
  }
  const arrowHeadGeo = new ExtrudeGeometry(new Shape(miniHeartPts), {
    depth: 0.010,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
  })
  arrowHeadGeo.translate(0, -0.022, -0.005)
  const arrowYaw = atan2(arrowTip[2] - arrowTail[2], arrowTip[0] - arrowTail[0])
  const arrowHeadMat = makeMatrix(
    FOUNTAIN_X + arrowTip[0],
    cupidBaseY + arrowTip[1],
    FOUNTAIN_Z + arrowTip[2],
    0,
    -arrowYaw,
    -PI * 0.5,
  )
  pushPart(goldBronzeParts, arrowHeadGeo, arrowHeadMat, 0xc8a968, 1)

  // 箭尾 3 片小羽片
  const fletchProto = new RoundedBoxGeometry(0.044, 0.016, 0.003, 1, 0.001)
  for (let f = 0; f < 3; f++) {
    const fm = makeMatrix(
      FOUNTAIN_X + arrowTail[0] - 0.022,
      cupidBaseY + arrowTail[1],
      FOUNTAIN_Z + arrowTail[2] - 0.004,
      (f / 3) * TAU,
      -arrowYaw,
      0,
    )
    pushPart(goldBronzeParts, fletchProto, fm, 0xb99d62, 1, undefined, false)
  }
  fletchProto.dispose()

  // ============================================================================
  // 2. 邱比特公園拱門（(0, 0, +4.4) 朝 +Z）＋鍛鐵敞開雙門＋兩盞復古暖金路燈
  // ============================================================================

  // 2a. 雙側石柱：雙階倒角 cottage-brick 柱座 + 4 節 24 邊鼓腹圓潤石柱 + 倒角柱頭
  const pillarBaseProto = makeLathe(
    [
      [0, -0.03],
      [0.39, -0.03],
      [0.398, 0.0],
      [0.398, 0.165],
      [0.386, 0.188],
      [0.362, 0.200],
      [0.354, 0.208],
      [0.354, 0.318],
      [0.342, 0.338],
      [0.322, 0.348],
      [0, 0.348],
    ],
    24,
  )
  const pillarCapProto = makeLathe(
    [
      [0, 0],
      [0.275, 0],
      [0.292, 0.018],
      [0.292, 0.068],
      [0.318, 0.095],
      [0.334, 0.115],
      [0.334, 0.172],
      [0.320, 0.188],
      [0.300, 0.195],
      [0, 0.195],
    ],
    24,
  )
  const pillarDrumProtos = Array.from({ length: 4 }, (_, i) => {
    const rBot = 0.322 - i * 0.014
    const rTop = rBot - 0.013
    const rMid = (rBot + rTop) * 0.5 + 0.012
    const hh = 0.294
    return makeLathe(
      [
        [0, -hh],
        [rBot - 0.028, -hh],
        [rBot - 0.008, -hh + 0.010],
        [rBot + 0.004, -hh + 0.034],
        [rBot + 0.008, -hh + 0.085],
        [rMid, 0],
        [rTop + 0.008, hh - 0.085],
        [rTop + 0.004, hh - 0.034],
        [rTop - 0.008, hh - 0.010],
        [rTop - 0.028, hh],
        [0, hh],
      ],
      24,
    )
  })

  for (const s of [-1, 1] as const) {
    const px = s * 1.56
    pushPart(brickParts, pillarBaseProto, makeMatrix(px, 0, GATE_Z), 0x868c94, 1, (_, y) =>
      MathUtils.lerp(0.68, 1.0, smoothstep(0.0, 0.22, y)),
      false,
    )
    for (let i = 0; i < 4; i++) {
      const cy = 0.348 + 0.294 + i * 0.588
      const shade = 0.965 + (i % 2 ? 0.035 : -0.02)
      pushPart(
        carvedStoneParts,
        pillarDrumProtos[i],
        makeMatrix(px, cy, GATE_Z, 0, i * 0.37 + (s > 0 ? 0.2 : 0), 0),
        0xcfd3d7,
        shade,
        (_, y) => {
          const dy = abs(y - cy) / 0.294
          return MathUtils.lerp(1.0, 0.84, smoothstep(0.82, 1.0, dy))
        },
        false,
      )
    }
    pushPart(carvedStoneParts, pillarCapProto, makeMatrix(px, 2.70, GATE_Z), 0xc9cdd2, 1, undefined, false)
  }
  pillarBaseProto.dispose()
  pillarCapProto.dispose()
  for (const g of pillarDrumProtos) g.dispose()

  // 2b. 弧形石額（ExtrudeGeometry bevelSegments: 3）＋正反凸框飾條＋頂端古典三葉雕飾
  const lintelY = 0.80
  const plaqueShape = new Shape()
  plaqueShape.moveTo(-1.82, 1.94)
  plaqueShape.quadraticCurveTo(0, 2.66, 1.82, 1.94)
  plaqueShape.lineTo(1.94, 2.62)
  plaqueShape.quadraticCurveTo(0, 3.48, -1.94, 2.62)
  plaqueShape.closePath()
  // 石額正面精確 z = -0.15 + 0.30 + 0.042 = +0.192；字牌置於 z = +0.203（淨空 11 mm，0 Z-fighting！）
  const lintelGeo = new ExtrudeGeometry(plaqueShape, {
    depth: 0.30,
    bevelEnabled: true,
    bevelThickness: 0.042,
    bevelSize: 0.045,
    bevelSegments: 3,
    curveSegments: 24,
  })
  pushPart(carvedStoneParts, lintelGeo, makeMatrix(0, lintelY, GATE_Z - 0.15), 0xd2d6da, 1)

  // 石額正面與背面上下弧框飾條（緊貼 z = ±0.196）
  for (const faceSign of [-1, 1] as const) {
    for (const upper of [false, true]) {
      const pts: Vector3[] = []
      for (let i = 0; i <= 20; i++) {
        const t = (i - 10) / 10
        const x = (upper ? 1.89 : 1.78) * t
        const y = lintelY + (upper ? 3.015 - 0.42 * t * t : 2.33 - 0.35 * t * t)
        pts.push(new Vector3(x, y, GATE_Z + faceSign * 0.196))
      }
      pushPart(
        carvedStoneParts,
        new TubeGeometry(new CatmullRomCurve3(pts), 28, 0.032, 10, false),
        null,
        0xe0e3e7,
        1,
      )
    }
  }

  // 頂端古典三葉雕飾（百合花形中葉＋左右兩側斜展圓葉＋倒角小座）
  const crestBaseGeo = makeLathe(
    [
      [0, 0],
      [0.24, 0],
      [0.255, 0.024],
      [0.24, 0.056],
      [0.205, 0.082],
      [0.185, 0.105],
      [0, 0.105],
    ],
    24,
  )
  pushPart(carvedStoneParts, crestBaseGeo, makeMatrix(0, lintelY + 3.03, GATE_Z), 0xc4c8ce, 1)

  const buildCrestPetal = (w: number, h: number): BufferGeometry => {
    const s = new Shape()
    s.moveTo(0, 0)
    s.bezierCurveTo(w, h * 0.18, w * 0.92, h * 0.68, 0, h)
    s.bezierCurveTo(-w * 0.92, h * 0.68, -w, h * 0.18, 0, 0)
    s.closePath()
    const g = new ExtrudeGeometry(s, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.018,
      bevelSegments: 2,
      curveSegments: 12,
    })
    g.translate(0, 0, -0.045)
    return g
  }
  pushPart(carvedStoneParts, buildCrestPetal(0.135, 0.34), makeMatrix(0, lintelY + 3.10, GATE_Z), 0xd8dce0, 1)
  for (const s of [-1, 1] as const) {
    pushPart(
      carvedStoneParts,
      buildCrestPetal(0.105, 0.25),
      makeMatrix(s * 0.145, lintelY + 3.07, GATE_Z, 0, 0, -s * 0.68),
      0xd2d6da,
      1,
    )
  }

  // 2c. 高解析浮雕「邱比特公園 / Henesys Park」曲面字牌（z = +0.203，與石額正面淨空 11 mm）
  const signGeo = new PlaneGeometry(1.98, 0.64, 36, 4)
  {
    const pos = signGeo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      pos.setY(i, y - 0.115 * x * x)
    }
    signGeo.computeVertexNormals()
  }
  ownedResources.add(signGeo)
  const signMesh = new Mesh(signGeo, signMat)
  signMesh.name = 'CupidParkSign'
  signMesh.position.set(0, lintelY + 2.665, GATE_Z + 0.203)
  signMesh.castShadow = false
  signMesh.receiveShadow = true
  root.add(signMesh)

  // 2d. 鍛鐵雙開門（前移至 GATE_Z + 0.31 避開石柱交疊，向外敞開 1.42 rad，淨通道寬 > 2.11 m）
  const gateRailProto = new RoundedBoxGeometry(1.18, 0.042, 0.042, 2, 0.008)
  const hingeCollarProto = new CylinderGeometry(0.036, 0.036, 0.075, 14)
  const hingeArmProto = new RoundedBoxGeometry(0.046, 0.048, 0.28, 1, 0.008)
  const finialProto = makeLathe(
    [
      [0, -0.02],
      [0.022, -0.015],
      [0.032, 0.008],
      [0.025, 0.032],
      [0.012, 0.056],
      [0, 0.072],
    ],
    12,
  )

  for (const s of [-1, 1] as const) {
    // s = +1 右扇鉸鏈在 +1.26, GATE_Z+0.31，轉 +1.42 rad 向 +Z（門外）敞開，零穿石柱；s = -1 左扇對稱
    const leafMat = makeMatrix(s * 1.26, 0, GATE_Z + 0.31, 0, s * 1.42, 0)
    const topPts: Vector3[] = []
    for (let i = 0; i < 6; i++) {
      const px = -s * i * 0.228
      const h = 1.90 + 0.42 * sin((i / 5) * PI * 0.5)
      topPts.push(new Vector3(px, h, 0))
      const barR = i === 0 || i === 5 ? 0.025 : 0.019
      const barGeo = buildRodBetween([px, 0.12, 0], [px, h, 0], barR, barR, 12)
      pushPart(ironParts, barGeo, leafMat, ironTint, i === 0 ? 0.92 : 1.04)
      pushPart(ironParts, finialProto, leafMat.clone().multiply(makeMatrix(px, h + 0.018, 0)), ironTint, 0.95, undefined, false)
    }
    // 弧頂鍛鐵橫欄
    pushPart(ironParts, new TubeGeometry(new CatmullRomCurve3(topPts), 24, 0.025, 10, false), leafMat, ironTint, 0.9)
    // 中下兩道圓角橫欄
    for (const ry of [0.145, 0.445, 1.48]) {
      pushPart(ironParts, gateRailProto, leafMat.clone().multiply(makeMatrix(-s * 0.57, ry, 0)), ironTint, 0.92, undefined, false)
    }
    // 下排 5 組古典捲花鍛鐵圓環
    for (let i = 0; i < 5; i++) {
      const cx = -s * (0.114 + i * 0.228)
      const ringPts: Vector3[] = []
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU
        ringPts.push(new Vector3(cx + cos(a) * 0.096, 0.295 + sin(a) * 0.112, 0))
      }
      pushPart(ironParts, new TubeGeometry(new CatmullRomCurve3(ringPts, true), 20, 0.012, 8, true), leafMat, ironTint, 1.06)
    }
    // 鉸鏈柱雙套環與水平承重鐵臂（自石柱穩固外伸承接前移門扇）
    for (const hy of [0.46, 1.62]) {
      pushPart(ironParts, hingeCollarProto, leafMat.clone().multiply(makeMatrix(s * 0.03, hy, 0)), ironTint, 0.85, undefined, false)
      pushPart(ironParts, hingeArmProto, makeMatrix(s * 1.28, hy, GATE_Z + 0.17, 0, 0, 0), ironTint, 0.82, undefined, false)
    }
  }
  gateRailProto.dispose()
  hingeCollarProto.dispose()
  hingeArmProto.dispose()
  finialProto.dispose()

  // 2e. 拱門左右兩盞復古暖金玻璃路燈（高細分鍛鐵柱＋暖金燈罩＋倒角暖杏燈帽）
  const lampBaseProto = makeLathe(
    [
      [0, -0.02],
      [0.145, -0.02],
      [0.152, 0.012],
      [0.152, 0.095],
      [0.138, 0.125],
      [0.106, 0.152],
      [0.096, 0.265],
      [0.082, 0.315],
      [0.062, 0.378],
      [0.048, 0.41],
      [0, 0.41],
    ],
    24,
  )
  const lampPostProto = makeLathe(
    [
      [0.046, 0.39],
      [0.038, 1.85],
      [0.032, 3.38],
      [0.056, 3.44],
      [0.108, 3.51],
      [0.128, 3.54],
      [0.085, 3.56],
      [0, 3.56],
    ],
    18,
  )
  const lampGlobeProto = makeLathe(
    [
      [0, 3.53],
      [0.102, 3.55],
      [0.175, 3.63],
      [0.212, 3.74],
      [0.206, 3.84],
      [0.162, 3.91],
      [0, 3.93],
    ],
    24,
  )
  const lampCapProto = makeLathe(
    [
      [0, 3.89],
      [0.165, 3.89],
      [0.275, 3.885],
      [0.302, 3.902],
      [0.296, 3.938],
      [0.258, 3.982],
      [0.190, 4.035],
      [0.116, 4.095],
      [0.058, 4.155],
      [0.026, 4.185],
      [0, 4.195],
    ],
    24,
  )
  const lampFinialProto = makeLathe(
    [
      [0, 4.18],
      [0.032, 4.195],
      [0.046, 4.222],
      [0.036, 4.252],
      [0, 4.268],
    ],
    16,
  )

  for (const s of [-1, 1] as const) {
    const lm = makeMatrix(s * 2.22, 0, GATE_Z - 0.16)
    pushPart(ironParts, lampBaseProto, lm, ironTint, 0.94, undefined, false)
    pushPart(ironParts, lampPostProto, lm, 0x5c646e, 1, undefined, false)
    pushPart(lampGlowParts, lampGlobeProto, lm, 0xfff2cc, 1, undefined, false)
    pushPart(plasterCapParts, lampCapProto, lm, 0xf2ba7c, 1, undefined, false)
    pushPart(goldBronzeParts, lampFinialProto, lm, 0xd8a852, 1, undefined, false)
  }
  lampBaseProto.dispose()
  lampPostProto.dispose()
  lampGlobeProto.dispose()
  lampCapProto.dispose()
  lampFinialProto.dispose()

  // ============================================================================
  // 3. 環形石板步道＋出入口石板路＋長椅＋弧形矮花圃＋外圈低矮白色木柵欄
  // ============================================================================

  // 3a. 圍繞噴泉一圈（r ∈ [2.05, 3.25]）平滑圓環石板步道（暖沙石調 0xd8cec0 與村道無縫融合）
  const ringWalkGeo = makeLathe(
    [
      [3.265, -0.016],
      [3.245, 0.018],
      [3.215, 0.025],
      [2.085, 0.025],
      [2.055, 0.018],
      [2.035, -0.016],
    ],
    64,
  )
  pushPart(flagstoneParts, ringWalkGeo, fMat, 0xd8cec0, 1, (x, _, z) => {
    const r = hypot(x - FOUNTAIN_X, z - FOUNTAIN_Z)
    const edgeFade = min(smoothstep(2.035, 2.15, r), 1 - smoothstep(3.15, 3.265, r))
    return MathUtils.lerp(0.88, 1.0, edgeFade)
  })

  // 3b–c. 正門與側出口沿用環道暖沙石材，穿過開口並無縫搭接村道。
  pushPart(flagstoneParts, buildPavingApronGeometry(0, 2.4, 5.5), null, 0xd8cec0)
  pushPart(flagstoneParts, buildPavingApronGeometry(sideExitAngle, 2.2, 5.4), null, 0xd8cec0)

  // 3d. 4 張實尺寸圓角深胡桃木長椅＋鍛鐵捲腳（分佈在環道外側 r ≈ 3.75 m，智慧避讓拱門與側出口）
  const seatPlankProto = new RoundedBoxGeometry(1.42, 0.052, 0.132, 2, 0.012)
  const backPlankProto = new RoundedBoxGeometry(1.42, 0.098, 0.044, 2, 0.010)
  const crossTieProto = new RoundedBoxGeometry(1.16, 0.028, 0.028, 1, 0.006)

  // 單側鍛鐵捲腳與扶手結構原型（以長椅局部 X = 0 建構，左右鏡射複用）
  const buildBenchIronFrame = (): BufferGeometry => {
    const segs: BufferGeometry[] = []
    // 前腿下捲腳 → 座撐 → 後傾靠背立柱
    const mainArc = new CatmullRomCurve3([
      new Vector3(0, 0.015, 0.24),
      new Vector3(0, 0.12, 0.20),
      new Vector3(0, 0.34, 0.19),
      new Vector3(0, 0.345, -0.17),
      new Vector3(0, 0.58, -0.225),
      new Vector3(0, 0.80, -0.275),
    ])
    segs.push(preparePartGeometry(new TubeGeometry(mainArc, 28, 0.022, 10, false), null, 0xffffff))
    // 後腿下捲腳
    const rearLeg = new CatmullRomCurve3([
      new Vector3(0, 0.34, -0.16),
      new Vector3(0, 0.16, -0.19),
      new Vector3(0, 0.015, -0.24),
    ])
    segs.push(preparePartGeometry(new TubeGeometry(rearLeg, 14, 0.021, 10, false), null, 0xffffff))
    // 優雅圓弧鍛鐵扶手
    const armRest = new CatmullRomCurve3([
      new Vector3(0, 0.35, 0.18),
      new Vector3(0, 0.50, 0.21),
      new Vector3(0, 0.555, 0.04),
      new Vector3(0, 0.54, -0.19),
    ])
    segs.push(preparePartGeometry(new TubeGeometry(armRest, 20, 0.016, 8, false), null, 0xffffff))
    // 座下小捲渦支撐裝飾
    const scrollBrace = new CatmullRomCurve3([
      new Vector3(0, 0.17, 0.195),
      new Vector3(0, 0.25, 0.04),
      new Vector3(0, 0.21, -0.09),
      new Vector3(0, 0.31, -0.14),
    ])
    segs.push(preparePartGeometry(new TubeGeometry(scrollBrace, 16, 0.012, 8, false), null, 0xffffff))
    return mergeAndDisposeParts(segs)
  }
  const benchFrameProto = buildBenchIronFrame()

  const rawBenchAngles = [1.04, 1.98, 2.92, -1.04]
  const benchAngles = rawBenchAngles.map((ang) => {
    let a = ang
    if (abs(wrapAngleDiff(a, sideExitAngle)) < 0.55) {
      const sign = wrapAngleDiff(a, sideExitAngle) >= 0 ? 1 : -1
      a = sideExitAngle + sign * 0.58
    }
    if (abs(wrapAngleDiff(a, 0)) < 0.60) {
      a = a >= 0 ? 0.72 : -0.72
    }
    return a
  })

  for (const ang of benchAngles) {
    const bx = FOUNTAIN_X + sin(ang) * 3.75
    const bz = FOUNTAIN_Z + cos(ang) * 3.75
    // 面向噴泉中心
    const benchMat = makeMatrix(bx, 0, bz, 0, ang + PI, 0)

    for (const side of [-1, 1] as const) {
      pushPart(ironParts, benchFrameProto, benchMat.clone().multiply(makeMatrix(side * 0.55, 0, 0)), ironTint, 0.94, undefined, false)
    }
    pushPart(ironParts, crossTieProto, benchMat.clone().multiply(makeMatrix(0, 0.22, -0.02)), ironTint, 0.9, undefined, false)

    // 3 條圓角深胡桃木座板
    for (let i = 0; i < 3; i++) {
      const sz = (i - 1) * 0.148
      const col = i === 1 ? 0x68402c : 0x5b3726
      pushPart(woodParts, seatPlankProto, benchMat.clone().multiply(makeMatrix(0, 0.366, sz)), col, 1, undefined, false)
    }
    // 3 條微傾圓角深胡桃木靠背板
    for (let i = 0; i < 3; i++) {
      const col = i % 2 === 0 ? 0x5d3826 : 0x6b422e
      pushPart(
        woodParts,
        backPlankProto,
        benchMat.clone().multiply(makeMatrix(0, 0.49 + i * 0.118, -0.185 - i * 0.024, -0.20, 0, 0)),
        col,
        1,
        undefined,
        false,
      )
    }
  }
  seatPlankProto.dispose()
  backPlankProto.dispose()
  crossTieProto.dispose()
  benchFrameProto.dispose()

  // 3e. 拱門內側 2 處弧形低矮 cottage-brick 矮花圃石緣＋倒角淺灰石蓋沿＋微隆深暖沃土
  //     同步密植合批去背繁花叢（1 DC）與磚緣垂墜常春藤葉（併入既有 ivyMesh，0 額外 DC）
  const flowerBedMat = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.0,
    alphaTest: 0.42,
    depthWrite: true,
    transparent: false,
    side: DoubleSide,
    envMapIntensity: 0.65,
  })
  const { atlasTex: flowerAtlasTex, cancel: cancelFlowerAtlasLoad } = buildFlowerBedAtlasTexture(
    () => disposed,
    () => {
      flowerBedMat.visible = true
      flowerBedMat.needsUpdate = true
    },
  )
  flowerBedMat.map = flowerAtlasTex
  if (typeof document !== 'undefined') flowerBedMat.visible = false
  ownedResources.add(flowerAtlasTex)
  ownedResources.add(flowerBedMat)

  const flowerTuftGeo = buildFlowerBedTuftGeometry()
  ownedResources.add(flowerTuftGeo)

  const TUFTS_PER_BED = 24
  const flowerBedMesh = new InstancedMesh(
    flowerTuftGeo,
    flowerBedMat,
    CUPID_PARK_FLOWER_BEDS.length * TUFTS_PER_BED,
  )
  flowerBedMesh.name = 'CupidParkWelcomeFlowers'
  flowerBedMesh.castShadow = false
  flowerBedMesh.receiveShadow = false
  flowerBedMesh.userData.noShadow = true
  flowerBedMesh.userData.noAo = true
  ownedResources.add(flowerBedMesh)

  // 粉紅／奶油黃／暖白繁花調色盤
  const flowerTintPalette = [
    new Color(0xffd0de), // 柔嫩櫻花粉
    new Color(0xfff1b6), // 溫潤奶油黃
    new Color(0xfffaf0), // 清甜暖白
    new Color(0xffc2d4), // 珊瑚粉紅
    new Color(0xffe99d), // 暖陽奶油黃
    new Color(0xfff4e2), // 象牙暖白
  ]

  let flowerIdx = 0
  let bedIvyIdx = HEART_IVY_COUNT
  const localPt = new Vector3()
  const localOut = new Vector3()
  const worldPt = new Vector3()

  for (let i = 0; i < CUPID_PARK_FLOWER_BEDS.length; i++) {
    const bed = CUPID_PARK_FLOWER_BEDS[i]
    const bedYaw = i === 0 ? -0.52 : 0.52
    const bm = makeMatrix(bed.x, 0, bed.z, 0, bedYaw, 0)
    pushPart(
      brickParts,
      buildArcFlowerBedCurb(bed.innerR, bed.outerR, 0.20, -0.02, false),
      bm,
      0x687078,
      1,
      (_, y) => MathUtils.lerp(0.68, 1.0, smoothstep(0.0, 0.16, y)),
    )
    pushPart(
      carvedStoneParts,
      buildArcFlowerBedCurb(bed.innerR - 0.012, bed.outerR + 0.014, 0.044, 0.175, true),
      bm,
      0xd2d6da,
      1,
    )
    pushPart(organicParts, buildFlowerBedSoil(bed.innerR), bm, 0x4b3828, 1)

    // 1) 於沃土內密植 24 叢高低錯落繁花（中心高挑 4 叢 + 中環 8 叢 + 內緣 12 叢嚴實覆蓋沃土）
    const ringSpecs: readonly (readonly [number, number, number, number, number, number])[] = [
      // [count, rMin, rMax, scaleMin, scaleMax, heightMul]
      [4, 0.02, 0.18, 0.84, 1.06, 1.18],
      [8, 0.20, 0.35, 0.72, 0.94, 0.96],
      [12, 0.36, 0.49, 0.58, 0.80, 0.78],
    ]
    let localCount = 0
    for (let rIdx = 0; rIdx < ringSpecs.length; rIdx++) {
      const [cnt, rMin, rMax, sMin, sMax, hMul] = ringSpecs[rIdx]
      for (let k = 0; k < cnt; k++) {
        const seed = i * 211 + rIdx * 59 + k * 17.3 + 3.1
        const h1 = hash1(seed)
        const h2 = hash1(seed + 13.7)
        const h3 = hash1(seed + 29.3)
        const a = ((k + (h1 - 0.5) * 0.65) / cnt) * TAU + rIdx * 0.55 + i * 0.4
        const r = MathUtils.lerp(rMin, rMax, h2)
        const ex = cos(a) * r * 1.12
        const ez = sin(a) * r * 0.86 - 0.09 * ex * ex
        // 貼合 buildFlowerBedSoil 微隆土面並微埋 12mm 防懸空
        const rNorm = MathUtils.clamp(r / bed.innerR, 0, 1)
        const soilY = MathUtils.lerp(0.152, 0.105, rNorm * rNorm) - 0.012

        worldPt.set(ex, soilY, ez).applyMatrix4(bm)
        const s = MathUtils.lerp(sMin, sMax, h3)
        const sy = s * hMul * (0.90 + h1 * 0.22)
        // 外圈略向外自然舒展，柔化石緣內側
        const outTilt = rIdx === 2 ? 0.14 : 0.04
        tmpEuler.set((h2 - 0.5) * 0.14 + outTilt * sin(a), bedYaw + a + h1 * PI, (h3 - 0.5) * 0.14)
        tmpQuat.setFromEuler(tmpEuler)
        tmpScale.set(s, sy, s)
        tmpMat.compose(worldPt, tmpQuat, tmpScale)
        flowerBedMesh.setMatrixAt(flowerIdx, tmpMat)
        flowerBedMesh.setColorAt(
          flowerIdx,
          flowerTintPalette[(localCount + i * 2 + Math.floor(h1 * 3)) % flowerTintPalette.length],
        )
        flowerIdx++
        localCount++
      }
    }

    // 2) 於矮磚花圃石蓋外緣加入 12 串垂墜常春藤葉（每串 4 片，共 48 片併入 ivyMesh）與細藤絲
    const DRAPE_STRANDS = 12
    const LEAVES_PER_STRAND = 4
    for (let st = 0; st < DRAPE_STRANDS; st++) {
      const sSeed = i * 313 + st * 23.1 + 5.7
      const h1 = hash1(sSeed)
      const a = ((st + (h1 - 0.5) * 0.35) / DRAPE_STRANDS) * TAU + i * 0.28
      const outerR = bed.outerR + 0.018
      const ex = cos(a) * outerR * 1.12
      const ez = sin(a) * outerR * 0.86 - 0.09 * ex * ex
      const nx = cos(a) / 1.12
      const nz = sin(a) / 0.86 + 0.18 * ex * nx
      const nLen = max(hypot(nx, nz), 1e-4)
      const ox = nx / nLen
      const oz = nz / nLen

      // 每 2 串附一條貼磚外垂細藤絲（歸入 organicParts，0 額外 DC）
      if (st % 2 === 0) {
        const dropH = 0.14 + h1 * 0.055
        const vinePts = [
          new Vector3(ex - ox * 0.05, 0.222, ez - oz * 0.05),
          new Vector3(ex + ox * 0.015, 0.212, ez + oz * 0.015),
          new Vector3(ex + ox * 0.028, 0.212 - dropH * 0.52, ez + oz * 0.028),
          new Vector3(ex + ox * 0.036, max(0.028, 0.212 - dropH), ez + oz * 0.036),
        ]
        pushPart(organicParts, new TubeGeometry(new CatmullRomCurve3(vinePts), 10, 0.0052, 5, false), bm, 0x355a27, 1)
      }

      for (let lf = 0; lf < LEAVES_PER_STRAND; lf++) {
        const frac = lf / (LEAVES_PER_STRAND - 1)
        const lSeed = sSeed + lf * 11.3
        const hl1 = hash1(lSeed)
        const hl2 = hash1(lSeed + 7.9)
        const sway = (hl1 - 0.5) * 0.032
        const outPush = 0.008 + frac * 0.026 + hl2 * 0.012
        const ly = MathUtils.lerp(0.218, 0.042 + hl1 * 0.038, frac)
        localPt.set(ex + ox * outPush - oz * sway, ly, ez + oz * outPush + ox * sway)
        worldPt.copy(localPt).applyMatrix4(bm)

        localOut.set(ox, 0, oz).applyAxisAngle(new Vector3(0, 1, 0), bedYaw)
        const outYaw = atan2(localOut.x, localOut.z)
        const leafSize = MathUtils.lerp(0.052, 0.038, frac) * (0.88 + hl2 * 0.26)
        // 讓心形葉片自然沿磚牆向外垂墜微翻
        tmpEuler.set(
          MathUtils.lerp(0.95, 2.55, frac) + (hl1 - 0.5) * 0.35,
          outYaw + (hl2 - 0.5) * 0.65,
          (hl1 - 0.5) * 0.55,
        )
        tmpQuat.setFromEuler(tmpEuler)
        tmpScale.set(leafSize, leafSize * (1.06 + hl2 * 0.24), leafSize)
        tmpMat.compose(worldPt, tmpQuat, tmpScale)
        ivyMesh.setMatrixAt(bedIvyIdx, tmpMat)
        ivyMesh.setColorAt(bedIvyIdx, ivyPalette[(bedIvyIdx + lf) % ivyPalette.length])
        bedIvyIdx++
      }
    }
  }

  flowerBedMesh.instanceMatrix.needsUpdate = true
  if (flowerBedMesh.instanceColor) flowerBedMesh.instanceColor.needsUpdate = true
  root.add(flowerBedMesh)

  ivyMesh.instanceMatrix.needsUpdate = true
  if (ivyMesh.instanceColor) ivyMesh.instanceColor.needsUpdate = true

  // 3f. 外圈 r = 5.35 m 優雅低矮圓角白色木柵欄段（嚴格跳過拱門 ±0.42 rad 與 sideExitAngle ±0.32 rad）
  const FENCE_R = 5.35
  const fencePostProto = new RoundedBoxGeometry(0.088, 0.66, 0.088, 1, 0.014)
  const fencePostCapProto = makeLathe(
    [
      [0, 0],
      [0.056, 0],
      [0.056, 0.022],
      [0.042, 0.048],
      [0, 0.072],
    ],
    4,
  )
  fencePostCapProto.rotateY(PI / 4)
  const picketBodyProto = new RoundedBoxGeometry(0.092, 0.46, 0.032, 1, 0.008)
  const picketTipProto = new ExtrudeGeometry(
    (() => {
      const s = new Shape()
      s.moveTo(-0.042, 0)
      s.lineTo(0.042, 0)
      s.quadraticCurveTo(0.030, 0.068, 0, 0.105)
      s.quadraticCurveTo(-0.030, 0.068, -0.042, 0)
      s.closePath()
      return s
    })(),
    { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 4 },
  )
  picketTipProto.translate(0, 0, -0.011)

  const fenceSpans = 18
  const spanAngle = TAU / fenceSpans
  for (let i = 0; i < fenceSpans; i++) {
    const aMid = -PI + (i + 0.5) * spanAngle
    const aStart = aMid - spanAngle * 0.43
    const aEnd = aMid + spanAngle * 0.43
    // 檢查整段柵欄是否侵入正門拱門開口（±0.42 rad）或側出口開口（±0.32 rad）
    const clearGate =
      abs(wrapAngleDiff(aMid, 0)) > 0.46 &&
      abs(wrapAngleDiff(aStart, 0)) > 0.42 &&
      abs(wrapAngleDiff(aEnd, 0)) > 0.42
    const clearExit =
      abs(wrapAngleDiff(aMid, sideExitAngle)) > 0.36 &&
      abs(wrapAngleDiff(aStart, sideExitAngle)) > 0.32 &&
      abs(wrapAngleDiff(aEnd, sideExitAngle)) > 0.32
    // 外圈再留 2 處輕盈草坡自然呼吸口，營造開放式點綴美感
    const decorativeGap = i === 6 || i === 13
    if (!clearGate || !clearExit || decorativeGap) continue

    const x0 = sin(aStart) * FENCE_R
    const z0 = cos(aStart) * FENCE_R
    const x1 = sin(aEnd) * FENCE_R
    const z1 = cos(aEnd) * FENCE_R
    const mx = (x0 + x1) * 0.5
    const mz = (z0 + z1) * 0.5
    const segLen = hypot(x1 - x0, z1 - z0)
    const segYaw = atan2(z0 - z1, x1 - x0)
    const segMat = makeMatrix(mx, 0, mz, 0, segYaw, 0)

    const fenceAo = (_x: number, y: number, _z: number) =>
      MathUtils.lerp(0.72, 1.0, smoothstep(0.0, 0.28, y))

    // 兩端圓角溫潤暖象牙主柱與四面尖頂帽（降明度 0xeae1cf + 底部 0.72 接地 AO）
    for (const s of [-1, 1] as const) {
      const px = s * segLen * 0.5
      pushPart(woodParts, fencePostProto, segMat.clone().multiply(makeMatrix(px, 0.31, 0)), 0xeae1cf, 0.99, fenceAo, false)
      pushPart(woodParts, fencePostCapProto, segMat.clone().multiply(makeMatrix(px, 0.64, 0)), 0xeae1cf, 1.01, fenceAo, false)
    }
    // 上下兩道圓角橫木
    const railGeo = new RoundedBoxGeometry(segLen, 0.056, 0.044, 1, 0.010)
    pushPart(woodParts, railGeo, segMat.clone().multiply(makeMatrix(0, 0.16, -0.018)), 0xeae1cf, 0.96, fenceAo, false)
    pushPart(woodParts, railGeo, segMat.clone().multiply(makeMatrix(0, 0.42, -0.018)), 0xeae1cf, 0.98, fenceAo, true)

    // 5 根直立圓角尖頂暖象牙木條
    const picketCount = 5
    for (let k = 0; k < picketCount; k++) {
      const t = (k + 0.5) / picketCount - 0.5
      const px = t * (segLen - 0.16)
      const shade = 0.97 + hash1(i * 13 + k * 7) * 0.04
      pushPart(woodParts, picketBodyProto, segMat.clone().multiply(makeMatrix(px, 0.27, 0.018)), 0xeae1cf, shade, fenceAo, false)
      pushPart(woodParts, picketTipProto, segMat.clone().multiply(makeMatrix(px, 0.495, 0.018)), 0xeae1cf, shade * 1.01, fenceAo, false)
    }
  }
  fencePostProto.dispose()
  fencePostCapProto.dispose()
  picketBodyProto.dispose()
  picketTipProto.dispose()

  // 3g. 拱門柱基、環道外緣、長椅腳與路燈基座旁補入不規則貼地苔石與碎石過渡（歸入既有靜態桶，0 額外 DC）
  const pushGroundStone = (
    x: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    yaw: number,
    mossy: boolean,
    seed: number,
  ) => {
    const stoneGeo = buildCobbleStone(rx, ry, rz, seed)
    const mat = makeMatrix(x, 0.008, z, 0, yaw, 0)
    const ao = (_px: number, py: number, _pz: number) => MathUtils.lerp(0.72, 1.0, smoothstep(-0.01, ry * 0.85, py))
    if (mossy) {
      const mossPalette = [0x587143, 0x4c663a, 0x677c4c]
      pushPart(organicParts, stoneGeo, mat, mossPalette[Math.floor(hash1(seed * 7.3) * mossPalette.length)], 0.96 + hash1(seed * 3.1) * 0.08, ao)
    } else {
      const stonePalette = [0xbdb5a8, 0xc7bfb2, 0xa8a196]
      pushPart(carvedStoneParts, stoneGeo, mat, stonePalette[Math.floor(hash1(seed * 11.1) * stonePalette.length)], 0.95 + hash1(seed * 5.7) * 0.1, ao)
    }
  }

  // (i) 拱門雙側石柱基座與雙路燈基座周圍貼地苔石／碎石（嚴格避開正門通道 |x| < 1.18）
  for (const s of [-1, 1] as const) {
    const px = s * 1.56
    const pillarStoneOffsets: readonly (readonly [number, number, number, number, boolean])[] = [
      [s * 0.44, 0.16, 0.105, 0.048, true],
      [s * 0.46, -0.18, 0.088, 0.040, false],
      [s * 0.24, -0.44, 0.095, 0.044, true],
      [s * 0.36, 0.38, 0.078, 0.036, false],
      [s * 0.08, 0.46, 0.072, 0.034, true],
      [s * 0.56, 0.02, 0.068, 0.032, false],
    ]
    for (let k = 0; k < pillarStoneOffsets.length; k++) {
      const [dx, dz, rad, h, mossy] = pillarStoneOffsets[k]
      const seed = (s > 0 ? 100 : 200) + k * 13.7
      pushGroundStone(px + dx, GATE_Z + dz, rad, h, rad * (0.76 + hash1(seed) * 0.34), hash1(seed * 2.1) * TAU, mossy, seed)
    }
    // 路燈柱腳旁 3 顆貼地小苔石／碎石
    const lx = s * 2.22
    const lz = GATE_Z - 0.16
    for (let k = 0; k < 3; k++) {
      const ang = (k * 2.15) + (s > 0 ? 0.35 : 1.15)
      const dist = 0.20 + hash1(k * 9.3 + s) * 0.10
      const rad = 0.055 + hash1(k * 17.1 + s) * 0.035
      pushGroundStone(lx + cos(ang) * dist, lz + sin(ang) * dist, rad, 0.028 + k * 0.006, rad * 0.85, ang, k !== 1, 310 + k * 11 + s)
    }
  }

  // (ii) 環道外緣斷續貼地碎石與苔石（r ≈ 3.28..3.42，嚴格避開正門、側出口與長椅正面）
  for (let i = 0; i < 32; i++) {
    const ang = -PI + ((i + 0.35) / 32) * TAU
    if (abs(wrapAngleDiff(ang, 0)) < 0.46) continue
    if (abs(wrapAngleDiff(ang, sideExitAngle)) < 0.42) continue
    const nearBench = benchAngles.some((ba) => abs(wrapAngleDiff(ang, ba)) < 0.24)
    if (nearBench) continue
    const h1 = hash1(i * 23.7 + 4.9)
    const h2 = hash1(i * 41.3 + 8.1)
    if (h1 < 0.22) continue
    const r = 3.275 + h2 * 0.14
    const sx = FOUNTAIN_X + sin(ang) * r
    const sz = FOUNTAIN_Z + cos(ang) * r
    const rad = 0.058 + h1 * 0.056
    const ht = 0.024 + h2 * 0.026
    pushGroundStone(sx, sz, rad, ht, rad * (0.72 + h1 * 0.38), ang + h2 * 1.6, i % 3 === 0, 500 + i * 7.3)
  }

  // (iii) 4 張長椅鍛鐵腳邊緣貼地碎石與小苔塊（僅置於椅腳外側／後方，絕不阻擋座位前方）
  for (let bIdx = 0; bIdx < benchAngles.length; bIdx++) {
    const ang = benchAngles[bIdx]
    const bx = FOUNTAIN_X + sin(ang) * 3.75
    const bz = FOUNTAIN_Z + cos(ang) * 3.75
    const bMat = makeMatrix(bx, 0, bz, 0, ang + PI, 0)
    const localPts: readonly (readonly [number, number, number, boolean])[] = [
      [-0.66, -0.22, 0.074, true],
      [-0.72, 0.12, 0.058, false],
      [0.66, -0.22, 0.072, false],
      [0.72, 0.14, 0.062, true],
      [0.08, -0.34, 0.066, true],
    ]
    const vTmp = new Vector3()
    for (let k = 0; k < localPts.length; k++) {
      const [lx, lz, rad, mossy] = localPts[k]
      vTmp.set(lx, 0, lz).applyMatrix4(bMat)
      const seed = 700 + bIdx * 31 + k * 9.7
      pushGroundStone(vTmp.x, vTmp.z, rad, 0.026 + hash1(seed) * 0.022, rad * 0.82, ang + k * 1.2, mossy, seed)
    }
  }

  // ============================================================================
  // 4. 靜態批次組裝（嚴格依材質合批）＋水系／暗影獨立 Mesh 掛載
  // ============================================================================
  const mountStaticBatch = (
    name: string,
    parts: BufferGeometry[],
    mat: Material,
    castShadow = true,
    receiveShadow = true,
    noShadowFlags = false,
  ) => {
    if (parts.length === 0) return
    const merged = mergeAndDisposeParts(parts)
    ownedResources.add(merged)
    const mesh = new Mesh(merged, mat)
    mesh.name = name
    mesh.castShadow = castShadow
    mesh.receiveShadow = receiveShadow
    if (noShadowFlags) {
      mesh.userData.noShadow = true
      mesh.userData.noAo = true
    }
    root.add(mesh)
  }

  mountStaticBatch('CupidParkBrick', brickParts, brickMat)
  mountStaticBatch('CupidParkCarvedStone', carvedStoneParts, carvedStoneMat)
  mountStaticBatch('CupidParkWetStone', wetStoneParts, wetStoneMat)
  mountStaticBatch('CupidParkFlagstone', flagstoneParts, flagstoneMat)
  mountStaticBatch('CupidParkIron', ironParts, ironMat)
  mountStaticBatch('CupidStatueBronze', bronzeStatueParts, bronzeStatueMat)
  mountStaticBatch('CupidParkGoldBronze', goldBronzeParts, goldBronzeMat)
  mountStaticBatch('CupidParkWood', woodParts, woodMat)
  mountStaticBatch('CupidParkPlasterCaps', plasterCapParts, plasterCapMat)
  mountStaticBatch('CupidParkOrganic', organicParts, organicMat)
  mountStaticBatch('CupidParkLampGlobes', lampGlowParts, lampGlowMat, false, false, true)

  // 噴泉底部接觸暗影環（y = 0.008）
  const contactShadowGeo = buildContactShadowRingGeometry()
  ownedResources.add(contactShadowGeo)
  const contactShadowMesh = new Mesh(contactShadowGeo, contactShadowMat)
  contactShadowMesh.name = 'CupidFountainContactShadow'
  contactShadowMesh.position.set(FOUNTAIN_X, 0, FOUNTAIN_Z)
  contactShadowMesh.castShadow = false
  contactShadowMesh.receiveShadow = false
  contactShadowMesh.userData.noShadow = true
  contactShadowMesh.userData.noAo = true
  contactShadowMesh.renderOrder = 1
  root.add(contactShadowMesh)

  // 噴泉雙池底與中央水下石柱動態陽光焦散投影（+1 DC，renderOrder = 1.5 位於池底與水面之間）
  const causticsGeo = buildCausticsProjectionGeometry()
  ownedResources.add(causticsGeo)
  const causticsMesh = new Mesh(causticsGeo, causticsMat)
  causticsMesh.name = 'CupidFountainCaustics'
  causticsMesh.position.set(FOUNTAIN_X, 0, FOUNTAIN_Z)
  causticsMesh.castShadow = false
  causticsMesh.receiveShadow = false
  causticsMesh.userData.noShadow = true
  causticsMesh.userData.noAo = true
  causticsMesh.renderOrder = 1.5
  root.add(causticsMesh)

  // 雙古典路燈與拱門招牌夜間暖光池（+1 DC，白天自動隱藏 0 干擾）
  const warmLightPoolsGeo = buildWarmLightPoolsGeometry(lintelY)
  ownedResources.add(warmLightPoolsGeo)
  const warmLightPoolsMesh = new Mesh(warmLightPoolsGeo, warmLightPoolsMat)
  warmLightPoolsMesh.name = 'CupidParkWarmLightPools'
  warmLightPoolsMesh.castShadow = false
  warmLightPoolsMesh.receiveShadow = false
  warmLightPoolsMesh.userData.noShadow = true
  warmLightPoolsMesh.userData.noAo = true
  warmLightPoolsMesh.renderOrder = 1.8
  warmLightPoolsMesh.visible = false
  root.add(warmLightPoolsMesh)

  // 下池＋上盆通透水面
  const poolWaterGeo = buildPoolWaterGeometry()
  ownedResources.add(poolWaterGeo)
  const poolWaterMesh = new Mesh(poolWaterGeo, poolWaterMat)
  poolWaterMesh.name = 'CupidFountainPoolWater'
  poolWaterMesh.position.set(FOUNTAIN_X, 0, FOUNTAIN_Z)
  poolWaterMesh.castShadow = false
  poolWaterMesh.receiveShadow = false
  poolWaterMesh.userData.noShadow = true
  poolWaterMesh.userData.noAo = true
  poolWaterMesh.renderOrder = 2
  root.add(poolWaterMesh)

  // 雙層晶瑩細絲瀑布水簾（含微幅波盪與逆光 Backlit SSS）
  const waterfallGeo = buildWaterfallCurtainGeometry()
  ownedResources.add(waterfallGeo)
  const waterfallMesh = new Mesh(waterfallGeo, waterfallMat)
  waterfallMesh.name = 'CupidFountainWaterfall'
  waterfallMesh.position.set(FOUNTAIN_X, 0, FOUNTAIN_Z)
  waterfallMesh.castShadow = false
  waterfallMesh.receiveShadow = false
  waterfallMesh.userData.noShadow = true
  waterfallMesh.userData.noAo = true
  waterfallMesh.renderOrder = 3
  root.add(waterfallMesh)

  // 上下兩圈翻湧雪白起泡浪沫環
  const foamRingGeo = buildFoamRingsGeometry()
  ownedResources.add(foamRingGeo)
  const foamRingMesh = new Mesh(foamRingGeo, foamRingMat)
  foamRingMesh.name = 'CupidFountainFoamRings'
  foamRingMesh.position.set(FOUNTAIN_X, 0, FOUNTAIN_Z)
  foamRingMesh.castShadow = false
  foamRingMesh.receiveShadow = false
  foamRingMesh.userData.noShadow = true
  foamRingMesh.userData.noAo = true
  foamRingMesh.renderOrder = 4
  root.add(foamRingMesh)

  // 落水環逆光水霧光暈（+1 DC，雙層旋轉 fBm 羽化＋逆光米氏散射）
  const mistHaloGeo = buildMistHaloGeometry()
  ownedResources.add(mistHaloGeo)
  const mistHaloMesh = new Mesh(mistHaloGeo, mistHaloMat)
  mistHaloMesh.name = 'CupidFountainMistHalo'
  mistHaloMesh.position.set(FOUNTAIN_X, 0, FOUNTAIN_Z)
  mistHaloMesh.castShadow = false
  mistHaloMesh.receiveShadow = false
  mistHaloMesh.userData.noShadow = true
  mistHaloMesh.userData.noAo = true
  mistHaloMesh.renderOrder = 4.5
  root.add(mistHaloMesh)

  // 噴泉純 GPU 驅動拋物線飛濺水珠（140 顆，+1 DC，CPU 零負擔）
  const SPLASH_DROP_COUNT = 140
  const splashDropGeo = buildSplashDropGeometry(SPLASH_DROP_COUNT)
  ownedResources.add(splashDropGeo)
  const splashDropsMesh = new InstancedMesh(splashDropGeo, splashDropsMat, SPLASH_DROP_COUNT)
  splashDropsMesh.name = 'CupidFountainSplashDrops'
  const identityMat = new Matrix4()
  for (let i = 0; i < SPLASH_DROP_COUNT; i++) {
    splashDropsMesh.setMatrixAt(i, identityMat)
  }
  splashDropsMesh.instanceMatrix.needsUpdate = true
  splashDropsMesh.frustumCulled = false
  splashDropsMesh.castShadow = false
  splashDropsMesh.receiveShadow = false
  splashDropsMesh.userData.noShadow = true
  splashDropsMesh.userData.noAo = true
  splashDropsMesh.renderOrder = 5
  ownedResources.add(splashDropsMesh)
  splashDropsMesh.position.set(FOUNTAIN_X, 0, FOUNTAIN_Z)
  root.add(splashDropsMesh)

  parent.add(root)

  const waterMaterials = [
    waterfallMat,
    foamRingMat,
    poolWaterMat,
    causticsMat,
    splashDropsMat,
    mistHaloMat,
  ] as const
  const activeSunDir = DEFAULT_SUN_DIR.clone()
  let hasLastTime = false
  let lastTime = 0
  let simTime = 0

  return {
    group: root,
    update(
      t: number,
      night: boolean,
      dusk: number,
      dread: number,
      fogColor: Color,
      fogNear: number,
      fogFar: number,
      paused: boolean,
      bloom: boolean,
      sunDir?: Vector3,
    ) {
      if (disposed) return
      const safeT = safeFinite(t, lastTime)
      if (!hasLastTime) {
        hasLastTime = true
        lastTime = safeT
      } else {
        const rawDt = MathUtils.clamp(safeT - lastTime, 0, 0.25)
        lastTime = safeT
        if (!paused) simTime += rawDt
      }

      const nightVal = night ? 1 : 0
      const duskVal = MathUtils.clamp(safeFinite(dusk, 0), 0, 1)
      const dreadVal = MathUtils.clamp(safeFinite(dread, 0), 0, 1)
      const nearVal = safeFinite(fogNear, 18)
      const farVal = max(nearVal + 0.001, safeFinite(fogFar, 58))

      if (
        sunDir &&
        Number.isFinite(sunDir.x) &&
        Number.isFinite(sunDir.y) &&
        Number.isFinite(sunDir.z) &&
        sunDir.lengthSq() > 1e-8
      ) {
        activeSunDir.copy(sunDir).normalize()
      } else {
        activeSunDir.copy(DEFAULT_SUN_DIR)
      }

      // 路燈暖金 HDR 亮度隨日夜、黃昏、恐懼與 Bloom 狀態動態調整
      const nightGlow = max(nightVal, duskVal)
      const baseMin = bloom ? 1.48 : 1.15
      const baseMax = bloom ? 2.10 : 1.55
      lampGlowMat.emissiveIntensity = MathUtils.lerp(baseMin, baseMax, nightGlow) * (1 - 0.5 * dreadVal)

      // 停用地面人工黃光貼片，避免石板與路燈下浮現假貼紙光斑
      warmLightPoolsMesh.visible = false
      warmLightPoolsMat.uniforms.uTime.value = simTime
      warmLightPoolsMat.uniforms.uNight.value = nightVal
      warmLightPoolsMat.uniforms.uDusk.value = duskVal
      warmLightPoolsMat.uniforms.uDread.value = dreadVal
      warmLightPoolsMat.uniforms.uBloom.value = bloom ? 1 : 0
      warmLightPoolsMat.uniforms.uFogNear.value = nearVal
      warmLightPoolsMat.uniforms.uFogFar.value = farVal

      for (const mat of waterMaterials) {
        const u = mat.uniforms
        u.uTime.value = simTime
        u.uNight.value = nightVal
        u.uDusk.value = duskVal
        u.uDread.value = dreadVal
        u.uFogColor.value.copy(fogColor)
        u.uFogNear.value = nearVal
        u.uFogFar.value = farVal
        u.uSunDir.value.copy(activeSunDir)
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      cancelSignLoad()
      cancelFlowerAtlasLoad()
      root.removeFromParent()
      for (const res of ownedResources) {
        res.dispose()
      }
      ownedResources.clear()
      pbrOwned.clear()
      root.clear()
    },
  }
}
