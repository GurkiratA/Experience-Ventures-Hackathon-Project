import { Smartphone } from 'lucide-react'
import { phoneLinkStrings as t } from './strings'

/**
 * In place of the sample photos on the projector's copy of Maya's phone, while a real phone
 * takes the photo (`useOnThePhone`). The samples stay one click away, in case the phone lets the
 * presenter down. Same height as the samples, so nothing on the screen moves; shown only where
 * the samples would be (a fine pointer), so a phone never sees it.
 */
export function OnThePhone({ onUseSample }: { onUseSample: () => void }) {
  return (
    <div className="hidden min-h-16 flex-col items-center justify-center gap-1 [@media(hover:hover)_and_(pointer:fine)]:flex">
      <p role="status" className="flex items-center gap-2 text-lead font-semibold text-muted">
        <Smartphone aria-hidden="true" size={22} className="shrink-0" />
        {t.onThePhone}
      </p>
      <button type="button" onClick={onUseSample} className="min-h-8 rounded-button px-2 text-small text-muted underline underline-offset-4 hover:text-ink">
        {t.useSample}
      </button>
    </div>
  )
}
