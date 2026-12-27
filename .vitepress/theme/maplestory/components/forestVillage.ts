import type { Put } from './forestScene'
import {
  AdditiveBlending, BoxGeometry, ClampToEdgeWrapping, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler,
  ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  NoColorSpace, Object3D, Path, PlaneGeometry, Quaternion, RepeatWrapping, ShaderMaterial, Shape, SRGBColorSpace,
  SphereGeometry, TextureLoader, TorusGeometry, Vector2, Vector3,
  type BufferGeometry, type Material, type Texture,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import plasterUrl from '../assets/grove-plaster-cream.webp?url'
import woodUrl from '../assets/grove-oak.webp?url'
import barkUrl from '../assets/grove-bark.webp?url'
import greenBarkUrl from '../assets/trees-bark-green.webp?url'
import roofUrl from '../assets/grove-roof-shingle.webp?url'
import capUrl from '../assets/treehouse-cap.webp?url'
import bannerUrl from '../assets/treehouse-banner.webp?url'
import chimneyStoneUrl from '../assets/atlas3-chimney-stone.webp?url'
import quiltUrl from '../assets/atlas-blanket.webp?url'
import rugUrl from '../assets/atlas-rug.webp?url'
import doorUrl from '../assets/grove-door.webp?url'
import flowersUrl from '../assets/village-flowers.webp?url'
import vermilionUrl from '../assets/northgate2-cap.webp?url'
import sprigUrl from '../assets/pbr/leaf-olive-spray.webp?url'
import ivyUrl from '../assets/pbr/ivy-wall-drape.webp?url'
import dormerWindowUrl from '../assets/village-dormer-window.webp?url'
import lanternGlassUrl from '../assets/lantern-warm-glass.webp?url'
import agedBrassUrl from '../assets/pbr/aged-brass.webp?url'
import agedBrassNormalUrl from '../assets/pbr/aged-brass-n.webp?url'
import agedBrassRoughUrl from '../assets/pbr/aged-brass-r.webp?url'
import ancientMossUrl from '../assets/pbr/ancient-moss.webp?url'
import ancientMossNormalUrl from '../assets/pbr/ancient-moss-n.webp?url'
import ancientMossRoughUrl from '../assets/pbr/ancient-moss-r.webp?url'
import gillUrl from '../assets/atlas3-gill.webp?url'
import ropeUrl from '../assets/bridge-rope.webp?url'
import hangingVineUrl from '../assets/pbr/hanging-vine.webp?url'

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
  gapAngles: number[]
  lanternOffsets: number[]
  blossom: number
  balconyExtra?: number
}

const BARK = 0x4d2e28
const WOOD = 0x7d4531
const CEDAR = 0x9e5b3a
const HONEY = 0xcf8c4e
const BRASS = 0xeec05f
const AMBER = 0xffc257
const MOSS_DARK = 0x3d7a47
const MOSS_LIGHT = 0x5fa152
const ROPE = 0xa88255

/** 四棟近景樹屋煙囪口頂部世界座標，供全場景 GPU 羽化炊煙系統掛載。 */
export const VILLAGE_CHIMNEY_POSITIONS: readonly [number, number, number][] = [
  [-5.38 + 1.11 * .72, 2.02 + 3.76 * .72, .45 - .34 * .72],
  [-8.55 - 1.11 * .84, -.76 + 3.76 * .84, -.08 - .34 * .84],
  [6.4 + .32 + 1.11 * .9, -.64 + 3.76 * .9, 1.25 - .38 - .34 * .9],
  [9.65 - 1.11 * .82, 2.34 + 3.76 * .82, 1.05 - .34 * .82],
]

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
  gapAngles: [.42, .8, 1.18],
  lanternOffsets: [-1.22, 1.22],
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
  gapAngles: [.62],
  lanternOffsets: [-1.22, 1.22],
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

interface RopeHook {
  seg: (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, thick: number) => void
  knot: (x: number, y: number, z: number, w: number, h: number, d: number) => void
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
  ropeHook?: RopeHook,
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
    if (rope && ropeHook) {
      ropeHook.seg(x0 + ox, y0, z0 + oz, x1 + ox, y1, z1 + oz, railThick)
    } else {
      putSegment(put, railColor, x0 + ox, y0, z0 + oz, x1 + ox, y1, z1 + oz, railThick)
    }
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
      if (ropeHook) {
        ropeHook.knot(x1 + sx * side * half, y1 + 0.02, z1 + sz * side * half, 0.1, 0.09, 0.1)
      } else {
        put('ball', BARK, x1 + sx * side * half, y1 + 0.02, z1 + sz * side * half, 0.1, 0.09, 0.1)
      }
    }
  }
}

/**
 * 吊橋村樹屋聚落重建（概念圖：textures 吊橋樹屋聚落 v2 自然日光）。
 * 四間陽台樹屋改為生圖紋理合併網格：楓葉灰泥牆、蜂蜜木板、苔蘚樹皮、
 * 中性灰藍瓦片（染色分藍／石榴紅屋頂）、橘菇帽、楓葉旗布；
 * 環牆分段留真門窗洞，透明玻璃後是室內桌燈、書架、床與地毯。
 * 位置、陽台缺口、梯子與步行路線全部沿用舊版，不擋路、不懸空。
 */
type VillageMats = Record<string, Material>
type Collector = Map<Material, BufferGeometry[]>

function villageMaterials(): { mats: VillageMats; textures: Texture[] } {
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
  const loadLinear = (url: string, rx = 1, ry = 1) => {
    const tex = loader.load(url)
    tex.colorSpace = NoColorSpace
    tex.anisotropy = 4
    tex.wrapS = tex.wrapT = RepeatWrapping
    tex.repeat.set(rx, ry)
    textures.push(tex)
    return tex
  }
  const plaster = load(plasterUrl, .32, 1.5)
  const wood = load(woodUrl)
  const woodDeck = load(woodUrl, 3, 3)
  const bark = load(barkUrl, 2, 1)
  const greenBark = load(greenBarkUrl, 2, 1)
  const roof = load(roofUrl, 5, 1)
  const cap = load(capUrl, 2, 1)
  const banner = load(bannerUrl)
  const flowers = load(flowersUrl)
  const door = load(doorUrl)
  const dormerWindow = load(dormerWindowUrl, 1, 1)
  dormerWindow.wrapS = dormerWindow.wrapT = ClampToEdgeWrapping
  const lanternGlass = load(lanternGlassUrl, 1, 1)
  const brassMap = load(agedBrassUrl, 2, 2)
  const brassNormal = loadLinear(agedBrassNormalUrl, 2, 2)
  const brassRough = loadLinear(agedBrassRoughUrl, 2, 2)
  const mossMap = load(ancientMossUrl, 2, 2)
  const mossNormal = loadLinear(ancientMossNormalUrl, 2, 2)
  const mossRough = loadLinear(ancientMossRoughUrl, 2, 2)
  const gill = load(gillUrl, 1, 1)
  const rope = load(ropeUrl, 1, 1)
  const chimneyStone = load(chimneyStoneUrl, 1, 2)
  const hangingVine = load(hangingVineUrl, 1, 1)
  hangingVine.wrapS = hangingVine.wrapT = ClampToEdgeWrapping
  const std = (map: Texture, color: number, roughness: number, extra: object = {}) =>
    new MeshStandardMaterial({ map, color, roughness, ...extra })
  const mats: VillageMats = {
    sprig: std(load(sprigUrl), 0xffffff, .92, { side: DoubleSide, alphaTest: .38 }),
    ivy: std(load(ivyUrl), 0xffffff, .92, { side: DoubleSide, alphaTest: .35 }),
    hangingVine: std(hangingVine, 0xffffff, .92, { side: DoubleSide, alphaTest: .35, transparent: false, depthWrite: true }),
    plaster: std(plaster, 0xffffff, .9),
    plasterWarm: std(plaster, 0xf3ddba, .9),
    chimney: std(chimneyStone, 0xffffff, .92),
    chimneyCap: std(chimneyStone, 0x7b6e67, .94),
    cream: std(plaster, 0xfff3d6, .85),
    gill: std(gill, 0xfff5dc, .88),
    rope: std(rope, 0xffffff, .92),
    wood: std(wood, 0xffffff, .82),
    woodDark: std(wood, 0xa97c58, .85),
    deck: std(woodDeck, 0xffffff, .85),
    bark: std(bark, 0xffffff, .95),
    barkDark: std(bark, 0xb99f8a, .95),
    // 連回巨木的斜撐是活樹枝，魔法森林綠色樹皮；建築木框維持棕色木材。
    trunkGreen: std(greenBark, 0xffffff, .95),
    roofBlue: std(roof, 0x4a8fd8, .68),
    roofGarnet: std(roof, 0xd85a52, .68),
    cap: std(cap, 0xffffff, .62),
    vermilion: std(load(vermilionUrl, 3, 1), 0xffffff, .68),
    roofTeal: std(roof, 0x46ad9c, .72),
    banner: std(banner, 0xffffff, .92, { side: DoubleSide }),
    door: std(door, 0xffffff, .8),
    moss: std(mossMap, 0x6ea352, .96, { normalMap: mossNormal, normalScale: new Vector2(.9, .9), roughnessMap: mossRough }),
    mossDark: std(mossMap, 0x48753c, .98, { normalMap: mossNormal, normalScale: new Vector2(.9, .9), roughnessMap: mossRough }),
    brass: new MeshStandardMaterial({
      map: brassMap,
      normalMap: brassNormal,
      normalScale: new Vector2(.75, .75),
      roughnessMap: brassRough,
      color: BRASS,
      roughness: .82,
      metalness: .72,
    }),
    // 花簇：生圖去背 sprite（取代粉/奶油程序化花球），十字面 alphaTest。
    flowers: new MeshStandardMaterial({ map: flowers, alphaTest: .42, alphaToCoverage: true, side: DoubleSide, roughness: 1 }),
    flowersWarm: new MeshStandardMaterial({ map: flowers, color: 0xffe6b8, alphaTest: .42, alphaToCoverage: true, side: DoubleSide, roughness: 1 }),
    fabricBlue: std(banner, 0x9fc4e8, .95),
    fabricGarnet: std(banner, 0xe8a49c, .95),
    quilt: std(load(quiltUrl), 0xffffff, .97),
    rug: std(load(rugUrl), 0xffffff, .97),
    glass: new MeshStandardMaterial({
      color: 0xbfe3f2, transparent: true, opacity: .18, depthWrite: false,
      side: DoubleSide, roughness: .12, metalness: 0,
    }),
    glow: new MeshBasicMaterial({ map: lanternGlass, color: 0xfff4d4, toneMapped: false }),
    glowAmber: new MeshBasicMaterial({ map: lanternGlass, color: 0xffd78a, toneMapped: false }),
    dormerWindow: new MeshBasicMaterial({ map: dormerWindow, color: 0xffffff, toneMapped: false }),
  }
  // A spray represents many petals. Use one diffuse direction on both sides
  // so crossing the edge of a card cannot flip the whole flower into shade.
  for (const mat of [mats.flowers, mats.flowersWarm, mats.sprig, mats.ivy, mats.hangingVine]) {
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
         normal = normalize(mat3(viewMatrix) * vec3(0., 1., 0.));`)
    }
  }
  return { mats, textures }
}

/**
 * 門扇本體：單片 extrude（.52×1.32×.06），上半部切真圓窗洞（r=.14，中心高於扇心 .27），
 * UV 依扇面座標重映射到 0..1，讓生圖門面貼圖（grove-door）整面貼合；
 * 側邊取貼圖邊緣深色木紋，不露白。此幾何只進 mats.door 桶，避免與 indexed 幾何混併。
 */
function doorSlabGeometry() {
  const w = .52, h = 1.32
  const shape = new Shape()
  shape.moveTo(-w / 2, -h / 2)
  shape.lineTo(w / 2, -h / 2)
  shape.lineTo(w / 2, h / 2)
  shape.lineTo(-w / 2, h / 2)
  shape.closePath()
  const hole = new Path()
  hole.absarc(0, .27, .14, 0, Math.PI * 2, true)
  shape.holes.push(hole)
  const geo = new ExtrudeGeometry(shape, { depth: .06, bevelEnabled: false, curveSegments: 28 })
  geo.translate(0, 0, -.03)
  const pos = geo.attributes.position, uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h)
  return geo
}

/** 圓窗圓盤：端面 UV 正立完整對齊 [0, 1]×[0, 1]，完美貼合 512×512 彩繪暖光圓窗貼圖。 */
function roundPaneGeometry() {
  const geo = new CylinderGeometry(.5, .5, 1, 40).rotateX(Math.PI / 2)
  const pos = geo.attributes.position, uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) + .5, pos.getY(i) + .5)
  return geo
}

const CAP_PROFILE = [
  new Vector2(.5, 0), new Vector2(.5, .05), new Vector2(.485, .12), new Vector2(.455, .22),
  new Vector2(.41, .36), new Vector2(.35, .52), new Vector2(.275, .68), new Vector2(.19, .82),
  new Vector2(.1, .93), new Vector2(0, 1),
]

const UNIT_GEOS: Record<string, BufferGeometry> = {
  doorSlab: doorSlabGeometry(),
  box: new BoxGeometry(1, 1, 1),
  cyl: new CylinderGeometry(.5, .5, 1, 14),
  cone: new ConeGeometry(.5, 1, 14),
  ball: new SphereGeometry(.5, 14, 10),
  plane: new PlaneGeometry(1, 1),
  torus: new TorusGeometry(.5, .075, 8, 22),
  roundPane: roundPaneGeometry(),
  windowArch: new TorusGeometry(.5, .065, 8, 24, Math.PI),
  // 單一平滑菇帽圓頂（lathe 剖面：帽緣微捲→圓潤冠頂），取代疊層寶塔圓盤。
  capDome: new LatheGeometry(CAP_PROFILE, 28),
}

/** 把一塊幾何以世界矩陣收進對應材質桶，最後逐材質合併成單一網格。 */
function collect(col: Collector, mat: Material, shape: string, matrix: Matrix4) {
  const geo = UNIT_GEOS[shape].clone().applyMatrix4(matrix)
  const bucket = col.get(mat)
  if (bucket) bucket.push(geo)
  else col.set(mat, [geo])
}

/** 把一段麻繩圓柱依實際長度縮放 UV.v 收進麻繩材質桶，維持均勻編織密度。 */
function collectRopeSegment(
  col: Collector, mat: Material,
  x0: number, y0: number, z0: number,
  x1: number, y1: number, z1: number,
  thick: number,
) {
  const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0)
  if (len < 1e-4) return
  const geo = UNIT_GEOS.cyl.clone()
  const uv = geo.attributes.uv
  const vRepeat = Math.max(.6, len * 1.45)
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .75, uv.getY(i) * vRepeat)
  geo.applyMatrix4(segmentMatrix(x0, y0, z0, x1, y1, z1, thick))
  const bucket = col.get(mat)
  if (bucket) bucket.push(geo)
  else col.set(mat, [geo])
}

/** 把一圈麻繩箍收進麻繩材質桶（橫向繞圈編織感）。 */
function collectRopeCollar(
  col: Collector, mat: Material,
  x: number, y: number, z: number,
  w: number, h: number, d: number,
  rz = 0, ry = 0, rx = 0,
) {
  const geo = UNIT_GEOS.cyl.clone()
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.2, uv.getY(i) * .55)
  geo.applyMatrix4(partMatrix(x, y, z, w, h, d, rz, ry, rx))
  const bucket = col.get(mat)
  if (bucket) bucket.push(geo)
  else col.set(mat, [geo])
}

const _pos = new Vector3(), _quat = new Quaternion(), _scl = new Vector3(), _euler = new Euler()
function partMatrix(x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0, rx = 0) {
  _pos.set(x, y, z)
  _euler.set(rx, ry, rz)
  _quat.setFromEuler(_euler)
  _scl.set(w, h, d)
  return new Matrix4().compose(_pos, _quat, _scl)
}

const _up = new Vector3(0, 1, 0), _dir = new Vector3(), _mid = new Vector3()
function segmentMatrix(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, thick: number) {
  _dir.set(x1 - x0, y1 - y0, z1 - z0)
  const len = _dir.length()
  _mid.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  _quat.setFromUnitVectors(_up, _dir.normalize())
  _scl.set(thick, len, thick)
  return new Matrix4().compose(_mid, _quat, _scl)
}

/** 建立一座童話圓形樹屋（座標以陽台地板中心為原點，尺寸沿用舊版）。 */
type TreeDoor = { x: number; y: number; z: number; angle: number; scale: number; hinge: Object3D; parts: Collector }

/** 合併 Soft Halo 暖暈幾何收集器（單一 AdditiveBlending Mesh，零額外 DC）。 */
function pushHaloQuad(
  out: BufferGeometry[],
  x: number, y: number, z: number,
  w: number, h: number,
  hex: number,
  ry = 0, rx = 0, rz = 0,
) {
  const geo = UNIT_GEOS.plane.clone()
  geo.applyMatrix4(partMatrix(x, y, z, w, h, 1, rz, ry, rx))
  const c = new Color(hex)
  const count = geo.attributes.position.count
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  out.push(geo)
}

function createVillageHaloMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.14 },
    },
    vertexShader: `
      attribute vec3 color;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vPhase;
      void main() {
        vUv = uv;
        vColor = color;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vPhase = world.x * 1.37 + world.z * 1.91 + world.y * 0.73;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vPhase;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float glow = exp(-r * r * 3.6) * smoothstep(1.0, 0.12, r);
        float breath = 0.91 + 0.09 * sin(uTime * 1.85 + vPhase);
        float alpha = glow * uIntensity * breath;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(vColor * alpha, alpha);
      }`,
  })
}

function buildHouse(
  col: Collector, mats: VillageMats,
  cx: number, cy: number, cz: number, scale: number, theme: HouseTheme, isMain: boolean,
  trunkX = cx < 0 ? -8 : 7.6, trunkZ = cx < 0 ? -4 : -2.7, doors?: TreeDoor[],
  haloGeos?: BufferGeometry[], chimneyOut?: [number, number, number][],
) {
  const blue = theme === BLUE_HOUSE || theme.roofTiers[0] === BLUE_HOUSE.roofTiers[0]
  const roofMat = blue ? mats.roofBlue : mats.roofGarnet
  const fabricMat = blue ? mats.fabricBlue : mats.fabricGarnet
  const blossomMat = blue ? mats.flowers : mats.flowersWarm
  // 生圖花簇十字面，取代程序化粉球。
  const flowerCluster = (x: number, y: number, z: number, size = .26, yaw = 0) => {
    // Turn neighbouring sprays away from the shared plane of the planter.
    yaw += .24 * Math.sin(x * 9 + z * 7)
    P(blossomMat, 'plane', x, y, z, size, size, 1, 0, yaw)
    P(blossomMat, 'plane', x, y, z, size, size, 1, 0, yaw + Math.PI / 2)
  }
  const P = (mat: Material, shape: string, x: number, y: number, z: number,
    w: number, h: number, d: number, rz = 0, ry = 0, rx = 0) =>
    collect(col, mat, shape, partMatrix(cx + x * scale, cy + y * scale, cz + z * scale,
      w * scale, h * scale, d * scale, rz, ry, rx))
  const seg = (mat: Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, thick: number) =>
    collect(col, mat, 'cyl', segmentMatrix(cx + x0 * scale, cy + y0 * scale, cz + z0 * scale,
      cx + x1 * scale, cy + y1 * scale, cz + z1 * scale, thick * scale))
  const segWorld = (mat: Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, thick: number) =>
    collect(col, mat, 'cyl', segmentMatrix(x0, y0, z0, x1, y1, z1, thick))

  // 承重：陽台底雙縱樑＋斜撐回同側巨木樹幹，兩斜撐間加交叉綁樑，不懸空。
  const braceTies: [number, number, number][] = []
  for (const side of [-1, 1]) {
    const x = cx + side * .8 * scale
    const y = cy - .27 * scale
    segWorld(mats.bark, x, y, cz + scale, x, y, cz - 1.45 * scale, .22 * scale)
    segWorld(mats.trunkGreen, x, y, cz + .65 * scale, trunkX + side * .38, cy - 2.1 * scale, trunkZ, .26 * scale)
    segWorld(mats.trunkGreen, cx + side * 1.55 * scale, cy - .22 * scale, cz - .4 * scale,
      trunkX + side * .2, cy - 1.55 * scale, trunkZ, .17 * scale)
    // 交叉綁樑端點取斜撐上 22% 處，確實落在撐身上（舊版端點懸在撐外約 0.3m）。
    braceTies.push([x + (trunkX + side * .38 - x) * .22,
      y + (cy - 2.1 * scale - y) * .22,
      cz + .65 * scale + (trunkZ - (cz + .65 * scale)) * .22])
  }
  segWorld(mats.woodDark, braceTies[0][0], braceTies[0][1], braceTies[0][2],
    braceTies[1][0], braceTies[1][1], braceTies[1][2], .12 * scale)

  // 圓木陽台平台：樹皮底盤、木板面、邊緣圓木端面（支援非主屋透過 balconyExtra 同心加寬陽台走道）。
  const extra = theme.balconyExtra ?? (isMain ? .56 : 0)
  P(mats.bark, 'cyl', 0, -0.17, 0, 3.68 + 2 * extra, 0.24, 3.68 + 2 * extra)
  P(mats.woodDark, 'cyl', 0, -0.04, 0, 3.84 + 2 * extra, 0.12, 3.84 + 2 * extra)
  P(mats.deck, 'cyl', 0, 0.04, 0, 3.74 + 2 * extra, 0.08, 3.74 + 2 * extra)
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.34
    P(i % 2 === 0 ? mats.wood : mats.woodDark, 'cyl',
      Math.sin(a) * (1.88 + extra), -0.12, Math.cos(a) * (1.88 + extra), 0.17, 0.34, 0.17, Math.PI / 2, a + Math.PI / 2)
  }

  // 環繞陽台欄杆（梯口缺口沿用 theme.gapAngles），欄杆上花箱避開缺口。
  const posts = 12
  const postAngles: number[] = []
  for (let i = isMain ? -5 : -6; i <= 6; i++) {
    const a = (i * Math.PI) / posts
    if (theme.gapAngles.some(gap => Math.abs(a - gap) < .22)) continue
    postAngles.push(a)
    const s = Math.sin(a), c = Math.cos(a)
    const isMajor = Math.abs(i) % 3 === 0
    P(isMajor ? mats.bark : mats.woodDark, 'cyl', s * (1.82 + extra), 0.35, c * (1.82 + extra),
      isMajor ? 0.095 : 0.072, 0.64, isMajor ? 0.095 : 0.072)
    if (isMajor) P(mats.brass, 'ball', s * (1.82 + extra), 0.72, c * (1.82 + extra), 0.14, 0.14, 0.14)
  }
  for (let i = 0; i < postAngles.length - 1; i++) {
    const a0 = postAngles[i], a1 = postAngles[i + 1]
    if (a1 - a0 > 0.35) continue
    const mid = (a0 + a1) / 2
    const chord = 2 * (1.81 + extra) * Math.sin((a1 - a0) / 2) + 0.06
    P(mats.wood, 'box', Math.sin(mid) * (1.81 + extra), 0.65, Math.cos(mid) * (1.81 + extra), chord, 0.085, 0.11, 0, mid)
    P(mats.woodDark, 'box', Math.sin(mid) * (1.81 + extra), 0.34, Math.cos(mid) * (1.81 + extra), chord, 0.06, 0.08, 0, mid)
  }
  for (const a of isMain ? [2.2] : [-2.4, -1.3, 2.2]) {
    if (theme.gapAngles.some(gap => Math.abs(a - gap) < .4)) continue
    const s = Math.sin(a), c = Math.cos(a)
    P(mats.woodDark, 'box', s * (1.88 + extra), 0.74, c * (1.88 + extra), 0.62, 0.16, 0.24, 0, a)
    P(mats.moss, 'ball', s * (1.9 + extra), 0.85, c * (1.9 + extra), 0.52, 0.18, 0.22, 0, a)
    for (const off of [-.18, .05, .24])
      flowerCluster(s * (1.92 + extra) + c * off, 0.96, c * (1.92 + extra) - s * off, .27, a)
  }
  // 陽台邊苔叢已移除（原地面苔石容易擋住窄陽台與門口動線；保留外側欄杆花箱維持童話點綴）。
  // Set the wall back from the bridge turn while keeping the ladder landings fixed.
  if (isMain) { cx += .32; cz -= .38 }
  const mushA = theme.doorAngle + 2.35
  for (const [off, ms] of [[0, 1], [.22, .7], [-.2, .55]] as const) {
    const a = mushA + off
    const x = Math.sin(a) * 1.66, z = Math.cos(a) * 1.66
    P(mats.cream, 'cyl', x, 0.08 + 0.09 * ms, z, 0.11 * ms, 0.2 * ms, 0.11 * ms)
    P(mats.cap, 'ball', x, 0.08 + 0.22 * ms, z, 0.3 * ms, 0.17 * ms, 0.3 * ms)
  }

  // 環牆：切線灰泥板逐段拼，門與三扇窗留真洞口（不再是實心牆＋塗色窗）。
  const da = theme.doorAngle
  // 近景門楣底距木地板 1.50 m，屋簷與天花板等量上移，陽台和窗台保留原高度。
  const lift = doors ? 1.50 / scale - (1.48 - .145) : 0
  const R = 1.3, wallBot = .04, wallTop = 1.86 + lift
  let plankIdx = 0
  const arc = (from: number, to: number, bot: number, top: number) => {
    const steps = Math.max(1, Math.ceil((to - from) / .2))
    for (let i = 0; i < steps; i++) {
      const a = da + from + (i + .5) * (to - from) / steps
      const w = 2 * R * Math.sin((to - from) / steps / 2) + .05
      P(plankIdx++ % 3 === 2 ? mats.plasterWarm : mats.plaster, 'box',
        Math.sin(a) * R, (bot + top) / 2, Math.cos(a) * R, w, top - bot, .15, 0, a)
    }
  }
  for (const [from, to] of [[.3, .7], [1.18, 2.9], [-2.9, -1.18], [-.7, -.3]] as const) arc(from, to, wallBot, wallTop)
  arc(-.3, .3, 1.52 + lift, wallTop)
  for (const c of [-.94, .94, Math.PI]) {
    arc(c - .24, c + .24, wallBot, .58)
    arc(c - .24, c + .24, 1.42, wallTop)
  }
  // 牆腳／牆頂木環與木骨柱（分段，不封門洞）。
  for (let i = 0; i < 16; i++) {
    const a = da + i * Math.PI / 8
    if (i) P(mats.bark, 'box', Math.sin(a) * 1.32, .13, Math.cos(a) * 1.32, .54, .2, .2, 0, a)
    P(mats.woodDark, 'box', Math.sin(a) * 1.32, 1.9 + lift, Math.cos(a) * 1.32, .54, .13, .2, 0, a)
  }
  for (const rel of [-1.55, -.52, .52, 1.55, 2.45, -2.45]) {
    const a = da + rel
    P(mats.bark, 'box', Math.sin(a) * 1.33, .96 + lift / 2, Math.cos(a) * 1.33, .15, 1.84 + lift, .17, 0, a)
  }
  cy += lift * scale
  P(mats.mossDark, 'cyl', 0, 1.99, 0, 2.86, 0.1, 2.86)
  // 室內暖木天花板底襯與放射狀木椽樑，完全遮住上方 mossDark 圓盤，抬頭可見溫馨木構穹頂。
  P(mats.wood, 'cyl', 0, 1.915, 0, 2.52, 0.05, 2.52)
  P(mats.woodDark, 'cyl', 0, 1.88, 0, 0.46, 0.065, 0.46)
  for (let i = 0; i < 8; i++) {
    const a = da + (i / 8) * Math.PI * 2 + Math.PI / 8
    seg(mats.woodDark, 0, 1.885, 0, Math.sin(a) * 1.24, 1.855, Math.cos(a) * 1.24, 0.072)
  }
  P(mats.woodDark, 'torus', 0, 1.86, 0, 2.42, 2.42, 0.42, 0, 0, Math.PI / 2)

  cy -= lift * scale
  // 室內：木地板、地毯、桌燈、凳子、立體實木書櫃、床、吊燈——透窗與門縫可見。
  const nx = Math.sin(da), nz = Math.cos(da), tx = Math.cos(da), tz = -Math.sin(da)
  const local = (lx: number, lz: number): [number, number] => [tx * lx + nx * lz, tz * lx + nz * lz]
  P(mats.deck, 'cyl', 0, .1, 0, 2.44, .09, 2.44)
  const [rugX, rugZ] = local(.05, .3)
  P(mats.rug, 'box', rugX, .16, rugZ, 1.05, .035, .8, 0, da)
  const [tabX, tabZ] = local(-.42, -.15)
  P(mats.wood, 'cyl', tabX, .62, tabZ, .66, .07, .66)
  for (const [lx, lz] of [[-.2, -.2], [.2, -.2], [0, .22]] as const) {
    const [lx2, lz2] = local(-.42 + lx, -.15 + lz)
    P(mats.bark, 'cyl', lx2, .37, lz2, .07, .46, .07)
  }
  P(mats.bark, 'cyl', tabX, .68, tabZ, .2, .06, .2)
  P(mats.glow, 'ball', tabX, .84, tabZ, .24, .3, .24)
  P(mats.brass, 'cone', tabX, 1.04, tabZ, .34, .16, .34)
  const [stoolX, stoolZ] = local(.3, -.45)
  P(mats.wood, 'cyl', stoolX, .44, stoolZ, .4, .08, .4)
  P(mats.bark, 'cyl', stoolX, .27, stoolZ, .12, .3, .12)
  P(fabricMat, 'ball', stoolX, .54, stoolZ, .3, .12, .3)
  // 立體實木書櫃：獨立背板、左右側框、四層層板＋挑簷頂板，逐層擺放彩色低模書脊群。
  const [backX, backZ] = local(.63, -.84)
  P(mats.woodDark, 'box', backX, .82, backZ, .66, 1.34, .04, 0, da)
  for (const sSide of [-1, 1]) {
    const [sx, sz] = local(.63 + sSide * .305, -.745)
    P(mats.wood, 'box', sx, .82, sz, .05, 1.34, .22, 0, da)
  }
  const [topX, topZ] = local(.63, -.735)
  P(mats.woodDark, 'box', topX, 1.50, topZ, .72, .06, .25, 0, da)
  const shelfYs = [.18, .48, .79, 1.11] as const
  const bookMats = [mats.fabricGarnet, mats.fabricBlue, mats.roofTeal, mats.vermilion, mats.cap, mats.cream, mats.wood]
  shelfYs.forEach((sy, rowIdx) => {
    const [px, pz] = local(.63, -.745)
    P(mats.wood, 'box', px, sy, pz, .60, .038, .21, 0, da)
    let cursor = -.245
    for (let b = 0; b < 7; b++) {
      const bw = .052 + ((rowIdx * 3 + b * 7) % 4) * .01
      if (cursor + bw > .245) break
      const bh = .17 + ((rowIdx * 5 + b * 3) % 5) * .018
      const bd = .14 + ((b + rowIdx) % 3) * .018
      const lean = b === 6 && rowIdx % 2 === 1 ? -.16 : 0
      const [bx, bz] = local(.63 + cursor + bw * .5, -.735 + (bd - .16) * .5)
      P(bookMats[(rowIdx * 4 + b) % bookMats.length], 'box', bx, sy + .02 + bh * .5, bz, bw * .92, bh, bd, lean, da)
      cursor += bw + .008
    }
  })
  const [bedX, bedZ] = local(-.68, -.72)
  P(mats.woodDark, 'box', bedX, .3, bedZ, .78, .3, 1.05, 0, da)
  P(mats.quilt, 'box', bedX, .5, bedZ, .7, .14, .95, 0, da)
  const [pilX, pilZ] = local(-.68, -1.05)
  P(mats.cream, 'ball', pilX, .58, pilZ, .44, .16, .3, 0, da)
  P(mats.bark, 'cyl', 0, 1.68 + lift / 2, 0, .035, .42 + lift, .035)
  P(mats.glow, 'ball', 0, 1.4, 0, .2, .24, .2)

  // 門（重設計）：框柱外緣 ±.45 蓋過牆洞邊（±.384）、框深 .3 包住牆厚，門框與牆洞齊平不漏縫；
  // 補上分層倒角木套框、柱腳座與門楣冠飾＋鍵石；單片生圖貼圖門扇鉸鏈在左、向外半開 .55 rad。
  // 把手／窗環／窗櫺一律以門扇自身座標定位（u 沿門面、v 沿門面法線），不再用牆面法線偏移而懸空錯位。
  for (const sign of [-1, 1]) {
    const [fx, fz] = local(sign * .36, 1.27)
    P(mats.bark, 'box', fx, .83 + lift / 2, fz, .18, 1.66 + lift, .3, 0, da)
    // 外倒角木框邊條與柱腳木座
    const [tx2, tz2] = local(sign * .335, 1.38)
    P(mats.wood, 'box', tx2, .81 + lift / 2, tz2, .075, 1.54 + lift, .095, 0, da)
    const [plX, plZ] = local(sign * .355, 1.37)
    P(mats.woodDark, 'box', plX, .14, plZ, .19, .18, .16, 0, da)
  }
  cy += lift * scale
  const [headX, headZ] = local(0, 1.27)
  P(mats.bark, 'box', headX, 1.58, headZ, .95, .2, .35, 0, da)
  // 門楣雙層飾條＋中央鍵石＋兩端黃銅裝飾釘
  const [lintelX, lintelZ] = local(0, 1.41)
  P(mats.wood, 'box', lintelX, 1.56, lintelZ, .88, .11, .09, 0, da)
  const [crownX, crownZ] = local(0, 1.43)
  P(mats.woodDark, 'box', crownX, 1.655, crownZ, 1.04, .075, .16, 0, da)
  const [keyX, keyZ] = local(0, 1.445)
  P(mats.wood, 'box', keyX, 1.59, keyZ, .13, .19, .08, 0, da)
  for (const sign of [-1, 1]) {
    const [rivX, rivZ] = local(sign * .39, 1.455)
    P(mats.brass, 'ball', rivX, 1.57, rivZ, .05, .05, .04)
  }
  cy -= lift * scale
  const [sillX, sillZ] = local(0, 1.27)
  P(mats.bark, 'box', sillX, .07, sillZ, .94, .14, .34, 0, da)
  const ajar = doors ? 0 : .55
  const [hingeX, hingeZ] = local(-.26, 1.27)
  const walls = col
  if (doors) {
    col = new Map()
    const hinge = new Object3D()
    hinge.position.set(cx + hingeX * scale, cy, cz + hingeZ * scale)
    hinge.scale.y = 1 + lift / 1.32
    hinge.position.y += .15 * scale
    doors.push({ x: cx, y: cy, z: cz, angle: da, scale, hinge, parts: col })
  }
  const dirX = Math.cos(da - ajar), dirZ = -Math.sin(da - ajar)
  const norX = Math.sin(da - ajar), norZ = Math.cos(da - ajar)
  const onDoor = (u: number, v: number): [number, number] =>
    [hingeX + dirX * u + norX * v, hingeZ + dirZ * u + norZ * v]
  const [doorCX, doorCZ] = onDoor(.26, 0)
  P(mats.door, 'doorSlab', doorCX, .81, doorCZ, 1, 1, 1, 0, da - ajar)
  // 圓窗：木環嵌進門面、十字窗櫺兩端埋入扇體、玻璃圓片位於門扇厚度中央。
  const [winX, winZ] = onDoor(.26, .032)
  P(mats.bark, 'torus', winX, 1.08, winZ, .29, .29, .55, 0, da - ajar)
  const [glassX, glassZ] = onDoor(.26, 0)
  P(mats.glass, 'cyl', glassX, 1.08, glassZ, .27, .015, .27, Math.PI / 2, da - ajar + Math.PI / 2)
  P(mats.bark, 'box', glassX, 1.08, glassZ, .28, .025, .02, 0, da - ajar)
  P(mats.bark, 'box', glassX, 1.08, glassZ, .025, .28, .032, 0, da - ajar)
  // 鉸鏈：扇面左緣兩組黃銅鐵片＋軸柱，軸心即 hinge 點，開門方向一目了然。
  for (const hy of [.38, 1.24]) {
    const [hx, hz] = onDoor(.05, .04)
    P(mats.brass, 'box', hx, hy, hz, .1, .07, .02, 0, da - ajar)
    P(mats.bark, 'cyl', hingeX, hy, hingeZ, .045, .16, .045)
  }
  // 把手：背板貼門面、柄桿沿門面法線伸出、圓鈕套住桿端；內側同軸一顆小鈕。
  const [plateX, plateZ] = onDoor(.44, .04)
  P(mats.brass, 'box', plateX, .8, plateZ, .07, .18, .02, 0, da - ajar)
  const [stemX0, stemZ0] = onDoor(.44, .03)
  const [stemX1, stemZ1] = onDoor(.44, .11)
  seg(mats.brass, stemX0, .8, stemZ0, stemX1, .8, stemZ1, .035)
  const [knobX, knobZ] = onDoor(.44, .125)
  P(mats.brass, 'ball', knobX, .8, knobZ, .09, .09, .09)
  const [knobInX, knobInZ] = onDoor(.44, -.075)
  seg(mats.brass, stemX0, .8, stemZ0, knobInX, .8, knobInZ, .035)
  P(mats.brass, 'ball', knobInX, .8, knobInZ, .08, .08, .08)
  col = walls
  const [stepX, stepZ] = local(0, 1.52)
  P(mats.wood, 'box', stepX, .07, stepZ, .88, .12, .36, 0, da)
  cy += lift * scale
  // 曲面菇帽門簷：單一圓頂菇帽（非平板）＋菌褶底盤＋斑點，雙木托架接回牆面。
  const [awnX, awnZ] = local(0, 1.62)
  P(mats.gill, 'cyl', awnX, 1.72, awnZ, 1.54, .07, 1.12, 0, da)
  P(roofMat, 'capDome', awnX, 1.74, awnZ, 1.58, .5, 1.14, 0, da)
  for (const [lx, lz, ss] of [[-.34, 1.74, .3], [.16, 1.9, .24], [.44, 1.62, .2]] as const) {
    const [sx, sz] = local(lx, lz)
    P(mats.cream, 'ball', sx, 2.02 - Math.abs(lx) * .22, sz, ss, .06, ss * .8, 0, da)
  }
  for (const sign of [-1, 1]) {
    const [bx, bz] = local(sign * .5, 1.3)
    const [ex, ez] = local(sign * .58, 1.86)
    seg(mats.bark, bx, 1.3, bz, ex, 1.7, ez, .07)
    P(mats.bark, 'box', bx, 1.42, bz, .12, .34, .21, 0, da)
  }
  cy -= lift * scale
  // 窗：木框、拱飾、十字格柵、真玻璃、花槽（背面窗花槽較小）。
  for (const rel of [-.94, .94, Math.PI]) {
    const a = da + rel
    const s = Math.sin(a), c = Math.cos(a)
    for (const sign of [-1, 1])
      P(mats.woodDark, 'box', s * 1.31 + c * sign * .34, 1, c * 1.31 - s * sign * .34, .11, .94, .2, 0, a)
    P(mats.woodDark, 'box', s * 1.31, 1.47, c * 1.31, .83, .12, .244, 0, a)
    P(mats.bark, 'windowArch', s * 1.39, 1.49, c * 1.39, .67, .49, 1.05, 0, a)
    P(mats.wood, 'box', s * 1.35, .54, c * 1.35, .86, .1, .3, 0, a)
    P(mats.glass, 'plane', s * 1.3, 1, c * 1.3, .58, .84, 1, 0, a)
    // 真透明玻璃窗不在窗櫺外側或陽台地板貼人工黃光貼片，避免模糊窗框與地板假光斑。
    P(mats.bark, 'box', s * 1.338, 1, c * 1.338, .045, .86, .045, 0, a)
    P(mats.bark, 'box', s * 1.352, 1, c * 1.352, .6, .045, .064, 0, a)
    if (rel === Math.PI) {
      P(mats.moss, 'ball', s * 1.42, .62, c * 1.42, .52, .16, .24, 0, a)
      continue
    }
    P(mats.woodDark, 'box', s * 1.44, .42, c * 1.44, .78, .17, .24, 0, a)
    for (const offset of [-.26, 0, .26]) {
      P(mats.moss, 'ball', s * 1.48 + c * offset, .55, c * 1.48 - s * offset, .24, .2, .24)
      flowerCluster(s * 1.53 + c * offset, .68, c * 1.53 - s * offset, .27, a)
    }
  }

  // 楓葉旗：側牆垂掛，桿端以繩索吊回屋簷，不擋陽台步行圈。
  const ba = da + 1.55
  const bs = Math.sin(ba), bc = Math.cos(ba)
  P(mats.banner, 'plane', bs * 1.52, 1.3, bc * 1.52, .54, .98, 1, 0, ba)
  seg(mats.bark, bs * 1.52 - bc * .34, 1.82, bc * 1.52 + bs * .34, bs * 1.52 + bc * .34, 1.82, bc * 1.52 - bs * .34, .05)
  for (const sign of [-1, 1])
    seg(mats.barkDark, bs * 1.52 + bc * sign * .3, 1.82, bc * 1.52 - bs * sign * .3,
      bs * 1.78 + bc * sign * .3, 2.02, bc * 1.78 - bs * sign * .3, .025)
  P(mats.brass, 'cone', bs * 1.52, .74, bc * 1.52, .12, .18, .12, Math.PI)

  cy += lift * scale
  // 屋簷：獨立菌褶底盤＋帽緣包邊（單一菇帽的下緣，不再疊盤）。
  P(mats.gill, 'cyl', 0, 1.94, 0, 4.39, 0.14, 4.39)
  P(mats.bark, 'torus', 0, 1.99, 0, 4.38, 4.38, 0.55, 0, 0, Math.PI / 2)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13
    P(mats.woodDark, 'box', Math.sin(a) * 1.95, 1.88, Math.cos(a) * 1.95, 0.42, 0.09, 0.1, -0.14, a - Math.PI / 2)
  }
  // 單一平滑菇帽圓頂（lathe，生圖瓦紋染色）＋奶油斑點貼合曲面；無疊層、無菇頭寶珠。
  P(roofMat, 'capDome', 0, 1.98, 0, 4.44, 1.92, 4.44)
  for (const [rel, rr, ss] of [[.4, 1.55, .42], [1.5, 1.35, .36], [2.6, 1.6, .4], [-1.1, 1.45, .38], [-2.3, 1.3, .34], [.9, .82, .3], [-.6, .7, .28], [3.4, .95, .32]] as const) {
    const a = da + rel
    // 斑點沿實際旋轉剖面與坡度貼合，避免在屋頂窗旁懸空。
    if (Math.cos(a - theme.dormerAngle) > .79) continue
    const radius = rr / 4.44
    const k = CAP_PROFILE.findIndex(v => v.x <= radius)
    const lo = CAP_PROFILE[k - 1], hi = CAP_PROFILE[k]
    const f = (lo.x - radius) / (lo.x - hi.x)
    const sy = 1.98 + 1.92 * (lo.y + f * (hi.y - lo.y))
    const slope = 1.92 * (hi.y - lo.y) / (4.44 * (lo.x - hi.x))
    _dir.set(Math.sin(a) * slope, 1, Math.cos(a) * slope).normalize()
    _quat.setFromUnitVectors(_up, _dir)
    _pos.set(cx + scale * rr * Math.sin(a), cy + scale * (sy - .022), cz + scale * rr * Math.cos(a))
    _scl.set(ss * scale, .095 * scale, ss * .82 * scale)
    collect(col, mats.cream, 'ball', new Matrix4().compose(_pos, _quat, _scl))
  }
  P(mats.cream, 'ball', 0, 3.9, 0, .3, .2, .3)
  P(mats.brass, 'ball', 0, 4.02, 0, .14, .14, .14)

  // 主帽在窗台高度仍有約 2.05 的半徑。窗面向外突出，側牆伸回瓦面內。
  const ma = theme.dormerAngle
  const ms = Math.sin(ma), mc = Math.cos(ma)
  const dormer = (mat: Material, shape: string, lx: number, y: number, depth: number,
    w: number, h: number, d: number) =>
    P(mat, shape, ms * depth + mc * lx, y, mc * depth - ms * lx, w, h, d, 0, ma)
  const wy = 2.91
  dormer(mats.plasterWarm, 'box', 0, 2.86, 1.57, 1.08, 1.10, 1.08)
  for (const side of [-1, 1]) {
    dormer(mats.wood, 'box', side * .506, 2.865, 2.11, .085, 1.09, .10)
  }
  // 彩繪暖光圓窗面、圓木框、古銅內緣與前後錯開的十字窗櫺。
  dormer(mats.dormerWindow, 'roundPane', 0, wy, 2.132, .82, .82, .026)
  dormer(mats.woodDark, 'torus', 0, wy, 2.145, .839, .839, .84)
  dormer(mats.brass, 'torus', 0, wy, 2.17, .746, .746, .32)
  dormer(mats.woodDark, 'box', 0, wy, 2.169, .048, .79, .036)
  dormer(mats.woodDark, 'box', 0, wy, 2.183, .79, .048, .033)
  dormer(mats.woodDark, 'box', 0, 2.38, 2.094, 1.19, .102, .34)
  dormer(mats.wood, 'box', 0, 2.41, 2.239, .81, .15, .19)
  for (const off of [-.28, 0, .28]) {
    dormer(mats.moss, 'ball', off, 2.49, 2.24, .27, .105, .17)
    flowerCluster(ms * 2.25 + mc * off, 2.55, mc * 2.25 - ms * off, .19, ma)
  }
  dormer(mats.gill, 'cyl', 0, 3.422, 1.795, 1.65, .092, 1.45)
  dormer(roofMat, 'capDome', 0, 3.452, 1.795, 1.62, .39, 1.42)
  // 閣樓發光圓窗交由真實 Bloom 發光，不在窗框外貼人工黃光片。

  // 煙囪穿出菇帽斜面：套用真實磚石紋（atlas3-chimney-stone），移除靜止圓球煙改由全場景 GPU 羽化炊煙接管。
  const cs = theme.chimneySide
  const chX = cs * 1.05, chZ = -0.34
  P(mats.chimney, 'box', chX, 2.95, chZ, 0.44, 1.15, 0.44, -cs * 0.06)
  P(mats.chimney, 'box', chX + cs * 0.04, 3.48, chZ, 0.5, 0.24, 0.5, -cs * 0.06)
  P(mats.chimneyCap, 'box', chX + cs * 0.06, 3.66, chZ, 0.6, 0.14, 0.6, -cs * 0.06)
  P(mats.barkDark, 'box', chX + cs * 0.06, 3.735, chZ, 0.34, 0.02, 0.34, -cs * 0.06)
  if (chimneyOut) {
    chimneyOut.push([cx + (chX + cs * 0.06) * scale, cy + 3.76 * scale, cz + chZ * scale])
  }
  // 簷下吊燈：臂桿接回屋簷，位置避開梯口；加上交叉 Soft Halo 暖暈。
  for (const offset of theme.lanternOffsets) {
    const la = da + offset
    const lx = Math.sin(la) * 1.98, lz = Math.cos(la) * 1.98
    seg(mats.bark, Math.sin(la) * 1.7, 1.94, Math.cos(la) * 1.7, lx, 1.9, lz, .05)
    P(mats.bark, 'cyl', lx, 1.68, lz, 0.036, 0.44, 0.036)
    P(mats.brass, 'cone', lx, 1.42, lz, 0.38, 0.2, 0.38)
    P(mats.glow, 'ball', lx, 1.2, lz, 0.27, 0.34, 0.27)
    P(mats.bark, 'cyl', lx, 1.0, lz, 0.22, 0.07, 0.22)
    P(mats.brass, 'ball', lx, 0.93, lz, 0.08, 0.08, 0.08)
    if (haloGeos) {
      const wx = cx + lx * scale, wy2 = cy + 1.2 * scale, wz = cz + lz * scale
      pushHaloQuad(haloGeos, wx, wy2, wz, 0.62 * scale, 0.62 * scale, 0xffd27a, la)
      pushHaloQuad(haloGeos, wx, wy2, wz, 0.62 * scale, 0.62 * scale, 0xffd27a, la + Math.PI / 2)
    }
  }
  if (isMain) {
    const [gx, gz] = local(.62, 1.5)
    seg(mats.bark, gx, 1.86, gz, gx, 1.62, gz, .03)
    P(mats.brass, 'cone', gx, 1.56, gz, 0.26, 0.14, 0.26)
    P(mats.glow, 'ball', gx, 1.42, gz, 0.19, 0.22, 0.19)
    P(mats.bark, 'cyl', gx, 1.3, gz, 0.14, 0.05, 0.14)
    if (haloGeos) {
      const wx = cx + gx * scale, wy2 = cy + 1.42 * scale, wz = cz + gz * scale
      pushHaloQuad(haloGeos, wx, wy2, wz, 0.52 * scale, 0.52 * scale, 0xffd684, da)
      pushHaloQuad(haloGeos, wx, wy2, wz, 0.52 * scale, 0.52 * scale, 0xffd684, da + Math.PI / 2)
    }
  }
}

/** 吊橋兩端的樹屋，上下層錯開以留出屋頂和登梯空間。 */
export function addVillage(put: Put, tag?: HouseTagFn, parent?: Object3D) {
  const timber = tag ? tag('timber') : put
  const wood = tag ? tag('wood') : put
  const stone = tag ? tag('stone') : put
  const foliage = tag ? tag('foliage') : put
  const col: Collector = new Map()
  const { mats, textures } = villageMaterials()
  const houses: Mesh[] = []
  const doors: TreeDoor[] = []
  const haloGeos: BufferGeometry[] = []
  const chimneyPositions: [number, number, number][] = []
  let haloMat: ShaderMaterial | null = null
  const ropeHook: RopeHook | undefined = parent ? {
    seg: (x0, y0, z0, x1, y1, z1, thick) => collectRopeSegment(col, mats.rope, x0, y0, z0, x1, y1, z1, thick),
    knot: (x, y, z, w, h, d) => collect(col, mats.rope, 'ball', partMatrix(x, y, z, w, h, d)),
  } : undefined

  buildHouse(col, mats, -5.38, 2.02, .45, .72, { ...BLUE_HOUSE, doorAngle: .55, gapAngles: [.9, 1.38], balconyExtra: .48 }, false, undefined, undefined, doors, parent ? haloGeos : undefined, chimneyPositions)
  buildHouse(col, mats, -8.55, -.76, -.08, .84, { ...GARNET_HOUSE, doorAngle: .52, gapAngles: [1.12], balconyExtra: .42 }, false, undefined, undefined, doors, parent ? haloGeos : undefined, chimneyPositions)
  for (let i = 0; i < 15; i++) {
    timber('log', i % 2 ? WOOD : CEDAR, -7.53 + i * .2, -.91, .35, .21, 1.45, .21, 0, 0, Math.PI / 2)
  }
  putSegment(timber, WOOD, -5.1, -1.06, .35, -8, -3, -4, .26)
  // 圓木道東端懸臂斜撐接回吊橋樹幹，不讓端頭懸空。
  putSegment(timber, WOOD, -4.85, -1.0, .35, -4.86, -1.55, 1.2, .16)
  addLadder(timber, -5.45, -.86, .8, -4.2, 2.06, 1.38, .5, 10, true, .9, ropeHook)
  // 繩頭綁在橫木上，再由兩根短木接回陽台。
  putSegment(timber, WOOD, -4.44, 2.02, 1.68, -3.96, 2.02, 1.08, .14)
  for (const side of [-1, 1]) {
    const x = -4.2 + side * .15, z = 1.38 - side * .19
    putSegment(timber, WOOD, x, 2.02, z, x - .31, 2.02, z - .25, .12)
  }

  // 左樹屋右前陽台通往高空圓木道（i = -9 承重橫樑）的 12 階森林繩梯與雙端支撐。
  addLadder(timber, -3.75, 2.04, .68, -2.025, 5.42, -.45, .48, 12, true, undefined, ropeHook)
  const canopyHoriz = Math.hypot(-2.025 - -3.75, -.45 - .68)
  const canopySx = (.68 - -.45) / canopyHoriz
  const canopySz = (-2.025 - -3.75) / canopyHoriz
  putSegment(
    timber, WOOD,
    -3.75 - canopySx * .31, 2.02, .68 - canopySz * .31,
    -3.75 + canopySx * .31, 2.02, .68 + canopySz * .31,
    .14,
  )
  for (const side of [-1, 1]) {
    const bx = -3.75 + canopySx * side * .21
    const bz = .68 + canopySz * side * .21
    putSegment(timber, WOOD, bx, 2.02, bz, -4.18, 2.02, side < 0 ? .48 : .72, .12)
    putSegment(timber, WOOD, bx, 1.98, bz, -4.804, 1.826, side < 0 ? .36 : .78, .1)
  }
  putSegment(
    timber, WOOD,
    -2.025 - canopySx * .3, 5.4, -.45 - canopySz * .3,
    -2.025 + canopySx * .3, 5.4, -.45 + canopySz * .3,
    .12,
  )
  for (const side of [-1, 1]) {
    const tx = -2.025 + canopySx * side * .22
    const tz = -.45 + canopySz * side * .22
    putSegment(timber, WOOD, tx, 5.38, tz, tx, side < 0 ? 5.26 : 5.32, side < 0 ? -.95 : -.78, .11)
    putSegment(timber, WOOD, tx, 5.36, tz, -2.025, 5.13, side < 0 ? -.65 : -.28, .1)
  }

  buildHouse(col, mats, 6.4, -.64, 1.25, .9, { ...BLUE_HOUSE, lanternOffsets: [-1.22] }, true, undefined, undefined, doors, parent ? haloGeos : undefined, chimneyPositions)
  buildHouse(col, mats, 9.65, 2.34, 1.05, .82, { ...GARNET_HOUSE, doorAngle: 0.0, gapAngles: [-.68, .654], lanternOffsets: [-1.85, 1.3], balconyExtra: .42 }, false, undefined, undefined, doors, parent ? haloGeos : undefined, chimneyPositions)

  // 右橋頭以短階銜接主屋陽台。
  for (let i = 0; i < 3; i++) {
    wood('plank', HONEY, 4.12 + i * .195, -1.12 + i * .205, .35, .194, .21, 1.42)
  }
  putSegment(timber, WOOD, 4.12, -1.29, .35, 5.12, -.89, .35, .18)
  // 短階西端斜撐接回吊橋樹幹，不讓端頭懸空。
  putSegment(timber, WOOD, 4.8, -1.05, .35, 4.86, -1.55, 1.2, .16)

  // 三根橫木從陽台缺口斜伸到梯腳，托住兩根梯柱；下方斜撐接回主屋底斜撐。
  for (const i of [-1, 0, 1]) {
    putSegment(timber, i ? HONEY : CEDAR, 7.52 + i * .14, -.7, 2.46 + i * .15, 8.32 + i * .2, -.7, 2.12 + i * .16, .26)
  }
  putSegment(timber, WOOD, 7.42, -1.46, .25, 8.22, -.8, 2.19, .14)
  // 外側橫木內端由這根橫樑承接並嵌入陽台底盤。
  putSegment(timber, WOOD, 7.72, -.88, 2.67, 7.26, -.88, 2.2, .18)

  // 梯子 1：下層草丘通往主屋右前陽台的登屋短木梯
  addLadder(timber, 7.16, -2.18, 3.23, 7.02, -0.58, 2.64, 0.54, 6, false, .42)

  // 梯子 2：下層主屋右露台斜連上層石榴紅屋左前陽台的空中木梯
  addLadder(timber, 8.22, -.62, 2.19, 8.77, 2.36, 2.13, .5, 10, false, -.68)

  // 梯子 3：上層樹屋右前梯口垂掛而下的長森林繩梯
  addLadder(timber, 10.66, -1.5, 2.37, 10.66, 2.36, 2.37, .48, 12, true, .654, ropeHook)
  putSegment(timber, WOOD, 10.35, 2.32, 2.6, 10.97, 2.32, 2.14, .14)
  for (const side of [-1, 1]) {
    const x = 10.66 + side * .19, z = 2.37 - side * .146
    putSegment(timber, WOOD, x, 2.32, z, x - .23, 2.32, z - .3, .12)
  }

  // 梯底和退後一步的位置都落在同一塊苔岩上，岩腳延伸到林谷；支橋入口處跳過擋口小苔岩。
  for (const [x, y, z, skip] of [
    [7.2, -2.18, 3.7, [0, 1, 2, 3]],
    [11, -1.5, 2.86, [0, 1, 2, 11]],
  ] as [number, number, number, readonly number[]][]) {
    stone('rock', 0x42493c, x, y - 4, z, 3.25, 8.1, 3.25)
    foliage('log', 0x46553a, x, y - .32, z, 2.5, .55, 2.5)
    foliage('log', MOSS_DARK, x, y - .08, z, 2.38, .18, 2.38)
    for (let i = 0; i < 12; i++) {
      if (skip.includes(i)) continue
      const a = i * Math.PI / 6
      foliage('rock', i % 3 ? MOSS_DARK : MOSS_LIGHT, x + 1.13 * Math.sin(a), y - .05, z + 1.13 * Math.cos(a), .52, .24, .4, a)
    }
  }

  // 上層陽台底緣自然垂掛的兩組交叉透空青藤卡片與暖色小光花
  for (const [vx, vy, vz, count, yawBase] of [
    [9.42, 2.15, 2.49, 5, .32],
    [11.1, 2.15, 1.61, 5, -.48],
  ] as const) {
    if (parent) {
      const h = count * .28
      const w = .92
      const cy = vy + .1 - h / 2
      collect(col, mats.hangingVine, 'plane', partMatrix(vx, cy, vz, w, h, 1, .03, yawBase))
      collect(col, mats.hangingVine, 'plane', partMatrix(vx, cy, vz, w, h, 1, -.03, yawBase + Math.PI / 2))
    } else {
      for (let i = 0; i < count; i++) {
        foliage(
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
    }
  }

  // Each trail section shares the atlas and merged meshes through Object3D.clone().
  function mount(target: Object3D, batch: Collector) {
    for (const [mat, geos] of batch) {
      const merged = mergeGeometries(geos)
      geos.forEach(g => g.dispose())
      if (!merged) continue
      const mesh = new Mesh(merged, mat)
      const seeThrough = mat === mats.glass || mat === mats.glow || mat === mats.glowAmber || mat === mats.dormerWindow
      const cutout = mat === mats.flowers || mat === mats.flowersWarm || mat === mats.sprig || mat === mats.ivy || mat === mats.hangingVine
      mesh.castShadow = mesh.receiveShadow = !seeThrough && !cutout
      if (cutout) mesh.userData.noShadow = true
      houses.push(mesh)
      target.add(mesh)
    }
  }
  if (parent) {
    mount(parent, col)
    if (haloGeos.length) {
      const mergedHalo = mergeGeometries(haloGeos)
      haloGeos.forEach(g => g.dispose())
      haloGeos.length = 0
      if (mergedHalo) {
        haloMat = createVillageHaloMaterial()
        const haloMesh = new Mesh(mergedHalo, haloMat)
        haloMesh.castShadow = haloMesh.receiveShadow = false
        haloMesh.userData.noShadow = true
        haloMesh.userData.noAo = true
        haloMesh.renderOrder = 4
        houses.push(haloMesh)
        parent.add(haloMesh)
      }
    }
    for (const { hinge, parts } of doors) {
      parent.add(hinge)
      mount(hinge, parts)
      for (const child of hinge.children) child.position.copy(hinge.position).multiplyScalar(-1)
      parts.clear()
    }
  }

  function addTrailDetails(target: Object3D) {
    const batch: Collector = new Map()
    return {
      house(treeX: number, treeZ: number, y: number, scale: number, blue: boolean) {
        const facing = -Math.sign(treeX) * .56
        const theme = blue ? BLUE_HOUSE : GARNET_HOUSE
        buildHouse(batch, mats, treeX - Math.sign(treeX) * .85, y, treeZ + 3.15, scale,
          { ...theme, doorAngle: facing, gapAngles: [], dormerAngle: facing + theme.dormerAngle },
          false, treeX, treeZ)
      },
      roof(x: number, y: number, z: number, r: number, style: 'blue' | 'teal' | 'orange' | 'red') {
        const material = { blue: mats.roofBlue, teal: mats.roofTeal, orange: mats.cap, red: mats.vermilion }[style]
        collect(batch, material, 'capDome', partMatrix(x, y + 1.81*r, z, 3.05*r, 1.14*r, 3.05*r))
        collect(batch, mats.gill, 'cyl', partMatrix(x, y + 1.77*r, z, 3.04*r, .11*r, 3.04*r))
      },
      distantDormer(x: number, y: number, z: number, r: number, angle: number, style: 'blue' | 'teal' | 'orange' | 'red') {
        const material = { blue: mats.roofBlue, teal: mats.roofTeal, orange: mats.cap, red: mats.vermilion }[style]
        const s = Math.sin(angle), c = Math.cos(angle)
        const putPart = (mat: Material, shape: string, depth: number, ly: number, w: number, h: number, d: number) =>
          collect(batch, mat, shape, partMatrix(x + s * depth * r, y + ly * r, z + c * depth * r, w * r, h * r, d * r, 0, angle))
        putPart(mats.plasterWarm, 'box', .92, 2.31, .64, .64, .64)
        putPart(mats.dormerWindow, 'roundPane', 1.245, 2.32, .52, .52, .02)
        putPart(mats.woodDark, 'torus', 1.255, 2.32, .54, .54, .54)
        putPart(mats.brass, 'torus', 1.268, 2.32, .48, .48, .22)
        putPart(mats.woodDark, 'box', 1.23, 2.00, .72, .07, .22)
        putPart(mats.gill, 'cyl', 1.04, 2.64, .96, .06, .88)
        putPart(material, 'capDome', 1.04, 2.66, .94, .24, .86)
      },
      distantDoor(cx: number, cy: number, cz: number, yaw: number, w: number, h: number, d: number) {
        collect(batch, mats.door, 'doorSlab', partMatrix(cx, cy, cz, w / .52, h / 1.32, d / .06, 0, yaw))
      },
      distantRug(x: number, y: number, z: number, dia: number, h: number, yaw = 0) {
        collect(batch, mats.rug, 'cyl', partMatrix(x, y, z, dia, h, dia, 0, yaw))
      },
      rope(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, thick: number) {
        collectRopeSegment(batch, mats.rope, x0, y0, z0, x1, y1, z1, thick)
      },
      ropeCollar(x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0, rx = 0) {
        collectRopeCollar(batch, mats.rope, x, y, z, w, h, d, rz, ry, rx)
      },
      lanternGlow(x: number, y: number, z: number, w: number, h: number, d: number) {
        collect(batch, mats.glow, 'ball', partMatrix(x, y, z, w, h, d))
      },
      flowerBox(x: number, y: number, z: number, r: number, angle: number) {
        const px = x + 1.09*r*Math.sin(angle), pz = z + 1.09*r*Math.cos(angle)
        collect(batch, mats.wood, 'box', partMatrix(px, y + .46*r, pz, .57*r, .13*r, .22*r, 0, angle))
        for (const offset of [-.4, .4]) {
          collect(batch, mats.flowers, 'plane', partMatrix(px, y + .59*r, pz, .52*r, .28*r, 1, 0, angle + offset))
        }
      },
      planter(side: number, y: number, z: number, i: number) {
        const x = side * 1.56
        collect(batch, mats.woodDark, 'box', partMatrix(x, y + .05, z, .26, .16, .49))
        for (const turn of [-.62, .62]) {
          collect(batch, mats.sprig, 'plane', partMatrix(x, y + .215, z, .55, .36, 1, 0, turn))
          // Keep the blossoms off the two leaf planes, including at their centre.
          if (i % 3 === 0) collect(batch, mats.flowers, 'plane',
            partMatrix(x - side * .035, y + .275, z + Math.sign(turn) * .085, .34, .28, 1, 0, turn * .55))
        }
        collect(batch, mats.ivy, 'plane', partMatrix(x + side * .14, y - .22, z, .55, .68, 1, 0, side * Math.PI / 2))
      },
      mossBranch(side: number, y: number, z: number, i: number) {
        const x = side * 1.56
        const yaw = side * (.35 + (i % 3) * .18)
        collect(batch, mats.bark, 'cyl', partMatrix(x, y + .08, z, .11, .56, .11, .16 * side, yaw, Math.PI / 2 - .12))
        collect(batch, mats.barkDark, 'cyl', partMatrix(x - side * .06, y + .13, z + .14, .065, .28, .065, -.35 * side, yaw + .5, Math.PI / 3))
        collect(batch, mats.moss, 'ball', partMatrix(x + side * .02, y + .12, z - .06, .24, .11, .28, 0, yaw))
        for (const turn of [-.55, .55]) {
          collect(batch, mats.sprig, 'plane', partMatrix(x + side * .04, y + .17, z + .05, .42, .28, 1, 0, turn + yaw * .4))
        }
      },
      hangingVine(side: number, y: number, z: number, i: number) {
        const x = side * 1.66
        const h = .82 + (i % 3) * .16
        collect(batch, mats.hangingVine, 'plane', partMatrix(x + side * .06, y - h * .42, z, .58, h, 1, .04 * side, side * Math.PI / 2 + (i % 2 ? .18 : -.18)))
        collect(batch, mats.sprig, 'plane', partMatrix(x - side * .04, y + .11, z + .08, .38, .24, 1, 0, .42 * side))
      },
      glowMushrooms(side: number, y: number, z: number, i: number) {
        const x = side * 1.56
        const offsets = [
          [0, 0, 1.0],
          [side * .05, .14, .72],
          [-side * .04, -.13, .58],
        ] as const
        for (const [ox, oz, s] of offsets) {
          collect(batch, mats.cream, 'cyl', partMatrix(x + ox, y + .09 * s, z + oz, .055 * s, .18 * s, .055 * s, (ox * 1.4)))
          collect(batch, mats.glowAmber, 'capDome', partMatrix(x + ox, y + .16 * s, z + oz, .2 * s, .11 * s, .2 * s))
        }
        collect(batch, mats.sprig, 'plane', partMatrix(x + side * .05, y + .12, z + (i % 2 ? .06 : -.06), .4, .26, 1, 0, .52 * side))
      },
      pillarFern(x: number, y: number, z: number, i: number) {
        const yaw = i * 1.17
        for (const turn of [0, Math.PI / 3, -Math.PI / 3]) {
          collect(batch, mats.sprig, 'plane', partMatrix(x, y + .1, z, .56, .38, 1, .14, yaw + turn))
        }
        collect(batch, mats.ivy, 'plane', partMatrix(x, y - .24, z + .16, .48, .62, 1, 0, yaw * .3))
      },
      finish() { mount(target, batch) },
    }
  }

  function update(t: number, night: number, dusk: number) {
    if (!haloMat) return
    haloMat.uniforms.uTime.value = t
    const warmth = Math.max(0, Math.min(1, Math.max(night, dusk * 0.72)))
    haloMat.uniforms.uIntensity.value = 0.04 + 0.34 * warmth
  }

  function dispose() {
    for (const door of doors) door.hinge.removeFromParent()
    for (const house of houses) {
      house.removeFromParent()
      house.geometry.dispose()
    }
    haloMat?.dispose()
    for (const mat of Object.values(mats)) mat.dispose()
    for (const tex of textures) tex.dispose()
  }
  return { addTrailDetails, doors, chimneyPositions, update, dispose }
}

export type TrailDetails = ReturnType<ReturnType<typeof addVillage>['addTrailDetails']>

export type Pose = [x: number, y: number, z: number, yaw: number, pitch: number]

/** 以移動距離與轉頭幅度分配進度，平滑通過每個視角；起點與終點自然停下。 */
export function route(keys: Pose[]) {
  const at = [0]
  for (let i = 1; i < keys.length; i++) {
    const [a, b] = [keys[i - 1], keys[i]]
    at.push(at[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + Math.abs(b[3] - a[3]) * .5)
  }
  const last = keys.length - 1
  const length = at[last]
  const slope = (i: number, axis: number) => i === 0 || i === last ? 0
    : (keys[i + 1][axis] - keys[i - 1][axis]) / (at[i + 1] - at[i - 1])
  return {
    length,
    progressOf: (index: number) => at[index] / length,
    pose(progress: number): Pose {
      const d = progress * length
      let i = 0
      while (i < last - 1 && d > at[i + 1]) i++
      const span = at[i + 1] - at[i]
      const t = (d - at[i]) / span
      const ease = t * t * (3 - 2 * t)
      return keys[i].map((from, axis) => from + (keys[i + 1][axis] - from) * ease
        + span * t * (1 - t) * ((1 - t) * slope(i, axis) - t * slope(i + 1, axis))) as Pose
    },
  }
}

// 左右陽台與左橋頭共用交會點，換梯時鏡頭不跳動。
export const leftLadderFoot: Pose = [-4.55, .2, .35, -1.6, -.22]
export const leftHouseWalk = route([
  [-.95, -.38, .35, -.14, -.14], [-1.65, -.26, .35, -.8, -.18],
  [-2.4, -.17, .35, -1.45, -.24], [-3.5, .02, .35, -1.57, -.24],
  leftLadderFoot, [-5.35, .2, .35, -1.62, -.2],
  [-6.2, .19, .4, -1.78, -.18], [-6.88, .17, .58, -1.96, -.16],
  [-7.248, .15, .832, -2.28, -.15], [-7.61, .14, 1.214, -2.58, -.15],
  [-8.056, .14, 1.442, -2.3, -.15], [-8.55, .14, 1.53, -1.98, -.15],
  [-9.038, .15, 1.423, -1.72, -.14],
])
export const LEFT_FORK = leftHouseWalk.progressOf(6)
export const LEFT_LADDER_STOP = leftHouseWalk.progressOf(4)
export const LEFT_LADDER_MIN = LEFT_LADDER_STOP - .095
export const LEFT_LADDER_MAX = leftHouseWalk.progressOf(7)
export const WEST_LADDER_RANGE = .48
const leftBalconyStart: Pose = [-4.5, 2.95, 1.5, 1.48, -.19]
// Both approaches meet on the same side of the ropes, looking up the incline.
const leftAscent: Pose[] = [
  [-5.65, .32, .48, 2.19, .36], [-5.39, .94, .62, 2.19, .36],
  [-5.12, 1.56, .77, 2.2, .22], [-4.91, 2.14, .94, 2.2, -.08],
  [-4.74, 2.69, 1.14, 2.15, -.28], leftBalconyStart,
]
export const leftFrontClimb = route([
  [-6.2, .19, .4, 1.98, .18], ...leftAscent,
])
const leftTop: Pose = [-3.72, 2.95, 1.02, -.60, .15]
export const leftBalcony = route([
  leftBalconyStart, [-4.22, 2.95, 1.54, 1.2, -.16], [-3.95, 2.95, 1.44, .65, -.12],
  [-3.76, 2.95, 1.24, -.1, 0], leftTop,
])
const skyFoot: Pose = [7.72,.4,2.55,.95,.1]
const skyTop: Pose = [8.98,3.26,2.46,1.62,-.28]
const ropeTop: Pose = [10.54,3.26,2.26,1.72,-.32]
export const upperBalcony = route([
  skyTop, [9.32,3.26,2.57,1.56,-.28], [9.66,3.26,2.62,1.52,-.29],
  [10,3.26,2.57,1.58,-.31], [10.3,3.26,2.43,1.66,-.32], ropeTop,
])

/** 入口五把梯子的第一人稱視角：梯前、攀爬、在簷外轉身，再走進陽台眺望。 */
export const villageClimbs = [
  { zh: '左樹屋梯', en: 'Left treehouse ladder', approach: undefined, ...route([
    [-4.55, .2, .35, 2 * Math.PI - 1.6, -.22], [-5.06, .21, .32, 3.43, .12], [-5.43, .24, .35, 2.54, .26],
    ...leftAscent,
  ]) },
  { zh: '右短梯', en: 'Short ladder', approach: undefined, ...route([
    [7.22, -1.14, 4.18, .04, .12], [7.18, -1.1, 3.8, -.02, .22], [7.16, -1, 3.34, -.06, .16],
    [7.14,-.05,3.19,-.08,-.08], [7.06,.28,3.08,.15,-.12], [7.08,.34,2.88,.55,-.1],
    [7.42,.36,2.76,.82,-.08], skyFoot,
  ]) },
  { zh: '空中木梯', en: 'Sky ladder', approach: route([
    [.95,-.38,.35,.14,0], [1.65,-.26,.35,.8,-.04], [2.4,-.17,.35,1.45,-.12], [3.5,.02,.35,1.57,-.14],
    [4.4,.29,.4,2.08,-.16], [4.6,.36,.86,2.81,-.18], [4.61,.36,1.55,2.96,-.18],
    [4.92,.35,2.31,2.47,-.18], [5.62,.35,2.91,2.02,-.18], [6.4,.35,3.08,1.57,-.18],
    [7.08,.36,2.78,1.27,-.15], [7.38,.38,2.68,1.07,-.1], skyFoot,
  ]), ...route([
    skyFoot, [7.93,.65,2.65,.75,.25], [8.1, 1.6, 2.72, .68, .2],
    [8.2, 2.55, 2.78, .68, -.05], [8.28, 3.2, 2.74, .68, -.26], [8.53, 3.26, 2.58, 1.22, -.22],
    [8.75, 3.26, 2.52, 1.5, -.28], skyTop,
  ]) },
  { zh: '長繩梯', en: 'Rope ladder', approach: undefined, ...route([
    [11.45, -.4, 3.4, -.65, .1], [10.99, -.2, 2.81, -.65, .25], [10.99, 1.2, 2.81, -.65, .25],
    [11.08, 2.5, 2.92, -.65, .08], [10.99, 3.1, 2.81, -.35, -.3], [10.55,3.23,2.52,.75,-.34], ropeTop,
  ]) },
  { zh: '高空圓木梯', en: 'Canopy log ladder', approach: undefined, ...route([
    leftTop, [-3.58, 3.12, .85, .34, .24], [-3.10, 4.16, .43, .8, .26],
    [-2.68, 4.96, .13, .8, .22], [-2.22, 5.78, -.02, .46, .02], [-2.04, 6.36, -.4, .18, -.16],
    [-2.025, 5.74 + .58 * Math.sin(-2.025 * .45) + 1.26, -1.15, 0, -.2],
  ]) },
]

/** 與 forestTrail.TrailTagFn 相同形狀；本地宣告避免循環 import。 */
export type HouseTagFn = (
  group: 'roof' | 'timber' | 'metal' | 'plaster' | 'brick' | 'wood' | 'stone' | 'plank' | 'foliage' | 'mushroom' | 'fabric' | 'smoke' | 'emissive'
) => Put
