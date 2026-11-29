import type { ViewId } from './beats'

/**
 * Sizes for the device frames on the stage: one screen in focus, or all three side by side.
 *
 * Each frame is scaled with CSS `zoom` on the iframe, which scales the screen inside cleanly
 * without changing its layout: a phone always lays out at PHONE.width CSS pixels, as on a real
 * phone, and is drawn larger so its text reads from the back of the room.
 */
export const PHONE = {
  /** Layout width: a common phone width the mother's and partner's screens are built for. */
  width: 390,
  /** The shortest layout height the phone screens need without scrolling. */
  minHeight: 760,
  /** Largest scale: past this the phones crowd the nurse's screen. */
  maxZoom: 1.35,
} as const

export const NURSE = {
  /** Layout width below which the nurse's list and detail get cramped. */
  minWidth: 880,
  /** Layout width of the nurse's screen in focus: a laptop's. */
  focusWidth: 1280,
  /** A laptop screen's width over its height (16:10), for the nurse's screen in focus. */
  focusAspect: 1.6,
  minZoom: 0.8,
  maxZoom: 1.6,
} as const

/** Phone bezel thickness and the gap between frames, in wall pixels. */
export const BEZEL = 10
export const GAP = 24

export interface FrameBox {
  /** CSS zoom on the iframe. */
  zoom: number
  /** Layout size of the screen inside, in its own CSS pixels. */
  width: number
  height: number
}

export type StageLayout = Record<ViewId, FrameBox>

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const round = (n: number, step = 0.005) => Math.floor(n / step) * step

function phoneFor(height: number, maxZoom: number = PHONE.maxZoom): FrameBox {
  const inner = height - 2 * BEZEL
  const zoom = round(clamp(inner / PHONE.minHeight, 0.5, maxZoom))
  return { zoom, width: PHONE.width, height: Math.floor(inner / zoom) }
}

/**
 * Lay out the frames in a stage of `width` x `height` wall pixels (the space for the device
 * frames alone, labels already taken off).
 * In focus (`focus` set): that screen alone, as large as the stage allows; a phone takes the full
 * height, the nurse's screen keeps a laptop's proportions. The others keep their side-by-side size.
 * Side by side (`focus` null): the phones take the full height, scaled to fit it; the nurse gets
 * the rest of the width.
 */
export function stageLayout(width: number, height: number, focus: ViewId | null = null): StageLayout {
  const phone = phoneFor(height)
  if (focus) {
    const big = phoneFor(height, 2)
    const laptopWidth = Math.min(width, height * NURSE.focusAspect)
    const nurseZoom = round(clamp(laptopWidth / NURSE.focusWidth, NURSE.minZoom, NURSE.maxZoom))
    const nurse = { zoom: nurseZoom, width: Math.floor(laptopWidth / nurseZoom), height: Math.floor(height / nurseZoom) }
    return { mother: focus === 'mother' ? big : phone, circle: focus === 'circle' ? big : phone, nurse }
  }
  const phoneOuter = PHONE.width * phone.zoom + 2 * BEZEL
  const nurseSpace = Math.max(0, width - 2 * phoneOuter - 2 * GAP)
  const nurseZoom = round(clamp(nurseSpace / NURSE.minWidth, NURSE.minZoom, NURSE.maxZoom))
  const nurse = { zoom: nurseZoom, width: Math.floor(nurseSpace / nurseZoom), height: Math.floor(height / nurseZoom) }
  return { mother: phone, circle: phone, nurse }
}
