import type { PresentationDocument, Slide } from './index.ts'
import { evaluateAnimationTrack, type Easing } from './motion.ts'

/**
 * Slide transitions (ADR 0012): how the whole slide changes to the next, as
 * opposed to element animations on a slide (ADR 0009). Pure: it returns
 * where each slide is at a moment, and a renderer draws it.
 *
 * - `push`: the next slide pushes the current one off screen; they move
 *   together as one strip.
 * - `cover`: the next slide slides in on top of the current one, which stays
 *   still underneath.
 * - `fade`: the next slide fades in over the current one (no dip to dark).
 * - `smart-move`: continuity (ADR 0005); its frames come from
 *   `evaluateContinuityAt`, not from here.
 * - `none`: a cut.
 *
 * Direction names the way the content moves: Push left means the current
 * slide exits to the left and the next one enters from the right.
 */

export type SlideTransitionType = 'none' | 'fade' | 'push' | 'cover' | 'smart-move'
export type TransitionDirection = 'left' | 'right' | 'up' | 'down'

export type SlideTransition = {
  type: SlideTransitionType
  /** For push and cover. Defaults to `left`. */
  direction?: TransitionDirection
  durationMs?: number
  easing?: Easing
  /**
   * For Smart move: `auto` also pairs layers that are evidently the same;
   * `manual` pairs explicit links only (ADR 0021). Absent means `auto`.
   */
  match?: 'auto' | 'manual'
}

export const slideTransitionTypes: readonly SlideTransitionType[] = [
  'none',
  'fade',
  'push',
  'cover',
  'smart-move',
]

export const transitionDirections: readonly TransitionDirection[] = [
  'left',
  'right',
  'up',
  'down',
]

export const DEFAULT_TRANSITION_MS = 700
const DEFAULT_EASING: Easing = 'ease-in-out'

/** Where a slide sits during a transition, as fractions of the slide size, plus opacity. */
export type SlidePlacement = { x: number; y: number; opacity: number }

export type TransitionFrame = {
  /** Eased progress, 0 to 1. */
  progress: number
  outgoing: SlidePlacement
  incoming: SlidePlacement
  /** Which slide paints on top. */
  incomingOnTop: boolean
}

const OPPOSITE: Record<TransitionDirection, TransitionDirection> = {
  left: 'right',
  right: 'left',
  up: 'down',
  down: 'up',
}

/** The same transition played backwards, for navigating to an earlier slide. */
export function reverseTransition(transition: SlideTransition): SlideTransition {
  return transition.direction
    ? { ...transition, direction: OPPOSITE[transition.direction] }
    : { ...transition, direction: 'right' }
}

/** Unit vector of the content's motion: left is (-1, 0), up is (0, -1). */
function vector(direction: TransitionDirection): { x: number; y: number } {
  switch (direction) {
    case 'left':
      return { x: -1, y: 0 }
    case 'right':
      return { x: 1, y: 0 }
    case 'up':
      return { x: 0, y: -1 }
    case 'down':
      return { x: 0, y: 1 }
  }
}

export function transitionDuration(transition: SlideTransition): number {
  if (transition.type === 'none') return 0
  return Math.max(0, transition.durationMs ?? DEFAULT_TRANSITION_MS)
}

/** Eased progress at `timeMs`, using the motion timeline's curves (same as continuity). */
export function transitionProgress(
  transition: SlideTransition,
  timeMs: number,
): number {
  const durationMs = transitionDuration(transition)
  if (!Number.isFinite(timeMs)) return 0
  if (durationMs === 0) return timeMs >= 0 ? 1 : 0
  return (
    evaluateAnimationTrack(
      {
        id: 'slide-transition',
        targetNodeId: 'slide',
        property: 'opacity',
        durationMs,
        delayMs: 0,
        easing: transition.easing ?? DEFAULT_EASING,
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

const still: SlidePlacement = { x: 0, y: 0, opacity: 1 }

/**
 * Placements of both slides at `timeMs`. At the start the outgoing slide is
 * exactly in place and the incoming one is off screen or transparent; at the
 * end the incoming slide is exactly in place. Smart move is not handled here.
 */
/** Avoids -0 in placements (multiplying a zero by a negative direction). */
const tidy = ({ x, y, opacity }: SlidePlacement): SlidePlacement => ({
  x: x === 0 ? 0 : x,
  y: y === 0 ? 0 : y,
  opacity,
})

export function evaluateSlideTransition(
  transition: SlideTransition,
  timeMs: number,
): TransitionFrame {
  const frame = placements(transition, timeMs)
  return { ...frame, outgoing: tidy(frame.outgoing), incoming: tidy(frame.incoming) }
}

function placements(transition: SlideTransition, timeMs: number): TransitionFrame {
  const t = transitionProgress(transition, timeMs)
  const v = vector(transition.direction ?? 'left')
  switch (transition.type) {
    case 'push':
      return {
        progress: t,
        outgoing: { x: v.x * t, y: v.y * t, opacity: 1 },
        incoming: { x: -v.x * (1 - t), y: -v.y * (1 - t), opacity: 1 },
        incomingOnTop: true,
      }
    case 'cover':
      return {
        progress: t,
        outgoing: still,
        incoming: { x: -v.x * (1 - t), y: -v.y * (1 - t), opacity: 1 },
        incomingOnTop: true,
      }
    case 'fade':
      return {
        progress: t,
        outgoing: still,
        incoming: { x: 0, y: 0, opacity: t },
        incomingOnTop: true,
      }
    case 'none':
    case 'smart-move':
      return {
        progress: t,
        outgoing: { ...still, opacity: t < 1 ? 1 : 0 },
        incoming: { x: 0, y: 0, opacity: t >= 1 ? 1 : 0 },
        incomingOnTop: true,
      }
  }
}

/** True when two slides share at least one Smart move link (continuity id). */
export function slidesShareLinks(from: Slide, to: Slide): boolean {
  const ids = new Set<string>()
  const collect = (nodes: Slide['root'], into: (id: string) => void) => {
    for (const node of nodes) {
      if (node.continuityId) into(node.continuityId)
      if (node.type === 'group') collect(node.children, into)
    }
  }
  collect(from.root, (id) => ids.add(id))
  let shared = false
  collect(to.root, (id) => {
    if (ids.has(id)) shared = true
  })
  return shared
}

export const DEFAULT_SLIDE_TRANSITION: SlideTransition = {
  type: 'push',
  direction: 'left',
  durationMs: DEFAULT_TRANSITION_MS,
  easing: DEFAULT_EASING,
}

/**
 * The transition to play between two slides. An explicit choice wins.
 * Without one, slides that share Smart move links (for example, made with
 * Duplicate slide) morph; everything else uses Push.
 */
export function resolveSlideTransition(
  from: Slide,
  to: Slide,
  chosen: SlideTransition | null | undefined,
): SlideTransition {
  if (chosen) return chosen
  return slidesShareLinks(from, to)
    ? { type: 'smart-move', durationMs: DEFAULT_TRANSITION_MS, easing: DEFAULT_EASING }
    : DEFAULT_SLIDE_TRANSITION
}

// ---------------------------------------------------------------------------
// Per-slide transitions (ADR 0011)

/**
 * The transition a slide enters with: its own choice, else the deck's
 * default, else undefined (automatic).
 */
export function enteringTransition(
  document: Pick<PresentationDocument, 'defaultTransition'>,
  slide: Slide,
): SlideTransition | undefined {
  return slide.transition ?? document.defaultTransition
}

/**
 * The transition to play from one slide to another. Going forward plays how
 * the next slide enters; going back plays how the current slide entered,
 * reversed, so stepping back retraces the step forward.
 */
export function transitionBetween(
  document: Pick<PresentationDocument, 'defaultTransition'>,
  from: Slide,
  to: Slide,
  direction: 'forward' | 'back',
): SlideTransition {
  if (direction === 'forward') {
    return resolveSlideTransition(from, to, enteringTransition(document, to))
  }
  return reverseTransition(
    resolveSlideTransition(to, from, enteringTransition(document, from)),
  )
}

/** Sets how one slide enters; null follows the deck default again. */
export function setSlideTransition<T extends PresentationDocument>(
  document: T,
  slideId: string,
  transition: SlideTransition | null,
): T {
  return {
    ...document,
    slides: document.slides.map((slide) => {
      if (slide.id !== slideId) return slide
      if (transition) return { ...slide, transition }
      const { transition: _removed, ...rest } = slide
      return rest
    }),
  }
}

/**
 * "All slides": sets the deck default (null means automatic) and clears every
 * slide's own choice, so the whole deck matches.
 */
export function setDeckTransition<T extends PresentationDocument>(
  document: T,
  transition: SlideTransition | null,
): T {
  const { defaultTransition: _removed, ...rest } = document
  return {
    ...(transition ? { ...rest, defaultTransition: transition } : rest),
    slides: document.slides.map((slide) => {
      if (!slide.transition) return slide
      const { transition: _own, ...plain } = slide
      return plain
    }),
  } as T
}
