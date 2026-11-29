import type { LucideIcon } from 'lucide-react'
import { Brain, ClipboardList, Droplet, Scissors } from 'lucide-react'

const KIND_ICONS: Record<string, LucideIcon> = { bleeding: Droplet, headache: Brain, incision: Scissors }

/** The icon a report goes by on the nurse screen. A kind added later gets a plain clipboard. */
export function reportIcon(kind: string): LucideIcon {
  return KIND_ICONS[kind] ?? ClipboardList
}
