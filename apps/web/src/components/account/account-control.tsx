import { Link } from '@tanstack/react-router'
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
      className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {label.trim().charAt(0).toUpperCase()}
    </Link>
  )
}
