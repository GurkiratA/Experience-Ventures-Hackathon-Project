import { ROOM_HISTORY, randomCode, type RoomPoll, type RoomStore } from './roomStore.js'

/**
 * Rooms in Redis, over the Upstash REST API (what Vercel's marketplace Redis provides), with
 * plain `fetch`: no client library, nothing kept between requests. Per room:
 *
 * - `vela:room:<code>`: a hash with `rev`, `events`, `exp` (when it is forgotten, ms) and `s:<rev>`,
 *   the snapshot JSON of the last ROOM_HISTORY revisions. Expires a day after the laptop made it.
 * - `vela:room:<code>:phones`: a hash of phone client ids to when each last polled.
 * - `vela:room:<code>:lock`: held for a commit, so two instances never write the same revision.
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
/** Phones' last-seen times are forgotten after this long without a poll. */
const PHONES_TTL_S = 300

type Command = Array<string | number>

export function createRedisRoomStore(rest: RedisRest, options: { fetch?: typeof fetch; sleep?: (ms: number) => Promise<void> } = {}): RoomStore {
  const doFetch = options.fetch ?? fetch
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

  const keys = (room: string) => ({ room: `vela:room:${room}`, phones: `vela:room:${room}:phones`, lock: `vela:room:${room}:lock` })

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

    async create(room, expiresAt) {
      const k = keys(room)
      await run([
        ['HSET', k.room, 'rev', 0, 'events', 0, 'exp', expiresAt],
        ['PEXPIREAT', k.room, expiresAt],
      ])
    },

    async poll(room, look) {
      const k = keys(room)
      const commands: Command[] = [['HGET', k.room, 'rev']]
      if (look.role === 'phone') commands.push(['HSET', k.phones, look.client, look.now], ['EXPIRE', k.phones, PHONES_TTL_S])
      commands.push(['HGETALL', k.phones])
      const replies = await run(commands)
      const revText = replies[0]
      if (revText === null || revText === undefined) return null
      const rev = Number(revText)
      const seen = (replies[replies.length - 1] as string[] | null) ?? []
      let phones = 0
      for (let i = 1; i < seen.length; i += 2) if (Number(seen[i]) > look.now - look.presenceMs) phones++
      const out: RoomPoll = { rev, phones }
      if (rev > look.since) {
        const [snapshot] = rev > 0 ? await run([['HGET', k.room, `s:${rev}`]]) : [null]
        out.snapshot = (snapshot as string | null) ?? null
      }
      return out
    },

    async commit(room, baseRev, decide) {
      const k = keys(room)
      const unlock = await lock(k.lock)
      try {
        const [revText, eventsText, expText] = await run([
          ['HGET', k.room, 'rev'],
          ['HGET', k.room, 'events'],
          ['HGET', k.room, 'exp'],
        ])
        if (revText === null || revText === undefined) return null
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
            // If the room expired after the read, HSET made a new hash with no expiry: give it back its end.
            ['PEXPIREAT', k.room, Number(expText) || Date.now()],
          ])
        }
        return decision.result
      } finally {
        // A lock left behind expires by itself in LOCK_MS.
        await unlock().catch((error: unknown) => console.warn(`phone link: could not release the lock on room ${room}`, error))
      }
    },
  }
}
