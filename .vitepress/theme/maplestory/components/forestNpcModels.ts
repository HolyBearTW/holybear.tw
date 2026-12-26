import {
  Box3, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DataTexture,
  ExtrudeGeometry, Float32BufferAttribute, Group, LatheGeometry, MathUtils,
  Mesh, MeshStandardMaterial, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry,
  TubeGeometry, Vector2, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Npc3DKind =
  | 'grendel' | 'athena' | 'elfMerchant' | 'blacksmith' | 'chiefStan'
  | 'mrsMingMing' | 'potionClerk' | 'bigHeadward' | 'nursePretty' | 'fmGuide'

export interface Npc3DModelOptions {
  height?: number
  /** The merchant can stand behind a counter at the same floor origin in either mode. */
  bustOnly?: boolean
  maxAnisotropy?: number
}

export interface Npc3DModelHandle {
  readonly group: Group
  readonly headPivot: Group
  readonly headTopY: number
  update(t: number, dt: number, paused: boolean, night: boolean, lookYawOffset?: number, lookPitch?: number): void
  dispose(): void
}

const ivory = 0xfff3d9, white = 0xfffafa, gold = 0xffc350, silver = 0xcbe2ef
const red = 0xc32d36, pink = 0xff88a1, leather = 0x844727, dark = 0x4c2b24
const navy = 0x244995, sage = 0x69943a, pine = 0x235940, plum = 0x743899
const ice = 0xd8eaff, blue = 0x5496cb, ruby = 0xff2242, aqua = 0x28dfff
const sides = [-1, 1]
type Point = [number, number, number]

const styles = {
  // Hair, sunlit locks, irises, bodice, sleeves, right and left palm centres.
  grendel:     { height: 1.85, hair: 0xe0e8ef, light: white,    eye: '#417990', coat: ice,      sleeve: ice,   right: [-37, 62, 20], left: [43, 76, 19] },
  athena:      { height: 1.65, hair: 0xe6bf74, light: 0xffe6a0, eye: '#288775', coat: leather,  sleeve: dark,  right: [-29, 48, 12], left: [39, 61, 18] },
  elfMerchant: { height: 1.46, hair: 0xe79e43, light: 0xffcf6c, eye: '#985322', coat: ivory,    sleeve: ivory, right: [-4, 54, 24],  left: [4, 52, 26] },
  blacksmith:  { height: 1.48, hair: 0x552b20, light: 0x844327, eye: '#8e4a23', coat: ivory,    sleeve: ivory, right: [-39, 79, 15], left: [40, 77, 16] },
  chiefStan:   { height: 1.44, hair: 0xb2a497, light: 0xe7dbcd, eye: '#63412f', coat: ivory,    sleeve: ivory, right: [-34, 65, 20], left: [29, 45, 9] },
  mrsMingMing: { height: 1.44, hair: 0xe3b67c, light: 0xffdda9, eye: '#895128', coat: 0xffc358, sleeve: 0xffcb73, right: [-11, 66, 28], left: [7, 51, 30] },
  potionClerk: { height: 1.48, hair: 0x76391e, light: 0xa75625, eye: '#a25b22', coat: sage,     sleeve: sage,  right: [-44, 83, 19], left: [34, 56, 18] },
  bigHeadward: { height: 1.48, hair: 0xf0a321, light: 0xffd954, eye: '#935220', coat: navy,     sleeve: navy,  right: [-40, 70, 16], left: [40, 74, 17] },
  nursePretty: { height: 1.48, hair: 0xe88195, light: 0xffacb9, eye: '#915051', coat: 0xffbcc7, sleeve: 0xffb2c2, right: [-42, 74, 15], left: [14, 51, 29] },
  fmGuide:     { height: 1.52, hair: 0x63341e, light: 0x99522c, eye: '#905222', coat: red,      sleeve: ivory, right: [-40, 71, 17], left: [41, 67, 17] },
} satisfies Record<Npc3DKind, {
  height: number; hair: number; light: number; eye: string; coat: number; sleeve: number
  right: Point; left: Point
}>

// The sphere's UV seam is behind the ears. The centre of the canvas faces +Z.
function paintFace(kind: Npc3DKind, skin: number, anisotropy: number) {
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas')
  const context = canvas?.getContext('2d')
  if (!canvas || !context) {
    const tex = new DataTexture(new Uint8Array([skin >> 16, skin >> 8, skin, 255]), 1, 1)
    tex.colorSpace = SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }

  canvas.width = 1024
  canvas.height = 512
  const ctx = context
  ctx.fillStyle = '#' + skin.toString(16)
  ctx.fillRect(0, 0, 1024, 512)
  ctx.translate(512, 256)
  ctx.lineCap = 'round'
  const ink = '#402126'
  const stern = kind === 'chiefStan'
  const smith = kind === 'blacksmith'
  const shy = kind === 'mrsMingMing'
  const closed = kind === 'bigHeadward' || kind === 'nursePretty' || kind === 'grendel'
  function oval(x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  function stroke(x: number, y: number, cx: number, cy: number, ex: number, ey: number, width: number, color = ink) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(cx, cy, ex, ey)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }

  for (const side of sides) {
    ctx.save()
    ctx.scale(side, 1)
    const blush = ctx.createRadialGradient(101, 58, 1, 101, 58, 48)
    blush.addColorStop(0, stern ? '#c75a3844' : '#ff64799c')
    blush.addColorStop(1, '#ff768000')
    oval(101, 58, 48, 34, blush)
    for (let x = 91; x < 119; x += 10) stroke(x, 63, x + 2, 59, x + 5, 55, 2, '#da59588a')

    const brow = stern ? '#846c60' : smith ? '#492319' : '#874836'
    stroke(29, stern ? -13 : shy ? -43 : -29, 62, stern ? -35 : -53, 94, shy ? -24 : -34,
      stern || smith ? 14 : 5, brow)
    if (closed) {
      stroke(33, 26, 62, kind === 'bigHeadward' ? 13 : -9, 94, 21, 9)
      stroke(88, 20, 96, 19, 101, 14, 4)
    } else {
      const h = stern ? 23 : smith ? 28 : 40
      const y = stern ? 16 : 18
      oval(62, y, 35, h + 2, '#fff9f4')
      const iris = ctx.createLinearGradient(0, y - h, 0, y + h)
      iris.addColorStop(0, '#211622')
      iris.addColorStop(0.48, styles[kind].eye)
      iris.addColorStop(1, kind === 'athena' ? '#9ef7ce' : '#ffc76a')
      oval(59, y, 27, h, ink)
      oval(59, y, 24, h - 3, iris)
      oval(58, y - 4, 15, h * .72, '#311b25')
      oval(59 - side * 10, y - h * .45, 9, 10, 'white')
      oval(59 + side * 14, y + h * .47, 4, 4, 'white')
      stroke(28, stern ? 4 : 13, 60, y - h * 1.85, 97, stern ? -3 : 9, 8)
      stroke(86, -3, 98, 2, 104, -7, 5)
    }
    if (smith) {
      for (let i = 0; i < 10; i++) {
        const x = i * 12 + 5, y = 130 - i * 4 - i % 2 * 10
        stroke(x, y, x + 1, y - 3, x + 2, y - 7, 3, '#713921a8')
      }
    }
    ctx.restore()
  }
  if (smith || kind === 'fmGuide' || kind === 'potionClerk') {
    ctx.beginPath()
    ctx.moveTo(-35, 73)
    ctx.quadraticCurveTo(0, 82, 35, 73)
    ctx.bezierCurveTo(27, 118, -27, 118, -35, 73)
    ctx.fillStyle = '#7c282e'
    ctx.fill()
    oval(0, 99, 17, 6, '#ff9290')
    stroke(-27, 79, 0, 86, 27, 79, 7, 'white')
  } else {
    stroke(-24, 77, 0, stern ? 65 : shy ? 88 : 97, 24, 76, 5, '#813b36')
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = anisotropy
  return texture
}

const finishes = {
  cloth: [.85, 0], skin: [.68, 0], hair: [.48, .03], hide: [.62, .02],
  metal: [.32, .72], gem: [.25, .65], glass: [.16, .16],
}
type Finish = keyof typeof finishes

export function createNpc3DModel(kind: Npc3DKind, opts: Npc3DModelOptions = {}): Npc3DModelHandle {
  const style = styles[kind]
  const skin = kind === 'blacksmith' ? 0xefab79 : kind === 'chiefStan' ? 0xf2bd90 : 0xffd3b0
  const wizard = kind === 'grendel', chief = kind === 'chiefStan', archer = kind === 'athena'
  const merchant = kind === 'elfMerchant', prince = kind === 'bigHeadward', nurse = kind === 'nursePretty'
  const smith = kind === 'blacksmith', clerk = kind === 'potionClerk', ming = kind === 'mrsMingMing'
  const group = new Group()
  group.name = 'npc_3d_' + kind

  // Model in centimetres. Only the outer group converts these to the requested height.
  function pivot(parent: Group, name: string, x = 0, y = 0, z = 0) {
    const part = new Group()
    part.name = name
    part.position.set(x, y, z)
    parent.add(part)
    return part
  }
  const body = pivot(group, 'body')
  const headPivot = pivot(body, 'head', 0, 113, 0)
  const arms = [pivot(body, 'rightArm', -17, 75), pivot(body, 'leftArm', 17, 75)]
  const hands = [style.right, style.left].map(([x, y, z], i) =>
    pivot(arms[i], i ? 'leftHand' : 'rightHand', x - sides[i] * 17, y - 75, z))
  const [right, left] = hands
  let orb: Group | undefined
  let scissors: Group | undefined

  // Bake colour and transforms into one indexed batch per joint and surface finish.
  const batches = new Map<Group, Map<Finish, BufferGeometry[]>>()
  function part(parent: Group, geo: BufferGeometry, color: number, finish: Finish = 'cloth') {
    // Tuck hair under the hat or headband, including the locks at the nape.
    if (finish === 'hair' && (wizard || smith || kind === 'fmGuide')) {
      const pos = geo.getAttribute('position')
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
        const tuck = MathUtils.smoothstep(y, wizard ? -13 : 0, wizard ? -3 : 7)
        const r = wizard ? 35 : smith ? 34 : 33
        const factor = 1 - tuck * Math.max(0, 1 - r / Math.hypot(x, z))
        pos.setXYZ(i, x * factor, wizard ? Math.min(y, 6) : y, z * factor)
      }
      geo.computeVertexNormals()
    }
    const tint = new Color(color)
    const count = geo.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) tint.toArray(colors, i * 3)
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
    geo.deleteAttribute('uv')
    if (!geo.index) geo.setIndex(Array.from({ length: count }, (_, i) => i))
    if (!batches.has(parent)) batches.set(parent, new Map())
    const batch = batches.get(parent)!
    if (!batch.has(finish)) batch.set(finish, [])
    batch.get(finish)!.push(geo)
  }

  function oval(p: Group, color: number, at: Point, radii: Point, finish: Finish = 'cloth', roll = 0) {
    const n = Math.max(...radii) > 15 ? 24 : Math.max(...radii) > 6 ? 16 : 10
    part(p, new SphereGeometry(1, n, n / 2).scale(...radii).rotateZ(roll).translate(...at), color, finish)
  }
  function block(p: Group, color: number, at: Point, size: Point, finish: Finish, roll = 0) {
    part(p, new RoundedBoxGeometry(...size, 1, Math.min(...size) * .21).rotateZ(roll).translate(...at), color, finish)
  }
  function loop(p: Group, color: number, at: Point, rx: number, ry: number, width: number, finish: Finish = 'metal') {
    part(p, new TorusGeometry(rx, width, 6, 24).scale(1, ry / rx, 1).translate(...at), color, finish)
  }
  // Taper along a spline for curled locks, bent limbs, hems and carved handles.
  function sweep(p: Group, color: number, path: Point[], radius: number | number[], finish: Finish = 'cloth') {
    const curve = new CatmullRomCurve3(path.map(v => new Vector3(...v)))
    const segments = path.length === 2 ? 1 : (path.length - 1) * 5
    const tube = new TubeGeometry(curve, segments, typeof radius === 'number' ? radius : 1, 10)
    if (typeof radius !== 'number') {
      const pos = tube.getAttribute('position')
      const normal = tube.getAttribute('normal')
      for (let i = 0; i <= segments; i++) {
        const u = curve.getUtoTmapping(i / segments, 0) * (radius.length - 1)
        const k = Math.min(Math.floor(u), radius.length - 2)
        const delta = MathUtils.lerp(radius[k], radius[k + 1], u - k) - 1
        for (let j = i * 11; j < i * 11 + 11; j++) {
          pos.setXYZ(j, pos.getX(j) + normal.getX(j) * delta,
            pos.getY(j) + normal.getY(j) * delta, pos.getZ(j) + normal.getZ(j) * delta)
        }
      }
      tube.computeVertexNormals()
    }
    part(p, tube, color, finish)
  }

  // Radius / elevation profiles, with optional radial pleats and partial coverage for aprons.
  function lathe(p: Group, color: number, profile: [number, number][], depth = .78,
    finish: Finish = 'cloth', pleats = 0, arc = Math.PI * 2, at: Point = [0, 0, 0]) {
    const geo = new LatheGeometry(profile.map(v => new Vector2(...v)), pleats ? 64 : 28, -arc / 2, arc)
    if (pleats) {
      const pos = geo.getAttribute('position')
      for (let i = 0; i < pos.count; i++) {
        const a = Math.atan2(pos.getX(i), pos.getZ(i))
        const r = 1 + .048 * Math.cos(pleats * a)
        pos.setXYZ(i, pos.getX(i) * r, pos.getY(i), pos.getZ(i) * r)
      }
      geo.computeVertexNormals()
    }
    part(p, geo.scale(1, 1, depth).translate(...at), color, finish)
  }
  function badge(p: Group, color: number, at: Point, points: [number, number][], finish: Finish = 'metal') {
    const shape = new Shape(points.map(v => new Vector2(...v)))
    const geo = new ExtrudeGeometry(shape, { depth: 1, bevelSize: .28, bevelThickness: .35, bevelSegments: 2 })
    part(p, geo.translate(...at), color, finish)
  }
  function star(p: Group, at: Point, r: number) {
    badge(p, gold, at, Array.from({ length: 10 }, (_, i) => {
      const a = i * Math.PI / 5, length = i % 2 ? r * .51 : r
      return [Math.sin(a) * length, Math.cos(a) * length]
    }))
  }
  function bow(p: Group, color: number, at: Point, size: number) {
    const [x, y, z] = at
    for (const s of sides) {
      oval(p, color, [x + s * size * .56, y, z], [size * .57, size * .43, size * .26], 'cloth', s * .3)
      sweep(p, color, [[x, y, z], [x + s * size * .45, y - size * .8, z],
        [x + s * size * .82, y - size * 1.44, z]], [size * .16, size * .22, size * .08])
    }
    oval(p, color, at, [size * .32, size * .32, size * .32])
  }

  const faceMap = paintFace(kind, skin, opts.maxAnisotropy ?? 4)
  const faceMat = new MeshStandardMaterial({ map: faceMap, roughness: .68, emissiveMap: faceMap,
    emissive: 0xffe4ca, emissiveIntensity: 0 })
  const face = new Mesh(new SphereGeometry(1, 48, 32, -Math.PI / 2).scale(34, 31, 30), faceMat)
  face.name = 'face'
  face.castShadow = face.receiveShadow = true
  headPivot.add(face)
  const h = headPivot
  const { hair, light } = style
  oval(h, skin, [0, -10, 28], chief || wizard ? [4, 3.5, 4] : [1.65, 1.35, 1.35], 'skin')
  oval(h, hair, [0, 3, -10], [36, 33, 27], 'hair')
  oval(h, light, [0, 12, -3], [36, 26, 33], 'hair')
  for (const s of sides) {
    if (archer || merchant) {
      sweep(h, skin, [[s * 31, -6, 3], [s * 39, -3, 4], [s * 49, 6, 1]], [7, 5.5, .1], 'skin')
      sweep(h, 0xf39c85, [[s * 35, -6, 9], [s * 40, -3, 9], [s * 46, 3, 5]], [2, 2.4, 0], 'skin')
      loop(h, gold, [s * 38, -11, 6], 2, 4, .8)
      oval(h, archer ? ruby : gold, [s * 38, -14, 6], [1.5, 2, 1.5], 'gem')
    } else {
      oval(h, skin, [s * 33, -5, 0], [5.5, 7, 4.5], 'skin')
      oval(h, 0xec9c7c, [s * 35, -5, 3], [2.6, 4, 1.5], 'skin')
    }

    const bob = nurse || merchant
    const long = archer || wizard
    sweep(h, light, [[s * 15, 24, 12], [s * 29, 12, 14], [s * 31, -5, 12],
      [s * (long ? 37 : 27), long ? -36 : bob ? -25 : -15, long ? 14 : 15]], [9, 8, 5, .15], 'hair')
    if (bob || long) {
      sweep(h, hair, [[s * 24, 19, -9], [s * 32, 1, -9], [s * 33, -21, -7],
        [s * (long ? 43 : 28), long ? -37 : -28, 3]], [9, 8, 7, .4], 'hair')
    }
    if (archer || ming || chief) {
      // Centre part, with swept temples and a raised ridge on each lock.
      sweep(h, light, [[s * 2, 19, 22], [s * 10, 26, 21], [s * 24, 17, 20],
        [s * 31, 10, 16], [s * 37, 12, 8]], [4, 9, 8.6, 5, .2], 'hair')
      sweep(h, hair, [[s * 2, 19, 23], [s * 14, 18, 27], [s * 27, 8, 23],
        [s * 35, 8, 15]], [1, 3.4, 3, .1], 'hair')
    }
  }
  const longBack = archer || wizard
  for (let i = -3; i <= 3; i++) {
    const x = i * 9.5
    const z = -29 + i * i * 1.64
    const end = longBack ? -70 + Math.abs(i) * 6 : nurse || merchant ? -32 : -23
    sweep(h, i % 2 ? light : hair, [[x * .52, 30, -12], [x, 10, z], [x * 1.06, -12, z + 3],
      [x * 1.2, end * .83, z + 6], [x * 1.4 - 4, end, z + 3]], [4, 9, 8, longBack ? 8 : 6, .15], 'hair')
  }
  if (!wizard && !archer && !ming && !chief) {
    for (let i = -2; i <= 2; i++) {
      const x = 11 * i, z = 27 - i * i * 1.8
      const end = prince ? -1 + Math.abs(i) * 3 : nurse ? 6 : 5 + Math.abs(i % 2) * 2
      sweep(h, i % 2 ? hair : light, [[x * .38 + 4, 32, 7], [x * .84 + 4, 23, z - 4],
        [x, 13, z], [x + (prince ? 6 : -5), end, z + 2]], [3, prince ? 12 : 9, 7, .2], 'hair')
    }
  }

  if (chief || wizard) {
    oval(h, hair, [0, -24, 15], [25, 12, 14], 'hair')
    for (const s of sides) {
      sweep(h, hair, [[s * 31, -7, 7], [s * 23, -21, 17], [s * 4, -29, 19]], [4, 7, 7], 'hair')
      sweep(h, light, [[0, -13, 30], [s * 9, -14, 30], [s * 18, -17, 26], [s * 22, -14, 24]],
        [3.6, 4, 2.5, .1], 'hair')
    }
    for (let i = -2; i <= 2; i++) {
      const x = i * 7, end = wizard ? -65 + Math.abs(i) * 10 : -36 + Math.abs(i) * 3
      sweep(h, i % 2 ? hair : light, [[x, -21, 24], [x, -29, 24], [x * .87 + 2, end + 4, 22],
        [x - 2, end, 20]], [5, 6, 3.5, .1], 'hair')
    }
  }

  if (wizard) {
    lathe(h, ice, [[0, -7], [36, -6], [52, -9], [54, -8], [50, -6], [35, 0], [0, 0]], .91)
    lathe(h, blue, [[52, -9.1], [54.3, -8], [53.8, -7]], .91)
    lathe(h, ice, [[40, -4], [36, 8], [31, 18], [23, 29], [14, 36], [0, 37]], 1)
    sweep(h, ice, [[0, 22, 0], [6, 34, 0], [-4, 49, 0], [11, 62, 0]], [20, 14, 6, .3])
    lathe(h, blue, [[40.5, -3], [37, 7], [36, 8]], 1)
    lathe(h, gold, [[37.5, 6], [37.2, 7.6]], 1, 'metal')
    star(h, [0, 5, 40], 9)
    star(h, [11, 62, 0], 7)
  } else if (archer) {
    sweep(h, light, [[-1, 31, 0], [-6, 44, 0], [5, 52, 0], [13, 46, 0]], [4, 2, 1.3, 0], 'hair')
    for (const s of sides) {
      sweep(h, gold, [[0, 7, 31], [s * 11, 15, 31], [s * 21, 16, 28], [s * 34, 10, 16]],
        [1.7, 1.3, 1, 1.5], 'metal')
      oval(h, gold, [s * 9, 13, 32], [2.2, 5, 1.2], 'metal', -s * .85)
    }
    oval(h, gold, [0, 12, 31], [5, 7, 3], 'metal')
    oval(h, ruby, [0, 12, 34], [3.5, 5, 2], 'gem')
  } else if (smith) {
    lathe(h, red, [[34, 4], [37, 5], [38, 8], [37, 16], [35, 18], [32, 18]], .96)
    lathe(h, 0xff7561, [[38.2, 8], [38, 9]], .96)
    oval(h, red, [0, 10, -37], [7, 6, 6])
    for (const s of sides) {
      sweep(h, red, [[0, 10, -39], [s * 10, 0, -40], [s * 14, -20 + s * 5, -37]], [3, 5, 1])
    }
  } else if (ming) {
    oval(h, hair, [0, -13, -33], [20, 16, 13], 'hair')
    for (const i of [-1, 0, 1]) {
      oval(h, light, [i * 9, -13, -37], [7, 15, 9], 'hair', -.32)
    }
  } else if (clerk) {
    for (const s of sides) {
      for (let i = 0; i < 7; i++) {
        const a = i % 2 ? 1 : -1
        oval(h, a > 0 ? hair : light, [s * (30 + a * 2), -15 - i * 5, -8 + i * 2],
          [5, 7, 5.5], 'hair', s * a * .65)
      }
      sweep(h, hair, [[s * 30, -45, 5], [s * 33, -52, 8], [s * 37, -57, 7]], [3, 5, 0], 'hair')
      bow(h, red, [s * 30, -46, 10], 5)
    }
  } else if (prince) {
    for (const s of sides) {
      sweep(h, light, [[0, 31, 6], [s * 24, 28, 10], [s * 35, 11, 8], [s * 44, 14, 5]],
        [7, 12, 7, 0], 'hair')
    }
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, r = i * .82
      oval(h, i % 2 ? red : ruby, [31 + r * Math.sin(a), 13 + r * Math.cos(a), 31 - i * .48],
        [5.4, 3.7, 3.5], 'cloth', -a)
    }
    oval(h, pine, [36, 4, 22], [3, 7, 3], 'cloth', .6)
  } else if (nurse) {
    lathe(h, white, [[15, 30], [21, 32], [25, 43], [22, 45], [0, 45]], .86)
    lathe(h, pink, [[21.2, 32], [21.9, 34]], .86)
    badge(h, pink, [0, 39, 21], [[0, -5], [-5, 1], [-4, 4], [-2, 4], [0, 2], [2, 4], [4, 4], [5, 1]], 'cloth')
  } else if (kind === 'fmGuide') {
    oval(h, red, [-4, 26, -1], [36, 15, 32], 'cloth', .18)
    lathe(h, 0x922630, [[32, 12], [36, 13], [35, 18], [31, 22]], .96)
    sweep(h, ivory, [[24, 17, 23], [31, 30, 21], [43, 43, 15]], [1, 5, 0])
    sweep(h, gold, [[24, 17, 25], [32, 30, 26], [43, 43, 15]], [1, .65, 0], 'metal')
    oval(h, gold, [25, 18, 25], [4, 4, 2], 'metal')
  }

  const boot = nurse ? pink : smith ? dark : leather
  const trousers = smith ? 0x43414a : prince || nurse ? white : kind === 'fmGuide' ? 0x582930 : clerk ? leather : skin
  const bootTop = chief || nurse ? 8 : archer ? 33 : clerk ? 24 : 19
  for (const s of sides) {
    const x = s * 10
    oval(body, trousers, [x, 29, 0], [8, 22, 8.6], trousers === skin ? 'skin' : 'cloth')
    lathe(body, nurse ? 0xcc5573 : dark, [[0, 0], [8.4, 0], [9.5, 1.2], [9, 3.1], [0, 3.1]],
      1.45, 'hide', 0, Math.PI * 2, [x, 0, 4])
    oval(body, chief ? skin : boot, [x, 6, 4], [9.1, chief ? 4.2 : 6, 12.9], chief ? 'skin' : 'hide')
    if (chief || nurse) {
      oval(body, chief ? leather : white, [x, 9, 5], [9.3, 3.4, 3.6], 'hide')
      if (nurse) bow(body, pink, [x, 11, 10], 3.2)
    } else {
      lathe(body, boot, [[8.6, 5], [8, 12], [9.3, bootTop], [6, bootTop]], 1, 'hide', 0, Math.PI * 2, [x, 0, 0])
      lathe(body, 0xb3713d, [[9.3, bootTop - 4], [10, bootTop - 1], [9.6, bootTop + 1], [6, bootTop + 1]],
        1, 'hide', 0, Math.PI * 2, [x, 0, 0])
      if (clerk || archer) {
        for (const d of sides) {
          sweep(body, 0xeabc76, [[x + 4 * d, 11, 8], [x - 4 * d, 15, 8.8], [x + 4 * d, 20, 8]], .7, 'hide')
        }
      }
    }
  }

  oval(body, skin, [0, 83, 0], [11, 10, 10], 'skin')
  lathe(body, style.coat, [[0, 41], [19, 41], [20, 44], [17.5, 55], [20, 70], [20, 75], [15, 80], [8, 83], [0, 83]])
  if (!smith && !prince && kind !== 'fmGuide') {
    const hem = wizard ? 10 : chief || ming ? 15 : archer ? 37 : 29
    const radius = archer ? 28 : 32
    const skirt = ming ? leather : merchant ? 0xbad27f : style.coat
    const trim = wizard ? blue : archer || chief ? gold : nurse ? white : ivory
    const folds = archer ? 16 : 10
    lathe(body, skirt, [[15, hem + 1], [radius - 1, hem], [radius, hem + 2], [radius - 1, hem + 6],
      [25, (hem + 54) / 2], [18, 56]], .82, 'cloth', folds)
    lathe(body, trim, [[radius + .2, hem + 2], [radius - .4, hem + 5]], .82, trim === gold ? 'metal' : 'cloth', folds)
    if (wizard) {
      star(body, [0, 23, 24], 7)
      for (const s of sides) {
        sweep(body, blue, [[s * 8, 78, 12], [s * 5, 55, 15], [s * 9, 16, 25]], 1.1)
      }
    }
    if (ming || clerk || nurse || merchant) {
      lathe(body, ivory, [[30, hem + 6], [33, hem + 7], [27, (hem + 54) / 2], [20, 55],
        [20.8, 72], [20.3, 76]], .85, 'cloth', 0, 1.62)
      for (let i = -6; i <= 6; i++) {
        const a = i * .127
        oval(body, white, [32.5 * Math.sin(a), hem + 6, 27.6 * Math.cos(a)], [2.65, 2.1, 1.6])
      }
      if (nurse || ming) {
        lathe(body, white, [[20, 51], [19.5, 56]], .85)
        bow(body, white, [0, 53, -18], 12)
      }
      if (nurse) {
        for (let i = -4; i <= 4; i++) oval(body, white, [i * 3.8, 76 + Math.abs(i), 15 - i * i * .4], [3, 4, 3])
        bow(body, pink, [0, 75, 19], 7)
      }
    }
  }

  if (archer || merchant) {
    const cape = merchant ? pine : ivory
    lathe(body, cape, [[24, 67], [27, 68], [24, 75], [18, 81], [10, 83]], .79)
    lathe(body, gold, [[27.4, 67.5], [26.8, 69.5]], .79, 'metal')
    oval(body, gold, [0, 72, 20], [4, 4, 2], 'metal')
    if (merchant) {
      oval(body, pine, [0, 71, -14], [27, 15, 16])
      lathe(body, pine, [[0, 20], [33, 20], [35, 22], [31, 53], [24, 72], [10, 80]],
        .64, 'cloth', 8, Math.PI * 2, [0, 0, -15])
    } else {
      const quiver = pivot(body, 'quiver', -24, 63, -32)
      quiver.rotation.z = .45
      lathe(quiver, leather, [[0, -19], [8, -19], [9, 19], [7, 19], [7, 0]], 1, 'hide')
      for (const y of [-18, 15]) lathe(quiver, gold, [[9.2, y], [9.2, y + 3]], 1, 'metal')
      for (let i = -2; i <= 2; i++) {
        const top = 47 - i * i * 2
        sweep(quiver, leather, [[i * 2, 13, 0], [i * 5, top, 0]], .85, 'hide')
        oval(quiver, i % 2 ? ivory : aqua, [i * 5, top - 5, 0], [2.2, 6, 1.5], 'cloth', -.1 * i)
      }
    }
  } else if (chief) {
    for (const s of sides) {
      sweep(body, plum, [[-19, 44, 0], [-11, 49, s * 15], [7, 64, s * 17],
        [18, 78, s * 8], [17, 79, 0]], [6, 8, 8, 7, 5])
    }
    sweep(body, 0xad6bd0, [[-21, 42, 4], [-11, 45, 20], [9, 60, 23], [20, 74, 13]], [1, 2, 2, 0])
    oval(body, gold, [15, 71, 21], [6, 6, 3], 'metal')
    loop(body, 0xffdf91, [15, 71, 23], 4, 4, .85)
  } else if (smith) {
    lathe(body, leather, [[24, 28], [23, 41], [19, 55], [21.5, 74]], .84, 'hide', 0, 1.96)
    for (const s of sides) {
      sweep(body, leather, [[s * 11, 70, 15], [s * 13, 81, 6], [s * 12, 80, -9],
        [-s * 10, 52, -16]], 2.3, 'hide')
      oval(body, gold, [s * 11, 71, 16], [1.6, 1.6, 1], 'metal')
    }
    block(body, 0x683622, [0, 39, 20], [19, 12, 3], 'hide')
  } else if (prince) {
    for (const s of sides) {
      sweep(body, navy, [[s * 11, 72, -7], [s * 14, 50, -12], [s * 23, 24, -15]], [10, 11, .2])
      sweep(body, gold, [[s * 13, 79, 12], [s * 6, 59, 15], [s * 14, 44, 14], [s * 22, 31, -10]], 1, 'metal')
      for (const y of [49, 56, 63]) oval(body, gold, [s * 12, y, 12], [1.5, 1.5, 1.5], 'metal')
    }
    oval(body, pine, [0, 60, 13], [9, 19, 4])
    for (let i = -2; i <= 2; i++) oval(body, white, [i * 3.4, 72 + Math.abs(i) * 2, 17], [4, 9, 3], 'cloth', -i * .32)
    oval(body, gold, [0, 75, 21], [4, 5, 2], 'metal')
    oval(body, 0x15c989, [0, 75, 22], [3, 4, 2], 'gem')
  } else if (kind === 'fmGuide') {
    for (const s of sides) {
      sweep(body, gold, [[s * 12, 80, 10], [s * 2, 68, 16], [s * 2, 53, 15], [s * 13, 42, 12]], 1, 'metal')
      for (const y of [59, 64, 69]) {
        sweep(body, gold, [[s * 7, y, 15], [s * 11, y + 1, 13.5], [s * 12, y + 3, 13]], .7, 'metal')
      }
    }
    badge(body, gold, [0, 71, 17], [[0, 7], [2, 3], [4, 4], [3, 0], [7, 2], [6, -2], [8, -3],
      [1, -5], [0, -8], [-1, -5], [-8, -3], [-6, -2], [-7, 2], [-3, 0], [-4, 4], [-2, 3]])
  }

  if (smith || clerk || archer || kind === 'fmGuide') {
    lathe(body, dark, [[20, 49], [21.5, 50], [20, 56], [17, 56]], .9, 'hide')
    loop(body, gold, [0, 53, 19], 5, 3.6, 1.4)
    if (!archer) {
      block(body, leather, [-18, 46, 13], [12, 14, 8], 'hide')
      block(body, 0xb87440, [-18, 49, 17], [12, 6, 3], 'hide')
      oval(body, gold, [-18, 48, 19], [1.4, 1.4, 1], 'metal')
    }
    if (clerk) {
      for (const x of [9, 16]) {
        oval(body, x === 9 ? aqua : ruby, [x, 46, 19], [3, 4, 3], 'glass')
        block(body, gold, [x, 51, 19], [3, 3, 3], 'metal')
      }
    }
  }

  for (let i = 0; i < 2; i++) {
    const s = sides[i], arm = arms[i], hand = hands[i]
    const wrist: Point = [hand.position.x, hand.position.y, hand.position.z]
    const elbow: Point = [s * (wrist[0] * s < 0 ? 8 : 12), Math.min(-12, wrist[1] + 6), wrist[2] * .34]
    const puff = ming || nurse || clerk || kind === 'fmGuide'
    oval(arm, style.sleeve, [s * 3, -4, 1], puff ? [11, 12, 10] : [9, 10, 9])
    if (wizard || prince || merchant || archer) {
      sweep(arm, style.sleeve, [[0, 0, 0], elbow, wrist], [9, 8, wizard ? 13 : 5.8])
      oval(arm, wizard ? blue : archer ? leather : ivory, wrist, [6.5, wizard ? 10 : 6.5, 5.8])
    } else {
      sweep(arm, style.sleeve, [[0, 0, 0], elbow], [9, 7])
      oval(arm, chief ? gold : ivory, elbow, [8, 5, 7.8], chief ? 'metal' : 'cloth')
      sweep(arm, skin, [elbow, wrist], [5.7, 4.5], 'skin')
    }
    oval(hand, skin, [0, 0, 2], [6.4, 6.1, 6], 'skin')
    oval(hand, skin, [-s * 4, 2, 6], [3, 3.8, 2.8], 'skin', -s * .42)
    for (const y of [-3, 0, 3]) oval(hand, skin, [s * 1.5, y, 6], [4.3, 1.9, 2.4], 'skin')
  }

  if (wizard) {
    sweep(right, leather, [[9, -60, 1], [0, 0, 1], [-5, 17, 1], [-1, 31, 1], [-9, 38, 1],
      [-17, 32, 1], [-14, 26, 1]], [1, 2.4, 3.5, 4, 4, 3, 1], 'hide')
    oval(right, gold, [-14, 26, 1], [2.2, 2.2, 2.2], 'metal')
    orb = pivot(left, 'crystalOrb', 0, 19, 3)
    oval(orb, 0x338afa, [0, 0, 0], [9, 9, 9], 'glass')
    loop(orb, aqua, [0, 0, 0], 10, 10, .55, 'glass')
    for (const s of sides) {
      star(orb, [s * 2, 0, s * 9], 3)
      oval(orb, white, [-4, 5, s * 6.5], [1.7, 1.7, 1.7], 'glass')
    }
  } else if (archer) {
    for (const s of sides) {
      sweep(left, aqua, [[0, 0, 1], [8, s * 16, 1], [5, s * 34, 1], [-6, s * 49, 1]],
        [2, 3.4, 2.3, .3], 'glass')
      sweep(left, gold, [[0, s * 4, 3], [6, s * 14, 3], [14, s * 19, 3]], [2, 2.6, .15], 'metal')
      sweep(left, gold, [[6, s * 34, 2], [-4, s * 48, 2], [-3, s * 54, 2]], [1.2, 2, .2], 'metal')
    }
    sweep(left, ivory, [[-6, -49, 1], [-6, 49, 1]], .37)
    sweep(left, dark, [[0, -8, 1], [0, 8, 1]], 2.4, 'hide')
  } else if (smith) {
    const hammer = pivot(right, 'hammer')
    hammer.rotation.z = .38
    sweep(hammer, leather, [[0, -14, 1], [0, 33, 1]], 2.8, 'hide')
    block(hammer, 0x536078, [0, 27, 1], [27, 13, 13], 'metal')
    for (const s of sides) block(hammer, silver, [s * 12, 27, 1], [5, 15, 15], 'metal')
    oval(hammer, gold, [0, 27, 8], [2.6, 2.6, 1.2], 'metal')
    const sword = pivot(left, 'shortSword')
    sword.rotation.z = -.28
    sweep(sword, dark, [[0, -9, 1], [0, 11, 1]], 2.4, 'hide')
    oval(sword, gold, [0, -9, 1], [3.8, 3.8, 3.8], 'metal')
    badge(sword, silver, [0, 9, 0], [[-4, 0], [-4, 31], [0, 42], [4, 31], [4, 0]])
    sweep(sword, white, [[0, 11, 1.6], [0, 50, 1.6]], [1.2, 0], 'metal')
    sweep(sword, gold, [[-11, 7, 0], [0, 10, 0], [11, 7, 0]], [1, 3, 1], 'metal')
    oval(sword, ruby, [0, 10, 3], [2.4, 2.4, 1.2], 'gem')
  } else if (chief) {
    sweep(right, leather, [[0, -64, 1], [0, 0, 1], [-6, 3, 1], [-11, -3, 1]], [2, 3, 3, 2], 'hide')
    oval(right, dark, [0, -63, 1], [2.3, 2, 2.3], 'hide')
  } else if (ming || nurse) {
    const board = pivot(body, 'clipboard', nurse ? 10 : 0, 59, 24)
    board.rotation.z = nurse ? .24 : .13
    block(board, leather, [0, 0, 0], [24, 31, 3], 'hide')
    block(board, ivory, [0, 0, 1.8], [21, 28, 1], 'cloth')
    block(board, silver, [0, 13, 2.5], [11, 5, 2], 'metal')
    for (const y of [6, 0, -6]) {
      sweep(board, sage, [[-8, y, 2.6], [-6, y - 2, 2.6], [-3, y + 2, 2.6]], .65)
      sweep(board, leather, [[-1, y, 2.6], [7, y, 2.6]], .55)
    }
    if (nurse) {
      sweep(board, navy, [[11, -7, 3], [11, 11, 3]], 1, 'hide')
      sweep(board, gold, [[11, 11, 3], [11, 14, 3]], [1, .1], 'metal')
      sweep(right, gold, [[0, -9, 2], [0, 15, 2]], 1.8, 'metal')
      oval(right, silver, [0, 26, 2], [10, 14, 2.7], 'metal')
      loop(right, gold, [0, 26, 2], 10, 14, 1.6)
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8
        oval(right, gold, [11 * Math.cos(a), 15.4 * Math.sin(a) + 26, 3], [1.5, 1.5, 1.5], 'metal')
      }
      sweep(right, white, [[-5, 26, 4.6], [1, 35, 4.6]], .7)
      bow(right, pink, [0, 11, 4], 4)
    }
  } else if (clerk) {
    oval(right, ruby, [0, 10, 3], [9.5, 9.5, 9.5], 'glass')
    lathe(right, ruby, [[5, 16], [3, 19], [3, 24], [0, 24]], 1, 'glass', 0, Math.PI * 2, [0, 0, 3])
    lathe(right, gold, [[4, 21], [4, 23]], 1, 'metal', 0, Math.PI * 2, [0, 0, 3])
    oval(right, leather, [0, 24, 3], [3.5, 3, 3.5], 'hide')
    oval(right, white, [-4, 14, 10], [1.5, 2.7, 1], 'glass', -.65)
    const basket = pivot(left, 'basket', 8, -20, -3)
    lathe(basket, 0xbb6e31, [[0, -9], [11, -9], [15, 5], [13, 5], [10, -6]], .86, 'hide')
    for (let i = 0; i < 5; i++) {
      const y = i * 3 - 8, r = 12 + i
      lathe(basket, 0xe6a356, [[r, y], [r + .4, y + 1.3]], .86, 'hide')
    }
    sweep(basket, leather, [[-14, 4, 0], [-8, 21, 1], [7, 22, 1], [14, 4, 0]], 1.4, 'hide')
    for (let i = 0; i < 8; i++) {
      const x = 11 * Math.sin(i * 2.4), y = 11 + i % 3 * 3, z = 9 * Math.cos(i * 2.4)
      sweep(basket, pine, [[0, 0, 0], [x, y, z]], 1)
      oval(basket, sage, [x, y - 4, z], [2.4, 6, 2], 'cloth', x * .13)
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * .4
        oval(basket, [0xc882ff, 0xffcc35, 0x739bff][i % 3],
          [x + Math.cos(a) * 2, y + Math.sin(a) * 2, z], [1.7, 1.7, 1.7])
      }
      oval(basket, ivory, [x, y, z + 1], [1.6, 1.6, 1.6])
    }
  } else if (prince) {
    const comb = pivot(right, 'comb')
    comb.rotation.z = .46
    block(comb, 0xff6821, [0, 12, 2], [4, 39, 4], 'hide')
    for (let i = 0; i < 8; i++) block(comb, 0xff8521, [5, 9 + i * 3, 2], [10, 1.6, 2], 'hide')
    for (const s of sides) {
      const blade = pivot(left, 'scissorBlade', 0, 12, 3 + s)
      blade.rotation.z = s * .35
      if (s === 1) scissors = blade
      loop(blade, plum, [0, -11, 0], 4.5, 5, 1.5, 'hide')
      sweep(blade, gold, [[0, -7, 0], [0, 0, 0], [0, 26, 0]], [1.3, 2, .1], 'metal')
    }
    oval(left, gold, [0, 12, 6], [2, 2, 1.5], 'metal')
  } else if (kind === 'fmGuide') {
    const scroll = pivot(right, 'scroll')
    scroll.rotation.z = .33
    lathe(scroll, ivory, [[0, -17], [5, -17], [5, 18], [0, 18]], 1)
    for (const y of [-17, 16]) lathe(scroll, gold, [[5.5, y], [5.5, y + 2]], 1, 'metal')
    lathe(scroll, red, [[5.2, 5], [5.2, 9]], 1)
    bow(scroll, red, [0, 8, 5], 4)
    lathe(left, 0x932238, [[0, -30], [10, -29], [14, -24], [13, -16], [5, -5], [5, 3],
      [9, 10], [0, 10]], .92, 'cloth', 8)
    lathe(left, gold, [[6, -6], [6, -3]], .95, 'metal')
    loop(left, gold, [0, -19, 12], 6, 6, 1.2)
    star(left, [0, -19, 13], 4)
    for (const s of sides) sweep(left, gold, [[0, -4, 6], [s * 7, -9, 10], [s * 11, -18, 10]], .85, 'metal')
  }

  const materials = new Map<Finish, MeshStandardMaterial>()
  const geometries = [face.geometry]
  for (const [joint, surfaces] of batches) {
    for (const [finish, pieces] of surfaces) {
      const [roughness, metalness] = finishes[finish]
      if (!materials.has(finish)) {
        const glow = finish === 'glass'
        const mat = new MeshStandardMaterial({
          roughness, metalness, vertexColors: true,
          emissive: glow ? (clerk ? ruby : wizard ? 0x227dff : aqua) : 0xffdbad,
          emissiveIntensity: glow ? .48 : 0,
        })
        materials.set(finish, mat)
      }
      const geometry = mergeGeometries(pieces)!
      for (const piece of pieces) piece.dispose()
      geometries.push(geometry)
      const mesh = new Mesh(geometry, materials.get(finish))
      mesh.name = joint.name + '_' + finish
      mesh.castShadow = mesh.receiveShadow = true
      joint.add(mesh)
    }
  }
  batches.clear()

  const headTopY = opts.height ?? style.height
  group.scale.setScalar(headTopY / new Box3().setFromObject(headPivot, true).max.y)
  const phase = Object.keys(styles).indexOf(kind) * 1.37
  let previousNight = false
  return {
    group, headPivot, headTopY,
    update(t, dt, paused, night, lookYawOffset = 0, lookPitch = 0) {
      if (night !== previousNight) {
        previousNight = night
        faceMat.emissiveIntensity = night ? .19 : 0
        for (const [finish, mat] of materials) {
          mat.emissiveIntensity = finish === 'glass' ? (night ? .8 : .48) : night ? .047 : 0
        }
      }
      if (paused) return
      const breath = Math.sin(t * 2.1 + phase)
      const gesture = Math.sin(t * 1.55 + phase)
      body.scale.y = 1 + breath * .006
      const ease = 1 - Math.exp(-9 * dt)
      h.rotation.y += (MathUtils.clamp(lookYawOffset, -.65, .65) - h.rotation.y) * ease
      const nod = merchant ? .055 * (1 + gesture) : .014 * breath
      h.rotation.x += (MathUtils.clamp(lookPitch, -.21, .24) + nod - h.rotation.x) * ease
      arms[0].rotation.x = chief || wizard ? 0 : gesture * (smith || clerk ? .085 : .027)
      arms[1].rotation.x = .026 * Math.sin(t * 1.83 + phase)
      if (orb) {
        orb.position.y = 19 + 1.8 * breath
        orb.rotation.y = t * .83
      }
      if (scissors) scissors.rotation.z = .25 + .19 * Math.sin(t * 3.1)
    },
    dispose() {
      group.removeFromParent()
      for (const geo of geometries) geo.dispose()
      for (const mat of materials.values()) mat.dispose()
      faceMat.dispose()
      faceMap.dispose()
    },
  }
}
