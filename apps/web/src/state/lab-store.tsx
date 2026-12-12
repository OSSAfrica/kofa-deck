import { createContext, useContext, useState, type ReactNode } from 'react'
import { createStore, useStore, type StoreApi } from 'zustand'

type LabSection = 'experiments' | 'plan'

type LabState = {
  section: LabSection
  setSection: (section: LabSection) => void
}

type LabStore = StoreApi<LabState>
const LabStoreContext = createContext<LabStore | null>(null)

function createLabStore() {
  return createStore<LabState>()((set) => ({
    section: 'experiments',
    setSection: (section) => set({ section }),
  }))
}

export function LabStoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createLabStore)
  return <LabStoreContext.Provider value={store}>{children}</LabStoreContext.Provider>
}

export function useLabStore<T>(selector: (state: LabState) => T) {
  const store = useContext(LabStoreContext)
  if (!store) throw new Error('useLabStore must be used within LabStoreProvider')
  return useStore(store, selector)
}
