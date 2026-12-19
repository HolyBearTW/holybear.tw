import sunsetUrl from '../assets/henesys-sunset.webp?url'
import mobileSunsetUrl from '../assets/henesys-sunset-mobile.webp?url'
import villageDayUrl from '../assets/henesys-clouds.webp?url'
import villageMobileUrl from '../assets/henesys-clouds-mobile.webp?url'
import mobileDayUrl from '../assets/grove-sky-mobile.webp?url'
import mobileNightUrl from '../assets/henesys-night-mobile.webp?url'
import skyDayUrl from '../assets/grove-sky.webp?url'
import skyNightUrl from '../assets/henesys-night.webp?url'
import {
  BackSide,
  ClampToEdgeWrapping,
  DataTexture,
  EquirectangularReflectionMapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  UnsignedByteType,
  Vector3,
  type Texture,
} from 'three'

const CLOUD_SIZE_FULL = 512
const CLOUD_SIZE_COMPACT = 256
const SKY_MIX_TAU = 0.45
const SKY_MIX_SNAP_EPS = 0.001

export type ForestSkyTier = 'high' | 'mid' | 'low'

export interface ForestSkyOptions {
  tier?: ForestSkyTier
  yawOffset?: number
  onTextureLoad?: () => void
  onSkyLoaded?: (dayTex: Texture | null, nightTex: Texture | null) => void
  onSkyTextureLoad?: (kind: 'day' | 'night', tex: Texture) => void
}

export interface ForestSkyDrawState {
  sunset?: boolean
  sunny?: boolean
  sunDir?: Vector3
  night?: boolean
  dusk?: number
  dread?: number
  overcast?: number
  snow?: number
  henesysWeight?: number
  southView?: boolean
  stepDt?: number
  paused?: boolean
}

function clamp01(value: number): number {
  return Number.isFinite(value) ? MathUtils.clamp(value, 0, 1) : 0
}

function hashCell(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}

function makePeriodicGrid(cellsX: number, cellsY: number, seed: number): Float32Array {
  const grid = new Float32Array(cellsX * cellsY)
  for (let y = 0; y < cellsY; y++) {
    const row = y * cellsX
    for (let x = 0; x < cellsX; x++) {
      grid[row + x] = hashCell(x, y, seed)
    }
  }
  return grid
}

function samplePeriodic(grid: Float32Array, cellsX: number, cellsY: number, u: number, v: number): number {
  const ux = (u - Math.floor(u)) * cellsX
  const vy = (v - Math.floor(v)) * cellsY
  const ix = ux | 0
  const iy = vy | 0
  const fx = ux - ix
  const fy = vy - iy
  const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
  const sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
  const x0 = ix >= cellsX ? 0 : ix
  const y0 = iy >= cellsY ? 0 : iy
  const x1 = x0 + 1 >= cellsX ? 0 : x0 + 1
  const y1 = y0 + 1 >= cellsY ? 0 : y0 + 1
  const row0 = y0 * cellsX
  const row1 = y1 * cellsX
  const top = grid[row0 + x0] + (grid[row0 + x1] - grid[row0 + x0]) * sx
  const bot = grid[row1 + x0] + (grid[row1 + x1] - grid[row1 + x0]) * sx
  return top + (bot - top) * sy
}

function makeWorleyPoints(cells: number, seed: number): Float32Array {
  const pts = new Float32Array(cells * cells * 2)
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const idx = (y * cells + x) * 2
      pts[idx] = 0.14 + 0.72 * hashCell(x, y, seed)
      pts[idx + 1] = 0.14 + 0.72 * hashCell(x, y, seed + 97)
    }
  }
  return pts
}

function sampleWorleyBillow(pts: Float32Array, cells: number, u: number, v: number): number {
  const ux = (u - Math.floor(u)) * cells
  const vy = (v - Math.floor(v)) * cells
  const ix = ux | 0
  const iy = vy | 0
  const fx = ux - ix
  const fy = vy - iy
  const cx0 = ix >= cells ? 0 : ix
  const cy0 = iy >= cells ? 0 : iy
  let minD2 = 4.0
  for (let oy = -1; oy <= 1; oy++) {
    let cy = cy0 + oy
    if (cy < 0) cy += cells
    else if (cy >= cells) cy -= cells
    const row = cy * cells
    for (let ox = -1; ox <= 1; ox++) {
      let cx = cx0 + ox
      if (cx < 0) cx += cells
      else if (cx >= cells) cx -= cells
      const idx = (row + cx) * 2
      const dx = ox + pts[idx] - fx
      const dy = oy + pts[idx + 1] - fy
      const d2 = dx * dx + dy * dy
      if (d2 < minD2) minD2 = d2
    }
  }
  return clamp01(1.0 - Math.sqrt(minD2) * 1.12)
}

/**
 * 可無縫拼貼的 RGBA 四通道雲紋貼圖（零網路延遲、純陣列同步生成、SSR 安全）：
 * - R: Perlin-Worley 蓬鬆積雲主體
 * - G: 吉卜力手繪柔絮邊
 * - B: 高空捲絲雲 (Cirrus)
 * - A: 雲底與雲群分佈遮罩
 */
function paintClouds(size: number): DataTexture {
  const p4 = makePeriodicGrid(4, 4, 11)
  const p4b = makePeriodicGrid(4, 4, 23)
  const p8 = makePeriodicGrid(8, 8, 37)
  const p16 = makePeriodicGrid(16, 16, 53)
  const p32 = makePeriodicGrid(32, 32, 71)

  const w5 = makeWorleyPoints(5, 101)
  const w10 = makeWorleyPoints(10, 149)

  const g8 = makePeriodicGrid(10, 8, 211)
  const g16 = makePeriodicGrid(20, 16, 257)
  const g32 = makePeriodicGrid(40, 32, 307)
  const g64 = makePeriodicGrid(64, 64, 353)

  const cA = makePeriodicGrid(4, 18, 409)
  const cB = makePeriodicGrid(8, 36, 463)
  const cMask = makePeriodicGrid(3, 5, 521)

  const m3 = makePeriodicGrid(3, 3, 601)
  const m6 = makePeriodicGrid(6, 6, 659)

  const data = new Uint8Array(size * size * 4)
  const invSize = 1 / size
  const tau2 = Math.PI * 4

  for (let y = 0; y < size; y++) {
    const v = y * invSize
    const rowOffset = y * size * 4
    for (let x = 0; x < size; x++) {
      const u = x * invSize

      const n4 = samplePeriodic(p4, 4, 4, u, v)
      const n4b = samplePeriodic(p4b, 4, 4, u, v)
      const fbm = n4 * 0.48
        + samplePeriodic(p8, 8, 8, u, v) * 0.28
        + samplePeriodic(p16, 16, 16, u, v) * 0.16
        + samplePeriodic(p32, 32, 32, u, v) * 0.08
      const billow = sampleWorleyBillow(w5, 5, u, v) * 0.62
        + sampleWorleyBillow(w10, 10, u + 0.17, v + 0.29) * 0.38
      const rVal = clamp01(fbm * 0.54 + billow * 0.46)

      // G: 微風域扭曲手繪柔絮筆觸
      const gu = u + (n4 - 0.5) * 0.065
      const gv = v + (n4b - 0.5) * 0.038
      const gVal = clamp01(
        samplePeriodic(g8, 10, 8, gu, gv) * 0.40
        + samplePeriodic(g16, 20, 16, gu + 0.13, gv + 0.07) * 0.32
        + samplePeriodic(g32, 40, 32, gu - 0.09, gv + 0.21) * 0.19
        + samplePeriodic(g64, 64, 64, u, v) * 0.09,
      )

      // B: 高空各向異性絲狀捲雲
      const cu = u + (n4 - 0.5) * 0.11
      const cv = v + (n4b - 0.5) * 0.085 + Math.sin(u * tau2) * 0.022
      const streak = samplePeriodic(cA, 4, 18, cu, cv) * 0.64
        + samplePeriodic(cB, 8, 36, cu + 0.19, cv - 0.11) * 0.36
      const cm = samplePeriodic(cMask, 3, 5, u + 0.27, v + 0.13)
      const bVal = clamp01(Math.pow(clamp01((streak - 0.33) * 2.15), 1.32) * (0.32 + 0.68 * cm))

      // A: 雲底與雲群疏密遮罩
      const aVal = clamp01(
        samplePeriodic(m3, 3, 3, u, v) * 0.56
        + samplePeriodic(m6, 6, 6, u + 0.11, v - 0.19) * 0.30
        + billow * 0.14,
      )

      const out = rowOffset + x * 4
      data[out] = Math.round(rVal * 255)
      data[out + 1] = Math.round(gVal * 255)
      data[out + 2] = Math.round(bVal * 255)
      data[out + 3] = Math.round(aVal * 255)
    }
  }

  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

function createSkyPlaceholder(r: number, g: number, b: number): DataTexture {
  const tex = new DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, RGBAFormat, UnsignedByteType)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.generateMipmaps = false
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

function configureSkyTexture(tex: Texture): Texture {
  tex.colorSpace = SRGBColorSpace
  tex.mapping = EquirectangularReflectionMapping
  tex.wrapS = RepeatWrapping
  tex.wrapT = ClampToEdgeWrapping
  // 關閉 Mipmap + LinearFilter，徹底消除 atan 跨 ±PI 處硬體自動選低 Mip 產生的 1px 垂直接縫糊線。
  tex.generateMipmaps = false
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

function approachMix(cur: number, target: number, dt: number, immediate: boolean): number {
  if (immediate) return target
  if (!Number.isFinite(dt) || dt <= 0) return cur
  const alpha = 1 - Math.exp(-Math.min(dt, 0.1) / SKY_MIX_TAU)
  const next = MathUtils.lerp(cur, target, alpha)
  return Math.abs(target - next) < SKY_MIX_SNAP_EPS ? target : next
}

export const skyShader = `
uniform float time, daylight, overcast, snow, lightning, boltYaw;
uniform sampler2D clouds;
uniform sampler2D uSkyDayTex;
uniform sampler2D uVillageSky;
uniform float uVillageMix, uSunset, uSunny;
uniform vec3 uLightDirection;
uniform sampler2D uSkyNightTex;
uniform float uSkyDayMix;
uniform float uSkyNightMix;
uniform float uSkyTexMix;
uniform float uNightMix;
uniform float uDuskMix;
uniform float uDreadMix;
uniform float uForestMix;
uniform float uSkyYaw;
uniform float uSouthView;

const float SKY_INV_TAU = 0.15915494309189535;
const float SKY_INV_PI  = 0.3183098861837907;

vec2 skyEquirectUv(vec3 dir) {
  // u = 0.5 朝向南側 +Z（弓箭手村完整彩虹與暖金雲海），u = 0 與 atan ±PI 接縫置於正北 -Z（巨樹後方）。
  float hLen = abs(dir.x) + abs(dir.z);
  float az = hLen > 1e-6 ? atan(-dir.x, dir.z) : 0.0;
  float u = fract(az * SKY_INV_TAU + 0.5 + uSkyYaw);
  float v = clamp(asin(clamp(dir.y, -1.0, 1.0)) * SKY_INV_PI + 0.5, 0.002, 0.998);
  return vec2(u, v);
}

// Henyey-Greenstein Mie 前向散射相位函式
float skyMieHG(float cosTheta, float g) {
  float g2 = g * g;
  float denom = max(1.0 + g2 - 2.0 * g * cosTheta, 1e-4);
  return (1.0 - g2) / (12.56637061 * denom * sqrt(denom));
}

// 黃昏四段物理漸層：金橘 -> 桃粉 -> 暮紫羅蘭 -> 天頂靛藍
vec3 skyTwilightPalette(float y, float sunForward) {
  vec3 goldOrange = mix(vec3(0.88, 0.34, 0.11), vec3(1.12, 0.56, 0.16), sunForward);
  vec3 peachPink  = mix(vec3(0.74, 0.25, 0.34), vec3(0.95, 0.39, 0.40), sunForward);
  vec3 violet     = vec3(0.24, 0.15, 0.38);
  vec3 indigo     = vec3(0.042, 0.068, 0.22);

  vec3 col = mix(goldOrange, peachPink, smoothstep(-0.02, 0.11, y));
  col = mix(col, violet, smoothstep(0.10, 0.28, y));
  col = mix(col, indigo, smoothstep(0.26, 0.62, y));
  return col;
}

#ifdef SKY_DOME_FULL
float skyHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float skyValueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = skyHash21(i);
  float b = skyHash21(i + vec2(1.0, 0.0));
  float c = skyHash21(i + vec2(0.0, 1.0));
  float d = skyHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// 2-octave Ridged Noise，雕琢銳利山脊與柔和谷線
float skyRidged2(vec2 p) {
  float n1 = 1.0 - abs(skyValueNoise(p) * 2.0 - 1.0);
  n1 *= n1;
  float n2 = 1.0 - abs(skyValueNoise(p * 2.18 + vec2(7.3, -4.1)) * 2.0 - 1.0);
  n2 *= n2;
  return clamp(n1 * 0.72 + n2 * 0.28, 0.0, 1.0);
}

// 雙層動態體積感手繪雲海：高空捲絲雲 + 緩慢漂移主積雲海（朝太陽偏移 2 次取樣 + Silver Lining）
vec3 skyApplyClouds(vec3 baseSky, vec3 dir, vec3 sunDir, float sunDot, float nightW, float sunsetAmt, float customSky) {
  if (dir.y < -0.03) return baseSky;

  vec2 cloudPlane = dir.xz / (max(dir.y, 0.025) + 0.22);
  float horizonFade = smoothstep(-0.01, 0.14, dir.y);
  float nightFade = 1.0 - smoothstep(0.32, 0.92, nightW);
  float dreadFade = 1.0 - clamp(uDreadMix, 0.0, 1.0) * 0.85;

  // Layer 1: 高空捲絲雲（Cirrus）
  vec2 cirrusUv = cloudPlane * vec2(0.24, 0.30) + vec2(time * 0.0020, time * 0.0008);
  vec4 ciTex = texture2D(clouds, cirrusUv);
  float cirrusAmt = ciTex.b * (0.62 + 0.38 * ciTex.g) * smoothstep(0.03, 0.26, dir.y);
  cirrusAmt *= (1.0 - overcast * 0.45) * mix(0.28, 0.46, max(customSky, uSunny)) * nightFade * dreadFade;
  vec3 cirrusCol = mix(vec3(0.92, 0.97, 1.04), vec3(1.12, 0.62, 0.44), sunsetAmt);
  cirrusCol += vec3(0.35, 0.28, 0.16) * pow(max(sunDot, 0.0), 4.0) * (1.0 - overcast);
  vec3 skyCol = mix(baseSky, cirrusCol, clamp(cirrusAmt, 0.0, 0.55));

  // Layer 2: 緩慢漂移的主積雲海層（Perlin-Worley R + 手繪絮邊 G + 雲群遮罩 A）
  vec2 mainUv = cloudPlane * vec2(0.42, 0.50) + vec2(time * 0.0040, time * 0.0014);
  vec4 c0 = texture2D(clouds, mainUv);
  float wisp = texture2D(clouds, mainUv * 2.15 - vec2(time * 0.0024, -time * 0.0010)).g;

  float shape = c0.r * 0.68 + wisp * 0.22 + c0.a * 0.10;
  float coverageBias = mix(0.0, 0.18 + 0.08 * snow, overcast) + uSunny * 0.02;
  float cloudLow = mix(0.46, 0.31, overcast);
  float cloudHigh = mix(0.69, 0.56, overcast);
  float cloudCov = smoothstep(cloudLow, cloudHigh, shape + coverageBias) * (0.55 + 0.45 * c0.a);
  cloudCov *= horizonFade;

  if (cloudCov > 0.001) {
    // 朝 uLightDirection 偏移 2 次取樣計算光學厚度與透光性
    float hSunLen = length(sunDir.xz);
    vec2 sunStep = (hSunLen > 1e-4 ? (sunDir.xz / hSunLen) : vec2(0.707, 0.707)) * 0.038;
    vec4 cL1 = texture2D(clouds, mainUv + sunStep * 0.55 - cloudPlane * 0.012);
    vec4 cL2 = texture2D(clouds, mainUv + sunStep * 1.40 - cloudPlane * 0.026);

    float opticalDepth = clamp((cL1.r * 0.60 + cL2.r * 0.40) * (0.62 + 0.38 * cL1.a), 0.0, 1.0);
    float beer = exp(-opticalDepth * mix(1.25, 2.05, overcast));
    float topLit = clamp(0.62 + (c0.r - cL1.r) * 3.0 + (beer - 0.38) * 0.85 + (1.0 - c0.a) * 0.14, 0.0, 1.0);

    // BOTW 標誌性三段色調：暖白受光雲頂 + 天青藍雲腹 + 逆光 Silver Lining 銀金鑲邊
    vec3 topDay   = mix(vec3(1.04, 1.03, 0.97), vec3(1.14, 1.11, 1.03), max(customSky, uSunny));
    vec3 bellyDay = mix(vec3(0.30, 0.50, 0.74), vec3(0.36, 0.56, 0.80), customSky);

    vec3 topSunset   = vec3(1.24, 0.66, 0.32);
    vec3 bellySunset = vec3(0.26, 0.17, 0.37);

    vec3 topCol   = mix(topDay, topSunset, sunsetAmt);
    vec3 bellyCol = mix(bellyDay, bellySunset, sunsetAmt);

    if (overcast > 0.001) {
      vec3 topGloom   = mix(vec3(0.42, 0.51, 0.62), vec3(0.72, 0.80, 0.88), snow);
      vec3 bellyGloom = mix(vec3(0.10, 0.16, 0.25), vec3(0.34, 0.43, 0.54), snow);
      float ov = clamp(overcast, 0.0, 1.0);
      topCol = mix(topCol, topGloom, ov * 0.85);
      bellyCol = mix(bellyCol, bellyGloom, ov * 0.85);
    }

    vec3 cloudCol = mix(bellyCol, topCol, topLit);

    // 逆光 Silver Lining 銀金鑲邊
    float fwdScatter = pow(max(sunDot, 0.0), 5.0);
    float rimMask = smoothstep(0.05, 0.38, cloudCov) * (1.0 - smoothstep(0.36, 0.88, cloudCov * 0.85 + opticalDepth * 0.35));
    float silverStrength = fwdScatter * (rimMask * 0.95 + beer * 0.38) * (1.0 - overcast * 0.55) * nightFade * dreadFade;
    vec3 silverCol = mix(vec3(1.42, 1.30, 0.98), vec3(1.62, 0.88, 0.38), sunsetAmt);
    cloudCol += silverCol * silverStrength * 0.55;

    // 夜間極度克制以完全保留璀璨星空；白天與現有 WebP 藝術天空柔和融合
    float texDamp = mix(1.0, 0.78, clamp(uSkyDayMix, 0.0, 1.0) * (1.0 - customSky));
    float villageDamp = mix(texDamp, 0.84, customSky);
    float cloudAlpha = clamp(cloudCov * villageDamp * mix(0.06, 0.94, nightFade) * dreadFade, 0.0, 0.96);

    // 夜晚薄雲改為幽藍月色，絕不破壞星空質感
    cloudCol = mix(vec3(0.025, 0.042, 0.088), cloudCol, nightFade);
    skyCol = mix(skyCol, cloudCol, cloudAlpha);
  }

  return skyCol;
}

// 360° 全方位三層吉卜力遠山剪影 + 流動山嵐霧帶
vec3 skyApplyMountains(vec3 skyCol, vec3 dir, vec3 sunDir, float nightW, float sunsetAmt) {
  if (dir.y > 0.27) return skyCol;

  float xzLen = length(dir.xz);
  vec2 dirXZ = xzLen > 1e-5 ? (dir.xz / xzLen) : vec2(0.0, 1.0);
  float sunXzLen = length(sunDir.xz);
  vec2 sunXZ = sunXzLen > 1e-5 ? (sunDir.xz / sunXzLen) : vec2(0.707, 0.707);

  // 360° 方位角 Profile：北側 (-Z) 高聳魔法森林山巒，南側 (+Z) 開闊柔和的海拉魯遠山與遠峰
  float northness = smoothstep(-0.35, 0.65, -dirXZ.y);
  float forestBias = clamp(uForestMix, 0.0, 1.0);
  float northHeight = northness * mix(0.58, 1.0, forestBias);
  float southVista = 0.74 + 0.26 * sin(dirXZ.x * 3.1 + 0.55) * cos(dirXZ.y * 1.9);

  float sunAzFace = pow(max(dot(dirXZ, sunXZ), 0.0), 2.0);
  float sunRimVis = daylight * (1.0 - overcast * 0.75) * (1.0 - nightW) * (1.0 - uDreadMix);
  vec3 rimGold = mix(vec3(0.86, 0.78, 0.54), vec3(1.18, 0.56, 0.22), sunsetAmt);

  // 乳白大氣霧色（山腳溶入色與山嵐霧帶基底）
  vec3 mistDay = vec3(0.62, 0.80, 0.90);
  vec3 mistSunset = vec3(0.92, 0.52, 0.34);
  vec3 mistNight = vec3(0.022, 0.036, 0.072);
  vec3 mistCol = mix(mistDay, mistSunset, sunsetAmt);
  if (overcast > 0.001) {
    vec3 mistGloom = mix(vec3(0.24, 0.31, 0.40), vec3(0.56, 0.64, 0.72), snow);
    mistCol = mix(mistCol, mistGloom, clamp(overcast, 0.0, 1.0) * 0.80);
  }
  mistCol = mix(mistCol, mistNight, nightW);

  // --- Layer 1: 極遠峰層（淡紫藍） ---
  float farN = skyRidged2(dirXZ * 2.85 + vec2(1.7, -2.3));
  float farH = mix(-0.024 + farN * 0.132 * southVista, 0.052 + farN * 0.180, northHeight);
  float farMask = 1.0 - smoothstep(farH - 0.0045, farH + 0.0045, dir.y);
  if (farMask > 0.001) {
    float depthBelow = clamp((farH - dir.y) / 0.14, 0.0, 1.0);
    vec3 farRidge = mix(vec3(0.25, 0.40, 0.68), vec3(0.46, 0.26, 0.46), sunsetAmt);
    farRidge = mix(farRidge, vec3(0.024, 0.038, 0.076), nightW);
    if (overcast > 0.001) {
      farRidge = mix(farRidge, mix(vec3(0.16, 0.22, 0.31), vec3(0.40, 0.48, 0.58), snow), clamp(overcast, 0.0, 1.0) * 0.75);
    }
    vec3 farCol = mix(farRidge, mistCol, 0.28 + 0.62 * smoothstep(0.0, 0.92, depthBelow));
    float farRim = exp(-depthBelow * 24.0) * sunAzFace * sunRimVis;
    farCol += rimGold * farRim * 0.24;
    skyCol = mix(skyCol, farCol, farMask);
  }

  // --- 山嵐霧帶 1（遠峰與中層之間慢速橫移） ---
  float a1 = time * 0.008;
  float c1 = cos(a1), s1 = sin(a1);
  vec2 drift1 = vec2(dirXZ.x * c1 - dirXZ.y * s1, dirXZ.x * s1 + dirXZ.y * c1);
  float mNoise1 = texture2D(clouds, drift1 * 0.55 + vec2(0.12, 0.37)).g;
  float band1H = mix(0.002, 0.078, northHeight);
  float band1 = exp(-pow((dir.y - band1H) / 0.036, 2.0)) * (0.28 + 0.72 * mNoise1);
  float mistVis = mix(0.46, 0.14, nightW) * (1.0 - uDreadMix * 0.75);
  skyCol = mix(skyCol, mistCol * mix(1.08, 0.95, nightW), clamp(band1 * mistVis, 0.0, 0.58));

  // --- Layer 2: 中層山脈（清澈天青藍） ---
  float midN = skyRidged2(dirXZ * 3.95 + vec2(-4.1, 3.2));
  float midH = mix(-0.044 + midN * 0.104 * southVista, 0.018 + midN * 0.152, northHeight);
  float midMask = 1.0 - smoothstep(midH - 0.004, midH + 0.004, dir.y);
  if (midMask > 0.001) {
    float depthBelow = clamp((midH - dir.y) / 0.13, 0.0, 1.0);
    vec3 midRidge = mix(vec3(0.11, 0.34, 0.54), vec3(0.32, 0.20, 0.38), sunsetAmt);
    midRidge = mix(midRidge, vec3(0.017, 0.030, 0.058), nightW);
    if (overcast > 0.001) {
      midRidge = mix(midRidge, mix(vec3(0.11, 0.17, 0.24), vec3(0.32, 0.40, 0.49), snow), clamp(overcast, 0.0, 1.0) * 0.75);
    }
    vec3 midCol = mix(midRidge, mistCol, 0.14 + 0.66 * smoothstep(0.05, 0.95, depthBelow));
    float midRim = exp(-depthBelow * 26.0) * sunAzFace * sunRimVis;
    midCol += rimGold * midRim * 0.32;
    skyCol = mix(skyCol, midCol, midMask);
  }

  // --- 山嵐霧帶 2（中層與近層之間反向慢速橫移） ---
  float a2 = -time * 0.0055;
  float c2 = cos(a2), s2 = sin(a2);
  vec2 drift2 = vec2(dirXZ.x * c2 - dirXZ.y * s2, dirXZ.x * s2 + dirXZ.y * c2);
  float mNoise2 = texture2D(clouds, drift2 * 0.72 + vec2(0.64, 0.18)).a;
  float band2H = mix(-0.022, 0.042, northHeight);
  float band2 = exp(-pow((dir.y - band2H) / 0.030, 2.0)) * (0.25 + 0.75 * mNoise2);
  skyCol = mix(skyCol, mistCol * mix(1.06, 0.92, nightW), clamp(band2 * mistVis * 0.92, 0.0, 0.54));

  // --- Layer 3: 近層林山（北側蒼翠森林、南側海拉魯青藍山丘） ---
  float nearN = skyRidged2(dirXZ * 5.25 + vec2(6.3, 1.9));
  float nearH = mix(-0.072 + nearN * 0.076 * southVista, -0.022 + nearN * 0.124, northHeight);
  float nearMask = 1.0 - smoothstep(nearH - 0.0035, nearH + 0.0035, dir.y);
  if (nearMask > 0.001) {
    float depthBelow = clamp((nearH - dir.y) / 0.11, 0.0, 1.0);
    vec3 nearDay = mix(vec3(0.09, 0.28, 0.38), vec3(0.055, 0.24, 0.24), northHeight);
    vec3 nearRidge = mix(nearDay, vec3(0.22, 0.15, 0.28), sunsetAmt);
    nearRidge = mix(nearRidge, vec3(0.011, 0.021, 0.042), nightW);
    if (overcast > 0.001) {
      nearRidge = mix(nearRidge, mix(vec3(0.07, 0.12, 0.18), vec3(0.25, 0.33, 0.42), snow), clamp(overcast, 0.0, 1.0) * 0.75);
    }
    vec3 nearCol = mix(nearRidge, mistCol, 0.06 + 0.54 * smoothstep(0.12, 1.0, depthBelow));
    float nearRim = exp(-depthBelow * 28.0) * sunAzFace * sunRimVis;
    nearCol += rimGold * nearRim * 0.28;
    skyCol = mix(skyCol, nearCol, nearMask);
  }

  return skyCol;
}
#endif

vec4 forestSky(vec3 ray) {
  float rLen = length(ray);
  vec3 dir = rLen > 1e-6 ? (ray / rLen) : vec3(0.0, 1.0, 0.0);
  float sLen = length(uLightDirection);
  vec3 sunDir = sLen > 1e-6 ? (uLightDirection / sLen) : vec3(0.35, 0.85, 0.35);
  float sunDot = clamp(dot(dir, sunDir), -1.0, 1.0);
  float sunForward = max(sunDot, 0.0);

  float nightW = clamp(uNightMix, 0.0, 1.0);
  float duskPeak = 4.0 * uDuskMix * (1.0 - uDuskMix);
  float sunsetAmt = clamp(max(duskPeak, uSunset * (1.0 - nightW)), 0.0, 1.0) * (1.0 - uDreadMix) * (1.0 - overcast * 0.65);

  // 1. 物理 Rayleigh 大氣散射基底：天頂清澈海拉魯藍 -> 中空透亮天青 -> 地平線柔白空氣霧帶 [-0.04, 0.16]
  float up = clamp(dir.y, 0.0, 1.0);
  vec3 zenithDay = mix(vec3(0.048, 0.235, 0.76), vec3(0.038, 0.215, 0.82), uSunny);
  vec3 midDay    = mix(vec3(0.145, 0.485, 0.88), vec3(0.165, 0.535, 0.92), uSunny);
  vec3 horMist   = mix(vec3(0.56, 0.78, 0.92), vec3(0.68, 0.84, 0.94), sunForward * 0.35);

  float zenithCurve = smoothstep(0.06, 0.78, pow(max(up, 0.0), 0.58));
  float horizonBand = 1.0 - smoothstep(-0.04, 0.16, dir.y);
  float horizonSoft = horizonBand * (0.28 + 0.72 * horizonBand);
  vec3 procDayLin = mix(midDay, zenithDay, zenithCurve);
  procDayLin = mix(procDayLin, horMist, horizonSoft * 0.82);

  // 黃昏 / 夕陽四段彩霞展開（金橘 -> 桃粉 -> 暮紫羅蘭 -> 天頂靛藍）
  if (sunsetAmt > 0.001) {
    vec3 twilightLin = skyTwilightPalette(dir.y, sunForward);
    procDayLin = mix(procDayLin, twilightLin, sunsetAmt);
  }

  // 2. 等距柱狀全景天空（SRGBColorSpace 貼圖由硬體自動解碼 Linear，絕不重複呼叫 sRGBTransferEOTF）
  vec2 eqUv = skyEquirectUv(dir);
  // The village is visible from the forest ladders before crossing the map boundary.
  float village = max(max(uSouthView, 1.0 - uForestMix), smoothstep(-.15, .42, dir.z));
  vec3 dayLin = procDayLin;
  if (uSkyTexMix > 0.001 && uSkyDayMix > 0.001) {
    vec3 texDayLin = texture2D(uSkyDayTex, eqUv).rgb;
    float blue = smoothstep(0.01, 0.25, texDayLin.b - texDayLin.r);
    texDayLin *= mix(vec3(1.0), vec3(0.27, 0.79, 1.34), blue);
    // 柔和保留物理海拉魯藍天頂與地平線空氣霧帶，同時承襲全景藝術質感
    float dayTexWeight = clamp(uSkyDayMix, 0.0, 1.0) * mix(0.84, 0.42, sunsetAmt);
    dayLin = mix(procDayLin, texDayLin, dayTexWeight);
  }

  // 村莊白天／夕陽模式：柔和融合 WebP 藝術天空與物理大氣基底，並以 360° 動態雲海消除 180° 靜止鏡像感
  float customSky = max(village, max(uSunset, uSunny));
  if (customSky > 0.001) {
    vec2 uv = vec2(eqUv.x + 0.5, clamp(0.48 + dir.y * 0.51, 0.01, 0.99));
    if (uSunset > 0.5) uv = vec2(eqUv.x + 0.03, clamp(0.255 + dir.y * 0.74, 0.01, 0.995));
    vec3 summer = texture2D(uVillageSky, uv).rgb;
    float white = smoothstep(0.42, 0.96, summer.r);
    if (uSunset < 0.5) summer *= mix(vec3(0.88, 1.08, 1.14), vec3(1.32), white * (1.0 - overcast));
    float artMix = clamp(uVillageMix, 0.0, 1.0) * mix(0.56, 0.62, uSunset);
    dayLin = mix(dayLin, mix(procDayLin, summer, artMix), customSky);
  }

  // 3. 夜晚星空全景（完全保留璀璨星空；無貼圖時回退深藍漸層）
  vec3 procNightLin = mix(vec3(0.016, 0.030, 0.078), vec3(0.007, 0.014, 0.042), smoothstep(0.0, 0.65, up));
  vec3 nightLin = procNightLin;
  if (uSkyTexMix > 0.001 && uSkyNightMix > 0.001) {
    nightLin = mix(procNightLin, texture2D(uSkyNightTex, vec2(eqUv.x, clamp(0.45 + dir.y * 0.54, 0.01, 0.995))).rgb, clamp(uSkyNightMix, 0.0, 1.0));
  }

  vec3 skyLin = mix(dayLin, nightLin, nightW);

  // 4. Henyey-Greenstein Mie 太陽前向暖金散射（寬廣金暈 g=0.76 + 核心柔日冕 g=0.96）
  float mieVis = daylight * (1.0 - overcast * 0.80) * (1.0 - nightW) * (1.0 - uDreadMix) * smoothstep(-0.14, 0.06, dir.y);
  if (mieVis > 0.001) {
    float mieWide = min(skyMieHG(sunDot, 0.76) * 0.135, 0.52);
    float mieCore = min(skyMieHG(sunDot, 0.96) * 0.0105, 1.05);
    vec3 wideCol = mix(vec3(1.0, 0.86, 0.58), vec3(1.0, 0.48, 0.16), sunsetAmt);
    vec3 coreCol = mix(vec3(1.0, 0.95, 0.80), vec3(1.0, 0.70, 0.34), sunsetAmt);
    skyLin += (mieWide * wideCol + mieCore * coreCol) * mieVis;
  }

  // 黃昏地平線細膩霞光補強（過渡鐘形區間自然融入四段彩霞）
  float duskGlowVis = duskPeak * (1.0 - uDreadMix) * (1.0 - overcast * 0.72);
  if (duskGlowVis > 0.001) {
    float horizonGlow = exp(-abs(dir.y - 0.03) * 5.6);
    vec3 glowTint = mix(vec3(0.32, 0.13, 0.16), vec3(0.46, 0.22, 0.08), sunForward);
    skyLin += glowTint * horizonGlow * duskGlowVis;
  }

  // 5. 陰雨與下雪定調（保留全景與雲海明暗層次，古樹路徑無額外紋理採樣成本）
  if (overcast > 0.001) {
    float gloomGrad = smoothstep(-0.04, 0.58, dir.y);
    vec3 rainBase = mix(vec3(0.24, 0.32, 0.42), vec3(0.085, 0.135, 0.225), gloomGrad) + skyLin * 0.16;
    vec3 gloomLin = mix(rainBase, skyLin * 0.34 + vec3(0.30, 0.38, 0.46), snow);
    gloomLin = mix(gloomLin, vec3(0.018, 0.024, 0.040), nightW * 0.78);
    skyLin = mix(skyLin, gloomLin, clamp(overcast, 0.0, 1.0) * mix(0.84, 0.58, snow));
  }

  // 6. 天空球本體專屬：雙層動態體積感手繪雲海 + 360° 全方位三層吉卜力遠山剪影與流動山嵐
  #ifdef SKY_DOME_FULL
    skyLin = skyApplyClouds(skyLin, dir, sunDir, sunDot, nightW, sunsetAmt, customSky);
    skyLin = skyApplyMountains(skyLin, dir, sunDir, nightW, sunsetAmt);
  #endif

  // 7. BOSS 區深紫壓暗
  if (uDreadMix > 0.001) {
    skyLin = mix(skyLin, vec3(0.028, 0.012, 0.062), clamp(uDreadMix, 0.0, 1.0) * 0.92);
  }

  // 前方在樹縫上緣收入霧中，轉向南側弓箭手村時降到谷底。
  float valley = max(village, smoothstep(-0.7, 0.25, dir.z));
  float horizon = smoothstep(mix(0.04, -0.42, valley), mix(0.16, -0.08, valley), dir.y);
  // 夜晚若有星空全景載入，允許天空球顯示（alpha > 0）；否則維持舊版行為回退 fogColor。
  float skyVis = max(daylight, nightW * uSkyNightMix * (1.0 - uDreadMix));
  return vec4(max(skyLin, vec3(0.0)), clamp(skyVis * horizon, 0.0, 1.0));
}`

/** 等距柱狀全景日夜天空與地平線下的林谷；載入前以程式天空秒開，載入後平順漸入。 */
export function addForestSky(scene: Scene, opts?: ForestSkyOptions) {
  const compact = opts?.tier === 'low'
  const clouds = paintClouds(compact ? CLOUD_SIZE_COMPACT : CLOUD_SIZE_FULL)
  const placeholderDay = createSkyPlaceholder(120, 178, 232)
  const placeholderNight = createSkyPlaceholder(18, 28, 60)
  const dome = new SphereGeometry(10, 32, 16)
  const initialYaw = Number.isFinite(opts?.yawOffset) ? (opts!.yawOffset as number) : 0

  const material = new ShaderMaterial({
    side: BackSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      time: { value: 0 }, lightning: { value: 0 }, boltYaw: { value: 0 },
      daylight: { value: 1 },
      overcast: { value: 0 },
      snow: { value: 0 },
      clouds: { value: clouds },
      uVillageSky: { value: placeholderDay as Texture },
      uVillageMix: { value: 0 },
      uSunset: { value: 0 },
      uSunny: { value: 0 },
      uLightDirection: { value: new Vector3(5, 12, 5).normalize() },
      uSkyDayTex: { value: placeholderDay as Texture },
      uSkyNightTex: { value: placeholderNight as Texture },
      uSkyDayMix: { value: 0 },
      uSkyNightMix: { value: 0 },
      uSkyTexMix: { value: 0 },
      uNightMix: { value: 0 },
      uDuskMix: { value: 0 },
      uDreadMix: { value: 0 },
      uForestMix: { value: 1 },
      uSkyYaw: { value: initialYaw },
      uSouthView: { value: 0 },
    },
    // 只取鏡頭旋轉並貼齊遠平面，因此走多遠天空都跟著，也永遠在景物後方。
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z = gl_Position.w*.99999;
      }`,
    fragmentShader: `
      #define SKY_DOME_FULL
      ${skyShader}
      varying vec3 ray;
      void main() {
        vec4 sky = forestSky(ray);
        // 村莊白雲與銀金鑲邊需要足夠動態範圍，避免色調映射後整片白色發灰。
        sky.rgb = min(sky.rgb, vec3(mix(1.18, 1.56, max(max(uSouthView, 1.0 - uForestMix), smoothstep(-.15, .42, normalize(ray).z)))));
        float sunVis = daylight * (1.0 - overcast * 0.82) * (1.0 - uNightMix) * (1.0 - uDreadMix);
        if (sunVis > 0.001) {
          float rLen = length(ray);
          vec3 dir = rLen > 1e-6 ? (ray / rLen) : vec3(0.0, 1.0, 0.0);
          float sLen = length(uLightDirection);
          vec3 sunDir = sLen > 1e-6 ? (uLightDirection / sLen) : vec3(0.35, 0.85, 0.35);
          float sunDot = max(dot(dir, sunDir), 0.0);
          if (sunDot > 0.0) {
            float disk = smoothstep(.99916, .99937, sunDot);
            float corona = pow(sunDot, 160.0) * 0.85;
            vec3 sunlight = mix(vec3(1., .96, .82), vec3(1., .60, .20), max(uSunset, 4.0 * uDuskMix * (1.0 - uDuskMix)));
            sky.rgb += (corona * sunlight + 4.2 * disk * sunlight) * sunVis;
          }
        }
        if (lightning > .001) {
          vec3 d = normalize(ray);
          float angle = atan(d.x, d.z) - boltYaw;
          float h = d.y;
          float zig = .024 * sin(41. * h) + .011 * sin(97. * h) + .005 * sin(217. * h);
          float dist = abs(sin(angle) + zig + .14 * (h - .32));
          float bolt = (1. - smoothstep(.001, .005, dist)) * smoothstep(.04, .18, h)
                     * (1. - smoothstep(.48, .64, h)) * step(0., cos(angle));
          sky.rgb += lightning * vec3(.63, .76, 1.) * (.31 + .72 * exp(-dist * 9.) + 3. * bolt);
        }
        gl_FragColor = sky;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })

  const sky = new Mesh(dome, material)
  sky.frustumCulled = false
  // 在不透明物之後、霧層之前繪製，被樹木遮住的像素不需計算。
  sky.renderOrder = -1
  sky.userData.noAo = true
  scene.add(sky)

  // Pick once to avoid reloading the panorama when frame-rate adaptation changes tier.
  let disposed = false
  let loadStarted = false
  let dayReady = false
  let nightReady = false
  let villageTex: Texture | null = null
  let sunsetTex: Texture | null = null
  let loadedDayTex: Texture | null = null
  let loadedNightTex: Texture | null = null
  let lastDrawTime: number | null = null

  function startTextureLoad(): void {
    if (disposed || loadStarted) return
    if (typeof document === 'undefined' || typeof Image === 'undefined') return
    loadStarted = true
    const loader = new TextureLoader()

    loader.load(compact ? villageMobileUrl : villageDayUrl, (tex: Texture) => {
      if (disposed) { tex.dispose(); return }
      villageTex = configureSkyTexture(tex)
      opts?.onTextureLoad?.()
    })

    loader.load(compact ? mobileSunsetUrl : sunsetUrl, (tex: Texture) => {
      if (disposed) { tex.dispose(); return }
      sunsetTex = configureSkyTexture(tex)
      opts?.onTextureLoad?.()
    })

    loader.load(
      compact ? mobileDayUrl : skyDayUrl,
      (tex: Texture) => {
        if (disposed) {
          tex.dispose()
          return
        }
        configureSkyTexture(tex)
        if (loadedDayTex && loadedDayTex !== tex) loadedDayTex.dispose()
        loadedDayTex = tex
        dayReady = true
        material.uniforms.uSkyDayTex.value = tex
        opts?.onSkyTextureLoad?.('day', tex)
        opts?.onSkyLoaded?.(loadedDayTex, loadedNightTex)
        opts?.onTextureLoad?.()
      },
      undefined,
      () => {
        // 載入失敗靜默維持程式天空，不中斷渲染。
      },
    )

    loader.load(
      compact ? mobileNightUrl : skyNightUrl,
      (tex: Texture) => {
        if (disposed) {
          tex.dispose()
          return
        }
        configureSkyTexture(tex)
        if (loadedNightTex && loadedNightTex !== tex) loadedNightTex.dispose()
        loadedNightTex = tex
        nightReady = true
        material.uniforms.uSkyNightTex.value = tex
        opts?.onSkyTextureLoad?.('night', tex)
        opts?.onSkyLoaded?.(loadedDayTex, loadedNightTex)
        opts?.onTextureLoad?.()
      },
      undefined,
      () => {
        // 載入失敗靜默維持深藍漸層夜空。
      },
    )
  }

  startTextureLoad()

  return {
    uniforms: material.uniforms,
    draw(time: number, daylight: number, state?: ForestSkyDrawState) {
      if (disposed) return
      const safeDaylight = clamp01(daylight)
      const u = material.uniforms
      u.daylight.value = safeDaylight
      u.time.value = time
      u.uSouthView.value = state?.southView ? 1 : 0

      if (state) {
        const isNight = Boolean(state.night)
        const duskVal = clamp01(state.dusk ?? 0)
        u.uNightMix.value = isNight ? 1 : duskVal
        u.uDuskMix.value = isNight ? 0 : duskVal
        if (state.dread !== undefined) u.uDreadMix.value = clamp01(state.dread)
        if (state.overcast !== undefined) u.overcast.value = clamp01(state.overcast)
        if (state.snow !== undefined) u.snow.value = clamp01(state.snow)
        if (state.henesysWeight !== undefined) u.uForestMix.value = 1 - clamp01(state.henesysWeight)
      }

      const rawDt = state?.stepDt !== undefined
        ? state.stepDt
        : (lastDrawTime !== null ? Math.max(0, Math.min(0.08, time - lastDrawTime)) : 0)
      lastDrawTime = time
      const immediate = Boolean(state?.paused) || (state?.stepDt === undefined && rawDt <= 0)

      const activeSky = state?.sunset ? sunsetTex : villageTex
      u.uVillageSky.value = activeSky ?? placeholderDay
      u.uSunset.value = state?.sunset ? 1 : 0
      u.uSunny.value = state?.sunny ? 1 : 0
      if (state?.sunDir) u.uLightDirection.value.copy(state.sunDir)
      u.uVillageMix.value = approachMix(u.uVillageMix.value, activeSky ? 1 : 0, rawDt, immediate)
      const nextDayMix = approachMix(u.uSkyDayMix.value as number, dayReady ? 1 : 0, rawDt, immediate)
      const nextNightMix = approachMix(u.uSkyNightMix.value as number, nightReady ? 1 : 0, rawDt, immediate)
      u.uSkyDayMix.value = nextDayMix
      u.uSkyNightMix.value = nextNightMix
      u.uSkyTexMix.value = Math.max(nextDayMix, nextNightMix)

      const nightAlpha = (u.uNightMix.value as number) * nextNightMix * (1 - (u.uDreadMix.value as number))
      sky.visible = safeDaylight > 0.001 || nightAlpha > 0.001
    },
    dispose() {
      if (disposed) return
      disposed = true
      scene.remove(sky)
      dome.dispose()
      material.dispose()
      clouds.dispose()
      placeholderDay.dispose()
      placeholderNight.dispose()
      villageTex?.dispose()
      sunsetTex?.dispose()
      if (loadedDayTex) {
        loadedDayTex.dispose()
        loadedDayTex = null
      }
      if (loadedNightTex) {
        loadedNightTex.dispose()
        loadedNightTex = null
      }
    },
  }
}
