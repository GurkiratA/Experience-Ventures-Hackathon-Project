import { type CaseResult, phoneCase, runCase } from './testing/phoneCases'

/**
 * Photo measuring on generated phone photos of the real print file (see
 * testing/phone.ts): clots and red objects of known size. These are drawn photos,
 * not real ones; they pin what the measuring does with the things a real photo
 * does to the card. scripts/scan-samples/phone-photos.mjs prints every case.
 */
const SLOW = 60_000

function judge(id: string): CaseResult {
  const r = runCase(phoneCase(id))
  // Never a wrong answer shown as sure, whatever the case expects.
  expect(r.verdict).not.toBe('WRONG')
  expect(r.pass, `${id}: ${r.status} ${r.problem ?? ''} ${r.answer ?? ''}`).toBe(true)
  return r
}

describe('clots in phone photos of the printed card', () => {
  it.each([
    ['wood-loonie'],
    ['towel-loonie-dim'],
    ['darkwood-grape-yellow'],
    ['upside-down'],
    ['portrait-close-big'],
    ['jpeg-heavy'],
    ['finger-dark'],
    ['curl-gentle'],
  ])('measures %s within 1 mm, on the right step', (id) => {
    const r = judge(id)
    expect(r.status).toBe('measured')
    expect(Math.abs(r.error!)).toBeLessThan(1)
  }, SLOW)

  it('finds a card that fills only a quarter of the frame', () => {
    const r = judge('wood-egg-far')
    expect(r.status).toBe('measured')
    expect(Math.abs(r.error!)).toBeLessThan(1.5)
  }, SLOW)

  it('asks her to choose when a clot is right at a step edge', () => {
    expect(judge('near-grape-loonie').status).toBe('unsure')
  }, SLOW)

  it.each([['ketchup-dark-plate'], ['jam-dark-plate'], ['ketchup-white-plate'], ['clot-white-counter'], ['ketchup-white-counter'], ['tile-grape-yellow']])(
    'measures %s, the demo\'s stand-ins and clots on white, within 1 mm',
    (id) => {
      const r = judge(id)
      expect(r.status === 'measured' || r.status === 'unsure').toBe(true)
      expect(Math.abs(r.error!)).toBeLessThan(1)
    },
    SLOW,
  )
})
