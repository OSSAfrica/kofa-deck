'use client'

import {
  DEFAULT_IMAGE_CROP,
  IMAGE_CROP_MAX_ZOOM,
  clampImageCrop,
  imageCropRect,
  panImageCrop,
  zoomImageCrop,
  type ImageCrop,
  type ImageNode,
} from '@kofa/engine'
import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { useAssetUrl } from '@/lib/assets/asset-context'
import { presenterDataUrl } from '@/lib/illustrations/presenter'

/**
 * Crop mode for a Fill image (ADR 0022), drawn over the image's frame on the
 * canvas. The whole picture shows faintly around the frame; drag it, or use
 * the arrow keys, to choose what shows, and zoom with the slider or the
 * wheel. Enter, Escape, Done or a click elsewhere finishes.
 */
export function ImageCropEditor({
  node,
  canvasZoom,
  onStart,
  onChange,
  onDone,
}: {
  node: ImageNode
  /** The canvas zoom, to turn screen pixels into slide pixels. */
  canvasZoom: number
  /** A drag, key press or zoom begins; what follows is one undo step. */
  onStart: () => void
  onChange: (crop: ImageCrop) => void
  onDone: () => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const asset = useAssetUrl(node.assetId)
  const source = node.illustration
    ? presenterDataUrl(node.illustration)
    : asset.state === 'ready'
      ? asset.url
      : null
  const frame = { width: node.transform.width, height: node.transform.height }
  const crop = clampImageCrop(node.natural, frame, node.crop ?? DEFAULT_IMAGE_CROP)
  const rect = imageCropRect(node.natural, frame, crop)
  const unit = 1 / Math.max(0.05, canvasZoom)
  const latest = useRef({ crop, onChange, onStart, onDone })
  latest.current = { crop, onChange, onStart, onDone }

  useEffect(() => {
    surface.current?.focus({ preventScroll: true })
  }, [])

  // Wheel zooms the picture here instead of the canvas; needs a non-passive listener.
  useEffect(() => {
    const element = root.current
    if (!element) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      event.stopPropagation()
      const { crop: current, onChange: change, onStart: start } = latest.current
      start()
      change(
        zoomImageCrop(
          node.natural,
          frame,
          current,
          current.zoom * Math.exp(-event.deltaY * 0.002),
        ),
      )
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [node.natural, frame.width, frame.height]) // eslint-disable-line react-hooks/exhaustive-deps

  // A press outside the image and its toolbar finishes cropping.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node))
        latest.current.onDone()
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [])

  return (
    <div
      ref={root}
      className="absolute inset-0 z-30"
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
      // Enter and Escape finish from anywhere in crop mode, the slider included.
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== 'Escape') return
        if ((event.target as HTMLElement).closest('button')) return
        event.preventDefault()
        event.stopPropagation()
        onDone()
      }}
    >
      <div
        ref={surface}
        role="application"
        tabIndex={0}
        aria-label={`Crop ${node.name}. Drag or use the arrow keys to move the picture, plus and minus to zoom, Enter to finish.`}
        className="absolute cursor-grab touch-none outline-none active:cursor-grabbing"
        style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          event.stopPropagation()
          event.preventDefault()
          const target = event.currentTarget
          target.setPointerCapture(event.pointerId)
          const start = { x: event.clientX, y: event.clientY, crop }
          onStart()
          const move = (moveEvent: PointerEvent) =>
            latest.current.onChange(
              panImageCrop(
                node.natural,
                frame,
                start.crop,
                (moveEvent.clientX - start.x) * unit,
                (moveEvent.clientY - start.y) * unit,
              ),
            )
          const end = () => {
            target.removeEventListener('pointermove', move)
            target.removeEventListener('pointerup', end)
            target.removeEventListener('pointercancel', end)
          }
          target.addEventListener('pointermove', move)
          target.addEventListener('pointerup', end)
          target.addEventListener('pointercancel', end)
        }}
        onKeyDown={(event) => {
          const step = event.shiftKey ? 1 : 8
          const moves: Record<string, [number, number]> = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
          }
          const move = moves[event.key]
          if (move) {
            event.preventDefault()
            event.stopPropagation()
            onStart()
            onChange(panImageCrop(node.natural, frame, crop, move[0], move[1]))
            return
          }
          if (event.key === '+' || event.key === '=' || event.key === '-') {
            event.preventDefault()
            event.stopPropagation()
            onStart()
            onChange(
              zoomImageCrop(
                node.natural,
                frame,
                crop,
                crop.zoom * (event.key === '-' ? 1 / 1.1 : 1.1),
              ),
            )
            return
          }
        }}
      >
        {source ? (
          <img
            src={source}
            alt=""
            draggable={false}
            className="kd-fade-in pointer-events-none size-full max-w-none select-none opacity-40"
          />
        ) : null}
      </div>
      {/* The frame: what shows on the slide. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 outline-dashed outline-accent"
        style={{ outlineWidth: 2 * unit }}
      />
      <div
        className="kd-fade-in absolute left-1/2 flex items-center gap-2 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1.5 text-foreground shadow-lg"
        style={{
          top: `calc(100% + ${10 * unit}px)`,
          transform: `translateX(-50%) scale(${unit})`,
          transformOrigin: 'top center',
        }}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <span className="text-[11px] font-medium text-foreground-muted">Zoom</span>
        <Slider
          aria-label="Crop zoom"
          className="w-28"
          min={1}
          max={IMAGE_CROP_MAX_ZOOM}
          step={0.01}
          value={[crop.zoom]}
          onPointerDown={onStart}
          onKeyDown={onStart}
          onValueChange={([zoom]) =>
            onChange(zoomImageCrop(node.natural, frame, crop, zoom!))
          }
        />
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 px-2 text-xs"
          onClick={() => {
            onStart()
            onChange(DEFAULT_IMAGE_CROP)
          }}
        >
          Reset
        </Button>
        <Button type="button" size="sm" className="h-7 px-2.5 text-xs" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  )
}
