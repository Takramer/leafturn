// What the README promises a reader of the page, checked in Chromium: node test/page.mjs
// Keys, the screen-reader parts, reduced motion and destroy(), on dist/leafturn.js.
import assert from 'node:assert/strict'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const types = { '.js': 'text/javascript', '.jpg': 'image/jpeg' }
// /book?n=12 is a page with n demo images in #book; anything else is a file from the repo.
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x')
  if (u.pathname === '/book') {
    const n = +u.searchParams.get('n'), imgs = Array.from({ length: n }, (_, i) => `<img src="/demo/pages/${String(i % 12 + 1).padStart(2, '0')}.jpg" alt="Page ${i + 1}">`).join('')
    r.writeHead(200, { 'content-type': 'text/html' })
    return r.end(`<!doctype html><body style="margin:0"><div id="book" aria-label="Test book" style="width:800px">${imgs}</div><script type="module">import { createBook } from '/dist/leafturn.js'; window.book = createBook(document.getElementById('book'))</script>`)
  }
  const f = path.join(root, decodeURIComponent(u.pathname))
  if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end() }
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r)
}).listen(0)
const base = `http://127.0.0.1:${srv.address().port}`
const browser = await chromium.launch()
const errors = []

const open = async (n, reducedMotion = 'no-preference') => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 }, reducedMotion })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`${base}/book?n=${n}`)
  await page.waitForFunction(() => window.book && document.querySelector('.lt-book').style.width)
  return page
}
// The 1-based pages showing (not display: none), the live region's words and the spread.
const state = (page) => page.evaluate(() => ({
  pages: [...document.querySelectorAll('#book img')].flatMap((im, i) => (getComputedStyle(im.parentElement).display === 'none' ? [] : [i + 1])),
  live: document.querySelector('.lt-live').textContent,
  spread: window.book.spread,
}))
const press = async (page, key, wait) => { await page.keyboard.press(key); await page.waitForTimeout(wait) }

try {
  // The root is a focusable group a screen reader calls a book, with a polite live region.
  let page = await open(12)
  const a = await page.evaluate(() => { const b = document.getElementById('book'), l = document.querySelector('.lt-live'); return [b.role ?? b.getAttribute('role'), b.getAttribute('aria-roledescription'), b.tabIndex, l.getAttribute('aria-live'), window.book.spreads] })
  assert.deepEqual(a, ['group', 'book', 0, 'polite', 7], 'role, roledescription, tabindex, live region, spreads')
  const s0 = await state(page)
  assert.deepEqual([s0.pages, s0.spread], [[1], 0], 'opens on the front cover alone')

  // Arrows and Page Up/Down turn one leaf; Home and End jump to the covers. Only pages in view show.
  await page.focus('#book')
  await press(page, 'ArrowRight', 1500)
  assert.deepEqual(await state(page), { pages: [2, 3], live: 'Pages 2 and 3 of 12', spread: 1 }, 'ArrowRight turns to pages 2 and 3')
  await press(page, 'PageDown', 1500)
  assert.deepEqual(await state(page), { pages: [4, 5], live: 'Pages 4 and 5 of 12', spread: 2 }, 'PageDown turns forward')
  await press(page, 'End', 300)
  assert.deepEqual(await state(page), { pages: [12], live: 'Page 12 of 12', spread: 6 }, 'End jumps to the back cover')
  await press(page, 'Home', 300)
  assert.deepEqual(await state(page), { pages: [1], live: 'Page 1 of 12', spread: 0 }, 'Home jumps to the front cover')
  await press(page, 'ArrowLeft', 300)
  assert.equal((await state(page)).spread, 0, 'no turn back past the front cover')

  // destroy() takes the canvas and live region away and leaves the images in the document.
  const d = await page.evaluate(() => { window.book.destroy(); return [document.querySelectorAll('#book img').length, !!document.querySelector('.lt-gl'), !!document.querySelector('.lt-live')] })
  assert.deepEqual(d, [12, false, false], 'destroy keeps the images and removes the rest')
  await page.close()

  // An odd page count gets a blank page at the end.
  page = await open(5)
  assert.equal(await page.evaluate(() => window.book.spreads), 4, '5 pages and a blank make cover, two spreads, back')
  await page.close()

  // Reduced motion: the turn is a crossfade, nothing bends, and it is done in about 240 ms.
  page = await open(12, 'reduce')
  await page.focus('#book')
  await page.keyboard.press('ArrowRight')
  const r = await page.evaluate(() => [document.getElementById('book').classList.contains('lt-mv'), document.querySelectorAll('.lt-face.lt-in').length])
  assert.deepEqual(r, [false, 2], 'reduced motion: no paper moves; the two new pages fade in')
  await page.waitForTimeout(400)
  assert.deepEqual(await state(page), { pages: [2, 3], live: 'Pages 2 and 3 of 12', spread: 1 }, 'reduced motion lands on pages 2 and 3')
  await page.close()

  assert.deepEqual(errors, [], 'page errors')
  console.log('leafturn: page checks pass')
} finally {
  await browser.close(); srv.close()
}
