/**
 * When the opening screen plays: once per app open, only when the app opens on
 * her home screen. A link straight into a check or an urgent screen skips it, so
 * nothing ever stands between her and "Call 911". Never between screens.
 */
let openedThisLoad = false

/** Home is /mother, with or without a trailing slash. */
export function isMotherHomePath(pathname: string): boolean {
  return pathname === '/mother' || pathname === '/mother/'
}

export function shouldPlaySplash(pathname: string): boolean {
  return !openedThisLoad && isMotherHomePath(pathname)
}

/** Called once the mother's app has mounted, whatever screen it opened on. */
export function markAppOpened(): void {
  openedThisLoad = true
}

/** Tests only: start again as if the page had just loaded. */
export function resetSplashGateForTests(): void {
  openedThisLoad = false
}

/** Timings in ms. Full: the boat sails off, a wave rises, the screen fades. Reduced motion: the still mark, then a fade. */
export const SPLASH_TIMING = {
  full: 1800,
  reducedHold: 450,
  reducedFade: 400,
} as const
