'use client'

import {
  createChange,
  createReorder,
  css,
  definePrimitive,
  elements,
  live,
  type ReorderDraft,
} from '@ui-sdk/core'
import { createParts } from '@ui-sdk/react/primitive'
import { flushSync } from 'react-dom'

type AnimationOrderOptions = {
  /** Element ids, in the order their animations play. */
  value: string[]
  /** Spoken names, e.g. "Title, Fade in". */
  labels: Record<string, string>
  onValueChange: (value: string[]) => void
}
type AnimationOrderState = AnimationOrderOptions & { moving: ReorderDraft | null }

const GLIDE_EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'

/** Moves each row from where it was to where it is now, so a drop reads as a slide. */
function glide(list: () => { key: string; el: HTMLElement }[], commit: () => void) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return commit()
  const before = new Map(list().map(({ key, el }) => [key, el.getBoundingClientRect()]))
  flushSync(commit)
  const items = list().filter(({ el }) => !el.hasAttribute('data-dragging'))
  for (const { el } of items) {
    el.getAnimations()
      .find(({ id }) => id === 'glide')
      ?.cancel()
  }
  const after = items.map(({ el }) => el.getBoundingClientRect())
  items.forEach(({ key, el }, index) => {
    const from = before.get(key)
    const y = from ? from.y - after[index]!.y : 0
    if (y) {
      el.animate(
        { transform: [`translateY(${y}px)`, 'none'] },
        { id: 'glide', duration: 200, easing: GLIDE_EASE },
      )
    }
  })
}

/**
 * The Animate panel's Order list: drag a row, or focus its grip and use
 * Space and the arrows. One change per drop.
 */
export const animationOrderPrimitive = definePrimitive({
  name: 'animation-order',
  options: { value: 'value', labels: 'value', onValueChange: 'callback' },
  state: (options: AnimationOrderOptions): AnimationOrderState => ({
    ...options,
    moving: null,
  }),
  controlled: ['value', 'labels'],
  live: ['moving'],
  sync: (options: AnimationOrderOptions) => ({
    value: options.value,
    labels: options.labels,
  }),
  api: (context) => {
    const change = createChange(context)
    return {
      reorder: createReorder(context, {
        slot: 'item',
        key: 'value',
        draft: 'moving',
        set: (value, details) => change('value', value, details),
        label: (key) => context.store.get().labels[key],
        step: (commit) => glide(() => elements(context, 'item'), commit),
      }),
    }
  },
  slots: (slot) => ({
    root: slot<object, { order: string[] }>({
      attrs: () => ({ 'aria-roledescription': 'sortable list' }),
      state: (state, { api }) => ({ order: api.reorder.order(state) }),
    }),
    item: slot<{ value: string }>({
      props: { value: 'string' },
      attrs: () => ({ style: css({ 'touch-action': 'none', 'user-select': 'none' }) }),
      live: live((state, { api, key }) => ({
        'data-moving': api.reorder.moving(state, key) ? '' : undefined,
        'data-dragging': api.reorder.dragging(state, key) ? '' : undefined,
      })),
      on: {
        pointerdown: (event, { api, key }) => api.reorder.pointerdown(event, key),
      },
      bind: (el, part) => part.api.reorder.bind(el, part),
    }),
    handle: slot<{ value: string }>({
      props: { value: 'string' },
      attrs: (state, { key }) => ({
        type: 'button',
        'aria-label': `Reorder ${state.labels[key] ?? key}`,
        'aria-roledescription': 'sortable item',
      }),
      on: {
        keydown: (event, { api, key }) => api.reorder.keydown(event, key),
      },
    }),
  }),
})

export const {
  Root: AnimationOrderRoot,
  Item: AnimationOrderItem,
  Handle: AnimationOrderHandle,
} = createParts(animationOrderPrimitive, {
  root: 'ol',
  item: 'li',
  handle: 'button',
})
