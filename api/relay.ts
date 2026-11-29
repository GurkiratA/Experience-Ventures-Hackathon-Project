/// <reference types="node" />
import { hostedRelayFromEnv } from '../src/phone-link/server/hostedRelay.js'

/**
 * The phone link's relay on Vercel: shares one demo between the laptop and a phone on any network.
 * Needs a Redis store on the project (DEMO.md, "Putting it online"); without one it answers that
 * sharing is not set up, and each browser keeps its own demo.
 */
const handle = hostedRelayFromEnv(process.env)

export function GET(request: Request): Promise<Response> {
  return handle(request)
}

export function POST(request: Request): Promise<Response> {
  return handle(request)
}
