import { House } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { nurseById, useSnapshot, useStore, useToday } from '@/data'
import { Button } from '@/ui'
import { clearCheckInDraft, readCheckInDraft, writeCheckInDraft } from './checkInDraft'
import { answersFrom, checkInPath, reportIdsFrom, takeReport } from './checkInFlow'
import { useAppNav } from './flowNav'
import { MotherFrame } from './MotherFrame'
import { useMother } from './motherContext'
import { ResultView } from './ResultView'
import { motherStrings as t } from './strings'

/**
 * /mother/result/:reportId: what she sees after a single check, from the outcome the
 * store saved (the same one her nurse sees). When the daily check-in sent her into
 * this check, a calm or contact-now result goes straight back to the check-in's next
 * question; a 911 result interrupts everything: the check-in is saved as it stands
 * and the 911 screen shows at once.
 */
export function Outcome() {
  const { reportId } = useParams()
  const { mother } = useMother()
  const snapshot = useSnapshot()
  const store = useStore()
  const today = useToday()
  const nav = useAppNav()
  const report = snapshot.reports.find((r) => r.id === reportId && r.motherId === mother.id)
  const nurse = nurseById(snapshot, mother.nurseId)
  const goHome = () => nav.forward('/mother')

  const [handoff] = useState(() => (report ? takeReport(readCheckInDraft(mother.id, today, snapshot.seededAt), report, mother.birthType) : null))
  const goesBack = handoff !== null && report?.result.outcome !== 'call-911' && handoff.next !== undefined
  const [checkInId, setCheckInId] = useState<string>()
  const started = useRef(false)

  useEffect(() => {
    if (!handoff || started.current) return
    started.current = true
    if (goesBack) {
      writeCheckInDraft(mother.id, handoff.draft)
      nav.replace(checkInPath(handoff.next!))
      return
    }
    // 911 (or nothing left to ask): save the check-in as it stands, with this report folded in.
    const answers = answersFrom(handoff.draft)
    if (!answers) return
    clearCheckInDraft(mother.id)
    store
      .submitCheckIn({ motherId: mother.id, answers, reportIds: reportIdsFrom(handoff.draft) })
      .then((saved) => setCheckInId(saved.id))
      .catch((err: unknown) => console.error('mother.checkin.interrupt: could not save the check-in behind a single-check result', err))
  }, [handoff, goesBack, mother.id, nav, store])

  if (goesBack) return null

  if (!report) {
    return (
      <MotherFrame>
        <main className="flex flex-1 flex-col gap-6 px-4 pt-10 pb-8">
          <h1 className="font-heading text-heading">{t.outcome.notFound}</h1>
          <Button icon={House} fullWidth onClick={goHome} className="mt-auto">
            {t.goHome}
          </Button>
        </main>
      </MotherFrame>
    )
  }

  return <ResultView result={report.result} of="report" nurse={nurse} call={{ reportId: report.id, checkInId }} onDone={goHome} />
}
