<script setup lang="ts">
import { nextTick, onMounted, onBeforeUnmount, ref } from 'vue'
import { useData, useRouter } from 'vitepress'
import { ArrowRight, BookOpen, X } from 'lucide-vue-next'

const props = defineProps<{ listing?: boolean }>()
const { page, lang } = useData()
const router = useRouter()
const en = lang.value.startsWith('en')
const section = page.value.relativePath.replace(/^en\//, '').split('/')[0]
const key = 'hb-reading:' + lang.value + ':' + section
interface Bookmark {
  path: string
  title: string
  heading: string
  anchor: string
  fraction: number
  percent: number
}
const saved = ref<Bookmark>()
let body: HTMLElement | null
let timer: number | undefined
let path: string

function dismiss() {
  saved.value = undefined
  localStorage.removeItem(key)
}

// Ignore entrance transforms when measuring the article and its headings.
function readingTop(element: HTMLElement) {
  let top = -window.scrollY
  for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) {
    top += node.offsetTop
  }
  return top
}

function record() {
  if (timer === undefined) return
  clearTimeout(timer)
  timer = undefined
  if (!body || location.pathname !== path) return
  const top = readingTop(body)
  const bottom = top + body.offsetHeight
  const distance = body.offsetHeight - innerHeight + 110
  if (distance < 300 || top > -80) return
  if (bottom <= innerHeight + 16) {
    if (JSON.parse(localStorage.getItem(key) || 'null')?.path === path) dismiss()
    return
  }
  const headings = [...body.querySelectorAll<HTMLElement>('h2[id], h3[id]')]
  const next = headings.findIndex(h => readingTop(h) > 110)
  const previous = headings[(next < 0 ? headings.length : next) - 1]
  const start = previous ? readingTop(previous) : top
  const end = next < 0 ? bottom : readingTop(headings[next])
  const mark: Bookmark = {
    path, title: page.value.title, heading: previous?.innerText.replace(/\u200b/g, '').trim() || '',
    anchor: previous?.id || '', fraction: (110 - start) / (end - start),
    percent: Math.min(99, Math.round((110 - top) / distance * 100))
  }
  localStorage.setItem(key, JSON.stringify(mark))
}

function onScroll() {
  clearTimeout(timer)
  timer = window.setTimeout(record, 220)
}

onMounted(() => {
  path = location.pathname
  const mark: Bookmark | null = JSON.parse(localStorage.getItem(key) || 'null')
  if (mark && (props.listing || mark.path === path)) saved.value = mark
  if (props.listing) return
  body = document.querySelector('.VPDoc .vp-doc')
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('pagehide', record)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('pagehide', record)
})

async function resume() {
  const mark = saved.value!
  if (props.listing) await router.go(mark.path)
  await nextTick()
  requestAnimationFrame(() => {
    const content = document.querySelector<HTMLElement>('.VPDoc .vp-doc')
    if (!content) return
    const headings = [...content.querySelectorAll<HTMLElement>('h2[id], h3[id]')]
    const index = headings.findIndex(h => h.id === mark.anchor)
    const start = readingTop(headings[index] ?? content)
    const next = headings[index + 1]
    const end = next ? readingTop(next) : readingTop(content) + content.offsetHeight
    window.scrollBy({ top: start + (end - start) * mark.fraction - 110, behavior: 'instant' })
  })
}
</script>

<template>
  <aside v-if="saved" class="reading-return">
    <button type="button" data-no-glass @click="resume">
      <BookOpen :size="21" />
      <span>
        <b>{{ en ? 'Continue reading' : '繼續閱讀' }} · {{ saved.percent }}%</b>
        <strong>{{ saved.title }}</strong>
        <small v-if="saved.heading">{{ saved.heading }}</small>
      </span>
      <ArrowRight :size="18" />
    </button>
    <button type="button" data-no-glass :aria-label="en ? 'Remove reading position' : '清除閱讀進度'" @click="dismiss"><X :size="16" /></button>
    <i :style="{width: saved.percent + '%'}" />
  </aside>
</template>

<style scoped>
.reading-return {
  position: relative;
  display: flex;
  align-items: center;
  overflow: hidden;
  margin-block: 12px 18px;
  border-radius: var(--hb-radius-control);
  background: var(--hb-card-light), var(--hb-glass);
  box-shadow: var(--hb-card-shadow);
  color: var(--hb-glass-ink);
  text-align: left;
}
button { display:flex; align-items:center; justify-content:center; gap:14px; min-width:44px; min-height:44px; color:inherit; cursor:pointer; outline-offset:-4px }
button:first-child { flex:1; min-width:0; padding:14px 0 14px 18px; text-align:left }
span { display:grid; gap:3px; flex:1; min-width:0; line-height:1.4 }
b,small { font-size:13px; color:var(--hb-glass-sub) }
strong,small { overflow:hidden; text-overflow:ellipsis; white-space:nowrap }
strong { font-size:16px }
i { position:absolute; bottom:0; height:3px; background:linear-gradient(90deg,#0092a3,#41c7b9) }
button:hover strong { text-decoration:underline; text-underline-offset:3px }
@media (prefers-reduced-motion:no-preference) {
  aside { animation:hb-reveal var(--hb-motion-base) var(--hb-ease-out) }
  button svg:last-child { transition:translate .2s }
  button:first-child:hover svg:last-child { translate:3px }
}
</style>
