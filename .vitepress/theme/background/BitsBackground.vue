<script lang="ts">
let webgl2: boolean | undefined
function canRender(theme: string) {
  if (theme === 'gridmotion' || theme === 'shapegrid') return true
  if (theme === 'aeroshards' || theme === 'shapewaves') return 'gpu' in navigator
  if (webgl2 === undefined) {
    const gl = document.createElement('canvas').getContext('webgl2')
    webgl2 = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return webgl2
}
</script>

<script setup lang="ts">
import { useData, withBase } from 'vitepress'
import { computed, onErrorCaptured, onMounted, onUnmounted, ref } from 'vue'
import { bitThemes, type BitId } from './bitThemes'
import { useBackdropActivity } from './backdropThrottle'

useBackdropActivity()

const props = defineProps<{ theme: string; constrained: boolean }>()
const { isDark } = useData()
const choice = computed(() => bitThemes[props.theme as BitId])
const options = computed(() => choice.value.options(!isDark.value))
const preference = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
const reduced = ref(preference?.matches ?? true)
const failed = ref(false)
const motion = computed(() => !props.constrained && !reduced.value && !failed.value && canRender(props.theme))
function updateMotion() {
  reduced.value = preference?.matches ?? true
}
onMounted(() => preference?.addEventListener('change', updateMotion))
onUnmounted(() => preference?.removeEventListener('change', updateMotion))
onErrorCaptured(error => {
  console.warn('Unable to render background', props.theme, error)
  failed.value = true
  return false
})
</script>

<template>
  <div class="hb-bits" aria-hidden="true">
    <img v-if="!motion" class="still no-zoom" :src="withBase('/theme-previews/' + theme + '.webp')" alt="" />
    <component v-else :is="choice.component" class="scene"
      v-bind="options" @error="failed = true" />
  </div>
</template>

<style scoped>
.hb-bits {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  overflow: hidden;
  background: white;
}
html.dark .hb-bits { background: #0b0b0c }
.still { width: 100%; height: 100%; object-fit: cover }
html:not(.dark) .still { opacity: .25 }
.scene { width: 100%; height: 100%; pointer-events: none }
</style>
