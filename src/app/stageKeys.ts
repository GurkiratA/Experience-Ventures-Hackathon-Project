/** What a presenter's key press asks the projector wall to do. */
export type StageKey =
  | { kind: 'next' }
  | { kind: 'previous' }
  | { kind: 'beat'; number: number }
  | { kind: 'enlarge' }
  | { kind: 'shrink' }
  | { kind: 'reset' }

/** Typing here, or arrows that move a choice here, belong to the screen, not the presenter. */
const OWNS_KEYS =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="radiogroup"], [role="radio"], [role="listbox"], [role="slider"], [role="tablist"], [role="menu"], [role="spinbutton"]'

const TEXT_TYPES = ['', 'text', 'search', 'tel', 'email', 'url']

/**
 * An empty text box: the arrows and clicker keys have nothing to move there, so they go to the
 * presenter. Otherwise → after sending a message (the box keeps focus, now empty) would be lost.
 */
function emptyTextBox(target: EventTarget | null): boolean {
  const el = target as { tagName?: string; type?: string; value?: unknown } | null
  if (typeof el?.value !== 'string' || el.value !== '') return false
  if (el.tagName === 'TEXTAREA') return true
  return el.tagName === 'INPUT' && TEXT_TYPES.includes(el.type ?? '')
}

const MOVES = ['PageDown', 'PageUp', 'ArrowRight', 'ArrowLeft']

function ownsKeys(target: EventTarget | null): boolean {
  // Elements in a frame come from another window, so test for the method, not `instanceof Element`.
  const el = target as { closest?: (selector: string) => unknown } | null
  return typeof el?.closest === 'function' && el.closest(OWNS_KEYS) !== null
}

/**
 * The presenter's keys. A clicker sends Page Down and Page Up; a keyboard can use the arrows,
 * 1 to 7, F to enlarge the beat's view, Escape to go back to all three, R (twice) to reset.
 * `inFrame`: the press came from inside a device frame, where Escape stays with the screen
 * (it closes sheets there).
 */
export function stageKeyFor(
  event: Pick<KeyboardEvent, 'key' | 'target' | 'altKey' | 'ctrlKey' | 'metaKey' | 'repeat'>,
  inFrame = false,
): StageKey | null {
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return null
  if (ownsKeys(event.target) && !(MOVES.includes(event.key) && emptyTextBox(event.target))) return null
  switch (event.key) {
    case 'PageDown':
    case 'ArrowRight':
      return { kind: 'next' }
    case 'PageUp':
    case 'ArrowLeft':
      return { kind: 'previous' }
    case 'f':
    case 'F':
      return { kind: 'enlarge' }
    case 'Escape':
      return inFrame ? null : { kind: 'shrink' }
    case 'r':
    case 'R':
      return { kind: 'reset' }
    default:
      return /^[1-9]$/.test(event.key) ? { kind: 'beat', number: Number(event.key) } : null
  }
}
