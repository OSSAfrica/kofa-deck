'use client'

import {
  ArrowLeft,
  Play,
  Plus,
  Presentation,
  Redo,
  Shapes3,
  TextTool,
  Undo,
} from 'reicon-react'
import {
  commitHistory,
  createHistory,
  moveNode,
  redoHistory,
  rendererFixture,
  resizeNode,
  undoHistory,
  updateText,
  updateTextStyle,
  type History,
  type HistoryCommitOptions,
  type PresentationDocument,
  type SceneNode,
} from '@kofa/engine'
import { useMeasure } from '@uidotdev/usehooks'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import { DomText, SvgText } from '@/components/editor/text-renderers'
import { useWorkspaceStore } from '@/state/workspace-store'

export function WorkspaceEditor({
  document,
  setDocument,
}: {
  document: PresentationDocument
  setDocument: (
    update: (document: PresentationDocument) => PresentationDocument,
  ) => void
}) {
  const selectedSlideId = useWorkspaceStore((state) => state.selectedSlideId)
  const selectedNodeId = useWorkspaceStore((state) => state.selectedNodeId)
  const viewport = useWorkspaceStore((state) => state.viewport)
  const selectSlide = useWorkspaceStore((state) => state.selectSlide)
  const selectNode = useWorkspaceStore((state) => state.selectNode)
  const setViewport = useWorkspaceStore((state) => state.setViewport)
  const [stageRef, stageSize] = useMeasure<HTMLDivElement>()
  const [history, setHistory] = useState(() => createHistory(document))
  const historyRef = useRef(history)
  const documentRef = useRef(document)
  const editGroup = useRef(false)
  const slide =
    document.slides.find((item) => item.id === selectedSlideId) ?? document.slides[0]!
  const nodes = slide.root
  const selectedNode = nodes.find((node) => node.id === selectedNodeId)
  const stageWidth = stageSize.width ?? 640
  const stageHeight = stageSize.height ?? 360
  const widthForHeight = stageHeight * (document.format.width / document.format.height)
  const canvasWidth = Math.floor(
    Math.max(0, Math.min(document.format.width, stageWidth, widthForHeight)),
  )
  const commitDocument = useCallback(
    (
      update: (current: PresentationDocument) => PresentationDocument,
      options: HistoryCommitOptions = {},
    ) => {
      const current = documentRef.current
      const next = update(current)
      if (next === current) return false

      documentRef.current = next
      const nextHistory = commitHistory(historyRef.current, next, options)
      historyRef.current = nextHistory
      setHistory(nextHistory)
      setDocument(() => next)
      return true
    },
    [setDocument],
  )
  const commitEdit = useCallback(
    (update: (current: PresentationDocument) => PresentationDocument) => {
      const committed = commitDocument(update, {
        mode: editGroup.current ? 'replace' : 'push',
      })
      if (committed) editGroup.current = true
    },
    [commitDocument],
  )

  const restoreHistory = useCallback(
    (
      transition: (
        value: History<PresentationDocument>,
      ) => History<PresentationDocument>,
    ) => {
      const nextHistory = transition(historyRef.current)
      if (nextHistory === historyRef.current) return

      historyRef.current = nextHistory
      documentRef.current = nextHistory.present
      setHistory(nextHistory)
      setDocument(() => nextHistory.present)

      if (!nextHistory.present.slides.some((item) => item.id === selectedSlideId)) {
        selectSlide(nextHistory.present.slides[0]!.id)
      } else if (
        selectedNodeId &&
        !nextHistory.present.slides
          .find((item) => item.id === selectedSlideId)
          ?.root.some((node) => node.id === selectedNodeId)
      ) {
        selectNode(null)
      }
    },
    [selectNode, selectSlide, selectedNodeId, selectedSlideId, setDocument],
  )
  const undo = useCallback(() => restoreHistory(undoHistory), [restoreHistory])
  const redo = useCallback(() => restoreHistory(redoHistory), [restoreHistory])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement)
      ) {
        return
      }

      const key = event.key.toLowerCase()
      if (key === 'z' && event.shiftKey) {
        event.preventDefault()
        redo()
      } else if (key === 'z') {
        event.preventDefault()
        undo()
      } else if (key === 'y') {
        event.preventDefault()
        redo()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [redo, undo])

  const boxes = useMemo(
    () =>
      Object.fromEntries(
        nodes.map(({ id, transform }) => [
          id,
          {
            x: transform.x,
            y: transform.y,
            width: transform.width,
            height: transform.height,
          },
        ]),
      ),
    [nodes],
  )

  useEffect(() => {
    setViewport({ x: 0, y: 0, zoom: canvasWidth / document.format.width })
  }, [canvasWidth, document.format.width, setViewport])

  const addSlide = () => {
    const nextSlide = {
      id: crypto.randomUUID(),
      title: `Slide ${document.slides.length + 1}`,
      background: '#fbfaf7',
      root: [] as SceneNode[],
    }
    commitDocument((current) => ({
      ...current,
      slides: [...current.slides, nextSlide],
    }))
    selectSlide(nextSlide.id)
  }

  const addNode = (type: 'text' | 'shape') => {
    const id = crypto.randomUUID()
    const node: SceneNode =
      type === 'text'
        ? {
            id,
            type,
            name: 'New text',
            text: 'Add your idea',
            fill: '#282925',
            visible: true,
            locked: false,
            transform: {
              x: 120,
              y: 150,
              width: 420,
              height: 120,
              rotation: 0,
              opacity: 1,
              zIndex: nodes.length,
            },
            typography: {
              fontFamily: 'Georgia, serif',
              fontSize: 56,
              fontWeight: 400,
              lineHeight: 1.1,
              letterSpacing: 0,
              textAlign: 'left',
              wrap: true,
            },
          }
        : {
            id,
            type,
            name: 'Warm shape',
            fill: '#d5a17f',
            visible: true,
            locked: false,
            transform: {
              x: 150,
              y: 160,
              width: 240,
              height: 140,
              rotation: 0,
              opacity: 1,
              zIndex: nodes.length,
            },
          }

    commitDocument((current) => ({
      ...current,
      slides: current.slides.map((item) =>
        item.id === slide.id ? { ...item, root: [...item.root, node] } : item,
      ),
    }))
    selectNode(id)
  }

  const updateGeometry = (key: 'x' | 'y' | 'width' | 'height', value: number) => {
    if (!selectedNode || !Number.isFinite(value)) return

    commitEdit((current) =>
      key === 'x' || key === 'y'
        ? moveNode(current, selectedNode.id, {
            x: key === 'x' ? value : selectedNode.transform.x,
            y: key === 'y' ? value : selectedNode.transform.y,
          })
        : resizeNode(current, selectedNode.id, {
            width: key === 'width' ? value : selectedNode.transform.width,
            height: key === 'height' ? value : selectedNode.transform.height,
          }),
    )
  }

  const updateNodeBoxes = (nextBoxes: typeof boxes) => {
    const changedNode = nodes.find((node) => {
      const next = nextBoxes[node.id]
      return (
        next &&
        (next.x !== node.transform.x ||
          next.y !== node.transform.y ||
          next.width !== node.transform.width ||
          next.height !== node.transform.height)
      )
    })
    if (!changedNode) return

    const next = nextBoxes[changedNode.id]!
    commitDocument((current) =>
      resizeNode(
        moveNode(current, changedNode.id, { x: next.x, y: next.y }),
        changedNode.id,
        { width: next.width, height: next.height },
      ),
    )
  }

  return (
    <main className="flex h-svh min-h-[520px] flex-col overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      <header className="grid h-14 shrink-0 grid-cols-[minmax(220px,1fr)_auto_minmax(220px,1fr)] items-center border-b border-[var(--border)] bg-[var(--surface)] px-4 max-[760px]:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 items-center gap-3">
          <Button asChild variant="ghost" size="icon" aria-label="Back to the lab">
            <a href="/">
              <ArrowLeft size={17} weight="Outline" />
            </a>
          </Button>
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-[var(--foreground)] text-[var(--background)]">
            <Presentation size={16} weight="Filled" />
          </span>
          <Input
            aria-label="Presentation title"
            className="h-8 min-w-24 max-w-56 border-transparent bg-transparent px-2 text-sm shadow-none hover:border-[var(--border)] focus-visible:border-[var(--border)]"
            value={document.title}
            onFocus={() => {
              editGroup.current = false
            }}
            onBlur={() => {
              editGroup.current = false
            }}
            onChange={(event) =>
              commitEdit((current) => ({ ...current, title: event.target.value }))
            }
          />
          <span className="hidden rounded-full border border-[var(--border)] px-2 py-1 font-mono text-[9px] text-[var(--foreground-faint)] xl:inline-flex">
            PROTOTYPE
          </span>
        </div>

        <nav
          aria-label="Insert elements"
          className="flex h-full items-center gap-1 max-[760px]:hidden"
        >
          <Button variant="ghost" size="sm" onClick={() => addNode('text')}>
            <TextTool size={16} weight="Outline" />
            Text
          </Button>
          <Button variant="ghost" size="sm" onClick={() => addNode('shape')}>
            <Shapes3 size={16} weight="Outline" />
            Shape
          </Button>
        </nav>

        <div className="flex min-w-0 items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            disabled={history.past.length === 0}
            aria-label="Undo"
            title="Undo (Ctrl/⌘ Z)"
            onClick={undo}
          >
            <Undo size={16} weight="Outline" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={history.future.length === 0}
            aria-label="Redo"
            title="Redo (Ctrl/⌘ Shift Z)"
            onClick={redo}
          >
            <Redo size={16} weight="Outline" />
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href="/renderer-lab">Engine lab</a>
          </Button>
          <Button variant="outline" size="icon" disabled aria-label="Present">
            <Play size={15} weight="Filled" />
          </Button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[208px_minmax(0,1fr)_276px] max-[1120px]:grid-cols-[180px_minmax(0,1fr)] max-[1120px]:[&>aside:last-of-type]:hidden max-[760px]:grid-cols-1 max-[760px]:[&>aside:first-of-type]:hidden">
        <aside className="flex min-h-0 flex-col border-r border-[var(--border)] bg-[var(--surface)]">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border)] px-4">
            <h2 className="text-xs font-semibold">Slides</h2>
            <span className="font-mono text-[10px] text-[var(--foreground-faint)]">
              {String(document.slides.length).padStart(2, '0')}
            </span>
          </div>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
            {document.slides.map((item, index) => (
              <button
                key={item.id}
                aria-label={`Select slide ${index + 1}: ${item.title}`}
                aria-pressed={item.id === slide.id}
                onClick={() => selectSlide(item.id)}
                className={`group w-full rounded-md p-1.5 text-left transition-colors ${item.id === slide.id ? 'bg-[var(--surface-muted)]' : 'hover:bg-[var(--surface-muted)]/70'}`}
              >
                <SlideThumbnail slide={item} />
                <span className="mt-1.5 flex items-center gap-2 px-1 text-[10px]">
                  <span className="font-mono text-[var(--foreground-faint)]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="truncate text-[var(--foreground-muted)]">
                    {item.title}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <div className="border-t border-[var(--border)] p-3">
            <Button variant="outline" size="sm" className="w-full" onClick={addSlide}>
              <Plus size={15} weight="Outline" />
              Add slide
            </Button>
          </div>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-col" aria-label="Slide editor">
          <div className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--border)] px-4">
            <span className="text-xs font-medium">{slide.title}</span>
            <span className="text-[10px] text-[var(--foreground-faint)]">
              {document.format.width} × {document.format.height}
            </span>
            <span className="ml-auto font-mono text-[10px] text-[var(--foreground-muted)]">
              {Math.round(viewport.zoom * 100)}%
            </span>
          </div>

          <CanvasRoot
            className="presentation-canvas flex min-h-0 flex-1 flex-col"
            boxes={boxes}
            viewport={viewport}
            onBoxesChange={updateNodeBoxes}
            onViewportChange={setViewport}
          >
            <div className="relative min-h-0 flex-1 overflow-hidden bg-[var(--surface-muted)]">
              <div ref={stageRef} className="absolute inset-8 grid place-items-center">
                <CanvasFrame
                  className="aspect-video max-w-full border border-black/5 shadow-sm"
                  style={{ width: canvasWidth, background: slide.background }}
                  onClick={(event) => {
                    if (event.target === event.currentTarget) selectNode(null)
                  }}
                >
                  <CanvasWorld
                    className="h-[540px] w-[960px] origin-top-left"
                    onClick={(event) => {
                      if (event.target === event.currentTarget) selectNode(null)
                    }}
                  >
                    {nodes
                      .filter((node) => node.visible)
                      .map((node) => (
                        <CanvasBox
                          key={node.id}
                          id={node.id}
                          style={{
                            zIndex: node.transform.zIndex,
                            opacity: node.transform.opacity,
                          }}
                          className={
                            selectedNodeId === node.id
                              ? 'cursor-move outline outline-1 outline-[var(--accent)]'
                              : 'cursor-default'
                          }
                        >
                          <div
                            className="h-full w-full"
                            onPointerDown={() => selectNode(node.id)}
                          >
                            {node.type === 'text' ? (
                              <DomText node={node} />
                            ) : (
                              <div
                                className="h-full w-full"
                                style={{
                                  background: node.fill,
                                  borderRadius: node.style?.borderRadius ?? 0,
                                }}
                              />
                            )}
                          </div>
                          {selectedNodeId === node.id && (
                            <CanvasHandle
                              id={node.id}
                              edge="se"
                              aria-label={`Resize ${node.name} from the bottom right`}
                              onPointerDown={(event) => event.stopPropagation()}
                              className="absolute -bottom-1.5 -right-1.5 size-3 rounded-sm border border-white bg-[var(--accent)] shadow"
                            />
                          )}
                        </CanvasBox>
                      ))}
                  </CanvasWorld>
                </CanvasFrame>
              </div>
            </div>
          </CanvasRoot>
        </section>

        <aside className="flex min-h-0 flex-col border-l border-[var(--border)] bg-[var(--surface)]">
          <div className="flex h-12 shrink-0 items-center border-b border-[var(--border)] px-4">
            <h2 className="text-xs font-semibold">{selectedNode?.name ?? 'Slide'}</h2>
            <span className="ml-auto font-mono text-[9px] uppercase tracking-wide text-[var(--foreground-faint)]">
              {selectedNode?.type ?? 'Canvas'}
            </span>
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
            {selectedNode ? (
              <>
                <section aria-labelledby="geometry-heading">
                  <h3
                    id="geometry-heading"
                    className="mb-3 text-[10px] font-semibold uppercase tracking-[.12em] text-[var(--foreground-faint)]"
                  >
                    Position and size
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    {(['x', 'y', 'width', 'height'] as const).map((key) => (
                      <label
                        key={key}
                        className="space-y-1 text-[10px] capitalize text-[var(--foreground-muted)]"
                      >
                        <span>{key}</span>
                        <Input
                          type="number"
                          min={key === 'width' || key === 'height' ? 1 : undefined}
                          value={Math.round(selectedNode.transform[key])}
                          onFocus={() => {
                            editGroup.current = false
                          }}
                          onBlur={() => {
                            editGroup.current = false
                          }}
                          onChange={(event) =>
                            updateGeometry(key, Number(event.target.value))
                          }
                        />
                      </label>
                    ))}
                  </div>
                </section>

                {selectedNode.type === 'text' && (
                  <section
                    className="border-t border-[var(--border)] pt-4"
                    aria-labelledby="text-heading"
                  >
                    <h3
                      id="text-heading"
                      className="mb-3 text-[10px] font-semibold uppercase tracking-[.12em] text-[var(--foreground-faint)]"
                    >
                      Text
                    </h3>
                    <label className="space-y-1 text-[10px] text-[var(--foreground-muted)]">
                      <span>Content</span>
                      <Textarea
                        value={selectedNode.text}
                        onFocus={() => {
                          editGroup.current = false
                        }}
                        onBlur={() => {
                          editGroup.current = false
                        }}
                        onChange={(event) =>
                          commitEdit((current) =>
                            updateText(current, selectedNode.id, event.target.value),
                          )
                        }
                      />
                    </label>
                    <label className="mt-3 block space-y-1 text-[10px] text-[var(--foreground-muted)]">
                      <span>Font size</span>
                      <Input
                        type="number"
                        min={1}
                        value={selectedNode.typography.fontSize}
                        onFocus={() => {
                          editGroup.current = false
                        }}
                        onBlur={() => {
                          editGroup.current = false
                        }}
                        onChange={(event) =>
                          commitEdit((current) =>
                            updateTextStyle(current, selectedNode.id, {
                              fontSize: Number(event.target.value),
                            }),
                          )
                        }
                      />
                    </label>
                  </section>
                )}
              </>
            ) : (
              <section aria-labelledby="background-heading">
                <h3
                  id="background-heading"
                  className="mb-3 text-[10px] font-semibold uppercase tracking-[.12em] text-[var(--foreground-faint)]"
                >
                  Background
                </h3>
                <label className="flex items-center justify-between text-xs text-[var(--foreground-muted)]">
                  <span>Slide color</span>
                  <Input
                    aria-label="Slide background color"
                    type="color"
                    className="h-9 w-12 cursor-pointer p-1"
                    value={slide.background}
                    onFocus={() => {
                      editGroup.current = false
                    }}
                    onBlur={() => {
                      editGroup.current = false
                    }}
                    onChange={(event) =>
                      commitEdit((current) => ({
                        ...current,
                        slides: current.slides.map((item) =>
                          item.id === slide.id
                            ? { ...item, background: event.target.value }
                            : item,
                        ),
                      }))
                    }
                  />
                </label>
              </section>
            )}

            <section
              className="border-t border-[var(--border)] pt-4"
              aria-labelledby="layers-heading"
            >
              <h3
                id="layers-heading"
                className="mb-2 text-[10px] font-semibold uppercase tracking-[.12em] text-[var(--foreground-faint)]"
              >
                Layers <span className="ml-1 font-mono">{nodes.length}</span>
              </h3>
              <div className="space-y-1">
                {[...nodes].reverse().map((node) => (
                  <LayerRow
                    key={node.id}
                    node={node}
                    selected={selectedNodeId === node.id}
                    onClick={() => selectNode(node.id)}
                  />
                ))}
                {nodes.length === 0 && (
                  <p className="py-2 text-[10px] text-[var(--foreground-faint)]">
                    Add text or a shape to start this slide.
                  </p>
                )}
              </div>
            </section>
          </div>
        </aside>
      </div>
    </main>
  )
}

function SlideThumbnail({ slide }: { slide: PresentationDocument['slides'][number] }) {
  return (
    <svg
      viewBox="0 0 960 540"
      aria-hidden="true"
      className="block aspect-video w-full overflow-hidden rounded-sm border border-[var(--border)]"
      style={{ background: slide.background }}
    >
      {slide.root.map((node) =>
        node.type === 'text' ? (
          <SvgText key={node.id} node={node} />
        ) : (
          <rect
            key={node.id}
            x={node.transform.x}
            y={node.transform.y}
            width={node.transform.width}
            height={node.transform.height}
            fill={node.fill}
            opacity={node.transform.opacity}
            rx={node.style?.borderRadius === '50%' ? node.transform.width / 2 : 0}
          />
        ),
      )}
    </svg>
  )
}

function LayerRow({
  node,
  selected,
  onClick,
}: {
  node: SceneNode
  selected: boolean
  onClick: () => void
}) {
  const Icon = node.type === 'text' ? TextTool : Shapes3

  return (
    <button
      aria-pressed={selected}
      onClick={onClick}
      className={`flex h-8 w-full items-center gap-2 rounded px-2 text-left text-[10px] transition-colors ${selected ? 'bg-[#f1e7e0] text-[#864a36]' : 'text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)]'}`}
    >
      <Icon size={14} weight={selected ? 'Filled' : 'Outline'} />
      <span className="truncate">{node.name}</span>
    </button>
  )
}

export function createWorkspaceDocument() {
  return rendererFixture
}
