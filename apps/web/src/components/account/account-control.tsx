import { Link } from '@tanstack/react-router'
import { AccountAvatar } from '@/components/account/account-avatar'
import { Button } from '@/components/ui/button'
import { authClient, useSignInMethods } from '@/lib/auth/client'

/** Sign in, or the signed-in person, in the Home header. Hidden without accounts. */
export function AccountControl() {
  const methods = useSignInMethods()
  return methods.state === 'ready' ? <SessionControl /> : null
}

function SessionControl() {
  const { data, isPending } = authClient.useSession()
  if (isPending) return null
  if (!data)
    return (
      <Button asChild variant="outline">
        <Link to="/sign-in">Sign in</Link>
      </Button>
    )
  const label = data.user.name || data.user.email
  return (
    <Link
      to="/settings"
      hash="account"
      aria-label={`Account: ${label}`}
      title={label}
      className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <AccountAvatar user={data.user} size={36} />
    </Link>
  )
}
