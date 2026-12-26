<script setup lang="ts">
import { vGlass } from './fuwari/utils/liquidGlass'
import { revealPanel } from './revealPanel'
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { Check, ChevronDown, Palette, Search, X } from 'lucide-vue-next'
import { useData, withBase } from 'vitepress'
import { themeCategories, backgroundThemes, defaultTheme, selectBackgroundTheme, THEME_CHANGE_EVENT, getInitialBackgroundTheme } from './background/themes'

const { lang } = useData()
const en = computed(() => lang.value.startsWith('en'))
const currentTheme = ref<string>(defaultTheme)
const picker = ref<HTMLDialogElement>()
const opened = ref(false)
const category = ref('all')
const search = ref<HTMLInputElement>()
const query = ref('')
const searchLabel = computed(() => en.value ? 'Search themes' : '搜尋中英文名稱')
const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[\s_-]+/g, '')
const needle = computed(() => normalize(query.value))
const items = backgroundThemes.map(([zh, english, id, icon, group]) => {
  return {
    zh: zh.slice(icon.length).trim(), english: english.slice(icon.length).trim(), id, group,
    keywords: [zh, english, id].map(normalize)
  }
})
const categories = themeCategories.map(([id, zh, english]) => ({
  id, zh, english,
  count: items.filter(item => item.id !== 'none' && (id === 'all' || id === item.group)).length
}))
const currentCategory = computed(() => categories.find(item => item.id === category.value))
const visible = computed(() => items.filter(item => item.id !== 'none' &&
  (category.value === 'all' || category.value === item.group) &&
  (!needle.value || item.keywords.some(key => key.includes(needle.value)))))
const selected = computed(() => items.find(item => item.id === currentTheme.value))
const previewId = ref('')
let hoverTimer: ReturnType<typeof setTimeout>
function cancelHover() { clearTimeout(hoverTimer) }
function previewOnHover(event: PointerEvent, id: string) {
  if (event.pointerType === 'touch') return
  hoverTimer = setTimeout(() => { previewId.value = id }, 120)
}
const preview = computed(() => visible.value.find(item => item.id === previewId.value)
  ?? visible.value.find(item => item.id === currentTheme.value) ?? visible.value[0])
function clearSearch() {
  query.value = ''
  search.value?.focus()
}
function onSearchKey(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Escape' && query.value) {
    event.preventDefault()
    clearSearch()
  } else if (event.key === 'Enter' || event.key === 'ArrowDown') {
    event.preventDefault()
    picker.value?.querySelector<HTMLButtonElement>('[data-choice]')?.focus()
  }
}
function changeTheme(theme: string, userInitiated = true) {
  if (theme === 'mapleforest' || theme === 'henesys') picker.value?.close()
  selectBackgroundTheme(theme, currentTheme.value !== theme && userInitiated)
}
function handleThemeChange(event: Event) {
  currentTheme.value = (event as CustomEvent).detail.theme
}
async function openPicker(trigger?: Element) {
  previewId.value = ''
  opened.value = true
  category.value = 'all'
  query.value = ''
  const hamburger = document.querySelector<HTMLElement>('.VPNavBarHamburger[aria-expanded="true"]')
  const origin = (hamburger ?? trigger)?.getBoundingClientRect()
  hamburger?.click()
  hamburger?.focus()
  await nextTick()
  picker.value?.showModal()
  revealPanel(picker.value!, origin)
  // Keep the software keyboard closed until a touch user asks to type.
  if (window.matchMedia('(pointer: fine)').matches) search.value?.focus()
}
function handleClick(event: MouseEvent) {
  if (!(event.target instanceof Element)) return
  const link = event.target.closest('a[href$="#background-picker"]')
  if (!link) return
  event.preventDefault()
  event.stopPropagation()
  openPicker(link)
}
function handleHashChange(event?: HashChangeEvent) {
  const hash = location.hash
  if (hash === '#background-picker') openPicker()
  else {
    const match = items.find(item => hash === '#theme-' + item.id)
    if (!match) return
    changeTheme(match.id, Boolean(event))
  }
  history.replaceState(history.state, '', location.pathname + location.search)
}
onMounted(() => {
  currentTheme.value = getInitialBackgroundTheme()
  window.addEventListener(THEME_CHANGE_EVENT, handleThemeChange)
  document.addEventListener('click', handleClick, true)
  window.addEventListener('hashchange', handleHashChange)
  handleHashChange()
})
onUnmounted(() => {
  cancelHover()
  window.removeEventListener(THEME_CHANGE_EVENT, handleThemeChange)
  document.removeEventListener('click', handleClick, true)
  window.removeEventListener('hashchange', handleHashChange)
})
</script>

<template>
  <ClientOnly>
    <Teleport :key="lang" to='.VPNavBarMenu a[href$="#background-picker"]'>
      <Palette class="hb-theme-icon" :size="19" aria-hidden="true" />
    </Teleport>
    <Teleport to="body">
      <dialog ref="picker" v-glass class="hb-picker" aria-labelledby="hb-picker-title" @click.self="picker?.close()" @close="opened = false">
        <div class="panel">
          <header>
            <div>
              <h2 id="hb-picker-title">{{ en ? 'Themes' : '佈景主題' }}</h2>
              <p>{{ en ? 'Current · ' : '使用中 · ' }}{{ en ? selected?.english : selected?.zh }}</p>
            </div>
            <button class="close" :aria-label="en ? 'Close' : '關閉'" autofocus @click="picker?.close()">×</button>
          </header>
          <div class="filters">
            <div class="category">
              <span aria-hidden="true">{{ en ? currentCategory?.english : currentCategory?.zh }}</span>
              <select v-model="category" :aria-label="en ? 'Theme category' : '佈景分類'">
                <option v-for="item in categories" :key="item.id" :value="item.id">
                  {{ en ? item.english : item.zh }} ({{ item.count }})
                </option>
              </select>
              <ChevronDown :size="16" aria-hidden="true" />
            </div>
            <div class="theme-search">
              <Search :size="17" aria-hidden="true" />
              <input ref="search" v-model="query" type="text" inputmode="search" autocomplete="off"
                :placeholder="searchLabel" :aria-label="searchLabel" @keydown.stop="onSearchKey" />
              <button v-if="query" :aria-label="en ? 'Clear search' : '清除搜尋'" @click="clearSearch">
                <X :size="16" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div v-if="opened" class="gallery">
            <figure v-if="preview" class="preview" aria-hidden="true">
              <picture :key="preview.id" :style="{ backgroundImage: `url(${withBase('/theme-previews/' + preview.id + '.webp')})` }">
                <source media="(min-height: 621px)" :srcset="withBase('/theme-previews/large/' + preview.id + '.webp')" />
                <img class="no-zoom" :src="withBase('/theme-previews/' + preview.id + '.webp')" alt="" />
              </picture>
              <figcaption>
                <small>{{ preview.id === currentTheme ? (en ? 'IN USE' : '使用中') : (en ? 'PREVIEW' : '佈景預覽') }}</small>
                <strong :key="preview.id">{{ en ? preview.english : preview.zh }}</strong>
              </figcaption>
            </figure>
            <div :key="category + ':' + needle" class="choices">
              <div v-if="!visible.length" class="empty">
                <p>{{ en ? 'No matching themes.' : '找不到符合的佈景。' }}</p>
                <button @click="category = 'all'; clearSearch()">{{ en ? 'Show all themes' : '顯示全部佈景' }}</button>
              </div>
              <button v-for="item in visible" :key="item.id" :data-choice="item.id"
                @pointerenter="previewOnHover($event, item.id)" @pointerleave="cancelHover"
                @focus="cancelHover(); previewId = item.id"
                :aria-pressed="currentTheme === item.id" @click="changeTheme(item.id)">
                <img class="swatch no-zoom" :src="withBase('/theme-previews/' + item.id + '.webp')" alt="" width="384" height="216" loading="lazy" />
                {{ en ? item.english : item.zh }}
                <span v-if="currentTheme === item.id" class="check" aria-hidden="true"><Check :size="15" /></span>
              </button>
            </div>
          </div>
          <div class="bottom">
            <button :aria-pressed="currentTheme === 'none'" @click="changeTheme('none')">
              {{ en ? 'No background' : '無背景' }} {{ currentTheme === 'none' ? '✓' : '' }}
            </button>
            <p role="status">{{ en ? (visible.length === 1 ? '1 theme' : visible.length + ' themes') : visible.length + ' 款佈景' }}</p>
          </div>
        </div>
      </dialog>
    </Teleport>
  </ClientOnly>
</template>

<style scoped>
.hb-picker {
  --ink: var(--hb-menu-text);
  --line: color-mix(in srgb, var(--ink) 18%, transparent);
  --tile: color-mix(in srgb, var(--hb-menu-surface) 62%, transparent);
  --active: var(--hb-menu-active);
  --tint: var(--hb-menu-tint);
  position: fixed; inset: 0; margin: auto; padding: 0; border: 0; border-radius: var(--hb-radius-panel);
  width: min(980px, 94vw); max-width: none; max-height: 90dvh;
  background: var(--hb-menu-surface); color: var(--ink); box-shadow: 0 20px 90px #040b2745;
}
@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
  .hb-picker {
    background: color-mix(in srgb, var(--hb-menu-surface) 66%, transparent);
    -webkit-backdrop-filter: blur(var(--hb-result-blur, 3px)) saturate(var(--hb-result-saturate, 170%));
    backdrop-filter: var(--lg-filter, ) blur(var(--hb-result-blur, 3px)) saturate(var(--hb-result-saturate, 170%));
    box-shadow: inset 0 0 0 1px #ffffff42, 0 20px 90px #040b2745;
  }
  html.holy-bear-constrained-device .hb-picker {
    background: color-mix(in srgb, var(--hb-menu-surface) 74%, transparent);
  }
}
.hb-picker::backdrop { background: transparent }
.panel { display: flex; flex-direction: column; height: min(760px, 90dvh); padding: var(--hb-space-6); gap: var(--hb-space-4) }
header, .filters, .bottom { display: flex; align-items: center; justify-content: space-between; gap: 5px }
.filters { gap: 10px }
.category, .theme-search {
  display: flex; align-items: center; min-width: 0;
  border: 1px solid var(--line); border-radius: 12px; background: var(--tile);
}
.category { position: relative; width: min(44%, 210px); height: 42px }
.category span {
  padding: 0 28px 0 12px; overflow: hidden; white-space: nowrap;
  text-overflow: ellipsis; font-size: 15px; font-weight: 600;
}
.category select {
  position: absolute; inset: 0; width: 100%; height: 100%;
  opacity: 0; font-size: 16px; cursor: pointer;
}
.category option { color: CanvasText; background: Canvas }
.category svg { position: absolute; right: 10px; pointer-events: none }
.theme-search { flex: 1; padding-left: 12px }
.theme-search:focus-within, .category:focus-within { border-color: var(--active); box-shadow: 0 0 0 1px var(--active) }
.theme-search input { min-width: 0; flex: 1; height: 40px; padding: 0 8px; color: var(--ink); background: transparent; outline: none; font-size: 16px }
.theme-search input::placeholder { color: var(--ink); opacity: .8 }
.theme-search button { display: grid; width: 40px; height: 40px; place-items: center }
.hb-picker h2 { font-size: 22px; line-height: 1.4; font-weight: 750; color: var(--ink) !important }
p { font-size: 14px; color: var(--ink) }
button { color: var(--ink); font-size: 14px; font-weight: 600; padding: 8px 12px; border-radius: 12px; line-height: 1.5 }
button:focus-visible { outline: 2px solid var(--active); outline-offset: -3px }
.close { font-size: 26px; line-height: 1 }
.bottom button { background: var(--tile); border: 1px solid var(--line) }
.choices { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); align-content: start; flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; gap: 10px; padding: 1px }
.empty { grid-column: 1 / -1; text-align: center; padding: 20px 10px; background: var(--tile); border-radius: 12px }
.choices .empty button { margin: 10px auto 0; padding: 8px 12px; color: var(--active); background: var(--tint) }
.choices button { display: grid; position: relative; padding: 6px 6px 10px; gap: 8px; border: 1px solid var(--line); background: var(--tile) }
.swatch { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 8px }
.check { position: absolute; top: 10px; right: 10px; background: #113c50; color: white; border-radius: 50%; width: 23px; height: 23px; display:grid; place-items:center }
.gallery { display:flex; min-height:0; flex:1; gap:var(--hb-space-4) }
.preview { position:relative; isolation:isolate; flex:0 0 40%; margin:0; border-radius:16px; overflow:hidden; background:#102538 }
.preview picture { position:absolute; inset:0; background:center / cover; z-index:-1 }
.preview img { width:100%; height:100%; object-fit:cover }
.preview figcaption { position:absolute; inset:auto 0 0; padding:5rem 1.4rem 1.4rem; color:white; background:linear-gradient(transparent,#061528ee) }
.preview strong { display:block; font-size:clamp(20px,2vw,28px); line-height:1.3; margin-top:6px }
.preview small { font-weight:700; letter-spacing:.12em; text-shadow:0 1px 4px #001022 }
@media (prefers-reduced-motion:no-preference) {
  .preview strong { animation:hb-reveal var(--hb-motion-base) var(--hb-ease-out) }
  .preview img { animation:scene-focus .32s var(--hb-ease-out) }
  .check { animation:theme-check .32s cubic-bezier(.2,1.6,.4,1) }
}
@keyframes scene-focus { from { opacity:.7; scale:1.045 } }
@keyframes theme-check { from { scale:.4; opacity:0 } }
@media (max-width:850px) {
  .gallery { flex-direction:column; gap:10px }
  .preview { flex-basis:clamp(96px,17dvh,154px) }
  .preview figcaption { padding:2rem 1rem .75rem }
}
@media (max-height:620px) { .preview { display:none } }
button:hover, button[aria-pressed=true] { color: var(--active); background: var(--tint); border-color: var(--active) }
.bottom { padding-top: 12px; border-top: 1px solid var(--line) }
:global(html:has(.hb-picker[open])) { overflow: hidden }
@media (max-width: 560px) {
  .panel { padding: 14px; gap: 10px }
  .filters { gap: 6px }
  .category span { padding: 0 21px 0 8px; font-size: 14px }
  .category svg { right: 5px }
  .theme-search { padding-left: 8px }
  .theme-search input::placeholder { font-size: 13px }
  .choices { grid-template-columns: repeat(2,minmax(0,1fr)) }
}
@media (max-height: 620px) {
  .panel { padding: 10px; gap: 8px }
  .bottom { padding-top: 6px }
  .hb-picker h2 { font-size: 18px }
  .choices button { padding: 4px; gap: 4px }
  .choices .swatch { max-height: 18dvh }
}
@media (max-height: 430px) {
  header p { display: none }
  .choices { min-height: 92px }
  .panel { height: auto; max-height: 90dvh }
}
</style>
