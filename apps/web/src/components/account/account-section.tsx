import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/react/alert-dialog'
import { Button } from '@/components/ui/button'
import { forgetAccount } from '@/lib/cloud/cloud-store'
import { authClient, useSignInMethods } from '@/lib/auth/client'

/** Settings → Account. Absent on deployments without accounts. */
export function AccountSection() {
  const methods = useSignInMethods()
  if (methods.state !== 'ready') return null
  return (
    <section id="account" aria-labelledby="account-title" className="scroll-mt-8">
      <div className="mb-4">
        <h2 id="account-title" className="text-xl font-semibold">
          Account
        </h2>
        <p className="mt-1 text-sm text-foreground-secondary">
          Optional. Only presentations you choose to save to your account are uploaded.
        </p>
      </div>
      <div className="rounded-xl border border-border bg-surface p-5">
        <AccountDetails />
      </div>
    </section>
  )
}

function AccountDetails() {
  const { data, isPending } = authClient.useSession()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  if (isPending) return <p className="text-sm text-foreground-secondary">Loading…</p>
  if (!data)
    return (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm">You’re not signed in.</p>
        <Button asChild>
          <Link to="/sign-in">Sign in</Link>
        </Button>
      </div>
    )

  const signOut = async () => {
    setBusy(true)
    setProblem(null)
    const { error } = await authClient.signOut()
    setBusy(false)
    if (error) setProblem('You couldn’t be signed out. Try again.')
  }
  const remove = async () => {
    setBusy(true)
    setProblem(null)
    const { error } = await authClient.deleteUser()
    if (!error) forgetAccount(data.user.id)
    setBusy(false)
    setConfirming(false)
    if (error)
      setProblem(
        'Your account couldn’t be deleted. Sign out, sign in again, then try once more.',
      )
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">
            {data.user.name || data.user.email}
          </p>
          {data.user.name && (
            <p className="mt-1 truncate text-sm text-foreground-secondary">
              {data.user.email}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={busy} onClick={() => void signOut()}>
            Sign out
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => setConfirming(true)}>
            Delete account
          </Button>
        </div>
      </div>
      {problem && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {problem}
        </p>
      )}
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogBackdrop className="fixed inset-0 z-40 bg-black/40" />
        <AlertDialogContent className="fixed left-1/2 top-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-xl">
          <AlertDialogTitle className="text-lg font-semibold">
            Delete your account?
          </AlertDialogTitle>
          <AlertDialogDescription className="mt-2 text-sm text-foreground-secondary">
            Your sign-in details and everything saved to your account are deleted for
            good. Presentations on this device stay where they are.
          </AlertDialogDescription>
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialogClose render={<Button variant="outline" />}>
              Cancel
            </AlertDialogClose>
            <Button disabled={busy} onClick={() => void remove()}>
              Delete account
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
