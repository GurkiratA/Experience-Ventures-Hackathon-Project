import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { CLOT_OUTLINES_MM, SCAN_MARK } from './cardGeometry'

/**
 * The printed card (card/bleeding-card.html) and cardGeometry.ts must agree: the
 * photo measuring finds the card by its scan marks and compares clots with its
 * outlines. This reads the card's source and fails if either drifts.
 */
const html = readFileSync(resolve(process.cwd(), 'card/bleeding-card.html'), 'utf8')

/** The attributes of the first tag matching `re` (which must capture the tag's attributes). */
function attrs(re: RegExp): Record<string, string> {
  const m = re.exec(html)
  if (!m) throw new Error(`card/bleeding-card.html: no tag matches ${re}`)
  return Object.fromEntries([...m[1]!.matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1]!, a[2]!]))
}

function block(id: string): string {
  const m = new RegExp(`<g id="${id}">([\\s\\S]*?)</g>`).exec(html)
  if (!m) throw new Error(`card/bleeding-card.html: no <g id="${id}">`)
  return m[1]!
}

/** Stroke widths from the card's CSS classes, e.g. .w6 { stroke-width: .6 }. */
function strokeOf(cls: string): number {
  const w = /\bw(\d+)\b/.exec(cls)?.[1]
  if (!w) throw new Error(`card/bleeding-card.html: no stroke class in "${cls}"`)
  const m = new RegExp(`\\.w${w}\\s*\\{\\s*stroke-width:\\s*([\\d.]+)`).exec(html)
  if (!m) throw new Error(`card/bleeding-card.html: no CSS for .w${w}`)
  return Number(m[1])
}

describe('the printed card matches cardGeometry.ts', () => {
  it('draws one scan mark: outer ink, white, centre ink squares, all centred', () => {
    const rects = [...block('scan-mark').matchAll(/<rect ([^>]*)\/>/g)].map((m) =>
      Object.fromEntries([...m[1]!.matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1]!, a[2]!])),
    )
    expect(rects).toHaveLength(3)
    const sizes = [SCAN_MARK.outer, SCAN_MARK.white, SCAN_MARK.centre]
    rects.forEach((r, i) => {
      expect(Number(r.width)).toBe(sizes[i])
      expect(Number(r.height)).toBe(sizes[i])
      expect(Number(r.x)).toBe(-sizes[i]! / 2)
      expect(Number(r.y)).toBe(-sizes[i]! / 2)
    })
    expect(rects.map((r) => r.fill)).toEqual(['var(--ink)', '#fff', 'var(--ink)'])
  })

  it('puts the marks at SCAN_MARK.centres, on both faces', () => {
    const uses = [...block('scan-marks').matchAll(/<use href="#scan-mark" x="([\d.]+)" y="([\d.]+)"\/>/g)]
    expect(uses.map((u) => ({ x: Number(u[1]), y: Number(u[2]) }))).toEqual(SCAN_MARK.centres)
    for (const face of ['face-front', 'face-back']) {
      const sym = new RegExp(`<symbol id="${face}"[\\s\\S]*?</symbol>`).exec(html)?.[0] ?? ''
      expect(sym, face).toContain('<use href="#scan-marks"/>')
    }
  })

  it('draws the clot outlines at their inside sizes (centre line minus half the stroke)', () => {
    const pea = attrs(/<circle id="o-pea" ([^>]*)\/>/)
    const grape = attrs(/<ellipse id="o-grape" ([^>]*)\/>/)
    const loonie = attrs(/<circle id="o-loonie" ([^>]*)\/>/)
    const inside = (r: string, cls: string) => 2 * (Number(r) - strokeOf(cls) / 2)
    expect(inside(pea.r!, pea.class!)).toBeCloseTo(CLOT_OUTLINES_MM.pea.w, 6)
    expect(inside(grape.rx!, grape.class!)).toBeCloseTo(CLOT_OUTLINES_MM.grape.w, 6)
    expect(inside(grape.ry!, grape.class!)).toBeCloseTo(CLOT_OUTLINES_MM.grape.h, 6)
    expect(inside(loonie.r!, loonie.class!)).toBeCloseTo(CLOT_OUTLINES_MM.loonie.w, 6)
  })

  it('draws the egg at its inside size', () => {
    const egg = attrs(/<use id="o-egg" ([^>]*)\/>/)
    const stroke = strokeOf(egg.class!)
    const d = attrs(/<path id="egg" ([^>]*)\/>/).d!
    const nums = [...d.matchAll(/-?\d*\.?\d+/g)].map((m) => Number(m[0]))
    const xs = nums.filter((_, i) => i % 2 === 0)
    const ys = nums.filter((_, i) => i % 2 === 1)
    // The path's points are its centre line (control points sit inside the curve's hull, so the extremes are on-curve points).
    const w = Math.max(...xs) - Math.min(...xs) - stroke
    const h = Math.max(...ys) - Math.min(...ys) - stroke
    expect(w).toBeCloseTo(CLOT_OUTLINES_MM['egg-or-bigger'].w, 1)
    expect(Math.abs(h - CLOT_OUTLINES_MM['egg-or-bigger'].h)).toBeLessThan(0.3)
  })
})
