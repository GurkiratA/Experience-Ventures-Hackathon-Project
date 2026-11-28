import { Camera, Check, Pencil, ScanLine } from 'lucide-react'
import type { BleedingPhoto } from '@/domain'
import { ClotOutline, PadPicture } from '@/mother/cardArt'
import { CheckStep } from '@/mother/CheckStep'
import { MeasuredPhoto } from '@/scan/MeasuredPhoto'
import type { ScanSample } from '@/scan/samples'
import type { PhotoScan } from '@/scan/scanPhoto'
import { scanStrings as s } from '../strings'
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

/** Tallest the photo is drawn, so the answer buttons stay on screen. */
const PHOTO_MAX_PX = 280

/** Step 1: the card beside it, then the camera. */
export function TakePhotoStep({ frame, onFile, onSample }: { frame: StepFrame; onFile: (file: File) => void; onSample: (sample: ScanSample) => void }) {
  return (
    <CheckStep {...frame} question={s.takeQuestion} icon={Camera}>
      <HowToPicture className="mb-3" />
      <PhotoButton label={s.takePhoto} icon={Camera} onFile={onFile} />
      <ByHandLink />
      <SampleRow onSample={onSample} />
    </CheckStep>
  )
}

/** Her photo while it measures. */
export function MeasuringStep({ frame, preview }: { frame: StepFrame; preview?: string }) {
  return (
    <CheckStep {...frame} question={s.measuring} icon={ScanLine}>
      <figure aria-busy="true" className="relative m-0 aspect-[4/3] w-full overflow-hidden rounded-tile bg-sheet">
        {preview && <img src={preview} alt={s.yourPhoto} className="block size-full object-cover" />}
        <span aria-hidden="true" className="scan-measuring__sweep" />
      </figure>
    </CheckStep>
  )
}

/** The result in a few words: "Clot: about the size of a loonie", "Pad: soaked". */
function resultWords(scan: ReadScan): string {
  const m = scan.measure
  return m.kind === 'clot' ? s.clotResult(m.size, scan.biggerThanEgg) : s.padResult(m.fill)
}

/** Her photo at a size that leaves room for the buttons, whatever its shape. */
function SizedPhoto({ photo, alt }: { photo: BleedingPhoto; alt: string }) {
  const width = Math.round((PHOTO_MAX_PX * photo.width) / photo.height)
  return (
    <div className="mx-auto w-full" style={{ maxWidth: `${width}px` }}>
      <MeasuredPhoto photo={photo} alt={alt} />
    </div>
  )
}

/** What the photo measured, drawn on it, to keep or change. */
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
    <CheckStep {...frame} question={resultWords(scan)} picture={glyph}>
      <SizedPhoto photo={scan.photo} alt={s.yourPhoto} />
      <PhotoChoice withPhoto={withPhoto} onChange={onWithPhoto} />
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onChange}
          className="inline-flex min-h-tap items-center justify-center gap-2 rounded-button border-2 border-line bg-card px-4 text-lead font-semibold text-ink hover:border-muted"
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
    </CheckStep>
  )
}

/** The photo could not be measured: say why in a few words, then retake or answer by hand. */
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
    <CheckStep {...frame} question={s.problem[scan.problem]} picture={<PhotoThumb photo={scan.photo} />}>
      <HowToPicture className="mb-3" />
      <PhotoButton label={s.retake} icon={Camera} onFile={onFile} />
      <ByHandLink label={s.answerByHand} />
      <SampleRow onSample={onSample} />
    </CheckStep>
  )
}
