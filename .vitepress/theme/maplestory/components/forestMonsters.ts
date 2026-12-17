import { DoubleSide, MathUtils, Mesh, MeshBasicMaterial, NearestFilter, Object3D, PlaneGeometry, Scene, SRGBColorSpace, TextureLoader } from 'three'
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
// 各怪每格腳底基準線到貼圖底邊的像素數（依 KINDS 順序、站立接移動），跳躍格沿用起跳基準保留跳高。
const FEET = [
  [4, 4, 7, 7, 10],
  [2, 2, 2, 39, 39, 39, 39, 39, 39, 39],
  [1, 1, 1, 2, 2, 2, 2],
  [1, 1, 1, 2, 2, 2, 2],
  [1, 4, 4, 4, 4],
  [4, 4, 4, 4, 4, 11, 11, 11, 11],
  [10, 10, 10, 9, 9, 9, 8],
  [10, 10, 10, 9, 9, 9, 8],
  [1, 5, 5, 5, 5]
]
// 各怪每格身體重心的水平像素。貼圖以此對準移動位置，轉身鏡像時身體才不會跳開。
const CENTER = [
  [32, 33, 31, 32, 34],
  [31, 30, 30, 32, 31, 30, 30, 31, 32, 33],
  [29, 29, 29, 29, 29, 29, 29],
  [29, 29, 29, 29, 29, 29, 29],
  [36, 35, 35, 34, 36],
  [42, 42, 42, 42, 42, 38, 36, 37, 41],
  [56, 55, 55, 56, 52, 52, 54],
  [56, 55, 55, 56, 52, 52, 54],
  [36, 24, 31, 36, 42]
]
// 走路每秒前進的距離，與各怪的腳步大致相符。
const PACE = .5
const bridge = (x: number) => Math.cosh(x * .25) - 2.72

// 種類, 起點 x, 終點 x, z, 週期秒數
const BRIDGE = [[0, -3.1, -.9, .3, 15], [1, .2, 1.6, .45, 18], [2, 2.5, 3.8, .15, 21]]
// 林道外側終點已扣掉半個身體，不會穿過護繩；z 避開欄柱、燈柱與柱後的苔叢。
const ENTRANCE = [[3, -1.2, -.6, -4.5, 8], [0, .65, 1.14, -9.5, 7], [1, .5, 1.03, -14.5, 9], [3, -1.2, -.6, -18, 7], [4, .45, 1.12, -22.5, 9], [0, -1.14, -.65, -26, 8]]
// 三段林道各有不同住戶，每隔幾步就會遇到，前方霧裡也看得到下一隻。
const TRAIL = [
  [[5, .52, .9, -2, 8], [0, -1.14, -.65, -7, 8], [1, .5, 1.03, -10.5, 7], [8, -1.15, -.5, -14.5, 7], [2, .6, 1.2, -19.5, 9]],
  [[6, -.86, -.52, -2.5, 10], [3, .6, 1.2, -7, 8], [4, -1.12, -.45, -11.5, 8], [0, .65, 1.14, -16, 7], [1, -1.03, -.5, -20.5, 8]],
  [[2, .6, 1.2, -2, 7], [7, -.86, -.52, -7, 10], [8, .5, 1.15, -11, 7], [1, -1.03, -.5, -16, 8], [5, .52, .9, -20, 9]]
]

export function addMonsters(scene: Scene, sections: Object3D[], onLoad: () => void) {
  const maps = KINDS.map(({ url }) => {
    const map = new TextureLoader().load(url, onLoad)
    map.colorSpace = SRGBColorSpace
    map.magFilter = NearestFilter
    return map
  })
  const spots = [
    ...[...BRIDGE, ...ENTRANCE].map(spot => ({ spot, parent: scene as Object3D, ground: spot[3] > 0 ? bridge : () => deckHeight(spot[3]) })),
    ...sections.flatMap((parent, i) => TRAIL[i % TRAIL.length].map(spot => ({ spot, parent, ground: () => .3 })))
  ]
  const monsters = spots.map(({ spot: [kind, from, to, z, period], parent, ground }, index) => {
    const { width, height, move } = KINDS[kind]
    // 貼圖共用；各自的動作格數寫在自己的 UV。
    const plane = new PlaneGeometry()
    // 每隻隨距離各自淡出，同種也不能共用材質。
    const mesh = new Mesh(plane, new MeshBasicMaterial({ map: maps[kind], side: DoubleSide, transparent: true, forceSinglePass: true }))
    mesh.scale.set(width * PIXEL, height * PIXEL, 1)
    mesh.position.z = z
    parent.add(mesh)
    // 走滿整數輪動作才停下，不會跳到半空就切回站姿。
    const cycle = move.reduce((sum, ms) => sum + ms, 0) / 1000
    const walk = Math.round((to - from) / PACE / cycle) * cycle
    return { mesh, parent, uv: plane.getAttribute('uv'), corners: plane.getAttribute('position'), shown: -1, kind, from, to, period, walk, ground, offset: index * 4.7 }
  })
  const fade = (material: MeshBasicMaterial, opacity: number) => {
    material.visible = opacity > 0
    if (!material.visible) return
    material.opacity = opacity
    material.alphaTest = .5 * opacity
    material.depthWrite = opacity >= 1
  }
  return {
    light(dark: boolean) { for (const { mesh } of monsters) mesh.material.color.setHex(dark ? 0x9fb6d8 : 0xffffff) },
    move(time: number, opacity: number, eye?: { x: number; z: number }) {
      for (const monster of monsters) {
        const { mesh, parent, uv, corners, kind, from, to, period, walk, ground, offset } = monster
        const { width, height, stand, move } = KINDS[kind]
        const clock = (time + offset) % period
        const right = clock < period / 2
        const elapsed = clock % (period / 2)
        const walking = elapsed < walk
        const along = Math.min(1, elapsed / walk)
        mesh.position.x = from + (to - from) * (right ? along : 1 - along)
        // 林道分段會左右鏡像並隨鏡頭前移，距離要換回世界座標。
        const dx = eye ? eye.x - mesh.position.x * parent.scale.x : 0
        const dz = eye ? eye.z - mesh.position.z - parent.position.z : 0
        // 林道的怪是原尺寸，比吊橋上的早一點淡出才不會佔滿畫面。
        const near = ground === bridge ? .4 : 1.2
        fade(mesh.material, eye ? opacity * MathUtils.smoothstep(Math.hypot(dx, dz), near, near * 2.25) : opacity)
        if (!mesh.material.visible) continue
        let mirrored = right
        if (ground === bridge) {
          mesh.rotation.y = 0
          mesh.scale.y = height * PIXEL * (eye ? .65 : 1)
          if (eye) {
            // 沿橋走來時貼圖要正對鏡頭才不會歪斜；錯身瞬間必須轉半圈，所以貼身時先淡出。
            mesh.rotation.y = Math.atan2(dx, dz)
            // 從橋的另一側看，行走方向左右相反。
            mirrored = right === dz > 0
          }
        }
        // 原圖面向左。
        mesh.scale.x = (mirrored ? -1 : 1) * width / height * mesh.scale.y
        const frames = walking ? move : stand
        let rest = (walking ? elapsed : elapsed - walk) * 1000 % frames.reduce((sum, ms) => sum + ms, 0)
        let frame = 0
        while (rest >= frames[frame]) rest -= frames[frame++]
        if (walking) frame += stand.length
        mesh.position.y = ground(mesh.position.x) + mesh.scale.y * (.5 - FEET[kind][frame] / height)
        if (frame === monster.shown) continue
        monster.shown = frame
        const count = stand.length + move.length
        for (let corner = 0; corner < 4; corner++) {
          uv.setX(corner, (frame + corner % 2) / count)
          corners.setX(corner, corner % 2 - CENTER[kind][frame] / width)
        }
        uv.needsUpdate = corners.needsUpdate = true
      }
    },
    dispose() {
      for (const { mesh } of monsters) { mesh.geometry.dispose(); mesh.material.dispose() }
      for (const map of maps) map.dispose()
    }
  }
}
