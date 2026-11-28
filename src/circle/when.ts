import type { IsoDate, IsoDateTime } from '@/domain'
import { addDays, fromIsoDate, toIsoDate } from '@/lib/dates'
import { formatTimeOfDay } from '@/lib/format'
import { circleStrings } from './strings'

/** "Today", "Yesterday" or "Tue, Nov 24", relative to today on the demo clock. */
export function dayLabel(day: IsoDate, today: IsoDate): string {
  if (day === today) return circleStrings.helper.today
  if (day === addDays(today, -1)) return circleStrings.helper.yesterday
  return fromIsoDate(day).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' })
}

/** "today, 8:05 p.m.", "yesterday, 9 a.m." or "Tue, Nov 24, 3 p.m.". */
export function whenLabel(at: IsoDateTime, today: IsoDate): string {
  const day = dayLabel(toIsoDate(new Date(at)), today)
  const lead = day === circleStrings.helper.today || day === circleStrings.helper.yesterday ? day.toLowerCase() : day
  return `${lead}, ${formatTimeOfDay(at)}`
}
