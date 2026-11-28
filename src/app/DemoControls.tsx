import { CalendarPlus, House, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { DEMO_LEAD_MOTHER_ID, dayFor, motherById, useDemoControls, useSnapshot, useToday } from '@/data'
import { Button, ThemeToggle, cx } from '@/ui'
import { appStrings } from './strings'

const s = appStrings.controls

/** Presenter controls: demo day, next day, reset, theme. Shared by / and /demo. */
export function DemoControls({ showHome = false, className }: { showHome?: boolean; className?: string }) {
  const snapshot = useSnapshot()
  const today = useToday()
  const { advanceDay, reset } = useDemoControls()
  const [confirming, setConfirming] = useState(false)
  const [justReset, setJustReset] = useState(false)
  const lead = motherById(snapshot, DEMO_LEAD_MOTHER_ID)

  useEffect(() => {
    if (!confirming) return
    const t = window.setTimeout(() => setConfirming(false), 4000)
    return () => window.clearTimeout(t)
  }, [confirming])

  useEffect(() => {
    if (!justReset) return
    const t = window.setTimeout(() => setJustReset(false), 2500)
    return () => window.clearTimeout(t)
  }, [justReset])

  async function onReset() {
    if (!confirming) {
      setConfirming(true)
      return
    }
    setConfirming(false)
    await reset()
    setJustReset(true)
  }

  return (
    <div className={cx('flex flex-wrap items-center gap-3', className)} role="group" aria-label={s.title}>
      {lead && (
        <p className="font-heading text-lead text-ink" aria-live="polite">
          {s.day(dayFor(lead, today))}
        </p>
      )}
      <Button variant="secondary" size="compact" icon={CalendarPlus} onClick={() => void advanceDay()}>
        {s.nextDay}
      </Button>
      <Button variant="secondary" size="compact" icon={RotateCcw} onClick={() => void onReset()} aria-live="polite">
        {justReset ? s.resetDone : confirming ? s.resetConfirm : s.reset}
      </Button>
      <ThemeToggle />
      {showHome && (
        <Link
          to="/"
          className="inline-flex min-h-10 items-center gap-2 rounded-button px-3 text-body font-semibold text-ink hover:underline"
        >
          <House aria-hidden="true" size={18} />
          {s.home}
        </Link>
      )}
    </div>
  )
}
