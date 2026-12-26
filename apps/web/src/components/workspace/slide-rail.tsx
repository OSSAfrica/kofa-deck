import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { Copy, Plus, Trash } from 'reicon-react'
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/react/alert-dialog'
import {
  createMenuController,
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuSeparator,
} from '@ui-sdk/react/menu'
import type { PresentationDocument, Size } from '@kofa/engine'
import { SvgScene } from '@/components/editor/svg-scene'
import { SvgFillRect } from '@/lib/fills'
import { popupContainer } from '@/lib/popup-container'
import { Button } from '@/components/ui/button'
import { SlideOrderItem, SlideOrderRoot } from './slide-order-behavior'
import { InlineSlideTitle } from './inline-slide-title'

type Slide = PresentationDocument['slides'][number]
type SlideMenuPayload = { id: string; title: string; index: number }

export type SlideRailProps = {
  slides: Slide[]
  format: Size
  selectedSlideId: string
  onSelectSlide: (id: string) => void
  onAddSlide: () => void
  onDuplicateSlide: (id: string) => void
  onDeleteSlide: (id: string) => void
  onReorderSlides: (ids: string[]) => void
  onRenameSlide: (id: string, title: string | null) => void
}

/**
 * Slide list for the workspace. Memoized at two levels: the rail skips
 * rendering when `slides` is unchanged (for example while the deck title is
 * edited), and each item re-renders only when its own slide object, position
 * or selection changes. Callbacks may be inline; they are read through refs.
 */
export const SlideRail = memo(function SlideRail({
  slides,
  format,
  selectedSlideId,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onReorderSlides,
  onRenameSlide,
}: SlideRailProps) {
  const select = useStableCallback(onSelectSlide)
  const duplicate = useStableCallback(onDuplicateSlide)
  const remove = useStableCallback(onDeleteSlide)
  const reorder = useStableCallback(onReorderSlides)
  const rename = useStableCallback(onRenameSlide)
  const [menu] = useState(() => createMenuController<SlideMenuPayload>())
  const [deletingSlide, setDeletingSlide] = useState<SlideMenuPayload | null>(null)
  const [appearingSlideIds, setAppearingSlideIds] = useState<Set<string>>(
    () => new Set(),
  )
  const knownSlideIds = useRef(new Set(slides.map((slide) => slide.id)))
  const appearanceTimers = useRef(new Map<string, number>())
  const helpId = useId()
  const slidesById = new Map(slides.map((slide) => [slide.id, slide]))
  const labels = Object.fromEntries(
    slides.map((slide, index) => [slide.id, `Slide ${index + 1}: ${slide.title}`]),
  )
  const requestDelete = useCallback(
    (id: string) => {
      if (slides.length <= 1) return
      const index = slides.findIndex((slide) => slide.id === id)
      const target = slides[index]
      if (target) setDeletingSlide({ id, title: target.title, index })
    },
    [slides],
  )

  useLayoutEffect(() => {
    const currentIds = new Set(slides.map((slide) => slide.id))
    const addedIds = [...currentIds].filter((id) => !knownSlideIds.current.has(id))
    knownSlideIds.current = currentIds
    if (addedIds.length === 0) return

    setAppearingSlideIds((current) => new Set([...current, ...addedIds]))
    for (const id of addedIds) {
      const previousTimer = appearanceTimers.current.get(id)
      if (previousTimer !== undefined) window.clearTimeout(previousTimer)
      appearanceTimers.current.set(
        id,
        window.setTimeout(() => {
          appearanceTimers.current.delete(id)
          setAppearingSlideIds((current) => {
            const next = new Set(current)
            next.delete(id)
            return next
          })
        }, 220),
      )
    }
  }, [slides])

  useEffect(
    () => () => {
      for (const timer of appearanceTimers.current.values()) window.clearTimeout(timer)
    },
    [],
  )

  const reorderSlide = useCallback(
    (id: string, toIndex: number) => {
      const ids = slides.map((slide) => slide.id)
      const fromIndex = ids.indexOf(id)
      if (fromIndex < 0 || toIndex < 0 || toIndex >= ids.length) return
      ids.splice(fromIndex, 1)
      ids.splice(toIndex, 0, id)
      reorder(ids)
    },
    [reorder, slides],
  )

  const handleMenuAction = useCallback(
    (action: string) => {
      const payload = menu.getPayload()
      if (!payload) return

      if (action === 'duplicate') duplicate(payload.id)
      if (action === 'delete') requestDelete(payload.id)
      if (action === 'move-up') reorderSlide(payload.id, payload.index - 1)
      if (action === 'move-down') reorderSlide(payload.id, payload.index + 1)
    },
    [duplicate, menu, remove, reorderSlide, requestDelete],
  )

  return (
    <aside className="flex min-h-0 flex-col border-r border-border bg-surface">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
        <h2 className="text-xs font-semibold">Slides</h2>
        <span className="font-mono text-[10px] text-foreground-faint">
          {String(slides.length).padStart(2, '0')}
        </span>
      </div>
      <Menu controller={menu} onAction={handleMenuAction}>
        <SlideOrderRoot
          value={slides.map((slide) => slide.id)}
          labels={labels}
          onValueChange={reorder}
          aria-label="Slides"
          aria-describedby={helpId}
          className="flex min-h-0 flex-1 flex-col gap-2 list-none overflow-y-auto p-3"
        >
          {({ order }: { order: string[] }) =>
            order.map((id, index) => {
              const slide = slidesById.get(id)
              if (!slide) return null

              return (
                <MenuContextTrigger
                  key={slide.id}
                  controller={menu}
                  payload={{ id: slide.id, title: slide.title, index }}
                  tabIndex={-1}
                  className="contents"
                >
                  <SlideRailItem
                    slide={slide}
                    format={format}
                    index={index}
                    selected={slide.id === selectedSlideId}
                    animateIn={appearingSlideIds.has(slide.id)}
                    helpId={helpId}
                    onSelect={select}
                    onRename={rename}
                    onRequestDelete={requestDelete}
                  />
                </MenuContextTrigger>
              )
            })
          }
        </SlideOrderRoot>
        <MenuContent<SlideMenuPayload>
          container={popupContainer()}
          className="kd-pop z-50 min-w-52 rounded-lg border border-border bg-surface p-1.5 text-sm text-foreground shadow-lg"
        >
          {(state) => (
            <>
              <MenuItem
                value="move-up"
                disabled={!state.payload || state.payload.index === 0}
                className={MENU_ITEM}
              >
                Move up
              </MenuItem>
              <MenuItem
                value="move-down"
                disabled={!state.payload || state.payload.index === slides.length - 1}
                className={MENU_ITEM}
              >
                Move down
              </MenuItem>
              <MenuSeparator className="my-1 h-px bg-border" />
              <MenuItem value="duplicate" className={MENU_ITEM}>
                <Copy size={15} weight="Outline" aria-hidden="true" />
                Duplicate
              </MenuItem>
              <MenuItem
                value="delete"
                disabled={slides.length <= 1}
                destructive
                className={`${MENU_ITEM} text-destructive`}
              >
                <Trash size={15} weight="Outline" aria-hidden="true" />
                Delete
              </MenuItem>
            </>
          )}
        </MenuContent>
      </Menu>
      <AlertDialog
        open={deletingSlide !== null}
        onOpenChange={(open, details) => {
          const target = deletingSlide
          if (open) return
          setDeletingSlide(null)
          if (target && details.returnValue === 'confirm') remove(target.id)
        }}
      >
        <AlertDialogBackdrop className="fixed inset-0 z-40 bg-black/30" />
        <AlertDialogContent className="fixed left-1/2 top-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border border-border bg-surface p-5 text-foreground shadow-xl">
          <div className="space-y-1.5">
            <AlertDialogTitle className="text-base font-semibold">
              Delete “{deletingSlide?.title}”?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-foreground-muted">
              This permanently removes the slide from this presentation.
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
              Delete slide
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
      <p id={helpId} className="sr-only">
        Drag a slide to change its position. Right-click a slide for actions. With the
        keyboard, focus a slide and use the arrow keys to move it.
      </p>
      <div className="border-t border-border p-3">
        <Button variant="outline" size="sm" className="w-full" onClick={onAddSlide}>
          <Plus size={15} weight="Outline" />
          Add slide
        </Button>
      </div>
    </aside>
  )
})

const MENU_ITEM =
  'flex min-h-9 cursor-default items-center gap-2 rounded-md px-2.5 outline-none data-highlighted:bg-surface-muted data-disabled:opacity-40'

const SlideRailItem = memo(function SlideRailItem({
  slide,
  format,
  index,
  selected,
  animateIn,
  helpId,
  onSelect,
  onRename,
  onRequestDelete,
}: {
  slide: Slide
  format: Size
  index: number
  selected: boolean
  animateIn: boolean
  helpId: string
  onSelect: (id: string) => void
  onRename: (id: string, title: string | null) => void
  onRequestDelete: (id: string) => void
}) {
  return (
    <SlideOrderItem
      value={slide.id}
      aria-label={`Slide ${index + 1}: ${slide.title}`}
      aria-describedby={helpId}
      className={`group relative mx-1 touch-none select-none rounded-md p-1.5 transition-colors cursor-grab active:cursor-grabbing data-dragging:z-10 data-dragging:cursor-grabbing data-dragging:translate-x-[var(--drag-x,0)] data-dragging:translate-y-[var(--drag-y,0)] data-dragging:shadow-lg data-moving:ring-1 data-moving:ring-accent ${selected ? 'bg-surface-muted' : 'hover:bg-surface-muted/45'}`}
      onKeyDownCapture={(event) => {
        if (event.key !== 'Delete' && event.key !== 'Backspace') return
        if (
          event.target instanceof HTMLElement &&
          (event.target.isContentEditable ||
            event.target.closest('input, textarea, [contenteditable="true"]'))
        )
          return
        event.preventDefault()
        event.stopPropagation()
        onRequestDelete(slide.id)
      }}
    >
      <button
        aria-label={`Select slide ${index + 1}: ${slide.title}`}
        aria-pressed={selected}
        onClick={() => onSelect(slide.id)}
        className="block w-full cursor-inherit text-left"
      >
        <SlideThumbnail slide={slide} format={format} animateIn={animateIn} />
      </button>
      <span className="mt-1.5 flex items-center gap-2 px-1 text-[10px]">
        <span className="font-mono text-foreground-faint">
          {String(index + 1).padStart(2, '0')}
        </span>
        <InlineSlideTitle
          title={slide.title}
          ariaLabel={`Slide ${index + 1} title`}
          className="min-w-0 flex-1 truncate text-left text-foreground-muted hover:text-foreground"
          inputClassName="h-6 min-w-0 flex-1 rounded border border-ring bg-background px-1 text-[10px] text-foreground outline-none"
          onActivate={() => onSelect(slide.id)}
          onRename={(title) => onRename(slide.id, title)}
        />
      </span>
    </SlideOrderItem>
  )
})

/** Re-renders only when its slide object changes; unchanged slides keep their identity. Draws groups recursively. */
export const SlideThumbnail = memo(function SlideThumbnail({
  slide,
  format,
  animateIn = false,
}: {
  slide: Slide
  format: Size
  animateIn?: boolean
}) {
  return (
    <svg
      viewBox={`0 0 ${format.width} ${format.height}`}
      aria-hidden="true"
      className={`slide-thumbnail block w-full overflow-hidden rounded-sm border border-border ${animateIn ? 'kd-appear' : ''}`}
      style={{ aspectRatio: `${format.width} / ${format.height}` }}
    >
      <SvgFillRect
        fill={slide.background}
        id={`rail-background-${slide.id}`}
        width={format.width}
        height={format.height}
      />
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
