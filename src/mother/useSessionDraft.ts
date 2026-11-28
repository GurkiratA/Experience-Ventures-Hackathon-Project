import { useCallback, useState } from 'react'

/**
 * Answers in progress, kept in sessionStorage so Back, the 911 screen or a reload
 * never lose them. The saved copy is removed when the report is sent.
 */
export function useSessionDraft<T extends object>(key: string): [T, (patch: Partial<T> | ((d: T) => T)) => void, () => void] {
  const [draft, setDraft] = useState<T>(() => readDraft<T>(key))

  const update = useCallback(
    (patch: Partial<T> | ((d: T) => T)) => {
      setDraft((prev) => {
        const next = typeof patch === 'function' ? patch(prev) : { ...prev, ...patch }
        writeDraft(key, next)
        return next
      })
    },
    [key],
  )

  // Removes only the saved copy. The screen leaves right after a report is sent; clearing
  // React state here would re-render the step's guard first and bounce her back a step.
  const clear = useCallback(() => {
    try {
      window.sessionStorage.removeItem(key)
    } catch {
      // Storage blocked: the draft lived in memory only.
    }
  }, [key])

  return [draft, update, clear]
}

function readDraft<T>(key: string): T {
  try {
    const raw = window.sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : ({} as T)
  } catch {
    return {} as T
  }
}

function writeDraft(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage blocked (private mode): the draft lasts while the screen is open.
  }
}
