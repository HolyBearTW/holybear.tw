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
