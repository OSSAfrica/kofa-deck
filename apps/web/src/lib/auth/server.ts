import { env as workerEnv, waitUntil } from 'cloudflare:workers'
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth } from 'better-auth'
import { drizzle } from 'drizzle-orm/d1'
import { deleteAccountFiles, type Bucket } from '../cloud/api.ts'
import * as schema from '../../db/auth-schema.ts'
import { takeEmailCode } from './email-limits.ts'
import {
  authOptions,
  signInMethods,
  type AuthEnv,
  type SendCode,
  type SignInMethods,
} from './options.ts'

/** Server only: the Worker's bindings, all optional (ADR 0030). */
type Env = AuthEnv & {
  DB?: Parameters<typeof drizzle>[0]
  EMAIL?: {
    send(message: {
      from: { email: string; name: string }
      to: string
      subject: string
      text: string
      html: string
    }): Promise<unknown>
  }
  EMAIL_FROM?: string
  /** R2 bucket for presentations saved to accounts. */
  FILES?: Bucket
  /** The most all accounts together may store, in GB. */
  STORAGE_LIMIT_GB?: string
}
export const env = workerEnv as Env

function codeSender(): SendCode | undefined {
  const { EMAIL, EMAIL_FROM } = env
  if (EMAIL && EMAIL_FROM)
    return async ({ email, code, purpose }) => {
      // Loaded when needed, so other requests don't pay for the email design.
      const { codeEmail } = await import('../../emails/code-email.tsx')
      await EMAIL.send({
        from: { email: EMAIL_FROM, name: 'Kofa Deck' },
        to: email,
        ...(await codeEmail(code, purpose, env.BETTER_AUTH_URL ?? '')),
      })
    }
  // Local development: read the code in the terminal instead of an inbox.
  if (import.meta.env.DEV)
    return async ({ email, code, purpose }) =>
      console.info(`[kofa] ${purpose} code for ${email}: ${code}`)
  return undefined
}

export function availableSignInMethods(): SignInMethods {
  if (!env.DB) return { social: [], email: false }
  return signInMethods(env, Boolean(codeSender()))
}

function createAuth(database: NonNullable<Env['DB']>) {
  return betterAuth(
    authOptions({
      env,
      // D1 has no interactive transactions, so the adapter's stay off.
      database: drizzleAdapter(drizzle(database), { provider: 'sqlite', schema }),
      sendCode: codeSender(),
      takeCode: (email) => takeEmailCode(drizzle(database), email),
      runInBackground: waitUntil,
      beforeDeleteUser: async (userId) => {
        if (env.FILES) await deleteAccountFiles(env.FILES, userId)
      },
    }),
  )
}

let auth: ReturnType<typeof createAuth> | undefined

/** The auth server, or null when this deployment has no accounts set up. */
export function getAuth() {
  const { social, email } = availableSignInMethods()
  if (!env.DB || (social.length === 0 && !email)) return null
  return (auth ??= createAuth(env.DB))
}
