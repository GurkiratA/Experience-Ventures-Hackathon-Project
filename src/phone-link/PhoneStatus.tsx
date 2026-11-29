import { Wifi, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cx } from '@/ui'
import type { PhoneLink } from './relayClient'
import { phoneLinkStrings as t } from './strings'
import { usePhoneLinkStatus } from './usePhoneLink'

/** "Connected" shows this long after it joins, then gets out of her way. */
export const CONNECTED_NOTE_MS = 2500

/**
 * One quiet line on the phone entry, over the top edge of her screen. While the phone is not
 * joined to the laptop's demo it stays: "Not connected to the demo", so the presenter knows a
 * report will not reach the projector (the check itself still works on the phone).
 */
export function PhoneStatus({ link }: { link: PhoneLink }) {
  const status = usePhoneLinkStatus(link)
  const joined = status.connection === 'connected' && status.hasDemo
  // After it joins, "Connected" shows briefly; a later drop shows the warning, and a rejoin the note again.
  const [quiet, setQuiet] = useState(false)

  useEffect(() => {
    if (!joined) return
    const timer = setTimeout(() => setQuiet(true), CONNECTED_NOTE_MS)
    return () => {
      clearTimeout(timer)
      setQuiet(false)
    }
  }, [joined])

  if (joined && quiet) return null
  const Icon = joined ? Wifi : WifiOff
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center pt-[max(6px,env(safe-area-inset-top))]">
      <p
        role="status"
        className={cx(
          'flex items-center gap-1.5 rounded-full px-3 py-1 text-tiny font-semibold shadow-soft',
          joined ? 'bg-sage text-on-accent' : 'bg-sheet text-on-sheet',
        )}
      >
        <Icon aria-hidden="true" size={14} />
        {joined ? t.phone.connected : t.phone.notConnected}
      </p>
    </div>
  )
}
