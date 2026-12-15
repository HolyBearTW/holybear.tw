<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

// 與 config.mts 的首屏 boot frame 使用同一個網址，直接沿用已載入的圖片。
const loadingOrbUrl = '/animations/holy-bear-orb-navbar.webp'

const isVisible = ref(true)
const props = defineProps<{ disabled?: boolean }>()
const frameElement = ref<HTMLElement>()
const isRouteLoading = ref(false)
const isLeaving = ref(false)
const areInitialVisualsReady = ref(false)
let previousBodyOverflow = ''
let previousDocumentOverflow = ''
let routeShowTimer: number | undefined
let routeSafetyTimer: number | undefined
let routeHideTimer: number | undefined
let pageEnterTimer: number | undefined
let routeLoadingPending = false
let initialSafetyTimer: number | undefined
let initialLoadHandler: (() => void) | undefined
let dismissFrame: number | undefined
let initialLoadingFinished = false
let pageScrollLocked = false

function restorePageScroll() {
  if (pageScrollLocked) {
    document.body.style.overflow = previousBodyOverflow
    document.documentElement.style.overflow = previousDocumentOverflow
    pageScrollLocked = false
  }
  document.body.classList.remove('holy-bear-loading-active')
  document.documentElement.classList.remove('holy-bear-loading-active')
  window.dispatchEvent(new CustomEvent('holybear-loading-overlay-hidden'))
}

function lockPageScroll() {
  if (pageScrollLocked) return
  pageScrollLocked = true
  previousBodyOverflow = document.body.style.overflow
  previousDocumentOverflow = document.documentElement.style.overflow
  document.body.style.overflow = 'hidden'
  document.documentElement.style.overflow = 'hidden'
  document.body.classList.add('holy-bear-loading-active')
  document.documentElement.classList.add('holy-bear-loading-active')
}

function clearRouteTimers() {
  if (routeShowTimer) window.clearTimeout(routeShowTimer)
  if (routeSafetyTimer) window.clearTimeout(routeSafetyTimer)
  if (routeHideTimer) window.clearTimeout(routeHideTimer)
  routeShowTimer = undefined
  routeSafetyTimer = undefined
  routeHideTimer = undefined
}

function triggerPageEnter(isRouteNavigation = false) {
  if (pageEnterTimer) window.clearTimeout(pageEnterTimer)
  document.body.classList.remove('holy-bear-page-enter', 'holy-bear-route-enter')
  void document.body.offsetWidth

  window.requestAnimationFrame(() => {
    document.body.classList.add('holy-bear-page-enter')
    document.body.classList.toggle('holy-bear-route-enter', isRouteNavigation)
    window.dispatchEvent(new CustomEvent('holybear-loading-complete'))
    pageEnterTimer = window.setTimeout(() => {
      document.body.classList.remove('holy-bear-page-enter', 'holy-bear-route-enter')
      pageEnterTimer = undefined
    }, 1400)
  })
}

function startRouteLoading() {
  if (props.disabled) return
  clearRouteTimers()
  if (pageEnterTimer) window.clearTimeout(pageEnterTimer)
  pageEnterTimer = undefined
  document.body.classList.remove('holy-bear-page-enter', 'holy-bear-route-enter')
  routeLoadingPending = true
  isLeaving.value = false

  // 站內頁面若能在一秒內完成，不打斷使用者，也不顯示載入動畫。
  routeShowTimer = window.setTimeout(() => {
    if (!routeLoadingPending) return

    if (!isVisible.value) {
      isRouteLoading.value = true
      isVisible.value = true
      lockPageScroll()
    }
  }, 1000)
  routeSafetyTimer = window.setTimeout(finishRouteLoading, 12000)
}

function handleInternalNavigation(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

  const target = event.target as HTMLElement | null
  const link = target?.closest('a')
  if (!link || link.target === '_blank' || link.hasAttribute('download')) return

  const url = new URL(link.href, window.location.href)
  if (url.origin !== window.location.origin) return

  const isSameDocument = url.pathname === window.location.pathname && url.search === window.location.search
  if (isSameDocument) return

  startRouteLoading()
}

function finishRouteLoading() {
  if (props.disabled) {
    window.dispatchEvent(new CustomEvent('holybear-loading-complete'))
    return
  }
  if (!routeLoadingPending) return

  routeLoadingPending = false
  clearRouteTimers()
  if (!isVisible.value) {
    triggerPageEnter(true)
    return
  }

  isLeaving.value = true
  triggerPageEnter(initialLoadingFinished)
  routeHideTimer = window.setTimeout(() => {
    isVisible.value = false
    initialLoadingFinished = true
    restorePageScroll()
  }, 360)
}

function dismissLoadingFrame() {
  clearRouteTimers()
  if (initialSafetyTimer) window.clearTimeout(initialSafetyTimer)
  if (initialLoadHandler) window.removeEventListener('load', initialLoadHandler)
  if (dismissFrame) window.cancelAnimationFrame(dismissFrame)
  if (pageEnterTimer) window.clearTimeout(pageEnterTimer)
  routeLoadingPending = false
  initialLoadingFinished = true
  isVisible.value = false
  document.getElementById('holy-bear-boot-frame')?.remove()
  document.documentElement.classList.remove('holy-bear-booting')
  document.body.classList.remove('holy-bear-page-enter', 'holy-bear-route-enter')
  restorePageScroll()
  dismissFrame = window.requestAnimationFrame(() => {
    dismissFrame = undefined
    window.dispatchEvent(new CustomEvent('holybear-loading-complete'))
  })
}

watch(() => props.disabled, disabled => { if (disabled) dismissLoadingFrame() })

onMounted(() => {
  document.addEventListener('click', handleInternalNavigation, true)
  window.addEventListener('holybear-route-loading-start', startRouteLoading)
  window.addEventListener('holybear-route-loading-finish', finishRouteLoading)
  if (props.disabled) { dismissLoadingFrame(); return }
  lockPageScroll()

  // 首次進站不再使用固定時間關閉；內容完成後才退場，慢速裝置不會露出空白頁。
  routeLoadingPending = true
  // Keep the server-rendered frame visible until Vue has rendered the same visuals.
  areInitialVisualsReady.value = true
  void nextTick(() => {
    const bootFrame = document.getElementById('holy-bear-boot-frame')
    // 延續首屏動畫進度，交接時光點不會跳回起點。
    const bootAnimations = bootFrame?.getAnimations({ subtree: true }) ?? []
    frameElement.value?.getAnimations({ subtree: true }).forEach((animation, index) => {
      animation.currentTime = bootAnimations[index]?.currentTime ?? 0
    })
    bootFrame?.remove()
    document.documentElement.classList.remove('holy-bear-booting')
  })

  const requestInitialFinish = () => {
    const path = window.location.pathname.replace(/\/$/, '')
    // 此頁會在 React 主畫面實際掛載後自行送出完成事件。
    if (path !== '/maplestory') finishRouteLoading()
  }

  initialLoadHandler = requestInitialFinish
  if (document.readyState === 'complete') {
    window.requestAnimationFrame(() => window.requestAnimationFrame(requestInitialFinish))
  } else {
    window.addEventListener('load', requestInitialFinish, { once: true })
  }

  // 個別外部資源失敗時仍要讓使用者取回頁面操作權。
  initialSafetyTimer = window.setTimeout(finishRouteLoading, 12000)
})

onUnmounted(() => {
  clearRouteTimers()
  if (initialSafetyTimer) window.clearTimeout(initialSafetyTimer)
  if (initialLoadHandler) window.removeEventListener('load', initialLoadHandler)
  if (dismissFrame) window.cancelAnimationFrame(dismissFrame)
  if (pageEnterTimer) window.clearTimeout(pageEnterTimer)
  document.body.classList.remove('holy-bear-page-enter', 'holy-bear-route-enter')
  document.documentElement.classList.remove('holy-bear-booting')
  document.removeEventListener('click', handleInternalNavigation, true)
  window.removeEventListener('holybear-route-loading-start', startRouteLoading)
  window.removeEventListener('holybear-route-loading-finish', finishRouteLoading)
  restorePageScroll()
})
</script>

<!-- 樣式內嵌於 config.mts 的 earlyLoadingStyle，與首屏 boot frame 共用。 -->
<template>
  <div
    ref="frameElement"
    v-show="isVisible && areInitialVisualsReady"
    class="brand-loading-frame"
    :class="{ 'is-route-loading': isRouteLoading, 'is-leaving': isLeaving }"
    aria-hidden="true"
  >
    <div v-if="areInitialVisualsReady" class="brand-loading-stage">
      <div class="brand-loading-emblem">
        <span class="brand-loading-orbit"></span>
        <img class="brand-loading-orb" :src="loadingOrbUrl" width="112" height="112" decoding="sync" fetchpriority="high" alt="" />
      </div>
      <div class="brand-loading-wordmark">HOLYBEAR<span>.TW</span></div>
    </div>
  </div>
</template>
