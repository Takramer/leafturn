# leafturn

![A page lifting at the corner, then turning over, in the leafturn demo book](media/leafturn.gif)

A page turn that bends like paper and still behaves like a web page.

**[Try the demo](https://takramer.github.io/leafturn/)**

- 10 KB gzip. No dependencies. No framework.
- The page rolls round a cylinder, so it bends at any angle.
- At rest, your pages are your own `<img>` elements.
- Keyboard, screen reader and reduced motion work out of the box.

---

## Why I made it

I needed a book for a zine in my portfolio.
The library I started with folded pages on a flat crease
and fought my CSS at every turn.

So I wrote my own engine, then pulled it out
so that anyone can use it.

---

## Install

```sh
npm install github:Takramer/leafturn#3dba0195ba5625cd89d913d7691d2208a7d892c3
```

Or skip the install and import the file:

```html
<script type="module">
  import { createBook } from 'https://cdn.jsdelivr.net/gh/Takramer/leafturn@3dba0195ba5625cd89d913d7691d2208a7d892c3/dist/leafturn.js'
</script>
```

---

## Quick start

```html
<div id="book" aria-label="My zine">
  <img src="cover.jpg" alt="Front cover: ...">
  <img src="p1.jpg" alt="Page 1: ...">
  <img src="p2.jpg" alt="Page 2: ...">
  <img src="back.jpg" alt="Back cover: ...">
</div>

<script type="module">
  import { createBook } from 'leafturn'
  const book = createBook(document.getElementById('book'))
</script>
```

That's all.
Each `<img>` is one page.
The book takes the width of its box.
An odd page count gets a blank page at the end.

---

## API

`createBook(root, options?)` returns a `Book`.

| Member | What it does |
|---|---|
| `next()` | Turn one leaf forward. |
| `prev()` | Turn one leaf back. |
| `go(spread)` | Jump to a spread at once. |
| `spread` | The spread in view. `0` is the cover. |
| `spreads` | How many spreads there are. |
| `destroy()` | Remove listeners, the canvas and the live region. Your images stay, back as plain children of the root. |

Presses made during a turn queue up
and play at twice the speed.

---

## Options

| Option | Default | What it does |
|---|---|---|
| `ratio` | the first image's | Page height over width. |
| `cover` | `true` | First and last pages stand alone, centred, like a closed book. |
| `stiffness` | `0.13` | How tight a page rolls, as a share of its width. Lower is softer paper. |
| `coverStiffness` | `0.24` | The same for the covers. |
| `margin` | `40` | How far lifted paper may rise past the book, in CSS px. |
| `label` | "Pages 4 and 5 of 12" | What screen readers hear after a turn. Gets the 1-based page numbers in view. |
| `onChange` | none | Called with the spread after every turn. |

Colours and the focus ring come from CSS custom properties on the root:

| Property | Default | Used for |
|---|---|---|
| `--lt-paper` | `#fff` | Page colour, and the paper lines at the fore-edge. |
| `--lt-edge` | `#cfcfcc` | The lines between sheets at the fore-edge. |
| `--lt-spine` | 14% black | The 1 px line down the spine. |
| `--lt-ring-offset` | `12px` | How far the keyboard focus ring sits outside the book. |

---

## How you turn a page

1. **Drag a corner.** The corner follows your pointer at any angle.
   Let go and the page carries your speed,
   on over or back flat.
2. **Hover near a corner** (mouse).
   The page lifts toward your pointer and follows it.
3. **Press a page.** Right of the spine turns forward, left turns back.
4. **Swipe** on touch. A 40 px swipe commits.
5. **Keys.** Arrows or Page Up and Down turn.
   Home and End jump to the covers,
   after the turn in progress if there is one.

Pinch-zoom still works.
Zoomed in, one finger pans instead of turning.

---

## Accessibility

- The root gets `role="group"` and
  `aria-roledescription="book"`. Give it an `aria-label`.
- It takes focus, so the keys work.
  A mouse press focuses it without a focus ring;
  the keyboard ring stays.
- A polite live region announces the pages in view after each turn.
- Your images keep their alt text.
  Only the pages in view are in the page;
  the rest are `display: none`.

## Reduced motion

With `prefers-reduced-motion: reduce`,
pages crossfade in 240 ms. Nothing bends.
A closed cover fades in at its place
instead of sliding there.

The same crossfade runs where WebGL2 is missing
or its context is lost.

---

## Performance

| Width | Frame work p50 | Frame work p95 | Dropped while moving |
|---|---|---|---|
| 390 | 1.5 ms | 3.1 ms | 1 |
| 768 | 1.5 ms | 3.4 ms | 1 |
| 1440 | 1.6 ms | 3.6 ms | 1 |

Bundle: 21.9 KB minified, 10 KB gzip.

How I measured it (`npm run bench`):

- Chromium through Playwright, on the GPU of a 2021 MacBook Pro (M1 Pro).
- CPU slowed 4x, to stand in for a mid-range phone.
- On the demo page: three arrow-key turns,
  then a mouse drag from the bottom corner, while tracing.
- Frame work is main-thread time between frames.
  Frames with no work are left out, so the median isn't flattered.
- Three runs per width. Medians.

The one dropped frame comes at the start of the drag,
when the engine sets up the turn in the same frame as the first move.

What keeps it light:

- Nothing draws at rest. The canvas is empty until a corner lifts.
- Pages are decoded and scaled off the main thread (`createImageBitmap`).
- The next leaves upload while nothing moves.
- The springs are closed-form: read from the clock, never stepped,
  so a turn lands the same at 60 Hz and 120 Hz.

---

## Browser support

Needs WebGL2, `createImageBitmap` and `clip-path: polygon()`.
That's Chrome and Edge, Firefox, and Safari 15 or later.

Without WebGL2 the book still turns, by crossfade.

I've checked it in Chromium, WebKit and Firefox through Playwright.
I haven't tested it on a real phone yet. Reports are welcome.

---

## How the bend works

![Side view of a page rolling round a cylinder at the fold line and lying back over itself](media/bend.svg)

1. You hold a corner.
   The fold line sits between where the corner was and where it is now.
2. Past the fold line, the page wraps round a cylinder of radius R
   lying along the fold.
3. Past the cylinder, the page lies back over itself, flat.
4. R grows as you pull, up to the paper's stiffness.
   Covers are stiffer, so they roll wider.
5. As the fold nears the spine, R shrinks to zero,
   so the page lands flat on the other side.

The spine never moves.
The corner can't go further than the page could reach,
or past its own edge.

Only the moving part is drawn.
While a page lifts, its flat part stays your `<img>`,
clipped at the fold.
The canvas draws the bent part, its shading, a soft gloss on the roll,
and the shadows it casts on the pages under it.
When the page lands, the drawing fades out over the image in 160 ms.

---

## Develop

```sh
npm install
npm run build   # dist/leafturn.js and dist/leafturn.d.ts
npm run check   # dist is fresh, the README matches the code, the maths, the page in Chromium
npm run bench   # the numbers above
```

The demo is `index.html`. Serve the folder and open it. No build step.

Demo pages come from `scripts/pages.mjs`.
The GIF comes from `scripts/gif.mjs`.

---

## Credits

Written by Thomas Kramer for a zine in
[my portfolio](https://takramerdesigns.com).

The cylinder fold is the classic page-curl model.
The code here is my own, and so are the demo's words and shapes.

## License

MIT, © 2026-2027 Thomas Kramer. See [LICENSE](LICENSE).
