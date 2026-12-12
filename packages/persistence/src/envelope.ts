export const SNAPSHOT_FORMAT = 'kofa.snapshot'
export const SNAPSHOT_ENVELOPE_VERSION = 1

export type VersionedDocument = { id: string; schemaVersion: number }

/**
 * Stored wrapper around one saved document revision. `payload` is the exact
 * JSON text of the document so the checksum covers what is on disk.
 */
export type SnapshotEnvelope = {
  format: typeof SNAPSHOT_FORMAT
  envelopeVersion: typeof SNAPSHOT_ENVELOPE_VERSION
  documentId: string
  schemaVersion: number
  revision: number
  savedAt: string
  checksum: string
  payload: string
}

export type DecodedSnapshot =
  | { ok: true; envelope: SnapshotEnvelope; document: VersionedDocument }
  | { ok: false; reason: string }

/** FNV-1a 32-bit. Detects truncation and bit rot; not a security hash. */
export function checksum(text: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function encodeSnapshot(
  document: VersionedDocument,
  revision: number,
  savedAt: Date,
): string {
  const payload = JSON.stringify(document)
  const envelope: SnapshotEnvelope = {
    format: SNAPSHOT_FORMAT,
    envelopeVersion: SNAPSHOT_ENVELOPE_VERSION,
    documentId: document.id,
    schemaVersion: document.schemaVersion,
    revision,
    savedAt: savedAt.toISOString(),
    checksum: checksum(payload),
    payload,
  }
  return JSON.stringify(envelope)
}

export function decodeSnapshot(raw: string): DecodedSnapshot {
  let envelope: SnapshotEnvelope
  try {
    envelope = JSON.parse(raw)
  } catch {
    return { ok: false, reason: 'envelope is not valid JSON' }
  }
  if (
    !envelope ||
    typeof envelope !== 'object' ||
    envelope.format !== SNAPSHOT_FORMAT
  ) {
    return { ok: false, reason: 'not a kofa snapshot' }
  }
  if (envelope.envelopeVersion !== SNAPSHOT_ENVELOPE_VERSION) {
    return {
      ok: false,
      reason: `unsupported envelope version ${envelope.envelopeVersion}`,
    }
  }
  if (
    typeof envelope.payload !== 'string' ||
    checksum(envelope.payload) !== envelope.checksum
  ) {
    return { ok: false, reason: 'checksum mismatch' }
  }
  let document: unknown
  try {
    document = JSON.parse(envelope.payload)
  } catch {
    return { ok: false, reason: 'payload is not valid JSON' }
  }
  if (!isVersionedDocument(document)) {
    return { ok: false, reason: 'payload is missing id or schemaVersion' }
  }
  if (
    document.id !== envelope.documentId ||
    document.schemaVersion !== envelope.schemaVersion
  ) {
    return { ok: false, reason: 'payload does not match envelope metadata' }
  }
  return { ok: true, envelope, document }
}

export function isVersionedDocument(value: unknown): value is VersionedDocument {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as VersionedDocument).id === 'string' &&
    Number.isInteger((value as VersionedDocument).schemaVersion)
  )
}
