import assert from 'node:assert/strict'
import test from 'node:test'
import type { ImageNode, SceneNode, ShapeNode, Slide, TextNode } from '../src/index.ts'
import { rendererFixture } from '../src/index.ts'
import { planContinuity } from '../src/continuity.ts'
import { resolveSlideTransition } from '../src/slide-transitions.ts'

const base = rendererFixture.slides[0]!
const byName = (name: string) =>
  base.root.find((node) => node.name.toLowerCase().includes(name))!
const headline = byName('headline') as TextNode
const circle = byName('circle') as ShapeNode

const slide = (id: string, root: SceneNode[]): Slide => ({
  id,
  title: id,
  root,
  background: base.background,
  timeline: { tracks: [] },
})

const moved = <T extends SceneNode>(
  node: T,
  id: string,
  x: number,
  extra: Partial<T> = {},
): T => ({
  ...node,
  ...extra,
  id,
  transform: { ...node.transform, x },
})

const image = (id: string, assetId: string, x: number): ImageNode => ({
  id,
  type: 'image',
  name: 'Photo',
  visible: true,
  locked: false,
  assetId: assetId.repeat(64).slice(0, 64),
  fit: 'cover',
  alt: 'A photo',
  natural: { width: 800, height: 600 },
  transform: { x, y: 100, width: 200, height: 150, rotation: 0, opacity: 1, zIndex: 3 },
})

const pairs = (from: Slide, to: Slide, match: 'auto' | 'manual') =>
  planContinuity(from, to, { match }).matched.map((pair) => [
    pair.from.id,
    pair.to.id,
    pair.reason,
  ])

test('manual matching pairs explicit links only, as before', () => {
  const from = slide('a', [headline])
  const to = slide('b', [moved(headline, 'h2', 400)])
  assert.deepEqual(pairs(from, to, 'manual'), [])
})

test('auto matching pairs the same text, the same picture, and unique names', () => {
  const from = slide('a', [
    headline,
    image('p1', 'a', 100),
    moved(circle, 'c1', 600, { name: 'Logo' }),
  ])
  const to = slide('b', [
    moved(headline, 'h2', 400),
    image('p2', 'a', 500),
    moved(circle, 'c2', 50, { name: 'Logo', fill: '#000000' }),
  ])
  assert.deepEqual(pairs(from, to, 'auto'), [
    [headline.id, 'h2', 'same-text'],
    ['p1', 'p2', 'same-picture'],
    ['c1', 'c2', 'same-name'],
  ])
})

test('text matches ignore case and spacing, but different text does not match by content', () => {
  const from = slide('a', [
    { ...headline, name: 'Title A', text: 'Make  ideas\nvisible.' },
  ])
  const sameish = slide('b', [
    { ...headline, id: 'x', name: 'Title B', text: 'make ideas visible.' },
  ])
  const different = slide('c', [
    { ...headline, id: 'y', name: 'Title C', text: 'Something else' },
  ])
  assert.equal(pairs(from, sameish, 'auto')[0]?.[2], 'same-text')
  assert.deepEqual(pairs(from, different, 'auto'), [])
})

test('explicit links win over automatic pairs', () => {
  const linkedFrom = { ...headline, continuityId: 'link' }
  const other = moved(headline, 'other', 700)
  const linkedTo = {
    ...moved(headline, 'linked', 10, { text: 'Different words' }),
    continuityId: 'link',
  }
  const from = slide('a', [linkedFrom])
  const to = slide('b', [other, linkedTo])
  assert.deepEqual(pairs(from, to, 'auto'), [[headline.id, 'linked', 'linked']])
})

test('a repeated name does not match by name, and each layer pairs once, nearest first', () => {
  const a = moved(circle, 'a', 100, { name: 'Dot' })
  const b = moved(circle, 'b', 600, { name: 'Dot' })
  const near = moved(circle, 'near', 120, { name: 'Dot' })
  const far = moved(circle, 'far', 900, { name: 'Dot' })
  // Same geometry and fill: shapes still pair, nearest first.
  assert.deepEqual(pairs(slide('x', [a, b]), slide('y', [far, near]), 'auto'), [
    ['a', 'near', 'same-shape'],
    ['b', 'far', 'same-shape'],
  ])
})

test('layers of different kinds never pair', () => {
  const from = slide('a', [{ ...headline, name: 'Thing' }])
  const to = slide('b', [moved(circle, 'c', 0, { name: 'Thing' })])
  assert.deepEqual(pairs(from, to, 'auto'), [])
})

test('the automatic Smart move between linked slides matches automatically', () => {
  const linked = { ...headline, continuityId: 'link' }
  const transition = resolveSlideTransition(
    slide('a', [linked]),
    slide('b', [linked]),
    null,
  )
  assert.equal(transition.type, 'smart-move')
  assert.notEqual(transition.match, 'manual')
})
