import {
  layoutTable,
  scaleTableRows,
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
  const before = new Map(tableNodes(previous).map((node) => [node.id, node]))
  let fitted = next
  for (const node of tableNodes(next)) {
    const old = before.get(node.id)
    if (old === node) continue
    let table = node
    // The box was resized and the rows have stored heights: scale the rows
    // with it, from the height they were drawn at.
    if (
      old &&
      node.rowHeights &&
      node.rowHeights === old.rowHeights &&
      node.transform.height !== old.transform.height
    ) {
      table = scaleTableRows(node, fittedTableHeight(old), node.transform.height)
    }
    const height = fittedTableHeight(table)
    if (table === node && Math.abs(height - node.transform.height) < 0.01) continue
    const update = { ...table, transform: { ...table.transform, height } }
    fitted = updateNodeDeep(fitted, node.id, (current) =>
      current.type === 'table' ? update : current,
    )
  }
  return fitted
}
