import {
  DEFAULT_PRESENTATION_STYLE,
  rendererFixture,
  type PresentationDocument,
  type Slide,
} from './index.ts'

/**
 * Whole-deck helpers for the deck library (ADR 0013). Pure: ids come from
 * the caller, so the engine stays free of browser APIs.
 */

export const DEFAULT_DECK_TITLE = 'Untitled presentation'
export const DEFAULT_SLIDE_BACKGROUND = '#fbfaf7'
export const DEFAULT_FORMAT: PresentationDocument['format'] = {
  type: 'fixed',
  width: 960,
  height: 540,
}

/** An empty slide, as Add slide makes it. */
export function createBlankSlide(id: string, title = 'Slide 1'): Slide {
  return {
    id,
    title,
    background: DEFAULT_SLIDE_BACKGROUND,
    root: [],
    timeline: { tracks: [] },
  }
}

/** A new deck with one empty slide. */
export function createBlankDocument(options: {
  id: string
  slideId: string
  title?: string
  format?: PresentationDocument['format']
}): PresentationDocument {
  return {
    // The current schema, whatever it is: the fixture is always kept at it.
    schemaVersion: rendererFixture.schemaVersion,
    id: options.id,
    title: options.title?.trim() || DEFAULT_DECK_TITLE,
    format: options.format ?? DEFAULT_FORMAT,
    style: structuredClone(DEFAULT_PRESENTATION_STYLE),
    slides: [createBlankSlide(options.slideId)],
  }
}

/**
 * A copy of a deck under a new id and title. Slide and element ids stay the
 * same: they only need to be unique within a deck, and keeping them keeps
 * animation targets and Smart move links intact.
 */
export function duplicateDocument(
  document: PresentationDocument,
  id: string,
  title = `${document.title} copy`,
): PresentationDocument {
  return { ...structuredClone(document), id, title }
}

/** A deck title as typed: trimmed, never empty. */
export function normalizeDeckTitle(title: string): string {
  return title.replace(/\s+/g, ' ').trim() || DEFAULT_DECK_TITLE
}

/** Renames a deck; returns the same object when the title doesn't change. */
export function renameDocument<T extends PresentationDocument>(
  document: T,
  title: string,
): T {
  const next = normalizeDeckTitle(title)
  return next === document.title ? document : { ...document, title: next }
}
