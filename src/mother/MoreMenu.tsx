import type { LucideIcon } from 'lucide-react'
import { ChevronRight, Ellipsis, IdCard, Users } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { IN_APP } from './flowNav'
import { useMother } from './motherContext'
import { motherStrings as t } from './strings'

/** One quiet "More" button in the home header: My circle and the recent-birth summary for the ER live behind it. */
export function MoreMenu() {
  const { to } = useMother()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onPointer = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-tap items-center gap-2 rounded-button px-3 text-lead font-semibold text-muted hover:bg-card"
      >
        <Ellipsis aria-hidden="true" size={24} />
        {t.more.button}
      </button>
      {open && (
        <nav id={panelId} aria-label={t.more.button} className="absolute top-full right-0 z-40 mt-2 flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-1 rounded-tile bg-card p-2 shadow-soft">
          <MenuLink to={to('/mother/circle')} icon={Users} label={t.more.circle} />
          <MenuLink to={to('/mother/er')} icon={IdCard} label={t.more.recentBirth} />
        </nav>
      )}
    </div>
  )
}

function MenuLink({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link
      to={to}
      state={IN_APP}
      className="flex min-h-tap items-center gap-3 rounded-button px-3 py-2 text-lead font-semibold text-ink no-underline hover:bg-ground"
    >
      <Icon aria-hidden="true" size={24} className="shrink-0" />
      <span className="min-w-0 flex-1">{label}</span>
      <ChevronRight aria-hidden="true" size={22} className="shrink-0 text-muted" />
    </Link>
  )
}
