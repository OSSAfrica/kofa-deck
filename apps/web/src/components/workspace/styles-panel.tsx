'use client'

import { Add, Check, ChevronDown, More, Shapes3 } from 'reicon-react'
import { useEffect, useState, type ReactNode } from 'react'
import {
  colorShades,
  contrastRatio,
  copyPresentationStyle,
  DEFAULT_PRESENTATION_STYLE,
  findFont,
  fontRegistry,
  primaryFamily,
  type PresentationStyleColors,
  type PresentationStyle,
  type StyleCategory,
} from '@kofa/engine'
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/react/dialog'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select'
import { Button } from '@/components/ui/button'
import { ColorPicker } from '@/components/ui/color-picker'
import { Input } from '@/components/ui/input'
import { STYLE_CATEGORIES, STYLE_PRESETS } from '@/lib/styles/presets'
import { readStyleLibrary, writeStyleLibrary } from '@/lib/styles/library'
import { rotatePresentationStyle } from '@/lib/styles/apply-style'

const COLOR_TOKENS: Array<[keyof Omit<PresentationStyleColors, 'chart'>, string]> = [
  ['background', 'Background'],
  ['surface', 'Surface'],
  ['text', 'Text'],
  ['mutedText', 'Muted text'],
  ['accent', 'Accent'],
  ['accentSecondary', 'Supporting accent'],
  ['border', 'Border'],
  ['link', 'Link'],
  ['bullet', 'Bullet points'],
]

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
  const [customStyles, setCustomStyles] = useState<PresentationStyle[]>([])
  const [draft, setDraft] = useState<PresentationStyle | null>(null)
  const [previousStyle, setPreviousStyle] = useState<PresentationStyle | null>(
    revertTarget,
  )
  const selected = STYLE_PRESETS.find(
    (preset) => preset.id === currentStyle.sourcePresetId,
  )
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    selected?.id ?? null,
  )
  useEffect(() => setCustomStyles(readStyleLibrary()), [])
  useEffect(() => {
    if (customStyles.some((item) => item.id === currentStyle.id)) {
      setSelectedPresetId(currentStyle.id)
    }
  }, [currentStyle.id, customStyles])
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
  const chosen =
    customStyles.find((item) => item.id === selectedPresetId) ??
    STYLE_PRESETS.find((preset) => preset.id === selectedPresetId)
  const presets = STYLE_PRESETS.filter(
    (preset) => category === 'all' || preset.category === category,
  )
  const style = chosen ?? currentStyle
  const ratio = contrastRatio(style.colors.text, style.colors.background)
  const isCustom = Boolean(chosen && customStyles.some((item) => item.id === chosen.id))
  const isApplied = Boolean(
    chosen &&
    (isCustom
      ? currentStyle.id === chosen.id
      : currentStyle.sourcePresetId === chosen.id),
  )

  const apply = (preset: PresentationStyle) => {
    setPreviousStyle(currentStyle)
    onApply(copyPresentationStyle(preset, crypto.randomUUID()))
  }

  const applyCustom = (customStyle: PresentationStyle) => {
    setSelectedPresetId(customStyle.id)
    setPreviousStyle(currentStyle)
    onApply(customStyle)
  }

  const saveCustomStyle = () => {
    if (!draft?.name.trim()) return
    const saved = { ...draft, name: draft.name.trim() }
    const next = [saved, ...customStyles.filter((item) => item.id !== saved.id)]
    setCustomStyles(next)
    writeStyleLibrary(next)
    setSelectedPresetId(saved.id)
    setPreviousStyle(currentStyle)
    onApply(saved)
    setDraft(null)
  }

  const createStyle = (source: PresentationStyle) => {
    setDraft({
      ...copyPresentationStyle(source, crypto.randomUUID()),
      name: `${source.name} copy`,
    })
  }

  const createBlankStyle = () => {
    setDraft({
      ...structuredClone(DEFAULT_PRESENTATION_STYLE),
      id: crypto.randomUUID(),
      name: 'Untitled style',
      sourcePresetId: undefined,
      colors: {
        background: '#ffffff',
        surface: '#ffffff',
        text: '#171717',
        mutedText: '#666666',
        accent: '#333333',
        accentSecondary: '#777777',
        border: '#d6d6d6',
        link: '#222222',
        bullet: '#555555',
        chart: ['#171717', '#383838', '#595959', '#7a7a7a', '#a0a0a0'],
      },
    })
  }

  const editCustomStyle = (style: PresentationStyle) => {
    setDraft(structuredClone(style))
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
    <>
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
                  Choosing a style updates colors and typography across every slide.
                  Undo or Revert to return to the previous look.
                </p>
              </section>
            ) : null}

            <section className="space-y-3" aria-labelledby="style-presets-heading">
              <div className="flex items-center justify-between">
                <h3 id="style-presets-heading" className="text-xs font-semibold">
                  Browse styles
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 px-2 text-[10px]"
                  onClick={createBlankStyle}
                >
                  <Add size={13} weight="Outline" />
                  Create style
                </Button>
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
                  <div
                    key={preset.id}
                    className={`relative min-w-0 rounded-lg border bg-surface p-2 ${selectedPresetId === preset.id ? 'border-accent' : 'border-border'}`}
                  >
                    <StyleCardMenu
                      name={preset.name}
                      onCopy={() => createStyle(preset)}
                    />
                    <button
                      type="button"
                      aria-pressed={selectedPresetId === preset.id}
                      onClick={() => {
                        setSelectedPresetId(preset.id)
                        apply(preset)
                      }}
                      className="group block w-full min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                          <span className="absolute left-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-accent text-white">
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
                  </div>
                ))}
              </div>
            </section>

            {customStyles.length > 0 ? (
              <section className="space-y-3" aria-labelledby="my-styles-heading">
                <div className="flex items-center justify-between">
                  <h3 id="my-styles-heading" className="text-xs font-semibold">
                    My styles
                  </h3>
                  <span className="text-[10px] text-foreground-muted">
                    {customStyles.length} saved
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {customStyles.map((customStyle) => (
                    <div
                      key={customStyle.id}
                      className={`relative min-w-0 rounded-lg border bg-surface p-2 ${selectedPresetId === customStyle.id ? 'border-accent' : 'border-border'}`}
                    >
                      <StyleCardMenu
                        name={customStyle.name}
                        onCopy={() => createStyle(customStyle)}
                        onEdit={() => editCustomStyle(customStyle)}
                      />
                      <button
                        type="button"
                        aria-pressed={selectedPresetId === customStyle.id}
                        onClick={() => applyCustom(customStyle)}
                        className="block w-full min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <PalettePreview style={customStyle} />
                        <span className="mt-2 block truncate text-[11px] font-medium">
                          {customStyle.name}
                        </span>
                        <span className="block text-[10px] capitalize text-foreground-muted">
                          {customStyle.category}
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            <section
              className="space-y-3 rounded-lg border border-border bg-surface-muted/40 p-3"
              aria-label="Selected palette guidance"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">Color guidance</span>
                <span
                  className={`text-[10px] font-medium ${ratio >= 4.5 ? 'text-foreground-muted' : 'text-amber-700'}`}
                >
                  {ratio.toFixed(1)}:1{' '}
                  {ratio >= 4.5 ? 'text contrast' : 'check contrast'}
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
                  {[
                    style.colors.accentSecondary,
                    ...style.colors.chart.slice(2, 5),
                  ].map((color, index) => (
                    <span
                      key={`${color}-${index}`}
                      className="size-5 rounded-full border border-black/10"
                      style={{ background: color }}
                      title={color}
                    />
                  ))}
                </div>
              </div>
            </section>

            <details className="rounded-lg border border-border bg-surface">
              <summary className="cursor-pointer px-3 py-2.5 text-xs font-semibold">
                View style tokens
              </summary>
              <div className="space-y-2 border-t border-border p-3">
                {COLOR_TOKENS.map(([key, label]) => (
                  <TokenValue key={key} label={label} value={style.colors[key]} />
                ))}
                {style.colors.chart.map((color, index) => (
                  <TokenValue
                    key={`chart-${index}`}
                    label={`Chart ${index + 1}`}
                    value={color}
                  />
                ))}
                <div className="border-t border-border pt-2 text-[10px] text-foreground-muted">
                  Heading: {style.typography.heading}
                  <br />
                  Body: {style.typography.body}
                </div>
              </div>
            </details>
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
                {!chosen
                  ? 'Choose a style'
                  : isApplied
                    ? 'Revert style'
                    : 'Apply style'}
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
      <StyleBuilderDialog
        style={draft}
        onChange={setDraft}
        onClose={() => setDraft(null)}
        onSave={saveCustomStyle}
      />
    </>
  )
}

function TokenValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2 text-[10px]">
      <span className="truncate text-foreground-muted">{label}</span>
      <span className="flex shrink-0 items-center gap-1.5 font-mono">
        <span
          aria-hidden
          className="size-3 rounded-full border border-black/10"
          style={{ background: value }}
        />
        {value.toUpperCase()}
      </span>
    </div>
  )
}

function StyleCardMenu({
  name,
  onCopy,
  onEdit,
}: {
  name: string
  onCopy: () => void
  onEdit?: () => void
}) {
  return (
    <Menu
      onAction={(action) => {
        if (action === 'copy') onCopy()
        if (action === 'edit') onEdit?.()
      }}
    >
      <MenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`${name} options`}
            className="absolute right-2 top-2 z-10 size-7 bg-surface/90"
          />
        }
      >
        <More size={16} weight="Outline" />
      </MenuTrigger>
      <MenuContent className="kd-pop z-[100] min-w-44 rounded-lg border border-border bg-surface p-1.5 text-sm text-foreground shadow-lg">
        <MenuItem
          value="copy"
          className="flex min-h-9 cursor-default items-center rounded-md px-2.5 outline-none data-highlighted:bg-surface-muted"
        >
          Customize a copy
        </MenuItem>
        {onEdit ? (
          <MenuItem
            value="edit"
            className="flex min-h-9 cursor-default items-center rounded-md px-2.5 outline-none data-highlighted:bg-surface-muted"
          >
            Edit style
          </MenuItem>
        ) : null}
      </MenuContent>
    </Menu>
  )
}

function FontTokenSelect({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const selectedFont = findFont(value)
  return (
    <Select value={value} onValueChange={(next) => next && onChange(next)}>
      <SelectTrigger
        aria-label={label}
        className="inline-flex h-9 w-full items-center justify-between gap-2 rounded-md border border-border bg-surface px-2 text-xs text-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring [&>span]:line-clamp-1"
      >
        <SelectValue className="min-w-0 flex-1 text-left" />
        <ChevronDown size={14} weight="Outline" aria-hidden="true" />
      </SelectTrigger>
      <SelectContent className="kd-pop max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto rounded-md border border-border bg-surface p-1 text-foreground shadow-lg outline-none">
        {!selectedFont ? (
          <>
            <SelectGroup>
              <SelectGroupLabel className="px-2 py-1.5 text-[10px] font-semibold">
                Current
              </SelectGroupLabel>
              <SelectItem
                value={value}
                className="relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-xs outline-none data-highlighted:bg-surface-muted"
              >
                {primaryFamily(value)}
              </SelectItem>
            </SelectGroup>
            <SelectSeparator className="mx-1 my-1 h-px bg-border" />
          </>
        ) : null}
        {(
          [
            ['bundled', 'Core'],
            ['catalogue', 'Catalogue'],
            ['system', 'System'],
          ] as const
        ).map(([source, heading]) => {
          const fonts = fontRegistry.filter((font) => font.source === source)
          if (fonts.length === 0) return null
          return (
            <SelectGroup key={source}>
              <SelectGroupLabel className="px-2 py-1.5 text-[10px] font-semibold">
                {heading}
              </SelectGroupLabel>
              {fonts.map((font) => (
                <SelectItem
                  key={font.id}
                  value={font.stack}
                  className="relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-xs outline-none data-highlighted:bg-surface-muted data-selected:font-medium"
                  style={{ fontFamily: font.stack }}
                >
                  {font.label}
                </SelectItem>
              ))}
            </SelectGroup>
          )
        })}
      </SelectContent>
    </Select>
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

function StyleBuilderDialog({
  style,
  onChange,
  onClose,
  onSave,
}: {
  style: PresentationStyle | null
  onChange: (style: PresentationStyle | null) => void
  onClose: () => void
  onSave: () => void
}) {
  const updateColor = (
    key: keyof Omit<PresentationStyleColors, 'chart'>,
    value: string,
  ) => {
    if (!style) return
    onChange({ ...style, colors: { ...style.colors, [key]: value } })
  }

  return (
    <Dialog
      open={style !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogBackdrop className="fixed inset-0 z-[90] bg-black/35 backdrop-blur-[2px]" />
      {style ? (
        <DialogContent className="fixed left-1/2 top-1/2 z-[91] flex h-[min(92vh,900px)] w-[min(1200px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-surface text-foreground shadow-2xl">
          <header className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3">
            <div>
              <DialogTitle className="text-sm font-semibold">
                {style.sourcePresetId ? 'Customize style' : 'Create a style'}
              </DialogTitle>
              <DialogDescription className="text-xs text-foreground-muted">
                Edit named design tokens. Presets stay unchanged when you customize a
                copy.
              </DialogDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onChange(rotatePresentationStyle(style, style.id))}
            >
              Rotate colors
            </Button>
          </header>
          <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1fr)_370px]">
            <div
              className="hidden min-h-0 overflow-auto p-8 md:block"
              style={{ background: style.colors.background }}
            >
              <div
                className="mx-auto max-w-3xl space-y-0 overflow-hidden rounded-xl border shadow-sm"
                style={{
                  borderColor: style.colors.border,
                  background: style.colors.surface,
                }}
              >
                <div
                  className="border-b p-8"
                  style={{ borderColor: style.colors.border }}
                >
                  <h1
                    className="text-4xl font-bold"
                    style={{
                      color: style.colors.text,
                      fontFamily: style.typography.heading,
                    }}
                  >
                    This is a title
                  </h1>
                </div>
                <div
                  className="border-b p-8"
                  style={{ borderColor: style.colors.border }}
                >
                  <h2
                    className="text-2xl font-semibold"
                    style={{
                      color: style.colors.text,
                      fontFamily: style.typography.heading,
                    }}
                  >
                    This is a headline
                  </h2>
                </div>
                <div className="space-y-4 p-8">
                  <p
                    className="text-sm leading-relaxed"
                    style={{
                      color: style.colors.mutedText,
                      fontFamily: style.typography.body,
                    }}
                  >
                    Preview how your colors and fonts work together across titles, body
                    copy, links, and supporting accents.
                  </p>
                  <span
                    className="underline underline-offset-2"
                    style={{ color: style.colors.link }}
                  >
                    This is a link
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {style.colors.chart.map((color, index) => (
                      <span
                        key={`${color}-${index}`}
                        className="size-8 rounded-full border border-black/10"
                        style={{ background: color }}
                      />
                    ))}
                  </div>
                </div>
                <div
                  className="grid gap-4 border-t p-6 sm:grid-cols-2"
                  style={{ borderColor: style.colors.border }}
                >
                  <div
                    className="rounded-lg border p-4"
                    style={{ borderColor: style.colors.border }}
                  >
                    <p
                      className="mb-4 text-sm font-semibold"
                      style={{
                        color: style.colors.text,
                        fontFamily: style.typography.heading,
                      }}
                    >
                      Quarterly growth
                    </p>
                    <div className="flex h-28 items-end gap-3 border-b border-l px-3">
                      {[
                        [42, 28, 20],
                        [56, 36, 24],
                        [38, 48, 27],
                        [68, 42, 32],
                      ].map((stack, group) => (
                        <div
                          key={group}
                          className="flex h-full flex-1 items-end gap-0.5"
                        >
                          {stack.map((height, segment) => (
                            <span
                              key={segment}
                              className="w-full rounded-t-sm"
                              style={{
                                height: `${height}%`,
                                background:
                                  style.colors.chart[
                                    (segment + group) % style.colors.chart.length
                                  ],
                              }}
                            />
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div
                    className="flex items-center gap-4 rounded-lg border p-4"
                    style={{ borderColor: style.colors.border }}
                  >
                    <div
                      aria-label="Sample chart palette"
                      className="size-24 shrink-0 rounded-full"
                      style={{
                        background: `conic-gradient(${style.colors.chart
                          .map((color, index, colors) => {
                            const start = (index / colors.length) * 100
                            const end = ((index + 1) / colors.length) * 100
                            return `${color} ${start}% ${end}%`
                          })
                          .join(', ')})`,
                      }}
                    >
                      <div
                        className="m-auto mt-6 size-12 rounded-full"
                        style={{ background: style.colors.surface }}
                      />
                    </div>
                    <div className="space-y-2 text-xs">
                      <p
                        className="font-semibold"
                        style={{
                          color: style.colors.text,
                          fontFamily: style.typography.heading,
                        }}
                      >
                        Market mix
                      </p>
                      {style.colors.chart.slice(0, 4).map((color, index) => (
                        <div
                          key={`${color}-${index}`}
                          className="flex items-center gap-2"
                        >
                          <span
                            className="size-2 rounded-full"
                            style={{ background: color }}
                          />
                          <span style={{ color: style.colors.mutedText }}>
                            Region {index + 1}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div
                    className="rounded-lg border p-4 sm:col-span-2"
                    style={{ borderColor: style.colors.border }}
                  >
                    <p
                      className="mb-3 text-sm font-semibold"
                      style={{
                        color: style.colors.text,
                        fontFamily: style.typography.heading,
                      }}
                    >
                      Engagement over time
                    </p>
                    <svg
                      role="img"
                      aria-label="Sample line graph showing engagement trends"
                      viewBox="0 0 320 110"
                      className="h-28 w-full overflow-visible"
                    >
                      {[20, 50, 80].map((y) => (
                        <line
                          key={y}
                          x1="20"
                          x2="310"
                          y1={y}
                          y2={y}
                          stroke={style.colors.border}
                          strokeDasharray="4 5"
                        />
                      ))}
                      {[
                        '32,82 82,62 132,69 182,40 232,48 292,22',
                        '32,90 82,78 132,58 182,65 232,37 292,43',
                      ].map((points, index) => (
                        <polyline
                          key={points}
                          points={points}
                          fill="none"
                          stroke={style.colors.chart[index % style.colors.chart.length]}
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      ))}
                    </svg>
                  </div>
                  <div
                    className="overflow-hidden rounded-lg border sm:col-span-2"
                    style={{ borderColor: style.colors.border }}
                  >
                    <table className="w-full border-collapse text-left text-xs">
                      <thead
                        style={{
                          background: style.colors.text,
                          color: style.colors.surface,
                        }}
                      >
                        <tr>
                          <th className="px-3 py-2">Team</th>
                          <th className="px-3 py-2">Progress</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody style={{ color: style.colors.text }}>
                        {['Research', 'Design'].map((team, index) => (
                          <tr
                            key={team}
                            className="border-t"
                            style={{ borderColor: style.colors.border }}
                          >
                            <td className="px-3 py-2">{team}</td>
                            <td className="px-3 py-2">{72 - index * 18}%</td>
                            <td
                              className="px-3 py-2"
                              style={{ color: style.colors.accent }}
                            >
                              {index === 0 ? 'On track' : 'In review'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
            <div className="min-h-0 overflow-y-auto border-l border-border">
              <div className="space-y-5 p-5">
                <div className="space-y-2">
                  <label className="text-xs font-semibold" htmlFor="style-name">
                    Name
                  </label>
                  <Input
                    id="style-name"
                    value={style.name}
                    placeholder="Enter your style name"
                    onChange={(event) =>
                      onChange({ ...style, name: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold" htmlFor="style-category">
                    Category
                  </label>
                  <Select
                    value={style.category}
                    onValueChange={(category) =>
                      category &&
                      onChange({ ...style, category: category as StyleCategory })
                    }
                  >
                    <SelectLabel className="sr-only">Style category</SelectLabel>
                    <SelectTrigger
                      id="style-category"
                      aria-label="Style category"
                      className="inline-flex h-9 w-full items-center justify-between gap-2 rounded-md border border-border bg-surface px-2 text-xs text-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <SelectValue className="min-w-0 flex-1 text-left" />
                      <ChevronDown size={14} weight="Outline" aria-hidden="true" />
                    </SelectTrigger>
                    <SelectContent className="kd-pop max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto rounded-md border border-border bg-surface p-1 text-foreground shadow-lg outline-none">
                      {STYLE_CATEGORIES.map((category) => (
                        <SelectItem
                          key={category.id}
                          value={category.id}
                          className="relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-xs outline-none data-highlighted:bg-surface-muted data-selected:font-medium"
                        >
                          {category.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <section className="space-y-3">
                  <h3 className="text-xs font-semibold">Style colors</h3>
                  {COLOR_TOKENS.map(([key, label]) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <span>{label}</span>
                      <ColorPicker
                        label={`${label} color`}
                        value={style.colors[key]}
                        onChange={(value) => updateColor(key, value)}
                      />
                    </div>
                  ))}
                  <div className="space-y-2 border-t border-border pt-3">
                    <h4 className="text-xs font-semibold">Chart colors</h4>
                    {style.colors.chart.map((color, index) => (
                      <div
                        key={`chart-${index}`}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <span>Chart color {index + 1}</span>
                        <ColorPicker
                          label={`Chart color ${index + 1}`}
                          value={color}
                          onChange={(value) => {
                            const chart = [...style.colors.chart]
                            chart[index] = value
                            onChange({ ...style, colors: { ...style.colors, chart } })
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </section>
                <section className="space-y-3 border-t border-border pt-4">
                  <h3 className="text-xs font-semibold">Style fonts</h3>
                  <div className="grid gap-1.5 text-xs">
                    Heading font
                    <FontTokenSelect
                      label="Heading font"
                      value={style.typography.heading}
                      onChange={(heading) =>
                        onChange({
                          ...style,
                          typography: {
                            ...style.typography,
                            heading,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="grid gap-1.5 text-xs">
                    Body font
                    <FontTokenSelect
                      label="Body font"
                      value={style.typography.body}
                      onChange={(body) =>
                        onChange({
                          ...style,
                          typography: { ...style.typography, body },
                        })
                      }
                    />
                  </div>
                </section>
              </div>
            </div>
          </div>
          <footer className="flex shrink-0 justify-end gap-2 border-t border-border p-3">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="button" disabled={!style.name.trim()} onClick={onSave}>
              Save style
            </Button>
          </footer>
        </DialogContent>
      ) : null}
    </Dialog>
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
