/**
 * A stand-in for the Upstash REST API, for tests: the Redis commands the room store uses,
 * with expiry on a clock the test controls. Not used by the app.
 */
export class FakeUpstash {
  readonly url = 'https://fake-upstash.test'
  readonly token = 'test-token'
  /** Requests answered; set `down` to make every request fail as if the store were unreachable. */
  requests = 0
  down = false
  private strings = new Map<string, string>()
  private hashes = new Map<string, Map<string, string>>()
  private expiry = new Map<string, number>()

  constructor(private now: () => number = Date.now) {}

  fetch: typeof fetch = async (input, init) => {
    if (this.down) throw new TypeError('fetch failed')
    this.requests++
    const url = String(input)
    if (url !== `${this.url}/pipeline`) return new Response('not found', { status: 404 })
    if (new Headers(init?.headers).get('Authorization') !== `Bearer ${this.token}`) return new Response('{"error":"Unauthorized"}', { status: 401 })
    const commands = JSON.parse(String(init?.body)) as Array<Array<string | number>>
    const replies = commands.map((command) => {
      try {
        return { result: this.run(command.map(String)) }
      } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) }
      }
    })
    return new Response(JSON.stringify(replies), { status: 200 })
  }

  /** Keys that exist now, for checking nothing is left without an end. */
  keys(): string[] {
    this.sweep()
    return [...this.strings.keys(), ...this.hashes.keys()]
  }

  ttl(key: string): number | undefined {
    return this.expiry.get(key)
  }

  private sweep() {
    for (const [key, at] of this.expiry) {
      if (at <= this.now()) {
        this.strings.delete(key)
        this.hashes.delete(key)
        this.expiry.delete(key)
      }
    }
  }

  private hash(key: string, make: boolean): Map<string, string> | undefined {
    let h = this.hashes.get(key)
    if (!h && make) this.hashes.set(key, (h = new Map()))
    return h
  }

  private run([name, key = '', ...args]: string[]): unknown {
    this.sweep()
    switch (name) {
      case 'HSET': {
        const h = this.hash(key, true)!
        for (let i = 0; i < args.length; i += 2) h.set(args[i]!, args[i + 1]!)
        return args.length / 2
      }
      case 'HSETNX': {
        const h = this.hash(key, true)!
        if (h.has(args[0]!)) return 0
        h.set(args[0]!, args[1]!)
        return 1
      }
      case 'HGET':
        return this.hash(key, false)?.get(args[0]!) ?? null
      case 'HMGET':
        return args.map((field) => this.hash(key, false)?.get(field) ?? null)
      case 'HINCRBY': {
        const h = this.hash(key, true)!
        const next = Number(h.get(args[0]!) ?? 0) + Number(args[1])
        h.set(args[0]!, String(next))
        return next
      }
      case 'HDEL': {
        const h = this.hash(key, false)
        return args.filter((field) => h?.delete(field)).length
      }
      case 'PEXPIRE':
        if (!this.has(key)) return 0
        this.expiry.set(key, this.now() + Number(args[0]))
        return 1
      case 'SET': {
        if (args.includes('NX') && this.has(key)) return null
        this.strings.set(key, args[0]!)
        const px = args.indexOf('PX')
        if (px >= 0) this.expiry.set(key, this.now() + Number(args[px + 1]))
        return 'OK'
      }
      case 'GET':
        return this.strings.get(key) ?? null
      case 'INCR': {
        const next = Number(this.strings.get(key) ?? 0) + 1
        this.strings.set(key, String(next))
        return next
      }
      case 'DEL': {
        const had = this.has(key)
        this.strings.delete(key)
        this.hashes.delete(key)
        this.expiry.delete(key)
        return had ? 1 : 0
      }
      default:
        throw new Error(`ERR unknown command '${name}' in the fake`)
    }
  }

  private has(key: string): boolean {
    return this.strings.has(key) || this.hashes.has(key)
  }
}
