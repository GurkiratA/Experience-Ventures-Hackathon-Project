import type { NurseAction, NurseActionKind } from '@/domain'

/** Nurse actions that concern her directly: her nurse called, booked a visit or asked her to come in. */
export const ACTIONS_FOR_HER: readonly NurseActionKind[] = ['called', 'booked-visit', 'sent-in']

const DAY_MS = 24 * 60 * 60 * 1000

/** Her nurse's latest action for her in the last day, shown as one line under today's check-in. */
export function recentActionForHer(actions: readonly NurseAction[], motherId: string, now: Date): NurseAction | undefined {
  return actions
    .filter((a) => a.motherId === motherId && ACTIONS_FOR_HER.includes(a.kind))
    .filter((a) => {
      const age = now.getTime() - new Date(a.at).getTime()
      return age >= 0 && age < DAY_MS
    })
    .sort((a, b) => b.at.localeCompare(a.at))[0]
}
