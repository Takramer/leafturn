// Records the README's GIF from the demo: a hover peel, a drag, two key turns. Needs ffmpeg.
// Run: node scripts/gif.mjs
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg' }
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'))
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end() }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r)
}).listen(0, '127.0.0.1')
await new Promise((r) => srv.once('listening', r))
const dir = fs.mkdtempSync('/tmp/lt-gif-')
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: 1100, height: 760 }, recordVideo: { dir, size: { width: 1100, height: 760 } } })
const p = await ctx.newPage()
await p.goto(`http://127.0.0.1:${srv.address().port}/`, { waitUntil: 'load' })
await p.addStyleTag({ content: 'h1,.lede,.bar,footer{display:none}main{padding:0}.mat{padding:56px}' })
await p.waitForTimeout(1500)
const bb = await p.locator('.lt-book').boundingBox()
const corner = (x, y) => p.mouse.move(bb.x + x, bb.y + y, { steps: 12 })
await corner(bb.width - 30, bb.height - 30); await corner(bb.width - 12, bb.height - 10); await p.waitForTimeout(900)
await p.mouse.down()
for (let i = 1; i <= 40; i++) { await p.mouse.move(bb.x + bb.width - 12 - bb.width * 0.95 * i / 40, bb.y + bb.height - 10 - 60 * Math.sin(Math.PI * i / 40)); await p.waitForTimeout(16) }
await p.mouse.up(); await p.waitForTimeout(1300)
await p.mouse.move(bb.x + bb.width / 2, bb.y - 40)
await p.focus('.lt'); await p.evaluate(() => document.activeElement.blur())
const bk = await p.locator('.lt-book').boundingBox()
await p.mouse.click(bk.x + bk.width * 0.8, bk.y + bk.height * 0.2); await p.waitForTimeout(1300)
await p.mouse.click(bk.x + bk.width * 0.8, bk.y + bk.height * 0.8); await p.waitForTimeout(1500)
await ctx.close(); await b.close(); srv.close()
const webm = fs.readdirSync(dir).find((f) => f.endsWith('.webm'))
fs.mkdirSync(path.join(root, 'media'), { recursive: true })
const out = path.join(root, 'media/leafturn.gif')
// 20 fps, 640 px wide, one shared palette of 64 colours.
execFileSync('ffmpeg', ['-y', '-ss', '1.2', '-i', path.join(dir, webm), '-vf', 'fps=20,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle', out], { stdio: 'ignore' })
fs.copyFileSync(path.join(dir, webm), path.join(root, 'media/leafturn.webm'))
console.log(out, fs.statSync(out).size)
