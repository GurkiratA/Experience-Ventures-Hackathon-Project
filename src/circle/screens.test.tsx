import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { DEMO_IDS, StoreProvider, circleMemberById, createLocalStore, latestNudgeForMember, messagesForMember, type DemoStore } from '@/data'
import { ThemeProvider } from '@/ui'
import { CircleHome } from './CircleHome'
import { MyCircle } from './MyCircle'
import { withCircleTexts } from './withCircleTexts'

const realNow = () => new Date(2026, 10, 28, 20, 0)

function renderAt(path: string) {
  const store: DemoStore = withCircleTexts(createLocalStore({ storage: null, channel: null, realNow, writesCircleTexts: false }))
  const user = userEvent.setup()
  render(
    <ThemeProvider>
      <StoreProvider store={store}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/circle/*" element={<CircleHome />} />
            <Route path="/mother/circle/*" element={<MyCircle />} />
            <Route path="/mother" element={<p>Mother home</p>} />
          </Routes>
        </MemoryRouter>
      </StoreProvider>
    </ThemeProvider>,
  )
  return { store, user }
}

const HEALTH_WORDS = /bleed|blood|clot|headache|vision|not fine|not sure|mood|depress|diagnos|detect|report|outcome/i

describe("the helper's phone (/circle)", () => {
  it('shows the welcome text, then the text after two missed check-ins, and never her answers', async () => {
    const { store } = renderAt('/circle')
    expect(screen.getByRole('heading', { name: 'Hi Sam' })).toBeInTheDocument()
    const thread = screen.getByRole('log')
    expect(within(thread).getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(thread).toHaveTextContent('added you to her circle')

    await act(async () => {
      await store.submitBleedingReport({
        motherId: DEMO_IDS.maya,
        answers: { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' },
      })
      await store.advanceDay()
      await store.advanceDay()
    })
    expect(thread).toHaveTextContent("Maya hasn't checked in for 2 days. Could you look in on her today?")
    expect(thread.textContent).not.toMatch(HEALTH_WORDS)
  })

  it('shows whether she checked in only to people she allows, and never what she answered', async () => {
    const { store, user } = renderAt('/circle/help')
    await act(() => store.submitCheckIn({ motherId: DEMO_IDS.maya, answer: 'not-fine' }))
    expect(screen.getByText('Maya checked in today.')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(HEALTH_WORDS)

    await act(() => store.updateCircleConsent({ memberId: DEMO_IDS.sam, consent: { seesCheckInStatus: false } }))
    expect(screen.queryByText(/checked in/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: /Texts/ }))
    expect(screen.getByRole('log')).toBeInTheDocument()
  })

  it('shows nothing asked of Sam until a nudge comes', () => {
    renderAt('/circle/help')
    expect(screen.getByText('Nothing asked of you right now.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: "I've checked on her" })).not.toBeInTheDocument()
  })

  it("a nurse's nudge: Sam sees it, taps \"I've checked on her\" and it is recorded", async () => {
    const { store, user } = renderAt('/circle/help')
    await act(() => store.nudgeCircle({ motherId: DEMO_IDS.maya, nurseId: DEMO_IDS.priya, wording: 'check-in' }))
    const card = screen.getByRole('article', { name: 'Latest text' })
    expect(card).toHaveTextContent('Hi Sam, Nurse Priya here. Maya could use a check-in today.')
    expect(card).toHaveTextContent('Sent today, 8 p.m.')
    expect(screen.queryByText('Nothing asked of you right now.')).not.toBeInTheDocument()

    await user.click(within(card).getByRole('button', { name: "I've checked on her" }))
    expect(screen.getByText('You checked on her')).toBeInTheDocument()
    expect(within(card).queryByRole('button')).not.toBeInTheDocument()
    expect(latestNudgeForMember(store.getSnapshot(), DEMO_IDS.sam)?.acknowledgedAt).toEqual(expect.any(String))
    expect(document.body.textContent).not.toMatch(HEALTH_WORDS)
  })

  it('the Help tab says "New" for a nudge Sam has not acknowledged, and not after', async () => {
    const { store, user } = renderAt('/circle')
    expect(screen.getByRole('link', { name: 'Help' })).toBeInTheDocument()
    await act(() => store.nudgeCircle({ motherId: DEMO_IDS.maya, nurseId: DEMO_IDS.priya, wording: 'check-in' }))
    await user.click(screen.getByRole('link', { name: /Help\s*New/ }))
    await user.click(screen.getByRole('button', { name: "I've checked on her" }))
    expect(screen.getByRole('link', { name: 'Help' })).toBeInTheDocument()
    expect(screen.queryByText('New')).not.toBeInTheDocument()
  })

  it('presenter controls open with P, move the day and stay hidden inside a demo frame', async () => {
    const { store, user } = renderAt('/circle')
    expect(screen.queryByRole('heading', { name: 'Presenter' })).not.toBeInTheDocument()
    await user.keyboard('p')
    expect(screen.getByText('Maya is on day 9')).toBeInTheDocument()
    expect(screen.getByText('Missed in a row: 0 of 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next day' }))
    await user.click(screen.getByRole('button', { name: 'Next day' }))
    expect(screen.getByText('Maya is on day 11')).toBeInTheDocument()
    expect(screen.getByText('Missed in a row: 2 of 2')).toBeInTheDocument()
    expect(messagesForMember(store.getSnapshot(), DEMO_IDS.sam).some((m) => m.reason === 'missed-check-ins')).toBe(true)
  })

  it('has no presenter controls inside a /demo frame', async () => {
    const { user } = renderAt('/circle?frame=1')
    expect(screen.queryByRole('button', { name: 'Presenter' })).not.toBeInTheDocument()
    await user.keyboard('p')
    expect(screen.queryByRole('heading', { name: 'Presenter' })).not.toBeInTheDocument()
  })
})

describe('her circle (/mother/circle)', () => {
  it('lists her people with what each one hears, and the most private choice for a new person', async () => {
    const { store, user } = renderAt('/mother/circle')
    expect(screen.getByRole('heading', { name: 'My circle' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Sam\s*Partner\s*Texts\s*Nurse\s*Check-in\s*Hard days/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Nadia\s*Parent\s*Nurse/ })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /Add someone/ }))
    await user.click(screen.getByRole('button', { name: /Friend/ }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Type a name to go on.')
    await user.type(screen.getByRole('textbox', { name: 'What is their name?' }), 'Lee{Enter}')
    await user.type(screen.getByRole('textbox', { name: "Lee's phone number" }), '555-0199')
    await user.click(screen.getByRole('button', { name: 'Add Lee' }))

    expect(await screen.findByRole('heading', { name: 'Lee' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Lee is in your circle. Nothing is shared until you turn it on.')
    const lee = store.getSnapshot().circle.find((c) => c.name === 'Lee')!
    expect(lee.consent).toEqual({ nudgeIfQuiet: false, seesCheckInStatus: false, shareMood: false, canBeAskedToHelp: false })
    expect(screen.getAllByText('Off')).toHaveLength(4)
    expect(messagesForMember(store.getSnapshot(), lee.id).map((m) => m.reason)).toEqual(['welcome'])
  })

  it('one decision per screen: she lets Nadia hear about hard days, after seeing exactly what Nadia would get', async () => {
    const { store, user } = renderAt('/mother/circle')
    await user.click(screen.getByRole('link', { name: /Nadia/ }))
    await user.click(screen.getByRole('link', { name: /Tell Nadia about hard days/ }))
    expect(screen.getByRole('heading', { name: 'Tell Nadia when you have hard days?' })).toBeInTheDocument()
    expect(screen.getByText(/Hi Nadia, Maya has had a few hard days/)).toBeInTheDocument()
    expect(screen.getByText('Your nurse sees hard days either way.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /No/ })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: /Yes/ }))
    expect(await screen.findByRole('heading', { name: 'Nadia' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Saved. Tell Nadia about hard days: on.')
    expect(circleMemberById(store.getSnapshot(), DEMO_IDS.nadia)?.consent.shareMood).toBe(true)
  })

  it('removes someone after one clear question', async () => {
    const { store, user } = renderAt('/mother/circle/circle-nadia')
    await user.click(screen.getByRole('link', { name: 'Remove Nadia' }))
    await user.click(screen.getByRole('button', { name: /Yes, remove Nadia/ }))
    expect(await screen.findByRole('heading', { name: 'My circle' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Nadia is out of your circle.')
    expect(screen.queryByRole('link', { name: /Nadia/ })).not.toBeInTheDocument()
    expect(circleMemberById(store.getSnapshot(), DEMO_IDS.nadia)).toBeUndefined()
  })

  it('every control she taps is at least 56px tall', async () => {
    const { user } = renderAt('/mother/circle')
    const tall = /\bmin-h-(tap|tile|20)\b/
    const check = () => {
      for (const el of screen.queryAllByRole('link').concat(screen.queryAllByRole('button'))) {
        if (el.textContent === 'Presenter') continue
        expect(el.className, el.textContent ?? '').toMatch(tall)
      }
    }
    check()
    await user.click(screen.getByRole('link', { name: /Sam/ }))
    check()
    await user.click(screen.getByRole('link', { name: /Text Sam if I go quiet/ }))
    check()
  })
})
