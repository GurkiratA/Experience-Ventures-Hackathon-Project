import { useEffect, useState, useSyncExternalStore } from 'react'
import type { PhoneLink, PhoneLinkStatus } from './relayClient'
import { RELAY_PATHS, type RelayInfo } from './relayProtocol'

const OFF: PhoneLinkStatus = { connection: 'offline', phones: 0, seated: false, hasDemo: false, room: null }
const noop = () => () => {}

/** The link's live status; offline with no phones when there is no link. */
export function usePhoneLinkStatus(link: PhoneLink | null): PhoneLinkStatus {
  return useSyncExternalStore(link ? link.subscribe : noop, link ? link.getStatus : () => OFF)
}

/** How often the panel re-reads the laptop's addresses, so joining a hotspot shows the new one. */
const INFO_EVERY_MS = 5000

/** The dev server's network addresses, re-read while the panel is open; null until the first answer. */
export function useRelayInfo(enabled: boolean): { info: RelayInfo | null; failed: boolean } {
  const [info, setInfo] = useState<RelayInfo | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!enabled) return
    let live = true
    async function read() {
      try {
        const res = await fetch(RELAY_PATHS.info, { cache: 'no-store' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const next = (await res.json()) as RelayInfo
        if (live) {
          setInfo(next)
          setFailed(false)
        }
      } catch (error) {
        console.warn('phone link: could not read the laptop’s network addresses from the dev server', error)
        if (live) setFailed(true)
      }
    }
    void read()
    const timer = setInterval(() => void read(), INFO_EVERY_MS)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [enabled])
  return { info, failed }
}
