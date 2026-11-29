import { toIsoDate } from '@/lib/dates'
import { CHANNEL_NAME, MAX_KEPT_PHOTOS, STORAGE_KEY, createLocalStore } from './localStore'
import { DEMO_IDS } from './seed'
import {
  dayFor,
  hasUnreadNurseReply,
  latestNudgeForMember,
  latestNurseActionForMother,
  messagesForMember,
  motherById,
  nurseThreadFor,
  unansweredMessageFor,
} from './selectors'

const realNow = () => new Date(2026, 10, 28, 20, 0)
const channels: BroadcastChannel[] = []
function makeStore(opts: { channel?: boolean } = {}) {
  let channel: BroadcastChannel | null = null
  if (opts.channel) {
    channel = new BroadcastChannel(CHANNEL_NAME)
    channels.push(channel)
  }
  return createLocalStore({ storage: localStorage, channel, realNow })
}
afterEach(() => {
  for (const c of channels.splice(0)) c.close()
})

describe('local store: seed', () => {
  it('starts the demo story: Maya on day 9 after a C-section, partner Sam, nurse Priya', () => {
    const store = makeStore()
    const s = store.getSnapshot()
    const maya = motherById(s, DEMO_IDS.maya)!
    expect(maya.name).toBe('Maya R.')
    expect(maya.birthType).toBe('c-section')
    expect(dayFor(maya, toIsoDate(store.now()))).toBe(9)
    expect(s.circle.find((c) => c.id === DEMO_IDS.sam)?.relationship).toBe('partner')
    expect(s.nurses[0]?.name).toBe('Priya')
    expect(s.mothers.length).toBeGreaterThan(3)
    expect(s.checkIns.some((c) => c.motherId === maya.id && c.date === toIsoDate(store.now()))).toBe(false)
  })

  it('saves to localStorage and loads it back', () => {
    const a = makeStore()
    const b = makeStore()
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull()
    expect(b.getSnapshot().seededAt).toBe(a.getSnapshot().seededAt)
  })

  it('replaces unreadable saved data with the seed', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(makeStore().getSnapshot().mothers.length).toBeGreaterThan(0)
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('local store: writes', () => {
  it('runs the rules when she submits a bleeding report and keeps what she was shown', async () => {
    const store = makeStore()
    const report = await store.submitBleedingReport({
      motherId: DEMO_IDS.maya,
      answers: { clot: 'none', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'neither' },
    })
    expect(report.result.outcome).toBe('contact-care-team')
    expect(store.getSnapshot().reports.find((r) => r.id === report.id)?.result.outcome).toBe('contact-care-team')
  })

  it('runs the headache rules', async () => {
    const store = makeStore()
    const report = await store.submitHeadacheReport({
      motherId: DEMO_IDS.maya,
      answers: { worseThanUsual: 'yes', visionChanged: 'no', painRelief: 'not-tried' },
    })
    expect(report.result.outcome).toBe('contact-care-team')
  })

  it('records when she taps the call button on a report screen, keeping the first tap', async () => {
    const store = makeStore()
    const report = await store.submitBleedingReport({
      motherId: DEMO_IDS.maya,
      answers: { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' },
    })
    expect(report.callTappedAt).toBeUndefined()
    const tapped = await store.recordCallTapped({ reportId: report.id })
    expect(tapped.callTappedAt).toBe(store.now().toISOString())
    await store.advanceDay()
    const again = await store.recordCallTapped({ reportId: report.id })
    expect(again.callTappedAt).toBe(tapped.callTappedAt)
    await expect(store.recordCallTapped({ reportId: 'nope' })).rejects.toThrow(/report "nope" not found for call tap/)
  })

  it('keeps one check-in per day; a second answer replaces the first', async () => {
    const store = makeStore()
    await store.submitCheckIn({ motherId: DEMO_IDS.maya, answer: 'not-sure' })
    await store.submitCheckIn({ motherId: DEMO_IDS.maya, answer: 'fine' })
    const today = toIsoDate(store.now())
    const todays = store.getSnapshot().checkIns.filter((c) => c.motherId === DEMO_IDS.maya && c.date === today)
    expect(todays.map((c) => c.status)).toEqual(['fine'])
  })

  it('the mother view can read the latest nurse action addressed to her', async () => {
    const store = makeStore()
    await store.addNurseAction({ motherId: DEMO_IDS.maya, nurseId: DEMO_IDS.priya, kind: 'reviewed', note: 'internal only' })
    await store.addNurseAction({
      motherId: DEMO_IDS.maya,
      nurseId: DEMO_IDS.priya,
      kind: 'booked-visit',
      noteToMother: 'Priya booked a home visit for tomorrow at 10 a.m.',
    })
    const latest = latestNurseActionForMother(store.getSnapshot(), DEMO_IDS.maya)
    expect(latest?.kind).toBe('booked-visit')
  })

  it("her nurse's nudge texts only the people she allowed, one fixed line with no health details", async () => {
    const store = makeStore()
    await store.updateCircleConsent({ memberId: DEMO_IDS.nadia, consent: { canBeAskedToHelp: false } })
    const { action, recipients } = await store.nudgeCircle({ motherId: DEMO_IDS.maya, nurseId: DEMO_IDS.priya, wording: 'look-in' })
    expect(recipients.map((r) => r.id)).toEqual([DEMO_IDS.sam])
    expect(action).toMatchObject({ kind: 'nudged-circle', nurseId: DEMO_IDS.priya, note: 'Sam' })
    const s = store.getSnapshot()
    expect(latestNudgeForMember(s, DEMO_IDS.sam)).toMatchObject({
      reason: 'nurse-nudge',
      text: 'Hi Sam, Nurse Priya here. Can you look in on Maya today?',
    })
    expect(latestNudgeForMember(s, DEMO_IDS.nadia)).toBeUndefined()
  })

  it('refuses a nudge when she has allowed her nurse to text nobody', async () => {
    const store = makeStore()
    for (const memberId of [DEMO_IDS.sam, DEMO_IDS.nadia]) await store.updateCircleConsent({ memberId, consent: { canBeAskedToHelp: false } })
    await expect(store.nudgeCircle({ motherId: DEMO_IDS.maya, nurseId: DEMO_IDS.priya, wording: 'remind' })).rejects.toThrow(
      /has not allowed her nurse to text anyone/,
    )
  })

  it('"I\'ve checked on her" is saved on the text once, with the first time', async () => {
    const store = makeStore()
    await store.nudgeCircle({ motherId: DEMO_IDS.maya, nurseId: DEMO_IDS.priya, wording: 'check-in' })
    const nudge = latestNudgeForMember(store.getSnapshot(), DEMO_IDS.sam)!
    const first = await store.acknowledgeCircleMessage({ messageId: nudge.id })
    expect(first.acknowledgedAt).toBeDefined()
    await store.advanceDay()
    const again = await store.acknowledgeCircleMessage({ messageId: nudge.id })
    expect(again.acknowledgedAt).toBe(first.acknowledgedAt)
    await expect(store.acknowledgeCircleMessage({ messageId: 'nope' })).rejects.toThrow(/circle text "nope" not found/)
  })

  it('ask your nurse: messages are their own thread, and her newest one is unanswered until the nurse writes', async () => {
    const store = makeStore()
    const circleTexts = store.getSnapshot().messages.length
    await store.sendNurseMessage({ motherId: DEMO_IDS.maya, from: 'mother', text: '  I feel dizzy when I stand up.  ' })
    let s = store.getSnapshot()
    expect(nurseThreadFor(s, DEMO_IDS.maya).at(-1)).toMatchObject({ from: 'mother', text: 'I feel dizzy when I stand up.' })
    expect(unansweredMessageFor(s, DEMO_IDS.maya)?.text).toBe('I feel dizzy when I stand up.')
    expect(s.messages).toHaveLength(circleTexts)
    await store.sendNurseMessage({ motherId: DEMO_IDS.maya, from: 'nurse', nurseId: DEMO_IDS.priya, text: "I'll call you shortly." })
    s = store.getSnapshot()
    expect(unansweredMessageFor(s, DEMO_IDS.maya)).toBeUndefined()
    expect(nurseThreadFor(s, DEMO_IDS.maya).at(-1)).toMatchObject({ from: 'nurse', nurseId: DEMO_IDS.priya })
    await expect(store.sendNurseMessage({ motherId: DEMO_IDS.maya, from: 'mother', text: '   ' })).rejects.toThrow(/empty message/)
    await expect(store.sendNurseMessage({ motherId: DEMO_IDS.maya, from: 'nurse', text: 'Hi' })).rejects.toThrow(/nurse "" not found/)
  })

  it('marks her nurse\'s replies read when she opens Ask your nurse', async () => {
    const store = makeStore()
    expect(hasUnreadNurseReply(store.getSnapshot(), DEMO_IDS.maya)).toBe(false)
    await store.sendNurseMessage({ motherId: DEMO_IDS.maya, from: 'mother', text: 'Is this normal?' })
    expect(hasUnreadNurseReply(store.getSnapshot(), DEMO_IDS.maya)).toBe(false)
    await store.sendNurseMessage({ motherId: DEMO_IDS.maya, from: 'nurse', nurseId: DEMO_IDS.priya, text: 'Yes, it is.' })
    expect(hasUnreadNurseReply(store.getSnapshot(), DEMO_IDS.maya)).toBe(true)
    await store.markNurseMessagesRead({ motherId: DEMO_IDS.maya })
    const s = store.getSnapshot()
    expect(hasUnreadNurseReply(s, DEMO_IDS.maya)).toBe(false)
    expect(nurseThreadFor(s, DEMO_IDS.maya).at(-1)?.readAt).toBeDefined()
    const listener = vi.fn()
    store.subscribe(listener)
    await store.markNurseMessagesRead({ motherId: DEMO_IDS.maya })
    expect(listener).not.toHaveBeenCalled()
  })

  it('her nurse sets up a new mother: on the list at once, home from today, short id for her link', async () => {
    const store = createLocalStore({ storage: localStorage, channel: null, realNow, newId: () => 'a1b2c3d4-e5f6' })
    const today = toIsoDate(store.now())
    const ana = await store.addMother({
      name: '  Ana P. ',
      birthDate: '2026-11-26',
      birthType: 'vaginal',
      nurseId: DEMO_IDS.priya,
      watch: ['mood', 'mood'],
      note: '  ',
    })
    expect(ana).toMatchObject({ id: 'mother-a1b2c3', name: 'Ana P.', dischargeDate: today, watch: ['mood'], nurseId: DEMO_IDS.priya })
    expect(ana.note).toBeUndefined()
    expect(motherById(store.getSnapshot(), ana.id)?.setUpAt).toBe(store.now().toISOString())
    const ticked = await store.setCardHandedOver({ motherId: ana.id, handedOver: true })
    expect(ticked.cardHandedOver).toBe(true)
    await expect(store.addMother({ name: ' ', birthDate: today, birthType: 'vaginal', nurseId: DEMO_IDS.priya })).rejects.toThrow(/needs a name/)
    await expect(store.addMother({ name: 'X', birthDate: today, birthType: 'vaginal', nurseId: 'nobody' })).rejects.toThrow(/nurse "nobody"/)
  })

  it('she adds someone: nothing shared until she turns it on, and they get a welcome text', async () => {
    const store = makeStore()
    const lee = await store.addCircleMember({ motherId: DEMO_IDS.maya, name: '  Lee ', relationship: 'friend', phone: '555-0199' })
    expect(lee.name).toBe('Lee')
    expect(lee.consent).toEqual({ nudgeIfQuiet: false, seesCheckInStatus: false, shareMood: false, canBeAskedToHelp: false })
    expect(store.getSnapshot().circle.some((c) => c.id === lee.id)).toBe(true)
    expect(messagesForMember(store.getSnapshot(), lee.id).map((m) => m.reason)).toEqual(['welcome'])
    await expect(store.addCircleMember({ motherId: DEMO_IDS.maya, name: ' ', relationship: 'friend', phone: '' })).rejects.toThrow(
      /needs a name/,
    )
  })

  it('she removes someone: sent texts stay', async () => {
    const store = makeStore()
    const removed = await store.removeCircleMember({ memberId: DEMO_IDS.sam })
    const s = store.getSnapshot()
    expect(removed.name).toBe('Sam')
    expect(s.circle.some((c) => c.id === DEMO_IDS.sam)).toBe(false)
    expect(messagesForMember(s, DEMO_IDS.sam).length).toBeGreaterThan(0)
    await expect(store.removeCircleMember({ memberId: DEMO_IDS.sam })).rejects.toThrow(/circle member "circle-sam" not found/)
  })

  it('with writesCircleTexts off the store writes no circle texts itself', async () => {
    const store = createLocalStore({ storage: null, channel: null, realNow, writesCircleTexts: false })
    const before = store.getSnapshot().messages.length
    await store.advanceDay()
    await store.advanceDay()
    await store.nudgeCircle({ motherId: DEMO_IDS.maya, nurseId: DEMO_IDS.priya, wording: 'check-in' })
    await store.addCircleMember({ motherId: DEMO_IDS.maya, name: 'Lee', relationship: 'friend', phone: '' })
    expect(store.getSnapshot().messages).toHaveLength(before)
    expect(store.getSnapshot().nurseActions.at(-1)?.kind).toBe('nudged-circle')
  })

  it('names the missing row when a write refers to something unknown', async () => {
    const store = makeStore()
    await expect(store.submitCheckIn({ motherId: 'nobody', answer: 'fine' })).rejects.toThrow(/mother "nobody" not found/)
  })
})

describe('local store: demo clock and the demo story', () => {
  it('next day moves the clock, and two missed days text Sam but not Nadia', async () => {
    const store = makeStore()
    await store.advanceDay()
    expect(messagesForMember(store.getSnapshot(), DEMO_IDS.sam).some((m) => m.reason === 'missed-check-ins')).toBe(false)
    await store.advanceDay()
    const s = store.getSnapshot()
    expect(s.clock.dayOffset).toBe(2)
    expect(dayFor(motherById(s, DEMO_IDS.maya)!, toIsoDate(store.now()))).toBe(11)
    const samTexts = messagesForMember(s, DEMO_IDS.sam).filter((m) => m.reason === 'missed-check-ins')
    expect(samTexts).toHaveLength(1)
    expect(samTexts[0]?.text).not.toMatch(/bleed|headache|mood|depress/i)
    expect(messagesForMember(s, DEMO_IDS.nadia).some((m) => m.reason === 'missed-check-ins')).toBe(false)
    await store.advanceDay()
    expect(messagesForMember(store.getSnapshot(), DEMO_IDS.sam).filter((m) => m.reason === 'missed-check-ins')).toHaveLength(1)
  })

  it('a run of low check-ins sends a gentle note only to people she shares mood with', async () => {
    const store = makeStore()
    for (let i = 0; i < 3; i++) {
      await store.submitCheckIn({ motherId: DEMO_IDS.maya, answer: 'not-fine' })
      if (i < 2) await store.advanceDay()
    }
    const s = store.getSnapshot()
    const note = messagesForMember(s, DEMO_IDS.sam).find((m) => m.reason === 'low-mood-run')
    expect(note).toBeDefined()
    expect(note?.text).not.toMatch(/depress|diagnos|disorder/i)
    expect(messagesForMember(s, DEMO_IDS.nadia).some((m) => m.reason === 'low-mood-run')).toBe(false)
  })

  it('background mothers keep checking in when the day moves', async () => {
    const store = makeStore()
    await store.advanceDay()
    const s = store.getSnapshot()
    const today = toIsoDate(store.now())
    const others = s.mothers.filter((m) => m.id !== DEMO_IDS.maya)
    for (const m of others) expect(s.checkIns.some((c) => c.motherId === m.id && c.date === today)).toBe(true)
  })

  it('reset returns everything to the start of the demo story', async () => {
    const store = makeStore()
    const seeded = store.getSnapshot()
    await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' } })
    await store.advanceDay()
    await store.reset()
    const s = store.getSnapshot()
    expect(s.clock.dayOffset).toBe(0)
    expect(s.reports).toEqual(seeded.reports)
    expect(s.checkIns).toEqual(seeded.checkIns)
    expect(s.messages).toEqual(seeded.messages)
  })
})

describe('local store: two tabs stay in step', () => {
  it('a write in one tab reaches the other through BroadcastChannel', async () => {
    const mother = makeStore({ channel: true })
    const nurse = makeStore({ channel: true })
    const heard = vi.fn()
    nurse.subscribe(heard)
    const report = await mother.submitBleedingReport({
      motherId: DEMO_IDS.maya,
      answers: { clot: 'none', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'heart-racing' },
    })
    await vi.waitFor(() => expect(nurse.getSnapshot().reports.some((r) => r.id === report.id)).toBe(true))
    expect(heard).toHaveBeenCalled()
    expect(nurse.getSnapshot().reports.find((r) => r.id === report.id)?.result.outcome).toBe('call-911')
  })

  it('the demo clock moves in every tab', async () => {
    const presenter = makeStore({ channel: true })
    const phone = makeStore({ channel: true })
    await presenter.advanceDay()
    await vi.waitFor(() => expect(phone.getSnapshot().clock.dayOffset).toBe(1))
    expect(toIsoDate(phone.now())).toBe(toIsoDate(presenter.now()))
  })
})

describe('local store: the nurse list stays on the story', () => {
  it('after two missed days only Rosa, the steady background case, sits above Maya', async () => {
    const { buildNurseQueue } = await import('@/rules')
    const store = makeStore()
    await store.advanceDay()
    await store.advanceDay()
    const s = store.getSnapshot()
    const q = buildNurseQueue({ ...s, today: toIsoDate(store.now()) })
    expect(q.slice(0, 2).map((e) => e.mother.name)).toEqual(['Rosa D.', 'Maya R.'])
  })

  it("Maya's bleeding report puts her first", async () => {
    const { buildNurseQueue } = await import('@/rules')
    const store = makeStore()
    await store.submitBleedingReport({
      motherId: DEMO_IDS.maya,
      answers: { clot: 'none', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'neither' },
    })
    const q = buildNurseQueue({ ...store.getSnapshot(), today: toIsoDate(store.now()) })
    expect(q[0]?.mother.name).toBe('Maya R.')
    expect(q[0]?.tone).toBe('urgent')
  })
})

describe('local store: photo measurements', () => {
  const answers = { clot: 'loonie', pad: null, rightNow: 'neither' } as const
  const photo = { dataUrl: 'data:image/jpeg;base64,AAAA', width: 4, height: 3, outlines: [[{ x: 1, y: 1 }]] }

  it('keeps how each answer was found, and her photo when she sent it', async () => {
    const store = createLocalStore({ storage: null, channel: null, realNow })
    const report = await store.submitBleedingReport({
      motherId: DEMO_IDS.maya,
      answers,
      measurement: { checked: 'clot', origin: { clot: 'photo', rightNow: 'hand' }, photo },
    })
    expect(report.measurement?.origin.clot).toBe('photo')
    expect(report.measurement?.photo?.dataUrl).toBe(photo.dataUrl)
  })

  it(`keeps photos on the latest ${MAX_KEPT_PHOTOS} reports only`, async () => {
    const store = createLocalStore({ storage: null, channel: null, realNow })
    for (let i = 0; i <= MAX_KEPT_PHOTOS; i++) {
      await store.submitBleedingReport({
        motherId: DEMO_IDS.maya,
        answers,
        measurement: { checked: 'clot', origin: { clot: 'photo', rightNow: 'hand' }, photo },
      })
    }
    const withPhoto = store.getSnapshot().reports.filter((r) => r.kind === 'bleeding' && r.measurement?.photo)
    const measured = store.getSnapshot().reports.filter((r) => r.kind === 'bleeding' && r.measurement)
    expect(withPhoto).toHaveLength(MAX_KEPT_PHOTOS)
    expect(measured).toHaveLength(MAX_KEPT_PHOTOS + 1)
  })
})

describe('local store: the guided daily check-in', () => {
  it('runs the check-in rules, folds in a single check she finished, and summarises the status', async () => {
    const store = makeStore()
    const bleeding = await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: { clot: 'loonie', pad: null, rightNow: 'neither' } })
    const saved = await store.submitCheckIn({ motherId: DEMO_IDS.maya, answers: { feeling: 'good', bleeding: 'heavier', pain: 'none' }, reportIds: [bleeding.id] })
    expect(saved.result?.outcome).toBe('not-sure')
    expect(saved.status).toBe('not-sure')
    expect(saved.reportIds).toEqual([bleeding.id])
    expect(saved.answers?.bleeding).toBe('heavier')
  })

  it('refuses a check-in that names a report she does not have', async () => {
    const store = makeStore()
    await expect(store.submitCheckIn({ motherId: DEMO_IDS.maya, answers: { feeling: 'good' }, reportIds: ['nope'] })).rejects.toThrow(/report "nope" not found/)
  })

  it('saves an incision report with its outcome, and the first call tap on a check-in', async () => {
    const store = makeStore()
    const report = await store.submitIncisionReport({ motherId: DEMO_IDS.maya, answers: { redSwollenOrWarm: 'no', leakingOrOpening: 'yes', painWorse: 'no' } })
    expect(report.kind).toBe('incision')
    expect(report.result.outcome).toBe('contact-care-team')
    const checkIn = await store.submitCheckIn({ motherId: DEMO_IDS.maya, answers: { feeling: 'good', fever: '38-or-higher' } })
    const first = await store.recordCheckInCallTapped({ checkInId: checkIn.id })
    const again = await store.recordCheckInCallTapped({ checkInId: checkIn.id })
    expect(first.callTappedAt).toBeDefined()
    expect(again.callTappedAt).toBe(first.callTappedAt)
  })
})
