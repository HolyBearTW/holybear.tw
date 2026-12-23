<script setup lang="ts">
import { useData, withBase } from 'vitepress'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { bitThemes, type BitId } from './bitThemes'

const props = defineProps<{ theme: string; constrained: boolean }>()
const { isDark } = useData()
const choice = computed(() => bitThemes[props.theme as BitId])
const original = computed(() => props.theme === 'liquidchrome' || props.theme === 'letterglitch')
const motion = ref(false)
const dpr = ref(1)
const options = computed(() => {
  const lightMode = !isDark.value
  // Keep the official Satin and Signature presets, including their pointer effects.
  if (original.value) return { lightMode }
  const ratio = dpr.value
  const base = { dpr: ratio, lightMode, intro: false, mouseInteraction: false }
  const passive = { dpr: ratio, lightMode, intro: false, interactive: false }
  switch (props.theme) {
    case 'orb': return { dpr: ratio, intro: false, followCursor: false, clickPulse: false, rotateOnHover: false,
      hoverIntensity: 0, speed: .55, colors: ['#9c43fe', '#4cc2e9', '#101499'], backgroundColor: lightMode ? '#f7faff' : '#080f20' }
    // Vue Bits Classic preset, including its original public/assets/demo/night-landscape.webp.
    case 'griddistortion': return { imageSrc: new URL('./bits/night-landscape.webp', import.meta.url).href }
    case 'dotfield': return { lightMode, intro: false, pattern: 'grid', dotRadius: 1.5, dotSpacing: 14,
      gradientFrom: '#5227FF', gradientTo: '#FF9FFC', maxDevicePixelRatio: ratio, holdToZoom: false }
    case 'grainient': return { ...passive, colors: ['#120f17', '#2a0f0a', '#9a3412', '#f97316', '#fed7aa'], speed: .48, grainAnimated: false, clickSwirl: false }
    case 'floatinglines': return { ...passive, linesGradient: ['#e945f5', '#ffffff'], animationSpeed: .5,
      parallax: false, clickSwirl: false, mixBlendMode: 'normal' }
    case 'topography': return { ...base, color: lightMode ? '#07576b' : '#4f7cff', speed: .15, parallax: 0, clickEffect: 'none', glitch: 0 }
    case 'lightpillar': return { lightMode, intro: false, interactive: false, clickPulse: false, quality: 'medium',
      topColor: '#5227FF', bottomColor: '#FF9FFC', rotationSpeed: .16, mixBlendMode: 'normal' }
    case 'magicrings': return { theme: lightMode ? 'light' : 'dark', maxDevicePixelRatio: ratio, color: '#A855F7', colorTwo: '#6366F1',
      speed: .48, followMouse: false, clickBurst: false, intro: false, parallax: 0 }
    case 'beams': return { ...base, speed: .55, quality: .65 }
    case 'softaurora': return { lightMode, intro: false, enableMouseInteraction: false, clickPulse: false,
      color1: '#f7f7f7', color2: '#e100ff', speed: .35 }
    case 'colorbends': return { colors: ['#A855F7'], speed: .12, mouseInfluence: 0, parallax: 0 }
    case 'ripplegrid': return { ...base, color: lightMode ? '#164b82' : '#ffffff', clickRipple: false, rippleSpeed: .62 }
    case 'prism': return { ...passive, timeScale: .28, resolution: .55 }
    case 'gradientblinds': return { lightMode, dpr: ratio, intro: false, gradientColors: ['#FF9FFC', '#5227FF'],
      clickEffect: 'none', spotlightOpacity: 0, hoverTilt: 0, speed: .45, mixBlendMode: 'normal' }
    case 'waves': return { ...base, lineColor: lightMode ? '#235886' : '#ffffff', speed: .55, clickRipple: false }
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
  <div class="hb-bits" :class="{ original }" aria-hidden="true">
    <div v-if="!original" class="sky" :style="{ background: choice.sky }" />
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
.hb-bits.original { background: white }
html.dark .hb-bits.original { background: black }
.hb-bits.original .scene { opacity: 1 }
.hb-bits.original::after { content: none }
</style>
