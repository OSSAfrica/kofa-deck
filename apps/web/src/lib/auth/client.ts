import { useEffect, useState } from 'react'
import { emailOTPClient, inferAdditionalFields } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'
import type { AccountFeatures } from './options.ts'

export const authClient = createAuthClient({
  plugins: [
    emailOTPClient(),
    inferAdditionalFields({ user: { saveAll: { type: 'boolean', required: false } } }),
  ],
})

let methods: Promise<AccountFeatures> | undefined

/** Asked once per visit; a failure (offline, say) is asked again next time. */
function loadMethods() {
  methods ??= fetch('/api/account/methods')
    .then((response) => {
      if (!response.ok) throw new Error('Sign-in methods unavailable')
      return response.json() as Promise<AccountFeatures>
    })
    .catch((error: unknown) => {
      methods = undefined
      throw error
    })
  return methods
}

export type MethodsState =
  | { state: 'loading' }
  | { state: 'unavailable' }
  | { state: 'none' }
  | { state: 'ready'; methods: AccountFeatures }

/**
 * Runs after mount only, so pages render the same for everyone and the
 * offline copy never holds one person's account (ADR 0006).
 */
export function useSignInMethods(): MethodsState {
  const [value, setValue] = useState<MethodsState>({ state: 'loading' })
  useEffect(() => {
    let cancelled = false
    loadMethods().then(
      (found) => {
        if (cancelled) return
        setValue(
          found.email || found.social.length > 0
            ? { state: 'ready', methods: found }
            : { state: 'none' },
        )
      },
      () => !cancelled && setValue({ state: 'unavailable' }),
    )
    return () => {
      cancelled = true
    }
  }, [])
  return value
}

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'That email and password don’t match.',
  INVALID_OTP: 'That code isn’t right. Check it and try again.',
  OTP_EXPIRED: 'That code has expired. Ask for a new one.',
  TOO_MANY_ATTEMPTS: 'Too many tries with that code. Ask for a new one.',
  TOO_MANY_CODES:
    'We can’t send another code right now. Use the last one, or try again in an hour.',
  TOO_MANY_CODES_TODAY:
    'Kofa can’t email any more codes today. Try again tomorrow, or sign in another way.',
  PASSWORD_TOO_SHORT: 'Use at least 10 characters for your password.',
  PASSWORD_COMPROMISED: 'That password is known from a data breach. Choose another.',
}

export function authErrorMessage(error: { code?: string; status?: number }) {
  if (error.code?.startsWith('TOO_MANY_CODES')) return MESSAGES[error.code]!
  if (error.status === 429) return 'Too many tries. Wait a minute, then try again.'
  return (
    (error.code && MESSAGES[error.code]) ||
    'That didn’t work. Check your connection and try again.'
  )
}
