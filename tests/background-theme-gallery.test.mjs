import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import { backgroundThemes, themeCategories } from '../.vitepress/theme/background/themes.ts'
import { bitThemes } from '../.vitepress/theme/background/bitThemes.ts'

test('every selectable scene has a unique ID and a real 16:9 preview', async () => {
  const ids = backgroundThemes.map(([, , id]) => id)
  assert.equal(new Set(ids).size, ids.length)
  for (const id of ids) {
    if (id === 'none') continue
    const preview = new URL('../public/theme-previews/' + id + '.webp', import.meta.url)
    const { width, height, format } = await sharp(readFileSync(preview)).metadata()
    assert.deepEqual([width, height, format], [384, 216, 'webp'], id)
  }
})

test('each Vue Bits scene is selectable and supplies both homepage title colors', () => {
  const css = readFileSync(new URL('../.vitepress/theme/styles/atmosphere.css', import.meta.url), 'utf8')
  for (const id of Object.keys(bitThemes)) {
    assert.ok(backgroundThemes.some(([, , key]) => key === id), id)
    const palette = css.split('[data-background-theme="' + id + '"]')[1]?.split('}')[0] ?? ''
    assert.match(palette, /--hb-a:/, id)
    assert.match(palette, /--hb-b:/, id)
  }
})

test('each scene has a filter and each filter contains scenes', () => {
  const filters = themeCategories.map(([id]) => id).filter(id => id !== 'all')
  const scenes = backgroundThemes.filter(([, , id]) => id !== 'none')
  assert.deepEqual(new Set(scenes.map(([, , , , group]) => group)), new Set(filters))
  assert.equal(backgroundThemes.find(([, , id]) => id === 'liquidchrome')?.[4], 'flow')
})
