/**
 * Checks the print file against the photo measuring, from pixels: rasterises
 * card/bleeding-card-letter.pdf as it prints at 100% and measures, in millimetres,
 * every card's four scan marks, the 100 mm bar, the 50 mm card ruler and the clot
 * outlines, then compares them with src/scan/cardGeometry.ts. Positions on a card
 * are measured from its own crop marks (the cut lines), not from where the HTML
 * says the card is.
 *
 * Run from the repository root (needs poppler's `pdftoppm`):
 *   node scripts/scan-samples/check-card-pdf.mjs
 * Exits 1 when anything is more than TOLERANCE_MM off.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PDF = join(ROOT, 'card/bleeding-card-letter.pdf')
const DPI = 1200
const PX = DPI / 25.4
const TOLERANCE_MM = 0.06
/** Where the HTML places the two cards on each page (top-left of the trim), mm. Only used to find the crop marks. */
const CARD_TOPS = [26.7, 147.7]
const CARD_LEFT = 33.95

const vite = await createServer({ root: ROOT, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { CARD_MM, SCAN_MARK, CLOT_OUTLINES_MM } = await vite.ssrLoadModule('/src/scan/cardGeometry.ts')
await vite.close()

const tmp = mkdtempSync(join(tmpdir(), 'card-pdf-'))
let failures = 0
const report = (what, got, want) => {
  const off = Math.abs(got - want)
  const ok = off <= TOLERANCE_MM
  if (!ok) failures++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got.toFixed(3)} mm (expected ${want.toFixed(3)}, off ${off.toFixed(3)})`)
}

/** A grey crop of one page, `mm` box in page millimetres. */
function crop(page, x, y, w, h) {
  const base = join(tmp, `p${page}`)
  execFileSync('pdftoppm', [
    '-r', String(DPI), '-gray', '-aa', 'yes', '-aaVector', 'yes', '-f', String(page), '-l', String(page), '-singlefile',
    '-x', String(Math.round(x * PX)), '-y', String(Math.round(y * PX)), '-W', String(Math.round(w * PX)), '-H', String(Math.round(h * PX)),
    PDF, base,
  ])
  const buf = readFileSync(`${base}.pgm`)
  // P5 header: magic, width, height, maxval, each separated by whitespace.
  const head = buf.toString('latin1', 0, 64).match(/^P5\s+(\d+)\s+(\d+)\s+(\d+)\s/)
  if (!head) throw new Error('check-card-pdf: pdftoppm wrote an unexpected file')
  const width = Number(head[1])
  const height = Number(head[2])
  return { width, height, data: buf.subarray(head[0].length), full: 0, x0: Math.round(x * PX) / PX, y0: Math.round(y * PX) / PX }
}

/**
 * Ink coverage 0..1 of a pixel (anti-aliased edges count in part). The card's ink is
 * plum, not black, so coverage on the card is against the plum (`img.full`, set per card).
 */
const ink = (img, x, y) => Math.min(1, Math.max(0, (255 - img.data[y * img.width + x]) / (255 - img.full)))

/** Centre of ink along a row or column segment, in page mm, weighting each pixel by its ink. */
function inkCentre(img, horizontal, fixed, from, to) {
  let s = 0
  let sw = 0
  for (let t = from; t <= to; t++) {
    const v = horizontal ? ink(img, t, fixed) : ink(img, fixed, t)
    s += v * t
    sw += v
  }
  return sw > 0 ? s / sw : NaN
}

/** Ink-weighted centroid and ink area of a box, page mm. */
function inkBlob(img, x0, y0, x1, y1) {
  let s = 0
  let sx = 0
  let sy = 0
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const v = ink(img, x, y)
      s += v
      sx += v * x
      sy += v * y
    }
  return { x: img.x0 + (sx / s + 0.5) / PX, y: img.y0 + (sy / s + 0.5) / PX, area: s / PX / PX }
}

/** Width of the ink run crossing a point along x or y: sum of ink over a window, mm. */
function inkRun(img, horizontal, cx, cy, half) {
  let s = 0
  for (let t = -half; t <= half; t++) s += horizontal ? ink(img, cx + t, cy) : ink(img, cx, cy + t)
  return s / PX
}

for (const page of [1, 2]) {
  for (const top of CARD_TOPS) {
    const name = `page ${page}, card at ${top} mm`
    // The card plus 8 mm all round, so the crop marks are inside.
    const img = crop(page, CARD_LEFT - 8, top - 8, CARD_MM.width + 16, CARD_MM.height + 16)
    const px = (mm, o) => Math.round((mm - o) * PX)
    // Cut lines from the crop marks: the left vertical marks (above or below) give x, the
    // horizontal marks at the left give y.
    const markAbove = top === CARD_TOPS[0]
    const vy = px(markAbove ? top - 3.5 : top + CARD_MM.height + 3.5, img.y0)
    const leftCut = img.x0 + (inkCentre(img, true, vy, px(CARD_LEFT - 1, img.x0), px(CARD_LEFT + 1, img.x0)) + 0.5) / PX
    const rightCut = img.x0 + (inkCentre(img, true, vy, px(CARD_LEFT + CARD_MM.width - 1, img.x0), px(CARD_LEFT + CARD_MM.width + 1, img.x0)) + 0.5) / PX
    const hx = px(CARD_LEFT - 4.5, img.x0)
    const topCut = img.y0 + (inkCentre(img, false, hx, px(top - 1, img.y0), px(top + 1, img.y0)) + 0.5) / PX
    const bottomCut = img.y0 + (inkCentre(img, false, hx, px(top + CARD_MM.height - 1, img.y0), px(top + CARD_MM.height + 1, img.y0)) + 0.5) / PX
    console.log(`\n${name}`)
    // Cut lines are black; everything measured on the card from here on is plum ink.
    // Take the plum's level from the middle of the first mark's solid centre square.
    img.full = img.data[px(topCut + SCAN_MARK.centres[0].y, img.y0) * img.width + px(leftCut + SCAN_MARK.centres[0].x, img.x0)]
    report('card width between cut lines', rightCut - leftCut, CARD_MM.width)
    report('card height between cut lines', bottomCut - topCut, CARD_MM.height)

    SCAN_MARK.centres.forEach((c, k) => {
      const mx = leftCut + c.x
      const my = topCut + c.y
      const half = SCAN_MARK.outer / 2 + 0.6
      const blob = inkBlob(img, px(mx - half, img.x0), px(my - half, img.y0), px(mx + half, img.x0), px(my + half, img.y0))
      report(`mark ${k + 1} centre x from the left cut`, blob.x - leftCut, c.x)
      report(`mark ${k + 1} centre y from the top cut`, blob.y - topCut, c.y)
      // Outer side from the ink area: ink = outer² - white² + centre².
      report(`mark ${k + 1} outer side, from its ink area`, Math.sqrt(blob.area + SCAN_MARK.white ** 2 - SCAN_MARK.centre ** 2), SCAN_MARK.outer)
      // Through the centre: ink, white, ink, white, ink. The middle run is the centre square;
      // each outer run is the ring's 1 mm wall.
      const cx = px(blob.x, img.x0)
      const cy = px(blob.y, img.y0)
      report(`mark ${k + 1} centre square across`, inkRun(img, true, cx, cy, Math.round(1.5 * PX)), SCAN_MARK.centre)
      const wall = (SCAN_MARK.outer - SCAN_MARK.white) / 2
      report(
        `mark ${k + 1} ring wall`,
        inkRun(img, true, cx - Math.round(((SCAN_MARK.outer + SCAN_MARK.white) / 4) * PX), cy, Math.round(0.9 * PX)),
        wall,
      )
    })

    if (page === 1) {
      // Clot outlines: the white inside each line, measured along the axes through its centre.
      const insides = {
        pea: { cx: 13.5, cy: 56.5 },
        grape: { cx: 36, cy: 49 },
        loonie: { cx: 65.5, cy: 47.75 },
        'egg-or-bigger': { cx: 113.9, cy: 39 },
      }
      for (const [step, at] of Object.entries(insides)) {
        const o = CLOT_OUTLINES_MM[step]
        const cx = px(leftCut + at.cx, img.x0)
        const cy = px(topCut + at.cy, img.y0)
        const span = (horizontal, sign) => {
          // Walk out from the centre to where ink reaches half, with sub-pixel interpolation.
          let prev = ink(img, cx, cy)
          for (let t = 1; t < 40 * PX; t++) {
            const v = horizontal ? ink(img, cx + sign * t, cy) : ink(img, cx, cy + sign * t)
            if (v >= 0.5) return (t - 1 + (0.5 - prev) / (v - prev)) / PX
            prev = v
          }
          return NaN
        }
        report(`${step} inside width`, span(true, 1) + span(true, -1), o.w)
        if (step !== 'egg-or-bigger') report(`${step} inside height`, span(false, 1) + span(false, -1), o.h)
        else {
          // The egg's tallest point is not on its centre line: scan every column for the inside height.
          let tallest = 0
          for (let dx = -Math.round(12 * PX); dx <= Math.round(12 * PX); dx += 4) {
            let up = 0
            let down = 0
            for (const sign of [1, -1]) {
              let prev = ink(img, cx + dx, cy)
              for (let t = 1; t < 30 * PX; t++) {
                const v = ink(img, cx + dx, cy + sign * t)
                if (v >= 0.5) {
                  const d = (t - 1 + (0.5 - prev) / (v - prev)) / PX
                  if (sign === 1) down = d
                  else up = d
                  break
                }
                prev = v
              }
            }
            tallest = Math.max(tallest, up + down)
          }
          report(`${step} inside height (tallest column)`, tallest, o.h)
        }
      }
      // The card's own 50 mm ruler: end ticks at x = 84 and 134 on the card, below the line at y = 6.
      const ry = px(topCut + 7.6, img.y0)
      const t0 = inkCentre(img, true, ry, px(leftCut + 83.5, img.x0), px(leftCut + 84.5, img.x0))
      const t1 = inkCentre(img, true, ry, px(leftCut + 133.5, img.x0), px(leftCut + 134.5, img.x0))
      report('card ruler 0 to 50', (t1 - t0) / PX, 50)
    }
  }
}

// The 100 mm bar in page 1's top margin: end ticks at x = 33.95 and 133.95, y 14 to 17.
const bar = crop(1, 30, 12, 108, 7)
const by = Math.round((16.5 - bar.y0) * PX)
const e0 = bar.x0 + (inkCentre(bar, true, by, Math.round((33.45 - bar.x0) * PX), Math.round((34.45 - bar.x0) * PX)) + 0.5) / PX
const e1 = bar.x0 + (inkCentre(bar, true, by, Math.round((133.45 - bar.x0) * PX), Math.round((134.45 - bar.x0) * PX)) + 0.5) / PX
console.log('\npage 1 margin')
report('100 mm bar', e1 - e0, 100)

rmSync(tmp, { recursive: true, force: true })
console.log(failures ? `\n${failures} check(s) off by more than ${TOLERANCE_MM} mm` : `\nAll checks within ${TOLERANCE_MM} mm.`)
process.exit(failures ? 1 : 0)
