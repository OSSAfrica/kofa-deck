import assert from 'node:assert/strict'
import test from 'node:test'
import type { ImageNode, SceneNode, ShapeNode, Slide, TextNode } from '../src/index.ts'
import { rendererFixture } from '../src/index.ts'
import {
  continuityFrame,
  continuityProgress,
  evaluateContinuityAt,
  mixColor,
  parseHexColor,
  planContinuity,
} from '../src/continuity.ts'

const base = rendererFixture.slides[0]!
const tag = <T extends SceneNode>(
  node: T,
  continuityId: string,
): T & { continuityId: string } => ({ ...node, continuityId })
const byName = (name: string) =>
  base.root.find((node) => node.name.toLowerCase().includes(name))!
const headline = byName('headline') as TextNode
const circle = byName('circle') as ShapeNode
const panel = byName('panel') as ShapeNode

function slide(id: string, root: SceneNode[], background = base.background): Slide {
  return { id, title: id, root, background, timeline: { tracks: [] } }
}

const from = slide('from', [tag(headline, 'title'), tag(circle, 'dot'), panel])
const to = slide(
  'to',
  [
    tag(
      {
        ...headline,
        transform: { ...headline.transform, x: 500, y: 60 },
        typography: {
          ...headline.typography,
          fontSize: headline.typography.fontSize / 2,
        },
      },
      'title',
    ),
    tag(
      {
        ...circle,
        fill: '#282925',
        transform: {
          ...circle.transform,
          x: 40,
          y: 400,
          width: 40,
          height: 40,
          rotation: 350,
        },
      },
      'dot',
    ),
    { ...panel, id: 'new-panel', name: 'New panel' },
  ],
  '#f6f5f1',
)

const layer = (frame: ReturnType<typeof evaluateContinuityAt>, key: string) =>
  frame.layers.find((item) => item.key === key)

test('planContinuity pairs nodes by continuityId and fades the rest', () => {
  const plan = planContinuity(from, to)
  assert.deepEqual(
    plan.matched.map((pair) => [pair.continuityId, pair.crossfade]),
    [
      ['title', []],
      ['dot', []],
    ],
  )
  assert.deepEqual(
    plan.exiting.map((node) => node.id),
    [panel.id],
  )
  assert.deepEqual(
    plan.entering.map((node) => node.id),
    ['new-panel'],
  )
  assert.deepEqual(plan.warnings, [])
})

test('the first and last frames reproduce the two slides exactly', () => {
  const plan = planContinuity(from, to, { durationMs: 600 })
  const start = evaluateContinuityAt(plan, 0)
  const end = evaluateContinuityAt(plan, 600)
  assert.equal(start.progress, 0)
  assert.equal(end.progress, 1)
  assert.deepEqual(layer(start, 'match:title')?.node, from.root[0])
  assert.deepEqual(layer(end, 'match:title')?.node, to.root[0])
  assert.deepEqual(layer(end, 'match:dot')?.node, to.root[1])
  assert.equal(
    layer(start, `exit:${panel.id}`)?.node.transform.opacity,
    panel.transform.opacity,
  )
  assert.equal(layer(end, `exit:${panel.id}`)?.node.transform.opacity, 0)
  assert.equal(layer(start, 'enter:new-panel')?.node.transform.opacity, 0)
  assert.equal(start.background, from.background)
  assert.equal(end.background, '#f6f5f1')
})

test('frames are deterministic and the motion is continuous', () => {
  const plan = planContinuity(from, to, { durationMs: 700, easing: 'ease-in-out' })
  assert.deepEqual(evaluateContinuityAt(plan, 333), evaluateContinuityAt(plan, 333))

  // No jumps: at 1 ms steps, x moves by a small bounded amount and never reverses.
  let previous = layer(evaluateContinuityAt(plan, 0), 'match:title')!.node.transform.x
  const total = 500 - headline.transform.x
  for (let time = 1; time <= 700; time += 1) {
    const x = layer(evaluateContinuityAt(plan, time), 'match:title')!.node.transform.x
    const step = x - previous
    assert.ok(
      Math.sign(step) === Math.sign(total) || step === 0,
      `x reversed at ${time} ms`,
    )
    assert.ok(
      Math.abs(step) <= Math.abs(total) * 0.005,
      `x jumped ${step} at ${time} ms`,
    )
    previous = x
  }
})

test('time is clamped before the start and after the end', () => {
  const plan = planContinuity(from, to, { durationMs: 500 })
  assert.equal(evaluateContinuityAt(plan, -100).progress, 0)
  assert.equal(evaluateContinuityAt(plan, 10_000).progress, 1)
  assert.equal(continuityProgress(plan, Number.NaN), 0)
  assert.equal(continuityProgress({ durationMs: 0, easing: 'linear' }, 0), 1)
})

test('progress uses the same curves as the motion timeline', () => {
  const linear = { durationMs: 1000, easing: 'linear' as const }
  assert.equal(continuityProgress(linear, 250), 0.25)
  const easeIn = continuityProgress({ durationMs: 1000, easing: 'ease-in' }, 500)
  assert.ok(easeIn < 0.5, 'ease-in is slow at the start')
})

test('matched properties interpolate: geometry, font size, colour and rotation', () => {
  const frame = continuityFrame(from, to, 500, { durationMs: 1000, easing: 'linear' })
  const title = layer(frame, 'match:title')!.node as TextNode
  assert.equal(title.transform.x, (headline.transform.x + 500) / 2)
  assert.equal(title.typography.fontSize, headline.typography.fontSize * 0.75)

  const dot = layer(frame, 'match:dot')!.node as ShapeNode
  assert.equal(dot.transform.width, (circle.transform.width + 40) / 2)
  assert.equal(
    dot.transform.rotation,
    -5,
    '0° → 350° turns 10° backwards, not 350° forwards',
  )
  assert.notEqual(dot.fill, circle.fill)
  assert.notEqual(dot.fill, '#282925')
  assert.match(dot.fill, /^#[0-9a-f]{6}$/)
})

test('changed text crossfades two copies that share the moving geometry', () => {
  const retitled = slide('retitled', [
    tag(
      {
        ...headline,
        text: 'A different line',
        transform: { ...headline.transform, x: 300 },
      },
      'title',
    ),
  ])
  const plan = planContinuity(slide('a', [tag(headline, 'title')]), retitled, {
    durationMs: 1000,
    easing: 'linear',
  })
  assert.deepEqual(plan.matched[0]!.crossfade, ['text'])

  const frame = evaluateContinuityAt(plan, 250)
  const out = layer(frame, 'match:title:out')!.node as TextNode
  const inn = layer(frame, 'match:title:in')!.node as TextNode
  assert.equal(out.text, headline.text)
  assert.equal(inn.text, 'A different line')
  assert.equal(out.transform.x, inn.transform.x, 'both copies move together')
  // Staggered: the old copy fades over [0, 0.6], the new one over [0.4, 1].
  assert.equal(out.transform.opacity, 1 - 0.25 / 0.6)
  assert.equal(inn.transform.opacity, 0)
  const late = evaluateContinuityAt(plan, 800)
  assert.equal(layer(late, 'match:title:out')!.node.transform.opacity, 0)
  assert.ok(
    Math.abs(layer(late, 'match:title:in')!.node.transform.opacity - (1 - 0.2 / 0.6)) <
      1e-9,
  )
})

test('crossfade copies never overlap at full strength and land exactly on both slides', () => {
  const retitled = tag(
    {
      ...headline,
      text: 'Another line',
      transform: { ...headline.transform, x: 300, width: 300 },
      typography: { ...headline.typography, fontSize: 40 },
    },
    'title',
  )
  const plan = planContinuity(
    slide('a', [tag(headline, 'title')]),
    slide('b', [retitled]),
    { durationMs: 1000, easing: 'linear' },
  )
  for (let time = 0; time <= 1000; time += 50) {
    const frame = evaluateContinuityAt(plan, time)
    const sum =
      layer(frame, 'match:title:out')!.node.transform.opacity +
      layer(frame, 'match:title:in')!.node.transform.opacity
    assert.ok(sum <= 1 + 1e-9, `combined opacity ${sum} at ${time} ms`)
  }
  const start = evaluateContinuityAt(plan, 0)
  const end = evaluateContinuityAt(plan, 1000)
  assert.deepEqual(layer(start, 'match:title:out')!.node, tag(headline, 'title'))
  assert.deepEqual(layer(end, 'match:title:in')!.node, retitled)
})

test('with a text measurer, a change in line breaks crossfades and scales instead of reflowing', () => {
  // Fake layout: one character is fontSize * 0.5 wide; wrap on spaces.
  const textLines = (node: TextNode) => {
    const perLine = Math.floor(node.transform.width / (node.typography.fontSize * 0.5))
    const lines: string[] = []
    let line = ''
    for (const word of node.text.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (next.length > perLine && line) {
        lines.push(line)
        line = word
      } else line = next
    }
    return [...lines, line]
  }
  const wide = tag(
    {
      ...headline,
      transform: { ...headline.transform, width: 900 },
      typography: { ...headline.typography, fontSize: 52 },
    },
    'title',
  )
  const a = slide('a', [tag(headline, 'title')])
  const b = slide('b', [wide])
  assert.notDeepEqual(textLines(headline), textLines(wide))

  assert.deepEqual(
    planContinuity(a, b).matched[0]!.crossfade,
    [],
    'without a measurer it morphs',
  )
  const plan = planContinuity(a, b, { textLines, durationMs: 1000, easing: 'linear' })
  assert.deepEqual(plan.matched[0]!.crossfade, ['lineBreaks'])

  // Mid-way the outgoing copy keeps its own wrapping: width and font size scale together.
  const out = layer(evaluateContinuityAt(plan, 300), 'match:title:out')!
    .node as TextNode
  const ratio = (node: TextNode) => node.transform.width / node.typography.fontSize
  assert.ok(Math.abs(ratio(out) - ratio(headline)) < 1e-9)
  assert.deepEqual(textLines(out), textLines(headline))

  const same = planContinuity(
    a,
    slide('b', [
      tag({ ...headline, transform: { ...headline.transform, x: 400 } }, 'title'),
    ]),
    { textLines },
  )
  assert.deepEqual(same.matched[0]!.crossfade, [], 'identical wrapping still morphs')
})

test('a type change crossfades instead of morphing', () => {
  const asShape = { ...circle, id: 'title-as-shape' }
  const plan = planContinuity(
    slide('a', [tag(headline, 'x')]),
    slide('b', [tag(asShape, 'x')]),
  )
  assert.deepEqual(plan.matched[0]!.crossfade, ['type'])
})

test('pixel and percentage radii interpolate; mixed units crossfade', () => {
  const square = { ...circle, style: { borderRadius: '0px' } }
  const round = { ...circle, style: { borderRadius: '50%' } }
  const pill = { ...circle, style: { borderRadius: '24px' } }
  const toRound = continuityFrame(
    slide('a', [tag(square, 'c')]),
    slide('b', [tag(round, 'c')]),
    500,
    {
      durationMs: 1000,
      easing: 'linear',
    },
  )
  assert.equal(
    (layer(toRound, 'match:c')!.node as ShapeNode).style?.borderRadius,
    '25%',
  )
  const mixed = planContinuity(
    slide('a', [tag(pill, 'c')]),
    slide('b', [tag(round, 'c')]),
  )
  assert.deepEqual(mixed.matched[0]!.crossfade, ['borderRadius'])
})

test('hidden nodes are ignored and duplicate ids warn but stay deterministic', () => {
  const hidden = { ...tag(circle, 'dot'), visible: false }
  const plan = planContinuity(
    slide('a', [tag(headline, 'dup'), tag({ ...circle, id: 'second' }, 'dup'), hidden]),
    slide('b', [tag(headline, 'dup')]),
  )
  assert.equal(plan.matched.length, 1)
  assert.equal(plan.matched[0]!.from.id, headline.id)
  assert.deepEqual(
    plan.exiting.map((node) => node.id),
    ['second'],
  )
  assert.equal(plan.warnings.length, 1)
})

test('layers are ordered back to front, and stacking switches at the midpoint', () => {
  const low = tag({ ...circle, transform: { ...circle.transform, zIndex: 1 } }, 'c')
  const high = tag({ ...circle, transform: { ...circle.transform, zIndex: 9 } }, 'c')
  const other = { ...panel, transform: { ...panel.transform, zIndex: 5 } }
  const plan = planContinuity(slide('a', [low, other]), slide('b', [high, other]), {
    durationMs: 100,
    easing: 'linear',
  })
  const keys = (time: number) =>
    evaluateContinuityAt(plan, time).layers.map((item) => item.key)
  // `other` has no continuityId, so it both fades out and fades in at zIndex 5.
  assert.deepEqual(keys(40), ['match:c', `exit:${panel.id}`, `enter:${panel.id}`])
  assert.equal(keys(60).at(-1), 'match:c')
})

test('mixColor interpolates hex colours in OKLab and rejects others', () => {
  assert.equal(mixColor('#000', '#fff', 0), '#000')
  assert.equal(mixColor('#000', '#fff', 1), '#fff')
  const mid = parseHexColor(mixColor('#000000', '#ffffff', 0.5)!)!
  assert.ok(mid[0] > 90 && mid[0] < 120, `perceptual midpoint grey, got ${mid[0]}`)
  assert.equal(mixColor('#ff000080', '#ff0000', 0.5), '#ff0000c0')
  assert.equal(mixColor('red', '#fff', 0.5), undefined)
  assert.equal(
    mixColor('linear-gradient(red, blue)', 'linear-gradient(red, blue)', 0.5),
    'linear-gradient(red, blue)',
  )
})

test('different text runs crossfade; equal runs morph unchanged', () => {
  const styled = tag(
    {
      ...headline,
      runs: [
        { start: 11, end: 19, style: { fontStyle: 'italic' as const, fontSize: 90 } },
      ],
    },
    'title',
  )
  const plainVersion = tag(headline, 'title')
  assert.deepEqual(
    planContinuity(slide('a', [plainVersion]), slide('b', [styled])).matched[0]!
      .crossfade,
    ['runs'],
  )

  const smaller = tag(
    {
      ...styled,
      typography: { ...styled.typography, fontSize: styled.typography.fontSize / 2 },
    },
    'title',
  )
  const plan = planContinuity(slide('a', [styled]), slide('b', [smaller]), {
    durationMs: 1000,
    easing: 'linear',
  })
  assert.deepEqual(plan.matched[0]!.crossfade, [], 'same runs on both sides morph')
  const mid = layer(evaluateContinuityAt(plan, 500), 'match:title')!.node as TextNode
  assert.equal(mid.typography.fontSize, styled.typography.fontSize * 0.75)
  assert.equal(
    mid.runs?.[0]?.style.fontSize,
    90,
    'absolute run sizes equal on both slides stay put',
  )
  assert.deepEqual(
    layer(evaluateContinuityAt(plan, 0), 'match:title')!.node,
    styled,
    'first frame exact',
  )
  assert.deepEqual(
    layer(evaluateContinuityAt(plan, 1000), 'match:title')!.node,
    smaller,
    'last frame exact',
  )
})

test('crossfade copies scale their run sizes with the copy', () => {
  const big = tag(
    {
      ...headline,
      text: 'Old',
      runs: [{ start: 0, end: 3, style: { fontSize: 100, letterSpacing: 4 } }],
    },
    'title',
  )
  const small = tag(
    {
      ...headline,
      text: 'New',
      typography: {
        ...headline.typography,
        fontSize: headline.typography.fontSize / 2,
      },
    },
    'title',
  )
  const plan = planContinuity(slide('a', [big]), slide('b', [small]), {
    durationMs: 1000,
    easing: 'linear',
  })
  const out = layer(evaluateContinuityAt(plan, 500), 'match:title:out')!
    .node as TextNode
  assert.equal(out.runs?.[0]?.style.fontSize, 75)
  assert.equal(out.runs?.[0]?.style.letterSpacing, 3)
})

test('groups are transparent: leaves match across different nesting, in world space', async () => {
  const { groupNodes, flattenScene } = await import('../src/scene-graph.ts')
  const a = slide('a', [tag(headline, 'title'), tag(circle, 'dot'), panel])
  const b = slide('b', [tag(headline, 'title'), tag(circle, 'dot'), panel])
  const grouped = groupNodes(
    { ...rendererFixture, slides: [b] },
    'b',
    ['headline', 'orb'],
    { id: 'cluster' },
  )
  const rotated = {
    ...grouped.slides[0]!,
    root: grouped.slides[0]!.root.map((node) =>
      node.id === 'cluster'
        ? { ...node, transform: { ...node.transform, rotation: 90 } }
        : node,
    ),
  }
  const plan = planContinuity(a, rotated, { durationMs: 1000, easing: 'linear' })
  assert.deepEqual(plan.matched.map((pair) => pair.continuityId).sort(), [
    'dot',
    'title',
  ])
  assert.deepEqual(
    plan.exiting.map((node) => node.id),
    [panel.id],
    'grouped matches are not also fading out',
  )
  assert.deepEqual(
    plan.entering.map((node) => node.id),
    [panel.id],
  )
  assert.equal(
    plan.matched.find((pair) => pair.continuityId === 'title')!.to.transform.rotation,
    90,
  )
  const end = evaluateContinuityAt(plan, 1000)
  const world = flattenScene(rotated.root).find((node) => node.id === 'headline')!
  assert.deepEqual(
    layer(end, 'match:title')!.node.transform,
    world.transform,
    'the last frame lands on the world-space leaf',
  )
})

// ---------------------------------------------------------------------------
// Authoring

test('duplicateSlide links every element to its copy, so moving one morphs', async () => {
  const { duplicateSlide } = await import('../src/continuity.ts')
  const { groupNodes, findNode } = await import('../src/scene-graph.ts')
  let counter = 0
  const createId = () => `copy-${++counter}`
  const grouped = groupNodes(rendererFixture, base.id, ['eyebrow', 'headline'], {
    id: 'title',
  })

  const { document, slideId } = duplicateSlide(grouped, base.id, createId)
  assert.deepEqual(
    document.slides.map((slide) => slide.id),
    [base.id, slideId],
  )
  const [source, copy] = document.slides as [Slide, Slide]
  const sourceIds = [...source.root].map((node) => node.continuityId)
  assert.deepEqual(
    sourceIds,
    ['panel', 'orb', 'title'],
    'sources without an id use their node id',
  )
  assert.deepEqual(
    copy.root.map((node) => node.continuityId),
    sourceIds,
  )
  assert.ok(
    copy.root.every((node) => node.id.startsWith('copy-')),
    'copies get fresh ids',
  )
  const innerCopy = findNode(
    copy.root,
    (copy.root[2] as { children: SceneNode[] }).children[1]!.id,
  )!
  assert.equal(innerCopy.node.continuityId, 'headline', 'group children are linked too')

  // Reposition the orb on the copy: the transition morphs it and nothing fades.
  const moved = {
    ...copy,
    root: copy.root.map((node) =>
      node.continuityId === 'orb'
        ? { ...node, transform: { ...node.transform, x: 40 } }
        : node,
    ),
  }
  const plan = planContinuity(source, moved)
  assert.deepEqual(plan.exiting, [])
  assert.deepEqual(plan.entering, [])
  assert.equal(
    plan.matched.length,
    4,
    'panel, orb, eyebrow and headline (leaves inside the group)',
  )
})

test('duplicateSlide keeps existing continuity ids and ignores unknown slides', async () => {
  const { duplicateSlide } = await import('../src/continuity.ts')
  const tagged = { ...rendererFixture, slides: [slide('s', [tag(panel, 'hero')])] }
  const { document } = duplicateSlide(tagged, 's', () => 'new')
  assert.equal(document.slides[1]!.root[0]!.continuityId, 'hero')
  assert.equal(duplicateSlide(tagged, 'missing', () => 'x').document, tagged)
})

test('linkContinuity pairs two nodes one-to-one; unlinkContinuity removes the link', async () => {
  const { linkContinuity, unlinkContinuity } = await import('../src/continuity.ts')
  const document = {
    ...rendererFixture,
    slides: [
      slide('a', [headline, circle]),
      slide('b', [
        { ...panel, continuityId: 'headline' },
        { ...circle, id: 'orb-b' },
      ]),
    ],
  }
  const linked = linkContinuity(document, 'headline', 'orb-b')
  const [a, b] = linked.slides as [Slide, Slide]
  assert.equal(a.root[0]!.continuityId, 'headline')
  assert.equal(b.root[1]!.continuityId, 'headline')
  assert.equal(
    b.root[0]!.continuityId,
    undefined,
    'the previous holder of that id is unlinked',
  )
  assert.deepEqual(
    planContinuity(a, b).matched.map((pair) => [pair.from.id, pair.to.id]),
    [['headline', 'orb-b']],
  )
  const unlinked = unlinkContinuity(linked, 'orb-b')
  assert.equal(unlinked.slides[1]!.root[1]!.continuityId, undefined)
  assert.equal('continuityId' in unlinked.slides[1]!.root[1]!, false)
  assert.equal(linkContinuity(document, 'headline', 'missing'), document)
})

test('duplicateSlide copies the timeline, aimed at the copied nodes', async () => {
  const { duplicateSlide } = await import('../src/continuity.ts')
  const source = {
    ...base,
    timeline: {
      tracks: [
        {
          id: 'fade',
          targetNodeId: 'headline',
          property: 'opacity' as const,
          durationMs: 400,
          delayMs: 0,
          easing: 'linear' as const,
          trigger: { type: 'on-click' as const, sequence: 1 },
          keyframes: [
            { offset: 0, value: 0 },
            { offset: 1, value: 1 },
          ],
        },
      ],
    },
  }
  let n = 0
  const { document, slideId } = duplicateSlide(
    { ...rendererFixture, slides: [source] },
    base.id,
    () => `new-${++n}`,
  )
  const copy = document.slides.find((slide) => slide.id === slideId)!
  const copiedHeadline = copy.root.find((node) => node.continuityId === 'headline')!
  assert.equal(copy.timeline.tracks.length, 1)
  assert.equal(copy.timeline.tracks[0]!.targetNodeId, copiedHeadline.id)
  assert.notEqual(copy.timeline.tracks[0]!.id, 'fade', 'fresh track id')
  assert.deepEqual(copy.timeline.tracks[0]!.trigger, { type: 'on-click', sequence: 1 })
  assert.equal(
    document.slides[0]!.timeline.tracks[0]!.targetNodeId,
    'headline',
    'the source is unchanged',
  )
})

// ---------------------------------------------------------------------------
// Images (ADR 0014)

const photo = (overrides: Partial<ImageNode> = {}): ImageNode => ({
  id: 'photo',
  type: 'image',
  name: 'Photo',
  visible: true,
  locked: false,
  continuityId: 'photo',
  assetId: 'a'.repeat(64),
  fit: 'cover',
  alt: '',
  natural: { width: 1600, height: 900 },
  transform: {
    x: 100,
    y: 100,
    width: 160,
    height: 90,
    rotation: 0,
    opacity: 1,
    zIndex: 5,
  },
  ...overrides,
})

test('Smart move moves and resizes the same picture without crossfading', () => {
  const big = photo({
    transform: {
      x: 0,
      y: 0,
      width: 960,
      height: 540,
      rotation: 0,
      opacity: 1,
      zIndex: 5,
    },
  })
  const plan = planContinuity(slide('a', [photo()]), slide('b', [big]))
  assert.deepEqual(
    plan.matched.map((pair) => [pair.continuityId, pair.crossfade]),
    [['photo', []]],
  )
  const middle = evaluateContinuityAt(plan, plan.durationMs / 2).layers
  assert.equal(middle.length, 1)
  const box = middle[0]!.node.transform
  assert.ok(box.width > 160 && box.width < 960, String(box.width))
  assert.equal(middle[0]!.node.type, 'image')
})

test('a different picture or fit crossfades instead of morphing', () => {
  const plan = planContinuity(
    slide('a', [photo()]),
    slide('b', [photo({ assetId: 'b'.repeat(64), fit: 'contain' })]),
  )
  assert.deepEqual(plan.matched[0]!.crossfade, ['assetId', 'fit'])
})
