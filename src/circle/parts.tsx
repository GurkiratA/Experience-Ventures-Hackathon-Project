import type { LucideIcon } from 'lucide-react'
import { ArrowLeft, Check, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import type { To } from 'react-router'
import { cx } from '@/ui'
import { useGoBack } from './navigation'
import { circleStrings } from './strings'

/** Phone-width page: misty ground, 16px gutters, optional pinned footer (care-team sheet). */
export function PhoneScreen({ children, footer, className }: { children: ReactNode; footer?: ReactNode; className?: string }) {
  return (
    <div className="flex min-h-dvh justify-center bg-ground font-body text-ink">
      <div className="relative flex min-h-dvh w-full max-w-[430px] flex-col">
        <main className={cx('flex flex-1 flex-col gap-6 px-4 pt-3 pb-8', className)}>{children}</main>
        {footer}
      </div>
    </div>
  )
}

/** Back one screen, 56px tall (see useGoBack). */
export function BackButton({ fallback, label = circleStrings.mine.back }: { fallback: To; label?: string }) {
  const goBack = useGoBack()
  return (
    <button
      type="button"
      onClick={() => goBack(fallback)}
      className="-ml-2 inline-flex min-h-tap items-center gap-2 self-start rounded-button px-2 pr-4 text-lead font-semibold text-ink"
    >
      <ArrowLeft aria-hidden="true" size={24} className="shrink-0" />
      {label}
    </button>
  )
}

/** An in-app link that looks like the primary mother-size button (56px). */
export function LinkButton({ to, icon: Icon, children }: { to: To; icon?: LucideIcon; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-tap w-full items-center justify-center gap-3 rounded-button bg-primary px-6 font-body text-lead font-semibold text-on-primary no-underline transition-[filter] hover:brightness-95"
    >
      {Icon && <Icon aria-hidden="true" size={22} className="shrink-0" />}
      <span>{children}</span>
    </Link>
  )
}

/** On or off, by word and icon as well as fill, never colour alone. */
export function OnOff({ on }: { on: boolean }) {
  const t = circleStrings.mine
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-body font-semibold',
        on ? 'border-transparent bg-sage text-on-accent' : 'border-line bg-card text-muted',
      )}
    >
      {on ? <Check aria-hidden="true" size={18} strokeWidth={2.5} /> : <X aria-hidden="true" size={18} strokeWidth={2.5} />}
      {on ? t.on : t.off}
    </span>
  )
}

/** One incoming text, drawn as a plain text-message bubble. Plain text only. */
export function TextBubble({ text, time, children }: { text: string; time?: string; children?: ReactNode }) {
  return (
    <div className="flex max-w-[88%] flex-col items-start gap-1">
      <p className="rounded-tile rounded-bl-md border border-line bg-card px-4 py-3 text-body break-words whitespace-pre-wrap text-ink">
        {text}
      </p>
      {time && <p className="px-2 text-small text-muted">{time}</p>}
      {children}
    </div>
  )
}

/** A one-line status for the screen at `path` (saved, added, removed). */
export interface FlashNote {
  message: string
  path: string
}

/** Shows a flash note only on the screen it was meant for; screen readers announce it. */
export function Flash({ note }: { note: FlashNote | null }) {
  const { pathname } = useLocation()
  const message = note && note.path === pathname ? note.message : null
  return (
    <p role="status" className={cx('text-body font-semibold text-ink', !message && 'sr-only')}>
      {message ?? ''}
    </p>
  )
}
