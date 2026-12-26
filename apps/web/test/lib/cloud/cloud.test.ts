import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import {
  createBlankDocument,
  renameDocument,
  type ImageNode,
  type PresentationDocument,
} from '@kofa/engine'
import {
  assetIdOf,
  createAssetStore,
  createMemoryAdapter,
  createMemoryAssetAdapter,
  createPresentationStore,
} from '@kofa/persistence'
import { drizzle } from 'drizzle-orm/d1'
import {
  deleteAccountFiles,
  handleCloudRequest,
  LIMITS,
  siteBytesFrom,
  type Bucket,
} from '../../../src/lib/cloud/api.ts'
import { CloudError, createRemote } from '../../../src/lib/cloud/remote.ts'
import {
  pushDeck,
  saveEveryDeck,
  syncDeck,
  type CloudLink,
  type SyncContext,
} from '../../../src/lib/cloud/sync.ts'

const ORIGIN = 'https://kofa.test'

/** D1's interface over SQLite, with the app's real migrations. */
function testDatabase() {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec('PRAGMA foreign_keys = ON')
  for (const name of [
    '0000_accounts',
    '0001_cloud_decks',
    '0002_cloud_usage',
    '0004_save_all',
  ])
    sqlite.exec(
      readFileSync(new URL(`../../../drizzle/${name}.sql`, import.meta.url), 'utf8'),
    )
  for (const id of ['ama', 'kofi'])
    sqlite.exec(
      `insert into user (id, name, email) values ('${id}', '${id}', '${id}@x.test')`,
    )
  const prepare = (query: string) => {
    const bound = (values: unknown[]) => {
      const run = () => sqlite.prepare(query).all(...(values as string[]))
      return {
        bind: (...next: unknown[]) => bound(next),
        all: async () => ({ results: run(), success: true, meta: {} }),
        run: async () => ({ results: run(), success: true, meta: {} }),
        raw: async () => {
          const statement = sqlite.prepare(query)
          statement.setReturnArrays(true)
          return statement.all(...(values as string[]))
        },
      }
    }
    return bound([])
  }
  return {
    sqlite,
    db: drizzle({ prepare } as unknown as Parameters<typeof drizzle>[0]),
  }
}

function testBucket() {
  const files = new Map<string, Uint8Array>()
  const bucket: Bucket = {
    async get(key) {
      const bytes = files.get(key)
      return bytes ? { body: new Response(new Uint8Array(bytes)).body } : null
    },
    async put(key, value, options) {
      const bytes = new Uint8Array(await new Response(value).arrayBuffer())
      if (
        options?.sha256 &&
        createHash('sha256').update(bytes).digest('hex') !== options.sha256
      )
        throw new Error('checksum')
      files.set(key, bytes)
    },
    async delete(keys) {
      for (const key of [keys].flat()) files.delete(key)
    },
    async list({ prefix }) {
      const all = [...files.keys()].filter((key) => key.startsWith(prefix))
      return {
        objects: all.slice(0, 2).map((key) => ({ key })),
        truncated: all.length > 2,
      }
    },
  }
  return { bucket, files }
}

function testCloud({ siteBytes = 1e9 } = {}) {
  const { db, sqlite } = testDatabase()
  const { bucket, files } = testBucket()
  let time = Date.parse('2026-12-25T10:00:00Z')
  const send = (userId: string) => async (path: string, init: RequestInit) => {
    const headers = new Headers(init.headers)
    if (init.method && init.method !== 'GET') headers.set('origin', ORIGIN)
    if (init.body instanceof Blob) headers.set('content-length', String(init.body.size))
    const request = new Request(ORIGIN + path, { ...init, headers })
    return handleCloudRequest(request, {
      db,
      bucket,
      userId,
      origin: ORIGIN,
      siteBytes,
      now: () => new Date((time += 1000)),
    })
  }
  return { send, sqlite, files, bucket, pass: (ms: number) => void (time += ms) }
}

let ids = 0
function device(cloud: ReturnType<typeof testCloud>, userId = 'ama') {
  const links = new Map<string, CloudLink>()
  const context: SyncContext = {
    store: createPresentationStore(createMemoryAdapter()),
    assets: createAssetStore(createMemoryAssetAdapter()),
    remote: createRemote(userId, cloud.send(userId)),
    links: {
      get: (id) => links.get(id),
      set: (id, link) => void (link ? links.set(id, link) : links.delete(id)),
    },
    prepare: (value) => value as PresentationDocument,
    newId: () => `copy-${(ids += 1)}`,
  }
  return {
    ...context,
    linkMap: links,
    async sync(deckId: string, options: { create?: boolean; download?: boolean } = {}) {
      const remote = (await context.remote.list()).find((deck) => deck.id === deckId)
      return syncDeck(context, deckId, { remoteRevision: remote?.revision, ...options })
    },
    async saveAll(skip = (_: string) => false) {
      const decks = await context.remote.list()
      const failed: string[] = []
      await saveEveryDeck(context, {
        revisionOf: (id) => decks.find((deck) => deck.id === id)?.revision,
        skip,
        run: (id, work) =>
          work().catch((error: unknown) => {
            failed.push(id)
            throw error
          }),
      })
      return failed
    },
    push: (deckId: string, expected: number) => pushDeck(context, deckId, expected),
    async title(deckId: string) {
      return (await context.store.load(deckId))?.document.title
    },
    async rename(deckId: string, title: string) {
      const loaded = (await context.store.load(deckId))!
      await context.store.save(renameDocument(loaded.document, title), {
        expectedRevision: loaded.revision,
      })
    },
  }
}

const picture = new Uint8Array([1, 2, 3, 4])

/** A deck with one picture, saved on `on`. */
async function newDeck(on: ReturnType<typeof device>, id = 'deck-1') {
  const { assetId } = await on.assets.put(picture, {
    mime: 'image/webp',
    width: 2,
    height: 2,
  })
  const blank = createBlankDocument({ id, slideId: 's1' })
  const image: ImageNode = {
    id: 'pic',
    type: 'image',
    name: 'Picture',
    visible: true,
    locked: false,
    assetId,
    fit: 'cover',
    alt: '',
    natural: { width: 2, height: 2 },
    transform: { x: 0, y: 0, width: 9, height: 9, rotation: 0, opacity: 1, zIndex: 0 },
  }
  const document = structuredClone(blank) as PresentationDocument
  document.slides[0]!.root.push(image)
  await on.store.save(document, { expectedRevision: 0 })
  return assetId
}

const failsWith = (code: string) => (error: unknown) =>
  error instanceof CloudError && error.code === code

test('nothing is uploaded until a deck is chosen, then it opens on another device', async () => {
  const cloud = testCloud()
  const [laptop, phone] = [device(cloud), device(cloud)]
  const assetId = await newDeck(laptop)
  await laptop.sync('deck-1')
  assert.equal(cloud.files.size, 0)
  await laptop.sync('deck-1', { create: true })
  assert.equal(cloud.files.size, 2)
  await phone.sync('deck-1')
  assert.equal(await phone.title('deck-1'), undefined)
  await phone.sync('deck-1', { download: true })
  assert.deepEqual((await phone.assets.get(assetId))?.bytes, picture)
  assert.deepEqual(
    (await phone.store.load('deck-1'))?.document,
    (await laptop.store.load('deck-1'))?.document,
  )
})

test('edits travel both ways and old files are removed', async () => {
  const cloud = testCloud()
  const [laptop, phone] = [device(cloud), device(cloud)]
  await newDeck(laptop)
  await laptop.sync('deck-1', { create: true })
  await phone.sync('deck-1', { download: true })
  await phone.rename('deck-1', 'From phone')
  await phone.sync('deck-1')
  await laptop.sync('deck-1')
  assert.equal(await laptop.title('deck-1'), 'From phone')
  await laptop.rename('deck-1', 'From laptop')
  await laptop.sync('deck-1')
  await phone.sync('deck-1')
  assert.equal(await phone.title('deck-1'), 'From laptop')
  assert.equal(cloud.files.size, 2)
})

test('when both changed, both versions are kept', async () => {
  const cloud = testCloud()
  const [laptop, phone] = [device(cloud), device(cloud)]
  await newDeck(laptop)
  await laptop.sync('deck-1', { create: true })
  await phone.sync('deck-1', { download: true })
  await laptop.rename('deck-1', 'Laptop')
  await phone.rename('deck-1', 'Phone')
  await laptop.sync('deck-1')
  const stale = phone.linkMap.get('deck-1')!.revision
  await assert.rejects(phone.push('deck-1', stale), failsWith('conflict'))
  const result = await phone.sync('deck-1')
  assert.ok(result.state === 'synced' && result.copyId)
  assert.equal(await phone.title('deck-1'), 'Laptop')
  assert.equal(await phone.title(result.copyId), 'Phone (from this device)')
  assert.deepEqual(await phone.sync('deck-1'), { state: 'synced' })
})

test('two simultaneous saves can not both win', async () => {
  const cloud = testCloud()
  const [laptop, phone] = [device(cloud), device(cloud)]
  await newDeck(laptop)
  await laptop.sync('deck-1', { create: true })
  await phone.sync('deck-1', { download: true })
  const base = phone.linkMap.get('deck-1')!.revision
  const results = await Promise.allSettled([
    laptop.push('deck-1', base),
    phone.push('deck-1', base),
  ])
  assert.deepEqual(results.map((result) => result.status).sort(), [
    'fulfilled',
    'rejected',
  ])
  assert.equal(cloud.files.size, 2)
})

test('a deck removed from the account stays on every device', async () => {
  const cloud = testCloud()
  const [laptop, phone] = [device(cloud), device(cloud)]
  await newDeck(laptop)
  await laptop.sync('deck-1', { create: true })
  await phone.sync('deck-1', { download: true })
  await laptop.remote.deleteDeck('deck-1')
  assert.deepEqual(await phone.sync('deck-1'), { state: 'unlinked' })
  assert.ok(await phone.title('deck-1'))
  // Saved again: a device that missed all this must not take it for the old one.
  const old = laptop.linkMap.get('deck-1')!.revision
  await phone.sync('deck-1', { create: true })
  assert.notEqual(phone.linkMap.get('deck-1')!.revision, old)
})

test('unused pictures go after an hour; ones another deck uses stay', async () => {
  const cloud = testCloud()
  const laptop = device(cloud)
  await newDeck(laptop, 'deck-1')
  await newDeck(laptop, 'deck-2')
  await laptop.sync('deck-1', { create: true })
  await laptop.sync('deck-2', { create: true })
  cloud.pass(2 * 60 * 60 * 1000)
  await laptop.remote.deleteDeck('deck-1')
  assert.equal(cloud.files.size, 2)
  await laptop.remote.deleteDeck('deck-2')
  assert.equal(cloud.files.size, 0)
})

test('pictures of a deck removed right after saving go on a later visit', async () => {
  const cloud = testCloud()
  const laptop = device(cloud)
  await newDeck(laptop)
  await laptop.sync('deck-1', { create: true })
  await laptop.remote.deleteDeck('deck-1')
  assert.equal(cloud.files.size, 1)
  cloud.pass(2 * 60 * 60 * 1000)
  await laptop.remote.list()
  assert.equal(cloud.files.size, 0)
})

test('one account can not see or change another’s', async () => {
  const cloud = testCloud()
  const [ama, kofi] = [device(cloud), device(cloud, 'kofi')]
  const assetId = await newDeck(ama)
  await ama.sync('deck-1', { create: true })
  assert.deepEqual(await kofi.remote.list(), [])
  await assert.rejects(kofi.remote.readDeck('deck-1'), failsWith('not-found'))
  await assert.rejects(kofi.remote.readAsset(assetId), failsWith('not-found'))
  await kofi.remote.deleteDeck('deck-1')
  assert.equal((await ama.remote.list()).length, 1)
  // This device's decks belong to Ama, but Kofi is signed in.
  const mixed = createRemote('ama', cloud.send('kofi'))
  await assert.rejects(mixed.list(), failsWith('other-account'))
})

test('bad requests are refused', async () => {
  const cloud = testCloud()
  const laptop = device(cloud)
  await newDeck(laptop)
  const document = (await laptop.store.load('deck-1'))!.document
  await assert.rejects(
    laptop.remote.saveDeck('deck-1', document, 0),
    failsWith('missing-assets'),
  )
  await assert.rejects(
    laptop.remote.saveDeck('other', document, 0),
    failsWith('invalid'),
  )
  await assert.rejects(
    laptop.remote.saveDeck(
      'deck-1',
      { ...document, pad: 'x'.repeat(LIMITS.documentBytes) },
      0,
    ),
    failsWith('too-large'),
  )
  const asset = {
    bytes: picture,
    mime: 'image/webp',
    width: 1,
    height: 1,
    createdAt: '',
  }
  await assert.rejects(
    laptop.remote.saveAsset('a'.repeat(64), asset),
    failsWith('upload-failed'),
  )
  await assert.rejects(
    laptop.remote.saveAsset(await assetIdOf(picture), {
      ...asset,
      mime: 'image/svg+xml',
    }),
    failsWith('invalid'),
  )
  const elsewhere = createRemote('ama', (path, init) =>
    cloud
      .send('ama')(path, { ...init, method: init.method })
      .then(async () =>
        handleCloudRequest(
          new Request(ORIGIN + path, {
            method: 'DELETE',
            headers: { origin: 'https://evil.test' },
          }),
          { userId: 'ama', origin: ORIGIN } as Parameters<typeof handleCloudRequest>[1],
        ),
      ),
  )
  await assert.rejects(elsewhere.deleteDeck('deck-1'), failsWith('wrong-origin'))
  assert.equal(cloud.files.size, 0)
})

test('a full account refuses more', async () => {
  const cloud = testCloud()
  const laptop = device(cloud)
  await newDeck(laptop)
  cloud.sqlite.exec(
    `insert into cloud_asset values ('ama', 'big', 'image/webp', 1, 1, ${LIMITS.accountBytes}, ${Date.parse('2026-12-25T10:00:00Z')})`,
  )
  await assert.rejects(laptop.sync('deck-1', { create: true }), failsWith('full'))
})

test('deleting an account removes its files only', async () => {
  const cloud = testCloud()
  const [ama, kofi] = [device(cloud), device(cloud, 'kofi')]
  for (const on of [ama, kofi]) {
    await newDeck(on, 'deck-1')
    await newDeck(on, 'deck-2')
    await on.sync('deck-1', { create: true })
    await on.sync('deck-2', { create: true })
  }
  await deleteAccountFiles(cloud.bucket, 'ama')
  assert.equal([...cloud.files.keys()].filter((key) => key.includes('/ama/')).length, 0)
  assert.equal(cloud.files.size, 3)
  cloud.sqlite.exec(`delete from user where id = 'ama'`)
  assert.deepEqual(await ama.remote.list(), [])
})

/** The running total, and what it should be. */
const usage = ({ sqlite }: ReturnType<typeof testCloud>) =>
  Object.values(
    sqlite
      .prepare(
        `select (select bytes from cloud_usage) as total,
          (select coalesce(sum(size), 0) from cloud_deck) +
          (select coalesce(sum(size), 0) from cloud_asset) as expected`,
      )
      .get()!,
  ) as [number, number]

test('the running total follows every save, edit and removal', async () => {
  const cloud = testCloud()
  const [ama, kofi] = [device(cloud), device(cloud, 'kofi')]
  const check = () => {
    const [total, expected] = usage(cloud)
    assert.equal(total, expected)
    return total
  }
  for (const on of [ama, kofi]) {
    await newDeck(on)
    await on.sync('deck-1', { create: true })
  }
  const saved = check()
  assert.ok(saved > 0)
  await ama.rename('deck-1', 'A rather longer title than before')
  await ama.sync('deck-1')
  assert.ok(check() > saved)
  await ama.remote.deleteDeck('deck-1')
  assert.ok(check() < saved)
  cloud.sqlite.exec(`delete from user`)
  assert.equal(check(), 0)
})

test('a full site refuses growth but not smaller saves', async () => {
  const cloud = testCloud({ siteBytes: 10_000 })
  const [ama, kofi] = [device(cloud), device(cloud, 'kofi')]
  await newDeck(ama)
  await newDeck(kofi)
  await ama.rename('deck-1', 'A long title to make shorter')
  await ama.sync('deck-1', { create: true })
  cloud.sqlite.exec('update cloud_usage set bytes = 10000')
  await assert.rejects(kofi.sync('deck-1', { create: true }), failsWith('site-full'))
  assert.ok(await kofi.title('deck-1'))
  await ama.rename('deck-1', 'Short')
  assert.equal((await ama.sync('deck-1')).state, 'synced')
})

test('the site limit has a safe default', () => {
  assert.equal(siteBytesFrom(undefined), 9e9)
  assert.equal(siteBytesFrom(''), 9e9)
  assert.equal(siteBytesFrom('lots'), 9e9)
  assert.equal(siteBytesFrom('25'), 25e9)
  assert.equal(siteBytesFrom('0'), 0)
})

test('saving everything adds what is missing and leaves out what was skipped', async () => {
  const cloud = testCloud()
  const laptop = device(cloud)
  for (const id of ['deck-1', 'deck-2', 'deck-3']) await newDeck(laptop, id)
  await laptop.sync('deck-1', { create: true })
  const before = laptop.linkMap.get('deck-1')
  assert.deepEqual(await laptop.saveAll((id) => id === 'deck-3'), [])
  assert.deepEqual((await laptop.remote.list()).map((deck) => deck.id).sort(), [
    'deck-1',
    'deck-2',
  ])
  assert.deepEqual(laptop.linkMap.get('deck-1'), before)
})

test('saving everything never takes a deck that belongs to another account', async () => {
  const cloud = testCloud()
  const [ama, kofi] = [device(cloud), device(cloud, 'kofi')]
  await newDeck(kofi)
  kofi.links.set('deck-1', { userId: 'ama', revision: 1, localRevision: 1 })
  await kofi.saveAll()
  assert.deepEqual(await kofi.remote.list(), [])
  assert.deepEqual(await ama.remote.list(), [])
})

test('one deck that fails does not stop the rest, but a full site does', async () => {
  const cloud = testCloud()
  const laptop = device(cloud)
  for (const id of ['deck-1', 'deck-2']) await newDeck(laptop, id)
  // deck-1 loses its picture, so only that one can't be saved.
  const { get } = laptop.assets
  let missing = true
  laptop.assets.get = async (id) => (missing ? ((missing = false), undefined) : get(id))
  assert.deepEqual(await laptop.saveAll(), ['deck-1'])
  assert.deepEqual(
    (await laptop.remote.list()).map((deck) => deck.id),
    ['deck-2'],
  )

  const small = device(testCloud({ siteBytes: 10 }))
  for (const id of ['deck-1', 'deck-2']) await newDeck(small, id)
  assert.deepEqual(await small.saveAll(), ['deck-1'])
})
