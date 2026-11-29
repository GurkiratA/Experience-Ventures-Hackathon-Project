import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { useDemoControls } from '@/data'
import { BEATS } from './beats'
import type { StageEntryState } from './DemoWall'
import { appStrings } from './strings'
import { usePageTitle } from './usePageTitle'

type Start = 'loading' | 'ready' | 'failed'

/**
 * `/`: straight to the stage on beat 1, clean. Beat 1 is loaded first, so every screen opens on
 * its start; then the address becomes `/demo`, so reloading the stage mid-demo keeps the story.
 */
export function StageStart() {
  usePageTitle(appStrings.demo.title)
  const { loadScene } = useDemoControls()
  const [start, setStart] = useState<Start>('loading')

  useEffect(() => {
    let live = true
    const first = BEATS[0]!
    loadScene(first.scene).then(
      () => live && setStart('ready'),
      (error: unknown) => {
        console.error(`stage: could not start the demo on beat ${first.number} (scene "${first.scene}")`, error)
        if (live) setStart('failed')
      },
    )
    return () => {
      live = false
    }
  }, [loadScene])

  if (start === 'loading') {
    return (
      <main aria-busy="true" className="h-dvh bg-ground">
        <p className="sr-only">{appStrings.demo.starting}</p>
      </main>
    )
  }
  const state: StageEntryState = { startFailed: start === 'failed' }
  return <Navigate to="/demo" replace state={state} />
}
