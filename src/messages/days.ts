import type { IsoDate } from '@/domain'
import { addDays, fromIsoDate } from '@/lib/dates'
import { messageStrings } from './strings'

/** "Today", "Yesterday" or "Tue, Nov 24", relative to today on the demo clock. */
export function messageDayLabel(day: IsoDate, today: IsoDate): string {
  if (day === today) return messageStrings.thread.today
  if (day === addDays(today, -1)) return messageStrings.thread.yesterday
  return fromIsoDate(day).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' })
}
