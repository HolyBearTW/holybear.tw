import type { TrailDetails } from './forestVillage'
import {
  BoxGeometry, Mesh, MeshStandardMaterial, Object3D, RepeatWrapping, InstancedMesh, LatheGeometry, Vector2,
  SRGBColorSpace, TextureLoader, TorusGeometry, type Material, type Texture,
} from 'three'
import type { Put } from './forestScene'
import bridgeWoodUrl from '../assets/bridge-wood.webp?url'
import bridgeCapUrl from '../assets/treehouse-cap.webp?url'
import gillUrl from '../assets/atlas3-gill.webp?url'
import barkUrl from '../assets/trees-bark.webp?url'
import { treeSupport } from './forestTreeSupport'
import bridgeRopeUrl from '../assets/bridge-rope.webp?url'

/**
 * 北側吊橋＋遠景雙層棧道＋六棟遠處蘑菇樹屋（概念圖先行重建）。
 * 設計：白天魔法森林（不偏黃）、主吊橋木板／垂弧繩欄／菇帽柱頭／兩側樹幹錨座、
 * 遠景棧道以支柱塔連通上下層並落地谷底樹冠、樹屋真窗洞＋透明玻璃＋室內陳設。
 * 步行座標／高度／繩梯缺口完全沿用舊版（canopyPoint / lowerPoint 不變），
 * 只換幾何與材質，方向鍵上下橋行為不受影響。
 * 材質：生圖貼圖 bridge-wood/trees-bark/rope、treehouse-cap、atlas3-gill（主角細節）＋ PBR 生圖材質分組（量體）。
 */
export type BridgeTagFn = (
  group: 'roof' | 'timber' | 'metal' | 'plaster' | 'brick' | 'wood' | 'stone' | 'plank' | 'foliage' | 'mushroom' | 'fabric' | 'smoke' | 'emissive'
) => Put

const WOOD = [0x9a6238, 0x855231, 0xb57a45, 0x7d5a40, 0xa86b42]
const AGED = [0x664436, 0x573b30, 0x755543], MOSS = [0x3d7443, 0x4f8a45, 0x6ba34f]
const ROPE = 0xc9a36a, LASH = 0xb38a52, BARK = 0x543227, BRASS = 0xd99b43
const CREAM = 0xf2e3c2, CAP_RED = 0xc23b2e
const rand = (n: number) => Math.abs(Math.sin(n * 127.1 + 31.7) * 43758.5453) % 1
const pick = (a: number[], n: number) => a[Math.floor(rand(n) * a.length)]
const mainY = (x: number) => Math.cosh(x * 0.25) - 2.78
const sagY = (i: number) => mainY((i - 18) * 0.26) - Math.sin((i % 6) / 6 * Math.PI) * 0.085

// 橋端收在兩側巨樹外緣，避開左樹根貫穿與右樹切過梯口橋板，同時對齊繩梯與遠景樹屋。
const dx = 8.62, dz = -1.44
export const canopyPoint = (t: number): [number, number, number] => [-3.6 + dx * t, 5.21 - 0.4 * t - 0.75 * (1 - 4 * (t - 0.5) ** 2), -10.6 + dz * t]

const ldx = 8.78, ldz = -1.1
export const lowerPoint = (t: number): [number, number, number] => [-3.95 + ldx * t, -2.02 + 0.64 * t - 0.16 * (1 - 4 * (t - 0.5) ** 2), -10.5 + ldz * t]

type Span = (c: number, r: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => void
const makeSpan = (put: Put): Span => (c, r, x0, y0, z0, x1, y1, z1) => {
  const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0, h = Math.hypot(sx, sz)
  put('log', c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, r, Math.hypot(h, sy) + 0.03, r, -Math.atan2(h, sy), -Math.atan2(sz, sx))
}

/** 主林間懸索木板吊橋，與遠景高空樹冠步道及垂掛梯子。 */
export function addBridges(put: Put, tag?: BridgeTagFn, parent?: Object3D) {
  const plank = tag ? tag('plank') : put
  const timber = tag ? tag('timber') : put
  const wood = tag ? tag('wood') : put
  const foliage = tag ? tag('foliage') : put
  const mush = tag ? tag('mushroom') : put
  const metal = tag ? tag('metal') : put
  const span = makeSpan(timber)
  const ropeSpan = makeSpan(put)

  // 生圖貼圖主角細節：橋端菇帽柱頭、樹幹錨座、繩環。無 parent 時退回 instanced 版本。
  const hero = parent ? (() => {
    const loader = new TextureLoader()
    const load = (url: string, rx = 1, ry = 1) => {
      const tex: Texture = loader.load(url)
      tex.colorSpace = SRGBColorSpace
      tex.anisotropy = 4
      tex.wrapS = tex.wrapT = RepeatWrapping
      tex.repeat.set(rx, ry)
      return tex
    }
    const mats = {
      wood: new MeshStandardMaterial({ map: load(bridgeWoodUrl, 1, 1), roughness: .82 }),
      cap: new MeshStandardMaterial({ map: load(bridgeCapUrl, 2, .64), color: 0xffdbb1, roughness: .74 }),
      gill: new MeshStandardMaterial({ map: load(gillUrl, 2, .54), roughness: .89 }),
      bark: new MeshStandardMaterial({ map: load(barkUrl, 1, 1), roughness: .95 }),
      rope: new MeshStandardMaterial({ map: load(bridgeRopeUrl, 3, 1), roughness: .92 }),
    }
    const parts: Mesh[] = []
    const add = (geo: BoxGeometry | TorusGeometry | ReturnType<typeof treeSupport>, mat: Material,
      x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const mesh = new Mesh(geo, mat)
      mesh.position.set(x, y, z)
      mesh.rotation.set(rx, ry, rz)
      mesh.castShadow = mesh.receiveShadow = true
      parts.push(mesh)
      parent.add(mesh)
      return mesh
    }
    return { mats, add, parts }
  })() : null

  const vine = (x: number, y: number, z: number, n: number, seed: number, s = 1) => {
    put('log', 0x2f5e3d, x, y - n * 0.11 * s, z, 0.028 * s, n * 0.22 * s, 0.028 * s)
    for (let k = 0; k < n; k++) { const sz = (0.21 - k * 0.018) * s; foliage('rock', pick(MOSS, seed + k * 3), x + Math.sin(k * 1.4 + seed) * 0.08 * s, y - k * 0.21 * s, z + Math.cos(k * 1.1 + seed) * 0.06 * s, sz, sz * 1.25, sz * 0.85, k + seed) }
  }
  const lantern = (x: number, y: number, z: number, armZ: number, sc = 1) => {
    const lz = z + armZ
    if (armZ) timber('box', BARK, x, y, z + armZ / 2, 0.06 * sc, 0.06 * sc, Math.abs(armZ) + 0.06 * sc)
    put('log', LASH, x, y - 0.11 * sc, lz, 0.024 * sc, 0.2 * sc, 0.024 * sc)
    metal('cone', BRASS, x, y - 0.24 * sc, lz, 0.29 * sc, 0.14 * sc, 0.29 * sc)
    put('glow', 0xffdc7a, x, y - 0.4 * sc, lz, 0.2 * sc, 0.26 * sc, 0.2 * sc)
    timber('log', BARK, x, y - 0.54 * sc, lz, 0.18 * sc, 0.055 * sc, 0.18 * sc)
  }
  // 共用兩組旋轉曲面。菇褶從柱心一路包到外唇，菇皮沿同一圈頂點上收。
  const finials: Object3D[] = []
  const capTop = (x: number, y: number, z: number, r: number) => {
    timber('log', CREAM, x, y + r * .28, z, r * .86, r * .74, r * .86)
    if (!hero) {
      mush('ball', CAP_RED, x, y + r * .94, z, r * 2.3, r * 1.44, r * 2.3)
      return
    }
    const pose = new Object3D()
    pose.position.set(x, y, z)
    pose.rotation.set((rand(x + z) - .5) * .15, rand(x - z) * 6.28, (rand(x * 3 + z) - .5) * .18)
    pose.scale.setScalar(r * (.93 + .09 * rand(x + z * 7)))
    pose.updateMatrix()
    finials.push(pose)
  }

  // ── 主吊橋：逐塊木板（生圖木紋 PBR）、板下雙縱樑、雙層垂弧護繩＋斜吊繩 ──
  for (let i = 0; i <= 33; i++) {
    const x = (i - 18) * 0.26, y = mainY(x), tilt = Math.atan(0.25 * Math.sinh(x * 0.25))
    plank('plank', pick(WOOD, i + 2), x, y + (rand(i + 19) - 0.5) * 0.02, 0.35 + (rand(i + 23) - 0.5) * 0.03, 0.225 + rand(i) * 0.02, 0.1 + rand(i + 7) * 0.025, 1.3 + (rand(i + 13) - 0.5) * 0.1, tilt + (rand(i + 29) - 0.5) * 0.03)
    if (i < 32 && i % 2 === 0) {
      const nx = (i - 16) * 0.26, ny = mainY(nx), sy0 = sagY(i), sy1 = sagY(i + 2)
      for (const s of [-1, 1]) {
        const z = 0.35 + s * 0.58
        span(BARK, 0.1, x, y - 0.13, 0.35 + s * 0.47, nx, ny - 0.13, 0.35 + s * 0.47)
        // 中間兩根橋柱之間是林道出入口，只留橋板下的承重樑。
        if (i >= 12 && i < 24) continue
        ropeSpan(ROPE, 0.062, x, sy0 + 0.74, z, nx, sy1 + 0.74, z)
        ropeSpan(LASH, 0.04, x, sy0 + 0.38, z, nx, sy1 + 0.38, z)
        // 斜吊繩：上欄中點 V 形連回橋面（概念圖的三角吊索）。
        const mx = (x + nx) / 2, my = (sy0 + sy1) / 2
        ropeSpan(ROPE, 0.026, mx, my + 0.74, z, x + 0.06, y + 0.02, z)
        ropeSpan(ROPE, 0.026, mx, my + 0.74, z, nx - 0.06, ny + 0.02, z)
      }
    }
    if ((i % 6 === 0 && i !== 18 && i !== 30) || i === 32) {
      const end = i === 0 || i === 32
      timber('log', pick(AGED, i), x, y - 0.16, 0.35, 0.19, 1.62, 0.19, 0, 0, Math.PI / 2)
      for (const s of [-1, 1]) {
        const z = 0.35 + s * 0.58, r = end ? 0.21 : 0.145, h = end ? 1.24 : 1.08 + rand(i + s * 5) * 0.12
        wood('log', pick(AGED, i + s * 9), x, y + h / 2 - 0.28, z, r, h, r, end ? (i ? -0.04 : 0.04) : 0, 0, s * 0.04)
        for (const ly of [y - 0.04, y + 0.72]) put('log', LASH, x, ly, z, r + 0.055, 0.08, r + 0.055, s * 0.16)
        capTop(x, y + h - 0.3, z, r)
        if (end && hero) hero.add(new TorusGeometry(r + 0.045, 0.038, 8, 20), hero.mats.rope, x, y + 0.6, z, Math.PI / 2)
      }
    }
  }
  // 橋端樹幹錨座：兩側分岔樹幹（不擋中央步道／左側圓木道／右側短階），繩索由柱頭斜拉錨定。
  for (const endX of [-4.68, 3.64]) {
    const ey = mainY(endX), out = Math.sign(endX)
    for (const s of [-1, 1]) {
      const ax = endX + out * 0.18, az = 0.35 + s * 0.98
      if (hero) {
        for (const fork of [false, true]) {
          const trunk = treeSupport(12, .41, out, s * (1 + out * .45), fork)
          hero.add(trunk, hero.mats.bark, ax, ey + .14, az)
        }
        hero.add(new BoxGeometry(.92, .16, .8), hero.mats.wood, ax, ey + .2, az)
      } else {
        timber('log', BARK, ax, ey - 5.86, az, .78, 12, .78)
        plank('plank', WOOD[0], ax, ey + .2, az, .92, .16, .8)
      }
      foliage('rock', pick(MOSS, Math.round(endX * 10) + s), ax - out * 0.3, ey + 0.3, az + s * 0.18, 0.4, 0.18, 0.34, s * 2)
      ropeSpan(ROPE, 0.045, endX, ey + 0.78, 0.35 + s * 0.58, ax, ey + 0.3, az)
      ropeSpan(LASH, 0.034, endX, ey + 0.4, 0.35 + s * 0.58, ax, ey + 0.26, az)
      metal('log', BRASS, ax, ey + 0.32, az, 0.11, 0.1, 0.11)
    }
  }
  for (const [i, s] of [[0, 1], [12, -1], [24, -1], [30, -1]]) lantern((i - 18) * 0.26, mainY((i - 18) * 0.26) + (i === 0 ? 0.95 : 0.79), 0.35 + s * 0.58, s * 0.27)
  // 主橋垂掛藤蔓：只掛板下外緣，不侵入步行面與護繩內側（草／苔排除區）。
  for (let k = 0; k < 8; k++) {
    const x = -2.35 + k * 0.67 + (rand(k + 41) - 0.5) * 0.16, s = k % 2 ? 1 : -1, z = 0.35 + s * 0.72
    vine(x, mainY(x) - 0.1, z, 4 + (k % 3), k * 7)
  }

  // ── 遠景樹冠步道（canopy）：加寬木板、雙層護繩、菇帽柱、支柱塔連下層 ──
  const len = Math.hypot(dx, dz), yaw = -Math.atan2(dz, dx), nx = -dz / len, nz = dx / len
  for (let k = 0; k <= 26; k++) {
    const t = k / 26, [bx, by, bz] = canopyPoint(t), tilt = Math.atan((-0.4 + 6 * (t - 0.5)) / len)
    plank('plank', pick(WOOD, k + 70), bx, by, bz, 0.31, 0.09, 0.82 + (rand(k + 80) - 0.5) * 0.06, tilt, yaw)
    if (k < 26 && k % 2 === 0) {
      const [rx, ry, rz] = canopyPoint((k + 2) / 26)
      for (const s of [-1, 1]) {
        // 左右梯口只斷開前側護繩，板下承重樑保持連續。
        if (s !== 1 || (k !== 4 && k !== 20)) {
          ropeSpan(ROPE, 0.048, bx + nx * s * 0.38, by + 0.58, bz + nz * s * 0.38, rx + nx * s * 0.38, ry + 0.58, rz + nz * s * 0.38)
          ropeSpan(LASH, 0.034, bx + nx * s * 0.38, by + 0.3, bz + nz * s * 0.38, rx + nx * s * 0.38, ry + 0.3, rz + nz * s * 0.38)
        }
        span(BARK, 0.11, bx + nx * s * 0.3, by - 0.1, bz + nz * s * 0.3, rx + nx * s * 0.3, ry - 0.1, rz + nz * s * 0.3)
      }
    }
    if (k % 4 === 0 || k === 6 || k === 22 || k === 26) {
      for (const s of k === 6 || k === 22 ? [1] : [-1, 1]) {
        const px = bx + nx * s * 0.38, pz = bz + nz * s * 0.38, tall = s === 1 && (k === 4 || k === 6)
        wood('log', AGED[0], px, by + (tall ? 0.56 : 0.24), pz, 0.11, tall ? 1.52 : 0.88, 0.11)
        put('log', LASH, px, by + 0.56, pz, 0.15, 0.06, 0.15)
        if (tall) {
          put('log', LASH, px, by + 1.05, pz, 0.15, 0.06, 0.15)
          put('log', LASH, px, by + 1.24, pz, 0.14, 0.05, 0.14)
        } else if (k % 8 === 0) capTop(px, by + 0.66, pz, 0.1)
      }
      // 端部斜撐落到遠景樹屋平台底盤（舊版端點停在半空、距樹幹約 0.8m）。
      if (k === 0 || k === 26) span(AGED[1], 0.17, bx, by - 0.12, bz, bx + (k ? 0.73 : -0.7), 2.72, bz + (k ? -0.06 : -0.05))
    }
  }
  // 支柱塔：後緣立柱由樹冠步道直落下層棧道後緣，前緣斜撐回柱身——不再懸空。
  for (const t of [0.14, 0.38, 0.62, 0.86]) {
    const [cx, cy, cz] = canopyPoint(t)
    const lt = Math.min(1, Math.max(0, (cx + 3.95) / ldx))
    const [lx2, ly2, lz2] = lowerPoint(lt)
    const topX = cx - nx * 0.38, topZ = cz - nz * 0.38
    const botX = lx2 - nx * 0.52, botZ = lz2 - nz * 0.52
    span(AGED[1], 0.2, topX, cy - 0.08, topZ, botX, ly2 - 0.1, botZ)
    span(AGED[0], 0.12, cx + nx * 0.38, cy - 0.1, cz + nz * 0.38, (topX + botX) / 2, (cy + ly2) / 2, (topZ + botZ) / 2)
    put('log', LASH, topX, cy - 0.22, topZ, 0.26, 0.09, 0.26)
    put('log', LASH, botX, ly2 + 0.12, botZ, 0.26, 0.09, 0.26)
  }
  for (const k of [0, 1, 3, 4]) {
    const [vx, vy, vz] = canopyPoint(0.18 + k * 0.16), s = k % 2 ? 1 : -1
    vine(vx + nx * s * 0.44, vy - 0.14, vz + nz * s * 0.44, 3, k + 90, 0.9)
  }
  const [lx, ly, lz] = canopyPoint(0.54), [tx, ty, tz] = canopyPoint(0.8), lx0 = tx + nx * 0.42, lz0 = tz + nz * 0.42
  lantern(lx + nx * 0.42, ly + 0.62, lz + nz * 0.42, 0, 0.88)
  const [kx, ky, kz] = canopyPoint(22 / 26)
  lantern(kx + nx * 0.38, ky + 0.6, kz + nz * 0.38, 0, 0.78)
  // 右繩梯：橫橋抬高六階，繩梯下端仍接在原本的下層棧道（座標沿用）。
  const ladderBase = ty - 5.96
  for (const s of [-1, 1]) ropeSpan(ROPE, 0.046, lx0 + dx / len * s * 0.28, ty + 0.5, lz0 + dz / len * s * 0.28, lx0 + dx / len * s * 0.28, ladderBase, lz0 + dz / len * s * 0.28)
  const [ax, , az] = canopyPoint(20 / 26), [bx2, , bz2] = canopyPoint(22 / 26)
  span(AGED[0], 0.06, ax + nx * 0.4, ty + 0.24, az + nz * 0.4, bx2 + nx * 0.4, ty + 0.24, bz2 + nz * 0.4)
  for (let r = 0; r < 20; r++) {
    const ry = ty + 0.24 - r * 0.31
    plank('plank', pick(WOOD, r + 110), lx0, ry, lz0, 0.64, 0.065, 0.08, (rand(r + 120) - 0.5) * 0.06, yaw)
    if (r % 3 === 0) for (const s of [-1, 1]) put('log', LASH, lx0 + dx / len * s * 0.28, ry, lz0 + dz / len * s * 0.28, 0.075, 0.055, 0.075)
  }
  // 左端森林繩梯：從橫橋 k=4..6 中央直連下層棧道，讓上下層構成雙向立體環路。
  const [tlx, tly, tlz] = canopyPoint(5 / 26), lxL = tlx + nx * 0.42, lzL = tlz + nz * 0.42
  const ladderBaseL = lowerPoint(0.232)[1] + 0.025
  const [alx, aly, alz] = canopyPoint(4 / 26), [blx, bly, blz] = canopyPoint(6 / 26)
  ropeSpan(ROPE, 0.044, alx - nx * 0.38, aly + 0.58, alz - nz * 0.38, alx + nx * 0.38, aly + 0.58, alz + nz * 0.38)
  ropeSpan(LASH, 0.036, alx - nx * 0.38, aly + 0.3, alz - nz * 0.38, alx + nx * 0.38, aly + 0.3, alz + nz * 0.38)
  for (const s of [-1, 1]) put('log', LASH, alx + nx * s * 0.38, aly + 0.3, alz + nz * s * 0.38, 0.14, 0.05, 0.14)
  lantern(alx + nx * 0.38, aly + 1.24, alz + nz * 0.38, 0.24, 0.8)
  for (const s of [-1, 1]) {
    const rx = lxL + dx / len * s * 0.28, rz = lzL + dz / len * s * 0.28
    const [px, py, pz] = s < 0 ? [alx + nx * 0.38, aly, alz + nz * 0.38] : [blx + nx * 0.38, bly, blz + nz * 0.38]
    ropeSpan(ROPE, 0.046, rx, tly + 1.05, rz, rx, ladderBaseL, rz)
    put('log', LASH, rx, tly + 1.05, rz, 0.085, 0.055, 0.085)
    ropeSpan(LASH, 0.036, rx, tly + 1.05, rz, px, py + 1.05, pz)
    put('log', LASH, rx, tly + 0.58, rz, 0.095, 0.065, 0.095)
    ropeSpan(LASH, 0.032, rx, tly + 0.58, rz, px, py + 0.56, pz)
  }
  span(AGED[0], 0.06, alx + nx * 0.4, tly + 0.24, alz + nz * 0.4, blx + nx * 0.4, tly + 0.24, blz + nz * 0.4)
  for (let r = 0; r < 22; r++) {
    const ry = tly + 0.24 - r * 0.312
    plank('plank', pick(WOOD, r + 132), lxL, ry, lzL, 0.64, 0.065, 0.08, (rand(r + 142) - 0.5) * 0.06, yaw)
    if (r % 3 === 0) for (const s of [-1, 1]) put('log', LASH, lxL + dx / len * s * 0.28, ry, lzL + dz / len * s * 0.28, 0.075, 0.055, 0.075)
  }

  // ── 下層棧道：圓木基座＋平木板面、雙層護繩（梯口留缺）、支柱落地谷底樹冠 ──
  const llen = Math.hypot(ldx, ldz), lyaw = -Math.atan2(ldz, ldx), lnx = -ldz / llen, lnz = ldx / llen
  for (let k = 0; k < 40; k++) {
    const t = k / 39, [px, py, pz] = lowerPoint(t), dia = 0.23 + rand(k + 140) * 0.045
    wood('log', pick(k % 5 === 0 ? WOOD : AGED, k + 150), px, py - 0.06 + (rand(k + 160) - 0.5) * 0.02, pz, dia, 1.2 + (rand(k + 170) - 0.5) * 0.12, dia, (rand(k + 180) - 0.5) * 0.05, lyaw, Math.PI / 2)
    plank('plank', pick(WOOD, k + 230), px, py + 0.1, pz, 0.21, 0.07, 1.08, 0, lyaw)
    if (k < 39 && k % 4 === 0) {
      const [qx, qy, qz] = lowerPoint(Math.min(1, (k + 4) / 39))
      for (const s of [-1, 1]) {
        span(BARK, 0.13, px + lnx * s * 0.44, py - 0.16, pz + lnz * s * 0.44, qx + lnx * s * 0.44, qy - 0.16, qz + lnz * s * 0.44)
        // 前側護繩在左右繩梯口（t≈0.23 / 0.82）留缺，其餘連續。
        const gap = s === 1 && ((t > 0.16 && t < 0.3) || (t > 0.74 && t < 0.9))
        if (!gap) {
          ropeSpan(ROPE, 0.05, px + lnx * s * 0.52, py + 0.72, pz + lnz * s * 0.52, qx + lnx * s * 0.52, qy + 0.72, qz + lnz * s * 0.52)
          ropeSpan(LASH, 0.035, px + lnx * s * 0.52, py + 0.42, pz + lnz * s * 0.52, qx + lnx * s * 0.52, qy + 0.42, qz + lnz * s * 0.52)
        }
      }
    }
    if (k % 4 === 0) {
      for (const s of [-1, 1]) {
        const gapPost = s === 1 && (k === 8 || k === 12 || k === 32 || k === 36)
        const px2 = px + lnx * s * 0.52, pz2 = pz + lnz * s * 0.52
        wood('log', AGED[0], px2, py + 0.42, pz2, 0.11, 0.95, 0.11)
        put('log', LASH, px2, py + 0.72, pz2, 0.15, 0.06, 0.15)
        if (!gapPost && k % 8 === 0) capTop(px2, py + 0.88, pz2, 0.1)
      }
    }
    if (k % 8 === 4) {
      // 苔叢移到欄外板下，不侵入步行面。
      foliage('rock', pick(MOSS, k + 190), px - lnx * 0.68, py - 0.02, pz - lnz * 0.68, 0.36, 0.2, 0.32, k + 3)
      vine(px + lnx * 0.66, py - 0.08, pz + lnz * 0.66, 3 + (k % 3), k + 210, 0.85)
    }
  }
  // 下層支柱：成對立柱＋交叉斜撐，柱腳沒入谷底樹冠並以苔岩收尾。
  for (const t of [0.06, 0.3, 0.54, 0.78, 0.97]) {
    const [px, py, pz] = lowerPoint(t)
    for (const s of [-1, 1]) {
      const fx = px + lnx * s * 0.52, fz = pz + lnz * s * 0.52
      span(AGED[1], 0.19, fx, py - 0.12, fz, fx + lnx * s * 0.35, -8.2, fz + lnz * s * 0.35)
      foliage('rock', pick(MOSS, Math.round(t * 100) + s), fx + lnx * s * 0.35, -7.9, fz + lnz * s * 0.35, 0.9, 0.55, 0.85, t * 9 + s)
    }
    span(BARK, 0.1, px - lnx * 0.52, py - 0.7, pz - lnz * 0.52, px + lnx * 0.87, -6.4, pz + lnz * 0.87)
    span(BARK, 0.1, px + lnx * 0.52, py - 0.7, pz + lnz * 0.52, px - lnx * 0.87, -6.4, pz - lnz * 0.87)
  }
  for (const s of [-1, 1]) {
    wood('log', AGED[0], lx0 + dx / len * s * 0.28, ladderBase + .08, lz0 + dz / len * s * 0.28, 0.11, 0.42, 0.11)
    put('log', LASH, lx0 + dx / len * s * 0.28, ladderBase + .2, lz0 + dz / len * s * 0.28, 0.14, 0.07, 0.14)
    wood('log', AGED[0], lxL + dx / len * s * 0.28, ladderBaseL + .08, lzL + dz / len * s * 0.28, 0.11, 0.42, 0.11)
    put('log', LASH, lxL + dx / len * s * 0.28, ladderBaseL + .2, lzL + dz / len * s * 0.28, 0.14, 0.07, 0.14)
  }
  const postLx = lxL - dx / len * 0.4 - nx * 0.72, postLz = lzL - dz / len * 0.4 - nz * 0.72
  wood('log', AGED[0], postLx, ladderBaseL + 0.34, postLz, 0.085, 0.88, 0.085)
  put('log', LASH, postLx, ladderBaseL + 0.7, postLz, 0.115, 0.05, 0.115)
  lantern(postLx, ladderBaseL + 0.74, postLz, -0.12, 0.72)
  // 下層兩端圓木平台：木板面、欄柱、斜撐接回巨樹。
  for (const [px, py, pz, tx0, tz0, w] of [[-5.05, -2.02, -10.55, -5.2, -11, 2.05], [5.25, -1.38, -11.75, 5.6, -12.5, 2.2]] as const) {
    wood('log', AGED[1], px, py - 0.12, pz, w, 0.26, w * 0.92)
    plank('plank', WOOD[2], px, py + 0.05, pz, w * 0.94, 0.09, w * 0.86)
    for (const s of [-1, 1]) {
      span(BARK, 0.17, px + s * 0.52, py - 0.2, pz + 0.48, tx0 + s * 0.24, py - 1.35, tz0 + 0.2)
      span(AGED[1], 0.15, px + s * 0.68, py - 0.2, pz + 0.62, px + s * 0.85, -7.6, pz + 0.85)
      wood('log', AGED[2], px + s * 0.68, py + 0.42, pz + 0.62, 0.12, 0.85, 0.12)
      put('log', LASH, px + s * 0.68, py + 0.72, pz + 0.62, 0.15, 0.06, 0.15)
      capTop(px + s * 0.68, py + 0.84, pz + 0.62, 0.11)
    }
    ropeSpan(ROPE, 0.045, px - 0.68, py + 0.72, pz + 0.62, px + 0.68, py + 0.72, pz + 0.62)
  }
  if (hero && parent && finials.length) {
    const lathe = (mat: Material, profile: [number, number][]) => {
      const geo = new LatheGeometry(profile.map(([r, h]) => new Vector2(r, h)), 24)
      const batch = new InstancedMesh(geo, mat, finials.length)
      finials.forEach((pose, i) => batch.setMatrixAt(i, pose.matrix))
      batch.castShadow = batch.receiveShadow = true
      parent.add(batch)
      hero.parts.push(batch)
    }
    lathe(hero.mats.gill, [[0,.56],[.4,.54],[.62,.45],[.9,.35],[1.08,.33],[1.16,.37],[1.19,.44]])
    lathe(hero.mats.cap, [[1.19,.44],[1.2,.5],[1.16,.56],[1.02,.69],[.91,.88],[.8,1.13],
      [.69,1.37],[.55,1.56],[.39,1.69],[.2,1.76],[0,1.78]])
  }
  return () => {
    if (!hero) return
    for (const part of hero.parts) {
      part.removeFromParent()
      if (part instanceof InstancedMesh) part.dispose()
      part.geometry.dispose()
    }
    for (const material of Object.values(hero.mats)) {
      material.map?.dispose()
      material.dispose()
    }
  }
}

/**
 * 六棟遠處蘑菇樹屋：實心菇帽＋斑點、環牆真窗洞（透明玻璃、室內可見）、
 * 門洞、陽台繩欄、樹幹柱＋斜撐＋柱腳樹冠巢，位置／尺度沿用舊版。
 */
export function addDistantTreehouses(put: Put, tag: BridgeTagFn, details: TrailDetails): void {
  const plank = tag ? tag('plank') : put
  const timber = tag ? tag('timber') : put
  const wood = tag ? tag('wood') : put
  const stone = tag ? tag('stone') : put
  const plaster = tag ? tag('plaster') : put
  const foliage = tag ? tag('foliage') : put
  const metal = tag ? tag('metal') : put
  const span = makeSpan(timber)
  const metalSpan = makeSpan(metal)
  const ropeSpan = makeSpan(put)

  // x, y, z, 半徑, 菇帽色, 斜撐朝向樹幹的前後方向。
  const houses = [
    [-4.95, 3.02, -10.75, .86, 'red', -1], [5.5, 2.95, -12.2, .88, 'teal', -1],
    [-7.5, 5.2, -3.2, .64, 'blue', -1], [3.55, 6.4, -7.4, .95, 'orange', 1],
    [-4.4, -2.3, -8.5, .78, 'teal', 1], [6.65, -1.36, -12, .9, 'red', -1],
  ] as const

  houses.forEach(([x, y, z, r, roof, toward], hi) => {
    // 平台：圓木基座＋木板面＋邊緣繩欄（前半圈，後側靠樹留空）。
    wood('log', 0x714530, x, y - .16, z, 3.2 * r, .28, 3.2 * r)
    plank('plank', WOOD[hi % WOOD.length], x, y - .01, z, 3.0 * r, .08, 3.0 * r)
    let prevRail: [number, number, number] | null = null
    for (let i = 0; i <= 8; i++) {
      const a = -1.25 + i * (2.5 / 8)
      const px = x + 1.48 * r * Math.sin(a), pz = z + 1.48 * r * Math.cos(a)
      wood('log', AGED[0], px, y + .26 * r, pz, .09 * r + .03, .58 * r, .09 * r + .03)
      if (prevRail) {
        ropeSpan(ROPE, .032, prevRail[0], y + .55 * r, prevRail[2], px, y + .55 * r, pz)
        ropeSpan(LASH, .024, prevRail[0], y + .3 * r, prevRail[2], px, y + .3 * r, pz)
      }
      prevRail = [px, y, pz]
    }
    // 支撐：中央樹幹柱向下收進樹冠巢／谷底，四斜撐接平台底，不懸空。
    const floorY = -7.9 // 樹幹柱一路落入谷底樹冠，舊版多棟柱腳停在 -1~-4.7 懸空
    const trunkH = y - .2 - floorY
    wood('log', 0x5d3d2a, x, floorY + trunkH / 2, z + toward * .18 * r, 1.05 * r, trunkH, 1.05 * r)
    wood('log', 0x6d4a33, x, floorY + .18, z + toward * .18 * r, 1.7 * r, .5, 1.7 * r)
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5 + hi
      foliage('rock', pick(MOSS, hi * 13 + i * 3), x + 1.05 * r * Math.sin(a), floorY + .12, z + toward * .18 * r + 1.05 * r * Math.cos(a), .85 * r, .45 * r, .8 * r, a)
    }
    for (const a of [-2.2, -0.7, 0.7, 2.2]) {
      span(BARK, .11 * r + .03, x + 1.35 * r * Math.sin(a), y - .24, z + 1.35 * r * Math.cos(a),
        x + .32 * r * Math.sin(a), y - 1.55 * r, z + toward * .18 * r + .32 * r * Math.cos(a))
    }
    // 環牆分段留真窗洞（-1/0/1 rad）與門洞（0.55 rad）；玻璃後是室內，不畫假窗。
    const doorA = 0.55
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI / 10, wx = x + .95 * r * Math.sin(a), wz = z + .95 * r * Math.cos(a)
      const nearWin = [-1, 0, 1].some(w => Math.abs(Math.atan2(Math.sin(a - w), Math.cos(a - w))) < .3)
      const nearDoor = Math.abs(Math.atan2(Math.sin(a - doorA), Math.cos(a - doorA))) < .24
      if (nearDoor) {
        plaster('box', 0xe8d3a8, wx, y + 1.52 * r, wz, .32 * r, .36 * r, .14 * r, 0, a)
        continue
      }
      if (!nearWin) { plaster('box', 0xe8d3a8, wx, y + .85 * r, wz, .32 * r, 1.7 * r, .14 * r, 0, a); continue }
      plaster('box', 0xe8d3a8, wx, y + .2 * r, wz, .32 * r, .4 * r, .14 * r, 0, a)
      plaster('box', 0xe8d3a8, wx, y + 1.47 * r, wz, .32 * r, .46 * r, .14 * r, 0, a)
    }
    // 室內：地板、地毯、桌椅、書架、吊燈——透過真窗洞與玻璃看得見。
    plank('plank', 0xa86b42, x, y + .06 * r, z, 1.78 * r, .09 * r, 1.78 * r)
    put('log', hi % 2 ? 0x9a4a5a : 0x3a6ea5, x, y + .13 * r, z + .18 * r, 1.05 * r, .035 * r, 1.05 * r)
    timber('box', 0x6d4a33, x - .3 * r, y + .34 * r, z - .1 * r, .62 * r, .09 * r, .45 * r, 0, .4)
    timber('box', 0x543227, x - .3 * r, y + .17 * r, z - .1 * r, .12 * r, .3 * r, .12 * r)
    timber('box', 0x543227, x + .42 * r, y + .55 * r, z - .52 * r, .7 * r, 1.0 * r, .16 * r, 0, -.5)
    for (let b = 0; b < 4; b++)
      put('box', [0xc23b2e, 0x3a6ea5, 0xe8b84b, 0x4f8a45][(b + hi) % 4],
        x + (.24 + b * .13) * r, y + .78 * r, z - .44 * r, .09 * r, .34 * r, .1 * r, 0, -.5)
    put('log', LASH, x, y + 1.42 * r, z, .035 * r, .34 * r, .035 * r)
    put('glow', 0xffc257, x, y + 1.18 * r, z, .34 * r, .42 * r, .34 * r)
    // 門（重設計，與村落／林道同邏輯）：框柱＋門楣＋門檻與牆洞齊平封縫，拼板門扇鉸鏈在左、
    // 向外半開 .5 rad（舊版繞扇心反向轉 .5 rad，扇角穿框、玻璃貼在實心扇面上）；
    // 圓窗八角洞＋彎木環＋透明玻璃，把手背板／柄桿／圓鈕以門扇座標定位不懸空。
    const ddx = x + .95 * r * Math.sin(doorA), ddz = z + .95 * r * Math.cos(doorA)
    const tanX = Math.cos(doorA), tanZ = -Math.sin(doorA)
    const radX = Math.sin(doorA), radZ = Math.cos(doorA)
    for (const sign of [-1, 1])
      timber('box', 0x563429, ddx + sign * .26 * r * tanX, y + .7 * r, ddz + sign * .26 * r * tanZ, .12 * r, 1.4 * r, .22 * r, 0, doorA)
    timber('box', 0x563429, ddx, y + 1.38 * r, ddz, .64 * r, .14 * r, .22 * r, 0, doorA)
    timber('box', 0x563429, ddx, y + .05 * r, ddz, .64 * r, .1 * r, .26 * r, 0, doorA)
    const ajar = .5
    const hingeX = ddx - .19 * r * tanX, hingeZ = ddz - .19 * r * tanZ
    const dirX = tanX * Math.cos(ajar) + radX * Math.sin(ajar)
    const dirZ = tanZ * Math.cos(ajar) + radZ * Math.sin(ajar)
    const norX = -tanX * Math.sin(ajar) + radX * Math.cos(ajar)
    const norZ = -tanZ * Math.sin(ajar) + radZ * Math.cos(ajar)
    const onDoor = (u: number, v: number): [number, number] =>
      [hingeX + (dirX * u + norX * v) * r, hingeZ + (dirZ * u + norZ * v) * r]
    const slab = (u: number, yy: number, w: number, h: number, color = 0x7d4a2d, v = 0, d = .06) => {
      const [px, pz] = onDoor(u, v)
      timber('box', color, px, y + yy * r, pz, w * r, h * r, d * r, 0, doorA - ajar)
    }
    // 扇體分片拼窗洞（中心 u=.19、y=.98，洞 .22 見方）＋四角菱形填塊收八角。
    slab(.19, .49, .38, .76)
    slab(.19, 1.195, .38, .21)
    slab(.04, .98, .08, .22)
    slab(.34, .98, .08, .22)
    for (const du of [-.11, .11]) for (const dy of [-.11, .11]) {
      const [px, pz] = onDoor(.19 + du, 0)
      timber('box', 0x7d4a2d, px, y + (.98 + dy) * r, pz, .11 * r, .11 * r, .06 * r, Math.PI / 4, doorA - ajar)
    }
    slab(.19, .3, .38, .08, 0x9a6238, .04, .02)
    slab(.19, .62, .38, .08, 0x9a6238, .04, .02)
    // 圓窗彎木環、十字窗櫺、透明玻璃（邊緣嵌進扇體）。
    const [ringCX, ringCZ] = onDoor(.19, .035)
    for (let i = 0; i < 10; i++) {
      const a0 = i * Math.PI / 5, a1 = (i + 1) * Math.PI / 5
      span(0x563429, .032 * r,
        ringCX + dirX * Math.cos(a0) * .125 * r, y + (.98 + Math.sin(a0) * .125) * r, ringCZ + dirZ * Math.cos(a0) * .125 * r,
        ringCX + dirX * Math.cos(a1) * .125 * r, y + (.98 + Math.sin(a1) * .125) * r, ringCZ + dirZ * Math.cos(a1) * .125 * r)
    }
    const [glassX, glassZ] = onDoor(.19, 0)
    put('glass', 0xffffff, glassX, y + .98 * r, glassZ, .23 * r, .23 * r, .015 * r, 0, doorA - ajar)
    slab(.19, .98, .23, .022, 0x563429, 0, .02)
    slab(.19, .98, .022, .23, 0x563429, 0, .02)
    // 鉸鏈鐵片＋軸柱；把手背板貼面、柄桿沿門面法線、圓鈕套住桿端。
    for (const hy of [.34, 1.12]) {
      const [hx, hz] = onDoor(.04, .04)
      metal('box', BRASS, hx, y + hy * r, hz, .08 * r, .06 * r, .02 * r, 0, doorA - ajar)
      timber('log', 0x563429, hingeX, y + hy * r, hingeZ, .04 * r, .14 * r, .04 * r)
    }
    const [plateX, plateZ] = onDoor(.32, .04)
    metal('box', BRASS, plateX, y + .72 * r, plateZ, .06 * r, .16 * r, .02 * r, 0, doorA - ajar)
    const [stemX0, stemZ0] = onDoor(.32, .03)
    const [stemX1, stemZ1] = onDoor(.32, .1)
    metalSpan(BRASS, .032 * r, stemX0, y + .72 * r, stemZ0, stemX1, y + .72 * r, stemZ1)
    const [knobX, knobZ] = onDoor(.32, .115)
    metal('ball', BRASS, knobX, y + .72 * r, knobZ, .085 * r, .085 * r, .085 * r)
    // 窗框、窗台花箱、透明玻璃、十字窗櫺。
    for (const a of [-1, 0, 1]) {
      for (const sign of [-1, 1]) timber('box', 0x563429, x + .95 * r * Math.sin(a) + sign * .26 * r * Math.cos(a), y + .82 * r, z + .95 * r * Math.cos(a) - sign * .26 * r * Math.sin(a), .1 * r, .92 * r, .18 * r, 0, a)
      timber('box', 0x563429, x + .95 * r * Math.sin(a), y + 1.28 * r, z + .95 * r * Math.cos(a), .62 * r, .1 * r, .18 * r, 0, a)
      timber('box', 0x563429, x + .98 * r * Math.sin(a), y + .38 * r, z + .98 * r * Math.cos(a), .66 * r, .09 * r, .26 * r, 0, a)
      put('glass', 0xffffff, x + .95 * r * Math.sin(a), y + .82 * r, z + .95 * r * Math.cos(a), .44 * r, .8 * r, .03 * r, 0, a)
      timber('box', 0x3d241c, x + .97 * r * Math.sin(a), y + .82 * r, z + .97 * r * Math.cos(a), .04 * r, .8 * r, .04 * r, 0, a)
      timber('box', 0x3d241c, x + .97 * r * Math.sin(a), y + .82 * r, z + .97 * r * Math.cos(a), .44 * r, .04 * r, .04 * r, 0, a)
      details.flowerBox(x, y, z, r, a)
    }
    timber('log', 0x8a5a3b, x, y + 1.66 * r, z, 2.5 * r, .18 * r, 2.5 * r)
    details.roof(x, y, z, r, roof)
    // The chimney intersects the dome and has a separate stone cap.
    stone('box', 0x8a97a3, x - .78 * r, y + 2.3 * r, z - .55 * r, .3 * r, .8 * r, .3 * r)
    stone('box', 0x60504a, x - .78*r, y + 2.7*r, z - .55*r, .4*r, .12*r, .4*r)
  })
  details.finish()
}
