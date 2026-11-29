import { RELAY_HISTORY } from '../relayMerge.js'
import type { RelayRole } from '../relayProtocol.js'

/**
 * Where the hosted relay keeps its rooms (./hostedRelay.ts). Snapshots are kept as the JSON the
 * browsers sent. Two kinds: in memory (tests and local runs, one process) and Redis (online,
 * where every request may land on a different serverless instance; ./redisRoomStore.ts).
 */
export interface RoomStore {
  readonly kind: 'memory' | 'redis'
  /** Makes an empty room (revision 0, no demo) that is forgotten at `expiresAt` (ms since epoch). */
  create(room: string, expiresAt: number): Promise<void>
  /**
   * One browser's look at a room: its revision, phones seen lately, and the demo when it is newer
   * than `since`. A phone's look also counts it as seen at `now`. Null when there is no such room.
   */
  poll(room: string, look: RoomLook): Promise<RoomPoll | null>
  /**
   * Reads the room and lets `decide` choose what to write, with no other change in between, even
   * from another instance. `decide` gets the snapshot at `baseRev` too, while it is still kept.
   * Writing makes revision `rev + 1` and counts one event. Null when there is no such room.
   */
  commit<T>(room: string, baseRev: number, decide: (current: RoomState) => RoomDecision<T>): Promise<T | null>
}

export interface RoomLook {
  client: string
  role: RelayRole
  since: number
  now: number
  /** A phone seen within this long counts as connected. */
  presenceMs: number
}

export interface RoomPoll {
  rev: number
  phones: number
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

/** Revisions kept per room, so a late change can be merged against the copy it started from. */
export const ROOM_HISTORY = RELAY_HISTORY

interface MemoryRoom {
  rev: number
  events: number
  snapshots: Map<number, string>
  expiresAt: number
  phonesSeen: Map<string, number>
}

/** Rooms in this process's memory. Requests are handled one at a time between awaits, so a commit needs no lock. */
export function createMemoryRoomStore(options: { now?: () => number } = {}): RoomStore {
  const now = options.now ?? Date.now
  const rooms = new Map<string, MemoryRoom>()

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
    async create(room, expiresAt) {
      rooms.set(room, { rev: 0, events: 0, snapshots: new Map(), expiresAt, phonesSeen: new Map() })
    },
    async poll(room, look) {
      const found = live(room)
      if (!found) return null
      if (look.role === 'phone') found.phonesSeen.set(look.client, look.now)
      let phones = 0
      for (const at of found.phonesSeen.values()) if (at > look.now - look.presenceMs) phones++
      const out: RoomPoll = { rev: found.rev, phones }
      if (found.rev > look.since) out.snapshot = found.snapshots.get(found.rev) ?? null
      return out
    },
    async commit(room, baseRev, decide) {
      const found = live(room)
      if (!found) return null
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
      }
      return decision.result
    },
  }
}

/** `bytes` random bytes as base64url, with web crypto only (no Node imports: browser tests load this too). */
export function randomCode(bytes: number): string {
  const random = crypto.getRandomValues(new Uint8Array(bytes))
  return btoa(String.fromCharCode(...random)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
