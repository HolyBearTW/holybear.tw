import { skyShader, type addForestSky } from './forestSky'
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, DataTexture, DoubleSide, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  MeshStandardMaterial, NoColorSpace, PlaneGeometry, RepeatWrapping, RGBAFormat, SRGBColorSpace, Scene, TextureLoader, Vector3, type Texture
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import barkUrl from '../assets/trees-bark-green.webp?url'
import vinesUrl from '../assets/trees-vines.webp?url'

export type AncientCrownPuff = {
  x: number; y: number; z: number
  rx: number; ry: number; rz: number
  crownCx: number; crownCy: number; crownCz: number
  tier: 'hero' | 'mid' | 'far'
  outer?: boolean
}
export type AncientCrownSpecs = {
  forestPuffs: AncientCrownPuff[]
}

const TREE_HOUSES = [
  [-5.38, 3.3, .45, 2.4], [-8.55, .7, -.08, 2.6],
  [6.4, .9, 1.25, 2.9], [9.65, 3.8, 1.05, 2.6],
  [-4.95, 4.1, -10.75, 2.3], [5.5, 4.1, -12.2, 2.35],
  [-7.5, 6, -3.2, 2.2], [3.55, 7.6, -7.4, 2.6],
  [-4.4, -1.3, -8.5, 2.15], [6.65, -.2, -12, 2.35],
  // 魔法森林圖書館（中心 (13.0, 0.30, -20.2)，露台半徑 6.9m + 雙層穹頂）與星輝魔導木橋淨空保護球
  [13.0, 4.8, -20.2, 9.6], [13.0, 12.8, -20.2, 8.6], [4.4, 1.8, -20.2, 3.2],
]

export function treeHouseClearance(x: number, y: number, z: number) {
  let gap = Infinity
  for (const [hx, hy, hz, r] of TREE_HOUSES) gap = Math.min(gap, Math.hypot(x - hx, y - hy, z - hz) - r)
  return gap
}

// 到最近禁區的距離，也是此處能容納的最大包圍球半徑。
export function ancientCrownClearance(x: number, y: number, z: number) {
  const room = Math.min(
    3.55 - z,
    Math.hypot(Math.max(0, Math.abs(x) - 7.65), Math.max(0, y - 9.2), Math.max(0, Math.abs(z + 1) - 1.5)),
  )
  return Math.min(room, treeHouseClearance(x, y, z))
}

// x, z, 半徑, 藤根數, 根部圓周分段, 縱向分段；中央刻意留空給天光，東側 (13.0, -20.2) 淨空給魔法圖書館與星輝橋。
const TREES = [
  [7.6, -2.7, 1.5, 12, 14, 60], [-8, -4, 1.75, 12, 14, 60],
  [-4.75, -7.65, 1.06, 8, 10, 40], [3.85, -6.2, 1.04, 8, 10, 40],
  [-4.4,-18,1.28,6,8,30], [4.2,-25.8,1.6,6,8,30],
  [-15.2, -8, 1.9, 9, 10, 42], [15.5, -8.5, 1.9, 9, 10, 42],
  [-5.2, -11, 1.15, 9, 10, 42], [5.6, -12.5, 1.25, 9, 10, 42],
  [-11.5, -15.5, 1.8, 6, 8, 30], [23.5, -13.5, 1.9, 6, 8, 30],
  [24.5, -18.2, 2, 6, 8, 30], [-21.5, -16, 2.1, 6, 8, 30],
  [-5.4, -21, 1.3, 6, 8, 30], [6.2, -28.8, 1.5, 6, 8, 30],
  [-17, -24, 2.3, 6, 8, 30], [23.8, -28.8, 2.4, 6, 8, 30],
  [-27, -25, 2.4, 6, 8, 30], [27.5, -26, 2.5, 6, 8, 30]
]
const TAU = Math.PI * 2
const clamp = (n: number) => Math.max(0, Math.min(1, n))

function makeNeutralDataTexture(r: number, g: number, b: number, a: number) {
  const tex = new DataTexture(new Uint8Array([r, g, b, a]), 1, 1, RGBAFormat)
  tex.colorSpace = NoColorSpace
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.magFilter = LinearFilter
  tex.minFilter = LinearFilter
  tex.flipY = true
  tex.needsUpdate = true
  return tex
}

/** SSR 安全佔位（僅 1×1）；瀏覽器載入 trees-bark-green.webp 後由 Sobel 即時覆蓋為 100% 像素對齊 PBR 貼圖。 */
function createFallbackBarkMaps() {
  return {
    normalMap: makeNeutralDataTexture(128, 128, 255, 255),
    roughnessMap: makeNeutralDataTexture(232, 232, 232, 255),
  }
}

/** 從已載入的 trees-bark-green.webp 以無縫 3×3 Sobel 濾波器即時推導像素對齊的切線空間法線與粗糙度貼圖。 */
function deriveBarkMapsFromImage(image: CanvasImageSource) {
  if (typeof document === 'undefined') return null
  const rawW = (image as { naturalWidth?: number; width?: number }).naturalWidth ?? (image as { width?: number }).width ?? 0
  const rawH = (image as { naturalHeight?: number; height?: number }).naturalHeight ?? (image as { height?: number }).height ?? 0
  if (rawW <= 0 || rawH <= 0) return null

  const maxDim = 512
  const scale = Math.min(1, maxDim / Math.max(rawW, rawH))
  const w = Math.max(4, Math.round(rawW * scale))
  const h = Math.max(4, Math.round(rawH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(image, 0, 0, w, h)
  const pixels = ctx.getImageData(0, 0, w, h).data

  const heightField = new Float32Array(w * h)
  const mossField = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const r = pixels[i * 4] / 255
    const g = pixels[i * 4 + 1] / 255
    const b = pixels[i * 4 + 2] / 255
    const lum = 0.299 * r + 0.587 * g + 0.114 * b
    // 苔蘚絨毛偏向亮黃綠（G 與 R 顯著高於 B），樹皮裂縫亮度低、藤脊亮度高。
    const moss = clamp((g - b) * 1.4 + (r - b) * 0.55 - 0.12)
    mossField[i] = moss
    heightField[i] = clamp(lum * 0.86 + moss * 0.14)
  }

  const normalData = new Uint8Array(w * h * 4)
  const roughData = new Uint8Array(w * h * 4)
  const strength = 2.6
  for (let y = 0; y < h; y++) {
    const ym = ((y - 1 + h) % h) * w
    const y0 = y * w
    const yp = ((y + 1) % h) * w
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w
      const xp = (x + 1) % w
      // 3×3 無縫 Sobel 梯度；與 flipY = true 的 barkTex UV (+u = +x, +v = -y) 嚴格對齊。
      const gx =
        -heightField[ym + xm] + heightField[ym + xp]
        - 2 * heightField[y0 + xm] + 2 * heightField[y0 + xp]
        - heightField[yp + xm] + heightField[yp + xp]
      const gy =
        -heightField[ym + xm] - 2 * heightField[ym + x] - heightField[ym + xp]
        + heightField[yp + xm] + 2 * heightField[yp + x] + heightField[yp + xp]
      const nx = -gx * strength
      const ny = gy * strength
      const inv = 1 / Math.hypot(nx, ny, 1)
      const idx = (y0 + x) * 4
      normalData[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255)
      normalData[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255)
      normalData[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255)
      normalData[idx + 3] = 255

      // 裂縫深谷與絨毛苔蘚最啞光（0.93–0.96），平滑藤脊稍潤（0.78–0.84）呈現千年神木有機質感。
      const hv = heightField[y0 + x]
      const mv = mossField[y0 + x]
      const rough = clamp(0.95 - hv * 0.16 + mv * 0.10)
      const rv = Math.round(rough * 255)
      roughData[idx] = rv
      roughData[idx + 1] = rv
      roughData[idx + 2] = rv
      roughData[idx + 3] = 255
    }
  }

  const wrap = (data: Uint8Array) => {
    const tex = new DataTexture(data, w, h, RGBAFormat)
    tex.colorSpace = NoColorSpace
    tex.wrapS = tex.wrapT = RepeatWrapping
    tex.magFilter = LinearFilter
    tex.minFilter = LinearMipmapLinearFilter
    tex.generateMipmaps = true
    tex.anisotropy = 4
    tex.flipY = true
    tex.needsUpdate = true
    return tex
  }
  return { normalMap: wrap(normalData), roughnessMap: wrap(roughData) }
}

/** 十字交叉雙面垂藤幾何（同 forestBridges.ts），杜絕側看縮成一條線。 */
function createCrossedVineGeometry(): BufferGeometry {
  const a = new PlaneGeometry(1, 1)
  const b = new PlaneGeometry(1, 1)
  b.rotateY(Math.PI / 2)
  const merged = mergeGeometries([a, b])
  a.dispose()
  b.dispose()
  return merged ?? new PlaneGeometry(1, 1)
}

function growTree([x, z, girth, roots, around, rows]: number[], index: number) {
  const random = (n: number) => Math.abs(Math.sin((index + 1) * 91.7 + n * 37.3) * 15731.743) % 1
  const reach = (14 - z) * .57 + 3.6
  const hand = index % 2 ? 1 : -1
  const pitch = 1 + girth * .55 // 彎曲波長隨樹圍放大
  const ropes = Array.from({ length: roots + 1 }, (_, k) => {
    const core = k === 0
    const limb = k % 4 === 1 // 每四條有一條粗根大幅拱離樹身
    const r = (n: number) => random(k * 13 + n)
    const thick = girth * (core ? .5 : limb ? .36 + r(1) * .1 : .17 + r(1) * .17)
    const at = (y: number, out: Vector3) => {
      const sway = Math.sin(y * .2 / pitch + index * 2) * girth * .32
      if (core) return out.set(sway, y, -girth * .2)
      const angle = k / roots * TAU + hand * y * .2 / pitch
        + Math.sin(y * (.75 + r(13) * .3) / pitch + r(2) * TAU) * (.5 + r(3) * .5)
        + Math.sin(y * 1.9 / pitch + r(4) * TAU) * .13
      const orbit = girth * ((limb ? 1.05 : .8) + (limb ? .45 : .2) * Math.sin(y * (.85 + r(5) * .5) / pitch + r(6) * TAU)
        + .16 * Math.exp(-(y + reach) * .3))
      const depth = Math.sin(angle)
      // 正面壓扁，保留樹屋前景的空間；y 起伏使根鬚形成膝狀彎曲。
      return out.set(sway + Math.cos(angle) * orbit * 1.08, y + Math.sin(y * 1.3 / pitch + r(7) * TAU) * girth * .2,
        depth * orbit * (depth > 0 ? .68 : .85))
    }
    const radius = (y: number) => thick * (1 + .2 * Math.sin(y * 1.7 / pitch + r(8) * TAU) + .12 * Math.sin(y * 3.9 / pitch + r(9) * TAU))
    const moss = random(k * 5 + 70) * .22 + (core ? -.1 : 0)
    return { at, radius, core, moss, tone: r(10), phase: r(11) * TAU, spin: (r(12) - .5) * .9 }
  })

  const positions: number[] = [], uvs: number[] = [], indices: number[] = [], seams: number[][] = [], lines: number[] = []
  const spines: { x: number; z: number; radius: number }[][] = ropes.map(() => [])
  const center = new Vector3(), tangent = new Vector3(), side = new Vector3(), outward = new Vector3(), next = new Vector3()
  ropes.forEach((rope, k) => {
    const segments = rope.core ? Math.round(around * 1.8) : around
    const tile = rope.core ? 3 : Math.max(1, Math.round(rope.radius(0) * 3.4))
    const start = positions.length / 3
    for (let row = 0; row <= rows; row++) {
      const y = (row / rows * 2 - 1) * reach
      rope.at(y, center)
      // 頂端最後 3 列柔和收斂半徑並補圓頂封口，杜絕仰視露空心管。
      const tail = rows - row
      const capScale = tail === 0 ? 0.08 : tail === 1 ? 0.42 : tail === 2 ? 0.76 : 1
      const radius = rope.radius(y) * capScale
      spines[k].push({ x: center.x, z: center.z, radius: rope.radius(center.y) * capScale })
      rope.at(y + .06, tangent).sub(rope.at(y - .06, next)).normalize()
      outward.set(center.x, 0, center.z + girth * .3)
      if (rope.core) outward.set(0, 0, 1)
      side.crossVectors(tangent, outward).normalize()
      outward.crossVectors(side, tangent)
      for (let s = 0; s <= segments; s++) {
        const a = s / segments * TAU
        const twist = a + y * rope.spin + rope.phase
        const flute = 1 + .08 * Math.sin(twist * 3 + Math.sin(y * .9)) + .05 * Math.sin(twist * 5 - y * .7)
          + (rope.core ? .07 * Math.sin(twist * 9 + Math.sin(y * .6) * 2) : 0)
        const wide = Math.cos(a) * radius * flute * 1.1, deep = Math.sin(a) * radius * flute * .95
        positions.push(center.x + side.x * wide + outward.x * deep, center.y + side.y * wide + outward.y * deep,
          center.z + side.z * wide + outward.z * deep)
        uvs.push(s / segments * tile + y * rope.spin * .12 + rope.phase, y * .3 + rope.tone * 5)
        lines.push(k, row)
        if (row < rows && s < segments) {
          const p = start + row * (segments + 1) + s, q = p + segments + 1
          indices.push(p, q, p + 1, p + 1, q, q + 1)
        }
      }
      const first = start + row * (segments + 1)
      seams.push([first, first + segments])
      if (row === rows) {
        const apexIdx = positions.length / 3
        const lift = rope.radius(y) * 0.14
        positions.push(center.x + tangent.x * lift, center.y + tangent.y * lift, center.z + tangent.z * lift)
        uvs.push(0.5 * tile + y * rope.spin * .12 + rope.phase, (y + lift) * .3 + rope.tone * 5)
        lines.push(k, row)
        for (let s = 0; s < segments; s++) {
          indices.push(first + s, apexIdx, first + s + 1)
        }
      }
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const normal = geometry.getAttribute('normal')
  for (const [a, b] of seams) {
    next.fromBufferAttribute(normal, a).add(side.fromBufferAttribute(normal, b)).normalize()
    normal.setXYZ(a, next.x, next.y, next.z)
    normal.setXYZ(b, next.x, next.y, next.z)
  }

  // 同列頂點共用鄰根的中心與半徑；逐頂點計算鄰根遮蔽，讓交纏處自然沉入陰影。color = 遮蔽、苔量、色調。
  const colors = new Float32Array(positions.length)
  for (let i = 0; i < normal.count; i++) {
    center.fromArray(positions, i * 3)
    outward.fromBufferAttribute(normal, i)
    const owner = lines[i * 2], row = lines[i * 2 + 1]
    let light = 1
    for (let k = 0; k < spines.length; k++) {
      if (k === owner) continue
      const { x, z, radius } = spines[k][row]
      const dx = x - center.x, dz = z - center.z
      const distance = Math.sqrt(dx * dx + dz * dz)
      if (distance >= radius + girth * .5) continue
      const gap = clamp(1 - (distance - radius) / (girth * .5))
      const facing = clamp((dx * outward.x + dz * outward.z) / (distance + .01) * .75 + .3)
      light *= 1 - gap * facing * .85
    }
    colors[i * 3] = Math.max(.07, light)
    colors[i * 3 + 1] = ropes[owner].moss
    colors[i * 3 + 2] = ropes[owner].tone
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  return geometry
}

// 森林入口的低枝向畫面兩側展開，讓步道上方透光。
const FOREST_LOW_BOUGHS = [
  [[9.86, 13.7, 10.16, -2.82, 11.67, 10.72, -.76], [10.24, 10.88, 11.48, 1.46, 12.82, 11.94, -.75]],
  [[9.06, -11.28, 9.81, -1.88, -10.12, 10.37, .16], [10.04, -14.05, 10.36, -3.66, -12.93, 11.16, -1.96]],
]

// 近景 4 棵橋頭／樹屋主神木（TREES[0..3]）視線高度粗壯板根方位配置（[方位角, 外展倍數, 頂端y, 底端y, 粗度倍數]）
// 嚴格避開主吊橋 |x| < 1.8、北門雙柱 (z=-6, x=±2.3)、左右樹屋陽台、遠景樹屋與 westLink/eastLink 通道。
const HERO_BUTTRESS_SPECS: readonly (readonly (readonly [number, number, number, number, number])[])[] = [
  // TREES[0] (7.6, -2.7, girth 1.5) 右前主神木
  [
    [-2.62, 1.95, 1.45, -4.15, 0.31], // 西北偏西（朝吊橋北側林谷斜抓）
    [2.94, 1.72, 1.25, -4.05, 0.28],  // 正西偏南（吊橋北側下方，遠離橋面與右樹屋）
    [-1.12, 2.05, 1.52, -4.25, 0.30], // 正北偏東（林谷岩壁）
    [-0.24, 2.00, 1.35, -4.10, 0.29], // 正東偏北（外側山壁）
  ],
  // TREES[1] (-8.0, -4.0, girth 1.75) 左前主神木
  [
    [-0.12, 1.56, 1.55, -4.20, 0.29], // 正東偏北（朝中央山谷斜抓，遠離北門左柱與吊橋）
    [0.26, 1.74, 1.30, -4.05, 0.29],  // 正東偏南（左吊橋北側下方，遠離左樹屋與橋面）
    [-1.92, 2.05, 1.50, -4.25, 0.30], // 正北偏西（西北林谷）
    [-2.82, 1.98, 1.38, -4.15, 0.29], // 正西偏北（西側岩壁）
  ],
  // TREES[2] (-4.75, -7.65, girth 1.06) 左中林道主神木（避開後方遠景樹屋 [-4.4, -2.3, -8.5] 與北門左柱）
  [
    [1.72, 2.00, 1.55, -4.05, 0.28],  // 正南偏西（面向林道左側與吊橋）
    [2.20, 2.05, 1.55, -4.15, 0.28],  // 西南偏西
    [2.62, 2.10, 1.55, -4.15, 0.28],  // 正西偏南（遠離後方遠景樹屋）
  ],
  // TREES[3] (3.85, -6.2, girth 1.04) 右中林道主神木（避開北門右柱 [2.3, -6] 與遠景樹屋支柱 [3.55, -7.23]）
  [
    [1.22, 1.98, 1.40, -4.05, 0.30],  // 正南偏東（面向入口與主吊橋）
    [0.24, 2.10, 1.45, -4.15, 0.30],  // 正東偏南
    [-0.92, 2.02, 1.35, -4.15, 0.29], // 東北偏北
  ],
]

/** 檢驗板根沿線點位是否嚴格避開主吊橋、主林道、北門雙柱、樹屋陽台與東西連通道。 */
function isButtressPathClear(points: Vector3[], maxRadius: number): boolean {
  const margin = maxRadius + 0.16
  for (let i = 1; i < points.length; i++) {
    const p = points[i]
    // 1) 主吊橋與主林道中央走廊 |x| < 1.8（外加安全餘量至 2.15）
    if (Math.abs(p.x) < 1.8 + margin) return false
    // 2) 主吊橋全幅面 (x ∈ [-4.9, 4.7], z ∈ [-0.7, 1.4], y ∈ [-2.4, 0.8])
    if (p.x > -4.9 - margin && p.x < 4.7 + margin && p.z > -0.7 - margin && p.z < 1.4 + margin && p.y > -2.6 && p.y < 1.2) return false
    // 3) 北門雙柱 (z = -6, x = ±2.3)
    if (Math.hypot(Math.abs(p.x) - 2.3, p.z + 6.0) < 0.95 + margin) return false
    // 4) 10 座樹屋保護球
    if (treeHouseClearance(p.x, p.y, p.z) < margin) return false
    // 5) 左右樹屋走廊及 westLink / eastLink 區域 (z > -0.9 且靠近樹屋連通道高度)
    if (p.z > -0.9 - margin && p.y > -2.8 && p.y < 2.2) return false
  }
  return true
}

function buildAncientCrown(material: MeshStandardMaterial, vineGeo: BufferGeometry, vineMat: MeshStandardMaterial) {
  const positions: number[] = [], uvs: number[] = [], colors: number[] = [], indices: number[] = [], seams: number[][] = []
  const puffs: AncientCrownPuff[] = [], vines: Matrix4[] = []
  const tangent = new Vector3(), side = new Vector3(), cross = new Vector3(), radial = new Vector3(), upVec = new Vector3(0, 1, 0)

  // 沿曲線平行搬移截面，木紋隨弧長前進。分叉和垂藤也直接取樣同一列中心。
  function growBranch(base: Vector3, tip: Vector3, width: number, bend: number, fork: boolean, sides: number) {
    const lateral = new Vector3(tip.z - base.z, 0, base.x - tip.x).normalize()
    const elbow = base.clone().lerp(tip, fork ? .31 : .23).addScaledVector(lateral, bend * .6)
    elbow.y += (tip.y - base.y) * .26
    const wrist = base.clone().lerp(tip, .72).addScaledVector(lateral, -bend * .48)
    wrist.y -= Math.min(.35, (tip.y - base.y) * .18)
    const path = new CatmullRomCurve3([base, elbow, wrist, tip]).getPoints(fork ? 9 : 15)
    const tone = .48 + .31 * Math.sin(tip.x * 4 + tip.z)
    side.copy(lateral)
    let length = 0
    for (let i = 0; i < path.length; i++) {
      const p = path[i], t = i / (path.length - 1)
      if (i) length += p.distanceTo(path[i - 1])
      tangent.subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(0, i - 1)]).normalize()
      cross.crossVectors(side, tangent).normalize()
      side.crossVectors(tangent, cross)
      // 枝基喇叭口膨大（Crotch Flare），讓分枝自母幹／母枝有機過渡不生硬插接。
      const flare = t < 0.22 ? 1 + 0.42 * (1 - t / 0.22) ** 2 : 1
      const radius = width * (.055 + .945 * (1 - t) ** 1.28) * flare
      const rowStart = positions.length / 3
      for (let s = 0; s <= sides; s++) {
        const a = TAU * s / sides
        const r = radius * (1 + .067 * Math.sin(3 * a + 5 * t + tone))
        radial.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(cross, Math.sin(a))
        const k = positions.length / 3
        positions.push(p.x + radial.x * r, p.y + radial.y * r, p.z + radial.z * r)
        uvs.push(s / sides * (fork ? 1 : 2) + tone + t * .19, length * .34)
        colors.push(.56 + .32 * Math.min(t * 3, 1) + radial.y * .1, .05 + tone * .13, tone)
        if (s < sides && i < path.length - 1) indices.push(k, k + sides + 1, k + 1, k + 1, k + sides + 1, k + sides + 2)
      }
      seams.push([rowStart, rowStart + sides])
    }
    return path
  }

  // 粗壯板根（Buttress Root）：自樹身視線高度有機拱出、垂直高脊扁翼截面，向下斜抓山谷岩壁。
  function growButtressRoot(
    cx: number, cz: number, girth: number,
    angle: number, reachMul: number, yTop: number, yBot: number, widthMul: number,
    seed: number,
  ) {
    const dx = Math.cos(angle), dz = Math.sin(angle)
    const tx = -dz, tz = dx
    const swirl = Math.sin(seed * 3.7) * girth * 0.22
    const r0 = girth * 0.58
    const r1 = girth * (0.95 + reachMul * 0.34)
    const r2 = girth * (0.85 + reachMul * 0.78)
    const r3 = girth * (0.78 + reachMul)
    const pts = [
      new Vector3(cx + dx * r0, yTop, cz + dz * r0),
      new Vector3(cx + dx * r1 + tx * swirl * 0.6, yTop - (yTop - yBot) * 0.32, cz + dz * r1 + tz * swirl * 0.6),
      new Vector3(cx + dx * r2 - tx * swirl * 0.45, yTop - (yTop - yBot) * 0.70, cz + dz * r2 - tz * swirl * 0.45),
      new Vector3(cx + dx * r3, yBot, cz + dz * r3),
    ]
    const path = new CatmullRomCurve3(pts).getPoints(16)
    const baseRadius = girth * widthMul
    if (!isButtressPathClear(path, baseRadius * 0.95)) return

    const sides = 10
    const tone = .42 + .28 * Math.sin(seed * 5.3 + angle)
    let length = 0
    for (let i = 0; i < path.length; i++) {
      const p = path[i], t = i / (path.length - 1)
      if (i) length += p.distanceTo(path[i - 1])
      tangent.subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(0, i - 1)]).normalize()
      // 以世界 +Y 與切線建立右手系基底（tangent × cross = +side），使板根高脊朝上且面法線恆朝外。
      side.crossVectors(tangent, upVec)
      if (side.lengthSq() < 1e-5) side.set(tx, 0, tz)
      else side.normalize()
      cross.crossVectors(side, tangent).normalize()

      // 頂部融入樹身喇叭膨大，中段厚實板脊，末端漸收紮入岩壁。
      const topFlare = t < 0.25 ? 1 + 0.45 * (1 - t / 0.25) ** 2 : 1
      const taper = 1 - 0.56 * t ** 1.25
      const radSide = baseRadius * 0.74 * taper * topFlare
      const radFin = baseRadius * 1.38 * taper * topFlare
      const rowStart = positions.length / 3
      for (let s = 0; s <= sides; s++) {
        const a = TAU * s / sides
        const flute = 1 + .075 * Math.sin(3 * a + 4.5 * t + seed)
        const c = Math.cos(a) * radSide * flute
        const sn = Math.sin(a)
        // 上脊略尖隆、下腹貼岩，營造德庫樹千年板根稜線。
        const vScale = sn > 0 ? radFin : radFin * 0.82
        const v = sn * vScale * flute
        radial.copy(side).multiplyScalar(c).addScaledVector(cross, v)
        const k = positions.length / 3
        positions.push(p.x + radial.x, p.y + radial.y, p.z + radial.z)
        uvs.push(s / sides * 2 + tone + t * .15, length * .34)
        const ao = 0.48 + 0.36 * clamp(sn * 0.5 + 0.5) * (1 - 0.32 * t)
        const moss = 0.14 + 0.14 * clamp(sn)
        colors.push(ao, moss, tone)
        if (s < sides && i < path.length - 1) indices.push(k, k + sides + 1, k + 1, k + 1, k + sides + 1, k + sides + 2)
      }
      seams.push([rowStart, rowStart + sides])
    }
  }

  TREES.forEach(([x, z, girth], index) => {
    const tier = index < 2 ? 'hero' : index < 4 || (index >= 6 && index <= 9) ? 'mid' : 'far'
    const count = tier === 'hero' ? 7 : tier === 'mid' ? 4 + index % 2 : 3 + index % 2
    const reach = (14 - z) * .57 + 3.6
    const top = 2 + reach
    const axisX = (y: number) => x + Math.sin((y - 2) * .2 / (1 + girth * .55) + index * 2) * girth * .32
    const crown = { crownCx: axisX(top), crownCy: top, crownCz: z, tier } as const
    const size = .78 + girth * .34
    const puff = (p: Vector3, width: number, outer = false) => {
      const y = p.y + width * .15
      const rx = Math.min(width, ancientCrownClearance(p.x, y, p.z) - .01)
      if (rx < .25) return
      puffs.push({ ...crown, x: p.x, y, z: p.z, rx, ry: rx * (.54 + .1 * Math.cos(p.x)), rz: rx * (.9 + .09 * Math.sin(p.z)), outer })
    }
    // 遮住扭曲藤根的截面，中央短枝比外側的長枝高。
    const cap = new Vector3(crown.crownCx, top + .27, z)
    puff(cap, size * 1.23)
    puff(cap.clone().add(new Vector3(-girth * .65, -.14, -.51)), size * .92)
    if (tier === 'hero') {
      puff(new Vector3(crown.crownCx + girth * .62, top - .28, z + girth), size * 1.18)
    }

    // 近景 4 棵橋頭／樹屋主神木（TREES[0..3]）加裝視線高度粗壯板根，合併於同幾何體 0 額外 Draw Call。
    const buttresses = HERO_BUTTRESS_SPECS[index]
    if (buttresses) {
      buttresses.forEach(([angle, reachMul, yTop, yBot, widthMul], rIdx) => {
        const cx = axisX(yTop)
        const cz = z - girth * 0.2
        growButtressRoot(cx, cz, girth, angle, reachMul, yTop, yBot, widthMul, index * 11 + rIdx + 1)
      })
    }

    for (let b = 0; b < count; b++) {
      const phase = index * 2.39 + b * 2.4
      const hand = b % 2 ? -1 : 1
      let base: Vector3, tip: Vector3, forkTip: Vector3
      const layout = FOREST_LOW_BOUGHS[index]?.[b]
      if (layout) {
        const [y, tx, ty, tz, fx, fy, fz] = layout
        base = new Vector3(axisX(y), y, z)
        tip = new Vector3(tx, ty, tz)
        forkTip = new Vector3(fx, fy, fz)
      } else {
        const a = index * 1.73 + b * TAU / count + .23 * Math.sin(phase)
        const span = girth * (2.48 + .48 * Math.cos(phase)) + (tier === 'hero' ? 1.25 : .34)
        const y = top - (tier === 'hero' ? 5.24 : 4.12) + b * 3.48 / count
        base = new Vector3(axisX(y), y, z)
        tip = new Vector3(base.x + Math.cos(a) * span, y + 1.85 + .68 * Math.sin(phase), z + Math.sin(a) * span)
        const forkAngle = a + hand * .61
        forkTip = new Vector3(base.x + Math.cos(forkAngle) * span * .81, tip.y + .88 * Math.cos(phase), z + Math.sin(forkAngle) * span * .81)
      }
      // 主枝提升至 12 / 10 邊、二級分叉最低 8 邊，消除枝幹折面感。
      const sides = tier === 'hero' ? 12 : 10
      const forkSides = Math.max(8, sides - 2)
      const width = girth * .32
      const bend = hand * (.32 + .19 * Math.cos(phase))
      const branch = growBranch(base, tip, width, bend, false, sides)
      const fork = growBranch(branch[5 + b % 3], forkTip, width * .55, -bend * .69, true, forkSides)
      puff(branch[10], size * .85)
      puff(tip, size * (1.09 + .13 * Math.cos(phase)))
      puff(fork[6], size * .67)
      puff(forkTip, size * .87)
      const edge = tip.clone().sub(base).normalize().multiplyScalar(size * .83).add(tip)
      puff(edge, size * .49, true)

      // 十字交叉垂藤上緣貼住枝軸，外接球保留屋頂、圓木道與前景霧片淨空。
      if (b % 2 === 0 || tier === 'hero') {
        const p = branch[12]
        const h = 2.85 + .52 * Math.cos(phase)
        const w = h * .47
        if (ancientCrownClearance(p.x, p.y - h / 2, p.z) >= Math.hypot(w, h, w) / 2) {
          const matrix = new Matrix4().makeRotationY(Math.atan2(tip.x - base.x, tip.z - base.z) + .31)
          matrix.scale(new Vector3(w, h, w)).setPosition(p.x, p.y - h / 2, p.z)
          vines.push(matrix)
        }
      }
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const normal = geometry.getAttribute('normal')
  for (const [a, b] of seams) {
    tangent.fromBufferAttribute(normal, a).add(side.fromBufferAttribute(normal, b)).normalize()
    normal.setXYZ(a, tangent.x, tangent.y, tangent.z)
    normal.setXYZ(b, tangent.x, tangent.y, tangent.z)
  }
  const branches = new Mesh(geometry, material)
  const hanging = new InstancedMesh(vineGeo, vineMat, vines.length)
  vines.forEach((matrix, i) => hanging.setMatrixAt(i, matrix))
  hanging.userData.noShadow = true
  hanging.userData.noAo = true
  branches.name = 'forestBranches'
  hanging.name = 'forestVines'
  branches.visible = hanging.visible = true
  return { branches, hanging, puffs }
}

export function addAncientTrees(scene: Scene, sky: ReturnType<typeof addForestSky>['uniforms']) {
  let disposed = false
  const ownedTextures = new Set<Texture>()
  const fallback = createFallbackBarkMaps()
  ownedTextures.add(fallback.normalMap)
  ownedTextures.add(fallback.roughnessMap)

  let barkTex: Texture
  if (typeof document !== 'undefined') {
    barkTex = new TextureLoader().load(barkUrl, (tex: Texture) => {
      if (disposed) return
      const derived = deriveBarkMapsFromImage(tex.image as CanvasImageSource)
      if (!derived) return
      ownedTextures.add(derived.normalMap)
      ownedTextures.add(derived.roughnessMap)
      material.normalMap = derived.normalMap
      material.roughnessMap = derived.roughnessMap
      material.needsUpdate = true
    })
    barkTex.colorSpace = SRGBColorSpace
    barkTex.wrapS = barkTex.wrapT = RepeatWrapping
    barkTex.anisotropy = 4
  } else {
    barkTex = makeNeutralDataTexture(58, 124, 72, 255)
    barkTex.colorSpace = SRGBColorSpace
  }
  ownedTextures.add(barkTex)

  const material = new MeshStandardMaterial({
    map: barkTex,
    normalMap: fallback.normalMap,
    roughnessMap: fallback.roughnessMap,
    vertexColors: true,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.55,
  })
  material.normalScale.set(1.25, 1.25)
  material.onBeforeCompile = (shader: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }) => {
    Object.assign(shader.uniforms, sky)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vForest;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvForest = (modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vForest;\n' + skyShader)
      .replace('#include <map_fragment>', 'vec4 bark = texture2D(map, vMapUv);')
      .replace('#include <color_fragment>', '')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 up = inverseTransformDirection(normal, viewMatrix);
        // 由真實線性樹皮 RGB 推導亮度與苔蘚綠遮罩（100% 像素對齊，不再誤用舊程序通道或 bark.a）。
        float barkLum = dot(bark.rgb, vec3(0.299, 0.587, 0.114));
        float texMoss = smoothstep(0.02, 0.24, (bark.g - bark.b) * 0.95 + (bark.g - bark.r) * 0.35);
        float moss = clamp(texMoss * 0.72 + smoothstep(0.18, 0.72, up.y * 0.55 + vColor.g + (vColor.r - 0.5) * 0.18) * 0.55, 0.0, 1.0);
        float cave = pow(max(vColor.r, 0.0), 1.45) * mix(0.55, 1.16, smoothstep(0.03, 0.32, barkLum));
        vec3 barkTint = mix(vec3(0.92, 0.98, 0.90), vec3(1.06, 1.02, 0.88), vColor.b);
        vec3 mossLift = mix(vec3(0.09, 0.26, 0.05), vec3(0.24, 0.38, 0.08), clamp(up.y * 0.5 + 0.5, 0.0, 1.0));
        diffuseColor.rgb = mix(bark.rgb * barkTint * 1.18, max(bark.rgb * 1.15, mossLift * 1.1), moss * 0.38) * cave;
        roughnessFactor = clamp(mix(roughnessFactor, 0.96, moss * 0.55), 0.74, 0.98);`)
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          // 谷心天光由上方滲入，沿樹緣與苔蘚形成暖色透光（PBR 下收斂強度避免過曝觸發 Bloom）。
          vec3 gap = normalize(vec3(-vForest.x, 5., -3.));
          float shaft = exp(-abs(vForest.x)*.085)*smoothstep(-9., 9., vForest.y);
          float rim = pow(clamp(1.0 - abs(dot(normal, normalize(vViewPosition + vec3(0.0, 0.0, 1e-6)))), 0.0, 1.0), 2.4);
          float sunlit = clamp(dot(up,gap)*.65+.35, 0., 1.);
          outgoingLight += directionalLights[0].color*diffuseColor.rgb*sunlit*vColor.r*(.10+shaft*.45+rim*(.30+moss*.50));
        #endif
        outgoingLight *= mix(.5, 1.15, smoothstep(-7., 8., vForest.y));
        float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        if (peak > 0.98) outgoingLight *= (0.98 + 0.04 * (1.0 - exp(-(peak - 0.98)))) / peak;
        #include <opaque_fragment>`)
      // 遠景保留淡淡樹影，不讓濃霧完全抹平景深。
      .replace('#include <fog_fragment>', `
        #ifdef USE_FOG
          vec3 unfogged = gl_FragColor.rgb;
          #include <fog_fragment>
          gl_FragColor.rgb = mix(unfogged, gl_FragColor.rgb, mix(.87, 1., smoothstep(38., 44., vFogDepth)));
          // 段切換時樹已在濃霧外。先換成畫面上的雲空色，走近才顯出樹冠。
          float cover = smoothstep(fogFar*.7,fogFar,vFogDepth);
          if (cover > 0.) {
            vec4 sky = forestSky(vForest-cameraPosition);
            // 與天空球相同順序套用 toneMapping 與輸出色彩轉換：RT 下維持 linear，直出下轉為輸出色域以對齊 fogColor。
            #if defined( TONE_MAPPING )
              sky.rgb = toneMapping(sky.rgb);
            #endif
            sky = linearToOutputTexel(sky);
            vec3 shown = mix(fogColor,sky.rgb,sky.a);
            gl_FragColor.rgb = mix(gl_FragColor.rgb,shown,cover);
          }
        #endif`)
  }
  let vinesReady = false
  let forestVisible = true
  let vinesTex: Texture | null = null
  if (typeof document !== 'undefined') {
    vinesTex = new TextureLoader().load(vinesUrl, () => {
      if (disposed) return
      vinesReady = true
      forestVines.visible = forestVisible
    })
    vinesTex.colorSpace = SRGBColorSpace
    ownedTextures.add(vinesTex)
  }
  const vineMat = new MeshStandardMaterial({
    map: vinesTex, transparent: false, alphaTest: .25, depthWrite: true, side: DoubleSide, roughness: .95
  })
  const vineGeo = createCrossedVineGeometry()
  const { branches: forestBranches, hanging: forestVines, puffs: forestPuffs } = buildAncientCrown(material, vineGeo, vineMat)
  forestVines.visible = false
  const crownSpecs: AncientCrownSpecs = { forestPuffs }
  scene.add(forestBranches, forestVines)
  const trees = TREES.map((tree, index) => {
    const mesh = new Mesh(growTree(tree, index), material)
    mesh.position.set(tree[0], 2, tree[1])
    scene.add(mesh)
    return mesh
  })
  const setForestVisible = (visible: boolean) => {
    if (visible === forestVisible) return
    forestVisible = visible
    forestBranches.visible = visible
    forestVines.visible = visible && vinesReady
    for (const tree of trees) tree.visible = visible
  }
  return { trees, crownSpecs, setForestVisible, dispose() {
    disposed = true
    for (const tree of trees) { scene.remove(tree); tree.geometry.dispose() }
    scene.remove(forestBranches, forestVines)
    forestBranches.geometry.dispose()
    forestVines.dispose()
    vineGeo.dispose()
    for (const tex of ownedTextures) tex.dispose()
    ownedTextures.clear()
    for (const item of [material, vineMat]) item.dispose()
  } }
}
