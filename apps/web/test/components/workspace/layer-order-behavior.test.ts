import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { checkServer, mount } from '@ui-sdk/core/testing'
import { layerOrderPrimitive } from '../../../src/components/workspace/layer-order-behavior.ts'

const ids = ['front', 'middle', 'back']
const labels = {
  front: 'Accent circle',
  middle: 'Headline',
  back: 'Background shape',
}
const markup = ids
  .map(
    (id) =>
      `<item value="${id}"><button>${labels[id as keyof typeof labels]}</button></item>`,
  )
  .join('')

function installDom() {
  const window = new Window()
  Object.assign(globalThis, {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    HTMLInputElement: window.HTMLInputElement,
    HTMLTextAreaElement: window.HTMLTextAreaElement,
    HTMLSelectElement: window.HTMLSelectElement,
    HTMLButtonElement: window.HTMLButtonElement,
    Element: window.Element,
    Node: window.Node,
    Event: window.Event,
    MouseEvent: window.MouseEvent,
    KeyboardEvent: window.KeyboardEvent,
    PointerEvent: window.PointerEvent,
    getComputedStyle: window.getComputedStyle.bind(window),
    matchMedia: window.matchMedia,
  })
  return () => window.happyDOM.abort()
}

function mountLayers(changes: string[][], lockedIds: string[] = []) {
  return mount(
    layerOrderPrimitive,
    {
      value: ids,
      labels,
      lockedIds,
      onValueChange: (value) => changes.push(value),
    },
    markup,
  )
}

test('keyboard moves a layer through its sibling stack', async () => {
  const cleanup = installDom()
  const changes: string[][] = []
  const view = mountLayers(changes)

  try {
    view.part('item', 'front')!.focus()
    await view.keys(' ', 'ArrowDown', 'ArrowDown', ' ')
    await view.settle()

    assert.deepEqual(changes, [['middle', 'back', 'front']])
    assert.match(view.announced.join(' '), /Accent circle/)
  } finally {
    view.unmount()
    cleanup()
  }
})

test('locked layers cannot be picked up', async () => {
  const cleanup = installDom()
  const changes: string[][] = []
  const view = mountLayers(changes, ['middle'])

  try {
    view.part('item', 'middle')!.focus()
    await view.keys(' ', 'ArrowDown', ' ')
    await view.settle()

    assert.deepEqual(changes, [])
  } finally {
    view.unmount()
    cleanup()
  }
})

test('layer ordering renders on the server', () => {
  checkServer(
    layerOrderPrimitive,
    { value: ids, labels, lockedIds: [], onValueChange: () => {} },
    markup,
  )
})
