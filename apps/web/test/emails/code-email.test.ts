import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))

test('every code email carries its code, a plain version and working pictures', async () => {
  // Node can't load JSX by itself, so Vite does, without the app's plugins.
  const vite = await createServer({
    root,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, ws: false },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    const { codeEmail } = (await vite.ssrLoadModule(
      '/src/emails/code-email.tsx',
    )) as typeof import('../../src/emails/code-email.tsx')
    const subjects = new Set<string>()
    for (const purpose of [
      'sign-in',
      'email-verification',
      'forget-password',
      'change-email',
    ] as const) {
      const email = await codeEmail('482913', purpose, 'https://kofa.test/')
      subjects.add(email.subject)
      assert.ok(!email.subject.includes('482913'), 'the code stays out of the subject')
      assert.match(email.text, /\n482913\n/)
      assert.match(email.html, />482913</, 'the code is one run of text')
      assert.match(email.html, /10 minutes/)
      for (const [, path] of email.html.matchAll(/src="https:\/\/kofa\.test([^"]+)"/g))
        assert.ok(existsSync(`${root}/public${path}`), `${path} exists`)
      assert.ok(!email.html.includes('kofa.test//'))
      // Gmail cuts off messages over 102 KB.
      assert.ok(email.html.length < 20_000)
    }
    assert.equal(subjects.size, 4)
  } finally {
    await vite.close()
  }
})
