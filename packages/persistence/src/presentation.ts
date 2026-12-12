import type { PresentationDocument } from '@kofa/engine'
import type { StorageAdapter } from './adapter.ts'
import type { VersionedDocument } from './envelope.ts'
import { createMigrator, type Migration } from './migrations.ts'
import { createDocumentStore, type DocumentStoreOptions } from './store.ts'

/** Must match `PresentationDocument['schemaVersion']` in @kofa/engine. */
export const PRESENTATION_SCHEMA_VERSION: PresentationDocument['schemaVersion'] = 1

/**
 * Upgrade steps for presentation documents. When the engine bumps
 * `schemaVersion`, add one entry `{ from: N, migrate }` here with a fixture test.
 */
export const presentationMigrations: readonly Migration[] = []

/** Structural check for the fields persistence depends on; not a full schema validator. */
export function isPresentationDocument(
  value: VersionedDocument,
): value is PresentationDocument {
  const document = value as Partial<PresentationDocument>
  return (
    document.schemaVersion === PRESENTATION_SCHEMA_VERSION &&
    typeof document.title === 'string' &&
    typeof document.format === 'object' &&
    document.format !== null &&
    Array.isArray(document.slides) &&
    document.slides.every(
      (slide) => typeof slide?.id === 'string' && Array.isArray(slide.root),
    )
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
    migrate: createMigrator(PRESENTATION_SCHEMA_VERSION, presentationMigrations),
    validate: isPresentationDocument,
  })
}
