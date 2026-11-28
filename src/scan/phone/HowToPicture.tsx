import { useId } from 'react'
import { CARD_MM, PAD_PICTURE_MM, SCAN_MARK } from '@/scan/cardGeometry'
import { cx } from '@/ui'
import { scanStrings as s } from '../strings'

/** Card on screen: 136 px wide for the card's 148 mm. */
const K = 136 / CARD_MM.width
const CARD = { x: 14, y: 30, w: CARD_MM.width * K, h: CARD_MM.height * K }
const mm = (x: number, y: number) => ({ x: CARD.x + x * K, y: CARD.y + y * K })

/** The card's printed clot outlines, as a hint of the card (centre in card mm, radii in mm). */
const PRINTED = [
  { cx: 14, rx: 4.8, ry: 4.8 },
  { cx: 34, rx: 10.3, ry: 12.3 },
  { cx: 62, rx: 13.55, ry: 13.55 },
  { cx: 110, rx: 29.1, ry: 22.6 },
]

/**
 * How to take the photo, without words: the printed card with its four corner marks,
 * lying beside a pad and a clot, inside a camera frame. The photo is of the pad or
 * the clot beside the card, never of her.
 */
export function HowToPicture({ className }: { className?: string }) {
  const hatch = `howto-hatch-${useId().replace(/:/g, '')}`
  return (
    <svg
      viewBox="0 0 260 160"
      role="img"
      aria-label={s.howToPicture}
      className={cx('h-auto w-full text-ink', className)}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <pattern id={hatch} patternUnits="userSpaceOnUse" width={2.2} height={2.2} patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="2.2" stroke="currentColor" strokeWidth={0.8} />
        </pattern>
      </defs>

      {/* Camera frame */}
      <path d="M4 24V4H24M236 4H256V24M256 136V156H236M24 156H4V136" strokeWidth={3} className="text-muted" />

      {/* The card */}
      <rect x={CARD.x} y={CARD.y} width={CARD.w} height={CARD.h} rx={3} strokeWidth={1.5} className="fill-card" />
      {SCAN_MARK.centres.map((c, i) => {
        const p = mm(c.x, c.y)
        const box = (side: number, cls: string) => (
          <rect x={p.x - (side * K) / 2} y={p.y - (side * K) / 2} width={side * K} height={side * K} stroke="none" className={cls} />
        )
        return (
          <g key={i}>
            {box(SCAN_MARK.outer, 'fill-ink')}
            {box(SCAN_MARK.white, 'fill-card')}
            {box(SCAN_MARK.centre, 'fill-ink')}
          </g>
        )
      })}
      {PRINTED.map((o) => {
        const p = mm(o.cx, 58)
        return <ellipse key={o.cx} cx={p.x} cy={p.y} rx={o.rx * K} ry={o.ry * K} strokeWidth={1} className="text-muted" />
      })}

      {/* A pad, with a stain */}
      <g transform="translate(184 80) scale(2.3)">
        <path d={PAD_PICTURE_MM.path} strokeWidth={0.8} className="fill-card" />
        <ellipse {...PAD_PICTURE_MM.stains.medium} fill={`url(#${hatch})`} strokeWidth={0.6} />
      </g>

      {/* A clot, hatched like the card's line art */}
      <path
        d="M226 104c3-6 11-8 16-4 5 3 6 10 2 14-4 5-12 6-17 3-4-3-4-8-1-13z"
        fill={`url(#${hatch})`}
        strokeWidth={2}
      />
    </svg>
  )
}
