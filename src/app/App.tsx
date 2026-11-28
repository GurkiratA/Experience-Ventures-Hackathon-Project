import { BrowserRouter, Route, Routes } from 'react-router'
import { CircleHome } from '@/circle/CircleHome'
import { MyCircle } from '@/circle/MyCircle'
import { StoreProvider, type DemoStore } from '@/data'
import { MotherHome } from '@/mother/MotherHome'
import { NurseHome } from '@/nurse/NurseHome'
import { Gallery, ThemeProvider } from '@/ui'
import { DemoWall } from './DemoWall'
import { NotFound } from './NotFound'
import { PresenterHome } from './PresenterHome'

/** Route table. Each feature area renders from its own folder. */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PresenterHome />} />
      <Route path="/mother/circle/*" element={<MyCircle />} />
      <Route path="/mother/*" element={<MotherHome />} />
      <Route path="/nurse/*" element={<NurseHome />} />
      <Route path="/circle/*" element={<CircleHome />} />
      <Route path="/demo" element={<DemoWall />} />
      <Route path="/gallery" element={<Gallery />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export function App({ store }: { store: DemoStore }) {
  return (
    <ThemeProvider>
      <StoreProvider store={store}>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </StoreProvider>
    </ThemeProvider>
  )
}
