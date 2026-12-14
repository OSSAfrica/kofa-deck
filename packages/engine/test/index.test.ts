import assert from 'node:assert/strict'
import test from 'node:test'
import {
  findNode,
  moveNode,
  rendererFixture,
  resizeNode,
  updateText,
  updateTextStyle,
  evaluateAnimationTrack,
  evaluateTimelineAt,
  resolveTimelineStartTimes,
  type AnimationTrack,
  type GroupNode,
} from '../src/index.ts'
import { worldBounds } from '../src/scene-graph.ts'
import { layoutText } from '../src/text-layout.ts'

const fadeTrack: AnimationTrack = {
  id: 'headline-opacity',
  targetNodeId: 'headline',
  property: 'opacity',
  durationMs: 1000,
  delayMs: 100,
  easing: 'linear',
  trigger: { type: 'on-enter' },
  keyframes: [
    { offset: 0, value: 0 },
    { offset: 1, value: 1 },
  ],
}

test('moveNode returns a new document and only changes the requested position', () => {
  const next = moveNode(rendererFixture, 'headline', { x: 140, y: 260 })
  const original = rendererFixture.slides[0]!.root[3]!
  const moved = next.slides[0]!.root[3]!

  assert.notEqual(next, rendererFixture)
  assert.equal(original.transform.x, 110)
  assert.deepEqual({ x: moved.transform.x, y: moved.transform.y }, { x: 140, y: 260 })
  assert.equal(moved.transform.width, original.transform.width)
})

test('moveNode updates nested nodes in parent coordinates and normalizes the group', () => {
  const slide = rendererFixture.slides[0]!
  const text = slide.root.find((node) => node.id === 'headline')!
  const group: GroupNode = {
    id: 'outer-group',
    type: 'group',
    name: 'Outer group',
    visible: true,
    locked: false,
    transform: {
      x: 50,
      y: 40,
      width: 600,
      height: 400,
      rotation: 0,
      opacity: 1,
      zIndex: 0,
    },
    children: [
      {
        ...text,
        transform: { ...text.transform, x: 60, y: 70 },
      },
    ],
  }
  const document = {
    ...rendererFixture,
    slides: [{ ...slide, root: [group] }],
  }

  const next = moveNode(document, 'headline', { x: 90, y: 100 })
  const moved = findNode(next.slides[0]!.root, 'headline')!

  assert.notEqual(next, document)
  assert.deepEqual(worldBounds(moved), {
    x: 140,
    y: 140,
    width: text.transform.width,
    height: text.transform.height,
  })
  assert.deepEqual(
    { x: moved.parents[0]!.transform.x, y: moved.parents[0]!.transform.y },
    { x: 140, y: 140 },
  )
})

test('resizeNode rejects non-positive dimensions without changing the document', () => {
  assert.equal(
    resizeNode(rendererFixture, 'headline', { width: 0, height: 20 }),
    rendererFixture,
  )
  assert.equal(
    resizeNode(rendererFixture, 'headline', { width: 20, height: Number.NaN }),
    rendererFixture,
  )
})

test('locked and unknown nodes cannot be changed', () => {
  const locked = {
    ...rendererFixture,
    slides: rendererFixture.slides.map((slide) => ({
      ...slide,
      root: slide.root.map((node) =>
        node.id === 'headline' ? { ...node, locked: true } : node,
      ),
    })),
  }

  assert.equal(moveNode(locked, 'headline', { x: 200, y: 200 }), locked)
  assert.equal(resizeNode(locked, 'headline', { width: 700, height: 400 }), locked)
  assert.equal(
    resizeNode(rendererFixture, 'unknown', { width: 20, height: 20 }),
    rendererFixture,
  )
})

test('layoutText wraps words, preserves hard breaks, and reports vertical overflow', () => {
  const style = rendererFixture.slides[0]!.root[3]!
  assert.equal(style.type, 'text')
  if (style.type !== 'text') return

  const layout = layoutText(
    'Make ideas visible.\n\nKeep it clear.',
    80,
    40,
    { ...style.typography, fontSize: 10, lineHeight: 1.2 },
    (text) => Array.from(text).length * 10,
  )

  assert.deepEqual(layout.lines, ['Make', 'ideas', 'visible.', '', 'Keep it', 'clear.'])
  assert.equal(layout.lineHeight, 12)
  assert.equal(layout.overflowsWidth, false)
  assert.equal(layout.overflowsHeight, true)
})

test('layoutText splits long words and accounts for letter spacing', () => {
  const style = rendererFixture.slides[0]!.root[3]!
  assert.equal(style.type, 'text')
  if (style.type !== 'text') return

  const layout = layoutText(
    'abcd',
    42,
    100,
    { ...style.typography, fontSize: 10, letterSpacing: 1 },
    (text) => Array.from(text).length * 10,
  )

  assert.deepEqual(layout.lines, ['abc', 'd'])
  assert.equal(layout.overflowsWidth, false)
  assert.equal(layout.overflowsHeight, false)
})

test('layoutText reports horizontal overflow when wrapping is disabled', () => {
  const textNode = rendererFixture.slides[0]!.root[2]!
  assert.equal(textNode.type, 'text')
  if (textNode.type !== 'text') return

  const layout = layoutText(
    'A long unwrapped line',
    50,
    40,
    { ...textNode.typography, fontSize: 10, letterSpacing: 0 },
    (text) => Array.from(text).length * 10,
  )

  assert.deepEqual(layout.lines, ['A long unwrapped line'])
  assert.equal(layout.overflowsWidth, true)
  assert.equal(layout.overflowsHeight, false)
})

test('layoutText centers the font baseline in the line box', () => {
  const headline = rendererFixture.slides[0]!.root[3]!
  assert.equal(headline.type, 'text')
  if (headline.type !== 'text') return

  const layout = layoutText(
    headline.text,
    headline.transform.width,
    headline.transform.height,
    headline.typography,
    (text) => Array.from(text).length * 20,
    { ascent: 70, descent: 17 },
  )

  assert.equal(layout.baselineOffset, 62.98)
})

test('text style updates only text nodes and preserve immutability', () => {
  const next = updateTextStyle(rendererFixture, 'headline', { fontSize: 64 })
  const headline = next.slides[0]!.root[3]!

  assert.notEqual(next, rendererFixture)
  assert.equal(headline.type, 'text')
  if (headline.type === 'text') assert.equal(headline.typography.fontSize, 64)
  assert.equal(rendererFixture.slides[0]!.root[3]!.type, 'text')
  assert.equal(
    updateTextStyle(rendererFixture, 'panel', { fontSize: 64 }),
    rendererFixture,
  )
  assert.equal(
    updateTextStyle(rendererFixture, 'headline', { fontSize: Number.NaN }),
    rendererFixture,
  )
})

test('text content edits preserve the rest of the document', () => {
  const next = updateText(rendererFixture, 'headline', 'Ideas, made visible.')
  const headline = next.slides[0]!.root[3]!

  assert.equal(headline.type, 'text')
  if (headline.type === 'text') assert.equal(headline.text, 'Ideas, made visible.')
  assert.equal(rendererFixture.slides[0]!.root[3]!.type, 'text')
  assert.equal(updateText(rendererFixture, 'panel', 'No text here'), rendererFixture)
})

test('animation tracks seek deterministically through delayed keyframes', () => {
  assert.equal(evaluateAnimationTrack(fadeTrack, 0), 0)
  assert.equal(evaluateAnimationTrack(fadeTrack, 100), 0)
  assert.equal(evaluateAnimationTrack(fadeTrack, 600), 0.5)
  assert.equal(evaluateAnimationTrack(fadeTrack, 1200), 1)
  assert.equal(evaluateAnimationTrack(fadeTrack, Number.NaN), undefined)
})

test('animation tracks apply easing within each keyframe interval', () => {
  assert.equal(
    evaluateAnimationTrack({ ...fadeTrack, delayMs: 0, easing: 'ease-in' }, 250),
    0.0625,
  )
  assert.equal(
    evaluateAnimationTrack({ ...fadeTrack, delayMs: 0, easing: 'ease-out' }, 250),
    0.4375,
  )
  assert.equal(
    evaluateAnimationTrack({ ...fadeTrack, delayMs: 0, easing: 'ease-in-out' }, 500),
    0.5,
  )
})

test('timeline evaluation follows click schedules without mutating input', () => {
  const clickTrack: AnimationTrack = {
    ...fadeTrack,
    trigger: { type: 'on-click', sequence: 1 },
  }
  const timeline = { tracks: [clickTrack] }
  const samples = evaluateTimelineAt(timeline, 2100, { clickTimes: [1500] })

  assert.deepEqual(samples, [
    {
      trackId: 'headline-opacity',
      targetNodeId: 'headline',
      property: 'opacity',
      value: 0.5,
    },
  ])
  assert.equal(fadeTrack.delayMs, 100)
  assert.deepEqual(evaluateTimelineAt(timeline, Number.NaN), [])
})

test('timeline triggers schedule click, with-previous and after-previous tracks', () => {
  const timeline = {
    tracks: [
      { ...fadeTrack, id: 'enter' },
      {
        ...fadeTrack,
        id: 'click',
        trigger: { type: 'on-click', sequence: 1 } as const,
      },
      {
        ...fadeTrack,
        id: 'with-click',
        trigger: { type: 'with-previous' } as const,
      },
      {
        ...fadeTrack,
        id: 'after-with-click',
        trigger: { type: 'after-previous' } as const,
      },
      {
        ...fadeTrack,
        id: 'missing-click',
        trigger: { type: 'on-click', sequence: 2 } as const,
      },
      {
        ...fadeTrack,
        id: 'after-missing-click',
        trigger: { type: 'after-previous' } as const,
      },
    ],
  }

  assert.deepEqual(resolveTimelineStartTimes(timeline, { clickTimes: [2000] }), {
    enter: 0,
    click: 2000,
    'with-click': 2000,
    'after-with-click': 3100,
  })
  assert.deepEqual(
    evaluateTimelineAt(timeline, 2100, { clickTimes: [2000] }).map((sample) => [
      sample.trackId,
      sample.value,
    ]),
    [
      ['enter', 1],
      ['click', 0],
      ['with-click', 0],
      ['after-with-click', 0],
    ],
  )
})

test('a first with-previous or after-previous track starts when the slide enters', () => {
  for (const type of ['with-previous', 'after-previous'] as const) {
    const timeline = {
      tracks: [{ ...fadeTrack, id: type, trigger: { type } }],
    }

    assert.deepEqual(resolveTimelineStartTimes(timeline, { clickTimes: [] }), {
      [type]: 0,
    })
    assert.equal(evaluateTimelineAt(timeline, 0)[0]?.value, 0)
    assert.equal(
      evaluateTimelineAt(timeline, fadeTrack.delayMs + fadeTrack.durationMs)[0]?.value,
      1,
    )
  }
})

test('exit tracks schedule from their own phase, independently of enter tracks', () => {
  const enterClick: AnimationTrack = {
    ...fadeTrack,
    id: 'enter-click',
    trigger: { type: 'on-click', sequence: 1 },
  }
  const firstExit: AnimationTrack = {
    ...fadeTrack,
    id: 'first-exit',
    phase: 'exit',
    trigger: { type: 'with-previous' },
  }
  const nextExit: AnimationTrack = {
    ...fadeTrack,
    id: 'next-exit',
    phase: 'exit',
    trigger: { type: 'after-previous' },
  }
  const timeline = { tracks: [enterClick, firstExit, nextExit] }

  assert.deepEqual(resolveTimelineStartTimes(timeline, { clickTimes: [2000] }), {
    'enter-click': 2000,
  })
  assert.deepEqual(
    resolveTimelineStartTimes(timeline, { clickTimes: [2000] }, 'exit'),
    { 'first-exit': 0, 'next-exit': 1100 },
  )
  assert.deepEqual(
    resolveTimelineStartTimes(
      {
        tracks: [enterClick, { ...firstExit, trigger: { type: 'after-previous' } }],
      },
      { clickTimes: [2000] },
      'exit',
    ),
    { 'first-exit': 0 },
  )
  assert.deepEqual(
    evaluateTimelineAt(timeline, 600, { clickTimes: [2000] }, 'exit').map(
      (sample) => sample.trackId,
    ),
    ['first-exit', 'next-exit'],
  )
})

test('exit tracks reject on-enter and on-click triggers at evaluation time', () => {
  for (const trigger of [
    { type: 'on-enter' } as const,
    { type: 'on-click', sequence: 1 } as const,
  ]) {
    const invalidExit = {
      ...fadeTrack,
      phase: 'exit' as const,
      trigger,
    }

    assert.deepEqual(
      evaluateTimelineAt({ tracks: [invalidExit] }, 500, { clickTimes: [0] }, 'exit'),
      [],
    )
  }
})

test('invalid animation tracks do not produce a sample', () => {
  const invalidTrack = {
    ...fadeTrack,
    keyframes: [
      { offset: 0.8, value: 0 },
      { offset: 0.2, value: 1 },
    ],
  }

  assert.equal(evaluateAnimationTrack(invalidTrack, 500), undefined)
  assert.deepEqual(evaluateTimelineAt({ tracks: [invalidTrack] }, 500), [])
})
