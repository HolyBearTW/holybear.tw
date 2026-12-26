// @vitest-environment jsdom

import { afterEach, expect, it, vi } from 'vitest'
import { createSSRApp, h, nextTick, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import MigrationNotice from '../.vitepress/components/MigrationNotice.vue'
import FuwariSearch from '../.vitepress/theme/fuwari/components/FuwariSearch.vue'

vi.mock('vitepress', () => ({
  useData: () => ({ lang: ref('zh-TW') }),
  useRouter: () => ({ go: vi.fn() }),
}))
vi.mock('../.vitepress/theme/fuwari/search.data', () => ({ data: [
  { url: '/docs/rose', title: 'Rose Bot', kind: 'doc', text: '', description: '', categories: [], tags: [] },
  { url: '/converter', title: '簡繁轉換', kind: 'tool', text: '', description: '', categories: [], tags: [] },
] }))

afterEach(() => {
  delete HTMLElement.prototype.animate
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

it('hydrates closed overlays without consuming the server loading frame', async () => {
  HTMLElement.prototype.animate = vi.fn()
  const createApp = () => createSSRApp({
    render: () => [
      h(MigrationNotice, { introFinished: false }),
      h(FuwariSearch),
    ],
  })
  const context = {}
  const markup = await renderToString(createApp(), context)
  expect(context.teleports?.body).toBeUndefined()
  document.body.innerHTML = '<div id="holy-bear-boot-frame">Loading</div><div id="app">' + markup + '</div>'
  const bootFrame = document.getElementById('holy-bear-boot-frame')
  const error = vi.spyOn(console, 'error')
  const warning = vi.spyOn(console, 'warn')
  const app = createApp()

  app.mount('#app')
  try {
    expect(error).not.toHaveBeenCalled()
    expect(warning).not.toHaveBeenCalled()
    expect(document.getElementById('holy-bear-boot-frame')).toBe(bootFrame)

    document.querySelector('.fuwari-nav-search')?.click()
    await nextTick()
    expect(document.querySelector('body > .fuwari-search-overlay [role="dialog"]')).not.toBeNull()
    expect(HTMLElement.prototype.animate).toHaveBeenCalledOnce()
    const results = document.querySelector('.fuwari-search-panel__results')
    expect(results.textContent).toContain('簡繁轉換')
    const input = document.querySelector('.fuwari-search-panel input')
    input.value = 'rose'
    input.dispatchEvent(new Event('input'))
    await nextTick()
    expect(results.querySelector('mark').textContent).toBe('Rose')
    document.querySelector('.search-filters button:last-child').click()
    await nextTick()
    expect(document.querySelector('.fuwari-search-panel__results button')).toBeNull()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(document.querySelector('.fuwari-search-overlay')).toBeNull()
  } finally {
    app.unmount()
  }
})
