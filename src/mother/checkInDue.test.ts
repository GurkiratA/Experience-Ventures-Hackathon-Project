import type { CheckIn, CheckInStatus } from '@/domain'
import { DEFAULT_USUAL_MINUTES, OVERDUE_AFTER_MINUTES, checkInDue, usualCheckInMinutes, weekDots } from './checkInDue'

const mother = { birthDate: '2026-11-19', dischargeDate: '2026-11-22' }
const today = '2026-11-28'

function day(date: string, status: CheckInStatus, hour = 9, minute = 0): CheckIn {
  const at = new Date(`${date}T00:00:00`)
  at.setHours(hour, minute)
  return { id: date, motherId: 'm', date, status, ...(status === 'missed' ? {} : { answeredAt: at.toISOString() }) }
}

const at = (hour: number, minute = 0) => {
  const d = new Date(`${today}T00:00:00`)
  d.setHours(hour, minute)
  return d
}

const steady = ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'].map((d) => day(d, 'fine'))

describe('when today’s check-in is due', () => {
  it('her usual time is the median of her latest answers; noon before she has any', () => {
    expect(usualCheckInMinutes(steady)).toBe(9 * 60)
    expect(usualCheckInMinutes([day('2026-11-26', 'fine', 8), day('2026-11-27', 'fine', 10)])).toBe(9 * 60)
    expect(usualCheckInMinutes([])).toBe(DEFAULT_USUAL_MINUTES)
  })

  it('is to do before her usual time has passed', () => {
    expect(checkInDue(mother, steady, today, at(9, 30))).toBe('to-do')
  })

  it('is overdue once her usual time is well past', () => {
    expect(checkInDue(mother, steady, today, at(10, OVERDUE_AFTER_MINUTES / 60 + 1))).toBe('overdue')
  })

  it('is overdue first thing when yesterday was missed', () => {
    expect(checkInDue(mother, [...steady.slice(0, -1), day('2026-11-27', 'missed')], today, at(6))).toBe('overdue')
    expect(checkInDue(mother, steady.slice(0, -1), today, at(6))).toBe('overdue')
  })

  it('is done once she has answered today, whatever the time', () => {
    expect(checkInDue(mother, [...steady, day(today, 'not-sure', 22)], today, at(23))).toBe('done')
  })

  it('does not count yesterday as missed while she was still in hospital', () => {
    const justHome = { birthDate: '2026-11-25', dischargeDate: today }
    expect(checkInDue(justHome, [], today, at(8))).toBe('to-do')
  })
})

describe('her week of dots', () => {
  it('shows the last seven days: hospital days, answers, missed days and today still open', () => {
    const history = [day('2026-11-23', 'fine'), day('2026-11-24', 'not-sure'), day('2026-11-26', 'missed'), day('2026-11-27', 'not-fine')]
    const dots = weekDots(mother, history, today)
    expect(dots.map((d) => d.day)).toEqual([3, 4, 5, 6, 7, 8, 9])
    expect(dots.map((d) => (d.state === 'check-in' ? d.status : d.state))).toEqual([
      'missed', // day 3: home that day, nothing on record
      'fine',
      'not-sure',
      'missed', // day 6: nothing on record
      'missed',
      'not-fine',
      'open',
    ])
    expect(dots.at(-1)?.isToday).toBe(true)
  })

  it('marks the days before she went home as hospital days', () => {
    const late = { birthDate: '2026-11-24', dischargeDate: '2026-11-27' }
    expect(weekDots(late, [], today).map((d) => d.state)).toEqual(['hospital', 'hospital', 'hospital', 'hospital', 'hospital', 'check-in', 'open'])
  })
})
