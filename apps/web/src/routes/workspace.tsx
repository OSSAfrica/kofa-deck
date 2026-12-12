import { createFileRoute } from '@tanstack/react-router'
import {
  createWorkspaceDocument,
  WorkspaceEditor,
} from '@/components/workspace/workspace-editor'
import {
  PersistenceStatus,
  WorkspaceLoading,
} from '@/components/persistence/persistence-status'
import { usePersistedDocument } from '@/hooks/use-persisted-document'
import { WorkspaceStoreProvider } from '@/state/workspace-store'

export const Route = createFileRoute('/workspace')({
  head: () => ({ meta: [{ title: 'Kofa Deck · Workspace prototype' }] }),
  component: WorkspaceRoute,
})

function WorkspaceRoute() {
  const persistence = usePersistedDocument(createWorkspaceDocument)
  if (persistence.phase === 'loading') return <WorkspaceLoading />

  return (
    <WorkspaceStoreProvider
      key={persistence.documentKey}
      initialSlideId={persistence.document.slides[0]!.id}
    >
      <WorkspaceEditor
        document={persistence.document}
        setDocument={persistence.setDocument}
      />
      <PersistenceStatus persistence={persistence} />
    </WorkspaceStoreProvider>
  )
}
