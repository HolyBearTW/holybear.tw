import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'

const manifestUrl = new URL('../public/themes/upon-the-sky/map-200090010.json', import.meta.url)
const localManifest = existsSync(manifestUrl)
  ? JSON.parse(readFileSync(manifestUrl, 'utf8'))
  : null

function findObject(manifest, layerNumber, l2) {
  const layer = manifest.objects.layers.find((entry) => entry.layer === layerNumber)
  return layer?.objects.find((entry) => entry.l2 === String(l2))
}

test('redirects /themes/* to Cloudflare R2 and preserves manifest loading and cross-origin rendering logic', () => {
  const redirectsRaw = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8')
  const redirectRules = redirectsRaw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => line.split(/\s+/))
  const themesRedirect = redirectRules.find(([source]) => source === '/themes/*')
  assert.ok(themesRedirect, 'public/_redirects 必須涵蓋 /themes/*')
  assert.equal(themesRedirect[1], 'https://cdn.holybear.tw/themes/:splat')
  assert.ok(['301', '302'].includes(themesRedirect[2]))

  const mediaProxySource = readFileSync(new URL('../.vitepress/mediaProxy.ts', import.meta.url), 'utf8')
  assert.match(mediaProxySource, /'\/themes'/)

  const componentSource = readFileSync(
    new URL('../.vitepress/theme/background/UponTheSkyBackground.vue', import.meta.url),
    'utf8',
  )
  assert.match(componentSource, /const MANIFEST_URL = '\/themes\/upon-the-sky\/map-200090010\.json'/)
  assert.match(componentSource, /await fetch\(MANIFEST_URL\)/)
  assert.match(componentSource, /if \(!response\.ok\) throw new Error\(`Manifest request failed: \$\{response\.status\}`\)/)
  assert.match(componentSource, /manifest = await response\.json\(\) as MapManifest/)
  assert.match(componentSource, /image\.crossOrigin = 'anonymous'/)
  assert.match(componentSource, /sort\(\(a, b\) => a\.layer - b\.layer\)/)
  assert.match(componentSource, /sort\(\(a, b\) => a\.z - b\.z \|\| a\.index - b\.index\)/)

  const forestBackdropSource = readFileSync(
    new URL('../.vitepress/theme/maplestory/ForestBackdrop.vue', import.meta.url),
    'utf8',
  )
  for (const source of [componentSource, forestBackdropSource]) {
    const themePaths = [...source.matchAll(/['"](\/themes\/[^'"]+)['"]/g)].map((match) => match[1])
    assert.ok(themePaths.length > 0)
    for (const assetPath of themePaths) {
      assert.match(assetPath, /^\/themes\/upon-the-sky\/[A-Za-z0-9/_-]+\.(?:json|png|webp)$/)
    }
  }
})

test('keeps the audited WZ origins for the Ossyria ship parts and renderer origin handling', () => {
  const componentSource = readFileSync(
    new URL('../.vitepress/theme/background/UponTheSkyBackground.vue', import.meta.url),
    'utf8',
  )
  assert.match(componentSource, /const drawX = screenX - origin\.x \* scale/)
  assert.match(componentSource, /const drawY = screenY - origin\.y \* scale/)
  assert.match(componentSource, /return \{ asset: object\.asset, origin: object\.origin \}/)
  assert.match(componentSource, /return \{ asset: frame\.asset, origin: frame\.origin \}/)

  if (!localManifest) return

  assert.deepEqual(findObject(localManifest, 1, 2)?.origin, { x: 366, y: 172 })
  assert.deepEqual(findObject(localManifest, 1, 0)?.origin, { x: 69, y: 122 })

  const exhaust = findObject(localManifest, 3, 13)
  assert.deepEqual(exhaust?.frames?.[0]?.origin, { x: 91, y: 77 })
  assert.deepEqual(exhaust?.frames?.[1]?.origin, { x: 86, y: 77 })
})

test('preserves WZ placement metadata and layer/z/index draw order without treating zM as an offset', () => {
  const componentSource = readFileSync(
    new URL('../.vitepress/theme/background/UponTheSkyBackground.vue', import.meta.url),
    'utf8',
  )
  assert.match(componentSource, /zM: number/)
  assert.match(componentSource, /orderedObjects = data\.objects\.layers/)
  assert.match(componentSource, /\.sort\(\(a, b\) => a\.layer - b\.layer\)/)
  assert.match(componentSource, /\.sort\(\(a, b\) => a\.z - b\.z \|\| a\.index - b\.index\)/)

  if (!localManifest) return

  assert.deepEqual(
    {
      layer: 1,
      x: findObject(localManifest, 1, 2)?.x,
      y: findObject(localManifest, 1, 2)?.y,
      z: findObject(localManifest, 1, 2)?.z,
      zM: findObject(localManifest, 1, 2)?.zM,
    },
    { layer: 1, x: -52, y: 97, z: 3, zM: 0 },
  )

  assert.deepEqual(
    {
      layer: 3,
      x: findObject(localManifest, 3, 13)?.x,
      y: findObject(localManifest, 3, 13)?.y,
      z: findObject(localManifest, 3, 13)?.z,
      zM: findObject(localManifest, 3, 13)?.zM,
    },
    { layer: 3, x: -156, y: 273, z: 5, zM: 1 },
  )
})
