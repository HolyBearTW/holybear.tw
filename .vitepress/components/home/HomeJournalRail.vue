<script setup lang="ts">
import { vGlass } from '../../theme/fuwari/utils/liquidGlass'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { formatHomeDate, type HomePostItem } from './homeData'

const props = defineProps<{
  en: boolean
  posts: HomePostItem[]
}>()

const rail = ref<HTMLElement>()
const canPrev = ref(false)
const canNext = ref(false)
const failedCovers = ref(new Set<string>())

const items = computed(() => props.posts || [])
const showArchive = computed(() => props.en && items.value.length < 3)

function hasRealCover(post: HomePostItem) {
  if (failedCovers.value.has(post.url)) return false
  const image = (post.image || '').trim()
  if (!image) return false
  if (image.includes('blog_no_image')) return false
  return true
}

function coverSrc(post: HomePostItem) {
  const image = post.image || ''
  if (/^(https?:)?\/\//.test(image) || image.startsWith('data:')) return image
  return withBase(image.startsWith('/') ? image : '/' + image)
}

function markBroken(url: string) {
  if (failedCovers.value.has(url)) return
  const next = new Set(failedCovers.value)
  next.add(url)
  failedCovers.value = next
}

function categoryLabel(post: HomePostItem) {
  const first = post.category?.find(Boolean)
  return first || (props.en ? 'JOURNAL' : '日誌')
}

function minutesLabel(post: HomePostItem) {
  const minutes = Number.isFinite(post.minutes) ? post.minutes : 0
  return props.en ? `${minutes} min read` : `約 ${minutes} 分鐘`
}

function viewCount(post: HomePostItem) {
  const views = (post as { views?: number | null }).views
  return typeof views === 'number' && Number.isFinite(views) && views > 0 ? views : 0
}

function viewLabel(post: HomePostItem) {
  const views = viewCount(post)
  return views ? views.toLocaleString() + (props.en ? ' views' : ' 人氣') : ''
}

function editorialParts(dateStr: string) {
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return { ym: '', day: '' }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const year = parts.find((part) => part.type === 'year')?.value || ''
  const month = parts.find((part) => part.type === 'month')?.value || ''
  const day = parts.find((part) => part.type === 'day')?.value || ''
  return { ym: year && month ? `${year} / ${month}` : '', day }
}

let dispose: (() => void) | undefined

function syncEdges() {
  const el = rail.value
  if (!el) return
  const max = el.scrollWidth - el.clientWidth
  canPrev.value = el.scrollLeft > 4
  canNext.value = max - el.scrollLeft > 4
}

function cardStep() {
  const el = rail.value
  const card = el?.querySelector<HTMLElement>('.hb-journal-card')
  if (!el || !card) return 320
  const styles = getComputedStyle(el)
  const gap = Number.parseFloat(styles.columnGap || styles.gap || '16') || 16
  return card.getBoundingClientRect().width + gap
}

function scrollByCard(direction: -1 | 1) {
  const el = rail.value
  if (!el) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollBy({ left: direction * cardStep(), behavior: reduce ? 'auto' : 'smooth' })
}

onMounted(() => {
  const el = rail.value
  if (!el) return
  syncEdges()
  const onScroll = () => syncEdges()
  el.addEventListener('scroll', onScroll, { passive: true })
  const size = new ResizeObserver(syncEdges)
  size.observe(el)
  dispose = () => {
    el.removeEventListener('scroll', onScroll)
    size.disconnect()
  }
})

onUnmounted(() => {
  dispose?.()
})
</script>

<template>
  <section class="hb-journal-section" :aria-label="en ? 'Popular Journal' : '熱門日誌'">
    <header class="hb-journal-head">
      <div>
        <h2>{{ en ? 'Popular Journal' : '熱門日誌' }}</h2>
        <p>{{ en ? 'Most-read stories, teardowns, and notes from the workshop.' : '大家最常翻閱的精選紀錄與開箱。' }}</p>
      </div>
      <div class="hb-journal-tools">
        <a class="hb-journal-all" :href="withBase(en ? '/en/blog/' : '/blog/')">
          {{ en ? 'View all posts →' : '查看全部文章 →' }}
        </a>
        <div class="hb-journal-nav">
          <button
            v-glass="'lens'"
            type="button"
            class="hb-glass-cta hb-journal-arrow"
            :disabled="!canPrev"
            :aria-label="en ? 'Previous posts' : '上一組文章'"
            @click="scrollByCard(-1)"
          >
            <ChevronLeft :size="18" />
          </button>
          <button
            v-glass="'lens'"
            type="button"
            class="hb-glass-cta hb-journal-arrow"
            :disabled="!canNext"
            :aria-label="en ? 'Next posts' : '下一組文章'"
            @click="scrollByCard(1)"
          >
            <ChevronRight :size="18" />
          </button>
        </div>
      </div>
    </header>

    <div ref="rail" class="hb-journal-rail" tabindex="0">
      <a
        v-for="post in items"
        :key="post.url"
        class="hb-journal-card hb-glass-surface"
        :href="withBase(post.url)"
      >
        <div class="hb-journal-cover">
          <img
            v-if="hasRealCover(post)"
            :src="coverSrc(post)"
            alt=""
            width="640"
            height="400"
            loading="lazy"
            decoding="async"
            @error="markBroken(post.url)"
          >
          <div v-else class="hb-journal-editorial-cover" aria-hidden="true">
            <small class="hb-journal-editorial-cat">{{ categoryLabel(post) }}</small>
            <span class="hb-journal-editorial-date">
              <small>{{ editorialParts(post.date).ym }}</small>
              <b>{{ editorialParts(post.date).day }}</b>
            </span>
          </div>
        </div>
        <div class="hb-journal-meta">
          <small class="hb-journal-cat">{{ categoryLabel(post) }}</small>
          <small v-if="viewCount(post)" class="hb-journal-views">{{ viewLabel(post) }}</small>
        </div>
        <h3>{{ post.title }}</h3>
        <p>{{ post.summary }}</p>
        <footer>
          <time :datetime="post.date">{{ formatHomeDate(post.date, en) }}</time>
          <span>{{ minutesLabel(post) }}</span>
        </footer>
      </a>
      <a
        v-if="showArchive"
        class="hb-journal-card hb-journal-archive-card hb-glass-surface"
        :href="withBase('/blog/')"
      >
        <div class="hb-journal-cover">
          <div class="hb-journal-editorial-cover hb-journal-archive-cover" aria-hidden="true">
            <small class="hb-journal-editorial-cat">ARCHIVE · ZH-TW</small>
            <span class="hb-journal-editorial-date">
              <small>ZH-TW</small>
              <b>20+</b>
            </span>
          </div>
        </div>
        <small class="hb-journal-cat">ARCHIVE · ZH-TW</small>
        <h3>Traditional Chinese Journal</h3>
        <p>Explore 20+ engineering notes, tool updates, and behind-the-scenes stories in Traditional Chinese.</p>
        <footer>
          <span>Browse all posts →</span>
        </footer>
      </a>
      <p v-if="!items.length && !showArchive" class="hb-journal-empty">
        {{ en ? 'New notes will appear here.' : '新的日誌會出現在這裡。' }}
      </p>
    </div>
  </section>
</template>

<style scoped>
.hb-journal-section {
  --ink: var(--hb-home-title, var(--hb-surface-ink, #1d1d1f));
  --sub: var(--hb-home-muted, color-mix(in srgb, var(--ink) 70%, transparent));
  --accent: var(--hb-home-accent, #7ad7ea);
  --line: var(--hb-surface-edge, color-mix(in srgb, var(--ink) 14%, transparent));
  --wash: color-mix(in srgb, var(--accent) 6%, transparent);
  width: min(1180px, 100%);
  margin: 0 auto;
  padding: clamp(20px, 3vw, 36px) 0 clamp(8px, 1.5vw, 18px);
  color: var(--ink);
  text-shadow: var(--hb-home-shadow, none);
  font-variant-numeric: tabular-nums;
}
.hb-journal-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  width: min(1180px, 92%);
  margin: 0 auto 22px;
}
.hb-journal-head h2 {
  margin: 0 0 6px;
  padding: 0;
  border: 0;
  color: var(--hb-home-title, var(--ink));
  font-size: clamp(28px, 3vw, 40px);
  line-height: 1.08;
  letter-spacing: -.035em;
  font-weight: 700;
  text-shadow: var(--hb-home-shadow, none);
}
.hb-journal-head p {
  margin: 0;
  color: var(--hb-home-muted, var(--sub));
  font-size: 15px;
  line-height: 1.55;
  text-shadow: var(--hb-home-shadow, none);
}
.hb-journal-tools {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-shrink: 0;
}
.hb-journal-all {
  color: var(--hb-home-title, var(--ink));
  font-size: 14px;
  font-weight: 650;
  text-decoration: none;
  white-space: nowrap;
  text-shadow: var(--hb-home-shadow, none);
}
.hb-journal-nav {
  display: flex;
  gap: 8px;
}
.hb-journal-section .hb-glass-cta.hb-journal-arrow {
  width: 40px;
  height: 40px;
  min-height: 40px;
  padding: 0;
  border-radius: 50%;
}
.hb-journal-arrow:disabled {
  opacity: .38;
  cursor: default;
}
.hb-journal-rail {
  display: flex;
  gap: 16px;
  overflow-x: auto;
  overflow-y: hidden;
  scroll-snap-type: x mandatory;
  scroll-padding-inline: max(4vw, calc((100% - 1180px) / 2));
  padding: 8px max(4vw, calc((100% - 1180px) / 2)) 12px;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.hb-journal-rail::-webkit-scrollbar { display: none; }
.hb-journal-card {
  flex: 0 0 min(78vw, 320px);
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 12px 16px;
  border-radius: 24px;
  color: var(--hb-surface-ink, inherit);
  text-decoration: none;
  text-shadow: none;
  scroll-snap-align: start;
  overflow: hidden;
}
.hb-journal-cover {
  aspect-ratio: 16 / 10;
  overflow: hidden;
  border-radius: 16px;
  background: var(--wash);
}
.hb-journal-cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.hb-journal-editorial-cover {
  position: relative;
  display: grid;
  align-content: space-between;
  width: 100%;
  height: 100%;
  padding: 16px 18px 14px;
  color: #d7eef4;
  background:
    linear-gradient(rgb(255 255 255 / 4%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(255 255 255 / 4%) 1px, transparent 1px),
    radial-gradient(120% 90% at 12% 0%, rgb(122 215 234 / 16%), transparent 52%),
    linear-gradient(160deg, #163044 0%, #0d1c28 58%, #0a151d 100%);
  background-size: 18px 18px, 18px 18px, auto, auto;
  font-variant-numeric: tabular-nums;
}
.hb-journal-editorial-cat {
  justify-self: start;
  color: color-mix(in srgb, #d7eef4 78%, transparent);
  font: 650 11px/1.3 ui-monospace, "Maple Mono", monospace;
  letter-spacing: .14em;
  text-transform: uppercase;
}
.hb-journal-editorial-date {
  display: grid;
  justify-items: start;
  gap: 2px;
}
.hb-journal-editorial-date small {
  color: color-mix(in srgb, #d7eef4 62%, transparent);
  font: 650 12px/1.4 ui-monospace, "Maple Mono", monospace;
  letter-spacing: .12em;
}
.hb-journal-editorial-date b {
  font-size: clamp(42px, 12vw, 64px);
  font-weight: 650;
  letter-spacing: -.06em;
  line-height: .92;
  font-variant-numeric: tabular-nums;
}
:global(html:not(.dark)) .hb-journal-editorial-cover {
  color: #1d3a46;
  background:
    linear-gradient(rgb(18 52 68 / 5%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(18 52 68 / 5%) 1px, transparent 1px),
    radial-gradient(120% 90% at 12% 0%, rgb(122 215 234 / 18%), transparent 54%),
    linear-gradient(160deg, #eef5f7 0%, #e4eef1 56%, #dce8ec 100%);
  background-size: 18px 18px, 18px 18px, auto, auto;
}
:global(html:not(.dark)) .hb-journal-editorial-cat,
:global(html:not(.dark)) .hb-journal-editorial-date small {
  color: color-mix(in srgb, #1d3a46 62%, transparent);
}
:global(html.dark[data-background-theme="none"]) .hb-journal-editorial-cover {
  color: #f5f5f7;
  background:
    linear-gradient(rgb(255 255 255 / 5%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(255 255 255 / 5%) 1px, transparent 1px),
    linear-gradient(160deg, #2c2c2e 0%, #1c1c1e 100%);
  background-size: 18px 18px, 18px 18px, auto;
}
:global(html:not(.dark)[data-background-theme="none"]) .hb-journal-editorial-cover {
  color: #1d1d1f;
  background:
    linear-gradient(rgb(0 0 0 / 4%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(0 0 0 / 4%) 1px, transparent 1px),
    linear-gradient(160deg, #f5f5f7 0%, #ececf0 100%);
  background-size: 18px 18px, 18px 18px, auto;
}
:global(html.dark[data-background-theme="none"]) .hb-journal-editorial-cat,
:global(html.dark[data-background-theme="none"]) .hb-journal-editorial-date small {
  color: #a1a1a6;
}
:global(html:not(.dark)[data-background-theme="none"]) .hb-journal-editorial-cat,
:global(html:not(.dark)[data-background-theme="none"]) .hb-journal-editorial-date small {
  color: #6e6e73;
}
.hb-journal-archive-cover .hb-journal-editorial-date b {
  font-size: clamp(36px, 10vw, 52px);
}
.hb-journal-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}
.hb-journal-cat {
  color: var(--hb-surface-muted, #2f4558);
  font-size: 12px;
  font-weight: 650;
  letter-spacing: .04em;
}
.hb-journal-views {
  color: var(--hb-surface-muted, #2f4558);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.hb-journal-card h3,
.hb-journal-card p {
  margin: 0;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.hb-journal-card h3 {
  color: var(--hb-surface-ink, inherit);
  padding: 0;
  border: 0;
  font-size: 18px;
  line-height: 1.3;
  letter-spacing: -.02em;
  font-weight: 650;
  -webkit-line-clamp: 2;
}
.hb-journal-card p {
  color: var(--hb-surface-muted, #2f4558);
  font-size: 14px;
  line-height: 1.55;
  -webkit-line-clamp: 2;
  min-height: 2.9em;
}
.hb-journal-card footer {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-top: auto;
  color: var(--hb-surface-muted, #2f4558);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.hb-journal-archive-card footer {
  font-weight: 650;
}
.hb-journal-empty {
  margin: 12px 0;
  color: var(--sub);
}
:where(.hb-glass-surface) {
  border: 1px solid var(--line);
  background: color-mix(in srgb, #fff 62%, transparent);
  backdrop-filter: blur(12px);
}
:global(html.dark) :where(.hb-glass-surface) {
  background: rgb(12 25 36 / 58%);
}
.hb-glass-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  border-radius: 99px;
  cursor: pointer;
}
:where(.hb-glass-cta) {
  color: var(--accent);
  background: var(--wash);
  border: 1px solid var(--line);
}
.hb-journal-section :is(a, button):focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 3px;
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .hb-journal-card,
  .hb-journal-cover img,
  .hb-glass-cta,
  .hb-journal-all {
    transition: transform .28s ease, border-color .22s ease, opacity .22s ease;
  }
  .hb-journal-card:hover {
    border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
  }
  .hb-journal-card:hover .hb-journal-cover img { transform: scale(1.03); }
  .hb-glass-cta:hover:not(:disabled) { transform: translateY(-1px); border-color: var(--accent); }
}
@media (max-width: 850px) {
  .hb-journal-section {
    padding: 20px 0 12px;
  }
  .hb-journal-head {
    width: calc(100% - 28px);
    flex-direction: column;
    align-items: flex-start;
  }
  .hb-journal-rail {
    scroll-padding-inline: 14px;
    padding: 8px 14px 12px;
  }
  .hb-journal-nav { display: none; }
  .hb-journal-card { flex-basis: min(84vw, 336px); }
}
@media (prefers-reduced-motion: reduce) {
  .hb-journal-card,
  .hb-journal-cover img,
  .hb-glass-cta { transition: none !important; }
  .hb-journal-card:hover .hb-journal-cover img { transform: none; }
}
</style>
