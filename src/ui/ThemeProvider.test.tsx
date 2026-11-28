import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { resolveTheme, THEME_STORAGE_KEY } from './theme'
import { ThemeProvider, ThemeToggle } from './ThemeProvider'
import { useTheme } from './useTheme'

function Probe() {
  const { mode, resolved } = useTheme()
  return (
    <p>
      {mode}/{resolved}
    </p>
  )
}

afterEach(() => {
  window.history.replaceState(null, '', '/')
  delete document.documentElement.dataset.theme
})

describe('ThemeProvider', () => {
  it('honours ?theme=night and sets data-theme', () => {
    window.history.replaceState(null, '', '/?theme=night')
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    )
    expect(screen.getByText('night/night')).toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('night')
  })

  it('falls back to localStorage, and the toggle cycles and stores the mode', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'day')
    render(
      <ThemeProvider>
        <Probe />
        <ThemeToggle />
      </ThemeProvider>,
    )
    expect(screen.getByText('day/day')).toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('day')
    await act(() => userEvent.click(screen.getByRole('button', { name: /day/i })))
    expect(screen.getByText('night/night')).toBeInTheDocument()
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('night')
  })

  it('resolves auto to night from 19:00 to 06:59', () => {
    expect(resolveTheme('auto', 19)).toBe('night')
    expect(resolveTheme('auto', 6)).toBe('night')
    expect(resolveTheme('auto', 7)).toBe('day')
    expect(resolveTheme('auto', 18)).toBe('day')
    expect(resolveTheme('day', 23)).toBe('day')
  })
})
