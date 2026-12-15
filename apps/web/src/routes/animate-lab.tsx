import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { ArrowLeft } from 'reicon-react'
import {
  findNode,
  rendererFixture,
  type Slide,
  type SlideTransition,
} from '@kofa/engine'
import { SvgScene } from '@/components/editor/svg-scene'
import { useCanvasPreview } from '@/state/animation-preview'
import { AnimatePanel } from '@/components/workspace/panels/animate-panel'
import { TransitionControl } from '@/components/workspace/panels/transition-control'
import { Button } from '@/components/ui/button'
import { SvgFillRect } from '@/lib/fills'
import { useAdvancedSection } from '@/state/advanced-sections'

export const Route = createFileRoute('/animate-lab')({
  head: () => ({ meta: [{ title: 'Kofa Deck · Animate panel lab' }] }),
  component: AnimateLab,
})

/**
 * A harness for the Animate panel (ADR 0012) until the workspace mounts it:
 * click an element on the slide, then choose its animation. It also shows how
 * to wire the panel: pass the slide, the selected node and an update function.
 */
function AnimateLab() {
  const [slide, setSlide] = useState<Slide>(() => ({
    ...rendererFixture.slides[0]!,
    timeline: { tracks: [] },
  }))
  const [selectedId, setSelectedId] = useState<string | null>('headline')
  const selectedNode = selectedId
    ? (findNode(slide.root, selectedId)?.node ?? null)
    : null
  const { width, height } = rendererFixture.format
  const previewFrame = useCanvasPreview(slide)
  const [deckTransition, setDeckTransition] = useState<SlideTransition>()
  const [showTimeline, setShowTimeline] = useAdvancedSection('animate.timeline')

  return (
    <main className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="flex h-14 items-center gap-3 border-b border-border bg-surface px-4">
        <Button asChild variant="ghost" size="icon" aria-label="Back to the lab">
          <Link to="/lab">
            <ArrowLeft size={18} />
          </Link>
        </Button>
        <span className="text-xs text-foreground-muted">
          Creative Engine Lab <span className="px-2 text-foreground-faint">/</span>
          <span className="text-foreground">Animate panel</span>
        </span>
      </header>
      <div className="grid flex-1 grid-cols-[minmax(0,1fr)_300px] max-[860px]:grid-cols-1">
        <section className="grid place-items-center p-8" aria-label="Slide">
          <div className="w-full max-w-3xl overflow-hidden rounded-md border border-border shadow-sm">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="block w-full"
              style={{ aspectRatio: `${width} / ${height}` }}
              role="img"
              aria-label="Slide; click an element to select it"
              onClick={() => setSelectedId(null)}
            >
              <SvgFillRect
                fill={slide.background}
                id={`animate-lab-bg-${slide.id}`}
                width={width}
                height={height}
              />
              <SvgScene
                nodes={(previewFrame ?? slide).root}
                onSelectNode={setSelectedId}
              />
            </svg>
          </div>
        </section>
        <aside className="border-l border-border bg-surface p-4" aria-label="Animate">
          <AnimatePanel
            slide={slide}
            selectedNode={selectedNode}
            showTimeline={showTimeline}
            onShowTimelineChange={setShowTimeline}
            onUpdateSlide={(update) => setSlide(update)}
            onSelectNode={setSelectedId}
          />
          <section
            aria-labelledby="transition-heading"
            className="mt-6 space-y-3 border-t border-border pt-4"
          >
            <h3 id="transition-heading" className="text-xs font-semibold">
              Slide transition
            </h3>
            <TransitionControl
              slide={slide}
              deckTransition={deckTransition}
              onChange={(scope, transition) => {
                if (scope === 'slide')
                  setSlide((current) => ({
                    ...current,
                    transition: transition ?? undefined,
                  }))
                else setDeckTransition(transition ?? undefined)
              }}
            />
          </section>
        </aside>
      </div>
    </main>
  )
}
