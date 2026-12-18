import assert from 'node:assert/strict'
import test from 'node:test'
import {
  animationPresetIds,
  createTableData,
  animationStartsFor,
  applyAnimationPreset,
  exitPresetIds,
  rendererFixture,
  type PresentationDocument,
  type ShapeNode,
} from '@kofa/engine'
import {
  FutureSchemaError,
  InvalidDocumentError,
  PRESENTATION_SCHEMA_VERSION,
  isPresentationDocument,
  RevisionConflictError,
  UnreadableDocumentError,
  createDocumentStore,
  createMemoryAdapter,
  createMigrator,
  createPresentationStore,
  decodeSnapshot,
  encodeSnapshot,
  type StorageAdapter,
  type VersionedDocument,
} from '../src/index.ts'

const fixedClock = () => new Date('2026-12-12T12:00:00.000Z')
const retitled = (title: string): PresentationDocument => ({
  ...rendererFixture,
  title,
})

test('save then load round-trips the presentation document', async () => {
  const store = createPresentationStore(createMemoryAdapter(), { now: fixedClock })
  const { revision } = await store.save(rendererFixture)
  const loaded = await store.load(rendererFixture.id)
  assert.equal(revision, 1)
  assert.deepEqual(loaded?.document, rendererFixture)
  assert.equal(loaded?.revision, 1)
  assert.equal(loaded?.savedAt, '2026-12-12T12:00:00.000Z')
  assert.equal(loaded?.recovered, false)
  assert.equal(loaded?.migrated, false)
})

test('load returns undefined for an unknown document', async () => {
  const store = createPresentationStore(createMemoryAdapter())
  assert.equal(await store.load('missing'), undefined)
})

test('each save increments the revision and keeps only the configured history', async () => {
  const adapter = createMemoryAdapter()
  const store = createPresentationStore(adapter, { keepPreviousRevisions: 1 })
  for (const title of ['a', 'b', 'c', 'd']) await store.save(retitled(title))
  const revisionKeys = [...adapter.entries.keys()].filter((key) =>
    key.includes('/rev/'),
  )
  assert.equal(revisionKeys.length, 2)
  const loaded = await store.load(rendererFixture.id)
  assert.equal(loaded?.revision, 4)
  assert.equal(loaded?.document.title, 'd')
})

test('expectedRevision rejects a save made from a stale copy', async () => {
  const store = createPresentationStore(createMemoryAdapter())
  await store.save(rendererFixture, { expectedRevision: 0 })
  await store.save(retitled('tab A'), { expectedRevision: 1 })
  await assert.rejects(
    store.save(retitled('tab B'), { expectedRevision: 1 }),
    (error: unknown) =>
      error instanceof RevisionConflictError &&
      error.expectedRevision === 1 &&
      error.actualRevision === 2,
  )
  assert.equal((await store.load(rendererFixture.id))?.document.title, 'tab A')
})

test('overlapping saves are serialized and never reuse a revision', async () => {
  const store = createPresentationStore(createMemoryAdapter())
  const results = await Promise.all(
    ['x', 'y', 'z'].map((title) => store.save(retitled(title))),
  )
  assert.deepEqual(
    results.map((result) => result.revision),
    [1, 2, 3],
  )
  assert.equal((await store.load(rendererFixture.id))?.document.title, 'z')
})

test('a corrupted newest snapshot falls back to the previous revision', async () => {
  const adapter = createMemoryAdapter()
  const store = createPresentationStore(adapter)
  await store.save(retitled('good'))
  await store.save(retitled('newest'))
  const newestKey = [...adapter.entries.keys()].find((key) =>
    key.endsWith('/rev/0000000002'),
  )!
  adapter.entries.set(newestKey, adapter.entries.get(newestKey)!.slice(0, 40))

  const loaded = await store.load(rendererFixture.id)
  assert.equal(loaded?.document.title, 'good')
  assert.equal(loaded?.revision, 1)
  assert.equal(loaded?.recovered, true)
  assert.deepEqual(loaded?.skipped, [
    { revision: 2, reason: 'envelope is not valid JSON' },
  ])
})

test('a payload edited without updating the checksum is rejected', async () => {
  const raw = encodeSnapshot(rendererFixture, 1, fixedClock())
  const envelope = JSON.parse(raw)
  envelope.payload = envelope.payload.replace('Make ideas visible', 'Tampered')
  assert.deepEqual(decodeSnapshot(JSON.stringify(envelope)), {
    ok: false,
    reason: 'checksum mismatch',
  })
})

test('a crash after writing the snapshot but before moving head still loads the new revision', async () => {
  const adapter = createMemoryAdapter()
  let failHead = false
  const flaky: StorageAdapter = {
    ...adapter,
    async set(key, value) {
      if (failHead && key.endsWith('/head')) throw new Error('power loss')
      return adapter.set(key, value)
    },
  }
  const store = createPresentationStore(flaky)
  await store.save(retitled('first'))
  failHead = true
  await assert.rejects(store.save(retitled('second')), /power loss/)
  failHead = false

  const loaded = await store.load(rendererFixture.id)
  assert.equal(
    loaded?.document.title,
    'first',
    'head still points at the committed revision',
  )
  const { revision } = await store.save(retitled('third'))
  assert.equal(revision, 3, 'the orphaned revision number is not reused')
})

test('a crash before the snapshot is written leaves the previous revision intact', async () => {
  const adapter = createMemoryAdapter()
  const store = createPresentationStore(adapter)
  await store.save(retitled('safe'))
  const broken = createPresentationStore({
    ...adapter,
    async set() {
      throw new Error('quota exceeded')
    },
  })
  await assert.rejects(broken.save(retitled('lost')), /quota exceeded/)
  assert.equal((await store.load(rendererFixture.id))?.document.title, 'safe')
})

test('load throws UnreadableDocumentError when every snapshot is damaged', async () => {
  const adapter = createMemoryAdapter()
  const store = createPresentationStore(adapter)
  await store.save(rendererFixture)
  for (const key of adapter.entries.keys()) {
    if (key.includes('/rev/')) adapter.entries.set(key, '{}')
  }
  await assert.rejects(
    store.load(rendererFixture.id),
    (error: unknown) =>
      error instanceof UnreadableDocumentError && error.skipped.length === 1,
  )
})

test('documents that fail validation are skipped', async () => {
  const adapter = createMemoryAdapter()
  const store = createPresentationStore(adapter)
  await store.save(retitled('valid'))
  const generic = createDocumentStore({ adapter, migrate: createMigrator(1, []) })
  await generic.save({ id: rendererFixture.id, schemaVersion: 1 } as VersionedDocument)
  const loaded = await store.load(rendererFixture.id)
  assert.equal(loaded?.document.title, 'valid')
  assert.deepEqual(loaded?.skipped, [
    { revision: 2, reason: 'document failed validation' },
  ])
})

test('list and remove manage stored documents, including ids with slashes', async () => {
  const store = createPresentationStore(createMemoryAdapter())
  await store.save(rendererFixture)
  await store.save({ ...rendererFixture, id: 'team/q3 plan' })
  assert.deepEqual(await store.list(), ['renderer-study', 'team/q3 plan'])
  await store.remove('team/q3 plan')
  assert.deepEqual(await store.list(), ['renderer-study'])
  assert.equal(await store.load('team/q3 plan'), undefined)
})

type V1 = { id: string; schemaVersion: 1; name: string }
type V3 = { id: string; schemaVersion: 3; title: string; tags: string[] }

const migrations = [
  {
    from: 1,
    migrate: (doc: VersionedDocument) => ({
      id: doc.id,
      schemaVersion: 2,
      title: (doc as V1).name,
    }),
  },
  {
    from: 2,
    migrate: (doc: VersionedDocument) => ({ ...doc, schemaVersion: 3, tags: [] }),
  },
]

test('older snapshots are migrated step by step on load', async () => {
  const adapter = createMemoryAdapter()
  const v1Store = createDocumentStore<V1>({ adapter, migrate: createMigrator(1, []) })
  await v1Store.save({ id: 'doc', schemaVersion: 1, name: 'Old deck' } satisfies V1)

  const v3Store = createDocumentStore<V3>({
    adapter,
    migrate: createMigrator(3, migrations, 1),
  })
  const loaded = await v3Store.load('doc')
  assert.deepEqual(loaded?.document, {
    id: 'doc',
    schemaVersion: 3,
    title: 'Old deck',
    tags: [],
  })
  assert.equal(loaded?.migrated, true)
})

test('a document from a newer app version is refused, not silently downgraded', async () => {
  const adapter = createMemoryAdapter()
  const current = PRESENTATION_SCHEMA_VERSION as number
  await createPresentationStore(adapter).save(retitled('current'))
  // Simulate a later build that saved a newer schema over it.
  await createDocumentStore({
    adapter,
    migrate: createMigrator(
      current + 1,
      [{ from: current, migrate: (d) => ({ ...d, schemaVersion: current + 1 }) }],
      current,
    ),
  }).save({
    ...rendererFixture,
    schemaVersion: current + 1,
  } as unknown as VersionedDocument)
  await assert.rejects(
    createPresentationStore(adapter).load(rendererFixture.id),
    FutureSchemaError,
  )
})

test('createMigrator rejects gaps and duplicates in the chain', () => {
  assert.throws(
    () => createMigrator(3, [migrations[0]!], 1),
    /Missing migration from schema 2/,
  )
  assert.throws(
    () => createMigrator(2, [migrations[0]!, migrations[0]!], 1),
    /Duplicate migration/,
  )
})

// ---------------------------------------------------------------------------
// Schema 2: nested groups (ADR 0008)

const withoutTimelines = (version: number) =>
  ({
    ...rendererFixture,
    schemaVersion: version,
    slides: rendererFixture.slides.map(({ timeline: _timeline, ...slide }) => slide),
  }) as unknown as VersionedDocument
const v1Deck = withoutTimelines(1)

const nestedDeck = (): PresentationDocument => {
  const [panel, orb, eyebrow, headline] = rendererFixture.slides[0]!.root
  return {
    ...rendererFixture,
    slides: [
      {
        ...rendererFixture.slides[0]!,
        root: [
          panel!,
          {
            id: 'title-group',
            type: 'group',
            name: 'Title',
            visible: true,
            locked: false,
            transform: {
              x: 110,
              y: 175,
              width: 470,
              height: 265,
              rotation: 0,
              opacity: 1,
              zIndex: 3,
            },
            children: [
              { ...eyebrow!, transform: { ...eyebrow!.transform, x: 0, y: 0 } },
              {
                id: 'inner-group',
                type: 'group',
                name: 'Inner',
                visible: true,
                locked: false,
                transform: {
                  x: 0,
                  y: 35,
                  width: 470,
                  height: 230,
                  rotation: 0,
                  opacity: 1,
                  zIndex: 1,
                },
                children: [
                  { ...headline!, transform: { ...headline!.transform, x: 0, y: 0 } },
                ],
              },
            ],
          },
          orb!,
        ],
      },
    ],
  }
}

test('a schema 1 deck saved by an older build opens at the current schema with its content unchanged', async () => {
  const adapter = createMemoryAdapter()
  await createDocumentStore({ adapter, migrate: createMigrator(1, []) }).save(v1Deck)
  const loaded = await createPresentationStore(adapter).load(rendererFixture.id)
  assert.equal(loaded?.migrated, true)
  assert.equal(loaded?.document.schemaVersion, PRESENTATION_SCHEMA_VERSION)
  const withoutTimelines = {
    ...loaded!.document,
    schemaVersion: 1,
    slides: loaded!.document.slides.map(({ timeline, ...slide }) => {
      assert.deepEqual(
        timeline,
        { tracks: [] },
        'migration 2 → 3 adds an empty timeline',
      )
      return slide
    }),
  }
  assert.deepEqual(withoutTimelines, v1Deck)
})

test('nested groups round-trip through storage', async () => {
  const store = createPresentationStore(createMemoryAdapter())
  await store.save(nestedDeck())
  const loaded = await store.load(rendererFixture.id)
  assert.deepEqual(loaded?.document, nestedDeck())
  assert.equal(loaded?.recovered, false)
})

test('the validator recurses into groups and rejects broken structure', () => {
  assert.equal(isPresentationDocument(nestedDeck()), true)

  const withGroup = (mutate: (group: Record<string, unknown>) => void) => {
    const deck = structuredClone(nestedDeck()) as unknown as {
      slides: { root: Record<string, unknown>[] }[]
    }
    mutate(deck.slides[0]!.root[1]!)
    return isPresentationDocument(deck as unknown as VersionedDocument)
  }
  assert.equal(
    withGroup((group) => (group.children = [])),
    false,
    'empty groups are not allowed',
  )
  assert.equal(
    withGroup((group) => delete group.children),
    false,
    'groups need children',
  )
  assert.equal(
    withGroup(
      (group) => ((group.children as Record<string, unknown>[])[0]!.id = 'panel'),
    ),
    false,
    'duplicate ids within a slide',
  )
  assert.equal(
    withGroup(
      (group) =>
        ((group.children as Record<string, unknown>[])[0]!.transform = { x: 0 }),
    ),
    false,
    'a nested node with a broken transform',
  )
  assert.equal(
    withGroup((group) => (group.type = 'frame')),
    false,
    'unknown node types',
  )

  let deep: Record<string, unknown> = {
    ...nestedDeck().slides[0]!.root[0]!,
    id: 'leaf',
  }
  for (let level = 0; level < 70; level += 1) {
    deep = { ...nestedDeck().slides[0]!.root[1]!, id: `g${level}`, children: [deep] }
  }
  const tooDeep = {
    ...nestedDeck(),
    slides: [{ ...nestedDeck().slides[0]!, root: [deep] }],
  }
  assert.equal(
    isPresentationDocument(tooDeep as unknown as VersionedDocument),
    false,
    'nesting depth is capped',
  )
})

test('a deck whose newest save has an invalid group falls back to the previous save', async () => {
  const adapter = createMemoryAdapter()
  const store = createPresentationStore(adapter)
  await store.save(nestedDeck())
  const broken = structuredClone(nestedDeck()) as unknown as {
    slides: { root: Record<string, unknown>[] }[]
  }
  broken.slides[0]!.root[1]!.children = []
  await createDocumentStore({ adapter, migrate: createMigrator(2, [], 2) }).save(
    broken as unknown as VersionedDocument,
  )
  const loaded = await store.load(rendererFixture.id)
  assert.equal(loaded?.revision, 1)
  assert.deepEqual(loaded?.skipped, [
    { revision: 2, reason: 'document failed validation' },
  ])
})

// ---------------------------------------------------------------------------
// Schema 3: slide animation timelines (ADR 0009)

const track = (overrides: Record<string, unknown> = {}) => ({
  id: 'fade-headline',
  targetNodeId: 'headline',
  property: 'opacity',
  durationMs: 600,
  delayMs: 0,
  easing: 'ease-out',
  trigger: { type: 'on-enter' },
  keyframes: [
    { offset: 0, value: 0 },
    { offset: 1, value: 1 },
  ],
  ...overrides,
})
const animated = (tracks: unknown[]): PresentationDocument =>
  ({
    ...rendererFixture,
    slides: [{ ...rendererFixture.slides[0]!, timeline: { tracks } }],
  }) as unknown as PresentationDocument

test('a schema 2 deck gains empty timelines when opened', async () => {
  const adapter = createMemoryAdapter()
  const v2 = createDocumentStore({ adapter, migrate: createMigrator(2, [], 2) })
  await v2.save(withoutTimelines(2))
  const loaded = await createPresentationStore(adapter).load(rendererFixture.id)
  assert.equal(loaded?.document.schemaVersion, PRESENTATION_SCHEMA_VERSION)
  assert.deepEqual(
    loaded?.document.slides.map((slide) => slide.timeline),
    [{ tracks: [] }],
  )
})

test('a deck with a valid timeline round-trips', async () => {
  const deck = animated([
    track(),
    track({
      id: 'orb-in',
      targetNodeId: 'orb',
      property: 'x',
      trigger: { type: 'on-click', sequence: 1 },
    }),
    track({
      id: 'orb-turn',
      targetNodeId: 'orb',
      property: 'rotation',
      trigger: { type: 'with-previous' },
    }),
    track({
      id: 'panel',
      targetNodeId: 'panel',
      property: 'y',
      trigger: { type: 'on-click', sequence: 2 },
    }),
  ])
  assert.equal(isPresentationDocument(deck), true)
  const store = createPresentationStore(createMemoryAdapter())
  await store.save(deck)
  assert.deepEqual((await store.load(rendererFixture.id))?.document, deck)
})

test('several tracks may animate the same property (the last sample wins)', () => {
  assert.equal(
    isPresentationDocument(animated([track(), track({ id: 'second', delayMs: 600 })])),
    true,
  )
})

test('tracks may target nodes inside groups', () => {
  const grouped = nestedDeck()
  const deck = {
    ...grouped,
    slides: [{ ...grouped.slides[0]!, timeline: { tracks: [track()] } }],
  }
  assert.equal(isPresentationDocument(deck), true, "'headline' lives in a nested group")
})

test('the validator enforces the ADR 0009 timeline rules', () => {
  const cases: [string, unknown[] | 'missing'][] = [
    ['a slide without a timeline', 'missing'],
    ['duplicate track ids', [track(), track({ property: 'x' })]],
    [
      'click sequences with a gap',
      [track({ trigger: { type: 'on-click', sequence: 2 } })],
    ],
    [
      'descending keyframes',
      [
        track({
          keyframes: [
            { offset: 1, value: 0 },
            { offset: 0.5, value: 1 },
          ],
        }),
      ],
    ],
    ['a single keyframe', [track({ keyframes: [{ offset: 0, value: 0 }] })]],
    ['an unknown easing', [track({ easing: 'bounce' })]],
    ['an unknown property', [track({ property: 'colour' })]],
    ['a zero duration', [track({ durationMs: 0 })]],
    ['an unknown trigger', [track({ trigger: { type: 'on-hover' } })]],
  ]
  for (const [name, tracks] of cases) {
    const deck = tracks === 'missing' ? withoutTimelines(3) : animated(tracks)
    assert.equal(isPresentationDocument(deck as VersionedDocument), false, name)
  }
})

test('a track whose target is missing is inert, not a reason to reject the deck', () => {
  assert.equal(
    isPresentationDocument(animated([track({ targetNodeId: 'deleted-layer' })])),
    true,
  )
})

test('a snapshot whose migration throws is skipped and an older one loads', async () => {
  const adapter = createMemoryAdapter()
  const current = PRESENTATION_SCHEMA_VERSION as number
  await createPresentationStore(adapter).save(animated([track()]))
  // A later save from a buggy build: right schema number, unmigratable shape.
  await createDocumentStore({
    adapter,
    migrate: createMigrator(current, [], current),
  }).save({
    id: rendererFixture.id,
    schemaVersion: 1,
  } as VersionedDocument)
  const brokenChain = createDocumentStore<PresentationDocument>({
    adapter,
    migrate: createMigrator(
      current,
      [
        ...[...Array(current - 1).keys()].map((index) => ({
          from: index + 1,
          migrate: () => {
            throw new Error('cannot migrate')
          },
        })),
      ],
      1,
    ),
    validate: isPresentationDocument,
  })
  const loaded = await brokenChain.load(rendererFixture.id)
  assert.equal(loaded?.revision, 1)
  assert.match(loaded!.skipped[0]!.reason, /migration failed: cannot migrate/)
})

test('the save guard refuses an invalid document and leaves earlier saves untouched', async () => {
  const adapter = createMemoryAdapter()
  const store = createPresentationStore(adapter)
  await store.save(animated([track()]))
  const before = new Map(adapter.entries)
  await assert.rejects(
    store.save(animated([track({ durationMs: 0 })])),
    (error: unknown) =>
      error instanceof InvalidDocumentError && error.documentId === rendererFixture.id,
  )
  assert.deepEqual(new Map(adapter.entries), before, 'nothing written, nothing pruned')
  const loaded = await store.load(rendererFixture.id)
  assert.equal(loaded?.revision, 1)
  assert.equal(loaded?.recovered, false)
})

// ---------------------------------------------------------------------------
// Schema 4 (ADR 0011): lists, per-slide transitions, Exit animations, scale

test('a schema 3 deck opens at the current schema with its content unchanged', async () => {
  const adapter = createMemoryAdapter()
  const v3 = { ...rendererFixture, schemaVersion: 3 } as unknown as VersionedDocument
  await createDocumentStore({ adapter, migrate: createMigrator(3, [], 3) }).save(v3)
  const loaded = await createPresentationStore(adapter).load(rendererFixture.id)
  assert.equal(loaded?.migrated, true)
  assert.equal(loaded?.document.schemaVersion, PRESENTATION_SCHEMA_VERSION)
  assert.deepEqual(loaded?.document, rendererFixture)
})

const withSchema4 = (
  slide: Record<string, unknown> = {},
  deck: Record<string, unknown> = {},
  headline: Record<string, unknown> = {},
) => {
  const [first] = rendererFixture.slides
  return {
    ...rendererFixture,
    ...deck,
    slides: [
      {
        ...first!,
        ...slide,
        root: first!.root.map((node) =>
          node.id === 'headline' ? { ...node, ...headline } : node,
        ),
      },
    ],
  } as unknown as PresentationDocument
}
const headlineText = (
  rendererFixture.slides[0]!.root.find((node) => node.id === 'headline') as {
    text: string
  }
).text

test('a deck using every schema 4 field round-trips', async () => {
  const deck = withSchema4(
    {
      transition: {
        type: 'cover',
        direction: 'up',
        durationMs: 500,
        easing: 'ease-out',
      },
      timeline: {
        tracks: [
          track({
            id: 'grow',
            property: 'scale',
            keyframes: [
              { offset: 0, value: 0.85 },
              { offset: 1, value: 1 },
            ],
          }),
          track({ id: 'out', phase: 'exit', trigger: { type: 'after-previous' } }),
        ],
      },
    },
    { defaultTransition: { type: 'fade' } },
    {
      paragraphs: [
        { start: 0, end: headlineText.length, style: { list: 'number', level: 1 } },
      ],
      transform: {
        x: 110,
        y: 210,
        width: 470,
        height: 230,
        rotation: 0,
        opacity: 1,
        zIndex: 3,
        scale: 1.1,
      },
    },
  )
  assert.equal(isPresentationDocument(deck), true)
  const store = createPresentationStore(createMemoryAdapter())
  await store.save(deck)
  assert.deepEqual((await store.load(rendererFixture.id))?.document, deck)
})

test('the validator enforces the ADR 0011 rules', () => {
  const cases: [string, PresentationDocument][] = [
    ['an unknown transition', withSchema4({ transition: { type: 'spin' } })],
    [
      'an unknown direction',
      withSchema4({ transition: { type: 'push', direction: 'sideways' } }),
    ],
    [
      'a zero transition duration',
      withSchema4({ transition: { type: 'fade', durationMs: 0 } }),
    ],
    [
      'an unknown deck default',
      withSchema4({}, { defaultTransition: { type: 'wipe' } }),
    ],
    [
      'a zero scale',
      withSchema4(
        {},
        {},
        {
          transform: {
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            rotation: 0,
            opacity: 1,
            zIndex: 0,
            scale: 0,
          },
        },
      ),
    ],
    [
      'a scale keyframe at 0',
      withSchema4({
        timeline: {
          tracks: [
            track({
              property: 'scale',
              keyframes: [
                { offset: 0, value: 0 },
                { offset: 1, value: 1 },
              ],
            }),
          ],
        },
      }),
    ],
    [
      'an unknown phase',
      withSchema4({ timeline: { tracks: [track({ phase: 'middle' })] } }),
    ],
    [
      'an exit on click',
      withSchema4({
        timeline: {
          tracks: [
            track({ phase: 'exit', trigger: { type: 'on-click', sequence: 1 } }),
          ],
        },
      }),
    ],
    [
      'an exit on entry',
      withSchema4({ timeline: { tracks: [track({ phase: 'exit' })] } }),
    ],
    [
      'an unknown list kind',
      withSchema4(
        {},
        {},
        { paragraphs: [{ start: 0, end: 1, style: { list: 'star' } }] },
      ),
    ],
    [
      'a list level above 4',
      withSchema4(
        {},
        {},
        { paragraphs: [{ start: 0, end: 1, style: { list: 'bullet', level: 5 } }] },
      ),
    ],
    [
      'a paragraph run past the text',
      withSchema4(
        {},
        {},
        {
          paragraphs: [
            { start: 0, end: headlineText.length + 1, style: { list: 'bullet' } },
          ],
        },
      ),
    ],
    [
      'a backwards paragraph run',
      withSchema4(
        {},
        {},
        { paragraphs: [{ start: 3, end: 1, style: { list: 'bullet' } }] },
      ),
    ],
  ]
  for (const [name, deck] of cases) {
    assert.equal(isPresentationDocument(deck), false, name)
  }
})

test('every animation preset, start and speed passes the save guard', () => {
  const base = { ...rendererFixture.slides[0]!, timeline: { tracks: [] } }
  const all = [
    ...animationPresetIds.map((preset) => [preset, 'enter'] as const),
    ...exitPresetIds.map((preset) => [preset, 'exit'] as const),
  ]
  for (const [preset, phase] of all)
    for (const start of animationStartsFor[phase])
      for (const speed of ['slow', 'normal', 'fast'] as const) {
        const slide = applyAnimationPreset(base, 'orb', preset, { start, speed })
        assert.equal(
          isPresentationDocument({
            ...rendererFixture,
            slides: [slide],
          } as VersionedDocument),
          true,
          `${preset} ${start} ${speed}`,
        )
      }
})

// ---------------------------------------------------------------------------
// Schema 5 (ADR 0014): images

const image = (overrides: Record<string, unknown> = {}) => ({
  id: 'photo',
  type: 'image',
  name: 'Photo',
  visible: true,
  locked: false,
  assetId: 'c'.repeat(64),
  fit: 'cover',
  alt: 'A sunrise over Accra',
  natural: { width: 2560, height: 1440 },
  transform: {
    x: 40,
    y: 40,
    width: 320,
    height: 180,
    rotation: 0,
    opacity: 1,
    zIndex: 9,
  },
  ...overrides,
})
const withImage = (node: Record<string, unknown>) =>
  ({
    ...rendererFixture,
    slides: [
      {
        ...rendererFixture.slides[0]!,
        root: [...rendererFixture.slides[0]!.root, node],
      },
    ],
  }) as unknown as PresentationDocument

test('a schema 4 deck opens at the current schema with its content unchanged', async () => {
  const adapter = createMemoryAdapter()
  const v4 = { ...rendererFixture, schemaVersion: 4 } as unknown as VersionedDocument
  await createDocumentStore({ adapter, migrate: createMigrator(4, [], 4) }).save(v4)
  const loaded = await createPresentationStore(adapter).load(rendererFixture.id)
  assert.equal(loaded?.migrated, true)
  assert.deepEqual(loaded?.document, rendererFixture)
})

test('a schema 6 deck migrates to schema 7 and new catalog geometries validate', async () => {
  const adapter = createMemoryAdapter()
  const base = rendererFixture.slides[0]!
  const shape: ShapeNode = {
    id: 'catalog-shape',
    type: 'shape',
    name: 'Process arrow',
    geometry: 'right-arrow',
    fill: '#c66a4e',
    visible: true,
    locked: false,
    transform: {
      x: 20,
      y: 20,
      width: 220,
      height: 120,
      rotation: 0,
      opacity: 1,
      zIndex: 10,
    },
  }
  const schema6 = {
    ...rendererFixture,
    schemaVersion: 6,
    slides: [{ ...base, root: [...base.root, shape] }],
  } as unknown as VersionedDocument
  await createDocumentStore({ adapter, migrate: createMigrator(6, [], 6) }).save(
    schema6,
  )
  const loaded = await createPresentationStore(adapter).load(rendererFixture.id)
  assert.equal(loaded?.migrated, true)
  assert.equal(loaded?.document.schemaVersion, PRESENTATION_SCHEMA_VERSION)
  const lastNode = loaded?.document.slides[0]?.root.at(-1)
  assert.equal(lastNode?.type, 'shape')
  if (lastNode?.type === 'shape') assert.equal(lastNode.geometry, 'right-arrow')
})

test('a deck with an image round-trips, including decorative ones and images in groups', async () => {
  const deck = withImage({
    id: 'group',
    type: 'group',
    name: 'Group',
    visible: true,
    locked: false,
    transform: {
      x: 0,
      y: 0,
      width: 400,
      height: 300,
      rotation: 0,
      opacity: 1,
      zIndex: 9,
    },
    children: [image(), image({ id: 'decor', alt: '', fit: 'contain' })],
  })
  assert.equal(isPresentationDocument(deck), true)
  const store = createPresentationStore(createMemoryAdapter())
  await store.save(deck)
  assert.deepEqual((await store.load(rendererFixture.id))?.document, deck)
})

test('the validator enforces the ADR 0014 image rules', () => {
  const cases: [string, Record<string, unknown>][] = [
    ['a malformed asset id', image({ assetId: 'photo.png' })],
    ['an upper-case asset id', image({ assetId: 'C'.repeat(64) })],
    ['an unknown fit', image({ fit: 'stretch' })],
    ['missing alt text', image({ alt: undefined })],
    ['a zero natural width', image({ natural: { width: 0, height: 10 } })],
    ['no natural size', image({ natural: undefined })],
    [
      'a crop zoomed out past the frame',
      image({ crop: { zoom: 0.5, x: 0.5, y: 0.5 } }),
    ],
    ['a crop zoomed in too far', image({ crop: { zoom: 9, x: 0.5, y: 0.5 } })],
    [
      'a crop centred outside the picture',
      image({ crop: { zoom: 2, x: 1.2, y: 0.5 } }),
    ],
  ]
  for (const [name, node] of cases) {
    assert.equal(isPresentationDocument(withImage(node)), false, name)
  }
})

test('a line accepts solid, dashed and dotted strokes, and nothing else', () => {
  const line = (style: string) => ({
    id: `line-${style}`,
    type: 'shape',
    name: 'Line',
    visible: true,
    locked: false,
    transform: {
      x: 10,
      y: 10,
      width: 200,
      height: 24,
      rotation: 0,
      opacity: 1,
      zIndex: 9,
    },
    geometry: 'line',
    fill: 'transparent',
    style: {
      stroke: { color: '#3f4350', width: 3, style },
      line: { start: 'none', end: 'arrow' },
    },
  })
  for (const style of ['solid', 'dashed', 'dotted']) {
    assert.equal(isPresentationDocument(withImage(line(style))), true, style)
  }
  assert.equal(isPresentationDocument(withImage(line('wavy'))), false, 'wavy')
})

const table = (overrides: Record<string, unknown> = {}) => ({
  id: 'table',
  type: 'table',
  name: 'Table',
  visible: true,
  locked: false,
  transform: {
    x: 40,
    y: 40,
    width: 600,
    height: 200,
    rotation: 0,
    opacity: 1,
    zIndex: 9,
  },
  ...createTableData(2, 3, { header: true }),
  ...overrides,
})

test('a deck with a table round-trips', async () => {
  const deck = withImage(
    table({
      cells: [
        ['Plan', 'Price', 'Seats'],
        ['Team', '$12', '10'],
      ],
    }),
  )
  assert.equal(isPresentationDocument(deck), true)
  assert.equal(
    isPresentationDocument(
      withImage(table({ bandFill: '#eef4ff', rowHeights: [52, 80] })),
    ),
    true,
  )
  const store = createPresentationStore(createMemoryAdapter())
  await store.save(deck)
  assert.deepEqual((await store.load(rendererFixture.id))?.document, deck)
})

test('the validator enforces the ADR 0020 table rules', () => {
  const style = createTableData(1, 1).textStyle
  const cases: [string, Record<string, unknown>][] = [
    ['no rows', table({ cells: [] })],
    [
      'a ragged row',
      table({
        cells: [
          ['a', 'b', 'c'],
          ['a', 'b'],
        ],
      }),
    ],
    [
      'a non-text cell',
      table({
        cells: [
          ['a', 'b', 3],
          ['', '', ''],
        ],
      }),
    ],
    ['too many rows', table({ cells: Array.from({ length: 21 }, () => ['', '', '']) })],
    [
      'too many columns',
      table({
        ...createTableData(1, 12),
        columnWidths: Array(13).fill(1 / 13),
        cells: [Array(13).fill('')],
      }),
    ],
    ['widths that do not sum to 1', table({ columnWidths: [0.5, 0.5, 0.5] })],
    ['a zero width', table({ columnWidths: [0, 0.5, 0.5] })],
    [
      'an over-long cell',
      table({
        cells: [
          ['x'.repeat(2001), '', ''],
          ['', '', ''],
        ],
      }),
    ],
    ['a bad colour', table({ fill: 'blue' })],
    [
      'an unknown alignment',
      table({ textStyle: { ...style, verticalAlign: 'baseline' } }),
    ],
    ['missing borders', table({ borders: undefined })],
    ['a bad alternating-row colour', table({ bandFill: 'stripes' })],
    ['row heights that do not match the rows', table({ rowHeights: [40] })],
    ['a zero row height', table({ rowHeights: [40, 0] })],
  ]
  for (const [name, node] of cases) {
    assert.equal(isPresentationDocument(withImage(node)), false, name)
  }
})

test('a schema 9 deck opens at schema 10 with its content unchanged', async () => {
  const adapter = createMemoryAdapter()
  const v9 = { ...rendererFixture, schemaVersion: 9 } as unknown as VersionedDocument
  await createDocumentStore({ adapter, migrate: createMigrator(9, [], 9) }).save(v9)
  const loaded = await createPresentationStore(adapter).load(rendererFixture.id)
  assert.equal(loaded?.migrated, true)
  assert.deepEqual(loaded?.document, rendererFixture)
})

test('a schema 10 deck opens at schema 11 with its content unchanged', async () => {
  const adapter = createMemoryAdapter()
  const v10 = { ...rendererFixture, schemaVersion: 10 } as unknown as VersionedDocument
  await createDocumentStore({ adapter, migrate: createMigrator(10, [], 10) }).save(v10)
  const loaded = await createPresentationStore(adapter).load(rendererFixture.id)
  assert.equal(loaded?.migrated, true)
  assert.deepEqual(loaded?.document, rendererFixture)
})

test('a schema 11 deck opens at schema 12 with its Smart move transitions kept manual', async () => {
  const adapter = createMemoryAdapter()
  const [first, ...rest] = rendererFixture.slides
  const v11 = {
    ...rendererFixture,
    schemaVersion: 11,
    defaultTransition: { type: 'smart-move', durationMs: 700 },
    slides: [
      { ...first!, transition: { type: 'smart-move', durationMs: 500 } },
      ...rest.map((slide) => ({
        ...slide,
        transition: { type: 'push', direction: 'left' },
      })),
    ],
  } as unknown as VersionedDocument
  await createDocumentStore({ adapter, migrate: createMigrator(11, [], 11) }).save(v11)
  const loaded = await createPresentationStore(adapter).load(rendererFixture.id)
  assert.equal(loaded?.migrated, true)
  assert.deepEqual(loaded?.document.defaultTransition, {
    type: 'smart-move',
    durationMs: 700,
    match: 'manual',
  })
  assert.equal(loaded?.document.slides[0]?.transition?.match, 'manual')
  for (const slide of loaded?.document.slides.slice(1) ?? []) {
    assert.equal(slide.transition?.match, undefined)
  }
})

test('the validator accepts auto and manual matching, and nothing else', () => {
  const withMatch = (match: unknown) =>
    ({
      ...rendererFixture,
      defaultTransition: { type: 'smart-move', match },
    }) as unknown as PresentationDocument
  assert.equal(isPresentationDocument(withMatch('auto')), true)
  assert.equal(isPresentationDocument(withMatch('manual')), true)
  assert.equal(isPresentationDocument(withMatch('magic')), false)
})

test('a cropped image round-trips, and a schema 12 deck opens at schema 13 unchanged', async () => {
  const deck = withImage(image({ crop: { zoom: 2.5, x: 0.3, y: 0.7 } }))
  assert.equal(isPresentationDocument(deck), true)
  const store = createPresentationStore(createMemoryAdapter())
  await store.save(deck)
  assert.deepEqual((await store.load(rendererFixture.id))?.document, deck)

  const adapter = createMemoryAdapter()
  const v12 = { ...rendererFixture, schemaVersion: 12 } as unknown as VersionedDocument
  await createDocumentStore({ adapter, migrate: createMigrator(12, [], 12) }).save(v12)
  const loaded = await createPresentationStore(adapter).load(rendererFixture.id)
  assert.equal(loaded?.migrated, true)
  assert.deepEqual(loaded?.document, rendererFixture)
})

test('the validator accepts small-screen sizing and rejects unknown values', () => {
  const withSizing = (sizing: unknown) => {
    const deck = structuredClone(rendererFixture)
    deck.slides[0]!.root[0]!.layoutItem = { sizing } as never
    return deck
  }
  assert.equal(isPresentationDocument(withSizing('fill')), true)
  assert.equal(isPresentationDocument(withSizing('keep')), true)
  assert.equal(isPresentationDocument(withSizing('stretch')), false)
})

test('the validator checks hand-made screen arrangements', () => {
  const withScreens = (screens: unknown) => {
    const deck = structuredClone(rendererFixture)
    deck.slides[0]!.responsiveLayout = { type: 'stack', gap: 20, screens } as never
    return deck
  }
  const frame = { x: 0, y: 0, width: 100, height: 40 }
  assert.equal(
    isPresentationDocument(
      withScreens({ mobile: { width: 360, height: 600, frames: { a: frame } } }),
    ),
    true,
  )
  assert.equal(
    isPresentationDocument(
      withScreens({ desktop: { width: 360, height: 600, frames: {} } }),
    ),
    false,
  )
  assert.equal(
    isPresentationDocument(
      withScreens({ mobile: { width: 0, height: 600, frames: {} } }),
    ),
    false,
  )
  assert.equal(
    isPresentationDocument(
      withScreens({
        mobile: { width: 360, height: 600, frames: { a: { x: 'left' } } },
      }),
    ),
    false,
  )
})
