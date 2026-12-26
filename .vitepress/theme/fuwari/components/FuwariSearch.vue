<script setup lang="ts">
import { vGlass } from '../utils/liquidGlass'
import { revealPanel } from '../../revealPanel'
import { computed, h, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { Search, X, CornerDownLeft } from 'lucide-vue-next'
import { useData, useRouter } from 'vitepress'
import { data as searchIndex } from '../search.data'
import { taxonomyLabel, uniqueTaxonomies } from '../utils/taxonomy'

const router = useRouter()
const { lang } = useData()
const en = computed(() => lang.value.toLowerCase().startsWith('en'))
const open = ref(false)
const query = ref('')
const filters = [
  ['all', '全部', 'All'],
  ['article', '文章', 'Posts'],
  ['doc', '文件', 'Docs'],
  ['tool', '工具', 'Tools'],
] as const
const selected = ref<typeof filters[number][0]>('all')
const keyword = computed(() => query.value.trim().toLowerCase())
const input = ref<HTMLInputElement | null>(null)
const trigger = ref<HTMLButtonElement>()
const panel = ref<HTMLElement>()
let previousFocus: HTMLElement | null

function Highlight({ text }: { text: string }) {
  const needle = keyword.value
  if (!needle) return text
  const lower = text.toLowerCase()
  const parts = []
  let start = 0
  for (let i = lower.indexOf(needle); i !== -1; i = lower.indexOf(needle, start)) {
    parts.push(text.slice(start, i), h('mark', text.slice(i, i + needle.length)))
    start = i + needle.length
  }
  return [...parts, text.slice(start)]
}

const englishLinks: Record<string, string> = {
  '/docs/': 'Documentation',
  '/docs/Vitepress-Blog': 'Blogging with VitePress',
  '/docs/Telegram-Rose-Bot': 'Telegram Rose Bot Guide',
  '/docs/spoiler-component': 'Using the Spoiler Component',
  '/maplestory': 'MapleStory Combat Power',
  '/converter': 'Chinese Text Converter',
  '/editmd': 'Markdown Editor',
  '/MSnewyear2026': 'MapleStory New Year Simulator',
}

// Build once on the first non-empty query, then reuse across filters and keystrokes.
const searchable = computed(() => new Map(searchIndex.map(item => [
  item.url,
  [item.title, en.value ? englishLinks[item.url] : '', item.description, item.text,
    ...item.categories, ...item.tags].join(' ').toLowerCase()
] as const)))

const matches = computed(() => {
  const needle = keyword.value
  const pages = searchIndex.filter(item => selected.value === 'all' || item.kind === selected.value)
  if (!needle) {
    const blog = en.value ? '/en/blog/' : '/blog/'
    if (selected.value === 'article') {
      return pages.filter(item => item.url.startsWith(blog)).reverse().slice(0, 5)
    }
    if (selected.value !== 'all') return pages
    const links = [blog, '/docs/', '/maplestory', '/converter', '/editmd', en.value ? '/en/mod' : '/mod']
    return pages.filter(item => links.includes(item.url)).sort((a, b) => links.indexOf(a.url) - links.indexOf(b.url))
  }
  return pages
    .filter(item => searchable.value.get(item.url)!.includes(needle))
    .sort((a, b) => Number(b.title.toLowerCase().includes(needle)) - Number(a.title.toLowerCase().includes(needle)))
    .slice(0, 12)
})

const results = computed(() => matches.value.map((item) => {
  const needle = keyword.value
  const haystack = item.description.toLowerCase().includes(needle) ? item.description : item.text || item.description
  const start = Math.max(0, haystack.toLowerCase().indexOf(needle) - 45)
  const excerpt = haystack.slice(start, start + 145)
  return {
    ...item,
    title: en.value && englishLinks[item.url]?.toLowerCase().includes(needle) ? englishLinks[item.url] : item.title,
    displayCategories: uniqueTaxonomies(item.categories, en.value),
    displayTags: uniqueTaxonomies(item.tags, en.value),
    excerpt: `${start > 0 ? '…' : ''}${excerpt}${haystack.length > start + 145 ? '…' : ''}`,
  }
}))

async function show() {
  previousFocus = document.activeElement as HTMLElement
  open.value = true
  await nextTick()
  revealPanel(panel.value!, trigger.value?.getBoundingClientRect())
  input.value?.focus()
}

function close() {
  open.value = false
  query.value = ''
  selected.value = 'all'
  previousFocus?.focus({ preventScroll: true })
}

async function navigate(url: string) {
  close()
  await router.go(url)
}

function onKeydown(event: KeyboardEvent) {
  if (event.isComposing) return
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    open.value ? close() : show()
  } else if (event.key === 'Escape' && open.value) {
    close()
  } else if (open.value && results.value.length) {
    if (event.key === 'Enter' && event.target === input.value) {
      event.preventDefault()
      navigate(results.value[0].url)
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const rows = Array.from(panel.value!.querySelectorAll<HTMLButtonElement>('.fuwari-search-panel__results > button'))
    const current = rows.indexOf(event.target as HTMLButtonElement)
    event.preventDefault()
    const next = current + (event.key === 'ArrowDown' ? 1 : -1)
    const target = rows[next] ?? input.value
    target?.focus()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <!-- Vue port of Typelin/fuwari Search.svelte, backed by a VitePress content index. -->
  <div class="fuwari-nav-search-wrap">
    <button ref="trigger" v-glass="'lens'" type="button" class="VPNavBarSearchButton fuwari-nav-search lg-glass"
      :aria-label="en ? 'Search site' : '搜尋全站'" @click="show">
      <span class="vpi-search" aria-hidden="true"></span>
      <span class="text">{{ en ? 'Search' : '搜尋' }}</span>
      <span class="keys" aria-hidden="true">
        <kbd class="key-cmd">&#x2318;</kbd>
        <kbd class="key-ctrl">Ctrl</kbd>
        <kbd>K</kbd>
      </span>
    </button>
  </div>

  <Teleport v-if="open" to="body">
    <div class="fuwari-search-overlay" role="presentation" @mousedown.self="close">
      <section ref="panel" class="fuwari-search-panel" role="dialog" aria-modal="true" :aria-label="en ? 'Search site' : '搜尋全站'">
        <label v-glass="'lens'" class="fuwari-search-panel__input lg-glass">
          <Search :size="20" aria-hidden="true" />
          <input ref="input" v-model="query" type="search" :placeholder="en ? 'Search the Blog, docs, and other pages…' : '搜尋 Blog、文件與其他頁面…'">
          <button type="button" :aria-label="en ? 'Close search' : '關閉搜尋'" @click="close"><X :size="19" /></button>
        </label>
        <div class="search-filters" role="group" :aria-label="en ? 'Search in' : '搜尋範圍'">
          <button v-for="[kind, zhLabel, enLabel] in filters" :key="kind" type="button"
            :aria-pressed="selected === kind" @click="selected = kind">{{ en ? enLabel : zhLabel }}</button>
        </div>
        <div class="search-summary">
          <span role="status">
            <template v-if="keyword">{{ en ? 'Showing' : '顯示' }} <b :key="results.length">{{ results.length }}</b> {{ en ? 'results' : '筆結果' }}</template>
            <template v-else>{{ en ? 'Quick links' : '常用入口' }}</template>
          </span>
          <span class="shortcuts">↑ ↓ {{ en ? 'Choose' : '選擇' }}　<CornerDownLeft :size="13" /> {{ en ? 'Open' : '開啟' }}</span>
        </div>
        <div class="fuwari-search-panel__results" :key="selected" :class="{ 'quick-links': !keyword }">
          <button v-for="item in results" :key="item.url" type="button" @click="navigate(item.url)">
            <strong><Highlight :text="item.title" /></strong>
            <small>{{ item.url }}</small>
            <span v-if="keyword && (item.categories.length || item.tags.length)" class="fuwari-search-panel__meta">
              <em v-for="category in item.displayCategories" :key="`category-${category}`"><Highlight :text="taxonomyLabel(category, en)" /></em>
              <i v-for="tag in item.displayTags" :key="`tag-${tag}`"># <Highlight :text="taxonomyLabel(tag, en)" /></i>
            </span>
            <span v-if="keyword && item.excerpt"><Highlight :text="item.excerpt" /></span>
          </button>
          <p v-if="keyword && !results.length">{{ en ? `No results found for “${query}”.` : `找不到符合「${query}」的內容。` }}</p>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.fuwari-nav-search-wrap { display: flex; align-items: center; justify-content: flex-end; }
.fuwari-nav-search { display: flex; align-items: center; gap: 8px; height: var(--vp-nav-height); padding: 8px 14px; border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 35%, var(--vp-c-divider)); color: var(--vp-c-text-2); background: color-mix(in srgb, var(--vp-c-bg) 56%, transparent); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08); font-size: 20px; }
.fuwari-nav-search,
.fuwari-search-panel {
  --lg-glass-blur: var(--hb-result-blur, 3px);
  -webkit-backdrop-filter: blur(var(--hb-result-blur, 3px)) saturate(var(--hb-result-saturate, 170%));
  backdrop-filter: var(--lg-filter, ) blur(var(--hb-result-blur, 3px)) saturate(var(--hb-result-saturate, 170%));
}
.fuwari-nav-search .text,
.fuwari-nav-search .keys,
.fuwari-nav-search .key-cmd { display: none; }
:global(:root.mac .fuwari-nav-search .key-cmd) { display: inline; }
:global(:root.mac .fuwari-nav-search .key-ctrl) { display: none; }
.fuwari-nav-search kbd { font-family: inherit; font-weight: 500; }
.fuwari-nav-search:hover { color: var(--vp-c-brand-1); border-color: color-mix(in srgb, var(--vp-c-brand-1) 38%, transparent); }
.fuwari-search-overlay {
  position: fixed;
  z-index: 10020;
  inset: 0;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: calc(var(--vp-nav-height, 64px) + 2rem) 1rem 1rem;
  background: rgb(6 14 35 / 36%);
}
.fuwari-search-panel {
  display: flex;
  background:var(--hb-reading-surface, rgb(10 24 40 / 94%));
  box-shadow: 0 18px 60px #06132440;
  --vp-c-text-1: var(--hb-glass-ink);
  --vp-c-text-2: var(--hb-glass-sub);
  --vp-c-brand-1: var(--hb-reading-accent, #9df6ff);
  flex-direction: column;
  width: min(42rem, 100%);
  max-height: min(42rem, calc(100dvh - var(--vp-nav-height, 64px) - 4rem));
  overflow: hidden;
  border-radius: var(--hb-radius-panel);
  color: var(--vp-c-text-1);
}
.fuwari-search-panel__input {
  --lg-glass-fill: color-mix(in srgb, var(--vp-c-bg) 33%, transparent);
  --lg-glass-blur: 1px;
  flex: none;
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin: 10px 10px 0;
  padding: 8px 10px 8px 16px;
  border-radius: 999px;
  color: var(--vp-c-brand-1);
}
.fuwari-search-panel__input:focus-within { outline: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 42%, transparent) }
.fuwari-search-panel__input input::placeholder { color: inherit; opacity: .85 }
.fuwari-search-panel__input input { min-width: 0; flex: 1; border: 0; color: var(--vp-c-text-1); background: transparent !important; outline: none !important; font: inherit; font-size: 1rem; }
.fuwari-search-panel__input input::-webkit-search-cancel-button { display: none; }
.fuwari-search-panel__input button { display: grid; width: 2rem; height: 2rem; place-items: center; border: 0; border-radius: 50%; color: var(--vp-c-text-2); background: var(--vp-c-bg-soft); cursor: pointer; }
.fuwari-search-panel__results { max-height: calc(min(42rem, 100vh - var(--vp-nav-height, 64px) - 4rem) - 3.6rem); overflow-y: auto; overscroll-behavior: contain; padding: 0.5rem; }
.fuwari-search-panel__results > button { display: grid; min-width: 0; width: 100%; overflow: hidden; padding: 0.7rem 0.8rem; border: 0; border-radius: 0.7rem; color: inherit; background: transparent; text-align: left; white-space: normal; cursor: pointer; }
.search-filters { display:flex; gap:4px; margin:12px 14px 0; flex:none }
.search-filters button { flex:1; padding:7px 0; border-radius:999px; color:var(--vp-c-text-2); font-size:14px; font-weight:600 }
.search-filters button:hover { background:var(--hb-menu-tint) }
.search-filters button[aria-pressed=true] { color:var(--vp-c-brand-1); background:color-mix(in srgb, currentColor 14%, transparent); box-shadow:inset 0 0 0 1px currentColor }
.search-filters button:focus-visible { outline:2px solid var(--vp-c-text-1); outline-offset:1px }
.quick-links { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px }
.quick-links > button { align-content:start; background:var(--hb-menu-tint) }
.quick-links > button:hover { box-shadow:inset 0 0 0 1px var(--vp-c-brand-1) }
.fuwari-search-panel__results :deep(mark) { background:color-mix(in srgb, var(--vp-c-brand-1) 24%, transparent); color:var(--vp-c-text-1); border-radius:3px; font-weight:700 }
@media (max-width:480px) { .quick-links { grid-template-columns:minmax(0,1fr) } }
.search-summary, .shortcuts { display:flex; align-items:center; gap:6px }
.search-summary { justify-content:space-between; padding:12px 20px 0; color:var(--vp-c-text-2); font-size:13px }
.search-summary b { display:inline-block; font-variant-numeric:tabular-nums; animation:hb-reveal var(--hb-motion-fast) var(--hb-ease-out) }
@media (pointer: coarse), (max-width:767px) { .shortcuts { display:none } }
.fuwari-search-panel__results > button:is(:hover,:focus-visible) { background: var(--hb-menu-tint); }
.fuwari-search-panel__results > button:focus-visible { outline:2px solid var(--hb-glass-ink); outline-offset:-2px }
.fuwari-search-panel__results strong { min-width: 0; color: var(--vp-c-text-1); overflow-wrap: anywhere; }
.fuwari-search-panel__results small { min-width: 0; margin: 0.12rem 0 0.25rem; color: var(--vp-c-brand-1); overflow-wrap: anywhere; }
.fuwari-search-panel__results span,
.fuwari-search-panel__results p { min-width: 0; color: var(--vp-c-text-2); font-size: 0.85rem; line-height: 1.55; overflow-wrap: anywhere; word-break: break-word; }
.fuwari-search-panel__meta { display: flex; flex-wrap: wrap; gap: 0.3rem; margin: 0.12rem 0 0.35rem; }
.fuwari-search-panel__meta em,
.fuwari-search-panel__meta i { padding: 0.12rem 0.42rem; border-radius: 999px; color: var(--vp-c-brand-1); background: color-mix(in srgb, var(--vp-c-brand-1) 13%, transparent); font-size: 0.72rem; font-style: normal; line-height: 1.4; }
.fuwari-search-panel__meta i { color: var(--vp-c-text-2); background: color-mix(in srgb, var(--vp-c-text-2) 12%, transparent); }
.fuwari-search-panel__results p { padding: 1rem; color: var(--vp-c-text-1); font-weight: 600; text-shadow: 0 0 5px var(--vp-c-bg); text-align: center; }
@media (min-width: 768px) {
  .fuwari-nav-search-wrap { flex-grow: 1; padding-left: 24px; }
  .fuwari-nav-search { height: auto; padding: 8px 12px; border-radius: 8px; font-size: 14px; line-height: 1; }
  .fuwari-nav-search .text { display: inline; font-size: 13px; }
  .fuwari-nav-search .keys { display: flex; align-items: center; gap: 4px; padding: 4px 6px; border: 1px solid var(--vp-c-divider); border-radius: 4px; font-size: 12px; }
  :global(.VPNavBarSearch.search:empty) { flex-grow: 0; padding-left: 0; }
}
@media (min-width: 960px) {
  .fuwari-nav-search-wrap { padding-left: 32px; }
}
@media (max-width: 767px) {
  .fuwari-search-overlay { padding-top: calc(var(--vp-nav-height, 64px) + 0.75rem); }
  .fuwari-nav-search { border-color: transparent; background: transparent; box-shadow: none; -webkit-backdrop-filter: none; backdrop-filter: none; }
  .fuwari-nav-search:hover { color: var(--hb-mobile-nav-control-hover, var(--vp-c-brand-1)); border-color: transparent; background: transparent; box-shadow: none; }
  .fuwari-nav-search:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: -4px; }
}
</style>
