import type { PresentationDocument } from '@kofa/engine'
import type { StorageAdapter } from './adapter.ts'
import type { VersionedDocument } from './envelope.ts'
import { createMigrator, type Migration } from './migrations.ts'
import { createDocumentStore, type DocumentStoreOptions } from './store.ts'

/** Must match `PresentationDocument['schemaVersion']` in @kofa/engine. */
export const PRESENTATION_SCHEMA_VERSION: PresentationDocument['schemaVersion'] = 2

/** The oldest stored schema this build can still open. */
export const OLDEST_PRESENTATION_SCHEMA_VERSION = 1

/**
 * Upgrade steps for presentation documents, one schema version each. When the
 * engine bumps `schemaVersion`, add `{ from: N, migrate }` here with a fixture test.
 */
export const presentationMigrations: readonly Migration[] = [
  {
    // 1 → 2: nested groups (ADR 0008). Version 1 has no groups, so the content
    // is unchanged; the bump makes older builds refuse decks that contain groups.
    from: 1,
    migrate: (document) => ({ ...document, schemaVersion: 2 }),
  },
]

/** Deep enough for any real deck; stops hostile or corrupt input from exhausting the stack. */
const MAX_GROUP_DEPTH = 64

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const TRANSFORM_KEYS = [
  'x',
  'y',
  'width',
  'height',
  'rotation',
  'opacity',
  'zIndex',
] as const

function isTransform(value: unknown): boolean {
  return isObject(value) && TRANSFORM_KEYS.every((key) => Number.isFinite(value[key]))
}

/**
 * Checks one node and, for groups, its children: every node has an id, a
 * known type and a finite transform; ids are unique within the slide; groups
 * have at least one child (ADR 0008 disallows empty groups) and nest at most
 * MAX_GROUP_DEPTH levels.
 */
function isValidNode(value: unknown, ids: Set<string>, depth: number): boolean {
  if (!isObject(value) || typeof value.id !== 'string' || ids.has(value.id))
    return false
  ids.add(value.id)
  if (!isTransform(value.transform)) return false
  switch (value.type) {
    case 'text':
      return typeof value.text === 'string' && isObject(value.typography)
    case 'shape':
      return typeof value.fill === 'string'
    case 'group':
      return (
        depth < MAX_GROUP_DEPTH &&
        Array.isArray(value.children) &&
        value.children.length > 0 &&
        value.children.every((child) => isValidNode(child, ids, depth + 1))
      )
    default:
      return false
  }
}

/** Structural check for the fields persistence and rendering depend on; not a full schema validator. */
export function isPresentationDocument(
  value: VersionedDocument,
): value is PresentationDocument {
  const document = value as Partial<PresentationDocument>
  return (
    document.schemaVersion === PRESENTATION_SCHEMA_VERSION &&
    typeof document.title === 'string' &&
    isObject(document.format) &&
    Array.isArray(document.slides) &&
    document.slides.every((slide) => {
      if (
        !isObject(slide) ||
        typeof slide.id !== 'string' ||
        !Array.isArray(slide.root)
      )
        return false
      const ids = new Set<string>()
      return slide.root.every((node) => isValidNode(node, ids, 0))
    })
  )
}

export function createPresentationStore(
  adapter: StorageAdapter,
  options: Omit<
    DocumentStoreOptions<PresentationDocument>,
    'adapter' | 'migrate' | 'validate'
  > = {},
) {
  return createDocumentStore<PresentationDocument>({
    ...options,
    adapter,
    migrate: createMigrator(
      PRESENTATION_SCHEMA_VERSION,
      presentationMigrations,
      OLDEST_PRESENTATION_SCHEMA_VERSION,
    ),
    validate: isPresentationDocument,
  })
}
