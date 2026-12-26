import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { KofaLogo } from '@/components/brand/kofa-logo'
import { Button } from '@/components/ui/button'
import { CodeInput } from '@/components/ui/code-input'
import { Input } from '@/components/ui/input'
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton'
import { authClient, authErrorMessage, useSignInMethods } from '@/lib/auth/client'
import type { SignInMethods, SocialProvider } from '@/lib/auth/options'

const PROVIDER_NAMES: Record<SocialProvider, string> = {
  google: 'Google',
  microsoft: 'Microsoft',
  github: 'GitHub',
}

/** `code` steps wait for the six digits that were just emailed. */
type Step = 'email' | 'password' | 'create' | 'forgot' | 'code' | 'confirm' | 'reset'

const TITLES: Record<Step, string> = {
  email: 'Sign in to Kofa',
  password: 'Sign in to Kofa',
  create: 'Create your account',
  forgot: 'Reset your password',
  code: 'Check your email',
  confirm: 'Confirm your email',
  reset: 'Choose a new password',
}
const SUBMIT: Record<Step, string> = {
  email: 'Email me a code',
  password: 'Sign in',
  create: 'Create account',
  forgot: 'Email me a code',
  code: 'Sign in',
  confirm: 'Confirm',
  reset: 'Save password',
}

/** Refusals of the code itself, rather than of a password or a request to send one. */
const CODE_REFUSED = ['INVALID_OTP', 'OTP_EXPIRED', 'TOO_MANY_ATTEMPTS']

type Result = { error: { code?: string; status?: number } | null }

export function SignInPage({ failed }: { failed: boolean }) {
  const methods = useSignInMethods()
  return (
    <main className="grid min-h-svh place-items-center bg-background px-5 py-10 text-foreground">
      <div className="w-full max-w-sm">
        <Link to="/" aria-label="Kofa Deck home" className="mb-8 inline-flex">
          <KofaLogo />
        </Link>
        {methods.state === 'loading' && (
          <SkeletonRegion label="Loading sign-in" className="space-y-4">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </SkeletonRegion>
        )}
        {(methods.state === 'none' || methods.state === 'unavailable') && (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">
              {methods.state === 'none'
                ? 'Accounts aren’t set up here'
                : 'Sign-in isn’t available right now'}
            </h1>
            <p className="mt-2 text-sm text-foreground-secondary">
              You can keep using Kofa. Your presentations are on this device.
            </p>
            <Button asChild className="mt-6">
              <Link to="/">Go to your presentations</Link>
            </Button>
          </>
        )}
        {methods.state === 'ready' && (
          <SignInForm methods={methods.methods} failed={failed} />
        )}
      </div>
    </main>
  )
}

function SignInForm({ methods, failed }: { methods: SignInMethods; failed: boolean }) {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(
    failed ? 'That sign-in didn’t finish. Try again, or choose another way.' : null,
  )
  const [notice, setNotice] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [refused, setRefused] = useState(false)
  /** Codes refused so far; the boxes react to each one. */
  const [rejections, setRejections] = useState(0)
  const form = useRef<HTMLFormElement>(null)

  const go = (next: Step) => {
    setProblem(null)
    setNotice(null)
    setCode('')
    setRefused(false)
    setStep(next)
  }
  /** Runs a request; reports a failure and returns whether it worked. */
  const attempt = async (request: Promise<Result>) => {
    setBusy(true)
    setProblem(null)
    setRefused(false)
    setNotice(null)
    const { error } = await request.catch((): Result => ({ error: {} }))
    setBusy(false)
    if (error?.code === 'EMAIL_NOT_VERIFIED') {
      go('confirm')
      return false
    }
    if (error) setProblem(authErrorMessage(error))
    if (error?.code && CODE_REFUSED.includes(error.code)) {
      setRefused(true)
      setRejections((count) => count + 1)
    }
    return !error
  }
  const home = () => void navigate({ to: '/' })
  const sendCode = () =>
    attempt(
      step === 'forgot' || step === 'reset'
        ? authClient.emailOtp.requestPasswordReset({ email })
        : authClient.emailOtp.sendVerificationOtp({
            email,
            type: step === 'confirm' ? 'email-verification' : 'sign-in',
          }),
    )

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const field = (name: string) => String(form.get(name) ?? '').trim()
    // Passwords are sent exactly as typed.
    const password = String(form.get('password') ?? '')
    const otp = field('code')
    switch (step) {
      case 'email':
        if (await sendCode()) go('code')
        return
      case 'forgot':
        if (await sendCode()) go('reset')
        return
      case 'password':
        if (await attempt(authClient.signIn.email({ email, password }))) home()
        return
      case 'create':
        if (
          await attempt(
            authClient.signUp.email({ email, password, name: field('name') }),
          )
        )
          go('confirm')
        return
      case 'code':
        if (await attempt(authClient.signIn.emailOtp({ email, otp }))) home()
        return
      case 'confirm':
        if (await attempt(authClient.emailOtp.verifyEmail({ email, otp }))) home()
        return
      case 'reset':
        if (
          await attempt(authClient.emailOtp.resetPassword({ email, otp, password }))
        ) {
          go('password')
          setNotice('Password saved. Sign in with it now.')
        }
    }
  }

  const social = (provider: SocialProvider) =>
    void attempt(
      authClient.signIn.social({
        provider,
        callbackURL: '/',
        errorCallbackURL: '/sign-in',
      }),
    )

  const waiting = step === 'code' || step === 'confirm' || step === 'reset'
  const choosing = step === 'email' || step === 'password' || step === 'create'
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{TITLES[step]}</h1>
      <p className="mt-2 text-sm text-foreground-secondary">
        {waiting
          ? `If ${email} can be used here, a six-digit code is on its way. It works for 10 minutes.`
          : 'Optional. Signing in doesn’t upload your presentations.'}
      </p>

      {choosing && methods.social.length > 0 && (
        <div className="mt-6 space-y-2">
          {methods.social.map((provider) => (
            <Button
              key={provider}
              type="button"
              variant="outline"
              className="h-11 w-full"
              disabled={busy}
              onClick={() => social(provider)}
            >
              Continue with {PROVIDER_NAMES[provider]}
            </Button>
          ))}
        </div>
      )}

      {methods.email && (
        <form
          key={step}
          ref={form}
          onSubmit={(event) => void submit(event)}
          className="mt-6 space-y-4"
        >
          {step === 'create' && <Field label="Name" name="name" autoComplete="name" />}
          {!waiting && (
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
            />
          )}
          {waiting && (
            <div>
              <label
                htmlFor="sign-in-code"
                className="mb-1.5 block text-sm font-medium"
              >
                Six-digit code
              </label>
              <CodeInput
                id="sign-in-code"
                name="code"
                value={code}
                onChange={(next) => {
                  setCode(next)
                  setProblem(null)
                  setRefused(false)
                }}
                // Choosing a new password still needs the field below.
                onComplete={
                  step === 'reset' ? undefined : () => form.current?.requestSubmit()
                }
                disabled={busy}
                invalid={refused}
                rejections={rejections}
                aria-describedby={refused ? 'sign-in-problem' : undefined}
                autoFocus
              />
            </div>
          )}
          {(step === 'password' || step === 'create' || step === 'reset') && (
            <Field
              label={step === 'reset' ? 'New password' : 'Password'}
              hint={step === 'password' ? undefined : 'At least 10 characters.'}
              name="password"
              type="password"
              minLength={step === 'password' ? undefined : 10}
              autoComplete={step === 'password' ? 'current-password' : 'new-password'}
            />
          )}
          <Button type="submit" className="h-11 w-full" disabled={busy}>
            {SUBMIT[step]}
          </Button>
        </form>
      )}

      <div aria-live="polite">
        {problem && (
          <p id="sign-in-problem" className="mt-4 text-sm text-destructive">
            {problem}
          </p>
        )}
        {notice && <p className="mt-4 text-sm">{notice}</p>}
      </div>

      {methods.email && (
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {step === 'email' && (
            <TextButton onClick={() => go('password')}>Use a password</TextButton>
          )}
          {step === 'password' && (
            <>
              <TextButton onClick={() => go('email')}>Email me a code</TextButton>
              <TextButton onClick={() => go('create')}>Create an account</TextButton>
              <TextButton onClick={() => go('forgot')}>Forgot password</TextButton>
            </>
          )}
          {(step === 'create' || step === 'forgot') && (
            <TextButton onClick={() => go('password')}>Back to sign in</TextButton>
          )}
          {waiting && (
            <>
              <TextButton
                disabled={busy}
                onClick={() =>
                  void sendCode().then((sent) => {
                    if (!sent) return
                    setCode('')
                    setNotice('New code sent.')
                  })
                }
              >
                Send a new code
              </TextButton>
              <TextButton onClick={() => go('email')}>Start again</TextButton>
            </>
          )}
        </div>
      )}
      <p className="mt-8 border-t border-border pt-5 text-sm">
        <Link to="/" className="text-foreground-muted underline underline-offset-4">
          Continue without an account
        </Link>
      </p>
    </>
  )
}

function Field({
  label,
  hint,
  name,
  ...props
}: { label: string; hint?: string; name: string } & React.ComponentProps<
  typeof Input
>) {
  const id = `sign-in-${name}`
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        name={name}
        required
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="h-11 px-3 text-base sm:text-sm"
        {...props}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-foreground-secondary">
          {hint}
        </p>
      )}
    </div>
  )
}

function TextButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="min-h-9 rounded text-foreground-muted underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
      {...props}
    />
  )
}
