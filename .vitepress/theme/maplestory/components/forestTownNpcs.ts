import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  ClampToEdgeWrapping,
  Color,
  DataTexture,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RGBAFormat,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  UnsignedByteType,
  type Material,
  type Object3D,
} from 'three'
import npcBigHeadwardUrl from '../assets/npc-big-headward.webp?url'
import npcBlacksmithUrl from '../assets/npc-blacksmith.webp?url'
import npcChiefStanUrl from '../assets/npc-chief-stan.webp?url'
import npcFmGuideUrl from '../assets/npc-fm-guide.webp?url'
import npcMrsMingMingUrl from '../assets/npc-mrs-mingming.webp?url'
import npcNursePrettyUrl from '../assets/npc-nurse-pretty.webp?url'
import npcPotionClerkUrl from '../assets/npc-potion-clerk.webp?url'

export type TownNpcKind =
  | 'blacksmith'
  | 'chiefStan'
  | 'mrsMingMing'
  | 'potionClerk'
  | 'bigHeadward'
  | 'nursePretty'
  | 'fmGuide'

export interface TownNpcPlacement {
  readonly id: string
  readonly kind: TownNpcKind
  readonly nameZh: string
  readonly nameEn: string
  readonly roleZh?: string
  readonly x: number
  readonly y: number // 腳底地板世界 Y 座標
  readonly z: number
  readonly baseYaw: number // 預設面向（朝向該屋大門方向）
  readonly height?: number // 預設 1.48 m（比例自然符合屋內高度）
  readonly showDist?: number // 預設 12.5 m（遠距自動隱藏省 DC！）
}

export interface TownNpcCameraLike {
  readonly x: number
  readonly y: number
  readonly z: number
}

export interface TownNpcsOpts {
  readonly onTextureLoad?: () => void
  readonly defaultHeight?: number
  readonly defaultShowDist?: number
  readonly lookAtDist?: number
  readonly maxAnisotropy?: number
}

export interface TownNpcsHandle {
  readonly group: Group
  update(t: number, paused: boolean, night: boolean, cameraPos?: { x: number; y: number; z: number }): void
  dispose(): void
}

export interface TownHouseAnchor {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly yaw: number
  readonly scale?: number
  readonly floorOffsetY?: number
  readonly npcLocalOffset?: readonly [lx: number, lz: number]
  readonly secondNpcLocalOffset?: readonly [lx: number, lz: number]
}

export interface DefaultHenesysNpcHouses {
  readonly weaponShop?: TownHouseAnchor
  readonly chiefHouse?: TownHouseAnchor
  readonly orange?: TownHouseAnchor
  readonly potionShop?: TownHouseAnchor
  readonly hairSalon?: TownHouseAnchor
  readonly beautyShop?: TownHouseAnchor
  readonly freeMarket?: TownHouseAnchor
}

interface TownNpcMeta {
  readonly url: string
  readonly defaultId: string
  readonly nameZh: string
  readonly nameEn: string
  readonly roleZh: string
  /** 角色頭頂在 2:3 立繪平面中的高度比例（依 512×768 實際 alpha 包圍盒量測，避免名牌過高或壓頭） */
  readonly headTopFrac: number
  readonly defaultHeight: number
  readonly defaultShowDist: number
}

const TAU = Math.PI * 2
const SPRITE_ASPECT = 2 / 3
const DEFAULT_HEIGHT = 1.48
const DEFAULT_SHOW_DIST = 12.5
const DEFAULT_LOOK_AT_DIST = 8.0
const DEFAULT_MAX_ANISOTROPY = 4
const SPRITE_ALPHA_TEST = 0.38
const BREATH_AMP = 0.012
const LOOK_DAMP_RATE = 7.5
const DAY_SPRITE_HEX = 0xfdfbf7
const NIGHT_SPRITE_HEX = 0xfaeed8
const DAY_PLATE_HEX = 0xffffff
const NIGHT_PLATE_HEX = 0xf7ecd4

export const TOWN_NPC_CATALOG: Readonly<Record<TownNpcKind, TownNpcMeta>> = {
  blacksmith: {
    url: npcBlacksmithUrl,
    defaultId: 'npc-weapon-blacksmith',
    nameZh: '武器防具老闆',
    nameEn: 'Weapon & Armor Merchant',
    roleZh: '武器與防具商店',
    headTopFrac: 0.86,
    defaultHeight: 1.48,
    defaultShowDist: 12.5,
  },
  chiefStan: {
    url: npcChiefStanUrl,
    defaultId: 'npc-chief-stan',
    nameZh: '長老斯坦',
    nameEn: 'Chief Stan',
    roleZh: '弓箭手村村長',
    headTopFrac: 0.84,
    defaultHeight: 1.44,
    defaultShowDist: 12.5,
  },
  mrsMingMing: {
    url: npcMrsMingMingUrl,
    defaultId: 'npc-mrs-mingming',
    nameZh: '明明夫人',
    nameEn: 'Mrs. Ming Ming',
    roleZh: '村長之家',
    headTopFrac: 0.87,
    defaultHeight: 1.44,
    defaultShowDist: 12.5,
  },
  potionClerk: {
    url: npcPotionClerkUrl,
    defaultId: 'npc-potion-clerk',
    nameZh: '藥水店店員',
    nameEn: 'Potion Shop Clerk',
    roleZh: '藥水商店',
    headTopFrac: 0.86,
    defaultHeight: 1.48,
    defaultShowDist: 12.5,
  },
  bigHeadward: {
    url: npcBigHeadwardUrl,
    defaultId: 'npc-big-headward',
    nameZh: '比克・艾德華',
    nameEn: 'Big Headward',
    roleZh: '王子',
    headTopFrac: 0.92,
    defaultHeight: 1.48,
    defaultShowDist: 12.5,
  },
  nursePretty: {
    url: npcNursePrettyUrl,
    defaultId: 'npc-nurse-pretty',
    nameZh: '漂亮護士',
    nameEn: 'Nurse Pretty',
    roleZh: '美容商店',
    headTopFrac: 0.88,
    defaultHeight: 1.48,
    defaultShowDist: 12.5,
  },
  fmGuide: {
    url: npcFmGuideUrl,
    defaultId: 'npc-fm-guide',
    nameZh: '自由市場管理員',
    nameEn: 'Free Market Guide',
    roleZh: '自由市場',
    headTopFrac: 0.86,
    defaultHeight: 1.52,
    defaultShowDist: 16.0,
  },
}

interface HouseNpcPreset {
  readonly floorOffsetY: number
  readonly lx: number
  readonly lz: number
  readonly localYaw: number
}

/**
 * 各建築室內預設局部站位表（對應建築局部 +Z 為正門外法線）：
 * - weaponShop：對應 forestWeaponShopV3.ts 地板 y = 0.145、弧形櫃台與背牆神兵間的職人區。
 * - chiefStan / mrsMingMing：對應 forestWindmillCottages.ts 橘菇屋地板 y = 0.12，避開正後壁爐 (0, -1.16)、
 *   左後格紋床 (-0.84, -0.72)、左中草莓蛋糕餐桌 (-0.50, +0.16) 與右後食譜書架 (+0.86, -0.76)。
 * - potionShop / hairSalon / beautyShop / freeMarket：依各商店櫃台／鏡台／大廳迎賓動線預留淨空站位。
 */
export const DEFAULT_HENESYS_NPC_LOCAL_PRESETS: Readonly<Record<TownNpcKind, HouseNpcPreset>> = {
  blacksmith: { floorOffsetY: 0.145, lx: 0.0, lz: -0.86, localYaw: 0.0 },
  chiefStan: { floorOffsetY: 0.12, lx: 0.10, lz: -0.60, localYaw: 0.02 },
  mrsMingMing: { floorOffsetY: 0.12, lx: 0.76, lz: -0.20, localYaw: -0.28 },
  potionClerk: { floorOffsetY: 0.14, lx: 0.0, lz: -1.05, localYaw: 0.0 },
  bigHeadward: { floorOffsetY: 0.14, lx: 0.18, lz: -0.46, localYaw: -0.12 },
  nursePretty: { floorOffsetY: 0.14, lx: -0.32, lz: -0.40, localYaw: 0.22 },
  fmGuide: { floorOffsetY: 0.16, lx: 0.95, lz: 0.06, localYaw: -0.45 },
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function wrapAngleDelta(delta: number): number {
  let d = (delta + Math.PI) % TAU
  if (d < 0) d += TAU
  return d - Math.PI
}

function localToWorldXZ(
  house: TownHouseAnchor,
  lx: number,
  lz: number,
): { readonly x: number; readonly z: number } {
  const sc = house.scale ?? 1
  const c = Math.cos(house.yaw)
  const s = Math.sin(house.yaw)
  return {
    x: house.x + (lx * c + lz * s) * sc,
    z: house.z + (-lx * s + lz * c) * sc,
  }
}

function createHouseNpcPlacement(
  kind: TownNpcKind,
  house: TownHouseAnchor,
  localOffsetOverride?: readonly [number, number],
  placementOverride?: Partial<TownNpcPlacement>,
): TownNpcPlacement {
  const meta = TOWN_NPC_CATALOG[kind]
  const preset = DEFAULT_HENESYS_NPC_LOCAL_PRESETS[kind]
  const sc = house.scale ?? 1
  const lx = localOffsetOverride ? localOffsetOverride[0] : preset.lx
  const lz = localOffsetOverride ? localOffsetOverride[1] : preset.lz
  const floorOffsetY = house.floorOffsetY ?? preset.floorOffsetY
  const worldXZ = localToWorldXZ(house, lx, lz)

  const base: TownNpcPlacement = {
    id: meta.defaultId,
    kind,
    nameZh: meta.nameZh,
    nameEn: meta.nameEn,
    roleZh: meta.roleZh,
    x: worldXZ.x,
    y: house.y + floorOffsetY * sc,
    z: worldXZ.z,
    baseYaw: house.yaw + preset.localYaw,
    height: meta.defaultHeight * sc,
    showDist: meta.defaultShowDist,
  }

  return placementOverride ? { ...base, ...placementOverride, kind } : base
}

/**
 * 依據弓箭手村各建築世界中心與 yaw，自動產生 7 位經典 NPC 的屋內迎賓站位。
 * 僅傳入已啟用之建築即可；亦可透過 `overrides` 針對特定角色微調座標、高度或顯示距離。
 */
export function buildDefaultHenesysNpcPlacements(
  houses: DefaultHenesysNpcHouses,
  overrides?: Partial<Record<TownNpcKind, Partial<TownNpcPlacement>>>,
): TownNpcPlacement[] {
  const placements: TownNpcPlacement[] = []

  if (houses.weaponShop) {
    placements.push(
      createHouseNpcPlacement(
        'blacksmith',
        houses.weaponShop,
        houses.weaponShop.npcLocalOffset,
        overrides?.blacksmith,
      ),
    )
  }

  const chiefHouse = houses.chiefHouse ?? houses.orange
  if (chiefHouse) {
    placements.push(
      createHouseNpcPlacement(
        'chiefStan',
        chiefHouse,
        chiefHouse.npcLocalOffset,
        overrides?.chiefStan,
      ),
      createHouseNpcPlacement(
        'mrsMingMing',
        chiefHouse,
        chiefHouse.secondNpcLocalOffset,
        overrides?.mrsMingMing,
      ),
    )
  }

  if (houses.potionShop) {
    placements.push(
      createHouseNpcPlacement(
        'potionClerk',
        houses.potionShop,
        houses.potionShop.npcLocalOffset,
        overrides?.potionClerk,
      ),
    )
  }

  if (houses.hairSalon) {
    placements.push(
      createHouseNpcPlacement(
        'bigHeadward',
        houses.hairSalon,
        houses.hairSalon.npcLocalOffset,
        overrides?.bigHeadward,
      ),
    )
  }

  if (houses.beautyShop) {
    placements.push(
      createHouseNpcPlacement(
        'nursePretty',
        houses.beautyShop,
        houses.beautyShop.npcLocalOffset,
        overrides?.nursePretty,
      ),
    )
  }

  if (houses.freeMarket) {
    placements.push(
      createHouseNpcPlacement(
        'fmGuide',
        houses.freeMarket,
        houses.freeMarket.npcLocalOffset,
        overrides?.fmGuide,
      ),
    )
  }

  return placements
}

function makeTransparentPlaceholderTexture(): DataTexture {
  const tex = new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, RGBAFormat, UnsignedByteType)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

/** 建立柔和徑向接觸接地影盤貼圖（純 DataTexture，SSR 安全無需 DOM）。 */
function makeGroundShadowTexture(size = 64): DataTexture {
  const data = new Uint8Array(size * size * 4)
  const invHalf = 2 / (size - 1)
  for (let y = 0; y < size; y++) {
    const ny = y * invHalf - 1
    for (let x = 0; x < size; x++) {
      const nx = x * invHalf - 1
      const r = Math.hypot(nx, ny)
      const falloff = r >= 1 ? 0 : Math.exp(-r * r * 3.6) * (1 - smoothstep(0.35, 1.0, r))
      const idx = (y * size + x) * 4
      data[idx] = 28
      data[idx + 1] = 19
      data[idx + 2] = 12
      data[idx + 3] = Math.round(clamp(falloff * 140, 0, 255))
    }
  }
  const tex = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  return tex
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

interface NameplateAsset {
  readonly texture: Texture
  readonly worldWidth: number
  readonly worldHeight: number
  readonly ownsTexture: boolean
}

/** 繪製《新楓之谷》經典深藍金邊圓角名牌；無 DOM SSR 環境安全退回共享透明佔位貼圖。 */
function createNameplateAsset(
  nameZh: string,
  placeholderTex: DataTexture,
  maxAnisotropy: number,
): NameplateAsset {
  const charUnits = Math.max(3, Array.from(nameZh).length)
  const worldHeight = 0.165
  const worldWidth = clamp(0.28 + charUnits * 0.088, 0.58, 0.96)

  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return {
      texture: placeholderTex,
      worldWidth,
      worldHeight,
      ownsTexture: false,
    }
  }

  const canvas = document.createElement('canvas')
  const canvasH = 128
  const canvasW = Math.round(clamp(canvasH * (worldWidth / worldHeight), 384, 768))
  canvas.width = canvasW
  canvas.height = canvasH
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return {
      texture: placeholderTex,
      worldWidth,
      worldHeight,
      ownsTexture: false,
    }
  }

  ctx.clearRect(0, 0, canvasW, canvasH)

  const padX = 12
  const padY = 14
  const boxW = canvasW - padX * 2
  const boxH = canvasH - padY * 2
  const radius = 26

  // 外層柔和落地投影
  ctx.save()
  ctx.shadowColor = 'rgba(4, 10, 24, 0.55)'
  ctx.shadowBlur = 12
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 4
  traceRoundedRect(ctx, padX, padY, boxW, boxH, radius)
  const bgGrad = ctx.createLinearGradient(0, padY, 0, padY + boxH)
  bgGrad.addColorStop(0, 'rgba(26, 54, 104, 0.92)')
  bgGrad.addColorStop(0.48, 'rgba(15, 34, 72, 0.92)')
  bgGrad.addColorStop(1, 'rgba(9, 20, 46, 0.94)')
  ctx.fillStyle = bgGrad
  ctx.fill()
  ctx.restore()

  // 頂部微亮寶石光帶（經典楓之谷 UI 玻璃感）
  ctx.save()
  traceRoundedRect(ctx, padX + 4, padY + 4, boxW - 8, boxH * 0.46, Math.max(8, radius - 4))
  const glossGrad = ctx.createLinearGradient(0, padY + 4, 0, padY + boxH * 0.5)
  glossGrad.addColorStop(0, 'rgba(155, 202, 255, 0.24)')
  glossGrad.addColorStop(1, 'rgba(155, 202, 255, 0.0)')
  ctx.fillStyle = glossGrad
  ctx.fill()
  ctx.restore()

  // 雙層暖金邊框（外亮金 + 內暗金）
  ctx.save()
  traceRoundedRect(ctx, padX, padY, boxW, boxH, radius)
  const goldGrad = ctx.createLinearGradient(0, padY, 0, padY + boxH)
  goldGrad.addColorStop(0, '#ffe494')
  goldGrad.addColorStop(0.5, '#e8b64c')
  goldGrad.addColorStop(1, '#b87d24')
  ctx.strokeStyle = goldGrad
  ctx.lineWidth = 6
  ctx.stroke()

  traceRoundedRect(ctx, padX + 6, padY + 6, boxW - 12, boxH - 12, Math.max(6, radius - 6))
  ctx.strokeStyle = 'rgba(255, 224, 146, 0.36)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()

  // 左右兩側小菱形暖金鉚釘點綴
  ctx.save()
  ctx.fillStyle = '#f8d377'
  const midY = padY + boxH * 0.5
  for (const dx of [padX + 22, padX + boxW - 22]) {
    ctx.beginPath()
    ctx.moveTo(dx, midY - 6)
    ctx.lineTo(dx + 6, midY)
    ctx.lineTo(dx, midY + 6)
    ctx.lineTo(dx - 6, midY)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  // 中文角色名（高對比深藍描邊 + 暖象牙金漸層字色）
  ctx.save()
  ctx.font = "700 54px 'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', sans-serif"
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  const maxTextW = boxW - 76
  const textY = midY + 2
  ctx.shadowColor = 'rgba(4, 10, 26, 0.85)'
  ctx.shadowBlur = 5
  ctx.shadowOffsetY = 2
  ctx.strokeStyle = 'rgba(6, 15, 34, 0.94)'
  ctx.lineWidth = 8
  ctx.strokeText(nameZh, canvasW * 0.5, textY, maxTextW)

  const textGrad = ctx.createLinearGradient(0, textY - 26, 0, textY + 26)
  textGrad.addColorStop(0, '#fffdf4')
  textGrad.addColorStop(0.55, '#fff3cc')
  textGrad.addColorStop(1, '#ffd97a')
  ctx.fillStyle = textGrad
  ctx.fillText(nameZh, canvasW * 0.5, textY, maxTextW)
  ctx.restore()

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = maxAnisotropy
  texture.wrapS = ClampToEdgeWrapping
  texture.wrapT = ClampToEdgeWrapping
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.needsUpdate = true

  return {
    texture,
    worldWidth,
    worldHeight,
    ownsTexture: true,
  }
}

interface NpcRuntime {
  readonly id: string
  readonly root: Group
  readonly facingPivot: Group
  readonly spriteMesh: Mesh
  readonly spriteMat: MeshBasicMaterial
  readonly shadowMesh: Mesh
  readonly nameplateMesh: Mesh
  readonly nameplateMat: MeshBasicMaterial
  readonly x: number
  readonly y: number
  readonly z: number
  readonly baseYaw: number
  readonly height: number
  readonly showDist: number
  readonly nameplateBaseY: number
  readonly breathFreq: number
  readonly breathPhase: number
  currentYaw: number
  wasVisible: boolean
}

export function addTownNpcs(
  parent: Object3D,
  placements: readonly TownNpcPlacement[],
  opts?: TownNpcsOpts,
): TownNpcsHandle {
  const defaultHeight = opts?.defaultHeight ?? DEFAULT_HEIGHT
  const defaultShowDist = opts?.defaultShowDist ?? DEFAULT_SHOW_DIST
  const lookAtDist = opts?.lookAtDist ?? DEFAULT_LOOK_AT_DIST
  const maxAnisotropy = opts?.maxAnisotropy ?? DEFAULT_MAX_ANISOTROPY
  const onTextureLoad = opts?.onTextureLoad

  let disposed = false
  let lastT: number | null = null
  let animTime = 0

  const rootGroup = new Group()
  rootGroup.name = 'henesys_town_npcs'
  parent.add(rootGroup)

  const ownedGeometries = new Set<BufferGeometry>()
  const ownedMaterials = new Set<Material>()
  const ownedTextures = new Set<Texture>()
  const loadedKindTex = new Map<TownNpcKind, Texture>()
  const materialsByKind = new Map<TownNpcKind, MeshBasicMaterial[]>()

  // 共用幾何：2:3 立繪平面（原點鎖定底邊正中，扣除 768px 高貼圖的 3px 鞋底留白）
  const spriteGeo = new PlaneGeometry(SPRITE_ASPECT, 1)
  spriteGeo.translate(0, 0.5 - 3 / 768, 0)
  ownedGeometries.add(spriteGeo)

  // 共用幾何：腳底柔和接觸影盤
  const shadowGeo = new CircleGeometry(0.5, 24)
  shadowGeo.rotateX(-Math.PI / 2)
  ownedGeometries.add(shadowGeo)

  // 共用幾何：頭頂名牌平面
  const nameplateGeo = new PlaneGeometry(1, 1)
  ownedGeometries.add(nameplateGeo)

  // 共用貼圖：1×1 透明佔位貼圖（防首幀白板並供 SSR 安全退回）與接地影盤貼圖
  const placeholderTex = makeTransparentPlaceholderTexture()
  ownedTextures.add(placeholderTex)

  const shadowTex = makeGroundShadowTexture(64)
  ownedTextures.add(shadowTex)

  const shadowMat = new MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  ownedMaterials.add(shadowMat)

  const npcs: NpcRuntime[] = []
  const dayColor = new Color(DAY_SPRITE_HEX)
  const nightColor = new Color(NIGHT_SPRITE_HEX)
  const dayPlateColor = new Color(DAY_PLATE_HEX)
  const nightPlateColor = new Color(NIGHT_PLATE_HEX)

  for (let i = 0; i < placements.length; i++) {
    const p = placements[i]
    const meta = TOWN_NPC_CATALOG[p.kind]
    const height = p.height ?? defaultHeight
    const showDist = p.showDist ?? defaultShowDist

    const npcRoot = new Group()
    npcRoot.name = `town_npc_${p.id}`
    npcRoot.position.set(p.x, p.y, p.z)
    rootGroup.add(npcRoot)

    // 1. 腳底柔和接地影盤
    const shadowMesh = new Mesh(shadowGeo, shadowMat)
    shadowMesh.name = `town_npc_shadow_${p.id}`
    shadowMesh.position.y = 0.002
    shadowMesh.scale.set(height * 0.46, 1, height * 0.34)
    shadowMesh.castShadow = false
    shadowMesh.receiveShadow = false
    shadowMesh.renderOrder = 1
    shadowMesh.userData.noShadow = true
    shadowMesh.userData.noAo = true
    npcRoot.add(shadowMesh)

    // 2. 旋轉樞軸（平滑面向屋內訪客）
    const facingPivot = new Group()
    facingPivot.name = `town_npc_pivot_${p.id}`
    facingPivot.rotation.y = p.baseYaw
    npcRoot.add(facingPivot)

    // 3. 2:3 透明去背角色立繪平面
    const spriteMat = new MeshBasicMaterial({
      map: placeholderTex,
      color: DAY_SPRITE_HEX,
      alphaTest: SPRITE_ALPHA_TEST,
      side: DoubleSide,
      transparent: false,
      depthWrite: true,
    })
    ownedMaterials.add(spriteMat)

    const kindMats = materialsByKind.get(p.kind)
    if (kindMats) kindMats.push(spriteMat)
    else materialsByKind.set(p.kind, [spriteMat])

    const spriteMesh = new Mesh(spriteGeo, spriteMat)
    spriteMesh.name = `town_npc_sprite_${p.id}`
    spriteMesh.scale.set(height, height, 1)
    spriteMesh.castShadow = false
    spriteMesh.receiveShadow = false
    spriteMesh.userData.noShadow = true
    spriteMesh.userData.noAo = true
    facingPivot.add(spriteMesh)

    // 4. 頭頂懸浮《新楓之谷》經典名牌
    const plateAsset = createNameplateAsset(p.nameZh, placeholderTex, maxAnisotropy)
    if (plateAsset.ownsTexture) {
      ownedTextures.add(plateAsset.texture)
    }

    const nameplateMat = new MeshBasicMaterial({
      map: plateAsset.texture,
      color: DAY_PLATE_HEX,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    })
    ownedMaterials.add(nameplateMat)

    const nameplateBaseY = height * meta.headTopFrac + 0.165
    const nameplateMesh = new Mesh(nameplateGeo, nameplateMat)
    nameplateMesh.name = `town_npc_plate_${p.id}`
    nameplateMesh.position.set(0, nameplateBaseY, 0.012)
    nameplateMesh.scale.set(plateAsset.worldWidth, plateAsset.worldHeight, 1)
    nameplateMesh.castShadow = false
    nameplateMesh.receiveShadow = false
    nameplateMesh.renderOrder = 3
    nameplateMesh.userData.noShadow = true
    nameplateMesh.userData.noAo = true
    facingPivot.add(nameplateMesh)

    npcs.push({
      id: p.id,
      root: npcRoot,
      facingPivot,
      spriteMesh,
      spriteMat,
      shadowMesh,
      nameplateMesh,
      nameplateMat,
      x: p.x,
      y: p.y,
      z: p.z,
      baseYaw: p.baseYaw,
      height,
      showDist,
      nameplateBaseY,
      breathFreq: 2.05 + (i % 3) * 0.17,
      breathPhase: i * 1.37 + 0.4,
      currentYaw: p.baseYaw,
      wasVisible: true,
    })
  }

  // 僅於瀏覽器環境非同步載入實際出現之角色貼圖，具完整 disposed 競態防護
  if (typeof document !== 'undefined' && materialsByKind.size > 0) {
    const loader = new TextureLoader()
    for (const [kind, mats] of materialsByKind) {
      const url = TOWN_NPC_CATALOG[kind].url
      const requestedTex = loader.load(url, (loadedTex: Texture) => {
        if (disposed) {
          if (loadedTex !== requestedTex) loadedTex.dispose()
          return
        }
        loadedTex.colorSpace = SRGBColorSpace
        loadedTex.anisotropy = maxAnisotropy
        loadedTex.wrapS = ClampToEdgeWrapping
        loadedTex.wrapT = ClampToEdgeWrapping
        loadedTex.minFilter = LinearMipmapLinearFilter
        loadedTex.magFilter = LinearFilter
        loadedTex.generateMipmaps = true
        loadedTex.needsUpdate = true
        loadedKindTex.set(kind, loadedTex)
        if (loadedTex !== requestedTex) {
          ownedTextures.add(loadedTex)
        }
        for (const mat of mats) {
          mat.map = loadedTex
          mat.needsUpdate = true
        }
        onTextureLoad?.()
      })
      requestedTex.colorSpace = SRGBColorSpace
      ownedTextures.add(requestedTex)
      loadedKindTex.set(kind, requestedTex)
    }
  }

  return {
    group: rootGroup,
    update(
      t: number,
      paused: boolean,
      night: boolean,
      cameraPos?: { x: number; y: number; z: number },
    ): void {
      if (disposed) return

      const dt = lastT === null || t <= lastT ? 1 / 60 : clamp(t - lastT, 0.001, 0.1)
      lastT = t
      if (!paused) {
        animTime += dt
      }

      // 夜間維持溫暖室內燭光可辨識色調，絕不變黑影
      shadowMat.opacity = night ? 0.62 : 0.76
      const baseSpriteColor = night ? nightColor : dayColor
      const basePlateColor = night ? nightPlateColor : dayPlateColor
      const turnAlpha = 1 - Math.exp(-LOOK_DAMP_RATE * dt)

      for (let i = 0; i < npcs.length; i++) {
        const npc = npcs[i]
        let dist = Infinity

        if (cameraPos) {
          const dx = cameraPos.x - npc.x
          const dy = cameraPos.y - (npc.y + npc.height * 0.5)
          const dz = cameraPos.z - npc.z
          dist = Math.hypot(dx, dy, dz)

          if (dist > npc.showDist) {
            npc.root.visible = false
            npc.wasVisible = false
            continue
          }
          npc.root.visible = true

          // 以屋內原始朝向為中心，限制立繪兩側掃過的範圍。
          const planarDistSq = dx * dx + dz * dz
          const turn = dist < lookAtDist && planarDistSq > 1e-4
            ? wrapAngleDelta(Math.atan2(dx, dz) - npc.baseYaw)
            : 0
          const targetYaw = npc.baseYaw + clamp(turn, -0.58, 0.58)

          if (!npc.wasVisible) {
            npc.currentYaw = targetYaw
            npc.facingPivot.rotation.y = targetYaw
          } else if (!paused) {
            const delta = wrapAngleDelta(targetYaw - npc.currentYaw)
            npc.currentYaw =
              Math.abs(delta) < 1e-4 ? targetYaw : npc.currentYaw + delta * turnAlpha
            npc.facingPivot.rotation.y = npc.currentYaw
          }
          npc.wasVisible = true
        } else {
          npc.root.visible = true
          if (!paused) {
            const delta = wrapAngleDelta(npc.baseYaw - npc.currentYaw)
            npc.currentYaw =
              Math.abs(delta) < 1e-4 ? npc.baseYaw : npc.currentYaw + delta * turnAlpha
            npc.facingPivot.rotation.y = npc.currentYaw
          }
          npc.wasVisible = true
        }

        // 溫和呼吸起伏（±1.2% scale.y，原點固定於腳底零懸空）與懸浮名牌柔動
        const wave = Math.sin(animTime * npc.breathFreq + npc.breathPhase)
        const scaleY = npc.height * (1 + BREATH_AMP * wave)
        const scaleX = npc.height * (1 - BREATH_AMP * 0.25 * wave)
        npc.spriteMesh.scale.set(scaleX, scaleY, 1)
        npc.nameplateMesh.position.y =
          npc.nameplateBaseY + 0.009 * Math.sin(animTime * npc.breathFreq + npc.breathPhase - 0.4)

        // 夜間室內暖燭火微光呼吸，維持溫馨清晰立體感
        if (night) {
          const candleFlicker = 0.988 + 0.012 * Math.sin(animTime * 3.1 + npc.breathPhase)
          npc.spriteMat.color.copy(baseSpriteColor).multiplyScalar(candleFlicker)
        } else {
          npc.spriteMat.color.copy(baseSpriteColor)
        }
        npc.nameplateMat.color.copy(basePlateColor)
      }
    },
    dispose(): void {
      if (disposed) return
      disposed = true

      for (const npc of npcs) {
        npc.spriteMesh.removeFromParent()
        npc.nameplateMesh.removeFromParent()
        npc.facingPivot.removeFromParent()
        npc.shadowMesh.removeFromParent()
        npc.root.removeFromParent()
      }
      npcs.length = 0
      materialsByKind.clear()
      rootGroup.removeFromParent()

      for (const geo of ownedGeometries) geo.dispose()
      ownedGeometries.clear()
      for (const mat of ownedMaterials) mat.dispose()
      ownedMaterials.clear()
      for (const tex of ownedTextures) tex.dispose()
      ownedTextures.clear()
      loadedKindTex.clear()
    },
  }
}
