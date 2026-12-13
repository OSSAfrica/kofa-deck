/**
 * Plain-language labels shared by every editor panel (ADR 0012). Simple mode
 * never shows engine terms; see docs/design/ui-copy.md for the rules. Ids
 * match the engine's (animation presets, transitions, triggers) so panels map
 * straight from data to words.
 */

export const elementAnimationLabels = {
  none: { label: 'None', hint: 'No animation' },
  'fade-in': { label: 'Fade in', hint: 'Appears gently' },
  'slide-up': { label: 'Slide up', hint: 'Rises into place' },
  'slide-down': { label: 'Slide down', hint: 'Drops into place' },
  'slide-left': { label: 'Slide left', hint: 'Comes in from the right' },
  'slide-right': { label: 'Slide right', hint: 'Comes in from the left' },
  grow: { label: 'Grow', hint: 'Grows gently into place' },
  shrink: { label: 'Shrink', hint: 'Settles down to size' },
  custom: { label: 'Custom', hint: 'Edited in Advanced' },
} as const

export const animationSpeedLabels = {
  slow: 'Slow',
  normal: 'Normal',
  fast: 'Fast',
} as const

export const animationStartLabels = {
  'on-enter': 'When the slide appears',
  'on-click': 'On click',
  'with-previous': 'With the previous one',
  'after-previous': 'After the previous one',
} as const

export const slideTransitionLabels = {
  none: { label: 'None', hint: 'Cut straight to the next slide' },
  fade: { label: 'Fade', hint: 'One slide fades into the next' },
  push: { label: 'Push', hint: 'The next slide pushes this one away' },
  cover: { label: 'Cover', hint: 'The next slide slides in on top' },
  'smart-move': {
    label: 'Smart move',
    hint: 'Matching elements move to their new place',
  },
} as const

export const directionLabels = {
  left: 'Left',
  right: 'Right',
  up: 'Up',
  down: 'Down',
} as const

export const advancedLabels = {
  toggle: 'Advanced',
  show: 'Show advanced options',
  hide: 'Hide advanced options',
  always: 'Always show advanced options',
} as const

/** Seconds for people, milliseconds for the engine: 600 → "0.6 s". */
export function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 100) / 10
  return `${seconds} s`
}
