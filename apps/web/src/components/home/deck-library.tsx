import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  Add,
  ChevronRight,
  Clock,
  Edit2,
  Folder,
  More,
  Search,
  Trash,
} from 'reicon-react'
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/react/alert-dialog'
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from '@ui-sdk/react/menu'
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/react/dialog'
import { settledPose } from '@kofa/engine'
import { SvgFillRect } from '@/lib/fills'
import { SvgScene } from '@/components/editor/svg-scene'
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import {
  addChristmasSample,
  createDeck,
  deleteDeck,
  duplicateDeck,
  loadLibrary,
  renameDeck,
  type DeckSummary,
} from '@/lib/decks/library'
import {
  cloudErrorMessage,
  cloudMessage,
  downloadFromAccount,
  removeFromAccount,
  saveToAccount,
  unlinkDeck,
  useCloudStore,
} from '@/lib/cloud/cloud-store'
import { installPictures } from '@/lib/decks/open-deck'
import { sweepUnusedImages } from '@/lib/assets/sweep'
import { getPresentationStore } from '@/lib/persistence/presentation-storage'
import { formatEdited } from '@/lib/ui-copy'
import { cn } from '@/lib/utils'
import { KofaLogo } from '@/components/brand/kofa-logo'
import { AccountControl } from '@/components/account/account-control'
import { AccountDecks } from '@/components/cloud/account-decks'
import { CloudMark } from '@/components/cloud/cloud-mark'
import { useCloudLibrary } from '@/components/cloud/use-cloud-library'
import { ThemePicker } from '@/components/app/theme-picker'
import {
  ALL_WORKSPACES_ID,
  loadHomeOrganization,
  PERSONAL_WORKSPACE_ID,
  saveHomeOrganization,
  type LocalWorkspace,
  type HomeOrganization,
} from '@/lib/decks/workspaces'

type ReadyDeck = Extract<DeckSummary, { state: 'ready' }>
type Library =
  | { state: 'loading' }
  | { state: 'ready'; decks: DeckSummary[] }
  | { state: 'error'; message: string }

const newId = () => crypto.randomUUID()

/**
 * The home screen (ADR 0013): every deck on this device, newest edit first,
 * with New presentation and a menu per deck. Storage is browser-only, so the
 * library loads after mount.
 */
export function DeckLibrary() {
  const navigate = useNavigate()
  const [library, setLibrary] = useState<Library>({ state: 'loading' })
  const [organization, setOrganization] = useState<HomeOrganization>({
    workspaces: [{ id: PERSONAL_WORKSPACE_ID, name: 'Personal' }],
    activeWorkspaceId: ALL_WORKSPACES_ID,
    deckWorkspaceIds: {},
  })
  const [workspaceDraft, setWorkspaceDraft] = useState<string | null>(null)
  const [renamingWorkspace, setRenamingWorkspace] = useState<string | null>(null)
  const [workspaceRenameDraft, setWorkspaceRenameDraft] = useState('')
  const [deletingWorkspace, setDeletingWorkspace] = useState<LocalWorkspace | null>(
    null,
  )
  const [search, setSearch] = useState('')
  useRememberedDeckCount('decks' in library ? library.decks.length : null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<ReadyDeck | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const store = await getPresentationStore()
      setLibrary({ state: 'ready', decks: await loadLibrary(store) })
    } catch (error) {
      setLibrary({
        state: 'error',
        message:
          error instanceof Error ? error.message : 'Your decks could not be read.',
      })
    }
  }, [])

  useEffect(() => {
    setOrganization(loadHomeOrganization())
    void refresh().then(
      async () => {
        const store = await getPresentationStore()
        const added = await addChristmasSample(store, installPictures)
        if (added) await refresh()
      },
      () => {},
    )
    // Tidy away images no deck uses any more, at most once a day.
    void sweepUnusedImages()
    // Another tab may add, rename or delete decks.
    const onFocus = () => void refresh()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refresh])

  const cloud = useCloudLibrary(refresh)

  /** Runs an account action, says what went wrong, and shows the result. */
  const runCloud = async (action: (userId: string) => Promise<unknown>) => {
    if (!cloud.userId) return false
    setProblem(null)
    try {
      await action(cloud.userId)
      return true
    } catch (error) {
      setProblem(cloudErrorMessage(error))
      return false
    } finally {
      await Promise.all([refresh(), cloud.sync()])
    }
  }

  const run = async (action: () => Promise<unknown>, failure: string) => {
    setProblem(null)
    try {
      await action()
    } catch {
      setProblem(failure)
    }
    await refresh()
    void cloud.sync()
  }

  const open = (deckId: string) =>
    void navigate({ to: '/deck/$deckId', params: { deckId } })

  const updateOrganization = (next: HomeOrganization) => {
    setOrganization(next)
    saveHomeOrganization(next)
  }

  const selectWorkspace = (workspaceId: string) => {
    updateOrganization({ ...organization, activeWorkspaceId: workspaceId })
  }

  const createWorkspace = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = workspaceDraft?.trim()
    if (!name) return
    const workspace = { id: newId(), name }
    updateOrganization({
      ...organization,
      workspaces: [...organization.workspaces, workspace],
      activeWorkspaceId: workspace.id,
    })
    setWorkspaceDraft(null)
  }

  const renameWorkspace = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = workspaceRenameDraft.trim()
    if (!name || !renamingWorkspace) return
    updateOrganization({
      ...organization,
      workspaces: organization.workspaces.map((workspace) =>
        workspace.id === renamingWorkspace ? { ...workspace, name } : workspace,
      ),
    })
    setRenamingWorkspace(null)
    setWorkspaceRenameDraft('')
  }

  const removeWorkspace = (workspace: LocalWorkspace) => {
    const nextActiveWorkspaceId =
      organization.activeWorkspaceId === workspace.id
        ? ALL_WORKSPACES_ID
        : organization.activeWorkspaceId
    const deckWorkspaceIds = Object.fromEntries(
      Object.entries(organization.deckWorkspaceIds).map(([deckId, workspaceId]) => [
        deckId,
        workspaceId === workspace.id ? PERSONAL_WORKSPACE_ID : workspaceId,
      ]),
    )
    updateOrganization({
      ...organization,
      workspaces: organization.workspaces.filter((item) => item.id !== workspace.id),
      activeWorkspaceId: nextActiveWorkspaceId,
      deckWorkspaceIds,
    })
  }

  const assignDeck = (deckId: string, workspaceId: string) => {
    updateOrganization({
      ...organization,
      deckWorkspaceIds: { ...organization.deckWorkspaceIds, [deckId]: workspaceId },
    })
  }

  const createNew = async () => {
    setProblem(null)
    try {
      const store = await getPresentationStore()
      const deckId = await createDeck(store, newId)
      assignDeck(
        deckId,
        organization.activeWorkspaceId === ALL_WORKSPACES_ID
          ? PERSONAL_WORKSPACE_ID
          : organization.activeWorkspaceId,
      )
      open(deckId)
    } catch {
      setProblem('A new deck could not be saved on this device.')
    }
  }

  const onAction = (deck: ReadyDeck, action: string) => {
    switch (action) {
      case 'open':
        return open(deck.id)
      case 'present':
        return void navigate({ to: '/present', search: { slide: 1, deck: deck.id } })
      case 'export':
        return void navigate({ to: '/export/$deckId', params: { deckId: deck.id } })
      case 'rename':
        return setRenaming(deck.id)
      case 'duplicate':
        return void run(async () => {
          const copyId = await duplicateDeck(await getPresentationStore(), deck, newId)
          assignDeck(
            copyId,
            organization.deckWorkspaceIds[deck.id] ?? PERSONAL_WORKSPACE_ID,
          )
        }, `“${deck.title}” could not be duplicated.`)
      case 'account:save':
        return void runCloud((userId) => saveToAccount(userId, deck.id))
      case 'account:remove':
        return void runCloud((userId) => removeFromAccount(userId, deck.id))
      case 'delete':
        return setDeleting(deck)
      default:
        if (action.startsWith('move:')) return assignDeck(deck.id, action.slice(5))
    }
  }

  const visibleDecks =
    library.state === 'ready'
      ? library.decks.filter((deck) => {
          const inWorkspace =
            organization.activeWorkspaceId === ALL_WORKSPACES_ID ||
            (organization.deckWorkspaceIds[deck.id] ?? PERSONAL_WORKSPACE_ID) ===
              organization.activeWorkspaceId
          const matchesSearch = deck.title
            .toLocaleLowerCase()
            .includes(search.trim().toLocaleLowerCase())
          return inWorkspace && matchesSearch
        })
      : []
  const activeWorkspace = organization.workspaces.find(
    (workspace) => workspace.id === organization.activeWorkspaceId,
  )

  return (
    <main className="min-h-svh bg-background text-foreground">
      <header className="flex h-16 items-center gap-4 border-b border-border bg-surface px-5 md:px-8">
        <Link
          to="/"
          aria-label="Kofa Deck home"
          className="flex items-center gap-2.5 text-sm tracking-tight"
        >
          <KofaLogo />
          <span>
            Kofa <b className="font-semibold">Deck</b>
          </span>
        </Link>
        <div className="ml-auto hidden max-w-sm flex-1 sm:block">
          <label className="flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-foreground-muted focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
            <Search size={17} aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder="Search presentations"
              aria-label="Search presentations"
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-muted"
            />
          </label>
        </div>
        <ThemePicker />
        <AccountControl />
      </header>

      <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-[1600px] md:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="max-h-64 overflow-y-auto border-b border-border bg-surface px-4 py-5 md:sticky md:top-16 md:h-[calc(100svh-4rem)] md:max-h-none md:overflow-y-auto md:border-b-0 md:border-r md:px-4 md:py-7">
          <p className="mb-2 px-2 font-mono text-[10px] tracking-[.14em] text-foreground-muted">
            LIBRARY
          </p>
          <button
            type="button"
            onClick={() => selectWorkspace(ALL_WORKSPACES_ID)}
            aria-current={
              organization.activeWorkspaceId === ALL_WORKSPACES_ID ? 'page' : undefined
            }
            className={cn(
              'flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm transition-colors',
              organization.activeWorkspaceId === ALL_WORKSPACES_ID
                ? 'bg-surface-muted font-medium'
                : 'text-foreground-muted hover:bg-surface-muted hover:text-foreground',
            )}
          >
            <Clock size={17} aria-hidden /> Recents
          </button>
          <div className="mt-8 flex items-center justify-between px-2">
            <p className="font-mono text-[10px] tracking-[.14em] text-foreground-muted">
              MY WORKSPACES
            </p>
            <button
              type="button"
              onClick={() => setWorkspaceDraft('')}
              aria-label="Create workspace"
              title="Create workspace"
              className="grid size-8 place-items-center rounded-md text-foreground-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Add size={16} aria-hidden />
            </button>
          </div>
          <nav aria-label="Workspaces" className="mt-1 space-y-0.5">
            {organization.workspaces.map((workspace) => {
              const deckCount =
                library.state === 'ready'
                  ? library.decks.filter(
                      (deck) =>
                        (organization.deckWorkspaceIds[deck.id] ??
                          PERSONAL_WORKSPACE_ID) === workspace.id,
                    ).length
                  : 0
              const isRenaming = renamingWorkspace === workspace.id
              return (
                <Menu
                  key={workspace.id}
                  onAction={(action) => {
                    if (action === 'rename') {
                      setWorkspaceRenameDraft(workspace.name)
                      setRenamingWorkspace(workspace.id)
                    } else if (
                      action === 'delete' &&
                      workspace.id !== PERSONAL_WORKSPACE_ID
                    ) {
                      setDeletingWorkspace(workspace)
                    }
                  }}
                >
                  <div className="group flex items-center gap-1">
                    {isRenaming ? (
                      <form
                        onSubmit={renameWorkspace}
                        className="flex h-10 min-w-0 flex-1 items-center gap-1 rounded-lg border border-ring bg-background p-1 pl-2 focus-within:ring-2 focus-within:ring-ring/20"
                      >
                        <label
                          htmlFor={`rename-workspace-${workspace.id}`}
                          className="sr-only"
                        >
                          Workspace name
                        </label>
                        <input
                          id={`rename-workspace-${workspace.id}`}
                          autoFocus
                          value={workspaceRenameDraft}
                          onChange={(event) =>
                            setWorkspaceRenameDraft(event.currentTarget.value)
                          }
                          maxLength={48}
                          className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2"
                          onClick={() => {
                            setRenamingWorkspace(null)
                            setWorkspaceRenameDraft('')
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          size="sm"
                          className="h-7 px-2"
                          disabled={!workspaceRenameDraft.trim()}
                        >
                          Save
                        </Button>
                      </form>
                    ) : (
                      <MenuContextTrigger
                        tabIndex={0}
                        render={
                          <button
                            type="button"
                            onClick={() => selectWorkspace(workspace.id)}
                            aria-current={
                              organization.activeWorkspaceId === workspace.id
                                ? 'page'
                                : undefined
                            }
                            className={cn(
                              'flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 text-left text-sm transition-colors',
                              organization.activeWorkspaceId === workspace.id
                                ? 'bg-surface-muted font-medium'
                                : 'text-foreground-muted hover:bg-surface-muted hover:text-foreground',
                            )}
                          />
                        }
                      >
                        <Folder size={17} aria-hidden />
                        <span className="min-w-0 flex-1 truncate">
                          {workspace.name}
                        </span>
                        <span className="text-xs tabular-nums text-foreground-secondary">
                          {library.state === 'ready' ? deckCount : ''}
                        </span>
                      </MenuContextTrigger>
                    )}
                    {!isRenaming ? (
                      <MenuTrigger
                        aria-label={`More actions for ${workspace.name}`}
                        className="grid size-8 shrink-0 place-items-center rounded-md text-foreground-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <More size={16} aria-hidden />
                      </MenuTrigger>
                    ) : null}
                  </div>
                  <MenuContent className="kd-pop z-50 min-w-44 rounded-md border border-border bg-surface p-1 text-foreground shadow-lg outline-none">
                    <MenuItem value="rename" className={MENU_ITEM}>
                      <MenuItemIcon className="mr-2 text-foreground-muted">
                        <Edit2 size={14} aria-hidden />
                      </MenuItemIcon>
                      Rename workspace
                    </MenuItem>
                    <MenuSeparator className="my-1 h-px bg-border" />
                    <MenuItem
                      value="delete"
                      destructive
                      disabled={workspace.id === PERSONAL_WORKSPACE_ID}
                      className={MENU_ITEM}
                    >
                      <MenuItemIcon className="mr-2 text-accent-text">
                        <Trash size={14} aria-hidden />
                      </MenuItemIcon>
                      Delete workspace…
                    </MenuItem>
                  </MenuContent>
                </Menu>
              )
            })}
          </nav>
          {workspaceDraft !== null ? (
            <form
              onSubmit={createWorkspace}
              className="mt-2 space-y-2 rounded-lg border border-border bg-background p-2"
            >
              <label htmlFor="new-workspace-name" className="sr-only">
                Workspace name
              </label>
              <input
                id="new-workspace-name"
                autoFocus
                value={workspaceDraft}
                onChange={(event) => setWorkspaceDraft(event.currentTarget.value)}
                placeholder="Workspace name"
                maxLength={48}
                className="h-9 w-full rounded-md border border-border bg-surface px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setWorkspaceDraft(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={!workspaceDraft.trim()}>
                  Create
                </Button>
              </div>
            </form>
          ) : null}
          <p className="mt-5 border-t border-border px-2 pt-4 text-xs leading-relaxed text-foreground-secondary">
            Workspaces are stored on this device. They are not shared or synced.
          </p>
        </aside>

        <section className="min-w-0 px-5 py-8 md:px-9 md:py-10">
          <div className="mb-4 sm:hidden">
            <label className="flex h-10 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-foreground-muted focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
              <Search size={17} aria-hidden />
              <input
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                placeholder="Search presentations"
                aria-label="Search presentations"
                className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-muted"
              />
            </label>
          </div>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-[.12em] text-accent">
                Your library
              </p>
              <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
                {activeWorkspace?.name ?? 'Recents'}
              </h1>
              <p className="mt-2 text-sm text-foreground-secondary">
                Your presentations, saved on this device and ready offline.
              </p>
            </div>
            <Button onClick={() => void createNew()} className="h-11 gap-2 px-4">
              <Add size={17} aria-hidden /> New presentation
            </Button>
          </div>

          {(problem ?? cloud.problem) ? (
            <p role="alert" className="mb-4 text-sm text-accent-text">
              {problem ?? cloud.problem}
            </p>
          ) : null}

          {library.state === 'loading' ? (
            <DeckGridSkeleton />
          ) : library.state === 'error' ? (
            <p role="alert" className="text-sm text-accent-text">
              {library.message}
            </p>
          ) : visibleDecks.length === 0 ? (
            search ? (
              <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center">
                <EmptyStateIllustration className="mx-auto size-24" />
                <p className="text-sm font-medium">No presentations found</p>
                <p className="mt-1 text-sm text-foreground-muted">
                  Try another search or choose a different workspace.
                </p>
              </div>
            ) : library.decks.length > 0 ? (
              <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center">
                <EmptyStateIllustration className="mx-auto size-28" />
                <p className="text-sm font-medium">
                  This workspace is ready for a first presentation
                </p>
                <p className="mt-1 text-sm text-foreground-muted">
                  Create a presentation to keep it here.
                </p>
                <Button onClick={() => void createNew()} className="mt-4 gap-1.5">
                  <Add size={16} aria-hidden /> New presentation
                </Button>
              </div>
            ) : (
              <EmptyLibrary onCreate={() => void createNew()} />
            )
          ) : (
            <ul
              aria-label="Presentations"
              className="kd-fade-in grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-6"
            >
              {visibleDecks.map((deck) =>
                deck.state === 'ready' ? (
                  <DeckCard
                    key={deck.id}
                    deck={deck}
                    account={
                      cloud.userId
                        ? cloud.isLinked(deck.id)
                          ? 'saved'
                          : 'available'
                        : undefined
                    }
                    renaming={renaming === deck.id}
                    onOpen={() => open(deck.id)}
                    workspaces={organization.workspaces}
                    workspaceName={
                      organization.workspaces.find(
                        (workspace) =>
                          workspace.id ===
                          (organization.deckWorkspaceIds[deck.id] ??
                            PERSONAL_WORKSPACE_ID),
                      )?.name ?? 'Personal'
                    }
                    onAction={(action) => onAction(deck, action)}
                    onRename={(title) => {
                      setRenaming(null)
                      void run(
                        async () =>
                          renameDeck(await getPresentationStore(), deck, title),
                        `“${deck.title}” changed elsewhere, so it wasn't renamed. Try again.`,
                      )
                    }}
                    onCancelRename={() => setRenaming(null)}
                  />
                ) : (
                  <li
                    key={deck.id}
                    className="rounded-xl border border-dashed border-border p-4 text-xs text-foreground-muted"
                  >
                    A deck on this device can't be opened by this version of Kofa Deck.
                  </li>
                ),
              )}
            </ul>
          )}
          <AccountDecks
            decks={cloud.elsewhere}
            onOpen={async (deck) => {
              if (await runCloud((userId) => downloadFromAccount(userId, deck.id)))
                open(deck.id)
            }}
            onDelete={async (deck) => {
              await runCloud((userId) => removeFromAccount(userId, deck.id))
            }}
          />
        </section>
      </div>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open, details) => {
          const deck = deleting
          if (open) return
          setDeleting(null)
          if (deck && details.returnValue === 'confirm') {
            void run(async () => {
              await deleteDeck(await getPresentationStore(), deck.id)
              unlinkDeck(deck.id)
              const deckWorkspaceIds = { ...organization.deckWorkspaceIds }
              delete deckWorkspaceIds[deck.id]
              updateOrganization({ ...organization, deckWorkspaceIds })
              void sweepUnusedImages({ force: true })
            }, `“${deck.title}” could not be deleted.`)
          }
        }}
      >
        <AlertDialogBackdrop className="fixed inset-0 z-40 bg-black/30" />
        <AlertDialogContent className="fixed left-1/2 top-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border border-border bg-surface p-5 shadow-xl">
          <div className="space-y-1.5">
            <AlertDialogTitle className="text-base font-semibold">
              Delete “{deleting?.title}”?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-foreground-muted">
              {deleting && cloud.isLinked(deleting.id)
                ? 'This deletes it from this device. The copy in your account stays.'
                : "It's saved only on this device, so it can't be recovered afterwards."}
            </AlertDialogDescription>
          </div>
          <div className="flex justify-end gap-2">
            <AlertDialogClose render={<Button variant="outline" />}>
              Cancel
            </AlertDialogClose>
            <AlertDialogClose
              value="confirm"
              render={<Button className="bg-accent-strong hover:bg-accent" />}
            >
              Delete
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deletingWorkspace !== null}
        onOpenChange={(open, details) => {
          const workspace = deletingWorkspace
          if (open) return
          setDeletingWorkspace(null)
          if (workspace && details.returnValue === 'confirm') {
            removeWorkspace(workspace)
          }
        }}
      >
        <AlertDialogBackdrop className="fixed inset-0 z-40 bg-black/30" />
        <AlertDialogContent className="fixed left-1/2 top-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border border-border bg-surface p-5 shadow-xl">
          <div className="space-y-1.5">
            <AlertDialogTitle className="text-base font-semibold">
              Delete “{deletingWorkspace?.name}” workspace?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-foreground-muted">
              {deletingWorkspace &&
              library.state === 'ready' &&
              library.decks.filter(
                (deck) =>
                  (organization.deckWorkspaceIds[deck.id] ?? PERSONAL_WORKSPACE_ID) ===
                  deletingWorkspace.id,
              ).length > 0
                ? 'Its presentations will be moved to Personal. No presentations will be deleted.'
                : 'This removes the workspace from this device. No presentations will be deleted.'}
            </AlertDialogDescription>
          </div>
          <div className="flex justify-end gap-2">
            <AlertDialogClose render={<Button variant="outline" />}>
              Cancel
            </AlertDialogClose>
            <AlertDialogClose
              value="confirm"
              render={<Button className="bg-accent-strong hover:bg-accent" />}
            >
              Delete workspace
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}

function EmptyLibrary({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="grid place-items-center rounded-xl border border-dashed border-border px-6 py-12 text-center">
      <EmptyStateIllustration className="mb-2 size-40" />
      <p className="text-sm font-medium">No decks yet</p>
      <p className="mt-1 text-sm text-foreground-muted">
        Start one and it will appear here.
      </p>
      <Button onClick={onCreate} className="mt-4 gap-1.5">
        <Add size={16} aria-hidden />
        New presentation
      </Button>
    </div>
  )
}

function EmptyStateIllustration({ className }: { className: string }) {
  return (
    <img
      src="/illustrations/deck-empty.png"
      alt=""
      width={500}
      height={500}
      loading="lazy"
      decoding="async"
      className={cn('object-contain', className)}
    />
  )
}

const MENU_ITEM =
  'flex cursor-default items-center rounded px-2 py-1.5 text-xs outline-none data-highlighted:bg-surface-muted data-destructive:text-accent-text'

function DeckCard({
  deck,
  workspaces,
  workspaceName,
  account,
  renaming,
  onOpen,
  onAction,
  onRename,
  onCancelRename,
}: {
  deck: ReadyDeck
  workspaces: HomeOrganization['workspaces']
  workspaceName: string
  /** Whether it is saved to the account; undefined when nobody is signed in. */
  account: 'saved' | 'available' | undefined
  renaming: boolean
  onOpen: () => void
  onAction: (action: string) => void
  onRename: (title: string) => void
  onCancelRename: () => void
}) {
  const slides = deck.document.slides.length
  const [movePickerOpen, setMovePickerOpen] = useState(false)
  const [workspaceSearch, setWorkspaceSearch] = useState('')
  const quickWorkspaces = workspaces.slice(0, 3)
  const matchingWorkspaces = workspaces.filter((workspace) =>
    workspace.name
      .toLocaleLowerCase()
      .includes(workspaceSearch.trim().toLocaleLowerCase()),
  )

  return (
    <li className="group relative">
      <Menu
        onAction={(value) => {
          const action = String(value)
          if (action === 'move:more') {
            setMovePickerOpen(true)
            return
          }
          onAction(action)
        }}
      >
        <MenuContextTrigger
          render={
            <div className="home-deck-card rounded-xl border border-border bg-surface p-2 hover:border-accent focus-within:border-accent" />
          }
        >
          <button
            type="button"
            onClick={onOpen}
            aria-label={`Open ${deck.title}`}
            className="block w-full overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <DeckThumbnail deck={deck} />
          </button>
          <div className="flex items-start gap-2 px-1 pb-1 pt-2.5">
            <div className="min-w-0 flex-1">
              {renaming ? (
                <RenameField
                  title={deck.title}
                  onCommit={onRename}
                  onCancel={onCancelRename}
                />
              ) : (
                <button
                  type="button"
                  onClick={onOpen}
                  className="block w-full truncate text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {deck.title}
                </button>
              )}
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-foreground-secondary">
                <p className="truncate">
                  {workspaceName} · {formatEdited(deck.savedAt)} · {slides}{' '}
                  {slides === 1 ? 'slide' : 'slides'}
                </p>
                {account ? (
                  <CloudMark deckId={deck.id} saved={account === 'saved'} />
                ) : null}
              </div>
              {account ? <AccountProblem deckId={deck.id} /> : null}
            </div>
            <MenuTrigger
              aria-label={`More actions for ${deck.title}`}
              className="grid size-7 shrink-0 place-items-center rounded-md text-foreground-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <More size={16} aria-hidden />
            </MenuTrigger>
          </div>
        </MenuContextTrigger>
        <MenuContent className="kd-pop z-50 min-w-40 rounded-md border border-border bg-surface p-1 shadow-lg outline-none">
          <MenuItem value="open" className={MENU_ITEM}>
            Open
          </MenuItem>
          <MenuItem value="present" className={MENU_ITEM}>
            Present
          </MenuItem>
          <MenuItem value="export" className={MENU_ITEM}>
            Export as PDF
          </MenuItem>
          <MenuSeparator className="my-1 h-px bg-border" />
          <MenuItem value="rename" className={MENU_ITEM}>
            Rename
          </MenuItem>
          <MenuItem value="duplicate" className={MENU_ITEM}>
            Duplicate
          </MenuItem>
          {account ? (
            <MenuItem
              value={account === 'saved' ? 'account:remove' : 'account:save'}
              className={MENU_ITEM}
            >
              {account === 'saved' ? 'Remove from account' : 'Save to account'}
            </MenuItem>
          ) : null}
          {workspaces.length > 1 ? (
            <>
              <MenuSeparator className="my-1 h-px bg-border" />
              <MenuSub>
                <MenuSubTrigger className={`${MENU_ITEM} justify-between`}>
                  Move to workspace
                  <ChevronRight size={13} aria-hidden="true" />
                </MenuSubTrigger>
                <MenuSubContent className="kd-pop z-[60] min-w-44 rounded-md border border-border bg-surface p-1 shadow-lg outline-none">
                  {quickWorkspaces.map((workspace) => (
                    <MenuItem
                      key={workspace.id}
                      value={`move:${workspace.id}`}
                      className={MENU_ITEM}
                    >
                      {workspace.name}
                    </MenuItem>
                  ))}
                  {workspaces.length > 3 ? (
                    <>
                      <MenuSeparator className="my-1 h-px bg-border" />
                      <MenuItem
                        value="move:more"
                        className={`${MENU_ITEM} justify-between`}
                      >
                        More…
                        <ChevronRight size={13} aria-hidden="true" />
                      </MenuItem>
                    </>
                  ) : null}
                </MenuSubContent>
              </MenuSub>
            </>
          ) : null}
          <MenuSeparator className="my-1 h-px bg-border" />
          <MenuItem value="delete" destructive className={MENU_ITEM}>
            Delete…
          </MenuItem>
        </MenuContent>
      </Menu>
      <Dialog
        open={movePickerOpen}
        onOpenChange={(open) => {
          setMovePickerOpen(open)
          if (!open) setWorkspaceSearch('')
        }}
      >
        <DialogBackdrop className="kd-backdrop fixed inset-0 z-[80] bg-black/25 backdrop-blur-[2px]" />
        <DialogContent className="kd-dialog fixed left-1/2 top-1/2 z-[81] flex max-h-[min(680px,calc(100dvh-32px))] w-[min(440px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-surface text-foreground shadow-2xl outline-none">
          <div className="border-b border-border px-5 py-4">
            <DialogTitle className="text-base font-semibold">
              Move to workspace
            </DialogTitle>
            <DialogDescription className="mt-1 text-sm text-foreground-muted">
              Choose a workspace for “{deck.title}”.
            </DialogDescription>
            <label className="mt-4 flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-foreground-muted focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
              <Search size={16} aria-hidden="true" />
              <input
                autoFocus
                value={workspaceSearch}
                onChange={(event) => setWorkspaceSearch(event.currentTarget.value)}
                placeholder="Search workspaces"
                aria-label="Search workspaces"
                className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-muted"
              />
            </label>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2" aria-label="Workspaces">
            {matchingWorkspaces.length ? (
              matchingWorkspaces.map((workspace) => (
                <button
                  key={workspace.id}
                  type="button"
                  onClick={() => {
                    onAction(`move:${workspace.id}`)
                    setMovePickerOpen(false)
                    setWorkspaceSearch('')
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Folder
                    size={16}
                    aria-hidden="true"
                    className="text-foreground-muted"
                  />
                  <span className="truncate">{workspace.name}</span>
                </button>
              ))
            ) : (
              <p className="px-3 py-8 text-center text-sm text-foreground-muted">
                No workspaces match “{workspaceSearch}”.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </li>
  )
}

/** Why a deck isn't in the account yet, in words; the cloud covers the rest. */
function AccountProblem({ deckId }: { deckId: string }) {
  const status = useCloudStore((state) => state.status[deckId])
  if (status?.state !== 'error') return null
  return <p className="mt-1 text-xs text-accent-text">{cloudMessage(status.code)}</p>
}

/** The first slide as it looks once its entrances have played. */
function DeckThumbnail({ deck }: { deck: ReadyDeck }) {
  const { width, height } = deck.document.format
  const first = deck.document.slides[0]
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
      className={cn('block w-full bg-surface-muted')}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      {first ? (
        <>
          <SvgFillRect
            fill={first.background}
            id={`thumbnail-background-${first.id}`}
            width={width}
            height={height}
          />
          <SvgScene nodes={settledPose(first).root} />
        </>
      ) : null}
    </svg>
  )
}

function RenameField({
  title,
  onCommit,
  onCancel,
}: {
  title: string
  onCommit: (title: string) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(title)
  return (
    <input
      autoFocus
      aria-label="Deck name"
      value={draft}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={() => onCommit(draft)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onCommit(draft)
        if (event.key === 'Escape') onCancel()
      }}
      className="w-full rounded border border-ring bg-background px-1.5 py-0.5 text-sm font-medium outline-none"
    />
  )
}

const DECK_COUNT_KEY = 'kofa/library/last-count'

/** Remembers how many decks there were, so the next skeleton shows as many cards. */
function useRememberedDeckCount(count: number | null) {
  useEffect(() => {
    if (count === null) return
    try {
      globalThis.localStorage?.setItem(DECK_COUNT_KEY, String(count))
    } catch {
      // Private browsing may refuse storage; the skeleton falls back to 3 cards.
    }
  }, [count])
}

/**
 * Deck cards as placeholders, measured from the real cards: the same grid,
 * a 16:9 thumbnail, a title line and a details line. As many as there were
 * decks last time, so the grid doesn't change shape when they arrive.
 */
function DeckGridSkeleton() {
  const [count, setCount] = useState(3)
  useEffect(() => {
    try {
      const last = Number(globalThis.localStorage?.getItem(DECK_COUNT_KEY))
      if (Number.isInteger(last) && last > 0) setCount(Math.min(8, last))
    } catch {
      // Keep the default.
    }
  }, [])
  return (
    <SkeletonRegion label="Opening your decks…">
      <ul
        aria-hidden="true"
        className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-5"
      >
        {Array.from({ length: count }, (_, index) => (
          <li key={index} className="rounded-xl border border-border bg-surface p-2">
            <Skeleton className="aspect-video w-full rounded-lg" />
            <div className="flex items-start gap-2 px-1 pb-1 pt-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex h-5 items-center">
                  <Skeleton className="h-3 w-3/5 rounded" />
                </div>
                <div className="mt-0.5 flex h-4 items-center">
                  <Skeleton className="h-2.5 w-2/5 rounded" />
                </div>
              </div>
              <div className="size-7 shrink-0" />
            </div>
          </li>
        ))}
      </ul>
    </SkeletonRegion>
  )
}
