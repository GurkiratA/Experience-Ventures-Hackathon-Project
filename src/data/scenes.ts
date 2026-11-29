import type { BleedingAnswers, BleedingMeasurement, DailyCheckInAnswers, IsoDate } from '@/domain'
import { toIsoDate } from '@/lib/dates'
import { DEMO_IDS, DEMO_LEAD_MOTHER_ID } from './seed'
import type { CarriedSnapshot, DemoStore, StoreSnapshot } from './store'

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
export const SCENE_IDS = ['check-in', 'bleeding', 'quiet', 'low-mood', 'nurse', 'ask', 'setup'] as const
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
 * What Maya measured in beat 2: a clot as big as the card's largest outline (the egg), with
 * no faintness. The PCMCH line ("clots larger than an egg") says contact your care team now.
 */
export const SCENE_BLEEDING: BleedingAnswers = { clot: 'egg-or-bigger', pad: null, rightNow: 'neither' }

/** How she found that answer: the card's sample photo of a large clot, measured, photo not sent. */
export const SCENE_MEASUREMENT: BleedingMeasurement = {
  checked: 'clot',
  origin: { clot: 'photo', rightNow: 'hand' },
  measured: { kind: 'clot', size: 'egg-or-bigger', longestMm: 63, outlineMm: [] },
}

/** Beat 1's guided check-in, answered the calm way: feeling good, bleeding lighter, nothing new. */
export const SCENE_CHECK_IN: DailyCheckInAnswers = {
  feeling: 'good',
  bleeding: 'lighter',
  pain: 'none',
  incision: 'fine',
  fever: 'no',
  rightNow: 'none',
}

/** Beat 4's check-ins: she answers "low or worried" each day; nothing else is new. */
export const SCENE_LOW_CHECK_IN: DailyCheckInAnswers = { ...SCENE_CHECK_IN, feeling: 'low-or-worried' }

/** How many days running she has answered low by beat 4. */
export const SCENE_LOW_DAYS = 4

const maya = DEMO_LEAD_MOTHER_ID

/** Store calls replayed on a fresh seed (Maya on day 9, today not yet answered). Numbered as the beats. */
export const SCENE_SCRIPTS: Record<SceneId, (store: DemoStore) => Promise<void>> = {
  // 1. Day 9: her check-in is due; she answers it live.
  'check-in': async () => {},

  // 2. Bleeding: beat 1 is done; later that day she measures a clot beside the card live.
  bleeding: async (store) => {
    await store.submitCheckIn({ motherId: maya, answers: SCENE_CHECK_IN })
  },

  // 3. She goes quiet: fine on day 9, then nothing on days 10 and 11. On day 12 her partner has
  //    been texted (her consent allows it) and her nurse sees "gone quiet".
  quiet: async (store) => {
    await store.submitCheckIn({ motherId: maya, answers: SCENE_CHECK_IN })
    await store.advanceDay()
    await store.advanceDay()
    await store.advanceDay()
  },

  // 4. Low mood: she answers "low or worried" on days 9 to 12. For this scene she shares her mood
  //    with nobody, so no text goes out by itself, and Sam is the one person her nurse can text.
  //    Her nurse sees the run on her list and decides to nudge Sam live.
  'low-mood': async (store) => {
    await store.updateCircleConsent({ memberId: DEMO_IDS.sam, consent: { shareMood: false, canBeAskedToHelp: true } })
    await store.updateCircleConsent({ memberId: DEMO_IDS.nadia, consent: { canBeAskedToHelp: false } })
    for (let day = 0; day < SCENE_LOW_DAYS; day++) {
      if (day > 0) await store.advanceDay()
      await store.submitCheckIn({ motherId: maya, answers: SCENE_LOW_CHECK_IN })
    }
  },

  // 5. Her nurse: beat 2 has happened. Maya's report says call now and she tapped the call button.
  nurse: async (store) => {
    await store.submitCheckIn({ motherId: maya, answers: SCENE_CHECK_IN })
    const report = await store.submitBleedingReport({ motherId: maya, answers: SCENE_BLEEDING, measurement: SCENE_MEASUREMENT })
    await store.recordCallTapped({ reportId: report.id })
  },

  // 6. Ask your nurse: day 9, checked in fine; she writes to her nurse live.
  ask: async (store) => {
    await store.submitCheckIn({ motherId: maya, answers: SCENE_CHECK_IN })
  },

  // 7. Set-up at discharge: the seed as it is; her nurse adds a new mother live.
  setup: async () => {},
}

const isToday = (at: string, today: IsoDate) => toIsoDate(new Date(at)) === today
const mayaReportsToday = (s: StoreSnapshot, today: IsoDate) =>
  s.reports.filter((r) => r.motherId === maya && isToday(r.submittedAt, today))

/**
 * Beats that pick up where an earlier one left off. Moving on from `after`, when the live data
 * already shows what the scripted start would (she did it live), the live data stays: her real
 * answers, and the photo she chose to send, carry into the next beat. Otherwise the script loads.
 *
 * `across`: beats that may play in between. Their scripts replace the shared data, so her live
 * data is set aside while they play (`StoreSnapshot.carried`) and comes back for this beat.
 */
export const SCENE_CONTINUES: Partial<
  Record<SceneId, { after: SceneId; across?: readonly SceneId[]; reached: (s: StoreSnapshot, today: IsoDate) => boolean }>
> = {
  // She finished her check-in in beat 1 and has not reported bleeding yet.
  bleeding: {
    after: 'check-in',
    reached: (s, today) =>
      s.checkIns.some((c) => c.motherId === maya && c.date === today && c.result) && !mayaReportsToday(s, today).some((r) => r.kind === 'bleeding'),
  },
  // Her bleeding check in beat 2 told her to contact her care team (or call 911), so she tops her
  // nurse's list in beat 5, after her circle's two beats.
  nurse: {
    after: 'bleeding',
    across: ['quiet', 'low-mood'],
    reached: (s, today) =>
      mayaReportsToday(s, today).some(
        (r) => r.kind === 'bleeding' && (r.result.outcome === 'contact-care-team' || r.result.outcome === 'call-911'),
      ),
  },
}

/**
 * What to set aside when scene `id` replaces the live data: her live data when she just reached
 * a beat that a later one continues across `id`, or what was already set aside while the beats
 * in between play. Nothing otherwise, so a jump elsewhere starts clean.
 */
export function carriedInto(id: SceneId, live: StoreSnapshot, todayOf: (s: StoreSnapshot) => IsoDate): CarriedSnapshot | undefined {
  for (const continues of Object.values(SCENE_CONTINUES)) {
    if (!continues?.across?.includes(id) || !live.scene) continue
    if (live.scene.id === continues.after && continues.reached(live, todayOf(live))) {
      const { carried: _carried, scene, ...data } = live
      return { ...structuredClone(data), scene }
    }
    if (live.carried?.scene.id === continues.after && continues.across.includes(live.scene.id)) return live.carried
  }
  return undefined
}

/** Replay a scene on a fresh store and return the data it ends with. */
export async function playScene(id: SceneId, fresh: DemoStore) {
  await SCENE_SCRIPTS[id](fresh)
  return fresh.getSnapshot()
}
