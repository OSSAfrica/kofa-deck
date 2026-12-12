'use client'

import {
  ArrowLeft,
  Bold,
  Italic,
  Play,
  Presentation,
  Redo,
  Shapes3,
  TextTool,
  Undo,
  Underline,
} from 'reicon-react'
import {
  applyRunStyle,
  commitHistory,
  createHistory,
  findFont,
  fontRegistry,
  moveNode,
  redoHistory,
  nearestWeight,
  primaryFamily,
  rangeStyleValue,
  rendererFixture,
  resizeNode,
  spliceRichText,
  undoHistory,
  updateTextStyle,
  type History,
  type HistoryCommitOptions,
  type PresentationDocument,
  type SceneNode,
  type TextNode,
  type TextRunStylePatch,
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
import { DomText } from '@/components/editor/text-renderers'
import { useWorkspaceStore } from '@/state/workspace-store'
import { SlideRail } from './slide-rail'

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
  const [textSelection, setTextSelection] = useState({
    nodeId: '',
    start: 0,
    end: 0,
  })
  const slide =
    document.slides.find((item) => item.id === selectedSlideId) ?? document.slides[0]!
  const nodes = slide.root
  const selectedNode = nodes.find((node) => node.id === selectedNodeId)
  const selectedTextNode = selectedNode?.type === 'text' ? selectedNode : null
  const currentTextSelection =
    selectedTextNode && textSelection.nodeId === selectedTextNode.id
      ? textSelection
      : { nodeId: selectedTextNode?.id ?? '', start: 0, end: 0 }
  const hasTextSelection = currentTextSelection.end > currentTextSelection.start
  const selectedFontFamily = selectedTextNode
    ? hasTextSelection
      ? rangeStyleValue(
          selectedTextNode.text,
          selectedTextNode.runs ?? [],
          selectedTextNode.typography,
          selectedTextNode.fill,
          currentTextSelection.start,
          currentTextSelection.end,
          'fontFamily',
        )
      : selectedTextNode.typography.fontFamily
    : ''
  const selectedFontWeight =
    selectedTextNode && hasTextSelection
      ? rangeStyleValue(
          selectedTextNode.text,
          selectedTextNode.runs ?? [],
          selectedTextNode.typography,
          selectedTextNode.fill,
          currentTextSelection.start,
          currentTextSelection.end,
          'fontWeight',
        )
      : (selectedTextNode?.typography.fontWeight ?? 400)
  const selectedFontStyle =
    selectedTextNode && hasTextSelection
      ? rangeStyleValue(
          selectedTextNode.text,
          selectedTextNode.runs ?? [],
          selectedTextNode.typography,
          selectedTextNode.fill,
          currentTextSelection.start,
          currentTextSelection.end,
          'fontStyle',
        )
      : 'normal'
  const selectedUnderline =
    selectedTextNode && hasTextSelection
      ? rangeStyleValue(
          selectedTextNode.text,
          selectedTextNode.runs ?? [],
          selectedTextNode.typography,
          selectedTextNode.fill,
          currentTextSelection.start,
          currentTextSelection.end,
          'underline',
        )
      : false
  const selectedTextFill =
    selectedTextNode && hasTextSelection
      ? rangeStyleValue(
          selectedTextNode.text,
          selectedTextNode.runs ?? [],
          selectedTextNode.typography,
          selectedTextNode.fill,
          currentTextSelection.start,
          currentTextSelection.end,
          'fill',
        )
      : (selectedTextNode?.fill ?? '#282925')
  const isBold = typeof selectedFontWeight === 'number' && selectedFontWeight >= 600
  const isItalic = selectedFontStyle === 'italic'
  const isUnderlined = selectedUnderline === true
  const selectedFont =
    typeof selectedFontFamily === 'string' ? findFont(selectedFontFamily) : undefined
  const fontWeightNormal = selectedFont ? nearestWeight(selectedFont, 400) : 400
  const fontWeightBold = selectedFont ? nearestWeight(selectedFont, 700) : 700
  const fontFamilyValue =
    selectedFontFamily === 'mixed' ? '__mixed__' : selectedFontFamily
  const customFontFamily =
    typeof selectedFontFamily === 'string' && !selectedFont ? selectedFontFamily : null
  const colorValue =
    typeof selectedTextFill === 'string' && /^#[\da-f]{6}$/i.test(selectedTextFill)
      ? selectedTextFill
      : '#282925'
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

  const recordTextSelection = (nodeId: string, start: number, end: number) => {
    const next = { nodeId, start, end }
    setTextSelection(next)
  }

  const applyTextStyle = (patch: TextRunStylePatch) => {
    if (!selectedTextNode || !hasTextSelection) return

    const { start, end } = currentTextSelection
    editGroup.current = false
    commitDocument((current) =>
      updateTextNode(current, selectedTextNode.id, (node) => ({
        ...node,
        runs: applyRunStyle(node.text, node.runs ?? [], start, end, patch),
      })),
    )
  }

  const updateSelectedText = (
    text: string,
    selectionStart: number,
    selectionEnd: number,
  ) => {
    if (!selectedTextNode) return

    const nodeId = selectedTextNode.id
    commitEdit((current) =>
      updateTextNode(current, nodeId, (node) => {
        const change = findTextChange(node.text, text)
        const updated = spliceRichText(
          node.text,
          node.runs ?? [],
          change.start,
          change.deleteCount,
          change.insert,
        )
        return withTextState(node, updated.text, updated.runs)
      }),
    )
    recordTextSelection(nodeId, selectionStart, selectionEnd)
  }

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
        <SlideRail
          slides={document.slides}
          selectedSlideId={slide.id}
          onSelectSlide={selectSlide}
          onAddSlide={addSlide}
        />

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
                            ) : node.type === 'shape' ? (
                              <div
                                className="h-full w-full"
                                style={{
                                  background: node.fill,
                                  borderRadius: node.style?.borderRadius ?? 0,
                                }}
                              />
                            ) : null}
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
                        onSelect={(event) =>
                          recordTextSelection(
                            selectedNode.id,
                            event.currentTarget.selectionStart,
                            event.currentTarget.selectionEnd,
                          )
                        }
                        onChange={(event) =>
                          updateSelectedText(
                            event.currentTarget.value,
                            event.currentTarget.selectionStart,
                            event.currentTarget.selectionEnd,
                          )
                        }
                      />
                    </label>
                    <div
                      className="mt-3 flex items-center gap-1"
                      role="group"
                      aria-label="Text formatting"
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className={`size-7 ${isBold ? 'bg-[var(--surface-muted)] text-[var(--foreground)]' : ''}`}
                        aria-label="Bold"
                        aria-pressed={selectedFontWeight === 'mixed' ? 'mixed' : isBold}
                        disabled={!hasTextSelection}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() =>
                          applyTextStyle({
                            fontWeight: isBold ? fontWeightNormal : fontWeightBold,
                          })
                        }
                      >
                        <Bold size={14} weight={isBold ? 'Filled' : 'Outline'} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className={`size-7 ${isItalic ? 'bg-[var(--surface-muted)] text-[var(--foreground)]' : ''}`}
                        aria-label="Italic"
                        aria-pressed={
                          selectedFontStyle === 'mixed' ? 'mixed' : isItalic
                        }
                        disabled={!hasTextSelection}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() =>
                          applyTextStyle({
                            fontStyle: isItalic ? 'normal' : 'italic',
                          })
                        }
                      >
                        <Italic size={14} weight={isItalic ? 'Filled' : 'Outline'} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className={`size-7 ${isUnderlined ? 'bg-[var(--surface-muted)] text-[var(--foreground)]' : ''}`}
                        aria-label="Underline"
                        aria-pressed={
                          selectedUnderline === 'mixed' ? 'mixed' : isUnderlined
                        }
                        disabled={!hasTextSelection}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => applyTextStyle({ underline: !isUnderlined })}
                      >
                        <Underline
                          size={14}
                          weight={isUnderlined ? 'Filled' : 'Outline'}
                        />
                      </Button>
                      <label className="ml-auto flex shrink-0 items-center">
                        <span className="sr-only">Text color</span>
                        <Input
                          aria-label={
                            selectedTextFill === 'mixed'
                              ? 'Text color, mixed selection'
                              : 'Text color'
                          }
                          type="color"
                          className="size-7 cursor-pointer p-1"
                          value={colorValue}
                          disabled={!hasTextSelection}
                          onFocus={() => {
                            editGroup.current = false
                          }}
                          onChange={(event) =>
                            applyTextStyle({ fill: event.currentTarget.value })
                          }
                        />
                      </label>
                      <label>
                        <span className="sr-only">Font family</span>
                        <select
                          aria-label="Font family"
                          className="h-7 max-w-24 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[10px] text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-50"
                          value={fontFamilyValue}
                          disabled={!hasTextSelection}
                          onFocus={() => {
                            editGroup.current = false
                          }}
                          onChange={(event) =>
                            applyTextStyle({ fontFamily: event.currentTarget.value })
                          }
                        >
                          {selectedFontFamily === 'mixed' ? (
                            <option value="__mixed__">Mixed fonts</option>
                          ) : null}
                          {customFontFamily ? (
                            <option value={customFontFamily}>
                              {primaryFamily(customFontFamily)}
                            </option>
                          ) : null}
                          {fontRegistry.map((font) => (
                            <option key={font.id} value={font.stack}>
                              {font.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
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

function updateTextNode(
  document: PresentationDocument,
  nodeId: string,
  update: (node: TextNode) => TextNode,
): PresentationDocument {
  let changed = false
  const slides = document.slides.map((slide) => {
    let slideChanged = false
    const root = slide.root.map((node) => {
      if (node.type !== 'text' || node.id !== nodeId) return node

      const next = update(node)
      if (next !== node) {
        changed = true
        slideChanged = true
      }
      return next
    })
    return slideChanged ? { ...slide, root } : slide
  })

  return changed ? { ...document, slides } : document
}

function withTextState(node: TextNode, text: string, runs: TextNode['runs']) {
  if (runs?.length) return { ...node, text, runs }

  const { runs: _runs, ...plainNode } = node
  return { ...plainNode, text }
}

function findTextChange(previous: string, next: string) {
  let start = 0
  while (
    start < previous.length &&
    start < next.length &&
    previous[start] === next[start]
  )
    start += 1

  let previousEnd = previous.length
  let nextEnd = next.length
  while (
    previousEnd > start &&
    nextEnd > start &&
    previous[previousEnd - 1] === next[nextEnd - 1]
  ) {
    previousEnd -= 1
    nextEnd -= 1
  }

  return {
    start,
    deleteCount: previousEnd - start,
    insert: next.slice(start, nextEnd),
  }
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
