import type {
  BleedingTrend,
  CheckInStatus,
  ClotSize,
  EmergencySign,
  Feeling,
  FeverAnswer,
  IncisionLook,
  NewPain,
  PadFill,
  PainRelief,
  RightNow,
  RuleOutcome,
  TimeOnPad,
  WatchItem,
  YesNoNotSure,
} from './vocabulary'

/** ISO 8601 timestamp, e.g. "2026-11-28T21:04:00.000Z". */
export type IsoDateTime = string
/** Local calendar day, "YYYY-MM-DD". */
export type IsoDate = string

export type MotherId = string
export type NurseId = string
export type CircleMemberId = string

export type BirthType = 'vaginal' | 'c-section'

/** A mother followed for the six weeks after discharge. Fictional data only. */
export interface Mother {
  id: MotherId
  /** Display name, first name and initial: "Maya R." */
  name: string
  birthDate: IsoDate
  birthType: BirthType
  dischargeDate: IsoDate
  nurseId: NurseId
  /** Things her nurse asked to watch, ticked at set-up ("Blood pressure"). Shown to the nurse only. */
  watch?: WatchItem[]
  /** Her nurse's set-up note. Shown to the nurse only. */
  note?: string
  /** When her nurse set her up in Vela (absent for seed mothers). */
  setUpAt?: IsoDateTime
  /** Her nurse ticked that she was handed the printed bleeding card. */
  cardHandedOver?: boolean
}

export interface Nurse {
  id: NurseId
  /** "Priya" */
  name: string
  /** Local time she reads overnight check-ins by, "HH:mm" (care-team sheet: "reads by 9 a.m."). */
  readsBy: string
}

export type CircleRelationship = 'partner' | 'parent' | 'friend' | 'volunteer' | 'other'

/**
 * The mother's choices for one person in her circle. She can change them at any time.
 * Helpers never see her answers, reports or outcomes; texts to them carry no health details.
 */
export interface CircleConsent {
  /** Gets a text when she misses check-ins ("Sam, if you go quiet"). */
  nudgeIfQuiet: boolean
  /** Sees whether she checked in today. Never what she answered. */
  seesCheckInStatus: boolean
  /** Gets a gentle note after a run of low check-ins. Off unless she turns it on. Never worded as a diagnosis. */
  shareMood: boolean
  /** Her nurse may text this person a short nudge ("Can you look in on Maya today?"). No health details. */
  canBeAskedToHelp: boolean
}

export interface CircleMember {
  id: CircleMemberId
  motherId: MotherId
  name: string
  relationship: CircleRelationship
  /** Fictional, display only. No real messages are sent. */
  phone: string
  consent: CircleConsent
}

export interface CheckIn {
  id: string
  motherId: MotherId
  /** The local day this check-in is for. One per mother per day. */
  date: IsoDate
  status: CheckInStatus
  /** When she answered. Absent for missed days. */
  answeredAt?: IsoDateTime
  /** Her answers to the guided daily check-in. Absent for missed days and for a one-tap answer. */
  answers?: DailyCheckInAnswers
  /** What the rules returned for those answers, single checks included; `status` summarises it. */
  result?: RuleResult
  /** The single-check reports (bleeding, headache, incision) she finished during this check-in. */
  reportIds?: string[]
  /** When she first tapped the call button on this check-in's result screen. Absent until she taps it. */
  callTappedAt?: IsoDateTime
}

/**
 * Answers from the guided daily check-in, one question per screen. Only `feeling` is
 * always there: a question is absent when it does not apply (incision after a vaginal
 * birth) or when a 911 result ended the check-in before it was asked.
 */
export interface DailyCheckInAnswers {
  feeling: Feeling
  bleeding?: BleedingTrend
  pain?: NewPain
  incision?: IncisionLook
  fever?: FeverAnswer
  rightNow?: EmergencySign
}

/** Answers from the bleeding flow, matched against the printed card. */
export interface BleedingAnswers {
  clot: ClotSize
  /** null when she reports a clot only and shows no pad. */
  pad: { fill: PadFill; timeOnPad: TimeOnPad } | null
  rightNow: RightNow
}

/** Answers from the three-tap headache flow. */
export interface HeadacheAnswers {
  /** "Is it sudden or very bad, worse than usual or different from your usual headaches?" */
  worseThanUsual: YesNoNotSure
  /** "Has your vision changed suddenly? Blurred, spots, flashing lights or losing part of what you see." */
  visionChanged: YesNoNotSure
  /** "Did Tylenol or Advil help?" */
  painRelief: PainRelief
}

/** Why a rule gave its outcome: the published wording it measured against, and where that wording comes from. */
export interface RuleReason {
  ruleId: string
  /** Plain words from the source, shown to the nurse and quotable to the mother. Never a diagnosis. */
  text: string
  sourceId: string
}

export interface RuleResult {
  outcome: RuleOutcome
  /** Every rule that matched, most urgent first. Empty when the outcome is okay. */
  reasons: RuleReason[]
}

interface ReportBase {
  id: string
  motherId: MotherId
  submittedAt: IsoDateTime
  /** What the rules returned when she submitted, kept so the nurse sees exactly what she was shown. */
  result: RuleResult
  /**
   * When she first tapped the call button on the screen this report showed her
   * ("Call your care team" or "Call 911"). Absent until she taps it. The app knows
   * only the tap; the call itself happens on her phone.
   */
  callTappedAt?: IsoDateTime
}

/** Where one bleeding answer came from: measured from a photo (kept or changed by her), or picked by hand. */
export type AnswerOrigin = 'photo' | 'photo-changed' | 'hand'

export interface PhotoPoint {
  x: number
  y: number
}

/**
 * Her photo of the clot or pad beside the card, shrunk to about 100 KB or less.
 * Kept only when she chose "Send with photo".
 */
export interface BleedingPhoto {
  /** JPEG data URL. */
  dataUrl: string
  width: number
  height: number
  /** The measured outlines drawn on it, in this photo's pixels: the clot, or the pad then its stain. */
  outlines: PhotoPoint[][]
  /** The clot's longest width as a line, in this photo's pixels. */
  widthLine?: [PhotoPoint, PhotoPoint]
}

/** What a photo beside the card measured, before she confirmed or changed it. */
export type PhotoMeasure =
  | {
      kind: 'clot'
      size: ClotSize
      /** Longest width on the table, mm. */
      longestMm: number
      /** The clot's outline in mm, centred on 0,0, for drawing beside the card's outlines. */
      outlineMm: PhotoPoint[]
      /** Too close to a step edge to be sure: the step on the other side of it from size. */
      closeTo?: ClotSize
    }
  | {
      kind: 'pad'
      fill: PadFill
      /** Stained share of the pad, 0 to 1. */
      share: number
      /** Too close to a cut-off to be sure: the picture on the other side of it from fill. */
      closeTo?: PadFill
    }

/** How the bleeding answers were found. Absent on reports from before photo measuring. */
export interface BleedingMeasurement {
  /** What she checked: a clot or her pad. */
  checked: 'clot' | 'pad'
  /** Per answer: from the photo or by hand, and whether she changed a measured value. */
  origin: {
    clot?: AnswerOrigin
    padFill?: AnswerOrigin
    timeOnPad?: AnswerOrigin
    rightNow: AnswerOrigin
  }
  /** What the photo measured. Absent when she answered by hand. */
  measured?: PhotoMeasure
  /** Her photo with the outline. Present only when she chose "Send with photo". */
  photo?: BleedingPhoto
}

export interface BleedingReport extends ReportBase {
  kind: 'bleeding'
  answers: BleedingAnswers
  measurement?: BleedingMeasurement
}

export interface HeadacheReport extends ReportBase {
  kind: 'headache'
  answers: HeadacheAnswers
}

/** Answers from the three-question incision check (C-section). */
export interface IncisionAnswers {
  /** "Is it red, swollen or warm?" */
  redSwollenOrWarm: YesNoNotSure
  /** "Is it leaking or opening?" */
  leakingOrOpening: YesNoNotSure
  /** "Is the pain getting worse?" */
  painWorse: YesNoNotSure
}

export interface IncisionReport extends ReportBase {
  kind: 'incision'
  answers: IncisionAnswers
}

export type Report = BleedingReport | HeadacheReport | IncisionReport
export type ReportKind = Report['kind']

export type NurseActionKind = 'reviewed' | 'called' | 'messaged' | 'booked-visit' | 'sent-in' | 'nudged-circle'

export interface NurseAction {
  id: string
  motherId: MotherId
  nurseId: NurseId
  kind: NurseActionKind
  at: IsoDateTime
  /** The report this action answers, if any. */
  reportId?: string
  /** Nurse-only note. Never shown to the mother or her circle. */
  note?: string
  /** What the mother sees about this action on her phone ("Priya will call you before 9 p.m."). */
  noteToMother?: string
}

export type CircleMessageReason = 'missed-check-ins' | 'low-mood-run' | 'nurse-nudge' | 'welcome'

/** A text to someone in her circle. In this prototype it is shown on screen, never sent. */
export interface CircleMessage {
  id: string
  motherId: MotherId
  memberId: CircleMemberId
  at: IsoDateTime
  reason: CircleMessageReason
  text: string
  /** When the person tapped "I've checked on her" for this text. Her nurse sees it. */
  acknowledgedAt?: IsoDateTime
}

/** One message between a mother and her nurse ("Ask your nurse"). A person writes every one; nothing is generated. */
export interface NurseMessage {
  id: string
  motherId: MotherId
  from: 'mother' | 'nurse'
  /** The nurse who wrote it, when `from` is "nurse". */
  nurseId?: NurseId
  text: string
  at: IsoDateTime
  /** Nurse messages only: when she first opened "Ask your nurse" after it arrived. Unset means unread. */
  readAt?: IsoDateTime
}
