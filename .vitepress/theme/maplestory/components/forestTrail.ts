import { Group, InstancedMesh, Mesh, Object3D, Scene } from 'three'
import type { Put } from './forestScene'

const LENGTH = 24, START = -30
const WOOD = [0x8b5036, 0x76422d, 0xa86b42, 0x6f5544, 0x965d3b]
const MOSS = [0x3d7443, 0x4f8a45, 0x6ba34f]
const rand = (n: number) => Math.abs(Math.sin(n * 127.1 + 31.7) * 43758.5453) % 1
/** 棧道高度：自主吊橋緩緩上坡，進入林道後維持水平。 */
export const deckHeight = (z: number) => .3 - 2.08 * Math.max(0, Math.min(1, (z + 9) / 8.7))

// x, z, 沿用的巨木編號, 旋轉。-17 到 -23 之間留空給霧層。
const TREES = [
  [-4.9, -4, 8, .4], [5, -7.5, 9, 2.2], [-5.3, -12, 9, 4], [4.9, -15, 8, 5.2],
  [10.5, -4, 7, 1], [-11, -8.5, 6, 2], [11.5, -13.5, 6, 3.6], [-17.5, -14, 7, .6]
]

/** 林間木棧道：木板、托樑、繩欄、提燈、苔叢，以及直入谷底的支柱。lift 為林道段使用的固定高度。 */
export function addDeck(put: Put, from: number, to: number, height: (z: number) => number) {
  const along = (color: number, x: number, rise: number, z: number, end: number, size: number) => {
    const y = height(z), dy = height(end) - y, dz = end - z
    put('log', color, x, y + rise + dy / 2, z + dz / 2, size, Math.hypot(dy, dz), size, 0, 0, Math.atan2(dz, dy))
  }
  for (let i = 0; i < (from - to) / .3; i++) {
    const z = from - i * .3
    put('plank', WOOD[i % 5], (rand(i) - .5) * .12, height(z) - .05 + (rand(i + 9) - .5) * .02, z, 3.3 + rand(i + 4) * .2, .09, .27, (rand(i + 2) - .5) * .015, 0, Math.atan2(height(z - .3) - height(z), .3))
  }
  for (let z = from, i = 0; z > to + .1; z -= 3, i++) {
    const end = Math.max(to, z - 3), y = height(z)
    put('log', 0x543227, 0, y - .42, z - .2, .26, 4.1, .26, Math.PI / 2)
    for (const side of [-1, 1]) {
      along(0x543227, side * 1.25, -.2, z, end, .2)
      for (const rise of [.45, .78]) along(0xc9a36a, side * 1.66, rise, z, end, .05)
      put('log', 0x664436, side * 1.66, y + .36, z, .15, 1.2, .15)
      put('log', 0xb38a52, side * 1.66, y + .78, z, .2, .09, .2)
      // 支柱延伸到谷底視線之外，並以斜撐相連。
      if (i % 2 === 0) {
        put('log', 0x543227, side * 1.75, y - 9.4, z - .2, .34, 18, .34)
        put('log', 0x664436, 0, y - 2.1, z - .2, .15, 4.7, .15, side * .86)
        put('rock', MOSS[i % 3], side * 1.75, y - .7, z - .05, .55, .4, .5, i)
      }
      put('rock', MOSS[i % 3], side * 1.5, height(z - .5) + .04, z - .5, .42, .2, .5, i)
      if ((i + (side > 0 ? 1 : 0)) % 2) continue
      put('log', 0x664436, side * 1.66, y + 1.3, z, .11, 1.1, .11)
      put('box', 0x543227, side * 1.5, y + 1.8, z, .42, .07, .07)
      put('cone', 0xd99b43, side * 1.34, y + 1.68, z, .3, .15, .3)
      put('glow', 0xffdc7a, side * 1.34, y + 1.5, z, .2, .27, .2)
    }
  }
}

/** 三段林道輪流接到前方，走多遠都有路；奇數段左右鏡像。 */
export function buildTrail(scene: Scene, section: Object3D, ancient: Mesh[], veil: () => Mesh) {
  const veils: Mesh[] = []
  const sections = [0, 1, 2].map(() => {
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
      const first = Math.max(0, Math.floor((START - camera) / LENGTH))
      for (let n = first; n < first + 3; n++) {
        const group = sections[n % 3]
        group.position.z = START - n * LENGTH
        group.scale.x = n % 2 ? -1 : 1
        // 濃霧距離之外不繪製。
        group.visible = camera - group.position.z < 44
      }
    },
    dispose() {
      for (const group of sections) group.traverse(item => { if (item instanceof InstancedMesh) item.dispose() })
    }
  }
}
