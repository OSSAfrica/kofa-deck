import { useRouterState } from '@tanstack/react-router'
import { useState, useSyncExternalStore } from 'react'
import { Refresh } from 'reicon-react'
import Loader from 'reicon-react/icons/Loader'
import { Button } from '@/components/ui/button'
import { applyUpdate } from '@/lib/offline/service-worker'
import { getWaitingWorker, subscribeToUpdates } from '@/lib/offline/update-store'

/**
 * "A new version is ready" toast (ADR 0006, decision 2). The new version only
 * takes over when the user clicks Reload. Hidden while presenting, so a talk
 * is never interrupted; "Later" hides it until the next update arrives.
 */
export function UpdatePrompt() {
  const waiting = useSyncExternalStore(subscribeToUpdates, getWaitingWorker, () => null)
  const presenting = useRouterState({
    select: (state) => state.location.pathname === '/present',
  })
  const [dismissed, setDismissed] = useState<ServiceWorker | null>(null)
  const [busy, setBusy] = useState(false)

  if (!waiting || presenting || dismissed === waiting) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-14 right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] items-start gap-3 rounded-lg border border-border bg-surface p-3 shadow-[0_8px_24px_-12px_rgb(40_41_37/0.25)]"
    >
      <Refresh size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">
          A new version of Kofa is ready
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">
          Reload to update. Your work is saved first.
        </p>
        <div className="mt-2.5 flex gap-2">
          <Button
            size="sm"
            disabled={busy}
            onClick={() => {
              setBusy(true)
              void applyUpdate()
            }}
          >
            {busy ? (
              <>
                <Loader
                  size={14}
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
                Reloading…
              </>
            ) : (
              'Reload'
            )}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDismissed(waiting)}>
            Later
          </Button>
        </div>
      </div>
    </div>
  )
}
