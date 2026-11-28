/**
 * One calm, literal lucide icon per vocabulary value, so every answer shows an
 * icon as well as a word. Clot sizes use ClotSizeGlyph instead (size is drawn, not named).
 * Icons are decorative next to their word: render them with aria-hidden.
 */
import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  Check,
  CircleCheck,
  CircleDashed,
  CircleQuestionMark,
  Clock,
  Droplet,
  Droplets,
  Frown,
  HeartPulse,
  Hourglass,
  Meh,
  Phone,
  Siren,
  Smile,
  ThumbsDown,
  ThumbsUp,
  Timer,
  Waves,
  X,
} from 'lucide-react'
import type {
  CheckInStatus,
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
