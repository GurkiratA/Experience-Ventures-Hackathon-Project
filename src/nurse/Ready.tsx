import { CircleCheck, ExternalLink } from 'lucide-react'
import { useId, useMemo } from 'react'
import { Link } from 'react-router'
import { encode } from 'uqr'
import type { Mother } from '@/domain'
import { firstName, useStore } from '@/data'
import { motherLinkPath } from './motherLink'
import { nurseStrings as t } from './strings'

const r = t.ready

/**
 * `/nurse/mother/:id/ready`: the end of set-up. A QR code and short link that open her
 * own phone view, a "card handed over" tick, and one line: nothing to install.
 */
export function Ready({ mother }: { mother: Mother }) {
  const store = useStore()
  const cardId = useId()
  const path = motherLinkPath(mother.id)
  const url = `${window.location.origin}${path}`
  const shown = `${window.location.host}${path}`
  const name = firstName(mother)

  return (
    <section aria-labelledby="nurse-ready-heading" className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-6 pt-6 pb-10">
      <h2 id="nurse-ready-heading" className="flex items-center gap-3 font-heading text-title">
        <CircleCheck aria-hidden="true" size={30} className="shrink-0" />
        {r.title(name)}
      </h2>

      <div className="flex flex-col items-center gap-5 rounded-card bg-card p-8 shadow-soft">
        <QrCode text={url} label={r.qrLabel(name)} />
        <a
          href={path}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-button px-3 font-heading text-heading break-all text-ink underline underline-offset-4"
        >
          <span className="sr-only">{r.link}: </span>
          {shown}
          <ExternalLink aria-hidden="true" size={20} className="shrink-0" />
        </a>
        <p className="text-body text-muted">{r.nothingToInstall}</p>
        <label htmlFor={cardId} className="inline-flex min-h-12 cursor-pointer items-center gap-3 rounded-button border border-line px-4 text-lead font-semibold">
          <input
            id={cardId}
            type="checkbox"
            checked={mother.cardHandedOver ?? false}
            onChange={(e) => void store.setCardHandedOver({ motherId: mother.id, handedOver: e.target.checked })}
            className="size-5 accent-[var(--plum)]"
          />
          {r.card}
        </label>
      </div>

      <Link
        to={`/nurse/mother/${mother.id}`}
        className="inline-flex min-h-tap w-full items-center justify-center gap-3 rounded-button bg-primary px-6 text-lead font-semibold text-on-primary no-underline transition-[filter] hover:brightness-95"
      >
        {r.done}
      </Link>
    </section>
  )
}

/**
 * Her link as a QR code. Dark modules on a light ground in both themes: phone cameras
 * read inverted codes unreliably, so this one keeps day colours at night on purpose.
 */
function QrCode({ text, label }: { text: string; label: string }) {
  const { data, size } = useMemo(() => encode(text, { ecc: 'M', border: 2 }), [text])
  const path = useMemo(() => {
    let d = ''
    data.forEach((row, y) => row.forEach((on, x) => (d += on ? `M${x} ${y}h1v1h-1z` : '')))
    return d
  }, [data])
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} width={220} height={220} shapeRendering="crispEdges" className="rounded-tile">
      <rect width={size} height={size} fill="#ffffff" />
      <path d={path} fill="#3b2340" />
    </svg>
  )
}
