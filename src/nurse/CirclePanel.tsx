import { CircleCheck, MessageSquareText } from 'lucide-react'
import type { IsoDateTime } from '@/domain'
import { formatTimeOfDay } from '@/lib/format'
import { nurseStrings as t } from './strings'

export interface CircleStatusProps {
  /** Who her nurse texted ("Sam"). */
  texted: string
  at: IsoDateTime
  /** Who has tapped "I've checked on her" since, and when. */
  checked: readonly { name: string; at: IsoDateTime }[]
}

/**
 * Under "Next step" once her nurse has asked her circle: "Texted Sam, 9:39 a.m.", then
 * "Sam checked on her, 9:45 a.m." when he taps that he did. Names and times only: the
 * circle never carries her health details.
 */
export function CircleStatus({ texted, at, checked }: CircleStatusProps) {
  return (
    <>
      <span className="inline-flex items-center gap-1.5">
        <MessageSquareText aria-hidden="true" size={18} className="shrink-0" />
        {t.step.doneAt(t.step.texted(texted), formatTimeOfDay(at))}
      </span>
      {checked.map((c) => (
        <span key={c.name} className="inline-flex items-center gap-1.5">
          <CircleCheck aria-hidden="true" size={18} className="shrink-0" />
          {t.step.checked(c.name, formatTimeOfDay(c.at))}
        </span>
      ))}
    </>
  )
}
