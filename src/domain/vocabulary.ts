/**
 * Fixed vocabulary shared by every screen and the printed card.
 * Change a value here and every screen, rule and the card must change with it.
 * Each list is also exported as a readonly array so screens can render options
 * in the agreed order without retyping them.
 */

/** Daily check-in answer. "missed" is recorded when a day passes with no answer. */
export const CHECK_IN_ANSWERS = ['fine', 'not-sure', 'not-fine'] as const
export type CheckInAnswer = (typeof CHECK_IN_ANSWERS)[number]
export type CheckInStatus = CheckInAnswer | 'missed'

/** Largest clot, against the real-size outlines on the printed card: measured from a photo beside the card or matched by hand. */
export const CLOT_SIZES = ['none', 'pea', 'grape', 'loonie', 'egg-or-bigger'] as const
export type ClotSize = (typeof CLOT_SIZES)[number]

/** How full the pad is, matched against the pad pictures on the card. */
export const PAD_FILLS = ['light', 'medium', 'soaked'] as const
export type PadFill = (typeof PAD_FILLS)[number]

/** How long the pad has been on ("when did you put it on?"). */
export const TIMES_ON_PAD = ['under-1-hour', '1-to-2-hours', 'longer'] as const
export type TimeOnPad = (typeof TIMES_ON_PAD)[number]

/** "Any of these right now?" One answer; if both apply, either gives the same outcome. */
export const RIGHT_NOW = ['fainted-or-nearly', 'heart-racing', 'neither'] as const
export type RightNow = (typeof RIGHT_NOW)[number]

/** Headache flow answers (three taps). Wording comes from the PCMCH patient sheet; see src/rules/sources.ts. */
export const YES_NO_NOT_SURE = ['yes', 'no', 'not-sure'] as const
export type YesNoNotSure = (typeof YES_NO_NOT_SURE)[number]

export const PAIN_RELIEF = ['helped', 'did-not-help', 'not-tried'] as const
export type PainRelief = (typeof PAIN_RELIEF)[number]

/**
 * What a rule tells the mother. Never a diagnosis.
 * - okay: no published warning sign was met by these answers
 * - not-sure: the answers need a nurse to look; nothing urgent is shown
 * - contact-care-team: a published warning sign was met ("contact your care team now")
 * - call-911: a published 911 sign was met, shown immediately
 */
export const RULE_OUTCOMES = ['okay', 'not-sure', 'contact-care-team', 'call-911'] as const
export type RuleOutcome = (typeof RULE_OUTCOMES)[number]

/**
 * The one visual status scale (status dot, nurse list, history).
 * sage = okay, apricot = not-sure, plum = not-okay, hollow ring = missed, red = urgent.
 * urgent covers both "contact your care team now" and "call 911".
 */
export const STATUS_TONES = ['okay', 'not-sure', 'not-okay', 'missed', 'urgent'] as const
export type StatusTone = (typeof STATUS_TONES)[number]
