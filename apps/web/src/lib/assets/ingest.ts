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
  /** True when the source container contains more than one animation frame. */
  animated?: boolean
}

function ascii(bytes: Uint8Array, offset: number, length: number) {
  return String.fromCharCode(...bytes.subarray(offset, offset + length))
}

function animatedWebP(bytes: Uint8Array) {
  if (ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') return false
  for (let offset = 12; offset + 4 <= bytes.length; offset += 1) {
    const first = bytes[offset]!
    const isAnim =
      first === 0x41 &&
      bytes[offset + 1] === 0x4e &&
      bytes[offset + 2] === 0x49 &&
      (bytes[offset + 3] === 0x4d || bytes[offset + 3] === 0x46)
    if (isAnim) return true
    if (
      first === 0x56 &&
      bytes[offset + 1] === 0x50 &&
      bytes[offset + 2] === 0x38 &&
      bytes[offset + 3] === 0x58 &&
      offset + 8 < bytes.length &&
      (bytes[offset + 8]! & 0x02) !== 0
    )
      return true
  }
  return false
}

function animatedPng(bytes: Uint8Array) {
  if (bytes.length < 8 || ascii(bytes, 1, 3) !== 'PNG') return false
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const size = view.getUint32(offset, false)
    if (ascii(bytes, offset + 4, 4) === 'acTL') return true
    const next = offset + 12 + size
    if (next <= offset || next > bytes.length) break
    offset = next
  }
  return false
}

function animatedGif(bytes: Uint8Array) {
  if (!['GIF87a', 'GIF89a'].includes(ascii(bytes, 0, 6)) || bytes.length < 13)
    return false
  let offset = 13
  const packed = bytes[10]!
  if (packed & 0x80) offset += 3 * 2 ** ((packed & 0x07) + 1)
  let frames = 0
  while (offset < bytes.length) {
    const marker = bytes[offset++]
    if (marker === 0x3b) return false
    if (marker === 0x2c) {
      if (++frames > 1) return true
      if (offset + 9 > bytes.length) return false
      const imagePacked = bytes[offset + 8]!
      offset += 9
      if (imagePacked & 0x80) offset += 3 * 2 ** ((imagePacked & 0x07) + 1)
      offset += 1 // LZW minimum code size
    } else if (marker === 0x21) {
      if (offset >= bytes.length) return false
      const label = bytes[offset++]
      if (label === 0xf9) {
        if (offset >= bytes.length) return false
        offset += bytes[offset]! + 1 // block size and terminator
      } else {
        while (offset < bytes.length) {
          const length = bytes[offset++]!
          if (length === 0) break
          offset += length
        }
      }
      continue
    } else {
      return false
    }
    while (offset < bytes.length) {
      const length = bytes[offset++]!
      if (length === 0) break
      offset += length
    }
  }
  return false
}

function animatedAvif(bytes: Uint8Array) {
  if (bytes.length < 16 || ascii(bytes, 4, 4) !== 'ftyp') return false
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const boxSize = view.getUint32(0, false)
  if (boxSize < 16 || boxSize > bytes.length) return false
  for (let offset = 8; offset + 4 <= boxSize; offset += 4) {
    if (ascii(bytes, offset, 4) === 'avis') return true
  }
  return false
}

function detectAnimation(bytes: Uint8Array, mime: string) {
  if (mime === 'image/webp') return animatedWebP(bytes)
  if (mime === 'image/apng' || mime === 'image/png') return animatedPng(bytes)
  if (mime === 'image/gif') return animatedGif(bytes)
  if (mime === 'image/avif') return animatedAvif(bytes)
  return false
}

/** Fast container-marker check for already stored assets; it does not decode. */
export function hasImageAnimationMarkers(bytes: Uint8Array, mime: string) {
  return detectAnimation(bytes, mime)
}

async function detectAnimationFrames(bytes: Uint8Array, mime: string) {
  type Decoder = new (init: { data: Uint8Array; type: string }) => {
    tracks: {
      ready: Promise<void>
      selectedTrack: { frameCount: number } | null
    }
    close: () => void
  }
  const ImageDecoderConstructor = (
    globalThis as typeof globalThis & { ImageDecoder?: Decoder }
  ).ImageDecoder
  if (!ImageDecoderConstructor) return false
  let decoder: InstanceType<Decoder> | undefined
  try {
    decoder = new ImageDecoderConstructor({ data: bytes, type: mime })
    await decoder.tracks.ready
    return (decoder.tracks.selectedTrack?.frameCount ?? 0) > 1
  } catch {
    return false
  } finally {
    decoder?.close()
  }
}

export async function isAnimatedImage(bytes: Uint8Array, mime: string) {
  return detectAnimation(bytes, mime) || (await detectAnimationFrames(bytes, mime))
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
    const sourceBytes = new Uint8Array(await file.arrayBuffer())
    const animated = await isAnimatedImage(sourceBytes, file.type)
    const size = targetSize(bitmap.width, bitmap.height)
    const resized = size.width !== bitmap.width || size.height !== bitmap.height
    const info = {
      mime: file.type,
      ...size,
      ...(options.name ? { name: options.name } : {}),
    }

    if (
      (animated || options.preserveAnimation) &&
      ['image/gif', 'image/apng', 'image/png', 'image/webp'].includes(file.type)
    ) {
      const stored = await store.put(sourceBytes, info)
      return { ...stored, mime: file.type, natural: size, animated }
    }

    if (canKeepAsIs(file, resized)) {
      const stored = await store.put(sourceBytes, info)
      return { ...stored, mime: file.type, natural: size, animated }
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
    return { ...stored, mime: blob.type, natural: size, animated }
  } finally {
    bitmap.close()
  }
}

/** Image files from a paste or drop, in order; everything else is ignored. */
export function imageFilesFrom(data: DataTransfer | null): File[] {
  if (!data) return []
  return Array.from(data.files).filter((file) => file.type.startsWith('image/'))
}
