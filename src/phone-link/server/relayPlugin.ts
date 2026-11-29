import type { IncomingMessage, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { networkInterfaces } from 'node:os'
import type { Plugin, ViteDevServer } from 'vite'
import { applyPush, emptyRelayState, type RelayPush, type RelayState } from '../relayMerge.ts'
import { RELAY_PATHS, type RelayEvent, type RelayInfo, type RelayPushReply, type RelayRole } from '../relayProtocol.ts'

/** A sent photo is at most 100 KB and the store keeps 12, so a whole snapshot stays well under this. */
const MAX_BODY_BYTES = 8 * 1024 * 1024
/** A comment line this often keeps idle connections open through phones and Wi-Fi gear. */
const HEARTBEAT_MS = 15_000

interface Client {
  id: string
  role: RelayRole
  res: ServerResponse
}

/**
 * The phone link's relay, inside the dev server and only in phone mode (`npm run phone`).
 * Every browser on the local network gets one shared demo: each holds a server-sent events
 * stream for changes and posts its own. State lives in memory; restarting the server forgets
 * it, and the laptop sends its copy again when it reconnects.
 */
export function phoneRelay(): Plugin {
  return {
    name: 'vela-phone-relay',
    apply: 'serve',
    configureServer(server) {
      const relay = createRelay(server)
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0]
        if (path === RELAY_PATHS.events && req.method === 'GET') return relay.events(req, res)
        if (path === RELAY_PATHS.push && req.method === 'POST') return void relay.push(req, res)
        if (path === RELAY_PATHS.info && req.method === 'GET') return relay.info(res)
        next()
      })
    },
  }
}

function createRelay(server: ViteDevServer) {
  let state: RelayState = emptyRelayState()
  const clients = new Map<string, Client>()
  const log = (message: string) => server.config.logger.info(`[phone link] ${message}`, { timestamp: true })

  const phones = () => [...clients.values()].filter((c) => c.role === 'phone').length

  function send(client: Client, event: RelayEvent) {
    client.res.write(`data: ${JSON.stringify(event)}\n\n`)
  }

  function broadcast(event: RelayEvent, except?: string) {
    for (const client of clients.values()) if (client.id !== except) send(client, event)
  }

  return {
    events(req: IncomingMessage, res: ServerResponse) {
      const params = new URL(req.url ?? '', 'http://relay').searchParams
      const id = params.get('client') ?? ''
      const role: RelayRole = params.get('role') === 'phone' ? 'phone' : 'laptop'
      if (!id) {
        res.writeHead(400, { 'Content-Type': 'text/plain' }).end('phone link: events need ?client=<id>')
        return
      }
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' })
      clients.get(id)?.res.end()
      const client: Client = { id, role, res }
      clients.set(id, client)
      send(client, { type: 'state', rev: state.rev, snapshot: state.snapshot })
      broadcast({ type: 'peers', phones: phones() })
      if (role === 'phone') log(`a phone connected (${phones()} now)`)

      const heartbeat = setInterval(() => res.write(': still here\n\n'), HEARTBEAT_MS)
      req.on('close', () => {
        clearInterval(heartbeat)
        if (clients.get(id) !== client) return
        clients.delete(id)
        broadcast({ type: 'peers', phones: phones() })
        if (role === 'phone') log(`a phone left (${phones()} now)`)
      })
    },

    async push(req: IncomingMessage, res: ServerResponse) {
      let body: { client?: string } & Partial<RelayPush>
      try {
        body = JSON.parse(await readBody(req)) as typeof body
      } catch (error) {
        const message = `phone link: could not read a change: ${error instanceof Error ? error.message : String(error)}`
        server.config.logger.warn(message)
        res.writeHead(400, { 'Content-Type': 'text/plain' }).end(message)
        return
      }
      if (typeof body.baseRev !== 'number' || typeof body.snapshot !== 'object' || body.snapshot === null) {
        res.writeHead(400, { 'Content-Type': 'text/plain' }).end('phone link: a change needs baseRev and snapshot')
        return
      }
      const result = applyPush(state, { baseRev: body.baseRev, snapshot: body.snapshot })
      state = result.state
      const changed = result.outcome !== 'unchanged' && result.outcome !== 'stale'
      if (changed) broadcast({ type: 'state', rev: state.rev, snapshot: state.snapshot }, body.client)
      if (result.outcome === 'stale') log('dropped a change made before the demo was reset or a beat was loaded')
      const reply: RelayPushReply = {
        rev: state.rev,
        outcome: result.outcome,
        // The sender already has what it sent; it needs the relay's copy only when that differs.
        ...(result.outcome === 'replaced' || result.outcome === 'restarted' ? {} : { snapshot: state.snapshot }),
      }
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(reply))
    },

    info(res: ServerResponse) {
      const info: RelayInfo = { urls: networkUrls(server), phones: phones(), rev: state.rev }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' }).end(JSON.stringify(info))
    },
  }
}

/**
 * The laptop's addresses on the local network right now. Read live rather than from the start-up
 * banner, so joining the phone's hotspot after `npm run phone` started shows the new address.
 */
function networkUrls(server: ViteDevServer): string[] {
  const address = server.httpServer?.address() as AddressInfo | string | null | undefined
  const port = typeof address === 'object' && address ? address.port : server.config.server.port
  const urls: string[] = []
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list ?? []) {
      if (net.family === 'IPv4' && !net.internal) urls.push(`http://${net.address}:${port}/`)
    }
  }
  return urls
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error(`larger than ${MAX_BODY_BYTES} bytes`))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}
