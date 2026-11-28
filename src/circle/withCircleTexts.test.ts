import { addDays } from '@/lib/dates'
import { DEMO_IDS, createLocalStore, messagesForMember } from '@/data'
import { createStoreSender, type TextSender } from './sender'
import { withCircleTexts } from './withCircleTexts'

const realNow = () => new Date(2026, 10, 28, 20, 0)

function setup(opts: { failing?: boolean } = {}) {
  const inner = createLocalStore({ storage: null, channel: null, realNow, writesCircleTexts: false })
  const standIn = createStoreSender(inner)
  const send = vi.fn<TextSender['send']>((text) => (opts.failing ? Promise.reject(new Error('no signal')) : standIn.send(text)))
  const store = withCircleTexts(inner, { send })
  return { store, send }
}

const seededTexts = (store: ReturnType<typeof setup>['store'], memberId: string) =>
  messagesForMember(store.getSnapshot(), memberId).filter((m) => m.reason !== 'welcome')

describe('every circle text goes through the one sender', () => {
  it('two missed days: Sam gets one text through the sender, Nadia none', async () => {
    const { store, send } = setup()
    await store.advanceDay()
    expect(send).not.toHaveBeenCalled()
    await store.advanceDay()
    expect(send).toHaveBeenCalledTimes(1)
    expect(send.mock.calls[0]?.[0]).toMatchObject({ memberId: DEMO_IDS.sam, reason: 'missed-check-ins' })
    expect(seededTexts(store, DEMO_IDS.sam).map((m) => m.reason)).toEqual(['missed-check-ins'])
    expect(seededTexts(store, DEMO_IDS.nadia)).toEqual([])
    await store.advanceDay()
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('a run of low check-ins: a gentle note to Sam only', async () => {
    const { store, send } = setup()
    for (let i = 0; i < 3; i++) {
      await store.submitCheckIn({ motherId: DEMO_IDS.maya, answer: 'not-fine' })
      if (i < 2) await store.advanceDay()
    }
    expect(send.mock.calls.map(([t]) => [t.memberId, t.reason])).toEqual([[DEMO_IDS.sam, 'low-mood-run']])
    expect(seededTexts(store, DEMO_IDS.nadia)).toEqual([])
  })

  it('a missed day recorded directly also nudges', async () => {
    const { store, send } = setup()
    const yesterday = store.getSnapshot().checkIns.filter((c) => c.motherId === DEMO_IDS.maya).at(-1)!.date
    await store.recordMissedCheckIn({ motherId: DEMO_IDS.maya, date: addDays(yesterday, 1) })
    expect(send).not.toHaveBeenCalled()
    await store.recordMissedCheckIn({ motherId: DEMO_IDS.maya, date: addDays(yesterday, 2) })
    expect(send.mock.calls.map(([t]) => t.reason)).toEqual(['missed-check-ins'])
  })

  it("a nurse's nudge: one text per person who agreed to go-quiet texts, none to anyone else", async () => {
    const { store, send } = setup()
    await store.updateCircleConsent({ memberId: DEMO_IDS.sam, consent: { nudgeIfQuiet: true } })
    await store.updateCircleConsent({ memberId: DEMO_IDS.nadia, consent: { nudgeIfQuiet: false, canBeAskedToHelp: true } })
    await store.nudgeCircle({ motherId: DEMO_IDS.maya, nurseId: DEMO_IDS.priya, wording: 'check-in' })
    expect(send.mock.calls.map(([t]) => [t.memberId, t.reason])).toEqual([[DEMO_IDS.sam, 'nurse-nudge']])
    expect(send.mock.calls[0]![0].text).toBe('Hi Sam, Nurse Priya here. Maya could use a check-in today.')
    expect(seededTexts(store, DEMO_IDS.sam).map((m) => m.reason)).toEqual(['nurse-nudge'])
    expect(seededTexts(store, DEMO_IDS.nadia)).toEqual([])
  })

  it('a contact the nurse added gets a welcome that does not say she added them', async () => {
    const { store, send } = setup()
    await store.addCircleMember({
      motherId: DEMO_IDS.maya,
      name: 'Lee',
      relationship: 'other',
      phone: '',
      consent: { nudgeIfQuiet: true },
      addedBy: 'nurse',
    })
    const text = send.mock.calls[0]![0].text
    expect(text).toBe("Hi Lee, you're Maya's contact for the six weeks after her baby's birth. If she could use a hand, you'll get a text here.")
    expect(text).not.toMatch(/added you/)
  })

  it('adding someone sends one welcome text, and they start with nothing shared', async () => {
    const { store, send } = setup()
    const lee = await store.addCircleMember({ motherId: DEMO_IDS.maya, name: 'Lee', relationship: 'friend', phone: '555-0199' })
    expect(lee.consent).toEqual({ nudgeIfQuiet: false, seesCheckInStatus: false, shareMood: false, canBeAskedToHelp: false })
    expect(send.mock.calls.map(([t]) => [t.memberId, t.reason])).toEqual([[lee.id, 'welcome']])
    expect(messagesForMember(store.getSnapshot(), lee.id)).toHaveLength(1)
  })

  it('a text that fails to send never loses her check-in, and the failure is named', async () => {
    const { store } = setup({ failing: true })
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await store.advanceDay()
    await store.advanceDay()
    await store.submitCheckIn({ motherId: DEMO_IDS.maya, answer: 'fine' })
    expect(store.getSnapshot().checkIns.filter((c) => c.motherId === DEMO_IDS.maya).at(-1)?.status).toBe('fine')
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining(`circle: could not send the "missed-check-ins" text to circle member "${DEMO_IDS.sam}"`),
      expect.any(Error),
    )
    error.mockRestore()
  })
})
