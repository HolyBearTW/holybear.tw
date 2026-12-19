import type { TrailDetails } from './forestVillage'
import {
  AdditiveBlending, BoxGeometry, ClampToEdgeWrapping, Color, CylinderGeometry, DoubleSide, Euler,
  Float32BufferAttribute, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, NoColorSpace, Object3D, PlaneGeometry, Quaternion, RepeatWrapping, ShaderMaterial,
  SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, Vector2, Vector3,
  type BufferGeometry, type Material, type Texture,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Put } from './forestScene'
import bridgeWoodUrl from '../assets/bridge-wood.webp?url'
import bridgeCapUrl from '../assets/treehouse-cap.webp?url'
import gillUrl from '../assets/atlas3-gill.webp?url'
import barkUrl from '../assets/trees-bark.webp?url'
import { treeSupport } from './forestTreeSupport'
import bridgeRopeUrl from '../assets/bridge-rope.webp?url'
import hangingVineUrl from '../assets/pbr/hanging-vine.webp?url'
import lanternGlassUrl from '../assets/lantern-warm-glass.webp?url'
import ancientMossUrl from '../assets/pbr/ancient-moss.webp?url'
import ancientMossNormalUrl from '../assets/pbr/ancient-moss-n.webp?url'
import ancientMossRoughUrl from '../assets/pbr/ancient-moss-r.webp?url'
import grassTuftUrl from '../assets/pbr/grass-tuft.webp?url'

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
// 主吊橋實際橋柱位於 [0, 6, 12] 與 [24, 32]（i = 30 無柱），逐跨計算真實平滑重力懸鏈垂弧，徹底消除反彈穿幫。
const MAIN_PILLAR_SPANS: readonly [number, number][] = [[0, 6], [6, 12], [24, 32]]
const sagY = (i: number) => {
  const base = mainY((i - 18) * 0.26)
  for (const [a, b] of MAIN_PILLAR_SPANS) {
    if (i >= a && i <= b) {
      const u = (i - a) / (b - a)
      const spanFactor = ((b - a) / 6) ** 1.35
      return base - 4 * u * (1 - u) * 0.092 * spanFactor
    }
  }
  return base
}

// 橋端收在兩側巨樹外緣，避開左樹根貫穿與右樹切過梯口橋板，同時對齊繩梯與遠景樹屋。
const dx = 8.62, dz = -1.44
export const canopyPoint = (t: number): [number, number, number] => [-3.6 + dx * t, 5.21 - 0.4 * t - 0.75 * (1 - 4 * (t - 0.5) ** 2), -10.6 + dz * t]

const ldx = 8.78, ldz = -1.1
export const lowerPoint = (t: number): [number, number, number] => [-3.95 + ldx * t, -2.02 + 0.64 * t - 0.16 * (1 - 4 * (t - 0.5) ** 2), -10.5 + ldz * t]

// 預留兩端平台和坡道長度，右上屋柱往後退避開下層連橋。
export const LOWER_LANDINGS = [[-5.05, -2.02, -10.55], [5.25, -1.38, -11.75]] as const
export const WALKABLE_DISTANT_HOUSES = [
  { id: 0, x: -7.1, y: 4.91, z: -10.4, anchor: canopyPoint(0) },
  { id: 1, x: 8.25, y: 4.56, z: -14.65, anchor: canopyPoint(1) },
  { id: 4, x: -5.05, y: -2.3, z: -6.45, anchor: LOWER_LANDINGS[0] },
  { id: 5, x: 9.35, y: -1.36, z: -12, anchor: LOWER_LANDINGS[1] },
].map(h => ({ ...h, r: 1.32, doorA: Math.atan2(h.anchor[0] - h.x, h.anchor[2] - h.z) }))

export const DISTANT_HOUSE_BRIDGES = WALKABLE_DISTANT_HOUSES.map(h => {
  const [x, y, z] = h.anchor
  const ux = -Math.sin(h.doorA), uz = -Math.cos(h.doorA)
  const start = h.id < 4 ? 0 : 1.05
  const end = Math.hypot(h.x - x, h.z - z) - 1.45 * h.r
  return { h, x, z, ux, uz, start, end, y0: y + (h.id < 4 ? .05 : .10), y1: h.y + .03 }
})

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
  const fallbackRopeSpan = makeSpan(put)

  // 生圖貼圖主角細節：橋端菇帽柱頭、樹幹錨座、合併麻繩、鍛鐵立體燈籠框、暖光玻璃與 Soft Halo、圓潤苔石與草葉垂藤。無 parent 時退回 instanced 版本。
  const hero = parent ? (() => {
    const loader = new TextureLoader()
    const textures: Texture[] = []
    const load = (url: string, rx = 1, ry = 1, srgb = true) => {
      const tex: Texture = loader.load(url)
      tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
      tex.anisotropy = 4
      tex.wrapS = tex.wrapT = RepeatWrapping
      tex.repeat.set(rx, ry)
      textures.push(tex)
      return tex
    }
    const vineTex = load(hangingVineUrl, 1, 1)
    vineTex.wrapS = vineTex.wrapT = ClampToEdgeWrapping
    const grassTex = load(grassTuftUrl, 1, 1)
    grassTex.wrapS = grassTex.wrapT = ClampToEdgeWrapping
    const makeCutoutMat = (map: Texture, alphaTest: number) => {
      const mat = new MeshStandardMaterial({
        map,
        color: 0xffffff,
        roughness: .92,
        alphaTest,
        transparent: false,
        depthWrite: true,
        side: DoubleSide,
      })
      mat.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>
           normal = normalize(mat3(viewMatrix) * vec3(0., 1., 0.));`)
      }
      return mat
    }
    const mats = {
      wood: new MeshStandardMaterial({ map: load(bridgeWoodUrl, 1, 1), roughness: .82 }),
      cap: new MeshStandardMaterial({ map: load(bridgeCapUrl, 2, .64), color: 0xffdbb1, roughness: .74 }),
      gill: new MeshStandardMaterial({ map: load(gillUrl, 2, .54), roughness: .89 }),
      bark: new MeshStandardMaterial({ map: load(barkUrl, 1, 1), roughness: .95 }),
      rope: new MeshStandardMaterial({ map: load(bridgeRopeUrl, 1, 1), color: 0xffffff, roughness: .92 }),
      vine: makeCutoutMat(vineTex, .35),
      grass: makeCutoutMat(grassTex, .38),
      mossStone: new MeshStandardMaterial({
        map: load(ancientMossUrl, 2, 2),
        normalMap: load(ancientMossNormalUrl, 2, 2, false),
        normalScale: new Vector2(.95, .95),
        roughnessMap: load(ancientMossRoughUrl, 2, 2, false),
        color: 0x73a854,
        roughness: .96,
      }),
      iron: new MeshStandardMaterial({ color: 0x2c2826, roughness: .52, metalness: .78 }),
      lanternGlass: new MeshBasicMaterial({ map: load(lanternGlassUrl, 1, 1), color: 0xfff4d4, toneMapped: false }),
    }
    const haloMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0.16 },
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
          vPhase = world.x * 1.43 + world.z * 2.11 + world.y * 0.87;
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
          float glow = exp(-r * r * 3.5) * smoothstep(1.0, 0.1, r);
          float flicker = 0.90 + 0.06 * sin(uTime * 2.2 + vPhase) + 0.04 * sin(uTime * 5.7 + vPhase * 1.7);
          float alpha = glow * uIntensity * flicker;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(vColor * alpha, alpha);
        }`,
    })
    const parts: Mesh[] = []
    const ropeGeos: BufferGeometry[] = []
    const vineGeos: BufferGeometry[] = []
    const grassGeos: BufferGeometry[] = []
    const mossStoneGeos: BufferGeometry[] = []
    const ironGeos: BufferGeometry[] = []
    const lanternGlassGeos: BufferGeometry[] = []
    const haloGeos: BufferGeometry[] = []
    const unitCyl = new CylinderGeometry(.46, .5, 1, 10)
    const unitPlane = new PlaneGeometry(1, 1)
    const unitBox = new BoxGeometry(1, 1, 1)
    const unitSphere = new SphereGeometry(.5, 14, 10)
    const unitStone = new IcosahedronGeometry(.5, 2)
    const up = new Vector3(0, 1, 0), dir = new Vector3(), mid = new Vector3()
    const pos = new Vector3(), scl = new Vector3(), quat = new Quaternion(), euler = new Euler()
    const mat4 = new Matrix4()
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
    const pushRopeSpan = (r: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
      dir.set(x1 - x0, y1 - y0, z1 - z0)
      const len = dir.length()
      if (len < 1e-4) return
      const geo = unitCyl.clone()
      const uv = geo.attributes.uv
      const vRepeat = Math.max(.6, (len + .03) * 1.45)
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .75, uv.getY(i) * vRepeat)
      mid.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
      quat.setFromUnitVectors(up, dir.normalize())
      scl.set(r, len + .03, r)
      geo.applyMatrix4(mat4.compose(mid, quat, scl))
      ropeGeos.push(geo)
    }
    const pushRopeCollar = (x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0, rx = 0) => {
      const geo = unitCyl.clone()
      const uv = geo.attributes.uv
      const isCord = h > Math.max(w, d) * 1.5
      const uScale = isCord ? .75 : 2.2
      const vScale = isCord ? Math.max(.6, h * 1.45) : .55
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uScale, uv.getY(i) * vScale)
      pos.set(x, y, z)
      euler.set(rx, ry, rz)
      quat.setFromEuler(euler)
      scl.set(w, h, d)
      geo.applyMatrix4(mat4.compose(pos, quat, scl))
      ropeGeos.push(geo)
    }
    const pushRopeTorus = (radius: number, tube: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const geo = new TorusGeometry(radius, tube, 8, 20)
      const uv = geo.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i))
      pos.set(x, y, z)
      euler.set(rx, ry, rz)
      quat.setFromEuler(euler)
      scl.set(1, 1, 1)
      geo.applyMatrix4(mat4.compose(pos, quat, scl))
      ropeGeos.push(geo)
    }
    const pushVine = (x: number, y: number, z: number, n: number, seed: number, s = 1) => {
      const height = Math.max(.75, (n * .25 + .18) * s)
      const width = Math.max(.55, height * .72)
      const cy = y + .08 * s - height / 2
      const baseYaw = rand(seed) * Math.PI
      for (const offset of [0, Math.PI / 2]) {
        const geo = unitPlane.clone()
        pos.set(x, cy, z)
        euler.set((rand(seed + offset + 3) - .5) * .08, baseYaw + offset, (rand(seed + offset + 7) - .5) * .08)
        quat.setFromEuler(euler)
        scl.set(width, height, 1)
        geo.applyMatrix4(mat4.compose(pos, quat, scl))
        vineGeos.push(geo)
      }
    }
    const pushGrassTuft = (x: number, y: number, z: number, size: number, seed: number) => {
      const baseYaw = rand(seed) * Math.PI
      for (const offset of [0, Math.PI / 3, -Math.PI / 3]) {
        const geo = unitPlane.clone()
        pos.set(x, y + size * .36, z)
        euler.set((rand(seed + offset + 2) - .5) * .12, baseYaw + offset, (rand(seed + offset + 5) - .5) * .1)
        quat.setFromEuler(euler)
        scl.set(size * 1.15, size * .85, 1)
        geo.applyMatrix4(mat4.compose(pos, quat, scl))
        grassGeos.push(geo)
      }
    }
    const pushMossStone = (x: number, y: number, z: number, sx: number, sy: number, sz: number, seed: number) => {
      const geo = unitStone.clone()
      const p = geo.attributes.position
      const yaw = rand(seed) * Math.PI * 2
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i)
        const bump = 1 + .11 * Math.sin(vx * 6.5 + seed) * Math.cos(vz * 5.8 - seed * .7) + .06 * Math.sin(vy * 8.2 + seed * 1.3)
        // 底部微平以穩穩貼合錨座或谷地，頂面保持自然圓潤起伏。
        const flatY = vy < 0 ? vy * .76 : vy
        p.setXYZ(i, vx * bump, flatY * bump, vz * bump)
      }
      geo.computeVertexNormals()
      pos.set(x, y, z)
      euler.set(0, yaw, 0)
      quat.setFromEuler(euler)
      scl.set(sx, sy, sz)
      geo.applyMatrix4(mat4.compose(pos, quat, scl))
      mossStoneGeos.push(geo)
    }
    const pushHalo = (x: number, y: number, z: number, w: number, h: number, hex: number, rx = 0, ry = 0, rz = 0) => {
      const geo = unitPlane.clone()
      pos.set(x, y, z)
      euler.set(rx, ry, rz)
      quat.setFromEuler(euler)
      scl.set(w, h, 1)
      geo.applyMatrix4(mat4.compose(pos, quat, scl))
      const c = new Color(hex)
      const count = geo.attributes.position.count
      const colors = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        colors[i * 3] = c.r
        colors[i * 3 + 1] = c.g
        colors[i * 3 + 2] = c.b
      }
      geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
      haloGeos.push(geo)
    }
    const pushLanternDetails = (x: number, y: number, lz: number, sc: number, deckY?: number) => {
      // 暖光玻璃燈球（套用 lantern-warm-glass）
      const glass = unitSphere.clone()
      pos.set(x, y - 0.4 * sc, lz)
      quat.identity()
      scl.set(0.2 * sc, 0.26 * sc, 0.2 * sc)
      glass.applyMatrix4(mat4.compose(pos, quat, scl))
      lanternGlassGeos.push(glass)
      // 頂部鍛鐵掛環
      const ring = new TorusGeometry(0.036 * sc, 0.009 * sc, 6, 12)
      ring.translate(x, y - 0.17 * sc, lz)
      ironGeos.push(ring)
      // 上下細鍛鐵箍
      for (const dy of [-0.285, -0.515]) {
        const hoop = new TorusGeometry(0.105 * sc, 0.01 * sc, 6, 16)
        hoop.rotateX(Math.PI / 2)
        hoop.translate(x, y + dy * sc, lz)
        ironGeos.push(hoop)
      }
      // 4 根極細鍛鐵豎框環抱玻璃球
      for (let f = 0; f < 4; f++) {
        const a = (f / 4) * Math.PI * 2 + Math.PI / 4
        const bar = unitBox.clone()
        pos.set(x + Math.sin(a) * 0.106 * sc, y - 0.4 * sc, lz + Math.cos(a) * 0.106 * sc)
        euler.set(0, a, 0)
        quat.setFromEuler(euler)
        scl.set(0.016 * sc, 0.24 * sc, 0.016 * sc)
        bar.applyMatrix4(mat4.compose(pos, quat, scl))
        ironGeos.push(bar)
      }
      // 燈籠周圍精巧貼芯微暖暈（移除浮於橋面上方 7.2cm 的地面假黃圓片）
      const haloSize = 0.50 * sc
      pushHalo(x, y - 0.4 * sc, lz, haloSize, haloSize, 0xffd27a, 0, 0)
      pushHalo(x, y - 0.4 * sc, lz, haloSize, haloSize, 0xffd27a, 0, Math.PI / 2)
      void deckY
    }
    return {
      mats, haloMat, textures, add, parts,
      ropeGeos, vineGeos, grassGeos, mossStoneGeos, ironGeos, lanternGlassGeos, haloGeos,
      unitCyl, unitPlane, unitBox, unitSphere, unitStone,
      pushRopeSpan, pushRopeCollar, pushRopeTorus, pushVine, pushGrassTuft, pushMossStone, pushLanternDetails,
    }
  })() : null

  const ropeSpan: Span = (c, r, x0, y0, z0, x1, y1, z1) => {
    if (hero) hero.pushRopeSpan(r, x0, y0, z0, x1, y1, z1)
    else fallbackRopeSpan(c, r, x0, y0, z0, x1, y1, z1)
  }
  const ropeCollar = (x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0, rx = 0) => {
    if (hero) hero.pushRopeCollar(x, y, z, w, h, d, rz, ry, rx)
    else put('log', LASH, x, y, z, w, h, d, rz, ry, rx)
  }

  const vine = (x: number, y: number, z: number, n: number, seed: number, s = 1) => {
    if (hero) {
      hero.pushVine(x, y, z, n, seed, s)
      return
    }
    put('log', 0x2f5e3d, x, y - n * 0.11 * s, z, 0.028 * s, n * 0.22 * s, 0.028 * s)
    for (let k = 0; k < n; k++) { const sz = (0.21 - k * 0.018) * s; foliage('rock', pick(MOSS, seed + k * 3), x + Math.sin(k * 1.4 + seed) * 0.08 * s, y - k * 0.21 * s, z + Math.cos(k * 1.1 + seed) * 0.06 * s, sz, sz * 1.25, sz * 0.85, k + seed) }
  }
  const lantern = (x: number, y: number, z: number, armZ: number, sc = 1, deckY?: number) => {
    const lz = z + armZ
    if (armZ) timber('box', BARK, x, y, z + armZ / 2, 0.06 * sc, 0.06 * sc, Math.abs(armZ) + 0.06 * sc)
    ropeCollar(x, y - 0.11 * sc, lz, 0.024 * sc, 0.2 * sc, 0.024 * sc)
    metal('cone', BRASS, x, y - 0.24 * sc, lz, 0.29 * sc, 0.14 * sc, 0.29 * sc)
    if (hero) {
      hero.pushLanternDetails(x, y, lz, sc, deckY)
    } else {
      put('glow', 0xffdc7a, x, y - 0.4 * sc, lz, 0.2 * sc, 0.26 * sc, 0.2 * sc)
    }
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
        // 斜吊繩：加入微小自然角度偏心與粗細差異，並於護繩交點補上小麻繩纏繞結，打破機械複製。
        const j0 = (rand(i * 11 + s * 7 + 3) - 0.5) * 0.055
        const j1 = (rand(i * 17 + s * 5 + 9) - 0.5) * 0.048
        const j2 = (rand(i * 23 + s * 3 + 13) - 0.5) * 0.048
        const mx = (x + nx) / 2 + j0, my = (sy0 + sy1) / 2
        const ropeSlope = Math.atan2(sy1 - sy0, nx - x)
        const thickA = 0.024 + rand(i * 7 + s) * 0.005
        const thickB = 0.024 + rand(i * 9 - s) * 0.005
        ropeSpan(ROPE, thickA, mx, my + 0.74, z, x + 0.06 + j1, y + 0.02, z)
        ropeSpan(ROPE, thickB, mx, my + 0.74, z, nx - 0.06 + j2, ny + 0.02, z)
        ropeCollar(mx, my + 0.74, z, 0.088, 0.068, 0.088, Math.PI / 2 - ropeSlope)
        ropeCollar((mx + x + 0.06 + j1) * 0.5, my + 0.38, z, 0.064, 0.048, 0.064, Math.PI / 2 - ropeSlope)
        ropeCollar((mx + nx - 0.06 + j2) * 0.5, my + 0.38, z, 0.064, 0.048, 0.064, Math.PI / 2 - ropeSlope)
      }
    }
    if ((i % 6 === 0 && i !== 18 && i !== 30) || i === 32) {
      const end = i === 0 || i === 32
      timber('log', pick(AGED, i), x, y - 0.16, 0.35, 0.19, 1.62, 0.19, 0, 0, Math.PI / 2)
      for (const s of [-1, 1]) {
        const z = 0.35 + s * 0.58, r = end ? 0.21 : 0.145, h = end ? 1.24 : 1.08 + rand(i + s * 5) * 0.12
        wood('log', pick(AGED, i + s * 9), x, y + h / 2 - 0.28, z, r, h, r, end ? (i ? -0.04 : 0.04) : 0, 0, s * 0.04)
        for (const ly of [y - 0.04, y + 0.72]) ropeCollar(x, ly, z, r + 0.055, 0.08, r + 0.055, s * 0.16)
        capTop(x, y + h - 0.3, z, r)
        if (end && hero) hero.pushRopeTorus(r + 0.045, 0.038, x, y + 0.6, z, Math.PI / 2)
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
      if (hero) {
        hero.pushMossStone(ax - out * 0.3, ey + 0.29, az + s * 0.18, 0.44, 0.21, 0.38, Math.round(endX * 10) + s * 3)
        hero.pushGrassTuft(ax - out * 0.16, ey + 0.28, az + s * 0.34, 0.36, Math.round(endX * 13) + s * 7)
        hero.pushVine(ax + out * 0.34, ey + 0.1, az + s * 0.36, 3, Math.round(endX * 19) + s * 11, 0.85)
      } else {
        foliage('ball', pick(MOSS, Math.round(endX * 10) + s), ax - out * 0.3, ey + 0.3, az + s * 0.18, 0.4, 0.18, 0.34, s * 2)
      }
      ropeSpan(ROPE, 0.045, endX, ey + 0.78, 0.35 + s * 0.58, ax, ey + 0.3, az)
      ropeSpan(LASH, 0.034, endX, ey + 0.4, 0.35 + s * 0.58, ax, ey + 0.26, az)
      metal('log', BRASS, ax, ey + 0.32, az, 0.11, 0.1, 0.11)
    }
  }
  for (const [i, s] of [[0, 1], [12, -1], [24, -1], [32, -1]]) {
    const lx = (i - 18) * 0.26, ly = mainY(lx)
    lantern(lx, ly + (i === 0 || i === 32 ? 0.95 : 0.79), 0.35 + s * 0.58, s * 0.27, 1, ly)
  }
  // 主橋垂掛藤蔓：只掛板下外緣，不侵入步行面與護繩內側（草／苔排除區）。
  for (let k = 0; k < 8; k++) {
    const x = -2.35 + k * 0.67 + (rand(k + 41) - 0.5) * 0.16, s = k % 2 ? 1 : -1, z = 0.35 + s * 0.72
    vine(x, mainY(x) - 0.1, z, 4 + (k % 3), k * 7)
  }

  // ── 遠景樹冠步道（canopy）：加寬木板、雙層護繩、菇帽柱、支柱塔連下層 ──
  const len = Math.hypot(dx, dz), yaw = -Math.atan2(dz, dx), nx = -dz / len, nz = dx / len
  for (let k = 0; k <= 26; k++) {
    const t = k / 26, [bx, by, bz] = canopyPoint(t), tilt = Math.atan((-0.4 + 6 * (t - 0.5)) / len)
    plank('plank', pick(WOOD, k + 70), bx, by, bz, 0.31, 0.09, 1.46, tilt, yaw)
    if (k < 26 && k % 2 === 0) {
      const [rx, ry, rz] = canopyPoint((k + 2) / 26)
      for (const s of [-1, 1]) {
        // 左右梯口只斷開前側護繩，板下承重樑保持連續。
        if (s !== 1 || (k !== 4 && k !== 20)) {
          ropeSpan(ROPE, 0.048, bx + nx * s * 0.68, by + 0.58, bz + nz * s * 0.68, rx + nx * s * 0.68, ry + 0.58, rz + nz * s * 0.68)
          ropeSpan(LASH, 0.034, bx + nx * s * 0.68, by + 0.3, bz + nz * s * 0.68, rx + nx * s * 0.68, ry + 0.3, rz + nz * s * 0.68)
        }
        span(BARK, 0.11, bx + nx * s * 0.56, by - 0.1, bz + nz * s * 0.56, rx + nx * s * 0.56, ry - 0.1, rz + nz * s * 0.56)
      }
    }
    if (k % 4 === 0 || k === 6 || k === 22 || k === 26) {
      for (const s of k === 6 || k === 22 ? [1] : [-1, 1]) {
        const px = bx + nx * s * 0.68, pz = bz + nz * s * 0.68, tall = s === 1 && (k === 4 || k === 6)
        wood('log', AGED[0], px, by + (tall ? 0.56 : 0.24), pz, 0.11, tall ? 1.52 : 0.88, 0.11)
        ropeCollar(px, by + 0.56, pz, 0.15, 0.06, 0.15)
        if (tall) {
          ropeCollar(px, by + 1.05, pz, 0.15, 0.06, 0.15)
          ropeCollar(px, by + 1.24, pz, 0.14, 0.05, 0.14)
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
    const topX = cx - nx * 0.68, topZ = cz - nz * 0.68
    const botX = lx2 - nx * 0.76, botZ = lz2 - nz * 0.76
    span(AGED[1], 0.2, topX, cy - 0.08, topZ, botX, ly2 - 0.1, botZ)
    span(AGED[0], 0.12, cx + nx * 0.68, cy - 0.1, cz + nz * 0.68, (topX + botX) / 2, (cy + ly2) / 2, (topZ + botZ) / 2)
    ropeCollar(topX, cy - 0.22, topZ, 0.26, 0.09, 0.26)
    ropeCollar(botX, ly2 + 0.12, botZ, 0.26, 0.09, 0.26)
  }
  for (const k of [0, 1, 3, 4]) {
    const [vx, vy, vz] = canopyPoint(0.18 + k * 0.16), s = k % 2 ? 1 : -1
    vine(vx + nx * s * 0.64, vy - 0.14, vz + nz * s * 0.64, 3, k + 90, 0.9)
  }
  const [lx, ly, lz] = canopyPoint(0.54), [tx, ty, tz] = canopyPoint(0.8), lx0 = tx + nx * 0.68, lz0 = tz + nz * 0.68
  lantern(lx + nx * 0.68, ly + 0.62, lz + nz * 0.68, 0, 0.88)
  const [kx, ky, kz] = canopyPoint(22 / 26)
  lantern(kx + nx * 0.68, ky + 0.6, kz + nz * 0.68, 0, 0.78)
  // 右繩梯：橫橋抬高六階，繩梯下端仍接在原本的下層棧道（座標沿用）。
  const ladderBase = lowerPoint(.76)[1] + .025
  for (const s of [-1, 1]) ropeSpan(ROPE, 0.046, lx0 + dx / len * s * 0.28, ty + 0.5, lz0 + dz / len * s * 0.28, lx0 + dx / len * s * 0.28, ladderBase, lz0 + dz / len * s * 0.28)
  const [ax, , az] = canopyPoint(20 / 26), [bx2, , bz2] = canopyPoint(22 / 26)
  span(AGED[0], 0.06, ax + nx * 0.68, ty + 0.24, az + nz * 0.68, bx2 + nx * 0.68, ty + 0.24, bz2 + nz * 0.68)
  for (let r = 0; r < 20; r++) {
    const ry = ty + .24 - r * (ty + .10 - ladderBase) / 19
    plank('plank', pick(WOOD, r + 110), lx0, ry, lz0, 0.64, 0.065, 0.08, (rand(r + 120) - 0.5) * 0.06, yaw)
    if (r % 3 === 0) for (const s of [-1, 1]) ropeCollar(lx0 + dx / len * s * 0.28, ry, lz0 + dz / len * s * 0.28, 0.075, 0.055, 0.075)
  }
  // 左端森林繩梯：從橫橋 k=4..6 中央直連下層棧道，讓上下層構成雙向立體環路。
  const [tlx, tly, tlz] = canopyPoint(5 / 26), lxL = tlx + nx * 0.68, lzL = tlz + nz * 0.68
  const ladderBaseL = lowerPoint(0.232)[1] + 0.025
  const [alx, aly, alz] = canopyPoint(4 / 26), [blx, bly, blz] = canopyPoint(6 / 26)
  for (const s of [-1, 1]) ropeCollar(alx + nx * s * 0.68, aly + 0.3, alz + nz * s * 0.68, 0.14, 0.05, 0.14)
  lantern(alx + nx * 0.68, aly + 1.24, alz + nz * 0.68, 0.24, 0.8)
  for (const s of [-1, 1]) {
    const rx = lxL + dx / len * s * 0.28, rz = lzL + dz / len * s * 0.28
    const [px, py, pz] = s < 0 ? [alx + nx * 0.68, aly, alz + nz * 0.68] : [blx + nx * 0.68, bly, blz + nz * 0.68]
    ropeSpan(ROPE, 0.046, rx, tly + 1.05, rz, rx, ladderBaseL, rz)
    ropeCollar(rx, tly + 1.05, rz, 0.085, 0.055, 0.085)
    ropeSpan(LASH, 0.036, rx, tly + 1.05, rz, px, py + 1.05, pz)
    ropeCollar(rx, tly + 0.58, rz, 0.095, 0.065, 0.095)
    ropeSpan(LASH, 0.032, rx, tly + 0.58, rz, px, py + 0.56, pz)
  }
  span(AGED[0], 0.06, alx + nx * 0.68, tly + 0.24, alz + nz * 0.68, blx + nx * 0.68, tly + 0.24, blz + nz * 0.68)
  for (let r = 0; r < 22; r++) {
    const ry = tly + .24 - r * (tly + .10 - ladderBaseL) / 21
    plank('plank', pick(WOOD, r + 132), lxL, ry, lzL, 0.64, 0.065, 0.08, (rand(r + 142) - 0.5) * 0.06, yaw)
    if (r % 3 === 0) for (const s of [-1, 1]) ropeCollar(lxL + dx / len * s * 0.28, ry, lzL + dz / len * s * 0.28, 0.075, 0.055, 0.075)
  }

  // ── 下層棧道：圓木基座＋平木板面、雙層護繩（梯口留缺）、支柱落地谷底樹冠 ──
  const llen = Math.hypot(ldx, ldz), lyaw = -Math.atan2(ldz, ldx), lnx = -ldz / llen, lnz = ldx / llen
  for (let k = 0; k < 40; k++) {
    const t = k / 39, [px, py, pz] = lowerPoint(t), dia = 0.23 + rand(k + 140) * 0.045
    wood('log', pick(k % 5 === 0 ? WOOD : AGED, k + 150), px, py - 0.06 + (rand(k + 160) - 0.5) * 0.02, pz, dia, 1.68, dia, (rand(k + 180) - 0.5) * 0.05, lyaw, Math.PI / 2)
    plank('plank', pick(WOOD, k + 230), px, py + 0.1, pz, 0.21, 0.07, 1.58, 0, lyaw)
    if (k < 39 && k % 4 === 0) {
      const [qx, qy, qz] = lowerPoint(Math.min(1, (k + 4) / 39))
      for (const s of [-1, 1]) {
        span(BARK, 0.13, px + lnx * s * 0.64, py - 0.16, pz + lnz * s * 0.64, qx + lnx * s * 0.64, qy - 0.16, qz + lnz * s * 0.64)
        // 前側護繩在左右繩梯口（t≈0.23 / 0.82）留缺，其餘連續。
        const gap = s === 1 && (k === 8 || k === 32)
        if (!gap && k < 36) {
          ropeSpan(ROPE, 0.05, px + lnx * s * 0.76, py + 0.72, pz + lnz * s * 0.76, qx + lnx * s * 0.76, qy + 0.72, qz + lnz * s * 0.76)
          ropeSpan(LASH, 0.035, px + lnx * s * 0.76, py + 0.42, pz + lnz * s * 0.76, qx + lnx * s * 0.76, qy + 0.42, qz + lnz * s * 0.76)
        }
      }
    }
    if (k % 4 === 0) {
      for (const s of [-1, 1]) {
        const gapPost = s === 1 && (k === 8 || k === 12 || k === 32 || k === 36)
        const px2 = px + lnx * s * 0.76, pz2 = pz + lnz * s * 0.76
        wood('log', AGED[0], px2, py + 0.42, pz2, 0.11, 0.95, 0.11)
        ropeCollar(px2, py + 0.72, pz2, 0.15, 0.06, 0.15)
        if (!gapPost && k % 8 === 0) capTop(px2, py + 0.88, pz2, 0.1)
      }
    }
    if (k % 8 === 4) {
      // 圓潤微擾苔石＋柔邊草葉卡置於欄外板下，不侵入步行面。
      if (hero) {
        hero.pushMossStone(px - lnx * 0.94, py - 0.02, pz - lnz * 0.94, 0.4, 0.22, 0.36, k + 190)
        hero.pushGrassTuft(px - lnx * 0.92, py + 0.04, pz - lnz * 0.92, 0.34, k + 203)
      } else {
        foliage('ball', pick(MOSS, k + 190), px - lnx * 0.94, py - 0.02, pz - lnz * 0.94, 0.36, 0.2, 0.32, k + 3)
      }
      vine(px + lnx * 0.66, py - 0.08, pz + lnz * 0.66, 3 + (k % 3), k + 210, 0.85)
    }
  }
  // 下層支柱：成對立柱＋交叉斜撐，柱腳沒入谷底樹冠並以圓潤苔石＋草葉收尾。
  for (const t of [0.06, 0.3, 0.54, 0.78, 0.97]) {
    const [px, py, pz] = lowerPoint(t)
    for (const s of [-1, 1]) {
      const fx = px + lnx * s * 0.76, fz = pz + lnz * s * 0.76
      span(AGED[1], 0.19, fx, py - 0.12, fz, fx + lnx * s * 0.35, -8.2, fz + lnz * s * 0.35)
      if (hero) {
        hero.pushMossStone(fx + lnx * s * 0.35, -7.9, fz + lnz * s * 0.35, 0.95, 0.58, 0.9, Math.round(t * 100) + s)
        hero.pushGrassTuft(fx + lnx * s * 0.58, -7.75, fz + lnz * s * 0.58, 0.62, Math.round(t * 131) + s * 5)
      } else {
        foliage('ball', pick(MOSS, Math.round(t * 100) + s), fx + lnx * s * 0.35, -7.9, fz + lnz * s * 0.35, 0.9, 0.55, 0.85, t * 9 + s)
      }
    }
    span(BARK, 0.1, px - lnx * 0.76, py - 0.7, pz - lnz * 0.76, px + lnx * 0.87, -6.4, pz + lnz * 0.87)
    span(BARK, 0.1, px + lnx * 0.76, py - 0.7, pz + lnz * 0.76, px - lnx * 0.87, -6.4, pz - lnz * 0.87)
  }
  for (const s of [-1, 1]) {
    wood('log', AGED[0], lx0 + dx / len * s * 0.28, ladderBase + .08, lz0 + dz / len * s * 0.28, 0.11, 0.42, 0.11)
    ropeCollar(lx0 + dx / len * s * 0.28, ladderBase + .2, lz0 + dz / len * s * 0.28, 0.14, 0.07, 0.14)
    wood('log', AGED[0], lxL + dx / len * s * 0.28, ladderBaseL + .08, lzL + dz / len * s * 0.28, 0.11, 0.42, 0.11)
    ropeCollar(lxL + dx / len * s * 0.28, ladderBaseL + .2, lzL + dz / len * s * 0.28, 0.14, 0.07, 0.14)
  }
  const postLx = lxL - dx / len * .4 - nx * 1.24, postLz = lzL - dz / len * .4 - nz * 1.24
  wood('log', AGED[0], postLx, ladderBaseL + 0.34, postLz, 0.085, 0.88, 0.085)
  ropeCollar(postLx, ladderBaseL + 0.7, postLz, 0.115, 0.05, 0.115)
  lantern(postLx, ladderBaseL + 0.74, postLz, -0.12, 0.72)
  // 下層兩端圓木平台：木板面、欄柱、斜撐接回巨樹。
  const guard = (x: number, y: number, z: number, x2: number, y2: number, z2: number) => {
    wood('log', AGED[0], x, y + .3, z, .105, .78, .105)
    ropeSpan(ROPE, .045, x, y + .6, z, x2, y2 + .6, z2)
    ropeSpan(LASH, .033, x, y + .3, z, x2, y2 + .3, z2)
  }
  for (const { h, x, z, ux, uz, start, end, y0, y1 } of DISTANT_HOUSE_BRIDGES) {
    const count = Math.ceil((end - start) / .22), step = (end - start) / count
    const tilt = Math.atan2(y1 - y0, end - start)
    for (let i = 0; i < count; i++) {
      const d = start + (i + .5) * step
      plank('plank', WOOD[i % WOOD.length], x + ux * d, y0 + (y1 - y0) * (i + .5) / count - .045,
        z + uz * d, step / Math.cos(tilt), .09, 1.15, tilt, -Math.atan2(uz, ux))
    }
    for (const side of [-1, 1]) {
      const ax = x + ux * start - uz * side * .53, az = z + uz * start + ux * side * .53
      const bx = x + ux * end - uz * side * .53, bz = z + uz * end + ux * side * .53
      span(BARK, .12, ax, y0 - .12, az, bx, y1 - .12, bz)
      guard(ax, y0, az, bx, y1, bz)
      if (h.id < 4) {
        const sign = h.id === 0 ? -side : side
        for (const dh of [.3, .6]) ropeSpan(ROPE, .04, x + nx * sign * .68, y0 + dh, z + nz * sign * .68, ax, y0 + dh, az)
      }
    }
    if (h.id < 4) continue
    wood('log', AGED[1], x, y0 - .18, z, 2.55, .26, 2.55)
    // log 的底半徑為 .5、頂半徑為 .46，翻面讓上緣符合標示直徑。
    plank('log', WOOD[2], x, y0 - .045, z, 2.55, .09, 2.55, 0, 0, Math.PI)
    for (const side of [-1, 1]) span(AGED[1], .18, x + side * .68, y0 - .2, z, x + side * .85, -7.6, z + .85)
    const main = Math.atan2(ldz, ldx) + (h.id === 4 ? 0 : Math.PI)
    // 末段護繩直接收在圓台開口兩端，避免穿過台面。
    const [ex, ey, ez] = lowerPoint(h.id === 4 ? 0 : 36 / 39)
    const turn = Math.PI * 2, offset = (Math.atan2(uz, ux) - main + turn) % turn
    const gap = Math.asin(.76 / 1.2), entry = Math.atan2(.53, start)
    for (const side of [-1, 1]) {
      const edge = h.id === 4 ? side : -side
      for (const dh of [.3, .6]) ropeSpan(ROPE, .04,
        ex + lnx * edge * .76, ey + .12 + dh, ez + lnz * edge * .76,
        x + 1.2 * Math.cos(main + side * gap), y0 + dh, z + 1.2 * Math.sin(main + side * gap))
    }
    for (const [a, b] of [[gap, offset - entry], [offset + entry, turn - gap]]) {
      const n = Math.ceil((b - a) / .5)
      for (let i = 0; i < n; i++) {
        const t = main + a + (b - a) * i / n, u = t + (b - a) / n
        guard(x + 1.2 * Math.cos(t), y0, z + 1.2 * Math.sin(t), x + 1.2 * Math.cos(u), y0, z + 1.2 * Math.sin(u))
      }
      wood('log', AGED[0], x + 1.2 * Math.cos(main + b), y0 + .3, z + 1.2 * Math.sin(main + b), .105, .78, .105)
    }
  }
  if (hero && parent) {
    const mountMerged = (geos: BufferGeometry[], mat: Material, shadow: boolean, noAo = false, renderOrder = 0) => {
      if (!geos.length) return
      const merged = mergeGeometries(geos)
      geos.forEach(g => g.dispose())
      geos.length = 0
      if (!merged) return
      const mesh = new Mesh(merged, mat)
      mesh.castShadow = mesh.receiveShadow = shadow
      if (!shadow) mesh.userData.noShadow = true
      if (noAo) mesh.userData.noAo = true
      if (renderOrder) mesh.renderOrder = renderOrder
      parent.add(mesh)
      hero.parts.push(mesh)
    }
    mountMerged(hero.ropeGeos, hero.mats.rope, true)
    mountMerged(hero.vineGeos, hero.mats.vine, false)
    mountMerged(hero.grassGeos, hero.mats.grass, false)
    mountMerged(hero.mossStoneGeos, hero.mats.mossStone, true)
    mountMerged(hero.ironGeos, hero.mats.iron, true)
    mountMerged(hero.lanternGlassGeos, hero.mats.lanternGlass, false)
    mountMerged(hero.haloGeos, hero.haloMat, false, true, 4)
    hero.unitCyl.dispose()
    hero.unitPlane.dispose()
    hero.unitBox.dispose()
    hero.unitSphere.dispose()
    hero.unitStone.dispose()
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
  const dispose = () => {
    if (!hero) return
    for (const part of hero.parts) {
      part.removeFromParent()
      if (part instanceof InstancedMesh) part.dispose()
      part.geometry.dispose()
    }
    for (const tex of hero.textures) tex.dispose()
    for (const material of Object.values(hero.mats)) material.dispose()
    hero.haloMat.dispose()
  }
  const update = (t: number, night: number, dusk: number) => {
    if (!hero) return
    hero.haloMat.uniforms.uTime.value = t
    const warmth = Math.max(0, Math.min(1, Math.max(night, dusk * 0.75)))
    hero.haloMat.uniforms.uIntensity.value = 0.08 + 0.86 * warmth
  }
  return Object.assign(dispose, { update })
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
  const ropeSpan: Span = (_c, r, x0, y0, z0, x1, y1, z1) => details.rope(x0, y0, z0, x1, y1, z1, r)

  // 保留原有房屋順序，讓屋頂、地毯和書本配色不變。
  const [redWest, tealEast, tealWest, redEast] = WALKABLE_DISTANT_HOUSES
  const houses = [
    { ...redWest, roof: 'red', toward: -1 }, { ...tealEast, roof: 'teal', toward: -1 },
    { x: -7.5, y: 5.2, z: -3.2, r: .64, roof: 'blue', toward: -1 },
    { x: 3.55, y: 6.4, z: -7.4, r: .95, roof: 'orange', toward: 1 },
    { ...tealWest, roof: 'teal', toward: 1 }, { ...redEast, roof: 'red', toward: -1 },
  ] as const

  houses.forEach((house, hi) => {
    const { x, y, z, r, roof, toward } = house
    const open = 'doorA' in house
    const doorA = open ? house.doorA : .55
    const windows = open ? [-1, 0, 1].map(a => doorA + Math.PI + a) : [-1, 0, 1]
    wood('log', 0x714530, x, y - .16, z, 3.2 * r, .28, 3.2 * r)
    plank(open ? 'log' : 'plank', WOOD[hi % WOOD.length], x, y - .01, z, 3.0 * r, .08, 3.0 * r, 0, 0, open ? Math.PI : 0)
    let prevRail: [number, number, number] | null = null
    const segments = open ? 24 : 8
    const entry = Math.atan2(.53, 1.45 * r)
    for (let i = 0; i <= segments; i++) {
      const a = open ? doorA + entry + i * (2 * Math.PI - 2 * entry) / segments : -1.25 + i * (2.5 / 8)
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
      foliage('ball', pick(MOSS, hi * 13 + i * 3), x + 1.05 * r * Math.sin(a), floorY + .12, z + toward * .18 * r + 1.05 * r * Math.cos(a), .88 * r, .46 * r, .82 * r, a)
    }
    for (const a of [-2.2, -0.7, 0.7, 2.2]) {
      span(BARK, .11 * r + .03, x + 1.35 * r * Math.sin(a), y - .24, z + 1.35 * r * Math.cos(a),
        x + .32 * r * Math.sin(a), y - 1.55 * r, z + toward * .18 * r + .32 * r * Math.cos(a))
    }
    // 環牆依門向分段留真窗洞與門洞；玻璃後是室內，不畫假窗。
    for (let i = 0; i < 20; i++) {
      const a = (open ? doorA : 0) + i * Math.PI / 10, wx = x + .95 * r * Math.sin(a), wz = z + .95 * r * Math.cos(a)
      const nearWin = windows.some(w => Math.abs(Math.atan2(Math.sin(a - w), Math.cos(a - w))) < .3)
      const nearDoor = Math.abs(Math.atan2(Math.sin(a - doorA), Math.cos(a - doorA))) < (open ? .45 : .24)
      if (nearDoor) {
        plaster('box', 0xe8d3a8, wx, y + 1.52 * r, wz, .32 * r, .36 * r, .14 * r, 0, a)
        continue
      }
      if (!nearWin) { plaster('box', 0xe8d3a8, wx, y + .85 * r, wz, .32 * r, 1.7 * r, .14 * r, 0, a); continue }
      plaster('box', 0xe8d3a8, wx, y + .2 * r, wz, .32 * r, .4 * r, .14 * r, 0, a)
      plaster('box', 0xe8d3a8, wx, y + 1.47 * r, wz, .32 * r, .46 * r, .14 * r, 0, a)
    }
    // 室內：地板、生圖圓地毯（atlas-rug）、桌椅、書架、吊燈——透過真窗洞與玻璃看得見。
    plank(open ? 'log' : 'plank', 0xa86b42, x, y + .06 * r, z, 1.78 * r, .09 * r, 1.78 * r, 0, 0, open ? Math.PI : 0)
    details.distantRug(x, y + .13 * r, z + .18 * r, 1.05 * r, .035 * r, hi * .7)
    const tanX = Math.cos(doorA), tanZ = -Math.sin(doorA)
    const radX = Math.sin(doorA), radZ = Math.cos(doorA)
    const tableX = x - .63 * r * tanX, tableZ = z - .63 * r * tanZ
    timber('box', 0x6d4a33, tableX, y + .34 * r, tableZ, .38 * r, .09 * r, .5 * r, 0, doorA)
    timber('box', 0x543227, tableX, y + .17 * r, tableZ, .12 * r, .3 * r, .12 * r)
    timber('box', 0x543227, x + .72 * r * tanX, y + .55 * r, z + .72 * r * tanZ, .16 * r, r, .7 * r, 0, doorA)
    for (let b = 0; b < 4; b++) {
      const d = (b - 1.5) * .13
      put('box', [0xc23b2e, 0x3a6ea5, 0xe8b84b, 0x4f8a45][(b + hi) % 4],
        x + (.6 * tanX + d * radX) * r, y + .78 * r, z + (.6 * tanZ + d * radZ) * r, .1 * r, .34 * r, .09 * r, 0, doorA)
    }
    details.rope(x, y + 1.59 * r, z, x, y + 1.25 * r, z, .035 * r)
    put('glow', 0xffc257, x, y + 1.18 * r, z, .34 * r, .42 * r, .34 * r)
    // 門（重設計，與村落／林道同邏輯）：框柱＋門楣＋門檻與牆洞齊平封縫，單片生圖貼圖門扇（grove-door，真圓窗洞）
    // 鉸鏈在左、向外開啟；圓窗彎木環＋透明玻璃＋十字窗櫺，把手以門扇座標定位不懸空。
    const ddx = x + .95 * r * Math.sin(doorA), ddz = z + .95 * r * Math.cos(doorA)
    const jamb = open ? .405 : .26, leaf = open ? .34 : .19
    for (const sign of [-1, 1])
      timber('box', 0x563429, ddx + sign * jamb * r * tanX, y + .7 * r, ddz + sign * jamb * r * tanZ, .12 * r, 1.4 * r, .22 * r, 0, doorA)
    timber('box', 0x563429, ddx, y + 1.38 * r, ddz, (2 * jamb + .12) * r, .14 * r, .22 * r, 0, doorA)
    timber('box', 0x563429, ddx, y + .05 * r, ddz, (2 * jamb + .12) * r, .1 * r, .26 * r, 0, doorA)
    const ajar = open ? 1.45 : .5
    const hingeX = ddx - leaf * r * tanX, hingeZ = ddz - leaf * r * tanZ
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
    const [doorCX, doorCZ] = onDoor(leaf, 0)
    details.distantDoor(doorCX, y + .705 * r, doorCZ, doorA - ajar, 2 * leaf * r, 1.19 * r, .06 * r)
    // 圓窗彎木環、十字窗櫺、透明玻璃（對齊 doorSlab 真圓窗洞中心 y + .948 * r）。
    const winY = .948
    const [ringCX, ringCZ] = onDoor(leaf, .035)
    for (let i = 0; i < 10; i++) {
      const a0 = i * Math.PI / 5, a1 = (i + 1) * Math.PI / 5
      span(0x563429, .03 * r,
        ringCX + dirX * Math.cos(a0) * .115 * r, y + (winY + Math.sin(a0) * .118) * r, ringCZ + dirZ * Math.cos(a0) * .115 * r,
        ringCX + dirX * Math.cos(a1) * .115 * r, y + (winY + Math.sin(a1) * .118) * r, ringCZ + dirZ * Math.cos(a1) * .115 * r)
    }
    const [glassX, glassZ] = onDoor(leaf, 0)
    put('glass', 0xffffff, glassX, y + winY * r, glassZ, .22 * r, .22 * r, .015 * r, 0, doorA - ajar)
    slab(leaf, winY, .22, .022, 0x563429, 0, .02)
    slab(leaf, winY, .022, .22, 0x563429, 0, .02)
    // 鉸鏈鐵片＋軸柱；把手背板貼面、柄桿沿門面法線、圓鈕套住桿端。
    for (const hy of [.34, 1.12]) {
      const [hx, hz] = onDoor(.04, .04)
      metal('box', BRASS, hx, y + hy * r, hz, .08 * r, .06 * r, .02 * r, 0, doorA - ajar)
      timber('log', 0x563429, hingeX, y + hy * r, hingeZ, .04 * r, .14 * r, .04 * r)
    }
    const [plateX, plateZ] = onDoor(2 * leaf - .06, .04)
    metal('box', BRASS, plateX, y + .72 * r, plateZ, .06 * r, .16 * r, .02 * r, 0, doorA - ajar)
    const [stemX0, stemZ0] = onDoor(2 * leaf - .06, .03)
    const [stemX1, stemZ1] = onDoor(2 * leaf - .06, .1)
    metalSpan(BRASS, .032 * r, stemX0, y + .72 * r, stemZ0, stemX1, y + .72 * r, stemZ1)
    const [knobX, knobZ] = onDoor(2 * leaf - .06, .115)
    metal('ball', BRASS, knobX, y + .72 * r, knobZ, .085 * r, .085 * r, .085 * r)
    // 窗框、窗台花箱、透明玻璃、十字窗櫺。
    for (const a of windows) {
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
    details.distantDormer(x, y, z, r, -.35, roof)
    // The chimney intersects the dome and has a separate stone cap.
    stone('box', 0x8a97a3, x - .78 * r, y + 2.3 * r, z - .55 * r, .3 * r, .8 * r, .3 * r)
    stone('box', 0x60504a, x - .78*r, y + 2.7*r, z - .55*r, .4*r, .12*r, .4*r)
  })
  details.finish()
}
