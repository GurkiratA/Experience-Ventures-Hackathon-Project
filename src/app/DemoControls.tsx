import { ExternalLink, Heart, LayoutGrid, Moon, PanelsTopLeft, RotateCcw, Smartphone, Stethoscope, Sun } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import type { SceneId } from '@/data'
import { phoneLink } from '@/phone-link/boot'
import { phoneLinkEnabled } from '@/phone-link/mode'
import { PhoneLinkPanel } from '@/phone-link/PhoneLinkPanel'
import { phoneLinkStrings } from '@/phone-link/strings'
import { usePhoneLinkStatus } from '@/phone-link/usePhoneLink'
import { cx, useTheme } from '@/ui'
import { BEATS, PARTS, type Beat, type ViewId } from './beats'
import { SCREEN_KEYS, type StageScreen } from './stageKeys'
import type { useResetPress } from './stageHooks'
import { appStrings } from './strings'

const s = appStrings.controls
const d = appStrings.demo
const v = appStrings.views

/**
 * The numbered story beats after the three parts they belong to, on one line; the current part
 * and beat are marked. One press loads a beat's starting state in every view.
 */
export function BeatStrip({ current, onPick }: { current: SceneId | undefined; onPick: (beat: Beat) => void }) {
  const currentPart = BEATS.find((beat) => beat.scene === current)?.part
  return (
    <nav aria-label={d.stripLabel} title={d.keys} className="min-w-0">
      <ol className="flex items-center gap-1.5">
        {PARTS.map((part) => {
          const here = part.id === currentPart
          return (
            <li
              key={part.id}
              aria-current={here ? 'true' : undefined}
              data-part={part.id}
              className={cx('flex items-center gap-1 rounded-full py-1 pr-1 pl-3', here ? 'bg-card shadow-soft' : '')}
            >
              <p className={cx('pr-1 text-tiny font-semibold tracking-wide whitespace-nowrap uppercase', here ? 'text-ink' : 'text-muted')}>
                {part.name}
              </p>
              <ol className="flex items-center gap-0.5">
                {BEATS.filter((beat) => beat.part === part.id).map((beat) => {
                  const active = beat.scene === current
                  return (
                    <li key={beat.scene}>
                      <button
                        type="button"
                        aria-current={active ? 'step' : undefined}
                        onClick={() => onPick(beat)}
                        className={cx(
                          'inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-small font-semibold whitespace-nowrap transition-colors',
                          active ? 'bg-primary text-on-primary' : 'text-muted hover:bg-ground hover:text-ink',
                        )}
                      >
                        <span className="sr-only">{d.beatWord} </span>
                        <span className="tabular-nums">{beat.number}</span>
                        {/* On a narrower laptop only the current part's beats keep their names. */}
                        <span className={cx(!here && 'max-[1760px]:hidden')}>{beat.label}</span>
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

const SCREEN_ICONS: Record<StageScreen, LucideIcon> = { mother: Smartphone, circle: Heart, nurse: Stethoscope, all: LayoutGrid }
const SCREENS: readonly StageScreen[] = ['mother', 'circle', 'nurse', 'all']

/**
 * One press shows one screen large, or all three. A dot marks a screen not on show that
 * something just reached (a text on Sam's phone, a reply on Maya's).
 */
export function ScreenSwitcher({
  current,
  news,
  onPick,
}: {
  current: StageScreen
  news: readonly ViewId[]
  onPick: (screen: StageScreen) => void
}) {
  return (
    <div role="group" aria-label={d.switcherLabel} className="flex items-center gap-0.5 rounded-full bg-card p-1 shadow-soft">
      {SCREENS.map((screen) => {
        const Icon = SCREEN_ICONS[screen]
        const here = screen === current
        const isNew = screen !== 'all' && news.includes(screen)
        return (
          <button
            key={screen}
            type="button"
            aria-pressed={here}
            data-screen={screen}
            data-news={isNew || undefined}
            onClick={() => onPick(screen)}
            title={`${d.showScreen(d.screens[screen])} (${SCREEN_KEYS[screen]})`}
            className={cx(
              'relative inline-flex min-h-9 items-center gap-2 rounded-full pr-2 pl-3 text-small font-semibold whitespace-nowrap transition-colors',
              here ? 'bg-primary text-on-primary' : 'text-ink hover:bg-ground',
            )}
          >
            <Icon aria-hidden="true" size={16} className="shrink-0" />
            {d.screens[screen]}
            {isNew && <span className="sr-only">, {d.screenNews}</span>}
            <kbd aria-hidden="true" className={cx('min-w-5 rounded-md px-1 text-center font-body text-tiny', here ? 'opacity-70' : 'bg-ground text-muted')}>
              {SCREEN_KEYS[screen]}
            </kbd>
            {isNew && (
              <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 size-3.5 animate-pulse rounded-full border-2 border-card bg-apricot" />
            )}
          </button>
        )
      })}
    </div>
  )
}

function ToolButton({
  icon: Icon,
  label,
  onClick,
  children,
  ...rest
}: {
  icon: LucideIcon
  label: string
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  children?: string
  popoverTarget?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={children ? undefined : label}
      className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-button px-2 text-small font-semibold whitespace-nowrap text-muted hover:bg-card hover:text-ink"
      {...rest}
    >
      <Icon aria-hidden="true" size={18} />
      {children}
    </button>
  )
}

const VIEWS_MENU_ID = 'stage-views'

/** The three plain views, for a phone or a second laptop: behind one quiet button. */
function ViewsMenu() {
  return (
    <>
      <ToolButton icon={PanelsTopLeft} label={v.title} popoverTarget={VIEWS_MENU_ID}>
        {v.label}
      </ToolButton>
      <div
        id={VIEWS_MENU_ID}
        popover="auto"
        className="inset-auto top-14 right-4 m-0 w-80 rounded-tile border border-line bg-card p-4 font-body text-ink shadow-soft"
      >
        <p className="font-heading text-lead">{v.title}</p>
        <p className="text-small text-muted">{v.hint}</p>
        <ul className="mt-2 flex flex-col">
          {Object.values(v.list).map((view) => (
            <li key={view.path}>
              <a
                href={view.path}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-10 items-center justify-between gap-3 rounded-button px-2 text-body font-semibold hover:bg-ground"
              >
                <span>{view.title}</span>
                <span className="flex items-center gap-1.5 text-small font-normal text-muted">
                  {view.path}
                  <ExternalLink aria-hidden="true" size={14} />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

const PHONE_MENU_ID = 'stage-phone'

/**
 * `npm run phone` and the copy online only: the phone link panel (QR code for the phone, whether one is connected)
 * over the stage. A green dot on the button while a phone is connected.
 */
function PhoneMenu() {
  const link = phoneLink()
  const { phones } = usePhoneLinkStatus(link)
  // The panel re-reads the laptop's addresses while it is open, so it mounts only then.
  const [open, setOpen] = useState(false)
  const p = phoneLinkStrings
  return (
    <>
      <span className="relative inline-flex">
        <ToolButton icon={Smartphone} label={phones > 0 ? p.controlConnected : p.control} popoverTarget={PHONE_MENU_ID}>
          {p.control}
        </ToolButton>
        {phones > 0 && <span aria-hidden="true" data-phone-connected className="pointer-events-none absolute top-1 left-5 size-2.5 rounded-full bg-sage" />}
      </span>
      <div
        id={PHONE_MENU_ID}
        popover="auto"
        onToggle={(e) => setOpen(e.newState === 'open')}
        className="inset-auto top-14 right-4 m-0 rounded-card bg-transparent p-0 font-body text-ink"
      >
        {open && <PhoneLinkPanel link={link} />}
      </div>
    </>
  )
}

/** Reset, day or night, the plain views, and the phone link with `npm run phone` or online. Small and muted: for the presenter, not the room. */
export function StageTools({ reset }: { reset: ReturnType<typeof useResetPress> }) {
  const { resolved, setMode } = useTheme()
  const night = resolved === 'night'
  return (
    <div role="group" aria-label={s.title} className="flex items-center gap-1">
      <ViewsMenu />
      {phoneLinkEnabled && <PhoneMenu />}
      <ToolButton icon={night ? Sun : Moon} label={night ? s.toDay : s.toNight} onClick={() => setMode(night ? 'day' : 'night')} />
      <span aria-live="polite">
        <ToolButton icon={RotateCcw} label={s.reset} onClick={() => void reset.press()}>
          {reset.armed || reset.done ? reset.label : undefined}
        </ToolButton>
      </span>
    </div>
  )
}
