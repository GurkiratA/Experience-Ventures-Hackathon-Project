import { useCallback, useState } from 'react'
import type { IsoDate, IsoDateTime } from '@/domain'
import { type CheckInDraft, emptyDraft } from './checkInFlow'

/**
 * The check-in in progress, kept in sessionStorage so Back, a single check, the 911
 * screen or a reload never lose her answers. A draft from another day or from before
 * a demo reset is dropped. Removed once the check-in is saved.
 */
export function checkInDraftKey(motherId: string): string {
  return `vela.mother.${motherId}.checkin`
}

export function readCheckInDraft(motherId: string, date: IsoDate, seededAt: IsoDateTime): CheckInDraft {
  try {
    const raw = window.sessionStorage.getItem(checkInDraftKey(motherId))
    const saved = raw ? (JSON.parse(raw) as CheckInDraft) : null
    if (saved && saved.date === date && saved.seededAt === seededAt) return saved
  } catch {
    // Storage blocked or unreadable: start again.
  }
  return emptyDraft(date, seededAt)
}

export function writeCheckInDraft(motherId: string, draft: CheckInDraft): void {
  try {
    window.sessionStorage.setItem(checkInDraftKey(motherId), JSON.stringify(draft))
  } catch {
    // Storage blocked (private mode): the draft lasts while the screen is open.
  }
}

export function clearCheckInDraft(motherId: string): void {
  try {
    window.sessionStorage.removeItem(checkInDraftKey(motherId))
  } catch {
    // Storage blocked: the draft lived in memory only.
  }
}

/** The draft for one screen: read once on mount, written on every change. */
export function useCheckInDraft(motherId: string, date: IsoDate, seededAt: IsoDateTime) {
  const [draft, setDraft] = useState(() => readCheckInDraft(motherId, date, seededAt))
  const save = useCallback(
    (next: CheckInDraft) => {
      writeCheckInDraft(motherId, next)
      setDraft(next)
    },
    [motherId],
  )
  return [draft, save] as const
}
