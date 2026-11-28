import { useState } from 'react'
import { Logo, useTheme } from '@/ui'
import { DemoControls } from './DemoControls'
import { appStrings } from './strings'
import { usePageTitle } from './usePageTitle'

const d = appStrings.demo

function Frame({ src, title, phone }: { src: string; title: string; phone?: boolean }) {
  return (
    <figure className={phone ? 'flex w-[390px] shrink-0 flex-col gap-2' : 'flex min-w-[640px] flex-1 flex-col gap-2'}>
      <figcaption className="px-2 font-heading text-lead text-ink">{title}</figcaption>
      <iframe
        src={src}
        title={title}
        className={
          phone
            ? 'h-[780px] w-[390px] rounded-card border-8 border-sheet bg-ground shadow-soft'
            : 'h-[780px] w-full rounded-tile border border-line bg-ground shadow-soft'
        }
      />
    </figure>
  )
}

/**
 * `/demo`: the projector view. Each pane is the real route in its own frame, so the
 * three views talk only through the store, exactly as three separate devices would.
 */
export function DemoWall() {
  usePageTitle(appStrings.home.views.demo.title)
  // Frames start in this page's theme; later toggles reach them through the storage event.
  const { mode } = useTheme()
  const [initialMode] = useState(mode)
  const q = `?frame=1&theme=${initialMode}`
  return (
    <main className="flex min-h-dvh flex-col gap-4 px-4 py-4 font-body text-ink">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1>
          <Logo height={36} />
        </h1>
        <DemoControls showHome />
      </header>
      <div className="flex flex-wrap items-start gap-4">
        <Frame src={`/mother${q}`} title={d.mother} phone />
        <Frame src={`/circle${q}`} title={d.circle} phone />
        <Frame src={`/nurse${q}`} title={d.nurse} />
      </div>
    </main>
  )
}
