import { DoubleSide, MathUtils, Mesh, MeshBasicMaterial, NearestFilter, Object3D, PlaneGeometry, Scene, SRGBColorSpace, Texture, TextureLoader } from 'three'
import mushroomUrl from '../assets/orange-mushroom.webp?url'
import slimeUrl from '../assets/green-slime.webp?url'
import blueSlimeUrl from '../assets/blue-slime.webp?url'
import kingSlimeUrl from '../assets/king-slime.webp?url'
import christmasGreenSlimeUrl from '../assets/christmas-green-slime.webp?url'
import christmasKingSlimeUrl from '../assets/christmas-king-slime.webp?url'
import greenMushroomUrl from '../assets/green-mushroom.webp?url'
import hornyMushroomUrl from '../assets/horny-mushroom.webp?url'
import stumpUrl from '../assets/stump.webp?url'
import ghostStumpUrl from '../assets/ghost-stump.webp?url'
import evilEyeUrl from '../assets/evil-eye.webp?url'
import curseEyeUrl from '../assets/curse-eye.webp?url'
import lupinUrl from '../assets/lupin.webp?url'
import { deckHeight } from './forestTrail'
import { isInBuildingFootprint, northWallZ, sampleHenesysGroundY, samplePathDist, sampleRiverInfo } from './forestHenesysWorld'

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
  { url: lupinUrl, width: 75, height: 66, stand: [400], move: [120, 150, 150, 250] },
  { url: blueSlimeUrl, width: 81, height: 100, stand: [200, 300, 250], move: [200, 50, 150, 150, 100, 100, 300] }, // 1210103
  { url: kingSlimeUrl, width: 239, height: 256, stand: [300, 250], move: [200, 50, 150, 150, 100, 100, 300] } // 9300003
]
type MonsterKind = (typeof KINDS)[number] & { scale?: number }
// 聖誕節期間（台灣時間 12/4–12/25，與站內聖誕主題檔期一致）替換綠水靈與超級綠水靈；
// 小隻以官方綠水靈（210100）去尾改戴像素聖誕帽製成原生 76×134（免縮小避免 mipmap 模糊），大隻用 9410021。
const CHRISTMAS_SLIME_BASE = {
  kind: { url: christmasKingSlimeUrl, width: 246, height: 322, stand: [300, 300], move: [110, 110, 110, 110, 110, 110, 110] } as MonsterKind, // 9410021
  feet: [2, 2, 2, 2, 2, 2, 2, 2, 2],
  center: [91, 92, 98, 101, 101, 94, 91, 87, 102]
}
const CHRISTMAS_OVERRIDES = new Map<number, { kind: MonsterKind; feet: number[]; center: number[] }>([
  [1, {
    kind: { url: christmasGreenSlimeUrl, width: 76, height: 134, stand: [200, 300, 250], move: [200, 50, 150, 150, 100, 100, 300] },
    feet: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    center: [29, 29, 29, 30, 29, 28, 28, 29, 31, 31]
  }],
  [10, CHRISTMAS_SLIME_BASE]
])
const isChristmasSeason = () => {
  const tw = new Date(Date.now() + 8 * 3600_000)
  const day = tw.getUTCDate()
  return tw.getUTCMonth() === 11 && day >= 4 && day <= 25
}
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
  [1, 5, 5, 5, 5],
  [4, 4, 4, 4, 4, 4, 4, 4, 4, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1]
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
  [36, 24, 31, 36, 42],
  [30, 29, 29, 31, 30, 30, 29, 30, 33, 32],
  [84, 84, 81, 81, 83, 80, 81, 85, 83]
]
// 走路每秒前進的距離，與各怪的腳步大致相符。
const MONSTER_LOOT: readonly { zh: string; en: string; mesos: number; hp: number; def: number; chaseSpeed: number }[] = [
  { zh: '菇菇寶貝', en: 'Orange Mushroom', mesos: 25, hp: 24, def: 0, chaseSpeed: 1.60 },
  { zh: '綠水靈', en: 'Slime', mesos: 30, hp: 28, def: 0, chaseSpeed: 1.68 },
  { zh: '綠菇菇', en: 'Green Mushroom', mesos: 55, hp: 55, def: 3, chaseSpeed: 1.72 },
  { zh: '刺菇菇', en: 'Horny Mushroom', mesos: 70, hp: 75, def: 5, chaseSpeed: 1.78 },
  { zh: '木妖', en: 'Stump', mesos: 65, hp: 90, def: 6, chaseSpeed: 1.32 },
  { zh: '斧木妖', en: 'Axe Stump', mesos: 90, hp: 120, def: 9, chaseSpeed: 1.40 },
  { zh: '風獨眼獸', en: 'Evil Eye', mesos: 115, hp: 140, def: 10, chaseSpeed: 1.88 },
  { zh: '冰獨眼獸', en: 'Curse Eye', mesos: 140, hp: 170, def: 12, chaseSpeed: 1.95 },
  { zh: '猴子', en: 'Lupin', mesos: 85, hp: 110, def: 7, chaseSpeed: 1.95 },
  { zh: '藍水靈', en: 'Blue Slime', mesos: 45, hp: 42, def: 1, chaseSpeed: 1.72 },
  { zh: '超級綠水靈', en: 'King Slime', mesos: 500, hp: 400, def: 12, chaseSpeed: 1.52 },
]
export type NearbyMonsterInfo = { zh: string; en: string; mesos: number; hp: number; maxHp: number; def: number; dist: number; aggro: boolean }
export type MonsterHitResult = NearbyMonsterInfo & { dmg: number; killed: boolean; x: number; y: number; z: number }

const PACE = .5
const bridge = (x: number) => Math.cosh(x * .25) - 2.69

// 種類, 起點 x, 終點 x, z, 週期秒數
const BRIDGE = [[0, -3.4, -1.5, .3, 15], [1, -.9, .4, .45, 18], [9, .9, 2, .35, 17], [2, 2.5, 3.8, .15, 21]]
// 林道外側終點已扣掉半個身體，不會穿過護繩；z 避開欄柱、燈柱與柱後的苔叢。
const ENTRANCE = [[3, -1.2, -.6, -4.5, 8], [0, .65, 1.14, -9.5, 7], [9, -.92, -.5, -13.2, 8], [1, .5, .94, -14.5, 9], [3, -1.2, -.6, -18, 7], [4, .45, 1.12, -22.5, 9], [0, -1.14, -.65, -26, 8]]
// 三段林道各有不同住戶，每隔幾步就會遇到，前方霧裡也看得到下一隻。
const TRAIL = [
  [[5, .52, .9, -2, 8], [0, -1.14, -.65, -7, 8], [1, .5, .94, -10.5, 7], [8, -1.15, -.5, -14.5, 7], [2, .6, 1.2, -19.5, 9]],
  [[6, -.86, -.52, -2.5, 10], [3, .6, 1.2, -7, 8], [4, -1.12, -.45, -11.5, 8], [0, .65, 1.14, -16, 7], [10, .1, 1.5, -19.5, 13]],
  [[2, .6, 1.2, -2, 7], [7, -.86, -.52, -7, 10], [8, .5, 1.15, -11, 7], [9, -.92, -.5, -16, 8], [5, .52, .9, -20, 9]]
]

// 弓箭手村雜草大草坡（x ∈ [-39, 39], z ∈ [6, 45]）29 隻 2D 巡邏怪物：[種類, x0, z0, x1, z1, 週期秒數]。
// 涵蓋六大雜草區，全數採用新手村經典溫馴體型（巨型超級綠水靈保留給魔法森林深處 BOSS 平台）。
type HenesysSpot = readonly [kind: number, x0: number, z0: number, x1: number, z1: number, period: number]
const HENESYS_PATROL_SAMPLES = 16
const HENESYS_SPOTS: readonly HenesysSpot[] = [
  // 灰磚黃菇屋西側與南側大草坡
  [0, -35.8, 24.2, -32.6, 22.6, 20],
  [1, -29.6, 24.4, -26.8, 26.2, 22],
  [4, -36.8, 34.2, -34.2, 31.8, 23],
  [2, -24.2, 33.8, -27.2, 32.6, 21],
  [1, -29.8, 39.2, -26.2, 40.4, 22],
  // 邱比特公園外圍草地（西／北／東花草坡，避開公園圍欄內部與噴泉）
  [1, -22.8, 15.4, -20.0, 15.8, 21],
  [0, -24.4, 12.6, -21.8, 13.4, 19],
  [3, -19.2, 10.8, -17.2, 12.2, 18],
  [9, -4.3, 10.6, -3.9, 13.4, 20],
  // 菇菇鐘西／南側草坡
  [0, -23.4, 7.6, -20.2, 6.8, 20],
  [9, -15.4, 7.6, -18.4, 7.0, 21],
  [2, -23.8, 9.6, -21.6, 10.8, 19],
  // 風車丘前坡與南側高草坡
  [0, -14.2, 32.6, -11.0, 31.6, 20],
  [1, -3.4, 34.8, -6.4, 33.4, 22],
  [3, -12.6, 36.8, -11.2, 39.8, 21],
  [9, -0.8, 40.6, -4.2, 39.4, 23],
  [4, -8.2, 43.2, -4.6, 42.6, 24],
  // 橘菇屋／半木屋南側草坡
  [1, 3.4, 31.4, 6.6, 30.2, 22],
  [0, 12.6, 29.6, 9.4, 28.4, 20],
  [2, 5.8, 35.8, 7.8, 38.6, 21],
  [9, 17.0, 35.8, 13.8, 34.4, 23],
  [3, 6.2, 42.2, 9.6, 41.2, 24],
  // 東河灣草地與武器商店東側大草坡
  [0, 20.6, 7.8, 23.8, 7.0, 20],
  [1, 23.8, 16.4, 20.6, 15.8, 21],
  [0, 21.0, 23.2, 24.2, 22.0, 20],
  [9, 28.4, 18.2, 31.4, 17.2, 22],
  [2, 33.8, 22.6, 30.6, 23.8, 21],
  [3, 21.8, 29.6, 25.0, 30.8, 22],
  [4, 34.4, 31.8, 36.8, 29.0, 24]
]

function isHenesysPatrolClear(x0: number, z0: number, x1: number, z1: number): boolean {
  for (let i = 0; i <= HENESYS_PATROL_SAMPLES; i++) {
    const t = i / HENESYS_PATROL_SAMPLES
    const x = x0 + (x1 - x0) * t
    const z = z0 + (z1 - z0) * t
    if (z <= northWallZ(x) + 1.5) return false
    if (sampleRiverInfo(x, z).bankDist <= .75) return false
    if (samplePathDist(x, z).dist <= 1.2) return false
    if (isInBuildingFootprint(x, z, .9)) return false
  }
  return true
}

function isHenesysChaseWalkable(x: number, z: number): boolean {
  if (x < -42.2 || x > 42.2 || z > 47.0) return false
  if (z <= northWallZ(x) + 1.15) return false
  if (sampleRiverInfo(x, z).bankDist <= .55) return false
  if (isInBuildingFootprint(x, z, .72)) return false
  return true
}

type MonsterMode = 'bridge' | 'forest' | 'henesys'
type MonsterSpot = {
  kind: number
  x0: number
  z0: number
  x1: number
  z1: number
  period: number
  parent: Object3D
  ground: (x: number, z: number) => number
  mode: MonsterMode
}

export function addMonsters(scene: Scene, sections: Object3D[], onLoad: () => void) {
  const christmas = isChristmasSeason()
  const kinds: MonsterKind[] = KINDS.map((entry, i) => (christmas ? CHRISTMAS_OVERRIDES.get(i)?.kind : undefined) ?? entry)
  const feet = FEET.map((entry, i) => (christmas ? CHRISTMAS_OVERRIDES.get(i)?.feet : undefined) ?? entry)
  const center = CENTER.map((entry, i) => (christmas ? CHRISTMAS_OVERRIDES.get(i)?.center : undefined) ?? entry)
  const loader = typeof document !== 'undefined' ? new TextureLoader() : null
  const cache = new Map<string, Texture>()
  const maps = kinds.map(({ url }) => {
    if (!loader) return null
    let map = cache.get(url)
    if (!map) {
      map = loader.load(url, onLoad)
      map.colorSpace = SRGBColorSpace
      map.magFilter = NearestFilter
      cache.set(url, map)
    }
    return map
  })
  const spots: MonsterSpot[] = [
    ...[...BRIDGE, ...ENTRANCE].map(([kind, from, to, z, period]): MonsterSpot => ({
      kind, x0: from, z0: z, x1: to, z1: z, period, parent: scene,
      ground: z > 0 ? x => bridge(x) : (_x, gz) => deckHeight(gz),
      mode: z > 0 ? 'bridge' : 'forest'
    })),
    ...sections.flatMap((parent, i) => TRAIL[i % TRAIL.length].map(([kind, from, to, z, period]): MonsterSpot => ({
      kind, x0: from, z0: z, x1: to, z1: z, period, parent, ground: () => .3, mode: 'forest'
    }))),
    ...HENESYS_SPOTS
      .filter(([, x0, z0, x1, z1]) => isHenesysPatrolClear(x0, z0, x1, z1))
      .map(([kind, x0, z0, x1, z1, period]): MonsterSpot => ({
        kind, x0, z0, x1, z1, period, parent: scene, ground: sampleHenesysGroundY, mode: 'henesys'
      }))
  ]
  const monsters = spots.map(({ kind, x0, z0, x1, z1, period, parent, ground, mode }, index) => {
    const { width, height, move, scale = 1 } = kinds[kind]
    // 貼圖共用；各自的動作格數寫在自己的 UV。
    const plane = new PlaneGeometry()
    // 每隻隨距離各自淡出，同種也不能共用材質。
    const mesh = new Mesh(plane, new MeshBasicMaterial({ map: maps[kind], side: DoubleSide, transparent: true, forceSinglePass: true }))
    mesh.userData.noAo = true
    const initScale = mode === 'henesys' ? (kind === 10 ? .72 : .85) : 1
    mesh.scale.set(width * PIXEL * scale * initScale, height * PIXEL * scale * initScale, 1)
    mesh.position.set(x0, ground(x0, z0) + mesh.scale.y * (.5 - feet[kind][0] / height), z0)
    if (mode === 'henesys') mesh.rotation.y = Math.PI
    parent.add(mesh)
    // 走滿整數輪動作才停下，不會跳到半空就切回站姿。
    const dist = Math.hypot(x1 - x0, z1 - z0)
    const cycle = move.reduce((sum, ms) => sum + ms, 0) / 1000
    const walk = Math.max(cycle, Math.round(dist / PACE / cycle) * cycle)
    const spec = MONSTER_LOOT[kind] ?? MONSTER_LOOT[0]
    return {
      mesh, parent, uv: plane.getAttribute('uv'), corners: plane.getAttribute('position'),
      shown: -1, kind, x0, z0, x1, z1, period, walk, ground, mode, offset: index * 4.7,
      hp: spec.hp, maxHp: spec.hp, defeatedUntil: 0, hitUntil: 0,
      frozenRemaining: 0, originalColor: mesh.material.color.clone(),
      curX: x0, curZ: z0, aggroUntil: 0, returning: false,
      faceVx: x1 - x0, faceVz: z1 - z0, chasePhase: 0,
    }
  })
  let lastMoveTime = 0
  let darkLight = false
  // Contact checks for both heroes share scratch coordinates. Returned hits copy the values.
  const position = { x: 0, y: 0, z: 0 }
  const worldPos = (m: (typeof monsters)[number]) => {
    position.x = m.mesh.position.x * m.parent.scale.x + m.parent.position.x
    position.y = m.mesh.position.y + m.parent.position.y
    position.z = m.mesh.position.z + m.parent.position.z
    return position
  }
  const pickNearest = (px: number, py: number, pz: number, radius = 3.3, contactOnly = false) => {
    let best: (typeof monsters)[number] | null = null
    let bestDist = Infinity
    for (const m of monsters) {
      if (contactOnly && m.frozenRemaining > 0) continue
      if (lastMoveTime < m.defeatedUntil || !m.mesh.material.visible) continue
      const wp = worldPos(m)
      if (Math.abs(wp.y - py) > 1.65) continue
      const d = Math.hypot(wp.x - px, wp.z - pz)
      if (d <= radius && d < bestDist) {
        best = m
        bestDist = d
      }
    }
    return best ? { m: best, dist: bestDist } : null
  }
  function damage(m: (typeof monsters)[number], px: number, pz: number, dist: number, rawAtk: number): MonsterHitResult {
    const wp = worldPos(m)
    const info = MONSTER_LOOT[m.kind] ?? MONSTER_LOOT[0]
    const dmg = Math.max(1, Math.round(rawAtk - info.def))
    m.hp = Math.max(0, m.hp - dmg)
    m.hitUntil = lastMoveTime + 0.28
    const killed = m.hp <= 0
    if (killed) {
      m.frozenRemaining = 0
      m.defeatedUntil = lastMoveTime + 7.5
      m.aggroUntil = 0
      m.returning = false
    } else {
      // 被打後進入 10 秒仇恨追蹤狀態（每次受擊刷新），並附帶一點受擊後退感
      m.aggroUntil = lastMoveTime + 10.0
      m.returning = false
      const kx = wp.x - px
      const kz = wp.z - pz
      const kd = Math.hypot(kx, kz)
      if (!m.frozenRemaining && kd > 1e-4) {
        const push = m.kind === 10 ? 0.14 : 0.26
        const sgn = m.parent.scale.x < 0 ? -1 : 1
        const nx = m.curX + (kx / kd) * push * sgn
        const nz = m.curZ + (kz / kd) * push
        if (m.mode === 'henesys') {
          if (isHenesysChaseWalkable(nx, nz)) { m.curX = nx; m.curZ = nz }
        } else if (m.mode === 'bridge') {
          m.curX = MathUtils.clamp(nx, -3.95, 3.95)
        } else {
          const xMin = m.kind === 10 ? -1.1 : -1.18
          const xMax = m.kind === 10 ? 1.65 : 1.18
          const zMin = m.parent === scene ? -27.2 : m.kind === 10 ? -21.2 : -21.4
          const zMax = m.parent === scene ? -3.6 : m.kind === 10 ? -16.6 : -1.2
          m.curX = MathUtils.clamp(nx, xMin, xMax)
          m.curZ = MathUtils.clamp(nz, zMin, zMax)
        }
      }
    }
    return { ...wp, zh: info.zh, en: info.en, mesos: info.mesos, hp: m.hp, maxHp: m.maxHp, def: info.def, dist, aggro: !killed, dmg, killed }
  }
  const fade = (material: MeshBasicMaterial, opacity: number) => {
    material.visible = opacity > 0
    if (!material.visible) return
    material.opacity = opacity
    material.alphaTest = .5 * opacity
    material.depthWrite = opacity >= 1
  }
  return {
    freezeInRadius(x: number, z: number, radius: number, durationSec: number, y?: number) {
      const targets: Array<{ id: number; x: number; y: number; z: number; radius: number; zh: string; en: string }> = []
      if (durationSec <= 0) return targets
      for (const [id, m] of monsters.entries()) {
        if (m.hp <= 0 || !m.parent.visible || !m.mesh.visible || !m.mesh.material.visible) continue
        const wp = worldPos(m)
        if (Math.hypot(wp.x - x, wp.z - z) > radius || (y !== undefined && Math.abs(wp.y - y) > 1.65)) continue
        if (!m.frozenRemaining) m.originalColor.copy(m.mesh.material.color)
        m.frozenRemaining = Math.max(m.frozenRemaining, durationSec)
        m.mesh.material.color.setHex(0x8be9ff)
        const { zh, en } = MONSTER_LOOT[m.kind]
        targets.push({ id, ...wp, radius: Math.abs(m.mesh.scale.x) / 2, zh, en })
      }
      return targets
    },
    isMonsterFrozen(meshOrIndex: unknown) {
      const m = typeof meshOrIndex === 'number' ? monsters[meshOrIndex] : monsters.find(m => m.mesh === meshOrIndex)
      return (m?.frozenRemaining ?? 0) > 0
    },
    clearFreeze() {
      for (const m of monsters) {
        if (!m.frozenRemaining) continue
        m.frozenRemaining = 0
        m.mesh.material.color.copy(m.originalColor)
      }
    },
    light(dark: boolean) {
      darkLight = dark
      for (const m of monsters) (m.frozenRemaining ? m.originalColor : m.mesh.material.color).setHex(dark ? 0x8ca6cc : 0xffffff)
    },
    nearby(px: number, py: number, pz: number, radius = 3.3, contactOnly = false): NearbyMonsterInfo | null {
      const hit = pickNearest(px, py, pz, radius, contactOnly)
      if (!hit) return null
      const info = MONSTER_LOOT[hit.m.kind] ?? MONSTER_LOOT[0]
      return { zh: info.zh, en: info.en, mesos: info.mesos, hp: hit.m.hp, maxHp: hit.m.maxHp, def: info.def, dist: hit.dist, aggro: lastMoveTime < hit.m.aggroUntil }
    },
    hunt(px: number, py: number, pz: number, radius = 3.3, rawAtk = 8): MonsterHitResult | null {
      const hit = pickNearest(px, py, pz, radius)
      if (!hit) return null
      return damage(hit.m, px, pz, hit.dist, rawAtk)
    },
    provoke(px: number, py: number, pz: number, radius = 3.3): NearbyMonsterInfo | null {
      const hit = pickNearest(px, py, pz, radius)
      if (!hit) return null
      hit.m.aggroUntil = lastMoveTime + 10.0
      hit.m.returning = false
      const info = MONSTER_LOOT[hit.m.kind] ?? MONSTER_LOOT[0]
      return { zh: info.zh, en: info.en, mesos: info.mesos, hp: hit.m.hp, maxHp: hit.m.maxHp, def: info.def, dist: hit.dist, aggro: true }
    },
    damageInRadius(px: number, py: number, pz: number, radius: number, rawAtk: number): MonsterHitResult[] {
      const hits: MonsterHitResult[] = []
      for (const m of monsters) {
        if (m.hp <= 0 || !m.parent.visible || !m.mesh.visible || !m.mesh.material.visible) continue
        const wp = worldPos(m)
        const dist = Math.hypot(wp.x - px, wp.z - pz)
        if (dist <= radius && Math.abs(wp.y - py) <= 1.65) hits.push(damage(m, px, pz, dist, rawAtk))
      }
      return hits
    },
    move(time: number, opacity: number, eye?: { x: number; y?: number; z: number }) {
      const elapsedTime = time - lastMoveTime
      const dt = lastMoveTime > 0 ? MathUtils.clamp(elapsedTime, 0, 0.12) : 0
      const freezeDt = MathUtils.clamp(elapsedTime, 0, 0.1)
      lastMoveTime = time
      for (const monster of monsters) {
        const wasFrozen = monster.frozenRemaining > 0
        if (wasFrozen) {
          monster.frozenRemaining = Math.max(0, monster.frozenRemaining - freezeDt)
          if (monster.frozenRemaining > 0) {
            // 巡邏使用絕對時間，扣除定格時間以免解凍時瞬移。
            monster.offset = MathUtils.euclideanModulo(monster.offset - elapsedTime, monster.period)
            fade(monster.mesh.material, opacity)
            continue
          }
        }
        const { mesh, parent, uv, corners, kind, x0, z0, x1, z1, period, walk, ground, mode, offset } = monster
        const spec = MONSTER_LOOT[kind] ?? MONSTER_LOOT[0]
        if (time < monster.defeatedUntil) {
          if (time < monster.hitUntil) {
            const p = 1 - (monster.hitUntil - time) / 0.28
            mesh.material.color.setHex(0xfff4b8)
            fade(mesh.material, Math.max(0, (1 - p) * opacity))
            mesh.position.y += 0.035
          } else {
            fade(mesh.material, 0)
          }
          continue
        }
        if (monster.hp <= 0 && time >= monster.defeatedUntil) {
          monster.hp = monster.maxHp
          monster.hitUntil = 0
          monster.aggroUntil = 0
          monster.returning = false
          monster.curX = x0
          monster.curZ = z0
          mesh.material.color.setHex(darkLight ? 0x8ca6cc : 0xffffff)
        }
        const { width, height, stand, move, scale = 1 } = kinds[kind]
        const clock = (time + offset) % period
        const forward = clock < period / 2
        const elapsed = clock % (period / 2)
        const patrolWalking = elapsed < walk
        const along = Math.min(1, elapsed / walk)
        const frac = forward ? along : 1 - along
        const patrolX = x0 + (x1 - x0) * frac
        const patrolZ = z0 + (z1 - z0) * frac
        const homeX = (x0 + x1) * 0.5
        const homeZ = (z0 + z1) * 0.5

        let chasing = false
        let walking = patrolWalking
        let vx = forward ? x1 - x0 : x0 - x1
        let vz = forward ? z1 - z0 : z0 - z1

        if (!eye) {
          monster.aggroUntil = 0
          monster.returning = false
          monster.curX = patrolX
          monster.curZ = patrolZ
        } else if (time < monster.aggroUntil) {
          // 將玩家世界座標換算至該怪物的局部空間
          const sgn = parent.scale.x < 0 ? -1 : 1
          const localEyeX = (eye.x - parent.position.x) * sgn
          const localEyeZ = eye.z - parent.position.z
          const worldY = mesh.position.y + parent.position.y
          const tooHigh = eye.y !== undefined && Math.abs(eye.y - worldY) > 4.2
          const distToPlayer = Math.hypot(localEyeX - monster.curX, localEyeZ - monster.curZ)
          const distFromHome = Math.hypot(localEyeX - homeX, localEyeZ - homeZ)
          const leashOk = mode === 'henesys'
            ? (!tooHigh && distToPlayer <= 14.5 && distFromHome <= 16.0)
            : mode === 'bridge'
              ? (!tooHigh && Math.abs(localEyeZ - z0) <= 3.6 && distToPlayer <= 10.5)
              : (!tooHigh && Math.abs(localEyeX) <= 3.6 && Math.abs(localEyeZ - z0) <= 10.5 && distToPlayer <= 11.5)
          if (!leashOk) {
            monster.aggroUntil = 0
            monster.returning = true
          } else {
            chasing = true
            walking = true
            monster.chasePhase += dt * 1.35
            const stopDist = kind === 10 ? 0.92 : 0.72
            let tx = localEyeX
            let tz = localEyeZ
            if (mode === 'bridge') {
              tx = MathUtils.clamp(localEyeX, -3.95, 3.95)
              tz = z0
            } else if (mode === 'forest') {
              const xMin = kind === 10 ? -1.1 : -1.18
              const xMax = kind === 10 ? 1.65 : 1.18
              const zMin = parent === scene ? -27.2 : kind === 10 ? -21.2 : -21.4
              const zMax = parent === scene ? -3.6 : kind === 10 ? -16.6 : -1.2
              tx = MathUtils.clamp(localEyeX, xMin, xMax)
              tz = MathUtils.clamp(localEyeZ, Math.max(zMin, z0 - 9.5), Math.min(zMax, z0 + 9.5))
            }
            const toX = tx - monster.curX
            const toZ = tz - monster.curZ
            const toDist = Math.hypot(toX, toZ)
            if (toDist > 0.04) {
              monster.faceVx = toX
              monster.faceVz = toZ
            }
            if (dt > 0 && distToPlayer > stopDist && toDist > 0.06) {
              const step = Math.min(toDist, spec.chaseSpeed * dt)
              const sx = (toX / toDist) * step
              const sz = (toZ / toDist) * step
              if (mode === 'henesys') {
                if (isHenesysChaseWalkable(monster.curX + sx, monster.curZ + sz)) {
                  monster.curX += sx
                  monster.curZ += sz
                } else if (Math.abs(sx) > 1e-4 && isHenesysChaseWalkable(monster.curX + sx, monster.curZ)) {
                  monster.curX += sx
                } else if (Math.abs(sz) > 1e-4 && isHenesysChaseWalkable(monster.curX, monster.curZ + sz)) {
                  monster.curZ += sz
                }
              } else {
                monster.curX += sx
                monster.curZ += sz
              }
            }
            vx = monster.faceVx
            vz = monster.faceVz
          }
        } else if (monster.returning || Math.hypot(monster.curX - patrolX, monster.curZ - patrolZ) > 0.14) {
          // 脫戰後平滑走回原本巡邏點，不瞬移
          monster.returning = true
          walking = true
          monster.chasePhase += dt
          const rx = patrolX - monster.curX
          const rz = patrolZ - monster.curZ
          const rd = Math.hypot(rx, rz)
          if (rd <= 0.14) {
            monster.curX = patrolX
            monster.curZ = patrolZ
            monster.returning = false
          } else if (dt > 0) {
            const step = Math.min(rd, Math.max(1.2, spec.chaseSpeed * 0.85) * dt)
            const sx = (rx / rd) * step
            const sz = (rz / rd) * step
            if (mode !== 'henesys' || isHenesysChaseWalkable(monster.curX + sx, monster.curZ + sz)) {
              monster.curX += sx
              monster.curZ += sz
            } else {
              // 若回程被建築角卡住，沿單軸繞開或逐步貼近巡邏點
              if (isHenesysChaseWalkable(monster.curX + sx, monster.curZ)) monster.curX += sx
              else if (isHenesysChaseWalkable(monster.curX, monster.curZ + sz)) monster.curZ += sz
              else { monster.curX += sx * 0.6; monster.curZ += sz * 0.6 }
            }
            monster.faceVx = rx
            monster.faceVz = rz
          }
          vx = monster.faceVx
          vz = monster.faceVz
        } else {
          monster.curX = patrolX
          monster.curZ = patrolZ
        }

        // 受擊閃金白 → 仇恨追擊帶微怒暖紅 → 平常正常色調
        if (wasFrozen) {
          mesh.material.color.copy(monster.originalColor)
        } else if (time < monster.hitUntil) {
          mesh.material.color.setHex(0xffe08a)
        } else if (chasing) {
          mesh.material.color.setHex(darkLight ? 0xc698b8 : 0xffd2c8)
        } else {
          if (monster.hitUntil > 0 && time >= monster.hitUntil) monster.hitUntil = 0
          mesh.material.color.setHex(darkLight ? 0x8ca6cc : 0xffffff)
        }

        const mx = monster.curX
        const mz = monster.curZ
        mesh.position.x = mx
        mesh.position.z = mz
        // 林道分段會左右鏡像並隨鏡頭前移，距離要換回世界座標。
        const dx = eye ? eye.x - (mx * parent.scale.x + parent.position.x) : 0
        const dz = eye ? eye.z - (mz + parent.position.z) : 0
        // 林道一般怪收緊貼身淡出半徑至 0.55，確保追擊到玩家眼前依然清晰可見可反打。
        const near = mode === 'bridge' ? .4 : mode === 'henesys' ? .45 : kind === 10 ? .85 : .55
        // 偶數林道段（scale.x > 0）的寬平台保留給 BOSS，超級綠水靈只在奇數段的寬平台出現。
        const bossPlatform = mode === 'forest' && kind === 10 && parent !== scene && parent.scale.x > 0
        fade(mesh.material, bossPlatform ? 0 : eye ? opacity * MathUtils.smoothstep(Math.hypot(dx, dz), near, near * 2.25) : opacity)
        if (!mesh.material.visible) continue
        // 原圖臉朝局部 -x，局部與父層 scale.x 符號會自然抵銷，故 (vx > 0) 即面向局部前進方向（從北側回看則再反轉）。
        let mirrored = eye && dz < 0 ? vx < 0 : vx > 0
        let baseY = height * PIXEL * scale
        if (mode === 'bridge') {
          baseY *= eye ? .65 : 1
          mesh.rotation.y = 0
          if (eye) {
            // 沿橋走來時貼圖要正對鏡頭才不會歪斜；錯身瞬間必須轉半圈，所以貼身時先淡出。
            mesh.rotation.y = Math.atan2(dx, dz)
            // 從橋的另一側看，行走方向左右相反。
            mirrored = (vx > 0) === (dz > 0)
          }
        } else if (mode === 'henesys') {
          baseY *= kind === 10 ? .72 : .85
          // 漫遊模式 360° 繞 Y 軸面向鏡頭；首頁 southView 預設面向北側俯瞰鏡頭。
          const rotY = eye ? Math.atan2(dx, dz) : Math.PI
          mesh.rotation.y = rotY
          // 行走方向 (vx, vz) 與相機螢幕右向量 (cos(rotY), -sin(rotY)) 點積為正時向右移動，翻轉鏡像使臉朝前進方向。
          mirrored = vx * Math.cos(rotY) - vz * Math.sin(rotY) > 0
        }
        mesh.scale.y = baseY
        // 原圖面向左。
        mesh.scale.x = (mirrored ? -1 : 1) * width / height * baseY
        const frames = walking ? move : stand
        const animTime = (chasing || monster.returning) ? monster.chasePhase : (walking ? elapsed : elapsed - walk)
        let rest = (animTime * 1000) % frames.reduce((sum, ms) => sum + ms, 0)
        let frame = 0
        while (rest >= frames[frame]) rest -= frames[frame++]
        if (walking) frame += stand.length
        const hitHop = time < monster.hitUntil ? Math.sin(((monster.hitUntil - time) / 0.28) * Math.PI) * 0.16 : 0
        mesh.position.y = ground(mx, mz) + hitHop + mesh.scale.y * (.5 - feet[kind][frame] / height)
        if (frame === monster.shown) continue
        monster.shown = frame
        const count = stand.length + move.length
        for (let corner = 0; corner < 4; corner++) {
          uv.setX(corner, (frame + corner % 2) / count)
          corners.setX(corner, corner % 2 - center[kind][frame] / width)
        }
        uv.needsUpdate = corners.needsUpdate = true
      }
    },
    dispose() {
      for (const { mesh } of monsters) {
        mesh.removeFromParent()
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      for (const map of cache.values()) map.dispose()
      cache.clear()
    }
  }
}
