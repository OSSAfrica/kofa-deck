import { useEffect, useRef, useState } from 'react'
import { Sticker, X } from 'reicon-react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { STICKER_UPLOAD_EVENT } from '@/lib/assets/media-library'

type ToastState = { count: number; phase: 'enter' | 'exit' }

export function StickerUploadToast({ onOpenStickers }: { onOpenStickers: () => void }) {
  const [toast, setToast] = useState<ToastState | null>(null)
  const hideTimer = useRef<number | null>(null)
  const removeTimer = useRef<number | null>(null)

  useEffect(() => {
    const clearTimers = () => {
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current)
      if (removeTimer.current !== null) window.clearTimeout(removeTimer.current)
    }
    const show = (event: Event) => {
      const count = (event as CustomEvent<{ count?: number }>).detail?.count ?? 1
      clearTimers()
      setToast({ count, phase: 'enter' })
      hideTimer.current = window.setTimeout(() => {
        setToast({ count, phase: 'exit' })
        removeTimer.current = window.setTimeout(() => setToast(null), 180)
      }, 4200)
    }
    window.addEventListener(STICKER_UPLOAD_EVENT, show)
    return () => {
      window.removeEventListener(STICKER_UPLOAD_EVENT, show)
      clearTimers()
    }
  }, [])

  const dismiss = () => {
    if (!toast || toast.phase === 'exit') return
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current)
    setToast({ ...toast, phase: 'exit' })
    removeTimer.current = window.setTimeout(() => setToast(null), 180)
  }

  if (!toast || typeof document === 'undefined') return null
  const label = `${toast.count} animated image${toast.count === 1 ? '' : 's'} added as ${toast.count === 1 ? 'a sticker' : 'stickers'}`

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      data-state={toast.phase}
      className="kd-sticker-toast group fixed bottom-5 left-1/2 z-[120] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-surface px-2.5 py-2 text-foreground shadow-xl"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent/10 text-accent-strong">
        <Sticker size={17} aria-hidden="true" />
      </span>
      <span className="min-w-0 truncate text-xs font-medium">{label}</span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 shrink-0 rounded-full px-2.5 text-xs"
        onClick={() => {
          onOpenStickers()
          dismiss()
        }}
      >
        View stickers
      </Button>
      <button
        type="button"
        aria-label="Dismiss notification"
        className="grid size-7 shrink-0 place-items-center rounded-full text-foreground-muted opacity-0 transition-opacity hover:bg-surface-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100 group-focus-within:opacity-100"
        onClick={dismiss}
      >
        <X size={15} aria-hidden="true" />
      </button>
    </div>,
    document.body,
  )
}
