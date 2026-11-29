import { Smartphone } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { cx } from '@/ui'
import { pickAddress, shortAddress } from './address'
import { PHONE_ENTRY_PATH } from './boot'
import { phoneLinkEnabled } from './mode'
import type { PhoneLink } from './relayClient'
import { QrCode } from './QrCode'
import { phoneLinkStrings as t } from './strings'
import { usePhoneLinkStatus, useRelayInfo } from './usePhoneLink'

/**
 * The phone link panel: a QR code and short address for the phone entry, and a live line
 * saying whether a phone is connected. When none is, it says the one thing that usually fixes
 * it at a venue: guest Wi-Fi often stops devices reaching each other, so use the phone's hotspot.
 * Stands alone at /demo/phone; the projector can show it over the stage.
 */
export function PhoneLinkPanel({ link, className }: { link: PhoneLink | null; className?: string }) {
  const status = usePhoneLinkStatus(link)
  const { info, failed } = useRelayInfo(phoneLinkEnabled)
  const [chosen, setChosen] = useState<string>()

  if (!phoneLinkEnabled) {
    return (
      <Panel className={className}>
        <p className="text-body text-muted">{t.notPhoneMode}</p>
      </Panel>
    )
  }

  const urls = info?.urls ?? []
  const base = chosen && urls.includes(chosen) ? chosen : pickAddress(urls, window.location.hostname)
  const entry = base ? `${base.replace(/\/$/, '')}${PHONE_ENTRY_PATH}` : undefined
  const serverDown = failed || status.connection === 'offline'

  return (
    <Panel className={className}>
      <p className="text-body text-muted">{t.intro}</p>
      {entry ? (
        <div className="flex flex-col items-center gap-3">
          <QrCode text={entry} label={t.qrLabel} />
          <p className="font-heading text-heading break-all">
            <span className="sr-only">{t.address}: </span>
            {shortAddress(entry)}
          </p>
        </div>
      ) : (
        info && <p className="text-body">{t.noAddress}</p>
      )}

      <p role="status" aria-live="polite" className="flex items-start gap-2 text-lead font-semibold">
        <span
          aria-hidden="true"
          className={cx('mt-1.5 inline-block size-3.5 shrink-0 rounded-full', status.phones > 0 ? 'bg-sage' : 'border-2 border-muted')}
        />
        <span>
          {serverDown ? t.serverDown : status.phones > 0 ? t.connected(status.phones) : `${t.noPhone} ${t.hotspotTip}`}
        </span>
      </p>

      {urls.length > 1 && (
        <div className="flex flex-col gap-2">
          <p className="text-small text-muted">{t.otherAddresses}</p>
          <div className="flex flex-wrap gap-2">
            {urls.map((url) => (
              <button
                key={url}
                type="button"
                aria-pressed={url === base}
                onClick={() => setChosen(url)}
                className={cx(
                  'min-h-11 rounded-button border px-3 text-small',
                  url === base ? 'border-ink font-semibold' : 'border-line text-muted',
                )}
              >
                {shortAddress(url)}
              </button>
            ))}
          </div>
        </div>
      )}
    </Panel>
  )
}

function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby="phone-link-title" className={cx('flex w-full max-w-md flex-col gap-5 rounded-card bg-card p-6 text-ink shadow-soft', className)}>
      <h2 id="phone-link-title" className="flex items-center gap-3 font-heading text-title">
        <Smartphone aria-hidden="true" size={28} className="shrink-0" />
        {t.title}
      </h2>
      {children}
    </section>
  )
}
