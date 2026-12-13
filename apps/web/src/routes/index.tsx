import { createFileRoute } from '@tanstack/react-router'
import { DeckLibrary } from '@/components/home/deck-library'

export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: 'Kofa Deck · Your decks' }] }),
  component: DeckLibrary,
})
