import { CalendarPlus, House, Moon, RotateCcw, Sun } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { DEMO_LEAD_MOTHER_ID, dayFor, motherById, useDemoControls, useSnapshot, useToday, type SceneId } from '@/data'
import { Button, ThemeToggle, cx, useTheme } from '@/ui'
import { BEATS, PARTS, type Beat } from './beats'
import { useLoadBeat, useResetPress } from './stageHooks'
import { appStrings } from './strings'

const s = appStrings.controls
const d = appStrings.demo

/**
 * The numbered story beats under the three parts they belong to; the current part is marked.
 * One click loads a beat's starting state in every view.
 */
export function BeatStrip({
  current,
  onPick,
  className,
}: {
  current: SceneId | undefined
  onPick: (beat: Beat) => void
  className?: string
}) {
  const currentPart = BEATS.find((beat) => beat.scene === current)?.part
  return (
    <nav aria-label={d.stripLabel} title={d.keys} className={className}>
      <ol className="flex flex-wrap items-end gap-2">
        {PARTS.map((part) => {
          const here = part.id === currentPart
          return (
            <li
              key={part.id}
              aria-current={here ? 'true' : undefined}
              data-part={part.id}
              className={cx('flex flex-col gap-0.5 rounded-tile px-1.5 pt-0.5 pb-1', here && 'bg-card')}
            >
              <p className={cx('px-2 text-[12px] leading-4 font-semibold tracking-wide uppercase', here ? 'text-ink' : 'text-muted')}>{part.name}</p>
              <ol className="flex items-center gap-1">
                {BEATS.filter((beat) => beat.part === part.id).map((beat) => {
                  const active = beat.scene === current
                  return (
                    <li key={beat.scene}>
                      <button
                        type="button"
                        aria-current={active ? 'step' : undefined}
                        onClick={() => onPick(beat)}
                        className={cx(
                          'inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-small font-semibold transition-colors',
                          active ? 'bg-primary text-on-primary' : 'text-muted hover:bg-ground hover:text-ink',
                        )}
                      >
                        <span className="sr-only">{d.beatWord} </span>
                        <span className="tabular-nums">{beat.number}</span>
                        <span>{beat.label}</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function QuietButton({ icon: Icon, label, onClick, children }: { icon: LucideIcon; label: string; onClick: () => void; children?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={children ? undefined : label}
      className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-button px-2 text-small font-semibold text-muted hover:bg-card hover:text-ink"
    >
      <Icon aria-hidden="true" size={18} />
      {children}
    </button>
  )
}

/**
 * The projector wall's own controls: small and muted at the bottom edge, out of the audience's
 * eye. Next day is a fallback; the beats set the day themselves.
 */
export function StageControls({ reset }: { reset: ReturnType<typeof useResetPress> }) {
  const snapshot = useSnapshot()
  const today = useToday()
  const { advanceDay } = useDemoControls()
  const { resolved, setMode } = useTheme()
  const lead = motherById(snapshot, DEMO_LEAD_MOTHER_ID)
  const night = resolved === 'night'

  return (
    <div role="group" aria-label={s.title} className="flex items-center gap-1">
      {lead && (
        <p className="px-2 text-small font-semibold text-muted tabular-nums" aria-live="polite">
          {s.dayShort(dayFor(lead, today))}
        </p>
      )}
      <QuietButton icon={CalendarPlus} label={s.nextDay} onClick={() => void advanceDay()} />
      <QuietButton icon={night ? Sun : Moon} label={night ? s.toDay : s.toNight} onClick={() => setMode(night ? 'day' : 'night')} />
      <span aria-live="polite">
        <QuietButton icon={RotateCcw} label={s.reset} onClick={() => void reset.press()}>
          {reset.armed || reset.done ? reset.label : undefined}
        </QuietButton>
      </span>
      <Link
        to="/"
        title={s.home}
        aria-label={s.home}
        className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-button text-muted hover:bg-card hover:text-ink"
      >
        <House aria-hidden="true" size={18} />
      </Link>
    </div>
  )
}

/** Presenter controls on `/`: demo day, the story beats, next day, reset, theme. */
export function DemoControls({ className }: { className?: string }) {
  const snapshot = useSnapshot()
  const today = useToday()
  const { advanceDay, reset } = useDemoControls()
  const resetPress = useResetPress(reset)
  const beats = useLoadBeat()
  const lead = motherById(snapshot, DEMO_LEAD_MOTHER_ID)

  return (
    <div className={cx('flex flex-col gap-4', className)}>
      <BeatStrip current={snapshot.scene?.id} onPick={(beat) => void beats.load(beat)} />
      {beats.failed && (
        <p role="alert" className="text-body text-urgent">
          {d.beatFailed(beats.failed.number)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3" role="group" aria-label={s.title}>
        {lead && (
          <p className="font-heading text-lead text-ink" aria-live="polite">
            {s.day(dayFor(lead, today))}
          </p>
        )}
        <Button variant="secondary" size="compact" icon={CalendarPlus} onClick={() => void advanceDay()}>
          {s.nextDay}
        </Button>
        <Button variant="secondary" size="compact" icon={RotateCcw} onClick={() => void resetPress.press()} aria-live="polite">
          {resetPress.label}
        </Button>
        <ThemeToggle />
      </div>
    </div>
  )
}
