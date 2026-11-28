import type { CircleMessage, CircleMessageReason } from '@/domain'
import type { Store } from '@/data'

/** One text to one person in her circle. No health details, no answers. */
export interface OutgoingText {
  motherId: string
  memberId: string
  reason: CircleMessageReason
  text: string
  taskId?: string
}

/**
 * The one way a text leaves Vela for her circle. Every circle text goes through
 * a sender: nudges, task texts and welcome texts (see ./withCircleTexts.ts).
 * A real text-message provider implements this same interface later.
 */
export interface TextSender {
  send(text: OutgoingText): Promise<CircleMessage>
}

/**
 * Stand-in sender: nothing leaves the device. The text is written to the store,
 * so it shows on the helper's phone (/circle) as a plain text thread.
 */
export function createStoreSender(store: Pick<Store, 'sendCircleMessage'>): TextSender {
  return {
    send: (text) => store.sendCircleMessage(text),
  }
}
