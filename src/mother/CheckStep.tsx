import type { LucideIcon } from 'lucide-react'
import { ChevronLeft, Phone, Siren } from 'lucide-react'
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
  /** Name of the check, e.g. "Daily check-in". */
  flowTitle: string
  step: number
  total: number
  question: string
  /** A few words under the question, only when the answers cannot carry them. */
  hint?: string
  /** One calm picture beside the question, so the question reads without English. */
  icon?: LucideIcon
  picture?: ReactNode
  onBack: () => void
  /** Shown once her answers already meet a warning sign, before the last tap. */
  met?: boolean
  error?: string
  /** Answer tiles in one column (default) or two. */
  layout?: 'stack' | 'pair'
  /** The children are answer tiles: share the screen below the question between them, so no empty band is left. */
  fill?: boolean
  children: ReactNode
}

/**
 * The shared question screen: one question, big answer tiles filling the rest of the screen under the thumb,
 * Back on the left, the 911 signs one tap away on the right, and a segmented bar
 * for where she is. Tapping an answer moves on by itself.
 */
export function CheckStep({ flowTitle, step, total, question, hint, icon: Icon, picture, onBack, met, error, layout, fill = false, children }: CheckStepProps) {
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

      <div className="px-4 pt-5">
        <p className="mb-2 text-body font-semibold text-muted">
          {flowTitle}
          <span className="sr-only">, {t.flow.stepLabel(step, total)}</span>
        </p>
        <div aria-hidden="true" data-testid="step-bar" className="flex gap-1.5">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={cx('h-2 flex-1 rounded-full', i < step ? 'bg-plum' : 'bg-line')} />
          ))}
        </div>
      </div>

      {met && <MetBanner />}

      <main className="flex flex-1 flex-col px-4 pt-6 pb-6">
        <div className="flex items-start gap-4">
          {(Icon || picture) && (
            <span aria-hidden="true" className="flex size-16 shrink-0 items-center justify-center rounded-full bg-card shadow-soft">
              {Icon ? <Icon size={32} className="text-ink" /> : picture}
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="font-heading text-title text-ink">{question}</h1>
            {hint && <p className="text-lead text-muted">{hint}</p>}
          </div>
        </div>
        <div className={cx('flex flex-col pt-6', fill ? 'flex-1' : 'mt-auto')}>
          <AnswerTileGroup label={question} hideLabel layout={layout} fill={fill} className={cx(fill && 'flex-1')}>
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

/** Red appears here because her answers already meet "contact your care team now". One line, one call button. */
function MetBanner() {
  const onCall = useUrgentCall()
  return (
    <div role="alert" className="mx-4 mt-4 flex items-center justify-between gap-3 rounded-tile bg-urgent py-2 pr-2 pl-4 text-on-urgent">
      <p className="font-heading text-lead text-balance">{t.met.title}</p>
      <a
        href={CARE_TEAM_LINE.href}
        aria-label={t.met.callLabel}
        onClick={() => onCall({ line: 'care-team' })}
        className="inline-flex min-h-tap shrink-0 items-center justify-center gap-2 rounded-button bg-urgent-button px-4 font-heading text-lead text-on-urgent-button no-underline focus-visible:outline-on-urgent"
      >
        <Phone aria-hidden="true" size={20} />
        {t.met.call}
      </a>
    </div>
  )
}
