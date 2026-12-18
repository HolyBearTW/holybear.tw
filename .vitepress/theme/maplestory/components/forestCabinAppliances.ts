import {
  BoxGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry,
  Group, InstancedMesh, Mesh, MeshLambertMaterial, PlaneGeometry, Shape, SphereGeometry,
  SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3,
  type BufferGeometry, type Material, type Matrix4, type Object3D, type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const FLOOR_Y = -1.73
const CZ = 5.55
const PI = Math.PI
const DEG = PI / 180
const INK = 0x21232c
const GRAPHITE = 0x404554
const STEEL = 0xb3bdc8
const BRASS = 0xdba45c
const CREAM = 0xffefd2
const WHITE = 0xf3f5f7
const MINT = 0x7bc2a8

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

function cap(c: Pen, x: number, y: number, size: number) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  oval(c, '#8e4634', 0, 1, 44, 12)
  oval(c, '#ffe6af', 0, 3, 41, 9)
  const orange = c.createLinearGradient(0, -40, 0, 6)
  orange.addColorStop(0, '#ffc04e')
  orange.addColorStop(1, '#e85a29')
  c.fillStyle = orange
  c.beginPath()
  c.moveTo(-44, 0)
  c.bezierCurveTo(-41, -48, 29, -58, 44, 0)
  c.quadraticCurveTo(0, 10, -44, 0)
  c.fill()
  oval(c, '#fff1ca', -21, -18, 8, 6)
  oval(c, '#fff1ca', 5, -29, 11, 7)
  oval(c, '#fff1ca', 25, -12, 5, 4)
  c.restore()
}

function friends(c: Pen, x: number, y: number, scale: number) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  oval(c, '#24303c55', 24, 3, 68, 8)
  cap(c, 0, -29, 1)
  rect(c, '#fff1d2', -25, -30, 50, 35, 16)
  oval(c, '#8eeb83', 68, -12, 26, 20)
  oval(c, '#8eeb83', 67, -27, 10, 10)
  oval(c, '#47ab73', 75, -37, 9, 5)
  oval(c, '#ebffbd', 55, -23, 5, 3)
  for (const cx of [0, 68]) {
    for (const s of [-1, 1]) {
      oval(c, '#3f2935', cx + s * 10, -14, 2.8, 5)
      oval(c, '#ff9285', cx + s * 16, -8, 4, 2)
    }
    c.beginPath()
    c.arc(cx, -10, 4, 0, PI)
    c.strokeStyle = '#66373d'
    c.lineWidth = 2
    c.stroke()
  }
  c.restore()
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
  const matte = new MeshLambertMaterial()
  const green = new MeshLambertMaterial({ color: 0xbcffac, emissive: 0x65e593 })
  const cyan = new MeshLambertMaterial({ color: 0x73d3e6, emissive: 0x47eaff, emissiveIntensity: 0.52 })
  const violet = new MeshLambertMaterial({ color: 0xda8fee, emissive: 0xeb77ff, emissiveIntensity: 0.52 })

  function mount(p: Object3D, mesh: Mesh<BufferGeometry, Material>) {
    mesh.castShadow = mesh.receiveShadow = false
    mesh.userData.noShadow = true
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
    const display = new MeshLambertMaterial({
      map, color: 0xbfc6ce, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.38,
    })
    put(p, panel, display, 0, 0, z, w, h, 1)
  }

  // 1. 左後實牆。機背上緣留給收窄的菇莖，只有固定座、冷媒管末端埋入牆內。
  const ac = wall('airConditioner', 322, 2.756, 0.91)
  put(ac, new RoundedBoxGeometry(0.92, 0.26, 0.20, 3, 0.043), WHITE)
  put(ac, box, 0xd5dce1, 0, 0.018, -0.145, 0.50, 0.085, 0.10)
  put(ac, box, INK, 0, -0.077, 0.098, 0.81, 0.058, 0.016, 0, 0, 0.22)
  for (let i = -9; i <= 9; i++) {
    put(ac, box, 0x88939c, i * 0.041, -0.074, 0.109, 0.004, 0.043, 0.009, 0, 0.32, 0.22)
  }
  put(ac, box, 0xd4e2e7, 0, -0.093, 0.12, 0.81, 0.009, 0.055, 0, 0, 0.38)
  put(ac, box, 0xc5d0d6, 0, -0.035, 0.104, 0.84, 0.003, 0.002)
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

  // 2. 立扇底座在寶箱與壁爐間，外層決定朝向，內層只負責左右擺頭。
  const fan = group(root, 'pedestalFan', 2.145, FLOOR_Y, 6.10, -1.82)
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
  const fanBlades = group(fanHead, 'fanBlades', 0, 0, 0.074)
  const ice = new MeshLambertMaterial({ color: 0xa3e8ff, transparent: true, opacity: 0.72, depthWrite: false })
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

  // 3. 書桌局部 X 是深度，+X 朝座椅。原木板中心 -0.98，頂面另加半厚 0.03。
  const deskTopY = FLOOR_Y + 0.75 + 0.03
  const desk = group(root, 'computer', -2.60, deskTopY, 4.74, -0.31)
  // 仰角支架讓螢幕上緣低於左窗台頂面 -0.7625，後端伸出桌沿但不碰窗框。
  const monitor = group(desk, 'monitor', -0.251, 0.099, -0.032, PI / 2)
  monitor.rotateX(-48 * DEG)
  put(desk, box, STEEL, -0.165, 0.005, -0.032, 0.146, 0.010, 0.165)
  put(desk, box, GRAPHITE, -0.228, 0.040, -0.032, 0.018, 0.060, 0.056)
  put(monitor, new RoundedBoxGeometry(0.456, 0.236, 0.014, 2, 0.006), INK)
  screen(monitor, 0.441, 0.2205, 0.0115, 512, 256, c => {
    rect(c, '#192439', 0, 0, 512, 256)
    rect(c, '#354664', 0, 0, 512, 32)
    for (const [i, color] of ['#ff8f91', '#ffcf69', '#74dfa4'].entries()) oval(c, color, 17 + i * 17, 16, 5, 5)
    c.fillStyle = '#e2efff'
    c.font = 'bold 16px monospace'
    c.fillText('cabin.ts', 90, 22)
    rect(c, '#131d31', 0, 32, 39, 224)
    rect(c, '#243550', 270, 46, 228, 194, 12)
    const palette = ['#b592fc', '#ffd08f', '#85e3ff', '#ff93ab', '#98e2ad']
    c.font = '14px monospace'
    for (let i = 0; i < 10; i++) {
      const y = 51 + 20 * i
      c.fillStyle = '#8296b5'
      c.fillText(String(i + 1), 10, y + 4)
      let x = 52 + [0, 17, 34, 17, 0][i % 5]
      for (let j = 0; j < 3; j++) {
        const w = 14 + (i * 13 + j * 19) % 48
        rect(c, palette[(i + j) % 5], x, y - 5, w, 7, 3)
        x += w + 8
      }
    }
    friends(c, 350, 157, 1.22)
    c.textAlign = 'center'
    c.fillStyle = '#ffdfa4'
    c.font = 'bold 28px sans-serif'
    c.fillText('holybear.tw', 384, 212)
  })

  // 鍵盤背緣墊在羊皮紙上，前緣有兩隻落在桌板上的橡膠腳。
  const keyboard = group(desk, 'keyboard', 0.13, 0.016, 0.012, PI / 2)
  put(keyboard, box, GRAPHITE, 0, 0.009, 0, 0.334, 0.018, 0.12)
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
  put(desk, box, GRAPHITE, 0.16, 0.003, -0.258, 0.14, 0.006, 0.155)
  put(desk, ball, INK, 0.156, 0.019, -0.257, 0.099, 0.034, 0.061)
  put(desk, box, STEEL, 0.133, 0.034, -0.257, 0.016, 0.005, 0.006)

  const tower = group(desk, 'tower', 0.005, FLOOR_Y - deskTopY, -0.346, PI / 2)
  put(tower, box, INK, 0.014, 0.21, 0, 0.16, 0.38, 0.36)
  for (const y of [0.012, 0.408]) put(tower, box, GRAPHITE, 0, y, 0, 0.20, 0.024, 0.384)
  for (const z of [-0.178, 0.178]) put(tower, box, GRAPHITE, 0, 0.21, z, 0.2, 0.38, 0.018)
  const glass = new MeshLambertMaterial({ color: 0x88b4cd, transparent: true, opacity: 0.23, depthWrite: false })
  put(tower, box, glass, -0.098, 0.21, 0, 0.004, 0.372, 0.34)
  put(tower, box, INK, -0.08, 0.208, 0, 0.027, 0.016, 0.31)
  for (const [i, rgb] of [cyan, violet].entries()) {
    const y = 0.124 + i * 0.173
    put(tower, disc, INK, 0, y, 0.191, 0.152, 0.152, 0.005)
    put(tower, ring, rgb, 0, y, 0.195, 0.139, 0.139, 0.139)
    put(tower, disc, GRAPHITE, 0, y, 0.196, 0.054, 0.054, 0.005)
    put(tower, ring, rgb, -0.083, y, (i - 0.5) * 0.11, 0.13, 0.13, 0.13, 0, -PI / 2)
  }
  put(tower, disc, green, 0.07, 0.392, 0.189, 0.009, 0.009, 0.004)

  // 4. 右前壁燈實際在 132°。圓盾底 -0.11，電視頂 -0.204，將面板收至 139° 留出走道。
  const tv = wall('television', 139, 3.10, -0.50)
  for (const s of [-1, 1]) {
    put(tv, box, GRAPHITE, s * 0.165, 0, -0.065, 0.058, 0.083, 0.112)
    put(tv, box, STEEL, s * 0.165, -0.18, -0.061, 0.024, 0.348, 0.015)
  }
  put(tv, new RoundedBoxGeometry(1.034, 0.592, 0.020, 2, 0.008), INK)
  screen(tv, 1.004, 0.565, 0.015, 512, 288, c => {
    const sky = c.createLinearGradient(0, 0, 0, 210)
    sky.addColorStop(0, '#55aff1')
    sky.addColorStop(0.78, '#c2efff')
    sky.addColorStop(1, '#fff3bd')
    c.fillStyle = sky
    c.fillRect(0, 0, 512, 288)
    for (const [i, color] of ['#ff9086', '#ffbe62', '#ffe788', '#94e899', '#76baff', '#c694ff'].entries()) {
      c.strokeStyle = color
      c.lineWidth = 8
      c.beginPath()
      c.arc(297, 206, 177 - i * 7, PI, 2 * PI)
      c.stroke()
    }
    for (const [x, y] of [[48, 45], [372, 62], [477, 110]]) {
      oval(c, '#fff9ed', x, y, 52, 12)
      oval(c, '#fff9ed', x - 12, y - 9, 21, 18)
      oval(c, '#fff9ed', x + 15, y - 6, 16, 14)
    }
    for (let i = 0; i < 8; i++) oval(c, '#66b89a', i * 78, 215, 85, 72 + 18 * Math.sin(i * 4))
    oval(c, '#abda69', 270, 300, 470, 125)
    for (const [x, y, size] of [[418, 164, 0.84], [62, 165, 0.68], [181, 130, 2.23]]) {
      c.save()
      c.translate(x, y)
      c.scale(size, size)
      oval(c, '#50864a', 0, 39, 38, 5)
      rect(c, '#ffedbd', -31, 0, 62, 40, 8)
      rect(c, '#84442e', -9, 15, 18, 26, [9, 9, 0, 0])
      rect(c, '#bb6941', -7, 17, 14, 24, [7, 7, 0, 0])
      oval(c, '#ffdd74', 4, 30, 1.5, 1.5)
      for (const s of [-1, 1]) {
        oval(c, '#95502c', s * 20, 23, 6.5, 6.5)
        oval(c, '#ffde73', s * 20, 23, 5, 5)
        rect(c, '#95502c', s * 20 - 0.7, 17, 1.4, 12)
        rect(c, '#95502c', s * 20 - 6, 22, 12, 1.4)
      }
      cap(c, 0, 0, 1)
      c.restore()
    }
    oval(c, '#79be59', 370, 292, 404, 71)
    c.fillStyle = '#f7d693'
    c.beginPath()
    c.moveTo(167, 220)
    c.bezierCurveTo(182, 248, 81, 245, 48, 288)
    c.lineTo(225, 288)
    c.bezierCurveTo(192, 265, 236, 256, 195, 220)
    c.fill()
    friends(c, 318, 245, 1.32)
    for (const [x, y] of [[22, 231], [45, 249], [235, 235], [257, 269], [466, 218], [494, 251]]) {
      for (let j = 0; j < 5; j++) oval(c, '#fff4cb', x + 4 * Math.sin(j * 1.257), y + 4 * Math.cos(j * 1.257), 3, 3)
      oval(c, '#f89e37', x, y, 3, 3)
    }
    rect(c, '#24423488', 393, 261, 112, 22, 10)
    c.font = 'bold 16px sans-serif'
    c.fillStyle = '#fff8e2'
    c.fillText('holybear.tw', 402, 278)
  })
  const soundbar = group(tv, 'soundbar', 0, -0.353, -0.036)
  put(soundbar, new RoundedBoxGeometry(0.88, 0.056, 0.062, 2, 0.012), INK)
  put(soundbar, box, 0x323440, 0, 0, 0.035, 0.839, 0.036, 0.002)
  for (const s of [-1, 1]) put(soundbar, box, BRASS, s * 0.401, 0, 0.037, 0.002, 0.031, 0.001)
  const power = new MeshLambertMaterial({ color: CREAM, emissive: 0xffdc9c })
  put(soundbar, disc, power, 0.37, 0, 0.037, 0.005, 0.005, 0.003)

  // 5. 書櫃後側的空間已有床尾和劈柴疊，將左右聲道移至兩側前方並稍向內轉。
  const woofers: Group[] = []
  const cabinet = new RoundedBoxGeometry(0.24, 0.729, 0.255, 2, 0.012)
  const cone = new CylinderGeometry(0.32, 0.5, 1, 32, 1, true).rotateX(PI / 2)
  for (const s of [-1, 1]) {
    const speaker = group(root, s < 0 ? 'speakerLeft' : 'speakerRight', s * 1.445, FLOOR_Y, 6.76, PI + s * 0.28)
    put(speaker, box, INK, 0, 0.017, 0, 0.215, 0.034, 0.232)
    put(speaker, cabinet, 0x5c372a, 0, 0.395, 0)
    put(speaker, box, 0x986040, 0, 0.719, 0, 0.250, 0.007, 0.265)
    put(speaker, box, INK, 0, 0.387, 0.129, 0.212, 0.648, 0.009)
    put(speaker, disc, green, 0.077, 0.092, 0.135, 0.007, 0.007, 0.004)
    for (const [name, y, diameter, trim] of [['tweeter', 0.579, 0.107, BRASS], ['woofer', 0.303, 0.183, STEEL]] as const) {
      put(speaker, disc, GRAPHITE, 0, y, 0.136, diameter, diameter, 0.012)
      put(speaker, ring, trim, 0, y, 0.145, diameter, diameter, diameter)
      put(speaker, ring, INK, 0, y, 0.146, diameter * 0.89, diameter * 0.89, diameter)
      const driver = group(speaker, name, 0, y, 0.143)
      if (name === 'woofer') woofers.push(driver)
      put(driver, cone, trim, 0, 0, 0.01, diameter * 0.84, diameter * 0.84, 0.014)
      put(driver, ball, name === 'woofer' ? GRAPHITE : BRASS, 0, 0, 0.016, diameter * 0.58, diameter * 0.58, 0.027)
    }
  }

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
      cyan.emissiveIntensity = 0.52 + 0.14 * Math.sin(t * 1.8)
      violet.emissiveIntensity = 0.52 + 0.14 * Math.sin(t * 1.8 + 0.8)
      const bass = 0.004 * Math.sin(t * 13)
      for (const woofer of woofers) woofer.position.z = 0.143 + bass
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
