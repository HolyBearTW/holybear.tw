import { DoubleSide, Mesh, MeshBasicMaterial, NearestFilter, Object3D, PlaneGeometry, Scene, SRGBColorSpace, TextureLoader } from 'three'
import mushroomUrl from '../assets/orange-mushroom.webp?url'
import slimeUrl from '../assets/green-slime.webp?url'
import greenMushroomUrl from '../assets/green-mushroom.webp?url'
import hornyMushroomUrl from '../assets/horny-mushroom.webp?url'
import stumpUrl from '../assets/stump.webp?url'
import ghostStumpUrl from '../assets/ghost-stump.webp?url'
import evilEyeUrl from '../assets/evil-eye.webp?url'
import curseEyeUrl from '../assets/curse-eye.webp?url'
import lupinUrl from '../assets/lupin.webp?url'
import { deckHeight } from './forestTrail'

// 遊戲原始動作圖（maplestory.io，行末為怪物編號）：前段站立、後段移動，數字為每格毫秒。
const KINDS = [
  { url: mushroomUrl, width: 67, height: 78, stand: [180, 180], move: [180, 120, 180] }, // 1210102
  { url: slimeUrl, width: 76, height: 134, stand: [200, 300, 250], move: [200, 50, 150, 150, 100, 100, 300] }, // 210100
  { url: greenMushroomUrl, width: 58, height: 55, stand: [180, 100, 180], move: [150, 150, 150, 150] },
  { url: hornyMushroomUrl, width: 58, height: 55, stand: [180, 180, 180], move: [150, 150, 150, 150] },
  { url: stumpUrl, width: 70, height: 59, stand: [400], move: [180, 180, 180, 180] },
  { url: ghostStumpUrl, width: 93, height: 92, stand: [100, 200, 100, 100, 100], move: [180, 180, 180, 180] },
  { url: evilEyeUrl, width: 113, height: 70, stand: [150, 150, 150], move: [150, 150, 150, 150] },
  { url: curseEyeUrl, width: 113, height: 70, stand: [150, 150, 150], move: [150, 150, 150, 150] },
  { url: lupinUrl, width: 75, height: 66, stand: [400], move: [120, 150, 150, 250] }
]
const PIXEL = .0135
const bridge = (x: number) => Math.cosh(x * .25) - 2.72

// 種類, 起點 x, 終點 x, z, 週期秒數
const BRIDGE = [[0, -2.9, -.5, .3, 15], [1, .3, 2.7, .45, 18], [2, 1.6, 3.6, .15, 21]]
const ENTRANCE = [[3, -1.3, -.7, -4.5, 13], [0, .7, 1.4, -9.5, 12], [1, .7, 1.3, -14.5, 12], [3, -1.3, -.7, -18, 11], [4, .7, 1.2, -22, 14], [0, -1.4, -.7, -26, 13]]
// 三段林道各有不同住戶，每隔幾步就會遇到，前方霧裡也看得到下一隻。
const TRAIL = [
  [[5, .7, 1.2, -2, 12], [0, -1.4, -.75, -6, 13], [1, .7, 1.4, -10.5, 11], [8, -1.3, -.6, -15, 10], [2, .7, 1.4, -19.5, 14]],
  [[6, -1.1, -.7, -2.5, 15], [3, .7, 1.4, -7, 12], [4, -1.2, -.6, -11.5, 13], [0, .7, 1.4, -16, 11], [1, -1.4, -.7, -20.5, 12]],
  [[2, .7, 1.4, -2, 11], [7, -1.1, -.7, -6.5, 15], [8, .6, 1.3, -11, 10], [1, -1.4, -.7, -15.5, 12], [5, .7, 1.2, -20, 14]]
]

export function addMonsters(scene: Scene, sections: Object3D[], onLoad: () => void) {
  const materials = KINDS.map(({ url }) => {
    const map = new TextureLoader().load(url, onLoad)
    map.colorSpace = SRGBColorSpace
    map.magFilter = NearestFilter
    return new MeshBasicMaterial({ map, alphaTest: .5, side: DoubleSide })
  })
  const spots = [
    ...[...BRIDGE, ...ENTRANCE].map(spot => ({ spot, parent: scene as Object3D, ground: spot[3] > 0 ? bridge : () => deckHeight(spot[3]) })),
    ...sections.flatMap((parent, i) => TRAIL[i].map(spot => ({ spot, parent, ground: () => .3 })))
  ]
  const monsters = spots.map(({ spot: [kind, from, to, z, period], parent, ground }, index) => {
    const { width, height } = KINDS[kind]
    // 貼圖共用；各自的動作格數寫在自己的 UV。
    const plane = new PlaneGeometry()
    const mesh = new Mesh(plane, materials[kind])
    mesh.scale.set(width * PIXEL, height * PIXEL, 1)
    mesh.position.z = z
    parent.add(mesh)
    return { mesh, uv: plane.getAttribute('uv'), shown: -1, kind, from, to, period, ground, offset: index * 4.7 }
  })
  return {
    light(dark: boolean, dread = 0) { for (const material of materials) material.color.setHex(dark ? 0x9fb6d8 : 0xffffff).multiplyScalar(1-.72*dread) },
    move(time: number) {
      for (const monster of monsters) {
        const { mesh, uv, kind, from, to, period, ground, offset } = monster
        const { width, height, stand, move } = KINDS[kind]
        const phase = (time + offset) / period % 1
        const half = phase * 2 % 1
        const walking = half < .72
        const along = Math.min(1, half / .72)
        const right = phase < .5
        mesh.position.x = from + (to - from) * (right ? along : 1 - along)
        mesh.position.y = ground(mesh.position.x) + height * PIXEL / 2
        // 原圖面向左。
        mesh.scale.x = (right ? -1 : 1) * width * PIXEL
        const frames = walking ? move : stand
        let rest = (time + offset) * 1000 % frames.reduce((sum, ms) => sum + ms, 0)
        let frame = 0
        while (rest >= frames[frame]) rest -= frames[frame++]
        if (walking) frame += stand.length
        if (frame === monster.shown) continue
        monster.shown = frame
        const count = stand.length + move.length
        for (let corner = 0; corner < 4; corner++) uv.setX(corner, (frame + corner % 2) / count)
        uv.needsUpdate = true
      }
    },
    dispose() {
      for (const { mesh } of monsters) mesh.geometry.dispose()
      for (const material of materials) { material.map!.dispose(); material.dispose() }
    }
  }
}
