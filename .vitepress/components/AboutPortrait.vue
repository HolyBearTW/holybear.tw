<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowDown, ArrowUpRight, ArrowRight } from 'lucide-vue-next'
import halloweenTechIslandAvatarUrl from '../theme/background/assets/halloween/halloween-tech-island-character.png?url'
import { THEME_CHANGE_EVENT, THEME_STORAGE_KEY } from '../theme/background/themes'

const isHalloweenSelected = () => {
  if (typeof document === 'undefined') return false
  if (
    document.body.classList.contains('theme-halloween') ||
    document.documentElement.dataset.backgroundTheme === 'halloween'
  ) {
    return true
  }
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'halloween'
  } catch {
    return false
  }
}

const isHalloweenTheme = ref(isHalloweenSelected())

const updateSeasonalAvatar = (event: Event) => {
  isHalloweenTheme.value = (event as CustomEvent<{ theme?: string }>).detail?.theme === 'halloween'
}

onMounted(() => {
  isHalloweenTheme.value = isHalloweenSelected()
  window.addEventListener(THEME_CHANGE_EVENT, updateSeasonalAvatar)
})

onBeforeUnmount(() => {
  window.removeEventListener(THEME_CHANGE_EVENT, updateSeasonalAvatar)
})
defineProps<{ en?: boolean }>()
</script>

<template>
  <header class="portrait">
    <div class="art">
      <img class="no-zoom" :src="isHalloweenTheme ? halloweenTechIslandAvatarUrl : '/holybear.png'"
        :alt="en ? 'HolyBear character artwork' : '聖小熊人物形象圖'" width="2528" height="1684" fetchpriority="high" />
    </div>
    <div class="intro">
      <div class="byline"><i /> HOLYBEAR.TW <span>/</span> TAIWAN</div>
      <h1 :class="{ english: en }"><span>{{ en ? 'HolyBear' : '聖小熊' }}</span><b aria-hidden="true">.</b></h1>
      <p>{{ en ? 'I build Android mods and web tools for players, then write about how they work.' : '我做 Android 模組、寫遊戲工具，也把一路踩過的坑，整理成技術筆記。' }}</p>
      <div class="links">
        <a :href="en ? '/en/mod' : '/mod'">{{ en ? 'My work' : '瀏覽我的作品' }} <ArrowRight :size="17" /></a>
        <a href="https://github.com/HolyBearTW" target="_blank" rel="noopener">GitHub <ArrowUpRight :size="17" /></a>
      </div>
    </div>
    <nav :aria-label="en ? 'Sections' : '頁內導覽'">
      <a v-for="([id, zh, name], i) in [['story','我的故事','Story'],['work','創作領域','Work'],['process','開發流程','Process'],['contact','聯絡我','Contact']]"
        :key="id" :href="'#' + id" target="_self"><small>0{{ i + 1 }}</small>{{ en ? name : zh }}<ArrowDown :size="15" /></a>
    </nav>
  </header>
</template>

<style scoped>
.portrait {
  --aqua: #87f6e1;
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: 44% 56%;
  align-items: center;
  overflow: hidden;
  border-radius: 24px;
  color: #f7faff;
  background: radial-gradient(ellipse at 5% 0%, #12334a, transparent 53%), #09091a;
}
.portrait::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(#bcfaff0a 1px, transparent 1px), linear-gradient(90deg,#bcfaff0a 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: linear-gradient(130deg, black, transparent 65%);
  pointer-events: none;
}
.art {
  position: absolute;
  inset: 0 -6% 0 auto;
  width: 73%;
  z-index: -1;
  mask-image: linear-gradient(90deg,transparent,black 27%);
}
.portrait .art img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  margin: 0 !important;
  border-radius: 0;
}
.intro { padding: clamp(3.75rem,7vw,6rem) 0 clamp(4.5rem,8vw,7rem) clamp(1.5rem,5vw,5rem) }
.byline, .links, .portrait a { display: flex; align-items: center; gap: .65rem }
.byline, .portrait small {
  font: 600 12px/1.5 ui-monospace,monospace;
  letter-spacing: .14em;
  color: var(--aqua);
}
.byline i { width: 1.75rem; height: 2px; background: currentColor }
.byline span { opacity: .5 }
.portrait h1 {
  font-size: clamp(4rem,8.6vw,7.8rem) !important;
  line-height: 1.1 !important;
  letter-spacing: -.06em !important;
  margin: 1.4rem 0 1rem !important;
  font-weight: 900;
  white-space: nowrap;
  border: 0;
}
.portrait h1.english { font-size: clamp(3rem,6.6vw,6.3rem) !important }
.portrait h1 span { -webkit-text-fill-color: #fefcff }
.portrait h1 b { -webkit-text-fill-color: var(--aqua) }
.portrait .intro p { margin: 0 0 2rem; color: #d6e2ef !important; font-size: clamp(1rem,1.4vw,1.2rem); line-height: 1.8; max-width: 23em; text-wrap: pretty }
.portrait a { color: #f4f9ff !important; text-decoration: none !important; font-weight: 700; font-size: .93rem; transition: background var(--hb-motion-fast) }
.links { gap: 1rem; flex-wrap: wrap }
.links a { min-height: 46px; padding-inline: 1.15rem; border-radius: 999px; background: #ffffff12; box-shadow: inset 0 0 0 1px #ffffff47 }
@layer hb-cards {
  .portrait .links a:first-child { color: #092331 !important; text-shadow: none !important }
}
.links a:first-child { background: var(--aqua) }
.links a:hover { background: #ffffff30 }
.links a:first-child:hover { background: white }
.portrait nav {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(4,1fr);
  background: #0b1020ee;
  border-top: 1px solid #c5edff33;
}
.portrait nav a { padding: 1.25rem clamp(1rem,2.5vw,2.5rem); border-right: 1px solid #c5edff26 }
.portrait nav a:hover { background: #87f6e119 }
.portrait nav svg { margin-left: auto; color: var(--aqua) }
.portrait a:focus-visible { outline: 2px solid white; outline-offset: -4px }
@media (max-width: 800px) {
  .portrait { display: flex; flex-direction: column; align-items: stretch; border-radius: 18px }
  .art { position: relative; inset: auto; width: 100%; aspect-ratio: 1.5; mask-image: linear-gradient(black 78%,transparent) }
  .intro { padding: 0 1.3rem 1.6rem; margin-top: -.8rem }
  .byline { font-size: 10px }
  .portrait h1, .portrait h1.english { margin: .65rem 0 !important; font-size: clamp(2.5rem,12vw,4.5rem) !important }
  .portrait .intro p { font-size: .95rem; margin-bottom: 1rem }
  .links { gap: .5rem }
  .links a { padding-inline: .85rem; font-size: .84rem; gap: .3rem }
  .portrait nav { grid-template-columns: repeat(2,1fr) }
  .portrait nav a { padding: .85rem; font-size: .84rem; gap: .45rem; border-bottom: 1px solid #c5edff26 }
  .portrait nav a:nth-child(even) { padding-right: 2.75rem }
  .portrait nav svg { display: none }
}
@media (prefers-reduced-motion:no-preference) {
  .intro > * { animation: portrait-in .6s var(--hb-ease-out) backwards }
  .intro h1 { animation-delay: .09s }
  .intro p { animation-delay: .16s }
  .links { animation-delay: .23s }
  .portrait a svg { transition: translate var(--hb-motion-base) var(--hb-ease-out) }
  .portrait nav a:hover svg { translate: 0 3px }
  .links a:hover svg { translate: 3px 0 }
}
@keyframes portrait-in {
  from { opacity: 0; translate: 0 16px }
}
</style>
