import { CARD_MM } from './cardGeometry'
import { findCard } from './findCard'
import { applyHomography } from './homography'
import { measurePhoto } from './measure'
import { clotScene, padScene, TABLES } from './testing/scenes'
import { LIGHTS, renderScene } from './testing/synth'

/**
 * The measuring, checked against generated photos whose true sizes are known:
 * tilt, distance, lighting, noise and blur, and the cases where it must not guess.
 * Accuracy across a wider sweep is in measure.accuracy.test.ts.
 */

const SLOW = 60_000

describe('finding the card', () => {
  it.each([
    ['straight down, daylight', { camera: { tilt: 0, roll: 0 } }],
    ['tilted 35 degrees and turned, warm lamp', { camera: { tilt: 35, roll: -30 }, light: LIGHTS.warmLamp }],
    ['far away (small in the photo), dim and noisy', { camera: { tilt: 15, roll: 5, fill: 0.62 }, width: 1600, height: 1200, light: LIGHTS.dim, noise: 6 }],
    ['close up, cool shade, strong side light', { camera: { tilt: 10, roll: 95, fill: 0.95 }, light: LIGHTS.sideLight }],
  ])('maps the table onto the card within 0.8 mm: %s', (_name, overrides) => {
    const shot = renderScene(clotScene(30, overrides))
    const fix = findCard(shot.image)
    expect(fix).not.toBeNull()
    // The card is symmetric under a half turn; both readings measure the same.
    for (const p of [
      { x: 0, y: 0 },
      { x: CARD_MM.width, y: 0 },
      { x: CARD_MM.width, y: CARD_MM.height },
      { x: 220, y: 40 },
    ]) {
      const back = applyHomography(fix!.toCard, applyHomography(shot.toImage, p))
      const turned = { x: CARD_MM.width - back.x, y: CARD_MM.height - back.y }
      const err = Math.min(Math.hypot(back.x - p.x, back.y - p.y), Math.hypot(turned.x - p.x, turned.y - p.y))
      expect(err).toBeLessThan(0.8)
    }
  }, SLOW)

  it('finds no card when there is none', () => {
    const shot = renderScene(clotScene(30, { noCard: true }))
    expect(findCard(shot.image)).toBeNull()
    expect(measurePhoto(shot.image)).toEqual({ status: 'failed', problem: 'no-card' })
  }, SLOW)

  it('finds no card when part of it is out of the photo', () => {
    const shot = renderScene(clotScene(30, { camera: { tilt: 10, roll: 0, cardShare: 0.6, aim: { x: 135, y: 52 } } }))
    expect(findCard(shot.image)).toBeNull()
  }, SLOW)
})

describe('measuring a clot', () => {
  it.each([
    [9, 'pea', { camera: { tilt: 0, roll: 0 } }],
    [20, 'grape', { camera: { tilt: 30, roll: 20 }, light: LIGHTS.coolShade }],
    [31, 'loonie', { camera: { tilt: 38, roll: -15 }, light: LIGHTS.warmLamp, table: TABLES.warmGrey }],
    [63, 'egg-or-bigger', { camera: { tilt: 25, roll: 60 }, light: LIGHTS.dim, noise: 6, table: TABLES.sage, width: 1300, height: 975 }],
  ] as const)('measures a %s mm clot as %s', (mm, step, overrides) => {
    const result = measurePhoto(renderScene(clotScene(mm, overrides)).image)
    expect(result.status).toBe('measured')
    if (result.status !== 'measured' || result.reading.kind !== 'clot') throw new Error('expected a clot')
    expect(Math.abs(result.reading.longestMm - mm)).toBeLessThan(1.5)
    expect(result.reading.step).toBe(step)
    expect(result.reading.outline.length).toBeGreaterThan(4)
  }, SLOW)

  it('asks her to choose when a clot sits on the edge between two steps', () => {
    // 25 mm: between the grape (24 mm) and the loonie (26.5 mm).
    const result = measurePhoto(renderScene(clotScene(25)).image)
    expect(result.status).toBe('unsure')
  }, SLOW)
})

describe('measuring a pad', () => {
  it.each([
    [0.08, 'light', {}],
    [0.38, 'medium', { camera: { tilt: 32, roll: -20 }, light: LIGHTS.sideLight }],
    [0.85, 'soaked', { camera: { tilt: 15, roll: 75 }, light: LIGHTS.dim, noise: 6, table: TABLES.warmGrey }],
  ] as const)('measures a pad stained %s as %s', (share, fill, overrides) => {
    const shot = renderScene(padScene(share, overrides))
    const result = measurePhoto(shot.image)
    expect(result.status).toBe('measured')
    if (result.status !== 'measured' || result.reading.kind !== 'pad') throw new Error('expected a pad')
    expect(Math.abs(result.reading.share - shot.truth.share!)).toBeLessThan(0.04)
    expect(result.reading.fill).toBe(fill)
  }, SLOW)

  it.each([3, 8])('measures a stain that fades into the pad over %s mm', (feather) => {
    const shot = renderScene(padScene(0.1, {}, { feather }))
    const result = measurePhoto(shot.image)
    if (result.status !== 'measured' || result.reading.kind !== 'pad') throw new Error(`expected a measured pad, got ${JSON.stringify(result).slice(0, 80)}`)
    expect(Math.abs(result.reading.share - shot.truth.share!)).toBeLessThan(0.04)
  }, SLOW)
})

describe('never a guess', () => {
  it('says nothing is there when nothing red is beside the card', () => {
    const result = measurePhoto(renderScene({ ...clotScene(30), object: null }).image)
    expect(result).toMatchObject({ status: 'failed', problem: 'nothing' })
  }, SLOW)

  it('says the clot is cut off when it runs off the photo', () => {
    const shot = renderScene(clotScene(40, { camera: { tilt: 0, roll: 0, cardShare: 0.55, aim: { x: 110, y: 52 } } }, { at: { x: 235, y: 52 } }))
    expect(measurePhoto(shot.image)).toMatchObject({ status: 'failed', problem: 'cut-off' })
  }, SLOW)

  it('asks her to choose the pad picture for a pad on a table as white as the pad', () => {
    const shot = renderScene(padScene(0.35, { table: [244, 242, 238] }))
    expect(measurePhoto(shot.image)).toMatchObject({ status: 'failed', problem: 'pad-on-white' })
  }, SLOW)
})
