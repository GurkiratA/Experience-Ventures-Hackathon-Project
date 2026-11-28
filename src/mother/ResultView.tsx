import { CircleCheck, CircleCheckBig, Clock, House } from 'lucide-react'
import type { Nurse, RuleResult } from '@/domain'
import { Button, cx, strings } from '@/ui'
import { CARE_TEAM_LINE, EMERGENCY_LINE } from './careTeam'
import { MotherFrame } from './MotherFrame'
import { reasonSentence } from './reasonSentence'
import { motherStrings as t } from './strings'
import type { UrgentCall } from './urgentCall'
import { UrgentScreen } from './UrgentScreen'

export interface ResultViewProps {
  result: RuleResult
  /** A daily check-in or a single check: only the words change. */
  of: 'check-in' | 'report'
  nurse: Nurse | undefined
  /** What a call tap is recorded on. */
  call: Omit<UrgentCall, 'line'>
  onDone: () => void
}

/**
 * The one result screen after a check-in or a single check: a headline, one sentence,
 * one button. Contact-now and 911 take over the screen in red with one call button;
 * the calm outcomes say her nurse has it. No rule text, no sources.
 */
export function ResultView({ result, of, nurse, call, onDone }: ResultViewProps) {
  const has = nurse
    ? of === 'check-in'
      ? t.outcome.nurseHasCheckIn(nurse.name)
      : t.outcome.nurseHasReport(nurse.name)
    : t.outcome.careTeamHasReport
  const tick = (
    <p className="flex items-center gap-3 text-lead font-semibold">
      <CircleCheckBig aria-hidden="true" size={26} className="shrink-0" />
      {has}
    </p>
  )

  if (result.outcome === 'call-911' || result.outcome === 'contact-care-team') {
    const is911 = result.outcome === 'call-911'
    return (
      <UrgentScreen
        call={{ line: is911 ? '911' : 'care-team', ...call }}
        fullscreen
        pinAction
        outcome={result.outcome}
        heading={strings.outcome[result.outcome]}
        body={reasonSentence(result)}
        actionLabel={is911 ? t.outcome.call911 : t.outcome.callCareTeam}
        actionHref={is911 ? EMERGENCY_LINE.href : CARE_TEAM_LINE.href}
        onBack={onDone}
        backLabel={t.home}
      >
        {tick}
      </UrgentScreen>
    )
  }

  const okay = result.outcome === 'okay'
  const Icon = okay ? CircleCheck : Clock
  const title = okay
    ? of === 'check-in'
      ? t.outcome.okayTodayTitle
      : t.outcome.okayTitle
    : nurse
      ? t.outcome.notSureTitle(nurse.name)
      : t.outcome.notSureTitleNoNurse
  const body = okay ? (of === 'check-in' ? t.outcome.okayTodayBody : t.outcome.okayBody) : t.outcome.notSureBody

  return (
    <MotherFrame>
      <main className="flex flex-1 flex-col gap-6 px-6 pt-16 pb-8" data-outcome={result.outcome}>
        <span
          aria-hidden="true"
          className={cx('flex size-24 items-center justify-center rounded-full text-on-accent', okay ? 'bg-sage' : 'bg-apricot')}
        >
          <Icon size={52} strokeWidth={2.25} />
        </span>
        <h1 className="font-heading text-[40px] leading-[1.1]">{title}</h1>
        <p className="text-heading leading-snug">{body}</p>
        {okay && tick}
        <Button icon={House} fullWidth onClick={onDone} className="mt-auto min-h-[64px] text-heading">
          {t.outcome.done}
        </Button>
      </main>
    </MotherFrame>
  )
}
