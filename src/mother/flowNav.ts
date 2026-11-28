import { useLocation, useNavigate } from 'react-router'
import { useMother } from './motherContext'

/** History state on every move inside the mother's app, so Back knows the previous entry is hers. */
export const IN_APP = { velaInApp: true } as const

export function cameFromApp(state: unknown): boolean {
  return typeof state === 'object' && state !== null && (state as { velaInApp?: unknown }).velaInApp === true
}

/**
 * Moving between steps. Back steps back through history when she arrived from
 * the app, and otherwise (a link opened straight into a step) goes to the given
 * screen, so Back always lands somewhere in her app and never loses answers.
 */
export function useAppNav() {
  const navigate = useNavigate()
  const location = useLocation()
  const { to } = useMother()
  return {
    forward: (path: string) => navigate(to(path), { state: IN_APP }),
    replace: (path: string) => navigate(to(path), { replace: true, state: IN_APP }),
    back: (fallback: string) => {
      if (cameFromApp(location.state)) navigate(-1)
      else navigate(to(fallback), { replace: true })
    },
  }
}
