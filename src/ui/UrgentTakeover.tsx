import { CircleAlert, Phone, Siren } from 'lucide-react'
import type { ReactNode } from 'react'
import { useEffect, useId, useRef } from 'react'
import { cx } from './cx'
import { strings } from './strings'

export interface UrgentTakeoverProps {
  outcome: 'contact-care-team' | 'call-911'
  /** "Contact your care team now" / "Call 911". */
  heading: string
  /** One plain sentence: what she told us, in her words. Never a diagnosis, never a quoted rule. */
  body?: string
  /** "Call 911" / "Call your care team". */
  actionLabel: string
  /** tel: link. */
  actionHref: string
  /** Called when she taps the action, before the phone opens the dialler (e.g. store.recordCallTapped). */
  onAction?: () => void
  /** One short line under the sentence, e.g. "Nurse Priya has your report". The one action stays the call button. */
  children?: ReactNode
  /** Small low-emphasis text button to leave the takeover. */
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

/**
 * Full red takeover: a headline, one sentence, one white call button. Readable from
 * the back of a room. Red appears here and in the urgent StatusDot only.
 */
export function UrgentTakeover({
  outcome,
  heading,
  body,
  actionLabel,
  actionHref,
  onAction,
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
  const Icon = outcome === 'call-911' ? Siren : CircleAlert

  useEffect(() => {
    if (autoFocus) headingRef.current?.focus({ preventScroll: true })
  }, [autoFocus])

  // The global focus colour (plum) is too faint on red; use the on-urgent colour here.
  const focus = 'focus-visible:outline-on-urgent'

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={headingId}
      aria-describedby={body || children ? bodyId : undefined}
      data-outcome={outcome}
      className={cx(
        fullscreen ? 'fixed' : 'absolute',
        'inset-0 z-50 flex flex-col overflow-y-auto bg-urgent px-6 pt-14 pb-8 font-body text-on-urgent',
        className,
      )}
    >
      <Icon aria-hidden="true" size={64} strokeWidth={2} className="mb-6 shrink-0" />
      <h1 id={headingId} ref={headingRef} tabIndex={-1} className={cx('font-heading text-[40px] leading-[1.1] focus:outline-none', focus)}>
        {heading}
      </h1>
      {(body || children) && (
        <div id={bodyId} className="mt-5 flex flex-col gap-4 text-heading leading-snug">
          {body && <p>{body}</p>}
          {children}
        </div>
      )}
      <div className={cx('mt-auto flex flex-col gap-2 pt-8', pinAction && 'sticky bottom-0 -mx-6 -mb-8 bg-urgent px-6 pb-8')}>
        <a
          href={actionHref}
          onClick={onAction}
          className={cx(
            'flex min-h-[72px] w-full items-center justify-center gap-3 rounded-button bg-urgent-button px-6 py-4',
            'font-heading text-heading text-on-urgent-button no-underline shadow-soft',
            focus,
          )}
        >
          <Phone aria-hidden="true" size={30} className="shrink-0" />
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
