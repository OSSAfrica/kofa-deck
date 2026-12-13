import { useCallback, useMemo, useSyncExternalStore } from 'react'
// TODO: import from '@kofa/engine' once index.ts re-exports slide-transitions.ts.
import type { SlideTransition } from '../../../../../packages/engine/src/slide-transitions.ts'

/**
 * The deck's chosen slide transition, kept on this device until the ADR 0011
 * schema bump stores transitions per slide in the document. `null` means
 * automatic: Smart move between linked slides, otherwise Push.
 */
const keyFor = (deckId: string) => `kofa/transition/${deckId}`
const CHANGE_EVENT = 'kofa:transition-setting'

function readRaw(deckId: string): string | null {
  try {
    return window.localStorage.getItem(keyFor(deckId))
  } catch {
    return null
  }
}

function parse(raw: string | null): SlideTransition | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as SlideTransition
    return value && typeof value.type === 'string' ? value : null
  } catch {
    return null
  }
}

export function readDeckTransition(deckId: string): SlideTransition | null {
  return typeof window === 'undefined' ? null : parse(readRaw(deckId))
}

export function writeDeckTransition(
  deckId: string,
  transition: SlideTransition | null,
): void {
  try {
    if (transition)
      window.localStorage.setItem(keyFor(deckId), JSON.stringify(transition))
    else window.localStorage.removeItem(keyFor(deckId))
  } catch {
    // Storage unavailable: the choice lasts for this page only.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

/** The deck's transition choice, live across tabs and components. */
export function useDeckTransition(
  deckId: string,
): [SlideTransition | null, (transition: SlideTransition | null) => void] {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(deckId),
    () => null,
  )
  const value = useMemo(() => parse(raw), [raw])
  const set = useCallback(
    (transition: SlideTransition | null) => writeDeckTransition(deckId, transition),
    [deckId],
  )
  return [value, set]
}
