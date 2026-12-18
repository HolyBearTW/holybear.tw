import {
  AdditiveBlending, BoxGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, ConeGeometry,
  CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, PointLight, RingGeometry, Shape, SphereGeometry,
  RepeatWrapping, SRGBColorSpace, TextureLoader, TorusGeometry, TubeGeometry, Vector3,
  type BufferGeometry, type Material, type Matrix4, type Object3D, type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import atlasTvUrl from '../assets/atlas-tv.webp?url'
import atlasMonitorUrl from '../assets/atlas-monitor.webp?url'
import atlasFanUrl from '../assets/atlas-fan.webp?url'
import atlasAcUrl from '../assets/atlas-ac.webp?url'
import atlasDeskwoodUrl from '../assets/cabin-deskwood-trimmed.webp?url'
import pcFrontUrl from '../assets/atlas2-pc-front.webp?url'
import pcSideUrl from '../assets/atlas2-pc-side.webp?url'
import mousepadUrl from '../assets/atlas2-mousepad.webp?url'
import speakerGrilleUrl from '../assets/atlas2-speaker-grille.webp?url'
import soundbarMeshUrl from '../assets/atlas2-soundbar-mesh.webp?url'
import leatherUrl from '../assets/atlas2-leather.webp?url'
import fanEnamelUrl from '../assets/atlas3-fan-enamel.webp?url'
import acPanelUrl from '../assets/atlas3-ac-panel.webp?url'
import outdoorFinUrl from '../assets/atlas3-outdoor-fin.webp?url'
import speakerConeUrl from '../assets/atlas3-speaker-cone.webp?url'
import brassUrl from '../assets/atlas3-brass.webp?url'
import keycapUrl from '../assets/atlas3-keycap.webp?url'

const FLOOR_Y = -1.73
const CZ = 5.55
const PI = Math.PI
const DEG = PI / 180
const INK = 0x33261f
const GRAPHITE = 0x5a4636
const STEEL = 0xd8c2a0
const BRASS = 0xdba45c
const CREAM = 0xffefd2
const WHITE = 0xf3f5f7
const MINT = 0xe08a4c

// 桌布與電視節目共用手繪圖案，每個螢幕只在掛載時繪製一次。
type Pen = CanvasRenderingContext2D

function oval(c: Pen, color: string, x: number, y: number, rx: number, ry: number) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, 2 * PI)
  c.fill()
}

function rect(c: Pen, color: string, x: number, y: number, w: number, h: number, r: number | number[] = 0) {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}

/** 掛到未旋轉的 homeCabin，所有擺位皆使用世界座標，機器局部 +Z 為正面。 */
export function addCabinAppliances(parent: Object3D): {
  update(t: number, paused: boolean): void
  dispose(): void
} {
  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  const textures = new Set<Texture>()
  const instances = new Set<InstancedMesh>()

  function group(p: Object3D, name: string, x = 0, y = 0, z = 0, yaw = 0) {
    const g = new Group()
    g.name = name
    g.position.set(x, y, z)
    g.rotation.y = yaw
    p.add(g)
    return g
  }

  const root = group(parent, 'cabinAppliances')
  function wall(name: string, phi: number, r: number, y: number, outside = false) {
    const a = phi * DEG
    return group(root, name, r * Math.sin(a), y, CZ + r * Math.cos(a), outside ? a : a + PI)
  }

  const box = new BoxGeometry()
  const ball = new SphereGeometry(0.5, 16, 10)
  const cylinder = new CylinderGeometry(0.5, 0.5, 1, 28)
  const disc = new CylinderGeometry(0.5, 0.5, 1, 32).rotateX(PI / 2)
  const ring = new TorusGeometry(0.5, 0.017, 6, 40)
  const panel = new PlaneGeometry()
  const matte = new MeshStandardMaterial({ roughness: 0.42, metalness: 0.12, envMapIntensity: 0.45 })
  const green = new MeshStandardMaterial({
    color: 0x3b5c44, emissive: 0x65e593, emissiveIntensity: 0.65,
    roughness: 0.3, metalness: 0.0, envMapIntensity: 0.25,
  })
  const cyan = new MeshStandardMaterial({
    color: 0x73d3e6, emissive: 0x47eaff, emissiveIntensity: 0.86,
    roughness: 0.25, metalness: 0.05, envMapIntensity: 0.35,
  })
  const violet = new MeshStandardMaterial({
    color: 0xda8fee, emissive: 0xeb77ff, emissiveIntensity: 0.95, // v2 降過曝紫光
    roughness: 0.25, metalness: 0.05, envMapIntensity: 0.35,
  })

  function mount(p: Object3D, mesh: Mesh<BufferGeometry, Material>) {
    mesh.castShadow = mesh.receiveShadow = false
    mesh.userData.noShadow = true
    if (mesh.material.transparent) mesh.userData.noAo = true
    geometries.add(mesh.geometry)
    materials.add(mesh.material)
    p.add(mesh)
  }

  // 同一活動節點的同型零件共用一次繪製，保留獨立樞紐給扇頭、轉子與低音振膜。
  type Part = { matrix: Matrix4; tint: Color }
  const batches = new Map<Object3D, Map<BufferGeometry, Part[]>>()
  const pose = new Group()
  function put(
    p: Object3D, geo: BufferGeometry, finish: number | Material,
    x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, rz = 0, ry = 0, rx = 0,
  ) {
    pose.position.set(x, y, z)
    pose.rotation.set(rx, ry, rz)
    pose.scale.set(w, h, d)
    pose.updateMatrix()
    if (typeof finish === 'number') {
      if (!batches.has(p)) batches.set(p, new Map())
      const byShape = batches.get(p)!
      if (!byShape.has(geo)) byShape.set(geo, [])
      byShape.get(geo)!.push({ matrix: pose.matrix.clone(), tint: new Color(finish) })
    } else {
      const mesh = new Mesh(geo, finish)
      mesh.applyMatrix4(pose.matrix)
      mount(p, mesh)
    }
  }

  function screen(p: Object3D, w: number, h: number, z: number, width: number, height: number, draw: (c: Pen) => void) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    draw(canvas.getContext('2d')!)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    textures.add(map)
    const display = new MeshStandardMaterial({
      map, color: 0x9aa3ad, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.68,
      roughness: 0.25, metalness: 0.0, envMapIntensity: 0.18,
    })
    put(p, panel, display, 0, 0, z, w, h, 1)
  }

  // atlas 生圖螢幕/面板（使用者規則）：裁切內框貼圖取代 canvas 手繪畫面
  const aLoader = new TextureLoader()
  function atlasPanel(p: Object3D, w: number, h: number, z: number, url: string,
    crop: [number, number, number, number], emissive = 0.55) {
    const map = aLoader.load(url)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 4
    const [x0, y0, x1, y1] = crop
    map.repeat.set(x1 - x0, y1 - y0)
    map.offset.set(x0, 1 - y1)
    textures.add(map)
    const mat = new MeshStandardMaterial({
      map, emissiveMap: emissive > 0 ? map : null, emissive: 0xffffff, emissiveIntensity: emissive,
      roughness: 0.35, metalness: 0.0, envMapIntensity: 0.25,
    })
    put(p, panel, mat, 0, 0, z, w, h, 1)
    return mat
  }

  // 生圖貼圖面板（全圖不裁切）：正面/側面/水平面，尺寸與本體面相同不外露
  function texPanel(p: Object3D, w: number, h: number, url: string,
    x: number, y: number, z: number, ry = 0, rx = 0, repeatX = 1, tint = 0xffffff) {
    const map = aLoader.load(url)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 4
    if (repeatX !== 1) { map.wrapS = RepeatWrapping; map.repeat.set(repeatX, 1) } // RepeatWrapping
    textures.add(map)
    const mat = new MeshStandardMaterial({
      map, color: tint, roughness: 0.55, metalness: 0.05, envMapIntensity: 0.3,
    })
    const geo = new PlaneGeometry(w, h)
    if (rx) geo.rotateX(rx)
    const mesh = new Mesh(geo, mat)
    mesh.position.set(x, y, z); mesh.rotation.y = ry
    mount(p, mesh)
    return mesh
  }

  // FIX A：生圖材質（本體同尺寸覆蓋用，紋理 repeat/tint 可調）
  function texMaterial(url: string, repeatX = 1, repeatY = 1, tint = 0xffffff, rough = 0.55) {
    const map = aLoader.load(url)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 4
    if (repeatX !== 1 || repeatY !== 1) { map.wrapS = RepeatWrapping; map.wrapT = RepeatWrapping; map.repeat.set(repeatX, repeatY) }
    textures.add(map)
    return new MeshStandardMaterial({ map, color: tint, roughness: rough, metalness: 0.05, envMapIntensity: 0.3 })
  }
  const enamelMat = texMaterial(fanEnamelUrl, 2, 1, 0xffffff, 0.42)
  const enamelDarkMat = texMaterial(fanEnamelUrl, 2, 1, 0x8a5a3a, 0.5)
  const brassMat = texMaterial(brassUrl, 1, 1, 0xffffff, 0.38)

  // 1. 右圓拱窗上方客廳牆（phi=108 與右窗同軸）：不在床頭、不在書桌椅上方，
  //    出風朝客廳沙發區。窗洞頂 y=0.56、窗簾桿 y=0.60，機底 y=0.92 淨空 0.32m；
  //    機頂 y=1.18 低於莖牆頂 2.42，且 z=4.72 在閣樓前緣（z=5.88）前方挑空區，不撞樓板。
  //    固定座、冷媒管末端埋入牆內。
  const ac = wall('airConditioner', 108, 2.68, 1.05)
  put(ac, new RoundedBoxGeometry(0.92, 0.26, 0.20, 3, 0.043), WHITE)
  put(ac, box, 0xd5dce1, 0, 0.018, -0.145, 0.50, 0.085, 0.10)
  put(ac, box, INK, 0, -0.077, 0.098, 0.81, 0.058, 0.016, 0, 0, 0.22)
  for (let i = -9; i <= 9; i++) {
    put(ac, box, 0x88939c, i * 0.041, -0.074, 0.109, 0.004, 0.043, 0.009, 0, 0.32, 0.22)
  }
  put(ac, box, 0xd4e2e7, 0, -0.093, 0.12, 0.81, 0.009, 0.055, 0, 0, 0.38)
  put(ac, box, 0xc5d0d6, 0, -0.035, 0.104, 0.84, 0.003, 0.002)
  atlasPanel(ac, 0.90, 0.24, 0.102, atlasAcUrl, [0.06, 0.30, 0.94, 0.72], 0) // atlas-ac 正面面板
  // FIX A：冷氣頂/側/底面生圖面板（尺寸略小於本體面，避開圓角不浮空）
  texPanel(ac, 0.88, 0.17, acPanelUrl, 0, 0.131, 0, 0, -PI / 2)
  texPanel(ac, 0.88, 0.17, acPanelUrl, 0, -0.131, 0, 0, PI / 2)
  texPanel(ac, 0.17, 0.22, acPanelUrl, 0.461, 0, 0, PI / 2)
  texPanel(ac, 0.17, 0.22, acPanelUrl, -0.461, 0, 0, -PI / 2)
  put(ac, disc, green, 0.385, 0.032, 0.1055, 0.012, 0.012, 0.003)
  const led = group(ac, 'temperature', 0.304, 0.032, 0.1055)
  screen(led, 0.124, 0.048, 0, 192, 72, c => {
    rect(c, '#233c4c', 0, 0, 192, 72)
    c.fillStyle = '#92fbff'
    c.font = 'bold 56px monospace'
    c.textAlign = 'center'
    c.fillText('24°C', 96, 56)
  })
  const pipe = new CatmullRomCurve3([
    new Vector3(-0.45, -0.036, -0.035), new Vector3(-0.507, -0.036, -0.046),
    new Vector3(-0.525, -0.041, -0.091), new Vector3(-0.525, -0.041, -0.165),
  ])
  put(ac, new TubeGeometry(pipe, 12, 0.013, 8), WHITE)

  // 兩組風葉共用有弧度的葉片輪廓，轉軸沿局部 +Z。
  const petal = new Shape()
  petal.moveTo(-0.016, 0.02)
  petal.bezierCurveTo(-0.09, 0.085, -0.096, 0.175, -0.02, 0.187)
  petal.bezierCurveTo(0.03, 0.199, 0.103, 0.146, 0.075, 0.105)
  petal.quadraticCurveTo(0.027, 0.085, 0.014, 0.02)
  petal.closePath()
  const blade = new ExtrudeGeometry(petal, { depth: 0.006, bevelEnabled: false, curveSegments: 8 })
  const condenser = wall('condenser', 35, 3.67, -1.305, true)
  // 草盤上的花叢高於地面，改用兩片托架懸掛。
  for (const s of [-1, 1]) {
    put(condenser, box, GRAPHITE, s * 0.155, -0.195, -0.065, 0.030, 0.03, 0.305)
    put(condenser, box, STEEL, s * 0.155, -0.104, -0.21, 0.04, 0.18, 0.036)
  }
  put(condenser, new RoundedBoxGeometry(0.54, 0.36, 0.26, 2, 0.019), WHITE)
  put(condenser, disc, GRAPHITE, -0.075, 0, 0.131, 0.31, 0.31, 0.006)
  texPanel(condenser, 0.52, 0.34, soundbarMeshUrl, 0, 0, 0.1315, 0, 0, 1, 0xbfc8cc) // 室外機正面網罩紋
  // FIX A：室外機頂/側/底散熱鰭片生圖面板
  texPanel(condenser, 0.50, 0.22, outdoorFinUrl, 0, 0.181, 0, 0, -PI / 2)
  texPanel(condenser, 0.50, 0.22, outdoorFinUrl, 0, -0.181, 0, 0, PI / 2)
  texPanel(condenser, 0.22, 0.32, outdoorFinUrl, 0.271, 0, 0, PI / 2)
  texPanel(condenser, 0.22, 0.32, outdoorFinUrl, -0.271, 0, 0, -PI / 2)
  const rotor = group(condenser, 'condenserRotor', -0.075, 0, 0.136)
  for (let i = 0; i < 3; i++) put(rotor, blade, 0x111820, 0, 0, 0, 0.74, 0.74, 1, i * 2 * PI / 3)
  put(condenser, disc, INK, -0.075, 0, 0.143, 0.069, 0.069, 0.013)
  put(condenser, ring, INK, -0.075, 0, 0.154, 0.307, 0.307, 0.307)
  for (let i = -6; i <= 6; i++) {
    const y = i * 0.022
    put(condenser, box, 0x69707b, -0.075, y, 0.154, 2 * Math.sqrt(0.153 ** 2 - y ** 2), 0.004, 0.009)
  }
  put(condenser, box, STEEL, 0.112, 0, 0.134, 0.003, 0.326, 0.003)
  put(condenser, box, MINT, 0.188, 0.089, 0.132, 0.091, 0.028, 0.004)

  // 2. 立扇移至左前開闊處 (-1.35,4.05) 面向地毯中心 (0,5.15)：原位被樓梯/閣樓飾面/支撐柱擋死。
  // 擺頭 ±0.55 後扇頭半徑 0.21，距衣帽架 (-2.02,3.46) 0.89m、椅子 (-2.02,4.92) 1.10m，門口動線 x≈0 不受影響。
  const fan = group(root, 'pedestalFan', -1.35, FLOOR_Y, 4.05, 0.89)
  put(fan, cylinder, GRAPHITE, 0, 0.012, 0, 0.338, 0.024, 0.338)
  put(fan, ball, MINT, 0, 0.03, 0, 0.35, 0.056, 0.35)
  for (let i = -1; i <= 1; i++) {
    put(fan, cylinder, i === -1 ? 0xe88965 : CREAM, i * 0.032, 0.054, 0.098, 0.024, 0.013, 0.024)
  }
  put(fan, cylinder, MINT, 0, 0.324, 0, 0.058, 0.55, 0.058)
  put(fan, cylinder, BRASS, 0, 0.596, 0, 0.065, 0.03, 0.065)
  put(fan, cylinder, STEEL, 0, 0.866, 0, 0.032, 0.52, 0.032)
  const fanHead = group(fan, 'fanHead', 0, 1.18, 0)
  put(fanHead, ball, MINT, 0, 0, -0.035, 0.152, 0.152, 0.205)
  put(fanHead, cylinder, MINT, 0, -0.073, 0, 0.064, 0.064, 0.064)
  put(fanHead, disc, BRASS, 0, 0, 0.054, 0.095, 0.095, 0.062)
  // FIX A：風扇底座/立柱/馬達橘琺瑯生圖覆蓋（同尺寸 +2~4mm，按鈕/網罩/葉片保留）
  put(fan, cylinder, enamelDarkMat, 0, 0.012, 0, 0.342, 0.026, 0.342)
  put(fan, ball, enamelMat, 0, 0.03, 0, 0.354, 0.058, 0.354)
  put(fan, cylinder, enamelMat, 0, 0.324, 0, 0.062, 0.554, 0.062)
  put(fan, cylinder, brassMat, 0, 0.596, 0, 0.069, 0.034, 0.069)
  put(fan, cylinder, texMaterial(fanEnamelUrl, 1, 2, 0xf0e6d0, 0.45), 0, 0.866, 0, 0.036, 0.524, 0.036)
  put(fanHead, ball, enamelMat, 0, 0, -0.035, 0.156, 0.156, 0.209)
  put(fanHead, cylinder, enamelMat, 0, -0.073, 0, 0.068, 0.068, 0.068)
  put(fanHead, disc, brassMat, 0, 0, 0.054, 0.099, 0.099, 0.066)
  const fanBlades = group(fanHead, 'fanBlades', 0, 0, 0.074)
  const ice = new MeshStandardMaterial({
    color: 0xa3e8ff, transparent: true, opacity: 0.72, depthWrite: false,
    roughness: 0.14, metalness: 0.05, envMapIntensity: 0.6,
  })
  for (let i = 0; i < 4; i++) put(fanBlades, blade, ice, 0, 0, 0, 1, 1, 1, i * PI / 2)
  for (const z of [0.038, 0.116]) {
    put(fanHead, ring, GRAPHITE, 0, 0, z, 0.42, 0.42, 0.42)
    for (let i = 0; i < 12; i++) {
      put(fanHead, box, GRAPHITE, 0, 0, z, 0.003, 0.42, 0.003, i * PI / 12)
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 6
    put(fanHead, box, GRAPHITE, 0.21 * Math.sin(a), 0.21 * Math.cos(a), 0.077, 0.004, 0.004, 0.078)
  }
  put(fanHead, ring, GRAPHITE, 0, 0, 0.116, 0.259, 0.259, 0.22)
  put(fanHead, disc, MINT, 0, 0, 0.10, 0.105, 0.105, 0.044)
  put(fanHead, ball, CREAM, 0, 0, 0.124, 0.09, 0.09, 0.024)
  put(fanHead, ring, BRASS, 0, 0, 0.128, 0.086, 0.086, 0.086)
  {
    const map = aLoader.load(mousepadUrl)
    map.colorSpace = SRGBColorSpace; textures.add(map)
    const cap = new Mesh(new CircleGeometry(0.041, 24),
      new MeshStandardMaterial({ map, roughness: 0.5 }))
    cap.position.set(0, 0, 0.137); mount(fanHead, cap) // 風扇中心楓葉徽章
  }
  // atlas-fan 只取外圈網罩環（中心鏤空，轉動葉片仍可見；整面貼圖會遮死動畫）
  {
    const map = aLoader.load(atlasFanUrl)
    map.colorSpace = SRGBColorSpace
    map.repeat.set(0.87, 0.65); map.offset.set(0.065, 0.255)
    textures.add(map)
    const ringMat = new MeshStandardMaterial({ map, transparent: true, opacity: 0.92, roughness: 0.5, side: 2 })
    put(fanHead, new RingGeometry(0.155, 0.215, 40), ringMat, 0, 0, 0.122)
  }

  // 3. 書桌局部 X 是深度，+X 朝座椅。原木板中心 -0.98，頂面另加半厚 0.03。
  const deskTopY = FLOOR_Y + 0.75 + 0.03
  const desk = group(root, 'computer', -2.60, deskTopY, 4.74, -0.31)
  // 螢幕仰角 18°：椅面眼高約 FLOOR_Y+1.15、距螢幕 0.86m，視線下傾約 16° 與螢幕法線對齊
  // （舊版 -48° 像製圖桌、反光朝天花板）；上緣 y≈-0.71，後端距圓牆仍約 0.09m。
  const monitor = group(desk, 'monitor', -0.251, 0.13, -0.032, PI / 2)
  monitor.rotateX(-18 * DEG)
  put(desk, box, STEEL, -0.165, 0.005, -0.032, 0.146, 0.010, 0.165)
  texPanel(desk, 0.146, 0.165, atlasDeskwoodUrl, -0.165, 0.0105, -0.032, 0, -PI / 2) // 螢幕座木紋面
  put(desk, box, GRAPHITE, -0.228, 0.040, -0.032, 0.018, 0.060, 0.056)
  put(monitor, new RoundedBoxGeometry(0.456, 0.236, 0.014, 2, 0.006), INK)
  atlasPanel(monitor, 0.441, 0.2205, 0.0115, atlasMonitorUrl, [0.10, 0.30, 0.90, 0.72]) // atlas-monitor 裁螢幕內框

  // 鍵盤背緣墊在羊皮紙上，前緣有兩隻落在桌板上的橡膠腳。
  const keyboard = group(desk, 'keyboard', 0.13, 0.016, 0.012, PI / 2)
  put(keyboard, box, GRAPHITE, 0, 0.009, 0, 0.334, 0.018, 0.12)
  texPanel(keyboard, 0.334, 0.12, leatherUrl, 0, 0.0185, 0, 0, -PI / 2, 1, 0x6a5a4a) // 鍵盤座皮革紋（鍵帽幾何在其上）
  for (const s of [-1, 1]) put(keyboard, box, INK, s * 0.14, -0.008, 0.051, 0.028, 0.016, 0.015)
  put(keyboard, box, cyan, 0, 0.011, 0.064, 0.32, 0.0035, 0.0025)
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 14; col++) {
      if (row === 4 && col >= 4 && col <= 9) continue
      put(keyboard, box, row === 0 && col === 0 ? MINT : 0xe1e6e9,
        (col - 6.5) * 0.023, 0.022, (row - 2) * 0.022, 0.019, 0.009, 0.017)
    }
  }
  put(keyboard, box, CREAM, 0, 0.022, 0.044, 0.134, 0.009, 0.017)
  // FIX A：鍵帽生圖紋 InstancedMesh（同座標同尺寸 +0.5mm，Esc 橘色、空白鍵 repeat 紋）
  {
    const caps: { x: number; z: number; esc: boolean }[] = []
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 14; col++) {
        if (row === 4 && col >= 4 && col <= 9) continue
        caps.push({ x: (col - 6.5) * 0.023, z: (row - 2) * 0.022, esc: row === 0 && col === 0 })
      }
    }
    const capGeo = new BoxGeometry(1, 1, 1)
    const capInst = new InstancedMesh(capGeo, texMaterial(keycapUrl, 1, 1, 0xffffff, 0.6), caps.length)
    caps.forEach((cap, i) => {
      pose.position.set(cap.x, 0.0225, cap.z)
      pose.rotation.set(0, 0, 0)
      pose.scale.set(0.0195, 0.0095, 0.0175)
      pose.updateMatrix()
      capInst.setMatrixAt(i, pose.matrix)
      capInst.setColorAt(i, new Color(cap.esc ? 0xe8893a : 0xe8eef2))
    })
    if (capInst.instanceColor) capInst.instanceColor.needsUpdate = true
    mount(keyboard, capInst)
    put(keyboard, box, texMaterial(keycapUrl, 5, 1, 0xf3e6c8, 0.6), 0, 0.0225, 0.044, 0.1345, 0.0095, 0.0175)
  }
  put(desk, box, GRAPHITE, 0.16, 0.003, -0.258, 0.14, 0.006, 0.155)
  texPanel(desk, 0.155, 0.14, mousepadUrl, 0.16, 0.0065, -0.258, PI / 2, -PI / 2) // 楓葉滑鼠墊（圖向朝螢幕）
  put(desk, ball, INK, 0.156, 0.019, -0.257, 0.099, 0.034, 0.061)
  {
    const map = aLoader.load(leatherUrl)
    map.colorSpace = SRGBColorSpace; textures.add(map)
    const mouse = new Mesh(ball, new MeshStandardMaterial({
      map, color: 0x4a4a55, roughness: 0.35, metalness: 0.1 }))
    mouse.position.set(0.156, 0.0195, -0.257); mouse.scale.set(0.101, 0.035, 0.063)
    mount(desk, mouse) // 滑鼠皮革紋外殼
  }
  put(desk, box, STEEL, 0.133, 0.034, -0.257, 0.016, 0.005, 0.006)

  const tower = group(desk, 'tower', 0.005, FLOOR_Y - deskTopY, -0.346, PI / 2)
  put(tower, box, INK, 0.014, 0.21, 0, 0.16, 0.38, 0.36)
  for (const y of [0.012, 0.408]) put(tower, box, GRAPHITE, 0, y, 0, 0.20, 0.024, 0.384)
  for (const z of [-0.178, 0.178]) put(tower, box, GRAPHITE, 0, 0.21, z, 0.2, 0.38, 0.018)
  // 主機外觀全生圖：正面雙風扇網罩面板 + 側面玻璃透視零件面板 + 頂面木紋（移除純色霓虹圈）
  texPanel(tower, 0.196, 0.376, pcFrontUrl, 0, 0.21, 0.190)
  texPanel(tower, 0.356, 0.376, pcSideUrl, -0.102, 0.21, 0, -PI / 2)
  texPanel(tower, 0.196, 0.36, atlasDeskwoodUrl, 0, 0.421, 0, 0, -PI / 2)
  put(tower, disc, green, 0.07, 0.392, 0.189, 0.009, 0.009, 0.004)

  // Swivel above the mantel, aimed at the sofa across the reading nook.
  const tv = group(root, 'television', 1.753, .345, 6.935, -1.98)
  put(tv, box, GRAPHITE, 0, 0, -.163, .20, .112, .32)
  for (const s of [-1, 1]) {
    put(tv, box, GRAPHITE, s * 0.165, 0, -0.065, 0.058, 0.083, 0.112)
    put(tv, box, STEEL, s * 0.165, -0.18, -0.061, 0.024, 0.348, 0.015)
  }
  put(tv, new RoundedBoxGeometry(1.034, 0.592, 0.020, 2, 0.008), INK)
  atlasPanel(tv, 1.004, 0.565, 0.015, atlasTvUrl, [0.08, 0.18, 0.92, 0.82]) // atlas-tv 裁螢幕內框
  const soundbar = group(tv, 'soundbar', 0, -0.353, -0.036)
  put(soundbar, new RoundedBoxGeometry(0.88, 0.056, 0.062, 2, 0.012), INK)
  put(soundbar, box, 0x323440, 0, 0, 0.035, 0.839, 0.036, 0.002)
  texPanel(soundbar, 0.86, 0.05, soundbarMeshUrl, 0, 0, 0.0365, 0, 0, 4) // 聲霸網罩紋
  // FIX A：聲霸本體頂/底/兩端同網罩紋包覆（重用既有 soundbar-mesh，略小於本體面）
  texPanel(soundbar, 0.86, 0.05, soundbarMeshUrl, 0, 0.029, 0, 0, -PI / 2, 4, 0x8a8f96)
  texPanel(soundbar, 0.86, 0.05, soundbarMeshUrl, 0, -0.029, 0, 0, PI / 2, 4, 0x8a8f96)
  texPanel(soundbar, 0.05, 0.045, soundbarMeshUrl, 0.441, 0, 0, PI / 2, 1, 0x8a8f96)
  texPanel(soundbar, 0.05, 0.045, soundbarMeshUrl, -0.441, 0, 0, -PI / 2, 1, 0x8a8f96)
  for (const s of [-1, 1]) put(soundbar, box, BRASS, s * 0.401, 0, 0.037, 0.002, 0.031, 0.001)
  const power = new MeshStandardMaterial({
    color: 0x5c4d32, emissive: 0xffdc9c, emissiveIntensity: 0.55,
    roughness: 0.3, metalness: 0.0, envMapIntensity: 0.25,
  })
  put(soundbar, disc, power, 0.37, 0, 0.037, 0.005, 0.005, 0.003)

  // Speakers flank the hearth, clear of the stairs and the bookshelf.
  const woofers: Group[] = []
  const cabinet = new RoundedBoxGeometry(0.24, 0.729, 0.255, 2, 0.012)
  const cone = new CylinderGeometry(0.32, 0.5, 1, 32, 1, true).rotateX(PI / 2)
  const speakerSpots = [
    { name: 'speakerLeft', x: 1.26, z: 7.71, yaw: -2.02 },
    { name: 'speakerRight', x: 2.52, z: 6.27, yaw: -1.46 },
  ] as const
  for (const spot of speakerSpots) {
    const speaker = group(root, spot.name, spot.x, FLOOR_Y, spot.z, spot.yaw)
    put(speaker, box, INK, 0, 0.017, 0, 0.215, 0.034, 0.232)
    put(speaker, cabinet, 0x5c372a, 0, 0.395, 0)
    put(speaker, box, 0x986040, 0, 0.719, 0, 0.250, 0.007, 0.265)
    put(speaker, box, INK, 0, 0.387, 0.129, 0.212, 0.648, 0.009)
    texPanel(speaker, 0.214, 0.65, speakerGrilleUrl, 0, 0.387, 0.134) // 喇叭正面木框網布（單體幾何在其前、仍可動）
    texPanel(speaker, 0.25, 0.71, atlasDeskwoodUrl, -0.121, 0.395, 0, -PI / 2, 0, 1, 0xb08a68)
    texPanel(speaker, 0.25, 0.71, atlasDeskwoodUrl, 0.121, 0.395, 0, PI / 2, 0, 1, 0xb08a68)
    texPanel(speaker, 0.24, 0.255, atlasDeskwoodUrl, 0, 0.7235, 0, 0, -PI / 2, 1, 0xc8a888)
    put(speaker, disc, green, 0.077, 0.092, 0.135, 0.007, 0.007, 0.004)
    for (const [name, y, diameter, trim] of [['tweeter', 0.579, 0.107, BRASS], ['woofer', 0.303, 0.183, STEEL]] as const) {
      put(speaker, disc, GRAPHITE, 0, y, 0.136, diameter, diameter, 0.012)
      put(speaker, ring, trim, 0, y, 0.145, diameter, diameter, diameter)
      put(speaker, ring, INK, 0, y, 0.146, diameter * 0.89, diameter * 0.89, diameter)
      const driver = group(speaker, name, 0, y, 0.143)
      if (name === 'woofer') woofers.push(driver)
      put(driver, cone, trim, 0, 0, 0.01, diameter * 0.84, diameter * 0.84, 0.014)
      put(driver, ball, name === 'woofer' ? GRAPHITE : BRASS, 0, 0, 0.016, diameter * 0.58, diameter * 0.58, 0.027)
      // FIX A：單體生圖錐面圓盤 + 防塵蓋（掛在 driver 群組內，低音振動同步移動）
      put(driver, new CircleGeometry(0.5, 32), texMaterial(speakerConeUrl, 1, 1, 0xffffff, 0.7),
        0, 0, 0.0125, diameter * 0.94, diameter * 0.94, 1)
      put(driver, ball, name === 'woofer' ? texMaterial(leatherUrl, 1, 1, 0x555555, 0.65) : brassMat,
        0, 0, 0.0165, diameter * 0.59, diameter * 0.59, 0.028)
    }
  }

  // 6. 壁爐動畫火：火舌/餘燼/背光/火光全在下爐口內（壁爐中心 (2.02,7.16) yaw 0.88，
  // 局部 -Z 朝廳心；爐口 lx∈[-0.30,0.30]、y∈[FLOOR_Y+0.11,FLOOR_Y+0.92]、前緣 lz=-0.20）。
  // 借本檔 update(t) 迴圈跳動，不另開 rAF；壁爐架上方煙罩只剩石紋（見 forestCabin）。
  const fire = group(root, 'fireplaceFlame', 2.02, FLOOR_Y, 7.16, 0.88)
  const flameTongues: { mesh: Mesh; phase: number; baseY: number }[] = []
  {
    const glowCanvas = document.createElement('canvas')
    glowCanvas.width = glowCanvas.height = 128
    const gc = glowCanvas.getContext('2d')!
    const grad = gc.createRadialGradient(64, 78, 4, 64, 78, 62)
    grad.addColorStop(0, 'rgba(255,190,90,0.95)')
    grad.addColorStop(0.45, 'rgba(255,110,30,0.55)')
    grad.addColorStop(1, 'rgba(120,30,0,0)')
    gc.fillStyle = grad
    gc.fillRect(0, 0, 128, 128)
    const glowMap = new CanvasTexture(glowCanvas)
    glowMap.colorSpace = SRGBColorSpace
    textures.add(glowMap)
    const glowMat = new MeshBasicMaterial({
      map: glowMap, transparent: true, opacity: 0.85, depthWrite: false, blending: AdditiveBlending,
    })
    const glowPlane = new Mesh(new PlaneGeometry(0.58, 0.68), glowMat)
    glowPlane.position.set(0, 0.44, 0.115) // 貼爐背牆 (lz=+0.135) 前 0.02
    glowPlane.rotation.y = PI
    glowPlane.renderOrder = 2
    mount(fire, glowPlane)
    fire.userData.glowMat = glowMat

    const emberMat = new MeshBasicMaterial({
      color: 0xff5a1a, transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending,
    })
    const ember = new Mesh(ball, emberMat)
    ember.position.set(0, 0.15, 0.01)
    ember.scale.set(0.46, 0.11, 0.27)
    ember.renderOrder = 2
    mount(fire, ember)
    fire.userData.emberMat = emberMat

    // 前排交叉柴（與 forestCabin 爐內柴錯層，不共面）
    const logMat = new MeshStandardMaterial({ color: 0x4a2c1c, roughness: 0.95, emissive: 0x381002, emissiveIntensity: 0.55 })
    for (const [lx, ly, lz, yaw] of [[-0.02, 0.145, -0.075, 0.30], [0.03, 0.205, -0.045, -0.34]] as const) {
      const log = new Mesh(new CylinderGeometry(0.042, 0.046, 0.46, 12), logMat)
      log.position.set(lx, ly, lz)
      log.rotation.set(0, yaw, PI / 2, 'YXZ')
      mount(fire, log)
    }

    const tongueGeo = new ConeGeometry(0.085, 0.40, 12)
    const layers = [
      { color: 0xff6a1a, opacity: 0.72, spots: [[-0.15, 0.30, 0.03, 0.82], [0.15, 0.30, 0.03, 0.88], [0, 0.34, 0.055, 1.08]] },
      { color: 0xffa62b, opacity: 0.85, spots: [[-0.08, 0.30, -0.015, 0.78], [0.09, 0.31, -0.01, 0.86]] },
      { color: 0xffe08a, opacity: 0.95, spots: [[-0.03, 0.28, -0.035, 0.58], [0.05, 0.29, -0.03, 0.66]] },
    ] as const
    let phase = 0
    for (const layer of layers) {
      const mat = new MeshBasicMaterial({
        color: layer.color, transparent: true, opacity: layer.opacity,
        depthWrite: false, blending: AdditiveBlending,
      })
      for (const [lx, ly, lz, sc] of layer.spots) {
        const tongue = new Mesh(tongueGeo, mat)
        tongue.position.set(lx, ly, lz)
        tongue.scale.set(sc, sc, sc * 0.72)
        tongue.renderOrder = 3
        mount(fire, tongue)
        flameTongues.push({ mesh: tongue, phase: phase += 1.37, baseY: sc })
      }
    }
  }
  const fireLight = new PointLight(0xff8c3a, 1.6, 3.2, 2)
  fireLight.position.set(0, 0.45, -0.38) // 爐口前方 0.18，照亮爐前地板與兩側石柱
  fire.add(fireLight)

  for (const [p, shapes] of batches) {
    for (const [geometry, parts] of shapes) {
      const mesh = new InstancedMesh(geometry, matte, parts.length)
      parts.forEach(({ matrix, tint }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, tint)
      })
      instances.add(mesh)
      mount(p, mesh)
    }
  }

  return {
    update(t, paused) {
      if (paused) return
      fanBlades.rotation.z = t * 14
      fanHead.rotation.y = Math.sin(t * 0.75) * 0.55
      rotor.rotation.z = t * 1.9
      cyan.emissiveIntensity = 0.86 + 0.18 * Math.sin(t * 1.8)
      violet.emissiveIntensity = 0.95 + 0.18 * Math.sin(t * 1.8 + 0.8)
      const bass = 0.004 * Math.sin(t * 13)
      for (const woofer of woofers) woofer.position.z = 0.143 + bass
      for (const f of flameTongues) {
        const flick = 0.90 + 0.13 * Math.sin(t * 9.1 + f.phase) + 0.07 * Math.sin(t * 15.7 + f.phase * 2.3)
        f.mesh.scale.y = f.baseY * flick
        f.mesh.scale.x = f.baseY * (2 - flick) * 0.92
        f.mesh.rotation.z = 0.07 * Math.sin(t * 6.3 + f.phase)
      }
      fireLight.intensity = 1.55 + 0.32 * Math.sin(t * 10.3) + 0.18 * Math.sin(t * 17.9 + 1.2)
      ;(fire.userData.glowMat as MeshBasicMaterial).opacity = 0.80 + 0.10 * Math.sin(t * 8.7 + 0.6)
      ;(fire.userData.emberMat as MeshBasicMaterial).opacity = 0.50 + 0.14 * Math.sin(t * 5.9)
    },
    dispose() {
      root.removeFromParent()
      for (const mesh of instances) mesh.dispose()
      for (const geometry of geometries) geometry.dispose()
      for (const material of materials) material.dispose()
      for (const texture of textures) texture.dispose()
    },
  }
}
