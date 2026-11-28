import type { ClotSize } from '@/domain'
import { cx } from './cx'

export interface ClotSizeGlyphProps {
  size: ClotSize
  /** Rendered width and height in px (default 48). */
  pixels?: number
  className?: string
}

/**
 * Draws the clot size so it is shown, not just named: pea < grape < loonie < egg
 * (egg as an ellipse). "none" is a crossed-out circle. Decorative: pair with the word.
 */
export function ClotSizeGlyph({ size, pixels = 48, className }: ClotSizeGlyphProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={pixels}
      height={pixels}
      aria-hidden="true"
      focusable="false"
      data-clot={size}
      className={cx('shrink-0 fill-plum/20 stroke-plum', className)}
      strokeWidth={2}
    >
      {size === 'none' && (
        <>
          <circle cx="24" cy="24" r="12" fill="none" strokeDasharray="4 3" />
          <line x1="14" y1="34" x2="34" y2="14" strokeLinecap="round" />
        </>
      )}
      {size === 'pea' && <circle cx="24" cy="24" r="4" />}
      {size === 'grape' && <circle cx="24" cy="24" r="8.5" />}
      {size === 'loonie' && <circle cx="24" cy="24" r="13.5" />}
      {size === 'egg-or-bigger' && <ellipse cx="24" cy="24" rx="16" ry="21" />}
    </svg>
  )
}
