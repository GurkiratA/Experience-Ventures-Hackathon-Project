import { DEMO_IDS, createLocalStore, latestNurseActionForMother } from '@/data'
import { buildNurseQueue } from '@/rules'
import { recordNurseAction } from './recordAction'

const realNow = () => new Date(2026, 10, 28, 20, 0)
const makeStore = () => createLocalStore({ storage: null, channel: null, realNow })

describe('recordNurseAction', () => {
  it('answers every open report, with her message once, and saves who and when', async () => {
    const store = makeStore()
    const b = await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' } })
    const h = await store.submitHeadacheReport({ motherId: DEMO_IDS.maya, answers: { worseThanUsual: 'not-sure', visionChanged: 'no', painRelief: 'helped' } })
    const saved = await recordNurseAction(store, {
      motherId: DEMO_IDS.maya,
      nurseId: DEMO_IDS.priya,
      kind: 'called',
      note: 'Spoke with her',
      noteToMother: 'Nurse Priya spoke with you.',
      reportIds: [b.id, h.id],
    })
    expect(saved.map((a) => a.reportId)).toEqual([b.id, h.id])
    expect(saved.map((a) => a.noteToMother)).toEqual(['Nurse Priya spoke with you.', undefined])
    expect(saved.every((a) => a.nurseId === DEMO_IDS.priya && a.at === store.now().toISOString())).toBe(true)

    const s = store.getSnapshot()
    expect(latestNurseActionForMother(s, DEMO_IDS.maya)?.noteToMother).toBe('Nurse Priya spoke with you.')
    const maya = buildNurseQueue({ ...s, today: '2026-11-28' }).find((e) => e.mother.id === DEMO_IDS.maya)
    expect(maya?.openReport).toBeUndefined()
  })

  it('leaves reports open when the decision answers none, and can stay off her screen', async () => {
    const store = makeStore()
    const b = await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' } })
    const [action] = await recordNurseAction(store, { motherId: DEMO_IDS.maya, nurseId: DEMO_IDS.priya, kind: 'reviewed', reportIds: [] })
    expect(action?.reportId).toBeUndefined()
    expect(action && 'noteToMother' in action).toBe(false)
    const maya = buildNurseQueue({ ...store.getSnapshot(), today: '2026-11-28' }).find((e) => e.mother.id === DEMO_IDS.maya)
    expect(maya?.openReport?.id).toBe(b.id)
  })
})
