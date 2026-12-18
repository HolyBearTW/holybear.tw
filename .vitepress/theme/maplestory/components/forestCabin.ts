import { LOFT_BED, NIGHTSTAND } from './forestLoftLayout'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  BoxGeometry, BufferGeometry, TextureLoader, CircleGeometry, Color, CylinderGeometry, DoubleSide, Euler, ExtrudeGeometry, Float32BufferAttribute, FrontSide,
  InstancedMesh, LatheGeometry, Material, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, RepeatWrapping, Shape, ShapeGeometry,
  SRGBColorSpace, SphereGeometry, TorusGeometry, Texture, Vector2, Vector3, type Side
} from 'three'
import ivyUrl from '../assets/pbr/ivy-wall-drape.webp?url'
import portraitUrl from '../assets/cabin-holybear-portrait.webp?url'
import glenUrl from '../assets/cabin-glen.webp?url'
import woodUrl from '../assets/cabin-wood.webp?url'
import cabin2WoodUrl from '../assets/loft-oak.webp?url'
import carvingUrl from '../assets/loft-carved.webp?url'
import sageUrl from '../assets/loft-sage.webp?url'
import loftRugUrl from '../assets/loft-maple-rug.webp?url'
import cabin2BannerUrl from '../assets/cabin2-banner.webp?url'
import atlasBlanketUrl from '../assets/loft-quilt.webp?url'
import atlasPillowUrl from '../assets/atlas-pillow.webp?url'
import atlasSofaUrl from '../assets/atlas-sofa.webp?url'
import atlasBookshelfUrl from '../assets/loft-library.webp?url'
import atlasFireplaceUrl from '../assets/atlas-fireplace.webp?url'
import atlasRugUrl from '../assets/atlas-rug.webp?url'
import atlasDeskwoodUrl from '../assets/cabin-deskwood-trimmed.webp?url'
import bookGreenUrl from '../assets/atlas2-book-green.webp?url'
import bookRedUrl from '../assets/atlas2-book-red.webp?url'
import bookBlueUrl from '../assets/atlas2-book-blue.webp?url'
import bookPagesUrl from '../assets/atlas2-book-pages.webp?url'
import foliageUrl from '../assets/atlas2-foliage.webp?url'
import leafUrl from '../assets/atlas2-leaf.webp?url'
import potUrl from '../assets/atlas2-pot.webp?url'
import cushionRedUrl from '../assets/atlas2-cushion-red.webp?url'
import lampshadeUrl from '../assets/atlas2-lampshade.webp?url'
import ceramicBlueUrl from '../assets/atlas2-ceramic-blue.webp?url'
import chestFrontUrl from '../assets/atlas2-chest-front.webp?url'
import ceramicTealUrl from '../assets/atlas2-ceramic-teal.webp?url'
import globeUrl from '../assets/atlas2-globe.webp?url'
import knitBlueUrl from '../assets/atlas2-knit-blue.webp?url'
import pillowOrangeUrl from '../assets/atlas2-pillow-orange.webp?url'
import quiltCreamUrl from '../assets/atlas2-quilt-cream.webp?url'
import parchmentMapUrl from '../assets/atlas2-parchment-map.webp?url'
import drawerFrontUrl from '../assets/atlas2-drawer-front.webp?url'
import featherUrl from '../assets/atlas2-feather.webp?url'
import leatherUrl from '../assets/atlas2-leather.webp?url'
import doorUrl from '../assets/atlas3-door.webp?url'
import capSkinUrl from '../assets/atlas3-cap.webp?url'
import curtainUrl from '../assets/atlas3-curtain.webp?url'
import flowerboxUrl from '../assets/atlas3-flowerbox.webp?url'
import porchPlankUrl from '../assets/atlas3-porch-plank.webp?url'
import birdhouseUrl from '../assets/atlas3-birdhouse.webp?url'
import barrelUrl from '../assets/atlas3-barrel.webp?url'
import crateUrl from '../assets/atlas3-crate.webp?url'
import mailboxUrl from '../assets/atlas3-mailbox.webp?url'
import signUrl from '../assets/atlas3-sign.webp?url'
import capSpotUrl from '../assets/atlas3-cap-spot.webp?url'
import gillUrl from '../assets/atlas3-gill.webp?url'
import chimneyStoneUrl from '../assets/atlas3-chimney-stone.webp?url'
import shieldUrl from '../assets/atlas3-shield.webp?url'
import clockUrl from '../assets/atlas3-clock.webp?url'
import pennantUrl from '../assets/atlas3-pennant.webp?url'
import chandelierWoodUrl from '../assets/atlas3-chandelier-wood.webp?url'
import umbrellaStandUrl from '../assets/atlas3-umbrella-stand.webp?url'
import umbrellaFabricUrl from '../assets/atlas3-umbrella-fabric.webp?url'
import barkUrl from '../assets/atlas3-bark.webp?url'
import logEndUrl from '../assets/atlas3-log-end.webp?url'
import bookSpineUrl from '../assets/atlas3-book-spine.webp?url'
import fanEnamelUrl from '../assets/atlas3-fan-enamel.webp?url'
import brassUrl from '../assets/atlas3-brass.webp?url'
import type { Put } from './forestScene'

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
  emissiveIntensity?: number
  subsurface?: number
}
type CabinPbrGroup =
  | 'wood' | 'plank' | 'stone' | 'brick' | 'timber' | 'plaster' | 'metal'
  | 'foliage' | 'mushroom' | 'roof' | 'fabric' | 'smoke' | 'emissive'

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
  return new MeshStandardMaterial(params)
}

// 楓之谷經典童話「多層橘菇蘑菇屋」調色盤
const BARK = 0x4b2d26
const DARK_WOOD = 0x5c372a
const WOOD = 0x824c32
const CEDAR = 0x9e5e3b
const HONEY = 0xc98a4f
const CREAM_WALL = 0xf0e3c6
const CREAM_SPOT = 0xf8f0dc
const CREAM_GILL_A = 0xf3e4be
const CAP_ORANGE = 0xe56a2c
const CAP_RED_ORANGE = 0xd95325
const CAP_WARM_RIM = 0xf7e6be
const YELLOW_CAP = 0xf2d44b
const YELLOW_CAP_TIP = 0xe6bd32
const YELLOW_CAP_RIM = 0xf9ec96
const BRASS = 0xe5b856
const LANTERN_GLOW = 0xffe48c
const WARM_BULB = 0xffd578
const STONE_DARK = 0x5d5b59
const STONE_MID = 0x77736e
const STONE_LIGHT = 0x918b84
const MOSS_DARK = 0x3b7444
const MOSS_LIGHT = 0x5b9b4e
const SMOKE = 0xdde8e6
const MAILBOX_RED = 0xc93a40
const SLIME_GREEN = 0x62c96e
const CURTAIN_A = 0xd9844e
const CURTAIN_B = 0xe7a368

// 蘑菇屋核心空間常數（完全對齊 MapleForest.vue 步行區與主吊橋）
const CZ = 5.55
export const CABIN_LAMP = { x: 0, y: 3.19, z: CZ, radius: .53, arms: 8 } as const
const FLOOR_Y = -1.73
const CAP_LIFT = 1.1 // 二樓重建：莖牆延長、傘帽整體上移，給真正二樓淨高
const DEG = Math.PI / 180

const UP_VEC = new Vector3(0, 1, 0)
const TMP_NORMAL = new Vector3()
const TMP_QUAT = new Quaternion()
const TMP_QUAT_YAW = new Quaternion()
const TMP_QUAT_LOCAL = new Quaternion()
const TMP_EULER = new Euler(0, 0, 0, 'XYZ')
const TMP_LOCAL_EULER = new Euler(0, 0, 0, 'XYZ')

type ProfileNode = readonly [r: number, y: number, color: number]
type SlicedNode = { r: number; y: number; color: Color; drdy: number }

// 蘑菇莖外殼 Profile（y 由下往上遞增 → 法線朝外；底部微鼓、頸部略收、奶油米白漸層）
const STEM_OUT: readonly ProfileNode[] = [
  [3.40, -1.80, 0xe4d4b0],
  [3.44, -1.73, 0xeadbb9],
  [3.48, -1.15, 0xf5ecd5],
  [3.44, -0.65, 0xf6eed9],
  [3.38, -0.33, 0xf5ecd5],
  [3.30,  0.15, 0xf2e6cb],
  [3.18,  0.72, 0xede0c2],
  [3.10,  1.05, 0xe9dab8],
  [3.07,  1.48, 0xe8d8b5],
  [3.04,  1.90, 0xe7d6b2],
  [3.02,  2.42, 0xe5d4ae],
]

// 蘑菇莖內殼 Profile（牆厚 0.20m；建構 LatheGeometry 時反轉為 y 遞減 → 法線朝內）
const STEM_IN: readonly ProfileNode[] = [
  [3.20, -1.80, 0xe6d6b4],
  [3.24, -1.73, 0xeadab8],
  [3.28, -1.15, 0xf4e8cc],
  [3.24, -0.65, 0xf5ebd2],
  [3.18, -0.33, 0xf5ecd5],
  [3.10,  0.15, 0xf4e8cc],
  [2.98,  0.72, 0xf2e3c3],
  [2.90,  1.05, 0xf0dfb9],
  [2.87,  1.48, 0xf0dfbf],
  [2.84,  1.90, 0xf0e2c0],
  [2.82,  2.42, 0xeee0ba],
]

// 蘑菇莖 8 段透空開洞切分（phi=0 為 +Z 後圓窗、phi=π 為 -Z 正前大圓拱門；開洞段採 24 細分與曲面填角逐點吻合）
const STEM_SEGMENTS: readonly { startDeg: number; endDeg: number; bands: readonly (readonly [number, number])[]; segs: number }[] = [
  { startDeg: -9.5,  endDeg: 9.5,   bands: [[-1.80, 0.28], [1.16, 2.42]], segs: 24 }, // 1. 後圓窗段
  { startDeg: 9.5,   endDeg: 94.0,  bands: [[-1.80, 2.42]],               segs: 18 }, // 2. 右後實心牆
  { startDeg: 94.0,  endDeg: 122.0, bands: [[-1.80, -0.82], [0.56, 2.42]], segs: 24 }, // 3. 右圓拱窗段
  { startDeg: 122.0, endDeg: 159.4, bands: [[-1.80, 2.42]],               segs: 10 }, // 4. 右前實心牆
  { startDeg: 159.4, endDeg: 200.6, bands: [[1.02, 2.42]],                segs: 24 }, // 5. 正前大圓拱門額
  { startDeg: 200.6, endDeg: 238.0, bands: [[-1.80, 2.42]],               segs: 10 }, // 6. 左前實心牆
  { startDeg: 238.0, endDeg: 266.0, bands: [[-1.80, -0.82], [0.56, 2.42]], segs: 24 }, // 7. 左圓拱窗段
  { startDeg: 266.0, endDeg: 350.5, bands: [[-1.80, 2.42]],               segs: 18 }, // 8. 左後實心牆
]

// 外傘殼 CAP_OUT（下緣保留一圈明亮柔暖奶油邊，向上漸層為鮮橘紅與焦糖橘紅；極點 r=0.002 防暗斑）
const CAP_OUT: readonly ProfileNode[] = ([

  [3.02, 1.28, 0xead7ae],
  [3.52, 1.18, 0xf6e8c6],
  [3.96, 1.12, 0xfbf0d4], // 下緣明亮柔暖奶油邊
  [4.08, 1.17, 0xf6bc5c], // 暖奶油金過渡邊
  [4.14, 1.22, 0xf29335], // 暖金橘
  [4.20, 1.40, 0xee8530], // 最大外徑 8.40m
  [4.12, 1.68, 0xe9742b],
  [3.90, 2.02, 0xe36228], // 鮮橘紅
  [3.52, 2.40, 0xe05d27],
  [2.98, 2.78, 0xd95325],
  [2.28, 3.12, 0xd24a23],
  [1.46, 3.38, 0xcc4522],
  [0.64, 3.53, 0xc94222], // 焦糖橘紅
  [0.002, 3.58, 0xc94222],
] as readonly ProfileNode[]).map(([r, y, c]) => [r, y + CAP_LIFT, c] as const)

// 室內穹頂 CAP_IN（由頂心往下遞減 → 法線朝內下；極點 r=0.002 防退化法線）
const CAP_IN: readonly ProfileNode[] = ([

  [0.002, 3.28, 0xefe0ba],
  [0.34,  3.24, 0xf0e1bc],
  [0.98,  3.09, 0xf1e3bf],
  [1.66,  2.82, 0xf2e4c1],
  [2.20,  2.48, 0xf3e5c3],
  [2.58,  2.12, 0xf4e6c5],
  [2.82,  1.78, 0xf4e7c6],
  [2.90,  1.48, 0xf5e8c8],
  [2.86,  1.28, 0xf5e8c8],
] as readonly ProfileNode[]).map(([r, y, c]) => [r, y + CAP_LIFT, c] as const)

const rand = (n: number) => Math.abs(Math.sin(n * 127.1 + 31.7) * 43758.5453) % 1

/** 局部座標轉世界座標（對應 Three.js rotation.y = yaw：+X → (cos,-sin), +Z → (sin,cos)）。 */
function localToWorld(cx: number, cz: number, yaw: number, lx: number, lz: number): [number, number] {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return [cx + lx * c + lz * s, cz - lx * s + lz * c]
}

/** 依局部座標系放置元件（四元數合成 Q_y(yaw) * Q_local，確保任何角度下 localRx/Ry/Rz 皆為嚴格局部旋轉）。 */
function putLocal(
  put: Put,
  shape: Parameters<Put>[0],
  color: number,
  cx: number,
  cz: number,
  yaw: number,
  lx: number,
  y: number,
  lz: number,
  w: number,
  h: number,
  d: number,
  localRz = 0,
  localRy = 0,
  localRx = 0,
) {
  const [wx, wz] = localToWorld(cx, cz, yaw, lx, lz)
  if (localRx === 0 && localRz === 0) {
    put(shape, color, wx, y, wz, w, h, d, 0, yaw + localRy, 0)
    return
  }
  TMP_QUAT_YAW.setFromAxisAngle(UP_VEC, yaw)
  TMP_LOCAL_EULER.set(localRx, localRy, localRz, 'XYZ')
  TMP_QUAT_LOCAL.setFromEuler(TMP_LOCAL_EULER)
  TMP_QUAT.copy(TMP_QUAT_YAW).multiply(TMP_QUAT_LOCAL)
  TMP_EULER.setFromQuaternion(TMP_QUAT, 'XYZ')
  put(shape, color, wx, y, wz, w, h, d, TMP_EULER.z, TMP_EULER.y, TMP_EULER.x)
}

/** 依兩點世界座標放置圓木斜撐或支柱（與 Three.js XYZ Euler 順序對齊）。 */
function putSegment(
  put: Put,
  color: number,
  x0: number, y0: number, z0: number,
  x1: number, y1: number, z1: number,
  thickness: number,
) {
  const dx = x1 - x0
  const dy = y1 - y0
  const dz = z1 - z0
  const len = Math.hypot(dx, dy, dz)
  if (len < 1e-4) return
  const uy = Math.max(-1, Math.min(1, dy / len))
  const rz = Math.acos(uy)
  const ry = Math.atan2(dz / len, -dx / len)
  put('log', color, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, thickness, len, thickness, rz, ry)
}

/** 將扁球對齊指定世界單位法線（用於傘帽白斑點零浮空貼合）。 */
function putOrientedBall(
  put: Put,
  color: number,
  x: number, y: number, z: number,
  dia: number,
  thickness: number,
  nx: number, ny: number, nz: number,
) {
  TMP_NORMAL.set(nx, ny, nz).normalize()
  TMP_QUAT.setFromUnitVectors(UP_VEC, TMP_NORMAL)
  TMP_EULER.setFromQuaternion(TMP_QUAT, 'XYZ')
  put('ball', color, x, y, z, dia, thickness, dia, TMP_EULER.z, TMP_EULER.y, TMP_EULER.x)
}

/** 懸掛式暖光小提燈（y 為吊鉤起點，往下垂掛）。 */
function putLantern(put: Put, x: number, y: number, z: number, scale = 1, rod = 0.16) {
  put('log', BARK, x, y - rod * 0.5 * scale, z, 0.026 * scale, rod * scale, 0.026 * scale)
  const capY = y - (rod + 0.06) * scale
  put('cone', BRASS, x, capY, z, 0.26 * scale, 0.13 * scale, 0.26 * scale)
  put('glow', LANTERN_GLOW, x, capY - 0.15 * scale, z, 0.19 * scale, 0.24 * scale, 0.19 * scale)
  put('log', BARK, x, capY - 0.29 * scale, z, 0.15 * scale, 0.05 * scale, 0.15 * scale)
  put('ball', BRASS, x, capY - 0.34 * scale, z, 0.06 * scale, 0.06 * scale, 0.06 * scale)
}

/** 可愛迷你橘菇（用於庭院擺飾、床頭夜燈、壁爐架與旗桿尖頂）。 */
function putMiniMushroom(put: Put, x: number, baseY: number, z: number, scale = 1, glowing = false) {
  put('log', CREAM_WALL, x, baseY + 0.11 * scale, z, 0.16 * scale, 0.22 * scale, 0.16 * scale)
  if (glowing) {
    put('glow', 0xffcc66, x, baseY + 0.22 * scale, z, 0.30 * scale, 0.11 * scale, 0.30 * scale)
  } else {
    put('log', CREAM_GILL_A, x, baseY + 0.21 * scale, z, 0.28 * scale, 0.05 * scale, 0.28 * scale)
  }
  put('ball', CAP_ORANGE, x, baseY + 0.28 * scale, z, 0.38 * scale, 0.25 * scale, 0.38 * scale)
  for (let i = 0; i < 3; i++) {
    const a = i * ((Math.PI * 2) / 3) + 0.4
    put('ball', CREAM_SPOT, x + Math.cos(a) * 0.13 * scale, baseY + 0.32 * scale, z + Math.sin(a) * 0.13 * scale, 0.08 * scale, 0.06 * scale, 0.08 * scale)
  }
}

/** 依高度線性查詢單調遞增 Profile 的半徑、色彩與連續斜率 dr/dy。 */
function evalMonotonicProfile(profile: readonly ProfileNode[], y: number): SlicedNode {
  const n = profile.length
  const slopes: number[] = new Array(n)
  for (let i = 0; i < n; i++) {
    const i0 = Math.max(0, i - 1)
    const i1 = Math.min(n - 1, i + 1)
    const dy = profile[i1][1] - profile[i0][1]
    slopes[i] = Math.abs(dy) > 1e-6 ? (profile[i1][0] - profile[i0][0]) / dy : 0
  }
  if (y <= profile[0][1]) {
    return { r: profile[0][0], y: profile[0][1], color: new Color(profile[0][2]), drdy: slopes[0] }
  }
  if (y >= profile[n - 1][1]) {
    return { r: profile[n - 1][0], y: profile[n - 1][1], color: new Color(profile[n - 1][2]), drdy: slopes[n - 1] }
  }
  for (let i = 0; i < n - 1; i++) {
    const y0 = profile[i][1]
    const y1 = profile[i + 1][1]
    if (y >= y0 && y <= y1) {
      const t = (y - y0) / (y1 - y0)
      const r = profile[i][0] + (profile[i + 1][0] - profile[i][0]) * t
      const drdy = slopes[i] + (slopes[i + 1] - slopes[i]) * t
      const color = new Color(profile[i][2]).lerp(new Color(profile[i + 1][2]), t)
      return { r, y, color, drdy }
    }
  }
  return { r: profile[n - 1][0], y, color: new Color(profile[n - 1][2]), drdy: slopes[n - 1] }
}

/** 從遞增蘑菇莖 Profile 精確裁切 [y0, y1] 高度區段。 */
function sliceProfile(profile: readonly ProfileNode[], y0: number, y1: number): SlicedNode[] {
  const out: SlicedNode[] = [evalMonotonicProfile(profile, y0)]
  for (let i = 0; i < profile.length; i++) {
    const py = profile[i][1]
    if (py > y0 + 1e-4 && py < y1 - 1e-4) {
      out.push(evalMonotonicProfile(profile, py))
    }
  }
  out.push(evalMonotonicProfile(profile, y1))
  return out
}

/** 建立單段蘑菇莖 LatheGeometry 並寫入 100% 跨段零接縫解析法線與頂點色。 */
function buildStemSlice(
  profile: readonly ProfileNode[],
  y0: number,
  y1: number,
  phiStart: number,
  phiLength: number,
  segments: number,
  inward: boolean,
): BufferGeometry {
  const sliced = sliceProfile(profile, y0, y1)
  const ordered = inward ? [...sliced].reverse() : sliced
  const pts = ordered.map(p => new Vector2(p.r, p.y))
  const geo = new LatheGeometry(pts, segments, phiStart, phiLength)
  const posCount = geo.attributes.position.count
  const normals = new Float32Array(posCount * 3)
  const colors = new Float32Array(posCount * 3)
  const ringLen = ordered.length
  const sign = inward ? -1 : 1

  for (let i = 0; i <= segments; i++) {
    const phi = phiStart + (i / segments) * phiLength
    const sPhi = Math.sin(phi)
    const cPhi = Math.cos(phi)
    for (let j = 0; j < ringLen; j++) {
      const idx = i * ringLen + j
      const node = ordered[j]
      let nx = sPhi * sign
      let ny = -node.drdy * sign
      let nz = cPhi * sign
      const inv = 1 / Math.hypot(nx, ny, nz)
      nx *= inv
      ny *= inv
      nz *= inv
      normals[idx * 3] = nx
      normals[idx * 3 + 1] = ny
      normals[idx * 3 + 2] = nz
      colors[idx * 3] = node.color.r
      colors[idx * 3 + 1] = node.color.g
      colors[idx * 3 + 2] = node.color.b
    }
  }
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geo
}

/** 查詢指定高度 y 與局部切向位移 lx 處之蘑菇莖內外殼局部徑向位置（供拱框、圓窗框精準包覆收腰牆厚）。 */
function evalWallSpan(y: number, lx: number): { zOut: number; zIn: number; zMid: number } {
  const rOut = evalMonotonicProfile(STEM_OUT, y).r
  const rIn = evalMonotonicProfile(STEM_IN, y).r
  const zOut = Math.sqrt(Math.max(0.01, rOut * rOut - lx * lx))
  const zIn = Math.sqrt(Math.max(0.01, rIn * rIn - lx * lx))
  return { zOut, zIn, zMid: (zOut + zIn) * 0.5 }
}

/** 以不動點迭代求蘑菇莖曲面在偏移角 dphi 處與橢圓拱中心線的交點高度。 */
function solveArchY(profile: readonly ProfileNode[], dphi: number, archStart: number, rx: number, ry: number): number {
  const s = Math.sin(dphi)
  let y = archStart + ry * 0.5
  for (let k = 0; k < 4; k++) {
    const lx = evalMonotonicProfile(profile, y).r * s
    const u = Math.abs(lx) / rx
    y = u >= 1 ? archStart : archStart + ry * Math.sqrt(Math.max(0, 1 - u * u))
  }
  return y
}

/** 以不動點迭代求蘑菇莖曲面在偏移角 dphi 處與圓窗中心圓（上弧或下弧）的交點高度。 */
function solveCircleY(profile: readonly ProfileNode[], dphi: number, rcy: number, radius: number, upper: boolean): number {
  const s = Math.sin(dphi)
  let y = rcy + (upper ? radius * 0.5 : -radius * 0.5)
  for (let k = 0; k < 4; k++) {
    const lx = evalMonotonicProfile(profile, y).r * s
    const u = Math.abs(lx) / radius
    const dy = u >= 1 ? 0 : radius * Math.sqrt(Math.max(0, 1 - u * u))
    y = upper ? rcy + dy : rcy - dy
  }
  return y
}

/**
 * 沿 STEM_OUT / STEM_IN 精確曲面建立開洞弧形填角扇片（spandrel），
 * 直接繼承該高度之奶油漸層頂點色與解析法線，與上下左右實心牆零色差、零接縫、零 Z-fighting。
 */
function buildCurvedSpandrel(
  profile: readonly ProfileNode[],
  phiStart: number,
  phiEnd: number,
  cols: number,
  rows: number,
  yBounds: (phi: number) => readonly [y0: number, y1: number],
  inward: boolean,
  radialOffset = 0,
): BufferGeometry {
  const stride = rows + 1
  const vertCount = (cols + 1) * stride
  const positions = new Float32Array(vertCount * 3)
  const normals = new Float32Array(vertCount * 3)
  const colors = new Float32Array(vertCount * 3)
  const sign = inward ? -1 : 1
  const profileYs = profile.map(p => p[1])

  for (let i = 0; i <= cols; i++) {
    const phi = phiStart + (i / cols) * (phiEnd - phiStart)
    const sPhi = Math.sin(phi)
    const cPhi = Math.cos(phi)
    const [rawY0, rawY1] = yBounds(phi)
    const y0 = Math.min(rawY0, rawY1)
    const y1 = Math.max(rawY0, rawY1)

    // 均分垂直採樣點，並將所跨過的 profile 折點吸附至最近的內部格點，使左右交界嚴格共線
    const ys = new Float32Array(stride)
    for (let j = 0; j <= rows; j++) ys[j] = y0 + (y1 - y0) * (j / rows)
    if (y1 - y0 > 0.02) {
      const used = new Set<number>()
      for (const py of profileYs) {
        if (py <= y0 + 1e-3 || py >= y1 - 1e-3) continue
        let bestJ = -1
        let bestDist = Infinity
        for (let j = 1; j < rows; j++) {
          if (used.has(j)) continue
          const d = Math.abs(ys[j] - py)
          if (d < bestDist) {
            bestDist = d
            bestJ = j
          }
        }
        if (bestJ > 0) {
          ys[bestJ] = py
          used.add(bestJ)
        }
      }
      ys.sort()
    }

    for (let j = 0; j <= rows; j++) {
      const idx = i * stride + j
      const node = evalMonotonicProfile(profile, ys[j])
      const r = node.r + radialOffset
      positions[idx * 3] = r * sPhi
      positions[idx * 3 + 1] = node.y
      positions[idx * 3 + 2] = r * cPhi
      let nx = sPhi * sign
      let ny = -node.drdy * sign
      let nz = cPhi * sign
      const inv = 1 / Math.hypot(nx, ny, nz)
      normals[idx * 3] = nx * inv
      normals[idx * 3 + 1] = ny * inv
      normals[idx * 3 + 2] = nz * inv
      colors[idx * 3] = node.color.r
      colors[idx * 3 + 1] = node.color.g
      colors[idx * 3 + 2] = node.color.b
    }
  }

  const indices: number[] = []
  const pushTri = (i0: number, i1: number, i2: number) => {
    const ax = positions[i0 * 3], ay = positions[i0 * 3 + 1], az = positions[i0 * 3 + 2]
    const bx = positions[i1 * 3] - ax, by = positions[i1 * 3 + 1] - ay, bz = positions[i1 * 3 + 2] - az
    const cx = positions[i2 * 3] - ax, cy = positions[i2 * 3 + 1] - ay, cz = positions[i2 * 3 + 2] - az
    const nx = by * cz - bz * cy
    const ny = bz * cx - bx * cz
    const nz = bx * cy - by * cx
    if (nx * nx + ny * ny + nz * nz > 1e-10) {
      indices.push(i0, i1, i2)
    }
  }

  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const a = i * stride + j
      const b = (i + 1) * stride + j
      const c = (i + 1) * stride + (j + 1)
      const d = i * stride + (j + 1)
      if (inward) {
        pushTri(a, c, b)
        pushTri(a, d, c)
      } else {
        pushTri(a, b, c)
        pushTri(a, c, d)
      }
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  return geo
}

/** 合併多段 indexed BufferGeometry（含 position / normal / color），並立即釋放來源分段幾何。 */
function mergeGeometries(geos: BufferGeometry[]): BufferGeometry {
  let totalVerts = 0
  let totalIdx = 0
  for (const g of geos) {
    totalVerts += g.attributes.position.count
    totalIdx += g.index ? g.index.count : g.attributes.position.count
  }
  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const colors = new Float32Array(totalVerts * 3)
  const indices = new Uint32Array(totalIdx)

  let vOff = 0
  let iOff = 0
  for (const g of geos) {
    const pos = g.attributes.position
    const nor = g.attributes.normal
    const col = g.attributes.color
    const count = pos.count
    for (let k = 0; k < count * 3; k++) {
      positions[vOff * 3 + k] = (pos.array as Float32Array)[k]
      normals[vOff * 3 + k] = (nor.array as Float32Array)[k]
      colors[vOff * 3 + k] = (col.array as Float32Array)[k]
    }
    if (g.index) {
      const src = g.index.array
      for (let k = 0; k < src.length; k++) indices[iOff + k] = src[k] + vOff
      iOff += src.length
    } else {
      for (let k = 0; k < count; k++) indices[iOff + k] = vOff + k
      iOff += count
    }
    vOff += count
    g.dispose()
  }

  const merged = new BufferGeometry()
  merged.setAttribute('position', new Float32BufferAttribute(positions, 3))
  merged.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  merged.setAttribute('color', new Float32BufferAttribute(colors, 3))
  merged.setIndex(Array.from(indices))
  return merged
}

/** 建立整圈平滑旋轉幾何（附頂點漸層色、360° 接縫法線平均與極點法線防暗斑）。 */
function buildSmoothLathe(
  profile: readonly ProfileNode[],
  segments: number,
  poleNormalY: number,
): BufferGeometry {
  const pts = profile.map(([r, y]) => new Vector2(r, y))
  const geo = new LatheGeometry(pts, segments, 0, Math.PI * 2)
  geo.computeVertexNormals()

  const ringLen = profile.length
  const nor = geo.attributes.normal as Float32BufferAttribute
  const posCount = geo.attributes.position.count
  const colors = new Float32Array(posCount * 3)
  const palette = profile.map(([, , hex]) => new Color(hex))

  // 1. 平均 0 與 2π 接縫法線（消除整圈接縫暗線）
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

  // 2. 修正極點法線與寫入頂點色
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

/** 查詢外傘帽上半 dome（從最大半徑 (4.20, 1.40) 至頂心 (0.002, 3.58)）在高度 y 的半徑與外法線。 */
function evalCapDome(y: number, phi: number): { x: number; y: number; z: number; nx: number; ny: number; nz: number } {
  const dome = CAP_OUT.slice(5) // [4.20, 1.40] -> [0.002, 3.58] 單調遞增
  const node = evalMonotonicProfile(dome, y + CAP_LIFT)
  const sPhi = Math.sin(phi)
  const cPhi = Math.cos(phi)
  let nx = sPhi
  let ny = -node.drdy
  let nz = cPhi
  const inv = 1 / Math.hypot(nx, ny, nz)
  nx *= inv
  ny *= inv
  nz *= inv
  return {
    x: node.r * sPhi,
    y: node.y - CAP_LIFT, // CAP_OUT 已含 CAP_LIFT，呼叫端 liftPut 會再加一次，此處先扣回避免雙重上移
    z: CZ + node.r * cPhi,
    nx,
    ny,
    nz,
  }
}

/** 建立並掛載自訂光滑 Mesh（合併外莖、內莖、外傘帽、室內穹頂、草地圓底座、大門成對橘菇旗幟），回傳嚴格 dispose 函式。 */
function addCustomMushroomMeshes(put: Put, parent: Object3D, pbr?: PbrLike): () => void {
  const meshes: Mesh[] = []
  const geos = new Set<BufferGeometry>()
  const mats = new Set<Material>()
  const textures = new Set<Texture>()

  const makeMat = (opts: PbrMatOpts): MeshStandardMaterial => {
    if (pbr) return pbr.create(opts)
    const mat = createFallbackStandard(opts)
    mats.add(mat)
    return mat
  }

  const mount = (
    geo: BufferGeometry,
    mat: Material,
    x: number,
    y: number,
    z: number,
    ry = 0,
    shadowOpts?: { castShadow?: boolean; receiveShadow?: boolean; noShadow?: boolean; noAo?: boolean },
  ) => {
    const mesh = new Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.rotation.y = ry
    mesh.castShadow = shadowOpts?.castShadow ?? false
    mesh.receiveShadow = shadowOpts?.receiveShadow ?? false
    if (shadowOpts?.noShadow) mesh.userData.noShadow = true
    if (shadowOpts?.noAo) mesh.userData.noAo = true
    parent.add(mesh)
    meshes.push(mesh)
    geos.add(geo)
    return mesh
  }

  // 語意拆分外殼與內殼 PBR 材質（0 新增 Draw Call；由 pbr.create 建立者不加入 mats 避免 double-dispose）
  const stemOutMat = makeMat({
    kind: 'plaster-cream',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.88,
    metalness: 0.0,
    normalScale: 0.75,
    tileScale: 0.9,
    albedoStrength: 0.55,
    envMapIntensity: 0.60,
    triplanar: true,
  })
  stemOutMat.shadowSide = DoubleSide

  const capOutMat = makeMat({
    kind: 'mushroom-cap',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.62,
    metalness: 0.0,
    normalScale: 0.65,
    tileScale: 0.65,
    albedoStrength: 0.50,
    envMapIntensity: 0.65,
    subsurface: 0.14,
    triplanar: true,
  })
  capOutMat.shadowSide = DoubleSide

  const stemInMat = makeMat({
    kind: 'plaster-cream',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.88,
    metalness: 0.0,
    normalScale: 0.55,
    tileScale: 0.85,
    albedoStrength: 0.45,
    envMapIntensity: 0.50,
    triplanar: true,
  })

  const capInMat = makeMat({
    kind: 'plaster-cream',
    vertexColors: true,
    side: FrontSide,
    roughness: 0.90,
    metalness: 0.0,
    normalScale: 0.50,
    tileScale: 0.85,
    albedoStrength: 0.40,
    envMapIntensity: 0.45,
    triplanar: true,
  })

  // Recess the rear eave locally. Keep the inner and outer rims close together
  // so a person beside the bed can see sideways through the glass.
  const fitBay = (geo: BufferGeometry, outer: boolean) => {
    const pos = geo.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i)
      if (z < 1.6) continue
      const distance = Math.hypot(pos.getX(i), pos.getY(i) - 2.57)
      const t = Math.max(0, Math.min(1, (1.54 - distance) / .44))
      const inset = (outer ? 2.60 : 2.44) + .06 * (z - 2.8)
      pos.setZ(i, z + (inset - z) * t * t * (3 - 2 * t))
    }
    return geo
  }
  for (const surface of [stemInMat, stemOutMat, capInMat, capOutMat]) {
    const compile = surface.onBeforeCompile
    const cacheKey = surface.customProgramCacheKey()
    surface.customProgramCacheKey = () => cacheKey + '-loft-bay'
    surface.onBeforeCompile = (shader, renderer) => {
      compile.call(surface, shader, renderer)
      shader.vertexShader = 'varying vec3 loftPoint;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nloftPoint = position;')
      shader.fragmentShader = 'varying vec3 loftPoint;\n' + shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        if (loftPoint.z > 0.0 && length(loftPoint.xy - vec2(0., 2.57)) < .93) discard;
        `)
    }
  }

  // 1. 合併 8 段開洞外莖 & 內莖（跨段零接縫解析法線）＋4 處開洞曲面弧形填角扇片（零色差、零透光縫）
  const outSlices: BufferGeometry[] = []
  const inSlices: BufferGeometry[] = []
  for (const seg of STEM_SEGMENTS) {
    const phiStart = seg.startDeg * DEG
    const phiLen = (seg.endDeg - seg.startDeg) * DEG
    for (const [y0, y1] of seg.bands) {
      outSlices.push(buildStemSlice(STEM_OUT, y0, y1, phiStart, phiLen, seg.segs, false))
      inSlices.push(buildStemSlice(STEM_IN, y0, y1, phiStart, phiLen, seg.segs, true))
    }
  }
  // 1a. 左右圓拱窗（phi = 108° / 252°）上拱填角（拱中心線 y_arch -> 矩形洞頂 0.56，並於牆內 8mm 加嵌入 0.02m 遮縫內襯）
  for (const [sDeg, eDeg, cDeg] of [[94.0, 122.0, 108.0], [238.0, 266.0, 252.0]] as const) {
    const p0 = sDeg * DEG
    const p1 = eDeg * DEG
    const pc = cDeg * DEG
    const padPhi = 0.5 * DEG
    outSlices.push(buildCurvedSpandrel(STEM_OUT, p0, p1, 24, 8, phi => [Math.min(0.56, solveArchY(STEM_OUT, phi - pc, 0.10, 0.75, 0.44)), 0.56], false))
    inSlices.push(buildCurvedSpandrel(STEM_IN, p0, p1, 24, 8, phi => [Math.min(0.56, solveArchY(STEM_IN, phi - pc, 0.10, 0.75, 0.44)), 0.56], true))
    outSlices.push(buildCurvedSpandrel(STEM_OUT, p0 - padPhi, p1 + padPhi, 24, 4, phi => [Math.min(0.58, solveArchY(STEM_OUT, phi - pc, 0.10, 0.76, 0.45)), 0.58], false, -0.008))
    inSlices.push(buildCurvedSpandrel(STEM_IN, p0 - padPhi, p1 + padPhi, 24, 4, phi => [Math.min(0.58, solveArchY(STEM_IN, phi - pc, 0.10, 0.76, 0.45)), 0.58], true, 0.008))
  }
  // 1b. 正前大圓拱門（phi = 180°）左右肩拱填角（拱中心線 y_arch -> 門額下緣 1.02，絕不凸入淨寬 [-0.98, 0.98]）
  {
    const p0 = 159.4 * DEG
    const p1 = 200.6 * DEG
    const pc = Math.PI
    const padPhi = 0.5 * DEG
    outSlices.push(buildCurvedSpandrel(STEM_OUT, p0, p1, 24, 8, phi => [Math.min(1.02, solveArchY(STEM_OUT, phi - pc, 0.56, 1.07, 0.54)), 1.02], false))
    inSlices.push(buildCurvedSpandrel(STEM_IN, p0, p1, 24, 8, phi => [Math.min(1.02, solveArchY(STEM_IN, phi - pc, 0.56, 1.07, 0.54)), 1.02], true))
    outSlices.push(buildCurvedSpandrel(STEM_OUT, p0 - padPhi, p1 + padPhi, 24, 4, phi => [Math.min(1.04, solveArchY(STEM_OUT, phi - pc, 0.56, 1.08, 0.55)), 1.04], false, -0.008))
    inSlices.push(buildCurvedSpandrel(STEM_IN, p0 - padPhi, p1 + padPhi, 24, 4, phi => [Math.min(1.04, solveArchY(STEM_IN, phi - pc, 0.56, 1.08, 0.55)), 1.04], true, 0.008))
  }
  // 1c. 正後圓窗（phi = 0°）上下圓弧填角（將矩形洞口 y ∈ [0.28, 1.16] 完整收成圓洞，並附牆內遮縫內襯徹底消除邊界微隙）
  {
    const p0 = -9.5 * DEG
    const p1 = 9.5 * DEG
    const padPhi = 0.5 * DEG
    const rcy = 0.72
    const rrCenter = 0.465
    outSlices.push(buildCurvedSpandrel(STEM_OUT, p0, p1, 24, 8, phi => [Math.min(1.16, solveCircleY(STEM_OUT, phi, rcy, rrCenter, true)), 1.16], false))
    inSlices.push(buildCurvedSpandrel(STEM_IN, p0, p1, 24, 8, phi => [Math.min(1.16, solveCircleY(STEM_IN, phi, rcy, rrCenter, true)), 1.16], true))
    outSlices.push(buildCurvedSpandrel(STEM_OUT, p0, p1, 24, 8, phi => [0.28, Math.max(0.28, solveCircleY(STEM_OUT, phi, rcy, rrCenter, false))], false))
    inSlices.push(buildCurvedSpandrel(STEM_IN, p0, p1, 24, 8, phi => [0.28, Math.max(0.28, solveCircleY(STEM_IN, phi, rcy, rrCenter, false))], true))
    // 牆厚內層遮縫內襯（上片 ±0.008m、下片 ±0.012m 錯層絕不共面，且於圓外兩側跨過 y = 0.72 覆蓋上下交界）
    outSlices.push(buildCurvedSpandrel(STEM_OUT, p0 - padPhi, p1 + padPhi, 24, 4, phi => [Math.min(1.18, Math.max(rcy - 0.015, solveCircleY(STEM_OUT, phi, rcy, rrCenter + 0.01, true)) - (Math.abs(evalMonotonicProfile(STEM_OUT, rcy).r * Math.sin(phi)) >= rrCenter + 0.01 ? 0.015 : 0)), 1.18], false, -0.008))
    inSlices.push(buildCurvedSpandrel(STEM_IN, p0 - padPhi, p1 + padPhi, 24, 4, phi => [Math.min(1.18, Math.max(rcy - 0.015, solveCircleY(STEM_IN, phi, rcy, rrCenter + 0.01, true)) - (Math.abs(evalMonotonicProfile(STEM_IN, rcy).r * Math.sin(phi)) >= rrCenter + 0.01 ? 0.015 : 0)), 1.18], true, 0.008))
    outSlices.push(buildCurvedSpandrel(STEM_OUT, p0 - padPhi, p1 + padPhi, 24, 4, phi => [0.26, Math.max(0.26, Math.min(rcy + 0.015, solveCircleY(STEM_OUT, phi, rcy, rrCenter + 0.01, false)) + (Math.abs(evalMonotonicProfile(STEM_OUT, rcy).r * Math.sin(phi)) >= rrCenter + 0.01 ? 0.015 : 0))], false, -0.012))
    inSlices.push(buildCurvedSpandrel(STEM_IN, p0 - padPhi, p1 + padPhi, 24, 4, phi => [0.26, Math.max(0.26, Math.min(rcy + 0.015, solveCircleY(STEM_IN, phi, rcy, rrCenter + 0.01, false)) + (Math.abs(evalMonotonicProfile(STEM_IN, rcy).r * Math.sin(phi)) >= rrCenter + 0.01 ? 0.015 : 0))], true, 0.012))
  }
  mount(fitBay(mergeGeometries(outSlices), true), stemOutMat, 0, 0, CZ, 0, { castShadow: true, receiveShadow: true })
  mount(fitBay(mergeGeometries(inSlices), false), stemInMat, 0, 0, CZ, 0, { castShadow: false, receiveShadow: true, noShadow: true })

  // 2. 外傘殼（下緣帶柔暖奶油亮邊）與室內穹頂
  mount(fitBay(buildSmoothLathe(CAP_OUT, 224, 1), true), capOutMat, 0, 0, CZ, 0, { castShadow: true, receiveShadow: true })
  mount(fitBay(buildSmoothLathe(CAP_IN, 192, -1), false), capInMat, 0, 0, CZ, 0, { castShadow: false, receiveShadow: true, noShadow: true })

  const floorUnderlayMat = makeMat({
    kind: null,
    color: DARK_WOOD,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.35,
    triplanar: false,
  })
  mount(
    new CylinderGeometry(3.26, 3.26, 0.028, 48),
    floorUnderlayMat,
    0,
    FLOOR_Y - 0.030,
    CZ,
    0,
    { castShadow: false, receiveShadow: true, noShadow: true },
  )

  // 4. 大門兩側成對紅底金邊橘菇直立小旗幟（立於 168° 全開大門外側草盤邊緣，重用 createCrestBannerCanvas('mushroom')）
  if (typeof document !== 'undefined') {
    const loader = new TextureLoader()
    const [wood, painting] = [woodUrl, glenUrl].map(url => {
      const tex = loader.load(url)
      tex.colorSpace = SRGBColorSpace
      tex.anisotropy = 4
      textures.add(tex)
      return tex
    })
    const floor = new CircleGeometry(3.24, 80)
    floor.rotateX(-Math.PI / 2)
    // Stop the floor under the threshold. The full disc used to share a plane
    // with the outermost porch plank between z=2.31 and 2.426.
    const edge = floor.getAttribute('position')
    for (let i = 1; i < edge.count; i++) {
      edge.setZ(i, Math.max(edge.getZ(i), 2.52 - CZ))
    }
    mount(floor, makeMat({ kind: null, map: wood, roughness: .79 }), 0, FLOOR_Y+.002, CZ, 0, { receiveShadow: true })
    const angle = 219 * DEG
    mount(new PlaneGeometry(.62,.43), makeMat({ kind: null, map: painting, roughness: .88 }),
      3.04*Math.sin(angle), .14, CZ+3.04*Math.cos(angle), angle+Math.PI)

    const bannerGeo = new PlaneGeometry(0.40, 0.55)
    const bannerTex = loader.load(pennantUrl)
    bannerTex.colorSpace = SRGBColorSpace
    bannerTex.anisotropy = 4
    textures.add(bannerTex)
    const bannerMat = makeMat({
      kind: 'fabric-woven',
      map: bannerTex,
      alphaTest: 0.45,
      side: DoubleSide,
      roughness: 0.82,
      metalness: 0.0,
      normalScale: 0.22,
      envMapIntensity: 0.40,
      normalOnly: true,
      albedoStrength: 0,
      triplanar: true,
    })

    for (const side of [-1, 1]) {
      const px = side * 2.00
      const pz = 2.24
      const yaw = Math.PI + side * 0.16 // 正面朝 -Z 迎向主吊橋訪客，微向外開
      // 木座、細旗桿、頂端迷你橘菇尖飾與短橫桿
      put('log', STONE_DARK, px, FLOOR_Y - 0.02, pz, 0.24, 0.16, 0.24)
      put('log', DARK_WOOD, px, FLOOR_Y + 1.085, pz, 0.075, 2.27, 0.075)
      put('log', BRASS, px, FLOOR_Y + 2.18, pz, 0.10, 0.05, 0.10)
      putMiniMushroom(put, px, FLOOR_Y + 2.22, pz, 0.46, false)
      // 懸旗短橫桿（伸向旗面中心）；橫桿中心距旗桿 0.08m，須加短接桿相連（舊版懸空 2cm）
      const armZ = pz - 0.08
      put('log', WOOD, px, FLOOR_Y + 2.06, (pz + armZ) / 2, 0.045, 0.16, 0.045, 0, 0, Math.PI / 2)
      put('log', WOOD, px, FLOOR_Y + 2.06, armZ, 0.045, 0.50, 0.045, Math.PI / 2, side * 0.16)
      for (const end of [-1, 1]) {
        const ex = px + end * 0.26 * Math.cos(side * 0.16)
        const ez = armZ - end * 0.26 * Math.sin(side * 0.16)
        put('ball', BRASS, ex, FLOOR_Y + 2.06, ez, 0.068, 0.068, 0.068)
      }
      // 垂掛楓葉燕尾小旗（頂緣在 FLOOR_Y + 2.04，底尖在 FLOOR_Y + 1.49）
      mount(bannerGeo, bannerMat, px, FLOOR_Y + 1.765, armZ, yaw, {
        castShadow: false,
        receiveShadow: true,
        noShadow: true,
        noAo: true,
      })
    }
  }


  // 5. 二樓閣樓（2026-12-18 動線重做）：右側樓梯 + 前緣外推畫廊 + 近完整樓板 + 單道欄杆 + 真窗玻璃。
  //    舊版天井 x[0.055,1.245] z[6.61,8.40] 把樓板切成 0.41m 前橋，雙欄杆夾出 0.30m 走道；
  //    樹頂在二樓高度（y=0.42）半徑僅約 0.12，故天井縮為 x[0.44,0.84] z[7.04,7.44] 小開口 + 低木邊框，
  //    不動節慶裝飾位置。主動線：樓梯口 (1.22,6.20) -> 畫廊 (z 約 6.5，淨寬 0.98m)
  //    -> 床東側走道 (淨寬約 0.88m) -> 後圓窗窗邊座。後圓窗（y=0.72）為二樓窗，真開洞只補透明玻璃。
  {
    const loader2 = new TextureLoader()
    const loadTex = (url: string) => {
      const tex = loader2.load(url)
      tex.colorSpace = SRGBColorSpace
      tex.anisotropy = 4
      textures.add(tex)
      return tex
    }
    const loftTex = loadTex(cabin2WoodUrl)
    loftTex.wrapS = RepeatWrapping
    loftTex.wrapT = RepeatWrapping
    loftTex.repeat.set(3, 2)
    const loftWoodMat = makeMat({ kind: null, map: loftTex, roughness: 0.8 })
    const stairTex = loadTex(cabin2WoodUrl)
    stairTex.repeat.set(1, 0.5)
    stairTex.needsUpdate = true
    textures.add(stairTex)
    const stairWoodMat = makeMat({ kind: null, map: stairTex, roughness: 0.8 })
    const bannerMat2 = makeMat({ kind: null, map: loadTex(cabin2BannerUrl), roughness: 0.9, side: DoubleSide })
    const woodTint = (tint: number, rx = 1, ry = 1) => {
      const t = loadTex(cabin2WoodUrl); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry)
      return makeMat({ kind: null, map: t, color: tint, roughness: 0.85 })
    }
    const carving = loadTex(carvingUrl)
    carving.wrapS = RepeatWrapping
    carving.repeat.set(6, 1)
    const railMat = makeMat({ kind: null, map: carving, roughness: .61 })
    const sage = makeMat({ kind: null, map: loadTex(sageUrl), roughness: .91 })
    const honeyMat = woodTint(0xe8c9a0)
    const glassMat = new MeshStandardMaterial({
      color: 0xbfe3f2, transparent: true, opacity: 0.15, roughness: 0.08,
      metalness: 0.0, envMapIntensity: 0.9, side: DoubleSide, depthWrite: false,
    })
    mats.add(glassMat)
    const box = (mat: Material, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) => {
      const m = mount(new BoxGeometry(w, h, d), mat, x, y, z, ry, { receiveShadow: true, noShadow: true })
      return m
    }
    const LOFT_Y = 1.45 // 二樓地板面（2026-12-19 使用者指定再抬高：樓板底 1.31 > 後圓窗頂 1.16，圓窗完整露出不被樓板/欄杆切；一樓淨高約 3.04m）（漫遊高度邏輯在 MapleForest.vue 以同一數值抬升）
    const logMat = woodTint(0xb08a68)
    const capMat = makeMat({ kind: null, map: loadTex(pillowOrangeUrl), roughness: 0.65 }) // 生圖橘菇斑點紋（柱頭菇帽）
    const creamMat = makeMat({ kind: null, color: CREAM_WALL, roughness: 0.85 })
    const cyl = (mat: Material, x: number, y: number, z: number, rTop: number, rBot: number, h: number) =>
      mount(new CylinderGeometry(rTop, rBot, h, 14), mat, x, y, z, 0, { receiveShadow: true, noShadow: true })
    // 原木柱 + 小橘菇帽柱頭（支撐柱與欄杆端柱共用）：菇帽直徑上限 0.24m（舊版達 0.35-0.48m 擋路擋視線），
    // 扁球菇帽貼斑點生圖紋，下緣奶油菌褶薄盤，比例同概念圖樓梯端柱。
    const chunkyPost = (x: number, z: number, y0: number, y1: number, r = 0.09) => {
      cyl(logMat, x, (y0 + y1) / 2, z, r * 0.92, r * 1.05, y1 - y0)
      const capR = Math.min(0.12, r * 1.45)
      cyl(creamMat, x, y1 + 0.005, z, capR * 0.82, capR * 0.82, 0.025)
      const cap = mount(new SphereGeometry(capR, 18, 10), capMat, x, y1 + 0.035, z, 0, { receiveShadow: true, noShadow: true })
      cap.scale.y = 0.55
    }
    // 平台：弧形裁切實心木樓板（厚 0.14，頂面 LOFT_Y）。外緣貼圓牆 r<=2.98（圓心 (0, CZ)），
    // 前緣外推至 z=5.92 成畫廊（樓梯口 x[0.88,1.56] 留缺口露出最上階），兩前角斜切貼圓牆。
    {
      const R = 2.98
      const zBack = (x: number) => Math.min(8.40, CZ + Math.sqrt(Math.max(0, R * R - x * x)))
      const shape = new Shape()
      shape.moveTo(-2.45, 5.92)
      shape.lineTo(2.45, 5.92) // 繩梯掛前緣外側，樓板前緣完整不挖洞
      shape.lineTo(2.695, 6.35) // 右前角斜切
      shape.lineTo(2.695, zBack(2.695))
      for (let i = 1; i <= 40; i++) {
        const x = 2.695 + (-2.695 - 2.695) * (i / 40)
        shape.lineTo(x, zBack(x))
      }
      shape.lineTo(-2.695, 6.35) // 左前角斜切
      shape.closePath()
      // 聖誕樹已搬到電腦桌旁且總高低於樓板底，樹頂天井封回（2026-12-19 使用者指定）
      const geo = new ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false })
      geo.rotateX(Math.PI / 2) // shape (x, z) -> 世界 (x, z)，擠出深度 -> -y（頂面在掛載 y）
      // UV 依世界 x/z 正規化，讓木紋 repeat(3,2) 均勻鋪滿整個平台
      const pos = geo.getAttribute('position')
      const uv = geo.getAttribute('uv')
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, (pos.getX(i) + 2.695) / 5.39, (pos.getZ(i) - 5.92) / 2.48)
      }
      uv.needsUpdate = true
      mount(geo, loftWoodMat, 0, LOFT_Y, 0, 0, { receiveShadow: true, noShadow: true })
      // 樹頂開口低木邊框（高 0.07，取代舊三邊欄杆 + 花環；樹頂自開口中央穿出，不擋動線）
    }
    // 平台前緣：厚木樑飾面（生圖木紋）隨畫廊外推至 z=5.88，樓梯口缺口不橫樑，下加斜撐牛腿
    box(railMat, -0.785, LOFT_Y - 0.109, 5.88, 3.33, 0.206, 0.15) // 西段 x[-2.45,0.88]
    box(railMat, 2.005, LOFT_Y - 0.109, 5.88, 0.89, 0.206, 0.15) // 東段 x[1.56,2.45]
    // 牛腿只設在有支撐柱的位置，上端嵌入前緣樑、下端抵住柱身；
    // 舊版五支牛腿兩端都懸空（上距樓板底 0.07、下端無柱無牆）。
    for (const px of [-2.28, 2.60]) {
      const corbel = box(logMat, px, LOFT_Y - 0.44, 6.13, 0.10, 0.62, 0.10)
      corbel.rotation.x = -0.72
    }
    // 支撐柱：移除壁爐正前方的 (1.35,6.35)/(2.55,6.35)，改在右牆邊 (2.72,6.35) 補一支細柱；
    // 右前樓板改由牆邊柱 + 2.68 牛腿 + 飾面樑共同承托（結構上可信，爐口視線全開）
    for (const [px, pz] of [[-2.28, 6.35]] as const) {
      chunkyPost(px, pz, FLOOR_Y, LOFT_Y - 0.15)
    }
    chunkyPost(2.60, 6.35, FLOOR_Y, LOFT_Y - 0.15, 0.09) // 柱心移入樓板邊緣內（舊版 2.72 在板外、僅菇帽擦邊）
    // 壁爐煙罩穿樓板收邊（石砌領口，煙罩直通屋頂不被樓板切斷）
    const collarTex = loadTex(chimneyStoneUrl)
    collarTex.wrapS = RepeatWrapping; collarTex.wrapT = RepeatWrapping; collarTex.repeat.set(2, 1)
    const collar = box(makeMat({ kind: null, map: collarTex, roughness: 0.92 }), 2.02, LOFT_Y, 7.16, 0.90, 0.20, 0.40, 0.88)
    collar.rotation.y = 0.88
    // 煙罩延伸段：傘帽上移後補齊壁爐煙罩至屋頂煙囪，不留斷口
    const breastTex = loadTex(chimneyStoneUrl)
    breastTex.wrapS = RepeatWrapping; breastTex.wrapT = RepeatWrapping; breastTex.repeat.set(1, 3)
    const breastExt = box(makeMat({ kind: null, map: breastTex, color: 0xb8b0a4, roughness: 0.92 }), 2.15, 2.30, 7.27, 0.60, 2.05, 0.30, 0.88)
    breastExt.rotation.y = 0.88
    // 木階中心線與漫遊同步。兩側梯樑嵌入最上階，梯口留出畫廊通道。
    {
      const n = 15, run = 2.4, rise = LOFT_Y - FLOOR_Y
      const angle = -Math.atan2(rise, run)
      const length = Math.hypot(run, rise)
      for (let i = 0; i < n; i++) {
        const z = 3.58 + run * (i + .5) / n
        const y = FLOOR_Y + rise * (i + 1) / n
        box(stairWoodMat, 1.22, y - .034, z, .78, .068, .181)
        box(logMat, 1.22, y - .14, z - .063, .754, .155, .036)
        box(honeyMat, 1.22, y - .025, z - .09, .782, .035, .018)
      }
      for (const side of [-1, 1]) {
        const x = 1.22 + side * .385
        for (const offset of [-.094, .61]) {
          const beam = box(offset < 0 ? logMat : honeyMat, x, FLOOR_Y + rise / 2 + offset,
            4.78, .075, offset < 0 ? .18 : .064, length + .05)
          beam.rotation.x = angle
        }
        for (let i = 0; i <= n; i++) {
          const y = FLOOR_Y + rise * i / n
          const z = 3.58 + run * i / n
          if (i === n) continue
          if (i % 5 === 0) chunkyPost(x, z, y - .03, y + .655, .057)
          else cyl(railMat, x, y + .32, z, .017, .023, .63)
        }
      }
    }
    // 閣樓欄杆（全閣樓僅此一道）：腰高 0.52 細暖木上扶手 + 細欄柱（無環領圓盤）+ 小菇帽端柱
    const railing = (x0: number, z0: number, x1: number, z1: number, sharedStart = false) => {
      const h = 0.61
      const len = Math.hypot(x1 - x0, z1 - z0)
      const yaw = Math.atan2(x1 - x0, z1 - z0)
      box(honeyMat, (x0 + x1) / 2, LOFT_Y + h, (z0 + z1) / 2, 0.085, 0.06, len, yaw)
      box(logMat, (x0 + x1) / 2, LOFT_Y + 0.05, (z0 + z1) / 2, 0.05, 0.06, len, yaw)
      const posts = Math.max(2, Math.round(len / 0.30))
      for (let i = 1; i < posts; i++) {
        const t = i / posts
        const bx = x0 + (x1 - x0) * t
        const bz = z0 + (z1 - z0) * t
        cyl(honeyMat, bx, LOFT_Y + h / 2, bz, 0.022, 0.028, h - 0.06)
      }
      if (!sharedStart) chunkyPost(x0, z0, LOFT_Y, LOFT_Y + h - 0.02, 0.065)
      chunkyPost(x1, z1, LOFT_Y, LOFT_Y + h - 0.02, 0.065)
    }
    // 單道畫廊欄杆 z=5.98（樓板前緣 z=5.92 內側），樓梯口 x[0.88,1.56] 留空，兩端斜切貼圓牆。
    // 舊天井三邊欄杆 + 綠藤花環圓盤串全數移除（綠圓盤堆疊元兇），樹頂開口只留低木邊框。
    railing(-2.62, 6.32, -2.42, 5.98)
    railing(-2.42, 5.98, 0.88, 5.98, true)
    railing(1.56, 5.98, 2.42, 5.98)
    railing(2.42, 5.98, 2.62, 6.32, true)
    // 欄杆暖光串燈沿上扶手垂掛（節慶中性色，聖誕/新年/農曆裝飾照舊另外掛載）
    const bulbMat = new MeshStandardMaterial({
      color: 0xffe2a0, emissive: 0xffd9a0, emissiveIntensity: 0.85, roughness: 0.4, side: DoubleSide, // v2 自然光平衡：串燈降黃、降強度
    })
    mats.add(bulbMat)
    for (let i = 0; i <= 16; i++) {
      const bx = -2.4 + i * (4.8 / 16)
      if (bx > 0.85 && bx < 1.59) continue // 樓梯口留空
      mount(new SphereGeometry(0.027, 10, 8), bulbMat, bx, LOFT_Y + 0.54 - Math.abs(Math.sin(i * 1.7)) * 0.04, 5.94, 0, { noShadow: true })
    }
    // 二樓臥室（床見 addCabinInterior 區域 2；此處只放閣樓固定裝飾）
    // Clear view through both shells, with a short oak reveal.
    {
      const wz = 7.92, wy = 2.57
      const lining = new CylinderGeometry(.93, .93, .34, 96, 1, true)
      lining.rotateX(Math.PI / 2)
      const veneer = makeMat({ kind: null, map: loadTex(cabin2WoodUrl), side: DoubleSide, roughness: .82 })
      mount(lining, veneer, 0, wy, wz + .17, 0, { noShadow: true })
      mount(new TorusGeometry(.95, .085, 10, 96), logMat, 0, wy, wz + .315, 0, { noShadow: true })
      mount(new CircleGeometry(.93, 72), glassMat, 0, wy, wz + .025, Math.PI, { noShadow: true, noAo: true })
      const ringMat = makeMat({ kind: null, map: loadTex(cabin2WoodUrl), roughness: .62 })
      const ring = (r: number, width: number, offset: number, m: Material) =>
        mount(new TorusGeometry(r, width, 12, 96), m, 0, wy, wz - offset, 0, { noShadow: true })
      ring(.982, .105, .012, logMat)
      ring(.909, .038, .094, honeyMat)
      ring(.885, .014, .108, bulbMat)
      ring(.574, .035, .068, ringMat)
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3
        box(ringMat, .73 * Math.sin(a), wy + .73 * Math.cos(a), wz - .068, .042, .31, .045).rotation.z = -a
      }
      box(railMat, .26, 1.555, 7.86, 1.19, .20, .39)
      box(honeyMat, .26, 1.668, 7.84, 1.23, .047, .45)
      mount(new RoundedBoxGeometry(.51, .13, .31, 3, .055), sage, .27, 1.75, 7.79, 0, { noShadow: true })
      const shelves = makeMat({ kind: null, map: loadTex(atlasBookshelfUrl), roughness: .83 })
      const ivy = makeMat({ kind: null, map: loadTex(ivyUrl), alphaTest: .42, side: DoubleSide })
      // Keep the bed side of the bay clear.
      {
        const x = 1.32
        box(logMat, x, 2.36, 7.79, .64, 1.82, .24)
        for (const edge of [-1, 1]) box(honeyMat, x + edge * .302, 2.36, 7.61, .052, 1.76, .14)
        mount(new PlaneGeometry(.595, 1.65), shelves, x, 2.36, 7.658, Math.PI, { noShadow: true })
        for (const sy of [1.55, 1.93, 2.29, 2.64, 3.19]) box(honeyMat, x, sy, 7.645, .65, .038, .16)
        mount(new PlaneGeometry(.54, .84), ivy, x - .15, 2.99, 7.526, Math.PI + .12, { noShadow: true })
      }
      mount(new PlaneGeometry(.36, .73), bannerMat2, -1.78, 2.45, 7.42, 2.39, { noShadow: true })
    }
    // 左牆小書架（架體幾何；正面 atlas-bookshelf 貼圖在下方 atlas 區塊）：(-2.42, LOFT_Y, 6.95) 面向屋心
    {
      const shelfYaw = Math.atan2(2.42, 5.55 - 6.95)
      const frame = woodTint(0xc09a72)
      for (const sy of [0.06, 0.42, 0.78, 1.12]) {
        box(frame, -2.42, LOFT_Y + sy, 6.95, 0.72, 0.045, 0.24, shelfYaw)
      }
      for (const sx of [-0.34, 0.34]) {
        const [wx, wz] = localToWorld(-2.42, 6.95, shelfYaw, sx, 0)
        box(frame, wx, LOFT_Y + 0.57, wz, 0.045, 1.18, 0.24, shelfYaw) // 側板落到閣樓地板
      }
      for (const [lx, col] of [[-0.20, 0x3e7a8c], [0.02, 0x7a4a8c], [0.22, 0xb35d3e]] as const) {
        const [wx, wz] = localToWorld(-2.42, 6.95, shelfYaw, lx, -0.02)
        cyl(makeMat({ kind: null, color: col, roughness: 0.5 }), wx, LOFT_Y + 1.22, wz, 0.035, 0.045, 0.16)
      }
    }
    // 真窗玻璃：後圓窗（二樓窗）+ 左右圓拱窗，透明度 0.15，可真的看到外面
    const backGlass = new CircleGeometry(0.44, 32)
    mount(backGlass, glassMat, 0, 0.72, CZ + 3.08, 0, { noShadow: true, noAo: true })
    for (const phiDeg of [108, 252]) {
      const phi = phiDeg * DEG
      const gx = 3.18 * Math.sin(phi)
      const gz = CZ + 3.18 * Math.cos(phi)
      const arch = new PlaneGeometry(1.44, 1.34)
      mount(arch, glassMat, gx, -0.13, gz, phi, { noShadow: true, noAo: true })
    }
  }

  // ===== atlas 生圖貼圖覆蓋層（使用者規則：物件外觀靠生圖，程式只做幾何）=====
  // 座標與 addCabinInterior 的床/沙發/壁爐/書桌/書櫃常數同步，改擺位時兩邊一起改。
  if (typeof document !== 'undefined') {
    const aLoader = new TextureLoader()
    const aTex = (url: string, rx = 1, ry = 1, ox = 0, oy = 0) => {
      const t = aLoader.load(url)
      t.colorSpace = SRGBColorSpace
      t.anisotropy = 4
      t.wrapS = RepeatWrapping; t.wrapT = RepeatWrapping
      t.repeat.set(rx, ry); t.offset.set(ox, oy)
      textures.add(t)
      return t
    }
    const aMat = (url: string, rx = 1, ry = 1, ox = 0, oy = 0) =>
      makeMat({ kind: null, map: aTex(url, rx, ry, ox, oy), roughness: 0.92, side: DoubleSide })
    const flat = (w: number, h: number, mat: Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
      const g = new PlaneGeometry(w, h)
      if (rx) g.rotateX(rx)
      return mount(g, mat, x, y, z, ry, { receiveShadow: true, noShadow: true })
    }
    // ===== 生圖貼圖覆蓋（v3 書桌區修復 + 全屋稽核）=====
    // 水平面慣例：PlaneGeometry(w,h) rotateX(-PI/2) 後 w 沿局部 X、h 沿局部 Z，
    // mount ry 必須 = 物件 yaw（舊版全寫成 -yaw，桌面/棉被/沙發才會斜切外露白邊）。
    // 覆蓋盒尺寸與本體相同或僅 +2~4mm，絕不外凸懸空。
    type MatOpts = { rough?: number; tint?: number; alpha?: boolean; side?: Side; rot?: number; oy?: number }
    const tMat = (url: string, rx = 1, ry = 1, o: MatOpts = {}) => {
      const t = aTex(url, rx, ry, 0, o.oy ?? 0)
      if (o.rot) { t.center.set(0.5, 0.5); t.rotation = o.rot }
      const m = new MeshStandardMaterial({
        map: t, roughness: o.rough ?? 0.9, metalness: 0,
        color: o.tint ?? 0xffffff, side: o.side ?? FrontSide,
        transparent: !!o.alpha, alphaTest: o.alpha ? 0.35 : 0,
      })
      mats.add(m); return m
    }
    const addMesh = (geo: BufferGeometry, mat: Material | Material[],
      x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => {
      const mesh = new Mesh(geo, mat as Material)
      mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz)
      mesh.receiveShadow = true; mesh.userData.noShadow = true
      parent.add(mesh); meshes.push(mesh); geos.add(geo); return mesh
    }
    // 局部座標盒（m 可為單材質或 [+X,-X,+Y,-Y,+Z,-Z] 六面材質）
    const boxL = (cx: number, cz: number, yaw: number, lx: number, y: number, lz: number,
      w: number, h: number, d: number, m: Material | Material[], ryExtra = 0) => {
      const [wx, wz] = localToWorld(cx, cz, yaw, lx, lz)
      return addMesh(new BoxGeometry(w, h, d), m, wx, y, wz, yaw + ryExtra)
    }
    const cylL = (cx: number, cz: number, yaw: number, lx: number, y: number, lz: number,
      rTop: number, rBot: number, h: number, m: Material | Material[], open = false) => {
      const [wx, wz] = localToWorld(cx, cz, yaw, lx, lz)
      return addMesh(new CylinderGeometry(rTop, rBot, h, 20, 1, open), m, wx, y, wz, yaw)
    }
    const sphL = (cx: number, cz: number, yaw: number, lx: number, y: number, lz: number,
      sx: number, sy: number, sz: number, m: Material) => {
      const [wx, wz] = localToWorld(cx, cz, yaw, lx, lz)
      const mesh = addMesh(new SphereGeometry(0.5, 20, 14), m, wx, y, wz, yaw)
      mesh.scale.set(sx, sy, sz); return mesh
    }
    const woodTop = () => tMat(atlasDeskwoodUrl, 1, 1, { rot: Math.PI / 2, rough: 0.78 })
    const woodSide = (tint = 0xffffff) => tMat(atlasDeskwoodUrl, 2, 0.35, { tint, rough: 0.82 })
    const woodBox = (tint = 0xffffff) => {
      const side = woodSide(tint)
      return [side, side, woodTop(), side, side, side]
    }

    {
      const { x: bx, z: bz, yaw: by } = LOFT_BED
      const base = 1.45
      const soft = (x: number, y: number, z: number, w: number, h: number, d: number, mat: Material | Material[]) => {
        const [wx, wz] = localToWorld(bx, bz, by, x, z)
        addMesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(.07, h * .46, d * .46)), mat, wx, y, wz, by)
      }
      const quilt = tMat(quiltCreamUrl, 2, 1)
      soft(0, base + 0.39, 0, 1.51, 0.185, 0.85, quilt) // 床墊
      const blanketSide = tMat(atlasBlanketUrl, 2, 0.4, { tint: 0xd8c8b8 })
      soft(0.22, base + 0.485, 0, 1.09, 0.145, 0.89,
        [blanketSide, blanketSide, tMat(atlasBlanketUrl), blanketSide, blanketSide, blanketSide]) // 橘菇棉被（蓋住舊白點球）
      soft(-0.32, base + 0.50, 0, 0.13, 0.12, 0.90, quilt) // 翻折被緣
      for (const lz of [-0.18, 0.18]) sphL(bx, bz, by, -0.56, base + 0.545, lz, 0.33, 0.17, 0.39, tMat(atlasPillowUrl))
      sphL(bx, bz, by, -0.38, base + 0.565, 0, 0.21, 0.17, 0.25, tMat(pillowOrangeUrl, 1, 1, { tint: 0xffe9a8 })) // 黃抱枕
      sphL(bx, bz, by, -0.40, base + 0.575, 0.24, 0.25, 0.18, 0.27, tMat(sageUrl)) // 綠抱枕
      const knit = tMat(knitBlueUrl, 1, 1)
      soft(0.57, base + 0.555, -0.10, 0.25, 0.06, 0.73, knit) // 藍針織毯
      soft(0.57, base + 0.38, -0.47, 0.25, 0.35, 0.05, knit) // 垂掛段
      boxL(bx, bz, by, -0.78, base + 0.54, 0, 0.065, 0.57, 0.87, woodBox()) // 床頭板
      boxL(bx, bz, by, 0.78, base + 0.37, 0, 0.065, 0.37, 0.87, woodBox()) // 床尾板
      // 床頭小圓桌桌面 + 橘菇夜燈菇帽（菇斑貼圖，縮小至直徑 0.22）
      cylL(NIGHTSTAND.x, NIGHTSTAND.z, 0, 0, base + 0.54, 0, 0.175, 0.175, 0.06, tMat(atlasDeskwoodUrl, 1, 1, { rough: 0.8 }))
      sphL(NIGHTSTAND.x, NIGHTSTAND.z, 0, 0, base + 0.54 + 0.025 + 0.154, 0, 0.22, 0.145, 0.22, tMat(pillowOrangeUrl))
    }
    // 沙發後方的聖小熊肖像。框面朝屋內，背板以兩道木撐固定在弧牆。
    {
      const phi = 311 * DEG
      const yaw = phi + Math.PI
      const px = 2.77 * Math.sin(phi), pz = CZ + 2.77 * Math.cos(phi)
      const py = .055, width = 1.68, height = .84
      const oak = tMat(carvingUrl, 1, .32)
      const gilt = makeMat({ kind: null, color: 0xf4bb63, roughness: .36, metalness: .42 })
      const art = tMat(portraitUrl)
      art.emissiveMap = art.map
      art.emissive.setHex(0xffffff)
      art.emissiveIntensity = .26
      for (const side of [-1, 1]) {
        boxL(px, pz, yaw, side * .53, py, -.17, .085, .68, .32, oak)
      }
      boxL(px, pz, yaw, 0, py, 0, width + .15, height + .15, .084, oak)
      boxL(px, pz, yaw, 0, py, .048, width + .048, height + .048, .018, gilt)
      const face = addMesh(new PlaneGeometry(width, height), art,
        px + .061 * Math.sin(yaw), py, pz + .061 * Math.cos(yaw), yaw)
      face.name = '帥氣的聖小熊'
    }
    // Upholstery is the actual mesh, with no solid-colour shell underneath.
    {
      const yaw = -1.76
      const fabric = aMat(atlasSofaUrl, .34, .26, .035, .64)
      const pads = aMat(sageUrl)
      pads.color.setHex(0xfff4dd)
      const padded = (x: number, y: number, z: number, w: number, h: number, d: number, r: number,
        mat: Material, tilt = 0, roll = 0) => {
        const [wx, wz] = localToWorld(-1.54, 6.76, yaw, x, z)
        const piece = addMesh(new RoundedBoxGeometry(w, h, d, 2, r), mat, wx, FLOOR_Y + y, wz, yaw)
        piece.rotateX(tilt)
        piece.rotateZ(roll)
      }
      padded(0, .265, 0, 1.52, .28, .63, .055, fabric)
      padded(0, .62, .26, 1.51, .63, .19, .075, fabric, .08)
      for (const side of [-1, 1]) {
        padded(side * .316, .46, -.07, .63, .16, .51, .065, pads)
        padded(side * .72, .477, 0, .20, .52, .67, .08, fabric)
        padded(side * .42, .685, .034, .34, .34, .14, .065,
          tMat(side < 0 ? pillowOrangeUrl : quiltCreamUrl), .23, side * -.16)
      }
    }
    // --- 書架：正面書脊貼圖（保留）+ 頂板木紋 ---
    flat(0.68, 1.06, aMat(atlasBookshelfUrl), -2.42 + Math.sin(Math.atan2(2.42, -1.40)) * 0.135,
      1.45 + 0.59, 6.95 + Math.cos(Math.atan2(2.42, -1.40)) * 0.135, Math.atan2(2.42, -1.40))
    flat(2.46, 1.72, aMat(atlasBookshelfUrl, 2, 1), 0, (FLOOR_Y + 0.05) / 2 + 0.02, 8.20 - 0.215, Math.PI)
    boxL(0, 8.20, 0, 0, 0.05, 0, 2.55, 0.055, 0.42, woodBox()) // 大書櫃頂板
    // --- 壁爐：正面石砌 + 側柱/煙罩石紋盒 + 壁爐架木紋 + 柴火樹皮紋 + 青瓷花瓶 ---
    // atlas-fireplace 上半是石牆、下半是爐火；所有石面只取 v∈[0.56,0.96] 石帶，
    // 舊版 repeat 0.7 從 v=0 取圖，把火焰貼到壁爐架上方煙罩與側柱下半（截圖問題）。
    // 真火只在下方爐口（動畫火焰在 forestCabinAppliances 的 update 迴圈）。
    for (const sgn of [-1, 1]) {
      const [px, pz] = localToWorld(2.02, 7.16, 0.88, sgn * 0.45, -0.265)
      flat(0.32, 0.90, aMat(atlasFireplaceUrl, 0.34, 0.40, sgn < 0 ? 0.02 : 0.64, 0.56), px, FLOOR_Y + 0.54, pz, 0.88 + Math.PI)
    }
    {
      const [px, pz] = localToWorld(2.02, 7.16, 0.88, 0, -0.29)
      // 過樑石面：底緣 FLOOR_Y+0.92，不再垂入爐口遮火（舊版中心 +1.02 高 0.34、底緣 +0.85）
      flat(1.20, 0.26, aMat(atlasFireplaceUrl, 1, 0.30, 0, 0.68), px, FLOOR_Y + 1.05, pz, 0.88 + Math.PI)
      const stone = tMat(atlasFireplaceUrl, 0.7, 0.40, { rough: 0.95, oy: 0.56 })
      for (const sgn of [-1, 1]) boxL(2.02, 7.16, 0.88, sgn * 0.45, FLOOR_Y + 0.54, 0, 0.31, 0.89, 0.48, stone)
      boxL(2.02, 7.16, 0.88, 0, FLOOR_Y + 1.56, 0.12, 0.97, 0.75, 0.33, stone) // 煙罩
      boxL(2.02, 7.16, 0.88, 0, FLOOR_Y + 1.18, -0.04, 1.33, 0.095, 0.55, woodBox()) // 壁爐架
      const bark = tMat(atlasDeskwoodUrl, 2, 1, { tint: 0x8a6a52, rough: 0.95 })
      for (const [lx, ly, rz] of [[-0.04, 0.16, 0.32], [0.05, 0.18, -0.36]] as const) {
        const [wx, wz] = localToWorld(2.02, 7.16, 0.88, lx, 0)
        const log = addMesh(new CylinderGeometry(0.047, 0.047, 0.47, 12), bark, wx, FLOOR_Y + ly, wz, 0.88)
        log.rotation.set(0, 0.88, Math.PI / 2 + rz, 'YXZ')
      }
      cylL(2.02, 7.16, 0.88, -0.24, FLOOR_Y + 1.18 + 0.13, -0.13, 0.045, 0.058, 0.175, tMat(ceramicTealUrl, 2, 1, { rough: 0.35 }))
    }
    // --- 地毯（水平面 ry 為任意擺角、尺寸小於底襯，無外露）---
    flat(1.22, 1.47, aMat(loftRugUrl), 0.31, 1.45 + 0.008, 6.96, 0, -Math.PI / 2) // 床東側走道地毯（平面，不擋路）
    flat(2.10, 2.10, aMat(atlasRugUrl), -0.29, FLOOR_Y + 0.026, 6.61, -0.18, -Math.PI / 2)

    // ===== 書桌區（-2.60,4.74 yaw-0.31，桌面中心 y=FLOOR_Y+0.75、面 y=+0.78）=====
    {
      const dx = -2.60, dz = 4.74, dy = -0.31, topY = FLOOR_Y + 0.75
      // 桌面：單層桌板，頂面木紋（紋向沿桌寬 Z），無斜切平面/白邊/外露
      boxL(dx, dz, dy, 0, topY, 0, 0.52, 0.06, 1.26, woodBox())
      // 抽屜面板：雕刻楓葉木紋正面（+X 朝椅子），黃銅 knob 幾何保留
      const drawerSide = woodSide(0xc8a888)
      for (const lz of [-0.28, 0.28]) {
        boxL(dx, dz, dy, 0.21, topY - 0.09, lz, 0.028, 0.092, 0.462,
          [tMat(drawerFrontUrl, 1, 0.35), drawerSide, drawerSide, drawerSide, drawerSide, drawerSide])
      }
      // 疊書：生圖書封（頂/底）+ 書頁側面，厚度包含書封
      const pages = tMat(bookPagesUrl)
      const book = (lx: number, yOff: number, lz: number, w: number, h: number, d: number,
        coverUrl: string, ryExtra: number) => {
        const cover = tMat(coverUrl)
        boxL(dx, dz, dy, lx, topY + yOff, lz, w + 0.004, h + 0.004, d + 0.004,
          [pages, cover, cover, cover, pages, pages], ryExtra)
      }
      book(-0.06, 0.055, 0.30, 0.24, 0.048, 0.18, bookBlueUrl, 0.12)
      book(-0.05, 0.102, 0.28, 0.22, 0.044, 0.16, bookRedUrl, -0.08)
      book(-0.07, 0.144, 0.30, 0.19, 0.038, 0.14, bookGreenUrl, 0.20)
      // 盆栽：陶盆紋圓筒 + 葉子 sprite 十字面（alpha）+ 葉紋球芯（蓋住低模綠球）
      cylL(dx, dz, dy, -0.10, topY + 0.08, 0.52, 0.066, 0.052, 0.115, tMat(potUrl, 2, 1))
      sphL(dx, dz, dy, -0.10, topY + 0.17, 0.52, 0.16, 0.12, 0.16, tMat(leafUrl, 2, 1))
      {
        const [wx, wz] = localToWorld(dx, dz, dy, -0.10, 0.52)
        const fol = tMat(foliageUrl, 1, 1, { alpha: true, side: DoubleSide })
        addMesh(new PlaneGeometry(0.25, 0.24), fol, wx, topY + 0.25, wz, dy)
        addMesh(new PlaneGeometry(0.25, 0.24), fol, wx, topY + 0.25, wz, dy + Math.PI / 2)
      }
      // 檯燈：菇紋布燈罩（開口圓錐筒）；底座木紋盤
      cylL(dx, dz, dy, -0.08, topY + 0.045, -0.47, 0.078, 0.082, 0.038, tMat(atlasDeskwoodUrl, 1, 1, { rough: 0.8 }))
      cylL(dx, dz, dy, -0.08, topY + 0.33, -0.47, 0.045, 0.14, 0.16,
        tMat(lampshadeUrl, 2, 1, { side: DoubleSide }), true)
      // 墨水瓶/筆筒：藍陶瓷紋圓筒；羽毛筆 sprite；羊皮紙地圖面
      cylL(dx, dz, dy, -0.10, topY + 0.065, -0.28, 0.034, 0.034, 0.076, tMat(ceramicBlueUrl, 2, 1, { rough: 0.3 }))
      {
        const [wx, wz] = localToWorld(dx, dz, dy, -0.14, -0.31)
        const feather = addMesh(new PlaneGeometry(0.09, 0.17),
          tMat(featherUrl, 1, 1, { alpha: true, side: DoubleSide }), wx, topY + 0.22, wz, dy + 0.2)
        feather.rotation.z = 0.3
        const [px, pz] = localToWorld(dx, dz, dy, 0.05, -0.02)
        addMesh(new BoxGeometry(.22, .016, .30), tMat(parchmentMapUrl), px, topY + .038, pz, dy - .08)
      }
      // 椅子（-2.02,4.92 yaw-0.18）：楓葉紅座墊 + 木紋座板/椅背橫欞
      const cx2 = -2.02, cz2 = 4.92, cy2 = -0.18, seatY = FLOOR_Y + 0.44
      boxL(cx2, cz2, cy2, 0, seatY, 0, 0.365, 0.05, 0.365, woodBox())
      const cushion = tMat(cushionRedUrl, 1.4, 1.4)
      boxL(cx2, cz2, cy2, -0.01, seatY + 0.035, 0, 0.305, 0.04, 0.305, cushion)
      boxL(cx2, cz2, cy2, 0.14, FLOOR_Y + 0.80, 0, 0.042, 0.095, 0.325, woodBox())
      boxL(cx2, cz2, cy2, 0.14, FLOOR_Y + 0.62, 0, 0.038, 0.065, 0.285, woodBox())
    }

    // ===== 全屋稽核覆蓋：茶几/寶箱/玄關/書櫃頂飾/閣樓坐墊書堆 =====
    {
      const ttY = FLOOR_Y + 0.56
      cylL(-0.41, 6.74, 0, 0, ttY, 0, 0.325, 0.325, 0.055, tMat(atlasDeskwoodUrl, 1, 1, { rough: 0.8 })) // 茶几桌面
      sphL(-0.41, 6.74, 0, -0.10, ttY + 0.11, -0.08, 0.175, 0.155, 0.175, tMat(ceramicTealUrl, 2, 1, { rough: 0.3 })) // 茶壺
      for (const [ox, oz] of [[0.14, -0.14], [0.16, 0.10]] as const) {
        cylL(-0.41, 6.74, 0, ox, ttY + 0.06, oz, 0.045, 0.04, 0.08, tMat(ceramicBlueUrl, 2, 1, { rough: 0.3 })) // 茶杯
      }
      cylL(2.26, 4.18, 0, 0, FLOOR_Y + 0.36, 0, 0.175, 0.175, 0.055, tMat(atlasDeskwoodUrl, 1, 1, { rough: 0.8 })) // 矮凳面
      cylL(2.26, 4.18, 0, 0, FLOOR_Y + 0.392, 0, 0.15, 0.15, 0.04, tMat(cushionRedUrl, 1.4, 1.4)) // 凳墊
      cylL(2.06, 5.34, 0, 0, FLOOR_Y + 0.06, 0, 0.215, 0.215, 0.115, tMat(pillowOrangeUrl, 2, 1)) // 圓軟坐墊
      // 寶箱：正面生圖箱面（-X 朝屋內）+ 木紋拱蓋，黃銅包邊幾何保留在外
      const chestSide = woodSide()
      boxL(2.66, 5.76, 0.12, 0, FLOOR_Y + 0.19, 0, 0.465, 0.385, 0.785,
        [chestSide, tMat(chestFrontUrl), chestSide, chestSide, chestSide, chestSide])
      {
        const lidGeo = new CylinderGeometry(0.225, 0.225, 0.77, 20)
        lidGeo.rotateX(Math.PI / 2)
        addMesh(lidGeo, tMat(atlasDeskwoodUrl, 3, 1, { rough: 0.82 }), 2.66, FLOOR_Y + 0.38, 5.76, 0.12)
      }
      // 玄關：鞋凳木紋面、皮靴皮革紋、圍巾紅楓布、冒險帽皮革
      boxL(2.34, 3.68, -0.96, 0, FLOOR_Y + 0.41, 0, 0.625, 0.058, 0.305, woodBox())
      for (const lx of [-0.10, 0.10]) {
        cylL(2.34, 3.68, -0.96, lx, FLOOR_Y + 0.09, 0.02, 0.05, 0.05, 0.165, tMat(leatherUrl, 1, 1))
        boxL(2.34, 3.68, -0.96, lx, FLOOR_Y + 0.035, -0.04, 0.098, 0.068, 0.153, tMat(leatherUrl))
      }
      boxL(-2.02, 3.46, 0, -0.12, FLOOR_Y + 1.38, 0.13, 0.094, 0.365, 0.054, tMat(cushionRedUrl, 1, 2))
      sphL(-2.02, 3.46, 0, 0.16, FLOOR_Y + 1.66, 0.12, 0.185, 0.145, 0.185, tMat(leatherUrl, 2, 1))
      // 大書櫃頂飾：地球儀世界地圖球、木雕熊木紋、捲軸筒/捲軸、雙盆栽
      const bearY = 0.05 + 0.026
      sphL(0, 8.20, 0, 0.35, bearY + 0.17, 0, 0.185, 0.185, 0.185, tMat(globeUrl, 1, 1, { rough: 0.5 }))
      sphL(0, 8.20, 0, 0.65, bearY + 0.09, 0, 0.165, 0.175, 0.155, tMat(atlasDeskwoodUrl, 1, 1, { tint: 0xe8c9a0 }))
      sphL(0, 8.20, 0, 0.65, bearY + 0.21, 0, 0.145, 0.135, 0.135, tMat(atlasDeskwoodUrl, 1, 1, { tint: 0xe8c9a0 }))
      cylL(0, 8.20, 0, 0.44, bearY + 0.10, 0, 0.078, 0.078, 0.205, tMat(atlasDeskwoodUrl, 2, 1, { rough: 0.85 }))
      for (const [ox, oz] of [[0.41, 8.22], [0.47, 8.18], [0.44, 8.23]] as const) {
        cylL(ox, oz, 0, 0, bearY + 0.17, 0, 0.024, 0.024, 0.245, tMat(parchmentMapUrl, 1, 1))
      }
      for (const px of [0.95, 0.72]) {
        cylL(px, 8.20, 0, 0, bearY + 0.07, 0, 0.078, 0.064, 0.145, tMat(potUrl, 2, 1))
        sphL(px, 8.20, 0, 0, bearY + 0.19, 0, 0.19, 0.16, 0.19, tMat(leafUrl, 2, 1))
        const fol = tMat(foliageUrl, 1, 1, { alpha: true, side: DoubleSide })
        addMesh(new PlaneGeometry(0.24, 0.22), fol, px, bearY + 0.26, 8.20, 0.4)
        addMesh(new PlaneGeometry(0.24, 0.22), fol, px, bearY + 0.26, 8.20, 0.4 + Math.PI / 2)
      }
      // 閱讀座左手邊的書疊
      const pages2 = tMat(bookPagesUrl)
      const coverB = tMat(bookBlueUrl); const coverR = tMat(bookRedUrl)
      boxL(-.16, 7.77, 0, 0, 1.739, 0, 0.265, 0.095, 0.205, [pages2, coverB, coverB, coverB, pages2, pages2])
      boxL(-.16, 7.77, .12, 0, 1.824, 0, 0.225, 0.075, 0.175, [pages2, coverR, coverR, coverR, pages2, pages2])
    }
    // --- 綠意：僅邊緣小盆栽（陶盆紋 + 葉紋球芯 + 葉子 sprite 十字）；欄杆藤蔓球/垂藤球全數移除（綠圓盤元兇）---
    const potted = (x: number, y: number, z: number, sc = 1) => {
      cylL(x, z, 0, 0, y + 0.06 * sc, 0, 0.082 * sc, 0.066 * sc, 0.125 * sc, tMat(potUrl, 2, 1))
      sphL(x, z, 0, 0, y + 0.19 * sc, 0, 0.20 * sc, 0.16 * sc, 0.20 * sc, tMat(leafUrl, 2, 1))
      const fol = tMat(foliageUrl, 1, 1, { alpha: true, side: DoubleSide })
      addMesh(new PlaneGeometry(0.30 * sc, 0.28 * sc), fol, x, y + 0.27 * sc, z, 0.5)
      addMesh(new PlaneGeometry(0.30 * sc, 0.28 * sc), fol, x, y + 0.27 * sc, z, 0.5 + Math.PI / 2)
    }
    potted(0.65, 1.69, 7.77, 1.05) // 窗邊座東側小盆栽（邊緣，不擋窗前動線）
    potted(-2.42, 1.45 + 1.14, 6.95, 0.8) // 左牆書架頂
    potted(2.45, FLOOR_Y, 6.55, 1.1) // 一樓壁爐邊（非閣樓）
    // ===== FIX A（稽核補貼）：門/雨簷、窗簾/花台、門廊橋、庭院、傘帽斑點/菌褶/煙囪、壁爐領口延伸、室內殘留 =====
    // 全部同尺寸（僅 +2~6mm）同 yaw/同旋轉覆蓋本體，紋理由 atlas3 生圖裁切；glow/玻璃/小五金保留幾何。
    {
      const doorMat = tMat(doorUrl, 1, 1, { rough: 0.8 })
      const capMatA = tMat(capSkinUrl, 1, 1, { rough: 0.62 })
      const curtainMat = tMat(curtainUrl, 1, 1, { rough: 0.95, side: DoubleSide })
      const flowerMat = tMat(flowerboxUrl, 1, 1, { rough: 0.88 })
      const porchMat = aMat(porchPlankUrl, .974, .118, .013, .426)
      const birdMat = tMat(birdhouseUrl, 2, 1, { rough: 0.9 })
      const barrelMat = tMat(barrelUrl, 2, 1, { rough: 0.85 })
      const crateMat = tMat(crateUrl, 1, 1, { rough: 0.88 })
      const mailboxMat = tMat(mailboxUrl, 1, 1, { rough: 0.42 })
      const signMat = tMat(signUrl, 1, 1, { rough: 0.85 })
      const spotMat = tMat(capSpotUrl, 1, 1, { rough: 0.7 })
      const gillMat = tMat(gillUrl, 3, 1, { rough: 0.92 })
      const stoneMatA = tMat(chimneyStoneUrl, 1.5, 1.5, { rough: 0.95 })
      const stoneDarkA = tMat(chimneyStoneUrl, 1.5, 1.5, { rough: 0.95, tint: 0x9a948a })
      const stoneLightA = tMat(chimneyStoneUrl, 1.5, 1.5, { rough: 0.95, tint: 0xd8d2c6 })
      const shieldMat = tMat(shieldUrl, 1, 1, { rough: 0.55 })
      const clockMat = tMat(clockUrl, 1, 1, { rough: 0.6 })
      const darkWoodMat = tMat(chandelierWoodUrl, 1, 1, { rough: 0.82 })
      const barkMatA = tMat(barkUrl, 2, 2, { rough: 0.97 })
      const logEndMat = tMat(logEndUrl, 1, 1, { rough: 0.9 })
      const brassMatA = tMat(brassUrl, 1, 1, { rough: 0.38 })
      const redEnamelMat = tMat(fanEnamelUrl, 1, 1, { rough: 0.42, tint: 0xc23b3b })
      const creamMatA = tMat(quiltCreamUrl, 1, 1, { rough: 0.92 })
      const sideWood = woodSide()
      const qOf = (yaw: number, rx = 0, rz = 0) =>
        new Quaternion().setFromEuler(new Euler(0, yaw, 0))
          .multiply(new Quaternion().setFromEuler(new Euler(rx, 0, rz)))
      const qBoxL = (cx: number, cz: number, yaw: number, lx: number, y: number, lz: number,
        w: number, h: number, d: number, m: Material | Material[], rz = 0, rx = 0) => {
        const [wx, wz] = localToWorld(cx, cz, yaw, lx, lz)
        const mesh = addMesh(new BoxGeometry(w, h, d), m, wx, y, wz)
        mesh.quaternion.copy(qOf(yaw, rx, rz)); return mesh
      }
      const qCylL = (cx: number, cz: number, yaw: number, lx: number, y: number, lz: number,
        r: number, h: number, m: Material | Material[], rx = 0) => {
        const [wx, wz] = localToWorld(cx, cz, yaw, lx, lz)
        const mesh = addMesh(new CylinderGeometry(r, r, h, 20), m, wx, y, wz)
        mesh.quaternion.copy(qOf(yaw, rx)); return mesh
      }
      const segMesh = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number,
        r: number, m: Material | Material[]) => {
        const dir = new Vector3(x1 - x0, y1 - y0, z1 - z0)
        const len = dir.length()
        const mesh = addMesh(new CylinderGeometry(r, r, len, 14), m,
          (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
        mesh.quaternion.setFromUnitVectors(UP_VEC, dir.normalize()); return mesh
      }
      const sphAt = (x: number, y: number, z: number, sx: number, sy: number, sz: number, m: Material) => {
        const mesh = addMesh(new SphereGeometry(0.5, 20, 14), m, x, y, z)
        mesh.scale.set(sx, sy, sz); return mesh
      }

      // --- 大門雙扇（168° 全開，橫帶/豎條/絞鏈/門把幾何仍凸出）+ 小橘菇雨簷弧瓦/奶油底緣/白點 ---
      {
        const archBaseY = 0.56
        const leafW = 0.86
        const leafH = archBaseY - FLOOR_Y - 0.04
        const doorMidY = (FLOOR_Y + archBaseY) / 2
        const outAngle = ((168 - 90) * Math.PI) / 180
        const doorMats = [sideWood, sideWood, sideWood, sideWood, doorMat, doorMat]
        for (const side of [-1, 1]) {
          const hingeX = side * 1.01
          const hingeZ = 2.16
          const dirX = side * Math.sin(outAngle)
          const dirZ = -Math.cos(outAngle)
          const yaw = Math.atan2(-dirZ, dirX)
          addMesh(new BoxGeometry(leafW + 0.004, leafH + 0.004, 0.094), doorMats,
            hingeX + dirX * (leafW / 2), doorMidY, hingeZ + dirZ * (leafW / 2), yaw)
          addMesh(new BoxGeometry(leafW * 0.70 + 0.004, 0.224, 0.092), doorMats,
            hingeX + dirX * (leafW * 0.38), archBaseY + 0.10, hingeZ + dirZ * (leafW * 0.38), yaw)
        }
        const canZ = 1.72
        const canDepth = 1.04
        for (let i = 0; i < 9; i++) {
          const a = ((i + 0.5) / 9) * Math.PI
          const ax = Math.cos(a) * 1.24
          const ay = 1.05 + Math.sin(a) * 0.24
          const rotZ = Math.atan2(Math.cos(a) * 0.24, -Math.sin(a) * 1.24)
          const tile = addMesh(new BoxGeometry(0.384, 0.099, canDepth + 0.014 + (i % 2) * .012), capMatA, ax, ay + 0.06, canZ)
          tile.rotation.z = rotZ
          const rim = addMesh(new BoxGeometry(0.334, 0.059, canDepth + 0.034 + (i % 2) * .012), gillMat, ax * 0.97, ay + 0.005, canZ - 0.02)
          rim.rotation.z = rotZ
        }
        for (const [sx, sy, sz] of [
          [-0.78, 1.23, 1.48], [-0.36, 1.32, 1.36], [0, 1.35, 2.42], [0.36, 1.32, 1.36], [0.78, 1.23, 1.48],
        ] as const) sphAt(sx, sy, sz, 0.174, 0.094, 0.164, spotMat)
      }

      // --- 窗簾（左右拱窗 + 後圓窗）+ 窗外花台/花槽（花面朝外 +Z，木紋包邊）---
      {
        const flowerMats = [sideWood, sideWood, sideWood, sideWood, flowerMat, sideWood]
        for (const phiDeg of [108, 252]) {
          const phi = phiDeg * DEG
          const wx = 3.24 * Math.sin(phi)
          const wz = CZ + 3.24 * Math.cos(phi)
          for (const s of [-1, 1]) {
            qBoxL(wx, wz, phi, s * 0.79, 0.24, -0.22, 0.244, 0.684, 0.064, curtainMat, s * -0.08)
            qBoxL(wx, wz, phi, s * 0.86, 0.24, -0.20, 0.144, 0.684, 0.074, curtainMat, s * -0.06)
            qBoxL(wx, wz, phi, s * 0.80, -0.46, -0.22, 0.264, 0.664, 0.069, curtainMat, s * 0.06)
            qBoxL(wx, wz, phi, s * 0.87, -0.46, -0.20, 0.154, 0.644, 0.074, curtainMat, s * 0.04)
          }
          boxL(wx, wz, phi, 0, -0.94, 0.26, 1.664, 0.184, 0.244, flowerMats)
          boxL(wx, wz, phi, 0, -0.85, 0.26, 1.724, 0.054, 0.284, woodBox())
        }
        const rcz = CZ + 3.08
        for (const s of [-1, 1]) {
          qBoxL(0, rcz, 0, s * 0.48, 0.84, -0.195, 0.204, 0.684, 0.054, curtainMat, s * -0.10)
        }
        boxL(0, rcz, 0, 0, 0.17, 0.24, 0.744, 0.144, 0.204, flowerMats)
      }

      // --- 門廊短橋：橋面原木板/門檻頂面生圖木板、燈柱/收口柱、橋底托樑與深插支柱樹皮 ---
      {
        const porchMats = [sideWood, sideWood, porchMat, sideWood, sideWood, sideWood]
        for (let i = 0; i < 6; i++) {
          const z = 1.19 + i * .221
          const wide = i >= 1 ? 3.32 : 2.40
          boxL(0, 0, 0, (rand(i + 5) - 0.5) * 0.015, FLOOR_Y - 0.045, z, wide + 0.004, 0.094, 0.216, porchMats)
        }
        // A solid fascia spans the small, variable gap at the suspension bridge.
        boxL(0, 0, 0, 0, FLOOR_Y - .073, 1.022, 2.4, .102, .16, sideWood)
        boxL(0, 0, 0, 0, FLOOR_Y - 0.043, 2.52, 2.344, 0.110, 0.234,
          [sideWood, sideWood, aMat(porchPlankUrl, .974, .118, .013, .608), sideWood, sideWood, sideWood])
        for (const side of [-1, 1]) {
          cylL(side * 1.15, 1.02, 0, 0, FLOOR_Y + 1.06, 0, 0.072, 0.072, 2.264, darkWoodMat)
          cylL(side * 1.60, 1.895, 0, 0, FLOOR_Y + 0.37, 0, 0.044, 0.044, 0.744, darkWoodMat)
          segMesh(side * 0.94, FLOOR_Y - 0.19, 0.59, side * 0.94, FLOOR_Y - 0.19, 2.85, 0.112, barkMatA)
          for (const pz of [1.14, 2.08]) {
            cylL(side * 1.02, pz, 0, 0, FLOOR_Y - 7.3, 0, 0.142, 0.142, 14.204,
              tMat(barkUrl, 2, 10, { rough: 0.97 }))
          }
        }
        for (const pz of [1.14, 2.08]) {
          segMesh(-1.275, FLOOR_Y - 0.31, pz, 1.275, FLOOR_Y - 0.31, pz, 0.112, barkMatA)
        }
      }

      // --- 庭院：鳥屋/木桶/木箱/信箱/迎賓牌（愛心徽章、信封、舉旗小五金保留）---
      {
        const bhX = -2.36
        const bhZ = 2.58
        const bhBaseY = FLOOR_Y - 0.05
        cylL(bhX, bhZ, 0, 0, bhBaseY + 0.52, 0, 0.052, 0.052, 1.044, darkWoodMat)
        cylL(bhX, bhZ, 0, 0, bhBaseY + 1.04, 0, 0.212, 0.212, 0.064, [darkWoodMat, logEndMat, darkWoodMat])
        cylL(bhX, bhZ, 0, 0, bhBaseY + 1.24, 0, 0.174, 0.174, 0.364, birdMat)
        segMesh(bhX + 0.04, bhBaseY + 1.15, bhZ - 0.14, bhX + 0.08, bhBaseY + 1.15, bhZ - 0.27, 0.018, darkWoodMat)
        cylL(bhX, bhZ, 0, 0, bhBaseY + 1.43, 0, 0.274, 0.274, 0.054, gillMat)
        sphAt(bhX, bhBaseY + 1.54, bhZ, 0.584, 0.364, 0.584, capMatA)
        for (let i = 0; i < 3; i++) {
          const a = i * ((Math.PI * 2) / 3) + 0.5
          sphAt(bhX + Math.sin(a) * 0.20, bhBaseY + 1.60, bhZ + Math.cos(a) * 0.20, 0.114, 0.084, 0.114, spotMat)
        }
        cylL(-2.74, 3.06, 0, 0, bhBaseY + 0.28, 0, 0.2225, 0.2225, 0.544, [barrelMat, logEndMat, logEndMat])
        boxL(-2.98, 3.44, 0.32, 0, bhBaseY + 0.22, 0, 0.424, 0.424, 0.424, crateMat)
        boxL(-2.98, 3.44, 0.32, 0, bhBaseY + 0.42, 0, 0.454, 0.054, 0.454, woodBox())
        boxL(-2.98, 3.44, 0.32, 0, bhBaseY + 0.04, 0, 0.454, 0.054, 0.454, woodBox())
        const mbX = 2.26
        const mbZ = 2.48
        const mbYaw = -0.34
        cylL(mbX, mbZ, 0, 0, bhBaseY + 0.46, 0, 0.052, 0.052, 0.924, darkWoodMat)
        boxL(mbX, mbZ, mbYaw, 0, bhBaseY + 0.93, 0, 0.284, 0.064, 0.464, woodBox())
        boxL(mbX, mbZ, mbYaw, 0, bhBaseY + 1.08, 0, 0.284, 0.244, 0.444,
          [mailboxMat, mailboxMat, redEnamelMat, redEnamelMat, redEnamelMat, mailboxMat])
        qCylL(mbX, mbZ, mbYaw, 0, bhBaseY + 1.20, 0, 0.144, 0.434, redEnamelMat, Math.PI / 2)
        cylL(2.12, 2.58, 0, 0, bhBaseY + 0.26, 0, 0.032, 0.032, 0.524, darkWoodMat)
        addMesh(new BoxGeometry(0.384, 0.224, 0.049),
          [sideWood, sideWood, sideWood, sideWood, signMat, signMat], 2.13, bhBaseY + 0.44, 2.56, -0.50)
      }

      // --- 傘帽細節：11 顆白斑點（法線貼合）、外/內菌褶、石砌煙囪（y 含 CAP_LIFT）---
      {
        const spots: readonly [number, number, number][] = [
          [30, 2.05, 0.94], [102, 2.06, 0.92], [144, 2.04, 0.88], [216, 2.04, 0.88],
          [258, 2.06, 0.92], [328, 2.08, 0.96], [68, 3.04, 0.82], [146, 3.06, 0.84],
          [222, 3.06, 0.84], [324, 3.08, 0.82], [194, 3.48, 0.64],
        ]
        for (const [deg, y, dia] of spots) {
          const p = evalCapDome(y, deg * DEG)
          const mesh = sphAt(p.x - p.nx * 0.036, p.y + CAP_LIFT - p.ny * 0.036, p.z - p.nz * 0.036,
            dia + 0.012, 0.146, dia + 0.012, spotMat)
          mesh.quaternion.setFromUnitVectors(UP_VEC, new Vector3(p.nx, p.ny, p.nz).normalize())
        }
        for (let i = 0; i < 36; i++) {
          if (i <= 2 || i >= 34) continue
          const phi = (i / 36) * Math.PI * 2
          qBoxL(0, CZ, phi, 0, 1.20 + CAP_LIFT, 3.50, 0.046, 0.094, 0.924, gillMat, 0, 0.13)
        }
        const domeRings: readonly [number, number, number, number][] = [
          [2.82, 1.40, 2.52, 2.08], [2.52, 2.08, 1.72, 2.74], [1.72, 2.74, 0.56, 3.16],
        ]
        for (let i = 0; i < 24; i++) {
          if (i <= 1 || i >= 23) continue // Keep the rear window clear.
          const phi = (i / 24) * Math.PI * 2
          const sPhi = Math.sin(phi)
          const cPhi = Math.cos(phi)
          for (const [r0, y0, r1, y1] of domeRings) {
            segMesh(r0 * sPhi, y0 + CAP_LIFT, CZ + r0 * cPhi, r1 * sPhi, y1 + CAP_LIFT, CZ + r1 * cPhi, 0.028, gillMat)
          }
        }
        const tilt = -0.08
        const chim = (x: number, y: number, w: number, h: number, d: number, m: Material) => {
          const mesh = addMesh(new BoxGeometry(w, h, d), m, x, y + CAP_LIFT, 7.22)
          mesh.rotation.z = tilt
        }
        chim(2.144, 2.99, 0.564, 1.124, 0.604, stoneMatA)
        chim(2.20, 3.60, 0.644, 0.224, 0.684, stoneDarkA)
        chim(2.21, 3.76, 0.724, 0.114, 0.764, capMatA)
        chim(2.22, 3.86, 0.444, 0.104, 0.484, stoneLightA)
      }

      // --- 壁爐上段煙罩（領口/延伸段材質已在閣樓區塊改石紋）+ 劈柴疊（樹皮側 + 年輪端面）---
      {
        boxL(2.02, 7.16, 0.88, 0, FLOOR_Y + 2.26, 0.15, 0.784, 0.724, 0.284, stoneMatA)
        boxL(2.02, 7.16, 0.88, 0, FLOOR_Y + 2.94, 0.17, 0.624, 0.684, 0.234, stoneDarkA)
        for (let i = 0; i < 5; i++) {
          const row = i < 3 ? 0 : 1
          const col = i < 3 ? i - 1 : i - 3.5
          qCylL(1.48, 7.82, 0.40, col * 0.10, FLOOR_Y + 0.055 + row * 0.09, 0, 0.049, 0.324,
            [barkMatA, logEndMat, logEndMat], Math.PI / 2)
        }
      }

      // --- 書櫃書本側面：同座標 InstancedMesh 書脊紋，instanceColor 保留原書色（1 draw call）---
      {
        const tierYs = [FLOOR_Y + 0.06, FLOOR_Y + 0.49, FLOOR_Y + 0.92, FLOOR_Y + 1.35, 0.05]
        const bookColors = [0x9c323e, 0x2b5e8a, 0x3b7a4f, 0xc78938, 0x6f4382, 0xb8523d, 0x2e7d7b, 0xd4a948]
        const items: { x: number; y: number; z: number; w: number; h: number; tilt: number; col: number }[] = []
        for (let tier = 0; tier < 4; tier++) {
          const baseY = tierYs[tier] + 0.028
          for (let col = 0; col < 3; col++) {
            if (tier === 2 && col === 1) continue
            const colLeft = -1.18 + col * 0.82
            let cursor = colLeft + 0.03
            for (let b = 0; b < 7; b++) {
              if (cursor > colLeft + 0.68) break
              const seed = tier * 37 + col * 17 + b * 7
              const bw = 0.062 + rand(seed) * 0.032
              const bh = 0.22 + rand(seed + 1) * 0.12
              const tilt = b === 6 ? -0.17 : (rand(seed + 2) - 0.5) * 0.06
              items.push({
                x: cursor + bw / 2, y: baseY + bh / 2, z: 8.20 + 0.02 + (b & 1 ? 0.008 : -0.008),
                w: bw, h: bh, tilt, col: bookColors[(tier * 5 + col * 3 + b) % bookColors.length],
              })
              cursor += bw + 0.013
            }
          }
        }
        const bookMat = tMat(bookSpineUrl, 1, 1, { rough: 0.9 })
        const geo = new BoxGeometry(1, 1, 1)
        const inst = new InstancedMesh(geo, bookMat, items.length)
        const dummy = new Object3D()
        items.forEach((it, i) => {
          dummy.position.set(it.x, it.y, it.z)
          dummy.rotation.set(0, 0, it.tilt)
          dummy.scale.set(it.w + 0.004, it.h + 0.004, 0.224)
          dummy.updateMatrix()
          inst.setMatrixAt(i, dummy.matrix)
          inst.setColorAt(i, new Color(it.col))
        })
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true
        inst.receiveShadow = true
        inst.userData.noShadow = true
        parent.add(inst); meshes.push(inst); geos.add(geo)
      }

      // --- 壁爐架座鐘（木紋殼 + 生圖鐘面圓盤，同中心同朝向）---
      {
        const mantelY = FLOOR_Y + 1.18
        boxL(2.02, 7.16, 0.88, 0.04, mantelY + 0.15, -0.12, 0.184, 0.204, 0.104, woodBox())
        const [fx, fz] = localToWorld(2.02, 7.16, 0.88, 0.04, -0.193)
        addMesh(new CircleGeometry(0.066, 28), clockMat, fx, mantelY + 0.16, fz, 0.88 + Math.PI)
      }

      // --- 楓葉圓盾（單一生圖盾面，葉尖朝上，不疊任何花瓣幾何）與傘桶/折傘/手杖 ---
      {
        const phi = 141 * DEG
        const gx = 3.07 * Math.sin(phi)
        const gz = CZ + 3.07 * Math.cos(phi)
        qCylL(gx, gz, phi, 0, 0.16, -0.025, 0.214, 0.034, [darkWoodMat, darkWoodMat, shieldMat], Math.PI / 2)
        const umX = 1.90
        const umZ = 3.22
        const darkTop = tMat(leatherUrl, 1, 1, { tint: 0x4a382c, rough: 0.95 })
        cylL(umX, umZ, 0, 0, FLOOR_Y + 0.24, 0, 0.14, 0.14, 0.484,
          [tMat(umbrellaStandUrl, 2, 1, { rough: 0.82 }), darkTop, darkTop])
        segMesh(umX - 0.03, FLOOR_Y + 0.20, umZ, umX - 0.09, FLOOR_Y + 0.66, umZ + 0.04, 0.035,
          tMat(umbrellaFabricUrl, 2, 1, { rough: 0.9 }))
        sphAt(umX - 0.10, FLOOR_Y + 0.70, umZ + 0.05, 0.069, 0.069, 0.069, creamMatA)
        segMesh(umX + 0.04, FLOOR_Y + 0.18, umZ - 0.02, umX + 0.10, FLOOR_Y + 0.72, umZ - 0.05, 0.02, darkWoodMat)
        sphAt(umX + 0.11, FLOOR_Y + 0.74, umZ - 0.06, 0.069, 0.059, 0.069, brassMatA)
      }

      // --- 穹頂吊燈：吊鏈樹皮、黃銅 hub/燭台、深木圓輪與輻條、蠟燭奶油紋（火焰 glow 保留）---
      {
        const { x: chX, y: chY, z: chZ, radius: wheelR, arms } = CABIN_LAMP
        // A single ceiling rose covers the ends of all eight rafters.
        cylL(chX, chZ, 0, 0, 4.315, 0, .34, .29, .145, darkWoodMat)
        cylL(chX, chZ, 0, 0, 4.225, 0, .19, .105, .085, brassMatA)
        cylL(chX, chZ, 0, 0, (4.21 + chY) / 2, 0, 0.024, 0.024, 4.21 - chY, barkMatA)
        cylL(chX, chZ, 0, 0, chY + .18, 0, 0.102, 0.102, 0.094, brassMatA)
        for (let i = 0; i < arms; i++) {
          const a = (i / arms) * Math.PI * 2
          const nextA = ((i + 1) / arms) * Math.PI * 2
          segMesh(chX + Math.cos(a) * wheelR, chY, chZ + Math.sin(a) * wheelR,
            chX + Math.cos(nextA) * wheelR, chY, chZ + Math.sin(nextA) * wheelR, 0.04, darkWoodMat)
          segMesh(chX, chY + .18, chZ, chX + Math.cos(a) * wheelR, chY + 0.02, chZ + Math.sin(a) * wheelR, 0.015, barkMatA)
        }
        for (let i = 0; i < arms; i++) {
          const a = (i / arms) * Math.PI * 2
          const rx = chX + Math.cos(a) * wheelR
          const rz = chZ + Math.sin(a) * wheelR
          cylL(rx, rz, 0, 0, chY + 0.05, 0, 0.057, 0.057, 0.036, brassMatA)
          cylL(rx, rz, 0, 0, chY + 0.115, 0, 0.028, 0.028, 0.105, creamMatA)
        }
        sphAt(chX, chY - 0.16, chZ, 0.084, 0.084, 0.084, brassMatA)
      }
    }
  }

  return () => {
    for (const m of meshes) parent.remove(m)
    for (const g of geos) g.dispose()
    for (const m of mats) m.dispose()
    for (const t of textures) t.dispose()
  }
}

/** 傘帽細節：11 顆法線貼合白斑點、內外放射菌褶、穹頂木肋樑、傘緣 20 顆暖黃串燈、左後黃菇小塔樓、右後微傾煙囪。 */
function addMushroomCapDetails(put: Put, mushroom: Put, brick: Put, timber: Put) {
  // 1. 11 顆貼合外法線奶油白圓斑點（嚴格避開右後煙囪 phi=51° 與左後黃菇小塔樓 phi=292°）
  const spots: readonly [phiDeg: number, y: number, dia: number][] = [
    // 下環 6 顆
    [30,  2.05, 0.94],
    [102, 2.06, 0.92],
    [144, 2.04, 0.88],
    [216, 2.04, 0.88],
    [258, 2.06, 0.92],
    [328, 2.08, 0.96],
    // 上環 4 顆（原 308° 移至 324° 以完全避開 292° 黃菇小塔樓）
    [68,  3.04, 0.82],
    [146, 3.06, 0.84],
    [222, 3.06, 0.84],
    [324, 3.08, 0.82],
    // 頂側 1 顆
    [194, 3.48, 0.64],
  ]
  for (const [deg, y, dia] of spots) {
    const p = evalCapDome(y, deg * DEG)
    // 沿外法線反向內嵌 0.036m，使扁球邊緣 100% 沒入橘紅傘面、零浮空且不穿透內穹頂
    const embed = 0.036
    putOrientedBall(
      put, CREAM_SPOT,
      p.x - p.nx * embed, p.y - p.ny * embed, p.z - p.nz * embed,
      dia, 0.14, p.nx, p.ny, p.nz,
    )
  }

  // 8 根蜂蜜木穹頂弧肋樑（每隔 45° 從牆頂木環攀升至穹頂頂心）
  for (let i = 0; i < 8; i++) {
    if (i === 0 || i === 7) continue
    const phi = (i / 8) * Math.PI * 2 + Math.PI / 8
    const sPhi = Math.sin(phi)
    const cPhi = Math.cos(phi)
    const ribPts: readonly [number, number][] = [
      [2.84, 1.30], [2.72, 1.74], [2.26, 2.38], [1.46, 2.86], [0.22, 3.22],
    ]
    for (let k = 0; k < ribPts.length - 1; k++) {
      const [r0, y0] = ribPts[k]
      const [r1, y1] = ribPts[k + 1]
      putSegment(timber, HONEY, r0 * sPhi, y0, CZ + r0 * cPhi, r1 * sPhi, y1, CZ + r1 * cPhi, 0.088)
    }
  }
  // 16 段牆頂深木／蜂蜜木雙層環樑（y = 1.30，緊貼內壁頂緣與傘底交界）
  const ringSegs = 16
  const ringR = 2.84
  for (let i = 0; i < ringSegs; i++) {
    if (i === 0 || i === ringSegs - 1) continue
    const a0 = (i / ringSegs) * Math.PI * 2
    const a1 = ((i + 1) / ringSegs) * Math.PI * 2
    putSegment(
      timber, DARK_WOOD,
      ringR * Math.sin(a0), 1.30, CZ + ringR * Math.cos(a0),
      ringR * Math.sin(a1), 1.30, CZ + ringR * Math.cos(a1),
      0.13,
    )
  }

  // 4. 傘緣一圈 20 顆暖黃小串燈（fairy lights）＋微弧垂繩
  const lightCount = 20
  const lightR = 4.06
  const bulbPos = (idx: number): [number, number, number] => {
    const phi = ((idx + 0.5) / lightCount) * Math.PI * 2
    return [lightR * Math.sin(phi), 1.12, CZ + lightR * Math.cos(phi)]
  }
  for (let i = 0; i < lightCount; i++) {
    const [x0, y0, z0] = bulbPos(i)
    const [x1, y1, z1] = bulbPos((i + 1) % lightCount)
    // 小銅座＋暖黃燈泡
    put('log', DARK_WOOD, x0, y0 + 0.06, z0, 0.04, 0.06, 0.04)
    put('glow', 0xffe07d, x0, y0 - 0.015, z0, 0.115, 0.115, 0.115)
    // 兩段微弧垂繩連接相鄰串燈
    const mx = (x0 + x1) * 0.5
    const mz = (z0 + z1) * 0.5
    const my = (y0 + y1) * 0.5 - 0.085
    putSegment(put, BARK, x0, y0 + 0.05, z0, mx, my + 0.05, mz, 0.02)
    putSegment(put, BARK, mx, my + 0.05, mz, x1, y1 + 0.05, z1, 0.02)
  }

  // 6. 黃菇尖頂瞭望小塔樓（左後方肩部 phi = 292°，優雅探出呼應弓箭手村培訓中心剪影！）
  // 塔底設於 y = 2.81（位處 CAP_OUT y≈2.98 與 CAP_IN y≈2.15 之間，絕不穿進室內穹頂）
  const twPhi = 292 * DEG
  const twR = 2.55
  const twX = twR * Math.sin(twPhi) // ≈ -2.36
  const twZ = CZ + twR * Math.cos(twPhi) // ≈ 6.505
  // 灰石基座圓環＋奶油木圓形塔身
  brick('log', STONE_MID, twX, 2.98, twZ, 1.14, 0.34, 1.14)
  brick('log', STONE_DARK, twX, 3.16, twZ, 1.18, 0.08, 1.18)
  put('log', CREAM_WALL, twX, 3.56, twZ, 1.04, 0.80, 1.04)
  timber('log', DARK_WOOD, twX, 3.96, twZ, 1.16, 0.10, 1.16)
  // 6 根深木外露塔身直柱
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2
    timber('log', DARK_WOOD, twX + Math.sin(a) * 0.51, 3.56, twZ + Math.cos(a) * 0.51, 0.075, 0.82, 0.075)
  }
  // 2 扇暖黃發光十字小圓窗（朝前左迎向主吊橋 & 朝外側，精準貼合圓塔外壁）
  for (const wDeg of [205, 290]) {
    const wa = wDeg * DEG
    const wy = 3.58
    putLocal(timber, 'log', DARK_WOOD, twX, twZ, wa, 0, wy, 0.52, 0.38, 0.10, 0.38, 0, 0, Math.PI / 2)
    putLocal(put, 'glow', LANTERN_GLOW, twX, twZ, wa, 0, wy, 0.55, 0.27, 0.27, 0.08)
    putLocal(timber, 'box', WOOD, twX, twZ, wa, 0, wy, 0.575, 0.28, 0.032, 0.03)
    putLocal(timber, 'box', WOOD, twX, twZ, wa, 0, wy, 0.575, 0.032, 0.28, 0.02)
  }
  // 鮮黃尖頂小傘帽（層疊圓潤收尖＋柔亮黃緣＋4 顆奶油白點＋黃銅小尖飾）
  mushroom('log', YELLOW_CAP_RIM, twX, 4.02, twZ, 1.56, 0.08, 1.56)
  mushroom('ball', YELLOW_CAP, twX, 4.18, twZ, 1.58, 0.52, 1.58)
  mushroom('cone', YELLOW_CAP, twX, 4.52, twZ, 1.24, 0.66, 1.24)
  mushroom('cone', YELLOW_CAP_TIP, twX, 4.82, twZ, 0.64, 0.42, 0.64)
  put('log', BRASS, twX, 5.04, twZ, 0.055, 0.18, 0.055)
  put('ball', BRASS, twX, 5.14, twZ, 0.13, 0.13, 0.13)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.55
    mushroom('ball', CREAM_SPOT, twX + Math.sin(a) * 0.60, 4.28, twZ + Math.cos(a) * 0.60, 0.22, 0.16, 0.22)
  }

  // 7. 右後方微傾石砌小煙囪（對應室內壁爐 (2.02, 7.16) 同軸；底面上抬 0.10m 距 CAP_IN 淨空 >=4.5cm 且深嵌 CAP_OUT）＋3 團輕煙
  const chX = 2.14
  const chZ = 7.22
  const tilt = -0.08
  brick('box', STONE_MID, chX + 0.004, 2.99, chZ, 0.56, 1.12, 0.60, tilt)
  brick('box', STONE_DARK, chX + 0.06, 3.60, chZ, 0.64, 0.22, 0.68, tilt)
  put('box', CAP_RED_ORANGE, chX + 0.07, 3.76, chZ, 0.72, 0.11, 0.76, tilt)
  brick('box', STONE_LIGHT, chX + 0.08, 3.86, chZ, 0.44, 0.10, 0.48, tilt)
  // 飄散輕煙（完全落於 sun.shadow.camera 視錐內）
  put('ball', SMOKE, chX + 0.16, 4.16, chZ - 0.02, 0.26, 0.22, 0.26)
  put('ball', SMOKE, chX + 0.28, 4.42, chZ - 0.06, 0.34, 0.26, 0.32)
  put('ball', SMOKE, chX + 0.36, 4.68, chZ - 0.10, 0.38, 0.28, 0.36)
}

/** 大圓拱厚木門框、向外全開貼牆 168° 圓木雙開門，與門前獨立小橘菇圓拱雨簷＋吸頂暖黃半球燈。 */
function addFrontArchDoorAndCanopy(put: Put, timber: Put) {
  const archBaseY = 0.56
  const doorH = archBaseY - FLOOR_Y
  const doorMidY = (FLOOR_Y + archBaseY) / 2

  // 1. 大圓拱厚實木門框（內飾條內緣嚴格 x = ±0.98，深木主框內緣退至 ±0.99 避開共面 Z-fighting，外側涵蓋至 ±1.24）
  for (const side of [-1, 1]) {
    timber('box', DARK_WOOD, side * 1.115, doorMidY, 2.54, 0.25, doorH + 0.06, 0.62)
    timber('log', BARK, side * 1.15, doorMidY, 2.26, 0.14, doorH + 0.08, 0.14)
    timber('box', HONEY, side * 1.00, doorMidY, 2.54, 0.04, doorH + 0.04, 0.63)
  }
  // 橢圓拱門框（16 段連續重疊，相鄰段深度微錯防 Z-fighting；內緣拱頂 y = 1.045，拱肩由曲面 spandrel 無縫封實）
  const archSegs = 16
  for (let i = 0; i < archSegs; i++) {
    const a = ((i + 0.5) / archSegs) * Math.PI
    const rx = 1.07
    const ry = 0.54
    const ax = Math.cos(a) * rx
    const ay = archBaseY + Math.sin(a) * ry
    const tx = -Math.sin(a) * rx
    const ty = Math.cos(a) * ry
    const rotZ = Math.atan2(ty, tx)
    const stagger = (i % 3) * 0.009
    timber('box', DARK_WOOD, ax, ay, 2.54, 0.24, 0.11, 0.592 + stagger, rotZ)
    timber('box', HONEY, ax * 0.955, archBaseY + Math.sin(a) * (ry - 0.045), 2.54, 0.20, 0.038, 0.640 + stagger, rotZ)
  }

  // 2. 兩扇向外全開貼牆 168° 的厚實圓木門（左門朝 -X/-Z、右門朝 +X/-Z，門梢 (±1.851, 1.981) 完全退至左右灰石橋通道後方）
  const leafW = 0.86
  const leafH = doorH - 0.04
  const outAngle = ((168 - 90) * Math.PI) / 180 // 78° 大幅外折貼牆，釋放門廊通往灰石橋通道
  for (const side of [-1, 1]) {
    const hingeX = side * 1.01
    const hingeZ = 2.16
    const dirX = side * Math.sin(outAngle)
    const dirZ = -Math.cos(outAngle)
    const frontNx = -side * Math.cos(outAngle)
    const frontNz = -Math.sin(outAngle)
    const cx = hingeX + dirX * (leafW / 2)
    const cz = hingeZ + dirZ * (leafW / 2)
    const yaw = Math.atan2(-dirZ, dirX)
    // 橫向深木補強帶（正反各凸出主門板 5mm 防 Z-fighting，並與 BARK 門柱保持淨空）
    for (const dy of [-0.76, 0.0, 0.76]) {
      put('box', DARK_WOOD, cx, doorMidY + dy, cz, leafW + 0.01, 0.095, 0.10, 0, yaw)
    }
    // 豎向裝飾圓木條
    for (const t of [-0.28, 0, 0.28]) {
      put('log', CEDAR, cx + dirX * t, doorMidY, cz + dirZ * t, 0.052, leafH - 0.06, 0.052)
    }
    // 兩組黃銅絞鏈（微偏通道正面 10mm 兼顧立體感與門框 BARK 圓柱淨空）
    for (const dy of [-0.62, 0.62]) {
      put('box', BRASS, hingeX + dirX * 0.14 + frontNx * 0.01, doorMidY + dy, hingeZ + dirZ * 0.14 + frontNz * 0.01, 0.24, 0.065, 0.098, 0, yaw)
    }
    // 黃銅圓門把（靠近門梢）
    put('ball', BRASS, hingeX + dirX * (leafW - 0.15), doorMidY - 0.06, hingeZ + dirZ * (leafW - 0.15), 0.11, 0.11, 0.17, 0, yaw)
  }

  // 3. 門前獨立小橘菇圓拱雨簷（前探至 z = 1.18，低於主傘但不低於門楣 y = 1.02，暖奶油底緣＋中央吸頂暖黃半球燈）
  const canZ = 1.72
  const canDepth = 1.04
  // 左右深木弧撐（從橢圓拱門框腰部斜托小雨簷兩側，高於全開大門頂飾零穿模）
  for (const side of [-1, 1]) {
    putSegment(timber, DARK_WOOD, side * 0.96, 0.83, 2.28, side * 1.18, 1.05, 1.38, 0.08)
    timber('box', HONEY, side * 1.22, 1.05, canZ, 0.07, 0.07, canDepth + 0.04)
  }
  // 雨簷中央底部嵌入柔和暖黃吸頂半球燈（最低點 y = 1.03 >= 1.02，絕不撞頭）
  put('log', BRASS, 0, 1.16, 1.66, 0.34, 0.045, 0.34)
  put('glow', 0xffe288, 0, 1.10, 1.66, 0.28, 0.16, 0.28)
  // 雨簷前緣左右兩角微暖串燈（6 實例、0 新增 DC，與門廊及三大節慶門外掛飾皆保持安全淨空）
  for (const side of [-1, 1]) {
    put('log', BRASS, side * 1.22, 1.04, 1.24, 0.044, 0.055, 0.044)
    put('log', BARK, side * 1.22, 0.96, 1.24, 0.018, 0.12, 0.018)
    put('glow', 0xffe49c, side * 1.22, 0.87, 1.24, 0.125, 0.135, 0.125)
  }
}

/** 三扇透空窗（左右圓拱窗＋正後高處圓窗）之木框、十字格、室內布窗簾、窗外花台與室內踢腳線環。 */
function addStemWindowsAndTrims(put: Put, fabric: Put, timber: Put) {
  // 1. 左右對稱圓拱透空窗（中心 phi = 108° 右窗、252° 左窗；洞口 y ∈ [-0.82, 0.56]，上拱填角由曲面 spandrel 無縫封實）
  for (const [phiDeg, seed] of [[108, 19], [252, 47]] as const) {
    const phi = phiDeg * DEG
    const rMid = 3.24 // 參考局部原點半徑
    const wx = rMid * Math.sin(phi)
    const wz = CZ + rMid * Math.cos(phi)
    const winBot = -0.82
    const archStart = 0.10
    const sideTop = 0.14
    const sideH = sideTop - winBot
    const sideMidY = (winBot + sideTop) / 2
    const halfSpan = 0.75

    // 窗台厚蜂蜜木板（對齊 y = -0.82 實牆深度並向內外微挑）
    const sillLz = evalWallSpan(winBot, 0).zMid - rMid - 0.04
    putLocal(timber, 'box', DARK_WOOD, wx, wz, phi, 0, winBot, sillLz, halfSpan * 2 + 0.30, 0.09, 0.40)
    putLocal(timber, 'box', HONEY, wx, wz, phi, 0, winBot + 0.035, sillLz - 0.02, halfSpan * 2 + 0.34, 0.045, 0.42)
    // 左右厚實直木窗框（貼合收腰傾角，橫向涵蓋外牆洞口邊 0.835 至拱內緣 0.69，完整夾緊內外牆厚）
    const sideBotZ = evalWallSpan(winBot, 0.765).zMid
    const sideTopZ = evalWallSpan(sideTop, 0.765).zMid
    const sideLz = (sideBotZ + sideTopZ) * 0.5 - rMid
    const sideTiltX = Math.atan2(sideTopZ - sideBotZ, sideH)
    for (const s of [-1, 1]) {
      putLocal(timber, 'box', DARK_WOOD, wx, wz, phi, s * 0.765, sideMidY, sideLz, 0.15, sideH + 0.04, 0.30, 0, 0, sideTiltX)
      putLocal(timber, 'box', HONEY, wx, wz, phi, s * 0.705, sideMidY, sideLz, 0.04, sideH + 0.02, 0.31, 0, 0, sideTiltX)
    }
    // 上方圓拱深木＋蜂蜜木窗框（13 段連續重疊弧木，固定 lz = -0.134 包夾 spandrel 拱緣零漏縫，奇偶深度微錯防 Z-fighting）
    const archSegs = 13
    const ry = 0.44
    for (let i = 0; i < archSegs; i++) {
      const a = ((i + 0.5) / archSegs) * Math.PI
      const rx = halfSpan
      const lx = Math.cos(a) * rx
      const ay = archStart + Math.sin(a) * ry
      const rotZ = Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx)
      const lz = -0.134
      putLocal(timber, 'box', DARK_WOOD, wx, wz, phi, lx, ay, lz, 0.21, 0.11, 0.30 + (i & 1) * 0.01, rotZ)
      const inLx = Math.cos(a) * (rx - 0.045)
      const inAy = archStart + Math.sin(a) * (ry - 0.045)
      putLocal(timber, 'box', HONEY, wx, wz, phi, inLx, inAy, lz, 0.17, 0.036, 0.32 + (i & 1) * 0.01, rotZ)
    }
    // 細木十字窗格（對齊窗心中徑，頂端穩嵌拱頂木框內，保持 100% 透空賞景）
    const mullionLz = -0.06
    putLocal(timber, 'box', WOOD, wx, wz, phi, 0, -0.10, mullionLz, halfSpan * 2 - 0.06, 0.042, 0.05)
    putLocal(timber, 'box', WOOD, wx, wz, phi, 0, -0.15, mullionLz, 0.042, 1.32, 0.04)
    putLocal(put, 'ball', BRASS, wx, wz, phi, 0, -0.10, mullionLz, 0.07, 0.07, 0.07)

    // 室內微拉開暖色布窗簾（掛於內壁側 lz = -0.22，貼窗左右完全不遮窗景或侵入走道）
    putLocal(timber, 'log', DARK_WOOD, wx, wz, phi, 0, 0.60, -0.22, 0.042, halfSpan * 2 + 0.46, 0.042, Math.PI / 2)
    for (const s of [-1, 1]) {
      putLocal(put, 'ball', BRASS, wx, wz, phi, s * (halfSpan + 0.24), 0.60, -0.22, 0.08, 0.08, 0.08)
      // 上段微收布褶
      putLocal(fabric, 'box', CURTAIN_A, wx, wz, phi, s * (halfSpan + 0.04), 0.24, -0.22, 0.24, 0.68, 0.06, s * -0.08)
      putLocal(fabric, 'box', CURTAIN_B, wx, wz, phi, s * (halfSpan + 0.11), 0.24, -0.20, 0.14, 0.68, 0.07, s * -0.06)
      // 金橘束帶
      putLocal(put, 'box', BRASS, wx, wz, phi, s * (halfSpan + 0.08), -0.12, -0.22, 0.22, 0.05, 0.085)
      // 下段微張垂擺
      putLocal(fabric, 'box', CURTAIN_A, wx, wz, phi, s * (halfSpan + 0.05), -0.46, -0.22, 0.26, 0.66, 0.065, s * 0.06)
      putLocal(fabric, 'box', CURTAIN_B, wx, wz, phi, s * (halfSpan + 0.12), -0.46, -0.20, 0.15, 0.64, 0.07, s * 0.04)
    }

    // 窗外彩色花台（貼外牆側 lz = +0.26，低於窗台不遮視線）
    for (const s of [-1, 1]) {
      putLocal(put, 'box', BARK, wx, wz, phi, s * (halfSpan * 0.68), winBot - 0.25, 0.20, 0.08, 0.14, 0.20)
    }
    const flowers = [0xffa8bf, 0xffe27a, 0x8ad4ff, 0xff9d76, 0xd4a8ff]
    for (let i = 0; i < 6; i++) {
      const lx = ((i + 0.5) / 6 - 0.5) * (halfSpan * 2 - 0.12)
      const jitter = (rand(seed + i * 7) - 0.5) * 0.04
      putLocal(put, 'rock', i % 2 === 0 ? MOSS_LIGHT : MOSS_DARK, wx, wz, phi, lx, winBot + 0.03, 0.27, 0.22, 0.14, 0.18, i + seed)
      putLocal(put, 'ball', flowers[(i + seed) % flowers.length], wx, wz, phi, lx + jitter, winBot + 0.12 + rand(seed + i * 11) * 0.05, 0.30, 0.10, 0.10, 0.10)
    }
  }

  // 2. 正後高處透空圓窗（中心 phi = 0°, (0, 0.72, CZ + 3.08)，洞半徑 0.44m；四角填角由曲面 spandrel 無縫封實）
  const rcy = 0.72
  const rcz = CZ + 3.08
  const rr = 0.44
  const rrCenter = 0.465
  // 20 段連續重疊深木圓框（每段依實際收腰牆厚對齊 zMid，零漏縫）＋十字細木窗格＋黃銅釘
  const segs = 20
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2
    const lx = Math.cos(a) * rrCenter
    const ay = rcy + Math.sin(a) * rrCenter
    const zMid = evalWallSpan(ay, lx).zMid
    timber('box', DARK_WOOD, lx, ay, CZ + zMid, 0.105, 0.20, 0.28 + (i === 4 || i === 6 ? 0.012 : 0), a)
  }
  timber('box', WOOD, 0, rcy, rcz, rr * 2, 0.042, 0.05)
  timber('box', WOOD, 0, rcy, rcz, 0.042, rr * 2, 0.05)
  put('ball', BRASS, 0, rcy, rcz, 0.08, 0.08, 0.08)
  // 後圓窗室內微拉開短窗簾
  timber('log', DARK_WOOD, 0, rcy + rr + 0.10, rcz - 0.18, 0.038, 1.18, 0.038, Math.PI / 2)
  for (const s of [-1, 1]) {
    put('ball', BRASS, s * 0.60, rcy + rr + 0.10, rcz - 0.18, 0.07, 0.07, 0.07)
    fabric('box', CURTAIN_A, s * 0.48, rcy + 0.12, rcz - 0.195, 0.20, 0.68, 0.05, s * -0.10)
    put('box', BRASS, s * 0.50, rcy - 0.16, rcz - 0.18, 0.18, 0.042, 0.07)
  }
  // 後圓窗外小花槽＋小花
  for (const [fx, fcol] of [[-0.22, 0xffa8bf], [0, 0xffe27a], [0.22, 0x8ad4ff]] as const) {
    put('rock', MOSS_LIGHT, fx, rcy - rr - 0.02, rcz + 0.25, 0.18, 0.12, 0.18, fx * 5)
    put('ball', fcol, fx, rcy - rr + 0.06, rcz + 0.27, 0.09, 0.09, 0.09)
  }

  // 3. 室內底緣深木踢腳線環（避開大門洞 phi ∈ [158°, 202°]）
  const baseSegs = 28
  const baseR = 3.21
  for (let i = 0; i < baseSegs; i++) {
    const a0 = (i / baseSegs) * Math.PI * 2
    const a1 = ((i + 1) / baseSegs) * Math.PI * 2
    const midDeg = (((a0 + a1) * 0.5) / DEG) % 360
    if (midDeg > 158 && midDeg < 202) continue
    putSegment(
      timber, DARK_WOOD,
      baseR * Math.sin(a0), FLOOR_Y + 0.06, CZ + baseR * Math.cos(a0),
      baseR * Math.sin(a1), FLOOR_Y + 0.06, CZ + baseR * Math.cos(a1),
      0.08,
    )
  }
}

/** 門廊短橋（z ∈ [0.86, 2.50]，頂面嚴格 FLOOR_Y = -1.73，外側採收口短柱銜接灰石橋南欄並讓出 168° 全開大門與左右通道）。 */
function addPorchBridge(put: Put) {
  // 2. 橋底托樑、深插谷底支柱與交叉斜撐
  for (const side of [-1, 1]) {
    put('box', DARK_WOOD, side * 1.18, FLOOR_Y - 0.11, 1.12, 0.09, 0.16, 0.54)
    put('log', BARK, side * 1.54, FLOOR_Y - 0.20, 1.92, 0.18, 1.24, 0.18, 0, 0, Math.PI / 2)
    for (const pz of [1.14, 2.08]) {
      put('rock', MOSS_DARK, side * 1.04, FLOOR_Y - 0.62, pz, 0.44, 0.34, 0.44, pz)
    }
    putSegment(put, DARK_WOOD, side * 1.02, FLOOR_Y - 1.95, 1.14, 0, FLOOR_Y - 0.24, 1.14, 0.14)
    putSegment(put, DARK_WOOD, side * 1.02, FLOOR_Y - 1.95, 2.08, 0, FLOOR_Y - 0.24, 2.08, 0.14)
    putSegment(put, DARK_WOOD, side * 1.02, FLOOR_Y - 1.65, 1.14, side * 1.02, FLOOR_Y - 0.24, 2.08, 0.13)
  }
  // 3. 左右入口迎賓燈柱（x=±1.15, z=1.02）與外側灰石橋南欄收口短柱（x=±1.60, z=1.895，避開 168° 全開大門且不擋通道）
  const railTop = FLOOR_Y + 0.76
  for (const side of [-1, 1]) {
    const ix = side * 1.15
    const ox = side * 1.60
    // 入口迎賓燈柱（向外側懸掛暖燈，完全不擋通道）
    put('log', BRASS, ix, FLOOR_Y + 0.76, 1.02, 0.17, 0.06, 0.17)
    put('ball', BRASS, ix, FLOOR_Y + 2.23, 1.02, 0.15, 0.15, 0.15)
    put('box', BARK, ix + side * 0.13, FLOOR_Y + 2.08, 1.02, 0.34, 0.055, 0.06)
    putLantern(put, ix + side * 0.26, FLOOR_Y + 2.06, 1.02, 0.90, 0.12)

    // 門廊外側轉角收口短柱（緊鄰灰石橋南欄起點 (±1.66, 1.775) 自然收口，不留懸空斷條、不擋通道且零穿門板）
    const endPostZ = 1.895
    put('log', BRASS, ox, FLOOR_Y + 0.62, endPostZ, 0.098, 0.042, 0.098)
    put('box', HONEY, ox, railTop, endPostZ, 0.10, 0.06, 0.10)
    put('ball', BRASS, ox, railTop + 0.065, endPostZ, 0.072, 0.072, 0.072)
  }
}

/** 圓形室內原木地板、深插林谷支柱與大苔岩、青苔草緣小花、左前迷你蘑菇鳥屋與木桶箱、右前小紅愛心信箱與小擺飾。 */
function addFoundationAndYard(put: Put, mushroom: Put) {
  // 2. 屋底十字大托樑＋8 根 Ø 0.42 深插林谷粗木支柱＋交叉斜撐＋10 塊大苔岩
  for (const angle of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    put('log', BARK, 0, FLOOR_Y - 0.36, CZ, 0.28, 6.80, 0.28, Math.PI / 2, angle)
  }
  const postCount = 8
  const postR = 2.96
  for (let i = 0; i < postCount; i++) {
    const a = (i / postCount) * Math.PI * 2 + Math.PI / 8
    const px = postR * Math.sin(a)
    const pz = CZ + postR * Math.cos(a)
    put('log', BARK, px, FLOOR_Y - 8.1, pz, 0.42, 15.6, 0.42)
    put('box', DARK_WOOD, px, FLOOR_Y - 0.56, pz, 0.54, 0.24, 0.54, 0, a)
    // 斜撐向上支撐至屋底環樑
    const aNext = ((i + 1) / postCount) * Math.PI * 2 + Math.PI / 8
    const nx = postR * Math.sin(aNext)
    const nz = CZ + postR * Math.cos(aNext)
    putSegment(put, DARK_WOOD, px, FLOOR_Y - 2.35, pz, (px + nx) * 0.5, FLOOR_Y - 0.46, (pz + nz) * 0.5, 0.16)
    putSegment(put, DARK_WOOD, px, FLOOR_Y - 2.55, pz, px * 0.32, FLOOR_Y - 0.46, CZ + (pz - CZ) * 0.32, 0.17)
  }
  // 10 塊大苔岩緊擁基座，扎實嵌入林谷山壁（避開門廊正前方並嚴格壓在地板之下不冒出門檻）
  const boulderAngles = [12, 46, 80, 114, 146, 214, 246, 280, 314, 344]
  boulderAngles.forEach((deg, i) => {
    const a = deg * DEG
    const rr = 3.24 + (i % 2) * 0.32
    const rx = rr * Math.sin(a)
    const rz = CZ + rr * Math.cos(a)
    const h = 1.62 + (i % 3) * 0.24
    const ry = FLOOR_Y - 1.48 - (i % 2) * 0.20
    const w = 1.48 + (i % 2) * 0.26
    put('rock', i % 2 === 0 ? STONE_DARK : STONE_MID, rx, ry, rz, w, h, w * 0.94, i * 0.4, i * 1.1)
    put('rock', i % 2 === 0 ? MOSS_LIGHT : MOSS_DARK, rx, ry + h * 0.38, rz, w * 0.82, h * 0.30, w * 0.80, i * 0.7)
  })

  // 3. 青苔草地圓底座外環草丘＋16 朵彩色小花（避開門廊與前方北側石牆帶 phi ∈ [126°, 234°]，
  //    ±141° 草丘 (x≈±2.32, z≈2.64) 正壓石帽 z ∈ [northWallZ(x)-0.28, +0.28] 邊緣）
  const flowerColors = [0xffa8bf, 0xffe27a, 0x8ad4ff, 0xff9d76, 0xd4a8ff, 0xffffff]
  const tufts = 28
  for (let i = 0; i < tufts; i++) {
    const deg = (i / tufts) * 360
    if (deg > 126 && deg < 234) continue
    const phi = deg * DEG
    const r = 3.72 + (rand(i * 13) - 0.5) * 0.12
    const gx = r * Math.sin(phi)
    const gz = CZ + r * Math.cos(phi)
    put('rock', i % 2 === 0 ? MOSS_LIGHT : MOSS_DARK, gx, FLOOR_Y - 0.04, gz, 0.40, 0.20, 0.38, i * 0.9)
    if (i % 2 === 0 || deg < 126 || deg > 234) {
      const fcol = flowerColors[i % flowerColors.length]
      put('ball', fcol, gx + (rand(i + 7) - 0.5) * 0.16, FLOOR_Y + 0.08 + rand(i + 2) * 0.04, gz + (rand(i + 11) - 0.5) * 0.16, 0.10, 0.09, 0.10)
    }
  }

  // 4. 左前青苔草盤庭院：可愛迷你蘑菇造型鳥屋＋2 只小木桶／木箱＋迷你橘菇（完全不擋門廊與大門）
  // 4a. 迷你蘑菇造型鳥屋（中心 (-2.36, FLOOR_Y, 2.58)，距圓心 r=3.79 < 3.92）
  const bhX = -2.36
  const bhZ = 2.58
  const bhBaseY = FLOOR_Y - 0.05
  put('log', DARK_WOOD, bhX, bhBaseY + 0.52, bhZ, 0.10, 1.04, 0.10)
  put('log', HONEY, bhX, bhBaseY + 1.04, bhZ, 0.42, 0.06, 0.42)
  put('log', CREAM_WALL, bhX, bhBaseY + 1.24, bhZ, 0.34, 0.36, 0.34)
  // 深色圓鳥洞＋小棲木（朝前方偏右迎向大門）
  put('ball', 0x261814, bhX + 0.05, bhBaseY + 1.26, bhZ - 0.15, 0.12, 0.13, 0.07)
  putSegment(put, HONEY, bhX + 0.04, bhBaseY + 1.15, bhZ - 0.14, bhX + 0.08, bhBaseY + 1.15, bhZ - 0.27, 0.032)
  // 橘紅蘑菇小帽屋頂＋3 顆小白點
  put('log', CAP_WARM_RIM, bhX, bhBaseY + 1.43, bhZ, 0.54, 0.05, 0.54)
  put('ball', CAP_ORANGE, bhX, bhBaseY + 1.54, bhZ, 0.58, 0.36, 0.58)
  for (let i = 0; i < 3; i++) {
    const a = i * ((Math.PI * 2) / 3) + 0.5
    put('ball', CREAM_SPOT, bhX + Math.sin(a) * 0.20, bhBaseY + 1.60, bhZ + Math.cos(a) * 0.20, 0.11, 0.08, 0.11)
  }

  // 4b. 鳥屋旁 2 只冒險家小木桶與木箱
  const brX = -2.74
  const brZ = 3.06
  put('log', WOOD, brX, bhBaseY + 0.28, brZ, 0.42, 0.54, 0.42)
  put('log', BARK, brX, bhBaseY + 0.16, brZ, 0.44, 0.05, 0.44)
  put('log', BARK, brX, bhBaseY + 0.40, brZ, 0.44, 0.05, 0.44)
  put('log', HONEY, brX, bhBaseY + 0.55, brZ, 0.38, 0.03, 0.38)
  // 小木箱
  const crX = -2.98
  const crZ = 3.44
  put('plank', CEDAR, crX, bhBaseY + 0.22, crZ, 0.42, 0.42, 0.42, 0, 0.32)
  put('box', DARK_WOOD, crX, bhBaseY + 0.42, crZ, 0.45, 0.05, 0.45, 0, 0.32)
  put('box', DARK_WOOD, crX, bhBaseY + 0.04, crZ, 0.45, 0.05, 0.45, 0, 0.32)
  // 左前迷你小橘菇點綴（避開外移後之大門橘菇旗桿與鳥屋）
  putMiniMushroom(put, -2.10, bhBaseY, 2.49, 0.85, false)

  // 5. 右前青苔草盤庭院：小紅愛心信箱（帶白信封）＋迷你橘菇＋綠水靈＋迎賓小木牌
  // 5a. 小紅愛心信箱（中心 (2.26, FLOOR_Y, 2.48)，距圓心 r=3.81 < 3.92）
  const mbX = 2.26
  const mbZ = 2.48
  const mbYaw = -0.34 // 微朝門廊方向迎向訪客
  put('log', DARK_WOOD, mbX, bhBaseY + 0.46, mbZ, 0.10, 0.92, 0.10)
  putLocal(put, 'box', HONEY, mbX, mbZ, mbYaw, 0, bhBaseY + 0.93, 0, 0.28, 0.06, 0.46)
  // 鮮紅弧頂信箱本體（下方矩形＋上方圓筒弧頂）
  putLocal(put, 'box', MAILBOX_RED, mbX, mbZ, mbYaw, 0, bhBaseY + 1.08, 0, 0.28, 0.24, 0.44)
  putLocal(put, 'log', MAILBOX_RED, mbX, mbZ, mbYaw, 0, bhBaseY + 1.20, 0, 0.28, 0.43, 0.28, 0, 0, Math.PI / 2)
  // 信箱前蓋微開＋露出一封白色小信封＋小紅蠟封
  putLocal(put, 'box', 0x9b282e, mbX, mbZ, mbYaw, 0, bhBaseY + 0.96, -0.26, 0.26, 0.04, 0.22, 0, 0, 0.35)
  putLocal(put, 'box', 0xf8f3e6, mbX, mbZ, mbYaw, 0, bhBaseY + 1.07, -0.24, 0.20, 0.13, 0.03, 0, 0.08, -0.18)
  putLocal(put, 'ball', MAILBOX_RED, mbX, mbZ, mbYaw, 0, bhBaseY + 1.07, -0.26, 0.045, 0.045, 0.025)
  // 信箱側面可愛小愛心徽章（兩圓＋倒尖）與黃銅舉旗桿
  putLocal(put, 'ball', 0xffb3be, mbX, mbZ, mbYaw, -0.15, bhBaseY + 1.12, -0.02, 0.075, 0.075, 0.03)
  putLocal(put, 'ball', 0xffb3be, mbX, mbZ, mbYaw, -0.15, bhBaseY + 1.12, 0.04, 0.075, 0.075, 0.03)
  putLocal(put, 'box', 0xffb3be, mbX, mbZ, mbYaw, -0.15, bhBaseY + 1.08, 0.01, 0.03, 0.075, 0.075, 0, 0, Math.PI / 4)
  putLocal(put, 'log', BRASS, mbX, mbZ, mbYaw, 0.16, bhBaseY + 1.22, 0.06, 0.024, 0.26, 0.024)
  putLocal(put, 'box', 0xffe066, mbX, mbZ, mbYaw, 0.16, bhBaseY + 1.32, 0.01, 0.022, 0.08, 0.11)

  // 5b. 右前迷你橘菇、可愛小綠水靈與迎賓小木牌
  putMiniMushroom(put, 2.66, bhBaseY, 2.86, 0.92, false)
  // 可愛小綠水靈（(2.86, bhBaseY, 3.24)，圓潤果凍體＋頂端捲捲呆毛＋大眼睛）
  const slX = 2.86
  const slZ = 3.24
  mushroom('ball', SLIME_GREEN, slX, bhBaseY + 0.16, slZ, 0.36, 0.29, 0.34)
  mushroom('ball', 0x8be68f, slX, bhBaseY + 0.32, slZ + 0.02, 0.10, 0.12, 0.10)
  for (const s of [-1, 1]) {
    mushroom('ball', 0x1c281e, slX - 0.12 + s * 0.05, bhBaseY + 0.19, slZ - 0.11 - s * 0.03, 0.042, 0.055, 0.03)
  }
  // 迎賓小木牌（(2.12, bhBaseY, 2.58) 避開外移後之大門橘菇旗桿，斜面向門廊與右灰石橋訪客）
  put('log', DARK_WOOD, 2.12, bhBaseY + 0.26, 2.58, 0.06, 0.52, 0.06)
  put('plank', HONEY, 2.13, bhBaseY + 0.44, 2.56, 0.38, 0.22, 0.045, 0, -0.50)
  put('box', DARK_WOOD, 2.13, bhBaseY + 0.44, 2.56, 0.41, 0.035, 0.056, 0, -0.50)
}

/** 室內全套 7 區豪華傢俱（全數嚴守距步行區 x∈[-1.5,1.5], z∈[3.1,6.1] 至少 >=0.27m、零穿牆、零 Z-fighting）。 */
function addCabinInterior(put: Put, fabric: Put, mushroom: Put, brick: Put, timber: Put) {
  // 織毯底襯，圖面置於上方。
  fabric('box', 0x174039, -0.29, FLOOR_Y+.012, 6.61, 2.16, .022, 2.16, 0, -0.18)

  // === 區域 2：閣樓臥室橘菇主題溫馨小床（原一樓左後方，已搬上二樓） & 床頭小圓桌＋發光迷你橘菇小夜燈 ===
  const { x: bedX, z: bedZ, yaw: bedYaw } = LOFT_BED
  const bedBaseY = 1.45 // LOFT_Y 二樓地板面（與閣樓區塊 LOFT_Y 同值） // 局部 X 軸沿床長（1.64m），局部 Z 軸沿床寬（0.94m）
  // 四支圓木床柱＋頂端原木圓球
  for (const lx of [-0.78, 0.78]) {
    const isHead = lx < 0
    const postH = isHead ? 0.90 : 0.62
    for (const lz of [-0.43, 0.43]) {
      putLocal(timber, 'log', DARK_WOOD, bedX, bedZ, bedYaw, lx, bedBaseY + postH * 0.5, lz, 0.085, postH, 0.085)
      putLocal(put, 'ball', HONEY, bedX, bedZ, bedYaw, lx, bedBaseY + postH + 0.05, lz, 0.12, 0.12, 0.12)
    }
  }
  // 床頭板、床尾板與床框側板
  putLocal(put, 'box', HONEY, bedX, bedZ, bedYaw, -0.78, bedBaseY + 0.84, 0, 0.08, 0.07, 0.90)
  putLocal(timber, 'box', DARK_WOOD, bedX, bedZ, bedYaw, 0, bedBaseY + 0.24, 0, 1.56, 0.16, 0.88)
  // 2b. 床頭小圓桌（床頭東側窗邊）＋發光迷你橘菇小夜燈（縮小）
  const ntX = NIGHTSTAND.x
  const ntZ = NIGHTSTAND.z
  const ntTopY = bedBaseY + 0.54
  put('log', DARK_WOOD, ntX, bedBaseY + 0.26, ntZ, 0.09, 0.56, 0.09)
  put('box', DARK_WOOD, ntX, bedBaseY + 0.03, ntZ, 0.28, 0.06, 0.07)
  put('box', DARK_WOOD, ntX, bedBaseY + 0.025, ntZ, 0.07, 0.05, 0.28)
  putMiniMushroom(put, ntX, ntTopY + 0.025, ntZ, 0.55, true)

  // The four wooden feet share the upholstery's position and TV-facing angle.
  for (const x of [-.62, .62]) for (const z of [-.22, .22]) {
    putLocal(timber, 'log', DARK_WOOD, -1.54, 6.76, -1.76, x, FLOOR_Y + .07, z, .07, .14, .07)
  }

  // === 區域 3：左前方窗邊冒險家蜂蜜木書桌組＋有椅背小木椅 ===
  const dkX = -2.60
  const dkZ = 4.74
  const dkYaw = -0.31 // 局部 X = 0.52 桌深（+X 朝屋內），局部 Z = 1.26 桌寬
  const dkTopY = FLOOR_Y + 0.75 // -0.98 < 左窗台 -0.82
  // 桌板、抽屜前板與桌上用品只由貼圖模型建立，這裡保留桌架和五金。
  putLocal(timber, 'box', WOOD, dkX, dkZ, dkYaw, -0.02, dkTopY - 0.09, 0, 0.44, 0.12, 1.14)
  for (const lz of [-0.28, 0.28])
    putLocal(put, 'ball', BRASS, dkX, dkZ, dkYaw, 0.23, dkTopY - 0.09, lz, 0.045, 0.045, 0.045)
  for (const lx of [-0.20, 0.20]) {
    for (const lz of [-0.55, 0.55]) {
      putLocal(timber, 'log', DARK_WOOD, dkX, dkZ, dkYaw, lx, FLOOR_Y + 0.36, lz, 0.065, 0.72, 0.065)
    }
  }
  putLocal(mushroom, 'log', BRASS, dkX, dkZ, dkYaw, -0.08, dkTopY + 0.16, -0.47, 0.034, 0.22, 0.034)
  putLocal(put, 'glow', LANTERN_GLOW, dkX, dkZ, dkYaw, -0.08, dkTopY + 0.27, -0.47, 0.13, 0.13, 0.13)
  putLocal(put, 'log', 0xf6f3ea, dkX, dkZ, dkYaw, -0.12, dkTopY + 0.15, -0.30, 0.016, 0.18, 0.016, 0.32, 0.2)

  // 3b. 有椅背小木椅（中心 (-2.02, FLOOR_Y, 4.92), yaw = -0.18，面向 -X 書桌，椅背位於 +X 側）
  const chX = -2.02
  const chZ = 4.92
  const chYaw = -0.18
  // 前二椅腳
  for (const lz of [-0.14, 0.14]) {
    putLocal(put, 'log', DARK_WOOD, chX, chZ, chYaw, -0.14, FLOOR_Y + 0.22, lz, 0.045, 0.44, 0.045)
    // 後二立柱一路延伸作實木椅背（高 0.86m）
    putLocal(put, 'log', DARK_WOOD, chX, chZ, chYaw, 0.14, FLOOR_Y + 0.43, lz, 0.048, 0.86, 0.048)
  }
  // 椅腳下橫撐
  putLocal(put, 'box', DARK_WOOD, chX, chZ, chYaw, 0, FLOOR_Y + 0.16, 0.14, 0.28, 0.032, 0.032)
  putLocal(put, 'box', DARK_WOOD, chX, chZ, chYaw, 0, FLOOR_Y + 0.16, -0.14, 0.28, 0.032, 0.032)

  // === 區域 4：正後方升級版大滿書書櫃（中心 (0, FLOOR_Y, 8.20)，頂面 y = +0.05 < 後圓窗底 0.28）===
  const bkZ = 8.20
  const bkD = 0.38
  const bkTopY = 0.05
  const bkH = bkTopY - FLOOR_Y
  const bkMidY = (FLOOR_Y + bkTopY) / 2
  timber('plank', DARK_WOOD, 0, bkMidY, bkZ + 0.17, 2.50, bkH, 0.04)
  for (const sx of [-1.23, -0.41, 0.41, 1.23]) {
    timber('plank', WOOD, sx, bkMidY, bkZ - 0.005, 0.055, bkH - 0.01, bkD - 0.01)
  }
  const tierYs = [FLOOR_Y + 0.06, FLOOR_Y + 0.49, FLOOR_Y + 0.92, FLOOR_Y + 1.35, bkTopY]
  for (const sy of tierYs) {
    timber('plank', HONEY, 0, sy, bkZ, 2.54, 0.052, bkD + 0.03)
  }
  // 彩色錯落書本（4 層 × 3 欄，中欄第 2 層留給魔法藥水）
  const bookColors = [0x9c323e, 0x2b5e8a, 0x3b7a4f, 0xc78938, 0x6f4382, 0xb8523d, 0x2e7d7b, 0xd4a948]
  for (let tier = 0; tier < 4; tier++) {
    const baseY = tierYs[tier] + 0.028
    for (let col = 0; col < 3; col++) {
      if (tier === 2 && col === 1) continue
      const colLeft = -1.18 + col * 0.82
      let cursor = colLeft + 0.03
      for (let b = 0; b < 7; b++) {
        if (cursor > colLeft + 0.68) break
        const seed = tier * 37 + col * 17 + b * 7
        const bw = 0.062 + rand(seed) * 0.032
        const bh = 0.22 + rand(seed + 1) * 0.12
        const tilt = b === 6 ? -0.17 : (rand(seed + 2) - 0.5) * 0.06
        fabric('box', bookColors[(tier * 5 + col * 3 + b) % bookColors.length],
          cursor + bw / 2, baseY + bh / 2, bkZ + 0.02 + (b & 1 ? 0.008 : -0.008),
          bw, bh, 0.22, tilt)
        cursor += bw + 0.013
      }
    }
  }
  // 6 瓶紅／藍／綠／金發光魔法藥水瓶
  const potions: readonly [x: number, y: number, col: number, sz: number][] = [
    [-0.26, tierYs[2] + 0.03, 0xff5a6e, 0.12],
    [-0.08, tierYs[2] + 0.03, 0x5cc8ff, 0.14],
    [0.10,  tierYs[2] + 0.03, 0x72f59b, 0.115],
    [0.27,  tierYs[2] + 0.03, 0xffe066, 0.13],
    [-0.98, bkTopY + 0.03, 0x5cc8ff, 0.13],
    [0.98,  bkTopY + 0.03, 0xff6e7f, 0.12],
  ]
  for (const [px, py, pcol, sz] of potions) {
    put('glow', pcol, px, py + sz * 0.52, bkZ, sz, sz * 1.05, sz)
    put('log', 0xdde8ed, px, py + sz * 1.10, bkZ, sz * 0.42, sz * 0.40, sz * 0.42)
    put('log', HONEY, px, py + sz * 1.35, bkZ, sz * 0.36, sz * 0.20, sz * 0.36)
  }
  // 頂層中央：可愛迷你聖小熊木雕（頂高 y = 0.32，絕不遮擋後圓窗美景）
  const bearY = bkTopY + 0.026
  put('ball', HONEY, 0.65, bearY + 0.09, bkZ, 0.16, 0.17, 0.15)
  put('ball', HONEY, 0.65, bearY + 0.21, bkZ, 0.14, 0.13, 0.13)
  for (const s of [-1, 1]) {
    put('ball', CEDAR, 0.65 + s * 0.06, bearY + 0.265, bkZ, 0.052, 0.052, 0.045)
    put('ball', 0x2a1c18, 0.65 + s * 0.03, bearY + 0.22, bkZ - 0.062, 0.02, 0.02, 0.018)
  }
  put('ball', 0xffe07a, 0.65, bearY + 0.10, bkZ - 0.072, 0.062, 0.062, 0.035)
  // 頂層左小地球儀、右捲軸筒＋雙小綠植盆栽
  put('log', BRASS, 0.35, bearY + 0.03, bkZ, 0.12, 0.05, 0.12)
  put('log', BRASS, 0.35, bearY + 0.12, bkZ, 0.028, 0.14, 0.028, 0.28)
  mushroom('ball', 0x4ca3c9, 0.35, bearY + 0.17, bkZ, 0.18, 0.18, 0.18)
  put('log', BRASS, 0.35, bearY + 0.17, bkZ, 0.20, 0.018, 0.20, 0.28)
  // 捲軸筒（插 3 卷羊皮紙）
  put('log', WOOD, 0.44, bearY + 0.10, bkZ, 0.15, 0.20, 0.15)
  for (const [dx, dz, tilt] of [[-0.03, 0.02, 0.12], [0.03, -0.02, -0.14], [0, 0.03, 0.04]] as const) {
    put('log', 0xf3e6c8, 0.44 + dx, bearY + 0.17, bkZ + dz, 0.045, 0.24, 0.045, tilt)
  }
  for (const [px, side] of [[0.95, -1], [0.72, 1]] as const) { // 左盆栽移至天井段 x=0.95，右盆栽原位
    put('log', 0xa8553a, px, bearY + 0.07, bkZ, 0.15, 0.14, 0.15)
    put('rock', MOSS_LIGHT, px, bearY + 0.18, bkZ, 0.19, 0.16, 0.19, side * 2)
    put('ball', side < 0 ? 0xffa8bf : 0xffe27a, px, bearY + 0.26, bkZ, 0.075, 0.075, 0.075)
  }

  // === 區域 5：右後方升級版石砌圓拱壁爐（中心 (2.02, FLOOR_Y, 7.16), yaw = +0.88，爐口朝 -Z 面向廳心）===
  const fpX = 2.02
  const fpZ = 7.16
  const fpYaw = 0.88
  const mantelY = FLOOR_Y + 1.18 // -0.55
  // 爐底石台＋深暗背牆
  putLocal(brick, 'box', STONE_DARK, fpX, fpZ, fpYaw, 0, FLOOR_Y + 0.055, -0.02, 1.24, 0.11, 0.58)
  putLocal(put, 'box', 0x2f2826, fpX, fpZ, fpYaw, 0, FLOOR_Y + 0.56, 0.20, 0.82, 0.92, 0.13)
  // 左右厚實石砌壁爐柱
  for (const s of [-1, 1]) {
    putLocal(brick, 'box', STONE_LIGHT, fpX, fpZ, fpYaw, s * 0.46, FLOOR_Y + 0.34, -0.22, 0.31, 0.18, 0.08)
    putLocal(brick, 'box', STONE_DARK, fpX, fpZ, fpYaw, s * 0.46, FLOOR_Y + 0.70, -0.22, 0.31, 0.18, 0.08)
  }
  // 5 塊石砌圓拱爐口拱石（半圓弧橫跨爐口上方）
  for (let k = 0; k < 5; k++) {
    const a = ((k + 0.5) / 5) * Math.PI
    const ax = Math.cos(a) * 0.34
    const ay = FLOOR_Y + 0.84 + Math.sin(a) * 0.22
    const rotZ = a - Math.PI / 2
    putLocal(brick, 'box', k % 2 === 0 ? STONE_LIGHT : STONE_MID, fpX, fpZ, fpYaw, ax, ay, -0.04, 0.22, 0.17, 0.48 + (k & 1) * 0.01, rotZ)
  }
  putLocal(brick, 'box', STONE_MID, fpX, fpZ, fpYaw, 0, FLOOR_Y + 1.05, 0.04, 1.18, 0.18, 0.44)
  // 爐內交叉柴火＋低矮餘燼床（動畫火舌/火光在 forestCabinAppliances，皆在下爐口內）
  putLocal(put, 'glow', 0xff6e24, fpX, fpZ, fpYaw, 0, FLOOR_Y + 0.20, 0.0, 0.42, 0.16, 0.24)
  putLocal(put, 'glow', 0xffaa38, fpX, fpZ, fpYaw, -0.06, FLOOR_Y + 0.24, -0.02, 0.24, 0.15, 0.17)
  putLocal(put, 'glow', 0xffe07a, fpX, fpZ, fpYaw, 0.07, FLOOR_Y + 0.23, -0.01, 0.17, 0.13, 0.14)
  // 壁爐架陳列：雙黃銅燭台＋青瓷小花瓶＋復古小座鐘＋迷你橘菇擺飾
  for (const s of [-1, 1]) {
    putLocal(put, 'log', BRASS, fpX, fpZ, fpYaw, s * 0.50, mantelY + 0.08, -0.14, 0.085, 0.07, 0.085)
    putLocal(put, 'log', 0xf6ebd2, fpX, fpZ, fpYaw, s * 0.50, mantelY + 0.17, -0.14, 0.048, 0.13, 0.048)
    putLocal(put, 'glow', LANTERN_GLOW, fpX, fpZ, fpYaw, s * 0.50, mantelY + 0.26, -0.14, 0.072, 0.095, 0.072)
  }
  putLocal(put, 'log', 0x3e7a8c, fpX, fpZ, fpYaw, -0.24, mantelY + 0.13, -0.13, 0.11, 0.17, 0.11)
  putLocal(put, 'ball', 0xffa8bf, fpX, fpZ, fpYaw, -0.24, mantelY + 0.25, -0.13, 0.11, 0.095, 0.11)
  putLocal(put, 'box', HONEY, fpX, fpZ, fpYaw, 0.04, mantelY + 0.15, -0.12, 0.18, 0.20, 0.10)
  putLocal(put, 'ball', 0xf7eed6, fpX, fpZ, fpYaw, 0.04, mantelY + 0.16, -0.18, 0.12, 0.12, 0.025)
  const [mshX, mshZ] = localToWorld(fpX, fpZ, fpYaw, 0.28, -0.13)
  putMiniMushroom(put, mshX, mantelY + 0.045, mshZ, 0.45, false)
  // 壁爐架前緣垂掛兩隻紅底白滾邊可愛小聖誕襪
  for (const lx of [-0.32, 0.32]) {
    putLocal(fabric, 'box', 0xf8f3e8, fpX, fpZ, fpYaw, lx, mantelY - 0.07, -0.29, 0.11, 0.06, 0.06)
    putLocal(fabric, 'box', MAILBOX_RED, fpX, fpZ, fpYaw, lx, mantelY - 0.17, -0.29, 0.095, 0.16, 0.05)
    putLocal(fabric, 'ball', MAILBOX_RED, fpX, fpZ, fpYaw, lx + 0.04, mantelY - 0.24, -0.29, 0.14, 0.09, 0.06)
  }
  // 5b. 壁爐旁劈柴疊（(1.48, FLOOR_Y, 7.82), yaw = +0.40）
  for (let i = 0; i < 5; i++) {
    const row = i < 3 ? 0 : 1
    const col = i < 3 ? i - 1 : i - 3.5
    putLocal(put, 'log', i % 2 === 0 ? WOOD : BARK, 1.48, 7.82, 0.40, col * 0.10, FLOOR_Y + 0.055 + row * 0.09, 0, 0.095, 0.32, 0.095, 0, 0, Math.PI / 2)
  }

  // === 區域 6：右前方窗邊小圓茶几＋矮木凳＋圓軟坐墊＋冒險家大木寶箱 ===
  // 6a. 小圓茶几（(2.36, FLOOR_Y, 4.78)，桌高 0.56 -> 頂 -1.17 < 右窗台 -0.82）
  const ttX = -0.41 // 沙發與電視之間茶几（2026-12-19）
  const ttZ = 6.74
  const ttTopY = FLOOR_Y + 0.56
  put('log', CEDAR, ttX, FLOOR_Y + 0.22, ttZ, 0.42, 0.036, 0.42)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    putSegment(timber, DARK_WOOD, ttX + Math.cos(a) * 0.22, ttTopY - 0.02, ttZ + Math.sin(a) * 0.22,
      ttX + Math.cos(a) * 0.27, FLOOR_Y, ttZ + Math.sin(a) * 0.27, 0.046)
  }
  // 茶壺＋兩小茶杯＋白瓷盤迷你橘菇小蛋糕
  mushroom('ball', 0x568d9c, ttX - 0.10, ttTopY + 0.11, ttZ - 0.08, 0.17, 0.15, 0.17)
  mushroom('ball', 0x7cb3c2, ttX - 0.10, ttTopY + 0.19, ttZ - 0.08, 0.07, 0.045, 0.07)
  mushroom('log', 0x568d9c, ttX - 0.20, ttTopY + 0.13, ttZ - 0.08, 0.035, 0.11, 0.035, 0.85)
  mushroom('log', 0x457582, ttX - 0.01, ttTopY + 0.12, ttZ - 0.08, 0.03, 0.10, 0.03, -0.45)
  for (const [cx, cz] of [[0.14, -0.14], [0.16, 0.10]] as const) {
    put('log', 0xf6f0e2, ttX + cx, ttTopY + 0.06, ttZ + cz, 0.085, 0.075, 0.085)
    put('log', 0x8f4c2a, ttX + cx, ttTopY + 0.096, ttZ + cz, 0.068, 0.014, 0.068)
  }
  // 白瓷盤＋迷你橘菇小蛋糕
  put('log', 0xf9f6ef, ttX - 0.04, ttTopY + 0.036, ttZ + 0.14, 0.22, 0.022, 0.22)
  put('log', 0xf5deb3, ttX - 0.04, ttTopY + 0.08, ttZ + 0.14, 0.13, 0.07, 0.13)
  put('ball', CAP_ORANGE, ttX - 0.04, ttTopY + 0.13, ttZ + 0.14, 0.16, 0.09, 0.16)
  put('ball', 0xffffff, ttX - 0.04, ttTopY + 0.18, ttZ + 0.14, 0.04, 0.035, 0.04)

  // 6b. 矮木凳（(2.26, FLOOR_Y, 4.18)）
  const stX = 2.26
  const stZ = 4.18
  const stTopY = FLOOR_Y + 0.36
  put('log', CEDAR, stX, stTopY, stZ, 0.34, 0.05, 0.34)
  fabric('log', 0xa63a44, stX, stTopY + 0.032, stZ, 0.29, 0.035, 0.29)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    putSegment(timber, DARK_WOOD, stX + Math.cos(a) * 0.10, stTopY - 0.02, stZ + Math.sin(a) * 0.10,
      stX + Math.cos(a) * 0.15, FLOOR_Y, stZ + Math.sin(a) * 0.15, 0.042)
  }

  // 6c. 圓軟坐墊（(2.06, FLOOR_Y, 5.34)）
  fabric('log', CAP_ORANGE, 2.06, FLOOR_Y + 0.06, 5.34, 0.42, 0.11, 0.42)
  fabric('log', CREAM_SPOT, 2.06, FLOOR_Y + 0.125, 5.34, 0.36, 0.045, 0.36)

  // 6d. 冒險家大木寶箱（(2.66, FLOOR_Y, 5.76), yaw = +0.12，箱口朝 -X 面向屋內）
  const csX = 2.66
  const csZ = 5.76
  const csYaw = 0.12
  putLocal(put, 'plank', DARK_WOOD, csX, csZ, csYaw, 0, FLOOR_Y + 0.19, 0, 0.46, 0.38, 0.78)
  // 半圓拱箱蓋（以圓筒橫臥於頂部）
  putLocal(put, 'log', WOOD, csX, csZ, csYaw, 0, FLOOR_Y + 0.38, 0, 0.44, 0.768, 0.44, 0, 0, Math.PI / 2)
  // 三道黃銅包邊鐵帶＋正面大鎖扣
  for (const lz of [-0.34, 0, 0.34]) {
    putLocal(put, 'box', BRASS, csX, csZ, csYaw, 0, FLOOR_Y + 0.19, lz, 0.485, 0.39, 0.055)
    putLocal(put, 'log', BRASS, csX, csZ, csYaw, 0, FLOOR_Y + 0.38, lz, 0.465, 0.045, 0.465, 0, 0, Math.PI / 2)
  }
  putLocal(put, 'box', BRASS, csX, csZ, csYaw, -0.24, FLOOR_Y + 0.36, 0, 0.05, 0.14, 0.12)
  putLocal(put, 'ball', 0xffe48c, csX, csZ, csYaw, -0.27, FLOOR_Y + 0.35, 0, 0.045, 0.055, 0.045)

  // === 區域 7：玄關衣帽架、傘桶、小鞋凳、弧牆掛畫／楓葉盾／壁燈與穹頂大吊燈 ===
  // 7a. 玄關左木衣帽架（(-2.02, FLOOR_Y, 3.46)）＋棕色小冒險帽＋暖紅圍巾
  const crX = -2.02
  const crZ = 3.46
  put('box', DARK_WOOD, crX, FLOOR_Y + 0.04, crZ, 0.36, 0.06, 0.08)
  put('box', DARK_WOOD, crX, FLOOR_Y + 0.04, crZ, 0.08, 0.05, 0.36)
  timber('log', WOOD, crX, FLOOR_Y + 0.84, crZ, 0.07, 1.66, 0.07)
  put('ball', BRASS, crX, FLOOR_Y + 1.69, crZ, 0.09, 0.09, 0.09)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    putSegment(put, DARK_WOOD, crX, FLOOR_Y + 1.46, crZ, crX + Math.cos(a) * 0.17, FLOOR_Y + 1.60, crZ + Math.sin(a) * 0.17, 0.032)
  }
  // 棕色小冒險帽（掛於右側掛勾）
  put('log', 0x7c4a2b, crX + 0.13, FLOOR_Y + 1.61, crZ + 0.11, 0.32, 0.035, 0.32, -0.35, 0.4)
  put('ball', 0x6b3d22, crX + 0.16, FLOOR_Y + 1.66, crZ + 0.12, 0.18, 0.14, 0.18)
  put('log', BRASS, crX + 0.15, FLOOR_Y + 1.63, crZ + 0.12, 0.19, 0.024, 0.19, -0.35, 0.4)
  // 垂墜暖紅毛線圍巾（掛於前側掛勾）
  fabric('box', MAILBOX_RED, crX - 0.12, FLOOR_Y + 1.38, crZ + 0.13, 0.09, 0.36, 0.05, 0.08, 0.3)
  fabric('box', 0xdf585d, crX - 0.14, FLOOR_Y + 1.14, crZ + 0.15, 0.085, 0.22, 0.045, -0.06, 0.2)
  fabric('box', 0xf7e3be, crX - 0.14, FLOOR_Y + 1.01, crZ + 0.16, 0.085, 0.05, 0.045, -0.06, 0.2)

  // 7b. 玄關右圓木傘桶（(1.90, FLOOR_Y, 3.22)）＋紅白折傘＋冒險木手杖
  const umX = 1.90
  const umZ = 3.22
  put('log', WOOD, umX, FLOOR_Y + 0.24, umZ, 0.26, 0.48, 0.26)
  put('log', BRASS, umX, FLOOR_Y + 0.14, umZ, 0.275, 0.032, 0.275)
  put('log', BRASS, umX, FLOOR_Y + 0.38, umZ, 0.275, 0.032, 0.275)
  put('log', 0x3b2219, umX, FLOOR_Y + 0.475, umZ, 0.22, 0.02, 0.22)
  // 斜插紅白折傘與木手杖
  putSegment(put, MAILBOX_RED, umX - 0.03, FLOOR_Y + 0.20, umZ, umX - 0.09, FLOOR_Y + 0.66, umZ + 0.04, 0.065)
  put('ball', 0xf8f3e8, umX - 0.10, FLOOR_Y + 0.70, umZ + 0.05, 0.065, 0.065, 0.065)
  putSegment(put, HONEY, umX + 0.04, FLOOR_Y + 0.18, umZ - 0.02, umX + 0.10, FLOOR_Y + 0.72, umZ - 0.05, 0.036)
  put('ball', BRASS, umX + 0.11, FLOOR_Y + 0.74, umZ - 0.06, 0.065, 0.055, 0.065)

  // 7c. 玄關右小鞋凳（(2.34, FLOOR_Y, 3.68), yaw = -0.96）＋凳下一雙冒險小皮靴
  const shX = 2.34
  const shZ = 3.68
  const shYaw = -0.96
  putLocal(put, 'plank', HONEY, shX, shZ, shYaw, 0, FLOOR_Y + 0.41, 0, 0.62, 0.055, 0.30)
  for (const lx of [-0.25, 0.25]) {
    putLocal(put, 'plank', DARK_WOOD, shX, shZ, shYaw, lx, FLOOR_Y + 0.20, 0, 0.055, 0.40, 0.26)
  }
  putLocal(put, 'box', WOOD, shX, shZ, shYaw, 0, FLOOR_Y + 0.16, 0, 0.48, 0.035, 0.20)
  // 凳下一雙棕色小皮靴
  for (const lx of [-0.10, 0.10]) {
    putLocal(put, 'log', 0x6e3d24, shX, shZ, shYaw, lx, FLOOR_Y + 0.09, 0.02, 0.095, 0.16, 0.095)
    putLocal(put, 'box', 0x59301b, shX, shZ, shYaw, lx, FLOOR_Y + 0.035, -0.04, 0.095, 0.065, 0.15)
  }

  // 7d. 弧牆裝飾：魔法森林掛畫（phi=219°）、立體楓葉圓盾徽章（phi=141°）與 4 盞暖黃小壁燈
  const wallR = 3.07
  // 左前實心牆：魔法森林油畫
  {
    const phi = 219 * DEG
    const gx = wallR * Math.sin(phi)
    const gz = CZ + wallR * Math.cos(phi)
    const gy = 0.14
    putLocal(timber, 'box', DARK_WOOD, gx, gz, phi, 0, gy, 0, 0.72, 0.56, 0.05)
  }
  // 右前實心牆：立體金橘楓葉圓盾徽章
  {
    const phi = 141 * DEG
    const gx = wallR * Math.sin(phi)
    const gz = CZ + wallR * Math.cos(phi)
    const gy = 0.16
    putLocal(put, 'log', DARK_WOOD, gx, gz, phi, 0, gy, 0, 0.54, 0.05, 0.54, 0, 0, Math.PI / 2)
    putLocal(put, 'log', BRASS, gx, gz, phi, 0, gy, -0.015, 0.48, 0.04, 0.48, 0, 0, Math.PI / 2)
    putLocal(put, 'log', 0x6f2d34, gx, gz, phi, 0, gy, -0.025, 0.42, 0.03, 0.42, 0, 0, Math.PI / 2)
    // 楓葉只用生圖盾面紋樣，不疊矩形花瓣幾何（曾疊兩層紅矩形遮住楓葉）
  }
  // 4 盞暖黃小壁燈（phi = 228°, 132°, 282°, 78°，貼牆遠離步行區四角與窗框）
  for (const deg of [228, 132, 282, 78]) {
    const phi = deg * DEG
    const rear = deg === 78 || deg === 282 // 後牆燈抬至二樓高度並貼近圓牆，前牆燈維持原位
    const lampR = rear ? 2.88 : wallR
    const lx = lampR * Math.sin(phi)
    const lz = CZ + lampR * Math.cos(phi)
    const ly = rear ? 1.62 : 0.52
    putLocal(put, 'log', DARK_WOOD, lx, lz, phi, 0, ly, 0, 0.14, 0.045, 0.14, 0, 0, Math.PI / 2)
    putLocal(put, 'box', BRASS, lx, lz, phi, 0, ly, -0.075, 0.036, 0.036, 0.15)
    putLocal(put, 'glow', 0xffdf80, lx, lz, phi, 0, ly + 0.05, -0.14, 0.125, 0.145, 0.125)
    putLocal(put, 'cone', BRASS, lx, lz, phi, 0, ly + 0.14, -0.14, 0.20, 0.085, 0.20)
  }

  // 燈架、燭座與燈泡共用同一組定位。
  const { x: lampX, y: chY, z: lampZ, radius: wheelR, arms } = CABIN_LAMP
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2
    const rx = lampX + Math.cos(a) * wheelR
    const rz = lampZ + Math.sin(a) * wheelR
    put('glow', LANTERN_GLOW, rx, chY + 0.22, rz, 0.13, 0.16, 0.13)
  }
  // 中央主暖光球與黃銅底墜
  put('glow', WARM_BULB, lampX, chY - 0.02, lampZ, 0.26, 0.24, 0.26)
}

/**
 * 建立聖小熊專屬起點小屋（楓之谷經典「多層童話橘菇蘑菇屋」＋全套豪華傢俱）。
 * 若傳入 parent，會將自建光滑 LatheGeometry 與大門旗幟 Mesh 掛載於 parent，並回傳嚴格釋放資源之 dispose()。
 */
export function addHomeCabin(
  put: Put,
  parent?: Object3D,
  pbr?: PbrLike,
  tag?: (group: CabinPbrGroup) => Put,
): () => void {
  const use = (g: CabinPbrGroup): Put => (tag ? tag(g) : put)
  const brick = use('brick')
  const timber = use('timber')
  const fabric = use('fabric')
  const mushroom = use('mushroom')
  const disposeCustom = parent ? addCustomMushroomMeshes(put, parent, pbr) : () => {}
  addPorchBridge(put)
  addFoundationAndYard(put, mushroom)
  addFrontArchDoorAndCanopy(put, timber)
  addStemWindowsAndTrims(put, fabric, timber)
  const liftPut = (base: Put): Put => (shape, color, x, y, z, w, h, d, rz, ry, rx) =>
    base(shape, color, x, y + CAP_LIFT, z, w, h, d, rz, ry, rx)
  addMushroomCapDetails(liftPut(put), liftPut(mushroom), liftPut(brick), liftPut(timber))
  addCabinInterior(put, fabric, mushroom, brick, timber)
  return disposeCustom
}
