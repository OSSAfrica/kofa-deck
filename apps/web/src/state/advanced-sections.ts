import { useEffect } from 'react'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/**
 * Which tool sections show their Advanced controls (ADR 0012). A UI
 * preference, not document content: it lives in localStorage, never in a deck.
 *
 * Simple controls stay visible when a section's Advanced is on. "Always show
 * advanced" turns every section on at once without forgetting the
 * per-section choices.
 */
export type AdvancedSectionId =
  | 'design.position'
  | 'design.layers'
  | 'text.spacing'
  | 'animate.timing'
  | 'animate.timeline'
  | 'animate.timeline-settings'
  | 'transition.timing'
  | 'continuity.manual'
  | (string & {})

type AdvancedSectionsState = {
  sections: Record<string, boolean>
  alwaysShowAdvanced: boolean
  setSection: (id: AdvancedSectionId, enabled: boolean) => void
  setAlwaysShowAdvanced: (enabled: boolean) => void
}

const noStorage: Storage = {
  length: 0,
  clear: () => {},
  getItem: () => null,
  key: () => null,
  removeItem: () => {},
  setItem: () => {},
}

export const useAdvancedSections = create<AdvancedSectionsState>()(
  persist(
    (set) => ({
      sections: {},
      alwaysShowAdvanced: false,
      setSection: (id, enabled) =>
        set((state) => ({ sections: { ...state.sections, [id]: enabled } })),
      setAlwaysShowAdvanced: (alwaysShowAdvanced) => set({ alwaysShowAdvanced }),
    }),
    {
      name: 'kofa/ui/advanced-sections',
      version: 1,
      storage: createJSONStorage(() =>
        typeof window === 'undefined' ? noStorage : window.localStorage,
      ),
      // Server and first client render use the defaults; saved choices load
      // after mount, so hydration never mismatches.
      skipHydration: true,
      partialize: ({ sections, alwaysShowAdvanced }) => ({
        sections,
        alwaysShowAdvanced,
      }),
    },
  ),
)

let rehydrated = false

/** Loads saved preferences once per page, after mount. */
function useRehydrateOnce() {
  useEffect(() => {
    if (rehydrated) return
    rehydrated = true
    void useAdvancedSections.persist.rehydrate()
  }, [])
}

/**
 * One section's Advanced switch: `[shown, setShown, toggle]`. `shown` is true
 * when the section is switched on or "Always show advanced" is set.
 */
export function useAdvancedSection(
  id: AdvancedSectionId,
): [shown: boolean, setShown: (enabled: boolean) => void, toggle: () => void] {
  useRehydrateOnce()
  const enabled = useAdvancedSections((state) => state.sections[id] ?? false)
  const always = useAdvancedSections((state) => state.alwaysShowAdvanced)
  const setSection = useAdvancedSections((state) => state.setSection)
  return [
    always || enabled,
    (value) => setSection(id, value),
    () => setSection(id, !enabled),
  ]
}

/** The global "Always show advanced" setting, for a settings menu. */
export function useAlwaysShowAdvanced(): [boolean, (enabled: boolean) => void] {
  useRehydrateOnce()
  return [
    useAdvancedSections((state) => state.alwaysShowAdvanced),
    useAdvancedSections((state) => state.setAlwaysShowAdvanced),
  ]
}
