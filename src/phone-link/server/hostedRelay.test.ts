import { describe, expect, it } from 'vitest'
import type { HostedError, HostedInfo, HostedPoll, HostedRoom, RelayPushReply } from '../relayProtocol.js'
import { RELAY_MAX_PHOTO_CHARS, RELAY_MAX_ROOM_EVENTS, RELAY_ROOM_TTL_MS } from '../relayProtocol.js'
import { FakeUpstash } from './fakeUpstash.js'
import { PRESENCE_MS, createHostedRelay, storeFromEnv, type RelayHandler } from './hostedRelay.js'
import { createRedisRoomStore } from './redisRoomStore.js'
import { ROOM_HISTORY, createMemoryRoomStore, type RoomStore } from './roomStore.js'

const quiet = { info: () => {}, warn: () => {}, error: () => {} }

class Clock {
  t = Date.parse('2026-11-29T10:00:00Z')
  now = () => this.t
}

/** The same tests run against both stores: memory, and Redis through a fake Upstash REST API. */
const stores: Array<[string, (clock: Clock) => { store: RoomStore; upstash?: FakeUpstash }]> = [
  ['memory', (clock) => ({ store: createMemoryRoomStore({ now: clock.now }) })],
  [
    'redis',
    (clock) => {
      const upstash = new FakeUpstash(clock.now)
      return { store: createRedisRoomStore(upstash, { fetch: upstash.fetch, sleep: async () => {} }), upstash }
    },
  ],
]

function api(handle: RelayHandler) {
  const call = async <T>(method: string, query: string, body?: unknown) => {
    const res = await handle(new Request(`https://vela.test/api/relay${query}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }))
    return { status: res.status, body: (await res.json()) as T }
  }
  return {
    call,
    info: () => call<HostedInfo>('GET', ''),
    room: async () => (await call<HostedRoom>('POST', '?op=room')).body.room,
    poll: (room: string, client: string, role: 'phone' | 'laptop', since = -1) =>
      call<HostedPoll>('GET', `?room=${room}&client=${client}&role=${role}&since=${since}`),
    push: (room: string, client: string, baseRev: number, snapshot: object) =>
      call<RelayPushReply & HostedError>('POST', `?room=${room}`, { client, baseRev, snapshot }),
  }
}

const demo = (seededAt: string, reports: Array<{ id: string; [k: string]: unknown }> = []) => ({ seededAt, scene: null, reports })

describe.each(stores)('hosted relay, %s store', (_name, make) => {
  function setup() {
    const clock = new Clock()
    const { store, upstash } = make(clock)
    return { clock, upstash, relay: api(createHostedRelay(store, { now: clock.now, log: quiet })) }
  }

  it('says sharing is on, and makes rooms with unguessable codes', async () => {
    const { relay } = setup()
    expect((await relay.info()).body).toEqual({ relay: 'vela', shared: true })
    const a = await relay.room()
    const b = await relay.room()
    expect(a).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(a).not.toBe(b)
  })

  it('a new room has no demo; the laptop gives it one and a phone polling it gets it', async () => {
    const { relay } = setup()
    const room = await relay.room()
    expect((await relay.poll(room, 'laptop1', 'laptop')).body).toEqual({ rev: 0, phones: 0, snapshot: null })

    const pushed = await relay.push(room, 'laptop1', 0, demo('A'))
    expect(pushed.body).toEqual({ rev: 1, outcome: 'replaced' })
    expect((await relay.poll(room, 'phone1', 'phone')).body).toEqual({ rev: 1, phones: 1, snapshot: demo('A') })
    // Nothing newer: no snapshot sent.
    expect((await relay.poll(room, 'phone1', 'phone', 1)).body).toEqual({ rev: 1, phones: 1 })
  })

  it('merges a phone’s report into a laptop that moved on, and keeps the laptop’s reset', async () => {
    const { relay } = setup()
    const room = await relay.room()
    await relay.push(room, 'laptop', 0, demo('A'))
    // The laptop changes something while the phone sends a report from revision 1.
    await relay.push(room, 'laptop', 1, demo('A', [{ id: 'l1' }]))
    const merged = await relay.push(room, 'phone', 1, demo('A', [{ id: 'p1' }]))
    expect(merged.body.outcome).toBe('merged')
    expect(merged.body.snapshot).toEqual(demo('A', [{ id: 'l1' }, { id: 'p1' }]))

    // The laptop resets; a phone change made before the reset is dropped.
    const reset = await relay.push(room, 'laptop', 3, demo('B'))
    expect(reset.body.outcome).toBe('replaced')
    const late = await relay.push(room, 'phone', 3, demo('A', [{ id: 'l1' }, { id: 'p1' }, { id: 'p2' }]))
    expect(late.body).toMatchObject({ outcome: 'stale', snapshot: demo('B') })
  })

  it('counts a phone as connected for a while after its last poll', async () => {
    const { relay, clock } = setup()
    const room = await relay.room()
    await relay.poll(room, 'phone1', 'phone')
    clock.t += PRESENCE_MS - 1000
    expect((await relay.poll(room, 'laptop', 'laptop')).body.phones).toBe(1)
    clock.t += 2000
    expect((await relay.poll(room, 'laptop', 'laptop')).body.phones).toBe(0)
  })

  it('forgets a room a day after it was made', async () => {
    const { relay, clock, upstash } = setup()
    const room = await relay.room()
    await relay.push(room, 'laptop', 0, demo('A'))
    clock.t += RELAY_ROOM_TTL_MS - 1000
    expect((await relay.poll(room, 'laptop', 'laptop')).status).toBe(200)
    clock.t += 2000
    const gone = await relay.poll(room, 'laptop', 'laptop')
    expect(gone.status).toBe(404)
    expect((gone.body as unknown as HostedError).error).toBe('room-gone')
    expect((await relay.push(room, 'laptop', 1, demo('A', [{ id: 'x' }]))).status).toBe(404)
    if (upstash) expect(upstash.keys().filter((k) => k.includes(room) && !k.endsWith(':phones'))).toEqual([])
  })

  it('keeps only recent revisions', async () => {
    const { relay, upstash } = setup()
    const room = await relay.room()
    for (let i = 0; i < ROOM_HISTORY + 5; i++) await relay.push(room, 'laptop', i, demo('A', [{ id: `r${i}` }]))
    // A change from before the kept revisions cannot be merged: dropped.
    expect((await relay.push(room, 'phone', 2, demo('A', [{ id: 'late' }]))).body.outcome).toBe('stale')
    if (upstash) expect(upstash.ttl(`vela:room:${room}`)).toBeGreaterThan(0)
  })

  it('refuses a photo larger than the phone ever sends, and a room that took too many changes', async () => {
    const { relay } = setup()
    const room = await relay.room()
    const big = { dataUrl: `data:image/jpeg;base64,${'A'.repeat(RELAY_MAX_PHOTO_CHARS)}` }
    const refused = await relay.push(room, 'laptop', 0, demo('A', [{ id: 'r', measurement: { photo: big } }]))
    expect(refused.status).toBe(413)
    expect(refused.body.error).toBe('too-large')
    const fits = { dataUrl: `data:image/jpeg;base64,${'A'.repeat(RELAY_MAX_PHOTO_CHARS - 30)}` }
    expect((await relay.push(room, 'laptop', 0, demo('A', [{ id: 'r', measurement: { photo: fits } }]))).status).toBe(200)
  })

  it('answers bad requests plainly', async () => {
    const { relay } = setup()
    expect((await relay.poll('not-a-room', 'c', 'phone')).status).toBe(400)
    const room = await relay.room()
    expect((await relay.call<HostedError>('POST', `?room=${room}`, { client: 'c' })).body.error).toBe('bad-request')
    expect((await relay.poll(room, '', 'phone')).status).toBe(400)
    expect((await relay.poll('A'.repeat(22), 'c', 'laptop')).status).toBe(404)
  })
})

describe('hosted relay limits and setup', () => {
  it('a room is full after its changes cap', async () => {
    const store = createMemoryRoomStore()
    const relay = api(createHostedRelay(store, { log: quiet }))
    const room = await relay.room()
    // Fill the room through the store, as that many pushes would.
    for (let i = 0; i < RELAY_MAX_ROOM_EVENTS; i++) await store.commit(room, i, () => ({ write: JSON.stringify(demo('A', [{ id: `r${i}` }])), result: null }))
    const full = await relay.push(room, 'laptop', RELAY_MAX_ROOM_EVENTS, demo('A'))
    expect(full.status).toBe(429)
    expect(full.body.error).toBe('room-full')
  })

  it('with no store, says sharing is not set up', async () => {
    const relay = api(createHostedRelay(null, { log: quiet }))
    expect((await relay.info()).body).toEqual({ relay: 'vela', shared: false })
    const res = await relay.call<HostedError>('POST', '?op=room')
    expect(res.status).toBe(503)
    expect(res.body.error).toBe('not-set-up')
  })

  it('reads Redis from the marketplace variables; memory only when asked; nothing otherwise', () => {
    expect(storeFromEnv({ KV_REST_API_URL: 'https://x.upstash.io', KV_REST_API_TOKEN: 't' })?.kind).toBe('redis')
    expect(storeFromEnv({ UPSTASH_REDIS_REST_URL: 'https://x.upstash.io', UPSTASH_REDIS_REST_TOKEN: 't' })?.kind).toBe('redis')
    expect(storeFromEnv({ VELA_RELAY_STORE: 'memory' })?.kind).toBe('memory')
    const warn: string[] = []
    expect(storeFromEnv({ REDIS_URL: 'redis://x' }, { warn: (m: string) => warn.push(m) })).toBeNull()
    expect(warn[0]).toMatch(/KV_REST_API_URL/)
    expect(storeFromEnv({})).toBeNull()
  })

  it('a store that cannot be reached is a 502 with the reason, not a crash', async () => {
    const upstash = new FakeUpstash()
    const relay = api(createHostedRelay(createRedisRoomStore(upstash, { fetch: upstash.fetch }), { log: quiet }))
    upstash.down = true
    const res = await relay.call<HostedError>('POST', '?op=room')
    expect(res.status).toBe(502)
    expect(res.body).toMatchObject({ error: 'store-failed', message: expect.stringMatching(/could not reach the store/) })
  })

  it('two commits at once on Redis never write the same revision', async () => {
    const upstash = new FakeUpstash()
    const store = createRedisRoomStore(upstash, { fetch: upstash.fetch })
    const relay = api(createHostedRelay(store, { log: quiet }))
    const room = await relay.room()
    await relay.push(room, 'laptop', 0, demo('A'))
    const [a, b] = await Promise.all([
      relay.push(room, 'laptop', 1, demo('A', [{ id: 'l' }])),
      relay.push(room, 'phone', 1, demo('A', [{ id: 'p' }])),
    ])
    expect([a.body.rev, b.body.rev].sort()).toEqual([2, 3])
    const last = await relay.poll(room, 'x', 'laptop')
    expect(last.body.snapshot).toEqual({ seededAt: 'A', scene: null, reports: expect.arrayContaining([{ id: 'l' }, { id: 'p' }]) })
  })
})
