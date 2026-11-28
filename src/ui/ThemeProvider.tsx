import { Moon, Sun, SunMoon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Button } from './Button'
import { strings } from './strings'
import {
  THEME_MODES,
  THEME_STORAGE_KEY,
  ThemeContext,
  isThemeMode,
  readInitialMode,
  resolveTheme,
  storeMode,
  type ThemeMode,
} from './theme'
import { useTheme } from './useTheme'

export interface ThemeProviderProps {
  children: ReactNode
}

/**
 * Owns day/night. Sets <html data-theme="day|night"> and <meta name="theme-color">
 * to the current ground colour. 'auto' is re-checked every minute.
 */
export function ThemeProvider({ children }: ThemeProviderProps) {
  const [mode, setModeState] = useState<ThemeMode>(readInitialMode)
  const [hour, setHour] = useState(() => new Date().getHours())

  useEffect(() => {
    const timer = window.setInterval(() => setHour(new Date().getHours()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  // Follow a theme change made in another tab or in the /demo frame's parent page.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY && isThemeMode(e.newValue)) setModeState(e.newValue)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const resolved = resolveTheme(mode, hour)

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolved
    const ground = getComputedStyle(root).getPropertyValue('--ground').trim()
    if (!ground) return
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.appendChild(meta)
    }
    meta.content = ground
  }, [resolved])

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next)
    storeMode(next)
  }, [])

  const value = useMemo(() => ({ mode, resolved, setMode }), [mode, resolved, setMode])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

const modeIcons = { auto: SunMoon, day: Sun, night: Moon } as const

export interface ThemeToggleProps {
  className?: string
}

/** Small presenter-page button: cycles Auto → Day → Night. */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const { mode, setMode } = useTheme()
  const next = THEME_MODES[(THEME_MODES.indexOf(mode) + 1) % THEME_MODES.length] ?? 'auto'
  return (
    <Button
      variant="secondary"
      size="compact"
      icon={modeIcons[mode]}
      onClick={() => setMode(next)}
      title={strings.theme.toggleHint}
      className={className}
    >
      <span className="sr-only">{strings.theme.togglePrefix} </span>
      {strings.theme.mode[mode]}
    </Button>
  )
}
