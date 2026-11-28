import type { MouseEvent } from 'react'
import type { UrgentTakeoverProps } from '@/ui'
import { UrgentTakeover } from '@/ui'
import { useUrgentCall, type UrgentCall } from './urgentCall'

export interface UrgentScreenProps extends UrgentTakeoverProps {
  /** What the call button dials, for the single urgent-call handler. */
  call: UrgentCall
  /** Tests only: replaces the shared handler. */
  onCall?: (call: UrgentCall) => void
}

/**
 * The shared urgent takeover, with its call button routed through useUrgentCall.
 * UrgentTakeover has no click hook on the default branch yet, so the tap is caught on
 * the way down; swap this for its onAction prop once that lands.
 */
export function UrgentScreen({ call, onCall, ...takeover }: UrgentScreenProps) {
  const shared = useUrgentCall()
  const handle = onCall ?? shared
  const onClickCapture = (e: MouseEvent) => {
    if (e.target instanceof Element && e.target.closest('a[href^="tel:"]')) handle(call)
  }
  return (
    <div className="contents" onClickCapture={onClickCapture}>
      <UrgentTakeover {...takeover} />
    </div>
  )
}
