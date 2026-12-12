import { createFileRoute } from '@tanstack/react-router'
import {
  rendererFixture,
  moveNode,
  resizeNode,
  updateText,
  updateTextStyle,
  type PresentationDocument,
} from '@kofa/engine'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  CanvasBox,
  CanvasFrame,
  CanvasHandle,
  CanvasRoot,
  CanvasWorld,
} from '@/components/editor/canvas-behavior'
import { DomText, SvgText, TextLayoutSummary } from '@/components/editor/text-renderers'

export const Route = createFileRoute('/renderer-lab')({ component: RendererLab })

function RendererLab() {
  const [document, setDocument] = useState<PresentationDocument>(rendererFixture)
  const [selected, setSelected] = useState<string | null>(null)
  const [mode, setMode] = useState<'dom' | 'svg'>('dom')
  const [viewport, setViewport] = useState({ x: 0, y: 0, zoom: 1 })
  const nodes = document.slides[0]!.root
  const node = nodes.find((item) => item.id === selected)
  const boxes = Object.fromEntries(
    nodes.map(({ id, transform }) => [
      id,
      {
        x: transform.x,
        y: transform.y,
        width: transform.width,
        height: transform.height,
      },
    ]),
  )
  const update = (key: 'x' | 'y' | 'width' | 'height', value: number) => {
    if (!node) return

    setDocument((current) =>
      key === 'x' || key === 'y'
        ? moveNode(current, node.id, {
            x: key === 'x' ? value : node.transform.x,
            y: key === 'y' ? value : node.transform.y,
          })
        : resizeNode(current, node.id, {
            width: key === 'width' ? value : node.transform.width,
            height: key === 'height' ? value : node.transform.height,
          }),
    )
  }

  return (
    <main className="min-h-screen bg-[var(--background)] p-6 text-[var(--foreground)] md:p-10">
      <a href="/" className="text-xs text-[var(--foreground-muted)]">
        ← Kofa Deck · Creative Engine Lab
      </a>
      <div className="mt-7 flex flex-wrap items-end gap-4">
        <div className="mr-auto">
          <p className="font-mono text-[9px] tracking-[.15em] text-[var(--foreground-faint)]">
            POC-01 · SHARED DOCUMENT MODEL
          </p>
          <h1 className="font-editorial mt-2 text-3xl">Renderer study</h1>
          <p className="mt-1 text-xs text-[var(--foreground-muted)]">
            One scene fixture rendered as DOM or SVG. Geometry commands update the same
            portable document.
          </p>
        </div>
        <div className="flex gap-2">
          {(['dom', 'svg'] as const).map((item) => (
            <Button
              key={item}
              variant={mode === item ? 'default' : 'outline'}
              onClick={() => setMode(item)}
            >
              {item.toUpperCase()}
            </Button>
          ))}
        </div>
      </div>
      <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_270px]">
        <div className="min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-4 md:p-8">
          {mode === 'dom' ? (
            <CanvasRoot
              className="presentation-canvas"
              boxes={boxes}
              onBoxesChange={(nextBoxes) => {
                const changed = nodes.find((item) => {
                  const next = nextBoxes[item.id]
                  return (
                    next &&
                    Object.keys(next).some(
                      (key) =>
                        next[key as keyof typeof next] !==
                        item.transform[key as keyof typeof item.transform],
                    )
                  )
                })
                if (!changed) return
                const next = nextBoxes[changed.id]!
                setDocument((current) =>
                  moveNode(current, changed.id, { x: next.x, y: next.y }),
                )
                setDocument((current) =>
                  resizeNode(current, changed.id, {
                    width: next.width,
                    height: next.height,
                  }),
                )
              }}
              viewport={viewport}
              onViewportChange={setViewport}
            >
              <CanvasFrame
                className="mx-auto aspect-video w-full max-w-[960px] bg-[var(--surface)] shadow-sm"
                style={{ background: document.slides[0]!.background }}
              >
                <CanvasWorld
                  className="h-[540px] w-[960px] origin-top-left"
                  onClick={(event) => {
                    if (event.target === event.currentTarget) setSelected(null)
                  }}
                >
                  {nodes
                    .filter((item) => item.visible)
                    .map((item) => (
                      <CanvasBox
                        key={item.id}
                        id={item.id}
                        style={{
                          zIndex: item.transform.zIndex,
                          opacity: item.transform.opacity,
                        }}
                        className={`${selected === item.id ? 'cursor-move outline outline-1 outline-[var(--accent)]' : 'cursor-default'}`}
                      >
                        <div
                          className="h-full w-full"
                          onPointerDown={() => setSelected(item.id)}
                        >
                          {item.type === 'text' ? (
                            <DomText node={item} />
                          ) : item.type === 'shape' ? (
                            <div
                              className="h-full w-full"
                              style={{
                                background: item.fill,
                                borderRadius: item.style?.borderRadius ?? 0,
                                opacity: item.transform.opacity,
                              }}
                            />
                          ) : null}
                        </div>
                        {selected === item.id && (
                          <CanvasHandle
                            id={item.id}
                            edge="se"
                            aria-label={`Resize ${item.name} from the bottom right`}
                            onPointerDown={(event) => event.stopPropagation()}
                            className="absolute -bottom-1.5 -right-1.5 size-3 rounded-sm border border-white bg-[var(--accent)] shadow"
                          />
                        )}
                      </CanvasBox>
                    ))}
                </CanvasWorld>
              </CanvasFrame>
            </CanvasRoot>
          ) : (
            <div
              className="mx-auto aspect-video w-full max-w-[960px] overflow-hidden shadow-sm"
              style={{ background: document.slides[0]!.background }}
            >
              <svg viewBox="0 0 960 540" className="block h-full w-full">
                {nodes
                  .filter((item) => item.visible)
                  .map((item) => (
                    <g
                      key={item.id}
                      onClick={() => setSelected(item.id)}
                      className={
                        selected === item.id ? 'cursor-move' : 'cursor-default'
                      }
                    >
                      <SvgNode node={item} selected={selected === item.id} />
                    </g>
                  ))}
              </svg>
            </div>
          )}
          <p className="mt-3 text-[10px] text-[var(--foreground-faint)]">
            Select and drag objects. Drag empty canvas to pan, scroll to pan, and use
            Control or Command with the wheel to zoom. Focus the canvas for +, − and 0.
          </p>
          {mode === 'dom' && (
            <div className="mt-3 flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                aria-label="Zoom out"
                onClick={() =>
                  setViewport((value) => ({
                    ...value,
                    zoom: Math.max(0.1, value.zoom / 1.2),
                  }))
                }
              >
                −
              </Button>
              <span className="min-w-12 text-center font-mono text-[10px] text-[var(--foreground-muted)]">
                {Math.round(viewport.zoom * 100)}%
              </span>
              <Button
                size="sm"
                variant="outline"
                aria-label="Zoom in"
                onClick={() =>
                  setViewport((value) => ({
                    ...value,
                    zoom: Math.min(4, value.zoom * 1.2),
                  }))
                }
              >
                +
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setViewport({ x: 0, y: 0, zoom: 1 })}
              >
                Reset view
              </Button>
            </div>
          )}
        </div>
        <aside className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
          {node ? (
            <>
              <p className="font-mono text-[9px] tracking-[.15em] text-[var(--foreground-faint)]">
                OBJECT GEOMETRY
              </p>
              <label className="mt-4 block text-xs font-medium">{node.name}</label>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {(['x', 'y', 'width', 'height'] as const).map((key) => (
                  <label
                    key={key}
                    className="text-[10px] capitalize text-[var(--foreground-muted)]"
                  >
                    {key}
                    <Input
                      type="number"
                      value={Math.round(node.transform[key])}
                      onChange={(event) => update(key, Number(event.target.value))}
                    />
                  </label>
                ))}
              </div>
              {node.type === 'text' && (
                <div className="mt-5 border-t border-[var(--border)] pt-4">
                  <label className="block text-[10px] text-[var(--foreground-muted)]">
                    Text content
                    <Textarea
                      className="mt-1"
                      value={node.text}
                      onChange={(event) =>
                        setDocument((current) =>
                          updateText(current, node.id, event.target.value),
                        )
                      }
                    />
                  </label>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {(
                      [
                        ['fontSize', 'Font size', 1, 1],
                        ['lineHeight', 'Line height', 0.5, 0.05],
                        ['letterSpacing', 'Letter spacing', -5, 0.1],
                      ] as const
                    ).map(([key, label, min, step]) => (
                      <label
                        key={key}
                        className="text-[10px] text-[var(--foreground-muted)]"
                      >
                        {label}
                        <Input
                          type="number"
                          min={min}
                          step={step}
                          value={node.typography[key]}
                          onChange={(event) =>
                            setDocument((current) =>
                              updateTextStyle(current, node.id, {
                                [key]: Number(event.target.value),
                              }),
                            )
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(['left', 'center', 'right'] as const).map((textAlign) => (
                      <Button
                        key={textAlign}
                        size="sm"
                        variant={
                          node.typography.textAlign === textAlign
                            ? 'default'
                            : 'outline'
                        }
                        aria-label={`Align text ${textAlign}`}
                        onClick={() =>
                          setDocument((current) =>
                            updateTextStyle(current, node.id, { textAlign }),
                          )
                        }
                      >
                        {textAlign}
                      </Button>
                    ))}
                    <Button
                      size="sm"
                      variant={node.typography.wrap ? 'default' : 'outline'}
                      aria-pressed={node.typography.wrap}
                      onClick={() =>
                        setDocument((current) =>
                          updateTextStyle(current, node.id, {
                            wrap: !node.typography.wrap,
                          }),
                        )
                      }
                    >
                      Wrap {node.typography.wrap ? 'on' : 'off'}
                    </Button>
                  </div>
                  <TextLayoutSummary node={node} />
                </div>
              )}
              <div className="mt-5 border-t border-[var(--border)] pt-4">
                <p className="text-[10px] text-[var(--foreground-muted)]">
                  Document v{document.schemaVersion} · {nodes.length} nodes
                </p>
                <Button
                  variant="outline"
                  className="mt-3 w-full"
                  onClick={() => setDocument(rendererFixture)}
                >
                  Reset fixture
                </Button>
              </div>
            </>
          ) : (
            <p className="py-2 text-xs leading-5 text-[var(--foreground-muted)]">
              Select an object to edit its properties.
            </p>
          )}
        </aside>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {nodes.map((item) => (
          <Button
            key={item.id}
            size="sm"
            variant={selected === item.id ? 'default' : 'outline'}
            onClick={() => setSelected(item.id)}
          >
            {item.name}
          </Button>
        ))}
      </div>
    </main>
  )
}

function SvgNode({
  node,
  selected,
}: {
  node: PresentationDocument['slides'][number]['root'][number]
  selected: boolean
}) {
  const { x, y, width, height } = node.transform
  if (node.type === 'text')
    return (
      <>
        <SvgText node={node} />
        {selected && (
          <rect
            x={x}
            y={y}
            width={width}
            height={height}
            fill="none"
            stroke="#a45139"
          />
        )}
      </>
    )
  if (node.type !== 'shape') return null
  return (
    <>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={node.style?.borderRadius === '50%' ? width / 2 : 0}
        fill={node.fill}
      />
      {selected && (
        <rect x={x} y={y} width={width} height={height} fill="none" stroke="#a45139" />
      )}
    </>
  )
}
