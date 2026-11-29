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

describe('stageLayout enlarged', () => {
  it("draws the nurse's screen larger on its own", () => {
    expect(stageLayout(WIDTH, HEIGHT, 'nurse').nurse.zoom).toBeGreaterThan(stageLayout(WIDTH, HEIGHT).nurse.zoom)
  })

  it("draws the mother's phone larger on its own when the stage is taller", () => {
    const tall = HEIGHT + 84
    expect(stageLayout(WIDTH, tall, 'mother').mother.zoom).toBeGreaterThan(stageLayout(WIDTH, HEIGHT).mother.zoom)
  })
})
