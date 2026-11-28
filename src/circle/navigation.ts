import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { To } from 'react-router'

/**
 * Links inside the circle screens keep the page's query (?member=, ?mother=, ?frame=, ?theme=),
 * so a demo frame or another person's view stays put while moving between screens.
 */
export function useKeepSearch(): (pathname: string) => To {
  const { search } = useLocation()
  return useCallback((pathname: string) => ({ pathname, search }), [search])
}

/**
 * Back one screen. Goes back in history so the browser's back button and the
 * on-screen one agree; a page opened directly goes to `fallback` instead.
 */
export function useGoBack(): (fallback: To) => void {
  const navigate = useNavigate()
  const { key } = useLocation()
  return useCallback(
    (fallback: To) => {
      if (key !== 'default') void navigate(-1)
      else void navigate(fallback, { replace: true })
    },
    [key, navigate],
  )
}
