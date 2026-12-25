import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const SOURCE = readFileSync(
  new URL('../../../public/sw.js', import.meta.url),
  'utf8',
).replace('NAVIGATION_TIMEOUT_MS = 4000', 'NAVIGATION_TIMEOUT_MS = 20')

/** Opens `/sign-in` through the real worker, with this network and cached page. */
async function visit(network: () => Promise<Response>, cached?: string) {
  const saved = new Map<string, Response>()
  if (cached) saved.set('/sign-in', new Response(cached))
  const handlers: Record<string, (event: unknown) => void> = {}
  const self = {
    location: { origin: 'https://kofa.test' },
    addEventListener: (type: string, handler: (event: unknown) => void) => {
      handlers[type] = handler
    },
  }
  const caches = {
    open: async () => ({
      match: async (key: string) => saved.get(key),
      put: async (key: string, response: Response) => void saved.set(key, response),
    }),
  }
  vm.runInNewContext(SOURCE, {
    self,
    caches,
    fetch: network,
    Response,
    URL,
    setTimeout,
    clearTimeout,
  })
  let answer: Promise<Response> | undefined
  handlers.fetch!({
    request: { method: 'GET', mode: 'navigate', url: 'https://kofa.test/sign-in' },
    respondWith: (response: Promise<Response>) => (answer = response),
  })
  const response = await answer!
  return { status: response.status, text: await response.text(), saved }
}

const after = (ms: number) => () =>
  new Promise<Response>((resolve) =>
    setTimeout(() => resolve(new Response('live')), ms),
  )
const offline = () => Promise.reject(new Error('offline'))

test('a slow first visit waits for the page instead of saying offline', async () => {
  const { status, text, saved } = await visit(after(80))
  assert.deepEqual([status, text], [200, 'live'])
  assert.ok(saved.has('/sign-in'))
})

test('a slow later visit shows the saved page', async () => {
  assert.equal((await visit(after(80), 'saved')).text, 'saved')
})

test('a quick visit shows the live page', async () => {
  assert.equal((await visit(after(0), 'saved')).text, 'live')
})

test('offline shows the saved page, or says so when there is none', async () => {
  assert.equal((await visit(offline, 'saved')).text, 'saved')
  const { status, text } = await visit(offline)
  assert.equal(status, 503)
  assert.match(text, /You're offline/)
})
