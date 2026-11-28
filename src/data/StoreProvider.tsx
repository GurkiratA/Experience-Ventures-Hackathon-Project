import type { ReactNode } from 'react'
import { StoreContext } from './context'
import type { DemoStore } from './store'

export function StoreProvider({ store, children }: { store: DemoStore; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}
