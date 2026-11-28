import type { LucideIcon } from 'lucide-react'
import { ChevronLeft, CircleAlert, Phone, Siren } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { AnswerTileGroup, cx } from '@/ui'
import { CARE_TEAM_LINE } from './careTeam'
import { IN_APP } from './flowNav'
import { MotherFrame } from './MotherFrame'
import { useMother } from './motherContext'
import { motherStrings as t } from './strings'
import { useUrgentCall } from './urgentCall'

export interface CheckStepProps {
  /** Name of the check, e.g. "Check bleeding". */
  flowTitle: string
  step: number
  total: number
  question: string
  hint?: string
  /** One calm picture beside the question, so the question reads without English. */
  icon?: LucideIcon
  picture?: ReactNode
  onBack: () => void
  /** Shown once her answers already meet a warning sign, before the last tap. */
  met?: boolean
  error?: string
  children: ReactNode
}

/**
 * One question per screen. Back on the left, the 911 signs one tap away on the right,
 * the question at the top and the answer tiles low on the screen, under the thumb.
 */
export function CheckStep({ flowTitle, step, total, question, hint, icon: Icon, picture, onBack, met, error, children }: CheckStepProps) {
  const { to } = useMother()
  return (
    <MotherFrame>
      <header className="flex items-center justify-between gap-3 px-4 pt-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-tap items-center gap-1 rounded-button pr-4 pl-2 text-lead font-semibold text-ink hover:bg-card"
        >
          <ChevronLeft aria-hidden="true" size={28} />
          {t.flow.back}
        </button>
        <Link
          to={to('/mother/911')}
          state={IN_APP}
          aria-label={t.flow.signs911Label}
          className="inline-flex min-h-tap items-center gap-2 rounded-button border-2 border-urgent bg-card px-4 font-heading text-lead text-ink no-underline"
        >
          <Siren aria-hidden="true" size={24} className="text-urgent" />
          {t.flow.signs911}
        </Link>
      </header>

      <div className="px-4 pt-4">
        <p className="mb-2 text-body text-muted">
          {flowTitle} <span aria-hidden="true">·</span> <span className="sr-only">{t.flow.stepLabel(step, total)}</span>
          <span aria-hidden="true">{t.flow.step(step, total)}</span>
        </p>
        <div aria-hidden="true" className="flex gap-1.5">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={cx('h-1.5 flex-1 rounded-full', i < step ? 'bg-plum' : 'bg-line')} />
          ))}
        </div>
      </div>

      {met && <MetBanner />}

      <main className="flex flex-1 flex-col px-4 pt-6 pb-8">
        <div className="flex items-start gap-4">
          {(Icon || picture) && (
            <span aria-hidden="true" className="flex size-16 shrink-0 items-center justify-center rounded-full bg-card shadow-soft">
              {Icon ? <Icon size={32} className="text-ink" /> : picture}
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="font-heading text-heading text-ink">{question}</h1>
            {hint && <p className="text-body text-muted">{hint}</p>}
          </div>
        </div>
        <div className="mt-auto pt-8">
          <AnswerTileGroup label={question} hideLabel>
            {children}
          </AnswerTileGroup>
          {error && (
            <p role="alert" className="mt-4 rounded-tile border-2 border-ink bg-card p-4 text-body font-semibold text-ink">
              {error}
            </p>
          )}
        </div>
      </main>
    </MotherFrame>
  )
}

/** Red appears here because her answers already meet "contact your care team now". */
function MetBanner() {
  const onCall = useUrgentCall()
  return (
    <div role="alert" className="mx-4 mt-4 flex flex-col gap-3 rounded-tile bg-urgent p-4 text-on-urgent">
      <div className="flex items-start gap-3">
        <CircleAlert aria-hidden="true" size={28} className="mt-0.5 shrink-0" />
        <div className="flex flex-col gap-1">
          <p className="font-heading text-lead">{t.met.title}</p>
          <p className="text-body">{t.met.body}</p>
        </div>
      </div>
      <a
        href={CARE_TEAM_LINE.href}
        onClick={() => onCall({ line: 'care-team' })}
        className="inline-flex min-h-tap items-center justify-center gap-2 rounded-button bg-urgent-button px-5 font-heading text-lead text-on-urgent-button no-underline focus-visible:outline-on-urgent"
      >
        <Phone aria-hidden="true" size={22} />
        {t.met.callLabel}
      </a>
    </div>
  )
}
