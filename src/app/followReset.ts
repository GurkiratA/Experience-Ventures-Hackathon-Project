import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useSnapshot } from '@/data'
import { VIEW_ROOTS, startPathFor, viewFor } from './beats'

/** Answers in progress live in sessionStorage under this prefix (see src/mother/useSessionDraft.ts). */
const SESSION_PREFIX = 'vela.'

/** The first screen of the view a path belongs to: `/mother/er` and `/mother/circle` are in `/mother`. */
export function viewRootFor(pathname: string): string | undefined {
  const view = viewFor(pathname)
  return view && VIEW_ROOTS[view]
}

function clearAnswersInProgress() {
  try {
    const keys = Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i))
    for (const key of keys) if (key?.startsWith(SESSION_PREFIX)) sessionStorage.removeItem(key)
  } catch {
    // Storage blocked: nothing was kept, so there is nothing to clear.
  }
}

/**
 * Reset and demo scenes put every view at the start, whichever tab or frame pressed it:
 * no answers in progress, fresh screen state (through the returned key, so nothing selected,
 * saved or marked "new" survives from the last run), and the right first screen: the view's
 * home after a reset, or the screen the loaded beat starts on (src/app/beats.ts).
 * Both write new data, so a changed `seededAt` is the signal; a scene also stamps `scene.loadedAt`.
 */
export function useFollowReset(): string {
  const { seededAt, scene } = useSnapshot()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const signal = `${seededAt}|${scene?.loadedAt ?? ''}`
  const seen = useRef(signal)

  useEffect(() => {
    if (seen.current === signal) return
    seen.current = signal
    clearAnswersInProgress()
    const view = viewFor(pathname)
    if (!view) return
    const target = startPathFor(view, scene?.id)
    if (target !== pathname) void navigate({ pathname: target, search }, { replace: true })
  }, [signal, scene?.id, pathname, search, navigate])

  return seededAt
}
