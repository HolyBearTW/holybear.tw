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
  RedFormat,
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

const SIZE = 256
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

/** 可無縫拼貼的雲量圖：大塊雲團疊上逐層變細的絮邊，執行時只需取樣。 */
function paintClouds() {
  const noise = (x: number, y: number, cells: number, seed: number) => {
    const u = x / SIZE * cells, v = y / SIZE * cells
    const ix = Math.floor(u), iy = Math.floor(v), fx = u - ix, fy = v - iy
    const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    const at = (a: number, b: number) => Math.abs(Math.sin(a % cells * 127.1 + b % cells * 311.7 + seed * 74.7) * 43758.5453) % 1
    const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx
    const low = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx
    return top + (low - top) * sy
  }
  const data = new Uint8Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const puff = noise(x, y, 5, 1) * .52 + noise(x, y, 10, 2) * .26 + noise(x, y, 21, 3) * .14 + noise(x, y, 43, 4) * .08
    data[y * SIZE + x] = puff * 255
  }
  const texture = new DataTexture(data, SIZE, SIZE, RedFormat)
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

vec4 forestSky(vec3 ray) {
  float rLen = length(ray);
  vec3 dir = rLen > 1e-6 ? (ray / rLen) : vec3(0.0, 1.0, 0.0);

  // 1. 程式白天雲空（秒開佔位 / 微風飄移細紋）
  vec2 plane = dir.xz / (max(dir.y, -0.25) + 0.4);
  vec2 drift = vec2(time * 0.006, time * 0.002);
  vec2 scale = vec2(1.05, 1.3);
  vec2 uv = plane * scale + drift;
  float puff = texture2D(clouds, uv).r;
  float grain = texture2D(clouds, uv * 2.6 + 0.2).r;
  // 往天頂方向取樣，環視一圈時雲都是上緣受光。
  float above = texture2D(clouds, plane * 0.985 * scale + drift).r;
  float cloud = smoothstep(0.43, 0.57, puff * 0.8 + grain * 0.2 + overcast * (0.16 + 0.1 * snow));
  float light = clamp(0.6 + (puff - above) * 4.5, 0.0, 1.0);
  vec3 procDaySrgb = mix(vec3(0.36, 0.68, 0.95), vec3(0.16, 0.50, 0.92), smoothstep(0.0, 0.45, dir.y));
  procDaySrgb = mix(procDaySrgb, mix(vec3(0.76, 0.86, 0.92), vec3(0.98, 0.99, 0.98), light), cloud);
  vec3 procDayLin = sRGBTransferEOTF(vec4(max(procDaySrgb, vec3(0.0)), 1.0)).rgb;

  // 2. 等距柱狀全景天空（SRGBColorSpace 貼圖由硬體自動解碼 Linear，絕不重複呼叫 sRGBTransferEOTF）
  vec2 eqUv = skyEquirectUv(dir);
  // The village is visible from the forest ladders before crossing the map boundary.
  float village = max(max(uSouthView, 1.0 - uForestMix), smoothstep(-.15, .42, dir.z));
  vec3 dayLin = procDayLin;
  if (uSkyTexMix > 0.001 && uSkyDayMix > 0.001) {
    vec3 texDayLin = texture2D(uSkyDayTex, eqUv).rgb;
    float blue = smoothstep(0.01, 0.25, texDayLin.b - texDayLin.r);
    texDayLin *= mix(vec3(1.0), vec3(0.27, 0.79, 1.34), blue);
    // 疊加極微弱動態雲絮光影，讓靜態全景天空保有微風活感。
    texDayLin *= 1.0 + (puff - 0.5) * 0.05 * smoothstep(0.02, 0.35, dir.y);
    dayLin = mix(procDayLin, texDayLin, clamp(uSkyDayMix, 0.0, 1.0));
  }

  // 村莊的平視及鳥瞰共用純天空全景，低空不取樣森林地平線。
  float customSky = max(village, max(uSunset, uSunny));
  if (customSky > .001) {
    vec2 uv = vec2(eqUv.x * 2.0 + .5, clamp(.48 + dir.y * .51, .01, .99));
    if (uSunset > .5) uv = vec2(eqUv.x + .03, clamp(.255 + dir.y * .74, .01, .995));
    vec3 summer = texture2D(uVillageSky, uv).rgb;
    float white = smoothstep(.42, .96, summer.r);
    if (uSunset < .5) summer *= mix(vec3(.88, 1.10, 1.15), vec3(1.42), white * (1.0 - overcast));
    dayLin = mix(dayLin, mix(procDayLin, summer, uVillageMix), customSky);
  }

  // 3. 夜晚星空全景（無貼圖時回退深藍漸層）
  vec3 procNightLin = mix(vec3(0.016, 0.030, 0.078), vec3(0.007, 0.014, 0.042), smoothstep(0.0, 0.65, max(dir.y, 0.0)));
  vec3 nightLin = procNightLin;
  if (uSkyTexMix > 0.001 && uSkyNightMix > 0.001) {
    nightLin = mix(procNightLin, texture2D(uSkyNightTex, vec2(eqUv.x, clamp(.45 + dir.y * .54, .01, .995))).rgb, clamp(uSkyNightMix, 0.0, 1.0));
  }

  float nightW = clamp(uNightMix, 0.0, 1.0);
  vec3 skyLin = mix(dayLin, nightLin, nightW);

  // 4. 黃昏暖橘彩霞（僅於 0 < dusk < 1 鐘形區間沿地平線柔和渲染）
  float duskPeak = 4.0 * uDuskMix * (1.0 - uDuskMix) * (1.0 - uDreadMix) * (1.0 - overcast * 0.72);
  if (duskPeak > 0.001) {
    float horizonGlow = exp(-abs(dir.y - 0.04) * 5.2);
    skyLin += vec3(0.48, 0.18, 0.06) * horizonGlow * duskPeak;
  }

  // 5. 北側魔法森林專屬遠山林谷剪影（南側弓箭手村 uForestMix = 0 或面朝 +Z 時展開開闊天空）
  float hillMask = clamp(uForestMix, 0.0, 1.0) * (1.0 - smoothstep(0.05, 0.45, dir.z));
  if (hillMask > 0.001) {
    vec2 ridgeUV = dir.xz * 0.58;
    float ridge = texture2D(clouds, ridgeUV).r * 0.34 + texture2D(clouds, ridgeUV * 4.0).r * 0.08;
    float farHill = 1.0 - smoothstep(ridge - 0.17, ridge - 0.155, dir.y);
    float nearRidge = texture2D(clouds, dir.xz * 0.83 + 0.37).r * 0.34 + texture2D(clouds, dir.zx * 2.9).r * 0.08;
    float nearHill = 1.0 - smoothstep(nearRidge - 0.25, nearRidge - 0.24, dir.y);
    vec3 farCol = mix(vec3(0.30, 0.62, 0.62), vec3(0.025, 0.045, 0.075), nightW);
    vec3 nearCol = mix(vec3(0.10, 0.36, 0.30), vec3(0.012, 0.024, 0.045), nightW);
    skyLin = mix(skyLin, farCol, farHill * hillMask);
    skyLin = mix(skyLin, nearCol, nearHill * hillMask);
  }

  // 6. 陰雨與下雪（保留全景雲層明暗層次，絕不死灰平抹）
  if (overcast > 0.001) {
    float bank = smoothstep(.24, .78, puff * .68 + grain * .32);
    vec3 rainSky = mix(vec3(.075, .128, .215), vec3(.38, .48, .60), bank) + skyLin * .12;
    vec3 gloomLin = mix(rainSky, skyLin * 0.34 + vec3(0.30, 0.38, 0.46), snow);
    gloomLin = mix(gloomLin, vec3(0.018, 0.024, 0.040), nightW * 0.78);
    skyLin = mix(skyLin, gloomLin, clamp(overcast, 0.0, 1.0) * mix(.89, .60, snow));
  }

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
  const clouds = paintClouds()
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
      ${skyShader}
      varying vec3 ray;
      void main() {
        vec4 sky = forestSky(ray);
        // 村莊白雲需要額外亮度，避免色調映射後整片白色變成灰色。
        sky.rgb = min(sky.rgb, vec3(mix(1.02, 1.42, max(max(uSouthView, 1.0 - uForestMix), smoothstep(-.15, .42, normalize(ray).z)))));
        float sunVis = daylight * (1.0 - overcast * 0.82) * (1.0 - uNightMix) * (1.0 - uDreadMix);
        if (sunVis > 0.001) {
          float rLen = length(ray);
          vec3 dir = rLen > 1e-6 ? (ray / rLen) : vec3(0.0, 1.0, 0.0);
          vec3 sunDir = uLightDirection;
          float sunDot = max(dot(dir, sunDir), 0.0);
          if (sunDot > 0.0) {
            vec3 sunGlow = pow(sunDot, 16.0) * 0.34 * vec3(1.0, 0.89, 0.64)
                         + pow(sunDot, 180.0) * 1.15 * vec3(1.0, 0.96, 0.84);
            float disk = smoothstep(.99916, .99937, sunDot);
            vec3 sunlight = mix(vec3(1., .96, .81), vec3(1., .61, .21), uSunset);
            sky.rgb += (sunGlow * sunlight + 4.5 * disk * sunlight) * sunVis;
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
  const compact = opts?.tier === 'low'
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

    loader.load(compact ? villageMobileUrl : villageDayUrl, tex => {
      if (disposed) { tex.dispose(); return }
      villageTex = configureSkyTexture(tex)
      opts?.onTextureLoad?.()
    })

    loader.load(compact ? mobileSunsetUrl : sunsetUrl, tex => {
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
