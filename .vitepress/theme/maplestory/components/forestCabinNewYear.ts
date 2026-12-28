import {
  AdditiveBlending, BufferAttribute, BufferGeometry, BoxGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry,
  ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D,
  PlaneGeometry, Quaternion, RepeatWrapping, Shape, SphereGeometry, SRGBColorSpace, Texture, TextureLoader,
  TorusGeometry, TubeGeometry, Vector2, Vector3, CanvasTexture,
  Points, PointsMaterial, type Material,
} from 'three'
import newyearBalloonUrl from '../assets/newyear-balloon.webp?url'
import newyearBuntingUrl from '../assets/newyear-bunting.webp?url'
import newyearPartyHatUrl from '../assets/newyear-partyhat.webp?url'
import newyearLabelUrl from '../assets/newyear-label.webp?url'
import newyearFoilUrl from '../assets/newyear-foil.webp?url'
import newyearBannerFabricUrl from '../assets/newyear-bannerfabric.webp?url'
import newyearStreamerUrl from '../assets/newyear-streamer.webp?url'
import atlas3BrassUrl from '../assets/atlas3-brass.webp?url'
import xmasSnowFluffUrl from '../assets/xmas-snow-fluff.webp?url'

// 與 forestCabin.ts / forestCabinAppliances.ts 完全對齊的空間與時區常數
const CZ = 5.55
const FLOOR_Y = -1.73
const TW_OFFSET_MS = 8 * 3600_000
const PI = Math.PI
const TAU = PI * 2

// 優雅跨年配色（深午夜藍、香檳金、香檳白、玫瑰金、霧銀）
const MIDNIGHT = 0x1c2842
const CHAMPAGNE_WHITE = 0xf7ecd2
const BOTTLE_GREEN = 0x164a30
const CHAMPAGNE_LIQUID = 0xf6d87d
const GLASS_TINT = 0xf8f0dc

// 星芒燈柔光色票
const BULB_PALETTE = [
  new Color(0xffe08a), // 暖金
  new Color(0xfff4d8), // 香檳白
  new Color(0xd6ecff), // 微冰藍點綴
  new Color(0xffd39b), // 柔杏金
] as const
// 生圖奶油星紋旗布的 tint（午夜藍/香檳金/香檳白/玫瑰金，近白化避免 map×color 乘暗）
const BUNTING_PALETTE = [0x66799f, 0xffd98a, 0xffffff, 0xf2b8a8] as const
// 氣球表面為生圖午夜藍香檳金流紋，instanceColor 只做近白 tint 變化
const BALLOON_PALETTE = [0xffffff, 0xffe9d6, 0xe8ecff, 0xfff6e0, 0xe2e8f2] as const

const UP = new Vector3(0, 1, 0)
const NOOP_HANDLE = {
  update(_t: number, _paused: boolean): void {},
  dispose(): void {},
}

/** 台灣時間 12/29–1/3 跨年檔期判斷（1/4 起自動恢復，與聖誕 12/4–12/25 零重疊）。 */
export function isNewYearSeason(now = Date.now()): boolean {
  const tw = new Date(now + TW_OFFSET_MS)
  const month = tw.getUTCMonth()
  const day = tw.getUTCDate()
  return (month === 11 && day >= 29) || (month === 0 && day <= 3)
}

/** 依台灣時間回傳即將到來或剛迎來的新年份（12 月回傳 year + 1，其餘回傳 year）。 */
export function newYearTarget(now = Date.now()): number {
  const tw = new Date(now + TW_OFFSET_MS)
  return tw.getUTCFullYear() + (tw.getUTCMonth() === 11 ? 1 : 0)
}

/** 繪製高解析午夜藍香檳金「HAPPY NEW YEAR / {year}」賀歲橫幅貼圖（雙線金框＋四角菱星＋襯線字體）。 */
function createBannerCanvas(year: number, bgImage?: HTMLImageElement): HTMLCanvasElement {
  const w = 1024
  const h = 288
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  // 生圖午夜藍絲絨星光布作底（文字仍由 canvas 繪製，保證可讀；布紋載入後重繪）
  if (bgImage) ctx.drawImage(bgImage, 0, 0, w, h)
  // 深午夜藍絲絨直向漸層（有布紋底時改半透明，透出星光布紋）
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, bgImage ? 'rgba(20, 30, 51, 0.45)' : '#141e33')
  bg.addColorStop(0.5, bgImage ? 'rgba(28, 40, 66, 0.35)' : '#1c2842')
  bg.addColorStop(1, bgImage ? 'rgba(18, 27, 46, 0.55)' : '#121b2e')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // 中央柔和香檳金星暈
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.52, 24, w * 0.5, h * 0.52, w * 0.44)
  glow.addColorStop(0, 'rgba(232, 196, 104, 0.22)')
  glow.addColorStop(0.6, 'rgba(224, 161, 148, 0.06)')
  glow.addColorStop(1, 'rgba(28, 40, 66, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // 外粗內細雙線香檳金邊框（比照 forestBanners.ts）
  ctx.strokeStyle = '#e8c468'
  ctx.lineWidth = 6
  ctx.strokeRect(16, 16, w - 32, h - 32)
  ctx.strokeStyle = '#f2d992'
  ctx.lineWidth = 2
  ctx.strokeRect(28, 28, w - 56, h - 56)

  // 輔助繪製四角菱星（僅用基礎 path API，免依賴 Path2D）
  const drawStar = (cx: number, cy: number, outer: number, inner: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(cx, cy - outer)
    ctx.lineTo(cx + inner, cy - inner)
    ctx.lineTo(cx + outer, cy)
    ctx.lineTo(cx + inner, cy + inner)
    ctx.lineTo(cx, cy + outer)
    ctx.lineTo(cx - inner, cy + inner)
    ctx.lineTo(cx - outer, cy)
    ctx.lineTo(cx - inner, cy - inner)
    ctx.closePath()
    ctx.fill()
  }

  // 四角大菱星＋內側細星芒與微星點
  for (const sx of [62, w - 62]) {
    for (const sy of [60, h - 60]) {
      drawStar(sx, sy, 18, 4.5, '#e8c468')
    }
  }
  const sparkles: readonly [number, number, number, string][] = [
    [136, 92, 7, '#f7ecd2'], [888, 92, 7, '#f7ecd2'],
    [192, 206, 6, '#e0a194'], [832, 206, 6, '#e0a194'],
    [118, 152, 5, '#d2dae4'], [906, 152, 5, '#d2dae4'],
    [252, 188, 4.5, '#e8c468'], [772, 188, 4.5, '#e8c468'],
  ]
  for (const [sx, sy, sr, col] of sparkles) {
    drawStar(sx, sy, sr, sr * 0.28, col)
  }

  // 散落極細香檳白星塵
  ctx.fillStyle = 'rgba(247, 236, 210, 0.55)'
  const dots: readonly [number, number, number][] = [
    [106, 118, 2.2], [160, 68, 1.8], [218, 64, 2.0], [156, 224, 2.2],
    [918, 118, 2.2], [864, 68, 1.8], [806, 64, 2.0], [868, 224, 2.2],
    [304, 58, 1.8], [720, 58, 1.8],
  ]
  for (const [dx, dy, dr] of dots) {
    ctx.beginPath()
    ctx.arc(dx, dy, dr, 0, TAU)
    ctx.fill()
  }

  // 年份左右金色襯線細條
  ctx.fillStyle = '#e8c468'
  ctx.fillRect(198, 198, 186, 3)
  ctx.fillRect(w - 198 - 186, 198, 186, 3)
  drawStar(188, 199.5, 8, 2.4, '#f7ecd2')
  drawStar(w - 188, 199.5, 8, 2.4, '#f7ecd2')

  // 主標與動態年份（優雅襯線字體）
  const serif = "Georgia, 'Times New Roman', serif"
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#f7ecd2'
  ctx.font = `700 66px ${serif}`
  ctx.fillText('HAPPY NEW YEAR', w * 0.5, 108, 780)

  const yearGrad = ctx.createLinearGradient(0, 152, 0, 240)
  yearGrad.addColorStop(0, '#fff3cf')
  yearGrad.addColorStop(0.5, '#e8c468')
  yearGrad.addColorStop(1, '#cf9f48')
  ctx.fillStyle = yearGrad
  ctx.font = `700 84px ${serif}`
  ctx.fillText(String(year), w * 0.5, 198, 280)

  return canvas
}

/** 建立含底端小氣球結的單位高度卵形氣球 LatheGeometry（y ∈ [-0.57, 0.50]，最大半徑 0.42）。 */
function buildBalloonGeometry(): BufferGeometry {
  const pts = [
    new Vector2(0.002, -0.57),
    new Vector2(0.056, -0.565),
    new Vector2(0.032, -0.505),
    new Vector2(0.022, -0.47),
    new Vector2(0.11, -0.41),
    new Vector2(0.24, -0.29),
    new Vector2(0.355, -0.13),
    new Vector2(0.415, 0.05),
    new Vector2(0.42, 0.21),
    new Vector2(0.37, 0.35),
    new Vector2(0.265, 0.445),
    new Vector2(0.13, 0.492),
    new Vector2(0.002, 0.50),
  ]
  const geo = new LatheGeometry(pts, 18)
  geo.computeVertexNormals()
  return geo
}

/** 建立單位高度（y: 0 -> 1）微 S 形彎曲絲帶 TubeGeometry（兩端開口，零端面共面）。 */
function buildRibbonGeometry(): BufferGeometry {
  const curve = new CatmullRomCurve3([
    new Vector3(0, 0, 0),
    new Vector3(0.016, 0.28, 0.008),
    new Vector3(-0.014, 0.62, -0.009),
    new Vector3(0.006, 0.86, 0.004),
    new Vector3(0, 1, 0),
  ])
  return new TubeGeometry(curve, 12, 0.0036, 5, false)
}

/** 建立頂緣中點在原點 (0, 0, 0)、向下垂掛的薄三角形旗片幾何。 */
function buildPennantGeometry(): BufferGeometry {
  const shape = new Shape()
  shape.moveTo(-0.5, 0)
  shape.lineTo(0.5, 0)
  shape.lineTo(0, -1)
  shape.closePath()
  const geo = new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false })
  geo.translate(0, 0, -0.5)
  geo.computeVertexNormals()
  return geo
}

/** 局部座標轉世界座標（與 forestCabin.ts 的 localToWorld 保持一致）。 */
function localToWorld(cx: number, cz: number, yaw: number, lx: number, lz: number): [number, number] {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return [cx + lx * c + lz * s, cz - lx * s + lz * c]
}

type InstanceItem = { matrix: Matrix4; color: number }

interface BalloonSpec {
  anchor: Vector3
  basePos: Vector3
  scale: number
  phase: number
  color: number
  bouquetIdx: number
}

interface BulbSpec {
  pos: Vector3
  radius: number
  baseColor: Color
  phase: number
  speed: number
}

/**
 * 掛載蘑菇屋跨年裝飾至 `homeCabin`（世界座標與 `forestCabin.ts` 一致，地板 `FLOOR_Y = -1.73`，屋心 `(0, *, 5.55)`）。
 * 若非跨年檔期（`!force && !isNewYearSeason()`），不建立任何 Mesh 與材質，直接回傳空函式（0 draw calls / 0 記憶體）。
 */
export function addCabinNewYear(parent: Object3D, force = false): {
  update(t: number, paused: boolean): void
  dispose(): void
} {
  if (!force && !isNewYearSeason()) return NOOP_HANDLE

  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  const textures = new Set<Texture>()
  const instances = new Set<InstancedMesh>()
  let disposed = false

  const root = new Group()
  root.name = 'cabinNewYear'
  parent.add(root)

  // 共用幾何（建立即註冊，確保 dispose() 無遺漏）
  const cylGeo = new CylinderGeometry(0.5, 0.5, 1, 14)
  const ballGeo = new SphereGeometry(0.5, 12, 8)
  const boxGeo = new BoxGeometry(1, 1, 1)
  const coneGeo = new ConeGeometry(0.5, 1, 18)
  const torusGeo = new TorusGeometry(0.5, 0.085, 6, 20)
  const planeGeo = new PlaneGeometry(1, 1)
  const pennantGeo = buildPennantGeometry()
  const bulbGeo = new SphereGeometry(0.5, 8, 6)
  const balloonGeo = buildBalloonGeometry()
  const ribbonGeo = buildRibbonGeometry()
  for (const g of [cylGeo, ballGeo, boxGeo, coneGeo, torusGeo, planeGeo, pennantGeo, bulbGeo, balloonGeo, ribbonGeo]) {
    geometries.add(g)
  }

  // 共用材質
  const texLoader = typeof document !== 'undefined' ? new TextureLoader() : null
  const balloonTex = texLoader ? texLoader.load(newyearBalloonUrl) : new Texture()
  balloonTex.colorSpace = SRGBColorSpace
  balloonTex.wrapS = balloonTex.wrapT = RepeatWrapping
  textures.add(balloonTex)
  const balloonMat = new MeshStandardMaterial({
    map: balloonTex,
    color: 0xffffff,
    roughness: 0.18,
    metalness: 0.12,
    envMapIntensity: 0.85,
    emissive: 0x16120d,
    emissiveIntensity: 0.18,
  })
  const bulbMat = new MeshBasicMaterial({ color: 0xffffff })
  // 生圖材質：三角旗布/派對帽/香檳酒標/金箔/黃銅/玫瑰金彩帶（instanceColor 近白 tint）
  const loadTex = (url: string, rx = 1, ry = 1) => {
    const t = texLoader ? texLoader.load(url) : new Texture()
    t.colorSpace = SRGBColorSpace
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(rx, ry)
    t.anisotropy = 4
    textures.add(t)
    return t
  }
  const buntingTex = loadTex(newyearBuntingUrl, 1, 1)
  const partyHatTex = loadTex(newyearPartyHatUrl, 2, 1)
  const labelTex = loadTex(newyearLabelUrl, 1, 1)
  const foilTex = loadTex(newyearFoilUrl, 1.6, 1.6)
  const brassTex = loadTex(atlas3BrassUrl, 1.6, 1.6)
  const streamerTex = loadTex(newyearStreamerUrl, 1, 3)
  const snowFluffTex = loadTex(xmasSnowFluffUrl, 2, 2)
  const buntingMat = new MeshStandardMaterial({ map: buntingTex, roughness: 0.72, metalness: 0.02, envMapIntensity: 0.4 })
  const partyHatMat = new MeshStandardMaterial({ map: partyHatTex, roughness: 0.55, metalness: 0.08, envMapIntensity: 0.5 })
  const labelMat = new MeshStandardMaterial({ map: labelTex, roughness: 0.5, metalness: 0.18, envMapIntensity: 0.55 })
  const foilMat = new MeshStandardMaterial({ map: foilTex, roughness: 0.28, metalness: 0.72, envMapIntensity: 0.85 })
  const brassMat = new MeshStandardMaterial({ map: brassTex, roughness: 0.28, metalness: 0.72, envMapIntensity: 0.85 })
  const streamerMat = new MeshStandardMaterial({ map: streamerTex, roughness: 0.42, metalness: 0.3, envMapIntensity: 0.6 })
  const snowFluffMat = new MeshStandardMaterial({
    map: snowFluffTex,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.42,
  })
  // 香檳瓶深祖母綠反光玻璃與高腳香檳杯通透淡金玻璃＋杯內微亮香檳液體
  const bottleGlassMat = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.15,
    envMapIntensity: 1.15,
  })
  const champagneGlassMat = new MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.58,
    roughness: 0.12,
    metalness: 0.1,
    depthWrite: false,
    envMapIntensity: 1.15,
  })
  const champagneLiquidMat = new MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xd8a842,
    emissiveIntensity: 0.28,
    roughness: 0.16,
    metalness: 0.08,
    envMapIntensity: 0.85,
  })
  const year = newYearTarget()
  let bannerMat: MeshStandardMaterial
  if (typeof document !== 'undefined') {
    const bannerTex = new CanvasTexture(createBannerCanvas(year))
    bannerTex.colorSpace = SRGBColorSpace
    textures.add(bannerTex)
    bannerMat = new MeshStandardMaterial({
      map: bannerTex,
      color: 0xd8dce4,
      emissiveMap: bannerTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.34,
      roughness: 0.55,
      metalness: 0.08,
      envMapIntensity: 0.25,
    })
    // 生圖絲絨星光布載入後重繪橫幅底圖（HAPPY NEW YEAR/年份文字維持 canvas，保證可讀）
    new TextureLoader().load(newyearBannerFabricUrl, (fabricTex: Texture) => {
      if (disposed) {
        fabricTex.dispose()
        return
      }
      bannerTex.image = createBannerCanvas(year, fabricTex.image as HTMLImageElement)
      bannerTex.needsUpdate = true
      fabricTex.dispose()
    })
  } else {
    bannerMat = new MeshStandardMaterial({
      color: MIDNIGHT,
      roughness: 0.55,
      metalness: 0.08,
      envMapIntensity: 0.25,
    })
  }
  for (const m of [
    snowFluffMat,
    balloonMat,
    bulbMat,
    buntingMat,
    partyHatMat,
    labelMat,
    foilMat,
    brassMat,
    streamerMat,
    bottleGlassMat,
    champagneGlassMat,
    champagneLiquidMat,
    bannerMat,
  ]) {
    materials.add(m)
  }

  const mountMesh = <T extends Mesh | Points>(mesh: T): T => {
    mesh.castShadow = false
    mesh.receiveShadow = false
    mesh.userData.noShadow = true
    geometries.add(mesh.geometry)
    if (Array.isArray(mesh.material)) {
      for (const m of mesh.material) materials.add(m)
    } else {
      materials.add(mesh.material)
    }
    root.add(mesh)
    return mesh
  }

  const mountInstanced = (mesh: InstancedMesh, dynamic = false): InstancedMesh => {
    if (dynamic) {
      mesh.frustumCulled = false
    } else {
      mesh.computeBoundingBox()
      mesh.computeBoundingSphere()
    }
    instances.add(mesh)
    return mountMesh(mesh)
  }

  // 靜態批次收集器
  const ballItems: InstanceItem[] = []
  const torusItems: InstanceItem[] = []
  const pennantItems: InstanceItem[] = []
  const labelItems: InstanceItem[] = []
  const foilItems: InstanceItem[] = []
  const foilBoxItems: InstanceItem[] = []
  const foilBallItems: InstanceItem[] = []
  const brassBoxItems: InstanceItem[] = []
  const brassCylItems: InstanceItem[] = []
  const brassBallItems: InstanceItem[] = []
  const bottleCylItems: InstanceItem[] = []
  const bottleBallItems: InstanceItem[] = []
  const glassCylItems: InstanceItem[] = []
  const glassBallItems: InstanceItem[] = []
  const liquidCylItems: InstanceItem[] = []
  const liquidBallItems: InstanceItem[] = []
  const bannerMatrices: Matrix4[] = []
  const balloons: BalloonSpec[] = []
  const bulbs: BulbSpec[] = []

  const pose = new Object3D()
  const tmpColor = new Color()
  const tmpDir = new Vector3()
  const tmpQuat = new Quaternion()
  const tmpPos = new Vector3()
  const tmpScale = new Vector3()
  const tmpMat = new Matrix4()
  const tmpYawQ = new Quaternion()
  const tmpPitchQ = new Quaternion()

  const pushItem = (
    list: InstanceItem[],
    color: number,
    x: number, y: number, z: number,
    sx: number, sy: number, sz: number,
    rx = 0, ry = 0, rz = 0,
  ) => {
    pose.position.set(x, y, z)
    pose.rotation.set(rx, ry, rz)
    pose.scale.set(sx, sy, sz)
    pose.updateMatrix()
    list.push({ matrix: pose.matrix.clone(), color })
  }

  const pushSegment = (
    list: InstanceItem[],
    color: number,
    p0: Vector3,
    p1: Vector3,
    thickness: number,
  ) => {
    tmpDir.subVectors(p1, p0)
    const len = tmpDir.length()
    if (len < 1e-5) return
    tmpDir.divideScalar(len)
    tmpQuat.setFromUnitVectors(UP, tmpDir)
    tmpPos.addVectors(p0, p1).multiplyScalar(0.5)
    tmpScale.set(thickness, len, thickness)
    tmpMat.compose(tmpPos, tmpQuat, tmpScale)
    list.push({ matrix: tmpMat.clone(), color })
  }

  // === 1. 午夜藍香檳金賀歲橫幅牌（門外雨簷正前緣雙面＋室內壁爐煙罩正中正面）===
  const addBannerPlaque = (
    cx: number, cy: number, cz: number,
    yaw: number,
    w: number, h: number,
    doubleSided: boolean,
    bracketDepth: number,
    rodOffsetY: number,
  ) => {
    // 輔助把局部點轉成世界點（局部 +Z 朝正面）
    const toW = (lx: number, ly: number, lz: number): [number, number, number] => {
      const [wx, wz] = localToWorld(cx, cz, yaw, lx, lz)
      return [wx, cy + ly, wz]
    }

    // 深香檳銅黃銅金屬背板（厚 0.012m，lz ∈ [-0.006, +0.006]）
    const [bx, by, bz] = toW(0, 0, 0)
    pushItem(brassBoxItems, 0x9c8258, bx, by, bz, w, h, 0.012, 0, yaw, 0)

    // 正面貼圖面（lz = +0.012，距背板前表面 6 mm >= 5 mm，法線朝局部 +Z）
    const [fx, fy, fz] = toW(0, 0, 0.012)
    pose.position.set(fx, fy, fz)
    pose.rotation.set(0, yaw, 0)
    pose.scale.set(w - 0.004, h - 0.004, 1)
    pose.updateMatrix()
    bannerMatrices.push(pose.matrix.clone())

    // 背面貼圖面（僅門外雙面，lz = -0.012，距背板後表面 6 mm，繞 Y 轉 π 維持正向可讀）
    if (doubleSided) {
      const [rx, ry, rz] = toW(0, 0, -0.012)
      pose.position.set(rx, ry, rz)
      pose.rotation.set(0, yaw + PI, 0)
      pose.scale.set(w - 0.004, h - 0.004, 1)
      pose.updateMatrix()
      bannerMatrices.push(pose.matrix.clone())
    }

    // 上下香檳金箔外框條（深 0.040m，前後各凸出貼圖面 8 mm，與背板 Y 軸拉開不共面）
    const barH = 0.020
    const barW = w + 0.044
    for (const s of [-1, 1]) {
      const [ux, uy, uz] = toW(0, s * (h * 0.5 + barH * 0.5 + 0.005), 0)
      pushItem(foilBoxItems, 0xfff0c8, ux, uy, uz, barW, barH, 0.040, 0, yaw, 0)
    }

    // 左右深金黃銅外框條（深 0.036m，前後各凸出貼圖面 6 mm，Y 軸嚴格落於上下框條之間）
    const sideW = 0.020
    const sideH = h - 0.002
    for (const s of [-1, 1]) {
      const [sx, sy, sz] = toW(s * (w * 0.5 + sideW * 0.5 + 0.005), 0, 0)
      pushItem(brassBoxItems, 0xffe4a8, sx, sy, sz, sideW, sideH, 0.036, 0, yaw, 0)
    }

    // 頂端黃銅掛桿與左右兩端香檳金箔金珠（比照 forestBanners.ts）
    const rodY = h * 0.5 + barH + rodOffsetY
    const rodLen = w + 0.14
    const [gx, gy, gz] = toW(0, rodY, 0)
    pushItem(brassCylItems, 0xffe4a8, gx, gy, gz, 0.018, rodLen, 0.018, 0, yaw, PI * 0.5)
    for (const s of [-1, 1]) {
      const [px, py, pz] = toW(s * (rodLen * 0.5 + 0.014), rodY, 0)
      pushItem(foilBallItems, 0xfff2cc, px, py, pz, 0.038, 0.038, 0.038)
      // 兩條垂直細吊環柱連接頂框與掛桿（上下各嵌入 0.003m 視覺緊密且圓柱側壁非共面）
      const anchorX = s * (w * 0.34)
      const [hx, hy, hz] = toW(anchorX, h * 0.5 + barH + 0.005 + (rodY - (h * 0.5 + barH + 0.005)) * 0.5, 0)
      pushItem(foilItems, 0xfff0c8, hx, hy, hz, 0.010, rodOffsetY - 0.004, 0.010)
    }

    // 背面水平黃銅短托桿（以兩點向量建構，避免 XYZ Euler 順序忽略 yaw，並與後方既有結構保留 >= 8 mm 淨空）
    if (bracketDepth > 0) {
      const bracketY = h * 0.5 + barH * 0.5 + 0.005
      for (const s of [-1, 1]) {
        const anchorX = s * (w * 0.34)
        const [x0, y0, z0] = toW(anchorX, bracketY, -0.020)
        const [x1, y1, z1] = toW(anchorX, bracketY, -0.020 - bracketDepth)
        pushSegment(brassCylItems, 0xffe0a0, new Vector3(x0, y0, z0), new Vector3(x1, y1, z1), 0.012)
      }
    }
  }

  // 1a. 門外迎賓牌：掛於小橘菇雨簷前緣 z = 1.11（局部 +Z 朝世界 -Z 迎向主吊橋）
  // 牌體寬 0.96, 高 0.24（含外框寬 1.004, y ∈ [1.065, 1.355]），底緣高於門楣 1.02 與硬限 1.05
  // 背面最遠框 z = 1.130，托桿伸至 z = 1.184，距雨簷弧瓦前緣 z = 1.195 淨空 >= 9 mm
  addBannerPlaque(0, 1.21, 1.11, PI, 0.96, 0.24, true, 0.054, 0.024)

  // 1b. 室內主賀歲牌：掛於壁爐煙罩第二段前表面正中（fpX=2.02, fpZ=7.16, fpYaw=0.88，爐口朝局部 -Z）
  // 第二段煙罩前表面在壁爐局部 lz = +0.01（y ∈ [0.17, 0.89]）；牌心置於 lz = -0.030（面向廳心）
  // 背面最遠框 lz = -0.010，托桿伸至 lz = +0.002，距煙罩前表面淨空 8 mm；寬 0.72, 高 0.20
  const fpX = 2.02
  const fpZ = 7.16
  const fpYaw = 0.88
  const [inBx, inBz] = localToWorld(fpX, fpZ, fpYaw, 0, 0.015)
  addBannerPlaque(inBx, 1.05, inBz, fpYaw + PI, 0.72, 0.20, false, 0.012, 0.022)

  // === 2. 兩束優雅漂浮氦氣球（對稱置於大書櫃前方左右空位 (±0.88, FLOOR_Y, 7.32)）===
  // 遠離步行區 (z <= 6.10)、地毯邊緣 (r=1.55)、左右喇叭 (±1.445, 6.76)、大書櫃 (z=7.995) 與壁爐/床/立扇
  const balloonOffsets: readonly [ox: number, oy: number, oz: number, scale: number, phase: number, ax: number, az: number][] = [
    [0.00, 1.82, 0.01, 0.29, 0.0, 0.000, 0.000],     // 主氣球：香檳金（y ≈ +0.21）
    [-0.22, 1.66, 0.10, 0.255, 1.15, -0.024, 0.018], // 玫瑰金（y ≈ -0.07）
    [0.23, 1.69, 0.09, 0.26, 2.35, 0.024, 0.018],    // 午夜藍（y ≈ -0.04）
    [-0.14, 1.40, -0.14, 0.24, 3.6, -0.020, -0.022], // 香檳白（y ≈ -0.33）
    [0.15, 1.43, -0.15, 0.245, 4.9, 0.020, -0.022],  // 霧銀（y ≈ -0.30）
  ]
  const bouquetCenters: readonly [x: number, z: number, mirror: number][] = [
    [-0.88, 7.32, 1],
    [0.88, 7.32, -1],
  ]
  bouquetCenters.forEach(([bx, bz, mirror], bIdx) => {
    // 金色圓盤配重底座（底面 FLOOR_Y + 0.008，距地板 8 mm >= 6 mm 防共面）
    const baseBottom = FLOOR_Y + 0.008
    const baseH = 0.044
    pushItem(foilItems, 0xfff0d0, bx, baseBottom + baseH * 0.5, bz, 0.19, baseH, 0.19) // 生圖金箔配重底座
    // 配重底座頂部收束黃銅金扣球（5 條絲帶沿球肩獨立孔位散開，避免底部管壁重疊共面與打結）
    const knotHubY = baseBottom + baseH + 0.010
    pushItem(brassBallItems, 0xffe2a2, bx, knotHubY, bz, 0.076, 0.036, 0.076)

    balloonOffsets.forEach(([ox, oy, oz, scale, phase, ax, az], i) => {
      const radial = Math.hypot(ax, az)
      const anchorY = knotHubY + (radial < 0.005 ? 0.014 : 0.008)
      balloons.push({
        anchor: new Vector3(bx + ax * mirror, anchorY, bz + az),
        basePos: new Vector3(bx + ox * mirror, FLOOR_Y + oy, bz + oz),
        scale,
        phase: phase + bIdx * 1.7,
        color: BALLOON_PALETTE[i],
        bouquetIdx: bIdx,
      })
    })
  })

  // === 3. 香檳金三角旗串（Bunting）與柔閃暖金星芒燈串 ===
  let buntingColorIdx = 0
  let bulbIdx = 0
  const addBuntingArc = (
    p0: Vector3,
    p1: Vector3,
    sag: number,
    outNormal: Vector3,
    flags: number,
    flagW: number,
    flagH: number,
    ropeSegs: number,
    includeEndBulb: boolean,
  ) => {
    const sample = (u: number, target: Vector3) => {
      target.lerpVectors(p0, p1, u)
      target.y -= 4 * sag * u * (1 - u)
      return target
    }

    // 細黃銅金繩微笑弧線段
    const a = new Vector3()
    const b = new Vector3()
    for (let i = 0; i < ropeSegs; i++) {
      sample(i / ropeSegs, a)
      sample((i + 1) / ropeSegs, b)
      pushSegment(brassCylItems, 0xffe4a8, a, b, 0.0055)
    }

    // 計算旗面朝向四元數（局部 +Z 對齊 outNormal，局部 -Y 朝下）
    const yaw = Math.atan2(outNormal.x, outNormal.z)
    tmpYawQ.setFromAxisAngle(UP, yaw)
    const pt = new Vector3()
    const tan = new Vector3()
    const localRight = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
    for (let i = 0; i < flags; i++) {
      const u = (i + 0.5) / flags
      sample(u, pt)
      sample(Math.min(1, u + 0.01), b)
      sample(Math.max(0, u - 0.01), a)
      tan.subVectors(b, a).normalize()
      const slope = Math.asin(Math.max(-0.5, Math.min(0.5, tan.y))) * (tan.dot(localRight) >= 0 ? 1 : -1)
      tmpPitchQ.setFromAxisAngle(new Vector3(0, 0, 1), slope * 0.65)
      tmpQuat.copy(tmpYawQ).multiply(tmpPitchQ)
      // 旗片頂緣微下移 0.003m 緊貼金繩下方並沿 outNormal 偏移 0.001m
      tmpPos.copy(pt).addScaledVector(outNormal, 0.001)
      tmpPos.y -= 0.003
      tmpScale.set(flagW, flagH, 0.005)
      tmpMat.compose(tmpPos, tmpQuat, tmpScale)
      pennantItems.push({ matrix: tmpMat.clone(), color: BUNTING_PALETTE[buntingColorIdx++ % BUNTING_PALETTE.length] })
    }

    // 沿弧線掛迷你柔閃星芒燈泡（位於旗片間隙，略往前偏移 0.008m 避免與旗片共面）
    const bulbCount = flags + (includeEndBulb ? 1 : 0)
    for (let i = 0; i < bulbCount; i++) {
      const u = i / flags
      const bp = sample(u, new Vector3())
      bp.addScaledVector(outNormal, 0.008)
      bp.y -= 0.012
      bulbs.push({
        pos: bp,
        radius: 0.0125,
        baseColor: BULB_PALETTE[bulbIdx % BULB_PALETTE.length],
        phase: bulbIdx * 0.93,
        speed: 1.9 + (bulbIdx % 4) * 0.35,
      })
      bulbIdx++
    }
  }

  // 3a. 大書櫃頂前緣（書櫃頂板 z = 7.995, y ∈ [0.024, 0.076]；掛於 z = 7.955，淨空 35+ mm）
  const bkArcZ = 7.955
  const bkNodes = [-1.22, -0.41, 0.41, 1.22]
  const bkNormal = new Vector3(0, 0, -1)
  for (let i = 0; i < bkNodes.length; i++) {
    pushItem(foilBallItems, 0xfff2cc, bkNodes[i], 0.056, bkArcZ, 0.022, 0.022, 0.022)
    if (i < bkNodes.length - 1) {
      addBuntingArc(
        new Vector3(bkNodes[i], 0.054, bkArcZ),
        new Vector3(bkNodes[i + 1], 0.054, bkArcZ),
        0.105, bkNormal, 5, 0.056, 0.068, 7, i === bkNodes.length - 2,
      )
    }
  }

  // 3b. 壁爐台前緣（壁爐架前緣 lz = -0.31，既有聖誕襪最前 lz = -0.32；掛於 lz = -0.348，淨空 20+ mm）
  const fpArcLz = -0.348
  const fpNodes = [-0.62, 0.0, 0.62]
  const fpNormal = new Vector3(-Math.sin(fpYaw), 0, -Math.cos(fpYaw)).normalize()
  for (let i = 0; i < fpNodes.length; i++) {
    const [nx, nz] = localToWorld(fpX, fpZ, fpYaw, fpNodes[i], fpArcLz)
    pushItem(foilBallItems, 0xfff2cc, nx, -0.534, nz, 0.020, 0.020, 0.020)
    if (i < fpNodes.length - 1) {
      const [x0, z0] = localToWorld(fpX, fpZ, fpYaw, fpNodes[i], fpArcLz)
      const [x1, z1] = localToWorld(fpX, fpZ, fpYaw, fpNodes[i + 1], fpArcLz)
      addBuntingArc(
        new Vector3(x0, -0.536, z0),
        new Vector3(x1, -0.536, z1),
        0.072, fpNormal, 4, 0.050, 0.056, 6, i === fpNodes.length - 2,
      )
    }
  }

  // 3c. 門前雨簷前緣兩側（z = 1.12，雨簷最前 z = 1.165；避開中央迎賓牌 |x| <= 0.502 且全段 y >= 1.07）
  const frontNormal = new Vector3(0, 0, -1)
  for (const s of [-1, 1]) {
    const pIn = new Vector3(s * 0.59, 1.245, 1.12)
    const pOut = new Vector3(s * 1.06, 1.185, 1.12)
    pushItem(foilBallItems, 0xfff2cc, pIn.x, pIn.y, pIn.z, 0.018, 0.018, 0.018)
    pushItem(foilBallItems, 0xfff2cc, pOut.x, pOut.y, pOut.z, 0.018, 0.018, 0.018)
    addBuntingArc(
      s < 0 ? pOut : pIn,
      s < 0 ? pIn : pOut,
      0.042, frontNormal, 4, 0.046, 0.052, 6, true,
    )
  }

  // === 4. 桌上跨年慶祝小組（小圓茶几已移至 (-0.41, 6.74)，頂面 y = -1.144，頂半徑 0.2944；舊位無桌會浮空）===
  // 所有底面抬升 +0.006m 至 -1.138 防共面 Z-fighting，避開既有茶壺、兩茶杯與白瓷盤蛋糕
  const ttX = -0.41
  const ttZ = 6.74
  const ttBaseY = -1.138

  // 4a. 深祖母綠反光玻璃香檳氣泡瓶＋金色酒標＋金箔瓶頸封口（分段堆疊，零同向共面重疊）
  {
    const bx = ttX + 0.11
    const bz = ttZ - 0.02
    pushItem(bottleCylItems, BOTTLE_GREEN, bx, ttBaseY + 0.020, bz, 0.052, 0.040, 0.052)  // 瓶底段
    pushItem(labelItems, 0xffffff, bx, ttBaseY + 0.060, bz, 0.054, 0.040, 0.054)          // 生圖酒標段（無字徽章紋）
    pushItem(bottleCylItems, BOTTLE_GREEN, bx, ttBaseY + 0.098, bz, 0.052, 0.036, 0.052)  // 瓶身上段
    pushItem(bottleBallItems, BOTTLE_GREEN, bx, ttBaseY + 0.118, bz, 0.052, 0.046, 0.052) // 圓滑瓶肩
    pushItem(bottleCylItems, BOTTLE_GREEN, bx, ttBaseY + 0.146, bz, 0.020, 0.028, 0.020)  // 瓶頸下段
    pushItem(foilItems, 0xffffff, bx, ttBaseY + 0.180, bz, 0.023, 0.040, 0.023)           // 生圖金箔封口
    pushItem(foilBallItems, 0xfff6e0, bx, ttBaseY + 0.203, bz, 0.024, 0.018, 0.024)       // 香檳金箔瓶塞頂
  }

  // 4b. 兩只細長高腳香檳杯（通透淡金玻璃外杯＋杯內溫暖微亮淡金香檳液體，內外壁淨空防共面）
  for (const [dx, dz] of [[0.195, -0.045], [0.220, 0.020]] as const) {
    const gx = ttX + dx
    const gz = ttZ + dz
    // 外層通透淡金玻璃（杯座、細高腳、外杯底弧、修長透明杯身與杯口）
    pushItem(glassCylItems, GLASS_TINT, gx, ttBaseY + 0.003, gz, 0.034, 0.006, 0.034)     // 玻璃杯座（6 mm）
    pushItem(glassCylItems, GLASS_TINT, gx, ttBaseY + 0.030, gz, 0.0055, 0.048, 0.0055)   // 細高腳
    pushItem(glassBallItems, GLASS_TINT, gx, ttBaseY + 0.056, gz, 0.023, 0.018, 0.023)    // 外玻璃杯底弧
    pushItem(glassCylItems, GLASS_TINT, gx, ttBaseY + 0.089, gz, 0.023, 0.064, 0.023)     // 修長透明杯壁＋杯口緣
    // 內層溫暖微亮淡金香檳液體（直徑內縮 ~5.5 mm 零 Z-fighting，上方保留透明杯口空隙）
    pushItem(liquidBallItems, CHAMPAGNE_LIQUID, gx, ttBaseY + 0.057, gz, 0.0175, 0.013, 0.0175)
    pushItem(liquidCylItems, CHAMPAGNE_LIQUID, gx, ttBaseY + 0.082, gz, 0.0175, 0.046, 0.0175)
  }

  // 4c. 午夜藍金色條紋派對小尖帽（附頂端蓬鬆白毛球，位於茶几前側空位 (dx=0.03, dz=-0.215)）
  const hatX = ttX + 0.03
  const hatZ = ttZ - 0.215
  const hatR = 0.035
  const hatH = 0.092
  const hatMesh = new Mesh(coneGeo, partyHatMat) // 生圖午夜藍金星派對帽紋
  hatMesh.name = 'nyPartyHat'
  hatMesh.position.set(hatX, ttBaseY + hatH * 0.5, hatZ)
  hatMesh.scale.set(hatR * 2, hatH, hatR * 2)
  mountMesh(hatMesh)
  // 4 圈立體金箔條紋與近底緣滾邊環（套用 newyear-foil.webp，底圈抬高至 frac = 0.11 防同向共面）
  for (const frac of [0.11, 0.34, 0.57, 0.79]) {
    const ringR = hatR * (1 - frac) + 0.0018
    pushItem(
      torusItems, frac === 0.11 ? 0xfff2cc : 0xffe09c,
      hatX, ttBaseY + hatH * frac, hatZ,
      ringR * 2, ringR * 2, 0.04,
      PI * 0.5, 0, 0,
    )
  }
  pushItem(ballItems, CHAMPAGNE_WHITE, hatX, ttBaseY + hatH + 0.007, hatZ, 0.020, 0.020, 0.020)

  // === 5. 每隔兩根穹頂肋樑掛一段金線，避開後窗、衣櫃和樓梯口。 ===
  // forestCabin 的 domeRings 在 y=3.12 時半徑為 2.546，3.22 已在內殼外。
  const drops = [0.28, 0.48, 0.34, 0.42, 0.26, 0.51, 0.32, 0.45, 0.24, 0.38, 0.5, 0.3]
  const curtain = new InstancedMesh(bulbGeo, bulbMat, drops.length * 2)
  curtain.name = 'loftFairyCurtain'
  const wires: InstanceItem[] = []
  const anchor = new Vector3()
  let strand = 0
  for (let i = 0; i <= 32; i++) {
    const angle = PI / 2 + i * PI / 48
    const u = (i % 8) / 8
    const point = new Vector3(2.546 * Math.sin(angle), 3.12 - 0.32 * u * (1 - u), CZ + 2.546 * Math.cos(angle))
    if (i > 0) pushSegment(wires, 0xffd17a, anchor, point, 0.012)
    anchor.copy(point)
    if (i % 2 || u === 0) continue
    const end = point.clone()
    end.y -= drops[strand]
    pushSegment(wires, 0xffdf92, point, end, 0.009)
    curtain.setMatrixAt(strand * 2, tmpMat.makeScale(0.039, 0.039, 0.039).setPosition(point.lerp(end, 0.48)))
    curtain.setMatrixAt(strand * 2 + 1, tmpMat.makeScale(0.054, 0.054, 0.054).setPosition(end))
    strand++
  }
  mountInstanced(curtain)

  // === 6. 大圓窗實際朝 +Z（窗心 0, 2.57, 7.92）。另一組輪流照亮西側和前門。 ===
  const sites = [
    [new Vector3(-2, 6.4, 24), new Vector3(1, 7.2, 25), new Vector3(-3, 7.6, 26), new Vector3(2, 6.8, 24)],
    [new Vector3(-19, 8, 5), new Vector3(4, 11, -13), new Vector3(-21, 9, 3), new Vector3(-5, 10, -14)],
  ]
  const colors = [0xffd97d, 0xff9ebb, 0x7be9ff, 0xd4a6ff].map(hex => new Color(hex))
  const sparks = 48
  const positions = new BufferAttribute(new Float32Array(2 * sparks * 3), 3)
  const tints = new BufferAttribute(new Float32Array(2 * sparks * 4), 4)
  const fireworkGeo = new BufferGeometry()
  fireworkGeo.setAttribute('position', positions)
  fireworkGeo.setAttribute('color', tints)
  // 黃金角球面取樣，方向與個別速度只在掛載時計算。
  const rays = Array.from({ length: sparks }, (_, i) => {
    const y = 1 - (2 * i + 1) / sparks
    const r = Math.sqrt(1 - y * y)
    const a = i * PI * (3 - Math.sqrt(5))
    return new Vector3(r * Math.cos(a), y, r * Math.sin(a)).multiplyScalar(3 + 0.4 * Math.sin(i * 7))
  })
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas')
  if (canvas) canvas.width = canvas.height = 64
  const ctx = canvas?.getContext('2d')
  if (ctx) {
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    glow.addColorStop(0, '#fff')
    glow.addColorStop(0.18, '#ffffffdf')
    glow.addColorStop(0.42, '#ffffff50')
    glow.addColorStop(1, '#ffffff00')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 64, 64)
  }
  const sparkTex = canvas ? new CanvasTexture(canvas) : new Texture()
  textures.add(sparkTex)
  const fireworks = new Points(fireworkGeo, new PointsMaterial({
    map: sparkTex, size: 0.54, transparent: true, depthWrite: false,
    blending: AdditiveBlending, vertexColors: true, fog: false, toneMapped: false,
  }))
  fireworks.name = 'newYearFireworks'
  fireworks.frustumCulled = false
  mountMesh(fireworks)

  // === 組裝 InstancedMesh（高質感貼圖與玻璃材質分桶批次合併）===
  const buildStaticInstanced = (geo: BufferGeometry, mat: Material, items: InstanceItem[], name: string) => {
    if (items.length === 0) return
    const mesh = new InstancedMesh(geo, mat, items.length)
    mesh.name = name
    items.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, tmpColor.setHex(color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    return mountInstanced(mesh)
  }

  buildStaticInstanced(cylGeo, bulbMat, wires, 'loftFairyWires')
  buildStaticInstanced(ballGeo, snowFluffMat, ballItems, 'nySpheres')
  buildStaticInstanced(torusGeo, foilMat, torusItems, 'nyFoilRings')
  buildStaticInstanced(pennantGeo, buntingMat, pennantItems, 'nyPennants')
  buildStaticInstanced(cylGeo, labelMat, labelItems, 'nyChampagneLabel')
  buildStaticInstanced(cylGeo, foilMat, foilItems, 'nyGoldFoil')
  buildStaticInstanced(boxGeo, foilMat, foilBoxItems, 'nyFoilBoxes')
  buildStaticInstanced(ballGeo, foilMat, foilBallItems, 'nyFoilBalls')
  buildStaticInstanced(boxGeo, brassMat, brassBoxItems, 'nyBrassBoxes')
  buildStaticInstanced(cylGeo, brassMat, brassCylItems, 'nyBrassCyls')
  buildStaticInstanced(ballGeo, brassMat, brassBallItems, 'nyBrassBalls')
  buildStaticInstanced(cylGeo, bottleGlassMat, bottleCylItems, 'nyBottleCyls')
  buildStaticInstanced(ballGeo, bottleGlassMat, bottleBallItems, 'nyBottleShoulder')
  buildStaticInstanced(cylGeo, champagneLiquidMat, liquidCylItems, 'nyChampagneLiquidCyls')
  buildStaticInstanced(ballGeo, champagneLiquidMat, liquidBallItems, 'nyChampagneLiquidBases')
  buildStaticInstanced(cylGeo, champagneGlassMat, glassCylItems, 'nyChampagneGlassCyls').userData.noAo = true
  buildStaticInstanced(ballGeo, champagneGlassMat, glassBallItems, 'nyChampagneGlassBases').userData.noAo = true

  const bannerMesh = new InstancedMesh(planeGeo, bannerMat, bannerMatrices.length)
  bannerMesh.name = 'nyBanners'
  bannerMatrices.forEach((m, i) => bannerMesh.setMatrixAt(i, m))
  bannerMesh.instanceMatrix.needsUpdate = true
  mountInstanced(bannerMesh)

  // 動態 InstancedMesh（燈泡、氣球、絲帶）
  const bulbMesh = new InstancedMesh(bulbGeo, bulbMat, bulbs.length)
  bulbMesh.name = 'nyBulbs'
  bulbs.forEach((b, i) => {
    tmpScale.setScalar(b.radius * 2)
    tmpMat.compose(b.pos, tmpQuat.identity(), tmpScale)
    bulbMesh.setMatrixAt(i, tmpMat)
    bulbMesh.setColorAt(i, b.baseColor)
  })
  bulbMesh.instanceMatrix.needsUpdate = true
  if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true
  mountInstanced(bulbMesh, true)

  const balloonMesh = new InstancedMesh(balloonGeo, balloonMat, balloons.length)
  balloonMesh.name = 'nyBalloons'
  balloons.forEach((b, i) => balloonMesh.setColorAt(i, tmpColor.setHex(b.color)))
  if (balloonMesh.instanceColor) balloonMesh.instanceColor.needsUpdate = true
  mountInstanced(balloonMesh, true)

  const ribbonMesh = new InstancedMesh(ribbonGeo, streamerMat, balloons.length) // 生圖玫瑰金彩帶
  ribbonMesh.name = 'nyRibbons'
  tmpColor.setHex(0xfff2e0)
  for (let i = 0; i < balloons.length; i++) ribbonMesh.setColorAt(i, tmpColor)
  if (ribbonMesh.instanceColor) ribbonMesh.instanceColor.needsUpdate = true
  mountInstanced(ribbonMesh, true)

  const knotPos = new Vector3()
  const applyAnimation = (t: number) => {
    // 氣球輕微上下漂浮與微擺，絲帶上端緊跟氣球結底端
    for (let i = 0; i < balloons.length; i++) {
      const b = balloons[i]
      const bobY = Math.sin(t * 1.15 + b.phase) * 0.016
      const swayX = Math.sin(t * 0.78 + b.phase * 1.3) * 0.010
      const swayZ = Math.cos(t * 0.66 + b.phase * 0.9) * 0.008
      const tiltZ = Math.cos(t * 0.78 + b.phase * 1.3) * 0.055
      const tiltX = Math.sin(t * 0.66 + b.phase * 0.9) * 0.045

      const bx = b.basePos.x + swayX
      const by = b.basePos.y + bobY
      const bz = b.basePos.z + swayZ

      pose.position.set(bx, by, bz)
      pose.rotation.set(tiltX, 0, tiltZ)
      pose.scale.setScalar(b.scale)
      pose.updateMatrix()
      balloonMesh.setMatrixAt(i, pose.matrix)

      // 氣球結底端位於局部 (0, -0.56, 0)
      knotPos.set(0, -0.56, 0).applyMatrix4(pose.matrix)
      tmpDir.subVectors(knotPos, b.anchor)
      const len = tmpDir.length()
      if (len > 1e-4) {
        tmpDir.divideScalar(len)
        tmpQuat.setFromUnitVectors(UP, tmpDir)
        tmpScale.set(1, len, 1)
        tmpMat.compose(b.anchor, tmpQuat, tmpScale)
        ribbonMesh.setMatrixAt(i, tmpMat)
      }
    }
    balloonMesh.instanceMatrix.needsUpdate = true
    ribbonMesh.instanceMatrix.needsUpdate = true

    // 星芒燈泡柔閃呼吸（峰值 1.38 HDR 觸發柔光）
    for (let i = 0; i < bulbs.length; i++) {
      const b = bulbs[i]
      const pulse = (0.78 + 0.22 * Math.sin(t * b.speed + b.phase)) * 1.38
      tmpColor.copy(b.baseColor).multiplyScalar(pulse)
      bulbMesh.setColorAt(i, tmpColor)
    }
    if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true

    for (let i = 0; i < curtain.count; i++) {
      const pulse = 1.25 + 0.5 * Math.sin(t * 1.65 + i * 1.13)
      curtain.setColorAt(i, tmpColor.copy(BULB_PALETTE[i % 2]).multiplyScalar(pulse))
    }
    curtain.instanceColor!.needsUpdate = true

    for (let group = 0; group < sites.length; group++) {
      const time = t + group * 1.8
      const cycle = Math.floor(time / 3.6)
      const age = time - cycle * 3.6
      const center = sites[group][cycle % 4]
      const tint = colors[(cycle + group * 2) % 4]
      const flash = Math.max(0, 1 - age / 0.16)
      const spread = 1 - Math.exp(-2.15 * age)
      const fall = 0.26 * age * age
      for (let i = 0; i < sparks; i++) {
        const index = group * sparks + i
        const ray = rays[i]
        const fade = Math.max(0, Math.min(1, (2.55 + (i % 6) * 0.14 - age) / 1.65))
        positions.setXYZ(index, center.x + ray.x * spread, center.y + ray.y * spread - fall, center.z + ray.z * spread)
        tints.setXYZW(index, tint.r + flash, tint.g + flash, tint.b + flash, fade * (0.88 + 0.12 * Math.cos(i + age * 9)))
      }
    }
    positions.needsUpdate = tints.needsUpdate = true
  }

  // 初始化 t = 0 姿態
  applyAnimation(0)

  return {
    update(t: number, paused: boolean): void {
      if (paused || disposed) return
      applyAnimation(t)
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      root.removeFromParent()
      for (const mesh of instances) mesh.dispose()
      for (const geometry of geometries) geometry.dispose()
      for (const material of materials) material.dispose()
      for (const texture of textures) texture.dispose()
      instances.clear()
      geometries.clear()
      materials.clear()
      textures.clear()
    },
  }
}
