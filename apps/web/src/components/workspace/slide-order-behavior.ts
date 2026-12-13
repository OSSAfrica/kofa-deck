'use client'

import {
  createChange,
  createReorder,
  definePrimitive,
  elements,
  live,
  type ReorderDraft,
} from '@ui-sdk/core'
import { createParts } from '@ui-sdk/react/primitive'
import { flushSync } from 'react-dom'

type SlideOrderOptions = {
  value: string[]
  labels: Record<string, string>
  onValueChange: (value: string[]) => void
}

type SlideOrderState = SlideOrderOptions & { moving: ReorderDraft | null }

const GLIDE_EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'

function glide(list: () => { key: string; el: HTMLElement }[], commit: () => void) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return commit()

  const before = new Map(list().map(({ key, el }) => [key, el.getBoundingClientRect()]))
  flushSync(commit)
  const items = list().filter(({ el }) => !el.hasAttribute('data-dragging'))

  for (const { el } of items) {
    el.getAnimations()
      .find(({ id }) => id === 'slide-order-glide')
      ?.cancel()
  }

  const after = items.map(({ el }) => el.getBoundingClientRect())
  items.forEach(({ key, el }, index) => {
    const from = before.get(key)
    const y = from ? from.y - after[index]!.y : 0
    if (y) {
      el.animate(
        { transform: [`translateY(${y}px)`, 'none'] },
        { id: 'slide-order-glide', duration: 200, easing: GLIDE_EASE },
      )
    }
  })
}

export const slideOrderPrimitive = definePrimitive({
  name: 'slide-order',
  options: { value: 'value', labels: 'value', onValueChange: 'callback' },
  state: (options: SlideOrderOptions): SlideOrderState => ({
    ...options,
    moving: null,
  }),
  controlled: ['value', 'labels'],
  live: ['moving'],
  sync: (options: SlideOrderOptions) => ({
    value: options.value,
    labels: options.labels,
  }),
  api: (context) => {
    const change = createChange(context)
    const reorder = createReorder(context, {
      slot: 'item',
      key: 'value',
      draft: 'moving',
      preview: true,
      createAutoScroll: { edge: 40, speed: 12 },
      set: (value, details) => change('value', value, details),
      label: (key) => context.store.get().labels[key] ?? key,
      step: (commit) => glide(() => elements(context, 'item'), commit),
    })

    return {
      reorder,
      moveSlide: (id: string, toIndex: number) => {
        const value = context.store.get().value
        if (
          !value.includes(id) ||
          !Number.isInteger(toIndex) ||
          toIndex < 0 ||
          toIndex >= value.length
        )
          return false

        return reorder.move(id, toIndex)
      },
    }
  },
  slots: (slot) => ({
    root: slot<object, { order: string[] }>({
      attrs: () => ({ role: 'list', 'aria-roledescription': 'sortable list' }),
      state: (state, { api }) => ({ order: api.reorder.order(state) }),
    }),
    item: slot<{ value: string }>({
      props: { value: 'string' },
      attrs: () => ({
        role: 'listitem',
        'aria-roledescription': 'sortable item',
        tabIndex: '0',
      }),
      live: live((state, { api, key }) => ({
        'data-moving': api.reorder.moving(state, key) ? '' : undefined,
        'data-dragging': api.reorder.dragging(state, key) ? '' : undefined,
      })),
      on: {
        keydown: (event, { api, key }) => api.reorder.keydown(event, key),
        pointerdown: (event, { api, key }) => api.reorder.pointerdown(event, key),
      },
      bind: (el, part) => part.api.reorder.bind(el, part),
    }),
  }),
  agent: { actions: ['moveSlide'] },
})

export const { Root: SlideOrderRoot, Item: SlideOrderItem } = createParts(
  slideOrderPrimitive,
  {
    root: 'div',
    item: 'div',
  },
)
