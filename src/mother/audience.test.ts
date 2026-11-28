import { DEMO_IDS, createSeed } from '@/data'
import type { CheckIn } from '@/domain'
import { addDays, toIsoDate } from '@/lib/dates'
import { audienceFor, joinNames } from './audience'

const realNow = new Date(2026, 10, 28, 21, 0)

describe('who sees her answer', () => {
  it('Maya: Nurse Priya reads it, Sam sees that she checked in, nobody hears about mood yet', () => {
    const who = audienceFor(createSeed(realNow), DEMO_IDS.maya)
    expect(who.nurse?.name).toBe('Priya')
    expect(who.seeCheckIn.map((m) => m.name)).toEqual(['Sam'])
    expect(who.nudgedIfQuiet.map((m) => m.name)).toEqual(['Sam'])
    expect(who.shareMood.map((m) => m.name)).toEqual(['Sam'])
    expect(who.lowRunMet).toBe(false)
  })

  it('a run of three low answers is met; missed days do not break it', () => {
    const seed = createSeed(realNow)
    const today = toIsoDate(realNow)
    const low = (date: string, status: CheckIn['status']): CheckIn => ({ id: date, motherId: DEMO_IDS.maya, date, status })
    const checkIns = [
      ...seed.checkIns,
      low(today, 'not-fine'),
      low(addDays(today, 1), 'missed'),
      low(addDays(today, 2), 'not-sure'),
      low(addDays(today, 3), 'not-fine'),
    ]
    expect(audienceFor({ ...seed, checkIns }, DEMO_IDS.maya).lowRunMet).toBe(true)
  })

  it('joins names in plain English', () => {
    expect(joinNames([])).toBe('')
    expect(joinNames([{ name: 'Sam' }])).toBe('Sam')
    expect(joinNames([{ name: 'Sam' }, { name: 'Nadia' }])).toBe('Sam and Nadia')
    expect(joinNames([{ name: 'Sam' }, { name: 'Nadia' }, { name: 'Jo' }])).toBe('Sam, Nadia and Jo')
  })
})
