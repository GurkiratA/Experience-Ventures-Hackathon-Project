import type { LucideIcon } from 'lucide-react'
import { Bandage, Droplets, Zap } from 'lucide-react'
import type { ReactElement } from 'react'
import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { useStore } from '@/data'
import type { YesNoNotSure } from '@/domain'
import { YES_NO_NOT_SURE } from '@/domain'
import { AnswerTile, strings, yesNoNotSureIcons } from '@/ui'
import { CheckStep } from './CheckStep'
import { useAppNav } from './flowNav'
import {
  INCISION_STEPS,
  INCISION_STEP_SEGMENT,
  canShowIncisionStep,
  firstOpenIncisionStep,
  incisionAlreadyMet,
  toIncisionAnswers,
  type IncisionDraft,
  type IncisionStep,
} from './incisionFlow'
import { useMother } from './motherContext'
import { motherStrings as t } from './strings'
import { useSessionDraft } from './useSessionDraft'

const BASE = '/mother/incision'

function stepPath(step: IncisionStep): string {
  const seg = INCISION_STEP_SEGMENT[step]
  return seg ? `${BASE}/${seg}` : BASE
}

const STEP: Record<IncisionStep, { question: string; icon: LucideIcon; field?: keyof IncisionDraft }> = {
  red: { question: t.incision.redQuestion, icon: Bandage, field: 'redSwollenOrWarm' },
  leaking: { question: t.incision.leakingQuestion, icon: Droplets, field: 'leakingOrOpening' },
  pain: { question: t.incision.painQuestion, icon: Zap },
}

/** /mother/incision (C-section): three questions, the same pattern as headache; the rule in src/rules/incision.ts decides. */
export function IncisionCheck() {
  const { mother, to } = useMother()
  const store = useStore()
  const nav = useAppNav()
  const [draft, update, clear] = useSessionDraft<IncisionDraft>(`vela.mother.${mother.id}.incision`)
  const [error, setError] = useState<string>()
  const [sending, setSending] = useState(false)
  const met = incisionAlreadyMet(draft)

  function backFrom(step: IncisionStep) {
    const prev = INCISION_STEPS[INCISION_STEPS.indexOf(step) - 1]
    nav.back(prev ? stepPath(prev) : '/mother')
  }

  async function send(painWorse: YesNoNotSure) {
    const answers = toIncisionAnswers(draft, painWorse)
    if (!answers || sending) return
    setSending(true)
    setError(undefined)
    try {
      const report = await store.submitIncisionReport({ motherId: mother.id, answers })
      clear()
      nav.replace(`/mother/result/${report.id}`)
    } catch (err) {
      console.error('mother.incision.send: could not save the incision report', err)
      setError(t.flow.saveFailed('mother.incision.send'))
      setSending(false)
    }
  }

  function screen(step: IncisionStep): ReactElement {
    if (!canShowIncisionStep(step, draft)) return <Navigate to={to(stepPath(firstOpenIncisionStep(draft)))} replace />
    const { question, icon, field } = STEP[step]
    const index = INCISION_STEPS.indexOf(step)
    const next = INCISION_STEPS[index + 1]
    return (
      <CheckStep
        flowTitle={t.incision.title}
        fill
        step={index + 1}
        total={INCISION_STEPS.length}
        question={question}
        icon={icon}
        onBack={() => backFrom(step)}
        met={index > 0 && met}
        error={field ? undefined : error}
      >
        {YES_NO_NOT_SURE.map((a) => (
          <AnswerTile
            key={a}
            label={strings.yesNoNotSure[a]}
            icon={yesNoNotSureIcons[a]}
            selected={field ? draft[field] === a : false}
            disabled={!field && sending}
            onClick={() => {
              if (!field || !next) return void send(a)
              update({ [field]: a })
              nav.forward(stepPath(next))
            }}
          />
        ))}
      </CheckStep>
    )
  }

  return (
    <Routes>
      <Route index element={screen('red')} />
      <Route path={INCISION_STEP_SEGMENT.leaking} element={screen('leaking')} />
      <Route path={INCISION_STEP_SEGMENT.pain} element={screen('pain')} />
      <Route path="*" element={<Navigate to={to(BASE)} replace />} />
    </Routes>
  )
}
