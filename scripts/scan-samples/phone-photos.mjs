/**
 * Phone-photo check for photo measuring: renders every case in
 * src/scan/testing/phoneCases.ts (the print file's own card, cut out and laid on wood,
 * a bedsheet, tile or a towel, photographed at an angle under real-room light with
 * blur, noise and JPEG), runs the real measuring on each exactly as the phone does,
 * and prints a table: found or refused, size error, step chosen, pad share, time.
 *
 * Run from the repository root:
 *   node scripts/scan-samples/phone-photos.mjs                 # every case
 *   node scripts/scan-samples/phone-photos.mjs wood-loonie     # some cases, by id
 *   node scripts/scan-samples/phone-photos.mjs --out DIR       # also save each photo as DIR/<id>.jpg
 *   node scripts/scan-samples/phone-photos.mjs --card          # first re-cut the card faces from the PDF
 * --card needs poppler's `pdftoppm` and ImageMagick (`magick`); --out needs `magick`.
 * After changing card/bleeding-card.html and regenerating the PDF, run with --card.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const args = process.argv.slice(2)
const outAt = args.indexOf('--out')
const out = outAt >= 0 ? resolve(args[outAt + 1]) : null
const ids = args.filter((a, i) => !a.startsWith('--') && (outAt < 0 || i !== outAt + 1))

if (args.includes('--card')) {
  // The card's trim box on each page (card/bleeding-card.html: first card at 33.95, 26.7 mm),
  // rasterised at 1200 dpi and averaged down to 10 px/mm.
  const tmp = mkdtempSync(join(tmpdir(), 'card-face-'))
  const px = 1200 / 25.4
  for (const [page, face] of [[1, 'front'], [2, 'back']]) {
    const base = join(tmp, face)
    execFileSync('pdftoppm', [
      '-r', '1200', '-f', String(page), '-l', String(page), '-singlefile',
      '-x', String(Math.round(33.95 * px)), '-y', String(Math.round(26.7 * px)), '-W', String(Math.round(148 * px)), '-H', String(Math.round(105 * px)),
      join(ROOT, 'card/bleeding-card-letter.pdf'), base,
    ])
    execFileSync('magick', [`${base}.ppm`, '-filter', 'Box', '-resize', '1480x1050!', '-strip', `PNG24:${join(ROOT, `src/scan/testing/card-${face}.png`)}`])
  }
  rmSync(tmp, { recursive: true, force: true })
  console.log('Card faces re-cut from card/bleeding-card-letter.pdf into src/scan/testing/card-{front,back}.png')
}

const vite = await createServer({ root: ROOT, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { PHONE_CASES, runCase } = await vite.ssrLoadModule('/src/scan/testing/phoneCases.ts')
const { writePng } = await vite.ssrLoadModule('/src/scan/testing/png.ts')
if (out) mkdirSync(out, { recursive: true })

const cases = ids.length ? PHONE_CASES.filter((c) => ids.includes(c.shot.id)) : PHONE_CASES
const rows = []
for (const c of cases) {
  const r = runCase(c, (img) => {
    if (!out) return
    const png = join(out, `${c.shot.id}.png`)
    writePng(png, img)
    execFileSync('magick', [png, '-quality', '80', join(out, `${c.shot.id}.jpg`)])
    rmSync(png)
  })
  rows.push(r)
  process.stderr.write(`${r.id}: ${r.verdict}\n`)
}
await vite.close()

const f = (v, d = 1) => (v === undefined ? '' : v.toFixed(d))
console.log('| Case | Expect | Result | Truth | Measured | Error | Step shown (true) | Time |')
console.log('|---|---|---|---|---|---|---|---|')
for (const r of rows) {
  const truth = r.truth.longestMm !== undefined ? `${f(r.truth.longestMm)} mm` : r.truth.share !== undefined ? `${f(r.truth.share * 100, 0)}%` : ''
  const measured = r.longestMm !== undefined ? `${f(r.longestMm)} mm` : r.share !== undefined ? `${f(r.share * 100, 0)}%` : ''
  const error = r.error === undefined ? '' : r.kind === 'pad' ? `${r.error >= 0 ? '+' : ''}${f(r.error * 100, 1)} pts` : `${r.error >= 0 ? '+' : ''}${f(r.error, 2)} mm`
  const result = r.status === 'failed' ? `refused: ${r.problem}` : r.status
  const step = r.answer ? `${r.answer}${r.truthAnswer && r.truthAnswer !== r.answer ? ` (${r.truthAnswer})` : ''}` : ''
  console.log(`| ${r.id} | ${r.expect} | ${result}${r.pass ? '' : ' **FAIL**'} | ${truth} | ${measured} | ${error} | ${step} | ${f(r.ms, 0)} ms |`)
}
const count = (p) => rows.filter(p).length
const clotErr = rows.filter((r) => r.kind === 'clot' && r.error !== undefined).map((r) => Math.abs(r.error))
const padErr = rows.filter((r) => r.kind === 'pad' && r.error !== undefined).map((r) => Math.abs(r.error))
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN)
console.log(
  `\n${count((r) => r.pass)}/${rows.length} as expected. Confidently wrong: ${count((r) => r.verdict === 'WRONG')}. ` +
    `Measured ${count((r) => r.status === 'measured')}, unsure ${count((r) => r.status === 'unsure')}, refused ${count((r) => r.status === 'failed')}. ` +
    `Clot error mean ${f(mean(clotErr), 2)} mm, max ${f(Math.max(...clotErr, 0), 2)} mm (${clotErr.length}); ` +
    `pad share error mean ${f(mean(padErr) * 100, 1)} pts, max ${f(Math.max(...padErr, 0) * 100, 1)} pts (${padErr.length}). ` +
    `Measuring time median ${f(rows.map((r) => r.ms).sort((a, b) => a - b)[Math.floor(rows.length / 2)], 0)} ms, max ${f(Math.max(...rows.map((r) => r.ms)), 0)} ms (this computer).`,
)
