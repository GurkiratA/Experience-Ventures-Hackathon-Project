import { Clock, Droplet, HeartPulse } from 'lucide-react'
import type { ReactElement } from 'react'
import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { useStore } from '@/data'
import type { RightNow } from '@/domain'
import { CLOT_SIZES, PAD_FILLS, RIGHT_NOW, TIMES_ON_PAD } from '@/domain'
import { PhotoThumb } from '@/scan/phone/controls'
import { MeasuredStep, MeasuringStep, ScanFailedStep, TakePhotoStep, type StepFrame } from '@/scan/phone/screens'
import { previewOf, releasePreview, useScan } from '@/scan/phone/useScan'
import type { ScanSample } from '@/scan/samples'
import { scanStrings } from '@/scan/strings'
import { AnswerTile, rightNowIcons, strings } from '@/ui'
import {
  BLEEDING_STEP_SEGMENT,
  bleedingAlreadyMet,
  bleedingSteps,
  canShowBleedingStep,
  choosePath,
  confirmMeasured,
  countedAs,
  firstOpenBleedingStep,
  measuredAnswer,
  nextBleedingStep,
  previousBleedingStep,
  stepAfterScan,
  toBleedingAnswers,
  toBleedingMeasurement,
  withScan,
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
    <span aria-hidden="true" className="flex w-[88px] shrink-0 justify-center">
      <Icon size={48} className="text-ink" />
    </span>
  )
}

function stepPath(step: BleedingStep): string {
  const seg = BLEEDING_STEP_SEGMENT[step]
  return seg ? `${BASE}/${seg}` : BASE
}

/**
 * /mother/bleeding: a photo of the clot or pad beside the printed card, measured on
 * the phone, then only what a photo cannot answer. "No card?" answers by hand,
 * matching it to the card as before. Then how she is right now, which sends.
 */
export function BleedingCheck() {
  const { mother, to } = useMother()
  const store = useStore()
  const nav = useAppNav()
  const [draft, update, clear] = useSessionDraft<BleedingDraft>(`vela.mother.${mother.id}.bleeding`)
  const [error, setError] = useState<string>()
  const [sending, setSending] = useState(false)
  const scanner = useScan()

  const steps = bleedingSteps(draft)
  const total = steps.length
  const numberOf = (step: BleedingStep) => steps.indexOf(countedAs(step, draft)) + 1
  const photoMode = draft.mode !== 'hand'
  const scan = photoMode ? draft.scan : undefined

  function answer(step: BleedingStep, patch: (d: BleedingDraft) => BleedingDraft) {
    const next = patch(draft)
    update(() => next)
    const after = nextBleedingStep(step, next)
    if (after) nav.forward(stepPath(after))
  }

  function backFrom(step: BleedingStep) {
    const prev = previousBleedingStep(step, draft)
    nav.back(prev ? stepPath(prev) : '/mother')
  }

  /** Measure her photo or a sample, then open what it measured. A retake replaces the screen it was taken from. */
  async function measure(source: Blob | string, preview: string | undefined, retake: boolean) {
    setError(undefined)
    try {
      const result = await scanner.start(source, preview)
      if (!result) return
      update(() => withScan(result))
      const target = stepPath(stepAfterScan(result))
      if (retake) nav.replace(target)
      else nav.forward(target)
    } catch (err) {
      console.error('mother.bleeding.scan: could not measure the photo', err)
      setError(scanStrings.openFailed('mother.bleeding.scan'))
    } finally {
      releasePreview(preview)
    }
  }

  const fromFile = (retake: boolean) => (file: File) => void measure(file, previewOf(file), retake)
  const fromSample = (retake: boolean) => (sample: ScanSample) => void measure(sample.src, sample.src, retake)

  async function send(rightNow: RightNow) {
    const answers = toBleedingAnswers(draft, rightNow)
    const measurement = toBleedingMeasurement(draft)
    if (!answers || !measurement || sending) return
    setSending(true)
    setError(undefined)
    try {
      const report = await store.submitBleedingReport({ motherId: mother.id, answers, measurement })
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
  const frame = (step: BleedingStep): StepFrame => ({ ...common, step: numberOf(step), onBack: () => backFrom(step), error })

  if (scanner.measuring) {
    return <MeasuringStep frame={{ ...frame('measured'), onBack: scanner.cancel, error: undefined }} preview={scanner.measuring.preview} />
  }

  /** On the photo path the tiles show her photo beside the question; by hand, the card's picture. */
  const tilePicture = (byHand: ReactElement) => (scan ? <PhotoThumb photo={scan.photo} /> : byHand)
  /** The tile shown as chosen: her answer, or on "Change" the value the photo measured. */
  const chosen = <T,>(value: T | undefined): T | undefined =>
    value ?? (scan?.status === 'measured' ? (measuredAnswer(scan) as T) : undefined)

  function measuredScreen() {
    if (!scan) return <Navigate to={to(BASE)} replace />
    if (scan.status === 'failed') return <ScanFailedStep frame={frame('measured')} scan={scan} onFile={fromFile(true)} onSample={fromSample(true)} />
    if (scan.status === 'unsure') return <Navigate to={to(stepPath(scan.measure.kind))} replace />
    return (
      <MeasuredStep
        frame={frame('measured')}
        scan={scan}
        withPhoto={draft.sendPhoto === true}
        onWithPhoto={(sendPhoto) => update((d) => ({ ...d, sendPhoto }))}
        onLooksRight={() => answer('measured', confirmMeasured)}
        onChange={() => nav.forward(stepPath(scan.measure.kind))}
      />
    )
  }

  return (
    <Routes>
      <Route index element={<TakePhotoStep frame={frame('photo')} onFile={fromFile(false)} onSample={fromSample(false)} />} />
      <Route path={BLEEDING_STEP_SEGMENT.measured} element={guard('measured', measuredScreen())} />
      <Route
        path={BLEEDING_STEP_SEGMENT.what}
        element={
          <CheckStep
            {...common}
            fill
            // The by-hand start: counted on the by-hand path even before she picks a tile.
            step={1}
            total={bleedingSteps(photoMode ? { mode: 'hand' } : draft).length}
            question={t.bleeding.whatQuestion}
            hint={t.bleeding.whatHint}
            icon={Droplet}
            onBack={() => backFrom('what')}
          >
            <AnswerTile
              label={t.bleeding.clot}
              glyph={<ClotOutline size="egg-or-bigger" width={72} />}
              selected={!photoMode && draft.path === 'clot'}
              onClick={() => answer('what', (d) => choosePath(d, 'clot'))}
            />
            <AnswerTile
              label={t.bleeding.pad}
              glyph={<PadPicture fill="medium" height={64} className="mx-3" />}
              selected={!photoMode && draft.path === 'pad'}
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
            fill
            step={numberOf('clot')}
            question={t.bleeding.clotQuestion}
            hint={t.bleeding.clotHint}
            picture={tilePicture(<ClotOutline size="egg-or-bigger" width={44} />)}
            onBack={() => backFrom('clot')}
          >
            {CLOT_SIZES.map((size) => (
              <AnswerTile
                key={size}
                label={strings.clotSize[size]}
                glyph={<ClotOutline size={size} width={60} />}
                compact
                selected={chosen(draft.clot) === size}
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
            fill
            step={numberOf('pad')}
            question={t.bleeding.padQuestion}
            hint={t.bleeding.padHint}
            picture={tilePicture(<PadPicture fill="medium" height={40} />)}
            onBack={() => backFrom('pad')}
          >
            {PAD_FILLS.map((fill) => (
              <AnswerTile
                key={fill}
                label={strings.padFill[fill]}
                glyph={<PadPicture fill={fill} className="mx-3" />}
                selected={chosen(draft.padFill) === fill}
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
            fill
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
            fill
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
                glyph={now === 'neither' ? <NeitherMark /> : <RightNowPicture now={now} width={88} />}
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
