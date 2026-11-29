import { Presentation } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useLocation } from 'react-router'
import { useDemoControls, useSnapshot } from '@/data'
import { cx, useTheme } from '@/ui'
import { BEATS, VIEW_IDS, beatFor, startPathFor, type Beat, type ViewId } from './beats'
import { useScreenNews } from './screenNews'
import { BeatStrip, ScreenSwitcher, StageTools } from './DemoControls'
import { prepareStageFrame } from './stageFrame'
import { type StageKey, type StageScreen, stageKeyFor } from './stageKeys'
import { useLoadBeat, useResetPress } from './stageHooks'
import { BEZEL, type FrameBox, stageLayout } from './stageLayout'
import { appStrings } from './strings'
import { usePageTitle } from './usePageTitle'

const d = appStrings.demo
const TITLES: Record<ViewId, string> = { mother: d.mother, circle: d.circle, nurse: d.nurse }

/** Height of the name above each frame in "All three", gap included, in wall pixels. */
const LABEL_HEIGHT = 40
/** Used until the stage is measured (and in tests): the frame area of a 1920 x 1080 wall. */
const UNMEASURED = { width: 1888, height: 940 }

/** Set by `/` when it could not load beat 1 before opening the stage. */
export interface StageEntryState {
  startFailed?: boolean
}

function useElementSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState(UNMEASURED)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const { width, height } = entry.contentRect
      if (width > 0 && height > 0) setSize({ width: Math.floor(width), height: Math.floor(height) })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return size
}

function StageFrame({
  view,
  src,
  box,
  dimmed,
  hidden,
  labelled,
  onLabel,
  onKey,
}: {
  view: ViewId
  src: string
  box: FrameBox
  dimmed: boolean
  hidden: boolean
  /** All three: each frame has its name above it, which shows that screen alone. */
  labelled: boolean
  onLabel: () => void
  onKey: (key: StageKey) => void
}) {
  const phone = view !== 'nurse'
  const title = TITLES[view]
  return (
    <figure
      data-view={view}
      data-dimmed={dimmed || undefined}
      className={cx('flex min-w-0 shrink-0 flex-col items-center gap-2 transition-opacity duration-500', dimmed && 'opacity-35', hidden && 'hidden')}
    >
      {labelled && (
        <figcaption className="flex h-8 items-center">
          <button
            type="button"
            onClick={onLabel}
            title={d.showScreen(d.screens[view])}
            className="rounded-button px-2 font-heading text-heading leading-none text-ink"
          >
            {title}
          </button>
        </figcaption>
      )}
      <div
        className={cx(
          'overflow-hidden bg-ground shadow-soft',
          // The bezel keeps a visible outline on the night ground, where the sheet colour vanishes.
          phone ? 'rounded-[40px] border-sheet night:border-card night:ring-2 night:ring-muted/70' : 'rounded-tile border border-line night:ring-1 night:ring-muted/50',
        )}
        style={phone ? { borderWidth: BEZEL } : undefined}
      >
        <iframe
          src={src}
          title={title}
          onLoad={(e) => prepareStageFrame(e.currentTarget, onKey)}
          className="block border-0 bg-ground"
          style={{ zoom: box.zoom, width: box.width, height: box.height }}
        />
      </div>
    </figure>
  )
}

/**
 * Keys typed into a screen that has gone off the stage would land in it unseen: when the focused
 * frame is hidden, give the keys back to the stage.
 */
function useKeysFollowScreen(screen: StageScreen) {
  useEffect(() => {
    const focused = document.activeElement
    if (focused instanceof HTMLIFrameElement && focused.getClientRects().length === 0) {
      focused.blur()
      window.focus()
    }
  }, [screen])
}

/**
 * `/demo`: the projector stage. One screen holds the room at a time, large in the middle; the
 * presenter switches screens and beats from one slim bar at the top, under which the beat's
 * caption is the largest text. Each screen is the real route in its own frame, so the three talk
 * only through the store, as three devices would; a screen off the stage keeps running.
 */
export function DemoWall() {
  usePageTitle(d.title)
  const { mode } = useTheme()
  const snapshot = useSnapshot()
  const { reset } = useDemoControls()
  const resetPress = useResetPress(reset)
  const beats = useLoadBeat()
  const startFailed = (useLocation().state as StageEntryState | null)?.startFailed === true
  const beat = beatFor(snapshot.scene?.id)
  const loadedAt = snapshot.scene?.loadedAt ?? snapshot.seededAt

  // Frames start on this page's theme and the loaded beat's screens; later changes reach them
  // through the store (screens follow scene loads) and the storage event (theme). The src never
  // changes, so a frame never reloads.
  const [sources] = useState(() => {
    const q = `?frame=1&theme=${mode}`
    return Object.fromEntries(VIEW_IDS.map((view) => [view, `${startPathFor(view, snapshot.scene?.id)}${q}`])) as Record<ViewId, string>
  })

  // Each beat opens on the screen where its action is; the presenter's choice lasts until the next load.
  const opening: ViewId = beat?.active[0] ?? 'mother'
  const [chosen, setChosen] = useState<{ screen: StageScreen; loadedAt: string } | null>(null)
  const screen: StageScreen = chosen?.loadedAt === loadedAt ? chosen.screen : opening
  const show = (next: StageScreen) => setChosen({ screen: next === 'all' && screen === 'all' ? opening : next, loadedAt })
  const focus = screen === 'all' ? null : screen
  const news = useScreenNews(snapshot, focus ? [focus] : VIEW_IDS)
  useKeysFollowScreen(screen)

  const stageRef = useRef<HTMLDivElement>(null)
  const size = useElementSize(stageRef)
  const layout = stageLayout(size.width, size.height - (focus ? 0 : LABEL_HEIGHT), focus)

  const go = (target: Beat | undefined) => {
    if (target) void beats.load(target)
  }
  const onKey = (key: StageKey) => {
    const index = beat ? beat.number - 1 : -1
    switch (key.kind) {
      case 'next':
        return go(BEATS[index + 1])
      case 'previous':
        return go(BEATS[index - 1])
      case 'beat':
        return go(BEATS[key.number - 1])
      case 'screen':
        return show(key.screen)
      case 'opening':
        return setChosen(null)
      case 'reset':
        return void resetPress.press()
    }
  }
  // Frames keep the handler they were given at load; route their keys to the current one.
  const onKeyRef = useRef(onKey)
  useEffect(() => {
    onKeyRef.current = onKey
  })
  const [frameKey] = useState(() => (key: StageKey) => onKeyRef.current(key))

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const key = stageKeyFor(event)
      if (!key) return
      event.preventDefault()
      onKeyRef.current(key)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const failed = beats.failed?.number ?? (startFailed && !beat ? 1 : null)

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-ground font-body text-ink">
      <header className="flex shrink-0 flex-col gap-1 px-4 pt-3">
        <div className="flex items-center justify-between gap-4">
          <BeatStrip current={beat?.scene} onPick={go} />
          <div className="flex shrink-0 items-center gap-3">
            <ScreenSwitcher current={screen} news={news} onPick={show} />
            <StageTools reset={resetPress} />
          </div>
        </div>
        <div className="grid min-h-16 grid-cols-[1fr_auto_1fr] items-center gap-6">
          <div>
            {failed && (
              <p role="alert" className="text-small font-semibold text-urgent">
                {d.beatFailed(failed)}
              </p>
            )}
          </div>
          <p key={beat?.scene} aria-live="polite" data-caption className="text-center font-heading text-[44px] leading-none text-ink">
            {beat?.caption}
          </p>
          <div>
            {/* After a part's last beat: a quiet cue to go back to the slides. Nothing to press. */}
            {beat?.endsPart && (
              <p data-cue="slides" className="flex items-center gap-1.5 text-lead font-semibold text-muted">
                <Presentation aria-hidden="true" size={20} className="shrink-0" />
                {d.backToSlides}
              </p>
            )}
          </div>
        </div>
      </header>

      <div ref={stageRef} className="flex min-h-0 flex-1 items-start justify-center gap-6 px-4 pb-4">
        {VIEW_IDS.map((view) => (
          <StageFrame
            key={view}
            view={view}
            src={sources[view]}
            box={layout[view]}
            dimmed={!focus && !!beat && !beat.active.includes(view)}
            hidden={focus !== null && focus !== view}
            labelled={!focus}
            onLabel={() => show(view)}
            onKey={frameKey}
          />
        ))}
      </div>
    </main>
  )
}
