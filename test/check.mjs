// The maths that has to hold, checked in Node: node test/check.mjs
import assert from 'node:assert/strict'
import { spring, foldGeometry } from '../dist/leafturn.js'

const W = 400, H = 533
const close = (a, b, eps = 1e-6) => Math.abs(a - b) < eps

// Spring: starts where it starts, lands where it should, never overshoots from rest, and gives the
// same position whether read in 60 Hz or 120 Hz steps (it is closed-form, so trivially).
assert.ok(close(spring(0, 0, 1, 11, 0)[0], 0))
assert.ok(spring(0, 0, 1, 11, 2)[0] > 0.9999)
for (let t = 0; t < 2; t += 1 / 240) assert.ok(spring(0, 0, 1, 11, t)[0] <= 1 + 1e-12, 'overshoot')
assert.equal(spring(0, 0, 1, 11, 30 / 60)[0], spring(0, 0, 1, 11, 60 / 120)[0])

// A corner at rest makes no fold.
assert.ok(foldGeometry([W, H], W, H).d < -1000)
// Pulled away from the spine, or straight off the bottom edge: no fold.
assert.ok(foldGeometry([W + 50, H], W, H).d < -1000)
assert.ok(foldGeometry([W, H + 60], W, H).d < -1000)

// Any drag: finite numbers, the spine stays still (no part of it past the fold), radius >= 0.
for (let x = -W; x <= W; x += 13) for (let y = -60; y <= H + 60; y += 17) {
  const g = foldGeometry([x, y], W, H)
  for (const v of [g.n[0], g.n[1], g.d, g.R, g.P[0], g.P[1]]) assert.ok(Number.isFinite(v), `NaN at ${x},${y}`)
  assert.ok(g.R >= 0)
  if (g.d > -1000) for (const sy of [0, H]) {
    const s = (0 - W) * g.n[0] + (sy - H) * g.n[1] + g.d // signed distance past the fold
    assert.ok(s <= 1e-6, `spine moved at ${x},${y}`)
  }
}

// Landing: the corner on the far side gives a flat page (radius 0, fold on the spine).
const land = foldGeometry([-W, H], W, H)
assert.ok(close(land.R, 0, 1e-6) && close(land.d, W, 1e-6))

// A full turn's path never puts paper past the margin above the page (over 40 px by default).
for (let u = 0; u <= 1; u += 0.01) {
  const g = foldGeometry([W - 2 * W * u, H - 0.14 * H * Math.sin(Math.PI * u)], W, H)
  assert.ok(g.R <= 0.13 * W + 1e-9)
}
console.log('leafturn: all checks pass')
