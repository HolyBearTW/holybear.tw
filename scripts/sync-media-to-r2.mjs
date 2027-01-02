import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { extname, resolve, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

export const DEFAULT_R2_BUCKET = 'holybear-media'
export const CACHE_CONTROL_HEADER = 'public, max-age=31536000, immutable'
export const DEFAULT_CONCURRENCY = 6
export const MAX_CONCURRENCY = 16

export const MEDIA_DIRECTORIES = [
  'music',
  'video',
  'media',
  'image',
  'maplestory/class-artwork',
  'theme-previews',
  'themes',
]

const MIME_TYPES = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.opus': 'audio/opus',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.atlas': 'text/plain; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.skel': 'application/octet-stream',
  '.bin': 'application/octet-stream',
}

export function resolveMimeType(filePath) {
  const ext = extname(filePath).toLowerCase()
  return MIME_TYPES[ext] || 'application/octet-stream'
}

export function toR2ObjectKey(filePath, publicDir) {
  const rel = relative(resolve(publicDir), resolve(filePath))
  if (!rel || rel.startsWith('..') || rel.includes(`..${sep}`)) {
    throw new Error(`目標檔案不在 public 目錄內：${filePath}`)
  }
  return rel.split(sep).join('/')
}

export function parseCliArgs(argv) {
  const options = {
    targets: [],
    dryRun: false,
    concurrency: DEFAULT_CONCURRENCY,
    bucket: DEFAULT_R2_BUCKET,
    help: false,
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--dry-run' || arg === '-n') {
      options.dryRun = true
    } else if (arg === '--help' || arg === '-h') {
      options.help = true
    } else if (arg.startsWith('--concurrency=')) {
      options.concurrency = parseConcurrency(arg.slice('--concurrency='.length))
    } else if (arg === '--concurrency' || arg === '-c') {
      const next = argv[++i]
      if (next === undefined) throw new Error('--concurrency 需要提供正整數')
      options.concurrency = parseConcurrency(next)
    } else if (arg.startsWith('--bucket=')) {
      options.bucket = arg.slice('--bucket='.length).trim()
    } else if (arg === '--bucket' || arg === '-b') {
      const next = argv[++i]
      if (!next) throw new Error('--bucket 需要提供 bucket 名稱')
      options.bucket = next.trim()
    } else if (arg.startsWith('-')) {
      throw new Error(`未知的參數：${arg}`)
    } else {
      options.targets.push(arg)
    }
  }

  if (!options.bucket) throw new Error('bucket 名稱不可為空')
  return options
}

function parseConcurrency(raw) {
  const value = Number.parseInt(raw, 10)
  if (!Number.isFinite(value) || value < 1 || value > MAX_CONCURRENCY) {
    throw new Error(`concurrency 必須為 1 到 ${MAX_CONCURRENCY} 的整數，收到：${raw}`)
  }
  return value
}

export function resolveTargetPath(target, repoRoot) {
  const publicDir = resolve(repoRoot, 'public')
  const normalizedInput = target.replaceAll('\\', '/').replace(/^\.\//, '').replace(/^\/+/, '')

  const candidates = [
    resolve(repoRoot, target),
    resolve(publicDir, normalizedInput),
  ]

  for (const candidate of candidates) {
    const rel = relative(publicDir, candidate)
    if (rel !== '..' && !rel.startsWith(`..${sep}`) && candidate !== publicDir && existsSync(candidate)) {
      return candidate
    }
  }

  // Fallback: return publicDir-relative path even if missing so the caller can report cleanly.
  const strippedPublic = normalizedInput.startsWith('public/')
    ? normalizedInput.slice('public/'.length)
    : normalizedInput
  return resolve(publicDir, strippedPublic)
}

async function collectFiles(targetPath) {
  const info = await stat(targetPath)
  if (info.isFile()) return [targetPath]
  if (!info.isDirectory()) return []

  const entries = await readdir(targetPath, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const child = resolve(targetPath, entry.name)
    if (entry.isDirectory()) {
      files.push(...await collectFiles(child))
    } else if (entry.isFile()) {
      files.push(child)
    }
  }
  return files
}

export async function collectUploadItems(targets, repoRoot) {
  const publicDir = resolve(repoRoot, 'public')
  const resolvedTargets = targets.length > 0
    ? targets.map((t) => ({ input: t, path: resolveTargetPath(t, repoRoot), explicit: true }))
    : MEDIA_DIRECTORIES.map((dir) => ({ input: dir, path: resolve(publicDir, dir), explicit: false }))

  const seenKeys = new Set()
  const items = []

  for (const target of resolvedTargets) {
    if (!existsSync(target.path)) {
      if (target.explicit) {
        throw new Error(`找不到指定路徑：${target.input}（預期位置：${target.path}）`)
      }
      continue
    }

    const relToPublic = relative(publicDir, target.path)
    if (!relToPublic || relToPublic === '..' || relToPublic.startsWith(`..${sep}`)) {
      throw new Error(`僅允許同步 public/ 底下的檔案或目錄：${target.input}`)
    }

    const files = await collectFiles(target.path)
    for (const filePath of files) {
      const key = toR2ObjectKey(filePath, publicDir)
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      items.push({
        filePath,
        key,
        contentType: resolveMimeType(filePath),
        cacheControl: CACHE_CONTROL_HEADER,
      })
    }
  }

  items.sort((a, b) => a.key.localeCompare(b.key))
  return items
}

async function resolveWranglerInvocation(repoRoot) {
  const localEntry = resolve(repoRoot, 'node_modules/wrangler/bin/wrangler.js')
  if (existsSync(localEntry)) {
    return { command: process.execPath, prefixArgs: [localEntry] }
  }

  const envCandidates = []
  if (process.env.APPDATA) {
    envCandidates.push(resolve(process.env.APPDATA, 'npm/node_modules/wrangler/bin/wrangler.js'))
  }
  if (process.env.npm_config_prefix) {
    envCandidates.push(resolve(process.env.npm_config_prefix, 'node_modules/wrangler/bin/wrangler.js'))
    envCandidates.push(resolve(process.env.npm_config_prefix, 'lib/node_modules/wrangler/bin/wrangler.js'))
  }
  for (const candidate of envCandidates) {
    if (existsSync(candidate)) {
      return { command: process.execPath, prefixArgs: [candidate] }
    }
  }

  if (process.platform === 'win32') {
    const pathEntries = (process.env.PATH || '').split(';').filter(Boolean)
    for (const dir of pathEntries) {
      const jsCandidate = resolve(dir, 'node_modules/wrangler/bin/wrangler.js')
      if (existsSync(jsCandidate)) {
        return { command: process.execPath, prefixArgs: [jsCandidate] }
      }
    }
  }

  return { command: 'wrangler', prefixArgs: [], shell: process.platform === 'win32' }
}

async function uploadItemWithWrangler(invocation, bucket, item) {
  const objectPath = `${bucket}/${item.key}`
  const args = [
    ...invocation.prefixArgs,
    'r2',
    'object',
    'put',
    objectPath,
    '--file',
    item.filePath,
    '--content-type',
    item.contentType,
    '--cache-control',
    item.cacheControl,
    '--remote',
  ]

  await execFileAsync(invocation.command, args, {
    shell: Boolean(invocation.shell),
    maxBuffer: 1024 * 1024 * 10,
  })
}

async function mapWithConcurrency(items, limit, worker) {
  let nextIndex = 0
  let completed = 0
  const failures = []

  async function runWorker() {
    while (nextIndex < items.length) {
      const current = items[nextIndex++]
      try {
        await worker(current, nextIndex, items.length)
      } catch (error) {
        failures.push({ item: current, error })
      } finally {
        completed += 1
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => runWorker()),
  )
  return { completed, failures }
}

function printHelp() {
  console.log(`用法: node scripts/sync-media-to-r2.mjs [dir ...] [options]

將 public/ 下的靜態媒體檔案同步上傳至 Cloudflare R2（bucket: ${DEFAULT_R2_BUCKET}）。
未指定 [dir] 時，預設掃描全部 7 大媒體目錄：
  ${MEDIA_DIRECTORIES.join(', ')}

選項:
  -n, --dry-run            僅預覽將上傳的檔案、R2 Key 與 Header，不實際寫入
  -c, --concurrency <N>    併發上傳數（1-${MAX_CONCURRENCY}，預設 ${DEFAULT_CONCURRENCY}）
  -b, --bucket <name>      指定 R2 bucket 名稱（預設 ${DEFAULT_R2_BUCKET}）
  -h, --help               顯示此說明
`)
}

export async function main(argv = process.argv.slice(2), repoRoot = resolve(import.meta.dirname, '..')) {
  const options = parseCliArgs(argv)
  if (options.help) {
    printHelp()
    return { exitCode: 0, total: 0, failures: [] }
  }

  const items = await collectUploadItems(options.targets, repoRoot)
  if (items.length === 0) {
    console.log('沒有找到任何需要同步的媒體檔案。')
    return { exitCode: 0, total: 0, failures: [] }
  }

  console.log(
    `${options.dryRun ? '[DRY-RUN] ' : ''}準備處理 ${items.length} 個檔案 -> R2 bucket "${options.bucket}"（併發數：${options.concurrency}）`,
  )

  if (options.dryRun) {
    for (const item of items) {
      console.log(`  [dry-run] ${item.key} | ${item.contentType} | ${item.cacheControl}`)
    }
    return { exitCode: 0, total: items.length, failures: [] }
  }

  const invocation = await resolveWranglerInvocation(repoRoot)
  const { failures } = await mapWithConcurrency(items, options.concurrency, async (item, index, total) => {
    await uploadItemWithWrangler(invocation, options.bucket, item)
    console.log(`  [${index}/${total}] ${item.key} (${item.contentType})`)
  })

  if (failures.length > 0) {
    console.error(`\n同步完成，但有 ${failures.length} 個檔案上傳失敗：`)
    for (const { item, error } of failures) {
      console.error(`  - ${item.key}: ${error instanceof Error ? error.message : String(error)}`)
    }
    return { exitCode: 1, total: items.length, failures }
  }

  console.log(`\nR2 媒體同步全部完成：共上傳 ${items.length} 個檔案。`)
  return { exitCode: 0, total: items.length, failures: [] }
}

const isCliEntry = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isCliEntry) {
  main().then(
    ({ exitCode }) => process.exit(exitCode),
    (error) => {
      console.error('同步失敗：', error instanceof Error ? error.message : error)
      process.exit(1)
    },
  )
}
