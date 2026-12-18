import { Group, InstancedMesh, Mesh, Object3D, Scene } from 'three'
import { addTrailHouse } from './forestVillage'
import type { Put } from './forestScene'

const LENGTH = 24, START = -30
const WOOD = [0x8b5036, 0x76422d, 0xa86b42, 0x6f5544, 0x965d3b]
const MOSS = [0x3d7443, 0x4f8a45, 0x6ba34f]
const rand = (n: number) => Math.abs(Math.sin(n * 127.1 + 31.7) * 43758.5453) % 1
/** 棧道高度：自主吊橋緩緩上坡，進入林道後維持水平。 */
export const deckHeight = (z: number) => .3 - 2.03 * Math.max(0, Math.min(1, (z + 9) / 8.7))

// x, z, 沿用的巨木編號, 旋轉。-17 到 -23 之間留空給霧層。
const TREES = [
  [-4.9, -4, 8, .4], [5, -7.5, 9, 2.2], [-5.3, -12, 9, 4], [4.9, -15, 8, 5.2],
  [10.5, -4, 7, 1], [-11, -8.5, 6, 2], [11.5, -13.5, 6, 3.6], [-17.5, -14, 7, .6]
]

/** 林間木棧道：木板、托樑、繩欄、提燈、苔叢，以及直入谷底的支柱。 */
export function addDeck(put: Put, from: number, to: number, height: (z: number) => number) {
  // 循環段會跟著整組巨木左右鏡像，入口則銜接村落後方的兩棵樹。
  if (from === 0) {
    addTrailHouse(put, TREES[0][0], TREES[0][1], .74, .93, true)
    addTrailHouse(put, TREES[3][0], TREES[3][1], 2.32, .8, false)
  } else {
    addTrailHouse(put, -4.4, -18, 2.16, .78, false)
    addTrailHouse(put, 4.6, -24, .56, .74, true)
  }

  const along = (color: number, x: number, rise: number, z: number, end: number, size: number) => {
    const y = height(z), dy = height(end) - y, dz = end - z
    put('log', color, x, y + rise + dy / 2, z + dz / 2, size, Math.hypot(dy, dz), size, 0, 0, Math.atan2(dz, dy))
  }
  for (let i = 0; i < (from - to) / .3; i++) {
    const z = from - i * .3
    // 入口段右側延伸到繩梯，從 z=-10.8 起留出上下梯的空間。
    if (from !== 0 && i >= 30 && i <= 40) {
      const left = i >= 33 && i <= 35 ? -1.5 : -1.7
      const right = i < 35 ? 4.3 : 2.78
      put('plank', WOOD[i % 5], (right + left) / 2, .25, z, right - left, .1, .27)
      if (i >= 35) put('plank', WOOD[i % 5], 4.12, .25, z, .36, .1, .27)
      continue
    }
    // 循環段的 z=-18 到 -21 加寬成平台，BOSS 就站在這裡。
    const wide = from === 0 && i >= 60 && i <= 70
    put('plank', WOOD[i % 5], (rand(i) - .5) * .12, height(z) - .05 + (rand(i + 9) - .5) * .02, z, (wide ? 7.9 : 3.3) + rand(i + 4) * .2, .09, .27, (rand(i + 2) - .5) * .015, 0, Math.atan2(height(z - .3) - height(z), .3))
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
            put('log', 0x664436, x, y + .36, pz, .15, 1.2, .15)
            put('log', 0xb38a52, x, y + .78, pz, .2, .09, .2)
          }
        }
        for (const pz of [z, z - 1.15]) {
          put('log', 0x543227, 2.7, y - .39, pz, .2, 3.1, .2, Math.PI / 2)
        }
        put('log', 0x543227, 2.7, y - .39, end, .15, 3.1, .15, Math.PI / 2)
        for (const pz of [z, end]) put('log', 0x664436, 2.75, y - 1.3, pz, .15, 2.9, .15, -.86)
        for (const rise of [.45, .78]) {
          put('log', 0xc9a36a, 2.89, y + rise, z, .05, 2.46, .05, Math.PI / 2)
          put('log', 0xc9a36a, 2.155, y + rise, end, .05, .99, .05, Math.PI / 2)
          along(0xc9a36a, 4.12, rise, z, end, .05)
        }
        // 右側支平台入口前柱補一盞暖燈，從主路中段即可望見入口與繩梯動線。
        put('log', 0x664436, 4.12, y + 1.3, z, .11, 1.1, .11)
        put('box', 0x543227, 4, y + 1.8, z, .34, .07, .07)
        put('cone', 0xd99b43, 3.88, y + 1.68, z, .3, .15, .3)
        put('glow', 0xffdc7a, 3.88, y + 1.5, z, .2, .27, .2)
      } else if (from !== 0 && i === 3 && side === -1) {
        // 左側對齊左林間繩梯開缺口並補立柱（南柱置於 -9.90 避開停靠點下方 0.1m 近裁面），讓護繩不攔腰切穿。
        for (const pz of [-9.9, -11.06]) {
          put('log', 0x664436, -1.66, y + .36, pz, .15, 1.2, .15)
          put('log', 0xb38a52, -1.66, y + .78, pz, .2, .09, .2)
        }
        for (const rise of [.45, .78]) {
          along(0xc9a36a, -1.66, rise, z, -9.9, .05)
          along(0xc9a36a, -1.66, rise, -11.06, end, .05)
        }
      } else if (from === 0 && i === 6) {
        along(0x543227, side * 3.7, -.2, z, end, .2)
        for (const rise of [.45, .78]) along(0xc9a36a, side * 3.85, rise, z, end, .05)
        for (const pz of [z, end]) {
          put('log', 0x543227, side * 2.7, y - .39, pz, .22, 2.4, .22, Math.PI / 2)
          put('log', 0x664436, side * 2.75, y - 1.3, pz, .15, 2.9, .15, side * -.86)
          put('log', 0x664436, side * 3.85, y + .36, pz, .15, 1.2, .15)
          put('log', 0xb38a52, side * 3.85, y + .78, pz, .2, .09, .2)
          for (const rise of [.45, .78]) put('log', 0xc9a36a, side * 2.755, y + rise, pz, .05, 2.19, .05, Math.PI / 2)
        }
      } else {
        for (const rise of [.45, .78]) along(0xc9a36a, side * 1.66, rise, z, end, .05)
      }
      put('log', 0x664436, side * 1.66, y + .36, z, .15, 1.2, .15)
      put('log', 0xb38a52, side * 1.66, y + .78, z, .2, .09, .2)
      // 支柱延伸到谷底視線之外，並以斜撐相連。加寬平台的斜撐也要落在支柱上。
      if (i % 2 === 0 || i === (from === 0 ? 7 : 3)) {
        put('log', 0x543227, side * 1.75, y - 9.4, z - .2, .34, 18, .34)
        put('log', 0x664436, 0, y - 2.1, z - .2, .15, 4.7, .15, side * .86)
        put('rock', MOSS[i % 3], side * 1.75, y - .7, z - .05, .55, .4, .5, i)
      }
      const leftGapMoss = from !== 0 && i === 3 && side === -1
      const mossZ = leftGapMoss ? z - .28 : z - .5
      put('rock', MOSS[i % 3], side * 1.5, height(mossZ) + .04, mossZ, .42, .2, leftGapMoss ? .42 : .5, i)
      if ((i + (side > 0 ? 1 : 0)) % 2) continue
      put('log', 0x664436, side * 1.66, y + 1.3, z, .11, 1.1, .11)
      put('box', 0x543227, side * 1.54, y + 1.8, z, .34, .07, .07)
      put('cone', 0xd99b43, side * 1.42, y + 1.68, z, .3, .15, .3)
      put('glow', 0xffdc7a, side * 1.42, y + 1.5, z, .2, .27, .2)
    }
  }
}

/** 保留腳下與前後各兩段林道，轉身時霧內的路不會被移到前方。 */
export function buildTrail(scene: Scene, section: Object3D, ancient: Mesh[], veil: () => Mesh) {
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
      for (const group of sections) group.traverse(item => { if (item instanceof InstancedMesh) item.dispose() })
    }
  }
}
