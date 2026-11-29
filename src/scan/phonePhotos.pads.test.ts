import { type CaseResult, phoneCase, runCase } from './testing/phoneCases'

/**
 * Photo measuring on generated phone photos of the real print file (see
 * testing/phone.ts): pads of known stained share, and photos that must be
 * refused. Drawn photos, not real ones. scripts/scan-samples/phone-photos.mjs
 * prints every case.
 */
const SLOW = 60_000

function judge(id: string): CaseResult {
  const r = runCase(phoneCase(id))
  expect(r.verdict).not.toBe('WRONG')
  expect(r.pass, `${id}: ${r.status} ${r.problem ?? ''} ${r.answer ?? ''}`).toBe(true)
  return r
}

describe('pads in phone photos of the printed card', () => {
  it.each([['pad-light-wood'], ['pad-medium-towel'], ['pad-soaked-dim'], ['pad-brown']])(
    'measures %s within 3 points of stained share, on the right picture',
    (id) => {
      const r = judge(id)
      expect(r.status).toBe('measured')
      expect(Math.abs(r.error!)).toBeLessThan(0.03)
    },
    SLOW,
  )

  it.each([['pad-bedsheet'], ['pad-white-counter'], ['pad-white-counter-blood']])('asks her to choose the pad picture for %s, a pad as white as what it lies on', (id) => {
    expect(judge(id)).toMatchObject({ status: 'failed', problem: 'pad-on-white' })
  }, SLOW)
})

describe('pads as they really look', () => {
  it.each([
    ['pad-ketchup-carpet'],
    ['pad-ketchup-line'],
    ['pad-zigzag-towel'],
    ['pad-patches-darkwood'],
    ['pad-wet-gloss'],
    ['pad-dried'],
    ['pad-stain-to-edge'],
    ['pad-wrapper-lilac'],
    ['pad-wrapper-teal'],
    ['pad-printed-soaked-dim'],
  ])('measures %s within 3 points of stained share, or asks at a picture edge', (id) => {
    const r = judge(id)
    expect(r.status === 'measured' || r.status === 'unsure').toBe(true)
    expect(Math.abs(r.error!)).toBeLessThan(0.03)
  }, SLOW)
})

describe('phone photos that must be refused', () => {
  it.each([['no-card'], ['card-edge-out'], ['card-half-out'], ['finger-on-mark'], ['paper-on-mark']])('refuses %s: the card cannot be trusted', (id) => {
    expect(judge(id)).toMatchObject({ status: 'failed', problem: 'no-card' })
  }, SLOW)
})
