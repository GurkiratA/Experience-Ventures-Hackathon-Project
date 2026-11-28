import logoDay from '../../brand/vela-logo.svg'
import logoNight from '../../brand/vela-logo-night.svg'
import mark from '../../brand/vela-mark.svg'
import { cx } from './cx'
import { useTheme } from './useTheme'

export interface LogoProps {
  /**
   * auto: plum wordmark by day, light wordmark at night (for ground and card).
   * on-dark: light wordmark always (for the plum side rail and care-team sheet).
   * mark: the sails mark alone.
   */
  variant?: 'auto' | 'on-dark' | 'mark'
  /** Rendered height in px; width follows the artwork. */
  height?: number
  className?: string
}

/** The Vela logo from brand/. The files there are shared with the printed card; do not edit them. */
export function Logo({ variant = 'auto', height = 32, className }: LogoProps) {
  const { resolved } = useTheme()
  const src = variant === 'mark' ? mark : variant === 'on-dark' || resolved === 'night' ? logoNight : logoDay
  const width = variant === 'mark' ? height : Math.round((height * 296) / 100)
  return <img src={src} alt="Vela" width={width} height={height} className={cx('block shrink-0', className)} />
}
