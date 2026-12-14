import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Add, More } from 'reicon-react'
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
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/react/menu'
import { settledPose } from '@kofa/engine'
import { SvgFillRect } from '@/lib/fills'
import { SvgScene } from '@/components/editor/svg-scene'
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import {
  createDeck,
  deleteDeck,
  duplicateDeck,
  loadLibrary,
  renameDeck,
  type DeckSummary,
} from '@/lib/decks/library'
import { sweepUnusedImages } from '@/lib/assets/sweep'
import { getPresentationStore } from '@/lib/persistence/presentation-storage'
import { formatEdited } from '@/lib/ui-copy'
import { cn } from '@/lib/utils'
import { KofaLogo } from '@/components/brand/kofa-logo'
import { ThemePicker } from '@/components/app/theme-picker'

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
    void refresh()
    // Tidy away images no deck uses any more, at most once a day.
    void sweepUnusedImages()
    // Another tab may add, rename or delete decks.
    const onFocus = () => void refresh()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refresh])

  const run = async (action: () => Promise<unknown>, failure: string) => {
    setProblem(null)
    try {
      await action()
    } catch {
      setProblem(failure)
    }
    await refresh()
  }

  const open = (deckId: string) =>
    void navigate({ to: '/deck/$deckId', params: { deckId } })

  const createNew = async () => {
    setProblem(null)
    try {
      const store = await getPresentationStore()
      open(await createDeck(store, newId))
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
        return void run(
          async () => duplicateDeck(await getPresentationStore(), deck, newId),
          `“${deck.title}” could not be duplicated.`,
        )
      case 'delete':
        return setDeleting(deck)
    }
  }

  return (
    <main className="min-h-svh bg-[var(--background)] text-[var(--foreground)]">
      <header className="flex h-14 items-center border-b border-[var(--border)] bg-[var(--surface)] px-6">
        <div className="flex items-center gap-2.5 text-sm tracking-tight">
          <KofaLogo />
          <span>
            Kofa <b className="font-semibold">Deck</b>
          </span>
        </div>
        <Link
          to="/lab"
          className="ml-auto text-xs text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
        >
          Engine lab
        </Link>
        <div className="ml-3">
          <ThemePicker />
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Your decks</h1>
            <p className="mt-1 text-sm text-[var(--foreground-muted)]">
              Saved on this device. They work offline.
            </p>
          </div>
          <Button onClick={() => void createNew()} className="gap-1.5">
            <Add size={16} aria-hidden />
            New presentation
          </Button>
        </div>

        {problem ? (
          <p role="alert" className="mb-4 text-sm text-[var(--accent-strong)]">
            {problem}
          </p>
        ) : null}

        {library.state === 'loading' ? (
          <DeckGridSkeleton />
        ) : library.state === 'error' ? (
          <p role="alert" className="text-sm text-[var(--accent-strong)]">
            {library.message}
          </p>
        ) : library.decks.length === 0 ? (
          <EmptyLibrary onCreate={() => void createNew()} />
        ) : (
          <ul
            aria-label="Decks"
            className="kd-fade-in grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-5"
          >
            {library.decks.map((deck) =>
              deck.state === 'ready' ? (
                <DeckCard
                  key={deck.id}
                  deck={deck}
                  renaming={renaming === deck.id}
                  onOpen={() => open(deck.id)}
                  onAction={(action) => onAction(deck, action)}
                  onRename={(title) => {
                    setRenaming(null)
                    void run(
                      async () => renameDeck(await getPresentationStore(), deck, title),
                      `“${deck.title}” changed elsewhere, so it wasn't renamed. Try again.`,
                    )
                  }}
                  onCancelRename={() => setRenaming(null)}
                />
              ) : (
                <li
                  key={deck.id}
                  className="rounded-xl border border-dashed border-[var(--border)] p-4 text-xs text-[var(--foreground-muted)]"
                >
                  A deck on this device can't be opened by this version of Kofa Deck.
                </li>
              ),
            )}
          </ul>
        )}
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
              void sweepUnusedImages({ force: true })
            }, `“${deck.title}” could not be deleted.`)
          }
        }}
      >
        <AlertDialogBackdrop className="fixed inset-0 z-40 bg-black/30" />
        <AlertDialogContent className="fixed left-1/2 top-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
          <div className="space-y-1.5">
            <AlertDialogTitle className="text-base font-semibold">
              Delete “{deleting?.title}”?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-[var(--foreground-muted)]">
              It's saved only on this device, so it can't be recovered afterwards.
            </AlertDialogDescription>
          </div>
          <div className="flex justify-end gap-2">
            <AlertDialogClose render={<Button variant="outline" />}>
              Cancel
            </AlertDialogClose>
            <AlertDialogClose
              value="confirm"
              render={
                <Button className="bg-[var(--accent-strong)] hover:bg-[var(--accent)]" />
              }
            >
              Delete
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}

function EmptyLibrary({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="grid place-items-center rounded-xl border border-dashed border-[var(--border)] px-6 py-16 text-center">
      <p className="text-sm font-medium">No decks yet</p>
      <p className="mt-1 text-sm text-[var(--foreground-muted)]">
        Start one and it will appear here.
      </p>
      <Button onClick={onCreate} className="mt-4 gap-1.5">
        <Add size={16} aria-hidden />
        New presentation
      </Button>
    </div>
  )
}

const MENU_ITEM =
  'flex cursor-default items-center rounded px-2 py-1.5 text-xs outline-none data-[highlighted]:bg-[var(--surface-muted)] data-[destructive]:text-[var(--accent-strong)]'

function DeckCard({
  deck,
  renaming,
  onOpen,
  onAction,
  onRename,
  onCancelRename,
}: {
  deck: ReadyDeck
  renaming: boolean
  onOpen: () => void
  onAction: (action: string) => void
  onRename: (title: string) => void
  onCancelRename: () => void
}) {
  const slides = deck.document.slides.length
  return (
    <li className="group relative">
      <Menu onAction={(value) => onAction(String(value))}>
        <MenuContextTrigger
          render={
            <div className="home-deck-card rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 hover:border-[var(--accent)] focus-within:border-[var(--accent)]" />
          }
        >
          <button
            type="button"
            onClick={onOpen}
            aria-label={`Open ${deck.title}`}
            className="block w-full overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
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
                  className="block w-full truncate text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  {deck.title}
                </button>
              )}
              <p className="mt-0.5 truncate text-xs text-[var(--foreground-muted)]">
                {formatEdited(deck.savedAt)} · {slides}{' '}
                {slides === 1 ? 'slide' : 'slides'}
              </p>
            </div>
            <MenuTrigger
              aria-label={`More actions for ${deck.title}`}
              className="grid size-7 shrink-0 place-items-center rounded-md text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <More size={16} aria-hidden />
            </MenuTrigger>
          </div>
        </MenuContextTrigger>
        <MenuContent className="kd-pop z-50 min-w-40 rounded-md border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg outline-none">
          <MenuItem value="open" className={MENU_ITEM}>
            Open
          </MenuItem>
          <MenuItem value="present" className={MENU_ITEM}>
            Present
          </MenuItem>
          <MenuItem value="export" className={MENU_ITEM}>
            Export as PDF
          </MenuItem>
          <MenuSeparator className="my-1 h-px bg-[var(--border)]" />
          <MenuItem value="rename" className={MENU_ITEM}>
            Rename
          </MenuItem>
          <MenuItem value="duplicate" className={MENU_ITEM}>
            Duplicate
          </MenuItem>
          <MenuSeparator className="my-1 h-px bg-[var(--border)]" />
          <MenuItem value="delete" destructive className={MENU_ITEM}>
            Delete…
          </MenuItem>
        </MenuContent>
      </Menu>
    </li>
  )
}

/** The first slide as it looks once its entrances have played. */
function DeckThumbnail({ deck }: { deck: ReadyDeck }) {
  const { width, height } = deck.document.format
  const first = deck.document.slides[0]
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
      className={cn('block w-full bg-[var(--surface-muted)]')}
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
      className="w-full rounded border border-[var(--ring)] bg-[var(--background)] px-1.5 py-0.5 text-sm font-medium outline-none"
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
          <li
            key={index}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2"
          >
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
