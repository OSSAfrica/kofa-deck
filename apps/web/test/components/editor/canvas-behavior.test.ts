import assert from 'node:assert/strict'
import test from 'node:test'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Window } from 'happy-dom'
import { mount } from '@ui-sdk/core/testing'
import {
  applyResizeModifiers,
  CanvasBox,
  CanvasFrame,
  CanvasHandle,
  CanvasRoot,
  CanvasWorld,
  canvasPrimitive,
} from '../../../src/components/editor/canvas-behavior.ts'

const markup =
  '<root><frame><world><box id="title">Title<handle id="title-se" targetId="title" edge="se">Resize title</handle></box></world></frame></root>'
const resizeEdges = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const

test('center resize preserves the original center point', () => {
  assert.deepEqual(
    applyResizeModifiers(
      { x: 130, y: 95, width: 240, height: 130 },
      { x: 100, y: 80, width: 200, height: 100 },
      'se',
      { lockAspect: false, fromCenter: true },
    ),
    { x: 80, y: 65, width: 240, height: 130 },
  )
})

test('Shift keeps the original ratio when dragging a side handle', () => {
  assert.deepEqual(
    applyResizeModifiers(
      { x: 100, y: 80, width: 240, height: 100 },
      { x: 100, y: 80, width: 200, height: 100 },
      'e',
      { lockAspect: true, fromCenter: false },
    ),
    { x: 100, y: 70, width: 240, height: 120 },
  )
})

function installDom() {
  const window = new Window()
  Object.assign(globalThis, {
    IS_REACT_ACT_ENVIRONMENT: true,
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
  })
  return () => window.happyDOM.abort()
}

test('dragging a node commits its new position', async () => {
  const cleanup = installDom()
  const changes: Record<
    string,
    { x: number; y: number; width: number; height: number }
  >[] = []
  const view = mount(
    canvasPrimitive,
    {
      boxes: { title: { x: 100, y: 80, width: 200, height: 100 } },
      selectedIds: [],
      lockedIds: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      onBoxesChange: (boxes) => changes.push(boxes),
      onSelectedIdsChange: () => {},
      onViewportChange: () => {},
    },
    markup,
  )

  try {
    await view.drag(view.part('box', 'title')!, { by: { x: 24, y: 12 } })
    await view.settle()

    assert.deepEqual(changes.at(-1)?.title, { x: 124, y: 92, width: 200, height: 100 })
  } finally {
    view.unmount()
    cleanup()
  }
})

test('canvas pointer selection uses the UI SDK selection behavior', async () => {
  const cleanup = installDom()
  const selections: string[][] = []
  const view = mount(
    canvasPrimitive,
    {
      boxes: {
        one: { x: 10, y: 10, width: 20, height: 20 },
        two: { x: 40, y: 10, width: 20, height: 20 },
        three: { x: 70, y: 10, width: 20, height: 20 },
      },
      selectedIds: [],
      lockedIds: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      onBoxesChange: () => {},
      onSelectedIdsChange: (ids) => selections.push(ids),
      onViewportChange: () => {},
    },
    '<root><frame><world><box id="one"/><box id="two"/><box id="three"/></world></frame></root>',
  )
  try {
    view.part('box', 'one')!.dispatchEvent(
      new window.PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        pointerId: 1,
      }),
    )
    await view.settle()

    assert.deepEqual(selections, [['one']])
  } finally {
    view.unmount()
    cleanup()
  }
})

test('marks the canvas while an object is being dragged', async () => {
  const cleanup = installDom()
  const view = mount(
    canvasPrimitive,
    {
      boxes: { title: { x: 100, y: 80, width: 200, height: 100 } },
      selectedIds: [],
      lockedIds: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      onBoxesChange: () => {},
      onSelectedIdsChange: () => {},
      onViewportChange: () => {},
    },
    markup,
  )

  try {
    const box = view.part('box', 'title')!
    const pointerdown = new window.PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX: 100,
      clientY: 80,
      pointerId: 1,
      button: 0,
    })

    view.api.resize.pointerdown(pointerdown, 'title', 'move', box)
    document.dispatchEvent(
      new window.PointerEvent('pointermove', {
        bubbles: true,
        clientX: 120,
        clientY: 100,
        pointerId: 1,
        buttons: 1,
      }),
    )
    await view.settle()

    assert.equal(view.root.getAttribute('data-dragging'), '')
  } finally {
    view.unmount()
    cleanup()
  }
})

test('dragging the resize handle commits a new size', async () => {
  const cleanup = installDom()
  const changes: Record<
    string,
    { x: number; y: number; width: number; height: number }
  >[] = []
  const view = mount(
    canvasPrimitive,
    {
      boxes: { title: { x: 100, y: 80, width: 200, height: 100 } },
      selectedIds: [],
      lockedIds: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      onBoxesChange: (boxes) => changes.push(boxes),
      onSelectedIdsChange: () => {},
      onViewportChange: () => {},
    },
    markup,
  )

  try {
    await view.drag(view.part('handle')!, { by: { x: 30, y: 20 } })
    await view.settle()

    const resized = changes.at(-1)?.title
    assert.ok(resized)
    assert.ok(resized.width > 200)
    assert.ok(resized.height > 100)
  } finally {
    view.unmount()
    cleanup()
  }
})

test('the right-edge handle keeps the left edge fixed while it grows', async () => {
  const cleanup = installDom()
  const changes: Record<
    string,
    { x: number; y: number; width: number; height: number }
  >[] = []
  const view = mount(
    canvasPrimitive,
    {
      boxes: { title: { x: 100, y: 80, width: 200, height: 100 } },
      selectedIds: [],
      lockedIds: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      onBoxesChange: (boxes) => changes.push(boxes),
      onSelectedIdsChange: () => {},
      onViewportChange: () => {},
    },
    '<root><frame><world><box id="title"><handle id="title-e" targetId="title" edge="e">Right edge</handle></box></world></frame></root>',
  )

  try {
    await view.drag(view.part('handle')!, { by: { x: 20, y: 0 } })
    await view.settle()

    assert.deepEqual(changes.at(-1)?.title, { x: 100, y: 80, width: 220, height: 100 })
  } finally {
    view.unmount()
    cleanup()
  }
})

test('the rendered right handle commits a right-anchored resize', async () => {
  const cleanup = installDom()
  const changes: Record<
    string,
    { x: number; y: number; width: number; height: number }
  >[] = []
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)

  try {
    await act(async () => {
      root.render(
        createElement(
          CanvasRoot,
          {
            boxes: { title: { x: 100, y: 80, width: 200, height: 100 } },
            selectedIds: ['title'],
            lockedIds: [],
            viewport: { x: 0, y: 0, zoom: 1 },
            onBoxesChange: (boxes) => changes.push(boxes),
            onSelectedIdsChange: () => {},
            onViewportChange: () => {},
          },
          createElement(
            CanvasFrame,
            null,
            createElement(
              CanvasWorld,
              null,
              createElement(
                CanvasBox,
                { id: 'title' },
                ...resizeEdges.map((edge) =>
                  createElement(CanvasHandle, {
                    key: edge,
                    id: `title-${edge}`,
                    targetId: 'title',
                    edge,
                    onPointerDown: (event) => event.stopPropagation(),
                  }),
                ),
              ),
            ),
          ),
        ),
      )
    })

    const handle = host.querySelector<HTMLButtonElement>('[data-resize-handle="e"]')
    assert.ok(handle)
    const point = { clientX: 200, clientY: 130, pointerId: 1, button: 0, buttons: 1 }
    handle.dispatchEvent(
      new window.PointerEvent('pointerdown', { ...point, bubbles: true }),
    )
    document.dispatchEvent(
      new window.PointerEvent('pointermove', {
        ...point,
        clientX: point.clientX + 20,
        bubbles: true,
      }),
    )
    await new Promise((resolve) => setTimeout(resolve, 40))
    document.dispatchEvent(
      new window.PointerEvent('pointerup', {
        ...point,
        clientX: point.clientX + 20,
        buttons: 0,
        bubbles: true,
      }),
    )
    await act(async () => new Promise((resolve) => setTimeout(resolve, 30)))

    assert.deepEqual(changes.at(-1)?.title, { x: 100, y: 80, width: 220, height: 100 })
  } finally {
    await act(async () => root.unmount())
    host.remove()
    cleanup()
  }
})

test('resize movement is converted from screen pixels through canvas zoom', async () => {
  const cleanup = installDom()
  const changes: Record<
    string,
    { x: number; y: number; width: number; height: number }
  >[] = []
  const view = mount(
    canvasPrimitive,
    {
      boxes: { title: { x: 100, y: 80, width: 200, height: 100 } },
      selectedIds: [],
      lockedIds: [],
      viewport: { x: 0, y: 0, zoom: 2 },
      onBoxesChange: (boxes) => changes.push(boxes),
      onSelectedIdsChange: () => {},
      onViewportChange: () => {},
    },
    markup,
  )

  try {
    await view.drag(view.part('handle')!, { by: { x: 20, y: 20 } })
    await view.settle()

    assert.deepEqual(changes.at(-1)?.title, { x: 100, y: 80, width: 210, height: 110 })
  } finally {
    view.unmount()
    cleanup()
  }
})

test('the resize handle supports keyboard sizing', async () => {
  const cleanup = installDom()
  const changes: Record<
    string,
    { x: number; y: number; width: number; height: number }
  >[] = []
  const view = mount(
    canvasPrimitive,
    {
      boxes: { title: { x: 100, y: 80, width: 200, height: 100 } },
      selectedIds: [],
      lockedIds: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      onBoxesChange: (boxes) => changes.push(boxes),
      onSelectedIdsChange: () => {},
      onViewportChange: () => {},
    },
    markup,
  )

  try {
    view.part('handle')!.focus()
    await view.keys('ArrowRight')
    await view.settle()

    assert.ok(changes.at(-1)!.title!.width > 200)
  } finally {
    view.unmount()
    cleanup()
  }
})

test('dragging the empty canvas draws a selection box instead of panning', async () => {
  const cleanup = installDom()
  const changes: { x: number; y: number; zoom: number }[] = []
  const marquees: ({ width: number; height: number } | null)[] = []
  const view = mount(
    canvasPrimitive,
    {
      boxes: { title: { x: 100, y: 80, width: 200, height: 100 } },
      selectedIds: [],
      lockedIds: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      onBoxesChange: () => {},
      onSelectedIdsChange: () => {},
      onViewportChange: (viewport) => changes.push(viewport),
      onMarquee: (rect) => marquees.push(rect),
    },
    markup,
  )

  try {
    await view.drag(view.part('world')!, { by: { x: 40, y: 25 } })
    await view.settle()

    assert.deepEqual(changes, [], 'the view does not move')
    const last = marquees.filter((rect) => rect !== null).at(-1)
    assert.deepEqual(last && { width: last.width, height: last.height }, {
      width: 40,
      height: 25,
    })
    assert.equal(marquees.at(-1), null, 'the box ends with the drag')
  } finally {
    view.unmount()
    cleanup()
  }
})

test('holding Space and dragging pans the viewport, as in Figma and Pitch', async () => {
  const cleanup = installDom()
  const changes: { x: number; y: number; zoom: number }[] = []
  const view = mount(
    canvasPrimitive,
    {
      boxes: { title: { x: 100, y: 80, width: 200, height: 100 } },
      selectedIds: [],
      lockedIds: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      onBoxesChange: () => {},
      onSelectedIdsChange: () => {},
      onViewportChange: (viewport) => changes.push(viewport),
    },
    markup,
  )

  try {
    view
      .part('frame')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    await view.drag(view.part('world')!, { by: { x: 40, y: 25 } })
    await view.settle()

    assert.deepEqual(changes.at(-1), { x: 40, y: 25, zoom: 1 })
  } finally {
    window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' }))
    view.unmount()
    cleanup()
  }
})

test('the canvas wheel handler pans and zooms', async () => {
  const cleanup = installDom()
  const changes: { x: number; y: number; zoom: number }[] = []
  const view = mount(
    canvasPrimitive,
    {
      boxes: { title: { x: 100, y: 80, width: 200, height: 100 } },
      selectedIds: [],
      lockedIds: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      onBoxesChange: () => {},
      onSelectedIdsChange: () => {},
      onViewportChange: (viewport) => changes.push(viewport),
    },
    markup,
  )

  try {
    view.part('frame')!.dispatchEvent(
      new window.WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaY: 40,
      }),
    )
    await view.settle()

    assert.notEqual(changes.at(-1)!.y, 0)

    const zoomEvent = new window.WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaY: -40,
    })
    Object.defineProperty(zoomEvent, 'ctrlKey', { value: true })
    view.part('frame')!.dispatchEvent(zoomEvent)
    await view.settle()

    assert.ok(changes.at(-1)!.zoom > 1, JSON.stringify(changes))
  } finally {
    view.unmount()
    cleanup()
  }
})

test('the viewport zoom API changes the canvas scale', () => {
  const cleanup = installDom()
  const changes: { x: number; y: number; zoom: number }[] = []
  const view = mount(
    canvasPrimitive,
    {
      boxes: { title: { x: 100, y: 80, width: 200, height: 100 } },
      selectedIds: [],
      lockedIds: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      onBoxesChange: () => {},
      onSelectedIdsChange: () => {},
      onViewportChange: (viewport) => changes.push(viewport),
    },
    markup,
  )

  try {
    view.api.viewport.zoomBy(1.25)

    assert.ok(changes.at(-1)!.zoom > 1)
  } finally {
    view.unmount()
    cleanup()
  }
})

test('pressing an element already in a multi-selection keeps the selection; a click narrows it', async () => {
  const cleanup = installDom()
  const selections: string[][] = []
  const moved: Record<
    string,
    { x: number; y: number; width: number; height: number }
  >[] = []
  const view = mount(
    canvasPrimitive,
    {
      boxes: {
        one: { x: 10, y: 10, width: 20, height: 20 },
        two: { x: 40, y: 10, width: 20, height: 20 },
      },
      selectedIds: ['one', 'two'],
      lockedIds: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      onBoxesChange: (boxes) => moved.push(boxes),
      onSelectedIdsChange: (ids) => selections.push(ids),
      onViewportChange: () => {},
    },
    '<root><frame><world><box id="one"/><box id="two"/></world></frame></root>',
  )
  try {
    await view.drag(view.part('box', 'two')!, { by: { x: 30, y: 0 } })
    await view.settle()
    assert.deepEqual(selections, [], 'dragging keeps both selected')
    assert.equal(moved.length, 1, 'and moves')

    const press = (type: string) =>
      view
        .part('box', 'two')!
        .dispatchEvent(
          new window.PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            button: 0,
            pointerId: 2,
          }),
        )
    press('pointerdown')
    press('pointerup')
    await view.settle()
    assert.deepEqual(selections, [['two']], 'a click selects just that element')
  } finally {
    view.unmount()
    cleanup()
  }
})
