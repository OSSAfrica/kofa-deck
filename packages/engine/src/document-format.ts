import type { PresentationDocument, SceneNode, Size } from './index.ts'
import { isGroup, scaleNode, walkNodes, worldBounds } from './scene-graph.ts'

export const FORMAT_LIMITS = {
  minSide: 320,
  maxSide: 7680,
  maxArea: 33_177_600,
} as const

export const SLIDE_SIZE_PRESETS = {
  widescreen: { label: '16:9', width: 960, height: 540 },
  standard: { label: '4:3', width: 960, height: 720 },
  portrait: { label: '9:16', width: 540, height: 960 },
} as const

export function isValidSlideSize(size: Size): boolean {
  return (
    Number.isInteger(size.width) &&
    Number.isInteger(size.height) &&
    Number.isFinite(size.width) &&
    Number.isFinite(size.height) &&
    size.width >= FORMAT_LIMITS.minSide &&
    size.height >= FORMAT_LIMITS.minSide &&
    size.width <= FORMAT_LIMITS.maxSide &&
    size.height <= FORMAT_LIMITS.maxSide &&
    size.width * size.height <= FORMAT_LIMITS.maxArea
  )
}

/** Resize every slide uniformly around the old page centre, preserving content proportions. */
export function resizeDocumentFormat(
  document: PresentationDocument,
  size: Size,
): PresentationDocument {
  if (!isValidSlideSize(size))
    throw new RangeError('Slide size is outside the supported limits')
  const { width: oldWidth, height: oldHeight } = document.format
  if (oldWidth === size.width && oldHeight === size.height) return document

  // A page-based ratio compounds when switching aspect ratios: after the first
  // change, the composition occupies only part of the page, but the next change
  // still treats the whole page as its scale baseline. Use the current slide
  // composition bounds to compute a relative fit ratio instead. This keeps the
  // scale stable across repeated round trips while applying one scale to the deck.
  const slideBounds = document.slides.flatMap((slide) => {
    const bounds = [...walkNodes(slide.root)]
      .filter(({ node }) => !isGroup(node))
      .map((entry) => worldBounds(entry))
    if (bounds.length === 0) return []
    const left = bounds.reduce((value, item) => Math.min(value, item.x), Infinity)
    const top = bounds.reduce((value, item) => Math.min(value, item.y), Infinity)
    const right = bounds.reduce(
      (value, item) => Math.max(value, item.x + item.width),
      -Infinity,
    )
    const bottom = bounds.reduce(
      (value, item) => Math.max(value, item.y + item.height),
      -Infinity,
    )
    return [{ width: right - left, height: bottom - top }]
  })
  const compositionWidth = Math.max(0, ...slideBounds.map((bounds) => bounds.width))
  const compositionHeight = Math.max(0, ...slideBounds.map((bounds) => bounds.height))
  const fitScale = (width: number, height: number) =>
    compositionWidth > 0 && compositionHeight > 0
      ? Math.min(width / compositionWidth, height / compositionHeight)
      : Math.min(width / oldWidth, height / oldHeight)
  const scale = fitScale(size.width, size.height) / fitScale(oldWidth, oldHeight)
  const offsetX = (size.width - oldWidth * scale) / 2
  const offsetY = (size.height - oldHeight * scale) / 2
  const scaleContent = (node: SceneNode): SceneNode => {
    if (node.type === 'group')
      return { ...node, children: node.children.map(scaleContent) }
    if (node.type === 'sticky') {
      return {
        ...node,
        typography: {
          ...node.typography,
          fontSize: node.typography.fontSize * scale,
          letterSpacing: node.typography.letterSpacing * scale,
        },
        ...(node.runs
          ? {
              runs: node.runs.map((run) => ({
                ...run,
                style: {
                  ...run.style,
                  ...(run.style.fontSize === undefined
                    ? {}
                    : { fontSize: run.style.fontSize * scale }),
                  ...(run.style.letterSpacing === undefined
                    ? {}
                    : { letterSpacing: run.style.letterSpacing * scale }),
                },
              })),
            }
          : {}),
      }
    }
    if (node.type === 'table') {
      return {
        ...node,
        textStyle: { ...node.textStyle, fontSize: node.textStyle.fontSize * scale },
        ...(node.rowHeights
          ? { rowHeights: node.rowHeights.map((height) => height * scale) }
          : {}),
      }
    }
    if (node.type === 'shape' && node.style) {
      const radius = node.style.borderRadius
      const match = radius ? /^(\d+(?:\.\d+)?)px$/.exec(radius) : null
      return {
        ...node,
        style: {
          ...node.style,
          ...(match ? { borderRadius: `${Number(match[1]) * scale}px` } : {}),
          ...(node.style.stroke
            ? {
                stroke: {
                  ...node.style.stroke,
                  width: node.style.stroke.width * scale,
                },
              }
            : {}),
        },
      }
    }
    return node
  }
  const scaleRoot = (node: SceneNode): SceneNode => {
    const resized = scaleContent(
      scaleNode(node, {
        width: node.transform.width * scale,
        height: node.transform.height * scale,
      }),
    )
    return {
      ...resized,
      transform: {
        ...resized.transform,
        x: node.transform.x * scale + offsetX,
        y: node.transform.y * scale + offsetY,
      },
    }
  }

  return {
    ...document,
    format: { ...document.format, width: size.width, height: size.height },
    slides: document.slides.map((slide) => {
      return {
        ...slide,
        root: slide.root.map(scaleRoot),
        timeline: slide.timeline
          ? {
              ...slide.timeline,
              tracks: slide.timeline.tracks.map((track) => {
                if (track.property !== 'x' && track.property !== 'y') return track
                return {
                  ...track,
                  keyframes: track.keyframes.map((keyframe) => ({
                    ...keyframe,
                    value: keyframe.value * scale,
                  })),
                }
              }),
            }
          : slide.timeline,
      }
    }),
  }
}
