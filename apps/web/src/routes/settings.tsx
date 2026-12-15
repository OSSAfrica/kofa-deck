import { createFileRoute } from '@tanstack/react-router'
import { SettingsPage } from '@/components/settings/settings-page'

export const Route = createFileRoute('/settings')({
  validateSearch: (search: Record<string, unknown>): { deck?: string } =>
    typeof search.deck === 'string' && search.deck ? { deck: search.deck } : {},
  head: () => ({ meta: [{ title: 'Settings · Kofa Deck' }] }),
  component: SettingsRoute,
})

function SettingsRoute() {
  const { deck } = Route.useSearch()
  return <SettingsPage deckId={deck} />
}
