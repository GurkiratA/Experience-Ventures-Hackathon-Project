import { BEZEL, GAP, NURSE, PHONE, stageLayout } from './stageLayout'

// The frame area of a 1920 x 1080 wall, labels taken off.
const WIDTH = 1872
const HEIGHT = 868

describe('stageLayout side by side', () => {
  const layout = stageLayout(WIDTH, HEIGHT)

  it('draws the phones larger than life at a real phone width and tall enough', () => {
    for (const phone of [layout.mother, layout.circle]) {
      expect(phone.zoom).toBeGreaterThan(1.1)
      expect(phone.width).toBe(PHONE.width)
      expect(phone.height).toBeGreaterThanOrEqual(PHONE.minHeight)
    }
  })

  it('fits both phones and the nurse screen across the wall', () => {
    const phoneOuter = (box: typeof layout.mother) => PHONE.width * box.zoom + 2 * BEZEL
    const total = phoneOuter(layout.mother) + phoneOuter(layout.circle) + layout.nurse.width * layout.nurse.zoom + 2 * GAP
    expect(total).toBeLessThanOrEqual(WIDTH)
  })

  it('gives the nurse a wide enough screen', () => {
    expect(layout.nurse.width).toBeGreaterThanOrEqual(800)
    expect(layout.nurse.zoom).toBeGreaterThanOrEqual(NURSE.minZoom)
  })

  it('keeps every frame within the stage height', () => {
    const phoneOuterHeight = layout.mother.height * layout.mother.zoom + 2 * BEZEL
    expect(phoneOuterHeight).toBeLessThanOrEqual(HEIGHT)
    expect(layout.nurse.height * layout.nurse.zoom).toBeLessThanOrEqual(HEIGHT)
  })
})

describe('stageLayout in focus', () => {
  // The stage under the top bar of a 1920 x 1080 wall.
  const FOCUS_WIDTH = 1888
  const FOCUS_HEIGHT = 940

  it('draws a phone in focus as tall as the stage, at a real phone width', () => {
    for (const view of ['mother', 'circle'] as const) {
      const phone = stageLayout(FOCUS_WIDTH, FOCUS_HEIGHT, view)[view]
      expect(phone.width).toBe(PHONE.width)
      expect(phone.zoom).toBeGreaterThan(stageLayout(WIDTH, HEIGHT)[view].zoom)
      expect(phone.height).toBeGreaterThanOrEqual(PHONE.minHeight)
      expect(phone.height * phone.zoom + 2 * BEZEL).toBeLessThanOrEqual(FOCUS_HEIGHT)
      expect(FOCUS_HEIGHT - (phone.height * phone.zoom + 2 * BEZEL)).toBeLessThan(2)
    }
  })

  it("draws the nurse's screen in focus at a laptop's proportions and layout width", () => {
    const nurse = stageLayout(FOCUS_WIDTH, FOCUS_HEIGHT, 'nurse').nurse
    expect(nurse.zoom).toBeGreaterThan(stageLayout(WIDTH, HEIGHT).nurse.zoom)
    expect(nurse.width).toBeGreaterThanOrEqual(NURSE.focusWidth - 2)
    expect(nurse.width / nurse.height).toBeCloseTo(NURSE.focusAspect, 1)
    expect(nurse.width * nurse.zoom).toBeLessThanOrEqual(FOCUS_WIDTH)
    expect(nurse.height * nurse.zoom).toBeLessThanOrEqual(FOCUS_HEIGHT)
  })

  it("keeps a laptop's proportions on a narrow stage too", () => {
    const nurse = stageLayout(1200, 940, 'nurse').nurse
    expect(nurse.width * nurse.zoom).toBeLessThanOrEqual(1200)
    expect(nurse.zoom).toBeGreaterThanOrEqual(NURSE.minZoom)
  })
})
