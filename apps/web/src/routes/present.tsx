import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'
import { rendererFixture, type PresentationDocument } from '@kofa/engine'
import { Presenter } from '@/components/present/presenter'
import { ensureDocumentFonts } from '@/lib/fonts/load-fonts'
import { prepareBackup } from '@/lib/persistence/presentation-backup'
import {
  getPresentationStore,
  whenSavesSettle,
} from '@/lib/persistence/presentation-storage'
import { peekUnloadBackup } from '@/lib/persistence/unload-backup'

type PresentSearch = { slide: number; deck?: string }

export const Route = createFileRoute('/present')({
  validateSearch: (search: Record<string, unknown>): PresentSearch => {
    const slide = Number(search.slide)
    return {
      slide: Number.isInteger(slide) && slide >= 1 ? slide : 1,
      ...(typeof search.deck === 'string' && search.deck ? { deck: search.deck } : {}),
    }
  },
  head: () => ({ meta: [{ title: 'Kofa Deck · Present' }] }),
  component: PresentRoute,
})

type Loaded =
  | { state: 'loading' }
  | { state: 'ready'; document: PresentationDocument; fromStorage: boolean }
  | { state: 'error'; message: string }

/**
 * Presents the deck saved on this device, read-only. `?slide=` is one-based
 * and kept in sync while presenting; `?deck=` picks a deck by id (default:
 * the workspace deck). Loading happens after mount, since storage is
 * browser-only.
 */
function PresentRoute() {
  const { slide, deck } = Route.useSearch()
  const navigate = useNavigate({ from: '/present' })
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
  const deckId = deck ?? rendererFixture.id

  useEffect(() => {
    let cancelled = false
    // Wait for the editor's final save (in-app navigation), then prefer a
    // newer page-close backup (full page loads) over the stored revision.
    whenSavesSettle()
      .then(() => getPresentationStore())
      .then((store) => store.load(deckId))
      .then((stored) => {
        const backup = peekUnloadBackup(deckId, stored?.revision, prepareBackup)
        return backup ? { ...stored, document: backup } : stored
      })
      .then(async (result) => {
        // Load the deck's fonts before the first frame is measured (ADR 0010).
        await ensureDocumentFonts(result?.document ?? rendererFixture)
        return result
      })
      .then((result) => {
        if (cancelled) return
        setLoaded(
          result
            ? { state: 'ready', document: result.document, fromStorage: true }
            : deck
              ? {
                  state: 'error',
                  message: `No deck called "${deck}" is saved on this device.`,
                }
              : { state: 'ready', document: rendererFixture, fromStorage: false },
        )
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setLoaded({
          state: 'error',
          message:
            error instanceof Error ? error.message : 'The deck could not be opened.',
        })
      })
    return () => {
      cancelled = true
    }
  }, [deck, deckId])

  const onSlideChange = useCallback(
    (index: number) =>
      void navigate({
        search: (previous) => ({ ...previous, slide: index + 1 }),
        replace: true,
      }),
    [navigate],
  )
  const onExit = useCallback(
    () => void navigate({ to: '/deck/$deckId', params: { deckId } }),
    [deckId, navigate],
  )

  if (loaded.state === 'loading') {
    return <div className="fixed inset-0 bg-[#141412]" aria-busy="true" />
  }
  if (loaded.state === 'error') {
    return (
      <main className="fixed inset-0 grid place-items-center bg-[#141412] p-6 text-center text-sm text-white/80">
        <div>
          <p className="font-[family-name:var(--font-editorial)] text-xl text-white">
            Can't present this deck
          </p>
          <p className="mt-2 text-white/60">{loaded.message}</p>
          <a
            href="/"
            className="mt-5 inline-block rounded-md border border-white/20 px-3 py-1.5 text-xs hover:bg-white/10"
          >
            Back to your decks
          </a>
        </div>
      </main>
    )
  }
  return (
    <Presenter
      document={loaded.document}
      initialSlide={slide - 1}
      onSlideChange={onSlideChange}
      onExit={onExit}
    />
  )
}
