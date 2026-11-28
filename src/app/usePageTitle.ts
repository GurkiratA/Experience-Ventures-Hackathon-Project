import { useEffect } from 'react'
import { appStrings } from './strings'

export function usePageTitle(view?: string) {
  useEffect(() => {
    document.title = appStrings.pageTitle(view)
  }, [view])
}
