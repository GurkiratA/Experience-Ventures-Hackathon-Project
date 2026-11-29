/**
 * The address to put in the code. The one this page was opened on, if it is a network address;
 * otherwise the first home-network one (a phone hotspot gives the laptop 172.20.10.x).
 */
export function pickAddress(urls: readonly string[], currentHost: string): string | undefined {
  const here = urls.find((u) => hostOf(u) === currentHost)
  if (here) return here
  return [...urls].sort((a, b) => privateRank(hostOf(a)) - privateRank(hostOf(b)))[0]
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return ''
  }
}

function privateRank(host: string): number {
  if (host.startsWith('192.168.')) return 0
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return 1
  if (host.startsWith('10.')) return 2
  return 3
}

/** What the presenter reads out or types: no scheme, no trailing slash. */
export function shortAddress(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}
