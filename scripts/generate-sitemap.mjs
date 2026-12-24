import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { JSDOM } from 'jsdom'

const dist = resolve(import.meta.dirname, '..', '.vitepress', 'dist')
const sitemapFile = resolve(dist, 'sitemap.xml')
const xml = new JSDOM(await readFile(sitemapFile, 'utf8'), { contentType: 'application/xml' })

// Survey pages, homepage previews and the classic-home backup carry noindex metadata and should stay out of both sitemaps.
const noindexUrls = new Set([
  'https://holybear.tw/survey',
  'https://holybear.tw/admin/survey',
  'https://holybear.tw/preview-astra',
  'https://holybear.tw/en/preview-astra',
  'https://holybear.tw/home-classic',
  'https://holybear.tw/en/home-classic',
])
const pages = []
for (const entry of Array.from(xml.window.document.documentElement.children)) {
  const url = entry.querySelector('loc').textContent
  if (noindexUrls.has(url)) {
    entry.remove()
    continue
  }
  pages.push({
    url,
    lastmod: entry.querySelector('lastmod')?.textContent.slice(0, 10) ?? '—',
  })
}

const html = new JSDOM(`<!DOCTYPE html>
<html lang="zh-TW">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>網站地圖｜聖小熊的秘密基地</title>
    <style>
      :root { color-scheme: light dark; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans TC", sans-serif; }
      * { box-sizing: border-box; }
      body { margin: 0; background: radial-gradient(ellipse at top left, #bce8ff, transparent 52%), #f6f8fa fixed; color: #24292f; }
      main { width: min(1080px, calc(100% - 32px)); margin: 48px auto; }
      header { margin-bottom: 24px; }
      h1 { margin: 0 0 8px; font-size: clamp(28px, 5vw, 40px); }
      p { margin: 0; color: #57606a; }
      .back { display: inline-block; margin-bottom: 20px; color: #0969da; text-decoration: none; }
      .back:hover { text-decoration: underline; }
      .table-wrap { overflow-x: auto; border: 1px solid #d0d7de; border-radius: 18px; background: #ffffffa8; box-shadow: inset 0 1px 1px #ffffffb0, 0 10px 30px #14375016; backdrop-filter: blur(10px) saturate(140%); }
      table { width: 100%; border-collapse: collapse; }
      th, td { padding: 13px 16px; text-align: left; border-bottom: 1px solid #d8dee4; }
      th { background: #f6f8fa; color: #57606a; font-size: 13px; }
      tr:last-child td { border-bottom: 0; }
      td:first-child { word-break: break-all; }
      td:last-child { width: 190px; white-space: nowrap; color: #57606a; }
      td a { color: #0969da; text-decoration: none; }
      td a:hover { text-decoration: underline; }
      @media (prefers-color-scheme: dark) {
        body { background: radial-gradient(ellipse at top left, #183956, transparent 52%), #0d1117 fixed; color: #f0f6fc; }
        p, td:last-child, th { color: #8b949e; }
        .table-wrap { border-color: #30363d; background: #161b22bc; }
        th { background: #21262d; }
        th, td { border-color: #30363d; }
        .back, td a { color: #58a6ff; }
      }
      @media (max-width: 600px) {
        main { margin: 28px auto; }
        th, td { padding: 11px 12px; }
        td:last-child, th:last-child { display: none; }
      }
    </style>
  </head>
  <body>
    <main>
      <a class="back" href="/">← 返回首頁</a>
      <header>
        <h1>網站地圖</h1>
        <p>目前收錄 <span id="page-count"></span> 個公開頁面。</p>
      </header>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th scope="col">頁面網址</th><th scope="col">最後更新</th></tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
    </main>
  </body>
</html>`)
const { document } = html.window
document.getElementById('page-count').textContent = String(pages.length)
const tableBody = document.querySelector('tbody')

pages.sort((a, b) => a.url.localeCompare(b.url))
for (const { url, lastmod } of pages) {
  const row = tableBody.insertRow()
  const link = document.createElement('a')
  link.href = url
  link.textContent = url
  row.insertCell().append(link)
  row.insertCell().textContent = lastmod
}

await Promise.all([
  writeFile(sitemapFile, `<?xml version="1.0" encoding="UTF-8"?>\n${xml.serialize()}\n`, 'utf8'),
  writeFile(resolve(dist, 'sitemap.html'), html.serialize(), 'utf8'),
])

console.log('Generated sitemap.xml and sitemap.html')
