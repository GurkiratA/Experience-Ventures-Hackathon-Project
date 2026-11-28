import type { QueueReason } from '@/rules'

/** Every word on the nurse screen. One file so it can be translated later. */
export const nurseStrings = {
  pageTitle: 'Nurse screen',
  rail: { list: "Today's list", signedInAs: (name: string) => `Nurse ${name}` },
  heading: 'Who needs you first',
  intro: 'Sorted by the published rules and her check-ins. You decide what happens next.',
  day: (day: number) => `Day ${day}`,
  history: 'Last 7 days',
  reasons: {
    call911: 'Shown "call 911"',
    contactCareTeam: 'Shown "contact your care team now"',
    lowRun: 'Several low check-ins in a row',
    notFineToday: 'Not fine today',
    reportNotSure: 'Report for you to look at',
    quiet: 'Quiet for 2 days or more',
    notSureToday: 'Not sure today',
    noCheckInToday: 'No check-in yet today',
    fine: 'Fine today',
  } satisfies Record<QueueReason, string>,
  comingSoon: 'Coming next: her report, history and actions (call, book a visit, send her in).',
} as const
