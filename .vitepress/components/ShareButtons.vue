<script setup>
import './article-interaction.css'
import { vGlass } from '../theme/fuwari/utils/liquidGlass'
import { computed, ref, onUnmounted } from 'vue'
import StatusToast from './StatusToast.vue'
import { useData } from 'vitepress'

const { page, title: siteTitle, lang } = useData()
const isEnglish = computed(() => lang.value?.toLowerCase().startsWith('en'))
const copied = ref(false)
const toast = ref(null)
let resetTimer
onUnmounted(() => clearTimeout(resetTimer))

const share = (platform) => {
  const url = window.location.href
  // Fix: Use document.title to avoid duplicate site title concatenation
  const title = document.title || (page.value.title + ' | ' + siteTitle.value)
  const links = {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`,
    threads: `https://threads.net/intent/post?text=${encodeURIComponent(title + ' ' + url)}`,
    line: `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}`
  }
  if (links[platform]) window.open(links[platform], '_blank', 'width=600,height=400')
}

const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(window.location.href)
    copied.value = true
    clearTimeout(resetTimer)
    resetTimer = setTimeout(() => { copied.value = false }, 2000)
  } catch {
    copied.value = false
    toast.value?.show(isEnglish.value ? 'Copy the link from the address bar.' : '無法複製，請從網址列手動複製連結。')
  }
}
</script>

<template>
  <div class="share-container">
    <StatusToast ref="toast" />
    <div class="share-wrapper">
      <div class="share-label">{{ isEnglish ? 'Share' : '分享文章' }}</div>
      <div class="share-items">
        <button v-glass @click="share('facebook')" class="lg-glass icon-btn fb" :title="isEnglish ? 'Share on Facebook' : '分享至 Facebook'">
          <svg viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
        </button>
        <button v-glass @click="share('twitter')" class="lg-glass icon-btn x" :title="isEnglish ? 'Share on X' : '分享至 Twitter'">
          <svg viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
        </button>
        <button v-glass @click="share('threads')" class="lg-glass icon-btn threads" :title="isEnglish ? 'Share on Threads' : '分享至 Threads'">
          <svg viewBox="0 0 192 192"><path d="M141.537 88.9883C140.71 88.5919 139.87 88.2104 139.019 87.8451C137.537 60.5382 122.616 44.905 97.5619 44.745C97.4484 44.7443 97.3355 44.7443 97.222 44.7443C82.2364 44.7443 69.7731 51.1409 62.102 62.7807L75.881 72.2328C81.6116 63.5383 90.6052 61.6848 97.2286 61.6848C97.3051 61.6848 97.3819 61.6848 97.4576 61.6855C105.707 61.7381 111.932 64.1366 115.961 68.814C118.893 72.2193 120.854 76.925 121.825 82.8638C114.511 81.6207 106.601 81.2385 98.145 81.7233C74.3247 83.0954 59.0111 96.9879 60.0396 116.292C60.5615 126.084 65.4397 134.508 73.775 140.011C80.8224 144.663 89.899 146.423 99.3323 146.423C111.79 145.74 121.563 140.987 128.381 132.296C133.559 125.696 136.834 117.143 138.28 106.366C144.217 109.949 148.617 114.664 151.047 120.332C155.179 129.967 155.42 145.8 142.501 158.708C131.182 170.016 117.576 174.908 97.0135 175.059C74.2042 174.89 56.9538 167.575 45.7381 153.317C35.2355 139.966 29.8077 120.682 29.6052 96C29.8077 71.3178 35.2355 52.0336 45.7381 38.6827C56.9538 24.4249 74.2039 17.11 97.0132 16.9405C119.988 17.1113 137.539 24.4614 149.184 38.788C154.894 45.8136 159.199 54.6488 162.037 64.9503L178.184 60.6422C174.744 47.9622 169.331 37.0357 161.965 27.974C147.036 9.60668 125.202 0.195148 97.0695 0H96.9569C68.8816 0.19447 47.2921 9.6418 32.7883 28.0793C19.8819 44.4864 13.2244 67.3157 13.0007 95.9325L13 96L13.0007 96.0675C13.2244 124.684 19.8819 147.514 32.7883 163.921C47.2921 182.358 68.8816 191.806 96.9569 192H97.0695C122.03 191.827 139.624 185.292 154.118 170.811C173.081 151.866 172.51 128.119 166.26 113.541C161.776 103.087 153.227 94.5962 141.537 88.9883ZM98.4405 129.507C88.0005 130.095 77.1544 125.409 76.6196 115.372C76.2232 107.93 81.9158 99.626 99.0812 98.6368C101.047 98.5234 102.976 98.468 104.871 98.468C111.106 98.468 116.939 99.0737 122.242 100.233C120.264 124.935 108.662 128.946 98.4405 129.507Z"/></svg>
        </button>
        <button v-glass @click="share('line')" class="lg-glass icon-btn line" :title="isEnglish ? 'Share on LINE' : '分享至 Line'">
          <svg viewBox="0 0 24 24"><path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/></svg>
        </button>
        <button v-glass @click="copyLink" class="lg-glass icon-btn copy" :title="copied ? (isEnglish ? 'Copied' : '已複製') : (isEnglish ? 'Copy link' : '複製連結')">
          <svg v-if="!copied" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.share-container {
  display: flex;
  width: 100%;
  margin: 32px 0 16px;
  justify-content: flex-end;
}

.share-wrapper {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 12px;
  width: fit-content;
  max-width: 100%;
}

.share-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.52);
  flex: 0 0 auto;
}

:global(html.dark) .share-label {
  color: rgba(244, 250, 255, 0.94);
  text-shadow: 0 1px 3px rgba(0, 6, 16, 0.85), 0 0 8px rgba(0, 8, 20, 0.55);
}

.share-items {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
  max-width: 100%;
}

.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 4px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.icon-btn:focus-visible {
  outline: 2px solid var(--hb-glass-ink);
  outline-offset: 2px;
}

.icon-btn svg {
  width: 16px;
  height: 16px;
}

.icon-btn:not(.copy) svg {
  fill: currentColor;
}

.share-container .share-wrapper .icon-btn:hover {
  transform: translateY(-2px);
  color: #fff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.share-container .share-wrapper .icon-btn.fb:hover { background-color: #1877f2; border-color: #1877f2; }
.share-container .share-wrapper .icon-btn.x:hover { background-color: #000; border-color: #333; }
.share-container .share-wrapper .icon-btn.threads:hover { background-color: #000; border-color: #333; }
.share-container .share-wrapper .icon-btn.line:hover { background-color: #07853e; border-color: #07853e; }
.share-container .share-wrapper .icon-btn.copy:hover { background-color: #087f94; border-color: #087f94; }

/* 適應行動裝置 */
@media (max-width: 640px) {
  .share-container {
    justify-content: center;
  }
  .share-wrapper {
    justify-content: center;
  }
  .share-items {
    justify-content: center;
  }
}
</style>
