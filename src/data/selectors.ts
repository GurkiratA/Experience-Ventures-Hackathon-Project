import type {
  CheckIn,
  CircleMember,
  CircleMessage,
  CircleTask,
  IsoDate,
  Mother,
  Nurse,
  NurseAction,
  Report,
} from '@/domain'
import { dayAfterBirth } from '@/lib/dates'
import type { StoreSnapshot } from './store'

/**
 * Read helpers over a snapshot. Pure; feature screens may add their own in their folder.
 * Lists are newest first unless named otherwise.
 */

export function motherById(s: StoreSnapshot, motherId: string): Mother | undefined {
  return s.mothers.find((m) => m.id === motherId)
}

export function nurseById(s: StoreSnapshot, nurseId: string): Nurse | undefined {
  return s.nurses.find((n) => n.id === nurseId)
}

export function circleMemberById(s: StoreSnapshot, memberId: string): CircleMember | undefined {
  return s.circle.find((c) => c.id === memberId)
}

export function circleOf(s: StoreSnapshot, motherId: string): CircleMember[] {
  return s.circle.filter((c) => c.motherId === motherId)
}

/** Her check-ins, oldest first (for history strips and dots). */
export function checkInsFor(s: StoreSnapshot, motherId: string): CheckIn[] {
  return s.checkIns.filter((c) => c.motherId === motherId).sort((a, b) => a.date.localeCompare(b.date))
}

export function checkInOn(s: StoreSnapshot, motherId: string, date: IsoDate): CheckIn | undefined {
  return s.checkIns.find((c) => c.motherId === motherId && c.date === date)
}

export function reportsFor(s: StoreSnapshot, motherId: string): Report[] {
  return s.reports.filter((r) => r.motherId === motherId).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
}

export function latestReportFor(s: StoreSnapshot, motherId: string): Report | undefined {
  return reportsFor(s, motherId)[0]
}

export function nurseActionsFor(s: StoreSnapshot, motherId: string): NurseAction[] {
  return s.nurseActions.filter((a) => a.motherId === motherId).sort((a, b) => b.at.localeCompare(a.at))
}

/** The latest nurse action addressed to her: one with a note she is meant to see. */
export function latestNurseActionForMother(s: StoreSnapshot, motherId: string): NurseAction | undefined {
  return nurseActionsFor(s, motherId).find((a) => a.noteToMother)
}

/** Tasks addressed to one circle member, newest first. */
export function tasksForMember(s: StoreSnapshot, memberId: string): CircleTask[] {
  return s.circleTasks.filter((t) => t.memberId === memberId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function tasksForMother(s: StoreSnapshot, motherId: string): CircleTask[] {
  return s.circleTasks.filter((t) => t.motherId === motherId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Texts addressed to one circle member, newest first. */
export function messagesForMember(s: StoreSnapshot, memberId: string): CircleMessage[] {
  return s.messages.filter((m) => m.memberId === memberId).sort((a, b) => b.at.localeCompare(a.at))
}

/** "Day 9" on the demo clock. */
export function dayFor(mother: Mother, today: IsoDate): number {
  return dayAfterBirth(mother.birthDate, today)
}
