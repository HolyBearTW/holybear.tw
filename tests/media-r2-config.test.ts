import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createDevAndPreviewProxyConfig,
  createMediaProxyConfig,
  MEDIA_CDN_ORIGIN,
  MEDIA_PROXY_PREFIXES,
  prefixToProxyPattern,
  resolveLocalPublicFile,
} from '../.vitepress/mediaProxy'
import {
  CACHE_CONTROL_HEADER,
  DEFAULT_R2_BUCKET,
  MEDIA_DIRECTORIES,
  parseCliArgs,
  resolveMimeType,
  toR2ObjectKey,
} from '../scripts/sync-media-to-r2.mjs'

const repoRoot = resolve(import.meta.dirname, '..')
const redirectsPath = resolve(repoRoot, 'public/_redirects')

const EXPECTED_PREFIXES = [
  '/music',
  '/video',
  '/media',
  '/image',
  '/maplestory/class-artwork',
  '/theme-previews',
  '/themes',
] as const

describe('Cloudflare Pages public/_redirects rules', () => {
  const raw = readFileSync(redirectsPath, 'utf8')
  const rules = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))

  it('defines valid redirect rules covering all 7 static media directories and legacy New Year URLs', () => {
    const parsed = rules.map((line) => {
      const parts = line.split(/\s+/)
      expect(parts).toHaveLength(3)
      const [source, destination, status] = parts
      return { source, destination, status }
    })

    for (const prefix of EXPECTED_PREFIXES) {
      const match = parsed.find((rule) => rule.source === `${prefix}/*`)
      expect(match, `缺少 ${prefix}/* 重導向規則`).toBeDefined()
      expect(match?.destination).toBe(`${MEDIA_CDN_ORIGIN}${prefix}/:splat`)
      expect(['301', '302']).toContain(match?.status)
    }

    for (const legacy of ['/MSnewyear2026', '/MSnewyear2026/*']) {
      const match = parsed.find((rule) => rule.source === legacy)
      expect(match, `缺少 ${legacy} 重導向規則`).toBeDefined()
      expect(match?.destination).toBe('/MSnewyear2027')
      expect(match?.status).toBe('301')
    }
  })

  it('has no duplicate sources and does not shadow /api/*, /assets/*, or /maplestory routes', () => {
    const sources = rules.map((line) => line.split(/\s+/)[0])
    expect(new Set(sources).size).toBe(sources.length)

    for (const source of sources) {
      expect(source).not.toMatch(/^\/(?:api|assets)(?:\/|$)/)
      expect(source).not.toBe('/maplestory/*')
      expect(source).not.toBe('/*')
    }
  })
})

describe('Vite dev and preview media proxy configuration', () => {
  const tempDirs: string[] = []

  afterEach(() => {
    while (tempDirs.length > 0) {
      rmSync(tempDirs.pop()!, { recursive: true, force: true })
    }
  })

  it('registers exact prefix patterns for all 7 media directories without shadowing unrelated paths', () => {
    const proxy = createDevAndPreviewProxyConfig()
    expect(proxy['/api']).toBeDefined()
    expect(MEDIA_PROXY_PREFIXES).toEqual(EXPECTED_PREFIXES)

    const patterns = EXPECTED_PREFIXES.map((prefix) => new RegExp(prefixToProxyPattern(prefix)))
    for (const prefix of EXPECTED_PREFIXES) {
      expect(proxy[prefixToProxyPattern(prefix)]).toMatchObject({
        target: MEDIA_CDN_ORIGIN,
        changeOrigin: true,
        secure: true,
      })
      expect(patterns.some((re) => re.test(`${prefix}/sample.webp`))).toBe(true)
    }

    // Must not match /api/*, /assets/*, /maplestory, or sibling prefixes.
    for (const nonMediaPath of [
      '/api/health',
      '/assets/app.js',
      '/maplestory',
      '/maplestory/rankings/current.json',
      '/maplestory/share-card/night-storybook.png',
      '/musicbox/track.mp3',
      '/images/other.png',
    ]) {
      expect(patterns.some((re) => re.test(nonMediaPath))).toBe(false)
    }
  })

  it('bypasses proxy when a matching local public file exists and proxies when missing', () => {
    const tempPublic = mkdtempSync(join(tmpdir(), 'hb-media-proxy-'))
    tempDirs.push(tempPublic)
    mkdirSync(join(tempPublic, 'music'), { recursive: true })
    writeFileSync(join(tempPublic, 'music', 'local.mp3'), 'stub')

    const proxy = createMediaProxyConfig({ publicDir: tempPublic })
    const musicRule = proxy[prefixToProxyPattern('/music')]
    expect(typeof musicRule.bypass).toBe('function')

    const bypass = musicRule.bypass!
    expect(bypass({ url: '/music/local.mp3?v=1' } as never, undefined, musicRule)).toBe('/music/local.mp3?v=1')
    expect(bypass({ url: '/music/remote-only.mp3' } as never, undefined, musicRule)).toBeUndefined()
    expect(resolveLocalPublicFile('/music/../package.json', tempPublic)).toBeNull()
    expect(resolveLocalPublicFile('/music/%E0%A4%A', tempPublic)).toBeNull()
  })
})

describe('scripts/sync-media-to-r2.mjs helpers', () => {
  it('covers all 7 media directories and resolves accurate MIME types and headers', () => {
    expect(MEDIA_DIRECTORIES).toEqual(EXPECTED_PREFIXES.map((p) => p.slice(1)))
    expect(DEFAULT_R2_BUCKET).toBe('holybear-media')
    expect(CACHE_CONTROL_HEADER).toBe('public, max-age=31536000, immutable')

    expect(resolveMimeType('track.MP3')).toBe('audio/mpeg')
    expect(resolveMimeType('hero.mp4')).toBe('video/mp4')
    expect(resolveMimeType('poster.webp')).toBe('image/webp')
    expect(resolveMimeType('art.png')).toBe('image/png')
    expect(resolveMimeType('photo.jpg')).toBe('image/jpeg')
    expect(resolveMimeType('spine.atlas')).toBe('text/plain; charset=utf-8')
    expect(resolveMimeType('spine.skel')).toBe('application/octet-stream')
    expect(resolveMimeType('manifest.json')).toBe('application/json; charset=utf-8')
  })

  it('normalizes R2 object keys and rejects paths outside public/', () => {
    const fakePublic = resolve(repoRoot, 'public')
    const sampleFile = resolve(fakePublic, 'maplestory/class-artwork/Hero.png')
    expect(toR2ObjectKey(sampleFile, fakePublic)).toBe('maplestory/class-artwork/Hero.png')
    expect(() => toR2ObjectKey(resolve(repoRoot, 'package.json'), fakePublic)).toThrow()
  })

  it('parses CLI arguments for dry-run, concurrency, bucket, and directory targets', () => {
    const parsed = parseCliArgs(['public/image', '--dry-run', '--concurrency=8', '--bucket', 'holybear-media'])
    expect(parsed).toEqual({
      targets: ['public/image'],
      dryRun: true,
      concurrency: 8,
      bucket: 'holybear-media',
      help: false,
    })
  })
})
