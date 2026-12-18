import {
  BufferGeometry, Color, CylinderGeometry, DodecahedronGeometry, DoubleSide, ExtrudeGeometry,
  Float32BufferAttribute, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshStandardMaterial,
  Object3D, PlaneGeometry, Quaternion, ShaderMaterial, Shape, SphereGeometry,
  Vector2, Vector3, type Material,
} from 'three'
import { HENESYS_LANDINGS, henesysLoop } from './forestHenesysPaths'

type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }

export type MeadowTreeCanopy = {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly r: number
}

export type MeadowTree = {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly scale: number
  readonly canopies: readonly MeadowTreeCanopy[]
}

const STD_MAT_KEYS = new Set([
  'color', 'roughness', 'metalness', 'envMapIntensity', 'flatShading', 'vertexColors',
  'side', 'transparent', 'opacity', 'alphaTest', 'depthWrite', 'map', 'emissive',
  'emissiveIntensity', 'toneMapped',
])

/** 弓箭手村蜿蜒小河的水平河面高度（世界座標 Y）。 */
export const riverY = -4.75

const { PI, sin, cos, abs, max, hypot, floor } = Math
const TAU = PI * 2

const TERRAIN_W = 64
const Z_MIN = 1.5
const Z_MAX = 36.0
const NORTH_END = 5.5
const RIVER_Z_MIN = 2.5
const RIVER_Z_MAX = 35.5
const RIVER_BED_Y = -5.65
const NORTH_DIP_Y = -11.5

// 建築地板高度（世界座標）。V3 底座約下探 0.35 m，草坡抬到 pad 就會把石基埋進土裡。
type Building = { readonly name: string; readonly x: number; readonly z: number; readonly r: number; readonly pad: number }
const BUILDINGS: readonly Building[] = [
  { name: 'cabin', x: 0.0, z: 5.55, r: 4.6, pad: -1.82 },
  { name: 'clock', x: -5.6, z: 2.5, r: 1.9, pad: -1.55 },
  { name: 'park', x: -11.4, z: 10.6, r: 5.2, pad: -1.06 },
  { name: 'weaponShop', x: 9.8, z: 9.4, r: 3.2, pad: -1.15 },
  { name: 'windmill', x: -7.2, z: 20.6, r: 3.4, pad: 0.6 },
  { name: 'orange', x: 2.4, z: 20.8, r: 2.6, pad: 0.4 },
  { name: 'yellow', x: -16.8, z: 18.2, r: 2.6, pad: -0.2 },
  { name: 'blue', x: 15.2, z: 12.8, r: 2.6, pad: -0.2 },
  { name: 'halfTimber', x: 11.4, z: 19.6, r: 2.6, pad: 0.2 },
]

// 預留環村灰石橋走廊（以 9 座建築之間的主要連線近似），避免小樹種進橋面淨空帶。
const BRIDGE_CORRIDORS: readonly (readonly [number, number])[] = [
  [0, 1], [0, 2], [0, 3], [0, 5],
  [1, 2], [2, 6], [2, 4], [6, 4],
  [4, 5], [5, 8], [3, 7], [3, 8], [7, 8],
]

// 對應 forestScene.ts 南側外圍既有巨樹（back 旋轉 180° 後的世界 XZ），避免重疊樹幹。
const ANCIENT_TREES: readonly (readonly [number, number])[] = [
  [21, 7], [-20, 8], [23, 15], [-24, 14], [19, 25], [-24, 21], [22, 18],
  [15, 24], [-12, 29], [-16, 29], [8, 29], [26, 9], [-25, 8], [-26, 23],
]

// 邱比特公園世界變換（與 forestScene.ts / forestHenesysVista.ts 一致）。
const PARK_X = -11.4
const PARK_Y = -1.0
const PARK_Z = 10.6
const PARK_YAW = 2.303
const DRAIN_TILT = 0.14

// 河道中心線控制點 [z, x]：從西北邱比特公園前側蜿蜒流向東南遠山河谷口。
const RIVER_PTS: readonly (readonly [number, number])[] = [
  [1.0, -15.6],
  [4.0, -13.0],
  [9.0, -7.5],
  [14.0, -0.5],
  [19.0, 6.2],
  [26.0, 4.0],
  [35.0, 1.0],
  [38.0, -0.1],
]

// 預先計算非均勻節點的加權 Hermite 切線斜率，確保 C1 連續且無過衝震盪。
const RIVER_SLOPES: number[] = RIVER_PTS.map((_, i) => {
  if (i === 0) return (RIVER_PTS[1][1] - RIVER_PTS[0][1]) / (RIVER_PTS[1][0] - RIVER_PTS[0][0])
  const last = RIVER_PTS.length - 1
  if (i === last) return (RIVER_PTS[last][1] - RIVER_PTS[last - 1][1]) / (RIVER_PTS[last][0] - RIVER_PTS[last - 1][0])
  const s0 = (RIVER_PTS[i][1] - RIVER_PTS[i - 1][1]) / (RIVER_PTS[i][0] - RIVER_PTS[i - 1][0])
  const s1 = (RIVER_PTS[i + 1][1] - RIVER_PTS[i][1]) / (RIVER_PTS[i + 1][0] - RIVER_PTS[i][0])
  return 0.5 * (s0 + s1)
})

function smooth(x: number, a: number, b: number) {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

function riverSample(z: number): [number, number] {
  const last = RIVER_PTS.length - 1
  if (z <= RIVER_PTS[0][0]) return [RIVER_PTS[0][1] + RIVER_SLOPES[0] * (z - RIVER_PTS[0][0]), RIVER_SLOPES[0]]
  if (z >= RIVER_PTS[last][0]) return [RIVER_PTS[last][1] + RIVER_SLOPES[last] * (z - RIVER_PTS[last][0]), RIVER_SLOPES[last]]
  let i = 0
  while (i < last - 1 && z > RIVER_PTS[i + 1][0]) i++
  const [z0, x0] = RIVER_PTS[i]
  const [z1, x1] = RIVER_PTS[i + 1]
  const dz = z1 - z0
  const t = (z - z0) / dz
  const t2 = t * t
  const t3 = t2 * t
  const m0 = RIVER_SLOPES[i] * dz
  const m1 = RIVER_SLOPES[i + 1] * dz
  const x = (2 * t3 - 3 * t2 + 1) * x0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * x1 + (t3 - t2) * m1
  const dx = ((6 * t2 - 6 * t) * x0 + (3 * t2 - 4 * t + 1) * m0 + (-6 * t2 + 6 * t) * x1 + (3 * t2 - 2 * t) * m1) / dz
  return [x, dx]
}

/** 河道垂直半寬（約 2.25..3.4m），由上游往遠處河谷口緩緩展寬。 */
function riverHalfW(z: number) {
  return 2.38 + 0.78 * smooth(z, 4, 34) + 0.16 * sin(z * 0.37 + 0.8) + 0.08 * cos(z * 0.71)
}

/** 近似垂直於河道中心線的有號距離（負＝西岸、正＝東岸）與對應半寬。 */
function riverOffset(x: number, z: number): [number, number, number] {
  const [cx, dx] = riverSample(z)
  const sec = hypot(1, dx)
  return [(x - cx) / sec, riverHalfW(z), sec]
}

function landHeight(x: number, z: number) {
  const [sd, hw] = riverOffset(x, z)
  const dist = abs(sd)
  const roll = 0.28 * sin(x * 0.21 + z * 0.17 + 0.4)
    + 0.16 * cos(x * 0.34 - z * 0.26 - 0.9)
    + 0.07 * sin(x * 0.53 + z * 0.48)
  const outerX = smooth(abs(x), 18.8, 31.2)
  const outerZ = smooth(z, 24.8, 35.5)
  const outer = 1 - (1 - outerX) * (1 - outerZ)
  // 在遠處河道左右保留寬闊低凹河谷口，讓小河蜿蜒消逝在遠山霧色中。
  const valleyMask = smooth(dist, hw * 1.15, hw * 3.15)
  const hill = outer * valleyMask * (2.4 + 0.9 * (0.5 + 0.5 * sin(x * 0.18 - z * 0.22 + 0.7)))
  let h = -4.3 + roll + hill

  const bed = 1 - smooth(dist, hw * 0.22, hw * 1.18)
  const bedY = RIVER_BED_Y + 0.07 * sin(x * 0.7 + z * 0.5)
  return MathUtils.lerp(h, bedY, bed)
}

const PATH_DECK: readonly { x: number; y: number; z: number }[] = Array.from({ length: 281 }, (_, i) => {
  const [x, eye, z] = henesysLoop.pose(i / 280)
  return { x, y: eye - 1.4, z }
})

function nearestDeck(x: number, z: number) {
  let best = PATH_DECK[0]
  let bestD = Infinity
  for (let i = 0; i < PATH_DECK.length; i++) {
    const p = PATH_DECK[i]
    const d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < bestD) {
      bestD = d
      best = p
    }
  }
  return { y: best.y, dist: Math.sqrt(bestD) }
}

/** 建物、石橋橋面、圓台都把草坡抬到石材底面，重疊時取較高的那一層。 */
function liftGround(x: number, z: number, base: number) {
  let h = base
  const consider = (top: number, w: number) => {
    if (w > 0) h = Math.max(h, MathUtils.lerp(base, top, w))
  }
  for (const b of BUILDINGS) {
    const d = hypot(x - b.x, z - b.z)
    const reach = b.r + 2.4
    if (d >= reach) continue
    consider(b.pad, 1 - smooth(d, b.r * 0.94, reach))
  }
  const deck = nearestDeck(x, z)
  consider(deck.y - 0.08, 1 - smooth(deck.dist, 1.45, 3.8))
  for (const [lx, ly, lz, lr] of HENESYS_LANDINGS) {
    const d = hypot(x - lx, z - lz)
    const reach = lr + 1.7
    if (d >= reach) continue
    consider(ly - 0.06, 1 - smooth(d, lr * 0.9, reach))
  }
  return h
}

function terrainY(x: number, z: number) {
  const north = smooth(z, Z_MIN, NORTH_END)
  return liftGround(x, z, MathUtils.lerp(NORTH_DIP_Y, landHeight(x, z), north))
}

/** 採樣弓箭手村草地平原與河床的世界座標高度 Y（供草叢與野花貼地鋪設）。 */
export function sampleMeadowY(x: number, z: number): number {
  return terrainY(x, z)
}

function riverSurfaceY(z: number) {
  return MathUtils.lerp(NORTH_DIP_Y, riverY, smooth(z, Z_MIN, NORTH_END))
}

function segDist2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const vx = bx - ax
  const vz = bz - az
  const len2 = vx * vx + vz * vz
  const t = len2 > 1e-6 ? MathUtils.clamp(((px - ax) * vx + (pz - az) * vz) / len2, 0, 1) : 0
  return hypot(px - (ax + vx * t), pz - (az + vz * t))
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function parkToWorld(lx: number, ly: number, lz: number): Vector3 {
  const c = cos(PARK_YAW)
  const s = sin(PARK_YAW)
  return new Vector3(PARK_X + lx * c + lz * s, PARK_Y + ly, PARK_Z - lx * s + lz * c)
}

type DrainSpec = { top: Vector3; splash: Vector2; bottom: Vector3 }

/** 依 forestHenesysVista.ts 石牆小水管參數計算兩條接續水絲端點與河面落點。 */
function computeCupidDrains(): [DrainSpec, DrainSpec] {
  const cosT = cos(DRAIN_TILT)
  const sinT = sin(DRAIN_TILT)
  const make = (side: -1 | 1): DrainSpec => {
    const oy = side * 0.5
    const co = cos(oy)
    const so = sin(oy)
    const toPark = (ly: number, lz: number): [number, number, number] => [
      side * 2.15 + lz * so,
      -0.94 + ly,
      2.73 + lz * co,
    ]
    // 原水絲中心在 outlet 局部 (0, -0.872, 0.269)、長 1.77，下端約在世界 y = -3.688。
    const endY = -0.872 - 0.885 * cosT
    const endZ = 0.269 + 0.885 * sinT
    const endWorldY = PARK_Y - 0.94 + endY
    const dropDist = (endWorldY - riverY) / cosT
    const top = parkToWorld(...toPark(endY + 0.14 * cosT, endZ - 0.14 * sinT))
    const hit = parkToWorld(...toPark(endY - dropDist * cosT, endZ + dropDist * sinT))
    const bottom = parkToWorld(...toPark(endY - (dropDist + 0.08) * cosT, endZ + (dropDist + 0.08) * sinT))
    return { top, splash: new Vector2(hit.x, hit.z), bottom }
  }
  return [make(1), make(-1)]
}

function buildTerrainGeometry() {
  const geo = new PlaneGeometry(TERRAIN_W, Z_MAX - Z_MIN, 110, 78)
  geo.rotateX(-PI / 2)
  geo.translate(0, 0, (Z_MIN + Z_MAX) * 0.5)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const sand = new Color(0xb89d72)
  const shore = new Color(0xc7bfa8)
  const sprout = new Color(0x8cc85a)
  const meadow = new Color(0x6fb34a)
  const outerGreen = new Color(0x4e8f3e)
  const northMoss = new Color(0x285b42)
  const c = new Color()

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const y = terrainY(x, z)
    pos.setY(i, y)

    const outer = 1 - (1 - smooth(abs(x), 18.0, 30.5)) * (1 - smooth(z, 24.0, 35.0))
    if (y < -5.05) {
      c.copy(sand)
    } else if (y < -4.52) {
      c.copy(sand).lerp(shore, smooth(y, -5.05, -4.52))
    } else if (y < -4.16) {
      c.copy(shore).lerp(sprout, smooth(y, -4.52, -4.16))
    } else {
      c.copy(sprout).lerp(meadow, smooth(y, -4.16, -3.55))
    }
    const hillTint = max(outer * 0.88, smooth(y, -3.4, -1.6) * 0.82)
    c.lerp(outerGreen, hillTint)
    // 北緣埋入魔法森林林冠的斜坡微調為柔和深綠，消除邊界反差。
    c.lerp(northMoss, (1 - smooth(z, 1.5, 4.2)) * 0.72)

    const grain = 1 + 0.035 * sin(x * 1.9 + z * 2.7) * cos(x * 1.1 - z * 1.6)
    colors[i * 3] = c.r * grain
    colors[i * 3 + 1] = c.g * grain
    colors[i * 3 + 2] = c.b * grain
  }
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

function buildRiverGeometry() {
  const segZ = 96
  const segU = 14
  const cols = segU + 1
  const count = (segZ + 1) * cols
  const pos = new Float32Array(count * 3)
  const uv = new Float32Array(count * 2)
  const depthAttr = new Float32Array(count)
  const indices: number[] = []
  let arc = 0
  let prevX = riverSample(RIVER_Z_MIN)[0]
  let prevZ = RIVER_Z_MIN

  for (let j = 0; j <= segZ; j++) {
    const tz = j / segZ
    const z = MathUtils.lerp(RIVER_Z_MIN, RIVER_Z_MAX, tz)
    const [cx, dx] = riverSample(z)
    if (j > 0) arc += hypot(cx - prevX, z - prevZ)
    prevX = cx
    prevZ = z
    const sec = hypot(1, dx)
    const hw = riverHalfW(z)
    const halfSpanX = (hw + 0.72) * sec
    const y = riverSurfaceY(z)

    for (let i = 0; i <= segU; i++) {
      const u = i / segU
      const x = cx + (u * 2 - 1) * halfSpanX
      const idx = j * cols + i
      pos[idx * 3] = x
      pos[idx * 3 + 1] = y
      pos[idx * 3 + 2] = z
      uv[idx * 2] = u
      uv[idx * 2 + 1] = arc
      depthAttr[idx] = y - terrainY(x, z)
    }
  }
  for (let j = 0; j < segZ; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * cols + i
      const b = a + 1
      const c = a + cols
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  const geo = new BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('aDepth', new Float32BufferAttribute(depthAttr, 1))
  geo.computeVertexNormals()
  return geo
}

function buildTricklesGeometry(drains: readonly [DrainSpec, DrainSpec]) {
  const seg = 8
  const proto = new CylinderGeometry(0.036, 0.025, 1, seg, 1, true)
  const pos: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const up = new Vector3(0, 1, 0)
  const dir = new Vector3()
  const mid = new Vector3()
  const q = new Quaternion()
  const v = new Vector3()

  for (const d of drains) {
    dir.subVectors(d.top, d.bottom)
    const len = dir.length()
    q.setFromUnitVectors(up, dir.normalize())
    mid.addVectors(d.top, d.bottom).multiplyScalar(0.5)
    const offset = pos.length / 3
    const p = proto.attributes.position
    const st = proto.attributes.uv
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      v.y *= len
      v.applyQuaternion(q).add(mid)
      pos.push(v.x, v.y, v.z)
      uvs.push(st.getX(i), st.getY(i))
    }
    if (proto.index) for (const idx of proto.index.array) indices.push(offset + idx)
  }
  proto.dispose()
  const geo = new BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  return geo
}

function buildLilyPadGeometry() {
  const shape = new Shape()
  const notch = 0.28
  shape.moveTo(0, 0)
  shape.absarc(0, 0, 1, notch, TAU - notch, false)
  shape.closePath()
  const geo = new ExtrudeGeometry(shape, { depth: 0.032, bevelEnabled: false, curveSegments: 14 })
  geo.rotateX(-PI / 2)
  geo.translate(0, -0.006, 0)
  geo.computeVertexNormals()
  return geo
}

function mergePetalCluster(rings: readonly (readonly [number, number, number, number, number, number, number])[]) {
  const proto = new SphereGeometry(1, 6, 4)
  const pos: number[] = []
  const indices: number[] = []
  const m = new Matrix4()
  const v = new Vector3()
  const q = new Quaternion()
  const qt = new Quaternion()
  const axisY = new Vector3(0, 1, 0)
  const axisX = new Vector3(1, 0, 0)
  const sc = new Vector3()
  const p = new Vector3()
  for (const [count, radius, y, tilt, sx, sy, sz] of rings) {
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count + (rings.length > 1 && count % 2 === 1 ? PI / count : 0)
      p.set(sin(a) * radius, y, cos(a) * radius)
      q.setFromAxisAngle(axisY, a).multiply(qt.setFromAxisAngle(axisX, tilt))
      sc.set(sx, sy, sz)
      m.compose(p, q, sc)
      const offset = pos.length / 3
      const attr = proto.attributes.position
      for (let k = 0; k < attr.count; k++) {
        v.fromBufferAttribute(attr, k).applyMatrix4(m)
        pos.push(v.x, v.y, v.z)
      }
      if (proto.index) for (const idx of proto.index.array) indices.push(offset + idx)
    }
  }
  proto.dispose()
  const geo = new BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.computeVertexNormals()
  return geo
}

function softenPolyhedronNormals(geo: BufferGeometry, radialBlend: number): BufferGeometry {
  geo.computeVertexNormals()
  const pos = geo.attributes.position
  const nor = geo.attributes.normal
  const v = new Vector3()
  const n = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize()
    n.fromBufferAttribute(nor, i).lerp(v, radialBlend).normalize()
    nor.setXYZ(i, n.x, n.y, n.z)
  }
  nor.needsUpdate = true
  return geo
}

function patchMeadowTerrainMaterial(mat: MeshStandardMaterial) {
  if (mat.userData.__henesysMeadowPatched) return
  mat.userData.__henesysMeadowPatched = true
  const prevCompile = mat.onBeforeCompile
  const prevCacheKey = mat.customProgramCacheKey !== MeshStandardMaterial.prototype.customProgramCacheKey
    ? mat.customProgramCacheKey.bind(mat)
    : null
  mat.customProgramCacheKey = () => {
    const prevKey = prevCacheKey ? prevCacheKey() : ''
    return prevKey ? `${prevKey}:meadow-dual` : 'standard:meadow-dual'
  }
  mat.onBeforeCompile = (shader: { vertexShader: string; fragmentShader: string }, renderer: unknown) => {
    if (typeof prevCompile === 'function') prevCompile.call(mat, shader, renderer)
    if (!shader.vertexShader.includes('vMeadowWorldPos')) {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vMeadowWorldPos;`,
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
vMeadowWorldPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;`,
        )
    }
    if (!shader.fragmentShader.includes('vMeadowWorldPos')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
varying vec3 vMeadowWorldPos;
float meadowHash21( vec2 p ) {
  vec3 q = fract( p.xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
  q += dot( q, q.yzx + 33.33 );
  return fract( ( q.x + q.y ) * q.z );
}
float meadowNoise2D( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix(
    mix( meadowHash21( i ), meadowHash21( i + vec2( 1.0, 0.0 ) ), f.x ),
    mix( meadowHash21( i + vec2( 0.0, 1.0 ) ), meadowHash21( i + vec2( 1.0, 1.0 ) ), f.x ),
    f.y
  );
}`,
      )
      // 主頻 0.42 + 旋轉 37° 次頻 0.17 混合，消除高空 southView 遠看重複條紋。
      const dualSetup = `
mat2 meadowRot37 = mat2( 0.7986355, -0.6018150, 0.6018150, 0.7986355 );
vec2 meadowUvMain = vMeadowWorldPos.xz * 0.42;
vec2 meadowUvSub = ( meadowRot37 * vMeadowWorldPos.xz ) * 0.17;
float meadowFarMix = smoothstep( 10.0, 32.0, length( vViewPosition ) );
float meadowGrassMask = smoothstep( -4.82, -4.55, vMeadowWorldPos.y );
float meadowDual = mix( meadowNoise2D( meadowUvMain * 2.0 ), meadowNoise2D( meadowUvSub * 2.0 ), 0.38 + 0.44 * meadowFarMix );
`
      if (shader.fragmentShader.includes('#include <map_fragment>')) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `${dualSetup}
#ifdef USE_MAP
  vec3 meadowTexMain = texture2D( map, meadowUvMain ).rgb;
  vec3 meadowTexSub = texture2D( map, meadowUvSub ).rgb;
  vec3 meadowTex = mix( meadowTexMain, meadowTexSub, 0.38 + 0.44 * meadowFarMix );
  float meadowAvg = max( dot( meadowTex, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.25 );
  vec3 meadowMod = mix( vec3( 1.0 ), clamp( meadowTex / meadowAvg, 0.72, 1.28 ), 0.36 * meadowGrassMask );
  diffuseColor.rgb *= meadowMod;
#endif`,
        )
      }
      if (shader.fragmentShader.includes('diffuseColor.rgb *= mix( vec3( 1.0 ), triA, uTriAlbedoStrength );') && shader.fragmentShader.includes('meadowGrassMask')) {
        shader.fragmentShader = shader.fragmentShader.replace(
          'diffuseColor.rgb *= mix( vec3( 1.0 ), triA, uTriAlbedoStrength );',
          `vec3 meadowTriSubA = texture2D( uTriMap, meadowUvSub ).rgb;
  triA = mix( triA, mix( triA, meadowTriSubA, triW.y ), 0.38 + 0.44 * meadowFarMix );
  diffuseColor.rgb *= mix( vec3( 1.0 ), triA, uTriAlbedoStrength * meadowGrassMask );`,
        )
      }
      if (shader.fragmentShader.includes('vec3 tnY = texture2D( uTriNormal, triUvY ).xyz * 2.0 - 1.0;') && shader.fragmentShader.includes('meadowGrassMask')) {
        shader.fragmentShader = shader.fragmentShader.replace(
          'vec3 tnY = texture2D( uTriNormal, triUvY ).xyz * 2.0 - 1.0;',
          `vec3 tnY = texture2D( uTriNormal, triUvY ).xyz * 2.0 - 1.0;
  vec3 meadowTnYSub = texture2D( uTriNormal, meadowUvSub ).xyz * 2.0 - 1.0;
  meadowTnYSub.xy = mat2( 0.7986355, 0.6018150, -0.6018150, 0.7986355 ) * meadowTnYSub.xy;
  tnY = mix( tnY, meadowTnYSub, 0.38 + 0.44 * meadowFarMix );`,
        )
      }
      if (shader.fragmentShader.includes('#include <alphamap_fragment>')) {
        const hasSetup = shader.fragmentShader.includes('meadowGrassMask')
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <alphamap_fragment>',
          `${hasSetup ? '' : dualSetup}
float meadowBreakup = mix( 1.0, 0.925 + 0.15 * meadowDual, meadowGrassMask );
diffuseColor.rgb *= meadowBreakup;
#include <alphamap_fragment>`,
        )
      }
      if (shader.fragmentShader.includes('#include <metalnessmap_fragment>') && shader.fragmentShader.includes('meadowGrassMask')) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <metalnessmap_fragment>',
          `roughnessFactor = mix( 0.86, clamp( roughnessFactor + ( meadowDual - 0.5 ) * 0.08, 0.72, 0.98 ), meadowGrassMask );
#include <metalnessmap_fragment>`,
        )
      }
      const normalAnchor = shader.fragmentShader.includes('#include <clearcoat_normal_fragment_begin>')
        ? '#include <clearcoat_normal_fragment_begin>'
        : '#include <lights_physical_fragment>'
      if (shader.fragmentShader.includes(normalAnchor) && shader.fragmentShader.includes('meadowGrassMask')) {
        // 河床沙岸低處（y < -4.55）柔和衰減草地法線強度轉為細沙感，遠距亦略柔化防閃爍。
        shader.fragmentShader = shader.fragmentShader.replace(
          normalAnchor,
          `float meadowNormalKeep = mix( 0.28, mix( 1.0, 0.68, meadowFarMix ), meadowGrassMask );
normal = normalize( mix( nonPerturbedNormal, normal, meadowNormalKeep ) + vec3( 0.0, 0.0, 1e-6 ) );
${normalAnchor}`,
        )
      }
    }
  }
}

const RIVER_VERTEX = `
  attribute float aDepth;
  varying vec2 vUv;
  varying vec2 vWorldXZ;
  varying vec3 vWorldPos;
  varying float vDepth;
  varying float vWaterDepth;
  void main() {
    vUv = uv;
    vWaterDepth = aDepth;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldXZ = world.xz;
    vWorldPos = world.xyz;
    vec4 view = viewMatrix * world;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }`

const RIVER_FRAGMENT = `
  uniform float uTime, uNight, uDusk, uDread, uOvercast, uFogNear, uFogFar;
  uniform vec3 uShallow, uDeep, uNightShallow, uNightDeep, uDuskTint, uFogColor;
  uniform vec2 uRippleA, uRippleB;
  varying vec2 vUv;
  varying vec2 vWorldXZ;
  varying vec3 vWorldPos;
  varying float vDepth;
  varying float vWaterDepth;

  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float ripple(vec2 p, vec2 center, float seed) {
    float d = length(p - center);
    float acc = 0.0;
    for (int i = 0; i < 2; i++) {
      float ph = fract(uTime * 0.56 + seed + float(i) * 0.5);
      float r = 0.08 + ph * 1.18;
      float w = mix(0.045, 0.12, ph);
      float ring = 1.0 - smoothstep(0.0, w, abs(d - r));
      float fade = (1.0 - ph) * (1.0 - ph);
      acc += ring * fade * 0.9;
    }
    float core = (1.0 - smoothstep(0.02, 0.24, d)) * (0.68 + 0.32 * sin(uTime * 7.5 + seed * 12.0));
    return clamp(acc + core * 0.82, 0.0, 1.0);
  }

  void main() {
    float bankDist = abs(vUv.x - 0.5);
    float flow = vUv.y;
    float sway = sin(flow * 0.9 - uTime * 1.1) * 0.25;
    vec2 flowUv = vec2(vUv.x * 6.5 + sway, flow * 0.85 - uTime * 1.15);
    float n1 = noise(flowUv);
    float n2 = noise(vec2(vUv.x * 13.0 - sway * 1.4, flow * 1.65 - uTime * 1.85));
    float streak1 = smoothstep(0.58, 0.86, n1 * 0.65 + n2 * 0.35);
    float streak2 = smoothstep(0.66, 0.94, n2 * 0.72 + noise(vec2(vUv.x * 20.0, flow * 2.4 - uTime * 2.25)) * 0.28);
    float sparkle = pow(clamp(n1 * n2 * 1.75, 0.0, 1.0), 5.5) * smoothstep(0.45, 0.92, sin(flow * 5.2 + vUv.x * 29.0 - uTime * 4.2));

    float shallow = clamp((1.0 - smoothstep(0.04, 0.72, vWaterDepth)) * 0.82 + smoothstep(0.24, 0.44, bankDist) * 0.35, 0.0, 1.0);
    vec3 dayCol = mix(uDeep, uShallow, shallow);
    vec3 nightCol = mix(uNightDeep, uNightShallow, shallow);
    vec3 base = mix(dayCol, nightCol, uNight);
    base = mix(base, base * mix(vec3(1.0), uDuskTint, 0.42), uDusk * (1.0 - uNight));

    float foamNoise = noise(vec2(vUv.x * 11.0, flow * 1.9 - uTime * 0.85));
    float breath = 0.025 * sin(uTime * 1.4 + flow * 2.1);
    float depthFoam = (1.0 - smoothstep(0.0, 0.23, vWaterDepth - foamNoise * 0.09 - breath)) * smoothstep(-0.04, 0.04, vWaterDepth);
    float sideFoam = smoothstep(0.36, 0.445, bankDist + (foamNoise - 0.5) * 0.06 + breath * 0.5) * (1.0 - smoothstep(0.445, 0.495, bankDist));
    float foam = clamp(max(depthFoam, sideFoam * 0.65) * (0.55 + 0.45 * foamNoise), 0.0, 1.0);

    float rings = clamp(ripple(vWorldXZ, uRippleA, 0.0) + ripple(vWorldXZ, uRippleB, 0.37), 0.0, 1.0);
    // 線性空間光澤與泡沫色（避免接入 ACES + OutputPass 後夜間泡沫發白）。
    vec3 sheenCol = mix(vec3(0.92, 0.98, 1.0), vec3(0.46, 0.66, 0.94), uNight);
    sheenCol = mix(sheenCol, vec3(1.0, 0.75, 0.49), uDusk * (1.0 - uNight) * 0.65);

    // Schlick Fresnel 冷藍天光反射（隨 uOvercast / uDread 柔和衰減）。
    float n1x = noise(flowUv + vec2(0.08, 0.0)) - n1;
    float n1z = noise(flowUv + vec2(0.0, 0.08)) - n1;
    vec3 N = normalize(vec3(-n1x * 0.55 - (n2 - 0.5) * 0.04, 1.0, -n1z * 0.55));
    vec3 V = normalize(cameraPosition - vWorldPos + vec3(0.0, 0.0, 1e-6));
    float fresnel = 0.04 + 0.42 * pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 4.0);
    vec3 skyRefl = mix(vec3(0.42, 0.72, 0.98), vec3(0.10, 0.18, 0.36), uNight);
    skyRefl = mix(skyRefl, vec3(0.76, 0.48, 0.28), uDusk * (1.0 - uNight) * 0.45);
    float reflFade = (1.0 - 0.55 * uOvercast) * (1.0 - 0.78 * uDread);

    float glintAmt = mix(1.0, 0.42, uNight) * (1.0 - 0.35 * uDusk) * (1.0 - 0.65 * uDread);
    vec3 col = base;
    col = mix(col, skyRefl, clamp(fresnel * reflFade, 0.0, 0.52));
    col = mix(col, sheenCol, clamp(streak1 * 0.24 + streak2 * 0.16, 0.0, 0.42) * glintAmt);
    col += sheenCol * sparkle * mix(0.72, 0.40, uNight) * (1.0 - 0.5 * uOvercast) * (1.0 - 0.7 * uDread);
    vec3 foamCol = mix(vec3(0.92, 0.98, 1.0), vec3(0.40, 0.58, 0.82) * 0.72, uNight);
    col = mix(col, foamCol, clamp(foam * 0.72 + rings * 0.78, 0.0, 0.92));

    float light = 1.0 - 0.26 * uDusk * (1.0 - uNight) - 0.45 * uDread;
    col *= light;

    float endFade = smoothstep(2.9, 5.6, vWorldXZ.y) * (1.0 - smoothstep(32.0, 35.4, vWorldXZ.y));
    float shoreFade = smoothstep(-0.02, 0.16, vWaterDepth) * (1.0 - smoothstep(0.41, 0.50, bankDist));
    float alpha = clamp((mix(0.66, 0.88, smoothstep(0.1, 0.75, vWaterDepth)) + foam * 0.16 + rings * 0.18), 0.0, 0.94);
    alpha *= endFade * shoreFade;
    if (alpha < 0.005) discard;

    // 與內建材質一致：先做 tonemapping / colorspace，再將線性霧色轉至輸出色域後混霧（RT 下三者皆為 no-op）。
    float fogFactor = smoothstep(uFogNear, max(uFogNear + 0.001, uFogFar), vDepth);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uFogColor, 1.0)).rgb, fogFactor);
  }`

const TRICKLE_VERTEX = `
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }`

const TRICKLE_FRAGMENT = `
  uniform float uTime, uNight, uDusk, uDread, uFogNear, uFogFar;
  uniform vec3 uShallow, uFogColor;
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    float a = vUv.x * 6.2831853;
    float fall = vUv.y * 12.0 + uTime * 6.0;
    float wave = sin(9.0 * a + fall) * 0.45 + sin(15.0 * a - uTime * 2.4) * 0.55;
    float thread = smoothstep(0.62, 1.0, sin(36.0 * a + wave));
    float splash = 1.0 - smoothstep(0.0, 0.22, vUv.y - 0.04 * wave);
    float topJoin = 1.0 - smoothstep(0.84, 1.0, vUv.y);
    float white = clamp(thread * 0.85 + splash, 0.0, 1.0);
    vec3 foamCol = mix(vec3(0.94, 0.99, 1.0), vec3(0.46, 0.66, 0.94) * 0.72, uNight);
    float light = 1.0 - 0.32 * max(uNight, uDusk) - 0.45 * uDread;
    vec3 col = mix(uShallow, foamCol, white) * light;
    float fogFactor = smoothstep(uFogNear, max(uFogNear + 0.001, uFogFar), vDepth);
    float alpha = (0.20 + 0.50 * white) * topJoin;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uFogColor, 1.0)).rgb, fogFactor);
  }`

function clearOfBuildings(x: number, z: number, margin: number) {
  for (const b of BUILDINGS) if (hypot(x - b.x, z - b.z) < b.r + margin) return false
  return true
}

function clearOfCorridors(x: number, z: number, margin: number) {
  for (const [ia, ib] of BRIDGE_CORRIDORS) {
    const a = BUILDINGS[ia]
    const b = BUILDINGS[ib]
    if (segDist2D(x, z, a.x, a.z, b.x, b.z) < margin) return false
  }
  return true
}

function clearOfAncientTrees(x: number, z: number, margin: number) {
  for (const [tx, tz] of ANCIENT_TREES) if (hypot(x - tx, z - tz) < margin) return false
  return true
}

// 12 棵外圍與空曠緩丘上的陽光圓冠小樹（避開建築 +2.4m、河道 +2.2m、橋廊、既有巨樹與主視線）。
const TREE_CANDIDATES: readonly (readonly [number, number, number])[] = [
  [-18.8, 12.0, 3.1],
  [-19.8, 14.8, 2.7],
  [-22.2, 18.0, 3.3],
  [-20.4, 24.0, 3.5],
  [-14.0, 24.6, 3.0],
  [-7.8, 27.6, 3.4],
  [-2.8, 26.8, 2.8],
  [-4.2, 32.0, 3.2],
  [11.4, 26.8, 3.4],
  [17.8, 21.4, 3.0],
  [19.6, 13.6, 2.9],
  [17.4, 7.6, 2.7],
  [16.6, 29.8, 3.5],
  [23.6, 11.4, 3.1],
]

const MEADOW_PUFFS: readonly (readonly [number, number, number, number, number])[] = [
  [0.0, 0.72, 0.0, 0.34, 0.28],
  [0.2, 0.58, 0.14, 0.24, 0.22],
  [-0.21, 0.57, 0.12, 0.23, 0.21],
  [0.02, 0.59, -0.22, 0.24, 0.21],
]

type MeadowTreeSpec = {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly h: number
  readonly yaw: number
  readonly trunkR: number
  readonly tiltX: number
  readonly tiltZ: number
  readonly canopies: readonly {
    readonly x: number
    readonly y: number
    readonly z: number
    readonly sx: number
    readonly sy: number
    readonly sz: number
    readonly r: number
  }[]
}

const MEADOW_TREE_SPECS: readonly MeadowTreeSpec[] = (() => {
  const treeRng = mulberry32(20261219)
  const specs: MeadowTreeSpec[] = []
  for (const [x, z, h] of TREE_CANDIDATES) {
    if (specs.length >= 12) break
    const [sd, hw] = riverOffset(x, z)
    if (abs(sd) < hw + 2.2) continue
    if (!clearOfBuildings(x, z, 2.3)) continue
    if (!clearOfCorridors(x, z, 2.3)) continue
    if (!clearOfAncientTrees(x, z, 3.0)) continue
    const y = terrainY(x, z)
    const yaw = treeRng() * TAU
    const trunkR = 0.82 + treeRng() * 0.26
    const tiltX = (treeRng() - 0.5) * 0.06
    const tiltZ = (treeRng() - 0.5) * 0.06
    const cy = cos(yaw)
    const syYaw = sin(yaw)
    const canopies = MEADOW_PUFFS.map(([ox, oy, oz, rx, ry]) => {
      const sx = rx * h
      const sy = ry * h
      const sz = rx * h * (0.94 + treeRng() * 0.12)
      return {
        x: x + (ox * cy + oz * syYaw) * h,
        y: y + oy * h,
        z: z + (-ox * syYaw + oz * cy) * h,
        sx,
        sy,
        sz,
        r: (sx + sy + sz) / 3,
      }
    })
    specs.push({ x, y, z, h, yaw, trunkR, tiltX, tiltZ, canopies })
  }
  return specs
})()

/** 12 棵弓箭手村陽光小樹的中心與原始樹冠球座標（供植被升級模組包裹透光葉片）。 */
export const MEADOW_TREES: readonly MeadowTree[] = MEADOW_TREE_SPECS.map(t => ({
  x: t.x,
  y: t.y,
  z: t.z,
  scale: t.h,
  canopies: t.canopies.map(c => ({ x: c.x, y: c.y, z: c.z, r: c.r })),
}))

export function addHenesysRiver(
  parent: Object3D,
  pbr?: PbrLike,
  opts?: { shrinkTrees?: boolean },
): {
  update(t: number, night: boolean, dusk: number, dread: number, fogColor: Color, fogNear: number, fogFar: number, paused: boolean, overcast?: number): void
  dispose(): void
} {
  const shrinkTrees = opts?.shrinkTrees ?? false
  const root = new Group()
  root.name = 'Henesys River'
  const rng = mulberry32(20261218)
  const drains = computeCupidDrains()
  const ownedMaterials = new Set<Material>()

  // 僅釋放本檔自行建立的材質；pbr.create() 回傳的材質由 pbr 統一 dispose，避免 double-dispose。
  const createStd = (matOpts: Record<string, unknown>): MeshStandardMaterial => {
    if (pbr) return pbr.create(matOpts)
    const params: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(matOpts)) {
      if (STD_MAT_KEYS.has(key) && value !== undefined) params[key] = value
    }
    const mat = new MeshStandardMaterial(params)
    ownedMaterials.add(mat)
    return mat
  }

  const terrainGeo = buildTerrainGeometry()
  terrainGeo.computeVertexNormals()
  const terrainMat = createStd({
    kind: 'meadow-grass',
    vertexColors: true,
    flatShading: false,
    roughness: 0.90,
    metalness: 0.0,
    normalScale: 0.50,
    tileScale: 0.42,
    triplanar: true,
    albedoStrength: 0.36,
    envMapIntensity: 0.55,
  })
  patchMeadowTerrainMaterial(terrainMat)
  const terrain = new Mesh(terrainGeo, terrainMat)
  terrain.name = 'Henesys Meadow'
  terrain.receiveShadow = true
  terrain.castShadow = false
  root.add(terrain)

  const shared = {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uDusk: { value: 0 },
    uDread: { value: 0 },
    uOvercast: { value: 0 },
    uShallow: { value: new Color(0x7ee0fa) },
    uFogColor: { value: new Color() },
    uFogNear: { value: 13 },
    uFogFar: { value: 43 },
  }
  const waterGeo = buildRiverGeometry()
  const waterMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: RIVER_VERTEX,
    fragmentShader: RIVER_FRAGMENT,
    uniforms: {
      ...shared,
      uDeep: { value: new Color(0x2e9bd6) },
      uNightShallow: { value: new Color(0x225a82) },
      uNightDeep: { value: new Color(0x0f2d4f) },
      uDuskTint: { value: new Color(0xf4b68c) },
      uRippleA: { value: drains[0].splash.clone() },
      uRippleB: { value: drains[1].splash.clone() },
    },
  })
  ownedMaterials.add(waterMat)
  const water = new Mesh(waterGeo, waterMat)
  water.name = 'Henesys Stream'
  water.renderOrder = 1
  water.castShadow = false
  water.receiveShadow = false
  water.userData.noShadow = true
  water.userData.noAo = true
  root.add(water)

  const tricklesGeo = buildTricklesGeometry(drains)
  const tricklesMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: TRICKLE_VERTEX,
    fragmentShader: TRICKLE_FRAGMENT,
    uniforms: shared,
  })
  ownedMaterials.add(tricklesMat)
  const trickles = new Mesh(tricklesGeo, tricklesMat)
  trickles.name = 'Cupid Drain Extensions'
  trickles.renderOrder = 2
  trickles.castShadow = false
  trickles.receiveShadow = false
  trickles.userData.noShadow = true
  trickles.userData.noAo = true
  root.add(trickles)

  // 浮水荷葉與荷花會隨水起伏，嚴禁掛 world-space Triplanar 防紋理滑動。
  const propMat = createStd({
    kind: null,
    flatShading: false,
    roughness: 0.80,
    metalness: 0.0,
    envMapIntensity: 0.52,
    triplanar: false,
  })
  const dummy = new Object3D()
  const tint = new Color()
  const instanced: InstancedMesh[] = []

  const makeInstanced = (name: string, geo: BufferGeometry, count: number) => {
    const mesh = new InstancedMesh(geo, propMat, count)
    mesh.name = name
    mesh.receiveShadow = true
    mesh.castShadow = false
    instanced.push(mesh)
    root.add(mesh)
    return mesh
  }

  // 1. 河岸兩側鵝卵石與淺灰圓石（48 顆）
  const pebblePalette = [0xc9c3b6, 0xb5b7bc, 0xd4cfc2, 0xa2a7ae, 0xc2b8a3]
  const pebbleGeo = softenPolyhedronNormals(new DodecahedronGeometry(1, 1), 0.78)
  const pebbleSpots: [number, number, number, number, number, number][] = []
  for (let attempt = 0; attempt < 420 && pebbleSpots.length < 48; attempt++) {
    const z = MathUtils.lerp(5.8, 32.8, rng())
    const side = rng() < 0.5 ? -1 : 1
    const [cx, dx] = riverSample(z)
    const sec = hypot(1, dx)
    const hw = riverHalfW(z)
    const perp = side * (hw * 0.88 + 0.1 + rng() * 0.72)
    const x = cx + perp * sec
    if (abs(x) > 29.5 || !clearOfBuildings(x, z, 0.05)) continue
    if (hypot(x - drains[0].splash.x, z - drains[0].splash.y) < 1.1) continue
    if (hypot(x - drains[1].splash.x, z - drains[1].splash.y) < 1.1) continue
    const y = terrainY(x, z)
    if (y < riverY - 0.12 || y > riverY + 0.62) continue
    if (pebbleSpots.some(([px, pz]) => hypot(x - px, z - pz) < 0.45)) continue
    const sx = 0.14 + rng() * 0.22
    const sy = sx * (0.44 + rng() * 0.24)
    const sz = sx * (0.76 + rng() * 0.36)
    pebbleSpots.push([x, z, y + sy * 0.22, sx, sy, sz])
  }
  const pebbles = makeInstanced('River Pebbles', pebbleGeo, pebbleSpots.length)
  pebbleSpots.forEach(([x, z, y, sx, sy, sz], i) => {
    dummy.position.set(x, y, z)
    dummy.rotation.set((rng() - 0.5) * 0.28, rng() * TAU, (rng() - 0.5) * 0.28)
    dummy.scale.set(sx, sy, sz)
    dummy.updateMatrix()
    pebbles.setMatrixAt(i, dummy.matrix)
    tint.setHex(pebblePalette[floor(rng() * pebblePalette.length)])
    pebbles.setColorAt(i, tint)
  })

  // 2. 河面翠綠浮水荷葉（22 片）與 6 朵柔粉／雪白小荷花
  const padPalette = [0x4ca64c, 0x5eb852, 0x3f9142, 0x6dc25b]
  type PadSpot = { x: number; z: number; r: number; yaw: number; phase: number }
  const padSpots: PadSpot[] = []
  for (let attempt = 0; attempt < 500 && padSpots.length < 22; attempt++) {
    const z = MathUtils.lerp(6.4, 30.8, rng())
    const side = rng() < 0.5 ? -1 : 1
    const [cx, dx] = riverSample(z)
    const sec = hypot(1, dx)
    const hw = riverHalfW(z)
    const perp = side * hw * (0.2 + rng() * 0.48)
    const x = cx + perp * sec
    if (riverY - terrainY(x, z) < 0.28) continue
    if (hypot(x - drains[0].splash.x, z - drains[0].splash.y) < 1.55) continue
    if (hypot(x - drains[1].splash.x, z - drains[1].splash.y) < 1.55) continue
    if (padSpots.some(p => hypot(x - p.x, z - p.z) < 0.85)) continue
    padSpots.push({ x, z, r: 0.21 + rng() * 0.16, yaw: rng() * TAU, phase: rng() * TAU })
  }
  const padGeo = buildLilyPadGeometry()
  const lilyPads = makeInstanced('River Lily Pads', padGeo, padSpots.length)
  padSpots.forEach((p, i) => {
    tint.setHex(padPalette[i % padPalette.length])
    lilyPads.setColorAt(i, tint)
  })

  // 挑選 6 片間隔較開的較大荷葉放上小荷花
  const lotusPads: PadSpot[] = []
  const sortedPads = [...padSpots].sort((a, b) => b.r - a.r)
  for (const p of sortedPads) {
    if (lotusPads.length >= 6) break
    if (lotusPads.every(l => hypot(p.x - l.x, p.z - l.z) >= 2.2)) lotusPads.push(p)
  }
  const lotusPetalGeo = mergePetalCluster([
    [6, 0.11, 0.032, 0.92, 0.052, 0.095, 0.022],
    [5, 0.068, 0.058, 0.52, 0.042, 0.082, 0.02],
  ])
  const lotusCenterGeo = new SphereGeometry(0.048, 6, 4)
  const lotusPetals = makeInstanced('River Lotus Petals', lotusPetalGeo, lotusPads.length)
  const lotusCenters = makeInstanced('River Lotus Centers', lotusCenterGeo, lotusPads.length)
  const lotusPalette = [0xffb7d0, 0xfff8f2, 0xffcfe0, 0xffaac8, 0xfff5ec, 0xffc4da]
  lotusPads.forEach((_, i) => {
    tint.setHex(lotusPalette[i % lotusPalette.length])
    lotusPetals.setColorAt(i, tint)
    tint.setHex(0xffd24d)
    lotusCenters.setColorAt(i, tint)
  })

  // 3. 草地矮灌木球（28 球）與粉白／暖黃／淡紫小花（72 朵）
  const shrubPalette = [0x559e40, 0x6ab547, 0x4b8f3c, 0x7bc252]
  const shrubGeo = softenPolyhedronNormals(new DodecahedronGeometry(1, 1), 0.45)
  const shrubSpots: [number, number, number, number][] = []
  for (let attempt = 0; attempt < 500 && shrubSpots.length < 28; attempt++) {
    const x = (rng() * 2 - 1) * 26.5
    const z = MathUtils.lerp(6.0, 32.5, rng())
    const [sd, hw] = riverOffset(x, z)
    if (abs(sd) < hw + 1.05 || !clearOfBuildings(x, z, 0.25)) continue
    if (shrubSpots.some(([sx, sz]) => hypot(x - sx, z - sz) < 1.35)) continue
    const r = 0.24 + rng() * 0.24
    shrubSpots.push([x, z, terrainY(x, z), r])
  }
  const shrubs = makeInstanced('Meadow Shrubs', shrubGeo, shrubSpots.length)
  shrubSpots.forEach(([x, z, y, r], i) => {
    dummy.position.set(x, y + r * 0.42, z)
    dummy.rotation.set(0, rng() * TAU, 0)
    dummy.scale.set(r * (0.95 + rng() * 0.25), r * (0.68 + rng() * 0.2), r * (0.95 + rng() * 0.25))
    dummy.updateMatrix()
    shrubs.setMatrixAt(i, dummy.matrix)
    tint.setHex(shrubPalette[i % shrubPalette.length])
    shrubs.setColorAt(i, tint)
  })

  const flowerPalette = [0xffc2d6, 0xfff8ec, 0xffe066, 0xd7b8ff, 0xffd6e6, 0xfff0a6]
  const flowerSpots: [number, number, number, number][] = []
  for (let attempt = 0; attempt < 900 && flowerSpots.length < 72; attempt++) {
    let x: number
    let z: number
    if (rng() < 0.45 && shrubSpots.length > 0) {
      const anchor = shrubSpots[floor(rng() * shrubSpots.length)]
      const a = rng() * TAU
      const dist = anchor[3] + 0.25 + rng() * 1.15
      x = anchor[0] + cos(a) * dist
      z = anchor[1] + sin(a) * dist
    } else {
      x = (rng() * 2 - 1) * 26.0
      z = MathUtils.lerp(6.0, 32.0, rng())
    }
    if (abs(x) > 27.5 || z < 5.9 || z > 32.8) continue
    const [sd, hw] = riverOffset(x, z)
    if (abs(sd) < hw + 0.85 || !clearOfBuildings(x, z, 0.1)) continue
    if (flowerSpots.some(([fx, fz]) => hypot(x - fx, z - fz) < 0.36)) continue
    flowerSpots.push([x, z, terrainY(x, z), 0.78 + rng() * 0.45])
  }
  const flowerPetalGeo = mergePetalCluster([
    [5, 0.085, 0.055, 1.32, 0.052, 0.072, 0.024],
  ])
  const flowerCenterGeo = new SphereGeometry(0.044, 5, 4)
  const flowerPetals = makeInstanced('Meadow Flower Petals', flowerPetalGeo, flowerSpots.length)
  const flowerCenters = makeInstanced('Meadow Flower Centers', flowerCenterGeo, flowerSpots.length)
  flowerSpots.forEach(([x, z, y, sc], i) => {
    const yaw = rng() * TAU
    const tiltX = (rng() - 0.5) * 0.18
    const tiltZ = (rng() - 0.5) * 0.18
    dummy.position.set(x, y + 0.015, z)
    dummy.rotation.set(tiltX, yaw, tiltZ)
    dummy.scale.setScalar(sc)
    dummy.updateMatrix()
    flowerPetals.setMatrixAt(i, dummy.matrix)
    dummy.position.set(x, y + 0.068 * sc, z)
    dummy.scale.set(sc, sc * 0.7, sc)
    dummy.updateMatrix()
    flowerCenters.setMatrixAt(i, dummy.matrix)
    tint.setHex(flowerPalette[i % flowerPalette.length])
    flowerPetals.setColorAt(i, tint)
    tint.setHex(i % 3 === 2 ? 0xffa933 : 0xffd24d)
    flowerCenters.setColorAt(i, tint)
  })

  // 4. 12 棵弓箭手村陽光圓冠小樹（外圍與空曠緩丘，與匯出 MEADOW_TREES 完全同步）
  const trunkGeo = new CylinderGeometry(0.11, 0.21, 1, 7)
  trunkGeo.translate(0, 0.5, 0)
  const crownGeo = new SphereGeometry(1, 9, 7)
  const treeTrunks = makeInstanced('Meadow Tree Trunks', trunkGeo, MEADOW_TREE_SPECS.length)
  const treeCrowns = makeInstanced('Meadow Tree Crowns', crownGeo, MEADOW_TREE_SPECS.length * MEADOW_PUFFS.length)
  const barkPalette = [0x7c4e32, 0x6e432b, 0x8a5838]
  const leafPalette = [0x6cb844, 0x84c94b, 0x9bd654, 0x5ca63e, 0xa8dc5b]
  const crownScale = shrinkTrees ? 0.56 : 1
  MEADOW_TREE_SPECS.forEach((tree, i) => {
    dummy.position.set(tree.x, tree.y - 0.08, tree.z)
    dummy.rotation.set(tree.tiltX, tree.yaw, tree.tiltZ)
    dummy.scale.set(tree.trunkR, tree.h * 0.52, tree.trunkR)
    dummy.updateMatrix()
    treeTrunks.setMatrixAt(i, dummy.matrix)
    tint.setHex(barkPalette[i % barkPalette.length])
    treeTrunks.setColorAt(i, tint)

    tree.canopies.forEach((c, k) => {
      dummy.position.set(c.x, c.y, c.z)
      dummy.rotation.set(0, tree.yaw + k * 1.1, 0)
      dummy.scale.set(c.sx * crownScale, c.sy * crownScale, c.sz * crownScale)
      dummy.updateMatrix()
      treeCrowns.setMatrixAt(i * MEADOW_PUFFS.length + k, dummy.matrix)
      tint.setHex(leafPalette[(i + k) % leafPalette.length])
      if (shrinkTrees) tint.multiplyScalar(0.82)
      treeCrowns.setColorAt(i * MEADOW_PUFFS.length + k, tint)
    })
  })

  const updateFloaters = (time: number) => {
    for (let i = 0; i < padSpots.length; i++) {
      const p = padSpots[i]
      const bob = sin(time * 1.45 + p.phase) * 0.014
      const tilt = cos(time * 1.15 + p.phase * 1.3) * 0.032
      dummy.position.set(p.x, riverY + 0.016 + bob, p.z)
      dummy.rotation.set(tilt, p.yaw, -tilt * 0.7)
      dummy.scale.set(p.r, 1, p.r)
      dummy.updateMatrix()
      lilyPads.setMatrixAt(i, dummy.matrix)
    }
    lilyPads.instanceMatrix.needsUpdate = true

    for (let i = 0; i < lotusPads.length; i++) {
      const p = lotusPads[i]
      const bob = sin(time * 1.45 + p.phase) * 0.014
      const tilt = cos(time * 1.15 + p.phase * 1.3) * 0.032
      const sc = 0.85 + p.r * 0.65
      dummy.position.set(p.x, riverY + 0.034 + bob, p.z)
      dummy.rotation.set(tilt, p.yaw + 0.8, -tilt * 0.7)
      dummy.scale.setScalar(sc)
      dummy.updateMatrix()
      lotusPetals.setMatrixAt(i, dummy.matrix)
      dummy.position.set(p.x, riverY + 0.068 * sc + bob, p.z)
      dummy.scale.set(sc, sc * 0.75, sc)
      dummy.updateMatrix()
      lotusCenters.setMatrixAt(i, dummy.matrix)
    }
    lotusPetals.instanceMatrix.needsUpdate = true
    lotusCenters.instanceMatrix.needsUpdate = true
  }
  updateFloaters(0)

  for (const mesh of instanced) {
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }

  const geometries = new Set<BufferGeometry>([
    terrainGeo, waterGeo, tricklesGeo, pebbleGeo, padGeo, lotusPetalGeo, lotusCenterGeo,
    shrubGeo, flowerPetalGeo, flowerCenterGeo, trunkGeo, crownGeo,
  ])
  parent.add(root)

  let lastTime: number | null = null
  let animTime = 0

  return {
    update(t, night, dusk, dread, fogColor, fogNear, fogFar, paused, overcast = 0) {
      const dt = lastTime === null || paused ? 0 : MathUtils.clamp(t - lastTime, 0, 0.1)
      lastTime = t
      if (dt > 0) {
        animTime += dt
        shared.uTime.value = animTime
        updateFloaters(animTime)
      }
      shared.uNight.value = Number(night)
      shared.uDusk.value = dusk
      shared.uDread.value = dread
      shared.uOvercast.value = overcast
      // 保持線性空間霧色，待 shader 完成 tonemapping / colorspace 後再轉至輸出色域混霧。
      shared.uFogColor.value.copy(fogColor)
      shared.uFogNear.value = fogNear
      shared.uFogFar.value = fogFar
    },
    dispose() {
      root.removeFromParent()
      for (const mesh of instanced) mesh.dispose()
      for (const geo of geometries) geo.dispose()
      for (const mat of ownedMaterials) mat.dispose()
      instanced.length = 0
      geometries.clear()
      ownedMaterials.clear()
      root.clear()
    },
  }
}
