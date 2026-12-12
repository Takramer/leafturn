// What the README and dist say about src, checked against src: node test/claims.mjs
// dist is committed and is what test/check.mjs and the CDN load, so it must be a fresh build.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const src = read('src/leafturn.ts'), readme = read('README.md'), pkg = JSON.parse(read('package.json'))
const fails = []
const check = (ok, msg) => { if (!ok) fails.push(msg) }
const same = (doc, code, what) => check(doc.join() === code.join(), `${what}: README has ${doc.join(', ')}; the code has ${code.join(', ')}`)

// dist/leafturn.js and dist/leafturn.d.ts are what `npm run build` makes from src today.
const js = (await build({ entryPoints: [path.join(root, 'src/leafturn.ts')], bundle: true, format: 'esm', minify: true, target: 'es2020', legalComments: 'inline', write: false })).outputFiles[0].text
check(js === read('dist/leafturn.js'), 'dist/leafturn.js is not a fresh build of src: run npm run build')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lt-dts-'))
execFileSync(path.join(root, 'node_modules/.bin/tsc'), ['-p', root, '--outDir', tmp], { stdio: 'inherit' })
check(fs.readFileSync(path.join(tmp, 'leafturn.d.ts'), 'utf8') === read('dist/leafturn.d.ts'), 'dist/leafturn.d.ts is not a fresh build of src: run npm run build')
fs.rmSync(tmp, { recursive: true })

// A README table: the rows under the header whose first cell is `head`, as arrays of cells.
const table = (head) => {
  const lines = readme.split('\n'), i = lines.findIndex((l) => l.startsWith(`| ${head} |`))
  assert.ok(i >= 0, `README has no table headed "${head}"`)
  const rows = []
  for (let j = i + 2; lines[j]?.startsWith('|'); j++) rows.push(lines[j].split('|').slice(1, -1).map((c) => c.trim()))
  return rows
}
const members = (name) => [...src.match(new RegExp(`export interface ${name} \\{([\\s\\S]*?)\\n\\}`))[1].matchAll(/^\s+(?:readonly )?(\w+)[?(:]/gm)].map((m) => m[1])
const names = (rows) => rows.map((r) => r[0].replace(/`/g, '').replace(/\(.*$/, ''))

// Options and API tables list what the types list, in the same order.
const opts = table('Option')
same(names(opts), members('BookOptions'), 'Options table vs BookOptions')
same(names(table('Member')), members('Book'), 'API table vs Book')

// Each literal default in the code (`options.x ?? 40`) is the one the Options table gives.
for (const [, k, v] of src.matchAll(/options\.(\w+) \?\? ([\d.]+|true|false)\b/g)) {
  const row = opts.find((r) => r[0] === `\`${k}\``)
  check(row?.[1] === `\`${v}\``, `README default for ${k} is ${row?.[1]}, the code says ${v}`)
}

// The custom properties table names every --lt-* property the CSS reads, and no others.
const props = [...new Set([...src.matchAll(/--lt-[\w-]+/g)].map((m) => m[0]))].sort()
same(names(table('Property')).sort(), props, 'custom properties table vs the CSS')

// Sizes: minified KB to one place, gzip KB to the nearest whole, wherever they are quoted.
const bytes = Buffer.byteLength(read('dist/leafturn.js')), gz = zlib.gzipSync(read('dist/leafturn.js'), { level: 9 }).length
const min = (bytes / 1000).toFixed(1), gzk = Math.round(gz / 1000)
check(readme.includes(`Bundle: ${min} KB minified, ${gzk} KB gzip.`), `README Bundle line should say ${min} KB minified, ${gzk} KB gzip`)
check(readme.includes(`- ${gzk} KB gzip.`), `README top line should say ${gzk} KB gzip`)
check(pkg.description.includes(`about ${gzk} KB gzip`), `package.json description should say about ${gzk} KB gzip`)
check(read('index.html').includes(`about ${gzk} KB gzip`), `index.html description should say about ${gzk} KB gzip`)

// "No dependencies."
check(!pkg.dependencies || !Object.keys(pkg.dependencies).length, 'package.json has dependencies; the README says none')

if (fails.length) { console.error(fails.map((f) => `claims: ${f}`).join('\n')); process.exit(1) }
console.log('leafturn: README and dist match src')
