import { createContentLoader } from 'vitepress'
import { readFileSync } from 'fs'
import path from 'path'

const toolPages = new Set(['/maplestory', '/converter', '/editmd', '/MSnewyear2026'])

interface SearchPage {
  url: string
  kind: 'article' | 'doc' | 'tool' | 'page'
  title: string
  description: string
  text: string
  categories: string[]
  tags: string[]
}

export declare const data: SearchPage[]

function plainText(src = '') {
  return src
    .replace(/^---[\s\S]*?---/m, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~`|\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function toStrings(value: unknown) {
  if (Array.isArray(value)) return value.map(String).filter(Boolean)
  return value == null || value === '' ? [] : [String(value)]
}

export default createContentLoader<SearchPage[]>(
  ['*.md', 'blog/**/*.md', 'docs/**/*.md', 'en/**/*.md', 'zh_TW/**/*.md'],
  {
    transform(raw) {
      return raw.map(({ url, frontmatter, src }) => {
        const cleanUrl = url.replace(/\.html$/, '')
        const route = cleanUrl.replace(/^\/(en|zh_TW)\//, '/')
        const kind = route.startsWith('/blog/') ? 'article'
          : route.startsWith('/docs/') ? 'doc'
          : toolPages.has(route) ? 'tool' : 'page'
        const relativeFile = cleanUrl === '/'
          ? 'index.md'
          : `${cleanUrl.replace(/^\//, '').replace(/\/$/, '')}${cleanUrl.endsWith('/') ? '/index' : ''}.md`
        let markdownSource = typeof src === 'string' ? src : ''
        if (!markdownSource) {
          try {
            markdownSource = readFileSync(path.join(process.cwd(), relativeFile), 'utf8')
          } catch {
            markdownSource = ''
          }
        }
        const categories = toStrings(frontmatter?.category)
        const tags = toStrings(frontmatter?.tags ?? frontmatter?.tag)
        return {
          url: cleanUrl,
          kind,
          title: String(frontmatter?.title || '無標題頁面'),
          description: String(frontmatter?.description || ''),
          text: plainText(markdownSource),
          categories,
          tags
        }
      })
    }
  }
)
