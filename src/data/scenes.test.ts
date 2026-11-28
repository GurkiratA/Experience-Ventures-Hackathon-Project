import { createAppStore } from '@/app/appStore'
import { addDays, toIsoDate } from '@/lib/dates'
import { createLocalStore } from './localStore'
import { SCENE_BLEEDING, SCENE_CHECK_IN, SCENE_IDS, isSceneId } from './scenes'
import { DEMO_IDS } from './seed'
import { dayFor, motherById } from './selectors'
import type { DemoStore } from './store'

// Each call is a millisecond later, so every write has its own time, as it does live.
let tick = 0
const realNow = () => new Date(2026, 10, 28, 12, 0, 0, tick++)

const memoryStore = () => createLocalStore({ storage: null, channel: null, realNow })
const day9 = () => toIsoDate(new Date(2026, 10, 28, 12))
const mayaCheckIns = (store: DemoStore) => store.getSnapshot().checkIns.filter((c) => c.motherId === DEMO_IDS.maya)
const mayaDay = (store: DemoStore) => dayFor(motherById(store.getSnapshot(), DEMO_IDS.maya)!, toIsoDate(store.now()))

describe('isSceneId', () => {
  it('knows the six scenes and nothing else', () => {
    expect(SCENE_IDS).toHaveLength(6)
    for (const id of SCENE_IDS) expect(isSceneId(id)).toBe(true)
    expect(isSceneId('other')).toBe(false)
    expect(isSceneId(undefined)).toBe(false)
  })
})

describe('loadScene', () => {
  it.each(['setup', 'check-in'] as const)('%s is the plain seed: Maya on day 9 with today open', async (id) => {
    const store = memoryStore()
    await store.loadScene(id)
    const s = store.getSnapshot()
    expect(s.scene?.id).toBe(id)
    expect(s.clock.dayOffset).toBe(0)
    expect(mayaDay(store)).toBe(9)
    expect(mayaCheckIns(store).some((c) => c.date === day9())).toBe(false)
    expect(s.reports.some((r) => r.motherId === DEMO_IDS.maya && toIsoDate(new Date(r.submittedAt)) === day9())).toBe(false)
  })

  it('bleeding: beat 2 is done (her guided check-in came out fine) and no report yet', async () => {
    const store = memoryStore()
    await store.loadScene('bleeding')
    const today = mayaCheckIns(store).find((c) => c.date === day9())
    expect(today?.answers).toEqual(SCENE_CHECK_IN)
    expect(today?.status).toBe('fine')
    expect(store.getSnapshot().reports.some((r) => r.motherId === DEMO_IDS.maya && toIsoDate(new Date(r.submittedAt)) === day9())).toBe(false)
  })

  it('nurse: Maya reported a clot today, was told to contact her care team, and tapped call', async () => {
    const store = memoryStore()
    await store.loadScene('nurse')
    const report = store
      .getSnapshot()
      .reports.find((r) => r.motherId === DEMO_IDS.maya && r.kind === 'bleeding' && toIsoDate(new Date(r.submittedAt)) === day9())
    expect(report).toBeDefined()
    expect(report?.kind === 'bleeding' && report.answers).toEqual(SCENE_BLEEDING)
    expect(report?.result.outcome).toBe('contact-care-team')
    expect(report?.callTappedAt).toBeDefined()
  })

  it('quiet: three days on, fine on day 9, missed 10 and 11, and Sam has been nudged', async () => {
    const store = createAppStore({ storage: null, channel: null, realNow })
    await store.loadScene('quiet')
    const s = store.getSnapshot()
    expect(s.clock.dayOffset).toBe(3)
    expect(mayaDay(store)).toBe(12)
    const statusOn = (offset: number) => mayaCheckIns(store).find((c) => c.date === addDays(day9(), offset))?.status
    expect(statusOn(0)).toBe('fine')
    expect(statusOn(1)).toBe('missed')
    expect(statusOn(2)).toBe('missed')
    expect(s.messages.some((m) => m.memberId === DEMO_IDS.sam && m.reason !== 'welcome')).toBe(true)
  })

  it('ask: Maya checked in fine today', async () => {
    const store = memoryStore()
    await store.loadScene('ask')
    expect(store.getSnapshot().clock.dayOffset).toBe(0)
    expect(mayaCheckIns(store).find((c) => c.date === day9())?.status).toBe('fine')
  })

  it('stamps the scene and when it was loaded; reset removes it', async () => {
    const store = memoryStore()
    await store.loadScene('ask')
    const first = store.getSnapshot().scene
    expect(first?.id).toBe('ask')
    expect(Number.isNaN(Date.parse(first!.loadedAt))).toBe(false)
    await store.loadScene('ask')
    expect(store.getSnapshot().scene?.loadedAt).not.toBe(first?.loadedAt)
    await store.reset()
    expect(store.getSnapshot().scene).toBeUndefined()
    expect('scene' in store.getSnapshot()).toBe(false)
  })

  it('replaces what was there: a scene starts from the seed, not from the last scene', async () => {
    const store = memoryStore()
    await store.loadScene('quiet')
    await store.loadScene('ask')
    expect(store.getSnapshot().clock.dayOffset).toBe(0)
    expect(mayaCheckIns(store).filter((c) => c.date > day9())).toEqual([])
  })

  it('is one write per load', async () => {
    const store = memoryStore()
    const listener = vi.fn()
    store.subscribe(listener)
    await store.loadScene('quiet')
    expect(listener).toHaveBeenCalledTimes(1)
    await store.loadScene('nurse')
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('is one write per load with the circle sender too', async () => {
    const store = createAppStore({ storage: null, channel: null, realNow })
    const listener = vi.fn()
    store.subscribe(listener)
    await store.loadScene('quiet')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('saves to localStorage so another tab reads the same scene', async () => {
    const a = createLocalStore({ storage: localStorage, channel: null, realNow })
    await a.loadScene('nurse')
    const b = createLocalStore({ storage: localStorage, channel: null, realNow })
    expect(b.getSnapshot().scene).toEqual(a.getSnapshot().scene)
    expect(b.getSnapshot().reports).toEqual(a.getSnapshot().reports)
  })
})
