import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { checkServer, mount } from '@ui-sdk/core/testing'
import { slideOrderPrimitive } from '../../../src/components/workspace/slide-order-behavior.ts'

const ids = ['intro', 'details', 'summary']
const labels = {
  intro: 'Slide 1: Intro',
  details: 'Slide 2: Details',
  summary: 'Slide 3: Summary',
}
const markup = ids.map((id) => `<item value="${id}">Slide ${id}</item>`).join('')

function installDom() {
  const window = new Window()
  Object.assign(globalThis, {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    Element: window.Element,
    Node: window.Node,
    Event: window.Event,
    MouseEvent: window.MouseEvent,
    KeyboardEvent: window.KeyboardEvent,
    PointerEvent: window.PointerEvent,
    getComputedStyle: window.getComputedStyle.bind(window),
    matchMedia: window.matchMedia.bind(window),
  })
  return () => window.happyDOM.abort()
}

function mountOrder(changes: string[][]) {
  return mount(
    slideOrderPrimitive,
    {
      value: ids,
      labels,
      onValueChange: (value) => changes.push(value),
    },
    markup,
  )
}

test('keyboard reorders a focused slide and announces its new position', async () => {
  const cleanup = installDom()
  const changes: string[][] = []
  const view = mountOrder(changes)
  try {
    view.part('item', 'intro')!.focus()
    await view.keys(' ', 'ArrowDown', 'ArrowDown', ' ')
    await view.settle()

    assert.deepEqual(changes, [['details', 'summary', 'intro']])
    assert.match(view.announced.join(' '), /Slide 1: Intro/)
  } finally {
    view.unmount()
    cleanup()
  }
})

test('moveSlide agent action validates ids and positions', () => {
  const cleanup = installDom()
  const changes: string[][] = []
  const view = mountOrder(changes)
  try {
    assert.equal(view.api.moveSlide('intro', 2), true)
    assert.equal(view.api.moveSlide('missing', 0), false)
    assert.equal(view.api.moveSlide('intro', 3), false)
    assert.deepEqual(changes, [['details', 'summary', 'intro']])
  } finally {
    view.unmount()
    cleanup()
  }
})

test('the list renders on the server', () => {
  checkServer(
    slideOrderPrimitive,
    { value: ids, labels, onValueChange: () => {} },
    markup,
  )
})
