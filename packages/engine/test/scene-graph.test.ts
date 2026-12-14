import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  GroupNode,
  PresentationDocument,
  SceneNode,
  ShapeNode,
  TextNode,
  Transform,
} from '../src/index.ts'
import { rendererFixture } from '../src/index.ts'
import {
  IDENTITY,
  applyToPoint,
  findNode,
  flattenScene,
  groupNodes,
  invert,
  multiply,
  nodeMatrix,
  normalizeGroup,
  resizeGroup,
  ungroupNode,
  updateNodeDeep,
  walkNodes,
  worldBounds,
  worldDeltaToParent,
  worldMatrix,
  worldOpacity,
  type Matrix,
  type NodeEntry,
} from '../src/scene-graph.ts'

const EPSILON = 1e-9
const close = (a: number, b: number, message?: string) =>
  assert.ok(Math.abs(a - b) < EPSILON, `${message ?? ''} expected ${b}, got ${a}`)

const fixture = rendererFixture.slides[0]!
const [panel, orb, eyebrow, headline] = fixture.root as [
  ShapeNode,
  ShapeNode,
  TextNode,
  TextNode,
]
const slideId = fixture.id
const doc = (
  root: SceneNode[],
  extraSlides: PresentationDocument['slides'] = [],
): PresentationDocument => ({
  ...rendererFixture,
  slides: [{ ...fixture, root }, ...extraSlides],
})
const transform = (overrides: Partial<Transform>): Transform => ({
  x: 0,
  y: 0,
  width: 100,
  height: 50,
  rotation: 0,
  opacity: 1,
  zIndex: 0,
  ...overrides,
})
const box = (id: string, overrides: Partial<Transform> = {}): ShapeNode => ({
  id,
  type: 'shape',
  name: id,
  visible: true,
  locked: false,
  fill: '#c77d5c',
  transform: transform(overrides),
})
const group = (
  id: string,
  children: SceneNode[],
  overrides: Partial<Transform> = {},
): GroupNode =>
  normalizeGroup({
    id,
    type: 'group',
    name: id,
    visible: true,
    locked: false,
    transform: transform(overrides),
    children,
  })

/** World centre and rotation: what a viewer actually sees, independent of how the tree is shaped. */
function seen(document: PresentationDocument, id: string) {
  const entry = findNode(document.slides[0]!.root, id)!
  const { width, height, rotation } = entry.node.transform
  const centre = applyToPoint(worldMatrix(entry), { x: width / 2, y: height / 2 })
  const worldRotation = entry.parents.reduce(
    (sum, parent) => sum + parent.transform.rotation,
    rotation,
  )
  return {
    ...centre,
    rotation: ((worldRotation % 360) + 360) % 360,
    width,
    height,
    opacity: worldOpacity(entry),
  }
}
function assertSameOnScreen(
  before: PresentationDocument,
  after: PresentationDocument,
  ids: string[],
) {
  for (const id of ids) {
    const a = seen(before, id)
    const b = seen(after, id)
    for (const key of ['x', 'y', 'rotation', 'width', 'height', 'opacity'] as const)
      close(b[key], a[key], `${id}.${key}`)
  }
}

// ---------------------------------------------------------------------------
// Matrices

test('matrices compose, invert and rotate about the node centre', () => {
  const m: Matrix = nodeMatrix(
    transform({ x: 10, y: 20, width: 100, height: 50, rotation: 90 }),
  )
  const centre = applyToPoint(m, { x: 50, y: 25 })
  close(centre.x, 60)
  close(centre.y, 45)
  const topLeft = applyToPoint(m, { x: 0, y: 0 })
  close(topLeft.x, 85, 'rotated 90° clockwise, the top-left corner swings to the right')
  close(topLeft.y, -5)
  const roundTrip = multiply(invert(m), m)
  IDENTITY.forEach((value, index) => close(roundTrip[index]!, value))
})

// ---------------------------------------------------------------------------
// Grouping

test('groupNodes wraps siblings without moving them on screen', () => {
  const before = doc([panel, orb, eyebrow, headline])
  const after = groupNodes(before, slideId, ['eyebrow', 'headline'], {
    id: 'title',
    name: 'Title',
  })
  const root = after.slides[0]!.root
  assert.deepEqual(
    root.map((node) => node.id),
    ['panel', 'orb', 'title'],
  )
  const title = root[2] as GroupNode
  assert.deepEqual(
    title.children.map((node) => node.id),
    ['eyebrow', 'headline'],
  )
  assert.equal(
    title.transform.zIndex,
    Math.max(eyebrow.transform.zIndex, headline.transform.zIndex),
  )
  assert.deepEqual([title.transform.x, title.transform.y], [110, 175])
  assertSameOnScreen(before, after, ['eyebrow', 'headline'])
  assert.equal(root[0], panel, 'untouched siblings keep their identity')
})

test('groupNodes refuses non-siblings, locked nodes, missing ids and taken ids', () => {
  const nested = doc([
    group('g', [box('a'), box('b', { x: 200 })]),
    box('c', { y: 300 }),
  ])
  assert.equal(
    groupNodes(nested, slideId, ['a', 'c'], { id: 'x' }),
    nested,
    'not siblings',
  )
  assert.equal(groupNodes(nested, slideId, ['a', 'missing'], { id: 'x' }), nested)
  assert.equal(groupNodes(nested, slideId, ['a', 'b'], { id: 'c' }), nested, 'id taken')
  const locked = doc([{ ...box('a'), locked: true }, box('b')])
  assert.equal(groupNodes(locked, slideId, ['a', 'b'], { id: 'x' }), locked)
})

test('grouping inside a rotated group, then ungrouping, round-trips exactly on screen', () => {
  const before = doc([
    group(
      'outer',
      [
        box('a', { x: 0, y: 0, rotation: 30 }),
        box('b', { x: 150, y: 80 }),
        box('c', { x: 40, y: 200, width: 60 }),
      ],
      {
        x: 300,
        y: 100,
        rotation: 45,
        opacity: 0.5,
      },
    ),
  ])
  const grouped = groupNodes(before, slideId, ['a', 'b'], { id: 'inner' })
  assert.ok(
    findNode(grouped.slides[0]!.root, 'inner')?.parents.some(
      (parent) => parent.id === 'outer',
    ),
  )
  assertSameOnScreen(before, grouped, ['a', 'b', 'c'])

  const ungrouped = ungroupNode(grouped, 'inner')
  assert.equal(findNode(ungrouped.slides[0]!.root, 'inner'), undefined)
  assertSameOnScreen(before, ungrouped, ['a', 'b', 'c'])

  const flat = ungroupNode(ungrouped, 'outer')
  assert.deepEqual(
    flat.slides[0]!.root.map((node) => node.id),
    ['a', 'b', 'c'],
  )
  assertSameOnScreen(before, flat, ['a', 'b', 'c'])
  close(flat.slides[0]!.root[0]!.transform.rotation, 75, 'rotations add')
  close(flat.slides[0]!.root[0]!.transform.opacity, 0.5, 'opacity multiplies')
})

test('ungroup carries hidden and locked state down to the children', () => {
  const hidden = doc([
    { ...group('g', [box('a'), box('b', { x: 200 })]), visible: false },
  ])
  const result = ungroupNode(hidden, 'g').slides[0]!.root
  assert.ok(result.every((node) => !node.visible))
  const locked = doc([{ ...group('g', [box('a')]), locked: true }])
  assert.equal(ungroupNode(locked, 'g'), locked, 'a locked group cannot be dissolved')
})

// ---------------------------------------------------------------------------
// Updates and normalization

test('moving a child inside a rotated group refits the group without moving its siblings', () => {
  const before = doc([
    group('g', [box('a'), box('b', { x: 150, y: 60 })], {
      x: 200,
      y: 100,
      rotation: 30,
    }),
  ])
  // Drag 'a' up and left, past the group's current edge.
  const after = updateNodeDeep(before, 'a', (node) => ({
    ...node,
    transform: { ...node.transform, x: -40, y: -30 },
  }))
  const g = after.slides[0]!.root[0] as GroupNode
  const bounds = {
    x: Math.min(...g.children.map((c) => c.transform.x)),
    y: Math.min(...g.children.map((c) => c.transform.y)),
  }
  close(bounds.x, 0, 'children start at the group origin again')
  close(bounds.y, 0)
  assertSameOnScreen(before, after, ['b'])
})

test('updateNodeDeep shares unchanged structure and respects locks', () => {
  const otherSlide = { ...fixture, id: 'other' }
  const before = doc(
    [panel, group('g', [box('a'), group('inner', [box('b')], { x: 200 })])],
    [otherSlide],
  )
  const after = updateNodeDeep(before, 'b', (node) => ({ ...node, name: 'renamed' }))
  assert.notEqual(after, before)
  assert.equal(after.slides[1], before.slides[1], 'other slides keep their identity')
  assert.equal(
    after.slides[0]!.root[0],
    panel,
    'untouched siblings keep their identity',
  )
  assert.equal(
    (after.slides[0]!.root[1] as GroupNode).children[0],
    (before.slides[0]!.root[1] as GroupNode).children[0],
  )
  assert.equal(findNode(after.slides[0]!.root, 'b')?.node.name, 'renamed')

  assert.equal(
    updateNodeDeep(before, 'missing', (node) => ({ ...node, name: 'x' })),
    before,
    'no match, same document',
  )
  const locked = doc([{ ...group('g', [box('a')]), locked: true }])
  assert.equal(
    updateNodeDeep(locked, 'a', (node) => ({ ...node, name: 'x' })),
    locked,
    'locked ancestors protect children',
  )
})

test('world deltas convert into a rotated parent space', () => {
  const document = doc([
    group('g', [box('a'), box('b', { x: 100, y: 100 })], { rotation: 90 }),
  ])
  const entry = findNode(document.slides[0]!.root, 'a') as NodeEntry
  const delta = worldDeltaToParent(entry, { x: 10, y: 0 })
  close(delta.x, 0, 'dragging right in a group rotated 90° moves along its local -y')
  close(delta.y, -10)
})

test('worldBounds covers rotated nodes and nested groups', () => {
  const document = doc([
    group('g', [box('a', { width: 100, height: 100 })], {
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      rotation: 45,
    }),
  ])
  const bounds = worldBounds(findNode(document.slides[0]!.root, 'a')!)
  const diagonal = Math.SQRT2 * 100
  close(bounds.width, diagonal)
  close(bounds.height, diagonal)
  close(bounds.x, 50 - diagonal / 2)
})

// ---------------------------------------------------------------------------
// Resize

test('resizing a group scales its contents, including text and runs', () => {
  const styled: TextNode = {
    ...headline,
    transform: { ...headline.transform, x: 0, y: 40 },
    runs: [{ start: 0, end: 4, style: { fontSize: 90, letterSpacing: 2 } }],
  }
  const before = doc([
    group('g', [box('a', { width: 100, height: 40 }), styled], { x: 50, y: 50 }),
  ])
  const g = before.slides[0]!.root[0] as GroupNode
  const after = resizeGroup(before, 'g', {
    width: g.transform.width * 2,
    height: g.transform.height * 2,
  })
  const scaled = after.slides[0]!.root[0] as GroupNode
  close(scaled.transform.width, g.transform.width * 2)
  close(scaled.transform.x, 50, 'the group keeps its position')
  const text = scaled.children[1] as TextNode
  close(text.transform.y, 80)
  close(text.typography.fontSize, headline.typography.fontSize * 2)
  close(text.runs![0]!.style.fontSize!, 180)
  close(text.runs![0]!.style.letterSpacing!, 4)
  close(scaled.children[0]!.transform.width, 200)
})

// ---------------------------------------------------------------------------
// Flattening

test('flattenScene bakes groups into world-space leaves in painting order', () => {
  const before = doc([
    panel,
    group(
      'g',
      [
        box('a', { zIndex: 2 }),
        { ...box('hidden'), visible: false },
        box('b', { x: 150, zIndex: 1, rotation: 20 }),
      ],
      {
        x: 300,
        y: 100,
        rotation: 90,
        opacity: 0.5,
        zIndex: 5,
      },
    ),
    orb,
  ])
  const leaves = flattenScene(before.slides[0]!.root)
  assert.deepEqual(
    leaves.map((leaf) => leaf.id),
    ['panel', 'b', 'a', 'orb'],
    'hidden dropped; group children in their own zIndex order',
  )
  assert.equal(leaves[0], panel, 'top-level leaves come back unchanged')
  assert.ok(
    leaves[1]!.transform.zIndex > 5 &&
      leaves[2]!.transform.zIndex < 6 &&
      leaves[1]!.transform.zIndex < leaves[2]!.transform.zIndex,
  )
  for (const leaf of leaves.slice(1, 3)) {
    const world = seen(before, leaf.id)
    const { x, y, width, height, rotation, opacity } = leaf.transform
    close(x + width / 2, world.x)
    close(y + height / 2, world.y)
    close(((rotation % 360) + 360) % 360, world.rotation)
    close(opacity, world.opacity)
  }
})

test('walkNodes visits every node depth-first with its parents and path', () => {
  const document = doc([box('a'), group('g', [box('b'), group('h', [box('c')])])])
  assert.deepEqual(
    [...walkNodes(document.slides[0]!.root)].map((entry) => [
      entry.node.id,
      entry.parents.map((p) => p.id).join('/'),
      entry.path.join('.'),
    ]),
    [
      ['a', '', '0'],
      ['g', '', '1'],
      ['b', 'g', '1.0'],
      ['h', 'g', '1.1'],
      ['c', 'g/h', '1.1.0'],
    ],
  )
})

// ---------------------------------------------------------------------------
// Structure editing and selection

test('removeNodes dissolves groups left empty and refits the rest', async () => {
  const { removeNodes } = await import('../src/scene-graph.ts')
  const before = doc([
    box('x'),
    group('g', [box('a'), box('b', { x: 200, y: 100 })], { x: 50, y: 50 }),
    group('solo', [box('c')], { y: 400 }),
  ])
  const after = removeNodes(before, ['b', 'c'])
  const root = after.slides[0]!.root
  assert.deepEqual(
    root.map((node) => node.id),
    ['x', 'g'],
    "'solo' lost its only child and is gone",
  )
  const g = root[1] as GroupNode
  assert.deepEqual(
    [g.transform.width, g.transform.height],
    [100, 50],
    'g refitted to a',
  )
  assertSameOnScreen(before, after, ['a'])
  assert.equal(
    root[0],
    before.slides[0]!.root[0],
    'untouched nodes keep their identity',
  )
  const locked = doc([{ ...box('a'), locked: true }])
  assert.equal(removeNodes(locked, ['a']), locked)
})

test('reorderNode moves a layer and renumbers stacking to match', async () => {
  const { reorderNode, paintOrdered } = await import('../src/scene-graph.ts')
  const before = doc([
    box('a', { zIndex: 0 }),
    box('b', { zIndex: 1 }),
    box('c', { zIndex: 2 }),
  ])
  const after = reorderNode(before, 'a', 2)
  assert.deepEqual(
    paintOrdered(after.slides[0]!.root).map((node) => [node.id, node.transform.zIndex]),
    [
      ['b', 0],
      ['c', 1],
      ['a', 2],
    ],
  )
  const nested = doc([
    group('g', [box('p', { zIndex: 0 }), box('q', { x: 120, zIndex: 1 })]),
  ])
  const front = reorderNode(nested, 'q', 0)
  assert.deepEqual(
    paintOrdered((front.slides[0]!.root[0] as GroupNode).children).map(
      (node) => node.id,
    ),
    ['q', 'p'],
  )
})

test('reparentNode moves into and out of rotated, translucent groups without moving on screen', async () => {
  const { reparentNode } = await import('../src/scene-graph.ts')
  const before = doc([
    box('loose', { x: 600, y: 300, rotation: 15, opacity: 0.6 }),
    group(
      'g',
      [
        box('a'),
        group('inner', [box('b'), box('c', { x: 90, y: 90 })], {
          x: 120,
          y: 40,
          rotation: -30,
        }),
      ],
      {
        x: 200,
        y: 100,
        rotation: 40,
        opacity: 0.8,
      },
    ),
  ])
  const into = reparentNode(before, 'loose', 'inner')
  assert.ok(
    findNode(into.slides[0]!.root, 'loose')?.parents.some(
      (parent) => parent.id === 'inner',
    ),
  )
  assertSameOnScreen(before, into, ['loose', 'a', 'b', 'c'])
  const moved = findNode(into.slides[0]!.root, 'loose')!.node
  assert.ok(
    (findNode(into.slides[0]!.root, 'inner')!.node as GroupNode).children.every(
      (child) =>
        child.id === 'loose' || child.transform.zIndex < moved.transform.zIndex,
    ),
    'lands on top of its new siblings',
  )

  const out = reparentNode(into, 'b', null)
  assert.equal(findNode(out.slides[0]!.root, 'b')?.parents.length, 0)
  assertSameOnScreen(before, out, ['loose', 'a', 'b', 'c'])
})

test('reparentNode refuses cycles, locks and missing targets', async () => {
  const { reparentNode } = await import('../src/scene-graph.ts')
  const before = doc([
    group('g', [box('a'), group('inner', [box('b')], { x: 200 })]),
    box('x', { y: 300 }),
  ])
  assert.equal(
    reparentNode(before, 'g', 'inner'),
    before,
    'a group cannot move into its own descendant',
  )
  assert.equal(reparentNode(before, 'g', 'g'), before)
  assert.equal(reparentNode(before, 'x', 'missing'), before)
  assert.equal(reparentNode(before, 'x', 'b'), before, 'only groups can be parents')
  const locked = doc([
    { ...group('g', [box('a')]), locked: true },
    box('x', { y: 300 }),
  ])
  assert.equal(reparentNode(locked, 'x', 'g'), locked)
})

test('hitTestNode selects the outermost group until it is entered, respecting rotation and stacking', async () => {
  const { hitTestNode } = await import('../src/scene-graph.ts')
  const root = doc([
    box('back', { width: 960, height: 540, zIndex: 0 }),
    group(
      'g',
      [
        box('a', { width: 100, height: 100 }),
        group('inner', [box('b', { width: 100, height: 100 })], { x: 150 }),
      ],
      {
        x: 200,
        y: 200,
        zIndex: 1,
      },
    ),
    { ...box('hidden', { x: 200, y: 200, zIndex: 9 }), visible: false },
  ]).slides[0]!.root
  assert.equal(
    hitTestNode(root, { x: 250, y: 250 }),
    'g',
    'outside the group, its children select the group',
  )
  assert.equal(hitTestNode(root, { x: 10, y: 10 }), 'back')
  assert.equal(
    hitTestNode(root, { x: 320, y: 250 }),
    'back',
    'the gap between children belongs to what is behind',
  )
  assert.equal(
    hitTestNode(root, { x: 250, y: 250 }, ['g']),
    'a',
    'entered: children are selectable',
  )
  assert.equal(hitTestNode(root, { x: 400, y: 250 }, ['g']), 'inner')
  assert.equal(hitTestNode(root, { x: 400, y: 250 }, ['g', 'inner']), 'b')
  assert.equal(
    hitTestNode(root, { x: 10, y: 10 }, ['g']),
    null,
    'a miss inside an entered group lets the editor step out',
  )

  const rotated = doc([
    box('r', { x: 100, y: 100, width: 200, height: 20, rotation: 90 }),
  ]).slides[0]!.root
  assert.equal(
    hitTestNode(rotated, { x: 200, y: 30 }),
    'r',
    'the rotated box now stands upright',
  )
  assert.equal(hitTestNode(rotated, { x: 120, y: 110 }), null)
  const locked = doc([{ ...box('l'), locked: true }]).slides[0]!.root
  assert.equal(hitTestNode(locked, { x: 10, y: 10 }), null)
  assert.equal(hitTestNode(locked, { x: 10, y: 10 }, [], { includeLocked: true }), 'l')
})

test('selectionBounds wraps several nodes in world space', async () => {
  const { selectionBounds } = await import('../src/scene-graph.ts')
  const root = doc([
    box('a', { x: 10, y: 20 }),
    group('g', [box('b')], { x: 300, y: 200 }),
  ]).slides[0]!.root
  assert.deepEqual(selectionBounds(root, ['a', 'b']), {
    x: 10,
    y: 20,
    width: 390,
    height: 230,
  })
  assert.equal(selectionBounds(root, ['missing']), null)
})

// ---------------------------------------------------------------------------
// Timelines follow structure (ADR 0009)

const fade = (
  id: string,
  targetNodeId: string,
  trigger: object = { type: 'on-enter' },
) => ({
  id,
  targetNodeId,
  property: 'opacity' as const,
  durationMs: 400,
  delayMs: 0,
  easing: 'linear' as const,
  trigger: trigger as { type: 'on-enter' },
  keyframes: [
    { offset: 0, value: 0 },
    { offset: 1, value: 1 },
  ],
})
const timed = (
  root: SceneNode[],
  tracks: ReturnType<typeof fade>[],
): PresentationDocument => ({
  ...rendererFixture,
  slides: [{ ...fixture, root, timeline: { tracks } }],
})
const trackIds = (document: PresentationDocument) =>
  document.slides[0]!.timeline.tracks.map((t) => t.id)
const clickOf = (document: PresentationDocument, id: string) =>
  (
    document.slides[0]!.timeline.tracks.find((t) => t.id === id)!.trigger as {
      sequence?: number
    }
  ).sequence

test('removing nodes drops their tracks and renumbers click steps', async () => {
  const { removeNodes } = await import('../src/scene-graph.ts')
  const before = timed(
    [
      box('a'),
      box('b', { x: 200 }),
      group('g', [box('c'), box('d', { x: 120 })], { y: 300 }),
    ],
    [
      fade('ta', 'a', { type: 'on-click', sequence: 1 }),
      fade('tb', 'b', { type: 'on-click', sequence: 2 }),
      fade('tc', 'c', { type: 'on-click', sequence: 3 }),
      fade('tg', 'g'),
    ],
  )
  const after = removeNodes(before, ['a', 'g'])
  assert.deepEqual(
    trackIds(after),
    ['tb'],
    "a's track and the group's tracks (g and its child c) are gone",
  )
  assert.equal(clickOf(after, 'tb'), 1, 'click 2 became click 1')
  const untouched = removeNodes(timed([box('a'), box('b')], [fade('ta', 'a')]), ['b'])
  assert.deepEqual(trackIds(untouched), ['ta'])
})

test('ungrouping drops tracks on the group but keeps its children’s tracks', () => {
  const before = timed(
    [group('g', [box('a'), box('b', { x: 200 })])],
    [fade('tg', 'g'), fade('ta', 'a')],
  )
  assert.deepEqual(trackIds(ungroupNode(before, 'g')), ['ta'])
})

test('grouping and reparenting keep tracks; a dissolved source group loses its own', async () => {
  const { reparentNode } = await import('../src/scene-graph.ts')
  const before = timed(
    [box('a'), box('b', { x: 200 }), group('solo', [box('c')], { y: 300 })],
    [fade('ta', 'a'), fade('tc', 'c'), fade('ts', 'solo')],
  )
  const grouped = groupNodes(before, slideId, ['a', 'b'], { id: 'pair' })
  assert.deepEqual(trackIds(grouped), ['ta', 'tc', 'ts'])
  const moved = reparentNode(grouped, 'c', 'pair')
  assert.deepEqual(
    trackIds(moved),
    ['ta', 'tc'],
    "c keeps its track; 'solo' dissolved, so its track went with it",
  )
})

test('pruneTimeline leaves valid slides untouched', async () => {
  const { pruneTimeline } = await import('../src/scene-graph.ts')
  const slide = timed([box('a')], [fade('ta', 'a', { type: 'on-click', sequence: 1 })])
    .slides[0]!
  assert.equal(pruneTimeline(slide), slide)
})

// ---------------------------------------------------------------------------
// Animation poses

const anim = (
  id: string,
  targetNodeId: string,
  property: 'x' | 'y' | 'rotation' | 'opacity' | 'scale',
  from: number,
  to: number,
  trigger: object = { type: 'on-enter' },
  durationMs = 1000,
) => ({
  id,
  targetNodeId,
  property,
  durationMs,
  delayMs: 0,
  easing: 'linear' as const,
  trigger: trigger as { type: 'on-enter' },
  keyframes: [
    { offset: 0, value: from },
    { offset: 1, value: to },
  ],
})
const slideWith = (root: SceneNode[], tracks: ReturnType<typeof anim>[]) => ({
  ...fixture,
  root,
  timeline: { tracks },
})
const nodeIn = (slide: { root: SceneNode[] }, id: string) =>
  findNode(slide.root, id)!.node

test('poseSlide adds x/y/rotation offsets and sets opacity absolutely', async () => {
  const { poseSlide } = await import('../src/scene-graph.ts')
  const slide = slideWith(
    [box('a', { x: 100, y: 50, rotation: 10, opacity: 0.9 })],
    [
      anim('slide-in', 'a', 'x', -200, 0),
      anim('lift', 'a', 'y', 20, 0),
      anim('turn', 'a', 'rotation', -10, 0),
      anim('fade', 'a', 'opacity', 0, 1),
    ],
  )
  const start = nodeIn(poseSlide(slide, 0), 'a').transform
  assert.deepEqual([start.x, start.y, start.rotation, start.opacity], [-100, 70, 0, 0])
  const half = nodeIn(poseSlide(slide, 500), 'a').transform
  assert.deepEqual([half.x, half.y, half.rotation, half.opacity], [0, 60, 5, 0.5])
  const end = nodeIn(poseSlide(slide, 1000), 'a').transform
  assert.deepEqual([end.x, end.y, end.rotation, end.opacity], [100, 50, 10, 1])
  assert.equal(slide.root[0]!.transform.x, 100, 'the saved slide is untouched')
})

test('poseSlide multiplies authored visual scale by scale keyframes', async () => {
  const { poseSlide } = await import('../src/scene-graph.ts')
  const slide = slideWith(
    [box('a', { scale: 2 })],
    [anim('grow', 'a', 'scale', 0.5, 1)],
  )

  assert.equal(nodeIn(poseSlide(slide, 0), 'a').transform.scale, 1)
  assert.equal(nodeIn(poseSlide(slide, 1000), 'a').transform.scale, 2)

  const defaultScale = slideWith([box('b')], [anim('grow-b', 'b', 'scale', 0.8, 1)])
  assert.equal(nodeIn(poseSlide(defaultScale, 0), 'b').transform.scale, 0.8)
})

test('a track waiting for a click shows its first keyframe until the click', async () => {
  const { poseSlide, clickStepCount, timelineEnd } =
    await import('../src/scene-graph.ts')
  const slide = slideWith(
    [box('a'), box('b', { x: 200 })],
    [
      anim('a-in', 'a', 'opacity', 0, 1, { type: 'on-click', sequence: 1 }),
      anim('b-in', 'b', 'opacity', 0, 1, { type: 'after-previous' }),
    ],
  )
  assert.equal(clickStepCount(slide), 1)
  const before = poseSlide(slide, 5000)
  assert.deepEqual(
    [nodeIn(before, 'a').transform.opacity, nodeIn(before, 'b').transform.opacity],
    [0, 0],
  )
  const clicked = { clickTimes: [3000] }
  const during = poseSlide(slide, 3500, clicked)
  assert.deepEqual(
    [nodeIn(during, 'a').transform.opacity, nodeIn(during, 'b').transform.opacity],
    [0.5, 0],
  )
  const after = poseSlide(slide, 4500, clicked)
  assert.deepEqual(
    [nodeIn(after, 'a').transform.opacity, nodeIn(after, 'b').transform.opacity],
    [1, 0.5],
  )
  assert.equal(timelineEnd(slide, clicked), 5000)
  assert.equal(timelineEnd(slide), 0, 'nothing scheduled before the click')
})

test('exit posing is phase-local and does not add click steps', async () => {
  const { clickStepCount, poseSlide, settledPose, timelineEnd } =
    await import('../src/scene-graph.ts')
  const enter = anim('enter', 'a', 'opacity', 0, 1, {
    type: 'on-click',
    sequence: 1,
  })
  const exit = {
    ...anim('exit', 'a', 'opacity', 1, 0, { type: 'with-previous' }),
    phase: 'exit' as const,
  }
  const slide = slideWith([box('a')], [enter, exit])

  assert.equal(clickStepCount(slide), 1)
  assert.equal(timelineEnd(slide), 0, 'the enter click is not scheduled yet')
  assert.equal(timelineEnd(slide, { clickTimes: [2000] }), 3000)
  assert.equal(timelineEnd(slide, { clickTimes: [2000] }, 'exit'), 1000)

  const settled = settledPose(slide)
  assert.equal(nodeIn(settled, 'a').transform.opacity, 1)
  const exiting = poseSlide(settled, 500, { clickTimes: [0] }, 'exit')
  assert.equal(nodeIn(exiting, 'a').transform.opacity, 0.5)
})

test('the last track wins, missing targets are skipped, and untouched nodes keep identity', async () => {
  const { poseSlide } = await import('../src/scene-graph.ts')
  const other = box('other', { x: 400 })
  const slide = slideWith(
    [box('a'), other],
    [
      anim('first', 'a', 'opacity', 0, 0),
      anim('second', 'a', 'opacity', 1, 1),
      anim('ghost', 'deleted', 'x', 0, 50),
    ],
  )
  const posed = poseSlide(slide, 0)
  assert.equal(nodeIn(posed, 'a').transform.opacity, 1)
  assert.equal(posed.root[1], other)
  const still = slideWith([box('a')], [])
  assert.equal(poseSlide(still, 0), still, 'no timeline, same slide')
})

test('poseSlide animates locked nodes and children of groups without refitting the group', async () => {
  const { poseSlide } = await import('../src/scene-graph.ts')
  const g = group('g', [{ ...box('a'), locked: true }, box('b', { x: 150 })], {
    x: 300,
    y: 100,
  })
  const slide = slideWith([g], [anim('drop', 'a', 'y', -400, 0)])
  const posed = poseSlide(slide, 0)
  const posedGroup = posed.root[0] as GroupNode
  assert.equal(
    findNode(posed.root, 'a')!.node.transform.y,
    -400,
    'locked nodes still animate',
  )
  assert.deepEqual(posedGroup.transform, g.transform, 'the group is not refitted')
  assert.equal(posedGroup.children[1], g.children[1], 'siblings are untouched')
})

test('settledPose shows every step fired and finished', async () => {
  const { settledPose } = await import('../src/scene-graph.ts')
  const slide = slideWith(
    [box('a'), box('b', { x: 200 })],
    [
      anim('a-in', 'a', 'x', -300, 0),
      anim('b-in', 'b', 'opacity', 0, 1, { type: 'on-click', sequence: 1 }),
      anim('b-turn', 'b', 'rotation', 0, 45, { type: 'after-previous' }, 500),
    ],
  )
  const settled = settledPose(slide)
  assert.deepEqual(
    [
      nodeIn(settled, 'a').transform.x,
      nodeIn(settled, 'b').transform.opacity,
      nodeIn(settled, 'b').transform.rotation,
    ],
    [0, 1, 45],
  )
})
