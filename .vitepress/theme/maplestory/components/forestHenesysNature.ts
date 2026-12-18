import {
  BufferGeometry, ClampToEdgeWrapping, Color, DoubleSide, Float32BufferAttribute,
  Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry,
  Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, type Texture,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import grassUrl from '../assets/pbr/grass-tuft.webp?url'
import flowerUrl from '../assets/pbr/flower-tuft.webp?url'
import leafUrl from '../assets/pbr/leaf-olive-spray.webp?url'
import canopyUrl from '../assets/pbr/leaf-canopy-huge.webp?url'
import ivyUrl from '../assets/pbr/ivy-wall-drape.webp?url'
import vineUrl from '../assets/pbr/hanging-vine.webp?url'
import { CUPID_PARK_FLOWER_BEDS, CUPID_PARK_TREE_ANCHORS } from './forestCupidPark'
import { HERO_HOUSE_CANOPY_ANCHORS } from './forestHeroMushroomHouse'
import {
  HENESYS_BRIDGES, HENESYS_BUILDINGS, HENESYS_TREES, isInBuildingFootprint, northWallZ,
  sampleHenesysGroundY, samplePathDist, sampleRiverInfo,
} from './forestHenesysWorld'

export type NatureTier = 'high' | 'mid' | 'low'
export interface HenesysNatureHandle {
  update(t: number, gust: number, paused: boolean): void
  setTier(tier: NatureTier): void
  dispose(): void
}

type PbrLike = { create(opts: Record<string, unknown>): MeshStandardMaterial }

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = seed + 0x6D2B79F5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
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

function pushCyl(pos: number[], nrm: number[], col: number[], idx: number[], ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1: number, cr: number, cg: number, cb: number) {
  const dx = bx - ax
  const dy = by - ay
  const dz = bz - az
  const len = Math.hypot(dx, dy, dz) || 1
  const ux = dx / len
  const uy = dy / len
  const uz = dz / len
  const hx = Math.abs(uy) > 0.9 ? 1 : 0
  const hy = Math.abs(uy) > 0.9 ? 0 : 1
  let sx = uy * 0 - uz * hy
  let sy = uz * hx - ux * 0
  let sz = ux * hy - uy * hx
  const sl = Math.hypot(sx, sy, sz) || 1
  sx /= sl; sy /= sl; sz /= sl
  const tx = uy * sz - uz * sy
  const ty = uz * sx - ux * sz
  const tz = ux * sy - uy * sx
  const sides = 6
  const base = pos.length / 3
  for (let i = 0; i <= sides; i++) {
    const a = i / sides * Math.PI * 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    const ox = sx * c + tx * s
    const oy = sy * c + ty * s
    const oz = sz * c + tz * s
    pos.push(ax + ox * r0, ay + oy * r0, az + oz * r0, bx + ox * r1, by + oy * r1, bz + oz * r1)
    nrm.push(ox, oy, oz, ox, oy, oz)
    col.push(cr, cg, cb, cr * 0.86, cg * 0.9, cb * 0.78)
  }
  for (let i = 0; i < sides; i++) {
    const v = base + i * 2
    idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
  }
}

function loadCard(url: string, mat: MeshStandardMaterial, textures: Set<Texture>, aniso: number) {
  if (typeof document === 'undefined') return
  mat.visible = false
  const card = new TextureLoader().load(url, tex => {
    if (!textures.has(tex)) return
    tex.colorSpace = SRGBColorSpace
    tex.wrapS = ClampToEdgeWrapping
    tex.wrapT = ClampToEdgeWrapping
    tex.anisotropy = aniso
    mat.map = tex
    mat.alphaToCoverage = true
    mat.visible = true
    mat.needsUpdate = true
  })
  textures.add(card)
}

function windify(mat: MeshStandardMaterial, time: { value: number }, amp: number, invertH = false) {
  mat.customProgramCacheKey = () => `wind-card-${amp}-${invertH}`
  mat.onBeforeCompile = shader => {
    shader.uniforms.uWind = time
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      `#include <normal_fragment_begin>
       normal = normalize(mat3(viewMatrix) * vec3(0., 1., 0.));`)
    shader.vertexShader = `uniform float uWind;\n${shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float h = ${invertH ? '1.0 - uv.y' : 'uv.y'};
       float phase = 0.0;
       #ifdef USE_INSTANCING
         phase = instanceMatrix[3].x * 1.37 + instanceMatrix[3].z * 1.91;
       #endif
       transformed.x += sin(uWind * 1.7 + phase + position.y * 3.0) * ${amp.toFixed(3)} * h;
       transformed.z += cos(uWind * 1.3 + phase * 0.83 + position.x) * ${(amp * 0.65).toFixed(3)} * h;`,
    )}`
  }
}

export function addHenesysNature(
  parent: Object3D,
  opts: { tier: NatureTier; maxAnisotropy?: number; pbr?: PbrLike; canopyParent?: Object3D },
): HenesysNatureHandle {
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
  const mats: MeshStandardMaterial[] = []
  const meshes: InstancedMesh[] = []
  const wind = { value: 0 }
  const make = (roughness: number, alphaTest: number) => {
    const material = new MeshStandardMaterial({ roughness, metalness: 0, alphaTest, side: DoubleSide, depthWrite: true })
    mats.push(material)
    return material
  }
  const grassMat = make(0.86, 0.42)
  const flowerMat = make(0.8, 0.35)
  const leafMat = make(0.78, 0.4)
  const canopyMat = make(0.74, 0.28)
  const ivyMat = make(0.8, 0.3)
  const vineMat = make(0.8, 0.3)
  windify(grassMat, wind, 0.16)
  windify(flowerMat, wind, 0.08)
  windify(leafMat, wind, 0.07)
  windify(canopyMat, wind, 0.08)
  windify(vineMat, wind, 0.1, true)
  loadCard(grassUrl, grassMat, textures, aniso)
  loadCard(flowerUrl, flowerMat, textures, aniso)
  loadCard(leafUrl, leafMat, textures, aniso)
  loadCard(canopyUrl, canopyMat, textures, aniso)
  loadCard(ivyUrl, ivyMat, textures, aniso)
  loadCard(vineUrl, vineMat, textures, aniso)

  const barkPos: number[] = []
  const barkN: number[] = []
  const barkC: number[] = []
  const barkI: number[] = []
  const leaves: Matrix4[] = []
  const bigLeaves: Matrix4[] = []
  const dummy = new Object3D()
  const placeLeaf = (list: Matrix4[], x: number, y: number, z: number, w: number, h: number, yaw: number, tilt: number) => {
    dummy.position.set(x, y, z)
    dummy.rotation.set(tilt, yaw, 0)
    dummy.scale.set(w, h, 1)
    dummy.updateMatrix()
    list.push(dummy.matrix.clone())
  }
  const grow = (x: number, ground: number, z: number, scale: number, seed: number) => {
    const rand = mulberry32(seed)
    const height = (3.4 + rand() * 1.6) * scale
    const top = ground + height * 0.62
    pushCyl(barkPos, barkN, barkC, barkI, x, ground - 0.15, z, x, top, z, 0.16 * scale, 0.07 * scale, 0.38, 0.26, 0.16)
    for (let b = 0; b < 4; b++) {
      const yaw = rand() * Math.PI * 2
      const lift = 0.35 + rand() * 0.45
      const len = (1.1 + rand() * 0.9) * scale
      const bx = x + Math.sin(yaw) * len
      const by = top - 0.2 + lift
      const bz = z + Math.cos(yaw) * len
      pushCyl(barkPos, barkN, barkC, barkI, x, top - 0.15, z, bx, by, bz, 0.05 * scale, 0.025 * scale, 0.32, 0.22, 0.14)
      // Anchor the crown around the branch tip even when seen edge-on from below.
      for (let k = 0; k < 3; k++) {
        placeLeaf(bigLeaves, bx, by - .59 * scale, bz, 2.05 * scale, 1.46 * scale, yaw + k * Math.PI / 3, -.16)
      }
      const count = 10 + Math.floor(rand() * 6)
      for (let i = 0; i < count; i++) {
        const jx = bx + (rand() - 0.5) * .82 * scale
        const jy = by + (rand() - .92) * .63 * scale
        const jz = bz + (rand() - 0.5) * .82 * scale
        const big = rand() > 0.72
        placeLeaf(big ? bigLeaves : leaves, jx, jy, jz, (big ? 1.85 : 0.96) * scale, (big ? 1.35 : 0.72) * scale, rand() * Math.PI, -0.4 + rand() * 0.5)
      }
    }
  }

  HENESYS_TREES.forEach((tree, i) => grow(tree.x, sampleHenesysGroundY(tree.x, tree.z), tree.z, tree.scale, 1000 + i * 17))
  const park = HENESYS_BUILDINGS.park
  const sy = Math.sin(park.yaw)
  const cy = Math.cos(park.yaw)
  CUPID_PARK_TREE_ANCHORS.forEach((anchor, i) => {
    const x = park.x + anchor.x * cy + anchor.z * sy
    const z = park.z - anchor.x * sy + anchor.z * cy
    grow(x, park.y, z, anchor.scale, 4000 + i * 13)
  })

  const barkGeo = new BufferGeometry()
  barkGeo.setAttribute('position', new Float32BufferAttribute(barkPos, 3))
  barkGeo.setAttribute('normal', new Float32BufferAttribute(barkN, 3))
  barkGeo.setAttribute('color', new Float32BufferAttribute(barkC, 3))
  barkGeo.setIndex(barkI)
  geos.push(barkGeo)
  const barkMat = opts.pbr
    ? opts.pbr.create({ kind: 'wood-bark', vertexColors: true, roughness: 0.9, metalness: 0, tileScale: 0.55, color: 0x6b4630 })
    : new MeshStandardMaterial({ color: 0x6b4630, vertexColors: true, roughness: 0.9 })
  mats.push(barkMat)
  const trunks = new Mesh(barkGeo, barkMat)
  trunks.castShadow = true
  trunks.receiveShadow = true
  root.add(trunks)

  // Tier counts draw a prefix. Shuffle once without disturbing the placement seed.
  const shuffle = mulberry32(20261219)
  const mixInstances = (items: Matrix4[]) => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(shuffle() * (i + 1))
      ;[items[i], items[j]] = [items[j], items[i]]
    }
  }
  const spawn = (geo: BufferGeometry, material: MeshStandardMaterial, items: Matrix4[], name: string) => {
    const mesh = new InstancedMesh(geo, material, Math.max(1, items.length))
    mesh.name = name
    mesh.count = items.length
    mesh.frustumCulled = false
    mesh.castShadow = name.includes('leaf') || name.includes('canopy')
    mesh.receiveShadow = false
    items.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
    mesh.instanceMatrix.needsUpdate = true
    geos.push(geo)
    meshes.push(mesh)
    return mesh
  }
  mixInstances(leaves)
  mixInstances(bigLeaves)
  const leafGeo = card('bottom')
  const canopyGeo = card('bottom')
  const leafMesh = spawn(leafGeo, leafMat, leaves, 'henesys-leaf')
  const canopyMesh = spawn(canopyGeo, canopyMat, bigLeaves, 'henesys-canopy')
  root.add(leafMesh, canopyMesh)

  const heroCards: Matrix4[] = []
  for (const anchor of HERO_HOUSE_CANOPY_ANCHORS) {
    const n = Math.round(28 * anchor.density)
    for (let i = 0; i < n; i++) {
      const x = anchor.x + (rng() * 2 - 1) * anchor.rx
      const y = anchor.y + (rng() * 2 - 1) * anchor.ry
      const z = anchor.z + (rng() * 2 - 1) * anchor.rz
      placeLeaf(heroCards, x, y, z, 0.85 + rng() * 0.45, 0.55 + rng() * 0.35, rng() * Math.PI * 2, -0.6 + rng() * 0.4)
    }
  }
  // Low, overlapping sprays around the windows leave the bridge and door clear.
  const beds: Matrix4[] = []
  const garden = mulberry32(31209)
  for (const [x, z] of [[-4.35, 4.25], [4.35, 4.25], [-2.6, 10], [2.7, 10], [.2, 10.4]]) {
    for (let i = 0; i < 14; i++) {
      const px = x + (garden() - .5) * 1.35, pz = z + (garden() - .5) * .95
      const base = sampleHenesysGroundY(px, pz)
      placeLeaf(beds, px, base - .07, pz, 1.1, .58 + garden() * .54, garden() * Math.PI, -.28)
    }
  }
  canopyRoot.add(spawn(card('bottom'), leafMat, beds, 'cabin-leaf'))
  const heroMesh = spawn(card('bottom'), canopyMat, heroCards, 'hero-canopy')
  canopyRoot.add(heroMesh)

  const grassMats: Matrix4[] = []
  const flowerMats: Matrix4[] = []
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
    for (const ang of [0.88, 1.98, 2.5497, -1.04]) {
      if (Math.hypot(lx - Math.sin(ang) * 3.75, lz + 0.2 - Math.cos(ang) * 3.75) < 0.95) return true
    }
    if (Math.abs(Math.hypot(lx, lz) - 5.35) < margin + 0.15) return true
    for (const bed of CUPID_PARK_FLOWER_BEDS) {
      if (Math.hypot(lx - bed.x, lz - bed.z) < 1.05 + margin * 0.5) return true
    }
    return false
  }
  for (let z = 3.4; z <= 45; z += 0.5) {
    for (let x = -36; x <= 36; x += 0.5) {
      const jx = x + (rng() - 0.5) * 0.28
      const jz = z + (rng() - 0.5) * 0.28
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
      dummy.position.set(jx, y, jz)
      dummy.rotation.set(0, rng() * Math.PI, 0)
      const s = 0.42 + rng() * 0.38
      dummy.scale.set(s, s * (0.75 + rng() * 0.5), s)
      dummy.updateMatrix()
      if (rng() > 0.86) flowerMats.push(dummy.matrix.clone())
      else grassMats.push(dummy.matrix.clone())
    }
  }
  mixInstances(grassMats)
  mixInstances(flowerMats)
  const grassMesh = spawn(crossedTuft(), grassMat, grassMats, 'henesys-grass')
  const flowerMesh = spawn(crossedTuft(), flowerMat, flowerMats, 'henesys-flower')
  root.add(grassMesh, flowerMesh)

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
    new Vector2(.075, -.06), new Vector2(.1, .06), new Vector2(.062, .19), new Vector2(.082, .24),
  ], 10), 0xffebbb)
  tint(new LatheGeometry([
    new Vector2(0, .23), new Vector2(.17, .19), new Vector2(.205, .22), new Vector2(.17, .296),
    new Vector2(.1, .35), new Vector2(0, .37),
  ], 14), 0xf87823)
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * .4
    tint(new SphereGeometry(.037, 8, 5).scale(1.2, .36, 1).rotateX(.66)
      .translate(0, .318, .135).rotateY(a), 0xffefcb)
  }
  const maple = new Shape([
    [0, 0], [-.024, .08], [-.102, .10], [-.078, .134], [-.144, .196], [-.062, .18],
    [-.086, .27], [-.03, .22], [0, .338], [.03, .22], [.086, .27], [.062, .18],
    [.144, .196], [.078, .134], [.102, .10], [.024, .08],
  ].map(([x, y]) => new Vector2(x, y)))
  for (let i = 0; i < 6; i++) {
    const leaf = new ShapeGeometry(maple)
    const p = leaf.attributes.position
    for (let j = 0; j < p.count; j++) p.setZ(j, .48 * Math.abs(p.getX(j)) - .8 * p.getY(j) ** 2)
    leaf.computeVertexNormals()
    leaf.rotateX(i % 2 ? 1.06 : 1.34).translate(0, -.02, .054).rotateY(i * Math.PI / 3)
    tint(leaf, [0xd93518, 0xbd241a, 0xff6e1e][i % 3])
  }
  const clusters: Matrix4[] = []
  for (const bed of CUPID_PARK_FLOWER_BEDS) {
    const x = park.x + bed.x * cy + bed.z * sy
    const z = park.z - bed.x * sy + bed.z * cy
    // 矮磚花圃的土面高於公園地面約 0.15 m。
    for (const [dx, dz, scale] of [[0, -.1, 1.18], [-.29, .14, .76], [.28, .12, .86]]) {
      dummy.position.set(x + dx, park.y + .145, z + dz)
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
      if (overlapsStone(x, z, .44) || Math.hypot(x - park.x, z - park.z) > 4.95) continue
      dummy.position.set(x, sampleHenesysGroundY(x, z), z)
      dummy.rotation.set(0, angle, 0)
      dummy.scale.setScalar(.75 + rng() * .55)
      dummy.updateMatrix()
      clusters.push(dummy.matrix.clone())
    }
  }
  const clusterMat = opts.pbr
    ? opts.pbr.create({ kind: 'mushroom-cap', vertexColors: true, roughness: 0.78, metalness: 0, normalScale: 0.4, tileScale: 2.4, albedoStrength: 0.5, subsurface: 0.12 })
    : (() => { const m = make(.78, 0); m.vertexColors = true; return m })()
  if (opts.pbr) mats.push(clusterMat)
  const mushrooms = spawn(mergeGeometries(sprig)!, clusterMat, clusters, 'henesys-maple-mushrooms')
  for (const part of sprig) part.dispose()
  mushrooms.castShadow = mushrooms.receiveShadow = true
  root.add(mushrooms)

  const vines: Matrix4[] = []
  for (let x = -28; x <= 28; x += 1.8) {
    const z = northWallZ(x)
    if (Math.hypot(x, z + 0.15 - 5.55) < 5.0) continue
    const y = sampleHenesysGroundY(x, z) - .03
    for (let k = 0; k < 2; k++) {
      dummy.position.set(x + (rng() - 0.5) * 0.4, y, z - .18)
      dummy.rotation.set(0.15, rng() * 0.4, 0)
      dummy.scale.set(0.7, 1.1 + rng() * 0.6, 1)
      dummy.updateMatrix()
      vines.push(dummy.matrix.clone())
    }
  }
  const vineMesh = spawn(card('top'), vineMat, vines.filter((_, i) => i % 2 === 0), 'henesys-vine')
  const ivyMesh = spawn(card('top'), ivyMat, vines.filter((_, i) => i % 2 === 1), 'henesys-ivy')
  root.add(vineMesh, ivyMesh)

  const counts = {
    grass: { high: grassMats.length, mid: Math.ceil(grassMats.length * 0.62), low: Math.ceil(grassMats.length * 0.28) },
    flower: { high: flowerMats.length, mid: Math.ceil(flowerMats.length * 0.6), low: Math.ceil(flowerMats.length * 0.3) },
    leaf: { high: leaves.length, mid: Math.ceil(leaves.length * 0.7), low: Math.ceil(leaves.length * 0.4) },
    canopy: { high: bigLeaves.length, mid: Math.ceil(bigLeaves.length * 0.7), low: Math.ceil(bigLeaves.length * 0.76) },
  }
  const applyTier = (tier: NatureTier) => {
    grassMesh.count = counts.grass[tier]
    flowerMesh.count = counts.flower[tier]
    leafMesh.count = counts.leaf[tier]
    canopyMesh.count = counts.canopy[tier]
  }
  applyTier(opts.tier)
  let gust = 0
  return {
    update(t: number, nextGust: number, paused: boolean) {
      if (!paused) wind.value = t
      gust = nextGust
      grassMat.userData.gust = gust
    },
    setTier: applyTier,
    dispose() {
      root.removeFromParent()
      canopyRoot.removeFromParent()
      for (const geo of geos) geo.dispose()
      for (const material of mats) {
        if (material !== barkMat) material.dispose()
      }
      for (const tex of textures) tex.dispose()
      textures.clear()
    },
  }
}
