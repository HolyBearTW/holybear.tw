<script setup lang="ts">
import { onMounted, onUnmounted, ref, useId } from 'vue'
import { vGlass } from '../../theme/fuwari/utils/liquidGlass'

const sparkleId = 'hb-hero-sparkle-' + useId()

defineProps<{
  en: boolean
  logo: string
  has3dScene: boolean
  themeId: string
}>()

const emit = defineEmits<{
  (e: 'explore'): void
  (e: 'roam'): void
}>()

const scrolled = ref(false)
function updateGuide() {
  scrolled.value = window.scrollY > 8
}
onMounted(() => {
  updateGuide()
  window.addEventListener('scroll', updateGuide, { passive: true })
})
onUnmounted(() => window.removeEventListener('scroll', updateGuide))

const lines = [
  ['不只是靜態頁面，', 'More than a static site,'],
  ['而是一座隨日夜呼吸的 3D 基地。', 'a living 3D base that breathes from dawn to starlight.'],
  ['從楓之谷戰力試算，到日常寫作與轉碼工具，', 'From MapleStory combat analysis to everyday writing tools,'],
  ['每個細節，都為流暢手感而打磨。', 'every interaction is tuned to feel effortless.']
]
</script>

<template>
  <section class="hb-hero-stage">
    <div class="hb-hero-brand hb-hero-reveal">
      <img class="no-zoom" :data-season="themeId" :src="logo" width="36" height="36" alt="">
      HOLYBEAR.TW
    </div>
    <div class="hb-hero-title-wrap">
      <h1 :lang="en ? 'en' : 'zh-Hant'" :aria-label="en ? `HolyBear's Secret Base` : '聖小熊的秘密基地'">
        <span class="hb-hero-title-mask" aria-hidden="true">
          <span class="hb-hero-title-line">{{ en ? "HolyBear's" : '聖小熊的' }}</span>
        </span>
        <span class="hb-hero-tail" aria-hidden="true">
          <span class="hb-hero-title-mask">
            <span class="hb-hero-title-line">{{ en ? 'Secret Base' : '秘密基地' }}</span>
          </span>
          <svg class="hb-hero-sparkle" aria-hidden="true" viewBox="0 0 64 64">
            <defs>
              <radialGradient :id="sparkleId">
                <stop stop-color="#fff" />
                <stop offset=".46" stop-color="var(--sparkle-start, #00FFEE)" />
                <stop offset="1" stop-color="var(--sparkle-end, #8F70FF)" />
              </radialGradient>
            </defs>
            <g class="gem">
              <path :fill="`url(#${sparkleId})`" d="M27 3C30 26 31 28 51 32C31 35 30 38 27 61C24 38 23 35 3 32C23 28 24 26 27 3Z" />
              <path fill="#fff" opacity=".84" d="M27 12L28 31L44 32L28 33L27 52L26 33L10 32L26 31Z" />
            </g>
            <path class="satellite" :fill="`url(#${sparkleId})`" d="M53 2C54 10 55 11 61 12C55 13 54 14 53 22C52 14 51 13 45 12C51 11 52 10 53 2Z" />
            <circle class="dust" cx="8" cy="51" r="3" :fill="`url(#${sparkleId})`" />
          </svg>
        </span>
      </h1>
    </div>
    <p class="hb-hero-description hb-hero-lead hb-hero-reveal">
      <template v-if="en">Web tools, engineering notes, and a walkable 3D world crafted for players and builders.</template>
      <template v-else>為玩家與創作者打造的網頁工具、<span>技術紀錄</span>，以及一座能走進去的 3D 秘密基地。</template>
    </p>
    <div class="hb-hero-actions hb-hero-reveal">
      <button v-glass="'lens'" type="button" class="lg-glass hb-glass-cta hb-glass-primary" @click="emit('roam')">
        {{ has3dScene ? (en ? 'Enter 3D World' : '進入 3D 漫遊') : (en ? 'Launch 3D World' : '開啟 3D 魔法森林') }}
      </button>
      <button v-glass="'lens'" type="button" class="lg-glass hb-glass-cta" @click="emit('explore')">
        {{ en ? 'Explore ↓' : '向下探索 ↓' }}
      </button>
    </div>
    <button
      data-no-glass
      type="button"
      class="hb-hero-guide"
      :class="{ 'is-scrolled': scrolled }"
      :aria-label="en ? 'Scroll down to explore' : '向下捲動探索'"
      @click="emit('explore')"
    >
      <span class="hb-hero-guide-mouse" aria-hidden="true">
        <span class="hb-hero-guide-wheel" />
      </span>
      <span class="hb-hero-guide-label">SCROLL</span>
      <svg class="hb-hero-guide-chevron" aria-hidden="true" viewBox="0 0 14 8" fill="none">
        <path d="M1.5 1.5L7 6.5L12.5 1.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>
  </section>

  <section class="hb-vision-section">
    <div class="hb-vision-inner">
      <div class="hb-vision-eyebrow">DESIGNED FOR PLAY &amp; CRAFT</div>
      <p v-for="(line, index) in lines" :key="index" class="hb-vision-line">{{ line[en ? 1 : 0] }}</p>
      <div class="hb-vision-progress" aria-hidden="true"><div class="hb-vision-progress-bar" /></div>
    </div>
  </section>
</template>
