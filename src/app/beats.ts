import { DEMO_IDS, SCENE_IDS, type SceneId } from '@/data'
import { appStrings } from './strings'

/** The three views on the projector wall, each its own route like a separate device. */
export const VIEW_IDS = ['mother', 'circle', 'nurse'] as const
export type ViewId = (typeof VIEW_IDS)[number]

/** The first screen of each view. */
export const VIEW_ROOTS: Record<ViewId, string> = { mother: '/mother', circle: '/circle', nurse: '/nurse' }

export interface Beat {
  /** 1 to 6, as on the strip. */
  number: number
  scene: SceneId
  /** Short name on the presenter's strip. */
  label: string
  /** One line for the room, eight words or fewer: what this beat means for the person in it. */
  caption: string
  /** The screen each view opens when the beat loads. */
  paths: Record<ViewId, string>
  /** Views with something to do in this beat; the others are dimmed. The first is the one to enlarge. */
  active: readonly [ViewId, ...ViewId[]]
}

const b = appStrings.demo.beats
const mayaOnNurse = `/nurse/mother/${DEMO_IDS.maya}`

const BEAT_SHAPES: Record<SceneId, Pick<Beat, 'paths' | 'active'>> = {
  // Her nurse adds a mother at discharge and gets the "Ready" screen.
  setup: { paths: { mother: '/mother', circle: '/circle', nurse: '/nurse/add' }, active: ['nurse'] },
  // Day 9: her phone shows the check-in due; she answers a few taps.
  'check-in': { paths: { mother: '/mother', circle: '/circle', nurse: '/nurse' }, active: ['mother'] },
  // A photo beside the printed card measures the clot; it ends on the result.
  bleeding: { paths: { mother: '/mother/bleeding', circle: '/circle', nurse: '/nurse' }, active: ['mother'] },
  // Maya is at the top of the list with what happened and one next step.
  nurse: { paths: { mother: '/mother', circle: '/circle', nurse: '/nurse' }, active: ['nurse'] },
  // Two missed days: Sam's nudge with "I've checked on her", and her nurse sees she has gone quiet.
  quiet: { paths: { mother: '/mother', circle: '/circle/help', nurse: '/nurse' }, active: ['circle', 'nurse'] },
  // She sends her nurse a question; her nurse replies in her thread.
  ask: { paths: { mother: '/mother/ask', circle: '/circle', nurse: mayaOnNurse }, active: ['mother', 'nurse'] },
}

/** The story, in order. */
export const BEATS: readonly Beat[] = SCENE_IDS.map((scene, i) => ({
  number: i + 1,
  scene,
  label: b[scene].label,
  caption: b[scene].caption,
  ...BEAT_SHAPES[scene],
}))

export function beatFor(scene: SceneId | undefined): Beat | undefined {
  return scene ? BEATS.find((beat) => beat.scene === scene) : undefined
}

/** The view a path belongs to: `/mother/er` and `/mother/circle` are in the mother's view. */
export function viewFor(pathname: string): ViewId | undefined {
  return VIEW_IDS.find((view) => {
    const root = VIEW_ROOTS[view]
    return pathname === root || pathname.startsWith(`${root}/`)
  })
}

/** Where a view should be: the beat's screen for it, or its first screen when no beat is loaded. */
export function startPathFor(view: ViewId, scene: SceneId | undefined): string {
  return beatFor(scene)?.paths[view] ?? VIEW_ROOTS[view]
}
