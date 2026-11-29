/**
 * How this copy joins a phone to the laptop's demo:
 * - `local`: `npm run phone`, through the relay in the dev server, on the local network.
 * - `hosted`: a copy built with `--mode hosted` (online, or `npm run preview:hosted`), through api/relay.ts, on any network.
 * - `off`: `npm run dev` and plain builds; each browser keeps its own demo.
 */
export type LinkMode = 'local' | 'hosted' | 'off'

export const linkMode: LinkMode = import.meta.env.MODE === 'phone' ? 'local' : import.meta.env.MODE === 'hosted' ? 'hosted' : 'off'

export const phoneLinkEnabled = linkMode !== 'off'
