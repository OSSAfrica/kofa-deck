import {
  deviceFrameSpec,
  worldToParent,
  type GroupNode,
  type ImageNode,
  type Point,
} from '@kofa/engine'
import type { IngestedImage } from './ingest'

const SLIDE_MARGIN = 48
const IMAGE_STACK_OFFSET = 18

/** Places an ingested image wholly inside the slide, preserving its aspect. */
export function createPlacedImageNode({
  fileName,
  image,
  id,
  slideSize,
  point,
  parentGroups = [],
  zIndex,
  stackIndex = 0,
}: {
  fileName: string
  image: IngestedImage
  id: string
  slideSize: { width: number; height: number }
  point: Point | null
  parentGroups?: readonly GroupNode[]
  zIndex: number
  stackIndex?: number
}): ImageNode {
  const parentFrame = parentGroups.at(-1)
  if (parentFrame?.frame) {
    const spec = deviceFrameSpec(parentFrame.frame.device)
    const scaleX = parentFrame.transform.width / spec.width
    const scaleY = parentFrame.transform.height / spec.height
    return {
      id,
      type: 'image',
      name: fileName.replace(/\.[^.]+$/, '') || 'Image',
      visible: true,
      locked: false,
      assetId: image.assetId,
      fit: 'cover',
      alt: '',
      natural: image.natural,
      transform: {
        x: spec.screen.x * scaleX,
        y: spec.screen.y * scaleY,
        width: spec.screen.width * scaleX,
        height: spec.screen.height * scaleY,
        rotation: 0,
        opacity: 1,
        zIndex,
      },
    }
  }

  const safeWidth = Math.max(1, slideSize.width - SLIDE_MARGIN * 2)
  const safeHeight = Math.max(1, slideSize.height - SLIDE_MARGIN * 2)
  const scale = Math.min(
    1,
    safeWidth / image.natural.width,
    safeHeight / image.natural.height,
  )
  const width = image.natural.width * scale
  const height = image.natural.height * scale
  const worldCenter = {
    x: point?.x ?? slideSize.width / 2,
    y: point?.y ?? slideSize.height / 2,
  }
  const center = {
    x: clamp(
      worldCenter.x + IMAGE_STACK_OFFSET * stackIndex,
      SLIDE_MARGIN + width / 2,
      slideSize.width - SLIDE_MARGIN - width / 2,
    ),
    y: clamp(
      worldCenter.y + IMAGE_STACK_OFFSET * stackIndex,
      SLIDE_MARGIN + height / 2,
      slideSize.height - SLIDE_MARGIN - height / 2,
    ),
  }
  const localCenter = worldToParent({ parents: [...parentGroups] }, center)

  return {
    id,
    type: 'image',
    name: fileName.replace(/\.[^.]+$/, '') || 'Image',
    visible: true,
    locked: false,
    assetId: image.assetId,
    fit: 'contain',
    alt: '',
    natural: image.natural,
    transform: {
      x: localCenter.x - width / 2,
      y: localCenter.y - height / 2,
      width,
      height,
      rotation: 0,
      opacity: 1,
      zIndex,
    },
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}
