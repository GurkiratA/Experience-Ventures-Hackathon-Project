import { EMERGENCY_LINE } from './careTeam'
import { useAppNav } from './flowNav'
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
      body={t.emergency.body}
      actionLabel={t.outcome.call911}
      actionHref={EMERGENCY_LINE.href}
      onBack={() => nav.back('/mother')}
      backLabel={t.emergency.back}
    />
  )
}
