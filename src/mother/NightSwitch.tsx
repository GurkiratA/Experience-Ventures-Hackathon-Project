import { Moon } from 'lucide-react'
import { cx, useTheme } from '@/ui'
import { motherStrings as t } from './strings'

/**
 * Night mode by hand. Auto (night from 7 p.m. to 7 a.m.) is the default; this
 * switch fixes day or night. Pressed means night.
 */
export function NightSwitch({ className }: { className?: string }) {
  const { resolved, setMode } = useTheme()
  const night = resolved === 'night'
  return (
    <button
      type="button"
      aria-pressed={night}
      aria-label={t.theme.label}
      onClick={() => setMode(night ? 'day' : 'night')}
      className={cx(
        'inline-flex min-h-tap items-center gap-2 rounded-button border-2 px-4 text-body font-semibold',
        night ? 'border-ink bg-primary text-on-primary' : 'border-line bg-card text-ink',
        className,
      )}
    >
      <Moon aria-hidden="true" size={22} className="shrink-0" fill={night ? 'currentColor' : 'none'} />
      {t.theme.night}
    </button>
  )
}
