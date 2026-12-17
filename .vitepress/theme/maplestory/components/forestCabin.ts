import type { Put } from './forestScene'

// 與 forestVillage / forestTrail 協調的溫馨童話木屋調色盤
const BARK = 0x4b2d26
const DARK_WOOD = 0x5c372a
const WOOD = 0x824c32
const CEDAR = 0x9e5e3b
const HONEY = 0xc98a4f
const PLANK_TONES = [0x92593b, 0xa26643, 0x865035, 0xad7049, 0x985e3d]
const WALL_IN = 0xe8d7b9
const WALL_OUT = 0xe0cba8
const WAINSCOT = 0x7a4830
const BRASS = 0xe5b856
const LANTERN_GLOW = 0xffe48c
const WARM_BULB = 0xffd578
const ROOF_BASE = 0x6b2630
const ROOF_TILES = [0x822e39, 0x993842, 0xb04549, 0x762934, 0xc25652]
const STONE_DARK = 0x5d5b59
const STONE_MID = 0x77736e
const STONE_LIGHT = 0x918b84
const MOSS_DARK = 0x3b7444
const MOSS_LIGHT = 0x5b9b4e
const SMOKE = 0xdde8e6

const FLOOR_Y = -1.73
const WALL_TOP = 1.45
const RIDGE_Y = 2.66

const rand = (n: number) => Math.abs(Math.sin(n * 127.1 + 31.7) * 43758.5453) % 1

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

/** 懸掛式暖光小提燈（y 為吊鉤起點，往下垂掛）。 */
function putLantern(put: Put, x: number, y: number, z: number, scale = 1, rod = 0.16) {
  put('log', BARK, x, y - rod * 0.5 * scale, z, 0.026 * scale, rod * scale, 0.026 * scale)
  const capY = y - (rod + 0.06) * scale
  put('cone', BRASS, x, capY, z, 0.26 * scale, 0.13 * scale, 0.26 * scale)
  put('glow', LANTERN_GLOW, x, capY - 0.15 * scale, z, 0.19 * scale, 0.24 * scale, 0.19 * scale)
  put('log', BARK, x, capY - 0.29 * scale, z, 0.15 * scale, 0.05 * scale, 0.15 * scale)
  put('ball', BRASS, x, capY - 0.34 * scale, z, 0.06 * scale, 0.06 * scale, 0.06 * scale)
}

/** 窗外花台與彩色小花（dirX 為 ±1，面向窗外方向）。 */
function putWindowFlowerBox(put: Put, wallX: number, dirX: number, sillY: number, zCenter: number, width: number, seed: number) {
  const bx = wallX + dirX * 0.21
  put('box', CEDAR, bx, sillY - 0.11, zCenter, 0.24, 0.18, width + 0.12)
  put('box', DARK_WOOD, bx, sillY - 0.02, zCenter, 0.28, 0.05, width + 0.18)
  for (const s of [-1, 1]) {
    put('box', BARK, wallX + dirX * 0.15, sillY - 0.24, zCenter + s * (width * 0.36), 0.2, 0.12, 0.07)
  }
  const flowers = [0xffa8bf, 0xffe27a, 0x8ad4ff, 0xff9d76, 0xd4a8ff]
  const count = Math.max(4, Math.round(width * 4.5))
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count - 0.5
    const fz = zCenter + t * (width - 0.1)
    const jitter = (rand(seed + i * 7) - 0.5) * 0.05
    put('rock', i % 2 === 0 ? MOSS_LIGHT : MOSS_DARK, bx + dirX * 0.01, sillY + 0.03, fz, 0.18, 0.14, 0.22, i + seed)
    put('ball', flowers[(i + seed) % flowers.length], bx + dirX * (0.04 + jitter), sillY + 0.12 + rand(seed + i * 11) * 0.06, fz + jitter, 0.095, 0.095, 0.095)
  }
}

/** 門廊短橋（z = 0.85 ~ 3.0，寬 2.4，無縫銜接主吊橋南側與小屋大門）。 */
function addPorchBridge(put: Put) {
  // 1. 橋面原木板（頂面嚴格對齊 FLOOR_Y = -1.73）
  // 與主吊橋銜接處（z = 0.86）放置略低 0.008 的圓木壓邊，避免與主橋木板共面 Z-fighting
  put('log', DARK_WOOD, 0, FLOOR_Y - 0.068, 0.86, 0.12, 2.38, 0.12, Math.PI / 2)
  for (let i = 0; i < 8; i++) {
    const z = 1.03 + i * 0.255
    const wide = z > 2.15 ? 3.24 : 2.4
    put('plank', PLANK_TONES[i % PLANK_TONES.length], (rand(i + 3) - 0.5) * 0.02, FLOOR_Y - 0.045, z, wide, 0.09, 0.235)
  }
  // 大門門檻厚木條
  put('plank', HONEY, 0, FLOOR_Y - 0.043, 2.97, 2.24, 0.092, 0.2)

  // 2. 橋底堅實托樑、深插谷底支柱與交叉斜撐（絕不懸空）
  for (const side of [-1, 1]) {
    // 縱向雙主樑：從主吊橋下方（z=0.62）一路托入小屋基座（z=3.25）
    put('log', BARK, side * 0.94, FLOOR_Y - 0.19, 1.94, 0.22, 2.66, 0.22, 0, 0, Math.PI / 2)
    // 外緣裝飾邊樑
    put('box', DARK_WOOD, side * 1.18, FLOOR_Y - 0.11, 1.56, 0.09, 0.16, 1.38)
    // 門前玄關平台托樑（支撐外擴處）
    put('log', BARK, side * 1.48, FLOOR_Y - 0.2, 2.58, 0.18, 0.96, 0.18, 0, 0, Math.PI / 2)
    // 四根深插谷底支柱
    for (const pz of [1.18, 2.28]) {
      put('log', BARK, side * 1.02, FLOOR_Y - 7.3, pz, 0.28, 14.2, 0.28)
      put('rock', MOSS_DARK, side * 1.04, FLOOR_Y - 0.62, pz, 0.44, 0.34, 0.44, pz)
    }
    // 斜撐連結兩側支柱與橋底橫樑
    putSegment(put, DARK_WOOD, side * 1.02, FLOOR_Y - 1.95, 1.18, 0, FLOOR_Y - 0.24, 1.18, 0.14)
    putSegment(put, DARK_WOOD, side * 1.02, FLOOR_Y - 1.95, 2.28, 0, FLOOR_Y - 0.24, 2.28, 0.14)
    putSegment(put, DARK_WOOD, side * 1.02, FLOOR_Y - 1.65, 1.18, side * 1.02, FLOOR_Y - 0.24, 2.28, 0.13)
  }
  for (const pz of [1.18, 2.28]) {
    put('log', DARK_WOOD, 0, FLOOR_Y - 0.31, pz, 0.22, 2.55, 0.22, Math.PI / 2)
  }

  // 3. 左右低木護欄（x = ±1.15，高約 0.78，入口與中段立柱＋暖光掛燈）
  // z = 2.02 後外折到門廊玄關外緣（x = ±1.56），讓向外敞開 115° 的厚實木門絕不碰撞護欄
  const railTop = FLOOR_Y + 0.76
  const railMid = FLOOR_Y + 0.41
  for (const side of [-1, 1]) {
    const rx = side * 1.15
    // 入口迎賓燈柱（z = 1.02，高出護欄並向外側懸掛迎賓暖燈，絕不擋通道）
    put('log', DARK_WOOD, rx, FLOOR_Y + 1.06, 1.02, 0.14, 2.26, 0.14)
    put('log', BRASS, rx, FLOOR_Y + 0.76, 1.02, 0.17, 0.06, 0.17)
    put('ball', BRASS, rx, FLOOR_Y + 2.23, 1.02, 0.15, 0.15, 0.15)
    put('box', BARK, rx + side * 0.13, FLOOR_Y + 2.08, 1.02, 0.34, 0.055, 0.06)
    putLantern(put, rx + side * 0.26, FLOOR_Y + 2.06, 1.02, 0.9, 0.12)

    // 中段立柱（z = 1.98，柱頂置暖光小柱燈）
    put('log', DARK_WOOD, rx, FLOOR_Y + 0.42, 1.98, 0.13, 0.96, 0.13)
    put('log', BARK, rx, FLOOR_Y + 0.92, 1.98, 0.17, 0.05, 0.17)
    put('glow', LANTERN_GLOW, rx, FLOOR_Y + 1.04, 1.98, 0.14, 0.18, 0.14)
    put('cone', BRASS, rx, FLOOR_Y + 1.18, 1.98, 0.22, 0.11, 0.22)

    // 護欄上下扶手（z = 1.02 ~ 1.98）
    put('box', HONEY, rx, railTop, 1.5, 0.09, 0.075, 1.0)
    put('box', CEDAR, rx, railMid, 1.5, 0.065, 0.055, 0.96)
    for (const bz of [1.26, 1.5, 1.74]) {
      put('log', WOOD, rx, FLOOR_Y + 0.38, bz, 0.052, 0.74, 0.052)
    }

    // 門廊玄關外折護欄（x = ±1.15 -> ±1.56 再連回前牆 z = 2.86）
    const ox = side * 1.56
    put('log', DARK_WOOD, ox, FLOOR_Y + 0.41, 2.04, 0.12, 0.94, 0.12)
    put('ball', BRASS, ox, FLOOR_Y + 0.91, 2.04, 0.12, 0.12, 0.12)
    put('box', HONEY, side * 1.355, railTop, 2.01, 0.44, 0.07, 0.08)
    put('box', CEDAR, side * 1.355, railMid, 2.01, 0.42, 0.05, 0.06)
    put('box', HONEY, ox, railTop, 2.45, 0.08, 0.07, 0.84)
    put('box', CEDAR, ox, railMid, 2.45, 0.06, 0.05, 0.82)
    for (const bz of [2.28, 2.52, 2.74]) {
      put('log', WOOD, ox, FLOOR_Y + 0.38, bz, 0.048, 0.74, 0.048)
    }
    // 門廊外緣小青苔點綴
    put('rock', MOSS_LIGHT, side * 1.12, FLOOR_Y + 0.04, 1.38, 0.24, 0.12, 0.28, side * 3)
  }
}

/** 小屋基座、地板、粗木托樑與深插谷底支柱＋斜撐＋大苔岩。 */
function addCabinFoundation(put: Put) {
  // 1. 室內原木地板（16 條橫鋪原木板，頂面嚴格在 FLOOR_Y = -1.73）
  for (let i = 0; i < 16; i++) {
    const z = 3.12 + i * 0.268
    put('plank', PLANK_TONES[i % PLANK_TONES.length], 0, FLOOR_Y - 0.05, z, 4.74, 0.1, 0.256)
  }

  // 2. 屋底雙層粗木基台托樑（x ∈ [-2.48, 2.48], z ∈ [2.95, 7.29]）
  for (const x of [-2.36, -1.18, 0, 1.18, 2.36]) {
    put('log', BARK, x, FLOOR_Y - 0.22, 5.12, 0.26, 4.65, 0.26, 0, 0, Math.PI / 2)
  }
  for (const z of [3.08, 4.44, 5.8, 7.16]) {
    put('log', DARK_WOOD, 0, FLOOR_Y - 0.42, z, 0.28, 5.2, 0.28, Math.PI / 2)
  }
  // 外牆底部厚實木基台飾邊
  put('box', DARK_WOOD, 0, FLOOR_Y - 0.07, 7.36, 5.18, 0.24, 0.18)
  for (const side of [-1, 1]) {
    put('box', DARK_WOOD, side * 2.48, FLOOR_Y - 0.07, 5.12, 0.18, 0.24, 4.62)
  }

  // 3. 六根粗大主支柱深插林谷（四主柱 + 兩中柱）與交叉粗木斜撐
  const postXs = [-2.2, 2.2]
  const postZs = [3.18, 5.12, 7.06]
  for (const px of postXs) {
    for (const pz of postZs) {
      const major = pz !== 5.12
      const dia = major ? 0.44 : 0.34
      put('log', BARK, px, FLOOR_Y - 8.0, pz, dia, 15.6, dia)
      // 柱頭方木墊塊
      put('box', DARK_WOOD, px, FLOOR_Y - 0.44, pz, dia + 0.14, 0.24, dia + 0.14)
    }
    // 沿 Z 軸斜撐
    putSegment(put, DARK_WOOD, px, FLOOR_Y - 2.3, 3.18, px, FLOOR_Y - 0.38, 5.12, 0.18)
    putSegment(put, DARK_WOOD, px, FLOOR_Y - 2.3, 7.06, px, FLOOR_Y - 0.38, 5.12, 0.18)
  }
  // 沿 X 軸橫向交叉斜撐（前、中、後三組）
  for (const pz of postZs) {
    putSegment(put, DARK_WOOD, -2.2, FLOOR_Y - 2.6, pz, 0.2, FLOOR_Y - 0.42, pz, 0.18)
    putSegment(put, DARK_WOOD, 2.2, FLOOR_Y - 2.6, pz, -0.2, FLOOR_Y - 0.42, pz, 0.18)
    // 下層橫拉木樑
    put('log', BARK, 0, FLOOR_Y - 2.65, pz, 0.22, 4.7, 0.22, Math.PI / 2)
  }

  // 4. 支柱周圍與屋底大苔岩（讓小屋扎實嵌入山谷岩壁與林冠）
  const boulders: [number, number, number, number, number, number, number][] = [
    [-2.45, FLOOR_Y - 1.15, 3.35, 1.35, 1.5, 1.25, STONE_DARK],
    [2.45, FLOOR_Y - 1.1, 3.35, 1.3, 1.45, 1.25, STONE_MID],
    [-2.5, FLOOR_Y - 1.35, 5.2, 1.55, 1.9, 1.65, STONE_DARK],
    [2.52, FLOOR_Y - 1.25, 5.3, 1.5, 1.85, 1.6, STONE_MID],
    [-2.3, FLOOR_Y - 1.45, 7.15, 1.7, 2.1, 1.6, STONE_DARK],
    [2.3, FLOOR_Y - 1.4, 7.15, 1.65, 2.0, 1.55, STONE_MID],
    [0, FLOOR_Y - 1.9, 7.25, 2.2, 2.1, 1.6, STONE_DARK],
  ]
  boulders.forEach(([x, y, z, w, h, d, col], idx) => {
    put('rock', col, x, y, z, w, h, d, idx * 0.4, idx * 1.1)
    put('rock', idx % 2 === 0 ? MOSS_LIGHT : MOSS_DARK, x, y + h * 0.42, z, w * 0.82, h * 0.34, d * 0.8, idx * 0.7)
  })
}

/** 兩扇向外半敞開（115°）的厚實圓木門、門框與門楣迎賓小雨簷。 */
function addFrontDoorAndCanopy(put: Put) {
  const doorTop = 0.72 // 淨高 2.45m（>= 0.67，眼高 -0.33 離門楣 1.05m）
  const doorH = doorTop - FLOOR_Y
  const doorMidY = (FLOOR_Y + doorTop) / 2

  // 粗木門框（內緣精準在 x = ±0.98，保留 1.96m 淨寬）
  for (const side of [-1, 1]) {
    put('box', DARK_WOOD, side * 1.05, doorMidY, 2.95, 0.14, doorH + 0.08, 0.24)
    put('log', BARK, side * 1.11, doorMidY, 2.86, 0.13, doorH + 0.12, 0.13)
  }
  // 門楣粗樑（底在 y = 0.72）
  put('box', DARK_WOOD, 0, doorTop + 0.08, 2.95, 2.34, 0.16, 0.26)
  put('box', HONEY, 0, doorTop + 0.17, 2.84, 2.46, 0.06, 0.1)

  // 兩扇向外敞開約 116° 的厚實圓木門（左門朝 -x/-z，右門朝 +x/-z，完全落在玄關平台上不擋通道）
  const leafW = 0.9
  const leafH = doorH - 0.06
  const openDeg = 116
  const outAngle = ((openDeg - 90) * Math.PI) / 180 // 約 26° 往外展開
  for (const side of [-1, 1]) {
    const hingeX = side * 0.99
    const hingeZ = 2.86
    // 門扇從鉸鏈沿 (side * sin(outAngle), -cos(outAngle)) 延伸
    const dirX = side * Math.sin(outAngle)
    const dirZ = -Math.cos(outAngle)
    const cx = hingeX + dirX * (leafW / 2)
    const cz = hingeZ + dirZ * (leafW / 2)
    const yaw = Math.atan2(-dirZ, dirX) // box 的局部 X 軸對齊 (dirX, dirZ)
    // 主門板（多條豎木條構成厚實圓木質感）
    put('plank', WOOD, cx, doorMidY, cz, leafW, leafH, 0.095, 0, yaw)
    // 門板上下與中央橫向補強木帶
    for (const dy of [-0.78, 0.0, 0.78]) {
      put('box', DARK_WOOD, cx, doorMidY + dy, cz, leafW + 0.01, 0.1, 0.125, 0, yaw)
    }
    // 豎向裝飾圓木條
    for (const t of [-0.3, 0, 0.3]) {
      const sx = cx + dirX * t
      const sz = cz + dirZ * t
      put('log', CEDAR, sx, doorMidY, sz, 0.055, leafH - 0.06, 0.055)
    }
    // 兩組黃銅絞鏈（靠鉸鏈側）
    for (const dy of [-0.62, 0.62]) {
      const hx = hingeX + dirX * 0.15
      const hz = hingeZ + dirZ * 0.15
      put('box', BRASS, hx, doorMidY + dy, hz, 0.24, 0.065, 0.135, 0, yaw)
    }
    // 黃銅圓形門把（靠近門梢）
    const kx = hingeX + dirX * (leafW - 0.16)
    const kz = hingeZ + dirZ * (leafW - 0.16)
    put('ball', BRASS, kx, doorMidY - 0.05, kz, 0.11, 0.11, 0.18, 0, yaw)
  }

  // 門前人字小遮雨簷（z = 2.22 ~ 2.95）與門楣迎賓暖燈（不低於門楣 y = 0.72）
  const canopyZ = 2.54
  const canopyD = 0.84
  for (const side of [-1, 1]) {
    // 兩根斜撐托住門簷
    putSegment(put, DARK_WOOD, side * 1.15, 0.78, 2.86, side * 1.15, 1.38, 2.24, 0.09)
    // 小人字斜坡屋瓦
    put('box', ROOF_BASE, side * 0.68, 1.56, canopyZ, 1.48, 0.09, canopyD, side * -0.34)
    for (let k = 0; k < 4; k++) {
      put('box', ROOF_TILES[(k + (side > 0 ? 1 : 0)) % ROOF_TILES.length], side * (0.3 + k * 0.3), 1.67 - k * 0.1, canopyZ, 0.34, 0.06, canopyD + 0.04, side * -0.34)
    }
  }
  put('log', HONEY, 0, 1.82, canopyZ, 0.12, canopyD + 0.1, 0.12, 0, 0, Math.PI / 2)
  put('ball', BRASS, 0, 1.86, 2.1, 0.14, 0.14, 0.14)
  // 門楣正中央暖光迎賓吊燈（吊鉤在 y=1.32，燈底在 y=0.98，高於門洞頂 0.72，進門不擋頭且超亮眼）
  put('box', BARK, 0, 1.34, 2.66, 0.08, 0.08, 0.56)
  putLantern(put, 0, 1.32, 2.46, 0.95, 0.14)
}

/** 四面外牆、大透空左右窗、後牆透空圓窗、半木飾條與前後山牆。 */
function addCabinWalls(put: Put) {
  const wainscotTop = -0.82
  const wainscotH = wainscotTop - FLOOR_Y
  const wainscotY = (FLOOR_Y + wainscotTop) / 2
  const upperH = WALL_TOP - wainscotTop
  const upperY = (wainscotTop + WALL_TOP) / 2

  // 工具：建立一段含木腰牆與上層灰泥的牆壁（自動有內外原木質感）
  const wallSegX = (z: number, x0: number, x1: number, y0 = FLOOR_Y, y1 = WALL_TOP) => {
    const w = x1 - x0
    const cx = (x0 + x1) / 2
    if (y0 < wainscotTop) {
      const top = Math.min(y1, wainscotTop)
      put('plank', WAINSCOT, cx, (y0 + top) / 2, z, w, top - y0, 0.18)
      put('box', DARK_WOOD, cx, top, z, w + 0.01, 0.055, 0.22)
    }
    if (y1 > wainscotTop) {
      const bot = Math.max(y0, wainscotTop)
      put('box', WALL_IN, cx, (bot + y1) / 2, z, w, y1 - bot, 0.17)
    }
  }
  const wallSegZ = (x: number, z0: number, z1: number, y0 = FLOOR_Y, y1 = WALL_TOP) => {
    const d = z1 - z0
    const cz = (z0 + z1) / 2
    if (y0 < wainscotTop) {
      const top = Math.min(y1, wainscotTop)
      put('plank', WAINSCOT, x, (y0 + top) / 2, cz, 0.18, top - y0, d)
      put('box', DARK_WOOD, x, top, cz, 0.22, 0.055, d + 0.01)
    }
    if (y1 > wainscotTop) {
      const bot = Math.max(y0, wainscotTop)
      put('box', WALL_IN, x, (bot + y1) / 2, cz, 0.17, y1 - bot, d)
    }
  }

  // 四角粗圓木立柱與上下圈樑
  for (const sx of [-1, 1]) {
    for (const sz of [2.95, 7.29]) {
      put('log', BARK, sx * 2.42, (FLOOR_Y + WALL_TOP) / 2, sz, 0.26, WALL_TOP - FLOOR_Y + 0.12, 0.26)
    }
    // 側牆頂部圈樑與踢腳線
    put('box', DARK_WOOD, sx * 2.39, WALL_TOP, 5.12, 0.24, 0.14, 4.54)
    put('box', DARK_WOOD, sx * 2.31, FLOOR_Y + 0.06, 5.12, 0.06, 0.12, 4.32)
  }
  for (const sz of [2.95, 7.29]) {
    put('box', DARK_WOOD, 0, WALL_TOP, sz, 5.04, 0.14, 0.24)
  }
  // 後牆室內踢腳線
  put('box', DARK_WOOD, 0, FLOOR_Y + 0.06, 7.2, 4.62, 0.12, 0.06)

  // 1. 前牆（z = 2.95，門洞 x ∈ [-0.98, 0.98], y ∈ [-1.73, 0.72]）
  wallSegX(2.95, -2.4, -1.04, FLOOR_Y, WALL_TOP)
  wallSegX(2.95, 1.04, 2.4, FLOOR_Y, WALL_TOP)
  wallSegX(2.95, -1.05, 1.05, 0.78, WALL_TOP)
  // 前牆半木裝飾斜撐與門側踢腳線
  for (const side of [-1, 1]) {
    put('box', DARK_WOOD, side * 1.72, FLOOR_Y + 0.06, 3.04, 1.24, 0.12, 0.06)
    putSegment(put, DARK_WOOD, side * 2.38, -0.8, 2.86, side * 1.12, 1.38, 2.86, 0.085)
    put('box', WOOD, side * 1.72, 0.34, 2.85, 1.26, 0.075, 0.06)
  }

  // 2. 左牆（x = -2.39，大透空木窗 z ∈ [4.40, 5.95], y ∈ [-0.85, 0.65]，正好對著書桌！）
  const lw0 = 4.4
  const lw1 = 5.95
  const winBot = -0.85
  const winTop = 0.65
  wallSegZ(-2.39, 2.95, lw0, FLOOR_Y, WALL_TOP)
  wallSegZ(-2.39, lw1, 7.29, FLOOR_Y, WALL_TOP)
  wallSegZ(-2.39, lw0, lw1, FLOOR_Y, winBot)
  wallSegZ(-2.39, lw0, lw1, winTop, WALL_TOP)
  addSideWindow(put, -2.39, -1, lw0, lw1, winBot, winTop, 17)
  // 左牆外裝飾木柱
  for (const vz of [3.7, 6.62]) {
    put('box', DARK_WOOD, -2.47, upperY, vz, 0.06, upperH, 0.1)
  }

  // 3. 右牆（x = +2.39，大透空木窗 z ∈ [3.35, 4.58], y ∈ [-0.85, 0.65]，緊鄰壁爐旁不互擋！）
  const rw0 = 3.35
  const rw1 = 4.58
  wallSegZ(2.39, 2.95, rw0, FLOOR_Y, WALL_TOP)
  wallSegZ(2.39, rw1, 7.29, FLOOR_Y, WALL_TOP)
  wallSegZ(2.39, rw0, rw1, FLOOR_Y, winBot)
  wallSegZ(2.39, rw0, rw1, winTop, WALL_TOP)
  addSideWindow(put, 2.39, 1, rw0, rw1, winBot, winTop, 43)
  // 右牆外裝飾木柱
  put('box', DARK_WOOD, 2.47, upperY, 6.52, 0.06, upperH, 0.1)

  // 4. 後牆（z = 7.29，上方透空圓形小窗中心 (0, 0.90, 7.29)，洞口半徑 0.52）
  const rcx = 0
  const rcy = 0.9
  const rr = 0.52
  wallSegX(7.29, -2.4, 2.4, FLOOR_Y, rcy - rr)
  wallSegX(7.29, -2.4, rcx - rr, rcy - rr, WALL_TOP)
  wallSegX(7.29, rcx + rr, 2.4, rcy - rr, WALL_TOP)
  // 圓窗四角三角形斜角填塊（把方洞修圓，留出真正透空的圓形窗洞）
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      put('box', WALL_IN, rcx + sx * 0.44, rcy + sy * 0.44, 7.29, 0.26, 0.26, 0.16, Math.PI / 4)
    }
  }
  // 16 段圓木窗框與細木十字格
  const segs = 16
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2
    const px = rcx + Math.cos(a) * (rr + 0.02)
    const py = rcy + Math.sin(a) * (rr + 0.02)
    put('box', DARK_WOOD, px, py, 7.29, 0.11, 0.24, 0.24, a)
  }
  put('box', WOOD, rcx, rcy, 7.29, rr * 2, 0.045, 0.055)
  put('box', WOOD, rcx, rcy, 7.29, 0.045, rr * 2, 0.055)
  put('ball', BRASS, rcx, rcy, 7.29, 0.085, 0.085, 0.085)
  // 後圓窗外小花槽
  put('box', CEDAR, 0, rcy - rr - 0.12, 7.46, 0.72, 0.14, 0.2)
  for (const fx of [-0.22, 0, 0.22]) {
    put('rock', MOSS_LIGHT, fx, rcy - rr - 0.03, 7.47, 0.18, 0.12, 0.18, fx * 5)
    put('ball', fx === 0 ? 0xffe27a : 0xffa8bf, fx, rcy - rr + 0.05, 7.49, 0.09, 0.09, 0.09)
  }
  // 後牆內外裝飾木柱
  for (const side of [-1, 1]) {
    put('box', DARK_WOOD, side * 1.48, upperY, 7.37, 0.1, upperH, 0.06)
    put('box', DARK_WOOD, side * 1.48, (wainscotTop + WALL_TOP) / 2, 7.21, 0.09, upperH, 0.04)
  }

  // 5. 前後人字山牆（y = 1.45 至屋脊 2.66，層層漸窄填滿三角形，與室內奶油灰泥牆同色無縫銜接）
  const layers = 8
  const gableH = RIDGE_Y - WALL_TOP
  const stepH = gableH / layers
  for (const gz of [2.95, 7.29]) {
    for (let i = 0; i < layers; i++) {
      const t = (i + 0.5) / layers
      const w = Math.max(0.24, 4.92 * (1 - t))
      const y = WALL_TOP + stepH * (i + 0.5)
      put('box', WALL_IN, 0, y, gz, w, stepH + 0.015, 0.16)
    }
    // 山牆中央裝飾立柱與暖光小圓徽（僅前牆外加小暖光點綴）
    put('box', DARK_WOOD, 0, WALL_TOP + gableH * 0.48, gz, 0.12, gableH * 0.94, 0.2)
    if (gz < 5) {
      put('log', DARK_WOOD, 0, WALL_TOP + 0.56, gz - 0.11, 0.42, 0.08, 0.42, Math.PI / 2, Math.PI / 2)
      put('glow', WARM_BULB, 0, WALL_TOP + 0.56, gz - 0.13, 0.26, 0.26, 0.07)
    }
  }
  // 確保 wainscotY 不被 unused 警告（已由 wallSeg 取代）
  void wainscotY
}

/** 側牆大透空木窗（木框、十字格、窗台與窗外花台）。 */
function addSideWindow(put: Put, wallX: number, dirX: number, z0: number, z1: number, y0: number, y1: number, seed: number) {
  const cz = (z0 + z1) / 2
  const cy = (y0 + y1) / 2
  const w = z1 - z0
  const h = y1 - y0
  // 上下左右厚木框
  put('box', DARK_WOOD, wallX, y0, cz, 0.26, 0.085, w + 0.16)
  put('box', HONEY, wallX - dirX * 0.03, y0 + 0.03, cz, 0.28, 0.045, w + 0.2)
  put('box', DARK_WOOD, wallX, y1, cz, 0.24, 0.09, w + 0.16)
  for (const ez of [z0, z1]) {
    put('box', DARK_WOOD, wallX, cy, ez, 0.23, h + 0.06, 0.09)
  }
  // 細木十字窗格（完全透空，不擋窗外森林與雨雪）
  put('box', WOOD, wallX, cy + 0.06, cz, 0.055, 0.045, w - 0.04)
  put('box', WOOD, wallX, cy, cz, 0.055, h - 0.04, 0.045)
  // 窗外兩扇打開的可愛小木百葉裝飾
  for (const s of [-1, 1]) {
    put('plank', CEDAR, wallX + dirX * 0.12, cy, cz + s * (w / 2 + 0.2), 0.05, h - 0.04, 0.32)
    put('box', BARK, wallX + dirX * 0.14, cy + 0.35, cz + s * (w / 2 + 0.2), 0.04, 0.06, 0.33)
    put('box', BARK, wallX + dirX * 0.14, cy - 0.35, cz + s * (w / 2 + 0.2), 0.04, 0.06, 0.33)
  }
  // 窗外小花台＋彩色花朵
  putWindowFlowerBox(put, wallX, dirX, y0 - 0.03, cz, w, seed)
}

/** 人字斜屋頂、童話瓦片、屋內木橫樑、垂吊暖光吊燈、煙囪與簷下暖燈。 */
function addCabinRoofAndTrusses(put: Put) {
  const roofZ = 5.12
  const roofLen = 5.24 // 前後各外挑約 0.45m
  const eaveX = 2.86
  const eaveY = 1.3
  const slopeDx = eaveX
  const slopeDy = RIDGE_Y - eaveY
  const slopeAngle = Math.atan2(slopeDy, slopeDx)
  const slopeLen = Math.hypot(slopeDx, slopeDy) + 0.08

  for (const side of [-1, 1]) {
    const midX = side * (eaveX / 2)
    const midY = (eaveY + RIDGE_Y) / 2
    // 1. 內層暖木斜坡天花板（抬頭看溫暖柔和）
    put('plank', CEDAR, midX, midY - 0.04, roofZ, slopeLen, 0.08, roofLen - 0.06, side * -slopeAngle)
    // 2. 屋頂底色板
    put('box', ROOF_BASE, midX, midY + 0.04, roofZ, slopeLen + 0.08, 0.09, roofLen, side * -slopeAngle)
    // 3. 五層交錯立體童話暖紅瓦片（覆蓋全屋頂）
    const rows = 5
    const cols = 10
    const tileD = roofLen / cols
    for (let r = 0; r < rows; r++) {
      const f = (r + 0.5) / rows
      const tx = side * (eaveX * (1 - f))
      const ty = eaveY + slopeDy * f + 0.115
      for (let c = 0; c < cols; c++) {
        const tz = roofZ - roofLen / 2 + (c + 0.5 + (r % 2 ? 0.15 : -0.15)) * tileD
        if (tz < roofZ - roofLen / 2 - 0.05 || tz > roofZ + roofLen / 2 + 0.05) continue
        const col = ROOF_TILES[(r * 3 + c * 2) % ROOF_TILES.length]
        put('box', col, tx, ty, tz, slopeLen / rows + 0.08, 0.055, tileD - 0.04, side * -(slopeAngle - 0.04))
      }
    }
    // 4. 外屋簷封簷板與外露木椽尾
    put('box', DARK_WOOD, side * (eaveX + 0.02), eaveY - 0.03, roofZ, 0.08, 0.16, roofLen + 0.04)
    for (let k = 0; k < 7; k++) {
      const rz = 2.92 + k * 0.73
      put('box', WOOD, side * 2.66, eaveY - 0.04, rz, 0.42, 0.09, 0.09, side * -slopeAngle)
    }
    // 5. 前後山牆斜緣封木（Bargeboards）
    for (const fz of [2.52, 7.72]) {
      put('box', HONEY, midX, midY + 0.03, fz, slopeLen + 0.12, 0.13, 0.1, side * -slopeAngle)
    }
  }

  // 屋脊粗樑與前後黃銅寶珠尖飾
  put('log', HONEY, 0, RIDGE_Y + 0.08, roofZ, 0.2, roofLen + 0.18, 0.2, 0, 0, Math.PI / 2)
  for (const ez of [2.46, 7.78]) {
    put('log', BRASS, 0, RIDGE_Y + 0.28, ez, 0.07, 0.36, 0.07)
    put('glow', LANTERN_GLOW, 0, RIDGE_Y + 0.48, ez, 0.16, 0.16, 0.16)
  }

  // 簷下暖光小掛燈（前牆左右角各一盞，點亮童話外觀）
  for (const side of [-1, 1]) {
    putLantern(put, side * 2.65, eaveY - 0.06, 2.75, 0.85, 0.16)
  }

  // 屋內 3 組外露木桁架橫樑（水平橫樑在 y = 1.46）
  for (const tz of [3.72, 4.98, 6.24]) {
    put('box', DARK_WOOD, 0, 1.46, tz, 4.74, 0.13, 0.14)
    // 中央短立柱（King Post）連到屋脊
    put('box', DARK_WOOD, 0, 2.02, tz, 0.12, 1.06, 0.12)
    // 兩側人字斜撐
    for (const side of [-1, 1]) {
      putSegment(put, WOOD, side * 0.06, 1.52, tz, side * 0.92, 2.04, tz, 0.095)
      putSegment(put, DARK_WOOD, side * 2.34, 1.46, tz, side * 0.04, 2.52, tz, 0.11)
    }
  }
  // 室內中央縱向脊樑
  put('box', DARK_WOOD, 0, 2.54, roofZ, 0.14, 0.15, 4.46)

  // 屋內中央垂吊暖光吊燈（位於 z = 4.98，最低點 y = 1.22 > 1.15，絕不擋視線！）
  const chZ = 4.98
  const chY = 1.32
  put('log', BARK, 0, 1.98, chZ, 0.04, 1.16, 0.04) // 吊鏈
  put('log', BRASS, 0, 1.48, chZ, 0.16, 0.08, 0.16) // 頂蓋
  // 木質圓輪燈框（6 段拼接）
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const r = 0.42
    put('box', DARK_WOOD, Math.cos(a) * r, chY, chZ + Math.sin(a) * r, 0.065, 0.07, 0.44, 0, -a)
  }
  // 四根輻條與 4 盞暖光燭燈
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    const rx = Math.cos(a) * 0.44
    const rz = Math.sin(a) * 0.44
    putSegment(put, BARK, 0, 1.45, chZ, rx, chY + 0.02, chZ + rz, 0.028)
    put('log', BRASS, rx, chY + 0.04, chZ + rz, 0.11, 0.035, 0.11)
    put('log', 0xf6ebd2, rx, chY + 0.11, chZ + rz, 0.055, 0.12, 0.055)
    put('glow', LANTERN_GLOW, rx, chY + 0.21, chZ + rz, 0.13, 0.16, 0.13)
  }
  // 中央主暖光燈球與黃銅底飾（最低點 y = 1.22）
  put('glow', WARM_BULB, 0, chY + 0.02, chZ, 0.2, 0.18, 0.2)
  put('ball', BRASS, 0, chY - 0.09, chZ, 0.09, 0.09, 0.09)

  // 童話微傾石砌煙囪（對應右牆壁爐位置 x = 2.14, z = 5.31，從屋頂斜坡上方長出不露室內邊角）與飄散輕煙
  const chmX = 2.12
  const chmZ = 5.31
  put('box', STONE_MID, chmX, 2.52, chmZ, 0.54, 1.24, 0.6, -0.04)
  put('box', STONE_DARK, chmX + 0.04, 3.16, chmZ, 0.62, 0.22, 0.68, -0.04)
  put('box', ROOF_BASE, chmX + 0.05, 3.32, chmZ, 0.7, 0.11, 0.76, -0.04)
  put('box', STONE_LIGHT, chmX + 0.05, 3.42, chmZ, 0.42, 0.1, 0.46, -0.04)
  // 輕煙球
  put('ball', SMOKE, chmX + 0.12, 3.74, chmZ - 0.02, 0.26, 0.22, 0.26)
  put('ball', SMOKE, chmX + 0.26, 4.06, chmZ - 0.08, 0.34, 0.26, 0.32)
  put('ball', SMOKE, chmX + 0.44, 4.42, chmZ - 0.15, 0.4, 0.28, 0.38)
}

/** 室內溫馨佈置：中央暖色地毯、左書桌、右壁爐、後書架（嚴守安全步行區 x ∈ [-1.5, 1.5], z ∈ [3.1, 6.1] 以外 >= 0.25m 餘裕）。 */
function addCabinInterior(put: Put) {
  // 1. 中央暖色地毯（抬高 0.015 避免與地板共面 Z-fighting，每層錯開 0.004）
  const rugY = FLOOR_Y + 0.015
  put('box', 0xd49b4b, 0, rugY, 4.95, 2.24, 0.012, 2.44)
  put('box', 0x8c2f3b, 0, rugY + 0.004, 4.95, 2.04, 0.012, 2.24)
  put('box', 0xb85244, 0, rugY + 0.008, 4.95, 1.66, 0.012, 1.86)
  put('box', 0x8c2f3b, 0, rugY + 0.012, 4.95, 1.46, 0.012, 1.66)
  // 中央菱形金紋
  put('box', 0xe8c474, 0, rugY + 0.016, 4.95, 0.62, 0.01, 0.62, 0, Math.PI / 4)
  put('box', 0x8c2f3b, 0, rugY + 0.02, 4.95, 0.36, 0.01, 0.36, 0, Math.PI / 4)

  // 2. 左靠牆溫馨小木書桌 + 小圓凳 + 暖光檯燈 + 彩色小書（最右側 x = -1.78 <= -1.75）
  const deskX = -2.04
  const deskZ = 5.22
  const deskTopY = FLOOR_Y + 0.74 // -0.99，低於左窗台 -0.85
  // 桌面與抽屜箱
  put('plank', HONEY, deskX, deskTopY, deskZ, 0.52, 0.06, 1.24)
  put('box', WOOD, deskX - 0.02, deskTopY - 0.09, deskZ, 0.44, 0.12, 1.12)
  // 兩個小抽屜面板與黃銅拉手
  for (const dz of [-0.28, 0.28]) {
    put('box', CEDAR, deskX + 0.21, deskTopY - 0.09, deskZ + dz, 0.02, 0.09, 0.46)
    put('ball', BRASS, deskX + 0.23, deskTopY - 0.09, deskZ + dz, 0.045, 0.045, 0.045)
  }
  // 四支桌腳
  for (const sx of [-0.2, 0.2]) {
    for (const sz of [-0.54, 0.54]) {
      put('log', DARK_WOOD, deskX + sx, FLOOR_Y + 0.36, deskZ + sz, 0.065, 0.72, 0.065)
    }
  }
  // 小圓凳（半收桌下，中心 x = -1.91，半徑 0.15 -> 最右 -1.76 < -1.75）
  const stoolX = -1.91
  const stoolZ = 5.22
  const stoolH = 0.44
  put('log', CEDAR, stoolX, FLOOR_Y + stoolH, stoolZ, 0.3, 0.055, 0.3)
  put('log', 0xb54448, stoolX, FLOOR_Y + stoolH + 0.035, stoolZ, 0.26, 0.035, 0.26) // 暖紅小坐墊
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    putSegment(put, DARK_WOOD, stoolX + Math.cos(a) * 0.09, FLOOR_Y + stoolH - 0.02, stoolZ + Math.sin(a) * 0.09,
      stoolX + Math.cos(a) * 0.13, FLOOR_Y, stoolZ + Math.sin(a) * 0.13, 0.04)
  }
  // 桌上暖光小檯燈（z = 4.78）
  const lampX = deskX - 0.06
  const lampZ = 4.78
  put('log', BRASS, lampX, deskTopY + 0.045, lampZ, 0.15, 0.035, 0.15)
  put('log', BRASS, lampX, deskTopY + 0.16, lampZ, 0.035, 0.22, 0.035)
  put('glow', LANTERN_GLOW, lampX, deskTopY + 0.27, lampZ, 0.13, 0.13, 0.13)
  put('cone', 0xdf9e4b, lampX, deskTopY + 0.33, lampZ, 0.26, 0.15, 0.26)
  // 桌上彩色小書與打開的筆記本
  put('box', 0x2c5d8f, deskX - 0.06, deskTopY + 0.055, 5.58, 0.24, 0.05, 0.18, 0, 0.12)
  put('box', 0x9c3842, deskX - 0.05, deskTopY + 0.105, 5.56, 0.22, 0.045, 0.16, 0, -0.08)
  put('box', 0x3b7a52, deskX - 0.07, deskTopY + 0.148, 5.58, 0.19, 0.04, 0.14, 0, 0.22)
  // 打開的羊皮紙書頁與墨水瓶
  put('box', 0xf3e6c8, deskX + 0.04, deskTopY + 0.04, 5.2, 0.2, 0.02, 0.28, 0, -0.05)
  put('log', 0x2a3b66, deskX - 0.08, deskTopY + 0.065, 5.02, 0.06, 0.07, 0.06)

  // 3. 右靠牆精緻石砌小壁爐（x ∈ [1.78, 2.30], z ∈ [4.74, 5.88]，最左 x = 1.78 >= 1.75）
  const fpZ = 5.31
  const fpFront = 1.82
  // 爐底石台
  put('box', STONE_DARK, 2.04, FLOOR_Y + 0.05, fpZ, 0.52, 0.1, 1.14)
  // 爐膛深暗背牆
  put('box', 0x322b29, 2.25, FLOOR_Y + 0.54, fpZ, 0.12, 0.9, 0.72)
  // 左右厚實石砌壁爐柱
  for (const s of [-1, 1]) {
    put('box', STONE_MID, 2.06, FLOOR_Y + 0.54, fpZ + s * 0.44, 0.44, 0.9, 0.24)
    put('box', STONE_LIGHT, fpFront + 0.04, FLOOR_Y + 0.34, fpZ + s * 0.44, 0.1, 0.18, 0.26)
    put('box', STONE_DARK, fpFront + 0.04, FLOOR_Y + 0.68, fpZ + s * 0.44, 0.1, 0.18, 0.26)
  }
  // 爐口上方石砌橫楣與貼牆漸收煙罩（保留壁爐架前緣空間擺放溫馨飾品）
  put('box', STONE_MID, 2.06, FLOOR_Y + 1.04, fpZ, 0.46, 0.2, 1.12)
  put('box', STONE_LIGHT, 2.22, FLOOR_Y + 1.56, fpZ, 0.22, 0.74, 0.88)
  put('box', STONE_MID, 2.23, FLOOR_Y + 2.24, fpZ, 0.2, 0.68, 0.72)
  put('box', STONE_DARK, 2.24, FLOOR_Y + 2.86, fpZ, 0.18, 0.62, 0.58)
  // 煙罩正面石磚紋理飾塊
  put('box', STONE_DARK, 2.1, FLOOR_Y + 1.58, fpZ - 0.24, 0.04, 0.14, 0.28)
  put('box', STONE_MID, 2.1, FLOOR_Y + 1.82, fpZ + 0.18, 0.04, 0.14, 0.3)
  put('box', STONE_LIGHT, 2.12, FLOOR_Y + 2.22, fpZ - 0.12, 0.04, 0.14, 0.26)
  // 厚實原木壁爐架（Mantelpiece，y = -0.57）
  const mantelY = FLOOR_Y + 1.16
  put('plank', DARK_WOOD, 2.04, mantelY, fpZ, 0.52, 0.09, 1.26)
  // 爐內柴火與暖橘微光火焰（glow）
  put('log', 0x47281d, 2.06, FLOOR_Y + 0.15, fpZ - 0.06, 0.09, 0.44, 0.09, 0.12, 0.3, Math.PI / 2)
  put('log', 0x3b2118, 2.08, FLOOR_Y + 0.17, fpZ + 0.08, 0.09, 0.42, 0.09, -0.15, -0.35, Math.PI / 2)
  put('glow', 0xff6e24, 2.05, FLOOR_Y + 0.27, fpZ, 0.24, 0.28, 0.36)
  put('glow', 0xffaa38, 2.03, FLOOR_Y + 0.37, fpZ - 0.05, 0.16, 0.25, 0.2)
  put('glow', 0xffe07a, 2.04, FLOOR_Y + 0.32, fpZ + 0.07, 0.12, 0.18, 0.14)
  // 壁爐架小擺飾（陳列於 x = 1.94 前緣）：兩盞黃銅小燭台＋青瓷小花瓶＋復古小座鐘
  for (const s of [-1, 1]) {
    put('log', BRASS, 1.94, mantelY + 0.08, fpZ + s * 0.46, 0.09, 0.07, 0.09)
    put('log', 0xf6ebd2, 1.94, mantelY + 0.17, fpZ + s * 0.46, 0.05, 0.13, 0.05)
    put('glow', LANTERN_GLOW, 1.94, mantelY + 0.26, fpZ + s * 0.46, 0.075, 0.1, 0.075)
  }
  put('log', 0x3e7a8c, 1.95, mantelY + 0.13, fpZ - 0.19, 0.11, 0.18, 0.11)
  put('ball', 0xffa8bf, 1.95, mantelY + 0.26, fpZ - 0.19, 0.11, 0.095, 0.11)
  put('box', HONEY, 1.96, mantelY + 0.15, fpZ + 0.14, 0.1, 0.2, 0.18)
  put('ball', 0xf7eed6, 1.9, mantelY + 0.16, fpZ + 0.14, 0.025, 0.12, 0.12)
  // 壁爐旁一疊小柴火（x ≈ 2.12, z ≈ 6.18，離安全區超遠）
  for (let i = 0; i < 4; i++) {
    put('log', i % 2 ? WOOD : BARK, 2.12, FLOOR_Y + 0.07 + Math.floor(i / 2) * 0.1, 6.1 + (i % 2) * 0.12, 0.1, 0.34, 0.1, Math.PI / 2)
  }

  // 4. 後牆木製書架／置物架（z ∈ [6.84, 7.20], x ∈ [-1.56, 1.56]，低於後圓窗底緣 y = 0.36）
  const shelfZ = 7.02
  const shelfD = 0.34
  const shelfTopY = 0.18 // 總高 1.91m，剛好留在圓窗下方！
  const shelfH = shelfTopY - FLOOR_Y
  const shelfMidY = (FLOOR_Y + shelfTopY) / 2
  // 背板、兩側板與兩根中隔板
  put('plank', DARK_WOOD, 0, shelfMidY, 7.17, 3.08, shelfH, 0.04)
  for (const sx of [-1.52, -0.5, 0.5, 1.52]) {
    put('plank', WOOD, sx, shelfMidY, shelfZ, 0.06, shelfH, shelfD)
  }
  // 5 層橫隔板（含底板與頂板）
  const shelfYs = [FLOOR_Y + 0.06, FLOOR_Y + 0.52, FLOOR_Y + 0.98, FLOOR_Y + 1.44, shelfTopY]
  for (const sy of shelfYs) {
    put('plank', HONEY, 0, sy, shelfZ, 3.12, 0.055, shelfD + 0.04)
  }
  // 各層彩色書本（三欄錯落排列）
  const bookColors = [0x9c323e, 0x2b5e8a, 0x3b7a4f, 0xc78938, 0x6f4382, 0xb8523d, 0x2e7d7b, 0xd4a948]
  for (let tier = 0; tier < 4; tier++) {
    const baseY = shelfYs[tier] + 0.03
    for (let col = 0; col < 3; col++) {
      // 第 2 層中欄保留給發光魔法藥水瓶展示！
      if (tier === 2 && col === 1) continue
      const colLeft = -1.44 + col * 1.02
      let cursor = colLeft + 0.04
      for (let b = 0; b < 9; b++) {
        if (cursor > colLeft + 0.84) break
        const seed = tier * 31 + col * 13 + b * 7
        const bw = 0.065 + rand(seed) * 0.035
        const bh = 0.24 + rand(seed + 1) * 0.13
        const tilt = b === 8 ? -0.18 : (rand(seed + 2) - 0.5) * 0.06
        put('box', bookColors[(tier * 5 + col * 3 + b) % bookColors.length],
          cursor + bw / 2, baseY + bh / 2, shelfZ + 0.02 + (rand(seed + 3) - 0.5) * 0.04,
          bw, bh, 0.22, tilt)
        cursor += bw + 0.014
      }
    }
  }
  // 發光魔法藥水瓶（紅水、藍水、綠水、金色聖水，陳列在書架中層與頂層）
  const potions: [number, number, number, number][] = [
    [-0.3, shelfYs[2] + 0.03, 0xff5a6e, 0.13],
    [-0.08, shelfYs[2] + 0.03, 0x5cc8ff, 0.15],
    [0.14, shelfYs[2] + 0.03, 0x72f59b, 0.12],
    [0.34, shelfYs[2] + 0.03, 0xffe066, 0.14],
    [-1.12, shelfTopY + 0.03, 0x5cc8ff, 0.14],
    [1.14, shelfTopY + 0.03, 0xff6e7f, 0.13],
  ]
  for (const [px, py, pcol, sz] of potions) {
    put('glow', pcol, px, py + sz * 0.52, shelfZ, sz, sz * 1.05, sz)
    put('log', 0xdde8ed, px, py + sz * 1.12, shelfZ, sz * 0.42, sz * 0.42, sz * 0.42)
    put('log', HONEY, px, py + sz * 1.38, shelfZ, sz * 0.36, sz * 0.22, sz * 0.36)
  }
  // 書架頂層中央：可愛迷你聖小熊木雕擺飾＋兩側小綠植盆栽
  const bearY = shelfTopY + 0.03
  put('ball', HONEY, 0, bearY + 0.11, shelfZ, 0.19, 0.2, 0.17) // 身體
  put('ball', HONEY, 0, bearY + 0.26, shelfZ, 0.16, 0.15, 0.15) // 頭
  for (const s of [-1, 1]) {
    put('ball', CEDAR, s * 0.07, bearY + 0.33, shelfZ, 0.06, 0.06, 0.05) // 小熊耳朵
    put('ball', 0x2a1c18, s * 0.035, bearY + 0.27, shelfZ - 0.07, 0.022, 0.022, 0.02) // 眼睛
  }
  put('ball', 0xffe07a, 0, bearY + 0.12, shelfZ - 0.08, 0.07, 0.07, 0.04) // 胸口小星星徽章
  for (const side of [-1, 1]) {
    put('log', 0xa8553a, side * 0.72, bearY + 0.08, shelfZ, 0.16, 0.15, 0.16)
    put('rock', MOSS_LIGHT, side * 0.72, bearY + 0.2, shelfZ, 0.2, 0.18, 0.2, side * 2)
    put('ball', side < 0 ? 0xffa8bf : 0xffe27a, side * 0.72, bearY + 0.3, shelfZ, 0.08, 0.08, 0.08)
  }
}

/** 建立聖小熊專屬起點小屋（Home Cabin）與門廊短橋，全採世界座標與既有機制零額外貼圖。 */
export function addHomeCabin(put: Put): void {
  addPorchBridge(put)
  addCabinFoundation(put)
  addCabinWalls(put)
  addFrontDoorAndCanopy(put)
  addCabinRoofAndTrusses(put)
  addCabinInterior(put)
}
