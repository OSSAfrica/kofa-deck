import { contrastRatio, type PresentationStyle, type StyleCategory } from '@kofa/engine'

type PalettePreset = {
  id: string
  name: string
  category: StyleCategory
  colors: string[]
}

/** The original swatches stay together as the chart and supporting palette. */
const palettes: PalettePreset[] = [
  {
    id: 'port-pomegranate',
    name: 'Port & Pomegranate',
    category: 'corporate',
    colors: ['#780000', '#c1121f', '#fdf0d5', '#003049', '#669bbc'],
  },
  {
    id: 'olive-market',
    name: 'Olive Market',
    category: 'lifestyle',
    colors: ['#606c38', '#283618', '#fefae0', '#dda15e', '#bc6c25'],
  },
  {
    id: 'rose-ceremony',
    name: 'Rose Ceremony',
    category: 'creative',
    colors: ['#f9dbbd', '#ffa5ab', '#da627d', '#a53860', '#450920'],
  },
  {
    id: 'sage-sand',
    name: 'Sage & Sand',
    category: 'lifestyle',
    colors: ['#ccd5ae', '#e9edc9', '#fefae0', '#faedcd', '#d4a373'],
  },
  {
    id: 'rosewater',
    name: 'Rosewater',
    category: 'lifestyle',
    colors: ['#d8e2dc', '#ffe5d9', '#ffcad4', '#f4acb7', '#9d8189'],
  },
  {
    id: 'fireline',
    name: 'Fireline',
    category: 'marketing',
    colors: [
      '#03071e',
      '#370617',
      '#6a040f',
      '#9d0208',
      '#d00000',
      '#dc2f02',
      '#e85d04',
      '#f48c06',
      '#faa307',
      '#ffba08',
    ],
  },
  {
    id: 'tidal-blue',
    name: 'Tidal Blue',
    category: 'corporate',
    colors: [
      '#03045e',
      '#023e8a',
      '#0077b6',
      '#0096c7',
      '#00b4d8',
      '#48cae4',
      '#90e0ef',
      '#ade8f4',
      '#caf0f8',
    ],
  },
  {
    id: 'fieldstone',
    name: 'Fieldstone',
    category: 'lifestyle',
    colors: [
      '#42847d',
      '#30615b',
      '#d9d9d9',
      '#8a8a74',
      '#b58e5b',
      '#587b72',
      '#799272',
      '#58503d',
    ],
  },
  {
    id: 'primary-signal',
    name: 'Primary Signal',
    category: 'creative',
    colors: [
      '#0a6cff',
      '#a5dffe',
      '#002060',
      '#00b050',
      '#ffc71f',
      '#eb0015',
      '#f4f2e7',
      '#f2f2f2',
      '#000000',
      '#ffffff',
    ],
  },
  {
    id: 'red-velvet',
    name: 'Red Velvet',
    category: 'marketing',
    colors: ['#4f000b', '#720026', '#ce4257', '#ff7f51', '#ff9b54'],
  },
  {
    id: 'harbor-flame',
    name: 'Harbor & Flame',
    category: 'corporate',
    colors: ['#001524', '#15616d', '#ffecd1', '#ff7d00'],
  },
  {
    id: 'signal-red',
    name: 'Signal Red',
    category: 'corporate',
    colors: ['#2b2d42', '#8d99ae', '#edf2f4', '#ef233c', '#d80032'],
  },
  {
    id: 'woodland-clay',
    name: 'Woodland Clay',
    category: 'lifestyle',
    colors: ['#859772', '#517b55', '#d18a5b', '#ad5a34', '#cc837b', '#5f1407'],
  },
  {
    id: 'garden-earth',
    name: 'Garden Earth',
    category: 'lifestyle',
    colors: ['#519432', '#6b7f34', '#c1cda1', '#eaddc4', '#4e463a'],
  },
]

function luminance(color: string) {
  const channel = (value: number) => {
    const normalized = value / 255
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4
  }
  const [red, green, blue] = [1, 3, 5].map((start) =>
    channel(parseInt(color.slice(start, start + 2), 16)),
  )
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!
}

function createPreset({
  id,
  name,
  category,
  colors,
}: PalettePreset): PresentationStyle {
  const sorted = [...colors].sort((a, b) => luminance(a) - luminance(b))
  const background = sorted.at(-1)!
  const dark = sorted[0]!
  // Some supplied palettes are all pale or all saturated. Add a neutral ink
  // role when their darkest swatch cannot carry small text on the light base.
  const text = contrastRatio(dark, background) >= 4.5 ? dark : '#202124'
  const accent = colors.find((color) => color !== background && color !== dark) ?? dark
  const accentSecondary = colors[Math.floor(colors.length / 2)]!
  const mutedText =
    sorted.find((color) => contrastRatio(color, background) >= 3) ?? text
  const link = sorted.find((color) => contrastRatio(color, background) >= 4.5) ?? text

  return {
    id,
    name,
    category,
    colors: {
      background,
      surface: sorted.at(-2) ?? background,
      text,
      mutedText,
      accent,
      accentSecondary,
      border: sorted.at(-3) ?? dark,
      link,
      bullet: contrastRatio(accent, background) >= 3 ? accent : text,
      chart: [...colors],
    },
    typography: {
      heading:
        category === 'lifestyle' || category === 'creative'
          ? 'Georgia, serif'
          : 'Instrument Sans, sans-serif',
      body: 'Instrument Sans, sans-serif',
    },
  }
}

/** Built-ins are immutable source data. Applying one stores a deep copy. */
export const STYLE_PRESETS: readonly PresentationStyle[] = palettes.map(createPreset)

export const STYLE_CATEGORIES = [
  { id: 'corporate', label: 'Corporate' },
  { id: 'lifestyle', label: 'Lifestyle' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'creative', label: 'Creative' },
] as const
