import type { PushOutcome, RelaySnapshot } from './relayMerge.ts'

/**
 * What the browsers and the relays (inside the dev server, or the hosted one) say to each other.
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

export type RelayEvent =
  | { type: 'state'; rev: number; snapshot: RelaySnapshot | null }
  /** `seated`: on the hosted relay, a phone holds the room's one phone seat (it may not have polled lately). */
  | { type: 'peers'; phones: number; seated?: boolean }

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

/**
 * The hosted relay: the same demo sharing for a copy put online (`vite build --mode hosted`, see
 * api/relay.ts). Serverless instances share nothing in memory, so browsers poll instead of holding
 * a stream, and each demo is a room in a store, named by an unguessable code the laptop gets and
 * the QR code carries.
 *
 * The code is shown on the projector, so it is not enough to use a room. The laptop that made the
 * room holds its laptop key; a room takes one phone, and the first phone to poll it gets the seat
 * and its own key. Every other request is refused (403 `seat-taken`) and sees nothing.
 *
 * - `GET  /api/relay`: `HostedInfo`.
 * - `POST /api/relay?op=room`: a new room, `HostedRoom` (201); 429 `too-many-rooms` past the hourly
 *   cap for one address; 503 `not-set-up` without a store.
 * - `GET  /api/relay?room=&key=&role=&since=`: `HostedPoll`; 404 `room-gone` once it expired.
 *   A phone (`role=phone`) that sends no key takes the seat when it is free.
 *   The seat is freed only by the laptop (`op=free`); the phone that held it is then refused.
 * - `POST /api/relay?room=&key=` with `{ client, baseRev, snapshot }`: `RelayPushReply`, as the local relay.
 * - `POST /api/relay?room=&key=&op=free`: the laptop frees the phone seat ("Let another phone in").
 */
export const HOSTED_RELAY_PATH = '/api/relay'

/** A room code: 16 random bytes, base64url. */
export const ROOM_CODE_PATTERN = /^[A-Za-z0-9_-]{22}$/

/** The largest photo the relay keeps: the same cap the phone shrinks to (PHOTO_MAX_CHARS in src/scan/scanPhoto.ts). */
export const RELAY_MAX_PHOTO_CHARS = 100_000
/** The largest change it takes. Under Vercel's 4.5 MB request limit; 12 kept photos and the demo fit easily. */
export const RELAY_MAX_PUSH_CHARS = 4_000_000
/** Changes one room takes before it is full. A demo run makes about a hundred. */
export const RELAY_MAX_ROOM_EVENTS = 5_000
/** A room is forgotten once nobody has used it for this long. */
export const RELAY_ROOM_TTL_MS = 24 * 60 * 60 * 1000
/** Rooms one address may make in an hour. The laptop keeps its room, so it makes one per demo. */
export const RELAY_MAX_ROOMS_PER_HOUR = 30

export interface HostedInfo {
  relay: 'vela'
  /** A store is set up, so browsers can share a demo. */
  shared: boolean
}

export interface HostedRoom {
  room: string
  /** The laptop's key to the room: never in the QR code. */
  key: string
}

export interface HostedPoll {
  rev: number
  /** 1 when the phone in the seat polled lately, else 0. */
  phones: number
  /** A phone holds the seat. */
  seated: boolean
  /** The seat's key, to the phone that just took the seat. */
  key?: string
  /** The room's demo; present only when `rev` is newer than the poll's `since`. */
  snapshot?: RelaySnapshot | null
}

export type HostedErrorCode =
  | 'not-set-up'
  | 'room-gone'
  | 'room-full'
  | 'seat-taken'
  | 'too-many-rooms'
  | 'too-large'
  | 'bad-request'
  | 'store-failed'
  | 'not-found'

export interface HostedError {
  error: HostedErrorCode
  /** Says what went wrong and what to do, for the console and the function's logs. */
  message: string
}
