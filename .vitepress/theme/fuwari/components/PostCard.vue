<script setup lang="ts">
import { vGlass } from '../utils/liquidGlass'
import { ArrowRight, Clock3, Text } from 'lucide-vue-next'
import { withBase } from 'vitepress'
import { computed, ref, useId } from 'vue'
import DateCover from '../../../components/DateCover.vue'
import { useData } from 'vitepress'
import type { FuwariPost } from '../types'
import PostMeta from './PostMeta.vue'
import AuthorMeta from './AuthorMeta.vue'
import ViewCounter from '../../../components/ViewCounter.vue'

const { lang } = useData()
const en = computed(() => lang.value.toLowerCase().startsWith('en'))
const titleId = useId()

// Ported from Fuwari: src/components/PostCard.astro
// CollectionEntry/render() is replaced by the PoC's typed local data.
defineProps<{ entry: FuwariPost; animationDelay?: number }>()
defineEmits<{
  'select-category': [category: string]
  'select-tag': [tag: string]
}>()

const failed = ref(false)
</script>

<template>
  <article v-glass class="fuwari-post-card fuwari-card-base lg-glass fuwari-onload" :aria-labelledby="titleId" :style="{ '--fuwari-animation-delay': `${animationDelay || 0}ms` }">
    <div class="fuwari-post-card__body">
      <h3 :id="titleId" class="fuwari-post-card__heading"><a class="fuwari-post-card__title" :href="withBase(entry.url)">
        <span>{{ entry.title }}</span>
        <ArrowRight class="fuwari-post-card__arrow" :size="26" aria-hidden="true" />
      </a></h3>
      <div class="fuwari-post-card__meta">
        <AuthorMeta :author="entry.author" />
        <PostMeta
          :published="entry.published"
          :updated="entry.updated"
          :tags="entry.tags"
          :category="entry.category"
          hide-tags-for-mobile
          hide-update-date
          interactive
          @select-category="$emit('select-category', $event)"
          @select-tag="$emit('select-tag', $event)"
        />
      </div>
      <p v-if="entry.description" class="fuwari-post-card__description">{{ entry.description }}</p>
      <footer class="fuwari-post-card__reading">
        <span><Text :size="13" aria-hidden="true" />{{ entry.words.toLocaleString() }} {{ en ? 'words' : '字' }}</span>
        <span aria-hidden="true">·</span>
        <span><Clock3 :size="13" aria-hidden="true" />{{ en ? 'about' : '約' }} {{ entry.minutes }} {{ en ? 'min read' : '分鐘' }}</span>
        <ClientOnly><ViewCounter :slug="entry.slug" read-only /></ClientOnly>
        <a class="fuwari-post-card__cta" :href="withBase(entry.url)" tabindex="-1" aria-hidden="true">{{ en ? 'Read' : '閱讀全文' }}<ArrowRight :size="14" /></a>
      </footer>
    </div>
    <a class="fuwari-post-card__cover" :href="withBase(entry.url)" tabindex="-1" aria-hidden="true">
      <DateCover v-if="failed || entry.image.endsWith('blog_no_image.svg')" :date="entry.published" />
      <img v-else :src="withBase(entry.image)" alt="" loading="lazy" decoding="async" @error="failed = true">
      <span class="fuwari-post-card__cover-action" aria-hidden="true"><ArrowRight :size="20" /></span>
    </a>
  </article>
</template>

<style scoped>
.fuwari-post-card__body { display: flex; flex-direction: column; }
.fuwari-post-card__heading { margin: 0; padding: 0; border: 0; font-size: inherit; line-height: inherit; }
.fuwari-post-card__title { max-width: 100%; border-radius: 0.35rem; }
.fuwari-post-card__title:focus-visible { color: var(--fuwari-primary); }
.fuwari-post-card:is(:hover, :focus-within) .fuwari-post-card__arrow { opacity: 1; transform: translateX(0); }
.fuwari-post-card__description { padding-bottom: 0.75rem; }
.fuwari-post-card__reading { flex-wrap: wrap; align-items: center; gap: 0.35rem 0.55rem; margin-top: auto !important; padding-top: 0.65rem; border-top: 1px dashed var(--fuwari-card-border); font-variant-numeric: tabular-nums; }
.fuwari-post-card__reading > span { display: inline-flex; align-items: center; gap: 0.25rem; }
.fuwari-post-card__cta { display: inline-flex; align-items: center; gap: 0.22rem; margin-inline-start: auto; color: var(--fuwari-primary); font-weight: 700; transition: transform 160ms ease; }
.fuwari-post-card:is(:hover, :focus-within) .fuwari-post-card__cta { transform: translateX(2px); }
.fuwari-post-card__cover::before { position: absolute; inset: 0; z-index: 1; border-radius: inherit; background: linear-gradient(to top, rgba(0, 0, 0, 0.22), transparent 45%); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--hb-edge, var(--fuwari-card-border)) 55%, transparent); pointer-events: none; content: ''; }
.fuwari-post-card:focus-within { border-color: var(--fuwari-primary); }
.fuwari-post-card__title:focus-visible { outline: 2px solid var(--fuwari-primary); outline-offset: 4px; }
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .fuwari-post-card { view-timeline-name: --post-card; }
    .fuwari-post-card__cover img {
      animation: cover-drift linear both;
      animation-timeline: --post-card;
    }
    @keyframes cover-drift {
      from { translate: 0 -5%; }
      to { translate: 0 5%; }
    }
  }
}
@media (prefers-reduced-motion: reduce) {
  .fuwari-post-card:is(:hover, :focus-within) .fuwari-post-card__cover img { scale: 1; }
  .fuwari-post-card:is(:hover, :focus-within) { transform: none; translate: none; }
}
</style>
