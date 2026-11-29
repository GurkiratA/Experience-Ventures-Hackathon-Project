import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { measurePhoto } from './measure'
import { toMeasure } from './scanPhoto'
import { readPng } from './testing/png'

/**
 * The first real photos of the printed card: iPhone photos of a real winged pad with
 * ketchup on it, beside the card (back face up), shrunk, cropped to the card and the
 * pad, and stripped of their metadata. Ketchup reads more orange than blood.
 */
const SLOW = 30_000
const real = (name: string) => readPng(join(dirname(fileURLToPath(import.meta.url)), 'testing/real', name))

describe('real photos', () => {
  it('measures ketchup on a winged pad on grey carpet as a light-to-medium stain', () => {
    // IMG_1257, 1400 px wide before cropping. It used to say "I can’t measure this":
    // only the ketchup's darkest red counted, too small a seed to find the pad from.
    const result = measurePhoto(real('pad-ketchup-carpet.png'))
    if (result.status === 'failed' || result.reading.kind !== 'pad') throw new Error(`expected a pad, got ${JSON.stringify(result).slice(0, 120)}`)
    // About 16% stained: between the card's light and medium pictures, too close to call.
    expect(result.reading.share).toBeGreaterThan(0.12)
    expect(result.reading.share).toBeLessThan(0.22)
    expect(result.status).toBe('unsure')
    expect(result.reading.stainOutlines.length).toBeGreaterThan(0)
    // She is still shown a result: the measured picture, naming the one across the cut-off.
    expect(toMeasure(result.reading, true)).toMatchObject({ kind: 'pad', fill: 'light', closeTo: 'medium' })
  }, SLOW)

  it('asks her to choose the pad picture for the same pad on a white table', () => {
    // IMG_1258, 1000 px wide: the pad is as white as the table and runs off the top and
    // right of the photo, so its outline cannot be found. The card is still found.
    const result = measurePhoto(real('pad-ketchup-white-table.png'))
    expect(result).toMatchObject({ status: 'failed', problem: 'pad-on-white' })
    expect(result.status === 'failed' && result.card).toHaveLength(4)
  }, SLOW)
})
