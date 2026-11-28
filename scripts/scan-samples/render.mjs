/**
 * Renders the bundled sample photos for photo measuring (public/scan-samples/), for the
 * projector where there is no camera. Each is a "phone photo" of the printed bleeding
 * card on a fabric surface with a drawn gel-like clot or a drawn stained pad beside it.
 * Generated imagery only: no real photos, nothing from the internet.
 *
 * The card face drawn is exactly the printed one: its <defs> and styles are read from
 * card/bleeding-card.html. Everything lies on one plane laid out in millimetres (card at
 * 0,0 to 148,105), tilted with CSS 3D and screenshotted in headless Chromium, so the
 * geometry the app measures is exact. Ground truth comes from the same shapes, in the
 * browser, and is written into src/scan/samples.ts.
 *
 * Run from the repository root (Playwright's Chromium must be installed):
 *   node scripts/scan-samples/render.mjs            # all four samples
 *   node scripts/scan-samples/render.mjs clot-egg   # just one
 * Needs ImageMagick (`magick`) for the JPEGs. Randomness is seeded: same output each run.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = join(ROOT, 'public/scan-samples')
const SAMPLES_TS = join(ROOT, 'src/scan/samples.ts')
const CARD = { w: 148, h: 105 }

/** Each sample: what lies beside the card, how the phone is held, the light. */
const SAMPLES = [
  {
    id: 'pad-light', kind: 'pad', seed: 101, share: 0.1, side: 'right', gap: 24, turn: 3.5,
    stain: { rx: 13, ry: 30, along: -8 }, surface: 'towel',
    tiltX: 24, tiltZ: -4, light: { x: 38, y: 30, edge: '196 192 190', angle: 160 }, jitter: { x: -10, y: 6 },
  },
  {
    id: 'clot-loonie', kind: 'clot', seed: 202, longest: 31, side: 'right', gap: 22, dy: 6, squash: 0.8, surface: 'warm',
    tiltX: 29, tiltZ: 5, light: { x: 60, y: 28, edge: '190 186 184', angle: 200 }, jitter: { x: 0, y: 10 },
  },
  {
    id: 'clot-egg', kind: 'clot', seed: 303, longest: 63, side: 'right', gap: 26, dy: -4, squash: 0.72, surface: 'towel',
    tiltX: 21, tiltZ: -7, light: { x: 42, y: 34, edge: '194 190 192', angle: 170 }, jitter: { x: 6, y: 0 },
  },
  {
    id: 'pad-soaked', kind: 'pad', seed: 404, share: 0.8, side: 'below', gap: 22, turn: 92.5,
    stain: { rx: 40, ry: 98, along: 4 }, surface: 'towel2',
    tiltX: 31, tiltZ: 3, light: { x: 55, y: 32, edge: '192 189 186', angle: 190 }, jitter: { x: 0, y: 4 },
  },
]

/** Muted mid-tone fabrics (never white, never near-black): grey-blue towel, warm grey. */
const SURFACES = {
  towel: { base: '#7d8899', weave: [0.55, 0.14], depth: 0.5, seed: 11 },
  towel2: { base: '#76839a', weave: [0.14, 0.55], depth: 0.5, seed: 23 },
  warm: { base: '#978a7e', weave: [0.6, 0.16], depth: 0.45, seed: 37 },
}

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const N = 720

/** An organic closed outline: an ellipse rx x ry with a few soft lobes, as N points around 0,0. */
function blob(rng, rx, ry, wobble) {
  const terms = [2, 3, 4, 5, 6].map((k) => ({ k, a: (rng() * wobble) / Math.pow(k - 1, 0.9), ph: rng() * Math.PI * 2 }))
  const pts = []
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2
    const r = 1 + terms.reduce((s, { k, a, ph }) => s + a * Math.cos(k * t + ph), 0)
    pts.push({ x: rx * r * Math.cos(t), y: ry * r * Math.sin(t) })
  }
  return pts
}

/** Maxi pad from above, about 70 x 230 mm: rounded ends, a soft waist. Long axis on y. */
function padOutline(a = 35, b = 115) {
  const pts = []
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2
    const y = b * Math.sin(t)
    const c = Math.cos(t)
    const waist = 1 - 0.17 * Math.exp(-((y / (0.32 * b)) ** 2))
    pts.push({ x: a * Math.sign(c) * Math.pow(Math.abs(c), 0.5) * waist, y })
  }
  return pts
}

const rotate = (pts, deg) => {
  const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r)
  return pts.map((p) => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c }))
}
const move = (pts, dx, dy) => pts.map((p) => ({ x: p.x + dx, y: p.y + dy }))
const scale = (pts, sx, sy = sx) => pts.map((p) => ({ x: p.x * sx, y: p.y * sy }))
const bounds = (pts) => ({
  x0: Math.min(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)),
  x1: Math.max(...pts.map((p) => p.x)), y1: Math.max(...pts.map((p) => p.y)),
})
function diameter(pts) {
  let best = 0
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) best = Math.max(best, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y))
  return best
}

/** Puts the object's bounding box `gap` mm from the card, to its right or below it. */
function place(pts, s) {
  const b = bounds(pts)
  if (s.side === 'right') return move(pts, CARD.w + s.gap - b.x0, CARD.h / 2 + (s.dy ?? 0) - (b.y0 + b.y1) / 2)
  return move(pts, CARD.w / 2 + (s.dx ?? 0) - (b.x0 + b.x1) / 2, CARD.h + s.gap - b.y0)
}

function clotObject(s, rng) {
  let pts = rotate(blob(rng, 1, s.squash, 0.2), rng() * 180)
  pts = scale(pts, s.longest / diameter(pts))
  pts = place(pts, s)
  const b = bounds(pts)
  const centre = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }
  const r = s.longest / 2
  const minR = Math.min(b.x1 - b.x0, b.y1 - b.y0) / 2
  const hl = [
    { x: centre.x - minR * 0.32, y: centre.y - minR * 0.38, rx: r * 0.2, ry: minR * 0.09, rot: -28 + rng() * 10, op: 0.5, blur: 0.6 },
    { x: centre.x - minR * 0.12, y: centre.y - minR * 0.5, rx: r * 0.05, ry: minR * 0.035, rot: -20, op: 0.75, blur: 0.5 },
    { x: centre.x + minR * 0.35, y: centre.y + minR * 0.3, rx: r * 0.1, ry: minR * 0.04, rot: 40, op: 0.16, blur: 1.2 },
  ]
  return { kind: 'clot', outline: pts, centre, radius: r, highlights: hl }
}

/** The pad and an unscaled stain; the stain's scale is found in the browser to hit the target share. */
function padParts(s, rng) {
  const local = padOutline()
  const stainLocal = move(blob(rng, s.stain.rx, s.stain.ry, 0.16), (rng() - 0.5) * 4, s.stain.along)
  const coreLocal = move(scale(blob(rng, s.stain.rx * 0.5, s.stain.ry * 0.45, 0.2), 1), (rng() - 0.5) * 3, s.stain.along + (rng() - 0.5) * 6)
  const innerLocal = scale(local, 0.8, 0.92)
  const turn = (pts) => rotate(pts, s.turn)
  const pad0 = turn(local)
  const placed = place(pad0, s)
  const d = { x: placed[0].x - pad0[0].x, y: placed[0].y - pad0[0].y }
  const at = (pts) => move(turn(pts), d.x, d.y)
  // The absorbent core: a stain never quite reaches the pad's outer rim.
  return { pad: placed, absorb: at(scale(local, 0.93, 0.985)), inner: at(innerLocal), stainLocal, coreLocal, at, centre: { x: d.x, y: d.y }, alongMm: s.stain.along }
}

async function main() {
  const only = process.argv[2]
  const list = SAMPLES.filter((s) => !only || s.id === only)
  if (!list.length) throw new Error(`render.mjs: no sample called "${only}" (have ${SAMPLES.map((s) => s.id).join(', ')})`)
  const cardHtml = readFileSync(join(ROOT, 'card/bleeding-card.html'), 'utf8')
  const style = /<style>([\s\S]*?)<\/style>/.exec(cardHtml)?.[1]
  const defs = /<svg width="0" height="0"[\s\S]*?<\/svg>/.exec(cardHtml)?.[0]
  if (!style || !defs) throw new Error('render.mjs: could not find the card styles or <defs> in card/bleeding-card.html')
  const work = mkdtempSync(join(tmpdir(), 'scan-samples-'))
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 1 })
  const truths = {}
  try {
    for (const s of list) {
      await page.goto(pathToFileURL(join(ROOT, 'scripts/scan-samples/scene.html')).href)
      await page.evaluate(([st, df]) => window.injectCard(st, df), [style, defs])
      await page.evaluate(() => document.fonts.ready)
      const rng = mulberry32(s.seed)
      let object
      let truth
      if (s.kind === 'clot') {
        object = clotObject(s, rng)
        truth = { longestMm: await page.evaluate((pts) => window.diameterMm(pts), object.outline) }
      } else {
        const parts = padParts(s, rng)
        const featherMm = 0.3
        // Scale the stain about its own centre until the share hits the target.
        const stainAt = (k) => parts.at(move(scale(move(parts.stainLocal, 0, -parts.alongMm), k), 0, parts.alongMm))
        let lo = 0.1, hi = 2.5
        for (let i = 0; i < 22; i++) {
          const mid = (lo + hi) / 2
          const share = await page.evaluate(([p, ab, st, f]) => window.stainShare(p, ab, st, f), [parts.pad, parts.absorb, stainAt(mid), featherMm])
          if (share < s.share) lo = mid
          else hi = mid
        }
        const k = (lo + hi) / 2
        const stain = stainAt(k)
        const core = parts.at(move(scale(move(parts.coreLocal, 0, -parts.alongMm), k), 0, parts.alongMm))
        const sb = bounds(stain)
        object = {
          kind: 'pad', pad: parts.pad, absorb: parts.absorb, inner: parts.inner, stain, core, featherMm, turn: s.turn,
          centre: parts.centre,
          stainCentre: { x: (sb.x0 + sb.x1) / 2, y: (sb.y0 + sb.y1) / 2 },
          stainRadius: Math.max(sb.x1 - sb.x0, sb.y1 - sb.y0) / 2,
        }
        truth = { stainedShare: await page.evaluate(([p, ab, st, f]) => window.stainShare(p, ab, st, f, 12), [parts.pad, parts.absorb, stain, featherMm]) }
      }
      const ob = bounds(s.kind === 'clot' ? object.outline : object.pad)
      const frame = { x0: Math.min(0, ob.x0) - 8, y0: Math.min(0, ob.y0) - 8, x1: Math.max(CARD.w, ob.x1) + 8, y1: Math.max(CARD.h, ob.y1) + 8 }
      const params = {
        face: s.kind === 'clot' ? 'face-front' : 'face-back',
        surface: SURFACES[s.surface], object, tiltX: s.tiltX, tiltZ: s.tiltZ, light: s.light, frame,
        pivot: { x: (frame.x0 + frame.x1) / 2, y: (frame.y0 + frame.y1) / 2 },
        extent: { x0: frame.x0 - 260, y0: frame.y0 - 420, x1: frame.x1 + 260, y1: frame.y1 + 200 },
        k: 4.5, shift: { x: 0, y: 0 },
      }
      // Fit: the frame fills about 88% of the photo, centred with a little offset.
      let boxes
      for (let i = 0; i < 4; i++) {
        await page.evaluate((p) => window.buildScene(p), params)
        boxes = await page.evaluate(() => window.boxes())
        const f = boxes.frame
        const fit = Math.min((1600 * 0.88) / (f.x1 - f.x0), (1200 * 0.86) / (f.y1 - f.y0))
        params.k *= fit
        params.shift.x += (800 + s.jitter.x - (f.x0 + f.x1) / 2) * fit
        params.shift.y += (600 + s.jitter.y - (f.y0 + f.y1) / 2) * fit
      }
      await page.evaluate((p) => window.buildScene(p), params)
      await page.waitForTimeout(200)
      boxes = await page.evaluate(() => window.boxes())
      const f = boxes.frame
      if (f.x0 < 0 || f.y0 < 0 || f.x1 > 1600 || f.y1 > 1200) throw new Error(`render.mjs: ${s.id} does not fit in frame: ${JSON.stringify(f)}`)
      const cardShare = (boxes.card.x1 - boxes.card.x0) / 1600
      const png = join(work, `${s.id}.png`)
      await page.screenshot({ path: png, type: 'png' })
      const jpg = join(OUT, `${s.id}.jpg`)
      const thumb = join(OUT, `${s.id}-thumb.jpg`)
      execFileSync('magick', [png, '-strip', '-sampling-factor', '4:2:0', '-quality', '85', jpg])
      execFileSync('magick', [png, '-strip', '-resize', '320x240', '-sampling-factor', '4:2:0', '-quality', '78', thumb])
      const round = s.kind === 'clot'
        ? { longestMm: Math.round(truth.longestMm * 10) / 10 }
        : { stainedShare: Math.round(truth.stainedShare * 1000) / 1000 }
      truths[s.id] = round
      console.log(
        `${s.id}: truth ${JSON.stringify(round)}, tilt ${s.tiltX}/${s.tiltZ} deg, card ${(cardShare * 100).toFixed(0)}% of width, ` +
          `${Math.round(statSync(jpg).size / 1024)} KB, thumb ${Math.round(statSync(thumb).size / 1024)} KB`,
      )
    }
  } finally {
    await browser.close()
  }
  // Write the truths into src/scan/samples.ts.
  let ts = readFileSync(SAMPLES_TS, 'utf8')
  for (const [id, t] of Object.entries(truths)) {
    const re = new RegExp(`(sample\\('${id}', '(?:clot|pad)', )\\{[^}]*\\}`)
    if (!re.test(ts)) throw new Error(`render.mjs: no sample('${id}', ...) line in src/scan/samples.ts`)
    const body = 'longestMm' in t ? `{ longestMm: ${t.longestMm} }` : `{ stainedShare: ${t.stainedShare} }`
    ts = ts.replace(re, `$1${body}`)
  }
  writeFileSync(SAMPLES_TS, ts)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
