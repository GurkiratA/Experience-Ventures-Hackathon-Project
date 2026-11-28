import type { BleedingPhoto, PhotoPoint } from '@/domain'
import { cx } from '@/ui'

export interface MeasuredPhotoProps {
  photo: BleedingPhoto
  /** What the picture shows, in a few words. */
  alt: string
  className?: string
}

const path = (pts: readonly PhotoPoint[]) => (pts.length ? `M${pts.map((p) => `${p.x} ${p.y}`).join('L')}Z` : '')

/**
 * Her photo with what was measured drawn on it: the clot's outline and its longest
 * width, or the pad's outline (dashed) and the stain. White lines on a dark halo,
 * so they read on any photo, day or night.
 */
export function MeasuredPhoto({ photo, alt, className }: MeasuredPhotoProps) {
  const { width: w, height: h, outlines, widthLine } = photo
  const stroke = Math.max(2, Math.round(Math.max(w, h) / 180))
  const isPad = outlines.length > 1
  return (
    <figure className={cx('relative m-0 overflow-hidden rounded-tile bg-sheet', className)} style={{ aspectRatio: `${w} / ${h}` }}>
      <img src={photo.dataUrl} alt={alt} width={w} height={h} className="block h-full w-full object-cover" />
      <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false" className="pointer-events-none absolute inset-0 h-full w-full" fill="none">
        {outlines.map((o, i) => {
          const dashed = isPad && i === 0
          return (
            <g key={i} strokeLinejoin="round">
              <path d={path(o)} stroke="rgb(26 20 32 / 0.65)" strokeWidth={stroke * 2.4} />
              <path d={path(o)} stroke="#ffffff" strokeWidth={stroke} strokeDasharray={dashed ? `${stroke * 3} ${stroke * 2}` : undefined} />
            </g>
          )
        })}
        {widthLine && (
          <g strokeLinecap="round">
            <line x1={widthLine[0].x} y1={widthLine[0].y} x2={widthLine[1].x} y2={widthLine[1].y} stroke="rgb(26 20 32 / 0.65)" strokeWidth={stroke * 2.4} />
            <line x1={widthLine[0].x} y1={widthLine[0].y} x2={widthLine[1].x} y2={widthLine[1].y} stroke="#f4b88a" strokeWidth={stroke} />
            {widthLine.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={stroke * 1.6} fill="#f4b88a" stroke="rgb(26 20 32 / 0.65)" strokeWidth={stroke * 0.7} />
            ))}
          </g>
        )}
      </svg>
    </figure>
  )
}
