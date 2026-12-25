import { createFileRoute } from '@tanstack/react-router'
import { SignInPage } from '@/components/account/sign-in-page'

export const Route = createFileRoute('/sign-in')({
  // A provider sends people back with `?error=` when signing in failed.
  validateSearch: (search: Record<string, unknown>): { error?: string } =>
    typeof search.error === 'string' ? { error: search.error } : {},
  head: () => ({ meta: [{ title: 'Sign in · Kofa Deck' }] }),
  component: SignInRoute,
})

function SignInRoute() {
  return <SignInPage failed={Boolean(Route.useSearch().error)} />
}
