import {
  BoxGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, DoubleSide,
  LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry,
  RepeatWrapping, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry,
  Vector2, Vector3, type BufferGeometry, type Material, type Texture,
} from 'three'
import { treeSupport } from './forestTreeSupport'
import trunkUrl from '../assets/trees-bark.webp?url'
import woodUrl from '../assets/northgate2-wood.webp?url'
import capUrl from '../assets/northgate2-cap.webp?url'
import stemUrl from '../assets/northgate2-stem.webp?url'
import bannerUrl from '../assets/northgate2-banner.webp?url'
import emblemUrl from '../assets/northgate2-emblem.webp?url'
import stoneUrl from '../assets/northgate2-stone.webp?url'

/**
 * 北側魔法森林入口拱門（概念圖重建版）。
 * 設計依生圖概念圖：粗壯奶油菇莖柱＋厚實圓頂橘菇傘（lathe 實心剖面＋傘緣厚度＋菌褶底盤）、
 * 單根厚木橫樑＋鐵件托架、中央圓形雕刻楓葉徽章（單層徽章紋）、
 * 紅布旗（多段平面正弦布褶、木橫桿＋鐵鏈吊掛）、鐵鏈吊掛木招牌、比例縮小的吊燈籠。
 * 立於林道棧道 z=-6（deckHeight≈-0.40），雙柱在棧道外側 x=±2.3 不擋步行路徑；
 * 招牌底約 deckY+2.25、燈籠底約 deckY+2.5、旗底約 deckY+1.86 且偏柱側，頭頂淨空足夠。
 * 無梯子、無浮空物件：所有吊掛件都有鐵鏈／托架連回橫樑，柱腳苔石埋入坡面接地。
 * 材質為生圖 atlas 裁切：菇傘斑點、菇莖、楓葉旗布、木板、雕刻徽章、苔石。
 */
export function addNorthGate(parent: Object3D, deckY: number, z = -6) {
  const group = new Object3D()
  group.position.set(0, deckY, z)
  parent.add(group)

  const loader = new TextureLoader()
  const textures: Texture[] = []
  const load = (url: string, rx = 1, ry = 1) => {
    const tex = loader.load(url)
    tex.colorSpace = SRGBColorSpace
    tex.anisotropy = 4
    tex.wrapS = tex.wrapT = RepeatWrapping
    tex.repeat.set(rx, ry)
    textures.push(tex)
    return tex
  }
  // 菇莖柱圍長約 2.3m、高約 2.7m，repeat 2×1 讓直紋不被橫向拉伸。
  const stemMat = new MeshStandardMaterial({ map: load(stemUrl, 2, 1), roughness: .78 })
  // 橫樑正面 5.4×0.42m，repeat 4×1 讓木板紋接近等比、不拉長。
  const beamMat = new MeshStandardMaterial({ map: load(woodUrl, 4, 1), roughness: .82 })
  const woodMat = new MeshStandardMaterial({ map: load(woodUrl, 1, 1), roughness: .82 })
  const capMat = new MeshStandardMaterial({ map: load(capUrl, 3, 1), roughness: .62 })
  const bannerMat = new MeshStandardMaterial({ map: load(bannerUrl), roughness: .94, side: DoubleSide })
  const emblemMat = new MeshStandardMaterial({ map: load(emblemUrl), roughness: .72 })
  const pierMat = new MeshStandardMaterial({ map: load(trunkUrl, 1, 1), roughness: .95 })
  const gillMat = new MeshStandardMaterial({ map: load(stemUrl, 6, 1), color: 0xf3e3c2, roughness: .9 })
  const barkMat = new MeshStandardMaterial({ map: load(woodUrl, 3, 1), color: 0x9a7a5c, roughness: .95 })
  const ironMat = new MeshStandardMaterial({ color: 0x3c3f45, roughness: .45, metalness: .72 })
  const brassMat = new MeshStandardMaterial({ color: 0xd99b43, roughness: .38, metalness: .55 })
  const glowMat = new MeshBasicMaterial({ color: 0xffe9b0, toneMapped: false })
  const mossMat = new MeshStandardMaterial({ map: load(stoneUrl, 2, 2), color: 0x8fbf72, roughness: 1 })
  const creamMat = new MeshStandardMaterial({ color: 0xfff1cf, roughness: .8 })

  const geos: BufferGeometry[] = []
  const add = (geo: BufferGeometry, mat: Material | Material[], x: number, y: number, zz: number,
    rz = 0, ry = 0, rx = 0) => {
    geos.push(geo)
    const mesh = new Mesh(geo, mat)
    mesh.position.set(x, y, zz)
    mesh.rotation.set(rx, ry, rz)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  const box = (mat: Material, x: number, y: number, zz: number, w: number, h: number, d: number, rz = 0, ry = 0) =>
    add(new BoxGeometry(w, h, d), mat, x, y, zz, rz, ry)
  const cyl = (mat: Material, x: number, y: number, zz: number, rTop: number, rBot: number, h: number, rz = 0, rx = 0) =>
    add(new CylinderGeometry(rTop, rBot, h, 18), mat, x, y, zz, rz, 0, rx)

  /** 鐵鏈：沿 from→to 逐節放交錯方向的 torus 鏈環，兩端都接到實體。 */
  const chain = (from: Vector3, to: Vector3) => {
    const dir = to.clone().sub(from)
    const len = dir.length()
    const n = Math.max(2, Math.round(len / .055))
    for (let i = 0; i <= n; i++) {
      const p = from.clone().addScaledVector(dir, i / n)
      const link = add(new TorusGeometry(.028, .009, 6, 12), ironMat, p.x, p.y, p.z)
      link.rotation.set(i % 2 ? Math.PI / 2 : 0, Math.atan2(dir.x, dir.z), Math.atan2(dir.y, Math.hypot(dir.x, dir.z)))
    }
  }

  /** 厚實菇傘：lathe 圓頂剖面（傘緣有厚度）＋菌褶底盤＋傘緣環，baseY 為傘底。 */
  const mushroomCap = (x: number, baseY: number, zz: number, r: number, h: number) => {
    const pts = [
      new Vector2(r * .52, 0), new Vector2(r * .88, h * .04), new Vector2(r, h * .20),
      new Vector2(r * .94, h * .42), new Vector2(r * .74, h * .68), new Vector2(r * .44, h * .88),
      new Vector2(r * .16, h * .98), new Vector2(0, h),
    ]
    add(new LatheGeometry(pts, 28), capMat, x, baseY, zz)
    // 菌褶底盤封住傘底，仰角看得到奶油色底面而非空殼。
    cyl(gillMat, x, baseY + h * .03, zz, r * .90, r * .58, h * .16)
    const rim = add(new TorusGeometry(r * .97, r * .055, 8, 32), capMat, x, baseY + h * .16, zz, 0, 0, Math.PI / 2)
    rim.scale.z = .7
  }

  for (const side of [-1, 1]) {
    const x = side * 2.3
    // 北門由谷底巨木承托，分枝伸到棧道下方。
    for (const fork of [false, true]) {
      add(treeSupport(13, .55, side, 0, fork), pierMat, x, fork ? .29 : .22, 0)
    }
    box(woodMat, x, .27, 0, 1.2, .16, 1.2)
    // 粗壯菇莖柱：lathe 剖面（基部外擴、腰身收窄、柱頭微擴），坐在木座上。
    const stemPts = [
      new Vector2(0, 0), new Vector2(.46, 0), new Vector2(.50, .14), new Vector2(.42, .55),
      new Vector2(.36, 1.25), new Vector2(.345, 1.95), new Vector2(.37, 2.45),
      new Vector2(.42, 2.68), new Vector2(.40, 2.72), new Vector2(0, 2.72),
    ]
    const stem = add(new LatheGeometry(stemPts, 24), stemMat, x, .35, 0)
    stem.rotation.y = Math.PI // 貼圖接縫轉到背面
    // 柱基鐵箍＋鉚釘，呼應概念圖的鐵件。
    cyl(ironMat, x, .52, 0, .505, .52, .17)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + .26
      add(new SphereGeometry(.032, 8, 6), brassMat, x + Math.sin(a) * .515, .52, Math.cos(a) * .515)
    }
    // 柱頭厚菇傘：傘底 y=3.02 蓋住柱頭（柱頂 3.07 嵌入傘內），半徑 .92 不侵入步道中央。
    mushroomCap(x, 3.02, 0, .92, .80)
    // 柱腳小菇與苔叢貼地、避開棧道（無草、無浮空）。
    cyl(creamMat, x + side * .42, .50, .42, .11, .15, .30)
    mushroomCap(x + side * .42, .63, .42, .27, .22)
    const moss = add(new SphereGeometry(.32, 10, 8), mossMat, x - side * .42, .38, .44)
    moss.scale.set(1.25, .4, 1)
  }

  // 單根厚木橫樑：兩端嵌入柱頭與傘底之下，下緣 y=3.01。
  box(beamMat, 0, 3.22, 0, 5.5, .42, .48)
  box(woodMat, 0, 2.99, 0, 5.1, .07, .54) // 樑下飾條，吊掛件都接在這條上
  // 樑柱交接鐵托架＋鉚釘（正面可見）。
  for (const side of [-1, 1]) {
    box(ironMat, side * 2.02, 3.20, .26, .34, .52, .05)
    for (const dy of [-.17, .17]) for (const dx of [-.10, .10])
      cyl(brassMat, side * 2.02 + dx, 3.20 + dy, .30, .03, .03, .05, 0, Math.PI / 2)
    // 樑頂苔蘚與小菇坐在樑面上（莖底貼樑頂 y=3.43）。
    const moss = add(new SphereGeometry(.20, 10, 8), mossMat, side * 1.55, 3.44, .08)
    moss.scale.set(1.5, .38, 1)
    cyl(creamMat, side * 1.28, 3.50, -.06, .05, .07, .14)
    mushroomCap(side * 1.28, 3.56, -.06, .15, .12)
  }

  // 中央圓形雕刻徽章：只用圓牌正面徽章紋（cap UV 內切圓，單一楓葉），不疊浮雕幾何。
  // CylinderGeometry cap UV：貼圖上緣（v=1）在 local +X、右緣（u=1）在 local +Z，
  // 只轉 x=π/2 會讓葉尖朝右；rotation.set(π/2, π/2, 0) 把 local +X→world +Y
  // （葉尖朝上、葉柄朝下）、+Z→+X（不鏡像）、cap 法線 +Y→+Z（朝正面）。
  // 背面埋在橫樑內，用木紋即可，避免背面出現倒置徽章。
  const medallion = add(new CylinderGeometry(.54, .54, .16, 36),
    [woodMat, emblemMat, woodMat], 0, 3.30, .30)
  medallion.rotation.set(Math.PI / 2, Math.PI / 2, 0)
  const ring = add(new TorusGeometry(.54, .045, 10, 40), barkMat, 0, 3.30, .38)
  ring.scale.z = .6

  // 紅布旗：木橫桿＋兩端鐵鏈斜吊回樑下飾條，布面正弦褶皺向下漸強、底緣波浪。
  for (const side of [-1, 1]) {
    const bx = side * 1.68, bz = .36
    cyl(barkMat, bx, 2.88, bz, .032, .032, .86, Math.PI / 2)
    for (const end of [-1, 1]) {
      add(new SphereGeometry(.05, 10, 8), brassMat, bx + end * .45, 2.88, bz)
      chain(new Vector3(bx + end * .38, 2.90, bz), new Vector3(bx + end * .30, 2.97, .18))
    }
    const cloth = new PlaneGeometry(.66, 1.02, 28, 20)
    const pos = cloth.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i)
      const down = .5 - py / 1.02 // 0 頂 → 1 底
      pos.setZ(i, Math.sin(px * 22 + side) * .028 * (.25 + down) + Math.sin(px * 9) * .02 * down)
      pos.setY(i, py + Math.sin(px * 14) * .018 * down * down)
    }
    cloth.computeVertexNormals()
    add(cloth, bannerMat, bx, 2.35, bz)
    // 旗頂布套包住橫桿，不露縫。
    cyl(bannerMat, bx, 2.875, bz, .045, .045, .68, Math.PI / 2)
  }

  // 木招牌：雙鐵鏈＋吊環連回樑下飾條，木框＋奶油牌面（canvas 字），底緣 y=2.25。
  const signCanvas = document.createElement('canvas')
  signCanvas.width = 512; signCanvas.height = 160
  const ctx = signCanvas.getContext('2d')!
  ctx.fillStyle = '#f7ecd2'; ctx.fillRect(0, 0, 512, 160)
  ctx.strokeStyle = '#a4713e'; ctx.lineWidth = 6; ctx.strokeRect(10, 10, 492, 140)
  ctx.fillStyle = '#6b4226'; ctx.textAlign = 'center'
  ctx.font = 'bold 54px "Noto Sans TC", sans-serif'
  ctx.fillText('聖小熊的秘密基地', 256, 78)
  ctx.font = '30px Georgia, serif'; ctx.fillStyle = '#9a6a3d'
  ctx.fillText('holybear.tw', 256, 126)
  const signTex = new CanvasTexture(signCanvas)
  signTex.colorSpace = SRGBColorSpace
  signTex.anisotropy = 4
  textures.push(signTex)
  box(woodMat, 0, 2.43, .34, 1.22, .40, .07)
  const signFace = add(new PlaneGeometry(1.12, .32),
    new MeshStandardMaterial({ map: signTex, roughness: .85 }), 0, 2.43, .38)
  signFace.castShadow = false
  for (const side of [-1, 1]) {
    add(new TorusGeometry(.04, .011, 6, 14), ironMat, side * .44, 2.66, .34)
    add(new TorusGeometry(.04, .011, 6, 14), ironMat, side * .44, 2.95, .22)
    chain(new Vector3(side * .44, 2.68, .34), new Vector3(side * .44, 2.94, .22))
  }

  // 比例縮小的吊燈籠：短鏈接樑下飾條，鐵蓋＋玻璃罩＋豎框，底緣約 y=2.52。
  for (const side of [-1, 1]) {
    const lx = side * 1.02, lz = .30
    chain(new Vector3(lx, 2.96, .20), new Vector3(lx, 2.80, lz))
    add(new ConeGeometry(.14, .11, 14), ironMat, lx, 2.74, lz)
    cyl(brassMat, lx, 2.68, lz, .095, .095, .035)
    const glass = cyl(glowMat, lx, 2.59, lz, .082, .082, .15)
    glass.castShadow = false
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4
      box(ironMat, lx + Math.sin(a) * .088, 2.59, lz + Math.cos(a) * .088, .018, .17, .018)
    }
    cyl(ironMat, lx, 2.50, lz, .10, .085, .04)
    add(new SphereGeometry(.028, 8, 6), brassMat, lx, 2.46, lz)
  }

  const mats = [stemMat, beamMat, woodMat, capMat, bannerMat, emblemMat, pierMat, gillMat,
    barkMat, ironMat, brassMat, glowMat, mossMat, creamMat]
  return {
    group,
    dispose() {
      for (const geo of geos) geo.dispose()
      for (const tex of textures) tex.dispose()
      for (const mat of mats) mat.dispose()
      ;(signFace.material as Material).dispose()
      parent.remove(group)
    },
  }
}
