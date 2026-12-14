'use client'

import { normalizeAngle, type FrameHandle } from '@kofa/engine'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'

type ScreenPoint = { x: number; y: number }

/** A rotate cursor: a curved arrow, drawn once as an SVG data URL. */
const ROTATE_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M6 15a7 7 0 1 0 2.1-8.6" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/><path d="M6 15a7 7 0 1 0 2.1-8.6" fill="none" stroke="black" stroke-width="1.6" stroke-linecap="round"/><path d="M4.5 3.5 8.6 6.6 5 9.8" fill="none" stroke="white" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 3.5 8.6 6.6 5 9.8" fill="none" stroke="black" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
)}") 12 12, grab`

/** The element's centre on screen: the middle of its box, whatever its rotation. */
function centerOf(element: Element): ScreenPoint {
  const box = (element.closest('[data-node-id]') ?? element).getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

/** Tracks one pointer drag on an element, with capture. */
function track(
  event: ReactPointerEvent<HTMLElement>,
  onMove: (moveEvent: PointerEvent) => void,
  onEnd: () => void,
) {
  event.stopPropagation()
  event.preventDefault()
  const target = event.currentTarget
  target.setPointerCapture(event.pointerId)
  const end = () => {
    target.removeEventListener('pointermove', onMove)
    target.removeEventListener('pointerup', end)
    target.removeEventListener('pointercancel', end)
    onEnd()
  }
  target.addEventListener('pointermove', onMove)
  target.addEventListener('pointerup', end)
  target.addEventListener('pointercancel', end)
}

const CORNERS = [
  { corner: 'nw', style: (u: number) => ({ left: -20 * u, top: -20 * u }) },
  { corner: 'ne', style: (u: number) => ({ right: -20 * u, top: -20 * u }) },
  { corner: 'se', style: (u: number) => ({ right: -20 * u, bottom: -20 * u }) },
  { corner: 'sw', style: (u: number) => ({ left: -20 * u, bottom: -20 * u }) },
] as const

/**
 * Invisible rotate areas just outside a selected element's corners. Dragging
 * one turns the element about its centre. The top-right one is also a
 * keyboard control: arrows turn by 1°, or 15° with Shift.
 */
export function RotateZones({
  name,
  rotation,
  zoom,
  onStart,
  onRotate,
  onEnd,
}: {
  name: string
  /** The element's rotation in the world, in degrees. */
  rotation: number
  zoom: number
  /** A drag or key press begins; what follows is one undo step. */
  onStart: () => void
  /**
   * `swept` is how far the pointer has turned around the centre since the
   * drag began, in degrees. With `step`, the keyboard turned it by that much.
   */
  onRotate: (
    change: { swept: number; shift: boolean; pointer: ScreenPoint } | { step: number },
  ) => void
  onEnd: () => void
}) {
  const unit = 1 / Math.max(0.05, zoom)
  return (
    <>
      {CORNERS.map(({ corner, style }) => (
        <div
          key={corner}
          data-rotate-zone={corner}
          role={corner === 'ne' ? 'slider' : undefined}
          aria-label={corner === 'ne' ? `Rotate ${name}` : undefined}
          aria-valuemin={corner === 'ne' ? -180 : undefined}
          aria-valuemax={corner === 'ne' ? 180 : undefined}
          aria-valuenow={
            corner === 'ne' ? Math.round(normalizeAngle(rotation)) : undefined
          }
          aria-valuetext={
            corner === 'ne' ? `${Math.round(normalizeAngle(rotation))}°` : undefined
          }
          tabIndex={corner === 'ne' ? 0 : -1}
          className="absolute z-[5] touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          style={{
            ...style(unit),
            width: 18 * unit,
            height: 18 * unit,
            cursor: ROTATE_CURSOR,
          }}
          onDoubleClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => {
            if (event.button !== 0) return
            const center = centerOf(event.currentTarget)
            const start = { x: event.clientX, y: event.clientY }
            const from = Math.atan2(start.y - center.y, start.x - center.x)
            let last = from
            let turned = 0
            onStart()
            track(
              event,
              (moveEvent) => {
                const angle = Math.atan2(
                  moveEvent.clientY - center.y,
                  moveEvent.clientX - center.x,
                )
                // Accumulate small steps, so a full turn and more is fine.
                let step = angle - last
                if (step > Math.PI) step -= 2 * Math.PI
                if (step < -Math.PI) step += 2 * Math.PI
                turned += step
                last = angle
                onRotate({
                  swept: (turned * 180) / Math.PI,
                  shift: moveEvent.shiftKey,
                  pointer: { x: moveEvent.clientX, y: moveEvent.clientY },
                })
              },
              onEnd,
            )
          }}
          onKeyDown={(event) => {
            if (
              event.key !== 'ArrowRight' &&
              event.key !== 'ArrowLeft' &&
              event.key !== 'ArrowUp' &&
              event.key !== 'ArrowDown'
            )
              return
            event.preventDefault()
            event.stopPropagation()
            const size = event.shiftKey ? 15 : 1
            const clockwise = event.key === 'ArrowRight' || event.key === 'ArrowUp'
            onStart()
            onRotate({ step: clockwise ? size : -size })
            onEnd()
          }}
        />
      ))}
    </>
  )
}

const CURSORS = ['ns-resize', 'nesw-resize', 'ew-resize', 'nwse-resize'] as const
const HANDLE_ANGLE: Record<FrameHandle, number> = {
  n: 0,
  ne: 45,
  e: 90,
  se: 135,
  s: 180,
  sw: 225,
  w: 270,
  nw: 315,
}

/** The resize cursor that points along a handle once the element is turned. */
export function rotatedResizeCursor(handle: FrameHandle, rotation: number) {
  const angle = (((HANDLE_ANGLE[handle] + rotation) % 180) + 180) % 180
  return CURSORS[Math.round(angle / 45) % 4]!
}

/**
 * A resize handle for a rotated element. The SDK's resize works in screen
 * axes, so a tilted element resizes here instead, along its own axes; the
 * editor turns the drag into a new frame.
 */
export function RotatedResizeHandle({
  handle,
  label,
  rotation,
  className,
  style,
  onStart,
  onResize,
  onEnd,
}: {
  handle: FrameHandle
  label: string
  rotation: number
  className: string
  style?: CSSProperties
  onStart: () => void
  /** The pointer's movement since the drag began, in screen pixels. */
  onResize: (
    delta: ScreenPoint,
    modifiers: { lockAspect: boolean; fromCenter: boolean },
  ) => void
  onEnd: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title="Hold Shift to keep proportions. Hold Option, Control or Command to resize from the center."
      className={className}
      style={{
        ...style,
        cursor: rotatedResizeCursor(handle, rotation),
        touchAction: 'none',
      }}
      onDoubleClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        const start = { x: event.clientX, y: event.clientY }
        onStart()
        track(
          event,
          (moveEvent) =>
            onResize(
              { x: moveEvent.clientX - start.x, y: moveEvent.clientY - start.y },
              {
                lockAspect: moveEvent.shiftKey,
                fromCenter: moveEvent.altKey || moveEvent.metaKey || moveEvent.ctrlKey,
              },
            ),
          onEnd,
        )
      }}
    />
  )
}
