import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, Printer } from 'reicon-react'
import { settledPose, type PresentationDocument } from '@kofa/engine'
import { collectAssetIds } from '@kofa/persistence'
import { KofaLogo } from '@/components/brand/kofa-logo'
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton'
import { SvgScene } from '@/components/editor/svg-scene'
import { waitForTextLayouts } from '@/components/editor/text-renderers'
import { SvgFillRect } from '@/lib/fills'
import { Button } from '@/components/ui/button'
import { useAssetUrls } from '@/lib/assets/asset-context'
import { openDeck } from '@/lib/decks/open-deck'
import { ensureDocumentFonts } from '@/lib/fonts/load-fonts'
import { prepareBackup } from '@/lib/persistence/presentation-backup'
import {
  getPresentationStore,
  whenSavesSettle,
} from '@/lib/persistence/presentation-storage'
import { peekUnloadBackup } from '@/lib/persistence/unload-backup'

type State =
  | { state: 'loading' }
  | { state: 'ready'; document: PresentationDocument }
  | { state: 'missing' }
  | { state: 'error'; message: string }

/**
 * PDF export (ADR 0016): every slide in its settled pose, one per printed
 * page at the deck's exact size. The print dialog opens once fonts and
 * images are ready, so nothing prints half-loaded; choose "Save as PDF".
 */
export function PrintDeck({
  deckId,
  autoPrint,
}: {
  deckId: string
  autoPrint: boolean
}) {
  const [loaded, setLoaded] = useState<State>({ state: 'loading' })
  const assetUrls = useAssetUrls()
  const printed = useRef(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        // Include edits the editor was still saving, or left in a page-close backup.
        await whenSavesSettle()
        const store = await getPresentationStore()
        const stored = await openDeck(store, deckId)
        const backup = peekUnloadBackup(deckId, stored?.revision, prepareBackup)
        const document = backup ?? stored?.document
        if (!document) {
          if (!cancelled) setLoaded({ state: 'missing' })
          return
        }
        await ensureDocumentFonts(document)
        await assetUrls?.preload(collectAssetIds(document))
        if (!cancelled) setLoaded({ state: 'ready', document })
      } catch (error) {
        if (!cancelled)
          setLoaded({
            state: 'error',
            message:
              error instanceof Error ? error.message : 'The deck could not be opened.',
          })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [assetUrls, deckId])

  // The saved file is named after the page title.
  useEffect(() => {
    if (loaded.state === 'ready') window.document.title = loaded.document.title
  }, [loaded])

  useEffect(() => {
    if (loaded.state !== 'ready' || !autoPrint || printed.current) return
    printed.current = true
    let active = true
    let first = 0
    let second = 0
    void waitForTextLayouts(document).then(() => {
      if (!active) return
      // Two frames: let measured text and images paint before printing.
      first = requestAnimationFrame(() => {
        second = requestAnimationFrame(() => {
          if (active) window.print()
        })
      })
    })
    return () => {
      active = false
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [autoPrint, loaded])

  if (loaded.state === 'loading') {
    return (
      <SkeletonRegion
        label="Preparing your deck for export…"
        className="min-h-svh bg-surface-muted text-foreground"
      >
        <div aria-hidden="true">
          <header className="flex h-14 items-center gap-3 border-b border-border bg-surface px-4">
            <Skeleton className="size-9 rounded-md" />
            <KofaLogo />
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-36 rounded" />
              <Skeleton className="h-2.5 w-48 rounded" />
            </div>
            <Skeleton className="ml-auto h-9 w-36 rounded-md" />
          </header>
          <div className="mx-auto flex max-w-5xl flex-col items-center gap-6 px-6 py-8">
            {[0, 1].map((index) => (
              <Skeleton
                key={index}
                className="aspect-video w-full rounded-md border border-black/5 shadow-sm"
              />
            ))}
          </div>
        </div>
      </SkeletonRegion>
    )
  }
  if (loaded.state !== 'ready') {
    return (
      <main className="grid min-h-svh place-items-center bg-background p-6 text-foreground">
        <div className="max-w-sm space-y-3 text-center">
          <h1 className="text-lg font-semibold">
            {loaded.state === 'missing'
              ? "This deck isn't on this device"
              : "This deck couldn't be exported"}
          </h1>
          <p className="text-sm text-foreground-muted">
            {loaded.state === 'missing'
              ? 'It may have been deleted, or made in another browser.'
              : loaded.message}
          </p>
          <Button asChild>
            <Link to="/">Go to your decks</Link>
          </Button>
        </div>
      </main>
    )
  }

  const deck = loaded.document
  const { width, height } = deck.format
  const count = deck.slides.length

  return (
    <main className="min-h-svh bg-surface-muted text-foreground print:bg-white">
      <style>{`
        @page { size: ${width}px ${height}px; margin: 0; }
        @media print {
          html, body { margin: 0; background: white; }
          .export-slide { width: ${width}px; height: ${height}px; margin: 0; box-shadow: none; border: 0; border-radius: 0; break-after: page; }
          .export-slide:last-child { break-after: auto; }
          .export-slide svg { width: ${width}px; height: ${height}px; }
        }
      `}</style>
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-border bg-surface px-4 print:hidden">
        <Button
          asChild
          variant="ghost"
          size="icon"
          aria-label="Back to the deck"
          title="Back to the deck"
        >
          <Link to="/deck/$deckId" params={{ deckId }}>
            <ArrowLeft size={17} weight="Outline" />
          </Link>
        </Button>
        <KofaLogo />
        <div className="min-w-0">
          <h1 className="truncate text-sm font-medium">{deck.title}</h1>
          <p className="text-[11px] text-foreground-muted">
            {count} {count === 1 ? 'slide' : 'slides'} · choose “Save as PDF” in the
            print dialog
          </p>
        </div>
        <Button
          className="ml-auto gap-1.5"
          onClick={() => void waitForTextLayouts(document).then(() => window.print())}
        >
          <Printer size={16} aria-hidden />
          Print or save as PDF
        </Button>
      </header>
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-6 px-6 py-8 print:block print:max-w-none print:p-0">
        {deck.slides.map((slide, index) => (
          <section
            key={slide.id}
            aria-label={`Slide ${index + 1}: ${slide.title}`}
            className="export-slide w-full overflow-hidden rounded-md border border-black/5 bg-white shadow-sm"
          >
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={slide.title}
              className="block w-full"
              style={{ aspectRatio: `${width} / ${height}` }}
            >
              <SvgFillRect
                fill={slide.background}
                id={`print-background-${slide.id}`}
                width={width}
                height={height}
              />
              <SvgScene nodes={settledPose(slide).root} />
            </svg>
          </section>
        ))}
      </div>
    </main>
  )
}
