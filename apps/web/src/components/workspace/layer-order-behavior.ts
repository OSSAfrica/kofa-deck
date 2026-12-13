'use client'

import {
  createChange,
  createReorder,
  css,
  definePrimitive,
  live,
  type ReorderDraft,
} from '@ui-sdk/core'
import { createParts } from '@ui-sdk/react/primitive'

type LayerOrderOptions = {
  value: string[]
  labels: Record<string, string>
  lockedIds: string[]
  onValueChange: (value: string[]) => void
}

type LayerOrderState = LayerOrderOptions & { moving: ReorderDraft | null }

export const layerOrderPrimitive = definePrimitive({
  name: 'layer-order',
  options: {
    value: 'value',
    labels: 'value',
    lockedIds: 'value',
    onValueChange: 'callback',
  },
  state: (options: LayerOrderOptions): LayerOrderState => ({
    ...options,
    moving: null,
  }),
  controlled: ['value', 'labels', 'lockedIds'],
  live: ['moving'],
  sync: (options: LayerOrderOptions) => ({
    value: options.value,
    labels: options.labels,
    lockedIds: options.lockedIds,
  }),
  api: (context) => {
    const change = createChange(context)
    const reorder = createReorder(context, {
      slot: 'item',
      key: 'value',
      draft: 'moving',
      preview: true,
      createAutoScroll: { edge: 36, speed: 10 },
      set: (value, details) => change('value', value, details),
      label: (key) => context.store.get().labels[key] ?? key,
      disabled: (item) => context.store.get().lockedIds.includes(item.key),
    })

    return { reorder }
  },
  slots: (slot) => ({
    root: slot<object, { order: string[] }>({
      attrs: () => ({ role: 'presentation', style: css({ display: 'contents' }) }),
      state: (state, { api }) => ({ order: api.reorder.order(state) }),
    }),
    item: slot<{ value: string }>({
      props: { value: 'string' },
      attrs: (_state, { props, api }) => ({
        value: props.value,
        'data-moving': api.reorder.moving(_state, props.value) ? '' : undefined,
        'data-dragging': api.reorder.dragging(_state, props.value) ? '' : undefined,
        role: 'presentation',
        style: css({ 'touch-action': 'none', 'user-select': 'none' }),
      }),
      on: {
        keydown: (event, { api, key }) => api.reorder.keydown(event, key),
        pointerdown: (event, { api, key }) => api.reorder.pointerdown(event, key),
      },
      bind: (el, part) => part.api.reorder.bind(el, part),
    }),
  }),
})

export const { Root: LayerOrderRoot, Item: LayerOrderItem } = createParts(
  layerOrderPrimitive,
  { root: 'div', item: 'div' },
)
