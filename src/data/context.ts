import { createContext } from 'react'
import type { DemoStore } from './store'

export const StoreContext = createContext<DemoStore | null>(null)
