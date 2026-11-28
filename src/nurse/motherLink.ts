/**
 * Her own link, made at set-up: `/m/<code>` opens her phone view (`/mother?mother=<id>`).
 * The code is her id without the "mother-" prefix, so it stays short enough to read aloud.
 */
export function motherLinkPath(motherId: string): string {
  return `/m/${encodeURIComponent(motherId.replace(/^mother-/, ''))}`
}

export function motherIdFromCode(code: string): string {
  return code.startsWith('mother-') ? code : `mother-${code}`
}

/** Where her link lands: her own phone view. */
export function motherPhonePath(code: string): string {
  return `/mother?mother=${encodeURIComponent(motherIdFromCode(code))}`
}
