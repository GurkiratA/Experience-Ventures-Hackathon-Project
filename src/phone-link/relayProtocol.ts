import type { PushOutcome, RelaySnapshot } from './relayMerge.ts'

/**
 * What the browsers and the relay inside the dev server say to each other.
 * No imports beyond types: the dev server's config loads this file as well as the app.
 */
export const RELAY_PATHS = {
  /** Server-sent events: the relay's state when a browser joins, then every change and the phone count. */
  events: '/__phone-link/events',
  /** POST a browser's snapshot: `{ client, baseRev, snapshot }`. */
  push: '/__phone-link/push',
  /** The dev server's network addresses and the phone count, for the phone link panel. */
  info: '/__phone-link/info',
} as const

/** A phone opened the phone entry; everything else (the projector, a nurse tab) is the laptop. */
export type RelayRole = 'phone' | 'laptop'

export type RelayEvent = { type: 'state'; rev: number; snapshot: RelaySnapshot | null } | { type: 'peers'; phones: number }

export interface RelayPushReply {
  rev: number
  outcome: PushOutcome
  /** The relay's copy, when it differs from what was sent (merged, or the change was dropped). */
  snapshot?: RelaySnapshot | null
}

export interface RelayInfo {
  /** The dev server's addresses on the local network, such as `http://192.168.1.20:5173/`. */
  urls: string[]
  phones: number
  /** The relay's revision; 0 until the laptop has given it the demo. */
  rev: number
}
