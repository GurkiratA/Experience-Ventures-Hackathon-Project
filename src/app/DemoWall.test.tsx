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
const key = (k: string) => fireEvent.keyDown(window, { key: k })

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

describe('DemoWall', () => {
  it('shows the three devices, each in its own frame', () => {
    const { container } = renderWall()
    const titles = Array.from(container.querySelectorAll('iframe')).map((f) => f.title)
    expect(titles).toEqual(["Maya's phone", "Sam's phone", "Nurse Priya's screen"])
  })

  it('has a strip of seven beats under the three parts, by name', () => {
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

  it('loads a beat: its scene, its caption, and the views with nothing to do dimmed', async () => {
    const { store, container } = renderWall()
    fireEvent.click(stripButtons()[1]!)

    await waitFor(() => expect(store.getSnapshot().scene?.id).toBe('bleeding'))
    expect(stripButtons()[1]).toHaveAttribute('aria-current', 'step')
    expect(stripButtons()[0]).not.toHaveAttribute('aria-current')
    expect(await screen.findByText("She doesn't have to judge it herself")).toBeInTheDocument()
    expect(figure(container, 'mother')).not.toHaveAttribute('data-dimmed')
    expect(figure(container, 'circle')).toHaveAttribute('data-dimmed')
    expect(figure(container, 'nurse')).toHaveAttribute('data-dimmed')
  })

  it("follows the presenter's keys: next beat, enlarge, back to all three", async () => {
    const { store, container } = renderWall()
    fireEvent.click(stripButtons()[1]!)
    await waitFor(() => expect(store.getSnapshot().scene?.id).toBe('bleeding'))

    key('ArrowRight')
    await waitFor(() => expect(store.getSnapshot().scene?.id).toBe('quiet'))
    await waitFor(() => expect(stripButtons()[2]).toHaveAttribute('aria-current', 'step'))

    key('7')
    await waitFor(() => expect(store.getSnapshot().scene?.id).toBe('setup'))

    key('f')
    expect(figure(container, 'mother')).toHaveClass('hidden')
    expect(figure(container, 'circle')).toHaveClass('hidden')
    expect(figure(container, 'nurse')).not.toHaveClass('hidden')

    key('Escape')
    for (const view of ['mother', 'circle', 'nurse']) expect(figure(container, view)).not.toHaveClass('hidden')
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
