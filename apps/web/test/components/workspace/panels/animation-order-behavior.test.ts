import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { mount } from '@ui-sdk/core/testing'
import { animationOrderPrimitive } from '../../../../src/components/workspace/panels/animation-order-behavior.ts'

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

const markup = ['title', 'photo', 'caption']
  .map((id) => `<item value="${id}"><handle value="${id}">Grip</handle>${id}</item>`)
  .join('')

function mountOrder(changes: string[][]) {
  return mount(
    animationOrderPrimitive,
    {
      value: ['title', 'photo', 'caption'],
      labels: { title: 'Title, Fade in', photo: 'Photo, Slide up', caption: 'Caption' },
      onValueChange: (value) => changes.push(value),
    },
    `<root>${markup}</root>`,
  )
}

test('the keyboard picks up an animation, moves it and drops it in one change', async () => {
  const cleanup = installDom()
  const changes: string[][] = []
  const view = mountOrder(changes)
  try {
    view.part('handle', 'title')!.focus()
    await view.keys(' ', 'ArrowDown', 'ArrowDown', ' ')
    await view.settle()
    assert.deepEqual(changes, [['photo', 'caption', 'title']])
    assert.match(view.announced.join(' '), /Title, Fade in/)
  } finally {
    view.unmount()
    cleanup()
  }
})

test('Escape puts a picked-up animation back without a change', async () => {
  const cleanup = installDom()
  const changes: string[][] = []
  const view = mountOrder(changes)
  try {
    view.part('handle', 'caption')!.focus()
    await view.keys(' ', 'ArrowUp', 'Escape')
    await view.settle()
    assert.deepEqual(changes, [])
  } finally {
    view.unmount()
    cleanup()
  }
})

test('grips are named for their animation', () => {
  const cleanup = installDom()
  const view = mountOrder([])
  try {
    assert.equal(
      view.part('handle', 'photo')!.getAttribute('aria-label'),
      'Reorder Photo, Slide up',
    )
  } finally {
    view.unmount()
    cleanup()
  }
})
