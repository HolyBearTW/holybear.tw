import {
  BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Euler, Float32BufferAttribute, FrontSide,
  LatheGeometry, Material, Mesh, MeshLambertMaterial, Object3D, PlaneGeometry, Quaternion,
  SRGBColorSpace, Texture, Vector2, Vector3
} from 'three'
import { createCrestBannerCanvas } from './forestBanners'
import type { Put } from './forestScene'

// 楓之谷經典童話「多層橘菇蘑菇屋」調色盤
const BARK = 0x4b2d26
const DARK_WOOD = 0x5c372a
const WOOD = 0x824c32
const CEDAR = 0x9e5e3b
const HONEY = 0xc98a4f
const PLANK_TONES = [0x92593b, 0xa26643, 0x865035, 0xad7049, 0x985e3d]
const CREAM_WALL = 0xf0e3c6
const CREAM_SPOT = 0xf8f0dc
const CREAM_GILL_A = 0xf3e4be
const CREAM_GILL_B = 0xe7d2a4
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
const FLOOR_Y = -1.73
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
  [3.06,  1.32, 0xe5d4ae],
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
  [2.86,  1.32, 0xeee0ba],
]

// 蘑菇莖 8 段透空開洞切分（phi=0 為 +Z 後圓窗、phi=π 為 -Z 正前大圓拱門；開洞段採 24 細分與曲面填角逐點吻合）
const STEM_SEGMENTS: readonly { startDeg: number; endDeg: number; bands: readonly (readonly [number, number])[]; segs: number }[] = [
  { startDeg: -9.5,  endDeg: 9.5,   bands: [[-1.80, 0.28], [1.16, 1.32]], segs: 24 }, // 1. 後圓窗段
  { startDeg: 9.5,   endDeg: 94.0,  bands: [[-1.80, 1.32]],               segs: 18 }, // 2. 右後實心牆
  { startDeg: 94.0,  endDeg: 122.0, bands: [[-1.80, -0.82], [0.56, 1.32]], segs: 24 }, // 3. 右圓拱窗段
  { startDeg: 122.0, endDeg: 159.4, bands: [[-1.80, 1.32]],               segs: 10 }, // 4. 右前實心牆
  { startDeg: 159.4, endDeg: 200.6, bands: [[1.02, 1.32]],                segs: 24 }, // 5. 正前大圓拱門額
  { startDeg: 200.6, endDeg: 238.0, bands: [[-1.80, 1.32]],               segs: 10 }, // 6. 左前實心牆
  { startDeg: 238.0, endDeg: 266.0, bands: [[-1.80, -0.82], [0.56, 1.32]], segs: 24 }, // 7. 左圓拱窗段
  { startDeg: 266.0, endDeg: 350.5, bands: [[-1.80, 1.32]],               segs: 18 }, // 8. 左後實心牆
]

// 外傘殼 CAP_OUT（下緣保留一圈明亮柔暖奶油邊，向上漸層為鮮橘紅與焦糖橘紅；極點 r=0.002 防暗斑）
const CAP_OUT: readonly ProfileNode[] = [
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
]

// 室內穹頂 CAP_IN（由頂心往下遞減 → 法線朝內下；極點 r=0.002 防退化法線）
const CAP_IN: readonly ProfileNode[] = [
  [0.002, 3.28, 0xefe0ba],
  [0.34,  3.24, 0xf0e1bc],
  [0.98,  3.09, 0xf1e3bf],
  [1.66,  2.82, 0xf2e4c1],
  [2.20,  2.48, 0xf3e5c3],
  [2.58,  2.12, 0xf4e6c5],
  [2.82,  1.78, 0xf4e7c6],
  [2.90,  1.48, 0xf5e8c8],
  [2.86,  1.28, 0xf5e8c8],
]

// 光滑圓潤青苔草地圓底座 Profile（頂面壓在 FLOOR_Y - 0.055 以下避免與門廊／室內地板共面 Z-fighting）
const GRASS_BASE: readonly ProfileNode[] = [
  [0.002, FLOOR_Y - 0.62, 0x3b6a3f],
  [3.22,  FLOOR_Y - 0.58, 0x3d6e41],
  [3.70,  FLOOR_Y - 0.42, 0x457d46],
  [3.94,  FLOOR_Y - 0.19, 0x52924c],
  [3.88,  FLOOR_Y - 0.06, 0x62a452],
  [3.42,  FLOOR_Y - 0.055, 0x5c9b4f],
  [3.16,  FLOOR_Y - 0.14, 0x4b8045],
  [0.002, FLOOR_Y - 0.15, 0x457441],
]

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
  const node = evalMonotonicProfile(dome, y)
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
    y: node.y,
    z: CZ + node.r * cPhi,
    nx,
    ny,
    nz,
  }
}

/** 建立並掛載自訂光滑 Mesh（合併外莖、內莖、外傘帽、室內穹頂、草地圓底座、大門成對橘菇旗幟），回傳嚴格 dispose 函式。 */
function addCustomMushroomMeshes(put: Put, parent: Object3D): () => void {
  const meshes: Mesh[] = []
  const geos = new Set<BufferGeometry>()
  const mats = new Set<Material>()
  const textures = new Set<Texture>()

  const mount = (geo: BufferGeometry, mat: Material, x: number, y: number, z: number, ry = 0) => {
    const mesh = new Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.rotation.y = ry
    mesh.castShadow = mesh.receiveShadow = false
    mesh.userData.noShadow = true
    parent.add(mesh)
    meshes.push(mesh)
    geos.add(geo)
    mats.add(mat)
    return mesh
  }

  // 共用光滑頂點色材質（外殼與內殼分別配置，方便日後微調且均由 Set 統一釋放）
  const outerMat = new MeshLambertMaterial({ vertexColors: true, side: FrontSide })
  const innerMat = new MeshLambertMaterial({ vertexColors: true, side: FrontSide })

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
  mount(mergeGeometries(outSlices), outerMat, 0, 0, CZ)
  mount(mergeGeometries(inSlices), innerMat, 0, 0, CZ)

  // 2. 外傘殼（下緣帶柔暖奶油亮邊）與室內穹頂
  mount(buildSmoothLathe(CAP_OUT, 48, 1), outerMat, 0, 0, CZ)
  mount(buildSmoothLathe(CAP_IN, 40, -1), innerMat, 0, 0, CZ)

  // 3. 光滑青苔草地圓底座與室內地板深木圓底襯板（48 邊圓：邊心距 3.253m > 內牆 3.24m 封死踢腳線旁板縫，外接半徑 3.26m < 外牆 3.412m 絕不外凸）
  mount(buildSmoothLathe(GRASS_BASE, 48, 1), outerMat, 0, 0, CZ)
  mount(
    new CylinderGeometry(3.26, 3.26, 0.028, 48),
    new MeshLambertMaterial({ color: DARK_WOOD }),
    0,
    FLOOR_Y - 0.030,
    CZ,
  )

  // 4. 大門兩側成對紅底金邊橘菇直立小旗幟（立於 168° 全開大門外側草盤邊緣，重用 createCrestBannerCanvas('mushroom')）
  if (typeof document !== 'undefined') {
    const bannerGeo = new PlaneGeometry(0.40, 0.55)
    const bannerTex = new CanvasTexture(createCrestBannerCanvas('mushroom'))
    bannerTex.colorSpace = SRGBColorSpace
    textures.add(bannerTex)
    const bannerMat = new MeshLambertMaterial({
      map: bannerTex,
      alphaTest: 0.45,
      side: DoubleSide,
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
      // 懸旗短橫桿（伸向旗面中心）
      const armZ = pz - 0.08
      put('log', WOOD, px, FLOOR_Y + 2.06, armZ, 0.045, 0.50, 0.045, Math.PI / 2, side * 0.16)
      for (const end of [-1, 1]) {
        const ex = px + end * 0.26 * Math.cos(side * 0.16)
        const ez = armZ - end * 0.26 * Math.sin(side * 0.16)
        put('ball', BRASS, ex, FLOOR_Y + 2.06, ez, 0.068, 0.068, 0.068)
      }
      // 垂掛橘菇燕尾小旗（頂緣在 FLOOR_Y + 2.04，底尖在 FLOOR_Y + 1.49）
      mount(bannerGeo, bannerMat, px, FLOOR_Y + 1.765, armZ, yaw)
    }
  }

  return () => {
    for (const m of meshes) parent.remove(m)
    for (const g of geos) g.dispose()
    for (const m of mats) m.dispose()
    for (const t of textures) t.dispose()
  }
}

/** 傘帽細節：11 顆法線貼合白斑點、內外放射菌褶、穹頂木肋樑、傘緣 20 顆暖黃串燈、閣樓天窗、左後黃菇小塔樓、右後微傾煙囪。 */
function addMushroomCapDetails(put: Put) {
  // 1. 11 顆貼合外法線奶油白圓斑點（嚴格避開正前天窗 phi=180°、右後煙囪 phi=51° 與左後黃菇小塔樓 phi=292°）
  const spots: readonly [phiDeg: number, y: number, dia: number][] = [
    // 下環 6 顆
    [18,  2.05, 0.94],
    [102, 2.06, 0.92],
    [144, 2.04, 0.88],
    [216, 2.04, 0.88],
    [258, 2.06, 0.92],
    [328, 2.08, 0.96],
    // 上環 4 顆（原 308° 移至 336° 以完全避開 292° 黃菇小塔樓）
    [68,  3.04, 0.82],
    [146, 3.06, 0.84],
    [222, 3.06, 0.84],
    [336, 3.08, 0.82],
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

  // 2. 外傘底 36 片放射狀淺奶油菌褶（r: 3.04 -> 3.96, y: 1.26 -> 1.14，沿徑向微下傾貼合傘底）
  const outerGills = 36
  for (let i = 0; i < outerGills; i++) {
    const phi = (i / outerGills) * Math.PI * 2
    const col = i % 2 === 0 ? CREAM_GILL_A : CREAM_GILL_B
    putLocal(put, 'box', col, 0, CZ, phi, 0, 1.20, 3.50, 0.042, 0.09, 0.92, 0, 0, 0.13)
  }

  // 3. 室內穹頂 24 道×3 段放射菌褶 + 8 根蜂蜜木穹頂弧肋樑 + 16 段牆頂木環樑（y = 1.30）
  const innerGills = 24
  const domeRings: readonly [r0: number, y0: number, r1: number, y1: number][] = [
    [2.82, 1.40, 2.52, 2.08],
    [2.52, 2.08, 1.72, 2.74],
    [1.72, 2.74, 0.56, 3.16],
  ]
  for (let i = 0; i < innerGills; i++) {
    const phi = (i / innerGills) * Math.PI * 2
    const sPhi = Math.sin(phi)
    const cPhi = Math.cos(phi)
    const col = i % 2 === 0 ? CREAM_GILL_A : CREAM_GILL_B
    for (const [r0, y0, r1, y1] of domeRings) {
      putSegment(put, col, r0 * sPhi, y0, CZ + r0 * cPhi, r1 * sPhi, y1, CZ + r1 * cPhi, 0.052)
    }
  }
  // 8 根蜂蜜木穹頂弧肋樑（每隔 45° 從牆頂木環攀升至穹頂頂心）
  for (let i = 0; i < 8; i++) {
    const phi = (i / 8) * Math.PI * 2 + Math.PI / 8
    const sPhi = Math.sin(phi)
    const cPhi = Math.cos(phi)
    const ribPts: readonly [number, number][] = [
      [2.84, 1.30], [2.72, 1.74], [2.26, 2.38], [1.46, 2.86], [0.22, 3.22],
    ]
    for (let k = 0; k < ribPts.length - 1; k++) {
      const [r0, y0] = ribPts[k]
      const [r1, y1] = ribPts[k + 1]
      putSegment(put, HONEY, r0 * sPhi, y0, CZ + r0 * cPhi, r1 * sPhi, y1, CZ + r1 * cPhi, 0.088)
    }
  }
  // 16 段牆頂深木／蜂蜜木雙層環樑（y = 1.30，緊貼內壁頂緣與傘底交界）
  const ringSegs = 16
  const ringR = 2.84
  for (let i = 0; i < ringSegs; i++) {
    const a0 = (i / ringSegs) * Math.PI * 2
    const a1 = ((i + 1) / ringSegs) * Math.PI * 2
    putSegment(
      put, DARK_WOOD,
      ringR * Math.sin(a0), 1.30, CZ + ringR * Math.cos(a0),
      ringR * Math.sin(a1), 1.30, CZ + ringR * Math.cos(a1),
      0.13,
    )
  }

  // 4. 傘緣一圈 20 顆暖黃小串燈（fairy lights）＋微弧垂繩（正前門雨簷區微抬閃避）
  const lightCount = 20
  const lightR = 4.06
  const bulbPos = (idx: number): [number, number, number] => {
    const phi = ((idx + 0.5) / lightCount) * Math.PI * 2
    // 正前方 phi ≈ π（門前小橘菇雨簷區）微抬 0.16m，繞過門簷上緣不穿模
    const dFront = Math.abs(Math.atan2(Math.sin(phi - Math.PI), Math.cos(phi - Math.PI)))
    const lift = dFront < 0.34 ? 0.16 * Math.cos((dFront / 0.34) * (Math.PI / 2)) : 0
    return [lightR * Math.sin(phi), 1.12 + lift, CZ + lightR * Math.cos(phi)]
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

  // 5. 正前方發光閣樓天窗（Dormer，中心 (0, 1.88, 1.72)，深嵌橘紅傘帽前斜面）
  const dmZ = 1.72
  const dmY = 1.88
  // 深木內匣埋進傘帽防止側邊漏縫
  put('box', CREAM_WALL, 0, dmY - 0.04, dmZ + 0.24, 0.86, 0.72, 0.56)
  // 發光暖黃圓拱窗面（下方矩形＋上方圓拱）
  put('lightBox', LANTERN_GLOW, 0, dmY - 0.11, dmZ - 0.03, 0.62, 0.44, 0.04)
  put('glow', LANTERN_GLOW, 0, dmY + 0.10, dmZ - 0.02, 0.62, 0.56, 0.08)
  // 左右直窗框、窗台與細木十字格
  for (const s of [-1, 1]) {
    put('box', DARK_WOOD, s * 0.35, dmY - 0.08, dmZ - 0.02, 0.09, 0.54, 0.14)
  }
  put('box', HONEY, 0, dmY - 0.37, dmZ - 0.05, 0.88, 0.08, 0.22)
  put('box', WOOD, 0, dmY - 0.05, dmZ - 0.06, 0.64, 0.045, 0.05)
  put('box', WOOD, 0, dmY + 0.04, dmZ - 0.06, 0.045, 0.68, 0.04)
  // 圓拱木框（7 段弧木）
  for (let k = 0; k < 7; k++) {
    const a = ((k + 0.5) / 7) * Math.PI
    const ax = Math.cos(a) * 0.35
    const ay = dmY + 0.11 + Math.sin(a) * 0.31
    put('box', DARK_WOOD, ax, ay, dmZ - 0.02, 0.16, 0.08, 0.15 + (k & 1) * 0.01, a - Math.PI / 2)
  }
  // 小橘菇閣樓天窗雨簷＋2 顆小白圓點
  put('ball', CAP_RED_ORANGE, 0, dmY + 0.46, dmZ + 0.06, 1.16, 0.44, 0.86)
  put('log', CAP_WARM_RIM, 0, dmY + 0.35, dmZ + 0.06, 1.10, 0.06, 0.78)
  for (const s of [-1, 1]) {
    put('ball', CREAM_SPOT, s * 0.28, dmY + 0.54, dmZ - 0.18, 0.17, 0.11, 0.14)
  }
  // 閣樓天窗下迷你花台與小花
  put('box', CEDAR, 0, dmY - 0.46, dmZ - 0.12, 0.76, 0.13, 0.18)
  for (const [fx, fcol] of [[-0.22, 0xffa8bf], [0, 0xffe27a], [0.22, 0x8ad4ff]] as const) {
    put('rock', MOSS_LIGHT, fx, dmY - 0.37, dmZ - 0.12, 0.17, 0.11, 0.16, fx * 4)
    put('ball', fcol, fx, dmY - 0.29, dmZ - 0.14, 0.09, 0.09, 0.09)
  }

  // 6. 黃菇尖頂瞭望小塔樓（左後方肩部 phi = 292°，優雅探出呼應弓箭手村培訓中心剪影！）
  // 塔底設於 y = 2.66（位處 CAP_OUT y≈2.98 與 CAP_IN y≈2.15 之間，絕不穿進室內穹頂）
  const twPhi = 292 * DEG
  const twR = 2.55
  const twX = twR * Math.sin(twPhi) // ≈ -2.36
  const twZ = CZ + twR * Math.cos(twPhi) // ≈ 6.505
  // 灰石基座圓環＋奶油木圓形塔身
  put('log', STONE_MID, twX, 2.90, twZ, 1.14, 0.50, 1.14)
  put('log', STONE_DARK, twX, 3.16, twZ, 1.18, 0.08, 1.18)
  put('log', CREAM_WALL, twX, 3.56, twZ, 1.04, 0.80, 1.04)
  put('log', DARK_WOOD, twX, 3.96, twZ, 1.16, 0.10, 1.16)
  // 6 根深木外露塔身直柱
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2
    put('log', DARK_WOOD, twX + Math.sin(a) * 0.51, 3.56, twZ + Math.cos(a) * 0.51, 0.075, 0.82, 0.075)
  }
  // 2 扇暖黃發光十字小圓窗（朝前左迎向主吊橋 & 朝外側，精準貼合圓塔外壁）
  for (const wDeg of [205, 290]) {
    const wa = wDeg * DEG
    const wy = 3.58
    putLocal(put, 'log', DARK_WOOD, twX, twZ, wa, 0, wy, 0.52, 0.38, 0.10, 0.38, 0, 0, Math.PI / 2)
    putLocal(put, 'glow', LANTERN_GLOW, twX, twZ, wa, 0, wy, 0.55, 0.27, 0.27, 0.08)
    putLocal(put, 'box', WOOD, twX, twZ, wa, 0, wy, 0.575, 0.28, 0.032, 0.03)
    putLocal(put, 'box', WOOD, twX, twZ, wa, 0, wy, 0.575, 0.032, 0.28, 0.02)
  }
  // 鮮黃尖頂小傘帽（層疊圓潤收尖＋柔亮黃緣＋4 顆奶油白點＋黃銅小尖飾）
  put('log', YELLOW_CAP_RIM, twX, 4.02, twZ, 1.56, 0.08, 1.56)
  put('ball', YELLOW_CAP, twX, 4.18, twZ, 1.58, 0.52, 1.58)
  put('cone', YELLOW_CAP, twX, 4.52, twZ, 1.24, 0.66, 1.24)
  put('cone', YELLOW_CAP_TIP, twX, 4.82, twZ, 0.64, 0.42, 0.64)
  put('log', BRASS, twX, 5.04, twZ, 0.055, 0.18, 0.055)
  put('ball', BRASS, twX, 5.14, twZ, 0.13, 0.13, 0.13)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.55
    put('ball', CREAM_SPOT, twX + Math.sin(a) * 0.60, 4.28, twZ + Math.cos(a) * 0.60, 0.22, 0.16, 0.22)
  }

  // 7. 右後方微傾石砌小煙囪（對應室內壁爐 (2.02, 7.16) 同軸；底面上抬 0.10m 距 CAP_IN 淨空 >=4.5cm 且深嵌 CAP_OUT）＋3 團輕煙
  const chX = 2.14
  const chZ = 7.22
  const tilt = -0.08
  put('box', STONE_MID, chX + 0.004, 2.99, chZ, 0.56, 1.12, 0.60, tilt)
  put('box', STONE_DARK, chX + 0.06, 3.60, chZ, 0.64, 0.22, 0.68, tilt)
  put('box', CAP_RED_ORANGE, chX + 0.07, 3.76, chZ, 0.72, 0.11, 0.76, tilt)
  put('box', STONE_LIGHT, chX + 0.08, 3.86, chZ, 0.44, 0.10, 0.48, tilt)
  // 飄散輕煙（完全落於 sun.shadow.camera 視錐內）
  put('ball', SMOKE, chX + 0.16, 4.16, chZ - 0.02, 0.26, 0.22, 0.26)
  put('ball', SMOKE, chX + 0.28, 4.42, chZ - 0.06, 0.34, 0.26, 0.32)
  put('ball', SMOKE, chX + 0.36, 4.68, chZ - 0.10, 0.38, 0.28, 0.36)
}

/** 大圓拱厚木門框、向外全開貼牆 168° 圓木雙開門，與門前獨立小橘菇圓拱雨簷＋吸頂暖黃半球燈。 */
function addFrontArchDoorAndCanopy(put: Put) {
  const archBaseY = 0.56
  const doorH = archBaseY - FLOOR_Y
  const doorMidY = (FLOOR_Y + archBaseY) / 2

  // 1. 大圓拱厚實木門框（內飾條內緣嚴格 x = ±0.98，深木主框內緣退至 ±0.99 避開共面 Z-fighting，外側涵蓋至 ±1.24）
  for (const side of [-1, 1]) {
    put('box', DARK_WOOD, side * 1.115, doorMidY, 2.54, 0.25, doorH + 0.06, 0.62)
    put('log', BARK, side * 1.15, doorMidY, 2.26, 0.14, doorH + 0.08, 0.14)
    put('box', HONEY, side * 1.00, doorMidY, 2.54, 0.04, doorH + 0.04, 0.63)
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
    put('box', DARK_WOOD, ax, ay, 2.54, 0.24, 0.11, 0.592 + stagger, rotZ)
    put('box', HONEY, ax * 0.955, archBaseY + Math.sin(a) * (ry - 0.045), 2.54, 0.20, 0.038, 0.640 + stagger, rotZ)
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
    // 主門板＋上半微拱圓頂飾片
    put('plank', WOOD, cx, doorMidY, cz, leafW, leafH, 0.09, 0, yaw)
    put('plank', WOOD, hingeX + dirX * (leafW * 0.38), archBaseY + 0.10, hingeZ + dirZ * (leafW * 0.38), leafW * 0.70, 0.22, 0.088, 0, yaw)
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
  const canSegs = 9
  for (let i = 0; i < canSegs; i++) {
    const a = ((i + 0.5) / canSegs) * Math.PI
    const rx = 1.24
    const ry = 0.24
    const ax = Math.cos(a) * rx
    const ay = 1.05 + Math.sin(a) * ry
    const tx = -Math.sin(a) * rx
    const ty = Math.cos(a) * ry
    const rotZ = Math.atan2(ty, tx)
    // 橘紅菇頂弧瓦
    put('box', i % 2 === 0 ? CAP_ORANGE : CAP_RED_ORANGE, ax, ay + 0.06, canZ, 0.38, 0.095, canDepth + (i & 1) * 0.01, rotZ)
    // 暖奶油底緣內襯（朝門前下方散發溫馨亮邊）
    put('box', CAP_WARM_RIM, ax * 0.97, ay + 0.005, canZ - 0.02, 0.33, 0.055, canDepth + 0.02 + (i & 1) * 0.01, rotZ)
  }
  // 小橘菇雨簷前緣 5 顆奶油小白點
  for (const [sx, sy, sz] of [
    [-0.78, 1.23, 1.48], [-0.36, 1.32, 1.36], [0, 1.35, 1.32], [0.36, 1.32, 1.36], [0.78, 1.23, 1.48],
  ] as const) {
    put('ball', CREAM_SPOT, sx, sy, sz, 0.17, 0.09, 0.16)
  }
  // 左右深木弧撐（從橢圓拱門框腰部斜托小雨簷兩側，高於全開大門頂飾零穿模）
  for (const side of [-1, 1]) {
    putSegment(put, DARK_WOOD, side * 0.96, 0.83, 2.28, side * 1.18, 1.05, 1.38, 0.08)
    put('box', HONEY, side * 1.22, 1.05, canZ, 0.07, 0.07, canDepth + 0.04)
  }
  // 雨簷中央底部嵌入柔和暖黃吸頂半球燈（最低點 y = 1.03 >= 1.02，絕不撞頭）
  put('log', BRASS, 0, 1.16, 1.66, 0.34, 0.045, 0.34)
  put('glow', 0xffe288, 0, 1.10, 1.66, 0.28, 0.16, 0.28)
}

/** 三扇透空窗（左右圓拱窗＋正後高處圓窗）之木框、十字格、室內布窗簾、窗外花台與室內踢腳線環。 */
function addStemWindowsAndTrims(put: Put) {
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
    putLocal(put, 'box', DARK_WOOD, wx, wz, phi, 0, winBot, sillLz, halfSpan * 2 + 0.30, 0.09, 0.40)
    putLocal(put, 'box', HONEY, wx, wz, phi, 0, winBot + 0.035, sillLz - 0.02, halfSpan * 2 + 0.34, 0.045, 0.42)
    // 左右厚實直木窗框（貼合收腰傾角，橫向涵蓋外牆洞口邊 0.835 至拱內緣 0.69，完整夾緊內外牆厚）
    const sideBotZ = evalWallSpan(winBot, 0.765).zMid
    const sideTopZ = evalWallSpan(sideTop, 0.765).zMid
    const sideLz = (sideBotZ + sideTopZ) * 0.5 - rMid
    const sideTiltX = Math.atan2(sideTopZ - sideBotZ, sideH)
    for (const s of [-1, 1]) {
      putLocal(put, 'box', DARK_WOOD, wx, wz, phi, s * 0.765, sideMidY, sideLz, 0.15, sideH + 0.04, 0.30, 0, 0, sideTiltX)
      putLocal(put, 'box', HONEY, wx, wz, phi, s * 0.705, sideMidY, sideLz, 0.04, sideH + 0.02, 0.31, 0, 0, sideTiltX)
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
      putLocal(put, 'box', DARK_WOOD, wx, wz, phi, lx, ay, lz, 0.21, 0.11, 0.30 + (i & 1) * 0.01, rotZ)
      const inLx = Math.cos(a) * (rx - 0.045)
      const inAy = archStart + Math.sin(a) * (ry - 0.045)
      putLocal(put, 'box', HONEY, wx, wz, phi, inLx, inAy, lz, 0.17, 0.036, 0.32 + (i & 1) * 0.01, rotZ)
    }
    // 細木十字窗格（對齊窗心中徑，頂端穩嵌拱頂木框內，保持 100% 透空賞景）
    const mullionLz = -0.06
    putLocal(put, 'box', WOOD, wx, wz, phi, 0, -0.10, mullionLz, halfSpan * 2 - 0.06, 0.042, 0.05)
    putLocal(put, 'box', WOOD, wx, wz, phi, 0, -0.15, mullionLz, 0.042, 1.32, 0.04)
    putLocal(put, 'ball', BRASS, wx, wz, phi, 0, -0.10, mullionLz, 0.07, 0.07, 0.07)

    // 室內微拉開暖色布窗簾（掛於內壁側 lz = -0.22，貼窗左右完全不遮窗景或侵入走道）
    putLocal(put, 'log', DARK_WOOD, wx, wz, phi, 0, 0.60, -0.22, 0.042, halfSpan * 2 + 0.46, 0.042, Math.PI / 2)
    for (const s of [-1, 1]) {
      putLocal(put, 'ball', BRASS, wx, wz, phi, s * (halfSpan + 0.24), 0.60, -0.22, 0.08, 0.08, 0.08)
      // 上段微收布褶
      putLocal(put, 'box', CURTAIN_A, wx, wz, phi, s * (halfSpan + 0.04), 0.24, -0.22, 0.24, 0.68, 0.06, s * -0.08)
      putLocal(put, 'box', CURTAIN_B, wx, wz, phi, s * (halfSpan + 0.11), 0.24, -0.20, 0.14, 0.68, 0.07, s * -0.06)
      // 金橘束帶
      putLocal(put, 'box', BRASS, wx, wz, phi, s * (halfSpan + 0.08), -0.12, -0.22, 0.22, 0.05, 0.085)
      // 下段微張垂擺
      putLocal(put, 'box', CURTAIN_A, wx, wz, phi, s * (halfSpan + 0.05), -0.46, -0.22, 0.26, 0.66, 0.065, s * 0.06)
      putLocal(put, 'box', CURTAIN_B, wx, wz, phi, s * (halfSpan + 0.12), -0.46, -0.20, 0.15, 0.64, 0.07, s * 0.04)
    }

    // 窗外彩色花台（貼外牆側 lz = +0.26，低於窗台不遮視線）
    putLocal(put, 'box', CEDAR, wx, wz, phi, 0, winBot - 0.12, 0.26, halfSpan * 2 + 0.16, 0.18, 0.24)
    putLocal(put, 'box', DARK_WOOD, wx, wz, phi, 0, winBot - 0.03, 0.26, halfSpan * 2 + 0.22, 0.05, 0.28)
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
    put('box', DARK_WOOD, lx, ay, CZ + zMid, 0.105, 0.20, 0.28 + (i === 4 || i === 6 ? 0.012 : 0), a)
  }
  put('box', WOOD, 0, rcy, rcz, rr * 2, 0.042, 0.05)
  put('box', WOOD, 0, rcy, rcz, 0.042, rr * 2, 0.05)
  put('ball', BRASS, 0, rcy, rcz, 0.08, 0.08, 0.08)
  // 後圓窗室內微拉開短窗簾
  put('log', DARK_WOOD, 0, rcy + rr + 0.10, rcz - 0.18, 0.038, 1.18, 0.038, Math.PI / 2)
  for (const s of [-1, 1]) {
    put('ball', BRASS, s * 0.60, rcy + rr + 0.10, rcz - 0.18, 0.07, 0.07, 0.07)
    put('box', CURTAIN_A, s * 0.48, rcy + 0.12, rcz - 0.195, 0.20, 0.68, 0.05, s * -0.10)
    put('box', BRASS, s * 0.50, rcy - 0.16, rcz - 0.18, 0.18, 0.042, 0.07)
  }
  // 後圓窗外小花槽＋小花
  put('box', CEDAR, 0, rcy - rr - 0.11, rcz + 0.24, 0.74, 0.14, 0.20)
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
      put, DARK_WOOD,
      baseR * Math.sin(a0), FLOOR_Y + 0.06, CZ + baseR * Math.cos(a0),
      baseR * Math.sin(a1), FLOOR_Y + 0.06, CZ + baseR * Math.cos(a1),
      0.08,
    )
  }
}

/** 門廊短橋（z ∈ [0.86, 2.50]，頂面嚴格 FLOOR_Y = -1.73，外側採收口短柱銜接灰石橋南欄並讓出 168° 全開大門與左右通道）。 */
function addPorchBridge(put: Put) {
  // 1. 與主吊橋南緣無縫銜接之壓邊原木（略低 0.008 防共面 Z-fighting）＋門廊橫鋪原木板
  put('log', DARK_WOOD, 0, FLOOR_Y - 0.068, 0.86, 0.12, 2.38, 0.12, Math.PI / 2)
  const planks = 6
  for (let i = 0; i < planks; i++) {
    const z = 1.03 + i * 0.255 // 1.03 .. 2.305
    const wide = i >= 1 ? 3.32 : 2.40
    put('plank', PLANK_TONES[i % PLANK_TONES.length], (rand(i + 5) - 0.5) * 0.015, FLOOR_Y - 0.045, z, wide, 0.09, 0.238)
  }
  // 大圓拱門檻厚蜂蜜木條（z = 2.52，無縫銜接門廊與室內圓地板）
  put('plank', HONEY, 0, FLOOR_Y - 0.043, 2.52, 2.34, 0.092, 0.19)

  // 2. 橋底托樑、深插谷底支柱與交叉斜撐
  for (const side of [-1, 1]) {
    put('log', BARK, side * 0.94, FLOOR_Y - 0.19, 1.72, 0.22, 2.26, 0.22, 0, 0, Math.PI / 2)
    put('box', DARK_WOOD, side * 1.18, FLOOR_Y - 0.11, 1.12, 0.09, 0.16, 0.54)
    put('log', BARK, side * 1.54, FLOOR_Y - 0.20, 1.92, 0.18, 1.24, 0.18, 0, 0, Math.PI / 2)
    for (const pz of [1.14, 2.08]) {
      put('log', BARK, side * 1.02, FLOOR_Y - 7.3, pz, 0.28, 14.2, 0.28)
      put('rock', MOSS_DARK, side * 1.04, FLOOR_Y - 0.62, pz, 0.44, 0.34, 0.44, pz)
    }
    putSegment(put, DARK_WOOD, side * 1.02, FLOOR_Y - 1.95, 1.14, 0, FLOOR_Y - 0.24, 1.14, 0.14)
    putSegment(put, DARK_WOOD, side * 1.02, FLOOR_Y - 1.95, 2.08, 0, FLOOR_Y - 0.24, 2.08, 0.14)
    putSegment(put, DARK_WOOD, side * 1.02, FLOOR_Y - 1.65, 1.14, side * 1.02, FLOOR_Y - 0.24, 2.08, 0.13)
  }
  for (const pz of [1.14, 2.08]) {
    put('log', DARK_WOOD, 0, FLOOR_Y - 0.31, pz, 0.22, 2.55, 0.22, Math.PI / 2)
  }

  // 3. 左右入口迎賓燈柱（x=±1.15, z=1.02）與外側灰石橋南欄收口短柱（x=±1.60, z=1.895，避開 168° 全開大門且不擋通道）
  const railTop = FLOOR_Y + 0.76
  for (const side of [-1, 1]) {
    const ix = side * 1.15
    const ox = side * 1.60
    // 入口迎賓燈柱（向外側懸掛暖燈，完全不擋通道）
    put('log', DARK_WOOD, ix, FLOOR_Y + 1.06, 1.02, 0.14, 2.26, 0.14)
    put('log', BRASS, ix, FLOOR_Y + 0.76, 1.02, 0.17, 0.06, 0.17)
    put('ball', BRASS, ix, FLOOR_Y + 2.23, 1.02, 0.15, 0.15, 0.15)
    put('box', BARK, ix + side * 0.13, FLOOR_Y + 2.08, 1.02, 0.34, 0.055, 0.06)
    putLantern(put, ix + side * 0.26, FLOOR_Y + 2.06, 1.02, 0.90, 0.12)

    // 門廊外側轉角收口短柱（緊鄰灰石橋南欄起點 (±1.66, 1.775) 自然收口，不留懸空斷條、不擋通道且零穿門板）
    const endPostZ = 1.895
    put('log', DARK_WOOD, ox, FLOOR_Y + 0.37, endPostZ, 0.084, 0.74, 0.084)
    put('log', BRASS, ox, FLOOR_Y + 0.62, endPostZ, 0.098, 0.042, 0.098)
    put('box', HONEY, ox, railTop, endPostZ, 0.10, 0.06, 0.10)
    put('ball', BRASS, ox, railTop + 0.065, endPostZ, 0.072, 0.072, 0.072)
  }
}

/** 圓形室內原木地板、深插林谷支柱與大苔岩、青苔草緣小花、左前迷你蘑菇鳥屋與木桶箱、右前小紅愛心信箱與小擺飾。 */
function addFoundationAndYard(put: Put) {
  // 1. 室內圓形原木地板（頂面嚴格對齊 FLOOR_Y = -1.73，依弦長裁切無露邊且零 Z-fighting）
  const floorStep = 0.265
  const floorR = 3.29
  for (let i = 0; i < 23; i++) {
    const z = 2.75 + i * floorStep // 2.75 .. 8.58
    const dz = z - CZ
    if (Math.abs(dz) >= floorR - 0.04) continue
    const w = 2 * Math.sqrt(floorR * floorR - dz * dz)
    put('plank', PLANK_TONES[i % PLANK_TONES.length], 0, FLOOR_Y - 0.05, z, w, 0.10, floorStep - 0.012)
  }
  // 地板下方深木 48 邊圓底襯板已移至 addCustomMushroomMeshes（避免 12 邊形 log 頂半徑不足露出牆角細縫）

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

  // 3. 青苔草地圓底座外環草丘＋16 朵彩色小花（嚴格避開門廊 phi ∈ [152°, 208°]）
  const flowerColors = [0xffa8bf, 0xffe27a, 0x8ad4ff, 0xff9d76, 0xd4a8ff, 0xffffff]
  const tufts = 28
  for (let i = 0; i < tufts; i++) {
    const deg = (i / tufts) * 360
    if (deg > 152 && deg < 208) continue
    const phi = deg * DEG
    const r = 3.64 + (rand(i * 13) - 0.5) * 0.24
    const gx = r * Math.sin(phi)
    const gz = CZ + r * Math.cos(phi)
    put('rock', i % 2 === 0 ? MOSS_LIGHT : MOSS_DARK, gx, FLOOR_Y - 0.04, gz, 0.56, 0.20, 0.52, i * 0.9)
    if (i % 2 === 0 || deg < 152 || deg > 208) {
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
  put('ball', SLIME_GREEN, slX, bhBaseY + 0.16, slZ, 0.36, 0.29, 0.34)
  put('ball', 0x8be68f, slX, bhBaseY + 0.32, slZ + 0.02, 0.10, 0.12, 0.10)
  for (const s of [-1, 1]) {
    put('ball', 0x1c281e, slX - 0.12 + s * 0.05, bhBaseY + 0.19, slZ - 0.11 - s * 0.03, 0.042, 0.055, 0.03)
  }
  // 迎賓小木牌（(2.12, bhBaseY, 2.58) 避開外移後之大門橘菇旗桿，斜面向門廊與右灰石橋訪客）
  put('log', DARK_WOOD, 2.12, bhBaseY + 0.26, 2.58, 0.06, 0.52, 0.06)
  put('plank', HONEY, 2.13, bhBaseY + 0.44, 2.56, 0.38, 0.22, 0.045, 0, -0.50)
  put('box', DARK_WOOD, 2.13, bhBaseY + 0.44, 2.56, 0.41, 0.035, 0.056, 0, -0.50)
}

/** 室內全套 7 區豪華傢俱（全數嚴守距步行區 x∈[-1.5,1.5], z∈[3.1,6.1] 至少 >=0.27m、零穿牆、零 Z-fighting）。 */
function addCabinInterior(put: Put) {
  // === 區域 1：中央大幅圓形 5 層同心編織暖色地毯（層間 +0.005 防共面 Z-fighting）===
  const rugY = FLOOR_Y + 0.015
  const rugZ = 5.15
  const rugLayers: readonly [dia: number, color: number][] = [
    [3.10, 0xf0d89c], // 奶油金
    [2.76, 0xd97436], // 暖橘
    [2.28, 0x96323e], // 莓紅
    [1.92, 0xe68d45], // 淺橘
    [1.36, 0xf6e8c8], // 奶油
  ]
  rugLayers.forEach(([dia, col], i) => {
    put('log', col, 0, rugY + i * 0.005, rugZ, dia, 0.012, dia)
  })
  // 中央 45° 燙金雙層菱紋
  put('box', 0xe8c474, 0, rugY + 0.026, rugZ, 0.66, 0.010, 0.66, 0, Math.PI / 4)
  put('box', 0x96323e, 0, rugY + 0.031, rugZ, 0.38, 0.010, 0.38, 0, Math.PI / 4)

  // === 區域 2：左後方橘菇主題溫馨小床 & 床頭小圓桌＋發光迷你橘菇小夜燈 ===
  const bedX = -1.86
  const bedZ = 7.36
  const bedYaw = -0.72 // 局部 X 軸沿床長（1.64m），局部 Z 軸沿床寬（0.94m）
  // 四支圓木床柱＋頂端原木圓球
  for (const lx of [-0.78, 0.78]) {
    const isHead = lx < 0
    const postH = isHead ? 0.90 : 0.62
    for (const lz of [-0.43, 0.43]) {
      putLocal(put, 'log', DARK_WOOD, bedX, bedZ, bedYaw, lx, FLOOR_Y + postH * 0.5, lz, 0.085, postH, 0.085)
      putLocal(put, 'ball', HONEY, bedX, bedZ, bedYaw, lx, FLOOR_Y + postH + 0.05, lz, 0.12, 0.12, 0.12)
    }
  }
  // 床頭板、床尾板與床框側板
  putLocal(put, 'plank', WOOD, bedX, bedZ, bedYaw, -0.78, FLOOR_Y + 0.54, 0, 0.06, 0.56, 0.86)
  putLocal(put, 'box', HONEY, bedX, bedZ, bedYaw, -0.78, FLOOR_Y + 0.84, 0, 0.08, 0.07, 0.90)
  putLocal(put, 'plank', WOOD, bedX, bedZ, bedYaw, 0.78, FLOOR_Y + 0.37, 0, 0.06, 0.36, 0.86)
  putLocal(put, 'box', DARK_WOOD, bedX, bedZ, bedYaw, 0, FLOOR_Y + 0.24, 0, 1.56, 0.16, 0.88)
  // 奶油厚床墊
  putLocal(put, 'box', 0xf6ebd2, bedX, bedZ, bedYaw, 0, FLOOR_Y + 0.39, 0, 1.50, 0.18, 0.84)
  // 暖橘色橘菇主題棉被＋翻折奶油被緣＋6 顆奶油白圓點
  putLocal(put, 'box', CAP_ORANGE, bedX, bedZ, bedYaw, 0.22, FLOOR_Y + 0.46, 0, 1.08, 0.14, 0.88)
  putLocal(put, 'box', CREAM_SPOT, bedX, bedZ, bedYaw, -0.32, FLOOR_Y + 0.49, 0, 0.12, 0.11, 0.89)
  for (const [sx, sz] of [
    [-0.10, -0.22], [0.24, -0.18], [0.56, -0.24],
    [0.02,  0.20], [0.36,  0.22], [0.60,  0.14],
  ] as const) {
    putLocal(put, 'ball', CREAM_SPOT, bedX, bedZ, bedYaw, sx, FLOOR_Y + 0.535, sz, 0.16, 0.04, 0.16)
  }
  // 雙層奶油枕頭＋暖黃圓抱枕
  putLocal(put, 'ball', 0xf9f3e4, bedX, bedZ, bedYaw, -0.56, FLOOR_Y + 0.54, -0.18, 0.32, 0.16, 0.38)
  putLocal(put, 'ball', 0xf5e8c8, bedX, bedZ, bedYaw, -0.56, FLOOR_Y + 0.54, 0.18, 0.32, 0.16, 0.38)
  putLocal(put, 'ball', 0xffd268, bedX, bedZ, bedYaw, -0.38, FLOOR_Y + 0.56, 0.0, 0.20, 0.16, 0.24)

  // 2b. 床頭小圓桌（(-2.66, FLOOR_Y, 6.26)）＋發光迷你橘菇小夜燈
  const ntX = -2.66
  const ntZ = 6.26
  const ntTopY = FLOOR_Y + 0.54
  put('log', HONEY, ntX, ntTopY, ntZ, 0.42, 0.055, 0.42)
  put('log', DARK_WOOD, ntX, FLOOR_Y + 0.27, ntZ, 0.10, 0.50, 0.10)
  put('box', DARK_WOOD, ntX, FLOOR_Y + 0.04, ntZ, 0.34, 0.06, 0.08)
  put('box', DARK_WOOD, ntX, FLOOR_Y + 0.04, ntZ, 0.08, 0.05, 0.34)
  putMiniMushroom(put, ntX, ntTopY + 0.025, ntZ, 0.86, true)

  // === 區域 3：左前方窗邊冒險家蜂蜜木書桌組＋有椅背小木椅 ===
  const dkX = -2.60
  const dkZ = 4.74
  const dkYaw = -0.31 // 局部 X = 0.52 桌深（+X 朝屋內），局部 Z = 1.26 桌寬
  const dkTopY = FLOOR_Y + 0.75 // -0.98 < 左窗台 -0.82
  putLocal(put, 'plank', HONEY, dkX, dkZ, dkYaw, 0, dkTopY, 0, 0.52, 0.06, 1.26)
  putLocal(put, 'box', WOOD, dkX, dkZ, dkYaw, -0.02, dkTopY - 0.09, 0, 0.44, 0.12, 1.14)
  for (const lz of [-0.28, 0.28]) {
    putLocal(put, 'box', CEDAR, dkX, dkZ, dkYaw, 0.21, dkTopY - 0.09, lz, 0.025, 0.09, 0.46)
    putLocal(put, 'ball', BRASS, dkX, dkZ, dkYaw, 0.23, dkTopY - 0.09, lz, 0.045, 0.045, 0.045)
  }
  for (const lx of [-0.20, 0.20]) {
    for (const lz of [-0.55, 0.55]) {
      putLocal(put, 'log', DARK_WOOD, dkX, dkZ, dkYaw, lx, FLOOR_Y + 0.36, lz, 0.065, 0.72, 0.065)
    }
  }
  // 桌上黃銅暖光檯燈
  putLocal(put, 'log', BRASS, dkX, dkZ, dkYaw, -0.08, dkTopY + 0.045, -0.47, 0.15, 0.035, 0.15)
  putLocal(put, 'log', BRASS, dkX, dkZ, dkYaw, -0.08, dkTopY + 0.16, -0.47, 0.034, 0.22, 0.034)
  putLocal(put, 'glow', LANTERN_GLOW, dkX, dkZ, dkYaw, -0.08, dkTopY + 0.27, -0.47, 0.13, 0.13, 0.13)
  putLocal(put, 'cone', 0xdf9e4b, dkX, dkZ, dkYaw, -0.08, dkTopY + 0.33, -0.47, 0.26, 0.15, 0.26)
  // 展開羊皮紙＋深藍墨水瓶＋白色羽毛筆
  putLocal(put, 'box', 0xf5e9cc, dkX, dkZ, dkYaw, 0.05, dkTopY + 0.038, -0.02, 0.22, 0.016, 0.30, 0, -0.08)
  putLocal(put, 'log', 0x263968, dkX, dkZ, dkYaw, -0.10, dkTopY + 0.065, -0.28, 0.062, 0.072, 0.062)
  putLocal(put, 'log', 0xf6f3ea, dkX, dkZ, dkYaw, -0.12, dkTopY + 0.15, -0.30, 0.016, 0.18, 0.016, 0.32, 0.2)
  putLocal(put, 'box', 0xffffff, dkX, dkZ, dkYaw, -0.15, dkTopY + 0.22, -0.31, 0.048, 0.11, 0.012, 0.32, 0.2)
  // 3 本彩色疊書
  putLocal(put, 'box', 0x2c5d8f, dkX, dkZ, dkYaw, -0.06, dkTopY + 0.055, 0.30, 0.24, 0.048, 0.18, 0, 0.12)
  putLocal(put, 'box', 0x9c3842, dkX, dkZ, dkYaw, -0.05, dkTopY + 0.102, 0.28, 0.22, 0.044, 0.16, 0, -0.08)
  putLocal(put, 'box', 0x3b7a52, dkX, dkZ, dkYaw, -0.07, dkTopY + 0.144, 0.30, 0.19, 0.038, 0.14, 0, 0.20)
  // 桌角小陶盆多肉盆栽
  putLocal(put, 'log', 0xb35d3e, dkX, dkZ, dkYaw, -0.10, dkTopY + 0.08, 0.52, 0.12, 0.11, 0.12)
  putLocal(put, 'rock', MOSS_LIGHT, dkX, dkZ, dkYaw, -0.10, dkTopY + 0.16, 0.52, 0.15, 0.11, 0.15, 1.2)

  // 3b. 有椅背小木椅（中心 (-2.02, FLOOR_Y, 4.92), yaw = -0.18，面向 -X 書桌，椅背位於 +X 側）
  const chX = -2.02
  const chZ = 4.92
  const chYaw = -0.18
  const seatY = FLOOR_Y + 0.44
  putLocal(put, 'plank', CEDAR, chX, chZ, chYaw, 0, seatY, 0, 0.36, 0.048, 0.36)
  putLocal(put, 'box', 0xb54448, chX, chZ, chYaw, -0.01, seatY + 0.035, 0, 0.30, 0.036, 0.30) // 暖紅座墊
  // 前二椅腳
  for (const lz of [-0.14, 0.14]) {
    putLocal(put, 'log', DARK_WOOD, chX, chZ, chYaw, -0.14, FLOOR_Y + 0.22, lz, 0.045, 0.44, 0.045)
    // 後二立柱一路延伸作實木椅背（高 0.86m）
    putLocal(put, 'log', DARK_WOOD, chX, chZ, chYaw, 0.14, FLOOR_Y + 0.43, lz, 0.048, 0.86, 0.048)
  }
  // 椅背兩道實木橫欞＋中央小豎條
  putLocal(put, 'box', HONEY, chX, chZ, chYaw, 0.14, FLOOR_Y + 0.80, 0, 0.038, 0.09, 0.32)
  putLocal(put, 'box', WOOD, chX, chZ, chYaw, 0.14, FLOOR_Y + 0.62, 0, 0.034, 0.06, 0.28)
  putLocal(put, 'box', DARK_WOOD, chX, chZ, chYaw, 0, FLOOR_Y + 0.16, 0.14, 0.28, 0.032, 0.032)
  putLocal(put, 'box', DARK_WOOD, chX, chZ, chYaw, 0, FLOOR_Y + 0.16, -0.14, 0.28, 0.032, 0.032)

  // === 區域 4：正後方升級版大滿書書櫃（中心 (0, FLOOR_Y, 8.20)，頂面 y = +0.05 < 後圓窗底 0.28）===
  const bkZ = 8.20
  const bkD = 0.38
  const bkTopY = 0.05
  const bkH = bkTopY - FLOOR_Y
  const bkMidY = (FLOOR_Y + bkTopY) / 2
  put('plank', DARK_WOOD, 0, bkMidY, bkZ + 0.17, 2.50, bkH, 0.04)
  for (const sx of [-1.23, -0.41, 0.41, 1.23]) {
    put('plank', WOOD, sx, bkMidY, bkZ - 0.005, 0.055, bkH - 0.01, bkD - 0.01)
  }
  const tierYs = [FLOOR_Y + 0.06, FLOOR_Y + 0.49, FLOOR_Y + 0.92, FLOOR_Y + 1.35, bkTopY]
  for (const sy of tierYs) {
    put('plank', HONEY, 0, sy, bkZ, 2.54, 0.052, bkD + 0.03)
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
        put('box', bookColors[(tier * 5 + col * 3 + b) % bookColors.length],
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
  put('ball', HONEY, 0, bearY + 0.09, bkZ, 0.16, 0.17, 0.15)
  put('ball', HONEY, 0, bearY + 0.21, bkZ, 0.14, 0.13, 0.13)
  for (const s of [-1, 1]) {
    put('ball', CEDAR, s * 0.06, bearY + 0.265, bkZ, 0.052, 0.052, 0.045)
    put('ball', 0x2a1c18, s * 0.03, bearY + 0.22, bkZ - 0.062, 0.02, 0.02, 0.018)
  }
  put('ball', 0xffe07a, 0, bearY + 0.10, bkZ - 0.072, 0.062, 0.062, 0.035)
  // 頂層左小地球儀、右捲軸筒＋雙小綠植盆栽
  put('log', BRASS, -0.44, bearY + 0.03, bkZ, 0.12, 0.05, 0.12)
  put('log', BRASS, -0.44, bearY + 0.12, bkZ, 0.028, 0.14, 0.028, 0.28)
  put('ball', 0x4ca3c9, -0.44, bearY + 0.17, bkZ, 0.18, 0.18, 0.18)
  put('log', BRASS, -0.44, bearY + 0.17, bkZ, 0.20, 0.018, 0.20, 0.28)
  // 捲軸筒（插 3 卷羊皮紙）
  put('log', WOOD, 0.44, bearY + 0.10, bkZ, 0.15, 0.20, 0.15)
  for (const [dx, dz, tilt] of [[-0.03, 0.02, 0.12], [0.03, -0.02, -0.14], [0, 0.03, 0.04]] as const) {
    put('log', 0xf3e6c8, 0.44 + dx, bearY + 0.17, bkZ + dz, 0.045, 0.24, 0.045, tilt)
  }
  for (const side of [-1, 1]) {
    put('log', 0xa8553a, side * 0.72, bearY + 0.07, bkZ, 0.15, 0.14, 0.15)
    put('rock', MOSS_LIGHT, side * 0.72, bearY + 0.18, bkZ, 0.19, 0.16, 0.19, side * 2)
    put('ball', side < 0 ? 0xffa8bf : 0xffe27a, side * 0.72, bearY + 0.26, bkZ, 0.075, 0.075, 0.075)
  }

  // === 區域 5：右後方升級版石砌圓拱壁爐（中心 (2.02, FLOOR_Y, 7.16), yaw = +0.88，爐口朝 -Z 面向廳心）===
  const fpX = 2.02
  const fpZ = 7.16
  const fpYaw = 0.88
  const mantelY = FLOOR_Y + 1.18 // -0.55
  // 爐底石台＋深暗背牆
  putLocal(put, 'box', STONE_DARK, fpX, fpZ, fpYaw, 0, FLOOR_Y + 0.055, -0.02, 1.24, 0.11, 0.58)
  putLocal(put, 'box', 0x2f2826, fpX, fpZ, fpYaw, 0, FLOOR_Y + 0.56, 0.20, 0.82, 0.92, 0.13)
  // 左右厚實石砌壁爐柱
  for (const s of [-1, 1]) {
    putLocal(put, 'box', STONE_MID, fpX, fpZ, fpYaw, s * 0.45, FLOOR_Y + 0.54, 0.0, 0.30, 0.88, 0.48)
    putLocal(put, 'box', STONE_LIGHT, fpX, fpZ, fpYaw, s * 0.46, FLOOR_Y + 0.34, -0.22, 0.31, 0.18, 0.08)
    putLocal(put, 'box', STONE_DARK, fpX, fpZ, fpYaw, s * 0.46, FLOOR_Y + 0.70, -0.22, 0.31, 0.18, 0.08)
  }
  // 5 塊石砌圓拱爐口拱石（半圓弧橫跨爐口上方）
  for (let k = 0; k < 5; k++) {
    const a = ((k + 0.5) / 5) * Math.PI
    const ax = Math.cos(a) * 0.34
    const ay = FLOOR_Y + 0.84 + Math.sin(a) * 0.22
    const rotZ = a - Math.PI / 2
    putLocal(put, 'box', k % 2 === 0 ? STONE_LIGHT : STONE_MID, fpX, fpZ, fpYaw, ax, ay, -0.04, 0.22, 0.17, 0.48 + (k & 1) * 0.01, rotZ)
  }
  putLocal(put, 'box', STONE_MID, fpX, fpZ, fpYaw, 0, FLOOR_Y + 1.05, 0.04, 1.18, 0.18, 0.44)
  // 漸收石砌煙罩直通屋頂（與屋外煙囪同軸）
  putLocal(put, 'box', STONE_LIGHT, fpX, fpZ, fpYaw, 0, FLOOR_Y + 1.56, 0.12, 0.96, 0.74, 0.32)
  putLocal(put, 'box', STONE_MID, fpX, fpZ, fpYaw, 0, FLOOR_Y + 2.26, 0.15, 0.78, 0.72, 0.28)
  putLocal(put, 'box', STONE_DARK, fpX, fpZ, fpYaw, 0, FLOOR_Y + 2.94, 0.17, 0.62, 0.68, 0.23)
  // 原木壁爐架（y = -0.55）
  putLocal(put, 'plank', DARK_WOOD, fpX, fpZ, fpYaw, 0, mantelY, -0.04, 1.32, 0.09, 0.54)
  // 爐內交叉柴火＋3 層暖橘發光火焰
  putLocal(put, 'log', 0x47281d, fpX, fpZ, fpYaw, -0.04, FLOOR_Y + 0.16, 0.0, 0.09, 0.46, 0.09, Math.PI / 2, 0.32)
  putLocal(put, 'log', 0x3b2118, fpX, fpZ, fpYaw, 0.05, FLOOR_Y + 0.18, 0.02, 0.09, 0.44, 0.09, Math.PI / 2, -0.36)
  putLocal(put, 'glow', 0xff6e24, fpX, fpZ, fpYaw, 0, FLOOR_Y + 0.29, -0.01, 0.36, 0.30, 0.22)
  putLocal(put, 'glow', 0xffaa38, fpX, fpZ, fpYaw, -0.05, FLOOR_Y + 0.39, -0.03, 0.20, 0.26, 0.16)
  putLocal(put, 'glow', 0xffe07a, fpX, fpZ, fpYaw, 0.06, FLOOR_Y + 0.34, -0.02, 0.15, 0.19, 0.13)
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
    putLocal(put, 'box', 0xf8f3e8, fpX, fpZ, fpYaw, lx, mantelY - 0.07, -0.29, 0.11, 0.06, 0.06)
    putLocal(put, 'box', MAILBOX_RED, fpX, fpZ, fpYaw, lx, mantelY - 0.17, -0.29, 0.095, 0.16, 0.05)
    putLocal(put, 'ball', MAILBOX_RED, fpX, fpZ, fpYaw, lx + 0.04, mantelY - 0.24, -0.29, 0.14, 0.09, 0.06)
  }
  // 5b. 壁爐旁劈柴疊（(1.48, FLOOR_Y, 7.82), yaw = +0.40）
  for (let i = 0; i < 5; i++) {
    const row = i < 3 ? 0 : 1
    const col = i < 3 ? i - 1 : i - 3.5
    putLocal(put, 'log', i % 2 === 0 ? WOOD : BARK, 1.48, 7.82, 0.40, col * 0.10, FLOOR_Y + 0.055 + row * 0.09, 0, 0.095, 0.32, 0.095, 0, 0, Math.PI / 2)
  }

  // === 區域 6：右前方窗邊小圓茶几＋矮木凳＋圓軟坐墊＋冒險家大木寶箱 ===
  // 6a. 小圓茶几（(2.36, FLOOR_Y, 4.78)，桌高 0.56 -> 頂 -1.17 < 右窗台 -0.82）
  const ttX = 2.36
  const ttZ = 4.78
  const ttTopY = FLOOR_Y + 0.56
  put('log', HONEY, ttX, ttTopY, ttZ, 0.64, 0.052, 0.64)
  put('log', CEDAR, ttX, FLOOR_Y + 0.22, ttZ, 0.42, 0.036, 0.42)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    putSegment(put, DARK_WOOD, ttX + Math.cos(a) * 0.22, ttTopY - 0.02, ttZ + Math.sin(a) * 0.22,
      ttX + Math.cos(a) * 0.27, FLOOR_Y, ttZ + Math.sin(a) * 0.27, 0.046)
  }
  // 茶壺＋兩小茶杯＋白瓷盤迷你橘菇小蛋糕
  put('ball', 0x568d9c, ttX - 0.10, ttTopY + 0.11, ttZ - 0.08, 0.17, 0.15, 0.17)
  put('ball', 0x7cb3c2, ttX - 0.10, ttTopY + 0.19, ttZ - 0.08, 0.07, 0.045, 0.07)
  put('log', 0x568d9c, ttX - 0.20, ttTopY + 0.13, ttZ - 0.08, 0.035, 0.11, 0.035, 0.85)
  put('log', 0x457582, ttX - 0.01, ttTopY + 0.12, ttZ - 0.08, 0.03, 0.10, 0.03, -0.45)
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
  put('log', 0xa63a44, stX, stTopY + 0.032, stZ, 0.29, 0.035, 0.29)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    putSegment(put, DARK_WOOD, stX + Math.cos(a) * 0.10, stTopY - 0.02, stZ + Math.sin(a) * 0.10,
      stX + Math.cos(a) * 0.15, FLOOR_Y, stZ + Math.sin(a) * 0.15, 0.042)
  }

  // 6c. 圓軟坐墊（(2.06, FLOOR_Y, 5.34)）
  put('log', CAP_ORANGE, 2.06, FLOOR_Y + 0.06, 5.34, 0.42, 0.11, 0.42)
  put('log', CREAM_SPOT, 2.06, FLOOR_Y + 0.125, 5.34, 0.36, 0.045, 0.36)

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
  put('log', WOOD, crX, FLOOR_Y + 0.84, crZ, 0.07, 1.66, 0.07)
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
  put('box', MAILBOX_RED, crX - 0.12, FLOOR_Y + 1.38, crZ + 0.13, 0.09, 0.36, 0.05, 0.08, 0.3)
  put('box', 0xdf585d, crX - 0.14, FLOOR_Y + 1.14, crZ + 0.15, 0.085, 0.22, 0.045, -0.06, 0.2)
  put('box', 0xf7e3be, crX - 0.14, FLOOR_Y + 1.01, crZ + 0.16, 0.085, 0.05, 0.045, -0.06, 0.2)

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
    putLocal(put, 'box', DARK_WOOD, gx, gz, phi, 0, gy, 0, 0.72, 0.56, 0.05)
    putLocal(put, 'box', 0x3b6e82, gx, gz, phi, 0, gy + 0.06, -0.028, 0.60, 0.30, 0.015)
    putLocal(put, 'box', 0x386e46, gx, gz, phi, 0, gy - 0.15, -0.030, 0.60, 0.12, 0.015)
    putLocal(put, 'ball', 0xffe48c, gx, gz, phi, 0.14, gy + 0.12, -0.036, 0.11, 0.11, 0.02)
    putLocal(put, 'cone', 0x265236, gx, gz, phi, -0.14, gy - 0.02, -0.034, 0.20, 0.24, 0.04)
    putLocal(put, 'cone', 0x2e6140, gx, gz, phi, 0.04, gy - 0.05, -0.034, 0.18, 0.20, 0.04)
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
    // 立體 5 瓣楓葉造型
    for (const [idx, [lx, ly, rot]] of ([
      [0, 0.07, 0], [-0.09, 0.02, 0.68], [0.09, 0.02, -0.68], [-0.07, -0.06, 1.35], [0.07, -0.06, -1.35],
    ] as const).entries()) {
      putLocal(put, 'box', CAP_ORANGE, gx, gz, phi, lx, gy + ly, -0.044, 0.07, 0.15, 0.025 + (idx % 3) * 0.009, rot)
    }
    putLocal(put, 'box', HONEY, gx, gz, phi, 0, gy - 0.11, -0.044, 0.028, 0.11, 0.015)
  }
  // 4 盞暖黃小壁燈（phi = 228°, 132°, 282°, 78°，貼牆遠離步行區四角與窗框）
  for (const deg of [228, 132, 282, 78]) {
    const phi = deg * DEG
    const lx = wallR * Math.sin(phi)
    const lz = CZ + wallR * Math.cos(phi)
    const ly = 0.52
    putLocal(put, 'log', DARK_WOOD, lx, lz, phi, 0, ly, 0, 0.14, 0.045, 0.14, 0, 0, Math.PI / 2)
    putLocal(put, 'box', BRASS, lx, lz, phi, 0, ly, -0.075, 0.036, 0.036, 0.15)
    putLocal(put, 'glow', 0xffdf80, lx, lz, phi, 0, ly + 0.05, -0.14, 0.125, 0.145, 0.125)
    putLocal(put, 'cone', BRASS, lx, lz, phi, 0, ly + 0.14, -0.14, 0.20, 0.085, 0.20)
  }

  // 7e. 穹頂中央垂掛升級版暖光吊燈（中心 (0, 1.48, CZ)，最低點 y = 1.28 >= 1.25 絕不擋視線）
  const chY = 1.48
  // 主吊鏈連至室內穹頂頂心 y = 3.28
  put('log', BARK, 0, 2.38, CZ, 0.045, 1.80, 0.045)
  put('log', BRASS, 0, 1.66, CZ, 0.20, 0.09, 0.20)
  // 8 段深木圓輪（直徑 1.06m）
  const wheelSegs = 8
  const wheelR = 0.53
  for (let i = 0; i < wheelSegs; i++) {
    const a = (i / wheelSegs) * Math.PI * 2
    const nextA = ((i + 1) / wheelSegs) * Math.PI * 2
    putSegment(
      put, DARK_WOOD,
      Math.cos(a) * wheelR, chY, CZ + Math.sin(a) * wheelR,
      Math.cos(nextA) * wheelR, chY, CZ + Math.sin(nextA) * wheelR,
      0.075,
    )
    // 8 根斜上輻條＋綠藤葉點綴
    putSegment(put, BARK, 0, 1.66, CZ, Math.cos(a) * wheelR, chY + 0.02, CZ + Math.sin(a) * wheelR, 0.026)
    if (i % 2 === 0) {
      put('rock', MOSS_LIGHT, Math.cos(a + 0.2) * wheelR, chY - 0.04, CZ + Math.sin(a + 0.2) * wheelR, 0.11, 0.08, 0.11, i)
    }
  }
  // 6 盞暖光蠟燭燈
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const rx = Math.cos(a) * wheelR
    const rz = CZ + Math.sin(a) * wheelR
    put('log', BRASS, rx, chY + 0.05, rz, 0.11, 0.032, 0.11)
    put('log', 0xf6ebd2, rx, chY + 0.12, rz, 0.052, 0.12, 0.052)
    put('glow', LANTERN_GLOW, rx, chY + 0.22, rz, 0.13, 0.16, 0.13)
  }
  // 中央主暖光球與黃銅底墜（最低點 y = 1.28 >= 1.25）
  put('glow', WARM_BULB, 0, chY - 0.02, CZ, 0.26, 0.24, 0.26)
  put('ball', BRASS, 0, chY - 0.16, CZ, 0.08, 0.08, 0.08)
}

/**
 * 建立聖小熊專屬起點小屋（楓之谷經典「多層童話橘菇蘑菇屋」＋全套豪華傢俱）。
 * 若傳入 parent，會將自建光滑 LatheGeometry 與大門旗幟 Mesh 掛載於 parent，並回傳嚴格釋放資源之 dispose()。
 */
export function addHomeCabin(put: Put, parent?: Object3D): () => void {
  const disposeCustom = parent ? addCustomMushroomMeshes(put, parent) : () => {}
  addPorchBridge(put)
  addFoundationAndYard(put)
  addFrontArchDoorAndCanopy(put)
  addStemWindowsAndTrims(put)
  addMushroomCapDetails(put)
  addCabinInterior(put)
  return disposeCustom
}
