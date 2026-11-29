import { Camera, CameraOff, Hand } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useId } from 'react'
import type { AnswerOrigin, BleedingReport, ClotSize, PadFill, PhotoPoint } from '@/domain'
import { PAD_FILLS } from '@/domain'
import { ClotOutline, PadPicture } from '@/mother/cardArt'
import { cx, strings } from '@/ui'
import { CLOT_OUTLINES_MM, CLOT_STEPS, type ClotStep } from './cardGeometry'
import { MeasuredPhoto } from './MeasuredPhoto'
import { nurseMeasureStrings as t } from './nurseStrings'

/**
 * The nurse's view of how a bleeding report's answers were found: her photo with the
 * measured outline (if she sent it), and the answer against the card itself. A clot is
 * drawn on the card's steps at true relative size, with her measured outline beside the
 * step it matched; a pad is shown against the card's three pad pictures. Her answer is
 * marked by a ring, bold weight and words, never by colour alone. Reports from before
 * photo measuring show the same pictures for what she picked by hand.
 */
export function BleedingMeasureBlock({ report }: { report: BleedingReport }) {
  const titleId = useId()
  const { answers, measurement } = report
  // Without a measurement, show the one thing she matched: her clot on the scale, or else her pad.
  const showClot = measurement ? measurement.checked === 'clot' : answers.clot !== 'none' || !answers.pad
  const showPad = measurement ? measurement.checked === 'pad' : !showClot
  const checked = measurement?.checked ?? (showClot ? 'clot' : 'pad')
  const measured = measurement?.measured
  const origin: AnswerOrigin = (checked === 'clot' ? measurement?.origin.clot : measurement?.origin.padFill) ?? 'hand'
  const photo = measurement?.photo
  const clotMeasure = measured?.kind === 'clot' ? measured : undefined
  const padMeasure = measured?.kind === 'pad' ? measured : undefined
  const percent = padMeasure ? Math.round(padMeasure.share * 100) : 0
  const mm = clotMeasure ? Math.round(clotMeasure.longestMm) : 0
  const closeTo = clotMeasure?.closeTo
    ? closeToLine(lowerFirst<ClotSize>(CLOT_STEPS, clotMeasure.size, clotMeasure.closeTo), stepName)
    : padMeasure?.closeTo
      ? closeToLine(lowerFirst(PAD_FILLS, padMeasure.fill, padMeasure.closeTo), (fill) => strings.padFill[fill].toLowerCase())
      : undefined

  const label =
    origin === 'hand'
      ? t.origin.hand
      : origin === 'photo'
        ? t.origin.photo
        : t.origin.changed(checked === 'clot' ? strings.clotSize[answers.clot].toLowerCase() : strings.padFill[answers.pad?.fill ?? 'light'].toLowerCase())
  const OriginIcon: LucideIcon = origin === 'hand' ? Hand : Camera

  return (
    <section aria-labelledby={titleId} className="mt-1 rounded-tile border border-line bg-ground/60 p-3" data-measure={origin}>
      <h5 id={titleId} className="sr-only">
        {t.region}
      </h5>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-small">
        <p className="m-0 inline-flex items-center gap-2 font-semibold">
          <OriginIcon aria-hidden="true" size={16} className="shrink-0" />
          {label}
        </p>
        {measured && !photo && (
          <p className="m-0 inline-flex items-center gap-1.5 text-muted">
            <CameraOff aria-hidden="true" size={16} className="shrink-0" />
            {t.photoNotSent}
          </p>
        )}
      </div>

      <div className={cx('grid items-start gap-4', photo && 'sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)]')}>
        {photo && (
          <MeasuredPhoto
            photo={photo}
            alt={clotMeasure ? t.photoAlt.clot(mm) : t.photoAlt.pad(percent)}
            className="w-full max-w-[9rem] shadow-soft"
          />
        )}
        <div className="flex min-w-0 flex-col gap-3">
          {showClot && (
            <div className="flex flex-col gap-2">
              <h5 className="m-0 font-body text-small text-muted">{t.title.clot}</h5>
              <ClotScale answer={answers.clot} measured={clotMeasure} />
              {clotMeasure && <p className="m-0 text-body font-semibold">{t.longest(mm)}</p>}
              {closeTo && <p className="m-0 text-small text-muted">{closeTo}</p>}
            </div>
          )}
          {showPad && answers.pad && (
            <div className="flex flex-col gap-2">
              <h5 className="m-0 font-body text-small text-muted">{t.title.pad}</h5>
              <PadRow answer={answers.pad.fill} measured={padMeasure?.fill} />
              {padMeasure && <p className="m-0 text-body font-semibold first-letter:uppercase">{t.stained(percent)}</p>}
              {closeTo && <p className="m-0 text-small text-muted">{closeTo}</p>}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/** Two neighbouring steps, the lower one first. */
const lowerFirst = <T,>(order: readonly T[], a: T, b: T): [T, T] => (order.indexOf(a) <= order.indexOf(b) ? [a, b] : [b, a])
const closeToLine = <T,>([lower, higher]: [T, T], name: (step: T) => string) => t.closeTo(name(lower), name(higher))

/** A clot step as the card's outline is named, in lower case: "grape", "egg". */
const stepName = (size: ClotSize) => (size === 'none' ? t.noClot : t.outline[size]).toLowerCase()

/* ---------- the clot scale ---------- */

/** px per card millimetre at full size; the drawing shrinks with its column, never grows past this. */
const PX_PER_MM = 2.6
/** Label size in px, so the words read at 14px whatever the drawing's scale. */
const LABEL_PX = 14
const FS = LABEL_PX / PX_PER_MM
const GAP = 7
const PAD = 4

interface Slot {
  key: string
  /** Shape width and height, mm. */
  w: number
  h: number
  labels: string[]
  bold: boolean
  draw: 'step' | 'hers'
  step?: ClotStep
}

const shapePath = (pts: readonly PhotoPoint[], dx: number, dy: number) =>
  pts.length ? `M${pts.map((p) => `${(p.x + dx).toFixed(2)} ${(p.y + dy).toFixed(2)}`).join('L')}Z` : ''

function bounds(pts: readonly PhotoPoint[]) {
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}

/** Rough label width in mm, enough to keep neighbouring words apart. */
const labelMm = (s: string, bold: boolean) => s.length * FS * (bold ? 0.62 : 0.58)

function ClotScale({ answer, measured }: { answer: ClotSize; measured?: { size: ClotSize; longestMm: number; outlineMm: PhotoPoint[] } }) {
  const descId = useId()
  const hers = measured && measured.outlineMm.length > 2 ? measured : undefined
  const hb = hers ? bounds(hers.outlineMm) : undefined
  const hersMm = hers ? Math.round(hers.longestMm) : 0

  const slots: Slot[] = []
  for (const step of CLOT_STEPS) {
    const o = CLOT_OUTLINES_MM[step]
    const isAnswer = step === answer
    const labels: string[] = [t.outline[step]]
    if (step === 'egg-or-bigger') labels.push(t.theLine)
    if (isAnswer) labels.push(t.herAnswer)
    slots.push({ key: step, w: o.w, h: o.h, labels, bold: isAnswer, draw: 'step', step })
    if (hers && hb && hers.size === step) {
      slots.push({
        key: 'hers',
        w: hb.maxX - hb.minX,
        h: hb.maxY - hb.minY,
        labels: hers.size === answer ? [t.hers] : [t.hers, t.measured],
        bold: true,
        draw: 'hers',
      })
    }
  }

  const shapeH = Math.max(...slots.map((s) => s.h)) + PAD * 2
  const mid = shapeH / 2
  let x = PAD
  const placed = slots.map((s) => {
    const span = Math.max(s.w, ...s.labels.map((l, i) => labelMm(l, s.bold && i === 0)))
    const cx = x + span / 2
    x += span + GAP
    return { ...s, cx, span }
  })
  const width = x - GAP + PAD
  const lines = Math.max(...placed.map((s) => s.labels.length))
  const height = shapeH + FS * 1.3 + lines * FS * 1.3

  // The ring: around her answer's step, and around her outline too when it sits beside it.
  const ai = placed.findIndex((s) => s.step === answer)
  const ring = ai === -1 ? undefined : { from: placed[ai]!, to: placed[ai + 1]?.draw === 'hers' ? placed[ai + 1]! : placed[ai]! }

  const desc = [
    t.scale.intro,
    CLOT_STEPS.map((s) => t.scale.step(strings.clotSize[s], CLOT_OUTLINES_MM[s].long)).join(', ') + ';',
    `${t.scale.line}.`,
    answer === 'none' ? `${t.noClot}.` : t.scale.answer(strings.clotSize[answer]),
    hers ? t.scale.hers(hersMm, strings.clotSize[hers.size]) : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="flex flex-col gap-1">
      <svg
        viewBox={`0 0 ${width.toFixed(2)} ${height.toFixed(2)}`}
        width={Math.round(width * PX_PER_MM)}
        role="img"
        aria-labelledby={descId}
        className="block h-auto max-w-full text-ink"
        data-clot-scale
      >
        <title id={descId}>{desc}</title>
        {ring && (
          <rect
            x={ring.from.cx - ring.from.span / 2 - 2}
            y={1}
            width={ring.to.cx + ring.to.span / 2 - (ring.from.cx - ring.from.span / 2) + 4}
            height={height - 2}
            rx={6}
            className="fill-apricot/25 stroke-plum"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            data-ring
          />
        )}
        {placed.map((s) => (
          <g key={s.key} data-step={s.step ?? 'hers'} data-answer={s.step === answer ? 'true' : undefined}>
            {s.draw === 'step' ? (
              <g transform={`translate(${(s.cx - 31).toFixed(2)} ${(mid - 24).toFixed(2)})`}>
                <ClotOutline size={s.step!} width={62} />
              </g>
            ) : (
              <path
                d={shapePath(hers!.outlineMm, s.cx - (hb!.minX + hb!.maxX) / 2, mid - (hb!.minY + hb!.maxY) / 2)}
                className="fill-apricot stroke-ink"
                strokeWidth={2}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                data-hers
              />
            )}
            {s.labels.map((l, i) => (
              <text
                key={l}
                x={s.cx}
                y={shapeH + FS * 0.6 + FS * (i + 0.95) * 1.3 - FS * 0.3}
                textAnchor="middle"
                fontSize={FS}
                className={cx('font-body', i === 0 || s.step === answer ? 'fill-ink' : 'fill-muted', i === 0 && s.bold && 'font-semibold')}
              >
                {l}
              </text>
            ))}
          </g>
        ))}
      </svg>
    </div>
  )
}

/* ---------- the pad pictures ---------- */

function PadRow({ answer, measured }: { answer: PadFill; measured?: PadFill }) {
  return (
    <ul aria-label={t.padPictures} className="m-0 flex list-none flex-wrap gap-3 p-0">
      {PAD_FILLS.map((fill) => {
        const isAnswer = fill === answer
        const wasMeasured = measured !== undefined && measured !== answer && fill === measured
        return (
          <li
            key={fill}
            data-pad={fill}
            data-answer={isAnswer ? 'true' : undefined}
            className={cx(
              'flex min-w-[5.5rem] flex-col items-center gap-1.5 rounded-tile px-3 pt-3 pb-2 text-small',
              isAnswer ? 'border-2 border-plum bg-apricot/25' : 'border border-line bg-card',
            )}
          >
            <PadPicture fill={fill} height={64} />
            <span className={isAnswer ? 'font-semibold' : undefined}>{strings.padFill[fill]}</span>
            {isAnswer && <span>{t.herAnswer}</span>}
            {wasMeasured && <span className="text-muted">{t.measured}</span>}
          </li>
        )
      })}
    </ul>
  )
}
