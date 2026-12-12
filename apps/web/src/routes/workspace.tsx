import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import {
  createWorkspaceDocument,
  WorkspaceEditor,
} from '@/components/workspace/workspace-editor'
import { WorkspaceStoreProvider } from '@/state/workspace-store'

export const Route = createFileRoute('/workspace')({
  head: () => ({ meta: [{ title: 'Kofa Deck · Workspace prototype' }] }),
  component: WorkspaceRoute,
})

function WorkspaceRoute() {
  const [document, setDocument] = useState(createWorkspaceDocument)

  return (
    <WorkspaceStoreProvider initialSlideId={document.slides[0]!.id}>
      <WorkspaceEditor document={document} setDocument={setDocument} />
    </WorkspaceStoreProvider>
  )
}
