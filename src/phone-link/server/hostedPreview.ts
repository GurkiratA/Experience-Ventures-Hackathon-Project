import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { HOSTED_RELAY_PATH } from '../relayProtocol.js'
import { hostedRelayFromEnv } from './hostedRelay.js'

/** Requests over this size are refused before they are read (the handler's own limit is a little lower). */
const MAX_BODY_BYTES = 4_500_000

/**
 * `npm run preview:hosted`: the built hosted copy with the same relay handler Vercel runs
 * (api/relay.ts), so the online setup can be tried on one machine. Rooms live in memory unless
 * Redis variables are set; `VELA_RELAY_STORE=none` tries the copy with sharing not set up.
 */
export function hostedRelayPreview(): Plugin {
  return {
    name: 'vela-hosted-relay-preview',
    configurePreviewServer(server) {
      const env = { ...process.env, VELA_RELAY_STORE: process.env.VELA_RELAY_STORE ?? 'memory' }
      const handle = hostedRelayFromEnv(env)
      server.middlewares.use((req, res, next) => {
        if ((req.url ?? '').split('?')[0] !== HOSTED_RELAY_PATH) return next()
        void serve(req, res).catch((error: unknown) => {
          console.error('phone link: the local hosted relay failed', error)
          if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' })
          res.end(`phone link: the local hosted relay failed: ${error instanceof Error ? error.message : String(error)}`)
        })
      })

      async function serve(req: IncomingMessage, res: ServerResponse) {
        const body = req.method === 'POST' ? await readBody(req) : undefined
        const request = new Request(new URL(req.url ?? '/', 'http://localhost'), {
          method: req.method ?? 'GET',
          ...(body === undefined ? {} : { body }),
        })
        const response = await handle(request)
        res.writeHead(response.status, Object.fromEntries(response.headers))
        res.end(await response.text())
      }
    },
  }
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error(`a request larger than ${MAX_BODY_BYTES} bytes`))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}
