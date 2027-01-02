import { existsSync, statSync } from 'node:fs'
import type { IncomingMessage } from 'node:http'
import { resolve, sep } from 'node:path'
import type { ProxyOptions } from 'vite'

export const MEDIA_CDN_ORIGIN = 'https://cdn.holybear.tw'

export const MEDIA_PROXY_PREFIXES = [
    '/music',
    '/video',
    '/media',
    '/image',
    '/maplestory/class-artwork',
    '/theme-previews',
    '/themes',
] as const

const defaultPublicDir = resolve(import.meta.dirname, '..', 'public')

function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function prefixToProxyPattern(prefix: string): string {
    return `^${escapeRegex(prefix)}(?:/|$)`
}

/**
 * Resolve a request URL to a local file inside `publicDir` if it exists.
 * Returns null for path traversal attempts, malformed URLs, directories, or missing files.
 */
export function resolveLocalPublicFile(requestUrl: string | undefined, publicDir = defaultPublicDir): string | null {
    if (!requestUrl || !requestUrl.startsWith('/')) return null

    const rawPath = requestUrl.split(/[?#]/, 1)[0]
    let decodedPath: string
    try {
        decodedPath = decodeURIComponent(rawPath)
    } catch {
        return null
    }

    const relativePath = decodedPath.replace(/^\/+/, '')
    if (!relativePath) return null

    const resolvedPublicDir = resolve(publicDir)
    const candidate = resolve(resolvedPublicDir, relativePath)
    if (candidate !== resolvedPublicDir && !candidate.startsWith(`${resolvedPublicDir}${sep}`)) {
        return null
    }

    if (!existsSync(candidate)) return null
    try {
        return statSync(candidate).isFile() ? candidate : null
    } catch {
        return null
    }
}

export function createMediaProxyConfig(options?: {
    publicDir?: string
    target?: string
}): Record<string, ProxyOptions> {
    const publicDir = options?.publicDir ?? defaultPublicDir
    const target = options?.target ?? MEDIA_CDN_ORIGIN

    const sharedOptions: ProxyOptions = {
        target,
        changeOrigin: true,
        secure: true,
        bypass(req: IncomingMessage) {
            if (resolveLocalPublicFile(req.url, publicDir)) {
                return req.url
            }
            return undefined
        },
    }

    const entries: Record<string, ProxyOptions> = {}
    for (const prefix of MEDIA_PROXY_PREFIXES) {
        entries[prefixToProxyPattern(prefix)] = { ...sharedOptions }
    }
    return entries
}

export function createDevAndPreviewProxyConfig(options?: {
    publicDir?: string
    mediaTarget?: string
}): Record<string, ProxyOptions> {
    return {
        // VitePress dev/preview does not execute Cloudflare Pages Functions. Proxy
        // /api requests to production so maintenance auth and MapleStory queries
        // use the same encrypted server-side secrets.
        '/api': {
            target: 'https://holybear.tw',
            changeOrigin: true,
            secure: true,
            headers: {
                origin: 'https://holybear.tw',
            },
        },
        ...createMediaProxyConfig({
            publicDir: options?.publicDir,
            target: options?.mediaTarget,
        }),
    }
}
