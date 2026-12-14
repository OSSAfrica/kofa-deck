import assert from 'node:assert/strict'
import test from 'node:test'
import type { TextStyle } from '../src/index.ts'
import {
  applyParagraphStyle,
  applyRunStyle,
  indentParagraphs,
  insertParagraphBreak,
  listMarkers,
  normalizeParagraphs,
  paragraphStyles,
  spliceParagraphs,
  type ParagraphRun,
  cssFont,
  layoutRichText,
  normalizeRuns,
  rangeStyleValue,
  richTextSegments,
  spliceRichText,
  type ResolvedTextStyle,
  type TextRun,
} from '../src/rich-text.ts'
import { layoutText } from '../src/text-layout.ts'

const base: TextStyle = {
  fontFamily: 'Georgia, serif',
  fontSize: 20,
  fontWeight: 400,
  lineHeight: 1.2,
  letterSpacing: 0,
  textAlign: 'left',
  wrap: true,
}
const ink = '#282925'

/** Deterministic fake: every character is fontSize * 0.5 wide, bold 0.6. */
const measure = (text: string, style: ResolvedTextStyle) =>
  Array.from(text).length * style.fontSize * (style.fontWeight >= 600 ? 0.6 : 0.5)
const plainMeasure = (style: TextStyle) => (text: string) =>
  Array.from(text).length * style.fontSize * 0.5

const bold = (start: number, end: number): TextRun => ({
  start,
  end,
  style: { fontWeight: 700 },
})

// ---------------------------------------------------------------------------
// Runs

test('normalizeRuns clamps, sorts, drops empties and merges equal neighbours', () => {
  const text = 'Hello world'
  assert.deepEqual(
    normalizeRuns(text, [
      bold(6, 99),
      bold(0, 3),
      bold(3, 5),
      { start: 4, end: 4, style: { fontWeight: 700 } },
      { start: 1, end: 2, style: {} },
    ]),
    [bold(0, 5), bold(6, 11)],
  )
})

test('overlapping runs merge keys, with later runs winning', () => {
  const runs = normalizeRuns('abcdef', [
    { start: 0, end: 4, style: { fontWeight: 700, fill: '#f00' } },
    { start: 2, end: 6, style: { fill: '#00f' } },
  ])
  assert.deepEqual(runs, [
    { start: 0, end: 2, style: { fontWeight: 700, fill: '#f00' } },
    { start: 2, end: 4, style: { fontWeight: 700, fill: '#00f' } },
    { start: 4, end: 6, style: { fill: '#00f' } },
  ])
})

test('applyRunStyle sets and clears keys only inside the range', () => {
  const text = 'Make ideas visible.'
  const italic = applyRunStyle(text, [bold(0, 10)], 5, 18, { fontStyle: 'italic' })
  assert.deepEqual(italic, [
    { start: 0, end: 5, style: { fontWeight: 700 } },
    { start: 5, end: 10, style: { fontWeight: 700, fontStyle: 'italic' } },
    { start: 10, end: 18, style: { fontStyle: 'italic' } },
  ])
  const unbolded = applyRunStyle(text, italic, 0, 19, { fontWeight: null })
  assert.deepEqual(unbolded, [{ start: 5, end: 18, style: { fontStyle: 'italic' } }])
  assert.deepEqual(
    applyRunStyle(text, unbolded, 3, 3, { fontWeight: 700 }),
    unbolded,
    'empty range is a no-op',
  )
})

test('typing continues the style of the previous character', () => {
  const after = spliceRichText('Make ideas', [bold(5, 10)], 10, 0, ' now')
  assert.equal(after.text, 'Make ideas now')
  assert.deepEqual(after.runs, [bold(5, 14)])

  const before = spliceRichText('Make ideas', [bold(5, 10)], 5, 0, 'big ')
  assert.deepEqual(
    before.runs,
    [bold(9, 14)],
    'inserting at a run start uses the plain character before it',
  )

  const atStart = spliceRichText('ideas', [bold(0, 5)], 0, 0, 'Big ')
  assert.deepEqual(
    atStart.runs,
    [bold(0, 9)],
    'at index 0, typing takes the first character’s style',
  )
})

test('deleting keeps runs on the characters that remain', () => {
  const deleted = spliceRichText(
    'Make ideas visible.',
    [bold(5, 10), { start: 11, end: 18, style: { fontStyle: 'italic' } }],
    3,
    10,
  )
  assert.equal(deleted.text, 'Maksible.')
  assert.deepEqual(deleted.runs, [{ start: 3, end: 8, style: { fontStyle: 'italic' } }])
  assert.deepEqual(spliceRichText('abc', [bold(0, 3)], 0, 3).runs, [])
})

test('replacing a selection and typing with a pending style', () => {
  const replaced = spliceRichText('Make ideas', [bold(0, 4)], 5, 5, 'plans', {
    fontStyle: 'italic',
    fontWeight: null,
  })
  assert.equal(replaced.text, 'Make plans')
  assert.deepEqual(replaced.runs, [
    bold(0, 4),
    { start: 5, end: 10, style: { fontStyle: 'italic' } },
  ])
})

test('rangeStyleValue reports uniform values, mixed values and the typing style', () => {
  const text = 'Make ideas'
  const runs = [bold(5, 10)]
  assert.equal(rangeStyleValue(text, runs, base, ink, 5, 10, 'fontWeight'), 700)
  assert.equal(rangeStyleValue(text, runs, base, ink, 0, 10, 'fontWeight'), 'mixed')
  assert.equal(rangeStyleValue(text, runs, base, ink, 0, 4, 'fontWeight'), 400)
  assert.equal(
    rangeStyleValue(text, runs, base, ink, 10, 10, 'fontWeight'),
    700,
    'caret after bold text',
  )
  assert.equal(rangeStyleValue(text, runs, base, ink, 0, 10, 'fill'), ink)
})

test('richTextSegments covers every character with resolved styles', () => {
  const segments = richTextSegments('Make ideas visible', [bold(5, 10)], base, ink)
  assert.deepEqual(
    segments.map((segment) => [segment.text, segment.style.fontWeight]),
    [
      ['Make ', 400],
      ['ideas', 700],
      [' visible', 400],
    ],
  )
  assert.equal(
    cssFont({ ...segments[1]!.style, fontStyle: 'italic' }),
    'italic 700 20px Georgia, serif',
  )
})

// ---------------------------------------------------------------------------
// Layout

test('without runs, lines and metrics match layoutText exactly', () => {
  const cases: [string, Partial<TextStyle>, number][] = [
    ['Make ideas visible.', {}, 120],
    ['Make ideas visible.', { wrap: false }, 120],
    ['A  doubled   space\n\nand paragraphs\r\nwith CRLF', {}, 140],
    ['Supercalifragilistic word', {}, 90],
    ['   leading and trailing   ', {}, 200],
    ['emoji 🎉🎉🎉🎉🎉 break', { letterSpacing: 2 }, 60],
    ['', {}, 100],
  ]
  for (const [text, overrides, width] of cases) {
    const style = { ...base, ...overrides }
    const plain = layoutText(text, width, 400, style, plainMeasure(style))
    const rich = layoutRichText(text, [], { width, height: 400 }, style, ink, measure)
    assert.deepEqual(
      rich.lines.map((line) => line.text),
      plain.lines,
      JSON.stringify(text),
    )
    assert.equal(rich.lines[0]!.lineHeight, plain.lineHeight)
    assert.equal(rich.lines[0]!.baseline, plain.baselineOffset)
    assert.equal(rich.contentHeight, plain.contentHeight)
    assert.equal(rich.overflowsWidth, plain.overflowsWidth, JSON.stringify(text))
    assert.equal(rich.overflowsHeight, plain.overflowsHeight)
  }
})

test('bold text is measured with its own width, so lines wrap earlier', () => {
  const text = 'aaaa bbbb cccc'
  const plain = layoutRichText(
    text,
    [],
    { width: 140, height: 400 },
    base,
    ink,
    measure,
  )
  const boldLayout = layoutRichText(
    text,
    [bold(0, 14)],
    { width: 140, height: 400 },
    base,
    ink,
    measure,
  )
  assert.deepEqual(
    plain.lines.map((line) => line.text),
    ['aaaa bbbb cccc'],
  )
  assert.deepEqual(
    boldLayout.lines.map((line) => line.text),
    ['aaaa bbbb', 'cccc'],
  )
})

test('segments are positioned left to right and respect alignment', () => {
  const layout = layoutRichText(
    'Make ideas',
    [bold(5, 10)],
    { width: 300, height: 100 },
    base,
    ink,
    measure,
  )
  const [plainPart, boldPart] = layout.lines[0]!.segments
  assert.deepEqual([plainPart!.text, plainPart!.x, plainPart!.width], ['Make ', 0, 50])
  assert.deepEqual([boldPart!.text, boldPart!.x, boldPart!.width], ['ideas', 50, 60])
  assert.equal(layout.lines[0]!.width, 110)

  const centered = layoutRichText(
    'Make ideas',
    [bold(5, 10)],
    { width: 300, height: 100 },
    { ...base, textAlign: 'center' },
    ink,
    measure,
  )
  assert.equal(centered.lines[0]!.x, 95)
  assert.equal(centered.lines[0]!.segments[0]!.x, 95)
  const right = layoutRichText(
    'Make ideas',
    [],
    { width: 300, height: 100 },
    { ...base, textAlign: 'right' },
    ink,
    measure,
  )
  assert.equal(right.lines[0]!.x + right.lines[0]!.width, 300)
})

test('a line is as tall as its largest run and baselines stay aligned', () => {
  const runs: TextRun[] = [{ start: 0, end: 3, style: { fontSize: 40 } }]
  const layout = layoutRichText(
    'Big small\nnext',
    runs,
    { width: 1000, height: 400 },
    base,
    ink,
    measure,
  )
  const [first, second] = layout.lines
  assert.equal(first!.lineHeight, 48)
  assert.equal(second!.lineHeight, 24)
  assert.equal(second!.top, 48)
  assert.equal(first!.baseline, 32 + (48 - 32 - 8) / 2)
  assert.equal(layout.contentHeight, 72)
})

test('a space between words takes the style of the character before it', () => {
  const layout = layoutRichText(
    'ab cd',
    [{ start: 0, end: 3, style: { fill: '#f00' } }],
    { width: 1000, height: 100 },
    base,
    ink,
    measure,
  )
  assert.deepEqual(
    layout.lines[0]!.segments.map((segment) => [segment.text, segment.style.fill]),
    [
      ['ab ', '#f00'],
      ['cd', ink],
    ],
  )
})

// ---------------------------------------------------------------------------
// Fonts

test('the registry is well formed and covers the fixture fonts', async () => {
  const { fontRegistry, findFont, primaryFamily, nearestWeight, fontsUsedIn } =
    await import('../src/fonts.ts')
  const { rendererFixture } = await import('../src/index.ts')
  assert.equal(
    new Set(fontRegistry.map((font) => font.id)).size,
    fontRegistry.length,
    'unique ids',
  )
  for (const font of fontRegistry) {
    assert.match(
      font.stack,
      /(serif|sans-serif|monospace)$/,
      `${font.id} ends in a generic family`,
    )
    assert.ok(
      font.weights.length > 0 &&
        font.weights.every((weight, i, all) => i === 0 || weight > all[i - 1]!),
    )
  }
  assert.equal(findFont('Georgia, serif')?.id, 'georgia')
  assert.equal(
    findFont('  "Georgia" ,SERIF ')?.id,
    'georgia',
    'ignores quotes, spacing and case',
  )
  assert.equal(findFont('Comic Sans MS'), undefined)
  assert.equal(primaryFamily("'Iowan Old Style', serif"), 'Iowan Old Style')
  assert.equal(nearestWeight(findFont('Georgia, serif')!, 600), 700)

  for (const usage of fontsUsedIn(rendererFixture)) {
    assert.ok(
      findFont(usage.fontFamily),
      `fixture font ${usage.fontFamily} is in the registry`,
    )
  }
})

test('fontsUsedIn lists base and run fonts once each', async () => {
  const { fontsUsedIn } = await import('../src/fonts.ts')
  const node = {
    id: 't',
    type: 'text' as const,
    name: 'T',
    visible: true,
    locked: false,
    transform: {
      x: 0,
      y: 0,
      width: 100,
      height: 20,
      rotation: 0,
      opacity: 1,
      zIndex: 0,
    },
    text: 'Make ideas visible',
    fill: ink,
    typography: base,
    runs: [
      bold(5, 10),
      { start: 11, end: 18, style: { fontStyle: 'italic' as const } },
    ],
  }
  const usages = fontsUsedIn({
    slides: [
      {
        id: 's',
        title: 's',
        background: '#fff',
        root: [node, { ...node, id: 'u' }],
        timeline: { tracks: [] },
      },
    ],
  })
  assert.deepEqual(
    usages.map((usage) => `${usage.fontStyle} ${usage.fontWeight}`),
    ['normal 400', 'normal 700', 'italic 400'],
  )
})

test('fontsUsedIn finds text inside nested groups', async () => {
  const { fontsUsedIn } = await import('../src/fonts.ts')
  const text = {
    id: 't',
    type: 'text' as const,
    name: 'T',
    visible: true,
    locked: false,
    transform: {
      x: 0,
      y: 0,
      width: 100,
      height: 20,
      rotation: 0,
      opacity: 1,
      zIndex: 0,
    },
    text: 'Deep',
    fill: ink,
    typography: { ...base, fontFamily: 'monospace', fontWeight: 700 },
  }
  const wrap = (id: string, child: object) => ({
    ...text,
    id,
    type: 'group' as const,
    children: [child],
  })
  const usages = fontsUsedIn({
    slides: [
      {
        id: 's',
        title: 's',
        background: '#fff',
        root: [wrap('g1', wrap('g2', text))] as never,
      },
    ],
  })
  assert.deepEqual(usages, [
    { fontFamily: 'monospace', fontWeight: 700, fontStyle: 'normal' },
  ])
})

test('the bundled core fonts are open-licence, with fallbacks and real weights', async () => {
  const { fontRegistry, findFont, nearestWeight, primaryFamily } =
    await import('../src/fonts.ts')
  const core = fontRegistry.filter((font) => font.source === 'bundled')
  assert.deepEqual(
    core.map((font) => primaryFamily(font.stack)),
    [
      'Fraunces Variable',
      'Source Serif 4 Variable',
      'Instrument Sans Variable',
      'Bricolage Grotesque Variable',
      'Plus Jakarta Sans Variable',
      'IBM Plex Mono',
    ],
  )
  for (const font of core) {
    assert.equal(font.license, 'OFL-1.1', `${font.id} is open-licence`)
    assert.ok(
      font.stack.split(',').length >= 3,
      `${font.id} has system fallbacks before the generic family`,
    )
  }
  assert.equal(findFont("'Fraunces Variable', Georgia, serif")?.id, 'fraunces')
  assert.equal(
    nearestWeight(
      findFont("'IBM Plex Mono', ui-monospace, Menlo, Consolas, monospace")!,
      600,
    ),
    700,
    'Plex Mono ships 400 and 700 only',
  )
  assert.equal(
    findFont("'Bricolage Grotesque Variable', Avenir, 'Segoe UI', sans-serif")?.italic,
    false,
  )
})

test('catalogue fonts are open-licence and marked for download on first use', async () => {
  const { fontRegistry } = await import('../src/fonts.ts')
  const catalogue = fontRegistry.filter((font) => font.source === 'catalogue')
  assert.deepEqual(
    catalogue.map((font) => font.id),
    ['figtree', 'manrope'],
  )
  assert.ok(catalogue.every((font) => font.license === 'OFL-1.1'))
})

// ---------------------------------------------------------------------------
// Lists (ADR 0011)

const bullets = (start: number, end: number, level = 0): ParagraphRun => ({
  start,
  end,
  style: level ? { list: 'bullet', level } : { list: 'bullet' },
})

test('paragraph runs snap to whole paragraphs and merge equal neighbours', () => {
  const text = 'one\ntwo\nthree'
  // Covers "one" and "two" whole; only part of "three", so it stays plain.
  assert.deepEqual(
    normalizeParagraphs(text, [bullets(0, 3), bullets(4, 7), bullets(8, 10)]),
    [bullets(0, 7)],
  )
  assert.deepEqual(normalizeParagraphs(text, [{ start: 0, end: 13, style: {} }]), [])
  assert.deepEqual(
    normalizeParagraphs(text, [
      { start: 0, end: 13, style: { list: 'number', level: 9 } },
    ]),
    [{ start: 0, end: 13, style: { list: 'number', level: 4 } }],
  )
})

test('applyParagraphStyle touches every paragraph in the range, and the caret paragraph', () => {
  const text = 'one\ntwo\nthree'
  assert.deepEqual(applyParagraphStyle(text, [], 5, 5, { list: 'bullet' }), [
    bullets(4, 7),
  ])
  const all = applyParagraphStyle(text, [], 1, 9, { list: 'number' })
  assert.deepEqual(paragraphStyles(text, all), [
    { list: 'number' },
    { list: 'number' },
    { list: 'number' },
  ])
  assert.deepEqual(applyParagraphStyle(text, all, 0, 13, { list: null }), [])
})

test('numbering is derived: levels nest and restart, plain paragraphs end the list', () => {
  const text = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].join('\n')
  const runs = normalizeParagraphs(text, [
    { start: 0, end: 3, style: { list: 'number' } }, // a, b
    { start: 4, end: 7, style: { list: 'number', level: 1 } }, // c, d
    { start: 8, end: 9, style: { list: 'number' } }, // e
    { start: 12, end: 13, style: { list: 'number' } }, // g (after plain f)
  ])
  assert.deepEqual(
    listMarkers(text, runs).map((marker) => marker?.label ?? null),
    ['1.', '2.', 'a.', 'b.', '3.', null, '1.'],
  )
  const deep = 'x\ny\nz'
  assert.deepEqual(
    listMarkers(deep, [
      { start: 0, end: 1, style: { list: 'bullet' } },
      { start: 2, end: 3, style: { list: 'bullet', level: 1 } },
      { start: 4, end: 5, style: { list: 'number', level: 2 } },
    ]).map((marker) => marker?.label),
    ['•', '–', 'i.'],
  )
})

test('Enter continues a list; Enter on an empty item outdents, then ends the list', () => {
  const text = 'one'
  const paragraphs = [bullets(0, 3)]
  const split = insertParagraphBreak(text, [], paragraphs, 3)
  assert.equal(split.text, 'one\n')
  assert.equal(split.handled, false)
  assert.deepEqual(paragraphStyles(split.text, split.paragraphs), [
    { list: 'bullet' },
    { list: 'bullet' },
  ])
  const ended = insertParagraphBreak(split.text, split.runs, split.paragraphs, 4)
  assert.equal(ended.handled, true)
  assert.equal(ended.text, 'one\n')
  assert.deepEqual(paragraphStyles(ended.text, ended.paragraphs), [
    { list: 'bullet' },
    {},
  ])

  const nested = insertParagraphBreak('one\n', [], [bullets(0, 3), bullets(4, 4, 2)], 4)
  assert.deepEqual(paragraphStyles('one\n', nested.paragraphs)[1], {
    list: 'bullet',
    level: 1,
  })
})

test('Tab and Shift+Tab change list levels within 0 to 4 and skip plain paragraphs', () => {
  const text = 'one\ntwo'
  const runs = [bullets(0, 3)]
  const deeper = indentParagraphs(text, runs, 0, 7, 1)
  assert.deepEqual(paragraphStyles(text, deeper), [{ list: 'bullet', level: 1 }, {}])
  assert.deepEqual(indentParagraphs(text, runs, 0, 0, -1), runs)
  let max = runs
  for (let index = 0; index < 8; index += 1) max = indentParagraphs(text, max, 0, 0, 1)
  assert.deepEqual(paragraphStyles(text, max)[0], { list: 'bullet', level: 4 })
})

test('text edits keep paragraph styles; deleting a break keeps the first style', () => {
  const text = 'one\ntwo\nthree'
  const runs = [
    bullets(0, 3),
    { start: 4, end: 7, style: { list: 'number' } } as ParagraphRun,
  ]
  // Typing inside "two" keeps both lists in place.
  const typed = spliceParagraphs(text, runs, 5, 0, 'XX')
  assert.deepEqual(paragraphStyles('one\ntXXwo\nthree', typed), [
    { list: 'bullet' },
    { list: 'number' },
    {},
  ])
  // Deleting the break between "one" and "two" merges into the bullet.
  const merged = spliceParagraphs(text, runs, 3, 1)
  assert.deepEqual(paragraphStyles('onetwo\nthree', merged), [{ list: 'bullet' }, {}])
  // Pasting two lines into a bullet makes two more bullets.
  const pasted = spliceParagraphs(text, runs, 3, 0, '\nA\nB')
  assert.deepEqual(paragraphStyles('one\nA\nB\ntwo\nthree', pasted), [
    { list: 'bullet' },
    { list: 'bullet' },
    { list: 'bullet' },
    { list: 'number' },
    {},
  ])
})

test('list layout indents by level, hangs wrapped lines and places the marker', () => {
  const box = { width: 200, height: 400 }
  // 20px text: indent is 30px per level; characters are 10px wide.
  const text = 'aaaa bbbb cccc dddd eeee\nplain'
  const layout = layoutRichText(text, [], box, base, ink, measure, undefined, {
    paragraphs: [{ start: 0, end: 24, style: { list: 'bullet', level: 1 } }],
  })
  const [first, second] = layout.lines
  assert.equal(first!.x, 60)
  assert.deepEqual(
    { text: first!.marker!.text, x: first!.marker!.x, width: first!.marker!.width },
    { text: '–', x: 30, width: 10 },
  )
  // 140px left for text: "aaaa bbbb cccc" (140) fits, the rest wraps under the text.
  assert.equal(first!.text, 'aaaa bbbb cccc')
  assert.equal(second!.x, 60)
  assert.equal(second!.marker, undefined)
  const plain = layout.lines.at(-1)!
  assert.equal(plain.x, 0)
  assert.equal(plain.marker, undefined)
  assert.equal(layout.overflowsWidth, false)
})

test('an empty list item still shows its marker, and no paragraph styles means no change', () => {
  const box = { width: 200, height: 400 }
  const empty = layoutRichText('', [], box, base, ink, measure, undefined, {
    paragraphs: [{ start: 0, end: 0, style: { list: 'number' } }],
  })
  assert.equal(empty.lines[0]!.marker?.text, '1.')
  const text = 'hello world\nagain'
  assert.deepEqual(
    layoutRichText(text, [], box, base, ink, measure),
    layoutRichText(text, [], box, base, ink, measure, undefined, { paragraphs: [] }),
  )
})
