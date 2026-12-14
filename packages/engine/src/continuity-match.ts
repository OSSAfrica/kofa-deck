import type { LeafNode } from './scene-graph.ts'

/**
 * Automatic continuity matching (ADR 0021): pairs layers on two slides that
 * are evidently the same thing, for Smart move. Explicit links are paired
 * before this runs; it only sees the layers still unpaired. Pure.
 */

export type ContinuityMatchMode = 'auto' | 'manual'

export type ContinuityMatchReason =
  | 'linked'
  | 'same-text'
  | 'same-picture'
  | 'same-table'
  | 'same-chart'
  | 'same-name'
  | 'same-shape'

export type AutoMatch = { from: LeafNode; to: LeafNode; reason: ContinuityMatchReason }

const normalizeText = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()

/** What a layer shows, when two layers showing it are the same thing; null if empty. */
function contentKey(
  node: LeafNode,
): { key: string; reason: ContinuityMatchReason } | null {
  switch (node.type) {
    case 'text':
    case 'sticky': {
      const text = normalizeText(node.text)
      return text ? { key: `${node.type}:${text}`, reason: 'same-text' } : null
    }
    case 'image':
      return { key: `image:${node.assetId}`, reason: 'same-picture' }
    case 'table': {
      const filled = node.cells.some((row) => row.some((cell) => cell.trim()))
      return filled
        ? { key: `table:${JSON.stringify(node.cells)}`, reason: 'same-table' }
        : null
    }
    case 'chart':
      return {
        key: `chart:${JSON.stringify([node.chartType, node.categories, node.series])}`,
        reason: 'same-chart',
      }
    default:
      return null
  }
}

/** Shape geometry and fill, for shapes that are otherwise unnamed. */
function shapeKey(node: LeafNode) {
  return node.type === 'shape'
    ? `${node.geometry ?? 'rectangle'}:${typeof node.fill === 'string' ? node.fill.toLowerCase() : JSON.stringify(node.fill)}`
    : null
}

const nameKey = (node: LeafNode) => `${node.type}:${node.name.trim().toLowerCase()}`

/** Names that occur once among their kind of layer. */
function uniqueNames(leaves: readonly LeafNode[]) {
  const counts = new Map<string, number>()
  for (const node of leaves) {
    if (!node.name.trim()) continue
    counts.set(nameKey(node), (counts.get(nameKey(node)) ?? 0) + 1)
  }
  return new Set([...counts].filter(([, count]) => count === 1).map(([key]) => key))
}

const center = (node: LeafNode) => ({
  x: node.transform.x + node.transform.width / 2,
  y: node.transform.y + node.transform.height / 2,
})

const STRENGTH: Record<Exclude<ContinuityMatchReason, 'linked'>, number> = {
  'same-text': 3,
  'same-picture': 3,
  'same-table': 3,
  'same-chart': 3,
  'same-name': 2,
  'same-shape': 1,
}

/**
 * Pairs unlinked layers by what they evidently are. The strongest pairs are
 * taken first, ties go to the nearest layer, and each layer pairs once.
 */
export function autoMatchLeaves(
  fromLeaves: readonly LeafNode[],
  toLeaves: readonly LeafNode[],
): AutoMatch[] {
  const fromNames = uniqueNames(fromLeaves)
  const toNames = uniqueNames(toLeaves)
  const candidates: (AutoMatch & { strength: number; distance: number })[] = []

  for (const from of fromLeaves) {
    if (!from.visible) continue
    const fromContent = contentKey(from)
    const fromShape = shapeKey(from)
    for (const to of toLeaves) {
      if (!to.visible || to.type !== from.type) continue
      let reason: Exclude<ContinuityMatchReason, 'linked'> | null = null
      const toContent = contentKey(to)
      if (fromContent && toContent && fromContent.key === toContent.key) {
        reason = fromContent.reason as Exclude<ContinuityMatchReason, 'linked'>
      } else if (
        nameKey(from) === nameKey(to) &&
        fromNames.has(nameKey(from)) &&
        toNames.has(nameKey(to))
      ) {
        reason = 'same-name'
      } else if (fromShape && fromShape === shapeKey(to)) {
        reason = 'same-shape'
      }
      if (!reason) continue
      const a = center(from)
      const b = center(to)
      candidates.push({
        from,
        to,
        reason,
        strength: STRENGTH[reason],
        distance: Math.hypot(a.x - b.x, a.y - b.y),
      })
    }
  }

  candidates.sort((a, b) => b.strength - a.strength || a.distance - b.distance)
  const usedFrom = new Set<LeafNode>()
  const usedTo = new Set<LeafNode>()
  const matches: AutoMatch[] = []
  for (const candidate of candidates) {
    if (usedFrom.has(candidate.from) || usedTo.has(candidate.to)) continue
    usedFrom.add(candidate.from)
    usedTo.add(candidate.to)
    matches.push({ from: candidate.from, to: candidate.to, reason: candidate.reason })
  }
  return matches
}
