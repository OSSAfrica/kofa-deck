import { useRef, useState, type PointerEvent } from 'react'
import type { ResponsiveSlideLayout, SceneNode } from '@kofa/engine'
import { DomScene } from '@/components/editor/text-renderers'

type Drag = { id: string; startX: number; startY: number; dx: number; dy: number }

/** Movement in screen pixels before a press becomes a drag. */
const DRAG_THRESHOLD = 3

function hitTest(nodes: readonly SceneNode[], x: number, y: number) {
  return [...nodes]
    .reverse()
    .find(
      ({ transform: t }) =>
        x >= t.x && x <= t.x + t.width && y >= t.y && y <= t.y + t.height,
    )
}

/**
 * The resolved slide inside the device preview. Clicking selects an element;
 * on a screen arranged by hand, dragging moves it. Offsets are reported in
 * layout units at the previewed width.
 */
export function ResponsivePreviewCanvas({
  layout,
  scale,
  editable,
  selectedId,
  onSelect,
  onMove,
}: {
  layout: ResponsiveSlideLayout
  /** Scale from layout units to the preview's CSS pixels. */
  scale: number
  editable: boolean
  selectedId: string | null
  onSelect: (nodeId: string | null) => void
  onMove: (nodeId: string, dx: number, dy: number) => void
}) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const ratioRef = useRef(1)

  const point = (event: PointerEvent<HTMLDivElement>) => {
    // The device window is scaled to fit the stage as well, so use the
    // rendered size.
    const bounds = event.currentTarget.getBoundingClientRect()
    ratioRef.current = bounds.width / layout.width
    return {
      x: (event.clientX - bounds.left) / ratioRef.current,
      y: (event.clientY - bounds.top) / ratioRef.current,
    }
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    const { x, y } = point(event)
    const hit = hitTest(layout.root, x, y)
    onSelect(hit?.id ?? null)
    if (!hit || !editable) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ id: hit.id, startX: event.clientX, startY: event.clientY, dx: 0, dy: 0 })
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag) return
    setDrag({
      ...drag,
      dx: (event.clientX - drag.startX) / ratioRef.current,
      dy: (event.clientY - drag.startY) / ratioRef.current,
    })
  }
  const finish = (event: PointerEvent<HTMLDivElement>, commit: boolean) => {
    if (!drag) return
    const moved =
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >=
      DRAG_THRESHOLD
    setDrag(null)
    if (commit && moved) onMove(drag.id, drag.dx, drag.dy)
  }

  const nodes = drag
    ? layout.root.map((node) =>
        node.id === drag.id
          ? {
              ...node,
              transform: {
                ...node.transform,
                x: node.transform.x + drag.dx,
                y: node.transform.y + drag.dy,
              },
            }
          : node,
      )
    : layout.root
  const selected = editable ? nodes.find((node) => node.id === selectedId) : undefined

  return (
    <div
      className={`absolute left-0 top-0 origin-top-left ${editable ? (drag ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-pointer'}`}
      title={
        editable
          ? 'Drag an element to move it on this screen'
          : 'Click an element to choose how it fits this screen'
      }
      style={{
        width: layout.width,
        height: layout.height,
        transform: `scale(${scale})`,
        touchAction: editable ? 'none' : undefined,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => finish(event, true)}
      onPointerCancel={(event) => finish(event, false)}
    >
      <DomScene nodes={nodes} />
      {selected ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-[2px] outline outline-2 outline-offset-2 outline-[#c46a4a]"
          style={{
            left: selected.transform.x,
            top: selected.transform.y,
            width: selected.transform.width,
            height: selected.transform.height,
          }}
        />
      ) : null}
    </div>
  )
}
