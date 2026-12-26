import assert from 'node:assert/strict'
import test from 'node:test'
import { betterAuth } from 'better-auth'
import { authOptions } from '../../../src/lib/auth/options.ts'
import { isOwnPicture } from '../../../src/lib/auth/picture.ts'

const PICTURE = 'data:image/webp;base64,UklGRhoAAABXRUJQ'
const OTHERS = [
  'https://avatars.githubusercontent.com/u/1',
  'data:image/svg+xml;base64,PHN2Zz4=',
  `data:image/webp;base64,${'A'.repeat(40_000)}`,
  'data:image/webp;base64,"><script>',
]

test('only a small picture chosen in Kofa counts as your own', () => {
  assert.equal(isOwnPicture(PICTURE), true)
  for (const image of [...OTHERS, '', null, undefined])
    assert.equal(isOwnPicture(image), false)
})

test('the server refuses any other picture, and allows removing it', async () => {
  const auth = betterAuth(
    authOptions({
      env: { BETTER_AUTH_URL: 'https://kofa.test', BETTER_AUTH_SECRET: 'x'.repeat(32) },
      database: undefined,
      sendCode: async () => {},
    }),
  )
  const status = async (path: string, body: object) => {
    const request = new Request(`https://kofa.test/api/auth${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://kofa.test' },
      body: JSON.stringify(body),
    })
    return (await auth.handler(request)).status
  }
  for (const image of OTHERS) {
    assert.equal(await status('/update-user', { image }), 400)
    const person = {
      email: 'ama@x.test',
      name: 'Ama',
      password: 'long enough password',
    }
    assert.equal(await status('/sign-up/email', { ...person, image }), 400)
  }
  // Past the picture check, these stop only because nobody is signed in.
  assert.equal(await status('/update-user', { image: PICTURE }), 401)
  assert.equal(await status('/update-user', { image: null }), 401)
})
