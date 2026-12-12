import type { VersionedDocument } from './envelope.ts'

/** Upgrades a document exactly one schema version: `from` to `from + 1`. */
export type Migration = {
  from: number
  migrate(document: VersionedDocument): VersionedDocument
}

export class FutureSchemaError extends Error {
  readonly schemaVersion: number
  readonly supportedVersion: number
  constructor(schemaVersion: number, supportedVersion: number) {
    super(
      `Document schema ${schemaVersion} is newer than supported schema ${supportedVersion}. Update the app to open it.`,
    )
    this.name = 'FutureSchemaError'
    this.schemaVersion = schemaVersion
    this.supportedVersion = supportedVersion
  }
}

export type Migrator = (document: VersionedDocument) => VersionedDocument

/**
 * Builds a function that upgrades any stored version up to `currentVersion`.
 * Throws at construction if the chain has gaps or duplicates, so a missing
 * migration is caught by tests rather than by a user opening an old file.
 */
export function createMigrator(
  currentVersion: number,
  migrations: readonly Migration[],
  oldestVersion = currentVersion,
): Migrator {
  const byFrom = new Map<number, Migration>()
  for (const migration of migrations) {
    if (byFrom.has(migration.from)) {
      throw new Error(`Duplicate migration from schema ${migration.from}`)
    }
    byFrom.set(migration.from, migration)
  }
  for (let version = oldestVersion; version < currentVersion; version += 1) {
    if (!byFrom.has(version)) {
      throw new Error(`Missing migration from schema ${version} to ${version + 1}`)
    }
  }

  return (document) => {
    if (document.schemaVersion > currentVersion) {
      throw new FutureSchemaError(document.schemaVersion, currentVersion)
    }
    if (document.schemaVersion < oldestVersion) {
      throw new Error(
        `Document schema ${document.schemaVersion} is older than the oldest supported schema ${oldestVersion}`,
      )
    }
    let current = document
    while (current.schemaVersion < currentVersion) {
      const from = current.schemaVersion
      const next = byFrom.get(from)!.migrate(current)
      if (next.schemaVersion !== from + 1 || next.id !== current.id) {
        throw new Error(
          `Migration from schema ${from} must keep the id and produce schema ${from + 1}`,
        )
      }
      current = next
    }
    return current
  }
}
