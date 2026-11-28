import { BLEEDING_RULES } from '@/rules'
import { EMERGENCY_LINE } from './careTeam'
import { useAppNav } from './flowNav'
import { SEVERE_OR_UNSAFE_QUOTE } from './ruleQuotes'
import { ErLink } from './ErLink'
import { motherStrings as t } from './strings'
import { UrgentScreen } from './UrgentScreen'

/** /mother/911: the 911 signs, one tap from every step of a check. Back returns to the check with her answers. */
export function Emergency911() {
  const nav = useAppNav()
  return (
    <UrgentScreen
      call={{ line: '911' }}
      fullscreen
      pinAction
      outcome="call-911"
      heading={t.emergency.heading}
      intro={t.emergency.intro}
      ruleText={BLEEDING_RULES.faintOrRacingWithHeavyBleeding.text}
      sourceLabel={t.outcome.source911Label}
      actionLabel={t.outcome.call911}
      actionHref={EMERGENCY_LINE.href}
      onBack={() => nav.back('/mother')}
      backLabel={t.emergency.back}
    >
      <p>{t.emergency.alsoIntro}</p>
      <blockquote className="border-l-4 border-on-urgent pl-4 font-semibold">{SEVERE_OR_UNSAFE_QUOTE}</blockquote>
      <ErLink />
    </UrgentScreen>
  )
}
