import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  getJobArtwork,
  JOB_ARTWORK_MAPPING,
  resolveJobArtworkFileName,
  resolveJobArtworkUrl,
} from '../.vitepress/theme/maplestory/jobArtwork'

const artworkDirectory = join(process.cwd(), 'public', 'maplestory', 'class-artwork')

const mappedFilenames = Object.values(JOB_ARTWORK_MAPPING).flatMap((artwork) => {
  if (!artwork) return []
  if (typeof artwork === 'string') return [artwork]
  return [artwork.default, artwork.male, artwork.female].filter(
    (filename): filename is string => Boolean(filename),
  )
})

describe('MapleStory job artwork mapping', () => {
  it('covers every official job listed by the calculator', () => {
    const jobsSource = readFileSync(
      join(process.cwd(), '.vitepress', 'theme', 'maplestory', 'maplecombat-full', 'data', 'jobs.ts'),
      'utf8',
    )
    const officialJobs = [...jobsSource.matchAll(/\{ name: '([^']+)'/g)].map((match) => match[1])

    expect(officialJobs).toHaveLength(52)
    expect(officialJobs.filter((jobName) => !getJobArtwork(jobName))).toEqual([])
  })

  it('retains the special job mappings', () => {
    expect(['初心者', '皮卡啾', '雪吉拉'].filter((jobName) => !getJobArtwork(jobName))).toEqual([])
  })

  it('uses the manually confirmed Bowman files for 箭神', () => {
    expect(resolveJobArtworkFileName('箭神', 'male', 'same-character')).toBe(
      'ClassArtwork_Bowman_(Maple_Island_Revamp,_Male).png',
    )
    expect(resolveJobArtworkFileName('箭神', 'female', 'same-character')).toBe(
      'ClassArtwork_Bowman_(Awake,_Female).png',
    )
  })

  it('normalizes API punctuation and aliases', () => {
    expect(resolveJobArtworkFileName('大魔導士(冰、雷)', '女')).toBe(
      'ClassArtwork_Arch_Mage_(Ice,_Lightning)_(Destiny,_Female).png',
    )
    expect(resolveJobArtworkFileName('拉拉')).toBe('ClassArtwork_Lara_(2).png')
    expect(resolveJobArtworkFileName('Lethe')).toBe('ClassArtwork_Lethe.png')
  })

  it('resolves matching gender, default, and single-gender fallbacks in order', () => {
    expect(resolveJobArtworkFileName('狂狼勇士', 'male')).toBe('ClassArtwork_Evan_(Chaos,_Male).png')
    expect(resolveJobArtworkFileName('狂狼勇士', 'female')).toBe('ClassArtwork_Aran_(Milestone).png')
    expect(resolveJobArtworkFileName('狂狼勇士')).toBe('ClassArtwork_Aran_(Milestone).png')
    expect(resolveJobArtworkFileName('龍魔導士', 'male')).toBe('ClassArtwork_Evan_(MapleStory_M).png')
    expect(resolveJobArtworkFileName('龍魔導士', 'female')).toBe('ClassArtwork_Evan_(MapleStory_M).png')
    expect(resolveJobArtworkFileName('英雄', 'female')).toBe('ClassArtwork_Hero_(NEXT,_Male).png')
    expect(resolveJobArtworkFileName('大魔導士(火、毒)', 'male')).toBe(
      'ClassArtwork_Arch_Mage_(Fire,_Poison)_(Destiny,_Female).png',
    )
    expect(resolveJobArtworkFileName('不存在的職業', 'male')).toBeUndefined()
  })

  it('uses a stable fallback when gender is unavailable for a dual-artwork job', () => {
    const first = resolveJobArtworkFileName('傑諾', undefined, 'stable-ocid')
    expect(resolveJobArtworkFileName('傑諾', undefined, 'stable-ocid')).toBe(first)
    expect([
      'ClassArtwork_Xenon_(Male).png',
      'ClassArtwork_Xenon_(Female).png',
    ]).toContain(first)
  })

  it('references every artwork filename once, formats valid R2 paths, and covers them in _redirects', () => {
    expect(new Set(mappedFilenames).size).toBe(61)
    expect(mappedFilenames).toHaveLength(61)

    for (const filename of mappedFilenames) {
      expect(filename).toMatch(/^ClassArtwork_[A-Za-z0-9_(),.-]+\.png$/)
    }

    for (const [jobName, artwork] of Object.entries(JOB_ARTWORK_MAPPING)) {
      if (!artwork) continue
      if (typeof artwork === 'string') {
        expect(resolveJobArtworkUrl(jobName)).toBe(`/maplestory/class-artwork/${artwork}`)
      } else {
        if (artwork.default) {
          expect(resolveJobArtworkUrl(jobName)).toBe(`/maplestory/class-artwork/${artwork.default}`)
        }
        if (artwork.male) {
          expect(resolveJobArtworkUrl(jobName, 'male')).toBe(`/maplestory/class-artwork/${artwork.male}`)
        }
        if (artwork.female) {
          expect(resolveJobArtworkUrl(jobName, 'female')).toBe(`/maplestory/class-artwork/${artwork.female}`)
        }
      }
    }

    const redirectsRaw = readFileSync(join(process.cwd(), 'public', '_redirects'), 'utf8')
    const redirectRules = redirectsRaw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('#'))
      .map((line) => line.split(/\s+/))
    const artworkRedirect = redirectRules.find(([source]) => source === '/maplestory/class-artwork/*')
    expect(artworkRedirect).toBeDefined()
    expect(artworkRedirect?.[1]).toBe('https://cdn.holybear.tw/maplestory/class-artwork/:splat')
    expect(['301', '302']).toContain(artworkRedirect?.[2])

    if (existsSync(artworkDirectory)) {
      expect(mappedFilenames.filter((filename) => !existsSync(join(artworkDirectory, filename)))).toEqual([])
    }
  })

  it('returns a public URL without eagerly importing the image', () => {
    expect(resolveJobArtworkUrl('阿戴爾')).toBe(
      '/maplestory/class-artwork/ClassArtwork_Adele_(MapleStory_N).png',
    )
    expect(resolveJobArtworkUrl('夜使者')).toBe(
      '/maplestory/class-artwork/ClassArtwork_Night_Lord_(Destiny,_Male).png',
    )
  })
})
