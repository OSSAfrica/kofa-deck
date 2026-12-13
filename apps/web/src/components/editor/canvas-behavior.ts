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

  if (modifiers.lockAspect && (handle === 'e' || handle === 'w')) {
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
  viewport: Viewport
  onBoxesChange: (boxes: Record<string, Box>) => void
  onSelectedIdsChange: (ids: string[]) => void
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
}
type CanvasState = CanvasOptions & { draft: import('@ui-sdk/core').ResizeDraft | null }

export const canvasPrimitive = definePrimitive({
  name: 'presentation-canvas',
  options: {
    boxes: 'value',
    selectedIds: 'value',
    lockedIds: 'value',
    viewport: 'value',
    onBoxesChange: 'callback',
    onSelectedIdsChange: 'callback',
    onViewportChange: 'callback',
    onDraftChange: 'callback',
    page: 'value',
  },
  state: (options: CanvasOptions): CanvasState => ({ ...options, draft: null }),
  controlled: ['boxes', 'selectedIds', 'lockedIds', 'viewport'],
  live: ['draft', 'viewport'],
  sync: (options: CanvasOptions) => ({
    boxes: options.boxes,
    selectedIds: options.selectedIds,
    lockedIds: options.lockedIds,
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

    return {
      selection,
      resize: createResize(context, {
        boxes: (state) => state.boxes,
        draft: 'draft',
        scale: () => context.store.get().viewport.zoom,
        disabled: (id) => context.store.get().lockedIds.includes(id),
        snap: (box, { key, handle, event }) => {
          const state = context.store.get()
          const origin = state.boxes[key]
          if (!origin) return box
          const lockAspect = event.shiftKey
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
          'Presentation canvas. Drag empty space to pan and use Control or Command with the wheel to zoom.',
        style: css({ position: 'relative', overflow: 'clip', 'touch-action': 'none' }),
      }),
      on: {
        wheel: (event, { api }) => api.viewport.wheel(event),
        pointerdown: (event, { el, api }) => {
          if (event.target === el) api.viewport.pointerdown(event)
        },
        keydown: (event, { api }) => api.viewport.keydown(event),
      },
    }),
    world: slot({
      attrs: () => ({ style: css({ position: 'absolute', left: 0, top: 0 }) }),
      live: live((state, { api }) => ({ style: api.viewport.style(state) })),
      on: {
        pointerdown: (event, { el, api }) => {
          if (event.target === el) api.viewport.pointerdown(event)
        },
      },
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
          const details = { reason: 'item-press' as const, event }
          if (event.shiftKey) {
            api.selection.extend(props.id, {
              ...details,
              from: api.selection.anchor() ?? props.id,
            })
          } else if (event.metaKey || event.ctrlKey) {
            api.selection.toggle(props.id, details)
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
  Box: CanvasBox,
  Handle: CanvasHandle,
} = createParts(canvasPrimitive, {
  root: 'div',
  frame: 'div',
  world: 'div',
  box: 'div',
  handle: 'button',
})
