import type {
  ResponsiveLayout,
  ResponsiveLayoutItem,
  ResponsiveSizing,
  ResponsiveViewport,
  SceneNode,
} from '@kofa/engine'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  Field,
  InlineField,
  PanelSection,
  SegmentedHighlight,
} from './panels/panel-parts'
import { panelStyles } from './panels/panel-styles'

type LayoutMode = 'vertical' | 'horizontal' | 'grid'

const VIEWPORTS = [
  { width: 360, label: 'Mobile', viewport: 'mobile' },
  { width: 768, label: 'Tablet', viewport: 'tablet' },
  { width: 1024, label: 'Desktop', viewport: 'desktop' },
] as const

const SIZING_OPTIONS: {
  value: ResponsiveSizing | undefined
  label: string
  hint: string
}[] = [
  {
    value: undefined,
    label: 'Auto',
    hint: 'Text, tables and charts fill the width. Shapes shrink to fit beside them; other elements keep their size.',
  },
  {
    value: 'fill',
    label: 'Fill width',
    hint: 'Takes the full width of the screen.',
  },
  {
    value: 'keep',
    label: 'Keep size',
    hint: 'Keeps its size and proportions, shrinking only if the screen is narrower.',
  },
]

export function ResponsiveVisibilityControls({
  node,
  onChange,
  responsiveEnabled,
}: {
  node: SceneNode
  onChange: (node: SceneNode) => void
  responsiveEnabled: boolean
}) {
  const hiddenAt = node.layoutItem?.hiddenAt ?? []
  const sizing = node.layoutItem?.sizing
  const update = (changes: Partial<ResponsiveLayoutItem>) => {
    const merged: ResponsiveLayoutItem = { ...node.layoutItem, ...changes }
    const settings = Object.fromEntries(
      Object.entries(merged).filter(
        ([, value]) =>
          value !== undefined && !(Array.isArray(value) && value.length === 0),
      ),
    ) as ResponsiveLayoutItem
    onChange({
      ...node,
      layoutItem: Object.keys(settings).length > 0 ? settings : undefined,
    })
  }
  const setVisible = (viewport: ResponsiveViewport, visible: boolean) =>
    update({
      hiddenAt: visible
        ? hiddenAt.filter((item) => item !== viewport)
        : [...new Set([...hiddenAt, viewport])],
    })

  return (
    <PanelSection title="Smaller screens">
      <p className={panelStyles.helper}>
        {responsiveEnabled
          ? 'Choose how this element fits phones and tablets, and where it appears.'
          : 'Changing these turns on Auto layout so the slide can adapt to smaller screens.'}
      </p>
      <Field label="Size">
        <div
          role="radiogroup"
          aria-label="Size on smaller screens"
          className="relative isolate flex rounded-md border border-border p-0.5"
        >
          <SegmentedHighlight
            activeIndex={SIZING_OPTIONS.findIndex(({ value }) => value === sizing)}
            count={SIZING_OPTIONS.length}
          />
          {SIZING_OPTIONS.map(({ value, label, hint }) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={sizing === value}
              title={hint}
              onClick={() => update({ sizing: value })}
              className={`relative z-10 flex-1 rounded px-1.5 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${sizing === value ? 'text-background' : 'text-foreground-muted hover:text-foreground'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </Field>
      <p className={panelStyles.helper}>
        {SIZING_OPTIONS.find(({ value }) => value === sizing)!.hint}
      </p>
      {VIEWPORTS.map(({ label, viewport }) => (
        <InlineField key={viewport} label={label}>
          <Switch
            aria-label={`Show on ${label.toLowerCase()}`}
            checked={!hiddenAt.includes(viewport)}
            onCheckedChange={(visible) => setVisible(viewport, visible)}
          />
        </InlineField>
      ))}
    </PanelSection>
  )
}

const layoutForMode = (mode: LayoutMode, gap = 24, padding = 24): ResponsiveLayout => {
  if (mode === 'horizontal') {
    return {
      type: 'stack',
      direction: 'horizontal',
      gap,
      padding,
      breakpoints: [
        { minWidth: 0, direction: 'vertical' },
        { minWidth: 640, direction: 'horizontal' },
      ],
    }
  }
  if (mode === 'grid') {
    return {
      type: 'grid',
      columns: 3,
      gap,
      padding,
      breakpoints: [
        { minWidth: 0, columns: 1 },
        { minWidth: 640, columns: 2 },
        { minWidth: 960, columns: 3 },
      ],
    }
  }
  return { type: 'stack', direction: 'vertical', gap, padding }
}

function getLayoutMode(layout: ResponsiveLayout): LayoutMode {
  if (layout.type === 'grid') return 'grid'
  return layout.direction === 'horizontal' ? 'horizontal' : 'vertical'
}

export function ResponsiveLayoutControls({
  layout,
  previewWidth,
  onAutoLayout,
  autoLayoutAvailable,
  onChange,
  onPreviewChange,
}: {
  layout?: ResponsiveLayout
  previewWidth: number | null
  onAutoLayout: () => void
  autoLayoutAvailable: boolean
  onChange: (layout?: ResponsiveLayout) => void
  onPreviewChange: (width: number | null) => void
}) {
  if (!layout) {
    return (
      <PanelSection title="Responsive layout">
        <p className={panelStyles.helper}>
          Arrange the slide for smaller screens while keeping its current desktop
          composition.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          onClick={onAutoLayout}
          disabled={!autoLayoutAvailable}
        >
          Auto layout this slide
        </Button>
        <p className={panelStyles.helper}>
          Kofa follows the visual order, scales text for narrower screens, and keeps the
          original arrangement on desktop.
        </p>
      </PanelSection>
    )
  }

  const mode = getLayoutMode(layout)
  const setMode = (nextMode: LayoutMode) => {
    const next = layoutForMode(nextMode, layout.gap, layout.padding ?? 0)
    const authoredBreakpoint = layout.breakpoints?.find(
      (breakpoint) => breakpoint.mode === 'authored',
    )
    const breakpoints = new Map(
      (next.breakpoints ?? []).map((breakpoint) => [breakpoint.minWidth, breakpoint]),
    )
    if (authoredBreakpoint) {
      breakpoints.set(authoredBreakpoint.minWidth, {
        ...breakpoints.get(authoredBreakpoint.minWidth),
        ...authoredBreakpoint,
      })
    }
    onChange({
      ...next,
      ...(layout.order ? { order: layout.order } : {}),
      ...(layout.autoHeight ? { autoHeight: true } : {}),
      ...(layout.autoTextScale ? { autoTextScale: true } : {}),
      ...(layout.referenceWidth ? { referenceWidth: layout.referenceWidth } : {}),
      ...(layout.nestedLayouts ? { nestedLayouts: layout.nestedLayouts } : {}),
      ...(authoredBreakpoint
        ? {
            breakpoints: [...breakpoints.values()].sort(
              (a, b) => a.minWidth - b.minWidth,
            ),
          }
        : {}),
    })
  }
  const setSpacing = (key: 'gap' | 'padding', value: number) =>
    onChange({ ...layout, [key]: value })

  return (
    <>
      <PanelSection title="Responsive layout">
        <p className={panelStyles.helper}>
          Preview and adjust the smaller-screen arrangement. Desktop keeps the original
          composition.
        </p>
        <Field label="Arrangement">
          <div
            role="radiogroup"
            aria-label="Responsive layout type"
            className="relative isolate flex rounded-md border border-border p-0.5"
          >
            <SegmentedHighlight
              activeIndex={mode === 'horizontal' ? 1 : mode === 'grid' ? 2 : 0}
              count={3}
            />
            {(
              [
                ['vertical', 'Stack'],
                ['horizontal', 'Row'],
                ['grid', 'Grid'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                onClick={() => setMode(value)}
                className={`relative z-10 flex-1 rounded px-2 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${mode === value ? 'text-background' : 'text-foreground-muted hover:text-foreground'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Gap">
            <Input
              aria-label="Layout gap"
              className="h-8 text-xs tabular-nums"
              type="number"
              min={0}
              max={160}
              value={layout.gap}
              onChange={(event) =>
                setSpacing(
                  'gap',
                  Math.max(0, Math.min(160, Number(event.target.value) || 0)),
                )
              }
            />
          </Field>
          <Field label="Padding">
            <Input
              aria-label="Layout padding"
              className="h-8 text-xs tabular-nums"
              type="number"
              min={0}
              max={240}
              value={layout.padding ?? 0}
              onChange={(event) =>
                setSpacing(
                  'padding',
                  Math.max(0, Math.min(240, Number(event.target.value) || 0)),
                )
              }
            />
          </Field>
        </div>
      </PanelSection>

      <PanelSection title="Preview">
        <Field label="Viewport width">
          <div
            role="group"
            aria-label="Responsive preview width"
            className="relative isolate flex items-center rounded-md border border-border p-0.5"
          >
            <SegmentedHighlight
              activeIndex={VIEWPORTS.findIndex(({ width }) => width === previewWidth)}
              count={VIEWPORTS.length}
            />
            {VIEWPORTS.map(({ width, label }) => (
              <button
                key={width}
                type="button"
                aria-pressed={previewWidth === width}
                onClick={() => onPreviewChange(previewWidth === width ? null : width)}
                className={`relative z-10 flex h-8 min-w-0 flex-1 items-center justify-center rounded px-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${previewWidth === width ? 'text-background' : 'text-foreground-muted hover:text-foreground'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>
        {previewWidth !== null ? (
          <p className={panelStyles.helper} aria-live="polite">
            Read-only preview at {previewWidth}px. The original slide remains unchanged.
          </p>
        ) : null}
      </PanelSection>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3 w-full"
        onClick={onAutoLayout}
        disabled={!autoLayoutAvailable}
      >
        Reset to auto layout
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mt-3 w-full text-xs text-foreground-muted"
        onClick={() => {
          onPreviewChange(null)
          onChange(undefined)
        }}
      >
        Remove responsive layout
      </Button>
    </>
  )
}
