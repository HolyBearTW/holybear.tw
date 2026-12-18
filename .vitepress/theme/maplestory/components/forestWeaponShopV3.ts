import weaponSignUrl from '../assets/pbr/weapon-sign-atlas.webp?url'
import weaponSignNormalUrl from '../assets/pbr/weapon-sign-atlas-n.webp?url'
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CatmullRomCurve3, ClampToEdgeWrapping,
  Color, CylinderGeometry, DataTexture, DodecahedronGeometry, ExtrudeGeometry,
  Float32BufferAttribute, Group, IcosahedronGeometry, LatheGeometry, Matrix3, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, NoColorSpace, Quaternion, RGBAFormat,
  Shape, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, UnsignedByteType,
  Vector2, Vector3,
  type Material, type Object3D, type Side, type Texture
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export interface WeaponShopPlace {
  x: number
  y: number
  z: number
  yaw: number
  scale?: number
}

export interface WeaponShopHandle {
  group: Object3D
  update: (t: number, paused: boolean, night?: boolean, bloom?: boolean) => void
  dispose: () => void
}

type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }
type PbrKind =
  | 'stone-carved' | 'cottage-brick' | 'stone-crazy-wall' | 'timber-carved'
  | 'wood-plank' | 'wood-bark' | 'plaster-cream' | 'mushroom-cap' | 'meadow-grass' | 'roof-shingle' | 'forged-iron' | null

interface PbrMatOpts {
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
  emissiveIntensity?: number
  subsurface?: number
}

interface BakeEntry {
  node: Group
  shape: BufferGeometry
  tint: Color
}

const PI = Math.PI
const TAU = PI * 2
const UP = new Vector3(0, 1, 0)
const FRONT = new Vector3(0, 0, 1)

// 色票（對應 UE5 參考圖的暖奶油灰泥、飽和橘菇帽、深胡桃木與高光銀鋼）
const C_WHITE = 0xffffff
const C_CREAM_WALL = 0xf4ead6
const C_WALNUT = 0x5c3724
const C_WALNUT_DARK = 0x432619
const C_CEDAR = 0x8f5534
const C_HONEY_WOOD = 0xbd814f
const C_ROPE_LIGHT = 0xa97246
const C_ROPE_DARK = 0x7a4c2d
const C_BARK_A = 0x693e28
const C_BARK_B = 0x8a573a
const C_IRON = 0x3b414d
const C_IRON_DARK = 0x2a2f39
const C_ANVIL_TOP = 0x7b8b9e
const C_ANVIL_BODY = 0x4e5c6e
const C_BRASS = 0xe4b45c
const C_STONE_BASE = 0xd6cfc2
const C_STONE_WARM = 0xb9afa2
const C_STONE_MID = 0x999087
const C_STONE_COOL = 0x847e79
const C_BRICK_CHIMNEY = 0xc9b49d
const C_GLOW_GOLD = 0xffe49e
const C_GLOW_RIM = 0xffdfa8
const C_GLOW_BULB = 0xfff0be
const C_EMBER_DEEP = 0xd93512
const C_EMBER_BRIGHT = 0xff5e1f

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}
const hash1 = (i: number): number => Math.abs(Math.sin(i * 73.137 + 2.71) * 43758.5453) % 1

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
  if (opts.map !== undefined) params.map = opts.map
  if (opts.emissive !== undefined) params.emissive = opts.emissive
  if (opts.emissiveIntensity !== undefined) params.emissiveIntensity = opts.emissiveIntensity
  const mat = new MeshStandardMaterial(params)
  mat.userData.triplanar = opts.triplanar === true
  return mat
}

function makeSolidColorTexture(r: number, g: number, b: number, srgb: boolean): DataTexture {
  const data = new Uint8Array([r, g, b, 255])
  const tex = new DataTexture(data, 1, 1, RGBAFormat, UnsignedByteType)
  tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
  tex.needsUpdate = true
  return tex
}

/** 焊接 LatheGeometry 首尾接縫頂點法線，消除旋轉接縫硬線。 */
function weldLatheSeamNormals(geo: BufferGeometry, profileCount: number, segments: number): void {
  geo.computeVertexNormals()
  const norm = geo.attributes.normal
  if (!norm) return
  const a = new Vector3()
  const b = new Vector3()
  for (let row = 0; row < profileCount; row++) {
    const i0 = row
    const i1 = segments * profileCount + row
    if (i1 >= norm.count) continue
    a.fromBufferAttribute(norm, i0)
    b.fromBufferAttribute(norm, i1)
    a.add(b)
    if (a.lengthSq() > 1e-8) a.normalize()
    else a.set(0, 1, 0)
    norm.setXYZ(i0, a.x, a.y, a.z)
    norm.setXYZ(i1, a.x, a.y, a.z)
  }
  norm.needsUpdate = true
}

/** 依高度寫入頂點色漸層與底部接觸 AO。 */
function applyVerticalTintAO(
  geo: BufferGeometry,
  baseHex: number,
  yBottom: number,
  yTop: number,
  bottomFactor: number,
  topFactor = 1.0
): BufferGeometry {
  const pos = geo.attributes.position
  const base = new Color(baseHex)
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const t = smoothstep(yBottom, yTop, pos.getY(i))
    const ao = lerp(bottomFactor, topFactor, t)
    colors[i * 3] = base.r * ao
    colors[i * 3 + 1] = base.g * ao
    colors[i * 3 + 2] = base.b * ao
  }
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geo
}

/** 擠出圓角多邊形實體。 */
function createExtrudedShape(
  points: readonly (readonly [number, number])[],
  depth: number,
  bevel = 0.012,
  bevelSegments = 2,
  centerZ = true
): BufferGeometry {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)))
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments,
    curveSegments: 16
  })
  if (centerZ) geo.translate(0, 0, -depth * 0.5)
  geo.computeVertexNormals()
  return geo
}

/** 圓拱實體（寬 2*radius，直段高 spring，上方為半圓拱）。 */
function createArchGeometry(
  radius: number,
  spring: number,
  depth: number,
  curveSegments = 20,
  bevel = 0.016,
  centerZ = true
): BufferGeometry {
  const shape = new Shape()
  shape.moveTo(-radius, 0)
  shape.lineTo(-radius, spring)
  shape.absarc(0, spring, radius, PI, 0, true)
  shape.lineTo(radius, 0)
  shape.closePath()
  const geo = new ExtrudeGeometry(shape, {
    depth,
    curveSegments,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: bevel > 0 ? 2 : 1
  })
  if (centerZ) geo.translate(0, 0, -depth * 0.5)
  geo.computeVertexNormals()
  return geo
}

/** 建立空心拱框（外拱減去內拱，用於雙層門框、圓拱窗框與鍛爐外緣）。 */
function createArchFrameGeometry(
  outerR: number,
  outerSpring: number,
  innerR: number,
  innerSpring: number,
  bottomBar: number,
  depth: number,
  curveSegments = 20,
  bevel = 0.012
): BufferGeometry {
  const outer = new Shape()
  outer.moveTo(-outerR, 0)
  outer.lineTo(-outerR, outerSpring)
  outer.absarc(0, outerSpring, outerR, PI, 0, true)
  outer.lineTo(outerR, 0)
  outer.closePath()

  const hole = new Shape()
  hole.moveTo(-innerR, bottomBar)
  hole.lineTo(-innerR, innerSpring)
  hole.absarc(0, innerSpring, innerR, PI, 0, true)
  hole.lineTo(innerR, bottomBar)
  hole.closePath()
  outer.holes.push(hole)

  const geo = new ExtrudeGeometry(outer, {
    depth,
    curveSegments,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2
  })
  geo.translate(0, 0, -depth * 0.5)
  geo.computeVertexNormals()
  return geo
}

/** 變半徑平滑管狀幾何（用於超粗螺旋老藤與雙股麻繩，附端蓋封口與零 NaN 法線防護）。 */
function createTaperedTube(
  points: readonly Vector3[],
  radiusFn: (t: number) => number,
  tubularSegments: number,
  radialSegments = 8,
  closed = false,
  baseHex = C_WHITE,
  groundAoY = 0.28,
  groundAoMin = 0.66
): BufferGeometry {
  const curve = new CatmullRomCurve3(points as Vector3[], closed, 'centripetal', 0.5)
  const frames = curve.computeFrenetFrames(tubularSegments, closed)
  const rings = tubularSegments + 1
  const cols = radialSegments + 1

  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const baseColor = new Color(baseHex)
  const p = new Vector3()
  const n = new Vector3()

  for (let i = 0; i < rings; i++) {
    const t = i / tubularSegments
    curve.getPointAt(t, p)
    const r = Math.max(0.004, radiusFn(t))
    const N = frames.normals[i]
    const B = frames.binormals[i]

    for (let j = 0; j < cols; j++) {
      const phi = (j / radialSegments) * TAU
      const cs = Math.cos(phi)
      const sn = Math.sin(phi)
      n.set(
        cs * N.x + sn * B.x,
        cs * N.y + sn * B.y,
        cs * N.z + sn * B.z
      )
      if (n.lengthSq() > 1e-8) n.normalize()
      else n.set(0, 1, 0)

      const vx = p.x + r * n.x
      const vy = p.y + r * n.y
      const vz = p.z + r * n.z
      positions.push(vx, vy, vz)
      normals.push(n.x, n.y, n.z)

      const ao = groundAoY > -9 ? lerp(groundAoMin, 1.0, smoothstep(-0.1, groundAoY, vy)) : 1.0
      colors.push(baseColor.r * ao, baseColor.g * ao, baseColor.b * ao)
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j
      const b = (i + 1) * cols + j
      const c = (i + 1) * cols + (j + 1)
      const d = i * cols + (j + 1)
      indices.push(a, b, d, b, c, d)
    }
  }

  if (!closed) {
    // 端蓋封口，避免老藤尾梢出現中空洞口
    for (const endIdx of [0, tubularSegments]) {
      const t = endIdx / tubularSegments
      curve.getPointAt(t, p)
      const tangent = frames.tangents[endIdx].clone()
      if (endIdx === 0) tangent.negate()
      if (tangent.lengthSq() > 1e-8) tangent.normalize()
      else tangent.set(0, 1, 0)
      const centerIdx = positions.length / 3
      const ao = groundAoY > -9 ? lerp(groundAoMin, 1.0, smoothstep(-0.1, groundAoY, p.y)) : 1.0
      positions.push(p.x, p.y, p.z)
      normals.push(tangent.x, tangent.y, tangent.z)
      colors.push(baseColor.r * ao, baseColor.g * ao, baseColor.b * ao)
      const ringStart = endIdx * cols
      for (let j = 0; j < radialSegments; j++) {
        if (endIdx === 0) indices.push(centerIdx, ringStart + j + 1, ringStart + j)
        else indices.push(centerIdx, ringStart + j, ringStart + j + 1)
      }
    }
  }

  const geo = new BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geo
}

/** 精雕高光雙面稜脊長劍刀刃（帶雙面中央血槽凹脊、銳利雙斜面、明暗銀頂點色）。 */
function createSwordBladeGeometry(
  halfWidth: number,
  length: number,
  ridgeThickness: number,
  fullerRatio = 0.62
): BufferGeometry {
  // 截面對稱 8 點形成清晰的刃口、斜面與中央血槽（fuller）
  const tipStart = length * 0.80
  const fullerEnd = length * fullerRatio
  const hw = halfWidth
  const th = ridgeThickness

  const crossSection = (scaleW: number, scaleT: number, withFuller: boolean): [number, number][] => {
    const w = hw * scaleW
    const t = th * scaleT
    const f = withFuller ? t * 0.56 : t * 1.02
    const fw = w * 0.24
    return [
      [-w, 0],
      [-fw, t],
      [0, f],
      [fw, t],
      [w, 0],
      [fw, -t],
      [0, -f],
      [-fw, -t]
    ]
  }

  const rings: { y: number; pts: [number, number][] }[] = [
    { y: 0, pts: crossSection(1.0, 1.0, true) },
    { y: fullerEnd, pts: crossSection(0.92, 0.94, true) },
    { y: tipStart, pts: crossSection(0.84, 0.82, false) }
  ]

  const positions: number[] = []
  const colors: number[] = []
  const lightSilver = new Color(0xf8fbff)
  const midSilver = new Color(0xd2dde8)
  const shadowSilver = new Color(0x9cb0c4)
  const fullerShade = new Color(0x889cb0)

  const pushTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    col: Color
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz)
    colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b)
  }

  const pickFacetColor = (idx: number, isFullerZone: boolean): Color => {
    if (isFullerZone && (idx === 1 || idx === 2 || idx === 5 || idx === 6)) return fullerShade
    if (idx === 0 || idx === 4) return lightSilver
    if (idx === 3 || idx === 7) return shadowSilver
    return midSilver
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const r0 = rings[r]
    const r1 = rings[r + 1]
    const nPts = r0.pts.length
    const isFuller = r === 0
    for (let i = 0; i < nPts; i++) {
      const ni = (i + 1) % nPts
      const [x0, z0] = r0.pts[i]
      const [x1, z1] = r0.pts[ni]
      const [x2, z2] = r1.pts[ni]
      const [x3, z3] = r1.pts[i]
      const col = pickFacetColor(i, isFuller)
      pushTri(x0, r0.y, z0, x1, r0.y, z1, x2, r1.y, z2, col)
      pushTri(x0, r0.y, z0, x2, r1.y, z2, x3, r1.y, z3, col)
    }
  }

  // 劍尖收攏至銳利頂點
  const topRing = rings[rings.length - 1]
  for (let i = 0; i < topRing.pts.length; i++) {
    const ni = (i + 1) % topRing.pts.length
    const [x0, z0] = topRing.pts[i]
    const [x1, z1] = topRing.pts[ni]
    const col = i % 2 === 0 ? lightSilver : shadowSilver
    pushTri(x0, topRing.y, z0, x1, topRing.y, z1, 0, length, 0, col)
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

/** 實尺寸倒角招牌厚木板（前後主面映射完整劍盾圖集、背面正向翻轉、側邊映射純胡桃木紋防拉伸）。 */
function createSignBoardGeometry(
  w: number,
  h: number,
  d: number,
  bevelRadius: number,
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number
): BufferGeometry {
  const geo = new RoundedBoxGeometry(w, h, d, 3, bevelRadius)
  const pos = geo.attributes.position
  const norm = geo.attributes.normal
  const uv = geo.attributes.uv
  const colors = new Float32Array(pos.count * 3)
  const frontCol = new Color(0xffffff)
  const edgeCol = new Color(0xd6c2b0)

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const nz = norm.getZ(i)
    const nx = norm.getX(i)

    if (nz > 0.55) {
      const u = lerp(uMin, uMax, clamp(x / w + 0.5, 0, 1))
      const v = lerp(vMin, vMax, clamp(y / h + 0.5, 0, 1))
      uv.setXY(i, u, v)
      colors[i * 3] = frontCol.r
      colors[i * 3 + 1] = frontCol.g
      colors[i * 3 + 2] = frontCol.b
    } else if (nz < -0.55) {
      // 背面水平翻轉，從屋後觀察同樣正向呈現銀劍與圓盾
      const u = lerp(uMin, uMax, clamp(-x / w + 0.5, 0, 1))
      const v = lerp(vMin, vMax, clamp(y / h + 0.5, 0, 1))
      uv.setXY(i, u, v)
      colors[i * 3] = frontCol.r
      colors[i * 3 + 1] = frontCol.g
      colors[i * 3 + 2] = frontCol.b
    } else {
      // 3D 倒角側緣映射到底層純胡桃木紋帶，避免把角釘或盾徽拉到側面
      const along = Math.abs(nx) > 0.5 ? (y / h + 0.5) : (x / w + 0.5)
      const across = z / d + 0.5
      uv.setXY(i, lerp(0.14, 0.86, clamp(along, 0, 1)), lerp(0.06, 0.17, clamp(across, 0, 1)))
      colors[i * 3] = edgeCol.r
      colors[i * 3 + 1] = edgeCol.g
      colors[i * 3 + 2] = edgeCol.b
    }
  }
  uv.needsUpdate = true
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geo
}

/**
 * 弓箭手村武器／防具蘑菇商店 V3（3A 高模重蓋版）
 * - 局部平地 y = 0，基座與老藤下探 y = -0.35 m 防止微坡露縫
 * - 腳印半徑 r <= 3.6 m，正門朝 +Z
 * - 靜態幾何依材質合併，總 Draw Call <= 16
 */
export function addWeaponShopV3(
  parent: Object3D,
  place: WeaponShopPlace,
  pbr?: PbrLike,
  onTextureLoad?: () => void
): WeaponShopHandle {
  const shop = new Group()
  shop.name = 'Weapon & Armor Shop V3'

  let disposed = false
  const ownedGeometries = new Set<BufferGeometry>()
  const ownedMaterials = new Set<Material>()
  const ownedTextures = new Set<Texture>()
  const tempGeometries = new Set<BufferGeometry>()
  const trackTemp = (...geos: BufferGeometry[]): void => {
    for (const g of geos) tempGeometries.add(g)
  }

  const makeMat = (opts: PbrMatOpts): MeshStandardMaterial => {
    if (pbr) {
      const m = pbr.create(opts as Record<string, unknown>)
      if (opts.triplanar === false) m.userData.triplanar = false
      return m
    }
    const fallback = createFallbackStandard(opts)
    ownedMaterials.add(fallback)
    return fallback
  }

  // ===== PBR 材質宣告（精算總 DC <= 16）=====
  const stoneCrazyMat = makeMat({
    kind: 'stone-crazy-wall', vertexColors: true, roughness: 0.86, metalness: 0.0,
    normalScale: 0.78, tileScale: 0.92, albedoStrength: 0.62, envMapIntensity: 0.64, triplanar: true
  })
  const stoneCarvedMat = makeMat({
    kind: 'stone-carved', vertexColors: true, roughness: 0.82, metalness: 0.0,
    normalScale: 0.52, tileScale: 0.88, albedoStrength: 0.42, envMapIntensity: 0.66, triplanar: true
  })
  const brickMat = makeMat({
    kind: 'cottage-brick', vertexColors: true, roughness: 0.85, metalness: 0.0,
    normalScale: 0.72, tileScale: 1.05, albedoStrength: 0.58, envMapIntensity: 0.62, triplanar: true
  })
  const plasterMat = makeMat({
    kind: 'plaster-cream', vertexColors: true, roughness: 0.84, metalness: 0.0,
    normalScale: 0.30, tileScale: 0.62, albedoStrength: 0.79, envMapIntensity: 0.68, triplanar: true
  })
  const tileRoofMat = makeMat({
    kind: 'roof-shingle', vertexColors: true, roughness: .74, metalness: 0,
    normalScale: .62, tileScale: 1, albedoStrength: .88, uvMapped: true
  })
  const capMat = makeMat({
    kind: 'mushroom-cap', vertexColors: true, roughness: 0.48, metalness: 0.0,
    normalScale: 0.28, tileScale: 0.52, albedoStrength: 0.20, envMapIntensity: 0.92,
    subsurface: 0.16, triplanar: true
  })
  const woodBarkMat = makeMat({
    kind: 'wood-bark', vertexColors: true, roughness: 0.84, metalness: 0.0,
    normalScale: 0.56, tileScale: 0.86, albedoStrength: 0.38, envMapIntensity: 0.58, triplanar: true
  })
  const timberMat = makeMat({
    kind: 'timber-carved', vertexColors: true, roughness: 0.72, metalness: 0.0,
    normalScale: 0.68, tileScale: 1.05, albedoStrength: 0.54, envMapIntensity: 0.64, triplanar: true
  })
  const metalMat = makeMat({
    kind: 'forged-iron', vertexColors: true, roughness: 0.34, metalness: 0.86,
    normalScale: 0.38, tileScale: 1.6, albedoStrength: .58,
    envMapIntensity: 1.15, triplanar: true
  })
  const foliageMat = makeMat({
    kind: 'meadow-grass', vertexColors: true, roughness: 0.82, metalness: 0.0,
    normalScale: 0.34, tileScale: 0.85, albedoStrength: 0.22, envMapIntensity: 0.56,
    subsurface: 0.18, triplanar: true
  })

  // 動態懸吊木牌專用材質（嚴禁 triplanar: true！）
  const placeholderAlbedo = makeSolidColorTexture(146, 102, 70, true)
  const placeholderNormal = makeSolidColorTexture(128, 128, 255, false)
  ownedTextures.add(placeholderAlbedo)
  ownedTextures.add(placeholderNormal)

  const signFaceMat = new MeshStandardMaterial({
    color: 0xffffff,
    map: placeholderAlbedo,
    normalMap: placeholderNormal,
    normalScale: new Vector2(0.88, 0.88),
    roughness: 0.72,
    metalness: 0.04,
    envMapIntensity: 0.68,
    vertexColors: true
  })
  signFaceMat.userData.triplanar = false
  ownedMaterials.add(signFaceMat)

  const signMetalMat = makeMat({
    kind: 'stone-carved', vertexColors: true, roughness: 0.28, metalness: 0.85,
    normalScale: 0.3, tileScale: 3, normalOnly: true, albedoStrength: 0,
    envMapIntensity: 1.08, uvMapped: true, triplanar: false
  })
  signMetalMat.userData.triplanar = false

  // SSR 安全非同步載入手繪招牌 Albedo + Normal 貼圖
  if (typeof document !== 'undefined') {
    const loader = new TextureLoader()
    loader.load(
      weaponSignUrl,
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
        ownedTextures.add(tex)
        signFaceMat.map = tex
        signFaceMat.needsUpdate = true
        onTextureLoad?.()
      },
      undefined,
      () => { /* 保留佔位胡桃木色底圖 */ }
    )
    loader.load(
      weaponSignNormalUrl,
      (tex: Texture) => {
        if (disposed) {
          tex.dispose()
          return
        }
        tex.colorSpace = NoColorSpace
        tex.wrapS = ClampToEdgeWrapping
        tex.wrapT = ClampToEdgeWrapping
        tex.anisotropy = 4
        tex.needsUpdate = true
        ownedTextures.add(tex)
        signFaceMat.normalMap = tex
        signFaceMat.needsUpdate = true
        onTextureLoad?.()
      },
      undefined,
      () => { /* 保留平坦切線法線佔位 */ }
    )
  }

  // 發光與爐火材質（自建並由 dispose 釋放）
  const glowMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  glowMat.color.setScalar(1.24)
  const flameMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  flameMat.color.setScalar(1.34)
  const fireHaloMat = new MeshBasicMaterial({
    color: 0xff6226,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false
  })
  ownedMaterials.add(glowMat)
  ownedMaterials.add(flameMat)
  ownedMaterials.add(fireHaloMat)

  // ===== 局部裝配與批次烘焙器 =====
  const bakeBuckets = new Map<Material, BakeEntry[]>()

  function frame(base: Group, x = 0, y = 0, z = 0): Group {
    const g = new Group()
    g.position.set(x, y, z)
    base.add(g)
    return g
  }

  function put(
    base: Group,
    shape: BufferGeometry,
    color: number,
    x = 0, y = 0, z = 0,
    sx = 1, sy = 1, sz = 1,
    material: Material = timberMat
  ): Group {
    const node = frame(base, x, y, z)
    node.scale.set(sx, sy, sz)
    tempGeometries.add(shape)
    let list = bakeBuckets.get(material)
    if (!list) {
      list = []
      bakeBuckets.set(material, list)
    }
    list.push({ node, shape, tint: new Color(color) })
    return node
  }

  function assemble(base: Group, isDynamic = false, labelPrefix = 'static'): void {
    base.updateMatrixWorld(true)
    const invBase = new Matrix4().copy(base.matrixWorld).invert()
    const relMatrix = new Matrix4()
    base.clear()
    const v = new Vector3()
    const nrm = new Vector3()
    const normalMatrix = new Matrix3()

    let idxMesh = 0
    for (const [material, items] of bakeBuckets) {
      const positions: number[] = []
      const normals: number[] = []
      const colors: number[] = []
      const uvs: number[] = []
      const indices: number[] = []
      const needUv = material === signFaceMat || material === tileRoofMat

      for (const { node, shape, tint } of items) {
        const start = positions.length / 3
        const attrs = shape.attributes
        const posAttr = attrs.position
        const normAttr = attrs.normal
        const colAttr = attrs.color
        const uvAttr = attrs.uv
        relMatrix.multiplyMatrices(invBase, node.matrixWorld)
        normalMatrix.getNormalMatrix(relMatrix)

        for (let i = 0; i < posAttr.count; i++) {
          v.fromBufferAttribute(posAttr, i).applyMatrix4(relMatrix)
          positions.push(v.x, v.y, v.z)

          if (normAttr) {
            nrm.fromBufferAttribute(normAttr, i).applyMatrix3(normalMatrix)
            if (nrm.lengthSq() > 1e-10) nrm.normalize()
            else nrm.set(0, 1, 0)
          } else {
            nrm.set(0, 1, 0)
          }
          normals.push(nrm.x, nrm.y, nrm.z)

          if (colAttr) {
            colors.push(
              colAttr.getX(i) * tint.r,
              colAttr.getY(i) * tint.g,
              colAttr.getZ(i) * tint.b
            )
          } else {
            colors.push(tint.r, tint.g, tint.b)
          }

          if (needUv) {
            if (uvAttr) uvs.push(uvAttr.getX(i), uvAttr.getY(i))
            else uvs.push(0.5, 0.5)
          }
        }

        const index = shape.index
        if (index) {
          for (let i = 0; i < index.count; i++) indices.push(start + index.getX(i))
        } else {
          for (let i = 0; i < posAttr.count; i++) indices.push(start + i)
        }
      }

      const geo = new BufferGeometry()
      geo.setIndex(indices)
      geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
      geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
      geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
      if (needUv && uvs.length === (positions.length / 3) * 2) {
        geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
      }
      geo.computeBoundingSphere()
      ownedGeometries.add(geo)

      const mesh = new Mesh(geo, material)
      mesh.name = `${labelPrefix}_${idxMesh++}`

      const isHalo = material === fireHaloMat
      const isEmissive = material === glowMat || material === flameMat || isHalo
      if (isEmissive) {
        mesh.castShadow = false
        mesh.receiveShadow = false
        mesh.userData.noShadow = true
        if (isHalo) mesh.userData.noAo = true
      } else if (isDynamic || material === foliageMat) {
        mesh.castShadow = false
        mesh.receiveShadow = true
        mesh.userData.noShadow = true
      } else {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
      base.add(mesh)
    }
    bakeBuckets.clear()
  }

  // 共用基礎原型幾何（統一在最後釋放）
  const unitBox = new BoxGeometry(1, 1, 1)
  const unitRoundBox = new RoundedBoxGeometry(1, 1, 1, 2, 0.14)
  const unitCyl = new CylinderGeometry(1, 1, 1, 12)
  const unitCylSmooth = new CylinderGeometry(1, 1, 1, 18)
  const unitSphere = new SphereGeometry(1, 14, 10)
  const unitSphereLow = new SphereGeometry(1, 8, 6)
  const unitRock = new DodecahedronGeometry(1, 0)
  const unitBud = new IcosahedronGeometry(1, 0)
  const unitLanternCap = new CylinderGeometry(0.16, 1.0, 1.0, 16)
  trackTemp(
    unitBox, unitRoundBox, unitCyl, unitCylSmooth,
    unitSphere, unitSphereLow, unitRock, unitBud, unitLanternCap
  )

  function putBeam(
    base: Group,
    from: readonly [number, number, number],
    to: readonly [number, number, number],
    radius: number,
    color: number,
    material: Material = timberMat
  ): Group {
    const a = new Vector3(from[0], from[1], from[2])
    const b = new Vector3(to[0], to[1], to[2])
    const mid = a.clone().lerp(b, 0.5)
    const dir = b.clone().sub(a)
    const len = Math.max(0.001, dir.length())
    const node = put(base, unitCyl, color, mid.x, mid.y, mid.z, radius, len, radius, material)
    node.quaternion.setFromUnitVectors(UP, dir.normalize())
    return node
  }

  // =========================================================================
  // 1. 胖嘟嘟雙層奶油橘菇主體（石基座 + 胖肚 + 腰部麻繩 + 雙層橘菇帽 + 14 圓斑）
  // =========================================================================

  // 1a. 40 邊微高圓角石基座（y = -0.35..0.28 m，底部接觸 AO 壓深 0.62）
  const baseProfile: [number, number][] = [
    [1.68, -0.35],
    [1.68, 0.02],
    [1.66, 0.14],
    [1.63, 0.22],
    [1.58, 0.265],
    [1.50, 0.28],
    [0.0, 0.28]
  ]
  const baseGeo = new LatheGeometry(baseProfile.map(([r, y]) => new Vector2(r, y)), 40)
  weldLatheSeamNormals(baseGeo, baseProfile.length, 40)
  applyVerticalTintAO(baseGeo, C_STONE_BASE, -0.04, 0.26, 0.62, 1.0)
  put(shop, baseGeo, C_WHITE, 0, 0, 0, 1, 1, 1, stoneCrazyMat)

  // 1b. 48 邊微鼓奶油白灰泥胖肚（y = 0.22..1.92 m, r ≈ 1.48..1.62 m）
  const bellyProfile: [number, number, number][] = [
    [1.48, 0.22, 0.78],
    [1.56, 0.34, 0.89],
    [1.62, 0.58, 0.99],
    [1.61, 0.88, 1.00],
    [1.56, 1.18, 0.99],
    [1.49, 1.46, 0.94],
    [1.42, 1.72, 0.82],
    [1.34, 1.92, 0.72]
  ]
  const bellyGeo = new LatheGeometry(bellyProfile.map(([r, y]) => new Vector2(r, y)), 48)
  weldLatheSeamNormals(bellyGeo, bellyProfile.length, 48)
  {
    const pos = bellyGeo.attributes.position
    const baseCol = new Color(C_CREAM_WALL)
    const cols = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      const k = i % bellyProfile.length
      const ao = bellyProfile[k][2]
      cols[i * 3] = baseCol.r * ao
      cols[i * 3 + 1] = baseCol.g * ao
      cols[i * 3 + 2] = baseCol.b * ao
    }
    bellyGeo.setAttribute('color', new Float32BufferAttribute(cols, 3))
  }
  put(shop, bellyGeo, C_WHITE, 0, 0, 0, 1, 1, 1, plasterMat)

  // 1c. 主屋腰部纏繞粗雙股麻繩／木環（繞過正面門口兩側收尾於門框柱，形成天然束腰）
  for (const side of [-1, 1]) {
    const segs = 76
    const startA = 0.34
    const endA = TAU - 0.34
    const pts: Vector3[] = []
    for (let i = 0; i <= segs; i++) {
      const u = i / segs
      const a = lerp(startA, endA, u)
      const twist = u * TAU * 16
      const r = 1.625 + side * 0.024 * Math.sin(twist)
      const y = 0.82 + side * 0.024 * Math.cos(twist)
      pts.push(new Vector3(r * Math.sin(a), y, r * Math.cos(a)))
    }
    const ropeGeo = createTaperedTube(
      pts,
      () => 0.032,
      segs,
      6,
      false,
      side === 1 ? C_ROPE_LIGHT : C_ROPE_DARK,
      -10
    )
    put(shop, ropeGeo, C_WHITE, 0, 0, 0, 1, 1, 1, woodBarkMat)
  }

  // 1d. 超飽滿雙層橘菇主傘帽（48 邊高細分 LatheGeometry + 柔和波浪裙邊，配屋頂雙劍總高 ~4.4 m）
  const capProfile: [number, number, number][] = [
    [0.00, 1.92, 0xb87f52],
    [1.30, 1.88, 0xc99262],
    [1.76, 1.80, 0xead0a2],
    [1.96, 1.78, 0xffe4b2], // idx 3: 帽底暖金發光縫基準圈
    [2.08, 1.82, 0xffc688],
    [2.17, 1.94, 0xf78d47],
    [2.20, 2.12, 0xf07839],
    [2.14, 2.34, 0xec6f35],
    [1.98, 2.58, 0xe86832],
    [1.76, 2.76, 0xe25f2d], // idx 9: 雙層束腰處（雙股麻繩繫緊！）
    [1.62, 2.90, 0xeb6c34],
    [1.46, 3.12, 0xef7438],
    [1.22, 3.38, 0xec6d35],
    [0.88, 3.60, 0xe6622e],
    [0.48, 3.76, 0xe05b29],
    [0.00, 3.84, 0xdc5726]
  ]
  const capRipple = (a: number): number => 0.064 * Math.cos(2 * a + 0.25) + 0.030 * Math.sin(3 * a - 0.35)
  const capRippleWeight = (r: number): number => Math.pow(clamp(r / 2.20, 0, 1), 1.35)

  function sampleCapPoint(profileIdx: number, theta: number): Vector3 {
    const f = clamp(profileIdx, 0, capProfile.length - 1)
    const i0 = Math.floor(f)
    const i1 = Math.min(capProfile.length - 1, i0 + 1)
    const frac = f - i0
    const r = lerp(capProfile[i0][0], capProfile[i1][0], frac)
    const baseY = lerp(capProfile[i0][1], capProfile[i1][1], frac)
    const y = baseY + capRipple(theta) * capRippleWeight(r)
    return new Vector3(r * Math.sin(theta), y, r * Math.cos(theta))
  }

  function sampleCapNormal(profileIdx: number, theta: number): Vector3 {
    const epsI = 0.08
    const epsT = 0.04
    const pU0 = sampleCapPoint(profileIdx - epsI, theta)
    const pU1 = sampleCapPoint(profileIdx + epsI, theta)
    const pT0 = sampleCapPoint(profileIdx, theta - epsT)
    const pT1 = sampleCapPoint(profileIdx, theta + epsT)
    const dU = pU1.sub(pU0)
    const dT = pT1.sub(pT0)
    const n = dT.cross(dU)
    if (n.lengthSq() > 1e-8) n.normalize()
    else n.set(0, 1, 0)
    return n
  }

  const CAP_SEG = 48
  const mainCapGeo = new LatheGeometry(capProfile.map(([r, y]) => new Vector2(r, y)), CAP_SEG)
  {
    const pos = mainCapGeo.attributes.position
    const cols = new Float32Array(pos.count * 3)
    const pal = capProfile.map(([, , hex]) => new Color(hex))
    for (let i = 0; i < pos.count; i++) {
      const k = i % capProfile.length
      const colIdx = Math.floor(i / capProfile.length)
      const theta = (TAU * (colIdx % CAP_SEG)) / CAP_SEG
      const r = capProfile[k][0]
      pos.setY(i, pos.getY(i) + capRipple(theta) * capRippleWeight(r))
      cols[i * 3] = pal[k].r
      cols[i * 3 + 1] = pal[k].g
      cols[i * 3 + 2] = pal[k].b
    }
    mainCapGeo.setAttribute('color', new Float32BufferAttribute(cols, 3))
    weldLatheSeamNormals(mainCapGeo, capProfile.length, CAP_SEG)
  }
  mainCapGeo.getAttribute('uv').applyMatrix3(new Matrix3().makeScale(5, 1))
  put(shop, mainCapGeo, C_WHITE, 0, 0, 0, 1, 1, 1, tileRoofMat)

  // 原圖標誌性：主傘帽底緣暖金柔和發光縫（細膩發光環）
  {
    const glowPts: Vector3[] = []
    const rRim = capProfile[3][0] - 0.03
    const yRim = capProfile[3][1] - 0.014
    for (let i = 0; i < CAP_SEG; i++) {
      const a = (TAU * i) / CAP_SEG
      glowPts.push(new Vector3(
        rRim * Math.sin(a),
        yRim + capRipple(a) * capRippleWeight(rRim),
        rRim * Math.cos(a)
      ))
    }
    const rimGlowGeo = createTaperedTube(glowPts, () => 0.017, CAP_SEG, 6, true, C_GLOW_RIM, -10)
    put(shop, rimGlowGeo, C_WHITE, 0, 0, 0, 1, 1, 1, glowMat)
  }

  // 主傘底面 48 條厚實奶油白放射菌褶肋
  for (let i = 0; i < 48; i++) {
    const a = (TAU * i) / 48
    const dy = capRipple(a) * 0.74
    const rib = frame(shop, 0, 0, 0)
    rib.rotation.y = a
    const n = put(rib, unitSphereLow, 0xf2d4a4, 0, 1.805 + dy, 1.63, 0.046, 0.052, 0.34, plasterMat)
    n.rotation.x = 0.11 - dy * 0.45
  }

  // 主傘雙層束腰的粗雙股麻繩（還原原圖 1 傘腰束繩）
  for (const side of [-1, 1]) {
    const segs = 96
    const pts: Vector3[] = []
    for (let i = 0; i < segs; i++) {
      const a = (TAU * i) / segs
      const twist = a * 26
      const r = 1.76 + side * 0.028 * Math.sin(twist)
      const y = 2.77 + capRipple(a) * capRippleWeight(1.76) + side * 0.028 * Math.cos(twist)
      pts.push(new Vector3(r * Math.sin(a), y, r * Math.cos(a)))
    }
    const beltGeo = createTaperedTube(
      pts,
      () => 0.036,
      segs,
      6,
      true,
      side === 1 ? C_ROPE_LIGHT : C_ROPE_DARK,
      -10
    )
    put(shop, beltGeo, C_WHITE, 0, 0, 0, 1, 1, 1, woodBarkMat)
  }

  // 帽面 14 顆柔和微凸奶油白圓斑（沿傘面法線貼合，避開右前上方屋頂盾牌處）
  const capSpotGeo = new SphereGeometry(1, 14, 8, 0, TAU, 0, PI * 0.56)
  tempGeometries.add(capSpotGeo)
  const capSpots: readonly [number, number, number][] = [
    [7.1, -0.58, 0.21],
    [7.5, -1.28, 0.17],
    [7.2, -2.02, 0.22],
    [7.4, -2.75, 0.18],
    [7.1, 2.62, 0.20],
    [7.5, 1.88, 0.16],
    [7.2, 1.15, 0.21],
    [11.4, -0.82, 0.18],
    [11.8, -1.78, 0.15],
    [11.3, -2.84, 0.19],
    [11.6, 2.28, 0.17],
    [11.5, 1.38, 0.16],
    [13.4, -1.35, 0.14],
    [13.3, 2.82, 0.15]
  ]
  for (const [pIdx, theta, rad] of capSpots) {
    const pos = sampleCapPoint(pIdx, theta)
    const norm = sampleCapNormal(pIdx, theta)
    // 底端略內嵌 10 mm，頂端柔凸 38 mm（零 Z-fighting、零浮空）
    const placed = pos.clone().addScaledVector(norm, -0.010)
    const spot = put(shop, capSpotGeo, 0xfbf1da, placed.x, placed.y, placed.z, rad, 0.048, rad, capMat)
    spot.quaternion.setFromUnitVectors(UP, norm)
  }

  // =========================================================================
  // 2. 屋頂巨型交叉雙劍＆單刃戰斧＆鐵箍木盾（坐落於主傘右前上方斜坡，沿法線貼合，最高達 ~4.4 m）
  // =========================================================================
  const crestAnchorPos = sampleCapPoint(11.6, 0.34)
  const crestAnchorNorm = sampleCapNormal(11.6, 0.34)
  const crest = frame(
    shop,
    crestAnchorPos.x + crestAnchorNorm.x * 0.06,
    crestAnchorPos.y + crestAnchorNorm.y * 0.06,
    crestAnchorPos.z + crestAnchorNorm.z * 0.06
  )
  const crestQuat = new Quaternion().setFromUnitVectors(FRONT, crestAnchorNorm)
  crest.quaternion.copy(crestQuat)
  crest.rotateZ(-0.08)
  crest.rotateX(0.14)

  const shieldPts: [number, number][] = [
    [0.0, 0.56],
    [0.48, 0.42],
    [0.45, -0.08],
    [0.32, -0.35],
    [0.0, -0.58],
    [-0.32, -0.35],
    [-0.45, -0.08],
    [-0.48, 0.42]
  ]
  const shieldBackGeo = createExtrudedShape(shieldPts, 0.09, 0.026, 2, true)
  const shieldRimGeo = createExtrudedShape(shieldPts, 0.055, 0.022, 2, true)
  const shieldFaceGeo = createExtrudedShape(shieldPts, 0.045, 0.014, 2, true)
  trackTemp(shieldBackGeo, shieldRimGeo, shieldFaceGeo)

  // 盾後支座嵌入傘面防懸空
  put(crest, unitCyl, C_WALNUT_DARK, 0, -0.02, -0.14, 0.30, 0.18, 0.30, timberMat).rotation.x = PI / 2

  // 2 把超帥高光銀鋼巨劍 X 型交叉貫穿盾後（深度交錯 0.065 m 防穿插）
  const giantBladeGeo = createSwordBladeGeometry(0.155, 1.72, 0.042, 0.62)
  tempGeometries.add(giantBladeGeo)
  const swordSpecs: readonly [number, number, number][] = [
    [-0.56, -0.068, 0.02],
    [0.54, -0.004, -0.02]
  ]
  for (const [rz, zOff, xOff] of swordSpecs) {
    const sw = frame(crest, xOff, -0.02, zOff)
    sw.rotation.z = rz
    // 刀刃（雙面血槽斜面高光銀鋼）
    put(sw, giantBladeGeo, C_WHITE, 0, -0.36, 0, 1, 1, 1, metalMat)
    // 黃銅翼形劍格
    put(sw, unitRoundBox, C_BRASS, 0, -0.38, 0, 0.52, 0.092, 0.125, metalMat)
    for (const s of [-1, 1]) {
      const wing = put(sw, unitRoundBox, C_BRASS, s * 0.255, -0.355, 0, 0.095, 0.115, 0.115, metalMat)
      wing.rotation.z = s * 0.24
    }
    // 纏皮握柄（5 節握環）
    put(sw, unitCyl, C_WALNUT_DARK, 0, -0.64, 0, 0.054, 0.44, 0.058, woodBarkMat)
    for (let g = 0; g < 5; g++) {
      put(sw, unitCyl, g % 2 ? C_CEDAR : C_WALNUT, 0, -0.47 - g * 0.082, 0, 0.062, 0.044, 0.064, woodBarkMat)
    }
    // 黃銅圓球劍首
    put(sw, unitSphere, C_BRASS, 0, -0.90, 0, 0.092, 0.092, 0.088, metalMat)
  }

  // 雙層倒角木盾＋暗鐵鉚釘外框（位於交叉巨劍前方）
  put(crest, shieldBackGeo, C_IRON_DARK, 0, 0, 0.082, 1.04, 1.02, 1, metalMat)
  put(crest, shieldRimGeo, C_WALNUT_DARK, 0, 0, 0.126, 0.96, 0.95, 1, timberMat)
  put(crest, shieldFaceGeo, C_HONEY_WOOD, 0, 0, 0.156, 0.87, 0.86, 1, timberMat)
  // 盾面鍛鐵外框 10 顆立體鉚釘
  const shieldRivets: readonly [number, number][] = [
    [0, 0.51], [0.43, 0.37], [-0.43, 0.37], [0.41, -0.05], [-0.41, -0.05],
    [0.29, -0.31], [-0.29, -0.31], [0, -0.52], [0.22, 0.44], [-0.22, 0.44]
  ]
  for (const [rx, ry] of shieldRivets) {
    put(crest, unitSphereLow, C_ANVIL_TOP, rx, ry, 0.165, 0.026, 0.026, 0.022, metalMat)
  }
  // 盾面立體十字木鐵徽飾
  put(crest, unitRoundBox, C_IRON, 0, 0.02, 0.194, 0.11, 0.48, 0.036, metalMat)
  put(crest, unitRoundBox, C_IRON, 0, 0.06, 0.194, 0.38, 0.11, 0.036, metalMat)
  put(crest, unitSphere, C_BRASS, 0, 0.06, 0.214, 0.072, 0.072, 0.044, metalMat)

  // 1 把單刃月牙戰斧（還原原圖 1 帽頂大戰斧，斜掛於盾面左上至右下）
  const axe = frame(crest, -0.04, 0.02, 0.255)
  axe.rotation.z = 0.66
  put(axe, unitCyl, C_CEDAR, 0, 0.02, 0, 0.055, 1.54, 0.055, woodBarkMat)
  for (const hy of [-0.71, 0.68]) put(axe, unitCyl, C_IRON, 0, hy, 0, 0.068, 0.076, 0.068, metalMat)
  const axeHeadPts: [number, number][] = [
    [0.14, 0.72], [0.15, 0.52], [-0.04, 0.50], [-0.20, 0.39], [-0.34, 0.24],
    [-0.44, 0.40], [-0.48, 0.59], [-0.44, 0.78], [-0.35, 0.89], [-0.18, 0.76]
  ]
  const axeEdgePts: [number, number][] = [
    [-0.34, 0.24], [-0.44, 0.40], [-0.48, 0.59], [-0.44, 0.78], [-0.35, 0.89],
    [-0.36, 0.75], [-0.39, 0.58], [-0.36, 0.41]
  ]
  const axeHeadGeo = createExtrudedShape(axeHeadPts, 0.088, 0.016, 2, true)
  const axeEdgeGeo = createExtrudedShape(axeEdgePts, 0.098, 0.008, 1, true)
  trackTemp(axeHeadGeo, axeEdgeGeo)
  put(axe, axeHeadGeo, C_ANVIL_BODY, 0, 0, 0, 1, 1, 1, metalMat)
  put(axe, axeEdgeGeo, 0xdbe6f2, 0, 0, 0, 1, 1, 1, metalMat)

  // 交叉粗麻繩將戰斧穩穩綁在盾面上
  const bindTorus = new TorusGeometry(0.24, 0.026, 7, 22)
  bindTorus.rotateX(PI / 2)
  tempGeometries.add(bindTorus)
  for (const ang of [-0.72, 0.76]) {
    const wrap = frame(crest, 0, 0, 0.22)
    wrap.rotation.z = ang
    for (let k = -1; k <= 1; k++) {
      put(wrap, bindTorus, k === 0 ? C_ROPE_DARK : C_ROPE_LIGHT, 0, k * 0.046, 0, 1.06, 1, 0.82, woodBarkMat)
    }
  }

  // =========================================================================
  // 3. 門口特寫（圓角石門檻 + 雙層圓拱木門 + 胖圓小橘菇門簷與發光燈 + 四把銀亮立劍木架）
  // =========================================================================

  // 3a. 圓角厚石門檻與門前踏腳石（y = -0.35..0.14 m 防微坡露縫）
  const stepGeo = createExtrudedShape(
    [[-0.64, -0.32], [0.64, -0.32], [0.72, 0.04], [0.54, 0.34], [-0.54, 0.34], [-0.72, 0.04]],
    0.48,
    0.032,
    2,
    false
  )
  stepGeo.rotateX(PI / 2)
  applyVerticalTintAO(stepGeo, C_STONE_WARM, -0.35, 0.08, 0.66, 1.0)
  put(shop, stepGeo, C_WHITE, 0, 0.13, 1.66, 1, 1, 1, stoneCarvedMat)

  const steppingStones: readonly [number, number, number, number, number][] = [
    [0.02, 2.02, 0.36, 0.045, 0.20],
    [-0.10, 2.30, 0.28, 0.042, 0.17]
  ]
  for (const [sx, sz, rx, ry, rz] of steppingStones) {
    const st = put(shop, unitRock, C_STONE_WARM, sx, 0.014, sz, rx, ry, rz, stoneCarvedMat)
    st.rotation.y = sx * 2.1
  }

  // 3b. 雙層倒角圓拱木門（正門朝 +Z）
  const doorOuterFrame = createArchFrameGeometry(0.56, 0.90, 0.44, 0.88, 0.0, 0.28, 22, 0.020)
  const doorInnerFrame = createArchFrameGeometry(0.46, 0.89, 0.40, 0.87, 0.0, 0.10, 22, 0.012)
  const doorLeafGeo = createArchGeometry(0.415, 0.875, 0.065, 22, 0.010, true)
  trackTemp(doorOuterFrame, doorInnerFrame, doorLeafGeo)

  put(shop, doorOuterFrame, C_WALNUT_DARK, 0, 0.12, 1.46, 1, 1, 1, timberMat)
  put(shop, doorInnerFrame, C_CEDAR, 0, 0.12, 1.59, 1, 1, 1, timberMat)
  put(shop, doorLeafGeo, C_WALNUT, 0, 0.12, 1.57, 1, 1, 1, timberMat)

  // 門面垂直胡桃木拼接門板條（突出門底 12 mm，打造深邃木板立體縫）
  for (let i = -3; i <= 3; i++) {
    const px = i * 0.108
    const archH = 0.84 + Math.sqrt(Math.max(0, 0.39 * 0.39 - px * px))
    put(
      shop, unitRoundBox, i % 2 === 0 ? C_CEDAR : C_WALNUT,
      px, 0.14 + archH * 0.5, 1.608, 0.094, archH - 0.04, 0.026, timberMat
    )
  }
  // 門角裝飾性黃銅鍛鐵捲點與上下門釘
  for (const side of [-1, 1]) {
    for (const dy of [0.24, 1.06]) {
      put(shop, unitSphereLow, C_BRASS, side * 0.33, dy, 1.628, 0.025, 0.025, 0.020, metalMat)
    }
  }
  // 暖金盾形發光窺視窗（還原原圖 2 門口中央的可愛盾形發光窗！）
  const doorWindowPts: [number, number][] = [
    [0, 0.21], [0.16, 0.15], [0.15, -0.04], [0.10, -0.14],
    [0, -0.22], [-0.10, -0.14], [-0.15, -0.04], [-0.16, 0.15]
  ]
  const doorWinFrameGeo = createExtrudedShape(doorWindowPts, 0.045, 0.012, 2, true)
  const doorWinGlowGeo = createExtrudedShape(doorWindowPts, 0.026, 0.008, 1, true)
  trackTemp(doorWinFrameGeo, doorWinGlowGeo)
  put(shop, doorWinFrameGeo, C_BRASS, 0, 0.94, 1.622, 1.06, 1.06, 1, metalMat)
  put(shop, doorWinGlowGeo, C_GLOW_GOLD, 0, 0.94, 1.644, 0.84, 0.84, 1, glowMat)

  // 黃銅圓門鎖座與橫握門把
  put(shop, unitSphere, C_BRASS, -0.22, 0.62, 1.635, 0.048, 0.048, 0.036, metalMat)
  putBeam(shop, [-0.22, 0.62, 1.668], [-0.35, 0.62, 1.668], 0.018, C_BRASS, metalMat)
  put(shop, unitSphereLow, C_BRASS, -0.35, 0.62, 1.668, 0.022, 0.022, 0.022, metalMat)

  // 3c. 超飽滿胖圓小橘菇門簷（40 邊 LatheGeometry + 暖金發光縫 + 正下方內嵌半球燈泡）
  const awningProfile: [number, number, number][] = [
    [0.00, 1.54, 0xb87646],
    [0.52, 1.52, 0xe8b57d],
    [0.64, 1.51, 0xffe2ac], // idx 2: 小門簷內側發光縫
    [0.72, 1.55, 0xffb268],
    [0.74, 1.64, 0xf27d3b],
    [0.68, 1.78, 0xf37a36],
    [0.54, 1.91, 0xec6b2f],
    [0.32, 1.99, 0xe7612b],
    [0.00, 2.02, 0xdc5726]
  ]
  const AWNING_SEG = 40
  const awningGeo = new LatheGeometry(awningProfile.map(([r, y]) => new Vector2(r, y)), AWNING_SEG)
  {
    const pos = awningGeo.attributes.position
    const cols = new Float32Array(pos.count * 3)
    const pal = awningProfile.map(([, , hex]) => new Color(hex))
    for (let i = 0; i < pos.count; i++) {
      const k = i % awningProfile.length
      cols[i * 3] = pal[k].r
      cols[i * 3 + 1] = pal[k].g
      cols[i * 3 + 2] = pal[k].b
    }
    awningGeo.setAttribute('color', new Float32BufferAttribute(cols, 3))
    weldLatheSeamNormals(awningGeo, awningProfile.length, AWNING_SEG)
  }
  awningGeo.getAttribute('uv').applyMatrix3(new Matrix3().makeScale(2, 1))
  put(shop, awningGeo, C_WHITE, 0, 0, 1.66, 1.05, 1.0, 0.90, tileRoofMat)

  // 小門簷底面內圈細膩暖金發光縫
  {
    const rimPts: Vector3[] = []
    for (let i = 0; i < AWNING_SEG; i++) {
      const a = (TAU * i) / AWNING_SEG
      rimPts.push(new Vector3(0.64 * 1.05 * Math.sin(a), 1.505, 1.66 + 0.64 * 0.90 * Math.cos(a)))
    }
    const awningRimGeo = createTaperedTube(rimPts, () => 0.013, AWNING_SEG, 6, true, C_GLOW_RIM, -10)
    put(shop, awningRimGeo, C_WHITE, 0, 0, 0, 1, 1, 1, glowMat)
  }
  // 小門簷正下方內嵌 1 顆柔和暖金發光半球燈泡＋黃銅燈座環
  const bulbGeo = new SphereGeometry(0.135, 20, 10, 0, TAU, PI * 0.5, PI * 0.5)
  tempGeometries.add(bulbGeo)
  put(shop, unitCylSmooth, C_BRASS, 0, 1.522, 1.98, 0.155, 0.042, 0.155, metalMat)
  put(shop, bulbGeo, C_GLOW_BULB, 0, 1.504, 1.98, 1.0, 0.72, 1.0, glowMat)

  // 3d. 門口右側「四把銀亮立劍木架」（實尺寸 RoundedBoxGeometry + 4 把精雕銀鋼長劍）
  const rack = frame(shop, 0.98, 0.0, 1.72)
  rack.rotation.set(-0.24, 0.22, 0, 'YXZ')

  // 多條水平倒角胡桃木背板
  for (let i = 0; i < 5; i++) {
    put(
      rack, unitRoundBox, i % 2 === 0 ? C_CEDAR : C_HONEY_WOOD,
      0, 0.095 + i * 0.138, 0, 1.06, 0.132, 0.082, timberMat
    )
  }
  // 左右厚實立柱、底槽托木與後方斜撐腿
  for (const side of [-1, 1]) {
    const rx = side * 0.505
    put(rack, unitRoundBox, C_WALNUT, rx, 0.36, 0.045, 0.088, 0.70, 0.095, timberMat)
    putBeam(rack, [rx, 0.62, -0.04], [rx, 0.02, -0.34], 0.046, C_WALNUT_DARK, timberMat)
    put(rack, unitSphereLow, C_IRON, rx, 0.62, 0.098, 0.020, 0.020, 0.014, metalMat)
  }
  put(rack, unitRoundBox, C_WALNUT_DARK, 0, 0.048, 0.072, 1.12, 0.082, 0.165, timberMat)

  // 4 把高光銀鋼長劍整齊並排插立（劍刃中脊、血槽、劍格、握柄與黃銅劍首清清楚楚！）
  const rackBladeGeo = createSwordBladeGeometry(0.068, 0.56, 0.022, 0.65)
  tempGeometries.add(rackBladeGeo)
  for (const sx of [-0.345, -0.115, 0.115, 0.345]) {
    // 長劍高光刀刃
    put(rack, rackBladeGeo, C_WHITE, sx, 0.265, 0.088, 1, 1, 1, metalMat)
    // 橫向劍格（木鐵雙層感）
    put(rack, unitRoundBox, C_WALNUT, sx, 0.258, 0.092, 0.168, 0.052, 0.078, timberMat)
    put(rack, unitRoundBox, C_BRASS, sx, 0.258, 0.094, 0.044, 0.058, 0.084, metalMat)
    // 握柄與黃銅劍首
    put(rack, unitCyl, C_WALNUT_DARK, sx, 0.168, 0.092, 0.026, 0.155, 0.028, woodBarkMat)
    put(rack, unitSphereLow, C_BRASS, sx, 0.088, 0.092, 0.036, 0.030, 0.036, metalMat)
  }

  // =========================================================================
  // 4. 超粗扭曲螺旋老藤（由左前草地 (-2.46, -0.35, 0.85) 拔地而起）＋副牌木樑
  // =========================================================================
  const vineCorePts = [
    new Vector3(-2.46, -0.35, 0.85),
    new Vector3(-2.36, 0.14, 0.94),
    new Vector3(-2.48, 0.68, 1.08),
    new Vector3(-2.48, 1.26, 1.24),
    new Vector3(-2.34, 1.86, 1.40),
    new Vector3(-2.04, 2.30, 1.54),
    new Vector3(-1.60, 2.42, 1.60),
    new Vector3(-1.26, 2.28, 1.64),
    new Vector3(-1.14, 2.08, 1.66),
    new Vector3(-1.24, 1.96, 1.67),
    new Vector3(-1.33, 2.04, 1.64)
  ]
  const vineCurve = new CatmullRomCurve3(vineCorePts, false, 'centripetal', 0.5)
  const VINE_SEGS = 96
  const vineFrames = vineCurve.computeFrenetFrames(VINE_SEGS, false)

  for (const strandSide of [-1, 1]) {
    const strandPts: Vector3[] = []
    for (let i = 0; i <= VINE_SEGS; i++) {
      const u = i / VINE_SEGS
      const p = vineCurve.getPointAt(u)
      const twist = u * TAU * 7.5
      // 根部雙股張開最粗壯，向上優雅收細至尾梢
      const offsetR = lerp(0.086, 0.024, Math.pow(u, 0.78))
      p.addScaledVector(vineFrames.normals[i], strandSide * offsetR * Math.cos(twist))
      p.addScaledVector(vineFrames.binormals[i], strandSide * offsetR * Math.sin(twist))
      strandPts.push(p)
    }
    const strandGeo = createTaperedTube(
      strandPts,
      (t) => lerp(0.095, 0.030, Math.pow(t, 0.72)),
      VINE_SEGS,
      7,
      false,
      strandSide === 1 ? C_BARK_A : C_BARK_B,
      0.34,
      0.62
    )
    put(shop, strandGeo, C_WHITE, 0, 0, 0, 1, 1, 1, woodBarkMat)
  }

  // 老藤上懸掛主大吊牌的兩道纏緊麻繩結（靜態纏在藤身上）
  for (const kx of [-2.04, -1.54]) {
    const ky = kx < -1.8 ? 2.28 : 2.40
    const kz = kx < -1.8 ? 1.54 : 1.60
    const knot = put(shop, unitCyl, C_ROPE_LIGHT, kx, ky, kz, 0.092, 0.072, 0.092, woodBarkMat)
    knot.rotation.z = PI / 2
  }

  // 主屋左側伸出之副招牌懸吊木樑（位於主大牌後右方，1:1 還原原圖前主後副景深層次！）
  putBeam(shop, [-0.90, 1.44, 0.98], [-0.90, 1.44, 1.38], 0.048, C_WALNUT_DARK, timberMat)
  putBeam(shop, [-0.86, 1.44, 1.38], [-1.50, 1.44, 1.38], 0.046, C_CEDAR, timberMat)
  put(shop, unitSphereLow, C_WALNUT_DARK, -1.51, 1.44, 1.38, 0.056, 0.056, 0.056, timberMat)
  putBeam(shop, [-0.90, 1.42, 1.24], [-1.18, 1.16, 0.98], 0.036, C_WALNUT, timberMat)

  // =========================================================================
  // 5. 右側石砌弧形鍛造爐＋短石砌磚煙囪＋爐前圓木墩與鍛鐵鐵砧＋打鐵錘
  // =========================================================================
  const forge = frame(shop, 1.78, 0, 0.34)
  forge.rotation.y = 0.24

  // 5a. 鍛造爐石基座（下探 y = -0.35 m）
  const forgePlinthGeo = new RoundedBoxGeometry(1.24, 0.49, 1.32, 2, 0.04)
  applyVerticalTintAO(forgePlinthGeo, C_STONE_COOL, -0.24, 0.16, 0.64, 1.0)
  put(forge, forgePlinthGeo, C_WHITE, 0, -0.105, 0.02, 1, 1, 1, stoneCarvedMat)

  // 5b. 40 邊弧形 stone-crazy-wall 鍛造爐身
  const forgeBodyGeo = createArchGeometry(0.575, 0.48, 1.16, 40, 0.022, true)
  applyVerticalTintAO(forgeBodyGeo, 0xeadbcc, 0.0, 0.25, 0.74, 1.0)
  put(forge, forgeBodyGeo, C_WHITE, 0, 0.12, 0.0, 1, 1, 1, stoneCrazyMat)

  // 5c. 爐頂後方短石砌磚煙囪（cottage-brick + stone-carved 石冠收邊）
  const chimneyGeo = new RoundedBoxGeometry(0.46, 0.66, 0.46, 2, 0.028)
  put(forge, chimneyGeo, C_BRICK_CHIMNEY, 0, 1.24, -0.24, 1, 1, 1, brickMat)
  put(forge, unitRoundBox, C_STONE_MID, 0, 1.59, -0.24, 0.56, 0.10, 0.56, stoneCarvedMat)
  put(forge, unitRoundBox, C_IRON_DARK, 0, 1.65, -0.24, 0.32, 0.025, 0.32, metalMat)

  // 5d. 爐口深膛＋左右柱石＋9 塊逐塊倒角 stone-carved 楔形拱石
  const hearthBackGeo = createArchGeometry(0.425, 0.35, 0.06, 22, 0.0, false)
  tempGeometries.add(hearthBackGeo)
  put(forge, hearthBackGeo, 0x302325, 0, 0.14, 0.555, 1, 1, 1, stoneCarvedMat)

  for (const side of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      put(
        forge, unitRoundBox, row === 0 ? C_STONE_COOL : C_STONE_MID,
        side * 0.505, 0.22 + row * 0.175, 0.575, 0.20, 0.168, 0.28, stoneCarvedMat
      )
    }
  }
  for (let i = 0; i < 9; i++) {
    const a0 = (i * PI) / 9 + 0.012
    const a1 = ((i + 1) * PI) / 9 - 0.012
    const rIn = 0.405
    const rOut = i === 4 ? 0.648 : 0.602
    const wedgePts: [number, number][] = [
      [rIn * Math.cos(a0), rIn * Math.sin(a0)],
      [rOut * Math.cos(a0), rOut * Math.sin(a0)],
      [rOut * Math.cos(a1), rOut * Math.sin(a1)],
      [rIn * Math.cos(a1), rIn * Math.sin(a1)]
    ]
    const wedgeGeo = createExtrudedShape(wedgePts, 0.255, 0.012, 2, true)
    const shade = [C_STONE_WARM, C_STONE_MID, C_STONE_COOL][i % 3]
    put(forge, wedgeGeo, shade, 0, 0.48, 0.57 + (i % 2) * 0.012, 1, 1, 1, stoneCarvedMat)
  }

  // 5e. 鍛鐵防燙欄杆（3 根深鐵橫柵＋鉚釘）
  for (const gy of [0.225, 0.315, 0.405]) {
    put(forge, unitRoundBox, C_IRON, 0, gy, 0.665, 0.84, 0.044, 0.048, metalMat)
  }

  // 5f. 爐膛暖紅餘燼炭床與發光炭塊（靜態歸入 glowMat，零額外 DC）
  const emberBedGeo = createArchGeometry(0.355, 0.305, 0.022, 20, 0.0, false)
  tempGeometries.add(emberBedGeo)
  put(forge, emberBedGeo, C_EMBER_DEEP, 0, 0.16, 0.618, 1, 1, 1, glowMat)
  const emberChunks: readonly [number, number, number, number, number][] = [
    [-0.19, 0.08, 0.046, C_EMBER_BRIGHT, 0.22],
    [0.01, 0.095, 0.054, 0xff7c24, -0.14],
    [0.20, 0.076, 0.044, C_EMBER_BRIGHT, 0.31],
    [-0.09, 0.068, 0.038, C_EMBER_DEEP, 0.45],
    [0.11, 0.066, 0.040, 0xff6b22, -0.32]
  ]
  for (const [ex, ew, eh, ecol, erz] of emberChunks) {
    const ch = put(forge, unitRock, ecol, ex, 0.19, 0.635, ew, eh, 0.028, glowMat)
    ch.rotation.z = erz
  }

  // 5g. 柔和 AdditiveBlending 暖紅爐口光暈
  put(forge, unitSphere, C_WHITE, 0, 0.36, 0.685, 0.44, 0.32, 0.14, fireHaloMat)

  // 5h. 爐前厚實圓木墩＋經典雙角鍛鐵鐵砧＋斜放打鐵錘
  const anvilStation = frame(shop, 1.96, 0, 1.38)
  anvilStation.rotation.y = -0.38

  // 圓木墩（下探 y = -0.35..0.56 m，外皮 wood-bark + 兩道鍛鐵防裂箍）
  const stumpGeo = new CylinderGeometry(0.29, 0.33, 0.91, 20)
  applyVerticalTintAO(stumpGeo, C_BARK_A, -0.45, -0.04, 0.64, 1.0)
  put(anvilStation, stumpGeo, C_WHITE, 0, 0.105, 0, 1, 1, 1, woodBarkMat)
  put(anvilStation, unitCylSmooth, C_HONEY_WOOD, 0, 0.562, 0, 0.275, 0.016, 0.275, timberMat)
  for (const hy of [0.16, 0.45]) {
    put(anvilStation, unitCylSmooth, C_IRON, 0, hy, 0, 0.314, 0.042, 0.314, metalMat)
  }

  // 精雕高光鍛鐵鐵砧（ExtrudeGeometry 經典雙角鐵砧輪廓！）
  const anvilSilhouette: [number, number][] = [
    [-0.24, 0.00], [0.26, 0.00], [0.24, 0.07], [0.15, 0.10],
    [0.14, 0.22], [0.22, 0.25], [0.40, 0.30], [0.42, 0.39], // 右側方尾角 heel
    [-0.20, 0.39], [-0.46, 0.36], [-0.47, 0.33], [-0.26, 0.23], // 左側尖錐角 horn
    [-0.14, 0.21], [-0.13, 0.10], [-0.22, 0.07]
  ]
  const anvilBodyGeo = createExtrudedShape(anvilSilhouette, 0.22, 0.018, 2, true)
  tempGeometries.add(anvilBodyGeo)
  put(anvilStation, anvilBodyGeo, C_ANVIL_BODY, 0.02, 0.57, 0, 1, 1, 1, metalMat)
  // 頂部拋光高亮鍛打砧面＋側面浮雕小鐵錘徽記
  put(anvilStation, unitRoundBox, C_ANVIL_TOP, 0.10, 0.972, 0, 0.60, 0.036, 0.255, metalMat)
  put(anvilStation, unitBox, C_IRON_DARK, 0.06, 0.875, 0.130, 0.11, 0.048, 0.018, metalMat)
  put(anvilStation, unitBox, C_IRON_DARK, 0.06, 0.825, 0.130, 0.028, 0.082, 0.016, metalMat)

  // 1 把斜放於鐵砧面的打鐵錘
  const hammer = frame(anvilStation, 0.08, 1.015, 0.02)
  hammer.rotation.set(0.08, 0.42, -0.06)
  put(hammer, unitCyl, C_CEDAR, 0, 0, 0, 0.022, 0.38, 0.022, woodBarkMat).rotation.z = PI / 2
  put(hammer, unitRoundBox, C_IRON, 0.15, 0.008, 0, 0.105, 0.078, 0.078, metalMat)
  put(hammer, unitRoundBox, C_ANVIL_TOP, 0.205, 0.008, 0, 0.022, 0.068, 0.068, metalMat)

  // =========================================================================
  // 6. 門前 2 盞迷你暖金提燈＋側面 2 扇圓拱暖金窗＋橡木桶＋小木箱＋滿地小白花
  // =========================================================================

  // 6a. 門前 2 盞溫馨迷你暖金提燈柱（門左與鍛爐前）
  function buildLanternPost(x: number, z: number, armDir: number, yaw: number): void {
    const post = frame(shop, x, 0, z)
    post.rotation.y = yaw
    // 柱基石下探 -0.30 m 防浮空
    const pBase = new CylinderGeometry(0.11, 0.15, 0.42, 12)
    applyVerticalTintAO(pBase, C_STONE_MID, -0.21, 0.10, 0.66, 1.0)
    put(post, pBase, C_WHITE, 0, -0.09, 0, 1, 1, 1, stoneCarvedMat)
    put(post, unitCyl, C_WALNUT_DARK, 0, 0.56, 0, 0.048, 0.98, 0.048, timberMat)
    put(post, unitCyl, C_BRASS, 0, 0.96, 0, 0.056, 0.026, 0.056, metalMat)
    put(post, unitSphereLow, C_BRASS, 0, 1.06, 0, 0.036, 0.032, 0.036, metalMat)
    // 橫懸臂
    const ax = armDir * 0.115
    put(post, unitRoundBox, C_WALNUT, ax, 0.99, 0, 0.25, 0.046, 0.048, timberMat)
    const lx = armDir * 0.21
    put(post, unitCyl, C_IRON, lx, 0.945, 0, 0.009, 0.064, 0.009, metalMat)
    put(post, unitLanternCap, C_BRASS, lx, 0.88, 0, 0.118, 0.072, 0.118, metalMat)
    put(post, unitSphere, C_GLOW_GOLD, lx, 0.79, 0, 0.082, 0.086, 0.082, glowMat)
    put(post, unitCyl, C_BRASS, lx, 0.71, 0, 0.044, 0.022, 0.044, metalMat)
  }
  buildLanternPost(-0.88, 2.02, 1, 0.12)
  buildLanternPost(1.42, 1.94, -1, -0.26)

  // 6b. 側牆 2 扇帶倒角木框與花槽的暖金圓拱窗（貼合主屋奶油胖肚）
  const winFrameGeo = createArchFrameGeometry(0.32, 0.34, 0.23, 0.33, 0.03, 0.11, 18, 0.014)
  const winPaneGeo = createArchGeometry(0.245, 0.33, 0.032, 18, 0.0, true)
  trackTemp(winFrameGeo, winPaneGeo)

  for (const winAngle of [-1.72, 2.24]) {
    const winR = 1.56
    const win = frame(shop, winR * Math.sin(winAngle), 0.88, winR * Math.cos(winAngle))
    win.rotation.y = winAngle
    put(win, winFrameGeo, C_WALNUT_DARK, 0, 0, 0.02, 1, 1, 1, timberMat)
    put(win, winPaneGeo, C_GLOW_GOLD, 0, 0.02, 0.025, 1, 1, 1, glowMat)
    // 十字細木窗櫺
    put(win, unitRoundBox, C_WALNUT, 0, 0.32, 0.056, 0.034, 0.54, 0.028, timberMat)
    put(win, unitRoundBox, C_WALNUT, 0, 0.31, 0.056, 0.46, 0.034, 0.028, timberMat)
    // 倒角花槽與窗台花葉
    put(win, unitRoundBox, C_CEDAR, 0, -0.055, 0.125, 0.72, 0.135, 0.19, timberMat)
    put(win, unitRoundBox, C_WALNUT_DARK, 0, 0.006, 0.125, 0.76, 0.034, 0.215, timberMat)
    for (let f = -2; f <= 2; f++) {
      const fx = f * 0.12
      put(win, unitBud, f % 2 ? 0x5c9644 : 0x7ab34f, fx, 0.045, 0.135, 0.072, 0.055, 0.062, foliageMat)
      put(win, unitBud, f % 2 ? 0xfff8e6 : 0xffd1de, fx, 0.092, 0.142, 0.036, 0.028, 0.036, foliageMat)
    }
  }

  // 6c. 屋旁 1 隻鐵箍橡木桶（右後側）＋ 1 個小木箱（左前側）
  const barrel = frame(shop, 2.04, 0, -0.58)
  const barrelProfile: [number, number][] = [
    [0.23, -0.08], [0.24, 0.0], [0.28, 0.27], [0.24, 0.56], [0.21, 0.56], [0.21, 0.53], [0.0, 0.53]
  ]
  const barrelGeo = new LatheGeometry(barrelProfile.map(([r, y]) => new Vector2(r, y)), 18)
  weldLatheSeamNormals(barrelGeo, barrelProfile.length, 18)
  applyVerticalTintAO(barrelGeo, C_CEDAR, -0.04, 0.22, 0.66, 1.0)
  put(barrel, barrelGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)
  for (const by of [0.09, 0.28, 0.47]) {
    const br = by === 0.28 ? 0.284 : 0.258
    put(barrel, unitCylSmooth, C_IRON, 0, by, 0, br, 0.042, br, metalMat)
  }

  const crate = frame(shop, -1.58, 0.20, 1.12)
  crate.rotation.y = -0.32
  put(crate, unitRoundBox, C_HONEY_WOOD, 0, 0, 0, 0.44, 0.44, 0.44, timberMat)
  for (const s of [-1, 1]) {
    put(crate, unitRoundBox, C_WALNUT, 0, s * 0.19, 0, 0.48, 0.058, 0.48, timberMat)
    put(crate, unitRoundBox, C_CEDAR, s * 0.195, 0, 0.22, 0.058, 0.34, 0.048, timberMat)
  }
  put(crate, unitRoundBox, C_CEDAR, 0, 0, 0.236, 0.42, 0.052, 0.034, timberMat).rotation.z = 0.78

  // 6d. 滿地清新小白花與草簇（緊簇於蘑菇屋基座、老藤與門前草地，維持腳印包圍盒精湊）
  for (let i = 0; i < 34; i++) {
    const ang = 0.24 + hash1(i + 17) * (TAU - 0.48)
    const dist = 1.66 + hash1(i + 83) * 0.56
    const fx = dist * Math.sin(ang)
    const fz = dist * Math.cos(ang)
    // 避開正門小徑、鐵砧木墩正下與鍛爐內部
    if (fz > 1.50 && Math.abs(fx) < 0.62) continue
    if (Math.hypot(fx - 1.96, fz - 1.38) < 0.46) continue
    if (Math.hypot(fx - 1.78, fz - 0.34) < 0.76) continue
    const h = 0.055 + 0.050 * hash1(i + 5)
    put(shop, unitBud, i % 2 ? 0x5c8f41 : 0x76ab4c, fx, h * 0.45, fz, 0.052, h * 0.62, 0.052, foliageMat)
    if (i % 4 !== 0) {
      const petalCol = i % 5 === 0 ? 0xffe0eb : 0xfffaf0
      for (let p = 0; p < 5; p++) {
        const pa = (TAU * p) / 5 + i
        put(
          shop, unitBud, petalCol,
          fx + 0.032 * Math.sin(pa), h + 0.012, fz + 0.032 * Math.cos(pa),
          0.026, 0.016, 0.026, foliageMat
        )
      }
      put(shop, unitBud, 0xf7c24c, fx, h + 0.020, fz, 0.020, 0.016, 0.020, foliageMat)
    }
  }

  // 烘焙所有靜態幾何（11 個靜態 DC）
  assemble(shop, false, 'static')

  // =========================================================================
  // 7. 動態件組裝（爐口 3 顆跳動火焰 + 主大吊牌 + 副小吊牌）
  //    所有動態件嚴格遵守：castShadow = false, userData.noShadow = true, triplanar = false
  // =========================================================================

  // 7a. 爐口 3 顆動態暖金火焰（1 DC，樞軸設於爐膛炭床上緣）
  const flameAnchor = new Group()
  flameAnchor.name = 'forge_flames_anchor'
  flameAnchor.position.set(1.78, 0, 0.34)
  flameAnchor.rotation.y = 0.24
  shop.add(flameAnchor)

  const flamePivot = new Group()
  flamePivot.name = 'forge_flames_pivot'
  flamePivot.position.set(0, 0.20, 0.638)
  flameAnchor.add(flamePivot)

  const flameSpecs: readonly [number, number, number, number, number][] = [
    [-0.165, 0.092, 0.195, 0xffaa33, 0.14],
    [0.000, 0.118, 0.285, 0xffe078, -0.06],
    [0.165, 0.090, 0.185, 0xff9d2e, -0.16]
  ]
  for (const [fx, fw, fh, fcol, rz] of flameSpecs) {
    const fl = put(flamePivot, unitSphere, fcol, fx, fh * 0.46, 0, fw, fh, 0.022, flameMat)
    fl.rotation.z = rz
  }
  assemble(flamePivot, true, 'flame')

  // 共用吊鏈圓環原型（不歸入靜態）
  const chainLinkGeo = new TorusGeometry(0.032, 0.009, 5, 10)
  const cornerRingGeo = new TorusGeometry(0.052, 0.013, 6, 12)
  trackTemp(chainLinkGeo, cornerRingGeo)

  // 7b. 主大懸吊木牌（2 DC: signFaceMat + signMetalMat；triplanar: false, castShadow: false）
  const mainSignPivot = new Group()
  mainSignPivot.name = 'main_sign_pivot'
  mainSignPivot.position.set(-1.79, 2.33, 1.57)
  shop.add(mainSignPivot)

  // 左右 2 條細鍛鐵吊鏈（各 4 節交錯圓環）＋ 頂部掛環
  for (const cx of [-0.26, 0.26]) {
    put(mainSignPivot, cornerRingGeo, C_IRON, cx, -0.02, 0, 0.92, 1.05, 0.92, signMetalMat).rotation.y = 0.4
    for (let k = 0; k < 4; k++) {
      const link = put(mainSignPivot, chainLinkGeo, C_IRON, cx, -0.08 - k * 0.048, 0, 0.88, 1.18, 0.88, signMetalMat)
      link.rotation.y = k % 2 === 0 ? 0.15 : PI * 0.5 + 0.15
    }
    put(mainSignPivot, cornerRingGeo, C_IRON, cx, -0.28, 0, 0.82, 1.02, 0.82, signMetalMat).rotation.y = 0.6
  }
  // 實尺寸 RoundedBoxGeometry 主木牌（完整保留 4 塊胡桃木板＋銀劍與十字圓盾，正反兩面皆正向清晰！）
  const mainBoardGeo = createSignBoardGeometry(0.92, 0.84, 0.084, 0.018, 0.03, 0.97, 0.03, 0.97)
  const mainBoardNode = frame(mainSignPivot, 0, -0.71, 0)
  mainBoardNode.rotation.z = 0.025
  put(mainBoardNode, mainBoardGeo, C_WHITE, 0, 0, 0, 1, 1, 1, signFaceMat)
  // 四角鍛鐵吊環與立體鉚釘
  for (const sx of [-0.41, 0.41]) {
    for (const sy of [-0.36, 0.36]) {
      for (const sz of [-1, 1]) {
        put(mainBoardNode, unitSphereLow, C_IRON_DARK, sx, sy, sz * 0.044, 0.020, 0.020, 0.012, signMetalMat)
      }
    }
    put(mainBoardNode, cornerRingGeo, C_IRON, sx * 0.64, 0.425, 0, 0.72, 0.72, 0.72, signMetalMat).rotation.y = PI / 2
  }
  assemble(mainSignPivot, true, 'main_sign')

  // 7c. 小副懸吊木牌（2 DC: signFaceMat + signMetalMat；triplanar: false, castShadow: false）
  const sideSignPivot = new Group()
  sideSignPivot.name = 'side_sign_pivot'
  sideSignPivot.position.set(-1.20, 1.44, 1.38)
  shop.add(sideSignPivot)

  for (const cx of [-0.19, 0.19]) {
    put(sideSignPivot, cornerRingGeo, C_IRON, cx, -0.02, 0, 0.75, 0.88, 0.75, signMetalMat).rotation.y = 0.3
    for (let k = 0; k < 3; k++) {
      const link = put(sideSignPivot, chainLinkGeo, C_IRON, cx, -0.072 - k * 0.044, 0, 0.78, 1.05, 0.78, signMetalMat)
      link.rotation.y = k % 2 === 0 ? 0.1 : PI * 0.5 + 0.1
    }
  }
  // 截取手繪圖集核心銀劍與十字圓盾區（比例 1.39 與木板 0.60x0.43 完美吻合零拉伸）
  const sideBoardGeo = createSignBoardGeometry(0.60, 0.43, 0.068, 0.014, 0.16, 0.88, 0.22, 0.74)
  const sideBoardNode = frame(sideSignPivot, 0, -0.40, 0)
  sideBoardNode.rotation.z = -0.032
  put(sideBoardNode, sideBoardGeo, C_WHITE, 0, 0, 0, 1, 1, 1, signFaceMat)
  for (const sx of [-0.24, 0.24]) {
    for (const sy of [-0.16, 0.16]) {
      for (const sz of [-1, 1]) {
        put(sideBoardNode, unitSphereLow, C_IRON_DARK, sx, sy, sz * 0.036, 0.016, 0.016, 0.010, signMetalMat)
      }
    }
  }
  assemble(sideSignPivot, true, 'side_sign')

  // 即建即毀所有暫存原型幾何
  for (const g of tempGeometries) g.dispose()
  tempGeometries.clear()

  // 套用擺放座標並掛載至 parent
  shop.position.set(place.x, place.y, place.z)
  shop.rotation.y = place.yaw
  shop.scale.setScalar(place.scale ?? 1)
  parent.add(shop)

  return {
    group: shop,
    update(t: number, paused: boolean, night = false, bloom = false): void {
      if (paused || disposed) return

      // 雙吊牌自然微風擺動（錯開頻率與相位，靈動不呆板）
      mainSignPivot.rotation.x = 0.052 * Math.sin(1.26 * t) + 0.014 * Math.sin(2.68 * t)
      mainSignPivot.rotation.z = 0.016 * Math.sin(0.92 * t + 0.45)

      sideSignPivot.rotation.x = 0.046 * Math.sin(1.62 * t + 0.85)
      sideSignPivot.rotation.z = 0.014 * Math.cos(1.14 * t)

      // 鍛爐火焰躍動與發光呼吸
      const flicker = 0.92 + 0.10 * Math.sin(t * 6.1) + 0.04 * Math.sin(t * 14.9)
      flamePivot.scale.set(
        1.0 - 0.045 * Math.sin(t * 5.8),
        0.92 + 0.14 * Math.sin(t * 5.8) + 0.06 * Math.sin(t * 13.4),
        1.0
      )
      flamePivot.rotation.z = 0.07 * Math.sin(t * 4.2 + 0.35)

      const bloomBoost = bloom ? 1.12 : 1.0
      flameMat.color.setScalar((night ? 1.56 : 1.32) * bloomBoost * flicker)
      fireHaloMat.opacity = (night ? 0.34 : 0.24) * bloomBoost + 0.06 * Math.sin(t * 5.1)
      glowMat.color.setScalar((night ? 1.52 : 1.24) * bloomBoost * (0.985 + 0.015 * Math.sin(t * 1.9)))
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      shop.removeFromParent()
      for (const g of ownedGeometries) g.dispose()
      ownedGeometries.clear()
      for (const m of ownedMaterials) m.dispose()
      ownedMaterials.clear()
      for (const tex of ownedTextures) tex.dispose()
      ownedTextures.clear()
    }
  }
}
