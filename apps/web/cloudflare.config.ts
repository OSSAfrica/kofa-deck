import { existsSync } from 'node:fs'
import { loadEnvFile } from 'node:process'
import { bindings, defineConfig } from 'cf/config'

// `cf` doesn't pass this file on to the config. Variables already set win.
if (existsSync('.env.production')) loadEnvFile('.env.production')

const {
  CLOUDFLARE_ACCOUNT_ID,
  KOFA_D1_DATABASE_ID,
  KOFA_R2_BUCKET,
  KOFA_STORAGE_LIMIT_GB,
  KOFA_EMAIL_FROM,
  KOFA_SITE_URL,
  KOFA_SIGN_IN_PROVIDERS = '',
} = process.env

/** Names the database on your own machine; also used by `db:migrate:local`. */
const LOCAL_DATABASE_ID = '00000000-0000-4000-8000-000000000000'

const PROVIDERS = ['google', 'github', 'microsoft']

/** Accounts are optional (ADR 0030): a deployment without a database has none. */
function accountBindings(isLocal: boolean) {
  if (!isLocal && !KOFA_D1_DATABASE_ID) return {}
  const chosen = KOFA_SIGN_IN_PROVIDERS.split(',').map((name) => name.trim())
  const providers = PROVIDERS.filter((name) => isLocal || chosen.includes(name))
  const secrets = [
    'BETTER_AUTH_SECRET',
    ...providers.flatMap((name) => [
      `${name.toUpperCase()}_CLIENT_ID`,
      `${name.toUpperCase()}_CLIENT_SECRET`,
    ]),
  ]
  return {
    DB: bindings.d1({
      name: 'kofa-deck',
      id: isLocal ? LOCAL_DATABASE_ID : KOFA_D1_DATABASE_ID,
    }),
    BETTER_AUTH_URL: bindings.text(
      isLocal ? 'http://localhost:3000' : (KOFA_SITE_URL ?? ''),
    ),
    // Without a bucket, people can sign in but not save presentations.
    ...(isLocal || KOFA_R2_BUCKET
      ? { FILES: bindings.r2({ name: isLocal ? 'kofa-deck-local' : KOFA_R2_BUCKET }) }
      : {}),
    ...(KOFA_STORAGE_LIMIT_GB
      ? { STORAGE_LIMIT_GB: bindings.text(KOFA_STORAGE_LIMIT_GB) }
      : {}),
    ...Object.fromEntries(secrets.map((name) => [name, bindings.secret()])),
    ...(!isLocal && KOFA_EMAIL_FROM
      ? {
          EMAIL: bindings.sendEmail({ allowedSenderAddresses: [KOFA_EMAIL_FROM] }),
          EMAIL_FROM: bindings.text(KOFA_EMAIL_FROM),
        }
      : {}),
  }
}

export default defineConfig({
  // Unset, `cf` uses the logged-in account.
  accountId: CLOUDFLARE_ACCOUNT_ID,
  worker: ({ mode }) => ({
    name: 'kofa-deck',
    entrypoint: '@tanstack/react-start/server-entry',
    compatibilityDate: '2026-12-16',
    compatibilityFlags: ['nodejs_compat'],
    observability: {
      enabled: true,
      traces: { enabled: true },
    },
    env: accountBindings(mode === 'development'),
  }),
})
