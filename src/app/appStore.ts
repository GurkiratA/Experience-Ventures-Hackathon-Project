import { withCircleTexts } from '@/circle/withCircleTexts'
import { createLocalStore, type DemoStore, type LocalStoreOptions } from '@/data'

/**
 * The app's store: on-device data, with every circle text sent through the circle area's
 * one sender (src/circle/sender.ts) rather than written by the store.
 *
 * Demo scenes replay on a private in-memory copy built the same way, so a beat's starting
 * state carries the same nudges and texts the presenter would get by playing it live.
 */
export function createAppStore(options: LocalStoreOptions = {}): DemoStore {
  return withCircleTexts(
    createLocalStore({
      ...options,
      writesCircleTexts: false,
      freshStore: () => createAppStore({ storage: null, channel: null, realNow: options.realNow, newId: options.newId }),
    }),
  )
}
