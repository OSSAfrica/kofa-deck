import {
  IMAGE_CROP_MAX_ZOOM,
  TABLE_LIMITS,
  DEFAULT_PRESENTATION_STYLE,
  DEVICE_FRAME_IDS,
  isPresentationStyle,
  isValidSlideSize,
  type PresentationDocument,
} from '@kofa/engine'
import type { StorageAdapter } from './adapter.ts'
import { isAssetId } from './assets.ts'
import type { VersionedDocument } from './envelope.ts'
import { createMigrator, type Migration } from './migrations.ts'
import { createDocumentStore, type DocumentStoreOptions } from './store.ts'

/** Must match `PresentationDocument['schemaVersion']` in @kofa/engine. */
export const PRESENTATION_SCHEMA_VERSION: PresentationDocument['schemaVersion'] = 19

/** The oldest stored schema this build can still open. */
export const OLDEST_PRESENTATION_SCHEMA_VERSION = 1

/**
 * Upgrade steps for presentation documents, one schema version each. When the
 * engine bumps `schemaVersion`, add `{ from: N, migrate }` here with a fixture test.
 */
export const presentationMigrations: readonly Migration[] = [
  {
    // 1 → 2: nested groups (ADR 0008). Version 1 has no groups, so the content
    // is unchanged; the bump makes older builds refuse decks that contain groups.
    from: 1,
    migrate: (document) => ({ ...document, schemaVersion: 2 }),
  },
  {
    // 2 → 3: per-slide animation timelines (ADR 0009). Existing slides get an
    // empty timeline; nothing else changes.
    from: 2,
    migrate: (document) => {
      const slides = (document as { slides?: unknown }).slides
      return {
        ...document,
        schemaVersion: 3,
        slides: Array.isArray(slides)
          ? slides.map((slide) =>
              isObject(slide) && !('timeline' in slide)
                ? { ...slide, timeline: { tracks: [] } }
                : slide,
            )
          : slides,
      } as VersionedDocument
    },
  },
  {
    // 3 → 4: lists, per-slide transitions, Exit animations and scale
    // (ADR 0011). Every new field is optional, so the content is unchanged;
    // the bump makes older builds refuse decks that use them.
    from: 3,
    migrate: (document) => ({ ...document, schemaVersion: 4 }),
  },
  {
    // 4 → 5: image nodes (ADR 0014). Nothing to convert; the bump makes older
    // builds refuse decks with images instead of dropping them.
    from: 4,
    migrate: (document) => ({ ...document, schemaVersion: 5 }),
  },
  {
    // 5 → 6: shape geometry and appearance (ADR 0017). Existing shapes
    // default to rectangles, so no document content needs to change.
    from: 5,
    migrate: (document) => ({ ...document, schemaVersion: 6 }),
  },
  {
    // 6 → 7: add button and process shapes to the catalog (ADR 0017).
    from: 6,
    migrate: (document) => ({ ...document, schemaVersion: 7 }),
  },
  {
    // 7 → 8: editable chart nodes (ADR 0018). Existing content is unchanged.
    from: 7,
    migrate: (document) => ({ ...document, schemaVersion: 8 }),
  },
  {
    // 8 → 9: chart variants and reveal settings (ADR 0019). New options have
    // defaults in the renderer, so existing chart data remains unchanged.
    from: 8,
    migrate: (document) => ({ ...document, schemaVersion: 9 }),
  },
  {
    // 9 → 10: table nodes (ADR 0020). Existing content is unchanged; the bump
    // makes older builds refuse decks that contain tables.
    from: 9,
    migrate: (document) => ({ ...document, schemaVersion: 10 }),
  },
  {
    // 10 → 11: table row heights and alternating-row colour (ADR 0020
    // amendment). Both are optional, so existing tables are unchanged.
    from: 10,
    migrate: (document) => ({ ...document, schemaVersion: 11 }),
  },
  {
    // 11 → 12: automatic continuity matching (ADR 0021). Smart move now
    // matches automatically unless told otherwise, so transitions authored
    // before keep matching explicit links only.
    from: 11,
    migrate: (document) => {
      const manual = (transition: unknown) =>
        isObject(transition) &&
        transition.type === 'smart-move' &&
        transition.match === undefined
          ? { ...transition, match: 'manual' }
          : transition
      const deck = document as Record<string, unknown>
      const slides = Array.isArray(deck.slides) ? deck.slides : undefined
      return {
        ...document,
        schemaVersion: 12,
        ...(deck.defaultTransition !== undefined
          ? { defaultTransition: manual(deck.defaultTransition) }
          : {}),
        ...(slides
          ? {
              slides: slides.map((slide) =>
                isObject(slide) && slide.transition !== undefined
                  ? { ...slide, transition: manual(slide.transition) }
                  : slide,
              ),
            }
          : {}),
      }
    },
  },
  {
    // 12 → 13: image crops (ADR 0022). The field is optional, so existing
    // images are unchanged; the bump makes older builds refuse cropped images.
    from: 12,
    migrate: (document) => ({ ...document, schemaVersion: 13 }),
  },
  {
    // 13 → 14: structured gradient fills (ADR 0024). Existing solid colours
    // remain valid strings and need no conversion.
    from: 13,
    migrate: (document) => ({ ...document, schemaVersion: 14 }),
  },
  {
    // 14 → 15: editable illustration palettes. Existing images have no palette.
    from: 14,
    migrate: (document) => ({ ...document, schemaVersion: 15 }),
  },
  {
    // 15 → 16: image appearance, links and reversible slide backgrounds.
    from: 15,
    migrate: (document) => ({ ...document, schemaVersion: 16 }),
  },
  {
    // 16 → 17: presentation-wide style tokens.
    from: 16,
    migrate: (document) => ({
      ...document,
      schemaVersion: 17,
      style: structuredClone(DEFAULT_PRESENTATION_STYLE),
    }),
  },
  {
    // 17 → 18: responsive stack and grid layout metadata.
    from: 17,
    migrate: (document) => ({ ...document, schemaVersion: 18 }),
  },
  {
    // 18 → 19: device frame groups.
    from: 18,
    migrate: (document) => ({ ...document, schemaVersion: 19 }),
  },
]

/** Deep enough for any real deck; stops hostile or corrupt input from exhausting the stack. */
const MAX_GROUP_DEPTH = 64

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const TRANSFORM_KEYS = [
  'x',
  'y',
  'width',
  'height',
  'rotation',
  'opacity',
  'zIndex',
] as const

const isPositive = (value: unknown) => Number.isFinite(value) && (value as number) > 0

/** Every transform field is finite; the optional visual `scale` (ADR 0011) is above 0. */
function isTransform(value: unknown): boolean {
  return (
    isObject(value) &&
    TRANSFORM_KEYS.every((key) => Number.isFinite(value[key])) &&
    (value.scale === undefined || isPositive(value.scale))
  )
}

const FITS = new Set(['cover', 'contain'])
const SHAPE_GEOMETRIES = new Set([
  'rectangle',
  'rounded-rectangle',
  'ellipse',
  'triangle',
  'diamond',
  'star',
  'pill',
  'tag',
  'right-arrow',
  'chevron',
  'hexagon',
  'parallelogram',
  'trapezoid',
  'line',
])
const LINE_MARKERS = new Set(['none', 'arrow', 'circle', 'bar'])
const STROKE_STYLES = new Set(['solid', 'dashed', 'dotted'])
const SHADOW_PRESETS = new Set(['none', 'soft', 'regular', 'retro'])

function isValidShapeStyle(value: unknown): boolean {
  if (value === undefined) return true
  if (!isObject(value)) return false
  const stroke = value.stroke
  const line = value.line
  const shadow = value.shadow
  if (
    stroke !== undefined &&
    (!isObject(stroke) ||
      typeof stroke.color !== 'string' ||
      !isPositive(stroke.width) ||
      !STROKE_STYLES.has(stroke.style as string))
  )
    return false
  if (
    line !== undefined &&
    (!isObject(line) ||
      !LINE_MARKERS.has(line.start as string) ||
      !LINE_MARKERS.has(line.end as string))
  )
    return false
  if (
    shadow !== undefined &&
    (!isObject(shadow) ||
      !SHADOW_PRESETS.has(shadow.preset as string) ||
      !Number.isFinite(shadow.strength) ||
      (shadow.strength as number) < 0 ||
      (shadow.strength as number) > 100)
  )
    return false
  return value.borderRadius === undefined || typeof value.borderRadius === 'string'
}

function isValidSticky(value: Record<string, unknown>): boolean {
  return (
    (value.style === undefined ||
      ['plain', 'pinned', 'peeled', 'taped'].includes(value.style as string)) &&
    typeof value.text === 'string' &&
    isValidFill(value.fill) &&
    typeof value.textColor === 'string' &&
    isObject(value.typography) &&
    isValidParagraphs(value.paragraphs, value.text) &&
    ['top', 'middle', 'bottom'].includes(value.verticalAlign as string) &&
    typeof value.shrinkToFit === 'boolean' &&
    (value.shadow === undefined || isValidShapeStyle({ shadow: value.shadow }))
  )
}

/**
 * An image node (ADR 0014): a well-formed asset id, a known fit, alt text and
 * a positive natural size. Whether the asset is actually stored is not
 * checked: a missing image draws a placeholder and the deck still opens.
 */
function isValidImage(value: Record<string, unknown>): boolean {
  const natural = value.natural
  return (
    isAssetId(value.assetId) &&
    FITS.has(value.fit as string) &&
    typeof value.alt === 'string' &&
    isObject(natural) &&
    isPositive(natural.width) &&
    isPositive(natural.height) &&
    isValidImageCrop(value.crop) &&
    isValidIllustration(value.illustration) &&
    (value.icon === undefined || typeof value.icon === 'boolean') &&
    isValidImageAppearance(value.appearance) &&
    (value.link === undefined || isValidImageLink(value.link)) &&
    (value.backgroundFrame === undefined ||
      (isObject(value.backgroundFrame) &&
        isTransform(value.backgroundFrame.transform) &&
        FITS.has(value.backgroundFrame.fit as string)))
  )
}

const IMAGE_FILTERS = new Set([
  'none',
  'noir',
  'gray',
  'vintage',
  'bright',
  'dynamic',
  'faded',
  'vibrant',
])

function isValidImageAppearance(value: unknown): boolean {
  if (value === undefined) return true
  if (!isObject(value)) return false
  if (value.filter !== undefined && !IMAGE_FILTERS.has(value.filter as string))
    return false
  if (value.fillColor !== undefined && !HEX_COLOR.test(value.fillColor as string))
    return false
  if (value.overlay !== undefined && typeof value.overlay !== 'boolean') return false
  if (
    value.blur !== undefined &&
    (!Number.isFinite(value.blur) ||
      (value.blur as number) < 0 ||
      (value.blur as number) > 24)
  )
    return false
  if (
    value.cornerRadius !== undefined &&
    (!Number.isFinite(value.cornerRadius) ||
      (value.cornerRadius as number) < 0 ||
      (value.cornerRadius as number) > 500)
  )
    return false
  if (
    value.border !== undefined &&
    (!isObject(value.border) ||
      !HEX_COLOR.test(value.border.color as string) ||
      !Number.isFinite(value.border.width) ||
      (value.border.width as number) <= 0 ||
      (value.border.width as number) > 20)
  )
    return false
  return value.shadow === undefined || isValidShapeStyle({ shadow: value.shadow })
}

function isValidImageLink(value: unknown): boolean {
  return typeof value === 'string' && value.length <= 2048
}

function isValidIllustration(illustration: unknown): boolean {
  if (illustration === undefined) return true
  if (!isObject(illustration)) return false
  const hex = (value: unknown) =>
    typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
  return (
    illustration.id === 'presenter' &&
    ['dimensional', 'flat'].includes(illustration.style as string) &&
    hex(illustration.clothingColor) &&
    hex(illustration.skinTone)
  )
}

/** ADR 0022: zoom from 1 to 8; the centred point inside the picture. */
function isValidImageCrop(crop: unknown): boolean {
  if (crop === undefined) return true
  const inUnit = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
  return (
    isObject(crop) &&
    typeof crop.zoom === 'number' &&
    Number.isFinite(crop.zoom) &&
    crop.zoom >= 1 &&
    crop.zoom <= IMAGE_CROP_MAX_ZOOM &&
    inUnit(crop.x) &&
    inUnit(crop.y)
  )
}

const CHART_TYPES = new Set(['column', 'bar', 'line', 'area', 'pie', 'donut'])
const CHART_LAYOUTS = new Set(['grouped', 'stacked'])
const CHART_REVEALS = new Set(['staggered', 'none'])
const CHART_VALUE_FORMATS = new Set(['none', 'number', 'currency', 'percentage'])
const HEX_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i

function isValidFill(value: unknown): boolean {
  if (typeof value === 'string') return value === 'transparent' || HEX_COLOR.test(value)
  if (!isObject(value)) return false
  if (
    !['linear', 'radial'].includes(value.type as string) ||
    typeof value.angle !== 'number' ||
    !Number.isFinite(value.angle) ||
    value.angle < 0 ||
    value.angle >= 360 ||
    !Array.isArray(value.stops) ||
    value.stops.length < 2 ||
    value.stops.length > 8
  )
    return false
  let previous = -1
  return value.stops.every((stop) => {
    if (
      !isObject(stop) ||
      typeof stop.color !== 'string' ||
      !HEX_COLOR.test(stop.color) ||
      typeof stop.offset !== 'number' ||
      !Number.isFinite(stop.offset) ||
      stop.offset < previous ||
      stop.offset < 0 ||
      stop.offset > 100
    )
      return false
    previous = stop.offset
    return true
  })
}

const TABLE_ALIGNS = new Set(['left', 'center', 'right'])
const TABLE_VERTICAL_ALIGNS = new Set(['top', 'middle', 'bottom'])
const isTableColor = (value: unknown) =>
  typeof value === 'string' && (value === 'transparent' || HEX_COLOR.test(value))

/** ADR 0020: a nonempty rectangular grid of plain text within the limits. */
function isValidTable(value: Record<string, unknown>): boolean {
  const { cells, columnWidths, textStyle, borders } = value
  if (
    !Array.isArray(columnWidths) ||
    columnWidths.length < 1 ||
    columnWidths.length > TABLE_LIMITS.maxColumns ||
    columnWidths.some(
      (width) => typeof width !== 'number' || !Number.isFinite(width) || width <= 0,
    ) ||
    Math.abs((columnWidths as number[]).reduce((sum, width) => sum + width, 0) - 1) >
      1e-6 ||
    !Array.isArray(cells) ||
    cells.length < 1 ||
    cells.length > TABLE_LIMITS.maxRows ||
    !isTableColor(value.fill) ||
    typeof value.header !== 'boolean' ||
    typeof value.banded !== 'boolean' ||
    !isObject(borders) ||
    typeof borders.visible !== 'boolean' ||
    !isTableColor(borders.color) ||
    typeof borders.width !== 'number' ||
    !Number.isFinite(borders.width) ||
    borders.width < 0 ||
    borders.width > 20 ||
    !isObject(textStyle) ||
    typeof textStyle.fontFamily !== 'string' ||
    textStyle.fontFamily.length === 0 ||
    !isPositive(textStyle.fontSize) ||
    (textStyle.fontSize as number) > 400 ||
    typeof textStyle.fontWeight !== 'number' ||
    textStyle.fontWeight < 1 ||
    textStyle.fontWeight > 1000 ||
    !isTableColor(textStyle.color) ||
    !TABLE_ALIGNS.has(textStyle.textAlign as string) ||
    !TABLE_VERTICAL_ALIGNS.has(textStyle.verticalAlign as string) ||
    (value.bandFill !== undefined && !isTableColor(value.bandFill)) ||
    (value.rowHeights !== undefined &&
      (!Array.isArray(value.rowHeights) ||
        value.rowHeights.length !== cells.length ||
        value.rowHeights.some(
          (height) =>
            typeof height !== 'number' ||
            !Number.isFinite(height) ||
            height <= 0 ||
            height > 4000,
        )))
  )
    return false
  let total = 0
  for (const row of cells) {
    if (!Array.isArray(row) || row.length !== columnWidths.length) return false
    for (const cell of row) {
      if (typeof cell !== 'string' || cell.length > TABLE_LIMITS.maxCellLength)
        return false
      total += cell.length
    }
  }
  return total <= TABLE_LIMITS.maxTotalLength
}

function isValidChart(value: Record<string, unknown>): boolean {
  if (
    !CHART_TYPES.has(value.chartType as string) ||
    typeof value.title !== 'string' ||
    typeof value.categoryLabel !== 'string' ||
    typeof value.valueLabel !== 'string' ||
    (value.layout !== undefined && !CHART_LAYOUTS.has(value.layout as string)) ||
    (value.showPoints !== undefined && typeof value.showPoints !== 'boolean') ||
    (value.reveal !== undefined && !CHART_REVEALS.has(value.reveal as string)) ||
    (value.valueFormat !== undefined &&
      !CHART_VALUE_FORMATS.has(value.valueFormat as string)) ||
    !Array.isArray(value.categories) ||
    value.categories.length < 1 ||
    value.categories.length > 100 ||
    value.categories.some((category) => typeof category !== 'string') ||
    new Set(value.categories).size !== value.categories.length ||
    (value.categoryColors !== undefined &&
      (!Array.isArray(value.categoryColors) ||
        value.categoryColors.length !== value.categories.length ||
        value.categoryColors.some(
          (color) => typeof color !== 'string' || !HEX_COLOR.test(color),
        ))) ||
    !Array.isArray(value.series) ||
    value.series.length < 1 ||
    value.series.length > 8
  )
    return false

  const categories = value.categories as unknown[]
  const seriesIds = new Set<string>()
  return value.series.every((series) => {
    if (
      !isObject(series) ||
      typeof series.id !== 'string' ||
      series.id.length === 0 ||
      seriesIds.has(series.id) ||
      typeof series.name !== 'string' ||
      typeof series.color !== 'string' ||
      !HEX_COLOR.test(series.color) ||
      !Array.isArray(series.values) ||
      series.values.length !== categories.length ||
      series.values.some((number) => !Number.isFinite(number))
    )
      return false
    seriesIds.add(series.id)
    return true
  })
}

const LIST_KINDS = new Set(['bullet', 'number'])
const MAX_LIST_LEVEL = 4

/** List paragraph runs (ADR 0011): in-range indices and a known list kind and level. */
function isValidParagraphs(value: unknown, text: string): boolean {
  if (value === undefined) return true
  if (!Array.isArray(value)) return false
  return value.every((run) => {
    if (!isObject(run) || !isObject(run.style)) return false
    const { start, end, style } = run
    if (!Number.isInteger(start) || !Number.isInteger(end)) return false
    if ((start as number) < 0 || (start as number) > (end as number)) return false
    if ((end as number) > text.length) return false
    if (style.list !== undefined && !LIST_KINDS.has(style.list as string)) return false
    return (
      style.level === undefined ||
      (Number.isInteger(style.level) &&
        (style.level as number) >= 0 &&
        (style.level as number) <= MAX_LIST_LEVEL)
    )
  })
}

const TRANSITION_TYPES = new Set(['none', 'fade', 'push', 'cover', 'smart-move'])
const DIRECTIONS = new Set(['left', 'right', 'up', 'down'])

/** A slide or deck transition (ADR 0011); absent means automatic. */
function isValidTransition(value: unknown): boolean {
  if (value === undefined) return true
  return (
    isObject(value) &&
    TRANSITION_TYPES.has(value.type as string) &&
    (value.direction === undefined || DIRECTIONS.has(value.direction as string)) &&
    (value.durationMs === undefined || isPositive(value.durationMs)) &&
    (value.easing === undefined || EASINGS.has(value.easing as string)) &&
    (value.match === undefined || value.match === 'auto' || value.match === 'manual')
  )
}

const isNonNegative = (value: unknown) =>
  Number.isFinite(value) && (value as number) >= 0

function isValidCustomScreens(value: unknown): boolean {
  if (!isObject(value)) return false
  return Object.entries(value).every(
    ([viewport, screen]) =>
      (viewport === 'mobile' || viewport === 'tablet') &&
      isObject(screen) &&
      Number.isFinite(screen.width) &&
      (screen.width as number) > 0 &&
      isNonNegative(screen.height) &&
      isObject(screen.frames) &&
      Object.values(screen.frames).every(
        (frame) =>
          isObject(frame) &&
          Number.isFinite(frame.x) &&
          Number.isFinite(frame.y) &&
          isNonNegative(frame.width) &&
          isNonNegative(frame.height),
      ),
  )
}

function isValidResponsiveLayout(value: unknown): boolean {
  if (!isObject(value) || !['stack', 'grid'].includes(value.type as string))
    return false
  if (!Number.isFinite(value.gap) || (value.gap as number) < 0) return false
  if (
    value.padding !== undefined &&
    (!Number.isFinite(value.padding) || (value.padding as number) < 0)
  )
    return false
  if (
    value.direction !== undefined &&
    !['horizontal', 'vertical'].includes(value.direction as string)
  )
    return false
  if (
    value.columns !== undefined &&
    (!Number.isInteger(value.columns) ||
      (value.columns as number) < 1 ||
      (value.columns as number) > 24)
  )
    return false
  if (value.type === 'grid' && value.direction !== undefined) return false
  if (
    value.order !== undefined &&
    (!Array.isArray(value.order) ||
      value.order.some((id) => typeof id !== 'string') ||
      new Set(value.order).size !== value.order.length)
  )
    return false
  if (value.autoHeight !== undefined && typeof value.autoHeight !== 'boolean')
    return false
  if (value.autoTextScale !== undefined && typeof value.autoTextScale !== 'boolean')
    return false
  if (
    value.referenceWidth !== undefined &&
    (!Number.isFinite(value.referenceWidth) || (value.referenceWidth as number) <= 0)
  )
    return false
  if (
    value.nestedLayouts !== undefined &&
    (!isObject(value.nestedLayouts) ||
      !Object.values(value.nestedLayouts).every(isValidResponsiveLayout))
  )
    return false
  if (value.screens !== undefined && !isValidCustomScreens(value.screens)) return false
  if (value.breakpoints === undefined) return true
  if (!Array.isArray(value.breakpoints)) return false
  let previousWidth = -1
  return value.breakpoints.every((rule) => {
    if (
      !isObject(rule) ||
      !Number.isInteger(rule.minWidth) ||
      (rule.minWidth as number) < 0 ||
      (rule.minWidth as number) <= previousWidth
    )
      return false
    previousWidth = rule.minWidth as number
    return (
      (rule.mode === undefined ||
        ['stack', 'grid', 'authored'].includes(rule.mode as string)) &&
      (rule.direction === undefined ||
        ((rule.mode ?? value.type) === 'stack' &&
          ['horizontal', 'vertical'].includes(rule.direction as string))) &&
      (rule.columns === undefined ||
        (Number.isInteger(rule.columns) &&
          (rule.columns as number) >= 1 &&
          (rule.columns as number) <= 24)) &&
      (rule.gap === undefined ||
        (Number.isFinite(rule.gap) && (rule.gap as number) >= 0)) &&
      (rule.padding === undefined ||
        (Number.isFinite(rule.padding) && (rule.padding as number) >= 0))
    )
  })
}

function isValidResponsiveLayoutItem(value: unknown): boolean {
  return (
    value === undefined ||
    (isObject(value) &&
      (value.sizing === undefined ||
        value.sizing === 'fill' ||
        value.sizing === 'keep') &&
      (value.grow === undefined ||
        (Number.isFinite(value.grow) && (value.grow as number) >= 0)) &&
      (value.minWidth === undefined ||
        (Number.isFinite(value.minWidth) && (value.minWidth as number) >= 0)) &&
      (value.minHeight === undefined ||
        (Number.isFinite(value.minHeight) && (value.minHeight as number) >= 0)) &&
      (value.aspectRatio === undefined ||
        (Number.isFinite(value.aspectRatio) && (value.aspectRatio as number) > 0)) &&
      (value.hiddenAt === undefined ||
        (Array.isArray(value.hiddenAt) &&
          value.hiddenAt.every((viewport) =>
            ['mobile', 'tablet', 'desktop'].includes(viewport as string),
          ) &&
          new Set(value.hiddenAt).size === value.hiddenAt.length)))
  )
}

/**
 * Checks one node and, for groups, its children: every node has an id, a
 * known type and a finite transform; ids are unique within the slide; groups
 * have at least one child (ADR 0008 disallows empty groups) and nest at most
 * MAX_GROUP_DEPTH levels.
 */
function isValidNode(value: unknown, ids: Set<string>, depth: number): boolean {
  if (!isObject(value) || typeof value.id !== 'string' || ids.has(value.id))
    return false
  ids.add(value.id)
  if (!isTransform(value.transform) || !isValidResponsiveLayoutItem(value.layoutItem))
    return false
  switch (value.type) {
    case 'text':
      return (
        typeof value.text === 'string' &&
        isObject(value.typography) &&
        isValidParagraphs(value.paragraphs, value.text)
      )
    case 'shape':
      return (
        isValidFill(value.fill) &&
        (value.geometry === undefined ||
          SHAPE_GEOMETRIES.has(value.geometry as string)) &&
        isValidShapeStyle(value.style)
      )
    case 'sticky':
      return isValidSticky(value)
    case 'image':
      return isValidImage(value)
    case 'chart':
      return isValidChart(value)
    case 'table':
      return isValidTable(value)
    case 'group':
      return (
        depth < MAX_GROUP_DEPTH &&
        (value.layout === undefined || isValidResponsiveLayout(value.layout)) &&
        (value.frame === undefined ||
          (isObject(value.frame) &&
            typeof value.frame.device === 'string' &&
            DEVICE_FRAME_IDS.includes(
              value.frame.device as (typeof DEVICE_FRAME_IDS)[number],
            ))) &&
        Array.isArray(value.children) &&
        (value.children.length > 0 || value.frame !== undefined) &&
        value.children.every((child) => isValidNode(child, ids, depth + 1))
      )
    default:
      return false
  }
}

const EASINGS = new Set(['linear', 'ease-in', 'ease-out', 'ease-in-out'])
const ANIMATABLE = new Set<string>([...TRANSFORM_KEYS, 'scale'])
const PHASES = new Set(['enter', 'exit'])

/** Same rules as the engine's `isValidAnimationTrack` (motion.ts), so saved and evaluated tracks agree. */
function isValidTrack(value: unknown): boolean {
  if (!isObject(value)) return false
  const {
    id,
    targetNodeId,
    property,
    durationMs,
    delayMs,
    easing,
    trigger,
    keyframes,
    phase,
  } = value
  if (typeof id !== 'string' || id.length === 0) return false
  // A missing target is inert, not an error (ADR 0009): playback skips it.
  if (typeof targetNodeId !== 'string' || targetNodeId.length === 0) return false
  if (typeof property !== 'string' || !ANIMATABLE.has(property)) return false
  if (!Number.isFinite(durationMs) || (durationMs as number) <= 0) return false
  if (!Number.isFinite(delayMs) || (delayMs as number) < 0) return false
  if (typeof easing !== 'string' || !EASINGS.has(easing)) return false
  if (!isObject(trigger)) return false
  if (phase !== undefined && !PHASES.has(phase as string)) return false
  // Exits run on their own after the last click (ADR 0011): only chained triggers.
  if (
    phase === 'exit' &&
    trigger.type !== 'with-previous' &&
    trigger.type !== 'after-previous'
  )
    return false
  if (trigger.type === 'on-click') {
    if (!Number.isInteger(trigger.sequence) || (trigger.sequence as number) < 1)
      return false
  } else if (
    trigger.type !== 'on-enter' &&
    trigger.type !== 'with-previous' &&
    trigger.type !== 'after-previous'
  ) {
    return false
  }
  return (
    Array.isArray(keyframes) &&
    keyframes.length >= 2 &&
    keyframes.every(
      (keyframe, index) =>
        isObject(keyframe) &&
        Number.isFinite(keyframe.offset) &&
        (keyframe.offset as number) >= 0 &&
        (keyframe.offset as number) <= 1 &&
        Number.isFinite(keyframe.value) &&
        // Scale multiplies the authored size; nothing appears from nothing.
        (property !== 'scale' || (keyframe.value as number) > 0) &&
        (index === 0 ||
          (keyframe.offset as number) >
            (keyframes[index - 1] as { offset: number }).offset),
    )
  )
}

/**
 * A slide's timeline (ADR 0009): every track well formed (its target may be
 * missing; that track is simply inert), track ids unique, and on-click sequences contiguous from 1. Several
 * tracks may animate the same property; the last sample wins (ADR 0009).
 */
function isValidTimeline(value: unknown): boolean {
  if (!isObject(value) || !Array.isArray(value.tracks)) return false
  const trackIds = new Set<string>()
  const clicks = new Set<number>()
  for (const track of value.tracks) {
    if (!isValidTrack(track)) return false
    const { id, trigger } = track as {
      id: string
      trigger: { type: string; sequence?: number }
    }
    if (trackIds.has(id)) return false
    trackIds.add(id)
    if (trigger.type === 'on-click') clicks.add(trigger.sequence!)
  }
  for (let sequence = 1; sequence <= clicks.size; sequence += 1) {
    if (!clicks.has(sequence)) return false
  }
  return true
}

/** Structural check for the fields persistence and rendering depend on; not a full schema validator. */
export function isPresentationDocument(
  value: VersionedDocument,
): value is PresentationDocument {
  const document = value as Partial<PresentationDocument>
  return (
    document.schemaVersion === PRESENTATION_SCHEMA_VERSION &&
    typeof document.title === 'string' &&
    isPresentationStyle(document.style) &&
    isObject(document.format) &&
    document.format.type === 'fixed' &&
    isValidSlideSize(document.format) &&
    isValidTransition(document.defaultTransition) &&
    Array.isArray(document.slides) &&
    document.slides.every((slide) => {
      if (
        !isObject(slide) ||
        typeof slide.id !== 'string' ||
        (slide.responsiveLayout !== undefined &&
          !isValidResponsiveLayout(slide.responsiveLayout)) ||
        !isValidFill(slide.background) ||
        !Array.isArray(slide.root)
      )
        return false
      const ids = new Set<string>()
      return (
        slide.root.every((node) => isValidNode(node, ids, 0)) &&
        isValidTimeline(slide.timeline) &&
        isValidTransition(slide.transition)
      )
    })
  )
}

export function createPresentationStore(
  adapter: StorageAdapter,
  options: Omit<
    DocumentStoreOptions<PresentationDocument>,
    'adapter' | 'migrate' | 'validate'
  > = {},
) {
  return createDocumentStore<PresentationDocument>({
    ...options,
    adapter,
    migrate: createMigrator(
      PRESENTATION_SCHEMA_VERSION,
      presentationMigrations,
      OLDEST_PRESENTATION_SCHEMA_VERSION,
    ),
    validate: isPresentationDocument,
  })
}
