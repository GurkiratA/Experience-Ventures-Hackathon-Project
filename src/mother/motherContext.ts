import { createContext, useContext } from 'react'
import type { Mother } from '@/domain'

export interface MotherContextValue {
  mother: Mother
  /** A path inside the mother's app that keeps ?mother=<id> when the page was opened with one. */
  to: (path: string) => string
}

export const MotherContext = createContext<MotherContextValue | null>(null)

export function useMother(): MotherContextValue {
  const value = useContext(MotherContext)
  if (!value) throw new Error('mother: useMother needs the <MotherHome> routes above it')
  return value
}

/** Keep ?mother=<id> on links when the page was opened for a mother other than the default. */
export function motherLink(path: string, motherParam: string | null): string {
  return motherParam ? `${path}?mother=${encodeURIComponent(motherParam)}` : path
}
