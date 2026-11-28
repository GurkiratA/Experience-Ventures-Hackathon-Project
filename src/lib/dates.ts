import type { IsoDate } from '@/domain'

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** Local calendar day for a moment, "YYYY-MM-DD". */
export function toIsoDate(at: Date): IsoDate {
  const y = at.getFullYear()
  const m = String(at.getMonth() + 1).padStart(2, '0')
  const d = String(at.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Midnight local time at the start of an ISO day. */
export function fromIsoDate(day: IsoDate): Date {
  const [y, m, d] = day.split('-').map(Number)
  if (!y || !m || !d) throw new Error(`dates: invalid ISO date "${day}"`)
  return new Date(y, m - 1, d)
}

export function addDays(day: IsoDate, days: number): IsoDate {
  const date = fromIsoDate(day)
  date.setDate(date.getDate() + days)
  return toIsoDate(date)
}

/** Whole calendar days from a to b (b later gives a positive number). */
export function daysBetween(a: IsoDate, b: IsoDate): number {
  return Math.round((fromIsoDate(b).getTime() - fromIsoDate(a).getTime()) / MS_PER_DAY)
}

/** "Day 9 after birth": days since the birth date. The birth day itself is day 0. */
export function dayAfterBirth(birthDate: IsoDate, today: IsoDate): number {
  return daysBetween(birthDate, today)
}

/** Week of the six-week window, 1 to 6 (days 0 to 7 are week 1). Past day 42 stays at 6. */
export function weekOfSix(day: number): number {
  return Math.min(6, Math.max(1, Math.ceil(day / 7)))
}
