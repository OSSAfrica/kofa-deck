import type {
  Fill,
  PresentationDocument,
  PresentationStyle,
  SceneNode,
} from '@kofa/engine'

/** Apply a presentation style to every slide while keeping content and layout. */
export function applyPresentationStyle(
  document: PresentationDocument,
  style: PresentationStyle,
): PresentationDocument {
  const colorIndex = { value: 0 }
  const colors = style.colors.chart
  const nextColor = () => colors[colorIndex.value++ % colors.length]!
  const mapFill = (fill: Fill): Fill =>
    typeof fill === 'string'
      ? fill === 'transparent'
        ? fill
        : nextColor()
      : {
          ...fill,
          stops: fill.stops.map((stop, index) => ({
            ...stop,
            color: colors[index % colors.length]!,
          })),
        }

  const applyNode = (node: SceneNode): SceneNode => {
    switch (node.type) {
      case 'group':
        return { ...node, children: node.children.map(applyNode) }
      case 'text': {
        const family =
          node.typography.fontSize >= 38
            ? style.typography.heading
            : style.typography.body
        return {
          ...node,
          fill: style.colors.text,
          typography: { ...node.typography, fontFamily: family },
          ...(node.runs
            ? {
                runs: node.runs.map((run) => ({
                  ...run,
                  style: {
                    ...run.style,
                    fontFamily: family,
                    fill: run.style.underline ? style.colors.link : style.colors.text,
                  },
                })),
              }
            : {}),
        }
      }
      case 'shape': {
        const line = node.geometry === 'line'
        const stroke = node.style?.stroke
        return {
          ...node,
          fill: line ? node.fill : mapFill(node.fill),
          ...(line || stroke
            ? {
                style: {
                  ...node.style,
                  stroke: {
                    ...(stroke ?? {}),
                    color: line ? style.colors.accent : style.colors.border,
                    width: stroke?.width ?? 3,
                    style: stroke?.style ?? 'solid',
                  },
                },
              }
            : node.style
              ? { style: node.style }
              : {}),
        }
      }
      case 'sticky':
        return {
          ...node,
          fill: style.colors.surface,
          textColor: style.colors.text,
          typography: { ...node.typography, fontFamily: style.typography.body },
          ...(node.runs
            ? {
                runs: node.runs.map((run) => ({
                  ...run,
                  style: {
                    ...run.style,
                    fontFamily: style.typography.body,
                    fill: run.style.underline ? style.colors.link : style.colors.text,
                  },
                })),
              }
            : {}),
        }
      case 'chart':
        return {
          ...node,
          // The persistence schema requires one category color per category.
          categoryColors: node.categories.map(
            (_, index) => colors[index % colors.length]!,
          ),
          series: node.series.map((series, index) => ({
            ...series,
            color: colors[index % colors.length]!,
          })),
        }
      case 'table':
        return {
          ...node,
          fill: style.colors.surface,
          bandFill: style.colors.background,
          textStyle: {
            ...node.textStyle,
            fontFamily: style.typography.body,
            color: style.colors.text,
          },
          borders: { ...node.borders, color: style.colors.border },
        }
      case 'image':
        return {
          ...node,
          ...(node.icon
            ? {
                appearance: {
                  ...node.appearance,
                  fillColor: style.colors.accent,
                  ...(node.appearance?.border
                    ? {
                        border: {
                          ...node.appearance.border,
                          color: style.colors.border,
                        },
                      }
                    : {}),
                },
              }
            : node.appearance?.border
              ? {
                  appearance: {
                    ...node.appearance,
                    border: { ...node.appearance.border, color: style.colors.border },
                  },
                }
              : {}),
          ...(node.illustration
            ? {
                illustration: {
                  ...node.illustration,
                  clothingColor: style.colors.accent,
                },
              }
            : {}),
        }
      default:
        return node
    }
  }

  return {
    ...document,
    style,
    slides: document.slides.map((slide) => ({
      ...slide,
      background: style.colors.background,
      root: slide.root.map(applyNode),
    })),
  }
}

/** Keep the palette, but shift its accents and chart colors through the deck. */
export function rotatePresentationStyle(
  style: PresentationStyle,
  id: string,
): PresentationStyle {
  const chart = style.colors.chart
  return {
    ...structuredClone(style),
    id,
    colors: {
      ...style.colors,
      accent: style.colors.accentSecondary,
      accentSecondary: style.colors.accent,
      chart: [...chart.slice(1), chart[0]!],
    },
  }
}
