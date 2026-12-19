import {
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  SphereGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three'
import xmasPineUrl from '../assets/xmas-pine.webp?url'
import xmasGiftwrapUrl from '../assets/xmas-giftwrap.webp?url'
import xmasWreathUrl from '../assets/xmas-wreath.webp?url'
import xmasPoinsettiaUrl from '../assets/xmas-poinsettia.webp?url'
import xmasHollyUrl from '../assets/xmas-holly.webp?url'
import xmasVelvetUrl from '../assets/xmas-velvet.webp?url'
import xmasBaubleUrl from '../assets/xmas-bauble.webp?url'
import xmasTreeSkirtUrl from '../assets/xmas-treeskirt.webp?url'
import xmasCandyCaneUrl from '../assets/xmas-candycane.webp?url'
import xmasSnowFluffUrl from '../assets/xmas-snow-fluff.webp?url'
import atlas3BrassUrl from '../assets/atlas3-brass.webp?url'
import newyearFoilUrl from '../assets/newyear-foil.webp?url'
import atlas3BarrelUrl from '../assets/atlas3-barrel.webp?url'
import atlas3BarkUrl from '../assets/atlas3-bark.webp?url'
import atlas2PotUrl from '../assets/atlas2-pot.webp?url'

// 與 forestCabin.ts / forestCabinAppliances.ts 完全對齊的空間基準
const FLOOR_Y = -1.73
const PI = Math.PI
const TAU = PI * 2

// 聖小熊蘑菇屋溫馨童話聖誕調色盤
const RED = 0xc62e36
const RED_DARK = 0x8e1e26
const RED_BRIGHT = 0xd93b42
const PINE_MID = 0x2d7a4c
const GOLD = 0xe8bf5a
const SNOW = 0xf7f2e8
const SOIL = 0x4a3123

// 四組交替呼吸串燈（暖金、暖紅、翠綠、冰白）
const BULB_BASE_HEX = [0xffe082, 0xff6b6b, 0x72e596, 0xd8f3ff] as const
const BULB_PHASES = [0, PI * 0.5, PI, PI * 1.5] as const

const UP = new Vector3(0, 1, 0)
const TMP_POS = new Vector3()
const TMP_SCALE = new Vector3()
const TMP_QUAT = new Quaternion()
const TMP_QUAT_A = new Quaternion()
const TMP_QUAT_B = new Quaternion()

/** 與 forestMonsters.ts 一致的台灣時間 12/4–12/25 聖誕檔期判斷（12/26 起自動恢復）。 */
export function isChristmasSeason(now = Date.now()): boolean {
  const tw = new Date(now + 8 * 3600_000)
  const day = tw.getUTCDate()
  return tw.getUTCMonth() === 11 && day >= 4 && day <= 25
}

type MatteKind =
  | 'sphere'
  | 'cone'
  | 'cyl'
  | 'leaf'
  | 'bauble'
  | 'velvetBall'
  | 'velvetBox'
  | 'foilBall'
  | 'foilBox'
  | 'brassCone'
  | 'brassBall'
  | 'brassCyl'
  | 'barrelCyl'
  | 'barkCyl'
  | 'potCyl'
  | 'poinsettia'
  | 'holly'
  | 'skirt'
  | 'snowFluffBall'
  | 'snowFluffSkirt'
type InstanceItem = { matrix: Matrix4; color: number }

/** 建立正五角星立體幾何（原點置於幾何中心，供樹頂緩慢自轉）。 */
function createStarGeometry(outerR: number, innerR: number, depth: number): ExtrudeGeometry {
  const shape = new Shape()
  for (let i = 0; i < 10; i++) {
    const angle = PI / 2 + (i * PI) / 5
    const r = i % 2 === 0 ? outerR : innerR
    const x = Math.cos(angle) * r
    const y = Math.sin(angle) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 1,
  })
  geo.center()
  return geo
}

/** 局部平面座標轉世界座標（對應 Three.js rotation.y = yaw：+X → (cos,-sin), +Z → (sin,cos)）。 */
function localToWorldXZ(cx: number, cz: number, yaw: number, lx: number, lz: number): [number, number] {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return [cx + lx * c + lz * s, cz - lx * s + lz * c]
}

/** 建立單色或斜螺旋紅白條紋圓管（TubeGeometry，兩端微收斂封口以避免平切斷面與自共面）。 */
function buildColoredTube(
  points: Vector3[],
  tubularSegments: number,
  radius: number,
  radialSegments: number,
  colorAt: (u: number, v: number, out: Color) => void,
  taperEnds = false,
): BufferGeometry {
  const curve = new CatmullRomCurve3(points)
  const geo = new TubeGeometry(curve, tubularSegments, radius, radialSegments, false)
  const pos = geo.attributes.position as Float32BufferAttribute
  const uv = geo.attributes.uv as Float32BufferAttribute
  const stride = radialSegments + 1
  if (taperEnds) {
    const center = new Vector3()
    const shrinkRing = (ringIdx: number, u: number, factor: number) => {
      curve.getPointAt(u, center)
      for (let j = 0; j < stride; j++) {
        const idx = ringIdx * stride + j
        pos.setXYZ(
          idx,
          center.x + (pos.getX(idx) - center.x) * factor,
          center.y + (pos.getY(idx) - center.y) * factor,
          center.z + (pos.getZ(idx) - center.z) * factor,
        )
      }
    }
    shrinkRing(0, 0, 0.08)
    shrinkRing(1, 1 / tubularSegments, 0.72)
    shrinkRing(tubularSegments - 1, (tubularSegments - 1) / tubularSegments, 0.72)
    shrinkRing(tubularSegments, 1, 0.08)
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }
  const colors = new Float32Array(pos.count * 3)
  const c = new Color()
  for (let i = 0; i < pos.count; i++) {
    colorAt(uv.getX(i), uv.getY(i), c)
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geo
}

/**
 * 掛載蘑菇屋聖誕裝飾至 `homeCabin`（世界座標與 `forestCabin.ts` 一致，地板 `FLOOR_Y = -1.73`，屋心 `(0, *, 5.55)`）。
 * 若非聖誕檔期（`!force && !isChristmasSeason()`），不建立任何 Mesh 與材質，直接回傳空函式（0 draw calls / 0 記憶體）。
 */
export function addCabinChristmas(parent: Object3D, force = false): {
  update(t: number, paused: boolean): void
  dispose(): void
} {
  if (!force && !isChristmasSeason()) {
    return {
      update() {},
      dispose() {},
    }
  }

  const root = new Group()
  root.name = 'cabinChristmas'
  parent.add(root)

  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  const textures = new Set<Texture>()
  const instances = new Set<InstancedMesh>()

  // 共用基礎幾何（全數以直徑 / 邊長 / 高 = 1 正規化）
  const sphereGeo = new SphereGeometry(0.5, 10, 8)
  const coneGeo = new ConeGeometry(0.5, 1, 24) // 高分段讓生圖松枝紋平滑包覆，不再是低多邊形綠錐
  const cylGeo = new CylinderGeometry(0.5, 0.5, 1, 18)
  const boxGeo = new BoxGeometry()
  const bulbGeo = new SphereGeometry(0.5, 8, 6)
  for (const g of [sphereGeo, coneGeo, cylGeo, boxGeo, bulbGeo]) geometries.add(g)

  // 共用材質（烤漆飾品與多面松葉各共用單一 MeshStandardMaterial，透過 instanceColor 上色）
  const matteMat = new MeshStandardMaterial({ roughness: 0.48, metalness: 0.18, envMapIntensity: 0.55 })
  // 生圖材質（使用者規則：物件外觀靠生圖）松枝/花圈葉面貼圖，instanceColor 只做近白明暗變化
  const texLoader = typeof document !== 'undefined' ? new TextureLoader() : null
  const loadTex = (url: string, rx = 1, ry = 1) => {
    const t = texLoader ? texLoader.load(url) : new Texture()
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(rx, ry)
    textures.add(t)
    return t
  }
  const pineTex = loadTex(xmasPineUrl, 3, 1.6)
  const wreathTex = loadTex(xmasWreathUrl, 1.6, 1.6)
  const giftTex = loadTex(xmasGiftwrapUrl, 1, 1)
  const foliageMat = new MeshStandardMaterial({ map: pineTex, roughness: 0.82, metalness: 0.0, envMapIntensity: 0.4 })
  const leafMat = new MeshStandardMaterial({ map: wreathTex, roughness: 0.85, metalness: 0.0, envMapIntensity: 0.4 })
  const giftMat = new MeshStandardMaterial({ map: giftTex, roughness: 0.55, metalness: 0.05, envMapIntensity: 0.5 })
  // 生圖材質第二批：聖誕紅苞葉/冬青葉/紅絲絨緞帶/亮球雪花紋/樹裙刺繡/拐杖糖條紋
  // instanceColor 只做近白 tint（map×color，避免把生圖色乘暗）
  const poinsettiaTex = loadTex(xmasPoinsettiaUrl, 1.4, 1.4)
  const hollyTex = loadTex(xmasHollyUrl, 1.4, 1.4)
  const velvetTex = loadTex(xmasVelvetUrl, 1.6, 1.6)
  const baubleTex = loadTex(xmasBaubleUrl, 2, 1)
  const skirtTex = loadTex(xmasTreeSkirtUrl, 4, 1)
  const candyTex = loadTex(xmasCandyCaneUrl, 2.5, 1)
  // 升級高質感金屬與自然材質：黃銅金鈴與箍環、金箔緞帶與彩帶、木桶、樹幹、紅陶盆與細緻培養土
  const brassTex = loadTex(atlas3BrassUrl, 1.5, 1.5)
  const foilTex = loadTex(newyearFoilUrl, 1.6, 1.6)
  const ribbonFoilTex = loadTex(newyearFoilUrl, 18, 1)
  const barrelTex = loadTex(atlas3BarrelUrl, 2, 1)
  const barkTex = loadTex(atlas3BarkUrl, 1.5, 4)
  const potTex = loadTex(atlas2PotUrl, 2, 1)
  const soilTex = loadTex(atlas3BarkUrl, 2.2, 2.2)

  const poinsettiaMat = new MeshStandardMaterial({ map: poinsettiaTex, roughness: 0.72, metalness: 0.0, envMapIntensity: 0.4 })
  const hollyMat = new MeshStandardMaterial({ map: hollyTex, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.4 })
  const velvetMat = new MeshStandardMaterial({ map: velvetTex, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.35 })
  const baubleMat = new MeshStandardMaterial({ map: baubleTex, roughness: 0.24, metalness: 0.38, envMapIntensity: 0.75 })
  const skirtMat = new MeshStandardMaterial({ map: skirtTex, roughness: 0.85, metalness: 0.0, envMapIntensity: 0.35 })
  const candyMat = new MeshStandardMaterial({ map: candyTex, roughness: 0.32, metalness: 0.05, envMapIntensity: 0.55 })
  const brassMat = new MeshStandardMaterial({ map: brassTex, roughness: 0.28, metalness: 0.72, envMapIntensity: 0.85 })
  const foilMat = new MeshStandardMaterial({ map: foilTex, roughness: 0.28, metalness: 0.72, envMapIntensity: 0.85 })
  const ribbonMat = new MeshStandardMaterial({ map: ribbonFoilTex, color: 0xfff0c4, roughness: 0.28, metalness: 0.72, envMapIntensity: 0.85 })
  const barrelMat = new MeshStandardMaterial({ map: barrelTex, roughness: 0.74, metalness: 0.04, envMapIntensity: 0.42 })
  const barkMat = new MeshStandardMaterial({ map: barkTex, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.32 })
  const potMat = new MeshStandardMaterial({ map: potTex, roughness: 0.76, metalness: 0.02, envMapIntensity: 0.42 })
  const soilMat = new MeshStandardMaterial({ map: soilTex, color: SOIL, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.18 })
  // 聖誕樹 5 層積雪球、花圈暖白霜點與外圈白毛絨裙邊貼圖（xmas-snow-fluff.webp 四向無縫毛絨／積雪）
  const snowFluffTex = loadTex(xmasSnowFluffUrl, 2, 2)
  const treeSkirtFluffTex = loadTex(xmasSnowFluffUrl, 4, 2)
  const snowFluffMat = new MeshStandardMaterial({
    map: snowFluffTex,
    color: SNOW,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.42,
  })
  const treeSkirtFluffMat = new MeshStandardMaterial({
    map: treeSkirtFluffTex,
    color: SNOW,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.42,
  })

  for (const m of [
    matteMat,
    foliageMat,
    leafMat,
    giftMat,
    poinsettiaMat,
    hollyMat,
    velvetMat,
    baubleMat,
    skirtMat,
    candyMat,
    brassMat,
    foilMat,
    ribbonMat,
    barrelMat,
    barkMat,
    potMat,
    soilMat,
    snowFluffMat,
    treeSkirtFluffMat,
  ]) {
    materials.add(m)
  }

  // 4 組呼吸串燈材質（HDR 峰值 1.35 溫柔跨過 Bloom 門檻）
  const bulbBaseColors = BULB_BASE_HEX.map(hex => new Color(hex))
  const bulbMats = bulbBaseColors.map(base => {
    const mat = new MeshBasicMaterial({ color: base.clone().multiplyScalar(1.35) })
    materials.add(mat)
    return mat
  })

  const matteBuckets: Record<MatteKind, InstanceItem[]> = {
    sphere: [],
    cone: [],
    cyl: [],
    leaf: [],
    bauble: [],
    velvetBall: [],
    velvetBox: [],
    foilBall: [],
    foilBox: [],
    brassCone: [],
    brassBall: [],
    brassCyl: [],
    barrelCyl: [],
    barkCyl: [],
    potCyl: [],
    poinsettia: [],
    holly: [],
    skirt: [],
    snowFluffBall: [],
    snowFluffSkirt: [],
  }
  const bulbBuckets: Matrix4[][] = [[], [], [], []]

  const pose = new Group()

  function pushMatte(
    kind: MatteKind,
    color: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    pose.position.set(x, y, z)
    pose.rotation.set(rx, ry, rz, 'XYZ')
    pose.scale.set(sx, sy, sz)
    pose.updateMatrix()
    matteBuckets[kind].push({ matrix: pose.matrix.clone(), color })
  }

  /** 以局部座標系（先套用 Y 軸 yaw，再套用局部 XYZ 旋轉）推入霧面零件。 */
  function pushLocal(
    kind: MatteKind,
    color: number,
    cx: number,
    cy: number,
    cz: number,
    yaw: number,
    lx: number,
    ly: number,
    lz: number,
    sx: number,
    sy: number,
    sz: number,
    lrx = 0,
    lry = 0,
    lrz = 0,
  ) {
    const [wx, wz] = localToWorldXZ(cx, cz, yaw, lx, lz)
    TMP_POS.set(wx, cy + ly, wz)
    TMP_QUAT_A.setFromAxisAngle(UP, yaw)
    pose.rotation.set(lrx, lry, lrz, 'XYZ')
    TMP_QUAT_B.setFromEuler(pose.rotation)
    TMP_QUAT.copy(TMP_QUAT_A).multiply(TMP_QUAT_B)
    TMP_SCALE.set(sx, sy, sz)
    const m = new Matrix4().compose(TMP_POS, TMP_QUAT, TMP_SCALE)
    matteBuckets[kind].push({ matrix: m, color })
  }

  function pushBulb(channel: number, x: number, y: number, z: number, dia: number) {
    const idx = ((channel % 4) + 4) % 4
    TMP_POS.set(x, y, z)
    TMP_QUAT.identity()
    TMP_SCALE.set(dia, dia, dia)
    bulbBuckets[idx].push(new Matrix4().compose(TMP_POS, TMP_QUAT, TMP_SCALE))
  }

  function mountMesh(mesh: Mesh<BufferGeometry, Material>) {
    mesh.castShadow = false
    mesh.receiveShadow = false
    mesh.userData.noShadow = true
    geometries.add(mesh.geometry)
    materials.add(mesh.material)
    root.add(mesh)
  }

  /** 立體紅絲絨蝴蝶結（局部 +Z 為正面，左右垂帶前後錯開 6 mm 防 Z-fighting）。 */
  function addBow(
    cx: number,
    cy: number,
    cz: number,
    yaw: number,
    lx: number,
    ly: number,
    lz: number,
    scale: number,
    color = RED,
    accent = RED_DARK,
  ) {
    // 中央結球（生圖紅絲絨，近白 tint；accent 深一階）
    pushLocal('velvetBall', accent === RED_DARK ? 0xc9a9a9 : 0xffffff, cx, cy, cz, yaw, lx, ly, lz + 0.014 * scale, 0.044 * scale, 0.040 * scale, 0.036 * scale)
    // 左右微翹膨脹環翼
    for (const s of [-1, 1]) {
      pushLocal(
        'velvetBall', color === RED ? 0xffffff : 0xf2e2e2, cx, cy, cz, yaw,
        lx + s * 0.046 * scale, ly + 0.012 * scale, lz + 0.008 * scale,
        0.074 * scale, 0.046 * scale, 0.030 * scale,
        0, -s * 0.22, s * 0.28,
      )
    }
    // 左右斜垂帶（以 Z 偏移 >= 6 mm 錯開避免同向共面）
    pushLocal(
      'velvetBox', color === RED ? 0xffffff : 0xf2e2e2, cx, cy, cz, yaw,
      lx - 0.026 * scale, ly - 0.048 * scale, lz - 0.004 * scale,
      0.022 * scale, 0.088 * scale, 0.008 * scale,
      0.08, 0.05, -0.30,
    )
    pushLocal(
      'velvetBox', accent === RED_DARK ? 0xc9a9a9 : 0xffffff, cx, cy, cz, yaw,
      lx + 0.026 * scale, ly - 0.048 * scale, lz + Math.max(0.006, 0.008 * scale),
      0.022 * scale, 0.088 * scale, 0.008 * scale,
      0.08, -0.05, 0.30,
    )
  }

  /** 精緻蓬鬆聖誕花圈（局部 +Z 為正面；18 顆交錯松葉球＋霜點＋冬青漿果＋雙金鈴＋頂部蝴蝶結）。 */
  function addWreath(
    cx: number,
    cy: number,
    cz: number,
    yaw: number,
    radius: number,
    leafDia: number,
    berryCount: number,
    bowScale: number,
    addMiniBulbs = false,
  ) {
    const leafCount = 18
    const depth = leafDia * 0.72
    for (let i = 0; i < leafCount; i++) {
      const a = (i / leafCount) * TAU
      const rOff = ((i % 3) - 1) * leafDia * 0.08
      const r = radius + rOff
      const lx = Math.cos(a) * r
      const ly = Math.sin(a) * r
      const lz = (i & 1 ? 1 : -1) * 0.004
      const sx = leafDia * (i % 2 === 0 ? 1.06 : 0.94)
      const sy = leafDia * (i % 2 === 0 ? 0.96 : 1.04)
      pushLocal('leaf', [0xffffff, 0xe8f0e4, 0xd8e8d0][i % 3], cx, cy, cz, yaw, lx, ly, lz, sx, sy, depth, 0, 0, a)
      // 每 3 顆松葉點綴 1 顆暖白小霜點（微向前凸出並錯角傾轉，避免與松葉球共面）
      if (i % 3 === 1) {
        const sr = r + leafDia * 0.18
        pushLocal(
          'snowFluffBall', 0xffffff, cx, cy, cz, yaw,
          Math.cos(a - 0.12) * sr, Math.sin(a - 0.12) * sr, depth * 0.44,
          leafDia * 0.29, leafDia * 0.23, leafDia * 0.18,
          0.36, -0.28, a + 0.42,
        )
      }
    }
    // 亮紅冬青漿果（避開正頂部蝴蝶結與霜點球）
    for (let i = 0; i < berryCount; i++) {
      const a = PI / 2 + ((i + 0.5) / berryCount) * (TAU - 0.55) + 0.275
      const br = radius + (i % 2 === 0 ? 0.08 : -0.14) * leafDia
      const bDia = leafDia * 0.25
      pushLocal(
        'sphere', i % 3 === 0 ? RED_DARK : RED_BRIGHT, cx, cy, cz, yaw,
        Math.cos(a) * br, Math.sin(a) * br, depth * 0.56,
        bDia, bDia, bDia,
        0.18, i * 0.73, 0.25,
      )
    }
    // 選配迷你呼吸暖光點燈（供門外主花圈）
    if (addMiniBulbs) {
      const count = 6
      for (let i = 0; i < count; i++) {
        const a = PI / 2 + ((i + 0.5) / count) * (TAU - 0.9) + 0.45
        const [wx, wz] = localToWorldXZ(cx, cz, yaw, Math.cos(a) * radius, depth * 0.56)
        pushBulb(i * 2, wx, cy + Math.sin(a) * radius, wz, leafDia * 0.22)
      }
    }
    // 頂部蝴蝶結＋下方雙金色小鈴鐺（向外微擺，獨立歸入高金屬感黃銅材質，不再誤套松枝貼圖）
    const bowY = radius + leafDia * 0.12
    const bowZ = depth * 0.48
    addBow(cx, cy, cz, yaw, 0, bowY, bowZ, bowScale)
    for (const s of [-1, 1]) {
      const bellX = s * leafDia * 0.32
      const bellY = bowY - leafDia * 0.62
      const bellZ = bowZ + 0.008
      const bellD = leafDia * 0.32
      const bellH = leafDia * 0.36
      pushLocal('brassCone', 0xfff3d4, cx, cy, cz, yaw, bellX, bellY, bellZ, bellD, bellH, bellD, 0.10, 0, s * 0.26)
      pushLocal('brassBall', 0xffe2a8, cx, cy, cz, yaw, bellX + s * bellD * 0.15, bellY - bellH * 0.56, bellZ + 0.004, bellD * 0.36, bellD * 0.36, bellD * 0.36, 0.35, s * 0.48, 0.22)
    }
  }

  /** 垂弧松針花環燈串（沿局部 X 軸串接多段微笑弧線，節點掛小紅蝴蝶結，局部 +Z 為正面）。 */
  function addGarland(
    cx: number,
    cy: number,
    cz: number,
    yaw: number,
    knots: readonly number[],
    sags: readonly number[],
    leafDia: number,
    bulbDia: number,
    bowScale: number,
    channelOffset: number,
  ) {
    let bulbSeq = channelOffset
    for (let s = 0; s < knots.length - 1; s++) {
      const x0 = knots[s]
      const x1 = knots[s + 1]
      const span = Math.abs(x1 - x0)
      const sag = sags[s] ?? 0.08
      const leaves = Math.max(7, Math.round(span / (leafDia * 1.15)))
      const startI = s === 0 ? 0 : 1 // 相鄰段共用節點松葉球，避免重複重疊
      for (let i = startI; i <= leaves; i++) {
        const u = i / leaves
        const lx = x0 + (x1 - x0) * u
        const ly = -sag * Math.sin(PI * u)
        const jitterY = ((i % 3) - 1) * leafDia * 0.08
        const lz = (i & 1 ? 1 : -1) * 0.004
        const d = leafDia * (i % 2 === 0 ? 1.04 : 0.92)
        pushLocal('leaf', [0xffffff, 0xe8f0e4, 0xd8e8d0][(s + i) % 3], cx, cy, cz, yaw, lx, ly + jitterY, lz, d * 1.08, d * 0.92, d * 0.86)
        // 點綴少許小紅冬青漿果
        if (i > 0 && i < leaves && i % 4 === 2) {
          const bd = leafDia * 0.28
          pushLocal('sphere', RED_BRIGHT, cx, cy, cz, yaw, lx, ly + jitterY + leafDia * 0.14, d * 0.46, bd, bd, bd)
        }
      }
      const bulbs = Math.max(3, Math.round(span / 0.15))
      for (let b = 0; b < bulbs; b++) {
        const u = (b + 0.5) / bulbs
        const lx = x0 + (x1 - x0) * u
        const ly = -sag * Math.sin(PI * u) - leafDia * 0.46
        const lz = leafDia * 0.48
        const [wx, wz] = localToWorldXZ(cx, cz, yaw, lx, lz)
        pushBulb(bulbSeq++, wx, cy + ly, wz, bulbDia)
      }
    }
    for (const kx of knots) {
      addBow(cx, cy, cz, yaw, kx, 0.008, leafDia * 0.48, bowScale)
    }
  }

  /** 樹下緞帶禮物盒（十字緞帶各外露面皆凸出盒身 >= 8 mm，且兩條緞帶頂底錯開 >= 6 mm 防 Z-fighting）。 */
  function addGiftBox(
    cx: number,
    baseY: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    yaw: number,
    boxColor: number,
    ribbonColor: number,
  ) {
    const midY = baseY + h * 0.5
    // 盒身：生圖禮物紙貼圖盒（boxColor 作 tint，紅紙為主、其餘配色以 tint 區分）
    const bodyMat = giftMat.clone()
    bodyMat.color = new Color(boxColor === RED ? 0xffffff : boxColor).lerp(new Color(0xffffff), boxColor === RED ? 0 : 0.55)
    materials.add(bodyMat)
    const body = new Mesh(boxGeo, bodyMat)
    body.position.set(cx, midY, cz)
    body.rotation.y = yaw
    body.scale.set(w, h, d)
    mountMesh(body)
    const rw = Math.max(0.018, Math.min(w, d) * 0.20)
    const isVelvetRibbon = ribbonColor === RED || ribbonColor === RED_DARK
    const ribbonKind: MatteKind = isVelvetRibbon ? 'velvetBox' : 'foilBox'
    const bowBallKind: MatteKind = isVelvetRibbon ? 'velvetBall' : 'foilBall'
    const ribbonTint = isVelvetRibbon
      ? (ribbonColor === RED_DARK ? 0xc9a9a9 : 0xffffff)
      : (ribbonColor === GOLD ? 0xfff2cc : ribbonColor)
    // 緞帶 A（沿 Z 繞過前後與頂面）：底 +6 mm、頂 +8 mm、前後各 +8 mm
    const hA = h + 0.002
    const yA = baseY + 0.006 + hA * 0.5
    pushLocal(ribbonKind, ribbonTint, cx, yA, cz, yaw, 0, 0, 0, rw, hA, d + 0.016)
    // 緞帶 B（沿 X 繞過左右與頂面）：底 +12 mm、頂 +16 mm、左右各 +8 mm
    const hB = h + 0.004
    const yB = baseY + 0.012 + hB * 0.5
    pushLocal(ribbonKind, ribbonTint, cx, yB, cz, yaw, 0, 0, 0, w + 0.016, hB, rw)
    // 頂部立體四瓣蝴蝶結＋中央結球（依緞帶色套用紅絲絨或金箔貼圖，消除純色球塊）
    const bowY = baseY + h + 0.024
    const loopR = rw * 0.95
    pushLocal(bowBallKind, ribbonTint, cx, bowY, cz, yaw, 0, 0, 0, rw * 0.85, rw * 0.72, rw * 0.85)
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + PI / 4
      pushLocal(
        bowBallKind, ribbonTint, cx, bowY, cz, yaw,
        Math.cos(a) * loopR * 0.78, loopR * 0.26, Math.sin(a) * loopR * 0.78,
        loopR * 1.15, loopR * 0.65, loopR * 0.70,
        0, -a, 0.38,
      )
    }
  }

  /** 建立局部座標光滑斜螺旋紅白條紋小拐杖糖幾何（兩端收斂封口，零接縫零自共面）。 */
  function createCandyCaneGeometry(): BufferGeometry {
    const pts: Vector3[] = []
    const straightSteps = 6
    const straightLen = 0.056
    for (let i = 0; i <= straightSteps; i++) {
      pts.push(new Vector3(0, 0, -0.036 + (i / straightSteps) * straightLen))
    }
    const hookR = 0.0115
    const hookSteps = 8
    const hookCenterZ = -0.036 + straightLen
    for (let i = 1; i <= hookSteps; i++) {
      const a = PI - (i / hookSteps) * (PI * 1.08)
      pts.push(new Vector3(hookR + hookR * Math.cos(a), 0, hookCenterZ + hookR * Math.sin(a)))
    }
    const redCol = new Color(RED_BRIGHT)
    const whiteCol = new Color(SNOW)
    return buildColoredTube(
      pts,
      28,
      0.0058,
      8,
      (u, v, out) => {
        out.copy(Math.sin((u * 9 + v * 1.5) * TAU) >= 0 ? redCol : whiteCol)
      },
      true,
    )
  }

  // =========================================================================
  // 1. 發光聖誕樹＋樹下 4 個禮物盒（電腦書桌北端旁，(-2.59, -1.73, 5.85)，使用者指定）
  //    總高約 1.97m、星頂 y≈+0.24，遠低於抬高後閣樓樓板底 1.31，不穿二樓；
  //    樹冠半徑 <=0.38，距桌北端/支撐柱(-2.28,6.35)/圓牆皆有淨空，步行碰撞見 MapleForest.vue
  // =========================================================================
  const treeX = -2.59
  const treeZ = 5.85
  const TS = 0.70 // 樹高縮放（原 2.80m 穿樓板 -> 1.96m）

  // 雙層紅絨樹裙圓墊（暖白毛絨外緣距地板 +8 mm，獨立套用 treeSkirtFluffMat 便於直掛 xmas-snow-fluff.webp；鮮紅絨墊微嵌入 +15 mm，頂面錯開 +10 mm）
  pushMatte('snowFluffSkirt', 0xffffff, treeX, FLOOR_Y + 0.015, treeZ, 0.88, 0.014, 0.88)
  pushMatte('skirt', 0xffffff, treeX, FLOOR_Y + 0.0235, treeZ, 0.78, 0.017, 0.78) // 生圖刺繡樹裙

  // 木桶底座（生圖木桶紋）＋雙道黃銅金箍環（凸出桶身 +8 mm，上下緣遠離桶頂底）
  pushMatte('barrelCyl', 0xffffff, treeX, FLOOR_Y + 0.125, treeZ, 0.24, 0.20, 0.24)
  pushMatte('brassCyl', 0xfff0c8, treeX, FLOOR_Y + 0.075, treeZ, 0.256, 0.020, 0.256)
  pushMatte('brassCyl', 0xfff0c8, treeX, FLOOR_Y + 0.175, treeZ, 0.256, 0.020, 0.256)

  // 深棕樹幹（生圖樹皮紋）＋樹頂黃銅小銜接軸
  pushMatte('barkCyl', 0xe8d5c8, treeX, FLOOR_Y + 0.92, treeZ, 0.09, 1.45, 0.09)
  pushMatte('brassCyl', 0xfff0c8, treeX, FLOOR_Y + 1.78, treeZ, 0.024, 0.07, 0.024)

  // 5 層漸層蓬鬆多面松葉（每層主／副兩層錯角 π/10、底面錯高 30 mm 防共面）
  const tiers: readonly {
    base: number
    h: number
    r: number
    mainColor: number
    subColor: number
    snowCount: number
    ornCount: number
    bulbCount: number
  }[] = [
    { base: 0.40, h: 0.80, r: 0.50, mainColor: 0x1f5e3b, subColor: 0x256b43, snowCount: 10, ornCount: 7, bulbCount: 7 },
    { base: 0.82, h: 0.74, r: 0.42, mainColor: 0x246a42, subColor: 0x2d7a4c, snowCount: 8, ornCount: 6, bulbCount: 6 },
    { base: 1.24, h: 0.68, r: 0.34, mainColor: 0x2d7a4c, subColor: 0x348653, snowCount: 7, ornCount: 5, bulbCount: 5 },
    { base: 1.63, h: 0.61, r: 0.25, mainColor: 0x348653, subColor: 0x3c9159, snowCount: 6, ornCount: 4, bulbCount: 4 },
    { base: 1.99, h: 0.57, r: 0.16, mainColor: 0x3c9159, subColor: 0x469f63, snowCount: 5, ornCount: 2, bulbCount: 2 },
  ]

  // 生圖雪花亮球紋，tint 依序對應紅/金/銀/酒紅/金/亮紅（近白化避免乘暗）
  const ornamentColors = [0xffa89e, 0xffe2a0, 0xffffff, 0xcf8a8a, 0xffe2a0, 0xffbcb2] as const
  let ornIdx = 0
  let treeBulbIdx = 0

  const tierTints = [0xdfe8dc, 0xeaf2e6, 0xffffff, 0xffffff, 0xf4f8ee]
  tiers.forEach((rawTier, tIdx) => {
    const tier = { ...rawTier, base: rawTier.base * TS, h: rawTier.h * TS, r: rawTier.r * 0.76,
      mainColor: tierTints[tIdx], subColor: tierTints[Math.min(4, tIdx + 1)] }
    const yawBase = tIdx * 0.23
    pushMatte('cone', tier.mainColor, treeX, FLOOR_Y + tier.base + tier.h * 0.5, treeZ, tier.r * 2, tier.h, tier.r * 2, 0, yawBase)
    const subBase = tier.base + 0.03
    const subH = tier.h - 0.04
    const subR = tier.r - 0.02
    pushMatte('cone', tier.subColor, treeX, FLOOR_Y + subBase + subH * 0.5, treeZ, subR * 2, subH, subR * 2, 0, yawBase + PI / 10)

    // 下緣蓬鬆暖白積雪點綴（獨立套用 snowFluffMat 便於下階段直接掛載 xmas-snow-fluff.webp）
    const snowDia = 0.064 - tIdx * 0.007
    for (let i = 0; i < tier.snowCount; i++) {
      const a = yawBase + (i / tier.snowCount) * TAU + 0.16
      const sr = tier.r * 0.89
      pushMatte(
        'snowFluffBall', 0xffffff,
        treeX + Math.sin(a) * sr,
        FLOOR_Y + tier.base + 0.024 + (i & 1) * 0.006,
        treeZ + Math.cos(a) * sr,
        snowDia * 1.18, snowDia * 0.58, snowDia * 0.96,
        0, a, 0,
      )
    }

    // 亮球（紅／金／銀／酒紅，共 24 顆）
    const ornDia = 0.060 - tIdx * 0.004
    for (let i = 0; i < tier.ornCount; i++) {
      const a = yawBase + (i / tier.ornCount) * TAU + 0.35
      const frac = 0.20 + (i % 2) * 0.14
      const rAtH = tier.r * (1 - frac) + 0.012
      pushMatte(
        'bauble', ornamentColors[ornIdx++ % ornamentColors.length],
        treeX + Math.sin(a) * rAtH,
        FLOOR_Y + tier.base + tier.h * frac,
        treeZ + Math.cos(a) * rAtH,
        ornDia, ornDia, ornDia,
      )
    }

    // 交替呼吸迷你 LED 燈泡（共 24 顆，與亮球錯開半步）
    const bulbDia = 0.036 - tIdx * 0.002
    for (let i = 0; i < tier.bulbCount; i++) {
      const a = yawBase + ((i + 0.5) / tier.bulbCount) * TAU + 0.35
      const frac = 0.32 + (i % 2) * 0.18
      const rAtH = tier.r * (1 - frac) + 0.016
      pushBulb(
        treeBulbIdx++,
        treeX + Math.sin(a) * rAtH,
        FLOOR_Y + tier.base + tier.h * frac,
        treeZ + Math.cos(a) * rAtH,
        bulbDia,
      )
    }
  })

  // 螺旋金箔細彩帶（套用 newyear-foil.webp 呈現立體金屬光澤）＋反相位紅金小珠串（28 顆）
  const spiralPts: Vector3[] = []
  const spiralSteps = 44
  for (let i = 0; i <= spiralSteps; i++) {
    const u = i / spiralSteps
    const a = u * TAU * 3.1 + 0.4
    const ly = (0.50 + u * 1.89) * TS
    const y = FLOOR_Y + ly
    // 依高度查詢各松葉圓錐最大半徑並外偏 10 mm，確保彩帶均勻外露
    let coneR = 0
    for (const t of tiers) {
      const tb = t.base * TS, th = t.h * TS
      if (ly >= tb && ly <= tb + th) coneR = Math.max(coneR, t.r * 0.76 * (1 - (ly - tb) / th))
    }
    const r = Math.max(0.05, coneR + 0.010)
    spiralPts.push(new Vector3(treeX + Math.sin(a) * r, y, treeZ + Math.cos(a) * r))
  }
  const ribbonGeo = new TubeGeometry(new CatmullRomCurve3(spiralPts), 72, 0.010, 6, false)
  const ribbonMesh = new Mesh(ribbonGeo, ribbonMat)
  ribbonMesh.name = 'xmasRibbon'
  mountMesh(ribbonMesh)

  const beadCount = 28
  for (let i = 0; i < beadCount; i++) {
    const u = (i + 0.5) / beadCount
    const a = u * TAU * 2.8 + PI + 0.86
    const ly = (0.55 + u * 1.81) * TS
    let coneR = 0
    for (const t of tiers) {
      const tb = t.base * TS, th = t.h * TS
      if (ly >= tb && ly <= tb + th) coneR = Math.max(coneR, t.r * 0.76 * (1 - (ly - tb) / th))
    }
    const r = Math.max(0.055, coneR + 0.014)
    pushMatte(
      'bauble', i % 2 === 0 ? 0xffbcb2 : 0xffe2a0,
      treeX + Math.sin(a) * r, FLOOR_Y + ly, treeZ + Math.cos(a) * r,
      0.024, 0.024, 0.024,
      0.28, i * 0.55, 0.19,
    )
  }

  // 樹頂發光立體金箔五角星＋柔和呼吸光暈（中心 y = +0.17，星頂 y = +0.275，總高 2.005 m）
  // ExtrudeGeometry UV 為形狀座標（±0.082），放大金箔紋 repeat 讓星面與斜角具清晰金箔紋理
  const starY = FLOOR_Y + 1.89
  const starGeo = createStarGeometry(0.082, 0.036, 0.020)
  const starBaseColor = new Color(0xffe066)
  const starFoilTex = foilTex.clone()
  starFoilTex.repeat.set(8, 8)
  starFoilTex.offset.set(0.5, 0.5)
  starFoilTex.needsUpdate = true
  textures.add(starFoilTex)
  const starMat = new MeshStandardMaterial({
    map: starFoilTex,
    color: 0xffe896,
    emissive: starBaseColor,
    emissiveMap: starFoilTex,
    emissiveIntensity: 1.15,
    roughness: 0.24,
    metalness: 0.72,
    envMapIntensity: 0.9,
  })
  const starMesh = new Mesh(starGeo, starMat)
  starMesh.name = 'christmasTreeStar'
  starMesh.position.set(treeX, starY, treeZ)
  mountMesh(starMesh)

  const haloMat = new MeshBasicMaterial({
    color: 0xfff0a8,
    transparent: true,
    opacity: 0.24 * 0.75,
    depthWrite: false,
  })
  const starHalo = new Mesh(bulbGeo, haloMat)
  starHalo.name = 'christmasTreeStarHalo'
  starHalo.position.set(treeX, starY, treeZ)
  starHalo.scale.setScalar(0.23)
  starHalo.userData.noAo = true
  mountMesh(starHalo)

  // 樹下 4 個不同配色／大小的緞帶禮物盒（全數穩坐紅絨樹裙上方 +6 mm，半徑 <= 0.45 m < 0.52 m）
  const giftBaseY = FLOOR_Y + 0.038
  addGiftBox(treeX + 0.24, giftBaseY, treeZ - 0.16, 0.15, 0.12, 0.13, 0.35, RED, GOLD)
  addGiftBox(treeX + 0.10, giftBaseY, treeZ - 0.30, 0.13, 0.105, 0.12, -0.42, SNOW, RED)
  addGiftBox(treeX + 0.30, giftBaseY, treeZ + 0.08, 0.12, 0.09, 0.105, 0.14, GOLD, RED_DARK)
  addGiftBox(treeX - 0.05, giftBaseY, treeZ - 0.34, 0.115, 0.135, 0.105, -0.28, PINE_MID, GOLD)

  // =========================================================================
  // 2. 3 枚精緻聖誕花圈（門外主雨簷、室內壁爐煙罩、門內拱頂）
  // =========================================================================
  // 2a. 門外小橘菇雨簷前緣正中央（雨簷前緣 z = 1.165，淨空 ~9.7 mm，底 y ≈ 1.10 > 1.02）
  addWreath(0, 1.34, 1.120, PI, 0.175, 0.106, 12, 1.15, true)

  // 2b. 室內壁爐第二層煙罩正中央（壁爐 (2.02, 7.16), yaw = 0.88，煙罩前面 lz = +0.010，淨空 ~8.4 mm）
  const fpX = 2.02
  const fpZ = 7.16
  const fpYaw = 0.88
  const [fpWreathX, fpWreathZ] = localToWorldXZ(fpX, fpZ, fpYaw, 0, 0.010)
  addWreath(fpWreathX, 1.05, fpWreathZ, fpYaw + PI, 0.168, 0.098, 10, 1.05, false)

  // 2c. 門內拱頂正中央小花圈（蜂蜜門框內緣 z = 2.869，淨空 ~10.5 mm，底 y ≈ 1.05 > 1.02）
  addWreath(0, 1.21, 2.902, 0, 0.112, 0.070, 8, 0.78, false)

  // =========================================================================
  // 3. 垂弧松針花環燈串（大書櫃頂緣 3 段微笑弧＋壁爐台前緣 3 段微笑弧）
  // =========================================================================
  // 3a. 大書櫃頂緣（頂板前緣 z = 7.995，淨空 ~8.9 mm）
  addGarland(0, 0.048, 7.960, PI, [-1.22, -0.41, 0.41, 1.22], [0.108, 0.118, 0.108], 0.052, 0.028, 0.62, 0)

  // 3b. 壁爐台前緣（壁爐架前緣 lz = -0.310，既有聖誕襪前緣 lz = -0.320，淨空 ~9.0 mm，避開兩隻聖誕襪）
  const [fpGarX, fpGarZ] = localToWorldXZ(fpX, fpZ, fpYaw, 0, -0.344)
  addGarland(fpGarX, -0.542, fpGarZ, fpYaw + PI, [-0.60, -0.32, 0.32, 0.60], [0.038, 0.094, 0.038], 0.042, 0.024, 0.50, 2)

  // =========================================================================
  // 4. 小圓茶几聖誕桌擺（茶几已移至沙發/電視間 (-0.41, -1.17, 6.74)，頂面 y = -1.144；舊位 (2.36,4.78) 無桌會浮空）
  // =========================================================================
  const tableTopY = FLOOR_Y + 0.56 + 0.026 // -1.144

  // 4a. 迷你聖誕紅盆栽（茶几空位 dx = +0.16, dz = -0.02 → (-0.25, -1.138, 6.72)，距桌面 +6 mm）
  const potX = -0.25
  const potZ = 6.72
  const potBaseY = tableTopY + 0.006 // -1.138
  // 小陶盆身（生圖紅陶紋）＋凸出盆口緣（半徑 +6 mm、頂底高度錯開 >= 6 mm）＋深色細緻培養土（獨立材質不與陶盆混色）
  pushMatte('potCyl', 0xffffff, potX, potBaseY + 0.026, potZ, 0.062, 0.052, 0.062)
  pushMatte('potCyl', 0xffe8dc, potX, potBaseY + 0.049, potZ, 0.074, 0.018, 0.074)
  const soilMesh = new Mesh(sphereGeo, soilMat)
  soilMesh.name = 'xmasPoinsettiaSoil'
  soilMesh.position.set(potX, potBaseY + 0.055, potZ)
  soilMesh.scale.set(0.058, 0.018, 0.058)
  mountMesh(soilMesh)
  // 下層 6 片深綠葉
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    pushLocal(
      'holly', i % 2 === 0 ? 0xdfe8dc : 0xffffff,
      potX, potBaseY + 0.069, potZ, a,
      0.032, 0, 0,
      0.050, 0.010, 0.028,
      0, 0, -0.22,
    )
  }
  // 上層 6 片鮮紅星狀苞葉（與綠葉錯角 30°、微微上翹）
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + PI / 6
    pushLocal(
      'poinsettia', i % 2 === 0 ? 0xffffff : 0xffd9d4,
      potX, potBaseY + 0.080, potZ, a,
      0.028, 0, 0,
      0.046, 0.009, 0.024,
      0, 0, 0.16,
    )
  }
  // 中央 4 顆金黃花蕊
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4
    pushMatte('sphere', 0xf4cf57, potX + Math.cos(a) * 0.006, potBaseY + 0.086, potZ + Math.sin(a) * 0.006, 0.009, 0.009, 0.009)
  }

  // 4b. 2 根紅白斜條紋小拐杖糖（茶几前側空位平躺並排、正向不反轉法線，底面距桌面 +7 mm）
  const caneY = tableTopY + 0.0128
  const caneGeo = createCandyCaneGeometry()
  const caneMesh = new InstancedMesh(caneGeo, candyMat, 2) // 生圖紅白斜條紋
  caneMesh.name = 'xmasCandyCanes'
  const canePoses: readonly [x: number, z: number, yaw: number][] = [
    [-0.362, 6.568, 1.48],
    [-0.370, 6.500, -1.66],
  ]
  canePoses.forEach(([cx, cz, yaw], i) => {
    pose.position.set(cx, caneY, cz)
    pose.rotation.set(0, yaw, 0, 'XYZ')
    pose.scale.set(1, 1, 1)
    pose.updateMatrix()
    caneMesh.setMatrixAt(i, pose.matrix)
  })
  caneMesh.instanceMatrix.needsUpdate = true
  caneMesh.computeBoundingBox()
  caneMesh.computeBoundingSphere()
  instances.add(caneMesh)
  mountMesh(caneMesh)

  // =========================================================================
  // 批次建立 InstancedMesh（各類共用材質合併批次＋4 呼吸串燈，嚴控 Draw Call）
  // =========================================================================
  const matteSpecs: readonly [MatteKind, BufferGeometry, Material, string][] = [
    ['sphere', sphereGeo, matteMat, 'xmasSpheres'],
    ['cone', coneGeo, foliageMat, 'xmasCones'],
    ['cyl', cylGeo, matteMat, 'xmasCylinders'],
    ['leaf', sphereGeo, leafMat, 'xmasLeaves'],
    ['bauble', sphereGeo, baubleMat, 'xmasBaubles'],
    ['velvetBall', sphereGeo, velvetMat, 'xmasVelvetBalls'],
    ['velvetBox', boxGeo, velvetMat, 'xmasVelvetBoxes'],
    ['foilBall', sphereGeo, foilMat, 'xmasFoilBalls'],
    ['foilBox', boxGeo, foilMat, 'xmasFoilBoxes'],
    ['brassCone', coneGeo, brassMat, 'xmasBrassBells'],
    ['brassBall', sphereGeo, brassMat, 'xmasBrassClappers'],
    ['brassCyl', cylGeo, brassMat, 'xmasBrassRings'],
    ['barrelCyl', cylGeo, barrelMat, 'xmasBarrel'],
    ['barkCyl', cylGeo, barkMat, 'xmasTrunk'],
    ['potCyl', cylGeo, potMat, 'xmasPot'],
    ['poinsettia', sphereGeo, poinsettiaMat, 'xmasPoinsettia'],
    ['holly', sphereGeo, hollyMat, 'xmasHolly'],
    ['skirt', cylGeo, skirtMat, 'xmasTreeSkirt'],
    ['snowFluffBall', sphereGeo, snowFluffMat, 'xmasSnowFluffBalls'],
    ['snowFluffSkirt', cylGeo, treeSkirtFluffMat, 'xmasTreeSkirtFluff'],
  ]
  const tmpColor = new Color()
  for (const [kind, geo, mat, name] of matteSpecs) {
    const items = matteBuckets[kind]
    if (items.length === 0) continue
    const mesh = new InstancedMesh(geo, mat, items.length)
    mesh.name = name
    for (let i = 0; i < items.length; i++) {
      mesh.setMatrixAt(i, items[i].matrix)
      tmpColor.setHex(items[i].color)
      mesh.setColorAt(i, tmpColor)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingBox()
    mesh.computeBoundingSphere()
    instances.add(mesh)
    mountMesh(mesh)
  }

  for (let ch = 0; ch < 4; ch++) {
    const mats = bulbBuckets[ch]
    if (mats.length === 0) continue
    const mesh = new InstancedMesh(bulbGeo, bulbMats[ch], mats.length)
    mesh.name = `xmasBulbs${ch}`
    for (let i = 0; i < mats.length; i++) {
      mesh.setMatrixAt(i, mats[i])
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingBox()
    mesh.computeBoundingSphere()
    instances.add(mesh)
    mountMesh(mesh)
  }

  let disposed = false
  return {
    update(t, paused) {
      if (paused || disposed) return
      // 4 組迷你串燈柔和平滑呼吸明暗（0.48..1.00 × 1.35 HDR）
      for (let ch = 0; ch < 4; ch++) {
        const pulse = (0.74 + 0.26 * Math.sin(t * 2.2 + BULB_PHASES[ch])) * 1.35
        bulbMats[ch].color.copy(bulbBaseColors[ch]).multiplyScalar(pulse)
      }
      // 樹頂立體金箔五角星緩慢自轉＋柔和光暈呼吸（保留立體金箔紋理與發光感）
      starMesh.rotation.y = t * 0.75
      starMat.emissiveIntensity = (0.86 + 0.14 * Math.sin(t * 1.9)) * 1.32
      const haloWave = 0.5 + 0.5 * Math.sin(t * 2.1 + 0.6)
      haloMat.opacity = (0.18 + 0.14 * haloWave) * 0.75
      starHalo.scale.setScalar(0.22 + 0.026 * haloWave)
    },
    dispose() {
      if (disposed) return
      disposed = true
      root.removeFromParent()
      for (const mesh of instances) mesh.dispose()
      for (const geo of geometries) geo.dispose()
      for (const mat of materials) mat.dispose()
      for (const t of textures) t.dispose()
      instances.clear()
      geometries.clear()
      materials.clear()
      textures.clear()
    },
  }
}
