<script setup lang="ts">
import { computed, reactive } from 'vue'
import DateCover from './DateCover.vue'
import { formatDateToYYYYMMDD } from '../theme/fuwari/utils/date-utils'
import { ArrowUpRight, Clock3 } from 'lucide-vue-next'
import { useAuthors } from './useAuthors.js'

const props = defineProps<{
  posts: { url:string; title:string; image:string; author:string; date:string; summary:string; minutes:number; tags:string[]; category:string[] }[]
  isFirstPage: boolean
}>()
const { getAuthorMeta } = useAuthors()
const failed = reactive(new Set<string>())
const articles = computed(() => props.posts.map(post => ({
  ...post, by: getAuthorMeta(post.author), published: post.date ? new Date(post.date) : null
})))

function spotlight(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const card = event.currentTarget as HTMLElement
  const box = card.getBoundingClientRect()
  card.style.setProperty('--x', (event.clientX - box.left) + 'px')
  card.style.setProperty('--y', (event.clientY - box.top) + 'px')
}
</script>

<template>
  <section class="docs-showcase" aria-label="技術文件列表">
    <article v-for="(post, i) in articles" :key="post.url" @pointermove="spotlight">
      <div class="cover">
        <DateCover v-if="post.published && (failed.has(post.url) || post.image.endsWith('blog_no_image.svg'))" :date="post.published" />
        <img v-else :src="post.image" alt="" class="no-zoom" :loading="i ? 'lazy' : 'eager'" @error="failed.add(post.url)" />
        <span v-if="!i && isFirstPage" class="badge-new">最新教學</span>
      </div>
      <div class="copy">
        <div class="meta">{{ post.category.join(' · ') || '技術文件' }} <Clock3 :size="14" /> {{ post.minutes }} 分鐘</div>
        <h3><a :href="post.url">{{ post.title }}<ArrowUpRight :size="19" /></a></h3>
        <p>{{ post.summary }}</p>
        <div v-if="post.tags.length" class="tags"><span v-for="tag in post.tags" :key="tag">#{{ tag }}</span></div>
        <footer>
          <a :href="post.by.url" target="_blank" rel="noopener">
            <img v-if="post.by.login" class="no-zoom" :src="'https://github.com/' + post.by.login + '.png'" alt="" width="21" height="21" />
            {{ post.by.name }}
          </a>
          <time v-if="post.published" :datetime="post.date">{{ formatDateToYYYYMMDD(post.published) }}</time>
        </footer>
      </div>
    </article>
  </section>
</template>

<style scoped>
.docs-showcase { display:grid; gap:var(--hb-space-4); margin-block:var(--hb-space-6); color:var(--hb-glass-ink) }
article {
  position:relative; isolation:isolate; display:flex; flex-direction:column; overflow:hidden;
  background:var(--hb-card-light),var(--hb-result-glass); border:1px solid var(--hb-glass-line);
  border-radius:var(--hb-radius-panel); box-shadow:var(--hb-card-shadow); backdrop-filter:blur(6px);
}
article::before {
  content:''; position:absolute; inset:0; pointer-events:none;
  background:radial-gradient(300px circle at var(--x) var(--y), #30b9d622, transparent);
  opacity:0; transition:opacity var(--hb-motion-fast);
}
article:hover::before { opacity:1 }
article:focus-within { outline:2px solid var(--hb-glass-ink); outline-offset:2px }
.cover { position:relative; background:#102538; min-height:145px; overflow:hidden }
.cover img { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; margin:0; transition:scale var(--hb-motion-base) var(--hb-ease-out) }
.badge-new { position:absolute; top:16px; left:16px; font-size:13px; font-weight:700; padding:4px 12px; border-radius:99px; background:#102538; color:white }
.copy { flex:1; display:flex; flex-direction:column; padding:clamp(18px,2vw,28px); gap:12px; min-width:0 }
.copy :is(h3,p) { margin:0; padding:0 }
.meta,footer,footer a,.tags { display:flex; align-items:center; flex-wrap:wrap; gap:8px; font-size:var(--hb-type-caption) }
.meta svg { margin-left:6px }
.meta,.tags { color:var(--hb-reading-accent,#9af5ff); font-weight:650 }
.copy h3 { font-size:1.22rem; font-weight:750; line-height:1.45; text-wrap:pretty }
.copy a { color:inherit !important; text-decoration:none; text-shadow:none !important }
.copy h3 a::after { content:''; position:absolute; inset:0 }
.copy h3 svg { display:inline; margin-inline-start:.25em; vertical-align:middle }
.copy p { color:var(--hb-glass-sub); line-height:1.7; font-size:.95rem; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden }
footer { margin-top:auto; padding-top:12px; justify-content:space-between; border-top:1px solid var(--vp-c-divider) }
footer a { position:relative }
footer a:hover { text-decoration:underline }
footer img { border-radius:50%; width:21px; height:21px; margin:0 }
@media (hover:hover) and (prefers-reduced-motion:no-preference) {
  article:hover .cover img { scale:1.045 }
}
@media (min-width:960px) {
  .docs-showcase { grid-template-columns:1.12fr 1fr }
  article:first-child { grid-row:span 2 }
  article:only-child { grid-column:1/-1 }
  article:first-child .cover { min-height:240px; flex:1 }
  article:first-child h3 { font-size:var(--hb-type-section) }
  article:not(:first-child) { flex-direction:row }
  article:not(:first-child) .cover { width:28% }
}
</style>
