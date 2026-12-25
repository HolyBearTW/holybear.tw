import {
  AgXToneMapping,
  BackSide,
  Color,
  DepthFormat,
  DepthTexture,
  HalfFloatType,
  MathUtils,
  Matrix4,
  Mesh,
  NearestFilter,
  PCFShadowMap,
  PMREMGenerator,
  RawShaderMaterial,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  UnsignedIntType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type DirectionalLight,
  type HemisphereLight,
  type PerspectiveCamera,
  type PointLight,
  type Texture,
  type WebGLCubeRenderTarget,
  type WebGLRenderer,
} from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputShader } from 'three/addons/shaders/OutputShader.js'

export type QualityTier = 'high' | 'mid' | 'low'

export interface AtmosphereMood {
  night: boolean
  sunset?: boolean
  sunDir?: Vector3    // 世界座標，指向天體，保留真實仰角供散射使用
  dusk: number        // 0..1
  dread: number       // 0..1
  overcast: number    // 0..1
  snow: number        // 0..1
  storm: number       // 0..1
  exploring: boolean
  southView: boolean
  inHenesys: boolean  // 是否在弓箭手村漫遊或鳥瞰
  inCabin: boolean    // 是否在蘑菇屋內（近景 DoF 歸零保護春聯/螢幕/書本）
  paused: boolean
  fogColor: Color     // 線性空間 fog color（已由 forestScene 更新）
  fogNear: number
  fogFar: number
}

export interface AtmosphereLights {
  sun: DirectionalLight
  daylight: HemisphereLight
  cabinLamp?: PointLight
}

export interface ForestAtmosphereOptions {
  initialW?: number
  onTierChange?: (tier: QualityTier) => void
}

export interface ForestAtmosphere {
  readonly tier: QualityTier
  readonly usesComposer: boolean
  readonly hdrGlowScale: number    // 供 forestScene 乘在 litGlow (glow) 上觸發 Bloom
  readonly hdrWindowScale: number  // 供 forestScene 乘在 litWindow (lightBox) 上微泛光
  readonly henesysWeight?: number
  readonly cabinWeight?: number
  resize(physW: number, physH: number): void
  applyMood(mood: AtmosphereMood, stepDt?: number, snap?: boolean): void
  setShadowFocus(x: number, z: number, force?: boolean, overview?: boolean, direction?: Vector3): void
  updateEnvironmentFromSky(dayTex: Texture | null, nightTex?: Texture | null, yawOffset?: number): void
  updateEnvironmentFromSky(kind: 'day' | 'night', texture: Texture | null, yawOffset?: number): void
  compileMesh(mesh: Mesh): void
  recordFrame(dtMs: number, exploring: boolean, paused: boolean): void
  render(): void
  dispose(): void
}

type Vec3Tuple = readonly [number, number, number]

export interface MoodPreset {
  exposure: number
  envIntensity: number
  daylightIntensity: number
  sunIntensity: number
  sunColor: Color
  skyColor: Color
  groundColor: Color
  shadowIntensity: number
  aoStrength: number
  bloomThreshold: number
  bloomStrength: number
  bloomRadius: number
  hdrGlowScale: number
  hdrWindowScale: number
  vignette: number
  saturation: number
  lift: Vec3Tuple
  gamma: Vec3Tuple
  gain: Vec3Tuple
  maxBlur: number
}

interface MoodWorkState {
  exposure: number
  envIntensity: number
  daylightIntensity: number
  sunIntensity: number
  sunColor: Color
  skyColor: Color
  groundColor: Color
  shadowIntensity: number
  aoStrength: number
  bloomThreshold: number
  bloomStrength: number
  bloomRadius: number
  hdrGlowScale: number
  hdrWindowScale: number
  vignette: number
  saturation: number
  lift: [number, number, number]
  gamma: [number, number, number]
  gain: [number, number, number]
  maxBlur: number
}

const SOFTWARE_RENDERER_RE =
  /swiftshader|llvmpipe|softpipe|software|microsoft basic render|mesa offscreen|lavapipe|subzero|apple software/i

const SUN_DIR = new Vector3(5, 12, 5).normalize()
const SHADOW_MOVE_THRESHOLD = 8.5
const SHADOW_NEAR = 2
const WARMUP_FRAMES = 30
const EXPLORE_WINDOW_FRAMES = 48
const EXPLORE_DOWNGRADE_MS = 18.5
const IDLE_WINDOW_FRAMES = 90
const IDLE_DOWNGRADE_MS = 58
const MAX_VALID_DT_MS = 250
const MIN_BLOOM_DIM = 32
const PMREM_SIZE = 256
const TRANSITION_TAU = 0.28
const WEIGHT_SNAP_EPS = 0.001

const ORIGIN = new Vector3(0, 0, 0)
const WORLD_UP = new Vector3(0, 1, 0)
const _tmpTarget = new Vector3()
const _tmpSize = new Vector2()

const CABIN_LAMP_DAY = new Color(0xffc985)
const CABIN_LAMP_NIGHT = new Color(0xffb259)
const CABIN_SKY_WARM = new Color(0xffe4be)
const CABIN_GROUND_WARM = new Color(0x6b4a32)
const DUSK_SUN_COLOR = new Color(0xff9a52)
const DUSK_SKY_COLOR = new Color(0x8f7aa8)

const DAY_TINT = {
  shadow: new Vector3(0.004, 0.013, 0.028),
  ao: new Vector3(0.10, 0.26, 0.40),
  sky: new Color(0x9edaff),
  scatter: new Color(0xffe6ad),
}
const SUNSET_TINT = {
  shadow: new Vector3(0.022, 0.008, 0.032),
  ao: new Vector3(0.30, 0.13, 0.40),
  sky: new Color(0x9095cd),
  scatter: new Color(0xff9949),
}
const NIGHT_TINT = {
  shadow: new Vector3(0.004, 0.012, 0.034),
  ao: new Vector3(0.10, 0.18, 0.38),
  sky: new Color(0x344a77),
  scatter: new Color(0x95b6de),
}

const CABIN_DAY_BASE: MoodPreset = {
  exposure: 1.26,
  envIntensity: 0.82,
  daylightIntensity: 0.82,
  sunIntensity: 2.65,
  sunColor: new Color(0xffe3b0),
  skyColor: new Color(0xbfe0ff),
  groundColor: new Color(0x74a86a),
  shadowIntensity: 0.52,
  aoStrength: 0.88,
  bloomThreshold: 1.16,
  bloomStrength: 0.22,
  bloomRadius: 0.42,
  hdrGlowScale: 1.45,
  hdrWindowScale: 1.18,
  vignette: 0.04,
  saturation: 1.24,
  lift: [0.0040, 0.0040, 0.0050],
  gamma: [0.965, 0.965, 0.960],
  gain: [1.035, 1.010, 0.965],
  maxBlur: 0.0,
}

export const PRESETS: Record<'forestDay' | 'henesysDay' | 'sunset' | 'night' | 'rain' | 'snow' | 'storm' | 'dread', MoodPreset> = {
  forestDay: {
    exposure: 1.18,
    envIntensity: 0.78,
    daylightIntensity: 1.20,
    sunIntensity: 3.15,
    sunColor: new Color(0xffe4b5),
    skyColor: new Color(0x8ad0ff),
    groundColor: new Color(0x4c8276),
    shadowIntensity: 0.86,
    aoStrength: 0.82,
    bloomThreshold: 0.88,
    bloomStrength: 0.16,
    bloomRadius: 0.78,
    hdrGlowScale: 1.85,
    hdrWindowScale: 1.92,
    vignette: 0.06,
    saturation: 1.10,
    lift: [0.0050, 0.0050, 0.0060],
    gamma: [1.015, 1.015, 1.015],
    gain: [1.045, 1.012, 0.952],
    maxBlur: 0.0024,
  },
  henesysDay: {
    exposure: 1.18,
    envIntensity: 0.92,
    daylightIntensity: 1.20,
    sunIntensity: 3.15,
    sunColor: new Color(0xffe4b5),
    skyColor: new Color(0x8ad0ff),
    groundColor: new Color(0x4c8276),
    shadowIntensity: 0.86,
    aoStrength: 0.85,
    bloomThreshold: 0.88,
    bloomStrength: 0.16,
    bloomRadius: 0.78,
    hdrGlowScale: 1.52,
    hdrWindowScale: 1.22,
    vignette: 0.06,
    saturation: 1.10,
    lift: [0.0050, 0.0050, 0.0055],
    gamma: [1.015, 1.015, 1.015],
    gain: [1.045, 1.015, 0.955],
    maxBlur: 0.0040,
  },
  sunset: {
    exposure: 1.18,
    envIntensity: 0.42,
    daylightIntensity: 1.05,
    sunIntensity: 2.85,
    sunColor: new Color(0xff823a),
    skyColor: new Color(0x7e88cc),
    groundColor: new Color(0x3b3358),
    shadowIntensity: 0.88,
    aoStrength: 0.82,
    bloomThreshold: 0.78,
    bloomStrength: 0.24,
    bloomRadius: 0.84,
    hdrGlowScale: 1.65,
    hdrWindowScale: 1.34,
    vignette: 0.14,
    saturation: 1.10,
    lift: [0.0050, 0.0030, 0.0060],
    gamma: [1.015, 1.015, 1.015],
    gain: [1.045, 1.000, 0.970],
    maxBlur: 0.0032,
  },
  night: {
    exposure: 1.18,
    envIntensity: 0.26,
    daylightIntensity: 0.40,
    sunIntensity: 0.95,
    sunColor: new Color(0x90bbff),
    skyColor: new Color(0x4c6ca8),
    groundColor: new Color(0x1c2540),
    shadowIntensity: 0.56,
    aoStrength: 1.15,
    bloomThreshold: 0.86,
    bloomStrength: 0.26,
    bloomRadius: 0.74,
    hdrGlowScale: 1.72,
    hdrWindowScale: 1.38,
    vignette: 0.18,
    saturation: 1.10,
    lift: [0.0020, 0.0005, 0.0065],
    gamma: [0.925, 0.935, 0.945],
    gain: [0.965, 1.000, 1.040],
    maxBlur: 0.0032,
  },
  rain: {
    exposure: 1.22,
    envIntensity: 0.72,
    daylightIntensity: 0.85,
    sunIntensity: 1.38,
    sunColor: new Color(0xd2e2f2),
    skyColor: new Color(0x9eb6ce),
    groundColor: new Color(0x394b5a),
    shadowIntensity: 0.42,
    aoStrength: 0.95,
    bloomThreshold: 1.12,
    bloomStrength: 0.24,
    bloomRadius: 0.46,
    hdrGlowScale: 1.58,
    hdrWindowScale: 1.26,
    vignette: 0.05,
    saturation: 1.16,
    lift: [-0.0025, 0.0, 0.0045],
    gamma: [0.925, 0.930, 0.935],
    gain: [0.975, 1.000, 1.025],
    maxBlur: 0.0026,
  },
  snow: {
    exposure: 1.24,
    envIntensity: 0.80,
    daylightIntensity: 0.95,
    sunIntensity: 1.65,
    sunColor: new Color(0xe8f3fc),
    skyColor: new Color(0xd8e6f2),
    groundColor: new Color(0x7a8ca0),
    shadowIntensity: 0.60,
    aoStrength: 0.68,
    bloomThreshold: 1.18,
    bloomStrength: 0.20,
    bloomRadius: 0.40,
    hdrGlowScale: 1.50,
    hdrWindowScale: 1.22,
    vignette: 0.04,
    saturation: 1.16,
    lift: [0.0, 0.0005, 0.0040],
    gamma: [0.935, 0.940, 0.945],
    gain: [0.985, 1.000, 1.020],
    maxBlur: 0.0020,
  },
  storm: {
    exposure: 1.18,
    envIntensity: 0.68,
    daylightIntensity: 0.88,
    sunIntensity: 1.08,
    sunColor: new Color(0xdde9f5),
    skyColor: new Color(0xc9dae9),
    groundColor: new Color(0x6b7d91),
    shadowIntensity: 0.48,
    aoStrength: 0.95,
    bloomThreshold: 1.18,
    bloomStrength: 0.18,
    bloomRadius: 0.38,
    hdrGlowScale: 1.45,
    hdrWindowScale: 1.18,
    vignette: 0.05,
    saturation: 1.14,
    lift: [-0.0010, 0.0005, 0.0040],
    gamma: [0.930, 0.935, 0.940],
    gain: [0.980, 1.000, 1.025],
    maxBlur: 0.0016,
  },
  dread: {
    exposure: 1.20,
    envIntensity: 0.09,
    daylightIntensity: 0.15,
    sunIntensity: 0.24,
    sunColor: new Color(0x8c82ff),
    skyColor: new Color(0x3d3166),
    groundColor: new Color(0x160b24),
    shadowIntensity: 0.58,
    aoStrength: 0.85,
    bloomThreshold: 1.06,
    bloomStrength: 0.32,
    bloomRadius: 0.52,
    hdrGlowScale: 1.82,
    hdrWindowScale: 1.32,
    vignette: 0.0,
    saturation: 1.08,
    lift: [0.0030, -0.0020, 0.0065],
    gamma: [0.940, 0.915, 0.960],
    gain: [1.030, 0.965, 1.030],
    maxBlur: 0.0020,
  },
}

const ENV_VERTEX_SHADER = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const ENV_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunTightness;
varying vec3 vDir;

void main() {
  float dLen = length(vDir);
  vec3 d = dLen > 1e-6 ? (vDir / dLen) : vec3(0.0, 1.0, 0.0);
  float up = clamp(d.y, 0.0, 1.0);
  float down = clamp(-d.y, 0.0, 1.0);

  vec3 sky = mix(uHorizon, uZenith, pow(max(up, 0.0), 0.58));
  sky += uHorizon * 0.14 * exp(-abs(d.y) * 5.5);
  vec3 col = mix(sky, uGround, smoothstep(0.0, 0.42, down));

  float mu = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunColor * (0.28 * pow(mu, 4.0) + pow(mu, uSunTightness));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`

const ENV_EQUIRECT_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uSkyTex;
uniform float uSkyYaw;
uniform vec3 uGroundBounce;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunTightness;
uniform float uCloudBoost;
varying vec3 vDir;

const float INV_TAU = 0.15915494309189535;
const float INV_PI  = 0.3183098861837907;

void main() {
  float dLen = length(vDir);
  vec3 d = dLen > 1e-6 ? (vDir / dLen) : vec3(0.0, 1.0, 0.0);
  // 與 forestSky.ts 完全一致的等距柱狀朝向：u = 0.5 朝向 +Z，u = 0 朝向 -Z。
  float hLen = abs(d.x) + abs(d.z);
  float az = hLen > 1e-6 ? atan(-d.x, d.z) : 0.0;
  float u = fract(az * INV_TAU + 0.5 + uSkyYaw);
  float v = clamp(asin(clamp(d.y, -1.0, 1.0)) * INV_PI + 0.5, 0.002, 0.998);

  vec3 col = texture2D(uSkyTex, vec2(u, v)).rgb;
  // 輕量逆動態範圍擴張：將最亮雲朵適度提亮為柔和 HDR 面光源。
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float bright = max(luma - 0.70, 0.0);
  col += col * (bright * bright) * uCloudBoost;

  // 下半球柔和草地反射，防止屋簷底部出現偏藍倒影。
  float down = clamp(-d.y, 0.0, 1.0);
  col = mix(col, uGroundBounce, smoothstep(0.0, 0.36, down));

  // 疊加 HDR 暖金太陽圓盤 / 冷銀月輪，賦予金屬與濕石真實高光峰。
  float mu = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunColor * (0.24 * pow(mu, 6.0) + pow(mu, uSunTightness));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`

// 跨 GLSL ES 1.00 / 3.00 純 IEEE 754 HDR 安全閥（不使用 ES 3.00 專屬內建函式）：
// NaN 比較皆為 false -> 0.0；+Inf / 超上限 -> 16.0；-Inf / 負值 -> 0.0。
const SANITIZE_HDR_GLSL = /* glsl */ `
vec3 sanitizeHdr(vec3 c) {
  return vec3(
    (c.r >= 0.0 && c.r <= 16.0) ? c.r : (c.r > 16.0 ? 16.0 : 0.0),
    (c.g >= 0.0 && c.g <= 16.0) ? c.g : (c.g > 16.0 ? 16.0 : 0.0),
    (c.b >= 0.0 && c.b <= 16.0) ? c.b : (c.b > 16.0 ? 16.0 : 0.0)
  );
}
`

const HIGH_PASS_MAIN_MARKER = 'void main() {'
const HIGH_PASS_TEXEL_MARKER = 'vec4 texel = texture2D( tDiffuse, vUv );'

// 接觸陰影、景深與高度霧共用同一筆中心深度。
const DEPTH_ATMO_DOF_FRAGMENT_SHADER = /* glsl */ `
#include <packing>

#ifndef CONTACT_AO_TAPS
  #define CONTACT_AO_TAPS 0
#endif
#ifndef DOF_TAPS
  #define DOF_TAPS 0
#endif

uniform sampler2D tDiffuse;
uniform sampler2D tDepth;
uniform vec2 uTexelSize;
uniform vec2 uProjScale;
uniform float uAoStrength;
uniform float uMaxBlur;
uniform float uNearStart;
uniform float uNearFull;
uniform float uFarStart;
uniform float uFarFull;
uniform float uCameraNear;
uniform float uCameraFar;
uniform float uAspectInv;
uniform vec3 uAoTint;
uniform mat4 uInvViewMatrix;
uniform vec3 uSunDirView;
uniform vec3 uFogSkyColor;
uniform vec3 uFogInscatterColor;
uniform vec4 uHeightFog; // baseY, falloff, startDist, density
uniform float uCabinWeight;

varying vec2 vUv;
${SANITIZE_HDR_GLSL}
float ignNoise(vec2 fragCoord) {
  return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
}

vec2 vogelSample(int idx, int count, float phi) {
  const float GOLDEN_ANGLE = 2.399963229728653;
  float r = sqrt((float(idx) + 0.5) / float(count));
  float theta = float(idx) * GOLDEN_ANGLE + phi;
  return vec2(cos(theta), sin(theta)) * r;
}

float linearDistFromDepth(float d) {
  return -perspectiveDepthToViewZ(d, uCameraNear, uCameraFar);
}

vec3 viewPosFromDepth(vec2 uv, float d) {
  float z = perspectiveDepthToViewZ(d, uCameraNear, uCameraFar);
  vec2 ndc = uv * 2.0 - 1.0;
  return vec3(ndc * uProjScale * (-z), z);
}

vec3 reconstructViewNormal(vec2 uv, vec3 posC) {
  vec2 dx = vec2(uTexelSize.x, 0.0);
  vec2 dy = vec2(0.0, uTexelSize.y);
  vec2 uvL = clamp(uv - dx, vec2(0.0005), vec2(0.9995));
  vec2 uvR = clamp(uv + dx, vec2(0.0005), vec2(0.9995));
  vec2 uvD = clamp(uv - dy, vec2(0.0005), vec2(0.9995));
  vec2 uvU = clamp(uv + dy, vec2(0.0005), vec2(0.9995));
  vec3 pL = viewPosFromDepth(uvL, texture2D(tDepth, uvL).r);
  vec3 pR = viewPosFromDepth(uvR, texture2D(tDepth, uvR).r);
  vec3 pD = viewPosFromDepth(uvD, texture2D(tDepth, uvD).r);
  vec3 pU = viewPosFromDepth(uvU, texture2D(tDepth, uvU).r);
  vec3 dPdx = (abs(pR.z - posC.z) < abs(posC.z - pL.z)) ? (pR - posC) : (posC - pL);
  vec3 dPdy = (abs(pU.z - posC.z) < abs(posC.z - pD.z)) ? (pU - posC) : (posC - pD);
  vec3 n = cross(dPdx, dPdy);
  float nLen = length(n);
  return nLen > 1e-6 ? (n / nLen) : vec3(0.0, 0.0, 1.0);
}

void main() {
  vec3 center = sanitizeHdr(texture2D(tDiffuse, vUv).rgb);
  float centerDepth = texture2D(tDepth, vUv).r;
  vec3 posC = viewPosFromDepth(vUv, centerDepth);
  float centerDist = -posC.z;
  float phi = ignNoise(gl_FragCoord.xy) * 6.28318530718;

  // 1. Screen-Space Depth Contact AO（0 額外 Pass，僅作用於不透明深度的近距細縫）
  #if CONTACT_AO_TAPS > 0
  if (uAoStrength > 0.001 && centerDepth < 0.999 && centerDist < 28.0 && centerDist < uCameraFar * 0.96) {
    vec3 viewN = reconstructViewNormal(vUv, posC);
    float worldRadius = mix(0.38, 0.82, smoothstep(2.0, 18.0, centerDist));
    vec2 rawUvRad = vec2(
      worldRadius / max(centerDist * uProjScale.x, 1e-3),
      worldRadius / max(centerDist * uProjScale.y, 1e-3)
    ) * 0.5;
    vec2 uvRad = clamp(rawUvRad, uTexelSize * 1.5, vec2(0.045));
    float bias = 0.020 + 0.0022 * centerDist;

    float occ = 0.0;
    for (int i = 0; i < CONTACT_AO_TAPS; i++) {
      vec2 disk = vogelSample(i, CONTACT_AO_TAPS, phi);
      vec2 suv = clamp(vUv + disk * uvRad, vec2(0.0005), vec2(0.9995));
      float sDepth = texture2D(tDepth, suv).r;
      if (sDepth < 0.999) {
        vec3 sPos = viewPosFromDepth(suv, sDepth);
        vec3 v = sPos - posC;
        float distS = sqrt(max(dot(v, v), 1e-8));
        float nDotV = dot(viewN, v) / distS;
        float horizon = max(nDotV - bias, 0.0);
        float falloff = clamp(1.0 - distS / worldRadius, 0.0, 1.0);
        float rangeGuard = 1.0 - smoothstep(worldRadius * 0.72, worldRadius * 1.45, distS);
        occ += horizon * falloff * falloff * rangeGuard;
      }
    }

    float distFade = 1.0 - smoothstep(16.0, 28.0, centerDist);
    float rawAo = clamp((occ / float(CONTACT_AO_TAPS)) * uAoStrength * 1.55 * distFade, 0.0, 0.52);
    // 天光只染色遮蔽處，保留發光體的高光。
    float cPeak = max(center.r, max(center.g, center.b));
    float lumaProtect = 1.0 - smoothstep(0.95, 1.55, cPeak) * 0.85;
    center *= mix(vec3(1.0), uAoTint, rawAo * lumaProtect);
  }
  #endif

  vec3 col = center;

  // 2. 奶油狀遠景景深（Vogel Disk Bokeh DoF，含前景防漏血與高光圓盤加權）
  #if DOF_TAPS > 0
  if (uMaxBlur > 1e-5) {
    float nearCoc = 1.0 - smoothstep(uNearFull, uNearStart, centerDist);
    float farCoc = smoothstep(uFarStart, uFarFull, centerDist);
    float coc = clamp(max(nearCoc, farCoc), 0.0, 1.0) * uMaxBlur;

    if (coc > 1e-5) {
      vec3 acc = center;
      float wSum = 1.0;
      vec2 radius = vec2(coc * uAspectInv, coc);
      bool isFar = farCoc >= nearCoc;
      float dofPhi = phi + 1.17;

      for (int i = 0; i < DOF_TAPS; i++) {
        vec2 offset = vogelSample(i, DOF_TAPS, dofPhi);
        vec2 suv = clamp(vUv + offset * radius, vec2(0.001), vec2(0.999));
        float sd = linearDistFromDepth(texture2D(tDepth, suv).r);
        float depthW = isFar ? smoothstep(centerDist - 1.2, centerDist - 0.1, sd) : 1.0;
        vec3 sCol = sanitizeHdr(texture2D(tDiffuse, suv).rgb);
        float sPeak = max(sCol.r, max(sCol.g, sCol.b));
        float bokehW = 1.0 + clamp(sPeak - 0.85, 0.0, 2.2) * 0.55;
        float w = depthW * bokehW;
        acc += sCol * w;
        wSum += w;
      }

      col = acc / max(wSum, 1e-5);
    }
  }
  #endif

  // 3. 在景深合成後一次積分，避免周遭未套霧的散景樣本稀釋遠霧。
  if (centerDepth < 0.999) {
    float rayLength = length(posC);
    if (rayLength > uHeightFog.z) {
      vec3 viewDir = posC / rayLength;
      float worldY = (uInvViewMatrix * vec4(posC, 1.0)).y;
      float startY = mix(uInvViewMatrix[3].y, worldY, uHeightFog.z / rayLength);
      // 從較低端積分 exp(-falloff * (y - baseY))，水平射線取極限；限制低谷指數上限避免山谷／弓箭手村被洗白。
      float h = abs(worldY - startY) * uHeightFog.y;
      float expArg = clamp((uHeightFog.x - min(startY, worldY)) * uHeightFog.y, -12.0, 1.2);
      float avgDensity = exp(expArg)
                       * (h < 0.001 ? 1.0 - 0.5 * h : (1.0 - exp(-h)) / h);
      float opticalDepth = avgDensity * uHeightFog.w * (rayLength - uHeightFog.z);
      float fog = clamp((1.0 - exp(-opticalDepth)) * (1.0 - uCabinWeight * 0.88), 0.0, 0.55);
      float mie = pow(max(dot(viewDir, uSunDirView), 0.0), 6.0);
      col = mix(col, mix(uFogSkyColor, uFogInscatterColor, mie), fog);
    }
  }

  gl_FragColor = vec4(sanitizeHdr(col), 1.0);
}
`

// RawShaderMaterial 明確指定 AgX 與 sRGB，寫入 SMAA 中繼貼圖時也只轉換一次。
const AGX_FINAL_GRADE_FRAGMENT_SHADER = /* glsl */ `
precision highp float;
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>
#define TONE_MAPPING
#define toneMapping AgXToneMapping
#define linearToOutputTexel sRGBTransferOETF

uniform sampler2D tDiffuse;
uniform vec3 uLift;
uniform vec3 uGamma;
uniform vec3 uGain;
uniform vec3 uShadowTint;
uniform float uSaturation;
uniform float uVignette;
varying vec2 vUv;
${SANITIZE_HDR_GLSL}

void main() {
  vec3 col = sanitizeHdr(texture2D(tDiffuse, vUv).rgb);
  float shadow = 1.0 - smoothstep(0.0, 0.38, dot(col, vec3(0.2126, 0.7152, 0.0722)));
  col += uLift * (1.0 - clamp(col, 0.0, 1.0)) + uShadowTint * shadow;
  col = pow(max(col, vec3(0.0)), vec3(1.0) / uGamma) * uGain;

  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(mix(vec3(luma), col, uSaturation), vec3(0.0));

  vec2 q = vUv - 0.5;
  col *= 1.0 - uVignette * smoothstep(0.04, 0.5, dot(q, q));

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

function clamp01(value: number): number {
  return Number.isFinite(value) ? MathUtils.clamp(value, 0, 1) : 0
}

function dampWeight(curW: number, targetW: number, stepDt: number | undefined, immediate: boolean): number {
  if (immediate) return targetW
  if (stepDt === undefined || !Number.isFinite(stepDt) || stepDt <= 0) return curW
  const alpha = 1 - Math.exp(-Math.min(stepDt, 0.1) / TRANSITION_TAU)
  const next = MathUtils.lerp(curW, targetW, alpha)
  return Math.abs(targetW - next) < WEIGHT_SNAP_EPS ? targetW : next
}

function detectSoftwareRenderer(renderer: WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext?.()
    if (!gl) return false
    const dbg = gl.getExtension?.('WEBGL_debug_renderer_info')
    const raw: unknown = dbg
      ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER)
    return typeof raw === 'string' && SOFTWARE_RENDERER_RE.test(raw)
  } catch {
    return false
  }
}

function hasHalfFloatColorBuffer(renderer: WebGLRenderer): boolean {
  try {
    return Boolean(
      renderer.extensions?.has('EXT_color_buffer_float') ||
      renderer.extensions?.has('EXT_color_buffer_half_float'),
    )
  } catch {
    return false
  }
}

function hasMultisampledRttExtension(renderer: WebGLRenderer): boolean {
  try {
    return Boolean(renderer.extensions?.has('WEBGL_multisampled_render_to_texture'))
  } catch {
    return false
  }
}

export function detectQualityTier(renderer: WebGLRenderer, viewportW: number): QualityTier {
  const win = typeof window !== 'undefined' ? window : undefined
  const nav = typeof navigator !== 'undefined' ? navigator : undefined
  const width = Number.isFinite(viewportW) ? viewportW : (win?.innerWidth ?? 1280)

  const reducedMotion = Boolean(win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
  const coarsePointer = Boolean(win?.matchMedia?.('(pointer: coarse)')?.matches)
  const cores = typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4
  const navWithMem = nav as { deviceMemory?: number } | undefined
  const deviceMemory = typeof navWithMem?.deviceMemory === 'number' ? navWithMem.deviceMemory : 8
  const isSoftware = detectSoftwareRenderer(renderer)
  const hasHalfFloat = hasHalfFloatColorBuffer(renderer)
  const maxTex = renderer.capabilities?.maxTextureSize ?? 2048

  if (
    width < 768 ||
    reducedMotion ||
    isSoftware ||
    !hasHalfFloat ||
    deviceMemory <= 2 ||
    maxTex < 2048
  ) {
    return 'low'
  }

  if (width < 1024 || coarsePointer || cores <= 4 || deviceMemory <= 4) {
    return 'mid'
  }

  return 'high'
}

function createMoodWorkState(): MoodWorkState {
  const src = PRESETS.forestDay
  return {
    exposure: src.exposure,
    envIntensity: src.envIntensity,
    daylightIntensity: src.daylightIntensity,
    sunIntensity: src.sunIntensity,
    sunColor: src.sunColor.clone(),
    skyColor: src.skyColor.clone(),
    groundColor: src.groundColor.clone(),
    shadowIntensity: src.shadowIntensity,
    aoStrength: src.aoStrength,
    bloomThreshold: src.bloomThreshold,
    bloomStrength: src.bloomStrength,
    bloomRadius: src.bloomRadius,
    hdrGlowScale: src.hdrGlowScale,
    hdrWindowScale: src.hdrWindowScale,
    vignette: src.vignette,
    saturation: src.saturation,
    lift: [src.lift[0], src.lift[1], src.lift[2]],
    gamma: [src.gamma[0], src.gamma[1], src.gamma[2]],
    gain: [src.gain[0], src.gain[1], src.gain[2]],
    maxBlur: src.maxBlur,
  }
}

function copyPreset(dst: MoodWorkState, src: MoodPreset): void {
  dst.exposure = src.exposure
  dst.envIntensity = src.envIntensity
  dst.daylightIntensity = src.daylightIntensity
  dst.sunIntensity = src.sunIntensity
  dst.sunColor.copy(src.sunColor)
  dst.skyColor.copy(src.skyColor)
  dst.groundColor.copy(src.groundColor)
  dst.shadowIntensity = src.shadowIntensity
  dst.aoStrength = src.aoStrength
  dst.bloomThreshold = src.bloomThreshold
  dst.bloomStrength = src.bloomStrength
  dst.bloomRadius = src.bloomRadius
  dst.hdrGlowScale = src.hdrGlowScale
  dst.hdrWindowScale = src.hdrWindowScale
  dst.vignette = src.vignette
  dst.saturation = src.saturation
  dst.lift[0] = src.lift[0]; dst.lift[1] = src.lift[1]; dst.lift[2] = src.lift[2]
  dst.gamma[0] = src.gamma[0]; dst.gamma[1] = src.gamma[1]; dst.gamma[2] = src.gamma[2]
  dst.gain[0] = src.gain[0]; dst.gain[1] = src.gain[1]; dst.gain[2] = src.gain[2]
  dst.maxBlur = src.maxBlur
}

function lerpTuple(dst: [number, number, number], src: Vec3Tuple, t: number): void {
  dst[0] = MathUtils.lerp(dst[0], src[0], t)
  dst[1] = MathUtils.lerp(dst[1], src[1], t)
  dst[2] = MathUtils.lerp(dst[2], src[2], t)
}

function blendPreset(dst: MoodWorkState, src: MoodPreset, weight: number, lightWeight: number = weight): void {
  if (weight <= 0 && lightWeight <= 0) return
  if (lightWeight > 0) {
    dst.envIntensity = MathUtils.lerp(dst.envIntensity, src.envIntensity, lightWeight)
    dst.daylightIntensity = MathUtils.lerp(dst.daylightIntensity, src.daylightIntensity, lightWeight)
    dst.sunIntensity = MathUtils.lerp(dst.sunIntensity, src.sunIntensity, lightWeight)
    dst.sunColor.lerp(src.sunColor, lightWeight)
    dst.skyColor.lerp(src.skyColor, lightWeight)
    dst.groundColor.lerp(src.groundColor, lightWeight)
  }
  if (weight > 0) {
    dst.exposure = MathUtils.lerp(dst.exposure, src.exposure, weight)
    dst.shadowIntensity = MathUtils.lerp(dst.shadowIntensity, src.shadowIntensity, weight)
    dst.aoStrength = MathUtils.lerp(dst.aoStrength, src.aoStrength, weight)
    dst.bloomThreshold = MathUtils.lerp(dst.bloomThreshold, src.bloomThreshold, weight)
    dst.bloomStrength = MathUtils.lerp(dst.bloomStrength, src.bloomStrength, weight)
    dst.bloomRadius = MathUtils.lerp(dst.bloomRadius, src.bloomRadius, weight)
    dst.hdrGlowScale = MathUtils.lerp(dst.hdrGlowScale, src.hdrGlowScale, weight)
    dst.hdrWindowScale = MathUtils.lerp(dst.hdrWindowScale, src.hdrWindowScale, weight)
    dst.vignette = MathUtils.lerp(dst.vignette, src.vignette, weight)
    dst.saturation = MathUtils.lerp(dst.saturation, src.saturation, weight)
    lerpTuple(dst.lift, src.lift, weight)
    lerpTuple(dst.gamma, src.gamma, weight)
    lerpTuple(dst.gain, src.gain, weight)
    dst.maxBlur = MathUtils.lerp(dst.maxBlur, src.maxBlur, weight)
  }
}

function bakeProceduralEnvironments(renderer: WebGLRenderer): {
  envDay: WebGLCubeRenderTarget
  envNight: WebGLCubeRenderTarget
} {
  const pmrem = new PMREMGenerator(renderer)
  const envScene = new Scene()
  const sphereGeo = new SphereGeometry(10, 24, 16)
  const skyMat = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    fog: false,
    uniforms: {
      uZenith: { value: new Vector3(0.17, 0.43, 0.92) },
      uHorizon: { value: new Vector3(0.48, 0.63, 0.74) },
      uGround: { value: new Vector3(0.17, 0.30, 0.14) },
      uSunDir: { value: SUN_DIR.clone() },
      uSunColor: { value: new Vector3(2.40, 1.72, 0.85) },
      uSunTightness: { value: 36.0 },
    },
    vertexShader: ENV_VERTEX_SHADER,
    fragmentShader: ENV_FRAGMENT_SHADER,
  })
  const skyMesh = new Mesh(sphereGeo, skyMat)
  skyMesh.frustumCulled = false
  envScene.add(skyMesh)

  const prevShadowEnabled = renderer.shadowMap.enabled
  const prevRT = renderer.getRenderTarget()
  const prevFace = renderer.getActiveCubeFace?.() ?? 0
  const prevMip = renderer.getActiveMipmapLevel?.() ?? 0
  renderer.shadowMap.enabled = false

  try {
    const envDay = pmrem.fromScene(envScene, 0, 0.1, 50, { size: PMREM_SIZE })

    skyMat.uniforms.uZenith.value.set(0.07, 0.16, 0.42)
    skyMat.uniforms.uHorizon.value.set(0.11, 0.18, 0.35)
    skyMat.uniforms.uGround.value.set(0.04, 0.055, 0.12)
    skyMat.uniforms.uSunColor.value.set(0.65, 0.85, 1.35)
    skyMat.uniforms.uSunTightness.value = 24.0

    const envNight = pmrem.fromScene(envScene, 0, 0.1, 50, { size: PMREM_SIZE })
    return { envDay, envNight }
  } finally {
    renderer.setRenderTarget(prevRT, prevFace, prevMip)
    renderer.shadowMap.enabled = prevShadowEnabled
    pmrem.dispose()
    sphereGeo.dispose()
    skyMat.dispose()
  }
}

function bakeSkyTextureEnvironment(
  renderer: WebGLRenderer,
  kind: 'day' | 'night',
  skyTex: Texture,
  yawOffset = 0,
): WebGLCubeRenderTarget {
  const pmrem = new PMREMGenerator(renderer)
  const envScene = new Scene()
  const sphereGeo = new SphereGeometry(10, 32, 16)
  const isDay = kind === 'day'
  const skyMat = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    fog: false,
    uniforms: {
      uSkyTex: { value: skyTex },
      uSkyYaw: { value: Number.isFinite(yawOffset) ? yawOffset : 0 },
      uGroundBounce: {
        value: isDay ? new Vector3(0.16, 0.27, 0.12) : new Vector3(0.035, 0.05, 0.11),
      },
      uSunDir: { value: SUN_DIR.clone() },
      uSunColor: {
        value: isDay ? new Vector3(3.6, 2.7, 1.45) : new Vector3(0.75, 0.98, 1.55),
      },
      uSunTightness: { value: isDay ? 48.0 : 32.0 },
      uCloudBoost: { value: isDay ? 0.85 : 0.35 },
    },
    vertexShader: ENV_VERTEX_SHADER,
    fragmentShader: ENV_EQUIRECT_FRAGMENT_SHADER,
  })
  const skyMesh = new Mesh(sphereGeo, skyMat)
  skyMesh.frustumCulled = false
  envScene.add(skyMesh)

  const prevShadowEnabled = renderer.shadowMap.enabled
  const prevRT = renderer.getRenderTarget()
  const prevFace = renderer.getActiveCubeFace?.() ?? 0
  const prevMip = renderer.getActiveMipmapLevel?.() ?? 0
  renderer.shadowMap.enabled = false

  try {
    return pmrem.fromScene(envScene, 0, 0.1, 50, { size: PMREM_SIZE })
  } finally {
    renderer.setRenderTarget(prevRT, prevFace, prevMip)
    renderer.shadowMap.enabled = prevShadowEnabled
    pmrem.dispose()
    sphereGeo.dispose()
    skyMat.dispose()
  }
}

function createSceneRT(w: number, h: number, samples: number, needDepth: boolean): WebGLRenderTarget {
  const depthTexture = needDepth ? new DepthTexture(w, h, UnsignedIntType) : null
  if (depthTexture) {
    depthTexture.format = DepthFormat
    depthTexture.type = UnsignedIntType
    depthTexture.minFilter = NearestFilter
    depthTexture.magFilter = NearestFilter
    depthTexture.generateMipmaps = false
  }
  return new WebGLRenderTarget(w, h, {
    type: HalfFloatType,
    samples,
    depthBuffer: true,
    stencilBuffer: false,
    depthTexture,
    resolveDepthBuffer: needDepth,
    resolveStencilBuffer: false,
    // MSAA 路徑在 RenderPass 後只取樣解析好的色彩與深度。
    storeMultisampledColorBuffer: false,
    storeMultisampledDepthBuffer: false,
  })
}

function createDepthAtmoDofShader(camera: PerspectiveCamera, physW: number, physH: number, tier: QualityTier) {
  const aoTaps = tier === 'high' ? 12 : tier === 'mid' ? 6 : 0
  const dofTaps = tier === 'high' ? 16 : tier === 'mid' ? 8 : 0
  return {
    name: 'DepthAtmoDofPass',
    defines: {
      CONTACT_AO_TAPS: aoTaps,
      DOF_TAPS: dofTaps,
    },
    uniforms: {
      tDiffuse: { value: null },
      tDepth: { value: null },
      uTexelSize: { value: new Vector2(1 / Math.max(1, physW), 1 / Math.max(1, physH)) },
      uProjScale: { value: new Vector2(1, 1) },
      uAoStrength: { value: PRESETS.forestDay.aoStrength },
      uMaxBlur: { value: 0.0 },
      uNearStart: { value: 1.2 },
      uNearFull: { value: 0.45 },
      uFarStart: { value: 15.0 },
      uFarFull: { value: 42.0 },
      uCameraNear: { value: camera.near },
      uCameraFar: { value: camera.far },
      uAspectInv: { value: physH / Math.max(1, physW) },
      uAoTint: { value: DAY_TINT.ao },
      uInvViewMatrix: { value: camera.matrixWorld },
      uSunDirView: { value: SUN_DIR },
      uFogSkyColor: { value: DAY_TINT.sky },
      uFogInscatterColor: { value: DAY_TINT.scatter },
      uHeightFog: { value: new Vector4(-3.2, 0.24, 34, 0.0032) },
      uCabinWeight: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position, 1.0);
      }
    `,
    fragmentShader: DEPTH_ATMO_DOF_FRAGMENT_SHADER,
  }
}

function resolveInitialSize(renderer: WebGLRenderer): [number, number] {
  _tmpSize.set(0, 0)
  renderer.getDrawingBufferSize?.(_tmpSize)
  if (_tmpSize.x <= 0 || _tmpSize.y <= 0) {
    renderer.getSize?.(_tmpSize)
  }
  const w = Math.max(1, Math.round(_tmpSize.x > 0 ? _tmpSize.x : 300))
  const h = Math.max(1, Math.round(_tmpSize.y > 0 ? _tmpSize.y : 150))
  return [w, h]
}

export function createForestAtmosphere(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  lights: AtmosphereLights,
  opts?: ForestAtmosphereOptions,
): ForestAtmosphere {
  const { sun, daylight, cabinLamp } = lights
  const initialW = opts?.initialW ?? (typeof window !== 'undefined' ? window.innerWidth : 1280)
  const isSoftware = detectSoftwareRenderer(renderer)
  const hasHalfFloat = hasHalfFloatColorBuffer(renderer)
  const hasMsRttExt = hasMultisampledRttExtension(renderer)
  const maxTex = renderer.capabilities?.maxTextureSize ?? 2048
  const maxSamples = Math.max(0, renderer.capabilities?.maxSamples ?? 0)

  let tier: QualityTier = detectQualityTier(renderer, initialW)
  const usesComposer = hasHalfFloat && tier !== 'low'

  renderer.toneMapping = AgXToneMapping
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMappingExposure = PRESETS.forestDay.exposure

  let [physW, physH] = resolveInitialSize(renderer)
  let hasZeroViewport = false
  let disposed = false

  let envDay: WebGLCubeRenderTarget | null = null
  let envNight: WebGLCubeRenderTarget | null = null
  let bakedDayTex: Texture | null = null
  let bakedNightTex: Texture | null = null

  if (usesComposer) {
    const baked = bakeProceduralEnvironments(renderer)
    envDay = baked.envDay
    envNight = baked.envNight
    scene.environment = envDay.texture
    scene.environmentIntensity = PRESETS.forestDay.envIntensity
  } else {
    scene.environment = null
  }

  let sceneRT: WebGLRenderTarget | null = null
  let postRT: WebGLRenderTarget | null = null
  let composer: EffectComposer | null = null
  let renderPass: RenderPass | null = null
  let depthAtmoDofPass: ShaderPass | null = null
  let bloomPass: UnrealBloomPass | null = null
  let finalGradePass: ShaderPass | null = null
  let smaaPass: SMAAPass | null = null

  function canUseSmaa(): boolean {
    return typeof Image !== 'undefined'
  }

  function syncDepthAtmoDofDefines(): void {
    if (!depthAtmoDofPass) return
    const aoTaps = tier === 'high' ? 6 : tier === 'mid' ? 4 : 0
    const dofTaps = tier === 'high' ? 8 : tier === 'mid' ? 6 : 0
    const defs = depthAtmoDofPass.material.defines
    if (defs.CONTACT_AO_TAPS !== aoTaps || defs.DOF_TAPS !== dofTaps) {
      defs.CONTACT_AO_TAPS = aoTaps
      defs.DOF_TAPS = dofTaps
      depthAtmoDofPass.material.needsUpdate = true
    }
  }

  function syncPassEnabled(): void {
    const tiny = physW < MIN_BLOOM_DIM || physH < MIN_BLOOM_DIM
    const active = tier !== 'low'
    if (depthAtmoDofPass) {
      depthAtmoDofPass.enabled = active
      if (!active || tiny) {
        depthAtmoDofPass.uniforms.uMaxBlur.value = 0
        depthAtmoDofPass.uniforms.uAoStrength.value = 0
      }
    }
    if (bloomPass) {
      bloomPass.enabled = active && !tiny
    }
    if (smaaPass) {
      smaaPass.enabled = active && (sceneRT?.samples ?? 0) === 0
    }
  }

  function syncBloomSafeSize(w: number, h: number): void {
    if (!bloomPass) return
    if (w < MIN_BLOOM_DIM || h < MIN_BLOOM_DIM) {
      bloomPass.setSize(Math.max(MIN_BLOOM_DIM, w), Math.max(MIN_BLOOM_DIM, h))
    }
  }

  if (usesComposer) {
    // T2：若支援 WEBGL_multisampled_render_to_texture，回退 samples = 0 + SMAAPass 避免 DEPTH_ATTACHMENT 報錯。
    const initialNeedDepth = tier !== 'low'
    const initialSamples = tier === 'high' && !hasMsRttExt ? Math.min(4, maxSamples) : 0
    sceneRT = createSceneRT(physW, physH, initialSamples, initialNeedDepth)
    postRT = new WebGLRenderTarget(physW, physH, {
      type: HalfFloatType,
      samples: 0,
      depthBuffer: false,
      stencilBuffer: false,
    })

    composer = new EffectComposer(renderer, sceneRT)
    composer.renderTarget2.dispose()
    composer.renderTarget2 = postRT
    composer.setPixelRatio(1)

    // T1 管線順序：RenderPass(sceneRT) -> DepthAtmoDofPass(-> postRT + swap) -> UnrealBloomPass(postRT) -> AgxFinalGradePass -> [SMAAPass]
    renderPass = new RenderPass(scene, camera)
    composer.addPass(renderPass)

    depthAtmoDofPass = new ShaderPass(createDepthAtmoDofShader(camera, physW, physH, tier))
    depthAtmoDofPass.material.depthTest = false
    depthAtmoDofPass.material.depthWrite = false
    depthAtmoDofPass.uniforms.tDepth.value = sceneRT.depthTexture
    // RenderPass 更新場景相機後再轉換日照方向，避免旋轉視角時落後一幀。
    depthAtmoDofPass.uniforms.uInvViewMatrix.value = camera.matrixWorld
    depthAtmoDofPass.material.onBeforeRender = () => {
      depthAtmoDofPass!.uniforms.uSunDirView.value.copy(savedMood.sunDir ?? lightDir).transformDirection(camera.matrixWorldInverse)
    }
    composer.addPass(depthAtmoDofPass)

    bloomPass = new UnrealBloomPass(
      new Vector2(Math.max(MIN_BLOOM_DIM, physW), Math.max(MIN_BLOOM_DIM, physH)),
      PRESETS.forestDay.bloomStrength,
      PRESETS.forestDay.bloomRadius,
      PRESETS.forestDay.bloomThreshold,
    )
    const highPassMat = bloomPass.materialHighPassFilter
    if (
      highPassMat &&
      highPassMat.fragmentShader.includes(HIGH_PASS_MAIN_MARKER) &&
      highPassMat.fragmentShader.includes(HIGH_PASS_TEXEL_MARKER)
    ) {
      highPassMat.fragmentShader = highPassMat.fragmentShader
        .replace(HIGH_PASS_MAIN_MARKER, () => `${SANITIZE_HDR_GLSL}\n${HIGH_PASS_MAIN_MARKER}`)
        .replace(
          HIGH_PASS_TEXEL_MARKER,
          () => `${HIGH_PASS_TEXEL_MARKER}\n\t\t\ttexel.rgb = sanitizeHdr( texel.rgb );`,
        )
      highPassMat.needsUpdate = true
    } else if (typeof console !== 'undefined') {
      console.warn('[forestAtmosphere] UnrealBloomPass high-pass shader marker not found; skipped HDR sanitize patch.')
    }
    bloomPass.highPassUniforms.smoothWidth.value = 0.38
    composer.addPass(bloomPass)
    syncBloomSafeSize(physW, physH)

    finalGradePass = new ShaderPass(new RawShaderMaterial({
      name: 'AgxFinalGradePass',
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: null },
        uLift: { value: new Vector3(...PRESETS.forestDay.lift) },
        uGamma: { value: new Vector3(...PRESETS.forestDay.gamma) },
        uGain: { value: new Vector3(...PRESETS.forestDay.gain) },
        uShadowTint: { value: DAY_TINT.shadow.clone() },
        uSaturation: { value: PRESETS.forestDay.saturation },
        uVignette: { value: PRESETS.forestDay.vignette },
      },
      vertexShader: OutputShader.vertexShader,
      fragmentShader: AGX_FINAL_GRADE_FRAGMENT_SHADER,
    }))
    composer.addPass(finalGradePass)

    if (initialSamples === 0 && canUseSmaa()) {
      smaaPass = new SMAAPass()
      smaaPass.setSize(physW, physH)
      composer.addPass(smaaPass)
    }

    syncPassEnabled()
  }

  // 擴大軟陰影（three@0.187.0 使用 PCFShadowMap，絕不使用已移除的 PCFSoftShadowMap）
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  sun.castShadow = true
  sun.shadow.autoUpdate = false
  if (!sun.target.parent) {
    scene.add(sun.target)
  }

  function applyShadowTierConfig(): void {
    if (tier === 'high') {
      sun.shadow.radius = 2.9
      sun.shadow.normalBias = 0.022
    } else if (tier === 'mid') {
      sun.shadow.radius = 2.2
      sun.shadow.normalBias = 0.028
    } else {
      sun.shadow.radius = 1.5
      sun.shadow.normalBias = 0.032
    }
    const desiredSize = Math.min(tier === 'high' ? 2048 : tier === 'mid' ? 1024 : (isSoftware ? 512 : 1024), maxTex)
    if (sun.shadow.mapSize.x !== desiredSize || sun.shadow.mapSize.y !== desiredSize) {
      sun.shadow.dispose()
      sun.shadow.map = null
      sun.shadow.mapSize.set(desiredSize, desiredSize)
      sun.shadow.needsUpdate = true
      renderer.shadowMap.needsUpdate = true
    }
  }

  const cur = createMoodWorkState()
  const savedFogColor = new Color()
  const savedSunDir = new Vector3()
  let hasSavedMood = false
  const savedMood: AtmosphereMood = {
    night: false,
    dusk: 0,
    dread: 0,
    overcast: 0,
    snow: 0,
    storm: 0,
    exploring: false,
    southView: false,
    inHenesys: false,
    inCabin: false,
    paused: false,
    fogColor: savedFogColor,
    fogNear: 13,
    fogFar: 43,
  }

  let hasShadowFocus = false
  let lastFocusX = 0
  let lastFocusZ = 0
  let lastOverview = false

  const lightDir = SUN_DIR.clone()
  const shadowDir = SUN_DIR.clone()
  const lightToWorld = new Matrix4().lookAt(shadowDir, ORIGIN, WORLD_UP)
  const worldToLight = lightToWorld.clone().invert()
  function setShadowFocus(x: number, z: number, force = false, overview?: boolean, direction?: Vector3): void {
    if (disposed || !Number.isFinite(x) || !Number.isFinite(z)) return
    if (direction && !lightDir.equals(direction)) {
      lightDir.copy(direction)
      shadowDir.copy(direction).normalize()
      // 保留方位角並讓單位向量的 y 至少為 0.24；散射仍用原始天體方向。
      if (shadowDir.y < 0.24) {
        shadowDir.setY(0).setLength(Math.sqrt(1 - 0.24 ** 2)).setY(0.24)
      }
      lightToWorld.lookAt(shadowDir, ORIGIN, WORLD_UP)
      worldToLight.copy(lightToWorld).invert()
      force = true
    }
    const isOverview = overview ?? ((savedMood.southView && !savedMood.exploring) || camera.position.y > 12)
    const dist = hasShadowFocus ? Math.hypot(x - lastFocusX, z - lastFocusZ) : Infinity
    if (!force && isOverview === lastOverview && dist < SHADOW_MOVE_THRESHOLD) return

    lastFocusX = x
    lastFocusZ = z
    lastOverview = isOverview
    hasShadowFocus = true

    const half = isOverview
      ? (tier === 'low' ? 28 : 36)
      : (tier === 'high' ? 17 : tier === 'mid' ? 22 : 16)
    const baseDist = isOverview ? 36 : 26
    // 低角度日照時拉遠光源，保持相機高於樹冠，遠裁面同步後移。
    const offsetDist = Math.max(baseDist, (isOverview ? 18 : 14) / shadowDir.y)
    const mapSize = Math.max(1, sun.shadow.mapSize.x || 1024)
    const texelWorldSize = (half * 2) / mapSize

    // 在固定光空間 XY 平面做 texel snapping，消除漫遊移動時的陰影邊緣抖動。
    _tmpTarget.set(x, 0, z).applyMatrix4(worldToLight)
    _tmpTarget.x = Math.round(_tmpTarget.x / texelWorldSize) * texelWorldSize
    _tmpTarget.y = Math.round(_tmpTarget.y / texelWorldSize) * texelWorldSize
    _tmpTarget.applyMatrix4(lightToWorld)

    sun.target.position.copy(_tmpTarget)
    sun.position.copy(_tmpTarget).addScaledVector(shadowDir, offsetDist)
    sun.target.updateMatrixWorld()
    sun.updateMatrixWorld()

    const shadowCam = sun.shadow.camera
    shadowCam.left = -half
    shadowCam.right = half
    shadowCam.top = half
    shadowCam.bottom = -half
    shadowCam.near = SHADOW_NEAR
    shadowCam.far = (isOverview ? 96 : 68) + (offsetDist - baseDist)
    const baseBias = tier === 'high' ? -0.00028 : tier === 'mid' ? -0.00033 : -0.00038
    sun.shadow.bias = baseBias * (68 - SHADOW_NEAR) / (shadowCam.far - SHADOW_NEAR)
    shadowCam.updateProjectionMatrix()
    shadowCam.updateMatrixWorld()

    sun.shadow.needsUpdate = true
    renderer.shadowMap.needsUpdate = true
  }

  applyShadowTierConfig()
  setShadowFocus(0, 0, true, false)

  let henesysWeight = 0
  let cabinWeight = 0
  let sunsetWeight = 0
  let weightsInitialized = false
  let hdrGlowScale = usesComposer ? PRESETS.forestDay.hdrGlowScale : 1.0
  let hdrWindowScale = usesComposer ? PRESETS.forestDay.hdrWindowScale : 1.0

  function bakeSingleSkyEnv(kind: 'day' | 'night', texture: Texture | null, yawOffset?: number): void {
    if (disposed || !usesComposer || !texture) return
    if (kind === 'day' && bakedDayTex === texture) return
    if (kind === 'night' && bakedNightTex === texture) return

    const nextEnv = bakeSkyTextureEnvironment(renderer, kind, texture, yawOffset)
    if (kind === 'day') {
      const oldEnv = envDay
      envDay = nextEnv
      bakedDayTex = texture
      if (oldEnv && scene.environment === oldEnv.texture) {
        scene.environment = nextEnv.texture
      }
      oldEnv?.dispose()
    } else {
      const oldEnv = envNight
      envNight = nextEnv
      bakedNightTex = texture
      if (oldEnv && scene.environment === oldEnv.texture) {
        scene.environment = nextEnv.texture
      }
      oldEnv?.dispose()
    }
  }

  function updateEnvironmentFromSky(
    first: 'day' | 'night' | Texture | null,
    second?: Texture | null | number,
    third?: number,
  ): void {
    if (disposed || !usesComposer) return
    if (first === 'day' || first === 'night') {
      const tex = typeof second === 'object' ? second : null
      const yaw = typeof third === 'number' ? third : 0
      bakeSingleSkyEnv(first, tex, yaw)
      return
    }
    const dayTex = first
    const nightTex = typeof second === 'object' ? second : null
    const yaw = typeof second === 'number' ? second : (typeof third === 'number' ? third : 0)
    if (dayTex) bakeSingleSkyEnv('day', dayTex, yaw)
    if (nightTex) bakeSingleSkyEnv('night', nightTex, yaw)
  }

  function applyMood(mood: AtmosphereMood, stepDt?: number, snap = false): void {
    if (disposed) return

    const dusk = clamp01(mood.dusk)
    const dread = clamp01(mood.dread)
    const overcast = clamp01(mood.overcast)
    const snow = clamp01(mood.snow)
    const storm = clamp01(mood.storm)
    const night = Boolean(mood.night)
    const exploring = Boolean(mood.exploring)
    const southView = Boolean(mood.southView)
    const inHenesys = Boolean(mood.inHenesys)
    const inCabin = Boolean(mood.inCabin)
    const paused = Boolean(mood.paused)

    savedMood.night = night
    savedMood.sunset = mood.sunset
    savedMood.sunDir = mood.sunDir ? savedSunDir.copy(mood.sunDir) : undefined
    savedMood.dusk = dusk
    savedMood.dread = dread
    savedMood.overcast = overcast
    savedMood.snow = snow
    savedMood.storm = storm
    savedMood.exploring = exploring
    savedMood.southView = southView
    savedMood.inHenesys = inHenesys
    savedMood.inCabin = inCabin
    savedMood.paused = paused
    if (mood.fogColor) savedFogColor.copy(mood.fogColor)
    savedMood.fogNear = Number.isFinite(mood.fogNear) ? mood.fogNear : savedMood.fogNear
    savedMood.fogFar = Number.isFinite(mood.fogFar) ? mood.fogFar : savedMood.fogFar
    hasSavedMood = true

    const immediate = !weightsInitialized || stepDt === undefined || paused || Boolean(snap)
    henesysWeight = dampWeight(henesysWeight, southView || inHenesys ? 1 : 0, stepDt, immediate)
    cabinWeight = dampWeight(cabinWeight, inCabin ? 1 : 0, stepDt, immediate)
    sunsetWeight = dampWeight(sunsetWeight, mood.sunset ? 1 : 0, stepDt, immediate)
    weightsInitialized = true

    const gloom = night ? 1 : dusk
    const rain = clamp01(overcast * (1 - snow))
    const weatherLightScale = 1 - gloom * 0.65

    copyPreset(cur, PRESETS.forestDay)
    blendPreset(cur, CABIN_DAY_BASE, cabinWeight)
    blendPreset(cur, PRESETS.henesysDay, henesysWeight)
    blendPreset(cur, PRESETS.sunset, sunsetWeight)
    blendPreset(cur, PRESETS.night, gloom)

    if (night && dusk > 0) {
      cur.envIntensity *= 1 - 0.22 * dusk
      cur.daylightIntensity *= 1 - 0.22 * dusk
      cur.sunIntensity *= 1 - 0.28 * dusk
    }

    blendPreset(cur, PRESETS.rain, rain, rain * weatherLightScale)
    if (rain > 0 && gloom > 0) {
      cur.sunIntensity *= 1 - 0.35 * rain * gloom
    }

    blendPreset(cur, PRESETS.snow, snow, snow * weatherLightScale)
    const stormWeight = clamp01(storm * (snow > 0 ? snow : 1))
    blendPreset(cur, PRESETS.storm, stormWeight, stormWeight * weatherLightScale)
    if (stormWeight > 0 && gloom > 0) {
      cur.sunIntensity *= 1 - 0.3 * stormWeight * gloom
    }

    blendPreset(cur, PRESETS.dread, dread)

    // 黃昏暖彩鐘形調校（僅於白天走入深林黃昏 0 < dusk < 1 時呈現暖金夕陽）
    if (!night && dusk > 0.01 && dusk < 0.99) {
      const sunsetPeak = 4 * dusk * (1 - dusk) * (1 - dread) * (1 - overcast * 0.7) * (1 - sunsetWeight)
      if (sunsetPeak > 0.001) {
        cur.sunColor.lerp(DUSK_SUN_COLOR, 0.65 * sunsetPeak)
        cur.skyColor.lerp(DUSK_SKY_COLOR, 0.45 * sunsetPeak)
        cur.gain[0] += 0.045 * sunsetPeak
        cur.gain[2] -= 0.040 * sunsetPeak
      }
    }

    renderer.toneMappingExposure = cur.exposure

    const hasEnv = envDay !== null && envNight !== null
    if (hasEnv) {
      const nextEnv = night || dusk >= 0.72 || dread >= 0.65 ? envNight!.texture : envDay!.texture
      if (scene.environment !== nextEnv) {
        scene.environment = nextEnv
      }
      scene.environmentIntensity = cur.envIntensity
    } else if (scene.environment !== null) {
      scene.environment = null
    }

    // low 檔未啟用 IBL 時自動回補半球光強度，維持一致明暗與冷暖平衡。
    daylight.intensity = hasEnv
      ? cur.daylightIntensity
      : cur.daylightIntensity * (1.0 + 1.35 * cur.envIntensity)
    daylight.color.copy(cur.skyColor)
    daylight.groundColor.copy(cur.groundColor)

    if (cabinWeight > 0) {
      if (hasEnv) {
        scene.environmentIntensity *= MathUtils.lerp(1.0, 0.42, cabinWeight)
      }
      daylight.color.lerp(CABIN_SKY_WARM, 0.62 * cabinWeight)
      daylight.groundColor.lerp(CABIN_GROUND_WARM, 0.55 * cabinWeight)
      cur.saturation += 0.04 * cabinWeight
    }

    sun.intensity = cur.sunIntensity
    sun.color.copy(cur.sunColor)
    if (typeof sun.shadow.intensity === 'number') {
      sun.shadow.intensity = cur.shadowIntensity
    }

    if (cabinLamp) {
      cabinLamp.color.copy(CABIN_LAMP_DAY).lerp(CABIN_LAMP_NIGHT, gloom)
    }

    const bloomActive = usesComposer && tier !== 'low'
    hdrGlowScale = bloomActive ? cur.hdrGlowScale : 1.0
    hdrWindowScale = bloomActive ? cur.hdrWindowScale : 1.0

    if (bloomPass) {
      const midScale = tier === 'mid' ? 0.88 : 1.0
      bloomPass.threshold = MathUtils.clamp(cur.bloomThreshold, 0.76, 1.20)
      bloomPass.strength = MathUtils.clamp(cur.bloomStrength * midScale, 0.16, 0.34)
      bloomPass.radius = MathUtils.clamp(cur.bloomRadius, 0.38, 0.88)
    }

    if (depthAtmoDofPass) {
      const u = depthAtmoDofPass.uniforms
      const tiny = physW < MIN_BLOOM_DIM || physH < MIN_BLOOM_DIM
      const hasDepth = sceneRT?.depthTexture != null
      const aoActive = tier !== 'low' && !tiny && hasDepth
      u.uAoStrength.value = aoActive ? MathUtils.clamp(cur.aoStrength, 0, 1.65) : 0
      u.uAoTint.value.copy(DAY_TINT.ao).lerp(SUNSET_TINT.ao, sunsetWeight).lerp(NIGHT_TINT.ao, gloom)
      u.uCabinWeight.value = cabinWeight
      const mistWeight = Math.max(overcast, dread)
      u.uFogSkyColor.value.copy(DAY_TINT.sky).lerp(SUNSET_TINT.sky, sunsetWeight)
        .lerp(NIGHT_TINT.sky, gloom).lerp(savedFogColor, mistWeight)
      u.uFogInscatterColor.value.copy(DAY_TINT.scatter).lerp(SUNSET_TINT.scatter, sunsetWeight)
        .lerp(NIGHT_TINT.scatter, gloom).lerp(savedFogColor, mistWeight)

      // 動態高度霧：非漫遊視角鏡頭距離遠，大幅推遠起霧距離並壓低基面，讓建築／神木清澈通透、僅極遠谷底留薄嵐。
      if (!exploring) {
        if (southView) {
          u.uHeightFog.value.set(-3.8, 0.24, MathUtils.lerp(54, 34, overcast), 0.0018 + 0.0045 * overcast)
        } else {
          u.uHeightFog.value.set(-3.2, 0.24, MathUtils.lerp(36, 22, overcast), 0.0022 + 0.0045 * overcast)
        }
      } else if (inHenesys) {
        u.uHeightFog.value.set(-3.4, 0.22, MathUtils.lerp(28, 16, overcast), 0.0036 + 0.0055 * overcast)
      } else {
        const dense = Math.max(overcast, dread)
        u.uHeightFog.value.set(-2.4, 0.22, MathUtils.lerp(22, 12, dense), 0.0045 + 0.0065 * dense)
      }

      // DoF 嚴格保護：所有非漫遊首頁背景 (!exploring) 與蘑菇屋室內 (inCabin) 嚴格歸零，確保畫面銳利清透。
      let targetBlur = 0
      if (aoActive && !inCabin && exploring) {
        if (inHenesys) {
          u.uNearFull.value = 0.45
          u.uNearStart.value = 1.2
          u.uFarStart.value = 26.0
          u.uFarFull.value = 62.0
          targetBlur = MathUtils.clamp(cur.maxBlur, 0, 0.0032)
        } else {
          u.uNearFull.value = 0.55
          u.uNearStart.value = 1.5
          u.uFarStart.value = 24.0
          u.uFarFull.value = 58.0
          targetBlur = MathUtils.clamp(cur.maxBlur, 0, 0.0022)
        }
        if (tier === 'mid') {
          targetBlur *= 0.85
        }
      }

      u.uMaxBlur.value = targetBlur
    }

    if (finalGradePass) {
      const u = finalGradePass.uniforms
      u.uShadowTint.value.copy(DAY_TINT.shadow).lerp(SUNSET_TINT.shadow, sunsetWeight).lerp(NIGHT_TINT.shadow, gloom)
      u.uLift.value.set(cur.lift[0], cur.lift[1], cur.lift[2])
      u.uGamma.value.set(cur.gamma[0], cur.gamma[1], cur.gamma[2])
      u.uGain.value.set(cur.gain[0], cur.gain[1], cur.gain[2])
      u.uSaturation.value = cur.saturation
      u.uVignette.value = cur.vignette
    }
  }

  function resize(nextW: number, nextH: number): void {
    if (disposed) return
    const safeW = Number.isFinite(nextW) ? Math.round(nextW) : 0
    const safeH = Number.isFinite(nextH) ? Math.round(nextH) : 0
    hasZeroViewport = safeW <= 0 || safeH <= 0
    physW = Math.max(1, safeW)
    physH = Math.max(1, safeH)

    if (composer) {
      composer.setSize(physW, physH)
      syncBloomSafeSize(physW, physH)
    }
    if (depthAtmoDofPass) {
      depthAtmoDofPass.uniforms.uTexelSize.value.set(1 / physW, 1 / physH)
      depthAtmoDofPass.uniforms.uAspectInv.value = physH / physW
    }
    syncPassEnabled()
    if (hasSavedMood) {
      applyMood(savedMood, 0)
    }
  }

  let warmupRemaining = WARMUP_FRAMES
  let frameSumMs = 0
  let frameCount = 0
  let lastSampleExploring: boolean | null = null
  let slowExploreWindow = false
  let slowestExploreFrameMs = 0
  let lastFrameDtMs = 0

  function rebuildSceneRT(samples: number, needDepth: boolean): void {
    if (!composer || !sceneRT || !postRT) return
    if (sceneRT.samples === samples && (sceneRT.depthTexture !== null) === needDepth) return
    const oldRT = sceneRT
    sceneRT = createSceneRT(physW, physH, samples, needDepth)
    composer.renderTarget1 = sceneRT
    composer.readBuffer = sceneRT
    composer.writeBuffer = postRT
    if (depthAtmoDofPass) {
      depthAtmoDofPass.uniforms.tDepth.value = sceneRT.depthTexture
    }
    // T4：絕不可在 dispose 前將 oldRT.depthTexture 設為 null，以確保 deallocateRenderTarget 正確回收 DEPTH_COMPONENT24。
    oldRT.dispose()
  }

  function downgradeTier(): void {
    if (tier === 'high') {
      tier = 'mid'
      syncDepthAtmoDofDefines()
      if (composer && postRT) {
        // mid 檔關閉 MSAA 改用 SMAAPass，但保留單採樣 DepthTexture 支援 6-tap Contact AO 與 8-tap DoF。
        rebuildSceneRT(0, true)
        if (!smaaPass && canUseSmaa()) {
          smaaPass = new SMAAPass()
          smaaPass.setSize(physW, physH)
          composer.addPass(smaaPass)
        }
        syncPassEnabled()
      }
      applyShadowTierConfig()
      setShadowFocus(lastFocusX, lastFocusZ, true, lastOverview)
      if (hasSavedMood) {
        applyMood(savedMood, 0)
      } else if (bloomPass) {
        bloomPass.strength = MathUtils.clamp(PRESETS.forestDay.bloomStrength * 0.88, 0.16, 0.34)
      }
      opts?.onTierChange?.('mid')
      return
    }

    if (tier === 'mid') {
      tier = 'low'
      // 降級至 low 時保留極簡 RenderPass -> AgxFinalGradePass 與既有 scene.environment，避免跨 RT 邊界觸發全場 shader 重編閃爍。
      syncDepthAtmoDofDefines()
      if (depthAtmoDofPass) {
        depthAtmoDofPass.uniforms.uMaxBlur.value = 0
        depthAtmoDofPass.uniforms.uAoStrength.value = 0
        depthAtmoDofPass.uniforms.tDepth.value = null
      }
      rebuildSceneRT(0, false)
      syncPassEnabled()
      applyShadowTierConfig()
      setShadowFocus(lastFocusX, lastFocusZ, true, lastOverview)
      hdrGlowScale = 1.0
      hdrWindowScale = 1.0
      if (hasSavedMood) applyMood(savedMood, 0)
      opts?.onTierChange?.('low')
    }
  }

  function recordFrame(dtMs: number, exploring: boolean, paused: boolean): void {
    if (disposed || paused) return
    if (typeof document !== 'undefined' && document.hidden) return
    if (!Number.isFinite(dtMs) || dtMs <= 0 || dtMs > MAX_VALID_DT_MS) return

    lastFrameDtMs = dtMs
    if (tier === 'low') return

    if (warmupRemaining > 0) {
      warmupRemaining--
      return
    }

    if (lastSampleExploring !== exploring) {
      lastSampleExploring = exploring
      slowExploreWindow = false
      slowestExploreFrameMs = 0
      frameSumMs = 0
      frameCount = 0
    }

    frameSumMs += dtMs
    if (exploring) slowestExploreFrameMs = Math.max(slowestExploreFrameMs, dtMs)
    frameCount++

    const windowFrames = exploring ? EXPLORE_WINDOW_FRAMES : IDLE_WINDOW_FRAMES
    const thresholdMs = exploring ? EXPLORE_DOWNGRADE_MS : IDLE_DOWNGRADE_MS

    if (frameCount >= windowFrames) {
      // 漫遊時排除最慢的一幀，避免單次載入卡頓造成永久降階。
      const avgMs = exploring
        ? (frameSumMs - slowestExploreFrameMs) / (frameCount - 1)
        : frameSumMs / frameCount
      slowestExploreFrameMs = 0
      frameSumMs = 0
      frameCount = 0
      if (exploring && !slowExploreWindow) {
        slowExploreWindow = avgMs > thresholdMs
        return
      }
      slowExploreWindow = false
      if (avgMs > thresholdMs) {
        downgradeTier()
      }
    }
  }

  function render(): void {
    if (disposed || hasZeroViewport) return
    if (usesComposer && composer && sceneRT && postRT && depthAtmoDofPass) {
      const pe = camera.projectionMatrix.elements
      const px = Number.isFinite(pe[0]) ? Math.max(Math.abs(pe[0]), 1e-4) : 1
      const py = Number.isFinite(pe[5]) ? Math.max(Math.abs(pe[5]), 1e-4) : 1
      depthAtmoDofPass.uniforms.uProjScale.value.set(1 / px, 1 / py)
      depthAtmoDofPass.uniforms.tDepth.value = sceneRT.depthTexture
      depthAtmoDofPass.uniforms.uCameraNear.value = camera.near
      depthAtmoDofPass.uniforms.uCameraFar.value = camera.far
      composer.readBuffer = sceneRT
      composer.writeBuffer = postRT
      const dtSec = lastFrameDtMs > 0 ? Math.min(lastFrameDtMs / 1000, MAX_VALID_DT_MS / 1000) : 0
      composer.render(dtSec)
      return
    }
    renderer.render(scene, camera)
  }

  function dispose(): void {
    if (disposed) return
    disposed = true

    if (bloomPass) {
      bloomPass.materialHighPassFilter?.dispose()
      bloomPass.dispose()
      bloomPass = null
    }
    if (depthAtmoDofPass) {
      depthAtmoDofPass.dispose()
      depthAtmoDofPass = null
    }
    if (finalGradePass) {
      finalGradePass.dispose()
      finalGradePass = null
    }
    if (smaaPass) {
      smaaPass.dispose()
      smaaPass = null
    }
    if (renderPass) {
      renderPass.dispose()
      renderPass = null
    }
    if (composer) {
      // T4：不清空 sceneRT.depthTexture，讓 composer.dispose() -> renderTarget1.dispose() 完整回收 DEPTH_COMPONENT24。
      composer.dispose()
      if (sceneRT && sceneRT !== composer.renderTarget1 && sceneRT !== composer.renderTarget2) {
        sceneRT.dispose()
      }
      if (postRT && postRT !== composer.renderTarget1 && postRT !== composer.renderTarget2 && postRT !== sceneRT) {
        postRT.dispose()
      }
      composer = null
    } else {
      sceneRT?.dispose()
      if (postRT && postRT !== sceneRT) {
        postRT.dispose()
      }
    }
    sceneRT = null
    postRT = null

    scene.environment = null
    bakedDayTex = null
    bakedNightTex = null
    if (envDay) {
      envDay.dispose()
      envDay = null
    }
    if (envNight) {
      envNight.dispose()
      envNight = null
    }
  }

  return {
    get tier(): QualityTier {
      return tier
    },
    get usesComposer(): boolean {
      return usesComposer
    },
    get hdrGlowScale(): number {
      return hdrGlowScale
    },
    get hdrWindowScale(): number {
      return hdrWindowScale
    },
    get henesysWeight(): number {
      return henesysWeight
    },
    get cabinWeight(): number {
      return cabinWeight
    },
    resize,
    applyMood,
    setShadowFocus,
    updateEnvironmentFromSky,
    compileMesh(mesh) {
      // Match the color space and tone mapping of the actual scene pass.
      const previous = renderer.getRenderTarget()
      try {
        if (sceneRT) renderer.setRenderTarget(sceneRT)
        renderer.compile(mesh, camera, scene)
      } finally {
        if (sceneRT) renderer.setRenderTarget(previous)
      }
    },
    recordFrame,
    render,
    dispose,
  }
}
