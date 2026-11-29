import type { LucideIcon } from 'lucide-react'
import { Bandage, ClipboardList, Droplet, Siren, Smile, Thermometer, Zap } from 'lucide-react'
import type { CheckIn, IsoDate, Mother, StatusTone } from '@/domain'
import { dayFor } from '@/data'
import { StatusDot, cx } from '@/ui'
import { AREA_TONE, type Area, type AreaStatus, toneOfCheckIn } from './nurseView'
import { nurseStrings as t } from './strings'

const a = t.areas

const ICONS: Record<Area, LucideIcon> = {
  mood: Smile,
  bleeding: Droplet,
  pain: Zap,
  incision: Bandage,
  fever: Thermometer,
  'right-now': Siren,
}

export interface AreasProps {
  mother: Mother
  today: IsoDate
  areas: readonly AreaStatus[]
  /** The check-in the areas come from: her latest answered one. */
  checkIn?: CheckIn
}

/**
 * "Right now": one compact row of her areas (mood, bleeding, pain or headache, incision after a
 * C-section, fever), each okay, watch or needs you with the shared status dot, so a nurse sees in
 * one glance which one is the issue. Okay stays quiet; red only for contact now and 911.
 * A one-tap check-in has no areas: its status shows alone.
 */
export function Areas({ mother, today, areas, checkIn }: AreasProps) {
  const fromToday = !checkIn || checkIn.date === today
  return (
    <section aria-labelledby="nurse-areas-heading" className="flex flex-col gap-1.5">
      <h3 id="nurse-areas-heading" className="text-small font-semibold text-muted">
        {fromToday ? a.heading : a.fromDay(dayFor(mother, checkIn.date))}
      </h3>
      <ul className="flex flex-wrap gap-2">
        {areas.length > 0 ? (
          areas.map(({ area, level }) => (
            <Tile key={area} icon={ICONS[area]} name={a.name[area]} word={a.level[level]} tone={AREA_TONE[level]} quiet={level === 'okay'} grow />
          ))
        ) : checkIn ? (
          <Tile icon={ClipboardList} name={t.happened.checkIn} word={t.checkIn[checkIn.status]} tone={toneOfCheckIn(checkIn.status)} quiet={checkIn.status === 'fine'} />
        ) : (
          <Tile icon={ClipboardList} name={t.happened.checkIn} word={a.noCheckIn} tone="missed" quiet />
        )}
      </ul>
    </section>
  )
}

function Tile({ icon: Icon, name, word, tone, quiet, grow = false }: { icon: LucideIcon; name: string; word: string; tone: StatusTone; quiet: boolean; grow?: boolean }) {
  return (
    <li
      data-area-tone={tone}
      className={cx('flex min-h-14 items-center rounded-tile border bg-card px-3 py-2', grow && 'flex-auto', quiet ? 'border-line' : 'border-ink shadow-soft')}
    >
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1.5 text-small text-muted">
          <Icon aria-hidden="true" size={14} className="shrink-0" />
          <span className="whitespace-nowrap">{name}</span>
        </span>
        <span className={cx('flex items-center gap-1.5 text-body leading-tight font-semibold whitespace-nowrap', quiet && 'font-normal')}>
          <span className="sr-only">: </span>
          <StatusDot tone={tone} size="sm" label="" />
          {word}
        </span>
      </span>
    </li>
  )
}
