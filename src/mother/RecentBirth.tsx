import { ChevronLeft, Phone } from 'lucide-react'
import { checkInOn, dayFor, latestReportFor, nurseById, useNow, useSnapshot, useToday } from '@/data'
import { fromIsoDate, toIsoDate } from '@/lib/dates'
import { formatTimeOfDay } from '@/lib/format'
import { toneForCheckIn, toneForOutcome } from '@/rules'
import { StatusChip, strings } from '@/ui'
import { CARE_TEAM_LINE } from './careTeam'
import { useAppNav } from './flowNav'
import { MotherFrame } from './MotherFrame'
import { useMother } from './motherContext'
import { reportHeading, reportTitle, summarizeReport } from './reportSummary'
import { motherStrings as t } from './strings'
import { useUrgentCall } from './urgentCall'

const DAY_MS = 24 * 60 * 60 * 1000

/** "Thursday, November 19, 2026". */
function longDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(
    fromIsoDate(isoDate),
  )
}

/**
 * /mother/er — "Recent birth": what ER triage needs at a glance, in large type
 * readable at arm's length. Who she is, how many days since birth and the type of
 * birth, tonight's report, and her care team's number.
 */
export function RecentBirth() {
  const { mother } = useMother()
  const snapshot = useSnapshot()
  const today = useToday()
  const now = useNow()
  const nav = useAppNav()
  const onCall = useUrgentCall()
  const nurse = nurseById(snapshot, mother.nurseId)
  const day = dayFor(mother, today)
  const report = latestReportFor(snapshot, mother.id)
  const recent = report && now.getTime() - new Date(report.submittedAt).getTime() < DAY_MS
  const checkIn = checkInOn(snapshot, mother.id, today)
  const dischargeDay = dayFor(mother, mother.dischargeDate)

  return (
    <MotherFrame>
      <header className="px-4 pt-4">
        <button
          type="button"
          onClick={() => nav.back('/mother')}
          className="inline-flex min-h-tap items-center gap-1 rounded-button pr-4 pl-2 text-lead font-semibold text-ink hover:bg-card"
        >
          <ChevronLeft aria-hidden="true" size={28} />
          {t.flow.back}
        </button>
      </header>

      <main className="flex flex-1 flex-col gap-5 px-4 pt-4 pb-10">
        <div>
          <h1 className="font-heading text-title">{t.er.title}</h1>
          <p className="text-lead text-muted">{t.er.showThis}</p>
        </div>

        <section aria-label={mother.name} className="flex flex-col gap-2 rounded-card bg-card p-6 shadow-soft">
          <p className="font-heading text-[40px] leading-tight">{mother.name}</p>
          <p className="font-heading text-title">{t.er.gaveBirth(day)}</p>
          <p className="font-heading text-title">{t.er.birthType[mother.birthType]}</p>
          <p className="text-lead">{t.er.birthDate(longDate(mother.birthDate))}</p>
          <p className="text-lead">{t.er.discharged(dischargeDay)}</p>
        </section>

        <section aria-labelledby="er-report" className="flex flex-col gap-3 rounded-card bg-card p-6 shadow-soft">
          <h2 id="er-report" className="font-heading text-heading">
            {report ? reportHeading(report.submittedAt, now) : t.er.todaysReport}
          </h2>
          {report ? (
            <>
              <p className="text-lead font-semibold">
                {t.er.reportAt(reportTitle(report), `${recent ? '' : `${longDate(toIsoDate(new Date(report.submittedAt)))}, `}${formatTimeOfDay(report.submittedAt)}`)}
              </p>
              <dl className="flex flex-col gap-2">
                {summarizeReport(report).map((line) => (
                  <div key={line.label} className="flex flex-wrap gap-x-2 text-heading">
                    <dt className="text-muted">{line.label}:</dt>
                    <dd className="font-semibold">{line.value}</dd>
                  </div>
                ))}
              </dl>
              <StatusChip tone={toneForOutcome(report.result.outcome)} label={strings.outcome[report.result.outcome]} size="lg" className="text-lead font-semibold" />
              {report.result.reasons.length > 0 && (
                <div className="flex flex-col gap-1">
                  <p className="text-body text-muted">{t.er.ruleMet}</p>
                  <ul className="flex flex-col gap-1">
                    {report.result.reasons.map((r) => (
                      <li key={r.ruleId} className="text-lead">
                        {r.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <p className="text-lead">{t.er.noReport}</p>
          )}
          {checkIn && checkIn.status !== 'missed' && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3">
              <span className="text-lead text-muted">{t.er.todaysCheckIn}:</span>
              <StatusChip tone={toneForCheckIn(checkIn.status)} label={strings.checkIn[checkIn.status]} size="lg" className="text-lead font-semibold" />
            </div>
          )}
        </section>

        <section aria-labelledby="er-team" className="flex flex-col gap-3 rounded-card bg-sheet p-6 text-on-sheet">
          <h2 id="er-team" className="font-heading text-heading text-on-sheet">
            {t.er.careTeam}
          </h2>
          {nurse && <p className="text-heading">{t.er.nurse(nurse.name)}</p>}
          <a
            href={CARE_TEAM_LINE.href}
            onClick={() => onCall({ line: 'care-team', ...(report && recent ? { reportId: report.id } : {}) })}
            className="inline-flex min-h-tap items-center justify-center gap-3 rounded-button bg-card px-5 font-heading text-heading text-ink no-underline"
          >
            <Phone aria-hidden="true" size={26} className="shrink-0" />
            {t.er.call(CARE_TEAM_LINE.display)}
          </a>
        </section>

        <p className="text-body text-muted">{t.fictional}</p>
      </main>
    </MotherFrame>
  )
}
