import { createFileRoute } from '@tanstack/react-router'
import { PrintDeck } from '@/components/export/print-deck'

type ExportSearch = { print?: boolean }

/** PDF export (ADR 0016): the deck as print-ready pages, then the print dialog. */
export const Route = createFileRoute('/export/$deckId')({
  validateSearch: (search: Record<string, unknown>): ExportSearch =>
    // `?print=0` shows the pages without opening the dialog (previews, tests).
    search.print === '0' || search.print === 0 || search.print === false
      ? { print: false }
      : {},
  head: () => ({ meta: [{ title: 'Kofa Deck · Export' }] }),
  component: ExportRoute,
})

function ExportRoute() {
  const { deckId } = Route.useParams()
  const { print } = Route.useSearch()
  return <PrintDeck key={deckId} deckId={deckId} autoPrint={print !== false} />
}
