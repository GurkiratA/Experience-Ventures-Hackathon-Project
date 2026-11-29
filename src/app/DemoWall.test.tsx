import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { StoreProvider, createLocalStore, type DemoStore } from '@/data'
import { ThemeProvider } from '@/ui'
import { DemoWall } from './DemoWall'

// Each call is a millisecond later, so every load and reset writes a new time, as it does live.
let tick = 0
const realNow = () => new Date(2026, 10, 28, 12, 0, 0, tick++)

function renderWall(): { store: DemoStore; container: HTMLElement } {
  const store = createLocalStore({ storage: localStorage, channel: null, realNow })
  const { container } = render(
    <ThemeProvider>
      <StoreProvider store={store}>
        <MemoryRouter initialEntries={['/demo']}>
          <DemoWall />
        </MemoryRouter>
      </StoreProvider>
    </ThemeProvider>,
  )
  return { store, container }
}

const figure = (container: HTMLElement, view: string) => container.querySelector<HTMLElement>(`figure[data-view="${view}"]`)!
const stripButtons = () => within(screen.getByRole('navigation', { name: 'Story beats' })).getAllByRole('button')
const switcher = () => within(screen.getByRole('group', { name: 'Screen' }))
const key = (k: string) => fireEvent.keyDown(window, { key: k })
/** The views on show: the others are hidden. */
const shown = (container: HTMLElement) =>
  ['mother', 'circle', 'nurse'].filter((view) => !figure(container, view).classList.contains('hidden'))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

describe('DemoWall', () => {
  it('keeps the three devices, each in its own frame, with one on the stage', () => {
    const { container } = renderWall()
    const titles = Array.from(container.querySelectorAll('iframe')).map((f) => f.title)
    expect(titles).toEqual(["Maya's phone", "Sam's phone", "Nurse Priya's screen"])
    expect(shown(container)).toEqual(['mother'])
  })

  it('has a screen switcher at the top: the three screens and all three', () => {
    renderWall()
    expect(switcher().getAllByRole('button').map((b) => b.getAttribute('data-screen'))).toEqual(['mother', 'circle', 'nurse', 'all'])
    for (const name of ["Maya's phone", "Sam's phone", 'Nurse Priya', 'All three']) {
      expect(switcher().getByRole('button', { name: new RegExp(name) })).toBeInTheDocument()
    }
  })

  it('has a strip of seven beats after the three parts, by name', () => {
    renderWall()
    expect(stripButtons()).toHaveLength(7)
    const parts = Array.from(screen.getByRole('navigation', { name: 'Story beats' }).querySelectorAll('[data-part]'))
    expect(parts.map((p) => p.querySelector('p')?.textContent)).toEqual(['The mother', 'Her circle', 'Her nurse'])
    expect(parts.map((p) => within(p as HTMLElement).getAllByRole('button').length)).toEqual([2, 2, 3])
  })

  it('marks the current part and shows the slides cue only after its last beat', async () => {
    const { store, container } = renderWall()
    fireEvent.click(stripButtons()[0]!)
    await waitFor(() => expect(store.getSnapshot().scene?.id).toBe('check-in'))
    expect(container.querySelector('[data-part="mother"]')).toHaveAttribute('aria-current', 'true')
    expect(container.querySelector('[data-cue="slides"]')).toBeNull()

    key('ArrowRight')
    await waitFor(() => expect(store.getSnapshot().scene?.id).toBe('bleeding'))
    expect(await screen.findByText('Back to the slides')).toBeInTheDocument()

    key('ArrowRight')
    await waitFor(() => expect(store.getSnapshot().scene?.id).toBe('quiet'))
    expect(container.querySelector('[data-part="circle"]')).toHaveAttribute('aria-current', 'true')
    expect(container.querySelector('[data-part="mother"]')).not.toHaveAttribute('aria-current')
    expect(container.querySelector('[data-cue="slides"]')).toBeNull()
  })

  it('opens each beat on the screen where its action is, the others off the stage', async () => {
    const { store, container } = renderWall()
    const opening = { 'check-in': 'mother', bleeding: 'mother', quiet: 'circle', 'low-mood': 'nurse', nurse: 'nurse', ask: 'mother', setup: 'nurse' }
    for (const [i, [scene, view]] of Object.entries(opening).entries()) {
      fireEvent.click(stripButtons()[i]!)
      await waitFor(() => expect(store.getSnapshot().scene?.id).toBe(scene))
      expect(stripButtons()[i]).toHaveAttribute('aria-current', 'step')
      await waitFor(() => expect(shown(container)).toEqual([view]))
      expect(switcher().getByRole('button', { pressed: true })).toHaveAttribute('data-screen', view)
    }
    expect(await screen.findByText('Her nurse sets her up in a minute')).toBeInTheDocument()
  })

  it('switches screens with one press or one key, and Esc goes back to the opening screen', async () => {
    const { store, container } = renderWall()
    fireEvent.click(stripButtons()[2]!)
    await waitFor(() => expect(store.getSnapshot().scene?.id).toBe('quiet'))
    await waitFor(() => expect(shown(container)).toEqual(['circle']))

    fireEvent.click(switcher().getByRole('button', { name: /Nurse Priya/ }))
    expect(shown(container)).toEqual(['nurse'])

    key('m')
    expect(shown(container)).toEqual(['mother'])

    key('a')
    expect(shown(container)).toEqual(['mother', 'circle', 'nurse'])
    // In all three, the views with nothing to do in the beat are dimmed.
    expect(figure(container, 'mother')).toHaveAttribute('data-dimmed')
    expect(figure(container, 'circle')).not.toHaveAttribute('data-dimmed')

    // A second A, or Esc, goes back to the screen the beat opens on.
    key('a')
    expect(shown(container)).toEqual(['circle'])
    key('n')
    key('Escape')
    expect(shown(container)).toEqual(['circle'])

    // The next beat opens on its own screen again.
    key('s')
    key('ArrowRight')
    await waitFor(() => expect(store.getSnapshot().scene?.id).toBe('low-mood'))
    await waitFor(() => expect(shown(container)).toEqual(['nurse']))
  })

  it('marks a screen off the stage when something reaches it, until it is shown', async () => {
    const { store } = renderWall()
    fireEvent.click(stripButtons()[3]!)
    await waitFor(() => expect(store.getSnapshot().scene?.id).toBe('low-mood'))
    const sam = () => switcher().getByRole('button', { name: /Sam's phone/ })
    await waitFor(() => expect(switcher().getByRole('button', { pressed: true })).toHaveAttribute('data-screen', 'nurse'))
    expect(sam()).not.toHaveAttribute('data-news')

    // Her nurse nudges Sam: a text reaches his phone, which is not on show.
    await act(() => store.sendCircleMessage({ motherId: 'mother-maya', memberId: 'circle-sam', reason: 'nurse-nudge', text: 'Hi Sam' }))
    await waitFor(() => expect(sam()).toHaveAttribute('data-news'))
    expect(sam()).toHaveAccessibleName(/something new/)

    key('s')
    expect(sam()).not.toHaveAttribute('data-news')
    key('n')
    expect(sam()).not.toHaveAttribute('data-news')
  })

  it('resets only on a second R', async () => {
    const { store } = renderWall()
    fireEvent.click(stripButtons()[1]!)
    await waitFor(() => expect(store.getSnapshot().scene?.id).toBe('bleeding'))

    key('r')
    await act(async () => {})
    expect(store.getSnapshot().scene?.id).toBe('bleeding')

    key('r')
    await waitFor(() => expect(store.getSnapshot().scene).toBeUndefined())
  })
})
