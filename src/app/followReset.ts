import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useSnapshot } from '@/data'

/** The first screen of each view. A reset sends any screen inside a view back here. */
const VIEW_ROOTS = ['/mother', '/nurse', '/circle'] as const

/** Answers in progress live in sessionStorage under this prefix (see src/mother/useSessionDraft.ts). */
const SESSION_PREFIX = 'vela.'

/** The view a path belongs to: `/mother/er` and `/mother/circle` are in `/mother`. */
export function viewRootFor(pathname: string): string | undefined {
  return VIEW_ROOTS.find((root) => pathname === root || pathname.startsWith(`${root}/`))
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
 * Reset puts every view back at the start of the story, whichever tab or frame pressed it:
 * the view's first screen, no answers in progress, and (through the returned key) fresh
 * screen state, so nothing selected, saved or marked "new" survives from the last run.
 * A reset writes a new seed, so a changed `seededAt` is the signal.
 */
export function useFollowReset(): string {
  const { seededAt } = useSnapshot()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const seen = useRef(seededAt)

  useEffect(() => {
    if (seen.current === seededAt) return
    seen.current = seededAt
    clearAnswersInProgress()
    const root = viewRootFor(pathname)
    if (root && root !== pathname) void navigate({ pathname: root, search }, { replace: true })
  }, [seededAt, pathname, search, navigate])

  return seededAt
}
