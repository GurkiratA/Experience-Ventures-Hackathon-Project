import { createPhoneLink, type PhoneLink } from './relayClient'
import type { RelayRole } from './relayProtocol'

/** The phone's one address: Maya's bleeding check at the photo step, full screen. */
export const PHONE_ENTRY_PATH = '/phone'
/** The presenter's panel with the QR code, on its own. */
export const PHONE_PANEL_PATH = '/demo/phone'
/** Where the phone entry lands. After the result, "Home" takes her to /mother. */
export const PHONE_START_PATH = '/mother/bleeding'
/** How long a page waits for the relay's demo before it shows its own copy. */
export const RELAY_WAIT_MS = 1500

/** Remembered for this tab, so the phone stays the phone as she moves between screens. */
const ROLE_KEY = 'pcm.phone-link.role'
/** Her answers in progress (src/mother/useSessionDraft.ts); a fresh scan of the code starts clean. */
const MOTHER_DRAFT_PREFIX = 'vela.mother.'

/** The relay runs only in the dev server's phone mode (`npm run phone`); never in `npm run dev` or a build. */
export const phoneLinkEnabled = import.meta.env.MODE === 'phone'

let current: PhoneLink | null = null

/** This page's phone link, or null when there is none (not phone mode, or inside a /demo frame). */
export function phoneLink(): PhoneLink | null {
  return current
}

/**
 * Called once before the app renders. Opening the phone entry marks this tab as the phone
 * and moves it to the photo step. In phone mode, the top-level page then joins the relay;
 * /demo frames do not, since they hear the projector page's changes through the store.
 */
export function startPhoneLink(): PhoneLink | null {
  const role = takeRole()
  if (!phoneLinkEnabled || window.top !== window.self) return null
  current = createPhoneLink({ role })
  return current
}

function takeRole(): RelayRole {
  try {
    if (window.location.pathname === PHONE_ENTRY_PATH) {
      window.sessionStorage.setItem(ROLE_KEY, 'phone')
      clearDrafts()
      window.history.replaceState(null, '', PHONE_START_PATH)
    }
    return window.sessionStorage.getItem(ROLE_KEY) === 'phone' ? 'phone' : 'laptop'
  } catch {
    // Storage blocked: still open the photo step, and count this tab as the phone for this load.
    if (window.location.pathname === PHONE_ENTRY_PATH) {
      window.history.replaceState(null, '', PHONE_START_PATH)
      return 'phone'
    }
    return 'laptop'
  }
}

function clearDrafts() {
  const keys = Array.from({ length: window.sessionStorage.length }, (_, i) => window.sessionStorage.key(i))
  for (const key of keys) if (key?.startsWith(MOTHER_DRAFT_PREFIX)) window.sessionStorage.removeItem(key)
}
