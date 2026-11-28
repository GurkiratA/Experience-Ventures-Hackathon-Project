import type { CheckIn, CheckInStatus, CircleConsent, CircleMember, CircleMessage } from '@/domain'
import { CHECK_IN_ROUTING, checkInPattern, circleNudges, nurseFlags } from './checkInPattern'

function history(...statuses: CheckInStatus[]): CheckIn[] {
  // oldest first, dated 2026-11-01, 02, ...
  return statuses.map((status, i) => ({
    id: `c${i}`,
    motherId: 'm1',
    date: `2026-11-${String(i + 1).padStart(2, '0')}`,
    status,
  }))
}

const consent = (c: Partial<CircleConsent>): CircleConsent => ({
  nudgeIfQuiet: false,
  seesCheckInStatus: false,
  shareMood: false,
  canBeAskedToHelp: false,
  ...c,
})
const member = (id: string, c: Partial<CircleConsent>): CircleMember => ({
  id,
  motherId: 'm1',
  name: id,
  relationship: 'partner',
  phone: '555-0100',
  consent: consent(c),
})

describe('check-in pattern', () => {
  it('counts missed days at the end of the history', () => {
    expect(checkInPattern(history('fine', 'missed', 'missed')).missedRun).toBe(2)
    expect(checkInPattern(history('missed', 'fine', 'missed')).missedRun).toBe(1)
  })

  it(`boundary: quiet at ${CHECK_IN_ROUTING.missedInARowToNudge} missed in a row, not at one fewer`, () => {
    expect(checkInPattern(history('fine', 'missed')).quiet).toBe(false)
    expect(checkInPattern(history('fine', 'missed', 'missed')).quiet).toBe(true)
  })

  it(`boundary: low run met at ${CHECK_IN_ROUTING.lowInARowToNote} low answers, not at one fewer`, () => {
    expect(checkInPattern(history('fine', 'not-fine', 'not-sure')).lowRunMet).toBe(false)
    expect(checkInPattern(history('fine', 'not-fine', 'not-sure', 'not-fine')).lowRunMet).toBe(true)
  })

  it('a fine answer breaks a low run; a missed day neither counts nor breaks it', () => {
    expect(checkInPattern(history('not-fine', 'fine', 'not-fine', 'not-fine')).lowRun).toBe(2)
    expect(checkInPattern(history('not-fine', 'missed', 'not-fine', 'not-fine')).lowRun).toBe(3)
  })

  it('ignores input order', () => {
    expect(checkInPattern([...history('fine', 'missed', 'missed')].reverse()).missedRun).toBe(2)
  })
})

describe('circle nudges honour her consent', () => {
  const sam = member('sam', { nudgeIfQuiet: true })
  const mom = member('mom', { shareMood: true })
  const friend = member('friend', {})

  it('quiet nudges only people marked "nudge if quiet"', () => {
    expect(circleNudges(history('fine', 'missed', 'missed'), [sam, mom, friend], [])).toEqual([
      { memberId: 'sam', reason: 'missed-check-ins' },
    ])
  })

  it('a low run reaches only people she allowed to share mood', () => {
    expect(circleNudges(history('not-fine', 'not-fine', 'not-fine'), [sam, mom, friend], [])).toEqual([
      { memberId: 'mom', reason: 'low-mood-run' },
    ])
  })

  it('nobody hears about mood when she shares it with nobody', () => {
    expect(circleNudges(history('not-fine', 'not-fine', 'not-fine'), [sam, friend], [])).toEqual([])
  })

  it('does not repeat a nudge within the same run, but does for a new run', () => {
    const sent: CircleMessage = {
      id: 'x',
      motherId: 'm1',
      memberId: 'sam',
      at: new Date(2026, 10, 3, 9).toISOString(),
      reason: 'missed-check-ins',
      text: '',
    }
    expect(circleNudges(history('fine', 'missed', 'missed'), [sam], [sent])).toEqual([])
    expect(circleNudges(history('fine', 'missed', 'missed', 'missed'), [sam], [sent])).toEqual([])
    expect(circleNudges(history('fine', 'missed', 'missed', 'fine', 'missed', 'missed'), [sam], [sent])).toEqual([
      { memberId: 'sam', reason: 'missed-check-ins' },
    ])
  })

  it('the nurse sees a low run even when she shares mood with nobody', () => {
    expect(nurseFlags(history('not-sure', 'not-fine', 'not-fine'))).toEqual(['low-run'])
    expect(nurseFlags(history('fine', 'missed', 'missed'))).toEqual(['quiet'])
    expect(nurseFlags(history('fine'))).toEqual([])
  })
})
