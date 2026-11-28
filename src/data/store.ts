import type {
  BleedingAnswers,
  BleedingReport,
  CheckIn,
  CheckInAnswer,
  CircleConsent,
  CircleMember,
  CircleMessage,
  CircleRelationship,
  CircleTask,
  CircleTaskStatus,
  DailyCheckInAnswers,
  HeadacheAnswers,
  HeadacheReport,
  IncisionAnswers,
  IncisionReport,
  IsoDate,
  IsoDateTime,
  Mother,
  Nurse,
  NurseAction,
  Report,
} from '@/domain'
import type { SceneId, SceneMarker } from './scenes'

/**
 * The store contract. Every screen reads and writes through this and nothing else.
 *
 * Reads: `getSnapshot()` returns an immutable snapshot of the rows the current
 * viewer may read, and `subscribe()` calls back whenever it changes (in this tab
 * or another). Feed both to React's useSyncExternalStore (see ./react.tsx).
 * Writes are async so a hosted implementation (Postgres in a Canadian region,
 * realtime, row-level access rules) can replace the on-device one without
 * touching screens. Writes return the saved row.
 *
 * The on-device implementation (./localStore.ts) holds every row. A hosted one
 * would hold only the rows its signed-in viewer is allowed to read.
 */
export interface StoreSnapshot {
  /** Bumped when the stored shape changes; older saved data is replaced by the seed. */
  version: number
  seededAt: IsoDateTime
  /** Demo clock. Read time only through `now()` in ./clock.ts. */
  clock: { dayOffset: number }
  mothers: readonly Mother[]
  nurses: readonly Nurse[]
  circle: readonly CircleMember[]
  checkIns: readonly CheckIn[]
  reports: readonly Report[]
  nurseActions: readonly NurseAction[]
  circleTasks: readonly CircleTask[]
  messages: readonly CircleMessage[]
  /** Presenter only: the demo scene this data was loaded from (src/data/scenes.ts). Absent after a reset. */
  scene?: SceneMarker
}

/**
 * A check-in: either a one-tap answer, or her guided answers (the rules then set the
 * status and result, folding in the single-check reports she finished during it).
 * The date defaults to today on the demo clock. One check-in per mother per day; a second replaces the first.
 */
export type NewCheckIn =
  | { motherId: string; answer: CheckInAnswer; date?: IsoDate }
  | { motherId: string; answers: DailyCheckInAnswers; reportIds?: string[]; date?: IsoDate }

export interface NewNurseAction {
  motherId: string
  nurseId: string
  kind: NurseAction['kind']
  reportId?: string
  note?: string
  noteToMother?: string
}

export interface NewCircleTask {
  motherId: string
  memberId: string
  createdBy: string
  /** Practical, no health details: "Drop off dinner today." */
  text: string
  dueAt?: IsoDateTime
}

export interface NewCircleMessage {
  motherId: string
  memberId: string
  reason: CircleMessage['reason']
  text: string
  taskId?: string
}

export interface NewCircleMember {
  motherId: string
  name: string
  relationship: CircleRelationship
  /** Fictional, display only. */
  phone: string
  /** Defaults to the most private choice: nobody nudged, nothing shared, no tasks. */
  consent?: Partial<CircleConsent>
}

export interface Store {
  getSnapshot(): StoreSnapshot
  subscribe(listener: () => void): () => void
  /** Current time on the demo clock. The only "now" screens should use. */
  now(): Date

  /** Her daily tap. Also sends any circle nudges her consent allows (see src/rules/checkInPattern.ts). */
  submitCheckIn(input: NewCheckIn): Promise<CheckIn>
  /** Mark a day with no answer as missed (a server job in real use). Also sends circle nudges. */
  recordMissedCheckIn(input: { motherId: string; date: IsoDate }): Promise<CheckIn>
  /** The rules run inside the store, so the saved outcome is always the one she was shown. */
  submitBleedingReport(input: { motherId: string; answers: BleedingAnswers }): Promise<BleedingReport>
  submitHeadacheReport(input: { motherId: string; answers: HeadacheAnswers }): Promise<HeadacheReport>
  submitIncisionReport(input: { motherId: string; answers: IncisionAnswers }): Promise<IncisionReport>
  /** She tapped the call button on the screen a report showed her. Keeps the first tap, so her nurse sees when she acted. */
  recordCallTapped(input: { reportId: string }): Promise<Report>
  /** The same for the call button on her check-in's result screen. */
  recordCheckInCallTapped(input: { checkInId: string }): Promise<CheckIn>

  addNurseAction(input: NewNurseAction): Promise<NurseAction>

  /** Nurse hands a practical task to someone she allowed to be asked. Also texts them the task. */
  addCircleTask(input: NewCircleTask): Promise<CircleTask>
  setCircleTaskStatus(input: { taskId: string; status: CircleTaskStatus }): Promise<CircleTask>
  sendCircleMessage(input: NewCircleMessage): Promise<CircleMessage>

  /** Her choices for one person in her circle. */
  updateCircleConsent(input: { memberId: string; consent: Partial<CircleConsent> }): Promise<CircleMember>
  /** She adds someone to her circle. Nothing is shared with them until she turns it on. */
  addCircleMember(input: NewCircleMember): Promise<CircleMember>
  /** She takes someone out of her circle. Their open tasks go back to the nurse; texts already sent stay. */
  removeCircleMember(input: { memberId: string }): Promise<CircleMember>
}

/** Presenter controls. Only the on-device demo store has these; a hosted store would not. */
export interface DemoControls {
  /** Back to the start of the demo story: seed data, clock at day 9. */
  reset(): Promise<void>
  /**
   * Move the demo clock forward one day. The day being closed is marked missed for
   * the lead mother if she did not check in (her circle is nudged if her consent
   * allows). Background mothers keep checking in as before, so the story stays on her.
   */
  advanceDay(): Promise<void>
  /**
   * Load a named demo scene: the start of one beat of the live demo, replayed through the
   * same store calls on a fresh seed and saved in one write, so every tab and frame lands on
   * it together. Each view then opens the scene's first screen (src/app/beats.ts).
   */
  loadScene(id: SceneId): Promise<void>
}

export type DemoStore = Store & DemoControls
