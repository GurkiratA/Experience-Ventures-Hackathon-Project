import type { CheckIn, CheckInStatus, IsoDate, Mother } from '@/domain'
import { addDays, dayAfterBirth } from '@/lib/dates'

/**
 * Where today's check-in stands on her home screen. Done: answered today. Overdue:
 * yesterday was missed, or today's usual time has passed. To do: otherwise.
 * Progress only: never a streak, a score or a reward.
 */
export type CheckInDue = 'to-do' | 'overdue' | 'done'

/** Product choice (not clinical): how long after her usual time today's check-in counts as overdue. */
export const OVERDUE_AFTER_MINUTES = 60
/** Her usual time before she has any answered check-ins: noon. */
export const DEFAULT_USUAL_MINUTES = 12 * 60
/** How many of her latest answers set her usual time. */
const USUAL_FROM_LAST = 7

const minutesOfDay = (at: Date) => at.getHours() * 60 + at.getMinutes()

/** Minutes after midnight she usually checks in: the median time of her latest answered check-ins. */
export function usualCheckInMinutes(history: readonly CheckIn[]): number {
  const times = [...history]
    .filter((c) => c.answeredAt && c.status !== 'missed')
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, USUAL_FROM_LAST)
    .map((c) => minutesOfDay(new Date(c.answeredAt!)))
    .sort((a, b) => a - b)
  if (times.length === 0) return DEFAULT_USUAL_MINUTES
  const mid = Math.floor(times.length / 2)
  return times.length % 2 ? times[mid]! : Math.round((times[mid - 1]! + times[mid]!) / 2)
}

export function checkInDue(mother: Pick<Mother, 'dischargeDate'>, history: readonly CheckIn[], today: IsoDate, now: Date): CheckInDue {
  const todays = history.find((c) => c.date === today)
  if (todays && todays.status !== 'missed') return 'done'
  const yesterday = addDays(today, -1)
  if (yesterday >= mother.dischargeDate) {
    const prev = history.find((c) => c.date === yesterday)
    if (!prev || prev.status === 'missed') return 'overdue'
  }
  return minutesOfDay(now) > usualCheckInMinutes(history) + OVERDUE_AFTER_MINUTES ? 'overdue' : 'to-do'
}

export interface DayDot {
  date: IsoDate
  /** Days since birth. */
  day: number
  isToday: boolean
  /** check-in: answered or missed, `status` says which. open: today, not yet. hospital: before she went home. */
  state: 'check-in' | 'open' | 'hospital'
  status?: CheckInStatus
}

/** Her last seven days, oldest first, for the dots under today's check-in. A day with no record after discharge counts as missed. */
export function weekDots(mother: Pick<Mother, 'birthDate' | 'dischargeDate'>, history: readonly CheckIn[], today: IsoDate): DayDot[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6)
    const isToday = date === today
    const day = dayAfterBirth(mother.birthDate, date)
    const checkIn = history.find((c) => c.date === date)
    if (checkIn && (checkIn.status !== 'missed' || !isToday)) return { date, day, isToday, state: 'check-in', status: checkIn.status }
    if (isToday) return { date, day, isToday, state: 'open' }
    if (date < mother.dischargeDate) return { date, day, isToday, state: 'hospital' }
    return { date, day, isToday, state: 'check-in', status: 'missed' }
  })
}
