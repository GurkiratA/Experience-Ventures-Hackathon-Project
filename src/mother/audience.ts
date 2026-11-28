import type { CircleMember, Nurse } from '@/domain'
import { checkInPattern } from '@/rules'
import { checkInsFor, circleOf, nurseById, motherById, type StoreSnapshot } from '@/data'

/**
 * Who sees what she answers, read from her own consent choices. Shown after every
 * check-in so she always knows where her answer goes.
 */
export interface Audience {
  nurse: Nurse | undefined
  /** People who see that she checked in (never what she answered). */
  seeCheckIn: CircleMember[]
  /** People nudged if she goes quiet. */
  nudgedIfQuiet: CircleMember[]
  /** She has had a run of low check-ins (not sure or not fine). */
  lowRunMet: boolean
  /** People she lets hear about her mood; they get a gentle note after a low run. */
  shareMood: CircleMember[]
}

export function audienceFor(s: StoreSnapshot, motherId: string): Audience {
  const mother = motherById(s, motherId)
  const circle = circleOf(s, motherId)
  return {
    nurse: mother ? nurseById(s, mother.nurseId) : undefined,
    seeCheckIn: circle.filter((m) => m.consent.seesCheckInStatus),
    nudgedIfQuiet: circle.filter((m) => m.consent.nudgeIfQuiet),
    lowRunMet: checkInPattern(checkInsFor(s, motherId)).lowRunMet,
    shareMood: circle.filter((m) => m.consent.shareMood),
  }
}

/** "Sam", "Sam and Nadia", "Sam, Nadia and Jo". */
export function joinNames(people: readonly { name: string }[]): string {
  const names = people.map((p) => p.name)
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}
