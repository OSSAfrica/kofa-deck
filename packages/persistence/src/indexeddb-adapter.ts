import type { StorageAdapter } from './adapter.ts'
import type { AssetAdapter, StoredAsset } from './assets.ts'

export type IndexedDbAdapterOptions = {
  databaseName?: string
  storeName?: string
  /** Injected for tests or non-window contexts. Defaults to `globalThis.indexedDB`. */
  factory?: IDBFactory
  /** Pair with `factory` when it is not the global one. Defaults to `globalThis.IDBKeyRange`. */
  keyRange?: typeof IDBKeyRange
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function completed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction aborted'))
  })
}

/**
 * Browser adapter. Lives behind the `@kofa/persistence/indexeddb` entry so the
 * core package never touches browser globals.
 */
export async function createIndexedDbAdapter(
  options: IndexedDbAdapterOptions = {},
): Promise<StorageAdapter & { close(): void }> {
  const factory = options.factory ?? globalThis.indexedDB
  const keyRange = options.keyRange ?? globalThis.IDBKeyRange
  if (!factory || !keyRange)
    throw new Error('IndexedDB is not available in this environment')
  const storeName = options.storeName ?? 'documents'
  const open = factory.open(options.databaseName ?? 'kofa', 1)
  open.onupgradeneeded = () => {
    if (!open.result.objectStoreNames.contains(storeName))
      open.result.createObjectStore(storeName)
  }
  const database = await request(open)

  async function write(mode: 'set' | 'delete', key: string, value?: string) {
    const transaction = database.transaction(storeName, 'readwrite', {
      durability: 'strict',
    })
    const store = transaction.objectStore(storeName)
    if (mode === 'set') store.put(value, key)
    else store.delete(key)
    await completed(transaction)
  }

  return {
    async get(key) {
      const store = database.transaction(storeName, 'readonly').objectStore(storeName)
      const value = await request(store.get(key))
      return typeof value === 'string' ? value : undefined
    },
    set: (key, value) => write('set', key, value),
    delete: (key) => write('delete', key),
    async keys(prefix) {
      const store = database.transaction(storeName, 'readonly').objectStore(storeName)
      const range = keyRange.bound(prefix, `${prefix}￿`)
      const keys = await request(store.getAllKeys(range))
      return keys.filter((key): key is string => typeof key === 'string')
    },
    close: () => database.close(),
  }
}

/**
 * Image assets (ADR 0014) in their own database, so adding them never bumps
 * the documents database's version under tabs that already have it open.
 * Values are stored as structured clones: bytes stay binary.
 */
export async function createIndexedDbAssetAdapter(
  options: Omit<IndexedDbAdapterOptions, 'keyRange'> = {},
): Promise<AssetAdapter & { close(): void }> {
  const factory = options.factory ?? globalThis.indexedDB
  if (!factory) throw new Error('IndexedDB is not available in this environment')
  const storeName = options.storeName ?? 'assets'
  const open = factory.open(options.databaseName ?? 'kofa-assets', 1)
  open.onupgradeneeded = () => {
    if (!open.result.objectStoreNames.contains(storeName))
      open.result.createObjectStore(storeName)
  }
  const database = await request(open)
  const write = async (run: (store: IDBObjectStore) => void) => {
    const transaction = database.transaction(storeName, 'readwrite', {
      durability: 'strict',
    })
    run(transaction.objectStore(storeName))
    await completed(transaction)
  }
  const read = () => database.transaction(storeName, 'readonly').objectStore(storeName)
  return {
    async get(key) {
      const value = (await request(read().get(key))) as StoredAsset | undefined
      return value && value.bytes instanceof Uint8Array ? value : undefined
    },
    set: (key, value) => write((store) => void store.put(value, key)),
    delete: (key) => write((store) => void store.delete(key)),
    async keys() {
      const keys = await request(read().getAllKeys())
      return keys.filter((key): key is string => typeof key === 'string')
    },
    close: () => database.close(),
  }
}
