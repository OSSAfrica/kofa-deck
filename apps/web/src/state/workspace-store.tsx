import { createContext, useContext, useState, type ReactNode } from 'react'
import { createStore, useStore, type StoreApi } from 'zustand'

type Viewport = { x: number; y: number; zoom: number }

type WorkspaceState = {
  selectedSlideId: string
  selectedNodeId: string | null
  viewport: Viewport
  selectSlide: (slideId: string) => void
  selectNode: (nodeId: string | null) => void
  setViewport: (viewport: Viewport) => void
}

const WorkspaceContext = createContext<StoreApi<WorkspaceState> | null>(null)

export function WorkspaceStoreProvider({
  initialSlideId,
  children,
}: {
  initialSlideId: string
  children: ReactNode
}) {
  const [store] = useState(() =>
    createStore<WorkspaceState>()((set) => ({
      selectedSlideId: initialSlideId,
      selectedNodeId: null,
      viewport: { x: 0, y: 0, zoom: 1 },
      selectSlide: (selectedSlideId) => set({ selectedSlideId, selectedNodeId: null }),
      selectNode: (selectedNodeId) => set({ selectedNodeId }),
      setViewport: (viewport) => set({ viewport }),
    })),
  )

  return <WorkspaceContext.Provider value={store}>{children}</WorkspaceContext.Provider>
}

export function useWorkspaceStore<T>(selector: (state: WorkspaceState) => T) {
  const store = useContext(WorkspaceContext)
  if (!store) throw new Error('useWorkspaceStore must be used within its provider')
  return useStore(store, selector)
}
