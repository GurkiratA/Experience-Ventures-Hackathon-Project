import { useCallback } from 'react'

export interface UrgentCall {
  /** Which line she is calling. */
  line: 'care-team' | '911'
  /** The report the call follows, when there is one. */
  reportId?: string
}

/**
 * The one handler every urgent call button in the mother's app goes through: the
 * care-team and 911 buttons on the urgent screens (via UrgentScreen), the red banner
 * during a check, and the ER summary. The tel: link itself places the call.
 *
 * Seam with the nurse area: it is adding store.recordCallTapped and Report.callTappedAt
 * so the nurse can see that she tapped call. They are not on the default branch yet.
 * When they land, call store.recordCallTapped from here, and pass this handler to
 * UrgentTakeover's onAction in UrgentScreen instead of the click capture there.
 */
export function useUrgentCall(): (call: UrgentCall) => void {
  return useCallback((_call: UrgentCall) => {
    // Intentionally empty until store.recordCallTapped is on the default branch (see above).
  }, [])
}
