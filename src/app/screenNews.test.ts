import { createLocalStore } from '@/data'
import { screenSignals } from './screenNews'

const realNow = () => new Date(2026, 10, 28, 12, 0, 0)
const fresh = () => createLocalStore({ storage: null, channel: null, realNow })

describe('screenSignals', () => {
  it("changes Sam's phone, and only his, when a text reaches him", async () => {
    const store = fresh()
    const before = screenSignals(store.getSnapshot())
    await store.sendCircleMessage({ motherId: 'mother-maya', memberId: 'circle-sam', reason: 'nurse-nudge', text: 'Hi Sam' })
    const after = screenSignals(store.getSnapshot())
    expect(after.circle).not.toBe(before.circle)
    expect(after.mother).toBe(before.mother)
    expect(after.nurse).toBe(before.nurse)
  })

  it("changes Maya's phone when her nurse replies, and the nurse's screen when Maya asks", async () => {
    const store = fresh()
    const start = screenSignals(store.getSnapshot())
    await store.sendNurseMessage({ motherId: 'mother-maya', from: 'mother', text: 'Is this normal?' })
    const asked = screenSignals(store.getSnapshot())
    expect(asked.nurse).not.toBe(start.nurse)
    expect(asked.mother).toBe(start.mother)

    await store.sendNurseMessage({ motherId: 'mother-maya', from: 'nurse', nurseId: 'nurse-priya', text: 'Yes, rest.' })
    const replied = screenSignals(store.getSnapshot())
    expect(replied.mother).not.toBe(asked.mother)
    expect(replied.circle).toBe(asked.circle)
  })
})
