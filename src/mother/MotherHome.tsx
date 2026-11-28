import { House } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Route, Routes, useLocation, useSearchParams } from 'react-router'
import { usePageTitle } from '@/app/usePageTitle'
import { DEMO_LEAD_MOTHER_ID, motherById, useSnapshot } from '@/data'
import { Button } from '@/ui'
import { BleedingCheck } from './BleedingCheck'
import { DailyCheckIn } from './DailyCheckIn'
import { Emergency911 } from './Emergency911'
import { useAppNav } from './flowNav'
import { HeadacheCheck } from './HeadacheCheck'
import { Home } from './Home'
import { IncisionCheck } from './IncisionCheck'
import { MotherContext, motherLink, type MotherContextValue } from './motherContext'
import { MotherFrame } from './MotherFrame'
import { Outcome } from './Outcome'
import { RecentBirth } from './RecentBirth'
import { Splash } from './Splash'
import { markAppOpened, shouldPlaySplash } from './splashGate'
import { motherStrings as t } from './strings'

/**
 * The mother's app, under /mother. `?mother=<id>` opens it for another mother.
 * /mother/circle belongs to the circle feature area and is routed in src/app.
 */
export function MotherHome() {
  usePageTitle(t.pageTitle)
  const [params] = useSearchParams()
  const location = useLocation()
  const motherParam = params.get('mother')
  const motherId = motherParam ?? DEMO_LEAD_MOTHER_ID
  const snapshot = useSnapshot()
  const mother = motherById(snapshot, motherId)
  const [splash, setSplash] = useState(() => shouldPlaySplash(location.pathname))
  const endSplash = useCallback(() => setSplash(false), [])

  useEffect(() => {
    markAppOpened()
  }, [])

  const value = useMemo<MotherContextValue | null>(
    () => (mother ? { mother, to: (path: string) => motherLink(path, motherParam) } : null),
    [mother, motherParam],
  )

  if (!value) {
    return (
      <MotherFrame>
        <p className="p-6 text-body text-ink">{t.notFound}</p>
      </MotherFrame>
    )
  }

  return (
    <MotherContext.Provider value={value}>
      <Routes>
        <Route index element={<Home />} />
        <Route path="checkin/*" element={<DailyCheckIn />} />
        <Route path="bleeding/*" element={<BleedingCheck />} />
        <Route path="headache/*" element={<HeadacheCheck />} />
        <Route path="incision/*" element={<IncisionCheck />} />
        <Route path="911" element={<Emergency911 />} />
        <Route path="result/:reportId" element={<Outcome />} />
        <Route path="er" element={<RecentBirth />} />
        <Route path="*" element={<MotherNotFound />} />
      </Routes>
      {splash && <Splash onDone={endSplash} />}
    </MotherContext.Provider>
  )
}

function MotherNotFound() {
  const nav = useAppNav()
  return (
    <MotherFrame>
      <main className="flex flex-1 flex-col gap-6 px-4 pt-10 pb-8">
        <h1 className="font-heading text-heading">{t.pageNotFound}</h1>
        <Button icon={House} fullWidth onClick={() => nav.forward('/mother')} className="mt-auto">
          {t.goHome}
        </Button>
      </main>
    </MotherFrame>
  )
}
