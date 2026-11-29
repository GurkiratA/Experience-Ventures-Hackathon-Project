import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { vi } from 'vitest'
import type { Report } from '@/domain'
import { DEMO_IDS, StoreProvider, createLocalStore, latestNudgeForMember, latestNurseActionForMother, nurseThreadFor } from '@/data'
import type { DemoStore } from '@/data'
import { ThemeProvider } from '@/ui'
import { motherIdFromCode, motherLinkPath, motherPhonePath } from './motherLink'
import { NurseHome } from './NurseHome'
import { ReportDetail } from './ReportCard'

const realNow = () => new Date(2026, 10, 28, 20, 0)

function setup(path = '/nurse') {
  let n = 0
  const store = createLocalStore({ storage: null, channel: null, realNow, newId: () => `id-${++n}` })
  const user = userEvent.setup()
  render(
    <ThemeProvider>
      <StoreProvider store={store}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/nurse/*" element={<NurseHome />} />
          </Routes>
        </MemoryRouter>
      </StoreProvider>
    </ThemeProvider>,
  )
  return { store, user }
}

const list = () => document.getElementById('nurse-list')!
const group = (name: RegExp) => screen.getByRole('region', { name })
const rowsIn = (el: HTMLElement) => within(el).queryAllByRole('link').filter((l) => l.hasAttribute('data-row'))
const rowNames = (el: HTMLElement) => rowsIn(el).map((l) => l.querySelector('.font-heading')?.textContent)
const rowText = (el: HTMLElement) => el.textContent?.replace(/\s+/g, ' ').trim()
const region = (name: string) => screen.getByRole('region', { name })

const SOAKED = { clot: 'none', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'neither' } as const
async function mayaBleeds(store: DemoStore) {
  await act(async () => {
    await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: SOAKED })
  })
}

describe('nurse screen: the list', () => {
  it('three groups at most: nobody needs her now, who to look at today, and fine folded to a count', () => {
    setup()
    expect(screen.getByRole('heading', { level: 1, name: 'Who needs you first' })).toBeInTheDocument()
    expect(group(/Needs you now/)).toHaveTextContent('No one right now')
    expect(rowNames(group(/Look today/))).toEqual(['Rosa D.', 'Tamar G.', 'Lena M.', 'Aisha K.', 'Jo T.'])
    expect(rowText(rowsIn(group(/Look today/))[0]!)).toBe('Rosa D.Day 6Not fine·Low mood 3 days')
    expect(group(/Fine/)).toHaveTextContent('Fine5')
    expect(within(list()).queryByText('Grace O.')).not.toBeInTheDocument()
  })

  it('shows the fine mothers only when asked', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: /Show/ }))
    expect(within(list()).getByText('Grace O.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Hide/ })).toHaveAttribute('aria-expanded', 'true')
  })

  it('a report from her phone moves her to "Needs you now" live, says so politely and marks the row new', async () => {
    const { store } = setup()
    await mayaBleeds(store)
    await waitFor(() => expect(rowNames(group(/Needs you now/))).toEqual(['Maya R.']))
    const row = rowsIn(group(/Needs you now/))[0]!
    expect(rowText(row)).toBe('Maya R.Day 9Contact now·Pad soaked within an hourNew since you opened this screen')
    expect(screen.getByText('Maya R.: Pad soaked within an hour. Now number 1 in the list.')).toBeInTheDocument()
  })

  it('moves through the list with the arrow keys and opens her with Enter', async () => {
    const { user } = setup()
    const rows = rowsIn(list())
    rows[0]!.focus()
    await user.keyboard('{ArrowDown}')
    expect(rows[1]).toHaveFocus()
    await user.keyboard('{End}')
    expect(rows[4]).toHaveFocus()
    await user.keyboard('{Enter}')
    const heading = await screen.findByRole('heading', { level: 2, name: 'Jo T.' })
    await waitFor(() => expect(heading).toHaveFocus())
    await user.keyboard('{Escape}')
    expect(rowsIn(list())[4]).toHaveFocus()
  })
})

describe('nurse screen: one mother', () => {
  it('the top says what is wrong and what is okay, what happened, and the one next step', async () => {
    const { store } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    await act(async () => {
      await store.submitCheckIn({ motherId: DEMO_IDS.maya, answers: { feeling: 'low-or-worried', bleeding: 'heavier', pain: 'none', incision: 'fine', fever: 'no', rightNow: 'none' } })
    })
    await mayaBleeds(store)
    expect(screen.getByRole('heading', { level: 2, name: 'Maya R.' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Set-up notes' })).toHaveTextContent('Blood pressureFirst baby')
    const areas = within(region('Right now')).getAllByRole('listitem').map(rowText)
    expect(areas).toEqual(['Mood: Watch', 'Bleeding: Needs you', 'Pain or headache: Okay', 'Incision: Okay', 'Fever: Okay'])
    const happened = region('What happened')
    expect(within(happened).getByRole('heading', { name: 'Bleeding check' })).toBeInTheDocument()
    expect(happened).toHaveTextContent('Pad soaked within an hour')
    expect(within(happened).queryByText('Why this is flagged')).not.toBeInTheDocument()
    const step = region('Next step')
    expect(within(step).getAllByRole('button').map((b) => b.textContent)).toEqual(['Call her', 'Send her in', 'Book a visit'])
    expect(screen.queryByText(/depress/i)).not.toBeInTheDocument()
  })

  it('her days open on today: the report in full with the rule behind "Why this is flagged", then her check-in answers', async () => {
    const { store } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    await act(async () => {
      const c = await store.submitCheckIn({ motherId: DEMO_IDS.maya, answers: { feeling: 'good', bleeding: 'lighter', pain: 'none', fever: '38-or-higher', rightNow: 'none' } })
      await store.recordCheckInCallTapped({ checkInId: c.id })
    })
    await mayaBleeds(store)
    const days = region('Her days')
    expect(within(days).getByRole('button', { pressed: true })).toHaveAccessibleName(/^Day 9: .*Bleeding check: contact now/)
    expect(within(days).getAllByText('Soaked').length).toBeGreaterThan(0)
    expect(within(days).getByText('Less than 1 hour')).toBeInTheDocument()
    const why = within(days).getAllByText('Why this is flagged')[0]!.closest('details')!
    expect(why).not.toHaveAttribute('open')
    expect(within(why).getByText('Soaking a maxi pad within an hour.')).not.toBeVisible()
    const answers = within(days).getByRole('list', { name: 'Her answers' })
    expect(within(answers).getAllByRole('listitem').map((li) => li.getAttribute('data-question'))).toEqual(['feeling', 'bleeding', 'pain', 'fever', 'rightNow'])
    expect(answers).toHaveTextContent('Fever: 38°C or higher')
    expect(within(days).getByText('Tapped call 8 p.m.')).toBeInTheDocument()
    expect(region('What happened')).toHaveTextContent('Fever 38°C or higher')
    expect(screen.getByRole('heading', { level: 2, name: 'Maya R.' }).parentElement).toHaveTextContent('Contact now')
  })

  it('a report kind this screen does not know shows plainly instead of failing', () => {
    const wound = {
      id: 'r',
      motherId: 'm',
      kind: 'wound',
      submittedAt: '2026-11-28T20:00:00.000Z',
      result: { outcome: 'contact-care-team', reasons: [{ ruleId: 'wound.red', text: 'Red, hot or leaking at the wound.', sourceId: 'x' }] },
    } as unknown as Report
    render(<ReportDetail report={wound} actions={[]} nurses={[]} />)
    expect(screen.getByText('Wound check')).toBeInTheDocument()
    expect(screen.getAllByText('Red, hot or leaking at the wound.').length).toBeGreaterThan(0)
  })

  it('an incision report reads like the others: its label and her three answers', async () => {
    const { store } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    await act(async () => {
      await store.submitIncisionReport({ motherId: DEMO_IDS.maya, answers: { redSwollenOrWarm: 'yes', leakingOrOpening: 'no', painWorse: 'not-sure' } })
    })
    expect(within(screen.getByRole('region', { name: /^(Right now|Last check-in)/ })).getByText('Incision').closest('li')).toHaveTextContent('Needs you')
    const days = region('Her days')
    expect(within(days).getAllByText('Incision check').length).toBeGreaterThan(0)
    for (const label of ['Red, swollen or warm', 'Leaking or opening', 'Pain getting worse']) expect(within(days).getByText(label)).toBeInTheDocument()
  })

  it('a bleeding report shows only what she measured: a pad check has no clot row, a clot check no pad row', () => {
    const base = { id: 'r', motherId: 'm', kind: 'bleeding', submittedAt: '2026-11-28T20:00:00.000Z', result: { outcome: 'not-sure' as const, reasons: [] } }
    const padOnly = { ...base, answers: { clot: 'none', pad: { fill: 'medium', timeOnPad: 'longer' }, rightNow: 'neither' }, measurement: { checked: 'pad', origin: { padFill: 'hand', timeOnPad: 'hand', rightNow: 'hand' } } } as unknown as Report
    const { unmount } = render(<ReportDetail report={padOnly} actions={[]} nurses={[]} />)
    let lines = screen.getByText('Pad').closest('div')!
    expect(lines).not.toHaveTextContent(/Clot/)
    expect(lines).not.toHaveTextContent(/None/)
    unmount()
    const clotOnly = { ...base, answers: { clot: 'loonie', pad: null, rightNow: 'neither' }, measurement: { checked: 'clot', origin: { clot: 'hand', rightNow: 'hand' } } } as unknown as Report
    render(<ReportDetail report={clotOnly} actions={[]} nurses={[]} />)
    lines = screen.getByText('Clot').closest('div')!
    expect(lines).not.toHaveTextContent(/Pad|No pad/)
  })

  it('her days: picking a day shows it; older days are one "Earlier" away; a report in the list opens its day', async () => {
    const { user } = setup('/nurse/mother/mother-rosa')
    const days = region('Her days')
    await user.click(within(days).getByRole('button', { name: /^Day 4: / }))
    expect(within(days).getByRole('heading', { level: 4, name: 'Day 4' })).toBeInTheDocument()
    const reports = within(days).getByRole('list', { name: 'Reports' })
    await user.click(within(reports).getAllByRole('button')[0]!)
    expect(within(days).getByRole('button', { pressed: true })).toHaveAccessibleName(/^Day 5: .*Headache check/)
    expect(within(days).getByRole('button', { name: 'Earlier' })).toBeDisabled()
  })

  it('her days show the last week; "Earlier" shows the days before, back to day 1', async () => {
    const { user } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    const days = region('Her days')
    expect(within(days).queryByRole('button', { name: /^Day 2: / })).not.toBeInTheDocument()
    await user.click(within(days).getByRole('button', { name: 'Earlier' }))
    expect(within(days).getByRole('button', { name: 'Day 2: In hospital' })).toBeInTheDocument()
    expect(within(days).getByRole('button', { name: 'Earlier' })).toBeDisabled()
    await user.click(within(days).getByRole('button', { name: 'Later' }))
    expect(within(days).getByRole('button', { name: /^Day 5: Not sure/ })).toBeInTheDocument()
  })
})

describe('nurse screen: next step', () => {
  it('call her, then Done: saved with who and when, answers her report, she moves down the list', async () => {
    const { store, user } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    await mayaBleeds(store)
    await user.click(screen.getByRole('button', { name: 'Call her' }))
    expect(screen.getByRole('radio', { name: 'Spoke with her' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.getByRole('region', { name: 'Next step' })).toHaveTextContent('Called her, 8 p.m.'))
    const s = store.getSnapshot()
    expect(s.nurseActions.at(-1)).toMatchObject({ kind: 'called', nurseId: DEMO_IDS.priya, reportId: s.reports.at(-1)!.id })
    expect(latestNurseActionForMother(s, DEMO_IDS.maya)?.noteToMother).toBe('Nurse Priya spoke with you.')
    expect(group(/Needs you now/)).toHaveTextContent('No one right now')
    expect(rowNames(group(/Look today/)).at(-1)).toBe('Maya R.')
  })

  it('no answer keeps her report open', async () => {
    const { store, user } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    await mayaBleeds(store)
    await user.click(screen.getByRole('button', { name: 'Call her' }))
    await user.click(screen.getByRole('radio', { name: 'No answer' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))
    await within(region('Next step')).findByText(/Called her: No answer/)
    expect(rowNames(group(/Needs you now/))).toEqual(['Maya R.'])
  })

  it('gone quiet: "Ask Omar to check on her" sends one fixed line, no health details, only to people she chose', async () => {
    const { store, user } = setup('/nurse/mother/mother-lena')
    const happened = screen.getByRole('region', { name: 'What happened' })
    expect(happened).toHaveTextContent('No check-in for 3 days')
    expect(happened).toHaveTextContent('Texted Omar')
    expect(happened).not.toHaveTextContent('checked on her')
    // Omar was already texted this quiet run: the next step is to call her; asking him stays.
    const stepButtons = within(screen.getByRole('region', { name: 'Next step' })).getAllByRole('button')
    expect(stepButtons.map((b) => b.textContent)).toEqual(['Call her', 'Ask Omar to check on her', 'Message her'])
    await user.click(screen.getByRole('button', { name: 'Ask Omar to check on her' }))
    const step = screen.getByRole('form', { name: 'Ask Omar to check on her' })
    await user.click(within(step).getByRole('radio', { name: 'Can you look in on Lena today?' }))
    expect(within(step).getByText('To Omar')).toBeInTheDocument()
    await user.click(within(step).getByRole('button', { name: 'Send' }))
    await within(region('Next step')).findByText('Texted Omar, 8 p.m.')
    const text = latestNudgeForMember(store.getSnapshot(), DEMO_IDS.omar)!
    expect(text).toMatchObject({ reason: 'nurse-nudge', text: 'Hi Omar, Nurse Priya here. Can you look in on Lena today?' })
    await act(async () => {
      await store.acknowledgeCircleMessage({ messageId: text.id })
    })
    expect(region('Next step')).toHaveTextContent('Omar checked on her, 8 p.m.')
    expect(happened).toHaveTextContent('Omar checked on her')
  })

  it('message her: opens the one reply box in Messages, focused; a quick reply and Send write to her thread and record the step', async () => {
    const { store, user } = setup('/nurse/mother/mother-rosa')
    const messages = screen.getByRole('region', { name: 'Messages' })
    await user.click(screen.getByRole('button', { name: 'Message her' }))
    // It moved above her days: the same box, not a new one.
    expect(region('Messages')).toBe(messages)
    expect(screen.queryByRole('form', { name: 'Message her' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    const box = within(messages).getByRole('textbox', { name: 'Reply to Rosa' })
    await waitFor(() => expect(box).toHaveFocus())
    await user.click(within(messages).getByRole('button', { name: "I'll call you shortly." }))
    expect(box).toHaveValue("I'll call you shortly.")
    await user.click(within(messages).getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(screen.getByRole('region', { name: 'Next step' })).toHaveTextContent('Messaged her, 8 p.m.'))
    const s = store.getSnapshot()
    expect(nurseThreadFor(s, 'mother-rosa').at(-1)).toMatchObject({ from: 'nurse', nurseId: DEMO_IDS.priya, text: "I'll call you shortly." })
    expect(s.nurseActions.at(-1)).toMatchObject({ kind: 'messaged', reportId: 'report-rosa-headache' })
  })

  it('message her: when recording fails after sending, it says so and the message is sent once', async () => {
    const { store, user } = setup('/nurse/mother/mother-rosa')
    vi.spyOn(store, 'addNurseAction').mockRejectedValueOnce(new Error('offline'))
    const sentTexts = () => nurseThreadFor(store.getSnapshot(), 'mother-rosa').filter((m) => m.from === 'nurse' && m.text === 'On my way.')
    await user.click(screen.getByRole('button', { name: 'Message her' }))
    await user.type(screen.getByRole('textbox', { name: 'Reply to Rosa' }), 'On my way.')
    await user.click(within(screen.getByRole('region', { name: 'Messages' })).getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sent, but not marked done. offline')
    expect(sentTexts()).toHaveLength(1)
    expect(screen.getByRole('textbox', { name: 'Reply to Rosa' })).toHaveValue('')
  })

  it('books a visit and sends her in, each with one Done', async () => {
    const { store, user } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    await mayaBleeds(store)
    await user.click(screen.getByRole('button', { name: 'Book a visit' }))
    await user.click(screen.getByRole('radio', { name: 'Tomorrow, 2:30 p.m.' }))
    await user.click(screen.getByRole('radio', { name: 'Clinic visit' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))
    await within(region('Next step')).findByText(/Booked a visit: Clinic visit: Tomorrow, 2:30 p.m./)
    expect(latestNurseActionForMother(store.getSnapshot(), DEMO_IDS.maya)?.noteToMother).toBe('Nurse Priya booked a clinic visit for you: tomorrow, 2:30 p.m.')
    await user.click(screen.getByRole('button', { name: 'Call her' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
  })

  it('Escape closes a step and returns focus to its button', async () => {
    const { store, user } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    await mayaBleeds(store)
    await user.click(screen.getByRole('button', { name: 'Send her in' }))
    expect(screen.getByRole('form', { name: 'Send her in' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send her in' })).toHaveFocus())
  })
})

describe('nurse screen: messages', () => {
  it('the reply box writes a nurse message and records "Messaged her"; nothing is generated', async () => {
    const { store, user } = setup('/nurse/mother/mother-jo')
    const messages = screen.getByRole('region', { name: 'Messages' })
    expect(within(messages).getByRole('log', { name: 'Messages with Jo' })).toHaveTextContent('Is it okay to drive yet?')
    await user.type(within(messages).getByRole('textbox', { name: 'Reply to Jo' }), 'Not for two weeks.')
    await user.click(within(messages).getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(nurseThreadFor(store.getSnapshot(), 'mother-jo').at(-1)).toMatchObject({ from: 'nurse', text: 'Not for two weeks.' }))
    await waitFor(() => expect(store.getSnapshot().nurseActions.at(-1)).toMatchObject({ motherId: 'mother-jo', kind: 'messaged', nurseId: DEMO_IDS.priya }))
    // Handled: her row moves to the end of "Look today" with what was done.
    await waitFor(() => expect(rowNames(group(/Look today/)).at(-1)).toBe('Jo T.'))
  })

  it('is always open: the thread and the one reply box, never folded', () => {
    setup('/nurse/mother/mother-rosa')
    const messages = region('Messages')
    expect(within(messages).queryByRole('button', { name: /^Messages/ })).not.toBeInTheDocument()
    expect(within(messages).getByRole('textbox', { name: 'Reply to Rosa' })).toBeVisible()
  })

  it('sits above her days while her question waits, or once she asks with her panel open', async () => {
    const above = (a: HTMLElement, b: HTMLElement) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    const { store } = setup('/nurse/mother/mother-rosa')
    expect(above(region('Her days'), region('Messages'))).toBe(true)
    await act(async () => {
      await store.sendNurseMessage({ motherId: 'mother-rosa', from: 'mother', text: 'Is this normal?' })
    })
    expect(above(region('Messages'), region('Her days'))).toBe(true)
    expect(region('What happened')).toHaveTextContent('Is this normal?')
  })
})

describe('nurse screen: set up a mother', () => {
  it('asks for what is missing, by name', async () => {
    const { user } = setup('/nurse/add')
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Leo')
    await user.click(screen.getByRole('button', { name: 'Add her' }))
    expect(screen.getByText('Type her name.')).toBeInTheDocument()
    expect(screen.getByText('Pick vaginal or C-section.')).toBeInTheDocument()
    expect(screen.getByText('Add a phone for the partner or helper.')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Her name' })).toHaveFocus()
  })

  it('adds her to the list at once and ends on Ready: her link, a QR code, the card tick, nothing to install', async () => {
    const { store, user } = setup('/nurse/add')
    await user.type(screen.getByRole('textbox', { name: 'Her name' }), 'Ana P.')
    await user.click(screen.getByRole('radio', { name: 'C-section' }))
    await user.click(screen.getByRole('button', { name: 'Mood' }))
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Leo')
    await user.type(screen.getByRole('textbox', { name: 'Phone' }), '555-0123')
    await user.click(screen.getByRole('button', { name: 'Add her' }))

    await screen.findByRole('heading', { name: 'Ana is ready' })
    const ana = store.getSnapshot().mothers.find((m) => m.name === 'Ana P.')!
    expect(ana).toMatchObject({ birthType: 'c-section', watch: ['mood'], birthDate: '2026-11-26' })
    expect(store.getSnapshot().circle.find((c) => c.motherId === ana.id)).toMatchObject({
      name: 'Leo',
      phone: '555-0123',
      consent: { nudgeIfQuiet: true, canBeAskedToHelp: false, seesCheckInStatus: false, shareMood: false },
    })
    expect(within(list()).getByText('Ana P.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Her link/ })).toHaveAttribute('href', motherLinkPath(ana.id))
    expect(screen.getByRole('img', { name: "QR code that opens Ana's phone view" })).toBeInTheDocument()
    expect(screen.getByText('Opens in her phone browser. Nothing to install.')).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'Card handed over' }))
    await waitFor(() => expect(store.getSnapshot().mothers.find((m) => m.id === ana.id)?.cardHandedOver).toBe(true))
    await user.click(screen.getByRole('link', { name: 'Done' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Ana P.' })).toBeInTheDocument()
    // A set-up contact is not on her nurse-text list until she picks them: there is no one to ask yet.
    expect(store.getSnapshot().circle.filter((c) => c.motherId === ana.id).map((c) => c.consent.canBeAskedToHelp)).toEqual([false])
    expect(screen.queryByRole('button', { name: /to check on her$/ })).not.toBeInTheDocument()
  })

  it('her link is short and lands on her own phone view', () => {
    expect(motherLinkPath('mother-a1b2c3')).toBe('/m/a1b2c3')
    expect(motherIdFromCode('a1b2c3')).toBe('mother-a1b2c3')
    expect(motherPhonePath('maya')).toBe('/mother?mother=mother-maya')
  })
})
