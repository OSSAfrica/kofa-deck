import type { PresentationDocument, SceneNode, Size } from './index.ts'
import { scaleNode } from './scene-graph.ts'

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

  const scale = Math.min(size.width / oldWidth, size.height / oldHeight)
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
