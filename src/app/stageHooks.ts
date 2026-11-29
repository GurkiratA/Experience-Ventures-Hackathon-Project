import { useEffect, useState } from 'react'
import { useDemoControls } from '@/data'
import type { Beat } from './beats'
import { appStrings } from './strings'

const s = appStrings.controls

/** Reset takes two presses within a few seconds, so a stray click or key never wipes the story. */
export function useResetPress(reset: () => Promise<void>) {
  const [armed, setArmed] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!armed) return
    const t = window.setTimeout(() => setArmed(false), 4000)
    return () => window.clearTimeout(t)
  }, [armed])

  useEffect(() => {
    if (!done) return
    const t = window.setTimeout(() => setDone(false), 2500)
    return () => window.clearTimeout(t)
  }, [done])

  async function press() {
    if (!armed) {
      setArmed(true)
      return
    }
    setArmed(false)
    await reset()
    setDone(true)
  }

  return { armed, done, press, label: done ? s.resetDone : armed ? s.resetConfirm : s.reset }
}

/** Load a beat's scene; a failure is logged by name and shown to the presenter, never swallowed. */
export function useLoadBeat() {
  const { loadScene } = useDemoControls()
  const [failed, setFailed] = useState<Beat | null>(null)
  async function load(beat: Beat) {
    setFailed(null)
    try {
      await loadScene(beat.scene)
    } catch (error) {
      console.error(`stage: could not load beat ${beat.number} (scene "${beat.scene}")`, error)
      setFailed(beat)
    }
  }
  return { load, failed }
}
