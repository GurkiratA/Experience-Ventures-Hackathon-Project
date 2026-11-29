import type { Point } from './homography'

/** An RGBA picture, as ImageData holds it. */
export interface RgbaImage {
  width: number
  height: number
  data: Uint8ClampedArray | Uint8Array
}

/** Luma, 0 to 255, one byte per pixel. */
export function toGray(img: RgbaImage): Uint8Array {
  const { width, height, data } = img
  const out = new Uint8Array(width * height)
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = (data[p]! * 77 + data[p + 1]! * 150 + data[p + 2]! * 29) >> 8
  }
  return out
}

/** RGB averaged over each pixel's 3 x 3 neighbourhood, three floats per pixel. */
export function smoothRgb(img: RgbaImage): Float32Array {
  const { width: w, height: h, data } = img
  const across = new Float32Array(w * h * 3)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const l = Math.max(0, x - 1)
      const r = Math.min(w - 1, x + 1)
      for (let c = 0; c < 3; c++)
        across[(y * w + x) * 3 + c] = (data[(y * w + l) * 4 + c]! + data[(y * w + x) * 4 + c]! + data[(y * w + r) * 4 + c]!) / 3
    }
  const out = new Float32Array(w * h * 3)
  for (let y = 0; y < h; y++) {
    const u = Math.max(0, y - 1)
    const d = Math.min(h - 1, y + 1)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 3; c++)
        out[(y * w + x) * 3 + c] = (across[(u * w + x) * 3 + c]! + across[(y * w + x) * 3 + c]! + across[(d * w + x) * 3 + c]!) / 3
  }
  return out
}

/** Summed-area table with a zero row and column, (w + 1) x (h + 1). */
export function integral(gray: Uint8Array, w: number, h: number): Float64Array {
  const W = w + 1
  const out = new Float64Array(W * (h + 1))
  for (let y = 0; y < h; y++) {
    let row = 0
    for (let x = 0; x < w; x++) {
      row += gray[y * w + x]!
      out[(y + 1) * W + x + 1] = out[y * W + x + 1]! + row
    }
  }
  return out
}

/**
 * Ink mask by local contrast: a pixel is dark when it is below `factor` times the
 * mean of the square window around it. Works under uneven light.
 */
export function adaptiveDark(gray: Uint8Array, sat: Float64Array, w: number, h: number, radius: number, factor: number): Uint8Array {
  const W = w + 1
  const out = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius)
    const y1 = Math.min(h, y + radius + 1)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - radius)
      const x1 = Math.min(w, x + radius + 1)
      const sum = sat[y1 * W + x1]! - sat[y0 * W + x1]! - sat[y1 * W + x0]! + sat[y0 * W + x0]!
      const mean = sum / ((x1 - x0) * (y1 - y0))
      out[y * w + x] = gray[y * w + x]! < mean * factor ? 1 : 0
    }
  }
  return out
}

/**
 * Morphological opening with a square of side 2r + 1: keeps only the parts of a 0/1
 * mask that a whole square fits inside. Clears specks and thin threads; solid areas stay.
 */
export function openMask(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const W = w + 1
  const full = integral(mask, w, h)
  const core = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r) * W
    const y1 = Math.min(h, y + r + 1) * W
    const rows = y1 / W - y0 / W
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue
      const x0 = Math.max(0, x - r)
      const x1 = Math.min(w, x + r + 1)
      if (full[y1 + x1]! - full[y0 + x1]! - full[y1 + x0]! + full[y0 + x0]! === (x1 - x0) * rows) core[y * w + x] = 1
    }
  }
  const grown = integral(core, w, h)
  const out = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r) * W
    const y1 = Math.min(h, y + r + 1) * W
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue
      const x0 = Math.max(0, x - r)
      const x1 = Math.min(w, x + r + 1)
      if (grown[y1 + x1]! - grown[y0 + x1]! - grown[y1 + x0]! + grown[y0 + x0]! > 0) out[y * w + x] = 1
    }
  }
  return out
}

/** Connected regions of a mask. Labels start at 1; 0 is outside the mask. */
export interface Labels {
  labels: Int32Array
  count: number
}

/** Two-pass connected-component labelling with union-find. */
export function labelComponents(mask: Uint8Array, w: number, h: number, eight: boolean, value = 1): Labels {
  const labels = new Int32Array(w * h)
  const parent: number[] = [0]
  const find = (a: number): number => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]!]!
      a = parent[a]!
    }
    return a
  }
  const union = (a: number, b: number) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb)
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (mask[i] !== value) continue
      let l = 0
      const take = (j: number) => {
        const lj = labels[j]!
        if (!lj) return
        if (!l) l = lj
        else if (lj !== l) union(l, lj)
      }
      if (x > 0) take(i - 1)
      if (y > 0) {
        take(i - w)
        if (eight) {
          if (x > 0) take(i - w - 1)
          if (x < w - 1) take(i - w + 1)
        }
      }
      if (!l) {
        l = parent.length
        parent.push(l)
      }
      labels[i] = l
    }
  }
  const compact = new Int32Array(parent.length)
  let count = 0
  for (let l = 1; l < parent.length; l++) {
    const r = find(l)
    if (r === l) compact[l] = ++count
  }
  for (let l = 1; l < parent.length; l++) compact[l] = compact[find(l)]!
  for (let i = 0; i < labels.length; i++) if (labels[i]) labels[i] = compact[labels[i]!]!
  return { labels, count }
}

/** Size, centre, spread and bounds of each labelled region (index = label). */
export interface RegionStats {
  area: Float64Array
  cx: Float64Array
  cy: Float64Array
  /** Second central moments. */
  xx: Float64Array
  yy: Float64Array
  xy: Float64Array
  minX: Int32Array
  maxX: Int32Array
  minY: Int32Array
  maxY: Int32Array
  border: Uint8Array
  /** First pixel in raster order: a pixel on its outer edge, where tracing starts. */
  first: Int32Array
}

export function regionStats({ labels, count }: Labels, w: number, h: number): RegionStats {
  const n = count + 1
  const s: RegionStats = {
    area: new Float64Array(n),
    cx: new Float64Array(n),
    cy: new Float64Array(n),
    xx: new Float64Array(n),
    yy: new Float64Array(n),
    xy: new Float64Array(n),
    minX: new Int32Array(n).fill(w),
    maxX: new Int32Array(n).fill(-1),
    minY: new Int32Array(n).fill(h),
    maxY: new Int32Array(n).fill(-1),
    border: new Uint8Array(n),
    first: new Int32Array(n).fill(-1),
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const l = labels[i]!
      if (!l) continue
      s.area[l]! += 1
      s.cx[l]! += x
      s.cy[l]! += y
      s.xx[l]! += x * x
      s.yy[l]! += y * y
      s.xy[l]! += x * y
      if (x < s.minX[l]!) s.minX[l] = x
      if (x > s.maxX[l]!) s.maxX[l] = x
      if (y < s.minY[l]!) s.minY[l] = y
      if (y > s.maxY[l]!) s.maxY[l] = y
      if (s.first[l] === -1) s.first[l] = i
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) s.border[l] = 1
    }
  }
  for (let l = 1; l < n; l++) {
    const a = s.area[l]!
    if (!a) continue
    const mx = s.cx[l]! / a
    const my = s.cy[l]! / a
    s.cx[l] = mx
    s.cy[l] = my
    s.xx[l] = s.xx[l]! / a - mx * mx
    s.yy[l] = s.yy[l]! / a - my * my
    s.xy[l] = s.xy[l]! / a - mx * my
  }
  return s
}

const DX = [1, 1, 0, -1, -1, -1, 0, 1]
const DY = [0, 1, 1, 1, 0, -1, -1, -1]

/**
 * The outer edge of one region, in order (Moore-neighbour tracing, clockwise on
 * screen). `start` must be the region's first pixel in raster order.
 */
export function traceOuter(inside: (x: number, y: number) => boolean, start: Point, maxSteps = 200_000): Point[] {
  const out: Point[] = [start]
  let cx = start.x
  let cy = start.y
  let back = 4 // the pixel to the west of the first pixel is outside
  let firstMove = -1
  for (let step = 0; step < maxSteps; step++) {
    let moved = -1
    for (let k = 1; k <= 8; k++) {
      const d = (back + k) % 8
      if (inside(cx + DX[d]!, cy + DY[d]!)) {
        moved = d
        break
      }
    }
    if (moved === -1) return out // a single pixel
    if (cx === start.x && cy === start.y) {
      if (firstMove === -1) firstMove = moved
      else if (moved === firstMove) {
        out.pop() // the start was pushed again on arrival
        return out
      }
    }
    cx += DX[moved]!
    cy += DY[moved]!
    out.push({ x: cx, y: cy })
    back = moved % 2 === 0 ? (moved + 6) % 8 : (moved + 5) % 8
  }
  return out
}

/** Douglas-Peucker simplification of a closed outline. */
export function simplifyClosed(points: readonly Point[], tolerance: number): Point[] {
  if (points.length <= 4) return [...points]
  // Split at the point farthest from the first, then simplify both halves as open lines.
  const a = points[0]!
  let far = 0
  let best = -1
  for (let i = 1; i < points.length; i++) {
    const d = (points[i]!.x - a.x) ** 2 + (points[i]!.y - a.y) ** 2
    if (d > best) {
      best = d
      far = i
    }
  }
  const first = simplifyOpen(points.slice(0, far + 1), tolerance)
  const second = simplifyOpen([...points.slice(far), a], tolerance)
  return [...first.slice(0, -1), ...second.slice(0, -1)]
}

function simplifyOpen(points: readonly Point[], tolerance: number): Point[] {
  if (points.length <= 2) return [...points]
  const keep = new Uint8Array(points.length)
  keep[0] = 1
  keep[points.length - 1] = 1
  const stack: [number, number][] = [[0, points.length - 1]]
  while (stack.length) {
    const [s, e] = stack.pop()!
    const p = points[s]!
    const q = points[e]!
    const dx = q.x - p.x
    const dy = q.y - p.y
    const len = Math.hypot(dx, dy) || 1
    let idx = -1
    let max = tolerance
    for (let i = s + 1; i < e; i++) {
      const r = points[i]!
      const d = Math.abs(dy * (r.x - p.x) - dx * (r.y - p.y)) / len
      if (d > max) {
        max = d
        idx = i
      }
    }
    if (idx !== -1) {
      keep[idx] = 1
      stack.push([s, idx], [idx, e])
    }
  }
  return points.filter((_, i) => keep[i])
}

/** Convex hull (monotone chain), counter-clockwise in maths axes. */
export function convexHull(points: readonly Point[]): Point[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  if (pts.length <= 2) return pts
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const lower: Point[] = []
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop()
    lower.push(p)
  }
  const upper: Point[] = []
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop()
    upper.push(p)
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)]
}

/** The two points farthest apart (the longest width), by checking every hull pair. */
export function diameter(points: readonly Point[]): { a: Point; b: Point; length: number } {
  const hull = convexHull(points)
  let a = hull[0] ?? { x: 0, y: 0 }
  let b = a
  let best = 0
  for (let i = 0; i < hull.length; i++) {
    for (let j = i + 1; j < hull.length; j++) {
      const d = (hull[i]!.x - hull[j]!.x) ** 2 + (hull[i]!.y - hull[j]!.y) ** 2
      if (d > best) {
        best = d
        a = hull[i]!
        b = hull[j]!
      }
    }
  }
  return { a, b, length: Math.sqrt(best) }
}

/** Area of a simple polygon (shoelace), always positive. */
export function polygonArea(points: readonly Point[]): number {
  let s = 0
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) s += (points[j]!.x + points[i]!.x) * (points[j]!.y - points[i]!.y)
  return Math.abs(s / 2)
}

/** Whether a point is inside a convex polygon given in either winding. */
export function insideConvex(poly: readonly Point[], x: number, y: number): boolean {
  let sign = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!
    const b = poly[(i + 1) % poly.length]!
    const c = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)
    if (c !== 0) {
      const s = c > 0 ? 1 : -1
      if (sign === 0) sign = s
      else if (s !== sign) return false
    }
  }
  return true
}
