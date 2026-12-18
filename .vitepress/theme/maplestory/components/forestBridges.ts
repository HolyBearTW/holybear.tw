import type { Put } from './forestScene'

const WOOD = [0x8b5036, 0x76422d, 0xa86b42, 0x6f5544, 0x965d3b]
const AGED = [0x664436, 0x573b30, 0x755543], MOSS = [0x3d7443, 0x4f8a45, 0x6ba34f]
const ROPE = 0xc9a36a, LASH = 0xb38a52, BARK = 0x543227, BRASS = 0xd99b43
const rand = (n: number) => Math.abs(Math.sin(n * 127.1 + 31.7) * 43758.5453) % 1
const pick = (a: number[], n: number) => a[Math.floor(rand(n) * a.length)]
const mainY = (x: number) => Math.cosh(x * 0.25) - 2.78
const sagY = (i: number) => mainY((i - 18) * 0.26) - Math.sin((i % 6) / 6 * Math.PI) * 0.085

// 橋端收在兩側巨樹外緣，避開左樹根貫穿與右樹切過梯口橋板，同時對齊繩梯與遠景樹屋。
const dx = 8.62, dz = -1.44
export const canopyPoint = (t: number): [number, number, number] => [-3.6 + dx * t, 5.21 - 0.4 * t - 0.75 * (1 - 4 * (t - 0.5) ** 2), -10.6 + dz * t]

const ldx = 8.78, ldz = -1.1
export const lowerPoint = (t: number): [number, number, number] => [-3.95 + ldx * t, -2.02 + 0.64 * t - 0.16 * (1 - 4 * (t - 0.5) ** 2), -10.5 + ldz * t]

/** 主林間懸索木板吊橋，與遠景高空樹冠步道及垂掛梯子。 */
export function addBridges(put: Put): void {
  const span = (c: number, r: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, h = Math.hypot(dx, dz)
    put('log', c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, r, Math.hypot(h, dy) + 0.03, r, -Math.atan2(h, dy), -Math.atan2(dz, dx))
  }
  const vine = (x: number, y: number, z: number, n: number, seed: number, s = 1) => {
    put('log', 0x2f5e3d, x, y - n * 0.11 * s, z, 0.028 * s, n * 0.22 * s, 0.028 * s)
    for (let k = 0; k < n; k++) { const sz = (0.21 - k * 0.018) * s; put('rock', pick(MOSS, seed + k * 3), x + Math.sin(k * 1.4 + seed) * 0.08 * s, y - k * 0.21 * s, z + Math.cos(k * 1.1 + seed) * 0.06 * s, sz, sz * 1.25, sz * 0.85, k + seed) }
  }
  const lantern = (x: number, y: number, z: number, armZ: number, sc = 1) => {
    const lz = z + armZ
    if (armZ) put('box', BARK, x, y, z + armZ / 2, 0.06 * sc, 0.06 * sc, Math.abs(armZ) + 0.06 * sc)
    for (const [sh, c, dy, w, h] of [['log', LASH, 0.11, 0.024, 0.2], ['cone', BRASS, 0.24, 0.29, 0.14], ['glow', 0xffdc7a, 0.4, 0.2, 0.26], ['log', BARK, 0.54, 0.18, 0.055]] as const)
      put(sh, c, x, y - dy * sc, lz, w * sc, h * sc, w * sc)
  }

  // 主吊橋：老化木板、下承重索、雙層垂弧護繩、圓木橫樑立柱與繩索綁紮
  for (let i = 0; i <= 36; i++) {
    const x = (i - 18) * 0.26, y = mainY(x), tilt = Math.atan(0.25 * Math.sinh(x * 0.25))
    put('box', pick(WOOD, i + 2), x, y + (rand(i + 19) - 0.5) * 0.025, 0.35 + (rand(i + 23) - 0.5) * 0.04, 0.215 + rand(i) * 0.024, 0.1 + rand(i + 7) * 0.03, 1.26 + (rand(i + 13) - 0.5) * 0.14, tilt + (rand(i + 29) - 0.5) * 0.04)
    if (i < 36 && i % 2 === 0) {
      const nx = (i - 16) * 0.26, ny = mainY(nx), sy0 = sagY(i), sy1 = sagY(i + 2)
      for (const s of [-1, 1]) {
        const z = 0.35 + s * 0.58
        span(BARK, 0.055, x, y - 0.09, 0.35 + s * 0.49, nx, ny - 0.09, 0.35 + s * 0.49)
        // 中間兩根橋柱之間是林道出入口，只留橋板下的承重索。
        if (i >= 12 && i < 24) continue
        span(ROPE, 0.058, x, sy0 + 0.72, z, nx, sy1 + 0.72, z)
        span(LASH, 0.036, x, sy0 + 0.36, z, nx, sy1 + 0.36, z)
      }
    }
    if (i % 6 === 3 && Math.abs(i-18) > 6) for (const s of [-1, 1]) span(ROPE, 0.028, x, y, 0.35 + s * 0.58, x, sagY(i) + 0.72, 0.35 + s * 0.58)
    if (i % 6 === 0 && i !== 18) {
      const end = i === 0 || i === 36
      put('log', pick(AGED, i), x, y - 0.14, 0.35, 0.175, 1.58, 0.175, 0, 0, Math.PI / 2)
      for (const s of [-1, 1]) {
        const z = 0.35 + s * 0.58, r = end ? 0.19 : 0.135, h = i === 0 ? 1.3 : end ? 1.12 : 1.05 + rand(i + s * 5) * 0.14
        put('log', pick(AGED, i + s * 9), x, y + h / 2 - 0.26, z, r, h, r, end ? (i ? -0.05 : 0.05) : 0, 0, s * 0.05)
        for (const ly of [y - 0.04, y + 0.7]) put('log', LASH, x, ly, z, r + 0.05, 0.075, r + 0.05, s * 0.16)
        if (end) {
          put('log', ROPE, x, y + 0.77, z, r + 0.045, 0.055, r + 0.045, -s * 0.18)
          if (i === 0) span(ROPE, 0.042, x, y + 0.72, z, x - 0.78, y - 0.06, z + s * 0.22)
        }
      }
    }
  }
  for (const [i, s] of [[0, 1], [12, -1], [24, -1], [30, -1]]) lantern((i - 18) * 0.26, mainY((i - 18) * 0.26) + (i === 0 ? 0.95 : 0.79), 0.35 + s * 0.58, s * 0.27)
  // 主橋中段垂掛青苔藤蔓與苔叢（兩端留白給樹葉纏繞）
  for (let k = 0; k < 8; k++) {
    const x = -2.35 + k * 0.67 + (rand(k + 41) - 0.5) * 0.16, s = k % 2 ? 1 : -1, z = 0.35 + s * (0.56 + rand(k + 5) * 0.14)
    // 林道口沒有護繩，藤蔓改從橋面垂下。
    vine(x, mainY(x) - (k % 3 === 0 || Math.abs(x) < 1.56 ? 0.08 : -0.34), z, 4 + (k % 3), k * 7)
    put('rock', pick(MOSS, k + 17), x, mainY(x) + (k % 2 ? 0.05 : -0.1), z, 0.26 + rand(k) * 0.14, 0.15, 0.24, k)
    if (Math.abs(x+.18) > 1.56) put('rock', pick(MOSS, k + 31), x + 0.18, mainY(x) + 0.66, 0.35 - s * 0.58, 0.2, 0.14, 0.18, k + 2)
  }

  // 遠景較細樹冠步道（橫跨中遠巨樹 [-5.2,-11] 與 [5.6,-12.5]）與垂掛木繩梯
  const len = Math.hypot(dx, dz), yaw = -Math.atan2(dz, dx), nx = -dz / len, nz = dx / len
  for (let k = 0; k <= 26; k++) {
    const t = k / 26, [bx, by, bz] = canopyPoint(t), tilt = Math.atan((-0.4 + 6 * (t - 0.5)) / len)
    put('box', pick(WOOD, k + 70), bx, by, bz, 0.3, 0.085, (k < 3 ? 0.58 + k * 0.02 : 0.66) + (rand(k + 80) - 0.5) * 0.08, tilt, yaw)
    if (k < 26 && k % 2 === 0) {
      const [rx, ry, rz] = canopyPoint((k + 2) / 26)
      for (const s of [-1, 1]) {
        // 左右梯口只斷開前側護繩，板下承重索保持連續。
        if (s !== 1 || (k !== 4 && k !== 20)) span(ROPE, 0.044, bx + nx * s * 0.33, by + 0.54, bz + nz * s * 0.33, rx + nx * s * 0.33, ry + 0.54, rz + nz * s * 0.33)
        span(BARK, 0.085, bx + nx * s * 0.24, by - 0.07, bz + nz * s * 0.24, rx + nx * s * 0.24, ry - 0.07, rz + nz * s * 0.24)
      }
    }
    if (k % 4 === 0 || k === 6 || k === 22 || k === 26) {
      for (const s of k === 6 || k === 22 ? [1] : [-1, 1]) {
        const px = bx + nx * s * 0.33, pz = bz + nz * s * 0.33, tall = s === 1 && (k === 4 || k === 6)
        put('log', AGED[0], px, by + (tall ? 0.56 : 0.22), pz, 0.1, tall ? 1.52 : 0.84, 0.1)
        put('log', LASH, px, by + 0.52, pz, 0.14, 0.06, 0.14)
        if (tall) {
          put('log', LASH, px, by + 1.05, pz, 0.14, 0.06, 0.14)
          put('log', LASH, px, by + 1.24, pz, 0.13, 0.05, 0.13)
        }
      }
      if (k === 0 || k === 26) span(AGED[1], 0.15, bx, by - 0.1, bz, bx + (k ? 0.5 : -0.5), by - 1.1, bz)
    }
  }
  for (const k of [0, 1, 3, 4]) {
    const [vx, vy, vz] = canopyPoint(0.18 + k * 0.16), s = k % 2 ? 1 : -1
    vine(vx + nx * s * 0.31, vy - 0.14, vz + nz * s * 0.31, 3, k + 90, 0.9)
  }
  const [lx, ly, lz] = canopyPoint(0.54), [tx, ty, tz] = canopyPoint(0.8), lx0 = tx + nx * 0.37, lz0 = tz + nz * 0.37
  lantern(lx + nx * 0.37, ly + 0.58, lz + nz * 0.37, 0, 0.88)
  const [kx, ky, kz] = canopyPoint(22 / 26)
  lantern(kx + nx * 0.33, ky + 0.56, kz + nz * 0.33, 0, 0.78)
  // 橫橋抬高六階，繩梯下端仍接在原本的下層棧道。
  const ladderBase = ty - 5.96
  for (const s of [-1, 1]) span(ROPE, 0.046, lx0 + dx / len * s * 0.28, ty + 0.5, lz0 + dz / len * s * 0.28, lx0 + dx / len * s * 0.28, ladderBase, lz0 + dz / len * s * 0.28)
  // 兩側橋柱間的細橫木承掛雙繩，與最上階同高，不擋上梯視線。
  const [ax, , az] = canopyPoint(20 / 26), [bx, , bz] = canopyPoint(22 / 26)
  span(AGED[0], 0.06, ax + nx * 0.35, ty + 0.24, az + nz * 0.35, bx + nx * 0.35, ty + 0.24, bz + nz * 0.35)
  for (let r = 0; r < 20; r++) {
    const ry = ty + 0.24 - r * 0.31
    put('box', pick(WOOD, r + 110), lx0, ry, lz0, 0.64, 0.065, 0.07, (rand(r + 120) - 0.5) * 0.06, yaw)
    if (r % 3 === 0) for (const s of [-1, 1]) put('log', LASH, lx0 + dx / len * s * 0.28, ry, lz0 + dz / len * s * 0.28, 0.075, 0.055, 0.075)
  }
  // 左端森林繩梯：從橫橋 k=4..6 中央直連下層棧道，讓上下層構成雙向立體環路。
  const [tlx, tly, tlz] = canopyPoint(5 / 26), lxL = tlx + nx * 0.37, lzL = tlz + nz * 0.37
  const ladderBaseL = lowerPoint(0.232)[1] + 0.025
  const [alx, aly, alz] = canopyPoint(4 / 26), [blx, bly, blz] = canopyPoint(6 / 26)
  // k=4 加橫跨前後柱雙層護繩封尾，並在後側橋尾略添小苔岩，避免左端看起來像撞樹死路。
  span(ROPE, 0.044, alx - nx * 0.33, aly + 0.54, alz - nz * 0.33, alx + nx * 0.33, aly + 0.54, alz + nz * 0.33)
  span(LASH, 0.036, alx - nx * 0.33, aly + 0.3, alz - nz * 0.33, alx + nx * 0.33, aly + 0.3, alz + nz * 0.33)
  for (const s of [-1, 1]) put('log', LASH, alx + nx * s * 0.33, aly + 0.3, alz + nz * s * 0.33, 0.13, 0.05, 0.13)
  for (const [k, off, w, h, d] of [[1, -0.08, 0.34, 0.22, 0.28], [2, 0.1, 0.26, 0.16, 0.22]] as const) {
    const [mx, my, mz] = canopyPoint(k / 26)
    put('rock', pick(MOSS, k + 84), mx + nx * off, my + h * 0.55, mz + nz * off, w, h, d, k + 5)
  }
  lantern(alx + nx * 0.33, aly + 1.24, alz + nz * 0.33, 0.24, 0.8)
  for (const s of [-1, 1]) {
    const rx = lxL + dx / len * s * 0.28, rz = lzL + dz / len * s * 0.28
    const [px, py, pz] = s < 0 ? [alx + nx * 0.33, aly, alz + nz * 0.33] : [blx + nx * 0.33, bly, blz + nz * 0.33]
    span(ROPE, 0.046, rx, tly + 1.05, rz, rx, ladderBaseL, rz)
    put('log', LASH, rx, tly + 1.05, rz, 0.085, 0.055, 0.085)
    span(LASH, 0.036, rx, tly + 1.05, rz, px, py + 1.05, pz)
    put('log', LASH, rx, tly + 0.54, rz, 0.095, 0.065, 0.095)
    span(LASH, 0.032, rx, tly + 0.54, rz, px, py + 0.52, pz)
  }
  span(AGED[0], 0.06, alx + nx * 0.35, tly + 0.24, alz + nz * 0.35, blx + nx * 0.35, tly + 0.24, blz + nz * 0.35)
  for (let r = 0; r < 22; r++) {
    const ry = tly + 0.24 - r * 0.312
    put('box', pick(WOOD, r + 132), lxL, ry, lzL, 0.64, 0.065, 0.07, (rand(r + 142) - 0.5) * 0.06, yaw)
    if (r % 3 === 0) for (const s of [-1, 1]) put('log', LASH, lxL + dx / len * s * 0.28, ry, lzL + dz / len * s * 0.28, 0.075, 0.055, 0.075)
  }

  // 下層青苔圓木棧道（承接中遠景繩梯底部，並以圓木平台與斜撐銜接左右巨樹）
  const llen = Math.hypot(ldx, ldz), lyaw = -Math.atan2(ldz, ldx), lnx = -ldz / llen, lnz = ldx / llen
  for (let k = 0; k < 40; k++) {
    const t = k / 39, [px, py, pz] = lowerPoint(t), dia = 0.23 + rand(k + 140) * 0.045
    put('log', pick(k % 5 === 0 ? WOOD : AGED, k + 150), px, py + (rand(k + 160) - 0.5) * 0.028, pz, dia, 1.14 + (rand(k + 170) - 0.5) * 0.14, dia, (rand(k + 180) - 0.5) * 0.05, lyaw, Math.PI / 2)
    if (k < 39 && k % 8 === 0) {
      const [qx, qy, qz] = lowerPoint(Math.min(1, (k + 8) / 39))
      for (const s of [-1, 1]) span(BARK, 0.14, px + lnx * s * 0.36, py - 0.14, pz + lnz * s * 0.36, qx + lnx * s * 0.36, qy - 0.14, qz + lnz * s * 0.36)
    }
    if (k % 4 === 1) {
      const s = k % 8 === 5 ? 1 : -1, off = 0.34 + rand(k + 195) * 0.16
      put('rock', pick(MOSS, k + 190), px + lnx * s * off, py + 0.1, pz + lnz * s * off, 0.3 + rand(k + 200) * 0.2, 0.16 + rand(k + 205) * 0.08, 0.28, k + 3)
      if (s > 0) vine(px + lnx * 0.52, py - 0.04, pz + lnz * 0.52, 3 + (k % 3), k + 210, 0.85)
    }
  }
  for (const s of [-1, 1]) {
    put('log', AGED[0], lx0 + dx / len * s * 0.28, ladderBase + .08, lz0 + dz / len * s * 0.28, 0.11, 0.42, 0.11)
    put('log', LASH, lx0 + dx / len * s * 0.28, ladderBase + .2, lz0 + dz / len * s * 0.28, 0.14, 0.07, 0.14)
    put('log', AGED[0], lxL + dx / len * s * 0.28, ladderBaseL + .08, lzL + dz / len * s * 0.28, 0.11, 0.42, 0.11)
    put('log', LASH, lxL + dx / len * s * 0.28, ladderBaseL + .2, lzL + dz / len * s * 0.28, 0.14, 0.07, 0.14)
  }
  // 下層棧道左繩梯旁補細短木柱與暖黃小提燈，避開 lowerPoint(0.165) 站點與下梯視線。
  const postLx = lxL - dx / len * 0.4 - nx * 0.68, postLz = lzL - dz / len * 0.4 - nz * 0.68
  put('log', AGED[0], postLx, ladderBaseL + 0.34, postLz, 0.085, 0.88, 0.085)
  put('log', LASH, postLx, ladderBaseL + 0.7, postLz, 0.115, 0.05, 0.115)
  lantern(postLx, ladderBaseL + 0.74, postLz, -0.12, 0.72)
  for (const [px, py, pz, tx0, tz0, w] of [[-5.05, -2.02, -10.55, -5.2, -11, 2.05], [5.25, -1.38, -11.75, 5.6, -12.5, 2.2]] as const) {
    put('log', AGED[1], px, py - 0.09, pz, w, 0.26, w * 0.92)
    put('log', AGED[0], px, py + 0.03, pz, w * 0.94, 0.1, w * 0.86)
    for (const s of [-1, 1]) {
      span(BARK, 0.17, px + s * 0.52, py - 0.18, pz + 0.48, tx0 + s * 0.24, py - 1.28, tz0 + 0.2)
      put('log', AGED[2], px + s * 0.68, py + 0.22, pz + 0.62, 0.12, 0.62, 0.12)
      put('log', LASH, px + s * 0.68, py + 0.36, pz + 0.62, 0.15, 0.06, 0.15)
      put('rock', pick(MOSS, Math.round(px * 10) + s * 7), px + s * 0.64, py + 0.12, pz + 0.52, 0.44, 0.2, 0.38, s)
    }
  }
}
