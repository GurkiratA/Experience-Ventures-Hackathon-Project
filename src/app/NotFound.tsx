import { Link } from 'react-router'
import { appStrings } from './strings'
import { usePageTitle } from './usePageTitle'

export function NotFound() {
  usePageTitle(appStrings.notFound.title)
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-4 font-body text-ink">
      <h1 className="font-heading text-title">{appStrings.notFound.title}</h1>
      <Link to="/" className="text-lead font-semibold underline underline-offset-4">
        {appStrings.notFound.back}
      </Link>
    </main>
  )
}
