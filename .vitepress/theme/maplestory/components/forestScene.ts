import deckUrl from '../assets/bridge-wood.webp?url'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { addBridges, addDistantTreehouses, canopyPoint, lowerPoint } from './forestBridges'
import { addAncientTrees } from './forestTrees'
import {
  BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight,
  DodecahedronGeometry, Float32BufferAttribute, Fog, HemisphereLight, InstancedMesh,
  MathUtils, Matrix4, Mesh, PlaneGeometry, MeshBasicMaterial, Object3D, PerspectiveCamera, PointLight,
  Points, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer,
  MeshStandardMaterial, DoubleSide, TextureLoader, SRGBColorSpace
} from 'three'
import { addFoliage } from './forestFoliage'
import { addFoliageUpgrade, type FoliageUpgradeHandle } from './forestFoliageUpgrade'
import { createForestAtmosphere } from './forestAtmosphere'
import { classifyPbr, createPbrLibrary, type PbrGroup, type PbrLibrary, type QualityTier } from './forestPbrMaterials'
import {
  addVillage, LEFT_FORK, leftFrontClimb, WEST_LADDER_RANGE, leftBalcony, leftHouseWalk, LEFT_LADDER_MAX, LEFT_LADDER_MIN, LEFT_LADDER_STOP,
  upperBalcony, villageClimbs
} from './forestVillage'
import { addMonsters } from './forestMonsters'
import { addBossPortal } from './forestBoss'
import { addForestSky } from './forestSky'
import { addDeck, buildTrail, deckHeight } from './forestTrail'
import { addNorthGate } from './forestNorthGate'
import { CABIN_LAMP, addHomeCabin } from './forestCabin'
import { addCabinAppliances } from './forestCabinAppliances'
import { addCabinChristmas } from './forestCabinChristmas'
import { addCabinNewYear } from './forestCabinNewYear'
import { addCabinLunarNewYear } from './forestCabinLunarNewYear'
import { addBanners } from './forestBanners'
import { addCupidPark } from './forestCupidPark'
import { addHeroMushroomHouseExterior } from './forestHeroMushroomHouse'
import { addMushroomClockV3 } from './forestMushroomClockV3'
import { addWeaponShopV3 } from './forestWeaponShopV3'
import { addWindmillCottages } from './forestWindmillCottages'
import { addHenesysNature, type HenesysNatureHandle } from './forestHenesysNature'
import {
  addHenesysWorld, henesysLoop, HENESYS_BUILDINGS, HENESYS_ENTRY_Z, HENESYS_LAYOUT, HENESYS_ROPE_U, HENESYS_SHORT_U, HENESYS_STOPS,
  ROPE_BRIDGE_DIR, SHORT_BRIDGE_DIR, eastLink, parkPose, parkFront, parkBack, parkRadius, westLink, ropeBridge, shortBridge, type HenesysStop, type HenesysWorldHandle,
} from './forestHenesysWorld'


type Walk = {
  x: number; z: number; vx: number; vz: number; sway: number; bob: number
  path: number | 'bridge' | 'henesys' | 'shortBridge' | 'ropeBridge' | 'eastLink' | 'westLink' | null; height: number; across: number; pan: number; returning: boolean; frontClimb: boolean; logOffset: number; parkAngle: number | null; room: number; entry: number
}
const highLogEye = (x: number) => 5.74 + .58 * Math.sin(x * .45) + 1.26

// Jump clear of the log edge toward the side the player is facing. The north
// trail and the east/west suspension bridge have different footprints.
function canopyJump(across: number, yaw: number, offset: number) {
  const startX = across - 2.025
  const startY = highLogEye(startX)
  const south = Math.cos(yaw) < 0
  const landingX = startX + .68 * Math.sin(yaw)
  const landingZ = south ? .35 : -2.65
  const cross = south && Math.abs(landingX) > .95
  const onBridge = Math.abs(landingX) <= (south ? 4.8 : 1.65)
  const path = cross ? (landingX < 0 ? 0 : 2) : null
  const route = path === 0 ? leftHouseWalk : villageClimbs[2].approach!
  let progress = 0
  if (cross && onBridge) {
    // Invert the monotone first span to put the player on the actual walkway.
    let lo = 0, hi = route.progressOf(4)
    for (let i = 0; i < 14; i++) {
      progress = (lo + hi) / 2
      if (Math.abs(route.pose(progress)[0]) < Math.abs(landingX)) lo = progress
      else hi = progress
    }
  }
  const pose = cross && onBridge ? route.pose(progress) : null
  const endY = !onBridge ? -9 : pose ? pose[1] : deckHeight(landingZ) + 1.4
  const speed = 2.45, gravity = 15
  const duration = (speed + Math.sqrt(speed ** 2 + 2 * gravity * (startY - endY))) / gravity
  return {
    elapsed: 0, duration, onBridge, path, progress, yaw, baseYaw: pose?.[3] ?? 0,
    x: MathUtils.clamp(landingX, -.92, .92), z: landingZ,
    sample(t: number, camera: Vector3) {
      const u = Math.min(t / duration, 1)
      camera.set(MathUtils.lerp(startX, pose?.[0] ?? (onBridge ? this.x : landingX), u),
        startY + speed * t - .5 * gravity * t * t,
        MathUtils.lerp(-1.15 + offset, landingZ, 1 - (1 - u) ** 2))
    },
  }
}

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const ringStart = henesysLoop.progressOf(11)
const ringEnd = henesysLoop.progressOf(15)
const SUN_DIR = new Vector3(5, 12, 5).normalize()
const AFTERNOON_DIR = new Vector3(-.52, .48, 1).normalize()
const SUNSET_DIR = new Vector3(-.64, .092, 1).normalize()
function softenPolyhedronNormals(geo: BufferGeometry, radialBlend = .38) {
  geo.computeVertexNormals()
  const pos = geo.attributes.position, nor = geo.attributes.normal
  const v = new Vector3(), n = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize()
    n.fromBufferAttribute(nor, i).lerp(v, radialBlend).normalize()
    nor.setXYZ(i, n.x, n.y, n.z)
  }
  nor.needsUpdate = true
  return geo
}
const upper = canopyPoint(.8)[1] - .3, lower = lowerPoint(.76)[1] - .3
const LEFT_TOP_T = 5.4 / 26, LEFT_LOW_T = .33
const LEFT_TOP_YAW = 2.4, LEFT_LOW_YAW = 1.62
// 停靠眼高落在 1.63（接近主路 1.70 且避開左繩梯 r=10/11 橫檔正切視線）。
const LEFT_DECK_H = lower + (.48 - lowerPoint(LEFT_LOW_T)[1]) / (canopyPoint(LEFT_TOP_T)[1] - lowerPoint(LEFT_LOW_T)[1]) * (upper - lower)
type Route = { pose: (u: number) => readonly number[] }
function unitXZ(a: readonly number[], b: readonly number[]): [number, number] {
  const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz) || 1
  return [dx / len, dz / len]
}
const canopyDir = unitXZ(canopyPoint(LEFT_TOP_T), canopyPoint(.8))
const lowerDir = unitXZ(lowerPoint(LEFT_LOW_T), lowerPoint(.76))
const LEFT_LADDER_FOOT = [-5.45, 0, .8] as const
const LEFT_LADDER_MID = [-4.95, 0, 1.03] as const
const LEFT_LADDER_TOP = [-4.2, 0, 1.38] as const
const HIGH_LOG_LADDER_DIR = unitXZ([-3.75, 0, .68], [-2.025, 0, -.45])
// 空中木梯實體底點位於 skyFoot 東北側 [8.22, -.62, 2.19]（villageClimbs[2] 的 z≈2.75 為相機退後視距軌跡）。
const SKY_LADDER_DIR = unitXZ([7.72, 0, 2.55], [8.22, 0, 2.19])
const SKY_SHORT_DIR = unitXZ([7.72, 0, 2.55], [7.16, 0, 3.23])
function routeTangent(r: Route, u: number): [number, number] {
  return unitXZ(r.pose(Math.max(0, u - .01)), r.pose(Math.min(1, u + .01)))
}
function routeDot(horizontal: number, forward: number, camYaw: number, tx: number, tz: number) {
  const mag = Math.hypot(horizontal, forward)
  if (!mag) return 0
  const f = forward / mag, r = horizontal / mag
  const sin = Math.sin(camYaw), cos = Math.cos(camYaw)
  return (-f * sin + r * cos) * tx + (-f * cos - r * sin) * tz
}
function routeStep(horizontal: number, forward: number, camYaw: number, tx: number, tz: number, dead = .2) {
  const dot = routeDot(horizontal, forward, camYaw, tx, tz)
  if (Math.abs(dot) < dead) return 0
  return Math.sign(dot) * Math.min(1, Math.abs(dot) * 1.25)
}
type Shape = 'plank' | 'box' | 'log' | 'cone' | 'rock' | 'ball' | 'glow' | 'lightBox' | 'glass'
export type Weather = 'sunny' | 'sunset' | 'starry' | 'auto' | 'clear' | 'rain' | 'snow' | 'blizzard'
export type Backdrop = 'henesys' | 'forest'
export type { HenesysStop }
export type Put = (shape: Shape, color: number, x: number, y: number, z: number,
  w: number, h: number, d: number, rz?: number, ry?: number, rx?: number) => void

export function buildForest(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, onTextureLoad: () => void, onThunder?: () => void) {
  const renderer = new WebGLRenderer({ canvas, context })
  const scene = new Scene()
  const camera = new PerspectiveCamera(52, 1, .1, 70)
  const mist = new Color()
  const entrance = new Color(), twilight = new Color()
  const abyss = new Color(0x0b0716), bossGlow = new Color()
  let night = false
  scene.background = mist
  scene.fog = new Fog(mist, 13, 43)
  const daylight = new HemisphereLight(0xeaf6ff, 0x6f9a6a)
  const sun = new DirectionalLight(0xfff2d8)
  sun.position.set(5, 12, 5)
  // The canopy and village are static; atmosphere handles PCFShadowMap + texel-snapped on-demand rebake.
  sun.castShadow = true
  const lamp = new PointLight(0xff9934, 9, 6)
  lamp.position.set(6, .7, 2)
  const cabinLamp = new PointLight(0xffe3c2, 0, 10.5, 1.35)
  cabinLamp.position.set(CABIN_LAMP.x, CABIN_LAMP.y - .32, CABIN_LAMP.z)
  scene.add(daylight, sun, lamp, cabinLamp)

  let pbr: PbrLibrary | null = null
  let foliageUpgrade: FoliageUpgradeHandle | null = null
  let henesysWorld: HenesysWorldHandle | null = null
  let henesysNature: HenesysNatureHandle | null = null
  let lastW = 0, lastH = 0
  const atmosphere = createForestAtmosphere(renderer, scene, camera, { sun, daylight, cabinLamp }, {
    initialW: typeof innerWidth !== 'undefined' ? innerWidth : 1280,
    onTierChange: (next: QualityTier) => {
      pbr?.setTier(next)
      foliageUpgrade?.setTier(next)
      henesysNature?.setTier(next)
      if (lastW > 0 && lastH > 0) applyResize(lastW, lastH)
      henesysWorld?.setNight(night, atmosphere.usesComposer && next !== 'low')
    }
  })
  const tier = atmosphere.tier
  const maxAniso = renderer.capabilities.getMaxAnisotropy?.() ?? 4
  pbr = createPbrLibrary({ tier, maxAnisotropy: maxAniso, onTextureLoad })

  type InternalShape = Shape | 'bevelBox' | 'bevelPlank'
  const baseBox = new BoxGeometry()
  const basePlank = new BoxGeometry()
  const roundedUnit = tier === 'low' ? null : new RoundedBoxGeometry(1, 1, 1, 1, .055)
  const bevelBox = roundedUnit ?? baseBox
  const bevelPlank = roundedUnit ?? basePlank
  const geometries: Record<InternalShape, BufferGeometry> = {
    plank: basePlank, bevelPlank, box: baseBox, bevelBox, lightBox: new BoxGeometry(), glass: new BoxGeometry(),
    log: new CylinderGeometry(.46, .5, 1, tier === 'low' ? 12 : 16),
    rock: softenPolyhedronNormals(new DodecahedronGeometry(.5, 0), .38),
    cone: new ConeGeometry(.5, 1, tier === 'low' ? 8 : 14),
    ball: new SphereGeometry(.5, tier === 'low' ? 12 : 16, tier === 'low' ? 8 : 12),
    glow: new SphereGeometry(.5, 10, 8)
  }
  const uniqueGeos = new Set(Object.values(geometries))
  const litGlow = new MeshBasicMaterial({ toneMapped: false })
  const litWindow = new MeshBasicMaterial({ toneMapped: false })
  // 玻璃：半透明不寫深度、不投陰影；put 色用白色避免與材質色相乘變暗。
  const glassMat = new MeshStandardMaterial({ color: 0xbfe3f2, transparent: true, opacity: .18, depthWrite: false, side: DoubleSide, roughness: .12, metalness: 0 })
  // Use one board per plank. Rotate the grain on crosswise bridge planks,
  // selecting a different strip of the same atlas for adjacent instances.
  const deckWood = new TextureLoader().load(deckUrl, onTextureLoad)
  deckWood.colorSpace = SRGBColorSpace
  deckWood.anisotropy = Math.min(4, maxAniso)
  const deckMaterial = new MeshStandardMaterial({ map: deckWood, roughness: .84 })
  deckMaterial.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec2 boardUv = length(instanceMatrix[0].xyz) < length(instanceMatrix[2].xyz) ? uv.yx : uv;
        float strip = mod(float(gl_InstanceID), 5.);
        vMapUv = vec2(.02 + .96 * boardUv.x, .045 + .195 * strip + .12 * boardUv.y);
      #endif
    `)
  }
  const pieces = new Map<string, { shape: InternalShape; group: PbrGroup; items: { matrix: Matrix4; tint: Color }[] }>()
  const part = new Object3D()
  const pushPiece = (
    shape: Shape, color: number, explicit: PbrGroup | undefined,
    x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0, rx = 0
  ) => {
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    part.rotation.set(rx, ry, rz)
    part.updateMatrix()
    let outShape: InternalShape = shape
    if (tier !== 'low' && (shape === 'box' || shape === 'plank')) {
      const minS = Math.min(Math.abs(w), Math.abs(h), Math.abs(d))
      const maxS = Math.max(Math.abs(w), Math.abs(h), Math.abs(d))
      const ar = maxS / Math.max(minS, 1e-4)
      if (shape === 'box' && ar <= 4.2 && minS >= .038 && maxS <= 4) outShape = 'bevelBox'
      else if (shape === 'plank' && ar <= 4.5 && minS >= .038 && maxS <= 3) outShape = 'bevelPlank'
    }
    const group: PbrGroup = shape === 'glow' || shape === 'lightBox' || shape === 'glass' ? 'emissive'
      : shape === 'plank' ? 'plank'
      : explicit ?? classifyPbr(shape === 'glass' ? 'box' : shape, color, w, h, d)
    const key = `${outShape}:${group}`
    let bucket = pieces.get(key)
    if (!bucket) { bucket = { shape: outShape, group, items: [] }; pieces.set(key, bucket) }
    const tint = new Color(color)
    if (group === 'plank') tint.lerp(new Color(0xffffff), .56)
    bucket.items.push({ matrix: part.matrix.clone(), tint })
  }
  const put: Put = (shape, color, x, y, z, w, h, d, rz = 0, ry = 0, rx = 0) =>
    pushPiece(shape, color, undefined, x, y, z, w, h, d, rz, ry, rx)
  const tag = (group: PbrGroup): Put => (shape, color, x, y, z, w, h, d, rz = 0, ry = 0, rx = 0) =>
    pushPiece(shape, color, group, x, y, z, w, h, d, rz, ry, rx)

  const village = addVillage(put, tag, scene)

  // Short wooden stair from the left log walk to the clock road.
  const westWood = tag('timber')
  const [wx, wz] = westLink.dir
  const westYaw = Math.atan2(wx, wz)
  for (let i = 0; i < 8; i++) {
    const u = .205 + i * .09
    const [x, , z] = westLink.route.pose(u)
    const top = -.815 - i * .092
    put('plank', 0xb27b4c, x, top - .065, z, 1.04, .13, .302, 0, westYaw)
    for (const side of [-1, 1]) {
      const sx = x + side * wz * .47, sz = z - side * wx * .47
      westWood('box', 0x68412d, sx, top - .19, sz, .11, .16, .31, 0, westYaw)
      if (i === 1 || i === 5) westWood('log', 0x75462c, sx, top - 2.1, sz, .13, 4.05, .13)
    }
  }
  // Upper landing to the weapon shop road. Keep the lower ladder clear.
  const [ex, ez] = eastLink.dir
  const eastYaw = Math.atan2(ex, ez)
  for (let i = 0; i < 10; i++) {
    const u = (i + .5) / 10
    const [px,,pz] = eastLink.route.pose(u)
    const top = -.57 - i * .059
    put('plank', 0xbc8253, px, top - .06, pz, 1.12, .12, .303, 0, eastYaw)
    for (const side of [-1, 1]) {
      const sx = px + side * ez * .51, sz = pz - side * ex * .51
      westWood('box', 0x75462c, sx, top - .175, sz, .1, .17, .325, 0, eastYaw)
      if (i === 2 || i === 7) westWood('log', 0x75462c, sx, top - 1.14, sz, .13, 2.1, .13)
    }
  }
  const sky = addForestSky(scene, {
    tier, onTextureLoad,
    onSkyTextureLoad: (kind, tex) => atmosphere.updateEnvironmentFromSky(kind, tex),
  })
  const ancient = addAncientTrees(scene,sky.uniforms)
  // A high log path running across the near trees, with hanging vines below.
  for (let i = -34; i <= 34; i++) {
    const x = i*.225
    const y = 5.74 + .58*Math.sin(x*.45) + .06*Math.cos(i*6.5)
    put('log',0x75462c,x,y,-1.15,.23,1.25,.23,0,0,Math.PI/2)
    put('plank',0xcdca91,x,y+.116,-1.15,.22,.04,1.26)
    if (i%9===0) put('log',0x764a33,x,y-.13,-1.15,.16,1.9,.16,0,0,Math.PI/2)
    // 左端離樹幹較遠，以兩根細橫木插入樹身承重。
    if (i===-34 || i===-30) put('log',0x764a33,x,y-.13,-2,.16,2.2,.16,0,0,Math.PI/2)
  }
  const disposeFoliage = addFoliage(scene)
  // 北側吊橋＋遠景雙層棧道＋六棟遠處蘑菇樹屋（forestBridges，概念圖重建；步行座標不變）。
  const disposeBridges = addBridges(put, tag, scene)
  addDistantTreehouses(put, tag, village.addTrailDetails(scene))
  addDeck(put, -.3, -30, deckHeight, tag, village.addTrailDetails(scene))
  // 北側魔法森林入口拱門（第一座北側重蓋地標，柱在棧道外不擋路）。
  const northGate = addNorthGate(scene, deckHeight(-6), -6)
  const banners = addBanners(scene, put)
  const meshes: InstancedMesh[] = []
  const assemble = (parent: Object3D, receiveOnly = false) => {
    for (const { shape, group, items } of pieces.values()) {
      const mat = shape === 'glow' ? litGlow
        : group === 'plank' ? deckMaterial
        : shape === 'glass' ? glassMat
        : shape === 'lightBox' ? litWindow
        : pbr!.getGroupMaterial(group as Exclude<PbrGroup, 'emissive'>, false)
      const mesh = new InstancedMesh(geometries[shape], mat, items.length)
      items.forEach(({ matrix, tint }, i) => { mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, tint) })
      if (group === 'emissive') mesh.userData.noShadow = true
      if (shape === 'glass') mesh.renderOrder = 3
      else if (receiveOnly) { mesh.receiveShadow = true; mesh.castShadow = false }
      parent.add(mesh)
      meshes.push(mesh)
    }
    pieces.clear()
  }
  assemble(scene)
  scene.traverse((object: Object3D) => {
    if (object instanceof Mesh && object.material !== litGlow && object.material !== litWindow && !object.material.transparent && !object.userData.noShadow) {
      object.receiveShadow = true
      object.castShadow = true
    }
  })

  // 從陽台回望的林谷。整組轉向村落，沿用林道巨木和樹屋，不遮住網頁背景的取景位置。
  // 區域 z<0 轉正後在世界 +z，朝前看不見，另組以便整組跳過。
  const valley = new Object3D()
  const back = new Object3D()
  valley.rotation.y = back.rotation.y = Math.PI
  scene.add(valley, back)
  // 近景蕨叢下的岩壁，往谷底收成一片起伏的林冠。
  for (const side of [-1,1]) {
    for (let i=0; i<9; i++) {
      const x = side*(3.8+i*.9), y = -3.15+.18*Math.sin(i*.9)
      put('rock',0x394438,x,y-3.6,-4.15,2.65,8.2,3.1,i*.04,i)
      put('rock',i%2 ? 0x537837 : 0x385933,x,y,-4,2.35,1.6,2.45,0,i)
    }
  }
  const greens = [0x164739,0x235943,0x397344,0x346451]
  // 後方林冠沿區域 -z 鋪開，轉正後才是身後那一側；略過南側弓箭手村陽光草地與河道範圍避免穿出。
  for (let i=0; i<180; i++) {
    const x = (i%18-8.5)*3.6+Math.sin(i*23), z = -2-Math.floor(i/18)*3.3+Math.cos(i*11)
    if (-z >= 2.5 && -z <= 48 && Math.abs(x) < 42) continue
    const y = -10+Math.sin(x*.45)*1.3+Math.cos(z*.67)+Math.sin(i*13)-z*.23
    put('rock',greens[i%4],x,y-3,z,7,10,7,i*.05,i*.8)
    for (let k=0; k<6; k++) {
      const a=i+k*2.4
      put('rock',greens[(i+k)%4],x+1.8*Math.sin(a),y+Math.cos(a*3),z+1.8*Math.cos(a),3.6,2.9,3.4,a,i)
    }
    if (i%3 === 0) put('glow',i%2 ? 0xe1ff90 : 0x8bffed,x,y+3.2+Math.sin(i)*2,z,.065,.065,.065)
  }
  assemble(back)
  // 谷底邊界延伸至霧外，側看時也有連續的林冠。
  put('box',0x123d39,0,-14,0,128,6,112)
  // 側邊林冠再往前鋪兩列，主路左後看才不會在霧前被切成直崖。
  for (let row=0; row<10; row++) {
    for (let col=-8; col<=8; col++) {
      const x = col*5+Math.sin(row*5+col), z = row*5+Math.cos(col*7)
      const y = -10+Math.min(12,Math.max(0,Math.abs(x)-12)*.55)+Math.sin(x+z)*1.4
      put('rock',greens[(row+col+8)%4],x,y-3,z,11,10,11,row,col)
      put('rock',greens[(row-col+9)%4],x+2,y,z+1,6,4,6,col,row)
    }
  }
  assemble(valley)

  // 聖小熊專屬起點小屋與門廊短橋，直接使用世界座標掛載於 scene（不放進旋轉 180° 的 back）。
  const homeCabin = new Object3D()
  homeCabin.visible = false
  scene.add(homeCabin)
  const disposeCabin = addHomeCabin(put, homeCabin, pbr, tag)
  const cabinAppliances = addCabinAppliances(homeCabin)
  // 依台灣時間自動掛載節慶限定裝飾（非檔期 0 Mesh / 0 記憶體）；可透過 ?season=christmas|newyear|lunar|normal 預覽。
  const season = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('season') : null
  const cabinSeason = [
    season === null ? addCabinChristmas(homeCabin) : season === 'christmas' ? addCabinChristmas(homeCabin, true) : null,
    season === null ? addCabinNewYear(homeCabin) : season === 'newyear' ? addCabinNewYear(homeCabin, true) : null,
    season === null ? addCabinLunarNewYear(homeCabin) : season === 'lunar' ? addCabinLunarNewYear(homeCabin, true) : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null)
  assemble(homeCabin, true)
  const heroHouse = addHeroMushroomHouseExterior(homeCabin, pbr)
  // 南側弓箭手村觀景群組（世界座標，隨 back.visible 視錐剔除，非漫遊首頁自動隱藏）。
  const henesys = new Object3D()
  henesys.visible = false
  scene.add(henesys)
  henesysWorld = addHenesysWorld(henesys, pbr)
  henesysNature = addHenesysNature(henesys, { tier, maxAnisotropy: maxAniso, pbr, canopyParent: homeCabin })
  henesysWorld.setNight(false, atmosphere.usesComposer && tier !== 'low')
  const B = HENESYS_BUILDINGS
  const mushroomClock = addMushroomClockV3(henesys, { x: B.clock.x, y: B.clock.y, z: B.clock.z, yaw: B.clock.yaw }, pbr)
  const weaponShop = addWeaponShopV3(henesys, { x: B.weaponShop.x, y: B.weaponShop.y, z: B.weaponShop.z, yaw: B.weaponShop.yaw }, pbr)
  const cupidPark = addCupidPark(henesys, { x: B.park.x, y: B.park.y, z: B.park.z, yaw: B.park.yaw, sideExitAngle: B.park.sideExitLocalYaw }, pbr)
  const windmillCottages = addWindmillCottages(henesys, {
    windmill: { x: B.windmill.x, y: B.windmill.y, z: B.windmill.z, yaw: B.windmill.yaw },
    houses: [
      { variant: 'orange', x: B.orange.x, y: B.orange.y, z: B.orange.z, yaw: B.orange.yaw },
      { variant: 'yellow', x: B.yellow.x, y: B.yellow.y, z: B.yellow.z, yaw: B.yellow.yaw },
      { variant: 'blue', x: B.blue.x, y: B.blue.y, z: B.blue.z, yaw: B.blue.yaw },
      { variant: 'halfTimber', x: B.halfTimber.x, y: B.halfTimber.y, z: B.halfTimber.z, yaw: B.halfTimber.yaw },
    ],
    rainbow: HENESYS_LAYOUT.rainbow,
  }, pbr)
  foliageUpgrade = addFoliageUpgrade(scene, { tier, maxAnisotropy: maxAniso, onTextureLoad })

  // Shafts and low drifting wisps occupy separate depth planes between the trunks.
  const veil = new PlaneGeometry(1, 1)
  const haze = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, night: { value: 0 }, snow: { value: 0 }, far: { value: 43 } },
    vertexShader: `
      varying vec3 p;
      varying vec2 edge;
      varying float depth;
      void main() {
        edge = uv;
        vec4 world = modelMatrix * vec4(position,1.);
        p = world.xyz;
        vec4 view = viewMatrix * world;
        depth = -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float time, night, snow, far;
      varying vec3 p;
      varying vec2 edge;
      varying float depth;
      float hash(vec2 v) {
        vec3 q = fract(v.xyx*vec3(.1031,.1030,.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y)*q.z);
      }
      float noise(vec2 v) {
        vec2 i = floor(v), f = fract(v);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
          mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
      }
      void main() {
        vec2 uv = p.xy*vec2(.33,.72) + vec2(time*.048,p.z);
        float cloud = noise(uv)*.62 + noise(uv*2.2)*.26 + noise(uv*5.)*.12;
        float fog = smoothstep(.39,.74,cloud)*exp(-abs(p.y+1.+max(p.z,-20.)*.2)*.57);
        float x = p.x-.48*p.y+p.z*.6;
        float ray = noise(vec2(x*.8,p.z))*.65 + noise(vec2(x*3.,0.))*.35;
        float sun = smoothstep(.43,.79,ray)*smoothstep(-5.,8.,p.y)*(1.-.8*snow);
        float alpha = (.34*fog+.13*sun)*(p.z > 0. ? .36 : 1.);
        if (p.z > 5.) alpha += (.06+.2*cloud)*(1.-smoothstep(-7.,2.,p.y));
        vec2 fade = 1. - smoothstep(vec2(.36),vec2(.49),abs(edge-.5));
        alpha *= fade.x*fade.y;
        alpha *= smoothstep(.4,4.,distance(cameraPosition,p));
        // 與場景濃霧同樣依鏡頭深度淡出，霧片不會浮在濃霧外被樹幹切出剪影。
        alpha *= 1.-smoothstep(far*.75,far,depth);
        // 白天的雪霧是灰白色，光束也隨雲層變淡；夜色與 BOSS 區仍用原本的藍綠。
        vec3 day = mix(vec3(.90,.96,1.),vec3(.87,.91,.93),snow);
        vec3 col = sRGBTransferEOTF(vec4(mix(day,vec3(.35,.8,1.),night),1.)).rgb;
        gl_FragColor = vec4(col,alpha*(1.-.46*max(night,snow)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const makeHaze = () => {
    const m = new Mesh(veil, haze)
    m.userData.noAo = true
    m.userData.noShadow = true
    return m
  }
  for (const z of [11,22]) {
    const wisps = makeHaze()
    wisps.position.set(0,0,-z)
    wisps.scale.set(64,40,1)
    back.add(wisps)
  }
  // 這些深度避開樹幹正面，霧不會在可見樹皮上留下交切線；-8.8 在北門（z=-6）之後，霧只襯景不洗白門面。移動樹木或樹屋時需重新確認。
  const layers = [-19.2,-8.8,3.6].map(z => {
    const layer = makeHaze()
    layer.position.set(0,2,z)
    scene.add(layer)
    return layer
  })
  const section = new Object3D()
  addDeck(put, 0, -24, () => .3, tag, village.addTrailDetails(section))
  assemble(section)
  const trail = buildTrail(scene,section,ancient.trees,makeHaze)
  const monsters = addMonsters(scene,trail.sections,onTextureLoad)
  const portal = addBossPortal(scene,onTextureLoad)

  const dust = new BufferGeometry()
  const seeds = Array.from({length: 720}, (_,i) => [Math.sin(i*78)*10, Math.sin(i*11)*5+2, Math.cos(i*15)*5]).flat()
  dust.setAttribute('position', new Float32BufferAttribute(seeds,3))
  const spark = new ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{ time:{value:0}, scale:{value:1}, dusk:{value:0}, dread:{value:0} },
    vertexShader:`
      uniform float time, scale, dusk, dread;
      varying float light;
      void main() {
        vec3 p = position;
        float z = mod(cameraPosition.z-p.z*2.,20.);
        p.z = cameraPosition.z-z-2.;
        if (gl_VertexID >= 240) {
          p.x *= .58;
          p.y = 2.+(p.y-2.)*.55;
        }
        p.y += .45*sin(time*.7+p.x);
        p.x += .32*sin(time*.45+p.z);
        light = .55+.45*sin(time*1.6+position.y*5.);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize = scale*(90.+160.*light)/max(4.,gl_Position.w);
        light *= smoothstep(0.,3.,z)*(1.-smoothstep(16.,20.,z));
        float onset = (float(gl_VertexID)-240.)/480.*.85;
        if (gl_VertexID >= 240) light *= smoothstep(onset,onset+.15,dusk);
        light *= 1.-.92*dread;
      }`,
    fragmentShader:`
      uniform float dusk;
      varying float light;
      void main() {
        float r = length(gl_PointCoord-.5);
        vec3 col = sRGBTransferEOTF(vec4(mix(vec3(1.,.92,.48),vec3(.65,1.,.48),dusk),1.)).rgb * (1. + .45 * smoothstep(.18, .0, r));
        gl_FragColor = vec4(col, clamp(light*(.32*exp(-8.*r)+1.-smoothstep(.02,.1,r)), 0., 1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const motes = new Points(dust,spark)
  motes.frustumCulled = false
  scene.add(motes)

  // 雨雪共用同一批世界座標，只有移出鏡頭附近的粒子才繞回另一端。
  const drops = new BufferGeometry()
  const origins = new Float32Array(4800*3)
  for (let i=0; i<origins.length; i++) origins[i] = Math.random()*14
  drops.setAttribute('position', new Float32BufferAttribute(origins,3))
  const precipitation = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, scale: spark.uniforms.scale, rain: { value: 0 }, snow: { value: 0 }, storm: { value: 0 }, wind: { value: 0 }, gust: { value: 0 }, box: { value: 14 }, count: { value: 0 }, shelter: { value: 0 } },
    vertexShader: `
      uniform float time, scale, rain, snow, storm, wind, gust, box, count, shelter;
      varying float alpha, blur;
      varying vec3 streak;
      void main() {
        float seed = position.z;
        float fall = .85+.3*fract(seed);
        vec3 velocity = rain>0. ? vec3(2.4,-11.*fall,0.) : vec3(.6,-1.35*fall,0.);
        vec3 p = position+time*velocity;
        if (rain<=0.) {
          p.x += .6*sin(time+seed);
          p.z += .26*sin(time*1.6+seed*.2);
          vec3 gale = (.75+.5*fract(seed*4.37))*vec3(1.,-.16,.16);
          p += wind*gale;
          velocity += gust*gale;
        }
        // 雪集中在鏡頭前才夠密。盒子前移只會換掉邊緣已淡出的粒子，轉頭時看得見的都留在原地。
        float reach = box*.5;
        vec3 ahead = rain>0. ? vec3(0.) : -.62*reach*vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
        vec3 offset = mod(p-cameraPosition-ahead+reach,box)-reach;
        float rim = length(offset)/reach;
        offset += ahead;
        float d = length(offset);
        // 粒子數隨天氣增減，讓排在最後的一批淡入淡出，不會憑空出現。
        alpha = (rain*.68+snow*.94)*smoothstep(.5,1.6,d)*(1.-smoothstep(5./7.,1.,rim))*clamp((count-float(gl_VertexID))/300.,0.,1.);
        vec3 wp = cameraPosition+offset;
        // 略大於外牆半徑 3.48 以避免大尺寸雪花點精靈半徑透入室內左／右牆。
        if (shelter > .5 && length(wp.xz - vec2(0., 5.55)) < 3.52 && wp.y < 4.40) alpha = 0.;
        vec4 view = viewMatrix*vec4(wp,1.);
        gl_Position = projectionMatrix*view;
        // 雨絲與風雪沿速度在畫面上的投影拉長，迎著視線時縮成圓點。gl_PointCoord 的 y 朝下，所以反號。
        vec3 motion = (viewMatrix*vec4(normalize(velocity),0.)).xyz;
        vec2 path = motion.xy-view.xy*motion.z/view.z;
        float stretch = max(length(path),.001);
        streak = vec3(path.x/stretch,-path.y/stretch,rain>0. ? clamp(12.*stretch,1.,12.) : 1.+.4*gust*min(stretch,1.15));
        float size = rain>0. ? 110.*streak.z/12. : mix(29.,19.,storm)*(.15+.85*streak.z);
        // 少數貼近鏡頭的雪絮失焦放大，壓低透明度才不會擋住小怪。
        blur = (rain>0. ? 0. : storm)*step(.92,fract(position.x*3.17+position.y*1.73))*(1.-smoothstep(1.2,3.6,d));
        alpha *= 1.-.6*blur;
        gl_PointSize = clamp(scale*size*(1.+1.45*blur)/max(d,1.8),2.,96.*scale);
      }`,
    fragmentShader: `
      uniform float rain;
      varying float alpha, blur;
      varying vec3 streak;
      void main() {
        vec2 p = gl_PointCoord-.5;
        p = vec2(dot(p,vec2(streak.y,-streak.x))*streak.z,dot(p,streak.xy));
        float edge = 1.-smoothstep(.12*(1.-blur),.5,length(p));
        vec3 col = sRGBTransferEOTF(vec4(rain>0. ? vec3(.68,.86,1.) : vec3(.96,.99,1.),1.)).rgb;
        gl_FragColor = vec4(col,alpha*edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const weatherField = new Points(drops,precipitation)
  weatherField.frustumCulled = false
  weatherField.renderOrder = 2
  scene.add(weatherField)
  const rainMist = new Color(0xa8c8dc), snowMist = new Color(0xd8eef8), nightMist = new Color(0x2e3c60), henesysMist = new Color(0xb4e2f2), weatherMist = new Color()
  let nextStrike = 0, strikeTime = -10
  let windOffset = 0, lastTime = 0, lastPerfMs = 0, rain = 0, snow = 0, storm = 0, clouds = 0
  let shadowInit = false, prevCabinVis = false, prevHenesysVis = false, prevSouthView = false
  let climbPhase = 0, climbBias = 0, climbBlend = 0, climbMoved = false
  let aligningLeft: 'front' | 'back' | null = null
  let aligningConnector: 'shortBridge' | 'ropeBridge' | 'eastLink' | 'westLink' | null = null
  let prevDeckState: 'none' | 'trail' | 'leftDeck' = 'none', prevCamX = 0, prevCamY = 0, prevCamZ = 0
  let camOffX = 0, camOffY = 0, camOffZ = 0
  function applyResize(w: number, h: number) {
    lastW = w
    lastH = h
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    // Overscan the frustum at each depth, including the two side viewpoints.
    for (const layer of layers) {
      const height = (15 - layer.position.z) * 1.55 + 6
      layer.scale.set(height * camera.aspect + 24, height, 1)
    }
    for (const layer of trail.veils) layer.scale.set(76 * camera.aspect + 24, 76, 1)
    const curTier = atmosphere.tier
    const scale = curTier === 'high' ? Math.min(devicePixelRatio, 1600 / w, 1080 / h)
      : curTier === 'mid' ? Math.min(devicePixelRatio, 1280 / w, 864 / h)
      : Math.min(devicePixelRatio, 1.25, 960 / w, 640 / h)
    const physW = Math.max(1, Math.round(w * scale)), physH = Math.max(1, Math.round(h * scale))
    renderer.setSize(physW, physH, false)
    atmosphere.resize(physW, physH)
    spark.uniforms.scale.value = physH / 900
  }
  return {
    villageClimbs,
    canopyJump,
    lethalAt: portal.lethalAt,
    LEFT_DECK_H,
    nearbyDoor(walk: Walk) {
      if (walk.path === 0 && walk.height === 1) return 0
      if (walk.path === 0 && walk.height < 0 && walk.across >= .78) return 1
      if (walk.path === 2 && walk.height <= 0 && walk.height >= -.32) return 2
      if ((walk.path === 2 || walk.path === 3) && walk.height === 1) return 3
      return -1
    },
    EAST_JOIN: eastLink.joinU,
    WEST_JOIN: westLink.joinU,
    HENESYS_ENTRY_Z,
    HENESYS_ROPE_U,
    HENESYS_SHORT_U,
    HENESYS_STOPS,
    henesysYaw: (u: number) => -henesysLoop.pose(MathUtils.clamp(u, 0, 1))[3],
    pathYaw: (path: number) => -(path === 0 ? leftHouseWalk : villageClimbs[2].approach!).pose(0)[3],
    moveOnLadder(walk: Walk, horizontal: number, forward: number, distance: number, vertical: number, lookX = 0, steer = false): 'upper' | 'lower' | 'balcony' | 'exit' | 'jump' | '' {
      // 張望後再前進時逐步轉回正面，不在一幀內甩頭。
      const settled = Math.sign(walk.pan)*Math.max(0,Math.abs(walk.pan)-distance*.6)
      const cadence = () => 1 + .24 * Math.sin(climbPhase * 2)
      const recordClimb = (deltaY: number) => {
        if (Math.abs(deltaY) <= 1e-5) return
        climbPhase += Math.abs(deltaY) / .33 * Math.PI
        climbBias += (Math.sign(deltaY) - climbBias) * Math.min(1, distance * 3)
        climbMoved = true
      }
      if (walk.path !== 'henesys') aligningConnector = null
      if ((!vertical && forward <= 0) || horizontal || steer ||
        (walk.path !== 'westLink' && !(walk.path === 0 && walk.height < 0))) aligningLeft = null
      if (walk.path === 'eastLink' || walk.path === 'shortBridge' || walk.path === 'ropeBridge' || walk.path === 'westLink') {
        const isShort = walk.path === 'shortBridge'
        const east = walk.path === 'eastLink'
        const west = walk.path === 'westLink'
        const bridge = east ? eastLink.route : west ? westLink.route : isShort ? shortBridge : ropeBridge
        const joinU = east ? eastLink.joinU : west ? westLink.joinU : isShort ? HENESYS_SHORT_U : HENESYS_ROPE_U
        const climbIdx = east ? 2 : isShort ? 1 : 3
        const pos = bridge.pose(walk.across)
        const camYaw = -pos[3] - walk.pan - lookX
        const [tx, tz] = routeTangent(bridge, walk.across)
        const along = routeStep(horizontal, forward, camYaw, tx, tz, west ? .18 : !horizontal && forward !== 0 ? .5 : .2)
        if (west && walk.across <= WEST_LADDER_RANGE) {
          const [lx, lz] = unitXZ(pos, LEFT_LADDER_FOOT)
          const facing = routeDot(0, 1, camYaw, lx, lz)
          if (vertical > 0 || (forward > 0 && !horizontal && !steer && facing > .8 && Math.abs(along) < .82)) {
            aligningLeft = 'front'
          }
          if (aligningLeft === 'front') {
            const next = Math.max(0, walk.across - distance * .72 / bridge.length)
            walk.across = next
            if (next === 0) {
              walk.path = 0
              walk.height = -1
              walk.across = LEFT_FORK
              walk.pan = wrapAngle(walk.pan + pos[3] - leftHouseWalk.pose(LEFT_FORK)[3])
            }
            return ''
          }
        }
        if (!walk.across && along < 0) {
          if (west) {
            walk.pan = wrapAngle(walk.pan + pos[3] - leftHouseWalk.pose(LEFT_FORK)[3])
            walk.path = 0
            walk.height = -1
            walk.across = LEFT_FORK
            return ''
          }
          walk.pan = wrapAngle(walk.pan + pos[3] - villageClimbs[climbIdx].pose(0)[3])
          walk.path = climbIdx
          walk.x = .95
          walk.z = .35
          walk.height = walk.across = 0
          return 'balcony'
        }
        if (walk.across === 1 && along > 0) {
          walk.pan = wrapAngle(walk.pan + pos[3] - henesysLoop.pose(joinU)[3])
          walk.path = 'henesys'
          walk.across = joinU
          walk.vx = walk.vz = 0
          return ''
        }
        const next = MathUtils.clamp(walk.across + along * distance * .65 / bridge.length, 0, 1)
        if (next !== walk.across) walk.pan += pos[3] - bridge.pose(next)[3]
        walk.across = next
        walk.vx = walk.vz = 0
        return ''
      }
      if (walk.path === 'henesys') {
        const park = HENESYS_BUILDINGS.park
        const ringCx = park.x - .2 * Math.sin(park.yaw)
        const ringCz = park.z - .2 * Math.cos(park.yaw)
        if (walk.parkAngle === null && walk.across >= ringStart && walk.across <= ringEnd) {
          const base = henesysLoop.pose(walk.across)
          const angle = Math.atan2(base[0] - ringCx, base[2] - ringCz)
          walk.pan = wrapAngle(walk.pan + base[3] - parkPose(angle)[3])
          walk.parkAngle = angle
        }
        if (walk.parkAngle !== null) {
          const angle = walk.parkAngle
          const ring = parkPose(angle)
          const camYaw = -ring[3] - walk.pan - lookX
          // 看向左邊就沿左邊石環走，看向另一邊就走另一邊。步速與村道相同。
          const alongDot = routeDot(horizontal, forward, camYaw, Math.cos(angle), -Math.sin(angle))
          const along = Math.abs(alongDot) < .2 ? 0 : Math.sign(alongDot)
          if (along) walk.parkAngle = wrapAngle(angle + along * distance * .78 / parkRadius)
          const next = walk.parkAngle
          const passed = (gate: number) => {
            const a = wrapAngle(gate - angle), b = wrapAngle(gate - next)
            return a * b < 0 && Math.abs(a) < .6 && Math.abs(b) < .6
          }
          const leave = along > 0 && passed(parkBack) ? 1
            : along < 0 && passed(parkBack) ? 1
            : along < 0 && passed(parkFront) ? -1
            : 0
          if (leave) {
            walk.parkAngle = null
            walk.across = leave < 0 ? Math.max(0, ringStart - .002) : Math.min(1, ringEnd + .002)
            walk.pan = wrapAngle(walk.pan + parkPose(next)[3] - henesysLoop.pose(walk.across)[3])
          }
          walk.vx = walk.vz = 0
          return ''
        }
        const pos = henesysLoop.pose(walk.across)
        const camYaw = -pos[3] - walk.pan - lookX
        const [tx, tz] = routeTangent(henesysLoop, walk.across)
        // 純前後移動在偏離橋面超過 60° 時自動停下，並補償軌道 yaw 增量保持玩家世界朝向不偷轉。
        const along = routeStep(horizontal, forward, camYaw, tx, tz, !horizontal && forward !== 0 ? .5 : .2)
        const connectors = [
          ['eastLink', eastLink.joinU, eastLink.dir, eastLink.route],
          ['westLink', westLink.joinU, westLink.dir, westLink.route],
          ['shortBridge', HENESYS_SHORT_U, SHORT_BRIDGE_DIR, shortBridge],
          ['ropeBridge', HENESYS_ROPE_U, ROPE_BRIDGE_DIR, ropeBridge],
        ] as const
        if (steer || (horizontal === 0 && forward === 0)) aligningConnector = null
        else {
          for (const [key, joinU, [bx, bz], bridge] of connectors) {
            const downDot = routeDot(horizontal, forward, camYaw, -bx, -bz)
            const inWindow = Math.abs(walk.across - joinU) <= (aligningConnector === key ? .016 : .015)
            if (aligningConnector === key && (!inWindow || downDot <= .4)) aligningConnector = null
            if (!inWindow) continue
            const start = !aligningConnector && (key === 'westLink'
              ? downDot > .8 && Math.abs(along) < .83
              : !horizontal && forward > 0 && downDot > .55 && !along)
            if (aligningConnector === key || start) {
              aligningConnector = key
              const diff = joinU - walk.across
              const step = distance * .78 / henesysLoop.length
              if (Math.abs(diff) > step) {
                const nextU = walk.across + Math.sign(diff) * step
                walk.pan += pos[3] - henesysLoop.pose(nextU)[3]
                walk.across = nextU
                return ''
              }
              const p1 = bridge.pose(1)
              walk.pan = wrapAngle(walk.pan + pos[3] - p1[3])
              walk.path = key
              const next = Math.max(0, 1 - distance * .65 / bridge.length)
              walk.pan += p1[3] - bridge.pose(next)[3]
              walk.across = next
              walk.height = walk.vx = walk.vz = 0
              aligningConnector = null
              return ''
            }
          }
        }
        if (!walk.across && along < 0) return 'exit'
        if (walk.across === 1 && along > 0) return 'exit'
        const next = MathUtils.clamp(walk.across + along * distance * .78 / henesysLoop.length, 0, 1)
        if (next !== walk.across) walk.pan += pos[3] - henesysLoop.pose(next)[3]
        walk.across = next
        walk.vx = walk.vz = 0
        return ''
      }
      if (typeof walk.path === 'number') {
        const ladder = walk.path === 0 && walk.frontClimb ? leftFrontClimb : villageClimbs[walk.path]
        let footDir = 0, camYaw2 = 0, camYaw4 = 0, canClimbDownBalcony = false
        // 1. 左橋頭步行至石榴紅樹屋陽台；面向走道前進不吸梯，按爬上或轉頭對準左樹屋梯按前進才對齊攀爬。
        if (walk.path === 0 && walk.height < 0) {
          const nearLeft = walk.across >= LEFT_LADDER_MIN && walk.across <= LEFT_LADDER_MAX
          const pos = leftHouseWalk.pose(walk.across)
          const camYaw = -pos[3] - walk.pan - lookX
          const [tx, tz] = routeTangent(leftHouseWalk, walk.across)
          const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw)
          const aim = (target: readonly number[]) => {
            const [ux, uz] = unitXZ(pos, target)
            return fx * ux + fz * uz
          }
          const alongDot = routeDot(horizontal, forward, camYaw, tx, tz)
          const toVillage = routeDot(horizontal, forward, camYaw, wx, wz)
          const fork = Math.abs(walk.across - LEFT_FORK) < .106
          const front = walk.across > (LEFT_LADDER_STOP + LEFT_FORK) / 2
          const aimedAtRungs = Math.max(aim(LEFT_LADDER_MID), aim(LEFT_LADDER_FOOT),
            front ? -1 : aim(LEFT_LADDER_TOP))
          // A straight step along either path wins over automatic climbing.
          const autoUp = !horizontal && forward > 0 && !steer && aimedAtRungs > .78 &&
            Math.abs(alongDot) < .88 && (!fork || toVillage < .68)
          if (nearLeft && !aligningLeft && (vertical > 0 || autoUp)) aligningLeft = front ? 'front' : 'back'
          if (!aligningLeft && !vertical && !steer && fork && toVillage > .52 &&
            (toVillage > Math.abs(alongDot) || Math.abs(alongDot) < .35)) {
            const diff = LEFT_FORK - walk.across
            const step = distance * .68 / leftHouseWalk.length
            if (Math.abs(diff) > step) {
              walk.across += Math.sign(diff) * step
              walk.pan += pos[3] - leftHouseWalk.pose(walk.across)[3]
            } else {
              walk.path = 'westLink'
              walk.height = walk.across = 0
              walk.pan = wrapAngle(walk.pan + pos[3] - westLink.route.pose(0)[3])
            }
            return ''
          }
          if (nearLeft && aligningLeft) {
            walk.frontClimb = aligningLeft === 'front'
            const climbRoute = walk.frontClimb ? leftFrontClimb : villageClimbs[0]
            const diff = (walk.frontClimb ? LEFT_FORK : LEFT_LADDER_STOP) - walk.across
            const step = distance * .68 / leftHouseWalk.length
            if (Math.abs(diff) > step) {
              walk.across += Math.sign(diff) * step
              walk.pan += pos[3] - leftHouseWalk.pose(walk.across)[3]
              return ''
            }
            const next = Math.min(1, distance * .45 * cadence() / climbRoute.length)
            recordClimb(climbRoute.pose(next)[1] - climbRoute.pose(0)[1])
            walk.pan = wrapAngle(walk.pan + pos[3] - climbRoute.pose(0)[3])
            walk.across = 0
            walk.height = next
            aligningLeft = null
            return ''
          }
          const along = routeStep(horizontal, forward, camYaw, tx, tz, .15)
          if (!walk.across && along < 0) return 'exit'
          const next = MathUtils.clamp(walk.across + along * distance * .68 / leftHouseWalk.length, 0, 1)
          if (next !== walk.across) walk.pan += pos[3] - leftHouseWalk.pose(next)[3]
          walk.across = next
          return ''
        }
        // 2. 左樹屋上層陽台 <-> 高空圓木梯腳（抵達端點先煞停；停住後按後退撞盡頭可下左梯，對梯按前進可上圓木梯）。
        if ((walk.path === 0 && walk.height === 1) || (walk.path === 4 && !walk.height)) {
          const u = walk.path === 4 ? 1 : walk.across
          const [tx, tz] = routeTangent(leftBalcony, u)
          const camYaw = -leftBalcony.pose(u)[3] - walk.pan - lookX
          const dir = walk.path === 0 && !horizontal && !steer ? forward : routeStep(horizontal, forward, camYaw, tx, tz, .2)
          if (walk.path === 4) {
            footDir = dir
            camYaw4 = camYaw
          }
          if (!vertical) {
            if (walk.path === 4 && dir < -.25) {
              walk.path = 0
              walk.height = 1
              walk.across = 1
            }
            if (walk.path === 0 && (walk.across > 0 || dir > 0)) {
              const prevYaw = leftBalcony.pose(walk.across)[3]
              const next = MathUtils.clamp(walk.across + dir * distance * .55 / leftBalcony.length, 0, 1)
              if (next !== walk.across && !forward) walk.pan += prevYaw - leftBalcony.pose(next)[3]
              walk.across = next
              if (walk.across === 1) {
                walk.path = 4
                walk.height = 0
                walk.across = 0
                return 'balcony'
              }
              if (!walk.across && dir < 0) return 'balcony'
              return ''
            }
            if (!steer && walk.path === 0 && !walk.across && !horizontal && forward < 0 && (dir <= 0 || Math.abs(dir) < .25)) {
              canClimbDownBalcony = true
            }
          }
        }
        // 3. 高空圓木道全長自由漫步（支援拖曳「看哪走哪」投影），回到梯口按爬下或垂直／面向梯側按後退先平滑對齊再下梯。
        if (walk.path === 4 && walk.height === 1) {
          const camYaw = -walk.pan - lookX
          // Only a deliberate forward step can leave the 1.26-wide deck.
          // Side steps, steering and backing up remain safe for lining up a jump.
          if (!steer && !vertical && forward > 0 && !horizontal && Math.abs(Math.cos(camYaw)) > .707) {
            walk.logOffset -= Math.cos(camYaw) * distance * .48
            walk.across = MathUtils.clamp(walk.across - Math.sin(camYaw) * distance * .48, -5.175, 7.8)
            if (Math.abs(walk.logOffset) >= .63) {
              walk.logOffset = Math.sign(walk.logOffset) * .63
              return 'jump'
            }
            return ''
          }
          walk.logOffset = Math.sign(walk.logOffset) * Math.max(0, Math.abs(walk.logOffset) - distance * .6)
          const stepX = routeStep(horizontal, forward, camYaw, 1, 0, !horizontal && forward !== 0 ? .45 : .2)
          const wantDown = vertical < 0 || (!steer && !vertical && !horizontal && forward < 0
            && (Math.abs(stepX) < .25 || routeDot(0, 1, camYaw, 0, 1) > .45))
          if (wantDown && Math.abs(walk.across) <= .6) {
            walk.pan = settled
            const step = distance * .75
            if (Math.abs(walk.across) > step) {
              walk.across -= Math.sign(walk.across) * step
              return ''
            }
            const next = Math.max(0, 1 - distance * .45 * cadence() / ladder.length)
            recordClimb(ladder.pose(next)[1] - ladder.pose(1)[1])
            walk.across = 0
            walk.height = next
            return ''
          }
          walk.across = MathUtils.clamp(walk.across + stepX * distance * .75, -5.175, 7.8)
          return ''
        }
        // 4. 右上紅屋陽台（空中木梯頂 <-> 長繩梯頂），抵達兩端先煞停；停住後按後退撞盡頭可下梯。
        if (walk.height === 1 && !vertical && (walk.path === 2 || walk.path === 3)) {
          const u = walk.path === 3 ? 1 : walk.across
          const [tx, tz] = routeTangent(upperBalcony, u)
          const dir = routeStep(horizontal, forward, -upperBalcony.pose(u)[3] - walk.pan - lookX, tx, tz, !horizontal && forward !== 0 ? .45 : .2)
          if (walk.path === 3 && dir < 0) {
            walk.path = 2
            walk.across = 1
          }
          if (walk.path === 2 && (walk.across > 0 || dir > 0)) {
            const prevYaw = upperBalcony.pose(walk.across)[3]
            const next = MathUtils.clamp(walk.across + dir * distance * .55 / upperBalcony.length, 0, 1)
            if (next !== walk.across) walk.pan += prevYaw - upperBalcony.pose(next)[3]
            walk.across = next
            if (walk.across === 1) {
              walk.path = 3
              walk.across = 0
              return 'balcony'
            }
            if (!walk.across && dir < 0) return 'balcony'
            return ''
          }
          if (!steer && !horizontal && forward < 0 && (
            (walk.path === 2 && !walk.across && (dir <= 0 || Math.abs(dir) < .25))
            || (walk.path === 3 && (dir >= 0 || Math.abs(dir) < .25))
          )) {
            canClimbDownBalcony = true
          }
        }
        // 5. 右樹屋引道（主吊橋 <-> skyFoot），走到梯腳自動停住；梯腳按爬下或轉頭對準右短梯按後退直下右短梯。
        if (walk.path === 2 && (walk.height < 0 || !walk.height)) {
          const approach = ladder.approach!
          const u = 1 + walk.height
          const [tx, tz] = routeTangent(approach, u)
          const camYaw = -approach.pose(u)[3] - walk.pan - lookX
          const along = routeStep(horizontal, forward, camYaw, tx, tz, !horizontal && forward !== 0 ? .45 : .2)
          if (!vertical && !steer && walk.height >= -.075 && forward > 0 &&
              routeDot(horizontal, forward, camYaw, ...eastLink.dir) > .76) {
            if (walk.height < 0) {
              const next = Math.min(0, walk.height + distance * .68 / approach.length)
              walk.pan += approach.pose(u)[3] - approach.pose(1 + next)[3]
              walk.height = next
            } else {
              walk.pan += approach.pose(1)[3] - eastLink.route.pose(0)[3]
              walk.path = 'eastLink'
              walk.across = 0
            }
            return ''
          }
          footDir = along
          camYaw2 = camYaw
          const wantDownShort = !walk.height && (vertical < 0 || (!steer && !vertical && !horizontal && forward < 0
            && routeDot(0, 1, camYaw, SKY_SHORT_DIR[0], SKY_SHORT_DIR[1]) > .5 && footDir > -.55))
          if (wantDownShort) {
            const shortLadder = villageClimbs[1]
            const next = Math.max(0, 1 - distance * .45 * cadence() / shortLadder.length)
            recordClimb(shortLadder.pose(next)[1] - shortLadder.pose(1)[1])
            walk.path = 1
            walk.height = next
            walk.pan = settled
            return ''
          }
          if (walk.height < 0 || (!vertical && along < -.25)) {
            if (walk.height === -1 && along < 0) return 'exit'
            const next = MathUtils.clamp(walk.height + along * distance * .68 / approach.length, -1, 0)
            const arrived = walk.height < 0 && next === 0
            if (next !== walk.height) {
              const turn = approach.pose(u)[3] - approach.pose(1 + next)[3]
              if (horizontal || steer || u < approach.progressOf(3)) walk.pan += turn
            }
            walk.height = next
            return arrived ? 'balcony' : ''
          }
        }
        // 梯底面向南側灰石支橋按前進即步上支橋；與 canClimbForward (cos > .25) 嚴格互斥，零干擾 2.7 測試。
        if ((walk.path === 1 || walk.path === 3) && !walk.height && !vertical && !steer && forward > 0 && !horizontal) {
          const isShort = walk.path === 1
          const bridge = isShort ? shortBridge : ropeBridge
          const basePose = ladder.pose(0)
          const camYaw = -basePose[3] - walk.pan - lookX
          const [bx, bz] = routeTangent(bridge, 0)
          if (Math.cos(lookX + walk.pan) <= .25 && routeDot(0, forward, camYaw, bx, bz) > .5) {
            const p0 = bridge.pose(0)
            walk.pan = wrapAngle(walk.pan + basePose[3] - p0[3])
            walk.path = isShort ? 'shortBridge' : 'ropeBridge'
            const next = MathUtils.clamp(distance * .65 / bridge.length, 0, 1)
            walk.pan += p0[3] - bridge.pose(next)[3]
            walk.across = next
            walk.height = 0
            return ''
          }
        }
        // 6. 一般梯身攀爬：中段支援方向鍵上下折返；梯底對準梯子允許前進上梯，陽台盡頭煞停後允許後退下梯。
        const inMid = walk.height > 0 && walk.height < 1
        const canClimbForward = !steer && !walk.height && !horizontal && (
          ((walk.path === 1 || walk.path === 3) && Math.cos(lookX + walk.pan) > .25)
          || (walk.path === 2 && footDir >= -.25 && (footDir > .25 || routeDot(0, 1, camYaw2, SKY_LADDER_DIR[0], SKY_LADDER_DIR[1]) > .35))
          || (walk.path === 4 && footDir >= -.25 && (Math.cos(lookX + walk.pan) > .25 || routeDot(0, 1, camYaw4, HIGH_LOG_LADDER_DIR[0], HIGH_LOG_LADDER_DIR[1]) > .35))
        )
        const along = vertical || (inMid ? forward : canClimbForward && forward > 0 ? forward : canClimbDownBalcony && forward < 0 ? forward : 0)
        if (!along) {
          if (walk.height > 0 && horizontal) {
            walk.pan = MathUtils.clamp(walk.pan + horizontal * distance * .35, Math.min(-1.45, walk.pan), Math.max(1.45, walk.pan))
          }
          return ''
        }
        const prev = walk.height
        const next = MathUtils.clamp(prev + along * distance * .45 * cadence() / ladder.length, 0, 1)
        recordClimb(ladder.pose(next)[1] - ladder.pose(prev)[1])
        walk.height = next
        walk.pan = settled
        if (!next && along < 0) {
          if (walk.path === 0) {
            walk.height = -1
            walk.across = walk.frontClimb ? LEFT_FORK : LEFT_LADDER_STOP
            walk.pan = 0
          }
          return 'balcony'
        }
        if (next === 1 && along > 0) {
          if (walk.path === 1) {
            walk.path = 2
            walk.height = 0
          }
          return 'balcony'
        }
        return ''
      }
      // 雙層林間步道：右梯 (across=0) 連主路，左梯 (across=-5) 連通上下層成環；抵端先煞停，再按方向或對準缺口即可離橋上／下梯。
      const landing = walk.height === upper || walk.height === lower
      let climbDir = 0
      if (landing) {
        const top = walk.height === upper
        const level = top ? 'upper' : 'lower'
        const nearRight = walk.across >= -.8
        const nearLeft = walk.across <= -4.2
        const [tx, tz] = top ? canopyDir : lowerDir
        const bridgeYaw = (a: number) => 1.7 + ((top ? LEFT_TOP_YAW : LEFT_LOW_YAW) - 1.7) * MathUtils.smoothstep(-a, 2.5, 5)
        const camYaw = bridgeYaw(walk.across) - walk.pan - walk.sway * .04 - lookX
        const along = routeStep(horizontal, forward, camYaw, tx, tz, !horizontal && forward !== 0 ? .45 : .2)
        const facingGap = routeDot(0, 1, camYaw, 0, 1) > .45 && Math.abs(routeDot(0, 1, camYaw, tx, tz)) < .65
        const atBlockedEnd = (walk.across === 0 && along >= 0) || (walk.across === -5 && along <= 0)
        const wantClimb = top
          ? vertical < 0 || (!steer && !vertical && !horizontal && forward < 0 && (facingGap || atBlockedEnd || (walk.across === -5 && routeDot(0, 1, camYaw, 0, 1) > .45)))
          : vertical > 0 || (!steer && !vertical && !horizontal && forward > 0 && (facingGap || atBlockedEnd))
        if ((nearRight || nearLeft) && wantClimb) {
          walk.pan = settled
          const targetAcross = nearRight ? 0 : -5
          const diff = targetAcross - walk.across
          const step = distance * .85
          if (Math.abs(diff) > step) {
            walk.across += Math.sign(diff) * step
            return level
          }
          walk.across = targetAcross
          climbDir = top ? -1 : 1
        } else {
          const next = MathUtils.clamp(walk.across + along * distance * .75, -5, 0)
          const arrived = (walk.across > -5 && next === -5) || (walk.across < 0 && next === 0)
          if (next !== walk.across) walk.pan += bridgeYaw(next) - bridgeYaw(walk.across)
          walk.across = next
          return arrived ? 'balcony' : level
        }
      }
      const atRightMouth = !walk.across && !walk.height
      const atLeftDeck = walk.across === -5 && !landing && Math.abs(walk.height - LEFT_DECK_H) < 1e-4
      const camYaw = (walk.across === -5 ? .1655 : 0) - walk.sway * .04 - lookX
      if (atRightMouth || atLeftDeck) {
        // 右梯往 -X 回右側支平台，左梯往 +X 下到主路橋面；斜偏看梯時按 S 優先下爬而非誤退。
        const exitDot = routeDot(horizontal, forward, camYaw, atLeftDeck ? 1 : -1, 0)
        if (exitDot > .55 && (horizontal !== 0 || forward > 0 || exitDot > .9)) return 'exit'
        if (!vertical && !forward) return ''
      }
      const inMid = !landing && !atRightMouth && !atLeftDeck
      const atMouth = (atRightMouth && routeDot(0, 1, camYaw, 0, -1) > .25)
        || (atLeftDeck && Math.cos(walk.sway * .04 + lookX) > .25)
      const climb = landing ? climbDir : (vertical || (inMid || atMouth ? forward : 0))
      const prev = walk.height
      const next = prev + climb * distance * .45 * cadence()
      if (!walk.across && prev && next * prev <= 0) return 'exit'
      if (walk.across === -5 && Math.abs(prev - LEFT_DECK_H) >= 1e-4 && (prev - LEFT_DECK_H) * (next - LEFT_DECK_H) <= 0) {
        walk.height = LEFT_DECK_H
        return 'balcony'
      }
      const clamped = MathUtils.clamp(next, lower, upper)
      recordClimb(clamped - prev)
      if (climb) walk.pan = settled
      walk.height = clamped
      return walk.height === upper ? 'upper' : walk.height === lower ? 'lower' : ''
    },
    resize(w: number, h: number) {
      applyResize(w, h)
    },
    palette(dark: boolean) {
      night = dark
      entrance.setHex(dark ? 0x244367 : 0x9fd8e8)
      twilight.setHex(dark ? 0x171837 : 0x31365f)
      monsters.light(dark)
      henesysWorld?.setNight(dark, atmosphere.usesComposer && atmosphere.tier !== 'low')
    },
    draw(t:number,x:number,y:number,exploring:boolean,walk:Walk,weather:Weather,paused:boolean,backdrop:Backdrop='forest', jump?: ReturnType<typeof canopyJump>) {
      const southView = !exploring && backdrop === 'henesys'
      valley.visible = southView || (exploring && walk.z > -99)
      homeCabin.visible = exploring && walk.z > -99
      layers[2].visible = !exploring && !southView
      if (!exploring) {
        if (southView) {
          const [px, py, pz] = HENESYS_LAYOUT.southView.position
          const [tx, ty, tz] = HENESYS_LAYOUT.southView.target
          camera.position.set(px - x * 1.1, py + y * 0.45 + Math.sin(t * .35) * .08, pz)
          camera.lookAt(tx - x * 0.4, ty - y * 0.35, tz)
        } else {
          const center = MathUtils.clamp((1.5-camera.aspect)*1.8,0,1)*6.6
          camera.position.set(center+x*1.45,2.2+y*.68+Math.sin(t*.35)*.08,14.75)
          camera.lookAt(center+x*.36,2.45-y*.48,0)
        }
      } else if (walk.path === null) {
        // 以腳下棧道為基準，保留近處木板與兩側護繩。
        camera.position.set(walk.x,deckHeight(walk.z)+1.4+walk.bob+Math.max(0,walk.height),walk.z)
        const slope = MathUtils.smoothstep(walk.z,-10,-7)
        camera.rotation.set(-.28+slope*.14,-walk.sway*.04,-walk.sway*.011,'YXZ')
      } else if (walk.path === 'henesys') {
        const pose = walk.parkAngle === null ? henesysLoop.pose(walk.across) : parkPose(walk.parkAngle)
        camera.position.set(pose[0], pose[1], pose[2])
        camera.rotation.set(-.14, -pose[3] - walk.pan, 0, 'YXZ')
      } else if (walk.path === 'eastLink' || walk.path === 'shortBridge' || walk.path === 'ropeBridge' || walk.path === 'westLink') {
        const [cx, cy, cz, yaw, pitch] = (walk.path === 'eastLink' ? eastLink.route : walk.path === 'westLink' ? westLink.route : walk.path === 'shortBridge' ? shortBridge : ropeBridge).pose(walk.across)
        camera.position.set(cx, cy, cz)
        camera.rotation.set(pitch, -yaw - walk.pan, 0, 'YXZ')
      } else if (walk.path === 'bridge') {
        const top = walk.height >= 0
        const endYaw = top ? LEFT_TOP_YAW : LEFT_LOW_YAW
        const point = top ? canopyPoint : lowerPoint
        const [cx,cy,cz] = point(top ? .8+(walk.across/5)*(.8-LEFT_TOP_T) : .76+(walk.across/5)*(.76-LEFT_LOW_T))
        if (walk.across === -5) {
          // 左端繩梯直連上下層；上下各留滑入區間避免擦柱與橫檔，轉向拆為上下兩段以免跨過 height = 0 跳動。
          const topLand = MathUtils.smoothstep(walk.height,upper-.85,upper)
          const botLand = 1-MathUtils.smoothstep(walk.height,lower,lower+.9)
          const frac = MathUtils.clamp((walk.height-lower)/(upper-lower),0,1)
          const [tx,ty,tz] = canopyPoint(LEFT_TOP_T), [bx,by,bz] = lowerPoint(LEFT_LOW_T)
          const floor = MathUtils.lerp(by,ty,frac)
          const px = MathUtils.lerp(MathUtils.lerp(-1.8105,bx,botLand),tx,topLand)
          const pz = MathUtils.lerp(MathUtils.lerp(-10.0879,bz+.34,botLand),tz,topLand)
          const topTurn = MathUtils.smoothstep(walk.height,upper-1.25,upper)
          const botTurn = 1-MathUtils.smoothstep(walk.height,lower,lower+1.05)
          const deckPitch = 1 - MathUtils.smoothstep(Math.abs(walk.height - LEFT_DECK_H), 0, .55)
          const pitch = MathUtils.lerp(MathUtils.lerp(MathUtils.lerp(.28,-.22,botTurn),-.35,topTurn), -.05, deckPitch)
          const yaw = MathUtils.lerp(MathUtils.lerp(.1655,LEFT_LOW_YAW,botTurn),LEFT_TOP_YAW,topTurn)
          camera.position.set(px,floor+1.15,pz)
          camera.rotation.set(pitch,yaw-walk.pan*Math.max(topLand,botLand)-walk.sway*.04,-walk.sway*.011,'YXZ')
        } else {
          // 上梯高過梯口立柱頂端再滑入橋面，避免轉身擦柱。
          const landing = top ? MathUtils.smoothstep(walk.height,upper-.75,upper)
            : 1-MathUtils.smoothstep(walk.height,lower,lower+.8)
          const floor = walk.across === 0 ? .3+walk.height : cy
          // 由平台鏡頭逐步靠上梯子。轉身比移位早開始，移位太早會穿過橋板。
          const mount = MathUtils.smoothstep(Math.abs(walk.height),0,.7)
          const turn = top ? MathUtils.smoothstep(walk.height,upper-1.25,upper)
            : 1-MathUtils.smoothstep(walk.height,lower,lower+1.25)
          camera.position.set(MathUtils.lerp(MathUtils.lerp(3.32,3.36,mount),cx,landing),
            MathUtils.lerp(.3+1.4,floor+MathUtils.lerp(1.4,1.15,mount),MathUtils.smoothstep(Math.abs(walk.height),0,1.35)),
            MathUtils.lerp(MathUtils.lerp(-10.15,-10.96,mount),cz+(top ? 0 : .34),landing))
          const lookout = MathUtils.smoothstep(-walk.across,2.5,5)
          const endPitch = top ? -.24-.11*lookout : -.24+.02*lookout
          camera.rotation.set(MathUtils.lerp(-.28,MathUtils.lerp(.38,endPitch,turn),mount),(1.7+(endYaw-1.7)*lookout-walk.pan)*turn-walk.sway*.04,-walk.sway*.011,'YXZ')
        }
      } else if (walk.path === 4 && walk.height === 1) {
        // 高空圓木道漫步：沿波浪平滑曲線移動，拖曳環視可 360 度俯瞰森林與專屬小屋。
        const wx = -2.025 + walk.across
        camera.position.set(wx, highLogEye(wx), -1.15 + walk.logOffset)
        camera.rotation.set(-.2, -walk.pan, 0, 'YXZ')
      } else if (walk.path === 0 && walk.height < 0) {
        const [cx,cy,cz,yaw,pitch] = leftHouseWalk.pose(walk.across)
        camera.position.set(cx,cy,cz)
        camera.rotation.set(pitch,-yaw-walk.pan,0,'YXZ')
      } else {
        const ladder = villageClimbs[walk.path]
        const [cx,cy,cz,yaw,pitch] = walk.across > 0
          ? (walk.path === 0 ? leftBalcony : upperBalcony).pose(walk.across)
          : walk.path === 0 && walk.frontClimb ? leftFrontClimb.pose(walk.height)
          : walk.height < 0 && ladder.approach ? ladder.approach.pose(1+walk.height) : ladder.pose(walk.height)
        camera.position.set(cx,cy,cz)
        camera.rotation.set(pitch-.14*MathUtils.smoothstep(-walk.height,0,.1),-yaw-walk.pan,0,'YXZ')
      }
      // First align on the porch, then pass straight through the open door.
      for (const [i, door] of village.doors.entries()) {
        const u = exploring && walk.room === i ? walk.entry : 0
        door.hinge.rotation.y = -1.53 * MathUtils.smoothstep(u, 0, .4)
        if (!u) continue
        const align = MathUtils.smoothstep(u, 0, .44)
        const enter = MathUtils.smoothstep(u, .44, 1)
        const radius = door.scale * (1.78 - enter * 1.44)
        const pos = camera.position
        const start = Math.atan2(pos.x - door.x, pos.z - door.z)
        const angle = start + wrapAngle(door.angle - start) * align
        const r = MathUtils.lerp(Math.hypot(pos.x - door.x, pos.z - door.z), radius, align)
        pos.set(door.x + r * Math.sin(angle), MathUtils.lerp(pos.y, door.y + door.scale * 1.12, align), door.z + r * Math.cos(angle))
        camera.rotation.y += wrapAngle(door.angle - camera.rotation.y) * align
        camera.rotation.x = MathUtils.lerp(camera.rotation.x, -.24, align)
      }
      const stepDt = Math.min(.08, Math.max(0, t - lastTime))
      // 以世界座標控制光線，沿原路折返時也會逐漸走出暮色。
      const sunset = weather === 'sunset'
      const sunDir = sunset ? SUNSET_DIR : weather === 'sunny' ? AFTERNOON_DIR : SUN_DIR
      const dusk = MathUtils.smoothstep(-camera.position.z, 4, 62)
      // BOSS 附近天光熄滅、濃霧收攏，只剩牠的光隨心跳照在棧道上。
      const boss = portal.dread(camera.position.z)
      const dread = exploring ? boss.level : 0
      // 網頁背景與漫遊共用六分鐘的天氣循環，先變天再降水；非漫遊自動模式壓低風雪強度以免干擾閱讀。
      const cycle = t%360
      const auto = weather === 'auto'
      const calm = auto && !exploring
      const rainTarget = auto ? MathUtils.smoothstep(cycle,65,76)*(1-MathUtils.smoothstep(cycle,102,114)) : Number(weather === 'rain')
      const snowTarget = auto ? MathUtils.smoothstep(cycle,210,224)*(1-MathUtils.smoothstep(cycle,286,304)) : Number(weather === 'snow' || weather === 'blizzard')
      const stormTarget = auto ? MathUtils.smoothstep(cycle,248,254)*(1-MathUtils.smoothstep(cycle,269,275))*(calm ? .35 : 1) : Number(weather === 'blizzard')
      const cloudsTarget = auto ? MathUtils.smoothstep(cycle,55,68)*(1-MathUtils.smoothstep(cycle,112,128)) : Number(weather === 'rain')
      // 線性漸變才會真正歸零。雨雪共用粒子，要等一方停了另一方才開始，所以各用一半時間。
      // 暫停時時間不前進，直接套用選定的天氣。
      const change = paused ? Infinity : (t-lastTime)/1.5
      const approach = (value:number,target:number,limit:number) => value+MathUtils.clamp(target-value,-limit,limit)
      rain = approach(rain,!paused && snow > 0 ? 0 : rainTarget,change*2)
      snow = approach(snow,!paused && rain > 0 ? 0 : snowTarget,change*2)
      storm = approach(storm,stormTarget,change)
      clouds = approach(clouds,cloudsTarget,change)
      // 白天下雪要有滿天雲；越入夜色越回到原本的淡雲，夜景不變。
      const gloom = night ? 1 : dusk
      const cover = MathUtils.lerp(.8,.42,gloom)
      const overcast = Math.max(clouds,cover*snow+(1-cover)*storm)
      const gust = storm*(9.25+2.6*Math.sin(t*1.15)+1.15*Math.sin(t*2.7+1.1))
      windOffset += (t-lastTime)*gust
      lastTime = t
      const uniforms = precipitation.uniforms
      uniforms.time.value = t
      const intensity = calm ? .45 : 1-.75*dread
      uniforms.rain.value = rain*intensity
      uniforms.snow.value = snow*intensity
      uniforms.storm.value = storm
      uniforms.wind.value = windOffset
      uniforms.gust.value = gust
      uniforms.shelter.value = homeCabin.visible ? 1 : 0
      weatherField.visible = rain+snow > 0
      const narrow = innerWidth < 768
      uniforms.box.value = rain > 0 ? 14 : narrow ? 5.2 : 7.2
      const count = (narrow ? 3600 : 4800)*(.5+.5*Math.max(storm,rain))
      uniforms.count.value = count
      drops.setDrawRange(0,Math.ceil(count))
      if (paused || rainTarget < .5 || rain < .55) {
        nextStrike = 0
        strikeTime = -10
      } else if (!nextStrike) nextStrike = t + 2.5
      else if (t >= nextStrike) {
        strikeTime = t
        nextStrike = t + 12 + Math.random() * 17
        onThunder?.()
      }
      const flash = Math.exp(-5 * (t - strikeTime))
      sky.uniforms.lightning.value = flash
      sky.uniforms.overcast.value = overcast
      sky.uniforms.snow.value = snow
      if (dread > 0) camera.rotateX(dread*.22)
      const onShaft = exploring && (
        (typeof walk.path === 'number' && !walk.across && walk.height > 0 && walk.height < 1)
        || (walk.path === 'bridge' && walk.height !== upper && walk.height !== lower && !(walk.across === 0 && !walk.height) && !(walk.across === -5 && Math.abs(walk.height - LEFT_DECK_H) < 1e-4))
      )
      if (paused || !onShaft) {
        climbBlend = 0
        climbMoved = false
      } else {
        climbBlend += ((climbMoved ? 1 : 0) - climbBlend) * Math.min(1, stepDt * 9)
        climbMoved = false
        const edgeFade = typeof walk.path === 'number'
          ? MathUtils.smoothstep(Math.min(walk.height, 1 - walk.height), 0, .09)
          : MathUtils.smoothstep(Math.min(upper - walk.height, walk.height - lower), 0, .38)
            * (walk.across === 0 ? MathUtils.smoothstep(Math.abs(walk.height), 0, .32)
              : walk.across === -5 ? MathUtils.smoothstep(Math.abs(walk.height - LEFT_DECK_H), 0, .28) : 1)
        const w = climbBlend * edgeFade
        if (w > .001) {
          const swing = Math.sin(climbPhase), pull = Math.sin(climbPhase * 2), nod = Math.cos(climbPhase * 2)
          const ry = camera.rotation.y, fx = -Math.sin(ry), fz = -Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry)
          camera.position.x += rx * swing * .036 * w + fx * (nod - 1) * .018 * w
          camera.position.z += rz * swing * .036 * w + fz * (nod - 1) * .018 * w
          camera.position.y += pull * .026 * w
          camera.rotation.z += swing * .028 * w
          const down = Math.max(0, -climbBias), up = Math.max(0, climbBias)
          camera.rotation.x = MathUtils.lerp(camera.rotation.x, -.34, down * w * .85) + up * .14 * w + nod * .028 * w
        }
      }
      const curDeckState = !exploring ? 'none'
        : walk.path === null ? 'trail'
        : walk.path === 'bridge' && walk.across === -5 && Math.abs(walk.height - LEFT_DECK_H) < 1e-4 ? 'leftDeck' : 'none'
      if (paused || curDeckState === 'none') {
        camOffX = camOffY = camOffZ = 0
      } else {
        if ((prevDeckState === 'trail' && curDeckState === 'leftDeck') || (prevDeckState === 'leftDeck' && curDeckState === 'trail')) {
          const dx = prevCamX - camera.position.x, dy = prevCamY - camera.position.y, dz = prevCamZ - camera.position.z
          if (Math.hypot(dx, dy, dz) < 2.8) { camOffX += dx; camOffY += dy; camOffZ += dz }
        }
        const decay = Math.exp(-stepDt / .11)
        camOffX *= decay; camOffY *= decay; camOffZ *= decay
        camera.position.x += camOffX; camera.position.y += camOffY; camera.position.z += camOffZ
      }
      prevDeckState = curDeckState
      prevCamX = camera.position.x; prevCamY = camera.position.y; prevCamZ = camera.position.z
      if (exploring) {
        camera.rotation.y -= x
        camera.rotation.x = MathUtils.clamp(camera.rotation.x-y,-1.5,1.5)
      }
      if (exploring && jump) {
        jump.sample(jump.elapsed, camera.position)
        const u = jump.elapsed / jump.duration
        camera.rotation.set(MathUtils.lerp(camera.rotation.x, -.98, Math.sin(Math.PI * u)), -jump.yaw, 0, 'YXZ')
      }
      const beat = Math.max(0,Math.sin(t*3.1))**8+.6*Math.max(0,Math.sin(t*3.1-.85))**8
      bossGlow.setHex(boss.color)
      const inCabin = exploring && homeCabin.visible && Math.hypot(camera.position.x, camera.position.z - 5.55) < 3.45 && camera.position.y < 3.4
      if (t === strikeTime) sky.uniforms.boltYaw.value = Math.PI + camera.rotation.y + (Math.random() - .5) * 1.2
      const inHenesys = southView || (exploring && (walk.path === 'henesys' || walk.path === 'eastLink' || walk.path === 'shortBridge' || walk.path === 'ropeBridge' || walk.path === 'westLink' || (!inCabin && camera.position.z > 2.2)))
      weatherMist.lerpColors(rainMist,snowMist,snow).lerp(nightMist,night ? 1 : dusk)
      mist.copy(entrance).lerp(twilight, dusk)
      if (!night && inHenesys) mist.lerp(henesysMist, .38 * (1 - dusk))
      if (sunset) mist.setHex(0xffb183).lerp(twilight, dusk)
      mist.lerp(weatherMist,overcast*.55)
        .lerp(abyss, dread*.93).lerp(bossGlow, dread*(.035+.03*beat))
      const fog = scene.fog as Fog
      fog.color.copy(mist)
      fog.near = (night ? 13 : 19)-8*dread-7*overcast*(1-dread)
      fog.far = (inHenesys && !night ? 64 : night ? 43 : 56)-15*dread-(10*overcast+12*storm)*(1-dread)
      if (southView && !night) {
        fog.near = Math.max(fog.near, 26 - 16 * overcast)
        fog.far = 78 - 24 * overcast - 10 * dread
      }
      const nextFar = southView ? 95 : 70
      if (camera.far !== nextFar) {
        camera.far = nextFar
        camera.updateProjectionMatrix()
      }
      atmosphere.applyMood({
        night, dusk, dread, overcast, snow, storm, exploring, southView, inHenesys, inCabin, paused,
        fogColor: fog.color, fogNear: fog.near, fogFar: fog.far
      })
      if (sunset) {
        sun.color.setHex(0xff904d)
        sun.intensity *= .8
        daylight.color.setHex(0xffc6b1)
        daylight.intensity *= .68
      }
      daylight.intensity += flash * 1.2
      pbr!.setSun(sunDir, sun.color, sun.intensity)
      pbr!.setGobo?.(
        (night ? 0.16 : 0.78) * (1 - overcast * 0.55) * (1 - dread),
        t,
        inHenesys ? 48 : 4.5,
      )
      banners.update(t, storm, gust, night, dusk, dread, fog.color, fog.near, fog.far, exploring)
      const bloom = atmosphere.usesComposer && atmosphere.tier !== 'low'
      if (homeCabin.visible) {
        cabinAppliances.update(t, paused)
        for (const decor of cabinSeason) decor.update(t, paused)
        heroHouse.update(t, night, paused, bloom)
      }
      mushroomClock.update(t, paused, night, bloom)
      weaponShop.update(t, paused, night, bloom)
      cupidPark.update(t, night, dusk, dread, fog.color, fog.near, fog.far, paused, bloom)
      windmillCottages.update(t, storm, gust, night, dusk, dread, overcast, fog.color, fog.near, fog.far, paused, bloom)
      henesysWorld?.update(t, paused)
      henesysNature?.update(t, gust, paused)
      haze.uniforms.night.value = Math.max(gloom,dread,overcast*(1-snow))
      haze.uniforms.snow.value = snow*(1-Math.max(gloom,dread))
      haze.uniforms.far.value = fog.far
      sky.draw(t, night ? 0 : (1 - dusk) * (1 - dread), {
        night, dusk, dread, overcast, snow, southView,
        henesysWeight: atmosphere.henesysWeight,
        sunset, sunDir, sunny: weather === 'sunny',
        stepDt, paused,
      })
      dust.setDrawRange(0,240+Math.min(480,Math.ceil(480*dusk/.85)))
      spark.uniforms.dusk.value = dusk
      spark.uniforms.dread.value = dread
      // 燈火像被風壓住般忽明忽暗，HDR 係數由 atmosphere 依情境控制以觸發柔和 Bloom。
      const flicker = 1-dread*(.42+.3*Math.sin(t*11)*Math.sin(t*4.7))
      litGlow.color.setScalar(atmosphere.hdrGlowScale * flicker)
      litWindow.color.setScalar(atmosphere.hdrWindowScale * flicker)
      const loftWide = walk.path === null && camera.position.z > 3 ? 14 * MathUtils.smoothstep(walk.height, 1.9, 3.18) : 0
      const fov = (exploring ? 65 + loftWide : southView ? 62 : 52)+Math.hypot(walk.vx,walk.vz)*.6-dread*(4+1.1*beat)
      if (Math.abs(camera.fov-fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix() }
      haze.uniforms.time.value=t
      spark.uniforms.time.value=t
      trail.follow(camera.position.z)
      // 村內不繪製北方林道的巨木與遠處樹屋。保留吊橋兩端的支撐。
      const villageView = southView || (exploring && (walk.path === 'henesys' ||
        (inHenesys && camera.position.z > 2.2)))
      ancient.setVillageView(villageView)
      if (villageView) for (const section of trail.sections) section.visible = false
      // BOSS 在距離 24 開始顯形，此時 dread 已超過 .5。折返時沿同一曲線恢復。
      monsters.move(t, 1-MathUtils.smoothstep(dread,.1,.5), exploring ? camera.position : undefined)
      const encounter = portal.move(t,camera.position.z)
      if (dread > 0) {
        lamp.position.set(0,2.2,boss.z+1.6)
        lamp.color.copy(bossGlow)
        lamp.distance = 15
        lamp.intensity = dread*(34+42*beat)
      } else if (exploring && walk.z < -2) {
        // 走進林道中段時，移用閒置點光源照亮右側支平台與繩梯入口。
        lamp.position.set(3.1,1.5,-10.5)
        lamp.color.setHex(0xffb454)
        lamp.distance = 7
        lamp.intensity = 7+Math.sin(t*2)*.5
      } else {
        lamp.position.set(6,.7,2)
        lamp.color.setHex(0xff9934)
        lamp.distance = 6
        lamp.intensity = 9+Math.sin(t*2)*.65
      }
      cabinLamp.intensity = homeCabin.visible && camera.position.z > -6
        ? ((night ? 5.8 : 2.94) + Math.sin(t * 3.1) * .25) * 1.4
        : 0
      // 林谷位於主路後方，朝前時可略過。
      const lookZ = -Math.cos(camera.rotation.y)*Math.cos(camera.rotation.x)
      const span = Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.hypot(1,camera.aspect))
      back.visible = southView || (valley.visible && (walk.path !== null || lookZ > -Math.sin(span)))
      // Keep the village ground visible when looking out from the porch.
      henesys.visible = back.visible || (exploring && camera.position.z > .5)
      foliageUpgrade!.update({
        t, paused, storm, gust, sunDir, sunColor: sun.color, sunIntensity: sun.intensity,
        night: night ? 1 : 0, dusk, overcast, dread,
        henesysVisible: false, cabinVisible: homeCabin.visible,
        forestVisible: !villageView && dread < .92 && camera.position.z > -32
      })
      const visChanged = !shadowInit || prevCabinVis !== homeCabin.visible || prevHenesysVis !== henesys.visible || prevSouthView !== southView
      shadowInit = true
      prevCabinVis = homeCabin.visible; prevHenesysVis = henesys.visible; prevSouthView = southView
      const fx = !exploring ? 0 : camera.position.x - Math.sin(camera.rotation.y) * 4
      const fz = !exploring ? (southView ? 14 : -2) : camera.position.z - Math.cos(camera.rotation.y) * 4
      atmosphere.setShadowFocus(fx, fz, visChanged, undefined, sunDir)
      const nowMs = typeof performance !== 'undefined' ? performance.now() : t * 1000
      atmosphere.recordFrame(lastPerfMs ? nowMs - lastPerfMs : 0, exploring, paused)
      lastPerfMs = nowMs
      atmosphere.render()
      return encounter
    },
    dispose() {
      northGate.dispose()
      village.dispose()
      disposeBridges()
      deckWood.dispose()
      deckMaterial.dispose()
      glassMat.dispose()
      ancient.dispose()
      trail.dispose()
      monsters.dispose()
      portal.dispose()
      sky.dispose()
      disposeFoliage()
      foliageUpgrade?.dispose()
      for (const decor of cabinSeason) decor.dispose()
      cabinAppliances.dispose()
      disposeCabin()
      heroHouse.dispose()
      banners.dispose()
      mushroomClock.dispose()
      weaponShop.dispose()
      cupidPark.dispose()
      windmillCottages.dispose()
      henesysWorld?.dispose()
      henesysNature?.dispose()
      pbr?.dispose()
      atmosphere.dispose()
      sun.shadow.dispose()
      for (const geo of uniqueGeos) geo.dispose()
      for (const mesh of meshes) mesh.dispose()
      for (const item of [litGlow,litWindow,spark,dust,precipitation,drops,haze,veil,renderer]) item.dispose()
    }
  }
}
