import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { DEMO_IDS, StoreProvider, createLocalStore, latestNurseActionForMother, messagesForMember, tasksForMember } from '@/data'
import type { DemoStore } from '@/data'
import { ThemeProvider } from '@/ui'
import { NurseHome } from './NurseHome'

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

const rowLinks = () => within(document.getElementById('nurse-list')!).getAllByRole('link').filter((l) => l.hasAttribute('data-row'))
/** jsdom has no layout, so it joins the row's spans without spaces; read the text the way a browser lays it out. */
const rowText = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>(':scope > span')].map((s) => s.textContent?.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | ')
const rowNames = () => rowLinks().map((l) => l.querySelector('.font-heading')?.textContent)

async function mayaBleeds(store: DemoStore) {
  await act(async () => {
    await store.submitBleedingReport({
      motherId: DEMO_IDS.maya,
      answers: { clot: 'egg-or-bigger', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'neither' },
    })
  })
}

describe('nurse screen: the list', () => {
  it('lists who needs her first, each with a dot and a word, and counts the fine mothers', () => {
    setup()
    expect(screen.getByRole('heading', { level: 1, name: 'Who needs you first' })).toBeInTheDocument()
    expect(rowNames()).toEqual(['Rosa D.', 'Tamar G.', 'Lena M.', 'Aisha K.', 'Maya R.'])
    const rosa = rowLinks()[0]!
    expect(rowText(rosa)).toBe('Rosa D.Day 6 | 9:38 a.m. | Not okay · 3 low check-ins in a row | Not fine today · Report to look at')
    expect(screen.getByRole('heading', { name: /Fine today: 5 mothers/ })).toBeInTheDocument()
    expect(screen.queryByText('Jo T.')).not.toBeInTheDocument()
  })

  it('shows the fine mothers only when asked', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: /Show them/ }))
    expect(screen.getByText('Jo T.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Hide them/ })).toHaveAttribute('aria-expanded', 'true')
  })

  it('a report from her phone re-sorts the list live, says so politely and marks the row new', async () => {
    const { store } = setup()
    await mayaBleeds(store)
    await waitFor(() => expect(rowNames()[0]).toBe('Maya R.'))
    expect(screen.getByRole('heading', { name: /Crossed a published line/ })).toBeInTheDocument()
    expect(rowText(rowLinks()[0]!)).toBe(
      'Maya R.Day 9 | 8 p.m. | Contact now · Bleeding report, shown "Contact your care team now" | No check-in yet todayNew since you opened this screen',
    )
    expect(screen.getByText('Maya R.: Bleeding report, shown "Contact your care team now". Now number 1 in the list.')).toBeInTheDocument()
    expect(screen.getByText(/Live · updated 8 p\.m\./)).toBeInTheDocument()
  })

  it('moves through the list with the arrow keys and opens her report with Enter', async () => {
    const { user } = setup()
    rowLinks()[0]!.focus()
    await user.keyboard('{ArrowDown}')
    expect(rowLinks()[1]).toHaveFocus()
    await user.keyboard('{End}')
    expect(rowLinks()[4]).toHaveFocus()
    await user.keyboard('{Enter}')
    const heading = await screen.findByRole('heading', { level: 2, name: 'Maya R.' })
    await waitFor(() => expect(heading).toHaveFocus())
    expect(rowLinks()[4]).toHaveAttribute('aria-current', 'page')
    await user.keyboard('{Escape}')
    expect(rowLinks()[4]).toHaveFocus()
  })
})

describe('nurse screen: her report', () => {
  it('shows measured answers, the rule met with its source, what she was shown and the call tap', async () => {
    const { store } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    await mayaBleeds(store)
    const report = await screen.findByRole('region', { name: /Bleeding report/ })
    expect(within(report).getByText('Egg or bigger')).toBeInTheDocument()
    expect(within(report).getByText('Soaked')).toBeInTheDocument()
    expect(within(report).getByText('Less than 1 hour')).toBeInTheDocument()
    expect(within(report).getAllByText('Meets the line')).toHaveLength(3)
    expect(within(report).getByText('Soaking a maxi pad within an hour.')).toBeInTheDocument()
    expect(within(report).getByText('Passing blood clots larger than an egg.')).toBeInTheDocument()
    expect(within(report).getAllByRole('link', { name: /Ontario PCMCH warning signs, March 2026/ })).toHaveLength(2)
    expect(within(report).getByText('"Contact your care team now" screen')).toBeInTheDocument()
    expect(within(report).getByText('Not tapped in Vela')).toBeInTheDocument()
    expect(within(report).getByText('Open: no action recorded yet')).toBeInTheDocument()

    const id = store.getSnapshot().reports.at(-1)!.id
    await act(async () => {
      await store.recordCallTapped({ reportId: id })
    })
    expect(within(report).getByText('Tapped today, 8 p.m.')).toBeInTheDocument()
  })

  it('history since birth reads as one sentence per day', () => {
    setup(`/nurse/mother/${DEMO_IDS.maya}`)
    const history = screen.getByRole('region', { name: 'Check-ins since birth' })
    expect(within(history).getByText('Day 2: In hospital')).toBeInTheDocument()
    expect(within(history).getByText('Day 5: Not sure')).toBeInTheDocument()
    expect(within(history).getByText('Day 9: Today, not answered yet')).toBeInTheDocument()
  })

  it('flags a run of low check-ins as what she answered', () => {
    setup('/nurse/mother/mother-rosa')
    const flag = screen.getByRole('region', { name: 'Low check-ins in a row' })
    expect(flag).toHaveTextContent('She answered "not sure" or "not fine" on her last 3 check-ins.')
    expect(flag).toHaveTextContent('Not sure (day 4) · Not fine (day 5) · Not fine (day 6)')
  })

  it('her circle shows what she allows and never her answers', () => {
    setup(`/nurse/mother/${DEMO_IDS.maya}`)
    const circle = screen.getByRole('region', { name: 'Her circle' })
    expect(within(circle).getByRole('list', { name: 'Sam: what she allows' })).toHaveTextContent('Texted if she goes quiet')
    expect(within(circle).getByRole('list', { name: 'Nadia: what she allows' })).not.toHaveTextContent('Texted if she goes quiet')
    expect(circle.textContent).not.toMatch(/bleed|headache|not fine|not sure/i)
  })
})

describe('nurse screen: actions', () => {
  it('records a call with who and when, answers her open report and shows her the message', async () => {
    const { store, user } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    await mayaBleeds(store)
    await user.click(screen.getByRole('button', { name: 'Call her' }))
    const form = screen.getByRole('form', { name: /Record a call/ })
    expect(within(form).getByRole('radio', { name: 'Spoke with her' })).toHaveFocus()
    expect(within(form).getByRole('checkbox', { name: 'This answers her open report' })).toBeChecked()
    expect(within(form).getByRole('textbox', { name: 'She will see' })).toHaveValue('Nurse Priya spoke with you.')
    await user.type(within(form).getByRole('textbox', { name: 'Note for the care team' }), 'Bleeding settling')
    await user.click(within(form).getByRole('button', { name: 'Record call' }))

    await screen.findByText('Saved: Called her, 8 p.m., by Nurse Priya.')
    expect(screen.getByRole('button', { name: 'Call her' })).toHaveFocus()
    const s = store.getSnapshot()
    const action = s.nurseActions.at(-1)!
    expect(action).toMatchObject({ kind: 'called', nurseId: DEMO_IDS.priya, reportId: s.reports.at(-1)!.id, note: 'Spoke with her · Bleeding settling' })
    expect(latestNurseActionForMother(s, DEMO_IDS.maya)?.noteToMother).toBe('Nurse Priya spoke with you.')
    expect(rowNames()[0]).not.toBe('Maya R.')
    expect(screen.getByRole('region', { name: 'What has been done' })).toHaveTextContent('Called her · Nurse Priya, today, 8 p.m.')
  })

  it('books a visit from stand-in times and tells her when', async () => {
    const { store, user } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    await user.click(screen.getByRole('button', { name: 'Book a visit' }))
    await user.click(screen.getByRole('radio', { name: 'Tomorrow, 2:30 p.m.' }))
    await user.click(screen.getByRole('radio', { name: 'Clinic visit' }))
    expect(screen.getByRole('textbox', { name: 'She will see' })).toHaveValue('Nurse Priya booked a clinic visit for you: tomorrow, 2:30 p.m.')
    await user.click(screen.getByRole('button', { name: 'Book visit' }))
    await screen.findByText(/Saved: Booked a visit/)
    expect(store.getSnapshot().nurseActions.at(-1)).toMatchObject({ kind: 'booked-visit', note: 'Clinic visit: Tomorrow, 2:30 p.m.' })
  })

  it('hands a practical task only to someone she allowed, and blocks health words', async () => {
    const { store, user } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    await act(async () => {
      await store.updateCircleConsent({ memberId: DEMO_IDS.nadia, consent: { canBeAskedToHelp: false } })
    })
    await user.click(screen.getByRole('button', { name: 'Ask her circle' }))
    const form = screen.getByRole('form', { name: /Hand a practical task/ })
    expect(within(form).getAllByRole('radio').map((r) => r.getAttribute('value'))).toEqual([DEMO_IDS.sam])
    expect(within(form).getByText('She has not allowed tasks for Nadia.')).toBeInTheDocument()

    const task = within(form).getByRole('textbox', { name: 'Task' })
    await user.type(task, 'Watch her bleeding tonight')
    expect(task).toHaveAttribute('aria-invalid', 'true')
    await user.click(within(form).getByRole('button', { name: 'Send task' }))
    expect(within(form).getByRole('alert')).toHaveTextContent('remove "bleeding"')
    expect(tasksForMember(store.getSnapshot(), DEMO_IDS.sam)).toEqual([])

    await user.click(within(form).getByRole('button', { name: 'Drop off a meal today.' }))
    await user.click(within(form).getByRole('button', { name: 'Send task' }))
    await screen.findByText(/Saved: Asked her circle/)
    const s = store.getSnapshot()
    expect(tasksForMember(s, DEMO_IDS.sam).map((t) => t.text)).toEqual(['Drop off a meal today.'])
    const text = messagesForMember(s, DEMO_IDS.sam)[0]!.text
    expect(text).toContain('Drop off a meal today.')
    expect(text).not.toMatch(/bleed|headache|mood|report/i)
    expect(latestNurseActionForMother(s, DEMO_IDS.maya)?.noteToMother).toBe('Nurse Priya asked Sam to help: Drop off a meal today.')
  })

  it('Escape closes a form and returns focus to its button', async () => {
    const { user } = setup(`/nurse/mother/${DEMO_IDS.maya}`)
    await user.click(screen.getByRole('button', { name: 'Send her in' }))
    expect(screen.getByRole('form', { name: /Send her in/ })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send her in' })).toHaveFocus()
  })
})
