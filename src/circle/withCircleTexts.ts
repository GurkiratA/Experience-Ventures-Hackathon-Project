import type { DemoStore, StoreSnapshot } from '@/data'
import { CIRCLE_MESSAGE_TEMPLATES, checkInsFor, circleOf, motherById } from '@/data'
import { planNudges, type NudgeInput } from './nudges'
import { createStoreSender, type OutgoingText, type TextSender } from './sender'

/** Everything the nudge rules need about one mother, read from a snapshot. */
export function nudgeInputFor(s: StoreSnapshot, motherId: string): NudgeInput | null {
  const mother = motherById(s, motherId)
  if (!mother) return null
  return {
    mother,
    history: checkInsFor(s, motherId),
    members: circleOf(s, motherId),
    sent: s.messages.filter((m) => m.motherId === motherId),
  }
}

/**
 * Wraps the store so every circle text goes through one sender: nudges after a
 * check-in or a missed day, her nurse's nudge, and a welcome text when she adds someone.
 *
 * Pass a store created with `writesCircleTexts: false`, so the store itself writes none.
 * The texts are sent from the tab that made the change, after the change is saved:
 * a text that fails to send never loses her check-in, and the failure is logged by name.
 */
export function withCircleTexts(store: DemoStore, sender: TextSender = createStoreSender(store)): DemoStore {
  async function deliver(text: OutgoingText) {
    try {
      await sender.send(text)
    } catch (error) {
      console.error(`circle: could not send the "${text.reason}" text to circle member "${text.memberId}"`, error)
    }
  }

  async function sendDueNudges(motherIds: readonly string[]) {
    for (const motherId of motherIds) {
      const input = nudgeInputFor(store.getSnapshot(), motherId)
      if (!input) continue
      for (const text of planNudges(input).texts) await deliver(text)
    }
  }

  return {
    ...store,

    async submitCheckIn(input) {
      const saved = await store.submitCheckIn(input)
      await sendDueNudges([input.motherId])
      return saved
    },

    async recordMissedCheckIn(input) {
      const saved = await store.recordMissedCheckIn(input)
      await sendDueNudges([input.motherId])
      return saved
    },

    async advanceDay() {
      await store.advanceDay()
      await sendDueNudges(store.getSnapshot().mothers.map((m) => m.id))
    },

    async nudgeCircle(input) {
      const result = await store.nudgeCircle(input)
      const s = store.getSnapshot()
      const mother = motherById(s, input.motherId)
      const nurse = s.nurses.find((n) => n.id === input.nurseId)
      if (mother) {
        for (const member of result.recipients) {
          await deliver({
            motherId: mother.id,
            memberId: member.id,
            reason: 'nurse-nudge',
            text: CIRCLE_MESSAGE_TEMPLATES['nurse-nudge']({ mother, member, nurse, wording: input.wording }),
          })
        }
      }
      return result
    },

    async addCircleMember(input) {
      const member = await store.addCircleMember(input)
      const mother = motherById(store.getSnapshot(), member.motherId)
      if (mother) {
        await deliver({
          motherId: mother.id,
          memberId: member.id,
          reason: 'welcome',
          text: CIRCLE_MESSAGE_TEMPLATES.welcome({ mother, member, addedBy: input.addedBy }),
        })
      }
      return member
    },
  }
}
