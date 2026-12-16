'use client'

import {
  createChange,
  createSelection,
  createResize,
  createViewport,
  css,
  definePrimitive,
  live,
  type SnapGuide,
} from '@ui-sdk/core'
import { createParts } from '@ui-sdk/react/primitive'
import { snapBox } from '../../lib/canvas/snap.ts'

type Box = { x: number; y: number; width: number; height: number }
type Viewport = { x: number; y: number; zoom: number }
type ResizeDirection = 'n' | 'e' | 's' | 'w' | 'ne' | 'nw' | 'se' | 'sw' | 'move'

export function resizeFromCenter(box: Box, origin: Box): Box {
  const centerX = origin.x + origin.width / 2
  const centerY = origin.y + origin.height / 2
  return {
    ...box,
    x: centerX - box.width / 2,
    y: centerY - box.height / 2,
  }
}

export function applyResizeModifiers(
  box: Box,
  origin: Box,
  handle: ResizeDirection,
  modifiers: { lockAspect: boolean; fromCenter: boolean },
): Box {
  let adjusted = box
  const ratio = origin.width / origin.height

  if (
    modifiers.lockAspect &&
    (handle === 'ne' || handle === 'nw' || handle === 'se' || handle === 'sw')
  ) {
    const widthScale = box.width / origin.width
    const heightScale = box.height / origin.height
    const useWidth = Math.abs(widthScale - 1) >= Math.abs(heightScale - 1)
    const scale = Math.max(0.01, useWidth ? widthScale : heightScale)
    const width = origin.width * scale
    const height = origin.height * scale
    adjusted = {
      ...box,
      x: handle.includes('w') ? origin.x + origin.width - width : origin.x,
      y: handle.includes('n') ? origin.y + origin.height - height : origin.y,
      width,
      height,
    }
  } else if (modifiers.lockAspect && (handle === 'e' || handle === 'w')) {
    const height = box.width / ratio
    adjusted = {
      ...box,
      y: origin.y + (origin.height - height) / 2,
      height,
    }
  } else if (modifiers.lockAspect && (handle === 'n' || handle === 's')) {
    const width = box.height * ratio
    adjusted = {
      ...box,
      x: origin.x + (origin.width - width) / 2,
      width,
    }
  }

  return modifiers.fromCenter ? resizeFromCenter(adjusted, origin) : adjusted
}
type CanvasOptions = {
  boxes: Record<string, Box>
  selectedIds: string[]
  lockedIds: string[]
  aspectRatioLockedIds?: string[]
  viewport: Viewport
  onBoxesChange: (boxes: Record<string, Box>) => void
  onSelectedIdsChange: (ids: string[]) => void
  onAltDrag?: (id: string, event: PointerEvent) => boolean
  onViewportChange: (viewport: Viewport) => void
  /**
   * The box being dragged or resized, on every move, and null when the
   * gesture ends. For drawing the change live; the edit itself still
   * arrives once, through `onBoxesChange`, so a drag is one undo step.
   */
  onDraftChange?: (
    draft: { key: string; box: Box; guides: readonly SnapGuide[] } | null,
  ) => void
  /** The slide's size, for snapping to its edges and centre (ADR 0015). */
  page?: { width: number; height: number }
  /**
   * A selection box dragged across empty canvas, in world coordinates, on
   * every move, then null when the drag ends. `additive` when Shift, Command
   * or Control was held, to add to the selection.
   */
  onMarquee?: (rect: Box | null, details: { additive: boolean }) => void
}
type CanvasState = CanvasOptions & {
  draft: import('@ui-sdk/core').ResizeDraft | null
  marquee: Box | null
  /** True while Space is held: dragging pans, from anywhere. */
  panning: boolean
}

/** How far a press must move before it becomes a selection box. */
const MARQUEE_THRESHOLD = 3

/** Elements where Space types or presses, so it isn't the pan key there. */
const TAKES_SPACE =
  'button, input, select, textarea, a[href], [contenteditable]:not([contenteditable="false"]), [role="button"], [role="switch"], [role="slider"], [role="textbox"], [role="combobox"], [role="menuitem"], [role="option"]'

export const canvasPrimitive = definePrimitive({
  name: 'presentation-canvas',
  options: {
    boxes: 'value',
    selectedIds: 'value',
    lockedIds: 'value',
    aspectRatioLockedIds: 'value',
    viewport: 'value',
    onBoxesChange: 'callback',
    onSelectedIdsChange: 'callback',
    onAltDrag: 'callback',
    onViewportChange: 'callback',
    onDraftChange: 'callback',
    page: 'value',
    onMarquee: 'callback',
  },
  state: (options: CanvasOptions): CanvasState => ({
    ...options,
    draft: null,
    marquee: null,
    panning: false,
  }),
  controlled: [
    'boxes',
    'selectedIds',
    'lockedIds',
    'aspectRatioLockedIds',
    'viewport',
  ],
  live: ['draft', 'viewport', 'marquee', 'panning'],
  sync: (options: CanvasOptions) => ({
    boxes: options.boxes,
    selectedIds: options.selectedIds,
    lockedIds: options.lockedIds,
    aspectRatioLockedIds: options.aspectRatioLockedIds ?? [],
    viewport: options.viewport,
  }),
  api: (context) => {
    const change = createChange(context)
    let lastDraft: CanvasState['draft'] = null
    context.onDestroy(
      context.store.subscribe(() => {
        const { draft, onDraftChange } = context.store.get()
        if (draft === lastDraft) return
        lastDraft = draft
        // Whole pixels, as the committed edit lands, so the last live frame
        // is exactly where the element ends up.
        onDraftChange?.(
          draft
            ? {
                key: draft.key,
                box: {
                  x: Math.round(draft.box.x),
                  y: Math.round(draft.box.y),
                  width: Math.round(draft.box.width),
                  height: Math.round(draft.box.height),
                },
                guides: draft.guides ?? [],
              }
            : null,
        )
      }),
    )
    const selection = createSelection(context, {
      key: 'selectedIds',
      set: (ids, details) => change('selectedIds', ids, details),
      order: () => Object.keys(context.store.get().boxes),
      multiple: () => true,
    })

    /**
     * Starts a selection box from a press on empty canvas. A press that
     * doesn't move stays a click, which clears the selection as before.
     */
    const startMarquee = (event: PointerEvent, el: Element) => {
      if (event.button !== 0) return
      const world = context.element('world')
      if (!world) return
      const toWorld = (clientX: number, clientY: number) => {
        const box = world.getBoundingClientRect()
        const zoom = context.store.get().viewport.zoom || 1
        return { x: (clientX - box.left) / zoom, y: (clientY - box.top) / zoom }
      }
      const origin = toWorld(event.clientX, event.clientY)
      const startX = event.clientX
      const startY = event.clientY
      const additive = event.shiftKey || event.metaKey || event.ctrlKey
      let active = false
      el.setPointerCapture?.(event.pointerId)
      const move = (moveEvent: PointerEvent) => {
        if (
          !active &&
          Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) <
            MARQUEE_THRESHOLD
        )
          return
        active = true
        const point = toWorld(moveEvent.clientX, moveEvent.clientY)
        const rect = {
          x: Math.min(origin.x, point.x),
          y: Math.min(origin.y, point.y),
          width: Math.abs(point.x - origin.x),
          height: Math.abs(point.y - origin.y),
        }
        context.store.set({ marquee: rect })
        context.store.get().onMarquee?.(rect, { additive })
      }
      const end = () => {
        el.removeEventListener('pointermove', move as EventListener)
        el.removeEventListener('pointerup', end)
        el.removeEventListener('pointercancel', end)
        if (!active) return
        context.store.set({ marquee: null })
        context.store.get().onMarquee?.(null, { additive })
        // The release would also click the empty canvas and clear the
        // selection just made; swallow that one click.
        const swallow = (clickEvent: Event) => {
          clickEvent.stopPropagation()
          clickEvent.preventDefault()
        }
        window.addEventListener('click', swallow, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', swallow, true), 0)
      }
      el.addEventListener('pointermove', move as EventListener)
      el.addEventListener('pointerup', end)
      el.addEventListener('pointercancel', end)
    }

    /** Space held, or the middle button, pans from anywhere, as in Figma and Pitch. */
    const pansFrom = (event: PointerEvent) =>
      event.button === 1 || (context.store.get().panning && event.button === 0)

    /** Holds Space for panning until it is released or the window loses focus. */
    const holdSpace = () => {
      context.store.set({ panning: true })
      const release = (keyEvent: KeyboardEvent) => {
        if (keyEvent.key === ' ') stop()
      }
      const stop = () => {
        context.store.set({ panning: false })
        window.removeEventListener('keyup', release)
        window.removeEventListener('blur', stop)
      }
      window.addEventListener('keyup', release)
      window.addEventListener('blur', stop)
    }

    /** True when `id` is selected together with other elements. */
    const isPartOfSelection = (id: string) => {
      const { selectedIds } = context.store.get()
      return selectedIds.length > 1 && selectedIds.includes(id)
    }

    return {
      selection,
      isPartOfSelection,
      onAltDrag: (id: string, event: PointerEvent) =>
        context.store.get().onAltDrag?.(id, event) ?? false,
      startMarquee,
      pansFrom,
      holdSpace,
      resize: createResize(context, {
        boxes: (state) => state.boxes,
        draft: 'draft',
        scale: () => context.store.get().viewport.zoom,
        disabled: (id) => context.store.get().lockedIds.includes(id),
        snap: (box, { key, handle, event }) => {
          const state = context.store.get()
          const origin = state.boxes[key]
          if (!origin) return box
          const lockAspect =
            event.shiftKey || (state.aspectRatioLockedIds ?? []).includes(key)
          const fromCenter = event.altKey || event.metaKey || event.ctrlKey
          const adjusted = applyResizeModifiers(box, origin, handle, {
            lockAspect,
            fromCenter,
          })
          // Snapping would break a locked aspect ratio or a centred resize.
          if (lockAspect || fromCenter) return adjusted
          // A move drags the whole selection, so none of it is a target.
          const moving =
            handle === 'move' ? new Set([key, ...state.selectedIds]) : new Set([key])
          const others = Object.entries(state.boxes)
            .filter(([id]) => !moving.has(id))
            .map(([, other]) => other)
          const page = state.page ?? { width: 960, height: 540 }
          const snapped = snapBox(adjusted, {
            handle,
            page: { x: 0, y: 0, ...page },
            others,
            zoom: state.viewport.zoom,
          })
          return { ...snapped.box, guides: snapped.guides }
        },
        set: (boxes, details) => change('boxes', boxes, details),
      }),
      viewport: createViewport(context, {
        key: 'viewport',
        surface: () => context.element('frame'),
        set: (viewport, details) => change('viewport', viewport, details),
      }),
    }
  },
  slots: (slot) => ({
    root: slot({
      live: live((state) => ({
        'data-dragging': state.draft ? '' : undefined,
      })),
    }),
    frame: slot({
      attrs: () => ({
        tabindex: '0',
        'aria-label':
          'Presentation canvas. Drag empty space to select, Alt-drag an element to duplicate it, scroll or hold Space and drag to pan, and use Control or Command with the wheel to zoom.',
        style: css({ position: 'relative', overflow: 'clip', 'touch-action': 'none' }),
      }),
      live: live((state) => ({ 'data-panning': state.panning ? '' : undefined })),
      on: {
        wheel: (event, { api }) => api.viewport.wheel(event),
        pointerdown: (event, { el, api }) => {
          // Space or the middle button pans from anywhere, items included.
          if (api.pansFrom(event)) {
            event.stopPropagation()
            api.viewport.pointerdown(event)
            return
          }
          if (event.target === el) api.startMarquee(event, el)
        },
        keydown: (event, { api }) => {
          if (
            event.key === ' ' &&
            !event.repeat &&
            !event.altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !(event.target as Element).closest(TAKES_SPACE)
          ) {
            event.preventDefault()
            api.holdSpace()
            return
          }
          api.viewport.keydown(event)
        },
      },
    }),
    world: slot({
      attrs: () => ({ style: css({ position: 'absolute', left: 0, top: 0 }) }),
      live: live((state, { api }) => ({ style: api.viewport.style(state) })),
      on: {
        pointerdown: (event, { el, api }) => {
          if (event.target === el) api.startMarquee(event, el)
        },
      },
    }),
    marquee: slot({
      attrs: () => ({ 'aria-hidden': 'true' }),
      live: live((state) => ({
        style: state.marquee
          ? `position:absolute;left:${state.marquee.x}px;top:${state.marquee.y}px;width:${state.marquee.width}px;height:${state.marquee.height}px;pointer-events:none;z-index:50`
          : 'display:none',
      })),
    }),
    box: slot<{ id: string }>({
      props: { id: 'string' },
      attrs: (state, { props, api }) => ({
        'data-node-id': props.id,
        style: api.resize.boxStyle(state, props.id),
      }),
      live: live((state, { props, api }) => ({
        style: api.resize.style(state, props.id),
      })),
      on: {
        pointerdown: (event, { el, api, props }) => {
          // Space or the middle button pans instead; the canvas frame handles it.
          if (api.pansFrom(event)) return
          if (event.altKey && event.button === 0) {
            const handled = api.onAltDrag(props.id, event)
            if (handled) {
              event.preventDefault()
              event.stopPropagation()
              return
            }
          }
          const details = { reason: 'item-press' as const, event }
          if (event.shiftKey) {
            api.selection.extend(props.id, {
              ...details,
              from: api.selection.anchor() ?? props.id,
            })
          } else if (event.metaKey || event.ctrlKey) {
            api.selection.toggle(props.id, details)
          } else if (api.isPartOfSelection(props.id)) {
            // Pressing an element that is already one of several selected keeps
            // them all, so dragging moves them together. A click that doesn't
            // drag narrows the selection to this element, as in Figma.
            const startX = event.clientX
            const startY = event.clientY
            const release = (upEvent: PointerEvent) => {
              window.removeEventListener('pointerup', release, true)
              if (Math.hypot(upEvent.clientX - startX, upEvent.clientY - startY) < 3)
                api.selection.choose(props.id, details)
            }
            window.addEventListener('pointerup', release, true)
          } else {
            api.selection.choose(props.id, details)
          }
          api.resize.pointerdown(event, props.id, 'move', el!)
        },
      },
    }),
    handle: slot<{
      id: string
      targetId: string
      edge: import('@ui-sdk/core').ResizeHandle
    }>({
      props: { id: 'string', targetId: 'string', edge: 'string' },
      attrs: (_state, { props, api }) => api.resize.handleAttrs(props.edge),
      on: {
        pointerdown: (event, { el, api, props }) =>
          api.resize.pointerdown(event, props.targetId, props.edge, el!),
        keydown: (event, { api, props }) =>
          api.resize.keydown(event, props.targetId, props.edge),
      },
    }),
  }),
})

export const {
  Root: CanvasRoot,
  Frame: CanvasFrame,
  World: CanvasWorld,
  Marquee: CanvasMarquee,
  Box: CanvasBox,
  Handle: CanvasHandle,
} = createParts(canvasPrimitive, {
  root: 'div',
  frame: 'div',
  world: 'div',
  marquee: 'div',
  box: 'div',
  handle: 'button',
})
