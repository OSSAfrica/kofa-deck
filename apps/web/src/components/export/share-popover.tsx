import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from '@tanstack/react-router'
import { domToBlob } from 'modern-screenshot'
import { FilePdf, Images, Share } from 'reicon-react'
import { settledPose, type PresentationDocument } from '@kofa/engine'
import { collectAssetIds } from '@kofa/persistence'
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@ui-sdk/react/popover'
import { SvgScene } from '@/components/editor/svg-scene'
import { SvgFillRect } from '@/lib/fills'
import { Button } from '@/components/ui/button'
import { useAssetUrls } from '@/lib/assets/asset-context'
import {
  downloadFile,
  safeFileName,
  slideImageName,
  zipFiles,
} from '@/lib/export/files'
import { ensureDocumentFonts } from '@/lib/fonts/load-fonts'
import { cn } from '@/lib/utils'

type Format = 'pdf' | 'images'

const FORMATS: { id: Format; label: string; hint: string; Icon: typeof FilePdf }[] = [
  {
    id: 'pdf',
    label: 'PDF',
    hint: 'Sharp text and shapes, one slide per page. Best for sending and printing.',
    Icon: FilePdf,
  },
  {
    id: 'images',
    label: 'Images',
    hint: 'Every slide as a PNG, in one ZIP. Handy for chats and social posts.',
    Icon: Images,
  },
]

/** PNGs at twice the slide size: 1920 × 1080 for a 16:9 deck. */
const IMAGE_SCALE = 2

/**
 * The editor's Share button (ADR 0016): export the deck as a PDF, or as a
 * ZIP of slide images. Sharing a link and inviting people come with sync.
 */
export function SharePopover({
  document,
  beforePdfExport,
}: {
  document: PresentationDocument
  beforePdfExport?: () => Promise<void>
}) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [format, setFormat] = useState<Format>('pdf')
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const busy = progress !== null

  const start = async () => {
    setProblem(null)
    if (format === 'pdf') {
      try {
        await beforePdfExport?.()
      } catch {
        setProblem(
          'Your latest changes could not be saved. Try again before exporting.',
        )
        return
      }
      setOpen(false)
      void navigate({ to: '/export/$deckId', params: { deckId: document.id } })
      return
    }
    setProgress({ done: 0, total: document.slides.length })
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" />
          }
        >
          <Share size={15} weight="Outline" aria-hidden />
          Share
        </PopoverTrigger>
        <PopoverContent
          side="bottom"
          align="end"
          sideOffset={8}
          className="kd-pop z-50 w-[min(26rem,calc(100vw-2rem))] space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-[var(--foreground)] shadow-xl"
        >
          <div>
            <PopoverTitle className="text-sm font-semibold">Export</PopoverTitle>
            <p className="mt-0.5 text-xs text-[var(--foreground-muted)]">
              Download “{document.title}” to share it anywhere.
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label="Export format"
            className="grid grid-cols-2 gap-2"
          >
            {FORMATS.map(({ id, label, hint, Icon }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={format === id}
                disabled={busy}
                onClick={() => setFormat(id)}
                className={cn(
                  'flex flex-col items-start gap-1.5 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-60',
                  format === id
                    ? 'border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_6%,transparent)]'
                    : 'border-[var(--border)] hover:border-[var(--foreground-faint)]',
                )}
              >
                <Icon
                  size={20}
                  weight={format === id ? 'Filled' : 'Outline'}
                  className={
                    format === id
                      ? 'text-[var(--accent)]'
                      : 'text-[var(--foreground-muted)]'
                  }
                  aria-hidden
                />
                <span className="text-xs font-medium">{label}</span>
                <span className="text-[11px] leading-snug text-[var(--foreground-muted)]">
                  {hint}
                </span>
              </button>
            ))}
          </div>
          {problem ? (
            <p role="alert" className="text-xs text-[var(--accent-strong)]">
              {problem}
            </p>
          ) : null}
          <div className="flex items-center justify-between gap-3">
            <span
              aria-live="polite"
              className="text-[11px] text-[var(--foreground-muted)]"
            >
              {busy
                ? `Rendering slide ${Math.min(progress.done + 1, progress.total)} of ${progress.total}…`
                : ''}
            </span>
            <Button size="sm" disabled={busy} onClick={() => void start()}>
              {format === 'pdf' ? 'Export PDF' : 'Download images'}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      {progress ? (
        <SlideImageExport
          document={document}
          onProgress={(done) => setProgress({ done, total: document.slides.length })}
          onDone={(error) => {
            setProgress(null)
            if (error) setProblem(error)
            else setOpen(false)
          }}
        />
      ) : null}
    </>
  )
}

/**
 * Draws every slide off-screen with the SVG renderer Present uses, waits for
 * fonts and pictures, then turns each into a PNG and downloads them as a ZIP.
 */
function SlideImageExport({
  document: deck,
  onProgress,
  onDone,
}: {
  document: PresentationDocument
  onProgress: (done: number) => void
  onDone: (error?: string) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const assetUrls = useAssetUrls()
  const { width, height } = deck.format
  const callbacks = useRef({ onProgress, onDone })
  callbacks.current = { onProgress, onDone }

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        await ensureDocumentFonts(deck)
        const assetIds = collectAssetIds(deck)
        await assetUrls?.preload(assetIds)
        await waitFor(() => {
          // Every picture drawn (not a loading tile) before capturing.
          const images = container.current?.querySelectorAll('image').length ?? 0
          return assetIds.size === 0 || images >= countImages(deck)
        })
        // The screenshot step can't load our blob: URLs, so give each
        // picture its bytes directly before capturing.
        await inlineImages(container.current)
        const slides = [
          ...(container.current?.querySelectorAll('svg[data-export-slide]') ?? []),
        ]
        const files: { name: string; bytes: Uint8Array }[] = []
        for (const [index, svg] of slides.entries()) {
          if (cancelled) return
          const blob = await domToBlob(svg as SVGSVGElement, {
            width,
            height,
            scale: IMAGE_SCALE,
            type: 'image/png',
          })
          const title = deck.slides[index]?.title ?? ''
          files.push({
            name: slideImageName(index, slides.length, title),
            bytes: new Uint8Array(await blob.arrayBuffer()),
          })
          callbacks.current.onProgress(index + 1)
        }
        if (cancelled) return
        downloadFile(
          zipFiles(files),
          `${safeFileName(deck.title)}.zip`,
          'application/zip',
        )
        callbacks.current.onDone()
      } catch {
        if (!cancelled)
          callbacks.current.onDone(
            "The slide images couldn't be made. Try again, or export a PDF.",
          )
      }
    })()
    return () => {
      cancelled = true
    }
  }, [assetUrls, deck, height, width])

  return createPortal(
    <div
      ref={container}
      aria-hidden
      style={{
        position: 'fixed',
        left: -100_000,
        top: 0,
        width,
        pointerEvents: 'none',
      }}
    >
      {deck.slides.map((slide) => (
        <svg
          key={slide.id}
          data-export-slide=""
          xmlns="http://www.w3.org/2000/svg"
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          style={{ display: 'block' }}
        >
          <SvgFillRect
            fill={slide.background}
            id={`image-export-background-${slide.id}`}
            width={width}
            height={height}
          />
          <SvgScene nodes={settledPose(slide).root} />
        </svg>
      ))}
    </div>,
    globalThis.document.body,
  )
}

function countImages(deck: PresentationDocument) {
  let count = 0
  const visit = (nodes: PresentationDocument['slides'][number]['root']) => {
    for (const node of nodes) {
      if (!node.visible) continue
      if (node.type === 'image') count += 1
      if (node.type === 'group') visit(node.children)
    }
  }
  for (const slide of deck.slides) visit(slide.root)
  return count
}

async function inlineImages(root: HTMLElement | null) {
  if (!root) return
  const cache = new Map<string, Promise<string>>()
  const asDataUrl = (url: string) => {
    let pending = cache.get(url)
    if (!pending) {
      pending = fetch(url)
        .then((response) => response.blob())
        .then(
          (blob) =>
            new Promise<string>((resolve, reject) => {
              const reader = new FileReader()
              reader.onload = () => resolve(String(reader.result))
              reader.onerror = () => reject(reader.error)
              reader.readAsDataURL(blob)
            }),
        )
      cache.set(url, pending)
    }
    return pending
  }
  await Promise.all(
    [...root.querySelectorAll('image')].map(async (image) => {
      const href = image.getAttribute('href')
      if (href?.startsWith('blob:')) image.setAttribute('href', await asDataUrl(href))
    }),
  )
}

async function waitFor(ready: () => boolean, timeoutMs = 8000) {
  const started = performance.now()
  while (!ready() && performance.now() - started < timeoutMs) {
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
  // Two more frames so the last pictures paint.
  await new Promise((resolve) => requestAnimationFrame(resolve))
  await new Promise((resolve) => requestAnimationFrame(resolve))
}
