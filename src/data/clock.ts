import type { IsoDate } from '@/domain'
import { toIsoDate } from '@/lib/dates'
import type { StoreSnapshot } from './store'

const MS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * The demo clock: real time moved forward by the presenter's day offset.
 * Every "now" in the app goes through here (screens use `useNow()` / `useToday()`).
 */
export function now(snapshot: Pick<StoreSnapshot, 'clock'>, realNow: Date = new Date()): Date {
  return new Date(realNow.getTime() + snapshot.clock.dayOffset * MS_PER_DAY)
}

export function today(snapshot: Pick<StoreSnapshot, 'clock'>, realNow: Date = new Date()): IsoDate {
  return toIsoDate(now(snapshot, realNow))
}
