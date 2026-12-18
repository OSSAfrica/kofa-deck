import type { ImageNode, ImageFilter } from '@kofa/engine'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ImageInsertButton } from '@/components/workspace/image-insert-control'
import { Field, InlineField, NumericSliderField, PanelSection } from './panel-parts'
import { panelStyles } from './panel-styles'
import { ArrangeControls, type ArrangePosition } from './shape-panel'
import { Switch } from '@/components/ui/switch'
import { ColorPicker } from '@/components/ui/color-picker'
import { OpacityField, ShadowField } from './panel-parts'
import { SKIN_TONE_SWATCHES } from '@/lib/illustrations/presenter'
import { useAssetUrl } from '@/lib/assets/asset-context'
import { presenterDataUrl } from '@/lib/illustrations/presenter'

const FILTERS: { value: ImageFilter; label: string; css: string }[] = [
  { value: 'none', label: 'None', css: 'none' },
  { value: 'noir', label: 'Noir', css: 'grayscale(1) contrast(1.25)' },
  { value: 'gray', label: 'Gray', css: 'grayscale(1)' },
  { value: 'vintage', label: 'Vintage', css: 'sepia(.38) saturate(.82) contrast(.96)' },
  { value: 'bright', label: 'Bright', css: 'brightness(1.18) saturate(1.12)' },
  { value: 'dynamic', label: 'Dynamic', css: 'saturate(1.35) contrast(1.08)' },
  { value: 'faded', label: 'Faded', css: 'saturate(.68) brightness(1.08)' },
  { value: 'vibrant', label: 'Vibrant', css: 'saturate(1.65) contrast(1.08)' },
]

export function ImagePanel({
  node,
  onUpdate,
  onFocus,
  onReplace,
  replaceMessage,
  onArrange,
  onGroup,
  canGroup = false,
  onAdjustCrop,
  onResetCrop,
  canUseAsBackground,
  onUseAsBackground,
  onOpacity,
}: {
  node: ImageNode
  onUpdate: (
    patch: Partial<
      Pick<ImageNode, 'fit' | 'alt' | 'illustration' | 'appearance' | 'link'>
    >,
  ) => void
  onFocus: () => void
  onReplace: (files: readonly File[]) => void
  replaceMessage: string
  onArrange?: (position: ArrangePosition) => void
  onGroup?: () => void
  canGroup?: boolean
  /** Opens crop mode on the canvas (ADR 0022). */
  onAdjustCrop?: () => void
  onResetCrop?: () => void
  canUseAsBackground: boolean
  onUseAsBackground: (enabled: boolean) => void
  onOpacity: (opacity: number) => void
}) {
  const decorative = node.alt.length === 0
  const asset = useAssetUrl(node.assetId)
  const source = node.illustration
    ? presenterDataUrl(node.illustration)
    : asset.state === 'ready'
      ? asset.url
      : undefined
  const appearance = node.appearance ?? {}
  const shadow = appearance.shadow ?? { preset: 'none' as const, strength: 35 }
  const updateAppearance = (patch: Partial<NonNullable<ImageNode['appearance']>>) =>
    onUpdate({ appearance: { ...appearance, ...patch } })
  const currentFilter = appearance.filter ?? 'none'

  return (
    <PanelSection title="Image">
      {onArrange ? (
        <ArrangeControls
          onArrange={onArrange}
          onGroup={onGroup ?? (() => {})}
          canGroup={canGroup}
        />
      ) : null}
      <PanelSection title="Content">
        <div className="relative grid aspect-[16/7] place-items-center overflow-hidden rounded-lg border border-border bg-surface-muted">
          {source ? (
            <img
              src={source}
              alt=""
              className="size-full object-contain"
              style={{
                filter:
                  FILTERS.find((filter) => filter.value === currentFilter)?.css ??
                  undefined,
              }}
            />
          ) : (
            <span className="text-xs text-foreground-muted">Image unavailable</span>
          )}
          <ImageInsertButton
            label="Replace image"
            multiple={false}
            variant="outline"
            className="absolute bottom-2 right-2 bg-black/55 text-white hover:bg-black/70"
            onFiles={onReplace}
            message={replaceMessage}
          />
        </div>
      </PanelSection>

      <Field label="Fit">
        <Select
          value={node.fit}
          onOpenChange={(open) => {
            if (open) onFocus()
          }}
          onValueChange={(value) => onUpdate({ fit: value as ImageNode['fit'] })}
        >
          <SelectTrigger
            aria-label="Image fit"
            className="h-9 text-xs"
            onFocus={onFocus}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="cover">Fill the frame</SelectItem>
            <SelectItem value="contain">Show the whole image</SelectItem>
          </SelectContent>
        </Select>
      </Field>

      <InlineField label="Use as background">
        <Switch
          checked={!!node.backgroundFrame}
          disabled={!canUseAsBackground}
          aria-label="Use image as slide background"
          onFocus={onFocus}
          onCheckedChange={onUseAsBackground}
        />
      </InlineField>
      {!canUseAsBackground ? (
        <p className={panelStyles.helper}>
          Only images outside a group can fill the slide.
        </p>
      ) : null}

      {onAdjustCrop ? (
        <Field
          label="Crop"
          help={
            <p>
              You can also double-click the image. Drag to choose what shows; zoom in to
              show less.
            </p>
          }
        >
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={onAdjustCrop}>
              Adjust crop
            </Button>
            {node.fit === 'cover' && node.crop && onResetCrop ? (
              <Button type="button" size="sm" variant="ghost" onClick={onResetCrop}>
                Reset crop
              </Button>
            ) : null}
          </div>
        </Field>
      ) : null}

      <Field label="Description">
        <Textarea
          aria-label="Image description"
          rows={3}
          value={node.alt}
          disabled={decorative}
          placeholder="Describe this image"
          className="min-h-20 resize-y text-xs"
          onFocus={onFocus}
          onChange={(event) => onUpdate({ alt: event.currentTarget.value })}
        />
      </Field>

      <InlineField label="Decorative">
        <Switch
          checked={decorative}
          aria-label="Decorative image"
          onFocus={onFocus}
          onCheckedChange={(checked) => onUpdate({ alt: checked ? '' : node.name })}
        />
      </InlineField>

      {node.illustration ? (
        <PanelSection
          title="Illustration colors"
          help={
            <p>
              Adjust the clothing and skin independently. These colors save with the
              slide.
            </p>
          }
        >
          <Field label="Clothing">
            <ColorPicker
              label="Clothing color"
              value={node.illustration.clothingColor}
              onFocus={onFocus}
              onChange={(clothingColor) =>
                onUpdate({
                  illustration: { ...node.illustration!, clothingColor },
                })
              }
            />
          </Field>
          <Field label="Skin tone">
            <div className="space-y-2">
              <ColorPicker
                label="Skin tone"
                value={node.illustration.skinTone}
                onFocus={onFocus}
                onChange={(skinTone) =>
                  onUpdate({
                    illustration: { ...node.illustration!, skinTone },
                  })
                }
              />
              <div
                className="flex items-center gap-2"
                role="group"
                aria-label="Skin tone presets"
              >
                {SKIN_TONE_SWATCHES.map((tone) => (
                  <button
                    key={tone.name}
                    type="button"
                    aria-label={`${tone.name} skin tone`}
                    aria-pressed={node.illustration?.skinTone === tone.value}
                    title={tone.name}
                    onClick={() => {
                      onFocus()
                      onUpdate({
                        illustration: { ...node.illustration!, skinTone: tone.value },
                      })
                    }}
                    className="size-7 rounded-full border border-black/15 outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[pressed=true]:ring-2 data-[pressed=true]:ring-ring data-[pressed=true]:ring-offset-2"
                    data-pressed={node.illustration?.skinTone === tone.value}
                    style={{ backgroundColor: tone.value }}
                  />
                ))}
              </div>
            </div>
          </Field>
        </PanelSection>
      ) : null}

      <PanelSection title="Filter">
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Image filters">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={currentFilter === filter.value}
              onClick={() => {
                onFocus()
                updateAppearance({ filter: filter.value })
              }}
              className="flex min-w-0 flex-col items-center gap-1 rounded-md p-1 text-[11px] text-foreground-muted transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[pressed=true]:bg-surface-muted data-[pressed=true]:text-foreground"
              data-pressed={currentFilter === filter.value}
            >
              <span className="grid size-9 place-items-center overflow-hidden rounded-md border border-border bg-surface">
                {source ? (
                  <img
                    src={source}
                    alt=""
                    className="size-full object-contain"
                    style={{ filter: filter.css || undefined }}
                  />
                ) : null}
              </span>
              <span className="truncate">{filter.label}</span>
            </button>
          ))}
        </div>
      </PanelSection>

      {node.icon || appearance.overlay ? (
        <InlineField label={node.icon ? 'Fill color' : 'Overlay color'}>
          <ColorPicker
            compact
            label={node.icon ? 'Icon fill color' : 'Image overlay color'}
            value={appearance.fillColor ?? '#282925'}
            onFocus={onFocus}
            onChange={(fillColor) => updateAppearance({ fillColor })}
          />
        </InlineField>
      ) : null}

      <PanelSection title="Appearance">
        <NumericSliderField
          label="Blur"
          value={appearance.blur ?? 0}
          min={0}
          max={24}
          onChangeStart={onFocus}
          onChange={(blur) => updateAppearance({ blur })}
        />
        <InlineField label="Overlay">
          <Switch
            checked={appearance.overlay ?? false}
            aria-label="Image overlay"
            onFocus={onFocus}
            onCheckedChange={(overlay) => updateAppearance({ overlay })}
          />
        </InlineField>
        <NumericSliderField
          label="Rounded corners"
          value={appearance.cornerRadius ?? 0}
          min={0}
          max={500}
          suffix="px"
          onChangeStart={onFocus}
          onChange={(cornerRadius) => updateAppearance({ cornerRadius })}
        />
        <InlineField label="Border">
          <Switch
            checked={!!appearance.border}
            aria-label="Image border"
            onFocus={onFocus}
            onCheckedChange={(enabled) =>
              updateAppearance({
                border: enabled ? { color: '#d8d9de', width: 2 } : undefined,
              })
            }
          />
        </InlineField>
        {appearance.border ? (
          <div className="space-y-2 rounded-md bg-surface-muted/60 p-2.5">
            <InlineField label="Border color">
              <ColorPicker
                compact
                label="Image border color"
                value={appearance.border.color}
                onFocus={onFocus}
                onChange={(color) =>
                  updateAppearance({
                    border: { ...appearance.border!, color },
                  })
                }
              />
            </InlineField>
            <InlineField label="Width">
              <Input
                aria-label="Image border width"
                type="number"
                min={1}
                max={20}
                value={appearance.border.width}
                onFocus={onFocus}
                onChange={(event) =>
                  updateAppearance({
                    border: {
                      ...appearance.border!,
                      width: Math.min(
                        20,
                        Math.max(1, Number(event.currentTarget.value) || 1),
                      ),
                    },
                  })
                }
                className="h-8 w-20 text-xs"
              />
            </InlineField>
          </div>
        ) : null}
      </PanelSection>

      <Field label="Link">
        <Input
          aria-label="Image link"
          value={node.link ?? ''}
          placeholder="URL or email"
          onFocus={onFocus}
          onChange={(event) =>
            onUpdate({ link: event.currentTarget.value || undefined })
          }
          className="h-9 text-xs"
        />
      </Field>

      <OpacityField
        value={node.transform.opacity}
        onChangeStart={onFocus}
        onChange={onOpacity}
      />
      <ShadowField
        preset={shadow.preset}
        strength={shadow.strength}
        onChangeStart={onFocus}
        onChange={(next) => updateAppearance({ shadow: next })}
      />
    </PanelSection>
  )
}
