import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type MouseEventHandler,
} from 'react'
import {
  columnSizingFeature,
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import {
  layoutTable,
  tableColumnLabel,
  type TableLayout,
  type TableNode,
} from '@kofa/engine'
import { tableMeasureFor } from '@/lib/tables/measure'

/**
 * Tables (ADR 0020). TanStack Table is the app's model of a table: it turns
 * the stored cells into rows and lettered columns and sizes the columns. The
 * engine lays the table out, so the HTML table here and the SVG used by
 * Present, thumbnails and PDF draw the same rows and line breaks.
 */

type TableRow = readonly string[]

const features = tableFeatures({ columnSizingFeature })
const helper = createColumnHelper<typeof features, TableRow>()

const columnId = (index: number) => `c${index}`

/** Columns for a table with `count` columns: lettered, reading cell `index` of each row. */
function tableColumns(count: number) {
  return helper.columns(
    Array.from({ length: count }, (_, index) =>
      helper.accessor((row: TableRow) => row[index] ?? '', {
        id: columnId(index),
        header: tableColumnLabel(index),
      }),
    ),
  )
}

/** Bumps when web fonts finish loading, so layout re-measures text. */
function useFontEpoch() {
  const [epoch, setEpoch] = useState(0)
  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts) return
    let active = true
    const bump = () => active && setEpoch((value) => value + 1)
    void document.fonts.ready.then(bump)
    document.fonts.addEventListener('loadingdone', bump)
    return () => {
      active = false
      document.fonts.removeEventListener('loadingdone', bump)
    }
  }, [])
  return epoch
}

/** The engine layout of a table at its current size, re-measured when fonts load. */
export function useTableLayout(node: TableNode): TableLayout {
  const epoch = useFontEpoch()
  const { width, height } = node.transform
  // Every field the layout reads, and nothing else, so moving the table
  // doesn't re-measure it.
  const { cells, columnWidths, textStyle, header, banded, bandFill, rowHeights } = node
  return useMemo(
    () =>
      layoutTable(
        {
          ...node,
          cells,
          columnWidths,
          textStyle,
          header,
          banded,
          bandFill,
          rowHeights,
        },
        { width, height },
        tableMeasureFor,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      cells,
      columnWidths,
      textStyle,
      header,
      banded,
      bandFill,
      rowHeights,
      width,
      height,
      epoch,
    ],
  )
}

/** The TanStack Table instance for a table node, with columns sized to its layout. */
export function useTableModel(node: TableNode, layout: TableLayout) {
  const columnCount = node.columnWidths.length
  const columns = useMemo(() => tableColumns(columnCount), [columnCount])
  const columnSizing = useMemo(
    () =>
      Object.fromEntries(
        layout.columns.map((column, index) => [columnId(index), column.width]),
      ),
    [layout.columns],
  )
  return useTable({
    features,
    columns,
    data: node.cells,
    state: { columnSizing },
    // Sizes follow the stored fractions; dragging column borders is a later slice.
    onColumnSizingChange: () => {},
  })
}

/** A row's tint, drawn over its fill in the table's text colour. */
const tintColor = (color: string, tint: number) =>
  `color-mix(in srgb, ${color} ${Math.round(tint * 100)}%, transparent)`

const isHeaderCell = (node: TableNode, row: number) => node.header && row === 0

/**
 * The editor's table: a real HTML table built from TanStack Table's rows and
 * columns, sized and wrapped by the engine layout.
 */
export function TableNodeView({
  node,
  editingCell,
}: {
  node: TableNode
  /** The cell being edited in place; its text is hidden under the editor. */
  editingCell?: { row: number; column: number } | null
}) {
  const layout = useTableLayout(node)
  const table = useTableModel(node, layout)
  const { textStyle, borders } = node
  const border = borders.visible ? borders : null
  const cellsByKey = useMemo(
    () => new Map(layout.cells.map((cell) => [`${cell.row}:${cell.column}`, cell])),
    [layout.cells],
  )
  const headers = table.getHeaderGroups()[0]?.headers ?? []

  return (
    <table
      data-table-node={node.id}
      style={{
        width: layout.width,
        height: layout.height,
        tableLayout: 'fixed',
        borderCollapse: 'separate',
        borderSpacing: 0,
        // The outer edge; each cell draws its own right and bottom edges.
        boxShadow: border
          ? `inset ${border.width}px ${border.width}px 0 0 ${border.color}`
          : undefined,
        fontFamily: textStyle.fontFamily,
        fontSize: textStyle.fontSize,
        color: textStyle.color,
      }}
    >
      <caption className="sr-only">{node.name}</caption>
      <colgroup>
        {headers.map((header) => (
          <col key={header.id} style={{ width: header.getSize() }} />
        ))}
      </colgroup>
      <tbody>
        {table.getRowModel().rows.map((row, rowIndex) => {
          const rowLayout = layout.rows[rowIndex]
          return (
            <tr key={row.id} style={{ height: rowLayout?.height }}>
              {row.getAllCells().map((cell, columnIndex) => {
                const box = cellsByKey.get(`${rowIndex}:${columnIndex}`)
                const header = isHeaderCell(node, rowIndex)
                const Cell = header ? 'th' : 'td'
                const editing =
                  editingCell?.row === rowIndex && editingCell.column === columnIndex
                const style: CSSProperties = {
                  padding: layout.padding,
                  verticalAlign: textStyle.verticalAlign,
                  textAlign: textStyle.textAlign,
                  fontWeight: box?.fontWeight ?? textStyle.fontWeight,
                  lineHeight: `${box?.lineHeight ?? textStyle.fontSize * 1.25}px`,
                  whiteSpace: 'pre',
                  overflow: 'hidden',
                  background:
                    rowLayout?.fill ??
                    (node.fill === 'transparent' ? undefined : node.fill),
                  backgroundImage:
                    rowLayout && rowLayout.tint > 0
                      ? `linear-gradient(${tintColor(textStyle.color, rowLayout.tint)}, ${tintColor(textStyle.color, rowLayout.tint)})`
                      : undefined,
                  boxShadow: border
                    ? `inset -${border.width}px -${border.width}px 0 0 ${border.color}`
                    : undefined,
                }
                return (
                  <Cell
                    key={cell.id}
                    scope={header ? 'col' : undefined}
                    data-table-cell={`${rowIndex}:${columnIndex}`}
                    style={style}
                  >
                    <span style={{ visibility: editing ? 'hidden' : undefined }}>
                      {/* The engine's line breaks, so the HTML matches the SVG. */}
                      {box ? box.lines.join('\n') : String(cell.getValue() ?? '')}
                    </span>
                  </Cell>
                )
              })}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/**
 * The same table as SVG, for Present, thumbnails, continuity and PDF. Pass the
 * layout the caller sized its SVG with.
 */
export function TableSvg({ node, layout }: { node: TableNode; layout: TableLayout }) {
  const { textStyle, borders } = node
  const anchor =
    textStyle.textAlign === 'center'
      ? 'middle'
      : textStyle.textAlign === 'right'
        ? 'end'
        : 'start'
  return (
    <g
      fontFamily={textStyle.fontFamily}
      fontSize={textStyle.fontSize}
      fill={textStyle.color}
    >
      {layout.rows.map((row, index) => (
        <g key={`row-${index}`}>
          {(row.fill ?? node.fill) !== 'transparent' ? (
            <rect
              x={0}
              y={row.y}
              width={layout.width}
              height={row.height}
              fill={row.fill ?? node.fill}
            />
          ) : null}
          {row.tint > 0 ? (
            <rect
              x={0}
              y={row.y}
              width={layout.width}
              height={row.height}
              fill={textStyle.color}
              fillOpacity={row.tint}
            />
          ) : null}
        </g>
      ))}
      {layout.cells.map((cell) => {
        const x =
          anchor === 'middle'
            ? cell.textX + cell.textWidth / 2
            : anchor === 'end'
              ? cell.textX + cell.textWidth
              : cell.textX
        return (
          <text
            key={`${cell.row}:${cell.column}`}
            textAnchor={anchor}
            fontWeight={cell.fontWeight}
          >
            {cell.lines.map((line, index) => (
              <tspan
                key={index}
                x={x}
                y={cell.textY + index * cell.lineHeight + cell.baselineOffset}
                style={{ whiteSpace: 'pre' }}
              >
                {line}
              </tspan>
            ))}
          </text>
        )
      })}
      {borders.visible ? (
        <g stroke={borders.color} strokeWidth={borders.width} fill="none">
          <rect
            x={borders.width / 2}
            y={borders.width / 2}
            width={Math.max(0, layout.width - borders.width)}
            height={Math.max(0, layout.height - borders.width)}
          />
          {layout.columns.slice(1).map((column, index) => (
            <line
              key={`col-${index}`}
              x1={column.x}
              y1={0}
              x2={column.x}
              y2={layout.height}
            />
          ))}
          {layout.rows.slice(1).map((row, index) => (
            <line key={`row-${index}`} x1={0} y1={row.y} x2={layout.width} y2={row.y} />
          ))}
        </g>
      ) : null}
    </g>
  )
}

/**
 * A visually hidden HTML table for assistive technology where the table is
 * drawn as SVG (Present). Built from the same TanStack Table model.
 */
export function TableSemantics({ node }: { node: TableNode }) {
  const layout = useTableLayout(node)
  const table = useTableModel(node, layout)
  return (
    <table className="sr-only">
      <caption>{node.name}</caption>
      <tbody>
        {table.getRowModel().rows.map((row, rowIndex) => (
          <tr key={row.id}>
            {row.getAllCells().map((cell) =>
              isHeaderCell(node, rowIndex) ? (
                <th key={cell.id} scope="col">
                  {String(cell.getValue() ?? '')}
                </th>
              ) : (
                <td key={cell.id}>{String(cell.getValue() ?? '')}</td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/**
 * A table placed in an SVG scene (Present, thumbnails, PDF): the drawing, plus
 * the hidden HTML table for screen readers. Its height is the laid-out height.
 */
export function SvgTableNode({
  node,
  x,
  y,
  opacity,
  transform,
  onClick,
}: {
  node: TableNode
  x: number
  y: number
  opacity: number
  transform?: string
  onClick?: MouseEventHandler<SVGSVGElement>
}) {
  const layout = useTableLayout(node)
  return (
    <svg
      x={x}
      y={y}
      width={layout.width}
      height={layout.height}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      overflow="visible"
      opacity={opacity}
      transform={transform}
      onClick={onClick}
      className={onClick ? 'cursor-pointer' : undefined}
    >
      <g aria-hidden="true">
        <TableSvg node={node} layout={layout} />
      </g>
      <foreignObject width={1} height={1} overflow="hidden">
        <TableSemantics node={node} />
      </foreignObject>
    </svg>
  )
}
