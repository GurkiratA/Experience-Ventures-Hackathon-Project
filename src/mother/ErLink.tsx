import { IdCard } from 'lucide-react'
import { Link } from 'react-router'
import { IN_APP } from './flowNav'
import { useMother } from './motherContext'
import { motherStrings as t } from './strings'

/** "Show the ER: recent birth", for the urgent screens. A link, not a second call button. */
export function ErLink() {
  const { to } = useMother()
  return (
    <Link
      to={to('/mother/er')}
      state={IN_APP}
      className="inline-flex min-h-tap items-center gap-3 self-start rounded-button border-2 border-on-urgent px-4 text-lead font-semibold text-on-urgent no-underline focus-visible:outline-on-urgent"
    >
      <IdCard aria-hidden="true" size={24} className="shrink-0" />
      {t.outcome.showEr}
    </Link>
  )
}
