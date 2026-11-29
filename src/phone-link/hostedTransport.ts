import type { RelayTransport, RelayTransportHandlers } from './relayClient'
import { HOSTED_RELAY_PATH, ROOM_CODE_PATTERN, type HostedError, type HostedPoll, type HostedRoom, type RelayPushReply, type RelayRole } from './relayProtocol'

/** The room this browser is in, kept across reloads and shared by the laptop's tabs. */
export interface RoomMemory {
  get(): string | null
  set(room: string | null): void
}

export interface HostedTransportOptions {
  role: RelayRole
  clientId: string
  rooms: RoomMemory
  fetch?: typeof fetch
  /** How often it asks the relay for changes. */
  pollMs?: number
  /** How long it waits after the relay did not answer. */
  retryMs?: number
}

class Unshared extends Error {}

/**
 * The link's way to the hosted relay (api/relay.ts): no stream, since serverless instances share
 * nothing, so it polls about once a second, asking only for what is newer than it has.
 *
 * The laptop makes the room and keeps one: when its room expires or fills up, it makes a new one
 * (the panel's QR code changes). A phone only joins the room its QR code named; without one, or
 * once that room is gone, it is not connected and keeps its own copy.
 */
export function createHostedTransport(options: HostedTransportOptions): RelayTransport {
  const { role, clientId, rooms } = options
  const doFetch = options.fetch ?? window.fetch.bind(window)
  const pollMs = options.pollMs ?? 1000
  const retryMs = options.retryMs ?? 3000

  let room = rooms.get()
  /** The newest revision this browser has had from the relay, by a poll or its own send. */
  let since = -1
  let timer: ReturnType<typeof setTimeout> | undefined
  let closed = false
  let on: RelayTransportHandlers | null = null

  function setRoom(next: string | null) {
    room = next
    since = -1
    rooms.set(next)
    on?.room(next)
  }

  async function read<T>(res: Response): Promise<T> {
    const text = await res.text()
    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      throw new Error(`HTTP ${res.status}, not the relay's answer: ${text.slice(0, 80)}`)
    }
    const error = body as Partial<HostedError>
    if (error.error === 'not-set-up') throw new Unshared(error.message)
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${error.message ?? text.slice(0, 200)}`)
    return body as T
  }

  /** Room gone or full: the laptop starts a new one at the next poll; a phone has lost its demo. */
  function lost(status: number): boolean {
    if (status !== 404 && status !== 429) return false
    if (role === 'laptop') setRoom(null)
    return true
  }

  async function tick() {
    if (closed || !on) return
    let next = pollMs
    try {
      if (!room) {
        if (role === 'phone') {
          // Opened without a room (or it is gone): nothing to join until the QR code is scanned again.
          on.down()
          next = retryMs
          return
        }
        const res = await doFetch(`${HOSTED_RELAY_PATH}?op=room`, { method: 'POST' })
        setRoom((await read<HostedRoom>(res)).room)
      }
      const params = new URLSearchParams({ room: room!, client: clientId, role, since: String(since) })
      const res = await doFetch(`${HOSTED_RELAY_PATH}?${params}`, { cache: 'no-store' })
      if (lost(res.status)) {
        const why = (await res.json().catch(() => null)) as HostedError | null
        console.warn(why?.message ?? `phone link: the demo room answered HTTP ${res.status}`)
        if (role === 'phone') {
          on.down()
          next = retryMs
        } else next = 0
        return
      }
      const poll = await read<HostedPoll>(res)
      on.open()
      on.event({ type: 'peers', phones: poll.phones })
      if (poll.snapshot !== undefined && poll.rev > since) {
        since = poll.rev
        on.event({ type: 'state', rev: poll.rev, snapshot: poll.snapshot })
      }
    } catch (error) {
      if (error instanceof Unshared) {
        console.warn(error.message)
        on.down('unshared')
        // Sharing is set up only by deploying again, which reloads the page: stop asking.
        next = -1
        return
      }
      console.warn('phone link: the hosted relay did not answer; trying again', error)
      on.down()
      next = retryMs
    } finally {
      if (!closed && next >= 0) timer = setTimeout(() => void tick(), next)
    }
  }

  return {
    start(handlers) {
      on = handlers
      handlers.room(room)
      void tick()
    },
    async push(body) {
      if (!room) throw new Error('phone link: no demo room yet; sent when there is one')
      const sentTo = room
      const res = await doFetch(`${HOSTED_RELAY_PATH}?room=${encodeURIComponent(sentTo)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      })
      if (lost(res.status)) {
        throw new Error(`phone link: the demo room answered HTTP ${res.status}; the change stays on this device${role === 'laptop' ? ' and goes to the next room' : ''}`)
      }
      const reply = await read<RelayPushReply>(res)
      // This browser is now up to date to the reply's revision: the next poll need not send it back.
      if (sentTo === room) since = Math.max(since, reply.rev)
      return reply
    },
    close() {
      closed = true
      clearTimeout(timer)
    },
  }
}

const ROOM_KEY = 'vela.phone-link.room'

/** The room in this browser's localStorage, so a reload or a second laptop tab stays in it. */
export function localRoomMemory(storage: Storage = window.localStorage): RoomMemory {
  return {
    get() {
      try {
        const room = storage.getItem(ROOM_KEY)
        return room && ROOM_CODE_PATTERN.test(room) ? room : null
      } catch {
        return null
      }
    },
    set(room) {
      try {
        if (room) storage.setItem(ROOM_KEY, room)
        else storage.removeItem(ROOM_KEY)
      } catch (error) {
        console.warn('phone link: could not remember the demo room; a reload starts a new one', error)
      }
    },
  }
}

/** A `?room=` in the address (the QR code's) joins that room; it is then taken out of the address. */
export function takeRoomFromAddress(rooms: RoomMemory, location: Location = window.location): void {
  const params = new URLSearchParams(location.search)
  const room = params.get('room')
  if (room === null) return
  if (ROOM_CODE_PATTERN.test(room)) rooms.set(room)
  else console.warn(`phone link: "${room}" in the address is not a demo room code; scan the laptop's QR code again`)
  params.delete('room')
  const search = params.toString()
  window.history.replaceState(window.history.state, '', `${location.pathname}${search ? `?${search}` : ''}${location.hash}`)
}

/** The address the QR code carries: the phone entry on this site, in this room. */
export function hostedEntryUrl(origin: string, entryPath: string, room: string): string {
  return `${origin}${entryPath}?room=${encodeURIComponent(room)}`
}
