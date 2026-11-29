import { SCENE_IDS } from '@/data'
import { BEATS, PARTS, VIEW_IDS, VIEW_ROOTS, beatFor, startPathFor, viewFor } from './beats'

describe('beats', () => {
  it('are seven, numbered 1 to 7 in scene order', () => {
    expect(BEATS.map((b) => b.number)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(BEATS.map((b) => b.scene)).toEqual([...SCENE_IDS])
  })

  it('come in three parts, the mother, her circle and her nurse, that play the scenes in order', () => {
    expect(PARTS.map((p) => p.name)).toEqual(['The mother', 'Her circle', 'Her nurse'])
    expect(PARTS.flatMap((p) => p.scenes)).toEqual([...SCENE_IDS])
    expect(BEATS.map((b) => `${b.part}:${b.scene}`)).toEqual([
      'mother:check-in',
      'mother:bleeding',
      'circle:quiet',
      'circle:low-mood',
      'nurse:nurse',
      'nurse:ask',
      'nurse:setup',
    ])
    expect(BEATS.filter((b) => b.endsPart).map((b) => b.number)).toEqual([2, 4, 7])
  })

  it('never name a diagnosis on screen', () => {
    for (const beat of BEATS) expect(`${beat.label} ${beat.caption}`).not.toMatch(/depress|diagnos|disorder|PPD/i)
  })

  it('have captions of eight words or fewer', () => {
    for (const beat of BEATS) expect(beat.caption.trim().split(/\s+/).length).toBeLessThanOrEqual(8)
  })

  it('make at least one real view active, and only real views', () => {
    for (const beat of BEATS) {
      expect(beat.active.length).toBeGreaterThan(0)
      for (const view of beat.active) expect(VIEW_IDS).toContain(view)
    }
  })

  it('open each view inside that view', () => {
    for (const beat of BEATS) for (const view of VIEW_IDS) expect(viewFor(beat.paths[view])).toBe(view)
  })

  it('beatFor finds a beat by scene and nothing without one', () => {
    expect(beatFor('bleeding')?.number).toBe(2)
    expect(beatFor('low-mood')?.number).toBe(4)
    expect(beatFor(undefined)).toBeUndefined()
  })
})

describe('startPathFor', () => {
  it('is the view root when no beat is loaded', () => {
    for (const view of VIEW_IDS) expect(startPathFor(view, undefined)).toBe(VIEW_ROOTS[view])
  })

  it("is the beat's screen when one is", () => {
    expect(startPathFor('mother', 'bleeding')).toBe('/mother/bleeding')
    expect(startPathFor('nurse', 'setup')).toBe('/nurse/add')
  })
})

describe('viewFor', () => {
  it('finds the view a screen belongs to', () => {
    expect(viewFor('/mother/er')).toBe('mother')
    expect(viewFor('/mother/circle/x')).toBe('mother')
    expect(viewFor('/mother/ask')).toBe('mother')
    expect(viewFor('/nurse/add')).toBe('nurse')
    expect(viewFor('/circle')).toBe('circle')
  })

  it('leaves the presenter pages and look-alike paths alone', () => {
    expect(viewFor('/')).toBeUndefined()
    expect(viewFor('/demo')).toBeUndefined()
    expect(viewFor('/mothers')).toBeUndefined()
  })
})
