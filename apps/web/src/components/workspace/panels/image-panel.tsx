import type { ImageNode } from '@kofa/engine'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ImageInsertButton } from '@/components/workspace/image-insert-control'
import { Field, InlineField, PanelSection } from './panel-parts'
import { panelStyles } from './panel-styles'
import { ArrangeControls, type ArrangePosition } from './shape-panel'
import { Switch } from '@/components/ui/switch'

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
}: {
  node: ImageNode
  onUpdate: (patch: Partial<Pick<ImageNode, 'fit' | 'alt'>>) => void
  onFocus: () => void
  onReplace: (files: readonly File[]) => void
  replaceMessage: string
  onArrange?: (position: ArrangePosition) => void
  onGroup?: () => void
  canGroup?: boolean
  /** Opens crop mode on the canvas (ADR 0022). */
  onAdjustCrop?: () => void
  onResetCrop?: () => void
}) {
  const decorative = node.alt.length === 0

  return (
    <PanelSection title="Image">
      {onArrange ? (
        <ArrangeControls
          onArrange={onArrange}
          onGroup={onGroup ?? (() => {})}
          canGroup={canGroup}
        />
      ) : null}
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

      {onAdjustCrop ? (
        <Field label="Crop">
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
          <p className={panelStyles.helper}>
            Or double-click the image. Drag to choose what shows; zoom to show less.
          </p>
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

      <ImageInsertButton
        label="Replace image"
        multiple={false}
        variant="outline"
        className="w-full justify-start"
        onFiles={onReplace}
        message={replaceMessage}
      />
    </PanelSection>
  )
}
