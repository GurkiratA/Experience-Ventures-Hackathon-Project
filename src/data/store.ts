import type {
  BleedingAnswers,
  BleedingMeasurement,
  BleedingReport,
  CheckIn,
  CheckInAnswer,
  CircleConsent,
  CircleMember,
  CircleMessage,
  CircleRelationship,
  DailyCheckInAnswers,
  HeadacheAnswers,
  HeadacheReport,
  IncisionAnswers,
  IncisionReport,
  IsoDate,
  IsoDateTime,
  BirthType,
  Mother,
  Nurse,
  NurseAction,
  NurseMessage,
  NurseNudgeWording,
  Report,
  WatchItem,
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
  /** Texts to her circle (stand-in for real text messages). */
  messages: readonly CircleMessage[]
  /** "Ask your nurse": messages between each mother and her nurse, separate from circle texts. */
  nurseMessages: readonly NurseMessage[]
  /** Presenter only: the demo scene this data was loaded from (src/data/scenes.ts). Absent after a reset. */
  scene?: SceneMarker
  /**
   * Presenter only: her live data from an earlier beat, set aside while the beats in between
   * replace the shared data, so a later beat can pick it up again (`across` in ./scenes.ts).
   */
  carried?: CarriedSnapshot
}

/** A snapshot set aside between beats: everything but the presenter's own markers. */
export type CarriedSnapshot = Omit<StoreSnapshot, 'scene' | 'carried'> & { scene: SceneMarker }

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

export interface NewCircleMessage {
  motherId: string
  memberId: string
  reason: CircleMessage['reason']
  text: string
}

export interface NewCircleMember {
  motherId: string
  name: string
  relationship: CircleRelationship
  /** Fictional, display only. */
  phone: string
  /** Defaults to the most private choice: nobody nudged, nothing shared, the nurse texts nobody. */
  consent?: Partial<CircleConsent>
  /** Who added them; the welcome text says so. Defaults to her. */
  addedBy?: 'mother' | 'nurse'
}

/** What her nurse fills in at set-up. Under a minute: no hospital record is connected yet. */
export interface NewMother {
  name: string
  birthDate: IsoDate
  birthType: BirthType
  nurseId: string
  watch?: WatchItem[]
  note?: string
}

export interface NewNurseMessage {
  motherId: string
  from: NurseMessage['from']
  /** Required when `from` is "nurse". */
  nurseId?: string
  text: string
}

export interface NewCircleNudge {
  motherId: string
  nurseId: string
  wording: NurseNudgeWording
  /** Words on her phone about this nudge. Absent keeps it off her screen. */
  noteToMother?: string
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
  /**
   * The rules run inside the store, so the saved outcome is always the one she was shown.
   * `measurement` records how each answer was found (photo or by hand) and, if she chose, her photo.
   */
  submitBleedingReport(input: { motherId: string; answers: BleedingAnswers; measurement?: BleedingMeasurement }): Promise<BleedingReport>
  submitHeadacheReport(input: { motherId: string; answers: HeadacheAnswers }): Promise<HeadacheReport>
  submitIncisionReport(input: { motherId: string; answers: IncisionAnswers }): Promise<IncisionReport>
  /** She tapped the call button on the screen a report showed her. Keeps the first tap, so her nurse sees when she acted. */
  recordCallTapped(input: { reportId: string }): Promise<Report>
  /** The same for the call button on her check-in's result screen. */
  recordCheckInCallTapped(input: { checkInId: string }): Promise<CheckIn>

  addNurseAction(input: NewNurseAction): Promise<NurseAction>

  /** Her nurse sets her up at discharge. She is on the nurse's list at once; her phone opens from her link. */
  addMother(input: NewMother): Promise<Mother>
  /** Her nurse ticks (or unticks) that she was handed the printed card. */
  setCardHandedOver(input: { motherId: string; handedOver: boolean }): Promise<Mother>

  /** "Ask your nurse": one message from her or from her nurse. A person writes every message. */
  sendNurseMessage(input: NewNurseMessage): Promise<NurseMessage>
  /** She opened "Ask your nurse": her nurse's replies so far count as read. Writes nothing when none are unread. */
  markNurseMessagesRead(input: { motherId: string }): Promise<void>

  /**
   * "Nudge her circle": records the nurse's action and texts each person she allowed her
   * nurse to text one fixed line with no health details. Returns the action and who was texted.
   */
  nudgeCircle(input: NewCircleNudge): Promise<{ action: NurseAction; recipients: CircleMember[] }>
  sendCircleMessage(input: NewCircleMessage): Promise<CircleMessage>
  /** Someone in her circle tapped "I've checked on her" on a text. Keeps the first tap. */
  acknowledgeCircleMessage(input: { messageId: string }): Promise<CircleMessage>

  /** Her choices for one person in her circle. */
  updateCircleConsent(input: { memberId: string; consent: Partial<CircleConsent> }): Promise<CircleMember>
  /** She adds someone to her circle. Nothing is shared with them until she turns it on. */
  addCircleMember(input: NewCircleMember): Promise<CircleMember>
  /** She takes someone out of her circle. Texts already sent stay. */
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
   * Moving on from the beat before, when the live data already shows this start (she did it
   * live), the data stays and only the scene changes (SCENE_CONTINUES in ./scenes.ts).
   */
  loadScene(id: SceneId): Promise<void>
}

export type DemoStore = Store & DemoControls
