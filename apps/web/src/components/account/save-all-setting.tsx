import { useCallback, useEffect, useState } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { TextButton } from '@/components/ui/text-button'
import { authClient } from '@/lib/auth/client'
import {
  cloudErrorMessage,
  cloudMessage,
  decksToSave,
  loadCloudLinks,
  noteAccount,
  saveAllOnThisDevice,
  syncAccount,
  useCloudStore,
} from '@/lib/cloud/cloud-store'

type Choice = 'off' | 'device' | 'everywhere'

const CHOICES: Record<Choice, { label: string; explains: string }> = {
  off: {
    label: 'Off',
    explains: 'Only presentations you choose on Home are saved to your account.',
  },
  device: {
    label: 'This device',
    explains: 'Every presentation on this device is saved to your account.',
  },
  everywhere: {
    label: 'All my devices',
    explains:
      'Every presentation on any device you sign in on is saved to your account. On a shared computer, that includes other people’s presentations.',
  },
}

/** Settings → Account: save every presentation, not only chosen ones (ADR 0030). */
export function SaveAllSetting({
  user,
}: {
  user: { id: string; saveAll?: boolean | null }
}) {
  const { id: userId } = user
  const everywhere = Boolean(user.saveAll)
  const onThisDevice = useCloudStore((state) =>
    state.saveAll.thisDevice.includes(userId),
  )
  const choice: Choice = everywhere ? 'everywhere' : onThisDevice ? 'device' : 'off'
  /** Shown while the choice is being saved. */
  const [pending, setPending] = useState<Choice | null>(null)
  const shown = pending ?? choice
  const [problem, setProblem] = useState<string | null>(null)
  const [decks, setDecks] = useState<{ id: string; title: string }[]>()

  const sync = useCallback(async () => {
    setProblem(null)
    setDecks(await decksToSave().catch(() => []))
    await syncAccount(userId).catch((error: unknown) =>
      setProblem(cloudErrorMessage(error)),
    )
    setDecks(await decksToSave().catch(() => []))
  }, [userId])

  useEffect(() => {
    loadCloudLinks()
    noteAccount({ id: userId, saveAll: everywhere })
  }, [userId, everywhere])
  useEffect(() => {
    if (choice !== 'off') void sync()
  }, [choice, sync])

  // The account's own setting arrives a moment after it is saved.
  useEffect(() => {
    if (pending === choice) setPending(null)
  }, [pending, choice])

  const choose = async (next: Choice) => {
    setPending(next)
    setProblem(null)
    const { error } =
      (next === 'everywhere') === everywhere
        ? { error: null }
        : await authClient.updateUser({ saveAll: next === 'everywhere' })
    if (error) {
      setProblem('This couldn’t be changed. Check your connection.')
      setPending(null)
    } else saveAllOnThisDevice(userId, next === 'device')
  }

  return (
    <div className="mt-5 border-t border-border pt-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 id="save-all-title" className="text-sm font-medium">
            Save all presentations to my account
          </h3>
          <p
            id="save-all-description"
            className="mt-1 max-w-md text-sm text-foreground-secondary"
          >
            {CHOICES[shown].explains}
          </p>
        </div>
        <Select
          value={shown}
          disabled={pending !== null}
          onValueChange={(value) => void choose(value as Choice)}
        >
          <SelectTrigger
            aria-labelledby="save-all-title"
            aria-describedby="save-all-description"
            className="min-h-11 w-full shrink-0 text-sm sm:w-48"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(CHOICES).map(([value, { label }]) => (
              <SelectItem key={value} value={value} className="py-2.5 text-sm">
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div aria-live="polite" className="text-sm">
        {problem && <p className="mt-3 text-destructive">{problem}</p>}
        {choice !== 'off' && !problem && decks && (
          <Progress userId={userId} decks={decks} onRetry={sync} />
        )}
      </div>
    </div>
  )
}

function Progress({
  userId,
  decks,
  onRetry,
}: {
  userId: string
  decks: { id: string; title: string }[]
  onRetry: () => Promise<void>
}) {
  const links = useCloudStore((state) => state.links)
  const status = useCloudStore((state) => state.status)
  const keptOut = useCloudStore((state) => state.saveAll.keptOut[userId])
  const wanted = decks.filter(({ id }) => !keptOut?.includes(id) || links[id])
  const saved = wanted.filter(({ id }) => links[id]?.userId === userId).length
  const failed = wanted.flatMap(({ id, title }) => {
    const current = status[id]
    return current?.state === 'error' ? [{ id, title, code: current.code }] : []
  })
  const kept = decks.length - wanted.length
  return (
    <>
      <p className="mt-3">
        {wanted.length === 0
          ? 'No presentations to save yet.'
          : `${saved} of ${wanted.length} saved.`}
        {kept > 0 &&
          ` ${kept} ${kept === 1 ? 'stays' : 'stay'} on your devices because you removed ${kept === 1 ? 'it' : 'them'} from your account.`}
      </p>
      {failed.length > 0 && (
        <>
          <ul className="mt-2 space-y-1 text-foreground-secondary">
            {failed.slice(0, 5).map(({ id, title, code }) => (
              <li key={id}>
                <span className="font-medium text-foreground">
                  {title || 'Untitled'}:
                </span>{' '}
                {cloudMessage(code)}
              </li>
            ))}
            {failed.length > 5 && <li>And {failed.length - 5} more.</li>}
          </ul>
          <TextButton className="mt-1" onClick={() => void onRetry()}>
            Try again
          </TextButton>
        </>
      )}
    </>
  )
}
