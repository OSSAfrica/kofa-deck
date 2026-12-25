import { and, eq, inArray, lt, sql } from 'drizzle-orm'
import type { DrizzleD1Database } from 'drizzle-orm/d1'
import { collectAssetIds, isAssetId, isVersionedDocument } from '@kofa/persistence'
import { cloudAsset, cloudDeck, cloudUsage } from '../../db/cloud-schema.ts'

/** The parts of an R2 bucket used here, so tests can use a plain object. */
export type Bucket = {
  get(key: string): Promise<{ body: ReadableStream | null } | null>
  put(
    key: string,
    value: ReadableStream | string,
    options?: { sha256?: string; httpMetadata?: { contentType: string } },
  ): Promise<unknown>
  delete(keys: string | string[]): Promise<void>
  list(options: {
    prefix: string
    cursor?: string
  }): Promise<{ objects: { key: string }[]; truncated: boolean; cursor?: string }>
}

export const LIMITS = {
  documentBytes: 4 * 1024 * 1024,
  assetBytes: 20 * 1024 * 1024,
  accountBytes: 100 * 1024 * 1024,
  decks: 100,
}
/** For all accounts together, unless the site sets another; R2 is free up to 10 GB. */
export const DEFAULT_SITE_GB = 9

/** Reads the site's limit in GB. Anything unusable falls back to the default. */
export function siteBytesFrom(gigabytes: string | undefined) {
  const value = Number(gigabytes?.trim() || DEFAULT_SITE_GB)
  return (Number.isFinite(value) && value >= 0 ? value : DEFAULT_SITE_GB) * 1e9
}
/** An uploaded picture may wait this long for the save that uses it. */
const UNUSED_ASSET_MS = 60 * 60 * 1000

const PREFIX = '/api/cloud/'
const DECK_ID = /^[\w-]{1,128}$/
const MIME = /^image\/(?:webp|png|jpeg|gif|avif)$/

/** Everything one account stores is under this, so deleting an account is one sweep. */
const accountPrefix = (userId: string) => `accounts/${userId}/`
const assetKey = (userId: string, assetId: string) =>
  `${accountPrefix(userId)}assets/${assetId}`

const reply = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const refuse = (status: number, code: string, extra: object = {}) =>
  reply(status, { code, ...extra })

type Context = {
  db: DrizzleD1Database<Record<string, unknown>>
  bucket: Bucket
  userId: string
  /** The site's own origin; changes from anywhere else are refused. */
  origin: string
  /** The most all accounts together may store. */
  siteBytes: number
  now?: () => Date
  runInBackground?: (task: Promise<unknown>) => void
}

/** Handles `/api/cloud/*` for a signed-in person. Only ever touches their rows. */
export async function handleCloudRequest(
  request: Request,
  context: Context,
): Promise<Response> {
  const { method } = request
  if (method !== 'GET' && request.headers.get('origin') !== context.origin)
    return refuse(403, 'wrong-origin')
  // A device remembers whose decks it holds; never mix up two accounts.
  if (request.headers.get('x-kofa-account') !== context.userId)
    return refuse(403, 'other-account')
  const path = new URL(request.url).pathname
  const [kind, id, ...rest] = path.startsWith(PREFIX)
    ? path.slice(PREFIX.length).split('/')
    : []
  if (rest.length > 0) return refuse(404, 'not-found')

  if (kind === 'decks' && id === undefined && method === 'GET')
    return listDecks(context)
  if (kind === 'decks' && id && DECK_ID.test(id)) {
    if (method === 'GET') return readDeck(context, id)
    if (method === 'PUT') return saveDeck(request, context, id)
    if (method === 'DELETE') return deleteDeck(context, id)
  }
  if (kind === 'assets' && isAssetId(id)) {
    if (method === 'GET') return readAsset(context, id)
    if (method === 'PUT') return saveAsset(request, context, id)
  }
  return refuse(404, 'not-found')
}

const deckRow = (userId: string, deckId: string) =>
  and(eq(cloudDeck.userId, userId), eq(cloudDeck.deckId, deckId))

async function findDeck({ db, userId }: Context, deckId: string) {
  const [row] = await db.select().from(cloudDeck).where(deckRow(userId, deckId))
  return row
}

async function listDecks(context: Context) {
  const { db, userId } = context
  const decks = await db
    .select({
      id: cloudDeck.deckId,
      title: cloudDeck.title,
      revision: cloudDeck.revision,
      updatedAt: cloudDeck.updatedAt,
    })
    .from(cloudDeck)
    .where(eq(cloudDeck.userId, userId))
  // Pictures too recent to remove when their deck went are removed here.
  await tidy(context, () => deleteUnusedAssets(context))
  return reply(200, { decks })
}

async function readDeck(context: Context, deckId: string) {
  // A save may replace the object between the two reads, so look once more.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const row = await findDeck(context, deckId)
    if (!row) return refuse(404, 'not-found')
    const object = await context.bucket.get(row.objectKey)
    if (object)
      return new Response(object.body, {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'X-Kofa-Revision': String(row.revision),
        },
      })
  }
  return refuse(503, 'unavailable')
}

/** Reads at most `limit` bytes of text, whatever length the request claims. */
async function readText(request: Request, limit: number): Promise<string | undefined> {
  if (Number(request.headers.get('content-length') ?? 0) > limit) return undefined
  const reader = request.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      return undefined
    }
    text += decoder.decode(value, { stream: true })
  }
}

async function storedBytes({ db, userId }: Context, exceptDeckId?: string) {
  const total = (column: typeof cloudDeck.size | typeof cloudAsset.size) =>
    sql<number>`coalesce(sum(${column}), 0)`
  const [decks] = await db
    .select({
      bytes: sql<number>`coalesce(sum(case when ${cloudDeck.deckId} = ${exceptDeckId ?? ''} then 0 else ${cloudDeck.size} end), 0)`,
      count: sql<number>`count(*)`,
    })
    .from(cloudDeck)
    .where(eq(cloudDeck.userId, userId))
  const [assets] = await db
    .select({ bytes: total(cloudAsset.size) })
    .from(cloudAsset)
    .where(eq(cloudAsset.userId, userId))
  return { bytes: decks!.bytes + assets!.bytes, decks: decks!.count }
}

/** Whether `growth` more bytes fit in the site's limit. Shrinking always does. */
async function fitsSite({ db, siteBytes }: Context, growth: number) {
  if (growth <= 0) return true
  const [usage] = await db.select({ bytes: cloudUsage.bytes }).from(cloudUsage)
  return (usage?.bytes ?? 0) + growth <= siteBytes
}

/**
 * Saves a document if the account still has revision `?expected=` (0 for a new
 * deck). The document is written under a new key first and becomes current in
 * one conditional update, so two devices can't both win.
 */
async function saveDeck(request: Request, context: Context, deckId: string) {
  const { db, bucket, userId } = context
  const expected = Number(new URL(request.url).searchParams.get('expected'))
  if (!Number.isInteger(expected) || expected < 0) return refuse(400, 'invalid')
  const text = await readText(request, LIMITS.documentBytes)
  if (text === undefined) return refuse(413, 'too-large')
  let document: unknown
  try {
    document = JSON.parse(text)
  } catch {
    return refuse(400, 'invalid')
  }
  if (!isVersionedDocument(document) || document.id !== deckId)
    return refuse(400, 'invalid')

  const before = await findDeck(context, deckId)
  if ((before?.revision ?? 0) !== expected)
    return refuse(409, 'conflict', { revision: before?.revision ?? 0 })

  const assetIds = [...collectAssetIds(document)]
  const missing = await missingAssets(context, assetIds)
  if (missing.length > 0) return refuse(422, 'missing-assets', { missing })

  const size = new TextEncoder().encode(text).byteLength
  const stored = await storedBytes(context, deckId)
  if (!before && stored.decks >= LIMITS.decks) return refuse(507, 'too-many-decks')
  if (stored.bytes + size > LIMITS.accountBytes) return refuse(507, 'full')
  if (!(await fitsSite(context, size - (before?.size ?? 0))))
    return refuse(507, 'site-full')

  const title = (document as { title?: unknown }).title
  const updatedAt = context.now?.() ?? new Date()
  const next = {
    title: typeof title === 'string' ? title.slice(0, 300) : '',
    // Counting starts from the time, so a deck removed and saved again never
    // repeats a revision that another device still remembers.
    revision: before ? expected + 1 : updatedAt.getTime(),
    schemaVersion: document.schemaVersion,
    objectKey: `${accountPrefix(userId)}decks/${deckId}/${crypto.randomUUID()}.json`,
    size,
    assetIds,
    updatedAt,
  }
  await bucket.put(next.objectKey, text, {
    httpMetadata: { contentType: 'application/json' },
  })
  const written = before
    ? await db
        .update(cloudDeck)
        .set(next)
        .where(and(deckRow(userId, deckId), eq(cloudDeck.revision, expected)))
        .returning({ revision: cloudDeck.revision })
    : await db
        .insert(cloudDeck)
        .values({ userId, deckId, ...next })
        .onConflictDoNothing()
        .returning({ revision: cloudDeck.revision })
  if (written.length === 0) {
    await bucket.delete(next.objectKey)
    const current = await findDeck(context, deckId)
    return refuse(409, 'conflict', { revision: current?.revision ?? 0 })
  }
  if (before) {
    const used = new Set(assetIds)
    const dropped = before.assetIds.some((assetId) => !used.has(assetId))
    await tidy(context, async () => {
      await bucket.delete(before.objectKey)
      if (dropped) await deleteUnusedAssets(context)
    })
  }
  return reply(200, { revision: next.revision })
}

async function deleteDeck(context: Context, deckId: string) {
  const [removed] = await context.db
    .delete(cloudDeck)
    .where(deckRow(context.userId, deckId))
    .returning({ objectKey: cloudDeck.objectKey })
  if (removed)
    await tidy(context, async () => {
      await context.bucket.delete(removed.objectKey)
      await deleteUnusedAssets(context)
    })
  return reply(200, { deleted: Boolean(removed) })
}

/** Cleaning up never fails a request; leftovers go in a later sweep. */
async function tidy({ runInBackground }: Context, work: () => Promise<void>) {
  const task = work().catch((error: unknown) => console.error('Cloud clean-up', error))
  if (runInBackground) runInBackground(task)
  else await task
}

/** D1 allows 100 values in one query. */
function chunks<T>(items: readonly T[], size = 90): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  )
}

async function missingAssets({ db, userId }: Context, assetIds: string[]) {
  const found = new Set<string>()
  for (const part of chunks(assetIds)) {
    const rows = await db
      .select({ assetId: cloudAsset.assetId })
      .from(cloudAsset)
      .where(and(eq(cloudAsset.userId, userId), inArray(cloudAsset.assetId, part)))
    for (const row of rows) found.add(row.assetId)
  }
  return assetIds.filter((assetId) => !found.has(assetId))
}

/** Removes this account's pictures that no saved deck uses, except recent uploads. */
async function deleteUnusedAssets({ db, bucket, userId, now }: Context) {
  const decks = await db
    .select({ assetIds: cloudDeck.assetIds })
    .from(cloudDeck)
    .where(eq(cloudDeck.userId, userId))
  const used = new Set(decks.flatMap((deck) => deck.assetIds))
  const cutoff = new Date((now?.() ?? new Date()).getTime() - UNUSED_ASSET_MS)
  const old = await db
    .select({ assetId: cloudAsset.assetId })
    .from(cloudAsset)
    .where(and(eq(cloudAsset.userId, userId), lt(cloudAsset.createdAt, cutoff)))
  const unused = old.map((row) => row.assetId).filter((assetId) => !used.has(assetId))
  for (const part of chunks(unused)) {
    // Rows first: a save that needs one of these then asks for it again.
    await db
      .delete(cloudAsset)
      .where(and(eq(cloudAsset.userId, userId), inArray(cloudAsset.assetId, part)))
    await bucket.delete(part.map((assetId) => assetKey(userId, assetId)))
  }
}

async function readAsset({ db, bucket, userId }: Context, assetId: string) {
  const [row] = await db
    .select()
    .from(cloudAsset)
    .where(and(eq(cloudAsset.userId, userId), eq(cloudAsset.assetId, assetId)))
  const object = row && (await bucket.get(assetKey(userId, assetId)))
  if (!object) return refuse(404, 'not-found')
  return new Response(object.body, {
    headers: {
      'Content-Type': row.mime,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Kofa-Width': String(row.width),
      'X-Kofa-Height': String(row.height),
    },
  })
}

async function saveAsset(request: Request, context: Context, assetId: string) {
  const { db, bucket, userId } = context
  const mime = request.headers.get('content-type') ?? ''
  const size = Number(request.headers.get('content-length'))
  const query = new URL(request.url).searchParams
  const [width, height] = [Number(query.get('width')), Number(query.get('height'))]
  const isSize = (value: number) => Number.isInteger(value) && value > 0 && value < 1e5
  if (!MIME.test(mime) || !request.body || !(size > 0)) return refuse(400, 'invalid')
  if (!isSize(width) || !isSize(height)) return refuse(400, 'invalid')
  if (size > LIMITS.assetBytes) return refuse(413, 'too-large')
  if ((await missingAssets(context, [assetId])).length === 0)
    return reply(200, { stored: true })
  if ((await storedBytes(context)).bytes + size > LIMITS.accountBytes)
    return refuse(507, 'full')
  if (!(await fitsSite(context, size))) return refuse(507, 'site-full')
  try {
    // R2 checks the bytes against the id and refuses the upload if they differ.
    await bucket.put(assetKey(userId, assetId), request.body, {
      sha256: assetId,
      httpMetadata: { contentType: mime },
    })
  } catch (error) {
    console.error('Cloud picture', error)
    return refuse(502, 'upload-failed')
  }
  await db
    .insert(cloudAsset)
    .values({
      userId,
      assetId,
      mime,
      width,
      height,
      size,
      createdAt: context.now?.() ?? new Date(),
    })
    .onConflictDoNothing()
  return reply(200, { stored: true })
}

/** Removes every file an account stored. Its rows go with the account itself. */
export async function deleteAccountFiles(bucket: Bucket, userId: string) {
  const prefix = accountPrefix(userId)
  for (;;) {
    const page = await bucket.list({ prefix })
    if (page.objects.length > 0) await bucket.delete(page.objects.map(({ key }) => key))
    if (!page.truncated || page.objects.length === 0) return
  }
}
