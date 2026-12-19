import athenaPierceUrl from '../assets/npc-athena-pierce.webp?url'
import bowmanSignArchUrl from '../assets/bowman-sign-arch.webp?url'
import bowmanBannerGreenUrl from '../assets/bowman-banner-green.webp?url'
import bowmanBannerRedUrl from '../assets/bowman-banner-red.webp?url'
import gillUrl from '../assets/atlas3-gill.webp?url'
import cottageWindowArchUrl from '../assets/cottage-window-arch.webp?url'
import atlasRugUrl from '../assets/atlas-rug.webp?url'
import lanternWarmGlassUrl from '../assets/lantern-warm-glass.webp?url'
import woodPlankUrl from '../assets/pbr/wood-plank.webp?url'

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
  InstancedMesh,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  OctahedronGeometry,
  PlaneGeometry,
  PointLight,
  Quaternion,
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
  type Object3D,
  type Side,
  type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const PI = Math.PI
const TAU = PI * 2
const DEG = PI / 180

export const BOWMAN_SCHOOL_SPEC = {
  key: 'bowmanSchool' as const,
  zh: '弓箭手培訓中心',
  en: 'Bowman Instructional School',
  x: 26.5,
  z: 26.5,
  y: 0.65,
  yaw: -2.35,
  footprintR: 5.5,
  wallR: 4.5,
  blendR: 3.4,
} as const

export interface BowmanSchoolFloorHit {
  y: number
  eyeOffset: number
  kind: 'villageRoom' | 'stairs' | 'henesys'
}

export interface BowmanSchoolCollisionResult {
  x: number
  z: number
  hit: boolean
  inside: boolean
}

export interface BowmanSchoolNpcAnchor {
  x: number
  y: number
  z: number
}

export interface BowmanSchoolHandle {
  group: Group
  getFloorHits(wx: number, wz: number, feetY?: number): BowmanSchoolFloorHit[]
  resolveCollision(
    prevWx: number, prevWz: number, nextWx: number, nextWz: number,
    feetY: number, airborne: boolean, playerRadius?: number
  ): BowmanSchoolCollisionResult
  isInside(wx: number, wz: number): boolean
  isNearDoor(wx: number, wz: number, maxDist?: number): boolean
  toggleDoor(immediate?: boolean): boolean
  getAthenaWorldPos(): BowmanSchoolNpcAnchor
  getFrontPose(): { x: number; z: number; yaw: number; pitch: number }
  getInteriorSpawnPose(): { x: number; y: number; z: number; yaw: number; pitch: number }
  update(t: number, dt: number, paused: boolean, night: boolean, dusk: number, cameraPos?: { x: number; y: number; z: number }): void
  dispose(): void
}

// =========================================================================
// 核心建築常數（局部 +Z 為正門朝向、-Z 為北牆訓練區／二樓講台、-X 為左側樓梯）
// =========================================================================
const OUTER_R = 4.45
const INNER_R = 4.15
const WALL_H = 5.45
const BASE_R = 4.68
const BASE_DEPTH = 1.60

const FLOOR1_LOCAL_Y = 0.24
const FLOOR2_LOCAL_Y = 2.35
const FLOOR1_EYE_OFFSET = 1.48

// 正門圓拱真門洞（局部 +Z）
const DOOR_WIDTH = 1.70
const DOOR_HALF_W = DOOR_WIDTH * 0.5 // 0.85 m
const DOOR_HEIGHT = 2.35
const DOOR_SPRING_Y = FLOOR1_LOCAL_Y + (DOOR_HEIGHT - DOOR_HALF_W) // 0.24 + 1.50 = 1.74 m
const DOOR_TOP_Y = FLOOR1_LOCAL_Y + DOOR_HEIGHT // 2.59 m
const DOOR_PLANE_Z = 4.24
const DOOR_LEAF_THICKNESS = 0.075
const DOOR_LEAF_LEN = DOOR_HALF_W - 0.016 // 0.834 m（留 16mm 中縫防 Z-fighting）
const DOOR_OPEN_ANGLE = 1.58 // ~90.5° 向室內 (-Z) 推開
const DOOR_PASS_THRESHOLD = 0.45
const DOOR_AUTO_OPEN_DIST = 2.80
const DOOR_AUTO_CLOSE_DIST = 4.35

// 門前迎賓石階（z ∈ [4.35, 5.65]，0.0 → 0.24）
const STEP_Z_INNER = 4.35
const STEP_Z_OUTER = 5.65
const STEP_HALF_W = 1.12

// 左側寬闊橡木扶手樓梯（一樓 0.24 → 二樓 2.35，12 階）
const STAIR_X_MIN = -3.25
const STAIR_X_MAX = -2.05
const STAIR_Z_START = 1.75 // 一樓敞開入口
const STAIR_Z_END = -0.55 // 二樓前緣無縫接軌
const STAIR_STEPS = 12

// 二樓觀禮平台與欄杆
const FLOOR2_Z_FRONT = -0.55
const FLOOR2_RAIL_HALF_T = 0.04
const FLOOR2_GAP_X_MIN = -3.28
const FLOOR2_GAP_X_MAX = -2.02

// 赫莉娜教官二樓講台與站位
const LECTERN_X = 0.35
const LECTERN_Z = -2.65
const ATHENA_LOCAL_X = 0.35
const ATHENA_LOCAL_Z = -1.75
const ATHENA_HEIGHT = 1.54
const ATHENA_ASPECT = 2 / 3

// 門前旗桿與路標座標
const FLAG_LEFT_X = -2.35
const FLAG_RIGHT_X = 2.35
const FLAG_Z = 4.95
const SIGNPOST_X = 3.10
const SIGNPOST_Z = 5.60

// 效能 LOD 隱藏門檻與單暖燈距離門檻
const INTERIOR_DETAIL_HIDE_DIST = 24.0
const INTERIOR_LIGHT_MAX_DIST = 14.0

// 經典調色盤
const C_CAP_RED = 0xd93026
const C_CAP_RED_DARK = 0xa91f1a
const C_CAP_SPOT = 0xffe476
const C_PLASTER = 0xf3ead8
const C_PLASTER_LOW = 0xdfd3be
const C_PLASTER_IN = 0xf5ecdc
const C_STONE = 0xbeb5a6
const C_STONE_DARK = 0x8e8679
const C_OAK = 0x9b643b
const C_OAK_LIGHT = 0xc28955
const C_OAK_DARK = 0x5c3721
const C_WALNUT = 0x472818
const C_IRON = 0x343a44
const C_GOLD = 0xf0c24f
const C_SILVER = 0xd8e0ea
const C_LEAF_BRIGHT = 0x5ba846
const C_LEAF_MID = 0x3e8234
const C_LEAF_DEEP = 0x2c6329
const C_ROPE = 0xd2b482
const C_POT_BLUE = 0x234c78
const C_POT_GREEN = 0x24563d

interface PbrMatOpts {
  kind?: string | null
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
  emissiveMap?: Texture | null
  subsurface?: number
}

interface BoxObstacle {
  x: number
  z: number
  halfW: number
  halfD: number
  rotY: number
  minY: number
  maxY: number
}

interface CylinderObstacle {
  x: number
  z: number
  radius: number
  minY: number
  maxY: number
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

function wrapAngleDelta(delta: number): number {
  let d = (delta + PI) % TAU
  if (d < 0) d += TAU
  return d - PI
}

function makeSolidTexture(r: number, g: number, b: number, a = 255, srgb = true): DataTexture {
  const tex = new DataTexture(new Uint8Array([r, g, b, a]), 1, 1, RGBAFormat, UnsignedByteType)
  tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

/** 柔和徑向接地陰影貼圖（純 DataTexture，SSR 無 DOM 亦 100% 可用）。 */
function makeGroundShadowTexture(size = 64): DataTexture {
  const data = new Uint8Array(size * size * 4)
  const invHalf = 2 / (size - 1)
  for (let y = 0; y < size; y++) {
    const ny = y * invHalf - 1
    for (let x = 0; x < size; x++) {
      const nx = x * invHalf - 1
      const r = Math.hypot(nx, ny)
      const falloff = r >= 1 ? 0 : Math.exp(-r * r * 3.5) * (1 - smoothstep(0.35, 1.0, r))
      const idx = (y * size + x) * 4
      data[idx] = 28
      data[idx + 1] = 20
      data[idx + 2] = 12
      data[idx + 3] = Math.round(clamp(falloff * 145, 0, 255))
    }
  }
  const tex = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  return tex
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

/** 繪製《新楓之谷》經典深藍金邊圓角名牌（無 DOM SSR 環境安全退回 1×1 透明貼圖）。 */
function createMapleNameplateTexture(label: string): Texture {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return makeSolidTexture(0, 0, 0, 0, true)
  }
  const canvas = document.createElement('canvas')
  canvas.width = 448
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) return makeSolidTexture(0, 0, 0, 0, true)

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  const padX = 14
  const padY = 16
  const boxW = canvas.width - padX * 2
  const boxH = canvas.height - padY * 2
  const radius = 26

  ctx.save()
  ctx.shadowColor = 'rgba(4, 10, 24, 0.58)'
  ctx.shadowBlur = 12
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 4
  traceRoundedRect(ctx, padX, padY, boxW, boxH, radius)
  const bgGrad = ctx.createLinearGradient(0, padY, 0, padY + boxH)
  bgGrad.addColorStop(0, 'rgba(26, 54, 104, 0.94)')
  bgGrad.addColorStop(0.5, 'rgba(15, 34, 72, 0.94)')
  bgGrad.addColorStop(1, 'rgba(9, 20, 46, 0.96)')
  ctx.fillStyle = bgGrad
  ctx.fill()
  ctx.restore()

  // 頂部寶石光帶
  ctx.save()
  traceRoundedRect(ctx, padX + 4, padY + 4, boxW - 8, boxH * 0.46, Math.max(8, radius - 4))
  const glossGrad = ctx.createLinearGradient(0, padY + 4, 0, padY + boxH * 0.5)
  glossGrad.addColorStop(0, 'rgba(155, 202, 255, 0.25)')
  glossGrad.addColorStop(1, 'rgba(155, 202, 255, 0.0)')
  ctx.fillStyle = glossGrad
  ctx.fill()
  ctx.restore()

  // 雙層暖金邊框
  ctx.save()
  traceRoundedRect(ctx, padX, padY, boxW, boxH, radius)
  const goldGrad = ctx.createLinearGradient(0, padY, 0, padY + boxH)
  goldGrad.addColorStop(0, '#ffe494')
  goldGrad.addColorStop(0.5, '#e8b64c')
  goldGrad.addColorStop(1, '#b87d24')
  ctx.strokeStyle = goldGrad
  ctx.lineWidth = 6
  ctx.stroke()

  traceRoundedRect(ctx, padX + 6, padY + 6, boxW - 12, boxH - 12, Math.max(6, radius - 6))
  ctx.strokeStyle = 'rgba(255, 224, 146, 0.36)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()

  // 左右暖金菱形鉚釘
  ctx.save()
  ctx.fillStyle = '#f8d377'
  const midY = padY + boxH * 0.5
  for (const dx of [padX + 24, padX + boxW - 24]) {
    ctx.beginPath()
    ctx.moveTo(dx, midY - 6)
    ctx.lineTo(dx + 6, midY)
    ctx.lineTo(dx, midY + 6)
    ctx.lineTo(dx - 6, midY)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  // 主字樣（白金高對比＋深色描邊）
  ctx.save()
  ctx.font = '700 50px "Noto Sans TC", "Microsoft JhengHei", "PingFang TC", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 7
  ctx.strokeStyle = 'rgba(7, 15, 34, 0.85)'
  ctx.strokeText(label, canvas.width * 0.5, midY + 2)
  ctx.fillStyle = '#fff4c8'
  ctx.fillText(label, canvas.width * 0.5, midY + 2)
  ctx.restore()

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/** 建立紅白同心圓箭靶紋理（SSR 無 DOM 退回同心圓 DataTexture，確保雙環境零差異）。 */
function createArcheryTargetTexture(size = 256): Texture {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const cx = size * 0.5
      const cy = size * 0.5
      const maxR = size * 0.5
      // 稻草外圈底
      ctx.fillStyle = '#d7b26d'
      ctx.fillRect(0, 0, size, size)
      // 同心圓靶環（外白→紅→白→紅→紅心）
      const rings: readonly [number, string][] = [
        [0.94, '#e6c57f'],
        [0.86, '#f7f1e3'],
        [0.68, '#d73027'],
        [0.50, '#f8f2e6'],
        [0.32, '#d73027'],
        [0.14, '#f5c23b'],
      ]
      for (const [frac, color] of rings) {
        ctx.beginPath()
        ctx.arc(cx, cy, maxR * frac, 0, TAU)
        ctx.fillStyle = color
        ctx.fill()
      }
      // 細微靶環黑邊增添手繪感
      ctx.strokeStyle = 'rgba(65, 34, 18, 0.25)'
      ctx.lineWidth = 2
      for (const [frac] of rings) {
        ctx.beginPath()
        ctx.arc(cx, cy, maxR * frac, 0, TAU)
        ctx.stroke()
      }
      const tex = new CanvasTexture(canvas)
      tex.colorSpace = SRGBColorSpace
      tex.wrapS = ClampToEdgeWrapping
      tex.wrapT = ClampToEdgeWrapping
      tex.anisotropy = 4
      tex.needsUpdate = true
      return tex
    }
  }
  // SSR DataTexture 同心圓備援
  const data = new Uint8Array(64 * 64 * 4)
  for (let y = 0; y < 64; y++) {
    const ny = (y / 63) * 2 - 1
    for (let x = 0; x < 64; x++) {
      const nx = (x / 63) * 2 - 1
      const r = Math.hypot(nx, ny)
      let cr = 215
      let cg = 178
      let cb = 109
      if (r < 0.14) { cr = 245; cg = 194; cb = 59 }
      else if (r < 0.32) { cr = 215; cg = 48; cb = 39 }
      else if (r < 0.50) { cr = 248; cg = 242; cb = 230 }
      else if (r < 0.68) { cr = 215; cg = 48; cb = 39 }
      else if (r < 0.86) { cr = 247; cg = 241; cb = 227 }
      const idx = (y * 64 + x) * 4
      data[idx] = cr
      data[idx + 1] = cg
      data[idx + 2] = cb
      data[idx + 3] = 255
    }
  }
  const tex = new DataTexture(data, 64, 64, RGBAFormat, UnsignedByteType)
  tex.colorSpace = SRGBColorSpace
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
  if (opts.emissiveMap !== undefined) params.emissiveMap = opts.emissiveMap
  const mat = new MeshStandardMaterial(params)
  mat.userData.triplanar = opts.triplanar === true
  return mat
}

// =========================================================================
// 幾何建構工具：精準圓拱 Spandrel 開孔牆、門洞厚側壁、雙開門板、二樓樓板
// =========================================================================

type WallProfileRow = readonly [r: number, y: number, colorHex: number, ao: number]

/**
 * 建構挖開精準圓拱真門洞之旋轉曲面牆（門洞朝向局部 +Z）。
 * 採精確 Spandrel 弧緣開孔：0 頂點侵入、0 T-junction、0 白色鋸齒。
 */
function createArchedCylinderWallGeometry(
  profile: readonly WallProfileRow[],
  doorHalfW: number,
  doorSpringY: number,
  inward: boolean,
  sideSegments = 52,
  spandrelSegments = 24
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

  // 1. 主環壁段（精準止於門洞垂直邊 x = ±doorHalfW）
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

  // 2. 拱肩上方弧牆段（Spandrel）：下緣嚴格貼合半圓拱 y = doorSpringY + sqrt(R² - x²)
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

/** 圓拱門洞牆厚內側壁（Jamb），無縫遮蔽內外牆切口，零 Z-fighting。 */
function createArchDoorJambGeometry(
  outerR: number,
  innerR: number,
  doorHalfW: number,
  floorY: number,
  doorSpringY: number,
  archSegs = 24,
  colorHex = C_OAK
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
    const zOut = Math.sqrt(Math.max(0, outerR * outerR - pt.x * pt.x)) + 0.014
    const zIn = Math.sqrt(Math.max(0, innerR * innerR - pt.x * pt.x)) - 0.014
    const u = i / Math.max(1, pathPts.length - 1)
    const ao = lerp(0.84, 1.0, smoothstep(floorY, doorSpringY, pt.y))
    positions.push(pt.x, pt.y, zOut, pt.x, pt.y, zIn)
    normals.push(pt.nx, pt.ny, 0, pt.nx, pt.ny, 0)
    colors.push(col.r * ao, col.g * ao, col.b * ao, col.r * ao * 0.92, col.g * ao * 0.92, col.b * ao * 0.92)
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

/** 開放式「ㄇ」字圓拱厚木門框或封閉式拱形窗框。 */
function createArchFrameGeometry(
  outerR: number,
  outerSpring: number,
  innerR: number,
  innerSpring: number,
  bottomBar: number,
  depth: number,
  curveSegments = 24,
  bevel = 0.016
): ExtrudeGeometry {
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
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 2,
    curveSegments,
  })
  geo.translate(0, 0, -depth * 0.5)
  return geo
}

/** 單扇對開圓拱木門板（side = -1 左扇樞軸在 x=0 往 +x 伸展；side = +1 右扇樞軸在 x=0 往 -x 伸展）。 */
function createHalfArchDoorLeafGeometry(
  halfW: number,
  springH: number,
  thickness: number,
  side: -1 | 1,
  curveSegments = 18
): ExtrudeGeometry {
  const w = halfW - 0.016 // 16mm 中縫防 Z-fighting
  const rArch = halfW - 0.012
  const s = new Shape()
  if (side === -1) {
    s.moveTo(0, 0.012)
    s.lineTo(w, 0.012)
    s.lineTo(w, springH + rArch)
    for (let i = 0; i <= curveSegments; i++) {
      const a = lerp(PI * 0.5, PI, i / curveSegments)
      const px = clamp(halfW + Math.cos(a) * rArch, 0, w)
      const py = springH + Math.sin(a) * rArch
      s.lineTo(px, py)
    }
    s.lineTo(0, springH)
    s.lineTo(0, 0.012)
  } else {
    s.moveTo(0, 0.012)
    s.lineTo(0, springH)
    for (let i = 0; i <= curveSegments; i++) {
      const a = lerp(0, PI * 0.5, i / curveSegments)
      const px = clamp(-halfW + Math.cos(a) * rArch, -w, 0)
      const py = springH + Math.sin(a) * rArch
      s.lineTo(px, py)
    }
    s.lineTo(-w, 0.012)
    s.lineTo(0, 0.012)
  }
  s.closePath()
  const geo = new ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments,
  })
  geo.translate(0, 0, -thickness * 0.5)
  // 正規化門板 UV，讓 triplanar: false 材質紋理不拉扯
  const posAttr = geo.getAttribute('position')
  const uvAttr = geo.getAttribute('uv')
  const totalH = Math.max(0.01, springH + halfW)
  for (let i = 0; i < posAttr.count; i++) {
    uvAttr.setXY(i, Math.abs(posAttr.getX(i)) / Math.max(0.01, halfW), clamp(posAttr.getY(i) / totalH, 0, 1))
  }
  uvAttr.needsUpdate = true
  return geo
}

/** 拱窗玻璃面板幾何（底 y=0，UV 正規化 [0, 1]）。 */
function createArchGlassGeometry(halfW: number, springH: number, depth = 0.03): ExtrudeGeometry {
  const s = new Shape()
  s.moveTo(-halfW, 0)
  s.lineTo(-halfW, springH)
  s.absarc(0, springH, halfW, PI, 0, true)
  s.lineTo(halfW, 0)
  s.closePath()
  const geo = new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 20 })
  geo.translate(0, 0, -depth * 0.5)
  const posAttr = geo.getAttribute('position')
  const uvAttr = geo.getAttribute('uv')
  const totalH = Math.max(0.01, springH + halfW)
  for (let i = 0; i < posAttr.count; i++) {
    uvAttr.setXY(
      i,
      clamp((posAttr.getX(i) + halfW) / (2 * halfW), 0, 1),
      clamp(posAttr.getY(i) / totalH, 0, 1)
    )
  }
  uvAttr.needsUpdate = true
  return geo
}

/** 二樓後半圓弧夾層樓板（覆蓋 lz ∈ [-R, zFront] 並順著圓弧內牆收邊，頂面 y = 0）。 */
function createMezzanineDeckGeometry(radius: number, zFront: number, thickness: number, segs = 40): ExtrudeGeometry {
  const xEdge = Math.sqrt(Math.max(0, radius * radius - zFront * zFront))
  const shape = new Shape()
  // 旋轉 -PI/2 繞 X 時，Shape 的 +Y 對映到世界 -Z，因此 shapeY = -z
  const yFront = -zFront
  shape.moveTo(-xEdge, yFront)
  shape.lineTo(xEdge, yFront)
  const aStart = Math.atan2(yFront, xEdge)
  const aEnd = PI - aStart
  for (let i = 1; i <= segs; i++) {
    const a = lerp(aStart, aEnd, i / segs)
    shape.lineTo(Math.cos(a) * radius, Math.sin(a) * radius)
  }
  shape.closePath()
  const geo = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 16,
  })
  geo.rotateX(-PI * 0.5)
  geo.translate(0, -thickness, 0)
  // 平鋪木板 UV
  const posAttr = geo.getAttribute('position')
  const uvAttr = geo.getAttribute('uv')
  for (let i = 0; i < posAttr.count; i++) {
    uvAttr.setXY(i, (posAttr.getX(i) + radius) * 0.28, (posAttr.getZ(i) + radius) * 0.28)
  }
  uvAttr.needsUpdate = true
  return geo
}

// =========================================================================
// 2D 碰撞幾何工具
// =========================================================================

function pushOutOfRotatedBox(
  x: number,
  z: number,
  bx: number,
  bz: number,
  halfW: number,
  halfD: number,
  rotY: number,
  pr: number
): { x: number; z: number; hit: boolean } {
  const c = Math.cos(rotY)
  const s = Math.sin(rotY)
  const dx = x - bx
  const dz = z - bz
  const lx = dx * c - dz * s
  const lz = dx * s + dz * c
  const cx = clamp(lx, -halfW, halfW)
  const cz = clamp(lz, -halfD, halfD)
  const rx = lx - cx
  const rz = lz - cz
  const d2 = rx * rx + rz * rz
  if (d2 >= pr * pr) return { x, z, hit: false }

  let nlx = lx
  let nlz = lz
  if (d2 > 1e-8) {
    const k = pr / Math.sqrt(d2)
    nlx = cx + rx * k
    nlz = cz + rz * k
  } else {
    const ox = halfW - Math.abs(lx)
    const oz = halfD - Math.abs(lz)
    if (ox < oz) nlx = lx >= 0 ? halfW + pr : -halfW - pr
    else nlz = lz >= 0 ? halfD + pr : -halfD - pr
  }
  return {
    x: bx + nlx * c + nlz * s,
    z: bz - nlx * s + nlz * c,
    hit: true,
  }
}

function pushOutOfCircle(
  x: number,
  z: number,
  cx: number,
  cz: number,
  radius: number,
  pr: number
): { x: number; z: number; hit: boolean } {
  const dx = x - cx
  const dz = z - cz
  const minDist = radius + pr
  const d2 = dx * dx + dz * dz
  if (d2 >= minDist * minDist) return { x, z, hit: false }
  if (d2 > 1e-8) {
    const k = minDist / Math.sqrt(d2)
    return { x: cx + dx * k, z: cz + dz * k, hit: true }
  }
  const len = Math.hypot(cx, cz)
  if (len > 1e-6) {
    return { x: cx - (cx / len) * minDist, z: cz - (cz / len) * minDist, hit: true }
  }
  return { x: cx + minDist, z: cz, hit: true }
}

function pushOutOfSegment(
  x: number,
  z: number,
  prevX: number,
  prevZ: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  halfThick: number,
  pr: number
): { x: number; z: number; hit: boolean } {
  const abx = bx - ax
  const abz = bz - az
  const lenSq = abx * abx + abz * abz
  if (lenSq < 1e-10) return { x, z, hit: false }
  const len = Math.sqrt(lenSq)
  const ux = abx / len
  const uz = abz / len
  const nx = -uz
  const nz = ux
  const minDist = halfThick + pr

  const dPrevX = prevX - ax
  const dPrevZ = prevZ - az
  const dCurrX = x - ax
  const dCurrZ = z - az
  const sPrev = dPrevX * nx + dPrevZ * nz
  const sCurr = dCurrX * nx + dCurrZ * nz
  if (sPrev * sCurr < 0) {
    const denom = sPrev - sCurr
    const frac = Math.abs(denom) > 1e-8 ? sPrev / denom : 0.5
    const hitX = lerp(prevX, x, frac)
    const hitZ = lerp(prevZ, z, frac)
    const proj = (hitX - ax) * ux + (hitZ - az) * uz
    if (proj >= 0 && proj <= len) {
      const sign = sPrev >= 0 ? 1 : -1
      const cProj = clamp(dCurrX * ux + dCurrZ * uz, 0, len)
      return {
        x: ax + ux * cProj + nx * sign * minDist,
        z: az + uz * cProj + nz * sign * minDist,
        hit: true,
      }
    }
  }

  const t = clamp((dCurrX * abx + dCurrZ * abz) / lenSq, 0, 1)
  const cx = ax + abx * t
  const cz = az + abz * t
  const rx = x - cx
  const rz = z - cz
  const d2 = rx * rx + rz * rz
  if (d2 >= minDist * minDist) return { x, z, hit: false }

  if (d2 > 1e-8) {
    const k = minDist / Math.sqrt(d2)
    return { x: cx + rx * k, z: cz + rz * k, hit: true }
  }
  const sign = sPrev >= 0 ? 1 : -1
  return {
    x: cx + nx * sign * minDist,
    z: cz + nz * sign * minDist,
    hit: true,
  }
}

// =========================================================================
// 主建構函式：《新楓之谷》弓箭手村「弓箭手培訓中心」
// =========================================================================

export function addBowmanSchool(
  parent: Object3D,
  opts?: {
    pbr?: { create: (kind: any, opts?: any) => any } | null
    getGroundY?: (x: number, z: number) => number
    onTextureLoad?: () => void
  }
): BowmanSchoolHandle {
  const pbr = opts?.pbr ?? null
  const onTextureLoad = opts?.onTextureLoad
  const groundY = opts?.getGroundY?.(BOWMAN_SCHOOL_SPEC.x, BOWMAN_SCHOOL_SPEC.z) ?? BOWMAN_SCHOOL_SPEC.y

  const ownedGeometries = new Set<BufferGeometry>()
  const ownedMaterials = new Set<Material>()
  const ownedTextures = new Set<Texture>()
  const instancedMeshes = new Set<InstancedMesh>()
  let disposed = false

  const trackGeo = <T extends BufferGeometry>(g: T): T => {
    ownedGeometries.add(g)
    return g
  }
  const trackMat = <T extends Material>(m: T): T => {
    ownedMaterials.add(m)
    return m
  }
  const trackTex = <T extends Texture>(t: T): T => {
    ownedTextures.add(t)
    return t
  }
  const trackInst = <T extends InstancedMesh>(im: T): T => {
    instancedMeshes.add(im)
    return im
  }

  /**
   * 建立 PBR 材質：
   * - 相容專案 `forestPbrMaterials.ts` 的 `pbr.create(opts)`（1 參數）與 `pbr.create(kind, opts)`（2 參數）。
   * - 外部 `pbr` 建立之共享材質絕不納入 `ownedMaterials`，防止 `dispose()` 誤釋放外部資源。
   */
  const makePbrMat = (matOpts: PbrMatOpts): MeshStandardMaterial => {
    if (pbr && typeof pbr.create === 'function') {
      const created =
        pbr.create.length >= 2
          ? pbr.create(matOpts.kind ?? null, matOpts)
          : pbr.create(matOpts)
      if (created && typeof created === 'object' && 'isMaterial' in created) {
        const mat = created as MeshStandardMaterial
        if (matOpts.triplanar === false) mat.userData.triplanar = false
        return mat
      }
    }
    return trackMat(createFallbackStandard(matOpts))
  }

  // SSR 安全貼圖載入器（具 disposed 競態與零 double-dispose 防護）
  const hasDom = typeof document !== 'undefined' && typeof Image !== 'undefined'
  const texLoader = hasDom ? new TextureLoader() : null

  const loadTex = (
    url: string,
    repeatX = 1,
    repeatY = 1,
    clampEdge = true,
    srgb = true
  ): Texture => {
    if (!texLoader) {
      return trackTex(makeSolidTexture(215, 205, 190, 255, srgb))
    }
    let tex: Texture | undefined
    tex = texLoader.load(
      url,
      (loaded: Texture) => {
        if (disposed) {
          if (loaded !== tex) loaded.dispose()
          return
        }
        onTextureLoad?.()
      },
      undefined,
      () => {
        /* 載入失敗靜默保留底色 */
      }
    )
    tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
    tex.wrapS = clampEdge ? ClampToEdgeWrapping : RepeatWrapping
    tex.wrapT = clampEdge ? ClampToEdgeWrapping : RepeatWrapping
    tex.repeat.set(repeatX, repeatY)
    tex.anisotropy = 4
    return trackTex(tex)
  }

  // 必備專案貼圖與共用資產載入
  const texAthena = loadTex(athenaPierceUrl, 1, 1, true, true)
  const texSignArch = loadTex(bowmanSignArchUrl, 1, 1, true, true)
  const texBannerGreen = loadTex(bowmanBannerGreenUrl, 1, 1, true, true)
  const texBannerRed = loadTex(bowmanBannerRedUrl, 1, 1, true, true)
  const texGill = loadTex(gillUrl, 6, 1, false, true)
  const texWindowArch = loadTex(cottageWindowArchUrl, 1, 1, true, true)
  const texRug = loadTex(atlasRugUrl, 1, 1.5, false, true)
  const texLanternGlass = loadTex(lanternWarmGlassUrl, 1, 1, true, true)
  const texWoodPlank = loadTex(woodPlankUrl, 3.2, 3.2, false, true)
  const texTarget = trackTex(createArcheryTargetTexture(256))
  const texAthenaPlate = trackTex(createMapleNameplateTexture('赫莉娜'))
  const texNpcShadow = trackTex(makeGroundShadowTexture(64))

  // =========================================================================
  // 材質庫（靜態大建築善用 PBR；活動雙扇門嚴格 triplanar: false 防紋理滑動）
  // =========================================================================
  const matCapRed = makePbrMat({
    kind: 'mushroom-cap',
    color: C_CAP_RED,
    roughness: 0.62,
    metalness: 0.02,
    normalScale: 0.55,
    tileScale: 0.65,
    albedoStrength: 0.32,
    subsurface: 0.16,
    triplanar: true,
  })
  const matCapSpot = makePbrMat({
    kind: 'mushroom-cap',
    color: C_CAP_SPOT,
    roughness: 0.58,
    metalness: 0.02,
    normalScale: 0.35,
    tileScale: 0.9,
    albedoStrength: 0.18,
    triplanar: true,
  })
  const matGill = trackMat(
    new MeshStandardMaterial({
      map: texGill,
      color: 0xf4e4c4,
      roughness: 0.85,
      metalness: 0.0,
      side: DoubleSide,
    })
  )
  const matWallOuter = makePbrMat({
    kind: 'plaster-cream',
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.0,
    normalScale: 0.52,
    tileScale: 0.72,
    albedoStrength: 0.42,
    vertexColors: true,
    triplanar: true,
  })
  const matWallInner = makePbrMat({
    kind: 'plaster-cream',
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.0,
    normalScale: 0.38,
    tileScale: 0.8,
    albedoStrength: 0.32,
    vertexColors: true,
    triplanar: true,
  })
  const matStone = makePbrMat({
    kind: 'stone-carved',
    color: C_STONE,
    roughness: 0.86,
    metalness: 0.02,
    normalScale: 0.72,
    tileScale: 0.85,
    albedoStrength: 0.62,
    triplanar: true,
  })
  const matStoneDark = makePbrMat({
    kind: 'stone-flagstone',
    color: C_STONE_DARK,
    roughness: 0.88,
    metalness: 0.02,
    normalScale: 0.65,
    tileScale: 0.95,
    albedoStrength: 0.58,
    triplanar: true,
  })
  const matOak = makePbrMat({
    kind: 'timber-carved',
    color: C_OAK,
    roughness: 0.76,
    metalness: 0.03,
    normalScale: 0.62,
    tileScale: 0.9,
    albedoStrength: 0.55,
    triplanar: true,
  })
  const matOakLight = makePbrMat({
    kind: 'wood-plank',
    color: C_OAK_LIGHT,
    roughness: 0.74,
    metalness: 0.03,
    normalScale: 0.55,
    tileScale: 1.0,
    albedoStrength: 0.52,
    triplanar: true,
  })
  const matOakDark = makePbrMat({
    kind: 'timber-carved',
    color: C_OAK_DARK,
    roughness: 0.78,
    metalness: 0.04,
    normalScale: 0.68,
    tileScale: 0.92,
    albedoStrength: 0.60,
    triplanar: true,
  })
  const matWalnut = makePbrMat({
    kind: 'timber-carved',
    color: C_WALNUT,
    roughness: 0.80,
    metalness: 0.04,
    normalScale: 0.70,
    tileScale: 0.95,
    albedoStrength: 0.62,
    triplanar: true,
  })
  const matDoorLeaf = makePbrMat({
    kind: 'timber-carved',
    color: 0x87512e,
    roughness: 0.72,
    metalness: 0.04,
    normalScale: 0.58,
    tileScale: 1.0,
    albedoStrength: 0.54,
    uvMapped: true,
    triplanar: false, // 旋轉雙門嚴格禁用 world-space triplanar 防紋理滑動！
  })
  const matJamb = trackMat(
    new MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.03,
      vertexColors: true,
    })
  )
  const matFloorPlank = trackMat(
    new MeshStandardMaterial({
      map: texWoodPlank,
      color: 0xc28a58,
      roughness: 0.76,
      metalness: 0.03,
    })
  )
  const matCeilingWood = makePbrMat({
    kind: 'wood-plank',
    color: 0x6c4228,
    roughness: 0.84,
    metalness: 0.02,
    normalScale: 0.5,
    tileScale: 0.85,
    albedoStrength: 0.55,
    side: DoubleSide,
    triplanar: true,
  })
  const matIron = makePbrMat({
    kind: 'forged-iron',
    color: C_IRON,
    roughness: 0.52,
    metalness: 0.72,
    normalScale: 0.5,
    tileScale: 1.4,
    albedoStrength: 0.55,
    triplanar: false,
  })
  const matGold = makePbrMat({
    kind: 'aged-brass',
    color: C_GOLD,
    roughness: 0.34,
    metalness: 0.82,
    normalScale: 0.35,
    tileScale: 1.2,
    albedoStrength: 0.35,
    triplanar: false,
  })
  const matSilver = trackMat(
    new MeshStandardMaterial({
      color: C_SILVER,
      roughness: 0.28,
      metalness: 0.88,
    })
  )
  const matRope = trackMat(
    new MeshStandardMaterial({
      color: C_ROPE,
      roughness: 0.92,
      metalness: 0.0,
    })
  )
  const matRug = trackMat(
    new MeshStandardMaterial({
      map: texRug,
      color: 0xdc4238,
      roughness: 0.88,
      metalness: 0.0,
    })
  )
  const matWindowGlow = trackMat(
    new MeshStandardMaterial({
      map: texWindowArch,
      color: 0xfff3d8,
      emissive: 0xffd27d,
      emissiveMap: texWindowArch,
      emissiveIntensity: 0.55,
      roughness: 0.32,
      metalness: 0.05,
      side: DoubleSide,
    })
  )
  const matNorthWindowGlow = trackMat(
    new MeshStandardMaterial({
      map: texWindowArch,
      color: 0xf4ffe6,
      emissive: 0xc2ef96,
      emissiveMap: texWindowArch,
      emissiveIntensity: 0.62,
      roughness: 0.32,
      metalness: 0.04,
      side: DoubleSide,
    })
  )
  const matSignArch = trackMat(
    new MeshStandardMaterial({
      map: texSignArch,
      color: 0xffffff,
      emissive: 0xffe4a0,
      emissiveMap: texSignArch,
      emissiveIntensity: 0.20,
      alphaTest: 0.42,
      roughness: 0.52,
      metalness: 0.14,
      side: DoubleSide,
    })
  )
  const matBannerRed = trackMat(
    new MeshStandardMaterial({
      map: texBannerRed,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.04,
      side: DoubleSide,
    })
  )
  const matBannerGreen = trackMat(
    new MeshStandardMaterial({
      map: texBannerGreen,
      color: 0xffffff,
      roughness: 0.76,
      metalness: 0.05,
      side: DoubleSide,
    })
  )
  const matCandleFlame = trackMat(
    new MeshStandardMaterial({
      map: texLanternGlass,
      color: 0xfff5d4,
      emissive: 0xffbe52,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.0,
    })
  )
  const matCandleWax = trackMat(
    new MeshStandardMaterial({
      color: 0xfaf0d7,
      roughness: 0.72,
      metalness: 0.0,
    })
  )
  const matTargetFace = trackMat(
    new MeshStandardMaterial({
      map: texTarget,
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.0,
    })
  )
  const matPotBlue = trackMat(
    new MeshStandardMaterial({
      color: C_POT_BLUE,
      roughness: 0.48,
      metalness: 0.08,
    })
  )
  const matPotGreen = trackMat(
    new MeshStandardMaterial({
      color: C_POT_GREEN,
      roughness: 0.48,
      metalness: 0.08,
    })
  )
  const matFeatherRed = trackMat(
    new MeshStandardMaterial({
      color: 0xe34538,
      roughness: 0.8,
      side: DoubleSide,
    })
  )
  const matFeatherWhite = trackMat(
    new MeshStandardMaterial({
      color: 0xf8f3e6,
      roughness: 0.8,
      side: DoubleSide,
    })
  )
  const matLeafBright = trackMat(
    new MeshStandardMaterial({
      color: C_LEAF_BRIGHT,
      roughness: 0.82,
      metalness: 0.0,
      flatShading: true,
    })
  )
  const matLeafMid = trackMat(
    new MeshStandardMaterial({
      color: C_LEAF_MID,
      roughness: 0.84,
      metalness: 0.0,
      flatShading: true,
    })
  )
  const matLeafDeep = trackMat(
    new MeshStandardMaterial({
      color: C_LEAF_DEEP,
      roughness: 0.86,
      metalness: 0.0,
      flatShading: true,
    })
  )
  const matParchment = trackMat(
    new MeshStandardMaterial({
      color: 0xf6e6bf,
      roughness: 0.84,
      metalness: 0.0,
    })
  )

  // =========================================================================
  // 根節點與座標轉換（yaw = -2.35，局部 +Z 為正門朝向）
  // =========================================================================
  const root = new Group()
  root.name = 'henesys_bowman_school'
  root.position.set(BOWMAN_SCHOOL_SPEC.x, groundY, BOWMAN_SCHOOL_SPEC.z)
  root.rotation.y = BOWMAN_SCHOOL_SPEC.yaw
  parent.add(root)

  const interiorDetailGroup = new Group()
  interiorDetailGroup.name = 'bowman_school_interior_details'
  root.add(interiorDetailGroup)

  const cosYaw = Math.cos(BOWMAN_SCHOOL_SPEC.yaw)
  const sinYaw = Math.sin(BOWMAN_SCHOOL_SPEC.yaw)

  const localToWorldXZ = (lx: number, lz: number): { wx: number; wz: number } => ({
    wx: BOWMAN_SCHOOL_SPEC.x + lx * cosYaw + lz * sinYaw,
    wz: BOWMAN_SCHOOL_SPEC.z - lx * sinYaw + lz * cosYaw,
  })

  const worldToLocalXZ = (wx: number, wz: number): { lx: number; lz: number } => {
    const dx = wx - BOWMAN_SCHOOL_SPEC.x
    const dz = wz - BOWMAN_SCHOOL_SPEC.z
    return {
      lx: dx * cosYaw - dz * sinYaw,
      lz: dx * sinYaw + dz * cosYaw,
    }
  }

  // 碰撞障礙清冊
  const boxObstacles: BoxObstacle[] = []
  const cylinderObstacles: CylinderObstacle[] = []

  // =========================================================================
  // 1. 深埋石台基座（-1.60m .. 0.222m，與 0.24m 一樓木板隔開 18mm 杜絕 Z-fighting）
  // =========================================================================
  const baseTopY = FLOOR1_LOCAL_Y - 0.018 // 0.222 m
  const baseH = baseTopY + BASE_DEPTH // 1.822 m
  const baseGeo = trackGeo(new CylinderGeometry(BASE_R, BASE_R + 0.22, baseH, 40))
  const baseMesh = new Mesh(baseGeo, matStone)
  baseMesh.position.y = baseTopY - baseH * 0.5
  baseMesh.receiveShadow = true
  baseMesh.castShadow = true
  root.add(baseMesh)

  // 基座外圈裝飾石沿線（高出地面 0.04m 形成穩重地台裙邊）
  const plinthTrimGeo = trackGeo(new CylinderGeometry(BASE_R + 0.06, BASE_R + 0.14, 0.28, 40))
  const plinthTrim = new Mesh(plinthTrimGeo, matStoneDark)
  plinthTrim.position.y = 0.08
  plinthTrim.receiveShadow = true
  root.add(plinthTrim)

  // =========================================================================
  // 2. 外牆與內牆（精準圓拱 Spandrel 真門洞 + 門洞內側壁 Jamb）
  // =========================================================================
  const outerProfile: readonly WallProfileRow[] = [
    [OUTER_R + 0.06, FLOOR1_LOCAL_Y, C_PLASTER_LOW, 0.86],
    [OUTER_R + 0.02, 1.15, C_PLASTER, 0.94],
    [OUTER_R, 2.55, C_PLASTER, 1.0],
    [OUTER_R + 0.01, 4.15, C_PLASTER, 0.98],
    [OUTER_R + 0.05, WALL_H, C_PLASTER_LOW, 0.88],
  ]
  const innerProfile: readonly WallProfileRow[] = [
    [INNER_R, FLOOR1_LOCAL_Y, C_PLASTER_IN, 0.88],
    [INNER_R, 2.35, C_PLASTER_IN, 0.98],
    [INNER_R, 4.30, C_PLASTER_IN, 0.96],
    [INNER_R, WALL_H, C_PLASTER_IN, 0.86],
  ]

  const outerWallGeo = trackGeo(
    createArchedCylinderWallGeometry(outerProfile, DOOR_HALF_W, DOOR_SPRING_Y, false, 52, 24)
  )
  const outerWallMesh = new Mesh(outerWallGeo, matWallOuter)
  outerWallMesh.castShadow = true
  outerWallMesh.receiveShadow = true
  root.add(outerWallMesh)

  const innerWallGeo = trackGeo(
    createArchedCylinderWallGeometry(innerProfile, DOOR_HALF_W, DOOR_SPRING_Y, true, 52, 24)
  )
  const innerWallMesh = new Mesh(innerWallGeo, matWallInner)
  innerWallMesh.receiveShadow = true
  root.add(innerWallMesh)

  const jambGeo = trackGeo(
    createArchDoorJambGeometry(OUTER_R + 0.04, INNER_R, DOOR_HALF_W, FLOOR1_LOCAL_Y, DOOR_SPRING_Y, 24, C_OAK)
  )
  const jambMesh = new Mesh(jambGeo, matJamb)
  root.add(jambMesh)

  // 半木結構外部木立柱（10 根環繞外牆，避開正門門洞）
  const timberColGeo = trackGeo(new RoundedBoxGeometry(0.24, WALL_H - FLOOR1_LOCAL_Y + 0.04, 0.22, 2, 0.02))
  const timberAngles: readonly number[] = [
    22 * DEG, 56 * DEG, 90 * DEG, 124 * DEG, 158 * DEG,
    -158 * DEG, -124 * DEG, -90 * DEG, -56 * DEG, -22 * DEG,
  ]
  for (const ang of timberAngles) {
    const col = new Mesh(timberColGeo, matOakDark)
    const rCol = OUTER_R + 0.05
    col.position.set(Math.sin(ang) * rCol, (FLOOR1_LOCAL_Y + WALL_H) * 0.5, Math.cos(ang) * rCol)
    col.rotation.y = ang
    col.castShadow = true
    col.receiveShadow = true
    root.add(col)
  }

  // 外牆上下兩道環形深木腰帶（上腰帶 360°、中腰帶繞開正門門洞）
  const upperBandGeo = trackGeo(new TorusGeometry(OUTER_R + 0.08, 0.11, 10, 48))
  const upperBand = new Mesh(upperBandGeo, matOakDark)
  upperBand.rotation.x = PI * 0.5
  upperBand.position.y = WALL_H - 0.16
  root.add(upperBand)

  const midBandArcStart = 18 * DEG
  const midBandArcLen = TAU - 36 * DEG
  const midBandGeo = trackGeo(new TorusGeometry(OUTER_R + 0.07, 0.09, 10, 44, midBandArcLen))
  const midBand = new Mesh(midBandGeo, matOakDark)
  midBand.rotation.x = PI * 0.5
  // TorusGeometry 角度 0 在 +X，轉成以 +Z 門洞為缺口
  midBand.rotation.z = PI * 0.5 + midBandArcStart
  midBand.position.y = 2.66
  root.add(midBand)

  // =========================================================================
  // 3. 巨型紅底大黃圓點蘑菇傘帽（LatheGeometry + 16 顆零浮空立體黃圓斑 + 外簷菌褶）
  // =========================================================================
  const capProfilePts: readonly [number, number][] = [
    [4.42, 5.26],
    [5.25, 5.16],
    [5.90, 5.34],
    [6.12, 5.66],
    [6.02, 6.18],
    [5.54, 6.86],
    [4.65, 7.62],
    [3.38, 8.28],
    [1.82, 8.76],
    [0.0, 8.98],
  ]
  const capLatheVecs = capProfilePts.map(([r, y]) => new Vector2(r, y))
  const capGeo = trackGeo(new LatheGeometry(capLatheVecs, 48))
  // 依高度微調紅傘帽底簷暗部，增添手繪圓潤體積感
  const capPos = capGeo.getAttribute('position')
  const capCols: number[] = []
  const tmpColA = new Color(C_CAP_RED_DARK)
  const tmpColB = new Color(C_CAP_RED)
  const tmpColMix = new Color()
  for (let i = 0; i < capPos.count; i++) {
    const py = capPos.getY(i)
    const k = smoothstep(5.16, 7.6, py)
    tmpColMix.copy(tmpColA).lerp(tmpColB, k)
    capCols.push(tmpColMix.r, tmpColMix.g, tmpColMix.b)
  }
  capGeo.setAttribute('color', new Float32BufferAttribute(capCols, 3))
  const matCapRedVCol = makePbrMat({
    kind: 'mushroom-cap',
    color: 0xffffff,
    roughness: 0.60,
    metalness: 0.02,
    normalScale: 0.52,
    tileScale: 0.65,
    albedoStrength: 0.30,
    subsurface: 0.16,
    vertexColors: true,
    triplanar: true,
  })
  const capMesh = new Mesh(capGeo, matCapRedVCol)
  capMesh.castShadow = true
  capMesh.receiveShadow = true
  root.add(capMesh)

  // 外懸蘑菇簷下菌褶（僅覆蓋 r ∈ [4.42, 6.02]，絕不封死內室以免從室內穿模！）
  const gillLatheVecs = [
    new Vector2(4.42, 5.32),
    new Vector2(5.18, 5.20),
    new Vector2(5.96, 5.38),
  ]
  const gillGeo = trackGeo(new LatheGeometry(gillLatheVecs, 48))
  const gillMesh = new Mesh(gillGeo, matGill)
  root.add(gillMesh)

  // 16 顆立體暖黃圓斑精準貼合紅傘帽法線（零浮空、InstancedMesh 高效批次渲染）
  const sampleCapSurface = (
    segFloat: number
  ): { r: number; y: number; nr: number; ny: number } => {
    const maxIdx = capProfilePts.length - 1
    const f = clamp(segFloat, 0, maxIdx - 1e-4)
    const i0 = Math.floor(f)
    const i1 = Math.min(maxIdx, i0 + 1)
    const t = f - i0
    const [r0, y0] = capProfilePts[i0]
    const [r1, y1] = capProfilePts[i1]
    const r = lerp(r0, r1, t)
    const y = lerp(y0, y1, t)
    // 沿輪廓上行切線 (dr, dy)，外法線為 (+dy, -dr)
    const dr = r1 - r0
    const dy = y1 - y0
    const len = Math.max(1e-6, Math.hypot(dy, -dr))
    return { r, y, nr: dy / len, ny: -dr / len }
  }

  interface SpotSpec {
    seg: number
    angle: number
    radius: number
    thick: number
  }
  const spotSpecs: SpotSpec[] = []
  // 下圈 8 顆大圓斑
  for (let i = 0; i < 8; i++) {
    spotSpecs.push({
      seg: 4.15 + (i % 2) * 0.35,
      angle: i * (TAU / 8) + 0.22,
      radius: 0.72 + (i % 2) * 0.12,
      thick: 0.19,
    })
  }
  // 中圈 6 顆中大圓斑
  for (let i = 0; i < 6; i++) {
    spotSpecs.push({
      seg: 6.15 + (i % 2) * 0.32,
      angle: i * (TAU / 6) + 0.54,
      radius: 0.62 + ((i + 1) % 2) * 0.10,
      thick: 0.16,
    })
  }
  // 頂圈 2 顆飽滿頂斑（共 8 + 6 + 2 = 16 顆）
  spotSpecs.push(
    { seg: 7.75, angle: 0.65, radius: 0.56, thick: 0.14 },
    { seg: 7.85, angle: 0.65 + PI, radius: 0.52, thick: 0.14 }
  )

  const spotGeo = trackGeo(new SphereGeometry(1.0, 18, 12))
  const spotInst = trackInst(new InstancedMesh(spotGeo, matCapSpot, spotSpecs.length))
  spotInst.castShadow = false
  spotInst.receiveShadow = true
  const spotMat4 = new Matrix4()
  const spotQuat = new Quaternion()
  const spotPos = new Vector3()
  const spotScale = new Vector3()
  const spotUp = new Vector3(0, 1, 0)
  const spotNorm = new Vector3()
  for (let i = 0; i < spotSpecs.length; i++) {
    const sp = spotSpecs[i]
    const surf = sampleCapSurface(sp.seg)
    const sx = Math.sin(sp.angle)
    const cz = Math.cos(sp.angle)
    spotNorm.set(sx * surf.nr, surf.ny, cz * surf.nr).normalize()
    // 微嵌入傘面 3.5cm 確保 360° 零浮空縫隙
    const embed = -0.035
    spotPos.set(
      sx * surf.r + spotNorm.x * embed,
      surf.y + spotNorm.y * embed,
      cz * surf.r + spotNorm.z * embed
    )
    spotQuat.setFromUnitVectors(spotUp, spotNorm)
    spotScale.set(sp.radius, sp.thick, sp.radius)
    spotMat4.compose(spotPos, spotQuat, spotScale)
    spotInst.setMatrixAt(i, spotMat4)
  }
  spotInst.instanceMatrix.needsUpdate = true
  root.add(spotInst)

  // =========================================================================
  // 4. 厚實木門框、向內推開雙扇圓拱木門、小紅蘑菇門簷與黃金弓箭雕花木牌
  // =========================================================================
  const doorOuterZ = Math.sqrt(OUTER_R * OUTER_R - DOOR_HALF_W * DOOR_HALF_W) // ~4.368 m
  const doorFrameOuterGeo = trackGeo(
    createArchFrameGeometry(DOOR_HALF_W + 0.22, DOOR_HEIGHT - DOOR_HALF_W, DOOR_HALF_W, DOOR_HEIGHT - DOOR_HALF_W, 0, 0.26, 24, 0.018)
  )
  const doorFrameOuter = new Mesh(doorFrameOuterGeo, matOakDark)
  doorFrameOuter.position.set(0, FLOOR1_LOCAL_Y, doorOuterZ + 0.085)
  doorFrameOuter.castShadow = true
  doorFrameOuter.receiveShadow = true
  root.add(doorFrameOuter)

  // 門框外層暖木飾線（錯開 22mm 杜絕 Z-fighting）
  const doorFrameTrimGeo = trackGeo(
    createArchFrameGeometry(DOOR_HALF_W + 0.14, DOOR_HEIGHT - DOOR_HALF_W, DOOR_HALF_W + 0.04, DOOR_HEIGHT - DOOR_HALF_W, 0, 0.06, 24, 0.01)
  )
  const doorFrameTrim = new Mesh(doorFrameTrimGeo, matOakLight)
  doorFrameTrim.position.set(0, FLOOR1_LOCAL_Y, doorOuterZ + 0.21)
  root.add(doorFrameTrim)

  // 室內側圓拱門套
  const doorFrameInnerGeo = trackGeo(
    createArchFrameGeometry(DOOR_HALF_W + 0.16, DOOR_HEIGHT - DOOR_HALF_W, DOOR_HALF_W, DOOR_HEIGHT - DOOR_HALF_W, 0, 0.14, 24, 0.012)
  )
  const doorFrameInner = new Mesh(doorFrameInnerGeo, matOak)
  doorFrameInner.position.set(0, FLOOR1_LOCAL_Y, 4.02)
  root.add(doorFrameInner)

  // 雙扇向內推開圓拱木門（triplanar: false 材質）
  const leftDoorPivot = new Group()
  leftDoorPivot.position.set(-DOOR_HALF_W, FLOOR1_LOCAL_Y, DOOR_PLANE_Z)
  root.add(leftDoorPivot)

  const rightDoorPivot = new Group()
  rightDoorPivot.position.set(DOOR_HALF_W, FLOOR1_LOCAL_Y, DOOR_PLANE_Z)
  root.add(rightDoorPivot)

  const leftDoorGeo = trackGeo(
    createHalfArchDoorLeafGeometry(DOOR_HALF_W, DOOR_HEIGHT - DOOR_HALF_W, DOOR_LEAF_THICKNESS, -1, 18)
  )
  const rightDoorGeo = trackGeo(
    createHalfArchDoorLeafGeometry(DOOR_HALF_W, DOOR_HEIGHT - DOOR_HALF_W, DOOR_LEAF_THICKNESS, 1, 18)
  )
  const leftDoorMesh = new Mesh(leftDoorGeo, matDoorLeaf)
  leftDoorMesh.castShadow = true
  leftDoorMesh.receiveShadow = true
  leftDoorPivot.add(leftDoorMesh)

  const rightDoorMesh = new Mesh(rightDoorGeo, matDoorLeaf)
  rightDoorMesh.castShadow = true
  rightDoorMesh.receiveShadow = true
  rightDoorPivot.add(rightDoorMesh)

  // 門板橫向鍛鐵絞鏈飾帶與金色圓門環（內外雙側錯開 >= 18mm）
  const strapGeo = trackGeo(new BoxGeometry(0.68, 0.065, 0.02))
  const handleRingGeo = trackGeo(new TorusGeometry(0.065, 0.014, 8, 16))
  for (const [pivot, signX] of [[leftDoorPivot, 1], [rightDoorPivot, -1]] as const) {
    for (const sy of [0.46, 1.38]) {
      for (const sz of [DOOR_LEAF_THICKNESS * 0.5 + 0.018, -(DOOR_LEAF_THICKNESS * 0.5 + 0.018)]) {
        const strap = new Mesh(strapGeo, matIron)
        strap.position.set(signX * 0.38, sy, sz)
        pivot.add(strap)
      }
    }
    for (const sz of [DOOR_LEAF_THICKNESS * 0.5 + 0.032, -(DOOR_LEAF_THICKNESS * 0.5 + 0.032)]) {
      const ring = new Mesh(handleRingGeo, matGold)
      ring.position.set(signX * 0.68, 1.04, sz)
      pivot.add(ring)
    }
  }

  // 小紅底黃圓點蘑菇門簷（僅前半弧 phi ∈ [-PI/2, PI/2] 朝向 +Z，絕不穿入室內！）
  const porchCapGroup = new Group()
  porchCapGroup.position.set(0, DOOR_TOP_Y + 0.14, doorOuterZ + 0.08)
  root.add(porchCapGroup)

  const porchLathePts = [
    new Vector2(0.0, 0.72),
    new Vector2(0.55, 0.65),
    new Vector2(1.08, 0.44),
    new Vector2(1.38, 0.16),
    new Vector2(1.44, 0.0),
    new Vector2(1.18, 0.04),
  ]
  // LatheGeometry phiStart = -PI/2, phiLength = PI -> X ∈ [-r, +r], Z ∈ [0, +r]（僅凸向室外 +Z！）
  const porchCapGeo = trackGeo(new LatheGeometry(porchLathePts, 24, -PI * 0.5, PI))
  const porchCapMesh = new Mesh(porchCapGeo, matCapRed)
  porchCapMesh.castShadow = true
  porchCapMesh.receiveShadow = true
  porchCapGroup.add(porchCapMesh)

  // 門簷下方 5 顆立體小暖黃圓斑
  const porchSpots: readonly [number, number, number, number][] = [
    [0.0, 0.45, 0.96, 0.18],
    [-0.68, 0.34, 0.78, 0.16],
    [0.68, 0.34, 0.78, 0.16],
    [-1.08, 0.16, 0.48, 0.14],
    [1.08, 0.16, 0.48, 0.14],
  ]
  const porchSpotGeo = trackGeo(new SphereGeometry(1, 12, 10))
  for (const [sx, sy, sz, sr] of porchSpots) {
    const sp = new Mesh(porchSpotGeo, matCapSpot)
    sp.position.set(sx, sy, sz)
    sp.scale.set(sr, sr * 0.42, sr)
    sp.lookAt(sx * 2.2, sy * 2.6 + 0.6, sz * 2.2)
    porchCapGroup.add(sp)
  }

  // 門簷兩側斜撐橡木托架
  const bracketGeo = trackGeo(new BoxGeometry(0.14, 0.14, 0.92))
  for (const sx of [-1.02, 1.02]) {
    const br = new Mesh(bracketGeo, matOakDark)
    br.position.set(sx, DOOR_TOP_Y - 0.12, doorOuterZ + 0.44)
    br.rotation.x = -0.52
    br.castShadow = true
    root.add(br)
  }

  // 門簷正上方黃金彎弓＋直立金箭雕花木牌（bowman-sign-arch.webp 768×512 透明去背）
  const signGroup = new Group()
  signGroup.position.set(0, 4.26, doorOuterZ + 0.56)
  signGroup.rotation.x = 0.09 // 微前傾方便門前仰視
  root.add(signGroup)

  const signPlaneGeo = trackGeo(new PlaneGeometry(2.28, 1.52))
  const signMesh = new Mesh(signPlaneGeo, matSignArch)
  signMesh.castShadow = false
  signGroup.add(signMesh)

  // 木牌背後兩根深色固定橫樑（連回外牆）
  const signStrutGeo = trackGeo(new BoxGeometry(0.12, 0.12, 0.56))
  for (const sx of [-0.62, 0.62]) {
    const st = new Mesh(signStrutGeo, matOakDark)
    st.position.set(sx, -0.18, -0.30)
    signGroup.add(st)
  }

  // =========================================================================
  // 5. 環繞圓拱窗（一樓左右各 1 扇＋二樓北牆 2 扇翠綠暖日光＋二樓左右各 1 扇）
  // =========================================================================
  const buildArchedWindow = (
    angle: number,
    yBottom: number,
    halfW: number,
    springH: number,
    isNorthGreen: boolean
  ): void => {
    const winGroup = new Group()
    const rWin = OUTER_R + 0.04
    winGroup.position.set(Math.sin(angle) * rWin, yBottom, Math.cos(angle) * rWin)
    winGroup.rotation.y = angle
    root.add(winGroup)

    const outerFrame = new Mesh(
      trackGeo(createArchFrameGeometry(halfW + 0.12, springH, halfW - 0.02, springH, 0.10, 0.18, 18, 0.012)),
      matOakDark
    )
    outerFrame.castShadow = true
    winGroup.add(outerFrame)

    const glassGeo = trackGeo(createArchGlassGeometry(halfW, springH, 0.03))
    const glassOut = new Mesh(glassGeo, isNorthGreen ? matNorthWindowGlow : matWindowGlow)
    glassOut.position.z = 0.015
    winGroup.add(glassOut)

    // 室內側同步嵌窗（透出柔光，避免從室內看是一片空白牆）
    const winInGroup = new Group()
    const rIn = INNER_R - 0.03
    winInGroup.position.set(Math.sin(angle) * rIn, yBottom, Math.cos(angle) * rIn)
    winInGroup.rotation.y = angle + PI
    root.add(winInGroup)

    const innerFrame = new Mesh(
      trackGeo(createArchFrameGeometry(halfW + 0.10, springH, halfW - 0.02, springH, 0.08, 0.10, 16, 0.01)),
      matOak
    )
    winInGroup.add(innerFrame)
    const glassIn = new Mesh(glassGeo, isNorthGreen ? matNorthWindowGlow : matWindowGlow)
    glassIn.position.z = 0.015
    winInGroup.add(glassIn)

    // 外窗窗台托板
    const sill = new Mesh(trackGeo(new RoundedBoxGeometry(halfW * 2 + 0.34, 0.10, 0.28, 2, 0.015)), matOak)
    sill.position.set(0, 0.02, 0.08)
    winGroup.add(sill)
  }

  // 一樓左右兩側圓拱窗
  buildArchedWindow(74 * DEG, 1.12, 0.44, 0.64, false)
  buildArchedWindow(-74 * DEG, 1.12, 0.44, 0.64, false)
  // 二樓左右兩側圓拱窗
  buildArchedWindow(106 * DEG, 3.18, 0.44, 0.66, false)
  buildArchedWindow(-106 * DEG, 3.18, 0.44, 0.66, false)
  // 二樓北弧牆兩扇經典雙圓拱木格窗（透出翠綠暖日光）
  buildArchedWindow(156 * DEG, 3.16, 0.52, 0.78, true)
  buildArchedWindow(-156 * DEG, 3.16, 0.52, 0.78, true)

  // =========================================================================
  // 6. 門前迎賓石階＋紅地毯、兩座紅底金弓長掛旗、右側雙向箭頭路標、外圍樹叢
  // =========================================================================
  // 兩階寬敞石階（z = 4.35..5.65，y = 0.0 → 0.12 → 0.24，深埋至 -0.40 防斜坡懸空）
  const step1Geo = trackGeo(new RoundedBoxGeometry(STEP_HALF_W * 2, 0.52, 0.68, 2, 0.02))
  const step1 = new Mesh(step1Geo, matStone)
  step1.position.set(0, 0.12 - 0.26, 5.31)
  step1.receiveShadow = true
  step1.castShadow = true
  root.add(step1)

  const step2Geo = trackGeo(new RoundedBoxGeometry(STEP_HALF_W * 2, 0.64, 0.68, 2, 0.02))
  const step2 = new Mesh(step2Geo, matStone)
  step2.position.set(0, FLOOR1_LOCAL_Y - 0.32, 4.66)
  step2.receiveShadow = true
  step2.castShadow = true
  root.add(step2)

  // 石階左右矮石護緣
  const curbGeo = trackGeo(new RoundedBoxGeometry(0.18, 0.34, 1.38, 2, 0.02))
  for (const sx of [-STEP_HALF_W - 0.05, STEP_HALF_W + 0.05]) {
    const curb = new Mesh(curbGeo, matStoneDark)
    curb.position.set(sx, 0.14, 4.98)
    curb.receiveShadow = true
    root.add(curb)
  }

  // 門前石階紅地毯（比每階石板高 +12mm 杜絕 Z-fighting！）
  const carpetStep1 = new Mesh(trackGeo(new BoxGeometry(1.36, 0.014, 0.64)), matRug)
  carpetStep1.position.set(0, 0.12 + 0.012, 5.31)
  carpetStep1.receiveShadow = true
  root.add(carpetStep1)

  const carpetRiser = new Mesh(trackGeo(new BoxGeometry(1.36, 0.13, 0.016)), matRug)
  carpetRiser.position.set(0, 0.185, 4.995)
  root.add(carpetRiser)

  const carpetStep2 = new Mesh(trackGeo(new BoxGeometry(1.36, 0.014, 0.78)), matRug)
  carpetStep2.position.set(0, FLOOR1_LOCAL_Y + 0.012, 4.61)
  carpetStep2.receiveShadow = true
  root.add(carpetStep2)

  // 門前左右兩座立式紅底金弓長掛旗（±2.35, 4.95，桿頂金色小蘑菇帽）
  const outdoorBanners: Mesh[] = []
  const flagPoleGeo = trackGeo(new CylinderGeometry(0.065, 0.085, 3.62, 12))
  const flagBaseGeo = trackGeo(new CylinderGeometry(0.24, 0.30, 0.42, 12))
  const flagCrossGeo = trackGeo(new CylinderGeometry(0.042, 0.042, 1.12, 10))
  const flagClothGeo = trackGeo(new PlaneGeometry(0.92, 1.61, 4, 8))
  // 偏移原點至頂端以利微風輕擺
  flagClothGeo.translate(0, -0.805, 0)
  const miniCapGeo = trackGeo(
    new LatheGeometry(
      [
        new Vector2(0.0, 0.24),
        new Vector2(0.16, 0.20),
        new Vector2(0.26, 0.09),
        new Vector2(0.24, 0.0),
      ],
      16
    )
  )
  const miniStemGeo = trackGeo(new CylinderGeometry(0.07, 0.09, 0.16, 10))

  for (const fx of [FLAG_LEFT_X, FLAG_RIGHT_X]) {
    const fg = new Group()
    fg.position.set(fx, 0, FLAG_Z)
    root.add(fg)

    const fBase = new Mesh(flagBaseGeo, matStoneDark)
    fBase.position.y = 0.08
    fBase.castShadow = true
    fBase.receiveShadow = true
    fg.add(fBase)

    const fPole = new Mesh(flagPoleGeo, matOakDark)
    fPole.position.y = 1.88
    fPole.castShadow = true
    fg.add(fPole)

    // 頂端金色小蘑菇帽
    const stem = new Mesh(miniStemGeo, matOakLight)
    stem.position.y = 3.74
    fg.add(stem)
    const miniCap = new Mesh(miniCapGeo, matGold)
    miniCap.position.y = 3.78
    fg.add(miniCap)

    // 橫桿＋垂掛紅底金弓長旗
    const cross = new Mesh(flagCrossGeo, matOak)
    cross.rotation.z = PI * 0.5
    cross.position.set(0, 3.36, 0.10)
    fg.add(cross)

    const banner = new Mesh(flagClothGeo, matBannerRed)
    banner.position.set(0, 3.34, 0.12)
    fg.add(banner)
    outdoorBanners.push(banner)

    cylinderObstacles.push({ x: fx, z: FLAG_Z, radius: 0.22, minY: -1.0, maxY: 3.8 })
  }

  // 門前右側可愛木製雙向箭頭路標牌（lx = 3.1, lz = 5.6）
  const signPostGroup = new Group()
  signPostGroup.position.set(SIGNPOST_X, 0, SIGNPOST_Z)
  root.add(signPostGroup)

  const spPost = new Mesh(trackGeo(new CylinderGeometry(0.075, 0.09, 2.05, 10)), matOakDark)
  spPost.position.y = 0.90
  spPost.castShadow = true
  signPostGroup.add(spPost)

  const spCap = new Mesh(trackGeo(new SphereGeometry(0.10, 10, 8)), matOakLight)
  spCap.position.y = 1.94
  signPostGroup.add(spCap)

  const createArrowPlankGeo = (dir: 1 | -1): ExtrudeGeometry => {
    const s = new Shape()
    const halfH = 0.14
    const bodyLen = 0.52
    const tipLen = 0.24
    if (dir === 1) {
      s.moveTo(-bodyLen * 0.5, -halfH)
      s.lineTo(bodyLen * 0.5, -halfH)
      s.lineTo(bodyLen * 0.5 + tipLen, 0)
      s.lineTo(bodyLen * 0.5, halfH)
      s.lineTo(-bodyLen * 0.5, halfH)
    } else {
      s.moveTo(bodyLen * 0.5, -halfH)
      s.lineTo(-bodyLen * 0.5, -halfH)
      s.lineTo(-bodyLen * 0.5 - tipLen, 0)
      s.lineTo(-bodyLen * 0.5, halfH)
      s.lineTo(bodyLen * 0.5, halfH)
    }
    s.closePath()
    const g = new ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 })
    g.translate(0, 0, -0.0275)
    return g
  }
  const arrowTop = new Mesh(trackGeo(createArrowPlankGeo(1)), matOakLight)
  arrowTop.position.set(0.08, 1.56, 0.07)
  arrowTop.rotation.y = -0.26
  arrowTop.rotation.z = 0.05
  arrowTop.castShadow = true
  signPostGroup.add(arrowTop)

  const arrowBot = new Mesh(trackGeo(createArrowPlankGeo(-1)), matOak)
  arrowBot.position.set(-0.08, 1.16, 0.07)
  arrowBot.rotation.y = 0.34
  arrowBot.rotation.z = -0.04
  arrowBot.castShadow = true
  signPostGroup.add(arrowBot)

  cylinderObstacles.push({ x: SIGNPOST_X, z: SIGNPOST_Z, radius: 0.18, minY: -1.0, maxY: 2.2 })

  // 外圍茂密翠綠樹叢葉球（InstancedMesh 省 Draw Call，嚴格避開門前通道 z > 3.2 && |x| < 3.4）
  interface BushSpec {
    x: number
    y: number
    z: number
    sx: number
    sy: number
    sz: number
    tier: 0 | 1 | 2
  }
  const bushSpecs: BushSpec[] = []
  const bushClusters: readonly [number, number, number][] = [
    [-4.35, 3.15, 1.05],
    [4.45, 3.05, 1.0],
    [-5.05, 1.10, 1.25],
    [5.05, 1.15, 1.2],
    [-4.95, -1.55, 1.35],
    [5.00, -1.40, 1.3],
    [-3.75, -3.75, 1.3],
    [3.85, -3.65, 1.25],
    [-1.25, -4.95, 1.2],
    [1.35, -4.90, 1.25],
  ]
  for (let i = 0; i < bushClusters.length; i++) {
    const [cx, cz, sc] = bushClusters[i]
    bushSpecs.push({ x: cx, y: 0.42 * sc, z: cz, sx: 0.86 * sc, sy: 0.74 * sc, sz: 0.86 * sc, tier: 2 })
    bushSpecs.push({
      x: cx + Math.cos(i * 2.1) * 0.42 * sc,
      y: 0.62 * sc,
      z: cz + Math.sin(i * 2.1) * 0.42 * sc,
      sx: 0.66 * sc,
      sy: 0.62 * sc,
      sz: 0.66 * sc,
      tier: 1,
    })
    bushSpecs.push({
      x: cx - Math.sin(i * 1.7) * 0.35 * sc,
      y: 0.82 * sc,
      z: cz + Math.cos(i * 1.7) * 0.35 * sc,
      sx: 0.50 * sc,
      sy: 0.48 * sc,
      sz: 0.50 * sc,
      tier: 0,
    })
  }
  const bushGeo = trackGeo(new DodecahedronGeometry(1.0, 1))
  const bushMats = [matLeafBright, matLeafMid, matLeafDeep]
  for (let tier = 0; tier < 3; tier++) {
    const list = bushSpecs.filter((b) => b.tier === tier)
    const inst = trackInst(new InstancedMesh(bushGeo, bushMats[tier], list.length))
    inst.castShadow = true
    inst.receiveShadow = true
    const m = new Matrix4()
    const q = new Quaternion()
    const p = new Vector3()
    const s = new Vector3()
    for (let i = 0; i < list.length; i++) {
      const b = list[i]
      p.set(b.x, b.y, b.z)
      q.setFromAxisAngle(new Vector3(0, 1, 0), i * 0.9 + tier)
      s.set(b.sx, b.sy, b.sz)
      m.compose(p, q, s)
      inst.setMatrixAt(i, m)
    }
    inst.instanceMatrix.needsUpdate = true
    root.add(inst)
  }

  // =========================================================================
  // 7. 雙層挑高室內結構：一樓實木大廳、穹頂木桁架＋麻繩巨木橫樑＋鍛鐵雙燭台吊燈
  // =========================================================================
  // 一樓實木圓地板（頂面嚴格位於 FLOOR1_LOCAL_Y = 0.24，厚 16mm，與石台 0.222 分離）
  const floor1Geo = trackGeo(new CylinderGeometry(INNER_R + 0.04, INNER_R + 0.04, 0.016, 48))
  const floor1Mesh = new Mesh(floor1Geo, matFloorPlank)
  floor1Mesh.position.y = FLOOR1_LOCAL_Y - 0.008
  floor1Mesh.receiveShadow = true
  root.add(floor1Mesh)

  // 一樓入門紅地毯迎賓墊（比木地板高 +10mm 防 Z-fighting）
  const innerMat = new Mesh(trackGeo(new BoxGeometry(1.42, 0.012, 1.35)), matRug)
  innerMat.position.set(0, FLOOR1_LOCAL_Y + 0.010, 3.40)
  innerMat.receiveShadow = true
  root.add(innerMat)

  // 挑高木質圓拱內頂殼（y = 5.42..6.85m，距外紅傘帽 >= 0.25m 零穿模）
  const ceilingLathePts = [
    new Vector2(INNER_R + 0.08, WALL_H - 0.04),
    new Vector2(3.65, 5.95),
    new Vector2(2.60, 6.45),
    new Vector2(1.30, 6.76),
    new Vector2(0.0, 6.86),
  ]
  const ceilingGeo = trackGeo(new LatheGeometry(ceilingLathePts, 36))
  const ceilingMesh = new Mesh(ceilingGeo, matCeilingWood)
  root.add(ceilingMesh)

  // 8 根粗獷斜木樑（從牆頂匯聚至中央木輪轂）
  const rafterHub = new Mesh(trackGeo(new CylinderGeometry(0.42, 0.48, 0.34, 12)), matWalnut)
  rafterHub.position.y = 6.66
  root.add(rafterHub)

  const rafterGeo = trackGeo(new BoxGeometry(0.22, 0.26, 4.35))
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + PI / 8
    const rafter = new Mesh(rafterGeo, matWalnut)
    const rMid = 2.08
    rafter.position.set(Math.sin(a) * rMid, 6.04, Math.cos(a) * rMid)
    rafter.rotation.order = 'YXZ'
    rafter.rotation.y = a
    rafter.rotation.x = 0.29
    root.add(rafter)
  }

  // 兩根跨廳麻繩捆綁巨木橫樑（y = 5.48m，橫跨 X 軸）
  const crossBeamGeo = trackGeo(new CylinderGeometry(0.17, 0.19, 8.15, 10))
  const ropeWrapGeo = trackGeo(new TorusGeometry(0.20, 0.042, 8, 16))
  for (const bz of [-1.25, 1.35]) {
    const beam = new Mesh(crossBeamGeo, matOakDark)
    beam.rotation.z = PI * 0.5
    beam.position.set(0, 5.48, bz)
    root.add(beam)
    // 橫樑兩端與中央麻繩纏繞束圈
    for (const rx of [-2.4, -0.1, 0.0, 0.1, 2.4]) {
      const rope = new Mesh(ropeWrapGeo, matRope)
      rope.rotation.y = PI * 0.5
      rope.position.set(rx, 5.48, bz)
      root.add(rope)
    }
  }

  // 兩盞垂吊鍛鐵鍊條＋多燭台暖黃吊燈（高度 y = 4.65..6.4m，update 中柔和搖曳）
  const chandeliers: Group[] = []
  const chainLinkGeo = trackGeo(new TorusGeometry(0.055, 0.015, 6, 12))
  const wheelGeo = trackGeo(new TorusGeometry(0.72, 0.045, 10, 24))
  const spokeGeo = trackGeo(new BoxGeometry(1.42, 0.035, 0.035))
  const candleGeo = trackGeo(new CylinderGeometry(0.032, 0.035, 0.18, 8))
  const flameGeo = trackGeo(new OctahedronGeometry(0.048, 0))
  const candleCupGeo = trackGeo(new CylinderGeometry(0.075, 0.05, 0.035, 10))

  const createChandelier = (cx: number, cz: number, topY: number, chainLen: number): void => {
    const pivot = new Group()
    pivot.position.set(cx, topY, cz)
    interiorDetailGroup.add(pivot)

    const links = Math.max(4, Math.round(chainLen / 0.11))
    for (let i = 0; i < links; i++) {
      const link = new Mesh(chainLinkGeo, matIron)
      link.position.y = -0.08 - i * (chainLen / links)
      link.rotation.y = (i % 2) * (PI * 0.5)
      pivot.add(link)
    }

    const bodyY = -chainLen
    const wheel = new Mesh(wheelGeo, matIron)
    wheel.rotation.x = PI * 0.5
    wheel.position.y = bodyY
    pivot.add(wheel)

    for (let s = 0; s < 3; s++) {
      const spoke = new Mesh(spokeGeo, matIron)
      spoke.position.y = bodyY
      spoke.rotation.y = (s * PI) / 3
      pivot.add(spoke)
    }

    const centerKnob = new Mesh(trackGeo(new SphereGeometry(0.09, 10, 8)), matGold)
    centerKnob.position.y = bodyY
    pivot.add(centerKnob)

    // 6 支燭台
    for (let c = 0; c < 6; c++) {
      const a = (c / 6) * TAU
      const r = 0.72
      const px = Math.cos(a) * r
      const pz = Math.sin(a) * r
      const cup = new Mesh(candleCupGeo, matIron)
      cup.position.set(px, bodyY + 0.04, pz)
      pivot.add(cup)

      const candle = new Mesh(candleGeo, matCandleWax)
      candle.position.set(px, bodyY + 0.14, pz)
      pivot.add(candle)

      const flame = new Mesh(flameGeo, matCandleFlame)
      flame.position.set(px, bodyY + 0.27, pz)
      flame.scale.set(0.85, 1.35, 0.85)
      pivot.add(flame)
    }

    chandeliers.push(pivot)
  }

  createChandelier(0.0, 1.35, 5.48, 0.95)
  createChandelier(0.25, -1.25, 5.48, 0.78)

  // 室內單一暖光 PointLight（僅 1 盞，遠距自動關閉省效能！）
  const interiorLight = new PointLight(0xffcb80, 0, 14.5, 1.6)
  interiorLight.position.set(0.0, 4.15, 0.15)
  interiorLight.castShadow = false
  interiorLight.visible = false
  root.add(interiorLight)

  // =========================================================================
  // 8. 一樓北牆訓練區（雙箭靶＋插靶羽箭、深藍＆墨綠大陶壺箭筒、弓矛架、裝飾拱門、右側翠綠長條旗）
  // =========================================================================
  const arrowShaftGeo = trackGeo(new CylinderGeometry(0.011, 0.011, 0.82, 6))
  const arrowHeadGeo = trackGeo(new ConeGeometry(0.026, 0.085, 6))
  const arrowFletchGeo = trackGeo(new PlaneGeometry(0.065, 0.15))

  const createArrow = (useRedFeather: boolean): Group => {
    const ag = new Group()
    const shaft = new Mesh(arrowShaftGeo, matOakLight)
    shaft.position.y = 0.41
    ag.add(shaft)
    const head = new Mesh(arrowHeadGeo, matSilver)
    head.position.y = 0.85
    ag.add(head)
    const fMat = useRedFeather ? matFeatherRed : matFeatherWhite
    for (let f = 0; f < 2; f++) {
      const fl = new Mesh(arrowFletchGeo, fMat)
      fl.position.y = 0.10
      fl.rotation.y = f * (PI * 0.5)
      ag.add(fl)
    }
    return ag
  }

  // 兩面經典紅白同心圓箭靶（一樓北牆二樓夾層下方）
  const targetDiscGeo = trackGeo(new CylinderGeometry(0.56, 0.56, 0.14, 28))
  targetDiscGeo.rotateX(PI * 0.5)
  const targetFaceGeo = trackGeo(new CircleGeometry(0.54, 28))
  const targetLegGeo = trackGeo(new CylinderGeometry(0.042, 0.048, 1.32, 8))

  for (const [tx, tz, idx] of [[-0.85, -3.32, 0], [0.85, -3.32, 1]] as const) {
    const tg = new Group()
    tg.position.set(tx, FLOOR1_LOCAL_Y, tz)
    interiorDetailGroup.add(tg)

    // 三腳木靶架（前兩腳微後仰貼盤、後腳向後斜撐，全腳穩踏一樓木地板且零穿內牆）
    const legL = new Mesh(targetLegGeo, matOakDark)
    legL.position.set(-0.32, 0.665, 0.04)
    legL.rotation.z = -0.20
    legL.rotation.x = -0.08
    tg.add(legL)

    const legR = new Mesh(targetLegGeo, matOakDark)
    legR.position.set(0.32, 0.665, 0.04)
    legR.rotation.z = 0.20
    legR.rotation.x = -0.08
    tg.add(legR)

    const legBack = new Mesh(targetLegGeo, matOakDark)
    legBack.position.set(0, 0.655, -0.22)
    legBack.rotation.x = 0.26
    tg.add(legBack)

    // 靶盤本體＋正面紅白同心圓
    const disc = new Mesh(targetDiscGeo, matRope)
    disc.position.set(0, 1.06, 0.08)
    disc.rotation.x = -0.10
    tg.add(disc)

    const face = new Mesh(targetFaceGeo, matTargetFace)
    face.position.set(0, 1.06, 0.162) // 錯開 +12mm 防 Z-fighting
    face.rotation.x = -0.10
    tg.add(face)

    // 靶心真實插著 4 支帶羽尾立體羽箭
    const hits: readonly [number, number, number, number][] =
      idx === 0
        ? [
            [0.02, 0.03, 0.08, -0.06],
            [-0.14, 0.10, -0.05, 0.09],
            [0.16, -0.08, 0.12, 0.05],
            [-0.06, -0.18, -0.09, -0.08],
          ]
        : [
            [-0.03, 0.02, -0.06, 0.07],
            [0.12, 0.14, 0.08, -0.05],
            [-0.18, -0.05, -0.10, 0.04],
            [0.08, -0.16, 0.05, -0.10],
          ]
    for (let h = 0; h < hits.length; h++) {
      const [hx, hy, rx, ry] = hits[h]
      const arr = createArrow(h % 2 === 0)
      // 箭頭朝向 -Z 插入靶心，箭尾伸向 +Z
      arr.rotation.x = -PI * 0.5 + rx
      arr.rotation.z = ry
      arr.position.set(hx, 1.06 + hy, 0.15 + 0.72)
      tg.add(arr)
    }

    boxObstacles.push({
      x: tx,
      z: tz,
      halfW: 0.52,
      halfD: 0.36,
      rotY: 0,
      minY: -0.2,
      maxY: 1.95,
    })
  }

  // 深藍＆墨綠大陶壺箭筒 ×2（插滿羽箭）
  const potProfile = [
    new Vector2(0.0, 0.0),
    new Vector2(0.22, 0.02),
    new Vector2(0.32, 0.24),
    new Vector2(0.30, 0.54),
    new Vector2(0.18, 0.74),
    new Vector2(0.23, 0.84),
    new Vector2(0.19, 0.86),
  ]
  const potGeo = trackGeo(new LatheGeometry(potProfile, 20))
  const potRimGeo = trackGeo(new TorusGeometry(0.21, 0.028, 8, 20))

  for (const [px, pz, matPot] of [
    [-1.78, -3.22, matPotBlue],
    [1.78, -3.22, matPotGreen],
  ] as const) {
    const pg = new Group()
    pg.position.set(px, FLOOR1_LOCAL_Y, pz)
    interiorDetailGroup.add(pg)

    const pot = new Mesh(potGeo, matPot)
    pg.add(pot)

    const rim = new Mesh(potRimGeo, matGold)
    rim.rotation.x = PI * 0.5
    rim.position.y = 0.82
    pg.add(rim)

    // 壺口斜插 9 支羽箭（箭尾羽翼向上伸出壺口）
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + px * 0.5
      const arr = createArrow(k % 2 === 0)
      // 箭頭朝下插在壺裡、羽毛朝上露出
      arr.rotation.z = PI + 0.14 + (k % 3) * 0.04
      arr.rotation.y = a
      arr.position.set(Math.cos(a) * 0.08, 1.24 + (k % 2) * 0.05, Math.sin(a) * 0.08)
      pg.add(arr)
    }

    cylinderObstacles.push({ x: px, z: pz, radius: 0.34, minY: -0.2, maxY: 1.8 })
  }

  // 靠牆長矛與備用長弓木架（一樓東北弧牆）
  const rackGroup = new Group()
  rackGroup.position.set(2.68, FLOOR1_LOCAL_Y, -2.68)
  rackGroup.rotation.y = -PI * 0.25
  interiorDetailGroup.add(rackGroup)

  const rackBase = new Mesh(trackGeo(new RoundedBoxGeometry(1.18, 0.10, 0.42, 2, 0.015)), matOakDark)
  rackBase.position.y = 0.05
  rackGroup.add(rackBase)

  const rackBar = new Mesh(trackGeo(new BoxGeometry(1.16, 0.08, 0.08)), matOak)
  rackBar.position.set(0, 1.02, -0.10)
  rackGroup.add(rackBar)
  for (const sx of [-0.52, 0.52]) {
    const post = new Mesh(trackGeo(new BoxGeometry(0.09, 1.24, 0.10)), matOakDark)
    post.position.set(sx, 0.62, -0.10)
    rackGroup.add(post)
  }

  // 3 支鍛鐵長矛（嚴格低於二樓底板 y=2.17m，杜絕向上穿板）
  const spearShaftGeo = trackGeo(new CylinderGeometry(0.022, 0.024, 1.52, 8))
  const spearTipGeo = trackGeo(new ConeGeometry(0.056, 0.22, 6))
  for (let s = 0; s < 3; s++) {
    const sx = -0.36 + s * 0.18
    const sp = new Mesh(spearShaftGeo, matOakLight)
    sp.position.set(sx, 0.80, -0.02)
    sp.rotation.x = -0.08
    rackGroup.add(sp)
    const tip = new Mesh(spearTipGeo, matSilver)
    tip.position.set(sx, 1.66, -0.09)
    tip.rotation.x = -0.08
    rackGroup.add(tip)
  }

  // 3 把彎曲反曲長弓
  const bowCurve = new CatmullRomCurve3([
    new Vector3(0, -0.58, 0.0),
    new Vector3(0, -0.30, 0.16),
    new Vector3(0, 0.0, 0.20),
    new Vector3(0, 0.30, 0.16),
    new Vector3(0, 0.58, 0.0),
  ])
  const bowLimbGeo = trackGeo(new TubeGeometry(bowCurve, 16, 0.024, 7, false))
  const bowStringGeo = trackGeo(new CylinderGeometry(0.005, 0.005, 1.16, 4))
  for (let b = 0; b < 3; b++) {
    const bx = 0.14 + b * 0.17
    const limb = new Mesh(bowLimbGeo, matOakLight)
    limb.position.set(bx, 0.86, 0.02)
    limb.rotation.y = 0.35
    rackGroup.add(limb)
    const str = new Mesh(bowStringGeo, matRope)
    str.position.set(bx, 0.86, 0.02)
    rackGroup.add(str)
  }

  boxObstacles.push({
    x: 2.68,
    z: -2.68,
    halfW: 0.62,
    halfD: 0.28,
    rotY: -PI * 0.25,
    minY: -0.2,
    maxY: 2.0,
  })

  // 右側角落裝飾小木拱門框（貼合東偏北弧牆）
  const decoDoorAngle = 118 * DEG
  const decoDoorGroup = new Group()
  decoDoorGroup.position.set(
    Math.sin(decoDoorAngle) * (INNER_R - 0.06),
    FLOOR1_LOCAL_Y + 0.01,
    Math.cos(decoDoorAngle) * (INNER_R - 0.06)
  )
  decoDoorGroup.rotation.y = decoDoorAngle + PI
  interiorDetailGroup.add(decoDoorGroup)

  const decoFrame = new Mesh(
    trackGeo(createArchFrameGeometry(0.58, 1.12, 0.45, 1.12, 0, 0.12, 16, 0.01)),
    matOakDark
  )
  decoDoorGroup.add(decoFrame)
  const decoPanel = new Mesh(trackGeo(createArchGlassGeometry(0.45, 1.12, 0.05)), matOak)
  decoDoorGroup.add(decoPanel)
  const decoRing = new Mesh(handleRingGeo, matGold)
  decoRing.position.set(0.24, 0.82, 0.055)
  decoDoorGroup.add(decoRing)

  // 右側挑高無窗主牆（東偏南 46° 內側）巨幅翠綠金日紋長條旗（從二樓垂掛至一樓，bowman-banner-green.webp，避開正門與東窗零穿模）
  const indoorBannerAngle = 46 * DEG
  const indoorBannerR = INNER_R - 0.36
  const indoorBannerGroup = new Group()
  indoorBannerGroup.position.set(
    Math.sin(indoorBannerAngle) * indoorBannerR,
    4.68,
    Math.cos(indoorBannerAngle) * indoorBannerR
  )
  indoorBannerGroup.rotation.y = indoorBannerAngle + PI
  root.add(indoorBannerGroup)

  const indoorBannerRod = new Mesh(trackGeo(new CylinderGeometry(0.052, 0.052, 1.76, 10)), matOakDark)
  indoorBannerRod.rotation.z = PI * 0.5
  indoorBannerGroup.add(indoorBannerRod)
  for (const bx of [-0.88, 0.88]) {
    const fin = new Mesh(trackGeo(new SphereGeometry(0.075, 10, 8)), matGold)
    fin.position.set(bx, 0, 0)
    indoorBannerGroup.add(fin)
  }

  const greenBannerGeo = trackGeo(new PlaneGeometry(1.54, 3.05, 4, 8))
  greenBannerGeo.translate(0, -1.54, 0.02)
  const indoorGreenBanner = new Mesh(greenBannerGeo, matBannerGreen)
  indoorBannerGroup.add(indoorGreenBanner)

  // =========================================================================
  // 9. 左側寬闊橡木扶手樓梯（lx ∈ [-3.25, -2.05], lz = +1.75 → -0.55，12 階）
  // =========================================================================
  const stairGroup = new Group()
  stairGroup.name = 'bowman_school_oak_stairs'
  root.add(stairGroup)

  const stairW = STAIR_X_MAX - STAIR_X_MIN // 1.20 m
  const stairCenterX = (STAIR_X_MIN + STAIR_X_MAX) * 0.5 // -2.65 m
  const stairRun = STAIR_Z_START - STAIR_Z_END // 2.30 m
  const stairRise = FLOOR2_LOCAL_Y - FLOOR1_LOCAL_Y // 2.11 m
  const stepRise = stairRise / STAIR_STEPS
  const stepDepth = stairRun / STAIR_STEPS

  const treadGeo = trackGeo(new RoundedBoxGeometry(stairW, 0.065, stepDepth + 0.045, 2, 0.012))
  const riserGeo = trackGeo(new BoxGeometry(stairW - 0.02, stepRise, 0.035))

  for (let i = 0; i < STAIR_STEPS; i++) {
    const topY = FLOOR1_LOCAL_Y + (i + 1) * stepRise
    const zCenter = STAIR_Z_START - (i + 0.5) * stepDepth

    const tread = new Mesh(treadGeo, matOakLight)
    tread.position.set(stairCenterX, topY - 0.0325, zCenter)
    tread.castShadow = true
    tread.receiveShadow = true
    stairGroup.add(tread)

    const riser = new Mesh(riserGeo, matOakDark)
    riser.position.set(stairCenterX, topY - stepRise * 0.5, zCenter + stepDepth * 0.5 - 0.01)
    stairGroup.add(riser)
  }

  // 樓梯兩側實心橡木斜樑（Stringers）＋ 梯下封板，軸向精準收於一樓與二樓板間不穿地
  const handrailLen = Math.hypot(stairRun, stairRise) + 0.16
  const stringerLen = Math.hypot(stairRun, stairRise) - 0.24
  const stringerPitch = Math.atan2(stairRise, stairRun)
  const stringerGeo = trackGeo(new BoxGeometry(0.11, 0.20, stringerLen))
  for (const sx of [STAIR_X_MIN + 0.04, STAIR_X_MAX - 0.04]) {
    const str = new Mesh(stringerGeo, matOakDark)
    str.position.set(sx, (FLOOR1_LOCAL_Y + FLOOR2_LOCAL_Y) * 0.5, (STAIR_Z_START + STAIR_Z_END) * 0.5)
    str.rotation.x = stringerPitch
    stairGroup.add(str)
  }

  // 梯下實心垂直木圍板（僅覆蓋中後半段 lz ∈ [-0.55, 1.15]，營造溫馨儲物櫃感）
  const underStairSteps = 5
  for (let u = 0; u < underStairSteps; u++) {
    const f0 = u / underStairSteps
    const f1 = (u + 1) / underStairSteps
    const zMid = lerp(1.20, STAIR_Z_END, (f0 + f1) * 0.5)
    const segLen = (1.20 - STAIR_Z_END) / underStairSteps + 0.02
    const h = clamp(lerp(FLOOR1_LOCAL_Y, FLOOR2_LOCAL_Y, (STAIR_Z_START - zMid) / stairRun) - FLOOR1_LOCAL_Y - 0.10, 0.25, 2.0)
    const block = new Mesh(trackGeo(new BoxGeometry(stairW - 0.12, h, segLen)), matOak)
    block.position.set(stairCenterX, FLOOR1_LOCAL_Y + h * 0.5, zMid)
    stairGroup.add(block)
  }

  // 樓梯左右兩側雕花橡木球柱扶手（lz = +1.75 入口敞開、lz = -0.55 無縫接合二樓！）
  const newelPostGeo = trackGeo(new CylinderGeometry(0.068, 0.082, 1.02, 12))
  const newelBallGeo = trackGeo(new SphereGeometry(0.095, 12, 10))
  const stairBalusterGeo = trackGeo(new CylinderGeometry(0.028, 0.034, 0.86, 8))
  const stairHandrailGeo = trackGeo(new CylinderGeometry(0.048, 0.048, handrailLen, 10))
  stairHandrailGeo.rotateX(PI * 0.5)

  for (const sx of [STAIR_X_MIN + 0.04, STAIR_X_MAX - 0.04]) {
    // 底部起柱（lz = +1.75）與頂端接柱（lz = -0.55）
    for (const [pz, py] of [[STAIR_Z_START, FLOOR1_LOCAL_Y], [STAIR_Z_END, FLOOR2_LOCAL_Y]] as const) {
      const post = new Mesh(newelPostGeo, matOakDark)
      post.position.set(sx, py + 0.51, pz)
      stairGroup.add(post)
      const ball = new Mesh(newelBallGeo, matOakLight)
      ball.position.set(sx, py + 1.06, pz)
      stairGroup.add(ball)
    }
    // 斜扶手橫桿
    const rail = new Mesh(stairHandrailGeo, matOakLight)
    rail.position.set(sx, (FLOOR1_LOCAL_Y + FLOOR2_LOCAL_Y) * 0.5 + 0.88, (STAIR_Z_START + STAIR_Z_END) * 0.5)
    rail.rotation.x = stringerPitch
    stairGroup.add(rail)

    // 中間 6 根細圓欄柱
    for (let b = 1; b <= 6; b++) {
      const f = b / 7
      const bz = lerp(STAIR_Z_START, STAIR_Z_END, f)
      const by = lerp(FLOOR1_LOCAL_Y, FLOOR2_LOCAL_Y, f)
      const bal = new Mesh(stairBalusterGeo, matOak)
      bal.position.set(sx, by + 0.44, bz)
      stairGroup.add(bal)
    }
  }

  // =========================================================================
  // 10. 二樓挑高觀禮平台（lz ∈ [-4.10, -0.55]）、前緣木欄杆、赫莉娜講台長桌與高背講壇
  // =========================================================================
  const floor2Thickness = 0.18
  const floor2DeckGeo = trackGeo(createMezzanineDeckGeometry(INNER_R - 0.02, FLOOR2_Z_FRONT, floor2Thickness, 44))
  const floor2Deck = new Mesh(floor2DeckGeo, matFloorPlank)
  floor2Deck.position.y = FLOOR2_LOCAL_Y
  floor2Deck.receiveShadow = true
  floor2Deck.castShadow = true
  root.add(floor2Deck)

  // 二樓前緣厚實橡木承重橫樑＋一樓兩根承重圓柱
  const deckHalfSpan = Math.sqrt(Math.max(0, INNER_R * INNER_R - FLOOR2_Z_FRONT * FLOOR2_Z_FRONT))
  const frontBeam = new Mesh(trackGeo(new RoundedBoxGeometry(deckHalfSpan * 2, 0.24, 0.22, 2, 0.02)), matOakDark)
  frontBeam.position.set(0, FLOOR2_LOCAL_Y - 0.18, FLOOR2_Z_FRONT - 0.04)
  root.add(frontBeam)

  const colHeight = FLOOR2_LOCAL_Y - FLOOR1_LOCAL_Y - 0.14
  const supportColGeo = trackGeo(new CylinderGeometry(0.125, 0.145, colHeight, 12))
  const supportCapGeo = trackGeo(new CylinderGeometry(0.18, 0.14, 0.14, 12))
  for (const [cx, cz] of [[-1.88, -0.68], [2.35, -0.68]] as const) {
    const col = new Mesh(supportColGeo, matOakDark)
    col.position.set(cx, FLOOR1_LOCAL_Y + colHeight * 0.5, cz)
    col.castShadow = true
    root.add(col)

    const colTop = new Mesh(supportCapGeo, matOak)
    colTop.position.set(cx, FLOOR2_LOCAL_Y - 0.22, cz)
    root.add(colTop)

    cylinderObstacles.push({ x: cx, z: cz, radius: 0.15, minY: -0.2, maxY: FLOOR2_LOCAL_Y - 0.2 })
  }

  // 二樓前緣整排圓潤木欄杆扶手（於左側樓梯口 lx ∈ [-3.25, -2.05] 完整留出寬敞缺口！）
  const buildFloor2RailSegment = (x0: number, x1: number): void => {
    const len = x1 - x0
    if (len <= 0.12) return
    const xMid = (x0 + x1) * 0.5
    const topRail = new Mesh(trackGeo(new CylinderGeometry(0.048, 0.048, len + 0.06, 10)), matOakLight)
    topRail.rotation.z = PI * 0.5
    topRail.position.set(xMid, FLOOR2_LOCAL_Y + 0.90, FLOOR2_Z_FRONT)
    root.add(topRail)

    const botRail = new Mesh(trackGeo(new BoxGeometry(len, 0.06, 0.07)), matOakDark)
    botRail.position.set(xMid, FLOOR2_LOCAL_Y + 0.10, FLOOR2_Z_FRONT)
    root.add(botRail)

    const count = Math.max(2, Math.round(len / 0.28))
    const balGeo = trackGeo(new CylinderGeometry(0.028, 0.034, 0.80, 8))
    for (let i = 0; i <= count; i++) {
      const bx = lerp(x0, x1, i / count)
      const isEnd = i === 0 || i === count
      const post = new Mesh(isEnd ? newelPostGeo : balGeo, isEnd ? matOakDark : matOak)
      post.position.set(bx, FLOOR2_LOCAL_Y + (isEnd ? 0.48 : 0.49), FLOOR2_Z_FRONT)
      root.add(post)
      if (isEnd) {
        const ball = new Mesh(newelBallGeo, matOakLight)
        ball.position.set(bx, FLOOR2_LOCAL_Y + 1.03, FLOOR2_Z_FRONT)
        root.add(ball)
      }
    }
  }
  // 左短段欄杆（牆邊 -4.06 到樓梯左緣 -3.28）與右主段欄杆（樓梯右緣 -2.02 到牆邊 +4.06）
  buildFloor2RailSegment(-deckHalfSpan + 0.06, FLOOR2_GAP_X_MIN)
  buildFloor2RailSegment(FLOOR2_GAP_X_MAX, deckHalfSpan - 0.06)

  // 二樓鋪設一條優雅紅金迎賓地毯（從樓梯口延伸至赫莉娜講台前，+10mm 防 Z-fighting）
  const floor2Carpet = new Mesh(trackGeo(new BoxGeometry(3.85, 0.012, 1.32)), matRug)
  floor2Carpet.position.set(-0.55, FLOOR2_LOCAL_Y + 0.010, -1.42)
  floor2Carpet.receiveShadow = true
  root.add(floor2Carpet)

  // 二樓中央偏東：赫莉娜轉職講台長桌（lx = 0.35, lz = -2.65）＋翠綠金日紋桌布
  const deskGroup = new Group()
  deskGroup.position.set(LECTERN_X, FLOOR2_LOCAL_Y, LECTERN_Z)
  interiorDetailGroup.add(deskGroup)

  const deskW = 1.92
  const deskD = 0.76
  const deskH = 0.86
  const deskTop = new Mesh(trackGeo(new RoundedBoxGeometry(deskW, 0.08, deskD, 2, 0.015)), matOakDark)
  deskTop.position.y = deskH - 0.04
  deskTop.castShadow = true
  deskTop.receiveShadow = true
  deskGroup.add(deskTop)

  const deskBody = new Mesh(trackGeo(new BoxGeometry(deskW - 0.14, deskH - 0.08, deskD - 0.12)), matOak)
  deskBody.position.y = (deskH - 0.08) * 0.5
  deskGroup.add(deskBody)

  // 翠綠金日紋桌布（複用 bowman-banner-green.webp，前垂與桌面錯開 +12mm 絕無 Z-fighting）
  const runnerTop = new Mesh(trackGeo(new BoxGeometry(0.96, 0.014, deskD + 0.02)), matBannerGreen)
  runnerTop.position.set(0, deskH + 0.012, 0)
  deskGroup.add(runnerTop)

  const runnerFront = new Mesh(trackGeo(new PlaneGeometry(0.96, 0.74)), matBannerGreen)
  runnerFront.position.set(0, deskH - 0.38, deskD * 0.5 + 0.016)
  deskGroup.add(runnerFront)

  // 桌上轉職捲軸手冊、羽毛筆與金色紋章
  const scrollBody = new Mesh(trackGeo(new BoxGeometry(0.36, 0.032, 0.26)), matParchment)
  scrollBody.position.set(-0.56, deskH + 0.022, 0.06)
  scrollBody.rotation.y = 0.18
  deskGroup.add(scrollBody)

  const inkBottle = new Mesh(trackGeo(new CylinderGeometry(0.036, 0.045, 0.08, 10)), matIron)
  inkBottle.position.set(0.56, deskH + 0.04, 0.10)
  deskGroup.add(inkBottle)

  const quill = new Mesh(trackGeo(new PlaneGeometry(0.055, 0.24)), matFeatherWhite)
  quill.position.set(0.60, deskH + 0.16, 0.10)
  quill.rotation.z = -0.32
  deskGroup.add(quill)

  const deskEmblem = new Mesh(trackGeo(new CylinderGeometry(0.11, 0.12, 0.024, 16)), matGold)
  deskEmblem.position.set(0, deskH + 0.024, 0.02)
  deskGroup.add(deskEmblem)

  boxObstacles.push({
    x: LECTERN_X,
    z: LECTERN_Z,
    halfW: deskW * 0.5 + 0.02,
    halfD: deskD * 0.5 + 0.02,
    rotY: 0,
    minY: FLOOR2_LOCAL_Y - 0.4,
    maxY: FLOOR2_LOCAL_Y + 2.0,
  })

  // 後方高背雕花木講壇（頂部擺置銀色弓手戰盔徽飾）
  const throneGroup = new Group()
  throneGroup.position.set(LECTERN_X, FLOOR2_LOCAL_Y, -3.38)
  interiorDetailGroup.add(throneGroup)

  const thronePlinth = new Mesh(trackGeo(new RoundedBoxGeometry(1.16, 0.14, 0.54, 2, 0.02)), matOakDark)
  thronePlinth.position.y = 0.07
  throneGroup.add(thronePlinth)

  const throneBack = new Mesh(trackGeo(new RoundedBoxGeometry(0.98, 1.88, 0.14, 2, 0.02)), matOakDark)
  throneBack.position.set(0, 1.02, -0.14)
  throneGroup.add(throneBack)

  const throneInlay = new Mesh(trackGeo(new PlaneGeometry(0.72, 1.44)), matBannerGreen)
  throneInlay.position.set(0, 1.04, -0.056) // 錯開 +14mm 防 Z-fighting
  throneGroup.add(throneInlay)

  for (const sx of [-0.52, 0.52]) {
    const pillar = new Mesh(trackGeo(new CylinderGeometry(0.06, 0.075, 2.04, 10)), matOak)
    pillar.position.set(sx, 1.06, -0.12)
    throneGroup.add(pillar)
    const cap = new Mesh(trackGeo(new SphereGeometry(0.085, 10, 8)), matGold)
    cap.position.set(sx, 2.12, -0.12)
    throneGroup.add(cap)
  }

  // 講壇頂部銀色弓手戰盔徽飾（銀盔穹頂＋雙側羽翼飾＋金護額）
  const helmGroup = new Group()
  helmGroup.position.set(0, 2.16, -0.12)
  throneGroup.add(helmGroup)

  const helmDome = new Mesh(trackGeo(new SphereGeometry(0.22, 16, 12, 0, TAU, 0, PI * 0.65)), matSilver)
  helmGroup.add(helmDome)
  const helmBrim = new Mesh(trackGeo(new TorusGeometry(0.215, 0.03, 8, 20)), matGold)
  helmBrim.rotation.x = PI * 0.5
  helmBrim.position.y = -0.04
  helmGroup.add(helmBrim)
  const helmCrest = new Mesh(trackGeo(new BoxGeometry(0.04, 0.16, 0.28)), matGold)
  helmCrest.position.set(0, 0.20, -0.02)
  helmGroup.add(helmCrest)

  const wingGeo = trackGeo(new BoxGeometry(0.24, 0.09, 0.03))
  for (const wx of [-1, 1]) {
    const wing = new Mesh(wingGeo, matSilver)
    wing.position.set(wx * 0.28, 0.08, 0.02)
    wing.rotation.z = wx * 0.42
    wing.rotation.y = -wx * 0.25
    helmGroup.add(wing)
  }

  boxObstacles.push({
    x: LECTERN_X,
    z: -3.38,
    halfW: 0.60,
    halfD: 0.30,
    rotY: 0,
    minY: FLOOR2_LOCAL_Y - 0.4,
    maxY: FLOOR2_LOCAL_Y + 2.4,
  })

  // =========================================================================
  // 11. 赫莉娜教官進駐二樓講台前（lx = 0.35, ly = FLOOR2_LOCAL_Y, lz = -1.75）
  // =========================================================================
  const athenaRoot = new Group()
  athenaRoot.name = 'npc_athena_pierce'
  athenaRoot.position.set(ATHENA_LOCAL_X, FLOOR2_LOCAL_Y, ATHENA_LOCAL_Z)
  root.add(athenaRoot)

  // 腳底柔和接觸影盤（+0.004m 防 Z-fighting）
  const athenaShadowMat = trackMat(
    new MeshBasicMaterial({
      map: texNpcShadow,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    })
  )
  const athenaShadow = new Mesh(trackGeo(new CircleGeometry(0.46, 20)), athenaShadowMat)
  athenaShadow.rotation.x = -PI * 0.5
  athenaShadow.position.y = 0.004
  athenaShadow.scale.set(1.0, 0.78, 1.0)
  athenaShadow.renderOrder = 1
  athenaRoot.add(athenaShadow)

  // 迎客旋轉樞軸（預設面向 +Z，±0.55 rad 平滑轉向靠近相機）
  const athenaPivot = new Group()
  athenaPivot.rotation.y = 0
  athenaRoot.add(athenaPivot)

  const athenaSpriteGeo = trackGeo(new PlaneGeometry(ATHENA_ASPECT, 1.0))
  athenaSpriteGeo.translate(0, 0.5, 0) // 原點嚴格位於腳底，呼吸縮放絕不浮空
  const athenaSpriteMat = trackMat(
    new MeshBasicMaterial({
      map: texAthena,
      color: 0xfdfbf7,
      alphaTest: 0.45,
      side: DoubleSide,
      transparent: false,
      depthWrite: true,
    })
  )
  const athenaSprite = new Mesh(athenaSpriteGeo, athenaSpriteMat)
  athenaSprite.scale.set(ATHENA_HEIGHT, ATHENA_HEIGHT, 1)
  athenaSprite.userData.noShadow = true
  athenaSprite.userData.noAo = true
  athenaPivot.add(athenaSprite)

  // 頭頂漂浮深藍金邊「赫莉娜」Canvas 名牌
  const athenaPlateMat = trackMat(
    new MeshBasicMaterial({
      map: texAthenaPlate,
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    })
  )
  const athenaPlateBaseY = ATHENA_HEIGHT * 0.89 + 0.16
  const athenaPlate = new Mesh(trackGeo(new PlaneGeometry(0.62, 0.175)), athenaPlateMat)
  athenaPlate.position.set(0, athenaPlateBaseY, 0.015)
  athenaPlate.renderOrder = 3
  athenaPlate.userData.noShadow = true
  athenaPlate.userData.noAo = true
  athenaPivot.add(athenaPlate)

  // =========================================================================
  // 門開關狀態機與互動介面
  // =========================================================================
  let doorTarget = 0
  let doorOpen = 0
  let lastPaused = false
  let prevNearAutoDoor = false
  let interiorLightLevel = 0
  let athenaCurrentYaw = 0
  let animTime = 0

  const syncDoorRotations = (): void => {
    const ang = doorOpen * DOOR_OPEN_ANGLE
    leftDoorPivot.rotation.y = ang // 左扇向室內 -Z 推開
    rightDoorPivot.rotation.y = -ang // 右扇向室內 -Z 推開
  }
  syncDoorRotations()

  const isInside = (wx: number, wz: number): boolean => {
    const { lx, lz } = worldToLocalXZ(wx, wz)
    return Math.hypot(lx, lz) < INNER_R + 0.05
  }

  const isNearDoor = (wx: number, wz: number, maxDist = DOOR_AUTO_OPEN_DIST): boolean => {
    const { lx, lz } = worldToLocalXZ(wx, wz)
    return Math.hypot(lx, lz - OUTER_R) <= maxDist
  }

  const toggleDoor = (immediate = false): boolean => {
    const nextOpen = doorTarget < 0.5
    doorTarget = nextOpen ? 1 : 0
    if (immediate || lastPaused) {
      doorOpen = doorTarget
      syncDoorRotations()
    }
    return nextOpen
  }

  const getAthenaWorldPos = (): BowmanSchoolNpcAnchor => {
    const w = localToWorldXZ(ATHENA_LOCAL_X, ATHENA_LOCAL_Z)
    return {
      x: w.wx,
      y: groundY + FLOOR2_LOCAL_Y,
      z: w.wz,
    }
  }

  // 相機旋轉慣例：camera.rotation.y = -yaw，面朝方向向量 (dx, dz) 對應 yaw = Math.atan2(dx, -dz)
  // 局部 -Z 方向轉世界座標為 (-sinYaw, -cosYaw)
  const facingNorthYaw = Math.atan2(-sinYaw, cosYaw)

  const getFrontPose = (): { x: number; z: number; yaw: number; pitch: number } => {
    const w = localToWorldXZ(0, 6.4)
    const dx = BOWMAN_SCHOOL_SPEC.x - w.wx
    const dz = BOWMAN_SCHOOL_SPEC.z - w.wz
    return {
      x: w.wx,
      z: w.wz,
      yaw: Math.atan2(dx, -dz),
      pitch: -0.04,
    }
  }

  const getInteriorSpawnPose = (): { x: number; y: number; z: number; yaw: number; pitch: number } => {
    const w = localToWorldXZ(0, 2.3)
    return {
      x: w.wx,
      y: groundY + FLOOR1_LOCAL_Y,
      z: w.wz,
      yaw: facingNorthYaw,
      pitch: 0.04,
    }
  }

  // =========================================================================
  // 樓面高度查詢（石階、一樓大廳、左側 12 階橡木樓梯、二樓平台）
  // =========================================================================
  const getFloorHits = (wx: number, wz: number, _feetY?: number): BowmanSchoolFloorHit[] => {
    const hits: BowmanSchoolFloorHit[] = []
    const { lx, lz } = worldToLocalXZ(wx, wz)
    const r = Math.hypot(lx, lz)

    // 1. 門前石階區域（z ∈ [4.05, 5.75], |x| <= 1.25，內緣覆蓋完整門洞走廊防門檻斷層）
    if (lz >= 4.05 && lz <= 5.75 && Math.abs(lx) <= 1.25) {
      const t = clamp((STEP_Z_OUTER - lz) / (STEP_Z_OUTER - STEP_Z_INNER), 0, 1)
      hits.push({
        y: groundY + lerp(0, FLOOR1_LOCAL_Y, t),
        eyeOffset: FLOOR1_EYE_OFFSET,
        kind: 'henesys',
      })
    }

    // 2. 一樓室內（r <= INNER_R + 0.15）
    if (r <= INNER_R + 0.15) {
      hits.push({
        y: groundY + FLOOR1_LOCAL_Y,
        eyeOffset: FLOOR1_EYE_OFFSET,
        kind: 'villageRoom',
      })
    }

    // 3. 左側寬闊橡木樓梯區域（lx ∈ [-3.30, -2.00], lz ∈ [-0.60, 1.85]）
    if (lx >= -3.30 && lx <= -2.00 && lz >= -0.60 && lz <= 1.85) {
      const t = clamp((STAIR_Z_START - lz) / (STAIR_Z_START - STAIR_Z_END), 0, 1)
      hits.push({
        y: groundY + lerp(FLOOR1_LOCAL_Y, FLOOR2_LOCAL_Y, t),
        eyeOffset: FLOOR1_EYE_OFFSET,
        kind: 'stairs',
      })
    }

    // 4. 二樓觀禮台與赫莉娜講台區域（r <= INNER_R + 0.05 && lz <= -0.50）
    if (r <= INNER_R + 0.05 && lz <= -0.50) {
      hits.push({
        y: groundY + FLOOR2_LOCAL_Y,
        eyeOffset: FLOOR1_EYE_OFFSET,
        kind: 'villageRoom',
      })
    }

    return hits
  }

  // =========================================================================
  // 分層物理碰撞解析（外牆、門洞與門板、一樓家具與梯側、二樓欄杆與起跳翻越、室外旗桿）
  // =========================================================================
  const resolveCollision = (
    prevWx: number,
    prevWz: number,
    nextWx: number,
    nextWz: number,
    feetY: number,
    airborne: boolean,
    playerRadius = 0.28
  ): BowmanSchoolCollisionResult => {
    const pr = Math.max(0.12, playerRadius)
    const prev = worldToLocalXZ(prevWx, prevWz)
    const next = worldToLocalXZ(nextWx, nextWz)
    let lx = next.lx
    let lz = next.lz
    let hit = false

    const localFeetY = feetY - groundY
    const rPrev = Math.hypot(prev.lx, prev.lz)
    const rNextInit = Math.hypot(lx, lz)

    // 快速外包排除
    if (rPrev > 7.6 && rNextInit > 7.6) {
      if (prevNearAutoDoor) {
        prevNearAutoDoor = false
        if (doorTarget > 0) {
          doorTarget = 0
          if (lastPaused) {
            doorOpen = 0
            syncDoorRotations()
          }
        }
      }
      return { x: nextWx, z: nextWz, hit: false, inside: false }
    }

    // 1. 門前自動推開（< 2.8m 且一樓高度）與遠離自動關閉（> 4.35m）
    const doorDist = Math.hypot(lx, lz - OUTER_R)
    if (localFeetY < 2.15 && doorDist < DOOR_AUTO_OPEN_DIST) {
      if (!prevNearAutoDoor) {
        prevNearAutoDoor = true
        if (doorTarget < 1) {
          doorTarget = 1
          if (lastPaused) {
            doorOpen = 1
            syncDoorRotations()
          }
        }
      }
    } else if (doorDist > DOOR_AUTO_CLOSE_DIST || localFeetY >= 2.15) {
      if (prevNearAutoDoor) {
        prevNearAutoDoor = false
        if (doorTarget > 0) {
          doorTarget = 0
          if (lastPaused) {
            doorOpen = 0
            syncDoorRotations()
          }
        }
      }
    }

    // 2. 主圓牆與正門洞進出（正門位於局部 +Z，|lx| <= 0.85 - pr 且 doorOpen >= 0.45 才放行）
    const doorPassHalfW = Math.max(0.24, DOOR_HALF_W - pr)
    const doorCanPass = doorOpen >= DOOR_PASS_THRESHOLD && localFeetY < DOOR_TOP_Y - 0.35
    const rInnerLimit = INNER_R - pr
    const rOuterLimit = OUTER_R + pr

    const wasInside = rPrev < (INNER_R + OUTER_R) * 0.5
    const prevInDoorMouth =
      prev.lz > INNER_R - 0.65 &&
      prev.lz < OUTER_R + 0.85 &&
      Math.abs(prev.lx) <= doorPassHalfW + 0.16

    if (localFeetY >= -0.6 && localFeetY < WALL_H + 1.0) {
      const curR = Math.hypot(lx, lz)
      const inFrontDoorAngle = lz > 0 && Math.abs(lx) <= doorPassHalfW

      if (!doorCanPass) {
        if (wasInside) {
          if (curR > rInnerLimit) {
            const k = rInnerLimit / Math.max(1e-6, curR)
            lx *= k
            lz *= k
            hit = true
          }
        } else if (curR < rOuterLimit) {
          const k = rOuterLimit / Math.max(1e-6, curR)
          lx *= k
          lz *= k
          hit = true
        }
      } else {
        const inDoorCorridor =
          lz >= INNER_R - 0.48 &&
          lz <= OUTER_R + 0.48 &&
          Math.abs(lx) <= doorPassHalfW
        if (inDoorCorridor) {
          // 門洞走廊順暢進出
        } else if (
          prevInDoorMouth &&
          lz >= INNER_R - 0.48 &&
          lz <= OUTER_R + 0.48 &&
          Math.abs(lx) < DOOR_HALF_W + 0.48
        ) {
          lx = clamp(lx, -doorPassHalfW, doorPassHalfW)
          hit = true
        } else if (wasInside) {
          if (curR > rInnerLimit && !inFrontDoorAngle) {
            const k = rInnerLimit / Math.max(1e-6, curR)
            lx *= k
            lz *= k
            hit = true
          }
        } else if (curR < rOuterLimit && !inFrontDoorAngle) {
          const k = rOuterLimit / Math.max(1e-6, curR)
          lx *= k
          lz *= k
          hit = true
        }
      }
    }

    // 3. 開啟中的雙扇門板實體線段（膠囊）碰撞（防穿過打開的門板）
    if (doorOpen > 0.02 && localFeetY >= -0.5 && localFeetY < DOOR_TOP_Y) {
      const ang = doorOpen * DOOR_OPEN_ANGLE
      const cosA = Math.cos(ang)
      const sinA = Math.sin(ang)
      const leafHalfT = DOOR_LEAF_THICKNESS * 0.5
      // 左扇樞軸 (-DOOR_HALF_W, DOOR_PLANE_Z)，開門往 -Z 展開
      const leftRes = pushOutOfSegment(
        lx,
        lz,
        prev.lx,
        prev.lz,
        -DOOR_HALF_W,
        DOOR_PLANE_Z,
        -DOOR_HALF_W + DOOR_LEAF_LEN * cosA,
        DOOR_PLANE_Z - DOOR_LEAF_LEN * sinA,
        leafHalfT,
        pr
      )
      if (leftRes.hit) {
        lx = leftRes.x
        lz = leftRes.z
        hit = true
      }
      // 右扇樞軸 (+DOOR_HALF_W, DOOR_PLANE_Z)，開門往 -Z 展開
      const rightRes = pushOutOfSegment(
        lx,
        lz,
        prev.lx,
        prev.lz,
        DOOR_HALF_W,
        DOOR_PLANE_Z,
        DOOR_HALF_W - DOOR_LEAF_LEN * cosA,
        DOOR_PLANE_Z - DOOR_LEAF_LEN * sinA,
        leafHalfT,
        pr
      )
      if (rightRes.hit) {
        lx = rightRes.x
        lz = rightRes.z
        hit = true
      }
    }

    // 4. 左側橡木樓梯：一樓防從側面穿進梯下；爬梯中由兩側扶手護欄保護不滑落
    const prevInStairSlot =
      prev.lx >= STAIR_X_MIN - 0.12 &&
      prev.lx <= STAIR_X_MAX + 0.12 &&
      prev.lz >= STAIR_Z_END - 0.15 &&
      prev.lz <= STAIR_Z_START + 0.15
    const onFloor2Height = localFeetY >= FLOOR2_LOCAL_Y - 0.55

    if (wasInside && !onFloor2Height && !prevInStairSlot && localFeetY < FLOOR1_LOCAL_Y + 0.55) {
      // 一樓地面靠近樓梯側面：梯下實體阻擋（保留正面入口 lz > 1.12 順暢上樓）
      const stairBlock = pushOutOfRotatedBox(
        lx,
        lz,
        stairCenterX,
        (STAIR_Z_END + 1.12) * 0.5,
        stairW * 0.5,
        (1.12 - STAIR_Z_END) * 0.5,
        0,
        pr
      )
      if (stairBlock.hit) {
        lx = stairBlock.x
        lz = stairBlock.z
        hit = true
      }
    } else if (
      wasInside &&
      prevInStairSlot &&
      !airborne &&
      localFeetY >= FLOOR1_LOCAL_Y + 0.25 &&
      lz > FLOOR2_Z_FRONT + 0.08 &&
      lz < STAIR_Z_START - 0.15
    ) {
      // 正在樓梯上爬行（含登頂前兩階）：左右橡木扶手全程保護不向側面跌出
      const minStairX = STAIR_X_MIN + 0.04 + pr
      const maxStairX = STAIR_X_MAX - 0.04 - pr
      if (lx < minStairX) {
        lx = minStairX
        hit = true
      } else if (lx > maxStairX) {
        lx = maxStairX
        hit = true
      }
    }

    // 5. 二樓前緣木欄杆碰撞（保留樓梯口 [-3.28, -2.02] 通行；airborne === true 時放行起跳翻越落回一樓！）
    if (onFloor2Height && !airborne) {
      // 左短段欄杆
      const leftRailRes = pushOutOfSegment(
        lx,
        lz,
        prev.lx,
        prev.lz,
        -INNER_R,
        FLOOR2_Z_FRONT,
        FLOOR2_GAP_X_MIN,
        FLOOR2_Z_FRONT,
        FLOOR2_RAIL_HALF_T,
        pr
      )
      if (leftRailRes.hit) {
        lx = leftRailRes.x
        lz = leftRailRes.z
        hit = true
      }
      // 右主段欄杆
      const rightRailRes = pushOutOfSegment(
        lx,
        lz,
        prev.lx,
        prev.lz,
        FLOOR2_GAP_X_MAX,
        FLOOR2_Z_FRONT,
        INNER_R,
        FLOOR2_Z_FRONT,
        FLOOR2_RAIL_HALF_T,
        pr
      )
      if (rightRailRes.hit) {
        lx = rightRailRes.x
        lz = rightRailRes.z
        hit = true
      }
    }

    // 6. 室內家具（一樓箭靶、陶壺、弓矛架、支撐柱；二樓講台桌、高背講壇）與室外旗桿／路標防穿模
    for (let iter = 0; iter < 2; iter++) {
      let iterHit = false
      for (const ob of boxObstacles) {
        if (localFeetY < ob.minY || localFeetY > ob.maxY) continue
        const res = pushOutOfRotatedBox(lx, lz, ob.x, ob.z, ob.halfW, ob.halfD, ob.rotY, pr)
        if (res.hit) {
          lx = res.x
          lz = res.z
          hit = true
          iterHit = true
        }
      }
      for (const cy of cylinderObstacles) {
        if (localFeetY < cy.minY || localFeetY >= cy.maxY - 0.15) continue
        const res = pushOutOfCircle(lx, lz, cy.x, cy.z, cy.radius, pr)
        if (res.hit) {
          lx = res.x
          lz = res.z
          hit = true
          iterHit = true
        }
      }
      if (!iterHit) break
    }

    // 7. 圓牆兜底確保家具互擠絕不穿出外牆
    if (wasInside && localFeetY >= -0.6 && localFeetY < WALL_H + 1.0) {
      const rFinal = Math.hypot(lx, lz)
      const allowFrontExit = doorCanPass && lz > 0 && Math.abs(lx) <= doorPassHalfW
      if (rFinal > rInnerLimit && !allowFrontExit) {
        const k = rInnerLimit / Math.max(1e-6, rFinal)
        lx *= k
        lz *= k
        hit = true
      }
    }

    const outW = localToWorldXZ(lx, lz)
    const insideNow = Math.hypot(lx, lz) < INNER_R + 0.05
    return { x: outW.wx, z: outW.wz, hit, inside: insideNow }
  }

  // =========================================================================
  // 每幀動畫更新、LOD 與單暖燈自動開關
  // =========================================================================
  const daySpriteCol = new Color(0xfdfbf7)
  const nightSpriteCol = new Color(0xfaeed8)
  const dayPlateCol = new Color(0xffffff)
  const nightPlateCol = new Color(0xf7ecd4)

  const update = (
    t: number,
    dt: number,
    paused: boolean,
    night: boolean,
    dusk: number,
    cameraPos?: { x: number; y: number; z: number }
  ): void => {
    if (disposed) return
    lastPaused = paused
    const safeDt = clamp(Number.isFinite(dt) && dt > 0 ? dt : 1 / 60, 0.001, 0.1)

    const camDist = cameraPos
      ? Math.hypot(
          cameraPos.x - BOWMAN_SCHOOL_SPEC.x,
          cameraPos.y - (groundY + 2.5),
          cameraPos.z - BOWMAN_SCHOOL_SPEC.z
        )
      : 0
    const showDetails = !cameraPos || camDist <= INTERIOR_DETAIL_HIDE_DIST
    interiorDetailGroup.visible = showDetails

    // 1. 門前自動感應（於非碰撞純相機檢視時亦能平滑響應）＋雙開門平滑動畫
    if (cameraPos) {
      const camLocal = worldToLocalXZ(cameraPos.x, cameraPos.z)
      const camLocalY = cameraPos.y - groundY - FLOOR1_EYE_OFFSET
      const dDoor = Math.hypot(camLocal.lx, camLocal.lz - OUTER_R)
      if (camLocalY < 2.15 && dDoor < DOOR_AUTO_OPEN_DIST) {
        if (!prevNearAutoDoor) {
          prevNearAutoDoor = true
          if (doorTarget < 1) doorTarget = 1
        }
      } else if (dDoor > DOOR_AUTO_CLOSE_DIST || camLocalY >= 2.15) {
        if (prevNearAutoDoor) {
          prevNearAutoDoor = false
          if (doorTarget > 0) doorTarget = 0
        }
      }
    }

    if (paused) {
      if (doorOpen !== doorTarget) {
        doorOpen = doorTarget
        syncDoorRotations()
      }
    } else if (doorOpen !== doorTarget) {
      const rate = doorTarget > doorOpen ? 5.2 : 3.8
      doorOpen += (doorTarget - doorOpen) * (1 - Math.exp(-rate * safeDt))
      if (Math.abs(doorTarget - doorOpen) < 0.001) doorOpen = doorTarget
      syncDoorRotations()
    }

    // 2. 室內單暖燈（遠距自動關閉省效能）
    const lightOn = !cameraPos ? false : camDist <= INTERIOR_LIGHT_MAX_DIST
    const targetLight = lightOn ? (night ? 3.2 : 2.1) : 0.0
    if (paused) {
      interiorLightLevel = targetLight
    } else {
      interiorLightLevel += (targetLight - interiorLightLevel) * (1 - Math.exp(-6.0 * safeDt))
    }
    interiorLight.intensity = interiorLightLevel
    interiorLight.visible = interiorLightLevel > 0.04

    // 3. 日夜／黃昏窗光與招牌光調變
    const nightWeight = night ? 1.0 : smoothstep(0.15, 0.85, clamp(dusk, 0, 1))
    const pulse = 0.94 + 0.06 * Math.sin(t * 2.0)
    matWindowGlow.emissiveIntensity = lerp(0.45, 1.12, nightWeight) * pulse
    matNorthWindowGlow.emissiveIntensity = lerp(0.58, 1.05, nightWeight) * pulse
    matSignArch.emissiveIntensity = lerp(0.16, 0.56, nightWeight)
    matCandleFlame.emissiveIntensity = lerp(1.15, 1.85, nightWeight) * (0.90 + 0.10 * Math.sin(t * 6.8))

    // 赫莉娜日夜色彩補償
    athenaShadowMat.opacity = night ? 0.62 : 0.76
    athenaSpriteMat.color.copy(night ? nightSpriteCol : daySpriteCol)
    athenaPlateMat.color.copy(night ? nightPlateCol : dayPlateCol)

    if (paused) return
    animTime += safeDt

    // 4. 門前兩面紅底金弓長掛旗微風柔擺
    for (let i = 0; i < outdoorBanners.length; i++) {
      outdoorBanners[i].rotation.x = 0.04 + 0.035 * Math.sin(animTime * 1.9 + i * 1.4)
    }

    if (!showDetails) return

    // 5. 室內兩盞鍛鐵吊燈極微搖曳
    for (let i = 0; i < chandeliers.length; i++) {
      chandeliers[i].rotation.z = 0.012 * Math.sin(animTime * 1.15 + i * 1.8)
      chandeliers[i].rotation.x = 0.008 * Math.cos(animTime * 0.95 + i * 1.2)
    }

    // 6. 赫莉娜輕柔呼吸浮動＋±0.55 rad 迎客面朝相機
    const wave = Math.sin(animTime * 2.15)
    athenaSprite.scale.set(
      ATHENA_HEIGHT * (1 - 0.003 * wave),
      ATHENA_HEIGHT * (1 + 0.012 * wave),
      1
    )
    athenaPlate.position.y = athenaPlateBaseY + 0.009 * Math.sin(animTime * 2.15 - 0.4)

    let targetAthenaYaw = 0 // 預設面向局部 +Z（迎向二樓來賓與樓梯口）
    if (cameraPos) {
      const camLocal = worldToLocalXZ(cameraPos.x, cameraPos.z)
      const dx = camLocal.lx - ATHENA_LOCAL_X
      const dz = camLocal.lz - ATHENA_LOCAL_Z
      const planarDist = Math.hypot(dx, dz)
      if (planarDist > 0.25 && planarDist < 9.0) {
        targetAthenaYaw = clamp(wrapAngleDelta(Math.atan2(dx, dz)), -0.55, 0.55)
      }
    }
    const turnAlpha = 1 - Math.exp(-6.5 * safeDt)
    const yawDiff = wrapAngleDelta(targetAthenaYaw - athenaCurrentYaw)
    athenaCurrentYaw = Math.abs(yawDiff) < 1e-4 ? targetAthenaYaw : athenaCurrentYaw + yawDiff * turnAlpha
    athenaPivot.rotation.y = athenaCurrentYaw
  }

  // =========================================================================
  // 100% 冪等資源釋放（絕不重複釋放，不觸碰外部 pbr 共享材質）
  // =========================================================================
  const dispose = (): void => {
    if (disposed) return
    disposed = true

    interiorLight.visible = false
    interiorLight.intensity = 0
    if (typeof interiorLight.dispose === 'function') {
      interiorLight.dispose()
    }

    root.removeFromParent()

    for (const inst of instancedMeshes) inst.dispose()
    instancedMeshes.clear()

    for (const g of ownedGeometries) g.dispose()
    ownedGeometries.clear()

    for (const m of ownedMaterials) m.dispose()
    ownedMaterials.clear()

    for (const tex of ownedTextures) tex.dispose()
    ownedTextures.clear()
  }

  return {
    group: root,
    getFloorHits,
    resolveCollision,
    isInside,
    isNearDoor,
    toggleDoor,
    getAthenaWorldPos,
    getFrontPose,
    getInteriorSpawnPose,
    update,
    dispose,
  }
}
