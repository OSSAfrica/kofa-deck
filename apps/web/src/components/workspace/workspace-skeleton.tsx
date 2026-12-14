import { useEffect, useState } from 'react'
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton'

/**
 * The editor while its deck opens, measured from the loaded editor with
 * Playwright: a 56 px top bar; a 208 px slide rail (48 px header, 171 px
 * thumbnails every 129 px, an Add slide footer); the canvas (48 px header and
 * a 16:9 page fitted inside a 40 px margin); the 272 px Design panel; and the
 * 52 px tab rail. Fixed labels are real text; only loading content is a
 * placeholder, so nothing jumps when the deck arrives.
 */
export function WorkspaceSkeleton({ deckId }: { deckId?: string }) {
  const [format, setFormat] = useState({ width: 960, height: 540 })
  useEffect(() => {
    if (!deckId) return
    try {
      const saved = localStorage.getItem(`kofa:deck-format:${deckId}`)
      const parsed = saved
        ? (JSON.parse(saved) as { width?: number; height?: number })
        : null
      if (
        parsed &&
        Number.isFinite(parsed.width) &&
        Number.isFinite(parsed.height) &&
        parsed.width! > 0 &&
        parsed.height! > 0
      )
        setFormat({ width: parsed.width!, height: parsed.height! })
    } catch {
      // A stale cache must not prevent the editor from opening.
    }
  }, [deckId])

  const ratio = `${format.width} / ${format.height}`
  return (
    <SkeletonRegion
      label="Opening your deck…"
      className="flex h-dvh flex-col bg-[var(--background)] text-[var(--foreground)]"
    >
      <div aria-hidden="true" className="contents">
        {/* Top bar: back, logo, title · insert tools · undo, redo, Share, Present. */}
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4">
          <Skeleton className="size-4 rounded" />
          <Skeleton className="size-7 rounded-md" />
          <Skeleton className="h-3.5 w-36 rounded" />
          <div className="mx-auto hidden items-center gap-3 md:flex">
            {[58, 70, 90, 66, 66].map((width, index) => (
              <Skeleton key={index} className="h-8 rounded-md" style={{ width }} />
            ))}
          </div>
          <div className="ml-auto flex items-center gap-3 md:ml-0">
            <Skeleton className="hidden size-4 rounded sm:block" />
            <Skeleton className="hidden size-4 rounded sm:block" />
            <Skeleton className="h-9 w-[78px] rounded-md" />
            <Skeleton className="size-9 rounded-md" />
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          {/* Slide rail. */}
          <aside className="flex w-52 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] max-[760px]:hidden">
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border)] px-4">
              <span className="text-[13px] font-semibold">Slides</span>
              <Skeleton className="h-3 w-5 rounded" />
            </div>
            <div className="flex-1 space-y-3 overflow-hidden px-[18px] pt-[18px]">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="space-y-1.5">
                  <Skeleton
                    className="w-full rounded-md"
                    style={{ aspectRatio: ratio }}
                  />
                  <div className="flex h-[15px] items-center gap-2">
                    <Skeleton className="h-2.5 w-4 rounded" />
                    <Skeleton className="h-2.5 w-3/5 rounded" />
                  </div>
                </div>
              ))}
            </div>
            <div className="shrink-0 border-t border-[var(--border)] p-3">
              <Skeleton className="h-8 w-full rounded-md" />
            </div>
          </aside>

          {/* Canvas. */}
          <section className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-12 shrink-0 items-center gap-3 border-b border-[var(--border)] px-4">
              <Skeleton className="h-3 w-40 rounded" />
              <Skeleton className="h-2.5 w-12 rounded" />
              <Skeleton className="ml-auto h-3 w-10 rounded" />
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center p-10">
              <Skeleton
                className="max-h-full w-full max-w-[min(100%,calc((100dvh-104px-80px)*16/9))] rounded-none shadow-[0_1px_2px_rgba(0,0,0,0.06),0_8px_28px_rgba(0,0,0,0.08)]"
                style={{
                  aspectRatio: ratio,
                  maxWidth: `min(100%, calc((100dvh - 184px) * ${format.width} / ${format.height}))`,
                }}
              />
            </div>
          </section>

          {/* Design panel. */}
          <aside className="flex w-[272px] shrink-0 flex-col border-l border-[var(--border)] bg-[var(--surface)] max-[760px]:hidden">
            <div className="flex h-12 shrink-0 items-center border-b border-[var(--border)] px-4">
              <span className="text-xs font-semibold">Design</span>
            </div>
            <div className="space-y-4 px-4 pt-4">
              <Skeleton className="h-3.5 w-24 rounded" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-3 w-16 rounded" />
                <Skeleton className="ml-auto size-9 rounded-md" />
                <Skeleton className="h-9 w-[7.5rem] rounded-md" />
              </div>
            </div>
          </aside>

          {/* Tab rail. */}
          <nav className="flex w-[52px] shrink-0 flex-col items-center gap-1 border-l border-[var(--border)] bg-[var(--surface)] pt-3 max-[760px]:hidden">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="size-10 rounded-lg" />
            ))}
          </nav>
        </div>
      </div>
    </SkeletonRegion>
  )
}
