import { useCallback, useEffect, useRef, useState } from 'react'
import { authClient, useSignInMethods } from '@/lib/auth/client'
import {
  cloudErrorMessage,
  loadCloudLinks,
  noteAccount,
  syncAccount,
  useCloudStore,
} from '@/lib/cloud/cloud-store'
import type { RemoteDeck } from '@/lib/cloud/remote'

const MIN_GAP_MS = 10_000

export type CloudLibrary = {
  /** Set when someone is signed in and this site can store presentations. */
  userId: string | undefined
  isLinked: (deckId: string) => boolean
  /** In the account but not kept up to date on this device. */
  elsewhere: RemoteDeck[]
  problem: string | null
  sync: () => Promise<void>
}

/** The signed-in person's saved presentations, for Home. */
export function useCloudLibrary(onLibraryChanged: () => Promise<void>): CloudLibrary {
  const methods = useSignInMethods()
  const { data, isPending, error } = authClient.useSession()
  const available = methods.state === 'ready' && methods.methods.cloud
  const userId = available ? data?.user.id : undefined
  const saveAll = Boolean(data?.user.saveAll)
  const signedOut = !data && !isPending && !error
  const links = useCloudStore((state) => state.links)
  const [decks, setDecks] = useState<RemoteDeck[]>([])
  const [problem, setProblem] = useState<string | null>(null)
  const lastSync = useRef(0)

  const sync = useCallback(async () => {
    if (!userId) return
    lastSync.current = Date.now()
    try {
      const result = await syncAccount(userId)
      setDecks(result.decks)
      setProblem(null)
      if (result.changed) await onLibraryChanged()
    } catch (error) {
      setProblem(cloudErrorMessage(error))
    }
  }, [userId, onLibraryChanged])

  useEffect(() => {
    loadCloudLinks()
    // Offline, the last known answer stays.
    if (userId) noteAccount({ id: userId, saveAll })
    else if (signedOut) noteAccount(null)
    if (!userId) return setDecks([])
    void sync()
    const onFocus = () => {
      if (Date.now() - lastSync.current > MIN_GAP_MS) void sync()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [userId, saveAll, signedOut, sync])

  const isLinked = (deckId: string) =>
    Boolean(userId) && links[deckId]?.userId === userId
  return {
    userId,
    isLinked,
    elsewhere: decks.filter((deck) => !isLinked(deck.id)),
    problem: userId ? problem : null,
    sync,
  }
}
