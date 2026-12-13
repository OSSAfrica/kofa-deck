/**
 * Plain-language labels shared by every editor panel (ADR 0012). Simple mode
 * never shows engine terms; see docs/design/ui-copy.md for the rules. Ids
 * match the engine's (animation presets, transitions, triggers) so panels map
 * straight from data to words.
 */

/**
 * Element animation cards and Order rows (ADR 0011, ADR 0012). `label` is the
 * card's short name; `long` names it in the Order list, where enter and exit
 * sit side by side and must not rely on colour alone.
 */
export const elementAnimationLabels = {
  none: { label: 'None', long: 'None', hint: 'No animation' },
  instant: { label: 'Instant', long: 'Appear', hint: 'Appears at once' },
  'fade-in': { label: 'Fade in', long: 'Fade in', hint: 'Appears gently' },
  'slide-up': { label: 'Slide up', long: 'Slide in up', hint: 'Rises into place' },
  'slide-down': {
    label: 'Slide down',
    long: 'Slide in down',
    hint: 'Drops into place',
  },
  'slide-right': {
    label: 'Slide right',
    long: 'Slide in right',
    hint: 'Comes in from the left',
  },
  'slide-left': {
    label: 'Slide left',
    long: 'Slide in left',
    hint: 'Comes in from the right',
  },
  grow: { label: 'Grow', long: 'Grow in', hint: 'Grows gently into place' },
  shrink: { label: 'Shrink', long: 'Shrink in', hint: 'Settles down to size' },
  'instant-out': { label: 'Instant', long: 'Disappear', hint: 'Disappears at once' },
  'fade-out': { label: 'Fade out', long: 'Fade out', hint: 'Fades away' },
  'slide-out-up': { label: 'Slide up', long: 'Slide out up', hint: 'Leaves upwards' },
  'slide-out-down': {
    label: 'Slide down',
    long: 'Slide out down',
    hint: 'Leaves downwards',
  },
  'slide-out-right': {
    label: 'Slide right',
    long: 'Slide out right',
    hint: 'Leaves to the right',
  },
  'slide-out-left': {
    label: 'Slide left',
    long: 'Slide out left',
    hint: 'Leaves to the left',
  },
  'grow-out': { label: 'Grow', long: 'Grow out', hint: 'Swells slightly as it fades' },
  'shrink-out': {
    label: 'Shrink',
    long: 'Shrink out',
    hint: 'Shrinks slightly as it fades',
  },
  custom: { label: 'Custom', long: 'Custom', hint: 'Edited in Advanced' },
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

/** "Edited just now", "Edited 5 minutes ago", "Edited yesterday", "Edited 3 Dec". */
export function formatEdited(date: Date | undefined, now = new Date()): string {
  if (!date) return 'Not saved yet'
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000)
  if (seconds < 45) return 'Edited just now'
  const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `Edited ${relative.format(-minutes, 'minute')}`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `Edited ${relative.format(-hours, 'hour')}`
  const days = Math.round(hours / 24)
  if (days < 7) return `Edited ${relative.format(-days, 'day')}`
  const sameYear = date.getFullYear() === now.getFullYear()
  return `Edited ${date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  })}`
}
