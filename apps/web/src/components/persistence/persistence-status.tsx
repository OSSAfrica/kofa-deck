import { useEffect, useRef, useState, type ReactNode } from 'react'
import { WorkspaceSkeleton } from '@/components/workspace/workspace-skeleton'
import { useNetworkState, useVisibilityChange } from '@uidotdev/usehooks'
import {
  AlertTriangle,
  Clock,
  CloseCircle,
  CloudCheck,
  CloudCross,
  WifiOff,
  CloudUpload,
  InfoCircle,
} from 'reicon-react'
import { Button } from '@/components/ui/button'
import type { PersistedDocument } from '@/hooks/use-persisted-document'
import type { SaveState } from '@/lib/persistence/autosave'
import { cloudMessage, useCloudStore } from '@/lib/cloud/cloud-store'
import { cn } from '@/lib/utils'

type ReadyPersistence = Extract<PersistedDocument, { phase: 'ready' }>

/**
 * Save indicator plus recovery and conflict prompts for a persisted document.
 * Render only when `phase === 'ready'`: the usehooks hooks used here are client-only.
 */
export function PersistenceStatus({ persistence }: { persistence: ReadyPersistence }) {
  const visible = useVisibilityChange()
  const { online } = useNetworkState()
  const { flush } = persistence

  useEffect(() => {
    if (!visible) void flush()
  }, [visible, flush])

  return (
    <>
      <PersistenceBanner persistence={persistence} />
      <SaveIndicator
        state={persistence.saveState}
        offline={online === false}
        deckId={persistence.document.id}
      />
    </>
  )
}

const indicatorCopy: Record<SaveState['kind'], string> = {
  saved: 'Saved on this device',
  pending: 'Unsaved changes',
  saving: 'Saving…',
  conflict: 'Not saved: changed in another tab',
  error: 'Not saved',
  paused: 'Autosave off',
}

function SaveIndicator({
  state,
  offline,
  deckId,
}: {
  state: SaveState
  offline: boolean
  deckId: string
}) {
  const statusKey = `${state.kind}:${offline ? 'offline' : 'online'}`
  const previousStatusKey = useRef(statusKey)
  const statusChanged = previousStatusKey.current !== statusKey
  useEffect(() => {
    previousStatusKey.current = statusKey
  }, [statusKey])
  const now = useNow(state.kind === 'saved' && state.savedAt ? 30_000 : null)
  const Icon =
    state.kind === 'saved'
      ? CloudCheck
      : state.kind === 'saving'
        ? CloudUpload
        : state.kind === 'pending'
          ? Clock
          : CloudCross
  const attention = state.kind === 'conflict' || state.kind === 'error'
  const label =
    state.kind === 'saved' && state.savedAt
      ? `Saved ${formatRelative(state.savedAt, now)}`
      : indicatorCopy[state.kind]

  return (
    <div
      role="status"
      aria-live="polite"
      title={
        state.kind === 'error'
          ? state.message
          : offline
            ? "You're offline. Changes keep saving on this device."
            : undefined
      }
      className={cn(
        // Sits above any panel docked at the bottom (--bottom-dock).
        'pointer-events-none fixed bottom-[calc(0.75rem+var(--bottom-dock,0px))] left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium tabular-nums shadow-[0_1px_2px_rgb(40_41_37/0.06)] backdrop-blur-sm transition-colors',
        attention
          ? 'border-accent/30 bg-surface text-accent-text'
          : 'border-border bg-surface/90 text-foreground-muted',
      )}
    >
      <span
        key={statusKey}
        className={cn('flex items-center gap-1.5', statusChanged && 'kd-fade-in')}
      >
        <Icon size={13} weight={attention ? 'Filled' : 'Outline'} aria-hidden />
        <span>{label}</span>
        {offline ? (
          <span className="flex items-center gap-1 border-l border-border pl-1.5 text-foreground-muted">
            <WifiOff size={12} aria-hidden />
            Offline
          </span>
        ) : null}
        <AccountIndicator deckId={deckId} />
      </span>
    </div>
  )
}

/** Whether a deck saved to an account is up to date there. Nothing for other decks. */
function AccountIndicator({ deckId }: { deckId: string }) {
  const linked = useCloudStore((state) => Boolean(state.links[deckId]))
  const status = useCloudStore((state) => state.status[deckId])
  if (!linked) return null
  const failed = status?.state === 'error'
  return (
    <span
      title={failed ? cloudMessage(status.code) : undefined}
      className={cn(
        'pointer-events-auto border-l border-border pl-1.5',
        failed && 'text-accent-text',
      )}
    >
      {failed ? 'Not in your account yet' : status ? 'Sending…' : 'In your account'}
      {failed && <span className="sr-only">. {cloudMessage(status.code)}</span>}
    </span>
  )
}

function PersistenceBanner({ persistence }: { persistence: ReadyPersistence }) {
  const { saveState, notice } = persistence

  if (saveState.kind === 'conflict') {
    return (
      <Banner
        tone="attention"
        icon={<AlertTriangle size={16} weight="Filled" aria-hidden />}
        title="This deck was changed in another tab"
        body="Autosave is paused so neither copy is lost. Load the other tab's version, or keep the one you're looking at and overwrite it."
      >
        <Button
          size="sm"
          variant="outline"
          onClick={() => void persistence.reloadLatest()}
        >
          Load latest
        </Button>
        <Button size="sm" onClick={() => void persistence.keepMine()}>
          Keep mine
        </Button>
      </Banner>
    )
  }

  if (!notice) return null

  switch (notice.kind) {
    case 'recovered':
      return (
        <Banner
          tone="info"
          icon={<InfoCircle size={16} aria-hidden />}
          title="Recovered your deck from an earlier save"
          body={`The most recent save couldn't be read, so Kofa opened the last good one. ${notice.skipped.length === 1 ? 'One save was' : `${notice.skipped.length} saves were`} skipped.`}
          onDismiss={persistence.dismissNotice}
        />
      )
    case 'newer-version':
      return (
        <Banner
          tone="attention"
          icon={<AlertTriangle size={16} weight="Filled" aria-hidden />}
          title="Saved by a newer version of Kofa"
          body={`This deck uses format ${notice.schemaVersion}. Update Kofa to open it. Autosave is off so the newer copy isn't overwritten.`}
        />
      )
    case 'unreadable':
      return (
        <Banner
          tone="attention"
          icon={<AlertTriangle size={16} weight="Filled" aria-hidden />}
          title="The saved deck couldn't be read"
          body="Every saved copy on this device is damaged. You're seeing a starter deck, and autosave is off until you choose to replace the saved copy."
        >
          <Button size="sm" onClick={persistence.startFresh}>
            Replace with this deck
          </Button>
        </Banner>
      )
    case 'unavailable':
      return (
        <Banner
          tone="attention"
          icon={<CloudCross size={16} weight="Filled" aria-hidden />}
          title="Changes won't be saved on this device"
          body={`Browser storage isn't available (${notice.message}). Private browsing and strict storage settings can cause this.`}
          onDismiss={persistence.dismissNotice}
        />
      )
  }
}

function Banner({
  tone,
  icon,
  title,
  body,
  children,
  onDismiss,
}: {
  tone: 'info' | 'attention'
  icon: ReactNode
  title: string
  body: string
  children?: ReactNode
  onDismiss?: () => void
}) {
  return (
    <div
      role={tone === 'attention' ? 'alert' : 'status'}
      className="fixed left-1/2 top-[4.25rem] z-50 w-[min(34rem,calc(100vw-2rem))] -translate-x-1/2 rounded-lg border border-border bg-surface p-3 shadow-[0_8px_24px_-12px_rgb(40_41_37/0.25)]"
    >
      <div className="flex gap-3">
        <span
          className={cn(
            'mt-0.5 shrink-0',
            tone === 'attention' ? 'text-accent' : 'text-foreground-muted',
          )}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">{title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">{body}</p>
          {children ? (
            <div className="mt-2.5 flex flex-wrap gap-2">{children}</div>
          ) : null}
        </div>
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss"
            className="-m-1 size-7 shrink-0 rounded-md p-1 text-foreground-faint transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <CloseCircle size={18} aria-hidden />
          </button>
        ) : null}
      </div>
    </div>
  )
}

/** The editor while its deck opens: a skeleton measured from the loaded editor. */
export function WorkspaceLoading({ deckId }: { deckId?: string }) {
  return <WorkspaceSkeleton deckId={deckId} />
}

function useNow(intervalMs: number | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (intervalMs === null) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

function formatRelative(date: Date, now: number) {
  const seconds = Math.round((now - date.getTime()) / 1000)
  if (seconds < 45) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  return `at ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
}
