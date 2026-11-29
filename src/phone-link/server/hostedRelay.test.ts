import { describe, expect, it } from 'vitest'
import type { HostedError, HostedInfo, HostedPoll, HostedRoom, RelayPushReply } from '../relayProtocol.js'
import { RELAY_MAX_PHOTO_CHARS, RELAY_MAX_ROOM_EVENTS, RELAY_MAX_ROOMS_PER_HOUR, RELAY_ROOM_TTL_MS } from '../relayProtocol.js'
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

/** A browser's way into a room: its role, and its key once it has one (the laptop's, or the seat's). */
interface Pass {
  room: string
  role: 'phone' | 'laptop'
  key?: string
}

function api(handle: RelayHandler) {
  const call = async <T>(method: string, query: string, body?: unknown, headers?: Record<string, string>) => {
    const res = await handle(
      new Request(`https://vela.test/api/relay${query}`, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }),
    )
    return { status: res.status, body: (await res.json()) as T }
  }
  const keyOf = (pass: Pass) => (pass.key ? `&key=${pass.key}` : '')
  return {
    call,
    info: () => call<HostedInfo>('GET', ''),
    /** A new room, and the laptop's pass to it. */
    room: async (): Promise<Pass> => {
      const made = (await call<HostedRoom>('POST', '?op=room')).body
      return { room: made.room, role: 'laptop', key: made.key }
    },
    phone: (room: string): Pass => ({ room, role: 'phone' }),
    /** Polls; a phone that is given the seat keeps its key in its pass, as the browser does. */
    poll: async (pass: Pass, since = -1) => {
      const res = await call<HostedPoll & HostedError>('GET', `?room=${pass.room}&role=${pass.role}&since=${since}${keyOf(pass)}`)
      if (res.body.key) pass.key = res.body.key
      return res
    },
    push: (pass: Pass, baseRev: number, snapshot: object) =>
      call<RelayPushReply & HostedError>('POST', `?room=${pass.room}${keyOf(pass)}`, { client: pass.role, baseRev, snapshot }),
    free: (pass: Pass) => call<HostedError>('POST', `?room=${pass.room}&op=free${keyOf(pass)}`),
  }
}

const demo = (seededAt: string, reports: Array<{ id: string; [k: string]: unknown }> = []) => ({ seededAt, scene: null, reports })

describe.each(stores)('hosted relay, %s store', (_name, make) => {
  function setup() {
    const clock = new Clock()
    const { store, upstash } = make(clock)
    return { clock, upstash, relay: api(createHostedRelay(store, { now: clock.now, log: quiet })) }
  }

  it('says sharing is on, and makes rooms with unguessable codes and keys', async () => {
    const { relay } = setup()
    expect((await relay.info()).body).toEqual({ relay: 'vela', shared: true })
    const a = await relay.room()
    const b = await relay.room()
    expect(a.room).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(a.key).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(a.room).not.toBe(b.room)
    expect(a.key).not.toBe(a.room)
  })

  it('a new room has no demo; the laptop gives it one and a phone polling it gets it', async () => {
    const { relay } = setup()
    const laptop = await relay.room()
    expect((await relay.poll(laptop)).body).toEqual({ rev: 0, phones: 0, seated: false, snapshot: null })

    const pushed = await relay.push(laptop, 0, demo('A'))
    expect(pushed.body).toEqual({ rev: 1, outcome: 'replaced' })
    const phone = relay.phone(laptop.room)
    expect((await relay.poll(phone)).body).toEqual({ rev: 1, phones: 1, seated: true, key: phone.key, snapshot: demo('A') })
    expect(phone.key).toMatch(/^[A-Za-z0-9_-]{22}$/)
    // Nothing newer: no snapshot sent.
    expect((await relay.poll(phone, 1)).body).toEqual({ rev: 1, phones: 1, seated: true })
  })

  it('merges a phone’s report into a laptop that moved on, and keeps the laptop’s reset', async () => {
    const { relay } = setup()
    const laptop = await relay.room()
    const phone = relay.phone(laptop.room)
    await relay.push(laptop, 0, demo('A'))
    await relay.poll(phone)
    // The laptop changes something while the phone sends a report from revision 1.
    await relay.push(laptop, 1, demo('A', [{ id: 'l1' }]))
    const merged = await relay.push(phone, 1, demo('A', [{ id: 'p1' }]))
    expect(merged.body.outcome).toBe('merged')
    expect(merged.body.snapshot).toEqual(demo('A', [{ id: 'l1' }, { id: 'p1' }]))

    // The laptop resets; a phone change made before the reset is dropped.
    const reset = await relay.push(laptop, 3, demo('B'))
    expect(reset.body.outcome).toBe('replaced')
    await relay.poll(phone)
    const late = await relay.push(phone, 3, demo('A', [{ id: 'l1' }, { id: 'p1' }, { id: 'p2' }]))
    expect(late.body).toMatchObject({ outcome: 'stale', snapshot: demo('B') })
  })

  it('takes one phone: any other is refused, and can neither read the demo nor change it', async () => {
    const { relay } = setup()
    const laptop = await relay.room()
    await relay.push(laptop, 0, demo('A', [{ id: 'photo', dataUrl: 'data:image/jpeg;base64,AAAA' }]))
    const presenter = relay.phone(laptop.room)
    await relay.poll(presenter)

    const stranger = relay.phone(laptop.room)
    const looked = await relay.poll(stranger)
    expect(looked.status).toBe(403)
    expect(looked.body).toEqual({ error: 'seat-taken', message: expect.stringMatching(/another phone is already in this demo/) })
    expect(stranger.key).toBeUndefined()
    const wrote = await relay.push(stranger, 1, demo('A', [{ id: 'spam' }]))
    expect(wrote.status).toBe(403)
    // Claiming to be the laptop, or guessing a key, does not help either.
    expect((await relay.poll({ room: laptop.room, role: 'laptop' })).status).toBe(403)
    expect((await relay.push({ room: laptop.room, role: 'laptop', key: 'A'.repeat(22) }, 1, demo('A'))).status).toBe(403)
    expect((await relay.free(stranger)).status).toBe(403)

    // The presenter's phone keeps its seat across a reload (its key), and nothing of the stranger's got in.
    const reloaded = { ...presenter }
    expect((await relay.poll(reloaded)).body).toMatchObject({ rev: 1, phones: 1, seated: true, snapshot: demo('A', [{ id: 'photo', dataUrl: 'data:image/jpeg;base64,AAAA' }]) })
  })

  it('only the laptop lets another phone in: the phone that held the seat is then out, and a fresh scan gets in', async () => {
    const { relay } = setup()
    const laptop = await relay.room()
    await relay.push(laptop, 0, demo('A'))
    const first = relay.phone(laptop.room)
    await relay.poll(first)

    expect((await relay.free(laptop)).status).toBe(200)
    expect((await relay.poll(laptop)).body).toMatchObject({ phones: 0, seated: false })
    // The old phone, still open, polls first with its old key: it does not take the free seat back.
    expect((await relay.poll(first)).status).toBe(403)
    expect((await relay.push(first, 1, demo('A', [{ id: 'late' }]))).status).toBe(403)
    const second = relay.phone(laptop.room)
    expect((await relay.poll(second)).status).toBe(200)
    expect((await relay.poll(first)).status).toBe(403)
    // Scanning again (no key) while the seat is held is refused too.
    expect((await relay.poll(relay.phone(laptop.room))).status).toBe(403)
  })

  it('a reset or a beat on the laptop keeps the phone in its seat', async () => {
    const { relay } = setup()
    const laptop = await relay.room()
    await relay.push(laptop, 0, demo('A'))
    const phone = relay.phone(laptop.room)
    await relay.poll(phone)
    await relay.push(laptop, 1, { seededAt: 'B', scene: { id: 'beat-2', loadedAt: 'x' }, reports: [] })
    await relay.push(laptop, 2, demo('C'))
    expect((await relay.poll(phone)).body).toMatchObject({ rev: 3, seated: true, snapshot: demo('C') })
    expect((await relay.poll(relay.phone(laptop.room))).status).toBe(403)
  })

  it('counts the seated phone as connected for a while after its last poll', async () => {
    const { relay, clock } = setup()
    const laptop = await relay.room()
    await relay.poll(relay.phone(laptop.room))
    clock.t += PRESENCE_MS - 1000
    expect((await relay.poll(laptop)).body).toMatchObject({ phones: 1, seated: true })
    clock.t += 2000
    expect((await relay.poll(laptop)).body).toMatchObject({ phones: 0, seated: true })
  })

  it('keeps a room in use; forgets one nobody used for a day', async () => {
    const { relay, clock, upstash } = setup()
    const laptop = await relay.room()
    await relay.push(laptop, 0, demo('A'))
    // Used every so often for two days: still there.
    for (let i = 0; i < 4; i++) {
      clock.t += RELAY_ROOM_TTL_MS / 2
      expect((await relay.poll(laptop)).status).toBe(200)
    }
    clock.t += RELAY_ROOM_TTL_MS - 1000
    expect((await relay.push(laptop, 1, demo('A', [{ id: 'x' }]))).status).toBe(200)
    clock.t += RELAY_ROOM_TTL_MS + 1
    const gone = await relay.poll(laptop)
    expect(gone.status).toBe(404)
    expect((gone.body as unknown as HostedError).error).toBe('room-gone')
    expect((await relay.push(laptop, 2, demo('A', [{ id: 'y' }]))).status).toBe(404)
    if (upstash) expect(upstash.keys().filter((k) => k.includes(laptop.room))).toEqual([])
  })

  it('keeps only recent revisions', async () => {
    const { relay, upstash } = setup()
    const laptop = await relay.room()
    const phone = relay.phone(laptop.room)
    await relay.poll(phone)
    for (let i = 0; i < ROOM_HISTORY + 5; i++) await relay.push(laptop, i, demo('A', [{ id: `r${i}` }]))
    // A change from before the kept revisions cannot be merged: dropped.
    expect((await relay.push(phone, 2, demo('A', [{ id: 'late' }]))).body.outcome).toBe('stale')
    if (upstash) expect(upstash.ttl(`vela:room:${laptop.room}`)).toBeGreaterThan(0)
  })

  it('refuses a photo larger than the phone ever sends', async () => {
    const { relay } = setup()
    const laptop = await relay.room()
    const big = { dataUrl: `data:image/jpeg;base64,${'A'.repeat(RELAY_MAX_PHOTO_CHARS)}` }
    const refused = await relay.push(laptop, 0, demo('A', [{ id: 'r', measurement: { photo: big } }]))
    expect(refused.status).toBe(413)
    expect(refused.body.error).toBe('too-large')
    const fits = { dataUrl: `data:image/jpeg;base64,${'A'.repeat(RELAY_MAX_PHOTO_CHARS - 30)}` }
    expect((await relay.push(laptop, 0, demo('A', [{ id: 'r', measurement: { photo: fits } }]))).status).toBe(200)
  })

  it('makes only so many rooms an hour for one address', async () => {
    const { relay, clock } = setup()
    const from = (address: string) => relay.call<HostedRoom & HostedError>('POST', '?op=room', undefined, { 'x-forwarded-for': `${address}, 10.0.0.1` })
    for (let i = 0; i < RELAY_MAX_ROOMS_PER_HOUR; i++) expect((await from('203.0.113.7')).status).toBe(201)
    const refused = await from('203.0.113.7')
    expect(refused.status).toBe(429)
    expect(refused.body.error).toBe('too-many-rooms')
    expect((await from('198.51.100.2')).status).toBe(201)
    clock.t += 60 * 60 * 1000 + 1
    expect((await from('203.0.113.7')).status).toBe(201)
  })

  it('answers bad requests plainly', async () => {
    const { relay } = setup()
    expect((await relay.poll(relay.phone('not-a-room'))).status).toBe(400)
    const laptop = await relay.room()
    expect((await relay.call<HostedError>('POST', `?room=${laptop.room}&key=${laptop.key}`, { client: 'c' })).body.error).toBe('bad-request')
    expect((await relay.poll({ room: 'A'.repeat(22), role: 'laptop', key: laptop.key })).status).toBe(404)
  })
})

describe('hosted relay limits and setup', () => {
  it('a room is full after its changes cap', async () => {
    const store = createMemoryRoomStore()
    const relay = api(createHostedRelay(store, { log: quiet }))
    const laptop = await relay.room()
    // Fill the room through the store, as that many pushes would.
    for (let i = 0; i < RELAY_MAX_ROOM_EVENTS; i++) {
      await store.commit(laptop.room, laptop.key!, i, () => ({ write: JSON.stringify(demo('A', [{ id: `r${i}` }])), result: null }))
    }
    const full = await relay.push(laptop, RELAY_MAX_ROOM_EVENTS, demo('A'))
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
    const laptop = await relay.room()
    const phone = relay.phone(laptop.room)
    await relay.push(laptop, 0, demo('A'))
    await relay.poll(phone)
    const [a, b] = await Promise.all([
      relay.push(laptop, 1, demo('A', [{ id: 'l' }])),
      relay.push(phone, 1, demo('A', [{ id: 'p' }])),
    ])
    expect([a.body.rev, b.body.rev].sort()).toEqual([2, 3])
    const last = await relay.poll(laptop)
    expect(last.body.snapshot).toEqual({ seededAt: 'A', scene: null, reports: expect.arrayContaining([{ id: 'l' }, { id: 'p' }]) })
  })
})
