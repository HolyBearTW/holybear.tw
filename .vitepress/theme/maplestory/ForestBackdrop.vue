<script setup lang="ts">
import { computed, defineAsyncComponent, onErrorCaptured, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'

const props = defineProps<{ english: boolean; henesys: boolean; flight: boolean }>()
const MapleForest = defineAsyncComponent(() => import('./MapleForest.vue'))
const state = ref<'loading' | 'ready' | 'fallback'>('loading')
const flying = computed(() => state.value === 'loading' || (props.flight && state.value === 'ready'))
onErrorCaptured(() => {
  if (state.value === 'loading') state.value = 'fallback'
})
const { isDark } = useData()
onMounted(() => {
  watch(isDark, dark => {
    const classes = document.documentElement.classList
    const ready = dark ? 'hb-ship-frames-night-ready' : 'hb-ship-frames-day-ready'
    if (classes.contains(ready) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const img = new Image()
    img.onload = async () => {
      try { await img.decode?.() } catch { return }
      classes.add('hb-ship-frames-ready', ready)
    }
    img.src = dark ? '/themes/upon-the-sky/ship-frames-night.webp' : '/themes/upon-the-sky/ship-frames-day.webp'
  }, { immediate: true })
})
</script>

<template>
  <div id="maple-scene-host" :class="{ 'forest-mist': state === 'fallback' }"></div>
  <Transition name="forest-flight">
    <div v-if="flying" class="forest-flight" aria-hidden="true">
      <div class="forest-flight-stars"></div>
      <div class="forest-flight-sea"></div>
    </div>
  </Transition>
  <Transition name="forest-loading-hint">
    <div v-if="flying" class="forest-loading-hint" role="status">
      <span class="forest-loading-ship" aria-hidden="true"></span>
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
  --islands: url('/themes/upon-the-sky/floating-islands-day.webp');
  overflow: hidden;
  background:
    url('/themes/upon-the-sky/sun/desert-sun-22.png') left calc(78vw - 27vmin) top calc(22vh - 27vmin) / 54vmin no-repeat,
    radial-gradient(circle 23vmin at 78% 22%, #fff1aecc, transparent),
    linear-gradient(#3366cc, #559edf 48%, #a0e1eb 75%);
}
html.dark .forest-flight {
  --islands: url('/themes/upon-the-sky/floating-islands-night.webp');
  background:
    url('/themes/upon-the-sky/night/moon.png') left calc(78vw - 13vmin) top calc(22vh - 13vmin) / 26vmin no-repeat,
    linear-gradient(#06091e, #232b5c 42%, #49548d 67%, #15294e);
}
html.dark .forest-flight-stars {
  position: absolute;
  inset: 0 0 38%;
  background: url('/themes/upon-the-sky/night/stars-0.png') repeat;
  mask-image: linear-gradient(#000 72%, transparent);
}
.forest-flight-sea {
  position: absolute;
  inset: 43% 0 0;
  background: url('/themes/upon-the-sky/back/grassySoil-1.png') center top / auto 100% repeat-x;
}
html.dark .forest-flight-sea {
  background-image: url('/themes/upon-the-sky/back/grassySoil-1-night.png');
  opacity: .36;
}
.forest-flight::before {
  content: '';
  position: absolute;
  z-index: 1;
  inset: 58% 3% auto;
  aspect-ratio: 1929 / 229;
  translate: 0 -50%;
  background: var(--islands) center / contain no-repeat;
}
/* On portrait screens keep both ends of the banner in view at a larger scale. */
@media (orientation: portrait) {
  .forest-flight::before {
    aspect-ratio: 1929 / calc(229 * 1.65);
    background-image: var(--islands), var(--islands);
    background-position: left, right;
    background-size: 165% auto;
  }
}
html.dark .forest-loading-ship {
  --ship-still: url('/themes/upon-the-sky/ship-still-night.webp');
  --ship-frames: url('/themes/upon-the-sky/ship-frames-night.webp');
}
.forest-loading-ship {
  display: block;
  width: 78px;
  aspect-ratio: 256 / 243;
  margin: -27px 0 -10px -26px;
  flex: none;
  background: var(--ship-still, url('/themes/upon-the-sky/ship-still-day.webp')) center / contain no-repeat;
}
.forest-flight::after {
  content: '';
  position: absolute;
  z-index: 2;
  inset: auto -6% -9%;
  height: 34%;
  background: url('/themes/upon-the-sky/back/portTown-6.png') center bottom / auto 100% repeat-x;
}
html.dark .forest-flight::after {
  opacity: .2;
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
  left: calc(24px + env(safe-area-inset-left));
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
/* 窄螢幕的音樂提示與播放器會占用底部中央，讓整個膠囊一起避開。 */
@media (max-width: 1080px) {
  body:has(.theme-music-prompt, .music-container:not(.info-hidden)) .forest-loading-hint {
    bottom: calc(min(160px, 50vh) + env(safe-area-inset-bottom));
  }
  body:has(.music-container.play:not(.minimized, .info-hidden)) .forest-loading-hint {
    bottom: calc(min(216px, 50vh) + env(safe-area-inset-bottom));
  }
}
@media (prefers-reduced-motion: no-preference) {
  .forest-loading-ship {
    animation: var(--village-flight, village-flight 3.4s ease-in-out infinite alternate);
  }
  html.hb-ship-frames-day-ready:not(.dark) .forest-loading-ship,
  html.dark.hb-ship-frames-night-ready .forest-loading-ship {
    background-image: var(--ship-frames, url('/themes/upon-the-sky/ship-frames-day.webp'));
    background-position: 0% 0%;
    background-size: 800% 800%;
    animation: var(--village-flight, village-flight 3.4s ease-in-out infinite alternate), village-ship-frames 1.97s step-end infinite;
  }
  html:not(.holy-bear-constrained-device) .forest-flight::after {
    animation: forest-drift 18s ease-in-out infinite alternate;
  }
  html:not(.holy-bear-constrained-device) .forest-flight::before {
    animation: forest-islands 36s ease-in-out infinite alternate;
  }
  html.dark:not(.holy-bear-constrained-device) .forest-flight-stars {
    animation: forest-twinkle 2.8s ease-in-out infinite alternate;
  }
  .forest-flight-leave-active, .forest-loading-hint-leave-active { transition: opacity .3s }
  .forest-flight-leave-to, .forest-loading-hint-leave-to { opacity: 0 }
}
@keyframes forest-drift { from { transform: translateX(4%) } to { transform: translateX(-4%) } }
@keyframes forest-islands { from { transform: translateX(1.5%) } to { transform: translateX(-1.5%) } }
@keyframes forest-twinkle { from { opacity: .55 } to { opacity: 1 } }
</style>
