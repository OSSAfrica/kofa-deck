import type { Size } from './index.ts'

/**
 * Image crop (ADR 0022): where a Fill picture sits inside its frame. Without
 * a crop, the picture fills the frame and is centred, like CSS `object-fit:
 * cover`. A crop zooms in further and chooses which point of the picture is
 * centred in the frame. Pure geometry, shared by every renderer.
 */
export type ImageCrop = {
  /** 1 fills the frame exactly; 2 shows half as much of the picture. */
  zoom: number
  /** The point of the picture at the frame's centre, from 0 (left) to 1 (right). */
  x: number
  /** From 0 (top) to 1 (bottom). */
  y: number
}

export const IMAGE_CROP_MAX_ZOOM = 8
export const DEFAULT_IMAGE_CROP: ImageCrop = { zoom: 1, x: 0.5, y: 0.5 }

export type CropRect = { x: number; y: number; width: number; height: number }

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

/** The picture's drawn size at a zoom: large enough to cover the frame. */
function pictureSize(natural: Size, frame: Size, zoom: number): Size {
  const cover = Math.max(
    frame.width / Math.max(1, natural.width),
    frame.height / Math.max(1, natural.height),
  )
  const scale = cover * clamp(zoom, 1, IMAGE_CROP_MAX_ZOOM)
  return { width: natural.width * scale, height: natural.height * scale }
}

/** Keeps the picture covering the frame: no empty edges at any zoom. */
export function clampImageCrop(natural: Size, frame: Size, crop: ImageCrop): ImageCrop {
  const zoom = clamp(Number.isFinite(crop.zoom) ? crop.zoom : 1, 1, IMAGE_CROP_MAX_ZOOM)
  const picture = pictureSize(natural, frame, zoom)
  const halfX = picture.width > 0 ? frame.width / (2 * picture.width) : 0.5
  const halfY = picture.height > 0 ? frame.height / (2 * picture.height) : 0.5
  return {
    zoom,
    x: clamp(Number.isFinite(crop.x) ? crop.x : 0.5, halfX, 1 - halfX),
    y: clamp(Number.isFinite(crop.y) ? crop.y : 0.5, halfY, 1 - halfY),
  }
}

/** Where the whole picture is drawn, in the frame's coordinates. */
export function imageCropRect(natural: Size, frame: Size, crop?: ImageCrop): CropRect {
  const safe = clampImageCrop(natural, frame, crop ?? DEFAULT_IMAGE_CROP)
  const picture = pictureSize(natural, frame, safe.zoom)
  return {
    x: frame.width / 2 - safe.x * picture.width,
    y: frame.height / 2 - safe.y * picture.height,
    width: picture.width,
    height: picture.height,
  }
}

/** Moves the picture by a drag of (dx, dy) frame pixels. */
export function panImageCrop(
  natural: Size,
  frame: Size,
  crop: ImageCrop | undefined,
  dx: number,
  dy: number,
): ImageCrop {
  const safe = clampImageCrop(natural, frame, crop ?? DEFAULT_IMAGE_CROP)
  const picture = pictureSize(natural, frame, safe.zoom)
  return clampImageCrop(natural, frame, {
    zoom: safe.zoom,
    x: safe.x - dx / Math.max(1, picture.width),
    y: safe.y - dy / Math.max(1, picture.height),
  })
}

/** Zooms about the frame's centre, keeping the same point of the picture there. */
export function zoomImageCrop(
  natural: Size,
  frame: Size,
  crop: ImageCrop | undefined,
  zoom: number,
): ImageCrop {
  const safe = crop ?? DEFAULT_IMAGE_CROP
  return clampImageCrop(natural, frame, { ...safe, zoom })
}

/** True when a crop draws the same as no crop. */
export function isDefaultImageCrop(natural: Size, frame: Size, crop?: ImageCrop) {
  if (!crop) return true
  const a = imageCropRect(natural, frame, crop)
  const b = imageCropRect(natural, frame)
  return (
    Math.abs(a.x - b.x) < 0.01 &&
    Math.abs(a.y - b.y) < 0.01 &&
    Math.abs(a.width - b.width) < 0.01
  )
}
