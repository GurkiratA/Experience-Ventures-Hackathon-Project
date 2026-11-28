import { useContext } from 'react'
import { ThemeContext, type ThemeContextValue } from './theme'

/** { mode, resolved, setMode }. Must be used inside <ThemeProvider>. */
export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme: no <ThemeProvider> above this component')
  return value
}
