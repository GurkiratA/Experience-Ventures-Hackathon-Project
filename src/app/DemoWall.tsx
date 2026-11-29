import { Presentation } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useDemoControls, useSnapshot } from '@/data'
import { Logo, cx, useTheme } from '@/ui'
import { BEATS, VIEW_IDS, beatFor, startPathFor, type Beat, type ViewId } from './beats'
import { BeatStrip, StageControls } from './DemoControls'
import { prepareStageFrame } from './stageFrame'
import { type StageKey, stageKeyFor } from './stageKeys'
import { useLoadBeat, useResetPress } from './stageHooks'
import { BEZEL, type FrameBox, stageLayout } from './stageLayout'
import { appStrings } from './strings'
import { usePageTitle } from './usePageTitle'

const d = appStrings.demo
const TITLES: Record<ViewId, string> = { mother: d.mother, circle: d.circle, nurse: d.nurse }

/** Height of the name above each frame, gap included, in wall pixels. */
const LABEL_HEIGHT = 40
/** Used until the stage is measured (and in tests): the frame area of a 1920 x 1080 wall. */
const UNMEASURED = { width: 1872, height: 908 }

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
  enlarged,
  onLabel,
  onKey,
}: {
  view: ViewId
  src: string
  box: FrameBox
  dimmed: boolean
  hidden: boolean
  enlarged: boolean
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
      <figcaption className="flex h-8 items-center">
        <button
          type="button"
          onClick={onLabel}
          aria-pressed={enlarged}
          title={enlarged ? d.shrink(title) : d.enlarge(title)}
          className="rounded-button px-2 font-heading text-heading leading-none text-ink"
        >
          {title}
        </button>
      </figcaption>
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
 * `/demo`: the projector wall. Each view is the real route in its own frame, so the three talk
 * only through the store, as three devices would. The strip of beats loads each beat's starting
 * state and screen; within a beat the presenter taps the screens live.
 */
export function DemoWall() {
  usePageTitle(appStrings.home.views.demo.title)
  const { mode } = useTheme()
  const snapshot = useSnapshot()
  const { reset } = useDemoControls()
  const resetPress = useResetPress(reset)
  const beats = useLoadBeat()
  const beat = beatFor(snapshot.scene?.id)
  const loadedAt = snapshot.scene?.loadedAt ?? snapshot.seededAt

  // Frames start on this page's theme and the loaded beat's screens; later changes reach them
  // through the store (screens follow scene loads) and the storage event (theme). The src never
  // changes, so a frame never reloads.
  const [sources] = useState(() => {
    const q = `?frame=1&theme=${mode}`
    return Object.fromEntries(VIEW_IDS.map((view) => [view, `${startPathFor(view, snapshot.scene?.id)}${q}`])) as Record<ViewId, string>
  })

  // One view large in the middle, until the presenter goes back or loads another beat.
  const [enlargedAt, setEnlargedAt] = useState<{ view: ViewId; loadedAt: string } | null>(null)
  const enlarged = enlargedAt?.loadedAt === loadedAt ? enlargedAt.view : null
  const toggle = (view: ViewId) => setEnlargedAt(enlarged === view ? null : { view, loadedAt })

  const stageRef = useRef<HTMLDivElement>(null)
  const size = useElementSize(stageRef)
  const layout = stageLayout(size.width, size.height - LABEL_HEIGHT, enlarged)
  // An enlarged phone takes the full height; its caption moves beside it.
  const captionBeside = enlarged !== null && enlarged !== 'nurse'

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
      case 'enlarge':
        return toggle(beat?.active[0] ?? 'mother')
      case 'shrink':
        return setEnlargedAt(null)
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

  const caption = beat && (
    <div key={beat.scene} className={cx('flex flex-col', captionBeside ? 'gap-6' : 'items-center gap-1.5')}>
      <p
        aria-live="polite"
        className={cx('font-heading text-ink', captionBeside ? 'text-[56px] leading-[1.1] text-balance' : 'text-[44px] leading-none')}
      >
        {beat.caption}
      </p>
      {/* After a part's last beat: a quiet cue to go back to the slides. Nothing to press. */}
      {beat.endsPart && (
        <p data-cue="slides" className="flex items-center gap-1.5 text-small font-semibold text-muted">
          <Presentation aria-hidden="true" size={16} className="shrink-0" />
          {d.backToSlides}
        </p>
      )}
    </div>
  )

  return (
    <main className="relative flex h-dvh flex-col overflow-hidden bg-ground font-body text-ink">
      {!captionBeside && (
        <header className="grid h-[84px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-6 px-6">
          <h1>
            <Logo height={30} />
          </h1>
          <div className="text-center">{caption}</div>
        </header>
      )}

      <div ref={stageRef} className={cx('flex min-h-0 flex-1 items-start justify-center gap-6 px-6', captionBeside && 'pt-4')}>
        {VIEW_IDS.map((view) => (
          <StageFrame
            key={view}
            view={view}
            src={sources[view]}
            box={layout[view]}
            dimmed={!enlarged && !!beat && !beat.active.includes(view)}
            hidden={enlarged !== null && enlarged !== view}
            enlarged={enlarged === view}
            onLabel={() => toggle(view)}
            onKey={frameKey}
          />
        ))}
      </div>

      {captionBeside && (
        <div className="pointer-events-none absolute inset-y-0 left-0 flex w-[calc(50%-300px)] flex-col justify-center gap-8 pr-10 pl-12">
          <h1>
            <Logo height={30} />
          </h1>
          {caption}
        </div>
      )}

      <footer className="flex h-14 shrink-0 items-center justify-between gap-4 px-6">
        <BeatStrip current={beat?.scene} onPick={go} />
        {beats.failed && (
          <p role="alert" className="text-small font-semibold text-urgent">
            {d.beatFailed(beats.failed.number)}
          </p>
        )}
        <StageControls reset={resetPress} />
      </footer>
    </main>
  )
}
