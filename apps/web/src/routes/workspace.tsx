import { createFileRoute, redirect } from '@tanstack/react-router'
import { SAMPLE_DECK_ID } from '@/lib/decks/library'

/** The editor used to live here with one built-in deck (ADR 0013); old links open that deck. */
export const Route = createFileRoute('/workspace')({
  beforeLoad: () => {
    throw redirect({ to: '/deck/$deckId', params: { deckId: SAMPLE_DECK_ID } })
  },
})
