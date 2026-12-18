import mapleUrl from '../assets/maple-embroidery.webp?url'
import fabricUrl from '../assets/pbr/fabric-woven.webp?url'
import { CanvasTexture, Color, DataTexture, DoubleSide, Mesh, PlaneGeometry, RepeatWrapping, RGBAFormat, ShaderMaterial, SRGBColorSpace, TextureLoader, UnsignedByteType, type Scene } from 'three'
import { canopyPoint } from './forestBridges'
import type { Put } from './forestScene'

const GOLD = '#C99D4E', BRASS = '#D5AF67', BERRY = '#78313A'
const SERIF = "Georgia, 'Times New Roman', serif"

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

function bannerCanvas(light: boolean) {
  const ctx = linen(1024, 336, light ? '#EAD9B7' : '#315947', 19)
  const { width: w, height: h } = ctx.canvas
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 5
  ctx.strokeRect(14, 32, w - 28, h - 46)
  ctx.lineWidth = 2
  ctx.strokeStyle = light ? BERRY : GOLD
  ctx.strokeRect(25, 43, w - 50, h - 68)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = GOLD
  const star = new Path2D('M0 -16 L4 -4 L15 0 L4 4 L0 16 L-4 4 L-15 0 L-4 -4 Z')
  for (const x of [54, w - 54]) for (const y of [71, h - 53]) {
    ctx.save()
    ctx.translate(x, y)
    ctx.fill(star)
    ctx.restore()
  }
  for (const x of [130, 732]) ctx.fillRect(x, 246, 162, 3)
  ctx.fillStyle = light ? BERRY : '#F3E4BF'
  ctx.font = "700 100px 'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', sans-serif"
  ctx.letterSpacing = '4px'
  ctx.fillText('聖小熊的秘密基地', 512, 143, 850)
  ctx.font = `bold 64px ${SERIF}`
  ctx.letterSpacing = '3px'
  ctx.fillText('holybear.tw', 512, 246, 400)
  return ctx.canvas
}

/** 入口、屋前與菇菇鐘共用的直立旗面。燕尾尖點位於旗高的 75%。 */
export function createCrestBannerCanvas(variant: 'mushroom' | 'paw'): HTMLCanvasElement {
  const ctx = linen(256, 352, variant === 'mushroom' ? '#893746' : '#38604B', 28)
  ctx.save()
  ctx.clip(new Path2D('M0 352 L128 264 L256 352 Z'))
  ctx.clearRect(0, 264, 256, 88)
  ctx.restore()
  ctx.strokeStyle = ctx.fillStyle = BRASS
  ctx.lineJoin = 'round'
  ctx.lineWidth = 5
  ctx.stroke(new Path2D('M9 39 H247 V335 L128 253 L9 335 Z'))
  ctx.lineWidth = 2
  ctx.stroke(new Path2D('M18 48 H238 V318 L128 242 L18 318 Z'))
  if (variant === 'mushroom') {
    // 取林間橘菇歪向一側的傘緣與圓胖輪廓，以布底留出斑點和五官。
    const cap = new Path2D('M59 163 C18 137 57 94 106 80 C159 48 174 89 196 111 C229 144 211 177 190 176 C162 125 85 122 59 163 Z')
    cap.ellipse(87, 112, 18, 10, -.45, 0, Math.PI * 2)
    cap.moveTo(166, 92)
    cap.ellipse(145, 92, 21, 12, .2, 0, Math.PI * 2)
    ctx.fill(cap, 'evenodd')
    const body = new Path2D('M61 181 C70 127 171 131 188 180 C208 238 51 231 61 181 Z')
    for (const x of [95, 136]) {
      body.moveTo(x + 6, 169)
      body.ellipse(x, 169, 6, 8, 0, 0, Math.PI * 2)
    }
    ctx.fill(body, 'evenodd')
    ctx.strokeStyle = '#893746'
    ctx.lineWidth = 4
    ctx.stroke(new Path2D('M106 173 Q111 181 116 174 Q121 181 126 173'))
  } else {
    ctx.fill(new Path2D('M73 186 C76 169 97 157 105 145 C116 129 140 129 151 145 C159 157 180 169 183 186 C190 229 147 208 128 208 C109 208 66 229 73 186 Z'))
    for (const [x, y, tilt] of [[59, 137, -.48], [89, 109, -.26], [128, 99, 0], [167, 109, .26], [197, 137, .48]]) {
      ctx.beginPath()
      ctx.ellipse(x, y, 14, 22, tilt, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  return ctx.canvas
}

/** 小屋和菇菇鐘共用刺繡圖案，燕尾留在楓葉下方。 */
export function maplePennant() {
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
  const embroidery = new Image()
  embroidery.onload = () => {
    ctx.drawImage(embroidery, 8, 22, 368, 368)
    texture.needsUpdate = true
  }
  embroidery.src = mapleUrl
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

export function addBanners(scene: Scene, put: Put) {
  // 布紋貼圖非同步載入前先用白佔位，避免旗面閃黑。
  const clothPlaceholder = new DataTexture(new Uint8Array([235, 235, 235, 255]), 1, 1, RGBAFormat, UnsignedByteType)
  clothPlaceholder.colorSpace = SRGBColorSpace
  clothPlaceholder.needsUpdate = true
  const clothMap: { value: DataTexture | import('three').Texture } = { value: clothPlaceholder }
  new TextureLoader().load(fabricUrl, tex => {
    tex.colorSpace = SRGBColorSpace
    tex.wrapS = tex.wrapT = RepeatWrapping
    tex.anisotropy = 4
    clothMap.value = tex
  })
  const shared = {
    clothMap,
    time: { value: 0 }, storm: { value: 0 }, gust: { value: 0 },
    night: { value: 0 }, dusk: { value: 0 }, dread: { value: 0 },
    fogColor: { value: new Color() }, fogNear: { value: 13 }, fogFar: { value: 43 }
  }
  const high = new PlaneGeometry(2.58, .84, 40, 12).translate(0, -.84 / 2, 0)
  const canopy = new PlaneGeometry(1.8, .58, 32, 10).translate(0, -.58 / 2, 0)
  const pennant = new PlaneGeometry(.34, .46, 12, 12).translate(0, -.46 / 2, 0)
  const hang = (geometry: PlaneGeometry, canvas: HTMLCanvasElement, x: number, y: number, z: number,
    yaw: number, length: number, leftY: number, rightY: number, backCanvas?: HTMLCanvasElement) => {
    put('log', 0x70432e, x, y, z, .044, length, .044, -Math.PI / 2, yaw)
    for (const side of [-1, 1]) {
      const offset = side * length / 2
      const px = x + offset * Math.cos(yaw), pz = z - offset * Math.sin(yaw)
      const beamY = side < 0 ? leftY : rightY
      put('log', 0xbc986a, px, (y + beamY) / 2, pz, .018, beamY - y, .018)
      put('ball', 0xd5af67, px, y, pz, .056, .056, .056)
    }
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    const backMap = backCanvas ? new CanvasTexture(backCanvas) : map
    backMap.colorSpace = SRGBColorSpace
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
    hang(high, bannerCanvas(true), 0, 5.08, -1.15, 0, 2.70, logY(-6), logY(6), bannerCanvas(false)),
    hang(canopy, bannerCanvas(true), .66334, 3.24, -11.06888, .165525, 1.922679, beam(.38), beam(.60), bannerCanvas(false)),
    hang(pennant, createCrestBannerCanvas('mushroom'), -.49, -.395, -9.50, 0, .43, -.12, -.12),
    hang(pennant, createCrestBannerCanvas('paw'), .49, -.395, -9.50, 0, .43, -.12, -.12)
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
      bridge.visible = exploring || innerWidth >= 768
      bridge.material.uniforms.opacity.value = exploring ? 1 : .35
      bridge.material.depthWrite = exploring
    },
    dispose() {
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
