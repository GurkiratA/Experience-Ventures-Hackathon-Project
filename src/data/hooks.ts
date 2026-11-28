import { useContext, useSyncExternalStore } from 'react'
import type { IsoDate } from '@/domain'
import { toIsoDate } from '@/lib/dates'
import { StoreContext } from './context'
import type { DemoStore, Store, StoreSnapshot } from './store'

function useDemoStoreContext(): DemoStore {
  const store = useContext(StoreContext)
  if (!store) throw new Error('data: store hooks need a <StoreProvider> above them')
  return store
}

/** The store, for writes. Screens depend on the Store contract only. */
export function useStore(): Store {
  return useDemoStoreContext()
}

/** Presenter controls (reset, next day, demo scenes). Only the presenter and demo pages use this. */
export function useDemoControls(): Pick<DemoStore, 'reset' | 'advanceDay' | 'loadScene'> {
  const store = useDemoStoreContext()
  return { reset: store.reset, advanceDay: store.advanceDay, loadScene: store.loadScene }
}

/** The current snapshot; re-renders when this or any other tab changes the data. */
export function useSnapshot(): StoreSnapshot {
  const store = useDemoStoreContext()
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}

/**
 * Now, on the demo clock. Re-renders when the data or the clock changes.
 * A fresh Date each render: do not use it as an effect dependency; use useToday() for that.
 */
export function useNow(): Date {
  const store = useDemoStoreContext()
  useSnapshot()
  return store.now()
}

/** Today's local date on the demo clock (a stable string). */
export function useToday(): IsoDate {
  return toIsoDate(useNow())
}
