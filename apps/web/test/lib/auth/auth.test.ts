import assert from 'node:assert/strict'
import test from 'node:test'
import { getAuthTables } from 'better-auth/db'
import { getTableColumns } from 'drizzle-orm'
import * as schema from '../../../src/db/auth-schema.ts'
import { authOptions, signInMethods } from '../../../src/lib/auth/options.ts'

const base = {
  BETTER_AUTH_URL: 'https://kofa.test',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
}
const sendCode = async () => {}

test('the tables have every field Better Auth uses', () => {
  const tables = getAuthTables(
    authOptions({ env: base, database: undefined, sendCode }),
  )
  for (const [name, table] of Object.entries(tables)) {
    const columns = getTableColumns(schema[name as keyof typeof schema])
    for (const [field, { required }] of Object.entries(table.fields)) {
      const column = columns[field as keyof typeof columns] as
        | { notNull: boolean }
        | undefined
      assert.ok(column, `${name}.${field} is missing`)
      assert.equal(column.notNull, required !== false, `${name}.${field} nullability`)
    }
  }
})

test('a method is offered only when it is fully configured', () => {
  assert.deepEqual(signInMethods({}, true), { social: [], email: false })
  assert.deepEqual(signInMethods({ ...base, GOOGLE_CLIENT_ID: 'id' }, false), {
    social: [],
    email: false,
  })
  assert.deepEqual(
    signInMethods(
      { ...base, GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'secret' },
      true,
    ),
    { social: ['github'], email: true },
  )
})

test('without email, passwords and codes are off', () => {
  const options = authOptions({ env: base, database: undefined })
  assert.equal(options.emailAndPassword.enabled, false)
  assert.deepEqual(options.plugins, [])
})
