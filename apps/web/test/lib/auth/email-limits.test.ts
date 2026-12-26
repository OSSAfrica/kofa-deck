import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { betterAuth } from 'better-auth'
import { drizzle } from 'drizzle-orm/d1'
import {
  EMAIL_LIMITS,
  takeEmailCode,
  type CodeRefusal,
} from '../../../src/lib/auth/email-limits.ts'
import { authOptions } from '../../../src/lib/auth/options.ts'

const HOUR = 60 * 60 * 1000
const NOW = Date.UTC(2027, 0, 4, 10, 30)

function testDatabase() {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(
    readFileSync(
      new URL('../../../drizzle/0003_email_limits.sql', import.meta.url),
      'utf8',
    ),
  )
  const prepare = (query: string) => ({
    bind: (...values: string[]) => ({
      run: async () => ({ results: sqlite.prepare(query).all(...values) }),
      raw: async () => {
        const statement = sqlite.prepare(query)
        statement.setReturnArrays(true)
        return statement.all(...values)
      },
    }),
  })
  return {
    sqlite,
    db: drizzle({ prepare } as unknown as Parameters<typeof drizzle>[0]),
  }
}

test('an address gets a few codes an hour, however it is typed', async () => {
  const { db, sqlite } = testDatabase()
  for (let sent = 0; sent < EMAIL_LIMITS.perAddressPerHour; sent++)
    assert.equal(
      await takeEmailCode(db, sent % 2 ? 'Ama@x.test ' : 'ama@x.test', NOW),
      undefined,
    )
  assert.equal(await takeEmailCode(db, 'ama@x.test', NOW), 'TOO_MANY_CODES')
  assert.equal(await takeEmailCode(db, 'kofi@x.test', NOW), undefined)
  assert.equal(await takeEmailCode(db, 'ama@x.test', NOW + HOUR), undefined)
  const keys = sqlite.prepare('select key from email_count').all()
  assert.ok(!JSON.stringify(keys).includes('x.test'), 'addresses are not stored')
})

test('the site stops at its daily limit and starts again the next day', async () => {
  const { db, sqlite } = testDatabase()
  const results = await Promise.all(
    Array.from({ length: EMAIL_LIMITS.perSitePerDay + 5 }, (_, person) =>
      takeEmailCode(db, `person${person}@x.test`, NOW),
    ),
  )
  assert.deepEqual(results.filter(Boolean), Array(5).fill('TOO_MANY_CODES_TODAY'))
  assert.equal(await takeEmailCode(db, 'late@x.test', NOW + 24 * HOUR), undefined)
  const { rows } = sqlite.prepare('select count(*) as rows from email_count').get() as {
    rows: number
  }
  assert.equal(rows, 2, 'old counts are removed')
})

test('a refused request sends nothing and says why', async () => {
  const sent: string[] = []
  let refusal: CodeRefusal | undefined
  const auth = betterAuth({
    ...authOptions({
      env: { BETTER_AUTH_URL: 'https://kofa.test', BETTER_AUTH_SECRET: 'x'.repeat(32) },
      database: undefined,
      sendCode: async ({ email }) => void sent.push(email),
      takeCode: async () => refusal,
    }),
    rateLimit: { enabled: false },
  })
  const post = (path: string, body: object) =>
    auth.handler(
      new Request(`https://kofa.test/api/auth${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://kofa.test' },
        body: JSON.stringify(body),
      }),
    )
  const email = 'ama@x.test'
  const code = { email, type: 'sign-in' }
  assert.equal((await post('/email-otp/send-verification-otp', code)).status, 200)
  assert.deepEqual(sent, [email])
  refusal = 'TOO_MANY_CODES_TODAY'
  for (const [path, body] of [
    ['/email-otp/send-verification-otp', code],
    ['/email-otp/request-password-reset', { email }],
    ['/sign-up/email', { email, name: 'Ama', password: 'long enough password' }],
  ] as const) {
    const refused = await post(path, body)
    assert.equal(refused.status, 429, path)
    assert.equal((await refused.json()).code, refusal, path)
  }
  assert.deepEqual(sent, [email])
})
