import type { AssetStore } from '@kofa/persistence'

/**
 * Turns a picked, pasted or dropped file into a stored image asset
 * (ADR 0014), with browser built-ins only:
 *
 * 1. `createImageBitmap` decodes it;
 * 2. an `OffscreenCanvas` scales it down to MAX_EDGE on its long side;
 * 3. `convertToBlob` re-encodes it as WebP, or as JPEG or PNG where the
 *    browser can't write WebP (Safari);
 * 4. the asset store hashes and keeps it.
 *
 * A small image already in a web format is kept byte for byte.
 */

export const MAX_EDGE = 2560
export const MAX_INPUT_BYTES = 30 * 1024 * 1024
/** Small web-format files are kept as they are, without re-encoding. */
export const KEEP_AS_IS_BYTES = 1.5 * 1024 * 1024
export const WEBP_QUALITY = 0.86
export const JPEG_QUALITY = 0.88

export const ACCEPTED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/apng',
] as const
/** For `<input type="file" accept>`. */
export const IMAGE_ACCEPT = ACCEPTED_IMAGE_TYPES.join(',')
const KEEPABLE = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/avif'])

export const INGEST_FAILED_MESSAGE =
  "This image couldn't be added. Try a PNG, JPEG or WebP under 30 MB."

export class ImageIngestError extends Error {
  constructor(message = INGEST_FAILED_MESSAGE) {
    super(message)
    this.name = 'ImageIngestError'
  }
}

export type IngestedImage = {
  assetId: string
  mime: string
  /** The stored image's own size, after any downscaling. */
  natural: { width: number; height: number }
  /** False when the same picture was already stored. */
  created: boolean
}

/** The stored size: the long edge capped at `max`, aspect ratio kept, whole pixels. */
export function targetSize(width: number, height: number, max = MAX_EDGE) {
  const scale = Math.min(1, max / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/** Whether the original bytes can be stored unchanged. */
export function canKeepAsIs(file: { type: string; size: number }, resized: boolean) {
  return !resized && KEEPABLE.has(file.type) && file.size <= KEEP_AS_IS_BYTES
}

/**
 * When WebP isn't available: JPEG for opaque pictures, PNG to keep
 * transparency.
 */
export function fallbackType(hasAlpha: boolean): 'image/png' | 'image/jpeg' {
  return hasAlpha ? 'image/png' : 'image/jpeg'
}

type Canvas = OffscreenCanvas | HTMLCanvasElement

function makeCanvas(width: number, height: number): Canvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function encode(canvas: Canvas, type: string, quality?: number): Promise<Blob | null> {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type, quality })
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

function hasTransparency(
  context: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  const { data } = context.getImageData(0, 0, width, height)
  for (let index = 3; index < data.length; index += 4)
    if (data[index]! < 255) return true
  return false
}

export async function ingestImage(
  file: Blob,
  store: AssetStore,
  options: { preserveAnimation?: boolean; name?: string } = {},
): Promise<IngestedImage> {
  if (
    !ACCEPTED_IMAGE_TYPES.includes(file.type as (typeof ACCEPTED_IMAGE_TYPES)[number])
  )
    throw new ImageIngestError()
  if (file.size > MAX_INPUT_BYTES) throw new ImageIngestError()

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new ImageIngestError()
  }
  try {
    const size = targetSize(bitmap.width, bitmap.height)
    const resized = size.width !== bitmap.width || size.height !== bitmap.height
    const info = {
      mime: file.type,
      ...size,
      ...(options.name ? { name: options.name } : {}),
    }

    if (
      options.preserveAnimation &&
      ['image/gif', 'image/apng', 'image/webp'].includes(file.type)
    ) {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const stored = await store.put(bytes, info)
      return { ...stored, mime: file.type, natural: size }
    }

    if (canKeepAsIs(file, resized)) {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const stored = await store.put(bytes, info)
      return { ...stored, mime: file.type, natural: size }
    }

    const canvas = makeCanvas(size.width, size.height)
    const context = canvas.getContext('2d') as
      | OffscreenCanvasRenderingContext2D
      | CanvasRenderingContext2D
      | null
    if (!context) throw new ImageIngestError()
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap, 0, 0, size.width, size.height)

    let blob = await encode(canvas, 'image/webp', WEBP_QUALITY)
    // Safari can't write WebP and quietly hands back PNG instead.
    if (!blob || blob.type !== 'image/webp') {
      const type = fallbackType(hasTransparency(context, size.width, size.height))
      blob = await encode(
        canvas,
        type,
        type === 'image/jpeg' ? JPEG_QUALITY : undefined,
      )
    }
    if (!blob) throw new ImageIngestError()
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const stored = await store.put(bytes, { ...info, mime: blob.type })
    return { ...stored, mime: blob.type, natural: size }
  } finally {
    bitmap.close()
  }
}

/** Image files from a paste or drop, in order; everything else is ignored. */
export function imageFilesFrom(data: DataTransfer | null): File[] {
  if (!data) return []
  return Array.from(data.files).filter((file) => file.type.startsWith('image/'))
}
