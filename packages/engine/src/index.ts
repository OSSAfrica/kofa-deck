import type { ParagraphRun, TextRun } from './rich-text.ts'
import type { AnimationTimeline } from './motion.ts'
import type { SlideTransition } from './slide-transitions.ts'
import type { TableData } from './table.ts'
import type { ImageCrop } from './image-crop.ts'
import type { DeviceFrameId } from './device-frames.ts'
import { DEFAULT_PRESENTATION_STYLE, type PresentationStyle } from './styles.ts'
import { updateNodeDeep } from './scene-graph.ts'

export * from './styles.ts'
export * from './device-frames.ts'

export type Point = { x: number; y: number }
export type Size = { width: number; height: number }
export type Transform = Point &
  Size & { rotation: number; opacity: number; zIndex: number; scale?: number }
export type TextStyle = {
  fontFamily: string
  fontSize: number
  fontWeight: number
  lineHeight: number
  letterSpacing: number
  textAlign: 'left' | 'center' | 'right'
  wrap: boolean
}
export type BaseSceneNode = {
  id: string
  continuityId?: string
  name: string
  visible: boolean
  locked: boolean
  transform: Transform
  layoutItem?: ResponsiveLayoutItem
}
export type ResponsiveLayoutDirection = 'horizontal' | 'vertical'
export type ResponsiveLayout = {
  type: 'stack' | 'grid'
  direction?: ResponsiveLayoutDirection
  columns?: number
  gap: number
  padding?: number
  order?: string[]
  autoHeight?: boolean
  autoTextScale?: boolean
  referenceWidth?: number
  nestedLayouts?: Record<string, ResponsiveLayout>
  breakpoints?: ResponsiveLayoutBreakpoint[]
  /** Hand-made arrangements that replace the automatic flow on a screen. */
  screens?: Partial<Record<ResponsiveCustomViewport, ResponsiveCustomScreen>>
}
export type ResponsiveCustomViewport = 'mobile' | 'tablet'
export type ResponsiveScreenFrame = {
  x: number
  y: number
  width: number
  height: number
}
/**
 * A screen arranged by hand. Frames are top-level element bounds at `width`;
 * other widths in the same band scale the arrangement. Elements without a
 * frame, such as ones added later, follow below it in reading order.
 */
export type ResponsiveCustomScreen = {
  width: number
  height: number
  frames: Record<string, ResponsiveScreenFrame>
}
export type ResponsiveLayoutBreakpoint = {
  minWidth: number
  mode?: 'stack' | 'grid' | 'authored'
  direction?: ResponsiveLayoutDirection
  columns?: number
  gap?: number
  padding?: number
}
/**
 * How an element is sized when a slide reflows for a smaller screen. `fill`
 * takes the full width; `keep` keeps its size and proportions, shrinking only
 * to fit. Without it, text, tables and charts fill, other elements keep their
 * size, and standalone shapes shrink to at most 40% of the width.
 */
export type ResponsiveSizing = 'fill' | 'keep'
export type ResponsiveLayoutItem = {
  sizing?: ResponsiveSizing
  grow?: number
  minWidth?: number
  minHeight?: number
  aspectRatio?: number
  hiddenAt?: ResponsiveViewport[]
}
export type ResponsiveViewport = 'mobile' | 'tablet' | 'desktop'
export type TextNode = BaseSceneNode & {
  type: 'text'
  text: string
  fill: string
  typography: TextStyle
  runs?: TextRun[]
  paragraphs?: ParagraphRun[]
  shrinkToFit?: boolean
}
export type GradientStop = { color: string; offset: number }
export type GradientFill = {
  type: 'linear' | 'radial'
  /** Clockwise degrees from left-to-right; ignored for radial fills. */
  angle: number
  stops: GradientStop[]
}
export type Fill = string | GradientFill
export type ShapeNode = BaseSceneNode & {
  type: 'shape'
  fill: Fill
  geometry?: ShapeGeometry
  style?: ShapeStyle
}
export type ShapeGeometry =
  | 'rectangle'
  | 'rounded-rectangle'
  | 'ellipse'
  | 'triangle'
  | 'diamond'
  | 'star'
  | 'pill'
  | 'tag'
  | 'right-arrow'
  | 'chevron'
  | 'hexagon'
  | 'parallelogram'
  | 'trapezoid'
  | 'line'
export type ShapeStyle = {
  borderRadius?: string
  stroke?: { color: string; width: number; style: 'solid' | 'dashed' | 'dotted' }
  line?: {
    start: 'none' | 'arrow' | 'circle' | 'bar'
    end: 'none' | 'arrow' | 'circle' | 'bar'
  }
  shadow?: { preset: 'none' | 'soft' | 'regular' | 'retro'; strength: number }
}
export type StickyNoteNode = BaseSceneNode & {
  type: 'sticky'
  /** Optional visual treatment; missing values use the original plain note. */
  style?: 'plain' | 'pinned' | 'peeled' | 'taped'
  text: string
  fill: Fill
  textColor: string
  typography: TextStyle
  runs?: TextRun[]
  paragraphs?: ParagraphRun[]
  verticalAlign: 'top' | 'middle' | 'bottom'
  shrinkToFit: boolean
  shadow?: ShapeStyle['shadow']
}
/** Children use group-local coordinates (ADR 0008). */
export type GroupNode = BaseSceneNode & {
  type: 'group'
  children: SceneNode[]
  layout?: ResponsiveLayout
  frame?: { device: DeviceFrameId }
}
/** Color-editable built-in artwork keeps its semantic palette with the image. */
export type IllustrationAppearance = {
  id: 'presenter'
  style: 'dimensional' | 'flat'
  clothingColor: string
  skinTone: string
}
export type ImageFilter =
  | 'none'
  | 'noir'
  | 'gray'
  | 'vintage'
  | 'bright'
  | 'dynamic'
  | 'faded'
  | 'vibrant'
export type ImageAppearance = {
  filter?: ImageFilter
  fillColor?: string
  overlay?: boolean
  blur?: number
  cornerRadius?: number
  border?: { color: string; width: number }
  shadow?: ShapeStyle['shadow']
}
export type ImageNode = BaseSceneNode & {
  type: 'image'
  assetId: string
  fit: 'cover' | 'contain'
  alt: string
  natural: Size
  /** For `cover`: how the picture is zoomed and placed in its frame (ADR 0022). */
  crop?: ImageCrop
  /** Present only for built-in artwork with editable semantic colors. */
  illustration?: IllustrationAppearance
  /** Present for monochrome vector icons that support a direct fill color. */
  icon?: boolean
  appearance?: ImageAppearance
  /** Optional web or email link. */
  link?: string
  /** Original placement stored while this image fills the slide background. */
  backgroundFrame?: { transform: Transform; fit: ImageNode['fit'] }
}
export type ChartType = 'column' | 'bar' | 'line' | 'area' | 'pie' | 'donut'
export type ChartLayout = 'grouped' | 'stacked'
export type ChartReveal = 'staggered' | 'none'
export type ChartValueFormat = 'none' | 'number' | 'currency' | 'percentage'
export type ChartSeries = {
  id: string
  name: string
  color: string
  values: number[]
}
export type ChartNode = BaseSceneNode & {
  type: 'chart'
  chartType: ChartType
  layout?: ChartLayout
  showPoints?: boolean
  reveal?: ChartReveal
  title: string
  categoryLabel: string
  valueLabel: string
  valueFormat?: ChartValueFormat
  categories: string[]
  categoryColors?: string[]
  series: ChartSeries[]
}
export type SceneNode =
  | TextNode
  | ShapeNode
  | StickyNoteNode
  | GroupNode
  | ImageNode
  | ChartNode
  | TableNode
/** A grid of plain-text cells (ADR 0020); its data and layout live in table.ts. */
export type TableNode = BaseSceneNode & { type: 'table' } & TableData
export type Slide = {
  id: string
  title: string
  root: SceneNode[]
  background: Fill
  timeline: AnimationTimeline
  transition?: SlideTransition
  responsiveLayout?: ResponsiveLayout
}
export type PresentationDocument = {
  schemaVersion: 19
  id: string
  title: string
  format: { type: 'fixed'; width: number; height: number }
  style: PresentationStyle
  defaultTransition?: SlideTransition
  slides: Slide[]
}

export {
  RESPONSIVE_MOBILE_MAX_WIDTH,
  RESPONSIVE_TABLET_MAX_WIDTH,
  createAutoResponsiveLayout,
  createCustomScreen,
  customScreenForWidth,
  hasResponsiveBehavior,
  resolveResponsiveSlideLayout,
  responsiveIssuesForWidth,
  responsiveModeForWidth,
  responsiveOrderForSlide,
  responsiveViewportForWidth,
  type ResponsiveIssue,
  type ResponsiveLayoutOptions,
  type ResponsiveSlideLayout,
} from './responsive-layout.ts'

export const rendererFixture: PresentationDocument = {
  schemaVersion: 19,
  id: 'renderer-study',
  title: 'Make ideas visible',
  format: { type: 'fixed', width: 960, height: 540 },
  style: structuredClone(DEFAULT_PRESENTATION_STYLE),
  slides: [
    {
      id: 'slide-01',
      title: 'Make ideas visible.',
      background: '#e9dfcd',
      timeline: { tracks: [] },
      root: [
        {
          id: 'panel',
          type: 'shape',
          name: 'Warm panel',
          visible: true,
          locked: false,
          transform: {
            x: 538,
            y: 0,
            width: 422,
            height: 540,
            rotation: 0,
            opacity: 1,
            zIndex: 0,
          },
          fill: '#d5a17f',
        },
        {
          id: 'orb',
          type: 'shape',
          name: 'Accent circle',
          visible: true,
          locked: false,
          transform: {
            x: 660,
            y: 105,
            width: 110,
            height: 110,
            rotation: 0,
            opacity: 1,
            zIndex: 1,
          },
          fill: '#c77d5c',
          style: { borderRadius: '50%' },
        },
        {
          id: 'eyebrow',
          type: 'text',
          name: 'Eyebrow',
          visible: true,
          locked: false,
          transform: {
            x: 110,
            y: 175,
            width: 360,
            height: 24,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
          },
          text: 'SCENE FIXTURE · 16:9',
          fill: '#945b40',
          typography: {
            fontFamily: 'monospace',
            fontSize: 13,
            fontWeight: 400,
            lineHeight: 1.2,
            letterSpacing: 2,
            textAlign: 'left',
            wrap: false,
          },
        },
        {
          id: 'headline',
          type: 'text',
          name: 'Headline',
          visible: true,
          locked: false,
          transform: {
            x: 110,
            y: 210,
            width: 470,
            height: 230,
            rotation: 0,
            opacity: 1,
            zIndex: 3,
          },
          text: 'Make ideas visible.',
          fill: '#282925',
          typography: {
            fontFamily: 'Georgia, serif',
            fontSize: 76,
            fontWeight: 400,
            lineHeight: 0.96,
            letterSpacing: 0,
            textAlign: 'left',
            wrap: true,
          },
        },
      ],
    },
  ],
}

export function moveNode(
  document: PresentationDocument,
  nodeId: string,
  position: Point,
): PresentationDocument {
  return updateNodeDeep(document, nodeId, (node) => ({
    ...node,
    transform: { ...node.transform, ...position },
  }))
}

export function resizeNode(
  document: PresentationDocument,
  nodeId: string,
  size: Size,
): PresentationDocument {
  if (
    !Number.isFinite(size.width) ||
    !Number.isFinite(size.height) ||
    size.width <= 0 ||
    size.height <= 0
  )
    return document
  return updateNodeDeep(document, nodeId, (node) => ({
    ...node,
    transform: { ...node.transform, width: size.width, height: size.height },
  }))
}

export function updateText(
  document: PresentationDocument,
  nodeId: string,
  text: string,
): PresentationDocument {
  return updateNodeDeep(document, nodeId, (node) =>
    node.type === 'text' ? { ...node, text } : node,
  )
}

export function updateTextStyle(
  document: PresentationDocument,
  nodeId: string,
  typography: Partial<TextStyle>,
): PresentationDocument {
  return updateNodeDeep(document, nodeId, (node) =>
    node.type === 'text' && isValidTextStyle(typography)
      ? { ...node, typography: { ...node.typography, ...typography } }
      : node,
  )
}

function isValidTextStyle(style: Partial<TextStyle>) {
  return (
    (style.fontSize === undefined ||
      (Number.isFinite(style.fontSize) && style.fontSize > 0)) &&
    (style.lineHeight === undefined ||
      (Number.isFinite(style.lineHeight) && style.lineHeight > 0)) &&
    (style.letterSpacing === undefined || Number.isFinite(style.letterSpacing))
  )
}

export { layoutText } from './text-layout.ts'
export type { FontMetrics, MeasureText, TextLayout } from './text-layout.ts'
export { evaluateAnimationTrack, evaluateTimelineAt } from './motion.ts'
export type {
  AnimatableProperty,
  AnimationPhase,
  AnimationSample,
  AnimationTimeline,
  AnimationTrack,
  AnimationTrigger,
  Easing,
  Keyframe,
  TimelineSchedule,
} from './motion.ts'
export { resolveTimelineStartTimes } from './motion.ts'
export {
  commitHistory,
  createHistory,
  redoHistory,
  resetHistory,
  undoHistory,
} from './history.ts'
export type { History, HistoryCommitOptions } from './history.ts'
export * from './scene-graph.ts'
export * from './continuity.ts'
export * from './rich-text.ts'
export * from './fonts.ts'
export * from './animation-presets.ts'
export * from './slide-transitions.ts'
export * from './documents.ts'
export * from './table.ts'
export * from './continuity-match.ts'
export * from './image-crop.ts'
export * from './rotation.ts'
export * from './fill.ts'
export * from './document-format.ts'
