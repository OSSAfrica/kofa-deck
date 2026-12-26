import type { BetterAuthOptions } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { emailOTP } from 'better-auth/plugins'
import type { CodeRefusal } from './email-limits.ts'
import { isOwnPicture } from './picture.ts'

/** What a deployment can set. Anything missing turns that sign-in method off. */
export type AuthEnv = {
  /** The site's own address, such as https://kofadeck.ossafrica.org. */
  BETTER_AUTH_URL?: string
  BETTER_AUTH_SECRET?: string
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  GITHUB_CLIENT_ID?: string
  GITHUB_CLIENT_SECRET?: string
  MICROSOFT_CLIENT_ID?: string
  MICROSOFT_CLIENT_SECRET?: string
}

export const SOCIAL_PROVIDERS = ['google', 'microsoft', 'github'] as const
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number]

export type SignInMethods = { social: SocialProvider[]; email: boolean }
/** What the app may show; `cloud` is saving presentations to an account. */
export type AccountFeatures = SignInMethods & { cloud: boolean }

export type CodePurpose =
  | 'sign-in'
  | 'email-verification'
  | 'forget-password'
  | 'change-email'
export type SendCode = (message: {
  email: string
  code: string
  purpose: CodePurpose
}) => Promise<void>

/** The requests in which a person can send their own picture. */
const SETS_PICTURE = ['/sign-up/email', '/update-user']

/** The requests that make the server email a code. */
const SENDS_CODE = [
  '/sign-up/email',
  '/email-otp/send-verification-otp',
  '/email-otp/request-password-reset',
  '/forget-password/email-otp',
]

function credentials(env: AuthEnv, provider: SocialProvider) {
  const prefix = provider.toUpperCase() as Uppercase<SocialProvider>
  const clientId = env[`${prefix}_CLIENT_ID`]
  const clientSecret = env[`${prefix}_CLIENT_SECRET`]
  return clientId && clientSecret ? { clientId, clientSecret } : undefined
}

export function signInMethods(env: AuthEnv, canSendEmail: boolean): SignInMethods {
  if (!env.BETTER_AUTH_SECRET || !env.BETTER_AUTH_URL)
    return { social: [], email: false }
  return {
    social: SOCIAL_PROVIDERS.filter((provider) => credentials(env, provider)),
    email: canSendEmail,
  }
}

/**
 * Better Auth settings (ADR 0030). Free of Cloudflare imports so tests can run
 * it. Emails always carry a short code, never a link, for signing in,
 * confirming an address and resetting a password.
 */
export function authOptions({
  env,
  database,
  sendCode,
  takeCode,
  runInBackground,
  beforeDeleteUser,
}: {
  env: AuthEnv
  database: BetterAuthOptions['database']
  /** Absent when this deployment can't send email. */
  sendCode?: SendCode
  /** Counts a code about to be sent, or says why it can't be. */
  takeCode?: (email: string) => Promise<CodeRefusal | undefined>
  runInBackground?: (task: Promise<unknown>) => void
  /** Removes what the account stored elsewhere; if it fails, the account stays. */
  beforeDeleteUser?: (userId: string) => Promise<void>
}) {
  const google = credentials(env, 'google')
  const github = credentials(env, 'github')
  const microsoft = credentials(env, 'microsoft')
  return {
    appName: 'Kofa Deck',
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database,
    telemetry: { enabled: false },
    // Accounts join up only when both sides have a verified address. Microsoft
    // doesn't verify addresses for every tenant, so no provider is trusted blindly.
    account: { accountLinking: { enabled: true } },
    user: {
      additionalFields: {
        saveAll: { type: 'boolean' as const, required: false, defaultValue: false },
      },
      deleteUser: {
        enabled: true,
        beforeDelete: async ({ id }: { id: string }) => beforeDeleteUser?.(id),
      },
    },
    emailAndPassword: {
      enabled: Boolean(sendCode),
      requireEmailVerification: true,
      minPasswordLength: 10,
      revokeSessionsOnPasswordReset: true,
    },
    emailVerification: { autoSignInAfterVerification: true },
    socialProviders: {
      ...(google ? { google: { ...google, prompt: 'select_account' as const } } : {}),
      ...(github ? { github } : {}),
      ...(microsoft
        ? {
            microsoft: {
              ...microsoft,
              tenantId: 'common',
              prompt: 'select_account' as const,
              // Microsoft sends the photo as a large data URL; don't store it.
              mapProfileToUser: () => ({ image: undefined }),
            },
          }
        : {}),
    },
    rateLimit: {
      enabled: true,
      storage: 'database' as const,
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-up/email': { window: 60, max: 5 },
        '/sign-in/email-otp': { window: 60, max: 5 },
        '/email-otp/*': { window: 60, max: 5 },
      },
    },
    hooks: {
      // Before the request runs, so a refused one doesn't replace a working code.
      before: createAuthMiddleware(async ({ path, body }) => {
        const image: unknown = body?.image
        if (SETS_PICTURE.includes(path) && image != null && !isOwnPicture(image))
          throw new APIError('BAD_REQUEST', { code: 'INVALID_PICTURE' })
        if (!takeCode || !SENDS_CODE.includes(path)) return
        if (typeof body?.email !== 'string') return
        const refusal = await takeCode(body.email)
        if (refusal) throw new APIError('TOO_MANY_REQUESTS', { code: refusal })
      }),
    },
    advanced: {
      // Cloudflare sets this itself, so visitors can't choose their own address.
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
      ...(runInBackground ? { backgroundTasks: { handler: runInBackground } } : {}),
    },
    plugins: sendCode
      ? [
          emailOTP({
            otpLength: 6,
            expiresIn: 600,
            allowedAttempts: 3,
            storeOTP: 'hashed',
            sendVerificationOnSignUp: true,
            overrideDefaultEmailVerification: true,
            sendVerificationOTP: ({ email, otp, type }) =>
              sendCode({ email, code: otp, purpose: type }),
          }),
        ]
      : [],
  } satisfies BetterAuthOptions
}
