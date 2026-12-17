import { createContext, useContext, useState, type ReactNode } from 'react'
import { createStore, useStore, type StoreApi } from 'zustand'

type Viewport = { x: number; y: number; zoom: number }

export type WorkspacePanel =
  | 'design'
  | 'styles'
  | 'layers'
  | 'animate'
  | 'transition'
  | 'agent'

type WorkspaceState = {
  selectedSlideId: string
  selectedNodeId: string | null
  selectedNodeIds: string[]
  activeGroupPath: string[]
  /** The right-hand panel, or null when it is hidden. */
  activePanel: WorkspacePanel | null
  viewport: Viewport
  selectSlide: (slideId: string) => void
  selectNode: (nodeId: string | null) => void
  selectNodes: (nodeIds: string[]) => void
  setActiveGroupPath: (groupPath: string[]) => void
  enterGroup: (groupId: string) => void
  exitGroup: () => void
  setActivePanel: (activePanel: WorkspacePanel | null) => void
  /** Opens a panel, or hides it when it is already open. */
  togglePanel: (panel: WorkspacePanel) => void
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
      selectedNodeIds: [],
      activeGroupPath: [],
      activePanel: 'design',
      viewport: { x: 0, y: 0, zoom: 1 },
      selectSlide: (selectedSlideId) =>
        set({
          selectedSlideId,
          selectedNodeId: null,
          selectedNodeIds: [],
          activeGroupPath: [],
        }),
      selectNode: (selectedNodeId) =>
        set({
          selectedNodeId,
          selectedNodeIds: selectedNodeId ? [selectedNodeId] : [],
        }),
      selectNodes: (selectedNodeIds) =>
        set({
          selectedNodeIds,
          selectedNodeId: selectedNodeIds.length === 1 ? selectedNodeIds[0]! : null,
        }),
      setActiveGroupPath: (activeGroupPath) => set({ activeGroupPath }),
      enterGroup: (groupId) =>
        set((state) => ({
          activeGroupPath: [...state.activeGroupPath, groupId],
          selectedNodeId: null,
          selectedNodeIds: [],
        })),
      exitGroup: () =>
        set((state) => ({
          activeGroupPath: state.activeGroupPath.slice(0, -1),
          selectedNodeId: null,
          selectedNodeIds: [],
        })),
      setActivePanel: (activePanel) => set({ activePanel }),
      togglePanel: (panel) =>
        set((state) => ({ activePanel: state.activePanel === panel ? null : panel })),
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
