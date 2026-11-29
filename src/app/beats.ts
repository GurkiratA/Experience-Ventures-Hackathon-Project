import { DEMO_IDS, SCENE_IDS, type SceneId } from '@/data'
import { appStrings } from './strings'

/** The three views on the stage, each its own route like a separate device. */
export const VIEW_IDS = ['mother', 'circle', 'nurse'] as const
export type ViewId = (typeof VIEW_IDS)[number]

/** The first screen of each view. */
export const VIEW_ROOTS: Record<ViewId, string> = { mother: '/mother', circle: '/circle', nurse: '/nurse' }

/**
 * The demo comes in three parts, one after each pillar's slide: the presenter leaves the slides,
 * shows one part with → and goes back. Each part names its pillar.
 */
export const PART_IDS = ['mother', 'circle', 'nurse'] as const
export type PartId = (typeof PART_IDS)[number]

export interface Part {
  id: PartId
  /** The pillar's name on the strip. */
  name: string
  /** Its beats, in order; all the parts together play SCENE_IDS in order. */
  scenes: readonly SceneId[]
}

export interface Beat {
  /** 1 to 7, as on the strip. */
  number: number
  scene: SceneId
  /** The part (pillar) this beat belongs to. */
  part: PartId
  /** The part's last beat: after it the presenter goes back to the slides. */
  endsPart: boolean
  /** Short name on the presenter's strip. */
  label: string
  /** One line for the room, eight words or fewer: what this beat means for the person in it. */
  caption: string
  /** The screen each view opens when the beat loads. */
  paths: Record<ViewId, string>
  /**
   * Views with something to do in this beat; the others are dimmed in "All three". The beat opens
   * on the first; a second is where the action moves next (the presenter switches with one press).
   */
  active: readonly [ViewId, ...ViewId[]]
}

const b = appStrings.demo.beats
const mayaOnNurse = `/nurse/mother/${DEMO_IDS.maya}`

export const PARTS: readonly Part[] = [
  { id: 'mother', name: appStrings.demo.parts.mother, scenes: ['check-in', 'bleeding'] },
  { id: 'circle', name: appStrings.demo.parts.circle, scenes: ['quiet', 'low-mood'] },
  { id: 'nurse', name: appStrings.demo.parts.nurse, scenes: ['nurse', 'ask', 'setup'] },
]

const BEAT_SHAPES: Record<SceneId, Pick<Beat, 'paths' | 'active'>> = {
  // Day 9: her phone shows the check-in due; she answers a few taps.
  'check-in': { paths: { mother: '/mother', circle: '/circle', nurse: '/nurse' }, active: ['mother'] },
  // A photo beside the printed card measures the clot; it ends on the result.
  bleeding: { paths: { mother: '/mother/bleeding', circle: '/circle', nurse: '/nurse' }, active: ['mother'] },
  // Two missed days: Sam's text with "I've checked on her"; her nurse sees she has gone quiet.
  quiet: { paths: { mother: '/mother', circle: '/circle/help', nurse: '/nurse' }, active: ['circle', 'nurse'] },
  // Low mood four days: Maya on her nurse's list with that reason; her nurse nudges Sam.
  'low-mood': { paths: { mother: '/mother', circle: '/circle', nurse: mayaOnNurse }, active: ['nurse', 'circle'] },
  // Maya is at the top of the list with what happened and one next step.
  nurse: { paths: { mother: '/mother', circle: '/circle', nurse: '/nurse' }, active: ['nurse'] },
  // She sends her nurse a question; her nurse replies in her thread.
  ask: { paths: { mother: '/mother/ask', circle: '/circle', nurse: mayaOnNurse }, active: ['mother', 'nurse'] },
  // Her nurse adds a mother at discharge and gets the "Ready" screen.
  setup: { paths: { mother: '/mother', circle: '/circle', nurse: '/nurse/add' }, active: ['nurse'] },
}

function partOf(scene: SceneId): Part {
  const part = PARTS.find((p) => p.scenes.includes(scene))
  if (!part) throw new Error(`beats: scene "${scene}" is in no part of the demo`)
  return part
}

/** The story, in order. */
export const BEATS: readonly Beat[] = SCENE_IDS.map((scene, i) => {
  const part = partOf(scene)
  return {
    number: i + 1,
    scene,
    part: part.id,
    endsPart: part.scenes.at(-1) === scene,
    label: b[scene].label,
    caption: b[scene].caption,
    ...BEAT_SHAPES[scene],
  }
})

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
