import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createAutoResponsiveLayout,
  createCustomScreen,
  createTableData,
  deviceFrameSpec,
  layoutTable,
  rendererFixture,
  resolveResponsiveSlideLayout,
  responsiveIssuesForWidth,
  responsiveModeForWidth,
  responsiveOrderForSlide,
  type GroupNode,
  type SceneNode,
  type Slide,
  type TableNode,
  type TextNode,
} from '../src/index.ts'

function responsiveFrameSlide(layoutItem?: GroupNode['layoutItem']): Slide {
  const spec = deviceFrameSpec('galaxy-s25')
  const frame: GroupNode = {
    id: 'device-frame',
    type: 'group',
    name: 'Galaxy S25 frame',
    visible: true,
    locked: false,
    frame: { device: 'galaxy-s25' },
    ...(layoutItem ? { layoutItem } : {}),
    transform: {
      x: 0,
      y: 0,
      width: spec.width,
      height: spec.height,
      rotation: 0,
      opacity: 1,
      zIndex: 0,
    },
    children: [],
  }

  return {
    ...rendererFixture.slides[0]!,
    root: [frame],
    responsiveLayout: {
      type: 'stack',
      direction: 'vertical',
      gap: 20,
      padding: 20,
    },
  }
}

test('responsive layout preserves device-frame proportions when narrowing', () => {
  const spec = deviceFrameSpec('galaxy-s25')
  const layout = resolveResponsiveSlideLayout(responsiveFrameSlide(), 360)
  const frame = layout.root[0] as GroupNode

  assert.equal(frame.transform.width, 320)
  assert.ok(
    Math.abs(
      frame.transform.width / frame.transform.height - spec.width / spec.height,
    ) < 1e-9,
  )
})

test('device-frame minimum height expands width to keep its aspect ratio', () => {
  const spec = deviceFrameSpec('galaxy-s25')
  const layout = resolveResponsiveSlideLayout(
    responsiveFrameSlide({ minHeight: 700 }),
    360,
  )
  const frame = layout.root[0] as GroupNode

  assert.equal(frame.transform.height, 700)
  assert.ok(frame.transform.width > 320)
  assert.ok(
    Math.abs(
      frame.transform.width / frame.transform.height - spec.width / spec.height,
    ) < 1e-9,
  )
})

// ---------------------------------------------------------------------------
// Auto layout and resolution

const fixtureSlide = rendererFixture.slides[0]!
const shapeTemplate = fixtureSlide.root.find((node) => node.type === 'shape')!
const textTemplate = fixtureSlide.root.find((node) => node.id === 'eyebrow')!
const FORMAT = { width: 960, height: 540 }

function placed<T extends SceneNode>(
  template: T,
  id: string,
  box: { x: number; y: number; width: number; height: number; rotation?: number },
  extra: Partial<SceneNode> = {},
): T {
  return {
    ...structuredClone(template),
    id,
    name: id,
    ...extra,
    transform: { ...template.transform, rotation: 0, ...box },
  } as T
}

const shape = (id: string, x: number, y: number, width: number, height: number) =>
  placed(shapeTemplate, id, { x, y, width, height })
const text = (id: string, x: number, y: number, width: number, height: number) =>
  placed(textTemplate, id, { x, y, width, height })

function autoSlide(root: SceneNode[]): Slide {
  const slide: Slide = { ...fixtureSlide, root }
  return {
    ...slide,
    responsiveLayout: createAutoResponsiveLayout(slide, FORMAT.width)!,
  }
}

const find = (nodes: readonly SceneNode[], id: string) =>
  nodes.find((node) => node.id === id)!

test('desktop widths return the authored slide at the deck format size', () => {
  const slide = autoSlide([
    text('title', 72, 60, 480, 80),
    shape('art', 640, 60, 240, 240),
  ])
  for (const width of [960, 1024, 1440]) {
    const layout = resolveResponsiveSlideLayout(slide, width, { format: FORMAT })
    assert.equal(layout.mode, 'authored')
    assert.equal(layout.width, 960)
    assert.equal(layout.height, 540)
    assert.equal(find(layout.root, 'art').transform.x, 640)
  }
  assert.equal(resolveResponsiveSlideLayout(slide, 959).mode, 'flow')
  assert.equal(responsiveModeForWidth(slide, 959), 'flow')
  assert.equal(responsiveModeForWidth(slide, 960), 'authored')
})

test('a large deck keeps its own size on desktop instead of being cropped', () => {
  const slide = autoSlide([text('title', 144, 120, 960, 160)])
  const layout = resolveResponsiveSlideLayout(slide, 1280, {
    format: { width: 1920, height: 1080 },
  })
  assert.equal(layout.mode, 'authored')
  assert.deepEqual([layout.width, layout.height], [1920, 1080])
})

test('desktop visibility rules apply to the authored slide', () => {
  const hidden = {
    ...shape('decoration', 700, 40, 120, 120),
    layoutItem: { hiddenAt: ['desktop' as const] },
  }
  const slide = autoSlide([text('title', 72, 60, 480, 80), hidden])
  const ids = resolveResponsiveSlideLayout(slide, 1200, { format: FORMAT }).root.map(
    (node) => node.id,
  )
  assert.deepEqual(ids, ['title'])
})

test('shapes keep their size and proportions instead of stretching', () => {
  const slide = autoSlide([
    text('title', 72, 60, 480, 80),
    shape('star', 819, 61, 48, 48),
    { ...shape('banner', 72, 300, 800, 200), layoutItem: { sizing: 'keep' as const } },
  ])
  const layout = resolveResponsiveSlideLayout(slide, 360)
  const star = find(layout.root, 'star')
  assert.deepEqual([star.transform.width, star.transform.height], [48, 48])
  assert.equal(star.transform.x, (360 - 48) / 2, 'kept-size items are centred')
  const banner = find(layout.root, 'banner')
  assert.equal(banner.transform.width, 320)
  assert.ok(Math.abs(banner.transform.width / banner.transform.height - 4) < 1e-9)
  assert.equal(find(layout.root, 'title').transform.width, 320, 'text fills the width')
})

test('rotated items take their rotated height in the flow', () => {
  const card = placed(shapeTemplate, 'card', {
    x: 72,
    y: 60,
    width: 188,
    height: 144,
    rotation: 30,
  })
  const kept = { ...card, layoutItem: { sizing: 'keep' as const } }
  const slide = autoSlide([kept, text('after', 72, 300, 300, 40)])
  const layout = resolveResponsiveSlideLayout(slide, 360)
  const placedCard = find(layout.root, 'card')
  const radians = Math.PI / 6
  const rotatedHeight = 188 * Math.sin(radians) + 144 * Math.cos(radians)
  const cardBottom =
    placedCard.transform.y + placedCard.transform.height / 2 + rotatedHeight / 2
  assert.ok(find(layout.root, 'after').transform.y >= cardBottom + 19.999)
})

test('a row of cards in a group stacks into a column on phones', () => {
  const card = (id: string, x: number) => [
    shape(`${id}-card`, x, 0, 205, 126),
    text(`${id}-label`, x + 22, 55, 168, 42),
  ]
  const steps: GroupNode = {
    id: 'steps',
    type: 'group',
    name: 'Three steps',
    visible: true,
    locked: false,
    transform: {
      x: 98,
      y: 258,
      width: 764,
      height: 142,
      rotation: 0,
      opacity: 1,
      zIndex: 0,
    },
    children: [
      ...card('one', 0),
      ...card('two', 280),
      ...card('three', 560),
      { ...shape('one-to-two', 207, 62, 69, 0), geometry: 'line' },
      { ...shape('two-to-three', 487, 62, 69, 0), geometry: 'line' },
    ] as SceneNode[],
  }
  const layout = resolveResponsiveSlideLayout(autoSlide([steps]), 360)
  const group = find(layout.root, 'steps') as GroupNode
  assert.ok(group.transform.width <= 320)
  assert.deepEqual(
    group.children.map((node) => node.id).filter((id) => id.endsWith('-card')),
    ['one-card', 'two-card', 'three-card'],
  )
  assert.ok(
    !group.children.some((node) => node.id.includes('-to-')),
    'connectors are dropped',
  )
  const tops = group.children
    .filter((node) => node.id.endsWith('-card'))
    .map((node) => node.transform.y)
  assert.ok(tops[0]! < tops[1]! && tops[1]! < tops[2]!)
  assert.equal(
    find(group.children, 'one-label').transform.x,
    22,
    'cards keep their own arrangement',
  )

  const tablet = find(
    resolveResponsiveSlideLayout(autoSlide([steps]), 700).root,
    'steps',
  ) as GroupNode
  assert.equal(
    tablet.children.length,
    8,
    'a group that only shrinks a little keeps its row',
  )
})

test('tables are given the height their rows need', () => {
  const data = createTableData(4, 3)
  data.cells = data.cells.map((row) =>
    row.map(() => 'Wayfinding signs that people can follow'),
  )
  const table: TableNode = {
    ...data,
    id: 'table',
    type: 'table',
    name: 'Plan',
    visible: true,
    locked: false,
    transform: {
      x: 76,
      y: 170,
      width: 808,
      height: 120,
      rotation: 0,
      opacity: 1,
      zIndex: 0,
    },
  }
  const layout = resolveResponsiveSlideLayout(
    autoSlide([table, text('footer', 78, 466, 800, 30)]),
    360,
  )
  const resolved = find(layout.root, 'table') as TableNode
  const needed = layoutTable(
    resolved,
    { width: resolved.transform.width, height: 0 },
    (style) => (value) => Array.from(value).length * style.fontSize * 0.56,
  ).height
  assert.ok(resolved.transform.height >= needed - 1e-6)
  assert.ok(resolved.transform.height > 120)
  assert.ok(resolved.textStyle.fontSize < 20, 'table text scales with the layout')
  assert.ok(
    find(layout.root, 'footer').transform.y >=
      resolved.transform.y + resolved.transform.height,
  )
})

test('reading order keeps a column of text together', () => {
  const slide = autoSlide([
    shape('sun', 657, 56, 218, 218),
    text('label', 76, 88, 380, 25),
    text('headline', 72, 139, 590, 172),
    text('copy', 78, 347, 475, 60),
  ])
  assert.deepEqual(slide.responsiveLayout?.order, ['label', 'headline', 'sun', 'copy'])
})

test('a grid of items reads across each row', () => {
  const note = (id: string, x: number, y: number) => shape(id, x, y, 188, 144)
  const slide = autoSlide([
    note('top-left', 542, 83),
    note('top-right', 735, 119),
    note('bottom-left', 555, 294),
    note('bottom-right', 747, 326),
  ])
  assert.deepEqual(slide.responsiveLayout?.order, [
    'top-left',
    'top-right',
    'bottom-left',
    'bottom-right',
  ])
})

test('elements added after auto layout take their reading position', () => {
  const slide = autoSlide([
    text('title', 72, 60, 480, 80),
    text('footer', 72, 460, 480, 30),
  ])
  const added = { ...slide, root: [...slide.root, text('subtitle', 72, 200, 480, 40)] }
  const ids = resolveResponsiveSlideLayout(added, 360).root.map((node) => node.id)
  assert.deepEqual(ids, ['title', 'subtitle', 'footer'])
})

test('nested layouts use the viewport, not the group width, for visibility', () => {
  const child = {
    ...text('mobile-only-hidden', 0, 0, 200, 30),
    layoutItem: { hiddenAt: ['mobile' as const] },
  }
  const group: GroupNode = {
    id: 'column',
    type: 'group',
    name: 'Column',
    visible: true,
    locked: false,
    layout: { type: 'stack', direction: 'vertical', gap: 8 },
    transform: {
      x: 0,
      y: 0,
      width: 300,
      height: 100,
      rotation: 0,
      opacity: 1,
      zIndex: 0,
    },
    children: [child, text('always', 0, 40, 200, 30)],
  }
  const slide: Slide = {
    ...fixtureSlide,
    root: [group],
    responsiveLayout: { type: 'grid', columns: 2, gap: 20, padding: 20 },
  }
  const tablet = find(
    resolveResponsiveSlideLayout(slide, 700).root,
    'column',
  ) as GroupNode
  assert.deepEqual(
    tablet.children.map((node) => node.id),
    ['mobile-only-hidden', 'always'],
  )
  const phone = find(
    resolveResponsiveSlideLayout(slide, 360).root,
    'column',
  ) as GroupNode
  assert.deepEqual(
    phone.children.map((node) => node.id),
    ['always'],
  )
})

test('a real text measurer sets reflowed text height', () => {
  const copy = {
    ...text('copy', 72, 60, 600, 40),
    text: 'A practical way to make everyday journeys feel easier, safer and more human.',
    runs: undefined,
    paragraphs: undefined,
    typography: { ...(textTemplate as TextNode).typography, wrap: true },
  } as SceneNode
  const slide = autoSlide([copy, text('after', 72, 200, 300, 30)])
  const estimated = find(resolveResponsiveSlideLayout(slide, 360).root, 'copy')
  const wide = find(
    resolveResponsiveSlideLayout(slide, 360, {
      measureText: (value, style) => Array.from(value).length * style.fontSize * 2,
    }).root,
    'copy',
  )
  assert.ok(wide.transform.height > estimated.transform.height)
})

test('standalone shapes shrink to a share of the width by default', () => {
  const slide = autoSlide([
    text('title', 72, 60, 480, 80),
    shape('sun', 657, 56, 218, 218),
  ])
  const sun = find(resolveResponsiveSlideLayout(slide, 360).root, 'sun')
  assert.equal(sun.transform.width, 128)
  assert.equal(sun.transform.height, 128)
  const tablet = find(resolveResponsiveSlideLayout(slide, 768).root, 'sun')
  assert.equal(tablet.transform.width, 218, 'enough room keeps the authored size')
})

test('sizing overrides the default for an element', () => {
  const keep = {
    ...text('label', 72, 60, 200, 30),
    layoutItem: { sizing: 'keep' as const },
  }
  const fill = {
    ...shape('band', 72, 200, 218, 40),
    layoutItem: { sizing: 'fill' as const },
  }
  const keepDecoration = {
    ...shape('sun', 657, 56, 218, 218),
    layoutItem: { sizing: 'keep' as const },
  }
  const layout = resolveResponsiveSlideLayout(
    autoSlide([keep, fill, keepDecoration]),
    360,
  )
  assert.equal(find(layout.root, 'label').transform.width, 200)
  assert.equal(find(layout.root, 'band').transform.width, 320)
  assert.equal(find(layout.root, 'sun').transform.width, 218)
})

test('the small-screen order lists every element, saved order first', () => {
  const slide = autoSlide([
    text('title', 72, 60, 480, 80),
    text('body', 72, 200, 480, 80),
  ])
  const reordered = {
    ...slide,
    responsiveLayout: { ...slide.responsiveLayout!, order: ['body', 'title'] },
    root: [...slide.root, text('late', 72, 120, 480, 40)],
  }
  assert.deepEqual(responsiveOrderForSlide(reordered), ['body', 'title', 'late'])
})

test('the small-screen order matches the resolver when no order is saved', () => {
  const slide = autoSlide([
    text('body', 72, 200, 480, 80),
    text('title', 72, 60, 480, 80),
  ])
  const { order: _order, ...layout } = slide.responsiveLayout!
  const unordered = { ...slide, responsiveLayout: layout }
  const resolved = resolveResponsiveSlideLayout(unordered, 360).root.map(
    (node) => node.id,
  )
  assert.deepEqual(responsiveOrderForSlide(unordered), resolved)
})

test('small-screen checks report problems a reader would notice', () => {
  const tiny = text('fine print', 72, 400, 480, 20)
  ;(tiny as TextNode).typography = { ...(tiny as TextNode).typography, fontSize: 9 }
  const wide: TableNode = {
    ...createTableData(2, 8),
    id: 'grid',
    type: 'table',
    name: 'grid',
    visible: true,
    locked: false,
    transform: {
      ...textTemplate.transform,
      x: 72,
      y: 200,
      width: 800,
      height: 120,
      rotation: 0,
    },
  }
  const kept = {
    ...shape('poster', 72, 60, 800, 400),
    layoutItem: { sizing: 'keep' as const },
  }
  const slide = autoSlide([kept, wide, tiny])
  const kinds = responsiveIssuesForWidth(slide, 360).map(
    (issue) => `${issue.kind}:${'nodeId' in issue ? issue.nodeId : ''}`,
  )
  assert.deepEqual(kinds.sort(), [
    'narrow-table:grid',
    'shrunk:poster',
    'small-text:fine print',
  ])
  assert.deepEqual(
    responsiveIssuesForWidth(slide, 1024),
    [],
    'desktop shows the authored slide',
  )
})

test('small-screen checks report a slide with nothing left to show', () => {
  const hidden = {
    ...text('only', 72, 60, 480, 80),
    layoutItem: { hiddenAt: ['mobile' as const] },
  }
  assert.deepEqual(responsiveIssuesForWidth(autoSlide([hidden]), 360), [
    { kind: 'empty' },
  ])
})

test('a group whose columns stack is not reported as shrunk', () => {
  const card = (id: string, x: number) => shape(id, x, 0, 205, 120)
  const steps = {
    ...placed(shapeTemplate, 'steps', { x: 96, y: 300, width: 764, height: 120 }),
    type: 'group',
    children: [card('a', 0), card('b', 280), card('c', 559)],
  } as unknown as SceneNode
  const slide = autoSlide([text('title', 72, 60, 480, 80), steps])
  assert.deepEqual(responsiveIssuesForWidth(slide, 360), [])
})

test('narrow tables widen columns so words are not split', () => {
  const data = createTableData(3, 3)
  data.cells = [
    ['Focus', 'First move', 'Signal'],
    ['Wayfinding', 'Add clear route signs', 'Fewer wrong turns'],
    ['Crossings', 'Test a safer crossing', 'More people cross'],
  ]
  data.columnWidths = [0.16, 0.5, 0.34]
  const plan: TableNode = {
    ...data,
    id: 'plan',
    type: 'table',
    name: 'plan',
    visible: true,
    locked: false,
    transform: {
      ...textTemplate.transform,
      x: 72,
      y: 200,
      width: 808,
      height: 120,
      rotation: 0,
    },
  }
  const charWidth = (word: string) => word.length * 7
  const layout = resolveResponsiveSlideLayout(autoSlide([plan]), 360, {
    measureText: (value) => charWidth(value),
  })
  const resolved = find(layout.root, 'plan') as TableNode
  const first = resolved.columnWidths[0]! * resolved.transform.width
  assert.ok(first >= charWidth('Wayfinding'), `first column is ${first}px`)
  assert.ok(
    Math.abs(resolved.columnWidths.reduce((sum, value) => sum + value, 0) - 1) < 1e-9,
  )
  const wide = resolveResponsiveSlideLayout(autoSlide([plan]), 768, {
    measureText: (value) => charWidth(value),
  })
  assert.deepEqual(
    (find(wide.root, 'plan') as TableNode).columnWidths,
    data.columnWidths,
    'tables with room keep their columns',
  )
})

test('a hand-made screen starts from the automatic arrangement', () => {
  const slide = autoSlide([
    text('title', 72, 60, 480, 80),
    shape('sun', 657, 56, 218, 218),
  ])
  const automatic = resolveResponsiveSlideLayout(slide, 360)
  const screen = createCustomScreen(slide, 360)!
  assert.equal(screen.width, 360)
  const custom = {
    ...slide,
    responsiveLayout: { ...slide.responsiveLayout!, screens: { mobile: screen } },
  }
  assert.deepEqual(resolveResponsiveSlideLayout(custom, 360), automatic)
  assert.equal(
    createCustomScreen(slide, 1024),
    null,
    'desktop shows the authored slide',
  )
})

test('a hand-made screen places elements where they were put', () => {
  const slide = autoSlide([
    text('title', 72, 60, 480, 80),
    shape('sun', 657, 56, 218, 218),
  ])
  const screen = createCustomScreen(slide, 360)!
  screen.frames.sun = { x: 200, y: 10, width: 100, height: 100 }
  const custom = {
    ...slide,
    responsiveLayout: { ...slide.responsiveLayout!, screens: { mobile: screen } },
  }
  const sun = find(resolveResponsiveSlideLayout(custom, 360).root, 'sun')
  assert.deepEqual(
    [sun.transform.x, sun.transform.y, sun.transform.width, sun.transform.height],
    [200, 10, 100, 100],
  )
  const wider = find(resolveResponsiveSlideLayout(custom, 432).root, 'sun')
  assert.deepEqual(
    [wider.transform.x, wider.transform.width],
    [240, 120],
    'other phone widths scale the arrangement',
  )
  const tablet = find(resolveResponsiveSlideLayout(custom, 768).root, 'sun')
  assert.notEqual(tablet.transform.x, 200, 'tablets keep their own arrangement')
})

test('elements added after a screen was arranged follow below it', () => {
  const slide = autoSlide([text('title', 72, 60, 480, 80)])
  const screen = createCustomScreen(slide, 360)!
  const custom = {
    ...slide,
    root: [...slide.root, text('late', 72, 300, 480, 40)],
    responsiveLayout: { ...slide.responsiveLayout!, screens: { mobile: screen } },
  }
  const layout = resolveResponsiveSlideLayout(custom, 360)
  const late = find(layout.root, 'late')
  assert.ok(late.transform.y >= screen.height, `late starts at ${late.transform.y}`)
  assert.ok(layout.height >= late.transform.y + late.transform.height)
})
