<template>
  <div class="giscus-comments-container">
    <div v-show="!giscusLoaded" class="giscus-comments-placeholder">
      <p>{{ placeholderText }}</p>
      <div class="spinner"></div>
    </div>

    <div v-show="giscusLoaded" ref="giscusContainer" v-glass class="giscus-actual-comments lg-glass">
    </div>
  </div>
</template>

<script setup>
import './article-interaction.css'
import { vGlass } from '../theme/fuwari/utils/liquidGlass'
import { ref, onMounted, onUnmounted, nextTick, watch, computed } from 'vue'
import { useRoute, useData } from 'vitepress'

const props = defineProps({
  reactionsEnabled: { type: Boolean, default: true },
  inputPosition: { type: String, default: 'bottom' }
})

const giscusLoaded = ref(false)
const giscusContainer = ref(null)
const route = useRoute()
const { lang } = useData()

const giscusTheme = ref('light')
let appearanceObserver
const giscusLang = computed(() => lang.value.startsWith('en') ? 'en' : 'zh-TW')

// 多語系 placeholder
const placeholderText = computed(() =>
  giscusLang.value === 'en' ? 'Loading comments...' : '正在載入留言...'
)

// 注入 giscus script 的方法（可重複調用）
function loadGiscus() {
  if (!import.meta.env.SSR) {
    if (giscusContainer.value) {
      giscusContainer.value.innerHTML = '' // 先清空舊 iframe
      const script = document.createElement('script')
      script.src = 'https://giscus.app/client.js'
      script.setAttribute('data-repo', 'HolyBearTW/holybear.tw')
      script.setAttribute('data-repo-id', 'R_kgDOJmguVg')
      script.setAttribute('data-category', 'General')
      script.setAttribute('data-category-id', 'DIC_kwDOJmguVs4Cqo90')
      script.setAttribute('data-mapping', 'pathname')
      script.setAttribute('data-strict', '0')
      script.setAttribute('data-reactions-enabled', props.reactionsEnabled ? '1' : '0')
      script.setAttribute('data-emit-metadata', '0')
      script.setAttribute('data-input-position', props.inputPosition)
      script.setAttribute('data-theme', giscusTheme.value)
      script.setAttribute('data-lang', giscusLang.value) // 動態語言
      script.setAttribute('crossorigin', 'anonymous')
      script.async = true
      giscusContainer.value.appendChild(script)
      giscusLoaded.value = true
    }
  }
}

// 等父層套用佈景。聖誕節會直接設定 html.dark，保留使用者原本的明暗偏好。
onMounted(async () => {
  await nextTick()
  // Giscus runs on HTTPS and cannot fetch CSS from the browser's loopback network.
  const local = import.meta.env.DEV || location.protocol !== 'https:'
  const themes = {
    light: new URL('/giscus/light.css', location.origin).href,
    dark: new URL('/giscus/dark.css', location.origin).href,
  }
  if (local) {
    const [glass, light, dark] = await Promise.all(['glass', 'light', 'dark'].map(async name =>
      (await fetch('/giscus/' + name + '.css')).text()
    ))
    if (!giscusContainer.value) return
    for (const [mode, css] of Object.entries({ light, dark })) {
      themes[mode] = 'data:text/css;charset=utf-8,' + encodeURIComponent(css.replace('@import url("./glass.css");', glass))
    }
  }
  const root = document.documentElement
  const syncAppearance = () => {
    const mode = root.classList.contains('dark') ? 'dark' : 'light'
    giscusTheme.value = themes[mode]
  }
  syncAppearance()
  appearanceObserver = new MutationObserver(syncAppearance)
  appearanceObserver.observe(root, { attributes: true, attributeFilter: ['class'] })
  loadGiscus()
})

onUnmounted(() => appearanceObserver?.disconnect())

// 監聽路由變化，切換文章時重新載入 giscus
watch(() => route.path, () => {
  giscusLoaded.value = false
  loadGiscus()
})

// 監聽 dark mode 變化，動態切換主題
watch(giscusTheme, (theme) => {
  const iframe = giscusContainer.value?.querySelector('iframe.giscus-frame')
  iframe?.contentWindow?.postMessage({ giscus: { setConfig: { theme } } }, 'https://giscus.app')
})

// 監聽語言變化，切換時重新載入 giscus
watch(giscusLang, () => {
  giscusLoaded.value = false
  loadGiscus()
})
</script>

<style scoped>
.giscus-comments-container {
  margin-top: 1rem;
  min-height: 200px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  width: 100%;
  position: relative;
}

.giscus-comments-placeholder {
  width: 100%;
  height: 100%;
  min-height: 10rem;
  text-align: center;
  color: var(--vp-c-text-2);
  font-size: 0.9rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  z-index: 1;
}

.giscus-actual-comments {
  width: 100%;
  padding: clamp(10px, 2vw, 18px);
  border-radius: 24px;
  overflow: clip;
  --lg-glass-fill: color-mix(in srgb, var(--vp-c-bg) 28%, transparent);
  --lg-glass-blur: 4px;
  box-shadow: var(--hb-button-edge), inset 0 2px 2px #ffffff66;
  background-image: radial-gradient(ellipse 38% 6px at var(--lg-mx, 20%) 0, #ffffffd0, transparent),
    radial-gradient(ellipse 46% 10px at calc(100% - var(--lg-mx, 20%)) 100%, #87eaff85, transparent);
}

.spinner {
  border: 4px solid var(--vp-c-divider);
  border-left-color: var(--vp-c-brand-1);
  border-radius: 50%;
  width: 40px;
  height: 40px;
  animation: spin 1s linear infinite;
  margin: 10px auto;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
