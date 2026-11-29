import { Camera, Check, Pencil, ScanLine } from 'lucide-react'
import type { ReactNode } from 'react'
import type { BleedingPhoto } from '@/domain'
import { ClotOutline, PadPicture } from '@/mother/cardArt'
import { CheckStep } from '@/mother/CheckStep'
import { MeasuredPhoto } from '@/scan/MeasuredPhoto'
import type { ScanSample } from '@/scan/samples'
import type { PhotoScan } from '@/scan/scanPhoto'
import { BY_HAND_FIRST, scanStrings as s } from '../strings'
import { ByHandLink, PhotoButton, PhotoChoice, PhotoThumb, SampleRow } from './controls'
import { HowToPicture } from './HowToPicture'
import './measuring.css'

/** What every photo screen shares with the other check steps: the header, Back, 911 and the count. */
export interface StepFrame {
  flowTitle: string
  step: number
  total: number
  onBack: () => void
  error?: string
}

/** A photo that was measured (or too close to call), and one that could not be. */
export type ReadScan = Exclude<PhotoScan, { status: 'failed' }>
export type FailedScan = Extract<PhotoScan, { status: 'failed' }>

/**
 * The body of a photo screen: the picture takes every pixel the actions leave, so no empty
 * band opens above it, and the actions sit together at the bottom under her thumb.
 */
function PhotoScreen({ picture, children }: { picture: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="relative min-h-32 flex-1">{picture}</div>
      {children && <div className="flex flex-col gap-3">{children}</div>}
    </div>
  )
}

/** How to take the photo, on a soft panel that fills the picture area. */
function HowToPanel() {
  return (
    <div className="absolute inset-0 flex items-center justify-center rounded-tile bg-card p-3">
      <HowToPicture className="max-h-full" />
    </div>
  )
}

/** Step 1: the card beside it, then the camera. */
export function TakePhotoStep({ frame, onFile, onSample }: { frame: StepFrame; onFile: (file: File) => void; onSample: (sample: ScanSample) => void }) {
  return (
    <CheckStep {...frame} question={s.takeQuestion} icon={Camera} fill>
      <PhotoScreen picture={<HowToPanel />}>
        <SampleRow onSample={onSample} />
        <PhotoButton label={s.takePhoto} icon={Camera} onFile={onFile} />
        <ByHandLink />
      </PhotoScreen>
    </CheckStep>
  )
}

/** Her photo while it measures, where the measured photo will appear. */
export function MeasuringStep({ frame, preview }: { frame: StepFrame; preview?: string }) {
  return (
    <CheckStep {...frame} question={s.measuring} icon={ScanLine} fill>
      <PhotoScreen
        picture={
          <figure aria-busy="true" className="absolute inset-0 m-0 overflow-hidden rounded-tile bg-card">
            {preview && <img src={preview} alt={s.yourPhoto} className="block size-full object-contain" />}
            <span aria-hidden="true" className="scan-measuring__sweep" />
          </figure>
        }
      />
    </CheckStep>
  )
}

/** The result in a few words: "Clot: about the size of a loonie", "Pad: soaked". */
function resultWords(scan: ReadScan): string {
  const m = scan.measure
  return m.kind === 'clot' ? s.clotResult(m.size, scan.biggerThanEgg) : s.padResult(m.fill)
}

/** Her photo as large as the picture area allows, whatever its shape, on the same panel as the how-to picture. */
function SizedPhoto({ photo, alt }: { photo: BleedingPhoto; alt: string }) {
  return (
    <div className="absolute inset-0 rounded-tile bg-card p-2">
      <div className="flex size-full items-center justify-center [container-type:size]">
        <div style={{ width: `min(100cqw, 100cqh * ${photo.width} / ${photo.height})` }}>
          <MeasuredPhoto photo={photo} alt={alt} />
        </div>
      </div>
    </div>
  )
}

/** Too close to call: the step on the other side of the edge, in a few words, so she knows why Change is there. */
function closeToWords(scan: ReadScan): string | undefined {
  const m = scan.measure
  if (!m.closeTo) return undefined
  return m.kind === 'clot' ? s.clotCloseTo(m.closeTo) : s.padCloseTo(m.closeTo)
}

/** What the photo measured, drawn on it, to keep or change. Too close to call, it names the step on the other side of the edge. */
export function MeasuredStep({
  frame,
  scan,
  withPhoto,
  onWithPhoto,
  onLooksRight,
  onChange,
}: {
  frame: StepFrame
  scan: ReadScan
  withPhoto: boolean
  onWithPhoto: (withPhoto: boolean) => void
  onLooksRight: () => void
  onChange: () => void
}) {
  const m = scan.measure
  const glyph = m.kind === 'clot' ? <ClotOutline size={m.size} width={52} /> : <PadPicture fill={m.fill} height={44} />
  return (
    <CheckStep {...frame} question={resultWords(scan)} hint={closeToWords(scan)} picture={glyph} fill>
      <PhotoScreen picture={<SizedPhoto photo={scan.photo} alt={s.yourPhoto} />}>
        <PhotoChoice withPhoto={withPhoto} onChange={onWithPhoto} />
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onChange}
            className="inline-flex min-h-[72px] items-center justify-center gap-2 rounded-button border-2 border-line bg-card px-4 text-lead font-semibold text-ink hover:border-muted"
          >
            <Pencil aria-hidden="true" size={20} className="shrink-0" />
            {s.change}
          </button>
          <button
            type="button"
            onClick={onLooksRight}
            className="inline-flex min-h-[72px] flex-1 items-center justify-center gap-3 rounded-button bg-primary px-6 font-heading text-heading text-on-primary shadow-soft transition-[filter] hover:brightness-95"
          >
            <Check aria-hidden="true" size={30} strokeWidth={2.5} className="shrink-0" />
            {s.looksRight}
          </button>
        </div>
      </PhotoScreen>
    </CheckStep>
  )
}

/**
 * The photo could not be measured: say what to change in a few words, then retake or
 * answer by hand. When a retake is unlikely to help, answering by hand is the main button.
 */
export function ScanFailedStep({
  frame,
  scan,
  onFile,
  onSample,
}: {
  frame: StepFrame
  scan: FailedScan
  onFile: (file: File) => void
  onSample: (sample: ScanSample) => void
}) {
  return (
    <CheckStep {...frame} question={s.problem[scan.problem]} picture={<PhotoThumb photo={scan.photo} />} fill>
      <PhotoScreen picture={<HowToPanel />}>
        <SampleRow onSample={onSample} />
        {BY_HAND_FIRST.includes(scan.problem) ? (
          <>
            <ByHandLink label={s.answerByHand} primary />
            <PhotoButton label={s.retake} icon={Camera} onFile={onFile} quiet />
          </>
        ) : (
          <>
            <PhotoButton label={s.retake} icon={Camera} onFile={onFile} />
            <ByHandLink label={s.answerByHand} />
          </>
        )}
      </PhotoScreen>
    </CheckStep>
  )
}
