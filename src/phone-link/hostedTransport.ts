import type { RelayTransport, RelayTransportHandlers } from './relayClient'
import { HOSTED_RELAY_PATH, ROOM_CODE_PATTERN, type HostedError, type HostedPoll, type HostedRoom, type RelayPushReply, type RelayRole } from './relayProtocol'

/** A room and this browser's key to it: the laptop's, or the phone seat's once it took it. */
export interface RoomPass {
  room: string
  key?: string
}

/** The room this browser is in, kept across reloads and shared by the laptop's tabs. */
export interface RoomMemory {
  get(): RoomPass | null
  set(pass: RoomPass | null): void
}

export interface HostedTransportOptions {
  role: RelayRole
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
 * The laptop makes the room and keeps one, with the key that makes it the laptop: when its room
 * expires or fills up, it makes a new one (the panel's QR code changes). A phone only joins the room
 * its QR code named, and only if it gets (or already holds) the room's one phone seat; without one,
 * once that room is gone, or when another phone holds the seat, it is not connected and keeps its
 * own copy. A laptop tab that is hidden stops asking until it is shown again.
 */
export function createHostedTransport(options: HostedTransportOptions): RelayTransport {
  const { role, rooms } = options
  const doFetch = options.fetch ?? window.fetch.bind(window)
  const pollMs = options.pollMs ?? 1000
  const retryMs = options.retryMs ?? 3000

  const stored = rooms.get()
  // A room without the laptop's key is one this browser did not make: the laptop makes its own.
  let pass = role === 'laptop' && !stored?.key ? null : stored
  /** The newest revision this browser has had from the relay, by a poll or its own send. */
  let since = -1
  let timer: ReturnType<typeof setTimeout> | undefined
  let closed = false
  /** A laptop tab that was hidden when its next poll was due. */
  let paused = false
  /** Another phone holds the seat: this phone stops asking until it scans the code again. */
  let refused = false
  let on: RelayTransportHandlers | null = null

  function setRoom(next: RoomPass | null) {
    pass = next
    since = -1
    rooms.set(next)
    on?.room(next?.room ?? null)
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

  /**
   * Room gone, full, or not this browser's (another phone holds the seat, or the laptop's key is
   * not this room's): the laptop starts a new one at the next poll, unless it moved to another room
   * meanwhile; a phone has lost its demo.
   */
  function lost(status: number, sentTo: string): boolean {
    if (status !== 403 && status !== 404 && status !== 429) return false
    if (role === 'laptop' && sentTo === pass?.room) setRoom(null)
    return true
  }

  function query(current: RoomPass, extra: Record<string, string> = {}): string {
    return new URLSearchParams({ room: current.room, ...(current.key ? { key: current.key } : {}), ...extra }).toString()
  }

  async function tick() {
    if (closed || !on) return
    let next = pollMs
    try {
      if (!pass) {
        if (role === 'phone') {
          // Opened without a room (or it is gone): nothing to join until the QR code is scanned again.
          on.down()
          next = retryMs
          return
        }
        const res = await doFetch(`${HOSTED_RELAY_PATH}?op=room`, { method: 'POST' })
        const made = await read<HostedRoom>(res)
        setRoom({ room: made.room, key: made.key })
      }
      const asked = pass!
      const res = await doFetch(`${HOSTED_RELAY_PATH}?${query(asked, { role, since: String(since) })}`, { cache: 'no-store' })
      if (lost(res.status, asked.room)) {
        const why = (await res.json().catch(() => null)) as HostedError | null
        console.warn(why?.message ?? `phone link: the demo room answered HTTP ${res.status}`)
        if (role === 'laptop') next = 0
        else if (res.status === 403) {
          // Its key is no good now: the next scan (or reload) arrives without one.
          pass = { room: asked.room }
          rooms.set(pass)
          // Just opened with a key the laptop let out (the seat may be free): ask once more without it.
          if (asked.key && since < 0) {
            next = 0
            return
          }
          refused = true
          on.down('refused')
          next = -1
        } else {
          on.down()
          next = retryMs
        }
        return
      }
      const poll = await read<HostedPoll>(res)
      if (poll.key && pass?.room === asked.room) {
        pass = { room: asked.room, key: poll.key }
        rooms.set(pass)
      }
      on.open()
      on.event({ type: 'peers', phones: poll.phones, seated: poll.seated })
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
      if (!closed && next >= 0) {
        // Polls cost the free plans' quotas: a hidden laptop tab waits until it is shown.
        if (role === 'laptop' && document.hidden) paused = true
        else timer = setTimeout(() => void tick(), next)
      }
    }
  }

  function onVisibility() {
    if (document.hidden || !paused) return
    paused = false
    void tick()
  }

  return {
    start(handlers) {
      on = handlers
      handlers.room(pass?.room ?? null)
      if (role === 'laptop') document.addEventListener('visibilitychange', onVisibility)
      void tick()
    },
    async push(body) {
      if (refused) throw new Error('phone link: another phone holds this demo’s seat; scan the laptop’s QR code again once it is free')
      if (!pass) throw new Error('phone link: no demo room yet; sent when there is one')
      const sent = pass
      const res = await doFetch(`${HOSTED_RELAY_PATH}?${query(sent)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      })
      if (lost(res.status, sent.room)) {
        throw new Error(`phone link: the demo room answered HTTP ${res.status}; the change stays on this device${role === 'laptop' ? ' and goes to the next room' : ''}`)
      }
      const reply = await read<RelayPushReply>(res)
      // This browser is now up to date to the reply's revision: the next poll need not send it back.
      if (sent.room === pass?.room) since = Math.max(since, reply.rev)
      return reply
    },
    async freeSeat() {
      if (role !== 'laptop' || !pass?.key) throw new Error('phone link: only the laptop that made the demo room can let another phone in')
      await read<{ seated: false }>(await doFetch(`${HOSTED_RELAY_PATH}?${query(pass, { op: 'free' })}`, { method: 'POST' }))
    },
    close() {
      closed = true
      clearTimeout(timer)
      if (role === 'laptop') document.removeEventListener('visibilitychange', onVisibility)
    },
  }
}

const ROOM_KEY = 'vela.phone-link.room'

/** The room and key in this browser's localStorage, so a reload or a second laptop tab stays in it. */
export function localRoomMemory(storage: Storage = window.localStorage): RoomMemory {
  return {
    get() {
      try {
        const pass = JSON.parse(storage.getItem(ROOM_KEY) ?? 'null') as Partial<RoomPass> | null
        if (typeof pass?.room !== 'string' || !ROOM_CODE_PATTERN.test(pass.room)) return null
        return typeof pass.key === 'string' && ROOM_CODE_PATTERN.test(pass.key) ? { room: pass.room, key: pass.key } : { room: pass.room }
      } catch {
        return null
      }
    },
    set(pass) {
      try {
        if (pass) storage.setItem(ROOM_KEY, JSON.stringify(pass))
        else storage.removeItem(ROOM_KEY)
      } catch (error) {
        console.warn('phone link: could not remember the demo room; a reload starts a new one', error)
      }
    },
  }
}

/**
 * A `?room=` in the address (the QR code's) joins that room; it is then taken out of the address.
 * Scanning the same room's code again keeps this browser's key to it.
 */
export function takeRoomFromAddress(rooms: RoomMemory, location: Location = window.location): void {
  const params = new URLSearchParams(location.search)
  const room = params.get('room')
  if (room === null) return
  if (ROOM_CODE_PATTERN.test(room)) {
    const kept = rooms.get()
    rooms.set(kept?.room === room ? kept : { room })
  }
  else console.warn(`phone link: "${room}" in the address is not a demo room code; scan the laptop's QR code again`)
  params.delete('room')
  const search = params.toString()
  window.history.replaceState(window.history.state, '', `${location.pathname}${search ? `?${search}` : ''}${location.hash}`)
}

/** The address the QR code carries: the phone entry on this site, in this room. */
export function hostedEntryUrl(origin: string, entryPath: string, room: string): string {
  return `${origin}${entryPath}?room=${encodeURIComponent(room)}`
}
