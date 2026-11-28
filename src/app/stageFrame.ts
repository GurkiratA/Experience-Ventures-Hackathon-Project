import { type StageKey, stageKeyFor } from './stageKeys'

/**
 * Projector-only adjustments for one device frame on `/demo`. The screens inside stay exactly
 * as they are on a real phone or laptop; the stage changes only what would trip a presenter:
 *
 * - Call buttons (`tel:` links) do not open the laptop's dialler. The tap still reaches the
 *   screen's own handler first, so it is recorded and her nurse sees it.
 * - A heading that a screen focuses for screen readers (tabindex="-1") shows no focus box when
 *   the last input was a clicker or keyboard. Buttons, links and fields keep their focus ring.
 * - The presenter's keys work while the frame has focus, after a tap inside it.
 */
export const STAGE_FRAME_STYLE_ID = 'vela-stage-frame'

const STAGE_FRAME_CSS = `:is(h1, h2, h3, h4, h5, h6, [role='heading'])[tabindex='-1']:focus { outline: none; }`

export function prepareStageFrame(frame: HTMLIFrameElement, onKey: (key: StageKey) => void): void {
  const win = frame.contentWindow
  const doc = frame.contentDocument
  // Same origin by construction; anything else is left alone rather than half-prepared.
  if (!win || !doc?.head) return
  if (doc.getElementById(STAGE_FRAME_STYLE_ID)) return

  const style = doc.createElement('style')
  style.id = STAGE_FRAME_STYLE_ID
  style.textContent = STAGE_FRAME_CSS
  doc.head.append(style)

  doc.addEventListener(
    'click',
    (event) => {
      const el = event.target as { closest?: (selector: string) => unknown } | null
      if (typeof el?.closest === 'function' && el.closest('a[href^="tel:"]')) event.preventDefault()
    },
    true,
  )

  win.addEventListener('keydown', (event) => {
    // The screen used this key itself (its handlers run first): leave it there.
    if (event.defaultPrevented) return
    const key = stageKeyFor(event, true)
    if (!key) return
    event.preventDefault()
    onKey(key)
  })
}
