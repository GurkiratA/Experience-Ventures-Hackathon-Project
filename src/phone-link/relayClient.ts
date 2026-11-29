import { CHANNEL_NAME, STORAGE_KEY, type DemoStore } from '@/data'
import type { RelaySnapshot } from './relayMerge'
import { RELAY_PATHS, type RelayEvent, type RelayPushReply, type RelayRole } from './relayProtocol'

/**
 * `unshared`: a hosted copy with no shared store set up, so this browser keeps its own demo.
 * `refused`: another phone holds the hosted room's one phone seat.
 */
export type LinkConnection = 'connecting' | 'connected' | 'offline' | 'unshared' | 'refused'

export interface PhoneLinkStatus {
  connection: LinkConnection
  /** Phones on the phone entry connected to the relay right now. */
  phones: number
  /** A phone holds the hosted room's one phone seat, connected lately or not. Always false on the local relay. */
  seated: boolean
  /** The relay holds the laptop's demo. A phone without it works on its own copy. */
  hasDemo: boolean
  /** The hosted relay's room this browser is in; null on the local relay, or before the laptop has one. */
  room: string | null
}

/** How a link reaches its relay: a stream from the dev server, or polls to the hosted relay. */
export interface RelayTransport {
  start(on: RelayTransportHandlers): void
  /** Sends `{ client, baseRev, snapshot }` as JSON; throws when the relay did not take it. */
  push(body: string): Promise<RelayPushReply>
  /** Frees the hosted room's phone seat; only the hosted relay has one. */
  freeSeat?(): Promise<void>
  close(): void
}

export interface RelayTransportHandlers {
  event(event: RelayEvent): void
  /** The relay answered. */
  open(): void
  /** The relay stopped answering; `unshared` when it says sharing is not set up, `refused` when another phone holds the seat. */
  down(why?: 'unshared' | 'refused'): void
  /** The hosted room changed (the laptop made one, or it expired). */
  room(room: string | null): void
}

export interface PhoneLink {
  role: RelayRole
  /** Resolves once the relay's demo is in this browser's storage, or after `timeoutMs` without it. */
  ready(timeoutMs: number): Promise<void>
  /** Starts sending this browser's changes. Call once, with the store built after `ready`. */
  attach(store: DemoStore): void
  getStatus(): PhoneLinkStatus
  subscribe(listener: () => void): () => void
  /** Frees the hosted room's phone seat, so the next phone to scan the code joins. */
  letAnotherPhoneIn(): Promise<void>
  close(): void
}

export interface PhoneLinkOptions {
  role: RelayRole
  clientId?: string
  storage?: Storage
  fetch?: typeof fetch
  EventSource?: typeof EventSource
  /** Tells this tab's store, and the laptop's frames and tabs, to re-read storage. */
  channel?: Pick<BroadcastChannel, 'postMessage' | 'close'>
  /** Wait this long before reopening a stream the browser gave up on. */
  retryMs?: number
  /** How this link reaches its relay; by default the dev server's stream (with `fetch` and `EventSource`). */
  transport?: (clientId: string) => RelayTransport
}

/**
 * The browser end of the phone link: the dev server's relay (src/phone-link/server/relayPlugin.ts),
 * or the hosted one (./hostedTransport.ts, api/relay.ts). It joins this
 * browser's store to the relay without changing the store: the relay's demo is written to
 * storage and announced on the store's own channel, exactly as another tab's change would be,
 * and every change the store makes (or hears from the laptop's frames) is sent to the relay.
 *
 * Failure stays local: with no relay the store keeps working on its own copy, and changes made
 * offline are sent, and merged, when the relay is back.
 */
export function createPhoneLink(options: PhoneLinkOptions): PhoneLink {
  const { role } = options
  const clientId = options.clientId ?? randomId()
  const storage = options.storage ?? window.localStorage
  const channel = options.channel ?? new BroadcastChannel(CHANNEL_NAME)
  const retryMs = options.retryMs ?? 3000
  const transport = options.transport
    ? options.transport(clientId)
    : createStreamTransport({ role, clientId, retryMs, fetch: options.fetch, EventSource: options.EventSource })

  let status: PhoneLinkStatus = { connection: 'connecting', phones: 0, seated: false, hasDemo: false, room: null }
  const listeners = new Set<() => void>()
  let store: DemoStore | null = null
  /** The relay revision this browser's copy started from, and that copy as JSON. */
  let rev = 0
  let known: string | null = null
  /** A local change not yet sent, a send under way, and a relay change heard meanwhile. */
  let queued = false
  let inFlight = false
  let heard: { rev: number; snapshot: RelaySnapshot | null } | null = null
  let gotFirstState = false
  const firstState: Array<() => void> = []
  let pushRetry: ReturnType<typeof setTimeout> | undefined
  let closed = false

  function setStatus(patch: Partial<PhoneLinkStatus>) {
    const next = { ...status, ...patch }
    if (
      next.connection === status.connection &&
      next.phones === status.phones &&
      next.seated === status.seated &&
      next.hasDemo === status.hasDemo &&
      next.room === status.room
    ) {
      return
    }
    status = next
    for (const listener of listeners) listener()
  }

  /** Take the relay's copy: into storage, then tell this tab's store and the laptop's frames to re-read it. */
  function adopt(nextRev: number, snapshot: RelaySnapshot) {
    rev = nextRev
    const json = JSON.stringify(snapshot)
    if (json === known) return
    known = json
    try {
      storage.setItem(STORAGE_KEY, json)
    } catch (error) {
      console.error(`phone link: could not save the demo from the relay into "${STORAGE_KEY}"; this screen shows its own copy`, error)
      return
    }
    channel.postMessage({ type: 'changed', via: 'phone-link' })
  }

  function onState(nextRev: number, snapshot: RelaySnapshot | null) {
    if (inFlight) {
      heard = { rev: nextRev, snapshot }
      return
    }
    if (!snapshot) {
      // The relay has no demo yet (just started): the laptop gives it one; a phone waits for it.
      rev = 0
      known = null
      setStatus({ hasDemo: false })
      if (role === 'laptop' && store) {
        queued = true
        void flush()
      }
      return
    }
    setStatus({ hasDemo: true })
    if (queued) void flush()
    else adopt(nextRev, snapshot)
  }

  async function flush() {
    if (inFlight || !queued || !store || status.connection !== 'connected') return
    if (role === 'phone' && !status.hasDemo) return
    inFlight = true
    queued = false
    const baseRev = rev
    const json = JSON.stringify(store.getSnapshot())
    let reply: RelayPushReply
    try {
      reply = await transport.push(`{"client":${JSON.stringify(clientId)},"baseRev":${baseRev},"snapshot":${json}}`)
    } catch (error) {
      console.warn('phone link: could not send a change to the relay; it is sent when the relay is back', error)
      inFlight = false
      queued = true
      clearTimeout(pushRetry)
      if (!closed) pushRetry = setTimeout(() => void flush(), retryMs)
      return
    }
    inFlight = false
    setStatus({ hasDemo: true })

    if (reply.outcome === 'stale') {
      // Made before the laptop reset the demo or loaded a beat: the laptop's demo wins.
      queued = false
      if (reply.snapshot) adopt(reply.rev, reply.snapshot)
    } else if (reply.snapshot === undefined) {
      rev = reply.rev
      known = json
    } else if (queued) {
      // Merged, but she changed more meanwhile: send again from the same starting copy so
      // the merge sees both changes (records the relay added are not mistaken for removals).
      rev = baseRev
    } else if (reply.snapshot) {
      adopt(reply.rev, reply.snapshot)
    }

    const late = heard
    heard = null
    if (queued) void flush()
    else if (late && late.rev > rev) onState(late.rev, late.snapshot)
  }

  function onEvent(event: RelayEvent) {
    setStatus({ connection: 'connected' })
    if (event.type === 'peers') {
      setStatus({ phones: event.phones, seated: event.seated ?? false })
      return
    }
    onState(event.rev, event.snapshot)
    if (!gotFirstState) {
      gotFirstState = true
      for (const resolve of firstState.splice(0)) resolve()
    }
  }

  transport.start({
    event: onEvent,
    open: () => setStatus({ connection: 'connected' }),
    down: (why) => setStatus({ connection: why ?? 'offline' }),
    room: (room) => setStatus({ room }),
  })

  return {
    role,
    ready(timeoutMs) {
      if (gotFirstState) return Promise.resolve()
      return new Promise((resolve) => {
        firstState.push(resolve)
        setTimeout(resolve, timeoutMs)
      })
    },
    attach(next) {
      if (store) throw new Error('phone link: attach() was called twice')
      store = next
      next.subscribe(() => {
        if (JSON.stringify(next.getSnapshot()) === known) return
        queued = true
        void flush()
      })
      // The relay was empty when this browser joined: the laptop's copy becomes the demo.
      if (role === 'laptop' && gotFirstState && !status.hasDemo) {
        queued = true
        void flush()
      }
    },
    getStatus: () => status,
    async letAnotherPhoneIn() {
      if (!transport.freeSeat) throw new Error('phone link: only the copy online has a phone seat to free')
      await transport.freeSeat()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    close() {
      closed = true
      clearTimeout(pushRetry)
      transport.close()
      channel.close()
    },
  }
}

/** The dev server's relay (./server/relayPlugin.ts): a server-sent events stream, and a POST per change. */
export function createStreamTransport(options: {
  role: RelayRole
  clientId: string
  retryMs: number
  fetch?: typeof fetch
  EventSource?: typeof EventSource
}): RelayTransport {
  const { role, clientId, retryMs } = options
  const doFetch = options.fetch ?? window.fetch.bind(window)
  const Source = options.EventSource ?? window.EventSource
  let source: EventSource | null = null
  let retry: ReturnType<typeof setTimeout> | undefined
  let closed = false

  function open(on: RelayTransportHandlers) {
    if (closed) return
    source = new Source(`${RELAY_PATHS.events}?role=${role}&client=${encodeURIComponent(clientId)}`)
    source.onopen = () => on.open()
    source.onmessage = (e: MessageEvent<string>) => {
      try {
        on.event(JSON.parse(e.data) as RelayEvent)
      } catch (error) {
        console.error('phone link: could not read a message from the relay', error)
      }
    }
    source.onerror = () => {
      on.down()
      // The browser retries an interrupted stream itself; one it gave up on is reopened here.
      if (source?.readyState === 2) {
        source.close()
        clearTimeout(retry)
        retry = setTimeout(() => open(on), retryMs)
      }
    }
  }

  return {
    start: open,
    async push(body) {
      const res = await doFetch(RELAY_PATHS.push, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`)
      return (await res.json()) as RelayPushReply
    },
    close() {
      closed = true
      clearTimeout(retry)
      source?.close()
    },
  }
}

/** Works on a plain-http local address, where crypto.randomUUID is missing. */
function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
