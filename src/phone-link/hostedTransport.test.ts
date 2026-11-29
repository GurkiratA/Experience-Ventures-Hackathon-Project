import { createLocalStore, DEMO_LEAD_MOTHER_ID, STORAGE_KEY, type DemoStore } from '@/data'
import type { BleedingAnswers, BleedingMeasurement } from '@/domain'
import { PHOTO_MAX_CHARS } from '@/scan/scanPhoto'
import { createHostedTransport, localRoomMemory, takeRoomFromAddress, type RoomMemory } from './hostedTransport'
import { createPhoneLink, type PhoneLink } from './relayClient'
import { RELAY_MAX_PHOTO_CHARS, RELAY_ROOM_TTL_MS, type RelayRole } from './relayProtocol'
import { createHostedRelay, type RelayHandler } from './server/hostedRelay'
import { createMemoryRoomStore } from './server/roomStore'

/**
 * The hosted link end to end, in one process: browsers with the hosted transport, polling the
 * real relay handler (api/relay.ts's) over an in-memory room store.
 */
class Site {
  t = Date.parse('2026-11-29T10:00:00Z')
  up = true
  handle: RelayHandler
  constructor(shared = true) {
    this.handle = createHostedRelay(shared ? createMemoryRoomStore({ now: () => this.t }) : null, {
      now: () => this.t,
      log: { info: () => {}, warn: () => {}, error: () => {} },
    })
  }
  fetch: typeof fetch = async (input, init) => {
    if (!this.up) throw new TypeError('Failed to fetch')
    return this.handle(new Request(new URL(String(input), 'https://vela.test'), init))
  }
}

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, v),
  }
}

const links: PhoneLink[] = []
afterEach(() => {
  for (const link of links.splice(0)) link.close()
  laptopClock = new Date('2026-11-29T10:00:00Z')
})

/** One device on the hosted copy: its own storage (and room memory), link and store. */
async function device(site: Site, role: RelayRole, realNow: () => Date, room?: string | null, storage = memoryStorage()) {
  const rooms = localRoomMemory(storage)
  if (room) {
    // Scanning the QR code: the phone opens its address.
    window.history.replaceState(null, '', `/phone?room=${room}`)
    takeRoomFromAddress(rooms)
  }
  const target = new EventTarget()
  const storeChannel = { addEventListener: target.addEventListener.bind(target), postMessage: () => {} } as unknown as BroadcastChannel
  const linkChannel = { postMessage: () => target.dispatchEvent(new MessageEvent('message')), close: () => {} }
  const link = createPhoneLink({
    role,
    storage,
    channel: linkChannel,
    retryMs: 10,
    transport: () => createHostedTransport({ role, rooms, fetch: site.fetch, pollMs: 5, retryMs: 10 }),
  })
  links.push(link)
  await link.ready(200)
  const store: DemoStore = createLocalStore({ storage, channel: storeChannel, realNow })
  link.attach(store)
  return { storage, rooms, link, store }
}

async function until(check: () => boolean, ms = 1000) {
  const end = Date.now() + ms
  while (!check()) {
    if (Date.now() > end) throw new Error('timed out waiting')
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}

const ANSWERS: BleedingAnswers = { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' }
let laptopClock = new Date('2026-11-29T10:00:00Z')
const laptopNow = () => laptopClock
const phoneNow = () => new Date('2026-11-29T10:00:30Z')

/** The laptop opens the copy, makes a room and gives it the demo; the phone joins from the QR code's room. */
async function laptopAndPhone(site = new Site()) {
  const laptop = await device(site, 'laptop', laptopNow)
  await until(() => laptop.link.getStatus().hasDemo)
  const room = laptop.link.getStatus().room
  const phone = await device(site, 'phone', phoneNow, room)
  await until(() => phone.link.getStatus().hasDemo)
  return { site, laptop, phone, room }
}

describe('hosted phone link', () => {
  it('the laptop makes a room and gives it its demo; a phone with that room opens on it', async () => {
    const { laptop, phone, room } = await laptopAndPhone()
    expect(room).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(laptop.rooms.get()).toEqual({ room, key: expect.stringMatching(/^[A-Za-z0-9_-]{22}$/) })
    expect(phone.store.getSnapshot().seededAt).toBe(laptop.store.getSnapshot().seededAt)
    expect(phone.link.getStatus()).toMatchObject({ connection: 'connected', hasDemo: true, room })
    await until(() => laptop.link.getStatus().phones === 1)
  })

  it('a report sent on the phone, with its photo, reaches the laptop', async () => {
    const { laptop, phone } = await laptopAndPhone()
    const photo = { dataUrl: 'data:image/jpeg;base64,AAAA', width: 4, height: 3 } as BleedingMeasurement['photo']
    const measurement: BleedingMeasurement = { checked: 'clot', origin: { clot: 'photo', rightNow: 'hand' } as BleedingMeasurement['origin'], photo }
    const sent = await phone.store.submitBleedingReport({ motherId: DEMO_LEAD_MOTHER_ID, answers: ANSWERS, measurement })
    await until(() => laptop.store.getSnapshot().reports.some((r) => r.id === sent.id))
    expect(laptop.store.getSnapshot().reports.find((r) => r.id === sent.id)).toMatchObject({ measurement: { photo: { dataUrl: 'data:image/jpeg;base64,AAAA' } } })
  })

  it('a reset on the laptop reaches the phone, and drops what the phone sent before it', async () => {
    const { laptop, phone } = await laptopAndPhone()
    const sent = await phone.store.submitBleedingReport({ motherId: DEMO_LEAD_MOTHER_ID, answers: ANSWERS })
    await until(() => laptop.store.getSnapshot().reports.some((r) => r.id === sent.id))
    laptopClock = new Date('2026-11-29T10:05:00Z')
    await laptop.store.reset()
    await until(() => phone.store.getSnapshot().seededAt === laptop.store.getSnapshot().seededAt)
    expect(phone.store.getSnapshot().reports.some((r) => r.id === sent.id)).toBe(false)
    // The phone keeps its seat across the reset: no scan again.
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(phone.link.getStatus()).toMatchObject({ connection: 'connected', hasDemo: true })
    expect(laptop.link.getStatus()).toMatchObject({ seated: true, phones: 1 })
  })

  it('with no shared store, the laptop says sharing is not set up and keeps its own demo', async () => {
    const site = new Site(false)
    const laptop = await device(site, 'laptop', laptopNow)
    await until(() => laptop.link.getStatus().connection === 'unshared')
    expect(laptop.link.getStatus()).toMatchObject({ room: null, hasDemo: false })
    await laptop.store.reset()
    expect(laptop.store.getSnapshot().seededAt).toBeTruthy()
  })

  it('with the relay unreachable, the phone finishes its check on its own copy and says it is not connected', async () => {
    const { site, phone } = await laptopAndPhone()
    site.up = false
    await until(() => phone.link.getStatus().connection === 'offline')
    const sent = await phone.store.submitBleedingReport({ motherId: DEMO_LEAD_MOTHER_ID, answers: ANSWERS })
    expect(JSON.parse(phone.storage.getItem(STORAGE_KEY)!).reports.some((r: { id: string }) => r.id === sent.id)).toBe(true)
  })

  it('a report made while the relay was down reaches the laptop once it is back', async () => {
    const { site, laptop, phone } = await laptopAndPhone()
    site.up = false
    const sent = await phone.store.submitBleedingReport({ motherId: DEMO_LEAD_MOTHER_ID, answers: ANSWERS })
    site.up = true
    await until(() => laptop.store.getSnapshot().reports.some((r) => r.id === sent.id))
  })

  it('a phone opened without a room never joins and never gives the relay its demo', async () => {
    const site = new Site()
    const phone = await device(site, 'phone', phoneNow)
    await until(() => phone.link.getStatus().connection === 'offline')
    await phone.store.submitBleedingReport({ motherId: DEMO_LEAD_MOTHER_ID, answers: ANSWERS })
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(phone.link.getStatus()).toMatchObject({ hasDemo: false, room: null })
  })

  it('takes one phone: another that scans the same code is told so, and never sees or changes the demo', async () => {
    const { site, laptop, phone, room } = await laptopAndPhone()
    const strangerNow = () => new Date('2026-11-29T09:00:00Z')
    const stranger = await device(site, 'phone', strangerNow, room)
    await until(() => stranger.link.getStatus().connection === 'refused')
    const spam = await stranger.store.submitBleedingReport({ motherId: DEMO_LEAD_MOTHER_ID, answers: ANSWERS })
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(stranger.link.getStatus()).toMatchObject({ hasDemo: false, phones: 0 })
    expect(stranger.store.getSnapshot().seededAt).not.toBe(laptop.store.getSnapshot().seededAt)
    expect(laptop.store.getSnapshot().reports.some((r) => r.id === spam.id)).toBe(false)
    expect(laptop.link.getStatus()).toMatchObject({ seated: true, phones: 1 })

    // The laptop lets another phone in while the first phone is still open: that phone is out, and the next to scan joins.
    await laptop.link.letAnotherPhoneIn()
    await until(() => phone.link.getStatus().connection === 'refused')
    const next = await device(site, 'phone', phoneNow, room)
    await until(() => next.link.getStatus().hasDemo)
    expect(next.store.getSnapshot().seededAt).toBe(laptop.store.getSnapshot().seededAt)
    await until(() => laptop.link.getStatus().seated && laptop.link.getStatus().phones === 1)
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(phone.link.getStatus().connection).toBe('refused')
    expect(next.link.getStatus().connection).toBe('connected')
  })

  it('a phone let out while its page was closed gets back in by scanning the code again', async () => {
    const { site, laptop, phone, room } = await laptopAndPhone()
    phone.link.close()
    await laptop.link.letAnotherPhoneIn()
    await until(() => !laptop.link.getStatus().seated)
    const again = await device(site, 'phone', phoneNow, room, phone.storage)
    await until(() => again.link.getStatus().hasDemo)
    expect(again.link.getStatus().connection).toBe('connected')
  })

  it('a hidden laptop tab stops asking the relay, and asks at once when shown', async () => {
    let hidden = false
    const visibility = vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
    try {
      const site = new Site()
      let polls = 0
      const counted = site.fetch
      site.fetch = (input, init) => {
        if (!init?.method) polls++
        return counted(input, init)
      }
      const laptop = await device(site, 'laptop', laptopNow)
      await until(() => laptop.link.getStatus().hasDemo)
      hidden = true
      await new Promise((resolve) => setTimeout(resolve, 20))
      const whileHidden = polls
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(polls).toBe(whileHidden)
      hidden = false
      document.dispatchEvent(new Event('visibilitychange'))
      await until(() => polls > whileHidden + 2)
    } finally {
      visibility.mockRestore()
    }
  })

  it('when its room expires, the laptop makes a new one and gives it the demo; the old phone is told it is not connected', async () => {
    const { site, laptop, phone, room } = await laptopAndPhone()
    site.t += RELAY_ROOM_TTL_MS + 1
    await until(() => laptop.link.getStatus().room !== room && laptop.link.getStatus().room !== null)
    await until(() => phone.link.getStatus().connection === 'offline')
    const fresh = laptop.link.getStatus().room!
    const phone2 = await device(site, 'phone', phoneNow, fresh)
    await until(() => phone2.link.getStatus().hasDemo)
    expect(phone2.store.getSnapshot().seededAt).toBe(laptop.store.getSnapshot().seededAt)
  })
})

describe('a change in flight when the room is lost', () => {
  it('does not throw away the room the laptop made meanwhile', async () => {
    const R1 = 'R1'.padEnd(22, 'a')
    const R2 = 'R2'.padEnd(22, 'a')
    const K = 'K'.padEnd(22, 'k')
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
    let answerPush!: (res: Response) => void
    const fetch: typeof window.fetch = async (input, init) => {
      const url = new URL(String(input), 'https://vela.test')
      const room = url.searchParams.get('room')
      if (init?.method === 'POST' && url.searchParams.get('op') === 'room') return json(201, { room: R2, key: K })
      if (init?.method === 'POST') return new Promise((resolve) => (answerPush = resolve))
      if (room === R1) return json(404, { error: 'room-gone', message: 'gone' })
      return json(200, { rev: 0, phones: 0, seated: false, snapshot: null })
    }
    const rooms = localRoomMemory(memoryStorage())
    rooms.set({ room: R1, key: K })
    const transport = createHostedTransport({ role: 'laptop', rooms, fetch, pollMs: 5, retryMs: 10 })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const sent = transport.push('{}')
      transport.start({ event: () => {}, open: () => {}, down: () => {}, room: () => {} })
      await until(() => rooms.get()?.room === R2)
      answerPush(json(404, { error: 'room-gone', message: 'gone' }))
      await expect(sent).rejects.toThrow(/HTTP 404/)
      expect(rooms.get()?.room).toBe(R2)
    } finally {
      transport.close()
      warn.mockRestore()
    }
  })
})

describe('the room in the address', () => {
  it('joins the QR code’s room and takes it out of the address', () => {
    const rooms: RoomMemory = { get: () => null, set: vi.fn() }
    window.history.replaceState(null, '', '/phone?room=abcdefghijklmnopqrstuv&x=1#top')
    takeRoomFromAddress(rooms)
    expect(rooms.set).toHaveBeenCalledWith({ room: 'abcdefghijklmnopqrstuv' })
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe('/phone?x=1#top')
  })

  it('scanning the same room’s code again keeps this phone’s key to it', () => {
    const rooms = localRoomMemory(memoryStorage())
    rooms.set({ room: 'abcdefghijklmnopqrstuv', key: 'k'.repeat(22) })
    window.history.replaceState(null, '', '/phone?room=abcdefghijklmnopqrstuv')
    takeRoomFromAddress(rooms)
    expect(rooms.get()).toEqual({ room: 'abcdefghijklmnopqrstuv', key: 'k'.repeat(22) })
  })

  it('ignores a room code that is not one', () => {
    const rooms: RoomMemory = { get: () => null, set: vi.fn() }
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    window.history.replaceState(null, '', '/phone?room=nope')
    takeRoomFromAddress(rooms)
    expect(rooms.set).not.toHaveBeenCalled()
    expect(window.location.search).toBe('')
    warn.mockRestore()
  })
})

it('the hosted relay takes the largest photo the phone sends, and no larger', () => {
  expect(RELAY_MAX_PHOTO_CHARS).toBe(PHOTO_MAX_CHARS)
})
