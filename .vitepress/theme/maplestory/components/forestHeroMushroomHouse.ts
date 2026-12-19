import cottageWindowArchUrl from '../assets/cottage-window-arch.webp?url'
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  ClampToEdgeWrapping,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  FrontSide,
  Group,
  LatheGeometry,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  RGBAFormat,
  SRGBColorSpace,
  SphereGeometry,
  TextureLoader,
  TorusGeometry,
  UnsignedByteType,
  Vector2,
  Vector3,
  type Material,
  type Object3D,
  type Side,
  type Texture,
} from 'three'

// 與 forestCabin.ts / forestCabinAppliances.ts / 3 節慶模組完全對齊的世界座標基準
const CZ = 5.55
const FLOOR_Y = -1.73
const PI = Math.PI
const TAU = PI * 2
const DEG = PI / 180

type PbrKind =
  | 'ancient-bark'
  | 'wood-bark'
  | 'ancient-moss'
  | 'aged-brass'
  | 'mushroom-cap'
  | 'cottage-brick'
  | 'stone-crazy-wall'
  | 'timber-carved'
  | 'plaster-cream'
  | 'meadow-grass'
  | 'fabric-woven'
  | null

type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }

type PbrMatOpts = {
  kind?: PbrKind
  color?: number
  roughness?: number
  metalness?: number
  envMapIntensity?: number
  normalScale?: number
  tileScale?: number
  triplanar?: boolean
  albedoStrength?: number
  normalOnly?: boolean
  flatShading?: boolean
  vertexColors?: boolean
  side?: Side
  transparent?: boolean
  opacity?: number
  alphaTest?: number
  depthWrite?: boolean
  emissive?: number
  emissiveIntensity?: number
  subsurface?: number
}

// 供 forestHenesysNature.ts 在左右兩側粗大樹枝端掛載 300–400 張茂密透光葉片卡的世界空間橢球包圍區
export const HERO_HOUSE_CANOPY_ANCHORS: readonly {
  x: number
  y: number
  z: number
  rx: number
  ry: number
  rz: number
  density: number
}[] = [
  // 左側巨型樹冠（-X, +Z，避開左圓拱窗 252°、後圓窗 0°、既有黃菇小塔樓 (-2.36, 6.51) 與 henesysLoop 步行高度）
  { x: -4.95, y: 3.15, z: 6.75, rx: 1.45, ry: 1.15, rz: 1.35, density: 1.0 },
  { x: -5.75, y: 2.65, z: 7.15, rx: 1.20, ry: 0.95, rz: 1.15, density: 0.9 },
  { x: -4.65, y: 4.15, z: 7.45, rx: 1.30, ry: 1.05, rz: 1.25, density: 0.95 },
  { x: -3.85, y: 4.75, z: 8.10, rx: 1.15, ry: 0.95, rz: 1.15, density: 0.85 },
  { x: -5.40, y: 3.70, z: 6.30, rx: 1.10, ry: 0.90, rz: 1.05, density: 0.85 },
  // 右側巨型樹冠（+X, +Z，避開右圓拱窗 108°、既有煙囪 (2.14, 7.22)、冷氣室外機與 henesysLoop 步行高度）
  { x: 4.85, y: 2.95, z: 6.70, rx: 1.40, ry: 1.10, rz: 1.30, density: 1.0 },
  { x: 5.65, y: 2.40, z: 7.05, rx: 1.15, ry: 0.92, rz: 1.10, density: 0.9 },
  { x: 4.60, y: 3.95, z: 7.35, rx: 1.25, ry: 1.00, rz: 1.20, density: 0.95 },
  { x: 3.90, y: 4.45, z: 8.20, rx: 1.10, ry: 0.90, rz: 1.10, density: 0.85 },
  { x: 5.25, y: 3.40, z: 6.15, rx: 1.08, ry: 0.88, rz: 1.02, density: 0.85 },
] as const

export interface HeroMushroomHouseHandle {
  group: Object3D
  update: (t: number, night?: boolean, paused?: boolean, bloom?: boolean, dusk?: number) => void
  dispose: () => void
}

// 聖小熊多層橘菇大樹屋高模調色盤（延續 forestCabin.ts 經典童話暖調並強化古木與石砌層次）
const BARK_DARK = 0x452b1c
const BARK_MID = 0x6b4730
const BARK_LIGHT = 0x855b3e
const TIMBER_DARK = 0x4f2e22
const TIMBER_MID = 0x70432d
const TIMBER_HONEY = 0xc98a4f
const STONE_DARK = 0x6a6764
const STONE_MID = 0x85807a
const STONE_LIGHT = 0xa39d94
const PLASTER_SHADOW = 0xe3d2b0
const PLASTER_CREAM = 0xf4e8ce
const PLASTER_BRIGHT = 0xfaf2df
const CREAM_SPOT = 0xfaf2de
const CREAM_GILL_A = 0xf5e6c2
const CREAM_GILL_B = 0xe7d2a4
const MOSS_DARK = 0x3b743f
const MOSS_MID = 0x4f8e47
const MOSS_LIGHT = 0x67aa51
const BRASS = 0xe8bc57
const BRASS_WARM = 0xf4cf72
const WIN_CORE = 0xffffff
const WIN_EDGE = 0xf5e8d0
const SOIL_DARK = 0x523c29
const SOIL_MID = 0x6b5139
const HALO_WARM = 0xffb34e
const SPILL_WARM = 0xff9032

const UP = new Vector3(0, 1, 0)

type ProfileNode = readonly [r: number, y: number, color: number]

function createFallbackStandard(opts: PbrMatOpts): MeshStandardMaterial {
  const params: Record<string, unknown> = {}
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

/** 建立程序化柔邊徑向暖光貼圖（SSR 安全，用於 AdditiveBlending 雙層窗光 Soft Halo 與牆面暖光溢彩）。 */
function makeSoftHaloTexture(size = 128): DataTexture {
  const data = new Uint8Array(size * size * 4)
  for (let iy = 0; iy < size; iy++) {
    const ny = ((iy + 0.5) / size) * 2 - 1
    for (let ix = 0; ix < size; ix++) {
      const nx = ((ix + 0.5) / size) * 2 - 1
      const dist = Math.hypot(nx, ny)
      const u = Math.max(0, Math.min(1, dist))
      const edge = 1 - u * u * (3 - 2 * u)
      const v = Math.max(0, Math.min(1, Math.pow(edge, 2.15) * 0.85 + Math.pow(edge, 1.35) * 0.42))
      const idx = (iy * size + ix) * 4
      data[idx] = Math.round(255 * v)
      data[idx + 1] = Math.round(238 * v)
      data[idx + 2] = Math.round(196 * v)
      data[idx + 3] = Math.round(255 * v)
    }
  }
  const tex = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

/** 計算兩個角度（度）的最小圓周角差，並檢查是否落入任一窗扇保護扇區內。 */
function isNearAnyWindowDeg(angleDeg: number, windowDegs: readonly number[], marginDeg = 20): boolean {
  for (const w of windowDegs) {
    let diff = ((angleDeg - w + 540) % 360) - 180
    if (diff < 0) diff = -diff
    if (diff < marginDeg) return true
  }
  return false
}

/** 確定性偽亂數 [0, 1)。 */
function seeded(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

/** 依屋心極座標 (phiDeg, r, y) 轉世界空間座標（phi=0 為 +Z，phi=180° 為 -Z 大門）。 */
function polarWorld(phiDeg: number, r: number, y: number): Vector3 {
  const phi = phiDeg * DEG
  return new Vector3(r * Math.sin(phi), y, CZ + r * Math.cos(phi))
}

/** 局部座標轉世界 XZ（對齊 Three.js rotation.y = yaw）。 */
function localToWorldXZ(cx: number, cz: number, yaw: number, lx: number, lz: number): [number, number] {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return [cx + lx * c + lz * s, cz - lx * s + lz * c]
}

/** 確保幾何含 vertex color，若無則寫入單色或高度漸層色。 */
function paintVertexColor(
  geo: BufferGeometry,
  colorHex: number,
  topHex?: number,
): BufferGeometry {
  const pos = geo.getAttribute('position')
  const count = pos.count
  const colors = new Float32Array(count * 3)
  const c0 = new Color(colorHex)
  const c1 = topHex !== undefined ? new Color(topHex) : c0
  const tmp = new Color()
  let minY = Infinity
  let maxY = -Infinity
  if (topHex !== undefined) {
    for (let i = 0; i < count; i++) {
      const y = pos.getY(i)
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }
  const span = Math.max(1e-4, maxY - minY)
  for (let i = 0; i < count; i++) {
    if (topHex !== undefined) {
      const t = Math.max(0, Math.min(1, (pos.getY(i) - minY) / span))
      tmp.copy(c0).lerp(c1, t)
    } else {
      tmp.copy(c0)
    }
    colors[i * 3] = tmp.r
    colors[i * 3 + 1] = tmp.g
    colors[i * 3 + 2] = tmp.b
  }
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geo
}

/** 合併多個已套用世界變換之 indexed/non-indexed BufferGeometry（含 position / normal / color，若有 uv 亦一併保留），立即釋放暫存來源。 */
function mergeVertexColoredGeometries(geos: BufferGeometry[]): BufferGeometry {
  let totalVerts = 0
  let totalIdx = 0
  let hasUv = false
  for (const g of geos) {
    const pos = g.getAttribute('position')
    totalVerts += pos.count
    totalIdx += g.index ? g.index.count : pos.count
    if (g.getAttribute('uv')) hasUv = true
  }

  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const colors = new Float32Array(totalVerts * 3)
  const uvs = hasUv ? new Float32Array(totalVerts * 2) : null
  const indices = new Uint32Array(totalIdx)

  let vOff = 0
  let iOff = 0
  for (const g of geos) {
    const pos = g.getAttribute('position')
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    const nor = g.getAttribute('normal')
    const col = g.getAttribute('color')
    const uv = uvs ? g.getAttribute('uv') : null
    const count = pos.count

    for (let i = 0; i < count; i++) {
      const dst = (vOff + i) * 3
      positions[dst] = pos.getX(i)
      positions[dst + 1] = pos.getY(i)
      positions[dst + 2] = pos.getZ(i)
      let nx = nor.getX(i)
      let ny = nor.getY(i)
      let nz = nor.getZ(i)
      const len = Math.hypot(nx, ny, nz)
      if (!Number.isFinite(len) || len < 1e-6) {
        nx = 0
        ny = 1
        nz = 0
      } else {
        nx /= len
        ny /= len
        nz /= len
      }
      normals[dst] = nx
      normals[dst + 1] = ny
      normals[dst + 2] = nz
      if (col) {
        colors[dst] = col.getX(i)
        colors[dst + 1] = col.getY(i)
        colors[dst + 2] = col.getZ(i)
      } else {
        colors[dst] = 1
        colors[dst + 1] = 1
        colors[dst + 2] = 1
      }
      if (uvs) {
        const uvDst = (vOff + i) * 2
        if (uv) {
          uvs[uvDst] = uv.getX(i)
          uvs[uvDst + 1] = uv.getY(i)
        } else {
          uvs[uvDst] = 0.5
          uvs[uvDst + 1] = 0.5
        }
      }
    }

    if (g.index) {
      const src = g.index.array
      for (let i = 0; i < src.length; i++) indices[iOff + i] = src[i] + vOff
      iOff += src.length
    } else {
      for (let i = 0; i < count; i++) indices[iOff + i] = vOff + i
      iOff += count
    }
    vOff += count
    g.dispose()
  }

  const merged = new BufferGeometry()
  merged.setAttribute('position', new Float32BufferAttribute(positions, 3))
  merged.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  merged.setAttribute('color', new Float32BufferAttribute(colors, 3))
  if (uvs) merged.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  merged.setIndex(Array.from(indices))
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

/** 將單一 BufferGeometry 套用仿射變換（安全重算正規化法線，防止非均勻縮放失真）。 */
function bakeTransform(geo: BufferGeometry, matrix: Matrix4): BufferGeometry {
  if (!geo.getAttribute('normal')) geo.computeVertexNormals()
  const pos = geo.getAttribute('position')
  const nor = geo.getAttribute('normal')
  const normalMat = new Matrix3().getNormalMatrix(matrix)
  const v = new Vector3()
  const n = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(matrix)
    pos.setXYZ(i, v.x, v.y, v.z)
    n.fromBufferAttribute(nor, i).applyMatrix3(normalMat)
    const len = n.length()
    if (!Number.isFinite(len) || len < 1e-6) n.set(0, 1, 0)
    else n.divideScalar(len)
    nor.setXYZ(i, n.x, n.y, n.z)
  }
  pos.needsUpdate = true
  nor.needsUpdate = true
  return geo
}

/**
 * 平行移動標架（Bishop Frame）變半徑古木管生成器：
 * - 帶縱向盤旋樹皮溝槽（fluting）與底暗頂亮＋凹槽 AO 頂點色
 * - 兩端圓潤收斂封口（極點半徑 >= 0.004 防退化法線）
 * - 可選 enforceMinCabinR，嚴格禁止任何樹皮頂點內凹侵入室內圓柱
 */
function buildOrganicWoodTube(opts: {
  points: Vector3[]
  tubularSegs: number
  radialSegs: number
  radiusAt: (u: number) => number
  fluteAmp?: number
  fluteLobes?: number
  twist?: number
  seed?: number
  baseY?: number
  topY?: number
  capStart?: boolean
  capEnd?: boolean
  enforceMinCabinR?: number
}): BufferGeometry {
  const {
    points,
    tubularSegs,
    radialSegs,
    radiusAt,
    fluteAmp = 0.14,
    fluteLobes = 5,
    twist = 2.1,
    seed = 0,
    baseY = -2.25,
    topY = 4.6,
    capStart = true,
    capEnd = true,
    enforceMinCabinR = 0,
  } = opts

  const curve = new CatmullRomCurve3(points, false, 'centripetal', 0.5)

  // 建立樣本點與 Bishop Frame（避免 Frenet frame 在反曲點翻轉扭結）
  const ringCount = tubularSegs + 1
  const centers: Vector3[] = new Array(ringCount)
  const tangents: Vector3[] = new Array(ringCount)
  const normalsFrame: Vector3[] = new Array(ringCount)
  const binormals: Vector3[] = new Array(ringCount)

  for (let i = 0; i < ringCount; i++) {
    const u = i / tubularSegs
    centers[i] = curve.getPointAt(u)
    tangents[i] = curve.getTangentAt(u).normalize()
  }

  const refAxis = Math.abs(tangents[0].y) < 0.92 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)
  normalsFrame[0] = new Vector3().crossVectors(tangents[0], refAxis).normalize()
  binormals[0] = new Vector3().crossVectors(tangents[0], normalsFrame[0]).normalize()

  const rotQ = new Quaternion()
  for (let i = 1; i < ringCount; i++) {
    const prevT = tangents[i - 1]
    const currT = tangents[i]
    const dot = Math.max(-1, Math.min(1, prevT.dot(currT)))
    if (dot < 0.999999) {
      const axis = new Vector3().crossVectors(prevT, currT)
      const axisLen = axis.length()
      if (axisLen > 1e-6) {
        rotQ.setFromAxisAngle(axis.divideScalar(axisLen), Math.acos(dot))
        normalsFrame[i] = normalsFrame[i - 1].clone().applyQuaternion(rotQ).normalize()
      } else {
        normalsFrame[i] = normalsFrame[i - 1].clone()
      }
    } else {
      normalsFrame[i] = normalsFrame[i - 1].clone()
    }
    // 重新正交化消除累積誤差
    normalsFrame[i].addScaledVector(currT, -normalsFrame[i].dot(currT)).normalize()
    binormals[i] = new Vector3().crossVectors(currT, normalsFrame[i]).normalize()
  }

  const stride = radialSegs + 1
  const extraCaps = (capStart ? 1 : 0) + (capEnd ? 1 : 0)
  const vertCount = ringCount * stride + extraCaps
  const positions = new Float32Array(vertCount * 3)
  const colors = new Float32Array(vertCount * 3)

  const colDark = new Color(BARK_DARK)
  const colMid = new Color(BARK_MID)
  const colLight = new Color(BARK_LIGHT)
  const tmpCol = new Color()
  const p = new Vector3()
  const ySpan = Math.max(0.5, topY - baseY)

  for (let i = 0; i < ringCount; i++) {
    const u = i / tubularSegs
    const c = centers[i]
    const nVec = normalsFrame[i]
    const bVec = binormals[i]
    const baseR = Math.max(0.008, radiusAt(u))

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs
      const theta = v * TAU
      const groove =
        0.65 * Math.sin(fluteLobes * theta + twist * u + seed) +
        0.35 * Math.cos((fluteLobes * 2 - 1) * theta - twist * 0.65 * u + seed * 1.7)
      const r = baseR * (1 + fluteAmp * groove)

      const ct = Math.cos(theta)
      const st = Math.sin(theta)
      p.copy(c)
        .addScaledVector(nVec, ct * r)
        .addScaledVector(bVec, st * r)

      // 硬守護：必要時向外推開，確保絕不侵入屋內半徑
      if (enforceMinCabinR > 0 && p.y <= 2.52) {
        const dx = p.x
        const dz = p.z - CZ
        const radial = Math.hypot(dx, dz)
        if (radial < enforceMinCabinR && radial > 1e-5) {
          const scale = enforceMinCabinR / radial
          p.x = dx * scale
          p.z = CZ + dz * scale
        }
      }

      const idx = i * stride + j
      positions[idx * 3] = p.x
      positions[idx * 3 + 1] = p.y
      positions[idx * 3 + 2] = p.z

      // 底暗頂亮 AO + 樹皮溝槽明暗對比 + 微量朝上受光提亮
      const hT = Math.max(0, Math.min(1, (p.y - baseY) / ySpan))
      if (hT < 0.45) {
        tmpCol.copy(colDark).lerp(colMid, hT / 0.45)
      } else {
        tmpCol.copy(colMid).lerp(colLight, (hT - 0.45) / 0.55)
      }
      const shade = 1 + groove * 0.16 + (nVec.y * ct + bVec.y * st) * 0.06
      colors[idx * 3] = Math.min(1, tmpCol.r * shade)
      colors[idx * 3 + 1] = Math.min(1, tmpCol.g * shade)
      colors[idx * 3 + 2] = Math.min(1, tmpCol.b * shade)
    }
  }

  const indices: number[] = []
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j
      const b = (i + 1) * stride + j
      const c = (i + 1) * stride + (j + 1)
      const d = i * stride + (j + 1)
      // 法線朝外（檢驗: (b-a) = +T, (d-a) = +theta → +T × +theta 指向 +radial）
      indices.push(a, d, b)
      indices.push(b, d, c)
    }
  }

  let capCursor = ringCount * stride
  if (capStart) {
    const tip = centers[0].clone().addScaledVector(tangents[0], -Math.min(0.06, radiusAt(0) * 0.45))
    positions[capCursor * 3] = tip.x
    positions[capCursor * 3 + 1] = tip.y
    positions[capCursor * 3 + 2] = tip.z
    colors[capCursor * 3] = colDark.r
    colors[capCursor * 3 + 1] = colDark.g
    colors[capCursor * 3 + 2] = colDark.b
    for (let j = 0; j < radialSegs; j++) {
      indices.push(capCursor, j, j + 1)
    }
    capCursor++
  }
  if (capEnd) {
    const last = tubularSegs
    const tip = centers[last].clone().addScaledVector(tangents[last], Math.min(0.06, radiusAt(1) * 0.55))
    positions[capCursor * 3] = tip.x
    positions[capCursor * 3 + 1] = tip.y
    positions[capCursor * 3 + 2] = tip.z
    const hT = Math.max(0, Math.min(1, (tip.y - baseY) / ySpan))
    tmpCol.copy(colMid).lerp(colLight, hT)
    colors[capCursor * 3] = tmpCol.r
    colors[capCursor * 3 + 1] = tmpCol.g
    colors[capCursor * 3 + 2] = tmpCol.b
    const baseRing = last * stride
    for (let j = 0; j < radialSegs; j++) {
      indices.push(capCursor, baseRing + j + 1, baseRing + j)
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()

  // 平均 0 與 2π 接縫法線消除縱向接縫暗線
  const nor = geo.getAttribute('normal') as Float32BufferAttribute
  for (let i = 0; i < ringCount; i++) {
    const a = i * stride
    const b = i * stride + radialSegs
    const nx = nor.getX(a) + nor.getX(b)
    const ny = nor.getY(a) + nor.getY(b)
    const nz = nor.getZ(a) + nor.getZ(b)
    const len = Math.hypot(nx, ny, nz) || 1
    nor.setXYZ(a, nx / len, ny / len, nz / len)
    nor.setXYZ(b, nx / len, ny / len, nz / len)
  }
  nor.needsUpdate = true
  return geo
}

/** 建立整圈平滑旋轉高模幾何（附頂點漸層色、360° 接縫法線平均與極點法線防暗斑）。 */
function buildSmoothLathe(
  profile: readonly ProfileNode[],
  segments: number,
  poleNormalY = 1,
): BufferGeometry {
  const pts = profile.map(([r, y]) => new Vector2(r, y))
  const geo = new LatheGeometry(pts, segments, 0, TAU)
  geo.computeVertexNormals()

  const ringLen = profile.length
  const nor = geo.getAttribute('normal') as Float32BufferAttribute
  const posCount = geo.getAttribute('position').count
  const colors = new Float32Array(posCount * 3)
  const palette = profile.map(([, , hex]) => new Color(hex))

  // 1. 平均 0 與 2π 接縫法線
  for (let j = 0; j < ringLen; j++) {
    const a = j
    const b = segments * ringLen + j
    const nx = nor.getX(a) + nor.getX(b)
    const ny = nor.getY(a) + nor.getY(b)
    const nz = nor.getZ(a) + nor.getZ(b)
    const len = Math.hypot(nx, ny, nz) || 1
    nor.setXYZ(a, nx / len, ny / len, nz / len)
    nor.setXYZ(b, nx / len, ny / len, nz / len)
  }

  // 2. 極點法線修正與頂點漸層寫入
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j < ringLen; j++) {
      const idx = i * ringLen + j
      if (profile[j][0] <= 0.005) {
        const yDir = j === 0 && profile.length > 2 && profile[0][1] < profile[profile.length - 1][1]
          ? -poleNormalY
          : poleNormalY
        nor.setXYZ(idx, 0, yDir, 0)
      }
      const c = palette[j]
      colors[idx * 3] = c.r
      colors[idx * 3 + 1] = c.g
      colors[idx * 3 + 2] = c.b
    }
  }
  nor.needsUpdate = true
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geo
}

/** 查詢單調上升蘑菇帽 dome 剖面在高度 y、角度 phi 處的表面位置與單位外法線（供斑點 100% 貼合）。 */
function evalDomeSurface(
  dome: readonly ProfileNode[],
  cx: number,
  cz: number,
  y: number,
  phi: number,
): { x: number; y: number; z: number; nx: number; ny: number; nz: number } {
  const n = dome.length
  let idx = 0
  for (let i = 0; i < n - 1; i++) {
    if (y >= dome[i][1] && y <= dome[i + 1][1]) {
      idx = i
      break
    }
    if (y > dome[i + 1][1]) idx = i
  }
  const [r0, y0] = dome[idx]
  const [r1, y1] = dome[Math.min(n - 1, idx + 1)]
  const t = Math.abs(y1 - y0) > 1e-6 ? Math.max(0, Math.min(1, (y - y0) / (y1 - y0))) : 0
  const r = r0 + (r1 - r0) * t
  const drdy = Math.abs(y1 - y0) > 1e-6 ? (r1 - r0) / (y1 - y0) : 0
  const sPhi = Math.sin(phi)
  const cPhi = Math.cos(phi)
  let nx = sPhi
  let ny = -drdy
  let nz = cPhi
  const inv = 1 / Math.hypot(nx, ny, nz)
  nx *= inv
  ny *= inv
  nz *= inv
  return { x: cx + r * sPhi, y, z: cz + r * cPhi, nx, ny, nz }
}

/** 建立有機圓角平滑苔石或青苔軟墊（indexed 球面變形＋底部平壓＋接縫法線平均＋底暗頂亮 AO）。 */
function buildOrganicRockOrMoss(
  rx: number,
  ry: number,
  rz: number,
  seed: number,
  botColor: number,
  topColor: number,
  flattenBottom = true,
): BufferGeometry {
  const segW = 14
  const segH = 10
  const geo = new SphereGeometry(1, segW, segH)
  const pos = geo.getAttribute('position')
  const v = new Vector3()
  const colors = new Float32Array(pos.count * 3)
  const cBot = new Color(botColor)
  const cTop = new Color(topColor)
  const tmp = new Color()

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const bump =
      1 +
      0.13 * Math.sin(v.x * 3.1 + seed) * Math.cos(v.z * 2.7 - seed * 0.7) +
      0.08 * Math.sin(v.y * 4.2 + v.x * 2.3 + seed * 1.9)
    const x = v.x * rx * bump
    let y = v.y * ry * bump
    const z = v.z * rz * bump
    if (flattenBottom && y < -ry * 0.40) {
      y = -ry * 0.40 + (y + ry * 0.40) * 0.30
    }
    pos.setXYZ(i, x, y, z)

    const hT = Math.max(0, Math.min(1, (y / Math.max(0.05, ry) + 0.55) / 1.45))
    tmp.copy(cBot).lerp(cTop, hT)
    const shade = 0.94 + 0.12 * bump
    colors[i * 3] = Math.min(1, tmp.r * shade)
    colors[i * 3 + 1] = Math.min(1, tmp.g * shade)
    colors[i * 3 + 2] = Math.min(1, tmp.b * shade)
  }
  pos.needsUpdate = true
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()

  // 平均 0 與 2π 經線接縫法線，消除球面直條接縫
  const nor = geo.getAttribute('normal') as Float32BufferAttribute
  const rowLen = segW + 1
  for (let r = 0; r <= segH; r++) {
    const a = r * rowLen
    const b = r * rowLen + segW
    const nx = nor.getX(a) + nor.getX(b)
    const ny = nor.getY(a) + nor.getY(b)
    const nz = nor.getZ(a) + nor.getZ(b)
    const len = Math.hypot(nx, ny, nz) || 1
    nor.setXYZ(a, nx / len, ny / len, nz / len)
    nor.setXYZ(b, nx / len, ny / len, nz / len)
  }
  nor.needsUpdate = true
  return geo
}

/** 建立拱形暖金自發光玻璃面（底部矩形＋上半圓弧，含正規化 [0,1] 平面 UV 對應彩繪玻璃拱窗貼圖）。 */
function buildArchWindowGlass(halfW: number, rectH: number, archH: number): BufferGeometry {
  const arcSegs = 12
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const core = new Color(WIN_CORE)
  const edge = new Color(WIN_EDGE)
  const spanX = Math.max(1e-6, halfW * 2)
  const spanY = Math.max(1e-6, rectH + archH)
  const pushV = (x: number, y: number, z: number, c: Color) => {
    positions.push(x, y, z)
    normals.push(0, 0, 1)
    colors.push(c.r, c.g, c.b)
    uvs.push((x + halfW) / spanX, y / spanY)
  }

  // 中心點（索引 0）
  const midY = rectH * 0.55
  pushV(0, midY, 0.004, core)

  // 外環逆時針點：左下 -> 右下 -> 右肩 -> 圓弧 -> 左肩
  const ring: [number, number][] = [
    [-halfW, 0],
    [halfW, 0],
  ]
  for (let i = 0; i <= arcSegs; i++) {
    const a = (i / arcSegs) * PI
    ring.push([Math.cos(a) * halfW, rectH + Math.sin(a) * archH])
  }

  for (const [rx, ry] of ring) {
    pushV(rx, ry, 0, edge)
  }
  for (let i = 0; i < ring.length; i++) {
    const next = (i + 1) % ring.length
    indices.push(0, 1 + i, 1 + next)
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  return geo
}

/** 建立圓形暖金自發光玻璃面（含正規化 [0,1] 圓盤 UV，收斂於彩繪玻璃核心區防邊角拉伸）。 */
function buildRoundWindowGlass(radius: number): BufferGeometry {
  const segs = 18
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const core = new Color(WIN_CORE)
  const edge = new Color(WIN_EDGE)

  positions.push(0, 0, 0.004)
  normals.push(0, 0, 1)
  colors.push(core.r, core.g, core.b)
  uvs.push(0.5, 0.5)

  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    positions.push(ca * radius, sa * radius, 0)
    normals.push(0, 0, 1)
    colors.push(edge.r, edge.g, edge.b)
    uvs.push(0.5 + ca * 0.44, 0.5 + sa * 0.44)
  }
  for (let i = 0; i < segs; i++) {
    indices.push(0, 1 + i, 1 + ((i + 1) % segs))
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  return geo
}

/**
 * 為聖小熊的自家蘑菇屋掛載「多層橘菇大樹屋」高模外觀擴充外殼（直接以世界座標掛載於 parent）。
 * - 100% 避開室內圓柱 r < 3.46、三扇透空窗、168° 大門與門廊、冷氣室外機、既有煙囪/黃菇小塔樓/天窗與三大節慶門外裝飾
 * - 靜態幾何依 PBR 材質嚴格合併，總計 8 Draw Calls（<= 8 DC）
 * - 不繪製任何 SphereGeometry 樹冠，改由 HERO_HOUSE_CANOPY_ANCHORS 交給外部掛滿透光葉片卡
 */
export function addHeroMushroomHouseExterior(
  parent: Object3D,
  pbr?: PbrLike,
): HeroMushroomHouseHandle {
  const root = new Group()
  root.name = 'heroMushroomHouseExterior'
  parent.add(root)

  const ownGeometries = new Set<BufferGeometry>()
  const ownMaterials = new Set<Material>()
  const ownTextures = new Set<Texture>()
  let disposed = false

  const makeMat = (opts: PbrMatOpts): MeshStandardMaterial => {
    if (pbr) return pbr.create(opts)
    const mat = createFallbackStandard(opts)
    ownMaterials.add(mat)
    return mat
  }

  // 11 類材質合併桶（含踏土色接地細節與合批雙層窗光 Soft Halo + Warm Wall-Spill）
  const barkGeos: BufferGeometry[] = []
  const masonryGeos: BufferGeometry[] = []
  const rockGeos: BufferGeometry[] = []
  const timberGeos: BufferGeometry[] = []
  const plasterGeos: BufferGeometry[] = []
  const capGeos: BufferGeometry[] = []
  const mossGeos: BufferGeometry[] = []
  const soilGeos: BufferGeometry[] = []
  const brassGeos: BufferGeometry[] = []
  const windowGlowGeos: BufferGeometry[] = []
  const windowHaloGeos: BufferGeometry[] = []

  const tmpPos = new Vector3()
  const tmpQuat = new Quaternion()
  const tmpScale = new Vector3()
  const tmpEuler = new Euler(0, 0, 0, 'XYZ')
  const tmpMat = new Matrix4()
  const tmpYawQ = new Quaternion()
  const tmpLocalQ = new Quaternion()

  const composeAt = (
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ): Matrix4 => {
    tmpPos.set(x, y, z)
    tmpEuler.set(rx, ry, rz, 'XYZ')
    tmpQuat.setFromEuler(tmpEuler)
    tmpScale.set(sx, sy, sz)
    return tmpMat.compose(tmpPos, tmpQuat, tmpScale).clone()
  }

  const pushLocalGeo = (
    bucket: BufferGeometry[],
    geo: BufferGeometry,
    cx: number,
    cz: number,
    yaw: number,
    lx: number,
    y: number,
    lz: number,
    lrx = 0,
    lry = 0,
    lrz = 0,
  ) => {
    const [wx, wz] = localToWorldXZ(cx, cz, yaw, lx, lz)
    tmpPos.set(wx, y, wz)
    tmpYawQ.setFromAxisAngle(UP, yaw)
    tmpEuler.set(lrx, lry, lrz, 'XYZ')
    tmpLocalQ.setFromEuler(tmpEuler)
    tmpQuat.copy(tmpYawQ).multiply(tmpLocalQ)
    tmpScale.set(1, 1, 1)
    bucket.push(bakeTransform(geo, tmpMat.compose(tmpPos, tmpQuat, tmpScale)))
  }

  // =========================================================================
  // 1. 盤根錯節粗大古木樹幹與外展扶壁巨根（10 條主巨根 + 4 條交錯根肋）
  //    嚴格 r ∈ [3.62, 4.95]，完全避開 4 處開洞安全扇區、冷氣室外機與庭院小擺飾
  // =========================================================================
  const rootSpecs: readonly {
    pts: readonly [phiDeg: number, r: number, y: number][]
    rBot: number
    rMid: number
    rTop: number
    twist: number
    seed: number
  }[] = [
    // 左後安全實牆扇區（278°..334°，5 條粗大盤繞扶壁巨根，頂端於 r≈3.76 托住主傘底且避開 4.06m 串燈）
    {
      // L1 左前肩主巨幹（正面視角極為搶眼的外展樹裙）
      pts: [
        [279.5, 4.65, -2.25],
        [280.8, 4.22, -1.62],
        [282.5, 3.90, -0.72],
        [284.5, 3.80, 0.34],
        [286.2, 3.77, 1.18],
      ],
      rBot: 0.23,
      rMid: 0.175,
      rTop: 0.14,
      twist: 2.3,
      seed: 1.1,
    },
    {
      // L2 左中厚扶壁根
      pts: [
        [291.0, 4.66, -2.26],
        [292.4, 4.18, -1.58],
        [293.8, 3.88, -0.52],
        [292.2, 3.80, 0.44],
        [290.8, 3.76, 1.19],
      ],
      rBot: 0.22,
      rMid: 0.165,
      rTop: 0.135,
      twist: -2.0,
      seed: 2.4,
    },
    {
      // L3 左後粗主樹幹（對齊兩顆串燈 297° 與 315° 之間的 306° 黃金縫，承接左側巨型樹枝骨架）
      pts: [
        [304.5, 4.68, -2.28],
        [305.0, 4.24, -1.56],
        [305.5, 3.92, -0.45],
        [305.8, 3.82, 0.46],
        [306.0, 3.78, 1.18],
      ],
      rBot: 0.24,
      rMid: 0.19,
      rTop: 0.155,
      twist: 2.5,
      seed: 3.7,
    },
    {
      // L4 左後盤繞根
      pts: [
        [317.8, 4.60, -2.24],
        [317.0, 4.14, -1.58],
        [316.5, 3.88, -0.52],
        [319.0, 3.80, 0.46],
        [321.0, 3.76, 1.19],
      ],
      rBot: 0.21,
      rMid: 0.16,
      rTop: 0.13,
      twist: -2.2,
      seed: 5.1,
    },
    {
      // L5 後左護根（遠離後圓窗 336° 安全邊界與 333° 串燈）
      pts: [
        [329.5, 4.52, -2.22],
        [328.8, 4.08, -1.56],
        [327.8, 3.86, -0.48],
        [328.0, 3.78, 0.46],
        [328.5, 3.76, 1.19],
      ],
      rBot: 0.19,
      rMid: 0.15,
      rTop: 0.125,
      twist: 1.8,
      seed: 6.3,
    },
    // 右後安全實牆扇區（47°..82°，4 條粗大盤繞扶壁巨根）
    {
      // R1 右前肩主樹幹（正面視角飽滿外展，頂端收至 74° 避開 81° 串燈）
      pts: [
        [79.5, 4.62, -2.26],
        [78.6, 4.20, -1.58],
        [77.0, 3.92, -0.48],
        [75.2, 3.84, 0.44],
        [73.5, 3.78, 1.18],
      ],
      rBot: 0.23,
      rMid: 0.185,
      rTop: 0.15,
      twist: -2.4,
      seed: 7.9,
    },
    {
      // R2 右中扶壁根（緊抱右後小橘菇附翼前肩，對齊 63° 與 81° 串燈中間 72°）
      pts: [
        [70.8, 4.52, -2.24],
        [70.4, 4.08, -1.55],
        [69.8, 3.86, -0.46],
        [70.5, 3.80, 0.45],
        [71.2, 3.76, 1.19],
      ],
      rBot: 0.20,
      rMid: 0.16,
      rTop: 0.13,
      twist: 2.1,
      seed: 9.2,
    },
    {
      // R3 右後扶壁根（緊抱右後小橘菇附翼後肩）
      pts: [
        [57.2, 4.52, -2.24],
        [58.0, 4.08, -1.56],
        [58.8, 3.86, -0.46],
        [58.0, 3.80, 0.45],
        [57.0, 3.76, 1.19],
      ],
      rBot: 0.20,
      rMid: 0.16,
      rTop: 0.13,
      twist: -2.0,
      seed: 10.6,
    },
    {
      // R4 右後深根（遠離冷氣室外機 35° 與 45° 串燈）
      pts: [
        [48.5, 4.56, -2.24],
        [49.5, 4.10, -1.56],
        [50.6, 3.86, -0.48],
        [50.4, 3.80, 0.46],
        [50.2, 3.76, 1.19],
      ],
      rBot: 0.21,
      rMid: 0.16,
      rTop: 0.13,
      twist: 2.2,
      seed: 11.8,
    },
    // 後右冷氣機左肩安全縫補位根（與冷氣機保持 >= 0.30 m 淨空，且避開後圓窗 24° 與 27° 串燈）
    {
      pts: [
        [24.8, 4.42, -2.22],
        [24.9, 4.04, -1.56],
        [25.6, 3.84, -0.58],
        [29.5, 3.78, 0.40],
        [33.5, 3.76, 1.19],
      ],
      rBot: 0.15,
      rMid: 0.125,
      rTop: 0.11,
      twist: -1.7,
      seed: 13.4,
    },
  ]

  for (const spec of rootSpecs) {
    const pts = spec.pts.map(([phi, r, y]) => polarWorld(phi, r, y))
    barkGeos.push(
      buildOrganicWoodTube({
        points: pts,
        tubularSegs: 22,
        radialSegs: 11,
        radiusAt: (u) => {
          if (u < 0.35) {
            const k = u / 0.35
            return spec.rBot + (spec.rMid - spec.rBot) * (1 - (1 - k) * (1 - k))
          }
          const k = (u - 0.35) / 0.65
          return spec.rMid + (spec.rTop - spec.rMid) * k
        },
        fluteAmp: 0.15,
        fluteLobes: 5,
        twist: spec.twist,
        seed: spec.seed,
        baseY: -2.28,
        topY: 1.35,
        capStart: false,
        capEnd: true,
        enforceMinCabinR: 3.63,
      }),
    )
  }

  // 4 條斜向盤繞編織的粗古木交錯根（強化古木老樹盤根錯節雕塑感，全在安全扇區內）
  const crossRoots: readonly (readonly [phiDeg: number, r: number, y: number][])[] = [
    [
      [282.0, 4.25, -1.75],
      [290.0, 3.96, -0.95],
      [299.0, 3.92, -0.05],
      [308.0, 3.86, 0.85],
    ],
    [
      [325.0, 4.22, -1.78],
      [318.0, 3.94, -0.92],
      [309.5, 3.90, 0.02],
      [301.5, 3.88, 0.92],
    ],
    [
      [78.0, 4.20, -1.72],
      [71.5, 3.92, -0.86],
      [64.0, 3.86, 0.04],
      [55.5, 3.84, 0.96],
    ],
    [
      [50.0, 4.18, -1.74],
      [56.5, 3.92, -0.82],
      [66.5, 3.88, 0.12],
      [75.5, 3.90, 0.98],
    ],
  ]
  crossRoots.forEach((cr, idx) => {
    barkGeos.push(
      buildOrganicWoodTube({
        points: cr.map(([phi, r, y]) => polarWorld(phi, r, y)),
        tubularSegs: 16,
        radialSegs: 8,
        radiusAt: (u) => 0.125 * (1 - 0.35 * u) * (0.85 + 0.15 * Math.sin(u * PI)),
        fluteAmp: 0.12,
        fluteLobes: 4,
        twist: (idx % 2 === 0 ? 1 : -1) * 1.9,
        seed: 21 + idx * 3.1,
        baseY: -2.0,
        topY: 1.3,
        capStart: true,
        capEnd: true,
        enforceMinCabinR: 3.64,
      }),
    )
  })

  // =========================================================================
  // 2. 左右兩側超壯觀「從樹屋長出的粗樹枝骨架」（每側 1 粗主枝 + 4 次枝 + 8 細枝）
  //    嚴格避開主傘 CAP_OUT、串燈、三扇窗、煙囪、冷氣室外機與 henesysLoop (y < 0.8)
  // =========================================================================
  type BranchDef = {
    pts: readonly [number, number, number][]
    r0: number
    r1: number
    segs: number
    radSegs: number
    flute: number
    seed: number
  }

  const branchSkeletons: readonly BranchDef[] = [
    // --- 左側粗主枝（自 L3 主幹 306° 穿過兩顆串燈 297°/315° 正中空隙，繞開主傘緣後強勁斜上攀升） ---
    {
      pts: [
        [-3.09, 0.88, 7.79], // phi = 306°, r = 3.82（深嵌 L3 主幹，低於串燈 y=1.12）
        [-3.68, 1.34, 8.20], // phi = 306°, r = 4.54（在串燈與主傘最大緣 r=4.20 外側優雅繞升）
        [-4.54, 2.26, 7.28],
        [-5.12, 3.08, 7.02],
        [-5.62, 3.82, 6.82],
      ],
      r0: 0.20,
      r1: 0.085,
      segs: 22,
      radSegs: 10,
      flute: 0.13,
      seed: 31.2,
    },
    // 左側 4 根次枝
    {
      // L-A 左外垂展次枝
      pts: [
        [-4.56, 2.34, 7.16],
        [-5.24, 2.52, 7.20],
        [-5.82, 2.74, 7.16],
      ],
      r0: 0.125,
      r1: 0.052,
      segs: 12,
      radSegs: 8,
      flute: 0.10,
      seed: 33.1,
    },
    {
      // L-B 左前探出次枝（正面視角極具層次）
      pts: [
        [-4.74, 2.66, 7.10],
        [-5.14, 3.16, 6.62],
        [-5.48, 3.68, 6.32],
      ],
      r0: 0.12,
      r1: 0.050,
      segs: 12,
      radSegs: 8,
      flute: 0.10,
      seed: 35.4,
    },
    {
      // L-C 左上主雲次枝
      pts: [
        [-4.86, 2.86, 7.08],
        [-4.76, 3.62, 7.36],
        [-4.62, 4.24, 7.52],
      ],
      r0: 0.125,
      r1: 0.052,
      segs: 12,
      radSegs: 8,
      flute: 0.10,
      seed: 37.8,
    },
    {
      // L-D 左後高冠次枝（襯托既有黃菇小塔樓後方）
      pts: [
        [-4.58, 2.64, 7.24],
        [-4.24, 3.74, 7.78],
        [-3.84, 4.68, 8.14],
      ],
      r0: 0.115,
      r1: 0.048,
      segs: 12,
      radSegs: 8,
      flute: 0.10,
      seed: 39.5,
    },
    // 左側 8 根細枝（深入各樹冠橢球內部）
    { pts: [[-5.20, 2.52, 7.18], [-5.68, 2.32, 7.52], [-6.08, 2.48, 7.66]], r0: 0.056, r1: 0.022, segs: 8, radSegs: 6, flute: 0.06, seed: 41.1 },
    { pts: [[-5.44, 2.60, 7.18], [-5.92, 2.98, 6.92], [-6.18, 3.16, 6.72]], r0: 0.054, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 42.3 },
    { pts: [[-5.12, 3.12, 6.64], [-5.48, 3.32, 6.18], [-5.72, 3.62, 5.96]], r0: 0.054, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 43.7 },
    { pts: [[-5.32, 3.44, 6.46], [-5.18, 3.92, 6.16], [-5.08, 4.18, 6.08]], r0: 0.050, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 44.9 },
    { pts: [[-4.76, 3.58, 7.34], [-5.16, 4.02, 7.56], [-5.36, 4.44, 7.62]], r0: 0.054, r1: 0.022, segs: 8, radSegs: 6, flute: 0.06, seed: 46.2 },
    { pts: [[-4.68, 3.94, 7.45], [-4.38, 4.44, 7.18], [-4.16, 4.66, 7.06]], r0: 0.050, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 47.4 },
    { pts: [[-4.24, 3.74, 7.78], [-3.86, 4.24, 8.34], [-3.52, 4.62, 8.62]], r0: 0.052, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 48.6 },
    { pts: [[-4.04, 4.26, 7.98], [-4.22, 4.82, 8.22], [-4.12, 5.06, 8.36]], r0: 0.048, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 49.8 },

    // --- 右側粗主枝（自 R1/R2 交界 72.5° 穿過兩顆串燈 63°/81° 正中空隙，繞開主傘緣與附翼後昂首展開） ---
    {
      pts: [
        [3.64, 0.88, 6.70], // phi = 72.5°, r = 3.82（深嵌 R1/R2 主幹，低於串燈 y=1.12）
        [4.34, 1.38, 6.84], // phi = 73.5°, r = 4.53（遠離主傘最大緣 r=4.20、串燈與附翼帽頂 1.02）
        [4.60, 2.18, 6.76],
        [5.06, 2.94, 6.86],
        [5.48, 3.62, 6.96],
      ],
      r0: 0.195,
      r1: 0.082,
      segs: 22,
      radSegs: 10,
      flute: 0.13,
      seed: 51.3,
    },
    // 右側 4 根次枝
    {
      // R-A 右外伸展次枝（底高 > 2.2m 遠高於步道）
      pts: [
        [4.62, 2.28, 6.74],
        [5.22, 2.40, 6.94],
        [5.72, 2.52, 7.08],
      ],
      r0: 0.12,
      r1: 0.050,
      segs: 12,
      radSegs: 8,
      flute: 0.10,
      seed: 53.6,
    },
    {
      // R-B 右前探出次枝
      pts: [
        [4.72, 2.56, 6.74],
        [5.08, 3.00, 6.38],
        [5.32, 3.44, 6.18],
      ],
      r0: 0.115,
      r1: 0.048,
      segs: 12,
      radSegs: 8,
      flute: 0.10,
      seed: 55.2,
    },
    {
      // R-C 右上主雲次枝
      pts: [
        [4.84, 2.74, 6.84],
        [4.72, 3.46, 7.16],
        [4.58, 4.02, 7.42],
      ],
      r0: 0.12,
      r1: 0.050,
      segs: 12,
      radSegs: 8,
      flute: 0.10,
      seed: 57.1,
    },
    {
      // R-D 右後高冠次枝（自小橘菇附翼上方高高罩出，遠離煙囪）
      pts: [
        [4.54, 2.46, 6.96],
        [4.24, 3.52, 7.66],
        [3.90, 4.42, 8.22],
      ],
      r0: 0.11,
      r1: 0.046,
      segs: 12,
      radSegs: 8,
      flute: 0.10,
      seed: 59.4,
    },
    // 右側 8 根細枝
    { pts: [[5.18, 2.38, 6.92], [5.62, 2.18, 7.36], [5.96, 2.32, 7.52]], r0: 0.054, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 61.2 },
    { pts: [[5.40, 2.46, 7.00], [5.86, 2.78, 6.72], [6.06, 2.94, 6.56]], r0: 0.052, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 62.5 },
    { pts: [[5.06, 2.98, 6.40], [5.38, 3.16, 6.02], [5.58, 3.42, 5.88]], r0: 0.052, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 63.8 },
    { pts: [[5.22, 3.26, 6.26], [5.08, 3.72, 6.04], [4.96, 3.96, 5.96]], r0: 0.048, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 64.9 },
    { pts: [[4.74, 3.42, 7.14], [5.10, 3.86, 7.42], [5.28, 4.24, 7.54]], r0: 0.052, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 66.1 },
    { pts: [[4.66, 3.78, 7.30], [4.36, 4.22, 7.08], [4.16, 4.44, 6.96]], r0: 0.048, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 67.3 },
    { pts: [[4.24, 3.52, 7.66], [3.86, 4.02, 8.28], [3.58, 4.38, 8.60]], r0: 0.050, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 68.7 },
    { pts: [[4.06, 4.04, 7.96], [4.24, 4.56, 8.32], [4.16, 4.80, 8.48]], r0: 0.046, r1: 0.020, segs: 8, radSegs: 6, flute: 0.06, seed: 69.9 },
  ]

  for (const b of branchSkeletons) {
    barkGeos.push(
      buildOrganicWoodTube({
        points: b.pts.map(([x, y, z]) => new Vector3(x, y, z)),
        tubularSegs: b.segs,
        radialSegs: b.radSegs,
        radiusAt: (u) => b.r0 + (b.r1 - b.r0) * Math.pow(u, 0.85),
        fluteAmp: b.flute,
        fluteLobes: 4,
        twist: 1.5,
        seed: b.seed,
        baseY: 0.85,
        topY: 4.9,
        capStart: true,
        capEnd: true,
        enforceMinCabinR: 3.63,
      }),
    )
  }

  // =========================================================================
  // 輔助建構子：塔樓精緻拱窗、十字圓窗、雙層窗光光暈與高模蘑菇帽（含放射菌褶與法線貼合白斑）
  // =========================================================================
  const addWindowDoubleHalo = (
    cx: number,
    cz: number,
    phi: number,
    haloZ: number,
    centerY: number,
    haloW: number,
    haloH: number,
    spillDropY: number,
    spillZ: number,
  ) => {
    // 1. 窗外柔邊暖橘 Soft Halo
    const haloCard = paintVertexColor(new PlaneGeometry(haloW, haloH), HALO_WARM)
    pushLocalGeo(windowHaloGeos, haloCard, cx, cz, phi, 0, centerY, haloZ)
    // 2. 緊貼窗下牆面／塔身的 Warm Wall-Spill 暖光溢彩
    const spillCard = paintVertexColor(new PlaneGeometry(haloW * 1.12, haloH * 0.88), SPILL_WARM)
    pushLocalGeo(windowHaloGeos, spillCard, cx, cz, phi, 0, centerY - spillDropY, spillZ, 0.08, 0, 0)
  }

  const addArchWindow = (
    cx: number,
    cz: number,
    wallR: number,
    baseY: number,
    phiDeg: number,
    halfW: number,
    rectH: number,
    archH: number,
  ) => {
    const phi = phiDeg * DEG
    const glassZ = wallR + 0.022
    const frameZ = wallR + 0.014

    // 1. 暖金拱形自發光窗面
    pushLocalGeo(windowGlowGeos, buildArchWindowGlass(halfW - 0.015, rectH, archH - 0.01), cx, cz, phi, 0, baseY, glassZ)
    // 1B. 雙層窗光 Soft Halo + 窗下牆面 Warm Wall-Spill
    addWindowDoubleHalo(
      cx,
      cz,
      phi,
      glassZ + 0.095,
      baseY + (rectH + archH) * 0.50,
      halfW * 4.4,
      (rectH + archH) * 2.15,
      rectH * 0.72 + 0.14,
      glassZ + 0.045,
    )

    // 2. 深木左右直窗框 + 蜂蜜木窗台 + 圓拱木框 + 細木十字格
    for (const s of [-1, 1]) {
      const jamb = paintVertexColor(new BoxGeometry(0.062, rectH + 0.04, 0.09), TIMBER_DARK)
      pushLocalGeo(timberGeos, jamb, cx, cz, phi, s * (halfW + 0.018), baseY + rectH * 0.5, frameZ)
    }
    const sill = paintVertexColor(new BoxGeometry(halfW * 2 + 0.16, 0.052, 0.14), TIMBER_HONEY)
    pushLocalGeo(timberGeos, sill, cx, cz, phi, 0, baseY - 0.018, frameZ + 0.02)

    const archSegs = 9
    for (let k = 0; k < archSegs; k++) {
      const a = ((k + 0.5) / archSegs) * PI
      const lx = Math.cos(a) * (halfW + 0.018)
      const ly = baseY + rectH + Math.sin(a) * (archH + 0.015)
      const rotZ = Math.atan2(Math.cos(a) * (archH + 0.015), -Math.sin(a) * (halfW + 0.018))
      const segW = (PI * Math.max(halfW, archH)) / archSegs + 0.032
      const seg = paintVertexColor(new BoxGeometry(segW, 0.062, 0.095 + (k & 1) * 0.008), TIMBER_DARK)
      pushLocalGeo(timberGeos, seg, cx, cz, phi, lx, ly, frameZ, 0, 0, rotZ)
    }
    // 細十字木格與中央黃銅小釘
    const hBar = paintVertexColor(new BoxGeometry(halfW * 2 - 0.02, 0.028, 0.036), TIMBER_MID)
    pushLocalGeo(timberGeos, hBar, cx, cz, phi, 0, baseY + rectH * 0.65, glassZ + 0.014)
    const vBar = paintVertexColor(new BoxGeometry(0.028, rectH + archH - 0.02, 0.034), TIMBER_MID)
    pushLocalGeo(timberGeos, vBar, cx, cz, phi, 0, baseY + (rectH + archH) * 0.5, glassZ + 0.014)
    const stud = paintVertexColor(new SphereGeometry(0.024, 8, 6), BRASS)
    pushLocalGeo(brassGeos, stud, cx, cz, phi, 0, baseY + rectH * 0.65, glassZ + 0.032)
  }

  const addRoundCrossWindow = (
    cx: number,
    cz: number,
    wallR: number,
    centerY: number,
    phiDeg: number,
    radius: number,
  ) => {
    const phi = phiDeg * DEG
    const glassZ = wallR + 0.028
    const frameZ = wallR + 0.018

    // 1. 圓形暖金發光窗
    pushLocalGeo(windowGlowGeos, buildRoundWindowGlass(radius - 0.01), cx, cz, phi, 0, centerY, glassZ)
    // 1B. 雙層窗光 Soft Halo + 窗下塔身 Warm Wall-Spill
    addWindowDoubleHalo(
      cx,
      cz,
      phi,
      glassZ + 0.095,
      centerY,
      radius * 4.4,
      radius * 4.4,
      radius * 1.35 + 0.08,
      glassZ + 0.045,
    )
    // 2. 深木圓環厚窗框（TorusGeometry 預設在 XY 平面，法線朝 +Z）
    const ring = paintVertexColor(new TorusGeometry(radius + 0.018, 0.038, 8, 22), TIMBER_DARK)
    pushLocalGeo(timberGeos, ring, cx, cz, phi, 0, centerY, frameZ)
    const innerRim = paintVertexColor(new TorusGeometry(radius - 0.006, 0.016, 6, 20), TIMBER_HONEY)
    pushLocalGeo(timberGeos, innerRim, cx, cz, phi, 0, centerY, frameZ + 0.018)
    // 3. 十字細木窗格＋中央黃銅圓釘
    const barH = paintVertexColor(new BoxGeometry(radius * 1.94, 0.030, 0.036), TIMBER_MID)
    const barV = paintVertexColor(new BoxGeometry(0.030, radius * 1.94, 0.034), TIMBER_MID)
    pushLocalGeo(timberGeos, barH, cx, cz, phi, 0, centerY, glassZ + 0.014)
    pushLocalGeo(timberGeos, barV, cx, cz, phi, 0, centerY, glassZ + 0.014)
    const stud = paintVertexColor(new SphereGeometry(0.026, 8, 6), BRASS_WARM)
    pushLocalGeo(brassGeos, stud, cx, cz, phi, 0, centerY, glassZ + 0.032)
  }

  const addMushroomCapAssembly = (
    cx: number,
    cz: number,
    profile: readonly ProfileNode[],
    domeStartIdx: number,
    gillInnerR: number,
    gillOuterR: number,
    gillY: number,
    gillCount: number,
    spots: readonly [phiDeg: number, y: number, dia: number][],
  ) => {
    const capGeo = buildSmoothLathe(profile, 48, 1)
    capGeos.push(bakeTransform(capGeo, composeAt(cx, 0, cz)))

    // 傘下放射狀淺奶油菌褶
    const gillLen = Math.max(0.08, gillOuterR - gillInnerR)
    const gillMidR = (gillInnerR + gillOuterR) * 0.5
    for (let i = 0; i < gillCount; i++) {
      const a = (i / gillCount) * TAU
      const gCol = i % 2 === 0 ? CREAM_GILL_A : CREAM_GILL_B
      const gill = paintVertexColor(new BoxGeometry(0.024, 0.048, gillLen), gCol)
      pushLocalGeo(capGeos, gill, cx, cz, a, 0, gillY, gillMidR, 0.12, 0, 0)
    }

    // 法線精準貼合奶油白圓斑點
    const dome = profile.slice(domeStartIdx)
    const q = new Quaternion()
    const nVec = new Vector3()
    const spotScale = new Vector3()
    for (const [deg, y, dia] of spots) {
      const s = evalDomeSurface(dome, cx, cz, y, deg * DEG)
      const embed = 0.018
      nVec.set(s.nx, s.ny, s.nz).normalize()
      q.setFromUnitVectors(UP, nVec)
      tmpPos.set(s.x - nVec.x * embed, s.y - nVec.y * embed, s.z - nVec.z * embed)
      spotScale.set(dia, 0.082, dia)
      const spotGeo = paintVertexColor(new SphereGeometry(0.5, 14, 10), CREAM_SPOT)
      capGeos.push(bakeTransform(spotGeo, tmpMat.compose(tmpPos, q, spotScale)))
    }
  }

  // =========================================================================
  // 3A. 頂端高聳黃菇雙層瞭望尖塔（中心 (0.58, *, 5.38)，拔高輪廓至 y = 7.26 m！）
  //     穹頂抬高後，塔座收在內外殼之間，避開室內吊燈。
  // =========================================================================
  {
    const tx = 0.58
    const tz = 5.38

    // CAP_IN reaches 4.38. The outer shell still covers the foot at r=1.53.
    const baseStoneProfile: ProfileNode[] = [
      [.92, 4.405, STONE_DARK],
      [.88, 4.48, STONE_MID],
      [.84, 4.58, STONE_LIGHT],
    ]
    masonryGeos.push(bakeTransform(buildSmoothLathe(baseStoneProfile, 40, 1), composeAt(tx, 0, tz)))

    // 上層挑台厚雕木圓環（對標參考圖頂塔的雙重木環線腳）
    const midBalconyRing: ProfileNode[] = [
      [0.72, 4.50, TIMBER_DARK],
      [0.94, 4.56, TIMBER_MID],
      [0.98, 4.65, TIMBER_DARK],
      [0.94, 4.74, TIMBER_HONEY],
      [0.80, 4.78, TIMBER_DARK],
    ]
    timberGeos.push(bakeTransform(buildSmoothLathe(midBalconyRing, 40, 1), composeAt(tx, 0, tz)))

    // 3. 上層瞭望塔身（40 邊 cottage-brick 灰石砌塔身，高 0.80 m）
    const upperTowerProfile: ProfileNode[] = [
      [0.82, 4.74, STONE_DARK],
      [0.80, 5.14, STONE_MID],
      [0.83, 5.52, STONE_LIGHT],
    ]
    masonryGeos.push(bakeTransform(buildSmoothLathe(upperTowerProfile, 40, 1), composeAt(tx, 0, tz)))

    // 上層塔頂檐下雕木環樑 + 8 根外露深木直柱
    const topRingProfile: ProfileNode[] = [
      [0.82, 5.46, TIMBER_DARK],
      [0.96, 5.52, TIMBER_MID],
      [0.94, 5.62, TIMBER_DARK],
      [0.78, 5.64, TIMBER_DARK],
    ]
    timberGeos.push(bakeTransform(buildSmoothLathe(topRingProfile, 40, 1), composeAt(tx, 0, tz)))

    // 過濾跳過任何落入 3 扇圓窗（180°, 125°, 235°）中心角 ±20°（涵蓋 ±18°）內的直立木骨柱，確保窗扇 100% 無劈半穿模！
    const spireWindowDegs = [180, 125, 235] as const
    for (let i = 0; i < 8; i++) {
      const deg = (i / 8) * 360 + 22.5
      if (isNearAnyWindowDeg(deg, spireWindowDegs, 20)) continue
      const a = deg * DEG
      const post = paintVertexColor(new CylinderGeometry(0.044, 0.048, 0.80, 8), TIMBER_DARK, TIMBER_MID)
      pushLocalGeo(timberGeos, post, tx, tz, a, 0, 5.13, 0.82)
    }

    // 3 扇經典十字發光小圓窗（朝前大門 180°、右前 125°、左前 235°，完全還原原圖頂塔！）
    for (const wDeg of spireWindowDegs) {
      addRoundCrossWindow(tx, tz, 0.81, 5.14, wDeg, 0.21)
    }

    // 4. 48 邊飽滿奶油檸檬黃尖頂蘑菇帽（y = 5.54 .. 7.08，最大外徑 2.46 m）
    const spireYellowCap: ProfileNode[] = [
      [0.76, 5.60, 0xead79b],
      [1.06, 5.54, 0xfcf2c2], // 柔暖奶油亮底邊
      [1.20, 5.60, 0xf9e786],
      [1.23, 5.72, 0xf4d856], // 最寬處
      [1.18, 5.92, 0xf2d149],
      [1.04, 6.16, 0xedc43e],
      [0.82, 6.42, 0xe7b835],
      [0.54, 6.68, 0xe2ad2f],
      [0.26, 6.90, 0xdda22b],
      [0.08, 7.03, 0xd89b28],
      [0.002, 7.08, 0xd89b28],
    ]
    addMushroomCapAssembly(
      tx,
      tz,
      spireYellowCap,
      3,
      0.78,
      1.12,
      5.57,
      20,
      [
        [155, 6.02, 0.28],
        [215, 6.06, 0.30],
        [295, 6.04, 0.27],
        [45, 6.05, 0.28],
        [185, 6.52, 0.23],
        [350, 6.50, 0.22],
      ],
    )

    // 5. 頂端黃銅尖飾（收束至 y = 7.26 m）
    brassGeos.push(
      bakeTransform(
        paintVertexColor(new CylinderGeometry(0.032, 0.055, 0.14, 12), BRASS, BRASS_WARM),
        composeAt(tx, 7.12, tz),
      ),
    )
    brassGeos.push(
      bakeTransform(
        paintVertexColor(new SphereGeometry(0.072, 12, 10), BRASS_WARM),
        composeAt(tx, 7.20, tz),
      ),
    )
  }

  // =========================================================================
  // 3B. 左側偏高二層小橘菇閣樓（中心 (-1.64, *, 4.27)，phi = 232°, r = 2.08）
  //     主傘 CAP_LIFT 後傘面在閣樓中心 y≈4.28、拱窗處 y≈4.03；整座抬高 +0.95，
  //     拱窗 y=4.33..4.74 完整露出傘面（舊 y=3.38..3.79 整扇埋在雙殼之間看不見），
  //     石座底 y=3.89 仍深嵌傘面、錯開既有左後黃菇小塔樓與正前 dormer
  // =========================================================================
  {
    const lx = -1.64
    const lz = 4.27

    // 1. 底部石砌座環（40 邊 cottage-brick，深嵌主傘外斜面 y ≈ 4.28）
    const loftStoneBase: ProfileNode[] = [
      [0.72, 3.89, STONE_DARK],
      [0.70, 4.11, STONE_MID],
      [0.67, 4.21, STONE_LIGHT],
    ]
    masonryGeos.push(bakeTransform(buildSmoothLathe(loftStoneBase, 40, 1), composeAt(lx, 0, lz)))

    // 2. 奶油灰泥圓塔身（40 邊 plaster-cream，y = 4.19 .. 4.97）
    const loftWallProfile: ProfileNode[] = [
      [0.64, 4.19, PLASTER_SHADOW],
      [0.62, 4.59, PLASTER_CREAM],
      [0.64, 4.97, PLASTER_BRIGHT],
    ]
    plasterGeos.push(bakeTransform(buildSmoothLathe(loftWallProfile, 40, 1), composeAt(lx, 0, lz)))

    // 上下倒角深木環樑 + 6 根深木骨柱
    for (const [ry, rad] of [[4.21, 0.72], [4.95, 0.73]] as const) {
      const ringGeo = paintVertexColor(new TorusGeometry(rad - 0.04, 0.048, 8, 32), TIMBER_DARK)
      timberGeos.push(bakeTransform(ringGeo, composeAt(lx, ry, lz, PI / 2, 0, 0)))
    }
    // 6 根深木骨柱旋轉相位至 42°（42°/102°/162°/222°/282°/342°），與兩扇拱窗（196°/248°）最小角距 26° >= 20°，並附帶 ±20° 過濾防線
    const loftWindowDegs = [196, 248] as const
    for (let i = 0; i < 6; i++) {
      const deg = (i / 6) * 360 + 42
      if (isNearAnyWindowDeg(deg, loftWindowDegs, 20)) continue
      const a = deg * DEG
      const col = paintVertexColor(new CylinderGeometry(0.042, 0.046, 0.78, 8), TIMBER_DARK, TIMBER_MID)
      pushLocalGeo(timberGeos, col, lx, lz, a, 0, 4.58, 0.64)
    }

    // 2 扇暖金拱形發光窗（朝正前偏左 196° 與左側 248°）
    addArchWindow(lx, lz, 0.63, 4.33, 196, 0.17, 0.25, 0.16)
    addArchWindow(lx, lz, 0.63, 4.33, 248, 0.17, 0.25, 0.16)

    // 3. 48 邊飽滿橘紅小菇帽（y = 4.91 .. 5.89，最大半徑 0.94 m）＋奶油白斑
    const loftOrangeCap: ProfileNode[] = [
      [0.60, 4.97, 0xe8d5ac],
      [0.82, 4.91, 0xfbf0d4], // 明亮奶油亮底邊
      [0.91, 4.97, 0xf3a342],
      [0.94, 5.09, 0xee7b2e], // 最大外徑
      [0.88, 5.27, 0xe56429],
      [0.74, 5.47, 0xdc5525],
      [0.52, 5.67, 0xd14922],
      [0.24, 5.82, 0xc84120],
      [0.002, 5.89, 0xc63f20],
    ]
    addMushroomCapAssembly(
      lx,
      lz,
      loftOrangeCap,
      3,
      0.62,
      0.86,
      4.94,
      18,
      [
        [176, 5.31, 0.24],
        [232, 5.33, 0.25],
        [296, 5.30, 0.23],
        [30, 5.31, 0.24],
        [112, 5.32, 0.22],
        [208, 5.65, 0.19],
      ],
    )
  }

  // =========================================================================
  // 3C. 右後下層小橘菇附翼（中心 (3.94, *, 7.47)，phi = 64°, r = 4.38）
  //     緊抱古木主幹右側，完全避開室內圓柱 r<3.46、右窗 84°..132°、冷氣室外機與主傘串燈
  // =========================================================================
  {
    const wingPos = polarWorld(64, 4.38, 0)
    const wx = wingPos.x
    const wz = wingPos.z

    // 1. 紮根草坡的石砌圓形地基（y = -2.26 .. -1.42，cottage-brick）
    const wingBaseProfile: ProfileNode[] = [
      [0.62, -2.26, STONE_DARK],
      [0.60, -1.82, STONE_MID],
      [0.57, -1.48, STONE_LIGHT],
      [0.52, -1.42, STONE_DARK],
    ]
    masonryGeos.push(bakeTransform(buildSmoothLathe(wingBaseProfile, 36, 1), composeAt(wx, 0, wz)))

    // 2. 圓潤鼓肚奶油灰泥牆身（對標參考圖右下角可愛微鼓肚小紅菇附翼！y = -1.44 .. +0.06）
    const wingPlasterProfile: ProfileNode[] = [
      [0.50, -1.44, PLASTER_SHADOW],
      [0.54, -1.08, PLASTER_CREAM],
      [0.54, -0.60, PLASTER_BRIGHT],
      [0.50, -0.18, PLASTER_CREAM],
      [0.47, 0.06, PLASTER_SHADOW],
    ]
    plasterGeos.push(bakeTransform(buildSmoothLathe(wingPlasterProfile, 40, 1), composeAt(wx, 0, wz)))

    // 上下雕木裝飾環與 5 根深木骨柱
    const botTrim = paintVertexColor(new TorusGeometry(0.53, 0.042, 8, 28), TIMBER_DARK)
    timberGeos.push(bakeTransform(botTrim, composeAt(wx, -1.42, wz, PI / 2, 0, 0)))
    const topTrim = paintVertexColor(new TorusGeometry(0.50, 0.042, 8, 28), TIMBER_DARK)
    timberGeos.push(bakeTransform(topTrim, composeAt(wx, 0.04, wz, PI / 2, 0, 0)))

    // 5 根深木骨柱旋轉相位至 70°（70°/142°/214°/286°/358°），與兩扇拱窗（98°/42°）最小角距 28° >= 20°，並附帶 ±20° 過濾防線
    const wingWindowDegs = [98, 42] as const
    for (let i = 0; i < 5; i++) {
      const deg = (i / 5) * 360 + 70
      if (isNearAnyWindowDeg(deg, wingWindowDegs, 20)) continue
      const a = deg * DEG
      const col = paintVertexColor(new CylinderGeometry(0.036, 0.042, 1.46, 8), TIMBER_DARK, TIMBER_MID)
      pushLocalGeo(timberGeos, col, wx, wz, a, 0, -0.69, 0.51)
    }

    // 2 扇小暖金拱窗（朝右前外側 98° 與右後 42°，與主屋右圓拱窗互不遮擋）
    addArchWindow(wx, wz, 0.53, -1.00, 98, 0.16, 0.34, 0.17)
    addArchWindow(wx, wz, 0.53, -1.00, 42, 0.15, 0.32, 0.16)

    // 3. 48 邊飽滿尖潤小橘菇帽（y = 0.00 .. 1.02 < 主傘底 1.12，半徑 0.78 m → 最近屋心 r = 3.60 > 3.46！）
    const wingOrangeCap: ProfileNode[] = [
      [0.45, 0.06, 0xe8d5ac],
      [0.68, 0.00, 0xfbf0d4], // 柔暖奶油亮底邊
      [0.76, 0.06, 0xf39e3e],
      [0.78, 0.18, 0xed772d], // 最大外徑（最內點 r = 4.38 - 0.78 = 3.60 > 3.46）
      [0.72, 0.36, 0xe36028],
      [0.58, 0.58, 0xd95124],
      [0.38, 0.78, 0xcf4722],
      [0.16, 0.94, 0xc74020],
      [0.002, 1.02, 0xc53e20],
    ]
    addMushroomCapAssembly(
      wx,
      wz,
      wingOrangeCap,
      3,
      0.47,
      0.70,
      0.03,
      16,
      [
        [85, 0.42, 0.22],
        [152, 0.44, 0.21],
        [28, 0.43, 0.21],
        [312, 0.42, 0.20],
        [112, 0.72, 0.17],
      ],
    )

    // 4. 連接附翼與主樹幹的兩條短粗古木擁抱根臂（讓附翼自然長在大樹幹側）
    for (const [phiStem, y0, y1] of [[68.5, -1.55, -1.15], [60.0, -0.35, -0.08]] as const) {
      const p0 = polarWorld(phiStem, 3.88, y0)
      const p1 = polarWorld(64.0, 4.18, (y0 + y1) * 0.5)
      const p2 = polarWorld(64.0, 4.32, y1)
      barkGeos.push(
        buildOrganicWoodTube({
          points: [p0, p1, p2],
          tubularSegs: 8,
          radialSegs: 7,
          radiusAt: (u) => 0.14 - 0.04 * u,
          fluteAmp: 0.10,
          fluteLobes: 4,
          twist: 1.2,
          seed: phiStem,
          baseY: -2.0,
          topY: 0.4,
          capStart: true,
          capEnd: true,
          enforceMinCabinR: 3.64,
        }),
      )
    }
  }

  // =========================================================================
  // 4. 基座多邊形野石圍邊（12 塊圓角石）＋ 青苔軟墊（14 片）
  //    集中簇擁於左後／右後／後右古木巨根腳邊 r ∈ [3.70, 4.16]，100% 避開窗門、步道、冷氣機與既有苔岩
  // =========================================================================
  const stonePlacements: readonly [phiDeg: number, r: number, y: number, sx: number, sy: number, sz: number][] = [
    // 左後古木巨根腳邊（避開既有苔岩角度 280°, 314°, 344° 與後圓窗 336°..24°）
    [284.5, 4.00, FLOOR_Y - 0.08, 0.34, 0.22, 0.30],
    [295.5, 4.08, FLOOR_Y - 0.06, 0.38, 0.24, 0.32],
    [303.5, 4.02, FLOOR_Y - 0.08, 0.33, 0.21, 0.29],
    [310.0, 3.96, FLOOR_Y - 0.09, 0.31, 0.20, 0.28],
    [321.5, 4.06, FLOOR_Y - 0.07, 0.36, 0.23, 0.31],
    [326.8, 3.98, FLOOR_Y - 0.08, 0.32, 0.20, 0.28],
    [332.5, 3.92, FLOOR_Y - 0.10, 0.30, 0.19, 0.27],
    // 右後古木巨根與附翼腳邊（避開冷氣 27°..44°、既有苔岩 46°/80° 與步道）
    [51.5, 4.00, FLOOR_Y - 0.08, 0.34, 0.22, 0.30],
    [55.8, 4.10, FLOOR_Y - 0.07, 0.32, 0.21, 0.29],
    [73.8, 4.06, FLOOR_Y - 0.07, 0.35, 0.23, 0.31],
    [82.5, 3.94, FLOOR_Y - 0.09, 0.30, 0.19, 0.27],
    // 後右冷氣左肩安全縫野石
    [25.2, 3.96, FLOOR_Y - 0.09, 0.28, 0.18, 0.26],
  ]

  stonePlacements.forEach(([phiDeg, r, y, sx, sy, sz], i) => {
    const p = polarWorld(phiDeg, r, y)
    const rock = buildOrganicRockOrMoss(
      sx,
      sy,
      sz,
      101 + i * 7.3,
      STONE_DARK,
      i % 2 === 0 ? STONE_LIGHT : STONE_MID,
      true,
    )
    bakeTransform(rock, composeAt(p.x, p.y, p.z, 0, phiDeg * DEG + seeded(i) * 1.4, 0))
    rockGeos.push(rock)
  })

  const mossPlacements: readonly [phiDeg: number, r: number, y: number, sx: number, sy: number, sz: number][] = [
    [278.5, 4.12, FLOOR_Y - 0.08, 0.40, 0.14, 0.34],
    [287.5, 4.12, FLOOR_Y - 0.07, 0.44, 0.15, 0.37],
    [298.5, 4.14, FLOOR_Y - 0.07, 0.45, 0.16, 0.38],
    [308.0, 4.10, FLOOR_Y - 0.08, 0.42, 0.14, 0.36],
    [318.5, 4.12, FLOOR_Y - 0.07, 0.42, 0.15, 0.36],
    [328.0, 4.06, FLOOR_Y - 0.08, 0.39, 0.14, 0.34],
    [334.0, 3.96, FLOOR_Y - 0.09, 0.35, 0.13, 0.31],
    [24.8, 4.04, FLOOR_Y - 0.09, 0.33, 0.13, 0.30],
    [48.5, 4.10, FLOOR_Y - 0.08, 0.41, 0.14, 0.35],
    [54.5, 4.14, FLOOR_Y - 0.08, 0.39, 0.14, 0.34],
    [71.5, 4.14, FLOOR_Y - 0.08, 0.40, 0.14, 0.35],
    [79.5, 4.12, FLOOR_Y - 0.07, 0.42, 0.15, 0.36],
    // 附翼基座前後外側青苔軟墊
    [60.0, 4.84, FLOOR_Y - 0.08, 0.36, 0.14, 0.32],
    [68.0, 4.84, FLOOR_Y - 0.08, 0.36, 0.14, 0.32],
    // 主屋正面門廊左右肩角與踏階兩側青苔接地軟墊（100% 避開 168° 門廊步道與門扇）
    [142.0, 4.02, FLOOR_Y - 0.09, 0.38, 0.12, 0.32],
    [149.5, 4.24, FLOOR_Y - 0.10, 0.34, 0.11, 0.30],
    [191.0, 4.24, FLOOR_Y - 0.10, 0.35, 0.11, 0.30],
    [199.5, 4.04, FLOOR_Y - 0.09, 0.39, 0.12, 0.33],
    [154.0, 4.58, FLOOR_Y - 0.11, 0.28, 0.09, 0.26],
    [186.5, 4.56, FLOOR_Y - 0.11, 0.29, 0.09, 0.26],
  ]

  mossPlacements.forEach(([phiDeg, r, y, sx, sy, sz], i) => {
    const p = polarWorld(phiDeg, r, y)
    const pad = buildOrganicRockOrMoss(
      sx,
      sy,
      sz,
      211 + i * 5.9,
      MOSS_DARK,
      i % 2 === 0 ? MOSS_LIGHT : MOSS_MID,
      true,
    )
    bakeTransform(pad, composeAt(p.x, p.y, p.z, 0, phiDeg * DEG + i * 0.6, 0))
    mossGeos.push(pad)
  })

  // 4B. 屋周門廊踏土色接地細節（低平啞光踩踏泥土斑塊，頂面壓在 FLOOR_Y - 0.028 以下不遮蓋門廊木板）
  const porchSoilPlacements: readonly [phiDeg: number, r: number, y: number, sx: number, sy: number, sz: number][] = [
    [168.0, 4.42, FLOOR_Y - 0.10, 1.05, 0.072, 0.56],
    [162.5, 4.72, FLOOR_Y - 0.11, 0.64, 0.064, 0.44],
    [174.5, 4.74, FLOOR_Y - 0.11, 0.66, 0.064, 0.44],
    [155.5, 4.22, FLOOR_Y - 0.10, 0.48, 0.068, 0.36],
    [182.0, 4.24, FLOOR_Y - 0.10, 0.50, 0.068, 0.36],
    [146.0, 3.92, FLOOR_Y - 0.10, 0.44, 0.066, 0.34],
    [194.0, 3.92, FLOOR_Y - 0.10, 0.44, 0.066, 0.34],
  ]
  porchSoilPlacements.forEach(([phiDeg, r, y, sx, sy, sz], i) => {
    const p = polarWorld(phiDeg, r, y)
    const patch = buildOrganicRockOrMoss(
      sx,
      sy,
      sz,
      337 + i * 9.1,
      SOIL_DARK,
      SOIL_MID,
      true,
    )
    bakeTransform(patch, composeAt(p.x, p.y, p.z, 0, phiDeg * DEG + i * 0.4, 0))
    soilGeos.push(patch)
  })

  // 4C. 左右主屋圓拱窗為可透視室內的真透明窗，不在窗框外貼模糊黃光片以免糊住窗櫺與室內景色。

  // =========================================================================
  // 5. 建立 PBR 材質並組裝 9 個靜態合併 Mesh
  // =========================================================================
  const barkMat = makeMat({
    kind: 'ancient-bark',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.88,
    metalness: 0.0,
    tileScale: 0.55,
    normalScale: 1.35,
    albedoStrength: 0.72,
    envMapIntensity: 0.38,
    triplanar: true,
  })
  barkMat.shadowSide = DoubleSide

  const masonryMat = makeMat({
    kind: 'cottage-brick',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.88,
    metalness: 0.0,
    tileScale: 0.82,
    normalScale: 0.92,
    albedoStrength: 0.68,
    envMapIntensity: 0.45,
    triplanar: true,
  })
  masonryMat.shadowSide = DoubleSide

  const rockMat = makeMat({
    kind: 'stone-crazy-wall',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.90,
    metalness: 0.0,
    tileScale: 0.78,
    normalScale: 0.92,
    albedoStrength: 0.74,
    envMapIntensity: 0.45,
    triplanar: true,
  })
  rockMat.shadowSide = DoubleSide

  const timberMat = makeMat({
    kind: 'timber-carved',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.74,
    metalness: 0.0,
    tileScale: 0.92,
    normalScale: 0.85,
    albedoStrength: 0.60,
    envMapIntensity: 0.42,
    triplanar: true,
  })

  const plasterMat = makeMat({
    kind: 'plaster-cream',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.88,
    metalness: 0.0,
    tileScale: 0.90,
    normalScale: 0.65,
    albedoStrength: 0.52,
    envMapIntensity: 0.55,
    triplanar: true,
  })
  plasterMat.shadowSide = DoubleSide

  const capMat = makeMat({
    kind: 'mushroom-cap',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.58,
    metalness: 0.0,
    tileScale: 0.68,
    normalScale: 0.62,
    albedoStrength: 0.68,
    envMapIntensity: 0.62,
    subsurface: 0.16,
    triplanar: true,
  })
  capMat.shadowSide = DoubleSide

  const mossMat = makeMat({
    kind: 'ancient-moss',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.88,
    metalness: 0.0,
    tileScale: 0.85,
    normalScale: 0.82,
    albedoStrength: 0.64,
    envMapIntensity: 0.50,
    subsurface: 0.12,
    triplanar: true,
  })

  const soilMat = makeMat({
    kind: 'meadow-grass',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.94,
    metalness: 0.0,
    tileScale: 1.15,
    normalScale: 0.72,
    albedoStrength: 0.34,
    envMapIntensity: 0.24,
    triplanar: true,
  })

  const brassMat = makeMat({
    kind: 'aged-brass',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.30,
    metalness: 0.80,
    tileScale: 1.4,
    normalScale: 0.72,
    albedoStrength: 0.60,
    envMapIntensity: 0.82,
    triplanar: true,
  })

  const windowPlaceholderTex = makeSolidSrgbTexture(255, 226, 150)
  const windowHaloTex = makeSoftHaloTexture(128)
  ownTextures.add(windowPlaceholderTex)
  ownTextures.add(windowHaloTex)

  const windowGlowMat = new MeshBasicMaterial({
    color: 0xffffff,
    map: windowPlaceholderTex,
    vertexColors: true,
    toneMapped: false,
  })
  const windowHaloMat = new MeshBasicMaterial({
    color: 0xffffff,
    map: windowHaloTex,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    side: DoubleSide,
  })
  ownMaterials.add(windowGlowMat)
  ownMaterials.add(windowHaloMat)

  if (typeof document !== 'undefined') {
    const loader = new TextureLoader()
    const pending = loader.load(
      cottageWindowArchUrl,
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
        ownTextures.add(tex)
        windowGlowMat.map = tex
        windowGlowMat.needsUpdate = true
      },
      undefined,
      () => {
        /* 載入失敗時保留暖金佔位貼圖 */
      },
    )
    ownTextures.add(pending)
  }

  const mountMerged = (
    name: string,
    geos: BufferGeometry[],
    mat: Material,
    emissive = false,
  ) => {
    if (geos.length === 0) return
    const merged = mergeVertexColoredGeometries(geos)
    ownGeometries.add(merged)
    const mesh = new Mesh(merged, mat)
    mesh.name = name
    if (emissive) {
      mesh.castShadow = false
      mesh.receiveShadow = false
      mesh.userData.noShadow = true
      mesh.userData.noAo = true
    } else {
      mesh.castShadow = true
      mesh.receiveShadow = true
    }
    root.add(mesh)
  }

  mountMerged('heroHouseBark', barkGeos, barkMat)
  mountMerged('heroHouseMasonry', masonryGeos, masonryMat)
  mountMerged('heroHouseRocks', rockGeos, rockMat)
  mountMerged('heroHouseTimber', timberGeos, timberMat)
  mountMerged('heroHousePlaster', plasterGeos, plasterMat)
  mountMerged('heroHouseMushroomCaps', capGeos, capMat)
  mountMerged('heroHouseMoss', mossGeos, mossMat)
  mountMerged('heroHousePorchSoil', soilGeos, soilMat)
  mountMerged('heroHouseBrass', brassGeos, brassMat)
  mountMerged('heroHouseWindowGlow', windowGlowGeos, windowGlowMat, true)

  let windowHaloMesh: Mesh | null = null
  if (windowHaloGeos.length > 0) {
    const mergedHalo = mergeVertexColoredGeometries(windowHaloGeos)
    ownGeometries.add(mergedHalo)
    windowHaloMesh = new Mesh(mergedHalo, windowHaloMat)
    windowHaloMesh.name = 'heroHouseWindowHalo'
    windowHaloMesh.castShadow = false
    windowHaloMesh.receiveShadow = false
    windowHaloMesh.userData.noShadow = true
    windowHaloMesh.userData.noAo = true
    windowHaloMesh.renderOrder = 2
    windowHaloMesh.visible = false
    root.add(windowHaloMesh)
  }

  let lastIntensity = -1
  let lastHaloOpacity = -1

  const applyWindowGlow = (t: number, night: boolean, paused: boolean, bloom: boolean, dusk: number) => {
    const clampedDusk = Math.max(0, Math.min(1, dusk))
    const warm = Math.max(night ? 1 : 0, clampedDusk)
    const flicker = paused ? 1.0 : 1.0 + 0.028 * Math.sin(t * 2.55 + 0.6) + 0.012 * Math.sin(t * 5.9 + 1.4)
    const dayBase = 0.82
    const nightBase = bloom ? 1.54 : 1.24
    const intensity = dayBase + (nightBase * flicker - dayBase) * warm
    if (Math.abs(intensity - lastIntensity) > 1e-4) {
      lastIntensity = intensity
      windowGlowMat.color.setRGB(intensity, intensity * 0.985, intensity * 0.94)
    }

    if (windowHaloMesh) {
      // 發光窗交由真實 Bloom 自然發光，停用額外人工黃光貼片避免窗外／牆面假光斑。
      windowHaloMat.opacity = 0
      windowHaloMesh.visible = false
    }
  }
  applyWindowGlow(0, false, true, false, 0)

  return {
    group: root,
    update(t: number, night = false, paused = false, bloom = false, dusk = 0) {
      if (disposed) return
      applyWindowGlow(t, night, paused, bloom, dusk)
    },
    dispose() {
      if (disposed) return
      disposed = true
      root.removeFromParent()
      for (const geo of ownGeometries) geo.dispose()
      for (const mat of ownMaterials) mat.dispose()
      for (const tex of ownTextures) tex.dispose()
      ownGeometries.clear()
      ownMaterials.clear()
      ownTextures.clear()
    },
  }
}
