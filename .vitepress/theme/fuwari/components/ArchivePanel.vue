<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'
import { withBase } from 'vitepress'
import type { FuwariPost } from '../types'
import { formatDateToYYYYMMDD } from '../utils/date-utils'

defineProps<{ groups: { year: string; posts: FuwariPost[] }[] }>()
</script>

<template>
  <!-- Vue port of Fuwari ArchivePanel.svelte. -->
  <section class="fuwari-archive fuwari-card-base">
    <div v-for="group in groups" :key="group.year" class="fuwari-archive__year">
      <h3>{{ group.year }} <small>{{ group.posts.length }}</small></h3>
      <div class="fuwari-archive__entries">
        <a v-for="post in group.posts" :key="post.url" :href="withBase(post.url)">
          <time :datetime="formatDateToYYYYMMDD(post.published)">{{ formatDateToYYYYMMDD(post.published).slice(5) }}</time>
          <span>{{ post.title }}</span>
          <ArrowUpRight :size="17" aria-hidden="true" />
        </a>
      </div>
    </div>
  </section>
</template>

<style scoped>
.fuwari-archive__year h3 {
  display: flex;
  align-items: baseline;
  gap: var(--hb-space-2);
  font-size: clamp(1.6rem, 5cqi, 2.5rem);
  letter-spacing: -0.04em;
  line-height: 1.2;
}
.fuwari-archive__year small { letter-spacing: normal; color: var(--fuwari-muted); font-size: var(--hb-type-caption) }
.fuwari-archive__year a {
  transition: background-color var(--hb-motion-fast), color var(--hb-motion-fast);
}
.fuwari-archive__year a:focus-visible { outline: 2px solid var(--fuwari-primary) }
.fuwari-archive__year time { font-variant-numeric: tabular-nums }
</style>
