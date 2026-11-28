import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { AppRoutes } from '@/app/App'
import { DEMO_IDS, StoreProvider, checkInOn, createLocalStore, latestReportFor, type DemoStore } from '@/data'
import { addDays, toIsoDate } from '@/lib/dates'
import { ThemeProvider } from '@/ui'
import { resetSplashGateForTests } from './splashGate'

const realNow = () => new Date(2026, 10, 28, 21, 30)

function renderAt(path: string, store: DemoStore = createLocalStore({ storage: localStorage, channel: null, realNow })) {
  render(
    <ThemeProvider>
      <StoreProvider store={store}>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </StoreProvider>
    </ThemeProvider>,
  )
  return store
}

const tap = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))

beforeEach(() => {
  resetSplashGateForTests()
  sessionStorage.clear()
})

describe('mother home and daily check-in', () => {
  it('plays the opening screen on home, and a tap skips it', () => {
    renderAt('/mother')
    const splash = screen.getByTestId('vela-splash')
    expect(splash).toHaveAttribute('aria-hidden', 'true')
    fireEvent.pointerDown(splash)
    expect(screen.queryByTestId('vela-splash')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Hi Maya' })).toBeInTheDocument()
  })

  it('skips the opening screen when a link opens straight into a check', () => {
    renderAt('/mother/bleeding')
    expect(screen.queryByTestId('vela-splash')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeInTheDocument()
  })

  it('one tap saves her answer, then says who reads it and who can see it', async () => {
    const store = renderAt('/mother')
    fireEvent.pointerDown(screen.getByTestId('vela-splash'))
    await tap(/Not fine/)
    const today = toIsoDate(store.now())
    expect(checkInOn(store.getSnapshot(), DEMO_IDS.maya, today)?.status).toBe('not-fine')
    expect(screen.getByRole('heading', { name: 'What happens next' })).toBeInTheDocument()
    expect(screen.getByText('Nurse Priya reads it by 9 a.m.')).toBeInTheDocument()
    expect(screen.getByText('Sam can see that you checked in. Not your answer.')).toBeInTheDocument()
    expect(screen.getByText(/If your symptoms feel severe or you feel unsafe, call 911/)).toBeInTheDocument()

    await tap('Change')
    await tap(/^Fine/)
    expect(checkInOn(store.getSnapshot(), DEMO_IDS.maya, today)?.status).toBe('fine')
  })

  it('after a third low day she sees that Sam gets a gentle note, as she chose', async () => {
    const store = createLocalStore({ storage: localStorage, channel: null, realNow })
    const today = toIsoDate(store.now())
    await store.submitCheckIn({ motherId: DEMO_IDS.maya, answer: 'not-sure', date: addDays(today, -2) })
    await store.submitCheckIn({ motherId: DEMO_IDS.maya, answer: 'not-fine', date: addDays(today, -1) })
    renderAt('/mother/', store)
    fireEvent.pointerDown(screen.getByTestId('vela-splash'))
    await tap(/Not fine/)
    expect(screen.getByText('A few hard days in a row')).toBeInTheDocument()
    expect(screen.getByText('Sam gets a gentle note, as you chose. No details.')).toBeInTheDocument()
    expect(store.getSnapshot().messages.some((m) => m.memberId === DEMO_IDS.sam && m.reason === 'low-mood-run')).toBe(true)
  })

  it('shows the latest word from her nurse and links to My circle and the ER summary', () => {
    renderAt('/mother')
    expect(screen.getByRole('region', { name: 'From Nurse Priya' })).toHaveTextContent('Priya called you on day 5.')
    expect(screen.getByRole('link', { name: 'My circle' })).toHaveAttribute('href', '/mother/circle')
    expect(screen.getByRole('link', { name: 'Recent birth, for the ER' })).toHaveAttribute('href', '/mother/er')
  })

  it('a fresh word from her nurse sits above the check-in; an old one below it', async () => {
    const store = createLocalStore({ storage: localStorage, channel: null, realNow })
    renderAt('/mother', store)
    const question = () => screen.getByRole('heading', { name: 'How are you feeling today?' })
    const note = () => screen.getByRole('region', { name: 'From Nurse Priya' })
    expect(question().compareDocumentPosition(note()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    await act(() =>
      store.addNurseAction({
        motherId: DEMO_IDS.maya,
        nurseId: DEMO_IDS.priya,
        kind: 'called',
        noteToMother: 'Priya will call you before 10 p.m.',
      }),
    )
    expect(note()).toHaveTextContent('Priya will call you before 10 p.m.')
    expect(question().compareDocumentPosition(note()) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
  })

  it('My circle on home opens the circle screen', async () => {
    renderAt('/mother')
    fireEvent.pointerDown(screen.getByTestId('vela-splash'))
    await userEvent.click(screen.getByRole('link', { name: 'My circle' }))
    expect(await screen.findByRole('heading', { name: 'My circle' })).toBeInTheDocument()
  })

  it('night mode switch sets the theme by hand', async () => {
    renderAt('/mother')
    fireEvent.pointerDown(screen.getByTestId('vela-splash'))
    const toggle = screen.getByRole('button', { name: 'Night mode' })
    const before = document.documentElement.dataset.theme
    await userEvent.click(toggle)
    expect(document.documentElement.dataset.theme).not.toBe(before)
    expect(toggle).toHaveAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'night'))
  })
})

describe('bleeding check', () => {
  it('pad soaked in under an hour shows the urgent banner at once, then heart racing shows Call 911', async () => {
    const store = renderAt('/mother/bleeding/hand')
    await tap(/My pad/)
    await tap(/Soaked/)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await tap(/Less than 1 hour/)

    const banner = screen.getByRole('alert')
    expect(banner).toHaveTextContent('Contact your care team now')
    expect(within(banner).getByRole('link', { name: 'Call your care team' })).toHaveAttribute('href', 'tel:+15195550100')

    await tap(/Heart racing/)
    const dialog = await screen.findByRole('alertdialog', { name: 'Call 911' })
    expect(within(dialog).getByRole('link', { name: 'Call 911' })).toHaveAttribute('href', 'tel:911')
    expect(dialog).toHaveTextContent('Nurse Priya has your report.')
    expect(within(dialog).getByRole('link', { name: /recent birth/ })).toHaveAttribute('href', '/mother/er')

    const report = latestReportFor(store.getSnapshot(), DEMO_IDS.maya)
    expect(report?.kind).toBe('bleeding')
    expect(report?.result.outcome).toBe('call-911')
  })

  it('a clot the size of the egg with neither sign: contact your care team now, quoting PCMCH', async () => {
    renderAt('/mother/bleeding/hand')
    await tap(/A clot/)
    await tap(/Egg or bigger/)
    await tap(/Neither/)
    const dialog = await screen.findByRole('alertdialog', { name: 'Contact your care team now' })
    expect(dialog).toHaveTextContent('passing blood clots larger than an egg')
    expect(within(dialog).getByRole('link', { name: 'Call your care team' })).toHaveAttribute('href', 'tel:+15195550100')
  })

  it('a pea clot with neither sign: calm, within the published line, her nurse can see it', async () => {
    renderAt('/mother/bleeding/hand')
    await tap(/A clot/)
    await tap(/Pea/)
    await tap(/Neither/)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Within the published line' })).toBeInTheDocument()
    expect(screen.getByText('Nurse Priya can see this.')).toBeInTheDocument()
  })

  it('the 911 signs are one tap away, and Back returns to the step with her answers kept', async () => {
    renderAt('/mother/bleeding/hand')
    await tap(/My pad/)
    await tap(/Medium/)
    await userEvent.click(screen.getByRole('link', { name: 'When to call 911' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'When to call 911' })
    expect(within(dialog).getByRole('link', { name: 'Call 911' })).toHaveAttribute('href', 'tel:911')
    await tap('Back to my check')
    expect(await screen.findByRole('heading', { name: 'When did you put this pad on?' })).toBeInTheDocument()
    await tap('Back')
    expect(screen.getByRole('button', { name: /Medium/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('a link straight to a later step goes to the first unanswered step', () => {
    renderAt('/mother/bleeding/now')
    expect(screen.getByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeInTheDocument()
  })
})

describe('urgent calls reach her nurse', () => {
  it('tapping Call 911 on the urgent screen records the tap on her report, for her nurse', async () => {
    const store = renderAt('/mother/bleeding/hand')
    await tap(/My pad/)
    await tap(/Soaked/)
    await tap(/Less than 1 hour/)
    await tap(/Heart racing/)
    const dialog = await screen.findByRole('alertdialog', { name: 'Call 911' })
    expect(latestReportFor(store.getSnapshot(), DEMO_IDS.maya)?.callTappedAt).toBeUndefined()
    fireEvent.click(within(dialog).getByRole('link', { name: 'Call 911' }))
    await waitFor(() => expect(latestReportFor(store.getSnapshot(), DEMO_IDS.maya)?.callTappedAt).toBeDefined())
  })

  it('tapping Call your care team on the contact screen records the tap too', async () => {
    const store = renderAt('/mother/headache')
    await tap('No')
    await tap('No')
    await tap(/Didn.t help/)
    const dialog = await screen.findByRole('alertdialog', { name: 'Contact your care team now' })
    fireEvent.click(within(dialog).getByRole('link', { name: 'Call your care team' }))
    await waitFor(() => expect(latestReportFor(store.getSnapshot(), DEMO_IDS.maya)?.callTappedAt).toBeDefined())
  })

  it('the banner call mid-check has no saved report yet, so nothing is recorded', async () => {
    const store = renderAt('/mother/bleeding/hand')
    await tap(/My pad/)
    await tap(/Soaked/)
    await tap(/Less than 1 hour/)
    fireEvent.click(within(screen.getByRole('alert')).getByRole('link', { name: 'Call your care team' }))
    expect(store.getSnapshot().reports.filter((r) => r.motherId === DEMO_IDS.maya)).toHaveLength(0)
  })

  it('the ER summary call records the tap on tonight’s report', async () => {
    const store = createLocalStore({ storage: localStorage, channel: null, realNow })
    const report = await store.submitBleedingReport({
      motherId: DEMO_IDS.maya,
      answers: { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' },
    })
    renderAt('/mother/er', store)
    fireEvent.click(screen.getByRole('link', { name: 'Call 519-555-0100' }))
    await waitFor(() => expect(store.getSnapshot().reports.find((r) => r.id === report.id)?.callTappedAt).toBeDefined())
  })
})

describe('headache check', () => {
  it('three taps; Tylenol not helping means contact your care team now', async () => {
    const store = renderAt('/mother/headache')
    await tap('No')
    await tap('No')
    await tap(/Didn.t help/)
    const dialog = await screen.findByRole('alertdialog', { name: 'Contact your care team now' })
    expect(dialog).toHaveTextContent('Tylenol or Advil')
    expect(latestReportFor(store.getSnapshot(), DEMO_IDS.maya)?.result.outcome).toBe('contact-care-team')
  })

  it('a yes on the first question shows the urgent banner straight away', async () => {
    renderAt('/mother/headache')
    await tap('Yes')
    expect(screen.getByRole('alert')).toHaveTextContent('Contact your care team now')
  })

  it('not sure goes to her nurse, calmly', async () => {
    renderAt('/mother/headache')
    await tap(/Not sure/)
    await tap('No')
    await tap(/Helped/)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Your nurse will look at this' })).toBeInTheDocument()
  })
})

describe('recent birth summary for ER triage', () => {
  it('shows who she is, days since birth, type of birth, tonight’s report and the care team number', async () => {
    const store = createLocalStore({ storage: localStorage, channel: null, realNow })
    await store.submitBleedingReport({
      motherId: DEMO_IDS.maya,
      answers: { clot: 'none', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'heart-racing' },
    })
    renderAt('/mother/er', store)
    expect(screen.getByRole('heading', { name: 'Recent birth' })).toBeInTheDocument()
    expect(screen.getByText('Maya R.')).toBeInTheDocument()
    expect(screen.getByText('Gave birth 9 days ago')).toBeInTheDocument()
    expect(screen.getByText('C-section')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Tonight’s report' })).toBeInTheDocument()
    expect(screen.getByText('Soaked, on for less than 1 hour')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Call 519-555-0100' })).toHaveAttribute('href', 'tel:+15195550100')
  })
})
