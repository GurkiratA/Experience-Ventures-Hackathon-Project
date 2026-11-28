import { useCallback } from 'react'
import { useStore } from '@/data'

export interface UrgentCall {
  /** Which line she is calling. */
  line: 'care-team' | '911'
  /** The report the call follows, when there is one. */
  reportId?: string
  /** The daily check-in the call follows, when there is one. */
  checkInId?: string
}

/**
 * The one handler every urgent call button in the mother's app goes through: the
 * care-team and 911 buttons on the urgent screens (via UrgentScreen), the red banner
 * during a check, and the ER summary. The tel: link itself places the call; this only
 * records, through the store, that she tapped it, so her nurse sees it on her report
 * or check-in. A tap with nothing saved behind it (the banner mid-check, the 911 signs
 * screen) has nothing to attach to and records nothing.
 */
export function useUrgentCall(): (call: UrgentCall) => void {
  const store = useStore()
  return useCallback(
    (call: UrgentCall) => {
      // Never block the call itself; leave a findable trail instead.
      if (call.reportId) {
        store.recordCallTapped({ reportId: call.reportId }).catch((err: unknown) => {
          console.error(`mother.urgent-call: could not record the ${call.line} call tap on report "${call.reportId}"`, err)
        })
      }
      if (call.checkInId) {
        store.recordCheckInCallTapped({ checkInId: call.checkInId }).catch((err: unknown) => {
          console.error(`mother.urgent-call: could not record the ${call.line} call tap on check-in "${call.checkInId}"`, err)
        })
      }
    },
    [store],
  )
}
