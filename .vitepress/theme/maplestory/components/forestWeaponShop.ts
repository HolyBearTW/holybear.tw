import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry,
  DodecahedronGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, LatheGeometry,
  Matrix3, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry,
  Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
  type Material, type Object3D, type Side, type Texture
} from 'three'

export type Placement = { x: number; y: number; z: number; yaw?: number; scale?: number }
type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }
type PbrKind =
  | 'stone-carved' | 'stone-cobble' | 'plaster-cream' | 'wood-plank'
  | 'wood-bark' | 'mushroom-cap' | 'meadow-grass' | 'fabric-woven'
  | 'roof-shingle' | 'cottage-brick' | 'timber-carved' | null
type PbrMatOpts = {
  kind?: PbrKind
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
  map?: Texture | null
  emissive?: number
  emissiveIntensity?: number
  subsurface?: number
}

function createFallbackStandard(opts: PbrMatOpts): MeshStandardMaterial {
  const params: Record<string, unknown> = {}
  if (opts.color !== undefined) params.color = opts.color
  if (opts.roughness !== undefined) params.roughness = opts.roughness
  if (opts.metalness !== undefined) params.metalness = opts.metalness
  if (opts.envMapIntensity !== undefined) params.envMapIntensity = opts.envMapIntensity
  if (opts.flatShading !== undefined) params.flatShading = opts.flatShading
  if (opts.vertexColors !== undefined) params.vertexColors = opts.vertexColors
  if (opts.side !== undefined) params.side = opts.side
  if (opts.transparent !== undefined) params.transparent = opts.transparent
  if (opts.opacity !== undefined) params.opacity = opts.opacity
  if (opts.alphaTest !== undefined) params.alphaTest = opts.alphaTest
  if (opts.depthWrite !== undefined) params.depthWrite = opts.depthWrite
  if (opts.map !== undefined) params.map = opts.map
  if (opts.emissive !== undefined) params.emissive = opts.emissive
  if (opts.emissiveIntensity !== undefined) params.emissiveIntensity = opts.emissiveIntensity
  return new MeshStandardMaterial(params)
}

const PI = Math.PI, TAU = 2 * PI
const BARK = 0x563428, CEDAR = 0x995b39, HONEY = 0xc58956, ROPE = 0xb47c4e
const BRASS = 0xe6b761, IRON = 0x3a3c46, WHITE = 0xffffff
const noise = (i: number) => Math.abs(Math.sin(i * 71.173 + 3.1) * 43758.5453) % 1

function canvas2d(height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = height
  return canvas.getContext('2d')!
}

// 三面招牌和一塊素木共用圖集。圖案留白邊，縮小後仍辨得出劍和盾。
function timber() {
  const ctx = canvas2d(512)
  ctx.fillStyle = '#dfa978'
  ctx.fillRect(0, 0, 256, 512)
  for (let i = 0; i < 195; i++) {
    const y = noise(i) * 512
    ctx.strokeStyle = i % 3 ? 'rgba(97,44,27,.24)' : 'rgba(255,226,172,.38)'
    ctx.lineWidth = 1 + 3 * noise(i + 19)
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(96, y - 18 * noise(i + 10), 165, y + 14 * noise(i), 256, y - 7)
    ctx.stroke()
  }
  ctx.lineJoin = 'round'
  const sword = new Path2D('M0 -49 L16 -26 L12 12 H24 V23 H6 V39 H10 V47 H-10 V39 H-6 V23 H-24 V12 H-12 L-16 -26 Z')
  const shield = new Path2D('M0 -42 L41 -27 Q42 26 0 45 Q-42 26 -41 -27 Z')
  const star = new Path2D('M0 -20 L5 -5 L18 0 L5 5 L0 20 L-5 5 L-18 0 L-5 -5 Z')
  for (let i = 0; i < 3; i++) {
    ctx.save()
    ctx.translate(128, 64 + 128 * i)
    for (const y of [-25, 20]) {
      ctx.fillStyle = '#784530'
      ctx.fillRect(-128, y, 256, 4)
      ctx.fillStyle = '#e5b17e'
      ctx.fillRect(-128, y + 4, 256, 2)
    }
    ctx.shadowColor = '#432916'
    ctx.shadowBlur = 5
    ctx.shadowOffsetY = 5
    if (i === 2) {
      ctx.strokeStyle = ctx.fillStyle = '#593321'
      ctx.lineWidth = 7
      ctx.beginPath()
      ctx.arc(0, 0, 48, 0, TAU)
      ctx.stroke()
      ctx.scale(.72, .82)
      ctx.fill(sword)
    } else {
      if (i === 0) ctx.rotate(.51)
      const icon = i ? shield : sword
      ctx.lineWidth = 10
      ctx.strokeStyle = '#fff5d9'
      ctx.stroke(icon)
      ctx.shadowColor = 'transparent'
      ctx.fillStyle = '#386442'
      ctx.fill(icon)
      ctx.fillStyle = '#fff5d9'
      if (i === 0) ctx.translate(0, -15)
      ctx.fill(star)
    }
    ctx.restore()
  }
  const map = new CanvasTexture(ctx.canvas)
  map.colorSpace = SRGBColorSpace
  return map
}

function solid(points: number[][], depth: number, bevel = .01) {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)))
  return new ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 })
}

function arch(radius: number, spring: number, depth: number) {
  const shape = new Shape()
  shape.moveTo(-radius, 0)
  shape.lineTo(-radius, spring)
  shape.absarc(0, spring, radius, PI, 0, true)
  shape.lineTo(radius, 0)
  return new ExtrudeGeometry(shape, { depth, curveSegments: 9, bevelEnabled: false })
}

function tube(points: number[][], radius: number, segments: number, loop = false) {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)), loop)
  return new TubeGeometry(curve, segments, radius, 6, loop)
}

function frame(parent: Group, x: number, y: number, z: number) {
  const group = new Group()
  group.position.set(x, y, z)
  parent.add(group)
  return group
}

/** 局部草面為 y = 0，沿 +z 看出去。所有貼圖都在建屋時才建立。 */
export function addWeaponShop(parent: Object3D, place: Placement, pbr?: PbrLike): {
  update(t: number, paused: boolean): void
  dispose(): void
} {
  const shop = new Group()
  shop.name = 'Weapon & Armor Shop'
  const woodMap = timber()
  const resources = new Set<BufferGeometry | Material | CanvasTexture>([woodMap])
  const makeMat = (opts: PbrMatOpts): MeshStandardMaterial => {
    if (pbr) return pbr.create(opts)
    const mat = createFallbackStandard(opts)
    resources.add(mat)
    return mat
  }

  const metalMat = makeMat({
    kind: null, vertexColors: true, roughness: 0.26, metalness: 0.80, envMapIntensity: 1.05, triplanar: false
  })
  const stoneTrimMat = makeMat({
    kind: 'stone-carved', vertexColors: true, roughness: 0.80, metalness: 0.0,
    normalScale: 0.38, tileScale: 0.90, albedoStrength: 0.28, envMapIntensity: 0.70, triplanar: true
  })
  const plasterMat = makeMat({
    kind: 'plaster-cream', vertexColors: true, roughness: 0.84, metalness: 0.0,
    normalScale: 0.28, tileScale: 0.60, albedoStrength: 0.18, envMapIntensity: 0.68, triplanar: true
  })
  const capMat = makeMat({
    kind: 'mushroom-cap', vertexColors: true, roughness: 0.50, metalness: 0.0,
    normalScale: 0.26, tileScale: 0.50, albedoStrength: 0.18, envMapIntensity: 0.95, subsurface: 0.14, triplanar: true
  })
  const woodRawMat = makeMat({
    kind: 'wood-bark', vertexColors: true, roughness: 0.84, metalness: 0.0,
    normalScale: 0.44, tileScale: 0.80, albedoStrength: 0.24, envMapIntensity: 0.60, triplanar: true
  })
  const timberMat = makeMat({
    kind: 'timber-carved', vertexColors: true, roughness: 0.74, metalness: 0.0,
    normalScale: 0.68, tileScale: 1.05, albedoStrength: 0.56, envMapIntensity: 0.62, triplanar: true
  })
  const signWoodMat = makeMat({
    kind: 'timber-carved', vertexColors: true, roughness: 0.74, metalness: 0.0,
    normalScale: 0.68, tileScale: 1.05, albedoStrength: 0.56, envMapIntensity: 0.62, triplanar: false
  })
  const foliageMat = makeMat({
    kind: 'meadow-grass', vertexColors: true, roughness: 0.86, metalness: 0.0,
    normalScale: 0.32, tileScale: 0.80, albedoStrength: 0.20, envMapIntensity: 0.55, triplanar: true
  })
  const stone = makeMat({
    kind: 'cottage-brick', vertexColors: true, roughness: 0.84, metalness: 0.0,
    normalScale: 0.78, tileScale: 0.95, albedoStrength: 0.64, envMapIntensity: 0.64, triplanar: true
  })
  const wood = makeMat({
    kind: 'wood-plank', map: woodMap, vertexColors: true, roughness: 0.72, metalness: 0.0,
    normalScale: 0.24, envMapIntensity: 0.66, normalOnly: true, albedoStrength: 0, triplanar: true
  })
  const signFaceMat = makeMat({
    kind: 'wood-plank', map: woodMap, vertexColors: true, roughness: 0.72, metalness: 0.0,
    normalScale: 0.24, envMapIntensity: 0.66, normalOnly: true, albedoStrength: 0, triplanar: false
  })
  const light = new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  light.color.setScalar(1.30)
  const fire = new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  fire.color.setScalar(1.38 * .93)
  const fireHaloMat = new MeshBasicMaterial({
    color: 0xff5a22, transparent: true, opacity: 0.26,
    depthWrite: false, blending: AdditiveBlending, toneMapped: false
  })
  resources.add(light)
  resources.add(fire)
  resources.add(fireHaloMat)

  // 先在各自的局部座標組裝，再依材質合併。吊牌單獨合併以保留懸吊點。
  const sources = new Set<BufferGeometry>()
  const parts = new Map<Material, { node: Group; shape: BufferGeometry; tint: Color }[]>()
  function put(base: Group, shape: BufferGeometry, color: number, x = 0, y = 0, z = 0,
    w = 1, h = 1, d = 1, material: Material = woodRawMat) {
    const node = frame(base, x, y, z)
    node.scale.set(w, h, d)
    sources.add(shape)
    if (!parts.has(material)) parts.set(material, [])
    parts.get(material)!.push({ node, shape, tint: new Color(color) })
    return node
  }

  function assemble(base: Group, isDynamic = false) {
    base.updateMatrixWorld(true)
    base.clear()
    const v = new Vector3(), normalMatrix = new Matrix3()
    for (const [material, items] of parts) {
      const positions: number[] = [], normals: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = []
      const needUv = material === wood || material === signFaceMat || material === signWoodMat
      for (const { node, shape, tint } of items) {
        const start = positions.length / 3
        const a = shape.attributes
        normalMatrix.getNormalMatrix(node.matrixWorld)
        for (let i = 0; i < a.position.count; i++) {
          v.fromBufferAttribute(a.position, i).applyMatrix4(node.matrixWorld)
          positions.push(v.x, v.y, v.z)
          v.fromBufferAttribute(a.normal, i).applyNormalMatrix(normalMatrix)
          normals.push(v.x, v.y, v.z)
          if (a.color) colors.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i))
          else colors.push(tint.r, tint.g, tint.b)
          if (needUv && a.uv) uv.push(a.uv.getX(i), a.uv.getY(i))
        }
        const index = shape.index
        for (let i = 0; i < (index ? index.count : a.position.count); i++) indices.push(start + (index ? index.getX(i) : i))
      }
      const geometry = new BufferGeometry()
      geometry.setIndex(indices)
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
      geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
      geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
      if (uv.length) geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
      resources.add(geometry)
      const mesh = new Mesh(geometry, material)
      const isHalo = material === fireHaloMat
      const isEmissive = material === light || material === fire || isHalo
      if (isEmissive) {
        mesh.castShadow = false
        mesh.receiveShadow = false
        mesh.userData.noShadow = true
        if (isHalo) mesh.userData.noAo = true
      } else if (isDynamic || material === foliageMat) {
        mesh.castShadow = false
        mesh.receiveShadow = true
        mesh.userData.noShadow = true
      } else {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
      base.add(mesh)
    }
    parts.clear()
  }

  const box = new BoxGeometry(), rock = new DodecahedronGeometry(1), bud = new IcosahedronGeometry(1)
  const ball = new SphereGeometry(1, 9, 6), smoothBall = new SphereGeometry(1, 14, 10)
  const log = new CylinderGeometry(1, 1, 1, 10), lanternCap = new CylinderGeometry(.18, 1, 1, 14)
  sources.add(smoothBall)
  sources.add(lanternCap)
  const plank = new BoxGeometry()
  const grain = plank.attributes.uv
  for (let i = 0; i < grain.count; i++) grain.setXY(i, .02 + grain.getX(i) * .96, .02 + grain.getY(i) * .21)

  function beam(base: Group, a: number[], b: number[], r: number, color: number, material: Material = woodRawMat) {
    const from = new Vector3(...a), to = new Vector3(...b)
    const mid = from.clone().lerp(to, .5)
    const node = put(base, log, color, mid.x, mid.y, mid.z, r, from.distanceTo(to), r, material)
    node.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.sub(from).normalize())
  }

  // 托樑、深樁和四面交叉斜撐。
  for (let i = 0; i < 4; i++) {
    const pier = frame(shop, 0, 0, 0)
    pier.rotation.y = PI * (.25 + i * .5)
    if (i < 2) put(pier, box, BARK, 0, -.94 - i * .006, 0, .36, .33, 4.85, timberMat)
    put(pier, log, 0x71432d, 0, -9.48, 1.87, .18, 17.04, .18, woodRawMat)
    for (const y of [-1.23, -3.82]) put(pier, log, IRON, 0, y, 1.87, .197, .105, .197, metalMat)
    for (const end of [0, 1]) beam(pier, [0, -1.4 - end * 2.25, 1.87], [1.87, -3.65 + end * 2.25, 0], .082, CEDAR, woodRawMat)
  }
  put(shop, new CylinderGeometry(2.71, 2.55, .78, 56), 0xe8e4dc, 0, -.47, 0, 1, 1, 1, stone)
  put(shop, new CylinderGeometry(2.73, 2.71, .13, 56), 0x487340, 0, -.086, 0, 1, 1, 1, foliageMat)
  put(shop, new CylinderGeometry(2.71, 2.75, .075, 56), 0x91b95b, 0, -.0375, 0, 1, 1, 1, foliageMat)
  for (let i = 0; i < 54; i++) {
    const a = i * TAU / 54
    const edge = frame(shop, 2.66 * Math.sin(a), 0, 2.66 * Math.cos(a))
    edge.rotation.y = a
    put(edge, rock, i % 3 ? 0x77a54b : 0x689d47, 0, -.078, 0, .23, .073 + .09 * noise(i), .11, foliageMat)
    if (i % 4 === 2 || i % 7 === 3) {
      put(edge, rock, i % 2 ? 0xb3aba0 : 0x777777, 0, .028, -.092, .09 + .1 * noise(i), .108, .14, stoneTrimMat)
    }
    if (i % 7 === 1) {
      const length = .62 + .74 * noise(i + 27)
      put(edge, tube([[0, -.03, -.1], [0, -.11, .105], [.05, -.4, .09], [-.05, -length, .04]], .019, 9), 0x487637, 0, 0, 0, 1, 1, 1, foliageMat)
      for (let j = 1; j <= 9; j++) {
        const f = j / 10, side = j % 2 ? -1 : 1
        const leaf = put(edge, bud, j % 3 ? 0x579944 : 0x85bc51,
          .05 * Math.sin(f * 4.8) + side * .05, -.11 - f * (length - .11), .12 - .075 * f, .066, .115 - .04 * f, .032, foliageMat)
        leaf.rotation.z = side * .68
      }
    }
  }

  // 草地留出大門前的踏石小徑。
  for (let i = 0; i < 3; i++) put(shop, rock, 0xc7b69d, .07 * (i % 2), .01, 1.78 + i * .33, .43 - i * .055, .046, .2, stoneTrimMat)
  for (let i = 0; i < 52; i++) {
    const a = .28 + noise(i + 190) * (TAU - .56), r = 2.28 + .31 * noise(i + 107)
    const x = r * Math.sin(a), z = r * Math.cos(a), h = .065 + .08 * noise(i)
    put(shop, bud, 0x679346, x, h * .48, z, .036, h * .65, .039, foliageMat)
    if (i % 3 === 0) continue
    for (let k = 0; k < 5; k++) {
      const t = TAU * k / 5
      put(shop, bud, i % 4 ? 0xfff9e8 : 0xffc6d5, x + .035 * Math.sin(t), h, z + .035 * Math.cos(t), .032, .024, .035, foliageMat)
    }
    put(shop, bud, 0xf8bd49, x, h + .011, z, .026, .024, .026, foliageMat)
  }
  const crate = frame(shop, -1.54, .197, 1.68)
  crate.rotation.y = -.34
  put(crate, plank, 0xb38b74, 0, 0, 0, .4, .39, .4, wood)
  for (const side of [-1, 1]) {
    put(crate, box, HONEY, 0, side * .171, 0, .44, .058, .44, woodRawMat)
    put(crate, box, CEDAR, side * .176, 0, .21, .057, .32, .05, woodRawMat)
  }
  put(crate, box, HONEY, 0, 0, .226, .42, .058, .041, woodRawMat).rotation.z = .79
  const barrel = frame(shop, 2.23, 0, -.44)
  put(barrel, new LatheGeometry([[.23, 0], [.26, .26], [.23, .53], [0, .53]].map(([r, y]) => new Vector2(r, y)), 12), CEDAR, 0, 0, 0, 1, 1, 1, woodRawMat)
  for (const y of [.09, .435]) put(barrel, log, IRON, 0, y, 0, .256, .055, .256, metalMat)

  // 蘑菇屋身和厚捲傘緣。剖面各點的色碼先轉線性 RGB，再由頂點插值。
  const stem = [[1.38, 0], [1.46, .12], [1.5, .48], [1.49, .74], [1.4, 1.16], [1.22, 1.54], [1.18, 1.76]]
  put(shop, new LatheGeometry(stem.map(([r, y]) => new Vector2(r, y)), 40), 0xf2e8d2, 0, 0, 0, 1, 1, 1, plasterMat)
  const cap = [
    [0, 1.77, 0x9d6041], [1.19, 1.7, 0xb67a50], [1.74, 1.63, 0xe4b884],
    [1.88, 1.62, 0xffdfa8], [1.97, 1.66, 0xffcb89], [2.035, 1.75, 0xff9b53],
    [2.05, 1.89, 0xf27d3b], [2.01, 2.04, 0xf37833], [1.9, 2.21, 0xf2702c],
    [1.72, 2.38, 0xe76029], [1.51, 2.5, 0xdd5426], [1.21, 2.61, 0xeb632d],
    [.99, 2.73, 0xeb642d], [.79, 2.89, 0xe85f29], [.55, 3, 0xd95628],
    [.25, 3.045, 0xd95628], [0, 3.05, 0xd95628]
  ]
  const ripple = (a: number) => .074 * Math.cos(2 * a) + .036 * Math.sin(3 * a)
  for (const small of [false, true]) {
    const profile = small ? [
      [0, 1.45, 0xbc7646], [.55, 1.425, 0xeab579], [.635, 1.418, 0xffdfa8],
      [.7, 1.45, 0xffac64], [.71, 1.52, 0xf27d3b], [.65, 1.67, 0xf47d36],
      [.51, 1.79, 0xec6a2d], [.285, 1.88, 0xe9622a], [0, 1.91, 0xd95628]
    ] : cap
    const segments = small ? 28 : 48
    const dome = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments)
    const pos = dome.attributes.position, colors: number[] = []
    const palette = profile.map(([, , hex]) => new Color(hex))
    for (let i = 0; i < pos.count; i++) {
      const k = i % profile.length
      if (!small) pos.setY(i, pos.getY(i) + ripple(TAU * Math.floor(i / profile.length) / segments) * profile[k][0] / 2)
      colors.push(palette[k].r, palette[k].g, palette[k].b)
    }
    dome.setAttribute('color', new Float32BufferAttribute(colors, 3))
    put(shop, dome, WHITE, 0, 0, small ? 1.61 : 0, 1, 1, small ? .9 : 1, capMat)
    const [r, y] = profile[small ? 2 : 3]
    const rim = Array.from({ length: segments }, (_, i) => {
      const a = TAU * i / segments
      return [r * Math.sin(a), y + (small ? 0 : ripple(a) * r / 2), r * Math.cos(a)]
    })
    put(shop, tube(rim, .014, segments, true), 0xffdfa8, 0, 0, small ? 1.61 : 0, 1, 1, small ? .9 : 1, light)
  }
  for (let i = 0; i < 48; i++) {
    const a = TAU * i / 48, h = ripple(a)
    const rib = frame(shop, 0, 0, 0)
    rib.rotation.y = a
    put(rib, ball, 0xf3d3a0, 0, 1.638 + .76 * h, 1.523, .049, .056, .337, plasterMat).rotation.x = .117 - h / 2
  }
  // 帽腰的雙股麻繩順著傘帽高低交織。
  for (const side of [-1, 1]) {
    const strand = Array.from({ length: 240 }, (_, i) => {
      const a = TAU * i / 240, r = 1.577 + side * .033 * Math.sin(40 * a)
      return [r * Math.sin(a), 2.485 + ripple(a) * .79 + side * .033 * Math.cos(40 * a), r * Math.cos(a)]
    })
    put(shop, tube(strand, .038, 240, true), side === 1 ? 0x915835 : 0x71442c, 0, 0, 0, 1, 1, 1, woodRawMat)
  }

  // 直木圓拱門、盾形窗與菇簷下的半球燈。
  put(shop, arch(.505, .905, .32), BARK, 0, 0, 1.235, 1, 1, 1, timberMat)
  put(shop, arch(.397, .901, .035), 0x3f271e, 0, .018, 1.535, 1, 1, 1, woodRawMat)
  for (let i = -3; i <= 3; i++) {
    const x = i * .11
    const height = .88 + Math.sqrt(.39 ** 2 - x ** 2)
    put(shop, plank, i % 2 ? 0xad8065 : 0x986951, x, .02 + height / 2, 1.581, height, .106, .03, wood).rotation.z = PI / 2
  }
  put(shop, new TorusGeometry(.41, .036, 7, 24, PI), CEDAR, 0, .901, 1.595, 1, 1, 1, timberMat)
  for (const side of [-1, 1]) {
    put(shop, log, CEDAR, side * .41, .45, 1.595, .036, .901, .036, timberMat)
    for (const y of [.18, 1.04]) put(shop, ball, BRASS, side * .34, y, 1.6, .026, .026, .021, metalMat)
  }
  const shield = [[0, .55], [.49, .39], [.46, -.095], [.34, -.34], [0, -.61], [-.34, -.34], [-.46, -.095], [-.49, .39]]
  const pane = solid(shield, .06, .025)
  put(shop, pane, BRASS, 0, .875, 1.609, .36, .345, .4, metalMat)
  put(shop, pane, 0xffe79c, 0, .875, 1.638, .304, .293, .22, light)
  put(shop, ball, BRASS, -.2, .536, 1.628, .056, .056, .055, metalMat)
  beam(shop, [-.2, .536, 1.666], [-.356, .536, 1.666], .019, BRASS, metalMat)
  put(shop, log, BRASS, 0, 1.43, 1.94, .14, .043, .14, metalMat)
  put(shop, new SphereGeometry(.12, 16, 6, 0, TAU, PI / 2, PI / 2), 0xffe9ad, 0, 1.411, 1.94, 1, .69, 1, light)

  // 寬刃正反面都有中脊，兩側磨面用不同銀色，遠處仍有明暗分界。
  const blade = new BufferGeometry()
  const facets: number[] = [], silver: number[] = []
  const rim = [[-.5, 0], [0, .17], [.5, 0], [0, -.17], [-.5, 0]]
  for (let i = 0; i < 4; i++) {
    const [x, z] = rim[i], [u, v] = rim[i + 1]
    facets.push(x, 0, z, u, 0, v, u, .78, v, x, 0, z, u, .78, v, x, .78, z, x, .78, z, u, .78, v, 0, 1, 0)
    const tint = new Color(i % 2 ? 0xfffcf0 : 0xb5c7d7)
    for (let k = 0; k < 9; k++) silver.push(tint.r, tint.g, tint.b)
  }
  blade.setAttribute('position', new Float32BufferAttribute(facets, 3))
  blade.setAttribute('color', new Float32BufferAttribute(silver, 3))
  blade.computeVertexNormals()

  // 盾牌向後斜靠菇帽。盾緣、斧刃、劍身和前方的綁繩依序錯開。
  const crest = frame(shop, -.04, 3.035, 1.235)
  crest.rotation.set(-.37, 0, -.09)
  put(crest, solid(shield, .155, .045), BARK, 0, 0, -.15, 1.21, 1.08, 1, timberMat)
  put(crest, pane, HONEY, 0, 0, .018, 1.12, 1.015, .55, timberMat)
  const face = solid(shield, .042, .012)
  const faceUV = face.attributes.uv, p = face.attributes.position
  for (let i = 0; i < faceUV.count; i++) faceUV.setXY(i, .51 + p.getY(i) * .77, .126 + p.getX(i) * .22)
  put(crest, face, 0xb88b73, 0, 0, .058, 1.07, .955, 1, wood)
  for (const side of [-1, 1]) {
    for (const y of [.305, -.13]) put(crest, ball, BRASS, side * .4, y, .112, .035, .035, .025, metalMat)
  }
  const axe = frame(crest, 0, 0, .174)
  axe.rotation.z = .7
  put(axe, log, CEDAR, 0, .047, 0, .072, 2.01, .072, woodRawMat)
  for (const y of [-.927, .901]) put(axe, log, IRON, 0, y, 0, .086, .088, .086, metalMat)
  put(axe, log, HONEY, 0, -.982, 0, .079, .025, .079, woodRawMat)
  const head = [[.164, .948], [.18, .726], [-.045, .72], [-.214, .611], [-.356, .415],
    [-.465, .562], [-.521, .776], [-.493, .992], [-.401, 1.126], [-.22, .985]]
  put(axe, solid(head, .126, .022), 0x555968, 0, 0, -.061, 1, 1, 1, metalMat)
  put(axe, solid([...head.slice(4, 9), [-.405, .965], [-.43, .765], [-.398, .591]], .174), 0xa7b4bd, 0, 0, -.087, 1, 1, 1, metalMat)
  put(axe, ball, IRON, .016, .832, .084, .046, .046, .024, metalMat)
  const sword = frame(crest, 0, 0, .31)
  sword.rotation.z = -.58
  put(sword, blade, WHITE, 0, -.42, 0, .302, 1.86, .302, metalMat)
  put(sword, plank, 0x946047, 0, -.699, 0, .557, .13, .125, wood).rotation.z = PI / 2
  put(sword, box, BARK, 0, -.443, 0, .58, .116, .168, woodRawMat)
  for (const x of [-.264, .264]) put(sword, box, BRASS, x, -.443, 0, .068, .142, .18, metalMat)
  put(sword, log, BRASS, 0, -.977, 0, .101, .094, .101, metalMat)
  for (const angle of [-.75, .83]) {
    const wrap = frame(crest, 0, 0, .209)
    wrap.rotation.z = angle
    const knot = new TorusGeometry(angle > 0 ? .291 : .251, .026, 6, 20).rotateX(PI / 2)
    for (let i = -1; i <= 1; i++) {
      put(wrap, knot, i === 0 ? 0x9a5e39 : ROPE, 0, i * .05, 0, 1.05, 1, .88, woodRawMat)
    }
  }

  // 右側拱爐與鐵砧。
  const forge = frame(shop, 1.844, 0, .382)
  forge.rotation.y = .21
  put(forge, arch(.552, .455, 1.16), 0xf2dec8, 0, 0, -.58, 1, 1, 1, stone)
  put(forge, box, 0x77716b, 0, .062, .018, 1.19, .124, 1.32, stoneTrimMat)
  put(forge, arch(.425, .334, .051), 0x3d2e30, 0, .107, .571, 1, 1, 1, stoneTrimMat)
  put(forge, arch(.336, .294, .008), 0xe8481c, 0, .146, .625, 1, 1, 1, fire)
  const flameColors = [0xffaa33, 0xffdc73, 0xffaa33]
  for (const [i, x] of [-.166, 0, .166].entries()) {
    put(forge, smoothBall, flameColors[i], x, .317, .642, .108, x ? .192 : .286, .014, fire).rotation.z = .17
  }
  const embers: readonly [number, number, number, number, number, number][] = [
    [-.195, .072, .042, .016, 0xe83f18, .22],
    [.015, .084, .048, .016, 0xff5a1f, -.14],
    [.205, .068, .040, .015, 0xe83f18, .31]
  ]
  for (const [x, w, h, d, color, rz] of embers) {
    put(forge, rock, color, x, .165, .638, w, h, d, fire).rotation.z = rz
  }
  put(forge, smoothBall, WHITE, 0, .30, .665, .40, .30, .14, fireHaloMat)
  for (const y of [.199, .293, .392]) put(forge, box, IRON, 0, y, .687, .84, .053, .057, metalMat)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) put(forge, box, i ? 0x98908b : 0x756f6b, side * .488, .204 + .168 * i, .585, .192, .165, .276, stoneTrimMat)
  }
  for (let i = 0; i < 9; i++) {
    const a = i * PI / 9 + .008, b = (i + 1) * PI / 9 - .008
    const outer = i === 4 ? .622 : .585
    const block = [[.395, a], [outer, a], [outer, b], [.395, b]].map(([r, t]) => [r * Math.cos(t), r * Math.sin(t)])
    put(forge, solid(block, .252, .005), [0xa39b93, 0x8d8580, 0xb9afa4][i % 3], 0, .455, .477 + .012 * (i % 2), 1, 1, 1, stoneTrimMat)
  }
  put(forge, box, 0x676468, 0, .972, .15, .62, .106, .63, stoneTrimMat)
  const anvil = frame(forge, .054, 1.025, .191)
  put(anvil, box, IRON, .029, .038, 0, .554, .077, .351, metalMat)
  const waist = [[-.213, 0], [.243, 0], [.155, .128], [.193, .205], [-.147, .205], [-.124, .127]]
  put(anvil, solid(waist, .247, .017), 0x475366, 0, .053, -.123, 1, 1, 1, metalMat)
  put(anvil, box, 0x4d5d6e, 0, .306, 0, .752, .195, .396, metalMat)
  put(anvil, box, 0x7d8da1, 0, .406, 0, .764, .034, .408, metalMat)
  const horn = [[-.361, .407], [-.804, .407], [-.774, .361], [-.55, .241], [-.361, .225]]
  put(anvil, solid(horn, .228), 0x607188, 0, 0, -.114, 1, 1, 1, metalMat)
  put(anvil, box, 0x303846, .032, .319, .21, .158, .082, .036, metalMat)
  put(anvil, box, 0x303846, .032, .263, .21, .039, .094, .026, metalMat)

  // 斜板下緣著地，短劍沿板面排列，劍柄在下。
  const rack = frame(shop, 1.112, .016, 1.609)
  rack.rotation.set(-.237, .15, 0, 'YXZ')
  rack.scale.set(.89, .88, .89)
  for (let i = 0; i < 5; i++) put(rack, plank, i % 2 ? 0xf3c498 : 0xe1b296, 0, .075 + .149 * i, 0, 1.164, .146, .114, wood)
  for (const side of [-1, 1]) {
    const x = side * .548
    put(rack, box, CEDAR, x, .327, .071, .08, .686, .085, timberMat)
    beam(rack, [x, .62, -.046], [x, .073, -.393], .052, BARK, timberMat)
    put(rack, ball, IRON, x, .582, .118, .02, .02, .011, metalMat)
  }
  put(rack, box, BARK, 0, .038, .088, 1.225, .074, .17, timberMat)
  for (const x of [-.381, -.127, .127, .381]) {
    put(rack, blade, WHITE, x, .232, .106, .129, .598, .134, metalMat)
    put(rack, box, BARK, x, .146, .111, .056, .197, .066, woodRawMat)
    put(rack, box, 0x72412c, x, .229, .11, .183, .056, .102, woodRawMat)
    put(rack, box, BRASS, x, .073, .11, .075, .044, .078, metalMat)
  }

  // 兩股老藤繞著同一條彎曲主幹盤旋，末端向內捲。
  const vine = new CatmullRomCurve3([
    [-1.65, -.042, .72], [-1.79, .32, .8], [-2.27, .595, .928], [-2.49, 1.1, 1.061],
    [-2.432, 1.61, 1.224], [-2.24, 2.025, 1.438], [-2.1, 2.12, 1.51], [-1.58, 2.12, 1.51],
    [-1.36, 2.095, 1.62], [-1.256, 1.956, 1.707], [-1.35, 1.885, 1.724], [-1.42, 1.953, 1.687]
  ].map(([x, y, z]) => new Vector3(x, y, z)))
  const axes = vine.computeFrenetFrames(144, false)
  for (const side of [-1, 1]) {
    const strand = Array.from({ length: 145 }, (_, i) => {
      const angle = i * TAU / 16
      const point = vine.getPointAt(i / 144)
      point.addScaledVector(axes.normals[i], side * .043 * Math.cos(angle))
      return point.addScaledVector(axes.binormals[i], side * .043 * Math.sin(angle)).toArray()
    })
    put(shop, tube(strand, .057, 144), side === 1 ? 0x6b412c : 0x8e5c40, 0, 0, 0, 1, 1, 1, woodRawMat)
  }
  beam(shop, [-.716, 1.255, 1.045], [-.716, 1.255, 1.562], .044, BARK, timberMat)
  beam(shop, [-.68, 1.255, 1.562], [-1.334, 1.255, 1.562], .043, CEDAR, timberMat)

  // 門前左矮木提燈柱與鍛爐前主菇帽右簷吊燈（共用既有材質，0 新增 DC）。
  const lanternPost = frame(shop, -.66, 0, 2.08)
  put(lanternPost, new CylinderGeometry(.11, .145, .14, 10), 0x8f887f, 0, .06, 0, 1, 1, 1, stoneTrimMat)
  put(lanternPost, log, BARK, 0, .53, 0, .052, 1.10, .052, timberMat)
  put(lanternPost, log, BRASS, 0, .93, 0, .059, .024, .059, metalMat)
  put(lanternPost, smoothBall, BRASS, 0, 1.095, 0, .038, .032, .038, metalMat)
  put(lanternPost, box, BARK, .105, 1.03, 0, .25, .048, .050, timberMat)
  put(lanternPost, log, IRON, .20, .985, 0, .009, .06, .009, metalMat)
  put(lanternPost, ball, BRASS, .20, .952, 0, .020, .016, .020, metalMat)
  put(lanternPost, lanternCap, BRASS, .20, .910, 0, .125, .072, .125, metalMat)
  put(lanternPost, smoothBall, 0xffe49c, .20, .815, 0, .085, .085, .085, light)
  put(lanternPost, log, BRASS, .20, .734, 0, .044, .018, .044, metalMat)
  put(lanternPost, ball, BRASS, .20, .718, 0, .014, .014, .014, metalMat)

  const eaveLantern = frame(shop, 1.52, 0, 1.06)
  put(eaveLantern, log, IRON, 0, 1.55, 0, .010, .16, .010, metalMat)
  put(eaveLantern, ball, BRASS, 0, 1.495, 0, .022, .018, .022, metalMat)
  put(eaveLantern, lanternCap, BRASS, 0, 1.452, 0, .118, .068, .118, metalMat)
  put(eaveLantern, smoothBall, 0xffe49c, 0, 1.36, 0, .08, .08, .08, light)
  put(eaveLantern, log, BRASS, 0, 1.284, 0, .042, .018, .042, metalMat)
  put(eaveLantern, ball, BRASS, 0, 1.272, 0, .012, .012, .012, metalMat)
  assemble(shop, false)

  // 吊索和鐵環跟著牌面擺動，前後各貼一面，背面也能正向閱讀。
  const signs = new Group(), sideSign = new Group()
  const ring = new TorusGeometry(.054, .014, 6, 12)
  for (const group of [signs, sideSign]) {
    const small = group === sideSign
    const drop = small ? .225 : .293
    for (const x of [-.26, .26]) {
      put(group, log, ROPE, x, -drop / 2, 0, .016, drop, .016, signWoodMat)
      for (const y of [-.078, -drop + .044]) put(group, log, HONEY, x, y, 0, .032, .039, .032, signWoodMat)
      put(group, ring, IRON, x, -drop, .024, .79, 1.35, 1, metalMat).rotation.y = .78
      if (!small) put(group, ring, IRON, x, -.736, .041, .84, 1.76, 1, metalMat).rotation.y = .72
    }
    for (const row of small ? [2] : [0, 1]) {
      const board = frame(group, 0, -drop - .207 - (row === 1 ? .468 : 0), 0)
      board.rotation.z = row === 0 ? .045 : -.027
      put(board, box, BARK, 0, 0, 0, .864, .398, .079, signWoodMat)
      const panel = new PlaneGeometry(.849, .388)
      const uv = panel.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, .01 + uv.getX(i) * .98, .76 - .25 * row + uv.getY(i) * .23)
      for (const side of [-1, 1]) {
        put(board, panel, WHITE, 0, 0, side * .047, 1, 1, 1, signFaceMat).rotation.y = side === 1 ? 0 : PI
        for (const x of [-.359, .359]) put(board, ball, IRON, x, .118, side * .047, .018, .018, .01, metalMat)
      }
    }
    assemble(group, true)
    shop.add(group)
  }
  signs.position.set(-1.84, 2.12, 1.51)
  sideSign.position.set(-1.036, 1.255, 1.562)
  sideSign.scale.setScalar(.69)
  for (const shape of sources) shape.dispose()
  sources.clear()

  shop.position.set(place.x, place.y, place.z)
  shop.rotation.y = place.yaw ?? 0
  shop.scale.setScalar(place.scale ?? 1)
  parent.add(shop)

  return {
    update(t, paused) {
      if (paused) return
      signs.rotation.x = .05 * Math.sin(1.37 * t)
      sideSign.rotation.x = .042 * Math.sin(1.62 * t + .73)
      fire.color.setScalar(1.38 * (.93 + .09 * Math.sin(t * 3.9) + .035 * Math.sin(t * 13.1)))
      fireHaloMat.opacity = .22 + .08 * Math.sin(t * 3.9)
    },
    dispose() {
      shop.removeFromParent()
      for (const resource of resources) resource.dispose()
      resources.clear()
    }
  }
}
