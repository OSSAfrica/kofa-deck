import { useEffect, useMemo, useState } from 'react'
import { cssFont, type ResponsiveLayoutOptions } from '@kofa/engine'

/**
 * Canvas text measurement for responsive layout, so reflowed text and tables
 * get their real height. Returns no measurer until the browser's fonts are
 * ready, and a new one whenever more fonts load, so layouts measured with a
 * fallback font are measured again (ADR 0010).
 */
export function useResponsiveMeasurement(): Pick<
  ResponsiveLayoutOptions,
  'measureText' | 'fontMetrics'
> {
  const [fontEpoch, setFontEpoch] = useState(-1)

  useEffect(() => {
    let active = true
    const bump = () => {
      if (active) setFontEpoch((epoch) => epoch + 1)
    }
    void document.fonts.ready.then(bump)
    document.fonts.addEventListener('loadingdone', bump)
    return () => {
      active = false
      document.fonts.removeEventListener('loadingdone', bump)
    }
  }, [])

  return useMemo(() => {
    if (fontEpoch < 0) return {}
    const context = document.createElement('canvas').getContext('2d')
    if (!context) return {}
    return {
      measureText: (text, style) => {
        context.font = cssFont(style)
        return context.measureText(text).width
      },
      fontMetrics: (style) => {
        context.font = cssFont(style)
        const measured = context.measureText('Hg')
        const ascent = Number.isFinite(measured.fontBoundingBoxAscent)
          ? measured.fontBoundingBoxAscent
          : measured.actualBoundingBoxAscent
        const descent = Number.isFinite(measured.fontBoundingBoxDescent)
          ? measured.fontBoundingBoxDescent
          : measured.actualBoundingBoxDescent
        return Number.isFinite(ascent) &&
          Number.isFinite(descent) &&
          ascent + descent > 0
          ? { ascent, descent }
          : { ascent: style.fontSize * 0.8, descent: style.fontSize * 0.2 }
      },
    }
  }, [fontEpoch])
}
