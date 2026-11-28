/**
 * One calm, literal lucide icon per vocabulary value, so every answer shows an
 * icon as well as a word. Clot sizes use ClotSizeGlyph instead (size is drawn, not named).
 * Icons are decorative next to their word: render them with aria-hidden.
 */
import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  Brain,
  Check,
  CircleCheck,
  CircleDashed,
  CircleQuestionMark,
  Clock,
  CloudLightning,
  Droplet,
  Droplets,
  Frown,
  HeartCrack,
  HeartPulse,
  Hourglass,
  Meh,
  Phone,
  ShieldAlert,
  Siren,
  Smile,
  Snowflake,
  Thermometer,
  ThumbsDown,
  ThumbsUp,
  Timer,
  Waves,
  Wind,
  X,
  Zap,
} from 'lucide-react'
import type {
  BleedingTrend,
  CheckInStatus,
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

export const checkInIcons: Record<CheckInStatus, LucideIcon> = {
  fine: Smile,
  'not-sure': Meh,
  'not-fine': Frown,
  missed: CircleDashed,
}

export const padFillIcons: Record<PadFill, LucideIcon> = {
  light: Droplet,
  medium: Droplets,
  soaked: Waves,
}

export const timeOnPadIcons: Record<TimeOnPad, LucideIcon> = {
  'under-1-hour': Timer,
  '1-to-2-hours': Clock,
  longer: Hourglass,
}

export const rightNowIcons: Record<RightNow, LucideIcon> = {
  'fainted-or-nearly': Activity,
  'heart-racing': HeartPulse,
  neither: Check,
}

export const yesNoNotSureIcons: Record<YesNoNotSure, LucideIcon> = {
  yes: Check,
  no: X,
  'not-sure': CircleQuestionMark,
}

export const painReliefIcons: Record<PainRelief, LucideIcon> = {
  helped: ThumbsUp,
  'did-not-help': ThumbsDown,
  'not-tried': CircleDashed,
}

export const feelingIcons: Record<Feeling, LucideIcon> = {
  good: Smile,
  'low-or-worried': Meh,
  'very-sad-or-anxious': Frown,
}

export const bleedingTrendIcons: Record<BleedingTrend, LucideIcon> = {
  lighter: Droplet,
  same: Droplets,
  heavier: Waves,
}

export const newPainIcons: Record<NewPain, LucideIcon> = {
  none: Check,
  headache: Brain,
  belly: Zap,
}

export const incisionLookIcons: Record<IncisionLook, LucideIcon> = {
  fine: Check,
  off: CircleQuestionMark,
}

export const feverIcons: Record<FeverAnswer, LucideIcon> = {
  no: X,
  '38-or-higher': Thermometer,
  'chills-or-unwell': Snowflake,
  'not-sure': CircleQuestionMark,
}

export const emergencySignIcons: Record<EmergencySign, LucideIcon> = {
  'chest-pain': HeartCrack,
  'hard-to-breathe': Wind,
  'thoughts-of-harm': CloudLightning,
  'feel-unsafe': ShieldAlert,
  none: Check,
}

export const outcomeIcons: Record<RuleOutcome, LucideIcon> = {
  okay: CircleCheck,
  'not-sure': CircleQuestionMark,
  'contact-care-team': Phone,
  'call-911': Siren,
}

export const toneIcons: Record<StatusTone, LucideIcon> = {
  okay: CircleCheck,
  'not-sure': CircleQuestionMark,
  'not-okay': Frown,
  missed: CircleDashed,
  urgent: Phone,
}
