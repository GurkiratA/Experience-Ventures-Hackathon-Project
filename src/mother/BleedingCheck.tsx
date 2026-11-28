import { Clock, Droplet, HeartPulse } from 'lucide-react'
import type { ReactElement } from 'react'
import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { useStore } from '@/data'
import type { RightNow } from '@/domain'
import { CLOT_SIZES, PAD_FILLS, RIGHT_NOW, TIMES_ON_PAD } from '@/domain'
import { AnswerTile, rightNowIcons, strings } from '@/ui'
import {
  BLEEDING_STEP_SEGMENT,
  bleedingAlreadyMet,
  bleedingSteps,
  canShowBleedingStep,
  choosePath,
  firstOpenBleedingStep,
  nextBleedingStep,
  toBleedingAnswers,
  type BleedingDraft,
  type BleedingStep,
} from './bleedingFlow'
import { ClotOutline, PadPicture, RightNowPicture, TimeClocks } from './cardArt'
import { CheckStep } from './CheckStep'
import { useAppNav } from './flowNav'
import { useMother } from './motherContext'
import { motherStrings as t } from './strings'
import { useSessionDraft } from './useSessionDraft'

const BASE = '/mother/bleeding'

/** The shared "neither" icon, boxed to the card pictures' width so every word lines up. */
function NeitherMark() {
  const Icon = rightNowIcons.neither
  return (
    <span aria-hidden="true" className="flex w-[52px] shrink-0 justify-center">
      <Icon size={28} className="text-ink" />
    </span>
  )
}

function stepPath(step: BleedingStep): string {
  const seg = BLEEDING_STEP_SEGMENT[step]
  return seg ? `${BASE}/${seg}` : BASE
}

/** /mother/bleeding: clot or pad, matched to the printed card, then how she is right now. */
export function BleedingCheck() {
  const { mother, to } = useMother()
  const store = useStore()
  const nav = useAppNav()
  const [draft, update, clear] = useSessionDraft<BleedingDraft>(`vela.mother.${mother.id}.bleeding`)
  const [error, setError] = useState<string>()
  const [sending, setSending] = useState(false)

  const steps = bleedingSteps(draft.path)
  const total = steps.length
  const numberOf = (step: BleedingStep) => steps.indexOf(step) + 1

  function answer(step: BleedingStep, patch: (d: BleedingDraft) => BleedingDraft) {
    const next = patch(draft)
    update(() => next)
    const after = nextBleedingStep(step, next)
    if (after) nav.forward(stepPath(after))
  }

  function backFrom(step: BleedingStep) {
    const prev = steps[steps.indexOf(step) - 1]
    nav.back(prev ? stepPath(prev) : '/mother')
  }

  async function send(rightNow: RightNow) {
    const answers = toBleedingAnswers(draft, rightNow)
    if (!answers || sending) return
    setSending(true)
    setError(undefined)
    try {
      const report = await store.submitBleedingReport({ motherId: mother.id, answers })
      clear()
      nav.replace(`/mother/result/${report.id}`)
    } catch (err) {
      console.error('mother.bleeding.send: could not save the bleeding report', err)
      setError(t.flow.saveFailed('mother.bleeding.send'))
      setSending(false)
    }
  }

  function guard(step: BleedingStep, element: ReactElement) {
    return canShowBleedingStep(step, draft) ? element : <Navigate to={to(stepPath(firstOpenBleedingStep(draft)))} replace />
  }

  const common = { flowTitle: t.bleeding.title, total }

  return (
    <Routes>
      <Route
        index
        element={
          <CheckStep
            {...common}
            step={1}
            question={t.bleeding.whatQuestion}
            hint={t.bleeding.whatHint}
            icon={Droplet}
            onBack={() => backFrom('what')}
          >
            <AnswerTile
              label={t.bleeding.clot}
              glyph={<ClotOutline size="egg-or-bigger" width={72} />}
              selected={draft.path === 'clot'}
              onClick={() => answer('what', (d) => choosePath(d, 'clot'))}
            />
            <AnswerTile
              label={t.bleeding.pad}
              glyph={<PadPicture fill="medium" height={64} className="mx-3" />}
              selected={draft.path === 'pad'}
              onClick={() => answer('what', (d) => choosePath(d, 'pad'))}
            />
          </CheckStep>
        }
      />
      <Route
        path={BLEEDING_STEP_SEGMENT.clot}
        element={guard(
          'clot',
          <CheckStep
            {...common}
            step={numberOf('clot')}
            question={t.bleeding.clotQuestion}
            hint={t.bleeding.clotHint}
            picture={<ClotOutline size="egg-or-bigger" width={44} />}
            onBack={() => backFrom('clot')}
          >
            {CLOT_SIZES.map((size) => (
              <AnswerTile
                key={size}
                label={strings.clotSize[size]}
                glyph={<ClotOutline size={size} />}
                selected={draft.clot === size}
                onClick={() => answer('clot', (d) => ({ ...d, clot: size }))}
              />
            ))}
          </CheckStep>,
        )}
      />
      <Route
        path={BLEEDING_STEP_SEGMENT.pad}
        element={guard(
          'pad',
          <CheckStep
            {...common}
            step={numberOf('pad')}
            question={t.bleeding.padQuestion}
            hint={t.bleeding.padHint}
            picture={<PadPicture fill="medium" height={40} />}
            onBack={() => backFrom('pad')}
          >
            {PAD_FILLS.map((fill) => (
              <AnswerTile
                key={fill}
                label={strings.padFill[fill]}
                glyph={<PadPicture fill={fill} className="mx-3" />}
                selected={draft.padFill === fill}
                onClick={() => answer('pad', (d) => ({ ...d, padFill: fill }))}
              />
            ))}
          </CheckStep>,
        )}
      />
      <Route
        path={BLEEDING_STEP_SEGMENT.time}
        element={guard(
          'time',
          <CheckStep
            {...common}
            step={numberOf('time')}
            question={t.bleeding.timeQuestion}
            hint={t.bleeding.timeHint}
            icon={Clock}
            onBack={() => backFrom('time')}
          >
            {TIMES_ON_PAD.map((time) => (
              <AnswerTile
                key={time}
                label={strings.timeOnPad[time]}
                glyph={<TimeClocks time={time} />}
                selected={draft.timeOnPad === time}
                onClick={() => answer('time', (d) => ({ ...d, timeOnPad: time }))}
              />
            ))}
          </CheckStep>,
        )}
      />
      <Route
        path={BLEEDING_STEP_SEGMENT.now}
        element={guard(
          'now',
          <CheckStep
            {...common}
            step={numberOf('now')}
            question={t.bleeding.nowQuestion}
            hint={t.bleeding.nowHint}
            icon={HeartPulse}
            onBack={() => backFrom('now')}
            met={bleedingAlreadyMet(draft)}
            error={error}
          >
            {RIGHT_NOW.map((now) => (
              <AnswerTile
                key={now}
                label={strings.rightNow[now]}
                glyph={now === 'neither' ? <NeitherMark /> : <RightNowPicture now={now} />}
                disabled={sending}
                onClick={() => void send(now)}
              />
            ))}
          </CheckStep>,
        )}
      />
      <Route path="*" element={<Navigate to={to(BASE)} replace />} />
    </Routes>
  )
}
