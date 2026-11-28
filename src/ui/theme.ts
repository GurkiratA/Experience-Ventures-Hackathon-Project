import { createContext } from 'react'
import type { ThemeMode } from './strings'

export type { ThemeMode }
export type ResolvedTheme = 'day' | 'night'

export const THEME_STORAGE_KEY = 'pcm.theme'
export const THEME_MODES: readonly ThemeMode[] = ['auto', 'day', 'night']

export interface ThemeContextValue {
  mode: ThemeMode
  resolved: ResolvedTheme
  setMode: (mode: ThemeMode) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'auto' || value === 'day' || value === 'night'
}

/** 'auto' is night from 19:00 to 06:59 local time, day otherwise. */
export function resolveTheme(mode: ThemeMode, hour: number): ResolvedTheme {
  if (mode !== 'auto') return mode
  return hour >= 19 || hour < 7 ? 'night' : 'day'
}

/** URL ?theme= wins, then localStorage pcm.theme, then 'auto'. */
export function readInitialMode(): ThemeMode {
  if (typeof window === 'undefined') return 'auto'
  const fromUrl = new URLSearchParams(window.location.search).get('theme')
  if (isThemeMode(fromUrl)) return fromUrl
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (isThemeMode(stored)) return stored
  } catch {
    // Storage blocked (private mode, sandbox): fall through to auto.
  }
  return 'auto'
}

export function storeMode(mode: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode)
  } catch {
    // Storage blocked: the choice lasts for this session only.
  }
}
