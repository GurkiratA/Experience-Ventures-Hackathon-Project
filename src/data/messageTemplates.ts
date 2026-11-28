import type { CircleMember, CircleMessage, Mother, Nurse } from '@/domain'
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
  task: (p: { mother: Mother; member: CircleMember; nurse?: Nurse; text: string }) =>
    `Hi ${p.member.name}, ${p.nurse ? `Nurse ${p.nurse.name}` : 'Her nurse'} asks if you can help ${firstName(p.mother)}: ${p.text}`,
  welcome: (p: { mother: Mother; member: CircleMember }) =>
    `Hi ${p.member.name}, ${firstName(p.mother)} added you to her circle for the six weeks after her baby's birth. If she could use a hand, you'll get a text here.`,
} satisfies Record<CircleMessage['reason'], (p: never) => string>

export function firstName(mother: Mother): string {
  return mother.name.split(' ')[0] ?? mother.name
}
