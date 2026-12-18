import {
  BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, ConeGeometry,
  CylinderGeometry, DodecahedronGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute,
  Group, LatheGeometry, MathUtils, Matrix3, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  Object3D, PlaneGeometry, RepeatWrapping, RingGeometry, ShaderMaterial, Shape, SphereGeometry,
  SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3, type Material,
} from 'three'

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
const SLATE = 0x636675, STONE = 0xaab2ba, SILVER = 0x89929e, IRON = 0x414855
const LEAF = 0x549246, LIME = 0x85bd51, MOSS = 0x396e39, PINK = 0xffc9d9

function canvas(width: number, height: number) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c.getContext('2d')!
}

// 相鄰石塊共用角點。把邊界外的一圈也畫上，繞塔一周時就能接回原來的灰縫。
function masonry(bricks: boolean) {
  const ctx = canvas(512, 256)
  ctx.fillStyle = bricks ? '#abb0b7' : '#d3d4d4'
  ctx.fillRect(0, 0, 512, 256)
  const noise = (x: number, y: number) => Math.abs(sin(x * 37.1 + y * 11.7 + 3) * 4193.41) % 1
  if (bricks) {
    for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) {
      const x = i * 64 + (j % 2) * 32, y = j * 32
      const c = 166 + Math.floor(noise((i + 8) % 8, j) * 53)
      ctx.fillStyle = '#858791'
      ctx.fillRect(x, y, 63, 31)
      ctx.fillStyle = `rgb(${c},${c + 2},${c + 7})`
      ctx.fillRect(x + 1, y + 2, 61, 28)
    }
  } else {
    const corner = (i: number, j: number): [number, number] => {
      const u = (i + 12) % 12, v = (j + 6) % 6
      return [(i + .5 * (v % 2) + .38 * noise(u, v)) * 512 / 12, (j + .43 * noise(v, u)) * 256 / 6]
    }
    ctx.strokeStyle = '#d3d4d4'
    ctx.lineWidth = 2.3
    ctx.lineJoin = 'round'
    for (let j = -1; j < 6; j++) for (let i = -1; i < 12; i++) {
      const shade = 131 + Math.floor(noise((i + 12) % 12, (j + 6) % 6) * 51)
      ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 12})`
      ctx.beginPath()
      ctx.moveTo(...corner(i, j))
      ctx.lineTo(...corner(i + 1, j))
      ctx.lineTo(...corner(i + 1, j + 1))
      ctx.lineTo(...corner(i, j + 1))
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  }
  const map = new CanvasTexture(ctx.canvas)
  map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  return map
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
    vec3 color = mix(vec3(0.24, 0.72, 0.99), vec3(0.97, 1.0, 1.0), white);
    gl_FragColor = vec4(color * light, 0.19 + 0.52 * white);
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, depth));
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
        vec3 c = mix(vec3(1.0, 0.19, 0.27), vec3(1.0, 0.48, 0.16), smoothstep(0.0, 1.0, t));
        c = mix(c, vec3(1.0, 0.89, 0.21), smoothstep(1.0, 2.0, t));
        c = mix(c, vec3(0.19, 0.92, 0.39), smoothstep(2.0, 3.0, t));
        c = mix(c, vec3(0.18, 0.66, 1.0), smoothstep(3.0, 4.0, t));
        c = mix(c, vec3(0.28, 0.28, 1.0), smoothstep(4.0, 5.0, t));
        c = mix(c, vec3(0.75, 0.29, 1.0), smoothstep(5.0, 6.0, t));
        float fade = smoothstep(0.0, 0.15, min(st.y, 1.0 - st.y))
                   * smoothstep(0.0, 0.22, min(st.x, 1.0 - st.x));
        gl_FragColor = vec4(c, opacity * fade);
        #include <colorspace_fragment>
      }`,
  })
  const rainbow = new Mesh(ring, material)
  rainbow.name = 'Henesys Rainbow'
  rainbow.position.set(x, y, z)
  rainbow.rotation.y = yaw
  rainbow.frustumCulled = false
  rainbow.renderOrder = 1
  return rainbow
}

export function addHenesysVista(parent: Object3D, opts: HenesysVistaOptions) {
  const root = new Group()
  root.name = 'Henesys Vista'
  const stoneMap = masonry(false), brickMap = masonry(true)
  const sign = canvas(512, 192)
  sign.textAlign = 'center'
  sign.textBaseline = 'middle'
  sign.lineJoin = 'round'
  for (const [label, font, y] of [
    ['邱比特公園', "900 86px 'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', sans-serif", 66],
    ['Henesys Park', 'bold 44px Georgia, serif', 148],
  ] as const) {
    sign.font = font
    sign.strokeStyle = '#43434f'
    sign.lineWidth = 6
    sign.strokeText(label, 258, y + 5, 484)
    sign.strokeText(label, 256, y, 484)
    sign.fillStyle = '#fff5df'
    sign.fillText(label, 256, y, 484)
  }
  const signMap = new CanvasTexture(sign.canvas)
  signMap.colorSpace = SRGBColorSpace
  const matte = new MeshLambertMaterial({ vertexColors: true })
  const glow = new MeshBasicMaterial({ vertexColors: true })
  const stone = new MeshLambertMaterial({ vertexColors: true, map: stoneMap })
  const brick = new MeshLambertMaterial({ vertexColors: true, map: brickMap })
  const letters = new MeshLambertMaterial({ vertexColors: true, map: signMap, alphaTest: .35 })
  const water = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, vertexShader, fragmentShader: waterFragment,
    uniforms: {
      time: { value: 0 }, light: { value: 1 },
      fogColor: { value: new Color() }, fogNear: { value: 13 }, fogFar: { value: 43 },
    },
  })

  const box = new BoxGeometry(), ball = new SphereGeometry(1, 10, 7), bud = new SphereGeometry(1, 6, 3)
  const disc = new CylinderGeometry(1, 1, 1, 32), rod = new CylinderGeometry(1, 1, 1, 8)
  const rock = new DodecahedronGeometry(1), tip = new ConeGeometry(1, 1, 4).rotateY(PI / 4)
  const hoop = new TorusGeometry(1, .08, 5, 18)
  const up = new Vector3(0, 1, 0)
  const pieces = new Map<Material, { node: Object3D; geo: BufferGeometry; color: number }[]>()

  function part(g: Object3D, geo: BufferGeometry, color: number,
    x: number, y: number, z: number, w = 1, h = w, d = w, mat: Material = matte) {
    const node = frame(g, x, y, z)
    node.scale.set(w, h, d)
    if (!pieces.has(mat)) pieces.set(mat, [])
    pieces.get(mat)!.push({ node, geo, color })
    return node
  }

  // 在各自的局部空間合批，保留索引。花瓣、砌石等共用原型，成品每種材質只畫一次。
  function assemble(g: Group) {
    g.updateMatrixWorld()
    g.clear()
    const v = new Vector3(), normal = new Matrix3(), tint = new Color()
    for (const [mat, items] of pieces) {
      const pos: number[] = [], normals: number[] = [], rgb: number[] = [], uv: number[] = [], indices: number[] = []
      for (const { node, geo, color } of items) {
        const { position, normal: n, uv: st } = geo.attributes
        const offset = pos.length / 3
        tint.setHex(color)
        normal.getNormalMatrix(node.matrixWorld)
        for (let i = 0; i < position.count; i++) {
          v.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld)
          pos.push(v.x, v.y, v.z)
          v.fromBufferAttribute(n, i).applyNormalMatrix(normal)
          normals.push(v.x, v.y, v.z)
          rgb.push(tint.r, tint.g, tint.b)
          if (mat !== matte && mat !== glow) uv.push(st.getX(i), st.getY(i))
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

  function beam(g: Object3D, color: number, a: Point, b: Point, r: number, square = false) {
    const dir = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const width = square ? r * 2 : r
    const bar = part(g, square ? box : rod, color,
      (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, width, dir.length(), width)
    bar.quaternion.setFromUnitVectors(up, dir.normalize())
  }

  function tube(g: Object3D, color: number, points: Point[], r: number, closed = false) {
    const path = new CatmullRomCurve3(points.map(p => new Vector3(...p)), closed)
    part(g, new TubeGeometry(path, points.length * 2, r, 6, closed), color, 0, 0, 0)
  }

  function wall(g: Object3D, bottom: number, top: number, y: number, height: number,
    material: Material = brick, color = 0xe1e0df) {
    const geo = new CylinderGeometry(top, bottom, height, 36)
    const uv = geo.attributes.uv
    const repeat = Math.round(PI * (bottom + top) / 2.7)
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeat, uv.getY(i) * height / 1.35)
    part(g, geo, color, 0, y + height / 2, 0, 1, 1, 1, material)
  }

  function island(g: Object3D, radius: number, posts: number, park = false) {
    const land = frame(g, 0, 0, 0)
    if (park) land.scale.z = .84
    wall(land, radius - .18, radius - .05, -1.58, 1, stone)
    part(land, disc, MOSS, 0, -.6, 0, radius, .16, radius)
    part(land, disc, 0x80ab47, 0, -.51, 0, radius - .02, .07, radius - .02)
    wall(land, radius - .14, radius - .19, -.49, .4, stone)
    part(land, disc, MOSS, 0, -.123, 0, radius - .125, .115, radius - .125)
    part(land, disc, 0x97bd57, 0, -.048, 0, radius - .16, .096, radius - .16)
    for (let i = 0; i < posts; i++) {
      const a = i * TAU / posts
      const x = sin(a) * radius * .62, z = cos(a) * radius * .62
      part(land, rod, WOOD, x, -10.7, z, radius * .135, 18.6, radius * .135)
      part(land, rod, SLATE, x, -1.7, z, radius * .16, .35, radius * .16)
    }
    for (let i = 0; i < radius * 8; i++) {
      const a = i * 2.4, r = radius - .17
      part(land, bud, i % 3 ? LEAF : LIME, sin(a) * r, -.09, cos(a) * r, .18, .085, .17)
    }
  }

  function fence(g: Object3D, x: number, z: number, yaw: number, count: number) {
    const row = frame(g, x, 0, z, yaw)
    for (const y of [.115, .305]) part(row, box, CEDAR, 0, y, 0, count * .26, .067, .066)
    for (let i = 0; i < count; i++) {
      const px = (i - (count - 1) / 2) * .26
      part(row, box, 0xfff1d8, px, .205, .04, .136, .41, .068)
      part(row, tip, 0xfff9ec, px, .47, .04, .096, .12, .048)
    }
  }

  function flower(g: Object3D, x: number, y: number, z: number, h: number, color: number, r: number) {
    const sunflower = color === GOLD
    part(g, rod, MOSS, x, y + h / 2, z, r * .087, h, r * .087)
    for (const side of [-1, 1]) {
      part(g, bud, LEAF, x + side * r * .43, y + h * (.47 + side * .09), z, r * .32, r * .77, r * .16)
        .rotation.z = -side * .96
    }
    const face = frame(g, x, y + h, z, sin(x * 11) * .45)
    face.rotation.x = sunflower ? -.25 : -.78
    const count = sunflower ? 12 : 5
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count
      part(face, bud, sunflower && i % 2 ? 0xffae19 : color, r * .67 * sin(a), r * .67 * cos(a), 0,
        r * (sunflower ? .2 : .34), r * .48, r * .16).rotation.z = -a
    }
    part(face, sunflower ? ball : bud, sunflower ? 0x63391e : GOLD, 0, 0, .12 * r, r * .48, r * .48, r * .24)
  }

  function ivy(g: Object3D, points: Point[], size: number) {
    tube(g, MOSS, points, size * .14)
    for (const [i, [x, y, z]] of points.entries()) {
      const side = i % 2 ? 1 : -1
      const r = size * (1 - .38 * i / points.length)
      part(g, bud, i % 3 ? LEAF : LIME, x + side * r * .42, y - r * .45, z,
        r * .62, r, r * .34).rotation.z = side * .68
    }
  }

  // 弧頂的深木窗框與石門，截面原點在門檻中央。
  const archShape = new Shape()
  archShape.moveTo(-1, 0)
  archShape.lineTo(-1, 1)
  archShape.absarc(0, 1, 1, PI, 0, true)
  archShape.lineTo(1, 0)
  archShape.closePath()
  const arch = new ExtrudeGeometry(archShape, { depth: 1, bevelEnabled: false, curveSegments: 10 })
  const eave = new Shape()
  eave.absarc(0, 0, 1, 0, PI, false)
  eave.absarc(0, 0, .82, PI, 0, true)
  eave.closePath()
  const archBand = new ExtrudeGeometry(eave, { depth: 1, bevelEnabled: false, curveSegments: 10 })
  function windowAt(g: Object3D, x: number, y: number, z: number, yaw: number, r: number) {
    const win = frame(g, x, y, z, yaw)
    part(win, arch, WOOD, 0, 0, -.16, r, r * 1.17, .22)
    part(win, arch, LIGHT, 0, .035, .06, r * .78, r * .98, .016, glow)
    part(win, box, CEDAR, 0, r, .09, .034, r * 2, .04)
    part(win, box, CEDAR, 0, r, .09, r * 1.65, .036, .03)
    part(win, box, WOOD, 0, .003, .03, r * 2.35, .06, .23)
  }

  // 傘蓋底面朝下，奶油裙邊向內收，避免從谷底仰望時看穿菇帽。
  const brim = lathe([[0, 0], [.72, 0], [.86, -.04], [.94, -.025], [.99, .05], [1, .14]], 32)
  const dome = lathe([[1, .14], [.992, .33], [.94, .52], [.82, .71], [.63, .86], [.42, .95], [.2, .99], [0, 1]], 32)
  const pointed = lathe([[1, .14], [.98, .29], [.92, .4], [.81, .48], [.6, .58], [.44, .69], [.22, .93], [.1, .99], [0, 1]], 32)
  function cap(g: Object3D, y: number, r: number, h: number, color: number, peak = false) {
    part(g, brim, CREAM, 0, y, 0, r, h, r)
    part(g, peak ? pointed : dome, color, 0, y, 0, r, h, r)
  }

  // 心形原點置於底尖，曲線最高點約為 1.05 公尺。箭頭與信箱共用縮小的實心版本。
  const heart: Point[] = Array.from({ length: 64 }, (_, i) => {
    const u = TAU * i / 64
    return [.0364 * 16 * sin(u) ** 3, .0364 * (17 + 13 * cos(u) - 5 * cos(2 * u) - 2 * cos(3 * u) - cos(4 * u)), 0]
  })
  const emblem = new ExtrudeGeometry(new Shape(heart.map(([x, y]) => new Vector2(x, y))),
    { depth: .17, bevelEnabled: false })

  function buildCupidPark() {
    const park = new Group()
    park.name = 'Cupid Park'
    island(park, 4, 5, true)
    for (let i = 0; i < 4; i++) {
      const y = -.155 * (i + 1), z = 3.22 + i * .225
      part(park, box, 0xdadce0, 0, (y - 1.24) / 2, z, 2.2 - i * .01, y + 1.2, .28, stone)
      part(park, box, STONE, 0, y - .035, z, 2.22, .07, .298)
      for (const s of [-1, 1]) part(park, bud, LEAF, s, y, z, .157, .035, .14)
    }
    const drains: Object3D[] = []
    for (const s of [-1, 1]) {
      const outlet = frame(park, s * 2.15, -.94, 2.73, s * .5)
      part(outlet, disc, SLATE, 0, 0, .038, .172, .24, .172).rotation.x = PI / 2
      part(outlet, hoop, STONE, 0, 0, .154, .146)
      part(outlet, disc, 0x263344, 0, 0, .16, .099, .01, .099).rotation.x = PI / 2
      drains.push(outlet)
      for (let i = 0; i < 7; i++) {
        const a = s * (.36 + i * .141)
        const vine = frame(park, 3.91 * sin(a), -.44, 3.91 * .84 * cos(a), a)
        ivy(vine, Array.from({ length: 6 + (i * 3) % 7 }, (_, k) =>
          [.04 * sin(k), -.084 * k, k === 0 ? -.09 : .113 - k * .009]), .098)
      }
    }

    // 池畔步道在兩道鐵門之間延伸至草階。
    for (let i = 0; i < 26; i++) {
      const a = i * TAU / 26
      part(park, disc, i % 2 ? 0xc4c3be : 0xd2cec3, 1.7 * sin(a), .003, 1.7 * cos(a) - .15, .204, .03, .204)
    }
    for (let i = 0; i < 4; i++) for (const x of [-.48, 0, .48]) {
      part(park, disc, 0xd3cfc7, x, .006, 1.8 + .396 * i, .218, .034, .195)
    }

    // 抬高拱額，讓正面的視線能穿過拱門看見整顆愛心。字面順著石額彎曲。
    const gate = frame(park, 0, 0, 2.015)
    const lintel = frame(gate, 0, .72, 0)
    const plaque = new Shape()
    plaque.moveTo(-1.72, 1.91)
    plaque.quadraticCurveTo(0, 2.59, 1.72, 1.91)
    plaque.lineTo(1.86, 2.55)
    plaque.quadraticCurveTo(0, 3.39, -1.86, 2.55)
    plaque.closePath()
    part(lintel, new ExtrudeGeometry(plaque, { depth: .3, bevelThickness: .04, bevelSize: .045, bevelSegments: 2 }),
      0xbdbdc6, 0, 0, -.15)
    for (const upper of [false, true]) {
      tube(lintel, 0xdedcce, Array.from({ length: 17 }, (_, i) => {
        const t = (i - 8) / 8
        return [(upper ? 1.82 : 1.7) * t, upper ? 2.934 - .42 * t * t : 2.285 - .34 * t * t, .195]
      }), .036)
    }
    const text = new PlaneGeometry(1.89, .623, 24, 1)
    const vertices = text.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      vertices.setY(i, vertices.getY(i) - .117 * vertices.getX(i) ** 2)
    }
    part(lintel, text, 0xffffff, 0, 2.61, .2, 1, 1, 1, letters)
    for (const s of [-1, 0, 1]) {
      part(lintel, ball, STONE, s * .155, s ? 3.05 : 3.14, 0, .09, .223, .087).rotation.z = -s * .79
    }
    part(lintel, disc, SLATE, 0, 2.995, 0, .213, .095, .193)
    for (const s of [-1, 1]) {
      const x = s * 1.49
      part(gate, disc, SLATE, x, .119, 0, .369, .238, .369)
      for (let i = 0; i < 4; i++) {
        const r = .302 - i * .015
        part(gate, new CylinderGeometry(r - .017, r, .624, 10), i % 2 ? 0xa8a9b1 : 0xbcbcc2,
          x, .542 + i * .623, 0).rotation.y = i * .31
      }
      part(lintel, disc, SILVER, x, 1.966, 0, .305, .14, .305)
      const leaf = frame(gate, x - s * .26, 0, .04, s * 1.25)
      const rail: Point[] = []
      for (let i = 0; i < 6; i++) {
        const px = -s * i * .228, h = 1.92 + .408 * sin(i * PI / 10)
        rail.push([px, h, 0])
        part(leaf, rod, SILVER, px, (h + .13) / 2, 0, .021, h - .13, .021)
        part(leaf, ball, STONE, px, h + .038, 0, .035, .059, .035)
      }
      tube(leaf, SLATE, rail, .027)
      for (const y of [.145, .43]) part(leaf, box, SLATE, -s * .57, y, 0, 1.18, .041, .044)
      for (let i = 0; i < 5; i++) part(leaf, hoop, SILVER, -s * (.114 + i * .228), .29, 0, .103, .121, .103)

      const lamp = frame(gate, s * 2.14, 0, -.14)
      part(lamp, disc, SLATE, 0, .166, 0, .128, .332, .128)
      part(lamp, rod, SILVER, 0, 1.901, 0, .038, 3.37, .038)
      part(lamp, ball, SLATE, 0, 3.55, 0, .095, .107, .095)
      part(lamp, ball, LIGHT, 0, 3.751, 0, .201, .223, .201, glow)
      cap(lamp, 3.844, .277, .216, 0xf4913c, true)
      part(lamp, ball, GOLD, 0, 4.076, 0, .053)
    }

    const pool = frame(park, 0, 0, -.15)
    wall(pool, 1.23, 1.23, 0, .4, brick, 0x424a52)
    part(pool, disc, 0x7bd3f6, 0, .446, 0, 1.106, .052, 1.106)
    // 有內外弧與端面的楔形池緣，留出細砌縫。
    const voussoir = new Shape()
    const half = PI / 16 - .004
    voussoir.absarc(0, 0, 1.35, -half, half, false)
    voussoir.absarc(0, 0, 1.09, half, -half, true)
    voussoir.closePath()
    const coping = new ExtrudeGeometry(voussoir,
      { depth: .197, bevelSegments: 1, bevelSize: .008, bevelThickness: .015, curveSegments: 3 }).rotateX(-PI / 2)
    for (let i = 0; i < 16; i++) {
      part(pool, coping, i % 2 ? 0xaab2ba : 0x7e8790, 0, .382, 0).rotation.y = i * TAU / 16
    }
    part(pool, lathe([[.325, .45], [.325, .57], [.25, .62], [.233, .738], [.32, .895], [.485, .972], [.485, 1.03]]),
      IRON, 0, 0, 0)
    part(pool, lathe([[.375, .97], [.548, 1.014], [.617, 1.052], [.617, 1.17], [.56, 1.19], [.52, 1.139], [0, 1.135]]),
      STONE, 0, 0, 0)
    part(pool, disc, 0x7bd3f6, 0, 1.18, 0, .596, .026, .596)
    part(pool, lathe([[.144, 1.17], [.144, 1.282], [.068, 1.305], [.08, 1.414], [.151, 1.502], [.151, 1.536], [0, 1.536]]),
      SLATE, 0, 0, 0)
    const wreath = frame(pool, 0, 1.502, 0)
    tube(wreath, IRON, heart, .024, true)
    for (const s of [-1, 1]) {
      tube(wreath, IRON, [[s * .05, .112, 0], [s * .157, -.035, 0], [s * .093, -.169, 0],
        [s * .173, -.201, 0], [s * .199, -.143, 0], [s * .152, -.14, 0]], .017)
      ivy(wreath, heart.slice(8, 26).map(([x, y], i) =>
        [s * (x + .024 * cos(i * 1.41)), y, .037 * sin(i * 1.41)]), .065)
    }

    // 邱比特面向左側，支撐腿踮起，另一腿向後勾；翅膀沿背脊向兩側展開。
    const cupid = frame(wreath, .031, .032, .045)
    const marble = 0x8c9298
    part(cupid, ball, marble, 0, .355, 0, .089, .146, .079).rotation.z = .24
    part(cupid, ball, marble, .037, .277, 0, .094, .084, .086)
    tube(cupid, marble, [[.038, .279, .025], [.006, .165, .021], [.011, .065, .013], [0, .006, 0]], .035)
    part(cupid, ball, marble, .008, .039, .011, .03, .057, .029).rotation.z = -.26
    tube(cupid, marble, [[.057, .284, -.033], [.122, .185, -.045], [.214, .21, -.07], [.229, .171, -.078]], .032)
    part(cupid, ball, marble, .223, .197, -.071, .029, .04, .024)
    part(cupid, rod, marble, -.028, .475, 0, .043, .109, .043)
    const head = frame(cupid, -.056, .564, 0, -.97)
    part(head, ball, marble, 0, 0, 0, .113, .11, .114)
    part(head, bud, marble, 0, -.012, .111, .018)
    for (const s of [-1, 1]) part(head, bud, SLATE, s * .039, .001, .104, .008, .013, .008)
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10
      part(head, ball, i % 2 ? 0x9299a1 : 0x818891, .092 * sin(a), .043 + .026 * cos(a), .088 * cos(a), .051)
    }
    part(head, ball, marble, 0, .081, -.014, .089, .06, .092)
    for (const s of [-1, 1]) {
      const wing = frame(cupid, .032, .408, -.034, s * .63)
      wing.rotation.z = s * .34
      for (let i = 0; i < 4; i++) {
        part(wing, ball, i % 2 ? STONE : 0xb8c0c5, .092, .073 - i * .026, -.024,
          .102 - i * .009, .028, .021).rotation.z = .71 - i * .143
      }
    }
    const grip: Point = [-.244, .421, -.008], draw: Point = [-.061, .434, .075]
    tube(cupid, marble, [[-.036, .412, -.043], [-.13, .399, -.031], grip], .027)
    tube(cupid, marble, [[-.011, .398, .057], [.093, .455, .082], draw], .028)
    for (const hand of [grip, draw]) part(cupid, ball, marble, ...hand, .035)
    const a: Point = [-.308, .271, 0], b: Point = [-.308, .594, 0]
    tube(cupid, SLATE, [a, [-.265, .301, 0], [-.293, .367, 0], grip,
      [-.294, .497, 0], [-.27, .556, 0], b], .013)
    beam(cupid, SILVER, a, draw, .004)
    beam(cupid, SILVER, draw, b, .004)
    beam(cupid, SLATE, draw, [-.366, .43, .005], .008)
    part(cupid, emblem, marble, -.409, .43, 0, .068).rotation.z = -PI / 2

    for (const angle of [-1.47, PI, 1.47]) {
      const seat = frame(park, 2.65 * sin(angle), 0, 2.54 * cos(angle), angle + PI)
      for (const s of [-1, 1]) {
        for (const z of [-.135, .135]) part(seat, box, IRON, s * .51, .154, z, .075, .31, .07)
        beam(seat, IRON, [s * .51, .23, -.12], [s * .51, .737, -.24], .035)
      }
      for (let i = 0; i < 3; i++) {
        part(seat, box, WOOD, 0, .321, (i - 1) * .144, 1.353, .063, .126)
        part(seat, box, i % 2 ? WOOD : 0x794431, 0, .443 + i * .121, -.149 - i * .024,
          1.356, .109, .055).rotation.x = -.19
      }
    }
    for (const s of [-1, 1]) {
      const tree = frame(park, s * 2.273, 0, -1.655)
      part(tree, rod, WOOD, 0, .54, 0, .116, 1.08, .116)
      for (const k of [-1, 0, 1]) {
        part(tree, ball, [0x75a443, 0x9abb53, 0x82af45][k + 1], k * .37, k ? 1.234 : 1.57, k * .155, .544, .551, .514)
      }
      fence(park, s * 3.328, s < 0 ? .48 : .089, s * 1.45, s < 0 ? 4 : 7)
      fence(park, s * 1.462, -2.688, -s * .43, 6)
      for (let i = 0; i < 7; i++) {
        const x = s * (1.923 + i % 4 * .298), z = 1.564 - Math.floor(i / 4) * .316
        part(park, bud, LEAF, x, .102, z, .252, .137, .204)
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
    park.add(curtain)
    const trickle = new CylinderGeometry(.055, .036, 1.77, 8, 1, true)
    for (const outlet of drains) {
      const stream = new Mesh(trickle, water)
      stream.position.set(0, -.872, .269).applyMatrix4(outlet.matrixWorld)
      stream.rotation.set(-.14, outlet.rotation.y, 0, 'YXZ')
      stream.renderOrder = 2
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
        part(hill, rock, i % 2 ? STONE : SLATE, x, .068, z, .191, .17 + i % 3 * .062, .21).rotation.y = i
        flower(hill, x - .164 * s, 0, z - .062, .24 + .035 * i, i % 2 ? 0xfffaf0 : PINK, .085)
      }
    }
    const main = frame(hill, .74, 0, -.45)
    wall(main, 1.05, .94, 0, 2.36)
    part(main, disc, WOOD, 0, 2.318, 0, 1.046, .183, 1.046)
    cap(main, 2.39, 1.136, .405, YELLOW)
    wall(main, .816, .72, 2.633, 1.794)
    for (const a of [-.624, .784]) {
      const win = frame(main, .775 * sin(a), 2.914, .775 * cos(a), a)
      part(win, arch, WOOD, 0, 0, -.111, .273, .386, .197)
      part(win, arch, 0x3a2b31, 0, .044, .085, .213, .321, .018)
      part(win, box, CEDAR, 0, .013, .071, .592, .061, .179)
      for (let i = 0; i < 3; i++) {
        part(win, box, 0x99634b, 0, .138 + .099 * i, .117, .419, .053, .028).rotation.x = .26
      }
    }
    for (const y of [4.261, 4.53]) part(main, disc, WOOD, 0, y, 0, .881, .148, .881)
    part(main, disc, CEDAR, 0, 4.39, 0, .837, .133, .837)
    cap(main, 4.607, 1.147, .997, YELLOW)
    part(main, disc, WOOD, 0, 4.355, 1.109, .163, 1.047, .163).rotation.x = PI / 2
    part(main, disc, HONEY, 0, 4.355, 1.33, .214, .099, .214).rotation.x = PI / 2

    const tower = frame(hill, -1.15, 0, .75, -.25)
    wall(tower, .794, .731, 0, 2.041)
    part(tower, arch, 0xe4e3ed, 0, .007, .582, .48, .63, .392, stone)
    part(tower, arch, STONE, 0, .012, .97, .473, .619, .042)
    part(tower, arch, WOOD, 0, .013, 1.009, .364, .539, .02)
    part(tower, arch, 0x402c2b, 0, .018, 1.024, .311, .488, .012)
    for (let i = -2; i <= 2; i++) {
      const h = .53 + .423 * Math.sqrt(1 - (i * .372) ** 2)
      part(tower, box, i % 2 ? 0x724537 : 0x81513e, i * .113, h / 2, 1.044, .101, h, .025)
    }
    part(tower, ball, GOLD, .182, .44, 1.073, .044)
    part(tower, disc, WOOD, 0, 2.0875, 0, .851, .311, .851)
    cap(tower, 2.238, .984, .648, YELLOW)

    const dormer = frame(tower, 0, 1.467, .768)
    part(dormer, arch, WOOD, 0, 0, -.191, .309, .53, .53)
    part(dormer, arch, 0x483029, 0, .051, .334, .23, .446, .037)
    part(dormer, archBand, YELLOW, 0, .608, -.187, .384, .49, .594)
    part(dormer, box, CEDAR, 0, .52, .392, .478, .047, .056)
    part(dormer, box, WOOD, 0, -.022, .268, .713, .11, .544)
    for (const s of [-1, 1]) beam(dormer, WOOD, [s * .22, -.31, -.072], [s * .22, -.041, .398], .044, true)
    part(dormer, box, 0xb24b37, 0, .096, .431, .412, .141, .183)
    part(dormer, box, 0xe16c4f, 0, .159, .431, .448, .047, .215)
    for (const s of [-1, 0, 1]) flower(dormer, s * .118, .176, .429, .133 + .067 * cos(s * 2), 0xfffbf3, .05)

    // 藤梢沿菇頂的弧度垂過裙邊，草巢略高於帽頂，露出兩顆白蛋。
    for (let i = 0; i < 6; i++) {
      const vine = frame(tower, 0, 0, 0, .542 + i * .168)
      const path: Point[] = [[0, 2.901, .197], [.056, 2.87, .397], [.036, 2.814, .602],
        [-.038, 2.732, .777], [-.078, 2.599, .925], [0, 2.467, .993]]
      for (let j = 0; j < 4 + i % 4; j++) path.push([.051 * sin(j * 1.3), 2.386 - .099 * j, .997 - .025 * j])
      ivy(vine, path, .102)
    }
    const nest = frame(tower, -.096, 2.85, -.047)
    part(nest, ball, 0x94613d, 0, .043, 0, .292, .091, .247)
    for (let i = 0; i < 4; i++) {
      part(nest, hoop, i % 2 ? HONEY : 0xae793d, 0, .019 + .036 * i, 0, .224 + i * .026, .211 + i * .018, .312)
        .rotation.set(PI / 2 + .116 * sin(i * 3), .087 * cos(i * 2), i)
    }
    for (let i = 0; i < 19; i++) {
      const a = TAU * i / 19
      beam(nest, i % 2 ? HONEY : 0xd4ac62, [.262 * sin(a), .035, .229 * cos(a)],
        [.315 * sin(a + .68), .141, .257 * cos(a + .68)], .012)
    }
    for (const s of [-1, 1]) part(nest, ball, 0xfffcef, s * .101, .164, .034 * s, .088, .133, .089).rotation.z = -s * .22
    assemble(hill)

    // 只旋轉軸心前方的木臂與帆布，四格布帆在橫桿之間略微鼓起。
    rotor.name = 'Windmill Sails'
    const sail = new PlaneGeometry(.367, .279, 4, 3)
    const verts = sail.attributes.position
    for (let i = 0; i < verts.count; i++) {
      const uv = sail.attributes.uv
      verts.setZ(i, .046 * sin(PI * uv.getX(i)) * sin(PI * uv.getY(i)))
    }
    sail.computeVertexNormals()
    const cloth = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true })
    for (let i = 0; i < 4; i++) {
      const arm = frame(rotor, 0, 0, 0)
      arm.rotation.z = PI * i / 2
      part(arm, box, WOOD, 0, .923, i % 2 * .006, .092, 1.845, .098)
      part(arm, box, CEDAR, .386, 1.168, 0, .035, 1.219, .038)
      for (let j = 0; j <= 4; j++) {
        const y = .566 + j * .296
        part(arm, box, WOOD, .204, y, .005, .487, .041, .058)
        if (j < 4) part(arm, sail, j % 2 ? 0xfff1d0 : 0xfff8e6, .206, y + .148, 0, 1, 1, 1, cloth)
      }
    }
    part(rotor, disc, WOOD, 0, 0, .029, .213, .278, .213).rotation.x = PI / 2
    part(rotor, hoop, HONEY, 0, 0, .169, .157)
    part(rotor, ball, SLATE, 0, 0, .198, .111, .111, .077)
    assemble(rotor)
    rotor.position.set(.74, 4.355, 1.072)
    rotor.rotation.z = PI / 4
    hill.add(rotor)
    return hill
  }

  const belly = lathe([[.936, 0], [1.021, .227], [1.054, .59], [.995, 1.036], [.883, 1.397], [.871, 1.562]], 32)
  function buildSmallMushroomHouse(variant: HouseSpec['variant']) {
    const house = new Group()
    house.name = 'Henesys ' + variant
    const timber = variant === 'halfTimber', yellow = variant === 'yellow', orange = variant === 'orange'
    const radius = timber ? 2 : yellow ? 1.97 : orange ? 1.91 : 1.82
    island(house, radius, 3)
    const home = frame(house, timber ? -.25 : 0, 0, -.116)
    if (timber) {
      part(home, box, 0xecd8b8, 0, 1.01, 0, 1.54, 2.02, 1.38)
      for (let i = 0; i < 4; i++) {
        const side = frame(home, 0, 0, 0, PI * i / 2)
        const w = i % 2 ? .7 : .78, z = i % 2 ? .78 : .7
        part(side, box, WOOD, w, 1.044, z, .113, 2.088, .113)
        for (const y of [.115, 1.175, 1.976]) part(side, box, WOOD, 0, y, z, w * 2 - .104, .116, .102)
        if (i % 2) {
          for (const s of [-1, 1]) beam(side, WOOD, [-w, s > 0 ? 1.221 : 1.951, z - (s < 0 ? .005 : 0)],
            [w, s > 0 ? 1.951 : 1.221, z - (s < 0 ? .005 : 0)], .039, true)
        } else windowAt(side, 0, 1.328, z, 0, .221)
      }
      cap(home, 2.039, 1.355, 1.391, ORANGE, true)
      const shed = frame(home, .746, 0, .036, PI / 2)
      part(shed, box, 0xeacf9f, 0, .515, .475, 1.246, 1.03, .95)
      part(shed, arch, WOOD, 0, .477, .932, .641, .48, .124)
      for (const s of [-1, 1]) part(shed, box, WOOD, s * .585, .473, .95, .102, .946, .125)
      part(shed, box, WOOD, 0, .9, .49, 1.324, .103, .991)
      part(shed, archBand, ORANGE, 0, .918, -.058, .755, .655, 1.218)
      for (const [i, z] of [.259, .545, .774].entries()) {
        const mushroom = frame(shed, i === 1 ? -.11 : .11, 1.536, z)
        mushroom.rotation.z = (i - 1) * .325
        part(mushroom, rod, CREAM, 0, .064, 0, .042, .14, .042)
        cap(mushroom, .126, .132, .113, i === 1 ? YELLOW : 0xee4931)
      }
      for (let i = 0; i < 4; i++) {
        ivy(shed, Array.from({ length: 8 + i }, (_, j) =>
          [-.78 * sin(.163 * j), .917 + .679 * cos(.163 * j), .104 + i * .128 + .046 * sin(j)]), .08)
      }
    } else {
      if (yellow) wall(home, 1.032, .969, 0, 1.577)
      else part(home, belly, 0xffebc9, 0, 0, 0)
      part(home, disc, WOOD, 0, 1.495, 0, 1.068, .159, 1.068)
      const color = yellow ? YELLOW : orange ? ORANGE : 0x4fa3d9
      cap(home, 1.563, 1.436, yellow ? .965 : 1.217, color, orange)
      for (const a of [-1.054, 1.054, PI]) {
        windowAt(home, sin(a), .544, cos(a), a, .238)
      }
      if (orange) {
        // 兩圈黃斑貼著菇帽斜率轉向，留出正面的小閣樓窗。
        for (let i = 0; i < 13; i++) {
          const spot = frame(home, 0, 0, 0, TAU * i / 13)
          const high = i % 2 === 1
          part(spot, ball, 0xffd461, 0, high ? 2.102 : 1.867, high ? 1.216 : 1.411,
            high ? .144 : .192, high ? .118 : .14, .045).rotation.x = high ? -.97 : -.274
        }
        windowAt(home, 0, 2.119, .952, 0, .221)
        part(home, archBand, ORANGE, 0, 2.358, .276, .294, .346, .791)
        // 喇叭的紅漆外殼與深色內壁由同一條旋轉剖面形成。
        const bell = lathe([[.062, 0], [.081, .191], [.123, .291], [.232, .398],
          [.239, .431], [.212, .445], [.119, .345], [.055, .21], [0, .21]], 20)
        part(home, box, WOOD, 0, 2.814, 0, 1.215, .117, .264)
        for (const s of [-1, 1]) {
          const stand = frame(home, s * .379, 2.839, 0, s * .442)
          part(stand, rod, IRON, 0, .111, 0, .042, .228, .042)
          const horn = frame(stand, 0, .202, -.171)
          horn.rotation.x = PI / 2 - .232
          part(horn, bell, 0xd63534, 0, 0, 0)
          part(horn, hoop, 0xff896b, 0, .437, 0, .226).rotation.x = PI / 2
          part(horn, disc, 0x702634, 0, .281, 0, .082, .018, .082)
          part(horn, ball, GOLD, 0, .31, 0, .044)
        }
        const mailbox = frame(house, .91, 0, 1.036, .29)
        part(mailbox, rod, WOOD, 0, .265, 0, .049, .53, .049)
        part(mailbox, box, CEDAR, 0, .516, 0, .406, .061, .362)
        part(mailbox, arch, 0xdb363f, 0, .544, -.16, .162, .137, .32)
        part(mailbox, box, 0x7a2432, 0, .739, .164, .174, .026, .017)
        part(mailbox, emblem, 0xffece0, 0, .563, .165, .123)
      }
      if (yellow) {
        const barrel = lathe([[0, 0], [.184, 0], [.224, .124], [.23, .26], [.211, .41], [.19, .481], [0, .481]], 14)
        for (const [x, z] of [[1.208, .332], [1.03, .839]]) {
          part(house, barrel, CEDAR, x, 0, z)
          for (const y of [.084, .398]) part(house, disc, IRON, x, y, z, .222, .045, .222)
          part(house, disc, HONEY, x, .48, z, .168, .011, .168)
        }
        const crate = frame(house, -.992, .224, .821, -.18)
        part(crate, box, CEDAR, 0, 0, 0, .473, .448, .468)
        for (let i = 0; i < 4; i++) {
          const face = frame(crate, 0, 0, 0, PI * i / 2)
          for (const s of [-1, 1]) part(face, box, HONEY, 0, s * (.191 - i % 2 * .005), .238, .484, .044, .045)
          beam(face, HONEY, [-.204, -.169, .246], [.205, .169, .246], .024, true)
        }
      }
    }

    // 圓拱門簷下的橙光、黃銅把手和門前墊石。
    const door = frame(home, 0, 0, timber ? .74 : 1.062)
    part(door, arch, WOOD, 0, .012, -.244, .386, .556, .321)
    part(door, arch, CEDAR, 0, .024, .072, .316, .491, .026)
    part(door, arch, LIGHT, 0, .532, .097, .207, .173, .021, glow)
    part(door, box, WOOD, 0, .615, .125, .435, .041, .039)
    part(door, ball, GOLD, .231, .379, .136, .045)
    part(door, disc, 0xc4c0b7, 0, .032, .254, .523, .064, .303)
    const trim = yellow ? YELLOW : variant === 'blue' ? 0x4fa3d9 : ORANGE
    part(door, archBand, trim, 0, .811, -.287, .595, .519, .823)
    part(door, archBand, LIGHT, 0, .811, .532, .498, .439, .018, glow)
    part(door, ball, LIGHT, 0, 1.151, .281, .097, .081, .098, glow)
    for (const s of [-1, 1]) {
      if (yellow) {
        part(door, rod, CEDAR, s * .526, .781, .129, .072, .79, .072).rotation.x = PI / 2
        part(door, disc, HONEY, s * .526, .781, .534, .053, .026, .053).rotation.x = PI / 2
        part(door, rod, WOOD, s * .526, .37, .357, .062, .74, .062)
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
  const rainbow = buildRainbow(opts.rainbow)
  root.add(rainbow)
  const resources = new Set<BufferGeometry | Material | CanvasTexture>([stoneMap, brickMap, signMap])
  root.traverse((node: Object3D) => {
    node.castShadow = node.receiveShadow = false
    node.userData.noShadow = true
    if (node instanceof Mesh) {
      resources.add(node.geometry)
      resources.add(node.material)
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
      const u = water.uniforms
      u.time.value += dt
      u.light.value = 1 - .32 * Math.max(Number(night), dusk) - .45 * dread
      fogColor.getRGB(u.fogColor.value, SRGBColorSpace)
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
      root.clear()
    },
  }
}
