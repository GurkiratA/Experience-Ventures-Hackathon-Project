import { useEffect, useRef, useState } from 'react'
import { cx } from '@/ui'
import { SPLASH_TIMING } from './splashGate'
import './splash.css'

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * The opening screen, built from the logo's own shapes in SVG and CSS. A tap or a
 * key skips it. It is decorative: hidden from screen readers, and home is already
 * rendered underneath.
 */
export function Splash({ onDone }: { onDone: () => void }) {
  const [reduced] = useState(prefersReducedMotion)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const total = reduced ? SPLASH_TIMING.reducedHold + SPLASH_TIMING.reducedFade : SPLASH_TIMING.full
    const done = window.setTimeout(onDone, total)
    // Reduced motion: a plain fade, run with the Web Animations API so the global
    // reduced-motion CSS rule (which zeroes CSS animation time) leaves it alone.
    const fade = window.setTimeout(() => {
      const el = ref.current
      if (reduced && el && typeof el.animate === 'function') {
        el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SPLASH_TIMING.reducedFade, fill: 'forwards', easing: 'ease-out' })
      }
    }, SPLASH_TIMING.reducedHold)
    const onKey = () => onDone()
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(done)
      window.clearTimeout(fade)
      window.removeEventListener('keydown', onKey)
    }
  }, [onDone, reduced])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-testid="vela-splash"
      data-motion={reduced ? 'reduced' : 'full'}
      className={cx('vela-splash', reduced && 'vela-splash--still')}
      onPointerDown={onDone}
    >
      <div className="vela-splash__scene">
        {!reduced && (
          <svg className="vela-splash__sea" viewBox="0 0 100 100" focusable="false">
            <path className="vela-splash__water" d="M10 97 Q 20 93 30 97 T 50 97 T 70 97 T 90 97" />
          </svg>
        )}
        <svg className="vela-splash__boat" viewBox="0 0 100 100" focusable="false">
          <path className="vela-splash__sail-front" d="M54 15C54 15 79 41 77 65L54 65Z" />
          <path className="vela-splash__sail-back" d="M47 27C47 27 29 45 27 65L47 65Z" />
          <path className="vela-splash__hull" d="M21 71H79C76 84 65 91 50 91C35 91 24 84 21 71Z" />
        </svg>
      </div>
      <svg className="vela-splash__wave" viewBox="0 0 1000 1250" preserveAspectRatio="none" focusable="false">
        <path d="M0 45 Q 62.5 0 125 45 T 250 45 T 375 45 T 500 45 T 625 45 T 750 45 T 875 45 T 1000 45 V1250 H0 Z" />
      </svg>
    </div>
  )
}
