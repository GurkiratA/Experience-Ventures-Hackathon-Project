import { CLOT_OUTLINES_MM, PAD_PICTURE_MM } from './cardGeometry'
import { applyHomography, areaScale, invertHomography, solveHomography } from './homography'
import {
  CLOT_STEP_EDGES_MM,
  PAD_SHARE_CUTOFFS,
  biggerThanEgg,
  clotNearEdge,
  clotStepFor,
  clotCloseTo,
  padFillFor,
  padNearEdge,
  padCloseTo,
} from './steps'
import { polygonArea } from './vision'

describe('clot steps from the card sizes', () => {
  it('puts each edge halfway between neighbouring outlines', () => {
    expect(CLOT_STEP_EDGES_MM).toEqual([16.5, 25.25, 41.75])
  })

  it('reads each outline as its own step', () => {
    for (const [step, size] of Object.entries(CLOT_OUTLINES_MM)) expect(clotStepFor(size.long)).toBe(step)
  })

  it('reads anything past the last edge as egg or bigger, and only past 57 mm as bigger than an egg', () => {
    expect(clotStepFor(45)).toBe('egg-or-bigger')
    expect(biggerThanEgg(57)).toBe(false)
    expect(biggerThanEgg(60)).toBe(true)
    expect(clotStepFor(3)).toBe('pea')
  })

  it('is unsure near an edge', () => {
    expect(clotNearEdge(25)).toBe(true)
    expect(clotNearEdge(31)).toBe(false)
    expect(clotNearEdge(41)).toBe(true)
  })

  it('near an edge shows the measured step and names the one across the edge', () => {
    // Edges halfway between outlines: pea|grape 16.5 mm, grape|loonie 25.25 mm, loonie|egg 41.75 mm.
    const near = (mm: number) => [clotStepFor(mm), clotCloseTo(mm)]
    expect(near(16)).toEqual(['pea', 'grape'])
    expect(near(17)).toEqual(['grape', 'pea'])
    expect(near(25)).toEqual(['grape', 'loonie'])
    expect(near(26)).toEqual(['loonie', 'grape'])
    expect(near(41)).toEqual(['loonie', 'egg-or-bigger'])
    expect(near(42)).toEqual(['egg-or-bigger', 'loonie'])
    expect(clotCloseTo(31)).toBeUndefined()
    expect(clotCloseTo(70)).toBeUndefined()
  })
})

/** Area of the card's pad outline, from its path's end points (a fine polygon). */
function padPictureArea(): number {
  const nums = PAD_PICTURE_MM.path.match(/-?\d*\.?\d+/g)!.map(Number)
  const pts = []
  for (let i = 0; i + 1 < nums.length; i += 2) pts.push({ x: nums[i]!, y: nums[i + 1]! })
  return polygonArea(pts)
}

describe('pad pictures from the stained share (team draft)', () => {
  it("files each of the card's own pictures under its own name", () => {
    const pad = padPictureArea()
    const share = (e: { rx: number; ry: number }) => (Math.PI * e.rx * e.ry) / pad
    expect(padFillFor(share(PAD_PICTURE_MM.stains.light))).toBe('light')
    expect(padFillFor(share(PAD_PICTURE_MM.stains.medium))).toBe('medium')
    expect(padFillFor(1)).toBe('soaked')
    expect(share(PAD_PICTURE_MM.stains.light)).toBeLessThan(PAD_SHARE_CUTOFFS.medium)
  })

  it('is unsure near a cut-off', () => {
    expect(padNearEdge(0.22)).toBe(true)
    expect(padNearEdge(0.4)).toBe(false)
    expect(padNearEdge(0.9)).toBe(false)
  })

  it('near a cut-off shows the measured picture and names the one across the cut-off', () => {
    const near = (share: number) => [padFillFor(share), padCloseTo(share)]
    // The presenter's real carpet photo measured about 16%: light, close to medium.
    expect(near(0.16)).toEqual(['light', 'medium'])
    expect(near(0.22)).toEqual(['medium', 'light'])
    expect(near(0.6)).toEqual(['medium', 'soaked'])
    expect(near(0.7)).toEqual(['soaked', 'medium'])
    expect(padCloseTo(0.05)).toBeUndefined()
    expect(padCloseTo(0.4)).toBeUndefined()
  })
})

describe('homography', () => {
  const src = [
    { x: 10, y: 20 },
    { x: 400, y: 40 },
    { x: 380, y: 300 },
    { x: 30, y: 260 },
  ]
  const dst = [
    { x: 0, y: 0 },
    { x: 148, y: 0 },
    { x: 148, y: 105 },
    { x: 0, y: 105 },
  ]

  it('maps four points exactly and inverts', () => {
    const h = solveHomography(src, dst)!
    const inv = invertHomography(h)!
    src.forEach((p, i) => {
      const q = applyHomography(h, p)
      expect(q.x).toBeCloseTo(dst[i]!.x, 6)
      expect(q.y).toBeCloseTo(dst[i]!.y, 6)
      const back = applyHomography(inv, q)
      expect(back.x).toBeCloseTo(p.x, 6)
    })
  })

  it('gives the local area scale', () => {
    const h = solveHomography(dst, dst.map((p) => ({ x: p.x * 2, y: p.y * 3 })))!
    expect(areaScale(h, 50, 50)).toBeCloseTo(6, 6)
  })

  it('refuses three points in a line', () => {
    expect(solveHomography([src[0]!, src[0]!, src[0]!, src[1]!], dst)).toBeNull()
  })
})
