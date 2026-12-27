import {
  ClampToEdgeWrapping, CylinderGeometry, DoubleSide, Euler, Group, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, RepeatWrapping, Scene, SRGBColorSpace,
  TextureLoader, Vector3, type BufferGeometry, type Texture,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { TrailDetails } from './forestVillage'
import type { Put } from './forestScene'
import leafCanopyHugeUrl from '../assets/pbr/leaf-canopy-huge.webp?url'
import leafClusterUrl from '../assets/pbr/leaf-cluster-a.webp?url'
import barkGreenUrl from '../assets/trees-bark-green.webp?url'

const LENGTH = 24, START = -30
const WOOD = [0x8b5036, 0x76422d, 0xa86b42, 0x6f5544, 0x965d3b]
const rand = (n: number) => Math.abs(Math.sin(n * 127.1 + 31.7) * 43758.5453) % 1
/** 棧道高度：自主吊橋緩緩上坡，進入林道後維持水平。 */
export const deckHeight = (z: number) => .3 - 2.03 * Math.max(0, Math.min(1, (z + 9) / 8.7))

// x, z, 沿用的巨木編號, 旋轉。-17 到 -23 之間留空給霧層。
const TREES = [
  [-4.9, -4, 8, .4], [5, -7.5, 9, 2.2], [-5.3, -12, 9, 4], [4.9, -15, 8, 5.2],
  [10.5, -4, 7, 1], [-11, -8.5, 6, 2], [11.5, -13.5, 6, 3.6], [-17.5, -14, 7, .6]
]

export type TrailTagFn = (
  group: 'roof' | 'timber' | 'metal' | 'plaster' | 'brick' | 'wood' | 'stone' | 'plank' | 'foliage' | 'mushroom' | 'fabric' | 'smoke' | 'emissive'
) => Put

/** 林間木棧道：木板、托樑、繩欄、提燈、苔叢，以及直入谷底的支柱。 */
export function addDeck(put: Put, from: number, to: number, height: (z: number) => number, tag: TrailTagFn, details: TrailDetails) {
  const timber = tag ? tag('timber') : put
  const metal = tag ? tag('metal') : put
  const addPost = (x: number, y: number, z: number, cap: boolean) => {
    timber('log', 0x664436, x, y + .36, z, .15, 1.2, .15)
    details.ropeCollar(x, y + .78, z, .2, .09, .2)
    if (!cap) return
    metal('log', 0xd99b43, x, y + .90, z, .168, .045, .168)
    timber('ball', 0x76422d, x, y + .98, z, .175, .09, .175)
  }
  const addLantern = (x: number, y: number, z: number, dir: number) => {
    const lx = x + dir * .24
    timber('log', 0x664436, x, y + 1.3, z, .11, 1.1, .11)
    metal('log', 0xd99b43, x, y + 1.68, z, .132, .042, .132)
    metal('ball', 0xd99b43, x, y + 1.89, z, .13, .13, .13)
    timber('box', 0x543227, x + dir * .12, y + 1.8, z, .34, .07, .07)
    metal('cone', 0xd99b43, lx, y + 1.68, z, .30, .15, .30)
    details.lanternGlow(lx, y + 1.50, z, .21, .27, .21)
    metal('log', 0xd99b43, lx, y + 1.355, z, .17, .042, .17)
    metal('ball', 0xd99b43, lx, y + 1.31, z, .068, .068, .068)
  }
  // 循環段會跟著整組巨木左右鏡像，入口則銜接村落後方的兩棵樹。
  if (from === 0) {
    details.house(TREES[0][0], TREES[0][1], .74, .93, true)
    details.house(TREES[3][0], TREES[3][1], 2.32, .8, false)
  } else {
    details.house(-4.4, -18, 2.16, .78, false)
    // 原東側 (4.6, -24) 裝飾樹屋實際落於 (3.75, 0.56, -20.85)，會正擋魔法森林圖書館星輝魔導木橋，故移除讓位。
  }

  const along = (color: number, x: number, rise: number, z: number, end: number, size: number) => {
    const y = height(z), dy = height(end) - y, dz = end - z
    put('log', color, x, y + rise + dy / 2, z + dz / 2, size, Math.hypot(dy, dz), size, 0, 0, Math.atan2(dz, dy))
  }
  const ropeAlong = (x: number, rise: number, z: number, end: number, size: number) => {
    const span = Math.abs(end - z)
    const segs = 3
    // 3 段式重力懸鏈：標準 3m 跨距中段自然下垂 0.09..0.13m，消除筆直鋼棍感。
    const sag = (0.09 + rand(z * 7.3 + x * 13.1 + rise * 19.7) * 0.04) * Math.min(1, span / 2.6)
    let py = height(z) + rise, pz = z
    for (let k = 1; k <= segs; k++) {
      const u = k / segs
      const nz = z + (end - z) * u
      const ny = height(nz) + rise - 4 * u * (1 - u) * sag
      details.rope(x, py, pz, x, ny, nz, size)
      py = ny
      pz = nz
    }
  }
  for (let i = 0; i < (from - to) / .3; i++) {
    const z = from - i * .3
    const plankTint = WOOD[Math.floor(rand(i + 37) * 5)]
    // 入口段右側延伸到繩梯，從 z=-10.8 起留出上下梯的空間。
    if (from !== 0 && i >= 30 && i <= 40) {
      const left = i >= 33 && i <= 35 ? -1.5 : -1.7
      const right = i < 35 ? 4.3 : 2.78
      put('plank', plankTint, (right + left) / 2, .25, z, right - left, .1, .27)
      if (i >= 35) put('plank', WOOD[Math.floor(rand(i + 73) * 5)], 4.12, .25, z, .36, .1, .27)
      continue
    }
    // 循環段的 z=-18 到 -21 加寬成平台，BOSS 就站在這裡。
    const wide = from === 0 && i >= 60 && i <= 70
    // 入口斜坡沿坡面每板約 .308 m，板面對齊並留約 4 mm 縫，避免遠看時板側忽隱忽現。
    const rise = height(z - .3) - height(z)
    const slope = rise > 0
    put('plank', plankTint, (rand(i) - .5) * .12, height(z) - .05 + (slope ? 0 : (rand(i + 9) - .5) * .02),
      z, (wide ? 7.9 : 3.3) + rand(i + 4) * .2, .09, slope ? .304 : .27,
      slope ? 0 : (rand(i + 2) - .5) * .015, 0, Math.atan2(rise, .3))
  }
  for (let z = from, i = 0; z > to + .1; z -= 3, i++) {
    const end = Math.max(to, z - 3), y = height(z)
    put('log', 0x543227, 0, y - .42, z - .2, .26, 4.1, .26, Math.PI / 2)
    for (const side of [-1, 1]) {
      along(0x543227, side * 1.25, -.2, z, end, .2)
      if (from !== 0 && i === 3 && side === 1) {
        for (const x of [2.65, 4.12]) {
          along(0x543227, x, -.2, z, end, .2)
          for (const pz of [z, end]) {
            addPost(x, y, pz, !(x === 4.12 && pz === z))
          }
        }
        for (const pz of [z, z - 1.15]) {
          put('log', 0x543227, 2.7, y - .39, pz, .2, 3.1, .2, Math.PI / 2)
        }
        put('log', 0x543227, 2.7, y - .39, end, .15, 3.1, .15, Math.PI / 2)
        for (const pz of [z, end]) put('log', 0x664436, 2.75, y - 1.3, pz, .15, 2.9, .15, -.86)
        for (const rise of [.45, .78]) {
          details.rope(1.66, y + rise, z, 4.12, y + rise, z, .05)
          details.rope(1.66, y + rise, end, 2.65, y + rise, end, .05)
          ropeAlong(4.12, rise, z, end, .05)
        }
        // 右側支平台入口前柱補一盞暖燈，從主路中段即可望見入口與繩梯動線。
        addLantern(4.12, y, z, -1)
      } else if (from !== 0 && i === 3 && side === -1) {
        // 左側對齊左林間繩梯開缺口並補立柱（南柱置於 -9.90 避開停靠點下方 0.1m 近裁面），讓護繩不攔腰切穿。
        for (const pz of [-9.9, -11.06]) {
          addPost(-1.66, y, pz, false)
        }
        for (const rise of [.45, .78]) {
          ropeAlong(-1.66, rise, z, -9.9, .05)
          ropeAlong(-1.66, rise, -11.06, end, .05)
        }
      } else if (from !== 0 && side === 1 && (i === 6 || i === 7)) {
        // 橋口跨過原本 z = -21.3 的立柱。
        const edge = i === 6 ? -19 : -21.4
        for (const rise of [.45, .78]) ropeAlong(1.66, rise, i === 6 ? z : edge, i === 6 ? edge : end, .05)
        addPost(1.66, height(edge), edge, true)
        if (i === 7) continue
      } else if (from === 0 && i === 6) {
        along(0x543227, side * 3.7, -.2, z, end, .2)
        for (const rise of [.45, .78]) ropeAlong(side * 3.85, rise, z, end, .05)
        for (const pz of [z, end]) {
          put('log', 0x543227, side * 2.7, y - .39, pz, .22, 2.4, .22, Math.PI / 2)
          put('log', 0x664436, side * 2.75, y - 1.3, pz, .15, 2.9, .15, side * -.86)
          addPost(side * 3.85, y, pz, pz !== z)
          for (const rise of [.45, .78]) details.rope(side * 1.66, y + rise, pz, side * 3.85, y + rise, pz, .05)
        }
        addLantern(side * 3.85, y, z, -side)
      } else {
        for (const rise of [.45, .78]) ropeAlong(side * 1.66, rise, z, end, .05)
      }
      // 北門段（入口棧道 i=2，z≈-6.3）不立大燈柱，避免與新門柱／吊燈打架，只留欄柱帽。
      const hasLantern = (i + (side > 0 ? 1 : 0)) % 2 === 0 && !(from !== 0 && i === 2)
      addPost(side * 1.66, y, z, !hasLantern)
      // 支柱延伸到谷底視線之外，並以斜撐相連。加寬平台的斜撐也要落在支柱上。
      if (i % 2 === 0 || i === (from === 0 ? 7 : 3)) {
        put('log', 0x543227, side * 1.75, y - 9.4, z - .2, .34, 18, .34)
        put('log', 0x664436, 0, y - 2.1, z - .2, .15, 4.7, .15, side * .86)
        details.pillarFern(side * 1.75, y - .55, z - .05, i * 3 + (side > 0 ? 1 : 0))
      }
      const mossZ = z - .5
      if (!(from !== 0 && (i === 3 || (side === 1 && i === 6))) && !(from === 0 && i === 6)) {
        const rhythm = Math.floor(rand(i * 19 + (side > 0 ? 7 : 23) + (from === 0 ? 41 : 0)) * 4)
        if (rhythm === 0) details.planter(side, height(mossZ), mossZ, i)
        else if (rhythm === 1) details.mossBranch(side, height(mossZ), mossZ, i)
        else if (rhythm === 2) details.hangingVine(side, height(mossZ), mossZ, i)
        else details.glowMushrooms(side, height(mossZ), mossZ, i)
      }
      if (!hasLantern) continue
      addLantern(side * 1.66, y, z, -side)
    }
  }
  details.finish()
}

/** 建立循環林道共享的高空分枝與遮天林冠葉簇幾何（y = 8..14m），讓 z < -30 抬頭仍見壯觀穹頂。 */
function createTrailCanopyAssets() {
  const loader = new TextureLoader()
  const textures: Texture[] = []
  const load = (url: string, clamp = false, rx = 1, ry = 1) => {
    const tex = loader.load(url)
    tex.colorSpace = SRGBColorSpace
    tex.anisotropy = 4
    tex.wrapS = tex.wrapT = clamp ? ClampToEdgeWrapping : RepeatWrapping
    tex.repeat.set(rx, ry)
    textures.push(tex)
    return tex
  }
  const makeLeafMat = (url: string, tint: number) => {
    const mat = new MeshStandardMaterial({
      map: load(url, true),
      color: tint,
      roughness: .92,
      alphaTest: .42,
      transparent: false,
      depthWrite: true,
      side: DoubleSide,
    })
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
         normal = normalize(mat3(viewMatrix) * vec3(0., 1., 0.));`)
    }
    return mat
  }
  const branchMat = new MeshStandardMaterial({ map: load(barkGreenUrl, false, 1, 2), color: 0xdbe6d5, roughness: .95 })
  const hugeLeafMat = makeLeafMat(leafCanopyHugeUrl, 0xd8ebd0)
  const clusterLeafMat = makeLeafMat(leafClusterUrl, 0xe4f3dc)

  const unitCyl = new CylinderGeometry(.32, .5, 1, 8)
  const unitPlane = new PlaneGeometry(1, 1)
  const up = new Vector3(0, 1, 0), dir = new Vector3(), mid = new Vector3()
  const pos = new Vector3(), scl = new Vector3(), quat = new Quaternion(), euler = new Euler()
  const mat4 = new Matrix4()
  const branchGeos: BufferGeometry[] = []
  const hugeGeos: BufferGeometry[] = []
  const clusterGeos: BufferGeometry[] = []

  const pushBranch = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, thick: number) => {
    dir.set(x1 - x0, y1 - y0, z1 - z0)
    const len = dir.length()
    if (len < 1e-4) return
    const geo = unitCyl.clone()
    mid.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    quat.setFromUnitVectors(up, dir.normalize())
    scl.set(thick, len, thick)
    geo.applyMatrix4(mat4.compose(mid, quat, scl))
    branchGeos.push(geo)
  }
  const pushCard = (bucket: BufferGeometry[], x: number, y: number, z: number, w: number, h: number, rx: number, ry: number, rz: number) => {
    const geo = unitPlane.clone()
    pos.set(x, y, z)
    euler.set(rx, ry, rz)
    quat.setFromEuler(euler)
    scl.set(w, h, 1)
    geo.applyMatrix4(mat4.compose(pos, quat, scl))
    bucket.push(geo)
  }

  TREES.forEach(([tx, tz, _index, turn], ti) => {
    const inward = -Math.sign(tx)
    const isNearTrail = Math.abs(tx) < 7
    const limbCount = isNearTrail ? 4 : 3
    for (let k = 0; k < limbCount; k++) {
      const seed = ti * 31 + k * 13
      const baseAngle = k === 0
        ? (inward > 0 ? 0 : Math.PI) + (rand(seed + 1) - .5) * .65
        : turn + k * (Math.PI * 2 / limbCount) + (rand(seed + 2) - .5) * .5
      const reach = isNearTrail ? 3.8 + rand(seed + 3) * 2.1 : 4.2 + rand(seed + 3) * 2.4
      const y0 = 7.6 + rand(seed + 4) * 2.4
      const y1 = Math.min(13.6, y0 + 1.4 + rand(seed + 5) * 2.1)
      const ex = tx + Math.cos(baseAngle) * reach
      const ez = tz + Math.sin(baseAngle) * reach
      pushBranch(tx, y0, tz, ex, y1, ez, .32 + rand(seed + 6) * .16)

      // 枝梢大型遮天葉簇卡片（交錯十字＋微傾穹頂蓋，仰望豐富不見紙片硬邊）
      const yaw = baseAngle + rand(seed + 7) * 1.4
      const hugeW = 4.2 + rand(seed + 8) * 1.9
      const hugeH = 3.2 + rand(seed + 9) * 1.4
      pushCard(hugeGeos, ex, y1 + .35, ez, hugeW, hugeH, Math.PI / 2 - .28, yaw, (rand(seed + 10) - .5) * .25)
      pushCard(hugeGeos, ex, y1 + .15, ez, hugeW * .88, hugeH * .88, .32, yaw + .75, (rand(seed + 11) - .5) * .22)
      // 中低層枝葉簇，連接樹幹與頂冠過渡
      const mx = (tx + ex) * .58, my = Math.max(8.1, (y0 + y1) * .52), mz = (tz + ez) * .58
      const cw = 3.0 + rand(seed + 12) * 1.3
      pushCard(clusterGeos, mx, my, mz, cw, cw * .82, .38, yaw + 1.2, (rand(seed + 13) - .5) * .3)
      pushCard(clusterGeos, mx, my + .45, mz, cw * .92, cw * .78, Math.PI / 2 - .35, yaw + 2.1, (rand(seed + 14) - .5) * .25)
    }
    // 靠近林道兩側的巨樹額外在林道正上方交織穹頂頂蓋（y = 10.8..13.8m）
    if (isNearTrail) {
      const canopyX = tx * .32 + (rand(ti * 17 + 5) - .5) * 1.6
      const canopyY = 11.0 + rand(ti * 17 + 9) * 2.4
      const canopyZ = tz + (rand(ti * 17 + 11) - .5) * 1.8
      const s = 5.4 + rand(ti * 17 + 13) * 1.6
      pushCard(hugeGeos, canopyX, canopyY, canopyZ, s, s * .86, Math.PI / 2 - .18, turn + ti * .9, .12)
      pushCard(clusterGeos, canopyX, canopyY - .65, canopyZ, s * .72, s * .62, .26, turn + ti * 1.5, -.15)
    }
  })

  unitCyl.dispose()
  unitPlane.dispose()
  const branchGeo = branchGeos.length ? mergeGeometries(branchGeos) : null
  const hugeGeo = hugeGeos.length ? mergeGeometries(hugeGeos) : null
  const clusterGeo = clusterGeos.length ? mergeGeometries(clusterGeos) : null
  branchGeos.forEach(g => g.dispose())
  hugeGeos.forEach(g => g.dispose())
  clusterGeos.forEach(g => g.dispose())

  return {
    branchGeo, hugeGeo, clusterGeo,
    branchMat, hugeLeafMat, clusterLeafMat,
    dispose() {
      branchGeo?.dispose()
      hugeGeo?.dispose()
      clusterGeo?.dispose()
      branchMat.dispose()
      hugeLeafMat.dispose()
      clusterLeafMat.dispose()
      for (const tex of textures) tex.dispose()
    },
  }
}

/** 保留腳下與前後各兩段林道，轉身時霧內的路不會被移到前方。 */
export function buildTrail(scene: Scene, section: Object3D, ancient: Mesh[], veil: () => Mesh) {
  const canopy = createTrailCanopyAssets()
  const veils: Mesh[] = []
  const sections = [0, 1, 2, 3, 4].map(() => {
    const group = new Group()
    group.add(section.clone())
    for (const [x, z, index, turn] of TREES) {
      const tree = new Mesh(ancient[index].geometry, ancient[index].material)
      tree.position.set(x, 2, z)
      tree.rotation.y = turn
      group.add(tree)
    }
    if (canopy.branchGeo) {
      const branchMesh = new Mesh(canopy.branchGeo, canopy.branchMat)
      branchMesh.castShadow = branchMesh.receiveShadow = false
      branchMesh.userData.noShadow = true
      group.add(branchMesh)
    }
    if (canopy.hugeGeo) {
      const hugeMesh = new Mesh(canopy.hugeGeo, canopy.hugeLeafMat)
      hugeMesh.castShadow = hugeMesh.receiveShadow = false
      hugeMesh.userData.noShadow = true
      group.add(hugeMesh)
    }
    if (canopy.clusterGeo) {
      const clusterMesh = new Mesh(canopy.clusterGeo, canopy.clusterLeafMat)
      clusterMesh.castShadow = clusterMesh.receiveShadow = false
      clusterMesh.userData.noShadow = true
      group.add(clusterMesh)
    }
    const layer = veil()
    layer.position.set(0, 2, -20.2)
    veils.push(layer)
    group.add(layer)
    scene.add(group)
    return group
  })
  return {
    sections, veils,
    follow(camera: number) {
      const first = Math.max(0, Math.floor((START - camera) / LENGTH) - 2)
      for (let n = first; n < first + sections.length; n++) {
        const group = sections[n % sections.length]
        group.position.z = START - n * LENGTH
        group.scale.x = n % 2 ? -1 : 1
        // 濃霧距離之外不繪製。
        group.visible = Math.abs(camera - group.position.z + LENGTH/2) < 44 + LENGTH/2
      }
    },
    dispose() {
      for (const group of sections) {
        group.traverse((item: Object3D) => { if (item instanceof InstancedMesh) item.dispose() })
        group.removeFromParent()
      }
      canopy.dispose()
    }
  }
}
