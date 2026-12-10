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
vi.mock('../.vitepress/theme/fuwari/search.data', () => ({ data: [] }))

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

it('hydrates closed overlays without consuming the server loading frame', async () => {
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

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(document.querySelector('.fuwari-search-overlay')).toBeNull()
  } finally {
    app.unmount()
  }
})
