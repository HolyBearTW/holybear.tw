<script setup lang="ts">
import { FOREST_FPS } from './components/forestGovernor'
import { selectBackgroundTheme } from '../background/themes'
import { LOFT_BED, NIGHTSTAND } from './components/forestLoftLayout'
import { computed, inject, onMounted, onUnmounted, ref, shallowReactive, watch, type Ref } from 'vue'
import { useData, useRoute } from 'vitepress'
import { ArrowBigUpDash, ChevronRight, Footprints, RotateCcw, ArrowDown, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUp, CloudSun, Compass, Eye, EyeOff, Heart, Maximize2, Pause, Play, Volume2, VolumeX, X } from 'lucide-vue-next'
import type { Backdrop, Weather, NearbyNpcInfo, NearbyMonsterInfo, ActiveBossInfo } from './components/forestScene'
import type { BossSkillSpec } from './components/forestBoss'
import { canopyPoint, lowerPoint } from './components/forestBridges'
import { WEST_LADDER_RANGE, LEFT_FORK, LEFT_LADDER_MAX, LEFT_LADDER_MIN, LEFT_LADDER_STOP } from './components/forestVillage'

// 工具頁提供的控制列位置；其他頁面為空，控制列固定在左下角。
const controlsSlot = inject<Ref<HTMLElement | null>>('mapleForestControls')!
const route = useRoute()
const { isDark, lang } = useData()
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
const toolbarOpen = ref(false)
const toolbarLabel = computed(() => toolbarOpen.value
  ? (en.value ? 'Collapse scene controls' : '收合場景控制')
  : (en.value ? 'Expand scene controls' : '展開場景控制'))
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
let scene: ReturnType<typeof import('./components/forestScene').buildForest> | undefined
const injuries = ref(0)
const lightHurt = ref(false)
const nearbyNpc = ref<NearbyNpcInfo | null>(null)
const nearTelescope = ref(false)
const telescopeOpen = ref(false)
const scopeZoomIdx = ref(0)
const scopeAzimuth = ref(0)
const scopeElevation = ref(0)
const SCOPE_ZOOMS = [
  { label: '2×', fov: 34 },
  { label: '4×', fov: 18 },
  { label: '8×', fov: 9.5 },
] as const
const SCOPE_TARGETS = [
  { zh: '✨ 星象天幕', en: '✨ Starry Sky', pos: [-2, 34, -55] as const, zoom: 0 },
  { zh: '🏘️ 弓箭手村', en: '🏘️ Henesys', pos: [-4, 1.2, 16] as const, zoom: 0 },
  { zh: '🎪 自由市場', en: '🎪 Free Market', pos: [-12.5, 2.2, 34.8] as const, zoom: 1 },
  { zh: '🌳 樹屋村落', en: '🌳 Treehouses', pos: [0, 0.5, 0] as const, zoom: 0 },
  { zh: '🔥 深林霧境', en: '🔥 Deep Forest', pos: [0, 2.5, -52] as const, zoom: 1 },
] as const
let savedScopeLook: { x: number; y: number } | null = null
const nearbyMonster = ref<NearbyMonsterInfo | null>(null)
const activeNpc = ref<NearbyNpcInfo | null>(null)
const activeBoss = ref<ActiveBossInfo | null>(null)
const bossHp = ref(0)
const bossMaxHp = ref(0)
const bossIndex = ref(-1)
const bossWindup = ref(0) // > 0 表示 BOSS 正在詠唱必殺技（倒數秒數）
const bossCooldown = ref(3.0)
const currentSkill = ref<BossSkillSpec | null>(null)
const bossPhase2 = computed(() => activeBoss.value !== null && bossMaxHp.value > 0 && bossHp.value <= bossMaxHp.value * 0.4)
const defeatedBy = ref<{ zh: string; en: string; skillZh?: string; skillEn?: string }>({ zh: '黑魔法師', en: 'the Black Mage' })
let lastAttackMs = 0
let lastBossHitMs = 0
let lastPotionMs = 0
let lastTouchDmgMs = 0
let skillSeq = 0

// ===== 《新楓之谷》楓幣經濟、裝備商店、藥水背包與任務賞金系統 =====
const RPG_STORAGE_KEY = 'hb-forest-rpg-v1'
interface ShopGearItem {
  readonly id: string
  readonly slot: 'weapon' | 'armor'
  readonly icon: string
  readonly zh: string
  readonly en: string
  readonly descZh: string
  readonly descEn: string
  readonly price: number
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
    descZh: '存進背包・受傷可隨時按 H 補滿心（戰鬥 4 秒冷卻）', descEn: 'Stored in bag · Press H to full heal (4s boss CD)', price: 80,
    buyLine: ['紅色藥水收好囉！在外面不小心受傷時，按 H 或點愛心旁的按鈕就能滿血復活！', 'Red Potion packed! Press H anytime you get hurt!'],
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
function heartFillPct(n: number) {
  return Math.max(0, Math.min(1, currentHearts.value - (n - 1))) * 100
}
function formatHearts(v: number) {
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0$/, '')
}
const safeDropHeight = computed(() => equippedArmor.value === 'paladinPlate' ? 5.4 : SAFE_DROP_HEIGHT)
const weaponBadge = computed(() => WEAPON_SHOP_ITEMS.find(g => g.id === equippedWeapon.value)?.icon ?? '')
const armorBadge = computed(() => WEAPON_SHOP_ITEMS.find(g => g.id === equippedArmor.value)?.icon ?? '')
function speedMultiplier() {
  let m = 1
  if (equippedWeapon.value === 'mapleSword') m += 0.08
  if (equippedWeapon.value === 'workGlove') m += 0.10
  if (equippedArmor.value === 'featherBoots') m += 0.18
  if (Date.now() < speedBuffUntil.value) m += 0.16
  return m
}
function jumpMultiplier() {
  let m = 1
  if (equippedWeapon.value === 'elvenBow') m += 0.12
  if (equippedWeapon.value === 'workGlove') m += 0.06
  if (Date.now() < jumpBuffUntil.value) m += 0.08
  return m
}
function lootMultiplier() {
  if (equippedWeapon.value === 'workGlove') return 1.40
  if (equippedWeapon.value === 'elvenBow') return 1.25
  if (equippedWeapon.value === 'mapleSword') return 1.20
  return 1.0
}
function drinkRedPotion() {
  if (redPotions.value <= 0 || injuries.value <= 0) return
  const now = performance.now()
  if (activeBoss.value && now - lastPotionMs < 4000) {
    const left = Math.ceil((4000 - (now - lastPotionMs)) / 1000)
    showToast(en.value ? `⏳ Potion cooldown (${left}s)!` : `⏳ 戰鬥中喝藥冷卻中（剩 ${left} 秒）！`)
    return
  }
  lastPotionMs = now
  redPotions.value--
  injuries.value = 0
  saveRpg()
  showToast(en.value ? '🧪 Drank Red Potion! Full hearts restored!' : '🧪 喝下紅色藥水！愛心全部補滿啦！')
}
function weaponCombatStats() {
  if (equippedWeapon.value === 'workGlove') return { dmg: 66, crit: 0.32, critMul: 1.8, range: 13.5 }
  if (equippedWeapon.value === 'elvenBow') return { dmg: 38, crit: 0.22, critMul: 1.6, range: 16.5 }
  if (equippedWeapon.value === 'mapleSword') return { dmg: 28, crit: 0.16, critMul: 1.6, range: 12.0 }
  return { dmg: 8, crit: 0.05, critMul: 1.4, range: 10.0 }
}
function skillHintText(skill: BossSkillSpec) {
  if (skill.kind === 'jump') return en.value ? 'Jump (Space) to dodge ground shockwave!' : '按 Space 起跳躲避地裂震波！'
  if (skill.kind === 'retreat') return en.value ? 'DO NOT JUMP! Stay grounded & retreat >14.5m!' : '嚴禁起跳（空中雙倍傷）！雙腳踩地快後退 >14.5m！'
  if (skill.kind === 'left') return en.value ? 'Move LEFT (x < -0.5m)! Jumping will NOT save you!' : '快往棧道左側閃避！站中間或起跳必中！'
  return en.value ? 'Move RIGHT (x > +0.5m)! Jumping will NOT save you!' : '快往棧道右側閃避！站中間或起跳必中！'
}
function strikeActiveBoss() {
  const b = activeBoss.value
  if (!available.value || !b || locked.value || activeNpc.value) return
  const now = performance.now()
  if (now - lastAttackMs < 360) return
  const stats = weaponCombatStats()
  if (b.dist > stats.range) {
    showToast(en.value ? `📏 Too far! Move within ${stats.range}m (or equip Elven Longbow)` : `📏 距離太遠！請靠近至 ${stats.range}m 內（或換精靈長弓遠程輸出）`)
    return
  }
  lastAttackMs = now
  lastBossHitMs = now
  const isCrit = Math.random() < stats.crit
  const rawAtk = stats.dmg * (isCrit ? stats.critMul : 1) * (0.92 + Math.random() * 0.16)
  // 真實防禦力減傷：空手打高防王只會刮出 1 點傷害，逼玩家回村升級神裝破防！
  const dmg = Math.max(1, Math.round(rawAtk - b.def))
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
  if (dmg <= 2) {
    showToast(en.value ? `🛡️ Armor blocked (-${dmg})! Upgrade your weapon at Weapon Shop!` : `🛡️ 被【${b.zh}】護甲（防 ${b.def}）擋下只扣 -${dmg}！快回武器店買神兵破防！`)
  } else {
    showToast(isCrit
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
  activeBoss.value = b
  if (bossIndex.value !== b.index) {
    bossIndex.value = b.index
    bossMaxHp.value = b.maxHp
    bossHp.value = b.maxHp
    bossWindup.value = 0
    currentSkill.value = null
    bossCooldown.value = Math.max(1.8, b.interval * 0.65)
    lastBossHitMs = performance.now()
  }
  // 脫戰或超過 5 秒沒攻擊時 BOSS 會開始自我再生，防止拉遠龜著磨死王
  const now = performance.now()
  if (bossHp.value < bossMaxHp.value && (b.dist > 16.8 || now - lastBossHitMs > 5500)) {
    bossHp.value = Math.min(bossMaxHp.value, Math.round(bossHp.value + bossMaxHp.value * 0.04 * dtSec))
  }
  const p2 = bossHp.value <= bossMaxHp.value * 0.4
  if (bossWindup.value > 0 && currentSkill.value) {
    bossWindup.value = Math.max(0, bossWindup.value - dtSec)
    if (bossWindup.value <= 0) {
      const sk = currentSkill.value
      let dodged = false
      let airPunish = false
      if (sk.kind === 'jump') {
        dodged = walk.airborne
      } else if (sk.kind === 'retreat') {
        airPunish = walk.airborne // 高空轟炸反跳躍制裁：跳在空中必吃雙倍傷害！
        dodged = !walk.airborne && b.dist > 14.5
      } else if (sk.kind === 'left') {
        dodged = !walk.airborne && walk.x < -0.55
      } else {
        dodged = !walk.airborne && walk.x > 0.55
      }
      if (dodged) {
        showToast(en.value ? `✨ MISS! Dodged ${b.en}’s ${sk.en}!` : `✨ MISS！完美拆招閃過【${sk.zh}】！`)
      } else {
        const rawDmg = airPunish ? sk.dmg * 2 : sk.dmg
        const finalDmg = Math.max(1, rawDmg - (equippedArmor.value === 'paladinPlate' ? 1 : 0))
        injuries.value = Math.round((injuries.value + finalDmg) * 4) / 4
        if (injuries.value >= maxHearts.value) {
          bossStrike({ ...b, skillZh: sk.zh, skillEn: sk.en })
          return
        }
        lightHurt.value = false
        walkState.value = 'hurt'
        clearTimeout(walkTimer)
        walkTimer = setTimeout(() => { if (walkState.value === 'hurt') walkState.value = 'ready' }, 1200)
        showToast(airPunish
          ? (en.value ? `⚡ ANTI-AIR CRIT! Jumped into ${sk.en} (-${finalDmg} ♥)!` : `⚡ 空中遭狙擊！跳進【${sk.zh}】重傷（-${finalDmg} ♥）！`)
          : (en.value ? `🔥 Hit by ${sk.en} (-${finalDmg} ♥)! Press H to heal!` : `🔥 中了【${sk.zh}】（-${finalDmg} ♥）！快按 H 喝紅水！`))
      }
      currentSkill.value = null
      bossCooldown.value = p2 ? b.interval * 0.72 : b.interval
    }
  } else if (b.dist <= 16.8) {
    bossCooldown.value -= dtSec
    if (bossCooldown.value <= 0) {
      // 輪換不同招式類型（地裂跳／高空勿跳退／左閃／右閃），無法靠單一按鍵逃課！
      const pick = b.skills[skillSeq++ % b.skills.length]
      currentSkill.value = pick
      bossWindup.value = p2 ? 1.05 : 1.32
    }
  }
}
function mobAttackRange() {
  if (equippedWeapon.value === 'elvenBow') return 5.6
  if (equippedWeapon.value === 'workGlove') return 3.8
  if (equippedWeapon.value === 'mapleSword') return 3.6
  return 2.9
}
function huntNearby() {
  if (!available.value || locked.value || activeNpc.value) return
  if (activeBoss.value) return strikeActiveBoss()
  const now = performance.now()
  if (now - lastAttackMs < 420) return
  const stats = weaponCombatStats()
  const range = mobAttackRange()
  const isCrit = Math.random() < stats.crit
  const rawAtk = stats.dmg * (isCrit ? stats.critMul : 1) * (0.92 + Math.random() * 0.16)
  const hit = scene!.huntMonster(walk.x, walk.feetY, walk.z, range, rawAtk)
  if (!hit) return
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
function buyOrEquipGear(item: ShopGearItem) {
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
  reply.value = item.buyLine
  showToast(en.value ? `${item.icon} Bought & equipped ${item.en}!` : `${item.icon} 購買並裝備【${item.zh}】！`)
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
    speedBuffUntil.value = Date.now() + 60_000
  } else {
    grantWindBlessing()
  }
  saveRpg()
  reply.value = item.buyLine
  showToast(en.value ? `${item.icon} Purchased ${item.en}!` : `${item.icon} 已購買【${item.zh}】！`)
}

type Line = readonly [zh: string, en: string]
type Topic = readonly [label: Line, reply: Line, action?: 'heal' | 'style' | 'portal' | 'shopWeapon' | 'shopPotion' | 'questStan' | 'questMing' | 'questGrendel' | 'questAthena' | 'windBlessing' | 'questFm']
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
function talk() {
  if (!nearbyNpc.value || locked.value) return
  stop()
  drag = null
  targetX = x
  targetY = y
  walk.vx = walk.vz = 0
  activeNpc.value = nearbyNpc.value
  reply.value = dialogues[activeNpc.value.kind].greeting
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
  if (!activeNpc.value && !telescopeOpen.value && !recent) return
  event.preventDefault()
  event.stopPropagation()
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
  targetY = Math.max(-1.32, Math.min(1.32, -Math.atan2(dy, Math.max(0.001, horiz))))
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
  setScopeZoom(0)
  aimTelescopeAt(SCOPE_TARGETS[1].pos, 0) // 預設先瞄準弓箭手村全景，一眼震撼！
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
const locked = computed(() => gameOver.value || walkState.value === 'strike' || walkState.value === 'drowning')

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
const walk = shallowReactive({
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
const hasActionBar = computed(() => !telescopeOpen.value && Boolean(
  nearbyNpc.value
  || nearTelescope.value
  || activeBoss.value
  || nearbyMonster.value
  || nearbyDoor.value >= 0
  || walk.nearVillageDoor
  || (walk.path === null && nearbyLadder.value)
  || (walk.path === 'henesys' && walk.nearestConnector)
))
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
let drag: { id: number; x: number; y: number } | null = null
let turning = false
let stopLookBias = false
let requireForwardRelease = false

function step(seconds: number) {
  const turn = Number(held.has('ArrowRight') || held.has('KeyD') || held.has('Numpad6'))
    - Number(held.has('ArrowLeft') || held.has('KeyA') || held.has('Numpad4'))
  const forward = Number(held.has('ArrowUp') || held.has('KeyW') || held.has('Numpad8'))
    - Number(held.has('ArrowDown') || held.has('KeyS') || held.has('Numpad2'))
  if (telescopeOpen.value) {
    const zoomScale = (walk.telescopeFov || 34) / 65
    turning = turn !== 0 || forward !== 0
    if (turn !== 0) targetX += turn * 1.45 * zoomScale * seconds
    if (forward !== 0) targetY = Math.max(-1.32, Math.min(1.32, targetY - forward * 1.15 * zoomScale * seconds))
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
  const speed = (inStairs ? 1.85 : running || autoRun.value ? 8.5 : 4.8) * (!walk.airborne && wading ? 0.68 : 1) * speedMultiplier()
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
  const moveX = forward * Math.sin(x)
  const moveZ = forward * Math.cos(x)
  if (!walk.airborne) {
    walk.vx += (moveX * speed - walk.vx) * ease
    walk.vz += (moveZ * speed - walk.vz) * ease
  } else {
    // 空中保有起跳水平動量，保留輕微方向微調（AIR_CONTROL = 0.28）
    const airEase = Math.min(1, seconds * 4.5 * AIR_CONTROL)
    if (forward !== 0) {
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

  // 小屋室內傢俱碰撞（僅在聖小熊小屋室內範圍內套用；門外青苔庭院與屋外由開放世界牆圓保護）
  // 軸向分離，先 Z 後 X，撞牆只擋該軸、另一軸照常滑動；完整保留一樓沙發／茶几／立扇／聖誕樹與二樓床鋪書架碰撞。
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
    const rectZ = (x0: number, x1: number, z0: number, z1: number) => {
      if (prevX <= x0 || prevX >= x1 || (prevZ > z0 && prevZ < z1)) return
      if (Math.min(prevZ, cz) < z1 && Math.max(prevZ, cz) > z0) {
        cz = prevZ <= z0 ? z0 - eps : z1 + eps
        walk.vz = 0
      }
    }
    const rectX = (x0: number, x1: number, z0: number, z1: number) => {
      if (cz <= z0 || cz >= z1 || (prevX > x0 && prevX < x1)) return
      if (Math.min(prevX, cx) < x1 && Math.max(prevX, cx) > x0) {
        cx = prevX <= x0 ? x0 - eps : x1 + eps
        walk.vx = 0
      }
    }
    const postZ = (ox: number, oz: number, r = .30) => {
      const dx = prevX - ox
      if (Math.abs(dx) >= r || Math.hypot(dx, prevZ - oz) < r) return
      const dz = Math.sqrt(r * r - dx * dx)
      if (Math.min(prevZ, cz) < oz + dz && Math.max(prevZ, cz) > oz - dz) {
        cz = prevZ <= oz ? oz - dz - eps : oz + dz + eps
        walk.vz = 0
      }
    }
    const postX = (ox: number, oz: number, r = .30) => {
      const dz = cz - oz
      if (Math.abs(dz) >= r || Math.hypot(prevX - ox, dz) < r) return
      const dx = Math.sqrt(r * r - dz * dz)
      if (Math.min(prevX, cx) < ox + dx && Math.max(prevX, cx) > ox - dx) {
        cx = prevX <= ox ? ox - dx - eps : ox + dx + eps
        walk.vx = 0
      }
    }
    const obbSpan = (a: number, b: number, h: number): [number, number] | null => {
      if (Math.abs(b) < 1e-9) return Math.abs(a) <= h ? [-Infinity, Infinity] : null
      const t0 = (-h - a) / b, t1 = (h - a) / b
      return t0 <= t1 ? [t0, t1] : [t1, t0]
    }
    const obbZ = (ox: number, oz: number, yaw: number, hx: number, hz: number) => {
      const c = Math.cos(yaw), s = Math.sin(yaw), dx = prevX - ox
      if (Math.abs(dx * c - (prevZ - oz) * s) < hx && Math.abs(dx * s + (prevZ - oz) * c) < hz) return
      const sx = obbSpan(dx * c + oz * s, -s, hx), sz = obbSpan(dx * s - oz * c, c, hz)
      if (!sx || !sz) return
      const z0 = Math.max(sx[0], sz[0]), z1 = Math.min(sx[1], sz[1])
      if (z0 >= z1 || Math.min(prevZ, cz) >= z1 || Math.max(prevZ, cz) <= z0) return
      cz = prevZ <= z0 ? z0 - eps : z1 + eps
      walk.vz = 0
    }
    const obbX = (ox: number, oz: number, yaw: number, hx: number, hz: number) => {
      const c = Math.cos(yaw), s = Math.sin(yaw), dz = cz - oz
      if (Math.abs((prevX - ox) * c - dz * s) < hx && Math.abs((prevX - ox) * s + dz * c) < hz) return
      const sx = obbSpan(-ox * c - dz * s, c, hx), sz = obbSpan(-ox * s + dz * c, s, hz)
      if (!sx || !sz) return
      const x0 = Math.max(sx[0], sz[0]), x1 = Math.min(sx[1], sz[1])
      if (x0 >= x1 || Math.min(prevX, cx) >= x1 || Math.max(prevX, cx) <= x0) return
      cx = prevX <= x0 ? x0 - eps : x1 + eps
      walk.vx = 0
    }
    const posts = [[-2.28, 6.35], [2.60, 6.35]] as const
    // --- Z 軸 ---
    if (prevCabinR < 3.38) planeZ(2.54, Math.abs(prevX) > .80)
    // 閣樓畫廊欄杆 z=5.98（中心界 6.04）：地面步行擋住，按 Space 起跳可安全躍下一樓（3.18m < 3.6m）
    if (!onLoft && prevZ >= 6.04) planeZ(6.04, prevX > .74)
    if (onLoft && !walk.airborne) planeZ(6.04, prevX < .98 || prevX > 1.52)
    else if (!onLoft && prevX > .74 && prevX < .98) planeZ(3.58, true)
    if (onLoft) {
      rectZ(1.43, 2.61, 6.54, 7.78) // 壁爐煙罩領口
      rectZ(-1.65, 1.65, 7.40, 8.53) // 後圓窗窗邊座
      obbZ(LOFT_BED.x, LOFT_BED.z, LOFT_BED.yaw, .97, .62)
      obbZ(-2.42, 6.95, 2.09, .51, .27) // 左牆小書架
      postZ(NIGHTSTAND.x, NIGHTSTAND.z, .32) // 床頭小圓桌
      postZ(0.58, 8.02, .30) // 窗邊小盆栽
      postZ(2.45, 6.32, .28) // 東畫廊角落落地燈
    } else {
      obbZ(-1.54, 6.76, -1.76, .96, .49) // 一樓沙發
      postZ(-0.41, 6.74, .48) // 茶几
      postZ(-1.35, 4.05, .40) // 立扇
      postZ(-2.59, 5.85, .52) // 聖誕樹
    }
    const curHeight = Math.max(0, walk.feetY - (-1.73))
    if (curHeight < 2.93) for (const [px, pz] of posts) postZ(px, pz)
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
    if (onLoft) {
      rectX(1.43, 2.61, 6.54, 7.78)
      rectX(-1.65, 1.65, 7.40, 8.53)
      obbX(LOFT_BED.x, LOFT_BED.z, LOFT_BED.yaw, .97, .62)
      obbX(-2.42, 6.95, 2.09, .51, .27)
      postX(NIGHTSTAND.x, NIGHTSTAND.z, .32)
      postX(0.58, 8.02, .30)
      postX(2.45, 6.32, .28)
    } else {
      obbX(-1.54, 6.76, -1.76, .96, .49)
      postX(-0.41, 6.74, .48)
      postX(-1.35, 4.05, .40)
      postX(-2.59, 5.85, .52)
    }
    if (curHeight < 2.93) for (const [px, pz] of posts) postX(px, pz)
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
          injuries.value = Math.round((injuries.value + 1) * 4) / 4
          if (injuries.value >= maxHearts.value) {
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
        finishWalk('lost')
        return
      }
    }
  }

  const pace = Math.hypot(walk.vx, walk.vz)
  stride += pace * seconds * 1.9
  walk.bob = paused.value || walk.airborne ? 0 : Math.sin(stride) * Math.min(1, pace / 5) * .075
}
function triggerJump() {
  if (!scene || !exploring.value || locked.value) return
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
function bossStrike(killer?: { zh: string; en: string; skillZh?: string; skillEn?: string }) {
  defeatedBy.value = killer
    ? { zh: killer.zh, en: killer.en, skillZh: killer.skillZh, skillEn: killer.skillEn }
    : { zh: '黑魔法師', en: 'the Black Mage' }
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
  clearTimeout(walkTimer)
  drownProgress.value = 0
  walkState.value = 'ready'
  injuries.value = 0
  activeBoss.value = null
  bossIndex.value = -1
  bossWindup.value = 0
  currentSkill.value = null
  wading = false
  drag = null
  visit(destination.value)
}
function endWalk() {
  autoRun.value = false
  activeNpc.value = nearbyNpc.value = null
  closeTelescope()
  nearTelescope.value = false
  activeBoss.value = null
  bossIndex.value = -1
  bossWindup.value = 0
  currentSkill.value = null
  clearTimeout(walkTimer)
  drownProgress.value = 0
  walkState.value = 'ready'
  injuries.value = 0
  wading = false
  drag = null
  exploring.value = false
  visit(0)
}
function walking() { return exploring.value && (walk.airborne || walkState.value === 'drowning' || doorwayDirection.value !== 0 || climbing.value !== 0 || held.size > 0 || Math.hypot(walk.vx,walk.vz) > .02 || Math.abs(targetX - x) > .002 || Math.abs(targetY - y) > .002) }
function press(event: KeyboardEvent) {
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
  if (event.code === 'KeyF' && !event.repeat && nearbyNpc.value) return talk()
  if (event.code === 'KeyX' && !event.repeat && (activeBoss.value || nearbyMonster.value)) return huntNearby()
  if (event.code === 'KeyH' && !event.repeat && injuries.value > 0 && redPotions.value > 0) return drinkRedPotion()
  if (event.code === 'KeyR') resetLook()
  if (event.code === 'KeyQ' && !event.repeat) turnAround()
  if (event.code === 'KeyE' && !event.repeat) {
    if (isOpenWorld.value && nearTelescope.value) return openTelescope()
    if (nearbyDoor.value >= 0) return toggleDoor()
    if (isOpenWorld.value && walk.nearVillageDoor && available.value) {
      scene!.toggleNearbyVillageDoor(walk.x, walk.z, paused.value)
      if (paused.value) refresh()
      return
    }
    if (isOpenWorld.value && nearbyLadder.value) return grabNearbyLadder()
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
  if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'KeyW' || key === 'KeyS' || key === 'Numpad8' || key === 'Numpad2') climbing.value = 0
  const idle = paused.value && !walking()
  held.add(key)
  if (idle) refresh()
}
function setDpadKeys(next: Set<string>) {
  for (const key of dpadKeys) {
    if (!next.has(key)) {
      held.delete(key)
      dpadPressed[key] = false
    }
  }
  dpadKeys.clear()
  for (const key of next) {
    dpadKeys.add(key)
    dpadPressed[key] = true
    if (!held.has(key)) go(key)
  }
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
  if (held.has(key)) held.delete(key)
  else go(key)
}
function stop() {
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
function teleportHenesysStop(idx: number) {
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
  if (paused.value) refresh()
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
function visit(index: number) {
  if ((index === 4 || index === 6 || index === 7 || index === 8) && !available.value) return
  activeNpc.value = null
  closeTelescope()
  nearbyNpc.value = null
  clearTimeout(walkTimer)
  drownProgress.value = 0
  if (gameOver.value || walkState.value === 'drowning' || walkState.value === 'strike') {
    walkState.value = 'ready'
    injuries.value = 0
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
    teleportHenesysStop(1)
  } else if (index === 7) {
    const fmIdx = henesysStops.value.findIndex(s => s.key === 'freeMarket')
    teleportHenesysStop(fmIdx >= 0 ? fmIdx : 1)
  } else if (index === 8) {
    teleportHenesysStop(henesysStops.value.findIndex(s => s.key === 'bowmanSchool'))
  } else {
    enterPath(index === 1 ? 0 : 2)
    walk.feetY = walk.fallStartY = -1.73
    if (index !== 1) walk.height = -.8
  }
  refresh()
}

// Keep the target clock separate from simulation time. A late refresh must not
// shift every following frame, or 90/144 Hz displays lose whole refresh cycles.
let nextDraw = 0
function draw(now: number) {
  frame = 0
  const elapsed = now-last
  const interval = 1000 / FOREST_FPS
  if (!last || now + 0.5 >= nextDraw) {
    nextDraw = !last || now - nextDraw >= interval ? now + interval : nextDraw + interval
    const dt = last ? Math.min(80, elapsed) : 0
    if (dt && !paused.value) time += dt / 1000
    if (dt && exploring.value) {
      if (walkState.value === 'drowning') {
        const dur = motion.matches ? 0.5 : 1.25
        drownProgress.value = Math.min(1, drownProgress.value + (dt / 1000) / dur)
        if (drownProgress.value >= 1) finishWalk('drowned')
      } else if (!locked.value && !activeNpc.value) {
        // 加速跑上培訓中心的 12 階樓梯時，每步爬升須在 0.45 m 以內。
        const steps = walk.henesysRoom === 'bowmanSchool' ? Math.ceil(dt / 32) : 1
        for (let i = 0; i < steps; i++) step(dt / 1000 / steps)
        updateBossEncounter(dt / 1000)
        if (walk.path === null && walk.feetY > -3 && scene!.lethalAt(walk.z)) bossStrike()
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
    const mob = exploring.value && isOpenWorld.value && !locked.value && !activeNpc.value ? scene!.nearbyMonster(walk.x, walk.feetY, walk.z, mobAttackRange()) : null
    if (mob?.zh !== nearbyMonster.value?.zh || mob?.hp !== nearbyMonster.value?.hp || mob?.aggro !== nearbyMonster.value?.aggro || Boolean(mob) !== Boolean(nearbyMonster.value)) nearbyMonster.value = mob
    // 小怪貼身輕微碰撞受傷：開啟「🕊️ 略過怪」時可直接走路經過未激怒和平怪物不扣血；主動打到激怒追蹤中或切經典模式才會觸發輕傷（-0.25 ♥／超級綠水靈 -0.5 ♥）
    const mobHostile = !passThroughMobs.value || Boolean(mob?.aggro)
    if (mob && mobHostile && mob.dist < (mob.maxHp >= 300 ? 1.15 : 0.95) && !walk.airborne && exploring.value && !locked.value && !activeNpc.value) {
      const nowMs = performance.now()
      if (nowMs - lastTouchDmgMs >= 1800) {
        lastTouchDmgMs = nowMs
        if (equippedArmor.value === 'paladinPlate' && Math.random() < 0.5) {
          showToast(en.value ? `🛡️ BLOCK! Shrugged off ${mob.en}!` : `🛡️ BLOCK！聖騎士鎧甲格擋了 ${mob.zh} 的衝撞！`)
        } else {
          const baseMobDmg = mob.maxHp >= 300 ? 0.5 : 0.25
          const mobDmg = equippedArmor.value === 'paladinPlate' ? 0.25 : baseMobDmg
          injuries.value = Math.round((injuries.value + mobDmg) * 4) / 4
          if (injuries.value >= maxHearts.value) {
            bossStrike({ zh: mob.zh, en: mob.en, skillZh: '野蠻衝撞', skillEn: 'Body Slam' })
          } else {
            lightHurt.value = true
            walkState.value = 'hurt'
            clearTimeout(walkTimer)
            walkTimer = setTimeout(() => { if (walkState.value === 'hurt') walkState.value = 'ready' }, 450)
            const dmgText = formatHearts(mobDmg)
            showToast(en.value ? `💫 Grazed by ${mob.en} (-${dmgText} ♥)` : `💫 被 ${mob.zh} 輕輕碰傷（-${dmgText} ♥）`)
          }
        }
      }
    }
    last = now
    const follow = exploring.value ? (paused.value ? 1 : 1 - Math.exp(-dt / (drag ? 48 : turning ? 65 : 150))) : 1 - Math.pow(.91, dt * .03)
    x += (targetX - x) * follow
    y += (targetY-y)*follow
    const boss = scene!.draw(time,x,y,exploring.value,walk,weather.value,paused.value,backdrop.value,walkState.value === 'drowning' || walkState.value === 'drowned' ? drownProgress.value : 0, dt ? elapsed : 0)
    if (!available.value) {
      available.value = true
      emit('ready')
    }
    encounter.value = boss ? (en.value ? boss.en : boss.zh) : ''
  }
  if (!paused.value || walking()) frame = requestAnimationFrame(draw)
}
function isClockNight() {
  const now = new Date()
  const h = now.getHours() + now.getMinutes() / 60
  return h < 6 || h >= 18.5
}
function refresh() {
  if (document.hidden) stopThunder()
  cancelAnimationFrame(frame)
  frame = 0
  last = 0
  if (!scene || document.hidden) return
  const darkScene = weather.value === 'starry'
    || (weather.value === 'auto' ? isClockNight()
      : (isDark.value && weather.value !== 'sunny' && weather.value !== 'sunset' && weather.value !== 'clear'))
  scene.palette(darkScene)
  draw(performance.now())
}
function resize() {
  scene?.resize(innerWidth,innerHeight)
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
function startLook(event: PointerEvent) {
  // 另一手按著方向鍵時，拖曳的手指不是主要指標。
  if (activeNpc.value || drag || event.button !== 0) return
  stopLookBias = false
  viewer.value!.setPointerCapture(event.pointerId)
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
}
function move(event: PointerEvent) {
  if (exploring.value) {
    if (drag?.id !== event.pointerId) return
    const zoomScale = telescopeOpen.value ? (walk.telescopeFov || 34) / 65 : 1
    targetX += (event.clientX-drag.x)*Math.PI*2/innerWidth * zoomScale
    targetY = Math.max(-1.35,Math.min(1.35,targetY+(event.clientY-drag.y)*Math.PI/innerHeight * zoomScale))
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
function setMotion() { paused.value = motion.matches }

watch([weather, paused], stopThunder)
watch([paused,exploring,weather,backdrop], refresh)
watch(isDark, () => {
  if (['rain', 'snow', 'blizzard'].includes(weather.value)) refresh()
})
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
watch(() => route.path, () => viewer.value?.close())
// 部分頁面間是整頁重載，天氣存在分頁裡才能延續。
watch(weather, value => sessionStorage.setItem('hb-forest-weather',value))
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
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  setMotion()
  const savedWeather = sessionStorage.getItem('hb-forest-weather')
  weather.value = savedWeather === 'sunny' || savedWeather === 'sunset' || savedWeather === 'starry' || savedWeather === 'clear' || savedWeather === 'rain' || savedWeather === 'snow' || savedWeather === 'blizzard' ? savedWeather : 'auto' // 預設自動天氣；舊/壞值一律回 auto
  if (inHenesysMusic.value) announceHenesys(true)
  watch(inHenesysMusic, announceHenesys)
  const surface = canvas.value!
  const { buildForest } = await import('./components/forestScene')
  if (!surface.isConnected) return
  context = surface.getContext('webgl2', { antialias: true, alpha: false })
  if (!context) return emit('unavailable')
  // Texture completions can arrive in bursts. The running loop will pick them
  // up automatically. A paused view needs at most one outstanding redraw.
  scene = buildForest(surface, context, () => {
    if (!scene || frame || document.hidden) return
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
  resize()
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
    @pointerdown.self="startLook" @lostpointercapture.self="drag = null" @dblclick.self="resetLook"
    @wheel="onScopeWheel"
    @cancel="dismissNpc" @close="endWalk">
    <div v-if="locked" class="forest-fall" :class="{ ended: gameOver }" role="status">
      <div v-if="walkState === 'strike'" class="forest-strike">
        <i v-for="n in 3" :key="n"></i>
        <b>{{ en ? 'Dark magic' : '黑暗魔法' }}</b>
      </div>
      <div v-if="walkState === 'drowning'" class="forest-drown" :style="{ '--drown': drownProgress }">
        <i v-for="n in 8" :key="n"></i>
        <b>{{ en ? 'Sinking into the river...' : '掉入河中...' }}</b>
      </div>
      <template v-if="gameOver">
        <strong>GAME OVER</strong>
        <span>{{ walkState === 'defeated'
          ? (en ? `Defeated by ${defeatedBy.en}${defeatedBy.skillEn ? `’s ${defeatedBy.skillEn}` : ''}` : `被 ${defeatedBy.zh}${defeatedBy.skillZh ? ` 的【${defeatedBy.skillZh}】` : ''}擊殺`)
          : walkState === 'drowned' ? (en ? 'Drowned in the river' : '掉入河流溺水')
          : walkState === 'lost' ? (en ? 'Fell into the valley' : '墜入谷底')
          : (en ? 'Fatal hard landing' : '從高處重摔身亡') }}</span>
        <div class="forest-fall-actions">
          <button @click="retryWalk">{{ en ? 'Retry' : '重新出發' }}</button>
          <button @click="viewer?.close()">{{ en ? 'Exit walk' : '結束漫遊' }}</button>
        </div>
      </template>
    </div>
    <div v-else-if="exploring && !activeNpc && !telescopeOpen" class="forest-hearts" role="status">
      <span class="forest-hearts-full" aria-hidden="true">
        <i v-for="n in maxHearts" :key="n" class="forest-heart">
          <Heart :size="17" fill="none" />
          <Heart v-if="heartFillPct(n) > 0" class="forest-heart-fill" :size="17" fill="currentColor" :style="{ clipPath: `inset(0 ${100 - heartFillPct(n)}% 0 0)` }" />
        </i>
      </span>
      <span class="forest-hearts-compact">
        <Heart :size="14" fill="currentColor" aria-hidden="true" />{{ `${formatHearts(currentHearts)}/${maxHearts}` }}
      </span>
      <span v-if="injuries > 0" class="forest-hearts-count">{{ `${formatHearts(currentHearts)}/${maxHearts}` }}</span>
      <button v-if="injuries > 0 && redPotions > 0" class="forest-pot-btn" :aria-label="en ? `Drink red potion (${redPotions})` : `喝紅水（剩 ${redPotions} 瓶）`" @pointerdown.stop @click="drinkRedPotion">
        <span class="forest-pot-full">{{ en ? '🧪 Heal' : '🧪 喝紅水' }}<span class="forest-key"> · H</span> ({{ redPotions }})</span>
        <span class="forest-pot-compact" aria-hidden="true">🧪{{ redPotions }}</span>
      </button>
      <button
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
    <div v-if="activeBoss && !locked && !activeNpc" class="forest-boss-hud" :class="{ danger: bossWindup > 0, phase2: bossPhase2 }" role="status">
      <div class="forest-boss-head">
        <strong>🔥 {{ en ? activeBoss.en : activeBoss.zh }}<em v-if="bossPhase2"> {{ en ? '· ENRAGED' : '· 狂暴' }}</em></strong>
        <span>DEF {{ activeBoss.def }} · HP {{ bossHp.toLocaleString() }} / {{ bossMaxHp.toLocaleString() }}</span>
      </div>
      <div class="forest-boss-bar"><i :style="{ width: `${Math.max(0, (bossHp / Math.max(1, bossMaxHp)) * 100)}%` }"></i></div>
      <p v-if="bossWindup > 0 && currentSkill" class="forest-boss-warn">
        ⚠️ 【{{ en ? currentSkill.en : currentSkill.zh }}】{{ skillHintText(currentSkill) }}（{{ bossWindup.toFixed(1) }}s）
      </p>
    </div>
    <div v-if="telescopeOpen" class="forest-scope-overlay" aria-hidden="true">
      <div class="forest-scope-ring"></div>
      <div class="forest-scope-cross"></div>
    </div>
    <div v-if="telescopeOpen" class="forest-scope-hud" role="region" :aria-label="en ? 'Library Telescope' : '圖書館天文望遠鏡'" @pointerdown.stop @click.stop>
      <div class="forest-scope-row">
        <span class="forest-scope-readout">🔭 {{ compassDir(scopeAzimuth) }} {{ scopeAzimuth }}° · {{ scopeElevation >= 0 ? `+${scopeElevation}°` : `${scopeElevation}°` }}</span>
        <div class="forest-scope-zooms">
          <button v-for="(z, zi) in SCOPE_ZOOMS" :key="z.label" :class="{ active: scopeZoomIdx === zi }" @click="setScopeZoom(zi)">{{ z.label }}</button>
        </div>
        <button class="forest-scope-exit" @click="closeTelescope">{{ en ? 'Exit' : '退出望遠鏡' }}<span class="forest-key">· E</span></button>
      </div>
      <div class="forest-scope-targets">
        <button v-for="t in SCOPE_TARGETS" :key="t.zh" @click="aimTelescopeAt(t.pos, t.zoom)">{{ en ? t.en : t.zh }}</button>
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
            <div v-for="item in WEAPON_SHOP_ITEMS" :key="item.id" class="forest-shop-row">
              <span><strong>{{ item.icon }} {{ en ? item.en : item.zh }}</strong><small>{{ en ? item.descEn : item.descZh }}</small></span>
              <button @click="buyOrEquipGear(item)">
                <template v-if="equippedWeapon === item.id || equippedArmor === item.id">{{ en ? 'Equipped ✓' : '裝備中 ✓' }}</template>
                <template v-else-if="ownedGear.includes(item.id)">{{ en ? 'Equip' : '裝備' }}</template>
                <template v-else>💰 {{ item.price.toLocaleString() }}</template>
              </button>
            </div>
          </div>
          <button @click="shopMode = 'none'">{{ en ? '← Back' : '← 返回對話' }}</button>
        </template>
        <template v-else-if="shopMode === 'potion'">
          <div class="forest-shop-list">
            <div v-for="item in POTION_SHOP_ITEMS" :key="item.id" class="forest-shop-row">
              <span><strong>{{ item.icon }} {{ en ? item.en : item.zh }}</strong><small>{{ en ? item.descEn : item.descZh }}</small></span>
              <button @click="buyPotion(item)">
                <template v-if="item.id === 'heartContainer' && shopHeartsBought >= 2">{{ en ? 'Sold Out ✓' : '已購滿 ✓' }}</template>
                <template v-else>💰 {{ item.price.toLocaleString() }}</template>
              </button>
            </div>
          </div>
          <button @click="shopMode = 'none'">{{ en ? '← Back' : '← 返回對話' }}</button>
        </template>
        <template v-else-if="portalOpen">
          <button v-for="(place,i) in portals" :key="place[0]" @click="travel(i)">{{ place[en ? 1 : 0] }}</button>
        </template>
        <template v-else>
          <button v-for="topic in dialogues[activeNpc.kind].topics" :key="topic[0][0]" @click="chooseTopic(topic)">{{ topic[0][en ? 1 : 0] }}</button>
        </template>
        <button @click="activeNpc = null; shopMode = 'none'">{{ en ? 'Leave' : '離開' }}<span class="forest-key"> · Esc</span></button>
      </div>
    </section>
    <div :inert="locked || !!activeNpc" :style="{ display: locked || activeNpc ? 'none' : 'contents' }">
    <div ref="viewTools" class="forest-controls forest-view-tools">
      <button :aria-label="en ? 'Reset view' : '視角回正'" title="R" @click="resetLook"><Compass :size="18" /><span class="forest-mobile">{{ en ? 'Reset' : '回正' }}</span></button>
      <button class="forest-mobile" aria-keyshortcuts="Q" @click="turnAround"><RotateCcw :size="17" />{{ en ? 'Turn back' : '回頭' }}</button>
      <span class="forest-wallet-pill" :title="en ? 'Mesos & Equipped Gear (Press X near monsters to hunt!)' : '楓幣與裝備（走近怪物按 X 可打怪賺楓幣！）'">💰 {{ mesos.toLocaleString() }}<template v-if="weaponBadge || armorBadge"> {{ weaponBadge }}{{ armorBadge }}</template></span>
    </div>
    <div v-if="hasRouteBar" class="forest-controls forest-routes" :class="{ 'is-henesys-bar': walk.path === 'henesys' && walk.room < 0 }">
      <template v-if="walk.path === null">
        <span v-if="walk.henesysRoom" class="forest-route-label">{{ en ? walk.henesysRoomLabelEn : walk.henesysRoomLabel }}</span>
        <template v-if="junction === 'porch'">
          <button @click="teleportHenesysStop(1)">← {{ en ? 'Clock · Park' : '菇菇鐘・公園' }}</button>
          <button @click="teleportHenesysStop(8)">{{ en ? 'Weapon Shop' : '武器商店' }} →</button>
        </template>
        <template v-else-if="junction === 'bridge'">
          <span class="forest-route-label">{{ walk.x > .95 ? (en ? '→ Keep going · E' : '→ 續走上梯 · E')
            : nearLeftDeckEntry ? (en ? '← Left ladder · Right deck →' : '← 左繩梯 · 右支平台 →')
            : walk.z <= -9.76 && walk.z >= -11.8 ? (en ? 'Right to side deck → · E' : '往右走上支平台 → · E')
            : (en ? 'Side deck ahead →' : '前方右轉支平台 →') }}</span>
          <button v-if="nearLeftDeckEntry" class="forest-climb-cta" @click="enterLeftLadder">{{ en ? '← Left ladder' : '← 攀左繩梯' }}</button>
          <button @click="enterPath('bridge')">{{ en ? 'Rope ladder' : '攀繩梯' }}</button>
        </template>
        <template v-else-if="junction === 'village'">
          <span v-if="!choosing" class="forest-route-label">← {{ en ? 'Left house' : '左樹屋' }} · {{ en ? 'Right house' : '右樹屋' }} →</span>
          <button :aria-expanded="choosing" @click="choosing = !choosing">{{ en ? 'Climb a treehouse' : '爬樹屋梯' }} {{ choosing ? '−' : '+' }}</button>
          <button v-for="(ladder,i) in choosing ? ladders : []" :key="ladder.zh" @click="enterPath(i)">{{ en ? ladder.en : ladder.zh }}</button>
        </template>
      </template>
      <template v-else>
        <span v-if="walk.room >= 0" class="forest-route-label">{{ en ? 'Treehouse' : '樹屋內' }}</span>
        <template v-else-if="walk.path === 'henesys'">
          <button class="forest-stop-nav" :aria-label="en ? 'Previous stop' : '上一站'" @click="stepHenesys(-1)">←<span class="forest-stop-nav-text"> {{ en ? 'Prev' : '上一站' }}</span></button>
          <span class="forest-stop-name">{{ walk.henesysRoom ? (en ? walk.henesysRoomLabelEn : walk.henesysRoomLabel) : currentHenesysStop ? (en ? currentHenesysStop.en : currentHenesysStop.zh) : (en ? 'Henesys' : '弓箭手村') }}</span>
          <button class="forest-stop-nav" :aria-label="en ? 'Next stop' : '下一站'" @click="stepHenesys(1)"><span class="forest-stop-nav-text">{{ en ? 'Next' : '下一站' }} </span>→</button>
        </template>
        <template v-else-if="walk.path === 'westLink'">
          <span class="forest-route-label">{{ en ? 'Village steps' : '弓箭手村木階' }}</span>
          <button v-if="nearLeftLadder" class="forest-climb-cta" @click="climb(1)">{{ en ? '↑ Left ladder' : '↑ 左樹屋梯' }}</button>
        </template>
        <span v-else-if="walk.path === 'eastLink'" class="forest-route-label">{{ en ? 'Weapon shop stairs' : '武器店木階' }}</span>
        <template v-else-if="walk.path === 'shortBridge' || walk.path === 'ropeBridge'">
          <span class="forest-route-label">{{ walk.path === 'shortBridge' ? (en ? 'Short ladder stairs' : '右短梯灰石階') : (en ? 'Rope ladder stairs' : '長繩梯灰石階') }}</span>
        </template>
        <template v-else-if="level === 'upper' && nearBridgeLeft">
          <span class="forest-route-label">{{ en ? 'Canopy left' : '橫橋左端' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Left ladder' : '↓ 爬下左繩梯' }}</button>
        </template>
        <template v-else-if="level === 'upper' && nearBridgeRight">
          <span class="forest-route-label">{{ en ? 'Canopy' : '橫橋' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Climb to trail' : '↓ 爬回主路' }}</button>
        </template>
        <template v-else-if="level === 'lower' && nearBridgeLeft">
          <span class="forest-route-label">{{ en ? 'Lower left' : '下層左端' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Canopy' : '↑ 爬上橫橋' }}</button>
        </template>
        <template v-else-if="level === 'lower' && nearBridgeRight">
          <span class="forest-route-label">{{ en ? 'Lower deck' : '下層棧道' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Climb to trail' : '↑ 爬回主路' }}</button>
        </template>
        <span v-else-if="level" class="forest-route-label">{{ level === 'upper' ? (en ? 'Canopy · Look & walk' : '橫橋 · 轉向後前進') : (en ? 'Lower deck · Look & walk' : '下層棧道 · 轉向後前進') }}</span>
        <template v-else-if="walk.path === 'bridge' && !walk.height && !walk.across">
          <span class="forest-route-label">{{ en ? 'Rope ladder' : '林間繩梯' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Canopy' : '↑ 橫橋' }}</button>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Lower' : '↓ 下層' }}</button>
        </template>
        <template v-else-if="atLeftDeck">
          <span class="forest-route-label">{{ en ? 'Left ladder · Trail' : '左繩梯 · 橋面' }}</span>
          <button class="forest-climb-cta" @click="exitLadderToOpenWorld">{{ en ? '→ Step to trail' : '→ 下到橋面' }}</button>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Canopy' : '↑ 橫橋' }}</button>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Lower' : '↓ 下層' }}</button>
        </template>
        <span v-else-if="walk.path === 'bridge' && nearBridgeLeft" class="forest-route-label">{{ en ? 'Left rope ladder · Canopy / lower' : '左繩梯 · 往橫橋或下層' }}</span>
        <span v-else-if="walk.path === 'bridge'" class="forest-route-label">{{ en ? 'Rope ladder · Canopy / lower' : '林間繩梯 · 往橫橋或下層' }}</span>
        <template v-else-if="walk.path === 4 && walk.height === 1">
          <span class="forest-route-label">{{ en ? 'Canopy logs' : '高空圓木道' }}</span>
          <button class="forest-jump" aria-keyshortcuts="Space" @click="triggerJump">{{ en ? 'Jump ↓' : '往下跳 ↓' }}</button>
          <button v-if="nearHighLogLadder" class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Descend' : '↓ 爬下' }}</button>
        </template>
        <template v-else-if="walk.path === 4 && !walk.height">
          <span class="forest-route-label">{{ en ? 'Canopy log ladder' : '高空圓木梯' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Climb up' : '↑ 爬上圓木道' }}</button>
        </template>
        <span v-else-if="walk.path === 0 && walk.height === 1 && walk.across > 0" class="forest-route-label">{{ en ? 'Upper-left balcony · Toward log ladder' : '左上陽台 · 往高空圓木梯' }}</span>
        <template v-else-if="walk.path === 0 && walk.height === 1">
          <span class="forest-route-label">{{ en ? 'Left balcony' : '左樹屋陽台' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Descend' : '↓ 爬下左梯' }}</button>
        </template>
        <template v-else-if="walk.path === 0 && walk.height < 0 && Math.abs(walk.across - LEFT_FORK) < .09">
          <button class="forest-climb-cta" @click="enterConnector('westLink', 0)">{{ en ? '← Henesys' : '← 弓箭手村' }}</button>
          <span class="forest-route-label">{{ en ? 'Garnet path' : '石榴紅樹屋步道' }}</span>
          <button v-if="nearLeftLadder" @click="climb(1)">{{ en ? '↑ Left ladder' : '↑ 左樹屋梯' }}</button>
        </template>
        <template v-else-if="nearLeftLadder">
          <span class="forest-route-label">{{ en ? 'Left bridge' : '左橋頭' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Left ladder' : '↑ 左樹屋梯' }}</button>
        </template>
        <span v-else-if="walk.path === 0 && walk.height < 0" class="forest-route-label">{{ walk.across >= .99 ? (en ? 'Garnet balcony' : '石榴紅樹屋陽台') : (en ? 'Garnet path' : '石榴紅樹屋步道') }}</span>
        <template v-else-if="walk.path === 3 && walk.height === 1">
          <span class="forest-route-label">{{ en ? 'Rope ladder top' : '長繩梯頂' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Descend' : '↓ 爬下' }}</button>
        </template>
        <span v-else-if="walk.path === 2 && walk.across > 0" class="forest-route-label">{{ en ? 'Upper-right balcony · Between ladders' : '右上陽台 · 連通兩梯' }}</span>
        <template v-else-if="walk.path === 2 && walk.height === 1">
          <span class="forest-route-label">{{ en ? 'Sky ladder top' : '空中木梯頂' }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Descend' : '↓ 爬下' }}</button>
        </template>
        <template v-else-if="nearShortLadder">
          <button class="forest-climb-cta" @click="enterConnector('eastLink', 0)">{{ en ? 'Henesys' : '往弓箭手村' }}</button>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Sky ladder' : '↑ 空中木梯' }}</button>
          <button class="forest-climb-cta" :aria-pressed="climbing === -1" @click="climb(-1)">{{ en ? '↓ Short ladder' : '↓ 右短梯' }}</button>
        </template>
        <template v-else-if="walk.path === 2 && walk.height < 0">
          <span class="forest-route-label">{{ en ? 'Sky ladder path' : '空中木梯步道' }}</span>
          <button v-if="walk.height > -.1" @click="enterConnector('eastLink', 0)">{{ en ? 'Henesys' : '往弓箭手村' }}</button>
        </template>
        <template v-else-if="(walk.path === 1 || walk.path === 3) && !walk.height">
          <span class="forest-route-label">{{ en ? ladders[walk.path].en : ladders[walk.path].zh }}</span>
          <button class="forest-climb-cta" :aria-pressed="climbing === 1" @click="climb(1)">{{ en ? '↑ Balcony' : '↑ 爬上陽台' }}</button>
          <button class="forest-climb-cta" @click="enterConnector(walk.path === 1 ? 'shortBridge' : 'ropeBridge', 0)">{{ en ? '→ Henesys bridge' : '→ 弓箭手村石橋' }}</button>
        </template>
        <span v-else-if="walk.path === 1 || walk.path === 3" class="forest-route-label">{{ en ? `${ladders[walk.path].en} · Climbing` : `${ladders[walk.path].zh} · 攀爬中` }}</span>
        <span v-else class="forest-route-label">{{ typeof walk.path === 'number' && ladders[walk.path] ? (en ? `${ladders[walk.path].en} · Climbing` : `${ladders[walk.path].zh} · 攀爬中`) : (en ? 'Climbing ladder' : '攀爬梯子') }}</span>
        <button v-if="!atLeftDeck" class="forest-stop-exit" :aria-label="walk.path === 'henesys' ? (en ? 'Back to porch' : '回門廊') : (en ? 'Step off' : '自由漫步')" @click="walk.path === 'henesys' ? enterPath(null) : exitLadderToOpenWorld()">
          <span class="forest-stop-exit-full">{{ walk.path === 'henesys' ? (en ? 'Back to porch' : '回門廊') : (en ? 'Step off · E' : '自由漫步 · E') }}</span>
          <span class="forest-stop-exit-compact" aria-hidden="true">{{ walk.path === 'henesys' ? (en ? 'Porch' : '門廊') : (en ? 'Exit' : '下梯') }}</span>
        </button>
      </template>
    </div>
    <div v-if="hasActionBar" class="forest-controls forest-actions" role="group" :aria-label="en ? 'Nearby actions' : '附近互動'">
      <button v-if="nearTelescope" class="forest-scope-btn" aria-keyshortcuts="E" @click="toggleTelescope">{{ en ? '🔭 Telescope' : '🔭 觀測望遠鏡' }}<span class="forest-key"> · E</span></button>
      <button v-if="nearbyNpc" class="forest-talk" aria-keyshortcuts="F" @click="talk">{{ en ? `Talk · ${nearbyNpc.nameEn}` : `交談 · ${nearbyNpc.nameZh}` }}<span class="forest-key"> · F</span></button>
      <button v-if="activeBoss" class="forest-hunt" aria-keyshortcuts="X" @click="strikeActiveBoss">{{ en ? `⚔️ Attack ${activeBoss.en}` : `⚔️ 決戰 ${activeBoss.zh}` }}<span class="forest-key"> · X</span></button>
      <button v-else-if="nearbyMonster" class="forest-hunt" aria-keyshortcuts="X" @click="huntNearby">{{ nearbyMonster.aggro ? (en ? `🔥 ${nearbyMonster.en} (${nearbyMonster.hp}/${nearbyMonster.maxHp})` : `🔥 反擊 ${nearbyMonster.zh} (${nearbyMonster.hp}/${nearbyMonster.maxHp})`) : (en ? `⚔️ ${nearbyMonster.en} (${nearbyMonster.hp}/${nearbyMonster.maxHp})` : `⚔️ 攻擊 ${nearbyMonster.zh} (${nearbyMonster.hp}/${nearbyMonster.maxHp})`) }}<span class="forest-key"> · X</span></button>
      <button v-if="nearbyDoor >= 0" class="forest-climb-cta" aria-keyshortcuts="E" @click="toggleDoor">
        {{ walk.room >= 0 ? (en ? 'Exit room' : '走出樹屋') : (en ? 'Open door' : '開門進屋') }}<span class="forest-key"> · E</span>
      </button>
      <button v-if="walk.nearVillageDoor" class="forest-climb-cta" aria-keyshortcuts="E" @click="toggleVillageDoor">
        {{ en ? `Door (${walk.nearVillageDoorLabelEn})` : `開關${walk.nearVillageDoorLabel}` }}<span class="forest-key"> · E</span>
      </button>
      <button v-if="walk.path === null && nearbyLadder" class="forest-climb-cta" aria-keyshortcuts="E" @click="grabNearbyLadder">
        {{ en ? `Climb ${nearbyLadder.en}` : `攀爬${nearbyLadder.zh}` }}<span class="forest-key"> · E</span>
      </button>
      <template v-if="walk.path === 'henesys'">
        <button v-if="walk.nearestConnector === 'westLink'" class="forest-climb-cta" @click="enterConnector('westLink', 1)">{{ en ? 'Left treehouse' : '往左樹屋' }}</button>
        <button v-else-if="walk.nearestConnector === 'eastLink'" class="forest-climb-cta" @click="enterConnector('eastLink', 1)">{{ en ? 'Right treehouse' : '往右樹屋' }}</button>
        <button v-else-if="walk.nearestConnector === 'shortBridge'" class="forest-climb-cta" @click="enterConnector('shortBridge', 1)">{{ en ? '← Short ladder' : '← 下往右短梯' }}</button>
        <button v-else-if="walk.nearestConnector === 'ropeBridge'" class="forest-climb-cta" @click="enterConnector('ropeBridge', 1)">{{ en ? '← Rope ladder' : '← 下往長繩梯' }}</button>
      </template>
    </div>
    <p v-if="encounter" class="forest-guardian" role="status">
      <span>WARNING · BOSS</span>{{ encounter }}
    </p>
    <div class="forest-controls places">
      <button v-for="(place,i) in (en ? ['My cabin','Ladders','Bridge','Village','Henesys','Loft','Magic Library','Free Market','Bowman School'] : ['我的小屋','林間木梯','林間吊橋','樹屋村落','弓箭手村','二樓臥室','魔法圖書館','自由市場','弓箭手培訓中心'])" :key="place" :aria-pressed="destination === i" @click="visit(i)">{{ place }}</button>
      <button :aria-label="en ? 'Close' : '返回頁面'" @click="viewer?.close()"><X :size="18" /></button>
    </div>
    <p class="forest-hint keyboard">{{ walk.room >= 0
      ? (en ? 'A/D or ←/→ to turn · Face the door and press W/↑ or E to leave' : 'A/D 或 ←/→ 轉向 · 面向門按 W/↑ 或按 E 出屋')
      : walk.path === 4 && walk.height === 1
      ? (en ? 'A/D or ←/→ to turn · W/↑ over the edge or Space to jump · Two hits end the walk' : 'A/D 或 ←/→ 轉向 · 朝邊緣按 W/↑ 或空白鍵跳下 · 摔傷兩次會死亡')
      : atLadder || facingLadder
      ? (en ? 'W/S or ↑/↓ to walk or climb · A/D or ←/→ to turn · Page Up/Down to auto-climb' : 'W/S 或 ↑/↓ 走路、爬梯 · A/D 或 ←/→ 轉向 · Page Up/Down 自動爬梯')
      : (en ? 'W/S or ↑/↓ to walk · A/D or ←/→ to turn · Space to jump · Q turn around · R reset' : 'W/S 或 ↑/↓ 前後走 · A/D 或 ←/→ 轉向 · Space 跳躍 · Q 回頭 · R 回正') }}</p>
    <p class="forest-hint touch">{{ walk.room >= 0
      ? (en ? 'Drag to look · Tap Exit room below' : '拖曳環視 · 點下方走出樹屋')
      : atLadder || facingLadder
      ? (en ? 'Hold ↑/↓ on D-pad to climb · ←/→ to turn' : '按住十字鍵 ↑/↓ 爬梯 · ←/→ 轉向')
      : (en ? 'Hold D-pad to walk · Drag view to look' : '按住十字鍵移動並可滑動轉向 · 拖曳畫面環視') }}</p>
    <div v-if="atLadder" class="forest-controls forest-climb">
      <button :disabled="!canClimbUp" :aria-pressed="climbing === 1" aria-keyshortcuts="PageUp" title="Page Up" @click="climb(1)">
        <ArrowUp :size="17" />{{ en ? 'Climb up' : '爬上' }}
      </button>
      <button :disabled="!canClimbDown" :aria-pressed="climbing === -1" aria-keyshortcuts="PageDown" title="Page Down" @click="climb(-1)">
        <ArrowDown :size="17" />{{ en ? 'Climb down' : '爬下' }}
      </button>
    </div>
    <div ref="dpadRef" class="forest-dpad" role="group" :aria-label="en ? 'Directional pad' : '十字方向鍵'"
      @pointerdown="onDpadDown"
      @pointermove="onDpadMove"
      @pointerup="onDpadUp"
      @pointercancel="onDpadUp"
      @lostpointercapture="clearDpad($event.pointerId)"
      @contextmenu.prevent>
      <span class="forest-dpad-center" aria-hidden="true"></span>
      <button v-for="[key,icon,zh,label] in arrows" :key="key" type="button"
        class="forest-dpad-key"
        :class="[`is-${key}`, { 'is-pressed': dpadPressed[key] }]"
        :aria-label="en ? label : zh"
        :aria-pressed="dpadPressed[key]"
        @click="onDpadKeyClick(key, $event)"
        @contextmenu.prevent>
        <component :is="icon" :size="22" aria-hidden="true" />
      </button>
    </div>
    <div v-if="!telescopeOpen" class="forest-controls forest-pad-actions" role="group" :aria-label="en ? 'Actions' : '動作控制'">
      <button type="button" class="forest-pad-run" :aria-pressed="autoRun" aria-keyshortcuts="Shift" @click="autoRun = !autoRun">
        <Footprints :size="18" aria-hidden="true" />
        <span>{{ en ? 'Run' : '跑步' }}</span>
      </button>
      <button type="button" class="forest-pad-jump" aria-keyshortcuts="Space"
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
    <button type="button" data-no-glass class="forest-enter" :aria-label="walkLabel" @click="x = y = targetX = targetY = 0; exploring = true; if (henesys) visit(4); viewer?.showModal()"><Maximize2 :size="15" />{{ walkLabel }}</button>
    <button type="button" data-no-glass class="forest-toggle" :aria-expanded="toolbarOpen"
      :aria-label="toolbarLabel" :title="toolbarLabel" @click="toolbarOpen = !toolbarOpen">
      <ChevronRight :size="16" aria-hidden="true" />
    </button>
    <button v-if="toolbarOpen" type="button" data-no-glass :aria-label="backdrop === 'henesys' ? (en ? 'Switch backdrop to Ellinia' : '目前：弓箭手村，點擊切換為魔法森林') : (en ? 'Switch backdrop to Henesys' : '目前：魔法森林，點擊切換為弓箭手村')"
      :title="backdrop === 'henesys' ? (en ? 'Current: Henesys · Switch to Ellinia' : '目前：弓箭手村 · 點擊切至魔法森林') : (en ? 'Current: Ellinia · Switch to Henesys' : '目前：魔法森林 · 點擊切至弓箭手村')"
      @click="selectBackgroundTheme(henesys ? 'mapleforest' : 'henesys')"><ArrowLeftRight :size="15" />{{ backdrop === 'henesys' ? (en ? 'To Ellinia' : '切至魔法森林') : (en ? 'To Henesys' : '切至弓箭手村') }}</button>
    <Teleport :to="viewTools!" :disabled="!exploring">
      <span v-if="qualityNotice" class="forest-quality-notice" role="status">
        <span class="forest-quality-full">{{ qualityNotice }}</span>
        <span class="forest-quality-short" aria-hidden="true">{{ en ? 'Effects reduced' : '特效已調低' }}</span>
      </span>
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
.forest-view-tools .forest-quality-notice { left: 0; right: auto }
@media (max-width: 1199px) {
  .global-forest .forest-quality-notice,
  body:has([data-maple-result="true"]) .forest-toolbar .forest-quality-notice {
    left: calc(100% + 6px); right: auto; top: auto; bottom: 46px;
  }
}
@media (max-width: 800px), (max-height: 500px), (pointer: coarse) {
  .forest-quality-short { display: inline }
  .forest-quality-full { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden }
  .forest-view-tools .forest-quality-notice {
    position: fixed;
    top: 45%;
    left: max(6px, env(safe-area-inset-left));
  }
}
.forest-viewer .forest-controls .forest-talk { background: #ffcf72; color: #452600; font-weight: 750 }
.forest-viewer .forest-controls .forest-hunt { background: #ff7e67; color: #fff; font-weight: 750 }
.forest-wallet-pill { display: inline-flex; align-items: center; gap: 4px; padding: 0 10px; font-size: 13px; font-weight: 700; color: #6c4300; white-space: nowrap }
.forest-pot-btn { margin-left: 6px; padding: 2px 9px; border-radius: 999px; background: #ff6b6b; color: #fff; font-size: 12px; font-weight: 700; cursor: pointer }
.forest-pass-btn { margin-left: 4px; padding: 2px 9px; border-radius: 999px; border: 1px solid #ffb07288; background: #5a2b1de0; color: #ffd9b8; font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap }
.forest-pass-btn.active { border-color: #7ee3a899; background: #1e4d3ce0; color: #c9ffe0 }
.forest-scope-btn { background: linear-gradient(135deg, #2b4c7e, #1b3158) !important; color: #ffe7a8 !important; border: 1px solid #ffd57a99 !important; font-weight: 700 !important }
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
.forest-toast { position: fixed; top: 68px; left: 50%; transform: translateX(-50%); z-index: 40; padding: 8px 18px; border-radius: 999px; border: 1.5px solid #ffd97d; background: #1c2c44eb; color: #ffebaa; font-weight: 700; font-size: 14px; box-shadow: 0 8px 24px #08152266; pointer-events: none; white-space: nowrap }
.forest-chat-wallet { display: flex; flex-wrap: wrap; gap: 10px; margin: 0 0 8px; font-size: 13px; font-weight: 700; color: #ffd97d }
.forest-shop-list { display: grid; gap: 6px; margin: 0 0 10px }
.forest-shop-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 11px; border-radius: 12px; background: #ffffff14; border: 1px solid #f8d79944 }
.forest-shop-row strong { display: block; font-size: 14px; color: #fff4d2 }
.forest-shop-row small { display: block; font-size: 12px; color: #cfe2f5 }
.forest-shop-row button, .forest-shop-row button:last-child { flex-shrink: 0; margin: 0; background: #ffd475; color: #402713 }
.forest-boss-hud { position: fixed; top: 68px; left: 50%; transform: translateX(-50%); z-index: 35; width: min(460px, 88vw); padding: 10px 16px; border-radius: 16px; border: 1.5px solid #ff8c7a; background: linear-gradient(135deg, #250b16e8, #141932e8); color: #fff; box-shadow: 0 10px 30px #00000080; pointer-events: none }
.forest-boss-hud.danger { border-color: #ffdf5d; box-shadow: 0 0 28px #ff334499 }
.forest-boss-hud.phase2 .forest-boss-bar i { background: linear-gradient(90deg, #ff1133, #ff44aa) }
.forest-boss-head em { font-style: normal; color: #ff6b8b; font-size: 12px }
.forest-boss-head { display: flex; justify-content: space-between; align-items: baseline; font-size: 14px; margin-bottom: 6px; color: #ffe3b8 }
.forest-boss-bar { height: 11px; border-radius: 999px; background: #ffffff22; overflow: hidden }
.forest-boss-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #ff3355, #ff9944); transition: width .16s ease-out }
.forest-boss-warn { margin: 7px 0 0; font-size: 13px; font-weight: 800; color: #ffe96b; text-align: center }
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
.forest-fall-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center }
@media (prefers-reduced-motion: reduce) {
  .forest-strike, .forest-strike i, .forest-drown i { animation: none }
  .forest-strike i, .forest-drown i { display: none }
}
.forest-fall, .forest-impact {
  position: fixed; inset: 0; z-index: 55; display: grid; place-items: center;
  align-content: center; gap: 14px; color: #fff4d5;
}
.forest-fall.ended { background: #140d1cd9; backdrop-filter: blur(6px); cursor: default }
.forest-fall strong { font: 1000 clamp(36px, 8vw, 92px)/1.1 system-ui; letter-spacing: .045em; text-shadow: 0 4px #a33533, 0 8px #481827 }
.forest-fall button { color: inherit; padding: 8px 22px; border: 1px solid #ffe6a58c; border-radius: 24px; cursor: pointer }
.forest-hearts {
  position: fixed;
  top: calc(max(12px, env(safe-area-inset-top)) + 48px);
  left: max(12px, env(safe-area-inset-left));
  max-width: min(360px, 84vw);
  z-index: 32; display: flex; flex-wrap: wrap; gap: 5px; align-items: center; padding: 6px 11px;
  color: #ff6b6b; background: #1d1a2bd9; border: 1px solid #ffffff26; border-radius: 18px;
  -webkit-backdrop-filter: blur(var(--hb-result-blur, 4px)) saturate(var(--hb-result-saturate, 160%));
  backdrop-filter: blur(var(--hb-result-blur, 4px)) saturate(var(--hb-result-saturate, 160%)) var(--lg-filter, );
  box-shadow: 0 6px 18px #08152248; pointer-events: auto;
}
.forest-hearts span { color: #fff4d5; font-size: 13px }
.forest-hearts-full { display: inline-flex; align-items: center; gap: 5px }
.forest-hearts-compact, .forest-pot-compact, .forest-pass-compact, .forest-stop-exit-compact { display: none }
.forest-heart { position: relative; display: inline-flex; width: 17px; height: 17px; flex: none; font-style: normal }
.forest-heart-fill { position: absolute; inset: 0; pointer-events: none }
.forest-impact { pointer-events: none; box-shadow: inset 0 0 12vmin #cc2020; animation: forest-impact .8s ease-out forwards }
.forest-impact.light { box-shadow: inset 0 0 6vmin #e03a3a80; animation-duration: .42s }
@keyframes forest-impact { to { opacity: 0 } }
.forest-viewer .forest-routes .forest-jump { color: #fff; background: #a33a30; border-radius: 12px; font-weight: 700 }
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
.forest-controls.forest-actions {
  position: fixed;
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + 84px);
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  width: max-content;
  max-width: calc(100vw - 24px);
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  font-size: 13px;
  box-sizing: border-box;
}
body:has(.VPNavScreen) .global-forest { visibility: hidden }
.forest-controls.places {
  position: fixed; bottom: max(12px, env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%);
  width: max-content; max-width: calc(100vw - 12px); overflow-x: auto; scrollbar-width: none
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
.forest-controls button.forest-climb-cta { background: color-mix(in srgb, var(--vp-c-brand) 22%, transparent); border: 1px solid color-mix(in srgb, var(--vp-c-brand) 65%, transparent) }
.forest-controls button:is(:active,:focus-visible,[aria-pressed="true"]) { background: var(--vp-c-brand); border-color: var(--vp-c-brand); color: #172c3b }
/* 觸控放開後 :hover 會殘留，只給滑鼠使用。 */
@media (hover: hover) {
  .forest-controls button:hover { background: var(--vp-c-brand); border-color: var(--vp-c-brand); color: #172c3b }
}
.forest-controls button:disabled { opacity: .42; cursor: default; background: transparent; color: inherit }
.forest-controls button svg { pointer-events: none }
.forest-controls.forest-view-tools {
  position: fixed;
  top: max(12px, env(safe-area-inset-top));
  left: max(12px, env(safe-area-inset-left));
  margin: 0;
  align-items: center;
  cursor: auto;
}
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
.forest-hint {
  position: fixed;
  z-index: 31;
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + 58px);
  left: 50%;
  width: max-content;
  max-width: calc(100vw - 24px);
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
.forest-dpad, .forest-controls.forest-pad-actions, .forest-hint.touch, .forest-view-tools .forest-mobile { display: none }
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
    background: rgba(22, 20, 34, 0.56) !important;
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
    z-index: 31;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(3, 1fr);
    gap: 4px;
    width: 126px;
    height: 126px;
    padding: 0;
    margin: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    pointer-events: auto;
  }
  .forest-viewer .forest-dpad-center {
    grid-area: 2 / 2;
    place-self: center;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.24);
    background: rgba(255, 255, 255, 0.06);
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
    background: rgba(10, 26, 38, 0.12);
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
  .forest-viewer .forest-controls.forest-pad-actions {
    display: flex;
    flex-direction: row;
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
    border: 1px solid rgba(255, 255, 255, 0.36);
    background: rgba(12, 30, 42, 0.34);
    color: #eefaff;
  }
  .forest-viewer .forest-pad-actions .forest-pad-run[aria-pressed="true"] {
    background: rgba(88, 224, 240, 0.72);
    border-color: #d8fcff;
    color: #062834;
  }
  .forest-viewer .forest-pad-actions .forest-pad-jump {
    width: 60px;
    height: 60px;
    min-height: 60px;
    border: 1px solid rgba(255, 230, 160, 0.62);
    background: rgba(255, 207, 114, 0.56);
    color: #361d00;
    box-shadow: 0 4px 12px rgba(0, 10, 20, 0.24);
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
/* 手機統一採 Grid：頂部單列精簡工具與愛心、第 2 列固定寬高導覽，中央留出最大拖曳視野，左下透明十字鍵＋右下動作鈕。 */
@media (max-width: 800px), (max-height: 500px), (pointer: coarse) {
  .forest-viewer[open] {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-rows: auto auto auto minmax(0, 1fr) auto auto auto auto;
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
    grid-area: 1 / 1;
    justify-self: start;
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 2px;
    padding: 3px;
    border-radius: 999px;
    min-height: 34px;
    background: rgba(13, 34, 44, 0.62);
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
  .forest-viewer .forest-view-tools button[title="R"] .forest-mobile { display: none }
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
    padding: 0 5px 0 3px;
    font-size: 11px;
    color: #ffe39a;
    font-variant-numeric: tabular-nums;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .forest-viewer.scope-active .forest-view-tools { display: none }
  .forest-viewer .forest-hearts {
    grid-area: 1 / 2;
    justify-self: end;
    align-self: center;
    min-height: 34px;
  }
  .forest-viewer .forest-routes {
    grid-area: 2 / 1 / 3 / -1;
    width: min(360px, 100%);
    min-height: 36px;
    flex-direction: row;
    flex-wrap: nowrap;
    justify-content: space-between;
  }
  .forest-viewer .forest-routes:not(.is-henesys-bar) {
    justify-content: center;
  }
  .forest-viewer .forest-routes button { min-height: 28px; white-space: nowrap; max-width: 100% }
  .forest-viewer .forest-boss-hud { grid-area: 3 / 1 / 4 / -1; width: min(380px, 100%); padding: 6px 11px }
  .forest-viewer .forest-actions {
    grid-area: 5 / 1 / 6 / -1;
    width: auto;
    max-width: 100%;
    gap: 4px;
    padding: 3px 5px;
    border-radius: 999px;
    background: rgba(13, 34, 44, 0.72);
  }
  .forest-viewer .forest-actions button { min-height: 30px; padding: 0 10px; font-size: 11.5px; border-radius: 999px }
  .forest-viewer .forest-hint { grid-area: 6 / 1 / 7 / -1; font-size: 11px }
  .forest-viewer .forest-dpad { grid-area: 7 / 1; justify-self: start; align-self: end; margin: 0 0 2px 2px }
  .forest-viewer .forest-pad-actions { grid-area: 7 / 2; justify-self: end; align-self: end; margin: 0 2px 4px 0 }
  .forest-viewer .forest-toast { top: 24%; max-width: 92%; white-space: normal; font-size: 13px; padding: 6px 14px }
  .forest-viewer .places {
    grid-area: 8 / 1 / 9 / -1;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    width: min(100%, 620px);
    padding: 3px;
    gap: 2px;
  }
  .forest-viewer .places button {
    min-width: 0; min-height: 34px; padding: 2px;
    font-size: clamp(10.5px, 2.8vw, 12px); white-space: normal; text-wrap: balance;
    justify-content: center; line-height: 1.15;
  }
}
@media (max-width: 350px) {
  .forest-viewer .forest-view-tools .forest-wallet-pill { display: none }
}
@media (max-height: 500px) {
  .forest-viewer[open] { gap: 3px }
  .forest-viewer .forest-hint { display: none }
  .forest-viewer .forest-dpad { width: 102px; height: 102px; gap: 3px }
  .forest-viewer .forest-dpad-key { border-radius: 11px }
  .forest-viewer .forest-pad-actions .forest-pad-run { width: 42px; height: 42px; min-height: 42px }
  .forest-viewer .forest-pad-actions .forest-pad-jump { width: 52px; height: 52px; min-height: 52px }
  .forest-viewer .forest-routes { min-height: 32px }
  .forest-viewer .forest-routes button { min-height: 26px }
  .forest-viewer .places button { min-height: 30px }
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
