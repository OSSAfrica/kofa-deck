import type { StoredAsset } from '@kofa/persistence'

export type RemoteDeck = {
  id: string
  title: string
  revision: number
  updatedAt: string
}

export class CloudError extends Error {
  readonly code: string
  readonly details: { revision?: number; missing?: string[] }
  constructor(code: string, details: CloudError['details'] = {}) {
    super(code)
    this.name = 'CloudError'
    this.code = code
    this.details = details
  }
}

export type Remote = ReturnType<typeof createRemote>

/** Browser client for `/api/cloud/*`. Every request names the account it is for. */
export function createRemote(
  userId: string,
  send: (path: string, init: RequestInit) => Promise<Response> = (path, init) =>
    fetch(path, init),
) {
  async function call(path: string, init: RequestInit = {}) {
    const response = await send(`/api/cloud/${path}`, {
      ...init,
      headers: { ...init.headers, 'X-Kofa-Account': userId },
    }).catch(() => {
      throw new CloudError('offline')
    })
    if (response.ok) return response
    const body = (await response.json().catch(() => ({}))) as {
      code?: string
      revision?: number
      missing?: string[]
    }
    throw new CloudError(body.code ?? 'unavailable', body)
  }
  return {
    userId,
    async list() {
      return ((await (await call('decks')).json()) as { decks: RemoteDeck[] }).decks
    },
    async readDeck(deckId: string) {
      const response = await call(`decks/${deckId}`)
      return {
        revision: Number(response.headers.get('x-kofa-revision')),
        document: (await response.json()) as unknown,
      }
    },
    async saveDeck(deckId: string, document: unknown, expected: number) {
      const response = await call(`decks/${deckId}?expected=${expected}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(document),
      })
      return ((await response.json()) as { revision: number }).revision
    },
    async deleteDeck(deckId: string) {
      await call(`decks/${deckId}`, { method: 'DELETE' })
    },
    async readAsset(assetId: string) {
      const response = await call(`assets/${assetId}`)
      return {
        bytes: new Uint8Array(await response.arrayBuffer()),
        mime: response.headers.get('content-type') ?? '',
        width: Number(response.headers.get('x-kofa-width')),
        height: Number(response.headers.get('x-kofa-height')),
      }
    },
    async saveAsset(assetId: string, asset: StoredAsset) {
      await call(`assets/${assetId}?width=${asset.width}&height=${asset.height}`, {
        method: 'PUT',
        headers: { 'Content-Type': asset.mime },
        body: new Blob([new Uint8Array(asset.bytes)]),
      })
    },
  }
}
