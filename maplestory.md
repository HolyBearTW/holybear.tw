---
layout: page
title: 新楓之谷戰力分析
description: 新楓之谷角色戰力分析工具，支援查詢台版角色裝備、能力值，並透過 AI 進行分析。
---

<div v-if="mapleToolLoadState !== 'ready'" v-glass class="maple-stage is-boot lg-glass" :class="{ 'is-error': mapleToolLoadState === 'error' }" :role="mapleToolLoadState === 'error' ? 'alert' : 'status'">
  <div class="maple-stage-inner">
    <span v-if="mapleToolLoadState === 'loading'" class="maple-stage-spinner" aria-hidden="true"></span>
    <div>
      <strong>{{ mapleToolLoadState === 'error' ? '無法載入戰力分析工具' : '正在啟動戰力分析工具…' }}</strong>
      <div v-if="mapleToolLoadState === 'error'">請重新整理頁面後再試。</div>
    </div>
  </div>
</div>
<div ref="forestControls" class="forest-controls-slot"></div>
<ClientOnly>
  <MapleStoryWrapper />
</ClientOnly>

<script setup>
import './.vitepress/theme/maplestory/components/status.css'
import { vGlass } from './.vitepress/theme/fuwari/utils/liquidGlass'
import { defineAsyncComponent, inject, ref } from 'vue'
// 場景由 Layout 掛載；這裡只確保控制列樣式先載入。
import './.vitepress/theme/maplestory/MapleForest.vue'

const forestControls = inject('mapleForestControls')

const mapleToolLoadState = ref('loading')

const MapleStoryWrapper = defineAsyncComponent({
  loader: () => import('./.vitepress/theme/maplestory/MapleStoryWrapper.vue').then((module) => {
    mapleToolLoadState.value = 'ready'
    return module
  }),
  delay: 0,
  timeout: 30000,
  suspensible: false,
  onError(_error, retry, fail, attempts) {
    if (attempts <= 2) {
      window.setTimeout(retry, 800)
    } else {
      mapleToolLoadState.value = 'error'
      fail()
    }
  },
})
</script>
