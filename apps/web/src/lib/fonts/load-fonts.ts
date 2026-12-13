import {
  cssFont,
  findFont,
  fontsUsedIn,
  type FontDefinition,
  type PresentationDocument,
} from '@kofa/engine'

/**
 * Catalogue families (ADR 0010): each loader imports the family's stylesheet,
 * which Vite splits into its own chunk, so files are fetched from Kofa's own
 * origin only when a deck first uses the family, then cached by the service
 * worker.
 */
const catalogueLoaders: Record<string, () => Promise<unknown>> = {
  figtree: () =>
    Promise.all([
      import('@fontsource-variable/figtree/index.css'),
      import('@fontsource-variable/figtree/wght-italic.css'),
    ]),
  manrope: () => import('@fontsource-variable/manrope/index.css'),
}

/** Fetches a catalogue family's stylesheets ahead of use, for example when the picker opens. */
export function loadCatalogueFont(fontId: string): Promise<unknown> {
  return catalogueLoaders[fontId]?.() ?? Promise.resolve()
}

export type FontLoadResult = { loaded: string[]; missing: string[]; timedOut: boolean }

/**
 * Loads every family, weight and style a deck draws before its text is
 * measured, so lines wrap with the real font rather than a fallback. Resolves
 * after `timeoutMs` at the latest; anything still missing renders in its
 * fallback stack, and `useTextLayout` re-measures when it arrives.
 */
export async function ensureDocumentFonts(
  deck: Pick<PresentationDocument, 'slides'>,
  { timeoutMs = 3000 }: { timeoutMs?: number } = {},
): Promise<FontLoadResult> {
  const result: FontLoadResult = { loaded: [], missing: [], timedOut: false }
  if (typeof document === 'undefined' || !document.fonts) return result

  const loads = fontsUsedIn(deck).map(async (usage) => {
    const font = findFont(usage.fontFamily)
    if (!font || font.source === 'system') return
    const descriptor = cssFont({ ...usage, fontSize: 16 })
    try {
      if (font.source === 'catalogue') await catalogueLoaders[font.id]?.()
      await document.fonts.load(descriptor)
    } catch {
      // A failed download leaves the fallback in place; nothing to recover here.
    }
    if (document.fonts.check(descriptor)) result.loaded.push(descriptor)
    else result.missing.push(descriptor)
  })

  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      result.timedOut = true
      resolve()
    }, timeoutMs)
  })
  await Promise.race([Promise.allSettled(loads), timeout])
  clearTimeout(timer)
  return result
}

/**
 * Whether a font's upright Latin file is on this device, for the picker's
 * "not downloaded yet" marker. System and bundled fonts always count as
 * available; catalogue fonts check the service worker's asset cache.
 */
export async function isFontCachedForOffline(font: FontDefinition): Promise<boolean> {
  if (font.source !== 'catalogue') return true
  if (typeof caches === 'undefined') return false
  const prefix = `/assets/${font.id}-latin-`
  for (const name of await caches.keys()) {
    if (!name.startsWith('kofa-assets-')) continue
    const keys = await (await caches.open(name)).keys()
    if (keys.some((request) => new URL(request.url).pathname.startsWith(prefix)))
      return true
  }
  return false
}
