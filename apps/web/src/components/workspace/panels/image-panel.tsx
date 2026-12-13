import type { ImageNode } from '@kofa/engine'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ImageInsertButton } from '@/components/workspace/image-insert-control'
import { panelStyles } from './panel-styles'
import { Switch } from '@/components/ui/switch'

export function ImagePanel({
  node,
  onUpdate,
  onFocus,
  onReplace,
  replaceMessage,
}: {
  node: ImageNode
  onUpdate: (patch: Partial<Pick<ImageNode, 'fit' | 'alt'>>) => void
  onFocus: () => void
  onReplace: (files: readonly File[]) => void
  replaceMessage: string
}) {
  const decorative = node.alt.length === 0

  return (
    <section className={panelStyles.section}>
      <h3 className={panelStyles.sectionTitle}>Image</h3>

      <label className={panelStyles.field}>
        <span>Fit</span>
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
      </label>

      <label className={panelStyles.field}>
        <span>Description</span>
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
      </label>

      <label className="flex items-center gap-2 text-xs text-[var(--foreground)]">
        <Switch
          checked={decorative}
          aria-label="Decorative image"
          onFocus={onFocus}
          onCheckedChange={(checked) => onUpdate({ alt: checked ? '' : node.name })}
        />
        Decorative
      </label>

      <ImageInsertButton
        label="Replace image"
        multiple={false}
        variant="outline"
        className="w-full justify-start"
        onFiles={onReplace}
        message={replaceMessage}
      />
    </section>
  )
}
