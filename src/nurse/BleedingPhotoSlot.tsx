import type { BleedingReport } from '@/domain'

/**
 * The place in "What happened" for a bleeding report's measured photo (the pad or clot
 * photographed beside the printed card). Owned by the photo feature (src/scan/): replace
 * this body with the measured-photo block. Renders nothing until then.
 */
export function BleedingPhotoSlot(_props: { report: BleedingReport }) {
  return null
}
