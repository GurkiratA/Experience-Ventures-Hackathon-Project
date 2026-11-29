import type { LucideIcon } from 'lucide-react'
import { CircleCheck, Hand, Image, ImageOff } from 'lucide-react'
import type { ChangeEvent } from 'react'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import type { BleedingPhoto } from '@/domain'
import { IN_APP } from '@/mother/flowNav'
import { useMother } from '@/mother/motherContext'
import { OnThePhone } from '@/phone-link/OnThePhone'
import { useOnThePhone } from '@/phone-link/presence'
import { SCAN_SAMPLES, type ScanSample } from '@/scan/samples'
import { cx } from '@/ui'
import { scanStrings as s } from '../strings'

const focusWithin = 'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-focus'

/**
 * The camera button: a plain file input behind a big label. No `capture`, so her
 * camera and her photo library both work. The input stays in the tab order and
 * its focus ring shows on the label.
 */
export function PhotoButton({
  label,
  icon: Icon,
  onFile,
  quiet = false,
}: {
  label: string
  icon: LucideIcon
  onFile: (file: File) => void
  /** Second choice on the screen: outlined, not filled. */
  quiet?: boolean
}) {
  function picked(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) onFile(file)
  }
  return (
    <label
      className={cx(
        'flex min-h-[72px] w-full cursor-pointer items-center justify-center gap-3 rounded-button px-6',
        quiet
          ? 'border-2 border-line bg-card text-lead font-semibold text-ink hover:border-muted'
          : 'bg-primary font-heading text-heading text-on-primary shadow-soft transition-[filter] hover:brightness-95',
        focusWithin,
      )}
    >
      <input type="file" accept="image/*" onChange={picked} className="sr-only" />
      <Icon aria-hidden="true" size={30} className="shrink-0" />
      {label}
    </label>
  )
}

/** The way out to the by-hand tiles: a quiet link, or the main button when a photo cannot help. */
export function ByHandLink({ label = s.byHand, primary = false }: { label?: string; primary?: boolean }) {
  const { to } = useMother()
  return (
    <Link
      to={to('/mother/bleeding/hand')}
      state={IN_APP}
      className={
        primary
          ? 'flex min-h-[72px] w-full items-center justify-center gap-3 rounded-button bg-primary px-6 font-heading text-heading text-on-primary shadow-soft transition-[filter] hover:brightness-95'
          : 'inline-flex min-h-tap items-center justify-center gap-2 self-center rounded-button px-4 text-lead font-semibold text-ink underline underline-offset-4'
      }
    >
      <Hand aria-hidden="true" size={primary ? 30 : 22} className="shrink-0" />
      {label}
    </Link>
  )
}

/**
 * Bundled sample photos for the projector laptop, which has no camera. Shown only
 * on a fine pointer that can hover, so phones never see them. A sample goes
 * through the same measuring as her photo. While a phone joined to the demo takes the
 * photo in the bleeding beat, "On the phone" stands in their place.
 */
export function SampleRow({ onSample }: { onSample: (sample: ScanSample) => void }) {
  // A real phone is taking the photo (`npm run phone` or the copy online): say so instead, samples one click away.
  const [useSample, setUseSample] = useState(false)
  if (useOnThePhone() && !useSample) return <OnThePhone onUseSample={() => setUseSample(true)} />
  return (
    <div role="group" aria-label={s.samples} className="hidden justify-center gap-3 [@media(hover:hover)_and_(pointer:fine)]:flex">
      {SCAN_SAMPLES.map((sample) => (
        <button
          key={sample.id}
          type="button"
          onClick={() => onSample(sample)}
          className="size-16 overflow-hidden rounded-button border-2 border-line bg-card hover:border-muted"
        >
          <img src={sample.thumb} alt={sample.label} width={64} height={64} className="block size-full object-cover" />
        </button>
      ))}
    </div>
  )
}

const THUMB_PX = 64

/**
 * Her photo, small and round, beside the question: the picture she is answering
 * about. Zoomed onto the clot or pad that was measured, so it is not lost in a
 * thumbnail of the whole table; the whole photo when nothing was measured.
 */
export function PhotoThumb({ photo }: { photo: BleedingPhoto }) {
  const pts = photo.outlines.flat()
  let side = Math.min(photo.width, photo.height)
  let cx = photo.width / 2
  let cy = photo.height / 2
  if (pts.length) {
    const xs = pts.map((p) => p.x)
    const ys = pts.map((p) => p.y)
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    side = Math.min(side, Math.max(x1 - x0, y1 - y0) * 1.5)
    cx = (x0 + x1) / 2
    cy = (y0 + y1) / 2
  }
  const k = THUMB_PX / side
  return (
    <span
      className="block size-16 rounded-full bg-sheet bg-no-repeat"
      style={{
        backgroundImage: `url("${photo.dataUrl}")`,
        backgroundSize: `${photo.width * k}px ${photo.height * k}px`,
        backgroundPosition: `${THUMB_PX / 2 - cx * k}px ${THUMB_PX / 2 - cy * k}px`,
      }}
    />
  )
}

/**
 * "Send with photo" or "Send without photo", side by side on one quiet row. Without is the
 * default; nothing is remembered.
 */
export function PhotoChoice({ withPhoto, onChange }: { withPhoto: boolean; onChange: (withPhoto: boolean) => void }) {
  const name = useId()
  const options = [
    { value: false, label: s.sendWithout, icon: ImageOff },
    { value: true, label: s.sendWith, icon: Image },
  ]
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="sr-only">{s.photoChoice}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map(({ value, label, icon: Icon }) => {
          const checked = withPhoto === value
          return (
            <label
              key={label}
              className={cx(
                'flex min-h-tap cursor-pointer items-center gap-2 rounded-button border-2 px-3 py-2 text-body font-semibold text-ink',
                checked ? 'border-ink bg-card ring-2 ring-ink' : 'border-line hover:border-muted',
                focusWithin,
              )}
            >
              <input type="radio" name={name} checked={checked} onChange={() => onChange(value)} className="sr-only" />
              {checked ? (
                <CircleCheck aria-hidden="true" size={22} strokeWidth={2.25} className="shrink-0" />
              ) : (
                <Icon aria-hidden="true" size={22} className="shrink-0" />
              )}
              <span className="min-w-0 flex-1 leading-tight">{label}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
