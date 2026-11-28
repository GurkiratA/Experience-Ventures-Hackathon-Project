import { useId } from 'react'
import type { IsoDate, Nurse, NurseAction, Report } from '@/domain'
import { groupActions, longWhen } from './nurseView'
import { nurseStrings as t } from './strings'

export interface ActionLogProps {
  motherId: string
  today: IsoDate
  actions: readonly NurseAction[]
  reports: readonly Report[]
  nurses: readonly Nurse[]
}

/** Every nurse action for her, newest first: what, who, when, what she sees, and the care-team note. */
export function ActionLog({ motherId, today, actions, reports, nurses }: ActionLogProps) {
  const headingId = useId()
  const groups = groupActions(actions, motherId)
  const who = (id: string) => t.rail.signedInAs(nurses.find((n) => n.id === id)?.name ?? id)
  const reportWords = (ids: string[]) =>
    ids
      .map((id) => reports.find((r) => r.id === id))
      .filter((r): r is Report => !!r)
      .map((r) => t.report.kind[r.kind])
      .join(', ')
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 rounded-card bg-card p-5 shadow-soft">
      <h3 id={headingId} className="font-heading text-lead">
        {t.log.heading}
      </h3>
      {groups.length === 0 ? (
        <p className="text-small text-muted">{t.log.empty}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {groups.map(({ action, reportIds }) => (
            <li key={action.id} className="flex flex-col gap-0.5 border-l-[3px] border-line pl-3 text-small">
              <p>
                <span className="font-semibold">{t.actions.done[action.kind]}</span>
                <span className="text-muted"> · {t.log.by(who(action.nurseId), longWhen(action.at, today))}</span>
              </p>
              {reportIds.length > 0 && <p className="text-muted">{t.log.answered(reportWords(reportIds))}</p>}
              <p>
                <span className="text-muted">{t.log.sheSees}: </span>
                {action.noteToMother ? `"${action.noteToMother}"` : <span className="text-muted">{t.log.notShown}</span>}
              </p>
              {action.note && (
                <p>
                  <span className="text-muted">{t.log.note}: </span>
                  {action.note}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
