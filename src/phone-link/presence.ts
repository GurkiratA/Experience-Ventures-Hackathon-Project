import { useSyncExternalStore } from 'react'
import { useSnapshot, type SceneId } from '@/data'
import { phoneLinkEnabled } from './mode'

/**
 * How many phones are connected, as the laptop's top-level page last heard from the relay.
 * Kept in sessionStorage, which the /demo frames share with the stage page in the same tab;
 * the frames have no link of their own, so this is how Maya's frame knows a phone is taking
 * the photo. Per tab, so a closed stage never leaves a stale count behind.
 */
const KEY = 'pcm.phone-link.phones'

/** The demo beat where she checks her bleeding (src/data/scenes.ts). */
const BLEEDING_BEAT: SceneId = 'bleeding'

const listeners = new Set<() => void>()

/** Called by the top-level page's link whenever the phone count changes. */
export function writePhonesOnStage(phones: number): void {
  try {
    if (window.sessionStorage.getItem(KEY) === String(phones)) return
    window.sessionStorage.setItem(KEY, String(phones))
  } catch {
    // Storage blocked: the frames keep showing the sample photos.
  }
  for (const listener of listeners) listener()
}

function read(): number {
  try {
    return Number(window.sessionStorage.getItem(KEY)) || 0
  } catch {
    return 0
  }
}

function subscribe(listener: () => void): () => void {
  // Another document in this tab (the stage page, for a frame) changed it.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) listener()
  }
  window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    window.removeEventListener('storage', onStorage)
    listeners.delete(listener)
  }
}

const none = () => () => {}

/** Phones connected right now; always 0 without a phone link (`npm run dev` and plain builds). */
export function usePhonesOnStage(): number {
  return useSyncExternalStore(phoneLinkEnabled ? subscribe : none, phoneLinkEnabled ? read : () => 0)
}

/** A phone is connected during the bleeding beat: the photo is being taken on it, not here. */
export function useOnThePhone(): boolean {
  const phones = usePhonesOnStage()
  const { scene } = useSnapshot()
  return phones > 0 && scene?.id === BLEEDING_BEAT
}
