import { type RefObject, useLayoutEffect, useRef } from 'react'

/**
 * Glide rows to their new place when the list re-sorts (FLIP), so a mother moving
 * up is easy to follow without anything flashing. Rows carry `data-flip-id`.
 * Positions are measured inside the scroll container, so scrolling never animates.
 * Skipped when the viewer prefers reduced motion or the browser has no Web Animations.
 */
export function useFlip(container: RefObject<HTMLElement | null>) {
  const positions = useRef(new Map<string, number>())

  useLayoutEffect(() => {
    const root = container.current
    if (!root) return
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const rootTop = root.getBoundingClientRect().top - root.scrollTop
    const next = new Map<string, number>()
    for (const node of root.querySelectorAll<HTMLElement>('[data-flip-id]')) {
      const id = node.dataset.flipId
      if (!id) continue
      const top = node.getBoundingClientRect().top - rootTop
      next.set(id, top)
      const before = positions.current.get(id)
      const dy = before === undefined ? 0 : before - top
      if (!reduce && Math.abs(dy) > 1 && typeof node.animate === 'function') {
        node.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], {
          duration: 520,
          easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
        })
      }
    }
    positions.current = next
  })
}
