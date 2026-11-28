import { CalendarPlus, Frown, HandHeart, Heart, RotateCcw, Smartphone, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  DEMO_LEAD_MOTHER_ID,
  circleOf,
  dayFor,
  motherById,
  useDemoControls,
  useSnapshot,
  useStore,
  useToday,
} from '@/data'
import { Button } from '@/ui'
import { NUDGE_SETTINGS, moodRecipients, planNudges, quietRecipients } from './nudges'
import { circleStrings } from './strings'
import { nudgeInputFor } from './withCircleTexts'

const t = circleStrings.presenter

/**
 * Presenter controls on the circle screens, out of the audience's way: a small
 * button at the end of the page (or the P key) opens them. Hidden inside the
 * /demo frames, where the projector page has its own controls.
 * Shows how close Maya is to each nudge, so "she misses two check-ins and her
 * partner gets a text" can be shown live.
 */
export function PresenterPanel() {
  const [params] = useSearchParams()
  const inFrame = params.get('frame') === '1'
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (inFrame) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'p' || e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target
      if (el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return
      setOpen((o) => !o)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [inFrame])

  if (inFrame) return null
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={false}
        className="mt-6 inline-flex min-h-10 items-center rounded-button px-3 text-small text-muted underline underline-offset-4"
      >
        {t.toggle}
      </button>
    )
  }
  return <Panel onClose={() => setOpen(false)} />
}

function Panel({ onClose }: { onClose: () => void }) {
  const snapshot = useSnapshot()
  const today = useToday()
  const store = useStore()
  const { advanceDay, reset } = useDemoControls()
  const [confirming, setConfirming] = useState(false)
  const [justReset, setJustReset] = useState(false)
  const [searchParams] = useSearchParams()
  const mother = motherById(snapshot, DEMO_LEAD_MOTHER_ID)
  const input = nudgeInputFor(snapshot, DEMO_LEAD_MOTHER_ID)

  useEffect(() => {
    if (!confirming) return
    const timer = window.setTimeout(() => setConfirming(false), 4000)
    return () => window.clearTimeout(timer)
  }, [confirming])

  useEffect(() => {
    if (!justReset) return
    const timer = window.setTimeout(() => setJustReset(false), 2500)
    return () => window.clearTimeout(timer)
  }, [justReset])

  if (!mother || !input) return null
  const plan = planNudges(input)
  const members = circleOf(snapshot, mother.id)
  const names = (list: { name: string }[]) => (list.length ? list.map((m) => m.name).join(', ') : t.nobody)
  const helper = members.find((m) => m.consent.canBeAskedToHelp)
  const theme = searchParams.get('theme')
  const linkSearch = theme ? `?theme=${theme}` : ''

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
    <section
      aria-labelledby="presenter-title"
      className="mt-6 flex flex-col gap-4 rounded-card border-2 border-dashed border-line bg-card p-5 text-ink"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="presenter-title" className="font-heading text-lead">
          {t.title}
        </h2>
        <Button variant="quiet" size="compact" icon={X} onClick={onClose} aria-expanded={true}>
          {t.close}
        </Button>
      </div>
      <div className="grid gap-1 text-body" aria-live="polite">
        <p className="font-semibold">{t.day(dayFor(mother, today))}</p>
        <p>{t.missed(Math.min(plan.missedRun, NUDGE_SETTINGS.missedCheckInsBeforeText), NUDGE_SETTINGS.missedCheckInsBeforeText)}</p>
        <p className="text-muted">{t.textsAt(names(quietRecipients(members)))}</p>
        <p>{t.low(Math.min(plan.lowRun, NUDGE_SETTINGS.lowCheckInsBeforeNote), NUDGE_SETTINGS.lowCheckInsBeforeNote)}</p>
        <p className="text-muted">{t.notesAt(names(moodRecipients(members)))}</p>
      </div>
      <div className="flex flex-col gap-2">
        <Button variant="secondary" size="compact" icon={CalendarPlus} onClick={() => void advanceDay()}>
          {t.nextDay}
        </Button>
        <p className="text-small text-muted">{t.nextDayHint}</p>
        <Button
          variant="secondary"
          size="compact"
          icon={Frown}
          onClick={() => void store.submitCheckIn({ motherId: mother.id, answer: 'not-fine' })}
        >
          {t.lowToday}
        </Button>
        {helper && (
          <Button
            variant="secondary"
            size="compact"
            icon={HandHeart}
            onClick={() =>
              void store.addCircleTask({ motherId: mother.id, memberId: helper.id, createdBy: mother.nurseId, text: t.sampleTask })
            }
          >
            {t.askHelp(helper.name)}
          </Button>
        )}
        <Button variant="secondary" size="compact" icon={RotateCcw} onClick={() => void onReset()} aria-live="polite">
          {justReset ? t.resetDone : confirming ? t.resetConfirm : t.reset}
        </Button>
      </div>
      <nav aria-label={t.title} className="flex flex-wrap gap-x-4 gap-y-1">
        <Link to={`/circle${linkSearch}`} className="inline-flex min-h-10 items-center gap-2 text-body font-semibold underline underline-offset-4">
          <Smartphone aria-hidden="true" size={18} />
          {t.helperLink}
        </Link>
        <Link
          to={`/mother/circle${linkSearch}`}
          className="inline-flex min-h-10 items-center gap-2 text-body font-semibold underline underline-offset-4"
        >
          <Heart aria-hidden="true" size={18} />
          {t.choicesLink}
        </Link>
      </nav>
      <p className="text-small text-muted">{t.shortcut}</p>
    </section>
  )
}
