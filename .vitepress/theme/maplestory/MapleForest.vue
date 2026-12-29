<script setup lang="ts">
import type { BodyType, PlayerOutfitId } from './components/forestPlayerAvatar'
import type { HoyoungOutfitId } from './components/forestCabinBed'
import { FOREST_FPS, FOREST_RESULT_FPS, forestSampleMs } from './components/forestGovernor'
import { selectBackgroundTheme } from '../background/themes'
import { computed, inject, onMounted, onUnmounted, ref, shallowReactive, useId, watch, type Ref } from 'vue'
import { forestGlassLens } from './forestGlassLens'
import { useData, useRoute } from 'vitepress'
import { ArrowBigUpDash, ChevronRight, Footprints, RotateCcw, ArrowDown, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUp, CloudSun, Compass, PersonStanding, Eye, EyeOff, Heart, Maximize2, Pause, Play, Save, Volume2, VolumeX, X } from 'lucide-vue-next'
import { decodeForestSaveCode, encodeForestSaveCode } from './forestSaveCode'
import { createHearthAudio } from './components/forestHearthAudio'
import { CABIN_DESK_CHAIR } from './components/forestCabinDesk'
import type { ForestScene, Backdrop, Weather, NearbyNpcInfo, NearbyMonsterInfo, NearbyCrateInfo, ShopCrateInfo, OutdoorPotionInfo, ActiveBossInfo } from './components/forestScene'
import type { BossSkillSpec } from './components/forestBoss'
import { canopyPoint, lowerPoint } from './components/forestBridges'
import { WEST_LADDER_RANGE, LEFT_FORK, LEFT_LADDER_MAX, LEFT_LADDER_MIN, LEFT_LADDER_STOP } from './components/forestVillage'

// 工具頁提供的控制列位置；其他頁面為空，控制列固定在左下角。
const controlsSlot = inject<Ref<HTMLElement | null>>('mapleForestControls')!
const route = useRoute()
const { isDark, lang, page } = useData()
const en = computed(() => lang.value.startsWith('en'))
const canvas = ref<HTMLCanvasElement>()
const viewer = ref<HTMLDialogElement>()
const viewTools = ref<HTMLElement>()
const dpadRef = ref<HTMLElement>()
const dpadPressed = shallowReactive<Record<string, boolean>>({
  ArrowUp: false,
  ArrowDown: false,
  ArrowLeft: false,
  ArrowRight: false,
})
let dpadPointerId: number | null = null
const dpadKeys = new Set<string>()
const exploring = ref(false)
const cleanView = ref(false)
const cameraMode = ref<'first' | 'third'>('third')
const cameraLabel = computed(() => cameraMode.value === 'first'
  ? (en.value ? 'Switch to third person (V)' : '切換第三人稱 (V)')
  : (en.value ? 'Switch to first person (V)' : '切換第一人稱 (V)'))
const tigerModes = [
  { id: 'cloud', icon: '☁️', zh: '乘雲', en: 'Ride a cloud', toast: '虎影乘雲跟上來啦！' },
  { id: 'walk', icon: '🚶', zh: '走路', en: 'Walk', toast: '虎影陪你一起散步！' },
  { id: 'lounge', icon: '☕', zh: '看電視', en: 'Watch TV', toast: '虎影留在家喝咖啡看電視，等你回來！' },
] as const
const tigerMode = ref<typeof tigerModes[number]>(tigerModes[0])
const bearMode = ref<'follow' | 'lounge'>('follow')
const nextTigerMode = computed(() => tigerModes[(tigerModes.findIndex(mode => mode.id === tigerMode.value.id) + 1) % tigerModes.length])
const tigerLabel = computed(() => en.value
  ? 'Hoyoung: ' + tigerMode.value.en + ' → ' + nextTigerMode.value.en
  : '虎影目前在' + tigerMode.value.zh + '，點擊切換至' + nextTigerMode.value.zh)
function selectTigerMode(mode: typeof tigerModes[number]) {
  tigerMode.value = mode
  scene?.setHoyoungMode(mode.id)
  showToast(mode.icon + ' ' + (en.value ? 'Hoyoung: ' + mode.en : mode.toast))
  if (paused.value) refresh()
}
function toggleCompanionMode() {
  if (!tigerActive.value) return selectTigerMode(nextTigerMode.value)
  bearMode.value = bearMode.value === 'follow' ? 'lounge' : 'follow'
  showToast(bearMode.value === 'lounge'
    ? (en.value ? '☕ HolyBear is home watching TV with coffee!' : '☕ 聖小熊先回小屋客廳坐沙發看電視喝咖啡囉！')
    : (en.value ? '🚶 HolyBear is back by your side!' : '🚶 聖小熊從沙發起身，拿好鐮刀跟在你旁邊囉！'))
}
const wardrobeOpen = ref(false)
const playerShowWeapon = ref(true)
const playerAnkleCharm = ref(true)
const playerOutfit = ref<PlayerOutfitId>('default')
const playerVariantMode = ref<'auto' | 'ice' | 'purple'>('auto')
const playerBodyType = ref<BodyType>('toned')
const hoyoungOutfit = ref<HoyoungOutfitId>('default')
const hoyoungShowWeapon = ref(true)
const hoyoungBodyType = ref<BodyType>('toned')
const bodyTypes = [['toned', '精實', 'Toned'], ['soft', '柔軟', 'Soft']] as const
const playerStyles = [['default', '日常服', 'Everyday'], ['beginner', '初心者', 'Tunic'], ['paladin', '聖騎士', 'Plate'], ['boxers', '🩲 小熊四角褲', '🩲 Bear boxers'], ['whiteBriefs', '🩲 純白三角褲', '🩲 White Briefs']] as const
const tigerStyles = [['default', '道袍', 'Robe'], ['bandage', '🩹 繃帶 +4', '🩹 Wraps +4'], ['boxers', '🩲 四角褲', '🩲 Boxers'], ['whiteBriefs', '🩲 純白三角褲', '🩲 White Briefs']] as const
function toggleCamera() {
  cameraMode.value = cameraMode.value === 'first' ? 'third' : 'first'
}
const toolbarOpen = ref(false)
const toolbarLabel = computed(() => toolbarOpen.value
  ? (en.value ? 'Collapse scene controls' : '收合場景控制')
  : (en.value ? 'Expand scene controls' : '展開場景控制'))
const hearthAudio = createHearthAudio()
let hearthSuspendTimer: number | undefined
let hearthNeedsSuspend = false
function silenceHearth() {
  hearthAudio.update(performance.now() / 1000, 99, false, 0)
}
const thunderEnabled = ref(false)
let thunderAudio: AudioContext | undefined
let rumble: AudioBufferSourceNode | undefined
function stopThunder() {
  rumble?.stop()
  rumble = undefined
}
async function toggleThunder() {
  if (thunderEnabled.value) {
    stopThunder()
    thunderEnabled.value = false
    return
  }
  if (!window.AudioContext) return
  thunderAudio ??= new AudioContext()
  await thunderAudio.resume()
  thunderEnabled.value = thunderAudio.state === 'running'
}
function playThunder() {
  const ctx = thunderAudio
  if (!thunderEnabled.value || !ctx || ctx.state !== 'running' || document.hidden) return
  stopThunder()
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const low = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  const start = ctx.currentTime + .65 + Math.random() * .85
  low.type = 'lowpass'
  low.frequency.setValueAtTime(470, start)
  low.frequency.exponentialRampToValueAtTime(85, start + 1.8)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(.78, start + .08)
  gain.gain.exponentialRampToValueAtTime(.24, start + .48)
  gain.gain.linearRampToValueAtTime(.48, start + .81)
  gain.gain.exponentialRampToValueAtTime(.001, start + 3.95)
  source.connect(low).connect(gain).connect(ctx.destination)
  source.start(start)
  rumble = source
}
const weather = ref<Weather>('auto')
const fixedNight = computed(() => {
  if (weather.value === 'starry') return true
  if (['sunny', 'sunset', 'clear'].includes(weather.value)) return false
  return null
})
const darkScene = computed(() => fixedNight.value ?? isDark.value)
function onAutoAppearance() { weather.value = 'auto' }
function onManualAppearance(event: Event) {
  const dark = (event as CustomEvent<boolean>).detail
  if (fixedNight.value !== null && fixedNight.value !== dark) weather.value = 'auto'
}
const props = defineProps<{ henesys: boolean }>()
const backdrop = computed<Backdrop>(() => props.henesys ? 'henesys' : 'forest')
const walkLabel = computed(() => props.henesys ? (en.value ? 'Henesys walk' : '弓箭手村漫遊') : (en.value ? 'Forest walk' : '森林漫遊'))
const destination = ref(0)
const encounter = ref('')
const choosing = ref(false)
const level = ref<'upper' | 'lower' | ''>('')
let motion: MediaQueryList
const paused = ref(false)
const available = ref(false)
const emit = defineEmits<{ ready: [], unavailable: [] }>()
let scene: ForestScene | undefined
const injuries = ref(0)
const activeCharacter = ref<'holybear' | 'hoyoung'>('holybear')
const sittingSofa = ref(false)
const sittingDesk = ref(false)
const tigerActive = computed(() => activeCharacter.value === 'hoyoung')
const hoyoungAssist = ref(true)
const companionName = computed(() => tigerActive.value ? (en.value ? 'HolyBear' : '聖小熊') : (en.value ? 'Hoyoung' : '虎影'))
const assistLabel = computed(() => companionName.value + (hoyoungAssist.value
  ? (en.value ? ' · Stop assisting' : '（點擊停手）')
  : (en.value ? ' · Start assisting' : '（點擊幫打）')))
function isBareOutfit(o: PlayerOutfitId | HoyoungOutfitId) {
  return o === 'boxers' || o === 'whiteBriefs'
}
const leaderOutfit = computed(() => tigerActive.value ? hoyoungOutfit.value : playerOutfit.value)
const companionOutfit = computed(() => tigerActive.value ? playerOutfit.value : hoyoungOutfit.value)
const leaderBare = computed(() => isBareOutfit(leaderOutfit.value))
const companionBare = computed(() => isBareOutfit(companionOutfit.value))
function pants(outfit: PlayerOutfitId | HoyoungOutfitId, tiger: boolean) {
  return outfit === 'whiteBriefs' ? { pantsZh: '純白三角褲', pantsEn: 'white briefs' }
    : tiger ? { pantsZh: '虎紋四角褲', pantsEn: 'tiger-striped boxers' }
    : { pantsZh: '小熊四角褲', pantsEn: 'bear boxers' }
}
const leaderPants = computed(() => pants(leaderOutfit.value, tigerActive.value))
const hoyoungMaxHearts = 4
const hoyoungInjuries = ref(0)
const hoyoungCurrentHearts = computed(() => Math.max(0, hoyoungMaxHearts - hoyoungInjuries.value))
const bandageBonus = computed(() => hoyoungOutfit.value === 'bandage' ? 4 : 0)
let companionHurtCooldown = 0
let relayProtection = 0
const iceCooldown = ref(0)
const tempestCooldown = ref(0)
const skillCooldown = computed(() => Math.ceil(tigerActive.value ? tempestCooldown.value : iceCooldown.value))
let tempestHits = 0
let tempestTimer = 0
let hearthBurnIn: number | null = null
let coldHearthNotified = false
const lastSafePos = { x: 0, z: 0, feetY: 0, eyeOffset: 1.48 }
const cloudRescue = shallowReactive({ active: false, elapsed: 0, startX: 0, startY: 0, startZ: 0 })
const lightHurt = ref(false)
const nearbyNpc = ref<NearbyNpcInfo | null>(null)
const nearHearth = ref(false)
const hearthFrozen = ref(false)
const nearBed = ref(false)
const nearSofa = ref(false)
const nearDeskChair = ref(false)
const hearthShortcut = computed(() => nearHearth.value && (hearthFrozen.value || (!nearSofa.value && !nearDeskChair.value)))
const deskShortcut = computed(() => nearDeskChair.value && !hearthShortcut.value && (!nearSofa.value ||
  Math.hypot(walk.x - CABIN_DESK_CHAIR.x, walk.z - CABIN_DESK_CHAIR.z) < Math.hypot(walk.x + 1.54, walk.z - 6.76)))
const sofaShortcut = computed(() => nearSofa.value && !hearthShortcut.value && !deskShortcut.value)
let sofaHealTimer: number | undefined
let sofaYaw = 0, sofaPitch = 0
let deskHealTimer: number | undefined
let deskPrevX = 0, deskPrevZ = 0, deskYaw = 0, deskPitch = 0, deskTypeIdx = 0
const nearWardrobe = ref(false)
function toggleWardrobe() {
  if (nearWardrobe.value) wardrobeOpen.value = !wardrobeOpen.value
}
const sleeping = ref(false)
const bedBlanketOpen = ref(false)
let sleepHealTimer: number | undefined
const nearTelescope = ref(false)
const telescopeOpen = ref(false)
const scopeZoomIdx = ref(0)
const scopeAzimuth = ref(0)
const scopeElevation = ref(0)
const SCOPE_PITCH_LIMIT = 1.45
const SCOPE_ZOOMS = [
  { get label() { return en.value ? 'Wide' : '全景' }, fov: 54 },
  { label: '2×', fov: 34 },
  { label: '4×', fov: 18 },
  { label: '8×', fov: 9.5 },
] as const
const SCOPE_TARGETS = [
  { zh: '🏘️ 弓箭手村', en: '🏘️ Henesys', pos: [4, 2.5, 25], zoom: 0 },
  { zh: '🏠 聖小熊小屋', en: '🏠 HolyBear Cabin', pos: [0, 5.5, 5.55], zoom: 2 },
  { zh: '🎪 自由市場', en: '🎪 Free Market', pos: [-12.5, 2.2, 34.8], zoom: 2 },
  { zh: '🌳 樹屋村落', en: '🌳 Treehouses', pos: [0.6, 2.3, 0.6], zoom: 1 },
  { zh: '🔥 深林霧境', en: '🔥 Deep Forest', pos: [0, 2.5, -50], zoom: 2 },
  { zh: '✨ 星象天幕', en: '✨ Starry Sky', get pos() { return [-2, scene!.MAGIC_LIBRARY_TELESCOPE_VIEW.y + 24, -55] as const }, zoom: 1 },
] as const
let savedScopeLook: { x: number; y: number } | null = null
const nearbyMonster = ref<NearbyMonsterInfo | null>(null)
const nearbyShopCrate = ref<ShopCrateInfo | null>(null)
const nearbyOutdoorPotion = ref<OutdoorPotionInfo | null>(null)
const caughtWeaponStealing = ref(false)
const caughtPotionStealing = ref(false)
const nearbyCrate = ref<NearbyCrateInfo | null>(null)
const activeNpc = ref<NearbyNpcInfo | null>(null)
const activeBoss = ref<ActiveBossInfo | null>(null)
const bossHp = ref(0)
const bossMaxHp = ref(0)
const bossIndex = ref(-1)
const bossWindup = ref(0) // > 0 表示 BOSS 正在詠唱必殺技（倒數秒數）
const bossWindupMax = ref(2.1)
const bossCooldown = ref(3.4)
const currentSkill = ref<BossSkillSpec | null>(null)
const bossPhase2 = computed(() => activeBoss.value !== null && bossMaxHp.value > 0 && bossHp.value <= bossMaxHp.value * 0.4)
type Defeat = {
  zh: string; en: string; skillZh?: string; skillEn?: string
  skillKind?: BossSkillSpec['kind'] | 'lethal' | 'mob' | 'boxersMushroom' | 'boxersBoss' | 'hearthBurn'
  victim?: 'holybear' | 'hoyoung'; bothBoxers?: boolean
}
const defeatedBy = ref<Defeat>({ zh: '黑魔法師', en: 'the Black Mage' })
let lastAttackMs = 0
let lastBossHitMs = 0
let lastTouchDmgMs = 0
let skillSeq = 0

// ===== 《新楓之谷》楓幣經濟、裝備商店、藥水背包與任務賞金系統 =====
const RPG_STORAGE_KEY = 'hb-forest-rpg-v1'
interface GearItem {
  readonly id: string
  readonly slot: 'weapon' | 'armor'
  readonly icon: string
  readonly zh: string
  readonly en: string
  readonly descZh: string
  readonly descEn: string
  readonly price: number
}
interface ShopGearItem extends GearItem {
  readonly buyLine: Line
}
interface ShopPotionItem {
  readonly id: 'redPotion' | 'bluePotion' | 'elixir' | 'heartContainer'
  readonly icon: string
  readonly zh: string
  readonly en: string
  readonly descZh: string
  readonly descEn: string
  readonly price: number
  readonly buyLine: Line
}
const CRATE_STARTER_GEAR: readonly GearItem[] = [
  {
    id: 'beginnerSword', slot: 'weapon', icon: '🗡️', zh: '初心者木劍', en: "Beginner's Wooden Sword", price: 0,
    descZh: '攻擊 15・暴擊 10%・掉幣 +10%・移速 +4%（木箱彩蛋）',
    descEn: '15 ATK · 10% Crit · +10% Mesos · +4% Speed (Crate Easter Egg)',
  },
  {
    id: 'beginnerTunic', slot: 'armor', icon: '👕', zh: '初心者白T＆藍牛仔褲', en: "Beginner's Tee & Jeans", price: 0,
    descZh: '移速 +8%・跳躍 +5%・小怪 25% 格擋・耐摔 4.2m（木箱彩蛋）',
    descEn: '+8% Speed · +5% Jump · 25% Mob Block · 4.2m Safe Fall (Crate Easter Egg)',
  },
]
const WEAPON_SHOP_ITEMS: readonly ShopGearItem[] = [
  {
    id: 'mapleSword', slot: 'weapon', icon: '⚔️', zh: '楓葉之劍', en: 'Maple Sword',
    descZh: '攻擊 28（破綠水靈／粉豆防）・掉幣 +20%・移速 +8%', descEn: '28 ATK · +20% Mesos · +8% Speed', price: 3500,
    buyLine: ['好眼光！這把楓葉之劍攻擊 28，能輕鬆破開守護天使綠水靈與粉豆的護甲！', 'Fine choice! 28 ATK breaks Slime & Pink Bean armor with +20% Mesos and +8% speed!'],
  },
  {
    id: 'elvenBow', slot: 'weapon', icon: '🏹', zh: '精靈獵人長弓', en: 'Elven Longbow',
    descZh: '攻擊 38・遠程 16.5m（破炎魔／黑龍防）・掉幣 +25%・跳躍 +12%', descEn: '38 ATK · 16.5m Range · +25% Mesos · +12% Jump', price: 7500,
    buyLine: ['弓箭手村傳家神弓！38 攻加超遠 16.5m 射程，拉打殘暴炎魔與暗黑龍王最順手！', '38 ATK and 16.5m kiting range—ideal for Zakum and Horntail!'],
  },
  {
    id: 'featherBoots', slot: 'armor', icon: '👢', zh: '飛羽輕旅戰靴', en: 'Feather Boots',
    descZh: '移速大幅提升 +18%（閃避左右火柱＆後退神裝！）', descEn: '+18% Speed (Dodging boss lanes!)', price: 4500,
    buyLine: ['穿上這雙飛羽戰靴，閃避炎魔左右火柱與黑龍吐息再也不會慢半拍！', 'With +18% speed, sidestepping flame pillars and sky barrages feels effortless!'],
  },
  {
    id: 'paladinPlate', slot: 'armor', icon: '🛡️', zh: '白銀聖騎士鎧甲', en: 'Silversteel Plate',
    descZh: '+1 護甲心・BOSS 必殺技減傷 -1 心・小怪 50% 格擋・耐摔 5.4m', descEn: '+1 Heart · -1 Boss DMG · 50% Mob Block · 5.4m Safe Fall', price: 12000,
    buyLine: ['這套百煉銀鋼鎧甲不只多 1 顆心，連 BOSS 重擊都能直接減免 1 顆心傷害！', 'Silversteel Plate grants +1 Heart and reduces heavy boss hits by 1 Heart!'],
  },
  {
    id: 'workGlove', slot: 'weapon', icon: '🧤', zh: '+10攻 工地手套', en: '+10 ATK Work Gloves',
    descZh: '攻擊 66・32% 高暴擊（破露希妲／黑魔法師高防！）・掉幣 +40%', descEn: '66 ATK · 32% Crit (Pierces Lucid/Black Mage!) · +40% Mesos', price: 25000,
    buyLine: ['內行人！！66 攻配 32% 超高暴擊，全維多利亞島唯有這雙傳說工地手套能貫穿黑魔法師 40 護甲！', '66 ATK & 32% crit—the legendary gloves built to shatter Lucid and the Black Mage’s armor!'],
  },
]
const POTION_SHOP_ITEMS: readonly ShopPotionItem[] = [
  {
    id: 'redPotion', icon: '🧪', zh: '紅色藥水', en: 'Red Potion',
    descZh: '按 H 幫兩人各恢復 2 顆心，可救起倒地夥伴', descEn: 'Press H to heal both heroes by 2 hearts and revive a fallen partner', price: 80,
    buyLine: ['紅色藥水收好囉！在外面不小心受傷時，按 H 或點愛心旁的按鈕就能幫兩人各補兩顆心！', 'Red Potion packed! Press H anytime you get hurt!'],
  },
  {
    id: 'bluePotion', icon: '💧', zh: '藍色藥水', en: 'Blue Potion',
    descZh: '立即飲用・60 秒輕身疾走 (+16% 速)', descEn: 'Drink now · 60s +16% Speed buff', price: 200,
    buyLine: ['咕嚕咕嚕～魔力滿滿！接下來 60 秒腳步會變得超輕盈喔！', 'Refreshing! You feel light on your feet (+16% speed for 60s)!'],
  },
  {
    id: 'elixir', icon: '✨', zh: '萬能療傷藥', en: 'All-Cure Elixir',
    descZh: '補滿愛心＋90 秒疾走與輕跳雙祝福', descEn: 'Full heal + 90s Speed & Jump buff', price: 600,
    buyLine: ['萬能藥一飲而盡！傷痛全消，還附帶 90 秒風行與跳躍祝福！', 'All-Cure Elixir worked wonders—full hearts plus 90s speed & jump blessing!'],
  },
  {
    id: 'heartContainer', icon: '💖', zh: '心之容器（限購 2 顆）', en: 'Heart Container (Max 2)',
    descZh: '永久擴充 +1 顆最大愛心上限並補滿血！', descEn: 'Permanently +1 Max Heart & full heal!', price: 8000,
    buyLine: ['一道聖光照耀全身——最大愛心上限永久 +1 顆，生命力全部充滿啦！', 'A golden glow surrounds you—Max Hearts permanently increased by +1!'],
  },
]

const mesos = ref(300)
const ownedGear = ref<string[]>([])
const ALL_GEAR_ITEMS = [...CRATE_STARTER_GEAR, ...WEAPON_SHOP_ITEMS]
const visibleGear = computed(() => [
  ...WEAPON_SHOP_ITEMS,
  ...CRATE_STARTER_GEAR.filter(item => ownedGear.value.includes(item.id)),
])
const equippedWeapon = ref('')
const equippedArmor = ref('')
const redPotions = ref(1)
const bonusHearts = ref(0) // 薩爾達式永久心之容器擴充數（首殺 6 大王最高 +6、商店限購 +2）
const shopHeartsBought = ref(0)
const defeatedBossKeys = ref<string[]>([])
const claimedRewards = ref<string[]>([])
const passThroughMobs = ref(true) // 允許直接走路略過未激怒小怪不扣血（可一鍵切換為經典碰怪扣血）
const speedBuffUntil = ref(0)
const jumpBuffUntil = ref(0)
const fmDividendCooldown = ref(0)
const shopMode = ref<'none' | 'weapon' | 'potion'>('none')
const saveModalOpen = ref(false)
const importCodeInput = ref('')
const saveFeedback = ref<{ ok: boolean; text: string } | null>(null)
const exportSaveCode = computed(() => {
  if (!saveModalOpen.value) return ''
  return encodeForestSaveCode({
    mesos: mesos.value,
    ownedGear: ownedGear.value,
    equippedWeapon: equippedWeapon.value,
    equippedArmor: equippedArmor.value,
    redPotions: redPotions.value,
    bonusHearts: bonusHearts.value,
    shopHeartsBought: shopHeartsBought.value,
    defeatedBossKeys: defeatedBossKeys.value,
    claimedRewards: claimedRewards.value,
    passThroughMobs: passThroughMobs.value,
  })
})
function openSaveModal() {
  stop()
  saveFeedback.value = null
  importCodeInput.value = ''
  saveModalOpen.value = true
}
function closeSaveModal() {
  saveModalOpen.value = false
  saveFeedback.value = null
}
async function copySaveCode() {
  const code = exportSaveCode.value
  if (!code) return
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(code)
    } else {
      const ta = document.createElement('textarea')
      ta.value = code
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    saveFeedback.value = { ok: true, text: en.value ? 'Copied save code! Paste it on another device to restore.' : '已複製存檔碼！貼到其他裝置或瀏覽器即可還原進度。' }
    showToast(en.value ? '📋 Save code copied!' : '📋 已複製存檔碼！')
  } catch {
    saveFeedback.value = { ok: false, text: en.value ? 'Auto-copy blocked—please select and copy the code above.' : '瀏覽器阻擋自動複製，請直接點選上方存檔碼手動複製。' }
  }
}
function applyImportSaveCode() {
  const res = decodeForestSaveCode(importCodeInput.value)
  if (!res.ok) {
    const msg = res.reason === 'empty'
      ? (en.value ? 'Please paste a save code first.' : '請先貼上 HB1-... 存檔碼。')
      : res.reason === 'checksum'
      ? (en.value ? 'Save code checksum mismatch—make sure nothing was cut off or edited.' : '存檔碼校驗失敗：可能漏字或被修改，請確認完整貼上。')
      : (en.value ? 'Invalid save code format (must start with HB1-).' : '存檔碼格式無效（須以 HB1- 開頭）。')
    saveFeedback.value = { ok: false, text: msg }
    return
  }
  const d = res.data
  caughtWeaponStealing.value = caughtPotionStealing.value = false
  mesos.value = d.mesos
  ownedGear.value = d.ownedGear
  equippedWeapon.value = d.equippedWeapon
  equippedArmor.value = d.equippedArmor
  redPotions.value = d.redPotions
  bonusHearts.value = d.bonusHearts
  shopHeartsBought.value = d.shopHeartsBought
  defeatedBossKeys.value = d.defeatedBossKeys
  claimedRewards.value = d.claimedRewards
  passThroughMobs.value = d.passThroughMobs
  resetParty()
  saveRpg()
  closeSaveModal()
  showToast(en.value ? `✅ Save restored! 💰 ${d.mesos.toLocaleString()} Mesos` : `✅ 存檔匯入成功！💰 ${d.mesos.toLocaleString()} 楓幣`)
}
const qualityNotice = ref('')
let noticeTimer: ReturnType<typeof setTimeout> | undefined
const toastText = ref('')
let toastTimer: ReturnType<typeof setTimeout> | undefined

function showToast(msg: string) {
  toastText.value = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toastText.value = '' }, 3200)
}
function saveRpg() {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(RPG_STORAGE_KEY, JSON.stringify({
      mesos: mesos.value,
      ownedGear: ownedGear.value,
      equippedWeapon: equippedWeapon.value,
      equippedArmor: equippedArmor.value,
      redPotions: redPotions.value,
      bonusHearts: bonusHearts.value,
      shopHeartsBought: shopHeartsBought.value,
      defeatedBossKeys: defeatedBossKeys.value,
      claimedRewards: claimedRewards.value,
      passThroughMobs: passThroughMobs.value,
    }))
  } catch { /* ignore quota */ }
}
function loadRpg() {
  if (typeof localStorage === 'undefined') return
  try {
    const raw = localStorage.getItem(RPG_STORAGE_KEY)
    if (!raw) return
    const d = JSON.parse(raw)
    if (typeof d.mesos === 'number' && Number.isFinite(d.mesos)) mesos.value = Math.max(0, Math.round(d.mesos))
    if (Array.isArray(d.ownedGear)) ownedGear.value = d.ownedGear.filter((x: unknown): x is string => typeof x === 'string')
    if (typeof d.equippedWeapon === 'string') equippedWeapon.value = d.equippedWeapon
    if (typeof d.equippedArmor === 'string') equippedArmor.value = d.equippedArmor
    if (typeof d.redPotions === 'number' && Number.isFinite(d.redPotions)) redPotions.value = Math.max(0, Math.round(d.redPotions))
    if (typeof d.bonusHearts === 'number' && Number.isFinite(d.bonusHearts)) bonusHearts.value = Math.max(0, Math.min(8, Math.round(d.bonusHearts)))
    if (typeof d.shopHeartsBought === 'number' && Number.isFinite(d.shopHeartsBought)) shopHeartsBought.value = Math.max(0, Math.min(2, Math.round(d.shopHeartsBought)))
    if (Array.isArray(d.defeatedBossKeys)) defeatedBossKeys.value = d.defeatedBossKeys.filter((x: unknown): x is string => typeof x === 'string')
    if (Array.isArray(d.claimedRewards)) claimedRewards.value = d.claimedRewards.filter((x: unknown): x is string => typeof x === 'string')
    if (typeof d.passThroughMobs === 'boolean') passThroughMobs.value = d.passThroughMobs
  } catch { /* ignore corrupt */ }
}
function togglePassThroughMobs() {
  passThroughMobs.value = !passThroughMobs.value
  saveRpg()
  showToast(passThroughMobs.value
    ? (en.value ? '🕊️ Safe Walk ON: Walk past peaceful mobs with 0 DMG (aggroed mobs still chase!)' : '🕊️ 略過小怪開啟：直接走路經過和平怪物不扣血（主動開打仍會追蹤反擊！）')
    : (en.value ? '⚔️ Classic Contact DMG ON: Walking into patrolling mobs deals damage!' : '⚔️ 經典碰傷模式：走路直接碰到任何巡邏怪物都會扣血！'))
}
const maxHearts = computed(() => 2 + bonusHearts.value + (equippedArmor.value === 'paladinPlate' ? 1 : 0))
const currentHearts = computed(() => Math.max(0, Math.round((maxHearts.value - injuries.value) * 4) / 4))
const activeHearts = computed(() => tigerActive.value ? hoyoungCurrentHearts.value : currentHearts.value)
const activeMaxHearts = computed(() => tigerActive.value ? hoyoungMaxHearts : maxHearts.value)
const canDrink = computed(() => redPotions.value > 0 && (injuries.value > 0 || hoyoungInjuries.value > 0 || tigerActive.value))
const resting = computed(() => sleeping.value || sittingSofa.value || sittingDesk.value)
const canSwitch = computed(() => currentHearts.value > 0 && hoyoungCurrentHearts.value > 0 && !resting.value && !locked.value)
const companionHearts = computed(() => tigerActive.value ? currentHearts.value : hoyoungCurrentHearts.value)
const lounging = computed(() => tigerActive.value ? bearMode.value === 'lounge' : tigerMode.value.id === 'lounge')
const switchLabel = computed(() => {
  const leader = tigerActive.value ? (en.value ? 'Hoyoung' : '虎影') : (en.value ? 'HolyBear' : '聖小熊')
  const status = !companionHearts.value ? (en.value ? ' resting' : '休養中') : lounging.value ? (en.value ? ' watching TV' : '在家看電視') : (en.value ? ' following' : '跟隨')
  return en.value ? `Swap leaders (Tab) · ${leader} leads, ${companionName.value}${status}`
    : `切換領隊／互換站位 (Tab)：目前由${leader}領隊（${companionName.value}${status}）`
})
const companionLabel = computed(() => !tigerActive.value ? tigerLabel.value : lounging.value
  ? (en.value ? 'HolyBear · Come along' : '聖小熊在家看電視，點擊召回陪走')
  : (en.value ? 'HolyBear · Go home for TV and coffee' : '聖小熊跟隨中，點擊回家看電視喝咖啡'))
const companionFollowing = computed(() => companionHearts.value > 0 && !lounging.value &&
  !resting.value && !locked.value && !activeNpc.value && !telescopeOpen.value)
const peaceful = computed(() => !hoyoungAssist.value || !companionFollowing.value || passThroughMobs.value ||
  !(tigerActive.value ? playerShowWeapon.value : hoyoungShowWeapon.value))
watch(currentHearts, hp => scene?.setHolyBearDown(hp <= 0), { flush: 'sync' })
watch(activeCharacter, char => scene?.setActiveCharacter(char), { flush: 'sync' })
watch(hoyoungCurrentHearts, hp => scene?.setHoyoungDown(hp <= 0), { flush: 'sync' })

function switchCharacter() {
  if (!canSwitch.value) return
  activeCharacter.value = tigerActive.value ? 'holybear' : 'hoyoung'
  if (paused.value) refresh()
}
function relay() {
  clearTimeout(walkTimer)
  walkState.value = 'ready'
  lightHurt.value = false
  relayProtection = 1.5
  if (tigerActive.value) {
    activeCharacter.value = 'holybear'
    showToast(en.value ? '🐻 HolyBear takes over!' : '🐻 虎影力竭，聖小熊接力上陣！')
    return
  }
  activeCharacter.value = 'hoyoung'
  showToast(en.value ? '🔥 HolyBear fell! Hoyoung takes over! X Blade · Z Tempest · H Revive' : '🔥 聖小熊力竭倒下！🐯 虎影駕著筋斗雲接力上陣！（X 扇刃 · Z 捲雲暴風 · H 喝水救小熊）')
}
function resetParty() {
  injuries.value = hoyoungInjuries.value = 0
  activeCharacter.value = 'holybear'
  companionHurtCooldown = relayProtection = tempestHits = tempestTimer = 0
  iceCooldown.value = tempestCooldown.value = 0
  hearthBurnIn = null
  coldHearthNotified = false
  lightHurt.value = false
  lastTouchDmgMs = -Infinity
  if (cloudRescue.active) scene?.setCloudRescue(false)
  cloudRescue.active = false
  scene?.clearCombatSkills()
}
function hurtFollower(damage: number) {
  companionHurtCooldown = 1.6
  if (tigerActive.value) {
    injuries.value = Math.min(maxHearts.value, injuries.value + damage)
    if (!currentHearts.value) showToast(en.value ? '🐻 HolyBear went home to rest. Use a Red Potion or sleep to recover!' : '🐻 聖小熊體力耗盡，先回小屋休息了！（喝紅水或回家睡覺恢復）')
    return
  }
  hoyoungInjuries.value = Math.min(hoyoungMaxHearts, hoyoungInjuries.value + damage)
  if (!hoyoungCurrentHearts.value) showToast(en.value ? '☁️ Hoyoung flew home to rest. Use a Red Potion or sleep to recover!' : '☁️ 虎影體力耗盡，先駕筋斗雲回小屋休養了！（喝紅水或回家睡覺恢復）')
}
function damagePlayer(amount: number) {
  if (tigerActive.value) hoyoungInjuries.value = Math.min(hoyoungMaxHearts, hoyoungInjuries.value + amount)
  else injuries.value = Math.min(maxHearts.value, Math.round((injuries.value + amount) * 4) / 4)
  return activeHearts.value <= 0
}
function heartFillPct(n: number) {
  return Math.max(0, Math.min(1, activeHearts.value - (n - 1))) * 100
}
function formatHearts(v: number) {
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0$/, '')
}
const safeDropHeight = computed(() => equippedArmor.value === 'paladinPlate' ? 5.4 : equippedArmor.value === 'beginnerTunic' ? 4.2 : SAFE_DROP_HEIGHT)
const weaponBadge = computed(() => ALL_GEAR_ITEMS.find(g => g.id === equippedWeapon.value)?.icon ?? '')
const armorBadge = computed(() => ALL_GEAR_ITEMS.find(g => g.id === equippedArmor.value)?.icon ?? '')
function speedMultiplier() {
  let m = 1
  if (equippedWeapon.value === 'beginnerSword') m += 0.04
  if (equippedArmor.value === 'beginnerTunic') m += 0.08
  if (equippedWeapon.value === 'mapleSword') m += 0.08
  if (equippedWeapon.value === 'workGlove') m += 0.10
  if (equippedArmor.value === 'featherBoots') m += 0.18
  if (Date.now() < speedBuffUntil.value) m += 0.16
  return m
}
function jumpMultiplier() {
  let m = 1
  if (equippedArmor.value === 'beginnerTunic') m += 0.05
  if (equippedWeapon.value === 'elvenBow') m += 0.12
  if (equippedWeapon.value === 'workGlove') m += 0.06
  if (Date.now() < jumpBuffUntil.value) m += 0.08
  return m
}
function lootMultiplier() {
  if (equippedWeapon.value === 'beginnerSword') return 1.10
  if (equippedWeapon.value === 'workGlove') return 1.40
  if (equippedWeapon.value === 'elvenBow') return 1.25
  if (equippedWeapon.value === 'mapleSword') return 1.20
  return 1.0
}
function drinkRedPotion() {
  if (!canDrink.value || resting.value || locked.value) return
  redPotions.value--
  const revive = tigerActive.value && !currentHearts.value
  injuries.value = Math.max(0, injuries.value - 2)
  hoyoungInjuries.value = Math.max(0, hoyoungInjuries.value - 2)
  if (revive) activeCharacter.value = 'holybear'
  if (paused.value) refresh()
  saveRpg()
  showToast(revive
    ? (en.value ? '🧪 HolyBear revived and back in action!' : '🧪 聖小熊復活，重新上陣！')
    : (en.value ? '🧪 Both heroes recover up to 2 hearts!' : '🧪 兩人各恢復最多 2 顆心！'))
}
function weaponCombatStats() {
  if (tigerActive.value) return { dmg: 14 + bandageBonus.value, crit: 0, critMul: 1, range: 7.5 }
  if (equippedWeapon.value === 'beginnerSword') return { dmg: 15, crit: 0.10, critMul: 1.45, range: 11.2 }
  if (equippedWeapon.value === 'workGlove') return { dmg: 66, crit: 0.32, critMul: 1.8, range: 14.0 }
  if (equippedWeapon.value === 'elvenBow') return { dmg: 38, crit: 0.22, critMul: 1.6, range: 16.5 }
  if (equippedWeapon.value === 'mapleSword') return { dmg: 28, crit: 0.16, critMul: 1.6, range: 12.5 }
  return { dmg: 8, crit: 0.05, critMul: 1.4, range: 10.5 }
}
const BOSS_RETREAT_DIST = 13.5
const BOSS_LANE_X = 0.45
function isBossDodgeSafe(skill: BossSkillSpec, dist: number): boolean {
  if (skill.kind === 'jump') return walk.airborne
  if (skill.kind === 'retreat') return !walk.airborne && dist > BOSS_RETREAT_DIST
  if (skill.kind === 'left') return !walk.airborne && walk.x < -BOSS_LANE_X
  return !walk.airborne && walk.x > BOSS_LANE_X
}
function skillHintText(skill: BossSkillSpec) {
  if (skill.kind === 'jump') return en.value ? '⬆️ JUMP NOW (Space / Jump button)!' : '⬆️ 快起跳（按 Space 或跳躍鈕）躲地裂！'
  if (skill.kind === 'retreat') return en.value ? `⬇️ DO NOT JUMP! Retreat >${BOSS_RETREAT_DIST}m!` : `⬇️ 勿跳！快往後退至 >${BOSS_RETREAT_DIST}m！`
  if (skill.kind === 'left') return en.value ? '⬅️ Move LEFT & stay grounded!' : '⬅️ 快往棧道左側走！（勿跳）'
  return en.value ? '➡️ Move RIGHT & stay grounded!' : '➡️ 快往棧道右側走！（勿跳）'
}
const bossDodgeStatus = computed(() => {
  const b = activeBoss.value
  const sk = currentSkill.value
  if (!b || !sk || bossWindup.value <= 0) return null
  const safe = isBossDodgeSafe(sk, b.dist)
  if (safe) {
    return {
      safe: true,
      text: sk.kind === 'jump'
        ? (en.value ? '✅ Airborne — SAFE!' : '✅ 已起跳！完美閃避區')
        : (en.value ? '✅ SAFE POSITION — Hold steady!' : '✅ 站位安全！保持踩地'),
    }
  }
  if (sk.kind === 'retreat') {
    return {
      safe: false,
      text: walk.airborne
        ? (en.value ? '⚠️ LAND NOW & retreat further!' : '⚠️ 快落地勿跳！繼續往後退！')
        : (en.value ? `⬇️ Step back! (${b.dist.toFixed(1)}m / ${BOSS_RETREAT_DIST}m)` : `⬇️ 繼續後退！（目前 ${b.dist.toFixed(1)}m，需 >${BOSS_RETREAT_DIST}m）`),
    }
  }
  if (sk.kind === 'left' || sk.kind === 'right') {
    return {
      safe: false,
      text: walk.airborne
        ? (en.value ? '⚠️ Stay grounded while dodging!' : '⚠️ 勿跳！雙腳踩地往側邊走！')
        : skillHintText(sk),
    }
  }
  return { safe: false, text: skillHintText(sk) }
})
const bossGuideLine = computed(() => {
  const b = activeBoss.value
  if (!b) return null
  const stats = weaponCombatStats()
  const distText = b.dist.toFixed(1)
  if (b.isBlackMage && b.dist < 6.8) {
    return {
      urgent: true,
      text: en.value
        ? `🚨 Too close (${distText}m)! Step back — touching Black Mage is instant KO!`
        : `🚨 太近了（${distText}m）！快往後退，貼身黑魔法師會直接即死！`,
    }
  }
  if (b.dist > stats.range) {
    return {
      urgent: false,
      text: en.value
        ? `📏 Distance ${distText}m (range ${stats.range}m) — step closer & press X / tap Attack`
        : `📏 距離 ${distText}m（武器射程 ${stats.range}m）→ 往前靠近一點按 X 或點下方決戰鈕攻擊`,
    }
  }
  if (stats.dmg <= b.def + 2) {
    return {
      urgent: false,
      text: en.value
        ? `🛡️ Armor too tough (DEF ${b.def}) — upgrade your weapon at Weapon Shop to pierce!`
        : `🛡️ 護甲太厚打不動（防 ${b.def}）！請先回弓箭手村武器商店買神兵破防！`,
    }
  }
  return {
    urgent: false,
    text: en.value
      ? `⚔️ In range (${distText}m)! Tap X to attack · Follow alerts to dodge · H to heal`
      : `⚔️ 可攻擊（距離 ${distText}m）！連按 X 輸出 · 看準黃色提示閃招 · 受傷按 H 喝紅水`,
  }
})
const bossSkillsSummary = computed(() => {
  const b = activeBoss.value
  if (!b) return ''
  const kinds = new Set(b.skills.map(s => s.kind))
  const parts: string[] = []
  if (kinds.has('jump')) parts.push(en.value ? '⬆️ Jump quake' : '⬆️起跳躲地裂')
  if (kinds.has('retreat')) parts.push(en.value ? `⬇️ Back >${BOSS_RETREAT_DIST}m (no jump)` : `⬇️後退>${BOSS_RETREAT_DIST}m(勿跳)`)
  if (kinds.has('left') || kinds.has('right')) parts.push(en.value ? '⬅️/➡️ Sidestep' : '⬅️/➡️左右閃柱')
  return (en.value ? 'Guide: ' : '📖 閃招攻略：') + parts.join(' · ')
})
const gameOverMeta = computed(() => {
  if (!gameOver.value) return null
  const english = en.value
  if (walkState.value === 'drowned') return {
    theme: 'azure',
    eyebrow: english ? 'LOST TO THE RIVER' : 'LOST TO THE RIVER · 落河溺水',
    cause: english ? 'Drowned in the river' : '掉入河流溺水',
    why: english ? 'You stayed in the deep water at Henesys until your air bubbles ran out.' : '在弓箭手村深水河道停留過久，氣泡耗盡沉入河底。',
    tip: english ? 'Cross on a wooden or stone bridge in Henesys. If you fall in, turn back and jump ashore before your air runs out, or use a landmark shortcut below to teleport away.' : '過河請走弓箭手村的木橋或石橋；若不小心落水，趁氣泡耗盡前立刻回頭朝岸邊跳上岸（或用下方快捷地標傳送脫身）！',
  }
  if (walkState.value === 'lost') return {
    theme: 'amber',
    eyebrow: english ? 'INTO THE ABYSS' : 'INTO THE ABYSS · 墜入深谷',
    cause: english ? 'Fell into the valley' : '墜入谷底',
    why: english ? 'You slipped off a high walkway or suspension bridge and fell into the valley.' : '越過高空棧道或吊橋邊緣，失足墜落深谷。',
    tip: english ? 'Slow down near the edges of walkways and bridges. Press R to recenter your view and avoid sharp turns or jumps near the edge.' : '高空棧道與吊橋兩側就是深谷，靠近邊緣時放慢腳步或按 R 回正視角，別在橋邊急轉起跳喔！',
  }
  if (walkState.value === 'fatal') {
    let tip = english
      ? 'Use ladders, ropes or bridges. Break the crate by the Mushroom Clock for free beginner gear (4.2m), or buy Silversteel Plate (5.4m) at the Weapon Shop.'
      : '上下高台請改走木梯、繩梯或吊橋；也可敲菇菇鐘旁木箱拿免費「初心者套裝」（耐摔 4.2m），或在武器店買「白銀聖騎士鎧甲」（耐摔 5.4m）！'
    if (equippedArmor.value === 'beginnerTunic') tip = english
      ? 'That drop exceeded 4.2m. Take the rope ladders or stairs, or upgrade to Silversteel Plate to raise your limit to 5.4m.'
      : '這段高度超過 4.2m 了！上下高台請走繩梯與階梯，或升級「白銀聖騎士鎧甲」將耐摔提升到 5.4m。'
    if (equippedArmor.value === 'paladinPlate') tip = english
      ? 'That drop exceeded your armor’s 5.4m limit. Use wooden ladders or suspension bridges to reach platforms and treetops.'
      : '這段高度已超過 5.4m 鎧甲耐摔極限！上下樹冠與高台請改走林間木梯或吊橋喔。'
    return {
      theme: 'amber',
      eyebrow: english ? 'HARD LANDING' : 'HARD LANDING · 高處重摔',
      cause: english ? 'Fatal hard landing' : '從高處重摔身亡',
      why: english ? `You landed after a drop beyond your current ${safeDropHeight.value}m limit.` : `從超過目前耐摔上限（${safeDropHeight.value}m）的高處直接落地。`,
      tip,
    }
  }

  const killer = defeatedBy.value
  if (killer.skillKind === 'hearthBurn') {
    const tiger = killer.victim === 'hoyoung'
    const { pantsZh, pantsEn } = leaderPants.value
    const quip = tiger
      ? (english ? 'HolyBear grabs a fire extinguisher. “Let me lead! Your fan just makes the flames bigger!”' : '聖小熊拿著滅火器傻眼：「要滅火就換我領隊啊，你的扇子只會把火扇旺！」')
      : (english ? 'Hoyoung grabs a fire extinguisher. “You were supposed to roast marshmallows!”' : '虎影拿著滅火器傻眼：「說好要烤的是棉花糖啊！」')
    return {
      theme: 'amber',
      eyebrow: english ? 'TOASTED ALIVE' : 'TOASTED ALIVE · 烤焦出爐',
      cause: tiger
        ? (english ? '🔥 Hoyoung got chargrilled in his own fireplace' : '🔥 虎影在自家壁爐變成了炭烤老虎')
        : (english ? '🔥 HolyBear roasted himself in his own fireplace' : '🔥 聖小熊在自家壁爐把自己烤熟了'),
      quote: killer.bothBoxers
        ? (english ? `“I stepped into the fire in just my ${pantsEn} to warm up… At least I saved my clothes!”` : `「只穿一條${pantsZh}走進火堆取暖……連衣服都省得燒焦了！」`)
        : tiger
          ? (english ? '“I’ve conquered the world as a Taoist sage, only to fall to the fireplace in my living room…”' : '「仙界道士縱橫天下，結果竟然敗在自家客廳的壁爐……」')
          : (english ? '“Who steps into their own fireplace to warm up and ends up a chargrilled bear?!”' : '「誰會走進自己家的壁爐裡取暖，取到變炭烤小熊啊？！」'),
      why: english ? 'You stayed in the blazing fireplace until your own firewood burned through your last heart.' : '你硬是站在熊熊燃燒的壁爐火堆裡不肯離開，活活被自家柴火烤乾了最後一顆愛心。',
      tip: english
        ? `Arm HolyBear and press Z near the fireplace to cast Polar Freeze. Then you can chill inside safely! ${quip}`
        : `進爐膛前先持武器對壁爐按 Z 施放【極地冰封】把火凍熄，就能在冰冷的壁爐裡安心納涼不被燒死啦！${quip}`,
    }
  }
  if (killer.skillKind === 'boxersMushroom' || killer.skillKind === 'boxersBoss') {
    const tiger = killer.victim === 'hoyoung'
    const { pantsZh, pantsEn } = leaderPants.value
    const partnerPants = pants(companionOutfit.value, !tiger).pantsZh
    const boss = killer.skillKind === 'boxersBoss'
    const name = killer.zh
    let why: string
    if (boss) {
      switch (name) {
        case '黑魔法師':
          why = killer.bothBoxers && leaderOutfit.value === 'boxers' && companionOutfit.value === 'boxers'
            ? '🌑 黑魔法師扶額冷笑：「預言之子與仙界道士竟雙雙只著四角褲赴死……看來連命運都在嘲笑你們。」'
            : `🌑 黑魔法師沉默了三秒，難得冷笑出聲：「……本座等候千年的宿命對決，對手竟只穿一條${pantsZh}？這場創世之戰簡直荒唐至極。」`
          break
        case '殘暴炎魔': why = `🌋 殘暴炎魔八隻手臂全部攤開傻眼大笑：「本王燃燒千年的岩漿，居然只烤了一條${pantsZh}？！」`; break
        case '暗黑龍王':
        case '闇黑龍王': why = `🐉 ${name}三個龍頭一起噴笑：「穿${pantsZh}就想屠龍？連衣服都忘在二樓衣櫃了嗎！」`; break
        case '粉豆': why = `🎵 粉豆笑到滾下音箱：「我點的是搖滾秀，怎麼來了${pantsZh}走秀？」`; break
        case '露希妲': why = `🦋 露希妲笑醒了：「穿${pantsZh}上戰場的惡夢，居然是真的！」`; break
        default: why = `👼 ${name}笑到光環都歪了：「我能守護神殿，可守不住你的${pantsZh}！」`
      }
    } else if (name.includes('菇菇')) why = `🍄 ${name}笑到菇帽都飛了：「我的帽子都比你的${pantsZh}厚！」`
    else if (name.includes('水靈')) why = `🟢 ${name}咕嚕咕嚕大笑：「穿${pantsZh}的${tiger ? '道士' : '勇者'}連我一撞都扛不住，比我這坨果凍還脆！」`
    else if (name.includes('肥肥')) why = `🐷 ${name}哼哼大笑：「穿${pantsZh}連我都撞不過！要借你緞帶嗎？」`
    else if (['嫩寶', '藍寶', '紅寶'].includes(name)) why = `🐌 ${name}慢吞吞地笑：「連……我這隻蝸牛……都能把只穿${pantsZh}的勇者撞飛！」`
    else if (name.includes('木妖')) why = `🪵 ${name}笑到掉樹皮：「好歹披塊樹皮吧！${pantsZh}能擋什麼？」`
    else if (name.includes('獨眼獸')) why = `👁️ ${name}笑瞇了眼：「我只有一隻眼都看得出來，${pantsZh}不是盔甲！」`
    else if (name === '猴子') why = `🍌 猴子笑到香蕉都掉了：「香蕉還有皮，你只有${pantsZh}？」`
    else why = `😈 ${name}捧腹大笑：「穿${pantsZh}來撞我？你把防禦力洗掉啦？」`
    const bothDown = killer.bothBoxers && !currentHearts.value && !hoyoungCurrentHearts.value
    const quip = bothDown ? `🐻🐯 兩人躺在地上笑翻：「你也只穿${partnerPants}，還敢笑我！」`
      : tiger ? `🐻 聖小熊雙手叉腰：「哈哈哈哈虎影！平常踩筋斗雲那麼帥，結果只穿${pantsZh}被${name}打飛啦！」`
      : `🐯 虎影笑到差點從筋斗雲摔下來：「聖小熊！你穿${pantsZh}就敢挑戰${name}？」`
    const quoteZh = why.match(/「[^」]+」/)?.[0] ?? why
    const quoteEn = name === '黑魔法師'
      ? `“A thousand years for this fated duel… and you show up in ${pantsEn}? Utterly absurd.”`
      : `“You call those ${pantsEn} armor?!”`
    return {
      theme: 'crimson',
      eyebrow: english ? 'ZERO DEFENSE · LAUGHED OUT' : 'ZERO DEFENSE · 裸身防禦歸零',
      cause: english ? `🩲 HUMILIATED BY ${killer.en.toUpperCase()}` : `🩲 慘遭${name}羞恥擊殺`,
      quote: english ? quoteEn : quoteZh,
      why: english ? (name === '黑魔法師' ? `The Black Mage scoffs: ${quoteEn}`
        : `${killer.en} bursts out laughing: “You call those ${pantsEn} armor?”`) : why,
      tip: english ? `${bothDown ? 'Both heroes crack up on the ground.' : tiger ? `HolyBear laughs at your ${pantsEn}!` : 'Hoyoung nearly falls off his cloud laughing!'} Get dressed and armed at the upstairs wardrobe!`
        : quip + (killer.bothBoxers && !bothDown ? `「呃，我也只穿${partnerPants}……」` : '') + '快回小屋二樓衣櫃穿好裝備、拿起武器！',
    }
  }
  if (!currentHearts.value && !hoyoungCurrentHearts.value) return {
    theme: 'crimson', eyebrow: 'LAST STAND · 雙人奮戰',
    cause: english ? 'Both heroes fell to ' + killer.en : '聖小熊與虎影奮戰到最後，一同倒在' + killer.zh + '面前',
    why: english ? 'Both heroes ran out of hearts.' : '兩人的體力都耗盡了。',
    tip: english ? 'Use H to revive your partner during the relay.' : '接力時按 H 喝紅水，就能救起倒地的夥伴！',
  }
  const potions = redPotions.value
  let why = english ? 'A powerful hit drained your last hearts.' : '受到強大攻擊導致愛心耗盡。'
  let tip = english ? 'Upgrade weapons at Weapon Shop & press H to drink Red Potions!' : '可先在村裡打小怪賺楓幣、到武器商店買神兵／鎧甲並多帶紅水（按 H 補血）！'
  switch (killer.skillKind) {
    case 'jump':
      why = english ? 'The shockwave hit before you jumped.' : '沒在衝擊波抵達前起跳，正面吃到地裂傷害。'
      tip = english ? 'Press Space or the Jump button right before the shockwave hits!' : '看到地裂提示時，按 Space 或右下跳躍鈕起跳即可完全閃避！'
      break
    case 'retreat':
      why = english ? 'You were still in range or airborne when the barrier closed in.' : '未退至安全距離外（或在後退招中誤跳），被大範圍結界吞沒。'
      tip = english ? `Do NOT jump! Stay grounded and walk backward past ${BOSS_RETREAT_DIST}m.` : `這招千萬別跳！雙腳踩地直接往後退超過 ${BOSS_RETREAT_DIST}m 就安全！`
      break
    case 'left':
      why = english ? 'You stayed on the right side of the deck in the line of fire.' : '停留在棧道右側落入攻擊線內。'
      tip = english ? 'Move to the LEFT edge of the deck and stay grounded!' : '這招攻擊右側，雙腳踩地往棧道左側走即可無傷閃過！'
      break
    case 'right':
      why = english ? 'You stayed on the left side of the deck in the line of fire.' : '停留在棧道左側落入攻擊線內。'
      tip = english ? 'Move to the RIGHT edge of the deck and stay grounded!' : '這招攻擊左側，雙腳踩地往棧道右側走即可無傷閃過！'
      break
    case 'lethal':
      why = english ? 'You stepped too close to the Black Mage’s deadly aura.' : '過於貼近黑魔法師的致命領域。'
      tip = english ? 'Keep at least 6m away from the Black Mage — touching him is fatal!' : '請與黑魔法師保持 6m 以上距離，不要靠太近貼身！'
      break
    case 'mob':
      why = english ? 'Repeated collisions or counterattacks drained your hearts.' : '承受了多次怪物碰撞或反擊，愛心歸零。'
      if (!ownedGear.value.includes('beginnerSword') || !ownedGear.value.includes('beginnerTunic')) {
        tip = english ? 'Turn on 🕊️ Safe Walk at the top left, or break the crate by the Mushroom Clock in Henesys for free beginner gear!' : '可開啟左上角「🕊️ 略過怪」和平漫步，或先去敲弓箭手村菇菇鐘旁的木箱拿免費初心者基礎裝備！'
      } else if (potions > 0) {
        tip = english ? `Red Potions left: ${potions}. Press H or tap the potion beside your hearts to recover two hearts!` : `你背包還有 ${potions} 瓶紅水，受傷時按 H（或點愛心旁藥水鈕）就能恢復兩顆心！`
      } else {
        tip = english ? 'Turn on 🕊️ Safe Walk at the top left, buy Red Potions at the Potion Shop, or upgrade your armor at the Weapon Shop to reduce damage.' : '可開啟左上角「🕊️ 略過怪」和平漫步，或到藥水商店買紅水、武器商店升級鎧甲來減傷！'
      }
      break
  }
  if (killer.skillKind && killer.skillKind !== 'mob' && potions > 0) {
    tip += english ? ` Red Potions left: ${potions}. Press H during battle to recover two hearts!` : `背包還有 ${potions} 瓶紅水，戰鬥中隨時按 H 可恢復兩顆心！`
  }
  return {
    theme: 'crimson',
    eyebrow: english ? 'FALLEN IN BATTLE' : 'FALLEN IN BATTLE · 戰鬥倒下',
    cause: english
      ? `Defeated by ${killer.en}${killer.skillEn ? `’s ${killer.skillEn}` : ''}`
      : `被 ${killer.zh}${killer.skillZh ? ` 的【${killer.skillZh}】` : ''}擊殺`,
    why, tip,
  }
})
const skillWeaponReady = computed(() => tigerActive.value ? hoyoungShowWeapon.value : playerShowWeapon.value)
function sweepMonsters(center: { x: number; y: number; z: number }, radius: number, damage: number, silent = false) {
  const hits = scene!.damageMonstersInRadius(center.x, center.y, center.z, radius, damage)
  let gain = 0
  let killedCount = 0
  for (const hit of hits) {
    if (hit.killed) {
      killedCount++
      gain += Math.round(hit.mesos * lootMultiplier())
    }
  }
  if (gain) {
    mesos.value += gain
    saveRpg()
    if (!silent) showToast('🪙 +' + gain.toLocaleString() + (en.value ? ' Mesos' : ' 楓幣'))
  }
  return { hitCount: hits.length, killedCount, gain }
}
function castSkill() {
  if (!scene || !exploring.value || locked.value || resting.value || activeNpc.value || telescopeOpen.value || skillCooldown.value) return
  if (!(tigerActive.value ? hoyoungShowWeapon.value : playerShowWeapon.value)) {
    showToast(tigerActive.value
      ? (en.value ? '💨 Need your fan to cast Nimbus Tempest! (Equip weapon at the loft wardrobe)' : '💨 沒拿摺扇捲不起【捲雲暴風】！（回二樓衣櫃拿回摺扇吧！）')
      : (en.value ? '💨 Need your weapon to cast Polar Freeze! (Equip weapon at the loft wardrobe)' : '💨 沒拿武器放不出【極地冰封】！（回二樓衣櫃把武器拿回來吧！）'))
    return
  }
  const origin = { x: walk.x, y: walk.feetY, z: walk.z }
  const boss = activeBoss.value
  const target = boss ? { x: 0, y: origin.y, z: boss.z } : undefined
  const withinHearthRange = walk.room < 0 && isOpenWorld.value && scene.isNearHearth(walk.x, walk.feetY, walk.z, 4.4)
  if (tigerActive.value) {
    tempestCooldown.value = 6
    scene.castHoyoungTempest(origin, Math.PI - x, 3, target)
    tempestHits = 6
    tempestTimer = 0
    if (withinHearthRange && !scene.isHearthFrozen()) {
      scene.stokeHearth()
      showToast(en.value ? '🌪️ Nimbus Tempest fanned the hearth flames even hotter!' : '🌪️ 捲雲暴風把壁爐的火扇得更旺啦！小心別踏進去烤焦！')
    }
  } else {
    iceCooldown.value = 7
    const atk = weaponCombatStats().dmg
    const { bossFrozen } = scene.castIceFreeze(origin, 7.5, 4.5, target)
    const { hitCount, killedCount, gain } = sweepMonsters(origin, 7.5, Math.max(48, Math.round(atk * 3.8)), true)
    if (boss) {
      damageBoss(boss, Math.round(atk * 2.2), 'skill')
      if (bossFrozen && bossWindup.value > 0) {
        bossWindup.value += 2.5
        bossWindupMax.value += 2.5
        showToast(en.value ? '❄️ Polar Freeze delayed the boss attack!' : '❄️ 極地冰封！凍結了 BOSS 蓄力！')
      }
    } else if (withinHearthRange) {
      const res = scene.freezeHearth(25)
      hearthFrozen.value = true
      hearthBurnIn = null
      silenceHearth()
      // 在爐膛裡施法時，保留技能提示，等下次踏入才顯示納涼彩蛋。
      coldHearthNotified = scene.isInHearthFire(walk.x, walk.feetY, walk.z)
      if (res.alreadyFrozen) {
        showToast(en.value ? '❄️ The fireplace is already an ice sculpture! Frost refreshed to 25 seconds. (E to relight)' : '❄️ 壁爐已經凍成冰雕啦！寒霜延長至 25 秒（按 E 破冰點火）')
      } else if (hoyoungCurrentHearts.value > 0 && tigerMode.value.id !== 'lounge') {
        showToast(en.value
          ? '❄️ Polar Freeze put out your fireplace! Hoyoung shivers. “Why freeze the heater in the middle of winter?!” (E to relight)'
          : '❄️ 極地冰封把自家壁爐直接凍熄了！虎影打哆嗦：「大冬天的把暖氣凍成冰塊幹嘛啦！」（按 E 破冰點火）')
      } else {
        showToast(en.value
          ? '❄️ Polar Freeze put out your fireplace! It’s safe to step inside until the ice melts in 25 seconds. (E to relight)'
          : '❄️ 極地冰封把自家壁爐直接凍熄了！現在走進爐膛也不會燙啦（25 秒後融化，按 E 破冰點火）')
      }
    } else if (killedCount > 0) {
      showToast(en.value
        ? `❄️ Polar Freeze shattered ${killedCount} mob${killedCount > 1 ? 's' : ''}! +${gain.toLocaleString()} Mesos`
        : `❄️ 極地冰封！冰碎擊殺 ${killedCount} 隻小怪，獲得 +${gain.toLocaleString()} 楓幣！`)
    } else if (hitCount > 0) {
      showToast(en.value
        ? `❄️ Polar Freeze froze ${hitCount} mob${hitCount > 1 ? 's' : ''} solid for 4.5s!`
        : `❄️ 極地冰封！重傷並凍結了 ${hitCount} 隻小怪（定格 4.5 秒）！`)
    }
  }
  if (paused.value) refresh()
}
function updateCombat(dt: number) {
  if (relayProtection > 0) relayProtection -= dt
  if (companionHurtCooldown > 0) companionHurtCooldown -= dt
  if (iceCooldown.value > 0) iceCooldown.value = Math.max(0, iceCooldown.value - dt)
  if (tempestCooldown.value > 0) tempestCooldown.value = Math.max(0, tempestCooldown.value - dt)
  if (!tempestHits) return
  tempestTimer -= dt
  if (tempestTimer > 0) return
  const center = scene!.getTempestCenter()
  if (!center) { tempestHits = 0; return }
  tempestTimer += .5
  tempestHits--
  sweepMonsters(center, 4.8, 22 + bandageBonus.value)
  if (activeBoss.value) damageBoss(activeBoss.value, 18 + bandageBonus.value * 1.5, 'skill')
}
function strikeActiveBoss() {
  const b = activeBoss.value
  if (!available.value || !b || locked.value || activeNpc.value) return
  const now = performance.now()
  if (now - lastAttackMs < 310) return
  const stats = weaponCombatStats()
  if (b.dist > stats.range) {
    showToast(en.value ? `📏 Too far! Move within ${stats.range}m (or equip Elven Longbow)` : `📏 距離太遠！請靠近至 ${stats.range}m 內（或換精靈長弓遠程輸出）`)
    return
  }
  lastAttackMs = now
  if (tigerActive.value) {
    scene!.triggerHoyoungManualAttack({ x: 0, y: walk.feetY + 1, z: b.z })
    if (!hoyoungShowWeapon.value) return showToast(en.value ? '💨 MISS! Forgot your fan?' : '💨 MISS！虎影，你的扇子呢？')
    damageBoss(b, stats.dmg, 'attack')
    return
  }
  scene!.triggerPlayerAttack()
  const isCrit = Math.random() < stats.crit
  const rawAtk = stats.dmg * (isCrit ? stats.critMul : 1) * (0.92 + Math.random() * 0.16)
  damageBoss(b, rawAtk, isCrit ? 'crit' : 'attack')
}
function damageBoss(b: ActiveBossInfo, rawAtk: number, source: 'attack' | 'crit' | 'companion' | 'skill') {
  lastBossHitMs = performance.now()
  // 真實防禦力減傷：空手打高防王只會刮出 1 點傷害，保留回村升級神裝破防的成長樂趣！
  const dmg = source === 'skill' ? rawAtk : Math.max(1, Math.round(rawAtk - b.def))
  scene!.hitBoss(b.index)
  bossHp.value = Math.max(0, bossHp.value - dmg)
  if (bossHp.value <= 0) {
    scene!.defeatBoss(b.index)
    mesos.value += b.reward
    const bossKey = `boss-${b.en}`
    const firstKill = !defeatedBossKeys.value.includes(bossKey)
    if (firstKill) {
      defeatedBossKeys.value = [...defeatedBossKeys.value, bossKey]
      bonusHearts.value = Math.min(8, bonusHearts.value + 1)
      injuries.value = 0
    }
    saveRpg()
    activeBoss.value = null
    bossIndex.value = -1
    bossWindup.value = 0
    currentSkill.value = null
    showToast(firstKill
      ? (en.value ? `🏆 Slayed ${b.en}! +${b.reward.toLocaleString()} Mesos & 💖 +1 Heart Container!` : `🏆 首殺【${b.zh}】！+${b.reward.toLocaleString()} 楓幣＆獲得 💖 心之容器 +1！`)
      : (en.value ? `🏆 Defeated ${b.en}! +${b.reward.toLocaleString()} Mesos!` : `🏆 討伐【${b.zh}】成功！獲得 +${b.reward.toLocaleString()} 楓幣！`))
    return
  }
  if (source === 'companion' || source === 'skill') return
  if (dmg <= 2) {
    showToast(en.value ? `🛡️ Armor blocked (-${dmg})! Upgrade your weapon at Weapon Shop!` : `🛡️ 被【${b.zh}】護甲（防 ${b.def}）擋下只扣 -${dmg}！快回武器店買神兵破防！`)
  } else {
    showToast(source === 'crit'
      ? (en.value ? `💥 CRIT -${dmg} to ${b.en}!` : `💥 爆擊 -${dmg}！${b.zh} 剩餘 ${bossHp.value} HP`)
      : (en.value ? `⚔️ -${dmg} to ${b.en} (${bossHp.value}/${bossMaxHp.value})` : `⚔️ 造成 -${dmg} 傷害！${b.zh} 剩餘 ${bossHp.value} HP`))
  }
}
function updateBossEncounter(dtSec: number) {
  if (!exploring.value || !available.value || locked.value || activeNpc.value || walk.path !== null) {
    if (!exploring.value) { activeBoss.value = null; bossIndex.value = -1; bossWindup.value = 0; currentSkill.value = null }
    return
  }
  const b = scene!.bossAt(walk.z)
  if (!b) {
    activeBoss.value = null
    bossWindup.value = 0
    currentSkill.value = null
    return
  }
  if (leaderBare.value && activeBoss.value?.index !== b.index) {
    showToast(en.value ? `“You came to fight me in ${leaderPants.value.pantsEn}?” — ${b.en}` : b.zh === '黑魔法師'
      ? `🌑 黑魔法師皺眉：「……穿${leaderPants.value.pantsZh}來挑戰本座，你是認真的嗎？」`
      : `🩲 ${b.zh}愣住了：「穿${leaderPants.value.pantsZh}來挑戰我？！」`)
  }
  activeBoss.value = b
  if (bossIndex.value !== b.index) {
    bossIndex.value = b.index
    bossMaxHp.value = b.maxHp
    bossHp.value = b.maxHp
    bossWindup.value = 0
    currentSkill.value = null
    bossCooldown.value = Math.max(2.4, b.interval * 0.72)
    lastBossHitMs = performance.now()
  }
  // 脫戰過遠（>20m）或超過 10 秒沒攻擊時 BOSS 才會緩慢回復，避免後退閃招時把血回滿
  const now = performance.now()
  if (bossHp.value < bossMaxHp.value && (b.dist > 20.0 || now - lastBossHitMs > 10000)) {
    bossHp.value = Math.min(bossMaxHp.value, Math.round(bossHp.value + bossMaxHp.value * 0.02 * dtSec))
  }
  const p2 = bossHp.value <= bossMaxHp.value * 0.4
  if (bossWindup.value > 0 && currentSkill.value) {
    bossWindup.value = Math.max(0, bossWindup.value - dtSec)
    if (bossWindup.value <= 0) {
      const sk = currentSkill.value
      const airPunish = sk.kind === 'retreat' && walk.airborne
      currentSkill.value = null
      bossCooldown.value = p2 ? b.interval * 0.80 : b.interval
      const splash = companionFollowing.value && companionHurtCooldown <= 0 && scene!.getCompanionPosition()
      const dodged = relayProtection > 0 || isBossDodgeSafe(sk, b.dist)
      if (dodged) {
        showToast(en.value ? `✨ MISS! Dodged ${b.en}’s ${sk.en}!` : `✨ MISS！完美拆招閃過【${sk.zh}】！`)
      } else {
        const rawDmg = airPunish ? sk.dmg + 1 : sk.dmg
        const finalDmg = Math.max(0.5, rawDmg - (!tigerActive.value && !leaderBare.value && equippedArmor.value === 'paladinPlate' ? 1 : 0))
        if (damagePlayer(finalDmg)) {
          if (splash) hurtFollower(companionBare.value ? 1.5 : .5)
          bossStrike({ ...b, skillZh: sk.zh, skillEn: sk.en, skillKind: leaderBare.value ? 'boxersBoss' : sk.kind })
          return
        }
        lightHurt.value = false
        walkState.value = 'hurt'
        clearTimeout(walkTimer)
        walkTimer = setTimeout(() => { if (walkState.value === 'hurt') walkState.value = 'ready' }, 1200)
        showToast(airPunish
          ? (en.value ? `⚡ ANTI-AIR HIT! Jumped into ${sk.en} (-${finalDmg} ♥)! Stay grounded & retreat!` : `⚡ 空中遭狙擊【${sk.zh}】（-${finalDmg} ♥）！這招千萬別跳，踩地後退就安全！`)
          : (en.value ? `🔥 Hit by ${sk.en} (-${finalDmg} ♥)! Press H to heal!` : `🔥 中了【${sk.zh}】（-${finalDmg} ♥）！快按 H 喝紅水！`))
      }
      if (splash) hurtFollower(companionBare.value ? 1.5 : .5)
    }
  } else if (b.dist <= 16.8) {
    bossCooldown.value -= dtSec
    if (bossCooldown.value <= 0) {
      // 輪換不同招式類型（地裂跳／高空勿跳退／左閃／右閃），給足 2.1s（狂暴 1.65s）讓玩家看懂攻略閃避
      const pick = b.skills[skillSeq++ % b.skills.length]
      currentSkill.value = pick
      bossWindupMax.value = p2 ? 1.65 : 2.1
      bossWindup.value = bossWindupMax.value
    }
  }
}
function mobAttackRange() {
  if (tigerActive.value) return 7.5
  if (equippedWeapon.value === 'beginnerSword') return 3.2
  if (equippedWeapon.value === 'elvenBow') return 5.6
  if (equippedWeapon.value === 'workGlove') return 3.8
  if (equippedWeapon.value === 'mapleSword') return 3.6
  return 2.9
}
const SWING_COOLDOWN_MS = 320
function refreshNearbyCrate() {
  const canInteract = exploring.value && isOpenWorld.value && walk.room < 0 && !activeBoss.value && !locked.value && !activeNpc.value
  nearbyCrate.value = canInteract ? scene!.nearbyCrate(walk.x, walk.feetY, walk.z, 2.8) : null
  nearbyShopCrate.value = canInteract ? scene!.nearbyShopCrate(walk.x, walk.feetY, walk.z) : null
  nearbyOutdoorPotion.value = canInteract ? scene!.nearbyOutdoorPotion(walk.x, walk.feetY, walk.z) : null
}
function refreshNearbyHearth() {
  nearHearth.value = exploring.value && isOpenWorld.value && walk.room < 0 && !activeBoss.value && !locked.value && !activeNpc.value
    && Boolean(scene?.isNearHearth(walk.x, walk.feetY, walk.z))
}
function healSeatedParty() {
  if (!injuries.value && !hoyoungInjuries.value) return
  injuries.value = Math.max(0, injuries.value - .5)
  hoyoungInjuries.value = Math.max(0, hoyoungInjuries.value - .5)
  saveRpg()
  if (paused.value) refresh()
}
function startSitSofa() {
  if (!nearSofa.value || !scene) return
  standUpFromDesk(false)
  stop()
  walk.vx = walk.vz = 0
  sofaYaw = x
  sofaPitch = y
  x = y = targetX = targetY = 0
  sittingSofa.value = true
  nearSofa.value = false
  scene.setSittingSofa(true)
  if (paused.value) refresh()
  showToast(companionHearts.value > 0
    ? (en.value ? `🛋️ Watching TV over coffee with ${companionName.value} on the green sofa. (E / Space to stand)` : `🛋️ 跟${companionName.value}並肩窩在綠色沙發上看電視喝咖啡，好放鬆～（按 E / Space 起身）`)
    : (en.value ? '🛋️ Enjoying TV and hot coffee on the green sofa. (E / Space to stand)' : '🛋️ 窩進綠色沙發看電視喝熱咖啡～（按 E / Space 起身）'))
  sofaHealTimer = window.setInterval(healSeatedParty, 1800)
}
function standUpFromSofa(toast = true) {
  if (!sittingSofa.value) return
  clearInterval(sofaHealTimer)
  sittingSofa.value = false
  scene?.setSittingSofa(false)
  // Walking stayed at the original collision-checked spot throughout the cutaway.
  x = targetX = sofaYaw
  y = targetY = sofaPitch
  if (toast) {
    showToast(en.value ? '🚶 Back on your feet!' : '🚶 起身離座，繼續冒險！')
    if (paused.value) refresh()
  }
}
function startSitDesk() {
  if (!nearDeskChair.value || !scene) return
  stop()
  drag = null
  wardrobeOpen.value = false
  walk.vx = walk.vz = 0
  deskPrevX = walk.x
  deskPrevZ = walk.z
  deskYaw = x
  deskPitch = y
  x = y = targetX = targetY = 0
  sittingDesk.value = true
  nearDeskChair.value = false
  scene.setSittingDesk(true)
  deskHealTimer = window.setInterval(healSeatedParty, 2200)
  if (paused.value) refresh()
  showToast(en.value
    ? '💻 At the computer! Press X to type, V to switch views, E / Space to stand up.'
    : '💻 坐上電腦椅！按 X 敲鍵盤打字、按 V 切換螢幕視角，按 E／Space 起身')
}
function standUpFromDesk(toast = true) {
  if (!sittingDesk.value) return
  sittingDesk.value = false
  scene?.setSittingDesk(false)
  clearInterval(deskHealTimer)
  walk.x = deskPrevX
  walk.z = deskPrevZ
  walk.vx = walk.vz = 0
  x = targetX = deskYaw
  y = targetY = deskPitch
  if (toast) {
    showToast(en.value ? '🚶 Back on your feet!' : '🚶 離開電腦椅，繼續冒險！')
    if (paused.value) refresh()
  }
}
const deskLines = computed(() => en.value ? [
  '📈 Checking my combat power ranking on holybear.tw… Up one spot since yesterday!',
  '📋 BOSS guide open. Dodge first, loot later. Why did I write that twice?',
  '🎲 One look at the Cube odds and I’m keeping my Potential just the way it is.',
  '⌨️ Click, clack! These keys sound so crisp I typed the whole guild notice twice.',
  `👀 ${companionName.value} peeks over my shoulder. “Still refreshing the rankings?”`,
] : [
  '📈 打開 holybear.tw 查戰力排名……比昨天前進一名了！',
  '📋 翻開 BOSS 攻略表，第一行寫著「先躲招再撿寶」。怎麼還畫了兩條底線？',
  '🎲 看了一眼方塊機率表，忍住了！今天先不洗潛能。',
  '⌨️ 喀噠喀噠，鍵盤聲好清脆，忍不住把公會公告又打了一遍。',
  `👀 ${companionName.value}探頭吐槽：「你又在重新整理戰力排名喔？」`,
])
function typeAtDesk() {
  if (!sittingDesk.value || !scene) return
  scene.triggerDeskType()
  showToast(deskLines.value[deskTypeIdx])
  deskTypeIdx = (deskTypeIdx + 1) % deskLines.value.length
  if (paused.value) refresh()
}
function toggleBedBlanket() {
  bedBlanketOpen.value = !bedBlanketOpen.value
  scene?.setBedBlanketOpen(bedBlanketOpen.value)
}

function startSleep() {
  if (!available.value || locked.value || activeNpc.value || activeBoss.value || sleeping.value || !nearBed.value || !isOpenWorld.value || walk.room >= 0) return
  standUpFromDesk(false)
  stop()
  walk.vx = walk.vz = 0
  scene?.setBedBlanketOpen(bedBlanketOpen.value)
  scene!.setSleeping(true)
  sleeping.value = true
  nearWardrobe.value = wardrobeOpen.value = false
  nearBed.value = false
  if (paused.value) refresh()
  sleepHealTimer = window.setTimeout(() => {
    if (!sleeping.value) return
    resetParty()
    saveRpg()
    showToast(en.value ? '💤 HolyBear and Hoyoung cuddled up for a cozy nap—full health restored!' : '💤 聖小熊和虎影在溫暖的大床上相擁睡了一場好覺，體力完全恢復了！')
  }, 1400)
}
function wakeUp(restorePose = true) {
  clearTimeout(sleepHealTimer)
  if (!sleeping.value) return
  scene?.setSleeping(false)
  sleeping.value = false
  resetParty()
  if (restorePose && scene) {
    const p = scene.getWakePose()
    walk.x = p.x
    walk.feetY = walk.fallStartY = p.feetY
    walk.z = p.z
    walk.vx = walk.vz = walk.vy = 0
    walk.airborne = false
    x = targetX = p.yaw
    y = targetY = p.pitch
    if (paused.value) refresh()
  }
}
function stokeNearbyHearth() {
  if (!available.value || locked.value || activeNpc.value || activeBoss.value || !nearHearth.value || !isOpenWorld.value || walk.room >= 0) return
  hearthAudio.unlock()
  hearthNeedsSuspend = true
  const res = scene!.stokeHearth()
  if (res.stoked) {
    if (res.reignitedFromFreeze) {
      hearthFrozen.value = false
      showToast(en.value ? '🔥 Cracked the frost and relit the fireplace!' : '🔥 咔嚓！敲碎寒霜重新點燃壁爐啦！')
    }
    hearthAudio.playStoke()
    if (paused.value) refresh()
  }
}
function smashNearbyCrate() {
  if (!available.value || locked.value || activeNpc.value || activeBoss.value || !nearbyCrate.value || !isOpenWorld.value || walk.room >= 0) return
  const now = performance.now()
  if (now - lastAttackMs < SWING_COOLDOWN_MS) return
  const res = scene!.hitCrate(walk.x, walk.feetY, walk.z, 2.8)
  refreshNearbyCrate()
  refreshNearbyHearth()
  if (!res) return
  lastAttackMs = now
  if (!res.broken) {
    showToast(en.value ? `📦 Thwack! The crate shakes... (${res.hp}/${res.maxHp})` : `📦 咚！木箱搖晃了一下… (${res.hp}/${res.maxHp})`)
    return
  }
  const gear = CRATE_STARTER_GEAR.find(item => !ownedGear.value.includes(item.id))
  if (gear) {
    ownedGear.value.push(gear.id)
    const slot = gear.slot === 'weapon' ? equippedWeapon : equippedArmor
    if (!slot.value) {
      slot.value = gear.id
      const bonus = gear.slot === 'weapon' ? '攻擊 15・移速 +4%' : '移速 +8%・小怪 25% 格擋'
      showToast(en.value ? `🎁 Crate surprise! Auto-equipped ${gear.icon} ${gear.en}! ${gear.descEn}` : `🎁 彩蛋！打破木箱掉出【${gear.icon} ${gear.zh}】並自動裝備！（${bonus}）`)
    } else {
      showToast(en.value ? `🎁 Found ${gear.icon} ${gear.en}! Equip it at the weapon shop.` : `🎁 彩蛋！【${gear.icon} ${gear.zh}】已收入裝備庫，可在武器店切換！`)
    }
  } else if (Math.random() < 0.5) {
    redPotions.value++
    showToast(en.value ? '🎁 Crate surprise! 🧪 Red Potion ×1' : '🎁 木箱彩蛋！🧪 紅色藥水 ×1')
  } else {
    const gain = Math.round((120 + Math.floor(Math.random() * 141)) * lootMultiplier())
    mesos.value += gain
    showToast(en.value ? `🎁 Crate surprise! +${gain} Mesos` : `🎁 木箱彩蛋！找到私房楓幣 +${gain}！`)
  }
  saveRpg()
}
function payTheftFine(fine: number) {
  if (mesos.value >= fine) {
    mesos.value -= fine
    return true
  }
  mesos.value = 0
  if (activeHearts.value > .5) damagePlayer(.5)
  return false
}
function pilferNearbyShopCrate() {
  if (!available.value || locked.value || activeNpc.value || !nearbyShopCrate.value) return
  const now = performance.now()
  if (now - lastAttackMs < SWING_COOLDOWN_MS) return
  const res = scene!.hitShopCrate(walk.x, walk.feetY, walk.z)
  if (!res.hit) return
  lastAttackMs = now
  if (Math.random() < (res.broken ? 0.35 : 0.20)) {
    if (!res.broken) scene!.confiscateShopCrate()
    caughtWeaponStealing.value = true
    showToast(payTheftFine(200)
      ? (en.value ? '😡 Blacksmith: Hands off my crate! That’s a 200 Meso fine!' : '😡 鐵匠怒吼：敢撬我的貨箱！罰你 200 楓幣！')
      : (en.value ? '🔨 The smith took your last Mesos and bonked you with his hammer!' : '🔨 鐵匠收走你所有楓幣，還賞了你一記鐵鎚！'))
  } else if (!res.broken) {
    showToast(en.value ? `🕵️ A quiet tap… the smith didn’t hear! (${res.hp}/${res.maxHp})` : `🕵️ 輕敲了一下貨箱…還好鐵匠沒聽到！(${res.hp}/${res.maxHp})`)
    refreshNearbyCrate()
    return
  } else {
    const picks = WEAPON_SHOP_ITEMS.filter(item => ['mapleSword', 'featherBoots'].includes(item.id) && !ownedGear.value.includes(item.id))
    let gear: GearItem | undefined
    if (picks.length) {
      if (Math.random() < 0.45) gear = picks[Math.floor(Math.random() * picks.length)]
    } else if (!ownedGear.value.includes('elvenBow') && Math.random() < 0.20) {
      gear = WEAPON_SHOP_ITEMS.find(item => item.id === 'elvenBow')
    } else {
      gear = CRATE_STARTER_GEAR.find(item => !ownedGear.value.includes(item.id))
    }
    if (gear) {
      ownedGear.value.push(gear.id)
      const slot = gear.slot === 'weapon' ? equippedWeapon : equippedArmor
      if (!slot.value) slot.value = gear.id
      showToast(en.value ? `🕵️ You slipped away with ${gear.icon} ${gear.en}!` : `🕵️ 趁鐵匠沒注意，摸走了【${gear.icon} ${gear.zh}】！`)
    } else if (Math.random() < 0.5) {
      const gain = 150 + Math.floor(Math.random() * 171)
      mesos.value += gain
      showToast(en.value ? `🕵️ Pocketed ${gain} Mesos!` : `🕵️ 嘿嘿，偷偷藏起 ${gain} 楓幣！`)
    } else {
      redPotions.value++
      showToast(en.value ? '🕵️ Snagged a Red Potion!' : '🕵️ 嘿嘿，摸到一瓶紅色藥水！')
    }
  }
  saveRpg()
  refreshNearbyCrate()
}
function pilferNearbyOutdoorPotion() {
  if (!available.value || locked.value || activeNpc.value || !nearbyOutdoorPotion.value) return
  const res = scene!.pilferOutdoorPotion(walk.x, walk.feetY, walk.z)
  if (!res.taken || !res.kind) return
  if (Math.random() < 0.30) {
    scene!.confiscateOutdoorPotions()
    caughtPotionStealing.value = true
    showToast(payTheftFine(120)
      ? (en.value ? '😤 Clerk: Hand it back! That’s a 120 Meso fine!' : '😤 店員：藥水還來！順手牽羊，罰你 120 楓幣！')
      : (en.value ? '🍾 The clerk took your last Mesos and tapped your head with an empty bottle!' : '🍾 店員收走你所有楓幣，還拿空藥水瓶敲了你的頭！'))
  } else if (res.kind === 'redPotion') {
    redPotions.value++
    showToast(en.value ? '🧪 Slipped a Red Potion into your bag!' : '🧪 嘿嘿，偷偷收下一瓶紅色藥水！')
  } else if (res.kind === 'bluePotion') {
    grantSpeedBoost()
    showToast(en.value ? '💨 Swiped a Blue Potion! Speed up for 60s!' : '💨 偷喝藍色藥水，輕身疾走 60 秒！')
  } else {
    grantWindBlessing()
    showToast(en.value ? '✨ Swiped an Elixir! Full health, speed and jump boosts for 90s!' : '✨ 偷喝精靈藥！愛心補滿，跑速與跳躍提升 90 秒！')
  }
  saveRpg()
  refreshNearbyCrate()
}
function huntNearby() {
  if (!available.value || locked.value || resting.value || activeNpc.value) return
  if (activeBoss.value) return strikeActiveBoss()
  const now = performance.now()
  if (now - lastAttackMs < SWING_COOLDOWN_MS) return
  if (!tigerActive.value) scene!.triggerPlayerAttack()
  const stats = weaponCombatStats()
  const range = mobAttackRange()
  if (tigerActive.value ? !hoyoungShowWeapon.value : !playerShowWeapon.value) {
    const targetMob = scene!.provokeMonster(walk.x, walk.feetY, walk.z, range)
    if (targetMob) {
      lastAttackMs = now
      if (tigerActive.value) scene!.triggerHoyoungManualAttack()
      showToast(en.value
        ? `💨 MISS! Whiffing bare-handed pissed off ${targetMob.en}—it laughs and charges at you! (Grab your weapon!)`
        : `💨 MISS！沒拿武器空手揮空，【${targetMob.zh}】笑著被激怒衝過來追你了！（快逃或拿回武器！）`)
      return
    }
  }
  const isCrit = Math.random() < stats.crit
  const rawAtk = tigerActive.value ? stats.dmg : stats.dmg * (isCrit ? stats.critMul : 1) * (0.92 + Math.random() * 0.16)
  const hit = scene!.huntMonster(walk.x, walk.feetY, walk.z, range, rawAtk)
  if (tigerActive.value) {
    scene!.triggerHoyoungManualAttack(hit ?? undefined)
  }
  if (!hit) {
    if (nearbyCrate.value) smashNearbyCrate()
    else if (nearbyShopCrate.value) pilferNearbyShopCrate()
    else if (nearbyOutdoorPotion.value) pilferNearbyOutdoorPotion()
    else lastAttackMs = now
    return
  }
  lastAttackMs = now
  nearbyMonster.value = scene!.nearbyMonster(walk.x, walk.feetY, walk.z, range)
  if (hit.killed) {
    const gain = Math.round(hit.mesos * lootMultiplier())
    mesos.value += gain
    saveRpg()
    showToast(en.value ? `⚔️ Defeated ${hit.en}! +${gain.toLocaleString()} Mesos` : `⚔️ 擊倒 ${hit.zh}！獲得 +${gain.toLocaleString()} 楓幣`)
  } else {
    showToast(isCrit
      ? (en.value ? `💥 CRIT -${hit.dmg} to ${hit.en} (${hit.hp}/${hit.maxHp})` : `💥 爆擊 -${hit.dmg}！${hit.zh} HP ${hit.hp}/${hit.maxHp}`)
      : (en.value ? `⚔️ -${hit.dmg} to ${hit.en} (${hit.hp}/${hit.maxHp})` : `⚔️ 攻擊 ${hit.zh} -${hit.dmg}（HP ${hit.hp}/${hit.maxHp}）`))
  }
}
function buyOrEquipGear(item: GearItem | ShopGearItem) {
  const owned = ownedGear.value.includes(item.id)
  if (owned) {
    if (item.slot === 'weapon') equippedWeapon.value = equippedWeapon.value === item.id ? '' : item.id
    else equippedArmor.value = equippedArmor.value === item.id ? '' : item.id
    saveRpg()
    const active = item.slot === 'weapon' ? equippedWeapon.value === item.id : equippedArmor.value === item.id
    reply.value = active
      ? [`已為你換上「${item.zh}」（${item.descZh}），祝冒險順利！`, `Equipped ${item.en} (${item.descEn})!`]
      : [`已暫時卸下「${item.zh}」，隨時可再換上。`, `Unequipped ${item.en}.`]
    return
  }
  if (!('buyLine' in item)) return
  if (mesos.value < item.price) {
    const lack = item.price - mesos.value
    reply.value = [
      `還差 ${lack.toLocaleString()} 楓幣喔！可以去外面草坡按 X 打綠水靈／菇菇寶貝、找長老斯坦領新人旅費，或逛新地標賺楓幣！`,
      `You need ${lack.toLocaleString()} more Mesos! Hunt slimes outside (press X), visit Chief Stan, or explore new shops to earn Mesos!`,
    ]
    return
  }
  mesos.value -= item.price
  ownedGear.value = [...ownedGear.value, item.id]
  if (item.slot === 'weapon') equippedWeapon.value = item.id
  else equippedArmor.value = item.id
  saveRpg()
  reply.value = caughtWeaponStealing.value
    ? ['哼……算你識相乖乖付錢！這件裝備拿去吧，下次別再打我門口貨箱的主意了！', 'Hmph… you paid up. We’re square! Take your gear and leave my crate alone next time!']
    : item.buyLine
  caughtWeaponStealing.value = false
  showToast(en.value ? `${item.icon} Bought & equipped ${item.en}!` : `${item.icon} 購買並裝備【${item.zh}】！`)
}
function grantSpeedBoost() {
  speedBuffUntil.value = Date.now() + 60_000
}
function grantWindBlessing() {
  injuries.value = 0
  speedBuffUntil.value = jumpBuffUntil.value = Date.now() + 90_000
}
function buyPotion(item: ShopPotionItem) {
  if (item.id === 'heartContainer' && shopHeartsBought.value >= 2) {
    reply.value = ['商店限購的 2 顆心之容器你都拿滿囉！想再擴充愛心上限，就去深林棧道討伐 6 大 BOSS 拿首殺心之容器吧！', 'You already bought both shop Heart Containers! Defeat the 6 Deep Forest Bosses for more!']
    return
  }
  if (mesos.value < item.price) {
    reply.value = [
      `楓幣不夠喔！去草坡按 X 打幾隻菇菇寶貝或綠水靈馬上就賺夠了！`,
      `Not enough Mesos! Press X to hunt a few Orange Mushrooms or Slimes outside!`,
    ]
    return
  }
  mesos.value -= item.price
  if (item.id === 'heartContainer') {
    shopHeartsBought.value++
    bonusHearts.value = Math.min(8, bonusHearts.value + 1)
    injuries.value = 0
  } else if (item.id === 'redPotion') {
    if (injuries.value > 0) injuries.value = 0
    else redPotions.value++
  } else if (item.id === 'bluePotion') {
    grantSpeedBoost()
  } else {
    grantWindBlessing()
  }
  saveRpg()
  if (caughtPotionStealing.value && item.id !== 'heartContainer') {
    reply.value = ['哼哼，算你有良心進來買單啦！這次原諒你，下次再偷拿門口的藥水我可要翻倍收費囉～', 'Well, you came in and paid! I forgive you this time. Swipe another bottle and I’ll charge double!']
    caughtPotionStealing.value = false
  } else {
    reply.value = item.buyLine
  }
  showToast(en.value ? `${item.icon} Purchased ${item.en}!` : `${item.icon} 已購買【${item.zh}】！`)
}

type Line = readonly [zh: string, en: string]
type Topic = readonly [label: Line, reply: Line, action?: 'apologizeWeapon' | 'apologizePotion' | 'heal' | 'style' | 'portal' | 'shopWeapon' | 'shopPotion' | 'questStan' | 'questMing' | 'questGrendel' | 'questAthena' | 'windBlessing' | 'questFm']
const dialogues: Record<NearbyNpcInfo['kind'], { greeting: Line; topics: Topic[] }> = {
  athena: {
    greeting: [
      '在弓箭手村的綠蔭下，我將弓技與信念傳遞給每一位追尋夢想的弓箭手……來，聽聽看。你能從樹葉的聲音，聽出風往哪裡吹嗎？',
      'Here under the trees of Henesys, I teach every aspiring archer how to draw a bow and trust their aim. Listen closely. Can you tell which way the wind blows by the rustle of the leaves?',
    ],
    topics: [
      [['🏹 接受弓箭手轉職試煉（領取見習賞金）', '🏹 Take the Bowman Trial (Apprentice Bounty)'], [
        '第一課，搭箭前先看看靶後。若有孩子跑去撿箭，就算瞄得再準，也要放下弓。記住這一點，試煉就開始了。收下這 600 楓幣，去挑一把合手的弓吧！',
        'Your first lesson begins before you nock an arrow. Look beyond the target. If a child runs out to fetch an arrow, lower your bow. Take these 600 Mesos toward a bow that fits your hand.',
      ], 'questAthena'],
      [['🍃 領取「精靈風之祝福」', '🍃 Receive the Elven Wind Blessing'], [
        '讓風托住你的腳步，像一片葉子那樣輕輕落地。愛心都補滿了！接下來 90 秒，移速 +16%、跳躍 +8%。風停了，隨時回來找我。',
        'May the wind lift your heels and set you down as softly as a leaf. Your hearts are full! Enjoy +16% speed and +8% jump for 90 seconds. Come back when the breeze fades.',
      ], 'windBlessing'],
      [['🔥 請教深林討伐戰弓手要訣', '🔥 Ask for Deep Forest Raid Tips'], [
        '對上殘暴炎魔或暗黑龍王，用武器店的精靈獵人長弓，射程 16.5 公尺，邊退邊射。地裂就跳，右側來襲往左閃，左側來襲往右閃，側閃時雙腳要著地。遇到高空轟炸，退到 14.5 公尺外，千萬別跳，人在空中會吃雙倍傷害！',
        'Kite Zakum or Horntail with the Weapon Shop’s Elven Longbow. It reaches 16.5 m. Jump over quakes. Stay grounded and dodge left for a strike on the right, right for one on the left. For aerial blasts, back up beyond 14.5 m and keep your feet down. Jumping doubles the damage!',
      ]],
      [['🔭 弓箭手村與培訓中心的故事', '🔭 The Story of Henesys and the School'], [
        '村裡的孩子射中一樓箭靶的紅心後，都會跑上二樓，在綠日旗下替下一位學徒加油。我的老友漢斯曾從魔法森林圖書館用望遠鏡看見旗子晃動，還寫信問我，弓箭手村怎麼一天能升起那麼多次太陽呢？',
        'When a child hits the bull’s-eye downstairs, they run up to cheer the next archer under our green sun banner. My old friend Grendel spotted it waving through his telescope at Ellinia’s Magic Library. He wrote to ask how often the sun rises in Henesys!',
      ]],
    ],
  },
  grendel: {
    greeting: ['噓，書頁翻動的聲音，就是魔法森林的呼吸。', 'Hush. Hear those pages turning? That’s the forest breathing.'],
    topics: [
      [['我想成為法師！（領獎學金）', 'Can I become a mage? (Scholarship)'], ['先點亮掌心的一小簇火，再用它替迷路的人照亮整座森林。這 500 楓幣拿去當見習法師旅費吧！', 'Kindle a spark in your palm. Take these 500 Mesos as your apprentice mage stipend!'], 'questGrendel'],
      [['這裡藏了哪些書？', 'What’s in the collection?'], ['千年前，精靈把星光縫進書脊。上樓繞一圈，找找哪一本還在發亮。', 'A thousand years ago, elves stitched starlight into the bindings. Walk the gallery and see which ones still glow.']],
    ],
  },
  chiefStan: {
    greeting: ['年輕人，坐一會兒吧。今天可有阿勒斯的消息？', 'Rest a moment, traveler. Any news of Alex?'],
    topics: [
      [['💰 領取弓箭手村冒險旅費', '💰 Claim Henesys Traveler Stipend'], ['', ''], 'questStan'],
      [['阿勒斯去哪了？', 'Where did Alex go?'], ['那孩子和我吵了一架就離家了。他知道村裡的小祕密，沿草坡走，不必跟著木道也能到市場。', 'He ran away after an argument. He knew our village secret. You can cross the meadow to the market without ever taking the boardwalk.']],
      [['長老，最近好嗎？', 'How are you, Chief?'], ['腿腳還硬朗！等他回家，我要親自走到村口迎接他。', 'Still steady on my feet! When he comes back, I’ll meet him at the village gate.']],
    ],
  },
  mrsMingMing: {
    greeting: ['慶典就快到了，誰又把緞帶全拿走啦？', 'The festival is almost here. Who took all my ribbons?'],
    topics: [
      [['🎀 幫忙籌備慶典（領賞金）', '🎀 Help prepare the festival (Reward)'], ['', ''], 'questMing'],
      [['草坡上好熱鬧！', 'The meadow is lively!'], ['綠水靈和菇菇寶貝正比誰跳得高。去按 X 教訓牠們還能順便賺楓幣喔！', 'Slimes and Orange Mushrooms are hopping all over the meadow—press X to hunt them for Mesos!']],
    ],
  },
  blacksmith: {
    greeting: ['進來瞧瞧，爐火正旺！想挑把趁手的武器，還是換套耐摔的好鎧甲？', 'Come closer while the forge is hot! Looking to buy a weapon or sturdy armor?'],
    topics: [
      [['🛒 挑選武器與防具（開啟商店）', '🛒 Browse Weapons & Armor Shop'], ['架上的神兵與白銀鎧甲全都明碼標價！買了立刻穿戴生效，挑挑看吧！', 'Everything on the rack is for sale and equips immediately—take your pick!'], 'shopWeapon'],
      [['怎麼賺更多楓幣？', 'How do I earn Mesos?'], ['去外面草坡按 X 打綠水靈、菇菇寶貝最直接！逛新商店、找長老斯坦或幫自由市場顧攤也都能領賞金喔！', 'Press X outside to hunt Slimes & Mushrooms, explore new shops, visit Chief Stan, or earn Free Market dividends!']],
      [['森林深處有什麼消息？', 'News from the deep woods?'], ['獵人說，林子深處又出現黑魔法師的印記。若連鳥都不唱了，就趕緊回頭。', 'Hunters spotted the Black Mage’s mark again. If the birds fall silent, turn back.']],
    ],
  },
  potionClerk: {
    greeting: ['一路辛苦了，要補點紅藍藥水，還是先試喝一瓶？', 'Long walk? Need to stock up on potions, or try a warm sample?'],
    topics: [
      [['🛒 購買冒險藥水（開啟商店）', '🛒 Open Potion Shop'], ['紅水隨身補血、藍水輕身疾走、萬能藥雙重祝福，出門冒險必備喔！', 'Red potions heal on the go, blue potions boost speed, and elixirs grant both!'], 'shopPotion'],
      [['免費試喝活力紅水', 'Try a free red potion'], ['愛心都補滿啦！慢慢走，別讓我擔心喔。', 'Your hearts are all full! Take it easy out there.'], 'heal'],
      [['紅水怎麼調？', 'What’s the recipe?'], ['晨露、紅莓，再加一滴蜂蜜。最後一味是讓你願意喝第二口的祕密。', 'Morning dew, red berries and a drop of honey. That last bit keeps you coming back.']],
    ],
  },
  bigHeadward: {
    greeting: ['哼哼，本王子比克・艾德華的剪刀從不失手——頭髮交給我，勇氣你自己帶！', 'Heh, Prince Big Headward never misses—I’ve got the scissors, you bring the courage!'],
    topics: [
      [['試試比克・艾德華的隨機驚喜髮型！', 'Try Big Headward’s random hairstyle!'], ['', ''], 'style'],
      [['王子，你的大頭跟紅玫瑰超有氣勢！', 'Love the rose and royal look, Prince!'], ['有眼光！這顆高貴的大頭每天得抹三層晨露髮蠟，才配得上維多利亞島第一美髮王子的稱號！', 'Sharp eye! This royal mane takes three coats of morning-dew pomade every single sunrise!']],
    ],
  },
  nursePretty: {
    greeting: ['來，讓我看看有沒有擦傷。', 'Let me check those scrapes.'],
    topics: [
      [['接受漂亮護士療癒護理', 'Get a healing treatment'], ['貼上小熊貼布，所有愛心都滿啦！', 'One bear bandage and all hearts are full!'], 'heal'],
      [['最近流行什麼妝？', 'What’s the latest look?'], ['莓果腮紅配一點星光眼影，眨眼就像小精靈！', 'Berry blush and a touch of starlight on the lids. Every blink sparkles!']],
    ],
  },
  fmGuide: {
    greeting: ['精靈商人攤位慢慢逛，想賺外快或趕時間就找我！', 'Browse the Elf Merchant stalls, collect market dividends, or warp via the portal!'],
    topics: [
      [['啟動次元傳送門！', 'Activate the portal!'], ['想去哪裡？', 'Where to?'], 'portal'],
      [['🪙 幫精靈商人巡店領分紅（+250 楓幣）', '🪙 Collect Elf Stall Dividend (+250 Mesos)'], ['', ''], 'questFm'],
      [['今天行情如何？', 'How’s business?'], ['1 洞 60% 手套攻卷剛被秒殺！日鏢跟工地手套也正熱賣中呢。', '60% Gloves for ATT scrolls in Room 1 sold out in seconds! Ilbi and Work Gloves are booming too.']],
    ],
  },
}
const hairResults: Line[] = [
  ['菇菇寶貝妹妹頭！下雨記得別站在樹下，會被採走。', 'Mushroom bob! Avoid foragers on rainy days.'],
  ['綠水靈果凍捲！你停下來了，瀏海還在跳。', 'Slime curls! You stopped moving, but your bangs didn’t.'],
  ['豎琴尾巴沖天炮！小心經過低矮的門框。', 'A sky-high ponytail! Duck under doorframes.'],
]
const reply = ref<Line>(['', ''])
const portalOpen = ref(false)
const portals = [['魔法圖書館', 'Magic Library'], ['聖小熊小屋', 'HolyBear Cabin'], ['邱比特公園', 'Cupid Park'], ['武器商店', 'Weapon Shop'], ['🔥 深林討伐戰（6大BOSS）', '🔥 Deep Forest Boss Raid'], ['🏹 弓箭手培訓中心', '🏹 Bowman School']] as const
const dialogueTopics = computed<Topic[]>(() => {
  const kind = activeNpc.value?.kind
  if (!kind) return []
  const topics = dialogues[kind].topics
  if (kind === 'blacksmith' && caughtWeaponStealing.value) {
    return [...topics, [['🙇 誠懇道歉（不敢再撬箱了）', '🙇 Apologize sincerely'], ['哼，知道錯就好。這次原諒你，下回想敲東西就來幫我打鐵！', 'Hmph. You’re forgiven. Next time you feel like hammering, come work the forge!'], 'apologizeWeapon']]
  }
  if (kind === 'potionClerk' && caughtPotionStealing.value) {
    return [...topics, [['🙇 誠懇道歉（保證不再偷拿）', '🙇 Apologize sincerely'], ['噗哧，瞧你緊張的！這次就原諒你啦，下回記得先付錢再開瓶喔～', 'Hehe, relax! I forgive you. Just pay before you pop the cork next time!'], 'apologizePotion']]
  }
  return topics
})
function talk() {
  if (!nearbyNpc.value || locked.value) return
  stop()
  drag = null
  targetX = x
  targetY = y
  walk.vx = walk.vz = 0
  activeNpc.value = nearbyNpc.value
  const kind = activeNpc.value.kind
  if (kind === 'blacksmith' && caughtWeaponStealing.value) {
    reply.value = ['😒 哼，剛才在外面偷撬我貨箱的就是你吧？這次進來手別亂伸，想拿神兵就乖乖付錢！', '😒 Hmph. You tried to pry open my crate, didn’t you? Hands to yourself. Pay up if you want a fine weapon!']
  } else if (kind === 'potionClerk' && caughtPotionStealing.value) {
    reply.value = ['😤 哎呀～這不是剛才在門口順手牽羊的「大客戶」嗎？門外的我都收進來了，想喝就進來乖乖買單喔！', '😤 Well, if it isn’t my “best customer” from outside! I brought the bottles in. If you’re thirsty, you’ll have to pay!']
  } else {
    reply.value = dialogues[kind].greeting
  }
  portalOpen.value = false
  shopMode.value = 'none'
}
function claimOnce(key: string, amount: number, firstLine: Line, againLine: Line) {
  if (!claimedRewards.value.includes(key)) {
    claimedRewards.value = [...claimedRewards.value, key]
    mesos.value += amount
    saveRpg()
    reply.value = firstLine
    showToast(en.value ? `💰 Received +${amount.toLocaleString()} Mesos!` : `💰 獲得賞金 +${amount.toLocaleString()} 楓幣！`)
  } else {
    reply.value = againLine
  }
}
function chooseTopic([, line, action]: Topic) {
  if (action === 'apologizeWeapon') caughtWeaponStealing.value = false
  if (action === 'apologizePotion') caughtPotionStealing.value = false
  if (action === 'heal') injuries.value = 0
  if (action === 'windBlessing') grantWindBlessing()
  portalOpen.value = action === 'portal'
  shopMode.value = action === 'shopWeapon' ? 'weapon' : action === 'shopPotion' ? 'potion' : 'none'
  if (action === 'style') {
    reply.value = hairResults[Math.floor(Math.random() * hairResults.length)]
    return
  }
  if (action === 'questAthena') {
    claimOnce('quest-athena', 600, line, ['見習賞金已經交給你了。今天換個練習，試著在風向改變前，聽見第一片葉子翻面的聲音。', 'You’ve collected your bounty. Today, listen for the first leaf turning just before the wind shifts.'])
    return
  }
  if (action === 'questGrendel') {
    claimOnce('quest-grendel', 500, line, ['你的魔力氣息越來越沉穩了！去圖書館二樓星象迴廊走走吧。', 'Your mana grows steadier! Take a stroll along the upper celestial gallery.'])
    return
  }
  if (action === 'questStan') {
    if (!claimedRewards.value.includes('quest-stan')) {
      claimOnce('quest-stan', 600,
        ['年輕人出外冒險辛苦啦！這 600 楓幣新手旅費拿去買紅水或存錢換武器吧！', 'Safe travels, adventurer! Take 600 Mesos to buy potions or save for a weapon!'],
        ['', ''])
    } else if (mesos.value < 200) {
      mesos.value += 200
      saveRpg()
      reply.value = ['錢袋空啦？拿這 200 楓幣應急，也可以去外面草坡按 X 打綠水靈賺錢喔！', 'Running low? Take 200 Mesos—and remember you can hunt Slimes outside with X!']
      showToast(en.value ? '💰 Chief Stan gave +200 Mesos!' : '💰 長老斯坦給了急難旅費 +200 楓幣！')
    } else {
      reply.value = ['錢袋還鼓鼓的呢！好好善用楓幣去武器店和藥水店補貨吧。', 'Your pouch is already healthy! Visit the Weapon and Potion shops to gear up.']
    }
    return
  }
  if (action === 'questMing') {
    claimOnce('quest-ming', 500,
      ['太感謝你幫忙整理慶典緞帶啦！這 500 楓幣酬勞請收下！', 'Thank you so much for helping with the festival ribbons! Here are 500 Mesos!'],
      ['慶典佈置得超漂亮，多虧了你的幫忙呢！', 'The festival decorations look wonderful thanks to you!'])
    return
  }
  if (action === 'questFm') {
    const now = Date.now()
    if (now >= fmDividendCooldown.value) {
      fmDividendCooldown.value = now + 45_000
      mesos.value += 250
      saveRpg()
      reply.value = ['剛幫四位精靈商人結算完 1 洞賣卷收益，這是你的巡店分紅 +250 楓幣！', 'Settled the Elf Merchants’ scroll sales—here is your +250 Mesos dividend!']
      showToast(en.value ? '🪙 Free Market dividend +250 Mesos!' : '🪙 自由市場精靈商人分紅 +250 楓幣！')
    } else {
      const wait = Math.ceil((fmDividendCooldown.value - now) / 1000)
      reply.value = [`精靈商人正在清點剛賣出的日鏢，再過 ${wait} 秒就能領下一波分紅！`, `The Elf Merchants are counting Ilbi sales—check back in ${wait}s for the next dividend!`]
    }
    return
  }
  reply.value = line
}
function travel(i: number) {
  activeNpc.value = null
  shopMode.value = 'none'
  if (i < 2) visit(i === 0 ? 6 : 0)
  else if (i === 5) visit(8)
  else if (i === 4) {
    enterPath(null)
    walk.x = 0
    walk.z = -31.5
    walk.feetY = walk.fallStartY = 0.30
    walk.eyeOffset = 1.40
    x = targetX = 0
    y = targetY = 0
    destination.value = 2
    refresh()
    showToast(en.value ? '🔥 Entered Deep Forest Boss Trail! Walk north to challenge 6 Bosses!' : '🔥 已傳送至深林討伐棧道！往前直走迎戰 6 大經典 BOSS！')
  } else {
    destination.value = 4
    teleportHenesysStop(henesysStops.value.findIndex(s => s.key === (i === 2 ? 'cupid' : 'shop')))
  }
}
let npcDismissedAt = 0
function dismissNpc(event: Event) {
  const recent = performance.now() - npcDismissedAt < 350
  if (!saveModalOpen.value && !activeNpc.value && !telescopeOpen.value && !recent) return
  event.preventDefault()
  event.stopPropagation()
  if (saveModalOpen.value) {
    closeSaveModal()
    npcDismissedAt = performance.now()
    return
  }
  if (telescopeOpen.value) {
    closeTelescope()
    npcDismissedAt = performance.now()
    return
  }
  if (activeNpc.value) {
    activeNpc.value = null
    shopMode.value = 'none'
    npcDismissedAt = performance.now()
  }
}
function aimTelescopeAt(targetPos: readonly [number, number, number], zoomIdx?: number) {
  if (!available.value) return
  const view = scene!.MAGIC_LIBRARY_TELESCOPE_VIEW
  const dx = targetPos[0] - view.x
  const dy = targetPos[1] - view.y
  const dz = targetPos[2] - view.z
  const horiz = Math.hypot(dx, dz)
  targetX = Math.atan2(dx, -dz)
  targetY = Math.max(-SCOPE_PITCH_LIMIT, Math.min(SCOPE_PITCH_LIMIT, -Math.atan2(dy, horiz)))
  if (typeof zoomIdx === 'number') setScopeZoom(zoomIdx)
  if (paused.value) { x = targetX; y = targetY; refresh() }
}
function setScopeZoom(idx: number) {
  const clamped = Math.max(0, Math.min(SCOPE_ZOOMS.length - 1, idx))
  scopeZoomIdx.value = clamped
  walk.telescopeFov = SCOPE_ZOOMS[clamped].fov
  if (paused.value) refresh()
}
function openTelescope() {
  if (!available.value || !exploring.value || locked.value || activeNpc.value || telescopeOpen.value) return
  stop()
  savedScopeLook = { x: targetX, y: targetY }
  telescopeOpen.value = true
  const village = SCOPE_TARGETS[0]
  aimTelescopeAt(village.pos, village.zoom)
  x = targetX
  y = targetY
  if (paused.value) refresh()
}
function closeTelescope() {
  if (!telescopeOpen.value) return
  stop()
  telescopeOpen.value = false
  walk.telescopeFov = 0
  if (savedScopeLook) {
    x = targetX = savedScopeLook.x
    y = targetY = savedScopeLook.y
    savedScopeLook = null
  }
  if (paused.value) refresh()
}
function toggleTelescope() {
  if (telescopeOpen.value) closeTelescope()
  else openTelescope()
}
function onScopeWheel(event: WheelEvent) {
  if (!telescopeOpen.value) return
  event.preventDefault()
  setScopeZoom(scopeZoomIdx.value + (event.deltaY < 0 ? 1 : -1))
}
function compassDir(deg: number) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return dirs[Math.round(deg / 45) % 8]
}
const walkState = ref<'ready' | 'air' | 'hurt' | 'lost' | 'fatal' | 'strike' | 'defeated' | 'drowning' | 'drowned'>('ready')
const drownProgress = ref(0)
const gameOver = computed(() => walkState.value === 'lost' || walkState.value === 'fatal' || walkState.value === 'defeated' || walkState.value === 'drowned')
const locked = computed(() => cloudRescue.active || gameOver.value || walkState.value === 'strike' || walkState.value === 'drowning')

let walkTimer: ReturnType<typeof setTimeout> | undefined
const GRAVITY = 16.5
const JUMP_VY = 5.6
const MAX_FALL_VY = -24
const AIR_CONTROL = 0.28
const EDGE_HOLD_THRESHOLD = 0.55
const SAFE_DROP_HEIGHT = 3.6
const VALLEY_DEATH_Y = -9.5
const ladders = computed(() => available.value ? scene!.villageClimbs : [])
let context: WebGL2RenderingContext | null = null
const arrows = [['ArrowLeft', ArrowLeft, '左轉', 'Turn left'], ['ArrowUp', ArrowUp, '前進', 'Forward'], ['ArrowDown', ArrowDown, '後退', 'Back'], ['ArrowRight', ArrowRight, '右轉', 'Turn right']] as const
const moveKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD'])
const held = new Set<string>()
function movementKey(event: KeyboardEvent) {
  if (moveKeys.has(event.code)) return event.code
  // NumLock 或 Shift 在按住期間切換，放開時仍以實體鍵配對。
  if (/^Numpad[8246]$/.test(event.code)) {
    return event.type === 'keyup' || event.key.startsWith('Arrow') ? event.code : ''
  }
  return moveKeys.has(event.key) ? event.key : ''
}
// Start ahead of the rotated sofa collision volume, including the player radius.
const cabinStartZ = 3.36
let orbitDrag: { id: number; x: number } | null = null
const walk = shallowReactive({
  get orbiting() { return orbitDrag !== null },
  x: 0, z: cabinStartZ, vx: 0, vz: 0, sway: 0, bob: 0,
  feetY: -1.73, vy: 0, airborne: false, fallStartY: -1.73, edgeHoldTimer: 0, eyeOffset: 1.4,
  henesysRoom: null as string | null, henesysRoomLabel: '', henesysRoomLabelEn: '',
  nearVillageDoor: null as string | null, nearVillageDoorLabel: '', nearVillageDoorLabelEn: '',
  nearestStopIdx: 0, nearestConnector: null as 'westLink' | 'eastLink' | 'shortBridge' | 'ropeBridge' | null,
  path: null as number | 'bridge' | 'henesys' | 'shortBridge' | 'ropeBridge' | 'eastLink' | 'westLink' | null,
  height: 0, across: 0, pan: 0, returning: false, frontClimb: false, logOffset: 0,
  parkSide: null as -1 | 1 | null, parkDist: 0, room: -1, entry: 0,
  telescopeFov: 0,
})
const isOpenWorld = computed(() => walk.path === null || walk.path === 'henesys')
const junction = computed(() => walk.path !== null ? '' : (walk.z >= -.3 && walk.z <= .55 && Math.abs(walk.x) <= 2.2) ? 'village' : (walk.z >= .85 && walk.z <= 2.3 && Math.abs(walk.x) <= 1.6) ? 'porch' : (walk.z < -3 && walk.z > -13.8 && Math.abs(walk.x) <= 4.5 && walk.feetY > -1 && walk.feetY < 2) ? 'bridge' : '')
const hasRouteBar = computed(() => !telescopeOpen.value && Boolean((walk.path === null && walk.henesysRoom) || junction.value || walk.path !== null))
const hasActionBar = computed(() => exploring.value && !locked.value && !activeNpc.value && !telescopeOpen.value)
const henesysStops = computed(() => available.value ? scene!.HENESYS_STOPS : [])
const currentHenesysIdx = computed(() => {
  const list = henesysStops.value
  if (!list.length) return -1
  return Math.max(0, Math.min(list.length - 1, walk.nearestStopIdx))
})
const currentHenesysStop = computed(() => currentHenesysIdx.value >= 0 ? henesysStops.value[currentHenesysIdx.value] : null)
const nearbyLadder = computed(() => available.value && isOpenWorld.value && walk.room < 0 ? scene!.getNearbyLadder(walk.x, walk.feetY, walk.z) : null)
const climbing = ref(0)
const nearLeftLadder = computed(() => walk.path === 'westLink' ? walk.across <= WEST_LADDER_RANGE : walk.path === 0 && walk.height < 0 && walk.across >= LEFT_LADDER_MIN && walk.across <= LEFT_LADDER_MAX)
const nearShortLadder = computed(() => walk.path === 2 && walk.height === 0)
const nearHighLogLadder = computed(() => walk.path === 4 && walk.height === 1 && Math.abs(walk.across) <= .6)
const nearBridgeLeft = computed(() => walk.path === 'bridge' && walk.across <= -4.2)
const nearBridgeRight = computed(() => walk.path === 'bridge' && walk.across >= -.8)
const LEFT_DECK_Z_MIN = -11.2, LEFT_DECK_Z_MAX = -9.85
const atLeftDeck = computed(() => walk.path === 'bridge' && walk.across === -5 && !level.value && available.value && Math.abs(walk.height - scene!.LEFT_DECK_H) < 1e-4)
const nearLeftDeckEntry = computed(() => walk.path === null && walk.x <= 0 && walk.z >= LEFT_DECK_Z_MIN && walk.z <= LEFT_DECK_Z_MAX && walk.feetY > -0.5 && walk.feetY < 1.5)
const nearbyDoor = computed(() => available.value ? scene!.nearbyDoor(walk) : -1)
const doorwayDirection = ref(0)
let wading = false
function toggleDoor() {
  if (nearbyDoor.value < 0) return
  stop()
  if (walk.room < 0) {
    x = Math.atan2(Math.sin(x + walk.pan), Math.cos(x + walk.pan))
    walk.pan = 0
    walk.room = nearbyDoor.value
    doorwayDirection.value = 1
  } else doorwayDirection.value = doorwayDirection.value < 0 ? 1 : -1
  targetX = targetY = 0
  if (paused.value) refresh()
}
const atLadder = computed(() => walk.room < 0 && (
  nearLeftLadder.value
  || nearHighLogLadder.value
  || nearBridgeLeft.value
  || nearBridgeRight.value
  || (walk.across === 0 && typeof walk.path === 'number' && walk.height >= 0)
))
const facingLadder = computed(() =>
  (typeof walk.path === 'number' && walk.height === 0 && (walk.path === 1 || walk.path === 2 || walk.path === 3 || walk.path === 4))
  || (typeof walk.path === 'number' && walk.height > 0 && walk.height < 1)
  || (walk.path === 'bridge' && !level.value)
)
const canClimbUp = computed(() =>
  walk.path === 'bridge' ? level.value !== 'upper'
    : nearLeftLadder.value || (typeof walk.path === 'number' && walk.height >= 0 && walk.height < 1)
)
const canClimbDown = computed(() =>
  walk.path === 'bridge' ? level.value !== 'lower'
    : nearShortLadder.value || nearHighLogLadder.value || (typeof walk.path === 'number' && walk.height > 0 && walk.across === 0)
)
const autoRun = ref(false)
let running = false, stride = 0
let frame = 0, time = 0, last = 0, x = 0, y = 0, targetX = 0, targetY = 0
let drag: { id: number; x: number; y: number; startX: number; startY: number; startTime: number } | null = null
const autoWalkTarget = ref<{ x: number; z: number } | null>(null)
let autoWalkStuckSec = 0
const canAutoWalk = computed(() => exploring.value && isOpenWorld.value && !resting.value &&
  !telescopeOpen.value && !activeNpc.value && !wardrobeOpen.value && !locked.value)
function cancelAutoWalk() {
  if (!autoWalkTarget.value) return
  autoWalkTarget.value = null
  walk.vx = walk.vz = 0
  scene?.setWalkMarker(null)
}
watch(canAutoWalk, allowed => {
  if (!allowed) cancelAutoWalk()
}, { flush: 'sync' })
let turning = false
let stopLookBias = false
let requireForwardRelease = false

function isKeyActive(code: string) {
  return held.has(code) || dpadKeys.has(code)
}
function step(seconds: number) {
  const turn = Number(isKeyActive('ArrowRight') || isKeyActive('KeyD') || isKeyActive('Numpad6'))
    - Number(isKeyActive('ArrowLeft') || isKeyActive('KeyA') || isKeyActive('Numpad4'))
  const forward = Number(isKeyActive('ArrowUp') || isKeyActive('KeyW') || isKeyActive('Numpad8'))
    - Number(isKeyActive('ArrowDown') || isKeyActive('KeyS') || isKeyActive('Numpad2'))
  if (telescopeOpen.value) {
    const zoomScale = (walk.telescopeFov || 34) / 65
    turning = turn !== 0 || forward !== 0
    if (turn !== 0) targetX += turn * 1.45 * zoomScale * seconds
    if (forward !== 0) targetY = Math.max(-SCOPE_PITCH_LIMIT, Math.min(SCOPE_PITCH_LIMIT, targetY - forward * 1.15 * zoomScale * seconds))
    walk.vx = walk.vz = walk.bob = walk.sway = 0
    return
  }
  turning = turn !== 0
  if (turning || drag || walk.path !== 'henesys') stopLookBias = false
  if (turning) {
    x += walk.pan
    targetX += walk.pan
    walk.pan = 0
    targetX += turn * (running || autoRun.value ? 2.6 : 2.1) * seconds
  }
  if (walk.room >= 0) {
    if (!doorwayDirection.value && forward * Math.cos(x) < 0) doorwayDirection.value = -1
    if (doorwayDirection.value) {
      walk.entry = Math.min(1, Math.max(0, walk.entry + doorwayDirection.value * seconds * .8))
      if (walk.entry === 0 || walk.entry === 1) {
        if (!walk.entry) walk.room = -1
        doorwayDirection.value = 0
      }
    }
    return
  }
  // 站點觀賞偏角（如菇菇鐘正面視角）：首次按 W/S 行走時平滑回正至道路前方，避免卡在側視角度。
  if (stopLookBias && forward !== 0 && !drag) {
    const rec = Math.min(1, seconds * 5.2)
    targetX += (0 - targetX) * rec
    targetY += (0 - targetY) * rec
    if (Math.abs(targetX) < .01 && Math.abs(targetY) < .01) {
      targetX = targetY = 0
      stopLookBias = false
    }
  }
  const inStairs = isOpenWorld.value && Math.hypot(walk.x, walk.z - 5.55) < 3.45 && walk.x >= .98 && walk.x <= 1.52 && walk.z >= 3.44 && walk.z < 6.04
  const speed = (inStairs ? 1.85 : !autoWalkTarget.value && (running || autoRun.value) ? 8.5 : 4.8) * (!walk.airborne && wading ? 0.68 : 1) * speedMultiplier()
  const ease = Math.min(1, seconds * 5)
  // 撞欄杆時只緩動鏡頭側傾。
  const strafe = isOpenWorld.value ? walk.vx*Math.cos(x)-walk.vz*Math.sin(x) : walk.vx
  walk.sway = paused.value ? 0 : walk.sway+(strafe-walk.sway)*ease
  if (!isOpenWorld.value) {
    // 非開放世界：僅保留 7 座梯子攀爬與舊支橋軌道平滑動畫
    if (forward <= 0) requireForwardRelease = false
    const effectiveForward = requireForwardRelease && forward > 0 ? 0 : forward
    const isShaft = () =>
      (typeof walk.path === 'number' && !walk.across && walk.height > 0 && walk.height < 1)
      || (walk.path === 'bridge' && !level.value && (walk.across !== 0 || walk.height !== 0) && !atLeftDeck.value)
    const wasShaft = isShaft()
    const result = scene!.moveOnLadder(walk, turn, effectiveForward, seconds * speed, climbing.value, x, !!drag)
    if (result === 'jump') return triggerJump()
    if (result && result !== level.value) {
      climbing.value = 0
      walk.vx = walk.vz = 0
      if (result === 'balcony' && walk.path === 4 && walk.height === 1 && forward > 0) requireForwardRelease = true
    }
    if (result === 'exit') {
      // 從梯子或支橋走回開放世界時，精準對齊當前 3D 落點並保留玩家視角朝向
      let preservedYaw: number | null = null
      let outX = walk.x, outZ = walk.z, outFeetY = -1.73, outEye = 1.4
      if (walk.path === 'bridge') {
        if (walk.across === -5) {
          outX = -.95
          outZ = -10.25
          outFeetY = .3
          if (!paused.value) { x -= .1655; y -= .23 }
        } else {
          outX = 3.32
          outZ = -10.15
          outFeetY = .3
        }
      } else if ((walk.path === 0 || walk.path === 2) && available.value) {
        preservedYaw = scene!.pathYaw(walk.path) - walk.pan - x
        outX = walk.path === 0 ? -.95 : .95
        outZ = .35
        outFeetY = -1.73
        walk.sway = 0
      }
      enterPath(null, true)
      walk.x = outX
      walk.z = outZ
      walk.feetY = walk.fallStartY = outFeetY
      walk.eyeOffset = outEye
      walk.height = Math.max(0, outFeetY + 1.73)
      if (preservedYaw !== null) x = targetX = Math.atan2(Math.sin(-preservedYaw), Math.cos(-preservedYaw))
    } else if (result !== 'balcony') level.value = result
    // 若沿舊支橋走進弓箭手村終點（moveOnLadder 切為 'henesys'），立即對齊 3D 開放世界座標
    if (walk.path === 'henesys' && available.value) {
      x = targetX = -scene!.henesysYaw(walk.across) + walk.pan
      walk.pan = 0
      const hitPos = scene!.resolveOpenWorldStep(walk.x, walk.z, walk.x, walk.z, walk.feetY, false)
      walk.x = hitPos.x
      walk.z = hitPos.z
      walk.feetY = walk.fallStartY = hitPos.floorY ?? walk.feetY
      walk.eyeOffset = hitPos.eyeOffset
      walk.nearestStopIdx = hitPos.nearestStopIdx
    }
    if (!wasShaft && isShaft() && !drag && !turning) {
      x = Math.atan2(Math.sin(x + walk.pan), Math.cos(x + walk.pan))
      walk.pan = 0
      targetX = targetY = 0
    }
    return
  }

  // ===== 全地圖開放世界統一 3D 自由移動、跳躍、邊緣防手滑與重力落體 =====
  let moveX = forward * Math.sin(x)
  let moveZ = forward * Math.cos(x)
  const target = autoWalkTarget.value
  if (target) {
    const dx = target.x - walk.x, dz = target.z - walk.z
    const dist = Math.hypot(dx, dz)
    if (dist < .38) cancelAutoWalk()
    else {
      // Camera yaw is -x. Follow the shortest arc while steering directly toward the hit.
      const delta = Math.atan2(dx, -dz) - x
      targetX = x + Math.atan2(Math.sin(delta), Math.cos(delta))
      moveX = dx / dist
      moveZ = -dz / dist
    }
  }
  if (!walk.airborne) {
    walk.vx += (moveX * speed - walk.vx) * ease
    walk.vz += (moveZ * speed - walk.vz) * ease
  } else {
    // 空中保有起跳水平動量，保留輕微方向微調（AIR_CONTROL = 0.28）
    const airEase = Math.min(1, seconds * 4.5 * AIR_CONTROL)
    if (forward !== 0 || autoWalkTarget.value) {
      walk.vx += (moveX * speed - walk.vx) * airEase
      walk.vz += (moveZ * speed - walk.vz) * airEase
    } else {
      const dragAir = Math.exp(-seconds * 0.45)
      walk.vx *= dragAir
      walk.vz *= dragAir
    }
  }
  const loftLift = 3.18 // 樓板面 1.45 - 一樓地板 -1.73
  const onLoft = (walk.feetY - (-1.73)) > loftLift * .55
  const prevX = walk.x, prevZ = walk.z
  let nextX = walk.x + walk.vx * seconds
  let nextZ = walk.z - walk.vz * seconds
  if (junction.value !== 'village') choosing.value = false

  // 只限制門檻、樓梯、欄杆與閣樓外牆，兩層傢俱由場景統一處理。
  const prevCabinR = Math.hypot(prevX, prevZ - 5.55)
  const nextCabinR = Math.hypot(nextX, nextZ - 5.55)
  if (Math.max(prevZ, nextZ) > 2.4 && Math.min(prevCabinR, nextCabinR) < 3.38) {
    const eps = .001
    let cx = nextX
    let cz = nextZ
    const planeZ = (plane: number, blockedX: boolean) => {
      if (!blockedX) return
      if (prevZ <= plane && cz > plane) { cz = plane - eps; walk.vz = 0 }
      else if (prevZ >= plane && cz < plane) { cz = plane + eps; walk.vz = 0 }
    }
    if (prevCabinR < 3.38) planeZ(2.54, Math.abs(prevX) > .80)
    // 閣樓畫廊欄杆 z=5.98（中心界 6.04）：地面步行擋住，按 Space 起跳可安全躍下一樓（3.18m < 3.6m）
    if (!onLoft && prevZ >= 6.04) planeZ(6.04, prevX > .74)
    if (onLoft && !walk.airborne) planeZ(6.04, prevX < .98 || prevX > 1.52)
    else if (!onLoft && prevX > .74 && prevX < .98) planeZ(3.58, true)
    if (onLoft && Math.abs(prevX) < 2.62 && Math.hypot(prevX, prevZ - 5.55) <= 2.62 && Math.hypot(prevX, cz - 5.55) > 2.62) {
      const dz = Math.sqrt(2.62 * 2.62 - prevX * prevX)
      cz = prevZ >= 5.55 ? 5.55 + dz - eps : 5.55 - dz + eps
      walk.vz = 0
    }
    // --- X 軸 ---
    if (!walk.airborne && cz > 3.58 && cz < 6.04 && prevX >= .98 && prevX <= 1.52) {
      if (cx < .98 || cx > 1.52) {
        cx = Math.max(.98, Math.min(1.52, cx))
        walk.vx = 0
      }
    } else if (!onLoft && cz > 3.58 && cz < 6.04 && prevX < .98 && cx > .74) {
      cx = Math.min(prevX, .74)
      walk.vx = 0
    }
    if (onLoft && Math.abs(cz - 5.55) < 2.62 && Math.hypot(prevX, cz - 5.55) <= 2.62 && Math.hypot(cx, cz - 5.55) > 2.62) {
      const dx = Math.sqrt(2.62 * 2.62 - (cz - 5.55) * (cz - 5.55))
      cx = Math.sign(prevX || cx) * (dx - eps)
      walk.vx = 0
    }
    nextX = cx
    nextZ = cz
  }

  // 門廊與支橋口只能跳出。其餘崖緣需持續向外頂住，轉向或側滑即重新計時。
  const currentStopIdx = walk.path === 'henesys' ? walk.nearestStopIdx : -1
  let res = scene!.resolveOpenWorldStep(prevX, prevZ, nextX, nextZ, walk.feetY, walk.airborne, walk.airborne, currentStopIdx)
  const nearNorthGate = prevZ >= -0.5 && prevZ < 6.8 && Math.abs(prevX) <= 13.5 // 含西支橋起點的圓木道
  const pushingOut = moveX * (nextX - res.x) - moveZ * (nextZ - res.z) > 0
  const heldAtEdge = !walk.airborne && !nearNorthGate && res.offCliff && pushingOut
    && Math.hypot(res.x - prevX, res.z - prevZ) < 0.012
  walk.edgeHoldTimer = heldAtEdge ? walk.edgeHoldTimer + seconds : 0
  if (walk.edgeHoldTimer >= EDGE_HOLD_THRESHOLD) {
    res = scene!.resolveOpenWorldStep(prevX, prevZ, nextX, nextZ, walk.feetY, true, false, currentStopIdx)
  }

  const corrX = res.x - nextX
  const corrZ = res.z - nextZ
  const corrSq = corrX * corrX + corrZ * corrZ
  if (corrSq > 1e-8) {
    // 僅扣除指向牆內的法線速度分量，完整保留沿圓形噴泉／長椅／斜牆／護欄的切線滑行速度，避免擦邊變龜速
    const invCorr = 1 / Math.sqrt(corrSq)
    const nx = corrX * invCorr
    const nz = corrZ * invCorr
    // 世界空間位移速度為 (walk.vx, -walk.vz)
    const vDotN = walk.vx * nx - walk.vz * nz
    if (vDotN < 0) {
      walk.vx -= vDotN * nx
      walk.vz += vDotN * nz
    }
  }
  walk.x = res.x
  walk.z = res.z
  if (autoWalkTarget.value) {
    autoWalkStuckSec = Math.hypot(res.x - prevX, res.z - prevZ) < .005 ? autoWalkStuckSec + seconds : 0
    if (autoWalkStuckSec > .4 || Math.hypot(autoWalkTarget.value.x - res.x, autoWalkTarget.value.z - res.z) < .38)
      cancelAutoWalk()
  }
  wading = !walk.airborne && res.waterDepth > 0 && !res.drowning
  walk.henesysRoom = res.insideHouseKey
  walk.henesysRoomLabel = res.insideHouseLabelZh
  walk.henesysRoomLabelEn = res.insideHouseLabelEn
  walk.nearVillageDoor = res.nearDoorKey
  walk.nearVillageDoorLabel = res.nearDoorLabelZh
  walk.nearVillageDoorLabelEn = res.nearDoorLabelEn
  walk.nearestStopIdx = res.nearestStopIdx
  walk.nearestConnector = res.nearestConnector
  walk.path = res.inHenesysZone ? 'henesys' : null

  // 垂直重力與著陸／摔傷／墜谷／溺水結算
  if (!walk.airborne) {
    if (!res.hasFloor || (res.floorY !== null && walk.feetY - res.floorY > 0.65)) {
      walk.airborne = true
      walk.fallStartY = walk.feetY
      walk.vy = 0
      walk.edgeHoldTimer = 0
    } else if (res.floorY !== null) {
      const dy = res.floorY - walk.feetY
      // 培訓中心的樓梯已提供連續斜坡高度，再插值會讓疾跑時的腳底落後於坡面。
      walk.feetY = walk.henesysRoom === 'bowmanSchool' || Math.abs(dy) <= 0.14 ? res.floorY : walk.feetY + dy * Math.min(1, seconds * 18)
      walk.fallStartY = walk.feetY
      walk.eyeOffset += (res.eyeOffset - walk.eyeOffset) * Math.min(1, seconds * 12)
      walk.height = Math.max(0, walk.feetY - (-1.73))
      if (res.drowning) return waterDrown()
    }
  } else {
    const prevFeetY = walk.feetY
    walk.vy = Math.max(MAX_FALL_VY, walk.vy - GRAVITY * seconds)
    walk.feetY += walk.vy * seconds
    // 聖小熊小屋室內穹頂防護，避免二樓起跳頂穿屋頂
    if (Math.hypot(walk.x, walk.z - 5.55) < 3.3 && walk.feetY > 2.35) {
      walk.feetY = 2.35
      if (walk.vy > 0) walk.vy = 0
    }
    if (walk.vy <= 0) {
      const hits = scene!.queryAllSurfaces(walk.x, walk.z, prevFeetY)
      let land: (typeof hits)[number] | null = null
      for (const h of hits) {
        if (h.y <= prevFeetY + 0.18 && h.y >= walk.feetY - 0.12) {
          if (!land || h.y > land.y) land = h
        }
      }
      if (land) {
        const drop = walk.fallStartY - land.y
        walk.feetY = land.y
        walk.vy = 0
        walk.airborne = false
        walk.eyeOffset = land.eyeOffset
        walk.height = Math.max(0, walk.feetY - (-1.73))
        if (drop >= safeDropHeight.value) {
          if (damagePlayer(1)) {
            finishWalk('fatal')
            return
          }
          lightHurt.value = false
          walkState.value = 'hurt'
          clearTimeout(walkTimer)
          walkTimer = setTimeout(() => { if (walkState.value === 'hurt') walkState.value = 'ready' }, 1700)
        }
        if (res.drowning) return waterDrown()
      } else if (walk.feetY < VALLEY_DEATH_Y) {
        if (!tigerActive.value && (tigerMode.value.id === 'lounge' || !hoyoungCurrentHearts.value)) return finishWalk('lost')
        stop()
        drag = null
        walk.vx = walk.vy = walk.vz = 0
        cloudRescue.startX = walk.x
        cloudRescue.startY = walk.feetY
        cloudRescue.startZ = walk.z
        cloudRescue.elapsed = 0
        cloudRescue.active = true
        scene!.setCloudRescue(true)
        return
      }
    }
  }

  if (!walk.airborne && !res.drowning && walk.path === null && walk.feetY > -3.5 && !cloudRescue.active) {
    lastSafePos.x = walk.x
    lastSafePos.z = walk.z
    lastSafePos.feetY = walk.feetY
    lastSafePos.eyeOffset = walk.eyeOffset
  }
  const pace = Math.hypot(walk.vx, walk.vz)
  stride += pace * seconds * 1.9
  walk.bob = paused.value || walk.airborne ? 0 : Math.sin(stride) * Math.min(1, pace / 5) * .075
}
function triggerJump() {
  cancelAutoWalk()
  if (!scene || !exploring.value || locked.value || resting.value) return
  if (walk.path === 4 && walk.height === 1) {
    // 從高空圓木道起跳直接無縫轉入開放世界自由落體
    const wx = -2.025 + walk.across
    const wy = 5.74 + .58 * Math.sin(wx * .45) + .14
    const curYaw = -walk.pan - x
    walk.path = null
    walk.x = wx
    const side = Math.cos(curYaw) < 0 ? 1 : -1
    walk.z = -1.15 + side * .78
    walk.vz = -side * 2.4
    walk.feetY = wy
    walk.fallStartY = wy
    walk.eyeOffset = 1.12
    walk.height = Math.max(0, wy + 1.73)
    walk.pan = walk.across = walk.logOffset = 0
    x = targetX = Math.atan2(Math.sin(-curYaw), Math.cos(-curYaw))
  }
  if (!isOpenWorld.value) return
  if (walk.airborne || walk.room >= 0 || walk.henesysRoom !== null) return
  walk.airborne = true
  walk.fallStartY = walk.feetY
  walk.vy = JUMP_VY * jumpMultiplier()
  walk.edgeHoldTimer = 0
  if (paused.value) refresh()
}
function finishWalk(reason: 'lost' | 'fatal' | 'defeated' | 'drowned') {
  standUpFromDesk(false)
  wakeUp(false)
  stop()
  drag = null
  walk.airborne = false
  walk.vx = walk.vz = walk.vy = 0
  activeBoss.value = null
  bossIndex.value = -1
  bossWindup.value = 0
  currentSkill.value = null
  walkState.value = reason
  clearTimeout(walkTimer)
}
function bossStrike(killer: Defeat = { zh: '黑魔法師', en: 'the Black Mage', skillKind: 'lethal' }) {
  const boxers = killer.skillKind === 'boxersMushroom' || killer.skillKind === 'boxersBoss'
  if (!boxers && killer.skillKind !== 'lethal' && companionHearts.value > 0) return relay()
  wakeUp(false)
  defeatedBy.value = { ...killer, victim: activeCharacter.value, bothBoxers: boxers && companionBare.value }
  stop()
  drag = null
  walk.vx = walk.vz = 0
  walk.airborne = false
  walk.vy = 0
  clearTimeout(walkTimer)
  walkState.value = 'strike'
  walkTimer = setTimeout(() => finishWalk('defeated'), motion.matches ? 550 : 1350)
}
function waterDrown() {
  wakeUp(false)
  if (walkState.value === 'drowning' || gameOver.value) return
  stop()
  drag = null
  walk.vx = walk.vz = 0
  walk.airborne = false
  walk.vy = 0
  targetY = 0
  clearTimeout(walkTimer)
  drownProgress.value = 0
  walkState.value = 'drowning'
  if (paused.value) refresh()
}
function retryWalk() {
  standUpFromDesk(false)
  standUpFromSofa(false)
  clearTimeout(walkTimer)
  drownProgress.value = 0
  walkState.value = 'ready'
  resetParty()
  activeBoss.value = null
  bossIndex.value = -1
  bossWindup.value = 0
  currentSkill.value = null
  wading = false
  drag = null
  visit(destination.value)
}
function endWalk() {
  standUpFromDesk(false)
  standUpFromSofa(false)
  wakeUp(false)
  autoRun.value = false
  saveModalOpen.value = false
  activeNpc.value = nearbyNpc.value = null
  closeTelescope()
  nearTelescope.value = false
  nearHearth.value = false
  nearWardrobe.value = wardrobeOpen.value = false
  nearBed.value = false
  activeBoss.value = null
  bossIndex.value = -1
  bossWindup.value = 0
  currentSkill.value = null
  clearTimeout(walkTimer)
  drownProgress.value = 0
  walkState.value = 'ready'
  resetParty()
  wading = false
  drag = null
  exploring.value = false
  visit(0)
}
function walking() { return exploring.value && (hearthBurnIn !== null || iceCooldown.value > 0 || tempestCooldown.value > 0 || tempestHits > 0 || relayProtection > 0 || !!autoWalkTarget.value || walk.airborne || walkState.value === 'drowning' || doorwayDirection.value !== 0 || climbing.value !== 0 || held.size > 0 || dpadKeys.size > 0 || Math.hypot(walk.vx,walk.vz) > .02 || Math.abs(targetX - x) > .002 || Math.abs(targetY - y) > .002) }
function press(event: KeyboardEvent) {
  if (event.code === 'Space' || movementKey(event)) cancelAutoWalk()
  if (saveModalOpen.value) {
    if (event.code === 'Escape') dismissNpc(event)
    return
  }
  if (resting.value) {
    if (sittingDesk.value && (event.code === 'KeyX' || event.code === 'KeyV')) {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      event.preventDefault()
      if (event.repeat) return
      return event.code === 'KeyX' ? typeAtDesk() : toggleCamera()
    }
    if (sleeping.value && event.code === 'KeyB') {
      event.preventDefault()
      if (!event.repeat) toggleBedBlanket()
      return
    }
    if (event.code === 'KeyE' || event.code === 'Space' || event.code === 'Escape' || movementKey(event)) {
      event.preventDefault()
      if (event.repeat) return
      if (sittingDesk.value) standUpFromDesk()
      else if (sittingSofa.value) standUpFromSofa()
      else wakeUp(true)
    }
    return
  }
  if (activeNpc.value) {
    if (movementKey(event)) event.preventDefault()
    if (event.code === 'Escape') dismissNpc(event)
    return
  }
  if (telescopeOpen.value) {
    if (event.code === 'Escape') return dismissNpc(event)
    if ((event.code === 'KeyE' || event.code === 'KeyF') && !event.repeat) return closeTelescope()
    if ((event.code === 'Equal' || event.code === 'NumpadAdd') && !event.repeat) return setScopeZoom(scopeZoomIdx.value + 1)
    if ((event.code === 'Minus' || event.code === 'NumpadSubtract') && !event.repeat) return setScopeZoom(scopeZoomIdx.value - 1)
    const key = movementKey(event)
    if (key) {
      event.preventDefault()
      if (!event.repeat) go(key)
    }
    return
  }
  if (!exploring.value) return
  const target = event.target
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement || (target instanceof HTMLElement && target.isContentEditable)) return
  running = event.shiftKey
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (locked.value) {
    if (event.code === 'Space') event.preventDefault()
    return
  }
  if (event.code === 'Space') {
    event.preventDefault()
    if (!event.repeat) triggerJump()
    return
  }
  if (event.code === 'KeyV' && !event.repeat) return toggleCamera()
  if (event.code === 'KeyC' && !event.repeat && cameraMode.value === 'third') {
    scene?.toggleFrontView()
    if (paused.value) refresh()
    return
  }
  if (event.code === 'KeyF' && !event.repeat && nearbyNpc.value) return talk()
  if (event.code === 'Tab' && !event.shiftKey && !wardrobeOpen.value && canSwitch.value) {
    event.preventDefault()
    if (!event.repeat) switchCharacter()
    return
  }
  if (event.code === 'KeyZ' && !event.repeat) return castSkill()
  if (event.code === 'KeyX' && !event.repeat && (tigerActive.value || activeBoss.value || nearbyMonster.value || nearbyCrate.value || nearbyShopCrate.value || nearbyOutdoorPotion.value)) return huntNearby()
  if (event.code === 'KeyH' && !event.repeat && canDrink.value) return drinkRedPotion()
  if (event.code === 'KeyR') resetLook()
  if (event.code === 'KeyQ' && !event.repeat) turnAround()
  if (event.code === 'KeyE' && !event.repeat) {
    if (nearWardrobe.value) return toggleWardrobe()
    if (isOpenWorld.value && nearTelescope.value) return openTelescope()
    if (nearbyDoor.value >= 0) return toggleDoor()
    if (isOpenWorld.value && walk.nearVillageDoor && available.value) {
      scene!.toggleNearbyVillageDoor(walk.x, walk.z, paused.value)
      if (paused.value) refresh()
      return
    }
    if (isOpenWorld.value && nearbyLadder.value) return grabNearbyLadder()
    if (hearthShortcut.value) return stokeNearbyHearth()
    if (deskShortcut.value) return startSitDesk()
    if (sofaShortcut.value) return startSitSofa()
    if (isOpenWorld.value && nearBed.value) return startSleep()
    if (!isOpenWorld.value) return exitLadderToOpenWorld()
    if (junction.value === 'village') choosing.value = !choosing.value
  }
  if (atLadder.value && (event.code === 'PageUp' || event.code === 'PageDown')) {
    event.preventDefault()
    if (!event.repeat) climb(event.code === 'PageUp' ? 1 : -1)
    return
  }
  const key = movementKey(event)
  if (!key) return
  event.preventDefault()
  if (!event.repeat) go(key)
}
function release(event: KeyboardEvent) {
  if (!exploring.value) return
  running = event.shiftKey
  held.delete(movementKey(event))
}
function climb(direction: number) {
  if ((direction > 0 && !canClimbUp.value) || (direction < 0 && !canClimbDown.value)) return
  climbing.value = climbing.value === direction ? 0 : direction
  if (paused.value) refresh()
}
function go(key: string) {
  cancelAutoWalk()
  if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'KeyW' || key === 'KeyS' || key === 'Numpad8' || key === 'Numpad2') climbing.value = 0
  const idle = paused.value && !walking()
  held.add(key)
  if (idle) refresh()
}
function setDpadKeys(next: Set<string>) {
  if (next.size) cancelAutoWalk()
  const idle = paused.value && !walking()
  for (const key of dpadKeys) {
    if (!next.has(key)) dpadPressed[key] = false
  }
  dpadKeys.clear()
  for (const key of next) {
    if (key === 'ArrowUp' || key === 'ArrowDown') climbing.value = 0
    dpadKeys.add(key)
    dpadPressed[key] = true
  }
  if (idle && dpadKeys.size > 0) refresh()
}
function clearDpad(pointerId?: number) {
  if (pointerId !== undefined && dpadPointerId !== pointerId) return
  dpadPointerId = null
  setDpadKeys(new Set())
}
function updateDpadFromPoint(clientX: number, clientY: number) {
  const el = dpadRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const dx = clientX - cx
  const dy = clientY - cy
  const deadzone = Math.max(10, Math.min(rect.width, rect.height) * 0.11)
  const next = new Set<string>()
  if (dy < -deadzone) next.add('ArrowUp')
  else if (dy > deadzone) next.add('ArrowDown')
  if (dx < -deadzone) next.add('ArrowLeft')
  else if (dx > deadzone) next.add('ArrowRight')
  // 按在十字內圈邊緣時以主分量判定，避免輕按十字中心附近沒反應。
  if (next.size === 0 && Math.hypot(dx, dy) >= 5) {
    if (Math.abs(dy) >= Math.abs(dx)) next.add(dy < 0 ? 'ArrowUp' : 'ArrowDown')
    else next.add(dx < 0 ? 'ArrowLeft' : 'ArrowRight')
  }
  setDpadKeys(next)
}
function onDpadDown(event: PointerEvent) {
  if (event.button !== 0 && event.pointerType === 'mouse') return
  const el = dpadRef.value
  if (!el) return
  event.preventDefault()
  event.stopPropagation()
  dpadPointerId = event.pointerId
  try { el.setPointerCapture(event.pointerId) } catch { /* ignore unsupported */ }
  updateDpadFromPoint(event.clientX, event.clientY)
}
function onDpadMove(event: PointerEvent) {
  if (dpadPointerId !== event.pointerId) return
  event.preventDefault()
  event.stopPropagation()
  updateDpadFromPoint(event.clientX, event.clientY)
}
function onDpadUp(event: PointerEvent) {
  if (dpadPointerId !== event.pointerId) return
  event.stopPropagation()
  clearDpad(event.pointerId)
}
function onDpadKeyClick(key: string, event: MouseEvent) {
  if (event.detail !== 0) return
  const next = new Set(dpadKeys)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  setDpadKeys(next)
}
function stop() {
  cancelAutoWalk()
  clearDpad()
  climbing.value = 0
  held.clear()
  running = false
  turning = false
  requireForwardRelease = false
}
function toggleVillageDoor() {
  if (!available.value || !walk.nearVillageDoor) return
  scene!.toggleNearbyVillageDoor(walk.x, walk.z, paused.value)
  if (paused.value) refresh()
}
function grabNearbyLadder() {
  const info = nearbyLadder.value
  if (!info) return
  enterPath(info.path)
  if (info.across !== undefined) walk.across = info.across
  if (info.height !== undefined) walk.height = info.height
  if (info.path === 'bridge') {
    level.value = info.height === scene!.BRIDGE_UPPER ? 'upper' : info.height === scene!.BRIDGE_LOWER ? 'lower' : ''
  }
  if (info.frontClimb !== undefined) walk.frontClimb = info.frontClimb
  if (info.path === 'bridge' && info.across === -5 && info.height === scene?.LEFT_DECK_H && !paused.value) {
    x += .1655; y += .23
  }
  if (paused.value) refresh()
}
function exitLadderToOpenWorld() {
  let outX = walk.x, outZ = walk.z, outFeetY = walk.feetY, outEye = 1.4
  if (walk.path === 'bridge') {
    if (level.value === 'upper') {
      const [bx, by, bz] = canopyPoint(.8 + (walk.across / 5) * (.8 - 5.4 / 26))
      outX = bx; outZ = bz; outFeetY = by + .05; outEye = 1.2
    } else if (level.value === 'lower') {
      const [bx, by, bz] = lowerPoint(.76 + (walk.across / 5) * (.76 - .33))
      outX = bx; outZ = bz; outFeetY = by + .14; outEye = 1.2
    } else if (walk.across === -5) {
      outX = -.95; outZ = -10.25; outFeetY = .3; outEye = 1.4
    } else {
      outX = 3.32; outZ = -10.15; outFeetY = .3; outEye = 1.4
    }
  } else if (walk.path === 4 && walk.height === 1) {
    outX = -2.025 + walk.across
    outZ = -1.15 + walk.logOffset
    outFeetY = 5.74 + .58 * Math.sin(outX * .45) + .14
    outEye = 1.12
  } else if ((walk.path === 0 && walk.height === 1) || (walk.path === 4 && !walk.height)) {
    outX = -4.50; outZ = 1.50; outFeetY = 2.08; outEye = 1.02
  } else if (walk.path === 2 && walk.height === 1) {
    outX = 8.98; outZ = 2.46; outFeetY = 2.41; outEye = 1.0
  } else if (walk.path === 3 && walk.height === 1) {
    outX = 10.54; outZ = 2.26; outFeetY = 2.41; outEye = 1.0
  } else if (walk.path === 1 && !walk.height) {
    outX = 7.20; outZ = 3.70; outFeetY = -2.18; outEye = 1.15
  } else if (walk.path === 3 && !walk.height) {
    outX = 11.00; outZ = 2.86; outFeetY = -1.50; outEye = 1.15
  } else if (walk.path === 2 && !walk.height) {
    outX = 7.72; outZ = 2.55; outFeetY = -0.57; outEye = 1.05
  } else if (walk.path === 0 && walk.height === -1 && walk.across === LEFT_LADDER_STOP) {
    outX = -5.35; outZ = .35; outFeetY = -.80; outEye = 1.15
  } else if (walk.path === 0 || walk.path === 'westLink') {
    outX = -.95; outZ = .35; outFeetY = -1.73; outEye = 1.4
  } else {
    outX = .95; outZ = .35; outFeetY = -1.73; outEye = 1.4
  }
  enterPath(null)
  walk.x = outX
  walk.z = outZ
  walk.feetY = walk.fallStartY = outFeetY
  walk.eyeOffset = outEye
  walk.height = Math.max(0, outFeetY + 1.73)
  if (paused.value) refresh()
}
function teleportHenesysStop(idx: number, shouldRefresh = true) {
  nearWardrobe.value = wardrobeOpen.value = false
  standUpFromDesk(false)
  standUpFromSofa(false)
  wakeUp(false)
  if (!available.value) return
  stop()
  nearbyNpc.value = null
  const pose = scene!.getVillageStopPose(idx)
  walk.path = 'henesys'
  walk.x = pose.x
  walk.z = pose.z
  walk.feetY = walk.fallStartY = pose.floorY
  walk.vy = 0
  walk.airborne = false
  walk.edgeHoldTimer = 0
  walk.eyeOffset = 1.4
  walk.vx = walk.vz = walk.bob = walk.sway = walk.height = walk.across = walk.pan = 0
  walk.parkSide = null
  walk.parkDist = 0
  walk.room = -1
  walk.entry = doorwayDirection.value = 0
  walk.henesysRoom = null
  walk.henesysRoomLabel = walk.henesysRoomLabelEn = ''
  walk.nearVillageDoor = null
  walk.nearVillageDoorLabel = walk.nearVillageDoorLabelEn = ''
  walk.nearestStopIdx = ((idx % henesysStops.value.length) + henesysStops.value.length) % henesysStops.value.length
  walk.nearestConnector = null
  wading = false
  level.value = ''
  choosing.value = false
  x = targetX = pose.yaw
  y = targetY = pose.pitch
  stopLookBias = false
  if (shouldRefresh && paused.value) refresh()
}
function stepHenesys(dir: -1 | 1) {
  const list = henesysStops.value
  if (!list.length) return
  const next = (currentHenesysIdx.value + dir + list.length) % list.length
  teleportHenesysStop(next)
}
function enterConnector(target: 'shortBridge' | 'ropeBridge' | 'eastLink' | 'westLink', startAcross: 0 | 1) {
  if (!available.value) return
  enterPath(target)
  walk.across = startAcross
  if (startAcross === 1) x = targetX = Math.PI
  if (paused.value) refresh()
}
function enterLeftLadder() {
  if (!available.value) return
  enterPath('bridge')
  walk.across = -5
  walk.height = scene!.LEFT_DECK_H
  if (!paused.value) { x += .1655; y += .23 }
  if (paused.value) refresh()
}
function enterPath(path: typeof walk.path, walkingIn = false) {
  if (!walkingIn) stop()
  const leavingLeftDeck = !walkingIn && path === null && atLeftDeck.value
  if (!walkingIn && path === null && walk.path === 'henesys' && available.value) {
    walk.x = 0
    walk.z = scene!.HENESYS_ENTRY_Z
    walk.feetY = walk.fallStartY = -1.73
    walk.eyeOffset = 1.4
  }
  if (!walkingIn && path === null && walk.path === 'westLink') {
    walk.x = -.95
    walk.z = .35
    walk.feetY = walk.fallStartY = -1.73
    walk.eyeOffset = 1.4
  }
  if (!walkingIn && path === null && (walk.path === 'eastLink' || walk.path === 'shortBridge' || walk.path === 'ropeBridge')) {
    walk.x = .95
    walk.z = .35
    walk.feetY = walk.fallStartY = -1.73
    walk.eyeOffset = 1.4
  }
  if (!walkingIn && path === null && walk.path === 'bridge' && walk.across === -5) {
    walk.x = -.95
    walk.z = -10.25
    walk.feetY = walk.fallStartY = .3
    walk.eyeOffset = 1.4
  }
  if (typeof path === 'number') {
    walk.x = path === 0 ? -.95 : .95
    walk.z = .35
  }
  if (!walkingIn) {
    walk.sway = 0
    resetLook()
    if (leavingLeftDeck && !paused.value) { x -= .1655; y -= .23 }
  } else if (path !== null && !turning && !drag) {
    x = Math.atan2(Math.sin(x), Math.cos(x))
    targetX = targetY = 0
  }
  choosing.value = false
  requireForwardRelease = false
  walk.returning = false
  walk.frontClimb = false
  walk.logOffset = 0
  walk.parkSide = null
  walk.parkDist = 0
  walk.room = -1
  walk.entry = doorwayDirection.value = 0
  walk.airborne = false
  walk.vy = 0
  walk.edgeHoldTimer = 0
  walk.henesysRoom = null
  walk.henesysRoomLabel = walk.henesysRoomLabelEn = ''
  walk.nearVillageDoor = null
  walk.nearVillageDoorLabel = walk.nearVillageDoorLabelEn = ''
  walk.nearestConnector = null
  wading = false
  walk.path = path
  level.value = ''
  walk.vx = walk.vz = walk.bob = walk.height = walk.across = walk.pan = 0
  // 選單直接選「左樹屋梯」時停在左橋頭梯口，可選擇爬上左梯或續往石榴紅樹屋。
  if (!walkingIn && path === 0) {
    walk.height = -1
    walk.across = LEFT_LADDER_STOP
  }
}
function visit(index: number, shouldRefresh = true) {
  if (cloudRescue.active) return
  cancelAutoWalk()
  standUpFromDesk(false)
  standUpFromSofa(false)
  wakeUp(false)
  if ((index === 4 || index === 6 || index === 7 || index === 8) && !available.value) return
  activeNpc.value = null
  closeTelescope()
  nearbyNpc.value = null
  clearTimeout(walkTimer)
  drownProgress.value = 0
  if (gameOver.value || walkState.value === 'drowning' || walkState.value === 'strike') {
    walkState.value = 'ready'
    resetParty()
  }
  if (walkState.value === 'hurt' || walkState.value === 'air') walkState.value = 'ready'
  destination.value = index
  if (index === 6) {
    enterPath(null)
    const pose = scene!.MAGIC_LIBRARY_STAND_POSE
    walk.x = pose.x
    walk.z = pose.z
    walk.feetY = walk.fallStartY = pose.floorY
    walk.eyeOffset = pose.eyeOffset
    walk.henesysRoom = 'magicLibrary'
    walk.henesysRoomLabel = '魔法森林圖書館'
    walk.henesysRoomLabelEn = 'Ellinia Magic Library'
    x = targetX = pose.yaw
    y = targetY = pose.pitch
  } else if (index === 5) {
    enterPath(null)
    walk.x = 1.12
    walk.z = 6.085
    walk.feetY = walk.fallStartY = 1.45
    walk.eyeOffset = 1.4
    walk.height = 3.18
    x = targetX = -2.54
    y = targetY = .12
  } else if (index === 0 || index === 2) {
    enterPath(null)
    walk.x = 0
    walk.z = index === 0 ? cabinStartZ : .35
    walk.feetY = walk.fallStartY = -1.73
    walk.eyeOffset = 1.4
  } else if (index === 4) {
    teleportHenesysStop(1, false)
  } else if (index === 7) {
    const fmIdx = henesysStops.value.findIndex(s => s.key === 'freeMarket')
    teleportHenesysStop(fmIdx >= 0 ? fmIdx : 1, false)
  } else if (index === 8) {
    teleportHenesysStop(henesysStops.value.findIndex(s => s.key === 'bowmanSchool'), false)
  } else {
    enterPath(index === 1 ? 0 : 2)
    walk.feetY = walk.fallStartY = -1.73
    if (index !== 1) walk.height = -.8
  }
  if (shouldRefresh) refresh()
}

let pageObserver: MutationObserver | undefined
let resultPage = false
// The native tools dialog stays mounted on the dashboard even when closed.
const modalSelector = 'dialog[open]:not(.forest-viewer, .hb-picker), :is(.maple-ui-modal, .maple-tools-dialog, .maple-calculator-modal):not(dialog), [role="dialog"][aria-modal="true"]:not(.forest-viewer, .fuwari-search-panel, .hb-picker, [hidden], [aria-hidden="true"])'
let openModal: Element | null = null
let needsResize = true
function backgroundSuspended() {
  return !exploring.value && openModal !== null
}
function syncPage() {
  const modal = document.documentElement.classList.contains('hb-modal-open')
    ? document.documentElement : document.querySelector(modalSelector)
  const result = !!document.querySelector('[data-maple-result="true"]')
  if (modal === openModal && result === resultPage) return
  openModal = modal
  resultPage = result
  if (!exploring.value) refresh()
}

// Keep the target clock separate from simulation time. A late refresh must not
// shift every following frame, or 90/144 Hz displays lose whole refresh cycles.
let nextDraw = 0
function draw(now: number) {
  frame = 0
  const elapsed = last ? now - last : 0
  const targetFps = resultPage && !exploring.value ? FOREST_RESULT_FPS : FOREST_FPS
  const interval = 1000 / targetFps
  if (!last || now + 0.5 >= nextDraw) {
    nextDraw = !last || now - nextDraw >= interval ? now + interval : nextDraw + interval
    const dt = Math.min(80, elapsed)
    if (dt && !paused.value) time += dt / 1000
    if (dt && exploring.value && !resting.value) {
      if (cloudRescue.active) {
        cloudRescue.elapsed += dt / 1000
        const u = Math.min(1, cloudRescue.elapsed / 1.15)
        const blend = u * u * (3 - 2 * u)
        walk.x = cloudRescue.startX + (lastSafePos.x - cloudRescue.startX) * blend
        walk.z = cloudRescue.startZ + (lastSafePos.z - cloudRescue.startZ) * blend
        walk.feetY = cloudRescue.startY + (lastSafePos.feetY + .35 - cloudRescue.startY) * blend + 18 * u * (1 - u)
        walk.height = Math.max(0, walk.feetY + 1.73)
        if (u === 1) {
          walk.eyeOffset = lastSafePos.eyeOffset
          walk.fallStartY = walk.feetY
          cloudRescue.active = false
          scene!.setCloudRescue(false)
          showToast(tigerActive.value
            ? (en.value ? '☁️ Hoyoung summoned his cloud and soared to safety!' : '☁️ 虎影急召筋斗雲帥氣拉升飛回岸上！')
            : (en.value ? '☁️ Hoyoung caught you! “Hold tight! That was close!”' : '☁️ 虎影駕著筋斗雲從谷底即時接住你飛回岸上：「抓穩啦！差點就掉進深淵了！」'))
        }
      } else if (walkState.value === 'drowning') {
        const dur = motion.matches ? 0.5 : 1.25
        drownProgress.value = Math.min(1, drownProgress.value + (dt / 1000) / dur)
        if (drownProgress.value >= 1) finishWalk('drowned')
      } else if (!locked.value && !activeNpc.value) {
        // 疾跑掉幀時仍能擋住爐背薄牆，培訓中心的樓梯每步爬升須在 0.45 m 以內。
        let steps = 1
        if (walk.henesysRoom === 'bowmanSchool') steps = Math.ceil(dt / 32)
        else if (dt > 17 && isOpenWorld.value && Math.hypot(walk.x, walk.z - 5.55) < 3.4
          && (held.size || dpadKeys.size || autoWalkTarget.value || Math.hypot(walk.vx, walk.vz) > .02)) {
          steps = Math.ceil(dt / 17)
        }
        for (let i = 0; i < steps; i++) step(dt / 1000 / steps)
        if (!locked.value) updateCombat(dt / 1000)
        updateBossEncounter(dt / 1000)
        if (!locked.value && relayProtection <= 0 && walk.path === null && walk.feetY > -3 && scene!.lethalAt(walk.z)) {
          if (leaderBare.value) {
            damagePlayer(activeHearts.value)
            bossStrike({ zh: '黑魔法師', en: 'the Black Mage', skillKind: 'boxersBoss' })
          } else bossStrike()
        }
      }
    }
    const npc = exploring.value && isOpenWorld.value && !locked.value && !telescopeOpen.value ? scene!.getNearbyNpc(walk.x, walk.feetY, walk.z) : null
    if (npc?.id !== nearbyNpc.value?.id) nearbyNpc.value = npc
    const scopeNear = exploring.value && isOpenWorld.value && !locked.value && !activeNpc.value && scene!.isNearTelescope(walk.x, walk.feetY, walk.z)
    if (scopeNear !== nearTelescope.value) nearTelescope.value = scopeNear
    if (telescopeOpen.value) {
      scopeAzimuth.value = Math.round((((x * 180 / Math.PI) % 360) + 360) % 360) % 360
      scopeElevation.value = Math.round(-y * 180 / Math.PI)
    }
    hearthFrozen.value = Boolean(scene?.isHearthFrozen())
    const inFire = exploring.value && isOpenWorld.value && !locked.value && !resting.value
      && !activeNpc.value && walk.room < 0 && Boolean(scene?.isInHearthFire(walk.x, walk.feetY, walk.z))
    if (!inFire || hearthFrozen.value) {
      hearthBurnIn = null
      if (inFire && !coldHearthNotified) {
        showToast(en.value ? '🧊 The hearth is frozen solid—lounging inside feels weirdly cool!' : '🧊 爐膛被極地冰封凍得涼颼颼，坐進壁爐納涼居然完全不燙！')
      }
      coldHearthNotified = inFire
    } else {
      hearthBurnIn = (hearthBurnIn ?? .25) - dt / 1000
      if (hearthBurnIn <= 0) {
        if (damagePlayer(.5)) {
          defeatedBy.value = {
            zh: '自家壁爐', en: 'Home Fireplace', skillZh: '烤焦出爐', skillEn: 'Roasted Alive',
            skillKind: 'hearthBurn', victim: activeCharacter.value, bothBoxers: leaderBare.value,
          }
          toastText.value = ''
          finishWalk('defeated')
        } else {
          hearthBurnIn += scene!.getHearthStokeLevel() > .2 ? .55 : .85
          lightHurt.value = true
          walkState.value = 'hurt'
          clearTimeout(walkTimer)
          walkTimer = setTimeout(() => {
            if (walkState.value === 'hurt') walkState.value = 'ready'
            lightHurt.value = false
          }, 600)
          showToast(leaderBare.value
            ? (en.value ? `🔥 Ouch! My backside’s roasting in these ${leaderPants.value.pantsEn}! (Use HolyBear’s Polar Freeze with Z to put it out)` : `🔥 好燙！只穿${leaderPants.value.pantsZh}走進火爐，屁股要烤焦啦！（對火爐按 Z 放極地冰封可滅火）`)
            : (en.value ? '🔥 Ouch! Get out of the fire! (Use HolyBear’s Polar Freeze with Z to put it out)' : '🔥 好燙！踩進壁爐火堆了，快出來！（對火爐按 Z 放極地冰封可滅火）'))
        }
      }
    }
    refreshNearbyCrate()
    refreshNearbyHearth()
    const canUseCabin = exploring.value && isOpenWorld.value && walk.room < 0 && !activeBoss.value && !locked.value && !activeNpc.value && !resting.value
    nearSofa.value = canUseCabin && !walk.airborne && scene!.isNearSofa(walk.x, walk.feetY, walk.z)
    nearDeskChair.value = canUseCabin && !walk.airborne && Boolean(scene?.isNearDeskChair?.(walk.x, walk.feetY, walk.z))
    nearWardrobe.value = canUseCabin && Boolean(scene?.isNearWardrobe(walk.x, walk.feetY, walk.z))
    if (!nearWardrobe.value) wardrobeOpen.value = false
    nearBed.value = canUseCabin && Boolean(scene?.isNearLoftBed(walk.x, walk.feetY, walk.z))
    if (exploring.value && available.value && !paused.value && !document.hidden) {
      const hearthSoundActive = isOpenWorld.value && walk.room < 0 && !hearthFrozen.value && Math.hypot(walk.x, walk.z - 5.55) <= 4.35
      if (hearthSoundActive) hearthNeedsSuspend = true
      hearthAudio.update(now / 1000, hearthSoundActive ? scene!.hearthDistance(walk.x, walk.feetY, walk.z) : 99,
        hearthSoundActive, hearthSoundActive ? scene!.getHearthStokeLevel() : 0)
    }
    const targetMob = exploring.value && !telescopeOpen.value && !resting.value && isOpenWorld.value && !locked.value && !activeNpc.value ? scene!.nearbyMonster(walk.x, walk.feetY, walk.z, mobAttackRange()) : null
    if (targetMob?.zh !== nearbyMonster.value?.zh || targetMob?.hp !== nearbyMonster.value?.hp || targetMob?.aggro !== nearbyMonster.value?.aggro) nearbyMonster.value = targetMob
    if (exploring.value && isOpenWorld.value && companionFollowing.value && companionHurtCooldown <= 0) {
      const pos = scene!.getCompanionPosition()
      const contact = pos && scene!.nearbyMonster(pos.x, pos.y, pos.z, 1, true)
      if (contact && (!passThroughMobs.value || contact.aggro)) hurtFollower(companionBare.value ? 1.5 : .5)
    }
    const mob = targetMob && targetMob.dist <= 1.15 && relayProtection <= 0 && !walk.airborne
      ? scene!.nearbyMonster(walk.x, walk.feetY, walk.z, 1.15, true) : null
    // 小怪貼身輕微碰撞受傷：開啟「🕊️ 略過怪」時可直接走路經過未激怒和平怪物不扣血；主動打到激怒追蹤中或切經典模式才會觸發輕傷（-0.25 ♥／超級綠水靈 -0.5 ♥）
    const mobHostile = !passThroughMobs.value || Boolean(mob?.aggro)
    if (mob && mobHostile && mob.dist < (mob.maxHp >= 300 ? 1.15 : 0.95)) {
      const nowMs = performance.now()
      if (nowMs - lastTouchDmgMs >= 1800) {
        lastTouchDmgMs = nowMs
        const boxers = leaderBare.value
        const mushroom = boxers && mob.zh === '菇菇寶貝'
        const blockChance = tigerActive.value || boxers ? 0 : equippedArmor.value === 'paladinPlate' ? 0.5 : equippedArmor.value === 'beginnerTunic' ? 0.25 : 0
        if (blockChance && Math.random() < blockChance) {
          showToast(en.value ? `🛡️ BLOCK! Shrugged off ${mob.en}!` : `🛡️ BLOCK！格擋了 ${mob.zh} 的衝撞！`)
        } else {
          const baseMobDmg = mob.maxHp >= 300 ? 0.5 : 0.25
          const mobDmg = mushroom ? activeHearts.value : tigerActive.value ? (boxers ? 1.5 : .5) : boxers ? Math.max(1, baseMobDmg * 4) : equippedArmor.value === 'paladinPlate' ? 0.25 : baseMobDmg
          if (damagePlayer(mobDmg)) {
            bossStrike({ zh: mob.zh, en: mob.en, skillZh: '野蠻衝撞', skillEn: 'Body Slam', skillKind: boxers ? 'boxersMushroom' : 'mob' })
          } else {
            lightHurt.value = true
            walkState.value = 'hurt'
            clearTimeout(walkTimer)
            walkTimer = setTimeout(() => { if (walkState.value === 'hurt') walkState.value = 'ready' }, 450)
            const dmgText = formatHearts(mobDmg)
            showToast(boxers
              ? (en.value ? `🩲 Zero defense! ${mob.en} slammed you (-${dmgText} ♥) and laughed at your ${leaderPants.value.pantsEn}!` : `🩲 裸身防禦歸零！被【${mob.zh}】狠撞（-${dmgText} ♥），${mob.zh}還笑你的${leaderPants.value.pantsZh}！`)
              : (en.value ? `💫 Grazed by ${mob.en} (-${dmgText} ♥)` : `💫 被 ${mob.zh} 輕輕碰傷（-${dmgText} ♥）`))
          }
        }
      }
    }
    last = now
    const follow = exploring.value ? (paused.value ? 1 : 1 - Math.exp(-dt / (drag ? 48 : turning ? 65 : 150))) : 1 - Math.pow(.91, dt * .03)
    x += (targetX - x) * follow
    y += (targetY-y)*follow
    scrollCurrent += (scrollTarget - scrollCurrent) * (paused.value || motion.matches ? 1 : follow)
    scene!.setCompanionBoss(activeBoss.value, bossHp.value)
    const boss = scene!.draw(time,x,y,exploring.value,walk,weather.value,paused.value,backdrop.value,walkState.value === 'drowning' || walkState.value === 'drowned' ? drownProgress.value : 0, forestSampleMs(elapsed, targetFps), scrollCurrent)
    if (!available.value) {
      available.value = true
      emit('ready')
    }
    encounter.value = boss ? (en.value ? boss.en : boss.zh) : ''
  }
  if (!paused.value || (!resting.value && walking())) frame = requestAnimationFrame(draw)
}
function refresh() {
  if (document.hidden) stopThunder()
  clearTimeout(hearthSuspendTimer)
  if (hearthNeedsSuspend && (!exploring.value || paused.value || document.hidden)) {
    silenceHearth()
    // Frames may stop before the controller's 550 ms fade completes.
    hearthSuspendTimer = window.setTimeout(() => {
      silenceHearth()
      hearthNeedsSuspend = false
    }, 600)
  }
  cancelAnimationFrame(frame)
  frame = 0
  last = 0
  if (!scene || document.hidden || backgroundSuspended()) return
  // Resizing clears the WebGL buffer. Defer it until we can repaint.
  if (needsResize) {
    scene.resize(innerWidth, innerHeight)
    needsResize = false
  }
  scene.palette(darkScene.value)
  draw(performance.now())
}
function resize() {
  needsResize = true
  refresh()
}
function resetLook() {
  stopLookBias = false
  walk.pan = x = y = targetX = targetY = 0
  if (paused.value) refresh()
}
function turnAround() {
  stopLookBias = false
  x = Math.atan2(Math.sin(x + walk.pan), Math.cos(x + walk.pan))
  walk.pan = 0
  targetX = x + Math.PI
  if (paused.value) { x = targetX; refresh() }
}
const places = ref<HTMLElement>()
const placeFilterId = `forest-lens-${useId()}`

// The track only exists while walking. Its watcher also disposes on component unmount.
watch(places, (element, _, onCleanup) => {
  if (!element) return
  const track = element
  const lens = track.querySelector<HTMLElement>('.place-lens')!
  const image = track.querySelector('feImage')!
  const displacement = track.querySelector('feDisplacementMap')!
  const buttons = Array.from(track.querySelectorAll<HTMLButtonElement>('button[aria-pressed]'))
  const maps = new Map<string, ReturnType<typeof forestGlassLens>>()
  let slots: { x: number, y: number, width: number, height: number }[] = []
  let columns = 0
  let pointer: number | null = null
  let index = -1
  let raf = 0
  let lastTime = 0
  const current = { x: 0, y: 0, width: 0, height: 0, lift: 0 }
  const target = { ...current }
  const velocity = { ...current }
  const axes = ['x', 'y', 'width', 'height', 'lift'] as const

  function paint() {
    const { x, y, width, height, lift } = current
    const sx = Math.min(.16, Math.abs(velocity.x) / 4500) * lift
    const sy = Math.min(.16, Math.abs(velocity.y) / 4500) * lift
    const slot = slots[index]
    const scaleX = (width + 18 * lift) / (slot.width + 18) + sx - sy / 2
    const scaleY = (height + 18 * lift) / (slot.height + 18) + sy - sx / 2
    lens.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) scale(${scaleX},${scaleY})`
    lens.style.setProperty('--lift', String(lift))
    lens.style.setProperty('--glint', (24 + 52 * x / slots[columns - 1].x) + '%')
    slots.forEach((s, i) => {
      const coverage = Math.max(0, 1 - Math.hypot((s.x - x) / s.width, (s.y - y) / s.height))
      buttons[i].style.setProperty('--magnify', String(1 + .08 * lift * coverage))
    })
  }

  function tick(now: number) {
    const dt = Math.min(.032, (now - lastTime) / 1000)
    lastTime = now
    let moving = false
    for (const axis of axes) {
      const delta = target[axis] - current[axis]
      velocity[axis] += (520 * delta - 36 * velocity[axis]) * dt
      current[axis] += velocity[axis] * dt
      if (Math.abs(delta) < .001 && Math.abs(velocity[axis]) < .01) {
        current[axis] = target[axis]
        velocity[axis] = 0
      } else moving = true
    }
    paint()
    if (pointer === null && current.lift < .02) track.classList.remove('is-lifted')
    raf = moving ? requestAnimationFrame(tick) : 0
  }

  function aim(next: number, snap = false) {
    const slot = slots[next]
    lens.hidden = !slot
    const lifted = pointer !== null && !motion.matches
    if (slot && (next !== index || snap)) {
      const width = slot.width + 18
      const height = slot.height + 18
      lens.style.width = width + 'px'
      lens.style.height = height + 'px'
      if (!motion.matches) {
        const key = width + 'x' + height
        if (!maps.has(key)) maps.set(key, forestGlassLens(width, height))
        const map = maps.get(key)!
        image.setAttribute('href', map.href)
        displacement.setAttribute('scale', String(map.scale))
      }
    }
    if (lifted) track.classList.add('is-lifted')
    Object.assign(target, slot, { lift: lifted ? 1 : 0 })
    if (snap || !slot || motion.matches || index < 0) {
      cancelAnimationFrame(raf)
      raf = 0
      for (const axis of axes) velocity[axis] = 0
      Object.assign(current, target, { lift: 0 })
      if (!lifted) track.classList.remove('is-lifted')
    }
    index = next
    if (!slot) {
      buttons.forEach(button => button.style.removeProperty('--magnify'))
      return
    }
    if (!raf) {
      paint()
      if (lifted || (!snap && !motion.matches)) {
        lastTime = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }
  }

  function measure() {
    if (!track.offsetWidth) return
    maps.clear()
    slots = buttons.map(button => ({
      x: button.offsetLeft + button.offsetWidth / 2, y: button.offsetTop + button.offsetHeight / 2,
      width: button.offsetWidth, height: button.offsetHeight,
    }))
    columns = slots.filter(s => s.y === slots[0].y).length
    aim(pointer === null ? destination.value : index, true)
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
  if (observer) {
    observer.observe(track)
    buttons.forEach(button => observer.observe(button))
  }
  measure()
  const stopSelection = watch(destination, next => {
    if (pointer === null) aim(next)
  })

  const events = new AbortController()
  const options = { signal: events.signal }
  motion.addEventListener('change', measure, options)
  track.addEventListener('pointerdown', event => {
    if (pointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return
    const button = event.target as HTMLButtonElement
    const next = buttons.indexOf(button)
    if (next < 0) return
    button.setPointerCapture(event.pointerId)
    pointer = event.pointerId
    aim(next)
  }, options)
  function hit(event: PointerEvent) {
    const rect = track.getBoundingClientRect()
    const x = event.clientX - rect.left - track.clientLeft
    const y = event.clientY - rect.top - track.clientTop
    const next = slots.findIndex(s => Math.abs(x - s.x) <= s.width / 2 + 1 && Math.abs(y - s.y) <= s.height / 2 + 1)
    return { x, y, next }
  }
  track.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return
    const { x, y, next } = hit(event)
    if (next < 0) return
    aim(next)
    if (!motion.matches) {
      target.x = Math.max(slots[0].x, Math.min(x, slots[columns - 1].x))
      target.y = Math.max(slots[0].y, Math.min(y, slots[slots.length - 1].y))
    }
  }, options)
  function finish(event: PointerEvent) {
    if (event.pointerId !== pointer) return
    pointer = null
    if (event.type === 'pointerup') {
      const { next } = hit(event)
      if (next >= 0) visit(next)
    }
    aim(destination.value)
  }
  track.addEventListener('pointerup', finish, options)
  track.addEventListener('pointercancel', finish, options)
  track.addEventListener('lostpointercapture', finish, options)
  track.addEventListener('keydown', event => {
    const i = buttons.indexOf(event.target as HTMLButtonElement)
    if (i < 0 || !event.key.startsWith('Arrow')) return
    event.preventDefault()
    event.stopPropagation()
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1
      : event.key === 'ArrowUp' ? -columns : columns
    const next = Math.abs(step) === 1 ? (i + step + buttons.length) % buttons.length : i + step
    if (!buttons[next]) return
    buttons[next].focus()
    visit(next)
  }, options)
  onCleanup(() => {
    events.abort()
    observer?.disconnect()
    stopSelection()
    cancelAnimationFrame(raf)
  })
}, { flush: 'post' })

function startLook(event: PointerEvent) {
  // 另一手按著方向鍵時，拖曳的手指不是主要指標。
  if (activeNpc.value || sittingDesk.value || drag || orbitDrag) return
  if (event.button === 2 && exploring.value && cameraMode.value === 'third' && !sleeping.value && !sittingSofa.value && !telescopeOpen.value && !locked.value) {
    viewer.value!.setPointerCapture(event.pointerId)
    orbitDrag = { id: event.pointerId, x: event.clientX }
    return
  }
  if (event.button !== 0) return
  stopLookBias = false
  viewer.value!.setPointerCapture(event.pointerId)
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
    startX: event.clientX, startY: event.clientY, startTime: canAutoWalk.value ? event.timeStamp : -Infinity }
}
function finishLook(event: PointerEvent) {
  if (drag?.id !== event.pointerId || event.button !== 0 || !canAutoWalk.value || held.size || dpadKeys.size ||
      event.timeStamp - drag.startTime >= 280 || Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= 7) return
  const rect = canvas.value!.getBoundingClientRect()
  const target = scene!.pickWalkTarget((event.clientX - rect.left) * 2 / rect.width - 1,
    1 - (event.clientY - rect.top) * 2 / rect.height, walk.feetY)
  if (!target) return
  autoWalkTarget.value = target
  autoWalkStuckSec = 0
  if (paused.value && !frame) refresh()
}
function move(event: PointerEvent) {
  if (exploring.value) {
    if (orbitDrag?.id === event.pointerId) {
      const dx = event.clientX - orbitDrag.x
      orbitDrag.x = event.clientX
      scene?.addOrbitYaw(-dx * .008)
      if (paused.value && !frame) refresh()
      return
    }
    if (drag?.id !== event.pointerId) return
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= 7) drag.startTime = -Infinity
    const zoomScale = telescopeOpen.value ? (walk.telescopeFov || 34) / 65 : 1
    targetX += (event.clientX-drag.x)*Math.PI*2/innerWidth * zoomScale
    const pitchLimit = telescopeOpen.value ? SCOPE_PITCH_LIMIT : 1.35
    targetY = Math.max(-pitchLimit, Math.min(pitchLimit, targetY + (event.clientY - drag.y) * Math.PI / innerHeight * zoomScale))
    if (sittingSofa.value) {
      targetX = Math.max(-.16, Math.min(.16, targetX))
      targetY = Math.max(-.12, Math.min(.12, targetY))
    }
    drag.x = event.clientX
    drag.y = event.clientY
    if (paused.value && !frame) refresh()
    return
  }
  if (paused.value || event.pointerType === 'touch') return
  targetX = event.clientX/innerWidth*2-1
  targetY = event.clientY/innerHeight*2-1
}
function focusViewer(event: Event) {
  if (!exploring.value || !viewer.value?.open) return
  const control = event.type === 'click' ? (event.target as Element).closest('button') : event.target
  if (control instanceof HTMLElement) {
    control.blur()
    viewer.value.focus()
  }
}
let scrollTarget = 0
let scrollCurrent = 0
function onHomeScroll(event: Event) {
  if (exploring.value || !/^(?:en\/)?index\.md$/.test(page.value.relativePath)) return
  const progress = (event as CustomEvent<{ progress: number }>).detail?.progress
  if (!Number.isFinite(progress)) return
  scrollTarget = Math.max(0, Math.min(1, progress))
  if (paused.value || motion.matches) scrollCurrent = scrollTarget
}
function openRoam() {
  if (!available.value || exploring.value) return
  scrollCurrent = scrollTarget = 0
  x = y = targetX = targetY = 0
  resetParty()
  exploring.value = true
  hearthAudio.unlock()
  hearthNeedsSuspend = true
  if (props.henesys) visit(4, false)
  viewer.value?.showModal()
}
function setMotion() { paused.value = motion.matches }

const WARDROBE_STORAGE_KEY = 'holybear-forest-wardrobe-v1'
let wardrobeHydrated = false
function loadWardrobePrefs() {
  try {
    const raw = localStorage.getItem(WARDROBE_STORAGE_KEY)
    if (!raw) return
    const d = JSON.parse(raw)
    if (d.cameraMode === 'first' || d.cameraMode === 'third') cameraMode.value = d.cameraMode
    if (d.playerOutfit === 'default' || d.playerOutfit === 'beginner' || d.playerOutfit === 'paladin' || isBareOutfit(d.playerOutfit)) playerOutfit.value = d.playerOutfit
    if (d.playerVariantMode === 'auto' || d.playerVariantMode === 'ice' || d.playerVariantMode === 'purple') playerVariantMode.value = d.playerVariantMode
    if (d.playerBodyType === 'toned' || d.playerBodyType === 'soft') playerBodyType.value = d.playerBodyType
    if (typeof d.playerAnkleCharm === 'boolean') playerAnkleCharm.value = d.playerAnkleCharm
    if (typeof d.playerShowWeapon === 'boolean') playerShowWeapon.value = d.playerShowWeapon
    if (d.hoyoungOutfit === 'default' || d.hoyoungOutfit === 'bandage' || isBareOutfit(d.hoyoungOutfit)) hoyoungOutfit.value = d.hoyoungOutfit
    if (d.hoyoungBodyType === 'toned' || d.hoyoungBodyType === 'soft') hoyoungBodyType.value = d.hoyoungBodyType
    if (typeof d.hoyoungAssist === 'boolean') hoyoungAssist.value = d.hoyoungAssist
    if (typeof d.hoyoungShowWeapon === 'boolean') hoyoungShowWeapon.value = d.hoyoungShowWeapon
    if (d.bearMode === 'follow' || d.bearMode === 'lounge') bearMode.value = d.bearMode
    const savedMode = tigerModes.find(m => m.id === d.tigerMode)
    if (savedMode) tigerMode.value = savedMode
  } catch {}
}
function saveWardrobePrefs() {
  if (!wardrobeHydrated) return
  try {
    localStorage.setItem(WARDROBE_STORAGE_KEY, JSON.stringify({
      cameraMode: cameraMode.value,
      playerOutfit: playerOutfit.value,
      playerVariantMode: playerVariantMode.value,
      playerBodyType: playerBodyType.value,
      playerShowWeapon: playerShowWeapon.value,
      playerAnkleCharm: playerAnkleCharm.value,
      hoyoungOutfit: hoyoungOutfit.value,
      hoyoungBodyType: hoyoungBodyType.value,
      hoyoungShowWeapon: hoyoungShowWeapon.value,
      hoyoungAssist: hoyoungAssist.value,
      tigerMode: tigerMode.value.id,
      bearMode: bearMode.value,
    }))
  } catch {}
}

watch([cameraMode, wardrobeOpen, resting, telescopeOpen, activeNpc, exploring], () => {
  orbitDrag = null
})
watch(cameraMode, mode => scene?.setCameraMode(mode))
watch([wardrobeOpen, cameraMode], ([open, mode]) => {
  scene?.resetOrbitYaw()
  if (open && mode === 'third') scene?.toggleFrontView()
  if (paused.value) refresh()
})
watch(playerBodyType, type => scene?.setPlayerBodyType(type))
watch(playerVariantMode, mode => scene?.setPlayerVariantMode(mode))
watch(hoyoungShowWeapon, show => scene?.setHoyoungShowWeapon(show))
watch(hoyoungBodyType, type => scene?.setHoyoungBodyType(type))
watch(equippedWeapon, id => scene?.setPlayerWeapon(id))
watch(playerAnkleCharm, show => scene?.setPlayerAnkleCharm(show))
watch(playerShowWeapon, show => scene?.setPlayerShowWeapon(show))
watch(playerOutfit, outfit => {
  scene?.setPlayerOutfit(outfit)
  if (wardrobeHydrated && isBareOutfit(outfit)) showToast(en.value ? `🩲 Wearing only ${pants(outfit, false).pantsEn} gives zero defense! Even an Orange Mushroom can one-shot you!` : `🩲 只穿${pants(outfit, false).pantsZh}出門防禦歸零！小心連菇菇寶貝都能一擊秒殺你！`)
})
watch(hoyoungOutfit, outfit => {
  scene?.setHoyoungOutfit(outfit)
  if (wardrobeHydrated && isBareOutfit(outfit)) showToast(en.value ? '🐯 Hoyoung: “Hey! My clothes too? It’s freezing up here on this cloud!”' : '🐯 虎影：「喂！怎麼連我的衣服也脫了，踩筋斗雲吹風很冷欸！」')
  if (wardrobeHydrated && outfit === 'bandage') showToast(en.value ? '🩹 Hoyoung’s wrist wraps add +4 wind blade damage!' : '🩹 已幫虎影纏上道士護腕繃帶（揮扇風刃傷害 +4）！')
})
watch(peaceful, value => scene?.setPeacefulMode(value), { flush: 'sync' })
watch(bearMode, mode => scene?.setHolyBearMode(mode), { flush: 'sync' })
watch([cameraMode, playerShowWeapon, playerAnkleCharm, playerOutfit, playerVariantMode, playerBodyType, equippedWeapon, hoyoungOutfit, hoyoungBodyType, hoyoungShowWeapon, tigerMode, bearMode, hoyoungAssist], () => {
  saveWardrobePrefs()
  if (paused.value) refresh()
})
watch([weather, paused], stopThunder)
// 同一次操作可能同時改變天氣與深淺色，合併為一次重繪。
watch([paused, exploring, weather, backdrop, darkScene], refresh)
const announceWalk = (walking: boolean) => window.dispatchEvent(new CustomEvent('holybear-forest-walk', { detail: walking }))
const announceTreehouse = (inside: boolean) => window.dispatchEvent(new CustomEvent('holybear-treehouse', { detail: inside }))
const announceHenesys = (inside: boolean) => window.dispatchEvent(new CustomEvent('holybear-henesys', { detail: inside }))
const announceBossBattle = (active: boolean) => window.dispatchEvent(new CustomEvent('holybear-boss-battle', { detail: active }))
const inBossBattleMusic = computed(() => Boolean(exploring.value && activeBoss.value && !locked.value))
const inHenesysMusic = computed(() =>
  exploring.value
    ? (walk.path === 'henesys' || (walk.z > 2.8 && Math.hypot(walk.x, walk.z - 5.55) > 4.2))
    : backdrop.value === 'henesys'
)
const inTreeHollow = computed(() => walk.room >= 0 || (exploring.value && walk.path === null && walk.height > 2.7 && Math.hypot(walk.x, walk.z - 5.55) < 3.45))
watch(exploring, (walking) => {
  if (!walking) wardrobeOpen.value = false
  if (walking && cleanView.value) cleanView.value = false
  announceWalk(walking)
})
watch(cleanView, (clean) => {
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('forest-clean-view', clean)
})
function onCleanKey(event: KeyboardEvent) {
  if (cleanView.value && !exploring.value && event.key === 'Escape') {
    event.preventDefault()
    cleanView.value = false
  }
}
watch(inTreeHollow, announceTreehouse)
watch(inBossBattleMusic, announceBossBattle)
watch(() => route.path, () => {
  scrollCurrent = scrollTarget = 0
  viewer.value?.close()
})
watch(() => walk.henesysRoom, (room) => {
  if (!exploring.value || !room) return
  const rewardKey = `discover-${room}`
  if (claimedRewards.value.includes(rewardKey)) return
  claimedRewards.value = [...claimedRewards.value, rewardKey]
  mesos.value += 150
  saveRpg()
  const label = en.value ? walk.henesysRoomLabelEn : walk.henesysRoomLabel
  showToast(en.value ? `✨ Discovered ${label}! +150 Mesos` : `✨ 探索新地點【${label}】！獲得 +150 楓幣`)
})
onMounted(async () => {
  loadRpg()
  loadWardrobePrefs()
  wardrobeHydrated = true
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  setMotion()
  window.addEventListener('holybear-home-scroll', onHomeScroll)
  window.addEventListener('holybear-forest-open-roam', openRoam)
  let savedWeather: string | null = null
  try { savedWeather = sessionStorage.getItem('hb-forest-weather') } catch {}
  weather.value = savedWeather === 'sunny' || savedWeather === 'sunset' || savedWeather === 'starry' || savedWeather === 'clear' || savedWeather === 'rain' || savedWeather === 'snow' || savedWeather === 'blizzard' ? savedWeather : 'auto' // 預設自動天氣；舊/壞值一律回 auto
  // 整頁重載時沿用分頁天氣，還原與後續變更各通知一次。
  window.addEventListener('holybear-forest-appearance', onManualAppearance)
  window.addEventListener('holybear-forest-auto', onAutoAppearance)
  watch(weather, (value, previous) => {
    if (previous !== undefined) {
      try { sessionStorage.setItem('hb-forest-weather', value) } catch {}
    }
    window.dispatchEvent(new CustomEvent('holybear-forest-weather', { detail: value }))
  }, { immediate: true })
  if (inHenesysMusic.value) announceHenesys(true)
  watch(inHenesysMusic, announceHenesys)
  const surface = canvas.value!
  // Leave the first paint to the page before evaluating the scene module.
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  if (!surface.isConnected) return
  const { buildForest } = await import('./components/forestScene')
  if (!surface.isConnected) return
  context = surface.getContext('webgl2', { antialias: true, alpha: false })
  if (!context) return emit('unavailable')
  syncPage()
  pageObserver = new MutationObserver(records => {
    // Ignore HUD updates and unrelated class changes such as hover effects.
    if (records.some(({ target, attributeName }) => !viewer.value?.contains(target) &&
      (attributeName === null || attributeName === 'open' || attributeName === 'data-maple-result' ||
        target === document.documentElement || target === openModal ||
        (target as Element).matches(modalSelector)))) syncPage()
  })
  pageObserver.observe(document.body, { subtree: true, childList: true, attributeFilter: ['open', 'hidden', 'aria-hidden', 'aria-modal', 'class', 'data-maple-result'] })
  pageObserver.observe(document.documentElement, { attributeFilter: ['class'] })
  // Texture completions can arrive in bursts. The running loop will pick them
  // up automatically. A paused view needs at most one outstanding redraw.
  scene = buildForest(surface, context, () => {
    if (!scene || frame || document.hidden || backgroundSuspended()) return
    last = 0
    frame = requestAnimationFrame(draw)
  }, playThunder, (fps, change, scale) => {
    const label = {
      particles: ['已減少環境粒子', 'Reduced particles'],
      distance: ['已減少遠景細節', 'Reduced distant detail'],
      mid: ['陰影與後製調至中等', 'Medium shadows and effects'],
      low: ['陰影與後製調至低', 'Low shadows and effects'],
      resolution: ['渲染比例降至 ', 'Render scale lowered to '],
    }[change][en.value ? 1 : 0]
    qualityNotice.value = fps.toFixed(1) + ' FPS · ' + label +
      (change === 'resolution' ? Math.round(scale * 100) + '%' : '')
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => { qualityNotice.value = '' }, 2600)
  })
  scene.setCameraMode(cameraMode.value)
  scene.setPlayerAnkleCharm(playerAnkleCharm.value)
  scene.setPlayerShowWeapon(playerShowWeapon.value)
  scene.setPlayerOutfit(playerOutfit.value)
  scene.setPlayerVariantMode(playerVariantMode.value)
  scene.setPlayerBodyType(playerBodyType.value)
  scene.setPlayerWeapon(equippedWeapon.value)
  scene.setHoyoungShowWeapon(hoyoungShowWeapon.value)
  scene.setHoyoungOutfit(hoyoungOutfit.value)
  scene.setHoyoungBodyType(hoyoungBodyType.value)
  scene.setHoyoungMode(tigerMode.value.id)
  scene.setHolyBearMode(bearMode.value)
  scene.setPeacefulMode(peaceful.value)
  scene.setCompanionCombatHandler(hit => {
    if (hit.targetId === 'boss') {
      if (activeBoss.value) damageBoss(activeBoss.value, hit.damage, 'companion')
      return
    }
    if (!hit.killed) return
    const gain = Math.round(hit.rewardMesos! * lootMultiplier())
    mesos.value += gain
    saveRpg()
    if (hit.attacker === 'holybear') showToast(en.value ? `⚔️ HolyBear’s ice scythe defeated ${hit.nameEn}! +${gain} Mesos!` : `⚔️ 聖小熊揮動冰晶鐮刀擊倒【${hit.nameZh}】，獲得 +${gain} 楓幣！`)
    else showToast(en.value ? `🌪️ Hoyoung’s wind blade defeated ${hit.nameEn}! +${gain} Mesos!` : `🌪️ 虎影揮扇風刃擊倒【${hit.nameZh}】，獲得 +${gain} 楓幣！`)
  })
  refresh()
  window.addEventListener('resize',resize)
  window.addEventListener('blur',stop)
  // 岔路按鈕會隨位置卸載，按住方向鍵經過時仍要收到放開事件。
  window.addEventListener('keydown',press)
  window.addEventListener('keydown',onCleanKey)
  window.addEventListener('keyup',release)
  window.addEventListener('pointermove',move)
  document.addEventListener('visibilitychange',refresh)
  motion.addEventListener('change',setMotion)
})
onUnmounted(() => {
  standUpFromDesk(false)
  standUpFromSofa(false)
  wakeUp(false)
  clearTimeout(hearthSuspendTimer)
  silenceHearth()
  hearthAudio.dispose()
  window.removeEventListener('holybear-home-scroll', onHomeScroll)
  window.removeEventListener('holybear-forest-open-roam', openRoam)
  scrollCurrent = scrollTarget = 0
  window.removeEventListener('holybear-forest-appearance', onManualAppearance)
  window.removeEventListener('holybear-forest-auto', onAutoAppearance)
  pageObserver?.disconnect()
  clearTimeout(noticeTimer)
  clearTimeout(toastTimer)
  stopThunder()
  void thunderAudio?.close()
  clearTimeout(walkTimer)
  if (exploring.value) announceWalk(false)
  if (inHenesysMusic.value) announceHenesys(false)
  if (inTreeHollow.value) announceTreehouse(false)
  if (inBossBattleMusic.value) announceBossBattle(false)
  cancelAnimationFrame(frame)
  window.removeEventListener('resize',resize)
  window.removeEventListener('blur',stop)
  if (cleanView.value && typeof document !== 'undefined') document.documentElement.classList.remove('forest-clean-view')
  window.removeEventListener('keydown',press)
  window.removeEventListener('keydown',onCleanKey)
  window.removeEventListener('keyup',release)
  window.removeEventListener('pointermove',move)
  document.removeEventListener('visibilitychange',refresh)
  motion.removeEventListener('change',setMotion)
  scene?.dispose()
  scene = undefined
  context?.getExtension('WEBGL_lose_context')?.loseContext()
  context = null
})
</script>

<template>
  <dialog ref="viewer" tabindex="-1" @click="focusViewer" class="forest-viewer" :class="{ 'boss-near': encounter && !telescopeOpen, 'scope-active': telescopeOpen }" :aria-label="walkLabel"
    @pointerdown.self="startLook" @pointerup.self="finishLook" @lostpointercapture.self="drag = orbitDrag = null"
    @contextmenu.self="exploring && cameraMode === 'third' && $event.preventDefault()" @dblclick.self="resetLook"
    @wheel="onScopeWheel"
    @cancel="dismissNpc" @close="endWalk">
    <div v-if="locked && !cloudRescue.active" class="forest-fall" :class="{ ended: gameOver }" :data-death-theme="gameOverMeta?.theme" role="status">
      <div v-if="walkState === 'strike'" class="forest-strike">
        <i v-for="n in 3" :key="n"></i>
        <b>{{ en ? 'Dark magic' : '黑暗魔法' }}</b>
      </div>
      <div v-if="walkState === 'drowning'" class="forest-drown" :style="{ '--drown': drownProgress }">
        <i v-for="n in 8" :key="n"></i>
        <b>{{ en ? 'Sinking into the river...' : '掉入河中...' }}</b>
      </div>
      <div v-if="gameOverMeta" class="forest-gameover-stage">
        <div class="forest-gameover-hero">
          <svg class="forest-gameover-crest" viewBox="0 0 220 220" aria-hidden="true" fill="none">
            <circle cx="110" cy="110" r="94" stroke="currentColor" stroke-width="1.2" stroke-dasharray="6 4 18 4" opacity=".42" />
            <circle cx="110" cy="110" r="82" stroke="currentColor" stroke-width="6" stroke-dasharray="14 6 4 6 22 6" opacity=".32" />
            <circle cx="110" cy="110" r="71" stroke="currentColor" stroke-width="1.2" opacity=".46" />
            <circle cx="110" cy="110" r="56" stroke="currentColor" stroke-width="1" stroke-dasharray="3 5" opacity=".34" />
            <path d="M110 18l5 12h-10zm0 184l5-12h-10zM18 110l12 5v-10zm184 0l-12 5v-10z" fill="currentColor" opacity=".45" />
            <path d="M110 66l9 22 21-8-12 19 20 11-23 4 4 21-19-13-19 13 4-21-23-4 20-11-12-19 21 8z" stroke="currentColor" stroke-width="1.4" opacity=".28" />
          </svg>
          <div class="forest-gameover-eyebrow">{{ gameOverMeta.eyebrow }}</div>
          <strong class="forest-gameover-title" aria-label="GAME OVER">
            <span class="go-cap">G</span>AME<span class="go-gap" aria-hidden="true"></span><span class="go-cap">O</span>VER
          </strong>
          <div class="forest-gameover-cause">{{ gameOverMeta.cause }}</div>
          <p v-if="gameOverMeta.quote" class="forest-gameover-quote">{{ gameOverMeta.quote }}</p>
        </div>
        <div class="forest-fall-actions">
          <button v-if="walkState === 'defeated' && (defeatedBy.skillKind === 'boxersMushroom' || defeatedBy.skillKind === 'boxersBoss') && companionHearts > 0" class="forest-gameover-retry" data-no-glass @click="relay">{{ tigerActive ? (en ? '🐻 Let HolyBear avenge me!' : '🐻 換聖小熊幫我報仇！') : (en ? '🐯 Let Hoyoung avenge me!' : '🐯 讓虎影幫我報仇！') }}</button>
          <button class="forest-gameover-retry" data-no-glass @click="retryWalk">{{ en ? 'Continue' : '重新出發' }}</button>
          <button class="forest-gameover-exit" data-no-glass @click="viewer?.close()">{{ en ? 'Exit walk' : '結束漫遊' }}</button>
        </div>
        <div class="forest-gameover-intel">
          <div><b>{{ en ? 'CAUSE' : '死因' }}</b><span>{{ gameOverMeta.why }}</span></div>
          <div><b class="is-tip">💡 {{ en ? 'HOW TO SURVIVE' : '解法提示' }}</b><span>{{ gameOverMeta.tip }}</span></div>
        </div>
        <div class="forest-gameover-safe">
          <span>{{ en ? 'All gear & mesos are safely preserved.' : '所有裝備與楓幣皆已安全保留。' }}</span>
          <span class="forest-gameover-assets">
            <span>🪙 {{ mesos.toLocaleString() }}</span>
            <span v-if="redPotions">🧪 {{ redPotions }}</span>
            <span v-if="weaponBadge || armorBadge">{{ weaponBadge }} {{ armorBadge }}</span>
          </span>
        </div>
      </div>
    </div>
    <div v-else-if="exploring && !locked && !activeNpc && !telescopeOpen && !sleeping" class="forest-hearts" role="status">
      <span>{{ tigerActive ? (en ? '🐯 Relay' : '🐯 接力中') : '🐻' }}</span>
      <span class="forest-hearts-full" aria-hidden="true">
        <i v-for="n in activeMaxHearts" :key="n" class="forest-heart">
          <Heart :size="17" fill="none" />
          <Heart v-if="heartFillPct(n) > 0" class="forest-heart-fill" :size="17" fill="currentColor" :style="{ clipPath: `inset(0 ${100 - heartFillPct(n)}% 0 0)` }" />
        </i>
      </span>
      <span class="forest-hearts-compact">
        <Heart :size="14" fill="currentColor" aria-hidden="true" />{{ `${formatHearts(activeHearts)}/${activeMaxHearts}` }}
      </span>
      <span v-if="activeHearts < activeMaxHearts" class="forest-hearts-count">{{ `${formatHearts(activeHearts)}/${activeMaxHearts}` }}</span>
      <button data-no-glass :disabled="!canSwitch" aria-keyshortcuts="Tab" :title="en ? 'Swap heroes · Tab' : '切換角色 · Tab'" @pointerdown.stop @click="switchCharacter">
        <template v-if="tigerActive">🐻 {{ !currentHearts ? (en ? 'Down' : '倒地') : lounging ? '☕' : '❤️' + formatHearts(currentHearts) + '/' + maxHearts }}</template>
        <template v-else>🐯 {{ !hoyoungCurrentHearts ? (en ? 'Resting' : '休養中') : tigerMode.id === 'lounge' ? '☕' : '❤️' + hoyoungCurrentHearts + '/' + hoyoungMaxHearts }}</template>
      </button>
      <button data-no-glass :title="assistLabel" :aria-label="assistLabel" :aria-pressed="hoyoungAssist" @pointerdown.stop @click="hoyoungAssist = !hoyoungAssist">{{ tigerActive ? '🐻' : '🐯' }}{{ hoyoungAssist ? '⚔️' : '🙈' }}</button>
      <button v-if="tigerActive" data-no-glass :title="en ? 'Hoyoung · Toggle cloud / walk' : '虎影切換乘雲／步行'" @pointerdown.stop @click="selectTigerMode(tigerMode.id === 'walk' ? tigerModes[0] : tigerModes[1])">{{ tigerMode.id === 'walk' ? '🚶' : '☁️' }}</button>
      <button data-no-glass v-if="canDrink && !resting" class="forest-pot-btn" :aria-label="en ? `Drink red potion (${redPotions})` : `喝紅水（剩 ${redPotions} 瓶）`" @pointerdown.stop @click="drinkRedPotion">
        <span class="forest-pot-full">{{ en ? '🧪 Heal' : '🧪 喝紅水' }}<span class="forest-key"> · H</span> ({{ redPotions }})</span>
        <span class="forest-pot-compact" aria-hidden="true">🧪{{ redPotions }}</span>
      </button>
      <button data-no-glass
        class="forest-pass-btn"
        :class="{ active: passThroughMobs }"
        :aria-pressed="passThroughMobs"
        :aria-label="en ? (passThroughMobs ? 'Safe Walk on' : 'Classic contact damage on') : (passThroughMobs ? '略過小怪開啟中' : '經典碰怪扣血開啟中')"
        :title="en ? (passThroughMobs ? 'Walk past peaceful mobs safely (click for classic contact DMG)' : 'Classic contact DMG (click to allow walking past peaceful mobs)') : (passThroughMobs ? '目前可走路略過和平小怪不扣血（點擊切換經典碰怪扣血）' : '目前走路碰小怪會扣血（點擊開啟和平略過）')"
        @pointerdown.stop
        @click="togglePassThroughMobs"
      >
        <span class="forest-pass-full">{{ passThroughMobs ? (en ? '🕊️ Safe Walk' : '🕊️ 略過怪') : (en ? '⚔️ Mob DMG' : '⚔️ 碰怪傷') }}</span>
        <span class="forest-pass-compact" aria-hidden="true">{{ passThroughMobs ? (en ? '🕊️ Safe' : '🕊️ 略過') : (en ? '⚔️ DMG' : '⚔️ 碰傷') }}</span>
      </button>
    </div>
    <div v-if="activeBoss && !locked && !activeNpc" class="forest-boss-hud" :class="{ danger: bossWindup > 0 && !bossDodgeStatus?.safe, safe: bossWindup > 0 && bossDodgeStatus?.safe, phase2: bossPhase2 }" role="status">
      <div class="forest-boss-head">
        <strong>🔥 {{ en ? activeBoss.en : activeBoss.zh }}<em v-if="bossPhase2"> {{ en ? '· ENRAGED' : '· 狂暴' }}</em></strong>
        <span>DEF {{ activeBoss.def }} · HP {{ bossHp.toLocaleString() }} / {{ bossMaxHp.toLocaleString() }}</span>
      </div>
      <div class="forest-boss-bar"><i :style="{ width: `${Math.max(0, (bossHp / Math.max(1, bossMaxHp)) * 100)}%` }"></i></div>
      <div v-if="bossWindup > 0 && currentSkill && bossDodgeStatus" class="forest-boss-alert" :class="{ 'is-safe': bossDodgeStatus.safe }">
        <p class="forest-boss-warn">
          {{ bossDodgeStatus.safe ? '✅' : '⚠️' }} 【{{ en ? currentSkill.en : currentSkill.zh }}】{{ bossDodgeStatus.text }}（{{ bossWindup.toFixed(1) }}s）
        </p>
        <div class="forest-boss-castbar"><i :style="{ width: `${Math.max(0, Math.min(100, (bossWindup / Math.max(0.1, bossWindupMax)) * 100))}%` }"></i></div>
      </div>
      <template v-else-if="bossGuideLine">
        <p class="forest-boss-guide" :class="{ urgent: bossGuideLine.urgent }">{{ bossGuideLine.text }}</p>
        <p class="forest-boss-summary">{{ bossSkillsSummary }}</p>
      </template>
    </div>
    <div v-if="telescopeOpen" class="forest-scope-overlay" aria-hidden="true">
      <div class="forest-scope-ring"></div>
      <div class="forest-scope-cross"></div>
    </div>
    <div v-if="telescopeOpen" class="forest-scope-hud" role="region" :aria-label="en ? 'Library Telescope' : '圖書館天文望遠鏡'" @pointerdown.stop @click.stop>
      <div class="forest-scope-row">
        <span class="forest-scope-readout">🔭 {{ compassDir(scopeAzimuth) }} {{ scopeAzimuth }}° · {{ scopeElevation >= 0 ? `+${scopeElevation}°` : `${scopeElevation}°` }}</span>
        <div class="forest-scope-zooms">
          <button data-no-glass v-for="(z, zi) in SCOPE_ZOOMS" :key="z.label" :class="{ active: scopeZoomIdx === zi }" @click="setScopeZoom(zi)">{{ z.label }}</button>
        </div>
        <button data-no-glass class="forest-scope-exit" @click="closeTelescope">{{ en ? 'Exit' : '退出望遠鏡' }}<span class="forest-key">· E</span></button>
      </div>
      <div class="forest-scope-targets">
        <button data-no-glass v-for="t in SCOPE_TARGETS" :key="t.zh" @click="aimTelescopeAt(t.pos, t.zoom)">{{ en ? t.en : t.zh }}</button>
      </div>
      <p class="forest-scope-tip">{{ en ? 'Drag or WASD to pan · Scroll or +/- to zoom · Esc/E to exit' : '拖曳或 WASD 巡天眺望 · 滾輪或 +/- 變焦 · E／Esc 退出' }}</p>
    </div>
    <div v-if="toastText" class="forest-toast" role="status">{{ toastText }}</div>
    <div v-if="walkState === 'hurt'" class="forest-impact" :class="{ light: lightHurt }" aria-hidden="true"></div>
    <section v-if="activeNpc" class="forest-chat" role="dialog" :aria-label="en ? activeNpc.nameEn : activeNpc.nameZh" @click.stop>
      <figure>
        <img :src="activeNpc.portraitUrl" alt="">
        <figcaption>{{ en ? activeNpc.nameEn : activeNpc.nameZh }}<small>{{ en ? activeNpc.roleEn : activeNpc.roleZh }}</small></figcaption>
      </figure>
      <div>
        <div class="forest-chat-wallet">
          <span>❤️ {{ formatHearts(currentHearts) }}/{{ maxHearts }}</span>
          <span>💰 {{ mesos.toLocaleString() }} {{ en ? 'Mesos' : '楓幣' }}</span>
          <span v-if="weaponBadge || armorBadge">{{ weaponBadge }} {{ armorBadge }}</span>
          <span v-if="redPotions > 0">🧪 ×{{ redPotions }}</span>
        </div>
        <p aria-live="polite">{{ reply[en ? 1 : 0] }}</p>
        <template v-if="shopMode === 'weapon'">
          <div class="forest-shop-list">
            <div v-for="item in visibleGear" :key="item.id" class="forest-shop-row">
              <span><strong>{{ item.icon }} {{ en ? item.en : item.zh }}</strong><small>{{ en ? item.descEn : item.descZh }}</small></span>
              <button data-no-glass @click="buyOrEquipGear(item)">
                <template v-if="equippedWeapon === item.id || equippedArmor === item.id">{{ en ? 'Equipped ✓' : '裝備中 ✓' }}</template>
                <template v-else-if="ownedGear.includes(item.id)">{{ en ? 'Equip' : '裝備' }}</template>
                <template v-else>💰 {{ item.price.toLocaleString() }}</template>
              </button>
            </div>
          </div>
          <button data-no-glass @click="shopMode = 'none'">{{ en ? '← Back' : '← 返回對話' }}</button>
        </template>
        <template v-else-if="shopMode === 'potion'">
          <div class="forest-shop-list">
            <div v-for="item in POTION_SHOP_ITEMS" :key="item.id" class="forest-shop-row">
              <span><strong>{{ item.icon }} {{ en ? item.en : item.zh }}</strong><small>{{ en ? item.descEn : item.descZh }}</small></span>
              <button data-no-glass @click="buyPotion(item)">
                <template v-if="item.id === 'heartContainer' && shopHeartsBought >= 2">{{ en ? 'Sold Out ✓' : '已購滿 ✓' }}</template>
                <template v-else>💰 {{ item.price.toLocaleString() }}</template>
              </button>
            </div>
          </div>
          <button data-no-glass @click="shopMode = 'none'">{{ en ? '← Back' : '← 返回對話' }}</button>
        </template>
        <template v-else-if="portalOpen">
          <button data-no-glass v-for="(place,i) in portals" :key="place[0]" @click="travel(i)">{{ place[en ? 1 : 0] }}</button>
        </template>
        <template v-else>
          <button data-no-glass v-for="topic in dialogueTopics" :key="topic[0][0]" @click="chooseTopic(topic)">{{ topic[0][en ? 1 : 0] }}</button>
        </template>
        <button data-no-glass @click="activeNpc = null; shopMode = 'none'">{{ en ? 'Leave' : '離開' }}<span class="forest-key"> · Esc</span></button>
      </div>
    </section>
    <div v-if="saveModalOpen" class="forest-save-backdrop" @pointerdown.stop @click.self="closeSaveModal">
      <section class="forest-save-panel" role="dialog" :aria-label="en ? 'Save code export and import' : '存檔碼匯出與匯入'" @pointerdown.stop @click.stop>
        <header class="forest-save-head">
          <strong>💾 {{ en ? 'Save Code (Export / Import)' : '存檔碼（匯出／匯入）' }}</strong>
          <button data-no-glass type="button" class="forest-save-close" :aria-label="en ? 'Close' : '關閉'" @click="closeSaveModal"><X :size="16" /></button>
        </header>
        <div class="forest-save-stats">
          <span>💰 {{ mesos.toLocaleString() }}</span>
          <span>❤️ {{ maxHearts }}</span>
          <span>🧪 ×{{ redPotions }}</span>
          <span>🏆 {{ defeatedBossKeys.length }}/6</span>
        </div>
        <label class="forest-save-block">
          <span>{{ en ? 'Current Save Code (copy to back up or transfer)' : '目前存檔碼（複製即可備份或移轉到其他裝置）' }}</span>
          <textarea :value="exportSaveCode" readonly rows="3" @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
          <button data-no-glass type="button" class="forest-save-primary" @click="copySaveCode">📋 {{ en ? 'Copy Save Code' : '一鍵複製存檔碼' }}</button>
        </label>
        <label class="forest-save-block">
          <span>{{ en ? 'Import Save Code (replaces current progress)' : '匯入存檔碼（貼上並覆蓋目前進度）' }}</span>
          <textarea v-model="importCodeInput" rows="3" :placeholder="en ? 'Paste HB1-... code here' : '在此貼上 HB1-... 存檔碼'"></textarea>
          <button data-no-glass type="button" class="forest-save-import" @click="applyImportSaveCode">📥 {{ en ? 'Import & Restore' : '匯入並還原存檔' }}</button>
        </label>
        <p v-if="saveFeedback" class="forest-save-msg" :class="{ ok: saveFeedback.ok }">{{ saveFeedback.text }}</p>
      </section>
    </div>
    <div :inert="locked || !!activeNpc || saveModalOpen" :style="{ display: locked || activeNpc ? 'none' : 'contents' }">
    <aside v-if="wardrobeOpen && !telescopeOpen" class="forest-wardrobe" @pointerdown.stop @click.stop>
      <strong>{{ en ? 'HolyBear' : '聖小熊' }}</strong>
      <div><button v-for="[id, zh, english] in playerStyles" :key="id" :aria-pressed="playerOutfit === id" @click="playerOutfit = id; if (isBareOutfit(id)) playerShowWeapon = false">{{ en ? english : zh }}</button></div>
      <div v-if="playerOutfit === 'default'">
        <button :aria-pressed="playerVariantMode === 'auto'" @click="playerVariantMode = 'auto'">🌗 {{ en ? 'Auto' : '跟隨日夜' }}</button>
        <button :aria-pressed="playerVariantMode === 'ice'" @click="playerVariantMode = 'ice'">❄️ {{ en ? 'Ice Blue' : '藍耳冰晶鐮刀' }}</button>
        <button :aria-pressed="playerVariantMode === 'purple'" @click="playerVariantMode = 'purple'">🟣 {{ en ? 'Neon Purple' : '紫耳暗紫鐮刀' }}</button>
      </div>
      <div><button v-for="[id, zh, english] in bodyTypes" :key="id" :aria-pressed="playerBodyType === id" @click="playerBodyType = id">{{ en ? english : zh }}</button></div>
      <div v-if="playerOutfit === 'default' || isBareOutfit(playerOutfit)">
        <button :aria-pressed="playerAnkleCharm" @click="playerAnkleCharm = true">🧸 {{ en ? 'Ankle charm' : '腳踝吊飾' }}</button>
        <button :aria-pressed="!playerAnkleCharm" @click="playerAnkleCharm = false">🦶 {{ en ? 'Remove charm' : '卸下吊飾' }}</button>
      </div>
      <div v-if="playerOutfit === 'default' || isBareOutfit(playerOutfit)">
        <button :aria-pressed="playerShowWeapon" @click="playerShowWeapon = true">🪓 {{ en ? 'Scythe' : '持鐮刀' }}</button>
        <button :aria-pressed="!playerShowWeapon" @click="playerShowWeapon = false">✊ {{ en ? 'Unarmed' : '空手' }}</button>
      </div>
      <strong>{{ en ? 'Hoyoung' : '虎影' }}</strong>
      <button :aria-pressed="hoyoungAssist" :title="assistLabel" @click="hoyoungAssist = !hoyoungAssist">{{ hoyoungAssist ? (en ? '⚔️ Assist' : '⚔️ 協助作戰') : (en ? '🙈 Watch only' : '🙈 只看不打') }}</button>
      <div><button v-for="mode in (tigerActive ? tigerModes.slice(0, 2) : tigerModes)" :key="mode.id" :aria-pressed="tigerMode.id === mode.id" @click="selectTigerMode(mode)">{{ mode.icon }} {{ en ? mode.en : mode.zh }}</button></div>
      <div><button v-for="[id, zh, english] in tigerStyles" :key="id" :aria-pressed="hoyoungOutfit === id" @click="hoyoungOutfit = id; if (isBareOutfit(id)) hoyoungShowWeapon = false">{{ en ? english : zh }}</button></div>
      <div><button v-for="[id, zh, english] in bodyTypes" :key="id" :aria-pressed="hoyoungBodyType === id" @click="hoyoungBodyType = id">{{ en ? english : zh }}</button></div>
      <div>
        <button :aria-pressed="hoyoungShowWeapon" @click="hoyoungShowWeapon = true">🪭 {{ en ? 'Folding fan' : '持摺扇' }}</button>
        <button :aria-pressed="!hoyoungShowWeapon" @click="hoyoungShowWeapon = false">✊ {{ en ? 'Unarmed' : '空手' }}</button>
      </div>
    </aside>
    <div ref="viewTools" class="forest-controls forest-view-tools">
      <button data-no-glass aria-keyshortcuts="V" :aria-label="cameraLabel" :title="cameraLabel" :aria-pressed="cameraMode === 'third'" @click="toggleCamera">
        <PersonStanding v-if="cameraMode === 'third'" :size="20" /><Eye v-else :size="18" />
      </button>
      <button data-no-glass :disabled="!canSwitch" aria-keyshortcuts="Tab" :title="switchLabel" :aria-label="switchLabel" @click="switchCharacter">{{ tigerActive ? '🐯⇄' : '🐻⇄' }}</button>
      <button data-no-glass :title="companionLabel" :aria-label="companionLabel" @click="toggleCompanionMode">{{ tigerActive ? (lounging ? '🐻☕' : '🐻🚶') : tigerMode.icon }}</button>
      <button data-no-glass :aria-label="en ? 'Reset view' : '視角回正'" title="R" @click="resetLook"><Compass :size="18" /></button>
      <button data-no-glass class="forest-mobile" aria-keyshortcuts="Q" :aria-label="en ? 'Turn back' : '回頭'" @click="turnAround"><RotateCcw :size="17" /></button>
      <span class="forest-wallet-pill" :title="en ? 'Mesos & Equipped Gear (Press X near monsters to hunt!)' : '楓幣與裝備（走近怪物按 X 可打怪賺楓幣！）'">💰 {{ mesos.toLocaleString() }}<template v-if="weaponBadge || armorBadge"> {{ weaponBadge }}{{ armorBadge }}</template></span>
      <button data-no-glass type="button" class="forest-save-trigger" :aria-label="en ? 'Save code export / import' : '存檔碼匯出／匯入'" :title="en ? 'Export / Import Save Code' : '匯出／匯入存檔碼'" @click="openSaveModal"><Save :size="16" /></button>
    </div>
    <div v-if="hasRouteBar && !resting" class="forest-controls forest-routes" :class="{ 'is-henesys-bar': walk.path === 'henesys' && walk.room < 0 }">
      <template v-if="walk.path === null">
        <span v-if="walk.henesysRoom" class="forest-route-label">{{ en ? walk.henesysRoomLabelEn : walk.henesysRoomLabel }}</span>
        <template v-if="junction === 'porch'">
          <button data-no-glass @click="teleportHenesysStop(1)">← {{ en ? 'Clock · Park' : '菇菇鐘・公園' }}</button>
          <button data-no-glass @click="teleportHenesysStop(8)">{{ en ? 'Weapon Shop' : '武器商店' }} →</button>
        </template>
        <template v-else-if="junction === 'bridge'">
          <span class="forest-route-label">{{ walk.x > .95 ? (en ? '→ Keep going · E' : '→ 續走上梯 · E')
            : nearLeftDeckEntry ? (en ? '← Left ladder · Right deck →' : '← 左繩梯 · 右支平台 →')
            : walk.z <= -9.76 && walk.z >= -11.8 ? (en ? 'Right to side deck → · E' : '往右走上支平台 → · E')
            : (en ? 'Side deck ahead →' : '前方右轉支平台 →') }}</span>
          <button data-no-glass v-if="nearLeftDeckEntry" class="forest-climb-cta" @click="enterLeftLadder">{{ en ? '← Left ladder' : '← 攀左繩梯' }}</button>
          <button data-no-glass @click="enterPath('bridge')">{{ en ? 'Rope ladder' : '攀繩梯' }}</button>
        </template>
        <template v-else-if="junction === 'village'">
          <span v-if="!choosing" class="forest-route-label">← {{ en ? 'Left house' : '左樹屋' }} · {{ en ? 'Right house' : '右樹屋' }} →</span>
          <button data-no-glass :aria-expanded="choosing" @click="choosing = !choosing">{{ en ? 'Climb a treehouse' : '爬樹屋梯' }} {{ choosing ? '−' : '+' }}</button>
          <button data-no-glass v-for="(ladder,i) in choosing ? ladders : []" :key="ladder.zh" @click="enterPath(i)">{{ en ? ladder.en : ladder.zh }}</button>
        </template>
      </template>
      <template v-else>
        <span v-if="walk.room >= 0" class="forest-route-label">{{ en ? 'Treehouse' : '樹屋內' }}</span>
        <template v-else-if="walk.path === 'henesys'">
          <button data-no-glass class="forest-stop-nav" :aria-label="en ? 'Previous stop' : '上一站'" @click="stepHenesys(-1)">←<span class="forest-stop-nav-text"> {{ en ? 'Prev' : '上一站' }}</span></button>
          <span class="forest-stop-name">{{ walk.henesysRoom ? (en ? walk.henesysRoomLabelEn : walk.henesysRoomLabel) : currentHenesysStop ? (en ? currentHenesysStop.en : currentHenesysStop.zh) : (en ? 'Henesys' : '弓箭手村') }}</span>
          <button data-no-glass class="forest-stop-nav" :aria-label="en ? 'Next stop' : '下一站'" @click="stepHenesys(1)"><span class="forest-stop-nav-text">{{ en ? 'Next' : '下一站' }} </span>→</button>
        </template>
        <template v-else-if="walk.path === 'westLink'">
          <span class="forest-route-label">{{ en ? 'Village steps' : '弓箭手村木階' }}</span>
          <button data-no-glass v-if="nearLeftLadder" class="forest-climb-cta" @click="climb(1)">{{ en ? '↑ Left ladder' : '↑ 左樹屋梯' }}</button>
        </template>
        <span v-else-if="walk.path === 'eastLink'" class="forest-route-label">{{ en ? 'Weapon shop stairs' : '武器店木階' }}</span>
        <template v-else-if="walk.path === 'shortBridge' || walk.path === 'ropeBridge'">
          <span class="forest-route-label">{{ walk.path === 'shortBridge' ? (en ? 'Short ladder stairs' : '右短梯灰石階') : (en ? 'Rope ladder stairs' : '長繩梯灰石階') }}</span>
        </template>
        <template v-else-if="level === 'upper' && nearBridgeLeft">
          <span class="forest-route-label">{{ en ? 'Canopy left' : '橫橋左端' }}</span>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Left ladder' : '↓ 爬下左繩梯' }}</button>
        </template>
        <template v-else-if="level === 'upper' && nearBridgeRight">
          <span class="forest-route-label">{{ en ? 'Canopy' : '橫橋' }}</span>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Climb to trail' : '↓ 爬回主路' }}</button>
        </template>
        <template v-else-if="level === 'lower' && nearBridgeLeft">
          <span class="forest-route-label">{{ en ? 'Lower left' : '下層左端' }}</span>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Canopy' : '↑ 爬上橫橋' }}</button>
        </template>
        <template v-else-if="level === 'lower' && nearBridgeRight">
          <span class="forest-route-label">{{ en ? 'Lower deck' : '下層棧道' }}</span>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Climb to trail' : '↑ 爬回主路' }}</button>
        </template>
        <span v-else-if="level" class="forest-route-label">{{ level === 'upper' ? (en ? 'Canopy · Look & walk' : '橫橋 · 轉向後前進') : (en ? 'Lower deck · Look & walk' : '下層棧道 · 轉向後前進') }}</span>
        <template v-else-if="walk.path === 'bridge' && !walk.height && !walk.across">
          <span class="forest-route-label">{{ en ? 'Rope ladder' : '林間繩梯' }}</span>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Canopy' : '↑ 橫橋' }}</button>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Lower' : '↓ 下層' }}</button>
        </template>
        <template v-else-if="atLeftDeck">
          <span class="forest-route-label">{{ en ? 'Left ladder · Trail' : '左繩梯 · 橋面' }}</span>
          <button data-no-glass class="forest-climb-cta" @click="exitLadderToOpenWorld">{{ en ? '→ Step to trail' : '→ 下到橋面' }}</button>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Canopy' : '↑ 橫橋' }}</button>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Lower' : '↓ 下層' }}</button>
        </template>
        <span v-else-if="walk.path === 'bridge' && nearBridgeLeft" class="forest-route-label">{{ en ? 'Left rope ladder · Canopy / lower' : '左繩梯 · 往橫橋或下層' }}</span>
        <span v-else-if="walk.path === 'bridge'" class="forest-route-label">{{ en ? 'Rope ladder · Canopy / lower' : '林間繩梯 · 往橫橋或下層' }}</span>
        <template v-else-if="walk.path === 4 && walk.height === 1">
          <span class="forest-route-label">{{ en ? 'Canopy logs' : '高空圓木道' }}</span>
          <button data-no-glass class="forest-jump" aria-keyshortcuts="Space" @click="triggerJump">{{ en ? 'Jump ↓' : '往下跳 ↓' }}</button>
          <button data-no-glass v-if="nearHighLogLadder" class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Descend' : '↓ 爬下' }}</button>
        </template>
        <template v-else-if="walk.path === 4 && !walk.height">
          <span class="forest-route-label">{{ en ? 'Canopy log ladder' : '高空圓木梯' }}</span>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Climb up' : '↑ 爬上圓木道' }}</button>
        </template>
        <span v-else-if="walk.path === 0 && walk.height === 1 && walk.across > 0" class="forest-route-label">{{ en ? 'Upper-left balcony · Toward log ladder' : '左上陽台 · 往高空圓木梯' }}</span>
        <template v-else-if="walk.path === 0 && walk.height === 1">
          <span class="forest-route-label">{{ en ? 'Left balcony' : '左樹屋陽台' }}</span>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Descend' : '↓ 爬下左梯' }}</button>
        </template>
        <template v-else-if="walk.path === 0 && walk.height < 0 && Math.abs(walk.across - LEFT_FORK) < .09">
          <button data-no-glass class="forest-climb-cta" @click="enterConnector('westLink', 0)">{{ en ? '← Henesys' : '← 弓箭手村' }}</button>
          <span class="forest-route-label">{{ en ? 'Garnet path' : '石榴紅樹屋步道' }}</span>
          <button data-no-glass v-if="nearLeftLadder" @click="climb(1)">{{ en ? '↑ Left ladder' : '↑ 左樹屋梯' }}</button>
        </template>
        <template v-else-if="nearLeftLadder">
          <span class="forest-route-label">{{ en ? 'Left bridge' : '左橋頭' }}</span>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Left ladder' : '↑ 左樹屋梯' }}</button>
        </template>
        <span v-else-if="walk.path === 0 && walk.height < 0" class="forest-route-label">{{ walk.across >= .99 ? (en ? 'Garnet balcony' : '石榴紅樹屋陽台') : (en ? 'Garnet path' : '石榴紅樹屋步道') }}</span>
        <template v-else-if="walk.path === 3 && walk.height === 1">
          <span class="forest-route-label">{{ en ? 'Rope ladder top' : '長繩梯頂' }}</span>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Descend' : '↓ 爬下' }}</button>
        </template>
        <span v-else-if="walk.path === 2 && walk.across > 0" class="forest-route-label">{{ en ? 'Upper-right balcony · Between ladders' : '右上陽台 · 連通兩梯' }}</span>
        <template v-else-if="walk.path === 2 && walk.height === 1">
          <span class="forest-route-label">{{ en ? 'Sky ladder top' : '空中木梯頂' }}</span>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Descend' : '↓ 爬下' }}</button>
        </template>
        <template v-else-if="nearShortLadder">
          <button data-no-glass class="forest-climb-cta" @click="enterConnector('eastLink', 0)">{{ en ? 'Henesys' : '往弓箭手村' }}</button>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Sky ladder' : '↑ 空中木梯' }}</button>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Short ladder' : '↓ 右短梯' }}</button>
        </template>
        <template v-else-if="walk.path === 2 && walk.height < 0">
          <span class="forest-route-label">{{ en ? 'Sky ladder path' : '空中木梯步道' }}</span>
          <button data-no-glass v-if="walk.height > -.1" @click="enterConnector('eastLink', 0)">{{ en ? 'Henesys' : '往弓箭手村' }}</button>
        </template>
        <template v-else-if="(walk.path === 1 || walk.path === 3) && !walk.height">
          <span class="forest-route-label">{{ en ? ladders[walk.path].en : ladders[walk.path].zh }}</span>
          <button data-no-glass class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Balcony' : '↑ 爬上陽台' }}</button>
          <button data-no-glass class="forest-climb-cta" @click="enterConnector(walk.path === 1 ? 'shortBridge' : 'ropeBridge', 0)">{{ en ? '→ Henesys bridge' : '→ 弓箭手村石橋' }}</button>
        </template>
        <span v-else-if="walk.path === 1 || walk.path === 3" class="forest-route-label">{{ en ? `${ladders[walk.path].en} · Climbing` : `${ladders[walk.path].zh} · 攀爬中` }}</span>
        <span v-else class="forest-route-label">{{ typeof walk.path === 'number' && ladders[walk.path] ? (en ? `${ladders[walk.path].en} · Climbing` : `${ladders[walk.path].zh} · 攀爬中`) : (en ? 'Climbing ladder' : '攀爬梯子') }}</span>
        <button data-no-glass v-if="!atLeftDeck" class="forest-stop-exit" :aria-label="walk.path === 'henesys' ? (en ? 'Back to porch' : '回門廊') : (en ? 'Step off' : '自由漫步')" @click="walk.path === 'henesys' ? enterPath(null) : exitLadderToOpenWorld()">
          <span class="forest-stop-exit-full">{{ walk.path === 'henesys' ? (en ? 'Back to porch' : '回門廊') : (en ? 'Step off · E' : '自由漫步 · E') }}</span>
          <span class="forest-stop-exit-compact" aria-hidden="true">{{ walk.path === 'henesys' ? (en ? 'Porch' : '門廊') : (en ? 'Exit' : '下梯') }}</span>
        </button>
      </template>
    </div>
    <div v-if="hasActionBar" class="forest-controls forest-actions" role="group" :aria-label="en ? 'Nearby actions' : '附近互動'">
      <button data-no-glass v-if="sittingSofa" class="forest-climb-cta" aria-keyshortcuts="E Space Escape" @click="standUpFromSofa()">🚶 {{ en ? 'Stand Up' : '起身離座' }}<span class="forest-key"> · E / Space</span></button>
      <template v-else-if="sittingDesk">
        <button data-no-glass class="forest-climb-cta" aria-keyshortcuts="X" @click="typeAtDesk">⌨️ {{ en ? 'Type' : '敲鍵盤打字' }}<span class="forest-key"> · X</span></button>
        <button data-no-glass class="forest-climb-cta" aria-keyshortcuts="V" @click="toggleCamera">👁️ {{ cameraMode === 'first' ? (en ? 'Third person' : '第三人稱視角') : (en ? 'Look at screen' : '直視電腦螢幕') }}<span class="forest-key"> · V</span></button>
        <button data-no-glass class="forest-climb-cta" aria-keyshortcuts="E Space Escape" @click="standUpFromDesk()">🚶 {{ en ? 'Stand up' : '起身離開' }}<span class="forest-key"> · E</span></button>
      </template>
      <template v-else-if="sleeping">
        <button data-no-glass class="forest-climb-cta" aria-keyshortcuts="B" @click="toggleBedBlanket">
          {{ bedBlanketOpen ? (en ? '🛏️ Cover Up' : '🛏️ 蓋回棉被') : (en ? '🌬️ Uncover' : '🌬️ 掀開棉被') }}<span class="forest-key"> · B</span>
        </button>
        <button data-no-glass class="forest-climb-cta" aria-keyshortcuts="E Space Escape" @click="wakeUp()">☀️ {{ en ? 'Wake Up' : '起床' }}<span class="forest-key"> · E / Space</span></button>
      </template>
      <template v-else>
        <button data-no-glass class="forest-skill" :class="{ locked: !skillWeaponReady }" aria-keyshortcuts="Z" :disabled="skillCooldown > 0" @click="castSkill">
          {{ !skillWeaponReady ? (en ? '🔒 Weapon Required' : '🔒 需持武器') : tigerActive ? (en ? '🌪️ Tempest' : '🌪️ 捲雲暴風') : (en ? '❄️ Polar Freeze' : '❄️ 極地冰封') }} · {{ skillCooldown ? skillCooldown + 's' : 'Z' }}
        </button>
        <button data-no-glass v-if="!sleeping && nearWardrobe" class="forest-climb-cta" aria-keyshortcuts="E" @click="toggleWardrobe">🪞 {{ en ? 'Wardrobe' : '打開衣櫃換裝' }}<span class="forest-key"> · E</span></button>
        <button data-no-glass v-if="nearDeskChair" class="forest-climb-cta" :aria-keyshortcuts="deskShortcut ? 'E' : undefined" @click="startSitDesk">💻 {{ en ? 'Sit at computer' : '坐上電腦椅' }}<span v-if="deskShortcut" class="forest-key"> · E</span></button>
        <button data-no-glass v-if="nearSofa" class="forest-climb-cta" :aria-keyshortcuts="sofaShortcut ? 'E' : undefined" @click="startSitSofa">🛋️ {{ en ? 'Sit and Watch TV' : '坐沙發看電視' }}<span v-if="sofaShortcut" class="forest-key"> · E</span></button>
        <button data-no-glass v-if="nearBed" class="forest-climb-cta" :aria-keyshortcuts="nearWardrobe ? undefined : 'E'" @click="startSleep">🛏️ {{ en ? 'Sleep in Bed' : '上床睡覺' }}<span v-if="!nearWardrobe" class="forest-key"> · E</span></button>
        <button data-no-glass v-if="nearHearth" :aria-keyshortcuts="hearthShortcut ? 'E' : undefined" @click="stokeNearbyHearth">🔥 {{ hearthFrozen ? (en ? 'Relight Fire' : '破冰點火') : (en ? 'Stoke Fire' : '撥火添柴') }}<span v-if="hearthShortcut" class="forest-key"> · E</span></button>
        <button data-no-glass v-if="nearTelescope" class="forest-scope-btn" aria-keyshortcuts="E" @click="toggleTelescope">{{ en ? '🔭 Telescope' : '🔭 觀測望遠鏡' }}<span class="forest-key"> · E</span></button>
        <button data-no-glass v-if="nearbyNpc" class="forest-talk" aria-keyshortcuts="F" @click="talk">{{ en ? `Talk · ${nearbyNpc.nameEn}` : `交談 · ${nearbyNpc.nameZh}` }}<span class="forest-key"> · F</span></button>
        <button data-no-glass v-if="activeBoss" class="forest-hunt" aria-keyshortcuts="X" @click="strikeActiveBoss">{{ en ? `⚔️ Attack ${activeBoss.en}` : `⚔️ 決戰 ${activeBoss.zh}` }}<span class="forest-key"> · X</span></button>
        <button data-no-glass v-else-if="nearbyMonster" class="forest-hunt" aria-keyshortcuts="X" @click="huntNearby">{{ nearbyMonster.aggro ? (en ? `🔥 ${nearbyMonster.en} (${nearbyMonster.hp}/${nearbyMonster.maxHp})` : `🔥 反擊 ${nearbyMonster.zh} (${nearbyMonster.hp}/${nearbyMonster.maxHp})`) : (en ? `⚔️ ${nearbyMonster.en} (${nearbyMonster.hp}/${nearbyMonster.maxHp})` : `⚔️ 攻擊 ${nearbyMonster.zh} (${nearbyMonster.hp}/${nearbyMonster.maxHp})`) }}<span class="forest-key"> · X</span></button>
        <button data-no-glass v-if="!activeBoss && nearbyShopCrate" class="forest-hunt" aria-keyshortcuts="X" @click="pilferNearbyShopCrate">🕵️ {{ en ? `Pilfer Shop Crate (${nearbyShopCrate.hp}/${nearbyShopCrate.maxHp})` : `偷敲店外貨箱 (${nearbyShopCrate.hp}/${nearbyShopCrate.maxHp})` }}<span class="forest-key"> · X</span></button>
        <button data-no-glass v-if="!activeBoss && nearbyOutdoorPotion" class="forest-hunt" aria-keyshortcuts="X" @click="pilferNearbyOutdoorPotion">🧪 {{ en ? `Swipe Potion (${nearbyOutdoorPotion.remaining}/${nearbyOutdoorPotion.total})` : `偷拿店外藥水 (${nearbyOutdoorPotion.remaining}/${nearbyOutdoorPotion.total})` }}<span class="forest-key"> · X</span></button>
        <button data-no-glass v-if="!activeBoss && nearbyCrate" class="forest-hunt" aria-keyshortcuts="X" @click="smashNearbyCrate">📦 {{ en ? `Hit Crate (${nearbyCrate.hp}/${nearbyCrate.maxHp})` : `敲打木箱 (${nearbyCrate.hp}/${nearbyCrate.maxHp})` }}<span class="forest-key"> · X</span></button>
        <button data-no-glass v-if="nearbyDoor >= 0" class="forest-climb-cta" aria-keyshortcuts="E" @click="toggleDoor">
          {{ walk.room >= 0 ? (en ? 'Exit room' : '走出樹屋') : (en ? 'Open door' : '開門進屋') }}<span class="forest-key"> · E</span>
        </button>
        <button data-no-glass v-if="walk.nearVillageDoor" class="forest-climb-cta" aria-keyshortcuts="E" @click="toggleVillageDoor">
          {{ en ? `Door (${walk.nearVillageDoorLabelEn})` : `開關${walk.nearVillageDoorLabel}` }}<span class="forest-key"> · E</span>
        </button>
        <button data-no-glass v-if="nearbyLadder" class="forest-climb-cta" aria-keyshortcuts="E" @click="grabNearbyLadder">
          {{ en ? `Climb ${nearbyLadder.en}` : `攀爬${nearbyLadder.zh}` }}<span class="forest-key"> · E</span>
        </button>
        <template v-if="walk.path === 'henesys'">
          <button data-no-glass v-if="walk.nearestConnector === 'westLink'" class="forest-climb-cta" @click="enterConnector('westLink', 1)">{{ en ? 'Left treehouse' : '往左樹屋' }}</button>
          <button data-no-glass v-else-if="walk.nearestConnector === 'eastLink'" class="forest-climb-cta" @click="enterConnector('eastLink', 1)">{{ en ? 'Right treehouse' : '往右樹屋' }}</button>
          <button data-no-glass v-else-if="walk.nearestConnector === 'shortBridge'" class="forest-climb-cta" @click="enterConnector('shortBridge', 1)">{{ en ? '← Short ladder' : '← 下往右短梯' }}</button>
          <button data-no-glass v-else-if="walk.nearestConnector === 'ropeBridge'" class="forest-climb-cta" @click="enterConnector('ropeBridge', 1)">{{ en ? '← Rope ladder' : '← 下往長繩梯' }}</button>
        </template>
      </template>
    </div>
    <p v-if="encounter" class="forest-guardian" role="status">
      <span>WARNING · BOSS</span>{{ encounter }}
    </p>
    <div v-if="exploring" ref="places" class="forest-controls places" role="group" :aria-label="en ? 'Destinations' : '傳送地點'"
      @pointerdown.stop @pointermove.stop @pointerup.stop @pointercancel.stop @lostpointercapture.stop @keydown.space.stop>
      <svg width="0" height="0" aria-hidden="true" style="position: absolute; pointer-events: none">
        <filter :id="placeFilterId" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
          <feImage width="100%" height="100%" preserveAspectRatio="none" result="field" />
          <feDisplacementMap in="SourceGraphic" in2="field" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <span class="place-lens" aria-hidden="true" :style="{ '--place-filter': `url(#${placeFilterId})` }"></span>
      <button data-no-glass v-for="(place,i) in (en ? ['My cabin','Ladders','Bridge','Village','Henesys','Loft','Magic Library','Free Market','Bowman School'] : ['我的小屋','林間木梯','林間吊橋','樹屋村落','弓箭手村','二樓臥室','魔法圖書館','自由市場','弓箭手培訓中心'])" :key="i" :aria-pressed="destination === i" @click="$event.detail === 0 && visit(i)"><span>{{ place }}</span></button>
      <button data-no-glass class="forest-close" :aria-label="en ? 'Close' : '返回頁面'" @click="viewer?.close()"><X :size="18" /></button>
    </div>
    <p v-if="!sittingDesk" class="forest-hint keyboard">{{ walk.room >= 0
      ? (en ? 'A/D or ←/→ to turn · Face the door and press W/↑ or E to leave' : 'A/D 或 ←/→ 轉向 · 面向門按 W/↑ 或按 E 出屋')
      : walk.path === 4 && walk.height === 1
      ? (en ? 'A/D or ←/→ to turn · W/↑ over the edge or Space to jump · Two hits end the walk' : 'A/D 或 ←/→ 轉向 · 朝邊緣按 W/↑ 或空白鍵跳下 · 摔傷兩次會死亡')
      : atLadder || facingLadder
      ? (en ? 'W/S or ↑/↓ to walk or climb · A/D or ←/→ to turn · Page Up/Down to auto-climb' : 'W/S 或 ↑/↓ 走路、爬梯 · A/D 或 ←/→ 轉向 · Page Up/Down 自動爬梯')
      : (en ? 'W/S or ↑/↓ to walk · A/D or ←/→ to turn · Space to jump · Q turn around · R reset' : 'W/S 或 ↑/↓ 前後走 · A/D 或 ←/→ 轉向 · Space 跳躍 · Q 回頭 · R 回正') }}<span v-if="cameraMode === 'third'">{{ en ? ' · C front view' : ' · C 看正面' }}</span></p>
    <p v-if="!sittingDesk" class="forest-hint touch">{{ walk.room >= 0
      ? (en ? 'Drag to look · Tap Exit room below' : '拖曳環視 · 點下方走出樹屋')
      : atLadder || facingLadder
      ? (en ? 'Hold ↑/↓ on D-pad to climb · ←/→ to turn' : '按住十字鍵 ↑/↓ 爬梯 · ←/→ 轉向')
      : (en ? 'Hold D-pad to walk · Drag view to look' : '按住十字鍵移動並可滑動轉向 · 拖曳畫面環視') }}</p>
    <div v-if="atLadder" class="forest-controls forest-climb">
      <button data-no-glass :disabled="!canClimbUp" :aria-pressed="climbing === 1" aria-keyshortcuts="PageUp" title="Page Up" @click="climb(1)">
        <ArrowUp :size="17" />{{ en ? 'Climb up' : '爬上' }}
      </button>
      <button data-no-glass :disabled="!canClimbDown" :aria-pressed="climbing === -1" aria-keyshortcuts="PageDown" title="Page Down" @click="climb(-1)">
        <ArrowDown :size="17" />{{ en ? 'Climb down' : '爬下' }}
      </button>
    </div>
    <div v-show="!resting" ref="dpadRef" class="forest-dpad" role="group" :aria-label="en ? 'Directional pad' : '十字方向鍵'"
      @pointerdown="onDpadDown"
      @pointermove="onDpadMove"
      @pointerup="onDpadUp"
      @pointercancel="onDpadUp"
      @lostpointercapture="clearDpad($event.pointerId)"
      @contextmenu.prevent>
      <span class="forest-dpad-center" aria-hidden="true"></span>
      <button data-no-glass v-for="[key,icon,zh,label] in arrows" :key="key" type="button"
        class="forest-dpad-key"
        :class="[`is-${key}`, { 'is-pressed': dpadPressed[key] }]"
        :aria-label="en ? label : zh"
        :aria-pressed="dpadPressed[key]"
        @click="onDpadKeyClick(key, $event)"
        @contextmenu.prevent>
        <component :is="icon" :size="22" aria-hidden="true" />
      </button>
    </div>
    <div v-if="!telescopeOpen && !resting" class="forest-controls forest-pad-actions" role="group" :aria-label="en ? 'Actions' : '動作控制'">
      <button data-no-glass type="button" class="forest-pad-run" :aria-pressed="autoRun" aria-keyshortcuts="Shift" @click="autoRun = !autoRun">
        <Footprints :size="18" aria-hidden="true" />
        <span>{{ en ? 'Run' : '跑步' }}</span>
      </button>
      <button data-no-glass type="button" class="forest-pad-jump" aria-keyshortcuts="Space"
        :disabled="walk.airborne || walk.room >= 0 || walk.henesysRoom !== null || (!isOpenWorld && !(walk.path === 4 && walk.height === 1))"
        @pointerdown.prevent="triggerJump" @click="$event.detail === 0 && triggerJump()">
        <ArrowBigUpDash :size="22" aria-hidden="true" />
        <span>{{ en ? 'Jump' : '跳躍' }}</span>
      </button>
    </div>
    </div>
  </dialog>
  <Teleport :to="exploring ? viewer! : '#maple-scene-host'">
    <canvas v-show="available" ref="canvas" class="forest-world" aria-hidden="true"></canvas>
  </Teleport>
  <Teleport :to="controlsSlot" :disabled="!controlsSlot || cleanView">
  <div v-if="available" class="forest-controls forest-toolbar" role="group" :aria-label="en ? 'Scene controls' : '場景控制'" :class="{ 'global-forest': !controlsSlot || cleanView, 'is-clean-view': cleanView }">
    <template v-if="!cleanView">
    <button type="button" data-no-glass class="forest-enter" :aria-label="walkLabel" @click="openRoam"><Maximize2 :size="15" />{{ walkLabel }}</button>
    <button type="button" data-no-glass class="forest-toggle" :aria-expanded="toolbarOpen"
      :aria-label="toolbarLabel" :title="toolbarLabel" @click="toolbarOpen = !toolbarOpen">
      <ChevronRight :size="16" aria-hidden="true" />
    </button>
    <button v-if="toolbarOpen" type="button" data-no-glass :aria-label="backdrop === 'henesys' ? (en ? 'Switch backdrop to Ellinia' : '目前：弓箭手村，點擊切換為魔法森林') : (en ? 'Switch backdrop to Henesys' : '目前：魔法森林，點擊切換為弓箭手村')"
      :title="backdrop === 'henesys' ? (en ? 'Current: Henesys · Switch to Ellinia' : '目前：弓箭手村 · 點擊切至魔法森林') : (en ? 'Current: Ellinia · Switch to Henesys' : '目前：魔法森林 · 點擊切至弓箭手村')"
      @click="selectBackgroundTheme(henesys ? 'mapleforest' : 'henesys')"><ArrowLeftRight :size="15" />{{ backdrop === 'henesys' ? (en ? 'To Ellinia' : '切至魔法森林') : (en ? 'To Henesys' : '切至弓箭手村') }}</button>
    <Teleport :to="viewer!" :disabled="!exploring">
      <span v-if="qualityNotice" class="forest-quality-notice" role="status">
        <span class="forest-quality-full">{{ qualityNotice }}</span>
        <span class="forest-quality-short" aria-hidden="true">{{ en ? 'Effects reduced' : '特效已調低' }}</span>
      </span>
    </Teleport>
    <Teleport :to="viewTools!" :disabled="!exploring">
      <label v-if="toolbarOpen || exploring" class="forest-weather">
        <CloudSun :size="17" aria-hidden="true" />
        <select v-model="weather" :aria-label="en ? 'Weather' : '天氣'"
          @change="focusViewer" @blur="focusViewer" @keydown.esc="exploring && ($event.preventDefault(), focusViewer($event))">
          <option value="auto">{{ en ? 'Auto weather' : '自動天氣' }}</option>
          <option value="clear">{{ en ? 'Clear' : '晴天' }}</option>
          <option value="sunny">{{ en ? 'Sunshine' : '陽光' }}</option>
          <option value="sunset">{{ en ? 'Sunset' : '夕陽' }}</option>
          <option value="starry">{{ en ? 'Starry night' : '星夜' }}</option>
          <option value="rain">{{ en ? 'Rain' : '下雨' }}</option>
          <option value="snow">{{ en ? 'Snow' : '下雪' }}</option>
          <option value="blizzard">{{ en ? 'Blizzard' : '暴風雪' }}</option>
        </select>
      </label>
      <button type="button" data-no-glass v-if="(toolbarOpen || exploring) && (weather === 'auto' || weather === 'rain')" :aria-pressed="thunderEnabled"
        :aria-label="en ? 'Thunder sound' : '雷聲'" :title="thunderEnabled ? (en ? 'Mute thunder' : '關閉雷聲') : (en ? 'Enable thunder' : '開啟雷聲')"
        @click="toggleThunder"><component :is="thunderEnabled ? Volume2 : VolumeX" :size="16" /></button>
    </Teleport>
    <button v-if="toolbarOpen" type="button" data-no-glass :aria-pressed="paused" :aria-label="paused ? (en ? 'Play animation' : '播放場景動畫') : (en ? 'Pause animation' : '暫停場景動畫')" @click="paused = !paused"><component :is="paused ? Play : Pause" :size="16" /></button>
    </template>
    <button v-if="toolbarOpen || cleanView" type="button" data-no-glass :aria-pressed="cleanView"
      :aria-label="cleanView ? (en ? 'Show page UI (Esc)' : '顯示畫面文字 (Esc)') : (en ? 'Hide page text (pure view)' : '隱藏畫面文字（純景模式）')"
      :title="cleanView ? (en ? 'Show page UI (Esc)' : '顯示畫面文字 (Esc)') : (en ? 'Hide page text (pure view)' : '隱藏畫面文字（純景模式）')"
      @click="cleanView = !cleanView"><component :is="cleanView ? Eye : EyeOff" :size="16" /></button>
  </div>
  </Teleport>
</template>

<style>
.forest-wardrobe {
  position: fixed; z-index: 6; --wardrobe-top: max(162px, calc(env(safe-area-inset-top) + 154px));
  top: var(--wardrobe-top); left: max(12px, env(safe-area-inset-left));
  display: grid; gap: 8px; width: min(218px, 41vw); max-height: min(62dvh, calc(100dvh - var(--wardrobe-top) - env(safe-area-inset-bottom) - 12px)); overflow: auto;
  padding: 13px; border: 1px solid #d6f2ff55; border-radius: 20px; color: #effbff;
  background: linear-gradient(140deg, #244558df, #102637cf); backdrop-filter: blur(18px) saturate(145%);
  box-shadow: inset 0 1px 1px #fff5, 0 8px 28px #061a2938; font-size: 13px; cursor: auto; pointer-events: auto;
}
.forest-wardrobe div { display: flex; flex-wrap: wrap; gap: 5px }
.forest-wardrobe button { flex: auto; padding: 6px 8px; color: inherit; background: #ffffff16; border-radius: 10px }
.forest-wardrobe button[aria-pressed=true] { background: #a4f4df; color: #103038 }

.forest-quality-notice {
  position: absolute;
  right: 0;
  top: calc(100% + 5px);
  width: max-content;
  max-width: calc(100vw - 36px);
  padding: 4px 10px;
  border-radius: 10px;
  pointer-events: none;
  user-select: none;
  color: #e4faff;
  background: #102836ed;
  font: 500 12px/1.45 system-ui;
  font-variant-numeric: tabular-nums;
}
.forest-quality-short { display: none }
.forest-controls-slot > .forest-toolbar:not(.global-forest) { position: relative }
.global-forest .forest-quality-notice { top: auto; bottom: calc(100% + 5px); left: 0; right: auto }
.forest-viewer .forest-quality-notice {
  position: fixed;
  z-index: 32;
  top: 45%;
  left: max(12px, env(safe-area-inset-left));
  right: auto;
}
@media (max-width: 1199px) {
  .global-forest .forest-quality-notice,
  body:has([data-maple-result="true"]) .forest-toolbar .forest-quality-notice {
    left: calc(100% + 6px); right: auto; top: auto; bottom: 46px;
  }
}
@media (max-width: 800px), (max-height: 500px), (pointer: coarse) {
  .forest-quality-short { display: inline }
  .forest-quality-full { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden }
}
.forest-viewer {
  color-scheme: dark;
  --hud-hover: rgb(119 229 244 / 16%);
  --hud-accent: #8eecf4;
  --hud-tools-width: 460px;
}
.forest-viewer.scope-active .forest-view-tools,
.forest-viewer.scope-active :is(.forest-routes, .forest-actions, .forest-boss-hud, .forest-dpad, .places, .forest-hint) { display: none !important }
.forest-viewer .forest-controls:not(.forest-pad-actions),
.forest-viewer .forest-hearts {
  background-color: rgb(12 24 38 / 56%);
  background-image:
    linear-gradient(145deg, rgb(255 255 255 / 26%), transparent 26%, transparent 74%, rgb(150 220 255 / 16%)),
    linear-gradient(178deg, rgb(226 248 255 / 13%), transparent 44%, rgb(73 139 180 / 8%));
  color: #eef9fc;
  border: 1px solid rgb(214 242 255 / 28%);
  box-shadow:
    inset 0 1.5px 1px rgb(255 255 255 / 60%),
    inset 1px 0 1px rgb(255 255 255 / 24%),
    inset 0 -1.5px 2px rgb(140 218 255 / 26%),
    0 8px 22px -6px rgb(2 10 24 / 52%);
  -webkit-backdrop-filter: blur(12px) saturate(175%);
  backdrop-filter: blur(12px) saturate(175%);
}
.forest-viewer button:focus-visible,
.forest-viewer .forest-weather:has(select:focus-visible) {
  outline: 2px solid var(--hud-accent);
  outline-offset: -2px;
}
.forest-wallet-pill {
  flex: 0 0 auto;
  overflow: visible;
  line-height: 38px;
  padding-inline: 10px;
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #ffd97d;
  white-space: nowrap;
}
.forest-scope-overlay {
  position: fixed; inset: 0; z-index: 28; pointer-events: none;
  background: radial-gradient(circle at 50% 50%, transparent 0%, transparent 39vmin, #070b1899 44vmin, #040711f0 52vmin, #02040af8 100%);
}
.forest-scope-ring {
  position: absolute; left: 50%; top: 50%; width: 82vmin; height: 82vmin; transform: translate(-50%, -50%);
  border-radius: 50%; border: 2px solid #f0cb7a99;
  box-shadow: 0 0 0 6px #0c122299, 0 0 0 7.5px #d4a44e66, inset 0 0 28px #04081499;
}
.forest-scope-cross {
  position: absolute; left: 50%; top: 50%; width: 22vmin; height: 22vmin; transform: translate(-50%, -50%);
}
.forest-scope-cross::before, .forest-scope-cross::after {
  content: ""; position: absolute; background: #f6d98c88;
}
.forest-scope-cross::before { left: 50%; top: 0; width: 1px; height: 100%; transform: translateX(-50%) }
.forest-scope-cross::after { top: 50%; left: 0; height: 1px; width: 100%; transform: translateY(-50%) }
.forest-scope-hud {
  position: fixed; top: max(12px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);
  z-index: 38; display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 8px 12px; border-radius: 18px; max-width: min(94vw, 660px);
  background: #0d1324d4; border: 1px solid #ecc67670;
  -webkit-backdrop-filter: blur(var(--hb-result-blur, 4px)) saturate(var(--hb-result-saturate, 160%));
  backdrop-filter: blur(var(--hb-result-blur, 4px)) saturate(var(--hb-result-saturate, 160%)) var(--lg-filter, );
  box-shadow: 0 10px 28px #03071288; color: #fff0c8;
}
.forest-scope-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px }
.forest-scope-readout { font: 700 13px/1 ui-monospace, SFMono-Regular, monospace; color: #ffe39b; padding: 0 4px }
.forest-scope-zooms { display: inline-flex; gap: 4px }
.forest-scope-zooms button, .forest-scope-targets button, .forest-scope-exit {
  padding: 4px 10px; border-radius: 999px; border: 1px solid #f0cb7a55;
  background: #1a2440d9; color: #f7e7be; font-size: 12px; font-weight: 700; cursor: pointer;
}
.forest-scope-zooms button.active { background: #e8b85b; color: #191206; border-color: #ffe39e }
.forest-scope-exit { background: #7a2626d9; color: #fff; border-color: #ff9c9c80 }
.forest-scope-targets { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px }
.forest-scope-tip { margin: 0; font-size: 11px; color: #d6c9a5cc; text-align: center }
.forest-toast { position: fixed; max-width: min(620px, 90vw); text-align: center; top: 68px; left: 50%; transform: translateX(-50%); z-index: 40; padding: 8px 18px; border-radius: 999px; border: 1.5px solid #ffd97d; background: #1c2c44eb; color: #ffebaa; font-weight: 700; font-size: 14px; box-shadow: 0 8px 24px #08152266; pointer-events: none; white-space: normal }
.forest-chat-wallet { display: flex; flex-wrap: wrap; gap: 10px; margin: 0 0 8px; font-size: 13px; font-weight: 700; color: #ffd97d }
.forest-shop-list { display: grid; gap: 6px; margin: 0 0 10px }
.forest-shop-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 11px; border-radius: 12px; background: #ffffff14; border: 1px solid #f8d79944 }
.forest-shop-row strong { display: block; font-size: 14px; color: #fff4d2 }
.forest-shop-row small { display: block; font-size: 12px; color: #cfe2f5 }
.forest-shop-row button, .forest-shop-row button:last-child { flex-shrink: 0; margin: 0; background: #ffd475; color: #402713 }
.forest-boss-hud { position: fixed; top: 68px; left: 50%; transform: translateX(-50%); z-index: 35; width: min(500px, 90vw); padding: 10px 16px; border-radius: 16px; border: 1.5px solid #ff8c7a; background: linear-gradient(135deg, #250b16e8, #141932e8); color: #fff; box-shadow: 0 10px 30px #00000080; pointer-events: none; transition: border-color .16s, box-shadow .16s }
.forest-boss-hud.danger { border-color: #ffdf5d; box-shadow: 0 0 28px #ff334499 }
.forest-boss-hud.safe { border-color: #6ef0a6; box-shadow: 0 0 22px #26c97888 }
.forest-boss-hud.phase2 .forest-boss-bar i { background: linear-gradient(90deg, #ff1133, #ff44aa) }
.forest-boss-head em { font-style: normal; color: #ff6b8b; font-size: 12px }
.forest-boss-head { display: flex; justify-content: space-between; align-items: baseline; font-size: 14px; margin-bottom: 6px; color: #ffe3b8 }
.forest-boss-bar { height: 11px; border-radius: 999px; background: #ffffff22; overflow: hidden }
.forest-boss-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #ff3355, #ff9944); transition: width .16s ease-out }
.forest-boss-alert { margin-top: 7px; padding: 6px 10px; border-radius: 10px; background: #ff2b442b; border: 1px solid #ffdf5d99 }
.forest-boss-alert.is-safe { background: #19a86433; border-color: #79f2ad99 }
.forest-boss-warn { margin: 0; font-size: 13.5px; font-weight: 800; color: #ffef78; text-align: center; line-height: 1.35 }
.forest-boss-alert.is-safe .forest-boss-warn { color: #9effc7 }
.forest-boss-castbar { height: 5px; margin-top: 5px; border-radius: 999px; background: #ffffff24; overflow: hidden }
.forest-boss-castbar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #ffdf5d, #ff4d4d) }
.forest-boss-alert.is-safe .forest-boss-castbar i { background: linear-gradient(90deg, #6ef0a6, #32d5ff) }
.forest-boss-guide { margin: 6px 0 0; font-size: 12.5px; font-weight: 700; color: #d8f4ff; text-align: center; line-height: 1.35 }
.forest-boss-guide.urgent { color: #ff9c9c; font-weight: 800 }
.forest-boss-summary { margin: 3px 0 0; font-size: 11.5px; color: #ffe2a8cc; text-align: center; line-height: 1.3 }
@media (min-width: 801px) and (max-width: 1320px) {
  .forest-boss-hud { top: calc(max(12px, env(safe-area-inset-top)) + 152px) }
  .forest-toast { top: calc(max(12px, env(safe-area-inset-top)) + 114px) }
}
.forest-chat {
  position: fixed; inset: auto 0 max(22px, env(safe-area-inset-bottom)); margin: auto;
  width: min(690px, 94vw); display: grid; grid-template-columns: 28% 1fr; align-items: end;
  border: 2px solid #f8d799; border-radius: 24px; color: #fff;
  background: linear-gradient(120deg, #153444da, #152039d4);
  -webkit-backdrop-filter: blur(var(--hb-result-blur, 4px)) saturate(var(--hb-result-saturate, 160%));
  backdrop-filter: blur(var(--hb-result-blur, 4px)) saturate(var(--hb-result-saturate, 160%)) var(--lg-filter, );
  box-shadow: 0 12px 40px #08152266; text-align: left; pointer-events: auto;
}
.forest-chat figure { margin: 0; text-align: center; align-self: end }
.forest-chat img { display: block; width: 100%; height: min(35dvh, 270px); object-fit: contain; object-position: bottom; margin-top: -8dvh }
.forest-chat figcaption { border: 1px solid #efc875; border-radius: 16px; background: #492e22; color: #ffe2a1; font-weight: bold; padding: 5px }
.forest-chat small { display: block; color: #fff4df; font-weight: normal }
.forest-chat > div { padding: clamp(10px, 3vw, 24px); max-height: 70dvh; overflow: auto }
.forest-chat p { line-height: 1.65; margin: 0 0 12px }
.forest-chat button { padding: 6px 12px; margin: 3px; border-radius: 12px; background: #ffe6a9; color: #402713; font-weight: 600 }
.forest-chat button:last-child { background: #41566b; color: white }
.forest-chat button:is(:hover,:focus-visible) { outline: 2px solid #fff; background: #fff; color: #193659 }
.forest-save-backdrop {
  position: fixed; inset: 0; z-index: 48; display: grid; place-items: center; padding: 14px;
  background: rgb(4 12 22 / 56%); backdrop-filter: blur(4px); pointer-events: auto; cursor: default;
}
.forest-save-panel {
  width: min(440px, 94vw); max-height: 86dvh; overflow: auto;
  display: flex; flex-direction: column; gap: 11px; padding: 16px 18px; border-radius: 20px;
  background-color: rgb(12 24 38 / 82%);
  background-image:
    linear-gradient(145deg, rgb(255 255 255 / 22%), transparent 26%, transparent 74%, rgb(150 220 255 / 14%)),
    linear-gradient(178deg, rgb(226 248 255 / 10%), transparent 46%, rgb(73 139 180 / 8%));
  border: 1px solid rgb(214 242 255 / 32%);
  box-shadow: inset 0 1.5px 1px rgb(255 255 255 / 55%), 0 16px 40px rgb(2 10 24 / 68%);
  -webkit-backdrop-filter: blur(14px) saturate(175%);
  backdrop-filter: blur(14px) saturate(175%);
  color: #eef9fc;
}
.forest-save-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 15px; color: #ffe7a8 }
.forest-save-close {
  display: inline-grid; place-items: center; width: 30px; height: 30px; border-radius: 999px;
  background: rgb(255 255 255 / 10%); color: #e4f7fc; cursor: pointer;
}
.forest-save-close:hover { background: rgb(197 77 91 / 65%); color: #fff }
.forest-save-stats {
  display: flex; flex-wrap: wrap; gap: 10px; padding: 6px 10px; border-radius: 12px;
  background: rgb(0 12 24 / 36%); font-size: 12.5px; font-weight: 700; color: #ffd97d;
}
.forest-save-block { display: flex; flex-direction: column; gap: 6px; font-size: 12.5px; color: #cce6f0 }
.forest-save-block textarea {
  width: 100%; box-sizing: border-box; resize: none; padding: 8px 10px; border-radius: 12px;
  border: 1px solid rgb(168 232 248 / 28%); background: rgb(4 14 24 / 66%); color: #f2fcff;
  font: 500 12px/1.45 ui-monospace, SFMono-Regular, monospace; word-break: break-all; user-select: text;
}
.forest-save-block textarea:focus { outline: 2px solid #8eecf4; border-color: transparent }
.forest-save-primary, .forest-save-import {
  align-self: flex-start; min-height: 34px; padding: 0 14px; border-radius: 999px;
  font: 700 12.5px/1 var(--vp-font-family-base); cursor: pointer;
}
.forest-save-primary {
  border: 1px solid rgb(174 244 255 / 55%);
  background: linear-gradient(160deg, rgb(255 255 255 / 32%), rgb(90 218 236 / 34%));
  color: #f0ffff;
}
.forest-save-import {
  border: 1px solid rgb(255 220 132 / 55%);
  background: linear-gradient(160deg, rgb(255 255 255 / 26%), rgb(232 174 72 / 42%));
  color: #fff6db;
}
.forest-save-primary:hover, .forest-save-import:hover { filter: brightness(1.14) }
.forest-save-msg { margin: 0; font-size: 12.5px; font-weight: 600; color: #ffaaa8 }
.forest-save-msg.ok { color: #9effc7 }
.forest-world, .forest-viewer {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100dvh;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: none;
  background: linear-gradient(#355765, #8fc6b1);
}
.forest-controls-slot { display: flow-root }
.theme-mapleforest:not(:has([data-maple-result="true"])) .forest-controls-slot { min-height: 64px }
.forest-world { z-index: -1; pointer-events: none }
.forest-strike {
  position: absolute; inset: 0; display: grid; place-items: center; overflow: hidden;
  background: radial-gradient(ellipse, transparent 10%, #4a021bb0 58%, #0c0316 92%);
  animation: forest-eclipse 1.35s ease-in forwards;
}
.forest-strike i {
  position: absolute; width: 150vmax; height: 3px; background: #fff1db;
  box-shadow: 0 0 8px 4px #ff3c66, 0 0 38px 11px #b40552;
  transform: rotate(-26deg); animation: forest-slash .76s .17s both;
}
.forest-strike i:nth-child(2) { transform: rotate(36deg); animation-delay: .32s }
.forest-strike i:nth-child(3) { transform: rotate(-8deg); animation-delay: .49s }
.forest-strike b { align-self: end; margin-bottom: 21vh; font-size: 22px; letter-spacing: .2em; text-shadow: 0 0 12px #ff4477 }
@keyframes forest-slash {
  from { clip-path: inset(0 100% 0 0) }
  45% { clip-path: inset(0); opacity: 1 }
  to { clip-path: inset(0 0 0 100%); opacity: 0 }
}
@keyframes forest-eclipse { to { background-color: #100515 } }
.forest-drown {
  position: absolute; inset: 0; display: grid; place-items: center; overflow: hidden;
  background: radial-gradient(ellipse at 50% 24%, rgba(84, 198, 232, calc(.36 + var(--drown, 0) * .24)) 0%, rgba(15, 76, 118, calc(.66 + var(--drown, 0) * .26)) 56%, rgba(4, 24, 46, calc(.82 + var(--drown, 0) * .16)) 100%);
  pointer-events: none;
}
.forest-drown i {
  position: absolute; bottom: -36px; width: 14px; height: 14px; border-radius: 50%;
  border: 1.5px solid rgba(215, 247, 255, .75);
  background: radial-gradient(circle at 32% 30%, rgba(255, 255, 255, .75), rgba(130, 224, 255, .15) 68%, transparent);
  animation: forest-bubble 1.2s ease-in infinite;
}
.forest-drown i:nth-child(1) { left: 16%; width: 12px; height: 12px; animation-delay: .05s }
.forest-drown i:nth-child(2) { left: 28%; width: 20px; height: 20px; animation-delay: .22s }
.forest-drown i:nth-child(3) { left: 39%; width: 11px; height: 11px; animation-delay: .45s }
.forest-drown i:nth-child(4) { left: 51%; width: 24px; height: 24px; animation-delay: .12s }
.forest-drown i:nth-child(5) { left: 63%; width: 15px; height: 15px; animation-delay: .36s }
.forest-drown i:nth-child(6) { left: 74%; width: 18px; height: 18px; animation-delay: .18s }
.forest-drown i:nth-child(7) { left: 83%; width: 13px; height: 13px; animation-delay: .52s }
.forest-drown i:nth-child(8) { left: 46%; width: 10px; height: 10px; animation-delay: .65s }
.forest-drown b {
  align-self: end; margin-bottom: 20vh; font-size: 20px; letter-spacing: .16em;
  color: #e4f8ff; text-shadow: 0 2px 12px #03223a;
}
@keyframes forest-bubble {
  from { transform: translateY(0) translateX(0) scale(.7); opacity: 0 }
  20% { opacity: .88 }
  to { transform: translateY(-96vh) translateX(18px) scale(1.25); opacity: 0 }
}
@media (prefers-reduced-motion: reduce) {
  .forest-strike, .forest-strike i, .forest-drown i { animation: none }
  .forest-strike i, .forest-drown i { display: none }
}
.forest-fall, .forest-impact {
  position: fixed; inset: 0; z-index: 55; display: grid; place-items: center;
  align-content: center; gap: 14px; color: #fff4d5;
}
.forest-fall.ended {
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  padding: 24px 16px;
  background:
    radial-gradient(ellipse 72% 62% at 50% 38%, rgb(136 14 18 / .18) 0%, rgb(16 3 5 / .88) 56%, rgb(2 0 1 / .98) 100%),
    #030102;
  box-shadow: inset 0 0 130px rgb(150 12 18 / .34), inset 0 0 36px rgb(92 4 8 / .48);
  backdrop-filter: blur(12px) saturate(70%);
  cursor: default;
  animation: forest-curtain .5s ease-out;
}
.forest-fall[data-death-theme="azure"].ended {
  background:
    radial-gradient(ellipse 72% 62% at 50% 38%, rgb(122 18 28 / .16) 0%, rgb(8 10 18 / .9) 56%, rgb(2 1 3 / .98) 100%),
    #020205;
  box-shadow: inset 0 0 120px rgb(130 14 24 / .28), inset 0 0 36px rgb(24 58 96 / .28);
}
.forest-gameover-stage {
  box-sizing: border-box;
  width: min(560px, 100%);
  overflow: visible;
  padding: 28px 14px 14px;
  color: #ece6e2;
  text-align: center;
  font: 500 14px/1.6 -apple-system, BlinkMacSystemFont, "Noto Sans TC", system-ui, sans-serif;
  animation: forest-card-enter .55s cubic-bezier(.22, 1, .36, 1);
}
.forest-gameover-hero {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 186px;
  margin-bottom: 18px;
  isolation: isolate;
}
.forest-gameover-crest {
  position: absolute;
  inset: 50% auto auto 50%;
  width: 214px;
  height: 214px;
  transform: translate(-50%, -52%);
  color: #a49b95;
  opacity: .26;
  pointer-events: none;
  z-index: -1;
  animation: forest-crest-spin 56s linear infinite;
}
.forest-gameover-eyebrow {
  margin-bottom: 6px;
  color: rgb(228 112 106 / .78);
  font-size: 11px;
  font-weight: 650;
  letter-spacing: .22em;
}
.forest-gameover-title {
  display: inline-flex;
  align-items: baseline;
  justify-content: center;
  margin: 0;
  font-family: Georgia, "Times New Roman", "Noto Serif TC", serif;
  font-size: clamp(36px, 7.2vw, 62px);
  font-weight: 700;
  line-height: 1.02;
  letter-spacing: .06em;
  background: linear-gradient(180deg, #ff4b3a 0%, #dc1e18 48%, #960a0c 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 14px rgb(225 28 20 / .72)) drop-shadow(0 0 36px rgb(156 10 14 / .52)) drop-shadow(0 3px 6px rgb(0 0 0 / .9));
  animation: forest-blood-pulse 3.6s ease-in-out infinite;
}
.forest-gameover-title .go-cap {
  font-size: 1.24em;
  line-height: .94;
}
.forest-gameover-title .go-gap {
  display: inline-block;
  width: .14em;
}
.forest-gameover-cause {
  margin-top: 12px;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: .04em;
  color: #e9d9d5;
  text-shadow: 0 2px 10px rgb(0 0 0 / .85);
}
.forest-gameover-quote {
  margin: 14px auto 0;
  max-width: min(560px, 88vw);
  font-size: clamp(16px, 2.3vw, 20px);
  font-weight: 700;
  line-height: 1.55;
  letter-spacing: .04em;
  color: #ff6474;
  text-shadow: 0 0 18px rgb(255 46 76 / .72), 0 2px 10px rgb(0 0 0 / .92);
}
.forest-fall-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin: 0 auto 22px;
}
.forest-fall-actions button {
  width: min(304px, 84vw);
  min-height: 46px;
  padding: 10px 20px;
  border-radius: 3px;
  font: 600 15px/1.2 -apple-system, BlinkMacSystemFont, "Noto Sans TC", system-ui, sans-serif;
  letter-spacing: .08em;
  cursor: pointer;
  transition: border-color .22s ease, box-shadow .22s ease, background .22s ease, transform .18s ease, color .22s ease;
}
.forest-gameover-retry {
  border: 1.5px solid #edd37a;
  background:
    radial-gradient(ellipse at center, rgb(237 211 122 / .14), transparent 72%),
    linear-gradient(90deg, rgb(12 11 10 / .88), rgb(28 24 21 / .92) 50%, rgb(12 11 10 / .88));
  box-shadow: 0 0 18px rgb(237 211 122 / .44), inset 0 0 12px rgb(237 211 122 / .2);
  color: #fffdf5;
  text-shadow: 0 1px 6px rgb(0 0 0 / .75);
}
.forest-gameover-exit {
  border: 1px solid rgb(255 255 255 / .22);
  background: linear-gradient(90deg, rgb(10 10 10 / .72), rgb(22 21 20 / .82) 50%, rgb(10 10 10 / .72));
  color: #d4cfca;
}
@media (hover: hover) {
  .forest-gameover-retry:hover,
  .forest-gameover-retry:focus-visible {
    border-color: #fff0a8;
    box-shadow: 0 0 26px rgb(245 218 128 / .65), inset 0 0 16px rgb(245 218 128 / .28);
    transform: translateY(-1px);
  }
  .forest-gameover-exit:hover,
  .forest-gameover-exit:focus-visible {
    border-color: rgb(237 211 122 / .72);
    box-shadow: 0 0 14px rgb(237 211 122 / .28);
    color: #fffdf5;
    transform: translateY(-1px);
  }
}
.forest-gameover-intel {
  position: relative;
  max-width: 430px;
  margin: 0 auto 14px;
  padding: 14px 16px;
  border-top: 1px solid rgb(214 48 40 / .34);
  border-bottom: 1px solid rgb(255 255 255 / .1);
  background: linear-gradient(180deg, rgb(48 8 10 / .24), rgb(10 8 9 / .16));
  color: #e6deda;
  font-size: 13.5px;
  text-align: left;
}
.forest-gameover-intel b {
  display: block;
  margin-bottom: 3px;
  color: #ee6f68;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .16em;
}
.forest-gameover-intel b.is-tip {
  color: #f0d77d;
}
.forest-gameover-intel div + div {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid rgb(255 255 255 / .1);
}
.forest-gameover-safe {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  font-style: italic;
  color: rgb(216 208 202 / .76);
}
.forest-gameover-assets {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-style: normal;
  color: rgb(236 226 216 / .88);
}
@keyframes forest-curtain { from { opacity: 0 } }
@keyframes forest-card-enter { from { opacity: 0; transform: translateY(10px) } }
@keyframes forest-crest-spin {
  from { transform: translate(-50%, -52%) rotate(0deg) }
  to { transform: translate(-50%, -52%) rotate(360deg) }
}
@keyframes forest-blood-pulse {
  0%, 100% { filter: drop-shadow(0 0 14px rgb(225 28 20 / .72)) drop-shadow(0 0 36px rgb(156 10 14 / .52)) drop-shadow(0 3px 6px rgb(0 0 0 / .9)) }
  50% { filter: drop-shadow(0 0 18px rgb(245 36 26 / .88)) drop-shadow(0 0 44px rgb(180 14 18 / .64)) drop-shadow(0 3px 6px rgb(0 0 0 / .9)) }
}
@media (max-width: 640px), (max-height: 640px) {
  .forest-gameover-stage { padding: 12px 10px; font-size: 13px }
  .forest-gameover-hero { min-height: 150px; margin-bottom: 14px }
  .forest-gameover-crest { width: 176px; height: 176px }
  .forest-fall-actions { margin-bottom: 14px }
  .forest-gameover-intel { padding: 10px 12px; font-size: 12.5px }
}
@media (prefers-reduced-motion: reduce) {
  .forest-fall.ended, .forest-gameover-stage, .forest-gameover-crest, .forest-gameover-title { animation: none }
  .forest-fall-actions button, .forest-fall-actions button:hover { transition: none; transform: none }
}
.forest-hearts {
  position: fixed;
  top: calc(max(12px, env(safe-area-inset-top)) + 58px);
  left: max(12px, env(safe-area-inset-left));
  max-width: min(360px, 84vw);
  z-index: 32; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 5px 8px;
  border-radius: 18px;
  font-size: 13px;
  pointer-events: auto;
}
.forest-hearts-full { display: inline-flex; align-items: center; gap: 4px; padding-inline: 3px; color: #ff8c95 }
.forest-hearts button {
  min-height: 28px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px solid rgb(255 184 124 / 44%);
  background: linear-gradient(165deg, rgb(255 255 255 / 18%), transparent 48%), rgb(154 72 30 / 48%);
  box-shadow: inset 0 1px 1px rgb(255 255 255 / 42%), inset 0 -1px 1px rgb(0 0 0 / 24%);
  color: #ffdbb9;
  font: 700 12px/1.2 var(--vp-font-family-base);
  white-space: nowrap;
}
.forest-hearts .forest-pass-btn.active {
  border-color: rgb(138 240 184 / 56%);
  background: linear-gradient(165deg, rgb(255 255 255 / 20%), transparent 48%), rgb(22 92 66 / 68%);
  color: #d6ffe8;
}
.forest-hearts .forest-pot-btn {
  border-color: rgb(255 156 164 / 54%);
  background: linear-gradient(165deg, rgb(255 255 255 / 20%), transparent 48%), rgb(152 44 64 / 62%);
  color: #ffe4e7;
}
.forest-hearts button:active { filter: brightness(1.2) }
@media (hover: hover) {
  .forest-hearts button:hover { filter: brightness(1.2) }
}
.forest-hearts-compact, .forest-pot-compact, .forest-pass-compact, .forest-stop-exit-compact { display: none }
.forest-heart { position: relative; display: inline-flex; width: 17px; height: 17px; flex: none; font-style: normal }
.forest-heart-fill { position: absolute; inset: 0; pointer-events: none }
.forest-impact { pointer-events: none; box-shadow: inset 0 0 12vmin #cc2020; animation: forest-impact .8s ease-out forwards }
.forest-impact.light { box-shadow: inset 0 0 6vmin #e03a3a80; animation-duration: .42s }
@keyframes forest-impact { to { opacity: 0 } }
.forest-viewer[open] { touch-action: none; isolation: isolate; cursor: grab }
.forest-viewer:active { cursor: grabbing }
/* 暗角只蓋住場景，控制列維持清楚。 */
.forest-viewer::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 48%, transparent 34%, #14020bb8 78%, #080106f2);
  opacity: 0;
  transition: opacity 1.4s;
}
.forest-viewer.boss-near::after { opacity: 1 }
@keyframes boss-arrive {
  from { opacity: 0; letter-spacing: .6em; filter: blur(8px) }
}
@keyframes boss-title-leave { to { opacity: 0 } }
.forest-guardian {
  position: fixed;
  z-index: 2;
  top: max(11vh, env(safe-area-inset-top));
  /* 報出名字後淡出，走近時不遮住 BOSS。 */
  animation: boss-arrive 1.1s cubic-bezier(.2,.8,.2,1), boss-title-leave .9s 2.6s forwards;
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  text-align: center;
  color: #ffe9e4;
  font: 700 clamp(24px, 3vw, 36px)/1.5 var(--vp-font-family-base);
  letter-spacing: .12em;
  white-space: nowrap;
  text-shadow: 0 2px 4px #150309, 0 0 22px #d11a3a;
  pointer-events: none;
}
.forest-guardian span {
  display: block;
  color: #ff5a6c;
  font-size: 12px;
  letter-spacing: .24em;
}
body:has(.forest-viewer[open]) { overflow: hidden }
/* The canvas is teleported into the dialog. Keep the covered page mounted
   without painting its glass layers or running decorative CSS animations. */
#app:has(> .forest-viewer[open]) > :is(.Layout, .music-container, .global-scroll-cue, .forest-controls) {
  opacity: 0 !important;
  transition: none !important;
  visibility: hidden !important;
  &, & *, & *::before, & *::after { animation-play-state: paused !important }
}
.forest-controls {
  z-index: 31;
  width: fit-content;
  margin: 18px auto 0;
  display: flex;
  padding: 4px;
  gap: 2px;
  border: 1px solid #00ffee55;
  border-radius: 18px;
  background: #0d222ce8;
  color: #e4ffff;
  box-shadow: 0 8px 24px #021a2540;
}

.forest-toolbar {
  --forest-hover: #00768c14;
  --forest-primary: #066778;
  --forest-on-primary: white;
  align-items: center;
}
.forest-toggle[aria-expanded="true"] svg { transform: rotate(180deg) }
@media (max-width: 1199px) {
  .global-forest .forest-toggle svg,
  body:has([data-maple-result="true"]) .forest-toolbar .forest-toggle svg { rotate: 90deg }
}
html:not(.dark) body #app .forest-controls.forest-toolbar:not(.forest-viewer *) {
  background: var(--hb-vote-fill), rgb(226 249 255 / 34%) !important;
  border-color: rgb(10 64 90 / 46%) !important;
  box-shadow: var(--hb-vote-shadow) !important;
  -webkit-backdrop-filter: blur(2.5px) saturate(155%) !important;
  backdrop-filter: blur(2.5px) saturate(155%) !important;
  color: #06192a;
  text-shadow: var(--hb-control-halo);
}
html.dark .forest-toolbar {
  --forest-hover: #91eaf822;
  --forest-primary: #82e0db;
  --forest-on-primary: #092c36;
}
html body .forest-toolbar > :is(button, .forest-weather) {
  border-radius: 12px;
  min-height: 38px;
  box-shadow: none;
}
html body #app .forest-toolbar > button.forest-enter {
  background: var(--forest-primary);
  color: var(--forest-on-primary) !important;
  -webkit-text-fill-color: currentColor;
  text-shadow: none;
}
html body .forest-toolbar > :is(button:focus-visible, .forest-weather:has(select:focus-visible)) {
  outline: 2px solid var(--forest-primary);
  outline-offset: 1px;
}
html body .forest-toolbar .forest-weather select:focus-visible { outline: none }
@media (hover: hover) {
  html body .forest-toolbar > :is(button:not(.forest-enter), .forest-weather):hover {
    background: var(--forest-hover);
    color: inherit;
  }
  html body #app .forest-toolbar > button.forest-enter:hover {
    background: color-mix(in srgb, var(--forest-primary) 90%, var(--forest-on-primary));
  }
}
.forest-controls.global-forest { position: fixed; bottom: max(12px, env(safe-area-inset-bottom)); left: 12px }
.forest-controls.is-clean-view { opacity: .34; transition: opacity .25s ease; z-index: 60 }
.forest-controls.is-clean-view:hover, .forest-controls.is-clean-view:focus-within { opacity: 1 }
html.forest-clean-view #app > :not(#maple-scene-host):not(.forest-viewer):not(.forest-controls),
html.forest-clean-view :is(.Layout, .VPNav, .VPLocalNav, .VPContent, .VPFooter, .BlogVPFooter, .music-container, .theme-music-prompt, .sidebar-toggle, .global-scroll-cue) {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
  transition: opacity .28s ease;
}
html.forest-clean-view body { overflow: hidden }
.forest-controls.forest-routes {
  position: fixed;
  top: max(12px, env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  width: min(460px, calc(100vw - 24px));
  min-height: 46px;
  flex-wrap: nowrap;
  justify-content: center;
  align-items: center;
  font-size: 13px;
  box-sizing: border-box;
}
.forest-controls.forest-routes.is-henesys-bar {
  width: min(440px, calc(100vw - 24px));
  justify-content: space-between;
}
/* 窄桌面把導覽置中於工具列右側的剩餘空間。手機改用下方 Grid。 */
@media (max-width: 1423px) {
  .forest-controls.forest-routes {
    left: calc(12px + var(--hud-tools-width) + 10px);
    right: 12px;
    max-width: calc(100vw - var(--hud-tools-width) - 34px);
    margin-inline: auto;
    transform: none;
  }
}
.forest-stop-name {
  flex: 1 1 auto;
  min-width: 0;
  padding-inline: 8px;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 700;
}
.forest-stop-nav, .forest-stop-exit { flex: none }
.forest-route-label {
  padding-inline: 8px;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.forest-routes:has([aria-expanded="true"]) { flex-wrap: wrap }
.forest-actions .forest-skill:not(:disabled) {
  color: #fff;
  background: linear-gradient(115deg, #096394, #057164);
  box-shadow: 0 0 12px #6deaffaa, inset 0 0 0 1px #a5fff2;
}
.forest-actions .forest-skill.locked:not(:disabled) {
  color: rgba(255, 255, 255, .78);
  background: rgba(54, 62, 74, .82);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .22);
}
.forest-actions .forest-skill:disabled { opacity: .7; font-variant-numeric: tabular-nums }
.forest-controls.forest-actions {
  position: fixed;
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + 84px);
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  width: max-content;
  max-width: calc(100vw - 280px);
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  font-size: 13px;
  box-sizing: border-box;
}
body:has(.VPNavScreen) .global-forest { visibility: hidden }
.forest-controls.places {
  position: fixed; bottom: max(12px, env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%);
  width: max-content; max-width: calc(100vw - 12px); overflow: visible;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  border-radius: 999px;
  margin: 0;
}
.forest-controls button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 11px;
  border-radius: 13px;
  font: 600 13px/1.2 var(--vp-font-family-base);
  white-space: nowrap;
  color: inherit;
}
.forest-toolbar button:is(:active,:focus-visible,[aria-pressed="true"]) { background: var(--vp-c-brand); border-color: var(--vp-c-brand); color: #172c3b }
.forest-viewer .forest-controls button,
.forest-view-tools .forest-weather {
  background: transparent;
  transition: background-color .15s, color .15s;
}
.forest-viewer .forest-climb-cta { border: 1px solid #84e8f552 }
.forest-viewer .forest-controls :is(.forest-talk, .forest-scope-btn) { background: #87581980; color: #ffe2a4 }
.forest-viewer .forest-controls :is(.forest-hunt, .forest-jump) { background: #9f383a80; color: #ffdad4 }
.forest-viewer .forest-controls:not(.forest-pad-actions) :where(button:enabled, .forest-weather):active {
  background: var(--hud-hover);
  color: var(--hud-accent);
}
/* 觸控放開後 :hover 會殘留，只給滑鼠使用。 */
@media (hover: hover) {
  .forest-toolbar button:hover { background: var(--vp-c-brand); border-color: var(--vp-c-brand); color: #172c3b }
  .forest-viewer .forest-controls:not(.forest-pad-actions) :where(button:enabled, .forest-weather):hover {
    background: var(--hud-hover);
    color: var(--hud-accent);
  }
}
.forest-viewer :is(.forest-routes, .forest-climb) button[aria-pressed="true"]:enabled {
  background: linear-gradient(160deg, rgb(255 255 255 / 38%), rgb(120 238 250 / 28%) 52%, rgb(72 204 224 / 24%));
  border: 1px solid rgb(186 248 255 / 62%);
  color: #f4ffff;
  text-shadow: 0 1px 2px rgb(4 28 38 / 65%);
  box-shadow: inset 0 1.5px 1px rgb(255 255 255 / 68%), inset 0 -1px 2px rgb(120 238 250 / 34%), 0 2px 8px rgb(0 28 42 / 28%);
}
.forest-viewer .places button {
  position: relative;
  z-index: 1;
  flex: none;
  padding-inline: clamp(3px, 6vw - 46px, 10px);
  border-radius: 999px;
  text-shadow: 0 1px 2px #000612ed, 0 0 8px #000816a3;
}
.forest-viewer .places button span { transform: scale(var(--magnify, 1)); pointer-events: none }
.forest-viewer .places.is-lifted button[aria-pressed] { background: transparent; color: white }
.forest-viewer .places .place-lens {
  --lift: 0;
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  border-radius: 999px;
  background:
    radial-gradient(ellipse 44% 24% at var(--glint) 10%, rgb(255 255 255 / calc(.26 + var(--lift) * .14)), transparent 72%),
    radial-gradient(ellipse 64% 30% at 50% 94%, rgb(84 214 255 / calc(.16 + var(--lift) * .24)), transparent 76%),
    rgb(112 232 255 / calc(.22 - var(--lift) * .14));
  box-shadow:
    0 calc(2px + var(--lift) * 8px) calc(8px + var(--lift) * 18px) -3px rgb(0 8 22 / calc(.32 + var(--lift) * .24)),
    inset 0 1.5px 1px #ffffffa3, inset 0 -1.5px 2px #60d8ff70, inset 0 0 0 1px #bef0ff75;
}
.forest-viewer .places.is-lifted .place-lens {
  -webkit-backdrop-filter: saturate(1.45);
  backdrop-filter: var(--place-filter) saturate(1.45);
}
.forest-viewer .place-lens::after {
  content: '';
  position: absolute;
  inset: 3px 5px;
  border-radius: inherit;
  opacity: var(--lift);
  background:
    radial-gradient(ellipse 24% 6% at var(--glint) 4%, white, transparent),
    radial-gradient(ellipse 32% 9% at calc(100% - var(--glint)) 96%, #aff6ffca, transparent);
  box-shadow: inset 1px 2px 3px #ffffff59, inset -1px -3px 4px #00517a33;
}
.forest-viewer .places .forest-close {
  --hud-hover: #c54d5b9c;
  --hud-accent: #fff0ee;
  width: 38px;
  padding: 0;
  justify-content: center;
  justify-self: center;
  background: rgb(0 10 20 / 38%);
  color: #d7edf4;
}
.forest-controls button:disabled { opacity: .42; cursor: default; background: transparent; color: inherit }
.forest-controls button svg { pointer-events: none }
.forest-controls.forest-view-tools {
  position: fixed;
  top: max(12px, env(safe-area-inset-top));
  left: max(12px, env(safe-area-inset-left));
  max-width: min(100%, var(--hud-tools-width));
  box-sizing: border-box;
  margin: 0;
  align-items: center;
  cursor: auto;
}
.forest-view-tools > :is(button, .forest-wallet-pill, .forest-weather) {
  height: 38px;
  border-radius: 13px;
}
.forest-controls.forest-view-tools > button { width: 38px; border-radius: 50%; min-width: 38px; padding: 0; justify-content: center }
.forest-view-tools .forest-weather { width: 38px; padding: 0 }
.forest-view-tools .forest-weather select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0 }
.forest-view-tools button[aria-pressed="true"] { color: var(--hud-accent); box-shadow: inset 0 0 0 2px currentColor }
.forest-weather { display: flex; align-items: center; justify-content: center; padding-inline: 5px; position: relative }
.forest-weather select {
  appearance: auto;
  background: transparent;
  color: inherit;
  padding: 0 5px;
  font: 600 13px var(--vp-font-family-base);
  min-height: 38px;
  cursor: pointer;
}
.forest-weather select:focus-visible { outline: 2px solid currentColor; border-radius: 10px }
.forest-weather option { background: var(--vp-c-bg); color: var(--vp-c-text-1) }
.forest-view-tools .forest-weather select:focus-visible { outline: none }
.forest-view-tools .forest-weather option { background: #102836; color: #eaf8fc }
.forest-hint {
  position: fixed;
  z-index: 31;
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + 58px);
  left: 50%;
  width: max-content;
  max-width: calc(100vw - 280px);
  margin: 0;
  transform: translateX(-50%);
  color: #fff;
  font-size: 13px;
  line-height: 1.4;
  text-align: center;
  text-shadow: 0 1px 3px #021522, 0 0 10px #021522;
  pointer-events: none;
}
.forest-controls.forest-climb {
  position: fixed;
  right: max(12px, env(safe-area-inset-right));
  top: 50%;
  transform: translateY(-50%);
  flex-direction: column;
  margin: 0;
}
.forest-controls.forest-pad-actions, .forest-hint.touch, .forest-view-tools .forest-mobile { display: none }
.forest-viewer .forest-dpad {
  position: fixed;
  right: max(14px, env(safe-area-inset-right));
  left: auto;
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + 66px);
  z-index: 31;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(3, 1fr);
  gap: 4px;
  width: 112px;
  height: 112px;
  padding: 0;
  margin: 0;
  border: 0;
  background: transparent;
  box-shadow: none;
  cursor: pointer;
  opacity: 0.76;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  pointer-events: auto;
  transition: opacity 150ms ease;
}
.forest-viewer .forest-dpad:is(:hover, :focus-within, :has(.is-pressed)) { opacity: 1 }
.forest-viewer .forest-dpad-center {
  grid-area: 2 / 2;
  place-self: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: transparent;
  pointer-events: none;
}
.forest-viewer .forest-dpad-key {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  padding: 0;
  margin: 0;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.34);
  background: transparent;
  color: rgba(255, 255, 255, 0.88);
  box-shadow: none;
  pointer-events: none;
  transition: background 90ms ease, border-color 90ms ease, transform 90ms ease;
}
.forest-viewer .forest-dpad-key svg {
  filter: drop-shadow(0 1px 3px rgba(0, 12, 24, 0.78));
}
.forest-viewer .forest-dpad-key.is-ArrowUp { grid-area: 1 / 2 }
.forest-viewer .forest-dpad-key.is-ArrowLeft { grid-area: 2 / 1 }
.forest-viewer .forest-dpad-key.is-ArrowRight { grid-area: 2 / 3 }
.forest-viewer .forest-dpad-key.is-ArrowDown { grid-area: 3 / 2 }
.forest-viewer .forest-dpad-key.is-pressed {
  background: rgba(98, 236, 255, 0.32);
  border-color: rgba(220, 252, 255, 0.82);
  color: #ffffff;
  transform: scale(0.95);
}
@media (pointer: coarse), (max-width: 800px), (max-height: 500px) {
  .forest-hint.keyboard { display: none }
  .forest-hint.touch { display: block }
  .forest-viewer .forest-view-tools .forest-mobile { display: inline-flex }
  .forest-viewer .forest-view-tools button { gap: 2px; font-size: 11px; justify-content: center }
  .forest-viewer .forest-key, .forest-viewer .forest-routes .forest-jump { display: none }
  .forest-viewer .forest-hearts-full,
  .forest-viewer .forest-hearts-count,
  .forest-viewer .forest-pot-full,
  .forest-viewer .forest-pass-full,
  .forest-viewer .forest-stop-nav-text,
  .forest-viewer .forest-stop-exit-full { display: none }
  .forest-viewer .forest-hearts-compact,
  .forest-viewer .forest-pot-compact,
  .forest-viewer .forest-pass-compact,
  .forest-viewer .forest-stop-exit-compact { display: inline-flex; align-items: center; gap: 3px }
  .forest-viewer .forest-hearts {
    gap: 4px;
    padding: 3px 6px;
    border-radius: 999px;
    flex-wrap: nowrap;
    white-space: nowrap;
  }
  .forest-viewer .forest-hearts-compact { color: #ff8e8e; font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums }
  .forest-viewer .forest-hearts button {
    min-height: 26px;
    padding: 0 7px;
    margin: 0;
    font-size: 11px;
    line-height: 1;
    display: inline-flex;
    align-items: center;
  }
  .forest-viewer .forest-dpad {
    position: relative;
    width: 126px;
    height: 126px;
    opacity: 1;
  }
  .forest-viewer .forest-controls.forest-pad-actions {
    display: flex;
    flex-direction: row-reverse;
    align-items: flex-end;
    gap: 8px;
    padding: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
  }
  .forest-viewer .forest-pad-actions button {
    flex-direction: column;
    justify-content: center;
    gap: 2px;
    border-radius: 50%;
    padding: 0;
    font-size: 10.5px;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .forest-viewer .forest-pad-actions .forest-pad-run {
    width: 48px;
    height: 48px;
    min-height: 48px;
    border: 1px solid rgba(214, 242, 255, 0.36);
    background: linear-gradient(150deg, rgba(255, 255, 255, 0.2), transparent 50%), rgba(12, 28, 42, 0.44);
    box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.48), 0 4px 12px rgba(0, 10, 20, 0.28);
    -webkit-backdrop-filter: blur(10px) saturate(160%);
    backdrop-filter: blur(10px) saturate(160%);
    color: #eefaff;
  }
  .forest-viewer .forest-pad-actions .forest-pad-run[aria-pressed="true"] {
    background: linear-gradient(150deg, rgba(255, 255, 255, 0.36), rgba(88, 224, 240, 0.56));
    border-color: #d8fcff;
    color: #062834;
  }
  .forest-viewer .forest-pad-actions .forest-pad-jump {
    width: 60px;
    height: 60px;
    min-height: 60px;
    border: 1px solid rgba(255, 232, 168, 0.58);
    background: linear-gradient(150deg, rgba(255, 255, 255, 0.28), transparent 48%), rgba(236, 184, 92, 0.52);
    color: #2c1700;
    box-shadow: inset 0 1.5px 1px rgba(255, 255, 255, 0.56), 0 6px 16px rgba(0, 10, 20, 0.32);
    -webkit-backdrop-filter: blur(10px) saturate(160%);
    backdrop-filter: blur(10px) saturate(160%);
  }
  .forest-viewer .forest-pad-actions .forest-pad-jump:disabled {
    background: rgba(14, 28, 38, 0.2);
    border-color: rgba(255, 255, 255, 0.2);
    color: rgba(255, 255, 255, 0.45);
    box-shadow: none;
  }
}
@media (max-width: 600px) {
  .forest-hint { font-size: 11px }
  .forest-controls { margin-top: 12px }
  .forest-controls-slot > .forest-controls { max-width: calc(100vw - 16px); flex-wrap: wrap; justify-content: center }
  .forest-controls button { justify-content: center; min-width: 32px; font-size: 12px; padding: 0 8px; min-height: 36px }
  .forest-controls.forest-routes { gap: 4px; padding: 3px 5px; font-size: 12px; min-height: 36px }
  .forest-routes .forest-route-label, .forest-routes .forest-stop-name { padding-inline: 5px; line-height: 1.2 }
  .forest-routes button { min-height: 28px; padding: 0 8px; font-size: 11.5px }
  /* 小螢幕展開選梯時，讓按鈕橫向換行。 */
  .forest-routes:has([aria-expanded="true"]) { gap: 3px; padding: 4px; min-height: 36px }
  .forest-routes:has([aria-expanded="true"]) button { min-height: 28px; padding: 0 6px; font-size: 11px }
}
@media (max-width: 380px) {
  .forest-controls.forest-routes { gap: 3px; padding: 3px 4px; font-size: 11.5px }
  .forest-routes button { min-height: 26px; padding: 0 7px; font-size: 11px }
  .forest-routes:has([aria-expanded="true"]) button { min-height: 26px; padding: 0 5px; font-size: 10.5px }
}
/* 手機統一採 Grid：頂部工具與愛心各一列、第 3 列固定寬高導覽，中央留出最大拖曳視野，左下透明十字鍵＋右下動作鈕。 */
@media (max-width: 800px), (max-height: 500px), (pointer: coarse) {
  .forest-viewer[open] {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-rows: auto auto auto auto minmax(0, 1fr) auto auto auto auto;
    align-items: start;
    justify-items: center;
    gap: 5px;
    box-sizing: border-box;
    padding: max(6px, env(safe-area-inset-top)) max(6px, env(safe-area-inset-right))
      max(8px, env(safe-area-inset-bottom)) max(6px, env(safe-area-inset-left));
  }
  .forest-viewer :is(.forest-view-tools, .forest-routes, .forest-actions, .forest-hearts, .forest-boss-hud, .forest-hint, .forest-dpad, .forest-pad-actions, .places) {
    position: static;
    transform: none;
    margin: 0;
    max-width: 100%;
    box-sizing: border-box;
  }
  .forest-viewer .forest-view-tools {
    grid-area: 1 / 1 / 2 / -1;
    justify-self: start;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px;
    padding: 3px;
    border-radius: 999px;
    min-height: 34px;
  }
  .forest-viewer .forest-view-tools button {
    width: 28px;
    min-width: 28px;
    height: 28px;
    min-height: 28px;
    padding: 0;
    border-radius: 50%;
  }
  .forest-viewer .forest-view-tools .forest-mobile { display: inline-flex; font-size: 0; gap: 0 }
  .forest-viewer .forest-view-tools .forest-weather {
    width: 28px;
    height: 28px;
    padding: 0;
    border-radius: 50%;
  }
  .forest-viewer .forest-view-tools .forest-weather svg { display: block }
  .forest-viewer .forest-view-tools .forest-weather select {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    min-height: 0;
    opacity: 0;
  }
  .forest-viewer .forest-view-tools .forest-wallet-pill {
    order: 1;
    height: 28px;
    line-height: 28px;
    padding: 0 5px 0 3px;
    font-size: 11px;
  }
  .forest-viewer .forest-hearts {
    grid-area: 2 / 1 / 3 / -1;
    flex-wrap: wrap;
    justify-self: start;
    align-self: center;
    min-height: 34px;
  }
  .forest-viewer .forest-routes {
    grid-area: 3 / 1 / 4 / -1;
    width: min(360px, 100%);
    min-height: 36px;
    flex-direction: row;
    flex-wrap: nowrap;
    justify-content: space-between;
  }
  .forest-viewer .forest-routes:not(.is-henesys-bar) {
    justify-content: center;
  }
  .forest-viewer .forest-routes:has([aria-expanded="true"]) {
    flex-wrap: wrap;
    justify-content: center;
  }
  .forest-viewer .forest-routes button { min-height: 28px; white-space: nowrap; max-width: 100% }
  .forest-viewer .forest-boss-hud { grid-area: 4 / 1 / 5 / -1; width: min(380px, 100%); padding: 6px 11px }
  .forest-viewer .forest-boss-summary { display: none }
  .forest-viewer .forest-actions {
    grid-area: 6 / 1 / 7 / -1;
    width: auto;
    max-width: 100%;
    gap: 4px;
    padding: 3px 5px;
    border-radius: 999px;
  }
  .forest-viewer .forest-actions button { min-height: 30px; padding: 0 10px; font-size: 11.5px; border-radius: 999px }
  .forest-viewer .forest-hint { grid-area: 7 / 1 / 8 / -1; font-size: 11px }
  .forest-viewer .forest-climb {
    position: static;
    grid-area: 5 / 1 / 6 / -1;
    place-self: center end;
    transform: none;
  }
  .forest-viewer .forest-dpad { grid-area: 8 / 2; justify-self: end; align-self: end; margin: 0 2px 2px 0 }
  .forest-viewer .forest-pad-actions { grid-area: 8 / 1; justify-self: start; align-self: end; margin: 0 0 4px 2px }
  .forest-viewer .forest-toast { top: 24%; max-width: 92%; white-space: normal; font-size: 13px; padding: 6px 14px }
  .forest-viewer .places {
    grid-area: 9 / 1 / 10 / -1;
    position: relative;
    inset: auto;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    width: min(100%, 620px);
    padding: 3px;
    gap: 2px;
    border-radius: 20px;
  }
  .forest-viewer .places .forest-close { width: 34px }
  .forest-viewer .places button {
    min-width: 0; min-height: 34px; padding: 2px;
    font-size: clamp(10.5px, 2.8vw, 12px); white-space: normal; text-wrap: balance;
    justify-content: center; line-height: 1.15;
  }
}

@media (max-height: 500px) {
  .forest-viewer[open] { gap: 3px }
  .forest-viewer .forest-hint { display: none }
  .forest-viewer .forest-climb { grid-area: 8 / 1 / 9 / -1; justify-self: center }
  .forest-viewer .forest-climb button { flex-direction: column; justify-content: center; padding-inline: 5px; gap: 1px; font-size: 11px }
  .forest-viewer .forest-dpad { width: 102px; height: 102px; gap: 3px }
  .forest-viewer .forest-dpad-key { border-radius: 11px }
  .forest-viewer .forest-pad-actions .forest-pad-run { width: 42px; height: 42px; min-height: 42px }
  .forest-viewer .forest-pad-actions .forest-pad-jump { width: 52px; height: 52px; min-height: 52px }
  .forest-viewer .forest-routes { min-height: 32px }
  .forest-viewer .forest-routes button { min-height: 26px }
  .forest-viewer .places button { min-height: 30px }
  .forest-viewer .places .forest-close { width: 30px }
}
@media (min-width: 540px) and (max-height: 500px) {
  .forest-viewer .places { grid-template-columns: repeat(10, minmax(0, 1fr)); width: 100% }
  .forest-viewer .places button { font-size: 10.5px; overflow-wrap: anywhere }
}
@media (max-width: 1199px) {
  .global-forest .forest-weather,
  body:has([data-maple-result="true"]) .forest-controls-slot > .forest-controls .forest-weather { width: 42px; height: 40px; padding-inline: 0 }
  .global-forest .forest-weather select,
  body:has([data-maple-result="true"]) .forest-controls-slot > .forest-controls .forest-weather select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0 }
  .global-forest .forest-weather:focus-within,
  body:has([data-maple-result="true"]) .forest-controls-slot > .forest-controls .forest-weather:focus-within { outline: 2px solid currentColor; border-radius: 12px }
  .forest-controls.global-forest,
  body:has([data-maple-result="true"]) .forest-controls-slot > .forest-controls {
    position: fixed;
    left: var(--hb-floating-control-right, 10px);
    bottom: max(var(--hb-floating-music-bottom, 24px), calc(12px + env(safe-area-inset-bottom)));
    flex-direction: column;
    align-items: center;
    box-sizing: border-box;
    width: 46px;
    margin: 0;
    padding: 4px 1px;
    gap: 4px;
    border-radius: 16px;
  }
  .forest-controls.global-forest button,
  body:has([data-maple-result="true"]) .forest-controls-slot > .forest-controls button {
    justify-content: center;
    width: 42px;
    min-width: 42px;
    height: 40px;
    min-height: 38px;
    padding: 0;
    gap: 0;
    border-radius: 13px;
    font-size: 0;
    line-height: 0;
  }
}
body:has(.forest-world) .maple-stage.is-prompt { background: var(--stage-bg); padding: 8px 14px }
#maplestory-root > div > div:has(> .maple-landscape) { padding-top: 16px; gap: 16px }
#maplestory-root .maple-search-secondary { margin-top: -4px }
body:has(.forest-world) #maplestory-root .maple-sync-notice { background: var(--vp-c-bg) !important }
html body:has(.forest-world) #app .VPNav .VPNavBar.top :is(.VPNavBarTitle .title, .VPNavBarMenuLink, .VPFlyout > .button, .VPSocialLink) {
  color: #fff !important;
  text-shadow: 0 1px 3px #021522, 0 0 8px #021522 !important;
}
html body:has(.forest-world) #app .VPNavBar.top .VPNavBarHamburger :is(.top,.middle,.bottom) {
  background: white !important;
  box-shadow: 0 1px 3px #021522;
}
/* Compact the inline toolbar only. Floating controls keep their vertical layout. */
@media (max-width: 520px) {
  body:not(:has([data-maple-result="true"])) .forest-controls-slot > .forest-toolbar {
    & > button:not(.forest-enter) {
      width: 40px;
      padding: 0;
      font-size: 0;
      gap: 0;
      justify-content: center;
    }
    & > .forest-weather { width: 40px; padding: 0 }
    & > .forest-weather select {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      opacity: 0;
    }
    & > .forest-enter { padding-inline: 8px; font-size: 12px }
  }
}
@media (max-width: 400px) {
  body:not(:has([data-maple-result="true"])) .forest-controls-slot > .forest-toolbar:has(.forest-toggle[aria-expanded="true"]) > .forest-enter {
    font-size: 0;
    gap: 0;
    width: 40px;
    justify-content: center;
  }
}
</style>
