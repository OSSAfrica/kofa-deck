import type { Slide } from './index.ts'
import type {
  AnimatableProperty,
  AnimationPhase,
  AnimationTrack,
  AnimationTrigger,
  Easing,
} from './motion.ts'

/**
 * Element animation presets (ADR 0012, ADR 0011) over ADR 0009 tracks: what
 * the Animate panel's Enter and Exit cards write and read. Pure functions; no
 * UI or clock.
 *
 * A node has at most one animation per phase: the contiguous block of tracks
 * that target it in that phase. The block's first track carries the start;
 * the rest run with it. Enter animations start on entry, on click, or with or
 * after the previous one; exits play after the last click, so they start only
 * with or after the previous exit. Position and rotation keyframes are offsets
 * from the authored transform, scale keyframes multiply the authored scale,
 * and opacity is absolute.
 */

export type EnterPresetId =
  | 'instant'
  | 'fade-in'
  | 'slide-up'
  | 'slide-down'
  | 'slide-right'
  | 'slide-left'
  | 'grow'
  | 'shrink'
export type ExitPresetId =
  | 'instant-out'
  | 'fade-out'
  | 'slide-out-up'
  | 'slide-out-down'
  | 'slide-out-right'
  | 'slide-out-left'
  | 'grow-out'
  | 'shrink-out'
export type AnimationPresetId = EnterPresetId | ExitPresetId
export type AnimationSpeed = 'slow' | 'normal' | 'fast'
export type AnimationStart = AnimationTrigger['type']

/** The Enter cards, in the panel's order. */
export const animationPresetIds: readonly EnterPresetId[] = [
  'instant',
  'fade-in',
  'slide-up',
  'slide-down',
  'slide-right',
  'slide-left',
  'grow',
  'shrink',
]

/** The Exit cards, in the same order as their Enter counterparts. */
export const exitPresetIds: readonly ExitPresetId[] = [
  'instant-out',
  'fade-out',
  'slide-out-up',
  'slide-out-down',
  'slide-out-right',
  'slide-out-left',
  'grow-out',
  'shrink-out',
]

/** When each phase's animations may start. Exits never wait for a click. */
export const animationStartsFor: Record<AnimationPhase, readonly AnimationStart[]> = {
  enter: ['on-click', 'with-previous', 'after-previous', 'on-enter'],
  exit: ['after-previous', 'with-previous'],
}

export const animationSpeedMs: Record<AnimationSpeed, number> = {
  slow: 900,
  normal: 600,
  fast: 350,
}

/** Instant presets appear or disappear at once; their speed doesn't apply. */
export const INSTANT_MS = 1

/** How far slide presets travel, in slide units (a 960 × 540 slide is the reference). */
export const SLIDE_DISTANCE = 80

/**
 * Where Grow and Shrink start, as a multiple of the authored size (ADR 0011).
 * Close to 1 on purpose: nothing appears from nothing, it settles into place.
 * Exits mirror them: Grow out ends at SHRINK_FROM, Shrink out at GROW_FROM.
 */
export const GROW_FROM = 0.85
export const SHRINK_FROM = 1.15

const PRESET_EASING: Easing = 'ease-out'

type PresetRecipe = { property: AnimatableProperty; from: number; to: number }[]

const fadeIn = { property: 'opacity', from: 0, to: 1 } as const
const fadeOut = { property: 'opacity', from: 1, to: 0 } as const

const recipes: Record<AnimationPresetId, PresetRecipe> = {
  instant: [fadeIn],
  'fade-in': [fadeIn],
  'slide-up': [fadeIn, { property: 'y', from: SLIDE_DISTANCE, to: 0 }],
  'slide-down': [fadeIn, { property: 'y', from: -SLIDE_DISTANCE, to: 0 }],
  'slide-right': [fadeIn, { property: 'x', from: -SLIDE_DISTANCE, to: 0 }],
  'slide-left': [fadeIn, { property: 'x', from: SLIDE_DISTANCE, to: 0 }],
  grow: [fadeIn, { property: 'scale', from: GROW_FROM, to: 1 }],
  shrink: [fadeIn, { property: 'scale', from: SHRINK_FROM, to: 1 }],
  'instant-out': [fadeOut],
  'fade-out': [fadeOut],
  'slide-out-up': [fadeOut, { property: 'y', from: 0, to: -SLIDE_DISTANCE }],
  'slide-out-down': [fadeOut, { property: 'y', from: 0, to: SLIDE_DISTANCE }],
  'slide-out-right': [fadeOut, { property: 'x', from: 0, to: SLIDE_DISTANCE }],
  'slide-out-left': [fadeOut, { property: 'x', from: 0, to: -SLIDE_DISTANCE }],
  'grow-out': [fadeOut, { property: 'scale', from: 1, to: SHRINK_FROM }],
  'shrink-out': [fadeOut, { property: 'scale', from: 1, to: GROW_FROM }],
}

const INSTANT_PRESETS = new Set<AnimationPresetId>(['instant', 'instant-out'])
const EXIT_PRESETS = new Set<AnimationPresetId>(exitPresetIds)

export const presetPhase = (preset: AnimationPresetId): AnimationPhase =>
  EXIT_PRESETS.has(preset) ? 'exit' : 'enter'

export type ApplyPresetOptions = {
  speed?: AnimationSpeed
  start?: AnimationStart
  /** Which animation to set or remove; defaults to the preset's phase, or enter for null. */
  phase?: AnimationPhase
  /** Stable, unique track ids; defaults to `${nodeId}:${property}` (with `:exit` for exits). */
  createId?: (
    nodeId: string,
    property: AnimatableProperty,
    phase: AnimationPhase,
  ) => string
}

export type NodeAnimation =
  | { preset: AnimationPresetId; speed: AnimationSpeed; start: AnimationStart }
  | { preset: 'custom'; start: AnimationStart }

const phaseOf = (track: AnimationTrack): AnimationPhase => track.phase ?? 'enter'
const startOf = (trigger: AnimationTrigger): AnimationStart => trigger.type

function triggerFor(start: AnimationStart): AnimationTrigger {
  // Click sequence numbers are assigned by `resequenceClicks` from track order.
  return start === 'on-click' ? { type: 'on-click', sequence: 1 } : { type: start }
}

/** A start that is allowed in the phase: exits fall back to After previous. */
function startIn(phase: AnimationPhase, start: AnimationStart): AnimationStart {
  return animationStartsFor[phase].includes(start)
    ? start
    : animationStartsFor[phase][0]!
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

const inBlock = (track: AnimationTrack, nodeId: string, phase: AnimationPhase) =>
  track.targetNodeId === nodeId && phaseOf(track) === phase

/** The node's animation block in a phase: where it starts in the track list and its tracks. */
function blockOf(
  slide: Slide,
  nodeId: string,
  phase: AnimationPhase,
): { index: number; tracks: AnimationTrack[] } {
  const tracks = slide.timeline.tracks
  return {
    index: tracks.findIndex((track) => inBlock(track, nodeId, phase)),
    tracks: tracks.filter((track) => inBlock(track, nodeId, phase)),
  }
}

/**
 * Sets a node's enter or exit animation to a preset, or removes it with
 * `null`. It replaces that animation in place, so its position in the order
 * is kept; a new one goes last in its phase (enter animations before exits in
 * the track list). Click steps are renumbered.
 */
export function applyAnimationPreset(
  slide: Slide,
  nodeId: string,
  preset: AnimationPresetId | null,
  options: ApplyPresetOptions = {},
): Slide {
  const phase = preset ? presetPhase(preset) : (options.phase ?? 'enter')
  const { index, tracks: existing } = blockOf(slide, nodeId, phase)
  const start = startIn(
    phase,
    options.start ?? (existing[0] ? startOf(existing[0].trigger) : 'on-click'),
  )
  const durationMs =
    preset && INSTANT_PRESETS.has(preset)
      ? INSTANT_MS
      : animationSpeedMs[options.speed ?? 'normal']
  const createId =
    options.createId ??
    ((node, property, trackPhase) =>
      trackPhase === 'exit' ? `${node}:${property}:exit` : `${node}:${property}`)

  const block: AnimationTrack[] = preset
    ? recipes[preset].map((step, stepIndex) => ({
        id: createId(nodeId, step.property, phase),
        targetNodeId: nodeId,
        property: step.property,
        ...(phase === 'exit' ? { phase } : {}),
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

  const others = slide.timeline.tracks.filter((track) => !inBlock(track, nodeId, phase))
  let insertAt: number
  if (index !== -1) {
    insertAt = slide.timeline.tracks
      .slice(0, index)
      .filter((track) => !inBlock(track, nodeId, phase)).length
  } else if (phase === 'enter') {
    const firstExit = others.findIndex((track) => phaseOf(track) === 'exit')
    insertAt = firstExit === -1 ? others.length : firstExit
  } else {
    insertAt = others.length
  }
  const tracks = [...others.slice(0, insertAt), ...block, ...others.slice(insertAt)]
  return resequenceClicks({ ...slide, timeline: { ...slide.timeline, tracks } })
}

/** Changes only when a node's animation starts, keeping its preset or custom tracks. */
export function setAnimationStart(
  slide: Slide,
  nodeId: string,
  start: AnimationStart,
  phase: AnimationPhase = 'enter',
): Slide {
  const first = slide.timeline.tracks.find((track) => inBlock(track, nodeId, phase))
  if (!first) return slide
  const tracks = slide.timeline.tracks.map((track) =>
    track === first ? { ...track, trigger: triggerFor(startIn(phase, start)) } : track,
  )
  return resequenceClicks({ ...slide, timeline: { ...slide.timeline, tracks } })
}

/**
 * Reads a node's enter or exit animation back as a card: the preset, speed
 * and start if the tracks match a preset exactly, `custom` if they were
 * edited in Advanced, or `null` when there is no animation in that phase.
 */
export function animationPresetOf(
  slide: Slide,
  nodeId: string,
  phase: AnimationPhase = 'enter',
): NodeAnimation | null {
  const { index, tracks } = blockOf(slide, nodeId, phase)
  if (tracks.length === 0) return null
  const first = tracks[0]!
  const start = startOf(first.trigger)
  const all = slide.timeline.tracks
  let lastIndex = -1
  for (let at = all.length - 1; at >= 0; at -= 1) {
    if (inBlock(all[at]!, nodeId, phase)) {
      lastIndex = at
      break
    }
  }
  // Interleaved with other tracks means it was hand-edited.
  const contiguous = index + tracks.length - 1 === lastIndex
  const ids = phase === 'exit' ? exitPresetIds : animationPresetIds
  for (const id of ids) {
    const instant = INSTANT_PRESETS.has(id)
    const speed: AnimationSpeed | undefined = instant
      ? first.durationMs === INSTANT_MS
        ? 'normal'
        : undefined
      : (Object.keys(animationSpeedMs) as AnimationSpeed[]).find(
          (key) => animationSpeedMs[key] === first.durationMs,
        )
    const recipe = recipes[id]
    if (
      speed &&
      contiguous &&
      recipe.length === tracks.length &&
      tracks.every(
        (track, at) =>
          track.property === recipe[at]!.property &&
          track.durationMs === first.durationMs &&
          track.delayMs === 0 &&
          track.easing === PRESET_EASING &&
          (at === 0 || track.trigger.type === 'with-previous') &&
          track.keyframes.length === 2 &&
          track.keyframes[0]!.offset === 0 &&
          track.keyframes[0]!.value === recipe[at]!.from &&
          track.keyframes[1]!.offset === 1 &&
          track.keyframes[1]!.value === recipe[at]!.to,
      )
    ) {
      return { preset: id, speed, start }
    }
  }
  return { preset: 'custom', start }
}

export type AnimationOrderEntry = {
  nodeId: string
  phase: AnimationPhase
  animation: NodeAnimation
}

/** Every animation in play order: all enter animations, then all exits. */
export function animationOrder(slide: Slide): AnimationOrderEntry[] {
  const order: AnimationOrderEntry[] = []
  for (const phase of ['enter', 'exit'] as const) {
    const seen = new Set<string>()
    for (const track of slide.timeline.tracks) {
      if (phaseOf(track) !== phase || seen.has(track.targetNodeId)) continue
      seen.add(track.targetNodeId)
      const animation = animationPresetOf(slide, track.targetNodeId, phase)
      if (animation) order.push({ nodeId: track.targetNodeId, phase, animation })
    }
  }
  return order
}

/**
 * Moves a node's enter or exit animation to `toIndex` among the animations of
 * that phase; click steps follow. Enter animations stay before exits.
 */
export function moveAnimation(
  slide: Slide,
  nodeId: string,
  toIndex: number,
  phase: AnimationPhase = 'enter',
): Slide {
  const ids = (target: AnimationPhase) =>
    animationOrder(slide)
      .filter((entry) => entry.phase === target)
      .map((entry) => entry.nodeId)
  const order = ids(phase)
  const from = order.indexOf(nodeId)
  if (from === -1) return slide
  const to = Math.max(0, Math.min(order.length - 1, Math.round(toIndex)))
  if (from === to) return slide
  order.splice(from, 1)
  order.splice(to, 0, nodeId)
  const blocks = (target: AnimationPhase, nodes: string[]) =>
    nodes.flatMap((id) => blockOf(slide, id, target).tracks)
  const enter = phase === 'enter' ? order : ids('enter')
  const exit = phase === 'exit' ? order : ids('exit')
  const tracks = [...blocks('enter', enter), ...blocks('exit', exit)]
  return resequenceClicks({ ...slide, timeline: { ...slide.timeline, tracks } })
}
