import { BrowserRouter, Route, Routes } from 'react-router'
import { CircleHome } from '@/circle/CircleHome'
import { MyCircle } from '@/circle/MyCircle'
import { StoreProvider, type DemoStore } from '@/data'
import { AskNurse } from '@/messages'
import { MotherHome } from '@/mother/MotherHome'
import { NurseHome } from '@/nurse/NurseHome'
import { OpenMotherLink } from '@/nurse/OpenMotherLink'
import { Gallery, ThemeProvider } from '@/ui'
import { DemoWall } from './DemoWall'
import { useFollowReset } from './followReset'
import { NotFound } from './NotFound'
import { PresenterHome } from './PresenterHome'

/** Route table. Each feature area renders from its own folder. */
export function AppRoutes() {
  // Keyed by the seed, so a reset starts each view's screens afresh.
  const run = useFollowReset()
  return (
    <Routes>
      <Route path="/" element={<PresenterHome />} />
      <Route path="/mother/circle/*" element={<MyCircle key={run} />} />
      <Route path="/mother/ask" element={<AskNurse key={run} />} />
      <Route path="/mother/*" element={<MotherHome key={run} />} />
      <Route path="/m/:code" element={<OpenMotherLink />} />
      <Route path="/nurse/*" element={<NurseHome key={run} />} />
      <Route path="/circle/*" element={<CircleHome key={run} />} />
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
