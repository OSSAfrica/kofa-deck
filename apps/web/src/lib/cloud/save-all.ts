/**
 * "Save all presentations" (ADR 0030): who chose it, as far as this device
 * knows. `everywhere` mirrors the account's own setting, so the editor can use
 * it without asking the server.
 */
export type SaveAll = {
  /** The account last seen signed in here. */
  signedIn?: string
  /** Accounts that save everything on this device. */
  thisDevice: string[]
  /** Accounts that save everything on every device they sign in on. */
  everywhere: string[]
  /** Presentations taken out of an account, which must not go back by themselves. */
  keptOut: Record<string, string[]>
}

const KEY = 'kofa/cloud/save-all'
const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []

export function readSaveAll(storage: Pick<Storage, 'getItem'> | undefined): SaveAll {
  let value: Partial<Record<keyof SaveAll, unknown>> = {}
  try {
    value = (JSON.parse(storage?.getItem(KEY) ?? '{}') ?? {}) as typeof value
  } catch {
    // Unreadable: nothing is saved by itself.
  }
  const keptOut = Object.entries((value.keptOut ?? {}) as Record<string, unknown>)
  return {
    signedIn: typeof value.signedIn === 'string' ? value.signedIn : undefined,
    thisDevice: strings(value.thisDevice),
    everywhere: strings(value.everywhere),
    keptOut: Object.fromEntries(keptOut.map(([id, decks]) => [id, strings(decks)])),
  }
}

export function writeSaveAll(
  storage: Pick<Storage, 'setItem'> | undefined,
  value: SaveAll,
) {
  storage?.setItem(KEY, JSON.stringify(value))
}

const withItem = (items: string[], item: string, present: boolean) => [
  ...items.filter((other) => other !== item),
  ...(present ? [item] : []),
]

/** Records who is signed in, and what their account says. */
export function withAccount(
  state: SaveAll,
  user: { id: string; saveAll?: boolean | null } | null,
): SaveAll {
  if (!user) return { ...state, signedIn: undefined }
  return {
    ...state,
    signedIn: user.id,
    everywhere: withItem(state.everywhere, user.id, Boolean(user.saveAll)),
  }
}

export const withThisDevice = (state: SaveAll, userId: string, on: boolean) => ({
  ...state,
  thisDevice: withItem(state.thisDevice, userId, on),
})

export const withKeptOut = (
  state: SaveAll,
  userId: string,
  deckId: string,
  out: boolean,
): SaveAll => ({
  ...state,
  keptOut: {
    ...state.keptOut,
    [userId]: withItem(state.keptOut[userId] ?? [], deckId, out),
  },
})

/** Forgets an account that no longer exists. */
export function withoutAccount(state: SaveAll, userId: string): SaveAll {
  const { [userId]: _, ...keptOut } = state.keptOut
  return {
    signedIn: state.signedIn === userId ? undefined : state.signedIn,
    thisDevice: withItem(state.thisDevice, userId, false),
    everywhere: withItem(state.everywhere, userId, false),
    keptOut,
  }
}

/** The signed-in account, if it saves everything on this device. */
export const savesAllFor = ({ signedIn, thisDevice, everywhere }: SaveAll) =>
  signedIn && (thisDevice.includes(signedIn) || everywhere.includes(signedIn))
    ? signedIn
    : undefined

export const isKeptOut = (state: SaveAll, userId: string, deckId: string) =>
  Boolean(state.keptOut[userId]?.includes(deckId))
