import { memo } from 'react'
import type { SceneNode } from '@kofa/engine'
import { SvgText } from '@/components/editor/text-renderers'

/**
 * Recursive SVG rendering of scene nodes (ADR 0008). Groups become nested
 * `<g>` elements: translate to the group's origin, rotate about its centre,
 * multiply opacity. Children are drawn in group-local coordinates, so no
 * world-space maths happens here. Hidden subtrees are skipped. Siblings paint
 * in `zIndex` order, with document order breaking ties.
 */
export function SvgScene({
  nodes,
  onSelectNode,
}: {
  nodes: readonly SceneNode[]
  onSelectNode?: (nodeId: string) => void
}) {
  return (
    <>
      {paintOrder(nodes).map((node) => (
        <SvgSceneNode key={node.id} node={node} onSelectNode={onSelectNode} />
      ))}
    </>
  )
}

export const SvgSceneNode = memo(function SvgSceneNode({
  node,
  onSelectNode,
}: {
  node: SceneNode
  onSelectNode?: (nodeId: string) => void
}) {
  if (!node.visible) return null
  const { x, y, width, height, rotation, opacity } = node.transform
  const rotate = rotation
    ? `rotate(${rotation} ${x + width / 2} ${y + height / 2})`
    : undefined

  if (node.type === 'group') {
    const local = `translate(${x} ${y})${rotation ? ` rotate(${rotation} ${width / 2} ${height / 2})` : ''}`
    return (
      <g
        transform={local}
        opacity={opacity}
        onClick={
          onSelectNode
            ? (event) => {
                event.stopPropagation()
                onSelectNode(node.id)
              }
            : undefined
        }
        className={onSelectNode ? 'cursor-pointer' : undefined}
      >
        <SvgScene nodes={node.children} onSelectNode={onSelectNode} />
      </g>
    )
  }

  if (node.type === 'text') {
    return (
      <g
        transform={rotate}
        opacity={opacity === 1 ? undefined : opacity}
        onClick={
          onSelectNode
            ? (event) => {
                event.stopPropagation()
                onSelectNode(node.id)
              }
            : undefined
        }
        className={onSelectNode ? 'cursor-pointer' : undefined}
      >
        <SvgText node={node} />
      </g>
    )
  }

  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={height}
      fill={node.fill}
      opacity={opacity}
      transform={rotate}
      rx={radiusPx(node.style?.borderRadius, width, height)}
      onClick={
        onSelectNode
          ? (event) => {
              event.stopPropagation()
              onSelectNode(node.id)
            }
          : undefined
      }
      className={onSelectNode ? 'cursor-pointer' : undefined}
    />
  )
})

function paintOrder(nodes: readonly SceneNode[]): SceneNode[] {
  return nodes
    .map((node, index) => ({ node, index }))
    .sort(
      (a, b) => a.node.transform.zIndex - b.node.transform.zIndex || a.index - b.index,
    )
    .map(({ node }) => node)
}

/** `50%` and pixel radii, as the existing thumbnails draw them. */
function radiusPx(radius: string | undefined, width: number, height: number) {
  if (!radius) return 0
  const value = Number.parseFloat(radius)
  if (!Number.isFinite(value)) return 0
  return radius.trim().endsWith('%') ? (Math.min(width, height) * value) / 100 : value
}
