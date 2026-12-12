import { memo, useCallback, useLayoutEffect, useRef } from 'react'
import { Copy, Plus } from 'reicon-react'
import type { PresentationDocument } from '@kofa/engine'
import { SvgScene } from '@/components/editor/svg-scene'
import { Button } from '@/components/ui/button'

type Slide = PresentationDocument['slides'][number]

export type SlideRailProps = {
  slides: Slide[]
  selectedSlideId: string
  onSelectSlide: (id: string) => void
  onAddSlide: () => void
  onDuplicateSlide: (id: string) => void
}

/**
 * Slide list for the workspace. Memoized at two levels: the rail skips
 * rendering when `slides` is unchanged (for example while the deck title is
 * edited), and each item re-renders only when its own slide object, position
 * or selection changes. Callbacks may be inline; they are read through a ref.
 */
export const SlideRail = memo(function SlideRail({
  slides,
  selectedSlideId,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
}: SlideRailProps) {
  const select = useStableCallback(onSelectSlide)
  const duplicate = useStableCallback(onDuplicateSlide)

  return (
    <aside className="flex min-h-0 flex-col border-r border-[var(--border)] bg-[var(--surface)]">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border)] px-4">
        <h2 className="text-xs font-semibold">Slides</h2>
        <span className="font-mono text-[10px] text-[var(--foreground-faint)]">
          {String(slides.length).padStart(2, '0')}
        </span>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {slides.map((item, index) => (
          <SlideRailItem
            key={item.id}
            slide={item}
            index={index}
            selected={item.id === selectedSlideId}
            onSelect={select}
            onDuplicate={duplicate}
          />
        ))}
      </div>
      <div className="border-t border-[var(--border)] p-3">
        <Button variant="outline" size="sm" className="w-full" onClick={onAddSlide}>
          <Plus size={15} weight="Outline" />
          Add slide
        </Button>
      </div>
    </aside>
  )
})

const SlideRailItem = memo(function SlideRailItem({
  slide,
  index,
  selected,
  onSelect,
  onDuplicate,
}: {
  slide: Slide
  index: number
  selected: boolean
  onSelect: (id: string) => void
  onDuplicate: (id: string) => void
}) {
  return (
    <div
      className={`group relative rounded-md p-1.5 transition-colors ${selected ? 'bg-[var(--surface-muted)]' : 'hover:bg-[var(--surface-muted)]/70'}`}
    >
      <button
        aria-label={`Select slide ${index + 1}: ${slide.title}`}
        aria-pressed={selected}
        onClick={() => onSelect(slide.id)}
        className="block w-full text-left"
      >
        <SlideThumbnail slide={slide} />
        <span className="mt-1.5 flex items-center gap-2 px-1 text-[10px]">
          <span className="font-mono text-[var(--foreground-faint)]">
            {String(index + 1).padStart(2, '0')}
          </span>
          <span className="truncate text-[var(--foreground-muted)]">{slide.title}</span>
        </span>
      </button>
      <button
        type="button"
        aria-label={`Duplicate slide ${index + 1}: ${slide.title}`}
        title="Duplicate slide"
        onClick={() => onDuplicate(slide.id)}
        className="absolute right-2 top-2 grid size-7 place-items-center rounded border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground-muted)] opacity-0 shadow-sm transition-opacity hover:text-[var(--foreground)] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] group-hover:opacity-100"
      >
        <Copy size={13} weight="Outline" />
      </button>
    </div>
  )
})

/** Re-renders only when its slide object changes; unchanged slides keep their identity. Draws groups recursively. */
export const SlideThumbnail = memo(function SlideThumbnail({
  slide,
}: {
  slide: Slide
}) {
  return (
    <svg
      viewBox="0 0 960 540"
      aria-hidden="true"
      className="block aspect-video w-full overflow-hidden rounded-sm border border-[var(--border)]"
      style={{ background: slide.background }}
    >
      <SvgScene nodes={slide.root} />
    </svg>
  )
})

/** A callback with a stable identity that always calls the latest `callback`. */
function useStableCallback<A extends unknown[]>(callback: (...args: A) => void) {
  const latest = useRef(callback)
  useLayoutEffect(() => {
    latest.current = callback
  })
  return useCallback((...args: A) => latest.current(...args), [])
}
