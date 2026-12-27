export interface HomePostItem {
  url: string
  slug: string
  title: string
  date: string
  image: string
  summary: string
  category: string[]
  minutes: number
  views?: number | null
}

export const HOME_EVENTS = {
  SCROLL: 'holybear-home-scroll',
  OPEN_ROAM: 'holybear-forest-open-roam',
} as const

export function formatHomeDate(dateStr: string, en: boolean): string {
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(en ? 'en-US' : 'zh-TW', {
    year: 'numeric', month: 'short', day: 'numeric', timeZone: 'Asia/Taipei',
  })
}

function isBlogPost(url: string, prefix: string): boolean {
  return typeof url === 'string' && url.startsWith(prefix) && /^(?!index(?:\.html)?$).+/.test(url.slice(prefix.length))
}

export function getChinesePostCount(allPosts: readonly any[]): number {
  return allPosts.filter(({ url }) => isBlogPost(url, '/blog/')).length
}

export function hasRealCoverImage(image?: string): boolean {
  return !!image?.trim() && !image.includes('blog_no_image')
}

export function isFeaturedPost(post: Pick<HomePostItem, 'category'>): boolean {
  return !post.category.includes('廢文')
}

function compareCoverAndDate(a: HomePostItem, b: HomePostItem): number {
  return Number(hasRealCoverImage(b.image)) - Number(hasRealCoverImage(a.image))
    || (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0)
}

export function getLocalizedPosts(allPosts: readonly any[], en: boolean, limit = 8): HomePostItem[] {
  const prefix = en ? '/en/blog/' : '/blog/'
  return allPosts
    .filter(({ url }) => isBlogPost(url, prefix))
    .map((item): HomePostItem => ({
      url: item.url,
      slug: String(item.frontmatter?.slug || item.title || ''),
      title: item.title,
      date: String(item.date || ''),
      image: item.image,
      summary: (item.summary || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      category: item.category ?? [],
      minutes: item.minutes,
    }))
    .sort((a, b) => Number(isFeaturedPost(b)) - Number(isFeaturedPost(a)) || compareCoverAndDate(a, b))
    .slice(0, limit)
}

export async function fetchPopularPosts(
  posts: readonly HomePostItem[],
  limit = 8,
): Promise<HomePostItem[]> {
  const { canUseProductionCounters } = await import('../production-data-origin')
  if (!canUseProductionCounters()) return posts.slice(0, limit)

  const { incrementAndGetViews } = await import('../view-count')
  const featured = posts.filter(isFeaturedPost)
  const candidates = featured.length >= limit ? featured : posts
  const ranked = await Promise.all(candidates.map(async post => ({
    ...post,
    views: await incrementAndGetViews(post.slug, { onlyRead: true }).catch(() => 0),
  })))
  return ranked.sort((a, b) => Number(isFeaturedPost(b)) - Number(isFeaturedPost(a))
    || b.views - a.views || compareCoverAndDate(a, b)).slice(0, limit)
}

export interface HomePowerRankingEntry {
  rank: number
  characterName: string
  worldName: string
  jobName: string
  level: number
  combatPower: number
}

export interface HomePowerRankingSummary {
  total: number
  items: HomePowerRankingEntry[]
  source: 'live' | 'snapshot'
}

function parseRanking(data: unknown, limit: number, source: HomePowerRankingSummary['source']): HomePowerRankingSummary | null {
  if (!data || typeof data !== 'object' || !('items' in data) || !Array.isArray(data.items) || !data.items.length) return null
  const items: HomePowerRankingEntry[] = []
  const clean = (value: unknown) => typeof value === 'string' ? value.trim() : ''
  for (const row of data.items) {
    const characterName = clean(row?.characterName)
    if (!characterName || !Number.isSafeInteger(row.combatPower) || row.combatPower <= 0) return null
    if (items.length < limit) {
      items.push({
        rank: items.length + 1,
        characterName,
        worldName: clean(row.worldName),
        jobName: clean(row.jobName),
        level: Number.isSafeInteger(row.level) ? row.level : 0,
        combatPower: row.combatPower,
      })
    }
  }
  const total = 'total' in data ? Number(data.total) : NaN
  return { total: Number.isSafeInteger(total) && total >= items.length ? total : data.items.length, items, source }
}

export async function fetchHomePowerRanking(snapshotUrl: string, limit = 4): Promise<HomePowerRankingSummary | null> {
  if (typeof window === 'undefined' || !Number.isSafeInteger(limit) || limit < 1) return null
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 3500)
  try {
    const res = await fetch(`/api/rankings/combat-power?page=1&pageSize=${limit}`, {
      cache: 'no-store', signal: controller.signal,
    })
    if (res.ok) {
      const live = parseRanking(await res.json(), limit, 'live')
      if (live) return live
    }
  } catch {
    // Local development and maintenance can leave the API unavailable.
  } finally {
    window.clearTimeout(timeout)
  }
  try {
    const res = await fetch(snapshotUrl, { cache: 'no-cache' })
    return res.ok ? parseRanking(await res.json(), limit, 'snapshot') : null
  } catch {
    return null
  }
}

export function formatCombatPowerShort(power: number, en: boolean): string {
  if (en) {
    if (power >= 1e9) return `${(power / 1e9).toFixed(2)}B`
    if (power >= 1e6) return `${(power / 1e6).toFixed(1)}M`
  } else {
    if (power >= 1e8) return `${(power / 1e8).toFixed(2)} 億`
    if (power >= 1e4) return `${Math.round(power / 1e4).toLocaleString()} 萬`
  }
  return power.toLocaleString()
}
