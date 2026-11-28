import type { UrgentTakeoverProps } from '@/ui'
import { UrgentTakeover } from '@/ui'
import { useUrgentCall, type UrgentCall } from './urgentCall'

export interface UrgentScreenProps extends Omit<UrgentTakeoverProps, 'onAction'> {
  /** What the call button dials, for the single urgent-call handler. */
  call: UrgentCall
  /** Tests only: replaces the shared handler. */
  onCall?: (call: UrgentCall) => void
}

/** The shared urgent takeover, with its call button routed through useUrgentCall. */
export function UrgentScreen({ call, onCall, ...takeover }: UrgentScreenProps) {
  const shared = useUrgentCall()
  const handle = onCall ?? shared
  return <UrgentTakeover {...takeover} onAction={() => handle(call)} />
}
