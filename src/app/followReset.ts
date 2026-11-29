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
  // Where this view must land, until it is there. A screen whose data the load removed can
  // redirect itself in the same moment (a check-in result going home), so keep landing.
  const landing = useRef<{ target: string; exact: boolean; tries: number } | null>(null)

  useEffect(() => {
    if (seen.current !== signal) {
      seen.current = signal
      clearAnswersInProgress()
      const view = viewFor(pathname)
      const target = view && startPathFor(view, scene?.id)
      // A view's first screen must be reached exactly; a beat's screen may open on a step inside it.
      landing.current = view && target ? { target, exact: target === VIEW_ROOTS[view], tries: 0 } : null
    }
    const land = landing.current
    if (!land) return
    if (pathname === land.target || (!land.exact && pathname.startsWith(`${land.target}/`))) {
      landing.current = null
      return
    }
    if (land.tries >= MAX_LANDING_TRIES) {
      landing.current = null
      console.warn(`stage: a view did not stay on "${land.target}" after a reset or demo scene; it is on "${pathname}"`)
      return
    }
    land.tries += 1
    void navigate({ pathname: land.target, search }, { replace: true })
  }, [signal, scene?.id, pathname, search, navigate])

  return seededAt
}

/** Enough to outlast a screen's own redirect; a loop between two screens gives up and says so. */
const MAX_LANDING_TRIES = 3
