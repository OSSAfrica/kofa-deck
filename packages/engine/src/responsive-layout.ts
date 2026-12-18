import type {
  GroupNode,
  ResponsiveLayout,
  ResponsiveCustomScreen,
  ResponsiveLayoutBreakpoint,
  ResponsiveScreenFrame,
  ResponsiveViewport,
  SceneNode,
  Slide,
  TableNode,
} from './index.ts'
import { deviceFrameSpec } from './device-frames.ts'
import {
  layoutRichText,
  resolveTextStyle,
  type MeasureFontMetrics,
  type MeasureStyledText,
} from './rich-text.ts'
import { scaleNode } from './scene-graph.ts'
import { layoutTable, normalizeColumnWidths, tableCellTextStyle } from './table.ts'

/** Widest viewport that counts as mobile, for visibility rules and previews. */
export const RESPONSIVE_MOBILE_MAX_WIDTH = 480
/**
 * Widest viewport that counts as tablet, so portrait tablets up to 959px get the
 * reflowed layout. Wider viewports are desktop and show the authored slide.
 */
export const RESPONSIVE_TABLET_MAX_WIDTH = 959

export type ResponsiveSlideLayout = {
  /**
   * `authored`: the slide's own composition, sized like the deck's format, for
   * the caller to scale to fit like any fixed slide. `flow`: nodes reflowed for
   * the viewport, one unit per CSS pixel, scrolling vertically when taller.
   */
  mode: 'authored' | 'flow'
  width: number
  height: number
  root: SceneNode[]
}

export type ResponsiveLayoutOptions = {
  /** The deck's slide size. Authored results use it; without it they fall back to the slide's content. */
  format?: { width: number; height: number }
  /** Real text measurement. Without it, text and table heights are estimated. */
  measureText?: MeasureStyledText
  fontMetrics?: MeasureFontMetrics
}

type Measurement = {
  measureText: MeasureStyledText
  fontMetrics?: MeasureFontMetrics
}

const estimateText: MeasureStyledText = (text, style) =>
  Array.from(text).length * style.fontSize * 0.56

export function responsiveViewportForWidth(width: number): ResponsiveViewport {
  if (width <= RESPONSIVE_MOBILE_MAX_WIDTH) return 'mobile'
  if (width <= RESPONSIVE_TABLET_MAX_WIDTH) return 'tablet'
  return 'desktop'
}

function activeRules(layout: ResponsiveLayout, width: number) {
  return (layout.breakpoints ?? [])
    .filter((rule) => width >= rule.minWidth)
    .sort((a, b) => a.minWidth - b.minWidth)
    .reduce<ResponsiveLayoutBreakpoint>((active, rule) => ({ ...active, ...rule }), {
      minWidth: 0,
      mode: layout.type,
    })
}

function authoredHeight(nodes: readonly SceneNode[]) {
  return Math.max(0, ...nodes.map((node) => node.transform.y + node.transform.height))
}

type Box = { id: string; start: number; end: number; cross: number }

/**
 * Splits boxes where nothing spans a gap along one axis. `tolerance` lets
 * neighbours overlap slightly and still split, as a heading that runs a few
 * pixels under an illustration beside it.
 */
function splitAlong(
  nodes: readonly SceneNode[],
  axis: 'x' | 'y',
  tolerance: number,
): SceneNode[][] {
  const boxes = nodes
    .map((node) => ({
      node,
      start: axis === 'x' ? node.transform.x : node.transform.y,
      end:
        axis === 'x'
          ? node.transform.x + node.transform.width
          : node.transform.y + node.transform.height,
    }))
    .sort((a, b) => a.start - b.start || a.end - b.end)
  const parts: SceneNode[][] = []
  let end = Number.NEGATIVE_INFINITY
  for (const box of boxes) {
    if (parts.length === 0 || box.start > end - tolerance) {
      parts.push([box.node])
      end = box.end
    } else {
      parts.at(-1)!.push(box.node)
      end = Math.max(end, box.end)
    }
  }
  return parts
}

/**
 * Neighbouring columns whose items line up in rows, such as a 2×2 grid of
 * notes, read across each row rather than down each column.
 */
function mergeAlignedColumns(columns: SceneNode[][]): SceneNode[][] {
  const merged: SceneNode[][] = []
  for (const column of columns) {
    const previous = merged.at(-1)
    if (previous && previous.length > 1 && column.length > 1) {
      const rows = splitAlong([...previous, ...column], 'y', 4)
      // One item from each column per row, at similar widths: cells of a grid,
      // not a column of text beside a column of pictures.
      const aligned =
        rows.length > 1 &&
        rows.every((row) => {
          if (row.length !== 2) return false
          const [a, b] = row as [SceneNode, SceneNode]
          const ratio = a.transform.width / Math.max(1, b.transform.width)
          return (
            previous.includes(a) !== previous.includes(b) &&
            ratio > 0.75 &&
            ratio < 1.33
          )
        })
      if (aligned) {
        merged[merged.length - 1] = [...previous, ...column]
        continue
      }
    }
    merged.push(column)
  }
  return merged
}

/**
 * Reading order by recursive XY cuts: split into horizontal bands where no
 * element spans the gap, then split each band into columns, and so on. Text in
 * one column stays together instead of interleaving with a column beside it.
 */
function readingOrder(nodes: readonly SceneNode[], depth = 0): SceneNode[] {
  if (nodes.length <= 1 || depth > 24) return [...nodes]
  const bands = splitAlong(nodes, 'y', 4)
  if (bands.length > 1) return bands.flatMap((band) => readingOrder(band, depth + 1))
  const columns = mergeAlignedColumns(splitAlong(nodes, 'x', 16))
  if (columns.length > 1)
    return columns.flatMap((column) => readingOrder(column, depth + 1))
  return [...nodes].sort(
    (a, b) => a.transform.y - b.transform.y || a.transform.x - b.transform.x,
  )
}

function visualOrder(nodes: readonly SceneNode[]) {
  const ordered = readingOrder(nodes).map((node) => node.id)
  // A tall grouped illustration often overlaps several lines of nearby copy.
  // Keep it as one item, after that copy, instead of inserting it between the
  // heading and its supporting text on a narrow screen.
  for (const group of nodes.filter((node) => node.type === 'group')) {
    const groupCenterX = group.transform.x + group.transform.width / 2
    const lastRelatedText = nodes
      .filter(
        (node) =>
          node.type === 'text' &&
          node.transform.x + node.transform.width / 2 < groupCenterX &&
          node.transform.y < group.transform.y + group.transform.height &&
          group.transform.y < node.transform.y + node.transform.height,
      )
      .sort((a, b) => ordered.indexOf(a.id) - ordered.indexOf(b.id))
      .at(-1)
    if (!lastRelatedText) continue
    const currentIndex = ordered.indexOf(group.id)
    const textIndex = ordered.indexOf(lastRelatedText.id)
    if (currentIndex < 0 || textIndex < currentIndex) continue
    ordered.splice(currentIndex, 1)
    ordered.splice(ordered.indexOf(lastRelatedText.id) + 1, 0, group.id)
  }
  return ordered
}

/**
 * Applies a saved order. Nodes added after it was saved take the place their
 * position suggests: right after the node that precedes them in reading order.
 */
function orderNodes(
  nodes: readonly SceneNode[],
  order: readonly string[] | undefined,
): SceneNode[] {
  if (!order?.length) return [...nodes]
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const result = order.flatMap((id) => (byId.has(id) ? [id] : []))
  const placed = new Set(result)
  const natural = visualOrder(nodes)
  natural.forEach((id, index) => {
    if (placed.has(id)) return
    const previous = natural
      .slice(0, index)
      .reverse()
      .find((candidate) => placed.has(candidate))
    result.splice(previous === undefined ? 0 : result.indexOf(previous) + 1, 0, id)
    placed.add(id)
  })
  return result.map((id) => byId.get(id)!)
}

function autoLayoutForNodes(
  nodes: readonly SceneNode[],
  sourceWidth?: number,
): ResponsiveLayout {
  const referenceWidth =
    sourceWidth !== undefined && Number.isFinite(sourceWidth) && sourceWidth > 0
      ? sourceWidth
      : Math.max(1, ...nodes.map((node) => node.transform.x + node.transform.width))
  return {
    type: 'stack',
    direction: 'vertical',
    gap: 20,
    padding: 20,
    order: visualOrder(nodes),
    autoHeight: true,
    autoTextScale: true,
    referenceWidth,
    breakpoints: [{ minWidth: RESPONSIVE_TABLET_MAX_WIDTH + 1, mode: 'authored' }],
  }
}

export function createAutoResponsiveLayout(
  slide: Slide,
  sourceWidth?: number,
): ResponsiveLayout | null {
  return slide.root.length > 0 ? autoLayoutForNodes(slide.root, sourceWidth) : null
}

/**
 * Ids of the slide's top-level elements in the order they appear on smaller
 * screens: the saved order, with newer elements at their reading position.
 */
export function responsiveOrderForSlide(slide: Slide): string[] {
  // Same rule as the resolver. Without a layout, the order Auto layout would choose.
  if (!slide.responsiveLayout) return visualOrder(slide.root)
  return orderNodes(slide.root, slide.responsiveLayout.order).map((node) => node.id)
}

export function hasResponsiveBehavior(slide: Slide): boolean {
  const hasVisibilityRule = (nodes: readonly SceneNode[]): boolean =>
    nodes.some(
      (node) =>
        !!node.layoutItem?.hiddenAt?.length ||
        (node.type === 'group' && hasVisibilityRule(node.children)),
    )
  return !!slide.responsiveLayout || hasVisibilityRule(slide.root)
}

function filterNodesForViewport(
  nodes: readonly SceneNode[],
  viewport: ResponsiveViewport,
): SceneNode[] {
  const visible: SceneNode[] = []
  for (const node of nodes) {
    if (node.layoutItem?.hiddenAt?.includes(viewport)) continue
    if (node.type !== 'group') {
      visible.push(node)
      continue
    }
    const children = filterNodesForViewport(node.children, viewport)
    if (children.length > 0 || node.frame) visible.push({ ...node, children })
  }
  return visible
}

function scaledFontSize(size: number, scale: number) {
  const minimum = size >= 18 ? 14 : size >= 12 ? 12 : size
  return Math.max(minimum, size * scale)
}

function scaleTextNode(node: SceneNode, scale: number): SceneNode {
  if (scale >= 1) return node
  if (node.type === 'table') {
    return {
      ...node,
      textStyle: {
        ...node.textStyle,
        fontSize: scaledFontSize(node.textStyle.fontSize, scale),
      },
    }
  }
  if (node.type !== 'text' && node.type !== 'sticky') return node
  return {
    ...node,
    typography: {
      ...node.typography,
      fontSize: scaledFontSize(node.typography.fontSize, scale),
      letterSpacing: node.typography.letterSpacing * scale,
    },
    ...(node.runs
      ? {
          runs: node.runs.map((run) => ({
            ...run,
            style: {
              ...run.style,
              ...(run.style.fontSize !== undefined
                ? { fontSize: scaledFontSize(run.style.fontSize, scale) }
                : {}),
              ...(run.style.letterSpacing !== undefined
                ? { letterSpacing: run.style.letterSpacing * scale }
                : {}),
            },
          })),
        }
      : {}),
  }
}

function aspectRatioForNode(node: SceneNode) {
  if (node.type === 'group' && node.frame) {
    const frame = deviceFrameSpec(node.frame.device)
    return frame.width / frame.height
  }
  if (node.layoutItem?.aspectRatio !== undefined) return node.layoutItem.aspectRatio
  if (node.type === 'image' && node.transform.height > 0)
    return node.transform.width / node.transform.height
  return undefined
}

function minimumWidthForNode(node: SceneNode) {
  const minHeight = node.layoutItem?.minHeight ?? 0
  const aspectRatio = aspectRatioForNode(node)
  return Math.max(
    node.layoutItem?.minWidth ?? 0,
    aspectRatio === undefined ? 0 : minHeight * aspectRatio,
  )
}

/**
 * Text, tables and charts take the full width of their slot. Everything else,
 * such as shapes, sticky notes, pictures and illustrations, keeps its size and
 * proportions, shrinking only when it is wider than the slot.
 */
function fillsSlot(node: SceneNode, hasNestedLayout: boolean) {
  if (hasNestedLayout || (node.layoutItem?.grow ?? 0) > 0) return true
  if (node.layoutItem?.sizing) return node.layoutItem.sizing === 'fill'
  return node.type === 'text' || node.type === 'table' || node.type === 'chart'
}

/** Largest share of the width a standalone shape takes by default. */
const DECORATION_MAX_SHARE = 0.4

/**
 * Standalone shapes carry no text, so on their own they are usually
 * decoration: a sun beside a headline, an accent card. Left at full size they
 * crowd the content on a phone.
 */
const isDecoration = (node: SceneNode) =>
  node.type === 'shape' && !node.layoutItem?.sizing && !isConnector(node)

/** Width and height of a box once rotated about its centre. */
function rotatedExtent(width: number, height: number, degrees: number) {
  if (!degrees) return { width, height }
  const radians = (degrees * Math.PI) / 180
  const cos = Math.abs(Math.cos(radians))
  const sin = Math.abs(Math.sin(radians))
  return {
    width: width * cos + height * sin,
    height: width * sin + height * cos,
  }
}

const isConnector = (node: SceneNode) =>
  node.type === 'shape' &&
  (node.geometry === 'line' || node.transform.height <= 2 || node.transform.width <= 2)

/**
 * A group laid out as a row of cards (such as three numbered steps) would be
 * unreadable scaled down to a phone. This stacks its columns instead, each
 * keeping its own arrangement. Connector lines between the columns no longer
 * point anywhere, so they are left out. Returns null when the group is not a
 * row of columns.
 */
function stackGroupColumns(group: GroupNode, gap: number): GroupNode | null {
  if (group.frame) return null
  const columns = splitAlong(group.children, 'x', 0.5).filter(
    (column) => !column.every(isConnector),
  )
  if (columns.length < 2) return null
  const children: SceneNode[] = []
  let cursorY = 0
  let width = 0
  for (const column of columns) {
    const left = Math.min(...column.map((node) => node.transform.x))
    const top = Math.min(...column.map((node) => node.transform.y))
    const right = Math.max(
      ...column.map((node) => node.transform.x + node.transform.width),
    )
    const bottom = Math.max(
      ...column.map((node) => node.transform.y + node.transform.height),
    )
    for (const node of column) {
      children.push({
        ...node,
        transform: {
          ...node.transform,
          x: node.transform.x - left,
          y: node.transform.y - top + cursorY,
        },
      })
    }
    width = Math.max(width, right - left)
    cursorY += bottom - top + gap
  }
  return {
    ...group,
    children,
    transform: { ...group.transform, width, height: Math.max(0, cursorY - gap) },
  }
}

function textHeight(node: SceneNode, width: number, measurement: Measurement) {
  if (node.type !== 'text') return node.transform.height
  return layoutRichText(
    node.text,
    node.runs ?? [],
    { width, height: Number.MAX_SAFE_INTEGER },
    node.typography,
    node.fill,
    measurement.measureText,
    measurement.fontMetrics,
    { paragraphs: node.paragraphs },
  ).contentHeight
}

/**
 * Widens columns whose longest word would not fit, taking the space from
 * columns with room to spare, so a narrow table wraps between words rather
 * than inside them. When nothing has room, columns share the width in
 * proportion to what they need.
 */
function fitTableColumns(
  table: TableNode,
  width: number,
  measurement: Measurement,
): number[] {
  return tableColumnFit(table, width, measurement).columnWidths
}

function tableColumnFit(
  table: TableNode,
  width: number,
  measurement: Measurement,
): { columnWidths: number[]; fits: boolean } {
  const padding = Math.max(6, Math.round(table.textStyle.fontSize * 0.45))
  const fractions = normalizeColumnWidths(table.columnWidths)
  const needs = fractions.map(
    (_, column) =>
      Math.max(
        0,
        ...table.cells.map((row, rowIndex) => {
          const style = resolveTextStyle(tableCellTextStyle(table, rowIndex), '#000')
          const words = (row[column] ?? '').split(/\s+/).filter(Boolean)
          return Math.max(
            0,
            ...words.map((word) => measurement.measureText(word, style)),
          )
        }),
      ) +
      padding * 2 +
      1,
  )
  const widths = fractions.map((fraction) => fraction * width)
  if (widths.every((columnWidth, index) => columnWidth >= needs[index]!))
    return { columnWidths: table.columnWidths, fits: true }
  const totalNeed = needs.reduce((sum, need) => sum + need, 0)
  if (totalNeed > width)
    return { columnWidths: needs.map((need) => need / totalNeed), fits: false }
  const deficit = widths.reduce(
    (sum, columnWidth, index) => sum + Math.max(0, needs[index]! - columnWidth),
    0,
  )
  const slack = widths.map((columnWidth, index) =>
    Math.max(0, columnWidth - needs[index]!),
  )
  const totalSlack = slack.reduce((sum, value) => sum + value, 0)
  const columnWidths = widths.map((columnWidth, index) => {
    const need = needs[index]!
    const next =
      columnWidth < need ? need : columnWidth - (deficit * slack[index]!) / totalSlack
    return next / width
  })
  return { columnWidths, fits: true }
}

function tableHeight(node: TableNode, width: number, measurement: Measurement) {
  return layoutTable(node, { width, height: 0 }, (style) => {
    const resolved = resolveTextStyle(style, '#000')
    return (text) => measurement.measureText(text, resolved)
  }).height
}

type Sized = {
  node: SceneNode
  /** Space the node takes in the flow, including any rotation. */
  outerWidth: number
  outerHeight: number
  fills: boolean
}

function sizeNode(
  node: SceneNode,
  slotWidth: number,
  layout: ResponsiveLayout,
  textScale: number,
  measurement: Measurement,
): Sized {
  const childLayout =
    node.type === 'group' ? (layout.nestedLayouts?.[node.id] ?? node.layout) : undefined
  const fills = fillsSlot(node, !!childLayout)
  const aspectRatio = aspectRatioForNode(node)
  const minWidth = minimumWidthForNode(node)
  const minHeight = node.layoutItem?.minHeight ?? 0
  let result = scaleTextNode(node, textScale)

  if (fills) {
    const width = Math.max(minWidth, slotWidth)
    result = { ...result, transform: { ...result.transform, width } }
    if (result.type === 'table')
      result = { ...result, columnWidths: fitTableColumns(result, width, measurement) }
    if (result.type === 'group' && childLayout) {
      const nested = layoutNodes(result.children, childLayout, width, measurement)
      result = {
        ...result,
        children: nested.nodes,
        transform: { ...result.transform, height: nested.height },
      }
    }
    const natural = aspectRatio
      ? width / aspectRatio
      : result.type === 'table'
        ? tableHeight(result, width, measurement)
        : layout.autoHeight && result.type === 'text'
          ? textHeight(result, width, measurement)
          : result.transform.height
    const height = Math.max(minHeight, natural)
    const outer = rotatedExtent(width, height, result.transform.rotation)
    return {
      node: { ...result, transform: { ...result.transform, height } },
      outerWidth: Math.max(width, outer.width),
      outerHeight: outer.height,
      fills,
    }
  }

  if (result.type === 'group') {
    const rotated = rotatedExtent(
      result.transform.width,
      result.transform.height,
      result.transform.rotation,
    )
    if (slotWidth / Math.max(1, rotated.width) < 0.6) {
      result = stackGroupColumns(result, layout.gap) ?? result
    }
  }
  const authored = result.transform
  const ratio =
    aspectRatio ?? (authored.height > 0 ? authored.width / authored.height : 1)
  const rotated = rotatedExtent(authored.width, authored.height, authored.rotation)
  const limit = isDecoration(node)
    ? Math.min(slotWidth, Math.max(64, slotWidth * DECORATION_MAX_SHARE))
    : slotWidth
  const fit = Math.min(1, limit / Math.max(1, rotated.width))
  const width = Math.max(minWidth, authored.width * fit)
  const height = Math.max(
    minHeight,
    aspectRatio ? width / ratio : authored.height * fit,
  )
  if (width !== authored.width || height !== authored.height) {
    result = scaleNode(result, { width, height })
  }
  const outer = rotatedExtent(width, height, result.transform.rotation)
  return { node: result, outerWidth: outer.width, outerHeight: outer.height, fills }
}

function stackWidths(
  nodes: readonly SceneNode[],
  available: number,
  gap: number,
): number[] {
  const contentWidth = Math.max(0, available - gap * Math.max(0, nodes.length - 1))
  const widths = nodes.map((node) => node.transform.width)
  const minimums = nodes.map(minimumWidthForNode)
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

/** Moves a node so its rotated box is centred in the given area. */
function placeCentred(
  sized: Sized,
  left: number,
  top: number,
  width: number,
  height: number,
): SceneNode {
  const { node } = sized
  const x = sized.fills ? left : left + (width - node.transform.width) / 2
  const y = top + (height - node.transform.height) / 2
  return { ...node, transform: { ...node.transform, x, y } }
}

function layoutNodes(
  nodes: readonly SceneNode[],
  layout: ResponsiveLayout,
  width: number,
  measurement: Measurement,
): { nodes: SceneNode[]; height: number } {
  const rules = activeRules(layout, width)
  if (rules.mode === 'authored')
    return { nodes: [...nodes], height: authoredHeight(nodes) }
  const gap = rules.gap ?? layout.gap
  const padding = rules.padding ?? layout.padding ?? 0
  const innerWidth = Math.max(0, width - padding * 2)
  const isGrid = (rules.mode ?? layout.type) === 'grid'
  const orderedNodes = orderNodes(nodes, layout.order)
  const textScale = layout.autoTextScale
    ? Math.max(
        0.68,
        Math.min(
          1,
          Math.sqrt(innerWidth / Math.max(1, layout.referenceWidth ?? width)),
        ),
      )
    : 1
  const direction = rules.direction ?? layout.direction ?? 'vertical'
  const columns = isGrid ? Math.max(1, rules.columns ?? layout.columns ?? 2) : 1
  const rows = isGrid ? Math.ceil(orderedNodes.length / columns) : orderedNodes.length
  const cellWidth = isGrid
    ? Math.max(0, (innerWidth - gap * (columns - 1)) / columns)
    : innerWidth
  const widths = isGrid
    ? orderedNodes.map(() => cellWidth)
    : direction === 'horizontal'
      ? stackWidths(orderedNodes, innerWidth, gap)
      : orderedNodes.map(() => innerWidth)

  const sized = orderedNodes.map((node, index) =>
    sizeNode(node, widths[index]!, layout, textScale, measurement),
  )

  const rowHeights = Array.from({ length: rows }, (_, row) => {
    const rowItems = isGrid
      ? sized.slice(row * columns, (row + 1) * columns)
      : direction === 'horizontal'
        ? sized
        : [sized[row]!]
    return Math.max(0, ...rowItems.map((item) => item.outerHeight))
  })
  const contentHeight = isGrid
    ? rowHeights.reduce((sum, height) => sum + height, 0) + Math.max(0, rows - 1) * gap
    : direction === 'vertical'
      ? sized.reduce((sum, item) => sum + item.outerHeight, 0) +
        Math.max(0, sized.length - 1) * gap
      : Math.max(0, ...rowHeights)

  let cursorX = padding
  let cursorY = padding
  const positioned = sized.map((item, index) => {
    if (isGrid) {
      const row = Math.floor(index / columns)
      const column = index % columns
      const top =
        padding +
        rowHeights.slice(0, row).reduce((sum, height) => sum + height + gap, 0)
      return placeCentred(
        item,
        padding + column * (cellWidth + gap),
        top,
        cellWidth,
        item.outerHeight,
      )
    }
    if (direction === 'horizontal') {
      const left = cursorX
      cursorX += widths[index]! + gap
      return placeCentred(
        item,
        left,
        padding + (rowHeights[0]! - item.outerHeight) / 2,
        widths[index]!,
        item.outerHeight,
      )
    }
    const top = cursorY
    cursorY += item.outerHeight + gap
    return placeCentred(item, padding, top, innerWidth, item.outerHeight)
  })

  return { nodes: positioned, height: contentHeight + padding * 2 }
}

/** Whether a slide reflows at this viewport width, without laying it out. */
export function responsiveModeForWidth(
  slide: Slide,
  width: number,
): ResponsiveSlideLayout['mode'] {
  const layout = slide.responsiveLayout
  return !layout || activeRules(layout, width).mode === 'authored' ? 'authored' : 'flow'
}

/** Resolves a responsive slide for a viewport width without changing saved node geometry. */
function applyFrame(node: SceneNode, frame: ResponsiveScreenFrame): SceneNode {
  // Text-like elements rewrap at the new size; everything else scales into it.
  const rewraps =
    node.type === 'text' ||
    node.type === 'table' ||
    node.type === 'chart' ||
    node.type === 'sticky'
  const sized = rewraps
    ? {
        ...node,
        transform: { ...node.transform, width: frame.width, height: frame.height },
      }
    : scaleNode(node, { width: frame.width, height: frame.height })
  return { ...sized, transform: { ...sized.transform, x: frame.x, y: frame.y } }
}

function moveAndScale(node: SceneNode, scale: number): SceneNode {
  if (scale === 1) return node
  const { x, y, width, height } = node.transform
  const scaled = scaleNode(node, { width: width * scale, height: height * scale })
  return { ...scaled, transform: { ...scaled.transform, x: x * scale, y: y * scale } }
}

function customScreenLayout(
  nodes: readonly SceneNode[],
  layout: ResponsiveLayout,
  screen: ResponsiveCustomScreen,
  width: number,
  measurement: Measurement,
) {
  const flow = layoutNodes(nodes, layout, screen.width, measurement)
  let next = screen.height + layout.gap
  const arranged = flow.nodes.map((node) => {
    const frame = screen.frames[node.id]
    if (frame) return applyFrame(node, frame)
    const placed = { ...node, transform: { ...node.transform, y: next } }
    next += node.transform.height + layout.gap
    return placed
  })
  const bottom = Math.max(
    screen.height,
    ...arranged.map((node) => node.transform.y + node.transform.height),
  )
  const scale = width / screen.width
  return {
    nodes: arranged.map((node) => moveAndScale(node, scale)),
    height: bottom * scale,
  }
}

/**
 * Snapshot of the automatic arrangement at `width`, to start a hand-made
 * arrangement for that screen from what the reader already sees.
 */
export function createCustomScreen(
  slide: Slide,
  width: number,
  options: ResponsiveLayoutOptions = {},
): ResponsiveCustomScreen | null {
  const viewport = responsiveViewportForWidth(width)
  const layout = slide.responsiveLayout
  if (!layout || viewport === 'desktop') return null
  const { [viewport]: _current, ...otherScreens } = layout.screens ?? {}
  const automatic = resolveResponsiveSlideLayout(
    { ...slide, responsiveLayout: { ...layout, screens: otherScreens } },
    width,
    options,
  )
  if (automatic.mode !== 'flow') return null
  return {
    width,
    height: automatic.height,
    frames: Object.fromEntries(
      automatic.root.map((node) => {
        const { x, y, width: w, height: h } = node.transform
        return [node.id, { x, y, width: w, height: h }]
      }),
    ),
  }
}

/** The hand-made arrangement that applies at this width, if any. */
export function customScreenForWidth(
  slide: Slide,
  width: number,
): ResponsiveCustomScreen | undefined {
  const viewport = responsiveViewportForWidth(width)
  if (viewport === 'desktop' || responsiveModeForWidth(slide, width) !== 'flow')
    return undefined
  return slide.responsiveLayout?.screens?.[viewport]
}

export function resolveResponsiveSlideLayout(
  slide: Slide,
  width: number,
  options: ResponsiveLayoutOptions = {},
): ResponsiveSlideLayout {
  if (!Number.isFinite(width) || width <= 0)
    throw new RangeError('Viewport width must be positive')
  const root = filterNodesForViewport(slide.root, responsiveViewportForWidth(width))
  const layout = slide.responsiveLayout
  if (!layout || responsiveModeForWidth(slide, width) === 'authored') {
    return {
      mode: 'authored',
      width: options.format?.width ?? layout?.referenceWidth ?? width,
      height: options.format?.height ?? authoredHeight(root),
      root,
    }
  }
  const measurement: Measurement = {
    measureText: options.measureText ?? estimateText,
    ...(options.fontMetrics ? { fontMetrics: options.fontMetrics } : {}),
  }
  const screen = customScreenForWidth(slide, width)
  const result = screen
    ? customScreenLayout(root, layout, screen, width, measurement)
    : layoutNodes(root, layout, width, measurement)
  return { mode: 'flow', width, height: result.height, root: result.nodes }
}

/**
 * How large an element appears relative to its authored size. A group whose
 * columns were stacked is narrower but its contents keep their size, so
 * groups are judged by their largest child.
 */
function displayScale(original: SceneNode, resolved: SceneNode): number {
  if (original.type === 'group' && resolved.type === 'group') {
    const authored = new Map(original.children.map((child) => [child.id, child]))
    const scales = resolved.children.flatMap((child) => {
      const source = authored.get(child.id)
      return source && source.transform.width > 0
        ? [child.transform.width / source.transform.width]
        : []
    })
    if (scales.length > 0) return Math.max(...scales)
  }
  return resolved.transform.width / Math.max(1, original.transform.width)
}

export type ResponsiveIssue =
  | { kind: 'empty' }
  | { kind: 'long'; screens: number }
  | { kind: 'shrunk'; nodeId: string; scale: number }
  | { kind: 'narrow-table'; nodeId: string; columnWidth: number }
  | { kind: 'small-text'; nodeId: string; fontSize: number }

/** Phone screen height used to judge how far a reflowed slide scrolls. */
const PHONE_SCREEN_HEIGHT = 780
const MIN_TABLE_COLUMN = 64
const MIN_READABLE_FONT = 12

/**
 * Problems a reader would notice at this width: nothing shown, a very long
 * scroll, elements shrunk to under half their size, cramped table columns,
 * text below a readable size. Empty for widths that show the authored slide.
 */
export function responsiveIssuesForWidth(
  slide: Slide,
  width: number,
  options: ResponsiveLayoutOptions = {},
): ResponsiveIssue[] {
  if (responsiveModeForWidth(slide, width) === 'authored') return []
  const layout = resolveResponsiveSlideLayout(slide, width, options)
  const measurement: Measurement = {
    measureText: options.measureText ?? estimateText,
  }
  if (layout.root.length === 0) return slide.root.length > 0 ? [{ kind: 'empty' }] : []
  const issues: ResponsiveIssue[] = []
  const screens = layout.height / PHONE_SCREEN_HEIGHT
  if (screens > 3) issues.push({ kind: 'long', screens: Math.round(screens * 10) / 10 })
  const authored = new Map(slide.root.map((node) => [node.id, node]))
  for (const node of layout.root) {
    const original = authored.get(node.id)
    if (!original) continue
    if (node.type === 'table') {
      const columnWidth = node.transform.width * Math.min(...node.columnWidths)
      const { fits } = tableColumnFit(node, node.transform.width, measurement)
      if (!fits || columnWidth < MIN_TABLE_COLUMN)
        issues.push({ kind: 'narrow-table', nodeId: node.id, columnWidth })
      continue
    }
    if (node.type === 'text' || node.type === 'sticky') {
      const fontSize = Math.min(
        node.typography.fontSize,
        ...(node.runs ?? []).flatMap((run) =>
          run.style.fontSize === undefined ? [] : [run.style.fontSize],
        ),
      )
      if (fontSize < MIN_READABLE_FONT)
        issues.push({ kind: 'small-text', nodeId: node.id, fontSize })
      if (node.type === 'text') continue
    }
    if (isDecoration(original) || node.type === 'chart') continue
    const scale = displayScale(original, node)
    if (scale < 0.5)
      issues.push({
        kind: 'shrunk',
        nodeId: node.id,
        scale: Math.round(scale * 100) / 100,
      })
  }
  return issues
}
