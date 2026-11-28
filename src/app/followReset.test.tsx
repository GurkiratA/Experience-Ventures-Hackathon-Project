import { act, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { MemoryRouter } from 'react-router'
import { DEMO_IDS, SCENE_CHECK_IN, StoreProvider, createLocalStore, type DemoStore } from '@/data'
import { resetSplashGateForTests } from '@/mother/splashGate'
import { ThemeProvider } from '@/ui'
import { AppRoutes } from './App'
import { viewRootFor } from './followReset'

// Each call is a millisecond later, so a reset writes a seed with a new seededAt, as it does live.
let tick = 0
const realNow = () => new Date(2026, 10, 28, 12, 0, 0, tick++)

function renderAt(path: string): DemoStore {
  const store = createLocalStore({ storage: localStorage, channel: null, realNow })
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

beforeEach(() => {
  resetSplashGateForTests()
  sessionStorage.clear()
})

describe('viewRootFor', () => {
  it('finds the view a screen belongs to', () => {
    expect(viewRootFor('/mother')).toBe('/mother')
    expect(viewRootFor('/mother/er')).toBe('/mother')
    expect(viewRootFor('/mother/circle/circle-sam')).toBe('/mother')
    expect(viewRootFor('/nurse/mother/mother-maya')).toBe('/nurse')
    expect(viewRootFor('/circle/help')).toBe('/circle')
  })

  it('leaves the presenter pages and look-alike paths alone', () => {
    expect(viewRootFor('/')).toBeUndefined()
    expect(viewRootFor('/demo')).toBeUndefined()
    expect(viewRootFor('/mothers')).toBeUndefined()
  })
})

describe('reset follows into every view', () => {
  it('sends the mother back to her home and drops answers in progress', async () => {
    const store = renderAt('/mother/er')
    expect(await screen.findByRole('heading', { name: 'Recent birth' })).toBeInTheDocument()
    sessionStorage.setItem(`vela.mother.${DEMO_IDS.maya}.bleeding`, JSON.stringify({ path: 'pad', padFill: 'soaked' }))
    sessionStorage.setItem('other.key', 'kept')

    await act(() => store.reset())

    expect(await screen.findByRole('heading', { name: 'Hi Maya' })).toBeInTheDocument()
    expect(sessionStorage.getItem(`vela.mother.${DEMO_IDS.maya}.bleeding`)).toBeNull()
    expect(sessionStorage.getItem('other.key')).toBe('kept')
  })

  it('closes the open mother on the nurse screen', async () => {
    const store = renderAt(`/nurse/mother/${DEMO_IDS.maya}`)
    expect(await screen.findByRole('heading', { name: 'Maya R.' })).toBeInTheDocument()

    await act(() => store.reset())

    expect(await screen.findByRole('heading', { name: 'Pick a mother' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Maya R.' })).not.toBeInTheDocument()
  })

  it('does nothing until a reset happens', async () => {
    const store = renderAt('/mother/er')
    await act(() => store.submitCheckIn({ motherId: DEMO_IDS.maya, answer: 'fine' }))
    expect(screen.getByRole('heading', { name: 'Recent birth' })).toBeInTheDocument()
  })
})

describe('demo scenes follow into every view', () => {
  it("opens the bleeding check on the mother's phone for the bleeding beat", async () => {
    const store = renderAt('/mother')
    expect(await screen.findByRole('heading', { name: 'Hi Maya' })).toBeInTheDocument()

    await act(() => store.loadScene('bleeding'))

    expect(await screen.findByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeInTheDocument()
  })

  it('still lands on the beat when the screen it left redirects itself (check-in result going home)', async () => {
    const seed = createLocalStore({ storage: localStorage, channel: null, realNow })
    const checkIn = await seed.submitCheckIn({ motherId: DEMO_IDS.maya, answers: SCENE_CHECK_IN })
    const store = createLocalStore({ storage: localStorage, channel: null, realNow })
    // StrictMode runs a freshly mounted screen's effects twice, as the dev server does: the result
    // screen's redirect home then fires after the beat's navigation.
    render(
      <StrictMode>
        <ThemeProvider>
          <StoreProvider store={store}>
            <MemoryRouter initialEntries={[`/mother/checkin/result/${checkIn.id}`]}>
              <AppRoutes />
            </MemoryRouter>
          </StoreProvider>
        </ThemeProvider>
      </StrictMode>,
    )
    expect(await screen.findByRole('button', { name: /done/i })).toBeInTheDocument()

    await act(() => store.loadScene('bleeding'))

    expect(await screen.findByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeInTheDocument()
  })

  it('sends the mother home from another screen when a beat starts there', async () => {
    const store = renderAt('/mother/er')
    expect(await screen.findByRole('heading', { name: 'Recent birth' })).toBeInTheDocument()

    await act(() => store.loadScene('quiet'))

    expect(await screen.findByRole('heading', { name: 'Hi Maya' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Recent birth' })).not.toBeInTheDocument()
  })

  it("closes the open mother on the nurse screen for the nurse's beat", async () => {
    const store = renderAt(`/nurse/mother/${DEMO_IDS.maya}`)
    expect(await screen.findByRole('heading', { name: 'Maya R.' })).toBeInTheDocument()

    await act(() => store.loadScene('nurse'))

    expect(await screen.findByRole('heading', { name: 'Pick a mother' })).toBeInTheDocument()
  })
})
