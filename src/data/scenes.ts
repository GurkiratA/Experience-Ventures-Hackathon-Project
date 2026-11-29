import type { BleedingAnswers, BleedingMeasurement, DailyCheckInAnswers, IsoDate } from '@/domain'
import { toIsoDate } from '@/lib/dates'
import { DEMO_LEAD_MOTHER_ID } from './seed'
import type { DemoStore, StoreSnapshot } from './store'

/**
 * Named demo scenes: the starting state of each beat of the live demo.
 *
 * A scene is not a hand-written snapshot. It is the story so far, replayed through the
 * real store calls on a fresh seed (a private in-memory copy of the app's store, see
 * `loadScene` in ./localStore.ts), so every rule, nudge and nurse-list sort comes out
 * exactly as it would live. Loading one replaces the shared data in a single write, so
 * every tab and frame lands on the same state at once.
 *
 * Fictional people and data, like the seed.
 */
export const SCENE_IDS = ['setup', 'check-in', 'bleeding', 'nurse', 'quiet', 'ask'] as const
export type SceneId = (typeof SCENE_IDS)[number]

export function isSceneId(value: unknown): value is SceneId {
  return typeof value === 'string' && (SCENE_IDS as readonly string[]).includes(value)
}

/** The scene the shared data was last loaded from, and when. Absent after a plain reset. */
export interface SceneMarker {
  id: SceneId
  /** Real time of the load; a new value tells every view to go to the scene's first screen. */
  loadedAt: string
}

/**
 * What Maya measured in beat 3: a clot as big as the card's largest outline (the egg), with
 * no faintness. The PCMCH line ("clots larger than an egg") says contact your care team now.
 */
export const SCENE_BLEEDING: BleedingAnswers = { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' }

/** How she found that answer: the card's sample photo of a large clot, measured, photo not sent. */
export const SCENE_MEASUREMENT: BleedingMeasurement = {
  checked: 'clot',
  origin: { clot: 'photo', rightNow: 'hand' },
  measured: { kind: 'clot', size: 'egg-or-bigger', longestMm: 63, outlineMm: [] },
}

/** Beat 2's guided check-in, answered the calm way: feeling good, bleeding lighter, nothing new. */
export const SCENE_CHECK_IN: DailyCheckInAnswers = {
  feeling: 'good',
  bleeding: 'lighter',
  pain: 'none',
  incision: 'fine',
  fever: 'no',
  rightNow: 'none',
}

const maya = DEMO_LEAD_MOTHER_ID

/** Store calls replayed on a fresh seed (Maya on day 9, today not yet answered). */
export const SCENE_SCRIPTS: Record<SceneId, (store: DemoStore) => Promise<void>> = {
  // 1. Set-up at discharge: the seed as it is; her nurse adds a new mother live.
  setup: async () => {},

  // 2. Day 9: her check-in is due; she answers it live.
  'check-in': async () => {},

  // 3. Bleeding: beat 2 is done; later that day she measures a clot beside the card live.
  bleeding: async (store) => {
    await store.submitCheckIn({ motherId: maya, answers: SCENE_CHECK_IN })
  },

  // 4. Her nurse: beat 3 has happened. Maya's report says call now and she tapped the call button.
  nurse: async (store) => {
    await store.submitCheckIn({ motherId: maya, answers: SCENE_CHECK_IN })
    const report = await store.submitBleedingReport({ motherId: maya, answers: SCENE_BLEEDING, measurement: SCENE_MEASUREMENT })
    await store.recordCallTapped({ reportId: report.id })
  },

  // 5. She goes quiet: fine on day 9, then nothing on days 10 and 11. On day 12 her partner has
  //    been nudged (her consent allows it) and her nurse sees "gone quiet".
  quiet: async (store) => {
    await store.submitCheckIn({ motherId: maya, answers: SCENE_CHECK_IN })
    await store.advanceDay()
    await store.advanceDay()
    await store.advanceDay()
  },

  // 6. Ask your nurse: day 9, checked in fine; she writes to her nurse live.
  ask: async (store) => {
    await store.submitCheckIn({ motherId: maya, answers: SCENE_CHECK_IN })
  },
}

const isToday = (at: string, today: IsoDate) => toIsoDate(new Date(at)) === today
const mayaReportsToday = (s: StoreSnapshot, today: IsoDate) =>
  s.reports.filter((r) => r.motherId === maya && isToday(r.submittedAt, today))

/**
 * Beats that pick up where the one before left off. Moving on from `after`, when the live data
 * already shows what the scripted start would (she did it live), the live data stays: her real
 * answers, and the photo she chose to send, carry into the next beat. Otherwise the script loads.
 */
export const SCENE_CONTINUES: Partial<Record<SceneId, { after: SceneId; reached: (s: StoreSnapshot, today: IsoDate) => boolean }>> = {
  // She finished her check-in in beat 2 and has not reported bleeding yet.
  bleeding: {
    after: 'check-in',
    reached: (s, today) =>
      s.checkIns.some((c) => c.motherId === maya && c.date === today && c.result) && !mayaReportsToday(s, today).some((r) => r.kind === 'bleeding'),
  },
  // Her bleeding check in beat 3 told her to contact her care team (or call 911), so she tops her nurse's list.
  nurse: {
    after: 'bleeding',
    reached: (s, today) =>
      mayaReportsToday(s, today).some(
        (r) => r.kind === 'bleeding' && (r.result.outcome === 'contact-care-team' || r.result.outcome === 'call-911'),
      ),
  },
}

/** Replay a scene on a fresh store and return the data it ends with. */
export async function playScene(id: SceneId, fresh: DemoStore) {
  await SCENE_SCRIPTS[id](fresh)
  return fresh.getSnapshot()
}
