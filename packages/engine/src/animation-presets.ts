import type { Slide } from './index.ts'
import type {
  AnimatableProperty,
  AnimationTrack,
  AnimationTrigger,
  Easing,
} from './motion.ts'

/**
 * Element animation presets (ADR 0012) over ADR 0009 tracks: what the Animate
 * panel's cards write and read. Pure functions; no UI or clock.
 *
 * A node's animation is the contiguous block of tracks that target it. The
 * first track carries the chosen start (on enter, on click, with or after the
 * previous animation); the rest run with it. Position and rotation keyframes
 * are offsets from the authored transform, scale keyframes multiply the
 * authored scale, and opacity is absolute.
 */

export type AnimationPresetId =
  | 'fade-in'
  | 'slide-up'
  | 'slide-down'
  | 'slide-left'
  | 'slide-right'
  | 'grow'
  | 'shrink'
export type AnimationSpeed = 'slow' | 'normal' | 'fast'
export type AnimationStart = AnimationTrigger['type']

export const animationPresetIds: readonly AnimationPresetId[] = [
  'fade-in',
  'slide-up',
  'slide-down',
  'slide-left',
  'slide-right',
  'grow',
  'shrink',
]

export const animationSpeedMs: Record<AnimationSpeed, number> = {
  slow: 900,
  normal: 600,
  fast: 350,
}

/** How far slide presets travel, in slide units (a 960 × 540 slide is the reference). */
export const SLIDE_DISTANCE = 80

/**
 * Where Grow and Shrink start, as a multiple of the authored size (ADR 0011).
 * Close to 1 on purpose: nothing appears from nothing, it settles into place.
 */
export const GROW_FROM = 0.85
export const SHRINK_FROM = 1.15

const PRESET_EASING: Easing = 'ease-out'

type PresetRecipe = { property: AnimatableProperty; from: number; to: number }[]

const recipes: Record<AnimationPresetId, PresetRecipe> = {
  'fade-in': [{ property: 'opacity', from: 0, to: 1 }],
  'slide-up': [
    { property: 'opacity', from: 0, to: 1 },
    { property: 'y', from: SLIDE_DISTANCE, to: 0 },
  ],
  'slide-down': [
    { property: 'opacity', from: 0, to: 1 },
    { property: 'y', from: -SLIDE_DISTANCE, to: 0 },
  ],
  'slide-left': [
    { property: 'opacity', from: 0, to: 1 },
    { property: 'x', from: SLIDE_DISTANCE, to: 0 },
  ],
  'slide-right': [
    { property: 'opacity', from: 0, to: 1 },
    { property: 'x', from: -SLIDE_DISTANCE, to: 0 },
  ],
  grow: [
    { property: 'opacity', from: 0, to: 1 },
    { property: 'scale', from: GROW_FROM, to: 1 },
  ],
  shrink: [
    { property: 'opacity', from: 0, to: 1 },
    { property: 'scale', from: SHRINK_FROM, to: 1 },
  ],
}

export type ApplyPresetOptions = {
  speed?: AnimationSpeed
  start?: AnimationStart
  /** Stable, unique track ids; defaults to `${nodeId}:${property}`. */
  createId?: (nodeId: string, property: AnimatableProperty) => string
}

export type NodeAnimation =
  | { preset: AnimationPresetId; speed: AnimationSpeed; start: AnimationStart }
  | { preset: 'custom'; start: AnimationStart }

const startOf = (trigger: AnimationTrigger): AnimationStart => trigger.type

function triggerFor(start: AnimationStart): AnimationTrigger {
  // Click sequence numbers are assigned by `resequenceClicks` from track order.
  return start === 'on-click' ? { type: 'on-click', sequence: 1 } : { type: start }
}

/**
 * On-click steps follow track order: the first on-click track is click 1, the
 * next click 2, and so on, so the timeline stays valid after any edit.
 */
export function resequenceClicks(slide: Slide): Slide {
  let sequence = 0
  let changed = false
  const tracks = slide.timeline.tracks.map((track) => {
    if (track.trigger.type !== 'on-click') return track
    sequence += 1
    if (track.trigger.sequence === sequence) return track
    changed = true
    return { ...track, trigger: { type: 'on-click' as const, sequence } }
  })
  return changed ? { ...slide, timeline: { ...slide.timeline, tracks } } : slide
}

/** The node's animation block, or none: where it starts in the track list and its tracks. */
function blockOf(
  slide: Slide,
  nodeId: string,
): { index: number; tracks: AnimationTrack[] } {
  const tracks = slide.timeline.tracks
  const index = tracks.findIndex((track) => track.targetNodeId === nodeId)
  return { index, tracks: tracks.filter((track) => track.targetNodeId === nodeId) }
}

/**
 * Sets a node's animation to a preset, or removes it with `null`. It replaces
 * the node's existing animation in place, so its position in the order is
 * kept; a node without one is added at the end. Click steps are renumbered.
 */
export function applyAnimationPreset(
  slide: Slide,
  nodeId: string,
  preset: AnimationPresetId | null,
  options: ApplyPresetOptions = {},
): Slide {
  const { index, tracks: existing } = blockOf(slide, nodeId)
  const start =
    options.start ?? (existing[0] ? startOf(existing[0].trigger) : 'on-click')
  const durationMs = animationSpeedMs[options.speed ?? 'normal']
  const createId = options.createId ?? ((node, property) => `${node}:${property}`)

  const block: AnimationTrack[] = preset
    ? recipes[preset].map((step, stepIndex) => ({
        id: createId(nodeId, step.property),
        targetNodeId: nodeId,
        property: step.property,
        durationMs,
        delayMs: 0,
        easing: PRESET_EASING,
        trigger: stepIndex === 0 ? triggerFor(start) : { type: 'with-previous' },
        keyframes: [
          { offset: 0, value: step.from },
          { offset: 1, value: step.to },
        ],
      }))
    : []

  const others = slide.timeline.tracks.filter((track) => track.targetNodeId !== nodeId)
  const insertAt =
    index === -1
      ? others.length
      : slide.timeline.tracks
          .slice(0, index)
          .filter((track) => track.targetNodeId !== nodeId).length
  const tracks = [...others.slice(0, insertAt), ...block, ...others.slice(insertAt)]
  return resequenceClicks({ ...slide, timeline: { ...slide.timeline, tracks } })
}

/** Changes only when a node's animation starts, keeping its preset or custom tracks. */
export function setAnimationStart(
  slide: Slide,
  nodeId: string,
  start: AnimationStart,
): Slide {
  const first = slide.timeline.tracks.find((track) => track.targetNodeId === nodeId)
  if (!first) return slide
  const tracks = slide.timeline.tracks.map((track) =>
    track === first ? { ...track, trigger: triggerFor(start) } : track,
  )
  return resequenceClicks({ ...slide, timeline: { ...slide.timeline, tracks } })
}

/**
 * Reads a node's animation back as a preset card: the preset, speed and start
 * if the tracks match a preset exactly, `custom` if they were edited in
 * Advanced, or `null` when the node has no animation.
 */
export function animationPresetOf(slide: Slide, nodeId: string): NodeAnimation | null {
  const { tracks } = blockOf(slide, nodeId)
  if (tracks.length === 0) return null
  const start = startOf(tracks[0]!.trigger)
  const speed = (Object.keys(animationSpeedMs) as AnimationSpeed[]).find(
    (key) => animationSpeedMs[key] === tracks[0]!.durationMs,
  )
  const all = slide.timeline.tracks
  let lastIndex = -1
  for (let index = all.length - 1; index >= 0; index -= 1) {
    if (all[index]!.targetNodeId === nodeId) {
      lastIndex = index
      break
    }
  }
  // Interleaved with other nodes' tracks means it was hand-edited.
  const contiguous = blockOf(slide, nodeId).index + tracks.length - 1 === lastIndex
  for (const id of animationPresetIds) {
    const recipe = recipes[id]
    if (
      speed &&
      contiguous &&
      recipe.length === tracks.length &&
      tracks.every(
        (track, index) =>
          track.property === recipe[index]!.property &&
          track.durationMs === tracks[0]!.durationMs &&
          track.delayMs === 0 &&
          track.easing === PRESET_EASING &&
          (index === 0 || track.trigger.type === 'with-previous') &&
          track.keyframes.length === 2 &&
          track.keyframes[0]!.offset === 0 &&
          track.keyframes[0]!.value === recipe[index]!.from &&
          track.keyframes[1]!.offset === 1 &&
          track.keyframes[1]!.value === recipe[index]!.to,
      )
    ) {
      return { preset: id, speed, start }
    }
  }
  return { preset: 'custom', start }
}

export type AnimationOrderEntry = { nodeId: string; animation: NodeAnimation }

/** Animated nodes in play order, for the Animate panel's Order list. */
export function animationOrder(slide: Slide): AnimationOrderEntry[] {
  const seen = new Set<string>()
  const order: AnimationOrderEntry[] = []
  for (const track of slide.timeline.tracks) {
    if (seen.has(track.targetNodeId)) continue
    seen.add(track.targetNodeId)
    const animation = animationPresetOf(slide, track.targetNodeId)
    if (animation) order.push({ nodeId: track.targetNodeId, animation })
  }
  return order
}

/** Moves a node's whole animation to `toIndex` in the Order list; click steps follow. */
export function moveAnimation(slide: Slide, nodeId: string, toIndex: number): Slide {
  const order = animationOrder(slide).map((entry) => entry.nodeId)
  const from = order.indexOf(nodeId)
  if (from === -1) return slide
  const to = Math.max(0, Math.min(order.length - 1, Math.round(toIndex)))
  if (from === to) return slide
  order.splice(from, 1)
  order.splice(to, 0, nodeId)
  const byNode = new Map<string, AnimationTrack[]>()
  for (const track of slide.timeline.tracks) {
    byNode.set(track.targetNodeId, [...(byNode.get(track.targetNodeId) ?? []), track])
  }
  const tracks = order.flatMap((id) => byNode.get(id) ?? [])
  return resequenceClicks({ ...slide, timeline: { ...slide.timeline, tracks } })
}
