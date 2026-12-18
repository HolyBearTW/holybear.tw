import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group,
  InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, SphereGeometry, Vector2, Vector3, type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { route, type Pose } from './forestVillage'

type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }
export type HenesysPathsDispose = (() => void) & { setNight: (dark: boolean, bloom?: boolean) => void }

const STD_MAT_KEYS = new Set([
  'color', 'roughness', 'metalness', 'envMapIntensity', 'flatShading', 'vertexColors',
  'side', 'transparent', 'opacity', 'alphaTest', 'depthWrite', 'map', 'emissive',
  'emissiveIntensity', 'toneMapped',
])

export const HENESYS_ENTRY_Z = 1.28
export type HenesysStop = {
  key: string
  zh: string
  en: string
  progress: number
  from: number
  to: number
}

// 座標為眼位。往右門廊回程時 yaw 繼續往負值展開，避免插值時反向轉一整圈。
const poses: Pose[] = [
  // 0–11 左門廊、菇菇鐘，沿草盤外側轉向公園。
  [-.88, -.33, HENESYS_ENTRY_Z, -1.571, -.14],
  [-1.42, -.33, 1.28, -1.67, -.13],
  [-1.80, -.33, 1.355, -1.94, -.12],
  [-2.40, -.31, 1.56, -1.916, -.10],
  [-3.10, -.26, 1.905, -1.82, -.09],
  [-3.40, -.23, 2.04, -1.97, -.12],
  [-3.68, -.20, 2.25, -1.70, -.14],
  [-3.89, -.16, 2.61, -2.56, -.12],
  [-4.04, -.12, 2.99, -2.79, -.10],
  [-4.20, -.07, 3.45, -2.72, -.08],
  [-4.55, 0, 4.05, -2.54, -.07],
  [-5.21, .11, 4.74, -2.36, -.06],

  // 12–26 直穿拱門，沿噴水池前的踏石繞至長椅後方。
  [-6.417190, .265, 6.120982, -2.303, -.08],
  [-7.569929, .394, 7.157173, -2.303, -.08],
  [-8.276447, .47, 7.792257, -2.303, -.08],
  [-9.027587, .423, 8.467453, -2.303, -.08],
  [-9.362254, .423, 8.768282, -2.303, -.08],
  [-9.901438, .40, 9.252952, -2.303, .16],
  [-10.120831, .40, 9.450163, -2.303, .10],
  [-9.896627, .40, 9.894046, -3.85, .08],
  [-9.694065, .40, 10.478400, -3.53, .04],
  [-9.691469, .40, 11.094592, -3.23, -.05],
  [-9.870956, .40, 11.672765, -3.00, -.09],
  [-10.179716, .40, 12.152001, -2.98, -.13],
  [-10.367352, .40, 12.683714, -3.39, -.08],
  [-10.189233, .40, 13.128684, -3.79, -.06],
  [-9.583062, .405, 13.713284, -3.90, -.05],

  // 27–39 從公園側門沿外圍向西，在黃菇屋正門迴轉。
  [-9.20, .545, 14.48, -3.29, -.03],
  [-9.43, .665, 15.13, -2.44, -.03],
  [-10.16, .775, 15.44, -1.78, -.03],
  [-11.10, .935, 15.42, -1.56, -.03],
  [-12.30, 1.07, 15.23, -1.68, -.03],
  [-13.50, 1.18, 15.21, -1.93, -.04],
  [-14.41, 1.20, 15.48, -2.20, -.05],
  [-14.92, 1.20, 16.16, -2.386, -.08],
  [-14.30, 1.20, 16.97, -3.89, -.05],
  [-13.54, 1.22, 17.48, -4.20, -.04],
  [-12.73, 1.32, 17.67, -4.74, .02],
  [-11.50, 1.49, 17.50, -4.91, .10],
  [-10.15, 1.62, 17.41, -4.79, .17],

  // 40–54 先看風車全景，再升至塔門草盤，經雙喇叭屋前轉往東側。
  [-8.74, 1.67, 16.95, -5.35, .18],
  [-7.94, 1.71, 15.91, -4.84, .24],
  [-7.12, 1.78, 15.26, -3.58, .32],
  [-6.42, 1.88, 15.59, -3.07, .34],
  [-5.92, 1.98, 16.47, -3.64, .26],
  [-5.34, 2, 17.22, -4.23, .11],
  [-4.40, 1.97, 16.98, -5.17, .08],
  [-3.80, 1.92, 15.95, -4.87, .12],
  [-1.60, 1.80, 15.28, -4.32, .10],
  [.20, 1.80, 15.32, -4.08, .10],
  [1.20, 1.80, 15.58, -3.75, .08],
  [1.85, 1.80, 16.10, -3.258, .01],
  [2.18, 1.80, 17.24, -3.45, .05],
  [2.96, 1.80, 17.87, -4.25, .05],
  [4.64, 1.78, 17.96, -4.63, .04],

  // 55–64 半木屋的正門偏離草盤中心，天藍屋和商店之間只留一座橋寬。
  [6.62, 1.68, 17.48, -4.54, .03],
  [8.43, 1.60, 17.10, -3.92, .01],
  [10.13, 1.60, 16.98, -3.78, -.06],
  [11.24, 1.60, 16.25, -5.03, -.04],
  [11.38, 1.51, 15.28, -6.05, -.02],
  [11.32, 1.39, 14.23, -5.75, -.02],
  [11.68, 1.27, 12.92, -5.02, -.02],
  [12.32, 1.20, 12.00, -4.48, -.03],
  [13.05, 1.20, 11.31, -4.35, -.06],
  [13.62, 1.20, 10.45, -5.69, -.02],

  // 65–73 繞過商店外側，從門前斜望武器架，於原右線終點接回。
  [13.90, 1.05, 9.19, -6.48, 0],
  [13.72, .86, 7.68, -6.94, 0],
  [12.85, .64, 6.15, -7.32, 0],
  [11.54, .45, 5.29, -7.98, 0],
  [10.52, .34, 5.19, -8.53, 0],
  [9.48, .25, 5.46, -9.38, .03],
  [8.45, .25, 6.04, -9.43, .04],
  [7.72, .25, 6.49, -8.88, .03],
  [7.1281, .25, 6.6626, -7.96, .02],

  // 74–85 逆行右線，穿過藍屋與起點蘑菇屋之間，回到同一塊門廊地板。
  [6.46, .25, 6.22, -7.38, .08],
  [5.89, .19, 5.79, -7.109, .10],
  [5.16, .06, 5.09, -7.105, .09],
  [4.66, -.02, 4.32, -6.785, -.05],
  [4.24, -.10, 3.42, -6.765, -.06],
  [3.89, -.16, 2.77, -6.805, -.08],
  [3.57, -.21, 2.26, -6.925, -.08],
  [3.10, -.26, 1.905, -7.385, -.09],
  [2.40, -.31, 1.56, -7.465, -.10],
  [1.80, -.33, 1.355, -7.485, -.12],
  [1.42, -.33, 1.28, -7.755, -.13],
  [.88, -.33, HENESYS_ENTRY_Z, -Math.PI * 2.5, -.14],
]

export const henesysLoop: ReturnType<typeof route> = route(poses)
const stops = [
  [0, 'porchLeft', '門廊左', 'Left Porch'],
  [6, 'clock', '菇菇鐘', 'Mushroom Clock'],
  [18, 'cupid', '邱比特公園', 'Cupid Park'],
  [34, 'yellow', '灰磚黃菇屋', 'Yellow Brick Mushroom House'],
  [43, 'windmill', '黃菇風車', 'Yellow Mushroom Windmill'],
  [51, 'orange', '雙喇叭橘菇屋', 'Twin-Horn Mushroom House'],
  [57, 'halfTimber', '半木尖頂屋', 'Half-Timbered House'],
  [63, 'blue', '天藍蘑菇屋', 'Sky Blue Mushroom House'],
  [71, 'shop', '武器商店', 'Weapon & Armor Shop'],
  [85, 'porchRight', '門廊右', 'Right Porch'],
] as const

export const HENESYS_STOPS: HenesysStop[] = stops.map(([index, key, zh, en], i) => {
  const progress = henesysLoop.progressOf(index)
  const from = i === 0 ? 0 : (henesysLoop.progressOf(stops[i - 1][0]) + progress) / 2
  const to = i === stops.length - 1 ? 1 : (progress + henesysLoop.progressOf(stops[i + 1][0])) / 2
  return { key, zh, en, progress, from, to }
})

export const HENESYS_ROPE_U = 0.8453
export const HENESYS_SHORT_U = 0.8767

// 支橋整體前進單位向量（梯底眼位 -> 主橋接點，用於端點方向進入判斷）。
export const ROPE_BRIDGE_DIR: readonly [number, number] = [-0.2771, 0.9608]
export const SHORT_BRIDGE_DIR: readonly [number, number] = [0.5961, 0.8029]

// 支橋 A：u = 0 精確重合 villageClimbs[3].pose(0)，u = 1 精確重合 henesysLoop.pose(0.8453)。
export const ropeBridge: ReturnType<typeof route> = route([
  [11.4500, -0.4000, 3.4000, -3.0736,  0.06],
  [11.3219, -0.1750, 3.8442, -3.0736,  0.08],
  [11.1937,  0.0800, 4.2884, -3.0736,  0.05],
  [11.0656,  0.3450, 4.7325, -2.5371, -0.06],
  [10.9375,  0.3816, 5.1767, -2.0006, -0.14],
])

// 支橋 B：u = 0 精確重合 villageClimbs[1].pose(0)，u = 1 精確重合 henesysLoop.pose(0.8767)。
export const shortBridge: ReturnType<typeof route> = route([
  [7.2200, -1.1400, 4.1800, 2.5902,  0.06],
  [7.5302, -0.8204, 4.5044, 2.5902,  0.10],
  [7.9013, -0.3456, 4.8788, 2.5902,  0.08],
  [8.1931,  0.2136, 5.2767, 2.8506, -0.05],
  [8.5547,  0.2496, 5.9777, 3.1111, -0.14],
])

export const HENESYS_CONNECTORS = {
  shortBridge: {
    route: shortBridge,
    joinU: HENESYS_SHORT_U,
    dir: SHORT_BRIDGE_DIR,
    climbIndex: 1 as const,
  },
  ropeBridge: {
    route: ropeBridge,
    joinU: HENESYS_ROPE_U,
    dir: ROPE_BRIDGE_DIR,
    climbIndex: 3 as const,
  },
} as const

// 北緣 x/z、南緣 x/z、橋面高度。入口貼合原有門廊，過了信箱和鳥屋才展至 1.4 m。
const entrySections = [
  [1.66, 1.170, 1.66, 1.775, -1.724],
  [2.40, 1.170, 2.40, 1.960, -1.710],
  [2.83, 1.170, 2.60, 2.130, -1.687],
] as const

// 東側兩座灰石階梯支橋在北側 (side = 0) 的護欄開口圓 [centerX, centerZ, radius]。
const connectorOpenings = [
  [10.9769, 4.6592, 0.770],
  [8.2818, 5.4345, 0.627],
] as const

type ConnectorSpec = {
  rowStart: number
  rowEnd: number
  midEdge: readonly [number, number, number]
  fwdDir: readonly [number, number]
  rDir: readonly [number, number]
  halfW: number
  railHalfW: number
  platTopY: number
  apronTopY: number
  sBot: number
  sApronNorth: number
  steps: number
  underEndY: number
  beamW: number
  beamS0: number
  beamY0: number
  beamS1: number
  beamY1: number
  postS: number
  postTopY: number
  postBotY: number
}

const connectorSpecs: readonly ConnectorSpec[] = [
  {
    rowStart: 161,
    rowEnd: 165,
    midEdge: [10.9833, -1.0150, 4.5777],
    fwdDir: [-0.0679, 0.9977],
    rDir: [-0.9977, -0.0679],
    halfW: 0.67,
    railHalfW: 0.61,
    platTopY: -1.490,
    apronTopY: -1.0244,
    sBot: -1.095,
    sApronNorth: -0.319,
    steps: 3,
    underEndY: -1.260,
    beamW: 0.48,
    beamS0: -1.06,
    beamY0: -1.56,
    beamS1: -0.14,
    beamY1: -1.235,
    postS: -0.42,
    postTopY: -1.420,
    postBotY: -11.5,
  },
  {
    rowStart: 169,
    rowEnd: 173,
    midEdge: [8.2442, -1.1530, 5.3595],
    fwdDir: [0.5239, 0.8518],
    rDir: [-0.8518, 0.5239],
    halfW: 0.65,
    railHalfW: 0.60,
    platTopY: -2.170,
    apronTopY: -1.1564,
    sBot: -1.320,
    sApronNorth: -0.032,
    steps: 5,
    underEndY: -1.410,
    beamW: 0.46,
    beamS0: -1.28,
    beamY0: -2.23,
    beamS1: -0.06,
    beamY1: -1.44,
    postS: -0.48,
    postTopY: -1.780,
    postBotY: -6.5,
  },
]

// 圓台中心、半徑、開口側。外圈搭上草盤頂緣，避開門墊、花圃和風車前的矮石牆。
export const HENESYS_LANDINGS = [
  [-4.2844, -1.55, 2.2551, .55, 0],
  [-15.0240, -.20, 16.3148, .81, 0],
  [-5.9706, .60, 17.1420, .925, 0],
  [2.2004, .40, 18.0646, 1.04, 0],
  [10.2548, .20, 17.1752, .90, 0],
  [13.3045, -.20, 11.2477, .85, 0],
  [7.3011, -1.15, 6.9175, .90, 1],
] as const
const paving = [0xc0c7ce, 0xa9b2bc, 0x949ea8]
type Section = [Vector3, Vector3]

export function addHenesysPaths(parent: Object3D, pbr?: PbrLike): HenesysPathsDispose {
  const paths = new Group()
  paths.name = 'Henesys Stone Bridges'
  const resources = new Set<BufferGeometry | Material | InstancedMesh>()
  // 僅釋放本檔自行建立的材質；pbr.create() 回傳的材質由 pbr 統一 dispose，避免 double-dispose。
  const createStd = (opts: Record<string, unknown>): MeshStandardMaterial => {
    if (pbr) return pbr.create(opts)
    const params: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(opts)) {
      if (STD_MAT_KEYS.has(key) && value !== undefined) params[key] = value
    }
    const mat = new MeshStandardMaterial(params)
    resources.add(mat)
    return mat
  }

  // 灰石橋已具實體切割鋪路石，必掛 stone-carved 絕不用 stone-cobble。
  const masonryMat = createStd({
    kind: 'stone-carved',
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.0,
    normalScale: 0.95,
    tileScale: 0.9,
    albedoStrength: 0.62,
    envMapIntensity: 0.65,
    triplanar: true,
  })
  const stoneMat = createStd({
    kind: 'stone-carved',
    roughness: 0.86,
    metalness: 0.0,
    normalScale: 0.9,
    tileScale: 0.95,
    albedoStrength: 0.60,
    envMapIntensity: 0.62,
    triplanar: true,
  })
  const metalMat = createStd({
    kind: null,
    roughness: 0.36,
    metalness: 0.62,
    envMapIntensity: 0.80,
    triplanar: false,
  })
  const capMat = createStd({
    kind: 'mushroom-cap',
    roughness: 0.62,
    metalness: 0.0,
    normalScale: 0.35,
    tileScale: 1.2,
    albedoStrength: 0.25,
    envMapIntensity: 0.78,
    triplanar: true,
  })
  const foliageMat = createStd({
    kind: 'meadow-grass',
    roughness: 0.82,
    metalness: 0.0,
    normalScale: 0.30,
    tileScale: 1.4,
    albedoStrength: 0.24,
    envMapIntensity: 0.55,
    triplanar: true,
  })
  // 燈泡本體暖金色 0xffdf88 改由 instanceColor 攜帶，glow.color 以 HDR 乘數觸發溫柔暖金 Bloom（low 檔無 Bloom 時降至 1.0）。
  const glow = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
  glow.color.setScalar(1.38)
  resources.add(glow)

  const box = new BoxGeometry()
  // 僅供石柱身／柱帽／柱基使用（嚴禁套用於 17.8m 長橋墩、6mm 重疊短護欄或薄鋪路石）。
  const postBox = new RoundedBoxGeometry(1, 1, 1, 1, 0.055)
  const disc = new CylinderGeometry(1, 1, 1, 24)
  const leaf = new SphereGeometry(1, 6, 4)
  const bulb = new SphereGeometry(1, 10, 7)
  const cap = new LatheGeometry([
    new Vector2(0, 0), new Vector2(.119, 0), new Vector2(.127, .018),
    new Vector2(.102, .066), new Vector2(.057, .093), new Vector2(0, .104),
  ], 12)
  resources.add(box)
  resources.add(postBox)
  resources.add(disc)
  resources.add(leaf)
  resources.add(bulb)
  resources.add(cap)

  // 方柱、欄杆、橋墩、燈球及植栽依（幾何 × 材質）合批。
  const batches = new Map<BufferGeometry, Map<Material, { matrix: Matrix4; color: number }[]>>()
  const part = new Object3D()
  function putWith(mat: Material, geo: BufferGeometry, color: number, p: Vector3, dy: number,
    w: number, h: number, d: number, yaw = 0, pitch = 0, roll = 0) {
    part.position.copy(p)
    part.position.y += dy
    part.scale.set(w, h, d)
    part.rotation.set(pitch, yaw, roll, 'YXZ')
    part.updateMatrix()
    let byMat = batches.get(geo)
    if (!byMat) {
      byMat = new Map()
      batches.set(geo, byMat)
    }
    let list = byMat.get(mat)
    if (!list) {
      list = []
      byMat.set(mat, list)
    }
    list.push({ matrix: part.matrix.clone(), color })
  }
  const put = (geo: BufferGeometry, color: number, p: Vector3, dy: number,
    w: number, h: number, d: number, yaw = 0, pitch = 0, roll = 0) =>
    putWith(stoneMat, geo, color, p, dy, w, h, d, yaw, pitch, roll)

  // 彎道內外側的石塊長度不同。共用相鄰斷面裁切楔形石塊，整座橋的砌石只畫一次。
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const tint = new Color()
  function stone(a: Vector3, b: Vector3, c: Vector3, d: Vector3, color: number,
    top: number, bottom: number, endTop = top, endBottom = bottom) {
    tint.setHex(color)
    const corners = [a, b, c, d]
    for (const face of [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1],
      [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) {
      const offset = positions.length / 3
      for (const i of face) {
        const j = i % 4, p = corners[j]
        const atEnd = j === 1 || j === 2
        const y = i < 4 ? (atEnd ? endTop : top) : (atEnd ? endBottom : bottom)
        positions.push(p.x, p.y + y, p.z)
        colors.push(tint.r, tint.g, tint.b)
      }
      indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3)
    }
  }

  for (const [x, y, z, radius] of HENESYS_LANDINGS) {
    const center = new Vector3(x, y, z)
    put(disc, 0x68717e, center, -.148, radius, .19, radius)
    put(disc, 0xc0c7ce, center, -.007, radius * .62, .044, radius * .62)
    const rim = (a: number, r: number) => new Vector3(x + Math.sin(a) * r, y, z + Math.cos(a) * r)
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8 + .007, b = (i + 1) * Math.PI / 8 - .007
      stone(rim(a, radius), rim(b, radius), rim(b, radius * .63), rim(a, radius * .63),
        paving[i % 3], .015, -.113)
    }
  }

  const across = ([a, b]: Section, t: number) => a.clone().lerp(b, t)
  const point = (u: number) => {
    const [x, y, z] = henesysLoop.pose(u)
    return new Vector3(x, y - 1.4, z)
  }

  // 公園內 15–26 完全沿用原有踏石。按實際弧長排磚，轉頭造成的進度差不影響柱距。
  for (const [start, end] of [[4, 15], [26, 81]]) {
    const left = start === 4
    const first = henesysLoop.progressOf(start), last = henesysLoop.progressOf(end)
    const slices = Math.ceil((last - first) * henesysLoop.length / .04)
    const step = (last - first) / slices
    const distance = [0]
    let prev = point(first)
    for (let i = 1; i <= slices; i++) {
      const p = point(first + i * step)
      distance.push(distance[i - 1] + p.distanceTo(prev))
      prev = p
    }
    const length = distance[slices], rows = Math.round(length / .32)
    const centers: Vector3[] = []
    let k = 1
    for (let i = 0; i <= rows; i++) {
      const s = length * i / rows
      while (k < slices && distance[k] < s) k++
      const u = first + step * (k - 1 + (s - distance[k - 1]) / (distance[k] - distance[k - 1]))
      centers.push(point(u))
    }
    // 前後各取三排石板定切線，讓急彎內側的砌縫仍依序展開。
    const sections: Section[] = centers.map((p, i) => {
      const dir = centers[Math.min(rows, i + 3)].clone().sub(centers[Math.max(0, i - 3)])
      const side = new Vector3(dir.z, 0, -dir.x).setLength(.70)
      return [p.clone().sub(side), p.clone().add(side)]
    })
    const sign = left ? -1 : 1
    const porch: Section[] = entrySections.map(([ax, az, bx, bz, y]) =>
      [new Vector3(sign * ax, y, az), new Vector3(sign * bx, y, bz)])
    if (left) {
      sections[0] = [new Vector3(-3.3991, -1.66, 1.2721), new Vector3(-2.8009, -1.66, 2.5379)]
      sections.unshift(...porch)
    } else {
      sections[rows] = [new Vector3(3.4559, -1.66, 1.3022), new Vector3(2.7441, -1.66, 2.5078)]
      sections.push(...porch.reverse())
    }

    const count = sections.length - 1
    // 門廊端避開屋腳苔岩，公園端預留三排薄板搭接草盤。
    const startPier = left ? porch.length + 2 : 3, endPier = left ? count - 3 : rows - 2
    const spans = Math.round((endPier - startPier) * length / rows / 4.8)
    const piers = Array.from({ length: spans + 1 }, (_, i) =>
      startPier + Math.round((endPier - startPier) * i / spans))
    for (const i of piers) {
      const [a, b] = sections[i]
      const yaw = Math.atan2(a.z - b.z, b.x - a.x)
      for (const t of [.19, .81]) {
        const p = across(sections[i], t)
        const height = p.y - .22 + 18
        put(box, 0x656e7a, p, -.22 - height / 2, .31, height, .39, yaw)
        put(box, 0x89939e, p, -.64, .42, .96, .51, yaw)
        for (const y of [-.35, -1.13, -2.35, -3.57, -4.79])
          put(box, 0x79828d, p, y, .45, .12, .54, yaw)
      }
    }

    let span = 0
    for (let i = 0; i < count; i++) {
      const a = sections[i], b = sections[i + 1]
      const approach = left ? i >= endPier : i < startPier
      const entry = left ? i < startPier : i >= endPier
      stone(across(a, .026), across(b, .026), across(b, .974), across(a, .974),
        0x596371, -.035, approach ? (left ? -.055 : -.07) : -.19)
      const narrow = a[0].distanceTo(a[1]) < 1.1 || b[0].distanceTo(b[1]) < 1.1
      const seams = narrow ? [0, .34, .66, 1] : (i % 2 ? [0, .28, .66, 1] : [0, .18, .53, .82, 1])
      const shift = narrow ? 0 : Math.sin(i * 2.4) * .034
      for (let j = 1; j < seams.length; j++) {
        const lo = j === 1 ? 0 : seams[j - 1] + shift + .005
        const hi = j === seams.length - 1 ? 1 : seams[j] + shift - .005
        const p = across(a, lo), q = across(b, lo), r = across(b, hi), s = across(a, hi)
        const cx = (p.x + q.x + r.x + s.x) / 4, cz = (p.z + q.z + r.z + s.z) / 4
        if (HENESYS_LANDINGS.some(([lx, , lz, lr]) => Math.hypot(cx - lx, cz - lz) < lr - .04)) continue
        const tL = Math.min(.04, Math.max(.014, .0055 / Math.max(.05, p.distanceTo(q))))
        const tR = Math.min(.04, Math.max(.014, .0055 / Math.max(.05, s.distanceTo(r))))
        stone(p.clone().lerp(q, tL), q.lerp(p, tL), r.clone().lerp(s, tR), s.lerp(r, tR),
          paving[(i + j * 2 + Math.floor(i / 4)) % 3], 0, -.035)
      }

      // 兩墩間的拱腹逐塊下收，拱腳落在墩帽上。園口薄石板直接搭接島面。
      if (entry || approach) continue
      if (i === piers[span + 1]) span++
      const t = (i - piers[span]) / (piers[span + 1] - piers[span])
      const next = (i + 1 - piers[span]) / (piers[span + 1] - piers[span])
      const h = -.27 - .69 * (2 * t - 1) ** 2, k = -.27 - .69 * (2 * next - 1) ** 2
      stone(across(a, .09), across(b, .09), across(b, .91), across(a, .91), 0x515a68, -.195, h, -.195, k)
      for (const offset of [.06, .76]) {
        const p = across(a, offset), q = across(b, offset)
        const r = across(b, offset + .18), s = across(a, offset + .18)
        const tA = Math.min(.08, .007 / Math.max(.05, p.distanceTo(q)))
        const tB = Math.min(.08, .007 / Math.max(.05, s.distanceTo(r)))
        stone(p.clone().lerp(q, tA), q.lerp(p, tA), r.clone().lerp(s, tB), s.lerp(r, tB),
          i % 2 ? 0x75818c : 0x687382, h + .055, h - .105, k + .055, k - .105)
      }
    }

    for (const side of [0, 1]) {
      // 只在朝向草盤的一側留通道。與主吊橋相鄰的入口北側不重複設欄。
      const edge = sections.map(section => across(section, side ? .94 : .06))
      const open = edge.slice(0, count).map((p, i) => {
        if (!side && (left ? i < porch.length : i >= rows)) return true
        const mid = p.clone().lerp(edge[i + 1], .5)
        if (!side && !left && connectorOpenings.some(([x, z, r]) => Math.hypot(mid.x - x, mid.z - z) < r)) return true
        return HENESYS_LANDINGS.some(([x, , z, r, opening]) =>
          side === opening && Math.hypot(mid.x - x, mid.z - z) < r + .08)
      })
      let sincePost = 0, nextLamp = side ? 5.7 : 1.9
      for (let i = 0; i <= count; i++) {
        const before = i > 0 && !open[i - 1], after = i < count && !open[i]
        if (!before && !after) continue
        const p = edge[i], q = edge[after ? i + 1 : i - 1]
        const yaw = Math.atan2(q.x - p.x, q.z - p.z)
        const len = p.distanceTo(q)
        if (after) {
          const mid = p.clone().lerp(q, .5), pitch = Math.asin((p.y - q.y) / len)
          const e = (i & 1) * .014
          put(box, 0x7d8690, mid, -.015, .14 - e, .18 - e, len + .018, yaw, pitch)
          putWith(metalMat, box, 0x414956, mid, .295, .047 - e, .051 - e, len + .012, yaw, pitch)
          put(box, 0xbfc7ce, mid, .55, .098 - e, .082 - e, len + .012, yaw, pitch)
        }
        if (!before || !after || (sincePost >= 1.48 && !open[i + 1] && i < count - 1)) {
          sincePost = 0
          put(postBox, 0x89949f, p, .355, .132, .54, .132, yaw)
          put(postBox, 0xcbd2d8, p, .637, .185, .073, .185, yaw)
          put(postBox, 0xa9b2bc, p, .114, .17, .093, .17, yaw)
          const walked = (i - (left ? porch.length : 0)) * length / rows
          if (walked >= nextLamp - .76 && walked < length - .6) {
            putWith(glow, bulb, 0xffdf88, p, .762, .091, .106, .091)
            putWith(capMat, cap, 0xf48839, p, .826, 1, 1, 1)
            for (let n = 0; n < 4; n++) {
              const angle = yaw + n * Math.PI / 2
              const spot = new Vector3(p.x + .094 * Math.sin(angle), p.y, p.z + .094 * Math.cos(angle))
              putWith(capMat, leaf, 0xffe9bc, spot, .895, .021, .012, .022, angle, .76)
            }
            nextLamp += 7.6
          }
          if (i % 3 === 0 && walked > .5 && walked < length - .5) {
            const vine = p.clone().lerp(sections[i][side], 1.28)
            putWith(foliageMat, box, 0x376745, vine, -.161, .022, .41, .022)
            for (let j = 0; j < 3; j++) {
              const dx = (j % 2 ? -1 : 1) * .041
              const bud = new Vector3(vine.x + dx * Math.cos(yaw), vine.y, vine.z - dx * Math.sin(yaw))
              putWith(foliageMat, leaf, j === 1 ? 0x77b64d : 0x439054, bud, -.11 - .105 * j, .054, .089, .029, yaw, 0, dx * 14)
            }
          }
        }
        sincePost += len
      }
    }

    // 東側兩座灰石階梯支橋（長繩梯底 ropeBridge 與右短梯底 shortBridge），直接沿用石磚與實例批次。
    if (!left) {
      const edge0 = sections.map(section => across(section, .06))
      for (const spec of connectorSpecs) {
        const [mx, , mz] = spec.midEdge
        const fwd = new Vector3(spec.fwdDir[0], 0, spec.fwdDir[1]).normalize()
        const right = new Vector3(spec.rDir[0], 0, spec.rDir[1]).normalize()
        const toWorld = (s: number, w: number, y: number) =>
          new Vector3(mx + s * fwd.x + w * right.x, y, mz + s * fwd.z + w * right.z)
        const spanS = spec.sApronNorth - spec.sBot
        const tread = spanS / spec.steps
        const riser = (spec.apronTopY - spec.platTopY) / (spec.steps + 1)
        const yUnderStart = spec.platTopY - .006
        const yUnder = (s: number) => yUnderStart + (spec.underEndY - yUnderStart) * ((s - spec.sBot) / spanS)
        const bodyHalfW = spec.halfW - .014

        // 1. 實體踏階：表層 3 塊交錯鋪石 + 內縮實心石砌底框（兼踢面，防共面且零透空）。
        for (let k = 1; k <= spec.steps; k++) {
          const s0 = spec.sBot + (k - 1) * tread
          const s1 = spec.sBot + k * tread
          const topY = spec.platTopY + k * riser
          const sA = s0 + .005, sB = s1 - .003
          const seams = k % 2 ? [-1, -.30, .36, 1] : [-1, -.36, .30, 1]
          for (let j = 0; j < 3; j++) {
            const wL = j === 0 ? -spec.halfW : seams[j] * spec.halfW + .005
            const wR = j === 2 ? spec.halfW : seams[j + 1] * spec.halfW - .005
            stone(
              toWorld(sA, wR, topY), toWorld(sB, wR, topY),
              toWorld(sB, wL, topY), toWorld(sA, wL, topY),
              paving[(k + j * 2) % 3], 0, -.035,
            )
          }
          const mA = s0 + .011
          const mB = k === spec.steps ? spec.sApronNorth + .004 : s1 + .011
          const botA = k === 1 ? yUnderStart : yUnder(mA)
          const botB = yUnder(mB)
          stone(
            toWorld(mA, bodyHalfW, 0), toWorld(mB, bodyHalfW, 0),
            toWorld(mB, -bodyHalfW, 0), toWorld(mA, -bodyHalfW, 0),
            0x596371, topY - .025, botA, topY - .025, botB,
          )
        }

        // 2. 頂部楔形過渡板／貼緣收頭板：逐排貼合主橋北緣折線並保持 >= 6 mm 防共面淨距。
        const apronCount = spec.rowEnd - spec.rowStart
        const apronNorthS = spec.sApronNorth + .005
        const apronBodyNorthS = spec.sApronNorth + .004
        for (let m = 0; m < apronCount; m++) {
          const rIdx = spec.rowStart + m
          const w0 = -spec.halfW + (m / apronCount) * spec.halfW * 2
          const w1 = -spec.halfW + ((m + 1) / apronCount) * spec.halfW * 2
          const wL = m === 0 ? w0 : w0 + .004
          const wR = m === apronCount - 1 ? w1 : w1 - .004
          const sEast = sections[rIdx][0].clone().addScaledVector(fwd, -.006)
          const sWest = sections[rIdx + 1][0].clone().addScaledVector(fwd, -.006)
          const edgeLen = Math.max(.05, sEast.distanceTo(sWest))
          const tL = m === 0 ? 0 : .004 / edgeLen
          const tR = m === apronCount - 1 ? 0 : .004 / edgeLen
          const pSouthEast = sEast.clone().lerp(sWest, tL)
          const pSouthWest = sWest.clone().lerp(sEast, tR)
          stone(
            toWorld(apronNorthS, wR, spec.apronTopY),
            pSouthWest,
            pSouthEast,
            toWorld(apronNorthS, wL, spec.apronTopY),
            paving[(spec.steps + 1 + m) % 3], 0, -.035, -.006, -.041,
          )

          // 下方連續楔形底板：頂面低於表層底面 6 mm，左右外緣內縮 14 mm，南緣再退 2 mm。
          const bWL = m === 0 ? w0 + .014 : w0
          const bWR = m === apronCount - 1 ? w1 - .014 : w1
          const bEastRaw = sections[rIdx][0].clone().addScaledVector(fwd, -.008)
          const bWestRaw = sections[rIdx + 1][0].clone().addScaledVector(fwd, -.008)
          const bEdgeLen = Math.max(.05, bEastRaw.distanceTo(bWestRaw))
          const bEast = m === 0 ? bEastRaw.clone().lerp(bWestRaw, .014 / bEdgeLen) : bEastRaw
          const bWest = m === apronCount - 1 ? bWestRaw.clone().lerp(bEastRaw, .014 / bEdgeLen) : bWestRaw
          stone(
            toWorld(apronBodyNorthS, bWR, spec.apronTopY),
            bWest,
            bEast,
            toWorld(apronBodyNorthS, bWL, spec.apronTopY),
            0x596371, -.041, -.196, -.047, -.196,
          )
        }

        // 3. 兩側低石護欄與下端入口石柱（直鎖主橋端柱，兩端各縮 0.072 m 淨離柱身 6 mm）。
        for (const sideIdx of [0, 1] as const) {
          const wSign = sideIdx ? 1 : -1
          const pBot = toWorld(spec.sBot, wSign * spec.railHalfW, spec.platTopY + .018)
          const pTop = edge0[sideIdx ? spec.rowEnd : spec.rowStart]
          const yaw = Math.atan2(pTop.x - pBot.x, pTop.z - pBot.z)
          const totalLen = pBot.distanceTo(pTop)
          const railLen = totalLen - .144
          const mid = pBot.clone().lerp(pTop, .5)
          const pitch = Math.asin((pBot.y - pTop.y) / totalLen)
          put(box, 0x7d8690, mid, -.015, .144, .18, railLen, yaw, pitch)
          putWith(metalMat, box, 0x414956, mid, .295, .041, .045, railLen, yaw, pitch)
          put(box, 0xbfc7ce, mid, .55, .098, .081, railLen, yaw, pitch)

          put(postBox, 0x89949f, pBot, .355, .132, .54, .132, yaw)
          put(postBox, 0xcbd2d8, pBot, .637, .185, .073, .185, yaw)
          put(postBox, 0xa9b2bc, pBot, .114, .17, .093, .17, yaw)
          const footH = (pBot.y + .0675) - (spec.platTopY - .025)
          put(box, 0x7d8690, pBot, .0675 - footH / 2, .16, footH, .16, yaw)
        }

        // 4. 下方斜托樑與懸空段灰石支撐短柱（貫入林谷岩層，配石質束帶）。
        const bridgeYaw = Math.atan2(fwd.x, fwd.z)
        for (const wSign of [-1, 1] as const) {
          const b0 = toWorld(spec.beamS0, wSign * spec.beamW, spec.beamY0 - .10)
          const b1 = toWorld(spec.beamS1, wSign * spec.beamW, spec.beamY1 - .10)
          const bMid = b0.clone().lerp(b1, .5)
          const bLen = b0.distanceTo(b1)
          const bPitch = Math.asin((b0.y - b1.y) / bLen)
          put(box, wSign < 0 ? 0x515a68 : 0x687382, bMid, 0, .18, .20, bLen, bridgeYaw, bPitch)

          const pTopPt = toWorld(spec.postS, wSign * spec.beamW, spec.postTopY)
          const postH = spec.postTopY - spec.postBotY
          put(box, 0x656e7a, pTopPt, -postH / 2, .24, postH, .24, bridgeYaw)
          for (let dy = -.45; spec.postTopY + dy > spec.postBotY + .4; dy -= 1.2) {
            put(box, 0x79828d, pTopPt, dy, .30, .10, .30, bridgeYaw)
          }
        }
      }
    }
  }

  const stonework = new BufferGeometry()
  stonework.setAttribute('position', new Float32BufferAttribute(positions, 3))
  stonework.setAttribute('color', new Float32BufferAttribute(colors, 3))
  stonework.setIndex(indices)
  stonework.computeVertexNormals()
  const masonry = new Mesh(stonework, masonryMat)
  masonry.castShadow = true
  masonry.receiveShadow = true
  paths.add(masonry)
  resources.add(stonework)
  for (const [geometry, byMat] of batches) {
    for (const [material, pieces] of byMat) {
      const mesh = new InstancedMesh(geometry, material, pieces.length)
      pieces.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, tint.setHex(color))
      })
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      const isGlow = material === glow
      mesh.castShadow = !isGlow
      mesh.receiveShadow = !isGlow
      if (isGlow) mesh.userData.noShadow = true
      paths.add(mesh)
      resources.add(mesh)
    }
  }
  parent.add(paths)
  const dispose = (() => {
    parent.remove(paths)
    for (const resource of resources) resource.dispose()
    resources.clear()
  }) as HenesysPathsDispose
  dispose.setNight = (dark: boolean, bloom = true) => {
    glow.color.setScalar(bloom ? (dark ? 1.55 : 1.38) : 1.0)
  }
  return dispose
}
