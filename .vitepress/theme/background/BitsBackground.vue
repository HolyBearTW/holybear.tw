<script setup lang="ts">
import { useData, withBase } from 'vitepress'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { bitThemes, type BitId } from './bitThemes'

const props = defineProps<{ theme: string; constrained: boolean }>()
const { isDark } = useData()
const choice = computed(() => bitThemes[props.theme as BitId])
const motion = ref(false)
const dpr = ref(1)
const options = computed(() => {
  const lightMode = !isDark.value
  const ratio = dpr.value
  const base = { dpr: ratio, lightMode, intro: false, mouseInteraction: false }
  switch (props.theme) {
    case 'aurora': return { ...base, colorStops: ['#58a6ff', '#35e3b9', '#9e71ff'], height: .72 }
    case 'darkveil': return { ...base, color: '#8366ff' }
    case 'silk': return { ...base, color: '#a88bc9' }
    case 'galaxy': return { ...base, clickWarp: false }
    case 'lightrays': return { lightMode, intro: false, maxDevicePixelRatio: ratio, followMouse: false, clickPulse: false, cursorShadow: false }
    case 'hyperspeed': return { theme: lightMode ? 'light' : 'dark', speed: .45, density: 42, lightSize: 1.7, trailLength: 1.65, glow: .9, interactive: false }
    case 'particles': return { lightMode, pixelRatio: ratio, intro: false, clickBurst: false, moveParticlesOnHover: false, particleCount: 220 }
    case 'liquidether': return { lightMode, maxDevicePixelRatio: ratio, resolution: .32, intensity: 1.5, clickBurst: false, colors: ['#458aff', '#8856ef', '#ee7bae'] }
    case 'dotgrid': return { dpr: ratio, dotSize: 4, gap: 17, clickShock: false, baseColor: lightMode ? '#45657e' : '#759abd', activeColor: lightMode ? '#09628c' : '#8affef' }
    case 'iridescence': return { mouseReact: false, clickSwirl: false, speed: .45, brightness: .94, saturation: 1.3, resolution: ratio / Math.min(2, window.devicePixelRatio || 1) }
    case 'threads': return { color: lightMode ? '#253488' : '#6be3ed', accentColor: lightMode ? '#08556f' : '#ccafff', speed: .45 }
    default: return base
  }
})
let preference: MediaQueryList
function updateMotion() {
  motion.value = !props.constrained && !preference.matches
}
function resize() {
  dpr.value = Math.min(1, Math.sqrt(1250000 / (window.innerWidth * window.innerHeight)))
}
onMounted(() => {
  preference = window.matchMedia('(prefers-reduced-motion: reduce)')
  preference.addEventListener('change', updateMotion)
  window.addEventListener('resize', resize)
  resize()
  updateMotion()
})
onUnmounted(() => {
  preference.removeEventListener('change', updateMotion)
  window.removeEventListener('resize', resize)
})
</script>

<template>
  <div class="hb-bits" aria-hidden="true">
    <div class="sky" :style="{ background: choice.sky }" />
    <img v-if="!motion" class="still no-zoom" :src="withBase('/theme-previews/' + theme + '.webp')" alt="" />
    <component v-else :is="choice.scene" class="scene"
      v-bind="options" />
  </div>
</template>

<style scoped>
.hb-bits {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  overflow: hidden;
  background: #f7faff;
}
.sky { position: absolute; inset: 0; opacity: .15 }
.still { width: 100%; height: 100%; object-fit: cover; opacity: .18 }
.scene { opacity: .32 }
html.dark .hb-bits { background: #080f20 }
html.dark .sky { opacity: .23 }
html.dark .still, html.dark .scene { opacity: .48 }
.hb-bits::after { content: ""; position: absolute; inset: 0; background: linear-gradient(#f7faff66, transparent 18%, transparent 78%, #f7faff66) }
html.dark .hb-bits::after { background: linear-gradient(#080f2077, transparent 18%, transparent 78%, #080f2077) }
</style>
