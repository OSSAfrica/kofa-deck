'use client'

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { deviceFrameSpec, type DeviceFrameId } from '@kofa/engine'
import { detectPlatform } from '@tanstack/react-hotkeys'
import { DeviceFrameArtwork } from '@/components/editor/device-frame-artwork'
import { Button } from '@/components/ui/button'

type ResizeEdge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
type Gesture =
  | {
      kind: 'move'
      pointerId: number
      startX: number
      startY: number
      left: number
      top: number
    }
  | {
      kind: 'resize'
      pointerId: number
      edge: ResizeEdge
      startX: number
      startY: number
      width: number
      left: number
      top: number
      widthPerPixelX: number
      widthPerPixelY: number
    }

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

function WindowControl({
  label,
  children,
  tone,
  onClick,
}: {
  label: string
  children: ReactNode
  tone: 'mac-close' | 'mac-minimize' | 'mac-maximize' | 'window'
  onClick: () => void
}) {
  const mac = tone.startsWith('mac-')
  const color =
    tone === 'mac-close'
      ? 'bg-[#ff5f57]'
      : tone === 'mac-minimize'
        ? 'bg-[#febc2e]'
        : tone === 'mac-maximize'
          ? 'bg-[#28c840]'
          : ''
  return (
    <Button
      type="button"
      variant="ghost"
      aria-label={label}
      title={label}
      className={
        mac
          ? `group/control relative size-3 min-w-0 rounded-full p-0 text-[9px] leading-none text-black/70 ${color} hover:brightness-95`
          : 'size-8 min-w-8 rounded-none p-0 text-base text-foreground-muted hover:bg-surface-muted hover:text-foreground'
      }
      onPointerDown={(event) => event.stopPropagation()}
      onClick={onClick}
    >
      <span className={mac ? 'opacity-0 group-hover/control:opacity-100' : undefined}>
        {children}
      </span>
    </Button>
  )
}

const TITLE_BAR_HEIGHT = 40
const WINDOW_PADDING = 12
const WINDOW_MARGIN = 12
/** The window's 1px border on each side. */
const WINDOW_BORDER = 2

export function ResponsivePreviewWindow({
  device,
  viewportWidth,
  contentHeight,
  background,
  boundsWidth,
  boundsHeight,
  children,
  onViewportWidthChange,
  onClose,
}: {
  device: DeviceFrameId
  viewportWidth: number
  contentHeight: number
  background: string
  boundsWidth: number
  boundsHeight: number
  children: ReactNode
  onViewportWidthChange: (width: number) => void
  onClose: () => void
}) {
  const spec = deviceFrameSpec(device)
  const frameScale = viewportWidth / spec.screen.width
  const frameWidth = spec.width * frameScale
  const frameHeight = spec.height * frameScale
  // The whole device fits the stage: title bar, padding and margins included.
  const fitScale = Math.max(
    0.1,
    Math.min(
      (boundsWidth - WINDOW_MARGIN * 2 - WINDOW_PADDING * 2 - WINDOW_BORDER) /
        frameWidth,
      (boundsHeight -
        WINDOW_MARGIN * 2 -
        TITLE_BAR_HEIGHT -
        WINDOW_PADDING * 2 -
        WINDOW_BORDER) /
        frameHeight,
    ),
  )
  const [displayScale, setDisplayScale] = useState(() => Math.min(1, fitScale))
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null)
  const [minimized, setMinimized] = useState(false)
  const [maximized, setMaximized] = useState(false)
  const gesture = useRef<Gesture | null>(null)
  const mac = detectPlatform() === 'mac'
  const scale = maximized ? fitScale : Math.min(displayScale, fitScale)
  const renderedFrameWidth = frameWidth * scale
  const renderedFrameHeight = frameHeight * scale
  const screenHeight = spec.screen.height * frameScale
  const windowWidth = maximized
    ? Math.max(200, boundsWidth - 24)
    : Math.min(
        boundsWidth - WINDOW_MARGIN * 2,
        renderedFrameWidth + WINDOW_PADDING * 2 + WINDOW_BORDER,
      )
  const windowHeight = minimized
    ? 40
    : maximized
      ? Math.max(160, boundsHeight - 24)
      : Math.min(
          boundsHeight - WINDOW_MARGIN * 2,
          renderedFrameHeight + TITLE_BAR_HEIGHT + WINDOW_PADDING * 2 + WINDOW_BORDER,
        )
  const left = maximized
    ? 12
    : clamp(
        position?.x ?? (boundsWidth - windowWidth) / 2,
        0,
        boundsWidth - windowWidth,
      )
  const top = maximized
    ? WINDOW_MARGIN
    : clamp(
        position?.y ?? (boundsHeight - windowHeight) / 2,
        0,
        boundsHeight - windowHeight,
      )
  const resizeLimit = Math.max(
    320,
    Math.floor(
      ((boundsWidth - 48) / Math.max(scale, 0.1)) * (spec.screen.width / spec.width),
    ),
  )

  useEffect(() => {
    setDisplayScale(Math.min(1, fitScale))
    // Refit when the stage or device changes, not on every resize gesture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundsWidth, boundsHeight, device])

  const beginMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return
    if (maximized) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = {
      kind: 'move',
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      left,
      top,
    }
  }

  const beginResize = (
    edge: ResizeEdge,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = {
      kind: 'resize',
      pointerId: event.pointerId,
      edge,
      startX: event.clientX,
      startY: event.clientY,
      width: viewportWidth,
      left,
      top,
      widthPerPixelX: (spec.width / spec.screen.width) * scale,
      widthPerPixelY: (spec.height / spec.screen.width) * scale,
    }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const active = gesture.current
    if (!active || active.pointerId !== event.pointerId) return
    if (active.kind === 'move') {
      setPosition({
        x: clamp(
          active.left + event.clientX - active.startX,
          0,
          boundsWidth - windowWidth,
        ),
        y: clamp(
          active.top + event.clientY - active.startY,
          0,
          boundsHeight - windowHeight,
        ),
      })
      return
    }

    const deltaX = event.clientX - active.startX
    const deltaY = event.clientY - active.startY
    const fromHorizontal = active.edge.includes('e')
      ? deltaX / active.widthPerPixelX
      : active.edge.includes('w')
        ? -deltaX / active.widthPerPixelX
        : null
    const fromVertical = active.edge.includes('s')
      ? deltaY / active.widthPerPixelY
      : active.edge.includes('n')
        ? -deltaY / active.widthPerPixelY
        : null
    const widthDelta =
      fromHorizontal === null
        ? fromVertical!
        : fromVertical === null
          ? fromHorizontal
          : (fromHorizontal + fromVertical) / 2
    const nextWidth = clamp(active.width + widthDelta, 280, resizeLimit)
    const actualDelta = nextWidth - active.width
    onViewportWidthChange(Math.round(nextWidth))
    setPosition({
      x: clamp(
        active.left +
          (active.edge.includes('w') ? -actualDelta * active.widthPerPixelX : 0),
        0,
        boundsWidth - windowWidth,
      ),
      y: clamp(
        active.top +
          (active.edge.includes('n') ? -actualDelta * active.widthPerPixelY : 0),
        0,
        boundsHeight - windowHeight,
      ),
    })
  }

  const finishGesture = () => {
    gesture.current = null
  }

  const handleResizeKey = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const delta = event.shiftKey ? 32 : 8
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      onViewportWidthChange(clamp(viewportWidth + delta, 280, resizeLimit))
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      onViewportWidthChange(clamp(viewportWidth - delta, 280, resizeLimit))
    }
  }

  const controls = mac ? (
    <div className="flex shrink-0 items-center gap-2 px-3">
      <WindowControl label="Close preview" tone="mac-close" onClick={onClose}>
        ×
      </WindowControl>
      <WindowControl
        label={minimized ? 'Restore preview' : 'Minimize preview'}
        tone="mac-minimize"
        onClick={() => setMinimized((value) => !value)}
      >
        −
      </WindowControl>
      <WindowControl
        label={maximized ? 'Restore preview size' : 'Maximize preview'}
        tone="mac-maximize"
        onClick={() => setMaximized((value) => !value)}
      >
        {maximized ? '↙' : '↗'}
      </WindowControl>
    </div>
  ) : (
    <div className="ml-auto flex shrink-0 items-center">
      <WindowControl
        label={minimized ? 'Restore preview' : 'Minimize preview'}
        tone="window"
        onClick={() => setMinimized((value) => !value)}
      >
        _
      </WindowControl>
      <WindowControl
        label={maximized ? 'Restore preview size' : 'Maximize preview'}
        tone="window"
        onClick={() => setMaximized((value) => !value)}
      >
        {maximized ? '▣' : '□'}
      </WindowControl>
      <WindowControl label="Close preview" tone="window" onClick={onClose}>
        ×
      </WindowControl>
    </div>
  )

  const edges: {
    edge: ResizeEdge
    className: string
    cursor: string
    label: string
  }[] = [
    {
      edge: 'n',
      className: 'inset-x-3 -top-1.5 h-3',
      cursor: 'ns-resize',
      label: 'top',
    },
    {
      edge: 's',
      className: 'inset-x-3 -bottom-1.5 h-3',
      cursor: 'ns-resize',
      label: 'bottom',
    },
    {
      edge: 'e',
      className: 'inset-y-3 -right-1.5 w-3',
      cursor: 'ew-resize',
      label: 'right',
    },
    {
      edge: 'w',
      className: 'inset-y-3 -left-1.5 w-3',
      cursor: 'ew-resize',
      label: 'left',
    },
    {
      edge: 'ne',
      className: '-right-1.5 -top-1.5 size-3',
      cursor: 'nesw-resize',
      label: 'top right',
    },
    {
      edge: 'nw',
      className: '-left-1.5 -top-1.5 size-3',
      cursor: 'nwse-resize',
      label: 'top left',
    },
    {
      edge: 'se',
      className: '-bottom-1.5 -right-1.5 size-3',
      cursor: 'nwse-resize',
      label: 'bottom right',
    },
    {
      edge: 'sw',
      className: '-bottom-1.5 -left-1.5 size-3',
      cursor: 'nesw-resize',
      label: 'bottom left',
    },
  ]

  return (
    <section
      aria-label={`${spec.name} responsive preview window`}
      className="absolute z-50 flex flex-col overflow-visible rounded-xl border border-border bg-surface shadow-[0_16px_48px_rgba(22,30,28,0.22)]"
      style={{
        left,
        top,
        width: windowWidth,
        height: windowHeight,
        maxWidth: boundsWidth - 24,
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={finishGesture}
      onPointerCancel={finishGesture}
    >
      <div
        className="relative flex h-10 shrink-0 touch-none items-center border-b border-border bg-surface px-1"
        style={{ cursor: maximized ? 'default' : 'grab' }}
        onPointerDown={beginMove}
      >
        {controls}
        <span
          className={`truncate text-[11px] font-medium text-foreground-muted ${mac ? 'absolute left-1/2 -translate-x-1/2' : 'pl-2'}`}
        >
          {spec.name} · {Math.round(viewportWidth)}px
        </span>
      </div>
      {!minimized ? (
        <div
          className="min-h-0 flex-1 overflow-auto bg-surface-muted p-3"
          style={{
            maxHeight: maximized ? undefined : boundsHeight - 64,
            maxWidth: windowWidth,
          }}
        >
          <div
            className="relative mx-auto"
            style={{
              width: renderedFrameWidth,
              height: renderedFrameHeight,
            }}
          >
            <div
              className="absolute left-0 top-0 origin-top-left"
              style={{
                width: frameWidth,
                height: frameHeight,
                transform: `scale(${scale})`,
              }}
            >
              <DeviceFrameArtwork
                device={device}
                part="back"
                className="pointer-events-none absolute inset-0 h-full w-full"
                preserveAspectRatio="none"
              />
              <div
                className="absolute overflow-hidden"
                style={{
                  left: spec.screen.x * frameScale,
                  top: spec.screen.y * frameScale,
                  width: viewportWidth,
                  height: screenHeight,
                  borderRadius: spec.screen.radius * frameScale,
                  background,
                }}
              >
                <div
                  className="relative overflow-y-auto overflow-x-hidden overscroll-contain"
                  style={{ width: viewportWidth, height: screenHeight }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: viewportWidth,
                      height: Math.max(screenHeight, contentHeight),
                    }}
                  >
                    {children}
                  </div>
                </div>
              </div>
              <DeviceFrameArtwork
                device={device}
                part="front"
                className="pointer-events-none absolute inset-0 h-full w-full"
                preserveAspectRatio="none"
              />
            </div>
          </div>
        </div>
      ) : null}
      {!minimized && !maximized
        ? edges.map(({ edge, className, cursor, label }) => (
            <button
              key={edge}
              type="button"
              aria-label={`Resize preview from the ${label}`}
              title="Resize while keeping the device screen proportions"
              className={`absolute z-20 touch-none rounded-sm bg-transparent hover:bg-accent/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
              style={{ cursor }}
              onPointerDown={(event) => beginResize(edge, event)}
              onKeyDown={handleResizeKey}
            />
          ))
        : null}
    </section>
  )
}
