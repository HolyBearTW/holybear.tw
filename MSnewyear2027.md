---
layout: page
title: 新楓之谷新年的氣息模擬器
description: 歡迎來到新年特別活動！收集十二生肖的氣息，兌換豐富的獎勵吧！
---

<script setup>
import { defineAsyncComponent } from 'vue'

// 透過獨立 chunk 載入，避免包在 <ClientOnly> 內的靜態 SVG 被 VitePress .lean.js 剝離成空節點
const NewYearEvent = defineAsyncComponent(() => import('/.vitepress/components/NewYearEvent.vue'))
</script>

<ClientOnly>
  <div class="max-w-[1200px] mx-auto px-4 py-8">
    <NewYearEvent />
  </div>
</ClientOnly>
