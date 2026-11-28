import { ArrowRight, Heart, LayoutGrid, MonitorSmartphone, Projector, Smartphone, Stethoscope } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Card } from '@/ui'
import { DemoControls } from './DemoControls'
import { appStrings } from './strings'
import { usePageTitle } from './usePageTitle'

const h = appStrings.home

const views: { to: string; icon: LucideIcon; title: string; detail: string }[] = [
  { to: '/mother', icon: Smartphone, ...h.views.mother },
  { to: '/nurse', icon: Stethoscope, ...h.views.nurse },
  { to: '/circle', icon: Heart, ...h.views.circle },
  { to: '/demo', icon: Projector, ...h.views.demo },
  { to: '/gallery', icon: LayoutGrid, ...h.views.gallery },
]

/** `/`: the presenter picks a view and drives the demo clock. */
export function PresenterHome() {
  usePageTitle()
  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-8 px-4 py-10 font-body text-ink sm:px-6">
      <header className="flex flex-col gap-3">
        <p className="flex items-center gap-2 text-body text-muted">
          <MonitorSmartphone aria-hidden="true" size={18} />
          {appStrings.productName}
        </p>
        <h1 className="font-heading text-title">{h.title}</h1>
        <p className="max-w-prose text-body text-muted">{h.intro}</p>
      </header>

      <nav aria-label={h.title}>
        <ul className="grid gap-4 sm:grid-cols-2">
          {views.map(({ to, icon: Icon, title, detail }) => (
            <li key={to}>
              <Link
                to={to}
                className="flex min-h-tile items-center gap-4 rounded-tile border border-line bg-card px-5 py-4 shadow-soft transition-[filter] hover:brightness-[.98]"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ground text-ink">
                  <Icon aria-hidden="true" size={24} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-heading text-lead">{title}</span>
                  <span className="text-small text-muted">{detail}</span>
                </span>
                <ArrowRight aria-hidden="true" size={20} className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Card title={appStrings.controls.title}>
        <DemoControls />
      </Card>

      <footer className="text-small text-muted">{appStrings.fictional}</footer>
    </main>
  )
}
