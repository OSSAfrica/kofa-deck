import type { PresentationDocument } from '@kofa/engine'
import {
  createMigrator,
  isPresentationDocument,
  isVersionedDocument,
  OLDEST_PRESENTATION_SCHEMA_VERSION,
  PRESENTATION_SCHEMA_VERSION,
  presentationMigrations,
} from '@kofa/persistence'

const migratePresentation = createMigrator(
  PRESENTATION_SCHEMA_VERSION,
  presentationMigrations,
  OLDEST_PRESENTATION_SCHEMA_VERSION,
)

/** Upgrades an unload backup written by an older build, then validates it. */
export function prepareBackup(value: unknown): PresentationDocument | undefined {
  if (!isVersionedDocument(value)) return undefined
  try {
    const migrated = migratePresentation(value)
    return isPresentationDocument(migrated) ? migrated : undefined
  } catch {
    // A newer schema or a broken chain: the saved deck wins.
    return undefined
  }
}
