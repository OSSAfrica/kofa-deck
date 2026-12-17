'use client'

import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ACTIVITY_GUIDE, useActivityLogStore } from '@/lib/activity/activity-log'
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/react/dialog'

export function ActivityLogDialog() {
  const entries = useActivityLogStore((state) => state.entries)
  const open = useActivityLogStore((state) => state.open)
  const setOpen = useActivityLogStore((state) => state.setOpen)
  const clear = useActivityLogStore((state) => state.clear)
  const [copied, setCopied] = useState(false)
  const copyEntries = useMemo(
    () =>
      entries.map(({ at, code, details, level, summary }) => ({
        time: new Date(at).toISOString(),
        level,
        code,
        summary,
        ...(details ? { details } : {}),
      })),
    [entries],
  )

  const copyLog = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(copyEntries, null, 2))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label="Open activity and diagnostics"
        title="Activity and diagnostics"
        onClick={() => setOpen(true)}
      >
        Activity
        {entries.some((entry) => entry.level === 'error') ? (
          <span
            aria-label="Contains errors"
            className="size-1.5 rounded-full bg-destructive"
          />
        ) : null}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogBackdrop className="kd-backdrop fixed inset-0 z-[140] bg-black/25 backdrop-blur-[2px]" />
        <DialogContent className="kd-dialog fixed left-1/2 top-1/2 z-[141] flex max-h-[min(680px,calc(100dvh-32px))] w-[min(620px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-surface text-foreground shadow-2xl outline-none">
          <header className="flex items-start gap-4 border-b border-border p-5">
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-base font-semibold">
                Activity &amp; diagnostics
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs leading-relaxed text-foreground-muted">
                Recent actions and errors stay on this device. Details avoid slide text
                and spreadsheet contents.
              </DialogDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close activity log"
              onClick={() => setOpen(false)}
            >
              ×
            </Button>
          </header>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
            {entries.length === 0 ? (
              <div className="grid flex-1 place-items-center py-10 text-center">
                <div>
                  <p className="text-sm font-medium">Nothing to show yet</p>
                  <p className="mt-1 text-xs text-foreground-muted">
                    Useful details appear here when an import or editor action needs
                    attention.
                  </p>
                </div>
              </div>
            ) : (
              <ol className="space-y-2">
                {entries.map((entry) => {
                  const guide = ACTIVITY_GUIDE[entry.code]
                  return (
                    <li
                      key={entry.id}
                      className="rounded-lg border border-border bg-surface p-3"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-1.5 size-2 shrink-0 rounded-full ${entry.level === 'error' ? 'bg-destructive' : entry.level === 'warning' ? 'bg-amber-500' : 'bg-accent'}`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                            <p className="text-xs font-medium">{entry.summary}</p>
                            <time
                              className="text-[10px] tabular-nums text-foreground-faint"
                              dateTime={new Date(entry.at).toISOString()}
                            >
                              {new Intl.DateTimeFormat(undefined, {
                                hour: 'numeric',
                                minute: '2-digit',
                                second: '2-digit',
                              }).format(entry.at)}
                            </time>
                          </div>
                          <code className="mt-1 block text-[10px] text-foreground-muted">
                            {entry.code}
                          </code>
                          <p className="mt-2 text-xs leading-relaxed text-foreground-muted">
                            {guide.help}
                          </p>
                          {entry.details ? (
                            <p className="mt-1 text-[11px] leading-relaxed text-foreground-faint">
                              {entry.details}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>
          <footer className="flex items-center gap-2 border-t border-border p-3">
            <span className="mr-auto text-[10px] text-foreground-faint">
              {entries.length} of 200 recent entries
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={entries.length === 0}
              onClick={clear}
            >
              Clear
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={entries.length === 0}
              onClick={() => void copyLog()}
            >
              {copied ? 'Copied' : 'Copy details'}
            </Button>
          </footer>
        </DialogContent>
      </Dialog>
    </>
  )
}
