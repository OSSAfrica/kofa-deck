import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/react/alert-dialog'
import { Cloud } from 'reicon-react'
import { Button } from '@/components/ui/button'
import type { RemoteDeck } from '@/lib/cloud/remote'
import { formatEdited } from '@/lib/ui-copy'

/** Presentations in the account that this device isn't keeping up to date. */
export function AccountDecks({
  decks,
  onOpen,
  onDelete,
}: {
  decks: RemoteDeck[]
  onOpen: (deck: RemoteDeck) => Promise<void>
  onDelete: (deck: RemoteDeck) => Promise<void>
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<RemoteDeck | null>(null)
  if (decks.length === 0) return null
  const run = async (deck: RemoteDeck, action: (deck: RemoteDeck) => Promise<void>) => {
    setBusy(deck.id)
    await action(deck).finally(() => setBusy(null))
  }
  return (
    <section aria-labelledby="account-decks-title" className="mt-10">
      <h2 id="account-decks-title" className="text-lg font-semibold">
        In your account
      </h2>
      <p className="mt-1 text-sm text-foreground-secondary">
        Not being kept up to date on this device. Open one to bring it here.
      </p>
      <ul className="mt-4 divide-y divide-border rounded-xl border border-border bg-surface">
        {decks.map((deck) => (
          <li key={deck.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Cloud size={18} aria-hidden className="text-foreground-muted" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{deck.title || 'Untitled'}</p>
              <p className="text-xs text-foreground-secondary">
                {formatEdited(new Date(deck.updatedAt))}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={busy !== null}
              onClick={() => void run(deck, onOpen)}
            >
              {busy === deck.id ? 'Working…' : 'Open'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy !== null}
              aria-label={`Delete ${deck.title} from your account`}
              onClick={() => setDeleting(deck)}
            >
              Delete…
            </Button>
          </li>
        ))}
      </ul>
      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open, details) => {
          const deck = deleting
          if (open) return
          setDeleting(null)
          if (deck && details.returnValue === 'confirm') void run(deck, onDelete)
        }}
      >
        <AlertDialogBackdrop className="fixed inset-0 z-40 bg-black/30" />
        <AlertDialogContent className="fixed left-1/2 top-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border border-border bg-surface p-5 shadow-xl">
          <div className="space-y-1.5">
            <AlertDialogTitle className="text-base font-semibold">
              Delete “{deleting?.title}” from your account?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-foreground-muted">
              It can’t be recovered from your account. Devices that already have a copy
              keep it.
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
    </section>
  )
}
