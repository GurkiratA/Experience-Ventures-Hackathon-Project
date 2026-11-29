import { Wifi, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { PhoneLink } from './relayClient'
import { phoneLinkStrings as t } from './strings'
import { usePhoneLinkStatus } from './usePhoneLink'

/** "Connected" shows this long after it joins, then gets out of her way. */
export const CONNECTED_NOTE_MS = 2500

/**
 * One line on the phone entry saying whether it is joined to the laptop's demo. While it is not,
 * a strip above her screen says "Not connected to the demo" (or, online, that another phone is
 * already in the demo), so the presenter knows a report will
 * not reach the projector (the check itself still works on the phone); it takes its own space so
 * it never covers Back, 911 or a button. After it joins, a small "Connected" note shows briefly
 * over the top edge, between Back and 911.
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

  if (!joined) {
    return (
      <p
        role="status"
        className="flex items-center justify-center gap-2 bg-sheet px-4 pt-[max(6px,env(safe-area-inset-top))] pb-1.5 font-body text-small font-semibold text-on-sheet"
      >
        <WifiOff aria-hidden="true" size={16} />
        {status.connection === 'refused' ? t.phone.refused : t.phone.notConnected}
      </p>
    )
  }
  if (quiet) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center pt-[max(6px,env(safe-area-inset-top))]">
      <p role="status" className="flex items-center gap-1.5 rounded-full bg-sage px-3 py-1 font-body text-tiny font-semibold text-on-accent shadow-soft">
        <Wifi aria-hidden="true" size={14} />
        {t.phone.connected}
      </p>
    </div>
  )
}
