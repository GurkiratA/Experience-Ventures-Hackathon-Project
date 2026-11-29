import { RELAY_ROOM_TTL_MS } from '../relayProtocol.js'
import { ROOM_COUNT_MS, ROOM_HISTORY, phonesSeen, randomCode, whoHolds, type RoomPoll, type RoomStore } from './roomStore.js'

/**
 * Rooms in Redis, over the Upstash REST API (what Vercel's marketplace Redis provides), with
 * plain `fetch`: no client library, nothing kept between requests. Per room:
 *
 * - `vela:room:<code>`: a hash with `rev`, `events`, `laptop` (the laptop's key), `seat` and `seen`
 *   (the phone seat's key, and when that phone last polled, ms) and `s:<rev>`, the snapshot JSON of
 *   the last ROOM_HISTORY revisions. Expires once nobody with a key has used it for a day.
 * - `vela:room:<code>:lock`: held for a commit, so two instances never write the same revision.
 * - `vela:made:<address>`: rooms one address made this hour.
 */
export interface RedisRest {
  url: string
  token: string
}

/** The environment variables a Vercel marketplace Redis (Upstash) sets, or Upstash's own names. */
export function redisRestFromEnv(env: Record<string, string | undefined>): RedisRest | null {
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN
  return url && token ? { url: url.replace(/\/$/, ''), token } : null
}

/** A lock outlives a stuck commit by this much at most. */
const LOCK_MS = 5_000
/** How long a commit waits for another instance's commit before giving up. */
const LOCK_WAIT_MS = 4_000
const LOCK_RETRY_MS = 40

type Command = Array<string | number>

export function createRedisRoomStore(
  rest: RedisRest,
  options: { fetch?: typeof fetch; sleep?: (ms: number) => Promise<void>; ttlMs?: number } = {},
): RoomStore {
  const doFetch = options.fetch ?? fetch
  const ttlMs = options.ttlMs ?? RELAY_ROOM_TTL_MS
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)))

  /** Runs commands in one round trip; throws on the first that failed. */
  async function run(commands: Command[]): Promise<unknown[]> {
    const res = await doFetch(`${rest.url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${rest.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(commands),
    }).catch((error: unknown) => error instanceof Error ? error : new Error(String(error)))
    if (res instanceof Error) throw new Error(`redis: could not reach the store: ${res.message}`)
    if (!res.ok) throw new Error(`redis: the store answered HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
    const replies = (await res.json()) as Array<{ result?: unknown; error?: string }>
    return replies.map((reply, i) => {
      if (reply.error) throw new Error(`redis: ${String(commands[i]?.[0])} failed: ${reply.error}`)
      return reply.result
    })
  }

  const keys = (room: string) => ({ room: `vela:room:${room}`, lock: `vela:room:${room}:lock` })

  /** The room's revision and keys; null when there is no such room. */
  async function door(key: string): Promise<{ rev: number; laptop: string | null; seat: string | null; seen: number | undefined } | null> {
    const [fields] = await run([['HMGET', key, 'rev', 'laptop', 'seat', 'seen']])
    const [rev, laptop, seat, seen] = (fields as Array<string | null> | null) ?? []
    if (rev === null || rev === undefined) return null
    return { rev: Number(rev), laptop: laptop ?? null, seat: seat ?? null, seen: seen ? Number(seen) : undefined }
  }

  async function lock(key: string): Promise<() => Promise<void>> {
    const token = randomCode(12)
    const until = Date.now() + LOCK_WAIT_MS
    for (;;) {
      const [got] = await run([['SET', key, token, 'NX', 'PX', LOCK_MS]])
      if (got === 'OK') break
      if (Date.now() > until) throw new Error(`redis: another change to this room held its lock for over ${LOCK_WAIT_MS} ms`)
      await sleep(LOCK_RETRY_MS)
    }
    return async () => {
      // Only our own lock: if it timed out, another commit may hold it now.
      const [held] = await run([['GET', key]])
      if (held === token) await run([['DEL', key]])
    }
  }

  return {
    kind: 'redis',

    async create(room, laptopKey) {
      const k = keys(room)
      await run([
        ['HSET', k.room, 'rev', 0, 'events', 0, 'laptop', laptopKey],
        ['PEXPIRE', k.room, ttlMs],
      ])
    },

    async countRoom(address) {
      const key = `vela:made:${address}`
      const [, count] = await run([
        ['SET', key, 0, 'NX', 'PX', ROOM_COUNT_MS],
        ['INCR', key],
      ])
      return Number(count)
    },

    async poll(room, look) {
      const k = keys(room)
      const found = await door(k.room)
      if (!found) return null
      let who = whoHolds(look.key, found.laptop, found.seat)
      let seat = found.seat
      let key: string | undefined
      if (!look.key && look.role === 'phone' && !seat) {
        const claim = randomCode(16)
        const [took] = await run([['HSETNX', k.room, 'seat', claim]])
        if (Number(took) !== 1) return 'refused'
        seat = key = claim
        who = 'phone'
      }
      if (!who) return 'refused'
      const commands: Command[] = []
      if (who === 'phone') commands.push(['HSET', k.room, 'seen', look.now])
      // In use: forgotten a day from now. Also gives an expiry back to a hash the HSET above remade.
      commands.push(['PEXPIRE', k.room, ttlMs])
      const wantsSnapshot = found.rev > look.since && found.rev > 0
      if (wantsSnapshot) commands.push(['HGET', k.room, `s:${found.rev}`])
      const replies = await run(commands)
      const out: RoomPoll = {
        rev: found.rev,
        phones: phonesSeen(seat, who === 'phone' ? look.now : found.seen, look),
        seated: Boolean(seat),
      }
      if (key) out.key = key
      if (found.rev > look.since) out.snapshot = wantsSnapshot ? ((replies[replies.length - 1] as string | null) ?? null) : null
      return out
    },

    async commit(room, key, baseRev, decide) {
      const k = keys(room)
      const unlock = await lock(k.lock)
      try {
        const [fields] = await run([['HMGET', k.room, 'rev', 'events', 'laptop', 'seat']])
        const [revText, eventsText, laptop, seat] = (fields as Array<string | null> | null) ?? []
        if (revText === null || revText === undefined) return null
        if (!whoHolds(key, laptop, seat)) return 'refused'
        const rev = Number(revText)
        const wanted: Command[] = [['HGET', k.room, `s:${rev}`]]
        if (baseRev !== rev) wanted.push(['HGET', k.room, `s:${baseRev}`])
        const [snapshot, base] = rev > 0 ? await run(wanted) : [null, null]
        const decision = decide({
          rev,
          snapshot: (snapshot as string | null) ?? null,
          ...(baseRev === rev ? {} : base ? { base: base as string } : {}),
          events: Number(eventsText) || 0,
        })
        if (decision.write !== undefined) {
          const next = rev + 1
          await run([
            ['HSET', k.room, 'rev', next, `s:${next}`, decision.write],
            ['HINCRBY', k.room, 'events', 1],
            ['HDEL', k.room, `s:${next - ROOM_HISTORY}`],
            // In use: forgotten a day from now. Also gives an expiry back to a hash the HSET remade.
            ['PEXPIRE', k.room, ttlMs],
          ])
        }
        return decision.result
      } finally {
        // A lock left behind expires by itself in LOCK_MS.
        await unlock().catch((error: unknown) => console.warn(`phone link: could not release the lock on room ${room.slice(0, 4)}…`, error))
      }
    },

    async freeSeat(room, key) {
      const k = keys(room)
      const found = await door(k.room)
      if (!found) return null
      if (whoHolds(key, found.laptop, found.seat) !== 'laptop') return 'refused'
      await run([['HDEL', k.room, 'seat', 'seen']])
      return true
    },
  }
}
