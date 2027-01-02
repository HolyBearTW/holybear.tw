<script setup>
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import {
  Activity, BookOpen, CalendarDays, ChartPie, CircleStop, Clock3, Coins, Crown, Flower,
  Gem, Gift, History, Infinity as InfinityIcon, Layers, Orbit, Recycle, RotateCcw,
  ShieldCheck, ShoppingBag, Sparkle, Terminal, Ticket, Tickets, Trophy
} from 'lucide-vue-next'
import StatusToast from './StatusToast.vue'
import LiquidSegmented from '../theme/fuwari/components/LiquidSegmented.vue'
import frenzyTotemIcon from '../theme/maplestory/assets/newyear2027-frenzy-totem.webp?url'
import yetiWeaponIcon from '../theme/maplestory/assets/newyear2027-yeti-weapon.webp?url'
import labyrinthRingIcon from '../theme/maplestory/assets/newyear2027-labyrinth-ring.webp?url'
import magicScrollIcon from '../theme/maplestory/assets/newyear2027-magic-scroll.webp?url'
import magicAuraIcon from '../theme/maplestory/assets/newyear2027-magic-aura.webp?url'
import skinCouponIcon from '../theme/maplestory/assets/newyear2027-skin-coupon.webp?url'
import prismProIcon from '../theme/maplestory/assets/newyear2027-prism-pro.webp?url'
import mixDyeIcon from '../theme/maplestory/assets/newyear2027-mix-dye.webp?url'
import recoverBonusCubeIcon from '../theme/maplestory/assets/newyear2027-recover-bonus-cube.webp?url'
import uniCubeIcon from '../theme/maplestory/assets/newyear2027-uni-cube.webp?url'
import equalityCubeIcon from '../theme/maplestory/assets/newyear2027-equality-cube.webp?url'
const toast = ref(null)

const REWARD_ICONS = {
  '輪迴碑石': { src: frenzyTotemIcon, pixel: true },
  '小雪人武器選擇券': { src: yetiWeaponIcon, pixel: false },
  '迷宮主人動態名牌/聊天戒指': { src: labyrinthRingIcon, pixel: false },
  '魔法賦予第3階段賦予卷軸(罕見)': { src: magicScrollIcon, pixel: true },
  '魔法靈氣 60個': { src: magicAuraIcon, pixel: true },
  '魔法靈氣 30個': { src: magicAuraIcon, pixel: true },
  '高級自定義皮膚變更券': { src: skinCouponIcon, pixel: true },
  '彩色稜鏡Pro': { src: prismProIcon, pixel: true },
  '自定義混色染髮券': { src: mixDyeIcon, pixel: true },
  '恢復附加方塊': { src: recoverBonusCubeIcon, pixel: true },
  '結合方塊': { src: uniCubeIcon, pixel: true },
  '閃炫方塊': { src: equalityCubeIcon, pixel: true },
}

// --- Constants & Config (2027 羊年大吉官方機率：eventadid=16019) ---
const COST_SINGLE_DRAW = 30
const COST_TEN_PACK = 270
const COST_PER_DRAW_PACK_AVG = COST_TEN_PACK / 10

const PROBABILITIES = {
  "羊": 0.0022, "猴": 0.0026, "雞": 0.0030,
  "狗": 0.0080, "豬": 0.0090, "鼠": 0.0100,
  "牛": 0.0250, "虎": 0.0300, "兔": 0.0350,
  "龍": 0.2914, "蛇": 0.2919, "馬": 0.2919
}

const RARE_ZODIACS = ['羊', '猴', '雞']
// 兌換小吉／中吉／大吉時優先消耗機率最高（最常見）的生肖，避免誤耗稀有氣息
const COMMON_FIRST_ORDER = Object.keys(PROBABILITIES).reverse()

const ZODIAC_ICONS = {
  "羊": "🐐", "猴": "🐵", "雞": "🐔",
  "狗": "🐶", "豬": "🐷", "鼠": "🐭",
  "牛": "🐂", "虎": "🐯", "兔": "🐰",
  "龍": "🐉", "蛇": "🐍", "馬": "🐴"
}

const ZODIAC_GROUPS = [
  { name: '稀有', tone: 'amber', items: ['羊', '猴', '雞'] },
  { name: '珍稀', tone: 'violet', items: ['狗', '豬', '鼠'] },
  { name: '進階', tone: 'blue', items: ['牛', '虎', '兔'] },
  { name: '一般', tone: 'jade', items: ['龍', '蛇', '馬'] }
]

const TABS = {
  draw: '🎋 抽取生肖',
  exchange: '🎁 兌換獎勵',
  recycle: '♻️ 分解與兌換',
  record: '📜 歷史紀錄',
  simulator: '🔮 輪迴模擬器'
}
const TAB_KEYS = Object.keys(TABS)
const TAB_OPTIONS = Object.values(TABS).map(label => ({ label }))

const DRAW_OPTIONS = [
  { times: 1, icon: Ticket },
  { times: 10, icon: Tickets },
  { times: 100, icon: Layers }
]

const BOX_DEFINITIONS = {
  super: {
    name: '超越等級箱子',
    require: 12,
    icon: Crown,
    rewards: ['迷宮主人動態名牌/聊天戒指', '小雪人武器選擇券', '輪迴碑石']
  },
  great: {
    name: '大吉等級箱子',
    require: 9,
    icon: Trophy,
    rewards: ['魔法賦予第3階段賦予卷軸(罕見)', '魔法靈氣 60個', '魔法靈氣 30個']
  },
  medium: {
    name: '中吉等級箱子',
    require: 6,
    icon: Flower,
    rewards: ['高級自定義皮膚變更券', '彩色稜鏡Pro', '自定義混色染髮券']
  },
  small: {
    name: '小吉等級箱子',
    require: 3,
    icon: Gift,
    rewards: ['恢復附加方塊', '結合方塊', '閃炫方塊']
  }
}

const EXCHANGE_PRICES = {
  "羊": 1500, "猴": 1500, "雞": 1500,
  "狗": 200, "豬": 200, "鼠": 200,
  "牛": 50, "虎": 50, "兔": 50,
  "龍": 10, "蛇": 10, "馬": 10
}

function getDrawCost(times) {
  return Math.floor(times / 10) * COST_TEN_PACK + (times % 10) * COST_SINGLE_DRAW
}

function getGroupProbability(items) {
  return (items.reduce((acc, name) => acc + PROBABILITIES[name], 0) * 100).toFixed(2)
}

// --- State ---
const totalCost = ref(0)
const totalDraws = ref(0)
const counts = reactive({})
const rewardsCounts = reactive({})
const essence = ref(0)
const history = ref([])
const lastDrawMessage = ref('')
const isRareDraw = ref(false)
const activeTab = ref('draw')
const activeTabIndex = computed(() => Math.max(0, TAB_KEYS.indexOf(activeTab.value)))
const onTabChange = (index) => {
  const next = TAB_KEYS[index]
  if (next) activeTab.value = next
}
const autoDrawInterval = ref(null)
const simInterval = ref(null)
const countdown = ref({ label: '載入中…', parts: ['--', '--', '--', '--'] })
let timerInterval = null

const simResult = reactive({
  cost: 0,
  draws: 0,
  boxes: 0,
  success: false,
  loading: false
})
const simInventory = reactive({})
const simHistory = ref([])

// Initialize counts
Object.keys(PROBABILITIES).forEach(k => {
  counts[k] = 0
  simInventory[k] = 0
})
Object.values(BOX_DEFINITIONS).forEach(box => {
  box.rewards.forEach(r => rewardsCounts[r] = 0)
})

// --- Computed ---
const earnedRewards = computed(() => Object.entries(rewardsCounts).filter(([, count]) => count > 0))

const distinctOwnedCount = computed(() => {
  return Object.keys(counts).filter(k => counts[k] > 0).length
})

function getBoxConsumeList(requireCount) {
  return COMMON_FIRST_ORDER.filter(name => counts[name] > 0).slice(0, requireCount)
}

function boxConsumesRare(boxKey, requireCount) {
  if (boxKey === 'super') return false
  return getBoxConsumeList(requireCount).some(name => RARE_ZODIACS.includes(name))
}

// --- Logic ---
const cumulative = []
let sum = 0
for (const [name, prob] of Object.entries(PROBABILITIES)) {
  sum += prob
  cumulative.push({ name, threshold: sum })
}
cumulative[cumulative.length - 1].threshold = 1

function weightedDrawName() {
  const r = Math.random()
  for (const item of cumulative) {
    if (r <= item.threshold) return item.name
  }
  return cumulative[cumulative.length - 1].name
}

function draw(times) {
  const drawn = []
  const currentDrawCounts = {}
  
  for (let i = 0; i < times; i++) {
    const name = weightedDrawName()
    counts[name]++
    drawn.push(name)
    currentDrawCounts[name] = (currentDrawCounts[name] || 0) + 1
  }
  totalCost.value += getDrawCost(times)
  totalDraws.value += times
  
  const drawnRares = drawn.filter(d => RARE_ZODIACS.includes(d))
  const uniqueRares = [...new Set(drawnRares)]
  isRareDraw.value = uniqueRares.length > 0

  // Format log message
  if (times === 1) {
    lastDrawMessage.value = `抽到了 ${drawn[0]}！`
    pushHistory('抽取', `獲得氣息: ${drawn[0]}`)
  } else {
    const details = Object.entries(currentDrawCounts)
      .map(([name, count]) => `${name}x${count}`)
      .join(', ')
    
    if (uniqueRares.length > 0) {
      lastDrawMessage.value = `完成了 ${times} 連抽，包含稀有：${uniqueRares.join('、')}！`
    } else {
      lastDrawMessage.value = `完成了 ${times} 連抽`
    }
    pushHistory('抽取', `${times}連抽結果: ${details}`)
  }
}

function pushHistory(type, message) {
  history.value.unshift({
    type,
    message,
    time: new Date().toLocaleTimeString('zh-TW', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' })
  })
  if (history.value.length > 200) history.value.pop()
}

function clearHistory() {
  if (autoDrawInterval.value) toggleAutoDraw()
  history.value = []
  totalCost.value = 0
  totalDraws.value = 0
  essence.value = 0
  Object.keys(counts).forEach(k => counts[k] = 0)
  Object.keys(rewardsCounts).forEach(k => rewardsCounts[k] = 0)
  lastDrawMessage.value = '已清除紀錄與數量'
  isRareDraw.value = false
  pushHistory('系統', '數據已重置。')
}

function decompose(name, amount) {
  if (counts[name] < amount) return
  counts[name] -= amount
  const gained = amount * 1 // 1 Essence per item
  essence.value += gained
  pushHistory('分解', `分解 ${name} x${amount}，獲得 ${gained} 精華`)
}

function decomposeAllExtras() {
  let totalGained = 0
  let details = []
  
  Object.keys(counts).forEach(name => {
    if (RARE_ZODIACS.includes(name)) return // Protect rare items

    if (counts[name] > 1) {
      const amount = counts[name] - 1
      counts[name] -= amount
      const gained = amount * 1
      totalGained += gained
      details.push(`${name}x${amount}`)
    }
  })
  
  if (totalGained > 0) {
    essence.value += totalGained
    pushHistory('分解', `一鍵分解: ${details.join(', ')}，共獲得 ${totalGained} 精華`)
    toast.value.show(`分解成功！共獲得 ${totalGained} 精華\n(已自動略過稀有生肖：羊、猴、雞)`)
  } else {
    toast.value.show('沒有多餘的普通生肖可分解（稀有生肖羊、猴、雞與每種保留 1 隻不分解）')
  }
}

function buyZodiac(name) {
  const price = EXCHANGE_PRICES[name]
  if (essence.value < price) {
    toast.value.show('精華不足！')
    return
  }
  essence.value -= price
  counts[name]++
  pushHistory('兌換', `消耗 ${price} 精華兌換了 ${name}`)
}

function toggleAutoDraw() {
  if (autoDrawInterval.value) {
    clearInterval(autoDrawInterval.value)
    autoDrawInterval.value = null
    pushHistory('系統', '已停止自動抽取。')
  } else {
    if (distinctOwnedCount.value === 12) {
      toast.value.show('您已經集齊所有生肖了！')
      return
    }
    pushHistory('系統', '開始一鍵水溝模式！')
    autoDrawInterval.value = setInterval(() => {
      draw(10)
      if (distinctOwnedCount.value === 12) {
        toggleAutoDraw()
        pushHistory('系統', '恭喜！已集齊所有 12 種氣息，自動停止。')
        toast.value.show('恭喜！您已集齊所有生肖！')
      }
    }, 100)
  }
}

function exchange(boxKey) {
  const box = BOX_DEFINITIONS[boxKey]
  if (distinctOwnedCount.value < box.require) {
    toast.value.show(`持有不同生肖不足：需要 ${box.require} 種，目前只有 ${distinctOwnedCount.value} 種。`)
    return
  }

  // 優先消耗機率最高（最常見）的生肖，保護稀有的羊／猴／雞
  const toConsume = getBoxConsumeList(box.require)
  
  toConsume.forEach(name => {
    counts[name]--
  })

  // Give reward
  const reward = box.rewards[Math.floor(Math.random() * box.rewards.length)]
  rewardsCounts[reward]++
  
  if (reward === '輪迴碑石') {
    toast.value.show('恭喜獲得輪迴碑石！')
  }

  pushHistory('兌換', `${box.name} → ${reward}`)
  isRareDraw.value = false
  lastDrawMessage.value = `兌換成功！獲得：${reward} (消耗: ${toConsume.join(', ')})`
}

function pushSimHistory(message) {
  simHistory.value.unshift({
    time: new Date().toLocaleTimeString('zh-TW', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    message
  })
  if (simHistory.value.length > 50) simHistory.value.pop()
}

function toggleSimulateFrenzy() {
  if (simInterval.value) {
    clearInterval(simInterval.value)
    simInterval.value = null
    simResult.loading = false
    pushSimHistory('已停止水溝')
  } else {
    // Reset
    simResult.cost = 0
    simResult.draws = 0
    simResult.boxes = 0
    simResult.success = false
    simResult.loading = true
    simHistory.value = []
    Object.keys(PROBABILITIES).forEach(k => simInventory[k] = 0)
    
    let lastBoxCost = 0

    pushSimHistory('開始一鍵水溝模擬輪迴碑石抽取...')
    
    simInterval.value = setInterval(() => {
      // Batch draws for speed (50 draws = 5 組十連抽 per tick)
      const batchSize = 50
      for (let i = 0; i < batchSize; i++) {
        const name = weightedDrawName()
        simInventory[name]++
        simResult.draws++
        simResult.cost += COST_PER_DRAW_PACK_AVG
      }
      
      // Check Exchange
      const distinct = Object.values(simInventory).filter(c => c > 0).length
      if (distinct === 12) {
        const currentRoundCost = simResult.cost - lastBoxCost
        lastBoxCost = simResult.cost

        Object.keys(simInventory).forEach(k => simInventory[k]--)
        simResult.boxes++
        
        // 1/3 chance for Frenzy
        const rewards = BOX_DEFINITIONS.super.rewards
        const rewardIndex = Math.floor(Math.random() * rewards.length)
        const reward = rewards[rewardIndex]
        
        pushSimHistory(`集齊12生肖 (本輪花費 ${formatCurrency(currentRoundCost)})，開啟第 ${simResult.boxes} 個超越箱 → 獲得：${reward}`)

        if (reward === '輪迴碑石') {
          simResult.success = true
          clearInterval(simInterval.value)
          simInterval.value = null
          simResult.loading = false
          pushSimHistory('🎉 恭喜！獲得輪迴碑石！')
          toast.value.show('🎉 模擬成功！恭喜獲得輪迴碑石！')
        }
      }
      
      // Safety break
      if (simResult.draws > 10000000) {
        clearInterval(simInterval.value)
        simInterval.value = null
        simResult.loading = false
        pushSimHistory('水溝次數過多已停止')
        toast.value.show('水溝次數過多已停止')
      }
    }, 50)
  }
}

function formatCurrency(val) {
  return new Intl.NumberFormat('zh-TW', { style: 'currency', currency: 'TWD', minimumFractionDigits: 0 }).format(val)
}

function formatDuration(distance) {
  const days = Math.floor(distance / (1000 * 60 * 60 * 24))
  const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60))
  const seconds = Math.floor((distance % (1000 * 60)) / 1000)
  return [days, hours, minutes, seconds].map(value => String(value).padStart(2, '0'))
}

function updateTimer() {
  const start = new Date('2027-01-01T00:00:00+08:00').getTime()
  const end = new Date('2027-01-12T23:59:59+08:00').getTime()
  const now = Date.now()

  countdown.value = {
    label: now < start ? '距離活動開始' : now > end ? '活動已結束' : '活動剩餘時間',
    parts: formatDuration(now < start ? start - now : Math.max(0, end - now))
  }
}

onMounted(() => {
  updateTimer()
  timerInterval = setInterval(updateTimer, 1000)
})

onUnmounted(() => {
  if (timerInterval) clearInterval(timerInterval)
  if (autoDrawInterval.value) clearInterval(autoDrawInterval.value)
  if (simInterval.value) clearInterval(simInterval.value)
})
</script>

<template>
  <div class="newyear-event-container">
    <StatusToast ref="toast" />

    <header class="festival">
      <svg class="brocade" aria-hidden="true" width="100%" height="100%">
        <defs>
          <pattern id="nye-waves" width="64" height="32" patternUnits="userSpaceOnUse"
            stroke="#ffdb90" fill="none" stroke-width="1">
            <path d="M0 32a32 32 0 0 1 64 0M5 32a27 27 0 0 1 54 0M10 32a22 22 0 0 1 44 0M15 32a17 17 0 0 1 34 0"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#nye-waves)"/>
      </svg>

      <div class="festival-copy">
        <div class="badges">
          <span class="pill year">🐑 2027 羊年大吉</span>
          <span class="pill gold">✨ 超越箱 機率UP!</span>
        </div>
        <h1>新年的氣息<span class="seal" aria-hidden="true">福</span></h1>
        <p>集齊十二生肖氣息，兌換小吉、中吉、大吉與超越心願箱！</p>
        <div class="period">
          <CalendarDays :size="16" aria-hidden="true" />
          <span>2027/01/01 00:00 ～</span> <span>2027/01/12 23:59 (UTC+8)</span>
        </div>
      </div>

      <!-- 羊年剪紙掛飾 -->
      <svg class="ram" viewBox="0 0 300 240" aria-hidden="true">
        <defs>
          <linearGradient id="nye-gold" x2=".35" y2="1">
            <stop stop-color="#fff6bd"/><stop offset=".45" stop-color="#ffcb64"/>
            <stop offset=".8" stop-color="#e09232"/><stop offset="1" stop-color="#ffe297"/>
          </linearGradient>
          <linearGradient id="nye-wool" x2="0" y2="1">
            <stop stop-color="#fffef1"/><stop offset=".75" stop-color="#fff0c7"/><stop offset="1" stop-color="#f8c27b"/>
          </linearGradient>
          <g id="nye-cloud" stroke="url(#nye-gold)" fill="#b22828" stroke-width="2" stroke-linecap="round">
            <path d="M0 30h96a10 10 0 0 0 0-20h-7A20 20 0 0 0 51 14a13 13 0 0 0-23 9H9"/>
            <path d="M20 38h58M44 23a6 6 0 1 0-10 0M78 15a10 10 0 1 0-10 8h24"/>
          </g>
          <g id="nye-horn" stroke="#993d1e" stroke-width="3.5" stroke-linejoin="round">
            <path fill="url(#nye-gold)" d="M123 71C106 19 45 54 64 99c11 26 48 19 45-6-2-18-27-17-23-2 8-9 16 9 2 8-19-2-11-37 10-27l10 12Z"/>
            <path stroke="#bd661d" fill="none" stroke-width="2" d="M75 56q10 6 10 16M94 50q7 8 4 21M61 77l16 4M65 99l13-6"/>
            <path fill="#ffe7ad" d="M107 111q-30-11-46 10 23 27 47 7"/>
            <path fill="#f8956e" stroke="none" d="M99 118q-16-5-27 4 18 12 27 1"/>
          </g>
          <path id="nye-star" d="M0-11Q1-1 9 0 1 1 0 11-1 1-9 0-1-1 0-11" fill="#fff1ad"/>
        </defs>
        <circle cx="150" cy="115" r="100" fill="#af2426" stroke="url(#nye-gold)" stroke-width="2"/>
        <circle cx="150" cy="115" r="93" fill="#db4428" stroke="#ffd487" stroke-dasharray="2 5" stroke-width="4"/>
        <circle cx="150" cy="115" r="84" fill="url(#nye-gold)"/>
        <use href="#nye-cloud" transform="translate(8 69) scale(.72)"/>
        <use href="#nye-cloud" transform="translate(292 101) scale(-.75 .75)"/>
        <use href="#nye-star" x="45" y="49"/><use href="#nye-star" x="254" y="72"/>
        <use href="#nye-star" x="25" y="143"/><use href="#nye-star" x="270" y="164"/>
        <g stroke="#96341b" stroke-width="3.5" stroke-linejoin="round">
          <path fill="url(#nye-wool)" d="M104 153q-26 3-22 27-11 23 21 27h94q30-3 21-27 3-22-23-27Z"/>
          <path fill="#c72824" d="M103 153q47 28 94 0l-6 25-41 20-41-20Z"/>
          <use href="#nye-horn"/><use href="#nye-horn" transform="translate(300) scale(-1 1)"/>
          <path fill="url(#nye-wool)" d="M90 112q-8-39 40-43h44q43 7 36 43 14 19-1 33-3 20-25 20-16 16-34 6-20 10-34-6-22 0-25-20-16-14-1-33Z"/>
          <path fill="#ffda9b" d="M106 112q4-25 44-25t44 25c11 26-5 47-44 47s-55-21-44-47Z"/>
          <path fill="url(#nye-wool)" d="M95 101a21 21 0 0 1 13-31q2-20 24-18 17-18 36 0 22-2 24 18a21 21 0 0 1 13 31q-13 15-28 4-8 10-18 5-21 12-36-5-16 11-28-4Z"/>
          <path d="M147 84c-5-10 13-13 14-1 2 18-27 17-25-2q1-10 10-13" fill="none" stroke="#e8ab5c" stroke-linecap="round"/>
          <path d="M119 126q6-10 13 0m36 0q6-10 13 0m-41 11q4 7 10 0 6 7 10 0" stroke-linecap="round" stroke="#6c291c" fill="none"/>
          <path d="M145 132h10l-5 5Z" fill="#6c291c" stroke-width="2"/>
          <g fill="#ff9675" stroke="none">
            <ellipse cx="120" cy="136" rx="8" ry="4"/><ellipse cx="180" cy="136" rx="8" ry="4"/>
          </g>
          <circle cx="150" cy="192" r="14" fill="url(#nye-gold)"/>
          <path d="M146 188h8v8h-8z" fill="#b22a22" stroke-width="2"/>
        </g>
        <use href="#nye-cloud" x="25" y="178"/>
        <use href="#nye-cloud" transform="translate(275 178) scale(-1 1)"/>
      </svg>

      <div class="clock">
        <div class="clock-head">
          <span class="pill"><Clock3 :size="15" />{{ countdown.label }}</span>
          <button data-no-glass class="reset" @click="clearHistory">
            <RotateCcw :size="14" />重置所有數據
          </button>
        </div>
        <div class="digits" role="timer" :aria-label="countdown.label">
          <div v-for="(unit, index) in ['天', '時', '分', '秒']" :key="unit">
            <b>{{ countdown.parts[index] }}</b>{{ unit }}
          </div>
        </div>
      </div>
    </header>

    <div class="metrics">
      <div class="glass metric">
        <div class="caption"><Coins />總花費</div>
        <div class="expense">
          <strong>{{ formatCurrency(totalCost) }}</strong>
          <span>累計 {{ totalDraws.toLocaleString('zh-TW') }} 抽</span>
        </div>
      </div>
      <div class="glass metric" :class="{ complete: distinctOwnedCount === 12 }">
        <div class="caption"><ChartPie />收集進度</div>
        <div class="collection">
          <span><strong>{{ distinctOwnedCount }}</strong> / 12 種</span>
          <div class="progress" role="progressbar" aria-label="已收集生肖種類" :aria-valuenow="distinctOwnedCount" aria-valuemin="0" aria-valuemax="12">
            <div :style="{ width: distinctOwnedCount / 12 * 100 + '%' }"></div>
          </div>
        </div>
      </div>
      <div class="glass metric latest">
        <div class="caption"><Activity />最新動態</div>
        <div class="update" :class="{ 'gold pill': isRareDraw }">
          <Sparkle v-if="isRareDraw" :size="16" fill="currentColor" />
          {{ lastDrawMessage || '尚未開始抽取' }}
        </div>
      </div>
    </div>

    <div class="event-tabs-wrap" data-no-glass>
      <LiquidSegmented
        :options="TAB_OPTIONS"
        :value="activeTabIndex"
        :min-slot="122"
        aria-label="活動功能"
        @change="onTabChange"
      />
    </div>

    <section v-if="activeTab === 'draw'" class="glass panel">
      <div class="draw-actions">
        <button v-for="{ times, icon } in DRAW_OPTIONS" :key="times" data-no-glass class="action" @click="draw(times)">
          <component :is="icon" aria-hidden="true" />
          <span>{{ times }} {{ times === 1 ? '抽' : '連抽' }}
            <small>{{ formatCurrency(getDrawCost(times)) }}</small>
          </span>
        </button>
        <button data-no-glass class="action auto" :class="{ running: autoDrawInterval }"
          :aria-pressed="!!autoDrawInterval" @click="toggleAutoDraw">
          <CircleStop v-if="autoDrawInterval" /><InfinityIcon v-else />
          <span>{{ autoDrawInterval ? '停止水溝' : '一鍵水溝' }}
            <small>{{ autoDrawInterval ? '自動連抽中' : '自動 10 連抽至集齊' }}</small>
          </span>
        </button>
      </div>

      <div class="section-head">
        <h2><BookOpen />十二生肖圖鑑</h2>
        <span>2027 官方單抽機率（單抽 $30／10 抽 $270）· 持有數量</span>
      </div>
      <div class="two-cols">
        <div v-for="(group, index) in ZODIAC_GROUPS" :key="group.name" :class="group.tone">
          <h3 class="tier"><Sparkle :size="15" fill="currentColor" />{{ group.name }}<small>Group {{ index + 1 }} · {{ getGroupProbability(group.items) }}%</small></h3>
          <div class="signs">
            <div v-for="zodiac in group.items" :key="zodiac" class="sign" :class="{ owned: counts[zodiac] > 0 }">
              <div class="odds">{{ (PROBABILITIES[zodiac] * 100).toFixed(2) }}%</div>
              <div class="animal" aria-hidden="true">{{ ZODIAC_ICONS[zodiac] }}</div>
              <div class="quantity">
                <b>{{ zodiac }}</b>
                <span class="pill" :aria-label="'持有 ' + counts[zodiac] + ' 個'">× {{ counts[zodiac].toLocaleString('zh-TW') }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section v-else-if="activeTab === 'exchange'" class="two-cols" aria-label="心願箱獎勵">
      <article v-for="(box, key) in BOX_DEFINITIONS" :key="key" class="glass panel scroll" :class="key">
        <div class="box-head">
          <div class="box-icon"><component :is="box.icon" /></div>
          <h2>{{ box.name }}<span v-if="key === 'super'" class="pill gold">機率UP!</span></h2>
          <span class="pill">消耗氣息 {{ box.require }} 種</span>
        </div>
        <ul class="prizes">
          <li v-for="reward in box.rewards" :key="reward">
            <span class="prize-label">
              <img v-if="REWARD_ICONS[reward]" :src="REWARD_ICONS[reward].src" alt="" aria-hidden="true"
                class="prize-icon" :class="{ pixel: REWARD_ICONS[reward].pixel }" />
              <span>{{ reward }}</span>
            </span>
            <span class="prize-meta">
              <small class="prize-rate">33.33%</small>
              <span class="pill" :class="{ won: rewardsCounts[reward] }">× {{ rewardsCounts[reward] }}</span>
            </span>
          </li>
        </ul>
        <p class="consume-preview" :class="{ warn: distinctOwnedCount >= box.require && boxConsumesRare(key, box.require) }">
          <template v-if="distinctOwnedCount >= box.require">
            <template v-if="boxConsumesRare(key, box.require)">⚠️ 將消耗稀有氣息：</template>
            <template v-else>優先消耗常見生肖：</template>
            {{ getBoxConsumeList(box.require).join('、') }}
          </template>
          <template v-else>
            {{ key === 'super' ? '需集齊全部 12 種生肖各 1 個' : '兌換時自動優先消耗最常見生肖，保護羊／猴／雞' }}
          </template>
        </p>
        <button data-no-glass class="action" :disabled="distinctOwnedCount < box.require" @click="exchange(key)">
          {{ distinctOwnedCount >= box.require ? '立即兌換' : '還差 ' + (box.require - distinctOwnedCount) + ' 種氣息' }}
        </button>
      </article>
    </section>

    <section v-else-if="activeTab === 'recycle'" class="two-cols market">
      <div class="glass panel">
        <div class="section-head">
          <h2><Recycle />分解生肖</h2>
          <span class="pill balance"><Gem :size="18" />精華 {{ essence.toLocaleString('zh-TW') }}</span>
        </div>
        <button data-no-glass class="action" @click="decomposeAllExtras">一鍵分解多餘生肖</button>
        <p class="hint"><ShieldCheck :size="16" />保留所有羊、猴、雞，其他生肖各留 1 個。</p>
        <div class="stock">
          <div v-for="(count, name) in counts" :key="name">
            <div><span class="emoji">{{ ZODIAC_ICONS[name] }}</span>{{ name }}</div>
            <small>持有 {{ count.toLocaleString('zh-TW') }}</small>
            <button data-no-glass :disabled="!count" :aria-label="'分解 1 個' + name" @click="decompose(name, 1)">分解 1 個</button>
          </div>
        </div>
      </div>

      <div class="glass panel shop">
        <div class="section-head">
          <h2><ShoppingBag />精華商店</h2>
          <span>每分解 1 個氣息獲得 1 精華（沿用 1500/200/50/10 基準）</span>
        </div>
        <div v-for="(price, name) in EXCHANGE_PRICES" :key="name" class="listing">
          <span class="emoji">{{ ZODIAC_ICONS[name] }}</span><b>{{ name }}</b>
          <span>{{ price.toLocaleString('zh-TW') }} 精華</span>
          <button data-no-glass :disabled="essence < price" :aria-label="'兌換' + name" @click="buyZodiac(name)">兌換</button>
        </div>
      </div>
    </section>

    <section v-else-if="activeTab === 'record'" class="glass panel">
      <div class="section-head">
        <h2><History />操作紀錄</h2>
        <button data-no-glass class="reset" @click="clearHistory"><RotateCcw :size="14" />清除所有資料</button>
      </div>
      <div class="logbook" tabindex="0" aria-label="最近 200 筆操作">
        <p v-if="!history.length" class="empty">暫無紀錄</p>
        <div v-for="(item, index) in history" :key="index" class="log-entry">
          <time>{{ item.time }}</time>
          <span class="pill" :data-type="item.type">{{ item.type }}</span>
          <span>{{ item.message }}</span>
        </div>
      </div>
      <div class="section-head"><h2><Gift />已獲得獎勵</h2></div>
      <div v-if="earnedRewards.length" class="two-cols winnings">
        <div v-for="[name, count] in earnedRewards" :key="name">
          <span class="prize-label">
            <img v-if="REWARD_ICONS[name]" :src="REWARD_ICONS[name].src" alt="" aria-hidden="true"
              class="prize-icon" :class="{ pixel: REWARD_ICONS[name].pixel }" />
            <span>{{ name }}</span>
          </span>
          <span class="pill won">× {{ count }}</span>
        </div>
      </div>
      <p v-else class="empty">尚未獲得獎勵</p>
    </section>

    <section v-else class="glass panel simulator">
      <div class="section-head">
        <div>
          <h2><Orbit />輪迴碑石模擬器</h2>
          <p>自動抽取生肖並開啟超越箱，直到獲得輪迴碑石。模擬花費與紀錄獨立計算。</p>
        </div>
        <button data-no-glass class="action auto" :class="{ running: simInterval }" @click="toggleSimulateFrenzy">
          <CircleStop v-if="simInterval" /><InfinityIcon v-else />
          {{ simInterval ? '停止水溝' : '開始一鍵水溝' }}
        </button>
      </div>
      <div class="sim-metrics">
        <div>總花費<strong>{{ formatCurrency(simResult.cost) }}</strong></div>
        <div>總抽數<strong>{{ simResult.draws.toLocaleString('zh-TW') }}</strong></div>
        <div>開啟超越箱<strong>{{ simResult.boxes.toLocaleString('zh-TW') }}</strong></div>
      </div>
      <div class="terminal">
        <div class="terminal-head">
          <Terminal :size="18" />模擬日誌
          <span role="status">{{ simResult.success ? '已獲得輪迴碑石！' : simResult.loading ? '模擬進行中' : simHistory.length ? '已停止模擬' : '待機中' }}</span>
        </div>
        <div class="console-log" tabindex="0" aria-label="模擬日誌">
          <div v-if="!simHistory.length">等待開始模擬…</div>
          <div v-for="(item, index) in simHistory" :key="index">
            <time>{{ item.time }}</time><span>{{ item.message }}</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Keep the reading palette independent of the background scene. */
html:not(.dark) .newyear-event-container {
  --vp-c-text-1: #202638;
  --vp-c-text-2: #49556a;
  --hb-panel-fill: rgb(252 252 255 / 91%);
  --line: #2f3e611f;
  --inset: color-mix(in srgb, var(--hb-control-fill) 30%, #f4f5fa);
  --red: #ab2236;
  --amber: #934500;
  --violet: #7537a7;
  --blue: #19549d;
  --indigo: #434ca5;
  --jade: #076854;
  --tint: 7%;
}
html.dark .newyear-event-container {
  --vp-c-text-1: #fff8ef;
  --vp-c-text-2: #c5ccdc;
  --hb-panel-fill: rgb(20 25 41 / 93%);
  --line: #dfebff26;
  --inset: color-mix(in srgb, var(--hb-control-fill) 45%, #32384e);
  --red: #ff9b9b;
  --amber: #ffc36e;
  --violet: #d9aeff;
  --blue: #93caff;
  --indigo: #b4bcff;
  --jade: #72e1c5;
  --tint: 12%;
}
.newyear-event-container {
  --crimson: linear-gradient(130deg, #ce3a36, #a1182f 76%, #90162c);
  --honey: linear-gradient(125deg, #ffedae, #ffc657 65%, #eea138);
  --gap: clamp(10px, 1.4vw, 18px);
  --pad: clamp(14px, 2.2vw, 28px);
  container-type: inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--gap);
  max-width: 1200px;
  margin: 0 auto;
  color: var(--vp-c-text-1);
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  line-height: 1.55;
  overflow-wrap: anywhere;
  text-shadow: none;
}
.newyear-event-container :is(h1, h2, h3, p, ul) { margin: 0; padding: 0 }
.newyear-event-container :is(h1, h2, h3) { color: inherit !important; text-shadow: none !important }
.newyear-event-container h2 { font-size: clamp(17px, 2cqw, 21px); font-weight: 800 }
.newyear-event-container button {
  font-weight: 700;
  line-height: 1.4;
  transition: transform .18s, box-shadow .18s, background-color .18s, filter .18s;
}
.newyear-event-container button:enabled { cursor: pointer }
.newyear-event-container button:disabled {
  cursor: not-allowed;
  color: var(--vp-c-text-2);
  background: var(--inset);
  border: 1px solid var(--line);
  box-shadow: none;
}
.newyear-event-container :focus-visible { outline: 3px solid var(--blue); outline-offset: 2px }
.newyear-event-container :deep(svg.lucide) { flex: none }
.glass {
  border-radius: var(--hb-radius-panel);
  background: var(--hb-card-light), var(--hb-panel-fill);
  box-shadow: var(--hb-card-shadow);
  -webkit-backdrop-filter: blur(10px) saturate(125%);
  backdrop-filter: blur(10px) saturate(125%);
}
.panel { padding: var(--pad) }
.two-cols, .metrics, .draw-actions, .signs, .stock, .digits, .sim-metrics {
  display: grid;
  gap: var(--gap);
}
.two-cols { grid-template-columns: repeat(2, minmax(0, 1fr)) }
.section-head, .clock-head, .expense, .collection, .prizes li, .winnings > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.section-head {
  flex-wrap: wrap;
  color: var(--vp-c-text-2);
  margin-bottom: 14px;
  font-size: 13px;
}
.section-head h2, .caption, .tier, .reset, .badges, .box-head, .hint, .listing, .terminal-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.newyear-event-container .section-head h2 { color: var(--vp-c-text-1) !important }
.section-head h2 :deep(svg), .caption :deep(svg) { color: var(--red); width: 1.1em; height: 1.1em }
.pill, .period {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 999px;
  padding: 4px 11px;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.5;
}
.gold {
  color: #582700;
  background: var(--honey);
  box-shadow: inset 0 1px 1px #fff8c9, 0 2px 8px #9b440222;
}

/* Red silk, cloud brocade and the gold rim of the scroll. */
.festival {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: grid;
  grid-template-columns: minmax(392px, 1fr) minmax(0, .8fr) clamp(257px, 28cqw, 325px);
  align-items: center;
  padding: 26px clamp(22px, 3.2cqw, 40px);
  color: #fff7dd;
  border-radius: var(--hb-radius-panel);
  border: 1px solid #ffe1a4;
  background:
    radial-gradient(ellipse 44% 180% at 53% 75%, #de4628, transparent 85%),
    linear-gradient(115deg, #93162a, #b62229 40%, #84152b 83%, #661129);
  box-shadow: inset 0 2px 3px #fff3be59, 0 9px 24px -12px #520f25a6;
}
.festival::before {
  content: "";
  position: absolute;
  inset: 7px;
  z-index: -1;
  border: 1px solid #ffd88f80;
  border-radius: 16px;
}
.brocade {
  position: absolute;
  inset: 0;
  z-index: -1;
  opacity: .14;
  mask-image: linear-gradient(0deg, black, transparent 65%, #0008);
}
.ram { width: 100%; max-height: 230px; margin: -22px auto; filter: drop-shadow(0 5px 4px #680e2047) }
.badges { flex-wrap: wrap }
.year { color: #ffe19f; border: 1px solid #f9ce7a91; background: #660c2180 }
.festival h1 {
  display: flex;
  align-items: center;
  gap: .25em;
  margin: 11px 0 8px;
  font: 900 clamp(42px, 5.2cqw, 62px)/1.15 "Noto Serif TC", "Songti TC", "PMingLiU", serif;
  letter-spacing: .055em;
}
.seal {
  display: grid;
  place-items: center;
  padding: .12em;
  border-radius: 5px;
  border: 2px solid;
  font-size: .4em;
  letter-spacing: 0;
  color: #ffdf97;
  transform: rotate(8deg);
}
.festival-copy p { text-wrap: balance; font-weight: 600 }
.period {
  margin-top: 15px;
  padding: 6px 12px;
  color: #ffedca;
  font-weight: 500;
  background: #4b001e61;
  border: 1px solid #ffda8d40;
  flex-wrap: wrap;
  gap: 2px 6px;
}
.clock-head { gap: 4px; margin-bottom: 12px }
.clock-head .pill { color: #ffe5a4; background: #4d041e8f }
.reset { font-size: 13px; gap: 5px; min-height: 34px; padding: 4px; color: var(--red) }
.clock .reset { color: #ffe7d7 }
.clock .reset:focus-visible { outline-color: #ffdc9c }
.reset:hover { text-decoration: underline; text-underline-offset: 4px }
.digits { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px }
.digits div {
  text-align: center;
  color: #ffde96;
  padding: 11px 0 8px;
  border: 1px solid #ffcf8278;
  border-radius: 13px;
  background: linear-gradient(#fff1de1c, #fff1de07 49%, #36061224 50%), #600f23cc;
  box-shadow: inset 0 1px 1px #ffdaa161, 0 3px 0 #4a081e99, 0 8px 14px #52071a6b;
  font-size: 13px;
  font-weight: 600;
}
.digits b {
  display: block;
  margin-bottom: 4px;
  color: #fff5d9;
  font: 750 clamp(28px, 3.25cqw, 39px)/1.08 "Segoe UI", sans-serif;
  letter-spacing: -.035em;
  overflow-wrap: normal;
}

/* Summary and segmented navigation */
.metrics { grid-template-columns: 1fr 1.05fr 1.45fr }
.metric { padding: 17px var(--pad); display: grid; align-content: center; gap: 5px }
.caption { font-size: 14px; font-weight: 700; color: var(--vp-c-text-2) }
.caption :deep(svg) { width: 18px; height: 18px }
.expense, .collection { color: var(--vp-c-text-2); font-size: 14px; font-weight: 600; flex-wrap: wrap; gap: 2px 12px }
.metric strong, .sim-metrics strong {
  color: var(--vp-c-text-1);
  font-size: clamp(24px, 2.7cqw, 32px);
  font-weight: 800;
  letter-spacing: -.025em;
  line-height: 1.25;
}
.expense strong, .sim-metrics div:first-child strong { color: var(--red) }
.progress { height: 9px; border-radius: 9px; flex: 1 0 54px; background: var(--line); overflow: hidden }
.progress div {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #c72839, #ffb03e);
  transition: width .35s;
}
.complete .progress { box-shadow: 0 0 12px #fcaf39ab }
.complete .progress div { background: linear-gradient(90deg, #ed9223, #ffda6f, #fbb336) }
.complete strong { color: var(--amber) }
.update { display: flex; align-items: center; min-height: 2.4em; font-weight: 650; justify-self: start }
.update.gold { min-height: 36px; font-size: 14px; border-radius: 14px }
.event-tabs-wrap {
  width: 100%;
  min-width: 0;
  overflow: visible;
  padding-block: 4px;
}
.event-tabs-wrap :deep(.liquid-segmented-wrap),
.event-tabs-wrap :deep(.liquid-segmented-host),
.event-tabs-wrap :deep(.pure-liquid-seg),
.event-tabs-wrap :deep(.liquid-segmented-fallback) {
  width: 100%;
}
.event-tabs-wrap :deep(.pure-liquid-seg) {
  display: flex;
  box-sizing: border-box;
  height: 62px;
  padding: 3px;
  border: 1px solid var(--line) !important;
  background: var(--hb-card-light), color-mix(in srgb, var(--hb-panel-fill) 56%, transparent) !important;
  -webkit-backdrop-filter: blur(8px) saturate(145%);
  backdrop-filter: blur(8px) saturate(145%);
  box-shadow: var(--hb-card-shadow) !important;
}
.event-tabs-wrap :deep(.pure-liquid-seg__btn) {
  font-size: clamp(13.5px, 1.45cqw, 16px);
  font-weight: 700;
  gap: 6px;
  border: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  color: color-mix(in srgb, #fffaf1 calc(var(--coverage, 0) * 100%), var(--vp-c-text-2)) !important;
  text-shadow: 0 1px 2px rgb(40 6 14 / calc(var(--coverage, 0) * 50%)) !important;
}
/* 靜止時為飽和新春紅金；按住拖拉 (--drop-lift -> 1) 化為透光紅寶石液態折射水滴 */
.event-tabs-wrap :deep(.pure-liquid-seg__lens) {
  background:
    radial-gradient(ellipse 46% 24% at var(--glint, 24%) 12%, rgb(255 245 214 / calc(0.42 + var(--drop-lift) * 0.24)), transparent 72%),
    radial-gradient(ellipse 64% 30% at 50% 94%, rgb(255 186 120 / calc(0.18 + var(--drop-lift) * 0.24)), transparent 76%),
    linear-gradient(
      130deg,
      rgb(214 58 54 / calc(0.95 - var(--drop-lift) * 0.46)),
      rgb(166 24 47 / calc(0.96 - var(--drop-lift) * 0.48)) 74%,
      rgb(144 22 44 / calc(0.95 - var(--drop-lift) * 0.46))
    ) !important;
  box-shadow:
    0 calc(3px + var(--drop-lift) * 8px) calc(11px + var(--drop-lift) * 16px) -3px rgb(116 11 45 / calc(0.48 + var(--drop-lift) * 0.14)),
    inset 0 1.5px 1px rgb(255 245 199 / calc(0.46 + var(--drop-lift) * 0.24)),
    inset 0 -1.5px 2px rgb(255 170 120 / calc(0.18 + var(--drop-lift) * 0.22)),
    inset 0 0 0 1px rgb(255 224 166 / calc(0.32 + var(--drop-lift) * 0.28)) !important;
}
.event-tabs-wrap :deep(.pure-liquid-seg__lens::after) {
  background:
    radial-gradient(ellipse 26% 7% at var(--glint, 24%) 5%, #fff7df, transparent),
    radial-gradient(ellipse 34% 10% at calc(100% - var(--glint, 24%)) 95%, rgb(255 196 142 / 72%), transparent);
  box-shadow: inset 1px 2px 3px rgb(255 246 218 / 45%), inset -1px -3px 4px rgb(120 12 36 / 35%);
}
.action {
  color: #fffaf1;
  background: var(--crimson);
  box-shadow: inset 0 1px 1px #fff5c766, 0 4px 9px -4px #740b2d66;
}

/* Draw controls and the four collection tiers */
.draw-actions { grid-template-columns: repeat(4, minmax(0, 1fr)); margin-bottom: 24px }
.action {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 46px;
  width: 100%;
  padding: 10px;
  border-radius: var(--hb-radius-control);
  font-size: 16px;
}
.draw-actions .action {
  border-radius: 16px;
  padding-block: 14px;
  font-size: clamp(17px, 1.7cqw, 20px);
  line-height: 1.3;
}
.draw-actions .action:first-child { background: linear-gradient(135deg, #b54451, #942539) }
.draw-actions .action:nth-child(3) { background: linear-gradient(135deg, #b52e28, #82162b) }
.draw-actions :deep(svg) { width: 1.55em; height: 1.55em; stroke-width: 1.6 }
.draw-actions small { display: block; font-size: 13px; font-weight: 600; margin-top: 2px }
.draw-actions .action:not(.auto) :is(svg, small) { color: #ffe3b5 }
.auto {
  color: #522300;
  background: var(--honey);
  box-shadow: inset 0 1px 1px #fffaca, inset 0 0 0 1px #d78b2959, 0 5px 12px -5px #cc69096b;
}
.running { color: #fff4d9; background: linear-gradient(125deg, #9f1c35, #5e1028); animation: pulse 1.8s ease-in-out infinite }
@keyframes pulse {
  0%, 100% { box-shadow: 0 0 0 1px #ffb640 }
  50% { box-shadow: 0 0 0 3px #ffc04185, 0 0 18px #ff834473 }
}
.amber, .great, [data-type="兌換"] { --tone: var(--amber) }
.violet, [data-type="分解"] { --tone: var(--violet) }
.blue, [data-type="抽取"] { --tone: var(--blue) }
.jade, .small, [data-type="系統"] { --tone: var(--jade) }
.medium { --tone: var(--indigo) }
.super { --tone: var(--red) }
.newyear-event-container .tier {
  color: var(--tone) !important;
  font-size: 15px;
  font-weight: 700;
  margin-bottom: 8px;
  gap: 6px;
}
.tier small { font-size: 12px; font-weight: 600; margin-left: 2px }
.tier::after { content: ""; flex: 1; height: 1px; margin-left: 6px; background: currentColor; opacity: .28 }
.signs, .stock, .sim-metrics { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(7px, 1cqw, 12px) }
.sign {
  text-align: center;
  padding: 10px 13px 12px;
  border-radius: 16px;
  border: 1px solid color-mix(in srgb, var(--tone) 20%, transparent);
  background: linear-gradient(145deg, color-mix(in srgb, var(--tone) 5%, transparent), transparent), var(--inset);
  transition: transform .2s, box-shadow .2s;
}
.odds { display: flex; align-items: center; justify-content: space-between; color: var(--tone); font-size: 13px; font-weight: 750 }
.odds::after { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--line) }
.animal { font-size: clamp(34px, 3.8cqw, 46px); line-height: 1.3; filter: saturate(.55); margin: 3px 0 6px }
.quantity { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; justify-content: center; font-size: 17px }
.quantity .pill, .prizes .pill { font-size: 13px; padding: 2px 9px; color: var(--vp-c-text-2); background: var(--line) }
.sign.owned {
  border-color: color-mix(in srgb, var(--tone) 50%, transparent);
  background: radial-gradient(ellipse 90% 80% at 50% 32%, color-mix(in srgb, var(--tone) 19%, transparent), transparent), var(--inset);
  box-shadow: inset 0 1px 2px #ffffff70, 0 3px 10px -5px color-mix(in srgb, var(--tone) 38%, transparent);
}
.owned .animal { filter: drop-shadow(0 3px 3px #47213922) }
.owned .odds::after { background: var(--tone); box-shadow: 0 0 7px var(--tone) }
.owned .pill, .box-head > .pill, .log-entry .pill {
  color: var(--tone);
  background: color-mix(in srgb, var(--tone) var(--tint), transparent);
}

/* Wish boxes */
.scroll {
  display: flex;
  flex-direction: column;
  gap: 16px;
  position: relative;
  overflow: hidden;
  --ribbon: var(--tone);
}
.scroll::before, .scroll::after {
  content: "";
  position: absolute;
  inset: 0 0 auto;
  height: 7px;
  background: linear-gradient(90deg, #ba782a, #ffdd88 6%, var(--ribbon) 6% 94%, #ffdd88 94%, #ba782a);
  box-shadow: inset 0 1px 2px #fff9bfad, inset 0 -2px 2px #47081240;
}
.scroll::after { top: auto; bottom: 0 }
.super {
  --ribbon: #ba2132;
  background: radial-gradient(ellipse at top left, #f8ae4340, transparent 58%), var(--hb-card-light), var(--hb-panel-fill);
  box-shadow: inset 0 0 0 2px #edb34e, var(--hb-card-shadow);
}
.box-head { flex-wrap: wrap; color: var(--tone) }
.box-head h2 { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 18px }
.box-head > .pill { margin-left: auto }
.box-head .gold { font-size: 12px; padding: 3px 8px }
.box-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 13px;
  background: color-mix(in srgb, var(--tone) 14%, transparent);
}
.super .box-icon { background: var(--crimson); color: #ffe493; border: 1px solid #f8c36b }
.prizes { list-style: none; flex: 1 }
.prizes li { padding: 10px 0; font-size: 15px; font-weight: 600 }
.prize-label { display: inline-flex; align-items: center; gap: 10px; min-width: 0 }
.prize-icon {
  display: block;
  height: 30px;
  width: auto;
  flex: none;
  object-fit: contain;
  filter: drop-shadow(0 2px 4px #24071055);
}
.prize-icon.pixel { image-rendering: pixelated }
.prizes li + li, .listing + .listing, .log-entry + .log-entry { border-top: 1px solid var(--line) }
.prizes .pill, .winnings .pill { flex: none }
.prize-meta { display: inline-flex; align-items: center; gap: 8px; flex: none }
.prize-rate { color: var(--vp-c-text-2); font-size: 12px; font-weight: 600 }
.consume-preview {
  font-size: 12.5px;
  color: var(--vp-c-text-2);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 7px 11px;
  line-height: 1.45;
}
.consume-preview.warn {
  color: var(--amber);
  border-color: color-mix(in srgb, var(--amber) 45%, transparent);
  background: color-mix(in srgb, var(--amber) var(--tint), transparent);
  font-weight: 650;
}
.prizes .won, .winnings .won { color: var(--jade); background: color-mix(in srgb, var(--jade) var(--tint), transparent) }
.scroll .action:enabled { box-shadow: inset 0 0 0 1px #ffd98a, 0 4px 14px #ea8f3052 }

/* Recycling and shop */
.balance { color: var(--violet); background: color-mix(in srgb, var(--violet) var(--tint), transparent); font-size: 16px }
.newyear-event-container .hint { font-size: 13px; color: var(--vp-c-text-2); margin: 12px 0 16px; justify-content: center }
.stock > div, .sim-metrics > div, .winnings > div {
  background: var(--inset);
  border: 1px solid var(--line);
  padding: 12px;
  border-radius: 14px;
}
.stock > div { display: grid; text-align: center; font-weight: 700; gap: 4px; padding: 8px }
.emoji { font-size: 23px; vertical-align: middle; margin-right: 4px }
.stock small, .listing span:last-of-type { color: var(--vp-c-text-2); font-size: 13px; font-weight: 500 }
.market button:not(.action) { font-size: 14px; min-height: 36px; border-radius: 9px; background: var(--crimson); color: #fff }
.market button:disabled { background: var(--line); color: var(--vp-c-text-2) }
.shop { display: flex; flex-direction: column }
.listing { flex: 1; min-height: 50px }
.listing span:last-of-type { margin-left: auto }
.listing button { padding-inline: 18px; margin-left: 6px }

/* Activity history and independent simulation */
.logbook, .console-log { overflow-y: auto; scrollbar-width: thin; scrollbar-color: #8a92a785 transparent }
.logbook { max-height: 360px; background: var(--inset); border-radius: 14px; padding: 0 14px; margin-bottom: 22px }
.log-entry { display: grid; grid-template-columns: auto auto 1fr; gap: 10px; align-items: center; padding: 12px 0; font-size: 14px }
.log-entry time, .empty { color: var(--vp-c-text-2) }
.log-entry time { font-size: 13px }
.newyear-event-container .empty { text-align: center; padding: 26px 12px; font-size: 14px }
.winnings { gap: 10px }
.simulator p { margin-top: 5px; font-size: 14px }
.simulator .action { width: auto; padding-inline: 24px }
.sim-metrics > div { color: var(--vp-c-text-2); font-size: 14px; font-weight: 600; padding: var(--gap) }
.sim-metrics strong { display: block; margin-top: 4px; font-size: clamp(20px, 2.5cqw, 30px) }
.terminal {
  margin-top: var(--gap);
  background: #0c1423;
  border-radius: 16px;
  overflow: hidden;
  color: #daf0ff;
  border: 1px solid #ffffff30;
}
.terminal-head { background: #1e293d; padding: 12px 16px; font-size: 14px; font-weight: 700 }
.terminal-head span { margin-left: auto; font-size: 13px; color: #99f5cc }
.console-log { height: 255px; padding: 16px; font: 14px/1.7 Consolas, monospace; color: #91f4c7 }
.console-log > div { display: flex; gap: 4px 14px; margin-bottom: 8px }
.console-log time { color: #a3b7d4; white-space: nowrap }
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .action:enabled:hover, .market button:enabled:hover { transform: translateY(-2px); filter: brightness(1.08) }
  .sign:hover { transform: translateY(-3px); box-shadow: 0 6px 15px -7px color-mix(in srgb, var(--tone) 40%, transparent) }
}
@media (prefers-reduced-motion: reduce) {
  .running { animation: none }
  .newyear-event-container button, .progress div, .sign { transition: none }
}

@container (max-width: 910px) {
  .festival { grid-template-columns: 370px 1fr 246px; padding-inline: 24px }
  .festival-copy p { font-size: 14px }
  .period { font-size: 12px; padding-inline: 9px }
  .clock-head .pill { padding-inline: 8px }
  .metrics { grid-template-columns: 1fr 1fr 1.25fr }
  .metric { padding: 14px 16px }
  .expense, .collection { font-size: 13px }
  .sign { padding: 8px }
  .draw-actions .action { gap: 8px }
  .box-head, .box-head h2 { gap: 6px }
  .box-head h2 { font-size: 17px }
  .box-head .pill { font-size: 12px; padding-inline: 8px }
  .box-icon { width: 34px; height: 34px }
}
@container (max-width: 755px) {
  .festival { grid-template-columns: minmax(0, 1fr) 29%; padding: 22px; row-gap: 16px }
  .festival h1 { font-size: clamp(34px, 7cqw, 46px) }
  .period { margin-top: 10px }
  .clock { grid-column: 1 / -1; display: flex; align-items: center; gap: 18px }
  .clock-head { flex-direction: column; margin: 0 }
  .digits { flex: 1 }
  .digits div { padding-block: 6px }
  .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)) }
  .latest { grid-column: 1 / -1; display: flex; align-items: center; justify-content: start; gap: 14px; padding-block: 10px }
  .caption { flex-shrink: 0 }
  .event-tabs-wrap :deep(.liquid-segmented-host) {
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    padding: 12px 10px;
    margin: -8px -10px;
  }
  .event-tabs-wrap :deep(.liquid-segmented-host)::-webkit-scrollbar { display: none }
  .two-cols { grid-template-columns: minmax(0, 1fr) }
  .scroll { padding-block: 23px; gap: 10px }
  .draw-actions { grid-template-columns: repeat(2, minmax(0, 1fr)); margin-bottom: 18px }
  .draw-actions .action { padding: 10px 4px }
  .sign { padding: 10px 12px }
  .market button:not(.action) { min-height: 42px }
  .listing { min-height: 56px }
}
@container (max-width: 556px) {
  .festival { grid-template-columns: minmax(0, 1fr); padding: 20px; row-gap: 10px }
  .festival h1 { font-size: clamp(30px, 8cqw, 40px); margin: 16px 0 }
  .festival-copy p { max-width: 74% }
  .ram { position: absolute; width: 31%; max-width: 134px; top: 52px; right: 10px; margin: 0 }
  .badges { gap: 5px }
  .badges .pill, .clock-head .pill { font-size: 12px; padding: 4px 8px }
  .period { width: 100%; border-radius: 12px; padding: 6px; gap: 2px 4px }
  .clock { display: block }
  .clock-head { flex-direction: row; margin-bottom: 6px }
  .digits div { padding: 8px 0 5px; font-size: 12px }
  .metric { padding: 12px; border-radius: 16px }
  .latest { gap: 10px; padding-block: 9px; font-size: 14px }
  .expense, .collection { flex-direction: column; align-items: start; gap: 4px }
  .progress { width: 100%; flex: none; margin: 6px 0 }
  .section-head { gap: 6px }
  .section-head > span:not(.pill) { font-size: 12px }
  .log-entry { grid-template-columns: auto 1fr; justify-items: start; gap: 6px }
  .log-entry span:last-child { grid-column: 1 / -1 }
  .simulator .action { width: 100%; margin-top: 6px }
  .sim-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)) }
  .sim-metrics div:first-child { grid-column: 1 / -1 }
  .console-log > div { flex-direction: column }
}
@container (max-width: 400px) {
  .metric strong { font-size: clamp(18px, 6cqw, 24px) }
  .box-head { display: grid; grid-template-columns: auto 1fr; gap: 4px 10px }
  .box-icon { grid-row: span 2; width: 44px; height: 44px }
  .box-head > .pill { margin: 0; justify-self: start }
  .quantity { flex-direction: column; gap: 4px }
  .quantity .pill { min-width: 42px; font-size: 12px; padding: 2px 6px }
}
@container (max-width: 380px) {
  .festival { padding: 18px 14px }
  .badges .pill, .clock-head .pill { padding-inline: 6px }
  .reset, .clock-head .pill { font-size: 12px }
  .event-tabs-wrap :deep(.pure-liquid-seg__btn) { font-size: 13px }
  .sign { padding: 8px 6px }
  .odds { font-size: 12px }
  .stock > div { padding: 6px 3px }
  .newyear-event-container .hint { align-items: start }
  .draw-actions .action { gap: 5px; font-size: 16px }
}
@container (max-width: 325px) {
  .seal { display: none }
  .ram { width: 28%; top: 48px }
  .festival-copy p { max-width: none; font-size: 13px }
  .event-tabs-wrap :deep(.pure-liquid-seg__btn) { font-size: 12px }
  .latest { display: grid; gap: 4px }
}
</style>
