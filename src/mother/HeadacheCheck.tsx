import { Eye, Pill, Zap } from 'lucide-react'
import type { ReactElement } from 'react'
import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { useStore } from '@/data'
import type { PainRelief } from '@/domain'
import { PAIN_RELIEF, YES_NO_NOT_SURE } from '@/domain'
import { AnswerTile, painReliefIcons, strings, yesNoNotSureIcons } from '@/ui'
import { CheckStep } from './CheckStep'
import { useAppNav } from './flowNav'
import {
  HEADACHE_STEPS,
  HEADACHE_STEP_SEGMENT,
  canShowHeadacheStep,
  firstOpenHeadacheStep,
  headacheAlreadyMet,
  toHeadacheAnswers,
  type HeadacheDraft,
  type HeadacheStep,
} from './headacheFlow'
import { useMother } from './motherContext'
import { motherStrings as t } from './strings'
import { useSessionDraft } from './useSessionDraft'

const BASE = '/mother/headache'

function stepPath(step: HeadacheStep): string {
  const seg = HEADACHE_STEP_SEGMENT[step]
  return seg ? `${BASE}/${seg}` : BASE
}

/** /mother/headache: three taps, one PCMCH question each; the rule in src/rules/headache.ts decides. */
export function HeadacheCheck() {
  const { mother, to } = useMother()
  const store = useStore()
  const nav = useAppNav()
  const [draft, update, clear] = useSessionDraft<HeadacheDraft>(`vela.mother.${mother.id}.headache`)
  const [error, setError] = useState<string>()
  const [sending, setSending] = useState(false)
  const total = HEADACHE_STEPS.length

  function backFrom(step: HeadacheStep) {
    const prev = HEADACHE_STEPS[HEADACHE_STEPS.indexOf(step) - 1]
    nav.back(prev ? stepPath(prev) : '/mother')
  }

  async function send(painRelief: PainRelief) {
    const answers = toHeadacheAnswers(draft, painRelief)
    if (!answers || sending) return
    setSending(true)
    setError(undefined)
    try {
      const report = await store.submitHeadacheReport({ motherId: mother.id, answers })
      clear()
      nav.replace(`/mother/result/${report.id}`)
    } catch (err) {
      console.error('mother.headache.send: could not save the headache report', err)
      setError(t.flow.saveFailed('mother.headache.send'))
      setSending(false)
    }
  }

  function guard(step: HeadacheStep, element: ReactElement) {
    return canShowHeadacheStep(step, draft) ? element : <Navigate to={to(stepPath(firstOpenHeadacheStep(draft)))} replace />
  }

  const common = { flowTitle: t.headache.title, total }
  const met = headacheAlreadyMet(draft)

  return (
    <Routes>
      <Route
        index
        element={
          <CheckStep {...common} step={1} question={t.headache.worseQuestion} hint={t.headache.worseHint} icon={Zap} onBack={() => backFrom('worse')}>
            {YES_NO_NOT_SURE.map((a) => (
              <AnswerTile
                key={a}
                label={strings.yesNoNotSure[a]}
                icon={yesNoNotSureIcons[a]}
                selected={draft.worseThanUsual === a}
                onClick={() => {
                  update({ worseThanUsual: a })
                  nav.forward(stepPath('vision'))
                }}
              />
            ))}
          </CheckStep>
        }
      />
      <Route
        path={HEADACHE_STEP_SEGMENT.vision}
        element={guard(
          'vision',
          <CheckStep
            {...common}
            step={2}
            question={t.headache.visionQuestion}
            hint={t.headache.visionHint}
            icon={Eye}
            onBack={() => backFrom('vision')}
            met={met}
          >
            {YES_NO_NOT_SURE.map((a) => (
              <AnswerTile
                key={a}
                label={strings.yesNoNotSure[a]}
                icon={yesNoNotSureIcons[a]}
                selected={draft.visionChanged === a}
                onClick={() => {
                  update({ visionChanged: a })
                  nav.forward(stepPath('relief'))
                }}
              />
            ))}
          </CheckStep>,
        )}
      />
      <Route
        path={HEADACHE_STEP_SEGMENT.relief}
        element={guard(
          'relief',
          <CheckStep
            {...common}
            step={3}
            question={t.headache.reliefQuestion}
            hint={t.headache.reliefHint}
            icon={Pill}
            onBack={() => backFrom('relief')}
            met={met}
            error={error}
          >
            {PAIN_RELIEF.map((a) => (
              <AnswerTile
                key={a}
                label={strings.painRelief[a]}
                icon={painReliefIcons[a]}
                disabled={sending}
                onClick={() => void send(a)}
              />
            ))}
          </CheckStep>,
        )}
      />
      <Route path="*" element={<Navigate to={to(BASE)} replace />} />
    </Routes>
  )
}
