import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import { backgroundThemes, themeCategories } from '../.vitepress/theme/background/themes.ts'
import { bitThemes } from '../.vitepress/theme/background/bitThemes.ts'

test('the 69 original Bits scenes remain registered with their demo interactions', () => {
  assert.ok(Object.keys(bitThemes).length >= 69)
  for (const [id, scene] of Object.entries(bitThemes)) {
    const options = scene.options(false)
    for (const key of ['interactive', 'mouseInteraction', 'intro']) {
      assert.notEqual(options[key], false, id + ' disables ' + key)
    }
    assert.equal(options.dpr, undefined, id)
    assert.equal(options.opacity, undefined, id)
  }
  assert.equal(bitThemes.gridscan.options(false).enableWebcam, false)
  assert.equal(bitThemes.hyperspeed.options(false).theme, 'dark')
  assert.equal(bitThemes.hyperspeed.options(true).theme, 'light')
  assert.match(bitThemes.griddistortion.options(false).imageSrc, /night-landscape\.webp$/)
})

test('every selectable scene has a unique ID, valid preview paths, and R2 redirect coverage', async () => {
  const ids = backgroundThemes.map(([, , id]) => id)
  assert.equal(new Set(ids).size, ids.length)

  const redirectsRaw = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8')
  const redirectRules = redirectsRaw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => line.split(/\s+/))
  const previewRedirect = redirectRules.find(([source]) => source === '/theme-previews/*')
  assert.ok(previewRedirect, 'public/_redirects 必須涵蓋 /theme-previews/*')
  assert.equal(previewRedirect[1], 'https://cdn.holybear.tw/theme-previews/:splat')
  assert.ok(['301', '302'].includes(previewRedirect[2]))

  const navHandler = readFileSync(new URL('../.vitepress/theme/NavThemeHandler.vue', import.meta.url), 'utf8')
  const bitsBackground = readFileSync(new URL('../.vitepress/theme/background/BitsBackground.vue', import.meta.url), 'utf8')
  assert.match(navHandler, /withBase\(['"]\/theme-previews\/['"]\s*\+\s*(?:preview|item)\.id\s*\+\s*['"]\.webp['"]\)/)
  assert.match(navHandler, /withBase\(['"]\/theme-previews\/large\/['"]\s*\+\s*preview\.id\s*\+\s*['"]\.webp['"]\)/)
  assert.match(bitsBackground, /withBase\(['"]\/theme-previews\/['"]\s*\+\s*theme\s*\+\s*['"]\.webp['"]\)/)

  const themePreviewsDir = new URL('../public/theme-previews/', import.meta.url)
  const hasLocalPreviews = existsSync(themePreviewsDir)

  for (const id of ids) {
    if (id === 'none') continue
    assert.match(id, /^[a-z0-9]+$/, id)
    const previewPath = `/theme-previews/${id}.webp`
    const largePath = `/theme-previews/large/${id}.webp`
    assert.match(previewPath, /^\/theme-previews\/[a-z0-9]+\.webp$/, id)
    assert.match(largePath, /^\/theme-previews\/large\/[a-z0-9]+\.webp$/, id)

    if (hasLocalPreviews) {
      const preview = new URL(`../public${previewPath}`, import.meta.url)
      const { width, height, format } = await sharp(readFileSync(preview)).metadata()
      assert.deepEqual([width, height, format], [384, 216, 'webp'], id)
      const large = new URL(`../public${largePath}`, import.meta.url)
      const image = await sharp(readFileSync(large)).metadata()
      assert.deepEqual([image.width, image.height, image.format], [1152, 1152, 'webp'], id)
    }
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
