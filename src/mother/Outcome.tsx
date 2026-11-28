import { CheckCheck, CircleCheck, CircleQuestionMark, House } from 'lucide-react'
import { useParams } from 'react-router'
import { nurseById, useSnapshot } from '@/data'
import type { Nurse, Report } from '@/domain'
import { SOURCES } from '@/rules'
import { Button, Card, StatusChip, cx, strings } from '@/ui'
import { CARE_TEAM_LINE, EMERGENCY_LINE } from './careTeam'
import { ErLink } from './ErLink'
import { useAppNav } from './flowNav'
import { MotherFrame } from './MotherFrame'
import { useMother } from './motherContext'
import { summarizeReport } from './reportSummary'
import { UrgentScreen } from './UrgentScreen'
import { CANNOT_REACH_QUOTE, leadQuote } from './ruleQuotes'
import { motherStrings as t } from './strings'

/**
 * /mother/result/:reportId — what she sees after a check, from the outcome the
 * store saved (the same one her nurse sees). Urgent outcomes take over the screen
 * with one call button; calm outcomes say who can see it.
 */
export function Outcome() {
  const { reportId } = useParams()
  const { mother } = useMother()
  const snapshot = useSnapshot()
  const nav = useAppNav()
  const report = snapshot.reports.find((r) => r.id === reportId && r.motherId === mother.id)
  const nurse = nurseById(snapshot, mother.nurseId)
  const goHome = () => nav.forward('/mother')

  if (!report) {
    return (
      <MotherFrame>
        <main className="flex flex-1 flex-col gap-6 px-4 pt-10 pb-8">
          <h1 className="font-heading text-heading">{t.outcome.notFound}</h1>
          <Button icon={House} fullWidth onClick={goHome} className="mt-auto">
            {t.goHome}
          </Button>
        </main>
      </MotherFrame>
    )
  }

  const { outcome } = report.result
  const quote = leadQuote(report.result) ?? ''
  const hasReport = (
    <p className="flex items-center gap-3 font-semibold">
      <CheckCheck aria-hidden="true" size={26} className="shrink-0" />
      {nurse ? t.outcome.nurseHasReport(nurse.name) : t.outcome.careTeamHasReport}
    </p>
  )

  if (outcome === 'call-911') {
    return (
      <UrgentScreen
        call={{ line: '911', reportId: report.id }}
        fullscreen
        pinAction
        outcome="call-911"
        heading={strings.outcome['call-911']}
        ruleText={quote}
        sourceLabel={report.result.reasons[0]?.sourceId === SOURCES.team911Rule.id ? t.outcome.source911Label : t.outcome.sourceLabel}
        actionLabel={t.outcome.call911}
        actionHref={EMERGENCY_LINE.href}
        onBack={goHome}
        backLabel={t.home}
      >
        {hasReport}
        <ErLink />
      </UrgentScreen>
    )
  }

  if (outcome === 'contact-care-team') {
    return (
      <UrgentScreen
        call={{ line: 'care-team', reportId: report.id }}
        fullscreen
        pinAction
        outcome="contact-care-team"
        heading={strings.outcome['contact-care-team']}
        ruleText={quote}
        sourceLabel={t.outcome.sourceLabel}
        actionLabel={t.outcome.callCareTeam}
        actionHref={CARE_TEAM_LINE.href}
        onBack={goHome}
        backLabel={t.home}
      >
        {hasReport}
        <p>
          {t.next.unsafeIntro} {CANNOT_REACH_QUOTE}
        </p>
        <ErLink />
      </UrgentScreen>
    )
  }

  return <CalmOutcome report={report} nurse={nurse} onDone={goHome} />
}

function CalmOutcome({ report, nurse, onDone }: { report: Report; nurse: Nurse | undefined; onDone: () => void }) {
  const okay = report.result.outcome === 'okay'
  const Icon = okay ? CircleCheck : CircleQuestionMark
  const reasons = report.result.reasons
    .map((r) => t.outcome.notSureReason[r.ruleId])
    .filter((line): line is string => Boolean(line))
  return (
    <MotherFrame>
      <main className="flex flex-1 flex-col gap-6 px-4 pt-10 pb-8">
        <div className="flex flex-col items-start gap-4">
          <span
            aria-hidden="true"
            className={cx('flex size-16 items-center justify-center rounded-full text-on-accent', okay ? 'bg-sage' : 'bg-apricot')}
          >
            <Icon size={36} strokeWidth={2.25} />
          </span>
          <StatusChip tone={okay ? 'okay' : 'not-sure'} label={strings.outcome[report.result.outcome]} size="lg" />
          <h1 className="font-heading text-title">{okay ? t.outcome.okayTitle : t.outcome.notSureTitle}</h1>
          {okay ? (
            <p className="text-lead">{t.outcome.okayBody}</p>
          ) : (
            reasons.map((line) => (
              <p key={line} className="text-lead">
                {line}
              </p>
            ))
          )}
          <p className="text-lead font-semibold">{nurse ? t.outcome.nurseCanSee(nurse.name) : t.outcome.careTeamCanSee}</p>
        </div>

        <Card title={t.outcome.youToldUs}>
          <dl className="flex flex-col gap-3">
            {summarizeReport(report).map((line) => (
              <div key={line.label} className="flex flex-col">
                <dt className="text-body text-muted">{line.label}</dt>
                <dd className="text-lead font-semibold">{line.value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <p className="text-body text-muted">{t.outcome.ifWorse}</p>
        <Button icon={House} fullWidth onClick={onDone} className="mt-auto">
          {t.outcome.done}
        </Button>
      </main>
    </MotherFrame>
  )
}
