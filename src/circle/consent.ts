import type { LucideIcon } from 'lucide-react'
import { Bell, Eye, HandHelping, Heart, MessageCircleHeart, MessageSquareText, Smile, UserRound, UsersRound } from 'lucide-react'
import type { CircleConsent, CircleRelationship } from '@/domain'

export type ConsentKey = keyof CircleConsent

/** Her four choices for each person, in the order she sees them, with the URL slug of each choice screen. */
export const CONSENT_CHOICES: readonly { key: ConsentKey; slug: string; icon: LucideIcon }[] = [
  { key: 'nudgeIfQuiet', slug: 'quiet', icon: Bell },
  { key: 'canBeAskedToHelp', slug: 'help', icon: MessageSquareText },
  { key: 'seesCheckInStatus', slug: 'check-in', icon: Eye },
  { key: 'shareMood', slug: 'hard-days', icon: MessageCircleHeart },
]

export function choiceBySlug(slug: string | undefined) {
  return CONSENT_CHOICES.find((c) => c.slug === slug)
}

export const RELATIONSHIPS: readonly CircleRelationship[] = ['partner', 'parent', 'friend', 'volunteer', 'other']

export const relationshipIcons: Record<CircleRelationship, LucideIcon> = {
  partner: Heart,
  parent: UsersRound,
  friend: Smile,
  volunteer: HandHelping,
  other: UserRound,
}
