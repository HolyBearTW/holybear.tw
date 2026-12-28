import librarySignUrl from '../assets/library-sign.webp?url'
import libraryBookshelfUrl from '../assets/library-bookshelf.webp?url'
import libraryMagicCircleUrl from '../assets/library-magic-circle.webp?url'
import libraryDomeSkyUrl from '../assets/library-dome-sky.webp?url'
import libraryStainedGlassUrl from '../assets/library-stained-glass.webp?url'
import libraryGrimoireCoverUrl from '../assets/library-grimoire-cover.webp?url'
import libraryGrimoirePagesUrl from '../assets/library-grimoire-pages.webp?url'
import barkGreenUrl from '../assets/trees-bark-green.webp?url'
import lanternWarmGlassUrl from '../assets/lantern-warm-glass.webp?url'
import cabinPotionGlowUrl from '../assets/cabin-potion-glow.webp?url'
import woodPlankUrl from '../assets/pbr/wood-plank.webp?url'
import agedBrassUrl from '../assets/pbr/aged-brass.webp?url'

import {
  AdditiveBlending,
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
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  RGBAFormat,
  RingGeometry,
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
import { createNpc3DModel } from './forestNpcModels'
import type { InteriorLight } from './forestScene'

const PI = Math.PI
const TAU = PI * 2
const DEG = PI / 180

/** 魔法森林圖書館（巨樹神殿大廳）世界中心座標（主棧道東側巨樹聖域）。 */
export const MAGIC_LIBRARY_CENTER = { x: 13.0, y: 0.30, z: -20.2 } as const

/** 星輝魔導木橋幾何接點：由魔法森林主棧道東緣直通圖書館西向圓拱大門。 */
export const MAGIC_LIBRARY_BRIDGE = {
  startX: 1.66,
  endX: 7.15,
  z: -20.2,
  y: 0.30,
  width: 2.40,
  halfWidth: 1.20,
} as const

/** 底部 `[魔法圖書館]` 快速傳送站立點（直達一樓室內迎賓星象大廳西側，面對大魔法師漢斯與雙層挑高穹頂）。 */
export const MAGIC_LIBRARY_STAND_POSE = {
  x: 9.55,
  y: 0.30,
  floorY: 0.30,
  z: -20.2,
  yaw: PI / 2,
  pitch: -0.30,
  eyeOffset: 1.40,
} as const

/** 二樓望遠鏡連接樹冠上方的魔法星象視點，實體鏡筒與互動位置仍在二樓。 */
export const MAGIC_LIBRARY_TELESCOPE_VIEW = {
  x: 13,
  y: 72,
  z: -20.2,
} as const

// 核心建築尺度（均為相對 MAGIC_LIBRARY_CENTER 之局部座標，單位 m）
const INNER_R = 5.45
const OUTER_R = 5.85
const DECK_R = 6.90
const FLOOR1_LOCAL_Y = 0.0
const FLOOR2_LOCAL_Y = 3.95 // 世界 y = 4.25
const DOME_TOP_LOCAL_Y = 9.00 // 世界 y = 9.30
const WALL_H = 7.45

// 西向正門規格（局部 -X 方向，世界 x = 7.15, z = -20.2）
const DOOR_WIDTH = 1.80
const DOOR_HALF_W = DOOR_WIDTH / 2 // 0.90 m
const DOOR_HEIGHT = 2.65
const DOOR_SPRING_Y = DOOR_HEIGHT - DOOR_HALF_W // 1.75 m，上方接半徑 0.90 m 圓拱至 2.65 m
const DOOR_OPEN_ANGLE = PI / 2
const DOOR_PASS_THRESHOLD = 0.61 // 此時門扇碰撞膠囊間的淨寬為 0.563 m，可容納直徑 0.56 m 的玩家
const DOOR_LOCAL_X = -OUTER_R // -5.85 m
const DOOR_HINGE_X = -5.31 // 樞軸設在門板室內面，較黃銅框末端 (-5.32) 凸出 1 cm
const DOOR_LEAF_THICKNESS = 0.08
const DOOR_BEVEL = 0.012
const DOOR_LEAF_HALF_T = DOOR_LEAF_THICKNESS * 0.5 + DOOR_BEVEL
const DOOR_LEAF_HINGE_HALF_W = DOOR_HALF_W - 0.04 // 0.86 m，略內縮於黃銅門套內壁（0.876 m）
const DOOR_LEAF_LEN = DOOR_LEAF_HINGE_HALF_W - DOOR_BEVEL - 0.006 // 倒角後中縫 12 mm，容納開門初段的掃掠

// 星輝魔導木橋局部 X 範圍（世界 1.66..7.15 → 局部 -11.34..-5.85）
const BRIDGE_LOCAL_START_X = MAGIC_LIBRARY_BRIDGE.startX - MAGIC_LIBRARY_CENTER.x // -11.34
const BRIDGE_LOCAL_END_X = MAGIC_LIBRARY_BRIDGE.endX - MAGIC_LIBRARY_CENTER.x // -5.85
const BRIDGE_DECK_JOIN_X = -6.74 // 視覺橋板止於圓弧露台外緣（z=±1.20 處弧緣 x=-6.795），杜絕與露台共面閃爍
const BRIDGE_HALF_W = MAGIC_LIBRARY_BRIDGE.halfWidth // 1.20

// 旋轉橡木樓梯（沿南側弧牆內側：極角 theta = atan2(lz, lx)，從 128° 順時針爬升至 13°，跨度 115°）
const STAIR_R_IN = 4.00
const STAIR_R_OUT = 5.38
const STAIR_THETA_START = 128 * DEG // 西南起點（進門右轉即見）
const STAIR_THETA_END = 13 * DEG // 東南頂端（無縫銜接二樓主迴廊）
const STAIR_SPAN = STAIR_THETA_START - STAIR_THETA_END // 115°
const STAIR_STEPS = 26

// 二樓環形藏書迴廊（主段 r ∈ [3.65, 5.40] 寬 1.75m；南側懸挑觀景棧橋 r ∈ [2.65, 3.92] 寬 1.27m，實現完整 360° 繞行！）
const FLOOR2_MAIN_R_IN = 3.65
const FLOOR2_MAIN_R_OUT = 5.40
const FLOOR2_BRIDGE_R_IN = 2.65
const FLOOR2_BRIDGE_R_OUT = 3.92

// 二樓欄杆實體與碰撞共用常數（確保 3D 幾何與 resolveCollision 100% 一致，零穿欄縫隙且保留 13°／128° 寬敞轉角口）
const FLOOR2_MAIN_RAIL_R = FLOOR2_MAIN_R_IN + 0.06 // 3.71 m
const FLOOR2_BRIDGE_RAIL_R = FLOOR2_BRIDGE_R_IN + 0.06 // 2.71 m
const FLOOR2_EAST_TRANS_START = STAIR_THETA_END - 10 * DEG // 3°
const FLOOR2_EAST_TRANS_END = STAIR_THETA_END // 13°
const FLOOR2_WEST_TRANS_START = STAIR_THETA_START // 128°
const FLOOR2_WEST_TRANS_END = STAIR_THETA_START + 14 * DEG // 142°
const BRIDGE_WELL_RAIL_R = FLOOR2_BRIDGE_R_OUT - 0.03 // 3.89 m
const BRIDGE_WELL_RAIL_START = STAIR_THETA_END + 6 * DEG // 19°（避開 13° 樓梯頂端轉角口）
const BRIDGE_WELL_RAIL_END = STAIR_THETA_START // 128°
const STAIR_WELL_SEAL_THETA = STAIR_THETA_START // 128°（樓梯井北端徑向封口護欄）
const FLOOR2_RAIL_HALF_THICK = 0.045

// 一樓 6 根支撐柱共用幾何與圓柱碰撞常數
const SUPPORT_COL_ANGLES: readonly number[] = [
  -146 * DEG,
  -108 * DEG,
  -70 * DEG,
  -30 * DEG,
  10 * DEG,
  134 * DEG,
]
const SUPPORT_COL_R_POS = FLOOR2_MAIN_R_IN + 0.14 // 3.79 m
const SUPPORT_COL_COLLISION_R = 0.18

// 漢斯法師講台（大廳正東側，正對進門入口視線焦點）
const DAIS_X = 3.35
const DAIS_Z = 0.0
const DAIS_R = 1.62
const DAIS_H = 0.28

// 效能 LOD 隱藏門檻（距建築中心 > 24m 自動隱藏細節室內陳設與關閉室內點光源）
const INTERIOR_DETAIL_HIDE_DIST = 24.0

// 6 扇精靈尖拱彩繪魔導玻璃窗方位角（避開西門 180° 與 8 根扶壁柱）
const WINDOW_ANGLES: readonly number[] = [
  -142 * DEG,
  -90 * DEG,
  -38 * DEG,
  38 * DEG,
  90 * DEG,
  142 * DEG,
]

// 8 根苔綠古樹皮巨柱扶壁方位角（對稱避開西門 180° 兩側及 6 扇花窗）
const BUTTRESS_ANGLES: readonly number[] = [
  -164 * DEG,
  -116 * DEG,
  -64 * DEG,
  -18 * DEG,
  18 * DEG,
  64 * DEG,
  116 * DEG,
  164 * DEG,
]

export interface MagicLibraryFloorHit {
  y: number
  eyeOffset: number
  kind: 'bridge' | 'villageRoom'
}

export interface MagicLibraryCollisionResult {
  x: number
  z: number
  hit: boolean
  inside: boolean
}

export interface MagicLibraryCameraPos {
  x: number
  y: number
  z: number
}

export type MagicLibraryPbrKind =
  | 'ancient-bark'
  | 'wood-bark'
  | 'ancient-moss'
  | 'wood-plank'
  | 'timber-carved'
  | 'plaster-cream'
  | 'stone-carved'
  | 'stone-flagstone'
  | 'roof-shingle'
  | 'aged-brass'
  | 'forged-iron'
  | 'fabric-woven'
  | 'forest-canopy'
  | null

export interface MagicLibraryPbrOpts {
  kind?: MagicLibraryPbrKind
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
  base?: MeshStandardMaterialParameters
}

export interface MagicLibraryPbrLike {
  create(opts: MagicLibraryPbrOpts): MeshStandardMaterial
}

export interface MagicLibraryOpts {
  pbr?: MagicLibraryPbrLike | null
  onTextureLoad?: () => void
  onTextureReady?: (texture: Texture) => void
}

export interface MagicLibraryHandle {
  group: Group
  interiorLight: InteriorLight
  getFloorHits(wx: number, wz: number, feetY?: number): MagicLibraryFloorHit[]
  resolveCollision(
    prevWx: number,
    prevWz: number,
    nextWx: number,
    nextWz: number,
    feetY: number,
    airborne: boolean,
    playerRadius?: number
  ): MagicLibraryCollisionResult
  isNearDoor(wx: number, wz: number, maxDist?: number): boolean
  isNearTelescope(wx: number, feetY: number, wz: number, maxDist?: number): boolean
  isInside(wx: number, wz: number): boolean
  toggleDoor(immediate?: boolean): boolean
  update(
    t: number,
    dt: number,
    paused: boolean,
    night: boolean,
    dusk: number,
    cameraPos?: MagicLibraryCameraPos
  ): void
  dispose(): void
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

function makeSolidTexture(r: number, g: number, b: number, a = 255, srgb = true): DataTexture {
  const tex = new DataTexture(new Uint8Array([r, g, b, a]), 1, 1, RGBAFormat, UnsignedByteType)
  tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

function createFallbackStandardMaterial(opts: MagicLibraryPbrOpts): MeshStandardMaterial {
  const params: MeshStandardMaterialParameters = { ...(opts.base ?? {}) }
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

/**
 * 建構挖開精準圓拱真門洞之旋轉曲面牆（門洞朝向局部 -X 軸，外牆 FrontSide 朝外、內牆 FrontSide 朝內）。
 * 嚴格鎖定門洞左右邊 z = ±doorHalfW 及圓拱曲線 y = doorSpringY + sqrt(R² - z²)，零鋸齒、零 T-junction、零侵入。
 */
function createWestArchedCylinderWallGeometry(
  profile: readonly (readonly [r: number, y: number, colorHex: number, ao: number])[],
  doorHalfW: number,
  doorSpringY: number,
  inward: boolean,
  sideSegments = 56,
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
    const lo = hi - 1
    const p0 = profile[lo]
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
    const r1 = colTmp.r * p1[3]
    const g1 = colTmp.g * p1[3]
    const b1 = colTmp.b * p1[3]
    return { r, drdy, cr: lerp(r0, r1, t), cg: lerp(g0, g1, t), cb: lerp(b0, b1, t) }
  }

  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const sign = inward ? -1 : 1

  // 原先以門洞在 +Z 建構，這裡直接映射 (x_orig, y, z_orig) -> (-z_orig, y, x_orig) 令門洞嚴格朝向 -X（正旋轉 +90° 繞 Y）
  const pushVertex = (
    xOrig: number,
    y: number,
    zOrig: number,
    r: number,
    drdy: number,
    cr: number,
    cg: number,
    cb: number,
    u: number,
    v: number
  ): void => {
    const x = -zOrig
    const z = xOrig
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

  // 1) 主環壁段：於整個 y ∈ [yMin, yMax] 鎖定門洞兩側垂直邊，繞行整個圓殿
  const sideCols = sideSegments + 1
  for (let row = 0; row < nRows; row++) {
    const y = profile[row][1]
    const s = sampleProfile(y)
    const phiCut = Math.asin(clamp(doorHalfW / Math.max(1e-6, s.r), 0, 0.999))
    const vCoord = (y - yMin) / Math.max(1e-6, yMax - yMin)
    for (let col = 0; col <= sideSegments; col++) {
      const u = col / sideSegments
      const phi = lerp(phiCut, TAU - phiCut, u)
      const xo = col === 0 ? doorHalfW : col === sideSegments ? -doorHalfW : s.r * Math.sin(phi)
      const zo = col === 0 || col === sideSegments
        ? Math.sqrt(Math.max(0, s.r * s.r - doorHalfW * doorHalfW))
        : s.r * Math.cos(phi)
      pushVertex(xo, y, zo, s.r, s.drdy, s.cr, s.cg, s.cb, u, vCoord)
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

  // 2) 門拱上方弧牆段（Spandrel）：下緣嚴格貼合門拱半圓，防 Float32 向下捨入侵入門洞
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
      const xo = cIdx === 0 ? doorHalfW : cIdx === spandrelSegments ? -doorHalfW : doorHalfW * Math.cos(alpha)
      const x32 = Math.fround(xo)
      const yArch = doorSpringY + Math.sqrt(Math.max(0, doorHalfW * doorHalfW - x32 * x32))
      const yLow = cIdx === 0 || cIdx === spandrelSegments
        ? doorSpringY
        : (Math.fround(yArch) < yArch ? Math.fround(yArch + 1e-6) : yArch)
      const y = lerp(yLow, yMax, tv)
      const s = sampleProfile(y)
      const zo = Math.sqrt(Math.max(0, s.r * s.r - xo * xo))
      const vCoord = (y - yMin) / Math.max(1e-6, yMax - yMin)
      pushVertex(xo, y, zo, s.r, s.drdy, s.cr, s.cg, s.cb, cIdx / spandrelSegments, vCoord)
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

/** 圓拱門框幾何（在 XY 平面建立、沿 Z 擠出，呼叫方再旋轉朝向 -X）。 */
function createArchFrameGeometry(
  outerHalfW: number,
  outerSpringY: number,
  innerHalfW: number,
  innerSpringY: number,
  depth: number,
  curveSegments = 24,
  bevelThickness = 0.025,
  bevelSize = 0.022
): ExtrudeGeometry {
  const outer = new Shape()
  outer.moveTo(-outerHalfW, 0)
  outer.lineTo(-outerHalfW, outerSpringY)
  outer.absarc(0, outerSpringY, outerHalfW, PI, 0, true)
  outer.lineTo(outerHalfW, 0)
  outer.lineTo(innerHalfW, 0)
  outer.lineTo(innerHalfW, innerSpringY)
  outer.absarc(0, innerSpringY, innerHalfW, 0, PI, false)
  outer.lineTo(-innerHalfW, 0)
  outer.closePath()
  const geo = new ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments,
  })
  geo.translate(0, 0, -depth * 0.5)
  return geo
}

/**
 * 左右門扇共用同一條圓拱，從樞軸直邊起拱，於中縫截斷。
 * 左扇（side = -1）往 +x 伸展，右扇（side = 1）往 -x 伸展。
 */
function createHalfArchDoorLeafGeometry(side: -1 | 1): ExtrudeGeometry {
  const halfW = DOOR_LEAF_HINGE_HALF_W
  const bottom = 0.042 // 倒角後底面 0.030，淨高於門檻 6 mm
  const curveSegments = 18
  const s = new Shape()
  s.moveTo(0, bottom)
  s.lineTo(0, DOOR_SPRING_Y)
  const endAngle = Math.acos(1 - DOOR_LEAF_LEN / halfW)
  for (let i = 1; i <= curveSegments; i++) {
    const a = endAngle * i / curveSegments
    s.lineTo(-side * halfW * (1 - Math.cos(a)), DOOR_SPRING_Y + halfW * Math.sin(a))
  }
  s.lineTo(-side * DOOR_LEAF_LEN, bottom)
  s.closePath()
  const geo = new ExtrudeGeometry(s, {
    depth: DOOR_LEAF_THICKNESS,
    bevelEnabled: true,
    bevelThickness: DOOR_BEVEL,
    bevelSize: DOOR_BEVEL,
    bevelSegments: 2,
    curveSegments,
  })
  geo.translate(0, 0, -DOOR_LEAF_THICKNESS * 0.5)
  return geo
}

/** 精靈尖拱花窗玻璃面板（Gothic pointed arch，在 XY 平面，底 y = 0）。 */
function createPointedArchGeometry(halfW: number, straightH: number, archH: number, depth: number): ExtrudeGeometry {
  const s = new Shape()
  s.moveTo(-halfW, 0)
  s.lineTo(-halfW, straightH)
  s.quadraticCurveTo(-halfW * 0.85, straightH + archH * 0.72, 0, straightH + archH)
  s.quadraticCurveTo(halfW * 0.85, straightH + archH * 0.72, halfW, straightH)
  s.lineTo(halfW, 0)
  s.closePath()
  const geo = new ExtrudeGeometry(s, {
    depth,
    bevelEnabled: false,
    curveSegments: 16,
  })
  geo.translate(0, 0, -depth * 0.5)
  // 將 ExtrudeGeometry 預設公尺制 UV 正規化至 [0, 1]，讓彩繪玻璃貼圖完美置中零拉伸
  const posAttr = geo.getAttribute('position')
  const uvAttr = geo.getAttribute('uv')
  const totalH = Math.max(0.001, straightH + archH)
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i)
    const py = posAttr.getY(i)
    uvAttr.setXY(i, clamp((px + halfW) / (2 * halfW), 0, 1), clamp(py / totalH, 0, 1))
  }
  uvAttr.needsUpdate = true
  return geo
}

/** 二樓內圈欄杆半徑共用曲線（3D 樓板內緣、3D 內圈欄杆與 resolveCollision 100% 同源，消除 130° 等轉角縫隙）。 */
function floor2InnerRailRadiusAt(ang: number): number {
  let a = ang % TAU
  if (a < 0) a += TAU
  const tLow = smoothstep(FLOOR2_EAST_TRANS_START, FLOOR2_EAST_TRANS_END, a)
  const tHigh = 1 - smoothstep(FLOOR2_WEST_TRANS_START, FLOOR2_WEST_TRANS_END, a)
  return lerp(FLOOR2_MAIN_RAIL_R, FLOOR2_BRIDGE_RAIL_R, tLow * tHigh)
}

/** 扇形環狀厚樓板幾何（用於二樓主藏書迴廊與南側懸挑觀景棧橋，水平展開於 XZ 平面，頂面在 y = 0）。 */
function createAnnularSlabGeometry(
  rIn: number | ((a: number) => number),
  rOut: number,
  thetaStart: number,
  thetaEnd: number,
  thickness: number,
  segments: number
): ExtrudeGeometry {
  const shape = new Shape()
  const span = thetaEnd - thetaStart
  for (let i = 0; i <= segments; i++) {
    const a = thetaStart + (span * i) / segments
    const x = Math.cos(a) * rOut
    const y = -Math.sin(a) * rOut // 旋轉 -PI/2 繞 X 後，Shape 的 +Y 會對映到世界 -Z，因此取 -sin 使最終世界座標為 (cos a, sin a)
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  for (let i = segments; i >= 0; i--) {
    const a = thetaStart + (span * i) / segments
    const r = typeof rIn === 'function' ? rIn(a) : rIn
    shape.lineTo(Math.cos(a) * r, -Math.sin(a) * r)
  }
  shape.closePath()
  const geo = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
    curveSegments: 4,
  })
  geo.rotateX(-PI / 2)
  geo.translate(0, -thickness, 0)
  return geo
}

/** 經典楓之谷風格 Canvas 透明名牌（「大魔法師 漢斯」），SSR 無 DOM 安全。 */
function createMapleNameplateTexture(title: string): Texture {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return makeSolidTexture(24, 38, 72, 220, true)
  }
  const w = 512
  const h = 112
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return makeSolidTexture(24, 38, 72, 220, true)

  ctx.clearRect(0, 0, w, h)

  // 圓角深藍半透明底板
  const padX = 24
  const padY = 16
  const rw = w - padX * 2
  const rh = h - padY * 2
  const rad = 18

  const drawRoundRect = (x: number, y: number, width: number, height: number, r: number) => {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + width - r, y)
    ctx.quadraticCurveTo(x + width, y, x + width, y + r)
    ctx.lineTo(x + width, y + height - r)
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
    ctx.lineTo(x + r, y + height)
    ctx.quadraticCurveTo(x, y + height, x, y + height - r)
    ctx.lineTo(x, y + r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.closePath()
  }

  const grad = ctx.createLinearGradient(0, padY, 0, padY + rh)
  grad.addColorStop(0, 'rgba(18, 30, 68, 0.88)')
  grad.addColorStop(1, 'rgba(9, 16, 40, 0.92)')
  drawRoundRect(padX, padY, rw, rh, rad)
  ctx.fillStyle = grad
  ctx.fill()

  // 雙層金邊線框
  ctx.lineWidth = 4
  ctx.strokeStyle = 'rgba(244, 206, 108, 0.95)'
  ctx.stroke()
  drawRoundRect(padX + 6, padY + 6, rw - 12, rh - 12, rad - 4)
  ctx.lineWidth = 1.5
  ctx.strokeStyle = 'rgba(130, 210, 255, 0.55)'
  ctx.stroke()

  // 左右魔導小星飾
  ctx.fillStyle = '#ffe596'
  ctx.font = 'bold 26px serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('✦', padX + 34, h / 2 + 1)
  ctx.fillText('✦', w - padX - 34, h / 2 + 1)

  // 名稱文字（暖金描邊＋柔亮白金字體）
  ctx.font = 'bold 40px "Noto Sans TC", "Microsoft JhengHei", sans-serif'
  ctx.lineWidth = 6
  ctx.strokeStyle = 'rgba(10, 14, 34, 0.95)'
  ctx.strokeText(title, w / 2, h / 2 + 2)
  ctx.fillStyle = '#fff3c4'
  ctx.fillText(title, w / 2, h / 2 + 2)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

/** 建立星紋青金魔法環貼圖（疊於中央魔法陣地毯上方緩緩自轉），SSR 安全。 */
function createArcaneRingTexture(): Texture {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return makeSolidTexture(110, 225, 255, 0, true)
  }
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return makeSolidTexture(110, 225, 255, 0, true)

  ctx.clearRect(0, 0, size, size)
  const cx = size / 2
  const cy = size / 2

  // 外環青金雙圈
  ctx.strokeStyle = 'rgba(124, 240, 255, 0.72)'
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.46, 0, TAU)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255, 218, 125, 0.78)'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.42, 0, TAU)
  ctx.stroke()

  // 內圈六芒星
  for (let s = 0; s < 2; s++) {
    ctx.beginPath()
    for (let k = 0; k <= 3; k++) {
      const a = (k * TAU) / 3 + (s * PI) / 3 - PI / 2
      const px = cx + Math.cos(a) * size * 0.36
      const py = cy + Math.sin(a) * size * 0.36
      if (k === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.strokeStyle = s === 0 ? 'rgba(130, 244, 255, 0.65)' : 'rgba(255, 216, 120, 0.65)'
    ctx.lineWidth = 2.5
    ctx.stroke()
  }

  // 12 處星辰節點光暈
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    const px = cx + Math.cos(a) * size * 0.44
    const py = cy + Math.sin(a) * size * 0.44
    const g = ctx.createRadialGradient(px, py, 1, px, py, 11)
    g.addColorStop(0, 'rgba(235, 252, 255, 0.95)')
    g.addColorStop(0.5, 'rgba(108, 224, 255, 0.45)')
    g.addColorStop(1, 'rgba(108, 224, 255, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(px, py, 11, 0, TAU)
    ctx.fill()
  }

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

/** 2D 軸對齊矩形（OBB/AABB 簡化，支援旋轉角）碰撞推出。 */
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
  // 轉至盒局部座標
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

/** 2D 圓柱障礙碰撞推出（用於一樓 6 根支撐柱與欄杆端柱）。 */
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

/** 2D 線段（膠囊）碰撞推出，支援以 prev 側向防大步穿隧（用於開啟雙門板與樓梯井封口護欄）。 */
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

/**
 * 建構《新楓之谷》魔法森林圖書館（超寬敞雙層挑高巨樹神殿＋星輝魔導木橋＋大魔法師漢斯坐鎮）。
 */
export function addForestMagicLibrary(
  parent: Object3D,
  opts: MagicLibraryOpts = {}
): MagicLibraryHandle {
  const pbr = opts.pbr ?? null
  const onTextureLoad = opts.onTextureLoad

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
   * 透過外部 pbr 建立 PBR 材質時不納入 ownedMaterials（由外部 pbr.dispose() 統一釋放，防重複釋放共用資源）；
   * 若無外部 pbr 則建立自有 fallback 材質並由本模組 100% 釋放。
   */
  const makePbrMat = (matOpts: MagicLibraryPbrOpts): MeshStandardMaterial => {
    if (pbr) return pbr.create(matOpts)
    return trackMat(createFallbackStandardMaterial(matOpts))
  }

  // SSR 無 DOM 安全貼圖載入器（附 disposed 競態防護）
  const hasDom = typeof document !== 'undefined' && typeof Image !== 'undefined'
  const texLoader = hasDom ? new TextureLoader() : null

  const loadTex = (
    url: string,
    repeatX = 1,
    repeatY = 1,
    clampEdge = false,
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
        opts.onTextureReady?.(loaded)
        onTextureLoad?.()
      },
      undefined,
      () => {
        /* 載入失敗靜默維持底色 */
      }
    )
    tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
    tex.wrapS = clampEdge ? ClampToEdgeWrapping : RepeatWrapping
    tex.wrapT = clampEdge ? ClampToEdgeWrapping : RepeatWrapping
    tex.repeat.set(repeatX, repeatY)
    tex.anisotropy = 4
    return trackTex(tex)
  }

  // 專屬 Nano Banana 貼圖與共用專案資產載入
  const texSign = loadTex(librarySignUrl, 1, 1, true, true)
  const texBookshelf = loadTex(libraryBookshelfUrl, 1, 1.35, false, true)
  const texBookshelfUpper = loadTex(libraryBookshelfUrl, 1, 1.0, false, true)
  const texMagicCircle = loadTex(libraryMagicCircleUrl, 1, 1, true, true)
  const texDomeSky = loadTex(libraryDomeSkyUrl, 1, 1, true, true)
  const texStainedGlass = loadTex(libraryStainedGlassUrl, 1, 1, true, true)
  const texGrimoireCover = loadTex(libraryGrimoireCoverUrl, 1, 1, true, true)
  const texGrimoirePages = loadTex(libraryGrimoirePagesUrl, 1, 1, true, true)
  const texBarkGreen = loadTex(barkGreenUrl, 1.4, 3.2, false, true)
  const texLanternGlass = loadTex(lanternWarmGlassUrl, 1, 1, true, true)
  const texPotionGlow = loadTex(cabinPotionGlowUrl, 1, 1, true, true)
  const texWoodPlank = loadTex(woodPlankUrl, 3.5, 3.5, false, true)
  const texAgedBrass = loadTex(agedBrassUrl, 1, 1, false, true)
  const texNameplate = trackTex(createMapleNameplateTexture('大魔法師 漢斯'))
  const texArcaneRing = trackTex(createArcaneRingTexture())

  // =========================================================================
  // 材質庫（靜態大建築善用 PBR；旋轉動態門／星象儀／浮空書嚴格 triplanar: false）
  // =========================================================================
  const matWalnut = makePbrMat({
    kind: 'timber-carved',
    color: 0x5d3926,
    roughness: 0.76,
    metalness: 0.04,
    normalScale: 0.72,
    tileScale: 0.95,
    albedoStrength: 0.65,
    triplanar: true,
  })
  const matWalnutDynamic = makePbrMat({
    kind: 'timber-carved',
    color: 0x673e28,
    roughness: 0.72,
    metalness: 0.05,
    normalScale: 0.65,
    tileScale: 1.0,
    albedoStrength: 0.58,
    triplanar: false, // 活動雙開大門嚴禁 world-space triplanar，避免開關時紋理滑動！
  })
  const matDarkOak = makePbrMat({
    kind: 'wood-plank',
    color: 0x472a1c,
    roughness: 0.80,
    metalness: 0.02,
    normalScale: 0.68,
    tileScale: 0.85,
    albedoStrength: 0.62,
    triplanar: true,
  })
  const matFloorPlank = trackMat(
    new MeshStandardMaterial({
      map: texWoodPlank,
      color: 0x8f6241,
      roughness: 0.76,
      metalness: 0.04,
    })
  )
  const matBridgePlank = makePbrMat({
    kind: 'wood-plank',
    color: 0x7b4c2e,
    roughness: 0.82,
    metalness: 0.02,
    normalScale: 0.74,
    tileScale: 0.80,
    albedoStrength: 0.68,
    triplanar: true,
  })
  const matCreamWall = makePbrMat({
    kind: 'plaster-cream',
    color: 0xf4ead6,
    roughness: 0.88,
    metalness: 0.0,
    normalScale: 0.45,
    tileScale: 0.90,
    albedoStrength: 0.48,
    vertexColors: true,
    triplanar: true,
  })
  const matInnerWall = makePbrMat({
    kind: 'plaster-cream',
    color: 0xe6d6bc,
    roughness: 0.90,
    metalness: 0.0,
    normalScale: 0.42,
    tileScale: 0.95,
    albedoStrength: 0.44,
    vertexColors: true,
    triplanar: true,
  })
  const matCarvedStone = makePbrMat({
    kind: 'stone-carved',
    color: 0x9b978d,
    roughness: 0.88,
    metalness: 0.04,
    normalScale: 0.72,
    tileScale: 0.62,
    albedoStrength: 0.66,
    triplanar: true,
  })
  const matBarkTree = trackMat(
    new MeshStandardMaterial({
      map: texBarkGreen,
      color: 0xc2d6b8,
      roughness: 0.92,
      metalness: 0.0,
    })
  )
  const matMossFoliage = makePbrMat({
    kind: 'forest-canopy',
    color: 0x3b8a4b,
    roughness: 0.86,
    metalness: 0.0,
    normalScale: 0.56,
    tileScale: 0.58,
    albedoStrength: 0.55,
    subsurface: 0.22,
    triplanar: true,
  })
  const matLeafBright = makePbrMat({
    kind: 'forest-canopy',
    color: 0x52a858,
    roughness: 0.82,
    metalness: 0.0,
    normalScale: 0.48,
    tileScale: 0.62,
    albedoStrength: 0.50,
    subsurface: 0.26,
    triplanar: true,
  })
  const matIndigoRoof = makePbrMat({
    kind: 'roof-shingle',
    color: 0x2c3e75,
    roughness: 0.64,
    metalness: 0.14,
    normalScale: 0.82,
    tileScale: 0.85,
    albedoStrength: 0.60,
    triplanar: true,
  })
  const matBrassStatic = makePbrMat({
    kind: 'aged-brass',
    color: 0xe6be63,
    roughness: 0.36,
    metalness: 0.76,
    normalScale: 0.80,
    tileScale: 1.15,
    albedoStrength: 0.58,
    triplanar: true,
  })
  const matBrassDynamic = trackMat(
    new MeshStandardMaterial({
      map: texAgedBrass,
      color: 0xf4cf76,
      roughness: 0.32,
      metalness: 0.82,
      emissive: 0x4b330c,
      emissiveIntensity: 0.18,
    })
  )
  const matRope = makePbrMat({
    kind: 'fabric-woven',
    color: 0xc5a06b,
    roughness: 0.94,
    metalness: 0.0,
    normalScale: 0.58,
    tileScale: 2.2,
    albedoStrength: 0.60,
    triplanar: true,
  })
  const matRedVelvet = makePbrMat({
    kind: 'fabric-woven',
    color: 0x6b2840,
    roughness: 0.90,
    metalness: 0.0,
    normalScale: 0.45,
    tileScale: 1.6,
    albedoStrength: 0.48,
    triplanar: true,
  })

  // 專屬貼圖自有材質
  const matSignFront = trackMat(
    new MeshStandardMaterial({
      map: texSign,
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0.08,
      emissive: 0x3b4e8f,
      emissiveMap: texSign,
      emissiveIntensity: 0.28,
    })
  )
  const matBookshelfLower = trackMat(
    new MeshStandardMaterial({
      map: texBookshelf,
      color: 0xf3e8d8,
      roughness: 0.78,
      metalness: 0.04,
      emissive: 0x422a14,
      emissiveIntensity: 0.12,
    })
  )
  const matBookshelfUpper = trackMat(
    new MeshStandardMaterial({
      map: texBookshelfUpper,
      color: 0xf3e8d8,
      roughness: 0.78,
      metalness: 0.04,
      emissive: 0x422a14,
      emissiveIntensity: 0.12,
    })
  )
  const matMagicCarpet = trackMat(
    new MeshStandardMaterial({
      map: texMagicCircle,
      color: 0xf5eeff,
      roughness: 0.84,
      metalness: 0.08,
      emissive: 0x463a88,
      emissiveMap: texMagicCircle,
      emissiveIntensity: 0.34,
    })
  )
  const matArcaneRing = trackMat(
    new MeshBasicMaterial({
      map: texArcaneRing,
      color: 0x9cf3ff,
      transparent: true,
      opacity: 0.52,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
  )
  const matNameplate = trackMat(
    new MeshBasicMaterial({
      map: texNameplate,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    })
  )

  // 發光類材質（夜間與黃昏動態調變，掛載手繪貼圖避免純色低模方塊感）
  const matCrystalCyan = trackMat(
    new MeshStandardMaterial({
      map: texPotionGlow,
      emissiveMap: texPotionGlow,
      color: 0x9ef4ff,
      emissive: 0x3ac8ff,
      emissiveIntensity: 0.92,
      roughness: 0.22,
      metalness: 0.10,
    })
  )
  const matCrystalViolet = trackMat(
    new MeshStandardMaterial({
      map: texPotionGlow,
      emissiveMap: texPotionGlow,
      color: 0xd9b2ff,
      emissive: 0x8e4dff,
      emissiveIntensity: 0.88,
      roughness: 0.24,
      metalness: 0.10,
    })
  )
  const matLanternGlow = trackMat(
    new MeshStandardMaterial({
      map: texLanternGlass,
      color: 0xfff0cc,
      emissive: 0xffb85c,
      emissiveMap: texLanternGlass,
      emissiveIntensity: 1.08,
      roughness: 0.30,
    })
  )
  const matWindowStained = trackMat(
    new MeshStandardMaterial({
      map: texStainedGlass,
      emissiveMap: texStainedGlass,
      color: 0xdceeff,
      emissive: 0x7cb2ff,
      emissiveIntensity: 0.68,
      roughness: 0.24,
      metalness: 0.08,
      transparent: true,
      opacity: 0.94,
      side: DoubleSide,
    })
  )
  const matWindowAmber = trackMat(
    new MeshStandardMaterial({
      map: texStainedGlass,
      emissiveMap: texStainedGlass,
      color: 0xfff2d6,
      emissive: 0xffb85c,
      emissiveIntensity: 0.65,
      roughness: 0.24,
      metalness: 0.08,
      transparent: true,
      opacity: 0.94,
      side: DoubleSide,
    })
  )
  const matVineGlow = trackMat(
    new MeshStandardMaterial({
      color: 0x6df2c8,
      emissive: 0x2fdca8,
      emissiveIntensity: 0.78,
      roughness: 0.50,
    })
  )
  const matPotionRed = trackMat(
    new MeshStandardMaterial({
      map: texPotionGlow,
      color: 0xff6688,
      emissive: 0xe62958,
      emissiveIntensity: 0.95,
      roughness: 0.18,
    })
  )
  const matPotionBlue = trackMat(
    new MeshStandardMaterial({
      map: texPotionGlow,
      color: 0x58d4ff,
      emissive: 0x1b9bff,
      emissiveIntensity: 0.98,
      roughness: 0.18,
    })
  )
  const matPotionPurple = trackMat(
    new MeshStandardMaterial({
      map: texPotionGlow,
      color: 0xc97eff,
      emissive: 0x8e38ff,
      emissiveIntensity: 0.98,
      roughness: 0.18,
    })
  )
  const matParchmentGlow = trackMat(
    new MeshStandardMaterial({
      map: texGrimoirePages,
      emissiveMap: texGrimoirePages,
      color: 0xffffff,
      emissive: 0xffdfa0,
      emissiveIntensity: 0.34,
      roughness: 0.68,
      side: DoubleSide,
    })
  )
  const matBookCovers = [0xffdbe3, 0xc4dfff, 0xc8f2d8, 0xe8ceff, 0xffe2be].map((hex) =>
    trackMat(
      new MeshStandardMaterial({
        map: texGrimoireCover,
        emissiveMap: texGrimoireCover,
        color: hex,
        roughness: 0.56,
        metalness: 0.16,
        emissive: hex,
        emissiveIntensity: 0.18,
      })
    )
  )
  const matDomeSky = trackMat(
    new MeshStandardMaterial({
      map: texDomeSky,
      emissiveMap: texDomeSky,
      color: 0xffffff,
      emissive: 0xd4e2ff,
      emissiveIntensity: 0.72,
      roughness: 0.65,
      metalness: 0.08,
      side: DoubleSide,
    })
  )

  // =========================================================================
  // 根節點與子群組
  // =========================================================================
  const root = new Group()
  root.name = 'forest_magic_library'
  root.position.set(MAGIC_LIBRARY_CENTER.x, MAGIC_LIBRARY_CENTER.y, MAGIC_LIBRARY_CENTER.z)
  parent.add(root)

  const exteriorGroup = new Group()
  exteriorGroup.name = 'library_exterior'
  root.add(exteriorGroup)

  const bridgeGroup = new Group()
  bridgeGroup.name = 'library_starlight_bridge'
  root.add(bridgeGroup)

  const interiorStructuralGroup = new Group()
  interiorStructuralGroup.name = 'library_interior_structure'
  root.add(interiorStructuralGroup)

  // 遠距 > 24m 可一鍵隱藏的細節室內群組（書櫃細節、桌椅、浮空書、望遠鏡、漢斯等）
  const interiorDetailGroup = new Group()
  interiorDetailGroup.name = 'library_interior_details'
  root.add(interiorDetailGroup)

  // =========================================================================
  // 1. 寬敞星輝魔導木橋（局部 lx = -11.34..-5.85, lz = 0, 寬 2.40m）
  // =========================================================================
  const buildBridge = () => {
    // 視覺木橋鋪至圓弧露台外緣 BRIDGE_DECK_JOIN_X (-6.74)，並將板面略抬 +0.022m 搭接露台，徹底杜絕門前地面共面閃爍
    const bridgeVisualLen = BRIDGE_DECK_JOIN_X - BRIDGE_LOCAL_START_X // 4.60 m
    const plankCount = 17
    const plankGeo = trackGeo(new RoundedBoxGeometry(bridgeVisualLen / plankCount - 0.025, 0.11, BRIDGE_HALF_W * 2, 2, 0.015))
    const plankInst = trackInst(new InstancedMesh(plankGeo, matBridgePlank, plankCount))
    const m4 = new Matrix4()
    const q = new Quaternion()
    const vPos = new Vector3()
    const vScl = new Vector3(1, 1, 1)
    for (let i = 0; i < plankCount; i++) {
      const lx = BRIDGE_LOCAL_START_X + ((i + 0.5) * bridgeVisualLen) / plankCount
      const jitterY = Math.sin(i * 3.7) * 0.004
      const jitterZ = Math.cos(i * 2.3) * 0.02
      vPos.set(lx, -0.033 + jitterY, jitterZ)
      q.setFromEuler(new Euler(0, Math.sin(i * 5.1) * 0.012, 0))
      m4.compose(vPos, q, vScl)
      plankInst.setMatrixAt(i, m4)
    }
    plankInst.instanceMatrix.needsUpdate = true
    bridgeGroup.add(plankInst)

    // 縱樑頂面 y = -0.082，嵌入高低錯落的橋板底面 2–10 mm。
    const stringerGeo = trackGeo(new BoxGeometry(bridgeVisualLen + 0.35, 0.24, 0.22))
    for (const sz of [-0.92, 0.92]) {
      const beam = new Mesh(stringerGeo, matDarkOak)
      beam.position.set((BRIDGE_LOCAL_START_X + BRIDGE_DECK_JOIN_X) * 0.5, -0.202, sz)
      bridgeGroup.add(beam)
    }
    const crossGeo = trackGeo(new BoxGeometry(0.24, 0.26, BRIDGE_HALF_W * 2 + 0.5))
    const supportXs = [BRIDGE_LOCAL_START_X + 0.55, (BRIDGE_LOCAL_START_X + BRIDGE_DECK_JOIN_X) * 0.5, BRIDGE_DECK_JOIN_X - 0.35]
    for (const sx of supportXs) {
      const cross = new Mesh(crossGeo, matDarkOak)
      cross.position.set(sx, -0.38, 0)
      bridgeGroup.add(cross)
    }

    // 深入深谷的粗壯樹幹支撐柱與斜撐
    const trunkPillarGeo = trackGeo(new CylinderGeometry(0.32, 0.56, 18.0, 10))
    const braceGeo = trackGeo(new CylinderGeometry(0.11, 0.14, 2.55, 8))
    for (const sx of [BRIDGE_LOCAL_START_X + 1.25, BRIDGE_LOCAL_END_X - 1.25]) {
      for (const side of [-1, 1]) {
        const pillar = new Mesh(trunkPillarGeo, matBarkTree)
        pillar.position.set(sx, -9.25, side * 1.15)
        bridgeGroup.add(pillar)

        const brace = new Mesh(braceGeo, matDarkOak)
        brace.position.set(sx, -1.25, side * 0.52)
        brace.rotation.x = side * 0.58
        bridgeGroup.add(brace)
      }
    }

    // 兩側雕花木柱、雙層粗麻繩護欄（自然懸鏈垂度）＋發光青紫魔力晶石路燈柱
    const postXs = [
      BRIDGE_LOCAL_START_X + 0.18,
      BRIDGE_LOCAL_START_X + 1.90,
      BRIDGE_LOCAL_START_X + 3.62,
      BRIDGE_LOCAL_END_X - 0.28,
    ]
    const postGeo = trackGeo(new CylinderGeometry(0.085, 0.105, 1.22, 10))
    const capBrassGeo = trackGeo(new CylinderGeometry(0.11, 0.11, 0.06, 10))
    const finialGeo = trackGeo(new SphereGeometry(0.11, 10, 8))
    const lampStemGeo = trackGeo(new CylinderGeometry(0.055, 0.075, 1.05, 8))
    const crystalGeo = trackGeo(new OctahedronGeometry(0.18, 0))
    const crystalRingGeo = trackGeo(new TorusGeometry(0.22, 0.022, 8, 16))

    for (const side of [-1, 1]) {
      const rz = side * (BRIDGE_HALF_W + 0.04)
      postXs.forEach((px, idx) => {
        const post = new Mesh(postGeo, matWalnut)
        post.position.set(px, 0.55, rz)
        bridgeGroup.add(post)

        const cap = new Mesh(capBrassGeo, matBrassStatic)
        cap.position.set(px, 1.14, rz)
        bridgeGroup.add(cap)

        // 中段兩對與門口端柱設為青紫魔力晶石路燈柱
        const hasCrystalLamp = idx === 1 || idx === 3
        if (hasCrystalLamp) {
          const stem = new Mesh(lampStemGeo, matWalnut)
          stem.position.set(px, 1.66, rz)
          bridgeGroup.add(stem)

          const ring = new Mesh(crystalRingGeo, matBrassStatic)
          ring.position.set(px, 2.26, rz)
          ring.rotation.x = PI / 2
          bridgeGroup.add(ring)

          const cry = new Mesh(crystalGeo, (idx + (side > 0 ? 1 : 0)) % 2 === 0 ? matCrystalCyan : matCrystalViolet)
          cry.position.set(px, 2.38, rz)
          cry.scale.set(0.85, 1.35, 0.85)
          bridgeGroup.add(cry)
        } else {
          const ball = new Mesh(finialGeo, matWalnut)
          ball.position.set(px, 1.24, rz)
          bridgeGroup.add(ball)
        }
      })

      // 雙層粗麻繩護欄（每段 3 節重力懸鏈曲線）
      for (let i = 0; i < postXs.length - 1; i++) {
        const x0 = postXs[i]
        const x1 = postXs[i + 1]
        for (const rise of [0.50, 0.92]) {
          const curve = new CatmullRomCurve3([
            new Vector3(x0, rise, rz),
            new Vector3(lerp(x0, x1, 0.5), rise - 0.09, rz),
            new Vector3(x1, rise, rz),
          ])
          const ropeGeo = trackGeo(new TubeGeometry(curve, 8, 0.036, 6, false))
          bridgeGroup.add(new Mesh(ropeGeo, matRope))
        }
      }
    }
  }

  // =========================================================================
  // 2. 建築主體外觀＋精準圓拱真門洞外內牆＋8 根巨樹扶壁＋6 扇尖拱彩繪花窗＋穹樓尖頂
  // =========================================================================
  const spireAstrolabeGroup = new Group()
  spireAstrolabeGroup.name = 'library_spire_astrolabe'
  const leftDoorHinge = new Group()
  leftDoorHinge.name = 'library_door_left_hinge'
  const rightDoorHinge = new Group()
  rightDoorHinge.name = 'library_door_right_hinge'

  const buildArchitecture = () => {
    // 2a. 深谷巨樹盤根基座（直入谷底 y = -18m）與外圍環形觀景古木露台（DECK_R = 6.90m）
    const rootCoreGeo = trackGeo(new CylinderGeometry(DECK_R - 0.25, DECK_R + 1.85, 18.0, 24))
    const rootCore = new Mesh(rootCoreGeo, matBarkTree)
    rootCore.position.y = -9.35
    exteriorGroup.add(rootCore)

    // 石砌圓環基座托盤
    const plinthGeo = trackGeo(new CylinderGeometry(DECK_R + 0.12, DECK_R + 0.35, 0.48, 48))
    const plinth = new Mesh(plinthGeo, matCarvedStone)
    plinth.position.y = -0.36
    exteriorGroup.add(plinth)

    // 外圍觀景古木露台與一樓大廳連續木地板（頂面 y = 0.00）
    const deckGeo = trackGeo(new CylinderGeometry(DECK_R, DECK_R + 0.06, 0.18, 48))
    const deckMesh = new Mesh(deckGeo, matFloorPlank)
    deckMesh.position.y = -0.09
    exteriorGroup.add(deckMesh)

    // 觀景露台環形護欄（避開西向連橋口：|theta - PI| < 14°）
    const deckPostGeo = trackGeo(new CylinderGeometry(0.065, 0.08, 1.05, 8))
    const deckBallGeo = trackGeo(new SphereGeometry(0.085, 8, 6))
    const deckPostCount = 32
    const deckRailPts: Vector3[] = []
    for (let i = 0; i <= deckPostCount; i++) {
      // 從 -166° 繞行至 +166°（西門 180° 留出 28° 寬敞橋接口）
      const a = lerp(-166 * DEG, 166 * DEG, i / deckPostCount)
      const px = Math.cos(a) * (DECK_R - 0.16)
      const pz = Math.sin(a) * (DECK_R - 0.16)
      const post = new Mesh(deckPostGeo, matWalnut)
      post.position.set(px, 0.50, pz)
      exteriorGroup.add(post)

      const ball = new Mesh(deckBallGeo, matBrassStatic)
      ball.position.set(px, 1.05, pz)
      exteriorGroup.add(ball)
      deckRailPts.push(new Vector3(px, 0.92, pz))
    }
    const deckRailCurve = new CatmullRomCurve3(deckRailPts)
    const deckTopRail = trackGeo(new TubeGeometry(deckRailCurve, 64, 0.055, 7, false))
    exteriorGroup.add(new Mesh(deckTopRail, matWalnut))
    const deckMidPts = deckRailPts.map((p) => new Vector3(p.x, 0.50, p.z))
    const deckMidRail = trackGeo(new TubeGeometry(new CatmullRomCurve3(deckMidPts), 64, 0.032, 6, false))
    exteriorGroup.add(new Mesh(deckMidRail, matRope))

    // 2b. 精準圓拱真門洞外牆與內牆（零鋸齒、零侵入、雙面朝向正確）
    const outerProfile: readonly (readonly [number, number, number, number])[] = [
      [OUTER_R + 0.08, 0.0, 0xd8c8ae, 0.86],
      [OUTER_R + 0.02, 0.75, 0xeee2cc, 0.94],
      [OUTER_R, 1.75, 0xf7eedc, 1.00],
      [OUTER_R - 0.02, 3.95, 0xf5ebd8, 0.98],
      [OUTER_R + 0.04, 5.80, 0xefe3cb, 0.96],
      [OUTER_R + 0.14, WALL_H, 0xdfd0b4, 0.90],
    ]
    const innerProfile: readonly (readonly [number, number, number, number])[] = [
      [INNER_R, 0.0, 0xcab89c, 0.84],
      [INNER_R, 1.75, 0xe8dac2, 0.96],
      [INNER_R, 3.95, 0xefe3ce, 1.00],
      [INNER_R, 5.95, 0xe8dac0, 0.96],
      [INNER_R, WALL_H, 0xd1c1a3, 0.88],
    ]
    const outerWallGeo = trackGeo(
      createWestArchedCylinderWallGeometry(outerProfile, DOOR_HALF_W, DOOR_SPRING_Y, false, 56, 24)
    )
    exteriorGroup.add(new Mesh(outerWallGeo, matCreamWall))

    const innerWallGeo = trackGeo(
      createWestArchedCylinderWallGeometry(innerProfile, DOOR_HALF_W, DOOR_SPRING_Y, true, 56, 24)
    )
    const innerWall = new Mesh(innerWallGeo, matInnerWall)
    innerWall.name = 'library_inner_wall'
    interiorStructuralGroup.add(innerWall)

    // 牆面水平木腰線與頂部挑簷木環（低處避開西向門洞缺口，高處完整環繞）
    for (const ringY of [0.18, 3.95, WALL_H - 0.12]) {
      if (ringY > DOOR_HEIGHT + 0.2) {
        const fullBeltGeo = trackGeo(new TorusGeometry(OUTER_R + 0.12, 0.15, 10, 56))
        const fullBelt = new Mesh(fullBeltGeo, matWalnut)
        fullBelt.rotation.x = PI / 2
        fullBelt.position.y = ringY
        exteriorGroup.add(fullBelt)
      } else {
        // 先將環放平，再繞 Y 軸讓缺口朝西。半徑內收 1 cm，讓斷口外緣藏進木門框。
        const halfGap = 0.18
        const beltGeo = trackGeo(new TorusGeometry(OUTER_R + 0.11, 0.14, 10, 52, TAU - 2 * halfGap))
        const belt = new Mesh(beltGeo, matWalnut)
        belt.rotation.set(PI / 2, PI - halfGap, 0, 'YXZ')
        belt.position.y = ringY
        exteriorGroup.add(belt)
      }
    }

    // 2c. 西向正門：貫穿內外牆雙層圓拱精靈雕花門框＋向內自動推開雙扇大門（triplanar: false）
    // 外層胡桃木框內徑退至 DOOR_HALF_W + 0.05，內層黃銅飾框嚴格包覆最內緣並前後微凸 1.5cm，徹底消除雙框共面 Z-fighting
    const outerArchFrameGeo = trackGeo(
      createArchFrameGeometry(DOOR_HALF_W + 0.24, DOOR_SPRING_Y, DOOR_HALF_W + 0.05, DOOR_SPRING_Y, 0.62, 24, 0.025, 0.022)
    )
    const outerArchFrame = new Mesh(outerArchFrameGeo, matWalnut)
    outerArchFrame.name = 'library_door_wood_frame'
    outerArchFrame.rotation.y = -PI / 2 // 原 XY 平面拱洞旋轉朝向 -X
    outerArchFrame.position.set(-(INNER_R + OUTER_R) * 0.5 - 0.02, 0, 0)
    exteriorGroup.add(outerArchFrame)

    const brassArchTrimGeo = trackGeo(
      createArchFrameGeometry(DOOR_HALF_W + 0.07, DOOR_SPRING_Y, DOOR_HALF_W - 0.01, DOOR_SPRING_Y, 0.66, 24, 0.020, 0.014)
    )
    const brassArchTrim = new Mesh(brassArchTrimGeo, matBrassStatic)
    brassArchTrim.name = 'library_door_brass_trim'
    brassArchTrim.rotation.y = -PI / 2
    brassArchTrim.position.set(-(INNER_R + OUTER_R) * 0.5 - 0.02, 0.004, 0)
    exteriorGroup.add(brassArchTrim)

    // 門檻石板（精準鑲於兩側黃銅門框內柱之間，高出露台 2.4cm 防共面閃爍）
    const thresholdGeo = trackGeo(new BoxGeometry(0.76, 0.032, DOOR_WIDTH - 0.06))
    const threshold = new Mesh(thresholdGeo, matCarvedStone)
    threshold.name = 'library_door_threshold'
    threshold.position.set(-(INNER_R + OUTER_R) * 0.5 - 0.01, 0.008, 0)
    exteriorGroup.add(threshold)

    // 雙扇對開圓拱木門（左門在 -Z 側、右門在 +Z 側，向室內 +X 推開）
    // 站在橋上面向 +X 看大門：左手邊是 -Z，右手邊是 +Z
    const leftLeafGeo = trackGeo(createHalfArchDoorLeafGeometry(-1))
    const rightLeafGeo = trackGeo(createHalfArchDoorLeafGeometry(1))

    leftDoorHinge.position.set(DOOR_HINGE_X, 0, -DOOR_LEAF_HINGE_HALF_W)
    const leftLeafMesh = new Mesh(leftLeafGeo, matWalnutDynamic)
    leftLeafMesh.position.x = -DOOR_LEAF_HALF_T
    leftLeafMesh.rotation.y = -PI / 2
    leftDoorHinge.add(leftLeafMesh)

    // 左門黃銅拉環與星紋飾件（同屬動態門扇，嚴格不使用 triplanar）
    const handleRingGeo = trackGeo(new TorusGeometry(0.075, 0.016, 8, 16))
    const handlePlateGeo = trackGeo(new CylinderGeometry(0.055, 0.055, 0.02, 12))
    for (const faceX of [-DOOR_LEAF_HALF_T, DOOR_LEAF_HALF_T]) {
      const plateL = new Mesh(handlePlateGeo, matBrassDynamic)
      plateL.rotation.z = PI / 2
      plateL.position.set(faceX - DOOR_LEAF_HALF_T, 1.12, DOOR_LEAF_HINGE_HALF_W - 0.16)
      leftDoorHinge.add(plateL)
      const ringL = new Mesh(handleRingGeo, matBrassDynamic)
      ringL.rotation.y = PI / 2
      ringL.position.set(plateL.position.x + Math.sign(faceX) * 0.02, 1.04, DOOR_LEAF_HINGE_HALF_W - 0.16)
      leftDoorHinge.add(ringL)
    }
    root.add(leftDoorHinge)

    rightDoorHinge.position.set(DOOR_HINGE_X, 0, DOOR_LEAF_HINGE_HALF_W)
    const rightLeafMesh = new Mesh(rightLeafGeo, matWalnutDynamic)
    rightLeafMesh.position.x = -DOOR_LEAF_HALF_T
    rightLeafMesh.rotation.y = -PI / 2
    rightDoorHinge.add(rightLeafMesh)
    for (const faceX of [-DOOR_LEAF_HALF_T, DOOR_LEAF_HALF_T]) {
      const plateR = new Mesh(handlePlateGeo, matBrassDynamic)
      plateR.rotation.z = PI / 2
      plateR.position.set(faceX - DOOR_LEAF_HALF_T, 1.12, -(DOOR_LEAF_HINGE_HALF_W - 0.16))
      rightDoorHinge.add(plateR)
      const ringR = new Mesh(handleRingGeo, matBrassDynamic)
      ringR.rotation.y = PI / 2
      ringR.position.set(plateR.position.x + Math.sign(faceX) * 0.02, 1.04, -(DOOR_LEAF_HINGE_HALF_W - 0.16))
      rightDoorHinge.add(ringR)
    }
    root.add(rightDoorHinge)

    // 2d. 門上方高掛專屬 `library-sign.webp`（768x512 = 1.5:1）與兩盞青紫魔法星燈
    const signGroup = new Group()
    signGroup.position.set(-OUTER_R - 0.34, 3.68, 0)
    const signW = 2.52
    const signH = signW / 1.5 // 1.68 m，精準維持 1.5:1 比例不變形
    const signBackGeo = trackGeo(new RoundedBoxGeometry(0.14, signH + 0.14, signW + 0.14, 2, 0.03))
    signGroup.add(new Mesh(signBackGeo, matWalnut))

    const signFaceGeo = trackGeo(new PlaneGeometry(signW, signH))
    const signFace = new Mesh(signFaceGeo, matSignFront)
    signFace.rotation.y = -PI / 2
    signFace.position.x = -0.084
    signGroup.add(signFace)

    // 門廊雨棚挑檐與兩側吊鍊
    const canopyGeo = trackGeo(new BoxGeometry(1.15, 0.14, 3.25))
    const canopy = new Mesh(canopyGeo, matIndigoRoof)
    canopy.position.set(0.16, 1.06, 0)
    canopy.rotation.z = 0.24
    signGroup.add(canopy)

    // 招牌左右兩盞青紫魔法星燈
    const starLanternCageGeo = trackGeo(new OctahedronGeometry(0.24, 0))
    const starLanternCapGeo = trackGeo(new ConeGeometry(0.26, 0.22, 6))
    for (const sz of [-1.54, 1.54]) {
      const bracket = new Mesh(trackGeo(new BoxGeometry(0.55, 0.08, 0.08)), matBrassStatic)
      bracket.position.set(0.12, 0.15, sz)
      signGroup.add(bracket)

      const cap = new Mesh(starLanternCapGeo, matBrassStatic)
      cap.position.set(-0.08, 0.04, sz)
      signGroup.add(cap)

      const orb = new Mesh(starLanternCageGeo, sz < 0 ? matCrystalCyan : matCrystalViolet)
      orb.position.set(-0.08, -0.22, sz)
      orb.scale.set(0.88, 1.25, 0.88)
      signGroup.add(orb)
    }
    exteriorGroup.add(signGroup)

    // 2e. 8 根粗壯苔綠古樹皮巨柱扶壁與盤根托座直入深谷
    const buttressCurvePts = (ang: number, phase: number) => {
      const ca = Math.cos(ang)
      const sa = Math.sin(ang)
      const tx = -sa
      const tz = ca
      const wobble = Math.sin(phase) * 0.26
      return [
        new Vector3(ca * (DECK_R + 1.15), -14.0, sa * (DECK_R + 1.15)),
        new Vector3(ca * (DECK_R + 0.45) + tx * wobble, -2.5, sa * (DECK_R + 0.45) + tz * wobble),
        new Vector3(ca * (OUTER_R + 0.48) - tx * wobble * 0.5, 1.2, sa * (OUTER_R + 0.48) - tz * wobble * 0.5),
        new Vector3(ca * (OUTER_R + 0.36) + tx * wobble * 0.6, 4.4, sa * (OUTER_R + 0.36) + tz * wobble * 0.6),
        new Vector3(ca * (OUTER_R + 0.56), WALL_H + 0.25, sa * (OUTER_R + 0.56)),
        new Vector3(ca * (OUTER_R + 1.55), WALL_H + 1.65, sa * (OUTER_R + 1.55)),
      ]
    }
    const rootToeGeo = trackGeo(new CylinderGeometry(0.32, 0.68, 2.8, 9))
    BUTTRESS_ANGLES.forEach((ang, idx) => {
      const curve = new CatmullRomCurve3(buttressCurvePts(ang, idx * 1.4))
      const tubeGeo = trackGeo(new TubeGeometry(curve, 18, 0.44, 8, false))
      exteriorGroup.add(new Mesh(tubeGeo, matBarkTree))

      // 露台外側盤根抓地支腳
      const toe = new Mesh(rootToeGeo, matBarkTree)
      toe.position.set(Math.cos(ang) * (DECK_R + 0.15), -0.95, Math.sin(ang) * (DECK_R + 0.15))
      toe.rotation.z = -Math.cos(ang) * 0.38
      toe.rotation.x = Math.sin(ang) * 0.38
      exteriorGroup.add(toe)
    })

    // 2f. 6 扇高聳狹長精靈尖拱彩繪魔導玻璃窗（橫跨一二樓，內外皆可見）
    const winGlassGeo = trackGeo(createPointedArchGeometry(0.62, 3.20, 1.15, 0.08))
    const winFrameOuterGeo = trackGeo(createPointedArchGeometry(0.76, 3.28, 1.32, 0.52))
    const mullionVGeo = trackGeo(new BoxGeometry(0.06, 4.20, 0.14))
    const mullionHGeo = trackGeo(new BoxGeometry(1.24, 0.06, 0.14))

    WINDOW_ANGLES.forEach((ang, idx) => {
      const wGroup = new Group()
      const rMid = (INNER_R + OUTER_R) * 0.5
      wGroup.position.set(Math.cos(ang) * rMid, 1.42, Math.sin(ang) * rMid)
      // 讓花窗 +Z 朝徑向外側
      wGroup.rotation.y = PI / 2 - ang

      const frame = new Mesh(winFrameOuterGeo, matWalnut)
      wGroup.add(frame)

      const glassMat = idx % 2 === 0 ? matWindowStained : matWindowAmber
      const glassOuter = new Mesh(winGlassGeo, glassMat)
      glassOuter.position.z = 0.24
      wGroup.add(glassOuter)

      const glassInner = new Mesh(winGlassGeo, glassMat)
      glassInner.position.z = -0.24
      wGroup.add(glassInner)

      // 精靈菱格窗欞
      for (const zOff of [-0.26, 0.26]) {
        const mv = new Mesh(mullionVGeo, matBrassStatic)
        mv.position.set(0, 2.10, zOff)
        wGroup.add(mv)
        for (const mhY of [1.10, 2.25, 3.25]) {
          const mh = new Mesh(mullionHGeo, matBrassStatic)
          mh.position.set(0, mhY, zOff)
          wGroup.add(mh)
        }
      }

      // 窗台石托
      const sill = new Mesh(trackGeo(new BoxGeometry(1.66, 0.16, 0.72)), matCarvedStone)
      sill.position.set(0, -0.06, 0.05)
      wGroup.add(sill)

      exteriorGroup.add(wGroup)
    })

    // 2g. 雙層精靈尖頂穹樓屋頂（深靛藍精靈瓦片＋層疊翠綠巨葉＋垂掛發光青藤＋頂端旋轉黃金星象儀尖塔）
    const lowerRoofPts = [
      new Vector2(OUTER_R + 1.55, 0.0),
      new Vector2(OUTER_R + 0.95, 0.55),
      new Vector2(OUTER_R - 0.15, 1.55),
      new Vector2(4.40, 2.85),
      new Vector2(3.10, 3.65),
    ]
    const lowerRoofGeo = trackGeo(new LatheGeometry(lowerRoofPts, 36))
    const lowerRoof = new Mesh(lowerRoofGeo, matIndigoRoof)
    lowerRoof.position.y = WALL_H - 0.18
    exteriorGroup.add(lowerRoof)

    // 雙層穹樓中間採光天窗鼓座
    const lanternDrumGeo = trackGeo(new CylinderGeometry(3.02, 3.16, 1.25, 24))
    const lanternDrum = new Mesh(lanternDrumGeo, matWalnut)
    lanternDrum.position.y = WALL_H + 3.95
    exteriorGroup.add(lanternDrum)

    const drumGlowGeo = trackGeo(new CylinderGeometry(3.07, 3.07, 0.72, 24, 1, true))
    const drumGlow = new Mesh(drumGlowGeo, matWindowStained)
    drumGlow.position.y = WALL_H + 3.95
    exteriorGroup.add(drumGlow)

    // 上層優雅精靈尖頂帽
    const upperRoofPts = [
      new Vector2(3.65, 0.0),
      new Vector2(3.10, 0.45),
      new Vector2(2.05, 1.55),
      new Vector2(0.88, 3.05),
      new Vector2(0.22, 4.35),
      new Vector2(0.0, 4.95),
    ]
    const upperRoofGeo = trackGeo(new LatheGeometry(upperRoofPts, 28))
    const upperRoof = new Mesh(upperRoofGeo, matIndigoRoof)
    upperRoof.position.y = WALL_H + 4.48
    exteriorGroup.add(upperRoof)

    // 層疊翠綠巨葉屋冠（環繞一、二層屋簷，體現千年巨神木與圖書館共生）
    const leafClusterGeo = trackGeo(new DodecahedronGeometry(1.15, 1))
    const leafCount = 28
    const leafInst = trackInst(new InstancedMesh(leafClusterGeo, matMossFoliage, leafCount))
    const leafBrightInst = trackInst(new InstancedMesh(leafClusterGeo, matLeafBright, 16))
    const m4 = new Matrix4()
    const q = new Quaternion()
    const vPos = new Vector3()
    const vScl = new Vector3()
    for (let i = 0; i < leafCount; i++) {
      const a = (i * TAU) / leafCount
      const r = i % 2 === 0 ? OUTER_R + 1.05 : OUTER_R + 0.35
      const ly = WALL_H + (i % 2 === 0 ? 0.52 : 1.78) + Math.sin(i * 2.1) * 0.28
      vPos.set(Math.cos(a) * r, ly, Math.sin(a) * r)
      q.setFromEuler(new Euler(Math.sin(i) * 0.3, a, Math.cos(i) * 0.25))
      vScl.set(1.35 + (i % 3) * 0.22, 0.62, 1.15 + ((i + 1) % 3) * 0.18)
      m4.compose(vPos, q, vScl)
      leafInst.setMatrixAt(i, m4)
    }
    leafInst.instanceMatrix.needsUpdate = true
    exteriorGroup.add(leafInst)

    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16 + 0.2
      vPos.set(Math.cos(a) * 3.45, WALL_H + 4.82 + (i % 2) * 0.45, Math.sin(a) * 3.45)
      q.setFromEuler(new Euler(0.15, a, -0.18))
      vScl.set(1.05, 0.52, 0.92)
      m4.compose(vPos, q, vScl)
      leafBrightInst.setMatrixAt(i, m4)
    }
    leafBrightInst.instanceMatrix.needsUpdate = true
    exteriorGroup.add(leafBrightInst)

    // 屋簷垂掛發光青色藤蔓與魔力星燈（共 16 串）
    const vineSegGeo = trackGeo(new CylinderGeometry(0.025, 0.015, 1.65, 5))
    const eaveOrbGeo = trackGeo(new SphereGeometry(0.135, 14, 10))
    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16 + 0.12
      const rx = Math.cos(a) * (OUTER_R + 1.25)
      const rz = Math.sin(a) * (OUTER_R + 1.25)
      const dropLen = 0.85 + (i % 3) * 0.45
      const vine = new Mesh(vineSegGeo, matVineGlow)
      vine.position.set(rx, WALL_H - dropLen * 0.5, rz)
      vine.scale.y = dropLen / 1.65
      exteriorGroup.add(vine)

      if (i % 2 === 0) {
        const orb = new Mesh(eaveOrbGeo, i % 4 === 0 ? matCrystalCyan : matCrystalViolet)
        orb.position.set(rx, WALL_H - dropLen - 0.12, rz)
        exteriorGroup.add(orb)
      }
    }

    // 屋頂最頂端：緩緩旋轉的黃金星象儀避雷尖塔
    spireAstrolabeGroup.position.set(0, WALL_H + 9.45, 0)
    const spireRod = new Mesh(trackGeo(new CylinderGeometry(0.055, 0.11, 2.6, 10)), matBrassDynamic)
    spireAstrolabeGroup.add(spireRod)
    const spireRing1 = new Mesh(trackGeo(new TorusGeometry(0.95, 0.055, 10, 28)), matBrassDynamic)
    spireRing1.position.y = 0.45
    spireAstrolabeGroup.add(spireRing1)
    const spireRing2 = new Mesh(trackGeo(new TorusGeometry(0.72, 0.045, 10, 24)), matBrassDynamic)
    spireRing2.position.y = 0.45
    spireRing2.rotation.x = PI / 3
    spireRing2.rotation.y = PI / 4
    spireAstrolabeGroup.add(spireRing2)
    const spireStar = new Mesh(trackGeo(new OctahedronGeometry(0.28, 0)), matCrystalCyan)
    spireStar.position.y = 1.48
    spireAstrolabeGroup.add(spireStar)
    exteriorGroup.add(spireAstrolabeGroup)

    // 2h. 室內星象穹頂天花板（最高局部 y = 9.00m，世界 y = 9.30m）— 極座標平面投影映射 Nano Banana 星象彩繪壁畫
    const domeR = INNER_R + 0.06
    const domeGeo = trackGeo(new SphereGeometry(domeR, 48, 24, 0, TAU, 0, PI * 0.48))
    const dPos = domeGeo.getAttribute('position')
    const dUv = domeGeo.getAttribute('uv')
    for (let i = 0; i < dPos.count; i++) {
      const px = dPos.getX(i)
      const pz = dPos.getZ(i)
      dUv.setXY(i, clamp(0.5 + px / (2 * domeR), 0, 1), clamp(0.5 - pz / (2 * domeR), 0, 1))
    }
    dUv.needsUpdate = true
    const domeMesh = new Mesh(domeGeo, matDomeSky)
    domeMesh.position.y = WALL_H - 0.35
    domeMesh.scale.set(1, (DOME_TOP_LOCAL_Y - (WALL_H - 0.35)) / domeR, 1)
    interiorStructuralGroup.add(domeMesh)

    // 穹頂黃金子午拱肋（8 條弧肋嚴密匯聚於頂端中央黃金天眼星環，不再懸空斷開）
    const oculusR = 0.78
    const oculusEl = Math.acos(clamp(oculusR / (INNER_R - 0.04), 0, 1))
    const oculusY = lerp(WALL_H - 0.35, DOME_TOP_LOCAL_Y - 0.08, Math.sin(oculusEl))
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8
      const pts: Vector3[] = []
      for (let k = 0; k <= 10; k++) {
        const u = k / 10
        const el = u * oculusEl
        const r = Math.cos(el) * (INNER_R - 0.04)
        const y = lerp(WALL_H - 0.35, DOME_TOP_LOCAL_Y - 0.08, Math.sin(el))
        pts.push(new Vector3(Math.cos(a) * r, y, Math.sin(a) * r))
      }
      const ribGeo = trackGeo(new TubeGeometry(new CatmullRomCurve3(pts), 14, 0.068, 8, false))
      interiorStructuralGroup.add(new Mesh(ribGeo, matBrassStatic))
    }
    // 中央黃金天眼星環（Oculus Ring）＋外圍雕花金圈＋吊燈垂掛頂座
    const oculusRing = new Mesh(trackGeo(new TorusGeometry(oculusR, 0.082, 12, 40)), matBrassStatic)
    oculusRing.rotation.x = PI / 2
    oculusRing.position.y = oculusY
    interiorStructuralGroup.add(oculusRing)

    const oculusInnerCap = new Mesh(trackGeo(new CylinderGeometry(0.24, 0.34, 0.16, 16)), matBrassStatic)
    oculusInnerCap.position.y = DOME_TOP_LOCAL_Y - 0.10
    interiorStructuralGroup.add(oculusInnerCap)

    const domeRimRing = new Mesh(trackGeo(new TorusGeometry(INNER_R - 0.04, 0.09, 10, 48)), matBrassStatic)
    domeRimRing.rotation.x = PI / 2
    domeRimRing.position.y = WALL_H - 0.34
    interiorStructuralGroup.add(domeRimRing)
  }

  // =========================================================================
  // 3. 弧形旋轉橡木樓梯（南側 r ∈ [4.00, 5.38], theta: 128° → 13°）與二樓環形藏書迴廊（y = 3.95）
  // =========================================================================
  const buildStairsAndSecondFloor = () => {
    // 3a. 二樓環形藏書迴廊主段（theta ∈ [-180°, 13°] ∪ [128°, 180°]，寬 1.75m，r ∈ [3.65, 5.40]）
    // 以單一連續跨度 theta ∈ [128°, 373°]（= 13° + 360°）繪製完整主段無接縫！
    const mainSlabGeo = trackGeo(
      createAnnularSlabGeometry(FLOOR2_MAIN_R_IN, FLOOR2_MAIN_R_OUT, STAIR_THETA_START, STAIR_THETA_END + TAU, 0.24, 52)
    )
    const mainSlab = new Mesh(mainSlabGeo, matFloorPlank)
    mainSlab.position.y = FLOOR2_LOCAL_Y
    interiorStructuralGroup.add(mainSlab)

    // 3b. 南側懸挑星辰觀景棧橋（theta ∈ [3°, 142°]，內緣嚴格沿 floor2InnerRailRadiusAt - 0.06 平滑過渡銜接主段，讓二樓可 360° 繞行一圈！）
    const southBridgeGeo = trackGeo(
      createAnnularSlabGeometry(
        (a) => floor2InnerRailRadiusAt(a) - 0.06,
        FLOOR2_BRIDGE_R_OUT,
        FLOOR2_EAST_TRANS_START,
        FLOOR2_WEST_TRANS_END,
        0.22,
        30
      )
    )
    const southBridge = new Mesh(southBridgeGeo, matFloorPlank)
    southBridge.position.y = FLOOR2_LOCAL_Y
    interiorStructuralGroup.add(southBridge)

    // 二樓樓板底部 6 根支撐雕花木柱（貼近樓板內緣，避開大廳中心行走區與大門；同步註冊圓柱碰撞）
    const colGeo = trackGeo(new CylinderGeometry(0.14, 0.17, FLOOR2_LOCAL_Y - 0.18, 12))
    for (const a of SUPPORT_COL_ANGLES) {
      const cx = Math.cos(a) * SUPPORT_COL_R_POS
      const cz = Math.sin(a) * SUPPORT_COL_R_POS
      const col = new Mesh(colGeo, matWalnut)
      col.position.set(cx, (FLOOR2_LOCAL_Y - 0.18) * 0.5, cz)
      interiorStructuralGroup.add(col)
      cylinderObstacles.push({
        x: cx,
        z: cz,
        radius: SUPPORT_COL_COLLISION_R,
        minY: -0.2,
        maxY: FLOOR2_LOCAL_Y,
      })
    }

    // 3c. 二樓內圈典雅胡桃木欄杆與發光星燈柱（與 resolveCollision 共用常數與 floor2InnerRailRadiusAt，100% 零縫隙）
    const balusterGeo = trackGeo(new CylinderGeometry(0.036, 0.044, 0.96, 8))
    const lampPostGeo = trackGeo(new CylinderGeometry(0.06, 0.075, 1.38, 8))
    const lampOrbGeo = trackGeo(new SphereGeometry(0.125, 14, 10))

    const buildArcRailing = (
      rOrFn: number | ((a: number) => number),
      a0: number,
      a1: number,
      count: number,
      withLamps: boolean,
      closed = false
    ) => {
      const pts: Vector3[] = []
      const endIdx = closed ? count - 1 : count
      for (let i = 0; i <= endIdx; i++) {
        const a = lerp(a0, a1, i / count)
        const r = typeof rOrFn === 'function' ? rOrFn(a) : rOrFn
        const px = Math.cos(a) * r
        const pz = Math.sin(a) * r
        pts.push(new Vector3(px, FLOOR2_LOCAL_Y + 0.94, pz))
        if (withLamps && i % 5 === 0) {
          const lp = new Mesh(lampPostGeo, matWalnut)
          lp.position.set(px, FLOOR2_LOCAL_Y + 0.68, pz)
          interiorStructuralGroup.add(lp)
          const orb = new Mesh(lampOrbGeo, i % 10 === 0 ? matCrystalCyan : matCrystalViolet)
          orb.position.set(px, FLOOR2_LOCAL_Y + 1.44, pz)
          interiorStructuralGroup.add(orb)
        } else {
          const bal = new Mesh(balusterGeo, matWalnut)
          bal.position.set(px, FLOOR2_LOCAL_Y + 0.48, pz)
          interiorStructuralGroup.add(bal)
        }
      }
      const railTube = trackGeo(
        new TubeGeometry(new CatmullRomCurve3(pts, closed), Math.max(12, count * 2), 0.052, 7, closed)
      )
      interiorStructuralGroup.add(new Mesh(railTube, matWalnut))
    }

    // 二樓完整 360° 連續閉合內圈欄杆（主段 r = 3.71m、南側棧橋 r = 2.71m，於 3°..13° 與 128°..142° 平滑過渡）
    buildArcRailing(floor2InnerRailRadiusAt, 0, TAU, 54, true, true)
    // 棧橋靠樓梯井外側欄杆（起於 BRIDGE_WELL_RAIL_START = 19° 避開 13° 上下梯轉角口，止於 BRIDGE_WELL_RAIL_END = 128°）
    buildArcRailing(BRIDGE_WELL_RAIL_R, BRIDGE_WELL_RAIL_START, BRIDGE_WELL_RAIL_END, 16, false)

    // 二樓 128° 樓梯井北端封口護欄（起於 BRIDGE_WELL_RAIL_R 接外側欄杆端點，止於 FLOOR2_MAIN_R_OUT）
    const sealPts = [
      new Vector3(Math.cos(STAIR_WELL_SEAL_THETA) * BRIDGE_WELL_RAIL_R, FLOOR2_LOCAL_Y + 0.94, Math.sin(STAIR_WELL_SEAL_THETA) * BRIDGE_WELL_RAIL_R),
      new Vector3(Math.cos(STAIR_WELL_SEAL_THETA) * FLOOR2_MAIN_R_OUT, FLOOR2_LOCAL_Y + 0.94, Math.sin(STAIR_WELL_SEAL_THETA) * FLOOR2_MAIN_R_OUT),
    ]
    interiorStructuralGroup.add(new Mesh(trackGeo(new TubeGeometry(new CatmullRomCurve3(sealPts), 4, 0.05, 6, false)), matWalnut))
    for (let k = 1; k <= 3; k++) {
      const rr = lerp(BRIDGE_WELL_RAIL_R, FLOOR2_MAIN_R_OUT, k / 4)
      const bal = new Mesh(balusterGeo, matWalnut)
      bal.position.set(Math.cos(STAIR_WELL_SEAL_THETA) * rr, FLOOR2_LOCAL_Y + 0.48, Math.sin(STAIR_WELL_SEAL_THETA) * rr)
      interiorStructuralGroup.add(bal)
    }

    // 3d. 弧形旋轉橡木樓梯（26 階寬實台階、斜樑與完整內側雕花木欄杆）
    const stairRWidth = STAIR_R_OUT - STAIR_R_IN // 1.38 m
    const stairRMid = (STAIR_R_IN + STAIR_R_OUT) * 0.5 // 4.69 m
    const dTheta = STAIR_SPAN / STAIR_STEPS
    const treadDepth = stairRMid * dTheta * 1.18 // 微重疊消縫
    const treadGeo = trackGeo(new RoundedBoxGeometry(stairRWidth, 0.12, treadDepth, 2, 0.015))
    const treadInst = trackInst(new InstancedMesh(treadGeo, matWalnut, STAIR_STEPS))
    const m4 = new Matrix4()
    const q = new Quaternion()
    const vPos = new Vector3()
    const vScl = new Vector3(1, 1, 1)

    const stairHandrailPts: Vector3[] = []
    const stairStringerPts: Vector3[] = []
    for (let i = 0; i < STAIR_STEPS; i++) {
      const u = (i + 0.5) / STAIR_STEPS
      const a = STAIR_THETA_START - u * STAIR_SPAN
      const sy = u * FLOOR2_LOCAL_Y
      vPos.set(Math.cos(a) * stairRMid, sy - 0.055, Math.sin(a) * stairRMid)
      // 讓 Box 的 X 軸對齊徑向 (cos a, sin a)
      q.setFromAxisAngle(new Vector3(0, 1, 0), -a)
      m4.compose(vPos, q, vScl)
      treadInst.setMatrixAt(i, m4)

      const rInPos = STAIR_R_IN + 0.05
      stairHandrailPts.push(new Vector3(Math.cos(a) * rInPos, sy + 0.92, Math.sin(a) * rInPos))
      stairStringerPts.push(new Vector3(Math.cos(a) * stairRMid, sy - 0.18, Math.sin(a) * stairRMid))

      if (i % 2 === 0 || i === STAIR_STEPS - 1) {
        const post = new Mesh(balusterGeo, matWalnut)
        post.position.set(Math.cos(a) * rInPos, sy + 0.45, Math.sin(a) * rInPos)
        interiorStructuralGroup.add(post)
      }
    }
    treadInst.instanceMatrix.needsUpdate = true
    interiorStructuralGroup.add(treadInst)

    const handrailGeo = trackGeo(new TubeGeometry(new CatmullRomCurve3(stairHandrailPts), 36, 0.052, 7, false))
    interiorStructuralGroup.add(new Mesh(handrailGeo, matWalnut))
    const stringerTubeGeo = trackGeo(new TubeGeometry(new CatmullRomCurve3(stairStringerPts), 36, 0.14, 7, false))
    interiorStructuralGroup.add(new Mesh(stringerTubeGeo, matDarkOak))
  }

  // =========================================================================
  // 4. 一樓星辰大廳陳設：巨型魔法陣、大魔法師漢斯講台與立體 NPC、12 座環牆書櫃、4 張研究桌、空中星象儀與 8 本浮空魔法書
  // =========================================================================
  const arcaneRingMesh = new Mesh(trackGeo(new PlaneGeometry(6.55, 6.55)), matArcaneRing)
  const grendelPivot = new Group()
  grendelPivot.name = 'npc_grendel_pivot'
  const grendelModel = createNpc3DModel('grendel', { height: 1.85 })
  const nameplateMesh = new Mesh(trackGeo(new PlaneGeometry(1.38, 0.30)), matNameplate)
  nameplateMesh.name = 'npc_grendel_nameplate'
  const chandelierGroup = new Group()
  chandelierGroup.name = 'library_armillary_chandelier'
  const armillaryRingA = new Group()
  const armillaryRingB = new Group()
  const armillaryRingC = new Group()

  interface FloatingBookEntry {
    pivot: Group
    leftWing: Group
    rightWing: Group
    orbitR: number
    baseY: number
    baseAngle: number
    speed: number
    bobPhase: number
  }
  const floatingBooks: FloatingBookEntry[] = []

  // 供碰撞系統使用的家具與支撐柱障礙列表（一二樓書櫃、研究桌、漢斯書案、天文望遠鏡與一樓 6 根支撐柱）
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
  const boxObstacles: BoxObstacle[] = []
  const cylinderObstacles: CylinderObstacle[] = []

  const buildInteriorContent = () => {
    // 4a. 正中央巨型 `library-magic-circle.webp` 圓形魔法陣地毯（半徑 3.15m）＋緩轉青金星紋光環
    const carpetGeo = trackGeo(new CircleGeometry(3.15, 64))
    const carpetMesh = new Mesh(carpetGeo, matMagicCarpet)
    carpetMesh.rotation.x = -PI / 2
    carpetMesh.position.y = 0.014
    interiorStructuralGroup.add(carpetMesh)

    const carpetRimGeo = trackGeo(new RingGeometry(3.145, 3.27, 64))
    const carpetRim = new Mesh(carpetRimGeo, matBrassStatic)
    carpetRim.rotation.x = -PI / 2
    carpetRim.position.y = 0.020
    interiorStructuralGroup.add(carpetRim)

    arcaneRingMesh.rotation.x = -PI / 2
    arcaneRingMesh.position.y = 0.028
    interiorDetailGroup.add(arcaneRingMesh)

    // 4b. 大廳正東側（局部 x = +3.35, z = 0）— 大魔法師・漢斯坐鎮講台＋大魔導師書案＋名牌
    const daisGroup = new Group()
    daisGroup.position.set(DAIS_X, 0, DAIS_Z)

    // 弧形抬升 2 階實木法師講台（第 1 階高 0.14m、第 2 階高 0.28m）
    const step1 = new Mesh(trackGeo(new CylinderGeometry(DAIS_R + 0.34, DAIS_R + 0.40, 0.14, 32)), matDarkOak)
    step1.position.y = 0.07
    daisGroup.add(step1)
    const step2 = new Mesh(trackGeo(new CylinderGeometry(DAIS_R, DAIS_R + 0.05, 0.14, 32)), matWalnut)
    step2.position.y = 0.21
    daisGroup.add(step2)
    // 講台深紅絨毯鋪飾與金邊
    const daisCarpet = new Mesh(trackGeo(new CircleGeometry(DAIS_R - 0.12, 32)), matRedVelvet)
    daisCarpet.rotation.x = -PI / 2
    daisCarpet.position.y = DAIS_H + 0.008
    daisGroup.add(daisCarpet)
    const daisBrassRim = new Mesh(trackGeo(new TorusGeometry(DAIS_R - 0.02, 0.026, 8, 40)), matBrassStatic)
    daisBrassRim.rotation.x = PI / 2
    daisBrassRim.position.y = DAIS_H + 0.01
    daisGroup.add(daisBrassRim)

    // 華麗雕花大魔導師書案（置於講台稍偏東側 lx = +0.58，留出講台前方寬敞空間讓漢斯站在書案前迎客！）
    const deskX = 0.58
    const deskGroup = new Group()
    deskGroup.name = 'library_grendel_desk'
    deskGroup.position.set(deskX, DAIS_H, 0)
    const deskBody = new Mesh(trackGeo(new RoundedBoxGeometry(0.82, 0.88, 1.92, 2, 0.03)), matWalnut)
    deskBody.position.y = 0.44
    deskGroup.add(deskBody)
    const deskTop = new Mesh(trackGeo(new RoundedBoxGeometry(0.96, 0.10, 2.12, 2, 0.025)), matDarkOak)
    deskTop.position.y = 0.90
    deskGroup.add(deskTop)
    // 書案正面金飾線板
    const deskTrim = new Mesh(trackGeo(new BoxGeometry(0.04, 0.56, 1.62)), matBrassStatic)
    deskTrim.position.set(-0.42, 0.46, 0)
    deskGroup.add(deskTrim)

    // 書案陳設：超大發光預言古書、水晶球、羽毛筆墨水瓶、沙漏、兩支發光燭台
    const prophecyStand = new Mesh(trackGeo(new BoxGeometry(0.42, 0.12, 0.62)), matWalnut)
    prophecyStand.position.set(-0.04, 1.00, 0)
    prophecyStand.rotation.z = 0.24
    deskGroup.add(prophecyStand)
    for (const s of [-1, 1]) {
      const page = new Mesh(trackGeo(new BoxGeometry(0.36, 0.035, 0.28)), matParchmentGlow)
      page.position.set(-0.05, 1.08, s * 0.15)
      page.rotation.z = 0.24
      page.rotation.x = -s * 0.16
      deskGroup.add(page)
    }
    // 占卜水晶球
    const crystalBase = new Mesh(trackGeo(new CylinderGeometry(0.11, 0.16, 0.14, 12)), matBrassDynamic)
    crystalBase.position.set(-0.08, 1.02, -0.62)
    deskGroup.add(crystalBase)
    const crystalBall = new Mesh(trackGeo(new SphereGeometry(0.17, 16, 14)), matCrystalCyan)
    crystalBall.position.set(-0.08, 1.24, -0.62)
    deskGroup.add(crystalBall)
    // 黃銅沙漏
    const hgPos = new Vector3(-0.06, 1.06, 0.62)
    for (const dy of [-0.10, 0.10]) {
      const cap = new Mesh(trackGeo(new CylinderGeometry(0.09, 0.09, 0.03, 10)), matBrassStatic)
      cap.position.set(hgPos.x, hgPos.y + dy, hgPos.z)
      deskGroup.add(cap)
    }
    const hgTop = new Mesh(trackGeo(new ConeGeometry(0.07, 0.11, 10)), matWindowAmber)
    hgTop.position.set(hgPos.x, hgPos.y + 0.04, hgPos.z)
    hgTop.rotation.x = PI
    deskGroup.add(hgTop)
    const hgBot = new Mesh(trackGeo(new ConeGeometry(0.07, 0.11, 10)), matWindowAmber)
    hgBot.position.set(hgPos.x, hgPos.y - 0.04, hgPos.z)
    deskGroup.add(hgBot)
    // 羽毛筆與墨水瓶
    const inkwell = new Mesh(trackGeo(new CylinderGeometry(0.045, 0.055, 0.08, 8)), matCrystalViolet)
    inkwell.position.set(-0.22, 0.99, 0.34)
    deskGroup.add(inkwell)
    const quill = new Mesh(trackGeo(new ConeGeometry(0.025, 0.34, 6)), matParchmentGlow)
    quill.position.set(-0.22, 1.15, 0.37)
    quill.rotation.x = 0.38
    quill.rotation.z = -0.22
    deskGroup.add(quill)
    // 書案兩端發光燭台
    for (const cz of [-0.88, 0.88]) {
      const holder = new Mesh(trackGeo(new CylinderGeometry(0.05, 0.09, 0.28, 10)), matBrassStatic)
      holder.position.set(0.18, 1.09, cz)
      deskGroup.add(holder)
      const candle = new Mesh(trackGeo(new CylinderGeometry(0.035, 0.038, 0.22, 8)), matParchmentGlow)
      candle.position.set(0.18, 1.32, cz)
      deskGroup.add(candle)
      const flame = new Mesh(trackGeo(new SphereGeometry(0.045, 8, 6)), matLanternGlow)
      flame.scale.set(0.8, 1.45, 0.8)
      flame.position.set(0.18, 1.47, cz)
      deskGroup.add(flame)
    }
    daisGroup.add(deskGroup)

    // 漢斯腳底貼齊講台，模型正面由 +Z 轉向西門 -X。
    grendelPivot.position.set(DAIS_X - 0.56, DAIS_H, DAIS_Z)
    grendelPivot.rotation.y = -PI / 2
    grendelPivot.add(grendelModel.group)

    // 圓心的黑色向外緣漸隱，影盤高於紅毯 4 mm。
    const shadowGeo = trackGeo(new CircleGeometry(0.43, 32))
    const shadowColors = new Float32BufferAttribute(new Float32Array(shadowGeo.attributes.position.count * 4), 4)
    shadowColors.setW(0, 0.55)
    shadowGeo.setAttribute('color', shadowColors)
    const shadow = new Mesh(shadowGeo, trackMat(new MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false,
    })))
    shadow.rotation.x = -PI / 2
    shadow.scale.y = 0.76
    shadow.position.y = 0.012
    shadow.userData.noShadow = shadow.userData.noAo = true
    grendelPivot.add(shadow)

    // 頭頂經典楓之谷 Canvas 透明名牌「大魔法師 漢斯」
    nameplateMesh.position.y = grendelModel.headTopY + 0.24
    grendelPivot.add(nameplateMesh)

    interiorDetailGroup.add(daisGroup)
    interiorDetailGroup.add(grendelPivot)

    // 講台與書案碰撞障礙（允許玩家踏上講台前沿近距離與漢斯對話，但阻擋穿過漢斯本人與大書案）
    boxObstacles.push({
      x: DAIS_X + 0.25,
      z: DAIS_Z,
      halfW: 0.92,
      halfD: 1.12,
      rotY: 0,
      minY: -0.2,
      maxY: 2.6,
    })

    // 4c. 一樓環牆 8 座超高立體胡桃木大書櫃（嚴格避開西向大門 180°、6 扇尖拱花窗與南側 13°..128° 螺旋樓梯，零重疊穿模）
    const shelfAngles: readonly number[] = [
      -159 * DEG, -124 * DEG, -106 * DEG, -72 * DEG, -56 * DEG, -20 * DEG,
      -4 * DEG, 159 * DEG,
    ]
    const shelfH = 3.55
    const shelfW = 1.48
    const shelfD = 0.44
    const shelfCaseGeo = trackGeo(new RoundedBoxGeometry(shelfW, shelfH, shelfD, 2, 0.02))
    const shelfFaceGeo = trackGeo(new PlaneGeometry(shelfW - 0.14, shelfH - 0.28))
    const shelfCorniceGeo = trackGeo(new BoxGeometry(shelfW + 0.16, 0.14, shelfD + 0.14))
    const shelfPillarGeo = trackGeo(new BoxGeometry(0.10, shelfH, shelfD + 0.06))

    shelfAngles.forEach((ang, idx) => {
      const sg = new Group()
      const rPos = INNER_R - 0.26
      const bx = Math.cos(ang) * rPos
      const bz = Math.sin(ang) * rPos
      const rotY = Math.atan2(-Math.cos(ang), -Math.sin(ang))
      sg.position.set(bx, 0, bz)
      // 讓書櫃正面 (+Z) 指向圓心 (-cos a, -sin a)
      sg.rotation.y = rotY

      const box = new Mesh(shelfCaseGeo, matWalnut)
      box.position.y = shelfH * 0.5
      sg.add(box)

      const face = new Mesh(shelfFaceGeo, matBookshelfLower)
      face.position.set(0, shelfH * 0.5, shelfD * 0.5 + 0.008)
      sg.add(face)

      const cornice = new Mesh(shelfCorniceGeo, matDarkOak)
      cornice.position.y = shelfH + 0.05
      sg.add(cornice)

      for (const sx of [-shelfW * 0.5, shelfW * 0.5]) {
        const pil = new Mesh(shelfPillarGeo, matDarkOak)
        pil.position.set(sx, shelfH * 0.5, 0.02)
        sg.add(pil)
      }

      // 3 把古銅滑動取書長梯（掛於其中 3 座書櫃前，貼緊書櫃不擋通道）
      if (idx === 1 || idx === 5 || idx === 7) {
        const ladderGroup = new Group()
        ladderGroup.position.set(0.28, 0, shelfD * 0.5 + 0.22)
        ladderGroup.rotation.x = -0.14
        const railGeo = trackGeo(new CylinderGeometry(0.024, 0.024, 3.25, 8))
        for (const lx of [-0.20, 0.20]) {
          const rail = new Mesh(railGeo, matBrassStatic)
          rail.position.set(lx, 1.62, 0)
          ladderGroup.add(rail)
        }
        const rungGeo = trackGeo(new CylinderGeometry(0.018, 0.018, 0.42, 6))
        for (let r = 0; r < 9; r++) {
          const rung = new Mesh(rungGeo, matBrassStatic)
          rung.rotation.z = PI / 2
          rung.position.set(0, 0.32 + r * 0.33, 0)
          ladderGroup.add(rung)
        }
        sg.add(ladderGroup)
      }

      interiorDetailGroup.add(sg)

      // 一樓書櫃精準盒狀碰撞（涵蓋一樓高度，不干擾二樓樓板）
      boxObstacles.push({
        x: bx,
        z: bz,
        halfW: shelfW * 0.5,
        halfD: shelfD * 0.5,
        rotY,
        minY: -0.2,
        maxY: shelfH,
      })
    })

    // 4c-2. 南側螺旋樓梯外側弧牆裝飾：貼牆極薄（<= 0.04m，內緣嚴格 > 5.40m 不碰樓梯外緣 5.38m）胡桃木飾條與 4 盞壁掛發光星輝壁燈
    const southTrimR = INNER_R - 0.016 // 5.434 m
    for (const liftY of [0.62, 1.48]) {
      const trimPts: Vector3[] = []
      const trimSegs = 24
      for (let i = 0; i <= trimSegs; i++) {
        const u = i / trimSegs
        const a = lerp(STAIR_THETA_START - 3 * DEG, STAIR_THETA_END + 3 * DEG, u)
        const sy = u * FLOOR2_LOCAL_Y + liftY
        if (sy <= WALL_H - 0.65) {
          trimPts.push(new Vector3(Math.cos(a) * southTrimR, sy, Math.sin(a) * southTrimR))
        }
      }
      if (trimPts.length >= 2) {
        // 管半徑 0.018m → 總厚 0.036m <= 0.05m，最內緣 5.434 - 0.018 = 5.416m > 5.40m
        const trimGeo = trackGeo(new TubeGeometry(new CatmullRomCurve3(trimPts), 28, 0.018, 6, false))
        interiorDetailGroup.add(new Mesh(trimGeo, matWalnut))
      }
    }

    const southWallAccentAngles: readonly number[] = [20 * DEG, 56 * DEG, 72 * DEG, 106 * DEG]
    const wallPilasterGeo = trackGeo(new BoxGeometry(0.14, 3.25, 0.032)) // 厚 0.032m，內緣 5.434 - 0.016 = 5.418m > 5.40m
    const sconcePlateGeo = trackGeo(new BoxGeometry(0.18, 0.36, 0.024))
    const sconceGemGeo = trackGeo(new SphereGeometry(0.085, 14, 10))
    southWallAccentAngles.forEach((ang, idx) => {
      const u = clamp((STAIR_THETA_START - ang) / STAIR_SPAN, 0, 1)
      const stairY = u * FLOOR2_LOCAL_Y
      const rotY = Math.atan2(-Math.cos(ang), -Math.sin(ang))

      const pilaster = new Mesh(wallPilasterGeo, matWalnut)
      pilaster.position.set(Math.cos(ang) * southTrimR, stairY + 1.65, Math.sin(ang) * southTrimR)
      pilaster.rotation.y = rotY
      interiorDetailGroup.add(pilaster)

      // 壁掛發光星輝壁燈（沿徑向壓扁，總凸出厚度 0.038m <= 0.05m，最內緣 5.412m > 5.40m）
      const sconceGroup = new Group()
      sconceGroup.position.set(Math.cos(ang) * (INNER_R - 0.012), stairY + 1.72, Math.sin(ang) * (INNER_R - 0.012))
      sconceGroup.rotation.y = rotY
      sconceGroup.add(new Mesh(sconcePlateGeo, matBrassStatic))
      const gem = new Mesh(sconceGemGeo, idx % 2 === 0 ? matCrystalCyan : matCrystalViolet)
      gem.scale.set(0.68, 1.35, 0.22) // 徑向半厚 0.085 * 0.22 = 0.0187m，中心 z = 0.012 → 內緣 5.438 - 0.0307 = 5.407m > 5.40m
      gem.position.set(0, 0.02, 0.012)
      sconceGroup.add(gem)
      interiorDetailGroup.add(sconceGroup)
    })

    // 4d. 4 張魔導研究閱讀長桌與木椅（設於大廳南北兩側寬敞空域，留出寬敞中央主道與南側旋轉梯入口）
    const tableConfigs: readonly { x: number; z: number; rotY: number }[] = [
      { x: -1.65, z: -2.55, rotY: 0.18 },
      { x: 1.45, z: -2.65, rotY: -0.22 },
      { x: -1.75, z: 2.35, rotY: -0.20 },
      { x: 1.25, z: 2.35, rotY: 0.24 },
    ]
    const tableTopGeo = trackGeo(new RoundedBoxGeometry(1.68, 0.09, 0.88, 2, 0.02))
    const tableLegGeo = trackGeo(new CylinderGeometry(0.05, 0.06, 0.78, 8))
    const chairSeatGeo = trackGeo(new RoundedBoxGeometry(0.42, 0.06, 0.42, 2, 0.015))
    const chairBackGeo = trackGeo(new RoundedBoxGeometry(0.42, 0.46, 0.06, 2, 0.015))
    const chairLegGeo = trackGeo(new CylinderGeometry(0.026, 0.028, 0.45, 6))
    const potionBottleGeo = trackGeo(new SphereGeometry(0.065, 10, 8))
    const potionNeckGeo = trackGeo(new CylinderGeometry(0.024, 0.032, 0.07, 8))
    const scrollGeo = trackGeo(new CylinderGeometry(0.032, 0.032, 0.34, 8))

    tableConfigs.forEach((cfg, idx) => {
      const tg = new Group()
      tg.position.set(cfg.x, 0, cfg.z)
      tg.rotation.y = cfg.rotY

      const top = new Mesh(tableTopGeo, matWalnut)
      top.position.y = 0.78
      tg.add(top)
      for (const lx of [-0.70, 0.70]) {
        for (const lz of [-0.32, 0.32]) {
          const leg = new Mesh(tableLegGeo, matDarkOak)
          leg.position.set(lx, 0.39, lz)
          tg.add(leg)
        }
      }

      // 兩張木椅（放於桌前後兩側）
      for (const cz of [-0.62, 0.62]) {
        const chair = new Group()
        chair.position.set(cz > 0 ? -0.25 : 0.25, 0, cz)
        chair.rotation.y = cz > 0 ? PI : 0
        const seat = new Mesh(chairSeatGeo, matWalnut)
        seat.position.y = 0.45
        chair.add(seat)
        const back = new Mesh(chairBackGeo, matWalnut)
        back.position.set(0, 0.68, -0.18)
        chair.add(back)
        for (const clx of [-0.16, 0.16]) {
          for (const clz of [-0.16, 0.16]) {
            const cleg = new Mesh(chairLegGeo, matDarkOak)
            cleg.position.set(clx, 0.225, clz)
            chair.add(cleg)
          }
        }
        tg.add(chair)
      }

      // 桌上魔導研究物件：成疊魔法書、發光紅/藍/紫藥水試管架、黃銅天球儀、捲軸、琥珀暖光桌燈
      for (let b = 0; b < 3; b++) {
        const bk = new Mesh(trackGeo(new BoxGeometry(0.28, 0.06, 0.21)), matBookCovers[(idx + b) % matBookCovers.length])
        bk.position.set(-0.52, 0.855 + b * 0.062, -0.14)
        bk.rotation.y = b * 0.22
        tg.add(bk)
      }

      // 紅藍紫發光藥水試管架
      const rackBase = new Mesh(trackGeo(new BoxGeometry(0.34, 0.04, 0.12)), matDarkOak)
      rackBase.position.set(0.02, 0.845, -0.20)
      tg.add(rackBase)
      const pMats = [matPotionRed, matPotionBlue, matPotionPurple]
      for (let p = 0; p < 3; p++) {
        const bx = -0.10 + p * 0.10
        const bottle = new Mesh(potionBottleGeo, pMats[p])
        bottle.position.set(bx, 0.92, -0.20)
        tg.add(bottle)
        const neck = new Mesh(potionNeckGeo, matBrassStatic)
        neck.position.set(bx, 1.00, -0.20)
        tg.add(neck)
      }

      // 琥珀暖光桌燈
      const lampBase = new Mesh(trackGeo(new CylinderGeometry(0.07, 0.10, 0.18, 10)), matBrassStatic)
      lampBase.position.set(0.55, 0.91, -0.16)
      tg.add(lampBase)
      const lampShade = new Mesh(trackGeo(new CylinderGeometry(0.09, 0.16, 0.22, 12)), matLanternGlow)
      lampShade.position.set(0.55, 1.12, -0.16)
      tg.add(lampShade)

      // 黃銅天球儀（偶數桌）與展開魔法捲軸（全桌）
      const scroll = new Mesh(scrollGeo, matParchmentGlow)
      scroll.rotation.z = PI / 2
      scroll.rotation.y = 0.35
      scroll.position.set(-0.08, 0.855, 0.22)
      tg.add(scroll)

      if (idx % 2 === 0) {
        const gBase = new Mesh(trackGeo(new CylinderGeometry(0.06, 0.09, 0.12, 8)), matBrassStatic)
        gBase.position.set(0.42, 0.88, 0.20)
        tg.add(gBase)
        const gRing = new Mesh(trackGeo(new TorusGeometry(0.14, 0.015, 8, 18)), matBrassDynamic)
        gRing.position.set(0.42, 1.06, 0.20)
        tg.add(gRing)
        const gCore = new Mesh(trackGeo(new SphereGeometry(0.055, 10, 8)), matCrystalCyan)
        gCore.position.set(0.42, 1.06, 0.20)
        tg.add(gCore)
      }

      interiorDetailGroup.add(tg)

      boxObstacles.push({
        x: cfg.x,
        z: cfg.z,
        halfW: 0.92,
        halfD: 0.56,
        rotY: cfg.rotY,
        minY: -0.2,
        maxY: 1.5,
      })
    })

    // 4e. 二樓環形藏書迴廊陳設：8 座環牆書櫃（含碰撞）、2 張高空星圖研究桌、1 架指向花窗外的黃銅大型天文望遠鏡
    const upperShelfAngles: readonly number[] = [
      -159 * DEG, -124 * DEG, -106 * DEG, -72 * DEG, -56 * DEG, -20 * DEG,
      -4 * DEG, 159 * DEG,
    ]
    const upperShelfH = 2.65
    const upperShelfW = 1.42
    const upperShelfD = 0.40
    const upperShelfCaseGeo = trackGeo(new RoundedBoxGeometry(upperShelfW, upperShelfH, upperShelfD, 2, 0.02))
    const upperShelfFaceGeo = trackGeo(new PlaneGeometry(1.28, upperShelfH - 0.22))
    for (const ang of upperShelfAngles) {
      const sg = new Group()
      const rPos = INNER_R - 0.24
      const bx = Math.cos(ang) * rPos
      const bz = Math.sin(ang) * rPos
      const rotY = Math.atan2(-Math.cos(ang), -Math.sin(ang))
      sg.position.set(bx, FLOOR2_LOCAL_Y, bz)
      sg.rotation.y = rotY
      const box = new Mesh(upperShelfCaseGeo, matWalnut)
      box.position.y = upperShelfH * 0.5
      sg.add(box)
      const face = new Mesh(upperShelfFaceGeo, matBookshelfUpper)
      face.position.set(0, upperShelfH * 0.5, 0.21)
      sg.add(face)
      interiorDetailGroup.add(sg)

      // 二樓書櫃精準盒狀碰撞
      boxObstacles.push({
        x: bx,
        z: bz,
        halfW: upperShelfW * 0.5,
        halfD: upperShelfD * 0.5,
        rotY,
        minY: FLOOR2_LOCAL_Y - 0.3,
        maxY: FLOOR2_LOCAL_Y + upperShelfH,
      })
    }

    // 二樓 2 張高空星圖研究桌（北側偏西與北側偏東，貼靠書櫃留出寬裕迴廊通行道）
    const upperTableAngles = [-130 * DEG, -48 * DEG]
    const smallDeskGeo = trackGeo(new RoundedBoxGeometry(1.22, 0.08, 0.62, 2, 0.02))
    for (const ang of upperTableAngles) {
      const rPos = 4.82
      const ux = Math.cos(ang) * rPos
      const uz = Math.sin(ang) * rPos
      const rotY = Math.atan2(-Math.cos(ang), -Math.sin(ang))
      const ut = new Group()
      ut.position.set(ux, FLOOR2_LOCAL_Y, uz)
      ut.rotation.y = rotY
      const top = new Mesh(smallDeskGeo, matWalnut)
      top.position.y = 0.78
      ut.add(top)
      for (const lx of [-0.48, 0.48]) {
        for (const lz of [-0.22, 0.22]) {
          const leg = new Mesh(tableLegGeo, matDarkOak)
          leg.position.set(lx, 0.39, lz)
          ut.add(leg)
        }
      }
      // 發光星圖羊皮紙＋桌燈
      const chart = new Mesh(trackGeo(new PlaneGeometry(0.74, 0.44)), matParchmentGlow)
      chart.rotation.x = -PI / 2
      chart.position.set(-0.10, 0.826, 0)
      ut.add(chart)
      const lamp = new Mesh(trackGeo(new CylinderGeometry(0.08, 0.13, 0.22, 10)), matLanternGlow)
      lamp.position.set(0.40, 0.96, -0.12)
      ut.add(lamp)
      interiorDetailGroup.add(ut)

      boxObstacles.push({
        x: ux,
        z: uz,
        halfW: 0.62,
        halfD: 0.32,
        rotY,
        minY: FLOOR2_LOCAL_Y - 0.3,
        maxY: FLOOR2_LOCAL_Y + 1.8,
      })
    }

    // 二樓正北花窗旁：1 架指向窗外夜空的黃銅大型天文望遠鏡（貼近花窗，保留寬敞內側通道）
    const scopeGroup = new Group()
    const scopeAng = -90 * DEG
    scopeGroup.position.set(Math.cos(scopeAng) * 4.88, FLOOR2_LOCAL_Y, Math.sin(scopeAng) * 4.88)
    // 三腳架
    const tripodLegGeo = trackGeo(new CylinderGeometry(0.028, 0.036, 1.35, 8))
    for (let k = 0; k < 3; k++) {
      const a = (k * TAU) / 3
      const leg = new Mesh(tripodLegGeo, matWalnut)
      leg.position.set(Math.cos(a) * 0.26, 0.62, Math.sin(a) * 0.26)
      leg.rotation.z = Math.cos(a) * 0.34
      leg.rotation.x = -Math.sin(a) * 0.34
      scopeGroup.add(leg)
    }
    const scopeMount = new Mesh(trackGeo(new CylinderGeometry(0.10, 0.12, 0.20, 12)), matBrassStatic)
    scopeMount.position.y = 1.24
    scopeGroup.add(scopeMount)
    // 仰望花窗外的黃銅主鏡筒（指向 -Z 窗外並上仰 26°）
    const barrelGroup = new Group()
    barrelGroup.position.y = 1.38
    barrelGroup.rotation.x = 0.45
    const mainTube = new Mesh(trackGeo(new CylinderGeometry(0.14, 0.09, 1.65, 16)), matBrassDynamic)
    mainTube.rotation.x = PI / 2
    barrelGroup.add(mainTube)
    const lensRing = new Mesh(trackGeo(new TorusGeometry(0.145, 0.022, 8, 18)), matBrassDynamic)
    lensRing.position.z = -0.82
    barrelGroup.add(lensRing)
    const lensGlass = new Mesh(trackGeo(new CircleGeometry(0.13, 16)), matCrystalCyan)
    lensGlass.position.z = -0.83
    lensGlass.rotation.y = PI
    barrelGroup.add(lensGlass)
    scopeGroup.add(barrelGroup)
    interiorDetailGroup.add(scopeGroup)

    boxObstacles.push({
      x: 0,
      z: -4.88,
      halfW: 0.42,
      halfD: 0.36,
      rotY: 0,
      minY: FLOOR2_LOCAL_Y - 0.3,
      maxY: FLOOR2_LOCAL_Y + 2.0,
    })

    // 4f. 大廳中央高空奇觀（局部 y = 4.3..7.3m，即世界 y = 4.6..7.6m）：巨型黃金渾天星象儀水晶吊燈
    chandelierGroup.position.set(0, 5.75, 0)
    // 懸吊長鏈直連星象穹頂頂點
    const chainRod = new Mesh(trackGeo(new CylinderGeometry(0.055, 0.055, 3.30, 10)), matBrassDynamic)
    chainRod.position.y = 1.65
    chandelierGroup.add(chainRod)

    // 三層同心自轉黃金渾天環
    const ringAGeo = trackGeo(new TorusGeometry(1.75, 0.06, 10, 48))
    armillaryRingA.add(new Mesh(ringAGeo, matBrassDynamic))
    // 外環掛 6 盞溫潤星輝玻璃吊燈
    const chandLampGeo = trackGeo(new SphereGeometry(0.15, 16, 12))
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6
      const lm = new Mesh(chandLampGeo, i % 2 === 0 ? matLanternGlow : matCrystalCyan)
      lm.position.set(Math.cos(a) * 1.75, -0.24, Math.sin(a) * 1.75)
      lm.scale.set(0.92, 1.25, 0.92)
      armillaryRingA.add(lm)
    }
    chandelierGroup.add(armillaryRingA)

    const ringBGeo = trackGeo(new TorusGeometry(1.32, 0.05, 10, 40))
    armillaryRingB.add(new Mesh(ringBGeo, matBrassDynamic))
    armillaryRingB.rotation.x = 0.55
    chandelierGroup.add(armillaryRingB)

    const ringCGeo = trackGeo(new TorusGeometry(0.88, 0.045, 10, 32))
    armillaryRingC.add(new Mesh(ringCGeo, matBrassDynamic))
    armillaryRingC.rotation.z = 0.65
    chandelierGroup.add(armillaryRingC)

    // 星象儀核心發光太陽星晶球（平滑高細分球面）
    const sunCore = new Mesh(trackGeo(new SphereGeometry(0.36, 24, 18)), matLanternGlow)
    chandelierGroup.add(sunCore)
    interiorDetailGroup.add(chandelierGroup)

    // 4g. 8 本展開羽翼般的浮空發光魔法古書（掛載精雕燙金魔導封面＋手抄星象／藥草羊皮紙左右雙頁，嚴禁 triplanar）
    const wingCoverGeo = trackGeo(new BoxGeometry(0.34, 0.028, 0.44))
    const leftPageGeo = trackGeo(new BoxGeometry(0.31, 0.024, 0.40))
    const rightPageGeo = trackGeo(new BoxGeometry(0.31, 0.024, 0.40))
    // 左頁取 texGrimoirePages 左半 [0..0.5]（星象法陣），右頁取右半 [0.5..1]（精靈書法與藥草圖鑑）
    const remapPageHalf = (geo: BufferGeometry, uMin: number, uMax: number) => {
      const uv = geo.getAttribute('uv')
      for (let k = 0; k < uv.count; k++) {
        uv.setX(k, lerp(uMin, uMax, uv.getX(k)))
      }
      uv.needsUpdate = true
    }
    remapPageHalf(leftPageGeo, 0.0, 0.5)
    remapPageHalf(rightPageGeo, 0.5, 1.0)
    const spineGeo = trackGeo(new BoxGeometry(0.06, 0.045, 0.44))

    for (let i = 0; i < 8; i++) {
      const pivot = new Group()
      const coverMat = matBookCovers[i % matBookCovers.length]
      const spine = new Mesh(spineGeo, matBrassDynamic)
      pivot.add(spine)

      const leftWing = new Group()
      const lCov = new Mesh(wingCoverGeo, coverMat)
      lCov.position.set(-0.17, 0, 0)
      const lPag = new Mesh(leftPageGeo, matParchmentGlow)
      lPag.position.set(-0.16, 0.022, 0)
      leftWing.add(lCov, lPag)
      pivot.add(leftWing)

      const rightWing = new Group()
      const rCov = new Mesh(wingCoverGeo, coverMat)
      rCov.position.set(0.17, 0, 0)
      const rPag = new Mesh(rightPageGeo, matParchmentGlow)
      rPag.position.set(0.16, 0.022, 0)
      rightWing.add(rCov, rPag)
      pivot.add(rightWing)

      const orbitR = 2.15 + (i % 3) * 0.48
      const baseY = 4.45 + (i % 4) * 0.52
      const baseAngle = (i * TAU) / 8
      const speed = (i % 2 === 0 ? 1 : -1) * (0.22 + (i % 3) * 0.05)

      pivot.position.set(Math.cos(baseAngle) * orbitR, baseY, Math.sin(baseAngle) * orbitR)
      interiorDetailGroup.add(pivot)

      floatingBooks.push({
        pivot,
        leftWing,
        rightWing,
        orbitR,
        baseY,
        baseAngle,
        speed,
        bobPhase: i * 0.85,
      })
    }
  }

  const interiorLight: InteriorLight = {
    position: root.localToWorld(new Vector3(0, 4.4, 0)),
    color: new Color(0xffcf88), intensity: 0, distance: 18, decay: 1.4,
  }

  // 建構全場景幾何
  buildBridge()
  buildArchitecture()
  buildStairsAndSecondFloor()
  buildInteriorContent()

  // =========================================================================
  // 雙開大門動畫狀態與物理查詢系統
  // =========================================================================
  let doorOpen = 0
  let doorTarget = 0
  let manuallyClosed = false
  let lastPaused = false
  let interiorLightLevel = 0

  const syncDoorRotations = () => {
    const ang = doorOpen * DOOR_OPEN_ANGLE
    // 左門樞軸位於 -Z 側，向室內 (+X) 推開：繞 +Y 逆時針轉 +ang（把原本指向 +Z 的門板轉往 +X）
    leftDoorHinge.rotation.y = ang
    // 右門樞軸位於 +Z 側，向室內 (+X) 推開：繞 +Y 順時針轉 -ang（把原本指向 -Z 的門板轉往 +X）
    rightDoorHinge.rotation.y = -ang
  }

  const worldToLocalXZ = (wx: number, wz: number): { lx: number; lz: number } => ({
    lx: wx - MAGIC_LIBRARY_CENTER.x,
    lz: wz - MAGIC_LIBRARY_CENTER.z,
  })

  const localToWorldXZ = (lx: number, lz: number): { wx: number; wz: number } => ({
    wx: lx + MAGIC_LIBRARY_CENTER.x,
    wz: lz + MAGIC_LIBRARY_CENTER.z,
  })

  const isInside = (wx: number, wz: number): boolean => {
    return Math.hypot(wx - MAGIC_LIBRARY_CENTER.x, wz - MAGIC_LIBRARY_CENTER.z) < INNER_R + 0.05
  }

  const isNearDoor = (wx: number, wz: number, maxDist = 2.40): boolean => {
    const { lx, lz } = worldToLocalXZ(wx, wz)
    return Math.hypot(lx - DOOR_LOCAL_X, lz) <= maxDist
  }

  const isNearTelescope = (wx: number, feetY: number, wz: number, maxDist = 2.25): boolean => {
    const scopeFloorY = MAGIC_LIBRARY_CENTER.y + FLOOR2_LOCAL_Y
    if (feetY < scopeFloorY - 0.85 || feetY > scopeFloorY + 1.8) return false
    const { lx, lz } = worldToLocalXZ(wx, wz)
    return Math.hypot(lx, lz + 4.88) <= maxDist
  }

  const toggleDoor = (immediate = false): boolean => {
    const nextOpen = doorTarget < 0.5
    manuallyClosed = !nextOpen
    doorTarget = nextOpen ? 1 : 0
    if (immediate) {
      doorOpen = doorTarget
      syncDoorRotations()
    }
    return nextOpen
  }

  /**
   * 查詢樓板高度清單（涵蓋：星輝魔導木橋、外圍古木露台、一樓大廳與漢斯講台、南側弧形旋轉木梯、二樓環形藏書迴廊＋南側懸挑觀景棧橋）。
   */
  const getFloorHits = (wx: number, wz: number, _feetY?: number): MagicLibraryFloorHit[] => {
    const hits: MagicLibraryFloorHit[] = []
    const { lx, lz } = worldToLocalXZ(wx, wz)
    const r = Math.hypot(lx, lz)
    const baseY = MAGIC_LIBRARY_CENTER.y // 0.30

    // 1. 寬敞星輝魔導木橋（世界 x ∈ [1.66, 7.15] 略延 0.15m 接縫重疊保無縫）
    if (
      lx >= BRIDGE_LOCAL_START_X - 0.16 &&
      lx <= BRIDGE_LOCAL_END_X + 0.35 &&
      Math.abs(lz) <= BRIDGE_HALF_W + 0.06
    ) {
      hits.push({ y: baseY, eyeOffset: 1.40, kind: 'bridge' })
    }

    // 2. 外圍環形觀景古木露台（r ∈ [INNER_R, DECK_R]）與大門門檻
    if (r >= INNER_R - 0.05 && r <= DECK_R + 0.04) {
      hits.push({ y: baseY, eyeOffset: 1.40, kind: 'bridge' })
    }

    // 3. 一樓超寬敞星辰大廳（r <= INNER_R + 0.05）＋漢斯弧形 2 階講台
    if (r <= INNER_R + 0.05) {
      hits.push({ y: baseY + FLOOR1_LOCAL_Y, eyeOffset: 1.40, kind: 'villageRoom' })
      const dDais = Math.hypot(lx - DAIS_X, lz - DAIS_Z)
      if (dDais <= DAIS_R + 0.38) {
        const daisLift = dDais <= DAIS_R + 0.02 ? DAIS_H : DAIS_H * 0.5
        hits.push({ y: baseY + daisLift, eyeOffset: 1.40, kind: 'villageRoom' })
      }
    }

    // 4. 南側弧形旋轉橡木樓梯（r ∈ [STAIR_R_IN - 0.06, STAIR_R_OUT + 0.08], theta ∈ [10°, 132°] 平滑連續高度）
    const theta = Math.atan2(lz, lx) // (-PI, PI]
    if (
      r >= STAIR_R_IN - 0.06 &&
      r <= STAIR_R_OUT + 0.08 &&
      theta >= STAIR_THETA_END - 5 * DEG &&
      theta <= STAIR_THETA_START + 5 * DEG
    ) {
      const u = clamp((STAIR_THETA_START - theta) / STAIR_SPAN, 0, 1)
      hits.push({
        y: baseY + u * FLOOR2_LOCAL_Y,
        eyeOffset: 1.40,
        kind: 'villageRoom',
      })
    }

    // 5. 二樓環形藏書迴廊（主段 245° + 南側懸挑觀景棧橋含兩端平滑過渡，支援 360° 繞行且於 13° 梯口無縫接續旋轉木梯！）
    const inMainFloor2Angle = theta <= STAIR_THETA_END + 0.5 * DEG || theta >= STAIR_THETA_START - 0.5 * DEG
    const onMainFloor2 = inMainFloor2Angle && r >= FLOOR2_MAIN_R_IN - 0.06 && r <= FLOOR2_MAIN_R_OUT + 0.08
    const onSouthSkyBridge =
      theta >= FLOOR2_EAST_TRANS_START - 2 * DEG &&
      theta <= FLOOR2_WEST_TRANS_END + 2 * DEG &&
      r >= floor2InnerRailRadiusAt(theta) - 0.12 &&
      r <= FLOOR2_BRIDGE_R_OUT + 0.04
    if (onMainFloor2 || onSouthSkyBridge) {
      hits.push({ y: baseY + FLOOR2_LOCAL_Y, eyeOffset: 1.40, kind: 'villageRoom' })
    }

    return hits
  }

  /**
   * 完整 3D 分層碰撞解析：
   * - 星輝魔導橋雙側護欄防誤摔（按 Space 起跳越過欄高時除外）
   * - 露台外圈欄杆保護
   * - 西向正門靠近自動推開＋開關放行
   * - 一樓／二樓環牆碰撞、書桌／講台／望遠鏡防穿模
   * - 旋轉樓梯內側欄杆與樓梯井封口護欄
   * - 二樓內圈欄杆步行保護（airborne === true 時放行跳落一樓！）
   */
  const resolveCollision = (
    prevWx: number,
    prevWz: number,
    nextWx: number,
    nextWz: number,
    feetY: number,
    airborne: boolean,
    playerRadius = 0.28
  ): MagicLibraryCollisionResult => {
    const pr = Math.max(0.12, playerRadius)
    const prev = worldToLocalXZ(prevWx, prevWz)
    const next = worldToLocalXZ(nextWx, nextWz)
    let lx = next.lx
    let lz = next.lz
    let hit = false

    const localFeetY = feetY - MAGIC_LIBRARY_CENTER.y
    const rPrev = Math.hypot(prev.lx, prev.lz)
    const rNextInit = Math.hypot(lx, lz)
    const doorDist = Math.hypot(lx - DOOR_LOCAL_X, lz)
    if (doorDist > 2.6) manuallyClosed = false

    // 快速外包判斷：完全遠離星輝橋與圖書館建築外圍時直接返回
    if (
      lx < BRIDGE_LOCAL_START_X - 1.2 &&
      prev.lx < BRIDGE_LOCAL_START_X - 1.2
    ) {
      return { x: nextWx, z: nextWz, hit: false, inside: false }
    }
    if (rNextInit > DECK_R + 2.5 && rPrev > DECK_R + 2.5 && (lx > BRIDGE_LOCAL_END_X + 1.0 || Math.abs(lz) > BRIDGE_HALF_W + 1.5)) {
      return { x: nextWx, z: nextWz, hit: false, inside: false }
    }

    // 1. 門向內開，室內提前感應，室外維持從橋上靠近時才開門。
    const approaching = lx > DOOR_LOCAL_X
      ? doorDist <= 2.35 && lx < prev.lx
      : doorDist <= 1.75 && lx > prev.lx
    if (!manuallyClosed && approaching && Math.abs(lz) <= 1.15 && Math.abs(localFeetY) < 1) {
      if (doorTarget < 1) {
        doorTarget = 1
        if (lastPaused) {
          doorOpen = 1
          syncDoorRotations()
        }
      }
    } else if (rNextInit > DECK_R + 4.5 && doorTarget > 0) {
      doorTarget = 0
      if (lastPaused) {
        doorOpen = 0
        syncDoorRotations()
      }
    }

    // 2. 星輝魔導木橋雙側護欄碰撞（防誤掉深谷；若位於橋段且未高跳越過欄杆）
    const inBridgeBand =
      (lx >= BRIDGE_LOCAL_START_X - 0.05 && lx <= BRIDGE_LOCAL_END_X + 0.05) ||
      (prev.lx >= BRIDGE_LOCAL_START_X - 0.05 && prev.lx <= BRIDGE_LOCAL_END_X + 0.05)
    if (inBridgeBand && localFeetY >= -0.6 && localFeetY <= 1.2) {
      const bridgeMaxZ = BRIDGE_HALF_W - pr
      if (Math.abs(prev.lz) <= BRIDGE_HALF_W + 0.35 && (!airborne || localFeetY < 0.85)) {
        if (lz > bridgeMaxZ) {
          lz = bridgeMaxZ
          hit = true
        } else if (lz < -bridgeMaxZ) {
          lz = -bridgeMaxZ
          hit = true
        }
      }
    }

    // 3. 全開後門板厚度仍在門洞內，通道兩側各扣除一扇門與玩家半徑。
    const doorPassHalfW = DOOR_LEAF_HINGE_HALF_W - 2 * DOOR_LEAF_HALF_T - pr
    // 玩家已站在開門範圍內時，讓門尖先避開玩家。碰撞線末端往中線的投影為 L cos(a) + t sin(a)。
    if (doorTarget && doorOpen < 1 && Math.abs(lz) <= doorPassHalfW &&
      prev.lx >= DOOR_HINGE_X && prev.lx < DOOR_HINGE_X + DOOR_LEAF_LEN + pr) {
      const space = DOOR_LEAF_HINGE_HALF_W - DOOR_LEAF_HALF_T - pr - Math.abs(lz)
      const angle = Math.atan2(DOOR_LEAF_HALF_T, DOOR_LEAF_LEN)
        + Math.acos(space / Math.hypot(DOOR_LEAF_LEN, DOOR_LEAF_HALF_T))
      const minOpen = Math.max(DOOR_PASS_THRESHOLD, angle / DOOR_OPEN_ANGLE)
      if (doorOpen < minOpen) {
        doorOpen = minOpen
        syncDoorRotations()
      }
    }
    const doorCanPass = !manuallyClosed && doorOpen >= DOOR_PASS_THRESHOLD && localFeetY < DOOR_HEIGHT - 0.35
    const rInnerLimit = INNER_R - pr
    const rOuterLimit = OUTER_R + pr

    const prevInDoorMouth =
      prev.lx < -INNER_R + 0.65 && prev.lx > -OUTER_R - 0.85 && Math.abs(prev.lz) <= doorPassHalfW + 0.14
    // 門板偏向室內，玩家在門洞中關門時依門板中心面判定原來所在側。
    const wasInside = prevInDoorMouth
      ? prev.lx >= DOOR_HINGE_X - DOOR_LEAF_HALF_T
      : rPrev < (INNER_R + OUTER_R) * 0.5

    if (localFeetY >= -0.5 && localFeetY < WALL_H + 1.0) {
      const curR = Math.hypot(lx, lz)
      const inWestDoorAngle = lx < 0 && Math.abs(lz) <= doorPassHalfW

      if (!doorCanPass) {
        // 門未開夠：內外各自嚴格封閉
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
        // 門已開：門洞走廊放行（|lz| <= doorPassHalfW 且 lx < 0），側邊門框柱平滑阻擋
        const inDoorCorridor = lx <= -INNER_R + 0.45 && lx >= -OUTER_R - 0.45 && Math.abs(lz) <= doorPassHalfW
        if (inDoorCorridor) {
          // 走廊內順暢進出
        } else if (prevInDoorMouth && lx <= -INNER_R + 0.45 && lx >= -OUTER_R - 0.45 && Math.abs(lz) < DOOR_HALF_W + 0.45) {
          lz = clamp(lz, -doorPassHalfW, doorPassHalfW)
          hit = true
        } else if (wasInside) {
          if (curR > rInnerLimit && !inWestDoorAngle) {
            const k = rInnerLimit / Math.max(1e-6, curR)
            lx *= k
            lz *= k
            hit = true
          }
        } else {
          if (curR < rOuterLimit && !inWestDoorAngle) {
            const k = rOuterLimit / Math.max(1e-6, curR)
            lx *= k
            lz *= k
            hit = true
          }
        }
      }
    }

    // 3b. 西向開啟中的雙扇門板實體線段（膠囊）碰撞（防止玩家穿過敞開或半開的左右兩扇門板）
    if (doorDist <= 2.6 && localFeetY >= -0.5 && localFeetY < DOOR_HEIGHT) {
      const ang = doorOpen * DOOR_OPEN_ANGLE
      const sinA = Math.sin(ang)
      const cosA = Math.cos(ang)
      // 碰撞線沿門板厚度中心，與門板相對樞軸的偏移一起旋轉。
      const ax = DOOR_HINGE_X - DOOR_LEAF_HALF_T * cosA
      const az = DOOR_LEAF_HINGE_HALF_W - DOOR_LEAF_HALF_T * sinA
      for (const side of [-1, 1]) {
        const leaf = pushOutOfSegment(
          lx, lz, prev.lx, prev.lz, ax, side * az,
          ax + DOOR_LEAF_LEN * sinA, side * (az - DOOR_LEAF_LEN * cosA),
          DOOR_LEAF_HALF_T, pr
        )
        if (leaf.hit) {
          lx = leaf.x
          lz = leaf.z
          hit = true
        }
      }
    }

    // 4. 外圍觀景露台外圈欄杆（僅針對站於露台上之角色，避開西向連橋口）
    const rAfterWall = Math.hypot(lx, lz)
    if (!wasInside && rPrev <= DECK_R + 0.15 && rPrev >= OUTER_R - 0.1 && localFeetY >= -0.5 && localFeetY <= 1.2) {
      const deckLimit = DECK_R - 0.22 - pr
      const atBridgeOpening = lx < 0 && Math.abs(lz) <= BRIDGE_HALF_W - 0.05
      if (!atBridgeOpening && rAfterWall > deckLimit && !airborne) {
        const k = deckLimit / Math.max(1e-6, rAfterWall)
        lx *= k
        lz *= k
        hit = true
      }
    }

    // 5. 旋轉木梯內側護欄保護（當玩家已爬上樓梯 localFeetY ∈ [0.45, FLOOR2_LOCAL_Y - 0.35] 時，防止從內側欄杆滑出墜落）
    const curTheta = Math.atan2(lz, lx)
    const curR = Math.hypot(lx, lz)
    const onStairMidFlight =
      localFeetY >= 0.42 &&
      localFeetY <= FLOOR2_LOCAL_Y - 0.32 &&
      curTheta >= STAIR_THETA_END - 4 * DEG &&
      curTheta <= STAIR_THETA_START + 2 * DEG
    if (onStairMidFlight && !airborne) {
      const stairInnerGuard = STAIR_R_IN + pr
      if (curR < stairInnerGuard && rPrev >= STAIR_R_IN - 0.15) {
        const k = stairInnerGuard / Math.max(1e-6, curR)
        lx *= k
        lz *= k
        hit = true
      }
    }

    // 6. 二樓環形藏書迴廊內圈欄杆與樓梯井雙側護欄（與 3D 幾何共用常數；步行保護不誤摔，airborne === true 時放行安全跳回一樓！）
    const onFloor2Height = localFeetY >= FLOOR2_LOCAL_Y - 0.38
    if (onFloor2Height && !airborne) {
      const r2 = Math.hypot(lx, lz)
      const th2 = Math.atan2(lz, lx)

      // 6a. 內圈欄杆阻擋（與 3D 連續閉合內圈欄杆共用 floor2InnerRailRadiusAt，消除 130° 等轉角穿欄縫隙）
      const innerGuard = floor2InnerRailRadiusAt(th2) + pr
      if (r2 < innerGuard) {
        const k = innerGuard / Math.max(1e-6, r2)
        lx *= k
        lz *= k
        hit = true
      }

      // 6b. 棧橋靠樓梯井外側欄杆（與 3D 實體共用 BRIDGE_WELL_RAIL_R = 3.89m, 角度 [19°, 128°]，消除 19° vs 21° 縫隙且保持 13° 轉角口順暢）
      const r2b = Math.hypot(lx, lz)
      const th2b = Math.atan2(lz, lx)
      if (th2b >= BRIDGE_WELL_RAIL_START && th2b <= BRIDGE_WELL_RAIL_END) {
        if (rPrev < BRIDGE_WELL_RAIL_R) {
          const bridgeOuterGuard = BRIDGE_WELL_RAIL_R - FLOOR2_RAIL_HALF_THICK - pr
          if (r2b > bridgeOuterGuard) {
            const k = bridgeOuterGuard / Math.max(1e-6, r2b)
            lx *= k
            lz *= k
            hit = true
          }
        } else {
          const stairInnerGuard2 = BRIDGE_WELL_RAIL_R + FLOOR2_RAIL_HALF_THICK + pr
          if (r2b < stairInnerGuard2) {
            const k = stairInnerGuard2 / Math.max(1e-6, r2b)
            lx *= k
            lz *= k
            hit = true
          }
        }
      } else {
        // 19° 端柱圓柱圓頭防斜切擦穿
        const endPostRes = pushOutOfCircle(
          lx,
          lz,
          Math.cos(BRIDGE_WELL_RAIL_START) * BRIDGE_WELL_RAIL_R,
          Math.sin(BRIDGE_WELL_RAIL_START) * BRIDGE_WELL_RAIL_R,
          FLOOR2_RAIL_HALF_THICK,
          pr
        )
        if (endPostRes.hit) {
          lx = endPostRes.x
          lz = endPostRes.z
          hit = true
        }
      }

      // 6c. 128° 樓梯井北端封口護欄（與 3D 實體共用起終點線段，防從二樓西南主段直接踏空進樓梯井）
      const sealCos = Math.cos(STAIR_WELL_SEAL_THETA)
      const sealSin = Math.sin(STAIR_WELL_SEAL_THETA)
      const sealRes = pushOutOfSegment(
        lx,
        lz,
        prev.lx,
        prev.lz,
        sealCos * BRIDGE_WELL_RAIL_R,
        sealSin * BRIDGE_WELL_RAIL_R,
        sealCos * FLOOR2_MAIN_R_OUT,
        sealSin * FLOOR2_MAIN_R_OUT,
        FLOOR2_RAIL_HALF_THICK,
        pr
      )
      if (sealRes.hit) {
        lx = sealRes.x
        lz = sealRes.z
        hit = true
      }
    }

    // 7. 室內家具（一二樓 16 座書櫃、閱讀桌、漢斯書案、二樓星圖桌、天文望遠鏡）與一樓 6 根支撐柱防穿模碰撞（2 輪收斂防相鄰家具互擠）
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
        if (localFeetY < cy.minY || localFeetY >= cy.maxY - 0.18) continue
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

    // 二次確保室內外圓牆與二樓內圈欄杆不被家具擠出穿牆或誤摔
    if (wasInside && localFeetY >= -0.5 && localFeetY < WALL_H + 1.0) {
      const rFinal = Math.hypot(lx, lz)
      const allowWestExit = doorCanPass && lx < 0 && Math.abs(lz) <= doorPassHalfW
      if (rFinal > rInnerLimit && !allowWestExit) {
        const k = rInnerLimit / Math.max(1e-6, rFinal)
        lx *= k
        lz *= k
        hit = true
      }
    }
    if (onFloor2Height && !airborne) {
      const r2Final = Math.hypot(lx, lz)
      const th2Final = Math.atan2(lz, lx)
      const innerGuardFinal = floor2InnerRailRadiusAt(th2Final) + pr
      if (r2Final < innerGuardFinal) {
        const k = innerGuardFinal / Math.max(1e-6, r2Final)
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
  // 每幀更新動畫與 LOD／燈光控制
  // =========================================================================
  const update = (
    t: number,
    dt: number,
    paused: boolean,
    night: boolean,
    dusk: number,
    cameraPos?: MagicLibraryCameraPos
  ): void => {
    if (disposed) return
    lastPaused = paused

    const camDist = cameraPos
      ? Math.hypot(
          cameraPos.x - MAGIC_LIBRARY_CENTER.x,
          cameraPos.y - (MAGIC_LIBRARY_CENTER.y + 3.0),
          cameraPos.z - MAGIC_LIBRARY_CENTER.z
        )
      : 0
    const showDetails = !cameraPos || camDist <= INTERIOR_DETAIL_HIDE_DIST
    interiorDetailGroup.visible = showDetails
    const safeDt = clamp(Number.isFinite(dt) && dt > 0 ? dt : 1 / 60, 0.001, 0.1)

    // 1. 雙開門平滑動畫（暫停時立即同步至目標開度）
    if (paused) {
      if (doorOpen !== doorTarget) {
        doorOpen = doorTarget
        syncDoorRotations()
      }
    } else {
      if (doorOpen !== doorTarget) {
        const rate = doorTarget > doorOpen ? 10.0 : 3.6
        doorOpen += (doorTarget - doorOpen) * (1 - Math.exp(-rate * safeDt))
        if (Math.abs(doorTarget - doorOpen) < 0.001) doorOpen = doorTarget
        syncDoorRotations()
      }
    }

    // 2. 入室或貼近大門時，向場景共用暖光提出照明需求。
    const camInRoom =
      cameraPos !== undefined &&
      Math.hypot(cameraPos.x - MAGIC_LIBRARY_CENTER.x, cameraPos.z - MAGIC_LIBRARY_CENTER.z) < INNER_R + 1.4
    const targetLight = camInRoom ? (night ? 3.8 : 2.6) : 0.0
    if (paused) {
      interiorLightLevel = targetLight
    } else {
      interiorLightLevel += (targetLight - interiorLightLevel) * (1 - Math.exp(-6.0 * safeDt))
    }
    interiorLight.intensity = interiorLightLevel > 0.04 ? interiorLightLevel : 0

    // 3. 日夜／黃昏魔導發光調變（花窗、魔力晶石、穹頂壁畫、星紋環）
    const nightWeight = night ? 1.0 : smoothstep(0.15, 0.85, clamp(dusk, 0, 1))
    const pulse = 0.92 + 0.08 * Math.sin(t * 2.1)
    matWindowStained.emissiveIntensity = lerp(0.55, 1.15, nightWeight) * pulse
    matWindowAmber.emissiveIntensity = lerp(0.50, 1.10, nightWeight) * pulse
    matDomeSky.emissiveIntensity = lerp(0.52, 0.88, nightWeight)
    matCrystalCyan.emissiveIntensity = lerp(0.68, 1.15, nightWeight) * (0.94 + 0.06 * Math.sin(t * 3.1))
    matCrystalViolet.emissiveIntensity = lerp(0.64, 1.10, nightWeight) * (0.94 + 0.06 * Math.cos(t * 2.7))
    matVineGlow.emissiveIntensity = lerp(0.45, 0.95, nightWeight)
    matSignFront.emissiveIntensity = lerp(0.22, 0.62, nightWeight)

    // 漢斯以西門為正前方，身體最多轉 0.66 rad，其餘角度由頭部追視。
    if (showDetails) {
      let turn = 0
      let headLookPitch = 0
      if (cameraPos) {
        const dx = cameraPos.x - root.position.x - grendelPivot.position.x
        const dz = cameraPos.z - root.position.z - grendelPivot.position.z
        const dist = Math.hypot(dx, dz)
        if (dist > 0.35 && dist < 8.5) {
          const angle = Math.atan2(dz, -dx)
          const attention = (1 - smoothstep(1.85, PI, Math.abs(angle))) * (1 - smoothstep(7, 8.5, dist))
          turn = clamp(angle, -1.2, 1.2) * attention
          const eyeY = root.position.y + grendelPivot.position.y + grendelModel.headPivot.position.y * grendelModel.group.scale.y
          headLookPitch = Math.atan2(eyeY - cameraPos.y, dist) * attention
        }
      }
      if (!paused) {
        const targetYaw = -PI / 2 + clamp(turn * 0.6, -0.66, 0.66)
        grendelPivot.rotation.y += (targetYaw - grendelPivot.rotation.y) * (1 - Math.exp(-4 * safeDt))
      }
      const headLookYaw = turn - (grendelPivot.rotation.y + PI / 2)
      grendelModel.update(t, safeDt, paused, night, headLookYaw, headLookPitch)
      if (cameraPos) nameplateMesh.lookAt(cameraPos.x, cameraPos.y, cameraPos.z)
      else nameplateMesh.rotation.set(0, 0, 0)
    }

    if (paused) return

    // 4. 屋頂黃金星象儀尖塔緩緩自轉
    spireAstrolabeGroup.rotation.y = t * 0.35

    if (!showDetails) return

    // 5. 中央魔法陣星紋光環緩慢旋轉與呼吸
    arcaneRingMesh.rotation.z = t * 0.16
    matArcaneRing.opacity = lerp(0.40, 0.68, nightWeight) * (0.88 + 0.12 * Math.sin(t * 1.8))

    // 6. 大廳中央巨型黃金渾天星象儀多環獨立自轉
    armillaryRingA.rotation.y = t * 0.24
    armillaryRingB.rotation.y = -t * 0.38
    armillaryRingB.rotation.x = 0.55 + 0.12 * Math.sin(t * 0.45)
    armillaryRingC.rotation.z = 0.65 + t * 0.52
    armillaryRingC.rotation.x = t * 0.31

    // 7. 8 本展開羽翼般的浮空發光魔法古書緩慢盤旋與振翅呼吸
    for (const fb of floatingBooks) {
      const ang = fb.baseAngle + t * fb.speed
      fb.pivot.position.set(
        Math.cos(ang) * fb.orbitR,
        fb.baseY + Math.sin(t * 1.35 + fb.bobPhase) * 0.22,
        Math.sin(ang) * fb.orbitR
      )
      fb.pivot.rotation.y = -ang + (fb.speed > 0 ? 0 : PI)
      fb.pivot.rotation.x = Math.sin(t * 1.1 + fb.bobPhase) * 0.14
      const flap = 0.24 + 0.18 * Math.sin(t * 2.4 + fb.bobPhase)
      fb.leftWing.rotation.z = -flap
      fb.rightWing.rotation.z = flap
    }
  }

  // =========================================================================
  // 100% 自有資源釋放（冪等 0 洩漏，不觸碰外部 pbr 共享材質）
  // =========================================================================
  const dispose = (): void => {
    if (disposed) return
    disposed = true

    interiorLight.intensity = 0

    root.removeFromParent()
    grendelModel.dispose()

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
    interiorLight,
    getFloorHits,
    resolveCollision,
    isNearDoor,
    isNearTelescope,
    isInside,
    toggleDoor,
    update,
    dispose,
  }
}
