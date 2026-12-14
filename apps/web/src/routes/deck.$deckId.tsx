import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import { WorkspaceEditor } from '@/components/workspace/workspace-editor'
import {
  PersistenceStatus,
  WorkspaceLoading,
} from '@/components/persistence/persistence-status'
import { Button } from '@/components/ui/button'
import { usePersistedDocument } from '@/hooks/use-persisted-document'
import { sampleDeckFor } from '@/lib/decks/library'
import { WorkspaceStoreProvider } from '@/state/workspace-store'

export const Route = createFileRoute('/deck/$deckId')({
  head: () => ({ meta: [{ title: 'Kofa Deck' }] }),
  component: DeckRoute,
})

function DeckRoute() {
  const { deckId } = Route.useParams()
  // Remount per deck, so one deck's editor state never leaks into another.
  return <DeckEditor key={deckId} deckId={deckId} />
}

function DeckEditor({ deckId }: { deckId: string }) {
  const persistence = usePersistedDocument(deckId, {
    createIfMissing: sampleDeckFor(deckId),
  })
  if (persistence.phase === 'loading') return <WorkspaceLoading deckId={deckId} />
  if (persistence.phase === 'missing') return <DeckMissing />

  return (
    <WorkspaceStoreProvider
      key={persistence.documentKey}
      initialSlideId={persistence.document.slides[0]!.id}
    >
      <WorkspaceEditor
        document={persistence.document}
        setDocument={persistence.setDocument}
        flush={persistence.flush}
      />
      <DeckDocumentTitle title={persistence.document.title} />
      <PersistenceStatus persistence={persistence} />
    </WorkspaceStoreProvider>
  )
}

function DeckDocumentTitle({ title }: { title: string }) {
  useEffect(() => {
    window.document.title = `${title} | Kofa Deck`
  }, [title])

  return null
}

function DeckMissing() {
  return (
    <main className="grid min-h-svh place-items-center bg-[var(--background)] p-6 text-[var(--foreground)]">
      <div className="max-w-sm space-y-3 text-center">
        <h1 className="text-lg font-semibold">This deck isn't on this device</h1>
        <p className="text-sm text-[var(--foreground-muted)]">
          It may have been deleted, or made in another browser. Decks are saved only on
          the device where you made them.
        </p>
        <Button asChild>
          <Link to="/">Go to your decks</Link>
        </Button>
      </div>
    </main>
  )
}
