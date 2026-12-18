import {
  BoxGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  SRGBColorSpace,
  Shape,
  SphereGeometry,
  CanvasTexture,
  TorusGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
  type MeshStandardMaterialParameters,
  type Side,
  type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createCrestBannerCanvas } from './forestBanners'

export type MushroomClockPlacement = {
  x: number
  y: number
  z: number
  yaw?: number
  scale?: number
}

type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }
type PbrKind =
  | 'stone-carved' | 'stone-cobble' | 'plaster-cream' | 'wood-plank'
  | 'wood-bark' | 'mushroom-cap' | 'meadow-grass' | 'fabric-woven'
  | 'roof-shingle' | 'cottage-brick' | 'timber-carved' | null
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
  map?: Texture | null
  emissive?: number
  emissiveMap?: Texture | null
  emissiveIntensity?: number
  subsurface?: number
  base?: MeshStandardMaterialParameters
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

const TAU = Math.PI * 2
const UP_Y = new Vector3(0, 1, 0)
const UP_Z = new Vector3(0, 0, 1)

// 傘帽 LatheGeometry 輪廓 [r, y]（單位 m，scale = 1.0，含底緣內收與微尖帽頂）
const CAP_PROFILE: readonly (readonly [number, number])[] = [
  [0.28, 1.54],
  [0.64, 1.52],
  [0.74, 1.545],
  [0.77, 1.58],
  [0.774, 1.674],
  [0.76, 1.752],
  [0.726, 1.824],
  [0.674, 1.89],
  [0.602, 1.95],
  [0.513, 2.005],
  [0.409, 2.053],
  [0.292, 2.095],
  [0.162, 2.131],
  [0, 2.16],
]

// 5 塊淡黃圓斑點精確貼合座標（球心沿外法線嵌入 -0.004 m，避免懸空與 Z-fighting）
const CAP_SPOTS: readonly {
  sr: number
  pos: readonly [number, number, number]
  normal: readonly [number, number, number]
}[] = [
  { sr: 0.145, pos: [-0.413, 1.887, 0.529], normal: [-0.439, 0.702, 0.562] },
  { sr: 0.125, pos: [0.422, 1.924, 0.468], normal: [0.423, 0.775, 0.47] },
  { sr: 0.095, pos: [-0.037, 2.04, 0.428], normal: [-0.034, 0.919, 0.393] },
  { sr: 0.14, pos: [-0.558, 1.9, -0.349], normal: [-0.581, 0.728, -0.363] },
  { sr: 0.135, pos: [0.538, 1.875, -0.42], normal: [0.583, 0.672, -0.456] },
]

function smoothstep(edge0: number, edge1: number, x: number): number {
  const u = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return u * u * (3 - 2 * u)
}

/** 依傘帽底緣輪廓內插 y，使菌褶圓盤貼齊帽底且不產生 Z-fighting。 */
function capBottomY(r: number): number {
  if (r <= 0.64) {
    const t = Math.max(0, (r - 0.28) / (0.64 - 0.28))
    return 1.54 + (1.52 - 1.54) * t
  }
  const t = Math.min(1, (r - 0.64) / (0.74 - 0.64))
  return 1.52 + (1.545 - 1.52) * t
}

/** 256×256 傘底放射狀深／淺棕條紋菌褶貼圖。 */
function createGillTexture(): CanvasTexture {
  const size = 256
  const half = size / 2
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#4a2e1d'
    ctx.fillRect(0, 0, size, size)

    const ridges = 24
    const step = TAU / (ridges * 2)
    for (let i = 0; i < ridges * 2; i++) {
      ctx.beginPath()
      ctx.moveTo(half, half)
      ctx.arc(half, half, half, i * step, (i + 1) * step)
      ctx.closePath()
      ctx.fillStyle = i % 2 === 0 ? '#7c5434' : '#4a2e1d'
      ctx.fill()
    }

    // 內外柔和陰影，強化傘底凹陷立體感
    const shade = ctx.createRadialGradient(half, half, half * 0.34, half, half, half)
    shade.addColorStop(0, 'rgba(38, 20, 10, 0.55)')
    shade.addColorStop(0.28, 'rgba(38, 20, 10, 0.08)')
    shade.addColorStop(0.82, 'rgba(38, 20, 10, 0.05)')
    shade.addColorStop(1, 'rgba(38, 20, 10, 0.42)')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, size, size)
  }

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** 512×512 原木橫紋雙金圈齒輪環錶盤貼圖。 */
function createDialTexture(): CanvasTexture {
  const size = 512
  const half = size / 2
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    // 1. 溫暖原木橫紋底
    const baseGrad = ctx.createLinearGradient(0, 0, 0, size)
    baseGrad.addColorStop(0, '#d8a96c')
    baseGrad.addColorStop(0.28, '#cc9859')
    baseGrad.addColorStop(0.54, '#d8a96c')
    baseGrad.addColorStop(0.8, '#c48e4e')
    baseGrad.addColorStop(1, '#cf9b5c')
    ctx.fillStyle = baseGrad
    ctx.fillRect(0, 0, size, size)

    // 14 條微正弦木筋
    ctx.lineCap = 'round'
    for (let i = 0; i < 14; i++) {
      const y0 = 26 + (i / 13) * (size - 52)
      const amp = 3.2 + (i % 3) * 1.4
      const freq = 0.014 + (i % 4) * 0.0025
      const phase = i * 1.37
      ctx.beginPath()
      for (let x = 0; x <= size; x += 12) {
        const y = y0 + Math.sin(x * freq + phase) * amp
        if (x === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(168, 113, 56, 0.42)' : 'rgba(148, 94, 42, 0.28)'
      ctx.lineWidth = i % 3 === 0 ? 3.2 : 2
      ctx.stroke()
    }

    // 2. 邊緣柔和徑向內陰影
    const vignette = ctx.createRadialGradient(half, half, half * 0.56, half, half, half)
    vignette.addColorStop(0, 'rgba(64, 34, 14, 0)')
    vignette.addColorStop(0.76, 'rgba(64, 34, 14, 0.1)')
    vignette.addColorStop(1, 'rgba(52, 26, 10, 0.42)')
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, size, size)

    // 3. 雙層細金內圈（配微暗描邊增強層次）
    const drawGoldRing = (r: number, width: number) => {
      ctx.beginPath()
      ctx.arc(half, half, r, 0, TAU)
      ctx.strokeStyle = 'rgba(78, 45, 22, 0.45)'
      ctx.lineWidth = width + 3
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(half, half, r, 0, TAU)
      ctx.strokeStyle = '#f0c446'
      ctx.lineWidth = width
      ctx.stroke()
    }
    drawGoldRing(228, 5)
    drawGoldRing(166, 3)

    // 4. 12 刻度圓點
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU - Math.PI / 2
      const px = half + Math.cos(a) * 198
      const py = half + Math.sin(a) * 198
      const major = i % 3 === 0
      ctx.beginPath()
      ctx.arc(px, py, major ? 9 : 5.5, 0, TAU)
      ctx.fillStyle = major ? '#f0c446' : '#4e2d16'
      ctx.fill()
      if (major) {
        ctx.strokeStyle = '#4e2d16'
        ctx.lineWidth = 2.8
        ctx.stroke()
      }
    }

    // 5. 中央 12 齒金銅齒輪環（r = 68..86，內孔 r = 48）
    const teeth = 12
    ctx.save()
    ctx.translate(half, half)
    ctx.beginPath()
    const seg = TAU / teeth
    for (let i = 0; i < teeth; i++) {
      const a0 = i * seg
      const a1 = a0 + seg * 0.18
      const a2 = a0 + seg * 0.32
      const a3 = a0 + seg * 0.68
      const a4 = a0 + seg * 0.82
      const pts: readonly (readonly [number, number])[] = [
        [Math.cos(a0) * 68, Math.sin(a0) * 68],
        [Math.cos(a1) * 68, Math.sin(a1) * 68],
        [Math.cos(a2) * 86, Math.sin(a2) * 86],
        [Math.cos(a3) * 86, Math.sin(a3) * 86],
        [Math.cos(a4) * 68, Math.sin(a4) * 68],
      ]
      pts.forEach(([px, py], idx) => {
        if (i === 0 && idx === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
    }
    ctx.closePath()
    // 反向繪製內孔形成 evenodd 鏤空環
    ctx.moveTo(48, 0)
    ctx.arc(0, 0, 48, 0, TAU, true)
    ctx.fillStyle = '#d9a432'
    ctx.fill('evenodd')
    ctx.strokeStyle = '#6c4412'
    ctx.lineWidth = 2.5
    ctx.stroke()
    ctx.restore()
  }

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** 建立置中於 z = 0 的 10 齒機械齒輪幾何體（左右齒輪共用）。 */
function createGearGeometry(): ExtrudeGeometry {
  const teeth = 10
  const rRoot = 0.145
  const rTip = 0.195
  const shape = new Shape()
  const seg = TAU / teeth
  for (let i = 0; i < teeth; i++) {
    const a0 = i * seg
    const a1 = a0 + seg * 0.18
    const a2 = a0 + seg * 0.3
    const a3 = a0 + seg * 0.7
    const a4 = a0 + seg * 0.82
    const p0x = Math.cos(a0) * rRoot
    const p0y = Math.sin(a0) * rRoot
    if (i === 0) shape.moveTo(p0x, p0y)
    else shape.lineTo(p0x, p0y)
    shape.lineTo(Math.cos(a1) * rRoot, Math.sin(a1) * rRoot)
    shape.lineTo(Math.cos(a2) * rTip, Math.sin(a2) * rTip)
    shape.lineTo(Math.cos(a3) * rTip, Math.sin(a3) * rTip)
    shape.lineTo(Math.cos(a4) * rRoot, Math.sin(a4) * rRoot)
  }
  shape.closePath()

  const depth = 0.06
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 1,
  })
  geo.translate(0, 0, -depth / 2)
  geo.computeVertexNormals()
  return geo
}

/** 依圓柱頸高度取得對應半徑（y ∈ [1.16, 1.60]，r = 0.34 → 0.30）。 */
function neckRadiusAt(y: number): number {
  const t = Math.max(0, Math.min(1, (y - 1.16) / 0.44))
  return 0.34 + (0.3 - 0.34) * t
}

/**
 * 新增楓之谷經典「菇菇鐘（Mushroom Clock）」獨立 3D 物件。
 *
 * 座標約定：
 * - 局部原點 `(0, 0, 0)` 為青苔草地木台頂面中心，正面錶盤朝向局部 `+Z`。
 * - 支柱延伸至局部 `y = -18`，在任意地形高度下皆不懸空。
 * - 推薦放置：`{ x: -5.6, y: -1.55, z: 2.5, yaw: 1.92, scale: 1 }`。
 */
export function addMushroomClock(
  parent: Object3D,
  opts: MushroomClockPlacement,
  pbr?: PbrLike,
): {
  update(t: number, paused: boolean): void
  dispose(): void
} {
  const { x, y, z, yaw = 0, scale = 1 } = opts

  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  const textures = new Set<Texture>()
  const instancedMeshes = new Set<InstancedMesh>()
  const dynamicGroups = new Set<Object3D>()

  const trackGeo = <T extends BufferGeometry>(geo: T): T => {
    geometries.add(geo)
    return geo
  }
  const trackTex = <T extends Texture>(tex: T): T => {
    textures.add(tex)
    return tex
  }
  const makeMat = (matOpts: PbrMatOpts): MeshStandardMaterial => {
    if (pbr) return pbr.create(matOpts)
    const mat = createFallbackStandard(matOpts)
    materials.add(mat)
    return mat
  }

  // 共用暫存物件（僅建構期使用）
  const dummy = new Object3D()
  const vA = new Vector3()
  const vB = new Vector3()
  const vDir = new Vector3()
  const qTmp = new Quaternion()
  const cTmp = new Color()

  const root = new Group()
  root.name = 'forestMushroomClock'
  root.position.set(x, y, z)
  root.rotation.y = yaw
  root.scale.setScalar(scale)
  parent.add(root)

  // 共用貼圖（共 3 張：錶盤、菌褶、紅底金邊橘菇旗面）
  const gillTex = trackTex(createGillTexture())
  const dialTex = trackTex(createDialTexture())
  const bannerTex = trackTex(new CanvasTexture(createCrestBannerCanvas('mushroom')))
  bannerTex.colorSpace = SRGBColorSpace
  bannerTex.anisotropy = 4

  // 共用 PBR 材質（34 個獨立語意材質，動態件統一 triplanar: false 防紋理滑動）
  const matBrass = makeMat({ kind: null, color: 0xe8b93a, emissive: 0x6b4708, emissiveIntensity: 0.16, metalness: 0.84, roughness: 0.28, envMapIntensity: 0.92, triplanar: false })
  const matBell = makeMat({ kind: null, color: 0xf2cc38, emissive: 0x6b4708, emissiveIntensity: 0.16, side: DoubleSide, metalness: 0.84, roughness: 0.28, envMapIntensity: 0.92, triplanar: false })
  const matRivet = makeMat({ kind: null, color: 0xf2cc38, emissive: 0x6b4708, emissiveIntensity: 0.16, metalness: 0.84, roughness: 0.28, envMapIntensity: 0.92, triplanar: false })
  const matWarmGold = makeMat({ kind: null, color: 0xd8a842, emissive: 0x6b4708, emissiveIntensity: 0.12, metalness: 0.84, roughness: 0.28, envMapIntensity: 0.92, triplanar: false })
  const matCap = makeMat({ kind: 'mushroom-cap', color: 0xffffff, vertexColors: true, emissive: 0x3b1206, emissiveIntensity: 0.08, roughness: 0.60, metalness: 0.0, normalScale: 0.24, tileScale: 0.85, albedoStrength: 0.16, envMapIntensity: 0.68, subsurface: 0.14, triplanar: true })
  const matOrange = makeMat({ kind: 'mushroom-cap', color: 0xe05224, emissive: 0x3b1206, emissiveIntensity: 0.08, roughness: 0.60, metalness: 0.0, normalScale: 0.24, tileScale: 0.85, albedoStrength: 0.16, envMapIntensity: 0.68, subsurface: 0.14, triplanar: true })
  const matSpot = makeMat({ kind: 'mushroom-cap', color: 0xf7dc6f, emissive: 0x4a360a, emissiveIntensity: 0.08, roughness: 0.60, metalness: 0.0, normalScale: 0.24, tileScale: 0.85, albedoStrength: 0.16, envMapIntensity: 0.65, subsurface: 0.14, triplanar: false })
  const matGill = makeMat({ kind: 'mushroom-cap', map: gillTex, roughness: 0.76, metalness: 0.0, normalScale: 0.22, envMapIntensity: 0.55, normalOnly: true, albedoStrength: 0, triplanar: true })
  const matCream = makeMat({ kind: 'plaster-cream', color: 0xf6ead2, roughness: 0.88, metalness: 0.0, normalScale: 0.24, tileScale: 1.10, albedoStrength: 0.16, envMapIntensity: 0.60, triplanar: true })
  const matCreamBack = makeMat({ kind: 'plaster-cream', color: 0xead9b8, roughness: 0.88, metalness: 0.0, normalScale: 0.24, tileScale: 1.10, albedoStrength: 0.16, envMapIntensity: 0.60, triplanar: false })
  const matRed = makeMat({ kind: null, color: 0xb52020, emissive: 0x3b1206, emissiveIntensity: 0.08, roughness: 0.38, metalness: 0.08, envMapIntensity: 0.65, triplanar: false })
  const matDial = makeMat({ kind: 'wood-plank', map: dialTex, emissiveMap: dialTex, emissive: 0xffe4ad, emissiveIntensity: 0.34, roughness: 0.55, metalness: 0.04, normalScale: 0.15, envMapIntensity: 0.35, normalOnly: true, albedoStrength: 0, triplanar: false })
  if (!matDial.emissiveMap) {
    matDial.emissiveMap = dialTex
    matDial.needsUpdate = true
  }
  const matBlue = makeMat({ kind: null, color: 0x246bce, emissive: 0x1a3f7a, emissiveIntensity: 0.25, roughness: 0.42, metalness: 0.12, envMapIntensity: 0.65, triplanar: false })
  const matWhite = makeMat({ kind: null, color: 0xffffff, emissive: 0x1a3f7a, emissiveIntensity: 0.12, roughness: 0.42, metalness: 0.12, envMapIntensity: 0.65, triplanar: false })
  const matDarkWood = makeMat({ kind: 'timber-carved', color: 0x5c372a, roughness: 0.74, metalness: 0.0, normalScale: 0.68, tileScale: 1.35, albedoStrength: 0.54, envMapIntensity: 0.58, triplanar: true })
  const matBark = makeMat({ kind: 'wood-bark', color: 0x4b2d26, roughness: 0.82, metalness: 0.0, normalScale: 0.44, tileScale: 0.95, albedoStrength: 0.24, envMapIntensity: 0.55, triplanar: true })
  const matWood = makeMat({ kind: 'timber-carved', color: 0x824c32, roughness: 0.72, metalness: 0.0, normalScale: 0.30, tileScale: 1.20, albedoStrength: 0.22, envMapIntensity: 0.58, triplanar: false })
  const matCedar = makeMat({ kind: 'timber-carved', color: 0x9e5e3b, roughness: 0.72, metalness: 0.0, normalScale: 0.60, tileScale: 1.45, albedoStrength: 0.50, envMapIntensity: 0.58, triplanar: true })
  const matHoney = makeMat({ kind: 'timber-carved', color: 0xc98a4f, roughness: 0.70, metalness: 0.0, normalScale: 0.58, tileScale: 1.50, albedoStrength: 0.48, envMapIntensity: 0.60, triplanar: true })
  const matStoneRim = makeMat({ kind: 'cottage-brick', color: 0xc2bcb2, roughness: 0.86, metalness: 0.0, normalScale: 0.72, tileScale: 1.65, albedoStrength: 0.62, envMapIntensity: 0.56, triplanar: true })
  const matDoorBack = makeMat({ kind: null, color: 0x3a2012, emissive: 0xffa94d, emissiveIntensity: 1.25, roughness: 0.40, metalness: 0.0, envMapIntensity: 0.35, triplanar: false, base: { toneMapped: false } })
  const matBirdBody = makeMat({ kind: null, color: 0xf7f1e1, roughness: 0.36, metalness: 0.04, envMapIntensity: 0.65, triplanar: false })
  const matBeak = makeMat({ kind: null, color: 0xf29f38, roughness: 0.34, metalness: 0.04, envMapIntensity: 0.65, triplanar: false })
  const matEye = makeMat({ kind: null, color: 0x1e1a18, roughness: 0.14, metalness: 0.08, envMapIntensity: 0.85, triplanar: false })
  const matSilver = makeMat({ kind: null, color: 0xbec5cc, metalness: 0.78, roughness: 0.34, envMapIntensity: 0.85, triplanar: false })
  const matIron = makeMat({ kind: null, color: 0x757b82, metalness: 0.78, roughness: 0.34, envMapIntensity: 0.85, triplanar: false })
  const matIronHub = makeMat({ kind: null, color: 0x949ba3, metalness: 0.78, roughness: 0.34, envMapIntensity: 0.85, triplanar: false })
  const matIronDark = makeMat({ kind: null, color: 0x555b62, metalness: 0.78, roughness: 0.34, envMapIntensity: 0.85, triplanar: false })
  const matMossDark = makeMat({ kind: 'meadow-grass', color: 0x3b7444, roughness: 0.88, metalness: 0.0, normalScale: 0.28, tileScale: 1.20, albedoStrength: 0.20, envMapIntensity: 0.55, triplanar: true })
  const matMossLight = makeMat({ kind: 'meadow-grass', color: 0x5b9b4e, roughness: 0.88, metalness: 0.0, normalScale: 0.28, tileScale: 1.20, albedoStrength: 0.20, envMapIntensity: 0.55, triplanar: true })
  const matTintable = makeMat({ kind: 'meadow-grass', color: 0xffffff, roughness: 0.84, metalness: 0.0, normalScale: 0.20, tileScale: 1.20, albedoStrength: 0.16, envMapIntensity: 0.55, triplanar: true })
  const matPetal = makeMat({ kind: null, color: 0xf5c82e, emissive: 0x5c4206, emissiveIntensity: 0.12, roughness: 0.72, metalness: 0.0, envMapIntensity: 0.55, triplanar: false })
  const matSunflowerCore = makeMat({ kind: 'meadow-grass', color: 0x4a2e1d, roughness: 0.86, metalness: 0.0, normalScale: 0.24, tileScale: 1.40, albedoStrength: 0.18, envMapIntensity: 0.50, triplanar: true })
  const matBanner = makeMat({
    kind: 'fabric-woven',
    map: bannerTex,
    side: DoubleSide,
    alphaTest: 0.5,
    emissive: 0x3a141b,
    emissiveIntensity: 0.14,
    roughness: 0.55,
    metalness: 0.0,
    normalScale: 0.22,
    envMapIntensity: 0.35,
    normalOnly: true,
    albedoStrength: 0,
    triplanar: false,
  })

  const applyShadow = (mesh: Mesh, target: Object3D, mat: Material): void => {
    if (mat === matDoorBack) {
      mesh.castShadow = false
      mesh.receiveShadow = false
      mesh.userData.noShadow = true
    } else if (dynamicGroups.has(target) || mat === matDial) {
      mesh.castShadow = false
      mesh.receiveShadow = true
      mesh.userData.noShadow = true
      if (mat === matBanner) mesh.userData.noAo = true
    } else {
      mesh.castShadow = true
      mesh.receiveShadow = true
    }
  }
  const addMesh = (
    target: Object3D,
    geo: BufferGeometry,
    mat: Material,
    px = 0,
    py = 0,
    pz = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ): Mesh => {
    trackGeo(geo)
    const mesh = new Mesh(geo, mat)
    mesh.position.set(px, py, pz)
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz)
    applyShadow(mesh, target, mat)
    target.add(mesh)
    return mesh
  }
  const addInstanced = (
    target: Object3D,
    geo: BufferGeometry,
    mat: Material,
    count: number,
  ): InstancedMesh => {
    trackGeo(geo)
    const inst = new InstancedMesh(geo, mat, count)
    applyShadow(inst, target, mat)
    instancedMeshes.add(inst)
    target.add(inst)
    return inst
  }

  // 基礎共用幾何
  const unitSphere = trackGeo(new SphereGeometry(1, 12, 8))
  const unitSphereLow = trackGeo(new SphereGeometry(1, 8, 6))
  const unitCyl = trackGeo(new CylinderGeometry(1, 1, 1, 8))

  // =========================================================================
  // 1. 頂部金色 ∞ 雙環發條鑰匙（keyGroup 掛於 (0, 2.16, 0)，頂達 2.44 m）
  // =========================================================================
  const keyGroup = new Group()
  dynamicGroups.add(keyGroup)
  keyGroup.position.set(0, 2.16, 0)
  root.add(keyGroup)

  addMesh(keyGroup, new CylinderGeometry(0.028, 0.032, 0.18, 12), matBrass, 0, 0.08, 0)
  addMesh(keyGroup, new SphereGeometry(0.038, 10, 8), matBrass, 0, 0.17, 0)
  const keyLoopGeo = trackGeo(new TorusGeometry(0.095, 0.025, 10, 20))
  addMesh(keyGroup, keyLoopGeo, matBrass, -0.115, 0.16, 0)
  addMesh(keyGroup, keyLoopGeo, matBrass, 0.115, 0.16, 0)

  // =========================================================================
  // 2. 蘑菇傘帽（LatheGeometry + 5 塊法線貼合斑點 + 放射狀菌褶）
  // =========================================================================
  const capPoints = CAP_PROFILE.map(([r, py]) => new Vector2(r, py))
  const capGeo = trackGeo(new LatheGeometry(capPoints, 28))
  const capPos = capGeo.getAttribute('position')
  const capColors = new Float32Array(capPos.count * 3)
  const cEdge = new Color(0xe05224)
  const cTop = new Color(0xc43c1c)
  for (let i = 0; i < capPos.count; i++) {
    const py = capPos.getY(i)
    const t = smoothstep(1.54, 2.16, py)
    cTmp.lerpColors(cEdge, cTop, t)
    capColors[i * 3] = cTmp.r
    capColors[i * 3 + 1] = cTmp.g
    capColors[i * 3 + 2] = cTmp.b
  }
  capGeo.setAttribute('color', new Float32BufferAttribute(capColors, 3))
  addMesh(root, capGeo, matCap)

  const spotInst = addInstanced(root, unitSphere, matSpot, CAP_SPOTS.length)
  CAP_SPOTS.forEach(({ sr, pos: [sx, sy, sz], normal: [nx, ny, nz] }, i) => {
    vDir.set(nx, ny, nz).normalize()
    qTmp.setFromUnitVectors(UP_Z, vDir)
    dummy.position.set(sx, sy, sz)
    dummy.quaternion.copy(qTmp)
    dummy.scale.set(sr, sr, 0.024)
    dummy.updateMatrix()
    spotInst.setMatrixAt(i, dummy.matrix)
  })
  spotInst.instanceMatrix.needsUpdate = true
  spotInst.computeBoundingSphere()

  // 傘底菌褶圓盤：依半徑貼齊傘帽底緣曲線再下移 0.005 m，避免 Z-fighting 與縫隙
  const gillGeo = trackGeo(new RingGeometry(0.28, 0.72, 28, 4))
  const gillPos = gillGeo.getAttribute('position')
  for (let i = 0; i < gillPos.count; i++) {
    const gx = gillPos.getX(i)
    const gy = gillPos.getY(i)
    const r = Math.hypot(gx, gy)
    // rotateX(+π/2) 會把局部 z 映射到世界 -y
    gillPos.setZ(i, -(capBottomY(r) - 0.005))
  }
  gillGeo.rotateX(Math.PI / 2)
  gillGeo.computeVertexNormals()
  addMesh(root, gillGeo, matGill)

  // =========================================================================
  // 3. 奶油米白圓柱頸、咕咕鐘木拱門、迷你藍帽小鳥與右側藤蔓
  // =========================================================================
  addMesh(root, new CylinderGeometry(0.3, 0.34, 0.44, 20), matCream, 0, 1.38, 0)
  addMesh(root, new TorusGeometry(0.305, 0.02, 8, 20), matWarmGold, 0, 1.53, 0, Math.PI / 2)
  addMesh(root, new TorusGeometry(0.345, 0.022, 8, 20), matWarmGold, 0, 1.2, 0, Math.PI / 2)

  // 拱門外框（微向前突出於圓柱頸表面 r ≈ 0.32..0.33，並略高於 12 點鉚釘）
  const jambGeo = trackGeo(new RoundedBoxGeometry(0.034, 0.145, 0.09, 1, 0.005))
  addMesh(root, jambGeo, matDarkWood, -0.102, 1.352, 0.326)
  addMesh(root, jambGeo, matDarkWood, 0.102, 1.352, 0.326)
  addMesh(root, new TorusGeometry(0.102, 0.018, 10, 22, Math.PI), matDarkWood, 0, 1.425, 0.348)
  // 細黃銅拱內線（沿深木拱環內緣露出 5 mm 金邊，z ∈ [0.340, 0.352] 避開背板與門扇掃掠）
  addMesh(root, new TorusGeometry(0.085, 0.006, 6, 20, Math.PI), matBrass, 0, 1.425, 0.346)

  // 拱形暖光門洞背板（薄擠出並嵌入圓柱頸，避免上角外露或側漏縫）
  const archShape = new Shape()
  archShape.moveTo(-0.092, 1.28)
  archShape.lineTo(0.092, 1.28)
  archShape.lineTo(0.092, 1.425)
  archShape.absarc(0, 1.425, 0.092, 0, Math.PI, false)
  archShape.closePath()
  const doorBackGeo = trackGeo(new ExtrudeGeometry(archShape, { depth: 0.044, bevelEnabled: false }))
  addMesh(root, doorBackGeo, matDoorBack, 0, 0, 0.294)

  // 雙開小木扇（樞紐在左右門框內側，面向 +Z 向外敞開）
  const doorGeo = trackGeo(new BoxGeometry(0.086, 0.152, 0.016))
  const leftDoorPivot = new Group()
  dynamicGroups.add(leftDoorPivot)
  leftDoorPivot.position.set(-0.09, 1.352, 0.362)
  leftDoorPivot.rotation.y = -0.38
  root.add(leftDoorPivot)
  addMesh(leftDoorPivot, doorGeo, matWood, 0.043, 0, 0)

  const rightDoorPivot = new Group()
  dynamicGroups.add(rightDoorPivot)
  rightDoorPivot.position.set(0.09, 1.352, 0.362)
  rightDoorPivot.rotation.y = 0.38
  root.add(rightDoorPivot)
  addMesh(rightDoorPivot, doorGeo, matWood, -0.043, 0, 0)

  // 小木陽台與護欄（嚴禁在 x ∈ [-0.11, 0.11] 前護欄內側新增立柱，保留雙門 0..1.55 rad 掃掠淨空）
  addMesh(root, new RoundedBoxGeometry(0.27, 0.024, 0.13, 1, 0.005), matDarkWood, 0, 1.272, 0.39)
  addMesh(root, new RoundedBoxGeometry(0.27, 0.018, 0.018, 1, 0.004), matHoney, 0, 1.314, 0.444)
  const sideRailGeo = trackGeo(new RoundedBoxGeometry(0.018, 0.018, 0.102, 1, 0.004))
  addMesh(root, sideRailGeo, matHoney, -0.126, 1.314, 0.384)
  addMesh(root, sideRailGeo, matHoney, 0.126, 1.314, 0.384)
  const railPostGeo = trackGeo(new BoxGeometry(0.016, 0.021, 0.016))
  addMesh(root, railPostGeo, matDarkWood, -0.126, 1.2945, 0.444)
  addMesh(root, railPostGeo, matDarkWood, 0.126, 1.2945, 0.444)

  // 前角柱頂端小金珠 ×2＋拱頂楔石珠 ×1（共用 1 個 InstancedMesh，零額外 DC）
  const brassFinialSpecs: readonly (readonly [number, number, number, number])[] = [
    [-0.126, 1.331, 0.444, 0.014],
    [0.126, 1.331, 0.444, 0.014],
    [0, 1.524, 0.364, 0.013],
  ]
  const brassFinialInst = addInstanced(root, unitSphere, matBrass, brassFinialSpecs.length)
  brassFinialSpecs.forEach(([bx, by, bz, br], i) => {
    dummy.position.set(bx, by, bz)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.setScalar(br)
    dummy.updateMatrix()
    brassFinialInst.setMatrixAt(i, dummy.matrix)
  })
  brassFinialInst.instanceMatrix.needsUpdate = true
  brassFinialInst.computeBoundingSphere()

  // 兩側護欄中段小欄柱 ×2＋陽台底板下方牛腿斜托 ×2（避開雙門掃掠與 12 點鉚釘）
  const balconyTrimInst = addInstanced(root, new BoxGeometry(1, 1, 1), matDarkWood, 4)
  const balconyTrimSpecs: readonly {
    pos: readonly [number, number, number]
    rot: readonly [number, number, number]
    scale: readonly [number, number, number]
  }[] = [
    { pos: [-0.126, 1.2945, 0.394], rot: [0, 0, 0], scale: [0.016, 0.021, 0.016] },
    { pos: [0.126, 1.2945, 0.394], rot: [0, 0, 0], scale: [0.016, 0.021, 0.016] },
    { pos: [-0.09, 1.246, 0.372], rot: [-0.38, 0, 0], scale: [0.022, 0.018, 0.104] },
    { pos: [0.09, 1.246, 0.372], rot: [-0.38, 0, 0], scale: [0.022, 0.018, 0.104] },
  ]
  balconyTrimSpecs.forEach(({ pos: [tx, ty, tz], rot: [rx, ry, rz], scale: [sx, sy, sz] }, i) => {
    dummy.position.set(tx, ty, tz)
    dummy.rotation.set(rx, ry, rz)
    dummy.scale.set(sx, sy, sz)
    dummy.updateMatrix()
    balconyTrimInst.setMatrixAt(i, dummy.matrix)
  })
  balconyTrimInst.instanceMatrix.needsUpdate = true
  balconyTrimInst.computeBoundingSphere()

  // 可愛迷你藍帽小鳥＋小黃喇叭
  const birdBaseY = 1.334
  const birdBaseZ = 0.348
  const birdGroup = new Group()
  dynamicGroups.add(birdGroup)
  birdGroup.position.set(0, birdBaseY, birdBaseZ)
  root.add(birdGroup)

  addMesh(birdGroup, new SphereGeometry(0.038, 10, 8), matBirdBody, 0, 0, 0)
  addMesh(birdGroup, new SphereGeometry(0.031, 10, 8), matBirdBody, 0, 0.046, 0.015)
  addMesh(birdGroup, new ConeGeometry(0.033, 0.044, 8), matBlue, 0, 0.08, 0.011, -0.18, 0, 0)
  addMesh(birdGroup, new ConeGeometry(0.009, 0.02, 6), matBeak, 0, 0.042, 0.048, Math.PI / 2, 0, 0)
  // 喇叭尖端朝向小鳥嘴（-Z），喇叭口朝外（+Z）
  addMesh(birdGroup, new ConeGeometry(0.019, 0.048, 8), matSpot, 0, 0.038, 0.072, -Math.PI / 2, 0, 0)
  const eyeGeo = trackGeo(new SphereGeometry(0.0055, 6, 6))
  for (const side of [-1, 1]) {
    const wing = addMesh(birdGroup, unitSphereLow, matCreamBack, side * 0.036, 0.004, -0.002, 0, 0, -side * 0.22)
    wing.scale.set(0.01, 0.018, 0.025)
    addMesh(birdGroup, eyeGeo, matEye, side * 0.013, 0.052, 0.04)
  }

  // 頸部右側捲曲翠綠藤蔓與 2 朵小粉花
  const vinePts: Vector3[] = []
  for (let i = 0; i <= 7; i++) {
    const u = i / 7
    const vy = 1.24 + u * 0.28
    const phi = (50 + u * 58 + Math.sin(u * Math.PI * 2.5) * 7) * (Math.PI / 180)
    const vr = neckRadiusAt(vy) + 0.013
    vinePts.push(new Vector3(Math.sin(phi) * vr, vy, Math.cos(phi) * vr))
  }
  const vineCurve = new CatmullRomCurve3(vinePts)
  addMesh(root, new TubeGeometry(vineCurve, 18, 0.012, 6, false), matMossDark)

  const vineLeafInst = addInstanced(root, unitSphereLow, matMossLight, 6)
  for (let i = 0; i < 6; i++) {
    const u = (i + 0.6) / 6.4
    vineCurve.getPoint(u, vA)
    const side = i % 2 === 0 ? 1 : -1
    vDir.set(vA.x, 0, vA.z).normalize()
    dummy.position.copy(vA).addScaledVector(vDir, 0.014)
    dummy.position.y += side * 0.012
    dummy.quaternion.setFromUnitVectors(UP_Y, vDir.clone().add(new Vector3(0, side * 0.55, 0)).normalize())
    dummy.scale.set(0.018, 0.032, 0.009)
    dummy.updateMatrix()
    vineLeafInst.setMatrixAt(i, dummy.matrix)
  }
  vineLeafInst.instanceMatrix.needsUpdate = true
  vineLeafInst.computeBoundingSphere()

  const vineFlowerUs = [0.28, 0.72]
  const vineCrownInst = addInstanced(root, unitSphereLow, matTintable, vineFlowerUs.length)
  const vineCoreInst = addInstanced(root, unitSphereLow, matTintable, vineFlowerUs.length)
  vineFlowerUs.forEach((u, i) => {
    vineCurve.getPoint(u, vA)
    vDir.set(vA.x, 0.25, vA.z).normalize()
    dummy.position.copy(vA).addScaledVector(vDir, 0.018)
    dummy.quaternion.setFromUnitVectors(UP_Z, vDir)
    dummy.scale.set(0.025, 0.025, 0.011)
    dummy.updateMatrix()
    vineCrownInst.setMatrixAt(i, dummy.matrix)
    vineCrownInst.setColorAt(i, cTmp.setHex(0xffa8bf))

    dummy.position.copy(vA).addScaledVector(vDir, 0.026)
    dummy.scale.set(0.011, 0.011, 0.008)
    dummy.updateMatrix()
    vineCoreInst.setMatrixAt(i, dummy.matrix)
    vineCoreInst.setColorAt(i, cTmp.setHex(0xffe27a))
  })
  vineCrownInst.instanceMatrix.needsUpdate = true
  if (vineCrownInst.instanceColor) vineCrownInst.instanceColor.needsUpdate = true
  vineCrownInst.computeBoundingSphere()
  vineCoreInst.instanceMatrix.needsUpdate = true
  if (vineCoreInst.instanceColor) vineCoreInst.instanceColor.needsUpdate = true
  vineCoreInst.computeBoundingSphere()

  // =========================================================================
  // 4. 左右兩顆大圓潤金黃鬧鐘鈴鐺＋支架桿＋敲錘
  // =========================================================================
  const bellDomeGeo = trackGeo(new SphereGeometry(0.2, 16, 12, 0, TAU, 0, 0.54 * Math.PI))
  const bellKnobGeo = trackGeo(new SphereGeometry(0.032, 10, 8))
  const bellStemGeo = trackGeo(new CylinderGeometry(0.022, 0.026, 0.24, 8))
  const strikerGeo = trackGeo(new SphereGeometry(0.028, 8, 6))
  const strikerStemGeo = trackGeo(new CylinderGeometry(0.009, 0.011, 0.14, 6))

  for (const side of [-1, 1]) {
    const bellPivot = new Group()
    bellPivot.position.set(side * 0.5, 1.16, 0.04)
    bellPivot.rotation.z = -side * 0.72
    root.add(bellPivot)

    addMesh(bellPivot, bellDomeGeo, matBell, 0, 0, 0)
    addMesh(bellPivot, bellKnobGeo, matBrass, 0, 0.21, 0)
    addMesh(bellPivot, bellStemGeo, matSilver, 0, -0.06, 0)

    // 內側敲錘（以細銀柄連回鐘身上緣，避免懸空）
    const strikerPivot = new Group()
    strikerPivot.position.set(side * 0.25, 1.16, 0.08)
    strikerPivot.rotation.set(0.22, 0, -side * 0.42)
    root.add(strikerPivot)
    addMesh(strikerPivot, strikerStemGeo, matSilver, 0, 0.06, 0)
    addMesh(strikerPivot, strikerGeo, matBrass, 0, 0.132, 0)
  }

  // =========================================================================
  // 5. 奶油米白大圓盤主鐘身、鮮紅粗漆圓框、原木錶盤與鮮藍粗箭頭指針
  // =========================================================================
  addMesh(root, new CylinderGeometry(0.58, 0.58, 0.44, 32), matCream, 0, 0.72, 0, Math.PI / 2)
  addMesh(
    root,
    new SphereGeometry(0.56, 20, 10, 0, TAU, 0, 0.42 * Math.PI),
    matCreamBack,
    0,
    0.72,
    -0.08,
    -Math.PI / 2,
  )
  addMesh(root, new TorusGeometry(0.525, 0.058, 14, 36), matRed, 0, 0.72, 0.225)

  // 12 / 3 / 6 / 9 點亮金圓鉚釘
  const rivetInst = addInstanced(root, new SphereGeometry(0.03, 10, 8), matRivet, 4)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU
    dummy.position.set(Math.sin(a) * 0.525, 0.72 + Math.cos(a) * 0.525, 0.282)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    rivetInst.setMatrixAt(i, dummy.matrix)
  }
  rivetInst.instanceMatrix.needsUpdate = true
  rivetInst.computeBoundingSphere()

  addMesh(root, new CircleGeometry(0.475, 36), matDial, 0, 0.72, 0.228)

  // 時針（樞紐位於錶盤前方 z = 0.246）
  const hourPivot = new Group()
  dynamicGroups.add(hourPivot)
  hourPivot.position.set(0, 0.72, 0.246)
  root.add(hourPivot)
  addMesh(hourPivot, new BoxGeometry(0.044, 0.23, 0.016), matBlue, 0, 0.095, 0)
  const hourTip = addMesh(hourPivot, new ConeGeometry(0.048, 0.08, 4), matBlue, 0, 0.25, 0, 0, Math.PI / 4, 0)
  hourTip.scale.z = 0.3

  // 分針（樞紐位於 z = 0.264，與時針清晰分層）
  const minutePivot = new Group()
  dynamicGroups.add(minutePivot)
  minutePivot.position.set(0, 0.72, 0.264)
  root.add(minutePivot)
  addMesh(minutePivot, new BoxGeometry(0.034, 0.34, 0.014), matBlue, 0, 0.14, 0)
  const minuteTip = addMesh(minutePivot, new ConeGeometry(0.038, 0.08, 4), matBlue, 0, 0.35, 0, 0, Math.PI / 4, 0)
  minuteTip.scale.z = 0.3

  // 中央白圓藍心軸蓋
  addMesh(root, new CylinderGeometry(0.052, 0.056, 0.024, 16), matWhite, 0, 0.72, 0.284, Math.PI / 2)
  addMesh(root, new SphereGeometry(0.028, 10, 8), matBlue, 0, 0.72, 0.294)

  // =========================================================================
  // 6. 左右下方灰鐵色機械齒輪底座＋中央金色梯形飾塊
  // =========================================================================
  const gearGeo = trackGeo(createGearGeometry())
  const hubGeo = trackGeo(new CylinderGeometry(0.085, 0.085, 0.085, 14))
  const screwGeo = trackGeo(new SphereGeometry(0.015, 6, 6))

  const buildGear = (gx: number): Group => {
    const gear = new Group()
    dynamicGroups.add(gear)
    gear.position.set(gx, 0.22, 0.04)
    root.add(gear)
    addMesh(gear, gearGeo, matIron)
    addMesh(gear, hubGeo, matIronHub, 0, 0, 0, Math.PI / 2)
    const screws = addInstanced(gear, screwGeo, matSilver, 4)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4
      dummy.position.set(Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.043)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(1, 1, 0.55)
      dummy.updateMatrix()
      screws.setMatrixAt(i, dummy.matrix)
    }
    screws.instanceMatrix.needsUpdate = true
    screws.computeBoundingSphere()
    return gear
  }
  const leftGear = buildGear(-0.45)
  const rightGear = buildGear(0.45)
  rightGear.rotation.z = Math.PI / 10

  // 底部正中金色梯形飾塊＋暗鐵底托
  addMesh(root, new CylinderGeometry(0.15, 0.23, 0.14, 4), matBrass, 0, 0.07, 0.14, 0, Math.PI / 4, 0)
  addMesh(root, new BoxGeometry(0.46, 0.16, 0.34), matIronDark, 0, 0.08, 0)

  // =========================================================================
  // 7. 青苔草地木台底座、托樑、深插至 y = -18 的支柱與交叉斜撐
  // =========================================================================
  addMesh(root, new CylinderGeometry(0.79, 0.81, 0.07, 24), matMossLight, 0, -0.035, 0)
  addMesh(root, new CylinderGeometry(0.82, 0.8, 0.14, 24), matDarkWood, 0, -0.135, 0)
  addMesh(root, new CylinderGeometry(0.74, 0.72, 0.04, 20), matBark, 0, -0.215, 0)

  // 底座 24 塊倒角小石磚鑲邊（cottage-brick，沿圓周切線對齊、交錯高低進出防共面，maxR ≤ 0.85 m）
  const brickCount = 24
  const brickGeo = new RoundedBoxGeometry(0.185, 0.095, 0.056, 1, 0.012)
  const brickInst = addInstanced(root, brickGeo, matStoneRim, brickCount)
  for (let i = 0; i < brickCount; i++) {
    const a = (i / brickCount) * TAU
    const r = 0.808 + (i % 2) * 0.01
    const py = -0.155 + (i % 2) * 0.008
    dummy.position.set(Math.sin(a) * r, py, Math.cos(a) * r)
    dummy.rotation.set(0, a, 0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    brickInst.setMatrixAt(i, dummy.matrix)
  }
  brickInst.instanceMatrix.needsUpdate = true
  brickInst.computeBoundingSphere()

  // 外緣苔叢 ×8（避開前緣小旗幟與正前小花，最大半徑 ≤ 0.84 m）
  const mossAnglesDeg = [18, 48, 86, 126, 166, -152, -110, -82]
  const mossInst = addInstanced(root, new DodecahedronGeometry(0.1, 0), matTintable, mossAnglesDeg.length)
  mossAnglesDeg.forEach((deg, i) => {
    const a = (deg * Math.PI) / 180
    const r = 0.735
    dummy.position.set(Math.sin(a) * r, i % 2 === 0 ? 0.005 : -0.01, Math.cos(a) * r)
    dummy.rotation.set(i * 0.7, a, i * 0.4)
    dummy.scale.set(0.96, 0.62 + (i % 3) * 0.08, 0.92)
    dummy.updateMatrix()
    mossInst.setMatrixAt(i, dummy.matrix)
    mossInst.setColorAt(i, cTmp.setHex(i % 2 === 0 ? 0x3b7444 : 0x5b9b4e))
  })
  mossInst.instanceMatrix.needsUpdate = true
  if (mossInst.instanceColor) mossInst.instanceColor.needsUpdate = true
  mossInst.computeBoundingSphere()

  // 雙層十字托樑 ×4
  const beamGeo = trackGeo(new CylinderGeometry(0.08, 0.08, 1.36, 10))
  addMesh(root, beamGeo, matBark, 0, -0.29, 0, 0, 0, Math.PI / 2)
  addMesh(root, beamGeo, matBark, 0, -0.29, 0, Math.PI / 2, 0, 0)
  addMesh(root, beamGeo, matDarkWood, 0, -0.44, 0, 0, Math.PI / 4, Math.PI / 2)
  addMesh(root, beamGeo, matDarkWood, 0, -0.445, 0, 0, -Math.PI / 4, Math.PI / 2)

  // 4 根粗木支柱（自 y = -0.22 深插至局部 y = -18.0）
  const pillarTop = -0.22
  const pillarBottom = -18
  const pillarHeight = pillarTop - pillarBottom
  const pillarCenterY = (pillarTop + pillarBottom) / 2
  const pillarGeo = trackGeo(new CylinderGeometry(0.115, 0.128, pillarHeight, 10))
  const pillarCorners: readonly (readonly [number, number])[] = [
    [-0.354, -0.354],
    [0.354, -0.354],
    [0.354, 0.354],
    [-0.354, 0.354],
  ]
  for (const [px, pz] of pillarCorners) {
    addMesh(root, pillarGeo, matBark, px, pillarCenterY, pz)
  }

  // 4 側面 X 形交叉斜撐 ×8（y = -0.42 ↔ -2.10）
  const braceInst = addInstanced(root, unitCyl, matDarkWood, 8)
  let braceIdx = 0
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = pillarCorners[i]
    const [x1, z1] = pillarCorners[(i + 1) % 4]
    const pairs: readonly [readonly [number, number, number], readonly [number, number, number]][] = [
      [[x0, -0.42, z0], [x1, -2.1, z1]],
      [[x1, -0.42, z1], [x0, -2.1, z0]],
    ]
    for (const [a, b] of pairs) {
      vA.set(a[0], a[1], a[2])
      vB.set(b[0], b[1], b[2])
      vDir.subVectors(vB, vA)
      const len = vDir.length()
      vDir.divideScalar(len)
      dummy.position.addVectors(vA, vB).multiplyScalar(0.5)
      dummy.quaternion.setFromUnitVectors(UP_Y, vDir)
      dummy.scale.set(0.05, len, 0.05)
      dummy.updateMatrix()
      braceInst.setMatrixAt(braceIdx++, dummy.matrix)
    }
  }
  braceInst.instanceMatrix.needsUpdate = true
  braceInst.computeBoundingSphere()

  // 橫拉樑 ×4（圍繞支柱於 y = -2.12）
  const tieGeo = trackGeo(new CylinderGeometry(0.06, 0.06, 0.88, 8))
  addMesh(root, tieGeo, matBark, 0, -2.12, 0.354, 0, 0, Math.PI / 2)
  addMesh(root, tieGeo, matBark, 0, -2.12, -0.354, 0, 0, Math.PI / 2)
  addMesh(root, tieGeo, matBark, 0.354, -2.12, 0, Math.PI / 2, 0, 0)
  addMesh(root, tieGeo, matBark, -0.354, -2.12, 0, Math.PI / 2, 0, 0)

  // 台面彩蛋：迷你橘菇擺飾（左前，錯開左旗幟與向日葵）
  const miniShroom = new Group()
  miniShroom.position.set(-0.46, 0, 0.5)
  miniShroom.rotation.y = 0.4
  root.add(miniShroom)
  addMesh(miniShroom, new CylinderGeometry(0.036, 0.044, 0.075, 10), matCream, 0, 0.0375, 0)
  addMesh(miniShroom, new SphereGeometry(0.082, 12, 8, 0, TAU, 0, 0.56 * Math.PI), matOrange, 0, 0.064, 0)
  const miniSpotInst = addInstanced(miniShroom, unitSphereLow, matSpot, 3)
  const miniSpotSpecs: readonly (readonly [number, number, number])[] = [
    [-0.038, 0.122, 0.04],
    [0.042, 0.118, 0.034],
    [0, 0.132, -0.042],
  ]
  miniSpotSpecs.forEach(([sx, sy, sz], i) => {
    vDir.set(sx, sy - 0.064, sz).normalize()
    dummy.position.set(sx, sy, sz)
    dummy.quaternion.setFromUnitVectors(UP_Z, vDir)
    dummy.scale.set(0.02, 0.02, 0.008)
    dummy.updateMatrix()
    miniSpotInst.setMatrixAt(i, dummy.matrix)
  })
  miniSpotInst.instanceMatrix.needsUpdate = true
  miniSpotInst.computeBoundingSphere()

  // 台面彩蛋：小木箱（右前，錯開右旗幟）
  const crate = new Group()
  crate.position.set(0.48, 0.08, 0.46)
  crate.rotation.y = -0.35
  root.add(crate)
  addMesh(crate, new BoxGeometry(0.18, 0.16, 0.18), matCedar)
  const strapGeo = trackGeo(new BoxGeometry(0.194, 0.024, 0.194))
  addMesh(crate, strapGeo, matDarkWood, 0, 0.048, 0)
  addMesh(crate, strapGeo, matDarkWood, 0, -0.048, 0)

  // 台面彩蛋：點綴小花 ×4
  const smallFlowers: readonly { x: number; z: number; h: number; color: number }[] = [
    { x: 0.04, z: 0.69, h: 0.075, color: 0xffa8bf },
    { x: -0.62, z: -0.32, h: 0.09, color: 0xffe27a },
    { x: 0.62, z: -0.34, h: 0.085, color: 0x8ad4ff },
    { x: -0.08, z: -0.66, h: 0.08, color: 0xffa8bf },
  ]
  const sfStemInst = addInstanced(root, unitCyl, matMossDark, smallFlowers.length)
  const sfCrownInst = addInstanced(root, unitSphereLow, matTintable, smallFlowers.length)
  const sfCoreInst = addInstanced(root, unitSphereLow, matSpot, smallFlowers.length)
  smallFlowers.forEach((f, i) => {
    dummy.position.set(f.x, f.h / 2, f.z)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(0.006, f.h, 0.006)
    dummy.updateMatrix()
    sfStemInst.setMatrixAt(i, dummy.matrix)

    dummy.position.set(f.x, f.h + 0.012, f.z)
    dummy.scale.set(0.032, 0.016, 0.032)
    dummy.updateMatrix()
    sfCrownInst.setMatrixAt(i, dummy.matrix)
    sfCrownInst.setColorAt(i, cTmp.setHex(f.color))

    dummy.position.set(f.x, f.h + 0.022, f.z)
    dummy.scale.set(0.014, 0.01, 0.014)
    dummy.updateMatrix()
    sfCoreInst.setMatrixAt(i, dummy.matrix)
  })
  sfStemInst.instanceMatrix.needsUpdate = true
  sfStemInst.computeBoundingSphere()
  sfCrownInst.instanceMatrix.needsUpdate = true
  if (sfCrownInst.instanceColor) sfCrownInst.instanceColor.needsUpdate = true
  sfCrownInst.computeBoundingSphere()
  sfCoreInst.instanceMatrix.needsUpdate = true
  sfCoreInst.computeBoundingSphere()

  // =========================================================================
  // 8. 追加：一對紅底金邊橘菇直立小旗幟（x = ±0.70, z = +0.28，最大半徑 ≈ 0.872 m ≤ 0.90 m）
  // =========================================================================
  const poleBaseGeo = trackGeo(new CylinderGeometry(0.03, 0.04, 0.024, 8))
  const poleGeo = trackGeo(new CylinderGeometry(0.013, 0.016, 0.54, 8))
  const crossBarGeo = trackGeo(new CylinderGeometry(0.009, 0.009, 0.216, 8))
  const finialBallGeo = trackGeo(new SphereGeometry(0.014, 8, 6))
  const topperStemGeo = trackGeo(new CylinderGeometry(0.012, 0.015, 0.024, 8))
  const topperCapGeo = trackGeo(new SphereGeometry(0.031, 10, 6, 0, TAU, 0, 0.56 * Math.PI))
  // 依 createCrestBannerCanvas('mushroom') 256×352 比例建立 0.19 × 0.261 燕尾旗片
  const flagW = 0.19
  const flagH = flagW * (352 / 256)
  const flagGeo = trackGeo(new PlaneGeometry(flagW, flagH).translate(0, -flagH / 2, 0))
  const flagPivots: Group[] = []

  for (const side of [-1, 1]) {
    const flagGroup = new Group()
    flagGroup.position.set(side * 0.7, 0, 0.28)
    root.add(flagGroup)

    addMesh(flagGroup, poleBaseGeo, matBark, 0, 0.012, 0)
    addMesh(flagGroup, poleGeo, matDarkWood, 0, 0.27, 0)
    // 短橫桿與兩端金球（略前置於立桿，讓旗片自然垂掛不穿桿）
    addMesh(flagGroup, crossBarGeo, matDarkWood, 0, 0.5, 0.012, 0, 0, Math.PI / 2)
    addMesh(flagGroup, finialBallGeo, matBrass, -0.108, 0.5, 0.012)
    addMesh(flagGroup, finialBallGeo, matBrass, 0.108, 0.5, 0.012)
    // 小橘菇頂飾（總高約 0.59 m）
    addMesh(flagGroup, topperStemGeo, matCream, 0, 0.55, 0)
    addMesh(flagGroup, topperCapGeo, matOrange, 0, 0.558, 0)
    const topperDot = addMesh(flagGroup, unitSphereLow, matSpot, 0, 0.587, 0.008)
    topperDot.scale.set(0.009, 0.005, 0.009)

    const clothPivot = new Group()
    dynamicGroups.add(clothPivot)
    clothPivot.position.set(0, 0.5, 0.014)
    flagGroup.add(clothPivot)
    addMesh(clothPivot, flagGeo, matBanner)
    flagPivots.push(clothPivot)
  }

  // =========================================================================
  // 9. 追加：圓台前緣 3 朵可愛迷你向日葵（高 0.22–0.29 m，不遮錶盤與中央梯塊）
  // =========================================================================
  const sunflowers: readonly { x: number; z: number; h: number; yaw: number }[] = [
    { x: -0.28, z: 0.63, h: 0.26, yaw: -0.22 },
    { x: -0.17, z: 0.69, h: 0.22, yaw: -0.06 },
    { x: 0.26, z: 0.64, h: 0.29, yaw: 0.2 },
  ]
  const petalsPerFlower = 10
  const sfBigStemGeo = trackGeo(new CylinderGeometry(0.01, 0.013, 1, 6))
  const sfCoreGeo = trackGeo(new CylinderGeometry(0.036, 0.033, 0.018, 12))
  const petalInst = addInstanced(root, unitSphereLow, matPetal, sunflowers.length * petalsPerFlower)
  const leafInst = addInstanced(root, unitSphereLow, matMossLight, sunflowers.length * 2)
  const headMatrix = new Group()
  let petalIdx = 0
  let leafIdx = 0

  sunflowers.forEach((sf, fi) => {
    const flower = new Group()
    flower.position.set(sf.x, 0, sf.z)
    flower.rotation.y = sf.yaw
    root.add(flower)

    const stem = addMesh(flower, sfBigStemGeo, matMossDark, 0, sf.h / 2, 0)
    stem.scale.y = sf.h

    // 莖幹左右兩片小綠葉（轉至 root 座標寫入 InstancedMesh）
    flower.updateMatrix()
    for (const side of [-1, 1]) {
      const ly = sf.h * (side < 0 ? 0.42 : 0.6)
      dummy.position.set(side * 0.024, ly, 0.004)
      dummy.rotation.set(0.15, 0, -side * 0.85)
      dummy.scale.set(0.015, 0.028, 0.006)
      dummy.updateMatrix()
      dummy.matrix.premultiply(flower.matrix)
      leafInst.setMatrixAt(leafIdx++, dummy.matrix)
    }

    // 花盤朝 +Z 微微抬頭（rx = 1.15 rad ≈ 仰角 24°）
    headMatrix.position.set(0, sf.h + 0.004, 0.006)
    headMatrix.rotation.set(1.15, 0, 0)
    headMatrix.scale.setScalar(1)
    headMatrix.updateMatrix()
    headMatrix.matrix.premultiply(flower.matrix)

    const core = addMesh(root, sfCoreGeo, matSunflowerCore)
    core.applyMatrix4(headMatrix.matrix)

    for (let p = 0; p < petalsPerFlower; p++) {
      const a = (p / petalsPerFlower) * TAU + fi * 0.25
      dummy.position.set(Math.cos(a) * 0.044, 0.002, Math.sin(a) * 0.044)
      dummy.rotation.set(0, -a, 0)
      dummy.scale.set(0.022, 0.0055, 0.011)
      dummy.updateMatrix()
      dummy.matrix.premultiply(headMatrix.matrix)
      petalInst.setMatrixAt(petalIdx++, dummy.matrix)
    }
  })
  petalInst.instanceMatrix.needsUpdate = true
  petalInst.computeBoundingSphere()
  leafInst.instanceMatrix.needsUpdate = true
  leafInst.computeBoundingSphere()

  // =========================================================================
  // 時間同步與動畫迴圈
  // =========================================================================
  const syncHands = (): number => {
    const now = new Date()
    const sec = now.getSeconds() + now.getMilliseconds() / 1000
    const min = now.getMinutes() + sec / 60
    const hr = (now.getHours() % 12) + min / 60
    // 面向局部 +Z 時，順時針為 -Z 旋轉
    hourPivot.rotation.z = -(hr / 12) * TAU
    minutePivot.rotation.z = -(min / 60) * TAU
    return sec
  }

  // 建構結尾立即對時，避免 paused 進場時停在 12:00
  syncHands()

  const env = (u: number): number =>
    u >= 2.8 ? 0 : smoothstep(0, 0.45, u) * (1 - smoothstep(2.15, 2.8, u))

  return {
    update(t: number, paused: boolean): void {
      if (paused) return
      const sec = syncHands()

      // 1. 頂部 ∞ 發條緩轉
      keyGroup.rotation.y = t * 0.55

      // 2. 左右灰鐵齒輪反向緩慢對轉
      leftGear.rotation.z = t * 0.48
      rightGear.rotation.z = -t * 0.48 + Math.PI / 10

      // 3. 咕咕鳥探頭：每 20 秒與每分鐘整點 0..2.8 s
      const c20 = ((t % 20) + 20) % 20
      const pop = Math.max(env(c20), env(sec))
      const doorOpen = 0.38 + pop * 1.17
      leftDoorPivot.rotation.y = -doorOpen
      rightDoorPivot.rotation.y = doorOpen
      birdGroup.position.z = birdBaseZ + pop * 0.095
      birdGroup.position.y = birdBaseY + pop * 0.014 * Math.abs(Math.sin(t * Math.PI * 2.4))
      birdGroup.rotation.x = -pop * 0.18 * Math.abs(Math.sin(t * Math.PI * 2.4))
      birdGroup.rotation.y = pop * 0.14 * Math.sin(t * Math.PI * 4.8)

      // 4. 前緣一對小旗幟微風輕擺
      flagPivots[0].rotation.x = 0.05 * Math.sin(t * 1.85)
      flagPivots[1].rotation.x = 0.05 * Math.sin(t * 1.85 + 1.25)
    },
    dispose(): void {
      parent.remove(root)
      for (const inst of instancedMeshes) inst.dispose()
      for (const geo of geometries) geo.dispose()
      for (const mat of materials) mat.dispose()
      for (const tex of textures) tex.dispose()
      instancedMeshes.clear()
      geometries.clear()
      materials.clear()
      textures.clear()
    },
  }
}
