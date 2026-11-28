import type { BleedingReport } from '@/domain'
import { BleedingMeasureBlock } from '@/scan/NurseBleedingMeasure'

/**
 * The place in "What happened" for a bleeding report's measured photo (the pad or clot
 * photographed beside the printed card). The block itself is the photo feature's
 * (src/scan/NurseBleedingMeasure.tsx).
 */
export function BleedingPhotoSlot({ report }: { report: BleedingReport }) {
  return <BleedingMeasureBlock report={report} />
}
