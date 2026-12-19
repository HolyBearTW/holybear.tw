import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  FrontSide,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
  type Object3D,
  type Texture,
} from 'three'
import lunarKumquatUrl from '../assets/lunar-kumquat.webp?url'
import lunarKumquatSkinUrl from '../assets/lunar-kumquat-skin.webp?url'
import lunarLanternUrl from '../assets/lunar-lantern.webp?url'
import lunarRedPacketUrl from '../assets/lunar-redpacket.webp?url'
import lunarCoupletPaperUrl from '../assets/lunar-coupletpaper.webp?url'
import lunarKnotUrl from '../assets/lunar-knot.webp?url'
import lunarCandyBoxUrl from '../assets/lunar-candybox.webp?url'
import lunarPetalUrl from '../assets/lunar-petal.webp?url'
import lunarBrocadeUrl from '../assets/lunar-brocade.webp?url'
import barkUrl from '../assets/atlas3-bark.webp?url'
import newyearFoilUrl from '../assets/newyear-foil.webp?url'
import agedBrassUrl from '../assets/pbr/aged-brass.webp?url'
import agedBrassNormalUrl from '../assets/pbr/aged-brass-n.webp?url'
import agedBrassRoughUrl from '../assets/pbr/aged-brass-r.webp?url'
import cabinWoodUrl from '../assets/cabin-wood.webp?url'

// 與 forestCabin.ts 對齊的世界座標常數
const FLOOR_Y = -1.73
const CZ = 5.55
const PI = Math.PI
const DAY_MS = 86_400_000
const TAIPEI_OFFSET_MS = 8 * 3_600_000

// 典雅年節配色
const VERMILION = 0xb8222a
const DEEP_RED = 0x84161d
const BRIGHT_RED = 0xc8242c
const GOLD = 0xe8bf54
const WARM_GOLD = 0xffc864
const KUMQUAT = 0xf28c28
const KUMQUAT_BRIGHT = 0xffa030
const LEAF_DARK = 0x225a30
const LEAF_MID = 0x2b6e3c
const LEAF_LIGHT = 0x368248
const BARK = 0x523124
const SOIL = 0x3d251b
const LACQUER_WOOD = 0x5a181c

// 2026–2035 農曆正月初一國曆日期（台灣時間 UTC+8；經 Node Intl.DateTimeFormat('en-u-ca-chinese') 逐年核對）
const CNY_DAY1_TAIPEI: readonly (readonly [year: number, month: number, day: number])[] = [
  [2026, 2, 17],
  [2027, 2, 7],
  [2028, 1, 26],
  [2029, 2, 13],
  [2030, 2, 2],
  [2031, 1, 23],
  [2032, 2, 11],
  [2033, 1, 31],
  [2034, 2, 19],
  [2035, 2, 8],
]

// 預先換算為 UTC 毫秒區間：[除夕 00:00:00, 正月十六 00:00:00)（共 16 天，含除夕與正月十五元宵節）
const CNY_FALLBACK_RANGES: readonly (readonly [startMs: number, endMs: number])[] = CNY_DAY1_TAIPEI.map(
  ([year, month, day]) => {
    const day1TaipeiMidnight = Date.UTC(year, month - 1, day) - TAIPEI_OFFSET_MS
    return [day1TaipeiMidnight - DAY_MS, day1TaipeiMidnight + 15 * DAY_MS] as const
  },
)

let cachedDateTimeFormatCtor: typeof Intl.DateTimeFormat | null = null
let cachedLunarFormatter: Intl.DateTimeFormat | null = null

function getLunarFormatter(): Intl.DateTimeFormat {
  const ctor = Intl.DateTimeFormat
  if (cachedLunarFormatter && cachedDateTimeFormatCtor === ctor) {
    return cachedLunarFormatter
  }
  const fmt = new ctor('en-u-ca-chinese', {
    timeZone: 'Asia/Taipei',
    month: 'numeric',
    day: 'numeric',
  })
  // 確認執行環境實際支援農曆而非靜默退回公曆
  if (fmt.resolvedOptions().calendar !== 'chinese') {
    throw new Error('Chinese calendar is not supported by Intl.DateTimeFormat')
  }
  cachedDateTimeFormatCtor = ctor
  cachedLunarFormatter = fmt
  return fmt
}

function readLunarMonthDay(fmt: Intl.DateTimeFormat, ms: number): { month: string; day: number } {
  const parts = fmt.formatToParts(new Date(ms))
  let month = ''
  let dayStr = ''
  for (const part of parts) {
    if (part.type === 'month') month = part.value
    else if (part.type === 'day') dayStr = part.value
  }
  const day = Number(dayStr)
  if (!month || !Number.isInteger(day)) {
    throw new Error(`Unexpected lunar date parts: month="${month}", day="${dayStr}"`)
  }
  return { month, day }
}

function isLunarNewYearFallback(now: number): boolean {
  for (const [startMs, endMs] of CNY_FALLBACK_RANGES) {
    if (now >= startMs && now < endMs) return true
  }
  return false
}

/** 台灣時間農曆新年檔期判斷（除夕 = 正月初一前 1 天，至正月十五元宵節，共 16 天；正月十六起自動恢復）。 */
export function isLunarNewYearSeason(now = Date.now()): boolean {
  if (!Number.isFinite(now)) return false
  try {
    const fmt = getLunarFormatter()
    const today = readLunarMonthDay(fmt, now)
    // 嚴格比對 '1' 以排除閏月（如 '1bis'）
    if (today.month === '1' && today.day >= 1 && today.day <= 15) return true
    // 台灣時間固定 UTC+8 無夏令時間，+86,400,000 ms 即明日同一時刻；若明日為正月初一則今日為除夕（兼顧臘月廿九與三十）
    const tomorrow = readLunarMonthDay(fmt, now + DAY_MS)
    return tomorrow.month === '1' && tomorrow.day === 1
  } catch {
    return isLunarNewYearFallback(now)
  }
}

/** 確定性偽亂數 [0, 1)，避免貼圖與果實佈局每次掛載隨機漂移。 */
function seeded(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

/** 局部座標轉世界座標（對齊 Three.js rotation.y = yaw）。 */
function localToWorld(cx: number, cz: number, yaw: number, lx: number, lz: number): [number, number] {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return [cx + lx * c + lz * s, cz - lx * s + lz * c]
}

interface ColoredGeoInput {
  geo: BufferGeometry
  color: number
  matrix?: Matrix4
}

/** 合併多個幾何為單一 indexed BufferGeometry（含 position / normal / uv / color）並立即釋放來源幾何。 */
function mergeColoredGeos(items: ColoredGeoInput[]): BufferGeometry {
  let totalVerts = 0
  let totalIndices = 0
  for (const { geo } of items) {
    const pos = geo.getAttribute('position')
    totalVerts += pos.count
    totalIndices += geo.index ? geo.index.count : pos.count
  }

  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const uvs = new Float32Array(totalVerts * 2)
  const colors = new Float32Array(totalVerts * 3)
  const indices = new Uint32Array(totalIndices)
  const tmpPos = new Vector3()
  const tmpNor = new Vector3()
  const normalMat = new Matrix3()
  const col = new Color()

  let vOff = 0
  let iOff = 0
  for (const { geo, color, matrix } of items) {
    const pos = geo.getAttribute('position')
    const nor = geo.getAttribute('normal')
    if (!nor) geo.computeVertexNormals()
    const norAttr = geo.getAttribute('normal')
    const uvAttr = geo.getAttribute('uv')
    const count = pos.count
    col.setHex(color)
    if (matrix) normalMat.getNormalMatrix(matrix)

    for (let i = 0; i < count; i++) {
      tmpPos.fromBufferAttribute(pos, i)
      tmpNor.fromBufferAttribute(norAttr, i)
      if (matrix) {
        tmpPos.applyMatrix4(matrix)
        tmpNor.applyMatrix3(normalMat).normalize()
      }
      const dst = (vOff + i) * 3
      positions[dst] = tmpPos.x
      positions[dst + 1] = tmpPos.y
      positions[dst + 2] = tmpPos.z
      normals[dst] = tmpNor.x
      normals[dst + 1] = tmpNor.y
      normals[dst + 2] = tmpNor.z
      if (uvAttr) {
        const uvDst = (vOff + i) * 2
        uvs[uvDst] = uvAttr.getX(i)
        uvs[uvDst + 1] = uvAttr.getY(i)
      }
      colors[dst] = col.r
      colors[dst + 1] = col.g
      colors[dst + 2] = col.b
    }

    if (geo.index) {
      const src = geo.index.array
      for (let i = 0; i < src.length; i++) indices[iOff + i] = src[i] + vOff
      iOff += src.length
    } else {
      for (let i = 0; i < count; i++) indices[iOff + i] = vOff + i
      iOff += count
    }
    vOff += count
    geo.dispose()
  }

  const merged = new BufferGeometry()
  merged.setAttribute('position', new Float32BufferAttribute(positions, 3))
  merged.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  merged.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  merged.setAttribute('color', new Float32BufferAttribute(colors, 3))
  merged.setIndex(Array.from(indices))
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

/** 鼓腹圓鼓宮燈半徑曲線（t ∈ [0, 1] 由底至頂）。 */
function lanternProfileRadius(t: number): number {
  const s = Math.sin(t * PI)
  return 0.068 + 0.088 * Math.pow(Math.max(0, s), 0.72)
}

/** 建立大紅金絲宮燈（樞紐在頂部掛點 y=0，向下延伸至 y=-0.544），回傳發光燈身與燙金飾件兩份合併幾何。 */
function buildPalaceLanternGeometries(): { body: BufferGeometry; trim: BufferGeometry } {
  const bodyBottom = -0.372
  const bodyTop = -0.112
  const bodyH = bodyTop - bodyBottom
  const steps = 16

  const bodyPts: Vector2[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    bodyPts.push(new Vector2(lanternProfileRadius(t), bodyBottom + t * bodyH))
  }
  const body = new LatheGeometry(bodyPts, 18)
  body.computeVertexNormals()
  body.computeBoundingBox()
  body.computeBoundingSphere()

  const trimParts: ColoredGeoInput[] = []
  const mAt = (y: number, rx = 0, ry = 0, rz = 0): Matrix4 =>
    new Matrix4().compose(
      new Vector3(0, y, 0),
      new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'XYZ')),
      new Vector3(1, 1, 1),
    )

  // 頂部深紅短掛繩與金掛珠
  trimParts.push({ geo: new CylinderGeometry(0.008, 0.008, 0.068, 8), color: DEEP_RED, matrix: mAt(-0.034) })
  trimParts.push({ geo: new SphereGeometry(0.017, 10, 8), color: GOLD, matrix: mAt(-0.070) })

  // 上燙金蓋托（階梯圓盤，與燈身頂緣留出清晰輪廓）
  const topCapPts = [
    new Vector2(0.004, -0.072),
    new Vector2(0.058, -0.076),
    new Vector2(0.074, -0.088),
    new Vector2(0.094, -0.096),
    new Vector2(0.094, -0.110),
    new Vector2(0.068, -0.110),
  ]
  trimParts.push({ geo: new LatheGeometry(topCapPts, 16), color: GOLD })

  // 下燙金蓋托
  const botCapPts = [
    new Vector2(0.068, -0.374),
    new Vector2(0.090, -0.374),
    new Vector2(0.090, -0.390),
    new Vector2(0.068, -0.398),
    new Vector2(0.046, -0.408),
    new Vector2(0.004, -0.410),
  ]
  trimParts.push({ geo: new LatheGeometry(botCapPts, 16), color: GOLD })

  // 8 條立體金色瓜稜（半徑外推 +0.008 m，緊貼燈身又絕不共面）
  for (let k = 0; k < 8; k++) {
    const angle = (k / 8) * PI * 2
    const ca = Math.cos(angle)
    const sa = Math.sin(angle)
    const curvePts: Vector3[] = []
    for (let i = 0; i <= 10; i++) {
      const t = i / 10
      const r = lanternProfileRadius(t) + 0.008
      curvePts.push(new Vector3(ca * r, bodyBottom + t * bodyH, sa * r))
    }
    const curve = new CatmullRomCurve3(curvePts)
    trimParts.push({ geo: new TubeGeometry(curve, 12, 0.0046, 5, false), color: GOLD })
  }

  // 上下腰部描金細環
  trimParts.push({ geo: new TorusGeometry(0.088, 0.0055, 6, 20), color: WARM_GOLD, matrix: mAt(-0.114, PI / 2) })
  trimParts.push({ geo: new TorusGeometry(0.085, 0.0055, 6, 20), color: WARM_GOLD, matrix: mAt(-0.370, PI / 2) })

  // 底部紅金飾珠與金色細流蘇（底端 y = -0.544）
  trimParts.push({ geo: new SphereGeometry(0.017, 10, 8), color: VERMILION, matrix: mAt(-0.418) })
  trimParts.push({ geo: new SphereGeometry(0.012, 8, 6), color: GOLD, matrix: mAt(-0.436) })
  trimParts.push({ geo: new CylinderGeometry(0.009, 0.022, 0.102, 10), color: WARM_GOLD, matrix: mAt(-0.493) })

  return { body, trim: mergeColoredGeos(trimParts) }
}

/** 建立船形金元寶幾何（底面 y = -0.5，頂約 +0.5，寬 1、深 0.62）。 */
function buildIngotGeometry(): BufferGeometry {
  const boat = new BoxGeometry(1.0, 0.42, 0.56, 8, 2, 4)
  const pos = boat.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const nx = x / 0.5 // [-1, 1]
    const ny = (y + 0.21) / 0.42 // [0, 1]
    // 上緣略寬並於兩端翹起成經典元寶船身，底面保持平穩貼近 y = -0.5
    const pinchX = 0.76 + 0.26 * ny
    const pinchZ = (0.72 + 0.28 * ny) * (1 - 0.18 * nx * nx)
    const lift = nx * nx * (0.28 * ny + 0.10)
    pos.setXYZ(i, x * pinchX, -0.5 + ny * 0.44 + lift, z * pinchZ)
  }
  boat.computeVertexNormals()

  const dome = new SphereGeometry(0.26, 12, 8)
  const domeMat = new Matrix4().compose(
    new Vector3(0, -0.02, 0),
    new Quaternion(),
    new Vector3(1.05, 0.92, 0.88),
  )
  return mergeColoredGeos([
    { geo: boat, color: GOLD },
    { geo: dome, color: WARM_GOLD, matrix: domeMat },
  ])
}

/** 建立單片圓潤梅花瓣輪廓幾何（半徑約 0.030 m）。 */
function buildPetalGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(0, -0.022)
  s.bezierCurveTo(0.024, -0.018, 0.030, 0.012, 0.010, 0.026)
  s.quadraticCurveTo(0, 0.020, -0.010, 0.026)
  s.bezierCurveTo(-0.030, 0.012, -0.024, -0.018, 0, -0.022)
  const geo = new ShapeGeometry(s, 8)
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  return geo
}

/** 繪製 1024×1024 春聯橫批、左右直聯與倒貼「福」字斗方共用高解析貼圖。 */
function createCoupletAtlasCanvas(bgImage?: HTMLImageElement): HTMLCanvasElement {
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const serif = "'Noto Serif TC', 'DFKai-SB', 'BiauKai', serif"

  const drawPaper = (x: number, y: number, w: number, h: number, seedBase: number, border = 10) => {
    ctx.save()
    // 生圖灑金梅枝春聯紙作底（春聯文字仍由 canvas 繪製，保證可讀；紙紋載入後重繪）
    if (bgImage) {
      ctx.beginPath()
      ctx.rect(x, y, w, h)
      ctx.clip()
      const scale = Math.max(w, h) / 512
      ctx.drawImage(bgImage, x, y, 512 * scale, 512 * scale)
      ctx.restore()
      ctx.save()
    }
    const grad = ctx.createLinearGradient(x, y, x + w, y + h)
    grad.addColorStop(0, bgImage ? 'rgba(166, 28, 36, 0.42)' : '#a61c24')
    grad.addColorStop(0.5, bgImage ? 'rgba(194, 39, 47, 0.30)' : '#c2272f')
    grad.addColorStop(1, bgImage ? 'rgba(132, 22, 29, 0.48)' : '#84161d')
    ctx.fillStyle = grad
    ctx.fillRect(x, y, w, h)

    // 細緻灑金箔點（確定性分佈）
    const flakes = Math.floor((w * h) / 4200)
    for (let i = 0; i < flakes; i++) {
      const fx = x + 6 + seeded(seedBase + i * 3.1) * (w - 12)
      const fy = y + 6 + seeded(seedBase + i * 7.3) * (h - 12)
      const r = 1.2 + seeded(seedBase + i * 11.7) * 2.8
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 224, 130, 0.36)' : 'rgba(232, 191, 84, 0.24)'
      ctx.fillRect(fx, fy, r, r)
    }

    // 雙層燙金細線框與四角小回紋
    ctx.strokeStyle = '#f0cb68'
    ctx.lineWidth = Math.max(3, border * 0.45)
    ctx.strokeRect(x + border, y + border, w - border * 2, h - border * 2)
    const inner = border * 1.9
    ctx.strokeStyle = '#d8a63c'
    ctx.lineWidth = Math.max(1.5, border * 0.2)
    ctx.strokeRect(x + inner, y + inner, w - inner * 2, h - inner * 2)

    const cLen = border * 1.35
    ctx.fillStyle = '#f5d67c'
    for (const cx of [x + inner, x + w - inner - cLen]) {
      for (const cy of [y + inner, y + h - inner - cLen]) {
        ctx.strokeRect(cx, cy, cLen, cLen)
      }
    }
    ctx.restore()
  }

  const drawGoldChar = (ch: string, cx: number, cy: number, px: number) => {
    ctx.font = `700 ${px}px ${serif}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = 'rgba(72, 10, 12, 0.55)'
    ctx.fillText(ch, cx + px * 0.03, cy + px * 0.035)
    ctx.fillStyle = '#f5d576'
    ctx.fillText(ch, cx, cy)
  }

  // 1. 門外橫批：新春大吉（寬高比 992 / 216 ≈ 4.59）
  drawPaper(16, 16, 992, 216, 11, 12)
  const bannerChars = ['新', '春', '大', '吉']
  for (let i = 0; i < bannerChars.length; i++) {
    drawGoldChar(bannerChars[i], 16 + 150 + i * 230, 16 + 112, 138)
  }

  // 2. 上聯：福星高照聖小熊（高寬比 752 / 120 ≈ 6.27）
  drawPaper(16, 256, 120, 752, 73, 7)
  const upperChars = ['福', '星', '高', '照', '聖', '小', '熊']
  for (let i = 0; i < upperChars.length; i++) {
    drawGoldChar(upperChars[i], 16 + 60, 256 + 76 + i * 100, 78)
  }

  // 3. 下聯：萬事如意過好年（高寬比 752 / 120 ≈ 6.27）
  drawPaper(160, 256, 120, 752, 149, 7)
  const lowerChars = ['萬', '事', '如', '意', '過', '好', '年']
  for (let i = 0; i < lowerChars.length; i++) {
    drawGoldChar(lowerChars[i], 160 + 60, 256 + 76 + i * 100, 78)
  }

  // 4. 倒貼「福」字斗方（680×680；3D 平面繞 +Z 轉 +45° 時右上角朝正上，故繪字轉 +225° 使「福」字正宗倒貼）
  const fx = 320
  const fy = 288
  const fs = 680
  drawPaper(fx, fy, fs, fs, 257, 22)
  ctx.save()
  ctx.translate(fx + fs / 2, fy + fs / 2)
  ctx.rotate((5 * PI) / 4)
  // 內部小八角金環點綴
  ctx.strokeStyle = 'rgba(240, 203, 104, 0.55)'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(0, 0, 215, 0, PI * 2)
  ctx.stroke()
  drawGoldChar('福', 0, 8, 340)
  ctx.restore()

  return canvas
}

interface QuadSpec {
  w: number
  h: number
  u0: number
  v0: number
  u1: number
  v1: number
  x: number
  y: number
  z: number
  rx?: number
  ry?: number
  rz?: number
}

/** 將多張春聯／斗方平面合併為單一 indexed BufferGeometry（1 draw call）。 */
function buildMergedQuads(quads: QuadSpec[]): BufferGeometry {
  const n = quads.length
  const positions = new Float32Array(n * 4 * 3)
  const normals = new Float32Array(n * 4 * 3)
  const uvs = new Float32Array(n * 4 * 2)
  const indices: number[] = []
  const mat = new Matrix4()
  const quat = new Quaternion()
  const euler = new Euler(0, 0, 0, 'XYZ')
  const pos = new Vector3()
  const nor = new Vector3()

  for (let i = 0; i < n; i++) {
    const q = quads[i]
    euler.set(q.rx ?? 0, q.ry ?? 0, q.rz ?? 0, 'XYZ')
    quat.setFromEuler(euler)
    mat.compose(new Vector3(q.x, q.y, q.z), quat, new Vector3(1, 1, 1))
    nor.set(0, 0, 1).applyQuaternion(quat).normalize()

    const hw = q.w * 0.5
    const hh = q.h * 0.5
    const corners: readonly [number, number, number, number][] = [
      [-hw, -hh, q.u0, q.v0],
      [hw, -hh, q.u1, q.v0],
      [hw, hh, q.u1, q.v1],
      [-hw, hh, q.u0, q.v1],
    ]
    const base = i * 4
    for (let k = 0; k < 4; k++) {
      const [lx, ly, u, v] = corners[k]
      pos.set(lx, ly, 0).applyMatrix4(mat)
      const vi = (base + k) * 3
      positions[vi] = pos.x
      positions[vi + 1] = pos.y
      positions[vi + 2] = pos.z
      normals[vi] = nor.x
      normals[vi + 1] = nor.y
      normals[vi + 2] = nor.z
      const ui = (base + k) * 2
      uvs[ui] = u
      uvs[ui + 1] = v
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  return geo
}

/** 合併無頂點色 indexed/non-indexed 幾何（用於金紅繩 TubeGeometry）。 */
function mergePlainGeos(geos: BufferGeometry[]): BufferGeometry {
  let totalVerts = 0
  let totalIdx = 0
  for (const g of geos) {
    totalVerts += g.getAttribute('position').count
    totalIdx += g.index ? g.index.count : g.getAttribute('position').count
  }
  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const uvs = new Float32Array(totalVerts * 2)
  const indices: number[] = []
  let vOff = 0
  for (const g of geos) {
    const pos = g.getAttribute('position')
    const nor = g.getAttribute('normal')
    const uv = g.getAttribute('uv')
    const count = pos.count
    for (let i = 0; i < count; i++) {
      const dst = (vOff + i) * 3
      positions[dst] = pos.getX(i)
      positions[dst + 1] = pos.getY(i)
      positions[dst + 2] = pos.getZ(i)
      normals[dst] = nor.getX(i)
      normals[dst + 1] = nor.getY(i)
      normals[dst + 2] = nor.getZ(i)
      if (uv) {
        uvs[(vOff + i) * 2] = uv.getX(i)
        uvs[(vOff + i) * 2 + 1] = uv.getY(i)
      }
    }
    if (g.index) {
      const src = g.index.array
      for (let i = 0; i < src.length; i++) indices.push(src[i] + vOff)
    } else {
      for (let i = 0; i < count; i++) indices.push(vOff + i)
    }
    vOff += count
    g.dispose()
  }
  const merged = new BufferGeometry()
  merged.setAttribute('position', new Float32BufferAttribute(positions, 3))
  merged.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  merged.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  merged.setIndex(indices)
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

/**
 * 掛載蘑菇屋農曆新年裝飾至 `homeCabin`（世界座標與 `forestCabin.ts` 一致，地板 `FLOOR_Y = -1.73`，屋心 `(0, *, 5.55)`）。
 * 若非檔期（`!force && !isLunarNewYearSeason()`），不建立任何 Mesh 與材質，直接回傳空函式（0 draw calls / 0 記憶體）。
 */
export function addCabinLunarNewYear(parent: Object3D, force = false): {
  update(t: number, paused: boolean): void
  dispose(): void
} {
  if (!force && !isLunarNewYearSeason()) {
    return {
      update() {},
      dispose() {},
    }
  }

  const root = new Group()
  root.name = 'cabinLunarNewYear'
  parent.add(root)

  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  const textures = new Set<Texture>()
  const instances = new Set<InstancedMesh>()
  let disposed = false

  const mount = <T extends Mesh<BufferGeometry, Material>>(mesh: T, name: string): T => {
    mesh.name = name
    mesh.castShadow = false
    mesh.receiveShadow = false
    mesh.userData.noShadow = true
    geometries.add(mesh.geometry)
    materials.add(mesh.material)
    root.add(mesh)
    return mesh
  }

  // 共用基礎幾何與靜態實例批次（維持低 draw calls）
  const boxGeo = new BoxGeometry(1, 1, 1)
  const cylGeo = new CylinderGeometry(0.5, 0.5, 1, 14)
  const taperGeo = new CylinderGeometry(0.5, 0.36, 1, 14) // 上寬下窄，適合花盆與流蘇
  const ballGeo = new SphereGeometry(0.5, 12, 8)
  const torusGeo = new TorusGeometry(0.5, 0.14, 8, 16)
  const ingotGeo = buildIngotGeometry()
  for (const g of [boxGeo, cylGeo, taperGeo, ballGeo, torusGeo, ingotGeo]) geometries.add(g)

  const matteMat = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.05,
    envMapIntensity: 0.48,
  })
  const miniGlowMat = new MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xff4c24,
    emissiveIntensity: 1.15,
    roughness: 0.48,
    metalness: 0.0,
    envMapIntensity: 0.35,
  })
  const texLoader = new TextureLoader()
  const loadTex = (url: string, rx = 1, ry = 1, srgb = true) => {
    const t = texLoader.load(url)
    if (srgb) t.colorSpace = SRGBColorSpace
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(rx, ry)
    t.anisotropy = 4
    textures.add(t)
    return t
  }
  // 生圖材質：金桔葉冠（葉+果）、飽滿金桔果皮油胞、樹皮分枝與宮燈紅金雲紋
  const kumquatTex = loadTex(lunarKumquatUrl, 2, 1.4)
  const kumquatMat = new MeshStandardMaterial({ map: kumquatTex, roughness: 0.8, metalness: 0, envMapIntensity: 0.4 })
  const kumquatSkinTex = loadTex(lunarKumquatSkinUrl, 1, 1)
  const kumquatFruitMat = new MeshStandardMaterial({
    map: kumquatSkinTex,
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.04,
    envMapIntensity: 0.58,
  })
  const barkTex = loadTex(barkUrl, 1.5, 3)
  const barkMat = new MeshStandardMaterial({
    map: barkTex,
    color: 0x9c7258,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.35,
  })
  // 2 盆金桔盆栽深色高粗糙度培養土材質（複用 atlas3-bark.webp 細緻深土紋，對齊聖誕紅陶盆品質）
  const soilTex = loadTex(barkUrl, 2.2, 2.2)
  const soilMat = new MeshStandardMaterial({
    map: soilTex,
    color: SOIL,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.18,
  })
  const lanternTex = loadTex(lunarLanternUrl, 2, 1)
  // 生圖材質第二批：紅包/中國結編繩/全盒牡丹紋/梅花瓣/紅金織錦（instanceColor 近白 tint）
  const redPacketTex = loadTex(lunarRedPacketUrl, 1, 1)
  const knotTex = loadTex(lunarKnotUrl, 1.6, 1.6)
  const candyBoxTex = loadTex(lunarCandyBoxUrl, 2, 1)
  const brocadeTex = loadTex(lunarBrocadeUrl, 2.4, 1.2)
  const petalTex = loadTex(lunarPetalUrl, 16, 16) // ShapeGeometry UV 為形狀座標（±0.03），需放大
  petalTex.offset.set(0.5, 0.5)
  // 鎏金箔、古董黃銅 PBR 與深漆木紋（用於宮燈飾件、金元寶、卷軸金棒、斗方金框、中國結金塊與春聯漆木框）
  const foilTex = loadTex(newyearFoilUrl, 1.8, 1.8)
  const agedBrassTex = loadTex(agedBrassUrl, 1.6, 1.6)
  const agedBrassNormal = loadTex(agedBrassNormalUrl, 1.6, 1.6, false)
  const agedBrassRough = loadTex(agedBrassRoughUrl, 1.6, 1.6, false)
  const lacquerWoodTex = loadTex(cabinWoodUrl, 2, 0.5)

  const redPacketMat = new MeshStandardMaterial({ map: redPacketTex, roughness: 0.62, metalness: 0.05, envMapIntensity: 0.45 })
  const knotMat = new MeshStandardMaterial({ map: knotTex, roughness: 0.8, metalness: 0.0, envMapIntensity: 0.35 })
  const candyBoxMat = new MeshStandardMaterial({ map: candyBoxTex, roughness: 0.42, metalness: 0.12, envMapIntensity: 0.55 })
  const brocadeMat = new MeshStandardMaterial({ map: brocadeTex, roughness: 0.68, metalness: 0.08, envMapIntensity: 0.45 })
  const goldFoilMat = new MeshStandardMaterial({
    map: foilTex,
    color: 0xffffff,
    emissive: 0x3b2404,
    emissiveIntensity: 0.36,
    roughness: 0.24,
    metalness: 0.82,
    envMapIntensity: 0.88,
  })
  const agedBrassMat = new MeshStandardMaterial({
    map: agedBrassTex,
    normalMap: agedBrassNormal,
    roughnessMap: agedBrassRough,
    color: 0xffdf88,
    emissive: 0x362004,
    emissiveIntensity: 0.28,
    roughness: 0.32,
    metalness: 0.78,
    envMapIntensity: 0.84,
  })
  const lacquerWoodMat = new MeshStandardMaterial({
    map: lacquerWoodTex,
    color: 0x7c2226,
    roughness: 0.40,
    metalness: 0.08,
    envMapIntensity: 0.55,
  })
  const ingotMat = new MeshStandardMaterial({
    map: foilTex,
    vertexColors: true,
    emissive: 0x4a2e04,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.84,
    envMapIntensity: 0.90,
  })
  for (const m of [
    matteMat, miniGlowMat, kumquatMat, kumquatFruitMat, barkMat, soilMat,
    redPacketMat, knotMat, candyBoxMat, brocadeMat,
    goldFoilMat, agedBrassMat, lacquerWoodMat, ingotMat,
  ]) materials.add(m)

  // 迷你燈籠共用宮燈生圖紋（map+emissiveMap，tint 近白）
  miniGlowMat.map = lanternTex
  miniGlowMat.emissiveMap = lanternTex
  miniGlowMat.emissive.setHex(0xff7a45)
  miniGlowMat.emissiveIntensity = 0.95
  miniGlowMat.needsUpdate = true

  type BatchKey =
    | 'box' | 'cyl' | 'taper' | 'ball' | 'torus' | 'ingot' | 'miniGlow'
    | 'kumquat' | 'kumquatFruit' | 'barkCyl' | 'soilCyl' | 'lacquerBox'
    | 'goldBox' | 'goldCyl' | 'goldBall' | 'goldTorus' | 'goldTaper'
    | 'packetBox' | 'knotBox' | 'knotTorus' | 'candyCyl' | 'brocadeTaper'
  const batches: Record<BatchKey, { matrix: Matrix4; color: Color }[]> = {
    box: [],
    cyl: [],
    taper: [],
    ball: [],
    torus: [],
    ingot: [],
    miniGlow: [],
    kumquat: [],
    kumquatFruit: [],
    barkCyl: [],
    soilCyl: [],
    lacquerBox: [],
    goldBox: [],
    goldCyl: [],
    goldBall: [],
    goldTorus: [],
    goldTaper: [],
    packetBox: [],
    knotBox: [],
    knotTorus: [],
    candyCyl: [],
    brocadeTaper: [],
  }

  const tmpPos = new Vector3()
  const tmpEuler = new Euler(0, 0, 0, 'XYZ')
  const tmpQuat = new Quaternion()
  const tmpScale = new Vector3()
  const tmpQuatYaw = new Quaternion()
  const tmpQuatLocal = new Quaternion()
  const upVec = new Vector3(0, 1, 0)

  const push = (
    key: BatchKey,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    tmpPos.set(x, y, z)
    tmpEuler.set(rx, ry, rz, 'XYZ')
    tmpQuat.setFromEuler(tmpEuler)
    tmpScale.set(w, h, d)
    batches[key].push({
      matrix: new Matrix4().compose(tmpPos, tmpQuat, tmpScale),
      color: new Color(color),
    })
  }

  const pushLocal = (
    key: BatchKey,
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
    lrx = 0,
    lry = 0,
    lrz = 0,
  ) => {
    const [wx, wz] = localToWorld(cx, cz, yaw, lx, lz)
    tmpPos.set(wx, y, wz)
    tmpQuatYaw.setFromAxisAngle(upVec, yaw)
    tmpEuler.set(lrx, lry, lrz, 'XYZ')
    tmpQuatLocal.setFromEuler(tmpEuler)
    tmpQuat.copy(tmpQuatYaw).multiply(tmpQuatLocal)
    tmpScale.set(w, h, d)
    batches[key].push({
      matrix: new Matrix4().compose(tmpPos, tmpQuat, tmpScale),
      color: new Color(color),
    })
  }

  const pushSegment = (
    color: number,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    dia: number,
    key: 'cyl' | 'barkCyl' | 'goldCyl' = 'cyl',
  ) => {
    const dx = x1 - x0
    const dy = y1 - y0
    const dz = z1 - z0
    const len = Math.hypot(dx, dy, dz)
    if (len < 1e-4) return
    const dir = new Vector3(dx / len, dy / len, dz / len)
    tmpQuat.setFromUnitVectors(upVec, dir)
    tmpPos.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5)
    tmpScale.set(dia, len, dia)
    batches[key].push({
      matrix: new Matrix4().compose(tmpPos, tmpQuat, tmpScale),
      color: new Color(color),
    })
  }

  // =========================================================================
  // 1. 成對大紅金絲宮燈（2 對共 4 盞：門前雨簷左右 1 對 + 室內書櫃上方 1 對）
  // =========================================================================
  interface LanternAnchor {
    x: number
    y: number
    z: number
    scale: number
    amp: number
    phase: number
  }
  const lanternAnchors: readonly LanternAnchor[] = [
    // 門外迎賓對燈：掛於雨簷外側前下方，避開迎賓燈柱 (z=1.02)、168° 大門 (z>=1.92)、門洞 (|x|<=0.98) 與橘菇旗桿 (±2.00)
    { x: -1.34, y: 0.94, z: 1.48, scale: 1.0, amp: 0.048, phase: 0.0 },
    { x: 1.34, y: 0.94, z: 1.48, scale: 1.0, amp: 0.048, phase: 1.45 },
    // 室內迎福對燈：懸於大書櫃前方、閣樓樓板底 (1.31) 之下（舊 y=2.28 在閣樓床上方、流蘇垂入枕頭區且吊繩頂浮空）
    { x: -0.92, y: 1.24, z: 7.74, scale: 0.78, amp: 0.028, phase: 0.8 },
    { x: 0.92, y: 1.24, z: 7.74, scale: 0.78, amp: 0.028, phase: 2.25 },
  ]
  // 門外小金吊臂（從雨簷底下方橫梁外側附近水平伸至掛點，與雨簷木梁及端點金珠皆保持 >= 6 mm 淨空）
  for (const side of [-1, 1]) {
    pushSegment(0xffffff, side * 1.24, 0.94, 1.48, side * 1.320, 0.94, 1.48, 0.012, 'goldCyl')
    push('goldBall', 0xffe49c, side * 1.34, 0.94, 1.48, 0.026, 0.026, 0.026)
    // 室內宮燈細深紅吊繩（向上接閣樓樓板底 y = 1.31，不浮空）
    pushSegment(DEEP_RED, side * 0.92, 1.258, 7.74, side * 0.92, 1.315, 7.74, 0.010)
    push('goldBall', 0xffe49c, side * 0.92, 1.24, 7.74, 0.022, 0.022, 0.022)
  }

  const { body: lanternBodyGeo, trim: lanternTrimGeo } = buildPalaceLanternGeometries()
  const lanternGlowMat = new MeshStandardMaterial({
    map: lanternTex,
    emissiveMap: lanternTex,
    color: 0xffffff,
    emissive: 0xff8a55,
    emissiveIntensity: 0.85,
    roughness: 0.48,
    metalness: 0.0,
    envMapIntensity: 0.35,
  })
  const lanternTrimMat = new MeshStandardMaterial({
    map: foilTex,
    vertexColors: true,
    emissive: 0x3b2404,
    emissiveIntensity: 0.42,
    roughness: 0.24,
    metalness: 0.82,
    envMapIntensity: 0.88,
  })
  const lanternBodyMesh = mount(
    new InstancedMesh(lanternBodyGeo, lanternGlowMat, lanternAnchors.length),
    'palaceLanternBodies',
  )
  const lanternTrimMesh = mount(
    new InstancedMesh(lanternTrimGeo, lanternTrimMat, lanternAnchors.length),
    'palaceLanternTrims',
  )
  lanternBodyMesh.frustumCulled = false
  lanternTrimMesh.frustumCulled = false
  instances.add(lanternBodyMesh)
  instances.add(lanternTrimMesh)

  const lanternMat = new Matrix4()
  const applyLanternPose = (t: number) => {
    for (let i = 0; i < lanternAnchors.length; i++) {
      const a = lanternAnchors[i]
      const swayZ = Math.sin(t * 1.45 + a.phase) * a.amp
      const swayX = Math.cos(t * 0.95 + a.phase) * (a.amp * 0.25)
      tmpPos.set(a.x, a.y, a.z)
      tmpEuler.set(swayX, 0, swayZ, 'XYZ')
      tmpQuat.setFromEuler(tmpEuler)
      tmpScale.setScalar(a.scale)
      lanternMat.compose(tmpPos, tmpQuat, tmpScale)
      lanternBodyMesh.setMatrixAt(i, lanternMat)
      lanternTrimMesh.setMatrixAt(i, lanternMat)
    }
    lanternBodyMesh.instanceMatrix.needsUpdate = true
    lanternTrimMesh.instanceMatrix.needsUpdate = true
  }
  applyLanternPose(0)

  // =========================================================================
  // 2. 紅底燙金春聯橫批 + 大門內側直聯 + 倒貼「福」字菱形斗方（1 張 Atlas）
  // =========================================================================
  const uvRect = (px: number, py: number, pw: number, ph: number) => ({
    u0: px / 1024,
    v0: 1 - (py + ph) / 1024,
    u1: (px + pw) / 1024,
    v1: 1 - py / 1024,
  })
  const coupletQuads: QuadSpec[] = []

  // 2a. 門外橫批「新春大吉」：掛於門前雨簷正中前緣正前方（朝 -Z），雨簷最近 z = 1.165，留 >= 15 mm 淨空
  {
    const bx = 0
    const by = 1.24
    const bz = 1.142
    const bw = 0.78
    const bh = 0.17
    coupletQuads.push({ w: bw, h: bh, ...uvRect(16, 16, 992, 216), x: bx, y: by, z: bz, ry: PI })
    // 上下漆木細框（套用溫潤深漆木紋，縮短於左右卷軸內側留 6 mm 間隙防共面，後緣 z = 1.148 離雨簷 17 mm）
    push('lacquerBox', 0xffffff, bx, by + bh * 0.5 + 0.008, bz + 0.001, bw - 0.008, 0.014, 0.010)
    push('lacquerBox', 0xffffff, bx, by - bh * 0.5 - 0.008, bz + 0.001, bw - 0.008, 0.014, 0.010)
    for (const s of [-1, 1]) {
      push('goldCyl', 0xffffff, bx + s * (bw * 0.5 + 0.011), by, bz + 0.001, 0.018, bh + 0.048, 0.018)
      push('goldBall', 0xffe49c, bx + s * (bw * 0.5 + 0.011), by + bh * 0.5 + 0.032, bz + 0.001, 0.024, 0.024, 0.024)
      push('goldBall', 0xffe49c, bx + s * (bw * 0.5 + 0.011), by - bh * 0.5 - 0.032, bz + 0.001, 0.024, 0.024, 0.024)
    }
  }

  // 2b. 左右直聯：因門外直框已被 168° 外開大門遮擋，改貼於大門內側直框前緣（朝 +Z，屋內一眼可見）
  // 面對大門內側（相機朝 -Z）時，右側 +X 為上聯「福星高照聖小熊」，左側 -X 為下聯「萬事如意過好年」
  for (const [side, uv] of [
    [1, uvRect(16, 256, 120, 752)],
    [-1, uvRect(160, 256, 120, 752)],
  ] as const) {
    const cx = side * 1.13
    const cy = -0.26
    const cz = 2.872 // 門框 DARK_WOOD 內緣 z = 2.850（HONEY 2.855），留 >= 17 mm
    const cw = 0.16
    const ch = 1.00
    coupletQuads.push({ w: cw, h: ch, ...uv, x: cx, y: cy, z: cz, ry: 0 })
    // 上下金木卷軸圓棒（後緣 z = 2.863 離 DARK_WOOD 13 mm）
    for (const v of [-1, 1]) {
      const ryPos = cy + v * (ch * 0.5 + 0.008)
      push('goldCyl', 0xffffff, cx, ryPos, cz, 0.016, cw + 0.024, 0.016, 0, 0, PI / 2)
      for (const e of [-1, 1]) {
        push('goldBall', 0xfff0b8, cx + e * (cw * 0.5 + 0.015), ryPos, cz, 0.020, 0.020, 0.020)
      }
    }
  }

  // 2c. 室內壁爐煙罩正中倒貼「福」字菱形斗方（STONE_MID 正面 local z = +0.01，朝局部 -Z 面向廳心）
  const fpX = 2.02
  const fpZ = 7.16
  const fpYaw = 0.88
  {
    const fSize = 0.29
    const fY = 1.05
    const fLz = 0.043 // 離煙罩正面 12 mm（>= 8 mm）
    const [wx, wz] = localToWorld(fpX, fpZ, fpYaw, 0, fLz)
    coupletQuads.push({
      w: fSize,
      h: fSize,
      ...uvRect(320, 288, 680, 680),
      x: wx,
      y: fY,
      z: wz,
      ry: fpYaw + PI,
      rz: PI / 4,
    })
    // 四邊細金木框（縮短避開四角重疊，四角以燙金圓珠收口；後緣 local z = +0.002 離煙罩 8 mm）
    const half = fSize * 0.5 + 0.008
    const cornerR = half * Math.SQRT2
    for (let k = 0; k < 4; k++) {
      const a = (k * PI) / 2 + PI / 4
      pushLocal('goldBox', 0xffe49c, fpX, fpZ, fpYaw, Math.cos(a) * half, fY + Math.sin(a) * half, fLz + 0.001, 0.009, fSize - 0.008, 0.006, 0, 0, a)
      const ca = (k * PI) / 2
      pushLocal('goldBall', 0xfff0b8, fpX, fpZ, fpYaw, Math.cos(ca) * cornerR, fY + Math.sin(ca) * cornerR, fLz - 0.001, 0.014, 0.014, 0.010)
    }
  }

  // 2d. 室內大門拱頂內側倒貼「福」字小菱形斗方（門框最高 z = 2.865，下緣 y = 1.045 > 1.02 不侵門洞）
  {
    const dSize = 0.16
    const dY = 1.16
    const dZ = 2.882
    coupletQuads.push({
      w: dSize,
      h: dSize,
      ...uvRect(320, 288, 680, 680),
      x: 0,
      y: dY,
      z: dZ,
      ry: 0,
      rz: PI / 4,
    })
    const half = dSize * 0.5 + 0.007
    const cornerR = half * Math.SQRT2
    for (let k = 0; k < 4; k++) {
      const a = (k * PI) / 2 + PI / 4
      push('goldBox', 0xffe49c, Math.cos(a) * half, dY + Math.sin(a) * half, dZ, 0.008, dSize - 0.008, 0.006, 0, 0, a)
      const ca = (k * PI) / 2
      push('goldBall', 0xfff0b8, Math.cos(ca) * cornerR, dY + Math.sin(ca) * cornerR, dZ + 0.001, 0.013, 0.013, 0.009)
    }
  }

  if (typeof document !== 'undefined') {
    const atlasTex = new CanvasTexture(createCoupletAtlasCanvas())
    atlasTex.colorSpace = SRGBColorSpace
    textures.add(atlasTex)
    const coupletMat = new MeshStandardMaterial({
      map: atlasTex,
      emissiveMap: atlasTex,
      emissive: 0xffe6b8,
      emissiveIntensity: 0.26,
      roughness: 0.68,
      metalness: 0.04,
      envMapIntensity: 0.25,
      side: FrontSide,
    })
    // 生圖春聯紙紋載入後重繪底紙（橫批/直聯/福字維持 canvas，保證可讀）
    new TextureLoader().load(lunarCoupletPaperUrl, (paperTex) => {
      if (disposed) {
        paperTex.dispose()
        return
      }
      atlasTex.image = createCoupletAtlasCanvas(paperTex.image as HTMLImageElement)
      atlasTex.needsUpdate = true
      paperTex.dispose()
    })
    mount(new Mesh(buildMergedQuads(coupletQuads), coupletMat), 'coupletsAndFu')
  }

  // =========================================================================
  // 3. 2 盆喜氣「大吉大利」金桔招財樹盆栽（對稱置於大書櫃前左右空位）
  // =========================================================================
  const potBaseY = FLOOR_Y + 0.006 // 離地板 -1.730 留 6 mm 防共面
  const potCenters: readonly [x: number, z: number, seed: number][] = [
    [-0.64, 7.12, 17],
    [0.64, 7.12, 89],
  ]
  const foliageClusters: readonly [dx: number, dy: number, dz: number, rx: number, ry: number, rz: number, col: number][] = [
    [0.0, 0.67, 0.0, 0.24, 0.22, 0.24, LEAF_MID],
    [-0.10, 0.60, 0.06, 0.20, 0.19, 0.20, LEAF_DARK],
    [0.10, 0.61, 0.05, 0.20, 0.18, 0.20, LEAF_MID],
    [0.02, 0.60, -0.10, 0.21, 0.19, 0.20, LEAF_DARK],
    [-0.08, 0.72, -0.05, 0.18, 0.17, 0.18, LEAF_LIGHT],
    [0.08, 0.72, -0.03, 0.18, 0.17, 0.18, LEAF_MID],
    [0.0, 0.79, 0.01, 0.17, 0.15, 0.17, LEAF_LIGHT],
  ]

  for (const [px, pz, seed] of potCenters) {
    // 朱紅描金花盆（高 0.24 m，上寬 0.27 m、下寬 0.194 m）
    const potH = 0.24
    push('brocadeTaper', 0xffffff, px, potBaseY + potH * 0.5, pz, 0.27, potH, 0.27) // 生圖紅金織錦盆身
    // 盆口與盆腰燙金描邊環（略大於盆身防共面）
    push('goldTorus', 0xffffff, px, potBaseY + potH - 0.010, pz, 0.280, 0.280, 0.11, PI / 2)
    push('goldTorus', 0xfff0c0, px, potBaseY + potH * 0.52, pz, 0.246, 0.246, 0.08, PI / 2)
    // 盆內深棕培養土圓盤（低於盆口 18 mm，改套用深色高粗糙度 soilMat 對齊聖誕紅陶盆品質）
    push('soilCyl', 0xffffff, px, potBaseY + potH - 0.022, pz, 0.228, 0.016, 0.228)

    // 深棕主樹幹與 3 根分枝（套用樹皮紋理，半徑差 12 mm 且起點沿枝向微偏，避免側面三角形近共面）
    pushSegment(0xffffff, px, potBaseY + potH - 0.020, pz, px, potBaseY + 0.54, pz, 0.044, 'barkCyl')
    for (let b = 0; b < 3; b++) {
      const a = (b * PI * 2) / 3 + seed * 0.1
      pushSegment(
        0xffffff,
        px + Math.cos(a) * 0.020,
        potBaseY + 0.43 + b * 0.03,
        pz + Math.sin(a) * 0.020,
        px + Math.cos(a) * 0.105,
        potBaseY + 0.61,
        pz + Math.sin(a) * 0.105,
        0.020,
        'barkCyl',
      )
    }

    // 蓬鬆多球翠綠葉冠（各自賦予獨立傾角，避免相鄰球面經緯格線平行共面）
    for (let ci = 0; ci < foliageClusters.length; ci++) {
      const [dx, dy, dz, rx, ry, rz] = foliageClusters[ci]
      push('kumquat', [0xffffff, 0xeef4e2, 0xe2eed2][ci % 3], px + dx, potBaseY + dy, pz + dz, rx, ry, rz, ci * 0.67 + seed, ci * 1.13, ci * 0.41)
    }

    // 19 顆飽滿亮橘金桔果實（每盆 19 顆共 38 顆，套用柑橘果皮油胞紋理並賦予獨立傾角）
    const fruitCount = 19
    for (let i = 0; i < fruitCount; i++) {
      const u = (i + 0.5) / fruitCount
      const elev = -0.35 + u * 1.32 // 下層至冠頂
      const az = i * 2.39996 + seed // 黃金角均勻分佈
      const rHoriz = (0.160 + (i % 3) * 0.014) * Math.cos(elev * 0.70)
      const fx = px + Math.cos(az) * rHoriz
      const fy = potBaseY + 0.645 + Math.sin(elev) * 0.172
      const fz = pz + Math.sin(az) * rHoriz
      const sz = 0.042 + (i % 3) * 0.006
      push(
        'kumquatFruit',
        i % 2 === 0 ? 0xffffff : 0xffe8be,
        fx,
        fy,
        fz,
        sz,
        sz * 1.10,
        sz,
        seeded(seed + i * 3) * 1.4,
        az,
        seeded(seed + i * 5) * 1.4,
      )
    }

    // 4 個掛在枝頭的迷你紅包袋（生圖紅包紋 + 中央金箔點）
    for (let e = 0; e < 4; e++) {
      const az = e * (PI * 0.5) + 0.55 + seed * 0.05
      const er = 0.192
      const ex = px + Math.cos(az) * er
      const ey = potBaseY + 0.54 + (e % 2) * 0.07
      const ez = pz + Math.sin(az) * er
      const facing = Math.atan2(Math.cos(az), Math.sin(az))
      push('packetBox', 0xffffff, ex, ey, ez, 0.036, 0.052, 0.008, 0, facing, (e % 2 === 0 ? 1 : -1) * 0.08) // 生圖紅包紋
      push(
        'goldBall',
        0xffe49c,
        ex + Math.cos(az) * 0.007,
        ey + 0.002,
        ez + Math.sin(az) * 0.007,
        0.012,
        0.012,
        0.008,
      )
    }
  }

  // =========================================================================
  // 4. 大書櫃頂 & 壁爐台 迷你紅燈籠串 + 中央中國結吊飾
  // =========================================================================
  const ropeGeos: BufferGeometry[] = []

  // 4a. 大書櫃頂前緣（頂板 z ∈ [7.995, 8.405], y ∈ [0.024, 0.076]；避開頂部藥水瓶與小熊）
  {
    const bkFrontZ = 7.942 // 離頂板前緣 53 mm
    const spanX = 1.20
    const endY = 0.032
    const sag = 0.175
    const arcY = (u: number) => endY - sag * (1 - u * u)
    const pts: Vector3[] = []
    for (let i = 0; i <= 20; i++) {
      const u = -1 + (i / 20) * 2
      pts.push(new Vector3(u * spanX, arcY(u), bkFrontZ))
    }
    ropeGeos.push(new TubeGeometry(new CatmullRomCurve3(pts), 28, 0.006, 6, false))

    // 兩端金扣球與短掛桿（自掛繩後方 +14 mm 起步，避免與 TubeGeometry 共面）
    for (const s of [-1, 1]) {
      push('goldBall', 0xffe49c, s * spanX, endY, bkFrontZ, 0.022, 0.022, 0.022)
      pushSegment(0xffffff, s * spanX, endY, bkFrontZ + 0.016, s * spanX, endY, bkFrontZ + 0.044, 0.008, 'goldCyl')
    }

    // 8 顆迷你暖紅發光小燈籠（中央 u = 0 留給中國結）
    for (const u of [-0.88, -0.66, -0.44, -0.22, 0.22, 0.44, 0.66, 0.88]) {
      const lx = u * spanX
      const ly = arcY(u)
      push('goldCyl', 0xffffff, lx, ly - 0.016, bkFrontZ, 0.006, 0.028, 0.006)
      push('goldCyl', 0xffffff, lx, ly - 0.034, bkFrontZ, 0.036, 0.010, 0.036)
      push('miniGlow', 0xffe8d8, lx, ly - 0.068, bkFrontZ, 0.072, 0.062, 0.072)
      push('goldCyl', 0xffffff, lx, ly - 0.102, bkFrontZ, 0.032, 0.010, 0.032)
      push('goldTaper', 0xfff0b8, lx, ly - 0.128, bkFrontZ, 0.008, 0.040, 0.008, PI)
    }

    // 中央紅金中國結與垂穗（最低 y ≈ -0.47，高於中欄魔法藥水瓶頂 y = -0.57）
    const ky = arcY(0) - 0.095 // -0.238
    pushSegment(DEEP_RED, 0, arcY(0), bkFrontZ, 0, ky + 0.065, bkFrontZ, 0.009)
    push('goldBall', 0xffe49c, 0, ky + 0.068, bkFrontZ, 0.022, 0.022, 0.022)
    push('knotBox', 0xffffff, 0, ky, bkFrontZ, 0.098, 0.098, 0.020, 0, 0, PI / 4) // 生圖編繩中國結
    push('goldBox', 0xffe49c, 0, ky, bkFrontZ - 0.014, 0.044, 0.044, 0.006, 0, 0, PI / 4)
    // 四向盤長耳圈
    for (const [ox, oy] of [[0.068, 0], [-0.068, 0], [0, 0.068], [0, -0.068]] as const) {
      push(ox === 0 ? 'goldTorus' : 'knotTorus', 0xffffff, ox, ky + oy, bkFrontZ, 0.028, 0.028, 0.028)
    }
    push('goldBall', 0xffe49c, 0, ky - 0.092, bkFrontZ, 0.022, 0.022, 0.022)
    push('goldTaper', 0xfff0b8, 0, ky - 0.114, bkFrontZ, 0.024, 0.018, 0.024)
    push('brocadeTaper', 0xffffff, 0, ky - 0.178, bkFrontZ, 0.024, 0.100, 0.024, PI) // 生圖織錦垂穗
  }

  // 4b. 壁爐台前緣迷你紅金串燈（壁爐架前緣 lz = -0.31、兩隻聖誕襪最前 lz = -0.32，故置於 lz = -0.372）
  {
    const mLz = -0.372
    const mSpan = 0.60
    const mEndY = -0.520
    const mSag = 0.068
    const mArcY = (u: number) => mEndY - mSag * (1 - u * u)
    const pts: Vector3[] = []
    for (let i = 0; i <= 14; i++) {
      const u = -1 + (i / 14) * 2
      const [wx, wz] = localToWorld(fpX, fpZ, fpYaw, u * mSpan, mLz)
      pts.push(new Vector3(wx, mArcY(u), wz))
    }
    ropeGeos.push(new TubeGeometry(new CatmullRomCurve3(pts), 20, 0.0045, 6, false))

    for (const s of [-1, 1]) {
      pushLocal('goldBall', 0xffe49c, fpX, fpZ, fpYaw, s * mSpan, mEndY, mLz, 0.022, 0.022, 0.022, 0.5, 0.3, 0.2)
      const [ax, az] = localToWorld(fpX, fpZ, fpYaw, s * mSpan, mLz + 0.018)
      const [bx, bz] = localToWorld(fpX, fpZ, fpYaw, s * mSpan, mLz + 0.052)
      pushSegment(0xffffff, ax, mEndY, az, bx, mEndY, bz, 0.007, 'goldCyl')
    }
    for (const u of [-0.78, -0.52, -0.26, 0, 0.26, 0.52, 0.78]) {
      const ly = mArcY(u)
      pushLocal('goldCyl', 0xffffff, fpX, fpZ, fpYaw, u * mSpan, ly - 0.012, mLz, 0.005, 0.020, 0.005)
      pushLocal('miniGlow', 0xffffff, fpX, fpZ, fpYaw, u * mSpan, ly - 0.038, mLz, 0.044, 0.038, 0.044)
      pushLocal('goldBall', 0xffe49c, fpX, fpZ, fpYaw, u * mSpan, ly - 0.060, mLz, 0.012, 0.012, 0.012)
    }
  }

  const ropeTex = knotTex.clone()
  ropeTex.repeat.set(10, 1)
  ropeTex.needsUpdate = true
  textures.add(ropeTex)
  const ropeMat = new MeshStandardMaterial({
    map: ropeTex, // 生圖紅繩編織紋
    color: 0xd8b8b8,
    emissive: 0x361006,
    emissiveIntensity: 0.35,
    roughness: 0.72,
    metalness: 0.0,
    envMapIntensity: 0.35,
  })
  mount(new Mesh(mergePlainGeos(ropeGeos), ropeMat), 'lanternGarlandRopes')

  // =========================================================================
  // 5. 小圓茶几「新春團圓」全盒 + 紅包袋 + 金元寶，以及高空微旋紅金花瓣
  // =========================================================================
  const ttX = -0.41
  const ttZ = 6.74
  const ttSurfaceY = FLOOR_Y + 0.56 + 0.026 // -1.144
  const itemBaseY = ttSurfaceY + 0.006 // -1.138，離桌面 6 mm 防共面

  // 5a. 朱紅圓形描金糖果全盒（置於兩茶杯與茶壺間空位 rel(+0.165, -0.020)，外半徑含金環 0.060 m 避開茶杯）
  {
    const bx = ttX + 0.165
    const bz = ttZ - 0.020
    const boxH = 0.036
    push('candyCyl', 0xffffff, bx, itemBaseY + boxH * 0.5, bz, 0.104, boxH, 0.104) // 生圖全盒牡丹紋
    // 內盤離盒頂 6 mm，避免同向共面
    push('candyCyl', 0xb98a8a, bx, itemBaseY + boxH + 0.009, bz, 0.088, 0.006, 0.088)
    // TorusGeometry(0.5, 0.14) 外半徑 = 0.64 * scale ≈ 0.060 m
    push('goldTorus', 0xffffff, bx, itemBaseY + boxH - 0.004, bz, 0.094, 0.094, 0.044, PI / 2)
    push('goldTorus', 0xfff0c0, bx, itemBaseY + 0.011, bz, 0.094, 0.094, 0.036, PI / 2)
    // 盒內 3 顆迷你亮橘金桔 + 2 顆小金元寶（底面高於內盤頂面 >= 6 mm）
    const fillY = itemBaseY + boxH + 0.029
    for (const [ox, oz] of [[-0.020, -0.014], [0.003, -0.024], [-0.018, 0.017]] as const) {
      push('kumquatFruit', 0xffe8be, bx + ox, fillY, bz + oz, 0.024, 0.022, 0.024)
    }
    push('ingot', GOLD, bx + 0.019, fillY, bz - 0.002, 0.030, 0.020, 0.030, 0, 0.45)
    push('ingot', GOLD, bx + 0.010, fillY, bz + 0.020, 0.028, 0.018, 0.028, 0, -0.65)
  }

  // 5b. 2 只喜氣紅包袋（置於茶壺與蛋糕盤間空位，層間留 >= 6 mm 防共面）
  {
    const rx1 = ttX - 0.214
    const rz1 = ttZ + 0.052
    push('packetBox', 0xffffff, rx1, itemBaseY + 0.003, rz1, 0.042, 0.006, 0.064, 0, 0.36) // 生圖紅包紋
    push('goldCyl', 0xffffff, rx1, itemBaseY + 0.015, rz1, 0.013, 0.006, 0.013)

    const rx2 = ttX - 0.190
    const rz2 = ttZ + 0.086
    const y2 = itemBaseY + 0.024 // 離下只紅包金封口頂面 (itemBaseY + 0.018) 留 6 mm
    push('packetBox', 0xf2dede, rx2, y2 + 0.003, rz2, 0.042, 0.006, 0.064, 0, -0.28)
    push('goldCyl', 0xfff0c0, rx2, y2 + 0.015, rz2, 0.013, 0.006, 0.013)
  }

  // 5c. 1 顆招財小金元寶（置於茶壺與前茶杯間空位 rel(+0.030, -0.215)）
  {
    const ix = ttX + 0.030
    const iz = ttZ - 0.215
    push('ingot', GOLD, ix, itemBaseY + 0.016, iz, 0.058, 0.032, 0.058, 0, 0.52)
  }

  // 組裝所有靜態 InstancedMesh 批次
  const batchMeta: readonly [BatchKey, BufferGeometry, Material, string][] = [
    ['box', boxGeo, matteMat, 'lnyStaticBoxes'],
    ['cyl', cylGeo, matteMat, 'lnyStaticCyls'],
    ['taper', taperGeo, matteMat, 'lnyStaticTapers'],
    ['ball', ballGeo, matteMat, 'lnyStaticBalls'],
    ['torus', torusGeo, matteMat, 'lnyStaticToruses'],
    ['ingot', ingotGeo, ingotMat, 'lnyStaticIngots'],
    ['miniGlow', ballGeo, miniGlowMat, 'lnyMiniLanternGlows'],
    ['kumquat', ballGeo, kumquatMat, 'lnyKumquatFoliage'],
    ['kumquatFruit', ballGeo, kumquatFruitMat, 'lnyKumquatFruits'],
    ['barkCyl', cylGeo, barkMat, 'lnyKumquatBark'],
    ['soilCyl', cylGeo, soilMat, 'lnyKumquatSoil'],
    ['lacquerBox', boxGeo, lacquerWoodMat, 'lnyLacquerFrames'],
    ['goldBox', boxGeo, goldFoilMat, 'lnyGoldBoxes'],
    ['goldCyl', cylGeo, agedBrassMat, 'lnyGoldCyls'],
    ['goldBall', ballGeo, goldFoilMat, 'lnyGoldBalls'],
    ['goldTorus', torusGeo, agedBrassMat, 'lnyGoldToruses'],
    ['goldTaper', taperGeo, goldFoilMat, 'lnyGoldTapers'],
    ['packetBox', boxGeo, redPacketMat, 'lnyRedPackets'],
    ['knotBox', boxGeo, knotMat, 'lnyChineseKnot'],
    ['knotTorus', torusGeo, knotMat, 'lnyKnotEars'],
    ['candyCyl', cylGeo, candyBoxMat, 'lnyCandyBox'],
    ['brocadeTaper', taperGeo, brocadeMat, 'lnyBrocade'],
  ]
  for (const [key, geo, mat, name] of batchMeta) {
    const list = batches[key]
    if (list.length === 0) continue
    const inst = new InstancedMesh(geo, mat, list.length)
    for (let i = 0; i < list.length; i++) {
      inst.setMatrixAt(i, list[i].matrix)
      if (key !== 'ingot') inst.setColorAt(i, list[i].color)
    }
    inst.instanceMatrix.needsUpdate = true
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true
    inst.computeBoundingBox()
    inst.computeBoundingSphere()
    instances.add(inst)
    mount(inst, name)
  }

  // 5d. 屋內高空穹頂下方微旋紅金花瓣（單一 InstancedMesh，22 片，y ∈ [2.02, 2.35] 在閣樓欄杆頂之上，r ∈ [0.88, 2.04] 避開大吊燈與壁爐）
  const PETAL_COUNT = 22
  const petalGeo = buildPetalGeometry()
  const petalMat = new MeshStandardMaterial({
    map: petalTex, // 生圖梅花瓣紋，instanceColor 紅/金/粉 tint
    color: 0xffffff,
    emissive: 0x662211,
    emissiveIntensity: 0.35,
    roughness: 0.58,
    metalness: 0.08,
    envMapIntensity: 0.45,
    side: DoubleSide,
  })
  const petalMesh = mount(new InstancedMesh(petalGeo, petalMat, PETAL_COUNT), 'driftingFestivePetals')
  petalMesh.frustumCulled = false
  instances.add(petalMesh)

  interface PetalSeed {
    radius: number
    baseAngle: number
    orbitSpeed: number
    baseY: number
    bobAmp: number
    bobFreq: number
    spinX: number
    spinY: number
    spinZ: number
    scale: number
    phase: number
  }
  const petalColors = [VERMILION, BRIGHT_RED, WARM_GOLD, GOLD, 0xf26d7d]
  const petalSeeds: PetalSeed[] = []
  const tmpCol = new Color()
  for (let i = 0; i < PETAL_COUNT; i++) {
    const t = i / PETAL_COUNT
    // 嚴格將半徑控制在 [0.88, 2.04]（大吊燈 r <= 0.62、室內宮燈 r ≈ 2.38、煙罩 r >= 2.28）
    petalSeeds.push({
      radius: 0.88 + seeded(i * 13.7 + 1) * 1.16,
      baseAngle: t * PI * 2 + seeded(i * 5.3) * 0.25,
      orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.09 + seeded(i * 17.1) * 0.09),
      // 含 bobAmp <= 0.032 與花瓣半徑 0.032，完整落於 y ∈ [0.85, 1.32]
      baseY: 2.02 + seeded(i * 19.3 + 2) * 0.33,
      bobAmp: 0.018 + seeded(i * 23.9) * 0.014,
      bobFreq: 0.9 + seeded(i * 29.1) * 0.7,
      spinX: 0.8 + seeded(i * 31.7) * 1.1,
      spinY: 0.6 + seeded(i * 37.3) * 1.0,
      spinZ: 0.5 + seeded(i * 41.9) * 0.9,
      scale: 0.78 + seeded(i * 43.1) * 0.38,
      phase: seeded(i * 47.3) * PI * 2,
    })
    tmpCol.setHex(petalColors[i % petalColors.length])
    petalMesh.setColorAt(i, tmpCol)
  }
  if (petalMesh.instanceColor) petalMesh.instanceColor.needsUpdate = true

  const petalMat4 = new Matrix4()
  const applyPetalPose = (t: number) => {
    for (let i = 0; i < PETAL_COUNT; i++) {
      const p = petalSeeds[i]
      const ang = p.baseAngle + t * p.orbitSpeed
      const x = Math.cos(ang) * p.radius
      const z = CZ + Math.sin(ang) * p.radius
      const y = p.baseY + Math.sin(t * p.bobFreq + p.phase) * p.bobAmp
      tmpPos.set(x, y, z)
      tmpEuler.set(p.phase + t * p.spinX, p.phase * 0.7 + t * p.spinY, t * p.spinZ, 'XYZ')
      tmpQuat.setFromEuler(tmpEuler)
      tmpScale.setScalar(p.scale)
      petalMat4.compose(tmpPos, tmpQuat, tmpScale)
      petalMesh.setMatrixAt(i, petalMat4)
    }
    petalMesh.instanceMatrix.needsUpdate = true
  }
  applyPetalPose(0)

  return {
    update(t: number, paused: boolean) {
      if (paused || disposed) return
      applyLanternPose(t)
      applyPetalPose(t)
      lanternGlowMat.emissiveIntensity = 1.18 + 0.20 * Math.sin(t * 2.15)
      miniGlowMat.emissiveIntensity = 0.95 + 0.20 * Math.sin(t * 2.75 + 0.9)
    },
    dispose() {
      if (disposed) return
      disposed = true
      root.removeFromParent()
      for (const inst of instances) inst.dispose()
      for (const geo of geometries) geo.dispose()
      for (const mat of materials) mat.dispose()
      for (const tex of textures) tex.dispose()
      instances.clear()
      geometries.clear()
      materials.clear()
      textures.clear()
    },
  }
}
