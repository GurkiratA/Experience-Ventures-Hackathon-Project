/**
 * Where every rule comes from. A rule cites one of these by id.
 * Wording marked as a quote is copied from the source and must not be paraphrased.
 */

export interface Source {
  id: string
  title: string
  publisher: string
  /** Publication date as printed on the source. */
  date: string
  url?: string
  /** What this source is, and is not, allowed to decide. */
  note: string
}

export const SOURCES = {
  pcmchPatientSheet: {
    id: 'pcmch-patient-sheet-2026-03',
    title: 'Your Health After Pregnancy: Signs to Watch For',
    publisher: 'Provincial Council for Maternal and Child Health (PCMCH), Ontario',
    date: 'March 2026',
    url: 'https://pcmch.on.ca/wp-content/uploads/Postpartum-Warning-Signs-Info-Sheet-for-Patients-English.pdf',
    note: 'Published patient warning signs. Thresholds and wording come from here. The sheet says it does not replace medical advice.',
  },
  team911Rule: {
    id: 'team-911-rule',
    title: 'PROJECT_CONTEXT.md and PRODUCT.md, "Rules that must hold"',
    publisher: 'Team',
    date: 'November 2026',
    note: 'Fainting or a racing heart with heavy bleeding means call 911, shown immediately. Applies the PCMCH line "If your symptoms feel severe or you feel unsafe, call 911". Heavy bleeding means the PCMCH bleeding sign is met. Needs clinical sign-off before real use.',
  },
  teamNurseReview: {
    id: 'team-nurse-review',
    title: 'Bleeding card concept, draft demo rules',
    publisher: 'Team',
    date: 'November 2026',
    note: 'Answers between the everyday range and the published line go to a nurse to look at. Never shows an urgent screen. Not a published threshold. Needs clinical sign-off before real use.',
  },
  teamRouting: {
    id: 'team-routing',
    title: 'PROJECT_CONTEXT.md, demo story',
    publisher: 'Team',
    date: 'November 2026',
    note: 'Who is told when she goes quiet or keeps answering low. Routing only, not clinical. Run lengths are product choices.',
  },
} as const satisfies Record<string, Source>

export type SourceId = (typeof SOURCES)[keyof typeof SOURCES]['id']

export function sourceById(id: string): Source | undefined {
  return Object.values(SOURCES).find((s) => s.id === id)
}

/** Verbatim wording from the PCMCH patient sheet (March 2026). Screens may quote these. */
export const PCMCH_QUOTES = {
  whatToDo:
    'If you notice any of the symptoms listed below, contact your healthcare provider as soon as possible. If you cannot reach them, go to an urgent care clinic or the nearest emergency department. If your symptoms feel severe or you feel unsafe, call 911.',
  bleeding:
    'Are you bleeding a lot? This can include soaking a maxi pad within an hour or passing blood clots larger than an egg.',
  headache:
    'Do you have a sudden or very bad headache that is worse than usual or feels different from your usual headaches? This may come on quickly, feel very intense, last a long time, not improve with over-the-counter pain medicines like Tylenol or Advil, or be focused at the front of your head.',
  vision:
    'Has your vision changed suddenly? This can include developing blurred vision, spots, flashing lights or losing part of your vision.',
  faintOrRacing:
    'Have you fainted, felt close to fainting or noticed your heart racing? This may feel like light-headedness, a fast heartbeat or your heart pounding.',
} as const
