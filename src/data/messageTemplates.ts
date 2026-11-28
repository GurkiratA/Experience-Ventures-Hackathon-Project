import type { CircleMember, CircleMessage, Mother, Nurse, NurseNudgeWording } from '@/domain'
import { CHECK_IN_ROUTING } from '@/rules'

/**
 * Wording of texts to her circle. Owned by the circle feature area (src/circle/).
 * Warm, short and practical: what to do, never what is wrong. No health details,
 * no answers, no diagnosis words.
 */
export const CIRCLE_MESSAGE_TEMPLATES = {
  'missed-check-ins': (p: { mother: Mother; member: CircleMember; days?: number }) =>
    `Hi ${p.member.name}, ${firstName(p.mother)} hasn't checked in for ${p.days ?? CHECK_IN_ROUTING.missedInARowToNudge} days. Could you look in on her today? A call, a text or a knock on the door is plenty.`,
  'low-mood-run': (p: { mother: Mother; member: CircleMember }) =>
    `Hi ${p.member.name}, ${firstName(p.mother)} has had a few hard days. Could you take one thing off her plate today? A meal, the dishes or an hour with the baby so she can rest.`,
  'nurse-nudge': (p: { mother: Mother; member: CircleMember; nurse?: Nurse; wording: NurseNudgeWording }) =>
    `Hi ${p.member.name}, ${p.nurse ? `Nurse ${p.nurse.name}` : 'her nurse'} here. ${nurseNudgeLine(p.wording, p.mother)}`,
  welcome: (p: { mother: Mother; member: CircleMember; addedBy?: 'mother' | 'nurse' }) =>
    p.addedBy === 'nurse'
      ? `Hi ${p.member.name}, you're ${firstName(p.mother)}'s contact for the six weeks after her baby's birth. If she could use a hand, you'll get a text here.`
      : `Hi ${p.member.name}, ${firstName(p.mother)} added you to her circle for the six weeks after her baby's birth. If she could use a hand, you'll get a text here.`,
} satisfies Record<CircleMessage['reason'], (p: never) => string>

/**
 * The three lines a nurse can send her circle. Fixed, short, no health details:
 * a nudge to check on her, never a task and never what is wrong.
 */
export const NURSE_NUDGE_LINES = {
  'check-in': (name: string) => `${name} could use a check-in today.`,
  'look-in': (name: string) => `Can you look in on ${name} today?`,
  remind: (name: string) => `Please remind ${name} to do today's check-in.`,
} satisfies Record<NurseNudgeWording, (name: string) => string>

export function nurseNudgeLine(wording: NurseNudgeWording, mother: Mother): string {
  return NURSE_NUDGE_LINES[wording](firstName(mother))
}

export function firstName(mother: Mother): string {
  return mother.name.split(' ')[0] ?? mother.name
}
