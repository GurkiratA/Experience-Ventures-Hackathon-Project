import type { ReactNode } from 'react'
import { useId } from 'react'
import type { ClotSize, PadFill, RightNow, TimeOnPad } from '@/domain'
import { CLOT_OUTLINES_MM, PAD_PICTURE_MM } from '@/scan/cardGeometry'
import { cx } from '@/ui'

/**
 * The printed card's pictures, drawn the same way on screen so card and phone read
 * as one thing. Shapes and proportions come from card/bleeding-card.html (units are
 * millimetres on the card): plain line outlines for the clots with the egg as the
 * heavier line, hatched stains on the pad, clocks for the time on the pad, and the
 * card's fainting and racing-heart pictures. Clot sizes and the pad come from
 * src/scan/cardGeometry.ts, the same numbers the card and the photo measuring use.
 * The screen is not real size; the card is. These are the tiles she taps when she
 * answers by hand, or changes what a photo measured. All pictures are decorative;
 * the word is always next to them.
 */

/** Large egg lying on its side, blunt end right, 57 x 44 mm inside the line (card: #egg). */
const EGG_PATH =
  'M29.1 0C29.1 -1.33 28.98 -2.68 28.74 -3.99C28.5 -5.29 28.14 -6.6 27.68 -7.84C27.21 -9.08 26.62 -10.3 25.93 -11.43C25.24 -12.57 24.43 -13.65 23.54 -14.65C22.65 -15.64 21.65 -16.57 20.58 -17.4C19.5 -18.22 18.33 -18.96 17.1 -19.6C15.88 -20.24 14.56 -20.78 13.21 -21.21C11.86 -21.65 10.44 -21.98 8.99 -22.21C7.55 -22.44 6.05 -22.57 4.55 -22.59C3.05 -22.62 1.52 -22.55 0 -22.39C-1.52 -22.22 -3.05 -21.96 -4.55 -21.63C-6.05 -21.29 -7.55 -20.86 -8.99 -20.37C-10.44 -19.88 -11.86 -19.3 -13.21 -18.68C-14.56 -18.05 -15.88 -17.36 -17.1 -16.62C-18.33 -15.88 -19.5 -15.09 -20.58 -14.26C-21.65 -13.44 -22.65 -12.56 -23.54 -11.67C-24.43 -10.77 -25.24 -9.84 -25.93 -8.9C-26.62 -7.95 -27.21 -6.98 -27.68 -6C-28.14 -5.02 -28.5 -4.02 -28.74 -3.02C-28.98 -2.02 -29.1 -1.01 -29.1 0C-29.1 1.01 -28.98 2.02 -28.74 3.02C-28.5 4.02 -28.14 5.02 -27.68 6C-27.21 6.98 -26.62 7.95 -25.93 8.9C-25.24 9.84 -24.43 10.77 -23.54 11.67C-22.65 12.56 -21.65 13.44 -20.58 14.26C-19.5 15.09 -18.33 15.88 -17.1 16.62C-15.88 17.36 -14.56 18.05 -13.21 18.68C-11.86 19.3 -10.44 19.88 -8.99 20.37C-7.55 20.86 -6.05 21.29 -4.55 21.63C-3.05 21.96 -1.52 22.22 0 22.39C1.52 22.55 3.05 22.62 4.55 22.59C6.05 22.57 7.55 22.44 8.99 22.21C10.44 21.98 11.86 21.65 13.21 21.21C14.56 20.78 15.88 20.24 17.1 19.6C18.33 18.96 19.5 18.22 20.58 17.4C21.65 16.57 22.65 15.64 23.54 14.65C24.43 13.65 25.24 12.57 25.93 11.43C26.62 10.3 27.21 9.08 27.68 7.84C28.14 6.6 28.5 5.29 28.74 3.99C28.98 2.68 29.1 1.33 29.1 0Z'

/** Maxi pad seen from above, 15 x 40 mm (card: #pad). */
const PAD_PATH = PAD_PICTURE_MM.path

/** The card's outline stroke, mm. Sizes in cardGeometry are inside the line; the drawing follows the line's centre. */
const CARD_STROKE_MM = 0.6
const toLine = (insideMm: number) => insideMm / 2 + CARD_STROKE_MM / 2

/** Clot outlines in card millimetres, centred on 0,0 (card: #o-pea, #o-grape, #o-loonie). */
const CLOT_MM = {
  pea: { r: toLine(CLOT_OUTLINES_MM.pea.w) },
  grape: { rx: toLine(CLOT_OUTLINES_MM.grape.w), ry: toLine(CLOT_OUTLINES_MM.grape.h) },
  loonie: { r: toLine(CLOT_OUTLINES_MM.loonie.w) },
} as const

/** 45-degree hatching, the card's line-art fill (never a grey tint). */
function Hatch({ id, spacing, width }: { id: string; spacing: number; width: number }) {
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={spacing} height={spacing} patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2={spacing} stroke="currentColor" strokeWidth={width} />
    </pattern>
  )
}

function Picture({
  viewBox,
  width,
  height,
  data,
  className,
  children,
}: {
  viewBox: string
  width: number
  height: number
  data: Record<string, string>
  className?: string
  children: ReactNode
}) {
  return (
    <svg
      viewBox={viewBox}
      width={width}
      height={height}
      aria-hidden="true"
      focusable="false"
      {...data}
      className={cx('shrink-0 text-ink', className)}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

export interface ClotOutlineProps {
  size: ClotSize
  /** Rendered width in px; height follows. Every size is drawn on the same scale so they compare. */
  width?: number
  className?: string
}

/** One clot outline, on the card's scale relative to the egg. */
export function ClotOutline({ size, width = 88, className }: ClotOutlineProps) {
  const height = Math.round((width * 48) / 62)
  const line = { vectorEffect: 'non-scaling-stroke' as const, strokeWidth: 2 }
  return (
    <Picture viewBox="-31 -24 62 48" width={width} height={height} data={{ 'data-card-clot': size }} className={className}>
      {size === 'none' && (
        <>
          <circle r={8} {...line} className="text-muted" stroke="currentColor" />
          <line x1={-5.7} y1={5.7} x2={5.7} y2={-5.7} {...line} className="text-muted" stroke="currentColor" />
        </>
      )}
      {size === 'pea' && <circle r={CLOT_MM.pea.r} {...line} />}
      {size === 'grape' && <ellipse rx={CLOT_MM.grape.rx} ry={CLOT_MM.grape.ry} {...line} />}
      {size === 'loonie' && <circle r={CLOT_MM.loonie.r} {...line} />}
      {size === 'egg-or-bigger' && <path d={EGG_PATH} vectorEffect="non-scaling-stroke" strokeWidth={3.5} />}
    </Picture>
  )
}

export interface PadPictureProps {
  fill: PadFill
  /** Rendered height in px; width follows. */
  height?: number
  className?: string
}

/** The card's pad: a small hatched stain, a larger one, or hatched edge to edge. */
export function PadPicture({ fill, height = 76, className }: PadPictureProps) {
  const uid = useId().replace(/:/g, '')
  const hatch = `pad-hatch-${uid}`
  const clip = `pad-clip-${uid}`
  const width = Math.round((height * 18) / 43)
  const line = { vectorEffect: 'non-scaling-stroke' as const }
  return (
    <Picture viewBox="-9 -21.5 18 43" width={width} height={height} data={{ 'data-card-pad': fill }} className={className}>
      <defs>
        <Hatch id={hatch} spacing={2.2} width={0.8} />
        <clipPath id={clip}>
          <path d={PAD_PATH} />
        </clipPath>
      </defs>
      {fill === 'light' && <ellipse {...PAD_PICTURE_MM.stains.light} fill={`url(#${hatch})`} {...line} strokeWidth={1.5} />}
      {fill === 'medium' && <ellipse {...PAD_PICTURE_MM.stains.medium} fill={`url(#${hatch})`} {...line} strokeWidth={1.5} />}
      {fill === 'soaked' && <rect x={-9} y={-21.5} width={18} height={43} fill={`url(#${hatch})`} stroke="none" clipPath={`url(#${clip})`} />}
      <path d={PAD_PATH} {...line} strokeWidth={fill === 'soaked' ? 3 : 2} />
    </Picture>
  )
}

/** A one-hour clock face, radius 3.3 (card: #clock-face). Elapsed time is hatched. */
function Clock({ x, sweep, hatch }: { x: number; sweep: 45 | 30 | 60; hatch: string }) {
  const area = {
    45: 'M0 0V-3.3A3.3 3.3 0 1 1 -3.3 0Z',
    30: 'M0 0V-3.3A3.3 3.3 0 0 1 0 3.3Z',
    60: 'M0 -3.3A3.3 3.3 0 1 1 0 3.3A3.3 3.3 0 1 1 0 -3.3Z',
  }[sweep]
  const hand = { 45: 'M0 -3.3V0H-3.3', 30: 'M0 -3.3V3.3', 60: 'M0 -3.3V0' }[sweep]
  return (
    <g transform={`translate(${x} 0)`}>
      <path d={area} fill={`url(#${hatch})`} stroke="none" />
      <path d={hand} strokeWidth={0.4} />
      <circle r={3.3} strokeWidth={0.4} />
      <path d="M0 -3.3v.8M3.3 0h-.8M0 3.3v-.8M-3.3 0h.8" strokeWidth={0.3} />
    </g>
  )
}

/** Time on the pad as the card draws it: under an hour, one to two hours, longer. */
export function TimeClocks({ time, width = 104, className }: { time: TimeOnPad; width?: number; className?: string }) {
  const hatch = `clock-hatch-${useId().replace(/:/g, '')}`
  return (
    <Picture viewBox="-11.5 -4 23 8" width={width} height={Math.round((width * 8) / 23)} data={{ 'data-card-time': time }} className={className}>
      <defs>
        <Hatch id={hatch} spacing={0.75} width={0.25} />
      </defs>
      {time === 'under-1-hour' && <Clock x={0} sweep={45} hatch={hatch} />}
      {time === '1-to-2-hours' && (
        <>
          <Clock x={-3.9} sweep={60} hatch={hatch} />
          <Clock x={3.9} sweep={30} hatch={hatch} />
        </>
      )}
      {time === 'longer' && (
        <>
          <Clock x={-7.2} sweep={60} hatch={hatch} />
          <Clock x={0.2} sweep={60} hatch={hatch} />
          <path d="M6.9 -1.3v2.6M5.6 0h2.6" strokeWidth={0.5} />
        </>
      )}
    </Picture>
  )
}

/** The card's "right now" pictures: fainted (lying down, dizzy swirl) and heart racing (heart with speed lines). */
export function RightNowPicture({ now, width = 52, className }: { now: Exclude<RightNow, 'neither'>; width?: number; className?: string }) {
  return (
    <Picture viewBox="-4.6 -2.6 9.2 5.2" width={width} height={Math.round((width * 5.2) / 9.2)} data={{ 'data-card-now': now }} className={className}>
      {now === 'fainted-or-nearly' ? (
        <>
          <circle cx={-2.35} cy={0.35} r={0.8} fill="currentColor" stroke="none" />
          <path d="M-1.3 .7H1.1L2.9 .2M1.1 .7L2.9 1.1" strokeWidth={0.75} />
          <path d="M-3.4 1.75H3.4" strokeWidth={0.25} />
          <path d="M-3.1 -1.35c.15-.6.85-.8 1.25-.45.35.3.15.9-.3.9-.4 0-.5-.45-.25-.65" strokeWidth={0.35} />
          <path d="M-.6 -1.9l.3.45M.35 -1.55l.5.2" strokeWidth={0.35} />
        </>
      ) : (
        <>
          <path d="M1 2.1C-1.4 .55-1.95-.55-1.55-1.4c.4-.8 1.6-.9 2.55.15.95-1.05 2.15-.95 2.55-.15.4.85-.15 1.95-2.55 3.5z" strokeWidth={0.45} />
          <path d="M-3 -.6h-.9M-2.6 .5h-1.4M-2.1 1.5h-.9" strokeWidth={0.35} />
        </>
      )}
    </Picture>
  )
}
