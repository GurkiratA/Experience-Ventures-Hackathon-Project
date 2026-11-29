import { applyPush, type RelaySnapshot, type RelayState } from '../relayMerge.js'
import {
  RELAY_MAX_PHOTO_CHARS,
  RELAY_MAX_PUSH_CHARS,
  RELAY_MAX_ROOM_EVENTS,
  RELAY_MAX_ROOMS_PER_HOUR,
  ROOM_CODE_PATTERN,
  type HostedError,
  type HostedErrorCode,
  type HostedInfo,
  type HostedPoll,
  type HostedRoom,
  type RelayPushReply,
} from '../relayProtocol.js'
import { createRedisRoomStore, redisRestFromEnv } from './redisRoomStore.js'
import { createMemoryRoomStore, randomCode, type RoomStore } from './roomStore.js'

/**
 * The hosted relay (protocol in ../relayProtocol.ts): the dev server's relay for a copy put online,
 * as one web-standard handler, served by api/relay.ts on Vercel and by `npm run preview:hosted`
 * locally. The merge rules are the local relay's (../relayMerge.ts); what differs is that browsers
 * poll, and the state lives in a room store rather than in this process.
 */
export type RelayHandler = (request: Request) => Promise<Response>

/** The phone in the seat counts as connected this long after its last poll. Long, because a phone's page sleeps while its camera is open. */
export const PRESENCE_MS = 60_000

export interface HostedRelayOptions {
  now?: () => number
  log?: Pick<Console, 'info' | 'warn' | 'error'>
}

/** `store` null: nothing is shared (no Redis set up); the handler says so instead of pretending. */
export function createHostedRelay(store: RoomStore | null, options: HostedRelayOptions = {}): RelayHandler {
  const now = options.now ?? Date.now
  const log = options.log ?? console

  return async function handle(request) {
    const url = new URL(request.url)
    const op = url.searchParams.get('op')
    const room = url.searchParams.get('room')
    try {
      if (request.method === 'GET' && !room && !op) return json<HostedInfo>(200, { relay: 'vela', shared: store !== null })
      if (!store) {
        return fail(503, 'not-set-up', 'phone link: this copy has no shared store, so a phone cannot join the demo. Add a Redis store to the project (DEMO.md, "Putting it online") and deploy again.')
      }
      if (request.method === 'POST' && op === 'room') return await createRoom(store, request)
      if (!room || !ROOM_CODE_PATTERN.test(room)) return fail(400, 'bad-request', `phone link: "${room ?? ''}" is not a room code; scan the QR code on the laptop again.`)
      const given = url.searchParams.get('key')
      const key = given && ROOM_CODE_PATTERN.test(given) ? given : null
      if (request.method === 'GET') return await poll(store, room, key, url.searchParams)
      if (request.method === 'POST' && op === 'free') return await freeSeat(store, room, key)
      if (request.method === 'POST') return await push(store, room, key, request)
      return fail(404, 'not-found', `phone link: no ${request.method} ${url.pathname} here.`)
    } catch (error) {
      log.error(`phone link: the ${store?.kind ?? 'room'} store failed on ${request.method} ${url.pathname}${room ? ` (room ${room.slice(0, 4)}…)` : ''}`, error)
      return fail(502, 'store-failed', `phone link: the shared store did not answer: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  async function createRoom(store: RoomStore, request: Request): Promise<Response> {
    const made = await store.countRoom(await addressOf(request))
    if (made > RELAY_MAX_ROOMS_PER_HOUR) {
      log.warn(`phone link: refused a room to an address that made ${made - 1} this hour`)
      return fail(429, 'too-many-rooms', `phone link: this network made ${RELAY_MAX_ROOMS_PER_HOUR} demo rooms in the last hour; try again within the hour.`)
    }
    const room = randomCode(16)
    const key = randomCode(16)
    await store.create(room, key)
    log.info(`phone link: started room ${room.slice(0, 4)}… (${store.kind} store)`)
    return json<HostedRoom>(201, { room, key })
  }

  async function poll(store: RoomStore, room: string, key: string | null, params: URLSearchParams): Promise<Response> {
    const since = Number(params.get('since') ?? -1)
    const role = params.get('role') === 'phone' ? 'phone' : 'laptop'
    const found = await store.poll(room, { key, role, since: Number.isFinite(since) ? since : -1, now: now(), presenceMs: PRESENCE_MS })
    if (!found) return roomGone()
    if (found === 'refused') return seatTaken()
    if (found.key) log.info(`phone link: a phone took the seat in room ${room.slice(0, 4)}…`)
    const reply: HostedPoll = { rev: found.rev, phones: found.phones, seated: found.seated }
    if (found.key) reply.key = found.key
    if (found.snapshot !== undefined) reply.snapshot = found.snapshot === null ? null : (JSON.parse(found.snapshot) as RelaySnapshot)
    return json(200, reply)
  }

  async function freeSeat(store: RoomStore, room: string, key: string | null): Promise<Response> {
    const freed = await store.freeSeat(room, key)
    if (!freed) return roomGone()
    if (freed === 'refused') return fail(403, 'seat-taken', 'phone link: only the laptop that made this demo room can let another phone in.')
    log.info(`phone link: the laptop freed the phone seat in room ${room.slice(0, 4)}…`)
    return json(200, { seated: false })
  }

  async function push(store: RoomStore, room: string, key: string | null, request: Request): Promise<Response> {
    const text = await request.text()
    if (text.length > RELAY_MAX_PUSH_CHARS) {
      return fail(413, 'too-large', `phone link: a change of ${text.length} characters is over the ${RELAY_MAX_PUSH_CHARS} limit; it stays on this device.`)
    }
    let body: { client?: unknown; baseRev?: unknown; snapshot?: unknown }
    try {
      body = JSON.parse(text) as typeof body
    } catch (error) {
      return fail(400, 'bad-request', `phone link: could not read a change: ${error instanceof Error ? error.message : String(error)}`)
    }
    const { baseRev, snapshot } = body
    if (typeof baseRev !== 'number' || typeof snapshot !== 'object' || snapshot === null || Array.isArray(snapshot)) {
      return fail(400, 'bad-request', 'phone link: a change needs baseRev and snapshot.')
    }
    const photo = largestPhoto(snapshot)
    if (photo > RELAY_MAX_PHOTO_CHARS) {
      return fail(413, 'too-large', `phone link: a photo of ${photo} characters is over the ${RELAY_MAX_PHOTO_CHARS} limit; it stays on this device.`)
    }

    const pushed = snapshot as RelaySnapshot
    let reset = false
    const result = await store.commit<RelayPushReply | 'full'>(room, key, baseRev, (current) => {
      if (current.events >= RELAY_MAX_ROOM_EVENTS) return { result: 'full' }
      const state: RelayState = {
        rev: current.rev,
        snapshot: current.snapshot === null ? null : (JSON.parse(current.snapshot) as RelaySnapshot),
        history: current.base === undefined ? [] : [{ rev: baseRev, snapshot: JSON.parse(current.base) as RelaySnapshot }],
      }
      const applied = applyPush(state, { baseRev, snapshot: pushed })
      const changed = applied.state.rev !== current.rev
      reset = changed && isReset(state.snapshot, pushed)
      const reply: RelayPushReply = {
        rev: applied.state.rev,
        outcome: applied.outcome,
        // The sender already has what it sent; it needs the relay's copy only when that differs.
        ...(applied.outcome === 'replaced' || applied.outcome === 'restarted' ? {} : { snapshot: applied.state.snapshot }),
      }
      return changed ? { write: JSON.stringify(applied.state.snapshot), result: reply } : { result: reply }
    })
    if (result === null) return roomGone()
    if (result === 'refused') return seatTaken()
    // A reset starts the demo over: another phone may take the seat (the laptop's key alone frees it).
    if (reset && (await store.freeSeat(room, key)) === true) log.info(`phone link: a reset freed the phone seat in room ${room.slice(0, 4)}…`)
    if (result === 'full') {
      return fail(429, 'room-full', `phone link: this demo room took its ${RELAY_MAX_ROOM_EVENTS} changes; the laptop starts a new room, so scan its QR code again.`)
    }
    if (result.outcome === 'stale') log.info('phone link: dropped a change made before the demo was reset or a beat was loaded')
    return json(200, result)
  }
}

/** The hosted relay for this environment: Redis when its variables are set; otherwise `VELA_RELAY_STORE=memory` (local runs only) or nothing shared. */
export function hostedRelayFromEnv(env: Record<string, string | undefined>, options: HostedRelayOptions = {}): RelayHandler {
  return createHostedRelay(storeFromEnv(env, options.log ?? console), options)
}

export function storeFromEnv(env: Record<string, string | undefined>, log: Pick<Console, 'warn'> = console): RoomStore | null {
  const rest = redisRestFromEnv(env)
  if (rest) return createRedisRoomStore(rest)
  if (env.VELA_RELAY_STORE === 'memory') return createMemoryRoomStore()
  if (env.REDIS_URL || env.KV_URL) {
    log.warn('phone link: REDIS_URL is set but not KV_REST_API_URL and KV_REST_API_TOKEN; this relay speaks the Upstash REST API, so phones cannot join. Add an Upstash Redis store (DEMO.md, "Putting it online").')
  }
  return null
}

function seatTaken(): Response {
  return fail(403, 'seat-taken', 'phone link: another phone is already in this demo; the presenter can let another phone in from the laptop’s Phone panel.')
}

/** A reset (not a beat): new seed data and no scene loaded. */
function isReset(before: RelaySnapshot | null, after: RelaySnapshot): boolean {
  return before !== null && !after.scene && after.seededAt !== before.seededAt
}

/** Who made a room, for the hourly cap: a hash of the address Vercel saw, never the address itself. */
async function addressOf(request: Request): Promise<string> {
  const address = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`vela-room-cap|${address}`))
  return btoa(String.fromCharCode(...new Uint8Array(digest).slice(0, 12)))
}

function roomGone(): Response {
  return fail(404, 'room-gone', 'phone link: this demo room has expired or never existed; the laptop starts a new one, so scan its QR code again.')
}

/** The longest image data URL anywhere in a snapshot. */
function largestPhoto(value: unknown): number {
  if (typeof value === 'string') return value.startsWith('data:') ? value.length : 0
  if (typeof value !== 'object' || value === null) return 0
  let largest = 0
  for (const v of Array.isArray(value) ? value : Object.values(value)) largest = Math.max(largest, largestPhoto(v))
  return largest
}

function json<T>(status: number, body: T): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}

function fail(status: number, error: HostedErrorCode, message: string): Response {
  return json<HostedError>(status, { error, message })
}
