import weaponSignUrl from '../assets/pbr/weapon-sign-atlas.webp?url'
import weaponSignNormalUrl from '../assets/pbr/weapon-sign-atlas-n.webp?url'
import cottageWindowArchUrl from '../assets/cottage-window-arch.webp?url'
import lanternWarmGlassUrl from '../assets/lantern-warm-glass.webp?url'
import cabinFireplaceFlameUrl from '../assets/cabin-fireplace-flame.webp?url'
import atlas3GillUrl from '../assets/atlas3-gill.webp?url'
import atlas3BarrelUrl from '../assets/atlas3-barrel.webp?url'
import atlas3CrateUrl from '../assets/atlas3-crate.webp?url'
import atlas3ShieldUrl from '../assets/atlas3-shield.webp?url'
import flowerTuftUrl from '../assets/pbr/flower-tuft.webp?url'
import grassTuftUrl from '../assets/pbr/grass-tuft.webp?url'
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry,
  ClampToEdgeWrapping, Color, CylinderGeometry, DataTexture, DodecahedronGeometry, DoubleSide,
  Euler, ExtrudeGeometry, Float32BufferAttribute, Group, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix3, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, NoColorSpace, PlaneGeometry, Quaternion, RepeatWrapping,
  RGBAFormat, Shape, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, UnsignedByteType,
  Vector2, Vector3,
  type Material, type Object3D, type Side, type Texture
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/** 直線移動穿過圓牆時，內外兩個交點都必須在正門內。 */
export function shopPassageClear(
  x0: number, z0: number, x: number, z: number, inner: number, outer: number, half: number,
): boolean {
  const dx = x - x0
  const dz = z - z0
  const len2 = dx * dx + dz * dz
  if (len2 < 1e-12) return true
  const mid = -(x0 * dx + z0 * dz) / len2
  const closest2 = (x0 + mid * dx) ** 2 + (z0 + mid * dz) ** 2
  const inMouth = (t: number) => t < -1e-7 || t > 1 + 1e-7 ||
    (z0 + t * dz > 0 && Math.abs(x0 + t * dx) <= half + 1e-7)
  const clears = (r: number) => {
    if (closest2 >= r * r) return true
    const dt = Math.sqrt((r * r - closest2) / len2)
    return inMouth(mid - dt) && inMouth(mid + dt)
  }
  return clears(inner) && clears(outer)
}

/** 檢查單步跨越旋轉門板，以及擦過門板兩端的情形。 */
export function crossesShopLeaf(
  x0: number, z0: number, x: number, z: number,
  ax: number, az: number, bx: number, bz: number, radius: number,
): boolean {
  const dx = x - x0
  const dz = z - z0
  const len2 = dx * dx + dz * dz
  if (len2 < 1e-12) return false
  const sideA = (ax - x0) * dz - (az - z0) * dx
  const sideB = (bx - x0) * dz - (bz - z0) * dx
  const side0 = (x0 - ax) * (bz - az) - (z0 - az) * (bx - ax)
  const side1 = (x - ax) * (bz - az) - (z - az) * (bx - ax)
  if (sideA * sideB <= 0 && side0 * side1 < 0) return true
  const clipsEnd = (ex: number, ez: number) => {
    const t = ((ex - x0) * dx + (ez - z0) * dz) / len2
    return t > 0 && t < 1 && Math.hypot(x0 + t * dx - ex, z0 + t * dz - ez) < radius - 1e-7
  }
  return clipsEnd(ax, az) || clipsEnd(bx, bz)
}

export interface WeaponShopPlace {
  x: number
  y: number
  z: number
  yaw: number
  scale?: number
}

export interface WeaponShopDoorAnchor {
  doorX: number
  doorY: number
  doorZ: number
  yaw: number
  outsideX: number
  outsideZ: number
  insideX: number
  insideZ: number
}

export interface WeaponShopCollisionResult {
  x: number
  z: number
  hitWall: boolean
  inside: boolean
  nearDoor: boolean
  floorY: number
  doorPassFactor: number
}

export interface WeaponShopCameraPosLike {
  x: number
  y?: number
  z: number
}

export interface ShopCrateInfo {
  hp: number
  maxHp: number
  dist: number
  x: number
  y: number
  z: number
}

export interface ShopCrateHitResult {
  hit: boolean
  broken: boolean
  hp: number
  maxHp: number
}

export interface WeaponShopHandle {
  nearbyShopCrate(px: number, py: number, pz: number, radius?: number): ShopCrateInfo | null
  hitShopCrate(px: number, py: number, pz: number, radius?: number): ShopCrateHitResult
  confiscateShopCrate(): void
  group: Object3D
  doorHinge: Object3D
  interiorGroup: Object3D
  getDoorAnchor: () => WeaponShopDoorAnchor
  getDoorOpen: () => number
  setDoorTarget: (open01: number) => void
  setDoorImmediate: (open01: number) => void
  toggleDoor: (immediate?: boolean) => boolean
  isInside: (wx: number, wz: number) => boolean
  isNearDoor: (wx: number, wz: number, maxDist?: number) => boolean
  resolveCollision: (
    prevWx: number,
    prevWz: number,
    nextWx: number,
    nextWz: number,
    playerRadius?: number
  ) => WeaponShopCollisionResult
  update: (
    t: number,
    paused: boolean,
    night?: boolean,
    bloom?: boolean,
    dusk?: number,
    cameraPos?: WeaponShopCameraPosLike | null
  ) => void
  dispose: () => void
}

type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }
type PbrKind =
  | 'stone-carved' | 'cottage-brick' | 'stone-crazy-wall' | 'timber-carved'
  | 'wood-plank' | 'wood-bark' | 'plaster-cream' | 'mushroom-cap' | 'meadow-grass' | 'ancient-moss' | 'roof-shingle' | 'forged-iron' | null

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

function makeSolidColorTexture(r: number, g: number, b: number, srgb: boolean, a = 255): DataTexture {
  const data = new Uint8Array([r, g, b, a])
  const tex = new DataTexture(data, 1, 1, RGBAFormat, UnsignedByteType)
  tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

/** 柔和徑向暗影遮罩貼圖（給接地羽化接觸暗影環使用，與全村語彙統一）。 */
function makeContactShadowAlphaTexture(size = 64): DataTexture {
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

/** 60° 三翼星形去背草花卡幾何（底緣 -0.032m 防浮空，頂端微外張，柔化向上法線確保雙面受光自然）。 */
function createTuftCardGeometry(): BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let k = 0; k < 3; k++) {
    const a = (k * PI) / 3
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    const base = k * 4
    const corners: readonly (readonly [number, number, number, number])[] = [
      [-0.5, -0.032, 0.015, 0.01],
      [0.5, -0.032, 0.985, 0.01],
      [0.58, 1.0, 0.985, 0.99],
      [-0.58, 1.0, 0.015, 0.99]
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

/** 建立草花雙圖合一去背貼圖（左半 u∈[0,0.5] 為 grass-tuft、右半 u∈[0.5,1] 為 flower-tuft，SSR 安全）。 */
function createTuftAtlasTexture(
  isDisposed: () => boolean,
  registerCleanup: (fn: () => void) => void,
  onLoad?: () => void
): Texture {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return makeSolidColorTexture(0, 0, 0, true, 0)
  }
  const w = 1024
  const h = 512
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return makeSolidColorTexture(0, 0, 0, true, 0)
  ctx.clearRect(0, 0, w, h)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.anisotropy = 4

  if (typeof Image !== 'undefined') {
    const loadSlot = (url: string, xOff: number) => {
      const img = new Image()
      img.onload = () => {
        if (isDisposed()) return
        ctx.clearRect(xOff, 0, 512, h)
        ctx.drawImage(img, xOff + 4, 0, 504, h)
        tex.needsUpdate = true
        onLoad?.()
      }
      img.onerror = () => { /* 載入失敗時保持透明 */ }
      registerCleanup(() => {
        img.onload = null
        img.onerror = null
      })
      img.src = url
    }
    loadSlot(grassTuftUrl, 0)
    loadSlot(flowerTuftUrl, 512)
  }
  return tex
}

/** 512×512 主傘底放射狀菌褶貼圖（同步奶油放射基層＋非同步疊入 atlas3-gill.webp 4 象限放射柔乘）。 */
function createShopGillTexture(
  isDisposed: () => boolean,
  registerCleanup: (fn: () => void) => void,
  onLoad?: () => void
): Texture {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return makeSolidColorTexture(236, 214, 176, true)
  }
  const size = 512
  const half = size / 2
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return makeSolidColorTexture(236, 214, 176, true)

  const drawRadialBase = () => {
    ctx.fillStyle = '#edd8b4'
    ctx.fillRect(0, 0, size, size)
    const ridges = 48
    const step = TAU / (ridges * 2)
    for (let i = 0; i < ridges * 2; i++) {
      ctx.beginPath()
      ctx.moveTo(half, half)
      ctx.arc(half, half, half, i * step, (i + 1) * step)
      ctx.closePath()
      ctx.fillStyle = i % 2 === 0 ? '#f6e4c2' : '#9c744c'
      ctx.fill()
    }
    ctx.strokeStyle = 'rgba(72, 42, 22, 0.42)'
    ctx.lineWidth = 1.6
    for (let i = 0; i < ridges; i++) {
      const a = (i * 2 + 1.5) * step
      ctx.beginPath()
      ctx.moveTo(half + Math.cos(a) * half * 0.42, half + Math.sin(a) * half * 0.42)
      ctx.lineTo(half + Math.cos(a) * half, half + Math.sin(a) * half)
      ctx.stroke()
    }
  }

  const drawContactAo = () => {
    const ao = ctx.createRadialGradient(half, half, half * 0.56, half, half, half)
    ao.addColorStop(0, 'rgba(64, 36, 18, 0.64)')
    ao.addColorStop(0.28, 'rgba(64, 36, 18, 0.14)')
    ao.addColorStop(0.84, 'rgba(64, 36, 18, 0.10)')
    ao.addColorStop(1, 'rgba(72, 34, 16, 0.58)')
    ctx.fillStyle = ao
    ctx.fillRect(0, 0, size, size)
  }

  drawRadialBase()
  drawContactAo()

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.anisotropy = 4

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
        ctx.arc(0, 0, half, -PI / 2 - sectorSpan / 2, -PI / 2 + sectorSpan / 2)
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
    img.onerror = () => { /* 載入失敗時保留同步繪製放射菌褶 */ }
    registerCleanup(() => {
      img.onload = null
      img.onerror = null
    })
    img.src = atlas3GillUrl
  }
  return tex
}

/** 單刃微彎戰刀刀刃幾何（刀背厚實微弧、刀尖前掠、刀刃高光斜面頂點色）。 */
function createCurvedBladeGeometry(
  length: number,
  baseWidth: number,
  curveAmount: number,
  ridgeThickness: number
): BufferGeometry {
  const segs = 12
  const positions: number[] = []
  const colors: number[] = []
  const spineCol = new Color(0x98acc0)
  const midCol = new Color(0xd6e1ec)
  const edgeCol = new Color(0xfafdff)

  const sampleSection = (t: number): [number, number, number][] => {
    const y = t * length
    const bend = curveAmount * (t * t * 1.15)
    const taper = t < 0.76 ? lerp(1.0, 0.88, t / 0.76) : lerp(0.88, 0.08, (t - 0.76) / 0.24)
    const w = baseWidth * taper
    const th = ridgeThickness * lerp(1.0, 0.42, t)
    const spineX = bend - w * 0.45
    const ridgeX = bend - w * 0.10
    const edgeX = bend + w * 0.55
    return [
      [spineX, y, th * 0.55],
      [ridgeX, y, th],
      [edgeX, y, 0],
      [ridgeX, y, -th],
      [spineX, y, -th * 0.55]
    ]
  }

  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number], col: Color) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
    colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b)
  }

  const rings = Array.from({ length: segs + 1 }, (_, i) => sampleSection(i / segs))
  const facetColors = [spineCol, edgeCol, edgeCol, midCol, spineCol]
  for (let r = 0; r < segs; r++) {
    const r0 = rings[r]
    const r1 = rings[r + 1]
    const n = r0.length
    for (let i = 0; i < n; i++) {
      const ni = (i + 1) % n
      const col = facetColors[i]
      pushTri(r0[i], r0[ni], r1[ni], col)
      pushTri(r0[i], r1[ni], r1[i], col)
    }
  }
  // 刀尖封口
  const top = rings[segs]
  const tip: [number, number, number] = [curveAmount * 1.24 + baseWidth * 0.06, length * 1.045, 0]
  for (let i = 0; i < top.length; i++) {
    const ni = (i + 1) % top.length
    pushTri(top[i], top[ni], tip, i === 1 || i === 2 ? edgeCol : midCol)
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

/** 建立平滑有機微擾苔墊原型（IcosahedronGeometry(1,2) 底平頂圓，取代生硬低模多面體）。 */
function createSoftMossPadGeometry(): BufferGeometry {
  const geo = new IcosahedronGeometry(1, 2)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const ripple = 1 + 0.09 * Math.sin(x * 3.7 + z * 2.9) + 0.06 * Math.cos(y * 4.3 - x * 3.1)
    const flatY = y < 0 ? y * 0.42 : y * 0.92
    pos.setXYZ(i, x * ripple, flatY * ripple, z * ripple)
  }
  geo.computeVertexNormals()
  return geo
}

/** 依局部 XY 包圍盒正規化平面 UV 至 [uMin, uMax] × [vMin, vMax]，讓彩繪窗與提燈玻璃清晰不拉伸。 */
function normalizePlanarXYUv(
  geo: BufferGeometry,
  uMin = 0,
  uMax = 1,
  vMin = 0,
  vMax = 1
): BufferGeometry {
  const pos = geo.attributes.position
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
    uvs[i * 2] = lerp(uMin, uMax, tx)
    uvs[i * 2 + 1] = lerp(vMin, vMax, ty)
  }
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  return geo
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
  centerZ = true,
  steps = 1
): BufferGeometry {
  const shape = new Shape()
  shape.moveTo(-radius, 0)
  shape.lineTo(-radius, spring)
  shape.absarc(0, spring, radius, PI, 0, true)
  shape.lineTo(radius, 0)
  shape.closePath()
  const geo = new ExtrudeGeometry(shape, {
    depth,
    steps,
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
  if (bottomBar <= 0) {
    // 開放式「ㄇ」字圓拱門套：單一無洞輪廓，杜絕 outer/hole 底邊共線重疊、門底橫樑與 Z-fighting
    outer.moveTo(-outerR, 0)
    outer.lineTo(-outerR, outerSpring)
    outer.absarc(0, outerSpring, outerR, PI, 0, true)
    outer.lineTo(outerR, 0)
    outer.lineTo(innerR, 0)
    outer.lineTo(innerR, innerSpring)
    outer.absarc(0, innerSpring, innerR, 0, PI, false)
    outer.lineTo(-innerR, 0)
    outer.closePath()
  } else {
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
  }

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
  const uvs: number[] = []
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
      uvs.push(t, j / radialSegments)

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
      uvs.push(0.5, 0.5)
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
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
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

/** 建構挖開精準圓拱真門洞之旋轉曲面牆（外牆 FrontSide 朝外、內牆 FrontSide 朝內，零 T-junction）。 */
function createArchedCylinderWallGeometry(
  profile: readonly (readonly [r: number, y: number, colorHex: number, ao: number])[],
  doorHalfW: number,
  doorSpringY: number,
  inward: boolean,
  sideSegments = 44,
  spandrelSegments = 20
): BufferGeometry {
  const nRows = profile.length
  const yMin = profile[0][1]
  const yMax = profile[nRows - 1][1]
  const colTmp = new Color()

  const sampleProfile = (y: number): { r: number; drdy: number; cr: number; cg: number; cb: number } => {
    const yc = clamp(y, yMin, yMax)
    let hi = 1
    while (hi < nRows - 1 && profile[hi][1] < yc) hi++
    const lo = hi - 1
    const p0 = profile[lo]
    const p1 = profile[hi]
    const dy = Math.max(1e-6, p1[1] - p0[1])
    const t = clamp((yc - p0[1]) / dy, 0, 1)
    const r = lerp(p0[0], p1[0], t)
    const drdy = (p1[0] - p0[0]) / dy
    const c0 = colTmp.setHex(p0[2])
    const r0 = c0.r * p0[3]
    const g0 = c0.g * p0[3]
    const b0 = c0.b * p0[3]
    const c1 = colTmp.setHex(p1[2])
    const r1 = c1.r * p1[3]
    const g1 = c1.g * p1[3]
    const b1 = c1.b * p1[3]
    return {
      r,
      drdy,
      cr: lerp(r0, r1, t),
      cg: lerp(g0, g1, t),
      cb: lerp(b0, b1, t)
    }
  }

  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const sign = inward ? -1 : 1

  const pushVertex = (
    x: number,
    y: number,
    z: number,
    r: number,
    drdy: number,
    cr: number,
    cg: number,
    cb: number,
    u: number,
    v: number
  ): void => {
    positions.push(x, y, z)
    const invR = 1 / Math.max(1e-6, r)
    let nx = x * invR
    let ny = -drdy
    let nz = z * invR
    const invLen = sign / Math.max(1e-6, Math.hypot(nx, ny, nz))
    nx *= invLen
    ny *= invLen
    nz *= invLen
    normals.push(nx, ny, nz)
    colors.push(cr, cg, cb)
    uvs.push(u, v)
  }

  // 1) 主環壁段：於整個 y ∈ [yMin, yMax] 鎖定門洞左右垂直邊 x = ±doorHalfW，繞行屋身
  const sideCols = sideSegments + 1
  for (let row = 0; row < nRows; row++) {
    const y = profile[row][1]
    const s = sampleProfile(y)
    const phiCut = Math.asin(clamp(doorHalfW / Math.max(1e-6, s.r), 0, 0.999))
    const vCoord = (y - yMin) / Math.max(1e-6, yMax - yMin)
    for (let col = 0; col <= sideSegments; col++) {
      const u = col / sideSegments
      const phi = lerp(phiCut, TAU - phiCut, u)
      const x = col === 0 ? doorHalfW : col === sideSegments ? -doorHalfW : s.r * Math.sin(phi)
      const z = col === 0 || col === sideSegments
        ? Math.sqrt(Math.max(0, s.r * s.r - doorHalfW * doorHalfW))
        : s.r * Math.cos(phi)
      pushVertex(x, y, z, s.r, s.drdy, s.cr, s.cg, s.cb, u, vCoord)
    }
  }
  for (let row = 0; row < nRows - 1; row++) {
    for (let col = 0; col < sideSegments; col++) {
      const a = row * sideCols + col
      const b = a + 1
      const c = (row + 1) * sideCols + col + 1
      const d = (row + 1) * sideCols + col
      if (inward) indices.push(a, c, b, a, d, c)
      else indices.push(a, b, c, a, c, d)
    }
  }

  // 2) 門拱上方弧牆段（Spandrel）：x ∈ [-doorHalfW, +doorHalfW]，下緣精準貼合門拱曲線 y_low(x) = doorSpringY + sqrt(R² - x²)
  const spandrelT: number[] = [0]
  const spanTotal = Math.max(1e-6, yMax - doorSpringY)
  for (let row = 0; row < nRows; row++) {
    const y = profile[row][1]
    if (y > doorSpringY + 1e-4 && y < yMax - 1e-4) {
      spandrelT.push((y - doorSpringY) / spanTotal)
    }
  }
  spandrelT.push(1)

  const spBase = positions.length / 3
  const spRows = spandrelT.length
  const spCols = spandrelSegments + 1
  for (let rIdx = 0; rIdx < spRows; rIdx++) {
    const tv = spandrelT[rIdx]
    for (let cIdx = 0; cIdx <= spandrelSegments; cIdx++) {
      const alpha = (cIdx / spandrelSegments) * PI
      const x = cIdx === 0 ? doorHalfW : cIdx === spandrelSegments ? -doorHalfW : doorHalfW * Math.cos(alpha)
      const x32 = Math.fround(x)
      const yArch = doorSpringY + Math.sqrt(Math.max(0, doorHalfW * doorHalfW - x32 * x32))
      // 防護 Float32 向下捨入導致拱緣頂點微幅低於門洞半圓曲線（僅 1e-6 m 級距，零視覺差異且嚴格 0 侵入）
      const yLow = cIdx === 0 || cIdx === spandrelSegments
        ? doorSpringY
        : (Math.fround(yArch) < yArch ? Math.fround(yArch + 1e-6) : yArch)
      const y = lerp(yLow, yMax, tv)
      const s = sampleProfile(y)
      const z = Math.sqrt(Math.max(0, s.r * s.r - x * x))
      const vCoord = (y - yMin) / Math.max(1e-6, yMax - yMin)
      pushVertex(x, y, z, s.r, s.drdy, s.cr, s.cg, s.cb, cIdx / spandrelSegments, vCoord)
    }
  }
  for (let rIdx = 0; rIdx < spRows - 1; rIdx++) {
    for (let cIdx = 0; cIdx < spandrelSegments; cIdx++) {
      const a = spBase + rIdx * spCols + cIdx
      const b = a + 1
      const c = spBase + (rIdx + 1) * spCols + cIdx + 1
      const d = spBase + (rIdx + 1) * spCols + cIdx
      if (inward) indices.push(a, c, d, a, b, c)
      else indices.push(a, d, c, a, c, b)
    }
  }

  const geo = new BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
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
  const isDisposed = () => disposed
  const asyncCleanups: (() => void)[] = []
  const registerCleanup = (fn: () => void) => {
    asyncCleanups.push(fn)
  }
  const ownedGeometries = new Set<BufferGeometry>()
  const ownedMaterials = new Set<Material>()
  const ownedTextures = new Set<Texture>()
  const instancedMeshes = new Set<InstancedMesh>()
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

  // ===== PBR 材質宣告 =====
  const stoneCrazyMat = makeMat({
    kind: 'stone-crazy-wall', vertexColors: true, roughness: 0.86, metalness: 0.0,
    normalScale: 0.78, tileScale: 0.92, albedoStrength: 0.62, envMapIntensity: 0.64, triplanar: true
  })
  const stoneCarvedMat = makeMat({
    kind: 'stone-carved', vertexColors: true, roughness: 0.82, metalness: 0.0,
    normalScale: 0.68, tileScale: 0.88, albedoStrength: 0.75, envMapIntensity: 0.66, triplanar: true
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
    kind: 'mushroom-cap', vertexColors: true, roughness: 0.66, metalness: 0.0,
    normalScale: 1.05, tileScale: 0.52, albedoStrength: 0.65, envMapIntensity: 0.55,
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
    kind: 'ancient-moss', vertexColors: true, roughness: 0.82, metalness: 0.0,
    normalScale: 0.52, tileScale: 0.85, albedoStrength: 0.58, envMapIntensity: 0.56,
    subsurface: 0.18, triplanar: true
  })

  // 動態懸吊木牌專用材質（嚴禁 triplanar: true！）與 atlas3 手繪道具貼圖材質
  const placeholderAlbedo = makeSolidColorTexture(146, 102, 70, true)
  const placeholderNormal = makeSolidColorTexture(128, 128, 255, false)
  const placeholderWindow = makeSolidColorTexture(255, 228, 158, true)
  const placeholderLantern = makeSolidColorTexture(255, 236, 178, true)
  const placeholderFlame = makeSolidColorTexture(0, 0, 0, true)
  const placeholderBarrel = makeSolidColorTexture(152, 98, 56, true)
  const placeholderCrate = makeSolidColorTexture(182, 126, 74, true)
  const placeholderShield = makeSolidColorTexture(146, 56, 36, true)
  const gillTex = createShopGillTexture(isDisposed, registerCleanup, onTextureLoad)
  const tuftAtlasTex = createTuftAtlasTexture(isDisposed, registerCleanup, onTextureLoad)
  const contactShadowAlphaTex = makeContactShadowAlphaTexture(64)
  ownedTextures.add(placeholderAlbedo)
  ownedTextures.add(placeholderNormal)
  ownedTextures.add(placeholderWindow)
  ownedTextures.add(placeholderLantern)
  ownedTextures.add(placeholderFlame)
  ownedTextures.add(placeholderBarrel)
  ownedTextures.add(placeholderCrate)
  ownedTextures.add(placeholderShield)
  ownedTextures.add(gillTex)
  ownedTextures.add(tuftAtlasTex)
  ownedTextures.add(contactShadowAlphaTex)

  const gillMat = makeMat({
    kind: 'mushroom-cap', map: gillTex, roughness: 0.78, metalness: 0.0,
    normalScale: 0.45, tileScale: 1.1, normalOnly: true, albedoStrength: 0,
    envMapIntensity: 0.50, uvMapped: true, triplanar: false
  })
  gillMat.bumpMap = gillTex
  gillMat.bumpScale = 0.08
  gillMat.userData.triplanar = false

  const barrelMat = makeMat({
    kind: 'timber-carved', map: placeholderBarrel, vertexColors: true,
    roughness: 0.76, metalness: 0.04, normalScale: 0.45, tileScale: 1.0,
    normalOnly: true, albedoStrength: 0, envMapIntensity: 0.58,
    uvMapped: true, triplanar: false
  })
  barrelMat.userData.triplanar = false

  const crateMat = makeMat({
    kind: 'timber-carved', map: placeholderCrate, vertexColors: true,
    roughness: 0.78, metalness: 0.0, normalScale: 0.45, tileScale: 1.0,
    normalOnly: true, albedoStrength: 0, envMapIntensity: 0.54,
    uvMapped: true, triplanar: false
  })
  crateMat.userData.triplanar = false

  const shieldMat = makeMat({
    kind: 'timber-carved', map: placeholderShield, vertexColors: true,
    roughness: 0.62, metalness: 0.08, normalScale: 0.42, tileScale: 1.0,
    normalOnly: true, albedoStrength: 0, envMapIntensity: 0.66,
    uvMapped: true, triplanar: false
  })
  shieldMat.userData.triplanar = false

  // 淬火桶清透微藍水面材質
  const quenchWaterMat = new MeshStandardMaterial({
    color: 0x3b768c,
    roughness: 0.14,
    metalness: 0.16,
    envMapIntensity: 1.12,
    vertexColors: true
  })
  quenchWaterMat.userData.triplanar = false
  ownedMaterials.add(quenchWaterMat)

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
    kind: 'forged-iron', vertexColors: true, roughness: 0.30, metalness: 0.85,
    normalScale: 0.85, tileScale: 2.2, albedoStrength: 0.62,
    envMapIntensity: 1.08, uvMapped: true, triplanar: false
  })
  signMetalMat.userData.triplanar = false

  // 動態門扇專屬木質 PBR（嚴禁 triplanar: true，改用 uvMapped: true 隨門扇旋轉不拉紋）
  const doorTimberMat = makeMat({
    kind: 'timber-carved', vertexColors: true, roughness: 0.72, metalness: 0.0,
    normalScale: 0.68, tileScale: 1.05, albedoStrength: 0.54, envMapIntensity: 0.64,
    uvMapped: true, triplanar: false
  })
  doorTimberMat.userData.triplanar = false

  // 發光窗、提燈玻璃、夜間簷縫與立體鍛爐真火材質（自建並由 dispose 確實釋放）
  const windowGlowMat = new MeshBasicMaterial({
    color: 0xffffff,
    map: placeholderWindow,
    vertexColors: true,
    toneMapped: false
  })
  windowGlowMat.color.setScalar(1.24)
  windowGlowMat.userData.triplanar = false
  const glowMat = new MeshBasicMaterial({
    color: 0xffffff,
    map: placeholderLantern,
    vertexColors: true,
    toneMapped: false
  })
  glowMat.color.setScalar(1.24)
  glowMat.userData.triplanar = false
  // 主帽與門簷底緣發光縫：預設白天完全熄滅，僅於黃昏／夜晚平滑亮起
  const eaveRimGlowMat = new MeshBasicMaterial({
    color: 0xffdfa8,
    vertexColors: true,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false
  })
  const flameMat = new MeshBasicMaterial({
    color: 0xffffff,
    map: placeholderFlame,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false
  })
  flameMat.color.setScalar(1.34)
  const fireHaloMat = new MeshBasicMaterial({
    color: 0xff6226,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false
  })
  // 接地羽化接觸暗影環材質
  const contactShadowMat = new MeshBasicMaterial({
    vertexColors: true,
    alphaMap: contactShadowAlphaTex,
    transparent: true,
    opacity: 0.50,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
  // 去背草花合批 InstancedMesh 材質（grass + flower 雙區 atlas）
  const tuftCardMat = new MeshStandardMaterial({
    map: tuftAtlasTex,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.45,
    alphaTest: 0.42,
    depthWrite: true,
    transparent: false,
    side: DoubleSide
  })
  tuftCardMat.userData.triplanar = false
  tuftCardMat.customProgramCacheKey = () => 'weaponshop_tuft_atlas_v1'
  tuftCardMat.onBeforeCompile = (shader: { vertexShader: string }) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aUvOffset;'
      )
      .replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv.x = vMapUv.x * 0.5 + aUvOffset;\n#endif'
      )
  }
  ownedMaterials.add(windowGlowMat)
  ownedMaterials.add(glowMat)
  ownedMaterials.add(eaveRimGlowMat)
  ownedMaterials.add(flameMat)
  ownedMaterials.add(fireHaloMat)
  ownedMaterials.add(contactShadowMat)
  ownedMaterials.add(tuftCardMat)

  // SSR 安全非同步載入手繪招牌、彩繪玻璃窗、提燈磨砂玻璃、鍛爐火焰與 atlas3 貼圖
  if (typeof document !== 'undefined') {
    const loader = new TextureLoader()
    const loadTex = (url: string, srgb: boolean, apply: (tex: Texture) => void): void => {
      const pending = loader.load(
        url,
        (tex: Texture) => {
          if (disposed) {
            if (tex !== pending) tex.dispose()
            return
          }
          tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
          tex.wrapS = ClampToEdgeWrapping
          tex.wrapT = ClampToEdgeWrapping
          tex.anisotropy = 4
          tex.needsUpdate = true
          ownedTextures.add(tex)
          apply(tex)
          onTextureLoad?.()
        },
        undefined,
        () => { /* 載入失敗時保留佔位底圖 */ }
      )
      ownedTextures.add(pending)
    }

    loadTex(weaponSignUrl, true, (tex) => {
      signFaceMat.map = tex
      signFaceMat.needsUpdate = true
    })
    loadTex(weaponSignNormalUrl, false, (tex) => {
      signFaceMat.normalMap = tex
      signFaceMat.needsUpdate = true
    })
    loadTex(cottageWindowArchUrl, true, (tex) => {
      windowGlowMat.map = tex
      windowGlowMat.needsUpdate = true
    })
    loadTex(lanternWarmGlassUrl, true, (tex) => {
      tex.wrapS = RepeatWrapping
      tex.wrapT = RepeatWrapping
      glowMat.map = tex
      glowMat.needsUpdate = true
    })
    loadTex(cabinFireplaceFlameUrl, true, (tex) => {
      flameMat.map = tex
      flameMat.needsUpdate = true
    })
    loadTex(atlas3BarrelUrl, true, (tex) => {
      tex.wrapS = RepeatWrapping
      tex.wrapT = ClampToEdgeWrapping
      barrelMat.map = tex
      barrelMat.needsUpdate = true
    })
    loadTex(atlas3CrateUrl, true, (tex) => {
      crateMat.map = tex
      crateMat.needsUpdate = true
    })
    loadTex(atlas3ShieldUrl, true, (tex) => {
      shieldMat.map = tex
      shieldMat.needsUpdate = true
    })
  }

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

  let eaveRimMesh: Mesh | null = null

  function assemble(base: Group, isDynamic = false, labelPrefix = 'static', noShadows = false): void {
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
      const needUv =
        material === signFaceMat ||
        material === signMetalMat ||
        material === doorTimberMat ||
        material === tileRoofMat ||
        material === windowGlowMat ||
        material === glowMat ||
        material === flameMat ||
        material === gillMat ||
        material === barrelMat ||
        material === crateMat ||
        material === shieldMat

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
      const isFlame = material === flameMat
      const isEaveRim = material === eaveRimGlowMat
      const isEmissive = material === glowMat || material === windowGlowMat || isFlame || isHalo || isEaveRim
      if (isEmissive) {
        mesh.castShadow = false
        mesh.receiveShadow = false
        mesh.userData.noShadow = true
        if (isHalo || isFlame || isEaveRim) mesh.userData.noAo = true
        if (isFlame) mesh.renderOrder = 2
        if (isEaveRim) {
          mesh.visible = false
          mesh.renderOrder = 2
          eaveRimMesh = mesh
        }
      } else if (noShadows) {
        mesh.castShadow = false
        mesh.receiveShadow = false
        mesh.userData.noShadow = true
      } else if (isDynamic || material === foliageMat || material === quenchWaterMat) {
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
  const unitMossPad = createSoftMossPadGeometry()
  const unitLanternCap = new CylinderGeometry(0.16, 1.0, 1.0, 16)
  trackTemp(
    unitBox, unitRoundBox, unitCyl, unitCylSmooth,
    unitSphere, unitSphereLow, unitRock, unitMossPad, unitLanternCap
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

  // 1a. 石基座：底部實心基盤（頂面 y = 0.13 低於門檻，杜絕草地穿出）＋ 外圍環形石基裙（phi ∈ [0.43, TAU - 0.43] 保留高 y = 0.28，消除門洞下方 16cm 擋腳石塊）
  const basePadProfile: [number, number][] = [
    [1.68, -0.35],
    [1.68, 0.02],
    [1.66, 0.105],
    [1.62, 0.13],
    [0.0, 0.13]
  ]
  const basePadGeo = new LatheGeometry(basePadProfile.map(([r, y]) => new Vector2(r, y)), 40)
  weldLatheSeamNormals(basePadGeo, basePadProfile.length, 40)
  applyVerticalTintAO(basePadGeo, C_STONE_BASE, -0.04, 0.26, 0.62, 1.0)
  put(shop, basePadGeo, C_WHITE, 0, 0, 0, 1, 1, 1, stoneCrazyMat)

  const baseSkirtProfile: [number, number][] = [
    [1.66, 0.10],
    [1.66, 0.14],
    [1.63, 0.22],
    [1.58, 0.265],
    [1.50, 0.28],
    [1.44, 0.28],
    [1.44, 0.12]
  ]
  const baseGeo = new LatheGeometry(
    baseSkirtProfile.map(([r, y]) => new Vector2(r, y)),
    38,
    0.43,
    TAU - 0.86
  )
  baseGeo.computeVertexNormals()
  applyVerticalTintAO(baseGeo, C_STONE_BASE, -0.04, 0.26, 0.62, 1.0)
  put(shop, baseGeo, C_WHITE, 0, 0, 0, 1, 1, 1, stoneCrazyMat)

  // 1b. 微鼓奶油白灰泥胖肚外牆（y = 0.12..1.92 m，精準挖開圓拱真門洞 x = ±0.60 m、直段 y ∈ [0.12, 1.28]、上方弧牆貼合門拱曲線）
  const bellyProfile: [number, number, number, number][] = [
    [1.46, 0.12, C_CREAM_WALL, 0.74],
    [1.48, 0.22, C_CREAM_WALL, 0.78],
    [1.56, 0.34, C_CREAM_WALL, 0.89],
    [1.62, 0.58, C_CREAM_WALL, 0.99],
    [1.61, 0.88, C_CREAM_WALL, 1.00],
    [1.59, 1.00, C_CREAM_WALL, 1.00],
    [1.56, 1.18, C_CREAM_WALL, 0.99],
    [1.49, 1.46, C_CREAM_WALL, 0.94],
    [1.42, 1.72, C_CREAM_WALL, 0.82],
    [1.34, 1.92, C_CREAM_WALL, 0.72]
  ]
  const bellyGeo = createArchedCylinderWallGeometry(bellyProfile, 0.60, 1.28, false, 44, 20)
  put(shop, bellyGeo, C_WHITE, 0, 0, 0, 1, 1, 1, plasterMat)

  // 1c. 主屋腰部纏繞粗雙股麻繩／木環（繞過正面門口兩側收尾於門框柱，形成天然束腰）
  for (const side of [-1, 1]) {
    const segs = 76
    const startA = 0.40
    const endA = TAU - 0.40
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

  // 1d. 超飽滿雙層橘菇主傘帽（敞開底封蓋自 [1.30, 1.91] 起算，讓室內暖木穹頂天花可挑高至 y = 2.45 m）
  const capProfile: [number, number, number][] = [
    [1.30, 1.91, 0xc99262],
    [1.76, 1.89, 0xead0a2],
    [1.96, 1.88, 0xffe4b2], // idx 2: 帽底暖金發光縫基準圈
    [2.08, 1.90, 0xffc688],
    [2.17, 1.94, 0xf78d47],
    [2.20, 2.12, 0xf07839],
    [2.14, 2.34, 0xec6f35],
    [1.98, 2.58, 0xe86832],
    [1.76, 2.76, 0xe25f2d], // idx 8: 雙層束腰處（雙股麻繩繫緊！）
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

  // 主傘帽底緣暖金柔和發光縫（僅於黃昏／夜晚平滑亮起，徹底消除白天 LED 燈條感）
  {
    const glowPts: Vector3[] = []
    const rRim = capProfile[2][0] - 0.03
    const yRim = capProfile[2][1] - 0.014
    for (let i = 0; i < CAP_SEG; i++) {
      const a = (TAU * i) / CAP_SEG
      glowPts.push(new Vector3(
        rRim * Math.sin(a),
        yRim + capRipple(a) * capRippleWeight(rRim),
        rRim * Math.cos(a)
      ))
    }
    const rimGlowGeo = createTaperedTube(glowPts, () => 0.016, CAP_SEG, 6, true, C_GLOW_RIM, -10)
    put(shop, rimGlowGeo, C_WHITE, 0, 0, 0, 1, 1, 1, eaveRimGlowMat)
  }

  // 主傘底面：改用 atlas3-gill.webp 放射菌褶圓盤（立體微褶＋同步傘緣波浪，取代 48 顆低模球條且大幅降面數）
  {
    const radialSegs = 64
    const ringSegs = 6
    const cols = radialSegs + 1
    const rows = ringSegs + 1
    const gPos = new Float32Array(cols * rows * 3)
    const gUv = new Float32Array(cols * rows * 2)
    const gIdx: number[] = []
    const rIn = 1.30
    const rOut = 1.98
    for (let ir = 0; ir <= ringSegs; ir++) {
      const t = ir / ringSegs
      const baseR = lerp(rIn, rOut, t)
      const baseY = lerp(1.868, 1.778, smoothstep(0, 1, t))
      const fluteEnv = Math.sin(t * PI) ** 0.75
      for (let it = 0; it <= radialSegs; it++) {
        const theta = (it / radialSegs) * TAU
        const wave = capRipple(theta) * capRippleWeight(baseR)
        const flute = Math.cos(theta * 48) * 0.012 * fluteEnv
        const idx = ir * cols + it
        gPos[idx * 3] = Math.sin(theta) * baseR
        gPos[idx * 3 + 1] = baseY + wave - flute
        gPos[idx * 3 + 2] = Math.cos(theta) * baseR
        const uvR = 0.49 * (baseR / rOut)
        gUv[idx * 2] = 0.5 + Math.cos(theta) * uvR
        gUv[idx * 2 + 1] = 0.5 + Math.sin(theta) * uvR
      }
    }
    // 法線朝下 (-Y)：(dP/dt) × (dP/dr) 指向 -Y
    for (let ir = 0; ir < ringSegs; ir++) {
      for (let it = 0; it < radialSegs; it++) {
        const a = ir * cols + it
        const b = a + 1
        const c = a + cols
        const d = c + 1
        gIdx.push(a, b, d, a, d, c)
      }
    }
    const shopGillGeo = new BufferGeometry()
    shopGillGeo.setAttribute('position', new Float32BufferAttribute(gPos, 3))
    shopGillGeo.setAttribute('uv', new Float32BufferAttribute(gUv, 2))
    shopGillGeo.setIndex(gIdx)
    shopGillGeo.computeVertexNormals()
    put(shop, shopGillGeo, C_WHITE, 0, 0, 0, 1, 1, 1, gillMat)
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

  // 帽面 14 顆柔和微凸奶油白圓斑（沿傘面法線貼合，避開右前上方屋頂盾牌處；索引對應敞開底蓋後之 capProfile）
  const capSpotGeo = new SphereGeometry(1, 14, 8, 0, TAU, 0, PI * 0.56)
  tempGeometries.add(capSpotGeo)
  const capSpots: readonly [number, number, number][] = [
    [6.1, -0.58, 0.21],
    [6.5, -1.28, 0.17],
    [6.2, -2.02, 0.22],
    [6.4, -2.75, 0.18],
    [6.1, 2.62, 0.20],
    [6.5, 1.88, 0.16],
    [6.2, 1.15, 0.21],
    [10.4, -0.82, 0.18],
    [10.8, -1.78, 0.15],
    [10.3, -2.84, 0.19],
    [10.6, 2.28, 0.17],
    [10.5, 1.38, 0.16],
    [12.4, -1.35, 0.14],
    [12.3, 2.82, 0.15]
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
  const crestAnchorPos = sampleCapPoint(10.6, 0.34)
  const crestAnchorNorm = sampleCapNormal(10.6, 0.34)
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
  // 盾面正規化 UV 裁切至內部楓葉紋章區 [0.14..0.86]，避開外圓框在多邊形盾緣重複截斷錯位
  const shieldFaceGeo = normalizePlanarXYUv(
    createExtrudedShape(shieldPts, 0.045, 0.014, 2, true),
    0.14, 0.86, 0.14, 0.86
  )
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

  // 雙層倒角鍛鐵箍木盾＋atlas3-shield.webp 手繪楓葉紋章盾面＋暗鐵鉚釘包邊（位於交叉巨劍前方）
  put(crest, shieldBackGeo, C_IRON_DARK, 0, 0, 0.082, 1.04, 1.02, 1, metalMat)
  put(crest, shieldRimGeo, C_WALNUT_DARK, 0, 0, 0.126, 0.96, 0.95, 1, timberMat)
  put(crest, shieldFaceGeo, C_WHITE, 0, 0, 0.156, 0.87, 0.86, 1, shieldMat)
  // 盾面鍛鐵外框 10 顆立體鉚釘＋上下鍛鐵包邊扣件（不遮擋中央手繪楓葉紋章）
  const shieldRivets: readonly [number, number][] = [
    [0, 0.51], [0.43, 0.37], [-0.43, 0.37], [0.41, -0.05], [-0.41, -0.05],
    [0.29, -0.31], [-0.29, -0.31], [0, -0.52], [0.22, 0.44], [-0.22, 0.44]
  ]
  for (const [rx, ry] of shieldRivets) {
    put(crest, unitSphereLow, C_ANVIL_TOP, rx, ry, 0.165, 0.026, 0.026, 0.022, metalMat)
  }
  put(crest, unitRoundBox, C_IRON, 0, 0.45, 0.184, 0.14, 0.052, 0.030, metalMat)
  put(crest, unitRoundBox, C_IRON, 0, -0.45, 0.184, 0.10, 0.052, 0.030, metalMat)
  put(crest, unitSphere, C_BRASS, 0, 0.06, 0.195, 0.044, 0.044, 0.026, metalMat)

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

  // 3a. 圓角厚石門檻與門前踏腳石（頂面 y = 0.138 m，不阻擋門扇向內開啟且防微坡露縫）
  const stepGeo = createExtrudedShape(
    [[-0.64, -0.20], [0.64, -0.20], [0.72, 0.04], [0.54, 0.34], [-0.54, 0.34], [-0.72, 0.04]],
    0.46,
    0.032,
    2,
    false
  )
  stepGeo.rotateX(PI / 2)
  applyVerticalTintAO(stepGeo, C_STONE_WARM, -0.35, 0.06, 0.66, 1.0)
  put(shop, stepGeo, C_WHITE, 0, 0.106, 1.66, 1, 1, 1, stoneCarvedMat)

  const steppingStones: readonly [number, number, number, number, number][] = [
    [0.02, 2.02, 0.36, 0.045, 0.20],
    [-0.10, 2.30, 0.28, 0.042, 0.17]
  ]
  for (const [sx, sz, rx, ry, rz] of steppingStones) {
    const st = put(shop, unitRock, C_STONE_WARM, sx, 0.014, sz, rx, ry, rz, stoneCarvedMat)
    st.rotation.y = sx * 2.1
  }
  // 石階兩側自然碎石與柔和苔墊（柔化門階與草地交界）
  const stepPebbles: readonly [number, number, number, number, number, number][] = [
    [-0.72, 1.88, 0.095, 0.036, 0.082, C_STONE_MID],
    [-0.54, 2.12, 0.078, 0.032, 0.068, C_STONE_WARM],
    [-0.46, 2.38, 0.064, 0.026, 0.056, C_STONE_COOL],
    [0.68, 1.86, 0.092, 0.038, 0.078, C_STONE_MID],
    [0.48, 2.14, 0.074, 0.030, 0.064, C_STONE_WARM],
    [0.34, 2.36, 0.058, 0.025, 0.052, C_STONE_COOL],
    [-0.84, 1.66, 0.105, 0.044, 0.092, C_STONE_WARM],
    [0.82, 1.62, 0.088, 0.040, 0.076, C_STONE_MID],
    [0.16, 2.48, 0.052, 0.022, 0.048, C_STONE_WARM]
  ]
  for (let i = 0; i < stepPebbles.length; i++) {
    const [px, pz, rx, ry, rz, col] = stepPebbles[i]
    const pb = put(shop, unitRock, col, px, ry * 0.42, pz, rx, ry, rz, stoneCarvedMat)
    pb.rotation.set(0.12 * i, i * 1.15, -0.08 * i)
  }
  const stepMossSpecs: readonly [number, number, number, number, number, number][] = [
    [-0.64, 1.78, 0.14, 0.048, 0.11, 0x4b8543],
    [-0.44, 2.02, 0.11, 0.038, 0.09, 0x5c9648],
    [0.62, 1.76, 0.13, 0.046, 0.10, 0x457d40],
    [0.42, 2.05, 0.10, 0.036, 0.085, 0x5a9447],
    [-0.78, 1.54, 0.12, 0.045, 0.10, 0x3e763e]
  ]
  for (let i = 0; i < stepMossSpecs.length; i++) {
    const [mx, mz, sx, sy, sz, col] = stepMossSpecs[i]
    const mp = put(shop, unitMossPad, col, mx, sy * 0.48, mz, sx, sy, sz, foliageMat)
    mp.rotation.y = i * 1.3
  }

  // 3b. 雙層倒角圓拱門框（加厚 doorOuterFrame 貫穿內外牆 z ∈ [1.24, 1.60] 無破面漏縫；活動門扇已移至獨立 doorHingePivot）
  const clearHalfWidth = 0.52
  const doorOuterFrame = createArchFrameGeometry(0.70, 1.16, 0.58, 1.16, 0.0, 0.36, 22, 0.020)
  const doorInnerFrame = createArchFrameGeometry(0.60, 1.16, clearHalfWidth + 0.012, 1.16, 0.0, 0.08, 22, 0.012)
  // 扣除倒角後，門套淨半寬 0.560，門扇半寬 0.544，閉合時遮住外側淨半寬 0.520 的止口。
  const doorLeafRadius = 0.534
  const doorLeafBevel = 0.010
  const doorLeafZ = 0.030
  const doorLeafGeo = createArchGeometry(doorLeafRadius, 1.112, 0.065, 22, doorLeafBevel, true)
  const doorWindowPts: [number, number][] = [
    [0, 0.21], [0.16, 0.15], [0.15, -0.04], [0.10, -0.14],
    [0, -0.22], [-0.10, -0.14], [-0.15, -0.04], [-0.16, 0.15]
  ]
  const doorWinFrameGeo = createExtrudedShape(doorWindowPts, 0.045, 0.012, 2, true)
  const doorWinGlowGeo = normalizePlanarXYUv(
    createExtrudedShape(doorWindowPts, 0.026, 0.008, 1, true),
    0.06, 0.94, 0.08, 0.96
  )
  trackTemp(doorOuterFrame, doorInnerFrame, doorLeafGeo, doorWinFrameGeo, doorWinGlowGeo)

  put(shop, doorOuterFrame, C_WALNUT_DARK, 0, 0.12, 1.42, 1, 1, 1, timberMat)
  put(shop, doorInnerFrame, C_CEDAR, 0, 0.12, 1.60, 1, 1, 1, timberMat)

  // 3c. 超飽滿胖圓小橘菇門簷（僅建前半弧 phiStart = -PI*0.58, phiLength = PI*1.16 且夾持 z >= 1.38 藏入外牆夾層，杜絕穿進門頂內牆）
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
  const AWNING_SEG = 32
  const AWNING_PHI_START = -PI * 0.58
  const AWNING_PHI_LEN = PI * 1.16
  const awningGeo = new LatheGeometry(
    awningProfile.map(([r, y]) => new Vector2(r, y)),
    AWNING_SEG,
    AWNING_PHI_START,
    AWNING_PHI_LEN
  )
  {
    const pos = awningGeo.attributes.position
    const cols = new Float32Array(pos.count * 3)
    const pal = awningProfile.map(([, , hex]) => new Color(hex))
    const minLocalZ = (1.38 - 1.66) / 0.90
    for (let i = 0; i < pos.count; i++) {
      const k = i % awningProfile.length
      if (pos.getZ(i) < minLocalZ) pos.setZ(i, minLocalZ)
      cols[i * 3] = pal[k].r
      cols[i * 3 + 1] = pal[k].g
      cols[i * 3 + 2] = pal[k].b
    }
    pos.needsUpdate = true
    awningGeo.setAttribute('color', new Float32BufferAttribute(cols, 3))
    awningGeo.computeVertexNormals()
  }
  awningGeo.getAttribute('uv').applyMatrix3(new Matrix3().makeScale(2, 1))
  put(shop, awningGeo, C_WHITE, 0, 0.40, 1.66, 1.05, 1.0, 0.90, tileRoofMat)

  // 小門簷底面內圈細膩暖金發光縫（前半弧開放管 closed = false 且夾持 z >= 1.38）
  {
    const rimPts: Vector3[] = []
    for (let i = 0; i <= AWNING_SEG; i++) {
      const a = AWNING_PHI_START + (AWNING_PHI_LEN * i) / AWNING_SEG
      const rz = Math.max(1.38, 1.66 + 0.64 * 0.90 * Math.cos(a))
      rimPts.push(new Vector3(0.64 * 1.05 * Math.sin(a), 1.905, rz))
    }
    const awningRimGeo = createTaperedTube(rimPts, () => 0.012, AWNING_SEG, 6, false, C_GLOW_RIM, -10)
    put(shop, awningRimGeo, C_WHITE, 0, 0, 0, 1, 1, 1, eaveRimGlowMat)
  }
  // 小門簷正下方內嵌 1 顆柔和暖金發光半球燈泡＋黃銅燈座環
  const bulbGeo = new SphereGeometry(0.135, 20, 10, 0, TAU, PI * 0.5, PI * 0.5)
  tempGeometries.add(bulbGeo)
  put(shop, unitCylSmooth, C_BRASS, 0, 1.922, 2.24, 0.155, 0.042, 0.155, metalMat)
  put(shop, bulbGeo, C_GLOW_BULB, 0, 1.904, 2.24, 1.0, 0.50, 1.0, glowMat)

  // 3d. 門口右側「四把銀亮立劍木架」（實尺寸 RoundedBoxGeometry + 4 把精雕銀鋼長劍；與右門框保持淨空杜絕後撐腿穿入門洞）
  const rack = frame(shop, 1.08, 0.0, 1.74)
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
    putBeam(rack, [rx, 0.62, -0.04], [rx, 0.02, -0.24], 0.046, C_WALNUT_DARK, timberMat)
    put(rack, unitSphereLow, C_IRON, rx, 0.62, 0.098, 0.020, 0.020, 0.014, metalMat)
  }
  put(rack, unitRoundBox, C_WALNUT_DARK, 0, 0.048, 0.072, 1.12, 0.082, 0.165, timberMat)

  // 4 把差異化手工剪影立劍：「寬重劍／騎士長劍／短劍／微彎戰刀」配深紅／鈷藍／焦茶纏皮握柄
  const greatswordBladeGeo = createSwordBladeGeometry(0.086, 0.64, 0.026, 0.66)
  const knightBladeGeo = createSwordBladeGeometry(0.058, 0.59, 0.021, 0.64)
  const shortBladeGeo = createSwordBladeGeometry(0.054, 0.43, 0.019, 0.58)
  const curvedBladeGeo = createCurvedBladeGeometry(0.55, 0.084, 0.072, 0.020)
  trackTemp(greatswordBladeGeo, knightBladeGeo, shortBladeGeo, curvedBladeGeo)

  // (1) 寬重劍（sx = -0.345）：厚重闊刃 + 翼形鍛鐵大護手 + 深紅纏皮握柄 + 六角黃銅劍首
  {
    const sx = -0.345
    put(rack, greatswordBladeGeo, C_WHITE, sx, 0.275, 0.088, 1, 1, 1, metalMat)
    put(rack, unitRoundBox, C_IRON, sx, 0.268, 0.092, 0.215, 0.058, 0.082, metalMat)
    for (const wSide of [-1, 1]) {
      const wing = put(rack, unitRoundBox, C_IRON_DARK, sx + wSide * 0.096, 0.285, 0.092, 0.048, 0.054, 0.072, metalMat)
      wing.rotation.z = wSide * 0.34
    }
    put(rack, unitRoundBox, C_BRASS, sx, 0.268, 0.096, 0.052, 0.064, 0.088, metalMat)
    put(rack, unitCyl, 0x7d2323, sx, 0.165, 0.092, 0.030, 0.180, 0.032, woodBarkMat)
    for (let r = 0; r < 3; r++) {
      put(rack, unitCyl, 0x5c1818, sx, 0.125 + r * 0.042, 0.092, 0.033, 0.014, 0.034, woodBarkMat)
    }
    put(rack, unitRock, C_BRASS, sx, 0.072, 0.092, 0.042, 0.034, 0.040, metalMat)
  }

  // (2) 騎士長劍（sx = -0.115）：修長優雅劍身 + 典雅一字黃銅細護手 + 鈷藍纏皮握柄 + 淚滴銅首
  {
    const sx = -0.115
    put(rack, knightBladeGeo, C_WHITE, sx, 0.265, 0.088, 1, 1, 1, metalMat)
    put(rack, unitRoundBox, C_BRASS, sx, 0.258, 0.092, 0.195, 0.034, 0.068, metalMat)
    for (const wSide of [-1, 1]) {
      put(rack, unitSphereLow, C_BRASS, sx + wSide * 0.098, 0.258, 0.092, 0.024, 0.024, 0.024, metalMat)
    }
    put(rack, unitSphereLow, 0x2d5fa3, sx, 0.258, 0.126, 0.020, 0.020, 0.014, metalMat)
    put(rack, unitCyl, 0x274c7d, sx, 0.168, 0.092, 0.025, 0.155, 0.027, woodBarkMat)
    for (let r = 0; r < 3; r++) {
      put(rack, unitCyl, 0x1d375c, sx, 0.130 + r * 0.038, 0.092, 0.028, 0.012, 0.029, woodBarkMat)
    }
    put(rack, unitSphere, C_BRASS, sx, 0.085, 0.092, 0.034, 0.040, 0.034, metalMat)
  }

  // (3) 短劍（sx = 0.115）：精悍俐落短闊劍 + 圓拱胡桃木包銅護手 + 焦茶纏皮握柄 + 扁圓銅首
  {
    const sx = 0.115
    put(rack, shortBladeGeo, C_WHITE, sx, 0.245, 0.088, 1, 1, 1, metalMat)
    put(rack, unitRoundBox, C_WALNUT, sx, 0.236, 0.092, 0.142, 0.056, 0.076, timberMat)
    put(rack, unitRoundBox, C_BRASS, sx, 0.236, 0.094, 0.152, 0.022, 0.080, metalMat)
    put(rack, unitCyl, 0x5c361e, sx, 0.162, 0.092, 0.025, 0.128, 0.027, woodBarkMat)
    put(rack, unitCylSmooth, C_BRASS, sx, 0.094, 0.092, 0.038, 0.026, 0.038, metalMat)
  }

  // (4) 微彎戰刀（sx = 0.345）：單刃微彎彎刀 + 不對稱彎折護手護拳 + 深紅焦茶纏皮握柄 + 環形刀首
  {
    const sx = 0.345
    put(rack, curvedBladeGeo, C_WHITE, sx - 0.012, 0.258, 0.088, 1, 1, 1, metalMat)
    put(rack, unitRoundBox, C_IRON, sx, 0.250, 0.092, 0.162, 0.036, 0.074, metalMat)
    // 單側護拳彎條（自護手右端延伸護住握柄外側）
    putBeam(rack, [sx + 0.072, 0.246, 0.092], [sx + 0.082, 0.158, 0.092], 0.013, C_BRASS, metalMat)
    putBeam(rack, [sx + 0.082, 0.158, 0.092], [sx + 0.032, 0.098, 0.092], 0.012, C_BRASS, metalMat)
    put(rack, unitCyl, 0x6b2c1f, sx, 0.168, 0.092, 0.025, 0.148, 0.027, woodBarkMat)
    put(rack, unitCyl, 0x4b1f15, sx, 0.148, 0.092, 0.028, 0.018, 0.029, woodBarkMat)
    put(rack, unitCyl, 0x4b1f15, sx, 0.190, 0.092, 0.028, 0.018, 0.029, woodBarkMat)
    put(rack, unitSphereLow, C_BRASS, sx, 0.088, 0.092, 0.034, 0.028, 0.034, metalMat)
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

  // 主屋左側伸出之副招牌懸吊木樑（起點移至 z = 1.15 穩埋牆體夾層不穿出內壁）
  putBeam(shop, [-0.90, 1.44, 1.15], [-0.90, 1.44, 1.38], 0.048, C_WALNUT_DARK, timberMat)
  putBeam(shop, [-0.86, 1.44, 1.38], [-1.50, 1.44, 1.38], 0.046, C_CEDAR, timberMat)
  put(shop, unitSphereLow, C_WALNUT_DARK, -1.51, 1.44, 1.38, 0.056, 0.056, 0.056, timberMat)
  putBeam(shop, [-0.90, 1.42, 1.24], [-1.18, 1.16, 0.98], 0.036, C_WALNUT, timberMat)

  // =========================================================================
  // 5. 右側石砌弧形鍛造爐＋短石砌磚煙囪＋爐前圓木墩與鍛鐵鐵砧＋打鐵錘
  // =========================================================================
  const forge = frame(shop, 1.78, 0, 0.34)
  forge.rotation.y = 0.24

  // 將鍛造爐左側侵入外牆夾層以內（r < max(1.46, 外牆夾層半徑)）之頂點貼齊外牆夾層，保護 forge/煙囪原座標零偏移且室內零穿模
  const sampleOuterBellyR = (y: number): number => {
    const yc = clamp(y, bellyProfile[0][1], bellyProfile[bellyProfile.length - 1][1])
    let hi = 1
    while (hi < bellyProfile.length - 1 && bellyProfile[hi][1] < yc) hi++
    const p0 = bellyProfile[hi - 1]
    const p1 = bellyProfile[hi]
    const t = clamp((yc - p0[1]) / Math.max(1e-6, p1[1] - p0[1]), 0, 1)
    return lerp(p0[0], p1[0], t)
  }
  const clampForgeGeoOutsideRadius = (
    geo: BufferGeometry,
    localOffset: readonly [number, number, number],
    minR: number
  ): void => {
    const cosF = Math.cos(0.24)
    const sinF = Math.sin(0.24)
    const [ox, oy, oz] = localOffset
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const fx = pos.getX(i) + ox
      const fy = pos.getY(i) + oy
      const fz = pos.getZ(i) + oz
      const sx = 1.78 + fx * cosF + fz * sinF
      const sz = 0.34 - fx * sinF + fz * cosF
      const r = Math.hypot(sx, sz)
      const targetR = Math.max(minR, sampleOuterBellyR(fy) - 0.08)
      if (r > 1e-6 && r < targetR) {
        const s = targetR / r
        const dx = sx * s - 1.78
        const dz = sz * s - 0.34
        const nfx = dx * cosF - dz * sinF
        const nfz = dx * sinF + dz * cosF
        pos.setXYZ(i, nfx - ox, fy - oy, nfz - oz)
      }
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }

  // 5a. 鍛造爐石基座（下探 y = -0.35 m，沿 Z 細分後夾持貼齊外牆夾層 r >= 1.46）
  const forgePlinthShape = new Shape()
  forgePlinthShape.moveTo(-0.58, -0.205)
  forgePlinthShape.lineTo(0.58, -0.205)
  forgePlinthShape.lineTo(0.58, 0.205)
  forgePlinthShape.lineTo(-0.58, 0.205)
  forgePlinthShape.closePath()
  const forgePlinthGeo = new ExtrudeGeometry(forgePlinthShape, {
    depth: 1.24,
    steps: 8,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 2
  })
  forgePlinthGeo.translate(0, 0, -0.62)
  clampForgeGeoOutsideRadius(forgePlinthGeo, [0, -0.105, 0.02], 1.46)
  applyVerticalTintAO(forgePlinthGeo, C_STONE_COOL, -0.24, 0.16, 0.64, 1.0)
  put(forge, forgePlinthGeo, C_WHITE, 0, -0.105, 0.02, 1, 1, 1, stoneCarvedMat)

  // 5b. 40 邊弧形 stone-crazy-wall 鍛造爐身（沿 Z 細分後夾持貼齊外牆夾層 r >= 1.46）
  const forgeBodyGeo = createArchGeometry(0.575, 0.48, 1.16, 40, 0.022, true, 8)
  clampForgeGeoOutsideRadius(forgeBodyGeo, [0, 0.12, 0.0], 1.46)
  applyVerticalTintAO(forgeBodyGeo, 0xeadbcc, 0.0, 0.25, 0.74, 1.0)
  put(forge, forgeBodyGeo, C_WHITE, 0, 0.12, 0.0, 1, 1, 1, stoneCrazyMat)

  // 5c. 爐頂後方短石砌磚煙囪（cottage-brick + stone-carved 石冠收邊，左角微收 3cm 並夾持 r >= 1.46 防室內穿模）
  const chimneyGeo = new RoundedBoxGeometry(0.46, 0.66, 0.46, 3, 0.028)
  clampForgeGeoOutsideRadius(chimneyGeo, [0, 1.24, -0.24], 1.46)
  put(forge, chimneyGeo, C_BRICK_CHIMNEY, 0, 1.24, -0.24, 1, 1, 1, brickMat)
  const chimneyCapGeo = new RoundedBoxGeometry(0.53, 0.10, 0.56, 3, 0.015)
  clampForgeGeoOutsideRadius(chimneyCapGeo, [0.015, 1.59, -0.24], 1.46)
  put(forge, chimneyCapGeo, C_STONE_MID, 0.015, 1.59, -0.24, 1, 1, 1, stoneCarvedMat)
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

  // 5f. 爐膛暖紅餘燼炭床與發光炭塊（靜態歸入 glowMat，零額外 DC；置於火焰卡片後方避免深度測試遮擋火舌）
  const emberBedGeo = normalizePlanarXYUv(createArchGeometry(0.355, 0.305, 0.022, 20, 0.0, false))
  tempGeometries.add(emberBedGeo)
  put(forge, emberBedGeo, C_EMBER_DEEP, 0, 0.16, 0.592, 1, 1, 1, glowMat)
  const emberChunks: readonly [number, number, number, number, number][] = [
    [-0.19, 0.08, 0.046, C_EMBER_BRIGHT, 0.22],
    [0.01, 0.095, 0.054, 0xff7c24, -0.14],
    [0.20, 0.076, 0.044, C_EMBER_BRIGHT, 0.31],
    [-0.09, 0.068, 0.038, C_EMBER_DEEP, 0.45],
    [0.11, 0.066, 0.040, 0xff6b22, -0.32]
  ]
  for (const [ex, ew, eh, ecol, erz] of emberChunks) {
    const ch = put(forge, unitRock, ecol, ex, 0.19, 0.608, ew, eh, 0.026, glowMat)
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

  // 鐵砧木墩旁生活細節：1 只盛水淬火小木桶（含清透微藍水面）＋散落碎炭
  const quenchTub = frame(anvilStation, 0.56, 0, -0.14)
  const tubSideProfile: [number, number][] = [
    [0.185, -0.08],
    [0.195, 0.0],
    [0.228, 0.22],
    [0.215, 0.42]
  ]
  const tubSideGeo = new LatheGeometry(tubSideProfile.map(([r, y]) => new Vector2(r, y)), 18)
  weldLatheSeamNormals(tubSideGeo, tubSideProfile.length, 18)
  tubSideGeo.getAttribute('uv').applyMatrix3(new Matrix3().makeScale(2, 1))
  applyVerticalTintAO(tubSideGeo, C_WHITE, -0.04, 0.18, 0.68, 1.0)
  put(quenchTub, tubSideGeo, C_WHITE, 0, 0, 0, 1, 1, 1, barrelMat)
  // 淬火桶內壁深木環與微凸木口緣
  const tubRimGeo = new TorusGeometry(0.208, 0.015, 8, 20)
  tubRimGeo.rotateX(PI / 2)
  put(quenchTub, tubRimGeo, C_WALNUT, 0, 0.415, 0, 1, 1, 1, timberMat)
  for (const ty of [0.10, 0.33]) {
    const tr = ty > 0.2 ? 0.224 : 0.210
    put(quenchTub, unitCylSmooth, C_IRON, 0, ty, 0, tr, 0.032, tr, metalMat)
  }
  // 桶內清透微藍淬火水面
  const tubWaterGeo = new CircleGeometry(0.198, 20)
  tubWaterGeo.rotateX(-PI / 2)
  put(quenchTub, tubWaterGeo, 0xcbe9f5, 0, 0.365, 0, 1, 1, 1, quenchWaterMat)

  // 木墩與淬火桶周圍地面散落碎炭（6 塊冷炭 + 2 塊微紅餘熱炭渣）
  const coalBits: readonly [number, number, number, number, number, number][] = [
    [-0.38, 0.14, 0.052, 0.028, 0.044, 0x222026],
    [-0.26, 0.36, 0.044, 0.024, 0.038, 0x2a272d],
    [0.24, 0.34, 0.048, 0.025, 0.042, 0x201e23],
    [0.34, 0.16, 0.038, 0.022, 0.034, 0x2c282e],
    [0.14, -0.36, 0.055, 0.030, 0.046, 0x232026],
    [0.44, 0.22, 0.040, 0.022, 0.036, 0x28252b],
    [-0.12, -0.38, 0.036, 0.020, 0.032, 0x4e2118],
    [0.30, -0.26, 0.032, 0.018, 0.028, 0x5c2618]
  ]
  for (let i = 0; i < coalBits.length; i++) {
    const [cx, cz, sx, sy, sz, col] = coalBits[i]
    const bit = put(anvilStation, unitRock, col, cx, sy * 0.52, cz, sx, sy, sz, stoneCarvedMat)
    bit.rotation.set(i * 0.5, i * 1.1, i * 0.3)
  }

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

  // 收集所有去背草花卡實例（2 扇窗台花槽 + 34 叢草地花草 → 統一合批進 1 個 InstancedMesh）
  interface TuftPlacement {
    x: number
    y: number
    z: number
    sx: number
    sy: number
    sz: number
    yaw: number
    isFlower: boolean
    tint: number
  }
  const tuftPlacements: TuftPlacement[] = []

  // 6b. 側牆 2 扇帶倒角木框與花槽的暖金圓拱窗（貼合主屋奶油胖肚，套用正規化 [0,1] 彩繪玻璃拱窗貼圖）
  const winFrameGeo = createArchFrameGeometry(0.32, 0.34, 0.23, 0.33, 0.03, 0.11, 18, 0.014)
  const winPaneGeo = normalizePlanarXYUv(createArchGeometry(0.245, 0.33, 0.032, 18, 0.0, true))
  trackTemp(winFrameGeo, winPaneGeo)

  for (const winAngle of [-1.72, 2.24]) {
    const winR = 1.56
    const wx = winR * Math.sin(winAngle)
    const wy = 0.88
    const wz = winR * Math.cos(winAngle)
    const win = frame(shop, wx, wy, wz)
    win.rotation.y = winAngle
    put(win, winFrameGeo, C_WALNUT_DARK, 0, 0, 0.02, 1, 1, 1, timberMat)
    put(win, winPaneGeo, C_WHITE, 0, 0.02, 0.025, 1, 1, 1, windowGlowMat)
    // 十字細木窗櫺
    put(win, unitRoundBox, C_WALNUT, 0, 0.32, 0.056, 0.034, 0.54, 0.028, timberMat)
    put(win, unitRoundBox, C_WALNUT, 0, 0.31, 0.056, 0.46, 0.034, 0.028, timberMat)
    // 倒角花槽與深土層（窗台花草改用高質感去背卡，徹底告別二十面體豆豆花）
    put(win, unitRoundBox, C_CEDAR, 0, -0.055, 0.125, 0.72, 0.135, 0.19, timberMat)
    put(win, unitRoundBox, C_WALNUT_DARK, 0, 0.006, 0.125, 0.76, 0.034, 0.215, timberMat)
    put(win, unitBox, 0x3b2618, 0, 0.008, 0.125, 0.66, 0.020, 0.145, woodBarkMat)
    const sinA = Math.sin(winAngle)
    const cosA = Math.cos(winAngle)
    for (let f = -2; f <= 2; f++) {
      const lx = f * 0.125
      const lz = 0.128 + (f % 2 === 0 ? 0.012 : -0.010)
      const gx = wx + lx * cosA + lz * sinA
      const gz = wz - lx * sinA + lz * cosA
      const isFlower = f % 2 === 0
      tuftPlacements.push({
        x: gx,
        y: wy + 0.016,
        z: gz,
        sx: isFlower ? 0.21 : 0.18,
        sy: isFlower ? 0.20 : 0.15,
        sz: isFlower ? 0.21 : 0.18,
        yaw: winAngle + f * 0.72,
        isFlower,
        tint: isFlower ? (f === 0 ? 0xfff6f2 : 0xffeef4) : 0xeaf6d8
      })
    }
  }

  // 6c. 屋旁 1 隻鐵箍橡木桶（右後側，桶身套用 atlas3-barrel.webp）＋ 1 個小木箱（左前側，四面斜撐＋atlas3-crate.webp）
  const barrel = frame(shop, 2.04, 0, -0.58)
  const barrelSideProfile: [number, number][] = [
    [0.23, -0.08], [0.24, 0.0], [0.28, 0.27], [0.24, 0.56]
  ]
  const barrelSideGeo = new LatheGeometry(barrelSideProfile.map(([r, y]) => new Vector2(r, y)), 20)
  weldLatheSeamNormals(barrelSideGeo, barrelSideProfile.length, 20)
  barrelSideGeo.getAttribute('uv').applyMatrix3(new Matrix3().makeScale(2, 1))
  applyVerticalTintAO(barrelSideGeo, C_WHITE, -0.04, 0.22, 0.68, 1.0)
  put(barrel, barrelSideGeo, C_WHITE, 0, 0, 0, 1, 1, 1, barrelMat)
  // 橡木桶木頂蓋與內凹桶口（走純木材質避免鐵箍紋拉進頂面）
  put(barrel, unitCylSmooth, C_CEDAR, 0, 0.535, 0, 0.222, 0.024, 0.222, timberMat)
  const barrelLipGeo = new TorusGeometry(0.228, 0.016, 8, 22)
  barrelLipGeo.rotateX(PI / 2)
  put(barrel, barrelLipGeo, C_WALNUT, 0, 0.555, 0, 1, 1, 1, timberMat)
  // 上下兩道立體鍛鐵箍對齊 atlas3-barrel.webp 雙鐵箍位置
  for (const by of [0.10, 0.46]) {
    put(barrel, unitCylSmooth, C_IRON, 0, by, 0, 0.264, 0.042, 0.264, metalMat)
  }

  // 6d. 滿地去背草花簇（取代原 34 叢低模二十面體豆豆花，統一合批進 1 個 InstancedMesh）
  for (let i = 0; i < 34; i++) {
    const ang = 0.24 + hash1(i + 17) * (TAU - 0.48)
    const dist = 1.66 + hash1(i + 83) * 0.56
    const fx = dist * Math.sin(ang)
    const fz = dist * Math.cos(ang)
    // 避開正門小徑、鐵砧木墩＋淬火桶與鍛爐內部
    if (fz > 1.50 && Math.abs(fx) < 0.62) continue
    if (Math.hypot(fx - 1.96, fz - 1.38) < 0.58) continue
    if (Math.hypot(fx - 2.53, fz - 1.46) < 0.38) continue
    if (Math.hypot(fx - 1.78, fz - 0.34) < 0.78) continue
    const isFlower = i % 3 !== 0
    const s = (isFlower ? 0.25 : 0.28) + 0.14 * hash1(i + 5)
    const sy = s * (0.86 + 0.28 * hash1(i + 31))
    const tintPalette = isFlower
      ? [0xffffff, 0xfff4ea, 0xfceef5, 0xf7f9e8]
      : [0xf2fae4, 0xdfefd0, 0xe8f5d8, 0xd4e8c4]
    tuftPlacements.push({
      x: fx,
      y: 0.0,
      z: fz,
      sx: s,
      sy,
      sz: s,
      yaw: hash1(i + 59) * TAU,
      isFlower,
      tint: tintPalette[i % tintPalette.length]
    })
  }

  // 烘焙所有靜態幾何
  assemble(shop, false, 'static')

  const crate = frame(shop, -1.58, 0.22, 1.12)
  crate.rotation.y = -0.32
  // 本體 BoxGeometry 天然六面完整 [0,1]×[0,1] UV，1:1 呈現 atlas3-crate.webp
  put(crate, unitBox, C_WHITE, 0, 0, 0, 0.44, 0.44, 0.44, crateMat)
  // 補齊四面立體直框、上下包框、斜撐木條與角釘（360° 皆立體飽滿）
  for (const s of [-1, 1]) {
    put(crate, unitRoundBox, C_WALNUT, 0, s * 0.195, 0, 0.478, 0.056, 0.478, timberMat)
  }
  for (let face = 0; face < 4; face++) {
    const faceNode = frame(crate, 0, 0, 0)
    faceNode.rotation.y = (face * PI) / 2
    for (const s of [-1, 1]) {
      put(faceNode, unitRoundBox, C_CEDAR, s * 0.198, 0, 0.222, 0.052, 0.34, 0.036, timberMat)
      put(faceNode, unitSphereLow, C_IRON_DARK, s * 0.198, 0.195, 0.244, 0.014, 0.014, 0.010, metalMat)
    }
    const brace = put(faceNode, unitRoundBox, C_CEDAR, 0, 0, 0.226, 0.42, 0.046, 0.026, timberMat)
    brace.rotation.z = face % 2 === 0 ? 0.78 : -0.78
  }

  assemble(crate, false, 'shop_crate')
  const origin = crate.position.clone()
  const maxHp = 3
  const RESPAWN_SEC = 60
  let hp = maxHp
  let respawnAt = 0
  let hitAt = 0
  let popping = false

  const chips = new InstancedMesh(new BoxGeometry(0.065, 0.024, 0.035),
    new MeshStandardMaterial({ color: 0xd99957 }), 8)
  chips.position.copy(origin)
  chips.frustumCulled = false
  chips.visible = false
  instancedMeshes.add(chips)
  const pose = new Group()
  const flash = new Mesh(new IcosahedronGeometry(0.32, 1), new MeshBasicMaterial({
    color: 0xffbf55, transparent: true, blending: AdditiveBlending, depthWrite: false
  }))
  flash.position.copy(origin)
  flash.visible = false
  shop.add(chips, flash)
  ownedGeometries.add(chips.geometry).add(flash.geometry)
  ownedMaterials.add(chips.material).add(flash.material)

  // 掛載去背草花合批 InstancedMesh（1 DC，noShadow: true, noAo: true）
  {
    const tuftGeo = createTuftCardGeometry()
    const count = tuftPlacements.length
    const uvOffsets = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      uvOffsets[i] = tuftPlacements[i].isFlower ? 0.5 : 0.0
    }
    tuftGeo.setAttribute('aUvOffset', new InstancedBufferAttribute(uvOffsets, 1))
    ownedGeometries.add(tuftGeo)

    const tuftInst = new InstancedMesh(tuftGeo, tuftCardMat, count)
    tuftInst.name = 'shop_tuft_cards'
    tuftInst.castShadow = false
    tuftInst.receiveShadow = true
    tuftInst.userData.noShadow = true
    tuftInst.userData.noAo = true

    const mTmp = new Matrix4()
    const pTmp = new Vector3()
    const qTmp = new Quaternion()
    const eTmp = new Euler()
    const sTmp = new Vector3()
    const cTmp = new Color()
    for (let i = 0; i < count; i++) {
      const tp = tuftPlacements[i]
      pTmp.set(tp.x, tp.y, tp.z)
      eTmp.set(0, tp.yaw, 0)
      qTmp.setFromEuler(eTmp)
      sTmp.set(tp.sx, tp.sy, tp.sz)
      mTmp.compose(pTmp, qTmp, sTmp)
      tuftInst.setMatrixAt(i, mTmp)
      cTmp.setHex(tp.tint)
      tuftInst.setColorAt(i, cTmp)
    }
    tuftInst.instanceMatrix.needsUpdate = true
    if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true
    tuftInst.computeBoundingBox()
    tuftInst.computeBoundingSphere()
    instancedMeshes.add(tuftInst)
    shop.add(tuftInst)
  }

  // 掛載接地羽化接觸暗影環合批 Mesh（屋基 + 鍛爐底 + 鐵砧與淬火桶 + 橡木桶與木箱，y = 0.012）
  {
    const sPos: number[] = []
    const sNor: number[] = []
    const sUv: number[] = []
    const sCol: number[] = []
    const sIdx: number[] = []

    const pushShadowRing = (
      cx: number,
      cz: number,
      inRx: number,
      inRz: number,
      outRx: number,
      outRz: number,
      segU: number,
      darkness: number,
      yaw = 0
    ) => {
      const segR = 3
      const stride = segU + 1
      const baseV = sPos.length / 3
      const cosY = Math.cos(yaw)
      const sinY = Math.sin(yaw)
      for (let ir = 0; ir <= segR; ir++) {
        const rt = ir / segR
        const rx = lerp(inRx, outRx, rt)
        const rz = lerp(inRz, outRz, rt)
        const shade = lerp(0.06, 0.22, rt) * darkness
        for (let iu = 0; iu <= segU; iu++) {
          const a = (iu / segU) * TAU
          const lx = Math.cos(a) * rx
          const lz = Math.sin(a) * rz
          const wx = cx + lx * cosY - lz * sinY
          const wz = cz + lx * sinY + lz * cosY
          sPos.push(wx, 0.012, wz)
          sNor.push(0, 1, 0)
          sUv.push(rt, iu / segU)
          sCol.push(shade * 0.92, shade * 0.96, shade * 1.0)
        }
      }
      for (let ir = 0; ir < segR; ir++) {
        const rowA = baseV + ir * stride
        const rowB = rowA + stride
        for (let iu = 0; iu < segU; iu++) {
          const a = rowA + iu
          const b = rowB + iu
          const c = rowB + iu + 1
          const d = rowA + iu + 1
          sIdx.push(a, d, b, b, d, c)
        }
      }
    }

    // 主屋圓基座外緣接觸暗影環
    pushShadowRing(0, 0, 1.50, 1.50, 2.22, 2.22, 40, 1.0)
    // 鍛造爐底部接觸暗影環
    pushShadowRing(1.78, 0.34, 0.56, 0.60, 1.08, 1.14, 24, 1.0, 0.24)
    // 鐵砧木墩與淬火桶底暗影
    pushShadowRing(1.96, 1.38, 0.26, 0.26, 0.56, 0.56, 16, 0.9)
    pushShadowRing(2.53, 1.46, 0.16, 0.16, 0.38, 0.38, 14, 0.85)
    // 橡木桶與小木箱底暗影
    pushShadowRing(2.04, -0.58, 0.20, 0.20, 0.44, 0.44, 14, 0.85)
    pushShadowRing(-1.58, 1.12, 0.22, 0.22, 0.48, 0.48, 14, 0.85)

    const shadowGeo = new BufferGeometry()
    shadowGeo.setAttribute('position', new Float32BufferAttribute(sPos, 3))
    shadowGeo.setAttribute('normal', new Float32BufferAttribute(sNor, 3))
    shadowGeo.setAttribute('uv', new Float32BufferAttribute(sUv, 2))
    shadowGeo.setAttribute('color', new Float32BufferAttribute(sCol, 3))
    shadowGeo.setIndex(sIdx)
    shadowGeo.computeBoundingSphere()
    ownedGeometries.add(shadowGeo)

    const contactShadowMesh = new Mesh(shadowGeo, contactShadowMat)
    contactShadowMesh.name = 'shop_contact_shadow'
    contactShadowMesh.castShadow = false
    contactShadowMesh.receiveShadow = false
    contactShadowMesh.userData.noShadow = true
    contactShadowMesh.userData.noAo = true
    contactShadowMesh.renderOrder = 1
    shop.add(contactShadowMesh)
  }

  // =========================================================================
  // 7. 動態件組裝（爐口 3 顆跳動火焰 + 主大吊牌 + 副小吊牌）
  //    所有動態件嚴格遵守：castShadow = false, userData.noShadow = true, triplanar = false
  // =========================================================================

  // 7a. 爐口 3 片交叉立體火焰卡片（1 DC，AdditiveBlending 手繪暖橘金真火，樞軸設於爐膛炭床上緣）
  const flameAnchor = new Group()
  flameAnchor.name = 'forge_flames_anchor'
  flameAnchor.position.set(1.78, 0, 0.34)
  flameAnchor.rotation.y = 0.24
  shop.add(flameAnchor)

  const flamePivot = new Group()
  flamePivot.name = 'forge_flames_pivot'
  flamePivot.position.set(0, 0.19, 0.636)
  flameAnchor.add(flamePivot)

  const unitFlameCard = new PlaneGeometry(1, 1)
  tempGeometries.add(unitFlameCard)
  const flameCardSpecs: readonly [
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    ry: number,
    rz: number,
    tint: number
  ][] = [
    [-0.12, 0.18, -0.004, 0.34, 0.42, 0.26, 0.10, 0xffead4],
    [0.00, 0.23, 0.002, 0.44, 0.54, 0.0, -0.04, C_WHITE],
    [0.12, 0.18, -0.004, 0.34, 0.42, -0.26, -0.10, 0xffe4c8]
  ]
  for (const [fx, fy, fz, fw, fh, ry, rz, fcol] of flameCardSpecs) {
    const fl = put(flamePivot, unitFlameCard, fcol, fx, fy, fz, fw, fh, 1, flameMat)
    fl.rotation.set(0, ry, rz, 'YXZ')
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

  // 7d. 樞軸貼近門套室內端（含倒角 z = 1.22），讓門扇上拱旋開時避開門套。
  //     嚴禁 triplanar: true，全數採用 doorTimberMat / signMetalMat / windowGlowMat，castShadow = false, userData.noShadow = true
  const doorHingePivot = new Group()
  doorHingePivot.name = 'door_hinge_pivot'
  doorHingePivot.position.set(0.520, 0.128, 1.225)
  shop.add(doorHingePivot)

  const doorCenterX = -doorHingePivot.position.x
  // 含倒角的門底 y = 0.158，比入口壓條高 6mm。
  put(doorHingePivot, doorLeafGeo, C_WALNUT, doorCenterX, 0.040, doorLeafZ, 1, 1, 1, doorTimberMat)

  // 外側（+Z 面）9 條垂直胡桃木拼接門板條
  for (let i = -4; i <= 4; i++) {
    const px = i * 0.116
    const archH = 1.087 + Math.sqrt(doorLeafRadius ** 2 - (Math.abs(px) + 0.052) ** 2)
    put(
      doorHingePivot, unitRoundBox, i % 2 === 0 ? C_CEDAR : C_WALNUT,
      doorCenterX + px, 0.056 + archH * 0.5, 0.068, 0.104, archH - 0.036, 0.024, doorTimberMat
    )
    // 內側（-Z 面）9 條垂直胡桃木拼接門板條
    put(
      doorHingePivot, unitRoundBox, i % 2 === 0 ? C_WALNUT : C_CEDAR,
      doorCenterX + px, 0.056 + archH * 0.5, -0.008, 0.104, archH - 0.036, 0.022, doorTimberMat
    )
  }
  // 內側上下 2 道橫向木條加強筋（寬 1.04m 明確包覆垂直門板條外緣 ±0.516m 杜絕端面共面 Z-fighting）
  put(doorHingePivot, unitRoundBox, C_WALNUT_DARK, doorCenterX, 0.22, -0.018, 1.04, 0.066, 0.020, doorTimberMat)
  put(doorHingePivot, unitRoundBox, C_WALNUT_DARK, doorCenterX, 1.12, -0.018, 1.04, 0.066, 0.020, doorTimberMat)

  // 外側與內側 4 顆黃銅角釘
  for (const side of [-1, 1]) {
    for (const dy of [0.12, 1.12]) {
      put(doorHingePivot, unitSphereLow, C_BRASS, doorCenterX + side * 0.46, dy, 0.088, 0.025, 0.025, 0.020, signMetalMat)
    }
    for (const dy of [0.22, 1.12]) {
      put(doorHingePivot, unitSphereLow, C_BRASS, doorCenterX + side * 0.46, dy, -0.030, 0.022, 0.022, 0.018, signMetalMat)
    }
  }

  // 外側暖金盾形發光窺視窗
  put(doorHingePivot, doorWinFrameGeo, C_BRASS, doorCenterX, 1.08, 0.082, 1.06, 1.06, 1, signMetalMat)
  put(doorHingePivot, doorWinGlowGeo, C_WHITE, doorCenterX, 1.08, 0.104, 0.84, 0.84, 1, windowGlowMat)
  // 內側暖金盾形發光窺視窗（-Z 面）
  put(doorHingePivot, doorWinFrameGeo, C_BRASS, doorCenterX, 1.08, -0.020, 1.04, 1.04, 1, signMetalMat)
  put(doorHingePivot, doorWinGlowGeo, C_WHITE, doorCenterX, 1.08, -0.038, 0.82, 0.82, 1, windowGlowMat)

  // 外側黃銅圓門鎖座與橫握門把（左側鎖端）
  put(doorHingePivot, unitSphere, C_BRASS, doorCenterX - 0.32, 0.72, 0.095, 0.048, 0.048, 0.036, signMetalMat)
  putBeam(doorHingePivot, [doorCenterX - 0.32, 0.72, 0.128], [doorCenterX - 0.46, 0.72, 0.128], 0.018, C_BRASS, signMetalMat)
  put(doorHingePivot, unitSphereLow, C_BRASS, doorCenterX - 0.46, 0.72, 0.128, 0.022, 0.022, 0.022, signMetalMat)
  // 內側黃銅圓門鎖座與橫握門把（-Z 面）
  put(doorHingePivot, unitSphere, C_BRASS, doorCenterX - 0.32, 0.72, -0.030, 0.044, 0.044, 0.032, signMetalMat)
  putBeam(doorHingePivot, [doorCenterX - 0.32, 0.72, -0.060], [doorCenterX - 0.46, 0.72, -0.060], 0.017, C_BRASS, signMetalMat)
  put(doorHingePivot, unitSphereLow, C_BRASS, doorCenterX - 0.46, 0.72, -0.060, 0.021, 0.021, 0.021, signMetalMat)

  // 內側右側（樞軸側）2 組鍛造黃銅鉸鏈片（軸套＋長條葉片＋鉚釘）
  for (const hy of [0.24, 1.06]) {
    put(doorHingePivot, unitCylSmooth, C_BRASS, -0.004, hy, -0.010, 0.018, 0.108, 0.018, signMetalMat)
    put(doorHingePivot, unitRoundBox, C_BRASS, -0.108, hy, -0.024, 0.205, 0.052, 0.016, signMetalMat)
    put(doorHingePivot, unitSphereLow, C_IRON_DARK, -0.062, hy, -0.034, 0.012, 0.012, 0.010, signMetalMat)
    put(doorHingePivot, unitSphereLow, C_IRON_DARK, -0.168, hy, -0.034, 0.012, 0.012, 0.010, signMetalMat)
  }
  assemble(doorHingePivot, true, 'door')

  // =========================================================================
  // 8. 楓之谷立體鐵匠鋪室內 interiorGroup（嚴格 <= 5 DC，預設 visible = false，>10m 0 DC）
  //    材質桶固定為 5 組：plasterMat / stoneCarvedMat / timberMat / metalMat / glowMat
  //    全部 castShadow = false, receiveShadow = false
  // =========================================================================
  const interiorGroup = new Group()
  interiorGroup.name = 'weapon_shop_interior'
  interiorGroup.visible = false
  shop.add(interiorGroup)

  // 8a. 溫暖奶油內壁圓筒（內縮外牆 0.14m，法線朝內，同款精準圓拱門洞＋底部焦糖至頂部蜂蜜奶油垂直 AO 漸層）
  const interiorBellyProfile: [number, number, number, number][] = [
    [1.34, 0.14, 0xc8996c, 0.72],
    [1.34, 0.22, 0xd4a87b, 0.78],
    [1.42, 0.34, 0xe0bc92, 0.85],
    [1.48, 0.58, 0xebd0a8, 0.94],
    [1.47, 0.88, 0xf2dbb7, 0.98],
    [1.45, 1.00, 0xf4dfc0, 1.00],
    [1.42, 1.18, 0xf5e3c6, 1.00],
    [1.35, 1.46, 0xf2dec0, 0.98],
    [1.28, 1.72, 0xe9d0ae, 0.94],
    [1.20, 1.92, 0xdfbe96, 0.88]
  ]
  const sampleInteriorR = (y: number): number => {
    const yc = clamp(y, 0.14, 1.92)
    let hi = 1
    while (hi < interiorBellyProfile.length - 1 && interiorBellyProfile[hi][1] < yc) hi++
    const p0 = interiorBellyProfile[hi - 1]
    const p1 = interiorBellyProfile[hi]
    const t = clamp((yc - p0[1]) / Math.max(1e-6, p1[1] - p0[1]), 0, 1)
    return lerp(p0[0], p1[0], t)
  }
  const interiorWallGeo = createArchedCylinderWallGeometry(interiorBellyProfile, 0.60, 1.28, true, 44, 20)
  put(interiorGroup, interiorWallGeo, C_WHITE, 0, 0, 0, 1, 1, 1, plasterMat)

  // 8b. 原木拼接圓地板（y = 0.145 m, r = 1.48 m，13 條交錯深淺暖木板條，前緣切齊 z <= 1.44 不凸出屋外）
  {
    const plankPalette = [0x9e673d, 0xb37849, 0x8e5934, 0xbc8251, 0xa56d42]
    const plankCount = 13
    const floorR = 1.48
    const plankW = (floorR * 2) / plankCount
    for (let i = 0; i < plankCount; i++) {
      const px = -floorR + (i + 0.5) * plankW
      const chordHalf = Math.sqrt(Math.max(0.01, floorR * floorR - px * px))
      const zMin = -chordHalf
      const zMax = Math.min(chordHalf, 1.44)
      const len = Math.max(0.10, zMax - zMin)
      const zMid = (zMin + zMax) * 0.5
      put(
        interiorGroup,
        unitRoundBox,
        plankPalette[i % plankPalette.length],
        px,
        0.133,
        zMid,
        plankW - 0.008,
        0.024,
        len,
        timberMat
      )
    }
    // 入口內側胡桃木收邊壓條（頂面 y = 0.152，比地板高 7mm）
    put(interiorGroup, unitRoundBox, C_WALNUT_DARK, 0, 0.144, 1.42, 0.88, 0.016, 0.075, timberMat)
  }

  // 8c. 環牆胡桃木腰板（y = 0.15..0.68 m，避開正門洞 |x| < 0.60）＋ 6 根弧形原木壁柱
  {
    const wainscotProfile: [number, number, number, number][] = [
      [1.318, 0.145, C_WALNUT_DARK, 0.78],
      [1.320, 0.22, C_WALNUT, 0.88],
      [1.400, 0.34, C_CEDAR, 0.96],
      [1.458, 0.58, C_CEDAR, 1.00],
      [1.454, 0.68, C_WALNUT_DARK, 0.92]
    ]
    const nRows = wainscotProfile.length
    const segU = 38
    const cols = segU + 1
    const wPos: number[] = []
    const wNor: number[] = []
    const wCol: number[] = []
    const wIdx: number[] = []
    const cTmp = new Color()
    for (let row = 0; row < nRows; row++) {
      const [r, y, hex, ao] = wainscotProfile[row]
      const phiCut = Math.asin(clamp(0.60 / Math.max(1e-6, r), 0, 0.999))
      const invR = 1 / Math.max(1e-6, r)
      cTmp.setHex(hex)
      for (let col = 0; col <= segU; col++) {
        const u = col / segU
        const phi = lerp(phiCut, TAU - phiCut, u)
        const x = col === 0 ? 0.60 : col === segU ? -0.60 : r * Math.sin(phi)
        const z = col === 0 || col === segU ? Math.sqrt(Math.max(0, r * r - 0.60 * 0.60)) : r * Math.cos(phi)
        // 每條垂直木板節奏輕微明暗交替
        const boardShade = col % 2 === 0 ? 1.0 : 0.91
        wPos.push(x, y, z)
        wNor.push(-x * invR, 0, -z * invR)
        wCol.push(cTmp.r * ao * boardShade, cTmp.g * ao * boardShade, cTmp.b * ao * boardShade)
      }
    }
    for (let row = 0; row < nRows - 1; row++) {
      for (let col = 0; col < segU; col++) {
        const a = row * cols + col
        const b = a + 1
        const c = (row + 1) * cols + col + 1
        const d = (row + 1) * cols + col
        wIdx.push(a, c, b, a, d, c)
      }
    }
    const wainscotGeo = new BufferGeometry()
    wainscotGeo.setIndex(wIdx)
    wainscotGeo.setAttribute('position', new Float32BufferAttribute(wPos, 3))
    wainscotGeo.setAttribute('normal', new Float32BufferAttribute(wNor, 3))
    wainscotGeo.setAttribute('color', new Float32BufferAttribute(wCol, 3))
    put(interiorGroup, wainscotGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)

    // 腰板頂壓條與底踢腳線（弧形管條，依管徑收尾於門框柱側面 |x| >= 0.60 杜絕凸入門洞）
    const railTopPhi = Math.asin(clamp(0.625 / 1.442, 0, 0.999))
    const railBotPhi = Math.asin(clamp(0.63 / 1.312, 0, 0.999))
    const railPtsTop: Vector3[] = []
    const railPtsBot: Vector3[] = []
    for (let i = 0; i <= 36; i++) {
      const u = i / 36
      const phiTop = lerp(railTopPhi, TAU - railTopPhi, u)
      const phiBot = lerp(railBotPhi, TAU - railBotPhi, u)
      railPtsTop.push(new Vector3(1.442 * Math.sin(phiTop), 0.685, 1.442 * Math.cos(phiTop)))
      railPtsBot.push(new Vector3(1.312 * Math.sin(phiBot), 0.162, 1.312 * Math.cos(phiBot)))
    }
    const railTopGeo = createTaperedTube(railPtsTop, () => 0.024, 36, 6, false, C_WALNUT_DARK, -10)
    const railBotGeo = createTaperedTube(railPtsBot, () => 0.026, 36, 6, false, C_WALNUT_DARK, -10)
    put(interiorGroup, railTopGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)
    put(interiorGroup, railBotGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)

    // 6 根弧形原木壁柱（精準避開正門、兩扇側窗 -1.72/+2.24 與右壁內壁爐 +1.38）
    const pillarAngles = [-0.68, 0.68, -1.24, 1.84, -2.36, 2.86]
    const pillarYs = [0.15, 0.34, 0.62, 0.96, 1.30, 1.62, 1.90]
    for (const ang of pillarAngles) {
      const s = Math.sin(ang)
      const c = Math.cos(ang)
      const pts = pillarYs.map((py) => {
        const r = sampleInteriorR(py) - 0.030
        return new Vector3(r * s, py, r * c)
      })
      const pillarGeo = createTaperedTube(pts, (t) => lerp(0.056, 0.044, t), 14, 7, false, C_WALNUT, 0.35, 0.78)
      put(interiorGroup, pillarGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)
    }
  }

  // 8d. 挑高至 y = 2.45 m 暖木穹頂天花 ＋ 環牆圈樑 ＋ 8 根放射狀胡桃木椽樑
  {
    const domeProfile: [number, number][] = [
      [0.00, 2.45],
      [0.18, 2.44],
      [0.46, 2.40],
      [0.78, 2.31],
      [1.02, 2.18],
      [1.17, 2.02],
      [1.24, 1.88]
    ]
    const domeGeo = new LatheGeometry(domeProfile.map(([r, y]) => new Vector2(r, y)), 32)
    weldLatheSeamNormals(domeGeo, domeProfile.length, 32)
    applyVerticalTintAO(domeGeo, C_HONEY_WOOD, 1.88, 2.45, 0.74, 1.02)
    put(interiorGroup, domeGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)

    // 環牆頂木圈樑（封合內壁圓筒頂端與穹頂交界）
    const wallPlateGeo = new TorusGeometry(1.205, 0.048, 8, 36)
    wallPlateGeo.rotateX(PI / 2)
    put(interiorGroup, wallPlateGeo, C_WALNUT_DARK, 0, 1.90, 0, 1, 1, 1, timberMat)
    // 穹頂中央收口圓木盤座
    put(interiorGroup, unitCylSmooth, C_WALNUT_DARK, 0, 2.42, 0, 0.24, 0.055, 0.24, timberMat)

    // 8 根放射狀胡桃木椽樑（沿穹頂弧線從牆頂攀升至中央木盤）
    for (let k = 0; k < 8; k++) {
      const ang = (k * TAU) / 8 + PI / 8
      const s = Math.sin(ang)
      const c = Math.cos(ang)
      const ribPts = [
        new Vector3(1.19 * s, 1.90, 1.19 * c),
        new Vector3(1.06 * s, 2.07, 1.06 * c),
        new Vector3(0.84 * s, 2.24, 0.84 * c),
        new Vector3(0.52 * s, 2.36, 0.52 * c),
        new Vector3(0.18 * s, 2.41, 0.18 * c)
      ]
      const ribGeo = createTaperedTube(ribPts, (t) => lerp(0.046, 0.036, t), 12, 6, false, C_WALNUT_DARK, -10)
      put(interiorGroup, ribGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)
    }
  }

  // 8e. 兩扇與外窗同方位角（-1.72, +2.24 rad）之內側暖木拱窗框＋立體窗櫺＋暖金發光拱窗面
  for (const winAngle of [-1.72, 2.24]) {
    const winR = 1.38
    const inWin = frame(interiorGroup, winR * Math.sin(winAngle), 0.88, winR * Math.cos(winAngle))
    inWin.rotation.y = winAngle + PI
    put(inWin, winFrameGeo, C_WALNUT_DARK, 0, 0, 0.015, 0.90, 0.90, 0.90, timberMat)
    put(inWin, winPaneGeo, C_GLOW_GOLD, 0, 0.02, 0.010, 0.88, 0.88, 0.85, glowMat)
    // 立體十字細木窗櫺與內側小窗台木板
    put(inWin, unitRoundBox, C_WALNUT, 0, 0.29, 0.042, 0.030, 0.49, 0.024, timberMat)
    put(inWin, unitRoundBox, C_WALNUT, 0, 0.28, 0.042, 0.42, 0.030, 0.024, timberMat)
    put(inWin, unitRoundBox, C_CEDAR, 0, -0.02, 0.068, 0.64, 0.056, 0.125, timberMat)
  }

  // 8f. 右壁呼應屋外鍛爐之微凸石砌內壁爐拱座＋防燙鐵柵＋餘燼床＋燒紅劍胚（x ∈ [+0.98, +1.38], z ∈ [-0.18, +0.50]）
  {
    const hearth = frame(interiorGroup, 1.20, 0.145, 0.16)
    hearth.rotation.y = -1.42
    // 石砌爐台底板與左右石柱
    put(hearth, unitRoundBox, C_STONE_MID, 0, 0.075, 0.04, 0.74, 0.15, 0.27, stoneCarvedMat)
    for (const s of [-1, 1]) {
      put(hearth, unitRoundBox, C_STONE_WARM, s * 0.28, 0.38, 0.02, 0.16, 0.48, 0.24, stoneCarvedMat)
      put(hearth, unitRoundBox, C_STONE_COOL, s * 0.29, 0.19, 0.03, 0.18, 0.12, 0.26, stoneCarvedMat)
    }
    // 7 塊楔形倒角石拱塊
    for (let i = 0; i < 7; i++) {
      const a0 = (i * PI) / 7 + 0.015
      const a1 = ((i + 1) * PI) / 7 - 0.015
      const rIn = 0.205
      const rOut = i === 3 ? 0.37 : 0.34
      const pts: [number, number][] = [
        [rIn * Math.cos(a0), rIn * Math.sin(a0)],
        [rOut * Math.cos(a0), rOut * Math.sin(a0)],
        [rOut * Math.cos(a1), rOut * Math.sin(a1)],
        [rIn * Math.cos(a1), rIn * Math.sin(a1)]
      ]
      const wGeo = createExtrudedShape(pts, 0.22, 0.010, 2, true)
      put(hearth, wGeo, [C_STONE_WARM, C_STONE_MID, C_STONE_COOL][i % 3], 0, 0.56, 0.02 + (i % 2) * 0.008, 1, 1, 1, stoneCarvedMat)
    }
    // 石砌壁爐層架台與沿內牆弧度斜收的兩段梯形石砌壁爐煙罩（穩埋外牆內側零穿出）
    put(hearth, unitRoundBox, C_STONE_BASE, 0, 0.94, 0.06, 0.78, 0.085, 0.28, stoneCarvedMat)
    const hoodLow = put(hearth, unitRoundBox, C_STONE_WARM, 0, 1.22, 0.07, 0.50, 0.48, 0.20, stoneCarvedMat)
    hoodLow.rotation.x = 0.22
    const hoodTop = put(hearth, unitRoundBox, C_STONE_MID, 0, 1.56, 0.16, 0.36, 0.38, 0.15, stoneCarvedMat)
    hoodTop.rotation.x = 0.26
    // 深灰爐膛背板
    put(hearth, unitBox, 0x2a2022, 0, 0.44, -0.06, 0.44, 0.56, 0.04, stoneCarvedMat)
    // 內壁爐紅橘餘燼床與 5 塊發光炭塊（glowMat）
    put(hearth, unitRoundBox, C_EMBER_DEEP, 0, 0.175, 0.02, 0.40, 0.055, 0.17, glowMat)
    const inEmbers: readonly [number, number, number, number, number][] = [
      [-0.12, 0.21, 0.04, 0.060, C_EMBER_BRIGHT],
      [0.00, 0.22, 0.05, 0.072, 0xff8226],
      [0.12, 0.20, 0.03, 0.058, C_EMBER_BRIGHT],
      [-0.06, 0.20, 0.08, 0.048, 0xff6a1e],
      [0.07, 0.21, 0.07, 0.046, C_EMBER_DEEP]
    ]
    for (let i = 0; i < inEmbers.length; i++) {
      const [ex, ey, ez, er, ecol] = inEmbers[i]
      const cNode = put(hearth, unitRock, ecol, ex, ey, ez, er, er * 0.65, er * 0.8, glowMat)
      cNode.rotation.set(i * 0.6, i * 1.1, i * 0.4)
    }
    // 斜插在餘燼中的燒紅劍胚（熾紅尖刃 glowMat + 暗鐵鍛柄 metalMat）
    const hotBillet = frame(hearth, 0.06, 0.26, 0.07)
    hotBillet.rotation.set(-0.22, 0.18, -0.52)
    put(hotBillet, unitRoundBox, 0xff6e20, 0, -0.06, 0, 0.038, 0.24, 0.012, glowMat)
    put(hotBillet, unitRoundBox, C_IRON_DARK, 0, 0.14, 0, 0.024, 0.20, 0.012, metalMat)

    // 內壁爐防燙鍛鐵柵（3 根橫柵 + 2 根立柱）
    for (const gy of [0.22, 0.30, 0.38]) {
      put(hearth, unitRoundBox, C_IRON, 0, gy, 0.155, 0.48, 0.024, 0.022, metalMat)
    }
    for (const gx of [-0.21, 0.21]) {
      put(hearth, unitCyl, C_IRON_DARK, gx, 0.30, 0.155, 0.015, 0.24, 0.015, metalMat)
    }
  }

  // 8g. 橡木弧形櫃台與兩側儲物區
  {
    const counter = frame(interiorGroup, 0, 0.145, -0.29)
    counter.scale.set(0.86, 1, 0.70)
    // 5 段弧形拼接櫃台主體與厚橡木圓角檯面
    const segSpecs: readonly [x: number, z: number, ry: number, w: number][] = [
      [-0.64, -0.10, 0.34, 0.36],
      [-0.33, -0.02, 0.16, 0.36],
      [0.00, 0.00, 0.00, 0.38],
      [0.33, -0.02, -0.16, 0.36],
      [0.64, -0.10, -0.34, 0.36]
    ]
    for (let i = 0; i < segSpecs.length; i++) {
      const [sx, sz, sry, sw] = segSpecs[i]
      const seg = frame(counter, sx, 0, sz)
      seg.rotation.y = sry
      put(seg, unitRoundBox, i % 2 === 0 ? C_CEDAR : C_WALNUT, 0, 0.41, 0, sw, 0.80, 0.34, timberMat)
      put(seg, unitRoundBox, C_WALNUT_DARK, 0, 0.055, 0.02, sw + 0.02, 0.11, 0.37, timberMat)
      put(seg, unitRoundBox, C_HONEY_WOOD, 0, 0.835, 0.02, sw + 0.05, 0.072, 0.44, timberMat)
      // 前面立體垂直飾條
      put(seg, unitRoundBox, C_WALNUT_DARK, -sw * 0.46, 0.43, 0.172, 0.036, 0.72, 0.024, timberMat)
    }

    // 櫃台左側攤開帳本（深棕書封 + 兩片米白書頁 + 小羽毛筆桿）
    const ledger = frame(counter, -0.32, 0.878, 0.00)
    ledger.rotation.y = 0.22
    put(ledger, unitRoundBox, C_WALNUT_DARK, 0, 0.008, 0, 0.28, 0.016, 0.20, timberMat)
    const pageL = put(ledger, unitBox, 0xf2e4c8, -0.064, 0.020, 0, 0.125, 0.012, 0.175, timberMat)
    pageL.rotation.z = -0.07
    const pageR = put(ledger, unitBox, 0xeee0c0, 0.064, 0.020, 0, 0.125, 0.012, 0.175, timberMat)
    pageR.rotation.z = 0.07
    const quill = put(ledger, unitCyl, 0xe8dec8, 0.16, 0.045, 0.02, 0.007, 0.16, 0.007, timberMat)
    quill.rotation.set(0.18, 0.25, -0.68)

    // 櫃台右側小黃銅油燈（黃銅底座＋燈身＋提環＋暖金發光燈罩 glowMat）
    const oilLamp = frame(counter, 0.48, 0.872, -0.01)
    put(oilLamp, unitCylSmooth, C_BRASS, 0, 0.018, 0, 0.075, 0.036, 0.075, metalMat)
    put(oilLamp, unitCylSmooth, C_BRASS, 0, 0.056, 0, 0.054, 0.046, 0.054, metalMat)
    put(oilLamp, unitSphere, C_GLOW_BULB, 0, 0.132, 0, 0.052, 0.066, 0.052, glowMat)
    put(oilLamp, unitLanternCap, C_BRASS, 0, 0.204, 0, 0.066, 0.042, 0.066, metalMat)
    const lampHandle = put(oilLamp, unitCyl, C_BRASS, 0.065, 0.095, 0, 0.009, 0.11, 0.009, metalMat)
    lampHandle.rotation.z = 0.24

    // 櫃台中央後側 2 捲綁著紅帶的裝備強化卷軸（避開左側帳本與右側油燈）
    {
      const scrolls = frame(counter, -0.07, 0.871, -0.07)
      const scrollSpecs: readonly [number, number, number, number, number][] = [
        [0.00, 0.017, 0.00, 0.34, 0.175],
        [0.02, 0.044, -0.01, -0.18, 0.165]
      ]
      for (const [sx, sy, sz, sry, slen] of scrollSpecs) {
        const sc = frame(scrolls, sx, sy, sz)
        sc.rotation.y = sry
        put(sc, unitCylSmooth, 0xf2e1bc, 0, 0, 0, 0.016, slen, 0.016, timberMat).rotation.z = PI / 2
        for (const end of [-1, 1]) {
          put(sc, unitCylSmooth, 0xceb384, end * (slen * 0.49), 0, 0, 0.012, 0.008, 0.012, timberMat).rotation.z = PI / 2
        }
        // 中央鮮紅絲帶束腰＋小紅蠟封
        put(sc, unitCylSmooth, 0xc4252a, 0, 0, 0, 0.0185, 0.018, 0.0185, timberMat).rotation.z = PI / 2
        put(sc, unitSphereLow, 0xa81b20, 0, 0.016, 0.008, 0.010, 0.007, 0.010, timberMat)
      }
    }

    // 櫃台中央正前方：斜放展示的鑲寶石短劍試用品（附一對深胡桃木迷你托座）
    {
      const sampleDagger = frame(counter, 0.01, 0.871, 0.085)
      sampleDagger.rotation.y = -0.16
      for (const tx of [-0.075, 0.065]) {
        put(sampleDagger, unitRoundBox, C_WALNUT_DARK, tx, 0.016, 0, 0.022, 0.032, 0.042, timberMat)
      }
      const dg = frame(sampleDagger, -0.02, 0.040, 0)
      dg.rotation.set(0.28, 0, -PI / 2 + 0.06)
      put(dg, shortBladeGeo, C_WHITE, 0, 0.005, 0, 0.46, 0.42, 0.65, metalMat)
      put(dg, unitRoundBox, C_BRASS, 0, 0.000, 0, 0.084, 0.018, 0.024, metalMat)
      put(dg, unitRock, 0x48c6ff, 0, 0.000, 0.014, 0.012, 0.014, 0.009, glowMat)
      put(dg, unitCyl, 0x861e24, 0, -0.044, 0, 0.011, 0.078, 0.012, timberMat)
      put(dg, unitSphere, C_BRASS, 0, -0.088, 0, 0.016, 0.016, 0.016, metalMat)
    }

    // 櫃台右側偏中：3 瓶微微發光的紅／藍／綠魔力藥水瓶（glowMat 藥液＋玻璃瓶頸＋暖木塞）
    {
      const potions: readonly [number, number, number, number, number, number][] = [
        [0.21, -0.03, 0xff465a, 0.030, 0.040, 0.015], // 紅色生命藥水（圓肚燒瓶）
        [0.30, 0.02, 0x3ebaff, 0.027, 0.048, 0.013],  // 藍色魔力藥水（高身法瓶）
        [0.24, 0.085, 0x44e67e, 0.024, 0.034, 0.012]  // 綠色敏捷藥水（小圓藥瓶）
      ]
      for (const [px, pz, pcol, bodyR, bodyH, neckR] of potions) {
        const pot = frame(counter, px, 0.871, pz)
        // 底部托墊與發光魔力藥液
        put(pot, unitCylSmooth, 0xd4e6f2, 0, 0.005, 0, bodyR * 0.86, 0.010, bodyR * 0.86, metalMat)
        put(pot, unitSphere, pcol, 0, bodyR * 0.92, 0, bodyR, bodyH * 0.82, bodyR, glowMat)
        // 微亮玻璃瓶頸、玻璃環口與暖木塞子
        const neckBaseY = bodyR * 1.48
        put(pot, unitCylSmooth, 0xd6eaf8, 0, neckBaseY + 0.014, 0, neckR, 0.028, neckR, metalMat)
        put(pot, unitCylSmooth, 0xe8f4fc, 0, neckBaseY + 0.028, 0, neckR * 1.30, 0.008, neckR * 1.30, metalMat)
        put(pot, unitCyl, C_HONEY_WOOD, 0, neckBaseY + 0.038, 0, neckR * 0.88, 0.018, neckR * 0.88, timberMat)
      }
    }

    // 櫃台左端段檯面：鼓鼓的焦茶皮革小錢袋與閃亮金幣堆（避開帳本）
    {
      const coins = frame(counter, -0.60, 0.871, -0.09)
      coins.rotation.y = 0.34
      // 束口小錢袋（圓鼓袋身＋細束頸＋展開袋口＋紅束繩）
      put(coins, unitSphere, 0x6f4024, -0.038, 0.036, -0.012, 0.044, 0.038, 0.042, timberMat)
      put(coins, unitCylSmooth, 0x562f19, -0.038, 0.068, -0.012, 0.020, 0.016, 0.020, timberMat)
      put(coins, unitLanternCap, 0x824c2b, -0.038, 0.082, -0.012, 0.030, 0.018, 0.030, timberMat).rotation.x = PI
      put(coins, unitCylSmooth, 0xb82428, -0.038, 0.066, -0.012, 0.023, 0.007, 0.023, timberMat)
      // 2 疊高低錯落的閃亮金幣柱＋5 枚散落金幣
      put(coins, unitCylSmooth, 0xf2c249, 0.028, 0.018, -0.010, 0.015, 0.036, 0.015, metalMat)
      put(coins, unitCylSmooth, 0xe8b238, 0.056, 0.012, 0.012, 0.015, 0.024, 0.015, metalMat)
      const looseCoins: readonly [number, number][] = [
        [0.016, 0.026], [0.038, 0.038], [0.072, -0.016], [0.004, -0.034], [0.054, -0.036]
      ]
      for (const [lx, lz] of looseCoins) {
        put(coins, unitCylSmooth, 0xf6ca54, lx, 0.003, lz, 0.013, 0.005, 0.013, metalMat)
      }
    }

    // 木箱分置人台兩側，中央保留給鐵匠。
    for (const side of [-1, 1]) {
      const box = frame(interiorGroup, side * 0.90, 0.234, -0.78)
      box.rotation.y = -side * 0.88
      put(box, unitRoundBox, C_CEDAR, 0, 0, 0, 0.175, 0.175, 0.175, timberMat)
      for (const s of [-1, 1]) {
        put(box, unitBox, C_WALNUT_DARK, 0, s * 0.078, 0, 0.19, 0.022, 0.19, timberMat)
      }
      const brace = put(box, unitBox, C_WALNUT, 0, 0, 0.090, 0.165, 0.018, 0.012, timberMat)
      brace.rotation.z = 0.78
    }
  }

  // 8h. 左牆弧武器展區（x ∈ [-1.42, -0.92]）：兩層階梯武器展架（雙手劍/闊劍/彎刀/戰斧）＋兩組壁掛橫樑（反曲長弓/鐵箍圓盾/十字騎士盾）
  {
    const leftRack = frame(interiorGroup, -1.11, 0.145, -0.04)
    leftRack.rotation.y = PI / 2
    // 下層厚木基座＋中層階梯斜槽＋左右立柱與頂橫托樑（高 0.74 剛好止於左窗底緣 y = 0.88 下方不擋窗）
    put(leftRack, unitRoundBox, C_WALNUT_DARK, 0, 0.075, -0.02, 0.84, 0.15, 0.26, timberMat)
    put(leftRack, unitRoundBox, C_CEDAR, 0, 0.24, -0.06, 0.80, 0.18, 0.18, timberMat)
    put(leftRack, unitRoundBox, C_WALNUT, 0, 0.56, -0.10, 0.84, 0.065, 0.09, timberMat)
    for (const sx of [-0.39, 0.39]) {
      put(leftRack, unitRoundBox, C_WALNUT_DARK, sx, 0.38, -0.08, 0.065, 0.74, 0.11, timberMat)
    }

    // (1) 立體騎士雙手劍（複用 greatswordBladeGeo）
    {
      const sw = frame(leftRack, -0.28, 0.16, 0.04)
      sw.rotation.x = -0.14
      put(sw, greatswordBladeGeo, C_WHITE, 0, 0.28, 0, 1.05, 1.12, 1.0, metalMat)
      put(sw, unitRoundBox, C_BRASS, 0, 0.27, 0, 0.24, 0.050, 0.070, metalMat)
      put(sw, unitCyl, 0x264b7c, 0, 0.14, 0, 0.025, 0.24, 0.026, timberMat)
      put(sw, unitSphere, C_BRASS, 0, 0.02, 0, 0.036, 0.036, 0.036, metalMat)
    }
    // (2) 闊劍（複用 knightBladeGeo 加寬）
    {
      const sw = frame(leftRack, -0.09, 0.16, 0.05)
      sw.rotation.x = -0.12
      put(sw, knightBladeGeo, C_WHITE, 0, 0.24, 0, 1.18, 1.00, 1.0, metalMat)
      put(sw, unitRoundBox, C_IRON, 0, 0.23, 0, 0.20, 0.042, 0.064, metalMat)
      put(sw, unitCyl, 0x7c2424, 0, 0.13, 0, 0.024, 0.18, 0.025, timberMat)
      put(sw, unitRock, C_BRASS, 0, 0.035, 0, 0.034, 0.030, 0.034, metalMat)
    }
    // (3) 微彎戰刀（複用 curvedBladeGeo）
    {
      const sc = frame(leftRack, 0.10, 0.16, 0.05)
      sc.rotation.x = -0.12
      put(sc, curvedBladeGeo, C_WHITE, -0.01, 0.24, 0, 0.96, 0.98, 1.0, metalMat)
      put(sc, unitRoundBox, C_BRASS, 0, 0.23, 0, 0.16, 0.034, 0.060, metalMat)
      put(sc, unitCyl, 0x5c341d, 0, 0.14, 0, 0.022, 0.16, 0.024, timberMat)
      put(sc, unitSphereLow, C_BRASS, 0, 0.055, 0, 0.030, 0.026, 0.030, metalMat)
    }
    // (4) 單刃月牙戰斧（複用 axeHeadGeo / axeEdgeGeo）
    {
      const ax = frame(leftRack, 0.29, 0.56, 0.04)
      ax.rotation.set(-0.12, 0, 0.08)
      put(ax, unitCyl, C_CEDAR, 0, -0.06, 0, 0.026, 0.86, 0.026, timberMat)
      put(ax, axeHeadGeo, C_ANVIL_BODY, 0.04, 0.02, 0, 0.58, 0.58, 0.56, metalMat)
      put(ax, axeEdgeGeo, 0xdbe6f2, 0.04, 0.02, 0, 0.58, 0.58, 0.56, metalMat)
    }

    // 左前壁掛木橫樑（避開左窗 -1.72 rad，掛於 -1.14 rad）：反曲長弓 ＋ 鐵箍圓盾
    {
      const ang = -1.14
      const wallBeam = frame(interiorGroup, 1.30 * Math.sin(ang), 1.30, 1.30 * Math.cos(ang))
      wallBeam.rotation.y = ang + PI
      put(wallBeam, unitRoundBox, C_WALNUT_DARK, 0, 0, 0.02, 0.68, 0.068, 0.058, timberMat)
      for (const px of [-0.22, 0.18]) {
        put(wallBeam, unitCyl, C_IRON, px, 0.005, 0.065, 0.014, 0.06, 0.014, metalMat).rotation.x = PI / 2
      }
      // 反曲長弓（優雅 S 弧弓臂＋弓弦）
      const bow = frame(wallBeam, -0.20, -0.08, 0.08)
      bow.rotation.z = 0.24
      const bowPts = [
        new Vector3(-0.08, 0.36, 0),
        new Vector3(0.05, 0.24, 0),
        new Vector3(0.11, 0.08, 0),
        new Vector3(0.09, 0.00, 0),
        new Vector3(0.11, -0.08, 0),
        new Vector3(0.05, -0.24, 0),
        new Vector3(-0.08, -0.36, 0)
      ]
      const bowGeo = createTaperedTube(bowPts, (t) => lerp(0.010, 0.020, Math.sin(t * PI)), 18, 6, false, C_HONEY_WOOD, -10)
      put(bow, bowGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)
      put(bow, unitCyl, C_WALNUT_DARK, 0.092, 0, 0, 0.024, 0.11, 0.024, timberMat)
      putBeam(bow, [-0.075, 0.35, 0], [-0.075, -0.35, 0], 0.005, 0xeadec8, timberMat)

      // 鐵箍圓盾（胡桃木圓盤＋鍛鐵外箍＋黃銅盾臍＋8 鉚釘）
      const roundShield = frame(wallBeam, 0.16, -0.06, 0.078)
      put(roundShield, unitCylSmooth, C_CEDAR, 0, 0, 0, 0.21, 0.036, 0.21, timberMat).rotation.x = PI / 2
      const rimTorus = new TorusGeometry(0.21, 0.018, 7, 22)
      put(roundShield, rimTorus, C_IRON, 0, 0, 0.005, 1, 1, 1, metalMat)
      put(roundShield, unitSphere, C_BRASS, 0, 0, 0.022, 0.055, 0.055, 0.028, metalMat)
      for (let r = 0; r < 8; r++) {
        const ra = (r * TAU) / 8
        put(roundShield, unitSphereLow, C_ANVIL_TOP, 0.175 * Math.cos(ra), 0.175 * Math.sin(ra), 0.022, 0.012, 0.012, 0.010, metalMat)
      }
    }

    // 左後壁掛木橫樑（避開左窗 -1.72 rad，掛於 -2.26 rad）：十字騎士盾
    {
      const ang = -2.26
      const wallBeamB = frame(interiorGroup, 1.30 * Math.sin(ang), 1.30, 1.30 * Math.cos(ang))
      wallBeamB.rotation.y = ang + PI
      put(wallBeamB, unitRoundBox, C_WALNUT_DARK, 0, 0, 0.02, 0.50, 0.066, 0.058, timberMat)
      const kShield = frame(wallBeamB, 0, -0.06, 0.075)
      put(kShield, shieldBackGeo, C_IRON_DARK, 0, 0, 0, 0.52, 0.52, 0.65, metalMat)
      put(kShield, shieldRimGeo, 0x7d2922, 0, 0, 0.028, 0.46, 0.46, 0.65, timberMat)
      // 高亮黃銅十字騎士徽章
      put(kShield, unitRoundBox, C_BRASS, 0, 0.02, 0.052, 0.058, 0.36, 0.018, metalMat)
      put(kShield, unitRoundBox, C_BRASS, 0, 0.06, 0.052, 0.28, 0.058, 0.018, metalMat)
      put(kShield, unitSphere, C_ANVIL_TOP, 0, 0.06, 0.064, 0.032, 0.032, 0.018, metalMat)
    }
  }

  // 8i. 右牆弧鍛造工作桌（x ∈ [+0.92, +1.42], z ∈ [-0.66, -0.02]，含迷你鐵砧、火鉗、打鐵錘與紅熱劍胚）
  {
    const bench = frame(interiorGroup, 1.07, 0.145, -0.34)
    bench.rotation.y = -PI / 2 - 0.24
    // 四隻粗壯方木桌腳＋下層置物隔板＋厚實橡木桌面（桌頂世界 y = 0.905 m）
    put(bench, unitRoundBox, C_HONEY_WOOD, 0, 0.725, 0, 0.64, 0.070, 0.38, timberMat)
    put(bench, unitRoundBox, C_CEDAR, 0, 0.22, 0, 0.54, 0.038, 0.30, timberMat)
    for (const lx of [-0.25, 0.25]) {
      for (const lz of [-0.13, 0.13]) {
        put(bench, unitRoundBox, C_WALNUT_DARK, lx, 0.36, lz, 0.068, 0.72, 0.068, timberMat)
      }
    }
    // 迷你鍛鐵鐵砧（複用 anvilBodyGeo 縮小版，配拋光銀頂面）
    const miniAnvil = frame(bench, 0.10, 0.76, 0.01)
    miniAnvil.rotation.y = 0.18
    put(miniAnvil, anvilBodyGeo, C_ANVIL_BODY, 0, 0, 0, 0.44, 0.44, 0.44, metalMat)
    put(miniAnvil, unitRoundBox, C_ANVIL_TOP, 0.035, 0.178, 0, 0.26, 0.020, 0.115, metalMat)

    // 迷你鐵砧頂面的紅熱劍胚（熾熱橘紅前刃 glowMat + 暗鐵鍛尾 metalMat）
    const anvilBillet = frame(miniAnvil, 0.02, 0.196, 0.0)
    anvilBillet.rotation.y = 0.35
    put(anvilBillet, unitRoundBox, 0xff6b1e, -0.06, 0, 0, 0.18, 0.014, 0.040, glowMat)
    put(anvilBillet, unitRoundBox, C_IRON_DARK, 0.08, 0, 0, 0.12, 0.014, 0.026, metalMat)

    // 交叉鍛鐵火鉗（置於桌面左側）
    const tongs = frame(bench, -0.18, 0.772, 0.03)
    tongs.rotation.y = -0.45
    for (const s of [-1, 1]) {
      const arm = put(tongs, unitCyl, C_IRON, 0, 0, s * 0.014, 0.009, 0.34, 0.009, metalMat)
      arm.rotation.set(0, s * 0.16, PI / 2)
    }
    put(tongs, unitSphereLow, C_ANVIL_TOP, 0.05, 0.006, 0, 0.016, 0.014, 0.016, metalMat)

    // 桌上打鐵錘（雪松木柄＋鍛鐵雙頭）
    const bHammer = frame(bench, -0.08, 0.780, -0.09)
    bHammer.rotation.y = 0.62
    put(bHammer, unitCyl, C_CEDAR, 0, 0, 0, 0.016, 0.26, 0.016, timberMat).rotation.z = PI / 2
    put(bHammer, unitRoundBox, C_IRON, 0.10, 0.006, 0, 0.072, 0.054, 0.054, metalMat)
    put(bHammer, unitRoundBox, C_ANVIL_TOP, 0.136, 0.006, 0, 0.016, 0.048, 0.048, metalMat)

    // 鍛造桌下層隔板（y = 0.239）：一整排 5 支待淬火鍛鐵劍胚＋2 顆備用戰斧頭＋4 塊立體原礦石塊
    for (let i = 0; i < 5; i++) {
      const bx = -0.20 + i * 0.046
      const billet = frame(bench, bx, 0.246, -0.005 + (i % 2) * 0.008)
      put(billet, unitBox, i % 2 === 0 ? C_IRON : C_ANVIL_BODY, 0, 0, -0.022, 0.028, 0.012, 0.155, metalMat)
      put(billet, unitBox, C_IRON_DARK, 0, 0, 0.078, 0.014, 0.011, 0.068, metalMat)
      put(billet, unitBox, C_ANVIL_TOP, 0, 0, -0.104, 0.018, 0.010, 0.026, metalMat)
    }
    for (const [ax, az, ary] of [[0.075, -0.055, 0.42], [0.090, 0.062, -0.58]] as const) {
      const spareAxe = frame(bench, ax, 0.252, az)
      spareAxe.rotation.set(PI / 2, 0, ary)
      put(spareAxe, axeHeadGeo, C_ANVIL_BODY, 0, 0, 0, 0.23, 0.23, 0.26, metalMat)
      put(spareAxe, axeEdgeGeo, 0xdce6f2, 0, 0, 0, 0.23, 0.23, 0.26, metalMat)
    }
    const oreSpecs: readonly [number, number, number, number, number, number][] = [
      [0.195, 0.268, -0.055, 0.042, C_STONE_COOL, C_BRASS],
      [0.215, 0.264, 0.032, 0.038, C_STONE_MID, C_ANVIL_TOP],
      [0.168, 0.258, 0.075, 0.032, C_STONE_WARM, C_BRASS],
      [0.198, 0.304, -0.012, 0.030, C_STONE_COOL, 0xd4a450]
    ]
    for (let i = 0; i < oreSpecs.length; i++) {
      const [ox, oy, oz, orad, rockCol, veinCol] = oreSpecs[i]
      const rock = put(bench, unitRock, rockCol, ox, oy, oz, orad, orad * 0.78, orad * 0.90, stoneCarvedMat)
      rock.rotation.set(i * 0.7, i * 1.1, i * 0.5)
      const vein = put(bench, unitRock, veinCol, ox - orad * 0.32, oy + orad * 0.22, oz + orad * 0.25, orad * 0.38, orad * 0.34, orad * 0.36, metalMat)
      vein.rotation.set(i * 0.4, i * 0.9, 0.3)
    }
  }

  // 8j. 穹頂中央鍛鐵輪形吊燈架（Wheel Chandelier）＋ 4 顆暖金發光燈球（不貼任何室內假黃貼紙）
  {
    const chand = frame(interiorGroup, 0, 2.02, 0)
    // 中央鍛鐵懸吊桿與鏈環（上接穹頂頂盤 y = 2.43）
    put(chand, unitCyl, C_IRON_DARK, 0, 0.22, 0, 0.018, 0.38, 0.018, metalMat)
    put(chand, unitSphere, C_IRON, 0, 0.26, 0, 0.044, 0.036, 0.044, metalMat)
    // 鍛鐵輪形大環
    const wheelGeo = new TorusGeometry(0.42, 0.024, 8, 28)
    wheelGeo.rotateX(PI / 2)
    put(chand, wheelGeo, C_IRON_DARK, 0, 0, 0, 1, 1, 1, metalMat)
    // 4 根放射斜吊條＋4 盞外緣鍛鐵燈托碟＋4 顆暖金發光燈球
    for (let k = 0; k < 4; k++) {
      const a = (k * PI) / 2 + PI / 4
      const lx = 0.42 * Math.cos(a)
      const lz = 0.42 * Math.sin(a)
      putBeam(chand, [0, 0.26, 0], [lx, 0.01, lz], 0.012, C_IRON, metalMat)
      put(chand, unitCylSmooth, C_IRON, lx, 0.024, lz, 0.068, 0.018, 0.068, metalMat)
      put(chand, unitSphere, C_GLOW_BULB, lx, 0.088, lz, 0.066, 0.072, 0.066, glowMat)
      put(chand, unitLanternCap, C_BRASS, lx, 0.156, lz, 0.062, 0.036, 0.062, metalMat)
    }
  }

  // 8k. 正後方「鎮店傳奇神兵 & 巨型聖盾壁掛主牆」（進門第一眼正對 ang ≈ π，y ∈ [1.08, 1.84]，順內牆弧坡內傾 0 穿牆）
  {
    const wallMount = (ang: number, y: number, inset: number, tiltX = 0.26): Group => {
      const r = sampleInteriorR(y) - inset
      const g = frame(interiorGroup, r * Math.sin(ang), y, r * Math.cos(ang))
      g.rotation.order = 'YXZ'
      g.rotation.set(tiltX, ang + PI, 0)
      return g
    }

    // 寬幅深色胡桃木弧形展示背板（5 段沿內牆圓弧曲率拼接，橫跨 ~1.18 m）＋ 黃銅鉚釘與上下收邊條
    const panelAngles = [PI - 0.40, PI - 0.20, PI, PI + 0.20, PI + 0.40]
    for (let i = 0; i < panelAngles.length; i++) {
      const ang = panelAngles[i]
      const isCenter = i === 2
      const panelH = isCenter ? 0.66 : i === 1 || i === 3 ? 0.60 : 0.54
      const panel = wallMount(ang, 1.47, 0.072, 0.26)
      put(panel, unitRoundBox, i % 2 === 0 ? C_WALNUT_DARK : C_WALNUT, 0, 0, 0, 0.245, panelH, 0.026, timberMat)
      put(panel, unitRoundBox, C_WALNUT_DARK, 0, panelH * 0.5 - 0.018, 0.014, 0.252, 0.034, 0.024, timberMat)
      put(panel, unitRoundBox, C_WALNUT_DARK, 0, -panelH * 0.5 + 0.018, 0.014, 0.252, 0.034, 0.024, timberMat)
      for (const rx of [-0.095, 0.095]) {
        put(panel, unitSphereLow, C_BRASS, rx, panelH * 0.5 - 0.018, 0.028, 0.010, 0.010, 0.008, metalMat)
        put(panel, unitSphereLow, C_BRASS, rx, -panelH * 0.5 + 0.018, 0.028, 0.010, 0.010, 0.008, metalMat)
      }
      if (isCenter) {
        // 中央盾冠頂飾弧頂與黃銅寶頂
        put(panel, unitRoundBox, C_WALNUT_DARK, 0, panelH * 0.5 + 0.018, 0.006, 0.16, 0.042, 0.026, timberMat)
        put(panel, unitSphere, C_BRASS, 0, panelH * 0.5 + 0.048, 0.014, 0.022, 0.020, 0.018, metalMat)
      }
    }

    // 中央最耀眼主角：巨型紅金鳶尾聖騎士盾牌 ＋ 背後斜交叉兩把黃金十字雙手傳奇巨劍 ＋ 魔力藍金發光寶石徽章
    {
      const centerpiece = wallMount(PI, 1.49, 0.098, 0.26)
      // 背後鍛鐵雙壁掛托釘
      for (const hx of [-0.14, 0.14]) {
        put(centerpiece, unitCyl, C_IRON, hx, 0.10, -0.006, 0.012, 0.042, 0.012, metalMat).rotation.x = PI / 2
      }

      // 背後斜交叉兩把黃金十字雙手傳奇巨劍（深度錯開 0.024 m 防互穿）
      const heroBladeGeo = createSwordBladeGeometry(0.046, 0.49, 0.014, 0.66)
      const crossSwords: readonly [number, number, number][] = [
        [-0.64, 0.014, 0x7e1e24],
        [0.64, 0.036, 0x1e407a]
      ]
      for (const [rz, zOff, gripCol] of crossSwords) {
        const sw = frame(centerpiece, 0, -0.01, zOff)
        sw.rotation.z = rz
        put(sw, heroBladeGeo, C_WHITE, 0, -0.14, 0, 1, 1, 1, metalMat)
        // 羽翼形黃金十字劍格
        put(sw, unitRoundBox, C_BRASS, 0, -0.148, 0, 0.22, 0.036, 0.040, metalMat)
        for (const ws of [-1, 1]) {
          const wing = put(sw, unitRoundBox, C_BRASS, ws * 0.11, -0.135, 0, 0.042, 0.044, 0.034, metalMat)
          wing.rotation.z = ws * 0.30
        }
        put(sw, unitSphere, C_BRASS, 0, -0.148, 0.018, 0.020, 0.020, 0.014, metalMat)
        // 雙手纏皮長柄＋三道金箍環＋六角黃金劍首
        put(sw, unitCyl, gripCol, 0, -0.258, 0, 0.018, 0.195, 0.019, timberMat)
        for (let g = 0; g < 3; g++) {
          put(sw, unitCyl, C_BRASS, 0, -0.205 - g * 0.052, 0, 0.021, 0.012, 0.022, metalMat)
        }
        put(sw, unitRock, C_BRASS, 0, -0.370, 0, 0.030, 0.028, 0.026, metalMat)
      }

      // 巨型紅金鳶尾聖騎士盾牌（置於交叉巨劍正前方）
      const palShield = frame(centerpiece, 0, 0.005, 0.068)
      put(palShield, shieldBackGeo, 0xdca846, 0, 0, 0, 0.50, 0.52, 0.62, metalMat)
      put(palShield, shieldRimGeo, 0x8e1d22, 0, 0, 0.026, 0.435, 0.455, 0.60, timberMat)
      // 黃金十字骨架與立體鳶尾花（Fleur-de-lis）浮雕
      put(palShield, unitBox, C_BRASS, 0, 0.005, 0.046, 0.042, 0.39, 0.014, metalMat)
      put(palShield, unitBox, C_BRASS, 0, 0.045, 0.046, 0.30, 0.042, 0.014, metalMat)
      // 鳶尾花上方主瓣＋左右外捲對稱花瓣＋束腰金環＋下三葉
      put(palShield, unitLanternCap, 0xf2c85c, 0, 0.135, 0.054, 0.034, 0.095, 0.018, metalMat)
      for (const fs of [-1, 1]) {
        const petal = put(palShield, unitSphere, 0xf2c85c, fs * 0.056, 0.105, 0.052, 0.022, 0.052, 0.014, metalMat)
        petal.rotation.z = -fs * 0.52
        const curl = put(palShield, unitSphereLow, 0xe8b948, fs * 0.072, 0.072, 0.052, 0.016, 0.020, 0.012, metalMat)
        curl.rotation.z = fs * 0.4
      }
      put(palShield, unitBox, 0xf2c85c, 0, 0.078, 0.056, 0.088, 0.018, 0.014, metalMat)
      // 盾緣 8 顆拋光銀鋼鉚釘
      const pRivets: readonly [number, number][] = [
        [0, 0.25], [0.20, 0.18], [-0.20, 0.18], [0.19, -0.04], [-0.19, -0.04],
        [0.13, -0.16], [-0.13, -0.16], [0, -0.255]
      ]
      for (const [rx, ry] of pRivets) {
        put(palShield, unitSphereLow, 0xe4eef8, rx, ry, 0.046, 0.011, 0.011, 0.009, metalMat)
      }
      // 正中央魔力藍／金寶石徽章（glowMat）
      put(palShield, unitCylSmooth, C_BRASS, 0, 0.035, 0.054, 0.048, 0.016, 0.048, metalMat).rotation.x = PI / 2
      put(palShield, unitCylSmooth, 0xffe68a, 0, 0.035, 0.062, 0.038, 0.010, 0.038, glowMat).rotation.x = PI / 2
      put(palShield, unitRock, 0x42c2ff, 0, 0.035, 0.070, 0.028, 0.034, 0.018, glowMat)
    }

    // 左內側壁掛（ang = -2.86）：雙面重戰斧（對稱雙月牙刃＋鐵箍長柄＋黃銅斧脊尖錐）
    {
      const bAxe = wallMount(-2.86, 1.53, 0.100, 0.26)
      put(bAxe, unitCyl, C_IRON, 0, 0.11, -0.006, 0.011, 0.038, 0.011, metalMat).rotation.x = PI / 2
      const ax = frame(bAxe, 0, 0, 0.022)
      ax.rotation.z = 0.09
      put(ax, unitCyl, C_CEDAR, 0, -0.02, 0, 0.017, 0.56, 0.017, timberMat)
      for (const hy of [-0.25, -0.04, 0.16]) {
        put(ax, unitCyl, C_IRON, 0, hy, 0, 0.021, 0.026, 0.021, metalMat)
      }
      put(ax, unitLanternCap, C_BRASS, 0, 0.285, 0, 0.020, 0.075, 0.020, metalMat)
      for (const side of [-1, 1]) {
        put(ax, axeHeadGeo, C_ANVIL_BODY, side * 0.018, -0.09, 0, side * 0.38, 0.38, 0.38, metalMat)
        put(ax, axeEdgeGeo, 0xe2ecf6, side * 0.018, -0.09, 0, side * 0.38, 0.38, 0.38, metalMat)
      }
      put(ax, unitSphere, C_BRASS, 0, 0.125, 0.018, 0.024, 0.024, 0.016, metalMat)
    }

    // 左外側壁掛（ang = -2.64）：閃耀藍寶石頂端法師神杖（glowMat 魔力水晶球＋黃金四爪托冠）
    {
      const staff = wallMount(-2.64, 1.50, 0.100, 0.26)
      put(staff, unitCyl, C_IRON, 0, 0.08, -0.006, 0.011, 0.038, 0.011, metalMat).rotation.x = PI / 2
      const st = frame(staff, 0, 0, 0.022)
      st.rotation.z = -0.06
      put(st, unitCyl, C_WALNUT, 0, -0.05, 0, 0.014, 0.50, 0.014, timberMat)
      for (const ry of [-0.26, -0.10, 0.06, 0.18]) {
        put(st, unitCylSmooth, C_BRASS, 0, ry, 0, 0.018, 0.018, 0.018, metalMat)
      }
      // 頂端黃金新月托冠與四爪魔力抓座
      const crownGeo = new TorusGeometry(0.052, 0.008, 6, 16, PI * 1.35)
      const cr = put(st, crownGeo, C_BRASS, 0, 0.235, 0, 1, 1, 1, metalMat)
      cr.rotation.z = -PI * 0.675
      for (let c = 0; c < 4; c++) {
        const ca = (c * PI) / 2 + PI / 4
        putBeam(
          st,
          [0.016 * Math.cos(ca), 0.195, 0.016 * Math.sin(ca)],
          [0.044 * Math.cos(ca), 0.248, 0.044 * Math.sin(ca)],
          0.006,
          C_BRASS,
          metalMat
        )
      }
      // 魔力藍寶石水晶球＋頂端小星晶（glowMat）
      put(st, unitSphere, 0x46c8ff, 0, 0.242, 0, 0.038, 0.042, 0.038, glowMat)
      put(st, unitRock, 0xa8ecff, 0, 0.298, 0, 0.014, 0.022, 0.014, glowMat)
    }

    // 右內側壁掛（ang = +2.86）：黃金長柄戰戟／長槍（槍頭＋黃金月牙戟刃＋破甲鉤刺＋紅槍纓）
    {
      const halberd = wallMount(2.86, 1.53, 0.100, 0.26)
      put(halberd, unitCyl, C_IRON, 0, 0.11, -0.006, 0.011, 0.038, 0.011, metalMat).rotation.x = PI / 2
      const hb = frame(halberd, 0, 0, 0.022)
      hb.rotation.z = -0.09
      put(hb, unitCyl, C_WALNUT_DARK, 0, -0.05, 0, 0.014, 0.54, 0.014, timberMat)
      put(hb, unitCylSmooth, C_BRASS, 0, 0.175, 0, 0.020, 0.055, 0.020, metalMat)
      // 銳利長槍矛尖
      put(hb, knightBladeGeo, C_WHITE, 0, 0.195, 0, 0.50, 0.30, 0.65, metalMat)
      // 左側黃金月牙戰戟斧刃＋右側破甲鉤刺
      put(hb, axeHeadGeo, C_BRASS, -0.015, -0.03, 0, 0.30, 0.30, 0.35, metalMat)
      const spike = put(hb, unitLanternCap, C_BRASS, 0.052, 0.148, 0, 0.014, 0.088, 0.014, metalMat)
      spike.rotation.z = -PI / 2 - 0.15
      // 鮮紅流蘇槍纓
      put(hb, unitLanternCap, 0xc42228, 0, 0.132, 0, 0.028, 0.056, 0.028, timberMat)
      put(hb, unitCylSmooth, C_BRASS, 0, -0.31, 0, 0.017, 0.042, 0.017, metalMat)
    }

    // 右外側壁掛（ang = +2.64）：銀鋼流星錘（鐵箍木柄＋鍛鐵護手＋銀鐵鏈環＋10 刺流星錘球）
    {
      const flail = wallMount(2.64, 1.50, 0.100, 0.26)
      put(flail, unitCyl, C_IRON, 0, 0.08, -0.006, 0.011, 0.038, 0.011, metalMat).rotation.x = PI / 2
      const fl = frame(flail, 0, 0, 0.024)
      fl.rotation.z = 0.06
      // 握柄朝上懸掛、鐵鏈與帶刺流星錘球自然垂墜於下方
      put(fl, unitCyl, C_WALNUT, 0, 0.125, 0, 0.016, 0.26, 0.016, timberMat)
      put(fl, unitCylSmooth, C_IRON, 0, 0.005, 0, 0.026, 0.022, 0.026, metalMat)
      put(fl, unitSphere, C_BRASS, 0, 0.262, 0, 0.024, 0.022, 0.024, metalMat)
      const flailLinkGeo = new TorusGeometry(0.013, 0.004, 5, 10)
      for (let k = 0; k < 5; k++) {
        const lnk = put(fl, flailLinkGeo, 0xa8b8c8, 0, -0.022 - k * 0.024, 0, 0.9, 1.15, 0.9, metalMat)
        lnk.rotation.y = k % 2 === 0 ? 0.1 : PI / 2 + 0.1
      }
      // 銀鋼流星錘球＋10 根放射狀尖刺
      const ball = frame(fl, 0, -0.185, 0)
      put(ball, unitSphere, 0xcbd6e2, 0, 0, 0, 0.052, 0.052, 0.052, metalMat)
      const spikeDirs: readonly [number, number, number][] = [
        [1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
        [0.7, 0.7, 0], [-0.7, 0.7, 0], [0.7, -0.7, 0], [-0.7, -0.7, 0], [0, 0.65, 0.75]
      ]
      for (const [dx, dy, dz] of spikeDirs) {
        const vDir = new Vector3(dx, dy, dz).normalize()
        const sp = put(ball, unitLanternCap, 0xe8f0f8, vDir.x * 0.064, vDir.y * 0.064, vDir.z * 0.064, 0.013, 0.036, 0.013, metalMat)
        sp.quaternion.setFromUnitVectors(UP, vDir)
      }
    }

    // 下方一排 5 把造型各異的精緻短劍與雕花匕首（集中於兩座鎧甲人台之間的視線走廊 y = 1.15）
    {
      const railAngles = [PI - 0.18, PI, PI + 0.18]
      for (const ra of railAngles) {
        const rail = wallMount(ra, 1.21, 0.090, 0.24)
        put(rail, unitBox, C_WALNUT_DARK, 0, 0, 0, 0.245, 0.034, 0.030, timberMat)
      }
      const daggerSpecs: readonly [
        ang: number,
        kind: 'curved' | 'ruby' | 'rapier' | 'heavy' | 'ceremonial',
        gripCol: number,
        guardCol: number
      ][] = [
        [PI - 0.21, 'curved', 0x2a7644, C_BRASS],
        [PI - 0.105, 'ruby', 0x8c1e24, C_BRASS],
        [PI, 'rapier', 0x244c8a, 0xdce6f2],
        [PI + 0.105, 'heavy', 0x5c361d, C_IRON],
        [PI + 0.21, 'ceremonial', 0xe8dec4, 0xf0c250]
      ]
      for (const [da, kind, gripCol, guardCol] of daggerSpecs) {
        const dm = wallMount(da, 1.15, 0.104, 0.24)
        put(dm, unitCyl, C_IRON, 0, 0.056, -0.004, 0.006, 0.026, 0.006, metalMat).rotation.x = PI / 2
        const dg = frame(dm, 0, 0.035, 0.014)
        dg.rotation.z = PI // 刀尖朝下整齊懸掛
        if (kind === 'curved') {
          put(dg, curvedBladeGeo, C_WHITE, -0.004, 0.005, 0, 0.36, 0.33, 0.65, metalMat)
          put(dg, unitBox, guardCol, 0, 0.000, 0, 0.068, 0.014, 0.020, metalMat)
        } else if (kind === 'ruby') {
          put(dg, shortBladeGeo, C_WHITE, 0, 0.005, 0, 0.44, 0.42, 0.65, metalMat)
          put(dg, unitBox, guardCol, 0, 0.000, 0, 0.082, 0.016, 0.022, metalMat)
          put(dg, unitRock, 0xff4656, 0, -0.082, 0.004, 0.013, 0.015, 0.011, glowMat)
        } else if (kind === 'rapier') {
          put(dg, knightBladeGeo, C_WHITE, 0, 0.005, 0, 0.36, 0.36, 0.60, metalMat)
          const basketGeo = new TorusGeometry(0.026, 0.005, 5, 12, PI)
          put(dg, basketGeo, guardCol, 0, -0.006, 0.004, 1, 1, 1, metalMat)
          put(dg, unitBox, guardCol, 0, 0.000, 0, 0.072, 0.012, 0.018, metalMat)
        } else if (kind === 'heavy') {
          put(dg, greatswordBladeGeo, C_WHITE, 0, 0.005, 0, 0.36, 0.30, 0.65, metalMat)
          put(dg, unitBox, guardCol, 0, 0.000, 0, 0.076, 0.020, 0.024, metalMat)
        } else {
          put(dg, shortBladeGeo, C_WHITE, 0, 0.005, 0, 0.40, 0.44, 0.65, metalMat)
          put(dg, unitBox, guardCol, 0, 0.000, 0, 0.088, 0.016, 0.022, metalMat)
          for (const ws of [-1, 1]) {
            put(dg, unitSphereLow, guardCol, ws * 0.046, 0.008, 0, 0.010, 0.010, 0.010, metalMat)
          }
        }
        put(dg, unitCyl, gripCol, 0, -0.040, 0, 0.010, 0.072, 0.011, timberMat)
        if (kind !== 'ruby') {
          put(dg, unitSphereLow, guardCol, 0, -0.080, 0, 0.014, 0.014, 0.014, metalMat)
        }
      }
    }
  }

  // 8l. 2 座「立體全身防具鎧甲人台（Armor Stands）」（設於櫃台後方左右兩側安全角落，避開窗戶、櫃台與玩家走道）
  {
    const buildStandBase = (root: Group): void => {
      // 十字交錯厚胡桃木底座（臂長 0.145 m，精準留出牆距與櫃台距）＋黃銅軸箍＋實木立柱＋肩部水平木橫樑
      put(root, unitBox, C_WALNUT_DARK, 0, 0.022, 0, 0.145, 0.042, 0.042, timberMat)
      put(root, unitBox, C_WALNUT_DARK, 0, 0.022, 0, 0.042, 0.042, 0.145, timberMat)
      put(root, unitCylSmooth, C_BRASS, 0, 0.054, 0, 0.034, 0.026, 0.034, metalMat)
      put(root, unitCyl, C_CEDAR, 0, 0.57, 0, 0.024, 1.06, 0.024, timberMat)
      put(root, unitBox, C_WALNUT, 0, 0.98, 0, 0.30, 0.032, 0.032, timberMat)
    }

    // 人台 A —「白銀聖騎士重甲套裝」（左後角 (-0.71, 0.145, -0.76)，面向大門偏中）
    {
      const standA = frame(interiorGroup, -0.71, 0.145, -0.76)
      standA.rotation.y = 0.70
      buildStandBase(standA)

      // 立體曲面拋光銀鋼胸甲（上胸弧甲＋胸脊＋三層疊片腹甲＋黃金十字聖紋）
      put(standA, unitSphere, 0xd8e4f0, 0, 0.92, 0.010, 0.118, 0.142, 0.076, metalMat)
      put(standA, unitBox, 0xe8f0f8, 0, 0.92, 0.076, 0.034, 0.18, 0.020, metalMat)
      // 胸前黃金聖騎士十字與領口金邊
      put(standA, unitBox, C_BRASS, 0, 0.94, 0.088, 0.020, 0.118, 0.008, metalMat)
      put(standA, unitBox, C_BRASS, 0, 0.962, 0.088, 0.086, 0.020, 0.008, metalMat)
      put(standA, unitCylSmooth, C_BRASS, 0, 1.042, 0.005, 0.064, 0.024, 0.058, metalMat)
      // 三層層疊鍛鐵裙甲（Faulds / Tassets）
      for (let t = 0; t < 3; t++) {
        put(standA, unitCylSmooth, t % 2 === 0 ? 0xc2d0de : 0xa6b6c6, 0, 0.75 - t * 0.046, 0.006, 0.098 + t * 0.010, 0.038, 0.066 + t * 0.007, metalMat)
      }
      // 懸垂深紅皮革鑲金扣腰帶＋背後優雅微張垂墜深緋紅長披風
      put(standA, unitCylSmooth, 0x8a1c22, 0, 0.79, 0.008, 0.102, 0.034, 0.072, timberMat)
      put(standA, unitBox, C_BRASS, 0, 0.79, 0.080, 0.042, 0.040, 0.012, metalMat)
      const cape = put(standA, unitBox, 0x8c1b22, 0, 0.60, -0.056, 0.21, 0.74, 0.016, timberMat)
      cape.rotation.x = 0.03
      put(standA, unitBox, C_BRASS, 0, 0.24, -0.066, 0.215, 0.024, 0.018, metalMat)

      // 雙層鍛鐵護肩甲片（Pauldrons）＋左右懸垂鍛鐵護臂（Vambraces）
      for (const s of [-1, 1]) {
        const sh1 = put(standA, unitSphere, 0xd4e0ec, s * 0.138, 0.992, 0.008, 0.072, 0.058, 0.068, metalMat)
        sh1.rotation.z = -s * 0.34
        const sh2 = put(standA, unitSphere, 0xb2c2d2, s * 0.152, 0.942, 0.008, 0.062, 0.048, 0.060, metalMat)
        sh2.rotation.z = -s * 0.26
        put(standA, unitSphereLow, C_BRASS, s * 0.148, 1.010, 0.048, 0.013, 0.013, 0.011, metalMat)
        // 鍛鐵護臂與肘甲圓扣
        const arm = frame(standA, s * 0.144, 0.82, 0.010)
        arm.rotation.z = s * 0.07
        put(arm, unitCylSmooth, 0xbccad8, 0, 0, 0, 0.032, 0.19, 0.032, metalMat)
        put(arm, unitSphere, C_BRASS, s * 0.020, 0.028, 0.022, 0.020, 0.020, 0.016, metalMat)
        put(arm, unitCylSmooth, C_IRON_DARK, 0, -0.092, 0, 0.035, 0.020, 0.035, metalMat)
      }

      // 頂端佩戴：帶赤紅羽冠的騎士全覆式銀鐵頭盔（Armet / Great Helm）
      const helm = frame(standA, 0, 1.158, 0.012)
      put(helm, unitSphere, 0xdce6f2, 0, 0.018, 0, 0.080, 0.090, 0.088, metalMat)
      put(helm, unitCylSmooth, 0xc8d4e2, 0, -0.026, 0.004, 0.074, 0.064, 0.080, metalMat)
      // 黃金眉箍、立體面甲與暗縫眼窗
      put(helm, unitCylSmooth, C_BRASS, 0, 0.034, 0.006, 0.082, 0.015, 0.090, metalMat)
      put(helm, unitBox, 0x22262e, 0, 0.006, 0.076, 0.092, 0.016, 0.020, metalMat)
      put(helm, unitBox, 0x22262e, 0, -0.022, 0.076, 0.018, 0.054, 0.020, metalMat)
      put(helm, unitBox, C_BRASS, 0, 0.084, 0.004, 0.018, 0.032, 0.110, metalMat)
      // 弧形飄逸赤紅羽冠
      const plumePts = [
        new Vector3(0, 0.100, 0.034),
        new Vector3(0, 0.148, 0.006),
        new Vector3(0, 0.140, -0.042),
        new Vector3(0, 0.092, -0.076)
      ]
      const plumeGeo = createTaperedTube(plumePts, (t) => lerp(0.013, 0.024, Math.sin(t * PI)), 12, 6, false, 0xd42828, -10)
      put(helm, plumeGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)
    }

    // 人台 B —「弓箭手村精靈遊俠輕甲套裝」（右後角 (+0.71, 0.145, -0.76)，面向大門偏中）
    {
      const standB = frame(interiorGroup, 0.71, 0.145, -0.76)
      standB.rotation.y = -0.70
      buildStandBase(standB)

      // 深綠精靈內襯＋茶棕鑲古銅扣飾護胸皮甲＋斜跨背帶＋遊俠流蘇裙甲
      put(standB, unitCylSmooth, 0x245836, 0, 0.90, 0.006, 0.098, 0.27, 0.068, timberMat)
      put(standB, unitSphere, 0x6f4024, 0, 0.922, 0.014, 0.108, 0.126, 0.072, timberMat)
      // 胸前斜跨茶棕皮革背帶與 4 顆古銅扣飾
      const strap = put(standB, unitBox, 0x4d2a16, 0, 0.928, 0.072, 0.028, 0.24, 0.014, timberMat)
      strap.rotation.z = -0.52
      for (let b = 0; b < 4; b++) {
        put(standB, unitSphereLow, 0xc49246, -0.044 + b * 0.029, 0.990 - b * 0.040, 0.084, 0.010, 0.010, 0.008, metalMat)
      }
      // 遊俠腰帶與雙側皮裙甲片
      put(standB, unitCylSmooth, 0x522d18, 0, 0.775, 0.008, 0.100, 0.036, 0.072, timberMat)
      put(standB, unitBox, 0xc89644, 0, 0.775, 0.078, 0.038, 0.036, 0.012, metalMat)
      for (let f = -2; f <= 2; f++) {
        put(standB, unitBox, f % 2 === 0 ? 0x2b663f : 0x7c4828, f * 0.040, 0.690, 0.052 - Math.abs(f) * 0.010, 0.035, 0.128, 0.016, timberMat)
      }

      // 雙側皮革護肩（森林綠＋茶棕疊片鑲古銅釘）＋皮革護腕
      for (const s of [-1, 1]) {
        const lSh = put(standB, unitSphere, 0x7c4828, s * 0.132, 0.990, 0.008, 0.064, 0.048, 0.062, timberMat)
        lSh.rotation.z = -s * 0.34
        const lSh2 = put(standB, unitSphere, 0x2b663f, s * 0.144, 0.948, 0.008, 0.054, 0.040, 0.054, timberMat)
        lSh2.rotation.z = -s * 0.24
        put(standB, unitSphereLow, 0xc89644, s * 0.140, 1.004, 0.044, 0.011, 0.011, 0.009, metalMat)
        const bracer = frame(standB, s * 0.136, 0.825, 0.010)
        bracer.rotation.z = s * 0.08
        put(bracer, unitCylSmooth, 0x6c3d22, 0, 0, 0, 0.030, 0.16, 0.030, timberMat)
        put(bracer, unitCylSmooth, 0xc49246, 0, 0.038, 0, 0.033, 0.015, 0.033, metalMat)
        put(bracer, unitCylSmooth, 0xc49246, 0, -0.038, 0, 0.033, 0.015, 0.033, metalMat)
      }

      // 頂端佩戴：插著明亮羽飾的弓箭手村經典遊俠帽
      const hat = frame(standB, 0, 1.148, 0.012)
      put(hat, unitSphere, C_HONEY_WOOD, 0, -0.018, 0, 0.060, 0.064, 0.060, timberMat) // 木頭人台頂球
      const hatBrim = put(hat, unitCylSmooth, 0x1d4f2c, 0, 0.030, 0.008, 0.112, 0.018, 0.124, timberMat)
      hatBrim.rotation.x = -0.10
      const hatCrown = put(hat, unitLanternCap, 0x2a6e3e, 0, 0.090, -0.014, 0.084, 0.132, 0.090, timberMat)
      hatCrown.rotation.x = -0.24
      put(hat, unitCylSmooth, 0x6c3e22, 0, 0.046, 0.004, 0.082, 0.020, 0.088, timberMat)
      put(hat, unitBox, 0xd4a44a, 0.062, 0.050, 0.046, 0.020, 0.022, 0.014, metalMat)
      // 明亮金黃／雪白雙色長羽飾
      const featherPts = [
        new Vector3(0.064, 0.056, 0.036),
        new Vector3(0.112, 0.130, 0.020),
        new Vector3(0.136, 0.205, -0.004)
      ]
      const featherGeo = createTaperedTube(featherPts, (t) => lerp(0.006, 0.017, Math.sin(t * PI)), 10, 5, false, 0xf6cf52, -10)
      put(hat, featherGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)

      // 斜背精雕反曲弓與插滿 5 支彩羽箭的皮革箭筒（緊貼背後微向內收，0 穿牆）
      const backGear = frame(standB, 0.03, 0.92, -0.056)
      // 皮革箭筒＋5 支彩羽箭矢
      const quiver = frame(backGear, -0.02, -0.02, -0.010)
      quiver.rotation.z = -0.42
      put(quiver, unitCylSmooth, 0x66381e, 0, 0, 0, 0.038, 0.28, 0.034, timberMat)
      put(quiver, unitCylSmooth, 0xc49246, 0, 0.120, 0, 0.041, 0.020, 0.037, metalMat)
      put(quiver, unitCylSmooth, 0xc49246, 0, -0.110, 0, 0.040, 0.018, 0.036, metalMat)
      const qFeatherCols = [0xe43c3c, 0xf6f0de, 0x3eb858, 0xf2c646, 0xe43c3c]
      for (let a = 0; a < 5; a++) {
        const qa = (a * TAU) / 5
        const ax = 0.016 * Math.cos(qa)
        const az = 0.014 * Math.sin(qa)
        put(quiver, unitCyl, C_HONEY_WOOD, ax, 0.188, az, 0.0045, 0.135, 0.0045, timberMat)
        put(quiver, unitBox, qFeatherCols[a], ax, 0.242, az, 0.019, 0.034, 0.004, timberMat).rotation.y = qa
      }
      // 精雕反曲弓
      const rBow = frame(backGear, 0.035, 0.015, -0.022)
      rBow.rotation.set(0, 0.18, 0.56)
      const rBowPts = [
        new Vector3(-0.052, 0.245, 0),
        new Vector3(0.034, 0.160, 0),
        new Vector3(0.074, 0.050, 0),
        new Vector3(0.060, 0.00, 0),
        new Vector3(0.074, -0.050, 0),
        new Vector3(0.034, -0.160, 0),
        new Vector3(-0.052, -0.245, 0)
      ]
      const rBowGeo = createTaperedTube(rBowPts, (t) => lerp(0.008, 0.014, Math.sin(t * PI)), 14, 6, false, C_HONEY_WOOD, -10)
      put(rBow, rBowGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)
      put(rBow, unitCyl, 0x4f2a16, 0.061, 0, 0, 0.017, 0.076, 0.017, timberMat)
      putBeam(rBow, [-0.050, 0.240, 0], [-0.050, -0.240, 0], 0.004, 0xf0e4ce, timberMat)
    }
  }

  // 8m. 「防具專區雙層展示木架」（設於左前靠牆 ang = -0.96 rad，遠離門洞與門扇掃掠區，不碰左牆武器架）
  const rackYaw = PI - 0.96
  const rackSin = Math.sin(rackYaw)
  const rackCos = Math.cos(rackYaw)
  const rackX = -1.15 * rackSin
  const rackZ = -1.15 * rackCos
  {
    const armorRack = frame(interiorGroup, rackX, 0.145, rackZ)
    armorRack.rotation.y = rackYaw

    // 實木雙層架結構（寬 0.54 m, 深 0.22 m, 高 0.78 m，頂層 y = 0.76, 中層 y = 0.42, 底層 y = 0.08）
    put(armorRack, unitRoundBox, C_WALNUT_DARK, 0, 0.065, 0, 0.54, 0.055, 0.22, timberMat)
    put(armorRack, unitRoundBox, C_HONEY_WOOD, 0, 0.42, 0, 0.52, 0.036, 0.21, timberMat)
    put(armorRack, unitRoundBox, C_HONEY_WOOD, 0, 0.76, 0, 0.54, 0.040, 0.22, timberMat)
    put(armorRack, unitRoundBox, C_WALNUT_DARK, 0, 0.81, -0.095, 0.52, 0.065, 0.024, timberMat)
    for (const lx of [-0.25, 0.25]) {
      for (const lz of [-0.092, 0.092]) {
        put(armorRack, unitRoundBox, C_WALNUT_DARK, lx, 0.39, lz, 0.042, 0.78, 0.042, timberMat)
      }
      put(armorRack, unitRoundBox, C_IRON, lx, 0.735, 0.095, 0.024, 0.052, 0.016, metalMat)
    }

    // 頂層（y = 0.78）整齊陳列 3 頂不同風格防具頭盔：
    // (1) 雙角維京鐵盔（左）
    {
      const vk = frame(armorRack, -0.168, 0.78, 0.008)
      put(vk, unitCylSmooth, C_WALNUT_DARK, 0, 0.012, 0, 0.046, 0.024, 0.046, timberMat)
      put(vk, unitSphere, C_ANVIL_BODY, 0, 0.072, 0, 0.064, 0.058, 0.066, metalMat)
      put(vk, unitCylSmooth, C_IRON_DARK, 0, 0.046, 0, 0.068, 0.022, 0.070, metalMat)
      put(vk, unitRoundBox, C_IRON, 0, 0.046, 0.068, 0.016, 0.052, 0.012, metalMat)
      for (const hs of [-1, 1]) {
        const hornPts = [
          new Vector3(hs * 0.054, 0.076, 0),
          new Vector3(hs * 0.092, 0.096, 0.012),
          new Vector3(hs * 0.105, 0.145, 0.018)
        ]
        const hornGeo = createTaperedTube(hornPts, (t) => lerp(0.015, 0.004, t), 8, 6, false, 0xeee4ca, -10)
        put(vk, hornGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)
      }
    }
    // (2) 亮銀騎士盔（中）
    {
      const kn = frame(armorRack, 0.00, 0.78, 0.008)
      put(kn, unitCylSmooth, C_WALNUT_DARK, 0, 0.012, 0, 0.046, 0.024, 0.046, timberMat)
      put(kn, unitCylSmooth, 0xdce6f2, 0, 0.076, 0, 0.058, 0.105, 0.062, metalMat)
      put(kn, unitSphere, 0xe8f0f8, 0, 0.125, 0, 0.058, 0.036, 0.062, metalMat)
      put(kn, unitRoundBox, 0x20262e, 0, 0.088, 0.060, 0.074, 0.016, 0.014, metalMat)
      put(kn, unitRoundBox, C_BRASS, 0, 0.078, 0.062, 0.014, 0.074, 0.012, metalMat)
      put(kn, unitRoundBox, C_BRASS, 0, 0.094, 0.062, 0.082, 0.012, 0.012, metalMat)
      put(kn, unitRoundBox, C_BRASS, 0, 0.155, 0, 0.014, 0.026, 0.082, metalMat)
    }
    // (3) 鑲金藍寶石法師頭冠（右，glowMat 微光寶石）
    {
      const cr = frame(armorRack, 0.168, 0.78, 0.008)
      put(cr, unitCylSmooth, 0x5c1f3a, 0, 0.028, 0, 0.052, 0.056, 0.052, timberMat) // 紫紅絨布冠座
      const circletGeo = new TorusGeometry(0.056, 0.010, 7, 18)
      circletGeo.rotateX(PI / 2)
      put(cr, circletGeo, 0xf0c24c, 0, 0.062, 0, 1, 1, 1, metalMat)
      for (const [cx, cz, ch] of [[0, 0.055, 0.056], [-0.042, 0.036, 0.040], [0.042, 0.036, 0.040]] as const) {
        put(cr, unitLanternCap, 0xf2c858, cx, 0.062 + ch * 0.5, cz, 0.016, ch, 0.012, metalMat)
      }
      put(cr, unitRock, 0x46c8ff, 0, 0.084, 0.064, 0.016, 0.022, 0.012, glowMat)
      put(cr, unitRock, 0x6cd8ff, -0.042, 0.074, 0.044, 0.010, 0.014, 0.009, glowMat)
      put(cr, unitRock, 0x6cd8ff, 0.042, 0.074, 0.044, 0.010, 0.014, 0.009, glowMat)
    }

    // 中層（y = 0.44）：一對鍛鐵騎士護手（左）＋ 捲疊鎖子甲與防具皮革捲（中）＋ 深藍金星小圓盾（右）
    // 一對鍛鐵騎士護手（Gauntlets）
    for (const gs of [-1, 1]) {
      const gnt = frame(armorRack, -0.165 + gs * 0.046, 0.452, 0.015)
      gnt.rotation.y = gs * 0.14
      put(gnt, unitCylSmooth, 0xb8c6d4, 0, 0.016, -0.038, 0.024, 0.072, 0.022, metalMat).rotation.x = PI / 2
      put(gnt, unitBox, 0xd4e0ec, 0, 0.020, 0.018, 0.048, 0.026, 0.056, metalMat)
      put(gnt, unitBox, C_BRASS, 0, 0.032, 0.018, 0.050, 0.008, 0.014, metalMat)
      for (let f = -1; f <= 1; f++) {
        put(gnt, unitBox, 0x9aaaba, f * 0.014, 0.016, 0.056, 0.011, 0.016, 0.032, metalMat)
      }
    }
    // 捲疊整齊的鎖子甲捲與防具皮革捲
    {
      const rolls = frame(armorRack, 0.005, 0.44, 0.005)
      const mailSpecs: readonly [number, number, number, boolean][] = [
        [-0.036, 0.026, 0x8e9cac, true],
        [0.036, 0.026, 0x6c3d22, false],
        [0.000, 0.068, 0x2b623b, false]
      ]
      for (const [rx, ry, col, isMetal] of mailSpecs) {
        put(rolls, unitCylSmooth, col, rx, ry, 0, 0.026, 0.145, 0.026, isMetal ? metalMat : timberMat).rotation.x = PI / 2
        put(rolls, unitCylSmooth, isMetal ? 0x56311a : C_BRASS, rx, ry, 0.032, 0.0285, 0.012, 0.0285, isMetal ? timberMat : metalMat).rotation.x = PI / 2
        put(rolls, unitCylSmooth, isMetal ? 0x56311a : C_BRASS, rx, ry, -0.032, 0.0285, 0.012, 0.0285, isMetal ? timberMat : metalMat).rotation.x = PI / 2
      }
    }
    // 中層右側精美小圓盾（深藍鑲金星圓盾）
    {
      const buckler1 = frame(armorRack, 0.165, 0.565, -0.015)
      buckler1.rotation.set(-0.26, -0.22, 0)
      put(buckler1, unitCylSmooth, 0x234c88, 0, 0, 0, 0.105, 0.022, 0.105, timberMat).rotation.x = PI / 2
      const bRim1 = new TorusGeometry(0.105, 0.011, 6, 18)
      put(buckler1, bRim1, C_BRASS, 0, 0, 0.004, 1, 1, 1, metalMat)
      put(buckler1, unitSphere, C_BRASS, 0, 0, 0.016, 0.030, 0.030, 0.018, metalMat)
      for (let r = 0; r < 6; r++) {
        const ra = (r * TAU) / 6
        put(buckler1, unitSphereLow, 0xf2d072, 0.082 * Math.cos(ra), 0.082 * Math.sin(ra), 0.014, 0.008, 0.008, 0.007, metalMat)
      }
    }

    // 底層（y = 0.095）：一對皮革鑲鐵戰靴（左）＋ 備用厚皮革疊層（中）＋ 紅棕鍛鐵小圓盾（右）
    // 一對皮革鑲鐵戰靴（Greaves / Boots）
    for (const bs of [-1, 1]) {
      const boot = frame(armorRack, -0.155 + bs * 0.052, 0.095, 0.008)
      boot.rotation.y = bs * 0.12
      // 厚底鞋身＋鞋頭銀鐵包頭
      put(boot, unitRoundBox, 0x5c341d, 0, 0.024, 0.020, 0.056, 0.044, 0.115, timberMat)
      put(boot, unitSphere, 0xbccad8, 0, 0.024, 0.068, 0.030, 0.024, 0.032, metalMat)
      // 靴筒＋拋光銀鋼護脛前甲＋黃銅靴扣
      put(boot, unitCylSmooth, 0x6f4024, 0, 0.120, -0.015, 0.032, 0.185, 0.034, timberMat)
      put(boot, unitBox, 0xc8d6e4, 0, 0.125, 0.016, 0.048, 0.150, 0.018, metalMat)
      put(boot, unitBox, C_BRASS, 0, 0.175, 0.024, 0.052, 0.014, 0.010, metalMat)
      put(boot, unitBox, C_BRASS, 0, 0.090, 0.024, 0.052, 0.014, 0.010, metalMat)
    }
    // 底層中央疊放防具皮板與鎖子甲折塊
    {
      put(armorRack, unitRoundBox, 0x6e4226, 0.005, 0.118, 0, 0.135, 0.042, 0.135, timberMat)
      put(armorRack, unitRoundBox, 0x8a9aa8, 0.005, 0.156, 0, 0.125, 0.034, 0.125, metalMat)
      put(armorRack, unitBox, 0x8a2428, 0.005, 0.182, 0, 0.130, 0.018, 0.028, timberMat)
    }
    // 底層右側第二面精美小圓盾（紅棕鍛鐵包邊圓盾）
    {
      const buckler2 = frame(armorRack, 0.165, 0.210, -0.015)
      buckler2.rotation.set(-0.24, -0.22, 0)
      put(buckler2, unitCylSmooth, 0x842622, 0, 0, 0, 0.108, 0.022, 0.108, timberMat).rotation.x = PI / 2
      const bRim2 = new TorusGeometry(0.108, 0.011, 6, 18)
      put(buckler2, bRim2, C_IRON, 0, 0, 0.004, 1, 1, 1, metalMat)
      put(buckler2, unitSphere, 0xd4e0ec, 0, 0, 0.016, 0.030, 0.030, 0.018, metalMat)
      put(buckler2, unitBox, C_BRASS, 0, 0, 0.013, 0.020, 0.17, 0.008, metalMat)
      put(buckler2, unitBox, C_BRASS, 0, 0, 0.013, 0.17, 0.020, 0.008, metalMat)
    }
  }

  // 8n. 「弓箭手村招牌・兵器與箭矢展示木桶」（門內左前靠牆 (-0.65, 0.145, +0.93)，距門洞與門扇掃掠區外）＋ 右前壁爐旁盾箭點綴
  {
    const barrel = frame(interiorGroup, -0.65, 0.145, 0.93)
    barrel.rotation.y = 0.56

    // 雙鐵箍立體橡木桶（12 條深淺拼接桶板＋深暗桶底＋上下 2 道鍛鐵箍環與鉚釘）
    const staveCount = 12
    for (let i = 0; i < staveCount; i++) {
      const a = (i * TAU) / staveCount
      const st = frame(barrel, 0.132 * Math.sin(a), 0.235, 0.132 * Math.cos(a))
      st.rotation.y = a
      put(st, unitBox, i % 2 === 0 ? C_CEDAR : C_HONEY_WOOD, 0, 0, 0, 0.068, 0.47, 0.024, timberMat)
    }
    put(barrel, unitCylSmooth, 0x3b2215, 0, 0.06, 0, 0.125, 0.08, 0.125, timberMat)
    for (const hy of [0.105, 0.365]) {
      const hoop = new TorusGeometry(0.145, 0.012, 6, 22)
      hoop.rotateX(PI / 2)
      put(barrel, hoop, C_IRON_DARK, 0, hy, 0, 1, 1, 1, metalMat)
    }

    // (1)-(2) 2 把反曲長弓（蜜木精靈反曲長弓＋胡桃獵人重反曲弓）
    const barrelBows: readonly [number, number, number, number, number][] = [
      [-0.055, -0.025, 0.16, 0.25, C_HONEY_WOOD],
      [0.050, -0.042, -0.14, 1.35, C_CEDAR]
    ]
    for (const [bx, bz, tiltZ, yawY, bowCol] of barrelBows) {
      const bw = frame(barrel, bx, 0.50, bz)
      bw.rotation.set(0.10, yawY, tiltZ)
      const bPts = [
        new Vector3(-0.068, 0.34, 0),
        new Vector3(0.042, 0.22, 0),
        new Vector3(0.092, 0.07, 0),
        new Vector3(0.076, 0.00, 0),
        new Vector3(0.092, -0.07, 0),
        new Vector3(0.042, -0.22, 0),
        new Vector3(-0.068, -0.34, 0)
      ]
      const bGeo = createTaperedTube(bPts, (t) => lerp(0.009, 0.017, Math.sin(t * PI)), 14, 6, false, bowCol, -10)
      put(bw, bGeo, C_WHITE, 0, 0, 0, 1, 1, 1, timberMat)
      put(bw, unitCyl, C_WALNUT_DARK, 0.077, 0, 0, 0.021, 0.10, 0.021, timberMat)
      putBeam(bw, [-0.064, 0.335, 0], [-0.064, -0.335, 0], 0.004, 0xf0e4ce, timberMat)
    }

    // (3) 1 把精鋼十字重弩（Crossbow，斜插露出精鋼雙翼弧形弩弓與箭槽）
    {
      const xbow = frame(barrel, 0.025, 0.52, 0.045)
      xbow.rotation.set(0.18, 0.35, -0.10)
      put(xbow, unitRoundBox, C_WALNUT, 0, -0.04, 0, 0.036, 0.44, 0.038, timberMat)
      put(xbow, unitRoundBox, C_IRON_DARK, 0, 0.08, 0.022, 0.024, 0.24, 0.014, metalMat)
      const prodPts = [
        new Vector3(-0.18, 0.145, -0.02),
        new Vector3(-0.09, 0.188, 0.012),
        new Vector3(0, 0.198, 0.022),
        new Vector3(0.09, 0.188, 0.012),
        new Vector3(0.18, 0.145, -0.02)
      ]
      const prodGeo = createTaperedTube(prodPts, (t) => lerp(0.008, 0.015, Math.sin(t * PI)), 14, 6, false, 0xb8c6d4, -10)
      put(xbow, prodGeo, C_WHITE, 0, 0, 0, 1, 1, 1, metalMat)
      putBeam(xbow, [-0.178, 0.145, -0.018], [0.178, 0.145, -0.018], 0.004, 0xf0e4ce, timberMat)
      put(xbow, unitSphereLow, C_BRASS, 0, 0.198, 0.024, 0.018, 0.018, 0.018, metalMat)
      const stirrup = new TorusGeometry(0.028, 0.006, 5, 12)
      put(xbow, stirrup, C_IRON, 0, 0.232, 0.016, 1, 1, 1, metalMat)
    }

    // (4) 1 把紅纓長槍（長木桿＋銀鋼菱形矛尖＋飽滿赤紅槍纓）
    {
      const spear = frame(barrel, -0.025, 0.56, 0.032)
      spear.rotation.set(-0.06, 0.12, 0.08)
      put(spear, unitCyl, C_CEDAR, 0, -0.08, 0, 0.013, 0.86, 0.013, timberMat)
      put(spear, unitCylSmooth, C_BRASS, 0, 0.34, 0, 0.018, 0.038, 0.018, metalMat)
      put(spear, unitLanternCap, 0xd42228, 0, 0.295, 0, 0.032, 0.072, 0.032, timberMat)
      put(spear, knightBladeGeo, C_WHITE, 0, 0.355, 0, 0.44, 0.28, 0.65, metalMat)
    }

    // (5) 1 根星芒魔法杖（頂端黃金四角星芒托框＋發光魔力星晶 glowMat）
    {
      const mStaff = frame(barrel, -0.008, 0.54, -0.055)
      mStaff.rotation.set(-0.12, -0.30, -0.05)
      put(mStaff, unitCyl, C_WALNUT_DARK, 0, -0.08, 0, 0.013, 0.78, 0.013, timberMat)
      put(mStaff, unitCylSmooth, C_BRASS, 0, 0.30, 0, 0.019, 0.034, 0.019, metalMat)
      const starRing = new TorusGeometry(0.052, 0.008, 6, 18)
      put(mStaff, starRing, 0xf0c24c, 0, 0.365, 0, 1, 1, 1, metalMat)
      for (let s = 0; s < 4; s++) {
        const sa = (s * PI) / 2
        const tip = put(mStaff, unitLanternCap, 0xf4cc60, 0.068 * Math.cos(sa), 0.365 + 0.068 * Math.sin(sa), 0, 0.011, 0.036, 0.011, metalMat)
        tip.rotation.z = sa - PI / 2
      }
      put(mStaff, unitRock, 0x62e0ff, 0, 0.365, 0, 0.028, 0.034, 0.022, glowMat)
    }

    // (6) 8 支羽尾分明的彩羽箭矢（插於桶內，高高露出彩色雙片箭羽）
    const arrowPalette = [0xe43838, 0xf6f0dc, 0x38ba58, 0xf4c848, 0x3ca0f0, 0xe43838, 0xf6f0dc, 0x38ba58]
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 + 0.22
      const ar = 0.048 + (i % 2) * 0.034
      const ax = ar * Math.cos(a)
      const az = ar * Math.sin(a)
      const arr = frame(barrel, ax, 0.36 + (i % 3) * 0.026, az)
      arr.rotation.set(az * 1.4, a, -ax * 1.4)
      put(arr, unitCyl, C_HONEY_WOOD, 0, 0, 0, 0.005, 0.56, 0.005, timberMat)
      put(arr, unitBox, arrowPalette[i], 0, 0.255, 0, 0.028, 0.056, 0.004, timberMat)
      put(arr, unitBox, arrowPalette[i], 0, 0.255, 0, 0.004, 0.056, 0.028, timberMat)
      put(arr, unitCylSmooth, C_IRON_DARK, 0, 0.285, 0, 0.006, 0.010, 0.006, metalMat)
    }

    // 右前壁爐旁空壁靠牆精巧點綴（ang = +0.94 rad，嚴格在門扇全開掃掠區與壁爐之外）：鍛鐵金邊步兵鳶盾＋立式皮革箭筒（5 箭）
    {
      const rAng = 0.94
      const rDist = 1.18
      const rightCorner = frame(interiorGroup, rDist * Math.sin(rAng), 0.145, rDist * Math.cos(rAng))
      rightCorner.rotation.y = rAng + PI
      // 斜靠內牆的鍛鐵金邊步兵鳶盾
      const kite = frame(rightCorner, -0.015, 0.29, -0.01)
      kite.rotation.set(-0.18, 0.08, 0.04)
      put(kite, shieldBackGeo, C_IRON_DARK, 0, 0, 0, 0.36, 0.42, 0.55, metalMat)
      put(kite, shieldRimGeo, 0x265238, 0, 0, 0.022, 0.30, 0.36, 0.55, timberMat)
      put(kite, unitBox, C_BRASS, 0, 0.01, 0.042, 0.034, 0.26, 0.012, metalMat)
      put(kite, unitBox, C_BRASS, 0, 0.04, 0.042, 0.18, 0.034, 0.012, metalMat)
      // 旁立一只皮革古銅箍箭筒，插 5 支羽箭
      const rQuiver = frame(rightCorner, 0.105, 0.18, 0.01)
      rQuiver.rotation.z = 0.08
      put(rQuiver, unitCylSmooth, 0x6a3c20, 0, 0, 0, 0.054, 0.36, 0.054, timberMat)
      put(rQuiver, unitCylSmooth, C_BRASS, 0, 0.155, 0, 0.058, 0.022, 0.058, metalMat)
      put(rQuiver, unitCylSmooth, C_BRASS, 0, -0.145, 0, 0.057, 0.022, 0.057, metalMat)
      const rqCols = [0xe43838, 0xf6f0dc, 0xf4c848, 0x38ba58, 0xe43838]
      for (let i = 0; i < 5; i++) {
        const qa = (i * TAU) / 5
        const qx = 0.023 * Math.cos(qa)
        const qz = 0.023 * Math.sin(qa)
        put(rQuiver, unitCyl, C_HONEY_WOOD, qx, 0.22, qz, 0.0045, 0.24, 0.0045, timberMat)
        put(rQuiver, unitBox, rqCols[i], qx, 0.32, qz, 0.024, 0.044, 0.004, timberMat).rotation.y = qa
      }
    }
  }

  assemble(interiorGroup, false, 'interior', true)

  // 即建即毀所有暫存原型幾何
  for (const g of tempGeometries) g.dispose()
  tempGeometries.clear()

  // 套用擺放座標並掛載至 parent
  shop.position.set(place.x, place.y, place.z)
  shop.rotation.y = place.yaw
  shop.scale.setScalar(place.scale ?? 1)
  parent.add(shop)

  // =========================================================================
  // 9. 距離裁剪、動態門扇平滑阻尼、自動推門與開放世界碰撞介面
  // =========================================================================
  const DOOR_OPEN_ANGLE = -PI / 2
  const DOOR_OPEN_PASS_THRESHOLD = 0.55
  const OUTER_WALL_R = 1.68
  const INNER_WALL_R = 1.38
  const FLOOR_LOCAL_Y = 0.145
  const DOOR_LOCAL_Z = 1.54
  const INTERIOR_SHOW_DIST = 10.0
  const INTERIOR_HIDE_DIST = 10.6

  let doorOpen = 0
  let doorTarget = 0
  let lastUpdateT: number | null = null
  let lastPaused = false
  let lastCameraPos: { x: number; y?: number; z: number } | null = null

  const getCameraDist = (cam: WeaponShopCameraPosLike): number => {
    const cdx = cam.x - shop.position.x
    const cdy = cam.y !== undefined ? cam.y - shop.position.y : 0
    const cdz = cam.z - shop.position.z
    return Math.hypot(cdx, cdy, cdz)
  }

  const syncInteriorVisibility = (cam: WeaponShopCameraPosLike | null = lastCameraPos): void => {
    const doorActive = doorOpen > 0.01 || doorTarget > 0.01
    if (cam != null) {
      const camDist = getCameraDist(cam)
      if (camDist <= INTERIOR_SHOW_DIST || doorActive) {
        interiorGroup.visible = true
      } else if (camDist > INTERIOR_HIDE_DIST && !doorActive) {
        interiorGroup.visible = false
      }
    } else {
      interiorGroup.visible = doorActive
    }
  }

  const syncDoorRotation = (): void => {
    doorHingePivot.rotation.y = doorOpen === 0 ? 0 : doorOpen * DOOR_OPEN_ANGLE
  }

  const applyDoorImmediate = (open01: number): void => {
    const v = clamp(open01, 0, 1)
    doorTarget = v
    doorOpen = v
    syncDoorRotation()
    syncInteriorVisibility()
  }

  const getScale = (): number => {
    const s = shop.scale.x
    return Number.isFinite(s) && s > 1e-4 ? s : 1
  }

  const worldToLocalXZ = (wx: number, wz: number): { lx: number; lz: number } => {
    const s = getScale()
    const yaw = shop.rotation.y
    const cosY = Math.cos(yaw)
    const sinY = Math.sin(yaw)
    const dx = (wx - shop.position.x) / s
    const dz = (wz - shop.position.z) / s
    return {
      lx: dx * cosY - dz * sinY,
      lz: dx * sinY + dz * cosY
    }
  }

  const localToWorldXZ = (lx: number, lz: number): { wx: number; wz: number } => {
    const s = getScale()
    const yaw = shop.rotation.y
    const cosY = Math.cos(yaw)
    const sinY = Math.sin(yaw)
    return {
      wx: shop.position.x + (lx * cosY + lz * sinY) * s,
      wz: shop.position.z + (-lx * sinY + lz * cosY) * s
    }
  }

  const getDoorAnchor = (): WeaponShopDoorAnchor => {
    const s = getScale()
    const doorW = localToWorldXZ(0, DOOR_LOCAL_Z)
    const outW = localToWorldXZ(0, 2.15)
    const inW = localToWorldXZ(0, 0.85)
    return {
      doorX: doorW.wx,
      doorY: shop.position.y + FLOOR_LOCAL_Y * s,
      doorZ: doorW.wz,
      yaw: shop.rotation.y,
      outsideX: outW.wx,
      outsideZ: outW.wz,
      insideX: inW.wx,
      insideZ: inW.wz
    }
  }

  const isInside = (wx: number, wz: number): boolean => {
    return Math.hypot(wx - shop.position.x, wz - shop.position.z) < 1.42 * getScale()
  }

  const { wx: x, wz: z } = localToWorldXZ(origin.x, origin.z)
  const y = shop.position.y + origin.y * getScale()
  function nearbyShopCrate(px: number, py: number, pz: number, radius = 2.15): ShopCrateInfo | null {
    if (!hp || Math.abs(py - y) > 1.4 || isInside(px, pz)) return null
    const dist = Math.hypot(px - x, pz - z)
    return dist <= radius ? { hp, maxHp, dist, x, y, z } : null
  }

  function removeCrate(): void {
    hp = 0
    crate.visible = false
    popping = false
    respawnAt = (lastUpdateT ?? 0) + RESPAWN_SEC
  }

  const isNearDoor = (wx: number, wz: number, maxDist = 1.65): boolean => {
    const anchor = getDoorAnchor()
    return Math.hypot(wx - anchor.doorX, wz - anchor.doorZ) <= maxDist
  }

  const pushOutOfBox = (
    x: number,
    z: number,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    rad: number
  ): { x: number; z: number; hit: boolean } => {
    const cx = clamp(x, minX, maxX)
    const cz = clamp(z, minZ, maxZ)
    const dx = x - cx
    const dz = z - cz
    const dist = Math.hypot(dx, dz)
    if (dist >= rad) return { x, z, hit: false }
    if (dist > 1e-6) {
      const k = rad / dist
      return { x: cx + dx * k, z: cz + dz * k, hit: true }
    }
    const dLeft = x - minX
    const dRight = maxX - x
    const dBack = z - minZ
    const dFront = maxZ - z
    const m = Math.min(dLeft, dRight, dBack, dFront)
    if (m === dLeft) return { x: minX - rad, z, hit: true }
    if (m === dRight) return { x: maxX + rad, z, hit: true }
    if (m === dBack) return { x, z: minZ - rad, hit: true }
    return { x, z: maxZ + rad, hit: true }
  }

  const pushOutOfSegment = (
    x: number,
    z: number,
    ax: number,
    az: number,
    bx: number,
    bz: number,
    rad: number
  ): { x: number; z: number; hit: boolean } => {
    const abx = bx - ax
    const abz = bz - az
    const lenSq = abx * abx + abz * abz
    const t = lenSq > 1e-8 ? clamp(((x - ax) * abx + (z - az) * abz) / lenSq, 0, 1) : 0
    const px = ax + abx * t
    const pz = az + abz * t
    const dx = x - px
    const dz = z - pz
    const dist = Math.hypot(dx, dz)
    if (dist >= rad) return { x, z, hit: false }
    if (dist > 1e-6) {
      const k = rad / dist
      return { x: px + dx * k, z: pz + dz * k, hit: true }
    }
    const len = Math.sqrt(Math.max(1e-8, lenSq))
    return { x: px - (abz / len) * rad, z: pz + (abx / len) * rad, hit: true }
  }

  const resolveCollision = (
    prevWx: number,
    prevWz: number,
    nextWx: number,
    nextWz: number,
    playerRadius = 0.28
  ): WeaponShopCollisionResult => {
    const s = getScale()
    const pr = Math.max(0.05, playerRadius / s)
    const prevL = worldToLocalXZ(prevWx, prevWz)
    const nextL = worldToLocalXZ(nextWx, nextWz)

    let nx = nextL.lx
    let nz = nextL.lz
    let hitWall = false

    // 自動推門與離場自動關門（靠近正門 < 1.65m 且面向門區自動推開；走遠 > 6.5m 自動關門）
    const mvx = nx - prevL.lx
    const mvz = nz - prevL.lz
    const mvLen = Math.hypot(mvx, mvz)
    const doorDistWorld = Math.hypot(nx, nz - DOOR_LOCAL_Z) * s
    const centerDistWorld = Math.hypot(nx, nz) * s
    const tdx = -prevL.lx
    const tdz = DOOR_LOCAL_Z - prevL.lz
    const tdLen = Math.hypot(tdx, tdz)
    const facingDoor = mvLen > 1e-4 && tdLen > 1e-4 && (mvx * tdx + mvz * tdz) / (mvLen * tdLen) > 0.15
    const atDoorMouth = Math.abs(nx) < 0.72 && nz > 0.90 && nz < 2.30 && doorDistWorld < 1.15 && mvLen > 1e-4
    if (doorDistWorld < 1.65 && (facingDoor || atDoorMouth)) {
      doorTarget = 1
      if (lastPaused) applyDoorImmediate(1)
    } else if (centerDistWorld > 6.5 && doorTarget > 0) {
      doorTarget = 0
      if (lastPaused) applyDoorImmediate(0)
    }

    const rOuter = OUTER_WALL_R + pr
    const rInner = Math.max(0.25, INNER_WALL_R - pr)
    const zMinPass = Math.min(1.10, rInner - 0.04)
    const zMaxPass = Math.max(1.85, rOuter + 0.06)

    const prevR = Math.hypot(prevL.lx, prevL.lz)
    const wasInside = prevR < 1.42
    const halfPass = clearHalfWidth - pr
    const wasInDoorway = Math.abs(prevL.lx) <= halfPass && prevL.lz >= zMinPass && prevL.lz <= zMaxPass

    // 碰撞線段跟隨門板中線旋轉，入口判定仍沿用 DOOR_LOCAL_Z。
    const pushOutOfDoor = () => {
      const angle = doorOpen * DOOR_OPEN_ANGLE
      const sin = Math.sin(angle)
      const cos = Math.cos(angle)
      const cx = doorHingePivot.position.x + doorCenterX * cos + doorLeafZ * sin
      const cz = doorHingePivot.position.z - doorCenterX * sin + doorLeafZ * cos
      const halfWidth = doorLeafRadius + doorLeafBevel
      const ax = cx + halfWidth * cos
      const az = cz - halfWidth * sin
      const bx = cx - halfWidth * cos
      const bz = cz + halfWidth * sin
      if (crossesShopLeaf(prevL.lx, prevL.lz, nx, nz, ax, az, bx, bz, pr + 0.04)) {
        return { x: prevL.lx, z: prevL.lz, hit: true }
      }
      return pushOutOfSegment(nx, nz, ax, az, bx, bz, pr + 0.04)
    }

    const resolveInteriorObstacles = (allowDoorExit: boolean): void => {
      for (let iter = 0; iter < 2; iter++) {
        // 正後方橡木弧形櫃台
        let res = pushOutOfBox(nx, nz, -0.76, 0.76, -0.53, -0.12, pr)
        if (res.hit) { nx = res.x; nz = res.z; hitWall = true }
        // 左牆弧兩層武器展架
        res = pushOutOfBox(nx, nz, -1.45, -0.92, -0.56, 0.44, pr)
        if (res.hit) { nx = res.x; nz = res.z; hitWall = true }
        // 防具架在自身座標內解矩形碰撞，再將位移轉回店內。
        const dx = nx - rackX
        const dz = nz - rackZ
        res = pushOutOfBox(dx * rackCos - dz * rackSin, dx * rackSin + dz * rackCos,
          -0.271, 0.271, -0.113, 0.113, pr)
        if (res.hit) {
          nx = rackX + res.x * rackCos + res.z * rackSin
          nz = rackZ - res.x * rackSin + res.z * rackCos
          hitWall = true
        }
        // 箭桶外鐵箍半徑 0.145 + 0.012 m。
        res = pushOutOfBox(nx, nz, -0.65, -0.65, 0.93, 0.93, pr + 0.157)
        if (res.hit) { nx = res.x; nz = res.z; hitWall = true }
        // 右牆弧鍛造工作桌與微凸石砌內壁爐
        res = pushOutOfBox(nx, nz, 0.92, 1.45, -0.70, 0.52, pr)
        if (res.hit) { nx = res.x; nz = res.z; hitWall = true }
        // 已開門扇碰撞線段（避免穿過推開的木門板）
        if (doorOpen >= DOOR_OPEN_PASS_THRESHOLD) {
          res = pushOutOfDoor()
          if (res.hit) { nx = res.x; nz = res.z; hitWall = true }
        }
        // 室內圓牆滑牆約束（門開且對準門洞出口處放行出門）
        const nr = Math.hypot(nx, nz)
        const exitingDoor = allowDoorExit && Math.abs(nx) <= halfPass && nz >= zMinPass
        if (nr > rInner && !exitingDoor) {
          const k = rInner / nr
          nx *= k
          nz *= k
          hitWall = true
        }
      }
    }

    if (doorOpen < DOOR_OPEN_PASS_THRESHOLD || halfPass < 0) {
      // 門關：屋外以封閉圓 r = 1.68 + playerRadius 滑牆阻擋；屋內鎖於室內圓與陳設內
      if (!wasInside) {
        const nr = Math.hypot(nx, nz)
        if (nr < rOuter) {
          if (nr > 1e-6) {
            const k = rOuter / nr
            nx *= k
            nz *= k
          } else {
            nx = 0
            nz = rOuter
          }
          hitWall = true
        }
      } else {
        resolveInteriorObstacles(false)
      }
    } else {
      const inDoorCorridor = Math.abs(nx) <= halfPass && nz >= zMinPass && nz <= zMaxPass
      const inCorridorZ = nz >= zMinPass && nz <= zMaxPass
      const clear = shopPassageClear(prevL.lx, prevL.lz, nx, nz, rInner, rOuter, halfPass)
      if (!clear && (inDoorCorridor || (wasInside && nz > zMinPass && Math.abs(nx) <= halfPass))) {
        nx = prevL.lx
        nz = prevL.lz
        hitWall = true
      } else if (clear && nz > zMaxPass && (wasInside || wasInDoorway)) {
        const res = pushOutOfDoor()
        if (res.hit) { nx = res.x; nz = res.z; hitWall = true }
      } else if (inDoorCorridor) {
        // 走廊放行，僅做開門扇線段防穿過檢查
        const res = pushOutOfDoor()
        if (res.hit) { nx = res.x; nz = res.z; hitWall = true }
      } else if (wasInDoorway && inCorridorZ && Math.abs(nx) < 0.65) {
        // 門廊內側撞左右門框柱 → 平滑滑牆貼門框
        nx = clamp(nx, -halfPass, halfPass)
        hitWall = true
      } else if (wasInside || (clear && Math.hypot(nx, nz) <= rInner)) {
        resolveInteriorObstacles(clear)
      } else {
        // 屋外繞行滑牆阻擋
        const nr = Math.hypot(nx, nz)
        if (nr < rOuter) {
          if (nr > 1e-6) {
            const k = rOuter / nr
            nx *= k
            nz *= k
          } else {
            nx = 0
            nz = rOuter
          }
          hitWall = true
        }
      }
    }

    // 門板推離後仍須留在門柱之間。
    if (nz >= zMinPass && Math.hypot(nx, nz) < rOuter - 1e-7 &&
        Math.hypot(nx, nz) > rInner + 1e-7 && Math.abs(nx) > halfPass + 1e-7) {
      nx = prevL.lx
      nz = prevL.lz
      hitWall = true
    }
    const outW = localToWorldXZ(nx, nz)
    const finalR = Math.hypot(nx, nz)
    const insideNow = finalR < 1.42
    const nearDoorNow = Math.hypot(nx, nz - DOOR_LOCAL_Z) * s <= 1.65

    let doorPassFactor = 0
    if (insideNow && nz <= 1.10) {
      doorPassFactor = 1
    } else if ((Math.abs(nx) <= 0.48 && nz >= 1.10 && nz <= 1.85) || (insideNow && nz > 1.10)) {
      doorPassFactor = smoothstep(1.85, 1.10, nz)
    }

    return {
      x: outW.wx,
      z: outW.wz,
      hitWall,
      inside: insideNow,
      nearDoor: nearDoorNow,
      floorY: shop.position.y + FLOOR_LOCAL_Y * s * doorPassFactor,
      doorPassFactor
    }
  }

  return {
    group: shop,
    doorHinge: doorHingePivot,
    interiorGroup,
    getDoorAnchor,
    getDoorOpen: () => doorOpen,
    setDoorTarget(open01: number): void {
      doorTarget = clamp(open01, 0, 1)
    },
    setDoorImmediate(open01: number): void {
      applyDoorImmediate(open01)
    },
    toggleDoor(immediate = false): boolean {
      const nextOpen = doorTarget < 0.5
      if (immediate) {
        applyDoorImmediate(nextOpen ? 1 : 0)
      } else {
        doorTarget = nextOpen ? 1 : 0
      }
      return nextOpen
    },
    nearbyShopCrate,
    hitShopCrate(px, py, pz, radius = 2.15) {
      if (!nearbyShopCrate(px, py, pz, radius)) return { hit: false, broken: false, hp, maxHp }
      hitAt = lastUpdateT ?? 0
      chips.visible = true
      if (--hp === 0) {
        removeCrate()
        flash.visible = true
      }
      return { hit: true, broken: hp === 0, hp, maxHp }
    },
    confiscateShopCrate() {
      if (hp) removeCrate()
    },
    isInside,
    isNearDoor,
    resolveCollision,
    update(
      t: number,
      paused: boolean,
      night = false,
      bloom = false,
      dusk = 0,
      cameraPos?: WeaponShopCameraPosLike | null
    ): void {
      if (disposed) return
      lastPaused = paused
      lastCameraPos = cameraPos != null ? { x: cameraPos.x, y: cameraPos.y, z: cameraPos.z } : null

      // 遠距自動關門裁剪：cameraPos 超出隱藏距離時同步歸零門狀態並隱藏室內（省下 5 DC）
      const camDist = cameraPos != null ? getCameraDist(cameraPos) : null
      const isFar = camDist !== null && camDist > INTERIOR_HIDE_DIST
      if (isFar) {
        doorTarget = 0
        doorOpen = 0
        doorHingePivot.rotation.y = 0
        interiorGroup.visible = false
      }

      if (paused) {
        lastUpdateT = t
        if (!isFar) {
          if (doorOpen !== doorTarget) {
            doorOpen = doorTarget
            syncDoorRotation()
          }
          syncInteriorVisibility(cameraPos ?? null)
        }
        return
      }

      if (shop.visible && (!hp || popping || chips.visible)) {
        if (!hp && t >= respawnAt) {
          hp = maxHp
          crate.visible = popping = true
        }
        if (popping) {
          const u = Math.min(1, (t - respawnAt) / 0.32)
          crate.scale.setScalar(1 + (u - 1) ** 2 * (2.6 * u - 1))
          popping = u < 1
        }
        if (chips.visible) {
          const age = t - hitAt
          const shake = Math.max(0, 1 - age / 0.28) ** 2 * Math.sin(age * 85)
          crate.position.x = origin.x + 0.042 * shake
          crate.rotation.z = 0.12 * shake
          if (flash.visible) {
            flash.visible = age < 0.24
            flash.material.opacity = 0.6 * Math.max(0, 1 - age / 0.24)
            flash.scale.setScalar(1 + age * 3)
          }
          chips.visible = age < 0.48
          if (chips.visible) {
            for (let i = 0; i < chips.count; i++) {
              const angle = i * TAU / chips.count + hp
              const r = 0.22 + age * (0.7 + i * 0.08)
              pose.position.set(r * Math.sin(angle), 0.1 + age * (1.7 + i * 0.11 - 6 * age), r * Math.cos(angle))
              pose.rotation.set(age * 14, angle, age * (9 + i))
              pose.scale.setScalar(1 - age / 0.48)
              pose.updateMatrix()
              chips.setMatrixAt(i, pose.matrix)
            }
            chips.instanceMatrix.needsUpdate = true
          }
        }
      }

      // 平滑門扇阻尼動畫（繞 +Y 轉 0 -> -1.83 rad 向室內 -Z 開啟）
      const dt = lastUpdateT === null || t <= lastUpdateT ? 1 / 60 : clamp(t - lastUpdateT, 0.001, 0.1)
      lastUpdateT = t
      if (!isFar) {
        if (doorOpen !== doorTarget) {
          const rate = doorTarget > doorOpen ? 5.2 : 3.8
          doorOpen += (doorTarget - doorOpen) * (1 - Math.exp(-rate * dt))
          if (Math.abs(doorTarget - doorOpen) < 0.001) doorOpen = doorTarget
        }
        syncDoorRotation()
        syncInteriorVisibility(cameraPos ?? null)
      }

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
      const duskWeight = smoothstep(0.15, 0.85, clamp(dusk, 0, 1))
      const nightWeight = night ? 1.0 : duskWeight
      const glowLevel = lerp(1.24, 1.52, nightWeight) * bloomBoost * (0.985 + 0.015 * Math.sin(t * 1.9))
      flameMat.color.setScalar(lerp(1.32, 1.56, nightWeight) * bloomBoost * flicker)
      fireHaloMat.opacity = lerp(0.24, 0.34, nightWeight) * bloomBoost + 0.06 * Math.sin(t * 5.1)
      glowMat.color.setScalar(glowLevel)
      windowGlowMat.color.setScalar(glowLevel)

      // 主帽與門簷底緣發光縫：白天完全熄滅，黃昏／夜晚平滑亮起
      const eaveOpacity = clamp(nightWeight * 0.88 * bloomBoost * (0.96 + 0.04 * Math.sin(t * 2.1)), 0, 1)
      eaveRimGlowMat.opacity = eaveOpacity
      if (eaveRimMesh) eaveRimMesh.visible = eaveOpacity > 0.005
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      for (const cleanup of asyncCleanups) cleanup()
      asyncCleanups.length = 0
      shop.removeFromParent()
      for (const inst of instancedMeshes) inst.dispose()
      instancedMeshes.clear()
      for (const g of ownedGeometries) g.dispose()
      ownedGeometries.clear()
      for (const m of ownedMaterials) m.dispose()
      ownedMaterials.clear()
      for (const tex of ownedTextures) tex.dispose()
      ownedTextures.clear()
    }
  }
}
