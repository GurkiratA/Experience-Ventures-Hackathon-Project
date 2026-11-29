/**
 * The phone link's shared state, as pure functions: what the relay keeps (inside the dev server
 * with `npm run phone`, ./server/relayPlugin.ts; online, ./server/hostedRelay.ts), and how a
 * browser's change joins it.
 *
 * The relay holds one demo snapshot and a revision number. A browser sends its whole snapshot
 * with the revision it started from. If nobody else wrote meanwhile, it simply replaces the
 * relay's copy. If someone did (the laptop moved on while the phone sent a report), the two
 * are merged record by record against the copy both started from.
 *
 * A reset or a demo beat replaces the whole demo, so it is never merged: a browser that made
 * one wins outright, and a change made before someone else's reset is dropped. The laptop runs
 * the beats, so this keeps the laptop the source of truth.
 *
 * No imports: the dev server's config loads this file as well as the app.
 */

/** A demo snapshot, as the relay sees it: plain JSON with a few known fields. */
export type RelaySnapshot = { [key: string]: unknown }

export interface RelayState {
  rev: number
  snapshot: RelaySnapshot | null
  /** Recent snapshots by revision, so a late change can be merged against the copy it started from. */
  history: ReadonlyArray<{ rev: number; snapshot: RelaySnapshot }>
}

export interface RelayPush {
  /** The revision the browser's snapshot started from; 0 when it has never had one. */
  baseRev: number
  snapshot: RelaySnapshot
}

export type PushOutcome =
  /** Nobody wrote meanwhile, or the relay was empty: the browser's snapshot is the new state. */
  | 'replaced'
  /** Someone wrote meanwhile: both changes are kept. */
  | 'merged'
  /** The browser reset the demo or loaded a beat: its snapshot replaces everything. */
  | 'restarted'
  /** Nothing changed. */
  | 'unchanged'
  /** The change belongs to a demo that has since been reset, or to a copy too old to merge: dropped. */
  | 'stale'

export interface PushResult {
  state: RelayState
  outcome: PushOutcome
}

/** How many recent snapshots the relay keeps to merge late changes against. */
export const RELAY_HISTORY = 30

export function emptyRelayState(): RelayState {
  return { rev: 0, snapshot: null, history: [] }
}

/**
 * Which run of the demo a snapshot belongs to. A reset changes `seededAt`; a beat stamps
 * `scene.loadedAt`. The app's views follow the same signal (src/app/followReset.ts).
 */
export function demoRunOf(snapshot: RelaySnapshot): string {
  const scene = snapshot.scene as { loadedAt?: unknown } | undefined
  return `${String(snapshot.seededAt ?? '')}|${String(scene?.loadedAt ?? '')}`
}

/** Applies one browser's snapshot to the relay's state. */
export function applyPush(state: RelayState, push: RelayPush): PushResult {
  const current = state.snapshot
  if (!current) return { state: advance(state, push.snapshot), outcome: 'replaced' }
  if (same(current, push.snapshot)) return { state, outcome: 'unchanged' }
  if (push.baseRev === state.rev) return { state: advance(state, push.snapshot), outcome: 'replaced' }

  const base = state.history.find((h) => h.rev === push.baseRev)?.snapshot
  if (!base) return { state, outcome: 'stale' }
  if (demoRunOf(push.snapshot) !== demoRunOf(base)) return { state: advance(state, push.snapshot), outcome: 'restarted' }
  if (demoRunOf(current) !== demoRunOf(base)) return { state, outcome: 'stale' }

  const merged = mergeSnapshots(base, current, push.snapshot)
  if (same(current, merged)) return { state, outcome: 'unchanged' }
  return { state: advance(state, merged), outcome: 'merged' }
}

/**
 * Three-way merge: start from `theirs` (the relay's copy) and apply what `mine` changed since
 * `base`. Lists of records (each with an `id`) merge record by record: records I added are
 * added, records I changed replace theirs, records I removed are removed, and a record they
 * removed stays removed. Any other field takes my value if I changed it, else theirs.
 */
export function mergeSnapshots(base: RelaySnapshot, theirs: RelaySnapshot, mine: RelaySnapshot): RelaySnapshot {
  const out: RelaySnapshot = { ...theirs }
  for (const key of new Set([...Object.keys(base), ...Object.keys(mine)])) {
    const b = base[key]
    const m = mine[key]
    if (same(b, m)) continue
    const t = theirs[key]
    if (isRecordList(b) && isRecordList(m) && isRecordList(t)) out[key] = mergeRecords(b, t, m)
    else if (m === undefined) delete out[key]
    else out[key] = m
  }
  return out
}

type RecordWithId = { id: string }

function isRecordList(value: unknown): value is RecordWithId[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'object' && v !== null && typeof (v as RecordWithId).id === 'string')
}

function mergeRecords(base: RecordWithId[], theirs: RecordWithId[], mine: RecordWithId[]): RecordWithId[] {
  const baseById = new Map(base.map((r) => [r.id, r]))
  const mineById = new Map(mine.map((r) => [r.id, r]))
  const out: RecordWithId[] = []
  for (const record of theirs) {
    const before = baseById.get(record.id)
    const after = mineById.get(record.id)
    if (before && !after) continue // I removed it.
    out.push(after && !same(before, after) ? after : record)
  }
  const kept = new Set(out.map((r) => r.id))
  for (const record of mine) {
    if (!baseById.has(record.id) && !kept.has(record.id)) out.push(record) // I added it.
  }
  return out
}

function advance(state: RelayState, snapshot: RelaySnapshot): RelayState {
  const rev = state.rev + 1
  return { rev, snapshot, history: [...state.history, { rev, snapshot }].slice(-RELAY_HISTORY) }
}

function same(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b)
}
