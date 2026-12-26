<script setup lang="ts">
import { computed, defineAsyncComponent, onErrorCaptured, ref } from 'vue'

const props = defineProps<{ english: boolean; henesys: boolean; flight: boolean }>()
const MapleForest = defineAsyncComponent(() => import('./MapleForest.vue'))
const state = ref<'loading' | 'ready' | 'fallback'>('loading')
const flying = computed(() => state.value === 'loading' || (props.flight && state.value === 'ready'))
onErrorCaptured(() => {
  if (state.value === 'loading') state.value = 'fallback'
})
</script>

<template>
  <div id="maple-scene-host" :class="{ 'forest-mist': state === 'fallback' }"></div>
  <Transition name="forest-flight">
    <div v-if="flying" class="forest-flight" aria-hidden="true"></div>
  </Transition>
  <Transition name="forest-loading-hint">
    <div v-if="flying" class="forest-loading-hint" role="status">
      <img src="/themes/sunset-sky-city/ship-still.webp" width="800" height="760" alt="" />
      {{ henesys ? (english ? 'Flying to Henesys…' : '正在飛往弓箭手村…') : (english ? 'Flying to Ellinia Forest…' : '正在飛往魔法森林…') }}
    </div>
  </Transition>
  <MapleForest :henesys="henesys" @ready="state = 'ready'" @unavailable="state = 'fallback'" />
</template>

<style scoped>
.forest-flight, .forest-mist {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
}
.forest-flight {
  overflow: hidden;
  background: linear-gradient(var(--flight-tint, transparent), var(--flight-tint, transparent)),
    url('/themes/sunset-sky-city/sunset-panorama.webp') center / cover,
    linear-gradient(#565284, #b88594 38%, #fdd98e);
}
.forest-loading-hint img {
  width: 78px;
  height: auto;
  margin: -27px 0 -10px -26px;
  flex: none;
}
@media (min-width: 1024px) {
  body:has(.astra) .forest-loading-hint img {
    position: absolute;
    bottom: 54vh;
    right: 50%;
    margin: 0;
    width: min(17vw, 28vh);
  }
}
.forest-flight::after {
  content: '';
  position: absolute;
  inset: auto -6% -2%;
  height: 23%;
  background: url('/themes/sunset-sky-city/intro-cloud-band.webp') center bottom / cover no-repeat;
}
html.dark .forest-flight {
  --flight-tint: #19183952;
}
.forest-mist {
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
  border: 1px solid #ffe6bb66;
  border-radius: 99px;
  background: #29233def;
  color: #fffbf3;
  box-shadow: 0 5px 22px #031e2933;
  font-size: 14px;
  letter-spacing: .04em;
  white-space: nowrap;
  pointer-events: none;
}
@media (prefers-reduced-motion: no-preference) {
  .forest-loading-hint img {
    animation: var(--village-flight, none);
  }
  html:not(.holy-bear-constrained-device) .forest-flight::after {
    animation: forest-drift 10s ease-in-out infinite alternate;
  }
  .forest-flight-leave-active, .forest-loading-hint-leave-active { transition: opacity .3s }
  .forest-flight-leave-to, .forest-loading-hint-leave-to { opacity: 0 }
}
@keyframes forest-drift { from { transform: translateX(4%) } to { transform: translateX(-4%) } }
</style>
