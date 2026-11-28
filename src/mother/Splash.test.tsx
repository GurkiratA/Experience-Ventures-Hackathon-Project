import { act, fireEvent, render, screen } from '@testing-library/react'
import { Splash } from './Splash'
import { SPLASH_TIMING } from './splashGate'

function mockReducedMotion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
}

describe('Splash', () => {
  const original = window.matchMedia
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    window.matchMedia = original
  })

  it('sails off and ends in under two seconds', () => {
    mockReducedMotion(false)
    const onDone = vi.fn()
    render(<Splash onDone={onDone} />)
    const splash = screen.getByTestId('vela-splash')
    expect(splash).toHaveAttribute('data-motion', 'full')
    expect(splash.querySelector('.vela-splash__wave')).not.toBeNull()
    act(() => vi.advanceTimersByTime(SPLASH_TIMING.full - 1))
    expect(onDone).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(SPLASH_TIMING.full).toBeLessThan(2000)
  })

  it('with reduced motion shows the still mark, then fades sooner', () => {
    mockReducedMotion(true)
    const onDone = vi.fn()
    render(<Splash onDone={onDone} />)
    const splash = screen.getByTestId('vela-splash')
    expect(splash).toHaveAttribute('data-motion', 'reduced')
    expect(splash).toHaveClass('vela-splash--still')
    expect(splash.querySelector('.vela-splash__sea')).toBeNull()
    act(() => vi.advanceTimersByTime(SPLASH_TIMING.reducedHold + SPLASH_TIMING.reducedFade))
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('a tap or a key skips it', () => {
    mockReducedMotion(false)
    const onDone = vi.fn()
    render(<Splash onDone={onDone} />)
    fireEvent.pointerDown(screen.getByTestId('vela-splash'))
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(onDone).toHaveBeenCalledTimes(2)
  })
})
