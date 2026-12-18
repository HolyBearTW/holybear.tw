import type { Put } from './forestScene'

type Shape = Parameters<Put>[0]

interface HouseTheme {
  wall: number
  eaveShadow: number
  roofTiers: number[]
  shingles: number[]
  chimney: number
  chimneyCap: number
  doorAngle: number
  dormerAngle: number
  chimneySide: number
  gapAngles: number[]
  lanternOffsets: number[]
  blossom: number
}

const BARK = 0x4d2e28
const WOOD = 0x7d4531
const CEDAR = 0x9e5b3a
const HONEY = 0xcf8c4e
const BRASS = 0xeec05f
const AMBER = 0xffc257
const LANTERN_GLOW = 0xffe184
const MOSS_DARK = 0x3d7a47
const MOSS_LIGHT = 0x5fa152
const SMOKE = 0xdbe9e6
const ROPE = 0xa88255

const BLUE_HOUSE: HouseTheme = {
  wall: 0xf0e1c4,
  eaveShadow: 0x122c52,
  roofTiers: [0x153563, 0x19447a, 0x1e5694, 0x2468ab, 0x2b7bc0, 0x368fd1, 0x45a2de, 0x5bb5e8, 0x78c8f0],
  shingles: [0x184880, 0x266eb5, 0x3a94d6, 0x1e5c9c, 0x52b0e6],
  chimney: 0x9c463d,
  chimneyCap: 0x572a27,
  doorAngle: -0.14,
  dormerAngle: -0.58,
  chimneySide: 1,
  gapAngles: [.42, .8, 1.18],
  lanternOffsets: [-1.22, 1.22],
  blossom: 0xffb7c5,
}

const GARNET_HOUSE: HouseTheme = {
  wall: 0xe8cca0,
  eaveShadow: 0x4a1622,
  roofTiers: [0x5c1c28, 0x702330, 0x862b38, 0x9c3540, 0xb04146, 0xc2504d, 0xd16256, 0xde7864, 0xe89077],
  shingles: [0x6b202d, 0x8e2e3a, 0xb54448, 0x7c2734, 0xce5e54],
  chimney: 0x8c7b72,
  chimneyCap: 0x4f4441,
  doorAngle: -0.16,
  dormerAngle: 0.52,
  chimneySide: -1,
  gapAngles: [.62],
  lanternOffsets: [-1.22, 1.22],
  blossom: 0xfff1a8,
}

/** 依兩點 3D 座標放置精準對齊的圓柱段（用於斜撐樑、梯柱與橫檔）。 */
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

/** 依兩點起終點建構木梯或垂掛繩梯；橫檔自動與梯軸水平正交。 */
function addLadder(
  put: Put,
  x0: number, y0: number, z0: number,
  x1: number, y1: number, z1: number,
  width: number,
  rungs: number,
  rope: boolean,
  yawOverride?: number,
) {
  const dx = x1 - x0
  const dz = z1 - z0
  const horiz = Math.hypot(dx, dz)
  let sx: number
  let sz: number
  if (yawOverride !== undefined) {
    sx = Math.cos(yawOverride)
    sz = -Math.sin(yawOverride)
  } else if (horiz > 1e-3) {
    sx = -dz / horiz
    sz = dx / horiz
    if (sx < 0) {
      sx = -sx
      sz = -sz
    }
  } else {
    sx = 1
    sz = 0
  }
  const half = width / 2
  const railColor = rope ? ROPE : WOOD
  const railThick = rope ? 0.042 : 0.072
  for (const side of [-1, 1]) {
    const ox = sx * side * half
    const oz = sz * side * half
    putSegment(put, railColor, x0 + ox, y0, z0 + oz, x1 + ox, y1, z1 + oz, railThick)
  }
  for (let i = 1; i <= rungs; i++) {
    const t = i / (rungs + 1)
    const rx = x0 + dx * t
    const ry = y0 + (y1 - y0) * t
    const rz = z0 + dz * t
    const jitter = rope ? Math.sin(i * 2.3) * 0.025 : 0
    const rungW = half * (rope ? 1.12 : 1.04)
    putSegment(
      put,
      i % 2 === 0 ? HONEY : CEDAR,
      rx - sx * rungW, ry + jitter, rz - sz * rungW,
      rx + sx * rungW, ry - jitter, rz + sz * rungW,
      rope ? 0.058 : 0.064,
    )
  }
  if (rope) {
    for (const side of [-1, 1]) {
      put('ball', BARK, x1 + sx * side * half, y1 + 0.02, z1 + sz * side * half, 0.1, 0.09, 0.1)
    }
  }
}

/** 建立一座童話圓形樹屋（座標以陽台地板中心為原點）。 */
function buildHouse(put: Put, cx: number, cy: number, cz: number, scale: number, theme: HouseTheme, isMain: boolean) {
  const part = (
    shape: Shape,
    color: number,
    x: number, y: number, z: number,
    w: number, h: number, d: number,
    rz = 0, ry = 0, rx = 0,
  ) => put(shape, color, cx + x * scale, cy + y * scale, cz + z * scale, w * scale, h * scale, d * scale, rz, ry, rx)

  // 陽台底部兩根縱樑各有一根斜撐連回同側樹幹。
  const trunkX = cx < 0 ? -8 : 7.6
  const trunkZ = cx < 0 ? -4 : -2.7
  for (const side of [-1, 1]) {
    const x = cx + side * .8 * scale
    const y = cy - .27 * scale
    putSegment(put, WOOD, x, y, cz + scale, x, y, cz - 1.45 * scale, .22 * scale)
    putSegment(put, BARK, x, y, cz + .65 * scale,
      trunkX + side * .38, cy - 2.1 * scale, trunkZ, .26 * scale)
  }

  // 2. 圓木陽台平台與前緣橫鋪圓木端面細節
  part('log', BARK, 0, -0.17, 0, 3.68, 0.24, 3.68)
  part('log', WOOD, 0, -0.04, 0, 3.84, 0.12, 3.84)
  part('log', HONEY, 0, 0.04, 0, 3.74, 0.08, 3.74)
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.34
    const s = Math.sin(a)
    const c = Math.cos(a)
    part('log', i % 2 === 0 ? HONEY : CEDAR, s * 1.88, -0.12, c * 1.88, 0.17, 0.34, 0.17, Math.PI / 2, a + Math.PI / 2)
  }

  // 3. 環繞陽台欄杆（在梯口預留出入缺口）
  const posts = 12
  const startIdx = isMain ? -5 : -6
  const endIdx = 6
  const postAngles: number[] = []
  for (let i = startIdx; i <= endIdx; i++) {
    const a = (i * Math.PI) / posts
    if (theme.gapAngles.some(gap => Math.abs(a - gap) < .22)) continue
    postAngles.push(a)
    const s = Math.sin(a)
    const c = Math.cos(a)
    const isMajor = Math.abs(i) % 3 === 0
    part('log', isMajor ? BARK : WOOD, s * 1.82, 0.35, c * 1.82, isMajor ? 0.095 : 0.072, 0.64, isMajor ? 0.095 : 0.072)
    if (isMajor) {
      part('ball', BRASS, s * 1.82, 0.72, c * 1.82, 0.14, 0.14, 0.14)
    }
  }
  for (let i = 0; i < postAngles.length - 1; i++) {
    const a0 = postAngles[i]
    const a1 = postAngles[i + 1]
    if (a1 - a0 > 0.35) continue
    const mid = (a0 + a1) / 2
    const chord = 2 * 1.81 * Math.sin((a1 - a0) / 2) + 0.06
    part('box', HONEY, Math.sin(mid) * 1.81, 0.65, Math.cos(mid) * 1.81, chord, 0.085, 0.11, 0, mid)
  }

  // 4. 圓形灰泥牆體、木骨結構柱與青苔飾帶
  part('log', theme.wall, 0, 1.03, 0, 2.68, 1.98, 2.68)
  part('log', BARK, 0, 0.15, 0, 2.84, 0.22, 2.84)
  part('log', WOOD, 0, 1.78, 0, 2.74, 0.14, 2.74)
  part('log', MOSS_DARK, 0, 1.89, 0, 2.82, 0.13, 2.82)
  part('log', CEDAR, 0, 0.94, 0, 2.64, 0.06, 2.64)
  for (const offset of [-1.52, -0.58, 0.48, 1.38, 2.25, -2.35]) {
    const a = theme.doorAngle + offset
    part('box', BARK, Math.sin(a) * 1.29, 1.02, Math.cos(a) * 1.29, 0.14, 1.86, 0.16, 0, a)
  }

  // 陽台邊緣自然苔蘚與小花叢
  for (const [a, r, s] of [[-1.32, 1.56, 1], [1.46, 1.55, 0.85], [0.42, 1.56, 0.78]] as const) {
    if (theme.gapAngles.some(gap => Math.abs(a - gap) < .25)) continue
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r
    part('rock', MOSS_LIGHT, x, 0.15, z, 0.36 * s, 0.22 * s, 0.32 * s, 0, a)
    part('ball', theme.blossom, x + Math.sin(a) * 0.08, 0.26 * s, z + Math.cos(a) * 0.08, 0.12 * s, 0.12 * s, 0.12 * s)
  }

  // 5. 迷人的童話圓門（含厚木圓框、豎紋門板、小暖光圓氣窗、迷你弧形門簷與踏階）
  const da = theme.doorAngle
  const dnx = Math.sin(da)
  const dnz = Math.cos(da)
  const dtx = Math.cos(da)
  const dtz = -Math.sin(da)
  const doorY = 0.86
  const doorR = 1.27
  const doorAt = (lx: number, ly: number, lz: number): [number, number, number] => [
    (doorR + lz) * dnx + lx * dtx,
    doorY + ly,
    (doorR + lz) * dnz + lx * dtz,
  ]
  const [dx0, dy0, dz0] = doorAt(0, 0, 0.02)
  part('log', BARK, dx0, dy0, dz0, 1.24, 0.26, 1.24, Math.PI / 2, da + Math.PI / 2)
  const [dx1, dy1, dz1] = doorAt(0, 0, 0.05)
  part('log', HONEY, dx1, dy1, dz1, 1.08, 0.22, 1.08, Math.PI / 2, da + Math.PI / 2)
  const [dx2, dy2, dz2] = doorAt(0, 0, 0.08)
  part('log', CEDAR, dx2, dy2, dz2, 0.96, 0.18, 0.96, Math.PI / 2, da + Math.PI / 2)
  for (const [lx, h] of [[-0.22, 0.78], [0, 0.9], [0.22, 0.78]] as const) {
    const [px, py, pz] = doorAt(lx, 0, 0.175)
    part('box', BARK, px, py, pz, 0.036, h, 0.03, 0, da)
  }
  const [wx, wy, wz] = doorAt(0, 0.19, 0.17)
  part('log', BARK, wx, wy, wz, 0.34, 0.07, 0.34, Math.PI / 2, da + Math.PI / 2)
  part('glow', AMBER, wx + dnx * 0.025, wy, wz + dnz * 0.025, 0.22, 0.22, 0.08, 0, da)
  const [kx, ky, kz] = doorAt(0.28, -0.04, 0.2)
  part('ball', BRASS, kx, ky, kz, 0.12, 0.12, 0.12)
  for (const hy of [-0.18, 0.18]) {
    const [hx, hyy, hz] = doorAt(-0.34, hy, 0.18)
    part('box', BRASS, hx, hyy, hz, 0.18, 0.055, 0.04, 0, da)
  }
  // 圓門迷你弧形瓦片小遮雨簷與門口雙層踏階
  for (const side of [-1, 0, 1]) {
    const [ax, ay, az] = doorAt(side * 0.34, 0.63 - Math.abs(side) * 0.09, 0.22)
    part('box', theme.shingles[side + 2], ax, ay, az, 0.38, 0.08, 0.44, side * -0.45, da, 0.22)
  }
  const [st1x, , st1z] = doorAt(0, 0, 0.28)
  part('box', WOOD, st1x, 0.18, st1z, 0.76, 0.14, 0.34, 0, da)
  const [st2x, , st2z] = doorAt(0, 0, 0.44)
  part('box', HONEY, st2x, 0.09, st2z, 0.94, 0.1, 0.26, 0, da)

  // 6. 兩側拱頂暖光格柵窗與迷你花槽
  for (const offset of [-0.94, 0.92]) {
    const a = da + offset
    const s = Math.sin(a)
    const c = Math.cos(a)
    part('box', WOOD, s * 1.29, 1.0, c * 1.29, 0.78, 1.02, 0.16, 0, a)
    part('log', BARK, s * 1.32, 1.48, c * 1.32, 0.74, 0.18, 0.74, Math.PI / 2, a + Math.PI / 2)
    part('lightBox', AMBER, s * 1.37, 1.02, c * 1.37, 0.58, 0.88, 0.05, 0, a)
    part('box', BARK, s * 1.41, 1.02, c * 1.41, 0.05, 0.92, 0.05, 0, a)
    part('box', BARK, s * 1.41, 1.12, c * 1.41, 0.62, 0.05, 0.05, 0, a)
    part('box', HONEY, s * 1.4, 0.48, c * 1.4, 0.88, 0.1, 0.28, 0, a)
    part('box', CEDAR, s * 1.44, 0.38, c * 1.44, 0.76, 0.16, 0.22, 0, a)
    part('rock', MOSS_LIGHT, s * 1.45, 0.51, c * 1.45, 0.58, 0.16, 0.22, 0, a)
    part('ball', theme.blossom, s * 1.48, 0.57, c * 1.48, 0.13, 0.13, 0.13)
  }

  // 7. 寬屋簷底盤、外緣包邊與 12 根輻射木椽尾
  part('log', BARK, 0, 1.94, 0, 4.02, 0.14, 4.02)
  part('log', theme.eaveShadow, 0, 1.99, 0, 4.24, 0.12, 4.24)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13
    part('box', WOOD, Math.sin(a) * 1.92, 1.88, Math.cos(a) * 1.92, 0.42, 0.09, 0.1, -0.18, a - Math.PI / 2)
  }

  // 8. 堆疊漸細原木曲面屋頂（9 層微翹鐘形弧度 + 頂冠 + 黃銅寶珠尖飾）
  const roofCurve: [number, number, number][] = [
    [2.05, 0.22, 4.38],
    [2.23, 0.26, 3.86],
    [2.45, 0.30, 3.44],
    [2.70, 0.32, 3.02],
    [2.97, 0.34, 2.58],
    [3.25, 0.36, 2.12],
    [3.55, 0.38, 1.64],
    [3.85, 0.38, 1.14],
    [4.15, 0.38, 0.66],
  ]
  roofCurve.forEach(([y, h, w], idx) => {
    part('log', theme.roofTiers[idx], 0, y, 0, w, h, w, 0, (idx % 2) * (Math.PI / 12))
  })
  part('cone', theme.roofTiers[8], 0, 4.5, 0, 0.62, 0.48, 0.62)
  part('log', BRASS, 0, 4.32, 0, 0.68, 0.09, 0.68)
  part('log', BRASS, 0, 4.82, 0, 0.08, 0.46, 0.08)
  part('glow', LANTERN_GLOW, 0, 5.06, 0, 0.22, 0.22, 0.22)

  // 9. 立體交錯瓦片細節（依曲面斜率精準平貼於前半面屋頂）
  const shingleRows: [number, number, number, number, number][] = [
    [2.24, 1.88, 11, 0.82, 0.46],
    [2.64, 1.53, 10, 0.68, 0.44],
    [3.08, 1.21, 9, 0.66, 0.40],
    [3.54, 0.80, 7, 0.66, 0.34],
  ]
  shingleRows.forEach(([ry, radius, count, tilt, tileW], row) => {
    for (let i = 0; i < count; i++) {
      const span = 3.55
      const a = -span / 2 + ((i + 0.5 + (row % 2 ? 0.18 : -0.18)) / count) * span
      const color = theme.shingles[(i + row * 2) % theme.shingles.length]
      part(
        'box',
        color,
        Math.sin(a) * radius,
        ry,
        Math.cos(a) * radius,
        0.09,
        0.34,
        tileW,
        tilt,
        a - Math.PI / 2,
      )
    }
  })

  // 10. 迷你閣樓老虎窗（為屋頂增添奇幻童話層次）
  const ma = theme.dormerAngle
  const ms = Math.sin(ma)
  const mc = Math.cos(ma)
  part('box', theme.wall, ms * 1.24, 2.86, mc * 1.24, 0.58, 0.54, 0.56, 0, ma)
  part('log', BARK, ms * 1.5, 2.88, mc * 1.5, 0.42, 0.1, 0.42, Math.PI / 2, ma + Math.PI / 2)
  part('glow', AMBER, ms * 1.53, 2.88, mc * 1.53, 0.28, 0.28, 0.1, 0, ma)
  part('box', theme.roofTiers[3], ms * 1.36 + mc * -0.17, 3.21, mc * 1.36 - ms * -0.17, 0.44, 0.09, 0.64, 0.52, ma)
  part('box', theme.roofTiers[4], ms * 1.36 + mc * 0.17, 3.21, mc * 1.36 - ms * 0.17, 0.44, 0.09, 0.63, -0.52, ma)
  part('box', HONEY, ms * 1.36, 3.31, mc * 1.36, 0.1, 0.08, 0.68, 0, ma)

  // 11. 童話微傾煙囪與輕煙
  const cs = theme.chimneySide
  const chX = cs * 1.02
  const chZ = -0.32
  part('box', theme.chimney, chX, 2.98, chZ, 0.42, 1.22, 0.42, -cs * 0.07)
  part('box', theme.chimney, chX + cs * 0.05, 3.55, chZ, 0.48, 0.28, 0.48, -cs * 0.07)
  part('box', theme.chimneyCap, chX + cs * 0.08, 3.74, chZ, 0.58, 0.14, 0.58, -cs * 0.07)
  part('box', HONEY, chX + cs * 0.08, 3.83, chZ, 0.36, 0.08, 0.36, -cs * 0.07)
  part('ball', SMOKE, chX + cs * 0.14, 4.14, chZ, 0.24, 0.2, 0.24)
  part('ball', SMOKE, chX + cs * 0.28, 4.46, chZ - 0.06, 0.32, 0.24, 0.3)

  // 12. 寬屋簷下吊掛燈籠，位置避開梯口與陽台視線
  for (const offset of theme.lanternOffsets) {
    const la = da + offset
    const lx = Math.sin(la) * 1.98
    const lz = Math.cos(la) * 1.98
    part('box', BARK, Math.sin(la) * 1.84, 1.86, Math.cos(la) * 1.84, 0.34, 0.05, 0.05, 0, la - Math.PI / 2)
    part('log', BARK, lx, 1.62, lz, 0.036, 0.46, 0.036)
    part('cone', BRASS, lx, 1.37, lz, 0.38, 0.2, 0.38)
    part('glow', LANTERN_GLOW, lx, 1.15, lz, 0.27, 0.34, 0.27)
    part('log', BARK, lx, 0.96, lz, 0.22, 0.07, 0.22)
    part('ball', BRASS, lx, 0.89, lz, 0.08, 0.08, 0.08)
  }

  // 主屋圓門上方額外掛一盞迎賓小門燈
  if (isMain) {
    const [gx, gy, gz] = doorAt(0, 0.82, 0.44)
    part('log', BARK, gx, gy + 0.14, gz, 0.03, 0.22, 0.03)
    part('cone', BRASS, gx, gy + 0.02, gz, 0.26, 0.14, 0.26)
    part('glow', LANTERN_GLOW, gx, gy - 0.12, gz, 0.19, 0.22, 0.19)
    part('log', BARK, gx, gy - 0.24, gz, 0.14, 0.05, 0.14)
  }
}

/** 吊橋兩端的樹屋，上下層錯開以留出屋頂和登梯空間。 */
export function addVillage(put: Put): void {
  buildHouse(put, -5.38, 2.02, .45, .72, { ...BLUE_HOUSE, doorAngle: .24, gapAngles: [.9, 1.32] }, false)
  buildHouse(put, -8.55, -.76, -.08, .84, { ...GARNET_HOUSE, doorAngle: .32, gapAngles: [1.05] }, false)
  for (let i = 0; i < 15; i++) {
    put('log', i % 2 ? WOOD : CEDAR, -7.53 + i * .2, -.91, .35, .21, 1.45, .21, 0, 0, Math.PI / 2)
  }
  putSegment(put, WOOD, -5.1, -1.06, .35, -8, -3, -4, .26)
  addLadder(put, -5.45, -.86, .8, -4.2, 2.06, 1.38, .5, 10, true, .9)
  // 繩頭綁在橫木上，再由兩根短木接回陽台。
  putSegment(put, WOOD, -4.44,2.02,1.68, -3.96,2.02,1.08,.14)
  for (const side of [-1,1]) {
    const x = -4.2+side*.15, z = 1.38-side*.19
    putSegment(put, WOOD, x,2.02,z, x-.31,2.02,z-.25,.12)
  }

  // 左樹屋右前陽台通往高空圓木道（i = -9 承重橫樑）的 12 階森林繩梯與雙端支撐。
  addLadder(put, -3.75, 2.04, .68, -2.025, 5.42, -.45, .48, 12, true)
  const canopyHoriz = Math.hypot(-2.025 - -3.75, -.45 - .68)
  const canopySx = (.68 - -.45) / canopyHoriz
  const canopySz = (-2.025 - -3.75) / canopyHoriz
  putSegment(
    put, WOOD,
    -3.75 - canopySx * .31, 2.02, .68 - canopySz * .31,
    -3.75 + canopySx * .31, 2.02, .68 + canopySz * .31,
    .14,
  )
  for (const side of [-1, 1]) {
    const bx = -3.75 + canopySx * side * .21
    const bz = .68 + canopySz * side * .21
    putSegment(put, WOOD, bx, 2.02, bz, -4.18, 2.02, side < 0 ? .48 : .72, .12)
    putSegment(put, WOOD, bx, 1.98, bz, -4.804, 1.826, side < 0 ? .36 : .78, .1)
  }
  putSegment(
    put, WOOD,
    -2.025 - canopySx * .3, 5.4, -.45 - canopySz * .3,
    -2.025 + canopySx * .3, 5.4, -.45 + canopySz * .3,
    .12,
  )
  for (const side of [-1, 1]) {
    const tx = -2.025 + canopySx * side * .22
    const tz = -.45 + canopySz * side * .22
    putSegment(put, WOOD, tx, 5.38, tz, tx, side < 0 ? 5.26 : 5.32, side < 0 ? -.95 : -.78, .11)
    putSegment(put, WOOD, tx, 5.36, tz, -2.025, 5.13, side < 0 ? -.65 : -.28, .1)
  }

  buildHouse(put, 6.4, -.64, 1.25, .9, { ...BLUE_HOUSE, lanternOffsets: [-1.22] }, true)
  buildHouse(put, 9.65, 2.34, 1.05, .82, { ...GARNET_HOUSE, gapAngles: [-.68, .654], lanternOffsets: [-1.85, 1.3] }, false)

  // 右橋頭以短階銜接主屋陽台。
  for (let i = 0; i < 3; i++) {
    put('plank', HONEY, 4.84 + i * .22, -.94 + i * .14, .35, .24, .12, 1.2)
  }
  putSegment(put, WOOD, 4.75, -1.07, .35, 5.45, -.72, .35, .18)

  // 三根橫木從陽台缺口斜伸到梯腳，托住兩根梯柱；下方斜撐接回主屋底斜撐。
  for (const i of [-1, 0, 1]) {
    putSegment(put, i ? HONEY : CEDAR, 7.52+i*.14,-.7,2.46+i*.15, 8.32+i*.2,-.7,2.12+i*.16,.26)
  }
  putSegment(put, WOOD, 7.42,-1.46,.25, 8.22,-.8,2.19,.14)
  // 外側橫木內端由這根橫樑承接並嵌入陽台底盤。
  putSegment(put, WOOD, 7.72,-.88,2.67, 7.26,-.88,2.2,.18)

  // 梯子 1：下層草丘通往主屋右前陽台的登屋短木梯
  addLadder(put, 7.16, -2.18, 3.23, 7.02, -0.58, 2.64, 0.54, 6, false, .42)

  // 梯子 2：下層主屋右露台斜連上層石榴紅屋左前陽台的空中木梯
  addLadder(put, 8.22, -.62, 2.19, 8.77, 2.36, 2.13, .5, 10, false, -.68)

  // 梯子 3：上層樹屋右前梯口垂掛而下的長森林繩梯
  addLadder(put, 10.66, -1.5, 2.37, 10.66, 2.36, 2.37, .48, 12, true, .654)
  putSegment(put, WOOD, 10.35,2.32,2.6, 10.97,2.32,2.14,.14)
  for (const side of [-1,1]) {
    const x = 10.66+side*.19, z = 2.37-side*.146
    putSegment(put, WOOD, x,2.32,z, x-.23,2.32,z-.3,.12)
  }

  // 梯底和退後一步的位置都落在同一塊苔岩上，岩腳延伸到林谷；支橋入口處跳過擋口小苔岩。
  for (const [x, y, z, skip] of [
    [7.2, -2.18, 3.7, [0, 1, 2, 3]],
    [11, -1.5, 2.86, [0, 1, 2, 11]],
  ] as [number, number, number, readonly number[]][]) {
    put('rock', 0x42493c, x, y - 4, z, 3.25, 8.1, 3.25)
    put('log', 0x46553a, x, y - .32, z, 2.5, .55, 2.5)
    put('log', MOSS_DARK, x, y - .08, z, 2.38, .18, 2.38)
    for (let i = 0; i < 12; i++) {
      if (skip.includes(i)) continue
      const a = i * Math.PI / 6
      put('rock', i % 3 ? MOSS_DARK : MOSS_LIGHT, x + 1.13 * Math.sin(a), y - .05, z + 1.13 * Math.cos(a), .52, .24, .4, a)
    }
  }

  // 上層陽台底緣自然垂掛的兩條翠綠小青藤與暖色小花
  for (const [vx, vy, vz, count] of [
    [9.42, 2.15, 2.49, 5],
    [11.1, 2.15, 1.61, 5],
  ] as const) {
    for (let i = 0; i < count; i++) {
      put(
        'rock',
        i % 2 === 0 ? MOSS_LIGHT : MOSS_DARK,
        vx + Math.sin(i * 1.4 + vx) * 0.08,
        vy - i * 0.24,
        vz,
        0.2 - i * 0.015,
        0.26,
        0.14,
        i % 2 ? 0.45 : -0.45,
      )
    }
    put('glow', LANTERN_GLOW, vx + Math.sin(count * 1.4 + vx) * 0.08, vy - count * 0.24, vz, 0.13, 0.15, 0.13)
  }
}

export type Pose = [x: number, y: number, z: number, yaw: number, pitch: number]

/** 以移動距離與轉頭幅度分配進度，平滑通過每個視角；起點與終點自然停下。 */
export function route(keys: Pose[]) {
  const at = [0]
  for (let i = 1; i < keys.length; i++) {
    const [a, b] = [keys[i - 1], keys[i]]
    at.push(at[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + Math.abs(b[3] - a[3]) * .5)
  }
  const last = keys.length - 1
  const length = at[last]
  const slope = (i: number, axis: number) => i === 0 || i === last ? 0
    : (keys[i + 1][axis] - keys[i - 1][axis]) / (at[i + 1] - at[i - 1])
  return {
    length,
    progressOf: (index: number) => at[index] / length,
    pose(progress: number): Pose {
      const d = progress * length
      let i = 0
      while (i < last - 1 && d > at[i + 1]) i++
      const span = at[i + 1] - at[i]
      const t = (d - at[i]) / span
      const ease = t * t * (3 - 2 * t)
      return keys[i].map((from, axis) => from + (keys[i + 1][axis] - from) * ease
        + span * t * (1 - t) * ((1 - t) * slope(i, axis) - t * slope(i + 1, axis))) as Pose
    },
  }
}

// 左右陽台與左橋頭共用交會點，換梯時鏡頭不跳動。
export const leftLadderFoot: Pose = [-4.55, .2, .35, -1.6, -.22]
export const leftHouseWalk = route([
  [-.95, -.38, .35, -.14, -.14], [-1.65, -.26, .35, -.8, -.18],
  [-2.4, -.17, .35, -1.45, -.24], [-3.5, .02, .35, -1.57, -.24],
  leftLadderFoot, [-5.35, .2, .35, -1.62, -.2],
  [-6.2, .19, .4, -1.78, -.18], [-6.88, .17, .58, -1.96, -.16],
  [-7.248, .15, .832, -2.28, -.15], [-7.61, .14, 1.214, -2.58, -.15],
  [-8.056, .14, 1.442, -2.3, -.15], [-8.55, .14, 1.53, -1.98, -.15],
  [-9.038, .15, 1.423, -1.72, -.14],
])
export const LEFT_LADDER_STOP = leftHouseWalk.progressOf(4)
export const LEFT_LADDER_MIN = LEFT_LADDER_STOP - .095
export const LEFT_LADDER_MAX = LEFT_LADDER_STOP + .22
const leftBalconyStart: Pose = [-4.5, 2.95, 1.5, 1.48, -.19]
const leftTop: Pose = [-3.72, 2.95, 1.02, -.60, .15]
export const leftBalcony = route([
  leftBalconyStart, [-4.22, 2.95, 1.54, 1.2, -.16], [-3.95, 2.95, 1.44, .65, -.12],
  [-3.76, 2.95, 1.24, -.1, 0], leftTop,
])
const skyFoot: Pose = [7.72,.4,2.55,.95,.1]
const skyTop: Pose = [8.98,3.26,2.46,1.62,-.28]
const ropeTop: Pose = [10.54,3.26,2.26,1.72,-.32]
export const upperBalcony = route([
  skyTop, [9.32,3.26,2.57,1.56,-.28], [9.66,3.26,2.62,1.52,-.29],
  [10,3.26,2.57,1.58,-.31], [10.3,3.26,2.43,1.66,-.32], ropeTop,
])

/** 入口五把梯子的第一人稱視角：梯前、攀爬、在簷外轉身，再走進陽台眺望。 */
export const villageClimbs = [
  { zh: '左樹屋梯', en: 'Left treehouse ladder', approach: undefined, ...route([
    leftLadderFoot, [-4.35, .23, .92, -1.42, -.06], [-4.52, .28, 1.32, -.82, .08],
    [-4.5,.5,1.42,-.88,.25], [-4.23, 1.1, 1.58, -.9, .25],
    [-3.76, 1.95, 1.82, -.9, .12], [-3.88, 2.63, 1.68, -.9, -.24], [-4.1, 2.83, 1.56, -.1, -.2],
    [-4.3, 2.91, 1.5, .78, -.19], leftBalconyStart,
  ]) },
  { zh: '右短梯', en: 'Short ladder', approach: undefined, ...route([
    [7.22, -1.14, 4.18, .04, .12], [7.18, -1.1, 3.8, -.02, .22], [7.16, -1, 3.34, -.06, .16],
    [7.14,-.05,3.19,-.08,-.08], [7.06,.28,3.08,.15,-.12], [7.08,.34,2.88,.55,-.1],
    [7.42,.36,2.76,.82,-.08], skyFoot,
  ]) },
  { zh: '空中木梯', en: 'Sky ladder', approach: route([
    [.95,-.38,.35,.14,0], [1.65,-.26,.35,.8,-.04], [2.4,-.17,.35,1.45,-.12], [3.5,.02,.35,1.57,-.14],
    [4.7,.3,.35,2.15,-.16], [4.78,.36,.85,2.55,-.18], [4.82,.36,1.5,2.7,-.18],
    [5.16,.35,2.24,2.4,-.18], [5.7,.35,2.8,1.95,-.18], [6.4,.35,2.96,1.57,-.18],
    [7.08,.36,2.78,1.27,-.15], [7.38,.38,2.68,1.07,-.1], skyFoot,
  ]), ...route([
    skyFoot, [7.93,.65,2.65,.75,.25], [8.1, 1.6, 2.72, .68, .2],
    [8.2, 2.55, 2.78, .68, -.05], [8.28, 3.2, 2.74, .68, -.26], [8.53, 3.26, 2.58, 1.22, -.22],
    [8.75, 3.26, 2.52, 1.5, -.28], skyTop,
  ]) },
  { zh: '長繩梯', en: 'Rope ladder', approach: undefined, ...route([
    [11.45, -.4, 3.4, -.65, .1], [10.99, -.2, 2.81, -.65, .25], [10.99, 1.2, 2.81, -.65, .25],
    [11.08, 2.5, 2.92, -.65, .08], [10.99, 3.1, 2.81, -.35, -.3], [10.55,3.23,2.52,.75,-.34], ropeTop,
  ]) },
  { zh: '高空圓木梯', en: 'Canopy log ladder', approach: undefined, ...route([
    leftTop, [-3.58, 3.12, .85, .34, .24], [-3.10, 4.16, .43, .8, .26],
    [-2.68, 4.96, .13, .8, .22], [-2.22, 5.78, -.02, .46, .02], [-2.04, 6.36, -.4, .18, -.16],
    [-2.025, 5.74 + .58 * Math.sin(-2.025 * .45) + 1.26, -1.15, 0, -.2],
  ]) },
]

/** 林道小屋只保留輪廓、窗格和承重結構，沿用棧道的實例批次。 */
export function addTrailHouse(put: Put, treeX: number, treeZ: number, y: number, scale: number, blue: boolean) {
  const side = Math.sign(treeX)
  const cx = treeX - side * .85
  const cz = treeZ + 3.15
  const theme = blue ? BLUE_HOUSE : GARNET_HOUSE
  const part = (shape: Shape, color: number, x: number, h: number, z: number,
    w: number, height: number, d: number, yaw = 0) =>
    put(shape, color, cx + x * scale, y + h * scale, cz + z * scale, w * scale, height * scale, d * scale, 0, yaw)

  for (const sign of [-1, 1]) {
    // 兩根斜撐都插進樹幹核心，避免在不同樹圍或轉角下浮出樹皮外。
    putSegment(put, BARK, cx + sign * .8 * scale, y - .18, cz + .65 * scale,
      treeX, y - 2.3, treeZ - .3, .24 * scale)
  }
  part('log', WOOD, 0, -.12, 0, 4.15, .3, 4.15)
  part('log', HONEY, 0, .02, 0, 4.2, .1, 4.2)
  // 陽台欄杆圍住朝向棧道的一側，立柱間以橫木相連。
  const facing = -side * .64
  for (let i = -5; i <= 5; i++) {
    const a = facing + i * .36, next = a + .36
    const x = Math.sin(a) * 1.94, z = Math.cos(a) * 1.94
    part('log', WOOD, x, .42, z, .12, .8, .12)
    part('ball', HONEY, x, .86, z, .17, .15, .17)
    if (i % 2) part('rock', i % 4 === 1 ? MOSS_DARK : MOSS_LIGHT, x * .97, .12, z * .97, .4, .2, .34, i)
    if (i === 5) break
    for (const h of [.38, .72]) {
      putSegment(put, h > .5 ? HONEY : CEDAR,
        cx + x * scale, y + h * scale, cz + z * scale,
        cx + Math.sin(next) * 1.94 * scale, y + h * scale, cz + Math.cos(next) * 1.94 * scale, .065 * scale)
    }
  }
  part('log', theme.wall, 0, .94, 0, 2.5, 1.78, 2.5)
  part('log', BARK, 0, .2, 0, 2.58, .18, 2.58)
  for (const angle of [-.94, 0, .94]) {
    const a = facing + angle
    const x = Math.sin(a), z = Math.cos(a)
    if (!angle) {
      // 正面是木門，上方開小窗，兩側屋簷掛燈籠。
      part('box', BARK, x * 1.2, .84, z * 1.2, .98, 1.6, .24, a)
      part('box', CEDAR, x * 1.31, .8, z * 1.31, .76, 1.44, .1, a)
      for (const h of [.4, 1.02]) part('box', BARK, x * 1.37, h, z * 1.37, .78, .07, .04, a)
      part('lightBox', LANTERN_GLOW, x * 1.37, 1.26, z * 1.37, .34, .3, .04, a)
      part('ball', BRASS, x * 1.39 + z * .26, .74, z * 1.39 - x * .26, .1, .1, .1)
      for (const offset of [-.5, .5]) {
        const lx = Math.sin(a + offset) * 1.68, lz = Math.cos(a + offset) * 1.68
        part('log', BARK, lx, 1.66, lz, .035, .34, .035)
        part('cone', BRASS, lx, 1.5, lz, .34, .18, .34)
        part('glow', LANTERN_GLOW, lx, 1.3, lz, .24, .32, .24)
      }
      continue
    }
    part('box', WOOD, x * 1.2, 1, z * 1.2, .8, 1.16, .23, a)
    part('lightBox', AMBER, x * 1.33, 1, z * 1.33, .6, .94, .05, a)
    part('box', BARK, x * 1.37, 1.12, z * 1.37, .66, .07, .05, a)
    part('box', HONEY, x * 1.33, .46, z * 1.33, .9, .11, .32, a)
    for (const offset of [-.26, 0, .26]) {
      part('ball', MOSS_LIGHT, x * 1.42 + z * offset, .55, z * 1.42 - x * offset, .24, .2, .24)
      part('ball', theme.blossom, x * 1.47 + z * offset, .65, z * 1.47 - x * offset, .13, .13, .13)
    }
  }
  part('log', theme.eaveShadow, 0, 1.8, 0, 3.64, .18, 3.64)
  const peak = blue ? 4.28 : 3.67
  // 層疊木瓦由簷口向屋頂收窄、逐層變亮。
  for (let tier = 0; tier < 6; tier++) {
    const size = 3.8 * Math.pow(1 - tier / 6, .86), low = 1.84 + tier * (peak - 2.3) / 6
    const height = (peak - low) * (tier < 5 ? .72 : 1)
    part('cone', theme.roofTiers[tier + 2], 0, low + height / 2, 0, size, height, size, tier * .39)
  }
  for (const a of [.5, 2.7, 4.4]) part('rock', a > 3 ? MOSS_LIGHT : MOSS_DARK, Math.sin(a) * 1.3, 2.28, Math.cos(a) * 1.3, .6, .2, .46, a)
  part('log', BRASS, 0, peak - .08, 0, .22, .32, .22)
  if (!blue) {
    part('box', theme.chimney, side * .96, 2.94, 0, .44, 1.04, .44)
    part('box', theme.chimneyCap, side * .96, 3.46, 0, .61, .17, .61)
  }
}
