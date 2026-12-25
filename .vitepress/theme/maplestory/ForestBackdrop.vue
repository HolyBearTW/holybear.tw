<script setup lang="ts">
import { defineAsyncComponent, onErrorCaptured, ref } from 'vue'
import { Trees } from 'lucide-vue-next'

defineProps<{ english: boolean }>()
const MapleForest = defineAsyncComponent(() => import('./MapleForest.vue'))
const state = ref<'loading' | 'ready' | 'fallback'>('loading')
onErrorCaptured(() => {
  if (state.value === 'loading') state.value = 'fallback'
})
</script>

<template>
  <div id="maple-scene-host" :class="{ 'forest-mist': state !== 'ready' }"></div>
  <Transition name="forest-loading-hint">
    <div v-if="state === 'loading'" class="forest-loading-hint" role="status">
      <Trees :size="21" aria-hidden="true" />
      {{ english ? 'Loading Ellinia Forest…' : '正在載入魔法森林…' }}
    </div>
  </Transition>
  <MapleForest @ready="state = 'ready'" @unavailable="state = 'fallback'" />
</template>

<style scoped>
.forest-mist {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: radial-gradient(ellipse at 65% 10%, #c9e6ba, transparent 65%), linear-gradient(#77b5ad, #20544c);
}
html.dark .forest-mist {
  background: radial-gradient(ellipse at 65% 10%, #356d68, transparent 65%), linear-gradient(#152e40, #0b2729);
}
.forest-loading-hint {
  position: fixed;
  z-index: 35;
  bottom: calc(24px + env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 20px;
  border: 1px solid #baf5ce66;
  border-radius: 99px;
  background: #0b312dee;
  color: #f2fff6;
  box-shadow: 0 5px 22px #031e2933;
  font-size: 14px;
  letter-spacing: .04em;
  white-space: nowrap;
  pointer-events: none;
}
.forest-loading-hint svg { color: #c4f9a4 }
@media (prefers-reduced-motion: no-preference) {
  .forest-loading-hint svg { animation: forest-glow 1.4s ease-in-out infinite alternate }
  .forest-loading-hint-leave-active { transition: opacity .3s }
  .forest-loading-hint-leave-to { opacity: 0 }
}
@keyframes forest-glow {
  from { opacity: .5; transform: translateY(1px) }
  to { opacity: 1; transform: translateY(-2px) }
}
</style>
