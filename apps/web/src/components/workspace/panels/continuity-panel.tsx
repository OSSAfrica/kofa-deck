import {
  planContinuity,
  transitionBetween,
  walkNodes,
  type ContinuityMatchReason,
  type PresentationDocument,
  type SceneNode,
  type Slide,
} from '@kofa/engine'
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@ui-sdk/react/collapsible'
import { Link } from 'reicon-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { slideTransitionLabels } from '@/lib/ui-copy'
import { cn } from '@/lib/utils'
import { useAdvancedSection } from '@/state/advanced-sections'
import { HelpTip, PanelSection } from './panel-parts'
import { panelStyles } from './panel-styles'

const REASONS: Record<ContinuityMatchReason, string> = {
  linked: 'Linked',
  'same-text': 'Auto · same text',
  'same-picture': 'Auto · same picture',
  'same-table': 'Auto · same table',
  'same-chart': 'Auto · same chart',
  'same-name': 'Auto · same name',
  'same-shape': 'Auto · same shape',
}

type Neighbour = {
  side: 'previous' | 'next'
  slide: Slide
  smartMove: boolean
  manual: boolean
  transitionLabel: string
  match: { node: SceneNode; reason: ContinuityMatchReason } | null
}

/**
 * What the selected layer becomes on the neighbouring slides during Smart
 * move, using the same plan as Present (ADR 0021).
 */
function neighbours(
  document: PresentationDocument,
  slide: Slide,
  node: SceneNode,
): Neighbour[] {
  const index = document.slides.findIndex((item) => item.id === slide.id)
  const result: Neighbour[] = []
  for (const side of ['previous', 'next'] as const) {
    const other = document.slides[side === 'previous' ? index - 1 : index + 1]
    if (!other) continue
    const [from, to] = side === 'previous' ? [other, slide] : [slide, other]
    const transition = transitionBetween(document, from, to, 'forward')
    const smartMove = transition.type === 'smart-move'
    const manual = smartMove && transition.match === 'manual'
    let match: Neighbour['match'] = null
    if (smartMove) {
      const plan = planContinuity(from, to, { match: manual ? 'manual' : 'auto' })
      const pair = plan.matched.find((item) =>
        side === 'previous' ? item.to.id === node.id : item.from.id === node.id,
      )
      if (pair) {
        match = { node: side === 'previous' ? pair.from : pair.to, reason: pair.reason }
      }
    }
    result.push({
      side,
      slide: other,
      smartMove,
      manual,
      transitionLabel: slideTransitionLabels[transition.type].label,
      match,
    })
  }
  return result
}

/**
 * The Continuity section of the Design panel. It shows what the layer morphs
 * into on the previous and next slides, and why. Linking layers by hand is an
 * advanced option, open on its own when a neighbouring Smart move is manual.
 */
export function ContinuityPanel({
  document,
  slide,
  node,
  onLink,
  onUnlink,
}: {
  document: PresentationDocument
  slide: Slide
  node: SceneNode
  onLink: (targetId: string) => void
  onUnlink: () => void
}) {
  const [advanced, setAdvanced] = useAdvancedSection('continuity.manual')
  const [targetId, setTargetId] = useState('')
  const around = node.type === 'group' ? [] : neighbours(document, slide, node)
  const anyManual = around.some((item) => item.manual)
  const open = advanced || anyManual

  const linkedTo = node.continuityId
    ? document.slides.flatMap((item) =>
        item.id === slide.id
          ? []
          : [...walkNodes(item.root)]
              .filter((entry) => entry.node.continuityId === node.continuityId)
              .map((entry) => ({ slide: item, node: entry.node })),
      )
    : []
  const targets = document.slides
    .filter((item) => item.id !== slide.id)
    .flatMap((item) =>
      [...walkNodes(item.root)]
        .filter((entry) => entry.node.type !== 'group')
        .map((entry) => ({ slide: item, node: entry.node })),
    )

  return (
    <PanelSection title="Continuity">
      {node.type === 'group' ? (
        <p className={panelStyles.helper}>
          A group&apos;s layers each morph on their own. Select a layer inside it to see
          its match.
        </p>
      ) : around.length === 0 ? (
        <p className={panelStyles.helper}>
          Add another slide to morph this layer between slides with Smart move.
        </p>
      ) : (
        <ul className="space-y-2" aria-label="Smart move matches">
          {around.map((item) => (
            <li key={item.side} className="rounded-md border border-border px-2.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-foreground-muted">
                  {item.side === 'previous' ? 'From' : 'To'} {item.slide.title}
                </span>
                {item.match ? (
                  <span
                    className={cn(
                      'shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium',
                      item.match.reason === 'linked'
                        ? 'bg-surface-muted text-foreground'
                        : 'bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-accent-text',
                    )}
                  >
                    {REASONS[item.match.reason]}
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs text-foreground">
                {!item.smartMove
                  ? `${item.side === 'previous' ? 'This slide' : item.slide.title} enters with ${item.transitionLabel}. Choose Smart move in Transition to morph layers.`
                  : item.match
                    ? `Morphs ${item.side === 'previous' ? 'from' : 'into'} ${item.match.node.name}`
                    : item.side === 'previous'
                      ? 'No match: fades in'
                      : 'No match: fades out'}
              </p>
            </li>
          ))}
        </ul>
      )}

      <Collapsible open={open} onOpenChange={setAdvanced}>
        <CollapsibleTrigger
          disabled={anyManual}
          className="self-start text-[11px] font-medium text-foreground-muted underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:no-underline disabled:hover:text-foreground-muted"
        >
          {anyManual
            ? 'Link layers manually'
            : open
              ? 'Hide manual linking'
              : 'Link layers manually'}
        </CollapsibleTrigger>
        <CollapsiblePanel className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-(--ease-out) data-starting-style:h-0 data-ending-style:h-0">
          <div className="space-y-2 pt-2">
            {node.continuityId ? (
              <>
                <p className={panelStyles.helper}>
                  {linkedTo.length > 0
                    ? `Linked to ${linkedTo.map((item) => `${item.slide.title} · ${item.node.name}`).join(', ')}`
                    : 'Linked, with no matching layer on another slide'}
                </p>
                <Button type="button" size="sm" variant="outline" onClick={onUnlink}>
                  <Link size={13} weight="Outline" />
                  Unlink
                </Button>
              </>
            ) : targets.length > 0 ? (
              <>
                <p className="flex items-center gap-1 text-xs text-foreground-muted">
                  Link to a layer on another slide
                  <HelpTip label="Linking layers">
                    <p>
                      A link always pairs two layers, even when they don&apos;t match
                      automatically.
                    </p>
                  </HelpTip>
                </p>
                <Select
                  value={targetId || undefined}
                  onValueChange={(value) => setTargetId(value ?? '')}
                >
                  <SelectTrigger
                    aria-label="Layer to link on another slide"
                    className="h-9 text-xs"
                  >
                    <SelectValue placeholder="Choose a layer" />
                  </SelectTrigger>
                  <SelectContent>
                    {targets.map((item) => (
                      <SelectItem key={item.node.id} value={item.node.id}>
                        {item.slide.title} · {item.node.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!targetId}
                  onClick={() => {
                    onLink(targetId)
                    setTargetId('')
                  }}
                >
                  <Link size={13} weight="Outline" />
                  Link layers
                </Button>
              </>
            ) : (
              <p className={panelStyles.helper}>No layers on other slides to link.</p>
            )}
          </div>
        </CollapsiblePanel>
      </Collapsible>
    </PanelSection>
  )
}
