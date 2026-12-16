import { memo } from 'react'
import type { ImageNode, SceneNode } from '@kofa/engine'
import { SvgText } from '@/components/editor/text-renderers'
import { ChartNodeView } from '@/components/editor/chart-node-view'
import { SvgTableNode } from '@/components/editor/table-node-view'
import { useAssetUrl } from '@/lib/assets/asset-context'
import { ShapeArtwork, shadowFilter, shapeViewBox } from './shape-artwork'
import { ImageArtwork } from './image-artwork'
import { StickyNoteArtwork, stickyNoteInsets } from './sticky-note-artwork'
import { renderNodeChartSvg } from '@/lib/charts/chart-definition'
import { SvgFillDefinition, svgFillId } from '@/lib/fills'
import { presenterDataUrl } from '@/lib/illustrations/presenter'
import { deviceFrameSpec } from '@kofa/engine'
import { DeviceFrameArtwork } from './device-frame-artwork'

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
  animateCharts = false,
}: {
  nodes: readonly SceneNode[]
  onSelectNode?: (nodeId: string) => void
  animateCharts?: boolean
}) {
  return (
    <>
      {paintOrder(nodes).map((node) => (
        <SvgSceneNode
          key={node.id}
          node={node}
          onSelectNode={onSelectNode}
          animateCharts={animateCharts}
        />
      ))}
    </>
  )
}

/** Rotation and visual scale (ADR 0011), both about the point (cx, cy). */
function aboutCentre(rotation: number, scale: number, cx: number, cy: number) {
  const parts: string[] = []
  if (rotation) parts.push(`rotate(${rotation} ${cx} ${cy})`)
  if (scale !== 1)
    parts.push(`translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})`)
  return parts.length ? parts.join(' ') : undefined
}

export const SvgSceneNode = memo(function SvgSceneNode({
  node,
  onSelectNode,
  animateCharts = false,
}: {
  node: SceneNode
  onSelectNode?: (nodeId: string) => void
  animateCharts?: boolean
}) {
  if (!node.visible) return null
  const { x, y, width, height, rotation, opacity } = node.transform
  const scale = node.transform.scale ?? 1
  const rotate = aboutCentre(rotation, scale, x + width / 2, y + height / 2)

  if (node.type === 'group') {
    const inner = aboutCentre(rotation, scale, width / 2, height / 2)
    const local = `translate(${x} ${y})${inner ? ` ${inner}` : ''}`
    if (node.frame) {
      const frame = deviceFrameSpec(node.frame.device)
      const frameScaleX = width / frame.width
      const frameScaleY = height / frame.height
      const clipId = `kofa-device-screen-${encodeURIComponent(node.id).replaceAll('%', '_')}`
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
          <DeviceFrameArtwork
            device={node.frame.device}
            part="back"
            className="pointer-events-none"
            x="0"
            y="0"
            width={width}
            height={height}
          />
          <DeviceFrameArtwork
            device={node.frame.device}
            part="screen"
            className="pointer-events-none"
            x="0"
            y="0"
            width={width}
            height={height}
          />
          <defs>
            <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
              <rect
                x={frame.screen.x * frameScaleX}
                y={frame.screen.y * frameScaleY}
                width={frame.screen.width * frameScaleX}
                height={frame.screen.height * frameScaleY}
                rx={frame.screen.radius * Math.min(frameScaleX, frameScaleY)}
              />
            </clipPath>
          </defs>
          <g clipPath={`url(#${clipId})`}>
            <SvgScene
              nodes={node.children}
              onSelectNode={onSelectNode}
              animateCharts={animateCharts}
            />
          </g>
          <DeviceFrameArtwork
            device={node.frame.device}
            part="front"
            className="pointer-events-none"
            x="0"
            y="0"
            width={width}
            height={height}
          />
        </g>
      )
    }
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
        <SvgScene
          nodes={node.children}
          onSelectNode={onSelectNode}
          animateCharts={animateCharts}
        />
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

  if (node.type === 'image') {
    const link = safeImageLink(node.link)
    return (
      <g
        transform={rotate}
        opacity={opacity === 1 ? undefined : opacity}
        role={node.alt ? 'img' : undefined}
        aria-label={node.alt || undefined}
        aria-hidden={node.alt ? undefined : true}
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
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer">
            <SvgImage node={node} />
          </a>
        ) : (
          <SvgImage node={node} />
        )}
      </g>
    )
  }

  if (node.type === 'chart') {
    if (animateCharts && opacity > 0 && node.reveal !== 'none') {
      return (
        <foreignObject
          x={x}
          y={y}
          width={width}
          height={height}
          opacity={opacity}
          transform={rotate}
          onClick={
            onSelectNode
              ? (event) => {
                  event.stopPropagation()
                  onSelectNode(node.id)
                }
              : undefined
          }
        >
          <div style={{ width: '100%', height: '100%', pointerEvents: 'none' }}>
            <ChartNodeView node={node} animated />
          </div>
        </foreignObject>
      )
    }
    return (
      <svg
        x={x}
        y={y}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        overflow="hidden"
        opacity={opacity}
        transform={rotate}
        style={{ color: '#282925' }}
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
        <text
          x={12}
          y={19}
          fontFamily="Instrument Sans, sans-serif"
          fontSize={14}
          fontWeight={600}
          fill="#282925"
        >
          {node.title}
        </text>
        <g
          transform="translate(0 26)"
          dangerouslySetInnerHTML={{
            __html: renderNodeChartSvg(node, width, Math.max(40, height - 26)),
          }}
        />
      </svg>
    )
  }

  if (node.type === 'table') {
    return (
      <SvgTableNode
        node={node}
        x={x}
        y={y}
        opacity={opacity}
        transform={rotate}
        onClick={
          onSelectNode
            ? (event) => {
                event.stopPropagation()
                onSelectNode(node.id)
              }
            : undefined
        }
      />
    )
  }

  if (node.type === 'sticky') {
    const insets = stickyNoteInsets(node.style)
    const textNode = {
      ...node,
      type: 'text' as const,
      fill: node.textColor,
      transform: {
        ...node.transform,
        x: x + insets.left,
        y:
          y +
          (node.verticalAlign === 'middle'
            ? Math.max(insets.top, height * 0.2)
            : insets.top),
        width: Math.max(1, width - insets.left - insets.right),
        height: Math.max(1, height - insets.top - insets.bottom),
      },
    }
    return (
      <g
        transform={rotate}
        opacity={opacity === 1 ? undefined : opacity}
        style={{ filter: shadowFilter(node.shadow) }}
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
        <StickyNoteArtwork
          fill={node.fill}
          fillKey={node.id}
          style={node.style}
          x={x}
          y={y}
          width={width}
          height={height}
        />
        <SvgText node={textNode} />
      </g>
    )
  }

  return (
    <svg
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox={shapeViewBox(node)}
      preserveAspectRatio="none"
      overflow="visible"
      opacity={opacity}
      transform={rotate}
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
      {typeof node.fill === 'string' ? null : (
        <defs>
          <SvgFillDefinition fill={node.fill} id={svgFillId(node.id)} />
        </defs>
      )}
      <ShapeArtwork node={node} />
    </svg>
  )
})

/**
 * An image node in its box (ADR 0014): `cover` fills the box and crops,
 * `contain` shows the whole picture. While the picture loads the box is a
 * quiet tile; a picture that isn't stored on this device draws a labelled
 * placeholder, and the deck still opens.
 */
export function SvgImage({ node }: { node: ImageNode }) {
  const asset = useAssetUrl(node.assetId)
  const source = node.illustration
    ? presenterDataUrl(node.illustration)
    : asset.state === 'ready'
      ? asset.url
      : null
  const label = node.alt
    ? { role: 'img', 'aria-label': node.alt }
    : { 'aria-hidden': true }
  if (source && node.fit === 'cover') {
    return <ImageArtwork node={node} source={source} positioned />
  }
  if (source) return <ImageArtwork node={node} source={source} positioned />
  const { x, y, width, height } = node.transform
  return (
    <g {...label}>
      <rect x={x} y={y} width={width} height={height} fill="#ece9e2" />
      {asset.state === 'missing' ? (
        <text
          x={x + width / 2}
          y={y + height / 2}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={Math.max(10, Math.min(18, width / 14))}
          fill="#777970"
          fontFamily="system-ui, sans-serif"
        >
          Image unavailable
        </text>
      ) : null}
    </g>
  )
}

function safeImageLink(value: string | undefined) {
  const link = value?.trim()
  if (!link) return undefined
  if (/^(https?:\/\/|mailto:)/i.test(link)) return link
  // A plain email address or domain is convenient to type in the inspector.
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(link)) return `mailto:${link}`
  if (
    !/^[a-z][a-z\d+.-]*:/i.test(link) &&
    /^(localhost(?::\d+)?|[\w.-]+\.[a-z]{2,}(?::\d+)?)(?:\/|$)/i.test(link)
  )
    return `https://${link}`
  return undefined
}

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
