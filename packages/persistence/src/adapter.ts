/**
 * Minimal key-value storage the document store writes through.
 * Each call must be atomic for a single key; the store never relies on
 * multi-key transactions, so adapters can wrap IndexedDB, OPFS, SQLite or memory.
 */
export interface StorageAdapter {
  get(key: string): Promise<string | undefined>
  set(key: string, value: string): Promise<void>
  delete(key: string): Promise<void>
  /** All keys starting with `prefix`, in any order. */
  keys(prefix: string): Promise<string[]>
}

export function createMemoryAdapter(
  initial?: Iterable<[string, string]>,
): StorageAdapter & {
  entries: Map<string, string>
} {
  const entries = new Map(initial)
  return {
    entries,
    async get(key) {
      return entries.get(key)
    },
    async set(key, value) {
      entries.set(key, value)
    },
    async delete(key) {
      entries.delete(key)
    },
    async keys(prefix) {
      return [...entries.keys()].filter((key) => key.startsWith(prefix))
    },
  }
}
