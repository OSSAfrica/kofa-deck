import type {
  PresentationDocument,
  Fill,
  GradientFill,
  SceneNode,
  ShapeNode,
  Slide,
  TextNode,
  Transform,
} from './index.ts'
import { findNodeInDocument, flattenScene, type LeafNode } from './scene-graph.ts'
import { evaluateAnimationTrack, type Easing } from './motion.ts'
import { normalizeRuns, type TextRun } from './rich-text.ts'
import { DEFAULT_IMAGE_CROP } from './image-crop.ts'
import {
  autoMatchLeaves,
  type ContinuityMatchMode,
  type ContinuityMatchReason,
} from './continuity-match.ts'

/**
 * Cross-slide continuity ("smart animate"): nodes that share a `continuityId`
 * on two slides morph from one composition to the other. Everything here is
 * pure and deterministic: the same plan and time always give the same frame.
 */

/** Kept for callers that predate `continuityId` on `BaseSceneNode`. */
export type ContinuityNode = SceneNode

export type ContinuityOptions = {
  durationMs?: number
  easing?: Easing
  /**
   * Lays out a text node into lines, for example with `layoutText` and a
   * canvas measurer. When given, matched text that wraps differently on the
   * two slides crossfades instead of reflowing, which would snap lines
   * mid-transition. Without it, matched text morphs and may reflow.
   */
  textLines?: (node: TextNode) => string[]
  /**
   * `auto` also pairs unlinked layers that are evidently the same (ADR 0021);
   * `manual`, the default here, pairs explicit links only.
   */
  match?: ContinuityMatchMode
}

export type MatchedPair = {
  continuityId: string
  from: LeafNode
  to: LeafNode
  /** Why the two layers were paired: an explicit link, or an automatic rule. */
  reason: ContinuityMatchReason
  /**
   * Properties that cannot be interpolated and differ, for example text
   * content or font family. When any are listed, the pair crossfades two
   * copies that both follow the interpolated geometry.
   */
  crossfade: string[]
}

export type ContinuityPlan = {
  durationMs: number
  easing: Easing
  fromBackground: Fill
  toBackground: Fill
  matched: MatchedPair[]
  /** Visible on the source slide only: fades out. */
  exiting: LeafNode[]
  /** Visible on the destination slide only: fades in. */
  entering: LeafNode[]
  /** Ambiguities resolved deterministically, for authoring tools to surface. */
  warnings: string[]
}

export type ContinuityLayerRole =
  | 'matched'
  | 'crossfade-out'
  | 'crossfade-in'
  | 'exiting'
  | 'entering'

export type ContinuityLayer = {
  /** Stable across frames, for use as a render key. */
  key: string
  role: ContinuityLayerRole
  node: LeafNode
}

export type ContinuityFrame = {
  /** Eased progress, 0 to 1. */
  progress: number
  background: Fill
  /** Used when the source and destination fills cannot be interpolated. */
  backgroundLayers: { fill: Fill; opacity: number }[]
  /** Back to front. */
  layers: ContinuityLayer[]
}

const DEFAULT_DURATION_MS = 700
const DEFAULT_EASING: Easing = 'ease-in-out'

export function continuityIdOf(node: SceneNode): string | undefined {
  const id = node.continuityId
  return typeof id === 'string' && id.length > 0 ? id : undefined
}

function indexByContinuityId(
  leaves: readonly LeafNode[],
  side: 'source' | 'destination',
  warnings: string[],
) {
  const byId = new Map<string, LeafNode>()
  for (const node of leaves) {
    if (!node.visible) continue
    const id = continuityIdOf(node)
    if (id === undefined) continue
    if (byId.has(id)) {
      warnings.push(
        `continuityId "${id}" appears more than once on the ${side} slide; the first node is matched and the rest fade.`,
      )
      continue
    }
    byId.set(id, node)
  }
  return byId
}

/** Pairs the nodes of two slides. Unmatched visible nodes fade out or in. */
export function planContinuity(
  from: Slide,
  to: Slide,
  options: ContinuityOptions = {},
): ContinuityPlan {
  const warnings: string[] = []
  // Flatten once per slide: grouped leaves are new objects, and the
  // matched/exiting split below relies on their identity.
  const fromLeaves = flattenScene(from.root)
  const toLeaves = flattenScene(to.root)
  const sources = indexByContinuityId(fromLeaves, 'source', warnings)
  const destinations = indexByContinuityId(toLeaves, 'destination', warnings)
  const matched: MatchedPair[] = []
  const matchedSources = new Set<LeafNode>()
  const matchedDestinations = new Set<LeafNode>()

  for (const [continuityId, source] of sources) {
    const destination = destinations.get(continuityId)
    if (!destination) continue
    matched.push({
      continuityId,
      from: source,
      to: destination,
      reason: 'linked',
      crossfade: nonInterpolable(source, destination, options.textLines),
    })
    matchedSources.add(source)
    matchedDestinations.add(destination)
  }

  if (options.match === 'auto') {
    const automatic = autoMatchLeaves(
      fromLeaves.filter((node) => !matchedSources.has(node)),
      toLeaves.filter((node) => !matchedDestinations.has(node)),
    )
    for (const { from: source, to: destination, reason } of automatic) {
      matched.push({
        continuityId: `auto:${source.id}:${destination.id}`,
        from: source,
        to: destination,
        reason,
        crossfade: nonInterpolable(source, destination, options.textLines),
      })
      matchedSources.add(source)
      matchedDestinations.add(destination)
    }
  }

  return {
    durationMs: Math.max(0, options.durationMs ?? DEFAULT_DURATION_MS),
    easing: options.easing ?? DEFAULT_EASING,
    fromBackground: from.background,
    toBackground: to.background,
    matched,
    exiting: fromLeaves.filter((node) => !matchedSources.has(node)),
    entering: toLeaves.filter((node) => !matchedDestinations.has(node)),
    warnings,
  }
}

/** Eased progress at `timeMs`, using the same curves as the motion timeline. */
export function continuityProgress(
  plan: Pick<ContinuityPlan, 'durationMs' | 'easing'>,
  timeMs: number,
): number {
  if (!Number.isFinite(timeMs)) return 0
  if (plan.durationMs === 0) return timeMs >= 0 ? 1 : 0
  return (
    evaluateAnimationTrack(
      {
        id: 'continuity',
        targetNodeId: 'continuity',
        property: 'opacity',
        durationMs: plan.durationMs,
        delayMs: 0,
        easing: plan.easing,
        trigger: { type: 'on-enter' },
        keyframes: [
          { offset: 0, value: 0 },
          { offset: 1, value: 1 },
        ],
      },
      Math.max(0, timeMs),
    ) ?? 0
  )
}

/** The frame at `timeMs`, as render-ready scene nodes ordered back to front. */
export function evaluateContinuityAt(
  plan: ContinuityPlan,
  timeMs: number,
): ContinuityFrame {
  const t = continuityProgress(plan, timeMs)
  const layers: (ContinuityLayer & { order: number })[] = []
  let sequence = 0
  const push = (key: string, role: ContinuityLayerRole, node: LeafNode) =>
    layers.push({ key, role, node, order: sequence++ })

  for (const node of plan.exiting) {
    push(
      `exit:${node.id}`,
      'exiting',
      withOpacity(node, node.transform.opacity * (1 - t)),
    )
  }
  for (const pair of plan.matched) {
    const transform = mixTransform(pair.from.transform, pair.to.transform, t)
    if (pair.crossfade.length === 0) {
      push(
        `match:${pair.continuityId}`,
        'matched',
        mixNode(pair.from, pair.to, transform, t),
      )
      continue
    }
    // Staggered so the two copies are never both strong: out over [0, 0.6], in over [0.4, 1].
    const outOpacity =
      pair.from.transform.opacity * (1 - window01(t, 0, CROSSFADE_OVERLAP_END))
    const inOpacity =
      pair.to.transform.opacity * window01(t, CROSSFADE_OVERLAP_START, 1)
    push(
      `match:${pair.continuityId}:out`,
      'crossfade-out',
      crossfadeCopy(pair.from, pair.to, transform, t, outOpacity),
    )
    push(
      `match:${pair.continuityId}:in`,
      'crossfade-in',
      crossfadeCopy(pair.to, pair.from, transform, 1 - t, inOpacity),
    )
  }
  for (const node of plan.entering) {
    push(`enter:${node.id}`, 'entering', withOpacity(node, node.transform.opacity * t))
  }

  layers.sort(
    (a, b) => a.node.transform.zIndex - b.node.transform.zIndex || a.order - b.order,
  )
  return {
    progress: t,
    background:
      mixFill(plan.fromBackground, plan.toBackground, t) ??
      (t < 0.5 ? plan.fromBackground : plan.toBackground),
    backgroundLayers: compatibleFills(plan.fromBackground, plan.toBackground)
      ? [{ fill: mixFill(plan.fromBackground, plan.toBackground, t)!, opacity: 1 }]
      : [
          { fill: plan.fromBackground, opacity: 1 - t },
          { fill: plan.toBackground, opacity: t },
        ],
    layers: layers.map(({ key, role, node }) => ({ key, role, node })),
  }
}

/** Convenience: plan and evaluate in one call. */
export function continuityFrame(
  from: Slide,
  to: Slide,
  timeMs: number,
  options?: ContinuityOptions,
) {
  return evaluateContinuityAt(planContinuity(from, to, options), timeMs)
}

// ---------------------------------------------------------------------------
// Interpolation

/** Exact at both ends: t = 0 gives a, t = 1 gives b, with no floating-point drift. */
const lerp = (a: number, b: number, t: number) =>
  t <= 0 ? a : t >= 1 ? b : a * (1 - t) + b * t

/** Degrees, along the shortest arc so 350° → 10° turns 20°, not 340°. */
function mixAngle(a: number, b: number, t: number) {
  if (t <= 0) return a
  if (t >= 1) return b
  const delta = ((((b - a) % 360) + 540) % 360) - 180
  return a + delta * t
}

function mixTransform(a: Transform, b: Transform, t: number): Transform {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    width: lerp(a.width, b.width, t),
    height: lerp(a.height, b.height, t),
    rotation: mixAngle(a.rotation, b.rotation, t),
    opacity: lerp(a.opacity, b.opacity, t),
    // Stacking order is discrete: switch at the midpoint.
    zIndex: t < 0.5 ? a.zIndex : b.zIndex,
  }
}

function withOpacity<T extends LeafNode>(node: T, opacity: number): T {
  return { ...node, transform: { ...node.transform, opacity } }
}

const CROSSFADE_OVERLAP_START = 0.4
const CROSSFADE_OVERLAP_END = 0.6

/** Linear 0→1 ramp of `t` across [start, end], clamped. */
function window01(t: number, start: number, end: number) {
  if (t <= start) return 0
  if (t >= end) return 1
  return (t - start) / (end - start)
}

/**
 * One side of a crossfade. It follows the interpolated position and rotation.
 * Text is scaled rather than reflowed: box, font size and letter spacing scale
 * together so the copy keeps its own line breaks. `towardOther` is how far the
 * morph has moved from this node toward `other` (0 = exactly this node).
 */
function crossfadeCopy(
  node: LeafNode,
  other: LeafNode,
  geometry: Transform,
  towardOther: number,
  opacity: number,
): LeafNode {
  const own = node.transform
  if (towardOther <= 0) return withOpacity(node, opacity)
  if (node.type !== 'text') {
    return { ...node, transform: { ...geometry, zIndex: own.zIndex, opacity } }
  }
  const scale =
    other.type === 'text'
      ? lerp(node.typography.fontSize, other.typography.fontSize, towardOther) /
        node.typography.fontSize
      : geometry.width / own.width
  return {
    ...node,
    transform: {
      ...own,
      x: geometry.x,
      y: geometry.y,
      width: own.width * scale,
      height: own.height * scale,
      rotation: geometry.rotation,
      opacity,
    },
    ...withScaledRuns(node, scale),
    typography: {
      ...node.typography,
      fontSize: node.typography.fontSize * scale,
      letterSpacing: node.typography.letterSpacing * scale,
    },
  }
}

/** Runs compared in canonical form, so equivalent spellings of the same styling match. */
function sameRuns(a: TextNode, b: TextNode) {
  return (
    JSON.stringify(normalizeRuns(a.text, a.runs)) ===
    JSON.stringify(normalizeRuns(b.text, b.runs))
  )
}

/**
 * For crossfade copies, which scale as a whole: run font sizes and letter
 * spacing are absolute, so they scale with the copy. (A morph needs no
 * scaling: it only happens when both slides have identical runs.) At a scale
 * of 1 the original runs pass through, keeping end frames exact.
 */
function withScaledRuns(node: TextNode, scale: number): { runs?: TextRun[] } {
  if (!node.runs || scale === 1) return node.runs ? { runs: node.runs } : {}
  return {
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
}

function sameLines(a: string[], b: string[]) {
  return a.length === b.length && a.every((line, index) => line === b[index])
}

function mixNode(
  from: LeafNode,
  to: LeafNode,
  transform: Transform,
  t: number,
): LeafNode {
  const base = t < 0.5 ? from : to
  // Images (ADR 0014) only move and resize; a node that changes kind swaps at the midpoint.
  if (from.type === 'image' || to.type === 'image' || base.type === 'image') {
    // The same picture filling both frames pans and zooms its crop (ADR 0022).
    if (
      from.type === 'image' &&
      to.type === 'image' &&
      from.assetId === to.assetId &&
      from.fit === 'cover' &&
      to.fit === 'cover' &&
      (from.crop || to.crop)
    ) {
      const a = from.crop ?? DEFAULT_IMAGE_CROP
      const b = to.crop ?? DEFAULT_IMAGE_CROP
      return {
        ...(base as typeof from),
        transform,
        crop: {
          zoom: lerp(a.zoom, b.zoom, t),
          x: lerp(a.x, b.x, t),
          y: lerp(a.y, b.y, t),
        },
      }
    }
    return { ...base, transform }
  }
  // Charts are vector snapshots of their serializable data. Their frame can
  // move continuously; changed chart content crossfades as a whole.
  if (from.type === 'chart' || to.type === 'chart' || base.type === 'chart') {
    return { ...base, transform }
  }
  // Tables (ADR 0020) work the same way: the frame moves, content crossfades.
  if (from.type === 'table' || to.type === 'table' || base.type === 'table') {
    return { ...base, transform }
  }
  if (from.type === 'group' || to.type === 'group' || base.type === 'group') {
    return { ...base, transform }
  }
  const fill = mixFill(from.fill, to.fill, t) ?? base.fill
  if (from.type === 'sticky' && to.type === 'sticky') {
    const note = t < 0.5 ? from : to
    const fontSize = lerp(from.typography.fontSize, to.typography.fontSize, t)
    return {
      ...note,
      transform,
      fill,
      textColor: mixColor(from.textColor, to.textColor, t) ?? note.textColor,
      typography: { ...note.typography, fontSize },
    }
  }
  if (from.type === 'text' && to.type === 'text') {
    const text = t < 0.5 ? from : to
    const textFill = mixColor(from.fill, to.fill, t) ?? text.fill
    const fontSize = lerp(from.typography.fontSize, to.typography.fontSize, t)
    return {
      ...text,
      transform,
      fill: textFill,
      typography: {
        ...text.typography,
        fontSize,
        lineHeight: lerp(from.typography.lineHeight, to.typography.lineHeight, t),
        letterSpacing: lerp(
          from.typography.letterSpacing,
          to.typography.letterSpacing,
          t,
        ),
      },
    } satisfies TextNode
  }
  if (from.type === 'shape' && to.type === 'shape') {
    const shape = t < 0.5 ? from : to
    const radius = mixRadius(from, to, t)
    const shadow =
      from.style?.shadow && to.style?.shadow
        ? {
            preset: t < 0.5 ? from.style.shadow.preset : to.style.shadow.preset,
            strength: lerp(from.style.shadow.strength, to.style.shadow.strength, t),
          }
        : shape.style?.shadow
    return {
      ...shape,
      transform,
      fill,
      ...(radius === undefined && !shadow
        ? {}
        : {
            style: {
              ...shape.style,
              ...(radius === undefined ? {} : { borderRadius: radius }),
              ...(shadow ? { shadow } : {}),
            },
          }),
    } satisfies ShapeNode
  }
  return base.type === 'shape' || base.type === 'sticky'
    ? { ...base, transform, fill }
    : { ...base, transform }
}

/** Lists what differs and has no meaningful in-between. */
function nonInterpolable(
  from: LeafNode,
  to: LeafNode,
  textLines?: (node: TextNode) => string[],
): string[] {
  if (from.type !== to.type) return ['type']
  const differs: string[] = []
  if (from.type === 'image' && to.type === 'image') {
    // The same picture can move and resize; a different one can only swap.
    if (from.assetId !== to.assetId) differs.push('assetId')
    if (from.fit !== to.fit) differs.push('fit')
    return differs
  }
  if (from.type === 'image' || to.type === 'image') return differs
  if (from.type === 'chart' && to.type === 'chart') {
    if (
      from.chartType !== to.chartType ||
      from.layout !== to.layout ||
      from.showPoints !== to.showPoints ||
      from.title !== to.title ||
      from.categoryLabel !== to.categoryLabel ||
      from.valueLabel !== to.valueLabel ||
      JSON.stringify(from.categories) !== JSON.stringify(to.categories) ||
      JSON.stringify(from.categoryColors) !== JSON.stringify(to.categoryColors) ||
      JSON.stringify(from.series) !== JSON.stringify(to.series)
    ) {
      differs.push('chartData')
    }
    return differs
  }
  if (from.type === 'chart' || to.type === 'chart') return differs
  if (from.type === 'table' && to.type === 'table') {
    const data = (node: typeof from) =>
      JSON.stringify([
        node.cells,
        node.columnWidths,
        node.textStyle,
        node.fill,
        node.header,
        node.banded,
        node.borders,
      ])
    if (data(from) !== data(to)) differs.push('tableData')
    return differs
  }
  if (from.type === 'table' || to.type === 'table') return differs
  if (from.type === 'group' && to.type === 'group') {
    if (from.frame?.device !== to.frame?.device) differs.push('deviceFrame')
    return differs
  }
  if (from.type === 'group' || to.type === 'group') return differs
  if (
    !compatibleFills(from.fill, to.fill) &&
    JSON.stringify(from.fill) !== JSON.stringify(to.fill)
  )
    differs.push('fill')
  if (from.type === 'text' && to.type === 'text') {
    if (from.text !== to.text) differs.push('text')
    const a = from.typography
    const b = to.typography
    if (a.fontFamily !== b.fontFamily) differs.push('fontFamily')
    if (a.fontWeight !== b.fontWeight) differs.push('fontWeight')
    if (a.textAlign !== b.textAlign) differs.push('textAlign')
    if (a.wrap !== b.wrap) differs.push('wrap')
    if (differs.length === 0 && !sameRuns(from, to)) differs.push('runs')
    if (
      differs.length === 0 &&
      textLines &&
      !sameLines(textLines(from), textLines(to))
    ) {
      differs.push('lineBreaks')
    }
  }
  if (from.type === 'shape' && to.type === 'shape') {
    if ((from.geometry ?? 'rectangle') !== (to.geometry ?? 'rectangle'))
      return ['geometry']
    const strokeA = from.style?.stroke
    const strokeB = to.style?.stroke
    if (
      strokeA?.style !== strokeB?.style ||
      strokeA?.color !== strokeB?.color ||
      strokeA?.width !== strokeB?.width ||
      from.style?.shadow?.preset !== to.style?.shadow?.preset ||
      from.style?.line?.start !== to.style?.line?.start ||
      from.style?.line?.end !== to.style?.line?.end
    )
      differs.push('stroke')
    const a = from.style?.borderRadius
    const b = to.style?.borderRadius
    if (a !== b && mixRadius(from, to, 0) === undefined) differs.push('borderRadius')
  }
  if (from.type === 'sticky' && to.type === 'sticky') {
    if ((from.style ?? 'plain') !== (to.style ?? 'plain')) differs.push('style')
    if (from.text !== to.text) differs.push('text')
    if (from.textColor !== to.textColor) differs.push('textColor')
    if (from.typography.fontFamily !== to.typography.fontFamily)
      differs.push('fontFamily')
  }
  return differs
}

/** Pixel radii interpolate; percentages interpolate with percentages; anything else crossfades. */
function mixRadius(from: ShapeNode, to: ShapeNode, t: number): string | undefined {
  const a = parseLength(from.style?.borderRadius ?? '0px')
  const b = parseLength(to.style?.borderRadius ?? '0px')
  if (!a || !b) return undefined
  if (a.unit === b.unit) return `${lerp(a.value, b.value, t)}${a.unit}`
  if (a.value === 0) return `${lerp(0, b.value, t)}${b.unit}`
  if (b.value === 0) return `${lerp(a.value, 0, t)}${a.unit}`
  return undefined
}

function parseLength(value: string): { value: number; unit: 'px' | '%' } | undefined {
  const match = /^(-?(?:\d+(?:\.\d+)?|\.\d+))\s*(px|%)?$/.exec(value.trim())
  if (!match) return undefined
  return { value: Number(match[1]), unit: match[2] === '%' ? '%' : 'px' }
}

// ---------------------------------------------------------------------------
// Colour: interpolate in OKLab so midpoints stay perceptually even.

type Rgba = [number, number, number, number]

export function parseHexColor(value: string): Rgba | undefined {
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value.trim())?.[1]
  if (!hex) return undefined
  const full = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex
  const channel = (index: number) =>
    Number.parseInt(full.slice(index * 2, index * 2 + 2), 16)
  return [channel(0), channel(1), channel(2), full.length === 8 ? channel(3) / 255 : 1]
}

const toLinear = (c: number) => {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
const fromLinear = (l: number) => {
  const s = l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055
  return Math.round(Math.min(1, Math.max(0, s)) * 255)
}

function toOklab([r, g, b]: Rgba): [number, number, number] {
  const lr = toLinear(r)
  const lg = toLinear(g)
  const lb = toLinear(b)
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function fromOklab([L, a, b]: [number, number, number]): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

const hex2 = (n: number) => n.toString(16).padStart(2, '0')

/** Mixes two hex colours. Returns undefined if either is not a hex colour. */
export function mixColor(from: string, to: string, t: number): string | undefined {
  if (from === to) return from
  const a = parseHexColor(from)
  const b = parseHexColor(to)
  if (!a || !b) return undefined
  if (t <= 0) return from
  if (t >= 1) return to
  const la = toOklab(a)
  const lb = toOklab(b)
  const [r, g, bl] = fromOklab([
    lerp(la[0], lb[0], t),
    lerp(la[1], lb[1], t),
    lerp(la[2], lb[2], t),
  ])
  const alpha = lerp(a[3], b[3], t)
  return `#${hex2(r)}${hex2(g)}${hex2(bl)}${alpha < 1 ? hex2(Math.round(alpha * 255)) : ''}`
}

/** Whether two fills have the same structure and can be blended stop by stop. */
export function compatibleFills(from: Fill, to: Fill): boolean {
  if (from === to) return true
  if (typeof from === 'string' || typeof to === 'string') {
    return (
      typeof from === 'string' &&
      typeof to === 'string' &&
      mixColor(from, to, 0) !== undefined
    )
  }
  return from.type === to.type && from.stops.length === to.stops.length
}

/** Interpolates solid colours or structurally compatible gradients. */
export function mixFill(from: Fill, to: Fill, t: number): Fill | undefined {
  if (from === to) return from
  if (typeof from === 'string' || typeof to === 'string') {
    return typeof from === 'string' && typeof to === 'string'
      ? mixColor(from, to, t)
      : undefined
  }
  if (!compatibleFills(from, to)) return undefined
  const a = from as GradientFill
  const b = to as GradientFill
  return {
    type: a.type,
    angle: mixAngle(a.angle, b.angle, t),
    stops: a.stops.map((stop, index) => {
      const other = b.stops[index]!
      return {
        color:
          mixColor(stop.color, other.color, t) ?? (t < 0.5 ? stop.color : other.color),
        offset: lerp(stop.offset, other.offset, t),
      }
    }),
  }
}

// ---------------------------------------------------------------------------
// Authoring: how elements get matching continuity ids

/**
 * Duplicates a slide so every element is linked to its copy: the IDEA.MD flow
 * of "duplicate a slide, reposition its elements, preview the transition".
 * Source nodes without a `continuityId` get one (their own id, a metadata
 * change that is invisible on screen); copies get fresh ids from `createId`
 * and share the source's `continuityId`. Groups are copied recursively. The
 * copy is inserted right after the source.
 */
export function duplicateSlide(
  document: PresentationDocument,
  slideId: string,
  createId: () => string,
): { document: PresentationDocument; slideId: string } {
  const index = document.slides.findIndex((slide) => slide.id === slideId)
  if (index === -1) return { document, slideId }
  const source = document.slides[index]!

  const link = (node: SceneNode): SceneNode => {
    const withId = node.continuityId ? node : { ...node, continuityId: node.id }
    return withId.type === 'group'
      ? { ...withId, children: withId.children.map(link) }
      : withId
  }
  const copiedIds = new Map<string, string>()
  const copy = (node: SceneNode): SceneNode => {
    const copied = { ...node, id: createId() }
    copiedIds.set(node.id, copied.id)
    return copied.type === 'group'
      ? { ...copied, children: copied.children.map(copy) }
      : copied
  }

  const linked: Slide = { ...source, root: source.root.map(link) }
  const root = linked.root.map(copy)
  // Animations come along, aimed at the copies, with fresh track ids (ADR 0009).
  const timeline = source.timeline
    ? {
        ...source.timeline,
        tracks: source.timeline.tracks.flatMap((track) => {
          const targetNodeId = copiedIds.get(track.targetNodeId)
          return targetNodeId ? [{ ...track, id: createId(), targetNodeId }] : []
        }),
      }
    : source.timeline
  const duplicate: Slide = { ...linked, id: createId(), root, timeline }
  const slides = [...document.slides]
  slides.splice(index, 1, linked, duplicate)
  return { document: { ...document, slides }, slideId: duplicate.id }
}

/**
 * Links two nodes, usually on different slides, so they morph into each
 * other. They share `from`'s continuity id (or `from`'s node id). Any other
 * node on the target's slide that already used that id is unlinked, so a
 * match stays one-to-one.
 */
export function linkContinuity(
  document: PresentationDocument,
  fromNodeId: string,
  toNodeId: string,
): PresentationDocument {
  const from = findNodeInDocument(document, fromNodeId)
  const to = findNodeInDocument(document, toNodeId)
  if (!from || !to || fromNodeId === toNodeId) return document
  const shared = from.node.continuityId ?? from.node.id
  const setId = (slide: Slide, update: (node: SceneNode) => SceneNode): Slide => {
    const visit = (nodes: SceneNode[]): SceneNode[] =>
      nodes.map((node) => {
        const next = update(node)
        return next.type === 'group'
          ? { ...next, children: visit(next.children) }
          : next
      })
    return { ...slide, root: visit(slide.root) }
  }
  const slides = document.slides.map((slide) => {
    let next = slide
    if (slide.id === to.slide.id) {
      next = setId(next, (node) =>
        node.id === toNodeId
          ? { ...node, continuityId: shared }
          : node.continuityId === shared && node.id !== fromNodeId
            ? withoutContinuity(node)
            : node,
      )
    }
    if (slide.id === from.slide.id) {
      next = setId(next, (node) =>
        node.id === fromNodeId ? { ...node, continuityId: shared } : node,
      )
    }
    return next
  })
  return { ...document, slides }
}

/** Removes a node's continuity id, so it fades instead of morphing. */
export function unlinkContinuity(
  document: PresentationDocument,
  nodeId: string,
): PresentationDocument {
  const found = findNodeInDocument(document, nodeId)
  if (!found || found.node.continuityId === undefined) return document
  const visit = (nodes: SceneNode[]): SceneNode[] =>
    nodes.map((node) => {
      const next = node.id === nodeId ? withoutContinuity(node) : node
      return next.type === 'group' ? { ...next, children: visit(next.children) } : next
    })
  return {
    ...document,
    slides: document.slides.map((slide) =>
      slide.id === found.slide.id ? { ...slide, root: visit(slide.root) } : slide,
    ),
  }
}

function withoutContinuity(node: SceneNode): SceneNode {
  const { continuityId: _removed, ...rest } = node
  return rest as SceneNode
}
