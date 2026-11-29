import { createSeed } from '@/data'
import { RELAY_HISTORY, applyPush, demoRunOf, emptyRelayState, mergeSnapshots, type RelaySnapshot, type RelayState } from './relayMerge'

const T0 = new Date('2026-11-29T10:00:00Z')

/** A demo snapshot as the store writes it, plain JSON. */
function seed(at = T0): RelaySnapshot {
  return JSON.parse(JSON.stringify(createSeed(at))) as RelaySnapshot
}

function withRecord(s: RelaySnapshot, key: string, record: { id: string } & Record<string, unknown>): RelaySnapshot {
  return { ...s, [key]: [...(s[key] as unknown[]), record] }
}

function ids(s: RelaySnapshot | null, key: string): string[] {
  return ((s?.[key] ?? []) as Array<{ id: string }>).map((r) => r.id)
}

const report = (id: string, extra: Record<string, unknown> = {}) => ({ id, motherId: 'mother-maya', kind: 'bleeding', ...extra })
const action = (id: string) => ({ id, motherId: 'mother-maya', kind: 'called' })

/** The laptop joins an empty relay with its demo: rev 1. */
function started(snapshot = seed()): RelayState {
  return applyPush(emptyRelayState(), { baseRev: 0, snapshot }).state
}

describe('applyPush', () => {
  it('takes the first snapshot into an empty relay', () => {
    const s = seed()
    const { state, outcome } = applyPush(emptyRelayState(), { baseRev: 0, snapshot: s })
    expect(outcome).toBe('replaced')
    expect(state.rev).toBe(1)
    expect(state.snapshot).toEqual(s)
  })

  it('replaces the relay copy when nobody else wrote meanwhile', () => {
    const state = started()
    const next = withRecord(state.snapshot!, 'reports', report('r-phone'))
    const result = applyPush(state, { baseRev: 1, snapshot: next })
    expect(result.outcome).toBe('replaced')
    expect(result.state.rev).toBe(2)
    expect(ids(result.state.snapshot, 'reports')).toContain('r-phone')
  })

  it('does not move the revision for a snapshot the relay already has', () => {
    const state = started()
    const result = applyPush(state, { baseRev: 0, snapshot: structuredClone(state.snapshot!) })
    expect(result.outcome).toBe('unchanged')
    expect(result.state).toBe(state)
  })

  it('keeps both changes when the phone sends a report while the laptop wrote something else', () => {
    const start = started()
    const laptop = applyPush(start, { baseRev: 1, snapshot: withRecord(start.snapshot!, 'nurseActions', action('a-laptop')) }).state
    const phone = withRecord(start.snapshot!, 'reports', report('r-phone', { measurement: { photo: { dataUrl: 'data:image/jpeg;base64,AAAA' } } }))

    const { state, outcome } = applyPush(laptop, { baseRev: 1, snapshot: phone })
    expect(outcome).toBe('merged')
    expect(state.rev).toBe(3)
    expect(ids(state.snapshot, 'nurseActions')).toContain('a-laptop')
    expect(ids(state.snapshot, 'reports')).toContain('r-phone')
    const sent = (state.snapshot!.reports as Array<{ id: string; measurement?: unknown }>).find((r) => r.id === 'r-phone')
    expect(sent?.measurement).toEqual({ photo: { dataUrl: 'data:image/jpeg;base64,AAAA' } })
  })

  it('drops a change made before the laptop reset the demo', () => {
    const start = started()
    const reset = applyPush(start, { baseRev: 1, snapshot: seed(new Date('2026-11-29T10:05:00Z')) }).state
    const phone = withRecord(start.snapshot!, 'reports', report('r-old'))

    const { state, outcome } = applyPush(reset, { baseRev: 1, snapshot: phone })
    expect(outcome).toBe('stale')
    expect(state).toBe(reset)
    expect(ids(state.snapshot, 'reports')).not.toContain('r-old')
  })

  it('drops a change made before the laptop loaded a beat', () => {
    const start = started()
    const beat = { ...start.snapshot!, scene: { id: 'bleeding', loadedAt: '2026-11-29T10:06:00Z' } }
    const loaded = applyPush(start, { baseRev: 1, snapshot: beat }).state
    const phone = withRecord(start.snapshot!, 'reports', report('r-old'))

    expect(applyPush(loaded, { baseRev: 1, snapshot: phone }).outcome).toBe('stale')
  })

  it('lets a reset win outright even when the relay moved on meanwhile', () => {
    const start = started()
    const moved = applyPush(start, { baseRev: 1, snapshot: withRecord(start.snapshot!, 'reports', report('r-phone')) }).state
    const fresh = seed(new Date('2026-11-29T10:10:00Z'))

    const { state, outcome } = applyPush(moved, { baseRev: 1, snapshot: fresh })
    expect(outcome).toBe('restarted')
    expect(state.snapshot).toEqual(fresh)
    expect(ids(state.snapshot, 'reports')).not.toContain('r-phone')
  })

  it('drops a change from a browser that never had the relay copy (a phone that worked offline from the start)', () => {
    const state = started()
    const phone = withRecord(seed(new Date('2026-11-28T09:00:00Z')), 'reports', report('r-offline'))
    const result = applyPush(state, { baseRev: 0, snapshot: phone })
    expect(result.outcome).toBe('stale')
    expect(result.state).toBe(state)
  })

  it('merges a change made offline once the phone is back, against the copy it last had', () => {
    const start = started()
    const later = applyPush(start, { baseRev: 1, snapshot: withRecord(start.snapshot!, 'nurseActions', action('a-1')) }).state
    const phone = withRecord(start.snapshot!, 'reports', report('r-offline'))
    const { state, outcome } = applyPush(later, { baseRev: 1, snapshot: phone })
    expect(outcome).toBe('merged')
    expect(ids(state.snapshot, 'reports')).toContain('r-offline')
    expect(ids(state.snapshot, 'nurseActions')).toContain('a-1')
  })

  it('keeps only the recent history to merge against', () => {
    let state = started()
    for (let i = 0; i < RELAY_HISTORY + 5; i++) {
      state = applyPush(state, { baseRev: state.rev, snapshot: withRecord(state.snapshot!, 'nurseActions', action(`a-${i}`)) }).state
    }
    expect(state.history).toHaveLength(RELAY_HISTORY)
    expect(state.history.at(-1)?.rev).toBe(state.rev)
  })
})

describe('mergeSnapshots', () => {
  const base: RelaySnapshot = {
    seededAt: 's',
    clock: { dayOffset: 0 },
    circle: [{ id: 'sam', name: 'Sam' }, { id: 'nadia', name: 'Nadia' }],
  }

  it('applies my edit to a record and keeps their new record', () => {
    const theirs = { ...base, circle: [...(base.circle as object[]), { id: 'omar', name: 'Omar' }] }
    const mine = { ...base, circle: [{ id: 'sam', name: 'Sam K.' }, { id: 'nadia', name: 'Nadia' }] }
    expect(mergeSnapshots(base, theirs, mine).circle).toEqual([
      { id: 'sam', name: 'Sam K.' },
      { id: 'nadia', name: 'Nadia' },
      { id: 'omar', name: 'Omar' },
    ])
  })

  it('removes a record I removed, and does not bring back one they removed', () => {
    const theirs = { ...base, circle: [{ id: 'sam', name: 'Sam' }] }
    const mine = { ...base, circle: [{ id: 'nadia', name: 'Nadia' }] }
    expect(mergeSnapshots(base, theirs, mine).circle).toEqual([])
  })

  it('takes my value for a field I changed and theirs for one I did not', () => {
    const theirs = { ...base, clock: { dayOffset: 0 }, note: 'theirs' }
    const mine = { ...base, clock: { dayOffset: 1 } }
    expect(mergeSnapshots(base, theirs, mine)).toMatchObject({ clock: { dayOffset: 1 }, note: 'theirs' })
  })

  it('removes a field I removed', () => {
    const withScene = { ...base, carried: { a: 1 } }
    const mine = { ...base }
    expect(mergeSnapshots(withScene, withScene, mine)).not.toHaveProperty('carried')
  })
})

describe('demoRunOf', () => {
  it('changes on a reset and on a beat, and on nothing else', () => {
    const s = seed()
    expect(demoRunOf(s)).toBe(demoRunOf(withRecord(s, 'reports', report('r'))))
    expect(demoRunOf(s)).not.toBe(demoRunOf(seed(new Date('2026-11-30T10:00:00Z'))))
    expect(demoRunOf(s)).not.toBe(demoRunOf({ ...s, scene: { id: 'bleeding', loadedAt: 'x' } }))
  })
})
