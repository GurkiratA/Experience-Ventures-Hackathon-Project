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

  it('tells her to use a darker surface for a pad on a pale bedsheet', () => {
    expect(judge('pad-bedsheet')).toMatchObject({ status: 'failed', problem: 'on-white' })
  }, SLOW)
})

describe('phone photos that must be refused', () => {
  it.each([['no-card'], ['card-edge-out'], ['card-half-out'], ['finger-on-mark'], ['paper-on-mark']])('refuses %s: the card cannot be trusted', (id) => {
    expect(judge(id)).toMatchObject({ status: 'failed', problem: 'no-card' })
  }, SLOW)
})
