// Frame cost of a page turn, measured the same way the README reports it.
// Run: npm run bench   (Chromium via Playwright, on this machine's GPU, CPU throttled 4x)
//
// Per width: load the demo, three arrow-key turns and one mouse drag from the bottom corner while
// tracing. "Frame work" is main-thread time of the renderer's top-level tasks between consecutive
// frame starts, idle frames (< 0.3 ms) left out. "Dropped" counts rAF gaps over 20 ms while paper
// moves. Three runs per width; medians printed.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.css': 'text/css' }
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'))
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end() }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r)
}).listen(0, '127.0.0.1')
await new Promise((r) => srv.once('listening', r))
const base = `http://127.0.0.1:${srv.address().port}/`
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] }
const med = (a) => pct(a, 0.5)
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const rows = []
for (const [w, h] of [[390, 844], [768, 1024], [1440, 900]]) {
  const runs = []
  for (let run = 0; run < 3; run++) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })
    const page = await ctx.newPage()
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await page.goto(base, { waitUntil: 'load' })
    await page.waitForTimeout(1200)
    await page.evaluate(() => { window.__iv = []; let last = 0, m0 = false; const b = document.querySelector('.lt'); const f = (t) => { const m = b.classList.contains('lt-mv'); if (last) window.__iv.push([t - last, m || m0]); last = t; m0 = m; requestAnimationFrame(f) }; requestAnimationFrame(f) })
    await browser.startTracing(page, { categories: ['toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline.frame'] })
    await page.focus('.lt')
    for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1400) }
    const b = await page.locator('.lt-book').boundingBox()
    await page.mouse.move(b.x + b.width - 6, b.y + b.height - 6); await page.mouse.down()
    for (let i = 1; i <= 30; i++) { await page.mouse.move(b.x + b.width - 6 - (b.width * 0.85 * i) / 30, b.y + b.height - 6 - 20 * Math.sin((Math.PI * i) / 30)); await page.waitForTimeout(16) }
    await page.mouse.up(); await page.waitForTimeout(1400)
    const ev = JSON.parse((await browser.stopTracing()).toString()).traceEvents
    const fm = ev.filter((e) => e.name === 'BeginMainThreadFrame'), pid = fm[0].pid, tid = fm[0].tid
    const frames = fm.filter((e) => e.pid === pid && e.tid === tid).map((e) => e.ts).sort((x, y) => x - y)
    const tasks = ev.filter((e) => e.pid === pid && e.tid === tid && e.ph === 'X' && e.name === 'ThreadControllerImpl::RunTask').sort((x, y) => x.ts - y.ts)
    const work = []
    for (let i = 0, j = 0; i < frames.length - 1; i++) {
      let sum = 0
      while (j < tasks.length && tasks[j].ts < frames[i + 1]) { if (tasks[j].ts >= frames[i]) sum += tasks[j].dur; j++ }
      if (sum > 300) work.push(sum / 1000)
    }
    const iv = await page.evaluate(() => window.__iv)
    runs.push({ p50: pct(work, 0.5), p95: pct(work, 0.95), dropped: iv.filter(([d, m]) => d > 20 && m).length })
    await ctx.close()
  }
  const r = { width: w, p50: +med(runs.map((x) => x.p50)).toFixed(1), p95: +med(runs.map((x) => x.p95)).toFixed(1), droppedWhileMoving: med(runs.map((x) => x.dropped)) }
  rows.push(r); console.log(JSON.stringify(r))
}
await browser.close(); srv.close()
const js = fs.readFileSync(path.join(root, 'dist/leafturn.js'))
const { gzipSync } = await import('node:zlib')
console.log(JSON.stringify({ bytes: js.length, gzip: gzipSync(js, { level: 9 }).length }))
