import type {
  ResponsiveCustomViewport,
  ResponsiveIssue,
  ResponsiveScreenFrame,
  ResponsiveLayout,
  ResponsiveLayoutItem,
  ResponsiveSizing,
  ResponsiveViewport,
  SceneNode,
} from '@kofa/engine'
import { Menu } from 'reicon-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  Field,
  HelpTip,
  InlineField,
  PanelSection,
  SegmentedHighlight,
} from './panels/panel-parts'
import { panelStyles } from './panels/panel-styles'
import { LayerOrderItem, LayerOrderRoot } from './layer-order-behavior'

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
    <PanelSection
      title="Smaller screens"
      help={
        <>
          <p>Choose how this element fits phones and tablets, and where it appears.</p>
          {responsiveEnabled ? null : (
            <p>Changing these turns on Auto layout so the slide can adapt.</p>
          )}
        </>
      }
    >
      <Field
        label="Size"
        help={SIZING_OPTIONS.map(({ label, hint }) => (
          <p key={label}>
            <span className="font-medium text-foreground">{label}:</span> {hint}
          </p>
        ))}
      >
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

const NO_LOCKED_IDS: string[] = []

function rowLabel(node: SceneNode) {
  if (node.type === 'text') {
    const text = node.text.replace(/\s+/g, ' ').trim()
    if (text) return text
  }
  return node.name
}

function ResponsiveOrderList({
  nodes,
  order,
  onReorder,
  onSelectNode,
}: {
  nodes: readonly SceneNode[]
  order: string[]
  onReorder: (order: string[]) => void
  onSelectNode: (nodeId: string) => void
}) {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const labels = Object.fromEntries(nodes.map((node) => [node.id, rowLabel(node)]))
  return (
    <Field
      label="Order on smaller screens"
      className="grid-cols-[minmax(0,1fr)]"
      help={
        <>
          <p>
            Drag a row to change the order elements appear in on phones and tablets.
          </p>
          <p>
            With the keyboard, focus a row, press Space, move it with the arrow keys and
            press Space again.
          </p>
        </>
      }
    >
      <LayerOrderRoot
        value={order}
        labels={labels}
        lockedIds={NO_LOCKED_IDS}
        onValueChange={onReorder}
        aria-describedby="responsive-order-help"
        className="space-y-1"
      >
        {({ order: ids }: { order: string[] }) =>
          ids.map((id, index) => {
            const node = byId.get(id)
            if (!node) return null
            const hidden = node.layoutItem?.hiddenAt?.includes('mobile')
            return (
              <LayerOrderItem
                key={id}
                value={id}
                tabIndex={0}
                aria-label={`${index + 1}. ${labels[id]}`}
                className="group flex min-w-0 cursor-grab items-center gap-1.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing data-dragging:opacity-40 data-moving:ring-1 data-moving:ring-ring"
              >
                <Menu
                  size={12}
                  aria-hidden
                  className="shrink-0 text-foreground-faint"
                />
                <span className="w-4 shrink-0 text-right text-[10px] tabular-nums text-foreground-muted">
                  {index + 1}
                </span>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => onSelectNode(id)}
                  className="flex h-7 min-w-0 flex-1 items-center gap-2 rounded border border-border px-2 text-left text-[11px] text-foreground-muted transition-colors hover:border-foreground-faint hover:text-foreground"
                >
                  <span
                    className={`truncate ${hidden ? 'line-through opacity-60' : ''}`}
                  >
                    {labels[id]}
                  </span>
                  {hidden ? (
                    <span className="ml-auto shrink-0 text-[10px] text-foreground-faint">
                      Hidden on mobile
                    </span>
                  ) : null}
                </button>
              </LayerOrderItem>
            )
          })
        }
      </LayerOrderRoot>
      <p id="responsive-order-help" className="sr-only">
        Focus a row, press Space, move it with the arrow keys and press Space again.
      </p>
    </Field>
  )
}

function issueMessage(issue: ResponsiveIssue, name: (id: string) => string) {
  switch (issue.kind) {
    case 'empty':
      return 'Nothing shows on phones: every element is hidden on mobile.'
    case 'long':
      return `Scrolls about ${issue.screens} screens on a phone. Hiding decorations or details shortens it.`
    case 'shrunk':
      return `${name(issue.nodeId)} shows at ${Math.round(issue.scale * 100)}% size. Set it to Fill width, or hide it on phones.`
    case 'narrow-table':
      return `${name(issue.nodeId)} has columns about ${Math.round(issue.columnWidth)}px wide, so long words may break. Fewer columns or shorter text help.`
    case 'small-text':
      return `${name(issue.nodeId)} is ${Math.round(issue.fontSize)}px, below a comfortable reading size.`
  }
}

function ResponsiveIssueList({
  issues,
  nodes,
  onSelectNode,
}: {
  issues: ResponsiveIssue[]
  nodes: readonly SceneNode[]
  onSelectNode: (nodeId: string) => void
}) {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const name = (id: string) => {
    const node = byId.get(id)
    return node ? `“${rowLabel(node).slice(0, 40)}”` : 'An element'
  }
  return (
    <Field label="Check on phones">
      {issues.length === 0 ? (
        <p className={panelStyles.helper}>
          Nothing to fix: this slide reads well on a phone.
        </p>
      ) : (
        <ul className="grid gap-1" aria-live="polite">
          {issues.map((issue) => {
            const message = issueMessage(issue, name)
            const nodeId = 'nodeId' in issue ? issue.nodeId : null
            return (
              <li key={`${issue.kind}:${nodeId ?? ''}`}>
                {nodeId ? (
                  <button
                    type="button"
                    onClick={() => onSelectNode(nodeId)}
                    className="w-full rounded border border-[#e7c9b8] bg-[#fbf3ee] px-2 py-1.5 text-left text-[11px] leading-snug text-[#864a36] transition-colors hover:border-[#c98d6f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {message}
                  </button>
                ) : (
                  <p className="rounded border border-[#e7c9b8] bg-[#fbf3ee] px-2 py-1.5 text-[11px] leading-snug text-[#864a36]">
                    {message}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Field>
  )
}

function AutoLayoutAllButton({
  label,
  onAutoLayoutAll,
}: {
  label: string | null
  onAutoLayoutAll: () => void
}) {
  if (!label) return null
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="w-full text-xs"
      onClick={onAutoLayoutAll}
    >
      {label}
    </Button>
  )
}

const SCREEN_NAMES: Record<ResponsiveCustomViewport, string> = {
  mobile: 'phones',
  tablet: 'tablets',
}

function ScreenArrangementControls({
  screen,
  onCustomize,
  onReset,
}: {
  screen: { viewport: ResponsiveCustomViewport; custom: boolean }
  onCustomize: () => void
  onReset: () => void
}) {
  const name = SCREEN_NAMES[screen.viewport]
  return screen.custom ? (
    <div className="grid gap-2" aria-live="polite">
      <p className="flex items-center gap-1 text-xs text-foreground">
        Arranged by hand for {name}
        <HelpTip label={`Arranged for ${name}`}>
          <p>Drag elements in the preview to move them.</p>
          <p>For exact positions, select an element and use Position on {name}.</p>
        </HelpTip>
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full"
        onClick={onReset}
      >
        Use auto layout on {name}
      </Button>
    </div>
  ) : (
    <div className="grid gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full"
        onClick={onCustomize}
      >
        Arrange {name} by hand
      </Button>
    </div>
  )
}

/** Exact bounds of the selected element on a screen arranged by hand. */
export function ScreenFrameControls({
  viewport,
  frame,
  onChange,
}: {
  viewport: ResponsiveCustomViewport
  frame: ResponsiveScreenFrame
  onChange: (frame: ResponsiveScreenFrame) => void
}) {
  const fields = [
    ['x', 'X'],
    ['y', 'Y'],
    ['width', 'W'],
    ['height', 'H'],
  ] as const
  return (
    <PanelSection title={`Position on ${SCREEN_NAMES[viewport]}`}>
      <div className="grid grid-cols-2 gap-2">
        {fields.map(([key, label]) => (
          <Field key={key} label={label}>
            <Input
              aria-label={`${label === 'W' ? 'Width' : label === 'H' ? 'Height' : label} on ${SCREEN_NAMES[viewport]}`}
              className="h-8 text-xs tabular-nums"
              type="number"
              min={key === 'width' || key === 'height' ? 1 : undefined}
              value={Math.round(frame[key])}
              onChange={(event) => {
                const value = Number(event.target.value)
                if (!Number.isFinite(value)) return
                const bounded =
                  key === 'width' || key === 'height' ? Math.max(1, value) : value
                onChange({ ...frame, [key]: bounded })
              }}
            />
          </Field>
        ))}
      </div>
    </PanelSection>
  )
}

export function ResponsiveLayoutControls({
  layout,
  nodes,
  order,
  issues,
  slidesWithoutLayout,
  onAutoLayoutAll,
  previewWidth,
  previewScreen,
  onCustomizeScreen,
  onResetScreen,
  onAutoLayout,
  autoLayoutAvailable,
  onChange,
  onPreviewChange,
  onSelectNode,
}: {
  /** The phone or tablet being previewed, and whether it is arranged by hand. */
  previewScreen: { viewport: ResponsiveCustomViewport; custom: boolean } | null
  onCustomizeScreen: () => void
  onResetScreen: () => void
  layout?: ResponsiveLayout
  nodes: readonly SceneNode[]
  order: string[]
  issues: ResponsiveIssue[]
  slidesWithoutLayout: number
  onAutoLayoutAll: () => void
  previewWidth: number | null
  onAutoLayout: () => void
  autoLayoutAvailable: boolean
  onChange: (layout?: ResponsiveLayout) => void
  onPreviewChange: (width: number | null) => void
  onSelectNode: (nodeId: string) => void
}) {
  if (!layout) {
    return (
      <PanelSection
        title="Responsive layout"
        help={
          <>
            <p>
              Arrange the slide for phones and tablets. Desktop keeps the slide as you
              designed it.
            </p>
            <p>Kofa follows the visual order and scales text for narrower screens.</p>
          </>
        }
      >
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
        <AutoLayoutAllButton
          label={
            slidesWithoutLayout > 1
              ? `Auto layout all ${slidesWithoutLayout} slides`
              : null
          }
          onAutoLayoutAll={onAutoLayoutAll}
        />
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
      <PanelSection
        title="Responsive layout"
        help={
          <p>
            Adjust how the slide is arranged on phones and tablets. Desktop keeps the
            slide as you designed it.
          </p>
        }
      >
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
        {nodes.length > 1 ? (
          <ResponsiveOrderList
            nodes={nodes}
            order={order}
            onSelectNode={onSelectNode}
            onReorder={(nextOrder) => {
              onChange({ ...layout, order: nextOrder })
              if (previewWidth === null) onPreviewChange(360)
            }}
          />
        ) : null}
        <ResponsiveIssueList
          issues={issues}
          nodes={nodes}
          onSelectNode={onSelectNode}
        />
        <AutoLayoutAllButton
          label={
            slidesWithoutLayout === 0
              ? null
              : slidesWithoutLayout === 1
                ? 'Auto layout the other slide'
                : `Auto layout the ${slidesWithoutLayout} other slides`
          }
          onAutoLayoutAll={onAutoLayoutAll}
        />
      </PanelSection>

      <PanelSection
        title="Preview"
        help={
          <>
            <p>
              See the slide on a phone, tablet or desktop. The desktop slide
              doesn&rsquo;t change.
            </p>
            <p>Click an element in the preview to choose how it fits that screen.</p>
            <p>
              Arrange by hand starts from what the preview shows. Desktop and the other
              screen size stay as they are.
            </p>
          </>
        }
      >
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
        {previewScreen ? (
          <ScreenArrangementControls
            screen={previewScreen}
            onCustomize={onCustomizeScreen}
            onReset={onResetScreen}
          />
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
