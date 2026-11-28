import { useCallback, useRef, useState } from 'react'
import type { PhotoScan } from '@/scan/scanPhoto'

/** The calm "Measuring" state lasts at least this long, so it never flashes. */
export const MIN_MEASURING_MS = 600

export interface Measuring {
  /** What she sees while it measures: her photo, or the sample. */
  preview?: string
}

/**
 * Measures a photo or a sample. The measuring code loads only here, with a dynamic
 * import, so it stays off every other screen. A later photo, or Back, cancels an
 * earlier one: start() then resolves to null and its result is dropped.
 */
export function useScan() {
  const [measuring, setMeasuring] = useState<Measuring | null>(null)
  const run = useRef(0)

  const cancel = useCallback(() => {
    run.current += 1
    setMeasuring(null)
  }, [])

  const start = useCallback(async (source: Blob | string, preview?: string): Promise<PhotoScan | null> => {
    const id = ++run.current
    setMeasuring({ preview })
    try {
      const [scan] = await Promise.all([
        import('@/scan/scanPhoto').then(({ scanPhoto }) => scanPhoto(source)),
        wait(MIN_MEASURING_MS),
      ])
      return run.current === id ? scan : null
    } catch (err) {
      if (run.current !== id) return null
      throw err
    } finally {
      if (run.current === id) setMeasuring(null)
    }
  }, [])

  return { measuring, start, cancel }
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** A local address for her photo while it is measured; none in browsers (or tests) without one. */
export function previewOf(file: Blob): string | undefined {
  return typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : undefined
}

export function releasePreview(url: string | undefined): void {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url)
}
