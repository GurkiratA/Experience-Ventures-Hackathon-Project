import { RELAY_HISTORY } from '../relayMerge.js'
import { RELAY_ROOM_TTL_MS, type RelayRole } from '../relayProtocol.js'

/**
 * Where the hosted relay keeps its rooms (./hostedRelay.ts). Snapshots are kept as the JSON the
 * browsers sent. Two kinds: in memory (tests and local runs, one process) and Redis (online,
 * where every request may land on a different serverless instance; ./redisRoomStore.ts).
 *
 * A room lets in two keys: the laptop's, given when it was made, and the phone seat's, given to
 * the first phone that polls it. Anyone else is refused. A room nobody with a key has used for
 * `ttlMs` is forgotten.
 */
export interface RoomStore {
  readonly kind: 'memory' | 'redis'
  /** Makes an empty room (revision 0, no demo, seat free) for the laptop holding `laptopKey`. */
  create(room: string, laptopKey: string): Promise<void>
  /** Counts one more room made by `address` this hour; returns how many it made this hour. */
  countRoom(address: string): Promise<number>
  /**
   * One browser's look at a room: its revision, the phone seat, and the demo when it is newer
   * than `since`. A phone with no key takes a free seat, and gets its key; a phone whose key the
   * laptop let out does not. Null when there is no such room; `refused` for anyone else.
   */
  poll(room: string, look: RoomLook): Promise<RoomPoll | 'refused' | null>
  /**
   * Reads the room and lets `decide` choose what to write, with no other change in between, even
   * from another instance. `decide` gets the snapshot at `baseRev` too, while it is still kept.
   * Writing makes revision `rev + 1` and counts one event. Null when there is no such room;
   * `refused` unless `key` is the laptop's or the seat's.
   */
  commit<T>(room: string, key: string | null, baseRev: number, decide: (current: RoomState) => RoomDecision<T>): Promise<T | 'refused' | null>
  /** Frees the phone seat. Null when there is no such room; `refused` unless `key` is the laptop's. */
  freeSeat(room: string, key: string | null): Promise<true | 'refused' | null>
}

export interface RoomLook {
  key: string | null
  role: RelayRole
  since: number
  now: number
  /** The phone in the seat counts as connected this long after its last poll. */
  presenceMs: number
}

export interface RoomPoll {
  rev: number
  phones: number
  seated: boolean
  /** The seat's key, when this poll took the seat. */
  key?: string
  /** The demo's JSON (`null` before the laptop gave it one); only when `rev > since`. */
  snapshot?: string | null
}

export interface RoomState {
  rev: number
  snapshot: string | null
  /** The snapshot at the push's base revision, if it is still kept. */
  base?: string
  events: number
}

export interface RoomDecision<T> {
  /** A new snapshot to store as the next revision; leave out to change nothing. */
  write?: string
  result: T
}

export interface RoomStoreOptions {
  now?: () => number
  /** A room nobody used for this long is forgotten. */
  ttlMs?: number
}

/** Revisions kept per room, so a late change can be merged against the copy it started from. */
export const ROOM_HISTORY = RELAY_HISTORY

/** Rooms made by one address are counted over this long. */
export const ROOM_COUNT_MS = 60 * 60 * 1000

/** Who a key is in a room: the laptop, the phone in the seat, or nobody. */
export function whoHolds(key: string | null, laptop: string | null | undefined, seat: string | null | undefined): 'laptop' | 'phone' | null {
  if (!key) return null
  if (key === laptop) return 'laptop'
  if (key === seat) return 'phone'
  return null
}

/** How many phones count as connected: the seat's, if it polled within `presenceMs`. */
export function phonesSeen(seat: unknown, seenAt: number | undefined, look: RoomLook): number {
  return seat && seenAt !== undefined && seenAt > look.now - look.presenceMs ? 1 : 0
}

interface MemoryRoom {
  rev: number
  events: number
  snapshots: Map<number, string>
  expiresAt: number
  laptop: string
  seat?: string
  seenAt?: number
}

/** Rooms in this process's memory. Requests are handled one at a time between awaits, so a commit needs no lock. */
export function createMemoryRoomStore(options: RoomStoreOptions = {}): RoomStore {
  const now = options.now ?? Date.now
  const ttlMs = options.ttlMs ?? RELAY_ROOM_TTL_MS
  const rooms = new Map<string, MemoryRoom>()
  const made = new Map<string, { count: number; until: number }>()

  function live(room: string): MemoryRoom | null {
    const found = rooms.get(room)
    if (!found) return null
    if (found.expiresAt <= now()) {
      rooms.delete(room)
      return null
    }
    return found
  }

  return {
    kind: 'memory',
    async create(room, laptopKey) {
      rooms.set(room, { rev: 0, events: 0, snapshots: new Map(), expiresAt: now() + ttlMs, laptop: laptopKey })
    },
    async countRoom(address) {
      const counted = made.get(address)
      const next = counted && counted.until > now() ? { count: counted.count + 1, until: counted.until } : { count: 1, until: now() + ROOM_COUNT_MS }
      made.set(address, next)
      return next.count
    },
    async poll(room, look) {
      const found = live(room)
      if (!found) return null
      let who = whoHolds(look.key, found.laptop, found.seat)
      let key: string | undefined
      if (!look.key && look.role === 'phone' && !found.seat) {
        found.seat = key = randomCode(16)
        who = 'phone'
      }
      if (!who) return 'refused'
      if (who === 'phone') found.seenAt = look.now
      found.expiresAt = now() + ttlMs
      const out: RoomPoll = { rev: found.rev, phones: phonesSeen(found.seat, found.seenAt, look), seated: Boolean(found.seat) }
      if (key) out.key = key
      if (found.rev > look.since) out.snapshot = found.snapshots.get(found.rev) ?? null
      return out
    },
    async commit(room, key, baseRev, decide) {
      const found = live(room)
      if (!found) return null
      if (!whoHolds(key, found.laptop, found.seat)) return 'refused'
      const decision = decide({
        rev: found.rev,
        snapshot: found.snapshots.get(found.rev) ?? null,
        base: found.snapshots.get(baseRev),
        events: found.events,
      })
      if (decision.write !== undefined) {
        found.rev += 1
        found.events += 1
        found.snapshots.set(found.rev, decision.write)
        found.snapshots.delete(found.rev - ROOM_HISTORY)
        found.expiresAt = now() + ttlMs
      }
      return decision.result
    },
    async freeSeat(room, key) {
      const found = live(room)
      if (!found) return null
      if (whoHolds(key, found.laptop, found.seat) !== 'laptop') return 'refused'
      delete found.seat
      delete found.seenAt
      return true
    },
  }
}

/** `bytes` random bytes as base64url, with web crypto only (no Node imports: browser tests load this too). */
export function randomCode(bytes: number): string {
  const random = crypto.getRandomValues(new Uint8Array(bytes))
  return btoa(String.fromCharCode(...random)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
