import type { Report } from '@/domain'
import { strings } from '@/ui'
import { motherStrings as t } from './strings'

export interface SummaryLine {
  label: string
  value: string
}

/** Her answers in plain words, for "What you told us" and the ER summary. */
export function summarizeReport(report: Report): SummaryLine[] {
  const s = t.summary
  if (report.kind === 'bleeding') {
    const a = report.answers
    const lines: SummaryLine[] = []
    if (a.pad) {
      lines.push({ label: s.pad, value: s.padValue(strings.padFill[a.pad.fill], strings.timeOnPad[a.pad.timeOnPad]) })
    } else {
      lines.push({ label: s.clot, value: strings.clotSize[a.clot] })
    }
    lines.push({ label: s.rightNow, value: strings.rightNow[a.rightNow] })
    return lines
  }
  const a = report.answers
  return [
    { label: s.worse, value: strings.yesNoNotSure[a.worseThanUsual] },
    { label: s.vision, value: strings.yesNoNotSure[a.visionChanged] },
    { label: s.relief, value: strings.painRelief[a.painRelief] },
  ]
}

const DAY_MS = 24 * 60 * 60 * 1000

/** "Tonight's report" for an evening or overnight report in the last day, "Today's report" for a daytime one. */
export function reportHeading(submittedAt: string, now: Date): string {
  const at = new Date(submittedAt)
  if (now.getTime() - at.getTime() >= DAY_MS) return t.er.lastReport
  const hour = at.getHours()
  return hour >= 18 || hour < 6 ? t.er.tonightsReport : t.er.todaysReport
}

export function reportTitle(report: Report): string {
  return report.kind === 'bleeding' ? t.summary.bleeding : t.summary.headache
}
