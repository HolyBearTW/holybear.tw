import {
  BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, ConeGeometry,
  CylinderGeometry, DodecahedronGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute,
  Group, LatheGeometry, MathUtils, Matrix3, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  NoColorSpace, Object3D, PlaneGeometry, RingGeometry, ShaderMaterial, Shape,
  SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
  type Material, type MeshStandardMaterialParameters, type Side, type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type PbrKind =
  | 'stone-carved'
  | 'stone-cobble'
  | 'plaster-cream'
  | 'wood-plank'
  | 'wood-bark'
  | 'mushroom-cap'
  | 'meadow-grass'
  | 'fabric-woven'
  | 'roof-shingle'
  | 'cottage-brick'
  | 'timber-carved'
  | null

export interface PbrMaterialOpts {
  kind: PbrKind
  color?: number
  roughness?: number
  metalness?: number
  envMapIntensity?: number
  normalScale?: number
  tileScale?: number
  triplanar?: boolean
  albedoStrength?: number
  normalOnly?: boolean
  flatShading?: boolean
  vertexColors?: boolean
  side?: Side
  transparent?: boolean
  opacity?: number
  alphaTest?: number
  depthWrite?: boolean
  map?: Texture
  emissive?: number
  emissiveIntensity?: number
  subsurface?: number
}

export interface PbrLike {
  create(opts: PbrMaterialOpts): MeshStandardMaterial
}

export type Placement = { x: number; y: number; z: number; yaw?: number; scale?: number }
export type HouseSpec = Placement & { variant: 'orange' | 'yellow' | 'blue' | 'halfTimber' }
export type RainbowSpec = { x: number; y: number; z: number; innerR: number; outerR: number; yaw?: number }
export type HenesysVistaOptions = {
  park: Placement
  windmill: Placement
  houses: HouseSpec[]
  rainbow: RainbowSpec
}

type Point = [number, number, number]
const { PI, sin, cos } = Math
const TAU = PI * 2
const WOOD = 0x59352c, CEDAR = 0x945332, HONEY = 0xc58b54, CREAM = 0xffe5b2
const YELLOW = 0xf2d44b, ORANGE = 0xee6536, GOLD = 0xffcc46, LIGHT = 0xffdf92
const SLATE = 0x636675, STONE = 0xaab2ba, IRON = 0x414855
const LEAF = 0x549246, LIME = 0x85bd51, MOSS = 0x396e39, PINK = 0xffc9d9

function canvas(width: number, height: number) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c.getContext('2d')!
}

function lathe(profile: [number, number][], segments = 24) {
  return new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments)
}

function frame(parent: Object3D, x: number, y: number, z: number, yaw = 0) {
  const node = new Object3D()
  node.position.set(x, y, z)
  node.rotation.y = yaw
  parent.add(node)
  return node
}

const vertexShader = `
  varying vec2 st;
  varying float depth;
  void main() {
    st = uv;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    depth = -view.z;
    gl_Position = projectionMatrix * view;
  }`

const waterFragment = `
  varying vec2 st;
  varying float depth;
  uniform float time, light, fogNear, fogFar;
  uniform vec3 fogColor;
  void main() {
    float a = st.x * 6.2831853;
    // 開口圓柱的 v 從下往上，正向推進相位會讓水紋往下落。
    float fall = st.y * 17.0 + time * 6.0;
    float wave = sin(11.0 * a + fall) * 0.4 + sin(19.0 * a - time * 2.3) * 0.6;
    float threads = smoothstep(0.69, 1.0, sin(47.0 * a + wave + 0.25 * sin(fall)));
    float glint = threads * (0.6 + 0.4 * sin(fall * 1.9 + a * 31.0));
    float foam = 1.0 - smoothstep(0.0, 0.13, st.y - 0.055 * wave);
    float white = clamp(glint + foam + 0.2 * smoothstep(0.9, 1.0, st.y), 0.0, 1.0);
    vec3 color = mix(vec3(0.24, 0.72, 0.99), vec3(1.04, 1.08, 1.10), white) * light;
    gl_FragColor = vec4(color, 0.19 + 0.52 * white);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(
      gl_FragColor.rgb,
      linearToOutputTexel(vec4(fogColor, 1.0)).rgb,
      smoothstep(fogNear, max(fogNear + 0.001, fogFar), depth)
    );
  }`

function buildRainbow(spec: RainbowSpec) {
  const { x, y, z, innerR, outerR, yaw = 0 } = spec
  const ring = new RingGeometry(innerR, outerR, 64, 1, 0, PI)
  // RingGeometry 原生 UV 是平面投影，改以弧長與徑向距離插值，兩端才會對稱。
  for (let i = 0; i <= 64; i++) {
    ring.attributes.uv.setXY(i, i / 64, 1)
    ring.attributes.uv.setXY(65 + i, i / 64, 0)
  }
  const material = new ShaderMaterial({
    uniforms: { opacity: { value: 0 } },
    side: DoubleSide, transparent: true, depthTest: true, depthWrite: false,
    vertexShader,
    fragmentShader: `
      varying vec2 st;
      uniform float opacity;
      void main() {
        float t = st.y * 6.0;
        vec3 c = mix(vec3(1.06, 0.14, 0.24), vec3(1.08, 0.46, 0.11), smoothstep(0.0, 1.0, t));
        c = mix(c, vec3(1.05, 0.90, 0.14), smoothstep(1.0, 2.0, t));
        c = mix(c, vec3(0.14, 0.96, 0.36), smoothstep(2.0, 3.0, t));
        c = mix(c, vec3(0.12, 0.66, 1.06), smoothstep(3.0, 4.0, t));
        c = mix(c, vec3(0.24, 0.24, 1.08), smoothstep(4.0, 5.0, t));
        c = mix(c, vec3(0.76, 0.22, 1.06), smoothstep(5.0, 6.0, t));
        float fade = smoothstep(0.0, 0.15, min(st.y, 1.0 - st.y))
                   * smoothstep(0.0, 0.22, min(st.x, 1.0 - st.x));
        gl_FragColor = vec4(c, opacity * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const rainbow = new Mesh(ring, material)
  rainbow.name = 'Henesys Rainbow'
  rainbow.position.set(x, y, z)
  rainbow.rotation.y = yaw
  rainbow.frustumCulled = false
  rainbow.renderOrder = 1
  rainbow.userData.noAo = true
  return rainbow
}

function buildParkSignTextures() {
  const W = 1024, H = 384
  const sign = canvas(W, H)
  const bump = canvas(W, H)
  const lines = [
    ['邱比特公園', "900 172px 'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', sans-serif", 132, 16],
    ['Henesys Park', 'bold 88px Georgia, serif', 296, 10],
  ] as const

  // 背景全透明（alphaTest 透出後方 PBR 雕刻石額），僅繪製極細石刻裝飾線與浮雕石字。
  sign.textAlign = 'center'
  sign.textBaseline = 'middle'
  sign.lineJoin = 'round'

  const drawFrameRule = (ctx: CanvasRenderingContext2D, y: number, color: string, width: number) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(86, y)
    ctx.lineTo(W - 86, y)
    ctx.stroke()
  }
  drawFrameRule(sign, 32, 'rgba(54, 56, 66, 0.65)', 3)
  drawFrameRule(sign, 35, 'rgba(255, 250, 238, 0.72)', 2)
  drawFrameRule(sign, 336, 'rgba(54, 56, 66, 0.65)', 3)
  drawFrameRule(sign, 339, 'rgba(255, 250, 238, 0.72)', 2)

  for (const [label, font, y, strokeW] of lines) {
    sign.font = font
    // 1. 偏右下石刻投影與微暗深描邊，強化石面浮雕層次。
    sign.save()
    sign.shadowColor = 'rgba(30, 32, 42, 0.75)'
    sign.shadowBlur = 8
    sign.shadowOffsetX = 4
    sign.shadowOffsetY = 6
    sign.strokeStyle = '#343642'
    sign.lineWidth = strokeW + 2
    sign.strokeText(label, 514, y + 7, 968)
    sign.restore()

    // 2. 主暗描邊收口。
    sign.strokeStyle = '#444653'
    sign.lineWidth = strokeW
    sign.strokeText(label, 512, y, 968)

    // 3. 右下微暗凹邊與左上受光亮邊，模擬鑿刻浮雕斜角。
    sign.fillStyle = '#978f82'
    sign.fillText(label, 514, y + 3, 968)
    sign.fillStyle = '#fffef8'
    sign.fillText(label, 510, y - 2, 968)

    // 4. 字面暖白至象牙雕刻石漸層。
    if (typeof sign.createLinearGradient === 'function') {
      const grad = sign.createLinearGradient(0, y - 72, 0, y + 72)
      grad.addColorStop(0, '#fffcf3')
      grad.addColorStop(0.55, '#f5ecd9')
      grad.addColorStop(1, '#dfd4be')
      sign.fillStyle = grad
    } else {
      sign.fillStyle = '#fff5df'
    }
    sign.fillText(label, 512, y, 968)
  }

  // 在已繪製文字與刻線內疊加極細微雕刻石粒紋理（source-atop 不污染透明區域）。
  sign.save()
  sign.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < 420; i++) {
    const px = ((i * 197 + 41) % W)
    const py = ((i * 113 + 29) % H)
    const sz = 2 + (i % 3)
    sign.fillStyle = i % 2 ? 'rgba(110, 102, 92, 0.11)' : 'rgba(255, 253, 245, 0.14)'
    sign.fillRect(px, py, sz, sz)
  }
  sign.restore()

  // 同步生成灰階高度圖 signBumpMap（NoColorSpace），3 層柔化疊加形成圓潤隆起斜坡。
  bump.fillStyle = '#000000'
  bump.fillRect(0, 0, W, H)
  bump.textAlign = 'center'
  bump.textBaseline = 'middle'
  bump.lineJoin = 'round'
  drawFrameRule(bump, 34, '#787878', 5)
  drawFrameRule(bump, 338, '#787878', 5)

  for (const [label, font, y, strokeW] of lines) {
    bump.font = font
    bump.save()
    bump.shadowColor = '#666666'
    bump.shadowBlur = 12
    bump.strokeStyle = '#5a5a5a'
    bump.lineWidth = strokeW + 6
    bump.strokeText(label, 512, y, 968)
    bump.fillStyle = '#686868'
    bump.fillText(label, 512, y, 968)
    bump.restore()

    bump.save()
    bump.shadowColor = '#b4b4b4'
    bump.shadowBlur = 5
    bump.strokeStyle = '#a8a8a8'
    bump.lineWidth = Math.max(4, strokeW * 0.45)
    bump.strokeText(label, 512, y, 968)
    bump.fillStyle = '#b8b8b8'
    bump.fillText(label, 512, y, 968)
    bump.restore()

    bump.fillStyle = '#f2f2f2'
    bump.fillText(label, 512, y, 968)
  }
  for (let i = 0; i < 360; i++) {
    const px = ((i * 223 + 17) % W)
    const py = ((i * 139 + 53) % H)
    bump.fillStyle = i % 2 ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'
    bump.fillRect(px, py, 3, 2)
  }

  const signMap = new CanvasTexture(sign.canvas)
  signMap.colorSpace = SRGBColorSpace
  signMap.anisotropy = 4
  const signBumpMap = new CanvasTexture(bump.canvas)
  signBumpMap.colorSpace = NoColorSpace
  signBumpMap.anisotropy = 4
  return { signMap, signBumpMap }
}

export function addHenesysVista(parent: Object3D, opts: HenesysVistaOptions, pbr?: PbrLike) {
  const root = new Group()
  root.name = 'Henesys Vista'
  const { signMap, signBumpMap } = buildParkSignTextures()

  const pbrOwned = new Set<Material>()
  const resources = new Set<BufferGeometry | Material | CanvasTexture>([signMap, signBumpMap])
  const tempGeos: BufferGeometry[] = []
  const trackGeo = <T extends BufferGeometry>(geo: T): T => {
    tempGeos.push(geo)
    return geo
  }

  function makePbr(matOpts: PbrMaterialOpts): MeshStandardMaterial {
    if (pbr) {
      const mat = pbr.create(matOpts)
      pbrOwned.add(mat)
      return mat
    }
    const params: MeshStandardMaterialParameters = {}
    if (matOpts.color !== undefined) params.color = matOpts.color
    if (matOpts.roughness !== undefined) params.roughness = matOpts.roughness
    if (matOpts.metalness !== undefined) params.metalness = matOpts.metalness
    if (matOpts.envMapIntensity !== undefined) params.envMapIntensity = matOpts.envMapIntensity
    if (matOpts.flatShading !== undefined) params.flatShading = matOpts.flatShading
    if (matOpts.vertexColors !== undefined) params.vertexColors = matOpts.vertexColors
    if (matOpts.side !== undefined) params.side = matOpts.side
    if (matOpts.transparent !== undefined) params.transparent = matOpts.transparent
    if (matOpts.opacity !== undefined) params.opacity = matOpts.opacity
    if (matOpts.alphaTest !== undefined) params.alphaTest = matOpts.alphaTest
    if (matOpts.depthWrite !== undefined) params.depthWrite = matOpts.depthWrite
    if (matOpts.map !== undefined) params.map = matOpts.map
    if (matOpts.emissive !== undefined) params.emissive = matOpts.emissive
    if (matOpts.emissiveIntensity !== undefined) params.emissiveIntensity = matOpts.emissiveIntensity
    const mat = new MeshStandardMaterial(params)
    resources.add(mat)
    return mat
  }

  // 語意 PBR 材質：拆分石磚、雕像、鍛鐵、黃銅、精雕木構、原木板、魚鱗木瓦、旋轉木臂、帆布、灰泥、菇帽、草地、水面與燈罩。
  const stone = makePbr({
    kind: 'cottage-brick', vertexColors: true, albedoStrength: 0.58,
    triplanar: true, tileScale: 0.85, roughness: 0.85, metalness: 0.0, normalScale: 0.72, envMapIntensity: 0.62,
  })
  const brick = makePbr({
    kind: 'cottage-brick', vertexColors: true, albedoStrength: 0.66,
    triplanar: true, tileScale: 1.05, roughness: 0.84, metalness: 0.0, normalScale: 0.78, envMapIntensity: 0.64,
  })
  const stoneTrimMat = makePbr({
    kind: 'stone-carved', vertexColors: true, roughness: 0.78, metalness: 0.0,
    normalScale: 0.40, envMapIntensity: 0.74, tileScale: 0.75, triplanar: true, albedoStrength: 0.28,
  })
  const cupidStatueMat = makePbr({
    kind: 'stone-carved', vertexColors: true, roughness: 0.62, metalness: 0.02,
    normalScale: 0.65, envMapIntensity: 0.85, tileScale: 2.2, triplanar: true, albedoStrength: 0.55,
  })
  const ironMat = makePbr({
    kind: null, vertexColors: true, metalness: 0.65, roughness: 0.34,
    envMapIntensity: 0.85, triplanar: false,
  })
  const goldMat = makePbr({
    kind: null, vertexColors: true, metalness: 0.80, roughness: 0.25,
    envMapIntensity: 1.15, triplanar: false,
  })
  const timberMat = makePbr({
    kind: 'timber-carved', vertexColors: true, roughness: 0.72, metalness: 0.0,
    normalScale: 0.68, envMapIntensity: 0.62, tileScale: 1.15, triplanar: true, albedoStrength: 0.56,
  })
  const shingleRoofMat = makePbr({
    kind: 'roof-shingle', vertexColors: true, roughness: 0.68, metalness: 0.0,
    normalScale: 0.78, envMapIntensity: 0.60, tileScale: 1.25, triplanar: true, albedoStrength: 0.66,
  })
  const woodMat = makePbr({
    kind: 'wood-plank', vertexColors: true, roughness: 0.70, metalness: 0.0,
    normalScale: 0.34, envMapIntensity: 0.68, tileScale: 0.95, triplanar: true, albedoStrength: 0.26,
  })
  // 風車旋轉木臂與帆布嚴禁 triplanar: true，避免旋轉時紋理滑動（Texture Swimming）。
  const rotorWoodMat = makePbr({
    kind: 'timber-carved', vertexColors: true, roughness: 0.68, metalness: 0.0,
    normalScale: 0.34, envMapIntensity: 0.62, tileScale: 1.0, triplanar: false, albedoStrength: 0.26,
  })
  const cloth = makePbr({
    kind: 'fabric-woven', vertexColors: true, side: DoubleSide, roughness: 0.88, metalness: 0.0,
    normalScale: 0.30, envMapIntensity: 0.52, tileScale: 2.8, triplanar: false, albedoStrength: 0.18,
  })
  const plasterMat = makePbr({
    kind: 'plaster-cream', vertexColors: true, roughness: 0.84, metalness: 0.0,
    normalScale: 0.28, envMapIntensity: 0.68, tileScale: 0.65, triplanar: true, albedoStrength: 0.20,
  })
  const capMat = makePbr({
    kind: 'mushroom-cap', vertexColors: true, roughness: 0.48, metalness: 0.0,
    normalScale: 0.24, envMapIntensity: 0.90, tileScale: 0.55, triplanar: true, albedoStrength: 0.16, subsurface: 0.14,
  })
  const foliageMat = makePbr({
    kind: 'meadow-grass', vertexColors: true, roughness: 0.86, metalness: 0.0,
    normalScale: 0.32, envMapIntensity: 0.55, tileScale: 0.75, triplanar: true, albedoStrength: 0.20, subsurface: 0.22,
  })
  // 草盤上表面獨立成批次，以便關閉 castShadow 避免草盤底下自陰影 acne。
  const grassTopMat = makePbr({
    kind: 'meadow-grass', vertexColors: true, roughness: 0.88, metalness: 0.0,
    normalScale: 0.34, envMapIntensity: 0.55, tileScale: 0.70, triplanar: true, albedoStrength: 0.22,
  })
  const lampGlowMat = new MeshStandardMaterial({
    color: 0xfff0c8, emissive: 0xffe29a, emissiveIntensity: 1.55, roughness: 0.25, envMapIntensity: 0.2,
    toneMapped: false,
  })
  const poolWaterMat = new MeshStandardMaterial({
    color: 0x58c4eb, roughness: 0.08, metalness: 0.12, envMapIntensity: 1.15, transparent: true, opacity: 0.82,
  })
  const letters = new MeshStandardMaterial({
    vertexColors: true, map: signMap, bumpMap: signBumpMap, bumpScale: 0.022,
    alphaTest: .35, roughness: 0.56, metalness: 0.04, envMapIntensity: 0.75,
  })
  const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  glow.color.setScalar(1.30)
  const water = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, vertexShader, fragmentShader: waterFragment,
    uniforms: {
      time: { value: 0 }, light: { value: 1 },
      fogColor: { value: new Color() }, fogNear: { value: 13 }, fogFar: { value: 43 },
    },
  })
  resources.add(lampGlowMat)
  resources.add(poolWaterMat)
  resources.add(letters)
  resources.add(glow)
  resources.add(water)

  const uvMats = new Set<Material>([letters, cloth, rotorWoodMat, poolWaterMat])

  const box = trackGeo(new BoxGeometry())
  const ball = trackGeo(new SphereGeometry(1, 10, 7))
  const smoothBall = trackGeo(new SphereGeometry(1, 16, 12))
  const ironBall = trackGeo(new SphereGeometry(1, 14, 10))
  const lampGlobe = trackGeo(new SphereGeometry(1, 20, 14))
  const bud = trackGeo(new SphereGeometry(1, 6, 3))
  const fineBud = trackGeo(new SphereGeometry(1, 10, 8))
  const disc = trackGeo(new CylinderGeometry(1, 1, 1, 32))
  const rod = trackGeo(new CylinderGeometry(1, 1, 1, 8))
  const rod12 = trackGeo(new CylinderGeometry(1, 1, 1, 12))
  const rock = trackGeo(new DodecahedronGeometry(1))
  const tip = trackGeo(new ConeGeometry(1, 1, 4).rotateY(PI / 4))
  const cone16 = trackGeo(new ConeGeometry(1, 1, 16))
  const hoop = trackGeo(new TorusGeometry(1, .08, 5, 18))
  const ironHoop = trackGeo(new TorusGeometry(1, .08, 8, 24))
  const up = new Vector3(0, 1, 0)
  const pieces = new Map<Material, { node: Object3D; geo: BufferGeometry; color: number; colorScale: number }[]>()

  function part(g: Object3D, geo: BufferGeometry, color: number,
    x: number, y: number, z: number, w = 1, h = w, d = w, mat: Material = stoneTrimMat, colorScale = 1) {
    const node = frame(g, x, y, z)
    node.scale.set(w, h, d)
    if (!pieces.has(mat)) pieces.set(mat, [])
    pieces.get(mat)!.push({ node, geo, color, colorScale })
    return node
  }

  // 在各自的局部空間合批，保留索引。花瓣、砌石等共用原型，成品每種材質只畫一次。
  function assemble(g: Group) {
    g.updateMatrixWorld()
    g.clear()
    const v = new Vector3(), normal = new Matrix3(), tint = new Color()
    for (const [mat, items] of pieces) {
      const pos: number[] = [], normals: number[] = [], rgb: number[] = [], uv: number[] = [], indices: number[] = []
      const needUv = uvMats.has(mat)
      for (const { node, geo, color, colorScale } of items) {
        const { position, normal: n, uv: st } = geo.attributes
        const offset = pos.length / 3
        tint.setHex(color)
        if (colorScale !== 1) tint.multiplyScalar(colorScale)
        normal.getNormalMatrix(node.matrixWorld)
        for (let i = 0; i < position.count; i++) {
          v.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld)
          pos.push(v.x, v.y, v.z)
          v.fromBufferAttribute(n, i).applyNormalMatrix(normal)
          normals.push(v.x, v.y, v.z)
          rgb.push(tint.r, tint.g, tint.b)
          if (needUv) {
            if (st) uv.push(st.getX(i), st.getY(i))
            else uv.push(0, 0)
          }
        }
        if (geo.index) for (const i of geo.index.array) indices.push(offset + i)
        else for (let i = 0; i < position.count; i++) indices.push(offset + i)
      }
      const geo = new BufferGeometry()
      geo.setIndex(indices)
      geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
      geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
      geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
      if (uv.length) geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
      g.add(new Mesh(geo, mat))
    }
    pieces.clear()
  }

  function beam(g: Object3D, color: number, a: Point, b: Point, r: number, square = false,
    mat: Material = woodMat, cylGeo: BufferGeometry = rod) {
    const dir = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const width = square ? r * 2 : r
    const bar = part(g, square ? box : cylGeo, color,
      (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, width, dir.length(), width, mat)
    bar.quaternion.setFromUnitVectors(up, dir.normalize())
  }

  function tube(g: Object3D, color: number, points: Point[], r: number, closed = false,
    mat: Material = foliageMat, radialSegments = 6) {
    const path = new CatmullRomCurve3(points.map(p => new Vector3(...p)), closed)
    part(g, trackGeo(new TubeGeometry(path, points.length * 2, r, radialSegments, closed)),
      color, 0, 0, 0, 1, 1, 1, mat)
  }

  function wall(g: Object3D, bottom: number, top: number, y: number, height: number,
    material: Material = brick, color = 0xebe6dc) {
    const geo = trackGeo(new CylinderGeometry(top, bottom, height, 36))
    const uv = geo.attributes.uv
    const repeat = Math.round(PI * (bottom + top) / 2.7)
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeat, uv.getY(i) * height / 1.35)
    part(g, geo, color, 0, y + height / 2, 0, 1, 1, 1, material)
  }

  function island(g: Object3D, radius: number, posts: number, park = false) {
    const land = frame(g, 0, 0, 0)
    if (park) land.scale.z = .84
    wall(land, radius - .18, radius - .05, -1.58, 1, stone)
    part(land, disc, MOSS, 0, -.6, 0, radius, .16, radius, grassTopMat)
    part(land, disc, 0x80ab47, 0, -.51, 0, radius - .02, .07, radius - .02, grassTopMat)
    wall(land, radius - .14, radius - .19, -.49, .4, stone)
    part(land, disc, MOSS, 0, -.123, 0, radius - .125, .115, radius - .125, grassTopMat)
    part(land, disc, 0x97bd57, 0, -.048, 0, radius - .16, .096, radius - .16, grassTopMat)
    for (let i = 0; i < posts; i++) {
      const a = i * TAU / posts
      const x = sin(a) * radius * .62, z = cos(a) * radius * .62
      part(land, rod, WOOD, x, -10.7, z, radius * .135, 18.6, radius * .135, woodMat)
      part(land, rod, SLATE, x, -1.7, z, radius * .16, .35, radius * .16, ironMat)
    }
    for (let i = 0; i < radius * 8; i++) {
      const a = i * 2.4, r = radius - .17
      part(land, bud, i % 3 ? LEAF : LIME, sin(a) * r, -.09, cos(a) * r, .18, .085, .17, foliageMat)
    }
  }

  function fence(g: Object3D, x: number, z: number, yaw: number, count: number) {
    const row = frame(g, x, 0, z, yaw)
    for (const y of [.115, .305]) part(row, box, CEDAR, 0, y, 0, count * .26, .067, .066, woodMat)
    for (let i = 0; i < count; i++) {
      const px = (i - (count - 1) / 2) * .26
      part(row, box, 0xfff1d8, px, .205, .04, .136, .41, .068, woodMat)
      part(row, tip, 0xfff9ec, px, .47, .04, .096, .12, .048, woodMat)
    }
  }

  function flower(g: Object3D, x: number, y: number, z: number, h: number, color: number, r: number) {
    const sunflower = color === GOLD
    part(g, rod, MOSS, x, y + h / 2, z, r * .087, h, r * .087, foliageMat)
    for (const side of [-1, 1]) {
      part(g, bud, LEAF, x + side * r * .43, y + h * (.47 + side * .09), z, r * .32, r * .77, r * .16, foliageMat)
        .rotation.z = -side * .96
    }
    const face = frame(g, x, y + h, z, sin(x * 11) * .45)
    face.rotation.x = sunflower ? -.25 : -.78
    const count = sunflower ? 12 : 5
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count
      part(face, bud, sunflower && i % 2 ? 0xffae19 : color, r * .67 * sin(a), r * .67 * cos(a), 0,
        r * (sunflower ? .2 : .34), r * .48, r * .16, foliageMat).rotation.z = -a
    }
    part(face, sunflower ? ball : bud, sunflower ? 0x63391e : GOLD, 0, 0, .12 * r,
      r * .48, r * .48, r * .24, foliageMat)
  }

  function ivy(g: Object3D, points: Point[], size: number) {
    tube(g, MOSS, points, size * .14, false, foliageMat)
    for (const [i, [x, y, z]] of points.entries()) {
      const side = i % 2 ? 1 : -1
      const r = size * (1 - .38 * i / points.length)
      part(g, bud, i % 3 ? LEAF : LIME, x + side * r * .42, y - r * .45, z,
        r * .62, r, r * .34, foliageMat).rotation.z = side * .68
    }
  }

  // 弧頂的深木窗框與石門，截面原點在門檻中央。
  const archShape = new Shape()
  archShape.moveTo(-1, 0)
  archShape.lineTo(-1, 1)
  archShape.absarc(0, 1, 1, PI, 0, true)
  archShape.lineTo(1, 0)
  archShape.closePath()
  const arch = trackGeo(new ExtrudeGeometry(archShape, { depth: 1, bevelEnabled: false, curveSegments: 10 }))
  const bevelArch = trackGeo(new ExtrudeGeometry(archShape, {
    depth: 1, bevelEnabled: true, bevelThickness: .04, bevelSize: .035, bevelSegments: 2, curveSegments: 14,
  }))
  const eave = new Shape()
  eave.absarc(0, 0, 1, 0, PI, false)
  eave.absarc(0, 0, .82, PI, 0, true)
  eave.closePath()
  const archBand = trackGeo(new ExtrudeGeometry(eave, { depth: 1, bevelEnabled: false, curveSegments: 10 }))
  const flowerBoxPalette = [PINK, 0xfff8ef, 0xffd461]
  function windowAt(g: Object3D, x: number, y: number, z: number, yaw: number, r: number, withFlowerBox = true) {
    const win = frame(g, x, y, z, yaw)
    // bevelArch 前面 z = -0.175 + 1.04 * 0.22 = 0.0538；發光窗背面 0.068（淨空 14.2 mm）；十字窗格深差 12 mm 零共面。
    part(win, bevelArch, WOOD, 0, 0, -.175, r, r * 1.17, .22, timberMat)
    part(win, arch, LIGHT, 0, .035, .068, r * .78, r * .98, .016, glow)
    part(win, box, CEDAR, 0, r, .098, .034, r * 2, .042, timberMat)
    part(win, box, CEDAR, 0, r, .098, r * 1.65, .036, .03, timberMat)
    const sillGeo = trackGeo(new RoundedBoxGeometry(r * 2.35, .06, .23, 1, .01))
    part(win, sillGeo, WOOD, 0, .003, .03, 1, 1, 1, timberMat)
    if (withFlowerBox) {
      const boxGeo = trackGeo(new RoundedBoxGeometry(r * 1.95, .11, .14, 1, .012))
      part(win, boxGeo, CEDAR, 0, -.075, .085, 1, 1, 1, timberMat)
      for (const [idx, ox] of [-.56, 0, .56].entries()) {
        part(win, fineBud, idx === 1 ? LIME : LEAF, ox * r, -.02, .142, .066, .042, .052, foliageMat)
      }
      const seed = Math.abs(Math.round((x + z) * 10 + yaw * 3))
      for (const [k, s] of [-1, 1].entries()) {
        flower(win, s * r * .46, -.022, .155, .072 + k * .012,
          flowerBoxPalette[(seed + k) % flowerBoxPalette.length], .046)
      }
    }
  }

  // 傘蓋底面朝下，奶油裙邊向內收，避免從谷底仰望時看穿菇帽。
  const brim = trackGeo(lathe([[0, 0], [.72, 0], [.86, -.04], [.94, -.025], [.99, .05], [1, .14]], 32))
  const dome = trackGeo(lathe([[1, .14], [.992, .33], [.94, .52], [.82, .71], [.63, .86], [.42, .95], [.2, .99], [0, 1]], 32))
  const pointed = trackGeo(lathe([[1, .14], [.98, .29], [.92, .4], [.81, .48], [.6, .58], [.44, .69], [.22, .93], [.1, .99], [0, 1]], 32))
  function cap(g: Object3D, y: number, r: number, h: number, color: number, peak = false, roofMat: Material = capMat) {
    part(g, brim, CREAM, 0, y, 0, r, h, r, plasterMat)
    part(g, peak ? pointed : dome, color, 0, y, 0, r, h, r, roofMat)
  }

  // 心形原點置於底尖，曲線最高點約為 1.05 公尺。箭頭與信箱共用縮小的實心版本。
  const heart: Point[] = Array.from({ length: 64 }, (_, i) => {
    const u = TAU * i / 64
    return [.0364 * 16 * sin(u) ** 3, .0364 * (17 + 13 * cos(u) - 5 * cos(2 * u) - 2 * cos(3 * u) - cos(4 * u)), 0]
  })
  const emblem = trackGeo(new ExtrudeGeometry(new Shape(heart.map(([x, y]) => new Vector2(x, y))),
    { depth: .17, bevelEnabled: false }))

  function buildCupidPark() {
    const park = new Group()
    park.name = 'Cupid Park'
    island(park, 4, 5, true)
    // 實尺寸圓角石階踏板（scale = 1,1,1），頂面 y 與踏深 100% 鎖定，倒角 r = 16mm < 底體退縮 20mm 防 Z-fighting。
    const stepSlab = trackGeo(new RoundedBoxGeometry(2.22, .07, .298, 2, .016))
    for (let i = 0; i < 4; i++) {
      const y = -.155 * (i + 1), z = 3.22 + i * .225
      part(park, box, 0xdadce0, 0, (y - 1.24) / 2, z, 2.2 - i * .01, y + 1.2, .28, stone)
      part(park, stepSlab, STONE, 0, y - .035, z, 1, 1, 1, stoneTrimMat)
      for (const s of [-1, 1]) part(park, bud, LEAF, s, y, z, .157, .035, .14, foliageMat)
    }
    const drains: Object3D[] = []
    for (const s of [-1, 1]) {
      const outlet = frame(park, s * 2.15, -.94, 2.73, s * .5)
      part(outlet, disc, SLATE, 0, 0, .038, .172, .24, .172, stoneTrimMat).rotation.x = PI / 2
      part(outlet, hoop, STONE, 0, 0, .154, .146, .146, .146, stoneTrimMat)
      part(outlet, disc, 0x263344, 0, 0, .16, .099, .01, .099, stoneTrimMat).rotation.x = PI / 2
      drains.push(outlet)
      for (let i = 0; i < 7; i++) {
        const a = s * (.36 + i * .141)
        const vine = frame(park, 3.91 * sin(a), -.44, 3.91 * .84 * cos(a), a)
        ivy(vine, Array.from({ length: 6 + (i * 3) % 7 }, (_, k) =>
          [.04 * sin(k), -.084 * k, k === 0 ? -.09 : .113 - k * .009]), .098)
      }
    }

    // 池畔步道在兩道鐵門之間延伸至草階（頂緣微圓角圓餅，頂面高度與外徑鎖定不變）。
    const steppingStone = trackGeo(lathe([
      [0, -.5], [1, -.5], [1, .12], [.97, .34], [.89, .46], [.78, .5], [0, .5],
    ], 24))
    for (let i = 0; i < 26; i++) {
      const a = i * TAU / 26
      part(park, steppingStone, i % 2 ? 0xc4c3be : 0xd2cec3,
        1.7 * sin(a), .003, 1.7 * cos(a) - .15, .204, .03, .204, stoneTrimMat)
    }
    for (let i = 0; i < 4; i++) for (const x of [-.48, 0, .48]) {
      part(park, steppingStone, 0xd3cfc7, x, .006, 1.8 + .396 * i, .218, .034, .195, stoneTrimMat)
    }

    // 抬高拱額，讓正面的視線能穿過拱門看見整顆愛心。字面順著石額彎曲。
    // 防 Z-fighting 淨空鎖定：石額正面 z = -0.15 + 0.30 + 0.04 = 0.190，文字面 z = 0.200（淨空 10 mm）。
    const gate = frame(park, 0, 0, 2.015)
    const lintel = frame(gate, 0, .72, 0)
    const plaque = new Shape()
    plaque.moveTo(-1.72, 1.91)
    plaque.quadraticCurveTo(0, 2.59, 1.72, 1.91)
    plaque.lineTo(1.86, 2.55)
    plaque.quadraticCurveTo(0, 3.39, -1.86, 2.55)
    plaque.closePath()
    part(lintel, trackGeo(new ExtrudeGeometry(plaque, { depth: .3, bevelThickness: .04, bevelSize: .045, bevelSegments: 3 })),
      0xc2c0ba, 0, 0, -.15, 1, 1, 1, stoneTrimMat)
    for (const upper of [false, true]) {
      tube(lintel, 0xe2ddd2, Array.from({ length: 17 }, (_, i) => {
        const t = (i - 8) / 8
        return [(upper ? 1.82 : 1.7) * t, upper ? 2.934 - .42 * t * t : 2.285 - .34 * t * t, .195]
      }), .036, false, stoneTrimMat, 10)
    }
    const text = trackGeo(new PlaneGeometry(1.89, .623, 32, 2))
    const vertices = text.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      vertices.setY(i, vertices.getY(i) - .117 * vertices.getX(i) ** 2)
    }
    text.computeVertexNormals()
    part(lintel, text, 0xffffff, 0, 2.61, .2, 1, 1, 1, letters)
    for (const s of [-1, 0, 1]) {
      part(lintel, smoothBall, STONE, s * .155, s ? 3.05 : 3.14, 0, .09, .223, .087, stoneTrimMat).rotation.z = -s * .79
    }
    const crestBase = trackGeo(lathe([
      [0, -.5], [.94, -.5], [1, -.4], [1, .05],
      [.92, .22], [.82, .32], [.82, .42], [.74, .5], [0, .5],
    ], 24))
    part(lintel, crestBase, SLATE, 0, 2.995, 0, .213, .095, .193, stoneTrimMat)

    // 4 節 20 邊倒角鼓腹石柱＋雙階倒角柱座／柱頭（嚴格維持總高與外徑不變）。
    const pillarBase = trackGeo(lathe([
      [0, -.119], [.361, -.119], [.369, -.111], [.369, -.006],
      [.361, .011], [.346, .018], [.334, .022], [.334, .098],
      [.326, .113], [.312, .119], [0, .119],
    ], 24))
    const pillarCap = trackGeo(lathe([
      [0, -.07], [.264, -.07], [.278, -.062], [.278, -.018],
      [.292, -.006], [.305, .006], [.305, .056], [.297, .066],
      [.285, .07], [0, .07],
    ], 24))
    const pillarBlocks = Array.from({ length: 4 }, (_, i) => {
      const rBot = .302 - i * .015
      const rTop = rBot - .017
      const rMid = (rBot + rTop) * .5 + .008
      const hh = .312
      return trackGeo(lathe([
        [0, -hh],
        [rBot - .022, -hh],
        [rBot - .008, -hh + .007],
        [rBot + .001, -hh + .026],
        [rBot + .004, -hh + .067],
        [rMid, 0],
        [rTop + .004, hh - .067],
        [rTop + .001, hh - .026],
        [rTop - .008, hh - .007],
        [rTop - .022, hh],
        [0, hh],
      ], 20))
    })
    const gateBar = trackGeo(new RoundedBoxGeometry(1.18, .041, .044, 1, .008))
    const lampBase = trackGeo(lathe([
      [0, -.166], [.122, -.166], [.128, -.156], [.128, -.072],
      [.118, -.052], [.094, -.036], [.088, .064], [.078, .092],
      [.062, .148], [.05, .166], [0, .166],
    ], 20))

    for (const s of [-1, 1]) {
      const x = s * 1.49
      part(gate, pillarBase, 0x9a9c9e, x, .119, 0, 1, 1, 1, brick)
      for (let i = 0; i < 4; i++) {
        part(gate, pillarBlocks[i], i % 2 ? 0xb8b5ae : 0xcac7c0,
          x, .542 + i * .623, 0, 1, 1, 1, stoneTrimMat).rotation.y = i * .31
      }
      part(lintel, pillarCap, 0xbab7b0, x, 1.966, 0, 1, 1, 1, stoneTrimMat)
      const leaf = frame(gate, x - s * .26, 0, .04, s * 1.25)
      const rail: Point[] = []
      for (let i = 0; i < 6; i++) {
        const px = -s * i * .228, h = 1.92 + .408 * sin(i * PI / 10)
        rail.push([px, h, 0])
        part(leaf, rod12, 0x525b6a, px, (h + .13) / 2, 0, .021, h - .13, .021, ironMat)
        part(leaf, ironBall, 0x464e5c, px, h + .038, 0, .035, .059, .035, ironMat)
      }
      tube(leaf, 0x3a414e, rail, .027, false, ironMat, 10)
      for (const y of [.145, .43]) part(leaf, gateBar, 0x3a414e, -s * .57, y, 0, 1, 1, 1, ironMat)
      for (let i = 0; i < 5; i++) {
        part(leaf, ironHoop, 0x525b6a, -s * (.114 + i * .228), .29, 0, .103, .121, .103, ironMat)
      }

      const lamp = frame(gate, s * 2.14, 0, -.14)
      part(lamp, lampBase, 0x3e4552, 0, .166, 0, 1, 1, 1, ironMat)
      part(lamp, rod12, 0x4d5563, 0, 1.901, 0, .038, 3.37, .038, ironMat)
      part(lamp, ironBall, 0x3e4552, 0, 3.55, 0, .095, .107, .095, ironMat)
      part(lamp, lampGlobe, 0xfff0c8, 0, 3.751, 0, .201, .223, .201, lampGlowMat)
      cap(lamp, 3.844, .277, .216, 0xf4913c, true)
      part(lamp, ironBall, GOLD, 0, 4.076, 0, .053, .053, .053, goldMat)
    }

    const pool = frame(park, 0, 0, -.15)
    wall(pool, 1.23, 1.23, 0, .4, brick, 0x68707a)
    part(pool, disc, 0x58c4eb, 0, .446, 0, 1.106, .052, 1.106, poolWaterMat)
    // 有內外弧與端面的楔形池緣，留出細砌縫。
    const voussoir = new Shape()
    const half = PI / 16 - .004
    voussoir.absarc(0, 0, 1.35, -half, half, false)
    voussoir.absarc(0, 0, 1.09, half, -half, true)
    voussoir.closePath()
    const coping = trackGeo(new ExtrudeGeometry(voussoir,
      { depth: .197, bevelSegments: 2, bevelSize: .008, bevelThickness: .015, curveSegments: 4 }).rotateX(-PI / 2))
    for (let i = 0; i < 16; i++) {
      part(pool, coping, i % 2 ? 0xaab2ba : 0x7e8790, 0, .382, 0, 1, 1, 1, stoneTrimMat).rotation.y = i * TAU / 16
    }
    part(pool, trackGeo(lathe([[.325, .45], [.325, .57], [.25, .62], [.233, .738], [.32, .895], [.485, .972], [.485, 1.03]])),
      0x5d646e, 0, 0, 0, 1, 1, 1, stoneTrimMat)
    part(pool, trackGeo(lathe([[.375, .97], [.548, 1.014], [.617, 1.052], [.617, 1.17], [.56, 1.19], [.52, 1.139], [0, 1.135]])),
      STONE, 0, 0, 0, 1, 1, 1, stoneTrimMat)
    part(pool, disc, 0x58c4eb, 0, 1.18, 0, .596, .026, .596, poolWaterMat)
    part(pool, trackGeo(lathe([[.144, 1.17], [.144, 1.282], [.068, 1.305], [.08, 1.414], [.151, 1.502], [.151, 1.536], [0, 1.536]])),
      SLATE, 0, 0, 0, 1, 1, 1, stoneTrimMat)
    const wreath = frame(pool, 0, 1.502, 0)
    tube(wreath, IRON, heart, .024, true, ironMat, 10)
    for (const s of [-1, 1]) {
      tube(wreath, IRON, [[s * .05, .112, 0], [s * .157, -.035, 0], [s * .093, -.169, 0],
        [s * .173, -.201, 0], [s * .199, -.143, 0], [s * .152, -.14, 0]], .017, false, ironMat, 10)
      ivy(wreath, heart.slice(8, 26).map(([x, y], i) =>
        [s * (x + .024 * cos(i * 1.41)), y, .037 * sin(i * 1.41)]), .065)
    }

    // 邱比特面向左側，支撐腿踮起，另一腿向後勾；翅膀沿背脊向兩側展開。
    const cupid = frame(wreath, .031, .032, .045)
    const marble = 0xc9c6be
    part(cupid, smoothBall, marble, 0, .355, 0, .089, .146, .079, cupidStatueMat).rotation.z = .24
    part(cupid, smoothBall, marble, .037, .277, 0, .094, .084, .086, cupidStatueMat)
    tube(cupid, marble, [[.038, .279, .025], [.006, .165, .021], [.011, .065, .013], [0, .006, 0]],
      .035, false, cupidStatueMat, 10)
    part(cupid, smoothBall, marble, .008, .039, .011, .03, .057, .029, cupidStatueMat).rotation.z = -.26
    tube(cupid, marble, [[.057, .284, -.033], [.122, .185, -.045], [.214, .21, -.07], [.229, .171, -.078]],
      .032, false, cupidStatueMat, 10)
    part(cupid, smoothBall, marble, .223, .197, -.071, .029, .04, .024, cupidStatueMat)
    part(cupid, rod12, marble, -.028, .475, 0, .043, .109, .043, cupidStatueMat)
    const head = frame(cupid, -.056, .564, 0, -.97)
    part(head, smoothBall, marble, 0, 0, 0, .113, .11, .114, cupidStatueMat)
    part(head, fineBud, marble, 0, -.012, .111, .018, .018, .018, cupidStatueMat)
    for (const s of [-1, 1]) {
      part(head, fineBud, 0x6c6e75, s * .039, .001, .104, .008, .013, .008, cupidStatueMat)
    }
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10
      part(head, smoothBall, i % 2 ? 0xcfcbc2 : 0xbdb9b0,
        .092 * sin(a), .043 + .026 * cos(a), .088 * cos(a), .051, .051, .051, cupidStatueMat)
    }
    part(head, smoothBall, marble, 0, .081, -.014, .089, .06, .092, cupidStatueMat)
    for (const s of [-1, 1]) {
      const wing = frame(cupid, .032, .408, -.034, s * .63)
      wing.rotation.z = s * .34
      for (let i = 0; i < 4; i++) {
        part(wing, smoothBall, i % 2 ? 0xdad7cf : 0xcecac1, .092, .073 - i * .026, -.024,
          .102 - i * .009, .028, .021, cupidStatueMat).rotation.z = .71 - i * .143
      }
    }
    const grip: Point = [-.244, .421, -.008], draw: Point = [-.061, .434, .075]
    tube(cupid, marble, [[-.036, .412, -.043], [-.13, .399, -.031], grip], .027, false, cupidStatueMat, 10)
    tube(cupid, marble, [[-.011, .398, .057], [.093, .455, .082], draw], .028, false, cupidStatueMat, 10)
    for (const hand of [grip, draw]) part(cupid, smoothBall, marble, ...hand, .035, .035, .035, cupidStatueMat)
    const a: Point = [-.308, .271, 0], b: Point = [-.308, .594, 0]
    tube(cupid, 0xc29345, [a, [-.265, .301, 0], [-.293, .367, 0], grip,
      [-.294, .497, 0], [-.27, .556, 0], b], .013, false, goldMat, 10)
    beam(cupid, 0xe8c97e, a, draw, .004, false, goldMat, rod12)
    beam(cupid, 0xe8c97e, draw, b, .004, false, goldMat, rod12)
    beam(cupid, 0xd4a957, draw, [-.366, .43, .005], .008, false, goldMat, rod12)
    part(cupid, emblem, 0xddb667, -.409, .43, 0, .068, .068, .068, goldMat).rotation.z = -PI / 2

    const benchLeg = trackGeo(new RoundedBoxGeometry(.075, .31, .07, 1, .01))
    const seatPlank = trackGeo(new RoundedBoxGeometry(1.353, .063, .126, 2, .014))
    const backPlank = trackGeo(new RoundedBoxGeometry(1.356, .109, .055, 2, .012))
    for (const angle of [-1.47, PI, 1.47]) {
      const seat = frame(park, 2.65 * sin(angle), 0, 2.54 * cos(angle), angle + PI)
      for (const s of [-1, 1]) {
        for (const z of [-.135, .135]) part(seat, benchLeg, IRON, s * .51, .154, z, 1, 1, 1, ironMat)
        beam(seat, IRON, [s * .51, .23, -.12], [s * .51, .737, -.24], .035, false, ironMat, rod12)
      }
      for (let i = 0; i < 3; i++) {
        part(seat, seatPlank, WOOD, 0, .321, (i - 1) * .144, 1, 1, 1, woodMat)
        part(seat, backPlank, i % 2 ? WOOD : 0x794431, 0, .443 + i * .121, -.149 - i * .024,
          1, 1, 1, woodMat).rotation.x = -.19
      }
    }
    for (const s of [-1, 1]) {
      const tree = frame(park, s * 2.273, 0, -1.655)
      part(tree, rod12, WOOD, 0, .54, 0, .116, 1.08, .116, woodMat)
      // 樹冠球縮核至 0.44× 並將頂點色亮度壓深至 0.72× 作為內部立體暗芯，交由葉片卡完整包裹。
      for (const k of [-1, 0, 1]) {
        part(tree, smoothBall, [0x75a443, 0x9abb53, 0x82af45][k + 1],
          k * .37, k ? 1.234 : 1.57, k * .155, .544 * .44, .551 * .44, .514 * .44, foliageMat, .72)
      }
      fence(park, s * 3.328, s < 0 ? .48 : .089, s * 1.45, s < 0 ? 4 : 7)
      fence(park, s * 1.462, -2.688, -s * .43, 6)
      for (let i = 0; i < 7; i++) {
        const x = s * (1.923 + i % 4 * .298), z = 1.564 - Math.floor(i / 4) * .316
        part(park, bud, LEAF, x, .102, z, .252, .137, .204, foliageMat)
        flower(park, x, .047, z, .51 + .071 * (i % 3) + Math.floor(i / 4) * .22, GOLD, .145)
      }
      for (let i = 0; i < 13; i++) {
        if (s < 0 && (i === 8 || i === 9)) continue
        const a = .42 + i * .169
        flower(park, s * 3.126 * sin(a), 0, 2.62 * cos(a), .16 + .078 * (i % 3), i % 2 ? PINK : 0xfff8ed, .086)
      }
    }
    assemble(park)
    const curtain = new Mesh(new CylinderGeometry(.62, .675, .72, 48, 1, true), water)
    curtain.name = 'Cupid Waterfall'
    curtain.position.set(0, .832, -.15)
    curtain.renderOrder = 2
    curtain.userData.noAo = true
    park.add(curtain)
    const trickle = new CylinderGeometry(.055, .036, 1.77, 8, 1, true)
    for (const outlet of drains) {
      const stream = new Mesh(trickle, water)
      stream.position.set(0, -.872, .269).applyMatrix4(outlet.matrixWorld)
      stream.rotation.set(-.14, outlet.rotation.y, 0, 'YXZ')
      stream.renderOrder = 2
      stream.userData.noAo = true
      park.add(stream)
    }
    return park
  }

  const rotor = new Group()
  function buildWindmillAndTower() {
    const hill = new Group()
    hill.name = 'Yellow Windmill'
    island(hill, 3, 4)
    for (const s of [-1, 1]) {
      fence(hill, s * 1.74, 1.78, s * .82, 6)
      fence(hill, s * 1.92, -1.53, -s * .92, 5)
      for (let i = 0; i < 6; i++) {
        const x = s * (.5 + .319 * i), z = Math.sqrt(2.49 ** 2 - x * x)
        part(hill, rock, i % 2 ? STONE : SLATE, x, .068, z, .191, .17 + i % 3 * .062, .21, stoneTrimMat).rotation.y = i
        flower(hill, x - .164 * s, 0, z - .062, .24 + .035 * i, i % 2 ? 0xfffaf0 : PINK, .085)
      }
    }
    const main = frame(hill, .74, 0, -.45)
    wall(main, 1.05, .94, 0, 2.36)
    part(main, disc, WOOD, 0, 2.318, 0, 1.046, .183, 1.046, timberMat)
    cap(main, 2.39, 1.136, .405, YELLOW)
    wall(main, .816, .72, 2.633, 1.794)
    const shutterSill = trackGeo(new RoundedBoxGeometry(.592, .061, .179, 1, .01))
    for (const a of [-.624, .784]) {
      const win = frame(main, .775 * sin(a), 2.914, .775 * cos(a), a)
      // bevelArch 前面 z = -0.130 + 1.04 * 0.197 = 0.0749；暖深背板背面 0.085（淨空 10.1 mm），前面 0.095 不碰百葉。
      part(win, bevelArch, WOOD, 0, 0, -.13, .273, .386, .197, timberMat)
      part(win, arch, 0x5c3820, 0, .044, .085, .213, .321, .01, timberMat)
      part(win, shutterSill, CEDAR, 0, .013, .071, 1, 1, 1, timberMat)
      for (let i = 0; i < 3; i++) {
        part(win, box, 0x99634b, 0, .138 + .099 * i, .117, .419, .053, .028, timberMat).rotation.x = .26
      }
    }
    for (const y of [4.261, 4.53]) part(main, disc, WOOD, 0, y, 0, .881, .148, .881, timberMat)
    part(main, disc, CEDAR, 0, 4.39, 0, .837, .133, .837, timberMat)
    cap(main, 4.607, 1.147, .997, YELLOW)
    // 主塔頂帽尖（y = 5.604）黃銅金頂飾（頂高 5.92 m）與裙邊 12 顆暖金微光串珠。
    part(main, disc, GOLD, 0, 5.608, 0, .135, .046, .135, goldMat)
    part(main, rod12, GOLD, 0, 5.735, 0, .026, .24, .026, goldMat)
    part(main, disc, GOLD, 0, 5.76, 0, .052, .022, .052, goldMat)
    part(main, ironBall, GOLD, 0, 5.865, 0, .055, .055, .055, goldMat)
    for (let i = 0; i < 12; i++) {
      const a = (i + .5) * TAU / 12
      part(main, fineBud, 0xfff0c8, 1.04 * sin(a), 4.558, 1.04 * cos(a), .042, .042, .042, lampGlowMat)
    }
    part(main, disc, WOOD, 0, 4.355, 1.109, .163, 1.047, .163, timberMat).rotation.x = PI / 2
    part(main, disc, HONEY, 0, 4.355, 1.33, .214, .099, .214, timberMat).rotation.x = PI / 2
    part(main, disc, GOLD, 0, 4.355, 1.33, .226, .044, .226, goldMat).rotation.x = PI / 2

    const tower = frame(hill, -1.15, 0, .75, -.25)
    wall(tower, .794, .731, 0, 2.041)
    // 副塔大門各層間距嚴格 >= 8 mm：0.974 -> 0.982 (+8mm)、1.014 -> 1.022 (+8mm)、1.048 -> 1.056 (+8mm)、1.068 -> 1.076 (+8mm)。
    part(tower, arch, 0xe4e3ed, 0, .007, .582, .48, .63, .392, stone)
    part(tower, arch, STONE, 0, .012, .982, .473, .619, .032, stoneTrimMat)
    part(tower, bevelArch, WOOD, 0, .013, 1.023, .364, .539, .024, timberMat)
    part(tower, arch, 0x402c2b, 0, .018, 1.056, .311, .488, .012, timberMat)
    for (let i = -2; i <= 2; i++) {
      const h = .53 + .423 * Math.sqrt(1 - (i * .372) ** 2)
      part(tower, box, i % 2 ? 0x724537 : 0x81513e, i * .113, h / 2, 1.0885, .101, h, .025, timberMat)
    }
    part(tower, ironBall, GOLD, .182, .44, 1.118, .044, .044, .044, goldMat)
    part(tower, disc, WOOD, 0, 2.0875, 0, .851, .311, .851, timberMat)
    cap(tower, 2.238, .984, .648, YELLOW)
    // 副塔帽頂保留鳥巢與白蛋（禁放金頂飾），僅於裙邊下避開老虎窗加 8 顆微光串珠。
    for (let i = 0; i < 8; i++) {
      const a = .58 + i * (TAU - 1.16) / 7
      part(tower, fineBud, 0xfff0c8, .9 * sin(a), 2.192, .9 * cos(a), .036, .036, .036, lampGlowMat)
    }

    const dormer = frame(tower, 0, 1.467, .768)
    // bevelArch 前面 z = -0.236 + 1.04 * 0.53 = 0.3152；暖金窗背背面 0.328（淨空 12.8 mm）。
    part(dormer, bevelArch, WOOD, 0, 0, -.236, .309, .53, .53, timberMat)
    part(dormer, arch, LIGHT, 0, .051, .328, .23, .446, .02, glow)
    part(dormer, archBand, YELLOW, 0, .608, -.187, .384, .49, .594, capMat)
    const dormerBar = trackGeo(new RoundedBoxGeometry(.478, .047, .056, 1, .008))
    const dormerSill = trackGeo(new RoundedBoxGeometry(.713, .11, .544, 1, .014))
    const braceDir = new Vector3(0, -.041 - (-.31), .398 - (-.072))
    const dormerBrace = trackGeo(new RoundedBoxGeometry(.088, braceDir.length(), .088, 1, .01))
    braceDir.normalize()
    part(dormer, dormerBar, CEDAR, 0, .52, .392, 1, 1, 1, timberMat)
    part(dormer, dormerSill, WOOD, 0, -.022, .268, 1, 1, 1, timberMat)
    for (const s of [-1, 1]) {
      part(dormer, dormerBrace, WOOD, s * .22, -.1755, .163, 1, 1, 1, timberMat).quaternion.setFromUnitVectors(up, braceDir)
    }
    const dormerPlanter = trackGeo(new RoundedBoxGeometry(.412, .141, .183, 1, .012))
    const dormerPlanterRim = trackGeo(new RoundedBoxGeometry(.448, .047, .215, 1, .008))
    part(dormer, dormerPlanter, 0xb24b37, 0, .096, .445, 1, 1, 1, plasterMat)
    part(dormer, dormerPlanterRim, 0xe16c4f, 0, .159, .445, 1, 1, 1, plasterMat)
    for (const s of [-1, 0, 1]) flower(dormer, s * .118, .176, .443, .133 + .067 * cos(s * 2), 0xfffbf3, .05)

    // 藤梢沿菇頂的弧度垂過裙邊，草巢略高於帽頂，露出兩顆白蛋。
    for (let i = 0; i < 6; i++) {
      const vine = frame(tower, 0, 0, 0, .542 + i * .168)
      const path: Point[] = [[0, 2.901, .197], [.056, 2.87, .397], [.036, 2.814, .602],
        [-.038, 2.732, .777], [-.078, 2.599, .925], [0, 2.467, .993]]
      for (let j = 0; j < 4 + i % 4; j++) path.push([.051 * sin(j * 1.3), 2.386 - .099 * j, .997 - .025 * j])
      ivy(vine, path, .102)
    }
    const nest = frame(tower, -.096, 2.85, -.047)
    part(nest, ball, 0x94613d, 0, .043, 0, .292, .091, .247, woodMat)
    for (let i = 0; i < 4; i++) {
      part(nest, hoop, i % 2 ? HONEY : 0xae793d, 0, .019 + .036 * i, 0, .224 + i * .026, .211 + i * .018, .312, woodMat)
        .rotation.set(PI / 2 + .116 * sin(i * 3), .087 * cos(i * 2), i)
    }
    for (let i = 0; i < 19; i++) {
      const a = TAU * i / 19
      beam(nest, i % 2 ? HONEY : 0xd4ac62, [.262 * sin(a), .035, .229 * cos(a)],
        [.315 * sin(a + .68), .141, .257 * cos(a + .68)], .012, false, woodMat)
    }
    for (const s of [-1, 1]) {
      part(nest, smoothBall, 0xfffcef, s * .101, .164, .034 * s, .088, .133, .089, plasterMat).rotation.z = -s * .22
    }
    assemble(hill)

    // 只旋轉軸心前方的木臂與帆布，四格布帆在橫桿之間略微鼓起。
    // 全部 rotor 零件皆使用 triplanar: false 材質且 castShadow = false。
    rotor.name = 'Windmill Sails'
    const sail = trackGeo(new PlaneGeometry(.367, .279, 4, 3))
    const verts = sail.attributes.position
    for (let i = 0; i < verts.count; i++) {
      const uv = sail.attributes.uv
      verts.setZ(i, .046 * sin(PI * uv.getX(i)) * sin(PI * uv.getY(i)))
    }
    sail.computeVertexNormals()
    for (let i = 0; i < 4; i++) {
      const arm = frame(rotor, 0, 0, 0)
      arm.rotation.z = PI * i / 2
      part(arm, box, WOOD, 0, .923, i % 2 * .006, .092, 1.845, .098, rotorWoodMat)
      part(arm, box, CEDAR, .386, 1.168, 0, .035, 1.219, .038, rotorWoodMat)
      for (let j = 0; j <= 4; j++) {
        const y = .566 + j * .296
        part(arm, box, WOOD, .204, y, .005, .487, .041, .058, rotorWoodMat)
        if (j < 4) part(arm, sail, j % 2 ? 0xfff1d0 : 0xfff8e6, .206, y + .148, 0, 1, 1, 1, cloth)
      }
    }
    part(rotor, disc, WOOD, 0, 0, .029, .213, .278, .213, rotorWoodMat).rotation.x = PI / 2
    part(rotor, hoop, HONEY, 0, 0, .169, .157, .157, .157, rotorWoodMat)
    part(rotor, ironBall, SLATE, 0, 0, .198, .111, .111, .077, ironMat)
    assemble(rotor)
    rotor.position.set(.74, 4.355, 1.072)
    rotor.rotation.z = PI / 4
    hill.add(rotor)
    return hill
  }

  const belly = trackGeo(lathe([[.936, 0], [1.021, .227], [1.054, .59], [.995, 1.036], [.883, 1.397], [.871, 1.562]], 32))
  function buildSmallMushroomHouse(variant: HouseSpec['variant']) {
    const house = new Group()
    house.name = 'Henesys ' + variant
    const timber = variant === 'halfTimber', yellow = variant === 'yellow', orange = variant === 'orange'
    const radius = timber ? 2 : yellow ? 1.97 : orange ? 1.91 : 1.82
    island(house, radius, 3)
    const home = frame(house, timber ? -.25 : 0, 0, -.116)
    if (timber) {
      part(home, box, 0xecd8b8, 0, 1.01, 0, 1.54, 2.02, 1.38, plasterMat)
      // 實尺寸倒角石基座（凸出灰泥牆 70 mm）；最底橫木上移至 y = 0.285，四角柱自 y = 0.26 起算防共面。
      const mainPlinth = trackGeo(new RoundedBoxGeometry(1.68, .26, 1.52, 1, .016))
      part(home, mainPlinth, 0xded8ce, 0, .13, 0, 1, 1, 1, brick)
      const cornerPost = trackGeo(new RoundedBoxGeometry(.113, 1.828, .113, 1, .014))
      const railWide = trackGeo(new RoundedBoxGeometry(1.456, .116, .102, 1, .012))
      const railSide = trackGeo(new RoundedBoxGeometry(1.296, .116, .102, 1, .012))
      for (let i = 0; i < 4; i++) {
        const side = frame(home, 0, 0, 0, PI * i / 2)
        const w = i % 2 ? .7 : .78, z = i % 2 ? .78 : .7
        part(side, cornerPost, WOOD, w, 1.174, z, 1, 1, 1, timberMat)
        const railGeo = i % 2 ? railSide : railWide
        for (const y of [.285, 1.175, 1.976]) part(side, railGeo, WOOD, 0, y, z, 1, 1, 1, timberMat)
        if (i % 2) {
          for (const s of [-1, 1]) beam(side, WOOD, [-w, s > 0 ? 1.221 : 1.951, z - (s < 0 ? .008 : 0)],
            [w, s > 0 ? 1.951 : 1.221, z - (s < 0 ? .008 : 0)], .039, true, timberMat)
        } else windowAt(side, 0, 1.328, z, 0, .221, i !== 0)
      }
      cap(home, 2.039, 1.355, 1.391, ORANGE, true, shingleRoofMat)
      // 主屋尖頂 y = 3.43 黃銅尖飾（頂高 3.68 m）。
      part(home, disc, GOLD, 0, 3.435, 0, .115, .042, .115, goldMat)
      part(home, rod12, GOLD, 0, 3.535, 0, .022, .185, .022, goldMat)
      part(home, ironBall, GOLD, 0, 3.635, 0, .045, .045, .045, goldMat)
      const shed = frame(home, .746, 0, .036, PI / 2)
      part(shed, box, 0xeacf9f, 0, .515, .475, 1.246, 1.03, .95, plasterMat)
      const shedPlinth = trackGeo(new RoundedBoxGeometry(1.34, .2, 1.04, 1, .014))
      part(shed, shedPlinth, 0xded8ce, 0, .1, .475, 1, 1, 1, brick)
      part(shed, arch, WOOD, 0, .477, .932, .641, .48, .124, timberMat)
      const shedPost = trackGeo(new RoundedBoxGeometry(.102, .746, .125, 1, .012))
      for (const s of [-1, 1]) part(shed, shedPost, WOOD, s * .585, .573, .95, 1, 1, 1, timberMat)
      const shedBeam = trackGeo(new RoundedBoxGeometry(1.324, .103, .991, 1, .012))
      part(shed, shedBeam, WOOD, 0, .9, .49, 1, 1, 1, timberMat)
      part(shed, archBand, ORANGE, 0, .918, -.058, .755, .655, 1.218, shingleRoofMat)
      for (const [i, z] of [.259, .545, .774].entries()) {
        const mushroom = frame(shed, i === 1 ? -.11 : .11, 1.536, z)
        mushroom.rotation.z = (i - 1) * .325
        part(mushroom, rod, CREAM, 0, .064, 0, .042, .14, .042, plasterMat)
        cap(mushroom, .126, .132, .113, i === 1 ? YELLOW : 0xee4931)
      }
      for (let i = 0; i < 4; i++) {
        ivy(shed, Array.from({ length: 8 + i }, (_, j) =>
          [-.78 * sin(.163 * j), .917 + .679 * cos(.163 * j), .104 + i * .128 + .046 * sin(j)]), .08)
      }
    } else {
      if (yellow) wall(home, 1.032, .969, 0, 1.577)
      else part(home, belly, 0xffebc9, 0, 0, 0, 1, 1, 1, plasterMat)
      part(home, disc, WOOD, 0, 1.495, 0, 1.068, .159, 1.068, timberMat)
      const color = yellow ? YELLOW : orange ? ORANGE : 0x4fa3d9
      cap(home, 1.563, 1.436, yellow ? .965 : 1.217, color, orange)
      for (const a of [-1.054, 1.054, PI]) {
        windowAt(home, sin(a), .544, cos(a), a, .238)
      }
      // 3 棟小菇屋門兩側屋簷下迷你暖金吊燈（a = ±0.55, r = 1.18, y = 1.56 brim 底）。
      for (const s of [-1, 1]) {
        const a = s * .55, lx = 1.18 * sin(a), lz = 1.18 * cos(a)
        part(home, rod12, IRON, lx, 1.515, lz, .01, .13, .01, ironMat)
        part(home, cone16, GOLD, lx, 1.44, lz, .066, .048, .066, goldMat)
        part(home, lampGlobe, 0xfff0c8, lx, 1.375, lz, .055, .055, .055, lampGlowMat)
        part(home, ironBall, GOLD, lx, 1.312, lz, .016, .016, .016, goldMat)
      }
      if (variant === 'blue') {
        // 藍菇帽 1 圈 8 顆高低交錯奶油白斑點，沿 dome 曲面斜率貼合並避開門窗。
        for (let i = 0; i < 8; i++) {
          const spot = frame(home, 0, 0, 0, (i + .5) * TAU / 8)
          const high = i % 2 === 1
          part(spot, smoothBall, 0xfcf6e8, 0, high ? 2.488 : 2.098, high ? 1.079 : 1.373,
            high ? .138 : .175, high ? .112 : .135, high ? .04 : .042, capMat).rotation.x = high ? -.981 : -.313
        }
      }
      if (orange) {
        // 兩圈黃斑貼著菇帽斜率轉向，留出正面的小閣樓窗。
        for (let i = 0; i < 13; i++) {
          const spot = frame(home, 0, 0, 0, TAU * i / 13)
          const high = i % 2 === 1
          part(spot, smoothBall, 0xffd461, 0, high ? 2.102 : 1.867, high ? 1.216 : 1.411,
            high ? .144 : .192, high ? .118 : .14, .045, capMat).rotation.x = high ? -.97 : -.274
        }
        windowAt(home, 0, 2.119, .952, 0, .221, false)
        part(home, archBand, ORANGE, 0, 2.358, .276, .294, .346, .791, capMat)
        // 喇叭的紅漆外殼與深色內壁由同一條旋轉剖面形成。
        const bell = trackGeo(lathe([[.062, 0], [.081, .191], [.123, .291], [.232, .398],
          [.239, .431], [.212, .445], [.119, .345], [.055, .21], [0, .21]], 20))
        part(home, box, WOOD, 0, 2.814, 0, 1.215, .117, .264, timberMat)
        for (const s of [-1, 1]) {
          const stand = frame(home, s * .379, 2.839, 0, s * .442)
          part(stand, rod12, IRON, 0, .111, 0, .042, .228, .042, ironMat)
          const horn = frame(stand, 0, .202, -.171)
          horn.rotation.x = PI / 2 - .232
          part(horn, bell, 0xd63534, 0, 0, 0, 1, 1, 1, capMat)
          part(horn, hoop, 0xff896b, 0, .437, 0, .226, .226, .226, capMat).rotation.x = PI / 2
          part(horn, disc, 0x702634, 0, .281, 0, .082, .018, .082, capMat)
          part(horn, ironBall, GOLD, 0, .31, 0, .044, .044, .044, goldMat)
        }
        const mailbox = frame(house, .91, 0, 1.036, .29)
        part(mailbox, rod, WOOD, 0, .265, 0, .049, .53, .049, woodMat)
        part(mailbox, box, CEDAR, 0, .516, 0, .406, .061, .362, woodMat)
        part(mailbox, arch, 0xdb363f, 0, .544, -.16, .162, .137, .32, capMat)
        part(mailbox, box, 0x7a2432, 0, .739, .164, .174, .026, .017, capMat)
        part(mailbox, emblem, 0xffece0, 0, .563, .165, .123, .123, .123, plasterMat)
      }
      if (yellow) {
        const barrel = trackGeo(lathe([[0, 0], [.184, 0], [.224, .124], [.23, .26], [.211, .41], [.19, .481], [0, .481]], 14))
        for (const [x, z] of [[1.208, .332], [1.03, .839]]) {
          part(house, barrel, CEDAR, x, 0, z, 1, 1, 1, woodMat)
          for (const y of [.084, .398]) part(house, disc, IRON, x, y, z, .222, .045, .222, ironMat)
          part(house, disc, HONEY, x, .48, z, .168, .011, .168, woodMat)
        }
        const crate = frame(house, -.992, .224, .821, -.18)
        part(crate, box, CEDAR, 0, 0, 0, .473, .448, .468, woodMat)
        for (let i = 0; i < 4; i++) {
          const face = frame(crate, 0, 0, 0, PI * i / 2)
          for (const s of [-1, 1]) part(face, box, HONEY, 0, s * (.191 - i % 2 * .005), .238, .484, .044, .045, woodMat)
          beam(face, HONEY, [-.204, -.169, .246], [.205, .169, .246], .024, true, woodMat)
        }
      }
    }

    // 圓拱門簷下的暖金吊燈、倒角木門框、黃銅圓鎖盤把手和門前墊石（各層淨空 >= 8 mm）。
    const door = frame(home, 0, 0, timber ? .74 : 1.062)
    part(door, bevelArch, WOOD, 0, .012, -.268, .386, .556, .321, timberMat)
    part(door, arch, CEDAR, 0, .024, .074, .316, .491, .026, timberMat)
    part(door, arch, LIGHT, 0, .532, .108, .207, .173, .02, glow)
    const doorRail = trackGeo(new RoundedBoxGeometry(.435, .041, .036, 1, .008))
    part(door, doorRail, WOOD, 0, .615, .132, 1, 1, 1, timberMat)
    part(door, disc, GOLD, .231, .379, .11, .056, .012, .056, goldMat).rotation.x = PI / 2
    part(door, ironBall, GOLD, .231, .379, .136, .045, .045, .045, goldMat)
    part(door, disc, 0xc4c0b7, 0, .032, .254, .523, .064, .303, stoneTrimMat)
    const trim = yellow ? YELLOW : variant === 'blue' ? 0x4fa3d9 : ORANGE
    part(door, archBand, trim, 0, .811, -.287, .595, .519, .823, timber ? shingleRoofMat : capMat)
    part(door, archBand, LIGHT, 0, .811, .532, .498, .439, .018, glow)
    // 入口迷你暖金吊燈（連至門簷拱底 y = 1.24）。
    part(door, rod12, IRON, 0, 1.22, .281, .012, .08, .012, ironMat)
    part(door, cone16, GOLD, 0, 1.168, .281, .095, .068, .095, goldMat)
    part(door, lampGlobe, 0xfff0c8, 0, 1.076, .281, .082, .082, .082, lampGlowMat)
    part(door, ironBall, GOLD, 0, .982, .281, .024, .024, .024, goldMat)
    for (const s of [-1, 1]) {
      part(door, fineBud, s < 0 ? LEAF : LIME, s * .57, .045, .18, .13, .065, .11, foliageMat)
      flower(door, s * .62, .02, .22, .17, s < 0 ? PINK : 0xffd461, .068)
      if (yellow) {
        part(door, rod, CEDAR, s * .526, .781, .129, .072, .79, .072, timberMat).rotation.x = PI / 2
        part(door, disc, HONEY, s * .526, .781, .534, .053, .026, .053, timberMat).rotation.x = PI / 2
        part(door, rod, WOOD, s * .526, .37, .357, .062, .74, .062, timberMat)
      }
      for (let i = 0; i < 4; i++) {
        const a = s * (1.56 + .178 * i)
        flower(house, 1.447 * sin(a), 0, 1.447 * cos(a), .189 + .088 * sin(i), i % 2 ? PINK : 0xfff8ef, .077)
      }
    }
    assemble(house)
    return house
  }

  function place(group: Group, { x, y, z, yaw = 0, scale = 1 }: Placement) {
    group.position.set(x, y, z)
    group.rotation.y = yaw
    group.scale.setScalar(scale)
    root.add(group)
  }

  place(buildCupidPark(), opts.park)
  place(buildWindmillAndTower(), opts.windmill)
  const houses = new Map<HouseSpec['variant'], Group>()
  for (const spec of opts.houses) {
    const house = houses.get(spec.variant)?.clone() ?? buildSmallMushroomHouse(spec.variant)
    houses.set(spec.variant, house)
    place(house, spec)
  }
  // 所有幾何原型皆已烘焙入合批 Mesh，立即釋放原型幾何避免記憶體殘留。
  for (const geo of tempGeos) geo.dispose()
  tempGeos.length = 0

  const rainbow = buildRainbow(opts.rainbow)
  root.add(rainbow)

  const noCastMats = new Set<Material>([grassTopMat, poolWaterMat, water, rainbow.material, glow, lampGlowMat, letters])
  const noReceiveMats = new Set<Material>([water, rainbow.material, glow, lampGlowMat])
  const noAoMats = new Set<Material>([poolWaterMat, water, rainbow.material])
  const isUnderRotor = (node: Object3D) => {
    for (let cur: Object3D | null = node; cur; cur = cur.parent) {
      if (cur === rotor) return true
    }
    return false
  }

  root.traverse((node: Object3D) => {
    if (node instanceof Mesh) {
      const mat = node.material as Material
      const inRotor = isUnderRotor(node)
      node.castShadow = !inRotor && !noCastMats.has(mat)
      node.receiveShadow = !noReceiveMats.has(mat)
      if (noAoMats.has(mat)) node.userData.noAo = true
      resources.add(node.geometry)
      if (!pbrOwned.has(mat)) resources.add(mat)
    }
  })
  parent.add(root)
  let lastTime = 0, rainbowAlpha = -1
  return {
    update(t: number, storm: number, gust: number, night: boolean, dusk: number, dread: number,
      overcast: number, fogColor: Color, fogNear: number, fogFar: number, paused: boolean) {
      const dt = paused ? 0 : t - lastTime
      lastTime = t
      rotor.rotation.z += dt * (.28 + gust * .08)
      glow.color.setScalar(night ? 1.56 : 1.30)
      lampGlowMat.emissiveIntensity = MathUtils.lerp(1.45, 1.85, Math.max(Number(night), dusk)) * (1 - .5 * dread)
      const u = water.uniforms
      u.time.value += dt
      u.light.value = 1 - .32 * Math.max(Number(night), dusk) - .45 * dread
      u.fogColor.value.copy(fogColor)
      u.fogNear.value = fogNear
      u.fogFar.value = fogFar
      const daylight = night ? 0 : MathUtils.clamp(1 - dusk, 0, 1)
      const alpha = .28 * daylight * (1 - overcast * .85) * (1 - dread)
      // 天空的彩虹只隨能見度收起，晴天不受地面景物的截霧距離限制；日夜與天氣切換時平滑漸淡。
      const target = alpha * (1 - storm) * MathUtils.smoothstep(fogFar, 24, 33)
      rainbowAlpha = paused || rainbowAlpha < 0 ? target
        : rainbowAlpha + (target - rainbowAlpha) * Math.min(1, Math.max(0, dt) * 1.8)
      rainbow.material.uniforms.opacity.value = rainbowAlpha
      rainbow.visible = rainbowAlpha > .002
    },
    dispose() {
      root.removeFromParent()
      for (const item of resources) item.dispose()
      resources.clear()
      pbrOwned.clear()
      root.clear()
    },
  }
}
