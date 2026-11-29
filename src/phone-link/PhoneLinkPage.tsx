import { useEffect } from 'react'
import { ThemeProvider } from '@/ui'
import { PRODUCT_NAME } from '@/app/product'
import type { PhoneLink } from './relayClient'
import { PhoneLinkPanel } from './PhoneLinkPanel'
import { phoneLinkStrings as t } from './strings'

/** /demo/phone: the phone link panel on its own, to set the phone up before the pitch. */
export function PhoneLinkPage({ link }: { link: PhoneLink | null }) {
  useEffect(() => {
    document.title = `${t.pageTitle} · ${PRODUCT_NAME}`
  }, [])
  return (
    <ThemeProvider>
      <main className="flex min-h-dvh items-start justify-center bg-ground px-4 py-10 font-body text-ink sm:items-center">
        <PhoneLinkPanel link={link} />
      </main>
    </ThemeProvider>
  )
}
