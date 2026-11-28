/**
 * Every user-facing word the shared UI components need, in one place so it can
 * be translated later. Plain short words, sentence case. Maps over the fixed
 * vocabulary are typed Record<VocabType, string>, so a missing label is a type error.
 */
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
  StatusTone,
  TimeOnPad,
  YesNoNotSure,
} from '@/domain'

export type ThemeMode = 'auto' | 'day' | 'night'

const checkIn: Record<CheckInStatus, string> = {
  fine: 'Fine',
  'not-sure': 'Not sure',
  'not-fine': 'Not fine',
  missed: 'Missed',
}

const clotSize: Record<ClotSize, string> = {
  none: 'None',
  pea: 'Pea',
  grape: 'Grape',
  loonie: 'Loonie',
  'egg-or-bigger': 'Egg or bigger',
}

const padFill: Record<PadFill, string> = {
  light: 'Light',
  medium: 'Medium',
  soaked: 'Soaked',
}

const timeOnPad: Record<TimeOnPad, string> = {
  'under-1-hour': 'Less than 1 hour',
  '1-to-2-hours': '1 to 2 hours',
  longer: 'Longer',
}

const rightNow: Record<RightNow, string> = {
  'fainted-or-nearly': 'Fainted or nearly fainted',
  'heart-racing': 'Heart racing',
  neither: 'Neither',
}

const yesNoNotSure: Record<YesNoNotSure, string> = {
  yes: 'Yes',
  no: 'No',
  'not-sure': 'Not sure',
}

const painRelief: Record<PainRelief, string> = {
  helped: 'Helped',
  'did-not-help': "Didn't help",
  'not-tried': "Haven't tried",
}

/** Daily check-in answers: an icon plus one to four words each. */
const feeling: Record<Feeling, string> = {
  good: 'Good',
  'low-or-worried': 'Low or worried',
  'very-sad-or-anxious': 'Very sad or anxious',
}

const bleedingTrend: Record<BleedingTrend, string> = {
  lighter: 'Getting lighter',
  same: 'About the same',
  heavier: 'Heavier or clots',
}

const newPain: Record<NewPain, string> = {
  none: 'No',
  headache: 'Headache',
  belly: 'Strong belly pain',
}

const incisionLook: Record<IncisionLook, string> = {
  fine: 'Looks fine',
  off: 'Something’s off',
}

const fever: Record<FeverAnswer, string> = {
  no: 'No',
  '38-or-higher': '38°C or higher',
  'chills-or-unwell': 'Chills or very unwell',
  'not-sure': 'Not sure',
}

const emergencySign: Record<EmergencySign, string> = {
  'chest-pain': 'Chest pain',
  'hard-to-breathe': 'Hard to breathe',
  'thoughts-of-harm': 'Thoughts of harm',
  'feel-unsafe': 'I feel unsafe',
  none: 'None of these',
}

const outcome: Record<RuleOutcome, string> = {
  okay: 'Okay',
  'not-sure': 'Not sure',
  'contact-care-team': 'Contact your care team now',
  'call-911': 'Call 911',
}

const tone: Record<StatusTone, string> = {
  okay: 'Okay',
  'not-sure': 'Not sure',
  'not-okay': 'Not okay',
  missed: 'Missed',
  urgent: 'Contact now',
}

const themeMode: Record<ThemeMode, string> = {
  auto: 'Auto',
  day: 'Day',
  night: 'Night',
}

export const strings = {
  checkIn,
  clotSize,
  padFill,
  timeOnPad,
  rightNow,
  yesNoNotSure,
  painRelief,
  feeling,
  bleedingTrend,
  newPain,
  incisionLook,
  fever,
  emergencySign,
  outcome,
  tone,
  theme: {
    mode: themeMode,
    /** Screen-reader prefix before the visible mode word on the toggle. */
    togglePrefix: 'Theme:',
    toggleHint: 'Change between day, night and auto',
  },
  answerTile: {
    selected: 'Selected',
  },
  careTeam: {
    title: 'Your care team',
  },
  weekBar: {
    /** e.g. "Day 9 · week 2 of 6". */
    label: (day: number, week: number, totalWeeks: number): string =>
      day > totalWeeks * 7 ? `Day ${day} · past week ${totalWeeks}` : `Day ${day} · week ${week} of ${totalWeeks}`,
  },
  urgent: {
    back: 'Go back',
  },
} as const
