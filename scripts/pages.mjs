// Draws the demo's pages: original type and shapes, set here as SVG and saved as JPEG.
// Run: node scripts/pages.mjs  (needs the sharp dev dependency)
import sharp from 'sharp'
import fs from 'node:fs'

const W = 1200, H = 1600, INK = '#151515', PAPER = '#F7F5F0', SIGNAL = '#EF5714', GREY = '#8C8A84'
const SANS = "Helvetica Neue, Helvetica, Arial, sans-serif", SERIF = 'Georgia, serif'
const svg = (body, bg = PAPER) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="${bg}"/>${body}</svg>`
const text = (x, y, s, size, o = {}) => `<text x="${x}" y="${y}" font-family="${o.font ?? SANS}" font-size="${size}" font-weight="${o.weight ?? 400}" fill="${o.fill ?? INK}" letter-spacing="${o.ls ?? 0}" text-anchor="${o.anchor ?? 'start'}">${s}</text>`
const lines = (x, y, arr, size, lead, o) => arr.map((s, i) => text(x, y + i * lead, s, size, o)).join('')
const folio = (n, side) => text(side === 'l' ? 96 : W - 96, H - 88, String(n).padStart(2, '0'), 30, { anchor: side === 'l' ? 'start' : 'end', fill: GREY, ls: 2 })
const head = (s, side) => text(side === 'l' ? 96 : W - 96, 120, s, 26, { anchor: side === 'l' ? 'start' : 'end', fill: GREY, ls: 6, weight: 500 })

const pages = [
  // Front cover
  svg(`${text(96, 420, 'leaf', 300, { weight: 700, ls: -12, fill: PAPER })}${text(96, 700, 'turn', 300, { weight: 700, ls: -12, fill: PAPER })}
    <circle cx="${W - 260}" cy="${H - 330}" r="150" fill="${INK}"/>
    ${lines(96, H - 260, ['A small book', 'about paper', 'that bends.'], 44, 58, { fill: INK, weight: 500 })}`, SIGNAL),
  // Inside front cover
  svg(`${Array.from({ length: 24 }, (_, i) => `<line x1="0" y1="${i * 70}" x2="${W}" y2="${i * 70 + 420}" stroke="${PAPER}" stroke-opacity=".06" stroke-width="2"/>`).join('')}`, INK),
  // 01 Grain
  svg(`${head('ONE', 'r')}${text(96, 520, '01', 360, { weight: 700, ls: -16 })}${text(96, 700, 'Grain', 96, { font: SERIF })}
    ${lines(96, 820, ['Paper has a direction. Fibres settle', 'one way as the sheet is made, and the', 'page bends easier along them than', 'across. Fold with the grain and the', 'crease lies flat. Fold against it and', 'the sheet pushes back.'], 38, 58, { font: SERIF })}${folio(1, 'r')}`),
  // Illustration: grain
  svg(`${head('GRAIN', 'l')}${Array.from({ length: 46 }, (_, i) => `<path d="M ${90 + i * 22} 220 C ${70 + i * 22} 700, ${130 + i * 22} 1000, ${90 + i * 22} 1440" stroke="${i % 7 === 3 ? SIGNAL : INK}" stroke-width="${i % 7 === 3 ? 4 : 2}" fill="none" stroke-opacity="${i % 7 === 3 ? 1 : 0.55}"/>`).join('')}${folio(2, 'l')}`),
  // 02 Weight
  svg(`${head('TWO', 'r')}${text(96, 520, '02', 360, { weight: 700, ls: -16 })}${text(96, 700, 'Weight', 96, { font: SERIF })}
    ${lines(96, 820, ['A light sheet rolls into a tight curl', 'and lands soft. A cover stands up', 'longer and turns in a wider arc.', 'This book gives its covers a stiffer', 'roll than its pages, so you can feel', 'the difference with a mouse.'], 38, 58, { font: SERIF })}${folio(3, 'r')}`),
  // Illustration: weight, three arcs
  svg(`${head('WEIGHT', 'l')}${[[150, INK, 2], [280, INK, 6], [420, SIGNAL, 14]].map(([r, c, sw], i) => `<path d="M 150 ${1250 - i * 40} A ${r} ${r} 0 0 1 ${150 + 2 * r} ${1250 - i * 40}" stroke="${c}" stroke-width="${sw}" fill="none"/>`).join('')}
    ${lines(150, 1360, ['80 gsm', '170 gsm', '300 gsm'], 30, 44, { fill: GREY, ls: 2 })}${folio(4, 'l')}`),
  // 03 Fold
  svg(`${head('THREE', 'r')}${text(96, 520, '03', 360, { weight: 700, ls: -16 })}${text(96, 700, 'Fold', 96, { font: SERIF })}
    ${lines(96, 820, ['Lift a corner and the page wraps', 'round a cylinder lying along the', 'fold. Past the cylinder it lies back', 'over itself. Pull further and the', 'fold slides toward the spine until', 'the page lands flat on the other side.'], 38, 58, { font: SERIF })}${folio(5, 'r')}`),
  // Illustration: the cylinder, side view
  svg(`${head('FOLD', 'l')}<line x1="120" y1="1100" x2="1080" y2="1100" stroke="${INK}" stroke-width="4"/>
    <path d="M 120 1100 L 640 1100 A 120 120 0 0 0 640 860 L 300 860" stroke="${SIGNAL}" stroke-width="10" fill="none" stroke-linecap="round"/>
    <circle cx="640" cy="980" r="120" stroke="${INK}" stroke-width="2" stroke-dasharray="10 10" fill="none"/>
    <line x1="640" y1="980" x2="760" y2="980" stroke="${INK}" stroke-width="2"/>${text(680, 965, 'R', 34, { font: SERIF })}
    ${lines(120, 1200, ['spine', '', ''], 28, 40, { fill: GREY, ls: 2 })}${text(1080, 1160, 'the page at rest', 28, { fill: GREY, anchor: 'end', ls: 2 })}${text(300, 830, 'lying back over itself', 28, { fill: GREY, ls: 2 })}${folio(6, 'l')}`),
  // 04 Rest
  svg(`${head('FOUR', 'r')}${text(96, 520, '04', 360, { weight: 700, ls: -16 })}${text(96, 700, 'Rest', 96, { font: SERIF })}
    ${lines(96, 820, ['When nothing moves, these pages are', 'plain images in the page. You can', 'zoom them, select around them and', 'read their alt text. The drawing only', 'starts when a corner lifts, and stops', 'the moment the page lands.'], 38, 58, { font: SERIF })}${folio(7, 'r')}`),
  // Colophon
  svg(`${head('COLOPHON', 'l')}${lines(96, 300, ['leafturn', 'demo book'], 72, 86, { weight: 700, ls: -2 })}
    ${lines(96, 560, ['Pages drawn as SVG by the script', 'scripts/pages.mjs and saved as JPEG.', 'Type: the system’s Helvetica and Georgia.', 'Words and shapes: Thomas Kramer, 2026.', 'MIT licence, like the code.'], 34, 52, { font: SERIF })}${folio(8, 'l')}`),
  // Inside back cover
  svg(`<circle cx="${W / 2}" cy="${H / 2}" r="300" fill="none" stroke="${PAPER}" stroke-opacity=".12" stroke-width="2"/>`, INK),
  // Back cover
  svg(`${lines(96, 300, ['Turn me', 'back.'], 120, 140, { weight: 700, ls: -4, fill: PAPER })}<rect x="96" y="${H - 220}" width="1008" height="4" fill="${PAPER}" fill-opacity=".5"/>${text(96, H - 140, 'github.com/Takramer/leafturn', 34, { fill: PAPER, ls: 1 })}`, SIGNAL),
]
fs.mkdirSync('demo/pages', { recursive: true })
await Promise.all(pages.map((s, i) => sharp(Buffer.from(s)).jpeg({ quality: 86, mozjpeg: true }).toFile(`demo/pages/${String(i + 1).padStart(2, '0')}.jpg`)))
console.log(`${pages.length} pages`)
