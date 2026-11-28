import type { ClotSize, PadFill, TimeOnPad } from '@/domain'
import { cx } from '@/ui'

/**
 * The printed card's pictures, drawn the same way on screen so card and phone read
 * as one thing. Geometry comes from the bleeding card concept, where 4 units = 1 mm:
 * pea, grape and loonie are plain outlines, the egg is the dashed published line,
 * and pads fill from a small spot to edge to edge. The app never measures a photo;
 * she matches the real thing to the card and taps the same picture here.
 * All pictures are decorative: the word is always next to them.
 */

/** Card outlines in card units (4 = 1 mm). */
const CARD_CLOT_OUTLINES = {
  pea: { r: 20 },
  grape: { r: 40 },
  loonie: { r: 53 },
  egg: { rx: 110, ry: 84 },
} as const

const CLOT_BOX = { w: 232, h: 180 }

export interface ClotOutlineProps {
  size: ClotSize
  /** Rendered width in px; height follows. Every size is drawn on the same scale so they compare. */
  width?: number
  className?: string
}

export function ClotOutline({ size, width = 88, className }: ClotOutlineProps) {
  const cx0 = CLOT_BOX.w / 2
  const cy0 = CLOT_BOX.h / 2
  const o = CARD_CLOT_OUTLINES
  return (
    <svg
      viewBox={`0 0 ${CLOT_BOX.w} ${CLOT_BOX.h}`}
      width={width}
      height={Math.round((width * CLOT_BOX.h) / CLOT_BOX.w)}
      aria-hidden="true"
      focusable="false"
      data-card-clot={size}
      className={cx('shrink-0 fill-plum/10 stroke-plum', className)}
      strokeWidth={6}
    >
      {size === 'none' && (
        <>
          <circle cx={cx0} cy={cy0} r={o.grape.r} fill="none" strokeDasharray="10 9" />
          <line x1={cx0 - 34} y1={cy0 + 34} x2={cx0 + 34} y2={cy0 - 34} strokeLinecap="round" />
        </>
      )}
      {size === 'pea' && <circle cx={cx0} cy={cy0} r={o.pea.r} />}
      {size === 'grape' && <circle cx={cx0} cy={cy0} r={o.grape.r} />}
      {size === 'loonie' && <circle cx={cx0} cy={cy0} r={o.loonie.r} />}
      {size === 'egg-or-bigger' && (
        <ellipse cx={cx0} cy={cy0} rx={o.egg.rx} ry={o.egg.ry} strokeWidth={8} strokeDasharray="20 12" />
      )}
    </svg>
  )
}

/** Card pad in card units: a 150 x 230 rounded pad; the stain grows to edge to edge. */
const PAD = { x: 6, y: 6, w: 150, h: 230, r: 62 }
const PAD_BOX = { w: PAD.w + 12, h: PAD.h + 12 }

export interface PadPictureProps {
  fill: PadFill
  /** Rendered height in px; width follows. */
  height?: number
  className?: string
}

export function PadPicture({ fill, height = 76, className }: PadPictureProps) {
  const cxp = PAD.x + PAD.w / 2
  const cyp = PAD.y + PAD.h / 2
  return (
    <svg
      viewBox={`0 0 ${PAD_BOX.w} ${PAD_BOX.h}`}
      height={height}
      width={Math.round((height * PAD_BOX.w) / PAD_BOX.h)}
      aria-hidden="true"
      focusable="false"
      data-card-pad={fill}
      className={cx('shrink-0', className)}
    >
      <rect x={PAD.x} y={PAD.y} width={PAD.w} height={PAD.h} rx={PAD.r} className="fill-card stroke-ink" strokeWidth={6} />
      {fill === 'light' && <ellipse cx={cxp} cy={cyp} rx={22} ry={38} className="fill-plum/35" />}
      {fill === 'medium' && <ellipse cx={cxp} cy={cyp} rx={48} ry={82} className="fill-plum/75" />}
      {fill === 'soaked' && (
        <rect x={PAD.x + 9} y={PAD.y + 9} width={PAD.w - 18} height={PAD.h - 18} rx={PAD.r - 9} className="fill-plum/90" />
      )}
    </svg>
  )
}

const TIME_MARKS: Record<TimeOnPad, string> = {
  'under-1-hour': '<1 h',
  '1-to-2-hours': '1–2 h',
  longer: '2 h+',
}

/** Hours as numbers, readable without English. */
export function TimeMark({ time, className }: { time: TimeOnPad; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'inline-flex h-14 w-20 shrink-0 items-center justify-center rounded-button border-2 border-line font-heading text-heading text-ink',
        className,
      )}
    >
      {TIME_MARKS[time]}
    </span>
  )
}
