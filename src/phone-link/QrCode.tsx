import { useMemo } from 'react'
import { encode } from 'uqr'

/**
 * A QR code. Dark modules on a light ground in both themes: phone cameras read
 * inverted codes unreliably, so it keeps day colours at night on purpose.
 */
export function QrCode({ text, label, size: px = 240 }: { text: string; label: string; size?: number }) {
  const { data, size } = useMemo(() => encode(text, { ecc: 'M', border: 2 }), [text])
  const path = useMemo(() => {
    let d = ''
    data.forEach((row, y) => row.forEach((on, x) => (d += on ? `M${x} ${y}h1v1h-1z` : '')))
    return d
  }, [data])
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} width={px} height={px} shapeRendering="crispEdges" className="rounded-tile">
      <rect width={size} height={size} fill="#ffffff" />
      <path d={path} fill="#3b2340" />
    </svg>
  )
}
