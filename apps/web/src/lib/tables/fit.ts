import {
  layoutTable,
  updateNodeDeep,
  walkNodes,
  type PresentationDocument,
  type TableNode,
} from '@kofa/engine'
import { tableMeasureFor } from './measure'

const tableNodes = (document: PresentationDocument) =>
  document.slides.flatMap((slide) =>
    [...walkNodes(slide.root)]
      .map((entry) => entry.node)
      .filter((node): node is TableNode => node.type === 'table'),
  )

/** A table's laid-out height: rows grow to fit their text (ADR 0020). */
export function fittedTableHeight(node: TableNode) {
  const { width, height } = node.transform
  return (
    Math.round(layoutTable(node, { width, height }, tableMeasureFor).height * 100) / 100
  )
}

/**
 * Keeps each changed table's stored height equal to its laid-out height, so
 * selection, hit testing and groups match what is drawn. Tables that kept
 * their identity are skipped, so this is cheap on every commit.
 */
export function fitChangedTables(
  next: PresentationDocument,
  previous: PresentationDocument,
): PresentationDocument {
  if (next === previous) return next
  const unchanged = new Set<TableNode>(tableNodes(previous))
  let fitted = next
  for (const node of tableNodes(next)) {
    if (unchanged.has(node)) continue
    const height = fittedTableHeight(node)
    if (Math.abs(height - node.transform.height) < 0.01) continue
    fitted = updateNodeDeep(fitted, node.id, (current) =>
      current.type === 'table'
        ? { ...current, transform: { ...current.transform, height } }
        : current,
    )
  }
  return fitted
}
