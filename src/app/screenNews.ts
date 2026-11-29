import { useState } from 'react'
import { DEMO_IDS, type StoreSnapshot } from '@/data'
import { VIEW_IDS, type ViewId } from './beats'

/**
 * What each screen on the stage would show as new: a fingerprint of the records that reach it
 * from the other two. Something that reaches a screen changes its fingerprint.
 *
 * - Maya's phone: her nurse's replies and notes to her.
 * - Sam's phone: texts to Sam.
 * - Nurse Priya: check-ins, reports, mothers' messages, "I've checked on her" taps, new mothers.
 */
export function screenSignals(snapshot: StoreSnapshot): Record<ViewId, string> {
  const maya = DEMO_IDS.maya
  const toMaya = snapshot.nurseMessages.filter((m) => m.motherId === maya && m.from === 'nurse').length
  const notesToMaya = snapshot.nurseActions.filter((a) => a.motherId === maya && a.noteToMother).length
  const toSam = snapshot.messages.filter((m) => m.memberId === DEMO_IDS.sam).length
  const fromMothers = snapshot.nurseMessages.filter((m) => m.from === 'mother').length
  const checked = snapshot.messages.filter((m) => m.acknowledgedAt).length
  return {
    mother: `${toMaya}|${notesToMaya}`,
    circle: `${toSam}`,
    nurse: `${snapshot.checkIns.length}|${snapshot.reports.length}|${fromMothers}|${checked}|${snapshot.mothers.length}`,
  }
}

interface Seen {
  /** The data's load: a reset or beat starts every screen afresh, with nothing new. */
  load: string
  signals: Record<ViewId, string>
}

/**
 * The screens not on show that changed since the presenter last saw them, or since the beat
 * loaded: each gets a dot on its button in the switcher, until it is shown.
 */
export function useScreenNews(snapshot: StoreSnapshot, shown: readonly ViewId[]): ViewId[] {
  const load = `${snapshot.seededAt}|${snapshot.scene?.loadedAt ?? ''}`
  const now = screenSignals(snapshot)
  const [seen, setSeen] = useState<Seen>({ load, signals: now })

  // What the presenter has seen: everything at a load, then each screen while it is on show.
  let base = seen
  if (seen.load !== load) base = { load, signals: now }
  else if (shown.some((view) => seen.signals[view] !== now[view])) {
    base = { load, signals: { ...seen.signals, ...Object.fromEntries(shown.map((view) => [view, now[view]])) } }
  }
  if (base !== seen) setSeen(base)

  return VIEW_IDS.filter((view) => !shown.includes(view) && base.signals[view] !== now[view])
}
