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
async function device(site: Site, role: RelayRole, realNow: () => Date, room?: string | null) {
  const storage = memoryStorage()
  const rooms = localRoomMemory(storage)
  if (room) rooms.set(room)
  const target = new EventTarget()
  const storeChannel = { addEventListener: target.addEventListener.bind(target), postMessage: () => {} } as unknown as BroadcastChannel
  const linkChannel = { postMessage: () => target.dispatchEvent(new MessageEvent('message')), close: () => {} }
  const link = createPhoneLink({
    role,
    storage,
    channel: linkChannel,
    retryMs: 10,
    transport: (clientId) => createHostedTransport({ role, clientId, rooms, fetch: site.fetch, pollMs: 5, retryMs: 10 }),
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
    expect(laptop.rooms.get()).toBe(room)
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

describe('the room in the address', () => {
  it('joins the QR code’s room and takes it out of the address', () => {
    const rooms: RoomMemory = { get: () => null, set: vi.fn() }
    window.history.replaceState(null, '', '/phone?room=abcdefghijklmnopqrstuv&x=1#top')
    takeRoomFromAddress(rooms)
    expect(rooms.set).toHaveBeenCalledWith('abcdefghijklmnopqrstuv')
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe('/phone?x=1#top')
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
