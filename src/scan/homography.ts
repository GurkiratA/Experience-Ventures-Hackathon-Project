/** A point in image pixels or card millimetres. */
export interface Point {
  x: number
  y: number
}

/** A 3 x 3 projective map, row-major: [a b c; d e f; g h i]. */
export type Homography = readonly [number, number, number, number, number, number, number, number, number]

/**
 * The homography that maps four source points onto four destination points
 * (direct linear transform with i = 1, solved by Gaussian elimination).
 * Returns null when the points are degenerate (three in a line).
 */
export function solveHomography(src: readonly Point[], dst: readonly Point[]): Homography | null {
  if (src.length !== 4 || dst.length !== 4) throw new Error(`scan.homography: need 4 point pairs, got ${src.length} and ${dst.length}`)
  const a: number[][] = []
  for (let k = 0; k < 4; k++) {
    const { x, y } = src[k]!
    const { x: u, y: v } = dst[k]!
    a.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u])
    a.push([0, 0, 0, x, y, 1, -v * x, -v * y, v])
  }
  const h = solveLinear(a)
  if (!h) return null
  return [h[0]!, h[1]!, h[2]!, h[3]!, h[4]!, h[5]!, h[6]!, h[7]!, 1]
}

/** Solves an n x (n+1) augmented system in place. Null when singular. */
function solveLinear(m: number[][]): number[] | null {
  const n = m.length
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[pivot]![col]!)) pivot = r
    if (Math.abs(m[pivot]![col]!) < 1e-12) return null
    const tmp = m[col]!
    m[col] = m[pivot]!
    m[pivot] = tmp
    const row = m[col]!
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const other = m[r]!
      const f = other[col]! / row[col]!
      if (f === 0) continue
      for (let c = col; c <= n; c++) other[c] = other[c]! - f * row[c]!
    }
  }
  return m.map((row, i) => row[n]! / row[i]!)
}

export function applyHomography(h: Homography, p: Point): Point {
  const w = h[6] * p.x + h[7] * p.y + h[8]
  return { x: (h[0] * p.x + h[1] * p.y + h[2]) / w, y: (h[3] * p.x + h[4] * p.y + h[5]) / w }
}

export function invertHomography(h: Homography): Homography | null {
  const [a, b, c, d, e, f, g, i, j] = h
  const A = e * j - f * i
  const B = -(d * j - f * g)
  const C = d * i - e * g
  const det = a * A + b * B + c * C
  if (Math.abs(det) < 1e-15) return null
  const D = -(b * j - c * i)
  const E = a * j - c * g
  const F = -(a * i - b * g)
  const G = b * f - c * e
  const H = -(a * f - c * d)
  const I = a * e - b * d
  return [A / det, D / det, G / det, B / det, E / det, H / det, C / det, F / det, I / det]
}

/**
 * Local area scale at an image point: how many square millimetres one square pixel
 * covers there. For a projective map this is |det H| / w^3.
 */
export function areaScale(h: Homography, x: number, y: number): number {
  const w = h[6] * x + h[7] * y + h[8]
  return Math.abs(det3(h) / (w * w * w))
}

export function det3(h: Homography): number {
  return h[0] * (h[4] * h[8] - h[5] * h[7]) - h[1] * (h[3] * h[8] - h[5] * h[6]) + h[2] * (h[3] * h[7] - h[4] * h[6])
}

/** The 2 x 2 Jacobian of the map at an image point: [dx/du dx/dv; dy/du dy/dv]. */
export function jacobian(h: Homography, x: number, y: number): [number, number, number, number] {
  const w = h[6] * x + h[7] * y + h[8]
  const X = (h[0] * x + h[1] * y + h[2]) / w
  const Y = (h[3] * x + h[4] * y + h[5]) / w
  return [(h[0] - X * h[6]) / w, (h[1] - X * h[7]) / w, (h[3] - Y * h[6]) / w, (h[4] - Y * h[7]) / w]
}
