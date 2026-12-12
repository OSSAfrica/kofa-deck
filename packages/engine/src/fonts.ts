import type { PresentationDocument, SceneNode, TextNode } from './index.ts'
import { walkNodes } from './scene-graph.ts'
import {
  cssFont,
  normalizeRuns,
  resolveTextStyle,
  type FontStyle,
  type TextRun,
} from './rich-text.ts'

/**
 * Curated fonts for the editor's picker. Pure data: loading is the host's job.
 *
 * Every entry is a system font stack, so nothing is downloaded and decks
 * render offline. The stacks follow the approach of Modern Font Stacks
 * (https://modernfontstacks.com, MIT): each lists close equivalents across
 * macOS, Windows, Linux and Android, ending in a generic family. Bundling
 * open-licence web fonts is a separate decision; entries with
 * `source: 'bundled'` would carry a licence and need `@font-face` loading.
 */

export type FontCategory = 'serif' | 'sans-serif' | 'monospace' | 'display'

export type FontDefinition = {
  id: string
  label: string
  /** CSS font-family value stored in documents. */
  stack: string
  category: FontCategory
  weights: number[]
  italic: boolean
  source: 'system' | 'bundled'
  /** SPDX identifier, for bundled fonts. */
  license?: string
  /** Short note for the picker, for example what the stack is good for. */
  note?: string
}

export const fontRegistry: readonly FontDefinition[] = [
  {
    id: 'georgia',
    label: 'Georgia',
    stack: 'Georgia, serif',
    category: 'serif',
    weights: [400, 700],
    italic: true,
    source: 'system',
    note: 'Kofa editorial default',
  },
  {
    id: 'transitional',
    label: 'Transitional serif',
    stack: "Charter, 'Bitstream Charter', 'Sitka Text', Cambria, serif",
    category: 'serif',
    weights: [400, 700],
    italic: true,
    source: 'system',
    note: 'Sturdy body text',
  },
  {
    id: 'old-style',
    label: 'Old style serif',
    stack: "'Iowan Old Style', 'Palatino Linotype', 'URW Palladio L', P052, serif",
    category: 'serif',
    weights: [400, 700],
    italic: true,
    source: 'system',
    note: 'Warm, bookish',
  },
  {
    id: 'didone',
    label: 'Didone',
    stack:
      "Didot, 'Bodoni MT', 'Noto Serif Display', 'URW Palladio L', P052, Sylfaen, serif",
    category: 'display',
    weights: [400, 700],
    italic: true,
    source: 'system',
    note: 'High-contrast headlines',
  },
  {
    id: 'system-ui',
    label: 'System sans',
    stack:
      "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    category: 'sans-serif',
    weights: [300, 400, 500, 600, 700, 800],
    italic: true,
    source: 'system',
    note: 'Native interface text',
  },
  {
    id: 'humanist',
    label: 'Humanist sans',
    stack:
      "Seravek, 'Gill Sans Nova', Ubuntu, Calibri, 'DejaVu Sans', source-sans-pro, sans-serif",
    category: 'sans-serif',
    weights: [400, 700],
    italic: true,
    source: 'system',
    note: 'Friendly, readable',
  },
  {
    id: 'geometric',
    label: 'Geometric sans',
    stack: "Avenir, Montserrat, Corbel, 'URW Gothic', source-sans-pro, sans-serif",
    category: 'sans-serif',
    weights: [400, 700],
    italic: true,
    source: 'system',
    note: 'Clean, modern',
  },
  {
    id: 'industrial',
    label: 'Industrial',
    stack:
      "Bahnschrift, 'DIN Alternate', 'Franklin Gothic Medium', 'Nimbus Sans Narrow', sans-serif-condensed, sans-serif",
    category: 'display',
    weights: [400, 700],
    italic: false,
    source: 'system',
    note: 'Labels and data',
  },
  {
    id: 'monospace',
    label: 'Monospace',
    stack: 'monospace',
    category: 'monospace',
    weights: [400, 700],
    italic: true,
    source: 'system',
    note: 'Generic fixed width',
  },
  {
    id: 'monospace-code',
    label: 'Code',
    stack:
      "ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, Consolas, 'DejaVu Sans Mono', monospace",
    category: 'monospace',
    weights: [400, 700],
    italic: true,
    source: 'system',
    note: 'Code and figures',
  },
]

const normalizeStack = (stack: string) =>
  stack
    .split(',')
    .map((family) =>
      family
        .trim()
        .replace(/^['"]|['"]$/g, '')
        .toLowerCase(),
    )
    .filter(Boolean)
    .join(',')

/** The registry entry for a stored font-family value, ignoring quotes, spacing and case. */
export function findFont(stack: string): FontDefinition | undefined {
  const key = normalizeStack(stack)
  return fontRegistry.find((font) => normalizeStack(font.stack) === key)
}

/** The first family of a stack, unquoted, for labels when a stack is not in the registry. */
export function primaryFamily(stack: string): string {
  return (
    stack
      .split(',')[0]
      ?.trim()
      .replace(/^['"]|['"]$/g, '') ?? stack
  )
}

/** The registry weight closest to `weight`, so a picker never offers a faux bold. */
export function nearestWeight(font: FontDefinition, weight: number): number {
  return font.weights.reduce((best, candidate) =>
    Math.abs(candidate - weight) < Math.abs(best - weight) ? candidate : best,
  )
}

export type FontUsage = { fontFamily: string; fontWeight: number; fontStyle: FontStyle }

function runsOf(node: TextNode): readonly TextRun[] {
  return (node as TextNode & { runs?: readonly TextRun[] }).runs ?? []
}

/** Text nodes at any depth, including inside groups. */
function textNodes(nodes: readonly SceneNode[]): TextNode[] {
  return [...walkNodes(nodes)]
    .map((entry) => entry.node)
    .filter((node): node is TextNode => node.type === 'text')
}

/**
 * Every family, weight and style combination a document draws, sorted and
 * de-duplicated. A host can load these before measuring text, and export can
 * list or embed them.
 */
export function fontsUsedIn(
  document: Pick<PresentationDocument, 'slides'>,
): FontUsage[] {
  const seen = new Map<string, FontUsage>()
  for (const slide of document.slides) {
    for (const node of textNodes(slide.root)) {
      const styles = [
        resolveTextStyle(node.typography, node.fill),
        ...normalizeRuns(node.text, runsOf(node)).map((run) =>
          resolveTextStyle(node.typography, node.fill, run.style),
        ),
      ]
      for (const style of styles) {
        const usage = {
          fontFamily: style.fontFamily,
          fontWeight: style.fontWeight,
          fontStyle: style.fontStyle,
        }
        seen.set(cssFont({ ...usage, fontSize: 16 }), usage)
      }
    }
  }
  return [...seen.values()].sort(
    (a, b) =>
      a.fontFamily.localeCompare(b.fontFamily) ||
      Number(a.fontStyle === 'italic') - Number(b.fontStyle === 'italic') ||
      a.fontWeight - b.fontWeight,
  )
}
