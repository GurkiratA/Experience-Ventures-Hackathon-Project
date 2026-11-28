import type { CircleMember, CircleMessage, Mother, Nurse } from '@/domain'

/**
 * Default wording of texts to her circle. No health details, no diagnosis words.
 * The circle feature area may reword these; keep them task-shaped and plain.
 */
export const CIRCLE_MESSAGE_TEMPLATES = {
  'missed-check-ins': (p: { mother: Mother; member: CircleMember }) =>
    `Hi ${p.member.name}, ${firstName(p.mother)} hasn't checked in for two days. Could you see how she's doing?`,
  'low-mood-run': (p: { mother: Mother; member: CircleMember }) =>
    `Hi ${p.member.name}, ${firstName(p.mother)} has had a few hard days. A visit, a meal or an hour with the baby could help.`,
  task: (p: { mother: Mother; member: CircleMember; nurse?: Nurse; text: string }) =>
    `Hi ${p.member.name}, ${p.nurse ? `Nurse ${p.nurse.name}` : 'Her nurse'} asks if you can help ${firstName(p.mother)}: ${p.text}`,
  welcome: (p: { mother: Mother; member: CircleMember }) =>
    `Hi ${p.member.name}, ${firstName(p.mother)} added you to her circle for the six weeks after her baby's birth.`,
} satisfies Record<CircleMessage['reason'], (p: never) => string>

export function firstName(mother: Mother): string {
  return mother.name.split(' ')[0] ?? mother.name
}
