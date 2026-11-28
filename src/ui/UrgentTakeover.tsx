import { CircleAlert, Phone } from 'lucide-react'
import type { ReactNode } from 'react'
import { useEffect, useId, useRef } from 'react'
import { cx } from './cx'
import { strings } from './strings'

export interface UrgentTakeoverProps {
  outcome: 'contact-care-team' | 'call-911'
  heading: string
  /** The published rule wording, quoted verbatim. Never a diagnosis. */
  ruleText: string
  /** e.g. "Ontario PCMCH warning signs, March 2026". */
  sourceLabel: string
  /** "Call 911" / "Call your care team". */
  actionLabel: string
  /** tel: link. */
  actionHref: string
  /** Called when she taps the action, before the phone opens the dialler (e.g. store.recordCallTapped). */
  onAction?: () => void
  /** Line above the quoted rule; defaults to "Your answers match a published warning sign:". */
  intro?: string
  /** Extra lines under the source, e.g. "Your nurse has your report". Keep it short; the one action stays the call button. */
  children?: ReactNode
  /** Demo only: small low-emphasis text button to leave the takeover. */
  onBack?: () => void
  /** Words on the back button; defaults to "Go back". */
  backLabel?: string
  /** Keep the action (and back button) pinned to the bottom while the text scrolls, so the call is never below the fold. */
  pinAction?: boolean
  /** Cover the whole viewport (fixed) instead of the nearest relative parent (absolute). */
  fullscreen?: boolean
  /** Move focus to the heading on mount (default true). The gallery turns it off. */
  autoFocus?: boolean
  className?: string
}

/** Full red takeover with one white button. Red appears here and in the urgent StatusDot only. */
export function UrgentTakeover({
  outcome,
  heading,
  ruleText,
  sourceLabel,
  actionLabel,
  actionHref,
  onAction,
  intro = strings.urgent.intro,
  children,
  onBack,
  backLabel = strings.urgent.back,
  pinAction = false,
  fullscreen = false,
  autoFocus = true,
  className,
}: UrgentTakeoverProps) {
  const headingId = useId()
  const bodyId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (autoFocus) headingRef.current?.focus()
  }, [autoFocus])

  // The global focus colour (plum) is too faint on red; use the on-urgent colour here.
  const focus = 'focus-visible:outline-on-urgent'

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={headingId}
      aria-describedby={bodyId}
      data-outcome={outcome}
      className={cx(
        fullscreen ? 'fixed' : 'absolute',
        'inset-0 z-50 flex flex-col overflow-y-auto bg-urgent px-6 pt-10 pb-8 font-body text-on-urgent',
        className,
      )}
    >
      <CircleAlert aria-hidden="true" size={48} strokeWidth={2} className="mb-6 shrink-0" />
      <h1 id={headingId} ref={headingRef} tabIndex={-1} className={cx('font-heading text-title', focus)}>
        {heading}
      </h1>
      <div id={bodyId} className="mt-6 flex flex-col gap-4 text-lead">
        <p>{intro}</p>
        <blockquote className="border-l-4 border-on-urgent pl-4 font-semibold">{ruleText}</blockquote>
        <p>
          {strings.urgent.sourcePrefix} {sourceLabel}
        </p>
        {children}
      </div>
      <div className={cx('mt-auto flex flex-col gap-2 pt-8', pinAction && 'sticky bottom-0 -mx-6 -mb-8 bg-urgent px-6 pb-8')}>
        <a
          href={actionHref}
          onClick={onAction}
          className={cx(
            'flex min-h-tap w-full items-center justify-center gap-3 rounded-button bg-urgent-button px-6 py-4',
            'font-heading text-heading text-on-urgent-button no-underline shadow-soft',
            focus,
          )}
        >
          <Phone aria-hidden="true" size={28} className="shrink-0" />
          <span>{actionLabel}</span>
        </a>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className={cx('min-h-tap self-center px-4 text-lead text-on-urgent underline underline-offset-4', focus)}
          >
            {backLabel}
          </button>
        )}
      </div>
    </div>
  )
}
