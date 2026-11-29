import type { LucideIcon } from 'lucide-react'
import { Bandage, Droplet, Siren, Smile, Thermometer, Zap } from 'lucide-react'
import { useState } from 'react'
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router'
import { checkInsFor, nurseById, useSnapshot, useStore, useToday } from '@/data'
import type { DailyCheckInAnswers, ReportKind } from '@/domain'
import { BLEEDING_TRENDS, EMERGENCY_SIGNS, FEELINGS, FEVER_ANSWERS, INCISION_LOOKS, NEW_PAINS } from '@/domain'
import { type CheckInQuestion, dailyCheckInQuestions, singleCheckFor } from '@/rules'
import {
  AnswerTile,
  bleedingTrendIcons,
  emergencySignIcons,
  feelingIcons,
  feverIcons,
  incisionLookIcons,
  newPainIcons,
  strings,
} from '@/ui'
import { clearCheckInDraft, useCheckInDraft } from './checkInDraft'
import {
  CHECK_IN_BASE,
  CHECK_IN_SEGMENT,
  answersFrom,
  awaitingCheck,
  canShowQuestion,
  checkInPath,
  firstOpenQuestion,
  isAnswered,
  previousQuestion,
  reportIdsFrom,
  withAnswer,
} from './checkInFlow'
import { CheckStep } from './CheckStep'
import { IN_APP, useAppNav } from './flowNav'
import { useMother } from './motherContext'
import { ResultView } from './ResultView'
import { motherStrings as t } from './strings'

/** Words, icons and answers for each question. Labels live in src/ui/strings.ts. */
const QUESTIONS: { [Q in CheckInQuestion]: { icon: LucideIcon; options: readonly NonNullable<DailyCheckInAnswers[Q]>[]; label: (a: NonNullable<DailyCheckInAnswers[Q]>) => string; iconFor: (a: NonNullable<DailyCheckInAnswers[Q]>) => LucideIcon } } = {
  feeling: { icon: Smile, options: FEELINGS, label: (a) => strings.feeling[a], iconFor: (a) => feelingIcons[a] },
  bleeding: { icon: Droplet, options: BLEEDING_TRENDS, label: (a) => strings.bleedingTrend[a], iconFor: (a) => bleedingTrendIcons[a] },
  pain: { icon: Zap, options: NEW_PAINS, label: (a) => strings.newPain[a], iconFor: (a) => newPainIcons[a] },
  incision: { icon: Bandage, options: INCISION_LOOKS, label: (a) => strings.incisionLook[a], iconFor: (a) => incisionLookIcons[a] },
  fever: { icon: Thermometer, options: FEVER_ANSWERS, label: (a) => strings.fever[a], iconFor: (a) => feverIcons[a] },
  rightNow: { icon: Siren, options: EMERGENCY_SIGNS, label: (a) => strings.emergencySign[a], iconFor: (a) => emergencySignIcons[a] },
}

const SINGLE_CHECK_PATH: Record<ReportKind, string> = {
  bleeding: '/mother/bleeding',
  headache: '/mother/headache',
  incision: '/mother/incision',
}

/**
 * /mother/checkin: the daily check-in, one question per screen, five or six questions
 * tailored to her birth type. Each tap moves on. An answer that needs measuring goes
 * into that single check and comes back (see Outcome). The last answer saves it and
 * shows one result; the rules in src/rules/dailyCheckIn.ts decide, a nurse follows up.
 */
export function DailyCheckIn() {
  return (
    <Routes>
      <Route path="result/:checkInId" element={<CheckInResult />} />
      <Route path="*" element={<CheckInQuestions />} />
    </Routes>
  )
}

function CheckInQuestions() {
  const { mother, to } = useMother()
  const snapshot = useSnapshot()
  const store = useStore()
  const today = useToday()
  const navigate = useNavigate()
  const appNav = useAppNav()
  const [draft, save] = useCheckInDraft(mother.id, today, snapshot.seededAt)
  const [error, setError] = useState<string>()
  const [sending, setSending] = useState(false)
  const questions = dailyCheckInQuestions(mother.birthType)
  const total = questions.length

  const go = (q: CheckInQuestion) => navigate(to(checkInPath(q)), { replace: true, state: IN_APP })

  async function finish(next: typeof draft) {
    const answers = answersFrom(next)
    if (!answers || sending) return
    setSending(true)
    setError(undefined)
    try {
      const saved = await store.submitCheckIn({ motherId: mother.id, answers, reportIds: reportIdsFrom(next) })
      clearCheckInDraft(mother.id)
      appNav.replace(`${CHECK_IN_BASE}/result/${saved.id}`)
    } catch (err) {
      console.error('mother.checkin.save: could not save the daily check-in', err)
      // A 911 sign never waits on a save: show the 911 screen anyway.
      if (next.rightNow && next.rightNow !== 'none') return appNav.replace('/mother/911')
      setError(t.flow.saveFailed('mother.checkin.save'))
      setSending(false)
    }
  }

  function choose<Q extends CheckInQuestion>(question: Q, value: NonNullable<DailyCheckInAnswers[Q]>) {
    let next = withAnswer(draft, question, value)
    const kind = singleCheckFor(question, next)
    if (kind && !isAnswered(question, next)) {
      next = awaitingCheck(next, kind, store.now().toISOString())
      save(next)
      appNav.forward(SINGLE_CHECK_PATH[kind])
      return
    }
    save(next)
    const after = firstOpenQuestion(mother.birthType, next)
    if (after) go(after)
    else void finish(next)
  }

  function back(question: CheckInQuestion) {
    const prev = previousQuestion(question, mother.birthType)
    if (prev) go(prev)
    else navigate(to('/mother'), { replace: true })
  }

  function screen<Q extends CheckInQuestion>(question: Q) {
    if (!canShowQuestion(question, mother.birthType, draft)) {
      const open = firstOpenQuestion(mother.birthType, draft) ?? questions[0]!
      return <Navigate to={to(checkInPath(open))} replace state={IN_APP} />
    }
    const spec = QUESTIONS[question] as (typeof QUESTIONS)[Q]
    const last = questions.indexOf(question) === total - 1
    // The emergency signs sit two by two, with "None of these" across the bottom, so all five fit on one screen.
    const pair = question === 'rightNow'
    return (
      <CheckStep
        flowTitle={t.checkIn.title}
        fill
        step={questions.indexOf(question) + 1}
        total={total}
        question={t.checkIn[question]}
        icon={spec.icon}
        onBack={() => back(question)}
        error={last ? error : undefined}
        layout={pair ? 'pair' : 'stack'}
      >
        {spec.options.map((a) => (
          <AnswerTile
            key={a}
            label={spec.label(a)}
            icon={spec.iconFor(a)}
            selected={draft[question] === a}
            disabled={last && sending}
            stacked={pair && a !== 'none'}
            className={pair && a === 'none' ? 'col-span-2' : undefined}
            onClick={() => choose(question, a)}
          />
        ))}
      </CheckStep>
    )
  }

  return (
    <Routes>
      {questions.map((q) =>
        CHECK_IN_SEGMENT[q] ? (
          <Route key={q} path={CHECK_IN_SEGMENT[q]} element={screen(q)} />
        ) : (
          <Route key={q} index element={screen(q)} />
        ),
      )}
      <Route path="*" element={<Navigate to={to(CHECK_IN_BASE)} replace state={IN_APP} />} />
    </Routes>
  )
}

/** /mother/checkin/result/:checkInId: the one result screen for the saved check-in. */
function CheckInResult() {
  const { checkInId } = useParams()
  const { mother, to } = useMother()
  const snapshot = useSnapshot()
  const appNav = useAppNav()
  const checkIn = checkInsFor(snapshot, mother.id).find((c) => c.id === checkInId)
  if (!checkIn?.result) return <Navigate to={to('/mother')} replace />
  return (
    <ResultView
      result={checkIn.result}
      of="check-in"
      nurse={nurseById(snapshot, mother.nurseId)}
      call={{ checkInId: checkIn.id, reportId: lastUrgentReport(checkIn.reportIds, snapshot.reports) }}
      onDone={() => appNav.forward('/mother')}
    />
  )
}

/** The single-check report behind an urgent check-in result, so a call tap also shows on that report. */
function lastUrgentReport(ids: readonly string[] | undefined, reports: ReturnType<typeof useSnapshot>['reports']): string | undefined {
  return reports.find((r) => ids?.includes(r.id) && (r.result.outcome === 'contact-care-team' || r.result.outcome === 'call-911'))?.id
}
