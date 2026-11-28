import type { BleedingAnswers, DailyCheckInAnswers } from '@/domain'
import { DEMO_LEAD_MOTHER_ID } from './seed'
import type { DemoStore } from './store'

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
    const report = await store.submitBleedingReport({ motherId: maya, answers: SCENE_BLEEDING })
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

/** Replay a scene on a fresh store and return the data it ends with. */
export async function playScene(id: SceneId, fresh: DemoStore) {
  await SCENE_SCRIPTS[id](fresh)
  return fresh.getSnapshot()
}
