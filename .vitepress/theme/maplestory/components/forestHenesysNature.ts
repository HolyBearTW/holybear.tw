import {
  BufferGeometry, ClampToEdgeWrapping, Color, DoubleSide, Float32BufferAttribute,
  Group, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, Mesh,
  MeshStandardMaterial, Object3D, PlaneGeometry, ShaderMaterial, Shape, ShapeGeometry,
  SphereGeometry, SRGBColorSpace, TextureLoader, UniformsLib, UniformsUtils, Vector2,
  Vector3, type Texture,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import grassUrl from '../assets/pbr/grass-tuft.webp?url'
import flowerUrl from '../assets/pbr/flower-tuft.webp?url'
import leafUrl from '../assets/pbr/leaf-olive-spray.webp?url'
import canopyUrl from '../assets/pbr/leaf-canopy-huge.webp?url'
import ivyUrl from '../assets/pbr/ivy-wall-drape.webp?url'
import vineUrl from '../assets/pbr/hanging-vine.webp?url'
import sunflowerUrl from '../assets/pbr/sunflower-tuft.webp?url'
import fernGlowUrl from '../assets/pbr/forest-fern-glow.webp?url'
import { CUPID_PARK_FLOWER_BEDS, CUPID_PARK_TREE_ANCHORS } from './forestCupidPark'
import { HERO_HOUSE_CANOPY_ANCHORS } from './forestHeroMushroomHouse'
import {
  HENESYS_BRIDGES, HENESYS_BUILDINGS, HENESYS_RIVER_Y, HENESYS_TREES,
  isInBuildingFootprint, northWallZ, sampleHenesysGroundY, samplePathDist, sampleRiverInfo,
} from './forestHenesysWorld'

export type NatureTier = 'high' | 'mid' | 'low'

export interface HenesysNatureEnv {
  sunDir?: Vector3
  sunColor?: Color
  night?: number
  dusk?: number
  storm?: number
}

export interface HenesysNatureHandle {
  update(t: number, gust: number, paused: boolean, env?: HenesysNatureEnv): void
  setTier(tier: NatureTier): void
  dispose(): void
}

type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }

type InstanceRecord = {
  matrix: Matrix4
  color?: Color
  normal?: readonly [number, number, number]
}

const DEFAULT_SUN_DIR = new Vector3(5, 12, 5).normalize()
const DEFAULT_SUN_COLOR = new Color(0xfff2d8)
const WIND_DIR = new Vector2(0.84, 0.54).normalize()
const GRASS_Y_BASE = -0.045

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = seed + 0x6D2B79F5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

function card(origin: 'bottom' | 'top') {
  const geo = new PlaneGeometry(1, 1)
  geo.translate(0, origin === 'bottom' ? 0.5 : -0.5, 0)
  return geo
}

function crossedTuft() {
  const a = card('bottom')
  const b = a.clone()
  b.rotateY(Math.PI / 2)
  const geo = mergeGeometries([a, b])
  a.dispose()
  b.dispose()
  return geo ?? card('bottom')
}

// 60° 三翼星形微外張叢簇（12 頂點 / 6 三角形，單一 InstancedMesh 1 DC；埋土防斜坡露縫，UV 緊密裁切去上方透明留白）
function starTuft(vMax = 0.66, yBase = GRASS_Y_BASE, splay = 0.115) {
  const pos: number[] = []
  const nrm: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const topW = 0.56
  for (let k = 0; k < 3; k++) {
    const ang = k * (Math.PI * 2 / 3)
    const c = Math.cos(ang)
    const s = Math.sin(ang)
    const pushV = (lx: number, ly: number, lz: number, u: number, v: number) => {
      pos.push(lx * c + lz * s, ly, -lx * s + lz * c)
      nrm.push(0, 1, 0)
      uv.push(u, v)
    }
    const base = k * 4
    pushV(-0.5, yBase, 0, 0, 0)
    pushV(0.5, yBase, 0, 1, 0)
    pushV(topW, 1.0, splay, 1, vMax)
    pushV(-topW, 1.0, splay, 0, vMax)
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(nrm, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  return geo
}

// 5 頂點微拱葉片（4 三角形），從側面與仰角觀看具立體厚度，告別紙片感
function archedLeafCard(arch = 0.18) {
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute([
    -0.5, 0.0, 0.0,
    0.5, 0.0, 0.0,
    0.5, 1.0, 0.0,
    -0.5, 1.0, 0.0,
    0.0, 0.52, arch,
  ], 3))
  geo.setAttribute('uv', new Float32BufferAttribute([
    0.0, 0.0,
    1.0, 0.0,
    1.0, 1.0,
    0.0, 1.0,
    0.5, 0.52,
  ], 2))
  geo.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4])
  geo.computeVertexNormals()
  return geo
}

// 雙三角形微彎菱形（飄落花瓣／蒲公英絨毛／飛葉共用 1 DC 幾何）
function driftDiamondGeo() {
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute([
    0.0, -0.5, -0.04,
    -0.42, 0.04, 0.08,
    0.42, 0.04, 0.08,
    0.0, 0.5, -0.05,
  ], 3))
  geo.setAttribute('uv', new Float32BufferAttribute([
    0.5, 0.0,
    0.0, 0.52,
    1.0, 0.52,
    0.5, 1.0,
  ], 2))
  geo.setIndex([0, 2, 1, 1, 2, 3])
  geo.computeVertexNormals()
  return geo
}

// 5 頂點微拱 Soft-Billboard 葉雲幾何（中心朝相機微凸，相鄰葉團交界圓潤無平直切痕、360° 永不露 90° 紙片邊）
function crownBillboardGeo(arch = 0.09) {
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute([
    -0.5, -0.5, 0.0,
    0.5, -0.5, 0.0,
    0.5, 0.5, 0.0,
    -0.5, 0.5, 0.0,
    0.0, 0.0, arch,
  ], 3))
  geo.setAttribute('uv', new Float32BufferAttribute([
    0.0, 0.0,
    1.0, 0.0,
    1.0, 1.0,
    0.0, 1.0,
    0.5, 0.5,
  ], 2))
  geo.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4])
  geo.computeVertexNormals()
  return geo
}

interface TrunkGeomAcc {
  pos: number[]
  nrm: number[]
  uv: number[]
  col: number[]
  idx: number[]
}

interface TubeRingSpec {
  center: Vector3
  radius: number
  color: Color
  vCoord: number
  fluteAmp?: number
  fluteFreq?: number
  flutePhase?: number
  ovalRatio?: number
  ovalAngle?: number
}

// 平行傳輸標架有機 3D 管狀雕塑累加器（用於主幹、盤根板根與藏葉粗主枝，10–12 邊圓滑無扭轉、零縱向接縫面積加權法線）
function appendOrganicTube(
  acc: TrunkGeomAcc,
  rings: readonly TubeRingSpec[],
  radialSegs: number,
  opts?: { capEnd?: boolean; seedDir?: Vector3 },
) {
  if (rings.length < 2) return
  const baseV = acc.pos.length / 3
  const ringStride = radialSegs + 1
  const tangents: Vector3[] = []
  for (let i = 0; i < rings.length; i++) {
    const prev = rings[Math.max(0, i - 1)].center
    const next = rings[Math.min(rings.length - 1, i + 1)].center
    const t = new Vector3().subVectors(next, prev)
    if (t.lengthSq() < 1e-10) t.set(0, 1, 0)
    else t.normalize()
    tangents.push(t)
  }

  // 初始切線垂直基底 (uAxis, vAxis)，滿足右手系 uAxis × vAxis = tangent
  const t0 = tangents[0]
  const uAxis = new Vector3()
  if (opts?.seedDir && opts.seedDir.lengthSq() > 1e-8) {
    uAxis.copy(opts.seedDir).addScaledVector(t0, -opts.seedDir.dot(t0))
  }
  if (uAxis.lengthSq() < 1e-6) {
    const ref = Math.abs(t0.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)
    uAxis.crossVectors(ref, t0)
  }
  uAxis.normalize()
  const vAxis = new Vector3().crossVectors(t0, uAxis).normalize()

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r]
    const t = tangents[r]
    if (r > 0) {
      // 平行傳輸：將前一環 uAxis 投影回新切線垂直平面，避免主幹/分枝急轉扭結
      uAxis.addScaledVector(t, -uAxis.dot(t))
      if (uAxis.lengthSq() < 1e-8) {
        const ref = Math.abs(t.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)
        uAxis.crossVectors(ref, t)
      }
      uAxis.normalize()
      vAxis.crossVectors(t, uAxis).normalize()
    }
    const fAmp = ring.fluteAmp ?? 0
    const fFreq = ring.fluteFreq ?? 4
    const fPhase = ring.flutePhase ?? 0
    const oRatio = ring.ovalRatio ?? 0
    const oAng = ring.ovalAngle ?? 0

    for (let s = 0; s <= radialSegs; s++) {
      const uFrac = s / radialSegs
      const ang = uFrac * Math.PI * 2
      const cosA = Math.cos(ang)
      const sinA = Math.sin(ang)
      let rad = ring.radius
      if (fAmp !== 0) rad *= 1 + fAmp * Math.cos(ang * fFreq + fPhase)
      if (oRatio !== 0) rad *= 1 + oRatio * Math.cos((ang - oAng) * 2)
      const dx = uAxis.x * cosA + vAxis.x * sinA
      const dy = uAxis.y * cosA + vAxis.y * sinA
      const dz = uAxis.z * cosA + vAxis.z * sinA
      acc.pos.push(ring.center.x + dx * rad, ring.center.y + dy * rad, ring.center.z + dz * rad)
      acc.nrm.push(0, 0, 0)
      acc.uv.push(uFrac * 2.0, ring.vCoord)
      acc.col.push(ring.color.r, ring.color.g, ring.color.b)
    }
  }

  let tipVert = -1
  if (opts?.capEnd) {
    const lastRing = rings[rings.length - 1]
    const lastT = tangents[rings.length - 1]
    const tipOffset = lastRing.radius * 0.45
    tipVert = acc.pos.length / 3
    acc.pos.push(
      lastRing.center.x + lastT.x * tipOffset,
      lastRing.center.y + lastT.y * tipOffset,
      lastRing.center.z + lastT.z * tipOffset,
    )
    acc.nrm.push(0, 0, 0)
    acc.uv.push(1.0, lastRing.vCoord + 0.15)
    acc.col.push(lastRing.color.r, lastRing.color.g, lastRing.color.b)
  }

  const addTri = (ia: number, ib: number, ic: number) => {
    acc.idx.push(ia, ib, ic)
    const a3 = ia * 3
    const b3 = ib * 3
    const c3 = ic * 3
    const abx = acc.pos[b3] - acc.pos[a3]
    const aby = acc.pos[b3 + 1] - acc.pos[a3 + 1]
    const abz = acc.pos[b3 + 2] - acc.pos[a3 + 2]
    const acx = acc.pos[c3] - acc.pos[a3]
    const acy = acc.pos[c3 + 1] - acc.pos[a3 + 1]
    const acz = acc.pos[c3 + 2] - acc.pos[a3 + 2]
    const nx = aby * acz - abz * acy
    const ny = abz * acx - abx * acz
    const nz = abx * acy - aby * acx
    acc.nrm[a3] += nx; acc.nrm[a3 + 1] += ny; acc.nrm[a3 + 2] += nz
    acc.nrm[b3] += nx; acc.nrm[b3 + 1] += ny; acc.nrm[b3 + 2] += nz
    acc.nrm[c3] += nx; acc.nrm[c3 + 1] += ny; acc.nrm[c3 + 2] += nz
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const row0 = baseV + r * ringStride
    const row1 = row0 + ringStride
    for (let s = 0; s < radialSegs; s++) {
      const a = row0 + s
      const b = a + 1
      const c = row1 + s
      const d = c + 1
      addTri(a, b, c)
      addTri(b, d, c)
    }
  }
  if (tipVert >= 0) {
    const topRow = baseV + (rings.length - 1) * ringStride
    for (let s = 0; s < radialSegs; s++) {
      addTri(topRow + s, topRow + s + 1, tipVert)
    }
  }

  // 縫合每環首尾（s = 0 與 s = radialSegs）累積法線，確保 360° 圓滑無縱向明暗接縫
  for (let r = 0; r < rings.length; r++) {
    const i0 = (baseV + r * ringStride) * 3
    const i1 = (baseV + r * ringStride + radialSegs) * 3
    const nx = acc.nrm[i0] + acc.nrm[i1]
    const ny = acc.nrm[i0 + 1] + acc.nrm[i1 + 1]
    const nz = acc.nrm[i0 + 2] + acc.nrm[i1 + 2]
    acc.nrm[i0] = nx; acc.nrm[i0 + 1] = ny; acc.nrm[i0 + 2] = nz
    acc.nrm[i1] = nx; acc.nrm[i1 + 1] = ny; acc.nrm[i1 + 2] = nz
  }

  const endV = acc.pos.length / 3
  for (let v = baseV; v < endV; v++) {
    const v3 = v * 3
    const nl = Math.hypot(acc.nrm[v3], acc.nrm[v3 + 1], acc.nrm[v3 + 2])
    if (nl > 1e-8) {
      acc.nrm[v3] /= nl
      acc.nrm[v3 + 1] /= nl
      acc.nrm[v3 + 2] /= nl
    } else {
      acc.nrm[v3] = 0
      acc.nrm[v3 + 1] = 1
      acc.nrm[v3 + 2] = 0
    }
  }
}

// 計算地表坡度法線並與 +Y 做 75% +Y + 25% 地表法線融合，防止雙面交叉片條紋並自然接影
function sampleBlendedGroundNormal(x: number, z: number): readonly [number, number, number] {
  const eps = 0.35
  const hL = sampleHenesysGroundY(x - eps, z)
  const hR = sampleHenesysGroundY(x + eps, z)
  const hD = sampleHenesysGroundY(x, z - eps)
  const hU = sampleHenesysGroundY(x, z + eps)
  let gx = -(hR - hL) / (2 * eps)
  let gy = 1.0
  let gz = -(hU - hD) / (2 * eps)
  const gl = Math.hypot(gx, gy, gz) || 1
  gx /= gl; gy /= gl; gz /= gl
  let nx = gx * 0.25
  let ny = 0.75 + gy * 0.25
  let nz = gz * 0.25
  const nl = Math.hypot(nx, ny, nz) || 1
  nx /= nl; ny /= nl; nz /= nl
  return [nx, ny, nz]
}

function loadCard(
  url: string,
  mat: MeshStandardMaterial,
  textures: Set<Texture>,
  aniso: number,
  isDisposed: () => boolean,
  useAlphaToCoverage: () => boolean,
  onLoaded?: () => void,
) {
  if (typeof document === 'undefined') return
  mat.visible = false
  let loadedSync = false
  let cardTex: Texture | undefined
  cardTex = new TextureLoader().load(url, (loaded: Texture) => {
    if (isDisposed()) {
      if (loaded !== cardTex) loaded.dispose()
      return
    }
    loadedSync = true
    textures.add(loaded)
    loaded.colorSpace = SRGBColorSpace
    loaded.wrapS = ClampToEdgeWrapping
    loaded.wrapT = ClampToEdgeWrapping
    loaded.anisotropy = aniso
    mat.map = loaded
    mat.alphaToCoverage = useAlphaToCoverage()
    mat.visible = true
    mat.needsUpdate = true
    onLoaded?.()
  })
  if (isDisposed()) {
    if (!loadedSync) cardTex.dispose()
    return
  }
  if (!loadedSync) textures.add(cardTex)
}

interface WindUniforms {
  uWind: { value: number }
  uGust: { value: number }
  uWindDir: { value: Vector2 }
  uSunDir: { value: Vector3 }
  uSunColor: { value: Color }
  uNight: { value: number }
  uDusk: { value: number }
  uStorm: { value: number }
}

interface WindifyOptions {
  amp: number
  mode: 'grass' | 'flower' | 'canopy' | 'plain'
  normalMode: 'inst' | 'up'
  yBase?: number
  yTop?: number
  invertH?: boolean
}

function windify(mat: MeshStandardMaterial, uniforms: WindUniforms, opts: WindifyOptions) {
  const { amp, mode, normalMode, yBase = 0, yTop = 1.0, invertH = false } = opts
  const useMipBias = mode === 'grass' || mode === 'flower' || mode === 'canopy'
  const hSpan = (yTop - yBase).toFixed(4)
  const hExpr = invertH
    ? `clamp( 1.0 - uv.y, 0.0, 1.0 )`
    : `clamp( ( position.y - (${yBase.toFixed(4)}) ) / ${hSpan}, 0.0, 1.0 )`

  mat.customProgramCacheKey = () => `botw-wind-v3-${mode}-${normalMode}-${amp.toFixed(3)}-${yBase.toFixed(3)}-${yTop.toFixed(3)}-${invertH ? 1 : 0}`
  mat.onBeforeCompile = (shader: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }) => {
    shader.uniforms.uWind = uniforms.uWind
    shader.uniforms.uGust = uniforms.uGust
    shader.uniforms.uWindDir = uniforms.uWindDir
    shader.uniforms.uSunDir = uniforms.uSunDir
    shader.uniforms.uSunColor = uniforms.uSunColor
    shader.uniforms.uNight = uniforms.uNight
    shader.uniforms.uDusk = uniforms.uDusk
    shader.uniforms.uStorm = uniforms.uStorm

    const vertHeader = `
uniform float uWind;
uniform float uGust;
uniform vec2 uWindDir;
uniform float uStorm;
${normalMode === 'inst' ? 'attribute vec3 aInstNormal;' : ''}
varying float vGrassH;
varying float vWindWave;
varying vec3 vWorldPos;
varying vec3 vRootWorldPos;
varying vec3 vWorldN;
`
    const normWorldCode = normalMode === 'inst'
      ? `vec3 botwWorldN = normalize( aInstNormal );`
      : `vec3 botwWorldN = vec3( 0.0, 1.0, 0.0 );`

    const bendCode = `float bend = hNorm * hNorm;`
    const flutterCode = `float flutter = sin( uWind * 4.5 + wpRoot.x * 2.13 + wpRoot.z * 1.79 + hNorm * 2.4 ) * 0.16;`
    const droopCoeff = '0.24'

    shader.vertexShader = vertHeader + shader.vertexShader
      .replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
         ${normWorldCode}
         transformedNormal = normalize( mat3( viewMatrix ) * botwWorldN );
         vWorldN = botwWorldN;`,
      )
      .replace(
        '#include <project_vertex>',
        `vec4 instPos = vec4( transformed, 1.0 );
         #ifdef USE_BATCHING
           instPos = batchingMatrix * instPos;
         #endif
         #ifdef USE_INSTANCING
           instPos = instanceMatrix * instPos;
         #endif
         vec4 wp = modelMatrix * instPos;
         vec4 instRoot = vec4( 0.0, 0.0, 0.0, 1.0 );
         #ifdef USE_INSTANCING
           instRoot = instanceMatrix * instRoot;
         #endif
         vec3 wpRoot = ( modelMatrix * instRoot ).xyz;
         float hNorm = ${hExpr};
         ${bendCode}
         vec2 wDir = uWindDir;
         vec2 wPerp = vec2( -wDir.y, wDir.x );
         float along = dot( wp.xz, wDir );
         float across = dot( wp.xz, wPerp );
         float mainWave = sin( along * 0.349 - uWind * 1.72 + sin( across * 0.16 + uWind * 0.35 ) * 0.85 );
         float gustScale = clamp( uGust * 0.16 + uStorm * 0.65, 0.0, 1.65 );
         float gustEnv = 0.5 + 0.5 * sin( along * 0.19 - uWind * 2.65 + across * 0.09 );
         float gustPush = ( 0.32 + 0.68 * gustEnv ) * gustScale;
         ${flutterCode}
         float waveForce = ( mainWave * 0.62 + 0.28 + gustPush * 0.85 + flutter ) * ${amp.toFixed(4)};
         float crossForce = ( cos( along * 0.27 - uWind * 1.32 + across * 0.31 ) * 0.22 + flutter * 0.45 ) * ${amp.toFixed(4)} * ( 1.0 + gustScale * 0.45 );
         vec2 swayXZ = ( wDir * waveForce + wPerp * crossForce ) * bend;
         wp.xz += swayXZ;
         wp.y -= length( swayXZ ) * ${droopCoeff};
         vGrassH = hNorm;
         vWindWave = clamp( ( mainWave * 0.5 + 0.5 ) * ( 0.55 + 0.45 * gustEnv ) + gustScale * 0.22, 0.0, 1.0 );
         vWorldPos = wp.xyz;
         vRootWorldPos = wpRoot;
         vec4 mvPosition = viewMatrix * wp;
         gl_Position = projectionMatrix * mvPosition;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
           worldPosition = wp;
         #endif`,
      )

    const fragHeader = `
uniform float uWind;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uNight;
uniform float uDusk;
uniform float uStorm;
varying float vGrassH;
varying float vWindWave;
varying vec3 vWorldPos;
varying vec3 vRootWorldPos;
varying vec3 vWorldN;
`
    let frag = fragHeader + shader.fragmentShader

    if (useMipBias) {
      frag = frag.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
           float camDist = length( vViewPosition );
           float mipBias = -0.68 * smoothstep( 10.0, 44.0, camDist );
           vec4 sampledDiffuseColor = texture2D( map, vMapUv, mipBias );
           #ifdef DECODE_VIDEO_TEXTURE
             sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
           #endif
           sampledDiffuseColor.a = clamp( sampledDiffuseColor.a * ( 1.0 + 0.30 * smoothstep( 14.0, 46.0, camDist ) ), 0.0, 1.0 );
           diffuseColor *= sampledDiffuseColor;
         #endif`,
      )
    }

    if (mode === 'flower') {
      // 上半花瓣套用成片主題花海 instanceColor，底段綠莖維持自然草色並融合地表
      frag = frag.replace(
        '#include <color_fragment>',
        `#if defined( USE_COLOR_ALPHA ) || defined( USE_COLOR )
           float petalMask = smoothstep( 0.32, 0.56, vGrassH );
           float luma = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
           vec3 neutralPetal = mix( diffuseColor.rgb, vec3( luma * 1.12 ), 0.68 );
           diffuseColor.rgb = mix( diffuseColor.rgb, neutralPetal * vColor.rgb, petalMask );
           #if defined( USE_COLOR_ALPHA )
             diffuseColor.a *= vColor.a;
           #endif
         #endif
         {
           float rBank = smoothstep( ${HENESYS_RIVER_Y.toFixed(2)}, ${(HENESYS_RIVER_Y + 0.62).toFixed(2)}, vRootWorldPos.y );
           float rG = 0.55 + 0.08 * sin( vRootWorldPos.x * 0.3 + vRootWorldPos.z * 0.2 );
           vec3 groundCol = mix( vec3( 0.48, 0.38, 0.25 ), vec3( 0.36, rG, 0.24 ), rBank );
           vec3 terrainBlendCol = groundCol * vec3( 0.64, 0.72, 0.56 );
           float rootT = 1.0 - smoothstep( 0.0, 0.26, vGrassH );
           float rootAo = mix( 0.84, 1.0, smoothstep( 0.0, 0.36, vGrassH ) );
           diffuseColor.rgb = mix( diffuseColor.rgb, terrainBlendCol, rootT * 0.62 ) * rootAo;
         }`,
      )
    } else if (mode === 'grass') {
      // 與 forestHenesysWorld.ts 同源的解析地形色公式，讓草底 vGrassH ∈ [0, 0.34] 無縫融入草地並加柔和根部 AO
      frag = frag.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         {
           float rBank = smoothstep( ${HENESYS_RIVER_Y.toFixed(2)}, ${(HENESYS_RIVER_Y + 0.62).toFixed(2)}, vRootWorldPos.y );
           float rG = 0.55 + 0.08 * sin( vRootWorldPos.x * 0.3 + vRootWorldPos.z * 0.2 );
           vec3 groundCol = mix( vec3( 0.48, 0.38, 0.25 ), vec3( 0.36, rG, 0.24 ), rBank );
           vec3 terrainBlendCol = groundCol * vec3( 0.64, 0.72, 0.56 );
           float rootT = 1.0 - smoothstep( 0.0, 0.34, vGrassH );
           float rootAo = mix( 0.78, 1.0, smoothstep( 0.0, 0.38, vGrassH ) );
           diffuseColor.rgb = mix( diffuseColor.rgb, terrainBlendCol, rootT * 0.82 ) * rootAo;
         }`,
      )
    }

    // 使用世界空間融合法線（不做 DOUBLE_SIDED 背面翻轉，徹底防雙面條紋）
    frag = frag.replace(
      '#include <normal_fragment_begin>',
      `#include <normal_fragment_begin>
       normal = normalize( vNormal );
       nonPerturbedNormal = normal;`,
    )

    if (mode === 'grass' || mode === 'flower') {
      frag = frag.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         {
           vec3 viewDirW = normalize( cameraPosition - vWorldPos );
           vec3 sunW = normalize( uSunDir );
           float dayMask = ( 1.0 - uNight * 0.85 ) * ( 1.0 - uStorm * 0.45 );
           float tipMask = smoothstep( 0.34, 0.96, vGrassH );
           float sheenAmt = pow( clamp( vWindWave, 0.0, 1.0 ), 1.65 ) * tipMask * dayMask;
           vec3 sheenCol = mix( vec3( 0.22, 0.26, 0.06 ), vec3( 0.24, 0.16, 0.04 ), uDusk );
           reflectedLight.directDiffuse += min( sheenCol * uSunColor * sheenAmt * ${mode === 'grass' ? '0.68' : '0.38'}, vec3( 0.24 ) );
           float backLit = pow( clamp( dot( -viewDirW, sunW ), 0.0, 1.0 ), 2.8 );
           vec3 sssTint = mix( vec3( 0.95, 0.88, 0.34 ), vec3( 1.0, 0.60, 0.24 ), uDusk );
           reflectedLight.directDiffuse += min( sssTint * uSunColor * diffuseColor.rgb * ( backLit * 0.48 + 0.06 ) * tipMask * dayMask, vec3( 0.30 ) );
         }`,
      )
    } else if (mode === 'canopy') {
      frag = frag.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         {
           vec3 viewDirW = normalize( cameraPosition - vWorldPos );
           vec3 sunW = normalize( uSunDir );
           float dayMask = ( 1.0 - uNight * 0.85 ) * ( 1.0 - uStorm * 0.50 );
           float sunFacing = clamp( dot( normalize( vWorldN ), sunW ) * 0.65 + 0.35, 0.0, 1.0 );
           float shimmerWave = 0.5 + 0.5 * sin( uWind * 3.3 + vWorldPos.x * 2.7 + vWorldPos.y * 3.4 + vWorldPos.z * 2.3 + vWindWave * 2.8 );
           float shimmer = pow( shimmerWave, 5.0 ) * sunFacing * dayMask;
           vec3 dappleCol = mix( vec3( 0.20, 0.23, 0.07 ), vec3( 0.24, 0.15, 0.05 ), uDusk );
           reflectedLight.directDiffuse += min( dappleCol * uSunColor * shimmer * 0.62, vec3( 0.20 ) );
           float backLit = pow( clamp( dot( -viewDirW, sunW ), 0.0, 1.0 ), 2.6 );
           vec3 sssTint = mix( vec3( 0.88, 0.92, 0.32 ), vec3( 1.0, 0.64, 0.26 ), uDusk );
           reflectedLight.directDiffuse += min( sssTint * uSunColor * diffuseColor.rgb * ( backLit * 0.42 + 0.05 ) * dayMask, vec3( 0.26 ) );
         }`,
      )
    }

    shader.fragmentShader = frag
  }
}

// BOTW／吉卜力級球面 Soft-Billboard 葉雲團 Shader：
// 每團葉雲在世界空間球冠位置沿「相機右軸 camRight + 混合 25% 世界 +Y 正交化 camUp」展開，
// 配合球面輻射受光法線 aCrownNormal 與微旋角 aCardSpin，360° 繞行、樹下仰望與高空俯瞰永不露出 90° 紙片薄邊！
function crownBillboardify(mat: MeshStandardMaterial, uniforms: WindUniforms) {
  mat.customProgramCacheKey = () => 'botw-crown-soft-billboard-v1'
  mat.onBeforeCompile = (shader: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }) => {
    shader.uniforms.uWind = uniforms.uWind
    shader.uniforms.uGust = uniforms.uGust
    shader.uniforms.uWindDir = uniforms.uWindDir
    shader.uniforms.uSunDir = uniforms.uSunDir
    shader.uniforms.uSunColor = uniforms.uSunColor
    shader.uniforms.uNight = uniforms.uNight
    shader.uniforms.uDusk = uniforms.uDusk
    shader.uniforms.uStorm = uniforms.uStorm

    const vertHeader = `
uniform float uWind;
uniform float uGust;
uniform vec2 uWindDir;
uniform float uStorm;
attribute vec3 aCrownNormal;
attribute float aCardSpin;
varying float vWindWave;
varying vec3 vWorldPos;
varying vec3 vWorldN;
`
    shader.vertexShader = vertHeader + shader.vertexShader
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
         #ifdef USE_MAP
           #ifdef USE_INSTANCING
             if ( fract( sin( dot( instanceMatrix[3].xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) > 0.5 ) {
               vMapUv.x = 1.0 - vMapUv.x;
             }
           #endif
         #endif`,
      )
      .replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
         vec3 cbInstOrigin = vec3( 0.0 );
         float cbSx = 1.0;
         float cbSy = 1.0;
         #ifdef USE_INSTANCING
           cbInstOrigin = instanceMatrix[3].xyz;
           cbSx = length( ( modelMatrix * vec4( instanceMatrix[0].xyz, 0.0 ) ).xyz );
           cbSy = length( ( modelMatrix * vec4( instanceMatrix[1].xyz, 0.0 ) ).xyz );
         #endif
         vec3 cbCenter = ( modelMatrix * vec4( cbInstOrigin, 1.0 ) ).xyz;
         vec3 cbCamRight = normalize( vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] ) );
         vec3 cbCamUp = normalize( vec3( viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1] ) );
         vec3 cbSoftUpRaw = mix( cbCamUp, vec3( 0.0, 1.0, 0.0 ), 0.25 );
         cbSoftUpRaw -= cbCamRight * dot( cbSoftUpRaw, cbCamRight );
         float cbSoftUpLen = length( cbSoftUpRaw );
         vec3 cbSoftUp = cbSoftUpLen > 1e-4 ? cbSoftUpRaw / cbSoftUpLen : cbCamUp;
         vec3 cbFwd = normalize( cross( cbCamRight, cbSoftUp ) );

         float cbGustScale = clamp( uGust * 0.16 + uStorm * 0.65, 0.0, 1.65 );
         vec2 cbWDir = uWindDir;
         vec2 cbWPerp = vec2( -cbWDir.y, cbWDir.x );
         float cbAlong = dot( cbCenter.xz, cbWDir );
         float cbAcross = dot( cbCenter.xz, cbWPerp );
         float cbMainWave = sin( cbAlong * 0.28 - uWind * 1.48 + sin( cbAcross * 0.15 + uWind * 0.32 ) * 0.85 );
         float cbGustEnv = 0.5 + 0.5 * sin( cbAlong * 0.18 - uWind * 2.25 + cbAcross * 0.09 );
         float cbFlutter = sin( uWind * 2.65 + cbCenter.x * 1.73 + cbCenter.y * 1.31 + cbCenter.z * 1.57 ) * 0.14;
         float cbSpin = aCardSpin + sin( uWind * 1.95 + cbCenter.x * 0.91 + cbCenter.z * 0.83 ) * ( 0.045 + cbGustScale * 0.03 );
         float cbCs = cos( cbSpin );
         float cbSn = sin( cbSpin );
         vec2 cbRp = vec2( position.x * cbCs - position.y * cbSn, position.x * cbSn + position.y * cbCs );

         vec3 cbBaseN = length( aCrownNormal ) > 1e-4 ? normalize( aCrownNormal ) : vec3( 0.0, 1.0, 0.0 );
         vec3 cbWorldN = normalize( cbBaseN + cbCamRight * ( cbRp.x * 0.24 ) + cbSoftUp * ( cbRp.y * 0.28 ) );
         transformedNormal = normalize( mat3( viewMatrix ) * cbWorldN );
         vWorldN = cbWorldN;`,
      )
      .replace(
        '#include <project_vertex>',
        `float cbAmp = 0.095;
         float cbWaveForce = ( cbMainWave * 0.60 + 0.24 + ( 0.32 + 0.68 * cbGustEnv ) * cbGustScale * 0.80 + cbFlutter ) * cbAmp;
         float cbCrossForce = ( cos( cbAlong * 0.23 - uWind * 1.18 + cbAcross * 0.27 ) * 0.24 + cbFlutter * 0.45 ) * cbAmp * ( 1.0 + cbGustScale * 0.42 );
         vec2 cbSwayXZ = cbWDir * cbWaveForce + cbWPerp * cbCrossForce;
         float cbSwayY = sin( uWind * 2.1 + cbCenter.x * 1.1 + cbCenter.z * 0.9 ) * 0.032 - length( cbSwayXZ ) * 0.14;
         float cbAvgS = 0.5 * ( cbSx + cbSy );
         vec4 wp = vec4(
           cbCenter
             + cbCamRight * ( cbRp.x * cbSx )
             + cbSoftUp * ( cbRp.y * cbSy )
             + cbFwd * ( position.z * cbAvgS )
             + vec3( cbSwayXZ.x, cbSwayY, cbSwayXZ.y ),
           1.0
         );
         vWindWave = clamp( ( cbMainWave * 0.5 + 0.5 ) * ( 0.55 + 0.45 * cbGustEnv ) + cbGustScale * 0.22, 0.0, 1.0 );
         vWorldPos = wp.xyz;
         vec4 mvPosition = viewMatrix * wp;
         gl_Position = projectionMatrix * mvPosition;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
           worldPosition = wp;
         #endif`,
      )

    const fragHeader = `
uniform float uWind;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uNight;
uniform float uDusk;
uniform float uStorm;
varying float vWindWave;
varying vec3 vWorldPos;
varying vec3 vWorldN;
`
    shader.fragmentShader = fragHeader + shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
           float camDist = length( vViewPosition );
           float mipBias = -0.52 * smoothstep( 12.0, 48.0, camDist );
           vec4 sampledDiffuseColor = texture2D( map, vMapUv, mipBias );
           #ifdef DECODE_VIDEO_TEXTURE
             sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
           #endif
           sampledDiffuseColor.a = clamp( sampledDiffuseColor.a * ( 1.0 + 0.24 * smoothstep( 15.0, 50.0, camDist ) ), 0.0, 1.0 );
           diffuseColor *= sampledDiffuseColor;
         #endif`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
         normal = normalize( vNormal );
         nonPerturbedNormal = normal;`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         {
           vec3 viewDirW = normalize( cameraPosition - vWorldPos );
           vec3 sunW = normalize( uSunDir );
           vec3 crownN = normalize( vWorldN );
           float dayMask = ( 1.0 - uNight * 0.88 ) * ( 1.0 - uStorm * 0.48 );
           float nDotSun = dot( crownN, sunW );
           float sunFacing = smoothstep( -0.22, 0.82, nDotSun );
           float topMask = clamp( crownN.y * 0.5 + 0.5, 0.0, 1.0 );
           float shadeMask = ( 1.0 - smoothstep( -0.72, 0.28, nDotSun ) ) * ( 1.0 - topMask * 0.42 );

           // 向陽暖金嫩綠體積光 + 陽光微風葉影斑駁
           vec3 warmTopTint = mix( vec3( 0.24, 0.28, 0.07 ), vec3( 0.28, 0.16, 0.05 ), uDusk );
           float shimmerWave = 0.5 + 0.5 * sin( uWind * 3.1 + vWorldPos.x * 2.5 + vWorldPos.y * 3.1 + vWorldPos.z * 2.2 + vWindWave * 2.6 );
           float shimmer = pow( shimmerWave, 4.5 ) * sunFacing;
           reflectedLight.directDiffuse += min(
             warmTopTint * uSunColor * ( sunFacing * topMask * 0.34 + shimmer * 0.52 ) * dayMask,
             vec3( 0.22 )
           );

           // 底陰清涼藍綠環境散射（吉卜力清澈冷調樹冠底陰）
           vec3 coolShadeTint = mix( vec3( 0.06, 0.15, 0.16 ), vec3( 0.04, 0.08, 0.13 ), uNight );
           reflectedLight.indirectDiffuse += min(
             coolShadeTint * diffuseColor.rgb * shadeMask * ( 1.0 - uNight * 0.55 ) * 0.85,
             vec3( 0.12 )
           );

           // 背光柔和透葉散射（SSS）
           float backLit = pow( clamp( dot( -viewDirW, sunW ), 0.0, 1.0 ), 2.6 );
           vec3 sssTint = mix( vec3( 0.90, 0.94, 0.34 ), vec3( 1.0, 0.64, 0.26 ), uDusk );
           reflectedLight.directDiffuse += min(
             sssTint * uSunColor * diffuseColor.rgb * ( backLit * 0.40 + 0.05 ) * dayMask,
             vec3( 0.24 )
           );
         }`,
      )
  }
}

// 4 處成片主題花海色帶（邱比特公園外坡粉白、西橋南岸淡紫藍、風車丘前坡奶油黃、東河灣粉白×淡紫藍）
type FlowerZone = 'parkPink' | 'westBlue' | 'windmillCream' | 'eastBend' | null

function sampleFlowerMeadow(x: number, z: number): { zone: FlowerZone; weight: number } {
  const ripple = 0.85 * Math.sin(x * 0.28 + z * 0.22) + 0.45 * Math.cos(x * 0.19 - z * 0.31)
  const ellipseW = (cx: number, cz: number, rx: number, rz: number, rot = 0) => {
    const dx = x - cx
    const dz = z - cz
    const c = Math.cos(rot)
    const s = Math.sin(rot)
    const u = (dx * c - dz * s) / rx
    const v = (dx * s + dz * c) / rz
    const d = Math.hypot(u, v) + ripple * 0.09
    return 1.0 - smoothstep(0.45, 1.15, d)
  }
  const wPark = Math.max(
    ellipseW(-15.8, 10.6, 5.2, 4.4, 0.35),
    ellipseW(-6.2, 13.8, 4.0, 3.6, -0.25),
  )
  const wWest = ellipseW(-14.2, 29.0, 6.2, 4.8, 0.2)
  const wWindmill = Math.max(
    ellipseW(-5.4, 21.8, 6.0, 4.6, -0.22),
    ellipseW(1.8, 20.6, 5.6, 4.2, 0.16),
    ellipseW(-1.6, 30.8, 6.2, 4.0, -0.1),
  )
  const wEast = Math.max(
    ellipseW(20.6, 16.4, 5.6, 4.5, 0.3),
    ellipseW(18.6, 8.8, 4.6, 3.6, -0.2),
  )
  const best = Math.max(wPark, wWest, wWindmill, wEast)
  if (best < 0.08) return { zone: null, weight: 0 }
  if (best === wPark) return { zone: 'parkPink', weight: wPark }
  if (best === wWest) return { zone: 'westBlue', weight: wWest }
  if (best === wWindmill) return { zone: 'windmillCream', weight: wWindmill }
  return { zone: 'eastBend', weight: wEast }
}

const FLOWER_PALETTES: Record<Exclude<FlowerZone, null>, readonly number[]> = {
  parkPink: [0xffd4e4, 0xfff5f8, 0xffbdd4, 0xffe4ee],
  westBlue: [0xc6ceff, 0xdedaff, 0xb2c4ff, 0xebe8ff],
  windmillCream: [0xfff0a4, 0xffe27a, 0xfff9d4, 0xffe996],
  eastBend: [0xd4d8ff, 0xffe0ee, 0xc0d2ff, 0xfff4f8],
}

export function addHenesysNature(
  parent: Object3D,
  opts: { tier: NatureTier; maxAnisotropy?: number; pbr?: PbrLike; canopyParent?: Object3D; onTextureLoad?: () => void },
): HenesysNatureHandle {
  let disposed = false
  let currentTier: NatureTier = opts.tier
  let loadNotifyTimer: ReturnType<typeof setTimeout> | null = null
  const scheduleTextureLoadNotify = () => {
    if (!opts.onTextureLoad || disposed) return
    if (loadNotifyTimer !== null) clearTimeout(loadNotifyTimer)
    loadNotifyTimer = setTimeout(() => {
      loadNotifyTimer = null
      if (!disposed) opts.onTextureLoad?.()
    }, 16)
  }

  const root = new Group()
  root.name = 'Henesys Nature'
  parent.add(root)
  const canopyRoot = new Group()
  canopyRoot.name = 'Hero Canopy'
  ;(opts.canopyParent ?? parent).add(canopyRoot)
  const rng = mulberry32(20261218)
  const aniso = Math.max(1, opts.maxAnisotropy ?? 4)
  const textures = new Set<Texture>()
  const geos: BufferGeometry[] = []
  const mats: (MeshStandardMaterial | ShaderMaterial)[] = []
  const meshes: InstancedMesh[] = []

  const windUniforms: WindUniforms = {
    uWind: { value: 0 },
    uGust: { value: 0 },
    uWindDir: { value: WIND_DIR.clone() },
    uSunDir: { value: DEFAULT_SUN_DIR.clone() },
    uSunColor: { value: DEFAULT_SUN_COLOR.clone() },
    uNight: { value: 0 },
    uDusk: { value: 0 },
    uStorm: { value: 0 },
  }

  const make = (roughness: number, alphaTest: number) => {
    const material = new MeshStandardMaterial({ roughness, metalness: 0, alphaTest, side: DoubleSide, depthWrite: true, transparent: false })
    mats.push(material)
    return material
  }
  const grassMat = make(0.84, 0.38)
  const flowerMat = make(0.78, 0.34)
  const leafMat = make(0.76, 0.38)
  const canopyMat = make(0.72, 0.28)
  const crownBillboardMat = make(0.76, 0.32)
  const ivyMat = make(0.8, 0.3)
  const vineMat = make(0.8, 0.3)
  const sunflowerMat = make(0.78, 0.42)
  const fernGlowMat = make(0.74, 0.42)
  fernGlowMat.emissive.setHex(0x264b36)
  fernGlowMat.emissiveIntensity = 0.22

  windify(grassMat, windUniforms, { amp: 0.26, mode: 'grass', normalMode: 'inst', yBase: GRASS_Y_BASE })
  windify(flowerMat, windUniforms, { amp: 0.19, mode: 'flower', normalMode: 'inst', yBase: GRASS_Y_BASE })
  windify(leafMat, windUniforms, { amp: 0.095, mode: 'canopy', normalMode: 'inst', yBase: 0 })
  windify(canopyMat, windUniforms, { amp: 0.11, mode: 'canopy', normalMode: 'inst', yBase: 0 })
  crownBillboardify(crownBillboardMat, windUniforms)
  windify(vineMat, windUniforms, { amp: 0.12, mode: 'plain', normalMode: 'up', yBase: 0, invertH: true })
  windify(sunflowerMat, windUniforms, { amp: 0.11, mode: 'plain', normalMode: 'up', yBase: 0 })
  windify(fernGlowMat, windUniforms, { amp: 0.12, mode: 'plain', normalMode: 'up', yBase: 0 })

  const cardMats = [grassMat, flowerMat, leafMat, canopyMat, crownBillboardMat, ivyMat, vineMat, sunflowerMat, fernGlowMat]
  const isDisposed = () => disposed
  const useAlphaToCoverage = () => currentTier === 'high'

  loadCard(grassUrl, grassMat, textures, aniso, isDisposed, useAlphaToCoverage, scheduleTextureLoadNotify)
  loadCard(flowerUrl, flowerMat, textures, aniso, isDisposed, useAlphaToCoverage, scheduleTextureLoadNotify)
  loadCard(leafUrl, leafMat, textures, aniso, isDisposed, useAlphaToCoverage, scheduleTextureLoadNotify)
  loadCard(canopyUrl, canopyMat, textures, aniso, isDisposed, useAlphaToCoverage, scheduleTextureLoadNotify)
  loadCard(canopyUrl, crownBillboardMat, textures, aniso, isDisposed, useAlphaToCoverage, scheduleTextureLoadNotify)
  loadCard(ivyUrl, ivyMat, textures, aniso, isDisposed, useAlphaToCoverage, scheduleTextureLoadNotify)
  loadCard(vineUrl, vineMat, textures, aniso, isDisposed, useAlphaToCoverage, scheduleTextureLoadNotify)
  loadCard(sunflowerUrl, sunflowerMat, textures, aniso, isDisposed, useAlphaToCoverage, scheduleTextureLoadNotify)
  loadCard(fernGlowUrl, fernGlowMat, textures, aniso, isDisposed, useAlphaToCoverage, scheduleTextureLoadNotify)

  // 45 棵村樹 + 5 棵公園樹：100% 真 3D 有機雕塑粗樹幹＋盤根板根＋藏葉粗主枝（1 DC `trunks`）
  // 搭配 BOTW 球面 Soft-Billboard 蓬鬆手繪葉雲團（1 DC `henesys-crown-billboard`），360° 零紙片邊、零電線桿！
  type TreeSpecies = 'oak' | 'meadow' | 'pine'
  type TreeZone = 'park' | 'parkBackdrop' | 'riverPocket' | 'southRidge' | 'westGrove' | 'eastGrove'
  type CrownBillboardRecord = {
    matrix: Matrix4
    color: Color
    normal: readonly [number, number, number]
    spin: number
  }
  const trunkAcc: TrunkGeomAcc = { pos: [], nrm: [], uv: [], col: [], idx: [] }
  const crownCore: CrownBillboardRecord[] = []
  const crownExtra: CrownBillboardRecord[] = []
  const leaves: InstanceRecord[] = []
  const dummy = new Object3D()

  const crownInnerCol = new Color(0x639450)
  const crownMidCol = new Color(0x8ec461)
  const crownOuterCol = new Color(0xcce680)

  const oakShadeCol = new Color(0x4b8259)
  const oakMidCol = new Color(0x7db85e)
  const oakSunCol = new Color(0xd0e878)

  const meadowShadeCol = new Color(0x529066)
  const meadowMidCol = new Color(0x8ec865)
  const meadowSunCol = new Color(0xdff288)

  const pineShadeCol = new Color(0x2d6255)
  const pineMidCol = new Color(0x4d8d68)
  const pineSunCol = new Color(0x83be7a)

  const barkBroadRootCol = new Color(0x6e513b)
  const barkBroadMidCol = new Color(0xa88260)
  const barkBroadTopCol = new Color(0x765a44)
  const barkPineRootCol = new Color(0x653b2b)
  const barkPineMidCol = new Color(0x9e6043)
  const barkPineTopCol = new Color(0x6f4330)

  const placeCrownLeaf = (
    list: InstanceRecord[],
    x: number, y: number, z: number,
    w: number, h: number, yaw: number, tilt: number,
    cx: number, cy: number, cz: number,
    radiusRef: number,
    jitter: number,
    rotOrder: 'XYZ' | 'YXZ' = 'XYZ',
  ) => {
    dummy.position.set(x, y, z)
    dummy.rotation.order = rotOrder
    dummy.rotation.set(tilt, yaw, 0)
    dummy.scale.set(w, h, 1)
    dummy.updateMatrix()
    dummy.rotation.order = 'XYZ'
    // 球面輻射法線（由樹冠中心向外放射，略偏向 +Y 承接天光）
    const dx = x - cx
    const dy = (y + h * 0.45) - cy
    const dz = z - cz
    const dist = Math.hypot(dx, dy, dz) || 1
    let nx = dx / dist
    let ny = (dy / dist) * 0.85 + 0.34
    let nz = dz / dist
    const nl = Math.hypot(nx, ny, nz) || 1
    nx /= nl; ny /= nl; nz /= nl
    // 內暗外亮 + 頂亮底暗的 BOTW 蓬鬆層次色
    const outFrac = clamp(dist / Math.max(0.4, radiusRef), 0, 1)
    const upFrac = clamp(dy / Math.max(0.4, radiusRef) * 0.5 + 0.5, 0, 1)
    const lit = clamp(outFrac * 0.62 + upFrac * 0.38 + (jitter - 0.5) * 0.14, 0, 1)
    const col = new Color()
    if (lit < 0.5) col.lerpColors(crownInnerCol, crownMidCol, lit * 2)
    else col.lerpColors(crownMidCol, crownOuterCol, (lit - 0.5) * 2)
    list.push({ matrix: dummy.matrix.clone(), color: col, normal: [nx, ny, nz] })
  }

  const pushCrownCloud = (
    target: CrownBillboardRecord[],
    x: number, y: number, z: number,
    radius: number, aspect: number, spin: number,
    cx: number, cy: number, cz: number,
    radiusRef: number,
    species: TreeSpecies,
    jitter: number,
    litBias = 0,
  ) => {
    const quadW = radius * 2.0
    const quadH = quadW * aspect
    dummy.position.set(x, y, z)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(quadW, quadH, 1)
    dummy.updateMatrix()

    const dx = x - cx
    const dy = y - cy
    const dz = z - cz
    const dist = Math.hypot(dx, dy, dz) || 1
    let nx = dx / dist
    let ny = (dy / dist) * 0.88 + 0.24
    let nz = dz / dist
    const nl = Math.hypot(nx, ny, nz) || 1
    nx /= nl; ny /= nl; nz /= nl

    const outFrac = clamp(dist / Math.max(0.45, radiusRef), 0, 1)
    const upFrac = clamp((dy / Math.max(0.45, radiusRef)) * 0.5 + 0.5, 0, 1)
    const lit = clamp(outFrac * 0.44 + upFrac * 0.56 + litBias + (jitter - 0.5) * 0.14, 0, 1)
    const shadeC = species === 'pine' ? pineShadeCol : species === 'oak' ? oakShadeCol : meadowShadeCol
    const midC = species === 'pine' ? pineMidCol : species === 'oak' ? oakMidCol : meadowMidCol
    const sunC = species === 'pine' ? pineSunCol : species === 'oak' ? oakSunCol : meadowSunCol
    const col = new Color()
    if (lit < 0.5) col.lerpColors(shadeC, midC, lit * 2)
    else col.lerpColors(midC, sunC, (lit - 0.5) * 2)
    target.push({
      matrix: dummy.matrix.clone(),
      color: col,
      normal: [nx, ny, nz],
      spin,
    })
  }

  // 外圍三區自然混林配額（正好 15 棵針葉奇幻松樹 + 35 棵古橡／公園／村落闊葉樹 = 50 棵大樹）
  const ZONE_SPECIES: Record<Exclude<TreeZone, 'park'>, readonly TreeSpecies[]> = {
    parkBackdrop: ['oak', 'meadow', 'oak', 'meadow'],
    riverPocket: ['meadow', 'oak', 'meadow', 'oak'],
    southRidge: [
      'pine', 'oak', 'meadow', 'pine', 'oak', 'pine', 'meadow', 'pine',
      'oak', 'meadow', 'pine', 'oak', 'meadow', 'pine', 'oak', 'meadow',
    ],
    westGrove: ['pine', 'oak', 'meadow', 'pine', 'oak', 'pine', 'meadow', 'pine', 'oak', 'meadow'],
    eastGrove: ['pine', 'oak', 'meadow', 'pine', 'pine', 'oak', 'meadow', 'pine', 'oak', 'meadow', 'pine'],
  }
  const zoneCursor: Record<Exclude<TreeZone, 'park'>, number> = {
    parkBackdrop: 0,
    riverPocket: 0,
    southRidge: 0,
    westGrove: 0,
    eastGrove: 0,
  }

  const placeTree = (
    x: number,
    ground: number,
    z: number,
    scale: number,
    species: TreeSpecies,
    zone: TreeZone,
    seed: number,
  ) => {
    const rand = mulberry32(seed)
    const sampleGround = (gx: number, gz: number) => (zone === 'park' ? ground : sampleHenesysGroundY(gx, gz))

    // 查詢樹腳周圍下坡最低地表高，確保主幹底盤深入地面下 ≥ 0.22m 絕不懸空
    const probeR = 0.48 * scale
    let minBaseGround = ground
    if (zone !== 'park') {
      minBaseGround = Math.min(
        ground,
        sampleGround(x + probeR, z),
        sampleGround(x - probeR, z),
        sampleGround(x, z + probeR),
        sampleGround(x, z - probeR),
      )
    }

    const barkTone = 0.90 + rand() * 0.20
    const barkWarm = 0.96 + rand() * 0.08
    const makeBarkCol = (base: Color, mul = 1) =>
      new Color(
        clamp(base.r * barkTone * barkWarm * mul, 0, 1),
        clamp(base.g * barkTone * mul, 0, 1),
        clamp(base.b * barkTone * (2 - barkWarm) * mul, 0, 1),
      )

    const leanYaw = rand() * Math.PI * 2
    const leanCos = Math.cos(leanYaw)
    const leanSin = Math.sin(leanYaw)
    const perpCos = -leanSin
    const perpSin = leanCos
    const rootCount = species === 'pine' ? 4 : (rand() < 0.55 ? 5 : 4)
    const rootPhase = rand() * Math.PI * 2

    if (species === 'pine') {
      // 針葉奇幻松樹（15 棵）：挺拔溫潤紅棕 3D 粗樹幹（5.2–6.5 * scale）＋ 4 條板根 ＋ 5–6 層寶塔松枝葉雲
      const trunkH = (5.25 + rand() * 1.2) * scale
      const rBase = (0.31 + rand() * 0.05) * scale
      const rWaist = (0.215 + rand() * 0.035) * scale
      const sAmp = (0.09 + rand() * 0.08) * scale
      const sCross = (rand() - 0.5) * 0.10 * scale
      const baseBuriedY = minBaseGround - Math.max(0.22, 0.24 * scale)

      const pineRings: TubeRingSpec[] = []
      const ringFracs = [-1, 0, 0.18, 0.42, 0.66, 0.86, 1.0] as const
      const topCenter = new Vector3()
      const trunkCenterAt = (frac: number) => {
        const bend = Math.sin(frac * Math.PI * 1.25) * sAmp * frac
        const cross = Math.sin(frac * Math.PI * 1.9) * sCross * frac
        return new Vector3(
          x + leanCos * bend + perpCos * cross,
          ground + trunkH * frac,
          z + leanSin * bend + perpSin * cross,
        )
      }

      for (const f of ringFracs) {
        if (f < 0) {
          pineRings.push({
            center: new Vector3(x, baseBuriedY, z),
            radius: rBase * 1.24,
            color: makeBarkCol(barkPineRootCol, 0.86),
            vCoord: 0,
            fluteAmp: 0.13,
            fluteFreq: rootCount,
            flutePhase: -rootPhase,
          })
          continue
        }
        const pt = trunkCenterAt(f)
        if (f === 1.0) topCenter.copy(pt)
        const rad = f <= 0.42
          ? rBase + (rWaist - rBase) * (f / 0.42)
          : rWaist * (1 - ((f - 0.42) / 0.58) * 0.78)
        const col = f < 0.25
          ? new Color().lerpColors(makeBarkCol(barkPineRootCol), makeBarkCol(barkPineMidCol), f / 0.25)
          : new Color().lerpColors(makeBarkCol(barkPineMidCol), makeBarkCol(barkPineTopCol), (f - 0.25) / 0.75)
        pineRings.push({
          center: pt,
          radius: Math.max(0.045 * scale, rad),
          color: col,
          vCoord: 0.2 + f * 3.8,
          fluteAmp: f < 0.2 ? 0.11 * (1 - f / 0.2) : 0,
          fluteFreq: rootCount,
          flutePhase: -rootPhase,
          ovalRatio: 0.04,
          ovalAngle: leanYaw,
        })
      }
      appendOrganicTube(trunkAcc, pineRings, 10, {
        capEnd: true,
        seedDir: new Vector3(leanCos, 0, leanSin),
      })

      // 4 條粗壯盤根板根貼地深扎地面下 -0.22m
      for (let k = 0; k < rootCount; k++) {
        const ang = rootPhase + (k * Math.PI * 2) / rootCount + (rand() - 0.5) * 0.28
        const rc = Math.cos(ang)
        const rs = Math.sin(ang)
        const reach = (0.64 + rand() * 0.26) * scale
        const startH = (0.48 + rand() * 0.24) * scale
        const rStart = (0.15 + rand() * 0.04) * scale
        const rPts: TubeRingSpec[] = []
        const rootSteps = [
          { d: rBase * 0.36, yOff: startH, rMul: 1.0, cMul: 0.94, groundClamp: false },
          { d: reach * 0.34, yOff: startH * 0.44, rMul: 0.84, cMul: 0.90, groundClamp: true },
          { d: reach * 0.66, yOff: 0.09 * scale, rMul: 0.66, cMul: 0.86, groundClamp: true },
          { d: reach * 0.90, yOff: -0.06, rMul: 0.48, cMul: 0.80, groundClamp: true },
          { d: reach * 1.04, yOff: -0.22, rMul: 0.32, cMul: 0.74, groundClamp: true },
        ]
        for (let s = 0; s < rootSteps.length; s++) {
          const st = rootSteps[s]
          const px = x + rc * st.d
          const pz = z + rs * st.d
          const gLocal = sampleGround(px, pz)
          const py = st.groundClamp
            ? (s === 1 ? Math.max(gLocal + 0.18 * scale, ground + st.yOff) : gLocal + st.yOff)
            : ground + st.yOff
          rPts.push({
            center: new Vector3(px, py, pz),
            radius: rStart * st.rMul,
            color: makeBarkCol(barkPineRootCol, st.cMul),
            vCoord: s * 0.35,
          })
        }
        appendOrganicTube(trunkAcc, rPts, 8, { capEnd: true, seedDir: new Vector3(0, 1, 0) })
      }

      // 5–6 層 3D 立體環狀層疊寶塔松枝葉雲（共 23–26 團，緊密包覆樹幹中上段）
      const tierCount = trunkH > 5.85 * scale ? 6 : 5
      const crownCenterY = ground + trunkH * 0.62
      const crownRefR = trunkH * 0.44
      const ringCounts = tierCount === 6 ? [6, 5, 5, 4, 3, 2] : [6, 5, 5, 4, 3]
      const baseLayerAng = rand() * Math.PI * 2
      for (let ti = 0; ti < tierCount; ti++) {
        const u = ti / (tierCount - 1)
        const hFrac = 0.27 + u * 0.70
        const axisPt = trunkCenterAt(hFrac)
        const ringR = (1.16 * Math.pow(1 - u, 0.88) + 0.16) * scale
        const leafR = (1.28 * (1 - u * 0.56)) * scale
        const nCloud = ringCounts[ti]
        for (let k = 0; k < nCloud; k++) {
          const ang = baseLayerAng + ti * 0.62 + (k * Math.PI * 2) / nCloud + (rand() - 0.5) * 0.26
          const rJit = ringR * (0.88 + rand() * 0.24)
          const cxCloud = axisPt.x + Math.cos(ang) * rJit
          const czCloud = axisPt.z + Math.sin(ang) * rJit
          const cyCloud = axisPt.y + (rand() - 0.5) * 0.22 * scale - (1 - u) * 0.12 * scale
          const isExtra = ti <= 2 && k === nCloud - 1
          pushCrownCloud(
            isExtra ? crownExtra : crownCore,
            cxCloud, cyCloud, czCloud,
            leafR * (0.90 + rand() * 0.20),
            0.88 + rand() * 0.14,
            (rand() - 0.5) * 0.52,
            axisPt.x, crownCenterY, axisPt.z, crownRefR,
            'pine', rand(),
            (u - 0.35) * 0.26,
          )
        }
      }
      // 寶塔松樹尖頂 1 團收尖雲冠
      pushCrownCloud(
        crownCore,
        topCenter.x, topCenter.y + 0.24 * scale, topCenter.z,
        0.64 * scale,
        1.10,
        (rand() - 0.5) * 0.36,
        topCenter.x, crownCenterY, topCenter.z, crownRefR,
        'pine', rand(),
        0.24,
      )
      return
    }

    // 闊葉樹（古橡樹 & 公園／村落闊葉樹，35 棵）：
    // 敦實有機 4 段 S 型微彎粗樹幹（基部 0.37–0.44 * scale、腰部 0.25–0.30 * scale、高 2.4–3.1 * scale）
    const isPark = zone === 'park'
    const crownSizeMul = isPark ? 0.90 : 1.0
    const trunkH = isPark
      ? (2.45 + rand() * 0.26) * scale
      : (zone === 'riverPocket' || zone === 'parkBackdrop')
        ? (2.50 + rand() * 0.38) * scale
        : (2.55 + rand() * 0.52) * scale
    const rBase = (0.37 + rand() * 0.068) * scale
    const rWaist = (0.248 + rand() * 0.05) * scale
    const rShoulder = rWaist * (1.04 + rand() * 0.08)
    const sAmp = (0.14 + rand() * 0.11) * scale
    const sCross = (rand() - 0.5) * 0.14 * scale
    const baseBuriedY = minBaseGround - Math.max(0.22, 0.24 * scale)

    const trunkCenterAt = (frac: number) => {
      // 有機 S 型微彎：中下段偏移一側，上部溫柔回擺托起樹冠
      const sCurve = Math.sin(frac * Math.PI * 1.35) * sAmp - Math.sin(frac * Math.PI * 0.5) * sAmp * 0.18
      const crossCurve = Math.sin(frac * Math.PI * 1.65) * sCross
      return new Vector3(
        x + leanCos * sCurve + perpCos * crossCurve,
        ground + trunkH * frac,
        z + leanSin * sCurve + perpSin * crossCurve,
      )
    }

    const trunkRings: TubeRingSpec[] = []
    const trunkFracs = [-1, 0, 0.25, 0.50, 0.75, 1.0] as const
    const trunkTop = trunkCenterAt(1.0)
    for (const f of trunkFracs) {
      if (f < 0) {
        trunkRings.push({
          center: new Vector3(x, baseBuriedY, z),
          radius: rBase * 1.24,
          color: makeBarkCol(barkBroadRootCol, 0.85),
          vCoord: 0,
          fluteAmp: 0.15,
          fluteFreq: rootCount,
          flutePhase: -rootPhase,
        })
        continue
      }
      const pt = trunkCenterAt(f)
      let rad: number
      if (f <= 0.5) {
        const k = f / 0.5
        rad = rBase + (rWaist - rBase) * (1 - Math.pow(1 - k, 1.6))
      } else {
        const k = (f - 0.5) / 0.5
        rad = rWaist + (rShoulder - rWaist) * k * k
      }
      const col = f < 0.3
        ? new Color().lerpColors(makeBarkCol(barkBroadRootCol), makeBarkCol(barkBroadMidCol), f / 0.3)
        : new Color().lerpColors(makeBarkCol(barkBroadMidCol), makeBarkCol(barkBroadTopCol), (f - 0.3) / 0.7)
      trunkRings.push({
        center: pt,
        radius: rad,
        color: col,
        vCoord: 0.22 + f * 2.2,
        fluteAmp: f < 0.28 ? 0.13 * (1 - f / 0.28) : 0.03,
        fluteFreq: rootCount,
        flutePhase: -rootPhase,
        ovalRatio: 0.055,
        ovalAngle: leanYaw + f * 0.6,
      })
    }
    appendOrganicTube(trunkAcc, trunkRings, 12, {
      capEnd: true,
      seedDir: new Vector3(leanCos, 0, leanSin),
    })

    // 4–5 條粗壯圓滑向外扎地的有機板根（深入地表下 -0.22m 防斜坡懸空）
    for (let k = 0; k < rootCount; k++) {
      const ang = rootPhase + (k * Math.PI * 2) / rootCount + (rand() - 0.5) * 0.26
      const rc = Math.cos(ang)
      const rs = Math.sin(ang)
      const reach = (0.72 + rand() * 0.28) * scale
      const startH = (0.56 + rand() * 0.28) * scale
      const rStart = (0.18 + rand() * 0.045) * scale
      const rPts: TubeRingSpec[] = []
      const rootSteps = [
        { d: rBase * 0.38, yOff: startH, rMul: 1.0, cMul: 0.94, groundClamp: false },
        { d: reach * 0.34, yOff: startH * 0.48, rMul: 0.86, cMul: 0.90, groundClamp: true },
        { d: reach * 0.66, yOff: 0.11 * scale, rMul: 0.68, cMul: 0.86, groundClamp: true },
        { d: reach * 0.90, yOff: -0.06, rMul: 0.48, cMul: 0.80, groundClamp: true },
        { d: reach * 1.04, yOff: -0.22, rMul: 0.32, cMul: 0.74, groundClamp: true },
      ]
      for (let s = 0; s < rootSteps.length; s++) {
        const st = rootSteps[s]
        const px = x + rc * st.d
        const pz = z + rs * st.d
        const gLocal = sampleGround(px, pz)
        const py = st.groundClamp
          ? (s === 1 ? Math.max(gLocal + 0.22 * scale, ground + st.yOff) : gLocal + st.yOff)
          : ground + st.yOff
        rPts.push({
          center: new Vector3(px, py, pz),
          radius: rStart * st.rMul,
          color: makeBarkCol(barkBroadRootCol, st.cMul),
          vCoord: s * 0.35,
        })
      }
      appendOrganicTube(trunkAcc, rPts, 8, { capEnd: true, seedDir: new Vector3(0, 1, 0) })
    }

    // 3–4 條粗壯短曲主枝（枝端彎折向上且完全包埋在厚實蓬鬆的葉冠中心內部，絕不水平伸出細白棍）
    const branchCount = rand() < 0.55 ? 4 : 3
    const branchBaseAng = rand() * Math.PI * 2
    type BranchAnchor = { mid: Vector3; tip: Vector3; dirX: number; dirZ: number }
    const branches: BranchAnchor[] = []
    for (let k = 0; k < branchCount; k++) {
      const ang = branchBaseAng + (k * Math.PI * 2) / branchCount + (rand() - 0.5) * 0.38
      const bc = Math.cos(ang)
      const bs = Math.sin(ang)
      const startFrac = 0.80 + rand() * 0.14
      const p0 = trunkCenterAt(startFrac)
      const horizSpan = (0.62 + rand() * 0.32) * scale * crownSizeMul
      const riseH = (0.88 + rand() * 0.38) * scale * crownSizeMul
      // 短曲向上拱折：中段微外展，上端收攏向上直入葉冠中心
      const p1 = new Vector3(
        p0.x + bc * horizSpan * 0.44,
        p0.y + riseH * 0.34,
        p0.z + bs * horizSpan * 0.44,
      )
      const p2 = new Vector3(
        p0.x + bc * horizSpan * 0.82,
        p0.y + riseH * 0.72,
        p0.z + bs * horizSpan * 0.82,
      )
      const p3 = new Vector3(
        p0.x + bc * horizSpan * 0.96,
        p0.y + riseH,
        p0.z + bs * horizSpan * 0.96,
      )
      const rB0 = (0.165 + rand() * 0.04) * scale
      const bRings: TubeRingSpec[] = [
        { center: p0, radius: rB0, color: makeBarkCol(barkBroadMidCol, 0.92), vCoord: 0 },
        { center: p1, radius: rB0 * 0.84, color: makeBarkCol(barkBroadTopCol, 0.94), vCoord: 0.4 },
        { center: p2, radius: rB0 * 0.68, color: makeBarkCol(barkBroadTopCol, 0.84), vCoord: 0.8 },
        { center: p3, radius: rB0 * 0.52, color: makeBarkCol(barkBroadTopCol, 0.74), vCoord: 1.2 },
      ]
      appendOrganicTube(trunkAcc, bRings, 8, { capEnd: true, seedDir: new Vector3(0, 1, 0) })
      branches.push({ mid: p1.clone().lerp(p2, 0.5), tip: p3, dirX: bc, dirZ: bs })
    }

    // 闊葉樹 BOTW 球面 Soft-Billboard 葉雲團（每棵 23–28 團，緊密包埋所有主枝並垂抱樹幹肩部）
    const crownCx = trunkTop.x
    const crownCy = trunkTop.y + 1.05 * scale * crownSizeMul
    const crownCz = trunkTop.z
    const crownRefR = 1.95 * scale * crownSizeMul

    // 1) 4 團肩部垂抱核心葉雲（遮蔽分岔點與主枝底段，向內底陰清涼藍綠）
    const shoulderAng0 = rand() * Math.PI * 2
    for (let k = 0; k < 4; k++) {
      const ang = shoulderAng0 + k * (Math.PI * 0.5) + (rand() - 0.5) * 0.35
      const rOff = (0.48 + rand() * 0.36) * scale * crownSizeMul
      pushCrownCloud(
        crownCore,
        trunkTop.x + Math.cos(ang) * rOff,
        trunkTop.y + (0.08 + rand() * 0.42) * scale * crownSizeMul,
        trunkTop.z + Math.sin(ang) * rOff,
        (1.24 + rand() * 0.30) * scale * crownSizeMul,
        0.92 + rand() * 0.12,
        (rand() - 0.5) * 0.58,
        crownCx, crownCy, crownCz, crownRefR,
        species, rand(),
        -0.18,
      )
    }

    // 2) 每條主枝專屬 4 團蓬鬆枝雲（1 團鎖死枝中段防露枝 + 3 團圍繞枝頂構成凹凸蓬鬆雲簇）
    for (const br of branches) {
      pushCrownCloud(
        crownCore,
        br.mid.x + br.dirX * 0.12 * scale,
        br.mid.y + 0.12 * scale,
        br.mid.z + br.dirZ * 0.12 * scale,
        (1.34 + rand() * 0.28) * scale * crownSizeMul,
        0.94 + rand() * 0.12,
        (rand() - 0.5) * 0.62,
        crownCx, crownCy, crownCz, crownRefR,
        species, rand(),
        -0.08,
      )
      const sideX = -br.dirZ
      const sideZ = br.dirX
      const tipOffsets: readonly (readonly [number, number, number, boolean, number])[] = [
        [br.dirX * 0.46, 0.08, br.dirZ * 0.46, false, 0.04],
        [br.dirX * 0.20 + sideX * 0.50, 0.30, br.dirZ * 0.20 + sideZ * 0.50, false, 0.10],
        [br.dirX * 0.16 - sideX * 0.48, 0.38, br.dirZ * 0.16 - sideZ * 0.48, true, 0.14],
      ]
      for (const [ox, oy, oz, isExtra, bias] of tipOffsets) {
        const sMul = scale * crownSizeMul
        pushCrownCloud(
          isExtra ? crownExtra : crownCore,
          br.tip.x + ox * sMul + (rand() - 0.5) * 0.18 * sMul,
          br.tip.y + oy * sMul + (rand() - 0.5) * 0.16 * sMul,
          br.tip.z + oz * sMul + (rand() - 0.5) * 0.18 * sMul,
          (1.18 + rand() * 0.48) * sMul,
          0.92 + rand() * 0.16,
          (rand() - 0.5) * 0.66,
          crownCx, crownCy, crownCz, crownRefR,
          species, rand(),
          bias,
        )
      }
    }

    // 3) 4 團中上層飽滿冠腰（填補主枝間空隙，讓各角度輪廓飽滿圓潤）
    const waistAng0 = branchBaseAng + Math.PI / branchCount
    for (let k = 0; k < 4; k++) {
      const ang = waistAng0 + k * (Math.PI * 0.5) + (rand() - 0.5) * 0.30
      const rOff = (1.02 + rand() * 0.40) * scale * crownSizeMul
      const isExtra = k >= 2
      pushCrownCloud(
        isExtra ? crownExtra : crownCore,
        trunkTop.x + Math.cos(ang) * rOff,
        trunkTop.y + (0.86 + rand() * 0.58) * scale * crownSizeMul,
        trunkTop.z + Math.sin(ang) * rOff,
        (1.22 + rand() * 0.40) * scale * crownSizeMul,
        0.92 + rand() * 0.14,
        (rand() - 0.5) * 0.60,
        crownCx, crownCy, crownCz, crownRefR,
        species, rand(),
        0.06,
      )
    }

    // 4) 3–4 團冠頂向陽暖金收頂雲團（天空 southView 俯瞰與地面仰望皆豐盈飽滿）
    const topCount = branchCount === 4 ? 4 : 3
    const topAng0 = rand() * Math.PI * 2
    for (let k = 0; k < topCount; k++) {
      const isPeak = k === 0
      const ang = topAng0 + k * ((Math.PI * 2) / Math.max(1, topCount - 1))
      const rOff = isPeak ? (0.08 + rand() * 0.18) * scale * crownSizeMul : (0.46 + rand() * 0.36) * scale * crownSizeMul
      const hOff = isPeak ? (1.82 + rand() * 0.28) * scale * crownSizeMul : (1.52 + rand() * 0.32) * scale * crownSizeMul
      pushCrownCloud(
        crownCore,
        trunkTop.x + Math.cos(ang) * rOff,
        trunkTop.y + hOff,
        trunkTop.z + Math.sin(ang) * rOff,
        (isPeak ? (1.36 + rand() * 0.32) : (1.18 + rand() * 0.34)) * scale * crownSizeMul,
        0.90 + rand() * 0.14,
        (rand() - 0.5) * 0.52,
        crownCx, crownCy, crownCz, crownRefR,
        species, rand(),
        isPeak ? 0.26 : 0.18,
      )
    }
  }

  HENESYS_TREES.forEach((tree, i) => {
    const seq = ZONE_SPECIES[tree.zone]
    const idxInZone = zoneCursor[tree.zone]++
    const species = seq[idxInZone % seq.length]
    placeTree(tree.x, sampleHenesysGroundY(tree.x, tree.z), tree.z, tree.scale, species, tree.zone, 1000 + i * 17)
  })
  const park = HENESYS_BUILDINGS.park
  const sy = Math.sin(park.yaw)
  const cy = Math.cos(park.yaw)
  CUPID_PARK_TREE_ANCHORS.forEach((anchor, i) => {
    const x = park.x + anchor.x * cy + anchor.z * sy
    const z = park.z - anchor.x * sy + anchor.z * cy
    const species: TreeSpecies = i % 2 === 0 ? 'meadow' : 'oak'
    placeTree(x, park.y, z, anchor.scale, species, 'park', 4000 + i * 13)
  })

  // Tier counts draw a prefix. Shuffle once without disturbing the placement seed.
  const shuffle = mulberry32(20261219)
  const mixItems = <T,>(items: T[]) => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(shuffle() * (i + 1))
      ;[items[i], items[j]] = [items[j], items[i]]
    }
  }

  const spawn = (
    geo: BufferGeometry,
    material: MeshStandardMaterial,
    items: (Matrix4 | InstanceRecord)[],
    name: string,
    optsSpawn?: { castShadow?: boolean; receiveShadow?: boolean },
  ) => {
    const count = items.length
    const hasNormals = count > 0 && !(items[0] instanceof Matrix4) && Boolean((items[0] as InstanceRecord).normal)
    const hasColors = count > 0 && !(items[0] instanceof Matrix4) && Boolean((items[0] as InstanceRecord).color)
    if (hasNormals) {
      const normals = new Float32Array(Math.max(1, count) * 3)
      for (let i = 0; i < count; i++) {
        const n = (items[i] as InstanceRecord).normal ?? [0, 1, 0]
        normals[i * 3] = n[0]
        normals[i * 3 + 1] = n[1]
        normals[i * 3 + 2] = n[2]
      }
      geo.setAttribute('aInstNormal', new InstancedBufferAttribute(normals, 3))
    }
    const mesh = new InstancedMesh(geo, material, Math.max(1, count))
    mesh.name = name
    mesh.count = count
    mesh.frustumCulled = false
    mesh.castShadow = optsSpawn?.castShadow ?? false
    mesh.receiveShadow = optsSpawn?.receiveShadow ?? false
    for (let i = 0; i < count; i++) {
      const item = items[i]
      if (item instanceof Matrix4) {
        mesh.setMatrixAt(i, item)
      } else {
        mesh.setMatrixAt(i, item.matrix)
        if (hasColors && item.color) mesh.setColorAt(i, item.color)
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    geos.push(geo)
    meshes.push(mesh)
    return mesh
  }

  const bridges = Object.values(HENESYS_BRIDGES)
  const sideSin = Math.sin(park.sideExitLocalYaw)
  const sideCos = Math.cos(park.sideExitLocalYaw)
  const overlapsStone = (x: number, z: number, margin: number) => {
    if (samplePathDist(x, z).dist < 0.675 + margin) return true
    for (const b of bridges) {
      const dx = x - b.cx
      const dz = z - b.cz
      if (Math.abs(dx * b.dx + dz * b.dz) <= b.halfSpan + margin &&
          Math.abs(dx * b.dz - dz * b.dx) <= b.halfW + margin) return true
    }
    // Cupid Park local coordinates. The ring encloses the fountain.
    const lx = (x - park.x) * cy - (z - park.z) * sy
    const lz = (x - park.x) * sy + (z - park.z) * cy
    if (Math.hypot(lx, lz + 0.2) <= 3.265 + margin) return true
    if (lz > 0 && lz <= 5.5 + margin && Math.abs(lx) <= 1.2 + margin) return true
    const along = lx * sideSin + lz * sideCos
    if (along > 0 && along <= 5.4 + margin && Math.abs(lx * sideCos - lz * sideSin) <= 1.1 + margin) return true
    // 公園長椅（r=3.75，角度與 forestCupidPark benchAngles 同步）、外圈柵欄 (r=5.35)
    // 與弧形花圃：草叢/菇叢不可穿座面、柵欄與花圃石緣。
    for (const ang of [1.04, 1.98, 2.4697, -1.04]) {
      if (Math.hypot(lx - Math.sin(ang) * 3.75, lz + 0.2 - Math.cos(ang) * 3.75) < 0.85 + margin) return true
    }
    if (Math.abs(Math.hypot(lx, lz) - 5.35) < margin + 0.15) return true
    for (const bed of CUPID_PARK_FLOWER_BEDS) {
      if (Math.hypot(lx - bed.x, lz - bed.z) < 1.05 + margin * 0.5) return true
    }
    return false
  }

  // 補種 14 處外緣懸崖低矮灌木叢（|x| ∈ [35, 42] 與 z ∈ [42, 47.5]），共用 henesys-leaf（0 額外 Draw Call）
  type OuterRimShrub = {
    readonly x: number
    readonly z: number
    readonly radius: number
    readonly height: number
    readonly palette: Exclude<FlowerZone, null>
  }
  const OUTER_RIM_SHRUB_SPECS: readonly OuterRimShrub[] = [
    // 西側懸崖草坡（|x| ∈ [35, 42]）
    { x: -38.6, z: 9.2, radius: 0.92, height: 0.72, palette: 'parkPink' },
    { x: -37.5, z: 22.8, radius: 1.05, height: 0.82, palette: 'westBlue' },
    { x: -40.6, z: 29.4, radius: 1.12, height: 0.88, palette: 'westBlue' },
    { x: -36.8, z: 36.6, radius: 0.98, height: 0.78, palette: 'windmillCream' },
    { x: -40.4, z: 41.2, radius: 1.08, height: 0.86, palette: 'westBlue' },
    // 南側懸崖高脊（z ∈ [42, 47.5]）
    { x: -27.5, z: 44.6, radius: 1.15, height: 0.90, palette: 'windmillCream' },
    { x: -14.2, z: 45.8, radius: 1.06, height: 0.84, palette: 'westBlue' },
    { x: -1.5, z: 46.2, radius: 1.18, height: 0.92, palette: 'windmillCream' },
    { x: 13.8, z: 45.6, radius: 1.04, height: 0.82, palette: 'eastBend' },
    { x: 28.4, z: 44.2, radius: 1.12, height: 0.86, palette: 'windmillCream' },
    // 東側懸崖草坡（|x| ∈ [35, 42]）
    { x: 38.8, z: 8.8, radius: 0.90, height: 0.70, palette: 'eastBend' },
    { x: 37.2, z: 23.4, radius: 1.04, height: 0.82, palette: 'eastBend' },
    { x: 40.5, z: 31.8, radius: 1.10, height: 0.86, palette: 'parkPink' },
    { x: 38.4, z: 40.2, radius: 1.02, height: 0.80, palette: 'eastBend' },
  ]
  const shrubRng = mulberry32(20261225)
  const placedOuterShrubs: OuterRimShrub[] = []
  for (const spec of OUTER_RIM_SHRUB_SPECS) {
    if (sampleRiverInfo(spec.x, spec.z).bankDist < 0.8) continue
    if (overlapsStone(spec.x, spec.z, 0.85)) continue
    if (spec.z < northWallZ(spec.x) + 1.4) continue
    const centerGround = sampleHenesysGroundY(spec.x, spec.z)
    if (centerGround < -3.0) continue
    if (isInBuildingFootprint(spec.x, spec.z, 0.8)) continue
    if (HENESYS_TREES.some(t => Math.hypot(spec.x - t.x, spec.z - t.z) < 1.8)) continue
    placedOuterShrubs.push(spec)
    const centerY = centerGround + spec.height * 0.34
    // 外圈 8 片低貼地蓬鬆葉 + 內頂 4 片拱冠葉
    for (let k = 0; k < 12; k++) {
      const isCrown = k >= 8
      const ang = (isCrown ? (k - 8) * (Math.PI * 0.5) : k * (Math.PI * 0.25)) + (shrubRng() - 0.5) * 0.42
      const rad = spec.radius * (isCrown ? (0.10 + shrubRng() * 0.22) : (0.34 + shrubRng() * 0.36))
      const lx = spec.x + Math.cos(ang) * rad
      const lz = spec.z + Math.sin(ang) * rad
      const ly = sampleHenesysGroundY(lx, lz) - 0.08 + (isCrown ? spec.height * 0.22 : 0)
      const w = (isCrown ? 1.05 : 1.18) * (0.78 + shrubRng() * 0.36) * spec.radius
      const h = (isCrown ? 0.92 : 0.76) * (0.82 + shrubRng() * 0.32) * spec.height
      placeCrownLeaf(
        leaves,
        lx, ly, lz,
        w, h,
        ang + Math.PI * 0.5 + (shrubRng() - 0.5) * 0.65,
        isCrown ? (-0.18 + shrubRng() * 0.26) : (-0.38 + shrubRng() * 0.24),
        spec.x, centerY, spec.z, spec.radius * 1.15, shrubRng(),
      )
    }
  }

  // 1) 50 棵真 3D 有機雕塑粗樹幹＋盤根板根＋藏葉粗主枝合併為單一 Mesh（1 Draw Call）
  const trunkGeo = new BufferGeometry()
  trunkGeo.setAttribute('position', new Float32BufferAttribute(trunkAcc.pos, 3))
  trunkGeo.setAttribute('normal', new Float32BufferAttribute(trunkAcc.nrm, 3))
  trunkGeo.setAttribute('uv', new Float32BufferAttribute(trunkAcc.uv, 2))
  trunkGeo.setAttribute('color', new Float32BufferAttribute(trunkAcc.col, 3))
  trunkGeo.setIndex(trunkAcc.idx)
  trunkGeo.computeBoundingSphere()
  geos.push(trunkGeo)

  // 注意：若由 opts.pbr.create 建立，嚴禁加入 mats 陣列，避免與 pbr.dispose() 發生 Double-Dispose
  const barkMat = opts.pbr
    ? opts.pbr.create({
        kind: 'ancient-bark',
        vertexColors: true,
        roughness: 0.9,
        metalness: 0,
        tileScale: 0.65,
        color: 0xb8906e,
        albedoStrength: 0.85,
        normalScale: 0.95,
      })
    : (() => {
        const m = new MeshStandardMaterial({ color: 0x8f6b4e, vertexColors: true, roughness: 0.9, metalness: 0 })
        mats.push(m)
        return m
      })()

  const trunkMesh = new Mesh(trunkGeo, barkMat)
  trunkMesh.name = 'trunks'
  trunkMesh.castShadow = true
  trunkMesh.receiveShadow = true
  trunkMesh.frustumCulled = false
  root.add(trunkMesh)

  // 2) 50 棵樹的 Soft-Billboard 蓬鬆立體葉雲團合併為單一 InstancedMesh（1 Draw Call）
  // 核心包枝／冠頂葉雲在前（~78%），外緣增厚葉雲在後，確保 low 檔保留 ≥ 75% 時每棵樹依然完整飽滿不裸枝
  const crownShuffle = mulberry32(20261227)
  const mixCrown = <T,>(items: T[]) => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(crownShuffle() * (i + 1))
      ;[items[i], items[j]] = [items[j], items[i]]
    }
  }
  mixCrown(crownCore)
  mixCrown(crownExtra)
  const crownBillboards = [...crownCore, ...crownExtra]
  const crownGeo = crownBillboardGeo(0.09)
  const crownCount = crownBillboards.length
  const crownNormals = new Float32Array(Math.max(1, crownCount) * 3)
  const crownSpins = new Float32Array(Math.max(1, crownCount))
  for (let i = 0; i < crownCount; i++) {
    const c = crownBillboards[i]
    crownNormals[i * 3] = c.normal[0]
    crownNormals[i * 3 + 1] = c.normal[1]
    crownNormals[i * 3 + 2] = c.normal[2]
    crownSpins[i] = c.spin
  }
  crownGeo.setAttribute('aCrownNormal', new InstancedBufferAttribute(crownNormals, 3))
  crownGeo.setAttribute('aCardSpin', new InstancedBufferAttribute(crownSpins, 1))
  const crownBillboardMesh = new InstancedMesh(crownGeo, crownBillboardMat, Math.max(1, crownCount))
  crownBillboardMesh.name = 'henesys-crown-billboard'
  crownBillboardMesh.count = crownCount
  crownBillboardMesh.frustumCulled = false
  crownBillboardMesh.castShadow = false
  crownBillboardMesh.receiveShadow = true
  for (let i = 0; i < crownCount; i++) {
    const c = crownBillboards[i]
    crownBillboardMesh.setMatrixAt(i, c.matrix)
    crownBillboardMesh.setColorAt(i, c.color)
  }
  crownBillboardMesh.instanceMatrix.needsUpdate = true
  if (crownBillboardMesh.instanceColor) crownBillboardMesh.instanceColor.needsUpdate = true
  geos.push(crownGeo)
  meshes.push(crownBillboardMesh)
  root.add(crownBillboardMesh)

  mixItems(leaves)
  const leafGeo = archedLeafCard(0.18)
  const leafMesh = spawn(leafGeo, leafMat, leaves, 'henesys-leaf')
  root.add(leafMesh)

  const heroCards: InstanceRecord[] = []
  for (const anchor of HERO_HOUSE_CANOPY_ANCHORS) {
    const n = Math.round(28 * anchor.density)
    const refR = Math.max(anchor.rx, anchor.ry, anchor.rz)
    for (let i = 0; i < n; i++) {
      const x = anchor.x + (rng() * 2 - 1) * anchor.rx
      const y = anchor.y + (rng() * 2 - 1) * anchor.ry
      const z = anchor.z + (rng() * 2 - 1) * anchor.rz
      placeCrownLeaf(
        heroCards,
        x, y, z,
        0.85 + rng() * 0.45, 0.55 + rng() * 0.35,
        rng() * Math.PI * 2, -0.6 + rng() * 0.4,
        anchor.x, anchor.y, anchor.z, refR, rng(),
      )
    }
  }
  // Low, overlapping sprays around the windows leave the bridge and door clear.
  const beds: InstanceRecord[] = []
  const garden = mulberry32(31209)
  for (const [x, z] of [[-4.35, 4.25], [4.35, 4.25], [-2.6, 10], [2.7, 10], [0.2, 10.4]]) {
    const centerY = sampleHenesysGroundY(x, z) + 0.15
    for (let i = 0; i < 14; i++) {
      const px = x + (garden() - 0.5) * 1.35
      const pz = z + (garden() - 0.5) * 0.95
      const base = sampleHenesysGroundY(px, pz)
      placeCrownLeaf(
        beds,
        px, base - 0.07, pz,
        1.1, 0.58 + garden() * 0.54,
        garden() * Math.PI, -0.28,
        x, centerY, z, 0.85, garden(),
      )
    }
  }
  canopyRoot.add(spawn(archedLeafCard(0.16), leafMat, beds, 'cabin-leaf'))
  const heroMesh = spawn(archedLeafCard(0.19), canopyMat, heroCards, 'hero-canopy')
  canopyRoot.add(heroMesh)

  // 草海與 4 處成片主題花海（延伸至真正懸崖邊緣，嚴格保留所有公園長椅、道路、建築與水岸的淨空排除邏輯）
  const grassItems: InstanceRecord[] = []
  const flowerItems: InstanceRecord[] = []

  const grassSunCol = new Color(0xdce886)
  const grassFreshCol = new Color(0xa2d670)
  const grassShadeCol = new Color(0x69ab72)

  // 樹蔭遮罩（靠近村樹與公園樹的草偏清涼樹蔭青綠）
  const treeShadeCenters: readonly (readonly [number, number, number])[] = [
    ...HENESYS_TREES.map(t => [t.x, t.z, 2.8 * t.scale] as const),
    ...CUPID_PARK_TREE_ANCHORS.map(a => [
      park.x + a.x * cy + a.z * sy,
      park.z - a.x * sy + a.z * cy,
      2.4 * a.scale,
    ] as const),
  ]

  // 覆蓋全境地形頂面至懸崖邊緣（x ∈ [-43.2, 43.2], z ∈ [3.4, 48.2]），左右對稱且不越過地形急墜邊線（|x|=43.5, z=48.30）
  const GRASS_X_MIN = -43.2
  const GRASS_X_MAX = 43.2
  const GRASS_Z_MIN = 3.4
  const GRASS_Z_MAX = 48.2
  const GRASS_NX = Math.round((GRASS_X_MAX - GRASS_X_MIN) / 0.5)
  const GRASS_NZ = Math.round((GRASS_Z_MAX - GRASS_Z_MIN) / 0.5)
  for (let iz = 0; iz <= GRASS_NZ; iz++) {
    const z = GRASS_Z_MIN + (GRASS_Z_MAX - GRASS_Z_MIN) * (iz / GRASS_NZ)
    for (let ix = 0; ix <= GRASS_NX; ix++) {
      const x = GRASS_X_MIN + (GRASS_X_MAX - GRASS_X_MIN) * (ix / GRASS_NX)
      const jx = clamp(x + (rng() - 0.5) * 0.28, -43.34, 43.34)
      const jz = clamp(z + (rng() - 0.5) * 0.28, GRASS_Z_MIN, 48.22)
      // 外圍區（|x| > 33 || z > 39）平滑過渡至 ~55% 保留率，避免稀釋中心區密度並維持流暢 FPS
      const outerT = Math.max(smoothstep(32.5, 36.5, Math.abs(jx)), smoothstep(38.5, 42.5, jz))
      if (outerT > 0 && rng() > 1.0 - 0.45 * outerT) continue
      const river = sampleRiverInfo(jx, jz)
      if (river.bankDist < 0.2) continue
      const y = sampleHenesysGroundY(jx, jz)
      if (y < -3.2) continue
      if (overlapsStone(jx, jz, 0.55)) continue
      // 小屋本體與門廊/石板區排除：草不可穿牆腳、地板邊與門前石板（小屋中心 (0,5.55)、底座半徑 3.94）
      if (Math.hypot(jx, jz - 5.55) < 4.45) continue
      // Keep the tufts clear of the drop at the northern bank.
      if (jz < northWallZ(jx) + 1.0) continue
      if (Math.abs(jx) < 1.9 && jz > -1.2 && jz < 3.4) continue
      let blocked = false
      for (const b of Object.values(HENESYS_BUILDINGS)) {
        if (b.wallR <= 0) continue
        if (Math.hypot(jx - b.x, jz - b.z) < b.footprintR * 0.92) blocked = true
      }
      if (blocked) continue
      if (isInBuildingFootprint(jx, jz) && Math.hypot(jx - park.x, jz - park.z) > park.footprintR) continue

      const pathDist = samplePathDist(jx, jz).dist
      // BOTW 生態高度梯度：近石路低矮 0.44–0.65，中遠坡及膝茂密 0.85–1.32；外圍崖邊草帶自然加高 1.15x
      const ecoT = smoothstep(1.35, 6.2, pathDist)
      const hLow = 0.44 + rng() * 0.21
      const hHigh = 0.85 + rng() * 0.47
      const ecoHeight = hLow + (hHigh - hLow) * ecoT
      const rimHeightBoost = 1.0 + 0.15 * outerT
      const rimWidthBoost = 1.0 + 0.08 * outerT
      const wScale = (0.58 + rng() * 0.34) * (0.78 + 0.32 * ecoT)

      // 4 處成片主題花海色帶判定（徹底取代全場胡椒鹽散點）
      const meadow = sampleFlowerMeadow(jx, jz)
      const flowerRoll = rng()
      const isFlower = meadow.zone !== null
        ? flowerRoll < (0.30 + meadow.weight * 0.50)
        : flowerRoll > 0.992

      dummy.position.set(jx, y, jz)
      dummy.rotation.set(0, rng() * Math.PI * 2, 0)
      if (isFlower) {
        const fs = (0.50 + rng() * 0.32) * (0.82 + 0.28 * ecoT) * (1.0 + 0.10 * outerT)
        dummy.scale.set(fs, fs * (0.86 + rng() * 0.34), fs)
      } else {
        dummy.scale.set(wScale * rimWidthBoost, ecoHeight * 0.68 * rimHeightBoost, wScale * rimWidthBoost)
      }
      dummy.updateMatrix()

      const normal = sampleBlendedGroundNormal(jx, jz)

      if (isFlower) {
        const pal = meadow.zone ? FLOWER_PALETTES[meadow.zone] : FLOWER_PALETTES.parkPink
        const baseHex = pal[Math.floor(rng() * pal.length)]
        const fCol = new Color(baseHex).multiplyScalar(0.92 + rng() * 0.14)
        flowerItems.push({ matrix: dummy.matrix.clone(), color: fCol, normal })
      } else {
        // 大尺度低頻雜訊草海色帶（暖日黃綠／嫩翠綠／樹蔭青綠）
        const macro = 0.5
          + 0.28 * Math.sin(jx * 0.13 + jz * 0.11 + 0.4)
          + 0.16 * Math.cos(jx * 0.08 - jz * 0.16 + 1.3)
          + 0.08 * Math.sin((jx - jz) * 0.21)
        let shade = 0
        for (let t = 0; t < treeShadeCenters.length; t++) {
          const [tx, tz, tr] = treeShadeCenters[t]
          const d = Math.hypot(jx - tx, jz - tz)
          if (d < tr) shade = Math.max(shade, 1.0 - d / tr)
        }
        const riverCool = 1.0 - smoothstep(0.2, 2.2, river.bankDist)
        const coolW = clamp(shade * 0.78 + riverCool * 0.38, 0, 1)
        const gCol = new Color().lerpColors(grassFreshCol, grassSunCol, smoothstep(0.28, 0.82, macro))
        gCol.lerp(grassShadeCol, coolW * 0.72)
        gCol.multiplyScalar(0.93 + rng() * 0.14)
        grassItems.push({ matrix: dummy.matrix.clone(), color: gCol, normal })
      }
    }
  }
  // 在外緣低矮灌木叢周圍補種草坡邊界小花叢，共用 henesys-flower（0 額外 Draw Call）
  for (const spec of placedOuterShrubs) {
    const pal = FLOWER_PALETTES[spec.palette]
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * Math.PI * 2 + (shrubRng() - 0.5) * 0.55
      const rad = spec.radius * (0.62 + shrubRng() * 0.92)
      const fx = clamp(spec.x + Math.cos(ang) * rad, -43.25, 43.25)
      const fz = clamp(spec.z + Math.sin(ang) * rad, GRASS_Z_MIN, 48.18)
      if (sampleRiverInfo(fx, fz).bankDist < 0.35) continue
      if (overlapsStone(fx, fz, 0.55)) continue
      if (fz < northWallZ(fx) + 1.0) continue
      const fy = sampleHenesysGroundY(fx, fz)
      if (fy < -3.0) continue
      const fs = 0.62 + shrubRng() * 0.34
      dummy.position.set(fx, fy, fz)
      dummy.rotation.set(0, shrubRng() * Math.PI * 2, 0)
      dummy.scale.set(fs, fs * (0.88 + shrubRng() * 0.32), fs)
      dummy.updateMatrix()
      const baseHex = pal[Math.floor(shrubRng() * pal.length)]
      const fCol = new Color(baseHex).multiplyScalar(0.93 + shrubRng() * 0.14)
      flowerItems.push({ matrix: dummy.matrix.clone(), color: fCol, normal: sampleBlendedGroundNormal(fx, fz) })
    }
  }
  mixItems(grassItems)
  mixItems(flowerItems)
  const grassMesh = spawn(starTuft(0.66, GRASS_Y_BASE, 0.115), grassMat, grassItems, 'henesys-grass', {
    castShadow: false,
    receiveShadow: true,
  })
  const flowerMesh = spawn(starTuft(0.80, GRASS_Y_BASE, 0.105), flowerMat, flowerItems, 'henesys-flower', {
    castShadow: false,
    receiveShadow: true,
  })
  root.add(grassMesh, flowerMesh)

  // 獨立種子點綴向日葵（邱比特公園周邊向陽花圃與草坡）與發光蕨類（河岸樹蔭與林緣），不擾動原有植栽分佈。
  const floraRng = mulberry32(20261221)
  const isClearForAccent = (x: number, z: number, margin: number, minBankDist: number) => {
    const rv = sampleRiverInfo(x, z)
    if (rv.bankDist < minBankDist) return false
    const y = sampleHenesysGroundY(x, z)
    if (y < -3.0) return false
    if (overlapsStone(x, z, margin)) return false
    if (Math.hypot(x, z - 5.55) < 4.7) return false
    if (z < northWallZ(x) + 1.1) return false
    if (Math.abs(x) < 1.9 && z > -1.2 && z < 3.4) return false
    for (const b of Object.values(HENESYS_BUILDINGS)) {
      if (b.wallR <= 0) continue
      if (Math.hypot(x - b.x, z - b.z) < b.footprintR + 0.35) return false
    }
    if (isInBuildingFootprint(x, z) && Math.hypot(x - park.x, z - park.z) > park.footprintR) return false
    return true
  }

  const sunflowerMats: Matrix4[] = []
  const sunflowerPts: [number, number][] = []
  // 1) 邱比特公園拱門內側兩處矮磚花圃各點綴 3 株向日葵（錯開現有蘑菇叢）。
  for (const bed of CUPID_PARK_FLOWER_BEDS) {
    const bx = park.x + bed.x * cy + bed.z * sy
    const bz = park.z - bed.x * sy + bed.z * cy
    for (const [dx, dz, s] of [[-0.22, -0.22, 0.78], [0.24, -0.18, 0.84], [0.02, 0.22, 0.74]] as const) {
      const px = bx + dx
      const pz = bz + dz
      dummy.position.set(px, park.y + 0.14, pz)
      dummy.rotation.set(0, floraRng() * Math.PI, 0)
      dummy.scale.set(s, s * (0.95 + floraRng() * 0.2), s)
      dummy.updateMatrix()
      sunflowerMats.push(dummy.matrix.clone())
      sunflowerPts.push([px, pz])
    }
  }
  // 2) 邱比特公園周邊向陽草坡採樣 28 株（總計 34 株，嚴格避開道路、長椅、柵欄與水岸）。
  for (let tries = 0; tries < 900 && sunflowerMats.length < 34; tries++) {
    const ang = floraRng() * Math.PI * 2
    const rad = 3.8 + Math.sqrt(floraRng()) * 7.8
    const px = park.x + Math.cos(ang) * rad
    const pz = park.z + Math.sin(ang) * rad
    if (px < -32 || px > 28 || pz < 4.5 || pz > 34) continue
    if (!isClearForAccent(px, pz, 0.65, 0.65)) continue
    if (sunflowerPts.some(([ox, oz]) => Math.hypot(px - ox, pz - oz) < 0.72)) continue
    const py = sampleHenesysGroundY(px, pz)
    const s = 0.78 + floraRng() * 0.32
    dummy.position.set(px, py - 0.03, pz)
    dummy.rotation.set(0, floraRng() * Math.PI, 0)
    dummy.scale.set(s, s * (0.94 + floraRng() * 0.24), s)
    dummy.updateMatrix()
    sunflowerMats.push(dummy.matrix.clone())
    sunflowerPts.push([px, pz])
  }

  const fernMats: Matrix4[] = []
  const fernPts: [number, number][] = []
  // 1) 河岸陰涼水際採樣 24 株發光蕨類（嚴格避開道路、橋面與建築）。
  for (let tries = 0; tries < 900 && fernMats.length < 24; tries++) {
    const px = -30 + floraRng() * 58
    const pz = 8 + floraRng() * 20
    const rv = sampleRiverInfo(px, pz)
    if (rv.bankDist < 0.32 || rv.bankDist > 1.95) continue
    if (!isClearForAccent(px, pz, 0.6, 0.32)) continue
    if (fernPts.some(([ox, oz]) => Math.hypot(px - ox, pz - oz) < 0.85)) continue
    const py = sampleHenesysGroundY(px, pz)
    const s = 0.68 + floraRng() * 0.34
    dummy.position.set(px, py - 0.03, pz)
    dummy.rotation.set(0, floraRng() * Math.PI, 0)
    dummy.scale.set(s, s * (0.82 + floraRng() * 0.26), s)
    dummy.updateMatrix()
    fernMats.push(dummy.matrix.clone())
    fernPts.push([px, pz])
  }
  // 2) 林緣與樹蔭下採樣補足至 44 株發光蕨類。
  for (let tries = 0; tries < 900 && fernMats.length < 44; tries++) {
    const tree = HENESYS_TREES[Math.floor(floraRng() * HENESYS_TREES.length)]
    const ang = floraRng() * Math.PI * 2
    const rad = 0.7 + floraRng() * 1.85
    const px = tree.x + Math.cos(ang) * rad
    const pz = tree.z + Math.sin(ang) * rad
    if (px < -34 || px > 34 || pz < 4.5 || pz > 42) continue
    if (!isClearForAccent(px, pz, 0.6, 0.32)) continue
    if (fernPts.some(([ox, oz]) => Math.hypot(px - ox, pz - oz) < 0.85)) continue
    const py = sampleHenesysGroundY(px, pz)
    const s = 0.66 + floraRng() * 0.34
    dummy.position.set(px, py - 0.03, pz)
    dummy.rotation.set(0, floraRng() * Math.PI, 0)
    dummy.scale.set(s, s * (0.82 + floraRng() * 0.26), s)
    dummy.updateMatrix()
    fernMats.push(dummy.matrix.clone())
    fernPts.push([px, pz])
  }

  mixItems(sunflowerMats)
  mixItems(fernMats)
  const sunflowerMesh = spawn(crossedTuft(), sunflowerMat, sunflowerMats, 'henesys-sunflower', {
    castShadow: false,
    receiveShadow: false,
  })
  sunflowerMesh.userData.noShadow = true
  sunflowerMesh.userData.noAo = true
  const fernMesh = spawn(crossedTuft(), fernGlowMat, fernMats, 'henesys-fern-glow', {
    castShadow: false,
    receiveShadow: false,
  })
  fernMesh.userData.noShadow = true
  fernMesh.userData.noAo = true
  root.add(sunflowerMesh, fernMesh)

  // 菇帽、奶油色斑點和朝不同方向舒展的紅楓合成一個實例，側看也有厚度。
  const sprig: BufferGeometry[] = []
  const tint = (geo: BufferGeometry, hex: number) => {
    const color = new Color(hex)
    const colors = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
    sprig.push(geo)
  }
  tint(new LatheGeometry([
    new Vector2(0.075, -0.06), new Vector2(0.1, 0.06), new Vector2(0.062, 0.19), new Vector2(0.082, 0.24),
  ], 10), 0xffebbb)
  tint(new LatheGeometry([
    new Vector2(0, 0.23), new Vector2(0.17, 0.19), new Vector2(0.205, 0.22), new Vector2(0.17, 0.296),
    new Vector2(0.1, 0.35), new Vector2(0, 0.37),
  ], 14), 0xf87823)
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4
    tint(new SphereGeometry(0.037, 8, 5).scale(1.2, 0.36, 1).rotateX(0.66)
      .translate(0, 0.318, 0.135).rotateY(a), 0xffefcb)
  }
  const maple = new Shape([
    [0, 0], [-0.024, 0.08], [-0.102, 0.10], [-0.078, 0.134], [-0.144, 0.196], [-0.062, 0.18],
    [-0.086, 0.27], [-0.03, 0.22], [0, 0.338], [0.03, 0.22], [0.086, 0.27], [0.062, 0.18],
    [0.144, 0.196], [0.078, 0.134], [0.102, 0.10], [0.024, 0.08],
  ].map(([x, y]) => new Vector2(x, y)))
  for (let i = 0; i < 6; i++) {
    const leaf = new ShapeGeometry(maple)
    const p = leaf.attributes.position
    for (let j = 0; j < p.count; j++) p.setZ(j, 0.48 * Math.abs(p.getX(j)) - 0.8 * p.getY(j) ** 2)
    leaf.computeVertexNormals()
    leaf.rotateX(i % 2 ? 1.06 : 1.34).translate(0, -0.02, 0.054).rotateY(i * Math.PI / 3)
    tint(leaf, [0xd93518, 0xbd241a, 0xff6e1e][i % 3])
  }
  const clusters: Matrix4[] = []
  for (const bed of CUPID_PARK_FLOWER_BEDS) {
    const x = park.x + bed.x * cy + bed.z * sy
    const z = park.z - bed.x * sy + bed.z * cy
    // 矮磚花圃的土面高於公園地面約 0.15 m。
    for (const [dx, dz, scale] of [[0, -0.1, 1.18], [-0.29, 0.14, 0.76], [0.28, 0.12, 0.86]]) {
      dummy.position.set(x + dx, park.y + 0.145, z + dz)
      dummy.rotation.set(0, dx * 4, 0)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      clusters.push(dummy.matrix.clone())
    }
  }
  for (const [cx, cz, radius] of [[-15.4, 16.2, 1.6], [-14.2, 13.4, 1.2]]) {
    for (let i = 0; i < 15; i++) {
      const angle = i * 2.4
      const r = Math.sqrt(i / 15) * radius
      const x = cx + Math.cos(angle) * r
      const z = cz + Math.sin(angle) * r
      if (overlapsStone(x, z, 0.44) || Math.hypot(x - park.x, z - park.z) > 4.95) continue
      dummy.position.set(x, sampleHenesysGroundY(x, z), z)
      dummy.rotation.set(0, angle, 0)
      dummy.scale.setScalar(0.75 + rng() * 0.55)
      dummy.updateMatrix()
      clusters.push(dummy.matrix.clone())
    }
  }
  const clusterMat = opts.pbr
    ? opts.pbr.create({ kind: 'mushroom-cap', vertexColors: true, roughness: 0.78, metalness: 0, normalScale: 0.4, tileScale: 2.4, albedoStrength: 0.65, subsurface: 0.12 })
    : (() => { const m = make(0.78, 0); m.vertexColors = true; return m })()
  const mushrooms = spawn(mergeGeometries(sprig)!, clusterMat, clusters, 'henesys-maple-mushrooms', {
    castShadow: true,
    receiveShadow: true,
  })
  for (const part of sprig) part.dispose()
  root.add(mushrooms)

  const vines: Matrix4[] = []
  for (let x = -28; x <= 28; x += 1.8) {
    const z = northWallZ(x)
    if (Math.hypot(x, z + 0.15 - 5.55) < 5.0) continue
    const y = sampleHenesysGroundY(x, z) - 0.03
    for (let k = 0; k < 2; k++) {
      dummy.position.set(x + (rng() - 0.5) * 0.4, y, z - 0.18)
      dummy.rotation.set(0.15, rng() * 0.4, 0)
      dummy.scale.set(0.7, 1.1 + rng() * 0.6, 1)
      dummy.updateMatrix()
      vines.push(dummy.matrix.clone())
    }
  }
  const vineMesh = spawn(card('top'), vineMat, vines.filter((_, i) => i % 2 === 0), 'henesys-vine', {
    castShadow: false,
    receiveShadow: false,
  })
  const ivyMesh = spawn(card('top'), ivyMat, vines.filter((_, i) => i % 2 === 1), 'henesys-ivy', {
    castShadow: false,
    receiveShadow: false,
  })
  root.add(vineMesh, ivyMesh)

  // GPU 驅動「飄落花瓣、蒲公英絨毛與飛葉」系統（+1 Draw Call，0 CPU 迴圈，high:148 / mid:88 / low:44）
  const DRIFT_MAX = 184
  const driftRng = mulberry32(20261224)
  type DriftSeed = {
    ox: number; oy: number; oz: number
    phase: number; speed: number; scale: number; kind: number
    r: number; g: number; b: number
  }
  const driftSeeds: DriftSeed[] = []
  const petalZones: readonly (readonly [number, number, number])[] = [
    [park.x, park.z, 9.0],
    [-14.2, 28.5, 7.5],
    [-2.5, 23.8, 7.5],
    [19.5, 14.5, 7.5],
  ]
  const tmpColor = new Color()
  // 64 粉白花瓣（kind = 0）
  for (let i = 0; i < 64; i++) {
    const [zx, zz, zr] = petalZones[i % petalZones.length]
    const ang = driftRng() * Math.PI * 2
    const rad = Math.sqrt(driftRng()) * zr
    const px = zx + Math.cos(ang) * rad
    const pz = zz + Math.sin(ang) * rad
    const gy = sampleHenesysGroundY(px, pz)
    tmpColor.setHex([0xffd8e8, 0xfff5f9, 0xffc2d8, 0xffe8f2][Math.floor(driftRng() * 4)])
    driftSeeds.push({
      ox: px, oy: gy + 2.4 + driftRng() * 2.4, oz: pz,
      phase: driftRng(),
      speed: 0.065 + driftRng() * 0.045,
      scale: 0.075 + driftRng() * 0.045,
      kind: 0,
      r: tmpColor.r, g: tmpColor.g, b: tmpColor.b,
    })
  }
  // 80 金白蒲公英絨毛（kind = 1：前 48 顆涵蓋核心村莊草坡，後 32 顆延伸涵蓋東西南外圍草坡至懸崖邊緣）
  for (let i = 0; i < 80; i++) {
    let px = 0
    let pz = 0
    if (i < 48) {
      px = -28 + driftRng() * 56
      pz = Math.max(6.5 + driftRng() * 31, northWallZ(px) + 1.4)
    } else {
      for (let tries = 0; tries < 24; tries++) {
        px = -41.8 + driftRng() * 83.6
        pz = 6.0 + driftRng() * 41.0
        if ((Math.abs(px) > 26 || pz > 35) && pz >= northWallZ(px) + 1.5 && sampleHenesysGroundY(px, pz) > -3.0) break
      }
      pz = Math.max(pz, northWallZ(px) + 1.5)
    }
    const gy = sampleHenesysGroundY(px, pz)
    tmpColor.setHex([0xfff7d6, 0xfffdf2, 0xffeeb8][Math.floor(driftRng() * 3)])
    driftSeeds.push({
      ox: px, oy: gy + 0.55 + driftRng() * 1.85, oz: pz,
      phase: driftRng(),
      speed: 0.055 + driftRng() * 0.04,
      scale: 0.068 + driftRng() * 0.038,
      kind: 1,
      r: tmpColor.r, g: tmpColor.g, b: tmpColor.b,
    })
  }
  // 40 樹下嫩綠飛葉（kind = 2）
  for (let i = 0; i < 40; i++) {
    const tree = HENESYS_TREES[Math.floor(driftRng() * HENESYS_TREES.length)]
    const ang = driftRng() * Math.PI * 2
    const rad = 0.6 + driftRng() * 2.2 * tree.scale
    const px = tree.x + Math.cos(ang) * rad
    const pz = tree.z + Math.sin(ang) * rad
    const gy = sampleHenesysGroundY(px, pz)
    tmpColor.setHex([0xb4df6c, 0x92cc5e, 0xd4ea84][Math.floor(driftRng() * 3)])
    driftSeeds.push({
      ox: px, oy: gy + 2.8 + driftRng() * 2.0 * tree.scale, oz: pz,
      phase: driftRng(),
      speed: 0.07 + driftRng() * 0.045,
      scale: 0.095 + driftRng() * 0.05,
      kind: 2,
      r: tmpColor.r, g: tmpColor.g, b: tmpColor.b,
    })
  }
  mixItems(driftSeeds)

  const driftGeo = driftDiamondGeo()
  const aOrigin = new Float32Array(DRIFT_MAX * 3)
  const aParams = new Float32Array(DRIFT_MAX * 4)
  const aTint = new Float32Array(DRIFT_MAX * 3)
  for (let i = 0; i < DRIFT_MAX; i++) {
    const s = driftSeeds[i]
    aOrigin[i * 3] = s.ox
    aOrigin[i * 3 + 1] = s.oy
    aOrigin[i * 3 + 2] = s.oz
    aParams[i * 4] = s.phase
    aParams[i * 4 + 1] = s.speed
    aParams[i * 4 + 2] = s.scale
    aParams[i * 4 + 3] = s.kind
    aTint[i * 3] = s.r
    aTint[i * 3 + 1] = s.g
    aTint[i * 3 + 2] = s.b
  }
  driftGeo.setAttribute('aOrigin', new InstancedBufferAttribute(aOrigin, 3))
  driftGeo.setAttribute('aParams', new InstancedBufferAttribute(aParams, 4))
  driftGeo.setAttribute('aTint', new InstancedBufferAttribute(aTint, 3))
  geos.push(driftGeo)

  const driftMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    fog: true,
    uniforms: UniformsUtils.merge([
      UniformsLib.fog,
      {
        uWind: { value: 0 },
        uGust: { value: 0 },
        uWindDir: { value: WIND_DIR.clone() },
        uSunColor: { value: DEFAULT_SUN_COLOR.clone() },
        uNight: { value: 0 },
        uDusk: { value: 0 },
        uStorm: { value: 0 },
      },
    ]),
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec3 aOrigin;
      attribute vec4 aParams;
      attribute vec3 aTint;
      uniform float uWind;
      uniform float uGust;
      uniform vec2 uWindDir;
      uniform float uStorm;
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vKind;
      varying float vAlpha;
      varying float vSpinLight;
      void main() {
        float phase = aParams.x;
        float speed = aParams.y;
        float baseScale = aParams.z;
        float kind = aParams.w;
        float gustBoost = clamp( uGust * 0.14 + uStorm * 0.55, 0.0, 1.4 );
        float life = fract( uWind * speed * ( 1.0 + gustBoost * 0.35 ) + phase );
        float fade = smoothstep( 0.0, 0.14, life ) * ( 1.0 - smoothstep( 0.84, 1.0, life ) );
        vec2 wDir = uWindDir;
        vec2 wPerp = vec2( -wDir.y, wDir.x );
        float seed = phase * 62.8318;
        vec3 center = aOrigin;
        if ( kind < 0.5 ) {
          // 粉白花瓣：螺旋飄落 + 輕微順風飄移
          float spiralAng = life * 9.5 + seed;
          float spiralR = 0.55 + 0.35 * sin( life * 4.2 + seed );
          center.xz += wDir * ( life * ( 3.2 + gustBoost * 3.8 ) )
                     + vec2( cos( spiralAng ), sin( spiralAng ) ) * spiralR;
          center.y -= life * 3.4 - 0.22 * sin( life * 8.0 + seed );
        } else if ( kind < 1.5 ) {
          // 金白蒲公英絨毛：隨 uWindDir / uGust 乘風揚起與波浪浮游
          float travel = ( life - 0.25 ) * ( 5.8 + gustBoost * 5.2 );
          float weave = sin( life * 6.5 + seed ) * 0.95;
          float lift = sin( life * 4.8 + seed * 0.7 ) * 0.65 + life * ( 0.75 + gustBoost * 0.9 );
          center.xz += wDir * travel + wPerp * weave;
          center.y += lift;
        } else {
          // 樹下嫩綠飛葉：打轉飄散
          float spin = life * 7.8 + seed;
          center.xz += wDir * ( life * ( 2.6 + gustBoost * 3.2 ) )
                     + wPerp * ( sin( spin ) * 0.85 );
          center.y -= life * 3.6 - 0.28 * cos( spin * 1.4 );
        }
        // 雙軸翻滾旋轉
        float rx = uWind * ( kind < 1.5 && kind > 0.5 ? 1.1 : 2.6 ) + seed;
        float ry = uWind * ( kind < 1.5 && kind > 0.5 ? 1.5 : 3.2 ) + seed * 1.37;
        float cx = cos( rx ), sx = sin( rx );
        float cy = cos( ry ), sy = sin( ry );
        vec3 lp = position * ( baseScale * ( 0.35 + 0.65 * fade ) );
        lp = vec3( lp.x, lp.y * cx - lp.z * sx, lp.y * sx + lp.z * cx );
        lp = vec3( lp.x * cy + lp.z * sy, lp.y, -lp.x * sy + lp.z * cy );
        vec4 mvPosition = viewMatrix * modelMatrix * vec4( center + lp, 1.0 );
        gl_Position = projectionMatrix * mvPosition;
        vUv = uv;
        vTint = aTint;
        vKind = kind;
        vAlpha = fade;
        vSpinLight = 0.78 + 0.22 * abs( cx * cy );
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform vec3 uSunColor;
      uniform float uNight;
      uniform float uDusk;
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vKind;
      varying float vAlpha;
      varying float vSpinLight;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float shape = 0.0;
        vec3 col = vTint;
        if ( vKind < 0.5 ) {
          // 柔和花瓣輪廓
          float d = length( vec2( p.x * 1.25, p.y - 0.08 * p.x * p.x ) );
          shape = 1.0 - smoothstep( 0.58, 0.96, d );
          col = mix( vTint * vec3( 1.0, 0.86, 0.92 ), vec3( 1.0, 0.98, 0.99 ), smoothstep( -0.3, 0.7, p.y ) * 0.45 );
        } else if ( vKind < 1.5 ) {
          // 蒲公英絨毛：發亮核心 + 柔軟羽暈
          float d = length( p );
          float core = 1.0 - smoothstep( 0.08, 0.36, d );
          float fluff = ( 1.0 - smoothstep( 0.25, 0.96, d ) ) * 0.65;
          shape = clamp( core + fluff, 0.0, 1.0 );
        } else {
          // 嫩綠飛葉輪廓 + 淡淡中肋明暗
          float d = length( vec2( p.x * 1.65, p.y ) );
          shape = 1.0 - smoothstep( 0.55, 0.95, d );
          float vein = 1.0 - smoothstep( 0.0, 0.14, abs( p.x ) );
          col *= ( 0.92 + 0.14 * vein );
        }
        float alpha = shape * vAlpha * mix( 0.92, 0.42, uNight );
        if ( alpha < 0.02 ) discard;
        vec3 sunTone = mix( vec3( 1.0 ), uSunColor, 0.55 );
        vec3 duskWarm = mix( vec3( 1.0 ), vec3( 1.04, 0.84, 0.68 ), uDusk );
        float nightDim = mix( 1.0, 0.34, uNight );
        vec3 finalCol = min( col * sunTone * duskWarm * vSpinLight * nightDim, vec3( 0.96 ) );
        gl_FragColor = vec4( finalCol, alpha );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
  // 直接共用同一批動態 uniform reference，update() 0 CPU 迴圈同步所有粒子
  driftMat.uniforms.uWind = windUniforms.uWind
  driftMat.uniforms.uGust = windUniforms.uGust
  driftMat.uniforms.uWindDir = windUniforms.uWindDir
  driftMat.uniforms.uSunColor = windUniforms.uSunColor
  driftMat.uniforms.uNight = windUniforms.uNight
  driftMat.uniforms.uDusk = windUniforms.uDusk
  driftMat.uniforms.uStorm = windUniforms.uStorm
  mats.push(driftMat)

  const driftMesh = new InstancedMesh(driftGeo, driftMat, DRIFT_MAX)
  driftMesh.name = 'henesys-drift-particles'
  driftMesh.frustumCulled = false
  driftMesh.castShadow = false
  driftMesh.receiveShadow = false
  driftMesh.userData.noShadow = true
  driftMesh.userData.noAo = true
  const identity = new Matrix4()
  for (let i = 0; i < DRIFT_MAX; i++) driftMesh.setMatrixAt(i, identity)
  driftMesh.instanceMatrix.needsUpdate = true
  meshes.push(driftMesh)
  root.add(driftMesh)

  const counts = {
    grass: { high: Math.min(grassItems.length, 6400), mid: Math.min(grassItems.length, 3900), low: Math.min(grassItems.length, 1900) },
    flower: { high: flowerItems.length, mid: Math.ceil(flowerItems.length * 0.6), low: Math.ceil(flowerItems.length * 0.3) },
    sunflower: { high: sunflowerMats.length, mid: Math.ceil(sunflowerMats.length * 0.72), low: Math.ceil(sunflowerMats.length * 0.45) },
    fern: { high: fernMats.length, mid: Math.ceil(fernMats.length * 0.72), low: Math.ceil(fernMats.length * 0.45) },
    leaf: { high: leaves.length, mid: Math.ceil(leaves.length * 0.85), low: Math.ceil(leaves.length * 0.7) },
    crownBillboard: {
      high: crownCount,
      mid: Math.max(crownCore.length, Math.ceil(crownCount * 0.91)),
      low: Math.max(crownCore.length, Math.ceil(crownCount * 0.78)),
    },
    drift: { high: 148, mid: 88, low: 44 },
  }
  const applyTier = (tier: NatureTier) => {
    currentTier = tier
    const a2c = tier === 'high'
    for (const m of cardMats) {
      if (m.alphaToCoverage !== a2c) {
        m.alphaToCoverage = a2c
        m.needsUpdate = true
      }
    }
    crownBillboardMesh.count = counts.crownBillboard[tier]
    grassMesh.count = counts.grass[tier]
    flowerMesh.count = counts.flower[tier]
    sunflowerMesh.count = counts.sunflower[tier]
    fernMesh.count = counts.fern[tier]
    leafMesh.count = counts.leaf[tier]
    driftMesh.count = counts.drift[tier]
  }
  applyTier(opts.tier)

  return {
    update(t: number, nextGust: number, paused: boolean, env?: HenesysNatureEnv) {
      if (disposed) return
      if (!paused) windUniforms.uWind.value = t
      windUniforms.uGust.value = nextGust
      grassMat.userData.gust = nextGust
      if (env?.sunDir) {
        windUniforms.uSunDir.value.copy(env.sunDir)
        if (windUniforms.uSunDir.value.lengthSq() > 1e-6) windUniforms.uSunDir.value.normalize()
        else windUniforms.uSunDir.value.copy(DEFAULT_SUN_DIR)
      } else {
        windUniforms.uSunDir.value.copy(DEFAULT_SUN_DIR)
      }
      if (env?.sunColor) windUniforms.uSunColor.value.copy(env.sunColor)
      else windUniforms.uSunColor.value.copy(DEFAULT_SUN_COLOR)
      windUniforms.uNight.value = env?.night ?? 0
      windUniforms.uDusk.value = env?.dusk ?? 0
      windUniforms.uStorm.value = env?.storm ?? 0
    },
    setTier: applyTier,
    dispose() {
      if (disposed) return
      disposed = true
      if (loadNotifyTimer !== null) {
        clearTimeout(loadNotifyTimer)
        loadNotifyTimer = null
      }
      root.removeFromParent()
      canopyRoot.removeFromParent()
      for (const mesh of meshes) mesh.dispose()
      for (const geo of geos) geo.dispose()
      for (const material of mats) material.dispose()
      for (const tex of textures) tex.dispose()
      textures.clear()
    },
  }
}
