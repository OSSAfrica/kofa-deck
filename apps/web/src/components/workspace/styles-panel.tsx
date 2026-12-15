'use client'

import { Check, Shapes3 } from 'reicon-react'
import { useEffect, useState, type ReactNode } from 'react'
import {
  colorShades,
  contrastRatio,
  copyPresentationStyle,
  DEFAULT_PRESENTATION_STYLE,
  type PresentationStyle,
} from '@kofa/engine'
import { Button } from '@/components/ui/button'
import { STYLE_CATEGORIES, STYLE_PRESETS } from '@/lib/styles/presets'

export function StylesPanel({
  currentStyle,
  revertTarget,
  onApply,
  onRotate,
  onRevert,
}: {
  currentStyle: PresentationStyle
  revertTarget: PresentationStyle | null
  onApply: (style: PresentationStyle) => void
  onRotate: () => void
  onRevert: (style: PresentationStyle) => void
}) {
  const [category, setCategory] = useState<string>('all')
  const [showIntro, setShowIntro] = useState(true)
  const [previousStyle, setPreviousStyle] = useState<PresentationStyle | null>(
    revertTarget,
  )
  const selected = STYLE_PRESETS.find(
    (preset) => preset.id === currentStyle.sourcePresetId,
  )
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    selected?.id ?? null,
  )
  useEffect(() => {
    try {
      if (window.localStorage.getItem('kofa/styles-intro-dismissed') === 'true') {
        setShowIntro(false)
      }
    } catch {
      // The style picker remains available when local storage is disabled.
    }
  }, [])
  useEffect(() => setPreviousStyle(revertTarget), [revertTarget])
  const chosen = STYLE_PRESETS.find((preset) => preset.id === selectedPresetId)
  const presets = STYLE_PRESETS.filter(
    (preset) => category === 'all' || preset.category === category,
  )
  const style = chosen ?? currentStyle
  const ratio = contrastRatio(style.colors.text, style.colors.background)
  const isApplied = Boolean(chosen && currentStyle.sourcePresetId === chosen.id)

  const apply = (preset: PresentationStyle) => {
    setPreviousStyle(currentStyle)
    onApply(copyPresentationStyle(preset, crypto.randomUUID()))
  }

  const dismissIntro = () => {
    setShowIntro(false)
    try {
      window.localStorage.setItem('kofa/styles-intro-dismissed', 'true')
    } catch {
      // Dismissing still works for this session when local storage is disabled.
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="space-y-5 p-4">
          {showIntro ? (
            <section className="space-y-3" aria-labelledby="current-style-heading">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground-muted">
                    Current style
                  </p>
                  <h3
                    id="current-style-heading"
                    className="truncate text-sm font-semibold"
                  >
                    {currentStyle.name}
                  </h3>
                </div>
                <Shapes3
                  size={17}
                  weight="Outline"
                  className="shrink-0 text-foreground-muted"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 shrink-0 px-2 text-[10px]"
                  aria-label="Dismiss style introduction"
                  onClick={dismissIntro}
                >
                  Dismiss
                </Button>
              </div>
              <PalettePreview style={currentStyle} />
              <p className="text-xs leading-relaxed text-foreground-muted">
                Choosing a style updates colors and typography across every slide. Undo
                or Revert to return to the previous look.
              </p>
            </section>
          ) : null}

          <section className="space-y-3" aria-labelledby="style-presets-heading">
            <div className="flex items-center justify-between">
              <h3 id="style-presets-heading" className="text-xs font-semibold">
                Browse styles
              </h3>
              <span className="text-[10px] text-foreground-muted">
                {STYLE_PRESETS.length} presets
              </span>
            </div>
            <div
              className="flex flex-wrap gap-1.5"
              aria-label="Filter styles by category"
            >
              <CategoryButton
                active={category === 'all'}
                onClick={() => setCategory('all')}
              >
                All
              </CategoryButton>
              {STYLE_CATEGORIES.map((item) => (
                <CategoryButton
                  key={item.id}
                  active={category === item.id}
                  onClick={() => setCategory(item.id)}
                >
                  {item.label}
                </CategoryButton>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selectedPresetId === preset.id}
                  onClick={() => {
                    setSelectedPresetId(preset.id)
                    apply(preset)
                  }}
                  className="group min-w-0 rounded-lg border border-border bg-surface p-2 text-left transition-colors hover:border-foreground-muted/50 aria-pressed:border-accent aria-pressed:bg-accent/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div
                    className="relative mb-2 flex h-14 items-end gap-1 overflow-hidden rounded-md border border-black/5 p-1.5"
                    style={{ background: preset.colors.background }}
                  >
                    <span
                      className="mb-1 h-1.5 w-1/2 rounded-full"
                      style={{ background: preset.colors.text }}
                    />
                    <span
                      className="mb-1 h-1.5 w-1/4 rounded-full"
                      style={{ background: preset.colors.accent }}
                    />
                    <span
                      className="mb-1 h-1.5 w-1/5 rounded-full"
                      style={{ background: preset.colors.accentSecondary }}
                    />
                    {selectedPresetId === preset.id ? (
                      <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-accent text-white">
                        <Check size={12} weight="Filled" />
                      </span>
                    ) : null}
                  </div>
                  <span className="block truncate text-[11px] font-medium">
                    {preset.name}
                  </span>
                  <span
                    className="mt-1 flex gap-1"
                    aria-label={`${preset.name} colors`}
                  >
                    {preset.colors.chart.slice(0, 5).map((color) => (
                      <span
                        key={color}
                        className="size-2.5 rounded-full"
                        style={{ background: color }}
                      />
                    ))}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section
            className="space-y-3 rounded-lg border border-border bg-surface-muted/40 p-3"
            aria-label="Selected palette guidance"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">Color guidance</span>
              <span
                className={`text-[10px] font-medium ${ratio >= 4.5 ? 'text-foreground-muted' : 'text-amber-700'}`}
              >
                {ratio.toFixed(1)}:1 {ratio >= 4.5 ? 'text contrast' : 'check contrast'}
              </span>
            </div>
            <div className="space-y-1.5">
              <span className="text-[10px] text-foreground-muted">Accent shades</span>
              <div className="flex gap-1.5">
                {colorShades(style.colors.accent).map((color) => (
                  <span
                    key={color}
                    className="size-5 rounded-full border border-black/10"
                    style={{ background: color }}
                    title={color}
                  />
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <span className="text-[10px] text-foreground-muted">
                Supporting colors
              </span>
              <div className="flex gap-1.5">
                {[style.colors.accentSecondary, ...style.colors.chart.slice(2, 5)].map(
                  (color, index) => (
                    <span
                      key={`${color}-${index}`}
                      className="size-5 rounded-full border border-black/10"
                      style={{ background: color }}
                      title={color}
                    />
                  ),
                )}
              </div>
            </div>
          </section>
        </div>

        <div className="sticky bottom-0 z-10 border-t border-border bg-surface/95 p-4 backdrop-blur">
          <div className="flex gap-2">
            <Button
              type="button"
              className="min-w-0 flex-1 px-2"
              disabled={!chosen}
              onClick={() => {
                if (!chosen) return
                if (isApplied) {
                  onRevert(previousStyle ?? DEFAULT_PRESENTATION_STYLE)
                  return
                }
                apply(chosen)
              }}
            >
              {!chosen ? 'Choose a style' : isApplied ? 'Revert style' : 'Apply style'}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="shrink-0 px-2"
              aria-label="Rotate style colors across the deck"
              onClick={() => {
                setPreviousStyle(currentStyle)
                onRotate()
              }}
            >
              Rotate colors
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function PalettePreview({ style }: { style: PresentationStyle }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div
        className="flex h-14 items-end gap-1.5 px-3 pb-2"
        style={{ background: style.colors.background }}
      >
        {style.colors.chart.slice(0, 5).map((color, index) => (
          <span
            key={`${color}-${index}`}
            className="w-full rounded-sm"
            style={{ height: `${18 + (index % 3) * 7}px`, background: color }}
          />
        ))}
      </div>
      <div
        className="flex items-center justify-between border-t border-border px-3 py-2"
        style={{ background: style.colors.surface }}
      >
        <div className="min-w-0">
          <p
            className="truncate text-[11px] font-semibold"
            style={{ color: style.colors.text, fontFamily: style.typography.heading }}
          >
            Aa Title
          </p>
          <p
            className="truncate text-[10px]"
            style={{ color: style.colors.mutedText, fontFamily: style.typography.body }}
          >
            Body text preview
          </p>
        </div>
        <span
          className="size-5 shrink-0 rounded-full"
          style={{ background: style.colors.accent }}
        />
      </div>
    </div>
  )
}

function CategoryButton({
  active,
  children,
  onClick,
}: {
  active: boolean
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="rounded-full border border-border px-2 py-1 text-[10px] text-foreground-muted transition-colors hover:text-foreground aria-pressed:border-accent/30 aria-pressed:bg-accent/10 aria-pressed:text-foreground"
    >
      {children}
    </button>
  )
}
