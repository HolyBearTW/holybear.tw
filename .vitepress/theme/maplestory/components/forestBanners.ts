import mapleUrl from '../assets/maple-embroidery.webp?url'
import fabricUrl from '../assets/pbr/fabric-woven.webp?url'
import bannerLightUrl from '../assets/banner-base-light.webp?url'
import bannerDarkUrl from '../assets/banner-base-dark.webp?url'
import crestMushroomUrl from '../assets/banner-crest-mushroom.webp?url'
import crestPawUrl from '../assets/banner-crest-paw.webp?url'
import { CanvasTexture, Color, DataTexture, DoubleSide, Mesh, PlaneGeometry, RepeatWrapping, RGBAFormat, ShaderMaterial, SRGBColorSpace, TextureLoader, UnsignedByteType, type Scene, type Texture } from 'three'
import { canopyPoint } from './forestBridges'
import type { Put } from './forestScene'

const BRASS = '#D5AF67'
const SERIF = "Georgia, 'Times New Roman', serif"

// 瀏覽器端圖片快取（不在模組頂層接觸 Image/document，保持 SSR 安全）。
const loadedImages = new Map<string, HTMLImageElement>()

function loadArtImage(url: string, onReady: (img: HTMLImageElement) => void): () => void {
  if (typeof Image === 'undefined') return () => {}
  const cached = loadedImages.get(url)
  if (cached && cached.complete && cached.naturalWidth > 0) {
    onReady(cached)
    return () => {}
  }
  let cancelled = false
  const img = cached ?? new Image()
  if (!cached) {
    loadedImages.set(url, img)
    img.addEventListener('error', () => { loadedImages.delete(url) }, { once: true })
    img.src = url
  }
  const handleLoad = () => {
    if (cancelled || img.naturalWidth === 0) return
    onReady(img)
  }
  img.addEventListener('load', handleLoad, { once: true })
  if (img.complete && img.naturalWidth > 0) {
    img.removeEventListener('load', handleLoad)
    onReady(img)
  }
  return () => {
    cancelled = true
    img.removeEventListener('load', handleLoad)
  }
}

// 布紋烘進貼圖，經緯線各留一點不規則的明暗。
function linen(w: number, h: number, color: string, hem: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = color
  ctx.fillRect(0, 0, w, h)
  const cloth = ctx.getImageData(0, 0, w, h)
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const shade = (Math.random() - .5) * 10 + (x % 3 === 0 ? 3 : -1.5) + (y % 4 === 0 ? 3 : -1)
    for (let c = 0; c < 3; c++) cloth.data[i + c] += shade
  }
  ctx.putImageData(cloth, 0, 0)

  // 木桿下緣露出一排細針腳，縫邊往下投影。
  const shadow = ctx.createLinearGradient(0, hem, 0, hem + 10)
  shadow.addColorStop(0, 'rgba(44, 20, 12, .36)')
  shadow.addColorStop(1, 'rgba(44, 20, 12, 0)')
  ctx.fillStyle = shadow
  ctx.fillRect(0, 0, w, hem + 10)
  ctx.fillStyle = 'rgba(255, 229, 170, .65)'
  for (let x = 3; x < w; x += 12) ctx.fillRect(x, hem - 5, 7, 2)
  return ctx
}

function drawBannerText(ctx: CanvasRenderingContext2D, light: boolean) {
  const { width: w, height: h } = ctx.canvas
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'

  // 主標：典雅書法襯線字體，居中落於巴洛克金邊內側留白區域，附柔和高對比描邊與陰影。
  ctx.font = "700 88px 'Noto Serif TC', 'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', serif"
  ctx.letterSpacing = '5px'
  ctx.shadowColor = light ? 'rgba(76, 34, 24, 0.24)' : 'rgba(6, 26, 18, 0.68)'
  ctx.shadowBlur = light ? 8 : 10
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = light ? 3 : 4
  ctx.strokeStyle = light ? 'rgba(255, 250, 238, 0.92)' : 'rgba(12, 38, 28, 0.88)'
  ctx.lineWidth = 8
  ctx.strokeText('聖小熊的秘密基地', w / 2, h * 0.42, 780)
  ctx.fillStyle = light ? '#6C2832' : '#F8E9C4'
  ctx.fillText('聖小熊的秘密基地', w / 2, h * 0.42, 780)

  // 副標：簡潔襯線網域
  ctx.font = `700 54px ${SERIF}`
  ctx.letterSpacing = '3px'
  ctx.shadowColor = light ? 'rgba(76, 34, 24, 0.18)' : 'rgba(6, 26, 18, 0.6)'
  ctx.shadowBlur = light ? 5 : 8
  ctx.shadowOffsetY = light ? 2 : 3
  ctx.strokeStyle = light ? 'rgba(255, 250, 238, 0.88)' : 'rgba(12, 38, 28, 0.82)'
  ctx.lineWidth = 5
  ctx.strokeText('holybear.tw', w / 2, h * 0.70, 420)
  ctx.fillStyle = light ? '#844234' : '#EED497'
  ctx.fillText('holybear.tw', w / 2, h * 0.70, 420)
  ctx.restore()
}

function bannerCanvas(light: boolean, onLoad?: () => void, cleanups?: Array<() => void>) {
  const ctx = linen(1024, 360, light ? '#EFE1C3' : '#1E4635', 18)
  const { width: w, height: h } = ctx.canvas
  // 同步 fallback：確保即時渲染零黑屏，不繪製硬矩形線框與四角星。
  drawBannerText(ctx, light)

  const cancel = loadArtImage(light ? bannerLightUrl : bannerDarkUrl, img => {
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    drawBannerText(ctx, light)
    onLoad?.()
  })
  cleanups?.push(cancel)
  return ctx.canvas
}

/** 入口、屋前與菇菇鐘共用的直立旗面。燕尾尖點位於旗高的 75%。 */
export function createCrestBannerCanvas(
  variant: 'mushroom' | 'paw',
  onLoad?: () => void,
  cleanups?: Array<() => void>,
): HTMLCanvasElement {
  const w = 512, h = 682
  const notchY = Math.round(h * 0.75)
  const swallowtail = new Path2D(`M0 0 H${w} V${h} L${w / 2} ${notchY} L0 ${h} Z`)

  // 同步 fallback：確保首幀零黑屏與 SSR 安全，同時保留精確燕尾裁切輪廓。
  const ctx = linen(w, h, variant === 'mushroom' ? '#7B2532' : '#1F4B37', 38)
  ctx.save()
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fill(swallowtail)
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = BRASS
  ctx.lineJoin = 'round'
  ctx.lineWidth = 8
  ctx.stroke(new Path2D(`M16 54 H${w - 16} V${h - 26} L${w / 2} ${notchY - 18} L16 ${h - 26} Z`))
  ctx.restore()

  const cancel = loadArtImage(variant === 'mushroom' ? crestMushroomUrl : crestPawUrl, img => {
    ctx.clearRect(0, 0, w, h)
    ctx.save()
    ctx.clip(swallowtail)
    ctx.drawImage(img, 0, 0, w, h)
    // 沿燕尾下緣 V 字斜邊補上一道細緻暖金收邊，銜接原本的巴洛克金線刺繡框。
    ctx.strokeStyle = 'rgba(218, 178, 98, 0.85)'
    ctx.lineWidth = 6
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(0, h - 2)
    ctx.lineTo(w / 2, notchY + 2)
    ctx.lineTo(w, h - 2)
    ctx.stroke()
    ctx.restore()
    onLoad?.()
  })
  cleanups?.push(cancel)
  return ctx.canvas
}

/** 小屋和菇菇鐘共用刺繡圖案，燕尾留在楓葉下方。 */
export function maplePennant(isDisposed?: () => boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 528
  const ctx = canvas.getContext('2d')!
  const hem = new Path2D('M0 0 H384 V528 L192 406 L0 528 Z')
  ctx.clip(hem)
  ctx.fillStyle = '#07413a'
  ctx.fillRect(0, 0, 384, 528)
  ctx.strokeStyle = '#e8ae4c'
  ctx.lineWidth = 16
  ctx.stroke(hem)
  const texture = new CanvasTexture(ctx.canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  if (typeof Image !== 'undefined' && !isDisposed?.()) {
    const embroidery = new Image()
    embroidery.onload = () => {
      if (isDisposed?.()) return
      ctx.drawImage(embroidery, 8, 22, 368, 368)
      texture.needsUpdate = true
    }
    embroidery.src = mapleUrl
  }
  return texture
}

const vertexShader = `
  uniform float time, storm, gust, seed;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  void main() {
    vUv = uv;
    float freeEdge = pow(clamp(1.0 - uv.y, 0.0, 1.0), 1.45);
    float wind = clamp(gust / 13.0, 0.0, 1.0);
    float amp = mix(0.055, 0.24, max(storm, wind));
    float phase = time * 1.65 + seed + 0.55 * wind * sin(time * 2.4);
    float wave = 0.68 * sin(uv.x * 5.8 - phase + uv.y * 1.6)
               + 0.23 * sin(uv.x * 11.0 - phase * 1.43)
               + 0.09 * sin(uv.x * 19.0 + phase * 0.72);
    vec3 p = position;
    p.z += amp * freeEdge * wave;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    vec4 view = viewMatrix * world;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }`

const fragmentShader = `
  uniform sampler2D map, backMap, clothMap;
  uniform float pennant, opacity, night, dusk, dread, fogNear, fogFar;
  uniform vec3 fogColor;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  void main() {
    vec2 st = vUv;
    if (!gl_FrontFacing) st.x = 1.0 - st.x;
    vec3 normal = cross(dFdx(vWorld), dFdy(vWorld));
    vec3 n = normal / max(length(normal), 1e-5);
    vec3 lightDir = normalize(vec3(0.45, 0.82, 0.35));
    float fold = 0.78 + 0.22 * abs(dot(n, lightDir));
    float notch = 0.25 * (1.0 - abs(vUv.x * 2.0 - 1.0));
    if (pennant > 0.5 && vUv.y < notch) discard;
    vec3 tex = (gl_FrontFacing ? texture2D(map, st) : texture2D(backMap, st)).rgb;
    // 極輕微程序亞麻十字微紋（±2.5%），遠距與文字高對比邊緣自動淡出以維持字體銳利度。
    vec2 loom = mix(vec2(260.0, 84.0), vec2(68.0, 92.0), pennant);
    vec2 grid = st * loom * 6.2831853;
    vec2 fw = fwidth(st * loom);
    float detail = 1.0 - smoothstep(0.35, 0.85, max(fw.x, fw.y));
    float edge = smoothstep(0.04, 0.16, length(fwidth(tex)));
    float weave = 1.0 + 0.025 * (0.5 * (sin(grid.x) + sin(grid.y))) * detail * (1.0 - edge);
    // fabric-woven 生成布紋：以亮度調制旗面，織紋在近距可見、遠距由 detail 淡出。
    vec3 cloth = texture2D(clothMap, st * vec2(5.0, 3.0)).rgb;
    float clothLum = dot(cloth, vec3(0.3333));
    vec3 color = tex * fold * weave * mix(1.0, 0.86 + 0.28 * clothLum, 0.65 * detail + 0.2);
    color *= 1.0 - 0.32 * max(night, dusk) - 0.45 * dread;
    color *= mix(vec3(1.0), vec3(1.08, 1.0, 0.92), night);
    float fogFactor = smoothstep(fogNear, fogFar, vDepth);
    gl_FragColor = vec4(color, opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(fogColor, 1.0)).rgb, fogFactor);
  }`

export function addBanners(scene: Scene, put: Put, onTextureLoad?: () => void) {
  let disposed = false
  const cleanups: Array<() => void> = []

  // 布紋貼圖非同步載入前先用白佔位，避免旗面閃黑。
  const clothPlaceholder = new DataTexture(new Uint8Array([235, 235, 235, 255]), 1, 1, RGBAFormat, UnsignedByteType)
  clothPlaceholder.colorSpace = SRGBColorSpace
  clothPlaceholder.needsUpdate = true
  const clothMap: { value: DataTexture | Texture } = { value: clothPlaceholder }
  if (typeof document !== 'undefined') {
    new TextureLoader().load(fabricUrl, (tex: Texture) => {
      if (disposed) {
        tex.dispose()
        return
      }
      tex.colorSpace = SRGBColorSpace
      tex.wrapS = tex.wrapT = RepeatWrapping
      tex.anisotropy = 4
      clothMap.value = tex
      onTextureLoad?.()
    })
  }
  const shared = {
    clothMap,
    time: { value: 0 }, storm: { value: 0 }, gust: { value: 0 },
    night: { value: 0 }, dusk: { value: 0 }, dread: { value: 0 },
    fogColor: { value: new Color() }, fogNear: { value: 13 }, fogFar: { value: 43 }
  }
  const high = new PlaneGeometry(2.58, .84, 40, 12).translate(0, -.84 / 2, 0)
  const canopy = new PlaneGeometry(1.8, .58, 32, 10).translate(0, -.58 / 2, 0)
  const pennant = new PlaneGeometry(.34, .46, 12, 12).translate(0, -.46 / 2, 0)
  const hang = (
    geometry: PlaneGeometry,
    makeFront: (onLoad: () => void) => HTMLCanvasElement,
    x: number, y: number, z: number,
    yaw: number, length: number, leftY: number, rightY: number,
    makeBack?: (onLoad: () => void) => HTMLCanvasElement,
  ) => {
    put('log', 0x70432e, x, y, z, .044, length, .044, -Math.PI / 2, yaw)
    for (const side of [-1, 1]) {
      const offset = side * length / 2
      const px = x + offset * Math.cos(yaw), pz = z - offset * Math.sin(yaw)
      const beamY = side < 0 ? leftY : rightY
      put('log', 0xbc986a, px, (y + beamY) / 2, pz, .018, beamY - y, .018)
      put('ball', 0xd5af67, px, y, pz, .056, .056, .056)
    }
    let map: Texture | null = null
    let backMap: Texture | null = null
    if (typeof document === 'undefined') {
      const placeholder = new DataTexture(new Uint8Array([239, 225, 195, 255]), 1, 1, RGBAFormat, UnsignedByteType)
      placeholder.colorSpace = SRGBColorSpace
      placeholder.needsUpdate = true
      map = placeholder
      backMap = placeholder
    } else {
      const canvas = makeFront(() => {
        if (!disposed && map) {
          map.needsUpdate = true
          onTextureLoad?.()
        }
      })
      map = new CanvasTexture(canvas)
      map.colorSpace = SRGBColorSpace
      map.anisotropy = 4
      if (makeBack) {
        const backCanvas = makeBack(() => {
          if (!disposed && backMap) {
            backMap.needsUpdate = true
            onTextureLoad?.()
          }
        })
        backMap = new CanvasTexture(backCanvas)
        backMap.colorSpace = SRGBColorSpace
        backMap.anisotropy = 4
      } else {
        backMap = map
      }
    }
    const material = new ShaderMaterial({
      vertexShader, fragmentShader, side: DoubleSide, transparent: geometry === canopy,
      uniforms: {
        ...shared, map: { value: map }, backMap: { value: backMap }, seed: { value: x * .65 + z * .19 },
        pennant: { value: Number(geometry === pennant) }, opacity: { value: 1 }
      }
    })
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.rotation.y = yaw
    mesh.castShadow = mesh.receiveShadow = false
    mesh.userData.noShadow = true
    mesh.userData.noAo = true
    scene.add(mesh)
    return { mesh, map, backMap }
  }

  // 對齊高空圓木中心與樹冠橋前側承重索的 13 段直線。
  const logY = (i: number) => 5.74 + .58 * Math.sin(i * .225 * .45) + .06 * Math.cos(i * 6.5)
  const beam = (t: number) => {
    const k = Math.floor(t * 13)
    const y0 = canopyPoint(k / 13)[1], y1 = canopyPoint((k + 1) / 13)[1]
    return y0 + (y1 - y0) * (t * 13 - k) - .07
  }
  const banners = [
    hang(
      high,
      onLoad => bannerCanvas(true, onLoad, cleanups),
      0, 5.08, -1.15, 0, 2.70, logY(-6), logY(6),
      onLoad => bannerCanvas(false, onLoad, cleanups),
    ),
    hang(
      canopy,
      onLoad => bannerCanvas(true, onLoad, cleanups),
      .66334, 3.24, -11.06888, .165525, 1.922679, beam(.38), beam(.60),
      onLoad => bannerCanvas(false, onLoad, cleanups),
    ),
    hang(pennant, onLoad => createCrestBannerCanvas('mushroom', onLoad, cleanups), -.49, -.395, -9.50, 0, .43, -.12, -.12),
    hang(pennant, onLoad => createCrestBannerCanvas('paw', onLoad, cleanups), .49, -.395, -9.50, 0, .43, -.12, -.12)
  ]
  const bridge = banners[1].mesh
  return {
    update(t: number, storm: number, gust: number, night: boolean, dusk: number, dread: number,
      fogColor: Color, fogNear: number, fogFar: number, exploring: boolean) {
      shared.time.value = t
      shared.storm.value = storm
      shared.gust.value = gust
      shared.night.value = Number(night)
      shared.dusk.value = dusk
      shared.dread.value = dread
      // 保持線性空間霧色，待 shader 完成 tonemapping / colorspace 後再轉至輸出色域混霧。
      shared.fogColor.value.copy(fogColor)
      shared.fogNear.value = fogNear
      shared.fogFar.value = fogFar
      bridge.visible = exploring || (typeof innerWidth !== 'undefined' && innerWidth >= 768)
      bridge.material.uniforms.opacity.value = exploring ? 1 : .35
      bridge.material.depthWrite = exploring
    },
    dispose() {
      disposed = true
      for (const cancel of cleanups) cancel()
      cleanups.length = 0
      for (const { mesh, map, backMap } of banners) {
        scene.remove(mesh)
        mesh.material.dispose()
        map.dispose()
        if (backMap !== map) backMap.dispose()
      }
      for (const geometry of [high, canopy, pennant]) geometry.dispose()
      clothPlaceholder.dispose()
      if (clothMap.value !== clothPlaceholder) clothMap.value.dispose()
    }
  }
}
