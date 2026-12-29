import { createForestGovernor, createQualityNoticeGate } from './forestGovernor'
import farMountainsUrl from '../assets/distant-mountains-far.webp?url'
import nearMountainsUrl from '../assets/distant-mountains-near.webp?url'
import normalUrl from '../assets/pbr/wood-plank-n.webp?url'
import roughnessUrl from '../assets/pbr/wood-plank-r.webp?url'
import deckUrl from '../assets/bridge-wood.webp?url'
import valleyCanopyUrl from '../assets/pbr/leaf-canopy-huge.webp?url'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { addBridges, addDistantTreehouses, canopyPoint, lowerPoint, DISTANT_HOUSE_BRIDGES, LOWER_LANDINGS, WALKABLE_DISTANT_HOUSES } from './forestBridges'
import { addAncientTrees } from './forestTrees'
import {
  AdditiveBlending, IcosahedronGeometry, NoColorSpace, Vector2, BoxGeometry, BufferGeometry, Color, DataTexture, ConeGeometry, CylinderGeometry, DirectionalLight,
  DodecahedronGeometry, Float32BufferAttribute, Fog, HemisphereLight, InstancedMesh,
  MathUtils, Matrix4, Plane, Raycaster, RingGeometry, Mesh, PlaneGeometry, MeshBasicMaterial, MeshDepthMaterial, Object3D, PerspectiveCamera, PointLight,
  FrontSide, Light, Points, Scene, ShaderMaterial, SphereGeometry, Vector3, Vector4, WebGLRenderer,
  MeshStandardMaterial, DoubleSide, BackSide, Group, RepeatWrapping, ClampToEdgeWrapping, type Texture, TextureLoader, SRGBColorSpace
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { addFoliage } from './forestFoliage'
import { addFoliageUpgrade, type FoliageUpgradeHandle } from './forestFoliageUpgrade'
import { createForestAtmosphere } from './forestAtmosphere'
import { classifyPbr, createPbrLibrary, type PbrGroup, type PbrLibrary, type QualityTier } from './forestPbrMaterials'
import {
  addVillage, LEFT_FORK, leftFrontClimb, WEST_LADDER_RANGE, leftBalcony, leftHouseWalk, LEFT_LADDER_MAX, LEFT_LADDER_MIN, LEFT_LADDER_STOP,
  upperBalcony, villageClimbs
} from './forestVillage'
import { createPlayerAvatar, type BodyType, type PlayerOutfitId, type PlayerWeaponId } from './forestPlayerAvatar'
import { createForestCombatSkills } from './forestCombatSkills'
import { createHoyoungCompanion, type HoyoungTravelMode, type HoyoungCombatTarget, type HoyoungUpdateParams, type HoyoungAttackEvent } from './forestHoyoungCompanion'
import type { HoyoungOutfitId } from './forestCabinBed'
import hoyoungUnarmedUrl from '../assets/hoyoung-hd2d-unarmed.webp?url'
import hoyoungBoxersUnarmedUrl from '../assets/hoyoung-hd2d-boxers-unarmed.webp?url'
import hoyoungBoxersSoftUnarmedUrl from '../assets/hoyoung-hd2d-boxers-soft-unarmed.webp?url'
import hoyoungBandageUrl from '../assets/hoyoung-hd2d-bandage.webp?url'
import hoyoungBoxersUrl from '../assets/hoyoung-hd2d-boxers.webp?url'
import hoyoungBoxersSoftUrl from '../assets/hoyoung-hd2d-boxers-soft.webp?url'
import hoyoungWhiteBriefsUnarmedUrl from '../assets/hoyoung-hd2d-white-briefs-unarmed.webp?url'
import hoyoungWhiteBriefsSoftUnarmedUrl from '../assets/hoyoung-hd2d-white-briefs-soft-unarmed.webp?url'
import hoyoungWhiteBriefsUrl from '../assets/hoyoung-hd2d-white-briefs.webp?url'
import hoyoungWhiteBriefsSoftUrl from '../assets/hoyoung-hd2d-white-briefs-soft.webp?url'
import { addMonsters, type NearbyMonsterInfo, type MonsterHitResult } from './forestMonsters'
import { addBossPortal, type ActiveBossInfo } from './forestBoss'
import { addForestSky } from './forestSky'
import { addHenesysTownShops } from './forestHenesysTownShops'
import { addBowmanSchool, BOWMAN_SCHOOL_SPEC } from './forestBowmanSchool'
import { addForestMagicLibrary, MAGIC_LIBRARY_CENTER, MAGIC_LIBRARY_STAND_POSE, MAGIC_LIBRARY_TELESCOPE_VIEW } from './forestMagicLibrary'
import { addTownNpcs, buildDefaultHenesysNpcPlacements, TOWN_NPC_CATALOG, type TownNpcKind } from './forestTownNpcs'
import grendelUrl from '../assets/npc-grendel.webp?url'
import athenaUrl from '../assets/npc-athena-pierce.webp?url'
import { addDeck, buildTrail, deckHeight } from './forestTrail'
import { addNorthGate } from './forestNorthGate'
import { CABIN_LAMP, addHomeCabin } from './forestCabin'
import { addCabinWardrobe } from './forestCabinWardrobe'
import { addCabinLounge } from './forestCabinLounge'
import { addCabinDesk as addCabinDeskSeat } from './forestCabinDesk'
import { addCabinBed } from './forestCabinBed'
import { addCabinAppliances } from './forestCabinAppliances'
import { resolveCabinFurnitureCollision } from './forestCabinCollision'
import { addCabinChristmas } from './forestCabinChristmas'
import { addCabinNewYear } from './forestCabinNewYear'
import { addCabinLunarNewYear } from './forestCabinLunarNewYear'
import { addBanners } from './forestBanners'
import { addCupidPark } from './forestCupidPark'
import { addHeroMushroomHouseExterior } from './forestHeroMushroomHouse'
import { addMushroomClockV3, type NearbyCrateInfo, type CrateHitResult } from './forestMushroomClockV3'
export type { NearbyCrateInfo, CrateHitResult }
export type { ShopCrateInfo, ShopCrateHitResult } from './forestWeaponShopV3'
export type { OutdoorPotionInfo, OutdoorPotionPilferResult, OutdoorPotionRewardKind } from './forestHenesysTownShops'
import { addWeaponShopV3 } from './forestWeaponShopV3'
import { addWindmillCottages } from './forestWindmillCottages'
import { addHenesysNature, type HenesysNatureHandle } from './forestHenesysNature'
import {
  addHenesysWorld, henesysLoop, HENESYS_BUILDINGS, HENESYS_ENTRY_Z, HENESYS_EYE_HEIGHT, HENESYS_LAYOUT, HENESYS_POSES, HENESYS_RIVER_BED_Y, HENESYS_RIVER_Y, HENESYS_ROPE_U, HENESYS_SHORT_U, HENESYS_STOPS,
  DECK_OFFSET, queryBridge, sampleHenesysGroundY, sampleHenesysGroundWalkY, isOnHenesysBridge, nearestHenesysStopIndex, henesysNorthEdge, isInConnectorMouth, PARK_ENTRY_U, PARK_EXIT_U, resolveHenesysWorldCollision, ROPE_BRIDGE_DIR, sampleHenesysWalkY, SHORT_BRIDGE_DIR, eastLink, parkBranchLength, parkFront, parkBack, sampleParkBranch, westLink, ropeBridge, shortBridge, type HenesysStop, type HenesysWorldHandle,
} from './forestHenesysWorld'


export function computeBackdropCameraPose(southView: boolean, aspect: number, x: number, y: number, t: number, scrollProgress = 0) {
  const p = MathUtils.smoothstep(scrollProgress, 0, 1)
  const bob = Math.sin(t * .35) * .08
  if (southView) {
    const [px, py, pz] = HENESYS_LAYOUT.southView.position
    const [tx, ty, tz] = HENESYS_LAYOUT.southView.target
    const advance = .3 * p
    return {
      position: [px - x * 1.1 + (tx - px) * advance, py + y * .45 + bob + (ty - py) * advance, pz + (tz - pz) * advance],
      target: [tx - x * .4, ty - y * .35, tz],
    } as const
  }
  const center = MathUtils.clamp((1.5 - aspect) * 1.8, 0, 1) * 6.6
  const arc = Math.sin(Math.PI * p)
  return {
    position: [center + x * 1.45 + .85 * arc, 2.2 + y * .68 + bob + .95 * arc, 14.75 - 7.95 * p],
    target: [center + x * .36 + .35 * arc, 2.45 - y * .48, 0 - 8.5 * p],
  } as const
}

type Walk = {
  x: number; z: number; vx: number; vz: number; sway: number; bob: number
  path: number | 'bridge' | 'henesys' | 'shortBridge' | 'ropeBridge' | 'eastLink' | 'westLink' | null; height: number; across: number; pan: number; returning: boolean; frontClimb: boolean; logOffset: number; parkSide: -1 | 1 | null; parkDist: number; room: number; entry: number
  feetY?: number; vy?: number; airborne?: boolean; fallStartY?: number; edgeHoldTimer?: number; eyeOffset?: number
  henesysRoom?: string | null; henesysRoomLabel?: string
  orbiting?: boolean
  telescopeFov?: number
}

// 鏡框以 vmin 為直徑單位，直向畫面需將短邊的水平視角換算為相機的垂直視角。
export function telescopeVerticalFov(fov: number, aspect: number) {
  const vertical = aspect < 1 ? 2 * Math.atan(Math.tan(fov * Math.PI / 360) / aspect) * 180 / Math.PI : fov
  return MathUtils.clamp(vertical, 6, 110)
}

export interface SurfaceHit {
  y: number
  eyeOffset: number
  kind: 'bridge' | 'trail' | 'cabin' | 'loft' | 'stairs' | 'porch' | 'yard' | 'balcony' | 'log' | 'connector' | 'rock' | 'henesys' | 'villageRoom'
  zone: 'forest' | 'cabin' | 'henesys'
}

export interface OpenWorldStepResult {
  x: number
  z: number
  floorY: number | null
  eyeOffset: number
  hasFloor: boolean
  offCliff: boolean
  onBridge: boolean
  drowning: boolean
  waterDepth: number
  insideHouseKey: string | null
  insideHouseLabelZh: string
  insideHouseLabelEn: string
  nearDoorKey: string | null
  nearDoorLabelZh: string
  nearDoorLabelEn: string
  inHenesysZone: boolean
  nearestStopIdx: number
  nearestConnector: 'westLink' | 'eastLink' | 'shortBridge' | 'ropeBridge' | null
}

export interface NearbyLadderInfo {
  path: number | 'bridge'
  across?: number
  height?: number
  frontClimb?: boolean
  zh: string
  en: string
  dist: number
}

export type { NearbyMonsterInfo, MonsterHitResult, ActiveBossInfo }
export interface NearbyNpcInfo {
  id: string
  kind: TownNpcKind | 'grendel' | 'athena'
  nameZh: string
  nameEn: string
  roleZh: string
  roleEn: string
  portraitUrl: string
  dist: number
}

export function createForestNavigation() {
  const NEAR_TREEHOUSES = [
    // 左上藍屋、左下石榴紅屋、右下藍主屋（牆心與陽台不同心！）、右上石榴紅屋（同步 forestVillage 加寬陽台與正門朝向）
    { bx: -5.38, bz: 0.45, br: 1.80, baseY: 2.02, y: 2.08, eye: 1.04, wx: -5.38, wz: 0.45, wallR: 0.94, scale: 0.72, doorA: 0.55, gaps: [.9, 1.38] },
    { bx: -8.55, bz: -0.08, br: 2.02, baseY: -.76, y: -0.69, eye: 1.05, wx: -8.55, wz: -0.08, wallR: 1.09, scale: 0.84, doorA: 0.52, gaps: [1.12] },
    { bx: 6.40, bz: 1.25, br: 2.30, baseY: -.64, y: -0.57, eye: 1.05, wx: 6.72, wz: 0.87, wallR: 1.17, scale: 0.90, doorA: -0.14, gaps: [.42, .8, 1.18] },
    { bx: 9.65, bz: 1.05, br: 1.98, baseY: 2.34, y: 2.41, eye: 1.04, wx: 9.65, wz: 1.05, wallR: 1.07, scale: 0.82, doorA: 0.0, gaps: [-.68, .654] },
  ] as const
  const isInCottageInteriorZones = (c: ReturnType<typeof addWindmillCottages>['cottages'][number], px: number, pz: number): boolean => {
    for (const z of c.interiorZones) {
      if (z.kind === 'circle') {
        const r = Math.max(0.05, z.radius ?? 1)
        if ((px - z.cx) ** 2 + (pz - z.cz) ** 2 <= r * r) return true
      } else {
        const yaw = z.yaw ?? 0
        const cs = Math.cos(yaw), sn = Math.sin(yaw)
        const dx = px - z.cx, dz = pz - z.cz
        const lx = dx * cs - dz * sn
        const lz = dx * sn + dz * cs
        if (Math.abs(lx) <= (z.halfW ?? 0.5) && Math.abs(lz) <= (z.halfD ?? 0.5)) return true
      }
    }
    return false
  }

  const CABIN_FLOOR_RADIUS = 3.26

  const nearDoorOpen = NEAR_TREEHOUSES.map(() => 0)

  const CONNECTOR_HALF_WIDTH = 0.86
  const CONNECTOR_DECKS = ([
    ['westLink', westLink.route, -0.80],
    ['eastLink', eastLink.route, -0.57],
    ['shortBridge', shortBridge, -2.18],
    ['ropeBridge', ropeBridge, -1.50],
  ] as const).map(([key, r, startY]) => {
    const a = r.pose(0)
    const b = r.pose(1)
    const endY = sampleHenesysWalkY(b[0], b[2])
    const dx = b[0] - a[0], dz = b[2] - a[2]
    const project = (x: number, z: number) => ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)
    const surface = (x: number, z: number, halfWidth = CONNECTOR_HALF_WIDTH): SurfaceHit | null => {
      const u = project(x, z)
      if (u < -0.06 || u > 1.06) return null
      const t = MathUtils.clamp(u, 0, 1)
      if (Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t) > halfWidth) return null
      return {
        y: MathUtils.lerp(startY, endY, t),
        eyeOffset: MathUtils.lerp(1.26, HENESYS_EYE_HEIGHT, t),
        kind: 'connector',
        zone: t > 0.78 ? 'henesys' : 'forest',
      }
    }
    return { key, ax: a[0], az: a[2], bx: b[0], bz: b[2], startY, endY, dx, dz, project, surface }
  })

  const CANOPY_DX = 8.62, CANOPY_DZ = -1.44, CANOPY_L2 = CANOPY_DX * CANOPY_DX + CANOPY_DZ * CANOPY_DZ
  const LOWER_DX = 8.78, LOWER_DZ = -1.10, LOWER_L2 = LOWER_DX * LOWER_DX + LOWER_DZ * LOWER_DZ

  // 可走面與欄內範圍共用投影。各段取聯集，接頭不放置橫跨路口的碰撞牆。
  const forestBridgeSurfaces = (px: number, pz: number, inner: boolean) => {
    const hits: SurfaceHit[] = []
    const tc = ((px + 3.6) * CANOPY_DX + (pz + 10.6) * CANOPY_DZ) / CANOPY_L2
    if (tc >= -.015 && tc <= 1.015) {
      const [x, y, z] = canopyPoint(MathUtils.clamp(tc, 0, 1))
      if (Math.hypot(px - x, pz - z) <= (inner ? .52 : .72))
        hits.push({ y: y + .05, eyeOffset: 1.2, kind: 'bridge', zone: 'forest' })
    }
    const tl = ((px + 3.95) * LOWER_DX + (pz + 10.5) * LOWER_DZ) / LOWER_L2
    if (tl >= -.035 && tl <= 1.015) {
      const [x, y, z] = lowerPoint(MathUtils.clamp(tl, 0, 1))
      if (Math.hypot(px - x, pz - z) <= (inner ? .60 : .78))
        hits.push({ y: y + .14, eyeOffset: 1.2, kind: 'bridge', zone: 'forest' })
    }
    for (const [x, y, z] of LOWER_LANDINGS) {
      if (Math.hypot(px - x, pz - z) <= (inner ? 1.04 : 1.32))
        hits.push({ y: y + .10, eyeOffset: 1.2, kind: 'balcony', zone: 'forest' })
    }
    for (const { h, x, z, ux, uz, start, end, y0, y1 } of DISTANT_HOUSE_BRIDGES) {
      const d = (px - x) * ux + (pz - z) * uz
      const side = (pz - z) * ux - (px - x) * uz
      if (d >= start - .2 && d <= end + .25 && Math.abs(side) <= (inner ? .37 : .575)) {
        const y = MathUtils.lerp(y0, y1, MathUtils.clamp((d - start) / (end - start), 0, 1))
        hits.push({ y, eyeOffset: 1.2, kind: 'bridge', zone: 'forest' })
      }
      const radius = Math.hypot(px - h.x, pz - h.z)
      if (radius <= 1.5 * h.r - (inner ? .2 : 0)) {
        const inside = radius <= .95 * h.r
        hits.push({ y: h.y + (inside ? .105 * h.r : .03), eyeOffset: inside ? 1.08 : 1.2, kind: 'balcony', zone: 'forest' })
      }
    }
    return hits
  }

  return { NEAR_TREEHOUSES, nearDoorOpen, CONNECTOR_DECKS, CONNECTOR_HALF_WIDTH,
    forestBridgeSurfaces, isInCottageInteriorZones, CABIN_FLOOR_RADIUS }
}

export function createNpcLookup(
  navigation: ReturnType<typeof createForestNavigation>,
  placements: ReturnType<typeof buildDefaultHenesysNpcPlacements>,
  weaponShop: Pick<ReturnType<typeof addWeaponShopV3>, 'isInside'>,
  townShops: Pick<ReturnType<typeof addHenesysTownShops>, 'getInsideShop'>,
  windmillCottages: Pick<ReturnType<typeof addWindmillCottages>, 'cottages'>,
  magicLibrary: Pick<ReturnType<typeof addForestMagicLibrary>, 'isInside'>,
  bowmanSchool: Pick<ReturnType<typeof addBowmanSchool>, 'isInside' | 'getAthenaWorldPos'>,
) {
  const { NEAR_TREEHOUSES, isInCottageInteriorZones, CABIN_FLOOR_RADIUS } = navigation
  const spaceAt = (x: number, z: number) => {
    if (weaponShop.isInside(x, z)) return weaponShop
    const shop = townShops.getInsideShop(x, z, true)
    if (shop) return shop
    for (const cottage of windmillCottages.cottages) {
      if (isInCottageInteriorZones(cottage, x, z)) return cottage
    }
    if (magicLibrary.isInside(x, z)) return magicLibrary
    if (bowmanSchool.isInside(x, z)) return bowmanSchool
    const cabin = HENESYS_BUILDINGS.cabin
    if (Math.hypot(x - cabin.x, z - cabin.z) <= CABIN_FLOOR_RADIUS) return cabin
    for (const h of NEAR_TREEHOUSES) {
      if (Math.hypot(x - h.wx, z - h.wz) <= h.wallR) return h
    }
    for (const h of WALKABLE_DISTANT_HOUSES) {
      if (Math.hypot(x - h.x, z - h.z) <= .95 * h.r) return h
    }
    return null
  }
  const roles = { blacksmith: 'Weapons & armor', chiefStan: 'Village chief', mrsMingMing: 'Festival organizer',
    potionClerk: 'Potion merchant', bigHeadward: 'Prince', nursePretty: 'Beauty nurse', fmGuide: 'Market guide' }
  const speakers = placements.map(p => ({
    ...p, roleZh: TOWN_NPC_CATALOG[p.kind].roleZh, roleEn: roles[p.kind], portraitUrl: TOWN_NPC_CATALOG[p.kind].url,
  }))
  const library = MAGIC_LIBRARY_CENTER
  const allSpeakers = [...speakers, {
    id: 'npc-grendel', kind: 'grendel' as const, nameZh: '漢斯', nameEn: 'Grendel the Really Old',
    roleZh: '大魔法師', roleEn: 'Archmage', portraitUrl: grendelUrl,
    x: library.x + 3.35 - .56, y: library.y + .28, z: library.z,
  }, {
    id: 'athena', kind: 'athena' as const, nameZh: '赫莉娜', nameEn: 'Athena Pierce',
    roleZh: '弓箭手轉職教官', roleEn: 'Bowman Job Instructor', portraitUrl: athenaUrl,
    ...bowmanSchool.getAthenaWorldPos(),
  }]
  // Fixed anchors and reusable results keep the per-frame query allocation-free.
  const candidates = allSpeakers.map(npc => ({
    npc, space: spaceAt(npc.x, npc.z), radius: npc.kind === 'athena' ? 3.4 : 3.6,
    info: { ...npc, dist: 0 },
  }))
  return (px: number, feetY: number, pz: number): NearbyNpcInfo | null => {
    let nearest: NearbyNpcInfo | null = null
    let room: ReturnType<typeof spaceAt> | undefined
    for (let i = 0; i < candidates.length; i++) {
      const { npc, space, radius, info } = candidates[i]
      const d2 = (npc.x - px) ** 2 + (npc.z - pz) ** 2
      if (d2 > radius * radius || Math.abs(feetY - npc.y) > 1.35) continue
      if (room === undefined) room = spaceAt(px, pz)
      if (room !== space) continue
      const dist = Math.sqrt(d2)
      if (!nearest || dist < nearest.dist) {
        info.dist = dist
        nearest = info
      }
    }
    return nearest
  }
}

export interface VillageStopPose {
  x: number
  floorY: number
  z: number
  yaw: number
  pitch: number
  stop: HenesysStop
}

export interface VillageDoorToggleResult {
  key: string
  opened: boolean
  labelZh: string
  labelEn: string
}
const highLogEye = (x: number) => 5.74 + .58 * Math.sin(x * .45) + 1.26

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const ringEntryU = PARK_ENTRY_U
const ringExitU = PARK_EXIT_U
const connectors = [
  ['eastLink', eastLink.joinU, eastLink.dir, eastLink.route],
  ['westLink', westLink.joinU, westLink.dir, westLink.route],
  ['shortBridge', HENESYS_SHORT_U, SHORT_BRIDGE_DIR, shortBridge],
  ['ropeBridge', HENESYS_ROPE_U, ROPE_BRIDGE_DIR, ropeBridge],
] as const
function henesysMetersPerU(u: number) {
  const du = .001
  const u0 = Math.max(0, u - du)
  const u1 = Math.min(1, u + du)
  const span = u1 - u0
  if (span < 1e-6) return henesysLoop.length
  const a = henesysLoop.pose(u0)
  const b = henesysLoop.pose(u1)
  return Math.max(henesysLoop.length * .45, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / span)
}
const SUN_DIR = new Vector3(5, 12, 5).normalize()
const AFTERNOON_DIR = new Vector3(-.52, .48, 1).normalize()
const SUNSET_DIR = new Vector3(-.64, .092, 1).normalize()
function softenPolyhedronNormals(geo: BufferGeometry, radialBlend = .38) {
  geo.computeVertexNormals()
  const pos = geo.attributes.position, nor = geo.attributes.normal
  const v = new Vector3(), n = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize()
    n.fromBufferAttribute(nor, i).lerp(v, radialBlend).normalize()
    nor.setXYZ(i, n.x, n.y, n.z)
  }
  nor.needsUpdate = true
  return geo
}
const upper = canopyPoint(.8)[1] - .3, lower = lowerPoint(.76)[1] - .3
// 左梯腳在 .232，鏡頭從 .33 側身接梯，避免穿過底部橫檔。
const LEFT_TOP_T = 5 / 26, LEFT_LOW_T = .33
const LEFT_TOP_YAW = 2.4, LEFT_LOW_YAW = 1.62
// 停靠眼高落在 1.63（接近主路 1.70 且避開左繩梯 r=10/11 橫檔正切視線）。
const LEFT_DECK_H = lower + (.48 - lowerPoint(LEFT_LOW_T)[1]) / (canopyPoint(LEFT_TOP_T)[1] - lowerPoint(LEFT_LOW_T)[1]) * (upper - lower)
type Route = { pose: (u: number) => readonly number[] }
function unitXZ(a: readonly number[], b: readonly number[]): [number, number] {
  const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz) || 1
  return [dx / len, dz / len]
}
const canopyDir = unitXZ(canopyPoint(LEFT_TOP_T), canopyPoint(.8))
const lowerDir = unitXZ(lowerPoint(LEFT_LOW_T), lowerPoint(.76))
const LEFT_LADDER_FOOT = [-5.45, 0, .8] as const
const LEFT_LADDER_MID = [-4.95, 0, 1.03] as const
const LEFT_LADDER_TOP = [-4.2, 0, 1.38] as const
const HIGH_LOG_LADDER_DIR = unitXZ([-3.75, 0, .68], [-2.025, 0, -.45])
// 空中木梯實體底點位於 skyFoot 東北側 [8.22, -.62, 2.19]（villageClimbs[2] 的 z≈2.75 為相機退後視距軌跡）。
const SKY_LADDER_DIR = unitXZ([7.72, 0, 2.55], [8.22, 0, 2.19])
const SKY_SHORT_DIR = unitXZ([7.72, 0, 2.55], [7.16, 0, 3.23])
function routeTangent(r: Route, u: number): [number, number] {
  return unitXZ(r.pose(Math.max(0, u - .01)), r.pose(Math.min(1, u + .01)))
}
function routeDot(camYaw: number, tx: number, tz: number) {
  return -Math.sin(camYaw) * tx - Math.cos(camYaw) * tz
}
function routeStep(forward: number, camYaw: number, tx: number, tz: number, dead = .2) {
  const dot = forward * routeDot(camYaw, tx, tz)
  if (Math.abs(dot) < dead) return 0
  return Math.sign(dot) * Math.min(1, Math.abs(dot) * 1.25)
}
type Shape = 'plank' | 'box' | 'log' | 'cone' | 'rock' | 'ball' | 'glow' | 'lightBox' | 'glass'
export type Weather = 'sunny' | 'sunset' | 'starry' | 'auto' | 'clear' | 'rain' | 'snow' | 'blizzard'
export type Backdrop = 'henesys' | 'forest'
export type { HenesysStop }
export type Put = (shape: Shape, color: number, x: number, y: number, z: number,
  w: number, h: number, d: number, rz?: number, ry?: number, rx?: number) => void

/** World-space request for the scene's single indoor lamp. */
export type InteriorLight = Pick<PointLight, 'position' | 'color' | 'intensity' | 'distance' | 'decay'>

export function updateInteriorLamp(lamp: PointLight, cabinIntensity: number, room?: InteriorLight) {
  // applyMood has already restored the cabin's day/night color this frame.
  if (room && room.intensity > 0) {
    lamp.position.copy(room.position)
    lamp.color.copy(room.color)
    lamp.intensity = room.intensity
    lamp.distance = room.distance
    lamp.decay = room.decay
  } else {
    lamp.position.set(CABIN_LAMP.x, CABIN_LAMP.y - .32, CABIN_LAMP.z)
    lamp.intensity = cabinIntensity
    lamp.distance = 10.5
    lamp.decay = 1.35
  }
}

export type ForestScene = ReturnType<typeof buildForest>

export function buildForest(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, onTextureLoad: () => void, onThunder?: () => void,
  onQualityChange?: (fps: number, change: 'particles' | 'distance' | 'mid' | 'low' | 'resolution', scale: number) => void) {
  const sampleFrame = createForestGovernor()
  const notify = createQualityNoticeGate()
  let density = 1
  let distanceScale = 1
  let resolution = 1
  const renderer = new WebGLRenderer({ canvas, context })
  const scene = new Scene()
  const camera = new PerspectiveCamera(52, 1, .1, 70)
  const mist = new Color()
  const entrance = new Color(), twilight = new Color()
  const abyss = new Color(0x0b0716), bossGlow = new Color()
  let night = false
  scene.background = mist
  scene.fog = new Fog(mist, 13, 43)
  const daylight = new HemisphereLight(0xeaf6ff, 0x6f9a6a)
  const sun = new DirectionalLight(0xfff2d8)
  sun.position.set(5, 12, 5)
  // The canopy and village are static; atmosphere handles PCFShadowMap + texel-snapped on-demand rebake.
  sun.castShadow = true
  const lamp = new PointLight(0xffa84c, 4.2, 14, 1.45)
  lamp.position.set(5.4, 1.5, 0.9)
  const lampWest = new PointLight(0xffa84c, 4.2, 14, 1.45)
  lampWest.position.set(-5.6, 1.5, -0.3)
  const cabinLamp = new PointLight(0xffe3c2, 0)
  updateInteriorLamp(cabinLamp, 0)
  scene.add(daylight, sun, lamp, lampWest, cabinLamp)

  let pbr: PbrLibrary | null = null
  let foliageUpgrade: FoliageUpgradeHandle | null = null
  let henesysWorld: HenesysWorldHandle | null = null
  let henesysNature: HenesysNatureHandle | null = null
  let lastW = 0, lastH = 0
  const populations = new Map<InstancedMesh, Record<QualityTier, number>>()
  const atmosphere = createForestAtmosphere(renderer, scene, camera, { sun, daylight, cabinLamp }, {
    initialW: typeof innerWidth !== 'undefined' ? innerWidth : 1280,
    onTierChange: (next: QualityTier) => {
      for (const [mesh, counts] of populations) mesh.count = Math.ceil(counts[next] * density)
      pbr?.setTier(next)
      foliageUpgrade?.setTier(next)
      henesysNature?.setTier(next)
      if (lastW > 0 && lastH > 0) applyResize(lastW, lastH)
      henesysWorld?.setNight(night, atmosphere.usesComposer && next !== 'low')
    }
  })
  const tier = atmosphere.tier
  const maxAniso = renderer.capabilities.getMaxAnisotropy?.() ?? 4
  const warmMaps = new Set<Texture>()
  const onTextureReady = (map: Texture) => warmMaps.add(map)
  pbr = createPbrLibrary({ tier, maxAnisotropy: maxAniso, onTextureLoad, onTextureReady })

  type InternalShape = Shape | 'bevelBox' | 'bevelPlank'
  const baseBox = new BoxGeometry()
  const basePlank = new BoxGeometry()
  const roundedUnit = tier === 'low' ? null : new RoundedBoxGeometry(1, 1, 1, 1, .055)
  const bevelBox = roundedUnit ?? baseBox
  const bevelPlank = roundedUnit ?? basePlank
  const geometries: Record<InternalShape, BufferGeometry> = {
    plank: basePlank, bevelPlank, box: baseBox, bevelBox, lightBox: new BoxGeometry(), glass: new BoxGeometry(),
    log: new CylinderGeometry(.46, .5, 1, tier === 'low' ? 12 : 16),
    rock: softenPolyhedronNormals(new DodecahedronGeometry(.5, 0), .38),
    cone: new ConeGeometry(.5, 1, tier === 'low' ? 8 : 14),
    ball: new SphereGeometry(.5, tier === 'low' ? 12 : 16, tier === 'low' ? 8 : 12),
    glow: new SphereGeometry(.5, 10, 8)
  }
  const uniqueGeos = new Set(Object.values(geometries))
  const litGlow = new MeshBasicMaterial({ toneMapped: false })
  const litWindow = new MeshBasicMaterial({ toneMapped: false })
  // 玻璃：半透明不寫深度、不投陰影；put 色用白色避免與材質色相乘變暗。
  const glassMat = new MeshStandardMaterial({ color: 0xbfe3f2, transparent: true, opacity: .18, depthWrite: false, side: DoubleSide, roughness: .12, metalness: 0 })
  // Use one board per plank. Rotate the grain on crosswise bridge planks,
  // selecting a different strip of the same atlas for adjacent instances.
  const deckWood = new TextureLoader().load(deckUrl, onTextureLoad)
  deckWood.colorSpace = SRGBColorSpace
  deckWood.anisotropy = Math.min(8, maxAniso)
  const deckNormal = new TextureLoader().load(normalUrl, onTextureLoad)
  const deckRoughness = new TextureLoader().load(roughnessUrl, onTextureLoad)
  deckNormal.colorSpace = deckRoughness.colorSpace = NoColorSpace
  deckNormal.anisotropy = deckRoughness.anisotropy = deckWood.anisotropy
  const deckMaterial = new MeshStandardMaterial({
    map: deckWood, roughness: .84, normalMap: deckNormal, normalScale: new Vector2(.55, .55), roughnessMap: deckRoughness
  })
  deckMaterial.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec2 boardUv = length(instanceMatrix[0].xyz) < length(instanceMatrix[2].xyz) ? uv.yx : uv;
        float strip = floor(fract(sin(float(gl_InstanceID) * 127.1 + 311.7) * 43758.5453) * 5.0);
        vMapUv = vec2(.02 + .96 * boardUv.x, .045 + .195 * strip + .12 * boardUv.y);
        vNormalMapUv = vRoughnessMapUv = vMapUv;
      #endif
    `)
  }
  const pieces = new Map<string, { shape: InternalShape; group: PbrGroup; items: { matrix: Matrix4; tint: Color }[] }>()
  const part = new Object3D()
  const pushPiece = (
    shape: Shape, color: number, explicit: PbrGroup | undefined,
    x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0, rx = 0
  ) => {
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    part.rotation.set(rx, ry, rz)
    part.updateMatrix()
    let outShape: InternalShape = shape
    if (tier !== 'low' && (shape === 'box' || shape === 'plank')) {
      const minS = Math.min(Math.abs(w), Math.abs(h), Math.abs(d))
      const maxS = Math.max(Math.abs(w), Math.abs(h), Math.abs(d))
      const ar = maxS / Math.max(minS, 1e-4)
      if (shape === 'box' && ar <= 4.2 && minS >= .038 && maxS <= 4) outShape = 'bevelBox'
      else if (shape === 'plank' && ar <= 4.5 && minS >= .038 && maxS <= 3) outShape = 'bevelPlank'
    }
    const group: PbrGroup = shape === 'glow' || shape === 'lightBox' || shape === 'glass' ? 'emissive'
      : shape === 'plank' ? 'plank'
      : explicit ?? classifyPbr(shape, color, w, h, d)
    const key = `${outShape}:${group}`
    let bucket = pieces.get(key)
    if (!bucket) { bucket = { shape: outShape, group, items: [] }; pieces.set(key, bucket) }
    const tint = new Color(color)
    if (group === 'plank') tint.lerp(new Color(0xffffff), .56)
    bucket.items.push({ matrix: part.matrix.clone(), tint })
  }
  const put: Put = (shape, color, x, y, z, w, h, d, rz = 0, ry = 0, rx = 0) =>
    pushPiece(shape, color, undefined, x, y, z, w, h, d, rz, ry, rx)
  const tag = (group: PbrGroup): Put => (shape, color, x, y, z, w, h, d, rz = 0, ry = 0, rx = 0) =>
    pushPiece(shape, color, group, x, y, z, w, h, d, rz, ry, rx)

  const village = addVillage(put, tag, scene)

  // Short wooden stair from the left log walk to the clock road.
  const westWood = tag('timber')
  const [wx, wz] = westLink.dir
  const westYaw = Math.atan2(wx, wz)
  for (let i = 0; i < 8; i++) {
    const u = .205 + i * .09
    const [x, , z] = westLink.route.pose(u)
    const top = -.815 - i * .092
    put('plank', 0xb27b4c, x, top - .065, z, 1.04, .13, .302, 0, westYaw)
    for (const side of [-1, 1]) {
      const sx = x + side * wz * .47, sz = z - side * wx * .47
      westWood('box', 0x68412d, sx, top - .19, sz, .11, .16, .31, 0, westYaw)
      if (i === 1 || i === 5) westWood('log', 0x75462c, sx, top - 2.1, sz, .13, 4.05, .13)
    }
  }
  // Upper landing to the weapon shop road. Keep the lower ladder clear.
  const [ex, ez] = eastLink.dir
  const eastYaw = Math.atan2(ex, ez)
  for (let i = 0; i < 10; i++) {
    const u = (i + .5) / 10
    const [px,,pz] = eastLink.route.pose(u)
    const top = -.57 - i * .059
    put('plank', 0xbc8253, px, top - .06, pz, 1.12, .12, .303, 0, eastYaw)
    for (const side of [-1, 1]) {
      const sx = px + side * ez * .51, sz = pz - side * ex * .51
      // 托木外緣內縮 4 mm，避開與踏板側面重疊的 3 cm 高區段。
      westWood('box', 0x75462c, sx, top - .175, sz, .092, .17, .325, 0, eastYaw)
      if (i === 2 || i === 7) westWood('log', 0x75462c, sx, top - 1.14, sz, .13, 2.1, .13)
    }
  }
  const sky = addForestSky(scene, {
    tier, onTextureLoad,
    onSkyTextureLoad: (kind, tex) => atmosphere.updateEnvironmentFromSky(kind, tex),
  })
  const ancient = addAncientTrees(scene,sky.uniforms)
  // A high log path running across the near trees, with hanging vines below.
  for (let i = -34; i <= 34; i++) {
    const x = i*.225
    const y = 5.74 + .58*Math.sin(x*.45) + .06*Math.cos(i*6.5)
    const tint = new Color(0x75462c).multiplyScalar(.91 + .18 * MathUtils.euclideanModulo(Math.sin(i*127.1+311.7)*43758.5453, 1))
    put('log',tint.getHex(),x,y,-1.15,.23,1.25,.23,0,0,Math.PI/2)
    put('plank',0xcdca91,x,y+.116,-1.15,.22,.04,1.26)
    if (i%9===0) put('log',0x764a33,x,y-.13,-1.15,.16,1.9,.16,0,0,Math.PI/2)
    // 兩端離樹幹較遠，以兩根細橫木插入樹身承重。
    if (Math.abs(i)===34 || Math.abs(i)===30) put('log',0x764a33,x,y-.13,-2,.16,2.2,.16,0,0,Math.PI/2)
  }
  const disposeFoliage = addFoliage(scene)
  // 北側吊橋＋遠景雙層棧道＋六棟遠處蘑菇樹屋（forestBridges，概念圖重建；步行座標不變）。
  const disposeBridges = addBridges(put, tag, scene)
  addDistantTreehouses(put, tag, village.addTrailDetails(scene))
  addDeck(put, -.3, -30, deckHeight, tag, village.addTrailDetails(scene))
  // 北側魔法森林入口拱門（第一座北側重蓋地標，柱在棧道外不擋路）。
  const northGate = addNorthGate(scene, deckHeight(-6), -6, onTextureLoad)
  const banners = addBanners(scene, put, onTextureLoad)
  const meshes: InstancedMesh[] = []
  // 深谷樹海去背真實葉冠與樹幹（取代原本 7-11m 巨型封閉幾何球，兼具蓬鬆葉緣剪影與極致效能）
  const valleyLeafTex = typeof document !== 'undefined'
    ? new TextureLoader().load(valleyCanopyUrl, onTextureLoad)
    : null
  if (valleyLeafTex) {
    valleyLeafTex.colorSpace = SRGBColorSpace
    valleyLeafTex.anisotropy = Math.min(4, maxAniso)
  }
  const valleyLeafMat = new MeshStandardMaterial({
    map: valleyLeafTex,
    alphaTest: 0.34,
    side: DoubleSide,
    roughness: 0.88,
    metalness: 0,
    vertexColors: true,
  })
  const valleyTrunkMat = new MeshStandardMaterial({
    color: 0x3b3126,
    roughness: 0.96,
    metalness: 0,
  })
  // 4 片交叉微拱去背葉冠（3 片 60° 立體交叉＋1 片微斜頂冠，每團僅 8 三角形，遠近皆呈現蓬鬆葉緣剪影）
  const valleyCrownGeo = (() => {
    const posArr: number[] = [], norArr: number[] = [], uvArr: number[] = [], colArr: number[] = [], idxArr: number[] = []
    const pushQuad = (angY: number, tiltX: number, liftY: number, w: number, h: number, bShade: number, tShade: number) => {
      const base = posArr.length / 3
      const m = new Matrix4().makeRotationY(angY).multiply(new Matrix4().makeRotationX(tiltX))
      const corners: [number, number, number, number, number, number][] = [
        [-w * .5, -h * .42 + liftY, 0, 0, 0, bShade],
        [ w * .5, -h * .42 + liftY, 0, 1, 0, bShade],
        [ w * .5,  h * .58 + liftY, 0, 1, 1, tShade],
        [-w * .5,  h * .58 + liftY, 0, 0, 1, tShade],
      ]
      const v = new Vector3()
      for (const [cx, cy, cz, u, tv, sh] of corners) {
        v.set(cx, cy, cz).applyMatrix4(m)
        posArr.push(v.x, v.y, v.z)
        // 偏上柔和球面法線，使葉冠受天光與月光自然柔和、杜絕交叉十字硬折線
        v.set(v.x * .45, 0.88 + (tv - .3) * .3, v.z * .45).normalize()
        norArr.push(v.x, v.y, v.z)
        uvArr.push(u, tv)
        colArr.push(sh, sh, sh)
      }
      idxArr.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
    pushQuad(0, .14, 0, 1.05, .86, .56, 1.0)
    pushQuad(Math.PI / 3, -.12, .04, 1.05, .86, .56, 1.0)
    pushQuad(Math.PI * 2 / 3, .10, -.02, 1.05, .86, .56, 1.0)
    pushQuad(.5, -Math.PI * .36, .18, .96, .92, .72, 1.02)
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(posArr, 3))
    g.setAttribute('normal', new Float32BufferAttribute(norArr, 3))
    g.setAttribute('uv', new Float32BufferAttribute(uvArr, 2))
    g.setAttribute('color', new Float32BufferAttribute(colArr, 3))
    g.setIndex(idxArr)
    return g
  })()
  const valleyTrunkGeo = new CylinderGeometry(.16, .34, 1, 6)
  uniqueGeos.add(valleyCrownGeo)
  uniqueGeos.add(valleyTrunkGeo)
  const distantCanopyMat = pbr!.create({
    kind: 'forest-canopy',
    roughness: 0.86,
    metalness: 0,
    envMapIntensity: 0.45,
    normalScale: 0.65,
    tileScale: 0.22,
    albedoStrength: 0.78,
    subsurface: 0.14,
    flatShading: false,
  })
  const valleyCanopyGeo = new IcosahedronGeometry(.5, 1)
  const crown = valleyCanopyGeo.getAttribute('position')
  for (let i = 0; i < crown.count; i++) {
    const x = crown.getX(i), y = crown.getY(i), z = crown.getZ(i)
    const f = 1 + .065*Math.sin(7*x+4*z)*Math.cos(8*y) + .032*Math.sin(13*z-6*y+3*x)
    crown.setXYZ(i, x*f, y*f, z*f)
  }
  valleyCanopyGeo.computeVertexNormals()
  // IcosahedronGeometry duplicates vertices per face. Blend toward the shared radial normal.
  const normals = valleyCanopyGeo.getAttribute('normal')
  const radial = new Vector3()
  for (let i = 0; i < crown.count; i++) {
    radial.fromBufferAttribute(crown, i).normalize()
    normals.setXYZ(i, radial.x, radial.y, radial.z)
  }
  uniqueGeos.add(valleyCanopyGeo)
  const assemble = (parent: Object3D, receiveOnly = false, foliageOverride?: MeshStandardMaterial) => {
    for (const { shape, group, items } of pieces.values()) {
      const mat = shape === 'glow' ? litGlow
        : group === 'plank' ? deckMaterial
        : shape === 'glass' ? glassMat
        : shape === 'lightBox' ? litWindow
        : (group === 'foliage' && foliageOverride) ? foliageOverride
        : pbr!.getGroupMaterial(group as Exclude<PbrGroup, 'emissive'>, false)
      const mesh = new InstancedMesh(foliageOverride && shape === 'rock' ? valleyCanopyGeo : geometries[shape], mat, items.length)
      items.forEach(({ matrix, tint }, i) => { mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, tint) })
      if (group === 'emissive' || foliageOverride) mesh.userData.noShadow = true
      if (shape === 'glass') mesh.renderOrder = 3
      else if (receiveOnly) { mesh.receiveShadow = true; mesh.castShadow = false }
      else if (foliageOverride) { mesh.receiveShadow = false; mesh.castShadow = false }
      parent.add(mesh)
      meshes.push(mesh)
    }
    pieces.clear()
  }
  assemble(scene)
  scene.traverse((object: Object3D) => {
    if (object instanceof Mesh && object.material !== litGlow && object.material !== litWindow && !object.material.transparent && !object.userData.noShadow) {
      object.receiveShadow = true
      object.castShadow = true
    }
  })

  // 從陽台回望的林谷。整組轉向村落，沿用林道巨木和樹屋，不遮住網頁背景的取景位置。
  // 區域 z<0 轉正後在世界 +z，朝前看不見，另組以便整組跳過。
  const valley = new Object3D()
  const back = new Object3D()
  valley.rotation.y = back.rotation.y = Math.PI
  scene.add(valley, back)
  // 近景蕨叢下的岩壁，往谷底收成一片起伏的林冠。
  for (const side of [-1,1]) {
    for (let i=0; i<9; i++) {
      const x = side*(3.8+i*.9), y = -3.15+.18*Math.sin(i*.9)
      put('rock',0x394438,x,y-3.6,-4.15,2.65,8.2,3.1,i*.04,i)
      put('rock',i%2 ? 0x537837 : 0x385933,x,y,-4,2.35,1.6,2.45,0,i)
    }
  }
  const greens = [0x26593b, 0x336e46, 0x3f7e49, 0x2c6348, 0x4b874b]
  const vCrownItemsBack: { m: Matrix4; c: Color }[] = []
  const vTrunkItemsBack: Matrix4[] = []
  const vCrownItemsValley: { m: Matrix4; c: Color }[] = []
  const vTrunkItemsValley: Matrix4[] = []
  const pushValleyTree = (
    crowns: { m: Matrix4; c: Color }[],
    trunks: Matrix4[],
    x: number, y: number, z: number,
    rad: number, h: number, seed: number,
    colorHex: number,
  ) => {
    // 紮根谷底的深棕樹幹
    const trunkH = Math.max(4, y + 14.5)
    part.position.set(x, y - trunkH * .5 - h * .15, z)
    part.rotation.set(Math.sin(seed * 7.1) * .05, seed * 2.3, Math.cos(seed * 5.3) * .05)
    part.scale.set(rad * .24, trunkH, rad * .24)
    part.updateMatrix()
    trunks.push(part.matrix.clone())
    // 主樹冠＋2-3 團層疊蓬鬆側葉冠（真實去背鋸齒葉緣，零硬殼球體感）
    const baseCol = new Color(colorHex)
    const layersCrown: [number, number, number, number, number, number][] = [
      [0, 0, 0, rad * 1.15, h * .95, 1.0],
      [Math.sin(seed * 3.1) * rad * .42, -h * .22, Math.cos(seed * 3.1) * rad * .42, rad * .82, h * .72, .88],
      [Math.sin(seed * 3.1 + 2.2) * rad * .44, -h * .18, Math.cos(seed * 3.1 + 2.2) * rad * .44, rad * .78, h * .68, .94],
    ]
    for (let k = 0; k < layersCrown.length; k++) {
      const [ox, oy, oz, sr, sh, shade] = layersCrown[k]
      part.position.set(x + ox, y + oy, z + oz)
      part.rotation.set(Math.sin(seed + k * 2.1) * .08, seed * 1.7 + k * 1.1, Math.cos(seed + k * 1.9) * .08)
      part.scale.set(sr, sh, sr)
      part.updateMatrix()
      crowns.push({ m: part.matrix.clone(), c: baseCol.clone().multiplyScalar(shade) })
    }
  }
  // 後方深谷樹海（沿區域 -z 鋪開，轉正後在世界 +z 兩側；嚴格避開弓箭手村草地與河道）
  for (let i = 0; i < 120; i++) {
    const x = (i % 15 - 7) * 4.4 + Math.sin(i * 23) * 1.6
    const z = -3.5 - Math.floor(i / 15) * 4.2 + Math.cos(i * 11) * 1.4
    if (-z >= 1.5 && -z <= 49 && Math.abs(x) < 43) continue
    const y = -8.6 + Math.sin(x * .32) * 1.3 + Math.cos(z * .45) * 1.1 - z * .12
    pushValleyTree(vCrownItemsBack, vTrunkItemsBack, x, y, z, 3.6 + (i % 3) * .8, 3.2 + (i % 4) * .5, i * 1.37, greens[i % greens.length])
    if (i % 4 === 0) put('glow', i % 2 ? 0xe1ff90 : 0x8bffed, x, y + 2.2 + Math.sin(i) * 1.2, z, .065, .065, .065)
  }
  assemble(back, false, distantCanopyMat)
  if (vCrownItemsBack.length) {
    const backCrowns = new InstancedMesh(valleyCrownGeo, valleyLeafMat, vCrownItemsBack.length)
    vCrownItemsBack.forEach(({ m, c }, i) => { backCrowns.setMatrixAt(i, m); backCrowns.setColorAt(i, c) })
    backCrowns.userData.noShadow = backCrowns.userData.noAo = true
    backCrowns.castShadow = backCrowns.receiveShadow = false
    back.add(backCrowns); meshes.push(backCrowns)
    const backTrunks = new InstancedMesh(valleyTrunkGeo, valleyTrunkMat, vTrunkItemsBack.length)
    vTrunkItemsBack.forEach((m, i) => backTrunks.setMatrixAt(i, m))
    backTrunks.userData.noShadow = true
    backTrunks.castShadow = backTrunks.receiveShadow = false
    back.add(backTrunks); meshes.push(backTrunks)
  }
  // 谷底有機林床（套用森林苔綠林冠 PBR，外圍柔和抬升銜接遠山）
  const basin = new PlaneGeometry(148, 132, 36, 32).rotateX(-Math.PI/2)
  const ground = basin.getAttribute('position')
  for (let i = 0; i < ground.count; i++) {
    const x = ground.getX(i), z = -ground.getZ(i) // valley rotates by π
    const rise = MathUtils.smoothstep(Math.max(Math.abs(x)-44, z-50, -z-34), 0, 22)
    ground.setY(i, -13 + 1.2*Math.sin(.23*x+.17*z) + .8*Math.cos(.31*z) + 11*rise)
  }
  basin.computeVertexNormals()
  uniqueGeos.add(basin)
  const basinMat = distantCanopyMat
  const basinMesh = new Mesh(basin, basinMat)
  basinMesh.receiveShadow = basinMesh.castShadow = false
  valley.add(basinMesh)
  // 深谷樹海（旋轉 π 後對應世界北側 z ∈ [-48, -2] 峽谷，層巒疊翠、真葉剪影、絕不擋遠山與星空）
  for (let row = 0; row < 10; row++) {
    for (let col = -8; col <= 8; col++) {
      const seed = row * 19.3 + col * 7.7
      const x = col * 4.8 + Math.sin(seed) * 1.8
      const z = 1.8 + row * 4.6 + Math.cos(seed * 1.3) * 1.6
      // 保留近崖低層樹海與遠谷錯落起伏，壓低至 y ∈ [-9.5, -2.0] 呈現遼闊俯瞰峽谷感
      const sideLift = Math.min(5.2, Math.max(0, Math.abs(x) - 14) * .28)
      const nearDip = row === 0 ? -1.4 : 0
      const y = -8.2 + sideLift + nearDip + Math.sin(x * .24 + z * .19) * 1.5 + Math.cos(z * .33) * .8
      pushValleyTree(vCrownItemsValley, vTrunkItemsValley, x, y, z, 4.2 + Math.abs(Math.sin(seed * 2.1)) * 2.2, 3.6 + Math.abs(Math.cos(seed * 1.7)) * 1.5, seed, greens[(row + col + 16) % greens.length])
    }
  }
  if (vCrownItemsValley.length) {
    const valCrowns = new InstancedMesh(valleyCrownGeo, valleyLeafMat, vCrownItemsValley.length)
    vCrownItemsValley.forEach(({ m, c }, i) => { valCrowns.setMatrixAt(i, m); valCrowns.setColorAt(i, c) })
    valCrowns.userData.noShadow = valCrowns.userData.noAo = true
    valCrowns.castShadow = valCrowns.receiveShadow = false
    valley.add(valCrowns); meshes.push(valCrowns)
    const valTrunks = new InstancedMesh(valleyTrunkGeo, valleyTrunkMat, vTrunkItemsValley.length)
    vTrunkItemsValley.forEach((m, i) => valTrunks.setMatrixAt(i, m))
    valTrunks.userData.noShadow = true
    valTrunks.castShadow = valTrunks.receiveShadow = false
    valley.add(valTrunks); meshes.push(valTrunks)
  }
  assemble(valley, false, distantCanopyMat)

  // 聖小熊專屬起點小屋與門廊短橋，直接使用世界座標掛載於 scene（不放進旋轉 180° 的 back）。
  const homeCabin = new Object3D()
  homeCabin.visible = false
  scene.add(homeCabin)
  const disposeCabin = addHomeCabin(put, homeCabin, pbr, tag)
  const cabinAppliances = addCabinAppliances(homeCabin)
  scene.add(cabinAppliances.fireLight)
  // 依台灣時間自動掛載節慶限定裝飾（非檔期 0 Mesh / 0 記憶體）；可透過 ?season=christmas|newyear|lunar|normal 預覽。
  const season = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('season') : null
  const cabinSeason = [
    season === null ? addCabinChristmas(homeCabin) : season === 'christmas' ? addCabinChristmas(homeCabin, true) : null,
    season === null ? addCabinNewYear(homeCabin) : season === 'newyear' ? addCabinNewYear(homeCabin, true) : null,
    season === null ? addCabinLunarNewYear(homeCabin) : season === 'lunar' ? addCabinLunarNewYear(homeCabin, true) : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null)
  const hasChristmasTree = homeCabin.children.some(child => child.name === 'cabinChristmas')
  assemble(homeCabin, true)
  const cabinBed = addCabinBed(homeCabin)
  const cabinWardrobe = addCabinWardrobe(homeCabin)
  const cabinLounge = addCabinLounge(homeCabin)
  const cabinDesk = addCabinDeskSeat(homeCabin)
  let sittingSofa = false
  let sittingDesk = false
  let seatedBearVariant: 'ice' | 'purple' | undefined
  let playerVariantPref: 'auto' | 'ice' | 'purple' = 'auto'
  const sleepPose = cabinBed.getSleepCameraPose()
  const heroHouse = addHeroMushroomHouseExterior(homeCabin, pbr)
  // 南側弓箭手村觀景群組（世界座標，隨 back.visible 視錐剔除，非漫遊首頁自動隱藏）。
  const henesys = new Object3D()
  henesys.visible = false
  scene.add(henesys)
  henesysWorld = addHenesysWorld(henesys, {
    create: pbr.create,
    setTerrainHeightMap(tex, bounds, minY, maxY) {
      if (tex instanceof DataTexture) pbr!.setTerrainHeightMap?.(tex, bounds, minY, maxY)
    }
  })
  henesysNature = addHenesysNature(henesys, { tier, maxAnisotropy: maxAniso, pbr, canopyParent: homeCabin, onTextureLoad })
  henesysWorld.setNight(false, atmosphere.usesComposer && tier !== 'low')
  const B = HENESYS_BUILDINGS
  const mushroomClock = addMushroomClockV3(henesys, { x: B.clock.x, y: B.clock.y, z: B.clock.z, yaw: B.clock.yaw }, pbr)
  const weaponShop = addWeaponShopV3(henesys, { x: B.weaponShop.x, y: B.weaponShop.y, z: B.weaponShop.z, yaw: B.weaponShop.yaw }, pbr)
  const cupidPark = addCupidPark(henesys, { x: B.park.x, y: B.park.y, z: B.park.z, yaw: B.park.yaw, sideExitAngle: B.park.sideExitLocalYaw }, pbr)
  const windmillCottages = addWindmillCottages(henesys, {
    externalInteriorLight: true,
    windmill: { x: B.windmill.x, y: B.windmill.y, z: B.windmill.z, yaw: B.windmill.yaw },
    houses: [
      { variant: 'orange', x: B.orange.x, y: B.orange.y, z: B.orange.z, yaw: B.orange.yaw },
      { variant: 'yellow', x: B.yellow.x, y: B.yellow.y, z: B.yellow.z, yaw: B.yellow.yaw },
      { variant: 'blue', x: B.blue.x, y: B.blue.y, z: B.blue.z, yaw: B.blue.yaw },
      { variant: 'halfTimber', x: B.halfTimber.x, y: B.halfTimber.y, z: B.halfTimber.z, yaw: B.halfTimber.yaw },
    ],
    rainbow: HENESYS_LAYOUT.rainbow,
  }, pbr)
  const townShops = addHenesysTownShops(henesys, { pbr, getGroundY: sampleHenesysGroundY, onTextureLoad })
  const bowmanSchool = addBowmanSchool(henesys, { pbr, getGroundY: sampleHenesysGroundY, onTextureLoad })
  const villageLights = [townShops.interiorLight, bowmanSchool.interiorLight, windmillCottages.interiorLight]
  const school = BOWMAN_SCHOOL_SPEC
  // 弓箭手村建築與地標門前真實暖光錨點（夜間進村時由雙暖光自動平滑跟隨最近兩處，零假貼紙且照亮真實 3D 凹凸材質）
  const villageWarmAnchors: readonly [number, number, number][] = [
    ...townShops.specs.map((b): [number, number, number] => [b.x + Math.sin(b.yaw) * b.wallR, b.y + 1.5, b.z + Math.cos(b.yaw) * b.wallR]),
    [school.x + Math.sin(school.yaw) * (school.wallR + .8), school.y + 2.7, school.z + Math.cos(school.yaw) * (school.wallR + .8)],
    [B.clock.x + Math.sin(B.clock.yaw) * 2.2, B.clock.y + 1.8, B.clock.z + Math.cos(B.clock.yaw) * 2.2],
    [B.weaponShop.x + Math.sin(B.weaponShop.yaw) * 2.4, B.weaponShop.y + 1.5, B.weaponShop.z + Math.cos(B.weaponShop.yaw) * 2.4],
    [B.park.x + Math.sin(B.park.yaw) * 4.4, B.park.y + 2.4, B.park.z + Math.cos(B.park.yaw) * 4.4],
    [B.orange.x + Math.sin(B.orange.yaw) * 2.3, B.orange.y + 1.4, B.orange.z + Math.cos(B.orange.yaw) * 2.3],
    [B.yellow.x + Math.sin(B.yellow.yaw) * 2.3, B.yellow.y + 1.4, B.yellow.z + Math.cos(B.yellow.yaw) * 2.3],
    [B.blue.x + Math.sin(B.blue.yaw) * 2.3, B.blue.y + 1.4, B.blue.z + Math.cos(B.blue.yaw) * 2.3],
    [B.halfTimber.x + Math.sin(B.halfTimber.yaw) * 2.2, B.halfTimber.y + 1.5, B.halfTimber.z + Math.cos(B.halfTimber.yaw) * 2.2],
    [B.windmill.x + Math.sin(B.windmill.yaw) * 2.6, B.windmill.y + 1.6, B.windmill.z + Math.cos(B.windmill.yaw) * 2.6],
  ]
  const magicLibrary = addForestMagicLibrary(scene, { pbr, onTextureLoad, onTextureReady })
  const orange = windmillCottages.cottages.find(c => c.key === 'orange')!
  const placements = buildDefaultHenesysNpcPlacements({
    ...B,
    orange: { ...B.orange, floorOffsetY: orange.floorWorldY - B.orange.y },
    freeMarket: { ...B.freeMarket, floorOffsetY: .16 },
  })
  const townNpcs = addTownNpcs(henesys, placements, { onTextureLoad })
  const library = MAGIC_LIBRARY_CENTER
  const navigation = createForestNavigation()
  const getNearbyNpc = createNpcLookup(navigation, placements, weaponShop, townShops, windmillCottages, magicLibrary, bowmanSchool)
  foliageUpgrade = addFoliageUpgrade(scene, {
    tier, maxAnisotropy: maxAniso, onTextureLoad, ancientCrowns: ancient.crownSpecs,
  })

  // Shafts and low drifting wisps occupy separate depth planes between the trunks.
  const veil = new PlaneGeometry(1, 1)
  const haze = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, night: { value: 0 }, snow: { value: 0 }, far: { value: 43 } },
    vertexShader: `
      varying vec3 p;
      varying vec2 edge;
      varying float depth;
      void main() {
        edge = uv;
        vec4 world = modelMatrix * vec4(position,1.);
        p = world.xyz;
        vec4 view = viewMatrix * world;
        depth = -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float time, night, snow, far;
      varying vec3 p;
      varying vec2 edge;
      varying float depth;
      float hash(vec2 v) {
        vec3 q = fract(v.xyx*vec3(.1031,.1030,.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y)*q.z);
      }
      float noise(vec2 v) {
        vec2 i = floor(v), f = fract(v);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
          mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
      }
      void main() {
        vec2 uv = p.xy*vec2(.33,.72) + vec2(time*.048,p.z);
        float cloud = noise(uv)*.62 + noise(uv*2.2)*.26 + noise(uv*5.)*.12;
        float fog = smoothstep(.39,.74,cloud)*exp(-abs(p.y+1.+max(p.z,-20.)*.2)*.57);
        float x = p.x-.48*p.y+p.z*.6;
        float ray = noise(vec2(x*.8,p.z))*.65 + noise(vec2(x*3.,0.))*.35;
        float sun = smoothstep(.43,.79,ray)*smoothstep(-5.,8.,p.y)*(1.-.8*snow);
        float alpha = (.34*fog+.13*sun)*(p.z > 0. ? .36 : 1.);
        if (p.z > 5.) alpha += (.06+.2*cloud)*(1.-smoothstep(-7.,2.,p.y));
        vec2 fade = 1. - smoothstep(vec2(.36),vec2(.49),abs(edge-.5));
        alpha *= fade.x*fade.y;
        alpha *= smoothstep(.4,4.,distance(cameraPosition,p));
        // 與場景濃霧同樣依鏡頭深度淡出，霧片不會浮在濃霧外被樹幹切出剪影。
        alpha *= 1.-smoothstep(far*.75,far,depth);
        // 白天的雪霧是灰白色，光束也隨雲層變淡；夜色與 BOSS 區仍用原本的藍綠。
        vec3 day = mix(vec3(.90,.96,1.),vec3(.87,.91,.93),snow);
        vec3 col = sRGBTransferEOTF(vec4(mix(day,vec3(.35,.8,1.),night),1.)).rgb;
        gl_FragColor = vec4(col,alpha*(1.-.46*max(night,snow)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const makeHaze = () => {
    const m = new Mesh(veil, haze)
    m.userData.noAo = true
    m.userData.noShadow = true
    return m
  }
  const backWisps: Mesh[] = []
  for (const z of [11,22]) {
    const wisps = makeHaze()
    wisps.position.set(0,0,-z)
    wisps.scale.set(64,40,1)
    back.add(wisps)
    backWisps.push(wisps)
  }
  // 這些深度避開樹幹正面，霧不會在可見樹皮上留下交切線；-8.8 在北門（z=-6）之後，霧只襯景不洗白門面。移動樹木或樹屋時需重新確認。
  const layers = [-19.2,-8.8,3.6].map(z => {
    const layer = makeHaze()
    layer.position.set(0,2,z)
    scene.add(layer)
    return layer
  })
  const section = new Object3D()
  addDeck(put, 0, -24, () => .3, tag, village.addTrailDetails(section))
  assemble(section)
  const trail = buildTrail(scene,section,ancient.trees,makeHaze)
  // addMonsters appends one plane per patrol to its parent. Keep stable references
  // so targeting doesn't need a nearest-neighbour query for every patrol per frame.
  const patrolParents = [scene, ...trail.sections]
  const starts = patrolParents.map(parent => parent.children.length)
  const monsters = addMonsters(scene,trail.sections,onTextureLoad)
  const patrols = patrolParents.flatMap((parent, i) => parent.children.slice(starts[i]))
    .map((mesh, i) => ({ mesh: mesh as Mesh<PlaneGeometry, MeshBasicMaterial>, id: String(i), x: 0, y: 0, z: 0, hp: 1 }))
  type Position = { x: number; y: number; z: number }
  const combatSkills = createForestCombatSkills()
  scene.add(combatSkills.root)
  let controllingTiger = false
  let holyBearMode: 'follow' | 'lounge' = 'follow'
  let holyBearDown = false
  let hoyoungDown = false
  let rescuing = false
  function ensureHoyoung() {
    if (!hoyoung) {
      hoyoung = createHoyoungCompanion()
      if (hoyoungMode !== 'lounge') hoyoung.setTravelMode(hoyoungMode)
      scene.add(hoyoung.root)
      applyTigerOutfit()
    }
    return hoyoung
  }
  const playerAvatar = createPlayerAvatar(onTextureLoad)
  scene.add(playerAvatar.root)
  cabinBed.setCoSleepEnabled(true)
  const sleepingBody = homeCabin.getObjectByName('sleepingBody')!
  const sleepingTiger = homeCabin.getObjectByName('coSleep')!
  let cameraMode: 'first' | 'third' = 'third'
  let orbitYawOffset = 0
  let orbitTargetOffset = 0
  let armDist = 3.15
  let hoyoung: ReturnType<typeof createHoyoungCompanion> | undefined
  type HoyoungMode = HoyoungTravelMode | 'lounge'
  let hoyoungMode: HoyoungMode = 'cloud'
  let hoyoungOutfit: HoyoungOutfitId = 'default'
  let hoyoungBodyType: BodyType = 'toned'
  let hoyoungShowWeapon = true
  const outfits = new Map<string, Texture>()
  function applyTigerOutfit() {
    if (!hoyoung) return
    if (hoyoungOutfit === 'default' && hoyoungShowWeapon) {
      hoyoung.setOutfitTexture()
      return
    }
    const url = hoyoungOutfit === 'bandage' ? hoyoungBandageUrl
      : hoyoungOutfit === 'default' ? hoyoungUnarmedUrl
      : hoyoungOutfit === 'whiteBriefs'
        ? hoyoungBodyType === 'soft'
          ? (hoyoungShowWeapon ? hoyoungWhiteBriefsSoftUrl : hoyoungWhiteBriefsSoftUnarmedUrl)
          : (hoyoungShowWeapon ? hoyoungWhiteBriefsUrl : hoyoungWhiteBriefsUnarmedUrl)
      : hoyoungBodyType === 'soft'
        ? (hoyoungShowWeapon ? hoyoungBoxersSoftUrl : hoyoungBoxersSoftUnarmedUrl)
        : (hoyoungShowWeapon ? hoyoungBoxersUrl : hoyoungBoxersUnarmedUrl)
    const cached = outfits.get(url)
    if (cached) {
      if (cached.image) hoyoung.setOutfitTexture(cached)
      return
    }
    outfits.set(url, new TextureLoader().load(url, () => {
      if (disposed) return
      applyTigerOutfit()
      onTextureLoad()
    }, undefined, () => outfits.delete(url)))
  }
  type CombatHit = { attacker: 'holybear' | 'hoyoung', targetId: string, damage: number, killed: boolean, rewardMesos?: number, nameZh?: string, nameEn?: string }
  let combatHandler: ((ev: CombatHit) => void) | undefined
  const playerPose = { x: 0, feetY: 0, z: 0, yaw: 0, speed: 0, airborne: false, paused: false }
  let leaderGroundY = 0
  const tigerPose = { x: 0, feetY: 0, z: 0, yaw: 0 }
  const playerPosition = new Vector3()
  const walkRay = new Raycaster()
  const walkNdc = new Vector2()
  const walkPlane = new Plane(new Vector3(0, 1, 0))
  const walkHit = new Vector3()
  const rings = [new RingGeometry(.22, .24, 48), new RingGeometry(.32, .36, 48)]
  const walkMarker = new Mesh(mergeGeometries(rings).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0x6bf0ff, transparent: true, blending: AdditiveBlending, depthWrite: false }))
  for (const ring of rings) ring.dispose()
  walkMarker.visible = false
  scene.add(walkMarker)
  function setWalkMarker(pos: { x: number; y: number; z: number } | null) {
    walkMarker.visible = pos !== null
    if (pos) walkMarker.position.set(pos.x, pos.y, pos.z)
  }
  const hoyoungTargets: HoyoungCombatTarget[] = []
  const bossTarget = { id: 'boss', x: 0, y: 0, z: 0, hp: 0 }
  const companionFrame: HoyoungUpdateParams = {
    dt: 0, cameraPos: camera.position, player: tigerPose, targets: hoyoungTargets, peaceful: true,
    resolveFollowSpot: (x, z) => resolveCompanionSpot(tigerPose, x, z),
    onAttack: handleCompanionAttack,
  }
  function handleCompanionAttack({ targetId, damage, x, y, z }: HoyoungAttackEvent) {
    const attacker = controllingTiger ? 'holybear' : 'hoyoung'
    if (targetId === 'boss') {
      combatHandler?.({ attacker, targetId, damage, killed: false })
      return
    }
    const hit = monsters.hunt(x, y, z, .05, damage)
    if (!hit) return
    if (hit.killed) patrols[Number(targetId)].hp = 0
    combatHandler?.({ attacker, targetId, damage: hit.dmg, killed: hit.killed, rewardMesos: hit.mesos, nameZh: hit.zh, nameEn: hit.en })
  }
  const portal = addBossPortal(scene,onTextureLoad)

  let animTime = 0
  const style = {
    shadowTint: new Color(0x4ea2eb), rimColor: new Color(0xffe2a6),
    topBounceColor: new Color(0xfff0cc), sunScatterColor: new Color(0xffebc2),
    fogBaseY: -1.6, sunScatterStrength: .14
  }
  const targetColor = new Color(), blendColor = new Color()
  const air = {
    time: { value: 0 }, windTravel: { value: 0 }, uGust: { value: 0 },
    uSunDir: { value: SUN_DIR }, hazeColor: { value: scene.fog.color },
    warm: { value: 0 }, dark: { value: 0 }, wet: { value: 0 }, rays: { value: 0 },
    birdsAlpha: { value: 1 }, cabinVis: { value: 0 }, southVis: { value: 0 },
    dread: { value: 0 }, ember: { value: bossGlow }
  }
  const common = `
    uniform float time, windTravel, uGust, warm, dark, wet, rays, birdsAlpha, cabinVis, southVis, dread;
    uniform vec3 uSunDir, hazeColor, ember;
    varying vec2 st;
    varying vec4 tint;
    float rand1(float i){ return fract(sin(i*127.1+311.7)*43758.5453); }
    float sheltered(vec3 p){ return float(length(p.xz-vec2(0.,5.55))<3.55 && p.y<4.45); }
    vec3 daylightTint(vec3 day,vec3 evening,vec3 moon){ return mix(mix(day,evening,warm),moon,dark); }
  `
  const airMaterials: ShaderMaterial[] = []
  function effect(name: string, geo: BufferGeometry, counts: [number, number, number], vertex: string, fragment = '', additive = false) {
    const mat = new ShaderMaterial({
      name, uniforms: air, transparent: true, depthWrite: false, side: DoubleSide,
      ...(additive ? { blending: AdditiveBlending } : {}),
      vertexShader: common + `
        void main(){
          float id=float(gl_InstanceID), a=rand1(id), b=rand1(id+43.), c=rand1(id+91.);
          st=uv;
          vec3 p=instanceMatrix[3].xyz;
          tint=vec4(1.);
          ${vertex}
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: common + `
        void main(){
          vec4 col=tint;
          ${fragment}
          gl_FragColor=col;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
    mat.forceSinglePass = true
    const [high, mid, low] = counts
    const mesh = new InstancedMesh(geo, mat, high)
    mesh.name = name
    mesh.userData.noShadow = mesh.userData.noAo = true
    mesh.frustumCulled = false
    const sizes = { high, mid, low }
    mesh.count = sizes[tier]
    populations.set(mesh, sizes)
    uniqueGeos.add(geo)
    airMaterials.push(mat)
    meshes.push(mesh)
    scene.add(mesh)
    return mesh
  }

  const sea = effect('Valley clouds', new PlaneGeometry(140, 124).rotateX(-Math.PI/2), [1,1,1], `
    p=position+vec3(0.,-8.2,-4.);
    st=p.xz;
  `, `
    float mask=1.-smoothstep(-6.,1.,st.y)*(1.-smoothstep(43.,53.,abs(st.x)));
    vec2 q=st*.23-vec2(time*.045,time*.012);
    float billow=sin(q.x+sin(q.y*1.4))+cos(q.y+sin(q.x*.8));
    float veil=sin(q.x*2.7+q.y+time*.07+billow)*cos(q.y*2.2-billow);
    col.rgb=mix(daylightTint(vec3(.89,.94,1.),vec3(1.,.66,.48),vec3(.18,.27,.46)),hazeColor,.37+.35*wet);
    col.a=mask*(.21+.085*billow+.05*veil)*(1.-dread);
  `)
  const mountainsGroup = new Group()
  scene.add(mountainsGroup)
  let disposed = false
  const mountainMaps: Texture[] = []
  if (typeof document !== 'undefined') {
    const loader = new TextureLoader()
    for (const [url, radius, height, y, rotation, hazeAmount, order] of [
      [farMountainsUrl, 118, 66, 12, 0, .26, -.8],
      [nearMountainsUrl, 94, 48, 3, .85, .14, -.6],
    ] as const) {
      const map = loader.load(url, loaded => {
        if (disposed) return
        onTextureReady(loaded)
        onTextureLoad()
      })
      mountainMaps.push(map)
      map.colorSpace = SRGBColorSpace
      map.wrapS = RepeatWrapping
      map.wrapT = ClampToEdgeWrapping
      map.repeat.set(3, 1)
      const geo = new CylinderGeometry(radius, radius, height, 96, 1, true)
      const mat = new ShaderMaterial({
        uniforms: { ...air, uMap: { value: map }, uRepeat: { value: map.repeat }, uHaze: { value: hazeAmount } },
        transparent: true, depthWrite: false, side: BackSide, toneMapped: true,
        vertexShader: `
          uniform vec2 uRepeat;
          varying vec2 vUv;
          varying vec3 vDirection;
          void main() {
            vUv = uv * uRepeat;
            vDirection = mat3(modelMatrix) * position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            // Keep the opposite ridge inside the far plane even from plateau corners.
            gl_Position.z = min(gl_Position.z, gl_Position.w * .99998);
          }`,
        fragmentShader: `
          uniform sampler2D uMap;
          uniform float uHaze, warm, dark, wet, dread;
          uniform vec3 hazeColor, uSunDir;
          varying vec2 vUv;
          varying vec3 vDirection;
          void main() {
            vec4 tex = texture2D(uMap, vUv);
            if (tex.a < .03) discard;
            float light = dot(tex.rgb, vec3(.2126,.7152,.0722));
            float sun = smoothstep(-.5,.85,dot(normalize(vDirection),uSunDir));
            vec3 day = mix(tex.rgb, vec3(.34,.65,.93), uHaze);
            vec3 dusk = tex.rgb * mix(vec3(.57,.45,.85),vec3(1.32,.72,.39),sun)
                      + mix(vec3(.055,.044,.14),vec3(.25,.075,.035),sun) * (.42+light);
            vec3 moon = vec3(.006,.014,.055) + tex.rgb * vec3(.055,.21,.32)
                      + vec3(.065,.13,.26)*sqrt(light) + vec3(.21,.28,.34)*light*light;
            vec3 color = mix(mix(day,dusk,warm),moon,dark);
            color = mix(color, hazeColor, .42*wet);
            color = mix(color, hazeColor*.55, .72*dread);
            float base = smoothstep(0.,.16,vUv.y);
            gl_FragColor = vec4(mix(hazeColor,color,base),tex.a*base);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      })
      const ring = new Mesh(geo, mat)
      ring.position.set(0, y, 12)
      ring.rotation.y = rotation
      ring.renderOrder = order
      ring.userData.noShadow = ring.userData.noAo = true
      mountainsGroup.add(ring)
      uniqueGeos.add(geo)
      airMaterials.push(mat)
    }
  }

  const shafts = effect('Sun shafts', new PlaneGeometry(1,1), [16,10,5], `
    vec3 view=normalize(cameraPosition-p);
    vec3 side=cross(view,uSunDir);
    float angle=length(side);
    p+=uSunDir*position.y*15.+side/max(.001,angle)*position.x*(2.6+a)*(1.4-st.y);
    float mie=pow(max(0.,dot(-view,uSunDir)),5.);
    tint=vec4(mix(vec3(1.,.87,.61),vec3(1.,.44,.12),warm),
      rays*smoothstep(.05,.42,angle)*(.065+.16*mie)*smoothstep(3.,8.,distance(p,cameraPosition)));

  `, `
    col.a*=pow(max(0.,sin(3.14159*st.x)),2.)*smoothstep(0.,.35,st.y)*(1.-smoothstep(.62,1.,st.y));
    col.a*=.9+.1*sin(st.x*44.+sin(st.y*6.+time*.3)+time*.21);
  `, true)
  const placement = new Matrix4()
  for (let i=0; i<16; i++) {
    shafts.setMatrixAt(i, placement.makeTranslation((i%2 ? 1 : -1)*(4+3*Math.sin(i*4.7)), 8+2*Math.cos(i), i%5===0 ? 14+i*.6 : -5-(i*11%29)))
  }

  // The forge rotates inside the shop. The two mushroom caps are scaled inside their house frames.
  const outlets = [new Vector3(2.22,3.91,7.22), ...village.chimneyPositions.map(p => new Vector3(...p))]
  const up = new Vector3(0,1,0)
  const forge = new Vector3(0,1.6625,-.24).applyAxisAngle(up,.24).add(new Vector3(1.78,0,.34))
  for (const [house, local] of [[B.weaponShop, forge], [B.yellow, new Vector3(.76,4.68,-.52)], [B.blue, new Vector3(-.62,4.44,-.48)]] as const) {
    outlets.push(local.applyAxisAngle(up,house.yaw).add(new Vector3(house.x,house.y,house.z)))
  }
  const n = outlets.length
  const smoke = effect('Chimney smoke', new PlaneGeometry(1,1), [12*n,Math.round(7.8*n),Math.round(4.2*n)], `
    float chimney=mod(id,${n}.);
    float phase=fract(time*.145+floor(id/${n}.)*.618034+rand1(chimney));
    float vis=chimney==0. ? cabinVis : chimney>=5. ? southVis : 1.;
    float size=.33+phase*1.24;
    p+=vec3((.65+uGust*.19)*phase*phase+.22*phase*sin(phase*8.+time),phase*3.4,.21*phase*cos(phase*9.+time));
    p+=vec3(position.xy*size,0.)*mat3(viewMatrix);
    vec3 milk=daylightTint(vec3(1.,.94,.85),vec3(1.,.62,.46),vec3(.31,.4,.57));
    if(chimney==5.) milk=mix(milk,vec3(.66,.35,.21),.4*(1.-phase));
    tint=vec4(milk,vis*.32*smoothstep(0.,.09,phase)*pow(1.-phase,1.4));
  `, 'col.a*=1.-smoothstep(.035,.5,length(st-.5));')
  for (let i=0; i<12*n; i++) smoke.setMatrixAt(i, placement.makeTranslation(...outlets[i%n].toArray()))

  effect('Wind trails', new PlaneGeometry(1,1,24,1), [18,10,5], `
    float phase=fract(a+time*.047+windTravel*.003);
    float x=st.x*5.+phase*16.;
    p=vec3((phase-.5)*68.+position.x*5.,1.7+b*6.+sin(x)*.28+position.y*.035, c*62.-30.+cos(x*.6)*.6);
    tint.a=(.095+.26*wet+.014*uGust)*pow(max(0.,sin(phase*3.14159)),6.)*(1.-dark)*(1.-dread)*(1.-sheltered(p));
  `, 'col.a*=sin(st.x*3.14159);')

  const drift = `
    vec3 box=vec3(24.,13.,24.);
    vec3 delta=mod(p-cameraPosition+box*.5,box)-box*.5;
    p=cameraPosition+delta;
    float fade=(1.-sheltered(p))*smoothstep(.9,2.4,length(delta))*
      (1.-smoothstep(.76,1.,max(max(abs(delta.x),abs(delta.z))/12.,abs(delta.y)/6.5)));
  `
  const driftingLeaves = effect('Leaves and seeds', new PlaneGeometry(1,1), [120,72,30], `
    vec3 seed=vec3(a,b,c);
    float spin=time*(1.3+c)+a*33.;
    p=seed*vec3(24.,13.,24.)+vec3(time*.4+windTravel*.33+sin(spin),-time*(.25+b*.48),.72*cos(spin*.8));
    ${drift}
    float south=step(2.,p.z);
    vec3 leaf=mix(vec3(.42,.76,.13),vec3(1.,.32,.035),smoothstep(.37,.66,b));
    tint=vec4(mix(leaf,vec3(1.,.94,.72),south*step(.18,b)),fade*(1.-dread)*(.85-.56*dark));
    p+=vec3(position.x*cos(spin),position.y+.48*position.x*sin(spin),position.x*sin(spin))*(.12-.065*south);
  `, 'col.a*=1.-smoothstep(.36,.5,abs(st.x-.5)+abs(st.y-.5));')

  const butterflyGeo = new BufferGeometry()
  butterflyGeo.setAttribute('position', new Float32BufferAttribute([
    0, 0, -.85,  -1, 0, -.85,  -1, 0, .85,  0, 0, .85,
    0, 0, -.85,   1, 0, -.85,   1, 0, .85,  0, 0, .85,
  ], 3))
  butterflyGeo.setAttribute('uv', new Float32BufferAttribute([
    0, 0,  1, 0,  1, 1,  0, 1,
    0, 0,  1, 0,  1, 1,  0, 1,
  ], 2))
  butterflyGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6])
  const butterflies = effect('Meadow butterflies', butterflyGeo, [18,12,5], `
    float ph = time * (.42 + a * .22) + id * 2.37;
    vec3 off0 = vec3(.95 * sin(ph) + .35 * sin(ph * 2.3 + b * 6.), .18 * sin(ph * 1.9 + c * 5.) + .07 * cos(ph * 3.7), .78 * cos(ph * 1.15 + a * 3.));
    float ph1 = ph + .05;
    vec3 off1 = vec3(.95 * sin(ph1) + .35 * sin(ph1 * 2.3 + b * 6.), .18 * sin(ph1 * 1.9 + c * 5.) + .07 * cos(ph1 * 3.7), .78 * cos(ph1 * 1.15 + a * 3.));
    vec2 fwd = normalize((off1.xz - off0.xz) + vec2(1e-4, 0.));
    vec2 right = vec2(-fwd.y, fwd.x);
    p += off0;
    float burst = .36 + .64 * smoothstep(-.25, .45, sin(time * 1.35 + id * 3.7));
    float flap = sin(time * 13.5 + id * 5.3) * 1.05 * burst + .18;
    float xSign = position.x < 0. ? -1. : 1.;
    float wx = abs(position.x);
    vec3 wing = vec3(xSign * wx * cos(flap), wx * sin(flap), position.z);
    float bScale = .038 + .014 * c;
    p += vec3(right.x * wing.x - fwd.x * wing.z, wing.y, right.y * wing.x - fwd.y * wing.z) * bScale;
    tint.rgb = a < .28 ? vec3(1., .95, .74) : a < .56 ? vec3(1., .74, .42) : a < .80 ? vec3(1., .68, .74) : vec3(.68, .82, 1.);
  `, `
    vec2 q = st;
    float fore = length((q - vec2(.46, .34)) / vec2(.48, .33));
    float hind = length((q - vec2(.32, .70)) / vec2(.33, .25));
    float body = length((q - vec2(0., .48)) / vec2(.072, .34));
    float d = min(fore, hind);
    float wingMask = 1. - smoothstep(.86, 1., d);
    float bodyMask = 1. - smoothstep(.72, 1., body);
    float alpha = max(wingMask, bodyMask);
    if (alpha < .05) discard;
    float rim = smoothstep(.66, .95, d);
    float vein = .5 + .5 * sin(atan(q.y - .45, q.x + .05) * 14.);
    vec3 wc = mix(tint.rgb * 1.06, tint.rgb * .76, smoothstep(.15, .85, q.x));
    wc *= .93 + .07 * vein;
    wc = mix(wc, vec3(.07, .04, .03), rim * .82);
    float sp1 = 1. - smoothstep(.04, .085, length(q - vec2(.70, .30)));
    float sp2 = 1. - smoothstep(.035, .075, length(q - vec2(.50, .72)));
    wc = mix(wc, vec3(1., .97, .90), max(sp1, sp2) * .78);
    col = vec4(mix(wc, vec3(.06, .035, .025), bodyMask), alpha * .94);
  `)
  const flowers = [[-11.2, -.25, 11.0], [-6.6, -.35, 15.8], [-14.8, -.2, 16.7], [6.2, -.15, 12.2], [-12.0, -.3, 19.6], [-16.6, -.2, 13.4], [1.8, -.55, 20.4], [18.5, -.45, 14.5]]
  for (let i = 0; i < 18; i++) {
    const [x, y, z] = flowers[i % flowers.length]
    butterflies.setMatrixAt(i, placement.makeTranslation(x + .55 * Math.sin(i * 2.1), y + .55 + .22 * Math.cos(i * 1.7), z + .45 * Math.cos(i * 1.3)))
  }
  effect('Sky flock', butterflyGeo, [12,7,4], `
    float angle = time * .095 + floor(id / 4.) * 1.58 + a * .24;
    float radius = 28. + b * 10.;
    p = vec3(radius * cos(angle), 17. + 7. * c + 1.4 * sin(angle * 3.), radius * sin(angle));
    vec2 fwd = normalize(vec2(-sin(angle), cos(angle)));
    vec2 right = vec2(-fwd.y, fwd.x);
    float beat = .12 + .48 * sin(time * 5.2 + id * 2.3) * smoothstep(-.35, .65, sin(time * .75 + id * 1.9));
    float xSign = position.x < 0. ? -1. : 1.;
    float wx = abs(position.x);
    float bend = beat * pow(wx, 1.15);
    vec3 wing = vec3(xSign * wx * cos(beat * .45), bend, position.z);
    p += vec3(right.x * wing.x - fwd.x * wing.z, wing.y, right.y * wing.x - fwd.y * wing.z) * (.48 + .16 * b);
    tint = vec4(mix(vec3(.06, .08, .12), hazeColor, .28), birdsAlpha * .85);
  `, `
    vec2 q = st;
    float sweep = .32 + q.x * .34 - .16 * q.x * q.x;
    float thickness = mix(.18, .035, pow(q.x, .85));
    float wingD = abs(q.y - sweep) / max(.01, thickness);
    float body = length((q - vec2(0., .44)) / vec2(.09, .36));
    float alpha = max(1. - smoothstep(.75, 1., wingD), 1. - smoothstep(.75, 1., body));
    if (alpha < .05) discard;
    col = vec4(tint.rgb, tint.a * alpha);
  `)

  const dust = new BufferGeometry()
  const seeds = Array.from({length: 720*3}, (_,i) => MathUtils.euclideanModulo(Math.sin(i*127.1)*43758.5453,1))
  dust.setAttribute('position', new Float32BufferAttribute(seeds,3))
  const spark = new ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{ ...air, scale:{value:1}, fireflyWeight:{value:0} },
    vertexShader:common+`
      uniform float scale, fireflyWeight;
      varying float light;
      void main() {
        float phase=time*1.8+position.x*41.;
        vec3 p=position*vec3(24.,13.,24.);
        p+=vec3(.45*sin(phase*.5)+windTravel*.18,.37*cos(phase*.72),.6*sin(phase*.3));
        p+=dread*vec3(1.4*sin(phase),time*1.25,1.4*cos(phase));
        ${drift}
        float pulse=pow(max(0.,cos(phase)),12.)+.66*pow(max(0.,cos(phase-1.14)),14.);
        light=fade*mix(.45+.2*sin(phase),.17+.83*pulse,max(fireflyWeight,dread));
        float onset=(float(gl_VertexID)-240.)/480.*.85;
        if(gl_VertexID>=240) light*=smoothstep(onset,onset+.15,max(fireflyWeight,dread));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=scale*(80.+135.*light)/max(4.,gl_Position.w);
        tint.rgb=mix(mix(vec3(1.,.83,.21),vec3(.42,1.,.18),fireflyWeight),
          mix(vec3(.73,.018,.32),ember,.68),dread);
      }`,
    fragmentShader: common+`
      varying float light;
      void main() {
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint.rgb*(1.+.45*(1.-smoothstep(0.,.18,r))),clamp(light*(.32*exp(-8.*r)+1.-smoothstep(.02,.1,r)),0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const motes = new Points(dust,spark)
  motes.frustumCulled = false
  scene.add(motes)

  // 雨雪共用同一批世界座標，只有移出鏡頭附近的粒子才繞回另一端。
  const drops = new BufferGeometry()
  const origins = new Float32Array(4800*3)
  for (let i=0; i<origins.length; i++) origins[i] = Math.random()*14
  drops.setAttribute('position', new Float32BufferAttribute(origins,3))
  const precipitation = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, scale: spark.uniforms.scale, rain: { value: 0 }, snow: { value: 0 }, storm: { value: 0 }, wind: { value: 0 }, gust: { value: 0 }, box: { value: 14 }, count: { value: 0 }, shelter: { value: 0 }, roomShelter: { value: new Vector4(0, 0, 0, 0) } },
    vertexShader: `
      uniform float time, scale, rain, snow, storm, wind, gust, box, count, shelter;
      uniform vec4 roomShelter;
      varying float alpha, blur;
      varying vec3 streak;
      void main() {
        float seed = position.z;
        float fall = .85+.3*fract(seed);
        vec3 velocity = rain>0. ? vec3(2.4,-11.*fall,0.) : vec3(.6,-1.35*fall,0.);
        vec3 p = position+time*velocity;
        if (rain<=0.) {
          p.x += .6*sin(time+seed);
          p.z += .26*sin(time*1.6+seed*.2);
          vec3 gale = (.75+.5*fract(seed*4.37))*vec3(1.,-.16,.16);
          p += wind*gale;
          velocity += gust*gale;
        }
        // 雪集中在鏡頭前才夠密。盒子前移只會換掉邊緣已淡出的粒子，轉頭時看得見的都留在原地。
        float reach = box*.5;
        vec3 ahead = rain>0. ? vec3(0.) : -.62*reach*vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
        vec3 offset = mod(p-cameraPosition-ahead+reach,box)-reach;
        float rim = length(offset)/reach;
        offset += ahead;
        float d = length(offset);
        // 粒子數隨天氣增減，讓排在最後的一批淡入淡出，不會憑空出現。
        alpha = (rain*.68+snow*.94)*smoothstep(.5,1.6,d)*(1.-smoothstep(5./7.,1.,rim))*clamp((count-float(gl_VertexID))/300.,0.,1.);
        vec3 wp = cameraPosition+offset;
        // 略大於外牆半徑 3.48 以避免大尺寸雪花點精靈半徑透入室內左／右牆。
        if (shelter > .5 && length(wp.xz - vec2(0., 5.55)) < 3.52 && wp.y < 4.40) alpha = 0.;
        if (roomShelter.w > .01 && length(wp.xz - roomShelter.xz) < roomShelter.w && wp.y < roomShelter.y) alpha = 0.;
        vec4 view = viewMatrix*vec4(wp,1.);
        gl_Position = projectionMatrix*view;
        // 雨絲與風雪沿速度在畫面上的投影拉長，迎著視線時縮成圓點。gl_PointCoord 的 y 朝下，所以反號。
        vec3 motion = (viewMatrix*vec4(normalize(velocity),0.)).xyz;
        vec2 path = motion.xy-view.xy*motion.z/view.z;
        float stretch = max(length(path),.001);
        streak = vec3(path.x/stretch,-path.y/stretch,rain>0. ? clamp(12.*stretch,1.,12.) : 1.+.4*gust*min(stretch,1.15));
        float size = rain>0. ? 110.*streak.z/12. : mix(29.,19.,storm)*(.15+.85*streak.z);
        // 少數貼近鏡頭的雪絮失焦放大，壓低透明度才不會擋住小怪。
        blur = (rain>0. ? 0. : storm)*step(.92,fract(position.x*3.17+position.y*1.73))*(1.-smoothstep(1.2,3.6,d));
        alpha *= 1.-.6*blur;
        gl_PointSize = clamp(scale*size*(1.+1.45*blur)/max(d,1.8),2.,96.*scale);
      }`,
    fragmentShader: `
      uniform float rain;
      varying float alpha, blur;
      varying vec3 streak;
      void main() {
        vec2 p = gl_PointCoord-.5;
        p = vec2(dot(p,vec2(streak.y,-streak.x))*streak.z,dot(p,streak.xy));
        float edge = 1.-smoothstep(.12*(1.-blur),.5,length(p));
        vec3 col = sRGBTransferEOTF(vec4(rain>0. ? vec3(.68,.86,1.) : vec3(.96,.99,1.),1.)).rgb;
        gl_FragColor = vec4(col,alpha*edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const weatherField = new Points(drops,precipitation)
  weatherField.frustumCulled = false
  weatherField.renderOrder = 2
  scene.add(weatherField)
  const rainMist = new Color(0xa8c8dc), snowMist = new Color(0xd8eef8), nightMist = new Color(0x2e3c60), henesysMist = new Color(0xb4e2f2), weatherMist = new Color()
  let nextStrike = 0, strikeTime = -10
  let windOffset = 0, lastTime = 0, rain = 0, snow = 0, storm = 0, clouds = 0
  let lastClockCheckMs = -Infinity, clockHour = 12, clockWinter = false
  const syncClockHour = () => {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (nowMs - lastClockCheckMs >= 1000) {
      lastClockCheckMs = nowMs
      const d = new Date()
      clockHour = d.getHours() + d.getMinutes() / 60
      const m = d.getMonth()
      clockWinter = m === 11 || m === 0 || m === 1
    }
    return clockHour
  }
  const applyPalette = (dark: boolean) => {
    night = dark
    entrance.setHex(dark ? 0x244367 : 0x9fd8e8)
    twilight.setHex(dark ? 0x171837 : 0x31365f)
    monsters.light(dark)
    henesysWorld?.setNight(dark, atmosphere.usesComposer && atmosphere.tier !== 'low')
  }
  let shadowInit = false, prevCabinVis = false, prevHenesysVis = false, prevSouthView = false
  let climbPhase = 0, climbBias = 0, climbBlend = 0, climbMoved = false
  let aligningLeft: 'front' | 'back' | null = null
  let prevDeckState: 'none' | 'trail' | 'leftDeck' = 'none', prevCamX = 0, prevCamY = 0, prevCamZ = 0
  let camOffX = 0, camOffY = 0, camOffZ = 0
  function applyResize(w: number, h: number) {
    lastW = w
    lastH = h
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    // Overscan the frustum at each depth, including the two side viewpoints.
    for (const layer of layers) {
      const height = (15 - layer.position.z) * 1.55 + 6
      layer.scale.set(height * camera.aspect + 24, height, 1)
    }
    for (const layer of trail.veils) layer.scale.set(76 * camera.aspect + 24, 76, 1)
    const curTier = atmosphere.tier
    const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1
    const scale = resolution * (curTier === 'high' ? Math.min(dpr, 1600 / w, 1080 / h)
      : curTier === 'mid' || tier === 'high' ? Math.min(dpr, 1280 / w, 864 / h)
      : Math.min(dpr, 1.25, 960 / w, 640 / h))
    const physW = Math.max(1, Math.round(w * scale)), physH = Math.max(1, Math.round(h * scale))
    renderer.setSize(physW, physH, false)
    atmosphere.resize(physW, physH)
    spark.uniforms.scale.value = physH / 900
  }
  // ============================================================================
  // 全地圖開放世界 3D 表面查詢、碰撞、6 棟村屋開關門、站點與 7 座梯口查詢
  // ============================================================================
  const VILLAGE_ROOM_LABELS: Record<string, { zh: string; en: string; doorZh: string; doorEn: string }> = {
    weaponShop: { zh: '武器商店內', en: 'Weapon Shop', doorZh: '武器商店門', doorEn: 'Weapon Shop door' },
    windmill: { zh: '風車磨坊內', en: 'Windmill Mill', doorZh: '風車磨坊門', doorEn: 'Windmill door' },
    orange: { zh: '村長的家內', en: "Chief Stan's House", doorZh: '村長的家門', doorEn: "Chief Stan's door" },
    magicLibrary: { zh: '魔法圖書館內', en: 'Magic Library', doorZh: '魔法圖書館門', doorEn: 'Library door' },
    bowmanSchool: { zh: school.zh, en: school.en, doorZh: '培訓中心大門', doorEn: 'School Door' },
    bowmanSchoolRear: { zh: school.zh, en: school.en, doorZh: '培訓中心後門', doorEn: 'School Back Door' },
    ...Object.fromEntries(townShops.specs.map(b => [b.key, { zh: b.roomZh, en: b.roomEn, doorZh: b.doorZh, doorEn: b.doorEn }])),
    yellow: { zh: '黃菇屋內', en: 'Yellow Mushroom House', doorZh: '黃菇屋門', doorEn: 'Yellow House door' },
    blue: { zh: '藍菇屋內', en: 'Blue Mushroom House', doorZh: '藍菇屋門', doorEn: 'Blue House door' },
    halfTimber: { zh: '半木旅棧內', en: 'Half-Timbered Inn', doorZh: '半木旅棧門', doorEn: 'Half-Timbered door' },
  }

  const wsAnchor = weaponShop.getDoorAnchor()
  const shopScale = Math.hypot(wsAnchor.outsideX - wsAnchor.insideX, wsAnchor.outsideZ - wsAnchor.insideZ) / 1.30
  // 圖書館與培訓中心自行處理雙向感應與手動關門，避免商店的室外靠近判定覆寫室內開門。
  const entrances = [
    {
      key: 'weaponShop', ...wsAnchor, nx: Math.sin(wsAnchor.yaw), nz: Math.cos(wsAnchor.yaw),
      toggle: weaponShop.toggleDoor,
    },
    ...townShops.specs.filter(b => b.key !== 'freeMarket').map(b => ({
      key: b.key, ...townShops.getDoorAnchor(b.key), toggle: (immediate?: boolean) => townShops.toggleDoor(b.key, immediate),
    })),
  ].map(door => ({ ...door, opened: false }))
  let manuallyClosed: (typeof entrances)[number] | undefined

  const { NEAR_TREEHOUSES, nearDoorOpen, CONNECTOR_DECKS, CONNECTOR_HALF_WIDTH,
    forestBridgeSurfaces, isInCottageInteriorZones, CABIN_FLOOR_RADIUS } = navigation

  const cameraWalls = [
    { x: 0, z: 5.55, r: CABIN_FLOOR_RADIUS, y: -1.73 },
    { ...B.weaponShop, r: 1.53 }, { ...school, r: school.wallR }, { ...library, r: 5.5, y: 0 },
    ...townShops.specs.map(b => ({ ...b, r: b.wallR })),
    ...windmillCottages.cottages.map(c => ({ ...c.center, r: c.collisionRadius })),
    ...NEAR_TREEHOUSES.map(h => ({ x: h.wx, z: h.wz, r: h.wallR, y: h.y })),
  ]
  const queryAllSurfaces = (px: number, pz: number, _feetY?: number): SurfaceHit[] => {
    const hits: SurfaceHit[] = []

    // 1. 東西主懸索吊橋
    if (px >= -4.85 && px <= 4.15 && Math.abs(pz - 0.35) <= 0.74) {
      hits.push({ y: Math.cosh(px * 0.25) - 2.73, eyeOffset: 1.40, kind: 'bridge', zone: 'forest' })
    }

    // 2. 南北主木棧道＋右側支平台（扣除梯井缺口）＋循環段 BOSS 寬台
    if (pz <= 0.86) {
      const yDeck = deckHeight(pz)
      let onTrail = Math.abs(px) <= 1.66
      // 右側支平台（z ∈ [-12.35, -9.25]），排除梯井缺口 x ∈ (2.78, 3.94), z ∈ [-12.35, -10.65]
      if (!onTrail && pz >= -12.35 && pz <= -9.25 && px >= 1.60 && px <= 4.35) {
        const inLadderHole = px > 2.78 && px < 3.94 && pz >= -12.35 && pz <= -10.65
        if (!inLadderHole) onTrail = true
      }
      // 循環段 BOSS 寬台（START = -30, LENGTH = 24, 段內寬台 localZ ∈ [-21, -18]）
      if (!onTrail && pz <= -30 && Math.abs(px) <= 3.95) {
        const rem = (-30 - pz) % 24
        if (rem >= 18 && rem <= 21) onTrail = true
      }
      if (onTrail) hits.push({ y: yDeck, eyeOffset: 1.40, kind: 'trail', zone: 'forest' })
    }

    // 3. 聖小熊小屋：門廊木橋、一樓室內地板、門外青苔庭院草盤、室內木階、二樓閣樓地板
    if (pz >= 0.84 && pz <= 2.62 && Math.abs(px) <= 1.28) {
      hits.push({ y: -1.73, eyeOffset: 1.40, kind: 'porch', zone: 'cabin' })
    }
    const rCabin = Math.hypot(px, pz - 5.55)
    if (rCabin <= CABIN_FLOOR_RADIUS) {
      hits.push({ y: -1.73, eyeOffset: 1.40, kind: 'cabin', zone: 'cabin' })
    } else if (rCabin <= 4.25 && pz >= 1.85) {
      hits.push({ y: -1.73, eyeOffset: 1.40, kind: 'yard', zone: 'cabin' })
    }
    if (px >= 0.90 && px <= 1.58 && pz >= 3.44 && pz <= 6.08) {
      const stairT = MathUtils.clamp((pz - 3.58) / 2.40, 0, 1)
      hits.push({ y: -1.73 + 3.18 * stairT, eyeOffset: 1.40, kind: 'stairs', zone: 'cabin' })
    }
    if (rCabin <= 2.75 && pz >= 5.95) {
      hits.push({ y: 1.45, eyeOffset: 1.40, kind: 'loft', zone: 'cabin' })
    }

    // 4. 4 棟近景樹屋陽台環形平台（＋右下藍主屋梯腳橫木平台）
    for (const h of NEAR_TREEHOUSES) {
      if ((px - h.bx) ** 2 + (pz - h.bz) ** 2 <= h.br * h.br) {
        const indoors = Math.hypot(px - h.wx, pz - h.wz) <= h.wallR
        hits.push({ y: indoors ? h.baseY + .145 * h.scale : h.y, eyeOffset: h.eye, kind: 'balcony', zone: 'forest' })
      }
    }
    if (px >= 7.15 && px <= 8.65 && pz >= 1.85 && pz <= 2.80) {
      hits.push({ y: -0.57, eyeOffset: 1.05, kind: 'balcony', zone: 'forest' })
    }

    // 5. 左圓木道與右短階引道
    if (px >= -7.68 && px <= -4.55 && Math.abs(pz - 0.35) <= 0.78) {
      hits.push({ y: -0.80, eyeOffset: 1.15, kind: 'log', zone: 'forest' })
    }
    if (px >= 3.92 && px <= 4.98 && Math.abs(pz - 0.35) <= 0.76) {
      const stepT = MathUtils.clamp((px - 3.95) / 0.85, 0, 1)
      hits.push({ y: MathUtils.lerp(-1.16, -0.57, stepT), eyeOffset: 1.25, kind: 'stairs', zone: 'forest' })
    }

    hits.push(...forestBridgeSurfaces(px, pz, false))

    // 7. 高空圓木道
    if (px >= -7.82 && px <= 7.82 && Math.abs(pz + 1.15) <= 0.70) {
      hits.push({ y: 5.74 + 0.58 * Math.sin(px * 0.45) + 0.14, eyeOffset: 1.12, kind: 'log', zone: 'forest' })
    }

    // 8. 4 條支橋＋兩座苔岩
    for (const c of CONNECTOR_DECKS) {
      const deck = c.surface(px, pz)
      if (deck) hits.push(deck)
    }
    if ((px - 7.2) ** 2 + (pz - 3.7) ** 2 <= 1.32 * 1.32) {
      hits.push({ y: -2.18, eyeOffset: 1.15, kind: 'rock', zone: 'forest' })
    }
    if ((px - 11.0) ** 2 + (pz - 2.86) ** 2 <= 1.32 * 1.32) {
      hits.push({ y: -1.50, eyeOffset: 1.15, kind: 'rock', zone: 'forest' })
    }

    // 9. 弓箭手村開放草地／石板路／公園／兩座石橋／半木屋階梯（懸崖外不回傳表面以觸發自由落體墜谷）
    const inHenesysOuter = Math.abs(px) <= 43.5 && pz <= 48.5
    if (inHenesysOuter && rCabin >= 3.40) {
      const zNorthEdge = henesysNorthEdge(px)
      const inPorchBridgeBlend = Math.abs(px) <= 1.75 && pz >= 1.0 && pz <= 2.85
      if (pz >= zNorthEdge || inPorchBridgeBlend) {
        let groundEye = HENESYS_EYE_HEIGHT
        for (const e of entrances) {
          const edx = px - e.doorX, edz = pz - e.doorZ
          const fwd = edx * e.nx + edz * e.nz
          const lat = Math.abs(edx * e.nz - edz * e.nx)
          if (fwd >= -0.25 && fwd < 1.8 && lat < 1.25) {
            const t = MathUtils.smoothstep(fwd, 0.1, 1.8)
            groundEye = Math.min(groundEye, MathUtils.lerp(1.06, HENESYS_EYE_HEIGHT, t))
          }
        }
        const bridge = queryBridge(px, pz)
        if (bridge) hits.push({ y: bridge.deckY + DECK_OFFSET, eyeOffset: groundEye, kind: 'bridge', zone: 'henesys' })
        hits.push({ y: sampleHenesysGroundWalkY(px, pz), eyeOffset: groundEye, kind: 'henesys', zone: 'henesys' })
      }
    }

    const shopFloor = townShops.getFloorHeightAt(px, pz)
    if (shopFloor) hits.push({ ...shopFloor, kind: 'villageRoom', zone: 'henesys' })
    for (const hit of bowmanSchool.getFloorHits(px, pz, _feetY)) hits.push({ ...hit, zone: 'henesys' })
    for (const hit of magicLibrary.getFloorHits(px, pz, _feetY)) hits.push({ ...hit, zone: 'forest' })
    // 10. 6 棟可開門進入村屋室內地板（武器商店 + 風車磨坊 + 4 棟童話民居）
    const { nx, nz } = entrances[0]
    const dx = px - wsAnchor.doorX, dz = pz - wsAnchor.doorZ
    const forward = dx * nx + dz * nz
    if (weaponShop.isInside(px, pz) || (weaponShop.getDoorOpen() >= .55
      && forward >= -.44 * shopScale && forward < 0 && Math.abs(dx * nz - dz * nx) <= .52 * shopScale - PLAYER_R)) {
      hits.push({ y: wsAnchor.doorY, eyeOffset: 1.08, kind: 'villageRoom', zone: 'henesys' })
    }
    for (const c of windmillCottages.cottages) {
      const dx = px - c.doorWorld.x, dz = pz - c.doorWorld.z
      const forward = dx * c.doorNormal.x + dz * c.doorNormal.z
      const lateral = dx * c.doorNormal.z - dz * c.doorNormal.x
      if (isInCottageInteriorZones(c, px, pz) || (c.state.openAmount >= .55
        && forward >= -.75 && forward < 0 && Math.abs(lateral) <= Math.max(.14, c.doorHalfWidth - PLAYER_R))) {
        hits.push({ y: c.floorWorldY, eyeOffset: c.interiorEyeHeight, kind: 'villageRoom', zone: 'henesys' })
      }
    }

    return hits
  }

  function findSafeGroundY(x: number, z: number, refFeetY: number, maxDrop = .95): number | null {
    let best: number | null = null
    for (const hit of queryAllSurfaces(x, z, refFeetY + .8)) {
      if (hit.y <= refFeetY + .95 && refFeetY - hit.y <= maxDrop && (best === null || hit.y > best)) best = hit.y
    }
    return best
  }

  function resolveCompanionSpot(leader: typeof tigerPose, desiredX: number, desiredZ: number) {
    const indoors = Math.hypot(leader.x, leader.z - 5.55) < 3.4
    // 起跳騰空超過 0.95 m 時，以起跳層地面高度為參考，避免誤判周圍無地而瞬移到領隊面前
    const refY = playerPose.airborne
      ? (findSafeGroundY(leader.x, leader.z, leader.feetY, 1.85) ?? leaderGroundY)
      : leader.feetY
    function spot(x: number, z: number) {
      if (indoors && Math.hypot(x, z - 5.55) >= 3.25) return null
      const y = findSafeGroundY(x, z, refY)
      if (y === null) return null
      if (indoors) {
        const [fx, fz] = resolveCabinFurnitureCollision(x, z, y)
        if (fx !== x || fz !== z) {
          if (Math.hypot(fx, fz - 5.55) >= 3.25 || findSafeGroundY(fx, fz, refY) !== y) return null
          x = fx
          z = fz
        }
        if (hasChristmasTree && y < -.95 && Math.hypot(x + 2.59, z - 5.85) < .52) return null
      }
      return { x, z, y }
    }
    const desired = spot(desiredX, desiredZ)
    if (desired) return desired
    const sin = Math.sin(leader.yaw), cos = Math.cos(leader.yaw)
    for (const [side, forward] of [[1.1, -.25], [0, -.95], [-.68, -.35], [.68, -.35],
      [0, -.55], [-.65, .45], [.65, .45]]) {
      const candidate = spot(leader.x + side * cos + forward * sin, leader.z - side * sin + forward * cos)
      if (candidate) return candidate
    }
    return { x: leader.x, z: leader.z, y: findSafeGroundY(leader.x, leader.z, refY) ?? refY }
  }

  const pickBestSurface = (hits: SurfaceHit[], feetY: number, maxStepUp = 0.45): SurfaceHit | null => {
    let best: SurfaceHit | null = null
    for (const h of hits) {
      if (h.y <= feetY + maxStepUp && (!best || h.y > best.y)) best = h
    }
    return best
  }

  const pushCircle2D = (px: number, pz: number, ox: number, oz: number, r: number): [number, number] => {
    const dx = px - ox, dz = pz - oz
    const d2 = dx * dx + dz * dz
    if (d2 >= r * r) return [px, pz]
    if (d2 > 1e-10) {
      const k = r / Math.sqrt(d2)
      return [ox + dx * k, oz + dz * k]
    }
    return [ox, oz + r]
  }

  const PLAYER_R = .28
  const resolvePhysicalAt = (
    prevX: number, prevZ: number, candX: number, candZ: number, feetY: number, allowEdgeDrop: boolean,
    airborne: boolean, cabinVisible: boolean,
  ) => {
    let cx = candX
    let cz = candZ
    let offCliff = false
    let onBridge = false
    let drowning = false
    let waterDepth = 0
    let insideHouseKey: string | null = null

    // 沿欄杆法線消除穿越分量，保留切向滑動。不同樓層可從橋下通過。
    const blocks = (deck: number) => feetY >= deck - 1.35 && (airborne ? feetY < deck + .45 : feetY <= deck + .45)
    const rail = (prev: number, next: number, inner: number, outer: number) => {
      const mid = (inner + outer) / 2
      if (prev >= mid) return Math.max(next, Math.min(prev, outer))
      if (prev <= -mid) return Math.min(next, Math.max(prev, -outer))
      return MathUtils.clamp(next, -inner, inner)
    }
    if (Math.abs(cx) > 1.55 && cx >= -4.85 && cx <= 4.15 && blocks(Math.cosh(cx * .25) - 2.73)) {
      cz = .35 + rail(prevZ - .35, cz - .35, .48, .98)
    }
    if (cz < -.35 && blocks(deckHeight(cz))) {
      const rem = (-30 - cz) % 24
      const boss = rem >= 18 && rem <= 21
      const platform = cz >= -12.35 && cz <= -9.15
      if (platform && cx > 1.36 && cx <= 4.42) {
        cx = rail(prevX, cx, 3.82, 4.42)
        if (cx <= 2.78 || prevZ > -10.8) cz = -10.8 + rail(prevZ + 10.8, cz + 10.8, 1.2, 1.8)
      } else if (!(cx > 0 && cz >= -21.4 && cz <= -19) && !(cx < 0 && cz >= -11.15 && cz <= -9.85)) {
        const edge = boss ? 3.85 : 1.66
        cx = rail(prevX, cx, edge - .30, edge + .30)
      }
      if (boss && Math.abs(cx) > 1.36 && Math.abs(cx) <= 3.85) {
        const center = cz + rem - 19.5
        cz = center + rail(prevZ - center, cz - center, 1.2, 1.8)
      }
    }

    // 東支橋與短橋上下交疊，沿腳下的橋走，避免另一層的護欄或草地把人推離斜坡。
    let underfoot: (typeof CONNECTOR_DECKS)[number] | undefined
    let heightGap = .45
    for (const c of CONNECTOR_DECKS) {
      const deck = c.surface(prevX, prevZ, CONNECTOR_HALF_WIDTH)
      if (deck && Math.abs(deck.y - feetY) < heightGap) {
        underfoot = c
        heightGap = Math.abs(deck.y - feetY)
      }
    }
    for (const c of CONNECTOR_DECKS) {
      if (underfoot && c !== underfoot) continue
      const u = c.project(cx, cz)
      if (u < -.04 || u > 1.05 || !blocks(MathUtils.lerp(c.startY, c.endY, MathUtils.clamp(u, 0, 1)))) continue
      const len = Math.hypot(c.dx, c.dz)
      const nx = c.dz / len, nz = -c.dx / len
      const prev = (prevX - c.ax) * nx + (prevZ - c.az) * nz
      const next = (cx - c.ax) * nx + (cz - c.az) * nz
      // 斜接石板翼時，護欄不能橫斷同高度的實地。往谷側走仍受完整護欄限制。
      if (Math.abs(next) <= .90 && cz >= henesysNorthEdge(cx) && Math.abs(feetY - sampleHenesysGroundWalkY(cx, cz)) <= .35) continue
      // 開放木階（westLink / eastLink）無高護欄，讓寬踏面內側順暢下到廣場，避免 0.56~0.86m 夾縫卡死。
      const isOpenStair = c.key === 'westLink' || c.key === 'eastLink'
      if (isOpenStair && Math.abs(prev) <= CONNECTOR_HALF_WIDTH) {
        const clamped = MathUtils.clamp(next, -.76, .76)
        const delta = clamped - next
        cx += delta * nx
        cz += delta * nz
        continue
      }
      const delta = rail(prev, next, .56, .88) - next
      cx += delta * nx
      cz += delta * nz
    }
    for (const h of WALKABLE_DISTANT_HOUSES) {
      if (feetY < h.y - .5 || feetY > h.y + 1.65 * h.r) continue
      const dx = cx - h.x, dz = cz - h.z, radius = Math.hypot(dx, dz)
      const forward = dx * Math.sin(h.doorA) + dz * Math.cos(h.doorA)
      const side = dx * Math.cos(h.doorA) - dz * Math.sin(h.doorA)
      if (forward > 0 && Math.abs(side) <= .30 && feetY < h.y + 1.31 * h.r) continue
      const wall = .95 * h.r
      const inside = Math.hypot(prevX - h.x, prevZ - h.z) < wall
      const limit = wall + (inside ? -.19 : .19)
      if (inside ? radius > limit : radius < limit) {
        cx = h.x + dx * limit / radius
        cz = h.z + dz * limit / radius
      }
    }
    if (prevZ < -4) {
      const withinRails = (x: number, z: number, inner = true) => forestBridgeSurfaces(x, z, inner)
        .some(hit => blocks(hit.y))
      // 跳落在欄邊窄帶時仍可往內走，步行不能越過外緣。
      if (!withinRails(cx, cz) && (withinRails(prevX, prevZ) ||
        (!airborne && withinRails(prevX, prevZ, false) && !withinRails(cx, cz, false)))) {
        if (withinRails(cx, prevZ)) cz = prevZ
        else if (withinRails(prevX, cz)) cx = prevX
        else { cx = prevX; cz = prevZ }
      }
    }

    for (const h of NEAR_TREEHOUSES) {
      if (!blocks(h.y)) continue
      const dx = cx - h.bx, dz = cz - h.bz
      const radius = Math.hypot(dx, dz)
      if (radius < h.br - .20 || radius > h.br + .85) continue
      // forestVillage 只在前半圈每 15 度立柱，梯口與引道不連繩。
      const angle = Math.atan2(dx, dz)
      const pitch = Math.PI / 12
      const post = Math.floor(angle / pitch)
      if (post < (h.bx === 6.40 ? -5 : -6) || post >= 6) continue
      if (h.gaps.some(g => Math.abs(post * pitch - g) < .22 || Math.abs((post + 1) * pitch - g) < .22)) continue
      if (h.bx < -8 && angle > .8) continue // 左圓木引道
      if (h.bx === 6.40 && cx >= 7.15 && cz <= 2.80) continue // 右梯腳橫木
      const prev = Math.hypot(prevX - h.bx, prevZ - h.bz)
      const k = rail(prev, radius, h.br - .20, h.br + .20) / radius
      cx = h.bx + dx * k
      cz = h.bz + dz * k
    }

    const rCandCabin = Math.hypot(cx, cz - 5.55)
    const inPorchCenter = Math.abs(cx) <= 1.25 && cz >= -0.2 && cz < 2.2
    const onNearTreehouse = NEAR_TREEHOUSES.some(h =>
      feetY >= h.y - 0.55 && feetY <= h.y + 2.2
      && (cx - h.bx) ** 2 + (cz - h.bz) ** 2 <= (h.br + 0.35) ** 2
    ) || (feetY >= -1.1 && feetY <= 1.2 && cx >= 7.0 && cx <= 8.85 && cz >= 1.65 && cz <= 3.0)
      || (feetY >= -2.55 && ((cx - 7.2) ** 2 + (cz - 3.7) ** 2 <= 1.45 ** 2 || (cx - 11.0) ** 2 + (cz - 2.86) ** 2 <= 1.45 ** 2))
    const onConn = (underfoot !== undefined || (cz < 5.65 && feetY > -2.5 && isInConnectorMouth(cx, cz)))
    const useHenesysCol = (feetY < 1.9 || cz > 10 || Math.abs(cx) > 14) && cz >= 1.05 && !inPorchCenter && rCandCabin >= 4.28 && !onConn && !onNearTreehouse

    if (useHenesysCol) {
      // 走近 5 棟民居／風車門前自動推門開，避免碰撞比 draw() 先跑時被門擋一步
      for (const c of windmillCottages.cottages) {
        const dDoor = Math.hypot(cx - c.doorWorld.x, cz - c.doorWorld.z)
        if (dDoor <= 1.65 && !c.state.doorOpen) {
          const dx = cx - c.doorWorld.x, dz = cz - c.doorWorld.z
          const fwd = dx * c.doorNormal.x + dz * c.doorNormal.z
          const lat = dx * c.doorNormal.z - dz * c.doorNormal.x
          if (fwd >= -0.25 && fwd <= 1.65 && Math.abs(lat) <= Math.max(1.15, c.doorHalfWidth + 0.75)) {
            c.state.doorOpen = true
          }
        }
      }
      const hw = resolveHenesysWorldCollision(cx, cz, prevX, prevZ, 0.32, { allowCliffDrop: allowEdgeDrop, feetY, airborne })
      cx = hw.x
      cz = hw.z
      offCliff = hw.offCliff
      onBridge = hw.onBridge
      drowning = hw.drowning
      waterDepth = hw.waterDepth

      const ws = weaponShop.resolveCollision(prevX, prevZ, cx, cz, PLAYER_R)
      cx = ws.x
      cz = ws.z
      if (ws.inside) insideHouseKey = 'weaponShop'

      const wc = windmillCottages.resolveCollision(prevX, prevZ, cx, cz, PLAYER_R)
      cx = wc.x
      cz = wc.z
      const shop = townShops.resolveCollision(prevX, prevZ, cx, cz, PLAYER_R)
      cx = shop.x
      cz = shop.z
      insideHouseKey = shop.insideKey ?? wc.insideKey ?? insideHouseKey

      const schoolStep = bowmanSchool.resolveCollision(prevX, prevZ, cx, cz, feetY, airborne, PLAYER_R)
      cx = schoolStep.x
      cz = schoolStep.z
    } else {
      // 魔法森林區：4 棟近景樹屋雙面環牆碰撞（留真實門洞缺口，開放世界可直接步行進出室內！）
      for (const [i, h] of NEAR_TREEHOUSES.entries()) {
        if (feetY < h.y - 0.8 || feetY > h.y + 2.2) continue
        const dx = cx - h.wx, dz = cz - h.wz
        const radius = Math.hypot(dx, dz)
        const forward = dx * Math.sin(h.doorA) + dz * Math.cos(h.doorA)
        const side = dx * Math.cos(h.doorA) - dz * Math.sin(h.doorA)
        if (nearDoorOpen[i] >= .8 && forward > 0 && Math.abs(side) <= .26 * h.scale) continue
        const inside = Math.hypot(prevX - h.wx, prevZ - h.wz) < h.wallR
        const limit = h.wallR + (inside ? -0.18 : 0.19)
        if (radius > 1e-6 && (inside ? radius > limit : radius < limit)) {
          cx = h.wx + (dx * limit) / radius
          cz = h.wz + (dz * limit) / radius
        }
      }
    }

    if (Math.hypot(cx - library.x, cz - library.z) < 12) {
      const lib = magicLibrary.resolveCollision(prevX, prevZ, cx, cz, feetY, airborne, PLAYER_R)
      cx = lib.x
      cz = lib.z
      if (lib.inside) insideHouseKey = 'magicLibrary'
    }

    // 小屋雙扇門固定敞開。門廊在牆外，只有穿越正面牆體時才收窄到門框。
    const cabinR = Math.hypot(cx, cz - 5.55)
    if (feetY < .8 && Math.abs(cx) <= 1.28 && prevZ <= 2.2 && cz > 2.2 && Math.abs(cx) > .80) {
      cz = 2.2
    } else if (feetY < .8 && cabinR < 4.27 && !(Math.abs(cx) <= 1.28 && cz <= 2.2) && !(Math.abs(cx) <= .80 && cz < 3.4)) {
      const inside = Math.hypot(prevX, prevZ - 5.55) < 3.28
      const limit = inside ? 3.12 : 4.27
      if (!inside || cabinR > limit) {
        cx *= limit / cabinR
        cz = 5.55 + (cz - 5.55) * limit / cabinR
      }
    }

    if (cabinVisible && cabinR <= CABIN_FLOOR_RADIUS) {
      const [fx, fz] = resolveCabinFurnitureCollision(cx, cz, feetY)
      cx = fx
      cz = fz
      if (hasChristmasTree && feetY < -.95) [cx, cz] = pushCircle2D(cx, cz, -2.59, 5.85, .52)
    }

    const deck = airborne ? null : underfoot?.surface(cx, cz)
    const bestSurf = deck ?? pickBestSurface(queryAllSurfaces(cx, cz, feetY), feetY, 0.45)
    return { cx, cz, offCliff, onBridge, drowning, waterDepth, insideHouseKey, bestSurf }
  }

  const resolveOpenWorldStep = (
    prevX: number,
    prevZ: number,
    nextX: number,
    nextZ: number,
    feetY: number,
    allowEdgeDrop = false,
    airborne = false,
    currentStopIdx = -1,
  ): OpenWorldStepResult => {
    // 暫停動畫時武器店碰撞會瞬間推開門。手動關門後仍須擋住穿越門面的位移。
    if (manuallyClosed) {
      const { doorX, doorZ, nx, nz } = manuallyClosed
      const before = (prevX - doorX) * nx + (prevZ - doorZ) * nz
      const after = (nextX - doorX) * nx + (nextZ - doorZ) * nz
      const side = before < 0 ? -1 : 1
      const limit = Math.min(.28, Math.abs(before))
      if (after * side < limit && Math.abs((nextX - doorX) * nz - (nextZ - doorZ) * nx) <= 1.15) {
        nextX += (limit * side - after) * nx
        nextZ += (limit * side - after) * nz
      }
    }
    const resolveAt = (x: number, z: number, drop: boolean) =>
      resolvePhysicalAt(prevX, prevZ, x, z, feetY, drop, airborne, homeCabin.visible)
    let step = resolveAt(nextX, nextZ, allowEdgeDrop)
    const isDropEdge = (s: typeof step) => !s.bestSurf || (feetY - s.bestSurf.y > 0.65) || s.offCliff

    if (!allowEdgeDrop && isDropEdge(step)) {
      const prevBest = pickBestSurface(queryAllSurfaces(prevX, prevZ, feetY), feetY, 0.45)
      if (prevBest && feetY - prevBest.y <= 0.65) {
        // 能沿任一軸側滑就繼續走，僅兩軸都被擋下時回報崖緣阻擋。
        const tryX = Math.abs(nextX - prevX) > 1e-5 ? resolveAt(nextX, prevZ, false) : null
        const tryZ = Math.abs(nextZ - prevZ) > 1e-5 ? resolveAt(prevX, nextZ, false) : null
        const xOk = tryX && !isDropEdge(tryX)
        const zOk = tryZ && !isDropEdge(tryZ)
        if (xOk && (!zOk || Math.abs(nextX - prevX) >= Math.abs(nextZ - prevZ))) {
          step = tryX!
        } else if (zOk) {
          step = tryZ!
        } else {
          step = {
            cx: prevX,
            cz: prevZ,
            offCliff: true,
            onBridge: isOnHenesysBridge(prevX, prevZ, feetY),
            drowning: false,
            waterDepth: 0,
            insideHouseKey: step.insideHouseKey,
            bestSurf: prevBest,
          }
        }
      }
    }

    // 碰撞模組本身會從門內或較遠處推門。等側滑選定落點後，統一套用本次靠近的開關狀態。
    for (const door of entrances) {
      const dx = step.cx - door.doorX, dz = step.cz - door.doorZ
      const distance = Math.hypot(dx, dz)
      if (distance > 2.6) {
        if (door === manuallyClosed) manuallyClosed = undefined
        if (step.insideHouseKey !== door.key) door.opened = false
        continue
      }
      if (door.opened) continue
      const outside = (nextX - door.doorX) * door.nx + (nextZ - door.doorZ) * door.nz
      const approaching = (prevX - nextX) * door.nx + (prevZ - nextZ) * door.nz > 0
      door.opened = door !== manuallyClosed && distance <= 1.75 && outside >= 0 && approaching
        && Math.abs((nextX - door.doorX) * door.nz - (nextZ - door.doorZ) * door.nx) <= 1.15
        && Math.abs(feetY - door.doorY) < 1
      if (door.key === 'weaponShop') {
        weaponShop.setDoorTarget(door.opened ? 1 : 0)
      } else if (distance <= 1.80) {
        // 商店只提供 toggle，回傳值是切換後的目標；同幀校正，避免反轉既有目標。
        if (door.toggle() !== door.opened) door.toggle()
      }
    }
    if (bowmanSchool.isInside(step.cx, step.cz)) step.insideHouseKey = school.key
    const nearDoorKey = nearestDoor(step.cx, step.cz, 2.25, feetY)

    // 計算最近 4 條支橋入口（弓箭手村側 <= 1.8m）
    let nearestConnector: OpenWorldStepResult['nearestConnector'] = null
    let bestConnD = 1.8
    for (const c of CONNECTOR_DECKS) {
      const d = Math.hypot(step.cx - c.bx, step.cz - c.bz)
      if (d <= bestConnD) {
        bestConnD = d
        nearestConnector = c.key
      }
    }

    const insideInfo = step.insideHouseKey ? VILLAGE_ROOM_LABELS[step.insideHouseKey] : null
    const doorInfo = nearDoorKey ? VILLAGE_ROOM_LABELS[nearDoorKey] : null
    const inHenesysZone =
      (step.insideHouseKey !== null && step.insideHouseKey !== 'magicLibrary')
      || (step.bestSurf !== null && step.bestSurf.zone === 'henesys')
      || (step.cz >= 1.2 && Math.hypot(step.cx, step.cz - 5.55) >= 4.28 && feetY < 2.2)

    return {
      x: step.cx,
      z: step.cz,
      floorY: step.bestSurf ? step.bestSurf.y : null,
      eyeOffset: step.bestSurf ? step.bestSurf.eyeOffset : 1.40,
      hasFloor: step.bestSurf !== null,
      offCliff: step.offCliff,
      onBridge: step.onBridge,
      drowning: step.drowning,
      waterDepth: step.waterDepth,
      insideHouseKey: step.insideHouseKey,
      insideHouseLabelZh: insideInfo?.zh ?? '',
      insideHouseLabelEn: insideInfo?.en ?? '',
      nearDoorKey,
      nearDoorLabelZh: doorInfo?.doorZh ?? '',
      nearDoorLabelEn: doorInfo?.doorEn ?? '',
      inHenesysZone,
      nearestStopIdx: nearestHenesysStopIndex(step.cx, step.cz, currentStopIdx),
      nearestConnector,
    }
  }

  const nearestDoor = (px: number, pz: number, maxDist: number, feetY?: number) => {
    if (magicLibrary.isNearDoor(px, pz, maxDist)) return 'magicLibrary'
    const schoolDoor = bowmanSchool.nearbyDoor(px, pz, maxDist, feetY)
    if (schoolDoor) return schoolDoor === 'rear' ? 'bowmanSchoolRear' : school.key
    let bestKey: string | null = null
    let bestD = maxDist
    const wsD = Math.hypot(px - wsAnchor.doorX, pz - wsAnchor.doorZ)
    if (wsD <= bestD) {
      bestD = wsD
      bestKey = 'weaponShop'
    }
    for (const c of windmillCottages.cottages) {
      const cd = Math.hypot(px - c.doorWorld.x, pz - c.doorWorld.z)
      if (cd <= bestD) {
        bestD = cd
        bestKey = c.key
      }
    }
    const shop = townShops.getNearestDoor(px, pz, bestD)
    return shop && shop.key !== 'freeMarket' ? shop.key : bestKey
  }
  const toggleNearbyVillageDoor = (px: number, pz: number, immediate = false): VillageDoorToggleResult | null => {
    const bestKey = nearestDoor(px, pz, 2.6)
    if (!bestKey) return null
    const info = VILLAGE_ROOM_LABELS[bestKey]
    if (bestKey === 'magicLibrary') {
      return { key: bestKey, opened: magicLibrary.toggleDoor(immediate), labelZh: info.doorZh, labelEn: info.doorEn }
    }
    if (bestKey === school.key || bestKey === 'bowmanSchoolRear') {
      const opened = bowmanSchool.toggleDoor(immediate, bestKey === school.key ? 'front' : 'rear')
      return { key: bestKey, opened, labelZh: info.doorZh, labelEn: info.doorEn }
    }
    const door = entrances.find(d => d.key === bestKey)
    if (door) {
      const opened = door.toggle(immediate)
      door.opened = opened
      manuallyClosed = opened ? undefined : door
      return { key: bestKey, opened, labelZh: info.doorZh, labelEn: info.doorEn }
    }
    const cottage = windmillCottages.cottages.find(c => c.key === bestKey)
    if (!cottage) return null
    const nextOpen = !cottage.state.doorOpen
    if (immediate) windmillCottages.setDoorOpen(cottage.key, nextOpen)
    else cottage.state.doorOpen = nextOpen
    return { key: bestKey, opened: nextOpen, labelZh: info.doorZh, labelEn: info.doorEn }
  }

  const getVillageStopPose = (idx: number): VillageStopPose => {
    const len = HENESYS_STOPS.length
    const safeIdx = ((idx % len) + len) % len
    const stop = HENESYS_STOPS[safeIdx]
    if (stop.key === school.key) {
      const pose = bowmanSchool.getFrontPose()
      return { ...pose, floorY: sampleHenesysWalkY(pose.x, pose.z), stop }
    }
    const shop = townShops.specs.find(b => b.key === stop.key)
    if (shop) {
      const x = shop.x + Math.sin(shop.yaw) * (shop.wallR + 1.8)
      const z = shop.z + Math.cos(shop.yaw) * (shop.wallR + 1.8)
      return { x, z, floorY: sampleHenesysWalkY(x, z), yaw: -shop.yaw, pitch: -.23, stop }
    }
    const p = henesysLoop.pose(stop.progress)
    const sx = p[0], sz = p[2]
    const floorY = sampleHenesysWalkY(sx, sz)
    // 自由模式相機朝向為 -x，對齊原本 -pose[3] - lookYaw -> x = pose[3] + lookYaw
    return {
      x: sx,
      floorY,
      z: sz,
      yaw: p[3] + (stop.lookYaw ?? 0),
      pitch: stop.lookPitch ?? 0,
      stop,
    }
  }

  const CANOPY_R = canopyPoint(0.8)
  const LOWER_R = lowerPoint(0.76)
  const CANOPY_L = canopyPoint(LEFT_TOP_T)
  const LOWER_L = lowerPoint(LEFT_LOW_T)
  const LADDER_MOUTHS: readonly {
    x: number; y: number; z: number
    path: number | 'bridge'; across?: number; height?: number; frontClimb?: boolean
    zh: string; en: string
  }[] = [
    { x: -5.35, y: -0.80, z: 0.35, path: 0, height: -1, across: LEFT_LADDER_STOP, zh: '左樹屋梯', en: 'Left treehouse ladder' },
    { x: -4.50, y: 2.08, z: 1.50, path: 0, height: 1, across: 0, zh: '左樹屋梯', en: 'Left treehouse ladder' },
    { x: 7.20, y: -2.18, z: 3.70, path: 1, height: 0, across: 0, zh: '右短梯', en: 'Short ladder' },
    { x: 7.12, y: -0.57, z: 2.68, path: 2, height: 0, across: 0, zh: '右短梯', en: 'Short ladder' },
    { x: 7.72, y: -0.57, z: 2.55, path: 2, height: 0, across: 0, zh: '空中木梯', en: 'Sky ladder' },
    { x: 8.98, y: 2.41, z: 2.46, path: 2, height: 1, across: 0, zh: '空中木梯', en: 'Sky ladder' },
    { x: 11.00, y: -1.50, z: 2.86, path: 3, height: 0, across: 0, zh: '長繩梯', en: 'Rope ladder' },
    { x: 10.54, y: 2.41, z: 2.26, path: 3, height: 1, across: 0, zh: '長繩梯', en: 'Rope ladder' },
    { x: -4.22, y: 2.08, z: 1.12, path: 4, height: 0, across: 0, zh: '高空圓木梯', en: 'Canopy log ladder' },
    { x: -2.025, y: 5.42, z: -1.15, path: 4, height: 1, across: 0, zh: '高空圓木梯', en: 'Canopy log ladder' },
    { x: 3.32, y: 0.30, z: -10.15, path: 'bridge', across: 0, height: 0, zh: '林間右繩梯', en: 'Right rope ladder' },
    { x: CANOPY_R[0], y: CANOPY_R[1] + 0.05, z: CANOPY_R[2], path: 'bridge', across: 0, height: upper, zh: '林間右繩梯', en: 'Right rope ladder' },
    { x: LOWER_R[0], y: LOWER_R[1] + 0.14, z: LOWER_R[2], path: 'bridge', across: 0, height: lower, zh: '林間右繩梯', en: 'Right rope ladder' },
    { x: -1.15, y: 0.30, z: -10.35, path: 'bridge', across: -5, height: LEFT_DECK_H, zh: '林間左繩梯', en: 'Left rope ladder' },
    { x: CANOPY_L[0], y: CANOPY_L[1] + 0.05, z: CANOPY_L[2], path: 'bridge', across: -5, height: upper, zh: '林間左繩梯', en: 'Left rope ladder' },
    { x: LOWER_L[0], y: LOWER_L[1] + 0.14, z: LOWER_L[2], path: 'bridge', across: -5, height: lower, zh: '林間左繩梯', en: 'Left rope ladder' },
  ]

  const getNearbyLadder = (px: number, feetY: number, pz: number): NearbyLadderInfo | null => {
    let best: NearbyLadderInfo | null = null
    for (const m of LADDER_MOUTHS) {
      const dy = Math.abs(feetY - m.y)
      if (dy > 1.25) continue
      const d = Math.hypot(px - m.x, pz - m.z)
      if (d <= 1.38 && (!best || d < best.dist)) {
        best = { path: m.path, across: m.across, height: m.height, frontClimb: m.frontClimb, zh: m.zh, en: m.en, dist: d }
      }
    }
    return best
  }

  const nearbyTreehouseDoor = (px: number, feetY: number, pz: number): number => {
    for (const [i, door] of village.doors.entries()) {
      if (Math.abs(feetY - door.y) > 0.85) continue
      const doorX = door.x + Math.sin(door.angle) * door.scale * 1.45
      const doorZ = door.z + Math.cos(door.angle) * door.scale * 1.45
      if (Math.hypot(px - doorX, pz - doorZ) <= 1.25) return i
    }
    return -1
  }

  // Village ornaments can number in the thousands. Cull only small, opaque
  // leaf meshes, leaving whole buildings, terrain, people and the scope intact.
  const ornaments: Mesh[] = []
  // The same material can require separate mesh and instanced shader programs.
  const warmMaterials = new Set<Mesh['material']>()
  const warmInstances = new Set<Mesh['material']>()
  const warmMeshes: Mesh[] = []
  // The shadow pass uses the scene lights but no fog. Keep the lights parented
  // to the live scene and share their references only for compile().
  const warmShadowScene = new Scene()
  warmShadowScene.children = scene.children.filter(child => child instanceof Light)
  const warmDepth = new Map<string, MeshDepthMaterial>()
  const shadowSides = [BackSide, FrontSide, DoubleSide] as const
  // Both starting views hide parts of the other view, including root-level trees.
  for (const group of scene.children) {
    group.traverse(object => {
      if (!(object instanceof Mesh) || object.children.length) return
      const material = object.material
      if (Array.isArray(material)) {
        // The cabin door and porch planks have separate maps on each face.
        for (const face of material) {
          if (face.map && !face.map.isRenderTargetTexture) warmMaps.add(face.map)
        }
        return
      }
      if (object.castShadow) {
        // Match Three's PCF depth variants without drawing into the shadow map.
        const side = material.shadowSide ?? shadowSides[material.side]
        const instancing = object instanceof InstancedMesh ? (object.instanceColor ? 2 : 1) : 0
        const key = [instancing, side, !!material.map, !!material.alphaMap, material.alphaTest > 0].join()
        if (!warmDepth.has(key)) {
          const depth = new MeshDepthMaterial({ side, alphaTest: material.alphaTest })
          depth.map = material.map
          depth.alphaMap = material.alphaMap
          warmDepth.set(key, depth)
          if (object instanceof InstancedMesh) {
            const mesh = new InstancedMesh(object.geometry, depth, 0)
            mesh.instanceColor = object.instanceColor
            warmMeshes.push(mesh)
          } else warmMeshes.push(new Mesh(object.geometry, depth))
        }
      }
      const seen = object instanceof InstancedMesh ? warmInstances : warmMaterials
      if (!seen.has(material)) {
        seen.add(material)
        warmMeshes.push(object)
      }
      if (group === henesys && !(object instanceof InstancedMesh) && !material.transparent &&
          object.frustumCulled && object.layers.mask === 1) ornaments.push(object)
    })
  }
  const detailOrigin = new Vector3(Infinity, Infinity, Infinity)
  const detailCenter = new Vector3()
  let detailScale = 0
  function updateVillageDetail(full: boolean) {
    const scale = full ? 0 : distanceScale * (atmosphere.tier === 'high' ? 100 : atmosphere.tier === 'mid' ? 75 : 55)
    if (detailScale === scale && detailOrigin.distanceToSquared(camera.position) < 1) return
    detailOrigin.copy(camera.position)
    detailScale = scale
    for (const mesh of ornaments) {
      const bounds = mesh.geometry.boundingSphere
      // Three computes the bounds when the mesh first enters the frustum.
      if (!bounds) continue
      const radius = bounds.radius * mesh.matrixWorld.getMaxScaleOnAxis()
      const range = Math.max(12, radius * scale)
      const visible = full || radius > .45 ||
        detailCenter.copy(bounds.center).applyMatrix4(mesh.matrixWorld).distanceToSquared(camera.position) < range * range
      if (visible) mesh.layers.enable(0)
      else mesh.layers.disable(0)
    }
  }

  function reduceLoad(fps: number, announce: boolean) {
    const current = atmosphere.tier
    if (density === 1) {
      density = .72
      for (const [mesh, counts] of populations) mesh.count = Math.ceil(counts[current] * density)
      if (announce) onQualityChange?.(fps, 'particles', resolution)
    } else if (distanceScale === 1 && henesys.visible) {
      distanceScale = .8
      if (announce) onQualityChange?.(fps, 'distance', resolution)
    } else if (current !== 'low') {
      atmosphere.downgradeTier()
      if (announce) onQualityChange?.(fps, current === 'high' ? 'mid' : 'low', resolution)
    } else if (resolution > .8 && lastW && lastH) {
      resolution = Math.round((resolution - .05) * 100) / 100
      applyResize(lastW, lastH)
      if (announce) onQualityChange?.(fps, 'resolution', resolution)
    }
  }

  // Prime material variants and decoded textures during idle time instead of
  // compiling the entire village synchronously on the first camera turn.
  let warmId = 0
  let warmIndex = 0
  let warmProgramIndex = 0
  let warmMapIndex = 0
  function warmScene(deadline: IdleDeadline) {
    warmId = 0
    if (disposed || document.hidden || context.isContextLost()) return
    const end = performance.now() + 2
    while (deadline.timeRemaining() > 2 && performance.now() < end) {
      if (warmIndex < warmMeshes.length) {
        const mesh = warmMeshes[warmIndex++]
        if (mesh.material instanceof MeshDepthMaterial) {
          const previous = renderer.getRenderTarget()
          try {
            renderer.setRenderTarget(sun.shadow.map)
            renderer.compile(mesh, sun.shadow.camera, warmShadowScene)
          } finally {
            renderer.setRenderTarget(previous)
          }
        } else if (!renderer.properties.has(mesh.material) || (warmMaterials.has(mesh.material) && warmInstances.has(mesh.material))) {
          atmosphere.compileMesh(mesh)
        }
      } else if (warmProgramIndex < renderer.info.programs.length) {
        // Three defers uniform and attribute lookup until the first draw.
        const program = renderer.info.programs[warmProgramIndex]
        if (!program.isReady()) break
        program.getUniforms()
        warmProgramIndex++
      } else if (warmMapIndex < warmMeshes.length) {
        // Foliage, signs and window materials bind maps after image decoding.
        const material = warmMeshes[warmMapIndex++].material
        for (const map of [material.map, material.alphaMap, material.normalMap, material.roughnessMap, material.emissiveMap]) {
          if (map?.isTexture && !map.isRenderTargetTexture) warmMaps.add(map)
        }
      } else if (warmMaps.size) {
        const map = warmMaps.values().next().value!
        warmMaps.delete(map)
        // Three checks the uploaded version, including textures sampled before decoding finished.
        if (map.image && map.version) renderer.initTexture(map)
      } else return
    }
    warmId = requestIdleCallback(warmScene)
  }

  const isInsideAnyBuilding = (px: number, py: number, pz: number) =>
    (homeCabin.visible && Math.hypot(px, pz - 5.55) < 3.6 && py >= -2.1 && py < 4.5)
    || weaponShop.isInside(px, pz)
    || !!townShops.getInsideShop(px, pz)
    || magicLibrary.isInside(px, pz)
    || bowmanSchool.isInside(px, pz)
    || windmillCottages.cottages.some(c => isInCottageInteriorZones(c, px, pz))

  return {
    villageClimbs,
    BRIDGE_UPPER: upper,
    BRIDGE_LOWER: lower,
    lethalAt: portal.lethalAt,
    bossAt: portal.bossAt,
    hitBoss: portal.hitBoss,
    defeatBoss: portal.defeatBoss,
    resetBosses: portal.resetBosses,
    LEFT_DECK_H,
    queryAllSurfaces,
    setWalkMarker,
    pickWalkTarget(ndcX: number, ndcY: number, currentFeetY: number) {
      walkRay.setFromCamera(walkNdc.set(ndcX, ndcY), camera)
      walkPlane.constant = -currentFeetY
      if (walkRay.ray.direction.y >= 0 || !walkRay.ray.intersectPlane(walkPlane, walkHit)) return null
      const { x, z } = walkHit
      if (Math.hypot(x - playerPosition.x, z - playerPosition.z) > 18) return null
      const ground = pickBestSurface(queryAllSurfaces(x, z, currentFeetY), currentFeetY)
      walkHit.y = (ground?.y ?? currentFeetY) + .03
      setWalkMarker(walkHit)
      return { x, z }
    },
    resolveOpenWorldStep,
    toggleNearbyVillageDoor,
    getVillageStopPose, getNearbyNpc, MAGIC_LIBRARY_STAND_POSE, MAGIC_LIBRARY_TELESCOPE_VIEW,
    isNearTelescope(wx: number, feetY: number, wz: number) { return magicLibrary.isNearTelescope(wx, feetY, wz) },
    setCameraMode(mode: 'first' | 'third') {
      cameraMode = mode
      if (mode === 'first') orbitYawOffset = orbitTargetOffset = 0
    },
    toggleFrontView() {
      if (cameraMode === 'first' || cabinBed.isSleeping()) return false
      orbitTargetOffset = Math.cos(orbitTargetOffset) < 0 ? 0 : Math.PI
      return orbitTargetOffset === Math.PI
    },
    addOrbitYaw(deltaRad: number) {
      orbitTargetOffset += deltaRad
    },
    resetOrbitYaw() { orbitTargetOffset = 0 },
    getCameraMode() { return cameraMode },
    setPlayerAnkleCharm(show: boolean) {
      playerAvatar.setAnkleCharm(show)
      seatedBearVariant = undefined
    },
    setPlayerShowWeapon(show: boolean): void {
      playerAvatar.setShowWeapon(show)
      seatedBearVariant = undefined
    },
    setPlayerOutfit(outfit: PlayerOutfitId) {
      playerAvatar.setOutfit(outfit)
      seatedBearVariant = undefined
      cabinBed.setOutfit(outfit)
    },
    setPlayerVariantMode(mode: 'auto' | 'ice' | 'purple') {
      playerVariantPref = mode
      seatedBearVariant = undefined
    },
    setPlayerBodyType(type: BodyType) {
      playerAvatar.setBodyType(type)
      seatedBearVariant = undefined
      sleepingBody.scale.x = type === 'soft' ? 1.06 : 1
      sleepingTiger.scale.x = (hoyoungBodyType === 'soft' ? 1.06 : 1) / sleepingBody.scale.x
    },
    setPlayerWeapon(id: string) { playerAvatar.setWeapon(id as PlayerWeaponId) },
    triggerPlayerAttack: playerAvatar.triggerAttack,
    setHoyoungOutfit(outfit: HoyoungOutfitId) {
      hoyoungOutfit = outfit
      cabinBed.setHoyoungOutfit(outfit)
      companionFrame.damageBonus = outfit === 'bandage' ? 4 : 0
      applyTigerOutfit()
    },
    setHoyoungShowWeapon(show: boolean) {
      hoyoungShowWeapon = show
      applyTigerOutfit()
    },
    setHoyoungBodyType(type: BodyType) {
      hoyoungBodyType = type
      sleepingTiger.scale.x = (type === 'soft' ? 1.06 : 1) / sleepingBody.scale.x
      if (hoyoungOutfit === 'boxers' || hoyoungOutfit === 'whiteBriefs') applyTigerOutfit()
    },
    setActiveCharacter(char: 'holybear' | 'hoyoung') {
      playerAvatar.resetFollow()
      controllingTiger = char === 'hoyoung'
      if (controllingTiger) {
        cabinLounge.setActive(false)
        playerAvatar.root.visible = false
        const tiger = ensureHoyoung()
        tiger.setControlled(true)
        tiger.setTravelMode(hoyoungMode === 'walk' ? 'walk' : 'cloud')
        tiger.root.position.copy(playerPosition)
      } else hoyoung?.setControlled(false)
    },
    setHoyoungDown(down: boolean) {
      hoyoungDown = down
      if (down && hoyoung && !controllingTiger) hoyoung.root.visible = false
    },
    setHolyBearMode(mode: 'follow' | 'lounge') {
      holyBearMode = mode
      playerAvatar.resetFollow()
    },
    getHolyBearMode: () => holyBearMode,
    setHolyBearDown(down: boolean) {
      holyBearDown = down
      if (down && controllingTiger) playerAvatar.root.visible = false
    },
    getCompanionPosition(): Position | null {
      if (controllingTiger) return !holyBearDown && holyBearMode === 'follow' && playerAvatar.root.visible ? playerAvatar.root.position : null
      return !hoyoungDown && hoyoungMode !== 'lounge' && hoyoung?.root.visible ? hoyoung.root.position : null
    },
    getHoyoungPosition: () => hoyoung?.root.visible ? hoyoung.root.position : null,
    triggerHoyoungManualAttack(targetPos?: Position) { hoyoung?.triggerManualAttack(targetPos) },
    setCloudRescue(active: boolean) {
      rescuing = active
      const tiger = ensureHoyoung()
      tiger.setControlled(active || controllingTiger)
      tiger.setTravelMode(active || hoyoungMode === 'lounge' ? 'cloud' : hoyoungMode)
      // Only enlarge the cloud mesh. The rider and shadow share its parent.
      const cloud = tiger.cloudRoot.children[0]
      const tandem = active && !controllingTiger
      cloud.scale.set(tandem ? 2.1 : 1, 1, tandem ? 1.6 : 1)
      cloud.position.x = tandem ? .25 : 0
    },
    castIceFreeze(origin: Position, radius = 7.5, durationSec = 4.5, bossPos?: Position) {
      const targets: Position[] = isInsideAnyBuilding(origin.x, origin.y, origin.z)
        ? []
        : monsters.freezeInRadius(origin.x, origin.z, radius, durationSec, origin.y)
      const frozenCount = targets.length
      const bossFrozen = !!bossPos && Math.hypot(bossPos.x - origin.x, bossPos.z - origin.z) <= 13
      if (bossFrozen) targets.push(bossPos)
      combatSkills.triggerIceFreeze(origin, targets, durationSec)
      return { frozenCount, bossFrozen }
    },
    castHoyoungTempest(origin: Position, forwardYaw: number, durationSec = 3, targetPos?: Position) {
      hoyoung?.triggerTempestPose()
      combatSkills.triggerHoyoungTempest(origin, forwardYaw, durationSec)
      combatSkills.setTempestTarget(targetPos)
    },
    getTempestCenter: combatSkills.getTempestCenter,
    damageMonstersInRadius(px: number, py: number, pz: number, radius: number, rawAtk: number) {
      return isInsideAnyBuilding(px, py, pz) ? [] : monsters.damageInRadius(px, py, pz, radius, rawAtk)
    },
    clearCombatSkills() {
      combatSkills.clear()
      monsters.clearFreeze()
    },
    setPeacefulMode(peaceful: boolean) { companionFrame.peaceful = peaceful },
    setCompanionCombatHandler(cb?: (ev: CombatHit) => void) { combatHandler = cb },
    setCompanionBoss(b: ActiveBossInfo | null, hp: number) {
      bossTarget.hp = b ? hp : 0
      if (b) bossTarget.z = b.z
    },
    isNearWardrobe: cabinWardrobe.isNearWardrobe,
    setHoyoungMode(mode: HoyoungMode) {
      hoyoungMode = mode
      if (!rescuing && mode !== 'lounge') hoyoung?.setTravelMode(mode)
    },
    getHoyoungMode: (): HoyoungMode => hoyoungMode,
    isNearSofa: cabinLounge.isNearSofa,
    setSittingSofa(active: boolean) { sittingSofa = active },
    isNearDeskChair: cabinDesk.isNearDeskChair,
    setSittingDesk(active: boolean) { sittingDesk = active },
    triggerDeskType: cabinDesk.triggerTypePulse,
    isNearLoftBed: cabinBed.isNearLoftBed,
    setSleeping(value: boolean) {
      if (value) orbitYawOffset = orbitTargetOffset = 0
      cabinBed.setSleeping(value)
    },
    isSleeping: cabinBed.isSleeping,
    setBedBlanketOpen: cabinBed.setBlanketOpen,
    isBedBlanketOpen: cabinBed.isBlanketOpen,
    getWakePose: cabinBed.getWakePose,
    isNearHearth: cabinAppliances.isNearHearth,
    hearthDistance: cabinAppliances.hearthDistance,
    freezeHearth: cabinAppliances.freezeHearth,
    isHearthFrozen: cabinAppliances.isHearthFrozen,
    getHearthFreezeRemaining: cabinAppliances.getHearthFreezeRemaining,
    isInHearthFire: cabinAppliances.isInHearthFire,
    stokeHearth: cabinAppliances.stokeFire,
    getHearthStokeLevel: cabinAppliances.getStokeLevel,
    nearbyShopCrate: weaponShop.nearbyShopCrate,
    hitShopCrate: weaponShop.hitShopCrate,
    confiscateShopCrate: weaponShop.confiscateShopCrate,
    nearbyOutdoorPotion: townShops.nearbyOutdoorPotion,
    pilferOutdoorPotion: townShops.pilferOutdoorPotion,
    confiscateOutdoorPotions: townShops.confiscateOutdoorPotions,
    nearbyCrate(px: number, py: number, pz: number, radius = 2.8) { return mushroomClock.nearbyCrate(px, py, pz, radius) },
    hitCrate(px: number, py: number, pz: number, radius = 2.8) { return mushroomClock.hitCrate(px, py, pz, radius) },
    nearbyMonster(px: number, py: number, pz: number, radius = 3.3, contactOnly = false) {
      return isInsideAnyBuilding(px, py, pz) ? null : monsters.nearby(px, py, pz, radius, contactOnly)
    },
    huntMonster(px: number, py: number, pz: number, radius = 3.3, rawAtk = 8) {
      return isInsideAnyBuilding(px, py, pz) ? null : monsters.hunt(px, py, pz, radius, rawAtk)
    },
    provokeMonster(px: number, py: number, pz: number, radius = 3.3) {
      return isInsideAnyBuilding(px, py, pz) ? null : monsters.provoke(px, py, pz, radius)
    },
    getNearbyLadder,
    nearbyDoor(walk: Walk) {
      if (walk.path === 0 && walk.height === 1) return 0
      if (walk.path === 0 && walk.height < 0 && walk.across >= .78) return 1
      if (walk.path === 2 && walk.height <= 0 && walk.height >= -.32) return 2
      if ((walk.path === 2 || walk.path === 3) && walk.height === 1) return 3
      if (walk.path === null) {
        const fy = typeof walk.feetY === 'number' ? walk.feetY : deckHeight(walk.z) + Math.max(0, walk.height)
        return nearbyTreehouseDoor(walk.x, fy, walk.z)
      }
      return -1
    },
    EAST_JOIN: eastLink.joinU,
    WEST_JOIN: westLink.joinU,
    HENESYS_ENTRY_Z,
    HENESYS_ROPE_U,
    HENESYS_SHORT_U,
    HENESYS_STOPS,
    PARK_ENTRY_U: ringEntryU,
    PARK_EXIT_U: ringExitU,
    syncHenesysPark(walk: Walk) {
      if (walk.path !== 'henesys') {
        walk.parkSide = null
        walk.parkDist = 0
        return
      }
      if (walk.across > ringEntryU && walk.across < ringExitU) {
        const side: -1 | 1 = walk.parkSide ?? 1
        const len = parkBranchLength(side)
        const frac = MathUtils.clamp((walk.across - ringEntryU) / (ringExitU - ringEntryU), 0, 1)
        const sample = sampleParkBranch(side, frac * len)
        walk.parkSide = side
        walk.parkDist = sample.dist
        walk.across = sample.progress
      } else {
        walk.parkSide = null
        walk.parkDist = 0
      }
    },
    henesysYaw: (u: number) => -henesysLoop.pose(MathUtils.clamp(u, 0, 1))[3],
    pathYaw: (path: number) => -(path === 0 ? leftHouseWalk : villageClimbs[2].approach!).pose(0)[3],
    moveOnLadder(walk: Walk, turn: number, forward: number, distance: number, vertical: number, lookX = 0, drag = false): 'upper' | 'lower' | 'balcony' | 'exit' | 'jump' | '' {
      // 轉頭時保留世界朝向，沿路走時跟隨彎道，逐步消除視線與行進軸的偏差。
      const followPath = (yaw: number, nextYaw: number, along: number) => {
        const delta = wrapAngle(yaw - nextYaw)
        if (turn || drag) {
          walk.pan = wrapAngle(walk.pan + delta)
          return
        }
        const aim = along * forward < 0 ? Math.PI : 0
        const offset = wrapAngle(lookX + walk.pan - aim)
        walk.pan = wrapAngle(walk.pan + delta * .15 - offset * (1 - Math.exp(-distance * Math.abs(along) * .8)))
      }
      const cadence = () => 1 + .24 * Math.sin(climbPhase * 2)
      const recordClimb = (deltaY: number) => {
        if (Math.abs(deltaY) <= 1e-5) return
        climbPhase += Math.abs(deltaY) / .33 * Math.PI
        climbBias += (Math.sign(deltaY) - climbBias) * Math.min(1, distance * 3)
        climbMoved = true
      }
      if ((!vertical && forward <= 0) ||
        (walk.path !== 'westLink' && !(walk.path === 0 && walk.height < 0))) aligningLeft = null
      if (walk.path === 'eastLink' || walk.path === 'shortBridge' || walk.path === 'ropeBridge' || walk.path === 'westLink') {
        const isShort = walk.path === 'shortBridge'
        const east = walk.path === 'eastLink'
        const west = walk.path === 'westLink'
        const bridge = east ? eastLink.route : west ? westLink.route : isShort ? shortBridge : ropeBridge
        const joinU = east ? eastLink.joinU : west ? westLink.joinU : isShort ? HENESYS_SHORT_U : HENESYS_ROPE_U
        const climbIdx = east ? 2 : isShort ? 1 : 3
        const pos = bridge.pose(walk.across)
        const camYaw = -pos[3] - walk.pan - lookX
        const [tx, tz] = routeTangent(bridge, walk.across)
        const along = routeStep(forward, camYaw, tx, tz, west || east ? .18 : .5)
        if (west && walk.across <= WEST_LADDER_RANGE) {
          const [lx, lz] = unitXZ(pos, LEFT_LADDER_FOOT)
          const facing = routeDot(camYaw, lx, lz)
          if (vertical > 0 || (forward > 0 && facing > .8 && Math.abs(along) < .82)) {
            aligningLeft = 'front'
          }
          if (aligningLeft === 'front') {
            const next = Math.max(0, walk.across - distance * .72 / bridge.length)
            walk.across = next
            if (next === 0) {
              walk.path = 0
              walk.height = -1
              walk.across = LEFT_FORK
              walk.pan = wrapAngle(walk.pan + pos[3] - leftHouseWalk.pose(LEFT_FORK)[3])
            }
            return ''
          }
        }
        if (!walk.across && along < 0) {
          if (west) {
            walk.pan = wrapAngle(walk.pan + pos[3] - leftHouseWalk.pose(LEFT_FORK)[3])
            walk.path = 0
            walk.height = -1
            walk.across = LEFT_FORK
            return ''
          }
          walk.pan = wrapAngle(walk.pan + pos[3] - villageClimbs[climbIdx].pose(0)[3])
          walk.path = climbIdx
          walk.x = .95
          walk.z = .35
          walk.height = walk.across = 0
          return 'balcony'
        }
        if (walk.across === 1 && along > 0) {
          walk.pan = wrapAngle(walk.pan + pos[3] - henesysLoop.pose(joinU)[3])
          walk.path = 'henesys'
          walk.across = joinU
          const [jx, , jz] = henesysLoop.pose(joinU)
          walk.x = jx
          walk.z = jz
          walk.feetY = walk.fallStartY = sampleHenesysWalkY(jx, jz)
          walk.eyeOffset = HENESYS_EYE_HEIGHT
          walk.height = Math.max(0, walk.feetY + 1.73)
          walk.vx = walk.vz = 0
          return ''
        }
        const next = MathUtils.clamp(walk.across + along * distance * .65 / bridge.length, 0, 1)
        if (next !== walk.across) followPath(pos[3], bridge.pose(next)[3], along)
        walk.across = next
        walk.vx = walk.vz = 0
        return ''
      }
      if (walk.path === 'henesys') {
        if (!forward) return ''
        if (walk.parkSide !== null) {
          const side = walk.parkSide
          const b = sampleParkBranch(side, walk.parkDist)
          const camYaw = -b.poseYaw - walk.pan - lookX
          let along = routeStep(forward, camYaw, b.tx, b.tz, .35)
          const front = b.dist < b.length / 2
          const gate = front ? parkFront : parkBack
          const inward = front ? 1 : -1
          const gap = front ? b.dist : b.length - b.dist
          // 門口可沿切線走往另一半圈。先走到兩線交點，保留轉頭方向再分流。
          const outDot = routeDot(camYaw, Math.sin(gate), Math.cos(gate))
          const otherSideDot = -side * inward * routeDot(camYaw, Math.cos(gate), -Math.sin(gate))
          const switchSide = gap <= .85 && forward > 0 && otherSideDot > .35 && otherSideDot >= outDot
          if (switchSide) along = -inward
          else if (gap <= .85 && forward > 0 && -otherSideDot > .35 && -otherSideDot >= Math.abs(outDot)) along = inward
          if (!along) return ''
          const dist = b.dist + along * distance * .78
          if (dist > 0 && dist < b.length) {
            const next = sampleParkBranch(side, dist)
            if (switchSide) walk.pan = wrapAngle(walk.pan + b.poseYaw - next.poseYaw)
            else followPath(b.poseYaw, next.poseYaw, along)
            walk.parkDist = next.dist
            walk.across = next.progress
          } else {
            const overflow = Math.max(.001, front ? -dist : dist - b.length)
            if (switchSide) {
              const other = side === 1 ? -1 : 1
              const next = sampleParkBranch(other, front ? overflow : parkBranchLength(other) - overflow)
              walk.parkSide = other
              walk.parkDist = next.dist
              walk.across = next.progress
              walk.pan = wrapAngle(walk.pan + b.poseYaw - next.poseYaw)
            } else {
              const u = front ? ringEntryU : ringExitU
              walk.parkSide = null
              walk.parkDist = 0
              walk.across = u - inward * overflow / henesysMetersPerU(u)
              followPath(b.poseYaw, henesysLoop.pose(walk.across)[3], along)
            }
          }
          return ''
        }
        const pos = henesysLoop.pose(walk.across)
        const camYaw = -pos[3] - walk.pan - lookX
        const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw)
        const [tx, tz] = routeTangent(henesysLoop, walk.across)
        const roadDot = fx * tx + fz * tz
        const metersPerU = henesysMetersPerU(walk.across)
        // 東木階與右短梯只相隔約一公尺，依視線對準度為主、距離為輔選出最契合的岔路。
        let chosen: typeof connectors[number] | undefined
        let bestScore = -Infinity
        for (const connector of connectors) {
          const [, joinU, [bx, bz]] = connector
          const gap = Math.abs(walk.across - joinU) * metersPerU
          const bridgeDot = fx * (-bx) + fz * (-bz)
          const score = bridgeDot - gap * .14
          if (forward > 0 && gap <= .85 && bridgeDot >= .70 && bridgeDot > Math.abs(roadDot) + .08 && score > bestScore) {
            chosen = connector
            bestScore = score
          }
        }
        const step = distance * .78 / metersPerU
        if (chosen) {
          const [key, joinU, , bridge] = chosen
          const diff = joinU - walk.across
          if (Math.abs(diff) > step) {
            walk.across += Math.sign(diff) * step
            walk.pan = wrapAngle(walk.pan + pos[3] - henesysLoop.pose(walk.across)[3])
          } else {
            walk.path = key
            walk.across = Math.max(0, 1 - distance * .65 / bridge.length)
            walk.pan = wrapAngle(walk.pan + pos[3] - bridge.pose(walk.across)[3])
            walk.height = walk.vx = walk.vz = 0
          }
          return ''
        }
        const along = routeStep(forward, camYaw, tx, tz, .5)
        if (!along) return ''
        if ((!walk.across && along < 0) || (walk.across === 1 && along > 0)) return 'exit'
        const next = MathUtils.clamp(walk.across + along * step, 0, 1)
        const front = walk.across <= ringEntryU && next > ringEntryU
        if (front || (walk.across >= ringExitU && next < ringExitU)) {
          const gate = front ? parkFront : parkBack
          const rightDot = fx * Math.cos(gate) - fz * Math.sin(gate)
          // 同一半圈從另一端看左右相反；視線居中時預設往右。
          const right = rightDot >= -.105
          const side = front === right ? 1 : -1
          const remain = Math.abs(next - (front ? ringEntryU : ringExitU)) * metersPerU
          const branch = sampleParkBranch(side, front ? remain : parkBranchLength(side) - remain)
          walk.parkSide = side
          walk.parkDist = branch.dist
          walk.across = branch.progress
          walk.pan = wrapAngle(walk.pan + pos[3] - branch.poseYaw)
        } else {
          followPath(pos[3], henesysLoop.pose(next)[3], along)
          walk.across = next
        }
        return ''
      }
      if (typeof walk.path === 'number') {
        const ladder = walk.path === 0 && walk.frontClimb ? leftFrontClimb : villageClimbs[walk.path]
        let footDir = 0, camYaw2 = 0, camYaw4 = 0, canClimbDownBalcony = false
        // 1. 左橋頭步行至石榴紅樹屋陽台；面向走道前進不吸梯，按爬上或轉頭對準左樹屋梯按前進才對齊攀爬。
        if (walk.path === 0 && walk.height < 0) {
          const nearLeft = walk.across >= LEFT_LADDER_MIN && walk.across <= LEFT_LADDER_MAX
          const pos = leftHouseWalk.pose(walk.across)
          const camYaw = -pos[3] - walk.pan - lookX
          const [tx, tz] = routeTangent(leftHouseWalk, walk.across)
          const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw)
          const aim = (target: readonly number[]) => {
            const [ux, uz] = unitXZ(pos, target)
            return fx * ux + fz * uz
          }
          const alongDot = forward * routeDot(camYaw, tx, tz)
          const toVillage = forward * routeDot(camYaw, wx, wz)
          const fork = Math.abs(walk.across - LEFT_FORK) < .106
          const front = walk.across > (LEFT_LADDER_STOP + LEFT_FORK) / 2
          const aimedAtRungs = Math.max(aim(LEFT_LADDER_MID), aim(LEFT_LADDER_FOOT),
            front ? -1 : aim(LEFT_LADDER_TOP))
          // A straight step along either path wins over automatic climbing.
          const autoUp = forward > 0 && aimedAtRungs > .78 &&
            Math.abs(alongDot) < .88 && (!fork || toVillage < .68)
          if (nearLeft && !aligningLeft && (vertical > 0 || autoUp)) aligningLeft = front ? 'front' : 'back'
          if (!aligningLeft && !vertical && fork && toVillage > .52 &&
            (toVillage > Math.abs(alongDot) || Math.abs(alongDot) < .35)) {
            const diff = LEFT_FORK - walk.across
            const step = distance * .68 / leftHouseWalk.length
            if (Math.abs(diff) > step) {
              walk.across += Math.sign(diff) * step
              walk.pan = wrapAngle(walk.pan + pos[3] - leftHouseWalk.pose(walk.across)[3])
            } else {
              walk.path = 'westLink'
              walk.height = walk.across = 0
              walk.pan = wrapAngle(walk.pan + pos[3] - westLink.route.pose(0)[3])
            }
            return ''
          }
          if (nearLeft && aligningLeft) {
            walk.frontClimb = aligningLeft === 'front'
            const climbRoute = walk.frontClimb ? leftFrontClimb : villageClimbs[0]
            const diff = (walk.frontClimb ? LEFT_FORK : LEFT_LADDER_STOP) - walk.across
            const step = distance * .68 / leftHouseWalk.length
            if (Math.abs(diff) > step) {
              walk.across += Math.sign(diff) * step
              walk.pan = wrapAngle(walk.pan + pos[3] - leftHouseWalk.pose(walk.across)[3])
              return ''
            }
            const next = Math.min(1, distance * .45 * cadence() / climbRoute.length)
            recordClimb(climbRoute.pose(next)[1] - climbRoute.pose(0)[1])
            walk.pan = wrapAngle(walk.pan + pos[3] - climbRoute.pose(0)[3])
            walk.across = 0
            walk.height = next
            aligningLeft = null
            return ''
          }
          const along = routeStep(forward, camYaw, tx, tz, .15)
          if (!walk.across && along < 0) return 'exit'
          const next = MathUtils.clamp(walk.across + along * distance * .68 / leftHouseWalk.length, 0, 1)
          if (next !== walk.across) walk.pan = wrapAngle(walk.pan + pos[3] - leftHouseWalk.pose(next)[3])
          walk.across = next
          return ''
        }
        // 2. 左樹屋上層陽台 <-> 高空圓木梯腳，依朝向沿陽台走或上下梯。
        if ((walk.path === 0 && walk.height === 1) || (walk.path === 4 && !walk.height)) {
          const u = walk.path === 4 ? 1 : walk.across
          const [tx, tz] = routeTangent(leftBalcony, u)
          const camYaw = -leftBalcony.pose(u)[3] - walk.pan - lookX
          const dir = routeStep(forward, camYaw, tx, tz, .2)
          if (walk.path === 4) {
            footDir = dir
            camYaw4 = camYaw
          }
          if (!vertical) {
            if (walk.path === 4 && dir < -.25) {
              walk.path = 0
              walk.height = 1
              walk.across = 1
            }
            if (walk.path === 0 && (walk.across > 0 || dir > 0)) {
              const prevYaw = leftBalcony.pose(walk.across)[3]
              const next = MathUtils.clamp(walk.across + dir * distance * .55 / leftBalcony.length, 0, 1)
              if (next !== walk.across) followPath(prevYaw, leftBalcony.pose(next)[3], dir)
              walk.across = next
              if (walk.across === 1) {
                walk.path = 4
                walk.height = 0
                walk.across = 0
                return 'balcony'
              }
              if (!walk.across && dir < 0) return 'balcony'
              return ''
            }
            if (walk.path === 0 && !walk.across && forward < 0 && (dir <= 0 || Math.abs(dir) < .25)) {
              canClimbDownBalcony = true
            }
          }
        }
        // 3. 高空圓木道全長自由漫步（支援拖曳「看哪走哪」投影），回到梯口按爬下或垂直／面向梯側按後退先平滑對齊再下梯。
        if (walk.path === 4 && walk.height === 1) {
          const camYaw = -walk.pan - lookX
          // Only a deliberate forward step can leave the 1.26-wide deck.
          if (forward > 0 && turn === 0 && !vertical && Math.abs(Math.cos(camYaw)) > .707) {
            walk.logOffset -= Math.cos(camYaw) * distance * .48
            walk.across = MathUtils.clamp(walk.across - Math.sin(camYaw) * distance * .48, -5.175, 7.8)
            if (Math.abs(walk.logOffset) >= .63) {
              walk.logOffset = Math.sign(walk.logOffset) * .63
              return 'jump'
            }
            return ''
          }
          walk.logOffset = Math.sign(walk.logOffset) * Math.max(0, Math.abs(walk.logOffset) - distance * .6)
          const stepX = routeStep(forward, camYaw, 1, 0, .45)
          const wantDown = vertical < 0 || (!vertical && forward < 0
            && (Math.abs(stepX) < .25 || routeDot(camYaw, 0, 1) > .45))
          if (wantDown && Math.abs(walk.across) <= .6) {
            const step = distance * .75
            if (Math.abs(walk.across) > step) {
              walk.across -= Math.sign(walk.across) * step
              return ''
            }
            const next = Math.max(0, 1 - distance * .45 * cadence() / ladder.length)
            recordClimb(ladder.pose(next)[1] - ladder.pose(1)[1])
            walk.across = 0
            walk.height = next
            return ''
          }
          walk.across = MathUtils.clamp(walk.across + stepX * distance * .75, -5.175, 7.8)
          return ''
        }
        // 4. 右上紅屋陽台（空中木梯頂 <-> 長繩梯頂），在梯口朝外後退可下梯。
        if (walk.height === 1 && !vertical && (walk.path === 2 || walk.path === 3)) {
          const u = walk.path === 3 ? 1 : walk.across
          const [tx, tz] = routeTangent(upperBalcony, u)
          const dir = routeStep(forward, -upperBalcony.pose(u)[3] - walk.pan - lookX, tx, tz, .20)
          if (walk.path === 3 && dir < 0) {
            walk.path = 2
            walk.across = 1
          }
          if (walk.path === 2 && (walk.across > 0 || dir > 0)) {
            const prevYaw = upperBalcony.pose(walk.across)[3]
            const next = MathUtils.clamp(walk.across + dir * distance * .55 / upperBalcony.length, 0, 1)
            if (next !== walk.across) walk.pan = wrapAngle(walk.pan + prevYaw - upperBalcony.pose(next)[3])
            walk.across = next
            if (walk.across === 1) {
              walk.path = 3
              walk.across = 0
              return 'balcony'
            }
            if (!walk.across && dir < 0) return 'balcony'
            return ''
          }
          if (forward < 0 && (
            (walk.path === 2 && !walk.across && (dir <= 0 || Math.abs(dir) < .25))
            || (walk.path === 3 && (dir >= 0 || Math.abs(dir) < .25))
          )) {
            canClimbDownBalcony = true
          }
        }
        // 5. 右樹屋引道（主吊橋 <-> skyFoot），在梯腳對準右短梯按後退可下梯。
        if (walk.path === 2 && (walk.height < 0 || !walk.height)) {
          const approach = villageClimbs[2].approach!
          const u = 1 + walk.height
          const [tx, tz] = routeTangent(approach, u)
          const camYaw = -approach.pose(u)[3] - walk.pan - lookX
          const along = routeStep(forward, camYaw, tx, tz, .45)
          if (!vertical && walk.height >= -.075 && forward > 0 &&
              routeDot(camYaw, ...eastLink.dir) > .76) {
            if (walk.height < 0) {
              const next = Math.min(0, walk.height + distance * .68 / approach.length)
              walk.pan = wrapAngle(walk.pan + approach.pose(u)[3] - approach.pose(1 + next)[3])
              walk.height = next
            } else {
              walk.pan = wrapAngle(walk.pan + approach.pose(1)[3] - eastLink.route.pose(0)[3])
              walk.path = 'eastLink'
              walk.across = 0
            }
            return ''
          }
          footDir = along
          camYaw2 = camYaw
          const wantDownShort = !walk.height && (vertical < 0 || (!vertical && forward < 0
            && routeDot(camYaw, SKY_SHORT_DIR[0], SKY_SHORT_DIR[1]) > .5 && footDir > -.55))
          if (wantDownShort) {
            const shortLadder = villageClimbs[1]
            const next = Math.max(0, 1 - distance * .45 * cadence() / shortLadder.length)
            recordClimb(shortLadder.pose(next)[1] - shortLadder.pose(1)[1])
            walk.path = 1
            walk.height = next
            return ''
          }
          if (walk.height < 0 || (!vertical && along < -.25)) {
            if (walk.height === -1 && along < 0) return 'exit'
            const next = MathUtils.clamp(walk.height + along * distance * .68 / approach.length, -1, 0)
            const arrived = walk.height < 0 && next === 0
            if (next !== walk.height && (turn || drag || u < approach.progressOf(3))) {
              walk.pan = wrapAngle(walk.pan + approach.pose(u)[3] - approach.pose(1 + next)[3])
            }
            walk.height = next
            return arrived ? 'balcony' : ''
          }
        }
        // 梯底面向南側灰石支橋按前進即步上支橋。
        if ((walk.path === 1 || walk.path === 3) && !walk.height && !vertical && forward > 0) {
          const isShort = walk.path === 1
          const bridge = isShort ? shortBridge : ropeBridge
          const basePose = ladder.pose(0)
          const camYaw = -basePose[3] - walk.pan - lookX
          const [bx, bz] = routeTangent(bridge, 0)
          if (Math.cos(lookX + walk.pan) <= .25 && routeDot(camYaw, bx, bz) > .5) {
            const next = Math.min(1, distance * .65 / bridge.length)
            walk.pan = wrapAngle(walk.pan + basePose[3] - bridge.pose(next)[3])
            walk.path = isShort ? 'shortBridge' : 'ropeBridge'
            walk.across = next
            walk.height = 0
            return ''
          }
        }
        // 6. 一般梯身攀爬：中段支援方向鍵上下折返；梯底對準梯子允許前進上梯，陽台盡頭允許後退下梯。
        const inMid = walk.height > 0 && walk.height < 1
        const canClimbForward = !walk.height && (
          ((walk.path === 1 || walk.path === 3) && Math.cos(lookX + walk.pan) > .25)
          || (walk.path === 2 && footDir >= -.25 && (footDir > .25 || routeDot(camYaw2, SKY_LADDER_DIR[0], SKY_LADDER_DIR[1]) > .35))
          || (walk.path === 4 && footDir >= -.25 && (Math.cos(lookX + walk.pan) > .25 || routeDot(camYaw4, HIGH_LOG_LADDER_DIR[0], HIGH_LOG_LADDER_DIR[1]) > .35))
        )
        const along = vertical || (inMid ? forward : canClimbForward && forward > 0 ? forward : canClimbDownBalcony && forward < 0 ? forward : 0)
        if (!along) return ''
        const prev = walk.height
        const next = MathUtils.clamp(prev + along * distance * .45 * cadence() / ladder.length, 0, 1)
        recordClimb(ladder.pose(next)[1] - ladder.pose(prev)[1])
        walk.height = next
        if (!next && along < 0) {
          if (walk.path === 0) {
            walk.height = -1
            walk.across = walk.frontClimb ? LEFT_FORK : LEFT_LADDER_STOP
            walk.pan = wrapAngle(walk.pan + ladder.pose(0)[3] - leftHouseWalk.pose(walk.across)[3])
          }
          return 'balcony'
        }
        if (next === 1 && along > 0) {
          if (walk.path === 1) {
            walk.path = 2
            walk.height = 0
          }
          return 'balcony'
        }
        return ''
      }
      // 雙層林間步道：右梯 (across=0) 連主路，左梯 (across=-5) 連通上下層成環。
      const landing = walk.height === upper || walk.height === lower
      let climbDir = 0
      if (landing) {
        const top = walk.height === upper
        const level = top ? 'upper' : 'lower'
        const nearRight = walk.across >= -.8
        const nearLeft = walk.across <= -4.2
        const [tx, tz] = top ? canopyDir : lowerDir
        const bridgeYaw = (a: number) => 1.7 + ((top ? LEFT_TOP_YAW : LEFT_LOW_YAW) - 1.7) * MathUtils.smoothstep(-a, 2.5, 5)
        const camYaw = bridgeYaw(walk.across) - walk.pan - walk.sway * .04 - lookX
        const along = routeStep(forward, camYaw, tx, tz, .45)
        const facingGap = routeDot(camYaw, 0, 1) > .45 && Math.abs(routeDot(camYaw, tx, tz)) < .65
        const atBlockedEnd = (walk.across === 0 && along >= 0) || (walk.across === -5 && along <= 0)
        const wantClimb = top
          ? vertical < 0 || (!vertical && forward < 0 && (facingGap || atBlockedEnd || (walk.across === -5 && routeDot(camYaw, 0, 1) > .45)))
          : vertical > 0 || (!vertical && forward > 0 && (facingGap || atBlockedEnd))
        if ((nearRight || nearLeft) && wantClimb) {
          const targetAcross = nearRight ? 0 : -5
          const diff = targetAcross - walk.across
          const step = distance * .85
          if (Math.abs(diff) > step) {
            walk.across += Math.sign(diff) * step
            return level
          }
          walk.across = targetAcross
          climbDir = top ? -1 : 1
        } else {
          const next = MathUtils.clamp(walk.across + along * distance * .75, -5, 0)
          const arrived = (walk.across > -5 && next === -5) || (walk.across < 0 && next === 0)
          if (next !== walk.across) walk.pan = wrapAngle(walk.pan + bridgeYaw(next) - bridgeYaw(walk.across))
          walk.across = next
          return arrived ? 'balcony' : level
        }
      }
      const atRightMouth = !walk.across && !walk.height
      const atLeftDeck = walk.across === -5 && !landing && Math.abs(walk.height - LEFT_DECK_H) < 1e-4
      const camYaw = (walk.across === -5 ? .1655 : 0) - walk.pan - walk.sway * .04 - lookX
      if (atRightMouth || atLeftDeck) {
        // 右梯往 -X 回支平台，左梯往 +X 回主路。後退只下梯。
        const exitDot = routeDot(camYaw, atLeftDeck ? 1 : -1, 0)
        if (!vertical && forward > 0 && exitDot > .55) return 'exit'
      }
      const climb = landing ? climbDir : vertical || forward
      const prev = walk.height
      const next = prev + climb * distance * .45 * cadence()
      if (!walk.across && prev && next * prev <= 0) {
        walk.height = 0
        return 'balcony'
      }
      if (walk.across === -5 && Math.abs(prev - LEFT_DECK_H) >= 1e-4 && (prev - LEFT_DECK_H) * (next - LEFT_DECK_H) <= 0) {
        walk.height = LEFT_DECK_H
        return 'balcony'
      }
      const clamped = MathUtils.clamp(next, lower, upper)
      recordClimb(clamped - prev)
      walk.height = clamped
      return walk.height === upper ? 'upper' : walk.height === lower ? 'lower' : ''
    },
    resize(w: number, h: number) {
      applyResize(w, h)
    },
    palette(dark: boolean) {
      applyPalette(dark)
    },
    draw(t:number,x:number,y:number,exploring:boolean,walk:Walk,weather:Weather,paused:boolean,backdrop:Backdrop='forest', drownProgress = 0, frameMs = 0, scrollProgress = 0) {
      const slowFps = sampleFrame(frameMs, exploring, paused)
      const announce = notify(frameMs, slowFps > 0, paused)
      if (slowFps) reduceLoad(slowFps, announce)
      const southView = !exploring && backdrop === 'henesys'
      const usingScope = exploring && typeof walk.telescopeFov === 'number' && walk.telescopeFov > 0
      valley.visible = usingScope || southView || (exploring && walk.z > -99)
      homeCabin.visible = usingScope || (exploring && walk.z > -99)
      // 非漫遊取消擋在鏡頭與主景之間的白霧片：魔法森林只留最遠 z=-19.2 襯景，弓箭手村全關巨幅橫切霧片。
      layers[1].visible = exploring && !usingScope
      layers[2].visible = false
      if (!exploring) {
        const pose = computeBackdropCameraPose(southView, camera.aspect, x, y, t, scrollProgress)
        camera.position.set(...pose.position)
        camera.lookAt(...pose.target)
      } else if (usingScope) {
        // 由二樓望遠鏡切換至樹冠上方的星象視點，俯仰與方位完全由望遠鏡控制。
        camera.position.set(MAGIC_LIBRARY_TELESCOPE_VIEW.x, MAGIC_LIBRARY_TELESCOPE_VIEW.y, MAGIC_LIBRARY_TELESCOPE_VIEW.z)
        camera.rotation.set(0, 0, 0, 'YXZ')
      } else if (walk.path === null || walk.path === 'henesys') {
        // 開放世界統一 3D 自由座標（涵蓋魔法森林、聖小熊小屋與弓箭手村全區，0° 朝向誤差無縫銜接）
        const feetY = typeof walk.feetY === 'number' ? walk.feetY : deckHeight(walk.z) + Math.max(0, walk.height)
        const eyeOff = typeof walk.eyeOffset === 'number' && walk.eyeOffset > 0 ? walk.eyeOffset : 1.4
        const inHenesysFree = walk.path === 'henesys' || (walk.z > 2.2 && Math.hypot(walk.x, walk.z - 5.55) > 3.55)
        const basePitch = inHenesysFree ? -.12 : (-.28 + MathUtils.smoothstep(walk.z, -10, -7) * .14)
        camera.position.set(walk.x, feetY + eyeOff + (walk.airborne ? 0 : walk.bob), walk.z)
        camera.rotation.set(basePitch, -walk.sway * .04, -walk.sway * .011, 'YXZ')
      } else if (walk.path === 'eastLink' || walk.path === 'shortBridge' || walk.path === 'ropeBridge' || walk.path === 'westLink') {
        const [cx, cy, cz, yaw, pitch] = (walk.path === 'eastLink' ? eastLink.route : walk.path === 'westLink' ? westLink.route : walk.path === 'shortBridge' ? shortBridge : ropeBridge).pose(walk.across)
        camera.position.set(cx, cy, cz)
        camera.rotation.set(pitch, -yaw - walk.pan, 0, 'YXZ')
      } else if (walk.path === 'bridge') {
        const top = walk.height >= 0
        const endYaw = top ? LEFT_TOP_YAW : LEFT_LOW_YAW
        const point = top ? canopyPoint : lowerPoint
        const [cx,cy,cz] = point(top ? .8+(walk.across/5)*(.8-LEFT_TOP_T) : .76+(walk.across/5)*(.76-LEFT_LOW_T))
        if (walk.across === -5) {
          // 左端繩梯直連上下層；上下各留滑入區間避免擦柱與橫檔，轉向拆為上下兩段以免跨過 height = 0 跳動。
          const topLand = MathUtils.smoothstep(walk.height,upper-.85,upper)
          const botLand = 1-MathUtils.smoothstep(walk.height,lower,lower+.9)
          const frac = MathUtils.clamp((walk.height-lower)/(upper-lower),0,1)
          const [tx,ty,tz] = canopyPoint(LEFT_TOP_T), [bx,by,bz] = lowerPoint(LEFT_LOW_T)
          const floor = MathUtils.lerp(by,ty,frac)
          const px = MathUtils.lerp(MathUtils.lerp(tx - canopyDir[1] * 1.1,bx,botLand),tx,topLand)
          const pz = MathUtils.lerp(MathUtils.lerp(tz + canopyDir[0] * 1.1,bz+.34,botLand),tz,topLand)
          const topTurn = MathUtils.smoothstep(walk.height,upper-1.25,upper)
          const botTurn = 1-MathUtils.smoothstep(walk.height,lower,lower+1.05)
          const deckPitch = 1 - MathUtils.smoothstep(Math.abs(walk.height - LEFT_DECK_H), 0, .55)
          const pitch = MathUtils.lerp(MathUtils.lerp(MathUtils.lerp(.28,-.22,botTurn),-.35,topTurn), -.05, deckPitch)
          const yaw = MathUtils.lerp(MathUtils.lerp(.1655,LEFT_LOW_YAW,botTurn),LEFT_TOP_YAW,topTurn)
          camera.position.set(px,floor+1.15,pz)
          camera.rotation.set(pitch,yaw-walk.pan-walk.sway*.04,-walk.sway*.011,'YXZ')
        } else {
          // 上梯高過梯口立柱頂端再滑入橋面，避免轉身擦柱。
          const landing = top ? MathUtils.smoothstep(walk.height,upper-.75,upper)
            : 1-MathUtils.smoothstep(walk.height,lower,lower+.8)
          const floor = walk.across === 0 ? .3+walk.height : cy
          // 由平台鏡頭逐步靠上梯子。轉身比移位早開始，移位太早會穿過橋板。
          const mount = MathUtils.smoothstep(Math.abs(walk.height),0,.7)
          const turn = top ? MathUtils.smoothstep(walk.height,upper-1.25,upper)
            : 1-MathUtils.smoothstep(walk.height,lower,lower+1.25)
          camera.position.set(MathUtils.lerp(MathUtils.lerp(3.32,CANOPY_R[0] - canopyDir[1] * 1.06,mount),cx,landing),
            MathUtils.lerp(.3+1.4,floor+MathUtils.lerp(1.4,1.15,mount),MathUtils.smoothstep(Math.abs(walk.height),0,1.35)),
            MathUtils.lerp(MathUtils.lerp(-10.15,CANOPY_R[2] + canopyDir[0] * 1.06,mount),cz+(top ? 0 : .34),landing))
          const lookout = MathUtils.smoothstep(-walk.across,2.5,5)
          const endPitch = top ? -.24-.11*lookout : -.24+.02*lookout
          camera.rotation.set(MathUtils.lerp(-.28,MathUtils.lerp(.38,endPitch,turn),mount),(1.7+(endYaw-1.7)*lookout)*turn-walk.pan-walk.sway*.04,-walk.sway*.011,'YXZ')
        }
      } else if (walk.path === 4 && walk.height === 1) {
        // 高空圓木道漫步：沿波浪平滑曲線移動，拖曳環視可 360 度俯瞰森林與專屬小屋。
        const wx = -2.025 + walk.across
        camera.position.set(wx, highLogEye(wx), -1.15 + walk.logOffset)
        camera.rotation.set(-.2, -walk.pan, 0, 'YXZ')
      } else if (walk.path === 0 && walk.height < 0) {
        const [cx,cy,cz,yaw,pitch] = leftHouseWalk.pose(walk.across)
        camera.position.set(cx,cy,cz)
        camera.rotation.set(pitch,-yaw-walk.pan,0,'YXZ')
      } else {
        const ladder = villageClimbs[walk.path]
        const [cx,cy,cz,yaw,pitch] = walk.across > 0
          ? (walk.path === 0 ? leftBalcony : upperBalcony).pose(walk.across)
          : walk.path === 0 && walk.frontClimb ? leftFrontClimb.pose(walk.height)
          : walk.height < 0 && ladder.approach ? ladder.approach.pose(1+walk.height) : ladder.pose(walk.height)
        camera.position.set(cx,cy,cz)
        camera.rotation.set(pitch-.14*MathUtils.smoothstep(-walk.height,0,.1),-yaw-walk.pan,0,'YXZ')
      }
      const stepDt = Math.min(.08, Math.max(0, t - lastTime))
      // First align on the porch, then pass straight through the open door; 開放世界走近門前亦自動平滑推開門扇迎客。
      for (const [i, door] of village.doors.entries()) {
        const trackU = exploring && walk.room === i ? walk.entry : 0
        const doorX = door.x + Math.sin(door.angle) * door.scale * 1.28
        const doorZ = door.z + Math.cos(door.angle) * door.scale * 1.28
        const nearOpen = exploring && walk.path === null && Math.abs((walk.feetY ?? -1.73) - door.y) < 1.2
          && (Math.hypot(walk.x - doorX, walk.z - doorZ) <= 1.65 || Math.hypot(walk.x - door.x, walk.z - door.z) <= door.scale * 1.25)
        const targetOpen = trackU > 0 ? MathUtils.smoothstep(trackU, 0, .4) : (nearOpen ? 1 : 0)
        nearDoorOpen[i] = paused ? targetOpen : nearDoorOpen[i] + (targetOpen - nearDoorOpen[i]) * (1 - Math.exp(-8 * (stepDt || 0.016)))
        door.hinge.rotation.y = -1.53 * nearDoorOpen[i]
        const u = trackU
        if (!u) continue
        const align = MathUtils.smoothstep(u, 0, .44)
        const enter = MathUtils.smoothstep(u, .44, 1)
        const radius = door.scale * (1.78 - enter * 1.44)
        const pos = camera.position
        const start = Math.atan2(pos.x - door.x, pos.z - door.z)
        const angle = start + wrapAngle(door.angle - start) * align
        const r = MathUtils.lerp(Math.hypot(pos.x - door.x, pos.z - door.z), radius, align)
        pos.set(door.x + r * Math.sin(angle), MathUtils.lerp(pos.y, door.y + door.scale * 1.12, align), door.z + r * Math.cos(angle))
        camera.rotation.y += wrapAngle(door.angle - camera.rotation.y) * align
        camera.rotation.x = MathUtils.lerp(camera.rotation.x, -.24, align)
      }
      // 日夜由 palette 決定。自動天氣只用本地時間調整白天光線與冬季降雪。
      const auto = weather === 'auto'
      const hour = auto ? syncClockHour() : 12
      // 以世界座標控制光線，沿原路折返時也會逐漸走出暮色。
      const sunset = weather === 'sunset' || (auto && !night && hour >= 17 && hour < 18.5)
      const sunny = weather === 'sunny' || (auto && !night && hour >= 15 && hour < 17)
      const sunDir = sunset ? SUNSET_DIR : sunny ? AFTERNOON_DIR : SUN_DIR
      const dusk = MathUtils.smoothstep(-camera.position.z, 4, 62)
      // BOSS 附近天光熄滅、濃霧收攏，只剩牠的光隨心跳照在棧道上。
      const boss = portal.dread(camera.position.z)
      const dread = exploring ? boss.level : 0
      // 網頁背景與漫遊共用 20 分鐘長週期（88–94% 維持晴朗／星夜）：前 5 分鐘保證好天氣、第 5 分鐘偶發約 45 秒短陣雨、僅冬季（12–2 月）第 14 分鐘偶飄約 50 秒輕雪；取消自動暴風雪以免干擾視野（手動選單仍可自由切換）。
      const cycle = t % 1200
      const calm = auto && !exploring
      const rainTarget = auto ? MathUtils.smoothstep(cycle, 304, 314) * (1 - MathUtils.smoothstep(cycle, 348, 358)) : Number(weather === 'rain')
      const snowTarget = auto ? (clockWinter ? MathUtils.smoothstep(cycle, 840, 852) * (1 - MathUtils.smoothstep(cycle, 892, 904)) : 0) : Number(weather === 'snow' || weather === 'blizzard')
      const stormTarget = auto ? 0 : Number(weather === 'blizzard')
      const cloudsTarget = auto ? MathUtils.smoothstep(cycle, 294, 306) * (1 - MathUtils.smoothstep(cycle, 355, 368)) : Number(weather === 'rain')
      // 線性漸變才會真正歸零。雨雪共用粒子，要等一方停了另一方才開始，所以各用一半時間。
      // 暫停時時間不前進，直接套用選定的天氣。
      const change = paused ? Infinity : (t-lastTime)/1.5
      const approach = (value:number,target:number,limit:number) => value+MathUtils.clamp(target-value,-limit,limit)
      rain = approach(rain,!paused && snow > 0 ? 0 : rainTarget,change*2)
      snow = approach(snow,!paused && rain > 0 ? 0 : snowTarget,change*2)
      storm = approach(storm,stormTarget,change)
      clouds = approach(clouds,cloudsTarget,change)
      // 白天下雪要有滿天雲；越入夜色越回到原本的淡雲，夜景不變。
      const gloom = night ? 1 : dusk
      const cover = MathUtils.lerp(.8,.42,gloom)
      const overcast = Math.max(clouds,cover*snow+(1-cover)*storm)
      const gust = storm*(9.25+2.6*Math.sin(t*1.15)+1.15*Math.sin(t*2.7+1.1))
      windOffset += (t-lastTime)*gust
      lastTime = t
      const uniforms = precipitation.uniforms
      uniforms.time.value = t
      const intensity = calm ? .45 : 1-.75*dread
      uniforms.rain.value = rain*intensity
      uniforms.snow.value = snow*intensity
      uniforms.storm.value = storm
      uniforms.wind.value = windOffset
      uniforms.gust.value = gust
      uniforms.shelter.value = homeCabin.visible ? 1 : 0
      weatherField.visible = rain+snow > 0
      const narrow = typeof innerWidth === 'number' && innerWidth < 768
      uniforms.box.value = rain > 0 ? 14 : narrow ? 5.2 : 7.2
      const count = density * (narrow ? 3600 : 4800)*(.5+.5*Math.max(storm,rain))
      uniforms.count.value = count
      drops.setDrawRange(0,Math.ceil(count))
      if (paused || rainTarget < .5 || rain < .55) {
        nextStrike = 0
        strikeTime = -10
      } else if (!nextStrike) nextStrike = t + 2.5
      else if (t >= nextStrike) {
        strikeTime = t
        nextStrike = t + 12 + Math.random() * 17
        onThunder?.()
      }
      const flash = Math.exp(-5 * (t - strikeTime))
      sky.uniforms.lightning.value = flash
      sky.uniforms.overcast.value = overcast
      sky.uniforms.snow.value = snow
      if (!usingScope && dread > 0) camera.rotateX(dread*.22)
      const onShaft = exploring && (
        (typeof walk.path === 'number' && !walk.across && walk.height > 0 && walk.height < 1)
        || (walk.path === 'bridge' && walk.height !== upper && walk.height !== lower && !(walk.across === 0 && !walk.height) && !(walk.across === -5 && Math.abs(walk.height - LEFT_DECK_H) < 1e-4))
      )
      if (paused || !onShaft) {
        climbBlend = 0
        climbMoved = false
      } else {
        climbBlend += ((climbMoved ? 1 : 0) - climbBlend) * Math.min(1, stepDt * 9)
        climbMoved = false
        const edgeFade = typeof walk.path === 'number'
          ? MathUtils.smoothstep(Math.min(walk.height, 1 - walk.height), 0, .09)
          : MathUtils.smoothstep(Math.min(upper - walk.height, walk.height - lower), 0, .38)
            * (walk.across === 0 ? MathUtils.smoothstep(Math.abs(walk.height), 0, .32)
              : walk.across === -5 ? MathUtils.smoothstep(Math.abs(walk.height - LEFT_DECK_H), 0, .28) : 1)
        const w = climbBlend * edgeFade
        if (w > .001) {
          const swing = Math.sin(climbPhase), pull = Math.sin(climbPhase * 2), nod = Math.cos(climbPhase * 2)
          const ry = camera.rotation.y, fx = -Math.sin(ry), fz = -Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry)
          camera.position.x += rx * swing * .036 * w + fx * (nod - 1) * .018 * w
          camera.position.z += rz * swing * .036 * w + fz * (nod - 1) * .018 * w
          camera.position.y += pull * .026 * w
          camera.rotation.z += swing * .028 * w
          const down = Math.max(0, -climbBias), up = Math.max(0, climbBias)
          camera.rotation.x = MathUtils.lerp(camera.rotation.x, -.34, down * w * .85) + up * .14 * w + nod * .028 * w
        }
      }
      const curDeckState = !exploring ? 'none'
        : walk.path === null ? 'trail'
        : walk.path === 'bridge' && walk.across === -5 && Math.abs(walk.height - LEFT_DECK_H) < 1e-4 ? 'leftDeck' : 'none'
      if (paused || curDeckState === 'none') {
        camOffX = camOffY = camOffZ = 0
      } else {
        if ((prevDeckState === 'trail' && curDeckState === 'leftDeck') || (prevDeckState === 'leftDeck' && curDeckState === 'trail')) {
          const dx = prevCamX - camera.position.x, dy = prevCamY - camera.position.y, dz = prevCamZ - camera.position.z
          if (Math.hypot(dx, dy, dz) < 2.8) { camOffX += dx; camOffY += dy; camOffZ += dz }
        }
        const decay = Math.exp(-stepDt / .11)
        camOffX *= decay; camOffY *= decay; camOffZ *= decay
        camera.position.x += camOffX; camera.position.y += camOffY; camera.position.z += camOffZ
      }
      const sleeping = cabinBed.isSleeping()
      const onSofa = exploring && !sleeping && sittingSofa
      const onDesk = exploring && sittingDesk && !sleeping && !onSofa
      const deskPose = onDesk ? cabinDesk.getCameraPose(cameraMode === 'first') : null
      const bedVariant = playerVariantPref === 'auto'
        ? (snow > .1 || (!night && dread < .25) ? 'ice' : 'purple')
        : playerVariantPref
      if (sleeping) {
        cabinBed.setVariant(bedVariant)
        cabinBed.update(t, paused)
        if (exploring) {
          const blend = paused ? 1 : 1 - Math.exp(-stepDt * 5.5)
          camera.position.set(
            MathUtils.lerp(prevCamX, sleepPose.x, blend),
            MathUtils.lerp(prevCamY, sleepPose.y, blend),
            MathUtils.lerp(prevCamZ, sleepPose.z, blend),
          )
          camera.lookAt(sleepPose.lookX, sleepPose.lookY, sleepPose.lookZ)
        }
      }
      if (onSofa) {
        // Frame the sofa and TV from the entrance, clear of the table and rear bookcase.
        const blend = paused ? 1 : 1 - Math.exp(-stepDt * 5.5)
        camera.position.set(
          MathUtils.lerp(prevCamX, -.08, blend),
          MathUtils.lerp(prevCamY, -.42, blend),
          MathUtils.lerp(prevCamZ, 4.35, blend),
        )
        camera.lookAt(-.22, -.66, 6.82)
      } else if (deskPose) {
        camera.position.set(deskPose.x, deskPose.y, deskPose.z)
        camera.lookAt(deskPose.lookX, deskPose.lookY, deskPose.lookZ)
      }
      prevDeckState = curDeckState
      prevCamX = camera.position.x; prevCamY = camera.position.y; prevCamZ = camera.position.z
      if (exploring && !sleeping && !onDesk) {
        camera.rotation.y -= x
        camera.rotation.x = MathUtils.clamp(camera.rotation.x-y,-1.5,1.5)
      }
      if (exploring && drownProgress > 0) {
        // 掉入河流沉水演出：相機由水面緩沉至河床上方，輕微水波搖晃並微仰望向水面天光
        const p = MathUtils.clamp(drownProgress, 0, 1)
        const eased = 1 - (1 - p) * (1 - p)
        const startY = Math.max(HENESYS_RIVER_Y + 0.25, camera.position.y)
        const sinkY = HENESYS_RIVER_BED_Y + 0.35
        camera.position.y = MathUtils.lerp(startY, sinkY, eased) + Math.sin(t * 5.2) * 0.04 * (1 - p * 0.4)
        camera.rotation.x = MathUtils.lerp(camera.rotation.x, 0.56, MathUtils.smoothstep(p, 0.08, 0.85))
        camera.rotation.z = Math.sin(t * 4.4) * 0.14 * (0.35 + 0.65 * p)
      }
      const beat = Math.max(0,Math.sin(t*3.1))**8+.6*Math.max(0,Math.sin(t*3.1-.85))**8
      bossGlow.setHex(boss.color)
      const inCabin = exploring && homeCabin.visible && (
        (Math.hypot(camera.position.x, camera.position.z - 5.55) < 3.6 && camera.position.y < 4.6)
        || (Math.hypot(playerPose.x, playerPose.z - 5.55) < 3.55 && playerPose.feetY >= -2.1 && playerPose.feetY < 4.5)
      )
      const cottageProx = windmillCottages.updateProximity(camera.position.x, camera.position.y, camera.position.z, stepDt, { paused, autoOpen: exploring })
      const inWeaponShop = exploring && weaponShop.isInside(camera.position.x, camera.position.z)
      const insideCottage = exploring ? cottageProx.insideCottageKey : null
      const shopRoom = exploring && townShops.getInsideShop(camera.position.x, camera.position.z)
      const inLibrary = exploring && magicLibrary.isInside(camera.position.x, camera.position.z)
      const inSchool = exploring && !usingScope && bowmanSchool.isInside(camera.position.x, camera.position.z)
      const inAnyVillageRoom = inWeaponShop || insideCottage !== null || !!shopRoom || inLibrary || inSchool
      combatSkills.update(stepDt, paused)
      const thirdPerson = exploring && !onSofa && !onDesk && (cameraMode === 'third' || rescuing) && !usingScope && !sleeping && !drownProgress
      playerAvatar.root.visible = controllingTiger
        ? exploring && !sleeping && !onSofa && !holyBearDown && holyBearMode === 'follow'
        : thirdPerson
      if (exploring && !sleeping) {
        const free = walk.path === null || walk.path === 'henesys'
        const yaw = camera.rotation.y
        playerPose.x = free ? walk.x : camera.position.x
        playerPose.z = free ? walk.z : camera.position.z
        playerPose.feetY = free && walk.feetY !== undefined ? walk.feetY : camera.position.y - 1.15
        playerPose.yaw = yaw
        playerPose.airborne = !!walk.airborne
        if (!playerPose.airborne) leaderGroundY = playerPose.feetY
        playerPosition.set(playerPose.x, playerPose.feetY, playerPose.z)
        playerAvatar.setVariant(bedVariant)
        if (thirdPerson) {
          playerPose.speed = Math.hypot(walk.vx, walk.vz)
          const tight = inCabin || inAnyVillageRoom || walk.room >= 0 || onShaft || !!walk.henesysRoom
          if (playerPose.speed > .25 && !walk.orbiting) orbitTargetOffset = 0
          // Wrap the gap so returning after several turns takes the shortest arc.
          const gap = orbitTargetOffset - orbitYawOffset
          const start = orbitTargetOffset - Math.atan2(Math.sin(gap), Math.cos(gap))
          orbitYawOffset = MathUtils.lerp(start, orbitTargetOffset, paused ? 1 : 1 - Math.exp(-12 * stepDt))
          const camYaw = yaw + orbitYawOffset
          const dx = Math.sin(camYaw), dz = Math.cos(camYaw)
          const pitch = MathUtils.clamp(camera.rotation.x, -.85, .55)
          // Clip the boom against both sides of the same circular building footprints.
          let limit = 3.15
          for (const wall of cameraWalls) {
            if (playerPose.feetY < wall.y - 1 || playerPose.feetY > wall.y + 9) continue
            const rx = playerPose.x - wall.x, rz = playerPose.z - wall.z
            const projection = rx * dx + rz * dz
            const c = rx * rx + rz * rz - wall.r * wall.r
            const disc = projection * projection - c
            if (disc < 0 || (c >= 0 && projection >= 0)) continue
            const hit = -projection + (c < 0 ? 1 : -1) * Math.sqrt(disc)
            limit = Math.min(limit, Math.max(.08, hit - .21))
          }
          armDist = Math.min(limit, MathUtils.damp(armDist, tight ? 1.45 : 3.15, 9, paused ? 1 : stepDt))
          const reach = armDist * Math.cos(pitch)
          const lift = MathUtils.lerp(1.18, 1.52, MathUtils.smoothstep(armDist, 1.45, 3.15))
          camera.position.set(playerPose.x + dx * reach, playerPose.feetY + MathUtils.clamp(lift - armDist * Math.sin(pitch), .35, tight ? 1.65 : 4), playerPose.z + dz * reach)
          camera.lookAt(playerPose.x, playerPose.feetY + 1.02, playerPose.z)
          if (!controllingTiger) playerAvatar.update(t, paused ? 0 : stepDt, playerPose, camera.position)
        }
      }
      if (inSchool) {
        uniforms.roomShelter.value.set(school.x, school.y + 9, school.z, school.footprintR)
      } else if (inLibrary) {
        uniforms.roomShelter.value.set(library.x, library.y + 9, library.z, 6)
      } else if (shopRoom) {
        uniforms.roomShelter.value.set(shopRoom.x, shopRoom.y + 4, shopRoom.z, shopRoom.wallR + .7)
      } else if (inWeaponShop) {
        uniforms.roomShelter.value.set(B.weaponShop.x, B.weaponShop.y + 3.4, B.weaponShop.z, 2.8)
      } else if (insideCottage !== null) {
        const curCottage = windmillCottages.cottages.find(c => c.key === insideCottage)
        if (curCottage) uniforms.roomShelter.value.set(curCottage.center.x, curCottage.center.y + 3.4, curCottage.center.z, curCottage.collisionRadius + 0.9)
        else uniforms.roomShelter.value.set(0, 0, 0, 0)
      } else {
        uniforms.roomShelter.value.set(0, 0, 0, 0)
      }
      if (t === strikeTime) sky.uniforms.boltYaw.value = Math.PI + camera.rotation.y + (Math.random() - .5) * 1.2
      const inHenesys = southView || (exploring && (walk.path === 'henesys' || walk.path === 'eastLink' || walk.path === 'shortBridge' || walk.path === 'ropeBridge' || walk.path === 'westLink' || (!inCabin && camera.position.z > 2.2)))
      weatherMist.lerpColors(rainMist,snowMist,snow).lerp(nightMist,night ? 1 : dusk)
      mist.copy(entrance).lerp(twilight, dusk)
      for (const w of backWisps) w.visible = exploring && !usingScope && !inHenesys
      if (!night && inHenesys) mist.lerp(henesysMist, .38 * (1 - dusk))
      if (sunset) mist.setHex(0xffb183).lerp(twilight, dusk)
      mist.lerp(weatherMist,overcast*.55)
        .lerp(abyss, dread*.93).lerp(bossGlow, dread*(.035+.03*beat))
      const fog = scene.fog as Fog
      fog.color.copy(mist)
      fog.near = (night ? 16 : 22)-8*dread-7*overcast*(1-dread)
      fog.far = (inHenesys && !night ? 72 : night ? 48 : 62)-15*dread-(10*overcast+12*storm)*(1-dread)
      if (!exploring) {
        if (southView) {
          fog.near = (night ? 46 : 60) - 22 * overcast
          fog.far = (night ? 115 : 148) - 42 * overcast
        } else {
          fog.near = (night ? 28 : 38) - 14 * overcast
          fog.far = (night ? 78 : 96) - 28 * overcast
        }
      }
      const nextFar = usingScope ? 260 : southView ? 165 : !exploring ? 155 : 148
      if (usingScope) {
        fog.near = 110
        fog.far = nextFar
      }
      if (camera.far !== nextFar) {
        camera.far = nextFar
        camera.updateProjectionMatrix()
      }
      atmosphere.applyMood({
        night, dusk: usingScope ? 0 : dusk, dread: usingScope ? 0 : dread, overcast, snow, storm, sunset, sunDir, exploring, southView, inHenesys, inCabin: usingScope ? false : (inCabin || inAnyVillageRoom), paused,
        fogColor: fog.color, fogNear: fog.near, fogFar: fog.far
      }, stepDt)
      daylight.intensity += flash * 1.2
      if (!paused) {
        animTime += stepDt
        air.windTravel.value += stepDt*gust
        air.uGust.value = gust
      }
      const k = paused || animTime === stepDt ? 1 : 1-Math.exp(-stepDt*4)
      const wet = Math.max(rain, snow, storm, overcast)
      air.time.value = animTime
      air.uSunDir.value = sunDir
      air.warm.value = MathUtils.lerp(air.warm.value, sunset ? 1 : dusk, k)
      air.dark.value = MathUtils.lerp(air.dark.value, Number(night), k)
      air.wet.value = wet
      air.dread.value = dread
      air.rays.value = MathUtils.lerp(air.rays.value, night ? 0 : (1-wet)*(1-dread)*(1-dusk), k)
      air.birdsAlpha.value = MathUtils.lerp(air.birdsAlpha.value, night ? 0 : (1-storm)*(1-dread), k)
      shafts.visible = air.rays.value > .002
      const indoorsParticles = inCabin || inAnyVillageRoom
      driftingLeaves.visible = !indoorsParticles
      motes.visible = !indoorsParticles
      butterflies.visible = !indoorsParticles && !night && rain+snow+dread === 0
      const warmth = air.warm.value, moon = air.dark.value
      const rimStrength = (1-.7*wet)*(1-.9*dread)
      style.shadowTint.setHex(0x4ea2eb).lerp(blendColor.setHex(0x7658a8),warmth).lerp(targetColor.setHex(0x1d2b54),moon)
      style.rimColor.setHex(0xffe2a6).lerp(blendColor.setHex(0xff9b52),warmth).lerp(targetColor.setHex(0x9ac6ff),moon).multiplyScalar(rimStrength)
      style.topBounceColor.setHex(0xfff0cc).lerp(blendColor.setHex(0xffc690),warmth).lerp(targetColor.setHex(0x5c7ec0),moon)
      style.sunScatterColor.setHex(0xffebc2).lerp(blendColor.setHex(0xff9e66),warmth).lerp(targetColor.setHex(0x5b78b8),moon)
      style.fogBaseY = exploring ? -1.6 : southView ? -3.8 : -3.2
      style.sunScatterStrength = (exploring ? .18 : .14)*rimStrength*(1-.65*moon)
      pbr!.setAtmosphereStyle?.(style)
      pbr!.setSun(sunDir, sun.color, sun.intensity)
      pbr!.setGobo?.(
        (night ? 0.16 : 0.78) * (1 - overcast * 0.55) * (1 - dread),
        t,
        inHenesys ? 48 : 4.5,
      )
      northGate.update(t, Number(night), dusk)
      village.update(t, Number(night), dusk)
      disposeBridges.update(t, Number(night), dusk)
      banners.update(t, storm, gust, night, dusk, dread, fog.color, fog.near, fog.far, exploring)
      const bloom = atmosphere.usesComposer && atmosphere.tier !== 'low'
      cabinAppliances.update(t, paused, atmosphere.tier === 'low')
      if (homeCabin.visible) {
        for (const decor of cabinSeason) decor.update(t, paused)
        heroHouse.update(t, night, paused, bloom, dusk)
      }
      henesysNature?.update(t, gust, paused, { sunDir, sunColor: sun.color, night: Number(night), dusk, storm })
      haze.uniforms.night.value = Math.max(gloom,dread,overcast*(1-snow))
      haze.uniforms.snow.value = snow*(1-Math.max(gloom,dread))
      haze.uniforms.far.value = fog.far
      sky.draw(t, night ? 0 : (1 - dusk) * (1 - dread), {
        night, dusk, dread, overcast, snow, southView,
        henesysWeight: atmosphere.henesysWeight,
        sunset, sunDir, sunny,
        stepDt, paused,
      })
      const fireflyWeight = Math.max(dusk, night ? 1 : 0)
      dust.setDrawRange(0,240+Math.min(480,Math.ceil(480*Math.max(fireflyWeight,dread)/.85)))
      spark.uniforms.fireflyWeight.value = fireflyWeight
      // 燈火像被風壓住般忽明忽暗，HDR 係數由 atmosphere 依情境控制以觸發柔和 Bloom。
      const flicker = 1-dread*(.42+.3*Math.sin(t*11)*Math.sin(t*4.7))
      litGlow.color.setScalar(atmosphere.hdrGlowScale * flicker)
      litWindow.color.setScalar(atmosphere.hdrWindowScale * flicker)
      const loftWide = walk.path === null && inCabin ? 14 * MathUtils.smoothstep((walk.feetY ?? (-1.73 + walk.height)) + 1.73, 1.9, 3.18) : 0
      const fov = inCabin && deskPose ? deskPose.fov
        : inCabin && onSofa ? MathUtils.clamp(2 * Math.atan(.94 / camera.aspect) * 180 / Math.PI, 58, 125) : inCabin && sleeping ? 56 : usingScope
        ? telescopeVerticalFov(walk.telescopeFov!, camera.aspect)
        : (exploring ? 65 + loftWide : southView ? 62 : 52)+Math.hypot(walk.vx,walk.vz)*.6-dread*(4+1.1*beat)
      if (Math.abs(camera.fov-fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix() }
      haze.uniforms.time.value=t
      trail.follow(camera.position.z)
      // 整個視錐都背向北側森林時才剔除，避免在門廊與支橋上看到巨樹切換；使用望遠鏡觀測時維持全島完整渲染。
      const lookZ = -Math.cos(camera.rotation.y) * Math.cos(camera.rotation.x)
      const span = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect))
      const facingAwayFromForest = exploring && camera.position.z > 4.0 && lookZ > Math.sin(span) + .08
      const hideNorthForest = !usingScope && (southView || facingAwayFromForest)
      magicLibrary.group.visible = !hideNorthForest
      if (!hideNorthForest) magicLibrary.update(t, stepDt, paused, night, dusk, camera.position)
      ancient.setForestVisible(!hideNorthForest)
      if (hideNorthForest) for (const section of trail.sections) section.visible = false
      // BOSS 在距離 24 開始顯形，此時 dread 已超過 .5。折返時沿同一曲線恢復。
      monsters.move(t, 1-MathUtils.smoothstep(dread,.1,.5), exploring ? (thirdPerson ? playerPosition : camera.position) : undefined)
      if (exploring && !sleeping && !hoyoung) ensureHoyoung()
      const lounging = hoyoungMode === 'lounge' && !controllingTiger && !rescuing
      const bearLounging = controllingTiger && holyBearMode === 'lounge' && !holyBearDown
      // Both walk and cloud modes follow the leader indoors. Lounge mode is already here.
      const partnerAlive = controllingTiger ? !holyBearDown : !hoyoungDown
      const seated = onSofa || (!sleeping && (bearLounging || (lounging && !hoyoungDown)))
      const bearSeated = onSofa ? !controllingTiger || partnerAlive
        : (seated && bearLounging) || (onDesk && cameraMode !== 'first' && !controllingTiger)
      if (bearSeated && seatedBearVariant !== bedVariant) {
        // The avatar selects its outfit texture during update, even in first person.
        playerAvatar.root.visible = true
        playerAvatar.update(t, 0, playerPose, camera.position)
        playerAvatar.root.visible = false
        seatedBearVariant = bedVariant
      } else if (!bearSeated) seatedBearVariant = undefined
      if (seated) {
        const bear = playerAvatar.getCurrentTexture()
        const tiger = hoyoung?.spriteMesh.material.map
        const bearFirst = onSofa ? !controllingTiger : bearLounging
        cabinLounge.setSeatTextures(bearFirst ? bear : tiger, onSofa && partnerAlive ? (bearFirst ? tiger : bear) : null,
          bearFirst ? 1 : .84, bearFirst ? .84 : 1)
      }
      cabinLounge.setActive(seated)
      cabinLounge.update(t, camera.position, paused)
      cabinDesk.setActive(onDesk)
      if (onDesk) {
        // The keyboard glow shares the seat's root, so only hide the guest in first person.
        if (cameraMode === 'first') cabinDesk.setSeatTexture(null)
        else if (controllingTiger) cabinDesk.setSeatTexture(hoyoung?.spriteMesh.material.map, .84)
        else cabinDesk.setSeatTexture(playerAvatar.getCurrentTexture(), 1)
        cabinDesk.update(t, camera.position, paused)
      }
      if (hoyoung) {
        hoyoung.root.visible = exploring && !sleeping && !onSofa && (controllingTiger || rescuing || (!lounging && !hoyoungDown))
        if (hoyoung.root.visible) {
          // Anchor the follower beside the desk, clear of the keyboard in both views.
          tigerPose.x = onDesk ? cabinDesk.root.position.x : playerPose.x
          tigerPose.z = onDesk ? cabinDesk.root.position.z : playerPose.z
          tigerPose.feetY = playerPose.feetY
          tigerPose.yaw = onDesk ? -1 : playerPose.yaw + Math.PI
          if (rescuing) {
            tigerPose.feetY -= .49
            if (!controllingTiger) {
              tigerPose.x += .42 * Math.cos(playerPose.yaw) + .15 * Math.sin(playerPose.yaw)
              tigerPose.z += .15 * Math.cos(playerPose.yaw) - .42 * Math.sin(playerPose.yaw)
            }
          }
          let count = 0
          const indoorsNow = inCabin || inAnyVillageRoom || isInsideAnyBuilding(playerPose.x, playerPose.feetY, playerPose.z)
          if (!companionFrame.peaceful && !rescuing && !indoorsNow && (controllingTiger ? playerAvatar.root.visible : hoyoungShowWeapon)) {
            for (const mob of patrols) {
              const { mesh } = mob
              if (!mesh.material.visible) { mob.hp = 1; continue }
              const parent = mesh.parent!
              mob.z = mesh.position.z + parent.position.z
              if (!mob.hp || Math.abs(mob.z - playerPose.z) > 12) continue
              mob.x = mesh.position.x * parent.scale.x + parent.position.x
              mob.y = mesh.position.y + parent.position.y
              if (Math.abs(mob.y - playerPose.feetY) <= 1.65 && Math.abs(mob.x - playerPose.x) <= 12)
                hoyoungTargets[count++] = mob
            }
            if (bossTarget.hp > 0) {
              bossTarget.y = playerPose.feetY + 1
              hoyoungTargets[count++] = bossTarget
            }
          }
          hoyoungTargets.length = count
          companionFrame.dt = paused ? 0 : stepDt
          companionFrame.paused = paused && !rescuing && !controllingTiger
          hoyoung.update(companionFrame)
          if (controllingTiger) hoyoung.root.visible = thirdPerson
          if (controllingTiger && playerAvatar.root.visible) {
            playerAvatar.updateCompanion({
              dt: stepDt, cameraPos: camera.position, leader: tigerPose, resolveFollowSpot: companionFrame.resolveFollowSpot,
              targets: hoyoungTargets, peaceful: companionFrame.peaceful || rescuing, paused, damage: 16,
              onAttack: handleCompanionAttack,
            })
          }
        }
      }
      const encounter = portal.move(t, thirdPerson ? playerPose.z : camera.position.z)
      const breathL = Math.sin(t * 1.9) * .32
      const breathR = Math.sin(t * 2.1 + 1.4) * .32
      if (dread > 0) {
        lamp.position.set(0,2.2,boss.z+1.6)
        lamp.color.copy(bossGlow)
        lamp.distance = 15
        lamp.intensity = dread*(34+42*beat)
        lampWest.intensity = 0
      } else if (inWeaponShop) {
        // 武器商店室內中央暖橘點光源：點亮店內銀劍戰斧與鍛鐵高光
        lamp.position.set(B.weaponShop.x, B.weaponShop.y + 1.55, B.weaponShop.z)
        lamp.color.setHex(0xffb866)
        lamp.distance = 5.8
        lamp.intensity = 6.0
        lampWest.intensity = 0
      } else if (exploring && walk.z < -2) {
        // 走進林道中段時，移用兩盞暖光柔和照亮左右林道棧道與繩梯入口。
        lamp.position.set(3.1, 1.8, -10.5)
        lamp.color.setHex(0xffae52)
        lamp.distance = 10
        lamp.intensity = (night ? 6.2 : 3.6) + breathL
        lampWest.position.set(-2.6, 1.8, -9.8)
        lampWest.color.setHex(0xffae52)
        lampWest.distance = 10
        lampWest.intensity = (night ? 5.2 : 2.8) + breathR
      } else if (inHenesys && !inCabin) {
        // 弓箭手村夜間／黃昏：雙暖光自動跟隨離鏡頭最近的兩座地標／屋門前（距牆 ≥2.2m 絕不過曝），重現溫馨聖誕小鎮氛圍。
        const warmAmt = night ? 1 : dusk * .65
        let i1 = 0, i2 = 1, d1 = Infinity, d2 = Infinity
        for (let i = 0; i < villageWarmAnchors.length; i++) {
          const [ax, , az] = villageWarmAnchors[i]
          const d = (ax - camera.position.x) ** 2 + (az - camera.position.z) ** 2
          if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = i }
          else if (d < d2) { d2 = d; i2 = i }
        }
        const [x1, y1, z1] = villageWarmAnchors[i1]
        const [x2, y2, z2] = villageWarmAnchors[i2]
        lamp.position.set(x1, y1, z1)
        lamp.color.setHex(0xffa64a)
        lamp.distance = 13
        lamp.intensity = (1.6 + 5.2 * warmAmt) + breathL
        lampWest.position.set(x2, y2, z2)
        lampWest.color.setHex(0xffa64a)
        lampWest.distance = 13
        lampWest.intensity = (1.2 + 4.4 * warmAmt) + breathR
      } else {
        // 樹屋村落左右對稱雙聖誕暖光（置於左右陽台前下方開闊空域，避免高掛照出藍屋頂亮斑，溫柔照亮四棟樹屋門廊與吊橋）
        const warmAmt = night ? 1 : Math.max(dusk * .7, sunset ? .65 : 0)
        lamp.position.set(3.8, .15, 3.6)
        lamp.color.setHex(0xffaa4e)
        lamp.distance = 15
        lamp.intensity = (1.6 + 4.4 * warmAmt) + breathL
        lampWest.position.set(-4.6, .35, 2.6)
        lampWest.color.setHex(0xffaa4e)
        lampWest.distance = 15
        lampWest.intensity = (1.6 + 4.4 * warmAmt) + breathR
      }
      const cabinIntensity = homeCabin.visible && camera.position.z > -6
        ? ((night ? 5.8 : 2.94) + Math.sin(t * 3.1) * .25) * 1.4
        : 0
      // 林谷位於主路後方，朝前時可略過。
      back.visible = southView || (valley.visible && (walk.path !== null || lookZ > -Math.sin(span)))
      // Keep the village ground visible when looking out from the porch or walking anywhere in Henesys.
      henesys.visible = back.visible || (exploring && (walk.path === 'henesys' || camera.position.z > .5))
      air.cabinVis.value = Number(homeCabin.visible)
      if (henesys.visible) {
        updateVillageDetail(usingScope || (!exploring && distanceScale === 1))
        mushroomClock.update(t, paused, night, bloom, dusk)
        weaponShop.update(t, paused, night, bloom, dusk, camera.position)
        cupidPark.update(t, night, dusk, dread, fog.color, fog.near, fog.far, paused, bloom, sunDir)
        windmillCottages.update(t, storm, gust, night, dusk, dread, overcast, fog.color, fog.near, fog.far, paused, bloom)
        henesysWorld?.update(t, paused, sunDir, dusk, dread)
        townShops.update(t, stepDt, paused, night, dusk, camera.position)
        bowmanSchool.update(t, stepDt, paused, night, dusk, camera.position)
        townNpcs.update(t, paused, night, camera.position)
      }
      // Prefer the occupied room over nearby buildings or lights still fading out.
      let room = magicLibrary.group.visible ? magicLibrary.interiorLight : undefined
      if (henesys.visible && !inLibrary) {
        if (inSchool) room = bowmanSchool.interiorLight
        else if (shopRoom) room = townShops.interiorLight
        else if (insideCottage) room = windmillCottages.interiorLight
        else {
          for (const light of villageLights) {
            if (light.intensity > (room?.intensity ?? 0)) room = light
          }
        }
      }
      updateInteriorLamp(cabinLamp, cabinIntensity, inCabin ? undefined : room)
      air.southVis.value = Number(henesys.visible)
      sea.visible = mountainsGroup.visible = valley.visible
      butterflies.visible &&= henesys.visible || homeCabin.visible
      foliageUpgrade!.update({
        t, paused, storm, gust, sunDir, sunColor: sun.color, sunIntensity: sun.intensity,
        night: night ? 1 : 0, dusk, overcast, dread,
        henesysVisible: false, cabinVisible: homeCabin.visible,
        forestVisible: !hideNorthForest && camera.position.z > -46,
      })
      const visChanged = !shadowInit || prevCabinVis !== homeCabin.visible || prevHenesysVis !== henesys.visible || prevSouthView !== southView
      shadowInit = true
      prevCabinVis = homeCabin.visible; prevHenesysVis = henesys.visible; prevSouthView = southView
      const fx = !exploring ? 0 : camera.position.x - Math.sin(camera.rotation.y) * 4
      const fz = !exploring ? (southView ? 14 : -2) : camera.position.z - Math.cos(camera.rotation.y) * 4
      atmosphere.setShadowFocus(fx, fz, visChanged, undefined, sunDir)
      if (walkMarker.visible) {
        const pulse = Math.sin(t * 4)
        walkMarker.scale.setScalar(1 + .1 * pulse)
        walkMarker.material.opacity = .75 + .2 * pulse
        walkMarker.rotation.y = t * .35
      }
      atmosphere.render(frameMs)
      if (paused && warmId) {
        cancelIdleCallback(warmId)
        warmId = 0
      }
      if (!warmId && !paused && (warmMapIndex < warmMeshes.length || warmMaps.size) && typeof requestIdleCallback === 'function') {
        warmId = requestIdleCallback(warmScene)
      }
      return encounter
    },
    dispose() {
      disposed = true
      if (warmId) cancelIdleCallback(warmId)
      for (const material of warmDepth.values()) material.dispose()
      for (const map of mountainMaps) map.dispose()
      northGate.dispose()
      village.dispose()
      disposeBridges()
      deckNormal.dispose()
      deckRoughness.dispose()
      deckWood.dispose()
      deckMaterial.dispose()
      valleyLeafTex?.dispose()
      valleyLeafMat.dispose()
      valleyTrunkMat.dispose()
      for (const mat of airMaterials) mat.dispose()
      populations.clear()
      glassMat.dispose()
      ancient.dispose()
      trail.dispose()
      walkMarker.geometry.dispose()
      walkMarker.material.dispose()
      combatSkills.dispose()
      playerAvatar.dispose()
      hoyoung?.dispose()
      for (const texture of outfits.values()) texture.dispose()
      outfits.clear()
      monsters.dispose()
      portal.dispose()
      sky.dispose()
      disposeFoliage()
      foliageUpgrade?.dispose()
      for (const decor of cabinSeason) decor.dispose()
      cabinWardrobe.dispose()
      cabinLounge.dispose()
      cabinDesk.dispose()
      cabinBed.dispose()
      cabinAppliances.dispose()
      disposeCabin()
      heroHouse.dispose()
      banners.dispose()
      mushroomClock.dispose()
      townNpcs.dispose()
      townShops.dispose()
      bowmanSchool.dispose()
      magicLibrary.dispose()
      weaponShop.dispose()
      cupidPark.dispose()
      windmillCottages.dispose()
      henesysWorld?.dispose()
      henesysNature?.dispose()
      pbr?.dispose()
      atmosphere.dispose()
      sun.shadow.dispose()
      for (const geo of uniqueGeos) geo.dispose()
      for (const mesh of meshes) mesh.dispose()
      for (const item of [litGlow,litWindow,spark,dust,precipitation,drops,haze,veil,renderer]) item.dispose()
    }
  }
}
