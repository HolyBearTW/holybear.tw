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
  gapAngle: number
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
  gapAngle: 1.18,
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
  gapAngle: 0.62,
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

  const world = (x: number, y: number, z: number): [number, number, number] => [
    cx + x * scale,
    cy + y * scale,
    cz + z * scale,
  ]

  // 支撐每個陽台的斜樑，固定在同側的樹幹。
  const trunkAnchorY = cy - 1.55 * scale
  for (const [bx, bz, tx, tz] of [
    [-0.95, -0.35, 7.15, -2.15],
    [0.0, -0.85, 7.55, -2.25],
    [0.95, -0.35, 7.95, -2.1],
  ] as const) {
    const [wx0, wy0, wz0] = world(bx, -0.22, bz)
    putSegment(put, BARK, wx0, wy0, wz0, cx < 0 ? -tx - .4 : tx, trunkAnchorY, cx < 0 ? tz - 1.1 : tz, 0.24 * scale)
  }
  for (const side of [-1, 1]) {
    part('log', WOOD, side * 0.96, -0.68, 0.35, 0.2, 1.38, 0.2, -side * 0.78)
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
    if (Math.abs(a - theme.gapAngle) < 0.22) continue
    postAngles.push(a)
    const s = Math.sin(a)
    const c = Math.cos(a)
    const isMajor = Math.abs(i) % 3 === 0
    part('log', isMajor ? BARK : WOOD, s * 1.82, 0.36, c * 1.82, isMajor ? 0.095 : 0.072, 0.64, isMajor ? 0.095 : 0.072)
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
  part('box', theme.roofTiers[4], ms * 1.36 + mc * 0.17, 3.21, mc * 1.36 - ms * 0.17, 0.44, 0.09, 0.64, -0.52, ma)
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

  // 12. 左右寬屋簷下吊掛燈籠
  for (const side of [-1, 1]) {
    const la = da + side * 1.22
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

/** 森林右側的雙層童話樹屋村落；後方巨大扭曲樹幹與樹冠由主場景另行配置。 */
export function addVillage(put: Put): void {
  // 保持原有兩座樹屋的精準座標與縮放比例：下層寶石藍主屋、上層暖石榴紅樹屋
  // 左側樹幹的木棧道銜接吊橋，繩梯通往上方的樹屋。
  buildHouse(put, -6.05, 2.02, -1.02, .72, BLUE_HOUSE, false)
  buildHouse(put, -8.12, -.76, -.48, .84, GARNET_HOUSE, false)
  for (let i=0; i<15; i++) {
    put('log', i%2 ? WOOD : CEDAR, -7.53+i*.2, -.8, .35, .21, 1.45, .21, 0, 0, Math.PI/2)
  }
  addLadder(put,-5.62,-.73,.96,-5.62,2.06,.32,.55,10,true,0)
  addLadder(put,-7.84,2.1,-.4,-7.84,5.23,-2.23,.51,12,true,0)
  buildHouse(put, 6.03, -0.64, 0, 1, BLUE_HOUSE, true)
  buildHouse(put, 8.34, 2.34, -0.56, 0.82, GARNET_HOUSE, false)

  // 下層主屋右側外伸迷你登梯木露台（三根橫木並排向外延伸）
  for (let i = 0; i < 3; i++) {
    put('log', i % 2 === 0 ? HONEY : CEDAR, 7.86, -0.66, 0.72 + i * 0.15, 0.15, 0.76, 0.15, Math.PI / 2, 0)
  }
  putSegment(put, WOOD, 7.45, -1.22, 0.72, 8.12, -0.7, 0.87, 0.14)

  // 梯子 1：下層草丘通往主屋右前陽台的登屋短木梯
  addLadder(put, 6.89, -2.18, 2.2, 6.8, -0.62, 1.72, 0.54, 6, false, -0.15)

  // 梯子 2：下層主屋右露台斜連上層石榴紅屋前右陽台的空中木梯
  addLadder(put, 7.98, -0.62, 0.94, 9.14, 2.36, 0.68, 0.5, 10, false, 0.28)

  // 梯子 3：上層樹屋右側垂掛而下的長森林繩梯
  addLadder(put, 9.74, -1.5, -0.02, 9.74, 2.32, -0.02, 0.48, 12, true, -0.22)

  // 上層陽台底緣自然垂掛的兩條翠綠小青藤與暖色小花
  for (const [vx, vy, vz, count] of [
    [7.52, 2.15, 0.56, 5],
    [9.46, 2.15, 0.42, 5],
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
