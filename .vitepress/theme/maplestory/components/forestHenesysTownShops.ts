import potionSignUrl from '../assets/shop-potion-sign.webp?url'
import hairSignUrl from '../assets/shop-hair-sign.webp?url'
import beautySignUrl from '../assets/shop-beauty-sign.webp?url'
import fmArchwayUrl from '../assets/fm-archway-sign.webp?url'
import fmVortexUrl from '../assets/fm-portal-vortex.webp?url'
import capGreenUrl from '../assets/shop-mushroom-cap-green.webp?url'
import capPinkUrl from '../assets/shop-mushroom-cap-pink.webp?url'
import atlas3CapUrl from '../assets/atlas3-cap.webp?url'
import atlas3GillUrl from '../assets/atlas3-gill.webp?url'
import lanternWarmGlassUrl from '../assets/lantern-warm-glass.webp?url'
import cottageWindowArchUrl from '../assets/cottage-window-arch.webp?url'
import cabinPotionGlowUrl from '../assets/cabin-potion-glow.webp?url'
import atlasRugUrl from '../assets/atlas-rug.webp?url'
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  ClampToEdgeWrapping,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  DodecahedronGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  Object3D,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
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
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { createNpc3DModel, type Npc3DModelHandle } from './forestNpcModels'
import { crossesShopLeaf, shopPassageClear } from './forestWeaponShopV3'
import type { InteriorLight } from './forestScene'

export type TownShopKey = 'potionShop' | 'hairSalon' | 'beautyShop' | 'freeMarket'

export interface TownShopSpec {
  readonly key: TownShopKey
  readonly zh: string
  readonly en: string
  readonly roomZh: string
  readonly roomEn: string
  readonly doorZh: string
  readonly doorEn: string
  readonly x: number
  readonly y: number
  readonly z: number
  readonly yaw: number
  readonly footprintR: number
  readonly wallR: number
  readonly blendR: number
}

export interface TownShopDoorAnchor {
  doorX: number
  doorY: number
  doorZ: number
  nx: number
  nz: number
}

export interface NearestTownShopDoor {
  key: TownShopKey
  zh: string
  en: string
  dist: number
}

export interface TownShopFloorHeight {
  y: number
  eyeOffset: number
  key: TownShopKey
}

export interface TownShopCollisionResult {
  x: number
  z: number
  hit: boolean
  insideKey: TownShopKey | null
}

export interface HenesysTownShopsOpts {
  pbr?: PbrLike
  getGroundY?: (x: number, z: number) => number
  specOverrides?: Partial<Record<TownShopKey, Partial<Pick<TownShopSpec, 'x' | 'y' | 'z' | 'yaw'>>>>
  onTextureLoad?: () => void
}

export type OutdoorPotionRewardKind = 'redPotion' | 'bluePotion' | 'elixir'

export interface OutdoorPotionInfo {
  remaining: number
  total: number
  nextKind: OutdoorPotionRewardKind
  dist: number
  x: number
  y: number
  z: number
}

export interface OutdoorPotionPilferResult {
  taken: boolean
  kind: OutdoorPotionRewardKind | null
  remaining: number
  total: number
}

interface OutdoorBottle {
  group: Group
  kind: OutdoorPotionRewardKind
  timer: number
}

const DISPLAY = { x: -1.24, y: 0.44, z: 1.88, yaw: 0.32 }
const RESPAWN_SEC = 50
const POP_SEC = 0.25

export interface HenesysTownShopsHandle {
  group: Object3D
  interiorLight: InteriorLight
  specs: readonly TownShopSpec[]
  nearbyOutdoorPotion: (px: number, py: number, pz: number, radius?: number) => OutdoorPotionInfo | null
  pilferOutdoorPotion: (px: number, py: number, pz: number, radius?: number) => OutdoorPotionPilferResult
  confiscateOutdoorPotions: () => void
  getDoorAnchor: (key: TownShopKey) => TownShopDoorAnchor
  getNearestDoor: (wx: number, wz: number, maxDist?: number) => NearestTownShopDoor | null
  toggleDoor: (key: TownShopKey, immediate?: boolean) => boolean
  getInsideShop: (wx: number, wz: number, strict?: boolean) => TownShopSpec | null
  getFloorHeightAt: (wx: number, wz: number) => TownShopFloorHeight | null
  resolveCollision: (
    prevWx: number,
    prevWz: number,
    nextWx: number,
    nextWz: number,
    playerRadius?: number,
  ) => TownShopCollisionResult
  update: (
    t: number,
    dt: number,
    paused: boolean,
    night: boolean,
    dusk: number,
    cameraPos?: { x: number; y: number; z: number },
  ) => void
  dispose: () => void
}

type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }

type PbrKind =
  | 'stone-carved'
  | 'stone-crazy-wall'
  | 'wood-plank'
  | 'timber-carved'
  | 'plaster-cream'
  | 'aged-brass'
  | 'forged-iron'
  | 'mushroom-cap'
  | 'fabric-woven'
  | 'roof-shingle'
  | null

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

export const HENESYS_TOWN_SHOP_SPECS: readonly TownShopSpec[] = [
  {
    key: 'potionShop',
    zh: '藥水商店',
    en: 'Potion Shop',
    roomZh: '藥水商店內',
    roomEn: 'Potion Shop Interior',
    doorZh: '藥水商店門',
    doorEn: 'Potion Shop Door',
    x: 20.5,
    y: -1.32,
    z: 7.8,
    yaw: -2.25,
    footprintR: 3.1,
    wallR: 2.15,
    blendR: 2.0,
  },
  {
    key: 'hairSalon',
    zh: '美髮商店',
    en: 'Hair Salon',
    roomZh: '美髮商店內',
    roomEn: 'Hair Salon Interior',
    doorZh: '美髮商店門',
    doorEn: 'Hair Salon Door',
    x: -23.0,
    y: -1.18,
    z: 9.2,
    yaw: 1.30,
    footprintR: 3.1,
    wallR: 2.15,
    blendR: 2.0,
  },
  {
    key: 'beautyShop',
    zh: '美容商店',
    en: 'Beauty Shop',
    roomZh: '美容商店內',
    roomEn: 'Beauty Shop Interior',
    doorZh: '美容商店門',
    doorEn: 'Beauty Shop Door',
    x: -29.2,
    y: -0.68,
    z: 11.4,
    yaw: 1.05,
    footprintR: 3.1,
    wallR: 2.15,
    blendR: 2.0,
  },
  {
    key: 'freeMarket',
    zh: '自由市場',
    en: 'Free Market',
    roomZh: '自由市場大廳',
    roomEn: 'Free Market Hall',
    doorZh: '自由市場拱門',
    doorEn: 'Free Market Archway',
    x: -12.5,
    y: 1.28,
    z: 34.8,
    yaw: 2.85,
    footprintR: 4.5,
    wallR: 3.35,
    blendR: 2.4,
  },
] as const

const PI = Math.PI
const TAU = PI * 2

const MUSHROOM_DOOR_HALF_WIDTH = 0.46
const MUSHROOM_LEAF_OFFSET_Z = 0.068
const PORCH_INSET = 0.10
const PORCH_OVERHANG = 0.01
const SIGN_PITCH = 0.68
const POTION_OUTER_QUIVER = { x: 1.28, z: 1.84, radius: 0.29 * 1.16 }
const C_WHITE = 0xffffff
const C_CREAM = 0xf6ecd8
const C_IVORY = 0xfcf6ea
const C_STONE_LIGHT = 0xd9d2c5
const C_STONE_MID = 0xb4aba0
const C_STONE_WARM = 0xc6bcb0
const C_OAK = 0x9c643c
const C_OAK_LIGHT = 0xc58a54
const C_OAK_DARK = 0x5c3621
const C_WALNUT = 0x4b2a19
const C_BRASS = 0xe7b958
const C_GOLD = 0xf3cb6a
const C_IRON = 0x3b414d
const C_IRON_DARK = 0x262b34
const C_CRIMSON = 0xc92c34
const C_GOLD_TRIM = 0xeec052
const C_MINT = 0x7fd4a4
const C_ROSE = 0xf4a4bd
const C_SAKURA = 0xf8c6d8
const C_POTION_RED = 0xff3b4d
const C_POTION_ORANGE = 0xff8d2c
const C_POTION_WHITE = 0xf4f8ff
const C_POTION_BLUE = 0x389bff
const C_POTION_GREEN = 0x3ce07b
const C_POTION_ELIXIR = 0xc864ff

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

function makeSolidTexture(r: number, g: number, b: number, srgb: boolean, a = 255): DataTexture {
  const tex = new DataTexture(new Uint8Array([r, g, b, a]), 1, 1, RGBAFormat, UnsignedByteType)
  tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

function createBarberStripeTexture(): Texture {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return makeSolidTexture(240, 240, 248, true)
  }
  const w = 128
  const h = 128
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return makeSolidTexture(240, 240, 248, true)
  ctx.fillStyle = '#f8f8fc'
  ctx.fillRect(0, 0, w, h)
  const stripes = [
    { offset: 0, color: '#d92834' },
    { offset: 64, color: '#2466d6' },
  ]
  for (const s of stripes) {
    ctx.fillStyle = s.color
    for (let k = -2; k <= 3; k++) {
      const base = s.offset + k * w
      ctx.beginPath()
      ctx.moveTo(base, 0)
      ctx.lineTo(base + 24, 0)
      ctx.lineTo(base + 24 + h, h)
      ctx.lineTo(base + h, h)
      ctx.closePath()
      ctx.fill()
    }
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(2, 3)
  tex.needsUpdate = true
  return tex
}

function createFallbackStandard(opts: PbrMatOpts): MeshStandardMaterial {
  const params: MeshStandardMaterialParameters = {}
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

type WallProfileRow = readonly [r: number, y: number, colorHex: number, ao: number]

/**
 * 建構挖開精準真圓拱門洞之旋轉曲面牆（外牆 inward=false 朝外、內牆 inward=true 朝內）。
 * 門洞邊緣精準鎖定於 x = ±doorHalfW 及 y = doorSpringY + sqrt(doorHalfW² - x²)，
 * 零鋸齒、零頂點侵入門洞、零 Z-fighting。
 */
function createArchedCylinderWallGeometry(
  profile: readonly WallProfileRow[],
  doorHalfW: number,
  doorSpringY: number,
  inward: boolean,
  sideSegments = 44,
  spandrelSegments = 22,
): BufferGeometry {
  const nRows = profile.length
  const yMin = profile[0][1]
  const yMax = profile[nRows - 1][1]
  const colTmp = new Color()

  const sampleProfile = (y: number): { r: number; drdy: number; cr: number; cg: number; cb: number } => {
    const yc = clamp(y, yMin, yMax)
    let hi = 1
    while (hi < nRows - 1 && profile[hi][1] < yc) hi++
    const p0 = profile[hi - 1]
    const p1 = profile[hi]
    const dy = Math.max(1e-6, p1[1] - p0[1])
    const t = clamp((yc - p0[1]) / dy, 0, 1)
    const r = lerp(p0[0], p1[0], t)
    const drdy = (p1[0] - p0[0]) / dy
    colTmp.setHex(p0[2])
    const r0 = colTmp.r * p0[3]
    const g0 = colTmp.g * p0[3]
    const b0 = colTmp.b * p0[3]
    colTmp.setHex(p1[2])
    return {
      r,
      drdy,
      cr: lerp(r0, colTmp.r * p1[3], t),
      cg: lerp(g0, colTmp.g * p1[3], t),
      cb: lerp(b0, colTmp.b * p1[3], t),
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
    v: number,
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

  // 1. 主環牆段（精準止於門洞垂直邊 x = ±doorHalfW）
  const sideCols = sideSegments + 1
  for (let row = 0; row < nRows; row++) {
    const y = profile[row][1]
    const s = sampleProfile(y)
    const phiCut = Math.asin(clamp(doorHalfW / Math.max(1e-6, s.r), 0, 0.998))
    const vCoord = (y - yMin) / Math.max(1e-6, yMax - yMin)
    for (let col = 0; col <= sideSegments; col++) {
      const u = col / sideSegments
      const phi = lerp(phiCut, TAU - phiCut, u)
      const x = col === 0 ? doorHalfW : col === sideSegments ? -doorHalfW : s.r * Math.sin(phi)
      const z =
        col === 0 || col === sideSegments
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

  // 2. 拱肩上方弧牆段（Spandrel）：下緣 100% 貼合半圓拱 y = doorSpringY + sqrt(R² - x²)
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
      const yLow =
        cIdx === 0 || cIdx === spandrelSegments
          ? doorSpringY
          : Math.fround(yArch) < yArch
            ? Math.fround(yArch + 1e-6)
            : yArch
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

/** 連接外牆與內牆門洞邊緣的圓拱門洞厚度側壁（Jamb），無縫遮蔽牆厚切口。 */
function createArchDoorJambGeometry(
  outerRAtY: (y: number) => number,
  innerRAtY: (y: number) => number,
  doorHalfW: number,
  floorY: number,
  doorSpringY: number,
  archSegs = 24,
  colorHex = C_STONE_LIGHT,
): BufferGeometry {
  const pathPts: { x: number; y: number; nx: number; ny: number }[] = []
  const sideSteps = 5
  for (let i = 0; i <= sideSteps; i++) {
    const y = lerp(floorY, doorSpringY, i / sideSteps)
    pathPts.push({ x: -doorHalfW, y, nx: 1, ny: 0 })
  }
  for (let i = 1; i < archSegs; i++) {
    const a = PI - (i / archSegs) * PI
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    pathPts.push({
      x: doorHalfW * ca,
      y: doorSpringY + doorHalfW * sa,
      nx: -ca,
      ny: -sa,
    })
  }
  for (let i = 0; i <= sideSteps; i++) {
    const y = lerp(doorSpringY, floorY, i / sideSteps)
    pathPts.push({ x: doorHalfW, y, nx: -1, ny: 0 })
  }

  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const col = new Color(colorHex)

  for (let i = 0; i < pathPts.length; i++) {
    const pt = pathPts[i]
    const rOut = Math.max(doorHalfW + 0.01, outerRAtY(pt.y))
    const rIn = Math.max(doorHalfW + 0.01, innerRAtY(pt.y))
    const zOut = Math.sqrt(Math.max(0, rOut * rOut - pt.x * pt.x)) + 0.012
    const zIn = Math.sqrt(Math.max(0, rIn * rIn - pt.x * pt.x)) - 0.012
    const u = i / Math.max(1, pathPts.length - 1)
    const ao = lerp(0.84, 1.0, smoothstep(floorY, doorSpringY, pt.y))
    positions.push(pt.x, pt.y, zOut, pt.x, pt.y, zIn)
    normals.push(pt.nx, pt.ny, 0, pt.nx, pt.ny, 0)
    colors.push(col.r * ao, col.g * ao, col.b * ao, col.r * ao * 0.94, col.g * ao * 0.94, col.b * ao * 0.94)
    uvs.push(u, 1, u, 0)
  }
  for (let i = 0; i < pathPts.length - 1; i++) {
    const a = i * 2
    const b = a + 1
    const c = a + 3
    const d = a + 2
    indices.push(a, c, b, a, d, c)
  }

  const geo = new BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  return geo
}

/** 開放式「ㄇ」字圓拱門套／封閉拱形窗框（絕無底樑 Z-fighting）。 */
function createArchFrameGeometry(
  outerR: number,
  outerSpring: number,
  innerR: number,
  innerSpring: number,
  bottomBar: number,
  depth: number,
  curveSegments = 22,
  bevel = 0.012,
): BufferGeometry {
  const outer = new Shape()
  if (bottomBar <= 0) {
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
    bevelSegments: 2,
  })
  geo.translate(0, 0, -depth * 0.5)
  geo.computeVertexNormals()
  return geo
}

/** 圓拱實心板（門扇、拱形彩繪窗、鏡面主體）。 */
function createArchPlateGeometry(
  radius: number,
  spring: number,
  depth: number,
  curveSegments = 22,
  bevel = 0.010,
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
    bevelSegments: bevel > 0 ? 2 : 1,
  })
  geo.translate(0, 0, -depth * 0.5)
  normalizePlanarXYUv(geo)
  geo.computeVertexNormals()
  return geo
}

function normalizePlanarXYUv(geo: BufferGeometry): BufferGeometry {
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
    uvs[i * 2] = (pos.getX(i) - minX) / spanX
    uvs[i * 2 + 1] = (pos.getY(i) - minY) / spanY
  }
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  return geo
}

/** 雙面雕花木牌倒角實體：正反兩面均完整正向映射招牌貼圖，側邊映射木框深色防拉伸。 */
function createDoubleSidedSignGeometry(w: number, h: number, d: number, bevel = 0.016): BufferGeometry {
  const geo = new RoundedBoxGeometry(w, h, d, 3, bevel)
  const pos = geo.attributes.position
  const norm = geo.attributes.normal
  const uv = geo.attributes.uv
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const nz = norm.getZ(i)
    if (nz > 0.55) {
      uv.setXY(i, clamp(x / w + 0.5, 0.01, 0.99), clamp(y / h + 0.5, 0.01, 0.99))
      colors[i * 3] = 1
      colors[i * 3 + 1] = 1
      colors[i * 3 + 2] = 1
    } else if (nz < -0.55) {
      uv.setXY(i, clamp(-x / w + 0.5, 0.01, 0.99), clamp(y / h + 0.5, 0.01, 0.99))
      colors[i * 3] = 1
      colors[i * 3 + 1] = 1
      colors[i * 3 + 2] = 1
    } else {
      uv.setXY(i, 0.03, 0.03)
      colors[i * 3] = 0.68
      colors[i * 3 + 1] = 0.58
      colors[i * 3 + 2] = 0.48
    }
  }
  uv.needsUpdate = true
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geo
}

/** 蘑菇屋圓潤大傘帽幾何（採無縫極座標球面 UV 展開，避免接縫擠壓）。 */
function createMushroomCapGeometry(
  maxRadius: number,
  height: number,
  rimDroop: number,
  segments = 36,
  rings = 18,
  uvRepeat = 2.0,
): BufferGeometry {
  const pts: Vector2[] = []
  for (let i = 0; i <= rings; i++) {
    const t = i / rings // 0 = 頂端, 1 = 傘緣下翻
    let r: number
    let y: number
    if (t <= 0.86) {
      const u = t / 0.86
      const theta = u * PI * 0.56
      r = Math.max(0.002, Math.sin(theta) * maxRadius)
      y = Math.cos(theta) * height
    } else {
      const u = (t - 0.86) / 0.14
      r = lerp(maxRadius * Math.sin(PI * 0.56), maxRadius * 0.90, u)
      y = lerp(Math.cos(PI * 0.56) * height, -rimDroop, u)
    }
    pts.push(new Vector2(r, y))
  }
  const geo = new LatheGeometry(pts, segments)
  const pos = geo.attributes.position
  const uvs = new Float32Array(pos.count * 2)
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const rad = Math.hypot(x, z)
    const ang = Math.atan2(z, x)
    const arc = Math.atan2(rad, Math.max(0.05, y + height * 0.35)) / (PI * 0.65)
    uvs[i * 2] = 0.5 + Math.cos(ang) * arc * 0.48 * uvRepeat
    uvs[i * 2 + 1] = 0.5 + Math.sin(ang) * arc * 0.48 * uvRepeat
    const ao = lerp(0.76, 1.04, smoothstep(-rimDroop, height, y))
    colors[i * 3] = ao
    colors[i * 3 + 1] = ao
    colors[i * 3 + 2] = ao
  }
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

/** 紅白條紋嘉年華大帳篷圓頂（自由市場專屬，含柔和下垂蓬瓣弧線與交錯紅白頂點色）。 */
function createCarnivalTentDomeGeometry(
  baseR: number,
  height: number,
  stripes = 16,
  rings = 14,
  colorA = C_CRIMSON,
  colorB = 0xfaf0dc,
): BufferGeometry {
  const cols = stripes * 2
  const positions: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const colA = new Color(colorA)
  const colB = new Color(colorB)

  // 以每條紅／白條紋各自獨立一組四邊形頂點，確保紅白交界銳利乾淨零暈色！
  for (let s = 0; s < cols; s++) {
    const phi0 = (s / cols) * TAU
    const phi1 = ((s + 1) / cols) * TAU
    const baseCol = s % 2 === 0 ? colA : colB
    const baseIdx = positions.length / 3
    for (let r = 0; r <= rings; r++) {
      const t = r / rings // 0 = 底部傘緣, 1 = 頂端金球座
      const sway = Math.sin(t * PI) * 0.14
      const rad = Math.max(0.06, baseR * Math.pow(1 - t, 0.86) - sway * baseR * 0.25)
      const y = height * Math.pow(t, 0.78)
      const scallop = r === 0 ? -0.10 : 0
      const shade = lerp(0.84, 1.06, smoothstep(0, 1, t))
      for (let side = 0; side <= 1; side++) {
        const phi = side === 0 ? phi0 : phi1
        const edgeDip = side === 0 || side === 1 ? 0 : 0
        positions.push(rad * Math.sin(phi), y + scallop + edgeDip, rad * Math.cos(phi))
        colors.push(baseCol.r * shade, baseCol.g * shade, baseCol.b * shade)
        uvs.push(side, t)
      }
    }
    for (let r = 0; r < rings; r++) {
      const a = baseIdx + r * 2
      const b = a + 1
      const c = a + 3
      const d = a + 2
      indices.push(a, b, c, a, c, d)
    }
  }

  const geo = new BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.computeVertexNormals()
  return geo
}

/** 烘焙合批工具（按材質將所有靜態/室內/動態子件合批成極少 Draw Call 網格）。 */
interface BakeEntry {
  node: Group
  shape: BufferGeometry
  tint: Color
}

class BakeSession {
  private buckets = new Map<Material, BakeEntry[]>()
  private readonly tempGeos: Set<BufferGeometry>
  private readonly ownedGeos: Set<BufferGeometry>
  private readonly uvMaterials: Set<Material>

  constructor(
    tempGeos: Set<BufferGeometry>,
    ownedGeos: Set<BufferGeometry>,
    uvMaterials: Set<Material>,
  ) {
    this.tempGeos = tempGeos
    this.ownedGeos = ownedGeos
    this.uvMaterials = uvMaterials
  }

  frame(parent: Group, x = 0, y = 0, z = 0): Group {
    const g = new Group()
    g.position.set(x, y, z)
    parent.add(g)
    return g
  }

  put(
    parent: Group,
    shape: BufferGeometry,
    color: number,
    x = 0,
    y = 0,
    z = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    material: Material,
  ): Group {
    const node = this.frame(parent, x, y, z)
    node.scale.set(sx, sy, sz)
    this.tempGeos.add(shape)
    let list = this.buckets.get(material)
    if (!list) {
      list = []
      this.buckets.set(material, list)
    }
    list.push({ node, shape, tint: new Color(color) })
    return node
  }

  assemble(base: Group, isDynamic: boolean, labelPrefix: string, noShadows = false): void {
    base.updateMatrixWorld(true)
    const invBase = new Matrix4().copy(base.matrixWorld).invert()
    const relMatrix = new Matrix4()
    base.clear()

    const v = new Vector3()
    const nrm = new Vector3()
    const normalMatrix = new Matrix3()
    let idxMesh = 0

    for (const [material, items] of this.buckets) {
      const positions: number[] = []
      const normals: number[] = []
      const colors: number[] = []
      const uvs: number[] = []
      const indices: number[] = []
      const needUv = this.uvMaterials.has(material)

      for (const { node, shape, tint } of items) {
        const start = positions.length / 3
        const posAttr = shape.attributes.position
        const normAttr = shape.attributes.normal
        const colAttr = shape.attributes.color
        const uvAttr = shape.attributes.uv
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
            colors.push(colAttr.getX(i) * tint.r, colAttr.getY(i) * tint.g, colAttr.getZ(i) * tint.b)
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
      if (needUv) {
        geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
      }
      this.ownedGeos.add(geo)

      const mesh = new Mesh(geo, material)
      mesh.name = `${labelPrefix}_${idxMesh++}`
      mesh.castShadow = !isDynamic && !noShadows
      mesh.receiveShadow = !isDynamic && !noShadows
      if (isDynamic || noShadows) mesh.userData.noShadow = true
      base.add(mesh)
    }

    this.buckets.clear()
  }
}

interface SharedPrimitives {
  box: BufferGeometry
  roundBox: BufferGeometry
  cyl: BufferGeometry
  cylSmooth: BufferGeometry
  sphere: BufferGeometry
  cone: BufferGeometry
  rock: BufferGeometry
  disc: BufferGeometry
  torus: BufferGeometry
}

function createSharedPrimitives(tempGeos: Set<BufferGeometry>): SharedPrimitives {
  const prims: SharedPrimitives = {
    box: new BoxGeometry(1, 1, 1),
    roundBox: new RoundedBoxGeometry(1, 1, 1, 2, 0.08),
    cyl: new CylinderGeometry(1, 1, 1, 12),
    cylSmooth: new CylinderGeometry(1, 1, 1, 20),
    sphere: new SphereGeometry(1, 14, 10),
    cone: new ConeGeometry(1, 1, 14),
    rock: new DodecahedronGeometry(1, 0),
    disc: new CircleGeometry(1, 28),
    torus: new TorusGeometry(1, 0.16, 8, 22),
  }
  prims.disc.rotateX(-PI / 2)
  for (const g of Object.values(prims)) tempGeos.add(g)
  return prims
}

interface ShopMaterials {
  stoneCarved: MeshStandardMaterial
  stoneCrazy: MeshStandardMaterial
  plaster: MeshStandardMaterial
  woodPlank: MeshStandardMaterial
  timber: MeshStandardMaterial
  doorTimber: MeshStandardMaterial
  brass: MeshStandardMaterial
  iron: MeshStandardMaterial
  dynMetal: MeshStandardMaterial
  fabric: MeshStandardMaterial
  mirrorMat: MeshStandardMaterial
  glassMat: MeshStandardMaterial
  capOrangeMat: MeshStandardMaterial
  capGreenMat: MeshStandardMaterial
  capPinkMat: MeshStandardMaterial
  gillMat: MeshStandardMaterial
  rugMat: MeshStandardMaterial
  potionSignMat: MeshStandardMaterial
  hairSignMat: MeshStandardMaterial
  beautySignMat: MeshStandardMaterial
  archway: MeshBasicMaterial
  vortex: MeshBasicMaterial
  numbers: MeshBasicMaterial[]
  adverts: MeshBasicMaterial[]
  cloth: MeshBasicMaterial
  barberMat: MeshStandardMaterial
  windowGlowMat: MeshBasicMaterial
  lampGlowMat: MeshBasicMaterial
  potionGlowMat: MeshBasicMaterial
  uvMaterials: Set<Material>
}

interface ShopObstacleBox {
  yaw?: number
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

interface ShopRuntime {
  spec: TownShopSpec
  root: Group
  interiorGroup: Group
  doorHinge: Group | null
  alwaysOpen: boolean
  outerWallR: number
  innerWallR: number
  doorLocalZ: number
  doorHalfPass: number
  floorLocalY: number
  eyeOffset: number
  lightLocalY: number
  obstacles: readonly ShopObstacleBox[]
  entranceObstacles?: readonly ShopObstacleBox[]
  circles?: readonly { x: number; z: number; radius: number }[]
  signPivots: Group[]
  barberSpinPivot?: Group
  merchants?: Npc3DModelHandle[]
  portals?: Mesh[]
  doorOpen: number
  doorTarget: number
  interiorVisible: boolean
}

function buildShopMaterials(
  pbr: PbrLike | undefined,
  isDisposed: () => boolean,
  ownedMaterials: Set<Material>,
  ownedTextures: Set<Texture>,
  onTextureLoad?: () => void,
): ShopMaterials {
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

  const stoneCarved = makeMat({
    kind: 'stone-carved', vertexColors: true, roughness: 0.84, metalness: 0,
    normalScale: 0.68, tileScale: 0.86, albedoStrength: 0.72, envMapIntensity: 0.64, triplanar: true,
  })
  const stoneCrazy = makeMat({
    kind: 'stone-crazy-wall', vertexColors: true, roughness: 0.88, metalness: 0,
    normalScale: 0.76, tileScale: 0.90, albedoStrength: 0.66, envMapIntensity: 0.60, triplanar: true,
  })
  const plaster = makeMat({
    kind: 'plaster-cream', vertexColors: true, roughness: 0.84, metalness: 0,
    normalScale: 0.32, tileScale: 0.72, albedoStrength: 0.68, envMapIntensity: 0.66, triplanar: true,
  })
  const woodPlank = makeMat({
    kind: 'wood-plank', vertexColors: true, roughness: 0.76, metalness: 0,
    normalScale: 0.65, tileScale: 0.88, albedoStrength: 0.64, envMapIntensity: 0.56, triplanar: true,
  })
  const timber = makeMat({
    kind: 'timber-carved', vertexColors: true, roughness: 0.74, metalness: 0,
    normalScale: 0.68, tileScale: 0.96, albedoStrength: 0.58, envMapIntensity: 0.62, triplanar: true,
  })
  const doorTimber = makeMat({
    kind: 'timber-carved', vertexColors: true, roughness: 0.72, metalness: 0,
    normalScale: 0.66, tileScale: 1.0, albedoStrength: 0.58, envMapIntensity: 0.62,
    uvMapped: true, triplanar: false,
  })
  doorTimber.userData.triplanar = false

  const brass = makeMat({
    kind: 'aged-brass', vertexColors: true, roughness: 0.32, metalness: 0.82,
    normalScale: 0.42, tileScale: 1.2, albedoStrength: 0.48, envMapIntensity: 1.10, triplanar: true,
  })
  const iron = makeMat({
    kind: 'forged-iron', vertexColors: true, roughness: 0.36, metalness: 0.84,
    normalScale: 0.42, tileScale: 1.4, albedoStrength: 0.54, envMapIntensity: 1.05, triplanar: true,
  })
  const dynMetal = makeMat({
    kind: 'aged-brass', vertexColors: true, roughness: 0.32, metalness: 0.82,
    normalScale: 0.45, tileScale: 1.4, albedoStrength: 0.52, envMapIntensity: 1.08,
    uvMapped: true, triplanar: false,
  })
  dynMetal.userData.triplanar = false

  const fabric = makeMat({
    kind: 'fabric-woven', vertexColors: true, roughness: 0.88, metalness: 0,
    normalScale: 0.48, tileScale: 1.05, albedoStrength: 0.42, envMapIntensity: 0.48, triplanar: true,
  })

  const mirrorMat = new MeshStandardMaterial({
    color: 0xeaf4ff,
    roughness: 0.08,
    metalness: 0.92,
    envMapIntensity: 1.55,
    vertexColors: true,
  })
  mirrorMat.userData.triplanar = false
  ownedMaterials.add(mirrorMat)

  const glassMat = new MeshStandardMaterial({
    color: 0xdcf4ff,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    vertexColors: true,
  })
  glassMat.userData.triplanar = false
  ownedMaterials.add(glassMat)

  // 佔位貼圖（SSR 無 DOM 時立即渲染出正確主色調）
  const phCapOrange = makeSolidTexture(232, 114, 58, true)
  const phCapGreen = makeSolidTexture(74, 184, 96, true)
  const phCapPink = makeSolidTexture(244, 168, 188, true)
  const phGill = makeSolidTexture(242, 224, 188, true)
  const phRug = makeSolidTexture(196, 86, 78, true)
  const phSignPotion = makeSolidTexture(152, 98, 60, true)
  const phSignHair = makeSolidTexture(216, 186, 142, true)
  const phSignBeauty = makeSolidTexture(246, 206, 214, true)
  const phWindow = makeSolidTexture(255, 228, 164, true)
  const phLamp = makeSolidTexture(255, 240, 192, true)
  const phPotion = makeSolidTexture(255, 255, 255, true)
  const barberTex = createBarberStripeTexture()

  for (const t of [
    phCapOrange, phCapGreen, phCapPink, phGill, phRug,
    phSignPotion, phSignHair, phSignBeauty,
    phWindow, phLamp, phPotion, barberTex,
  ]) {
    ownedTextures.add(t)
  }

  const makeUvMappedStandard = (
    map: Texture,
    roughness: number,
    metalness = 0,
    kind: PbrKind = null,
    subsurface?: number,
  ): MeshStandardMaterial => {
    if (pbr && kind) {
      const m = pbr.create({
        kind,
        map,
        vertexColors: true,
        roughness,
        metalness,
        normalScale: 0.42,
        tileScale: 1.0,
        normalOnly: true,
        albedoStrength: 0,
        envMapIntensity: 0.56,
        subsurface,
        uvMapped: true,
        triplanar: false,
      })
      m.userData.triplanar = false
      return m
    }
    const m = new MeshStandardMaterial({
      color: C_WHITE,
      map,
      vertexColors: true,
      roughness,
      metalness,
      envMapIntensity: 0.56,
    })
    m.userData.triplanar = false
    ownedMaterials.add(m)
    return m
  }

  const capOrangeMat = makeUvMappedStandard(phCapOrange, 0.66, 0, 'mushroom-cap', 0.16)
  const capGreenMat = makeUvMappedStandard(phCapGreen, 0.66, 0, 'mushroom-cap', 0.16)
  const capPinkMat = makeUvMappedStandard(phCapPink, 0.66, 0, 'mushroom-cap', 0.16)
  const gillMat = makeUvMappedStandard(phGill, 0.80, 0, 'mushroom-cap')
  const rugMat = makeUvMappedStandard(phRug, 0.92, 0, 'fabric-woven')
  rugMat.polygonOffset = true
  rugMat.polygonOffsetUnits = -1

  const makeSignMat = (map: Texture, roughness = 0.68): MeshStandardMaterial => {
    const m = new MeshStandardMaterial({
      color: C_WHITE,
      map,
      vertexColors: true,
      roughness,
      metalness: 0.06,
      envMapIntensity: 0.72,
    })
    m.userData.triplanar = false
    ownedMaterials.add(m)
    return m
  }

  const potionSignMat = makeSignMat(phSignPotion, 0.72)
  const hairSignMat = makeSignMat(phSignHair, 0.68)
  const beautySignMat = makeSignMat(phSignBeauty, 0.64)

  const barberMat = new MeshStandardMaterial({
    color: C_WHITE,
    map: barberTex,
    roughness: 0.28,
    metalness: 0.05,
    emissive: 0x333040,
    emissiveIntensity: 0.35,
  })
  barberMat.userData.triplanar = false
  ownedMaterials.add(barberMat)

  const windowGlowMat = new MeshBasicMaterial({
    color: C_WHITE,
    map: phWindow,
    vertexColors: true,
    toneMapped: false,
  })
  windowGlowMat.color.setScalar(1.18)
  windowGlowMat.userData.triplanar = false
  ownedMaterials.add(windowGlowMat)

  const lampGlowMat = new MeshBasicMaterial({
    color: C_WHITE,
    map: phLamp,
    vertexColors: true,
    toneMapped: false,
  })
  lampGlowMat.color.setScalar(1.25)
  lampGlowMat.userData.triplanar = false
  ownedMaterials.add(lampGlowMat)

  const potionGlowMat = new MeshBasicMaterial({
    color: C_WHITE,
    map: phPotion,
    vertexColors: true,
    toneMapped: false,
  })
  potionGlowMat.color.setScalar(1.22)
  potionGlowMat.userData.triplanar = false
  ownedMaterials.add(potionGlowMat)

  // 市場拱門與漩渦貼圖載入前保持透明。
  const marketImage = (map: Texture, transparent = false): MeshBasicMaterial => {
    const material = new MeshBasicMaterial({
      map, transparent, alphaTest: 0.12, side: DoubleSide, toneMapped: false,
    })
    ownedMaterials.add(material)
    ownedTextures.add(map)
    return material
  }
  const archway = marketImage(makeSolidTexture(255, 255, 255, true, 0), true)
  const vortex = marketImage(makeSolidTexture(128, 219, 255, true, 0), true)
  vortex.alphaTest = 0.025
  vortex.depthWrite = false

  const paintedBoard = (
    width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void,
  ): MeshBasicMaterial => {
    const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null
    if (canvas) {
      canvas.width = width
      canvas.height = height
    }
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return marketImage(makeSolidTexture(231, 196, 143, true))
    paint(ctx)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    return marketImage(texture)
  }

  const numbers = Array.from({ length: 6 }, (_, i) => paintedBoard(256, 256, (ctx) => {
    const gold = ctx.createLinearGradient(0, 32, 0, 220)
    gold.addColorStop(0, '#ffffdd')
    gold.addColorStop(0.44, '#fff080')
    gold.addColorStop(0.52, '#ffb913')
    gold.addColorStop(1, '#ffec71')
    ctx.textAlign = 'center'
    ctx.font = '1000 224px "Arial Black", sans-serif'
    ctx.lineJoin = 'round'
    const digit = String(i + 1)
    ctx.lineWidth = 29
    ctx.strokeStyle = '#46220d'
    ctx.strokeText(digit, 128, 219)
    ctx.lineWidth = 19
    ctx.strokeStyle = '#b46113'
    ctx.strokeText(digit, 128, 211)
    ctx.lineWidth = 10
    ctx.strokeStyle = '#fff2a0'
    ctx.strokeText(digit, 128, 205)
    ctx.fillStyle = gold
    ctx.fillText(digit, 128, 205)
  }))

  const cloth = paintedBoard(768, 384, (ctx) => {
    for (let x = 0; x < 768; x += 96) {
      const fold = ctx.createLinearGradient(x, 0, x + 96, 0)
      fold.addColorStop(0, '#e5dacc')
      fold.addColorStop(0.25, '#fffdf4')
      fold.addColorStop(0.72, '#fffef9')
      fold.addColorStop(1, '#e5dacc')
      ctx.fillStyle = fold
      ctx.fillRect(x, 0, 96, 384)
    }
    ctx.fillStyle = '#cf1627'
    ctx.fillRect(0, 350, 768, 7)
    ctx.translate(384, 180)
    ctx.beginPath()
    const edge = [[0, -148], [32, -88], [64, -106], [50, -22], [95, -64], [100, -38],
      [145, -46], [128, -4], [149, 5], [71, 68], [80, 94], [9, 84], [8, 148]]
    for (const [x, y] of edge) ctx.lineTo(x, y)
    for (const [x, y] of edge.reverse()) ctx.lineTo(-x, y)
    ctx.fill()
  })

  const adverts = ['1洞收60%手套攻卷！', '日鏢／雷鏢 破盤出清', '炎魔頭盔帶打 歡迎密', '楓葉武器專賣 收楓幣']
    .map((text) => paintedBoard(1024, 256, (ctx) => {
      for (const [inset, color] of [[0, '#472312'], [9, '#ae6c36'], [23, '#733914'], [32, '#ffe1a2']] as const) {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.roundRect(inset, inset, 1024 - 2 * inset, 256 - 2 * inset, 36 - inset)
        ctx.fill()
      }
      ctx.strokeStyle = '#dfa461'
      ctx.lineWidth = 3
      for (const y of [54, 79, 170, 208]) {
        ctx.beginPath()
        ctx.moveTo(32, y)
        ctx.bezierCurveTo(320, y - 22, 714, y + 16, 992, y)
        ctx.stroke()
      }
      ctx.fillStyle = '#4b210d'
      ctx.textAlign = 'center'
      ctx.font = '900 90px "Microsoft JhengHei", "PingFang TC", sans-serif'
      ctx.fillText(text, 512, 148, 926)
      ctx.strokeStyle = '#844215'
      ctx.lineWidth = 6
      ctx.fillStyle = '#ffce23'
      ctx.beginPath()
      ctx.arc(80, 205, 35, 0, TAU)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#985208'
      ctx.font = '900 44px sans-serif'
      ctx.fillText('M', 80, 220)
      ctx.fillStyle = '#fffdf3'
      ctx.beginPath()
      ctx.moveTo(129, 202)
      ctx.lineTo(164, 172)
      ctx.lineTo(199, 202)
      ctx.lineTo(191, 202)
      ctx.lineTo(191, 231)
      ctx.lineTo(137, 231)
      ctx.lineTo(137, 202)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#99512b'
      ctx.fillRect(157, 208, 14, 23)
    }))

  // SSR 安全非同步載入專屬 Nano Banana 與既有貼圖
  if (typeof document !== 'undefined') {
    const loader = new TextureLoader()
    const loadTrackedTex = (url: string, repeat: boolean, apply: (tex: Texture) => void): void => {
      const pending = loader.load(
        url,
        (tex: Texture) => {
          if (isDisposed()) {
            if (tex !== pending) tex.dispose()
            return
          }
          tex.colorSpace = SRGBColorSpace
          tex.wrapS = repeat ? RepeatWrapping : ClampToEdgeWrapping
          tex.wrapT = repeat ? RepeatWrapping : ClampToEdgeWrapping
          tex.anisotropy = 4
          tex.needsUpdate = true
          ownedTextures.add(tex)
          apply(tex)
          onTextureLoad?.()
        },
        undefined,
        () => {
          // 保留佔位純色貼圖
        },
      )
      ownedTextures.add(pending)
    }

    loadTrackedTex(potionSignUrl, false, (t) => { potionSignMat.map = t; potionSignMat.needsUpdate = true })
    loadTrackedTex(hairSignUrl, false, (t) => { hairSignMat.map = t; hairSignMat.needsUpdate = true })
    loadTrackedTex(beautySignUrl, false, (t) => { beautySignMat.map = t; beautySignMat.needsUpdate = true })
    loadTrackedTex(fmArchwayUrl, false, (t) => { archway.map = t; archway.needsUpdate = true })
    loadTrackedTex(fmVortexUrl, false, (t) => { vortex.map = t; vortex.needsUpdate = true })
    loadTrackedTex(capGreenUrl, true, (t) => { capGreenMat.map = t; capGreenMat.needsUpdate = true })
    loadTrackedTex(capPinkUrl, true, (t) => { capPinkMat.map = t; capPinkMat.needsUpdate = true })
    loadTrackedTex(atlas3CapUrl, true, (t) => { capOrangeMat.map = t; capOrangeMat.needsUpdate = true })
    loadTrackedTex(atlas3GillUrl, true, (t) => { gillMat.map = t; gillMat.needsUpdate = true })
    loadTrackedTex(atlasRugUrl, false, (t) => { rugMat.map = t; rugMat.needsUpdate = true })
    loadTrackedTex(cottageWindowArchUrl, false, (t) => { windowGlowMat.map = t; windowGlowMat.needsUpdate = true })
    loadTrackedTex(lanternWarmGlassUrl, true, (t) => { lampGlowMat.map = t; lampGlowMat.needsUpdate = true })
    loadTrackedTex(cabinPotionGlowUrl, false, (t) => { potionGlowMat.map = t; potionGlowMat.needsUpdate = true })
  }

  const uvMaterials = new Set<Material>([
    doorTimber, dynMetal, capOrangeMat, capGreenMat, capPinkMat, gillMat, rugMat,
    potionSignMat, hairSignMat, beautySignMat, barberMat,
    windowGlowMat, lampGlowMat, potionGlowMat, archway, ...numbers, ...adverts, cloth,
  ])

  return {
    stoneCarved, stoneCrazy, plaster, woodPlank, timber, doorTimber,
    brass, iron, dynMetal, fabric, mirrorMat, glassMat,
    capOrangeMat, capGreenMat, capPinkMat, gillMat, rugMat,
    potionSignMat, hairSignMat, beautySignMat, barberMat,
    windowGlowMat, lampGlowMat, potionGlowMat, archway, vortex, numbers, adverts, cloth,
    uvMaterials,
  }
}

function sampleProfileRadius(profile: readonly WallProfileRow[], y: number): number {
  const yc = clamp(y, profile[0][1], profile[profile.length - 1][1])
  let hi = 1
  while (hi < profile.length - 1 && profile[hi][1] < yc) hi++
  const p0 = profile[hi - 1]
  const p1 = profile[hi]
  const t = clamp((yc - p0[1]) / Math.max(1e-6, p1[1] - p0[1]), 0, 1)
  return lerp(p0[0], p1[0], t)
}

/** 懸吊雙面雕花商店木牌（含鍛鐵支架＋吊鏈＋動態微風擺動樞軸）。 */
function buildHangingSign(
  parent: Group,
  makeBake: () => BakeSession,
  prims: SharedPrimitives,
  mats: ShopMaterials,
  signMat: MeshStandardMaterial,
  anchorPos: readonly [number, number, number],
  boardW: number,
  boardH: number,
  boardD: number,
  label: string,
): Group {
  const bake = makeBake()
  const pivot = new Group()
  pivot.name = `${label}_sign_pivot`
  pivot.position.set(anchorPos[0], anchorPos[1], anchorPos[2])
  pivot.rotation.x = SIGN_PITCH
  parent.add(pivot)

  const linkGeo = new TorusGeometry(0.028, 0.008, 5, 10)
  const boardGeo = createDoubleSidedSignGeometry(boardW, boardH, boardD, 0.016)
  const chainHalfX = boardW * 0.34
  for (const sx of [-chainHalfX, chainHalfX]) {
    bake.put(pivot, linkGeo, C_IRON, sx, -0.033, 0, 1, 1.15, 1, mats.dynMetal).rotation.y = 0.1
  }
  // 短鍊讓招牌底緣高於門前 1.40 m 的視線。
  const boardTop = -0.064
  const boardCenterY = boardTop - boardH * 0.5
  bake.put(pivot, boardGeo, C_WHITE, 0, boardCenterY, 0, 1, 1, 1, signMat)
  // 四角黃銅鉚釘與吊環
  for (const sx of [-1, 1]) {
    bake.put(pivot, linkGeo, C_BRASS, sx * chainHalfX, boardTop, 0, 0.9, 0.9, 0.9, mats.dynMetal).rotation.y = PI * 0.5
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        bake.put(
          pivot,
          prims.sphere,
          C_BRASS,
          sx * (boardW * 0.44),
          boardCenterY + sy * (boardH * 0.42),
          sz * (boardD * 0.5 + 0.006),
          0.016,
          0.016,
          0.010,
          mats.dynMetal,
        )
      }
    }
  }
  bake.assemble(pivot, true, `${label}_sign`, true)
  return pivot
}

/** 動態向內推開圓拱木門扇（triplanar: false, uvMapped: true, castShadow: false）。 */
function buildAnimatedArchDoor(
  parent: Group,
  makeBake: () => BakeSession,
  prims: SharedPrimitives,
  mats: ShopMaterials,
  doorHalfW: number,
  doorSpringY: number,
  floorY: number,
  doorZ: number,
  woodHex: number,
  trimHex: number,
  label: string,
): Group {
  const bake = makeBake()
  const bevel = 0.009
  const lift = 0.024
  const leafHalfW = doorHalfW - bevel - 0.014
  const leafSpring = doorSpringY - floorY - lift
  const hinge = new Group()
  hinge.name = `${label}_door_hinge`
  // 轉軸靠內牆，門板與五金一起偏置，讓拱肩在轉向時退出門洞。
  hinge.position.set(leafHalfW, floorY + lift, doorZ - 0.17)
  parent.add(hinge)

  const leaf = bake.frame(hinge, 0, 0, MUSHROOM_LEAF_OFFSET_Z)
  const cx = -leafHalfW
  const leafGeo = createArchPlateGeometry(leafHalfW, leafSpring, 0.058, 22, bevel)
  bake.put(leaf, leafGeo, woodHex, cx, 0, 0, 1, 1, 1, mats.doorTimber)

  // 正反兩面垂直拼接木板條（避免共面 Z-fighting）
  for (let i = -3; i <= 3; i++) {
    const px = i * (leafHalfW * 0.25)
    const archH = leafSpring + Math.sqrt(Math.max(0, (leafHalfW - 0.03) ** 2 - px * px))
    const col = i % 2 === 0 ? woodHex : trimHex
    bake.put(leaf, prims.roundBox, col, cx + px, archH * 0.5 + 0.01, 0.036, 0.088, archH - 0.04, 0.018, mats.doorTimber)
    bake.put(leaf, prims.roundBox, col, cx + px, archH * 0.5 + 0.01, -0.036, 0.088, archH - 0.04, 0.018, mats.doorTimber)
  }
  // 內側上下橫補強木條
  bake.put(leaf, prims.roundBox, C_WALNUT, cx, 0.22, -0.048, leafHalfW * 1.72, 0.06, 0.018, mats.doorTimber)
  bake.put(leaf, prims.roundBox, C_WALNUT, cx, leafSpring - 0.06, -0.048, leafHalfW * 1.72, 0.06, 0.018, mats.doorTimber)

  // 正反面暖光圓形窺視窗＋黃銅窗環
  const peekY = leafSpring - 0.02
  const ringGeo = new TorusGeometry(0.115, 0.016, 6, 18)
  for (const side of [-1, 1]) {
    bake.put(leaf, ringGeo, C_BRASS, cx, peekY, side * 0.048, 1, 1, 1, mats.dynMetal)
    const pane = bake.put(leaf, prims.disc, 0xffedb8, cx, peekY, side * 0.050, 0.105, 1, 0.105, mats.windowGlowMat)
    pane.rotation.x = side > 0 ? PI * 0.5 : -PI * 0.5
    // 黃銅把手與鎖座
    bake.put(leaf, prims.sphere, C_BRASS, cx - leafHalfW * 0.62, 0.72, side * 0.060, 0.034, 0.034, 0.026, mats.dynMetal)
    bake.put(leaf, prims.cylSmooth, C_BRASS, cx - leafHalfW * 0.62, 0.72, side * 0.074, 0.014, 0.072, 0.014, mats.dynMetal).rotation.z = PI * 0.5
  }
  // 鉸鏈軸套
  for (const hy of [0.24, leafSpring - 0.08]) {
    bake.put(hinge, prims.cylSmooth, C_BRASS, 0, hy, 0, 0.018, 0.10, 0.018, mats.dynMetal)
    bake.put(leaf, prims.roundBox, C_BRASS, -0.095, hy, -0.046, 0.18, 0.045, 0.014, mats.dynMetal)
  }

  bake.assemble(hinge, true, `${label}_door`, true)
  return hinge
}

/** 建構一盞圓拱發光側窗＋窗台花箱。 */
function addArchedWindowWithFlowerBox(
  parent: Group,
  bake: BakeSession,
  prims: SharedPrimitives,
  mats: ShopMaterials,
  wallRadius: number,
  angleY: number,
  winY: number,
  frameHex: number,
  boxHex: number,
  flowerHexA: number,
  flowerHexB: number,
): void {
  const wg = bake.frame(parent, wallRadius * Math.sin(angleY), winY, wallRadius * Math.cos(angleY))
  wg.rotation.y = angleY

  const frameGeo = createArchFrameGeometry(0.32, 0.34, 0.24, 0.34, 0.055, 0.14, 18, 0.010)
  const glassGeo = createArchPlateGeometry(0.245, 0.33, 0.025, 18, 0)
  bake.put(wg, frameGeo, frameHex, 0, 0, 0.04, 1, 1, 1, mats.timber)
  bake.put(wg, glassGeo, 0xffefbe, 0, 0.045, 0.03, 1, 1, 1, mats.windowGlowMat)
  // 窗格十字木條
  bake.put(wg, prims.roundBox, frameHex, 0, 0.30, 0.06, 0.48, 0.032, 0.034, mats.timber)
  bake.put(wg, prims.roundBox, frameHex, 0, 0.30, 0.06, 0.032, 0.50, 0.034, mats.timber)
  // 窗台花箱＋綠葉與雙色小花球
  bake.put(wg, prims.roundBox, boxHex, 0, -0.05, 0.14, 0.64, 0.15, 0.20, mats.timber)
  bake.put(wg, prims.roundBox, 0x4b3322, 0, 0.015, 0.14, 0.58, 0.04, 0.16, mats.stoneCrazy)
  for (let i = -2; i <= 2; i++) {
    const fx = i * 0.115
    bake.put(wg, prims.rock, 0x46883a, fx, 0.06, 0.14 + (i % 2) * 0.02, 0.075, 0.06, 0.075, mats.fabric)
    bake.put(wg, prims.sphere, i % 2 === 0 ? flowerHexA : flowerHexB, fx + 0.015, 0.115, 0.15, 0.044, 0.042, 0.044, mats.fabric)
  }
}

/** 前三棟蘑菇商店共用圓形建築基礎外殼＋內壁（精準真圓拱門洞、零鋸齒、下探基座）。 */
interface MushroomShellOpts {
  label: string
  wallHex: number
  trimHex: number
  capMat: MeshStandardMaterial
  capTint: number
  spotHex: number | null
  windowBoxHex: number
  flowerHexA: number
  flowerHexB: number
  signMat: MeshStandardMaterial
  floorHexA: number
  floorHexB: number
  rugTint: number
  doorWoodHex: number
}

// 圓基座在門前退到門檻，讓兩段石踏面沿行走高度連續下坡。
function addStonePorch(
  bake: BakeSession, parent: Group, mats: ShopMaterials,
  floorY: number, doorZ: number, outerR: number, width: number,
  layers: readonly [radius: number, bottom: number, top: number][],
): void {
  const start = doorZ - PORCH_INSET
  const end = outerR + 0.36
  for (const [layer, [radius, bottom, top]] of layers.entries()) {
    const base = new CylinderGeometry(radius, radius, top - bottom, 20)
    const pos = base.attributes.position
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getX(i)) < width / 2 && pos.getZ(i) > start) pos.setZ(i, start)
    }
    base.computeVertexNormals()
    const upper = layer > 0
    bake.put(parent, base, upper ? C_STONE_LIGHT : C_STONE_MID, 0, (bottom + top) / 2, 0,
      1, 1, 1, upper ? mats.stoneCarved : mats.stoneCrazy)
  }
  // 前後各延伸 1 cm，收進地面和門檻下方。
  const depth = (end - start) / 2 + PORCH_OVERHANG
  for (let i = 0; i < 2; i++) {
    const step = new BoxGeometry(width - (1 - i) * 0.12, 0.24, depth, 1, 1, 8)
    const mid = (start + end) / 2 + (i - 0.5) * depth
    const pos = step.attributes.position
    for (let j = 0; j < pos.count; j++) {
      const rise = 1 - smoothstep(start, end, mid + pos.getZ(j))
      pos.setY(j, pos.getY(j) - 0.12 + floorY * rise)
    }
    step.computeVertexNormals()
    bake.put(parent, step, i ? C_STONE_WARM : C_STONE_LIGHT, 0, 0, mid, 1, 1, 1, mats.stoneCarved)
  }
}

function buildMushroomShopShell(
  shopRoot: Group,
  exteriorGroup: Group,
  interiorGroup: Group,
  extBake: BakeSession,
  intBake: BakeSession,
  makeBake: () => BakeSession,
  prims: SharedPrimitives,
  mats: ShopMaterials,
  opts: MushroomShellOpts,
): {
  doorHinge: Group
  signPivot: Group
  outerWallR: number
  innerWallR: number
  doorLocalZ: number
  floorLocalY: number
} {
  const floorY = 0.14
  const doorLocalZ = 1.66
  const outerWallR = 1.92
  const doorHalfW = MUSHROOM_DOOR_HALF_WIDTH
  const doorSpringY = 1.36

  // 外牆剖面（y ∈ [0.14, 2.28] 均精準開真圓拱門洞）
  const outerProfile: readonly WallProfileRow[] = [
    [1.82, 0.14, opts.wallHex, 0.84],
    [1.86, 0.48, opts.wallHex, 0.94],
    [1.88, 1.06, opts.wallHex, 1.00],
    [1.84, 1.62, opts.wallHex, 0.98],
    [1.76, 2.08, opts.wallHex, 0.92],
    [1.70, 2.28, opts.wallHex, 0.85],
  ]
  const innerProfile: readonly WallProfileRow[] = [
    [1.56, 0.14, opts.wallHex, 0.80],
    [1.60, 0.56, opts.wallHex, 0.92],
    [1.62, 1.06, opts.wallHex, 0.98],
    [1.58, 1.62, opts.wallHex, 0.96],
    [1.50, 2.08, opts.wallHex, 0.88],
    [1.46, 2.28, opts.wallHex, 0.82],
  ]

  // 1. 石砌圓基座與門前踏面（石盤頂面低於木地板 18mm 並由 40mm 厚木板嚴密覆蓋，杜絕地板 Z-fighting）
  addStonePorch(extBake, exteriorGroup, mats, floorY, doorLocalZ, outerWallR, 1.38, [
    [1.98, -0.42, floorY - 0.018],
  ])
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU
    if (Math.cos(a) > 0.86 && Math.abs(Math.sin(a)) < 0.34) continue
    const st = extBake.put(
      exteriorGroup,
      prims.roundBox,
      i % 2 === 0 ? C_STONE_LIGHT : C_STONE_WARM,
      1.94 * Math.sin(a),
      0.04,
      1.94 * Math.cos(a),
      0.52,
      0.24,
      0.22,
      mats.stoneCarved,
    )
    st.rotation.y = a
  }

  // 2. 外牆與門洞側壁 Jamb
  const outerWallGeo = createArchedCylinderWallGeometry(outerProfile, doorHalfW, doorSpringY, false, 44, 22)
  extBake.put(exteriorGroup, outerWallGeo, C_WHITE, 0, 0, 0, 1, 1, 1, mats.plaster)

  const jambGeo = createArchDoorJambGeometry(
    (y) => sampleProfileRadius(outerProfile, y),
    (y) => sampleProfileRadius(innerProfile, y),
    doorHalfW,
    floorY,
    doorSpringY,
    24,
    C_STONE_LIGHT,
  )
  extBake.put(exteriorGroup, jambGeo, C_WHITE, 0, 0, 0, 1, 1, 1, mats.stoneCarved)

  const doorFrameGeo = createArchFrameGeometry(doorHalfW + 0.16, doorSpringY - floorY, doorHalfW + 0.024, doorSpringY - floorY, 0, 0.24, 28, 0.015)
  extBake.put(exteriorGroup, doorFrameGeo, opts.trimHex, 0, floorY, 1.82, 1, 1, 1, mats.timber)

  const eave = extBake.frame(exteriorGroup, 0, 1.95, 2.05)
  const eaveRoof = extBake.put(eave, prims.roundBox, opts.trimHex, 0, 0.065, -0.08, 1.36, 0.06, 0.30, mats.timber)
  eaveRoof.rotation.x = 0.26
  for (const sx of [-0.56, 0.56]) {
    const brace = extBake.put(eave, prims.roundBox, C_OAK_DARK, sx, -0.06, -0.06, 0.07, 0.30, 0.08, mats.timber)
    brace.rotation.x = -0.58
  }
  for (const sx of [-0.74, 0.74]) {
    extBake.put(exteriorGroup, prims.roundBox, C_IRON, sx, 1.36, 1.78, 0.05, 0.05, 0.18, mats.iron)
    extBake.put(exteriorGroup, prims.sphere, 0xfff0be, sx, 1.26, 1.86, 0.072, 0.086, 0.072, mats.lampGlowMat)
    extBake.put(exteriorGroup, prims.cone, C_IRON_DARK, sx, 1.35, 1.86, 0.095, 0.075, 0.095, mats.iron)
  }

  // 3. 左右兩側暖光拱形窗＋花箱
  addArchedWindowWithFlowerBox(exteriorGroup, extBake, prims, mats, 1.85, 1.22, 0.86, opts.trimHex, opts.windowBoxHex, opts.flowerHexA, opts.flowerHexB)
  addArchedWindowWithFlowerBox(exteriorGroup, extBake, prims, mats, 1.85, -1.22, 0.86, opts.trimHex, opts.windowBoxHex, opts.flowerHexA, opts.flowerHexB)
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU
    if (Math.cos(a) > 0.84) continue
    const rib = extBake.put(exteriorGroup, prims.roundBox, opts.trimHex, 1.78 * Math.sin(a), 2.12, 1.78 * Math.cos(a), 0.56, 0.10, 0.10, mats.timber)
    rib.rotation.y = a
  }

  // 4. 蘑菇大傘帽＋菌褶底盤
  const capGeo = createMushroomCapGeometry(2.88, 1.92, 0.34, 38, 18, 2.2)
  extBake.put(exteriorGroup, capGeo, opts.capTint, 0, 2.38, 0, 1, 1, 1, opts.capMat)
  const gillDisc = extBake.put(exteriorGroup, prims.disc, 0xf8ebcf, 0, 2.12, 0, 2.62, 1, 2.62, mats.gillMat)
  gillDisc.rotation.x = PI
  if (opts.spotHex !== null) {
    const spots: readonly [ang: number, elev: number, rad: number][] = [
      [0.2, 0.42, 0.34], [1.1, 0.58, 0.28], [2.1, 0.36, 0.36], [3.0, 0.62, 0.26],
      [3.9, 0.40, 0.32], [4.9, 0.55, 0.29], [5.6, 0.34, 0.30], [0.7, 0.82, 0.24],
      [2.5, 0.80, 0.25], [4.4, 0.78, 0.24],
    ]
    for (const [ang, elev, sr] of spots) {
      const theta = (1 - elev) * PI * 0.50
      const rr = Math.sin(theta) * 2.84
      const yy = 2.38 + Math.cos(theta) * 1.90
      const sp = extBake.put(exteriorGroup, prims.sphere, opts.spotHex, rr * Math.sin(ang), yy, rr * Math.cos(ang), sr, sr * 0.46, sr, mats.plaster)
      sp.lookAt(0, 2.38, 0)
    }
  }
  extBake.put(exteriorGroup, prims.cylSmooth, opts.trimHex, 0.92, 4.10, -0.78, 0.22, 0.62, 0.22, mats.stoneCarved)
  extBake.put(exteriorGroup, prims.cylSmooth, C_STONE_LIGHT, 0.92, 4.42, -0.78, 0.28, 0.12, 0.28, mats.stoneCarved)
  extBake.put(exteriorGroup, prims.cyl, C_IRON, 0, 2.08, 2.49, 0.025, 0.76, 0.025, mats.iron).rotation.z = PI * 0.5
  for (const sx of [-0.34, 0.34]) {
    extBake.put(exteriorGroup, prims.cyl, C_IRON, sx, 2.08, 2.10, 0.022, 0.82, 0.022, mats.iron).rotation.x = PI * 0.5
  }

  // 5. 室內基底：法線朝內之精準門洞內壁、天花、橡木拼接地板與圓地毯
  const innerWallGeo = createArchedCylinderWallGeometry(innerProfile, doorHalfW, doorSpringY, true, 40, 20)
  intBake.put(interiorGroup, innerWallGeo, C_WHITE, 0, 0, 0, 1, 1, 1, mats.plaster)
  const ceil = intBake.put(interiorGroup, prims.disc, 0xe8d0aa, 0, 2.26, 0, 1.54, 1, 1.54, mats.woodPlank)
  ceil.rotation.x = PI
  const plankCount = 11
  const floorR = 1.62
  const plankW = (floorR * 2) / plankCount
  for (let i = 0; i < plankCount; i++) {
    const px = -floorR + (i + 0.5) * plankW
    const chord = Math.sqrt(Math.max(0.01, floorR * floorR - px * px))
    const zMin = -chord
    const zMax = Math.min(chord, doorLocalZ - 0.10)
    const len = Math.max(0.12, zMax - zMin)
    intBake.put(
      interiorGroup,
      prims.roundBox,
      i % 2 === 0 ? opts.floorHexA : opts.floorHexB,
      px,
      floorY - 0.020,
      (zMin + zMax) * 0.5,
      plankW - 0.012,
      0.04,
      len,
      mats.woodPlank,
    )
  }
  // 圓地毯抬高 8mm 於橡木地板頂面之上，徹底消除藥水／美髮／美容店地板與地毯共面閃爍
  intBake.put(interiorGroup, prims.disc, opts.rugTint, 0, floorY + 0.008, 0.12, 0.96, 1, 0.96, mats.rugMat)
  intBake.put(interiorGroup, prims.cyl, C_BRASS, 0, 2.12, 0, 0.018, 0.28, 0.018, mats.brass)
  intBake.put(interiorGroup, prims.sphere, 0xfff3c8, 0, 1.94, 0, 0.14, 0.12, 0.14, mats.lampGlowMat)
  intBake.put(interiorGroup, prims.cone, C_BRASS, 0, 2.02, 0, 0.22, 0.10, 0.22, mats.brass)

  // 懸吊雙面木牌與動態圓拱門扇（直接掛於 shopRoot 下，不受 exteriorGroup.clear() 清除！）
  const signPivot = buildHangingSign(
    shopRoot,
    makeBake,
    prims,
    mats,
    opts.signMat,
    [0, 2.08, 2.49],
    0.68,
    0.448,
    0.08,
    opts.label,
  )
  const doorHinge = buildAnimatedArchDoor(
    shopRoot,
    makeBake,
    prims,
    mats,
    doorHalfW,
    doorSpringY,
    floorY,
    doorLocalZ,
    opts.doorWoodHex,
    opts.trimHex,
    opts.label,
  )

  return {
    doorHinge,
    signPivot,
    outerWallR,
    innerWallR: 1.54,
    doorLocalZ,
    floorLocalY: floorY,
  }
}

/** 精緻發光藥水瓶（圓瓶身＋瓶頸＋軟木塞＋標籤）。 */
function addPotionBottle(
  parent: Group,
  bake: BakeSession,
  prims: SharedPrimitives,
  mats: ShopMaterials,
  x: number,
  y: number,
  z: number,
  scale: number,
  liquidHex: number,
): void {
  const b = bake.frame(parent, x, y, z)
  b.scale.setScalar(scale)
  bake.put(b, prims.sphere, liquidHex, 0, 0.065, 0, 0.068, 0.068, 0.068, mats.potionGlowMat)
  bake.put(b, prims.cylSmooth, 0xeef8ff, 0, 0.145, 0, 0.024, 0.055, 0.024, mats.glassMat)
  bake.put(b, prims.cyl, C_OAK_LIGHT, 0, 0.180, 0, 0.022, 0.032, 0.022, mats.timber)
}

/** 1. 藥水商店（Potion Shop） */
function buildPotionShop(
  spec: TownShopSpec,
  parent: Group,
  makeBake: () => BakeSession,
  prims: SharedPrimitives,
  bottles: OutdoorBottle[],
  mats: ShopMaterials,
): ShopRuntime {
  const extBake = makeBake()
  const intBake = makeBake()
  const root = new Group()
  root.name = 'Henesys_PotionShop'
  root.position.set(spec.x, spec.y, spec.z)
  root.rotation.y = spec.yaw
  parent.add(root)

  const exteriorGroup = new Group()
  exteriorGroup.name = 'potion_shop_exterior'
  root.add(exteriorGroup)

  const interiorGroup = new Group()
  interiorGroup.name = 'potion_shop_interior'
  interiorGroup.visible = false
  root.add(interiorGroup)

  const shell = buildMushroomShopShell(root, exteriorGroup, interiorGroup, extBake, intBake, makeBake, prims, mats, {
    label: 'potion',
    wallHex: C_CREAM,
    trimHex: C_OAK,
    capMat: mats.capOrangeMat,
    capTint: 0xff9e66,
    spotHex: 0xfff3d4,
    windowBoxHex: C_OAK_DARK,
    flowerHexA: 0xff7052,
    flowerHexB: 0xffe26a,
    signMat: mats.potionSignMat,
    floorHexA: 0xa46c3e,
    floorHexB: 0x8e5932,
    rugTint: 0xe68468,
    doorWoodHex: C_OAK,
  })

  {
    const crate = extBake.frame(exteriorGroup, DISPLAY.x, 0, DISPLAY.z)
    crate.rotation.y = DISPLAY.yaw
    extBake.put(crate, prims.roundBox, C_OAK_LIGHT, 0, 0.22, 0, 0.56, 0.44, 0.44, mats.timber)
    extBake.put(crate, prims.roundBox, C_OAK_DARK, 0, 0.42, 0, 0.58, 0.06, 0.46, mats.timber)
    const quiver = extBake.frame(exteriorGroup, POTION_OUTER_QUIVER.x, 0, POTION_OUTER_QUIVER.z)
    extBake.put(quiver, prims.cylSmooth, C_OAK, 0, 0.34, 0, 0.28, 0.68, 0.28, mats.timber)
    extBake.put(quiver, prims.torus, C_IRON, 0, 0.18, 0, 0.29, 0.29, 0.29, mats.iron).rotation.x = PI * 0.5
    extBake.put(quiver, prims.torus, C_IRON, 0, 0.52, 0, 0.29, 0.29, 0.29, mats.iron).rotation.x = PI * 0.5
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU
      const arrow = extBake.frame(quiver, 0.12 * Math.sin(a), 0.64, 0.12 * Math.cos(a))
      arrow.rotation.order = 'YXZ'
      arrow.rotation.set(0.14 + i * 0.036, a, 0)
      const tip = 0.32 + (i % 3) * 0.045
      extBake.put(arrow, prims.cyl, C_OAK_LIGHT, 0, tip * 0.5 - 0.04, 0, 0.009, tip + 0.08, 0.009, mats.timber)
      for (const side of [-1, 1]) {
        const vane = extBake.put(arrow, prims.sphere, i % 2 ? 0xa04931 : 0xffefcf, side * 0.018, tip - 0.075, 0, 0.016, 0.069, 0.005, mats.fabric)
        vane.rotation.z = -side * 0.21
      }
    }
  }
  extBake.assemble(exteriorGroup, false, 'potion_ext')

  // assemble clears its base, so attach the bottles after baking the crate.
  const display = new Group()
  display.position.set(DISPLAY.x, DISPLAY.y, DISPLAY.z)
  display.rotation.y = DISPLAY.yaw
  exteriorGroup.add(display)
  const stock = (x: number, z: number, scale: number, color: number, kind: OutdoorPotionRewardKind) => {
    const group = new Group()
    group.name = `potion_display_${bottles.length}`
    group.position.set(x, 0, z)
    display.add(group)
    const bake = makeBake()
    addPotionBottle(group, bake, prims, mats, 0, 0, 0, scale, color)
    bake.assemble(group, false, group.name)
    bottles.push({ group, kind, timer: -POP_SEC })
  }
  stock(-0.15, 0.04, 1.05, C_POTION_RED, 'redPotion')
  stock(0, -0.05, 1.12, C_POTION_BLUE, 'bluePotion')
  stock(0.15, 0.05, 0.98, C_POTION_GREEN, 'elixir')
  stock(-0.06, 0.11, 0.90, C_POTION_ORANGE, 'redPotion')


  const shelfAngles = [-1.45, 1.45]
  const potionPalette = [
    C_POTION_RED, C_POTION_ORANGE, C_POTION_WHITE,
    C_POTION_BLUE, C_POTION_GREEN, C_POTION_ELIXIR,
  ]
  for (let sIdx = 0; sIdx < shelfAngles.length; sIdx++) {
    const ang = shelfAngles[sIdx]
    const rack = intBake.frame(interiorGroup, 1.18 * Math.sin(ang), shell.floorLocalY, 1.18 * Math.cos(ang))
    rack.rotation.y = ang + PI
    intBake.put(rack, prims.roundBox, C_OAK_DARK, 0, 0.62, -0.10, 0.96, 1.24, 0.06, mats.timber)
    for (const sx of [-0.45, 0.45]) {
      intBake.put(rack, prims.roundBox, C_OAK, sx, 0.62, 0, 0.07, 1.24, 0.26, mats.timber)
    }
    for (const sy of [0.10, 0.56, 0.98, 1.22]) {
      intBake.put(rack, prims.roundBox, C_OAK_LIGHT, 0, sy, 0.02, 0.94, 0.055, 0.28, mats.timber)
    }
    for (let row = 0; row < 2; row++) {
      const py = row === 0 ? 0.59 : 1.01
      for (let i = 0; i < 6; i++) {
        const px = -0.34 + i * 0.136
        const color = potionPalette[(i + row * 3 + sIdx) % potionPalette.length]
        addPotionBottle(rack, intBake, prims, mats, px, py, 0.04, 0.88 + (i % 2) * 0.14, color)
      }
    }
  }

  {
    const counter = intBake.frame(interiorGroup, 0, shell.floorLocalY, -0.56)
    intBake.put(counter, prims.roundBox, C_OAK, 0, 0.40, 0, 1.38, 0.78, 0.40, mats.timber)
    intBake.put(counter, prims.roundBox, C_OAK_LIGHT, 0, 0.81, 0.02, 1.48, 0.07, 0.48, mats.timber)
    intBake.put(counter, prims.roundBox, 0xf6e7c4, -0.32, 0.855, 0.02, 0.34, 0.016, 0.24, mats.plaster)
    intBake.put(counter, prims.cyl, 0xd8b882, -0.49, 0.865, 0.02, 0.022, 0.26, 0.022, mats.timber).rotation.x = PI * 0.5
    intBake.put(counter, prims.cyl, 0xd8b882, -0.15, 0.865, 0.02, 0.022, 0.26, 0.022, mats.timber).rotation.x = PI * 0.5
    addPotionBottle(counter, intBake, prims, mats, 0.22, 0.85, 0.06, 0.96, C_POTION_RED)
    addPotionBottle(counter, intBake, prims, mats, 0.38, 0.85, 0.02, 0.96, C_POTION_BLUE)

    const alembic = intBake.frame(interiorGroup, 0.66, shell.floorLocalY, -1.05)
    intBake.put(alembic, prims.sphere, C_BRASS, 0, 0.36, 0, 0.22, 0.24, 0.22, mats.brass)
    intBake.put(alembic, prims.cylSmooth, C_BRASS, 0, 0.64, 0, 0.07, 0.32, 0.07, mats.brass)
    intBake.put(alembic, prims.sphere, C_BRASS, 0, 0.82, 0, 0.14, 0.12, 0.14, mats.brass)
    const pipeCurve = new CatmullRomCurve3([
      new Vector3(0.08, 0.84, 0),
      new Vector3(0.24, 0.88, 0.04),
      new Vector3(0.30, 0.66, 0.08),
      new Vector3(0.24, 0.44, 0.06),
    ])
    intBake.put(alembic, new TubeGeometry(pipeCurve, 14, 0.022, 6, false), C_GOLD, 0, 0, 0, 1, 1, 1, mats.brass)

    const cauldron = intBake.frame(interiorGroup, -0.67, shell.floorLocalY, -1.08)
    intBake.put(cauldron, prims.sphere, C_IRON_DARK, 0, 0.28, 0, 0.30, 0.26, 0.30, mats.iron)
    intBake.put(cauldron, prims.torus, C_IRON, 0, 0.44, 0, 0.24, 0.24, 0.24, mats.iron).rotation.x = PI * 0.5
    intBake.put(cauldron, prims.disc, 0x9b66ff, 0, 0.45, 0, 0.22, 1, 0.22, mats.potionGlowMat)
    intBake.put(cauldron, prims.sphere, 0x6ce0ff, -0.06, 0.52, 0.04, 0.055, 0.055, 0.055, mats.potionGlowMat)
    intBake.put(cauldron, prims.sphere, 0xc878ff, 0.07, 0.56, -0.03, 0.042, 0.042, 0.042, mats.potionGlowMat)
  }

  {
    const arrowBarrel = intBake.frame(interiorGroup, 0.92, shell.floorLocalY, 0.72)
    intBake.put(arrowBarrel, prims.cylSmooth, C_OAK, 0, 0.28, 0, 0.22, 0.56, 0.22, mats.timber)
    intBake.put(arrowBarrel, prims.torus, C_IRON, 0, 0.14, 0, 0.23, 0.23, 0.23, mats.iron).rotation.x = PI * 0.5
    intBake.put(arrowBarrel, prims.torus, C_IRON, 0, 0.44, 0, 0.23, 0.23, 0.23, mats.iron).rotation.x = PI * 0.5
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU
      const r = i === 0 ? 0 : 0.095
      const shaft = intBake.frame(arrowBarrel, r * Math.cos(a), 0.54, r * Math.sin(a))
      shaft.rotation.set(0.18 * Math.sin(a), a, 0.18 * Math.cos(a))
      intBake.put(shaft, prims.cyl, C_OAK_LIGHT, 0, 0.14, 0, 0.011, 0.42, 0.011, mats.timber)
      intBake.put(shaft, prims.cone, i % 2 === 0 ? C_CRIMSON : C_WHITE, 0, 0.34, 0, 0.038, 0.09, 0.038, mats.fabric)
    }
  }

  intBake.assemble(interiorGroup, false, 'potion_int', true)

  return {
    spec,
    root,
    interiorGroup,
    doorHinge: shell.doorHinge,
    alwaysOpen: false,
    outerWallR: shell.outerWallR,
    innerWallR: shell.innerWallR,
    doorLocalZ: shell.doorLocalZ,
    doorHalfPass: MUSHROOM_DOOR_HALF_WIDTH,
    floorLocalY: shell.floorLocalY,
    eyeOffset: 1.10,
    lightLocalY: 1.88,
    obstacles: [
      { minX: -0.82, maxX: 0.82, minZ: -1.48, maxZ: -0.30 },
      { minX: -1.46, maxX: -0.96, minZ: -0.56, maxZ: 0.56 },
      { minX: 0.96, maxX: 1.46, minZ: -0.56, maxZ: 0.64 },
    ],
    circles: [{ x: 0.92, z: 0.72, radius: 0.267 }],
    signPivots: [shell.signPivot],
    doorOpen: 0,
    doorTarget: 0,
    interiorVisible: false,
  }
}

/** 2. 美髮商店（Hair Salon） */
function buildHairSalon(
  spec: TownShopSpec,
  parent: Group,
  makeBake: () => BakeSession,
  prims: SharedPrimitives,
  mats: ShopMaterials,
): ShopRuntime {
  const extBake = makeBake()
  const intBake = makeBake()
  const dynBake = makeBake()
  const root = new Group()
  root.name = 'Henesys_HairSalon'
  root.position.set(spec.x, spec.y, spec.z)
  root.rotation.y = spec.yaw
  parent.add(root)

  const exteriorGroup = new Group()
  exteriorGroup.name = 'hair_salon_exterior'
  root.add(exteriorGroup)

  const interiorGroup = new Group()
  interiorGroup.name = 'hair_salon_interior'
  interiorGroup.visible = false
  root.add(interiorGroup)

  const shell = buildMushroomShopShell(root, exteriorGroup, interiorGroup, extBake, intBake, makeBake, prims, mats, {
    label: 'hair',
    wallHex: C_IVORY,
    trimHex: 0x56a882,
    capMat: mats.capGreenMat,
    capTint: C_WHITE,
    spotHex: null,
    windowBoxHex: C_MINT,
    flowerHexA: 0xffffff,
    flowerHexB: 0x98e6b8,
    signMat: mats.hairSignMat,
    floorHexA: 0xc59a6e,
    floorHexB: 0xb2875b,
    rugTint: 0x8cdbb8,
    doorWoodHex: 0x7cb89a,
  })

  const poleBase = extBake.frame(exteriorGroup, -1.04, 0.0, 1.88)
  extBake.put(poleBase, prims.cylSmooth, C_BRASS, 0, 0.14, 0, 0.19, 0.28, 0.19, mats.brass)
  extBake.put(poleBase, prims.cylSmooth, C_BRASS, 0, 1.26, 0, 0.18, 0.10, 0.18, mats.brass)
  extBake.put(poleBase, prims.sphere, 0xfff3c8, 0, 1.40, 0, 0.13, 0.13, 0.13, mats.lampGlowMat)
  extBake.put(poleBase, prims.cylSmooth, 0xdcf4ff, 0, 0.74, 0, 0.155, 0.94, 0.155, mats.glassMat)

  const mintBox = extBake.frame(exteriorGroup, 1.18, 0.0, 1.84)
  mintBox.rotation.y = -0.28
  extBake.put(mintBox, prims.roundBox, C_MINT, 0, 0.22, 0, 0.68, 0.36, 0.34, mats.timber)
  extBake.put(mintBox, prims.roundBox, 0x523724, 0, 0.38, 0, 0.60, 0.06, 0.26, mats.stoneCrazy)
  for (let i = -2; i <= 2; i++) {
    extBake.put(mintBox, prims.rock, 0x4ca254, i * 0.12, 0.46, 0, 0.09, 0.08, 0.09, mats.fabric)
    extBake.put(mintBox, prims.sphere, i % 2 === 0 ? 0xffffff : 0xffe484, i * 0.12, 0.54, 0.02, 0.048, 0.046, 0.048, mats.fabric)
  }
  extBake.assemble(exteriorGroup, false, 'hair_ext')

  const barberSpinPivot = new Group()
  barberSpinPivot.name = 'barber_pole_spin'
  barberSpinPivot.position.set(-1.04, 0.74, 1.88)
  root.add(barberSpinPivot)
  const stripeGeo = new CylinderGeometry(0.115, 0.115, 0.90, 20)
  dynBake.put(barberSpinPivot, stripeGeo, C_WHITE, 0, 0, 0, 1, 1, 1, mats.barberMat)
  dynBake.assemble(barberSpinPivot, true, 'barber_spin', true)

  for (const cx of [-0.66, 0.66]) {
    const chair = intBake.frame(interiorGroup, cx, shell.floorLocalY, 0.06)
    chair.rotation.y = cx < 0 ? 0.24 : -0.24
    intBake.put(chair, prims.cylSmooth, C_BRASS, 0, 0.03, 0, 0.24, 0.06, 0.24, mats.brass)
    intBake.put(chair, prims.cylSmooth, C_IRON, 0, 0.22, 0, 0.055, 0.34, 0.055, mats.iron)
    intBake.put(chair, prims.torus, C_BRASS, 0, 0.18, 0.06, 0.18, 0.18, 0.18, mats.brass).rotation.x = PI * 0.5
    intBake.put(chair, prims.roundBox, 0x3b8a6b, 0, 0.42, 0, 0.42, 0.10, 0.40, mats.fabric)
    intBake.put(chair, prims.roundBox, 0x3b8a6b, 0, 0.68, -0.17, 0.40, 0.44, 0.09, mats.fabric)
    intBake.put(chair, prims.roundBox, C_GOLD, 0, 0.94, -0.17, 0.22, 0.12, 0.08, mats.fabric)
    for (const sx of [-0.22, 0.22]) {
      intBake.put(chair, prims.roundBox, C_BRASS, sx, 0.56, 0.02, 0.055, 0.05, 0.36, mats.brass)
    }
  }

  {
    const mirrorWall = intBake.frame(interiorGroup, 0, shell.floorLocalY, -1.16)
    intBake.put(mirrorWall, prims.roundBox, C_GOLD, 0, 1.02, 0, 1.54, 1.48, 0.08, mats.brass)
    intBake.put(mirrorWall, prims.box, 0xeef8ff, 0, 1.02, 0.048, 1.38, 1.32, 0.02, mats.mirrorMat)
    intBake.put(mirrorWall, prims.roundBox, 0xeae0ce, 0, 0.34, 0.24, 1.44, 0.08, 0.36, mats.timber)
    intBake.put(mirrorWall, prims.roundBox, 0x62aa88, -0.42, 0.42, 0.24, 0.24, 0.04, 0.18, mats.fabric)
    for (const sx of [-0.80, 0.80]) {
      intBake.put(mirrorWall, prims.sphere, 0xfff6dd, sx, 1.36, 0.10, 0.068, 0.068, 0.068, mats.lampGlowMat)
    }
  }

  {
    const dyeRack = intBake.frame(interiorGroup, -1.18, shell.floorLocalY, -0.22)
    dyeRack.rotation.y = PI * 0.5
    intBake.put(dyeRack, prims.roundBox, C_IVORY, 0, 0.62, -0.08, 0.86, 1.24, 0.06, mats.timber)
    for (const sy of [0.46, 0.82, 1.14]) {
      intBake.put(dyeRack, prims.roundBox, C_MINT, 0, sy, 0.04, 0.84, 0.04, 0.22, mats.timber)
    }
    const dyeCols = [0xff5d8f, 0xffaa44, 0xffe45e, 0x52d681, 0x4ba3ff, 0xa86bff]
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 6; i++) {
        intBake.put(dyeRack, prims.cylSmooth, dyeCols[(i + r * 2) % dyeCols.length], -0.32 + i * 0.128, r === 0 ? 0.54 : 0.90, 0.06, 0.036, 0.13, 0.036, mats.potionGlowMat)
      }
    }
    const cart = intBake.frame(interiorGroup, -0.94, shell.floorLocalY, 0.58)
    intBake.put(cart, prims.roundBox, C_IVORY, 0, 0.36, 0, 0.36, 0.62, 0.32, mats.timber)
    intBake.put(cart, prims.roundBox, C_GOLD, 0, 0.70, 0, 0.40, 0.05, 0.36, mats.brass)
    intBake.put(cart, prims.cylSmooth, 0xf27ea8, -0.05, 0.78, 0, 0.04, 0.14, 0.04, mats.brass).rotation.z = PI * 0.5
    intBake.put(cart, prims.cyl, 0x3b414d, -0.02, 0.74, 0, 0.022, 0.09, 0.022, mats.iron)
    intBake.put(cart, prims.cyl, C_BRASS, 0.10, 0.75, 0.05, 0.016, 0.22, 0.016, mats.brass).rotation.x = PI * 0.5
  }

  {
    const wash = intBake.frame(interiorGroup, 1.12, shell.floorLocalY, -0.44)
    wash.rotation.y = -PI * 0.58
    intBake.put(wash, prims.roundBox, C_IVORY, 0, 0.38, 0, 0.52, 0.72, 0.44, mats.plaster)
    intBake.put(wash, prims.sphere, 0xffffff, 0, 0.78, 0.02, 0.26, 0.16, 0.22, mats.plaster)
    intBake.put(wash, prims.cyl, C_BRASS, 0, 0.88, -0.14, 0.022, 0.18, 0.022, mats.brass)
    intBake.put(wash, prims.sphere, C_BRASS, 0, 0.96, -0.06, 0.045, 0.032, 0.045, mats.brass)
  }

  intBake.assemble(interiorGroup, false, 'hair_int', true)

  return {
    spec,
    root,
    interiorGroup,
    doorHinge: shell.doorHinge,
    alwaysOpen: false,
    outerWallR: shell.outerWallR,
    innerWallR: shell.innerWallR,
    doorLocalZ: shell.doorLocalZ,
    doorHalfPass: MUSHROOM_DOOR_HALF_WIDTH,
    floorLocalY: shell.floorLocalY,
    eyeOffset: 1.10,
    lightLocalY: 1.88,
    obstacles: [
      { minX: -0.90, maxX: 0.90, minZ: -1.46, maxZ: -0.78 },
      { minX: -1.44, maxX: -0.84, minZ: -0.64, maxZ: 0.82 },
      { minX: 0.86, maxX: 1.44, minZ: -0.78, maxZ: -0.08 },
    ],
    circles: [
      { x: -0.66, z: 0.06, radius: 0.315 },
      { x: 0.66, z: 0.06, radius: 0.315 },
    ],
    signPivots: [shell.signPivot],
    barberSpinPivot,
    doorOpen: 0,
    doorTarget: 0,
    interiorVisible: false,
  }
}

/** 3. 美容商店（Beauty Shop） */
function buildBeautyShop(
  spec: TownShopSpec,
  parent: Group,
  makeBake: () => BakeSession,
  prims: SharedPrimitives,
  mats: ShopMaterials,
): ShopRuntime {
  const extBake = makeBake()
  const intBake = makeBake()
  const root = new Group()
  root.name = 'Henesys_BeautyShop'
  root.position.set(spec.x, spec.y, spec.z)
  root.rotation.y = spec.yaw
  parent.add(root)

  const exteriorGroup = new Group()
  exteriorGroup.name = 'beauty_shop_exterior'
  root.add(exteriorGroup)

  const interiorGroup = new Group()
  interiorGroup.name = 'beauty_shop_interior'
  interiorGroup.visible = false
  root.add(interiorGroup)

  const shell = buildMushroomShopShell(root, exteriorGroup, interiorGroup, extBake, intBake, makeBake, prims, mats, {
    label: 'beauty',
    wallHex: C_IVORY,
    trimHex: 0xe6b496,
    capMat: mats.capPinkMat,
    capTint: C_WHITE,
    spotHex: null,
    windowBoxHex: C_SAKURA,
    flowerHexA: 0xff8cb4,
    flowerHexB: 0xfff5f8,
    signMat: mats.beautySignMat,
    floorHexA: 0xdab49b,
    floorHexB: 0xcca187,
    rugTint: 0xffbfd4,
    doorWoodHex: 0xe09bb2,
  })

  for (const sx of [-1.14, 1.14]) {
    const rb = extBake.frame(exteriorGroup, sx, 0, 1.84)
    rb.rotation.y = sx < 0 ? 0.28 : -0.28
    extBake.put(rb, prims.roundBox, C_IVORY, 0, 0.22, 0, 0.64, 0.36, 0.34, mats.plaster)
    extBake.put(rb, prims.roundBox, C_GOLD, 0, 0.38, 0, 0.68, 0.05, 0.38, mats.brass)
    for (let i = -2; i <= 2; i++) {
      extBake.put(rb, prims.rock, 0x529a58, i * 0.115, 0.45, 0, 0.085, 0.075, 0.085, mats.fabric)
      extBake.put(rb, prims.sphere, i % 2 === 0 ? 0xff7fa8 : 0xffffff, i * 0.115, 0.53, 0.015, 0.052, 0.048, 0.052, mats.fabric)
    }
  }
  for (let i = -5; i <= 5; i++) {
    extBake.put(exteriorGroup, prims.sphere, C_GOLD, i * 0.125, 1.80, 2.34, 0.036, 0.036, 0.036, mats.brass)
  }
  extBake.assemble(exteriorGroup, false, 'beauty_ext')

  {
    const vanity = intBake.frame(interiorGroup, 0, shell.floorLocalY, -1.08)
    intBake.put(vanity, prims.roundBox, C_IVORY, 0, 0.40, 0.14, 1.36, 0.78, 0.38, mats.plaster)
    intBake.put(vanity, prims.roundBox, C_ROSE, 0, 0.80, 0.16, 1.44, 0.06, 0.44, mats.fabric)
    intBake.put(vanity, prims.roundBox, C_GOLD, 0, 1.34, -0.02, 1.26, 0.96, 0.08, mats.brass)
    intBake.put(vanity, prims.box, 0xfff5fa, 0, 1.34, 0.025, 1.08, 0.78, 0.02, mats.mirrorMat)
    for (let i = 0; i < 6; i++) {
      const bx = lerp(-0.56, 0.56, i / 5)
      intBake.put(vanity, prims.sphere, 0xfff8dc, bx, 1.78, 0.05, 0.036, 0.036, 0.036, mats.lampGlowMat)
      intBake.put(vanity, prims.sphere, 0xfff8dc, bx, 0.90, 0.05, 0.036, 0.036, 0.036, mats.lampGlowMat)
    }
    for (const bx of [-0.58, 0.58]) {
      for (const by of [1.18, 1.48]) {
        intBake.put(vanity, prims.sphere, 0xfff8dc, bx, by, 0.05, 0.036, 0.036, 0.036, mats.lampGlowMat)
      }
    }
  }

  {
    const lounger = intBake.frame(interiorGroup, 0.74, shell.floorLocalY, 0.08)
    lounger.rotation.y = -0.36
    intBake.put(lounger, prims.roundBox, C_ROSE, 0, 0.34, 0, 0.58, 0.14, 1.18, mats.fabric)
    const backrest = intBake.put(lounger, prims.roundBox, C_SAKURA, 0, 0.58, -0.52, 0.56, 0.52, 0.14, mats.fabric)
    backrest.rotation.x = -0.44
    intBake.put(lounger, prims.sphere, C_WHITE, 0, 0.72, -0.46, 0.18, 0.09, 0.11, mats.fabric)
    for (const lx of [-0.22, 0.22]) {
      for (const lz of [-0.46, 0.46]) {
        intBake.put(lounger, prims.cylSmooth, C_GOLD, lx, 0.14, lz, 0.032, 0.28, 0.032, mats.brass)
      }
    }
  }

  {
    const serumRack = intBake.frame(interiorGroup, -1.16, shell.floorLocalY, -0.18)
    serumRack.rotation.y = PI * 0.5
    intBake.put(serumRack, prims.roundBox, C_IVORY, 0, 0.64, -0.08, 0.92, 1.28, 0.06, mats.plaster)
    for (const sy of [0.46, 0.84, 1.16]) {
      intBake.put(serumRack, prims.roundBox, C_GOLD, 0, sy, 0.04, 0.88, 0.04, 0.22, mats.brass)
    }
    const serumCols = [0xffa6c9, 0xffd2e5, 0xc8b6ff, 0xffe6a6, 0xa8f0e4]
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 5; i++) {
        const px = -0.32 + i * 0.16
        const py = r === 0 ? 0.54 : 0.92
        intBake.put(serumRack, prims.rock, serumCols[(i + r) % serumCols.length], px, py, 0.06, 0.052, 0.072, 0.052, mats.potionGlowMat)
        intBake.put(serumRack, prims.sphere, C_GOLD, px, py + 0.085, 0.06, 0.024, 0.024, 0.024, mats.brass)
      }
    }
    const desk = intBake.frame(interiorGroup, -0.82, shell.floorLocalY, 0.64)
    desk.rotation.y = 0.62
    intBake.put(desk, prims.roundBox, C_IVORY, 0, 0.38, 0, 0.56, 0.74, 0.34, mats.plaster)
    intBake.put(desk, prims.roundBox, C_SAKURA, 0, 0.77, 0, 0.62, 0.06, 0.40, mats.fabric)
    const heartWall = intBake.frame(interiorGroup, 1.44, shell.floorLocalY + 1.24, 0.10)
    heartWall.rotation.y = -PI * 0.5
    intBake.put(heartWall, prims.sphere, 0xff7da8, -0.07, 0.06, 0, 0.09, 0.09, 0.04, mats.fabric)
    intBake.put(heartWall, prims.sphere, 0xff7da8, 0.07, 0.06, 0, 0.09, 0.09, 0.04, mats.fabric)
    const tip = intBake.put(heartWall, prims.cone, 0xff7da8, 0, -0.06, 0, 0.15, 0.20, 0.06, mats.fabric)
    tip.rotation.z = PI
  }

  intBake.assemble(interiorGroup, false, 'beauty_int', true)

  return {
    spec,
    root,
    interiorGroup,
    doorHinge: shell.doorHinge,
    alwaysOpen: false,
    outerWallR: shell.outerWallR,
    innerWallR: shell.innerWallR,
    doorLocalZ: shell.doorLocalZ,
    doorHalfPass: MUSHROOM_DOOR_HALF_WIDTH,
    floorLocalY: shell.floorLocalY,
    eyeOffset: 1.10,
    lightLocalY: 1.88,
    obstacles: [
      { minX: -0.82, maxX: 0.82, minZ: -1.46, maxZ: -0.70 },
      { minX: -1.44, maxX: -0.66, minZ: -0.64, maxZ: 0.90 },
      { minX: 0.46, maxX: 1.24, minZ: -0.56, maxZ: 0.70 },
    ],
    signPivots: [shell.signPivot],
    doorOpen: 0,
    doorTarget: 0,
    interiorVisible: false,
  }
}

/** 4. 自由市場（Free Market） */
function buildFreeMarket(
  spec: TownShopSpec,
  ownedGeometries: Set<BufferGeometry>,
  parent: Group,
  makeBake: () => BakeSession,
  prims: SharedPrimitives,
  mats: ShopMaterials,
): ShopRuntime {
  const extBake = makeBake()
  const intBake = makeBake()
  const root = new Group()
  root.name = 'Henesys_FreeMarket'
  root.position.set(spec.x, spec.y, spec.z)
  root.rotation.y = spec.yaw
  parent.add(root)

  const exteriorGroup = new Group()
  exteriorGroup.name = 'free_market_exterior'
  root.add(exteriorGroup)

  const interiorGroup = new Group()
  interiorGroup.name = 'free_market_interior'
  interiorGroup.visible = false
  root.add(interiorGroup)

  const floorY = 0.16
  // 正門寬敞敞開式迎賓大石拱門：淨寬 1.75m（halfW = 0.875m），淨高 2.45m（直段 1.575m + 拱半徑 0.875m）
  const doorHalfW = 0.875
  const doorSpringY = floorY + 1.575 // 1.735 -> 拱頂 = 2.61（自地板高 2.45m）

  const outerProfile: readonly WallProfileRow[] = [
    [3.16, floorY, C_IVORY, 0.86],
    [3.18, 0.90, C_IVORY, 0.96],
    [3.18, 1.735, C_IVORY, 1.00],
    [3.14, 2.62, C_IVORY, 0.98],
    [3.08, 4.99, C_CREAM, 0.92],
  ]
  const innerProfile: readonly WallProfileRow[] = [
    [2.86, floorY, C_CREAM, 0.82],
    [2.88, 0.90, C_CREAM, 0.94],
    [2.88, 1.735, C_CREAM, 0.98],
    [2.84, 2.62, C_CREAM, 0.96],
    [2.78, 4.99, C_CREAM, 0.88],
  ]

  // 1. 奶油石砌雙層基座（下探 -0.45m 絕不浮空）＋ 寬闊迎賓雙層白石大階梯
  const doorLocalZ = 3.00
  const outerWallR = 3.24
  addStonePorch(extBake, exteriorGroup, mats, floorY, doorLocalZ, outerWallR, 2.62, [
    [3.62, -0.46, 0.10], [3.36, -0.08, floorY - 0.012],
  ])

  // 2. 氣派圓形／八角奶油石外牆＋精準敞開式巨型迎賓石拱門＋門洞側壁 Jamb
  const outerWallGeo = createArchedCylinderWallGeometry(outerProfile, doorHalfW, doorSpringY, false, 48, 24)
  extBake.put(exteriorGroup, outerWallGeo, C_WHITE, 0, 0, 0, 1, 1, 1, mats.plaster)

  const jambGeo = createArchDoorJambGeometry(
    (y) => sampleProfileRadius(outerProfile, y),
    (y) => sampleProfileRadius(innerProfile, y),
    doorHalfW,
    floorY,
    doorSpringY,
    26,
    C_STONE_LIGHT,
  )
  extBake.put(exteriorGroup, jambGeo, C_WHITE, 0, 0, 0, 1, 1, 1, mats.stoneCarved)

  // 巨型迎賓雕花白石拱門套（三層內弧半徑與前後深度皆嚴格錯開 >= 16mm，零 Z-fighting 閃爍，常開直入！）
  const archFrameGeo = createArchFrameGeometry(doorHalfW + 0.28, doorSpringY - floorY, doorHalfW + 0.142, doorSpringY - floorY, 0, 0.30, 32, 0.015)
  extBake.put(exteriorGroup, archFrameGeo, C_STONE_LIGHT, 0, floorY, 3.09, 1, 1, 1, mats.stoneCarved)
  const archGoldRim = createArchFrameGeometry(doorHalfW + 0.132, doorSpringY - floorY, doorHalfW - 0.008, doorSpringY - floorY, 0, 0.34, 32, 0.008)
  extBake.put(exteriorGroup, archGoldRim, C_GOLD, 0, floorY, 3.13, 1, 1, 1, mats.brass)

  // 菇牌中心位於原圖 x=159、865；原木柱與樹根均在門洞外。
  const entranceObstacles: ShopObstacleBox[] = []
  const arrow = new Shape()
  arrow.moveTo(-0.66, -0.15)
  arrow.lineTo(0.22, -0.15)
  arrow.lineTo(0.22, -0.31)
  arrow.lineTo(0.66, 0)
  arrow.lineTo(0.22, 0.31)
  arrow.lineTo(0.22, 0.15)
  arrow.lineTo(-0.66, 0.15)
  arrow.closePath()
  const arrowGeo = new ExtrudeGeometry(arrow, {
    depth: 0.09, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 2,
  })
  const trunkGeo = new CylinderGeometry(0.22, 0.29, 3.62, 12, 6)
  const bark = trunkGeo.attributes.position
  for (let i = 0; i < bark.count; i++) {
    bark.setX(i, bark.getX(i) + 0.034 * Math.sin(bark.getY(i) * 3))
  }
  trunkGeo.computeVertexNormals()
  for (const side of [-1, 1]) {
    const tree = extBake.frame(exteriorGroup, side * 1.55, 0, 3.12)
    extBake.put(tree, trunkGeo, C_OAK, 0, 1.81, 0, 1, 1, 1, mats.timber)
    extBake.put(tree, prims.roundBox, C_OAK_DARK, 0, 3.56, 0.31, 0.3, 0.14, 0.39, mats.timber)
    extBake.put(tree, prims.roundBox, C_OAK_DARK, 0, 1.6, 0.24, 0.25, 0.17, 0.19, mats.timber)
    entranceObstacles.push(
      { minX: tree.position.x - 0.31, maxX: tree.position.x + 0.31, minZ: 2.83, maxZ: 3.63 },
      { minX: side * 2.12 - 0.67, maxX: side * 2.12 + 0.67, minZ: 3.41, maxZ: 3.54 },
    )
    for (const dir of [-1, 0, 1]) {
      const rootPath = new CatmullRomCurve3([
        new Vector3(0, 0.72, 0), new Vector3(dir * 0.19, 0.26, 0.16),
        new Vector3(dir * 0.46, 0.04, dir ? 0.27 : 0.51),
        new Vector3(dir * 0.5, -0.16, dir ? 0.29 : 0.56),
      ])
      extBake.put(tree, new TubeGeometry(rootPath, 9, 0.105, 7), C_OAK, 0, 0, 0, 1, 1, 1, mats.timber)
    }
    for (const y of [0.93, 2.48]) {
      extBake.put(tree, prims.torus, C_OAK_DARK, side * 0.06, y, 0.245, 0.083, 0.128, 0.08, mats.timber)
    }
    const board = extBake.frame(tree, side * 0.57, 1.64, 0.31)
    board.rotation.z = side * 0.08
    extBake.put(board, arrowGeo, C_OAK_LIGHT, 0, 0, 0, 1, 1, 1, mats.timber).rotation.z = side > 0 ? PI : 0
    for (const x of [-0.11, 0.11]) {
      extBake.put(board, prims.sphere, C_BRASS, side * 0.39 + x, 0, 0.11, 0.035, 0.035, 0.018, mats.brass)
    }
  }

  // 八角壁面暖光拱形窗（左右與後方共 4 扇）
  for (const ang of [1.22, -1.22, 2.38, -2.38]) {
    addArchedWindowWithFlowerBox(exteriorGroup, extBake, prims, mats, 3.17, ang, 1.15, C_CRIMSON, C_OAK, C_GOLD_TRIM, C_CRIMSON)
  }

  // 拱門兩側暖金大提燈（鍛鐵懸臂＋大發光燈球＋金頂蓋）
  for (const sx of [-1.42, 1.42]) {
    extBake.put(exteriorGroup, prims.roundBox, C_IRON, sx, 2.48, 3.24, 0.06, 0.06, 0.34, mats.iron)
    extBake.put(exteriorGroup, prims.sphere, 0xfff0b8, sx, 2.26, 3.38, 0.15, 0.18, 0.15, mats.lampGlowMat)
    extBake.put(exteriorGroup, prims.cone, C_GOLD, sx, 2.44, 3.38, 0.20, 0.14, 0.20, mats.brass)
    extBake.put(exteriorGroup, prims.cone, C_GOLD, sx, 2.08, 3.38, 0.12, 0.10, 0.12, mats.brass).rotation.x = PI
  }

  // 菇牌下緣高於拱頂；木樑連接兩側柱頭，燈串沿拱門迎賓。
  extBake.put(exteriorGroup, prims.roundBox, C_OAK_DARK, 0, 3.51, 3.19, 3.32, 0.18, 0.28, mats.timber)
  extBake.put(exteriorGroup, new PlaneGeometry(4.5, 4.5 * 9 / 16), C_WHITE, 0, 3.94, 3.63, 1, 1, 1, mats.archway)
  for (let i = 0; i <= 10; i++) {
    const a = PI * i / 10
    extBake.put(exteriorGroup, prims.sphere, 0xffdf86, Math.cos(a), doorSpringY + Math.sin(a), 3.31,
      0.055, 0.055, 0.055, mats.lampGlowMat)
  }

  // 紅白帳篷挑高至二樓門楣之上，保留原有金球旗桿與環簷彩旗。
  const roof = extBake.frame(exteriorGroup, 0, 5.02, 0)
  const tentDome = createCarnivalTentDomeGeometry(3.86, 2.36, 16, 14, C_CRIMSON, 0xfbf1dc)
  extBake.put(roof, tentDome, C_WHITE, 0, 0, 0, 1, 1, 1, mats.fabric)
  extBake.put(roof, new TorusGeometry(3.63, 0.11, 8, 48), C_GOLD, 0, -0.03, 0, 1, 1, 1, mats.brass).rotation.x = PI * 0.5
  extBake.put(roof, prims.sphere, C_GOLD, 0, 2.42, 0, 0.28, 0.28, 0.28, mats.brass)
  extBake.put(roof, prims.cylSmooth, C_GOLD, 0, 3.06, 0, 0.045, 1.15, 0.045, mats.brass)
  extBake.put(roof, prims.sphere, C_GOLD, 0, 3.68, 0, 0.11, 0.11, 0.11, mats.brass)
  extBake.put(roof, prims.cone, C_CRIMSON, 0.36, 3.40, 0, 0.18, 0.72, 0.04, mats.fabric).rotation.z = -PI / 2
  const pennantColors = [C_CRIMSON, 0xffd23f, 0x3086ff]
  for (let i = 3; i <= 25; i++) {
    const a = i * TAU / 28
    const pen = extBake.put(roof, prims.cone, pennantColors[i % 3], 3.74 * Math.sin(a), -0.22,
      3.74 * Math.cos(a), 0.16, 0.34, 0.04, mats.fabric)
    pen.rotation.set(PI, a, 0)
  }
  extBake.put(roof, new CylinderGeometry(3.78, 3.78, 0.1, 48), 0xf2dfc0, 0, -0.05, 0, 1, 1, 1, mats.fabric)
  extBake.assemble(exteriorGroup, false, 'fm_ext')

  // ── 自由市場寬敞立體室內大廳（interiorGroup，遠距 > 13m 自動隱藏省 DC） ──
  const innerWallGeo = createArchedCylinderWallGeometry(innerProfile, doorHalfW, doorSpringY, true, 44, 22)
  intBake.put(interiorGroup, innerWallGeo, C_WHITE, 0, 0, 0, 1, 1, 1, mats.plaster)
  // 吊燈靠入口上方，從門內仰望二樓時不遮住號碼。
  intBake.put(interiorGroup, prims.cyl, C_BRASS, 0, 4.58, 1.26, 0.024, 0.68, 0.024, mats.brass)
  intBake.put(interiorGroup, prims.torus, C_GOLD, 0, 4.24, 1.26, 0.57, 0.57, 0.57, mats.brass).rotation.x = PI / 2
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6
    intBake.put(interiorGroup, prims.cyl, C_GOLD, 0.28 * Math.cos(a), 4.24, 1.26 + 0.28 * Math.sin(a),
      0.016, 0.57, 0.016, mats.brass).rotation.set(0, -a, PI / 2, 'YXZ')
    intBake.put(interiorGroup, prims.sphere, 0xfff3c8, 0.57 * Math.cos(a), 4.15, 1.26 + 0.57 * Math.sin(a),
      0.08, 0.1, 0.08, mats.lampGlowMat)
  }

  // 寬敞暖橡木圓地板（y = 0.16）＋ 正中央紅金滾邊迎賓大道長地毯！
  // 將門口兩側與中央的頂點拉齊坡道起點，底緣再內縮，避免端面重疊。
  const floor = new CylinderGeometry(2.92, 2.92, 0.05, 20)
  const floorPos = floor.attributes.position
  const seamZ = doorLocalZ - PORCH_INSET - PORCH_OVERHANG
  for (let i = 0; i < floorPos.count; i++) {
    if (floorPos.getZ(i) > 0 && Math.abs(floorPos.getX(i)) < doorHalfW + 0.1) {
      floorPos.setZ(i, floorPos.getY(i) > 0 ? seamZ : seamZ - 0.01)
    }
  }
  floor.computeVertexNormals()
  intBake.put(interiorGroup, floor, 0xa87143, 0, floorY - 0.025, 0, 1, 1, 1, mats.woodPlank)
  intBake.put(interiorGroup, prims.roundBox, C_GOLD_TRIM, 0, floorY + 0.008, 0.36, 1.44, 0.018, 4.92, mats.fabric)
  intBake.put(interiorGroup, prims.roundBox, C_CRIMSON, 0, floorY + 0.014, 0.36, 1.24, 0.018, 4.78, mats.fabric)

  const obstacles: ShopObstacleBox[] = []
  const merchants: Npc3DModelHandle[] = []
  const portals: Mesh[] = []
  // 裁去漩渦外圍透明留白，旋轉時平面下緣仍高於台面。
  const portalPlane = new PlaneGeometry(1.075, 1.56)
  const uv = portalPlane.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, 0.06 + uv.getX(i) * 0.88, 0.10 + uv.getY(i) * 0.85)
  }
  ownedGeometries.add(portalPlane)

  // 靜態攤位合批，只有精靈商人與漩渦獨立動畫。後排向兩旁退讓管理員的轉身範圍。
  const canopy = new SphereGeometry(1, 28, 12, 0, TAU, 0, PI * 0.56)
  const clothPlane = new PlaneGeometry(1.04, 0.52)
  const advertPlane = new PlaneGeometry(1.16, 0.29)
  for (const [i, advert] of mats.adverts.entries()) {
    const side = i % 2 ? 1 : -1
    const x = side * (i < 2 ? 1.78 : 2.16)
    const z = i < 2 ? 1.23 : -0.22
    const stall = intBake.frame(interiorGroup, x, floorY, z)
    stall.rotation.y = -side * PI / 2
    obstacles.push({ minX: x - 0.394, maxX: x + 0.394, minZ: z - 0.54, maxZ: z + 0.54 })
    intBake.put(stall, prims.roundBox, C_OAK_DARK, 0, 0.34, 0.13, 1.02, 0.68, 0.44, mats.timber)
    intBake.put(stall, prims.roundBox, C_IVORY, 0, 0.69, 0.13, 1.08, 0.06, 0.52, mats.fabric)
    intBake.put(stall, clothPlane, C_WHITE, 0, 0.45, 0.394, 1, 1, 1, mats.cloth)
    for (const sx of [-0.46, 0.46]) {
      intBake.put(stall, prims.cyl, C_OAK, sx, 0.86, -0.24, 0.046, 1.72, 0.046, mats.timber)
      intBake.put(stall, prims.cyl, C_GOLD, sx, 1.56, -0.24, 0.06, 0.06, 0.06, mats.brass)
    }
    intBake.put(stall, canopy, 0xff9424, 0, 1.81, 0, 0.62, 0.48, 0.51, mats.plaster)
    intBake.put(stall, prims.sphere, 0xffdf9a, 0, 1.725, 0, 0.61, 0.058, 0.50, mats.lampGlowMat)
    const spot = intBake.frame(stall, 0, 1.81, 0)
    spot.scale.set(0.62, 0.48, 0.51)
    for (let k = 0; k < 12; k++) {
      const a = k * PI / 6
      const b = k % 2 ? 0.56 : 1.14
      const patch = intBake.put(spot, prims.sphere, C_IVORY, Math.sin(a) * Math.sin(b), Math.cos(b),
        Math.cos(a) * Math.sin(b), 0.16, 0.045, 0.16, mats.plaster)
      patch.rotation.set(b, a, 0, 'YXZ')
    }
    intBake.put(stall, prims.roundBox, C_OAK_DARK, 0, 1.89, 0.51, 1.19, 0.32, 0.07, mats.timber)
    intBake.put(stall, advertPlane, C_WHITE, 0, 1.89, 0.549, 1, 1, 1, advert)
    addPotionBottle(stall, intBake, prims, mats, -0.38, 0.72, 0.21, 1, C_POTION_RED)
    addPotionBottle(stall, intBake, prims, mats, -0.24, 0.72, 0.17, 0.82, C_POTION_BLUE)
    for (let j = 0; j < 3; j++) {
      intBake.put(stall, prims.cyl, C_GOLD, 0.04 + j * 0.09, 0.74 + j * 0.01, 0.24,
        0.044, 0.04 + j * 0.02, 0.044, mats.brass)
    }
    intBake.put(stall, prims.cyl, C_CREAM, 0.38, 0.77, 0.14, 0.045, 0.29, 0.045, mats.plaster).rotation.x = PI / 2
    intBake.put(stall, prims.cyl, C_CRIMSON, 0.38, 0.77, 0.14, 0.048, 0.06, 0.048, mats.fabric).rotation.x = PI / 2

    // 櫃後木凳讓雙手高過 0.72m 檯面，呼吸時髮頂仍低於 1.667m 棚底。
    const stoolHeight = 0.41
    const setback = 0.37
    intBake.put(stall, prims.roundBox, C_OAK, 0, stoolHeight / 2, -setback, 0.4, stoolHeight, 0.34, mats.timber)
    const merchant = createNpc3DModel('elfMerchant', { height: 1.18, bustOnly: true })
    merchant.group.name = `fm_elf_${i + 1}`
    merchant.group.position.set(x + side * setback, floorY + stoolHeight, z)
    merchant.group.rotation.y = stall.rotation.y
    merchants.push(merchant)
  }

  // 兩層門洞沿同一後弧排列。旋轉後的 +Z 朝圓心，碰撞也在這個座標系計算。
  const deckY = 2.45
  const frame = createArchFrameGeometry(0.59, 1.09, 0.47, 1.09, 0, 0.19, 14)
  const inset = createArchPlateGeometry(0.49, 1.09, 0.05, 14)
  const digitPlane = new PlaneGeometry(0.46, 0.46)
  for (const [i, number] of mats.numbers.entries()) {
    const yaw = [0, 0.69, -0.69][i % 3]
    const scale = yaw === 0 ? 1 : 0.91
    const y = i < 3 ? floorY : deckY
    const radius = 2.39
    const gate = intBake.frame(interiorGroup, -radius * Math.sin(yaw), y, -radius * Math.cos(yaw))
    gate.rotation.y = yaw
    gate.scale.setScalar(scale)
    if (i < 3) obstacles.push({
      minX: -0.69 * scale, maxX: 0.69 * scale, minZ: -radius - 0.18 * scale, maxZ: -radius + 0.241 * scale, yaw,
    })
    intBake.put(gate, prims.roundBox, C_STONE_MID, 0, 0.06, 0, 1.38, 0.12, 0.36, mats.stoneCarved)
    intBake.put(gate, frame, C_OAK_DARK, 0, 0.09, 0, 1, 1, 1, mats.timber)
    intBake.put(gate, inset, 0x103368, 0, 0.09, -0.075, 1, 1, 1, mats.plaster)
    for (const side of [-1, 1]) {
      const post = intBake.frame(gate, side * 0.56, 0.11, 0.06)
      intBake.put(post, prims.cyl, C_OAK, 0, 0.57, 0, 0.103, 1.14, 0.103, mats.timber)
      for (const h of [0.08, 1.11]) {
        intBake.put(post, prims.roundBox, C_OAK_LIGHT, 0, h, 0, 0.25, 0.14, 0.25, mats.timber)
      }
      const vine: Vector3[] = []
      for (let j = 0; j <= 16; j++) {
        const a = j * PI / 4
        const p = new Vector3(0.115 * Math.sin(a), 0.12 + 0.06 * j, 0.115 * Math.cos(a))
        vine.push(p)
        if (j % 4 === 0) {
          intBake.put(post, prims.sphere, j % 8 ? 0x85cb39 : 0x46a449, p.x, p.y, p.z,
            0.098, 0.043, 0.03, mats.plaster).rotation.z = side * (j % 8 ? 0.6 : -0.6)
        }
      }
      intBake.put(post, new TubeGeometry(new CatmullRomCurve3(vine), 32, 0.018, 5), 0x478434,
        0, 0, 0, 1, 1, 1, mats.plaster)
      intBake.put(gate, prims.roundBox, C_OAK_LIGHT, side * 0.31, 1.6, 0.12,
        0.81, 0.13, 0.19, mats.timber).rotation.z = -side * 0.38
    }
    intBake.put(gate, prims.roundBox, C_OAK_DARK, 0, 1.79, 0.15, 0.59, 0.48, 0.14, mats.timber)
    intBake.put(gate, prims.roundBox, C_OAK, 0, 1.79, 0.22, 0.52, 0.42, 0.035, mats.timber)
    intBake.put(gate, digitPlane, C_WHITE, 0, 1.79, 0.241, 1, 1, 1, number)

    const portal = new Mesh(portalPlane, mats.vortex)
    portal.name = `fm_portal_${i + 1}`
    portal.position.copy(gate.position)
    portal.position.y += 0.91 * scale
    portal.rotation.order = 'YXZ'
    portal.rotation.y = yaw
    portal.scale.setScalar(scale)
    portal.userData.noShadow = true
    portals.push(portal)
  }

  // 草皮台面與灰磚下緣沿同心弧懸挑，留出一樓門楣上方淨空。
  const deck = new Shape()
  deck.absarc(0, 0, 2.75, PI / 2 - 1, PI / 2 + 1, false)
  deck.absarc(0, 0, 1.87, PI / 2 + 1, PI / 2 - 1, true)
  deck.closePath()
  const slab = new ExtrudeGeometry(deck, { depth: 1, bevelEnabled: false, curveSegments: 24 })
  intBake.put(interiorGroup, slab, 0x989da5, 0, deckY - 0.2, 0, 1, 1, 0.15, mats.stoneCarved).rotation.x = -PI / 2
  intBake.put(interiorGroup, slab, 0x8cd548, 0, deckY - 0.05, 0, 1, 1, 0.05, mats.plaster).rotation.x = -PI / 2
  for (let j = -6; j <= 6; j++) {
    const a = j * 2 / 13
    const edge = intBake.frame(interiorGroup, -1.88 * Math.sin(a), deckY, -1.88 * Math.cos(a))
    edge.rotation.y = a
    intBake.put(edge, prims.roundBox, j % 2 ? 0xbcbabc : 0xaaaeb6, 0, -0.13, 0, 0.282, 0.15, 0.09, mats.stoneCarved)
    intBake.put(edge, prims.roundBox, 0x8fd53e, 0, -0.036, 0, 0.29, 0.07, 0.12, mats.plaster)
    if (Math.abs(j) === 2) {
      for (const k of [-1, 0, 1]) {
        intBake.put(edge, prims.rock, k ? 0x459837 : 0x69be37, k * 0.11, 0.06, -0.11,
          0.12, k ? 0.11 : 0.15, 0.115, mats.plaster)
        intBake.put(edge, prims.sphere, C_CRIMSON, k * 0.1, k ? 0.11 : 0.15, -0.016,
          0.031, 0.031, 0.031, mats.plaster)
      }
      for (let p = 0; p < 5; p++) {
        const angle = p * TAU / 5
        intBake.put(edge, prims.sphere, C_WHITE, 0.06 + 0.032 * Math.cos(angle), 0.18 + 0.032 * Math.sin(angle),
          -0.025, 0.024, 0.024, 0.018, mats.plaster)
      }
      intBake.put(edge, prims.sphere, C_GOLD, 0.06, 0.18, -0.012, 0.019, 0.019, 0.019, mats.brass)
    }
  }

  const ladderYaw = 0.38
  const ladderR = 1.75
  const ladder = intBake.frame(interiorGroup, -ladderR * Math.sin(ladderYaw), floorY, -ladderR * Math.cos(ladderYaw))
  ladder.rotation.y = ladderYaw
  obstacles.push({ minX: -0.255, maxX: 0.255, minZ: -ladderR - 0.045, maxZ: -ladderR + 0.086, yaw: ladderYaw })
  const length = deckY - floorY
  for (const sx of [-0.19, 0.19]) {
    intBake.put(ladder, prims.cyl, C_OAK, sx, length / 2, 0, 0.042, length, 0.042, mats.timber)
    for (let j = 1; j <= 9; j++) {
      for (const shift of [-0.031, 0.031]) {
        intBake.put(ladder, prims.cyl, 0xe5bd78, sx, j * 0.24 + shift, 0, 0.05, 0.032, 0.05, mats.fabric)
      }
    }
  }
  for (let j = 1; j <= 9; j++) {
    intBake.put(ladder, prims.cyl, C_OAK_LIGHT, 0, j * 0.24, 0.05, 0.035, 0.51, 0.035, mats.timber).rotation.z = PI / 2
  }
  intBake.assemble(interiorGroup, false, 'fm_int', true)
  interiorGroup.add(...merchants.map(merchant => merchant.group), ...portals)

  return {
    spec,
    root,
    interiorGroup,
    doorHinge: null,
    alwaysOpen: true,
    outerWallR,
    innerWallR: 2.80,
    doorLocalZ,
    doorHalfPass: 0.78, // 1.75m 巨型常開石拱門，大步進出絕不卡腳
    floorLocalY: floorY,
    eyeOffset: 1.40,
    lightLocalY: 2.68,
    obstacles,
    entranceObstacles,
    signPivots: [],
    merchants,
    portals,
    doorOpen: 1,
    doorTarget: 1,
    interiorVisible: false,
  }
}

// ── 2D 碰撞與座標轉換工具 ──
function worldToLocalXZ(spec: TownShopSpec, wx: number, wz: number): { lx: number; lz: number } {
  const cosY = Math.cos(spec.yaw)
  const sinY = Math.sin(spec.yaw)
  const dx = wx - spec.x
  const dz = wz - spec.z
  return {
    lx: dx * cosY - dz * sinY,
    lz: dx * sinY + dz * cosY,
  }
}

function localToWorldXZ(spec: TownShopSpec, lx: number, lz: number): { wx: number; wz: number } {
  const cosY = Math.cos(spec.yaw)
  const sinY = Math.sin(spec.yaw)
  return {
    wx: spec.x + lx * cosY + lz * sinY,
    wz: spec.z - lx * sinY + lz * cosY,
  }
}

function pushOutBox2D(
  x: number,
  z: number,
  box: ShopObstacleBox,
  rad: number,
): { x: number; z: number; hit: boolean } {
  const cx = clamp(x, box.minX, box.maxX)
  const cz = clamp(z, box.minZ, box.maxZ)
  const dx = x - cx
  const dz = z - cz
  const dist = Math.hypot(dx, dz)
  if (dist >= rad) return { x, z, hit: false }
  if (dist > 1e-6) {
    const k = rad / dist
    return { x: cx + dx * k, z: cz + dz * k, hit: true }
  }
  const dL = x - box.minX
  const dR = box.maxX - x
  const dB = z - box.minZ
  const dF = box.maxZ - z
  const m = Math.min(dL, dR, dB, dF)
  if (m === dL) return { x: box.minX - rad, z, hit: true }
  if (m === dR) return { x: box.maxX + rad, z, hit: true }
  if (m === dB) return { x, z: box.minZ - rad, hit: true }
  return { x, z: box.maxZ + rad, hit: true }
}

/**
 * 弓箭手村四大《新楓之谷》正統地標建築：
 * 1. 藥水商店（Potion Shop）
 * 2. 美髮商店（Hair Salon）
 * 3. 美容商店（Beauty Shop）
 * 4. 自由市場（Free Market）
 */
export function addHenesysTownShops(
  parent: Object3D,
  opts: HenesysTownShopsOpts = {},
): HenesysTownShopsHandle {
  let disposed = false
  const isDisposed = () => disposed

  const root = new Group()
  root.name = 'HenesysTownShops'
  parent.add(root)

  const ownedGeometries = new Set<BufferGeometry>()
  const ownedMaterials = new Set<Material>()
  const ownedTextures = new Set<Texture>()
  const tempGeometries = new Set<BufferGeometry>()

  const prims = createSharedPrimitives(tempGeometries)
  const mats = buildShopMaterials(opts.pbr, isDisposed, ownedMaterials, ownedTextures, opts.onTextureLoad)
  const makeBake = (): BakeSession => new BakeSession(tempGeometries, ownedGeometries, mats.uvMaterials)

  // 解析 4 棟實際座標與高程（支援外部 getGroundY / specOverrides，否則使用預設值）
  const resolvedSpecs: TownShopSpec[] = HENESYS_TOWN_SHOP_SPECS.map((base) => {
    const ov = opts.specOverrides?.[base.key]
    const x = ov?.x ?? base.x
    const z = ov?.z ?? base.z
    const yaw = ov?.yaw ?? base.yaw
    const y = ov?.y ?? (opts.getGroundY ? opts.getGroundY(x, z) : base.y)
    return { ...base, x, y, z, yaw }
  })

  const bottles: OutdoorBottle[] = []
  const runtimes: ShopRuntime[] = []
  const byKey = new Map<TownShopKey, ShopRuntime>()

  for (const spec of resolvedSpecs) {
    let rt: ShopRuntime
    if (spec.key === 'potionShop') {
      rt = buildPotionShop(spec, root, makeBake, prims, bottles, mats)
    } else if (spec.key === 'hairSalon') {
      rt = buildHairSalon(spec, root, makeBake, prims, mats)
    } else if (spec.key === 'beautyShop') {
      rt = buildBeautyShop(spec, root, makeBake, prims, mats)
    } else {
      rt = buildFreeMarket(spec, ownedGeometries, root, makeBake, prims, mats)
    }
    runtimes.push(rt)
    byKey.set(spec.key, rt)
  }

  // 即建即毀所有暫存原型幾何，避免多餘記憶體滯留
  for (const g of tempGeometries) g.dispose()
  tempGeometries.clear()

  const interiorLight: InteriorLight = {
    position: new Vector3(), color: new Color(0xffcf8a), intensity: 0, distance: 7.2, decay: 1.7,
  }

  const DOOR_OPEN_ANGLE = -PI / 2
  const DOOR_PASS_THRESHOLD = 0.50
  const INTERIOR_SHOW_DIST = 12.6
  const INTERIOR_HIDE_DIST = 13.0

  let lastPaused = false
  let lastCamPos: { x: number; y: number; z: number } | null = null
  let lightIntensity = 0
  let lightTarget = 0

  const syncDoorVisual = (rt: ShopRuntime): void => {
    if (rt.doorHinge) {
      rt.doorHinge.rotation.y = rt.doorOpen <= 0 ? 0 : rt.doorOpen * DOOR_OPEN_ANGLE
    }
  }

  const syncInteriorVisibility = (rt: ShopRuntime, cam: { x: number; y: number; z: number } | null): void => {
    const doorActive = !rt.alwaysOpen && (rt.doorOpen > 0.01 || rt.doorTarget > 0.01)
    if (cam) {
      const d = Math.hypot(cam.x - rt.spec.x, (cam.y - rt.spec.y) * 0.35, cam.z - rt.spec.z)
      if (d > INTERIOR_HIDE_DIST) {
        if (!rt.alwaysOpen) {
          rt.doorTarget = 0
          rt.doorOpen = 0
          syncDoorVisual(rt)
        }
        rt.interiorVisible = false
      } else if (d <= INTERIOR_SHOW_DIST || doorActive) {
        rt.interiorVisible = true
      }
    } else {
      rt.interiorVisible = doorActive
    }
    rt.interiorGroup.visible = rt.interiorVisible
  }

  const getDoorAnchor = (key: TownShopKey): TownShopDoorAnchor => {
    const rt = byKey.get(key)
    if (!rt) {
      return { doorX: 0, doorY: 0, doorZ: 0, nx: 0, nz: 1 }
    }
    const w = localToWorldXZ(rt.spec, 0, rt.doorLocalZ)
    return {
      doorX: w.wx,
      doorY: rt.spec.y + rt.floorLocalY,
      doorZ: w.wz,
      nx: Math.sin(rt.spec.yaw),
      nz: Math.cos(rt.spec.yaw),
    }
  }

  const getNearestDoor = (wx: number, wz: number, maxDist = 2.6): NearestTownShopDoor | null => {
    let best: NearestTownShopDoor | null = null
    let bestD = maxDist
    for (const rt of runtimes) {
      const a = getDoorAnchor(rt.spec.key)
      const d = Math.hypot(wx - a.doorX, wz - a.doorZ)
      if (d <= bestD) {
        bestD = d
        best = {
          key: rt.spec.key,
          zh: rt.spec.doorZh,
          en: rt.spec.doorEn,
          dist: d,
        }
      }
    }
    return best
  }

  const toggleDoor = (key: TownShopKey, immediate = false): boolean => {
    if (disposed) return false
    const rt = byKey.get(key)
    if (!rt) return false
    if (rt.alwaysOpen) {
      rt.doorTarget = 1
      rt.doorOpen = 1
      return true
    }
    const nextOpen = rt.doorTarget < 0.5
    rt.doorTarget = nextOpen ? 1 : 0
    if (immediate || lastPaused) {
      rt.doorOpen = rt.doorTarget
      syncDoorVisual(rt)
      if (nextOpen) {
        rt.interiorVisible = true
        rt.interiorGroup.visible = true
      } else {
        syncInteriorVisibility(rt, lastCamPos)
      }
    }
    return nextOpen
  }

  const getInsideShop = (wx: number, wz: number, strict = false): TownShopSpec | null => {
    for (const rt of runtimes) {
      const dx = wx - rt.spec.x, dz = wz - rt.spec.z
      if (Math.hypot(dx, dz) < rt.innerWallR + (strict ? 0 : 0.06)) return rt.spec
      if (strict && !rt.alwaysOpen) continue
      const c = Math.cos(rt.spec.yaw), s = Math.sin(rt.spec.yaw)
      const lx = dx * c - dz * s, lz = dx * s + dz * c
      if (strict) {
        // Only the market has a permanently open archway.
        if (Math.abs(lx) <= rt.doorHalfPass && lz >= rt.innerWallR - 0.15 && lz <= rt.doorLocalZ + 0.40) return rt.spec
        continue
      }
      const doorPassable = rt.alwaysOpen || rt.doorOpen >= DOOR_PASS_THRESHOLD
      if (doorPassable && Math.abs(lx) <= rt.doorHalfPass + 0.06 && lz >= rt.innerWallR - 0.15 && lz <= rt.doorLocalZ + 0.06) {
        return rt.spec
      }
    }
    return null
  }

  const potionSpec = byKey.get('potionShop')!.spec
  const { wx: x, wz: z } = localToWorldXZ(potionSpec, DISPLAY.x, DISPLAY.z)
  const y = potionSpec.y + DISPLAY.y
  const total = bottles.length
  let remaining = total
  let restocking = false

  const nextBottle = (px: number, py: number, pz: number, radius: number) => {
    if (disposed || !remaining || Math.abs(py - y) > 1.4 || Math.hypot(px - x, pz - z) > radius
      || getInsideShop(px, pz)?.key === 'potionShop') return null
    for (let i = 0; i < total; i++) if (bottles[i].group.visible) return bottles[i]
    return null
  }

  const nearbyOutdoorPotion = (px: number, py: number, pz: number, radius = 2.15): OutdoorPotionInfo | null => {
    const bottle = nextBottle(px, py, pz, radius)
    return bottle ? { remaining, total, nextKind: bottle.kind, dist: Math.hypot(px - x, pz - z), x, y, z } : null
  }

  const hideBottle = (bottle: OutdoorBottle) => {
    bottle.group.visible = false
    bottle.timer = RESPAWN_SEC
    remaining--
    restocking = true
  }

  const pilferOutdoorPotion = (px: number, py: number, pz: number, radius = 2.15): OutdoorPotionPilferResult => {
    const bottle = nextBottle(px, py, pz, radius)
    if (bottle) hideBottle(bottle)
    return { taken: !!bottle, kind: bottle?.kind ?? null, remaining, total }
  }

  const confiscateOutdoorPotions = () => {
    for (const bottle of bottles) if (bottle.group.visible) hideBottle(bottle)
  }

  const updateBottles = (dt: number) => {
    restocking = false
    for (let i = 0; i < total; i++) {
      const bottle = bottles[i]
      // Positive counts down to stock, negative tracks the pop through -POP_SEC.
      if (bottle.timer === -POP_SEC) continue
      bottle.timer -= dt
      if (bottle.timer > 0) {
        restocking = true
        continue
      }
      if (!bottle.group.visible) {
        bottle.group.visible = true
        remaining++
      }
      if (bottle.timer <= -POP_SEC) {
        bottle.group.scale.setScalar(1)
        bottle.timer = -POP_SEC
      } else {
        const u = 1 + bottle.timer / POP_SEC
        bottle.group.scale.setScalar(1 + u * u * (1.7 - 2.6 * u))
        restocking = true
      }
    }
  }

  const getFloorHeightAt = (wx: number, wz: number): TownShopFloorHeight | null => {
    for (const rt of runtimes) {
      const { lx, lz } = worldToLocalXZ(rt.spec, wx, wz)
      const r = Math.hypot(lx, lz)
      const zOut = rt.outerWallR + 0.36
      if (Math.abs(lx) <= rt.doorHalfPass + 0.18 && lz >= rt.innerWallR - 0.10 && lz <= zOut + 1e-6) {
        const f = 1 - smoothstep(rt.doorLocalZ - 0.10, zOut, lz)
        return {
          y: rt.spec.y + rt.floorLocalY * f,
          eyeOffset: lerp(1.40, rt.eyeOffset, f),
          key: rt.spec.key,
        }
      }
      if (r < rt.innerWallR + 0.06) {
        return { y: rt.spec.y + rt.floorLocalY, eyeOffset: rt.eyeOffset, key: rt.spec.key }
      }
    }
    return null
  }

  const resolveCollision = (
    prevWx: number,
    prevWz: number,
    nextWx: number,
    nextWz: number,
    playerRadius = 0.28,
  ): TownShopCollisionResult => {
    let x = nextWx
    let z = nextWz
    let hit = false
    let insideKey: TownShopKey | null = null
    const pr = clamp(playerRadius, 0.08, 0.55)

    for (const rt of runtimes) {
      const boundR = rt.outerWallR + pr + 1.8
      if (
        Math.hypot(prevWx - rt.spec.x, prevWz - rt.spec.z) > boundR &&
        Math.hypot(x - rt.spec.x, z - rt.spec.z) > boundR
      ) {
        continue
      }

      const prevL = worldToLocalXZ(rt.spec, prevWx, prevWz)
      const nextL = worldToLocalXZ(rt.spec, x, z)
      let lx = nextL.lx
      let lz = nextL.lz

      // 靠近正門自動推開（非暫停且非自由市場常開門時）
      if (!rt.alwaysOpen) {
        const mvx = lx - prevL.lx
        const mvz = lz - prevL.lz
        const mvLen = Math.hypot(mvx, mvz)
        const doorDist = Math.hypot(lx, lz - rt.doorLocalZ)
        const tdx = -prevL.lx
        const tdz = rt.doorLocalZ - prevL.lz
        const tdLen = Math.hypot(tdx, tdz)
        const headingToDoor = mvLen > 1e-4 && tdLen > 1e-4 && (mvx * tdx + mvz * tdz) / (mvLen * tdLen) > 0.15
        const inFrontMouth = Math.abs(lx) <= rt.doorHalfPass + 0.36 && lz >= rt.innerWallR - 0.35 && lz <= rt.outerWallR + 0.85
        if (!lastPaused && doorDist < 1.80 && (headingToDoor || inFrontMouth)) {
          rt.doorTarget = 1
          rt.interiorVisible = true
          rt.interiorGroup.visible = true
        } else if (Math.hypot(lx, lz) > 6.5 && rt.doorTarget > 0) {
          rt.doorTarget = 0
        }
      }

      const rOuter = rt.outerWallR + pr
      const rInner = Math.max(0.32, rt.innerWallR - pr)
      // 常開門走廊的兩個內角都要落在可行走圓內，避免靠門側進出時被圓牆推回。
      const zMinPass = rt.spec.key === 'freeMarket'
        ? Math.sqrt(rInner * rInner - rt.doorHalfPass * rt.doorHalfPass)
        : Math.min(rt.innerWallR - 0.25, rInner - 0.05)
      const zMaxPass = Math.max(rt.doorLocalZ + 0.40, rOuter + 0.08)
      const halfPass = rt.alwaysOpen ? rt.doorHalfPass : rt.doorHalfPass - pr
      const doorPassable = halfPass >= 0 && (rt.alwaysOpen || rt.doorOpen >= DOOR_PASS_THRESHOLD)

      const prevR = Math.hypot(prevL.lx, prevL.lz)
      const wasInside = prevR < rt.innerWallR + 0.06
      const wasInDoorway = Math.abs(prevL.lx) <= halfPass + (rt.alwaysOpen ? 0.08 : 0) && prevL.lz >= zMinPass && prevL.lz <= zMaxPass

      const resolveCircle = (circle: { x: number; z: number; radius: number }): void => {
        const dx = lx - circle.x
        const dz = lz - circle.z
        const dist = Math.hypot(dx, dz)
        const clearance = pr + circle.radius
        if (dist >= clearance) return
        const angle = dist > 1e-6 ? Math.atan2(dx, dz) : Math.atan2(prevL.lx - circle.x, prevL.lz - circle.z)
        lx = circle.x + clearance * Math.sin(angle)
        lz = circle.z + clearance * Math.cos(angle)
        hit = true
      }

      if (!wasInside && rt.spec.key === 'potionShop') resolveCircle(POTION_OUTER_QUIVER)
      if (!wasInside && rt.entranceObstacles) {
        for (const box of rt.entranceObstacles) {
          const res = pushOutBox2D(lx, lz, box, pr)
          if (res.hit) {
            lx = res.x
            lz = res.z
            hit = true
          }
        }
      }

      const resolveInterior = (allowDoorExit: boolean): void => {
        for (let iter = 0; iter < 2; iter++) {
          for (const circle of rt.circles ?? []) resolveCircle(circle)
          for (const box of rt.obstacles) {
            // 斜向門洞與木梯先轉到各自的切線座標，推離後再轉回大廳。
            const c = box.yaw ? Math.cos(box.yaw) : 1
            const s = box.yaw ? Math.sin(box.yaw) : 0
            const radius = rt.spec.key === 'freeMarket' ? pr : Math.min(pr, 0.22)
            const res = pushOutBox2D(c * lx - s * lz, s * lx + c * lz, box, radius)
            if (res.hit) {
              lx = c * res.x + s * res.z
              lz = c * res.z - s * res.x
              hit = true
            }
          }
          const nr = Math.hypot(lx, lz)
          const exitingDoor = allowDoorExit && Math.abs(lx) <= halfPass && lz >= zMinPass
          if (nr > rInner && !exitingDoor) {
            const k = rInner / Math.max(1e-6, nr)
            lx *= k
            lz *= k
            hit = true
          }
        }
      }

      if (!doorPassable) {
        if (!wasInside) {
          const nr = Math.hypot(lx, lz)
          if (nr < rOuter) {
            if (nr > 1e-6) {
              const k = rOuter / nr
              lx *= k
              lz *= k
            } else {
              lx = 0
              lz = rOuter
            }
            hit = true
          }
        } else {
          resolveInterior(false)
        }
      } else {
        const inDoorCorridor = Math.abs(lx) <= halfPass && lz >= zMinPass && lz <= zMaxPass
        const inCorridorZ = lz >= zMinPass && lz <= zMaxPass
        let crossedDoorway = false
        if ((prevL.lz - rt.doorLocalZ) * (lz - rt.doorLocalZ) <= 0) {
          const denom = lz - prevL.lz
          if (Math.abs(denom) > 1e-6) {
            const tCross = clamp((rt.doorLocalZ - prevL.lz) / denom, 0, 1)
            const xCross = lerp(prevL.lx, lx, tCross)
            crossedDoorway = Math.abs(xCross) <= halfPass
          }
        }

        const clear = rt.alwaysOpen || shopPassageClear(prevL.lx, prevL.lz, lx, lz, rInner, rOuter, halfPass)
        if (!clear && (inDoorCorridor || (wasInside && lz > zMinPass && Math.abs(lx) <= halfPass))) {
          lx = prevL.lx
          lz = prevL.lz
          hit = true
        } else if (inDoorCorridor || (!rt.alwaysOpen && clear && lz > zMaxPass && (wasInside || wasInDoorway))) {
          // 門洞寬闊放行
        } else if (wasInDoorway && inCorridorZ && Math.abs(lx) < halfPass + 0.45) {
          lx = clamp(lx, -halfPass, halfPass)
          hit = true
        } else if (wasInside || (clear && (crossedDoorway || (!rt.alwaysOpen && wasInDoorway)) && Math.hypot(lx, lz) < rt.innerWallR + 0.10)) {
          resolveInterior(clear)
        } else {
          const nr = Math.hypot(lx, lz)
          if (nr < rOuter) {
            if (nr > 1e-6) {
              const k = rOuter / nr
              lx *= k
              lz *= k
            } else {
              lx = 0
              lz = rOuter
            }
            hit = true
          }
        }
      }

      // 門洞和室內共用門扇實際鉸鏈與角度，沿最近線段點推離門板。
      if (doorPassable && rt.doorHinge) {
        const hinge = rt.doorHinge
        const ux = -Math.cos(hinge.rotation.y)
        const uz = Math.sin(hinge.rotation.y)
        const ax = hinge.position.x + MUSHROOM_LEAF_OFFSET_Z * uz
        const az = hinge.position.z - MUSHROOM_LEAF_OFFSET_Z * ux
        const leafLength = hinge.position.x * 2
        const along = clamp((lx - ax) * ux + (lz - az) * uz, 0, leafLength)
        const dx = lx - (ax + along * ux)
        const dz = lz - (az + along * uz)
        const dist = Math.hypot(dx, dz)
        const clearance = pr + 0.045
        if (crossesShopLeaf(prevL.lx, prevL.lz, lx, lz, ax, az,
          ax + ux * leafLength, az + uz * leafLength, clearance)) {
          lx = prevL.lx
          lz = prevL.lz
          hit = true
        } else if (dist < clearance) {
          const push = clearance - dist
          lx += push * (dist > 1e-6 ? dx / dist : uz)
          lz += push * (dist > 1e-6 ? dz / dist : -ux)
          hit = true
        }
      }

      const radius = Math.hypot(lx, lz)
      if (!rt.alwaysOpen && radius < rOuter - 1e-7 && radius > rInner + 1e-7 &&
          (lz < zMinPass || Math.abs(lx) > halfPass + 1e-7)) {
        lx = prevL.lx
        lz = prevL.lz
        hit = true
      }
      const outW = localToWorldXZ(rt.spec, lx, lz)
      x = outW.wx
      z = outW.wz

      const finalR = Math.hypot(lx, lz)
      if (
        finalR < rt.innerWallR + 0.06 ||
        (doorPassable && Math.abs(lx) <= rt.doorHalfPass + 0.06 && lz >= rt.innerWallR - 0.15 && lz <= rt.doorLocalZ + 0.06)
      ) {
        insideKey = rt.spec.key
      }
    }

    return { x, z, hit, insideKey }
  }

  const update = (
    t: number,
    dt: number,
    paused: boolean,
    night: boolean,
    dusk: number,
    cameraPos?: { x: number; y: number; z: number },
  ): void => {
    if (disposed) return
    if (restocking && !paused && dt > 0) updateBottles(dt)
    lastPaused = paused
    lastCamPos = cameraPos ? { x: cameraPos.x, y: cameraPos.y, z: cameraPos.z } : null
    const safeDt = paused ? 0 : clamp(dt, 0, 0.25)

    let activeLightShop: ShopRuntime | null = null

    for (let i = 0; i < runtimes.length; i++) {
      const rt = runtimes[i]

      // 1. 門扇平滑開合阻尼
      if (!rt.alwaysOpen && rt.doorOpen !== rt.doorTarget) {
        if (paused) {
          rt.doorOpen = rt.doorTarget
        } else {
          const rate = rt.doorTarget > rt.doorOpen ? 6.2 : 4.2
          rt.doorOpen += (rt.doorTarget - rt.doorOpen) * (1 - Math.exp(-rate * safeDt))
          if (Math.abs(rt.doorTarget - rt.doorOpen) < 0.002) rt.doorOpen = rt.doorTarget
        }
        syncDoorVisual(rt)
      }

      // 2. 遠距 > 13m 自動隱藏室內省 DC，近距或開門即時顯示
      syncInteriorVisibility(rt, lastCamPos)

      // 3. 偵測玩家是否步入該商店室內（供共用單一暖金室內點光源跟隨）
      if (lastCamPos) {
        const { lx, lz } = worldToLocalXZ(rt.spec, lastCamPos.x, lastCamPos.z)
        const r = Math.hypot(lx, lz)
        if (rt.interiorVisible && (r < rt.innerWallR + 0.25 || (Math.abs(lx) <= rt.doorHalfPass + 0.25 && lz >= 0 && lz <= rt.doorLocalZ + 0.35))) {
          activeLightShop = rt
        }
      }

      // 4. 動態裝飾動畫（微風招牌、美髮三色理髮燈柱自轉、市場漩渦與精靈商人呼吸）
      if (!paused) {
        for (let s = 0; s < rt.signPivots.length; s++) {
          const pv = rt.signPivots[s]
          pv.rotation.x = SIGN_PITCH + 0.016 * Math.sin(1.32 * t + i * 1.1 + s) + 0.004 * Math.sin(2.54 * t)
          pv.rotation.z = 0.016 * Math.sin(0.95 * t + i * 0.7)
        }
        if (rt.barberSpinPivot) {
          rt.barberSpinPivot.rotation.y = (rt.barberSpinPivot.rotation.y + safeDt * 1.65) % TAU
        }
        if (rt.interiorVisible && rt.portals) {
          for (const [j, portal] of rt.portals.entries()) {
            const wave = Math.sin(t * 2.4 + j)
            portal.rotation.z = 0.075 * Math.sin(t * 1.5 + j)
            portal.scale.x = portal.scale.z * (1 + 0.034 * wave)
            portal.scale.y = portal.scale.z * (1 + 0.02 * wave)
          }
        }
      }
      if (rt.interiorVisible && rt.merchants) {
        for (const merchant of rt.merchants) merchant.update(t, safeDt, paused, night)
      }
    }

    // 5. 晝夜與黃昏暖光發光強度
    const warmWeight = night ? 1.0 : smoothstep(0.12, 0.88, clamp(dusk, 0, 1))
    const flicker = paused ? 1.0 : 0.985 + 0.015 * Math.sin(t * 2.3)
    mats.windowGlowMat.color.setScalar(lerp(1.06, 1.48, warmWeight) * flicker)
    mats.lampGlowMat.color.setScalar(lerp(1.12, 1.56, warmWeight) * flicker)
    mats.potionGlowMat.color.setScalar(lerp(1.12, 1.42, warmWeight) * flicker)
    mats.archway.color.setScalar(lerp(1, 1.23, warmWeight))
    mats.vortex.opacity = lerp(0.82, 0.96, warmWeight) + (paused ? 0 : 0.04 * Math.sin(t * 4.0))

    // 6. 步入室內時，將共用暖光移至該店天花中央。
    if (activeLightShop) {
      interiorLight.position.set(
        activeLightShop.spec.x,
        activeLightShop.spec.y + activeLightShop.lightLocalY,
        activeLightShop.spec.z,
      )
      lightTarget = lerp(2.2, 3.4, warmWeight)
    } else {
      lightTarget = 0
    }
    if (safeDt > 0) {
      lightIntensity += (lightTarget - lightIntensity) * (1 - Math.exp(-safeDt * 7.5))
      if (Math.abs(lightTarget - lightIntensity) < 0.01) lightIntensity = lightTarget
    } else if (paused) {
      lightIntensity = lightTarget
    }
    interiorLight.intensity = lightIntensity > 0.02 ? lightIntensity : 0
  }

  const dispose = (): void => {
    if (disposed) return
    disposed = true
    interiorLight.intensity = 0
    root.removeFromParent()
    for (const rt of runtimes) {
      if (rt.merchants) for (const merchant of rt.merchants) merchant.dispose()
    }
    for (const geo of ownedGeometries) geo.dispose()
    for (const mat of ownedMaterials) mat.dispose()
    for (const tex of ownedTextures) tex.dispose()
    ownedGeometries.clear()
    ownedMaterials.clear()
    ownedTextures.clear()
    bottles.length = 0
    runtimes.length = 0
    byKey.clear()
    root.clear()
  }

  return {
    group: root,
    interiorLight,
    specs: resolvedSpecs,
    nearbyOutdoorPotion,
    pilferOutdoorPotion,
    confiscateOutdoorPotions,
    getDoorAnchor,
    getNearestDoor,
    toggleDoor,
    getInsideShop,
    getFloorHeightAt,
    resolveCollision,
    update,
    dispose,
  }
}
