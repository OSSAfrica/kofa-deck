/** Presentation-wide design tokens. Kept framework and host independent. */
export type StyleCategory = 'corporate' | 'lifestyle' | 'marketing' | 'creative'

export type PresentationStyleColors = {
  background: string
  surface: string
  text: string
  mutedText: string
  accent: string
  accentSecondary: string
  border: string
  link: string
  bullet: string
  chart: string[]
}

export type PresentationStyle = {
  /** Unique id for this applied style copy. */
  id: string
  name: string
  category: StyleCategory
  /** Set when a user starts from a built-in preset. Preset data stays untouched. */
  sourcePresetId?: string
  colors: PresentationStyleColors
  typography: { heading: string; body: string }
}

export const DEFAULT_PRESENTATION_STYLE: PresentationStyle = {
  id: 'kofa-paper',
  name: 'Paper & Ink',
  category: 'corporate',
  colors: {
    background: '#fbfaf7',
    surface: '#ffffff',
    text: '#282925',
    mutedText: '#747b62',
    accent: '#747b62',
    accentSecondary: '#c66a4e',
    border: '#d8ddd2',
    link: '#596d55',
    bullet: '#747b62',
    chart: ['#747b62', '#c66a4e', '#d5a17f', '#596d55', '#9ba18f'],
  },
  typography: {
    heading: 'Instrument Sans, sans-serif',
    body: 'Instrument Sans, sans-serif',
  },
}

const HEX_COLOR = /^#[\da-f]{6}$/i
const STYLE_CATEGORIES = new Set<StyleCategory>([
  'corporate',
  'lifestyle',
  'marketing',
  'creative',
])

export function isPresentationStyle(value: unknown): value is PresentationStyle {
  if (typeof value !== 'object' || value === null) return false
  const style = value as Partial<PresentationStyle>
  const colors = style.colors
  return (
    typeof style.id === 'string' &&
    style.id.length > 0 &&
    typeof style.name === 'string' &&
    style.name.trim().length > 0 &&
    STYLE_CATEGORIES.has(style.category as StyleCategory) &&
    typeof colors === 'object' &&
    colors !== null &&
    [
      'background',
      'surface',
      'text',
      'mutedText',
      'accent',
      'accentSecondary',
      'border',
      'link',
      'bullet',
    ].every((key) => {
      const color = colors[key as keyof typeof colors]
      return typeof color === 'string' && HEX_COLOR.test(color)
    }) &&
    Array.isArray(colors.chart) &&
    colors.chart.length >= 3 &&
    colors.chart.every((color) => HEX_COLOR.test(color)) &&
    typeof style.typography?.heading === 'string' &&
    typeof style.typography.body === 'string' &&
    (style.sourcePresetId === undefined || typeof style.sourcePresetId === 'string')
  )
}

/** Contrast ratio from WCAG relative luminance, useful for palette feedback. */
export function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string) => {
    const channels = [1, 3, 5].map(
      (index) => parseInt(hex.slice(index, index + 2), 16) / 255,
    )
    const [r, g, b] = channels.map((channel) =>
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    )
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const a = luminance(foreground)
  const b = luminance(background)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** Creates an editable document copy while retaining the built-in's identity. */
export function copyPresentationStyle(
  style: PresentationStyle,
  copyId: string,
): PresentationStyle {
  return {
    ...structuredClone(style),
    id: copyId,
    sourcePresetId: style.sourcePresetId ?? style.id,
  }
}

/** Four useful tints/shades for charts and surfaces, derived from a chosen color. */
export function colorShades(color: string): string[] {
  const channel = (start: number) => parseInt(color.slice(start, start + 2), 16)
  const rgb = [1, 3, 5].map(channel)
  return [0.72, 0.48, 0.24, -0.18].map((amount) => {
    const result = rgb.map((value) =>
      Math.round(amount >= 0 ? value + (255 - value) * amount : value * (1 + amount)),
    )
    return `#${result.map((value) => value.toString(16).padStart(2, '0')).join('')}`
  })
}
