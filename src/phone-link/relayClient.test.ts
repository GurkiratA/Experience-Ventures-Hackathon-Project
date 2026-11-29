import { createLocalStore, DEMO_LEAD_MOTHER_ID, STORAGE_KEY, type DemoStore } from '@/data'
import type { BleedingAnswers, BleedingMeasurement } from '@/domain'
import { applyPush, emptyRelayState, type RelayState } from './relayMerge'
import { createPhoneLink, type PhoneLink } from './relayClient'
import { RELAY_PATHS, type RelayEvent, type RelayRole } from './relayProtocol'

/** An in-memory relay with the dev server's rules (src/phone-link/server/relayPlugin.ts). */
class FakeRelay {
  state: RelayState = emptyRelayState()
  up = true
  streams = new Map<string, FakeEventSource>()

  broadcast(event: RelayEvent, except?: string) {
    for (const [id, s] of this.streams) if (id !== except) s.deliver(event)
  }

  phones() {
    return [...this.streams.values()].filter((s) => s.role === 'phone').length
  }

  fetch: typeof fetch = async (_url, init) => {
    if (!this.up) throw new TypeError('Failed to fetch')
    const body = JSON.parse(String(init?.body)) as { client: string; baseRev: number; snapshot: Record<string, unknown> }
    const result = applyPush(this.state, body)
    this.state = result.state
    if (result.outcome !== 'unchanged' && result.outcome !== 'stale') {
      this.broadcast({ type: 'state', rev: this.state.rev, snapshot: this.state.snapshot }, body.client)
    }
    const reply = {
      rev: this.state.rev,
      outcome: result.outcome,
      ...(result.outcome === 'replaced' || result.outcome === 'restarted' ? {} : { snapshot: this.state.snapshot }),
    }
    return new Response(JSON.stringify(reply), { status: 200 })
  }

  /** An EventSource class bound to this relay. */
  get EventSource(): typeof EventSource {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const relay = this
    return class extends FakeEventSource {
      constructor(url: string) {
        super(relay, url)
      }
    } as unknown as typeof EventSource
  }
}

class FakeEventSource {
  onmessage: ((e: MessageEvent<string>) => void) | null = null
  onerror: (() => void) | null = null
  readyState = 0
  role: RelayRole
  private id: string
  private relay: FakeRelay

  constructor(relay: FakeRelay, url: string) {
    this.relay = relay
    const params = new URL(url, 'http://x').searchParams
    expect(url.startsWith(RELAY_PATHS.events)).toBe(true)
    this.id = params.get('client')!
    this.role = params.get('role') as RelayRole
    queueMicrotask(() => {
      if (!relay.up) {
        this.readyState = 2
        this.onerror?.()
        return
      }
      this.readyState = 1
      relay.streams.set(this.id, this)
      this.deliver({ type: 'state', rev: relay.state.rev, snapshot: relay.state.snapshot })
      relay.broadcast({ type: 'peers', phones: relay.phones() })
    })
  }

  deliver(event: RelayEvent) {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(event) }))
  }

  close() {
    this.readyState = 2
    this.relay.streams.delete(this.id)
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

/** One device: its storage, a channel its store listens on, its link and (after ready) its store. */
async function device(relay: FakeRelay, role: RelayRole, realNow: () => Date) {
  const storage = memoryStorage()
  const target = new EventTarget()
  const storeChannel = {
    addEventListener: target.addEventListener.bind(target),
    postMessage: () => {},
  } as unknown as BroadcastChannel
  const linkChannel = { postMessage: () => target.dispatchEvent(new MessageEvent('message')), close: () => {} }
  const link: PhoneLink = createPhoneLink({ role, storage, fetch: relay.fetch, EventSource: relay.EventSource, channel: linkChannel, retryMs: 10 })
  await link.ready(50)
  const store: DemoStore = createLocalStore({ storage, channel: storeChannel, realNow })
  link.attach(store)
  return { storage, link, store }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

const ANSWERS: BleedingAnswers = { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' }

describe('phone link', () => {
  const laptopNow = () => new Date('2026-11-29T10:00:00Z')
  const phoneNow = () => new Date('2026-11-29T10:00:30Z')

  it('the laptop gives an empty relay its demo; a phone that joins opens on it', async () => {
    const relay = new FakeRelay()
    const laptop = await device(relay, 'laptop', laptopNow)
    await settle()
    expect(relay.state.snapshot?.seededAt).toBe(laptop.store.getSnapshot().seededAt)

    const phone = await device(relay, 'phone', phoneNow)
    expect(phone.store.getSnapshot().seededAt).toBe(laptop.store.getSnapshot().seededAt)
    expect(phone.link.getStatus()).toMatchObject({ connection: 'connected', hasDemo: true })
    expect(laptop.link.getStatus().phones).toBe(1)
  })

  it('a report sent on the phone, with its photo, reaches the laptop', async () => {
    const relay = new FakeRelay()
    const laptop = await device(relay, 'laptop', laptopNow)
    await settle()
    const phone = await device(relay, 'phone', phoneNow)

    const photo = { dataUrl: 'data:image/jpeg;base64,AAAA', width: 4, height: 3 } as BleedingMeasurement['photo']
    const measurement: BleedingMeasurement = { checked: 'clot', origin: { clot: 'photo', rightNow: 'hand' } as BleedingMeasurement['origin'], photo }
    const sent = await phone.store.submitBleedingReport({ motherId: DEMO_LEAD_MOTHER_ID, answers: ANSWERS, measurement })
    await settle()

    const onLaptop = laptop.store.getSnapshot().reports.find((r) => r.id === sent.id)
    expect(onLaptop).toMatchObject({ kind: 'bleeding', measurement: { photo: { dataUrl: 'data:image/jpeg;base64,AAAA' } } })
  })

  it('a reset on the laptop reaches the phone', async () => {
    const relay = new FakeRelay()
    const laptop = await device(relay, 'laptop', laptopNow)
    await settle()
    const phone = await device(relay, 'phone', phoneNow)

    await laptop.store.reset()
    await settle()
    expect(phone.store.getSnapshot().seededAt).toBe(laptop.store.getSnapshot().seededAt)
  })

  it('a phone never gives the relay its own demo, so the laptop stays the source of truth', async () => {
    const relay = new FakeRelay()
    const phone = await device(relay, 'phone', phoneNow)
    await phone.store.submitBleedingReport({ motherId: DEMO_LEAD_MOTHER_ID, answers: ANSWERS })
    await settle()
    expect(relay.state.snapshot).toBeNull()
    expect(phone.link.getStatus().hasDemo).toBe(false)
  })

  it('with no relay the phone still finishes the check on its own copy and says it is not connected', async () => {
    const relay = new FakeRelay()
    relay.up = false
    const phone = await device(relay, 'phone', phoneNow)
    await settle()
    expect(phone.link.getStatus().connection).toBe('offline')

    const sent = await phone.store.submitBleedingReport({ motherId: DEMO_LEAD_MOTHER_ID, answers: ANSWERS })
    expect(phone.store.getSnapshot().reports.some((r) => r.id === sent.id)).toBe(true)
    expect(JSON.parse(phone.storage.getItem(STORAGE_KEY)!).reports.some((r: { id: string }) => r.id === sent.id)).toBe(true)
  })

  it('a report sent while the relay was briefly down is merged when it is back', async () => {
    const relay = new FakeRelay()
    const laptop = await device(relay, 'laptop', laptopNow)
    await settle()
    const phone = await device(relay, 'phone', phoneNow)

    relay.up = false
    const sent = await phone.store.submitBleedingReport({ motherId: DEMO_LEAD_MOTHER_ID, answers: ANSWERS })
    await settle()
    expect(phone.link.getStatus().connection).toBe('offline')

    // Back: the stream reconnects and the relay sends its state again.
    relay.up = true
    relay.streams.get([...relay.streams.keys()].find((id) => relay.streams.get(id)!.role === 'phone')!)!.deliver({
      type: 'state',
      rev: relay.state.rev,
      snapshot: relay.state.snapshot,
    })
    await settle()
    expect(laptop.store.getSnapshot().reports.some((r) => r.id === sent.id)).toBe(true)
  })
})
