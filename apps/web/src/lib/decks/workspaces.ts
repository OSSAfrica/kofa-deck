/** Browser-local organization for decks. This does not imply shared access. */
export type LocalWorkspace = { id: string; name: string }

export type HomeOrganization = {
  workspaces: LocalWorkspace[]
  activeWorkspaceId: string
  deckWorkspaceIds: Record<string, string>
}

export const PERSONAL_WORKSPACE_ID = 'personal'
export const ALL_WORKSPACES_ID = 'all'
export const PERSONAL_WORKSPACE: LocalWorkspace = {
  id: PERSONAL_WORKSPACE_ID,
  name: 'Personal',
}

const STORAGE_KEY = 'kofa/library/workspaces-v1'

const fallback = (): HomeOrganization => ({
  workspaces: [PERSONAL_WORKSPACE],
  activeWorkspaceId: ALL_WORKSPACES_ID,
  deckWorkspaceIds: {},
})

/** Load workspace names, the current filter, and local deck assignments. */
export function loadHomeOrganization(
  storage?: Pick<Storage, 'getItem'>,
): HomeOrganization {
  try {
    const raw = (storage ?? globalThis.localStorage)?.getItem(STORAGE_KEY)
    if (!raw) return fallback()
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return fallback()
    const record = value as Partial<HomeOrganization>
    const workspaces = Array.isArray(record.workspaces)
      ? record.workspaces.filter(
          (item): item is LocalWorkspace =>
            !!item &&
            typeof item.id === 'string' &&
            item.id.length > 0 &&
            typeof item.name === 'string' &&
            item.name.trim().length > 0,
        )
      : []
    const completeWorkspaces = workspaces.some(
      (workspace) => workspace.id === PERSONAL_WORKSPACE_ID,
    )
      ? workspaces
      : [PERSONAL_WORKSPACE, ...workspaces]
    const activeWorkspaceId =
      record.activeWorkspaceId === ALL_WORKSPACES_ID ||
      completeWorkspaces.some((workspace) => workspace.id === record.activeWorkspaceId)
        ? record.activeWorkspaceId!
        : ALL_WORKSPACES_ID
    const deckWorkspaceIds =
      record.deckWorkspaceIds && typeof record.deckWorkspaceIds === 'object'
        ? Object.fromEntries(
            Object.entries(record.deckWorkspaceIds).filter(
              ([deckId, workspaceId]) =>
                !!deckId &&
                typeof workspaceId === 'string' &&
                completeWorkspaces.some((workspace) => workspace.id === workspaceId),
            ),
          )
        : {}
    return { workspaces: completeWorkspaces, activeWorkspaceId, deckWorkspaceIds }
  } catch {
    return fallback()
  }
}

/** Save the current organization; unavailable storage leaves a usable session. */
export function saveHomeOrganization(
  organization: HomeOrganization,
  storage?: Pick<Storage, 'setItem'>,
): void {
  try {
    const target = storage ?? globalThis.localStorage
    target?.setItem(STORAGE_KEY, JSON.stringify(organization))
  } catch {
    // Private browsing or a full device may disable writes; the UI still works.
  }
}
