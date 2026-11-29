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
const heading = (name: string | RegExp) => screen.findByRole('heading', { name })
const todays = (store: DemoStore) => checkInOn(store.getSnapshot(), DEMO_IDS.maya, toIsoDate(store.now()))
const skipSplash = () => fireEvent.pointerDown(screen.getByTestId('vela-splash'))

/** Maya (C-section): answer the six questions with calm answers, overriding any by question. */
async function answerCheckIn(overrides: Partial<Record<'feeling' | 'bleeding' | 'pain' | 'incision' | 'fever' | 'rightNow', string>> = {}) {
  const a = { feeling: 'Good', bleeding: 'Getting lighter', pain: 'No', incision: 'Looks fine', fever: 'No', rightNow: 'None of these', ...overrides }
  await heading('How are you feeling today?')
  await tap(a.feeling)
  await heading('How is your bleeding?')
  await tap(a.bleeding)
  await heading('Any new pain?')
  await tap(a.pain)
  await heading('How does your incision look?')
  await tap(a.incision)
  await heading('Fever or chills?')
  await tap(a.fever)
  await heading('Any of these right now?')
  await tap(a.rightNow)
}

beforeEach(() => {
  resetSplashGateForTests()
  sessionStorage.clear()
})

describe('mother home', () => {
  it('plays the opening screen on home, and a tap skips it', () => {
    renderAt('/mother')
    const splash = screen.getByTestId('vela-splash')
    expect(splash).toHaveAttribute('aria-hidden', 'true')
    skipSplash()
    expect(screen.queryByTestId('vela-splash')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Hi Maya' })).toBeInTheDocument()
    expect(screen.getByText('Day 9')).toBeInTheDocument()
  })

  it('skips the opening screen when a link opens straight into a check', () => {
    renderAt('/mother/bleeding')
    expect(screen.queryByTestId('vela-splash')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeInTheDocument()
  })

  it('makes today’s check-in the one big action: overdue after her usual time, with her week as dots', () => {
    renderAt('/mother')
    expect(screen.getByRole('heading', { name: 'Check-in overdue' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start' })).toHaveAttribute('href', '/mother/checkin')
    const week = screen.getByRole('list', { name: 'Your week' })
    expect(within(week).getAllByRole('listitem')).toHaveLength(7)
    expect(within(week).getByText('Day 9: not yet')).toBeInTheDocument()
  })

  it('has no care-team panel, no day/night button, no standing nurse card and no sources', () => {
    renderAt('/mother')
    skipSplash()
    expect(screen.queryByRole('region', { name: 'Your care team' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Night mode' })).not.toBeInTheDocument()
    expect(screen.queryByText(/From Nurse Priya/)).not.toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/PCMCH|Source|published/i)
  })

  it('offers the single checks, with Incision only after a C-section, and Ask your nurse', () => {
    renderAt('/mother')
    expect(screen.getByRole('link', { name: 'Bleeding' })).toHaveAttribute('href', '/mother/bleeding')
    expect(screen.getByRole('link', { name: 'Headache' })).toHaveAttribute('href', '/mother/headache')
    expect(screen.getByRole('link', { name: 'Incision' })).toHaveAttribute('href', '/mother/incision')
    expect(screen.getByRole('link', { name: 'Something else' })).toHaveAttribute('href', '/mother/ask')
    expect(screen.getByRole('link', { name: 'Ask your nurse' })).toHaveAttribute('href', '/mother/ask')
  })

  it('marks Ask your nurse when her nurse has replied, until she opens the conversation', async () => {
    const store = createLocalStore({ storage: localStorage, channel: null, realNow })
    await store.sendNurseMessage({ motherId: DEMO_IDS.maya, from: 'nurse', nurseId: DEMO_IDS.priya, text: 'How is the pain today?' })
    renderAt('/mother', store)
    skipSplash()
    const ask = screen.getByRole('link', { name: 'Ask your nurse, new reply' })
    await userEvent.click(ask)
    await heading('Ask your nurse')
    await waitFor(() => expect(store.getSnapshot().nurseMessages.every((m) => m.from !== 'nurse' || m.readAt)).toBe(true))
    await userEvent.click(screen.getByRole('link', { name: 'Home' }))
    expect(await screen.findByRole('link', { name: 'Ask your nurse' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /new reply/ })).not.toBeInTheDocument()
  })

  it('a mother after a vaginal birth has no incision tile and five questions', async () => {
    renderAt('/mother/checkin?mother=mother-rosa')
    expect(screen.getByText(/Step 1 of 5/)).toBeInTheDocument()
    renderAt('/mother?mother=mother-rosa')
    expect(screen.queryByRole('link', { name: 'Incision' })).not.toBeInTheDocument()
  })

  it('My circle and the ER summary sit behind More', async () => {
    renderAt('/mother')
    skipSplash()
    expect(screen.queryByRole('link', { name: 'My circle' })).not.toBeInTheDocument()
    await tap('More')
    expect(screen.getByRole('link', { name: 'Recent birth, for the ER' })).toHaveAttribute('href', '/mother/er')
    await userEvent.click(screen.getByRole('link', { name: 'My circle' }))
    expect(await heading('My circle')).toBeInTheDocument()
  })

  it('shows one tappable line when her nurse has just done something for her, and none for older actions', async () => {
    const store = createLocalStore({ storage: localStorage, channel: null, realNow })
    renderAt('/mother', store)
    expect(screen.queryByRole('link', { name: /From Nurse Priya/ })).not.toBeInTheDocument()
    await act(() =>
      store.addNurseAction({ motherId: DEMO_IDS.maya, nurseId: DEMO_IDS.priya, kind: 'called', noteToMother: 'Priya will call you before 10 p.m.' }),
    )
    const line = screen.getByRole('link', { name: 'From Nurse Priya: Priya will call you before 10 p.m.' })
    expect(line).toHaveAttribute('href', '/mother/ask')
  })
})

describe('daily check-in', () => {
  it('six taps, all calm: all good today, saved with her answers, and home says it is done', async () => {
    const store = renderAt('/mother/checkin')
    await answerCheckIn()
    expect(await heading('All good today')).toBeInTheDocument()
    expect(screen.getByText('Nurse Priya has your check-in')).toBeInTheDocument()
    const saved = todays(store)
    expect(saved?.status).toBe('fine')
    expect(saved?.answers).toEqual({ feeling: 'good', bleeding: 'lighter', pain: 'none', incision: 'fine', fever: 'no', rightNow: 'none' })
    expect(saved?.result?.outcome).toBe('okay')

    await tap('Done')
    expect(await heading('Done for today')).toBeInTheDocument()
    expect(screen.getByText('Nurse Priya has it')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Start' })).not.toBeInTheDocument()
  })

  it('shows a segmented bar and keeps Back on every question', async () => {
    renderAt('/mother/checkin')
    expect(screen.getByText(/Step 1 of 6/)).toBeInTheDocument()
    await tap('Good')
    await heading('How is your bleeding?')
    await tap('Back')
    expect(await heading('How are you feeling today?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Good/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('low or worried: her nurse will look at it today, and it counts as not sure', async () => {
    const store = renderAt('/mother/checkin')
    await answerCheckIn({ feeling: 'Low or worried' })
    expect(await heading('Nurse Priya will look at this today')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(todays(store)?.status).toBe('not-sure')
  })

  it('a fever of 38°C: contact your care team now, in one sentence, and the call tap reaches her nurse', async () => {
    const store = renderAt('/mother/checkin')
    await answerCheckIn({ fever: '38°C or higher' })
    const dialog = await screen.findByRole('alertdialog', { name: 'Contact your care team now' })
    expect(dialog).toHaveTextContent('You told us about a fever of 38°C or higher.')
    expect(dialog).toHaveTextContent('Nurse Priya has your check-in')
    expect(dialog.textContent).not.toMatch(/PCMCH|Source|published/i)
    expect(todays(store)?.status).toBe('not-fine')

    fireEvent.click(within(dialog).getByRole('link', { name: 'Call your care team' }))
    await waitFor(() => expect(todays(store)?.callTappedAt).toBeDefined())
  })

  it('back home without calling, the call button stays in place of the calm tick', async () => {
    const store = renderAt('/mother/checkin')
    await answerCheckIn({ fever: 'Chills or very unwell' })
    await userEvent.click(await screen.findByRole('button', { name: 'Home' }))
    const card = await screen.findByRole('region', { name: 'Contact your care team now' })
    fireEvent.click(within(card).getByRole('link', { name: 'Call your care team' }))
    await waitFor(() => expect(todays(store)?.callTappedAt).toBeDefined())
    expect(await heading('Done for today')).toBeInTheDocument()
  })

  it('any sign on the last screen goes straight to Call 911', async () => {
    const store = renderAt('/mother/checkin')
    await answerCheckIn({ rightNow: 'Chest pain' })
    const dialog = await screen.findByRole('alertdialog', { name: 'Call 911' })
    expect(within(dialog).getByRole('link', { name: 'Call 911' })).toHaveAttribute('href', 'tel:911')
    expect(todays(store)?.result?.outcome).toBe('call-911')
  })

  it('heavier bleeding goes into the bleeding check and comes back to finish', async () => {
    const store = renderAt('/mother/checkin')
    await tap('Good')
    await heading('How is your bleeding?')
    await tap('Heavier or clots')
    await heading('Put the card beside it. Take a photo.')
    await userEvent.click(await screen.findByRole('link', { name: /Answer by hand/ }))
    await heading('What do you want to check?')
    await tap(/A clot/)
    await tap(/Pea/)
    await tap(/Neither/)
    expect(await heading('Any new pain?')).toBeInTheDocument()
    await tap('No')
    await tap('Looks fine')
    await tap('No')
    await tap('None of these')
    expect(await heading('All good today')).toBeInTheDocument()
    const report = latestReportFor(store.getSnapshot(), DEMO_IDS.maya)
    expect(report?.kind).toBe('bleeding')
    expect(todays(store)?.reportIds).toEqual([report?.id])
    expect(todays(store)?.answers?.bleeding).toBe('heavier')
  })

  it('a headache goes into the headache check; a contact-now answer there shows at the end of the check-in', async () => {
    const store = renderAt('/mother/checkin')
    await tap('Good')
    await tap('Getting lighter')
    await heading('Any new pain?')
    await tap('Headache')
    await heading(/sudden, very bad/)
    await tap('No')
    await tap('No')
    await tap(/Didn.t help/)
    expect(await heading('How does your incision look?')).toBeInTheDocument()
    await tap('Looks fine')
    await tap('No')
    await tap('None of these')
    const dialog = await screen.findByRole('alertdialog', { name: 'Contact your care team now' })
    expect(dialog).toHaveTextContent('You told us Tylenol or Advil did not help.')
    expect(todays(store)?.result?.outcome).toBe('contact-care-team')
  })

  it('a 911 result inside the bleeding check interrupts the check-in at once and saves it as it stands', async () => {
    const store = renderAt('/mother/checkin')
    await tap('Good')
    await heading('How is your bleeding?')
    await tap('Heavier or clots')
    await userEvent.click(await screen.findByRole('link', { name: /Answer by hand/ }))
    await tap(/My pad/)
    await tap(/Soaked/)
    await tap(/Less than 1 hour/)
    await tap(/Heart racing/)
    const dialog = await screen.findByRole('alertdialog', { name: 'Call 911' })
    expect(dialog).toHaveTextContent('Nurse Priya has your report')
    await waitFor(() => expect(todays(store)?.result?.outcome).toBe('call-911'))
    expect(todays(store)?.answers).toEqual({ feeling: 'good', bleeding: 'heavier' })
    fireEvent.click(within(dialog).getByRole('link', { name: 'Call 911' }))
    await waitFor(() => expect(latestReportFor(store.getSnapshot(), DEMO_IDS.maya)?.callTappedAt).toBeDefined())
  })

  it('a third low day still sends Sam the gentle note she allowed', async () => {
    const store = createLocalStore({ storage: localStorage, channel: null, realNow })
    const today = toIsoDate(store.now())
    await store.submitCheckIn({ motherId: DEMO_IDS.maya, answer: 'not-sure', date: addDays(today, -2) })
    await store.submitCheckIn({ motherId: DEMO_IDS.maya, answer: 'not-fine', date: addDays(today, -1) })
    renderAt('/mother/checkin', store)
    await answerCheckIn({ feeling: 'Low or worried' })
    await heading('Nurse Priya will look at this today')
    expect(store.getSnapshot().messages.some((m) => m.memberId === DEMO_IDS.sam && m.reason === 'low-mood-run')).toBe(true)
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
    expect(dialog).toHaveTextContent('Nurse Priya has your report')
    expect(latestReportFor(store.getSnapshot(), DEMO_IDS.maya)?.result.outcome).toBe('call-911')
  })

  it('a clot the size of the egg: contact your care team now, said in her words', async () => {
    renderAt('/mother/bleeding/hand')
    await tap(/A clot/)
    await tap(/Egg or bigger/)
    await tap(/Neither/)
    const dialog = await screen.findByRole('alertdialog', { name: 'Contact your care team now' })
    expect(dialog).toHaveAccessibleDescription(/You told us about a clot as big as the egg\./)
    expect(within(dialog).getByRole('link', { name: 'Call your care team' })).toHaveAttribute('href', 'tel:+15195550100')
  })

  it('a pea clot with neither sign: all good, her nurse has it', async () => {
    renderAt('/mother/bleeding/hand')
    await tap(/A clot/)
    await tap(/Pea/)
    await tap(/Neither/)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(await heading('All good')).toBeInTheDocument()
    expect(screen.getByText('Nurse Priya has your report')).toBeInTheDocument()
  })

  it('the 911 signs are one tap away, and Back returns to the step with her answers kept', async () => {
    renderAt('/mother/bleeding/hand')
    await tap(/My pad/)
    await tap(/Medium/)
    await userEvent.click(screen.getByRole('link', { name: 'When to call 911' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'When to call 911' })
    expect(within(dialog).getByRole('link', { name: 'Call 911' })).toHaveAttribute('href', 'tel:911')
    await tap('Back to my check')
    expect(await heading('When did you put this pad on?')).toBeInTheDocument()
    await tap('Back')
    expect(screen.getByRole('button', { name: /Medium/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('a link straight to a later step goes to the first unanswered step', () => {
    renderAt('/mother/bleeding/now')
    expect(screen.getByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeInTheDocument()
  })
})

describe('urgent calls reach her nurse', () => {
  it('tapping Call your care team on the contact screen records the tap on the report', async () => {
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
    const report = await store.submitBleedingReport({ motherId: DEMO_IDS.maya, answers: { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' } })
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
    expect(await heading('Nurse Priya will look at this today')).toBeInTheDocument()
  })
})

describe('incision check', () => {
  it('three taps; leaking or opening means contact your care team now', async () => {
    const store = renderAt('/mother/incision')
    expect(screen.getByRole('heading', { name: 'Is it red, swollen or warm?' })).toBeInTheDocument()
    await tap('No')
    await tap('Yes')
    expect(screen.getByRole('alert')).toHaveTextContent('Contact your care team now')
    await tap('No')
    const dialog = await screen.findByRole('alertdialog', { name: 'Contact your care team now' })
    expect(dialog).toHaveTextContent('You told us your incision is leaking or opening.')
    const report = latestReportFor(store.getSnapshot(), DEMO_IDS.maya)
    expect(report?.kind).toBe('incision')
    expect(report?.result.outcome).toBe('contact-care-team')
  })

  it('all no: all good', async () => {
    renderAt('/mother/incision')
    await tap('No')
    await tap('No')
    await tap('No')
    expect(await heading('All good')).toBeInTheDocument()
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
