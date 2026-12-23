<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useData, withBase } from 'vitepress'
import { backgroundThemes, defaultTheme, THEME_STORAGE_KEY, THEME_CHANGE_EVENT, getInitialBackgroundTheme } from './background/themes'
import { bitThemes, type BitId } from './background/bitThemes'

const { lang } = useData()
const en = computed(() => lang.value.startsWith('en'))
const currentTheme = ref<string>(defaultTheme)
const picker = ref<HTMLDialogElement>()
const opened = ref(false)
const category = ref('all')
const groups = [
  ['all', '全部', 'All'],
  ['world', '楓之谷', 'MapleStory'],
  ['bits', '光影', 'Light'],
  ['classic', '經典', 'Classic'],
  ['season', '節慶', 'Seasonal']
]
const items = backgroundThemes.map(([zh, english, id, icon]) => {
  const bit = bitThemes[id as BitId]
  const group = bit ? 'bits' : ['mapleforest', 'sunsetskycity', 'uponthesky', 'coretower'].includes(id)
    ? 'world' : ['halloween', 'christmas'].includes(id) ? 'season' : 'classic'
  return { zh: zh.slice(icon.length).trim(), english: english.slice(icon.length).trim(), id, group }
})
const visible = computed(() => items.filter(item => item.id !== 'none' &&
  (category.value === 'all' || category.value === item.group)))
const selected = computed(() => items.find(item => item.id === currentTheme.value))
function changeTheme(theme: string, userInitiated = true) {
  const changed = currentTheme.value !== theme
  try { localStorage.setItem(THEME_STORAGE_KEY, theme) } catch {}
  window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: { theme, userInitiated: changed && userInitiated } }))
  picker.value?.close()
}
function handleThemeChange(event: Event) {
  currentTheme.value = (event as CustomEvent).detail.theme
}
function openPicker() {
  opened.value = true
  category.value = 'all'
  document.querySelector<HTMLElement>('.VPNavBarHamburger[aria-expanded="true"]')?.click()
  picker.value?.showModal()
  picker.value?.querySelector('.choices')?.scrollTo(0, 0)
}
function handleClick(event: MouseEvent) {
  if (!(event.target instanceof Element) || !event.target.closest('a[href$="#background-picker"]')) return
  event.preventDefault()
  event.stopPropagation()
  openPicker()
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
  window.removeEventListener(THEME_CHANGE_EVENT, handleThemeChange)
  document.removeEventListener('click', handleClick, true)
  window.removeEventListener('hashchange', handleHashChange)
})
</script>

<template>
  <ClientOnly>
    <Teleport to="body">
      <dialog ref="picker" class="hb-picker" aria-labelledby="hb-picker-title" @click.self="picker?.close()" @close="opened = false">
        <div class="panel">
          <header>
            <div>
              <h2 id="hb-picker-title">{{ en ? 'Themes' : '佈景主題' }}</h2>
              <p>{{ en ? 'Current · ' : '使用中 · ' }}{{ en ? selected?.english : selected?.zh }}</p>
            </div>
            <button class="close" :aria-label="en ? 'Close' : '關閉'" autofocus @click="picker?.close()">×</button>
          </header>
          <div class="filters">
            <button v-for="[id, zh, english] in groups" :key="id" :aria-pressed="category === id"
              @click="category = id">{{ en ? english : zh }}</button>
          </div>
          <div v-if="opened" :key="category" class="choices">
            <button v-for="item in visible" :key="item.id" :data-choice="item.id"
              :aria-pressed="currentTheme === item.id" @click="changeTheme(item.id)">
              <img class="swatch no-zoom" :src="withBase('/theme-previews/' + item.id + '.webp')" alt="" width="384" height="216" loading="lazy" />
              {{ en ? item.english : item.zh }}
              <span v-if="currentTheme === item.id" class="check" aria-hidden="true">✓</span>
            </button>
          </div>
          <div class="bottom">
            <button :aria-pressed="currentTheme === 'none'" @click="changeTheme('none')">
              {{ en ? 'No background' : '無背景' }} {{ currentTheme === 'none' ? '✓' : '' }}
            </button>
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
  position: fixed; inset: 0; margin: auto; padding: 0; border: 0; border-radius: 22px;
  width: min(680px, 94vw); max-width: none; max-height: 90dvh;
  background: var(--hb-menu-surface); color: var(--ink); box-shadow: 0 20px 90px #040b2745;
}
@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
  .hb-picker {
    background: color-mix(in srgb, var(--hb-menu-surface) 66%, transparent);
    -webkit-backdrop-filter: blur(26px) saturate(160%);
    backdrop-filter: blur(26px) saturate(160%);
    box-shadow: inset 0 0 0 1px #ffffff42, 0 20px 90px #040b2745;
  }
  html.holy-bear-constrained-device .hb-picker {
    background: color-mix(in srgb, var(--hb-menu-surface) 85%, transparent);
    -webkit-backdrop-filter: blur(10px);
    backdrop-filter: blur(10px);
  }
}
.hb-picker::backdrop { background: #07152c52 }
.panel { display: flex; flex-direction: column; max-height: 90dvh; padding: 22px; gap: 16px }
header, .filters, .bottom { display: flex; align-items: center; justify-content: space-between; gap: 5px }
.hb-picker h2 { font-size: 22px; line-height: 1.4; font-weight: 750; color: var(--ink) !important }
p { font-size: 14px; color: var(--ink) }
button { color: var(--ink); font-size: 14px; font-weight: 600; padding: 8px 12px; border-radius: 12px; line-height: 1.5 }
button:focus-visible { outline: 2px solid var(--active); outline-offset: -3px }
.close { font-size: 26px; line-height: 1 }
.filters { flex-wrap: wrap; justify-content: start }
.filters button, .bottom button { background: var(--tile); border: 1px solid var(--line) }
.choices { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); overflow-y: auto; overscroll-behavior: contain; gap: 10px; padding: 1px }
.choices button { display: grid; position: relative; padding: 6px 6px 10px; gap: 8px; border: 1px solid var(--line); background: var(--tile) }
.swatch { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 8px }
.check { position: absolute; top: 10px; right: 10px; background: #113c50; color: white; border-radius: 50%; width: 23px; line-height: 23px }
button:hover, button[aria-pressed=true] { color: var(--active); background: var(--tint); border-color: var(--active) }
.bottom { padding-top: 12px; border-top: 1px solid var(--line) }
:global(html:has(.hb-picker[open])) { overflow: hidden }
@media (max-width: 560px) {
  .panel { padding: 14px; gap: 12px }
  .choices { grid-template-columns: repeat(2,minmax(0,1fr)) }
  .filters button { padding: 8px; font-size: 13px }
}
</style>
