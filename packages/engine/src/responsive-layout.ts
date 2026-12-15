import type {
  ResponsiveLayout,
  ResponsiveLayoutBreakpoint,
  SceneNode,
  Slide,
} from './index.ts'

export type ResponsiveSlideLayout = {
  width: number
  height: number
  root: SceneNode[]
}

function activeRules(layout: ResponsiveLayout, width: number) {
  return (layout.breakpoints ?? [])
    .filter((rule) => width >= rule.minWidth)
    .sort((a, b) => a.minWidth - b.minWidth)
    .reduce<ResponsiveLayoutBreakpoint>((active, rule) => ({ ...active, ...rule }), {
      minWidth: 0,
    })
}

function stackWidths(
  nodes: readonly SceneNode[],
  available: number,
  gap: number,
): number[] {
  const contentWidth = Math.max(0, available - gap * Math.max(0, nodes.length - 1))
  const widths = nodes.map((node) => node.transform.width)
  const minimums = nodes.map((node) => node.layoutItem?.minWidth ?? 0)
  const total = widths.reduce((sum, width) => sum + width, 0)
  if (total > contentWidth) {
    let excess = total - contentWidth
    const capacities = widths.map((width, index) =>
      Math.max(0, width - minimums[index]!),
    )
    const capacity = capacities.reduce((sum, item) => sum + item, 0)
    const shrink = Math.min(excess, capacity)
    for (let index = 0; index < widths.length; index += 1) {
      widths[index]! -= capacity > 0 ? (shrink * capacities[index]!) / capacity : 0
    }
    excess -= shrink
    if (excess > 0)
      return widths.map((width, index) => Math.max(minimums[index]!, width))
  } else if (total < contentWidth) {
    const grow = nodes.reduce((sum, node) => sum + (node.layoutItem?.grow ?? 0), 0)
    if (grow > 0) {
      const extra = contentWidth - total
      return widths.map(
        (width, index) =>
          width + (extra * (nodes[index]!.layoutItem?.grow ?? 0)) / grow,
      )
    }
  }
  return widths.map((width, index) => Math.max(minimums[index]!, width))
}

function layoutNodes(
  nodes: readonly SceneNode[],
  layout: ResponsiveLayout,
  width: number,
): { nodes: SceneNode[]; height: number } {
  const rules = activeRules(layout, width)
  const gap = rules.gap ?? layout.gap
  const padding = rules.padding ?? layout.padding ?? 0
  const innerWidth = Math.max(0, width - padding * 2)
  const isGrid = layout.type === 'grid'
  const direction = rules.direction ?? layout.direction ?? 'vertical'
  const columns = isGrid ? Math.max(1, rules.columns ?? layout.columns ?? 2) : 1
  const rows = isGrid ? Math.ceil(nodes.length / columns) : nodes.length
  const cellWidth = isGrid
    ? Math.max(0, (innerWidth - gap * (columns - 1)) / columns)
    : innerWidth
  const widths = isGrid
    ? nodes.map(() => cellWidth)
    : direction === 'horizontal'
      ? stackWidths(nodes, innerWidth, gap)
      : nodes.map(() => innerWidth)

  const sizedNodes = nodes.map((node, index) => {
    const itemWidth = Math.max(node.layoutItem?.minWidth ?? 0, widths[index]!)
    const aspectRatio =
      node.layoutItem?.aspectRatio ??
      (node.type === 'image' && node.transform.height > 0
        ? node.transform.width / node.transform.height
        : undefined)
    let result: SceneNode = {
      ...node,
      transform: { ...node.transform, width: itemWidth },
    }
    if (result.type === 'group' && result.layout) {
      const nested = layoutNodes(result.children, result.layout, itemWidth)
      result = {
        ...result,
        children: nested.nodes,
        transform: { ...result.transform, height: nested.height },
      }
    }
    result = {
      ...result,
      transform: {
        ...result.transform,
        height: Math.max(
          node.layoutItem?.minHeight ?? 0,
          aspectRatio ? itemWidth / aspectRatio : result.transform.height,
        ),
      },
    }
    return result
  })

  const rowHeights = Array.from({ length: rows }, (_, row) => {
    const rowNodes = isGrid
      ? sizedNodes.slice(row * columns, (row + 1) * columns)
      : direction === 'horizontal'
        ? sizedNodes
        : [sizedNodes[row]!]
    return Math.max(0, ...rowNodes.map((node) => node.transform.height))
  })
  const contentHeight = isGrid
    ? rowHeights.reduce((sum, height) => sum + height, 0) + Math.max(0, rows - 1) * gap
    : direction === 'vertical'
      ? sizedNodes.reduce((sum, node) => sum + node.transform.height, 0) +
        Math.max(0, sizedNodes.length - 1) * gap
      : Math.max(0, ...rowHeights)

  let cursorX = padding
  let cursorY = padding
  const positioned = sizedNodes.map((node, index) => {
    let x: number
    let y: number
    if (isGrid) {
      const row = Math.floor(index / columns)
      const column = index % columns
      x = padding + column * (cellWidth + gap)
      y =
        padding +
        rowHeights.slice(0, row).reduce((sum, height) => sum + height + gap, 0)
    } else if (direction === 'horizontal') {
      x = cursorX
      y = padding + (rowHeights[0]! - node.transform.height) / 2
      cursorX += node.transform.width + gap
    } else {
      x = padding
      y = cursorY
      cursorY += node.transform.height + gap
    }
    return { ...node, transform: { ...node.transform, x, y } }
  })

  return { nodes: positioned, height: contentHeight + padding * 2 }
}

/** Resolves a responsive slide for a viewport width without changing saved node geometry. */
export function resolveResponsiveSlideLayout(
  slide: Slide,
  width: number,
): ResponsiveSlideLayout {
  if (!Number.isFinite(width) || width <= 0)
    throw new RangeError('Viewport width must be positive')
  if (!slide.responsiveLayout) {
    return {
      width,
      height: Math.max(
        0,
        ...slide.root.map((node) => node.transform.y + node.transform.height),
      ),
      root: [...slide.root],
    }
  }
  const result = layoutNodes(slide.root, slide.responsiveLayout, width)
  return { width, height: result.height, root: result.nodes }
}
