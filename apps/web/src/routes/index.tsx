import { createFileRoute } from '@tanstack/react-router'
import { DeckLibrary } from '@/components/home/deck-library'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'Kofa Deck · Your decks' },
      { property: 'og:url', content: 'https://kofadeck.ossafrica.org/' },
    ],
    links: [{ rel: 'canonical', href: 'https://kofadeck.ossafrica.org/' }],
  }),
  component: DeckLibrary,
})
