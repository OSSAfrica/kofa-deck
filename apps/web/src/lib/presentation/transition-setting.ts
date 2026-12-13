import type { PresentationDocument, SlideTransition } from '@kofa/engine'

/**
 * Before schema 4, the deck's transition choice lived on this device
 * (localStorage, per deck). ADR 0011 stores it in the deck instead. These
 * helpers move an old choice into the deck once, and clear the old copy only
 * after the deck has been saved with it, so a failed save loses nothing.
 */
const keyFor = (deckId: string) => `kofa/transition/${deckId}`

function parse(raw: string | null): SlideTransition | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as SlideTransition
    return value && typeof value.type === 'string' ? value : null
  } catch {
    return null
  }
}

/** The pre-schema-4 choice stored on this device for a deck, if any. */
export function readDeviceTransition(deckId: string): SlideTransition | null {
  try {
    return parse(window.localStorage.getItem(keyFor(deckId)))
  } catch {
    return null
  }
}

export function clearDeviceTransition(deckId: string): void {
  try {
    window.localStorage.removeItem(keyFor(deckId))
  } catch {
    // Storage unavailable: nothing to clear.
  }
}

/**
 * Adopts the device choice as the deck default. A deck that already has a
 * default keeps it: the saved deck wins over stale device state. `pending` is
 * true while a device choice exists that has not yet been saved in the deck.
 */
export function adoptDeviceTransition(document: PresentationDocument): {
  document: PresentationDocument
  pending: boolean
} {
  const device = readDeviceTransition(document.id)
  if (!device) return { document, pending: false }
  if (document.defaultTransition) return { document, pending: true }
  return { document: { ...document, defaultTransition: device }, pending: true }
}
