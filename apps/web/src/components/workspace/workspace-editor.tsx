'use client'

import {
  ArrowLeft,
  Bold,
  ChevronRight,
  Group,
  Italic,
  Link,
  Layers,
  Play,
  Presentation,
  Redo,
  Shapes3,
  TextTool,
  Undo,
  Underline,
} from 'reicon-react'
import { matchesShortcut } from '@ui-sdk/core'
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuSeparator,
} from '@ui-sdk/react/menu'
import { Link as RouterLink } from '@tanstack/react-router'
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemIndicator,
  TreeItemLabel,
  type TreeItemData,
} from '@ui-sdk/react/tree'
import {
  applyRunStyle,
  commitHistory,
  createHistory,
  duplicateSlide,
  findFont,
  findNode,
  fontRegistry,
  groupNodes,
  isEffectivelyLocked,
  isEffectivelyVisible,
  linkContinuity,
  moveNode,
  normalizeGroup,
  removeNodes,
  redoHistory,
  nearestWeight,
  primaryFamily,
  rangeStyleValue,
  rendererFixture,
  resizeGroup,
  resizeNode,
  spliceRichText,
  undoHistory,
  unlinkContinuity,
  updateTextStyle,
  ungroupNode,
  updateNodeDeep,
  walkNodes,
  worldBounds,
  worldDeltaToParent,
  type History,
  type HistoryCommitOptions,
  type AnimatableProperty,
  type AnimationTimeline,
  type AnimationTrack,
  type Easing,
  type FontDefinition,
  type PresentationDocument,
  type SceneNode,
  type TextNode,
  type TextRunStylePatch,
} from '@kofa/engine'
import { useMeasure } from '@uidotdev/usehooks'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { isFontCachedForOffline, loadCatalogueFont } from '@/lib/fonts/load-fonts'
import {
  CanvasBox,
  CanvasFrame,
  CanvasHandle,
  CanvasRoot,
  CanvasWorld,
} from '@/components/editor/canvas-behavior'
import { DomScene } from '@/components/editor/text-renderers'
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
  const selectedNodeIds = useWorkspaceStore((state) => state.selectedNodeIds)
  const activeGroupPath = useWorkspaceStore((state) => state.activeGroupPath)
  const viewport = useWorkspaceStore((state) => state.viewport)
  const selectSlide = useWorkspaceStore((state) => state.selectSlide)
  const selectNode = useWorkspaceStore((state) => state.selectNode)
  const selectNodes = useWorkspaceStore((state) => state.selectNodes)
  const setActiveGroupPath = useWorkspaceStore((state) => state.setActiveGroupPath)
  const enterGroup = useWorkspaceStore((state) => state.enterGroup)
  const exitGroup = useWorkspaceStore((state) => state.exitGroup)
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
  const [fontPickerOpen, setFontPickerOpen] = useState(false)
  const [catalogueFontCache, setCatalogueFontCache] = useState<Record<string, boolean>>(
    {},
  )
  const catalogueFontLoads = useRef(new Set<string>())
  const [editingTextId, setEditingTextId] = useState<string | null>(null)
  const textEditorRef = useRef<HTMLTextAreaElement>(null)
  const [expandedGroups, setExpandedGroups] = useState<string[]>(activeGroupPath)
  const [continuityTargetId, setContinuityTargetId] = useState('')
  const [newAnimationProperty, setNewAnimationProperty] =
    useState<AnimatableProperty>('opacity')
  useEffect(() => setContinuityTargetId(''), [selectedNodeId, selectedSlideId])
  const slide =
    document.slides.find((item) => item.id === selectedSlideId) ?? document.slides[0]!
  const presentSlide = document.slides.findIndex((item) => item.id === slide.id) + 1
  const activeGroupId = activeGroupPath.at(-1)
  const activeGroupEntry = activeGroupId
    ? findNode(slide.root, activeGroupId)
    : undefined
  const activeGroup =
    activeGroupEntry?.node.type === 'group' ? activeGroupEntry.node : undefined
  const nodes = activeGroup?.children ?? slide.root
  const selectedEntry = selectedNodeId
    ? findNode(slide.root, selectedNodeId)
    : undefined
  const selectedNode = selectedEntry?.node
  const canDeleteSelection = selectedNodeIds.some((id) => {
    const entry = findNode(slide.root, id)
    return !!entry && !isEffectivelyLocked(entry)
  })
  const animationTracks = selectedNode
    ? slide.timeline.tracks.filter((track) => track.targetNodeId === selectedNode.id)
    : []
  const availableAnimationProperties = animationProperties.filter(
    (property) => !animationTracks.some((track) => track.property === property),
  )
  const selectedAnimationProperty = availableAnimationProperties.includes(
    newAnimationProperty,
  )
    ? newAnimationProperty
    : (availableAnimationProperties[0] ?? 'opacity')
  const continuityMatches = selectedNode?.continuityId
    ? document.slides.flatMap((item) =>
        item.id === slide.id
          ? []
          : [...walkNodes(item.root)]
              .filter((entry) => entry.node.continuityId === selectedNode.continuityId)
              .map((entry) => ({ slide: item, node: entry.node })),
      )
    : []
  const continuityTargets = document.slides
    .filter((item) => item.id !== slide.id)
    .flatMap((item) =>
      [...walkNodes(item.root)].map((entry) => ({ slide: item, node: entry.node })),
    )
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

  const previewFont = useCallback((font: FontDefinition) => {
    if (font.source !== 'catalogue' || catalogueFontLoads.current.has(font.id)) return

    catalogueFontLoads.current.add(font.id)
    void loadCatalogueFont(font.id).catch(() => {
      catalogueFontLoads.current.delete(font.id)
    })
  }, [])

  useEffect(() => {
    if (!fontPickerOpen) return

    let cancelled = false

    void Promise.all(
      fontRegistry
        .filter((font) => font.source === 'catalogue')
        .map(async (font) => [font.id, await isFontCachedForOffline(font)] as const),
    ).then((entries) => {
      if (!cancelled) setCatalogueFontCache(Object.fromEntries(entries))
    })

    return () => {
      cancelled = true
    }
  }, [fontPickerOpen])

  useEffect(() => {
    if (!editingTextId) return

    const editor = textEditorRef.current
    if (!editor) return

    editor.focus()
    editor.setSelectionRange(editor.value.length, editor.value.length)
  }, [editingTextId])

  useEffect(() => {
    if (editingTextId && selectedNodeId !== editingTextId) {
      setEditingTextId(null)
    }
  }, [editingTextId, selectedNodeId])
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
      } else {
        const currentSlide = nextHistory.present.slides.find(
          (item) => item.id === selectedSlideId,
        )!
        const survivingIds = selectedNodeIds.filter((id) =>
          findNode(currentSlide.root, id),
        )
        if (survivingIds.length !== selectedNodeIds.length) selectNodes(survivingIds)

        const validPath: string[] = []
        let pathNodes = currentSlide.root
        for (const groupId of activeGroupPath) {
          const group = pathNodes.find((node) => node.id === groupId)
          if (group?.type !== 'group') break
          validPath.push(groupId)
          pathNodes = group.children
        }
        if (validPath.length !== activeGroupPath.length) {
          setActiveGroupPath(validPath)
        }
      }
    },
    [
      activeGroupPath,
      selectedNodeIds,
      selectNodes,
      selectSlide,
      selectedSlideId,
      setActiveGroupPath,
      setDocument,
    ],
  )
  const undo = useCallback(() => restoreHistory(undoHistory), [restoreHistory])
  const redo = useCallback(() => restoreHistory(redoHistory), [restoreHistory])

  const groupSelection = useCallback(() => {
    if (selectedNodeIds.length < 2) return
    const id = crypto.randomUUID()
    const next = groupNodes(documentRef.current, slide.id, selectedNodeIds, { id })
    if (next === documentRef.current) return
    commitDocument(() => next)
    selectNode(id)
  }, [commitDocument, selectNode, selectedNodeIds, slide.id])

  const ungroupSelection = useCallback(() => {
    if (selectedNodeIds.length !== 1) return
    const entry = findNode(slide.root, selectedNodeIds[0]!)
    if (!entry || entry.node.type !== 'group' || isEffectivelyLocked(entry)) return
    const childIds = entry.node.children.map((child) => child.id)
    const next = ungroupNode(documentRef.current, entry.node.id)
    if (next === documentRef.current) return
    commitDocument(() => next)
    selectNodes(childIds)
  }, [commitDocument, selectNodes, selectedNodeIds, slide.root])

  const deleteSelection = useCallback(() => {
    if (selectedNodeIds.length === 0) return

    const deleted = commitDocument((current) => removeNodes(current, selectedNodeIds))
    if (deleted) selectNodes([])
  }, [commitDocument, selectNodes, selectedNodeIds])

  const beginTextEditing = useCallback(
    (nodeId: string) => {
      const entry = findNode(slide.root, nodeId)
      if (!entry || entry.node.type !== 'text' || isEffectivelyLocked(entry)) return

      selectNode(nodeId)
      editGroup.current = false
      setEditingTextId(nodeId)
    },
    [selectNode, slide.root],
  )

  const handleCanvasMenuAction = useCallback(
    (action: string) => {
      if (action === 'edit-text' && selectedNode?.type === 'text') {
        beginTextEditing(selectedNode.id)
      } else if (action === 'delete') {
        deleteSelection()
      }
    },
    [beginTextEditing, deleteSelection, selectedNode],
  )

  const handleCanvasContextMenu = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      const target = event.target
      if (!(target instanceof Element)) return

      const nodeId = target.closest<HTMLElement>('[data-node-id]')?.dataset.nodeId
      if (!nodeId) {
        selectNode(null)
        return
      }
      if (selectedNodeIds.includes(nodeId)) return
      selectNode(nodeId)
    },
    [selectNode, selectedNodeIds],
  )

  const enterSelectedGroup = useCallback(
    (groupId: string) => {
      const entry = findNode(slide.root, groupId)
      if (!entry || entry.node.type !== 'group' || isEffectivelyLocked(entry)) return
      enterGroup(groupId)
      setExpandedGroups((expanded) => [...new Set([...expanded, groupId])])
    },
    [enterGroup, slide.root],
  )

  const selectFromLayers = useCallback(
    (ids: string[]) => {
      const lastId = ids.at(-1)
      if (!lastId) {
        selectNodes([])
        return
      }
      const entry = findNode(slide.root, lastId)
      if (!entry) return
      const siblings = entry.parents.at(-1)?.children ?? slide.root
      const siblingIds = new Set(siblings.map((node) => node.id))
      setActiveGroupPath(entry.parents.map((parent) => parent.id))
      selectNodes(ids.filter((id) => siblingIds.has(id)))
      setExpandedGroups((expanded) => [
        ...new Set([...expanded, ...entry.parents.map((parent) => parent.id)]),
      ])
    },
    [selectNodes, setActiveGroupPath, slide.root],
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement)
      ) {
        return
      }

      if (
        target instanceof HTMLElement &&
        target.closest('button, a, select, [role="menuitem"]') &&
        !target.closest('[data-node-id]')
      ) {
        return
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (selectedNodeIds.length === 0) return
        event.preventDefault()
        deleteSelection()
        return
      }

      if (event.key === 'Escape' && activeGroupPath.length > 0) {
        event.preventDefault()
        exitGroup()
        return
      }

      if (matchesShortcut(event, 'mod+shift+g')) {
        if (selectedNodeIds.length === 1) {
          event.preventDefault()
          ungroupSelection()
        }
        return
      }
      if (matchesShortcut(event, 'mod+g')) {
        if (selectedNodeIds.length > 1) {
          event.preventDefault()
          groupSelection()
        }
        return
      }

      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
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
  }, [
    activeGroupPath.length,
    exitGroup,
    groupSelection,
    redo,
    deleteSelection,
    selectedNodeIds.length,
    undo,
    ungroupSelection,
  ])

  const entries = useMemo(
    () =>
      nodes
        .map((node) => findNode(slide.root, node.id))
        .filter((entry): entry is NonNullable<typeof entry> => !!entry),
    [nodes, slide.root],
  )
  const visibleEntries = useMemo(() => entries.filter(isEffectivelyVisible), [entries])
  const boxes = useMemo(
    () =>
      Object.fromEntries(
        visibleEntries.map((entry) => [entry.node.id, worldBounds(entry)]),
      ),
    [visibleEntries],
  )
  const lockedIds = useMemo(
    () => visibleEntries.filter(isEffectivelyLocked).map((entry) => entry.node.id),
    [visibleEntries],
  )
  const layerItems = useMemo(() => createLayerItems(slide.root), [slide.root])

  useEffect(() => {
    setViewport({ x: 0, y: 0, zoom: canvasWidth / document.format.width })
  }, [canvasWidth, document.format.width, setViewport])

  const addSlide = useCallback(() => {
    const current = documentRef.current
    const nextSlide = {
      id: crypto.randomUUID(),
      title: `Slide ${current.slides.length + 1}`,
      background: '#fbfaf7',
      root: [] as SceneNode[],
      timeline: { tracks: [] },
    }
    commitDocument((document) => ({
      ...document,
      slides: [...document.slides, nextSlide],
    }))
    selectSlide(nextSlide.id)
  }, [commitDocument, selectSlide])

  const duplicateCurrentSlide = useCallback(
    (sourceSlideId: string) => {
      const current = documentRef.current
      const result = duplicateSlide(current, sourceSlideId, () => crypto.randomUUID())
      if (result.document === current) return
      commitDocument(() => result.document)
      selectSlide(result.slideId)
    },
    [commitDocument, selectSlide],
  )

  const linkSelectedNode = () => {
    if (!selectedNode || !continuityTargetId) return
    commitDocument((current) =>
      linkContinuity(current, selectedNode.id, continuityTargetId),
    )
    setContinuityTargetId('')
  }

  const unlinkSelectedNode = () => {
    if (!selectedNode) return
    commitDocument((current) => unlinkContinuity(current, selectedNode.id))
  }

  const addAnimationTrack = (property: AnimatableProperty) => {
    if (!selectedNode || animationTracks.some((track) => track.property === property))
      return

    const fromValue =
      property === 'opacity' ? 0 : property === 'x' ? -120 : property === 'y' ? -80 : -8
    const toValue = property === 'opacity' ? selectedNode.transform.opacity : 0
    const track: AnimationTrack = {
      id: crypto.randomUUID(),
      targetNodeId: selectedNode.id,
      property,
      durationMs: 550,
      delayMs: 0,
      easing: 'ease-out',
      trigger: { type: 'on-enter' },
      keyframes: [
        { offset: 0, value: fromValue },
        { offset: 1, value: toValue },
      ],
    }

    commitEdit((current) =>
      updateSlideTimeline(current, slide.id, (timeline) => ({
        ...timeline,
        tracks: [...timeline.tracks, track],
      })),
    )
  }

  const updateAnimationTrack = (
    trackId: string,
    update: (track: AnimationTrack) => AnimationTrack,
  ) => {
    commitEdit((current) =>
      updateSlideTimeline(current, slide.id, (timeline) => ({
        ...timeline,
        tracks: timeline.tracks.map((track) =>
          track.id === trackId ? update(track) : track,
        ),
      })),
    )
  }

  const removeAnimationTrack = (trackId: string) => {
    commitEdit((current) =>
      updateSlideTimeline(current, slide.id, (timeline) => {
        const tracks = timeline.tracks.filter((track) => track.id !== trackId)
        return { ...timeline, tracks: compactClickSequences(tracks) }
      }),
    )
  }

  const setAnimationTrigger = (
    track: AnimationTrack,
    trigger: 'on-enter' | 'on-click',
  ) => {
    const sequence =
      trigger === 'on-click'
        ? track.trigger.type === 'on-click'
          ? track.trigger.sequence
          : Math.max(
              0,
              ...slide.timeline.tracks.flatMap((item) =>
                item.trigger.type === 'on-click' ? [item.trigger.sequence] : [],
              ),
            ) + 1
        : undefined

    commitEdit((current) =>
      updateSlideTimeline(current, slide.id, (timeline) => ({
        ...timeline,
        tracks: compactClickSequences(
          timeline.tracks.map((item) =>
            item.id === track.id
              ? {
                  ...item,
                  trigger:
                    trigger === 'on-enter'
                      ? { type: 'on-enter' as const }
                      : { type: 'on-click' as const, sequence: sequence! },
                }
              : item,
          ),
        ),
      })),
    )
  }

  const setAnimationSequence = (trackId: string, sequence: number) => {
    commitEdit((current) =>
      updateSlideTimeline(current, slide.id, (timeline) => ({
        ...timeline,
        tracks: compactClickSequences(
          timeline.tracks.map((track) =>
            track.id === trackId && track.trigger.type === 'on-click'
              ? { ...track, trigger: { type: 'on-click', sequence } }
              : track,
          ),
        ),
      })),
    )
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

    commitDocument((current) => {
      if (activeGroupId) {
        return updateNodeDeep(current, activeGroupId, (group) =>
          group.type === 'group'
            ? normalizeGroup({ ...group, children: [...group.children, node] })
            : group,
        )
      }
      return {
        ...current,
        slides: current.slides.map((item) =>
          item.id === slide.id ? { ...item, root: [...item.root, node] } : item,
        ),
      }
    })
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
        : selectedNode.type === 'group'
          ? resizeGroup(current, selectedNode.id, {
              width: key === 'width' ? value : selectedNode.transform.width,
              height: key === 'height' ? value : selectedNode.transform.height,
            })
          : resizeNode(current, selectedNode.id, {
              width: key === 'width' ? value : selectedNode.transform.width,
              height: key === 'height' ? value : selectedNode.transform.height,
            }),
    )
  }

  const updateNodeBoxes = (nextBoxes: typeof boxes) => {
    const changedEntry = visibleEntries.find((entry) => {
      const previous = boxes[entry.node.id]
      const next = nextBoxes[entry.node.id]
      return (
        previous &&
        next &&
        (next.x !== previous.x ||
          next.y !== previous.y ||
          next.width !== previous.width ||
          next.height !== previous.height)
      )
    })
    if (!changedEntry) return

    const id = changedEntry.node.id
    const previous = boxes[id]!
    const next = nextBoxes[id]!
    const delta = { x: next.x - previous.x, y: next.y - previous.y }
    const resized = next.width !== previous.width || next.height !== previous.height
    const moved = delta.x !== 0 || delta.y !== 0

    commitDocument((current) => {
      let updated = current
      if (moved) {
        const movingIds = selectedNodeIds.includes(id) ? selectedNodeIds : [id]
        for (const movingId of movingIds) {
          const entry = findNode(
            updated.slides.find((item) => item.id === slide.id)!.root,
            movingId,
          )
          if (!entry) continue
          const localDelta = worldDeltaToParent(entry, delta)
          updated = updateNodeDeep(updated, movingId, (node) => ({
            ...node,
            transform: {
              ...node.transform,
              x: node.transform.x + localDelta.x,
              y: node.transform.y + localDelta.y,
            },
          }))
        }
      }
      if (resized) {
        const width = changedEntry.node.transform.width * (next.width / previous.width)
        const height =
          changedEntry.node.transform.height * (next.height / previous.height)
        updated =
          changedEntry.node.type === 'group'
            ? resizeGroup(updated, id, { width, height })
            : resizeNode(updated, id, { width, height })
      }
      return updated
    })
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
          <Button asChild variant="outline" size="icon">
            <RouterLink
              to="/present"
              search={{ slide: presentSlide }}
              aria-label={`Present from slide ${presentSlide}`}
              title={`Present from slide ${presentSlide}`}
            >
              <Play size={15} weight="Filled" />
            </RouterLink>
          </Button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[208px_minmax(0,1fr)_276px] max-[1120px]:grid-cols-[180px_minmax(0,1fr)] max-[1120px]:[&>aside:last-of-type]:hidden max-[760px]:grid-cols-1 max-[760px]:[&>aside:first-of-type]:hidden">
        <SlideRail
          slides={document.slides}
          selectedSlideId={slide.id}
          onSelectSlide={selectSlide}
          onAddSlide={addSlide}
          onDuplicateSlide={duplicateCurrentSlide}
        />

        <section className="flex min-h-0 min-w-0 flex-col" aria-label="Slide editor">
          <div className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--border)] px-4">
            <span className="text-xs font-medium">{slide.title}</span>
            {activeGroupPath.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-[10px]"
                onClick={exitGroup}
              >
                Exit group
                <span className="ml-1 text-[var(--foreground-faint)]">Esc</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-[10px]"
              aria-label="Group selected layers"
              title="Group selected layers (⌘/Ctrl+G)"
              disabled={selectedNodeIds.length < 2}
              onClick={groupSelection}
            >
              <Group size={14} weight="Outline" />
              Group
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-[10px]"
              aria-label="Ungroup selected layer"
              title="Ungroup selected layer (Shift+⌘/Ctrl+G)"
              disabled={selectedNodeIds.length !== 1 || selectedNode?.type !== 'group'}
              onClick={ungroupSelection}
            >
              <Layers size={14} weight="Outline" />
              Ungroup
            </Button>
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
            selectedIds={selectedNodeIds}
            lockedIds={lockedIds}
            onSelectedIdsChange={selectNodes}
            viewport={viewport}
            onBoxesChange={updateNodeBoxes}
            onViewportChange={setViewport}
          >
            <div className="relative min-h-0 flex-1 overflow-hidden bg-[var(--surface-muted)]">
              <div ref={stageRef} className="absolute inset-8 grid place-items-center">
                <Menu onAction={handleCanvasMenuAction}>
                  <MenuContextTrigger
                    tabIndex={0}
                    render={
                      <CanvasFrame
                        className="aspect-video max-w-full border border-black/5 shadow-sm focus-visible:outline focus-visible:outline-1 focus-visible:outline-dashed focus-visible:outline-[var(--ring)] focus-visible:outline-offset-2"
                        style={{ width: canvasWidth, background: slide.background }}
                        onContextMenuCapture={handleCanvasContextMenu}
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
                          <div className="pointer-events-none absolute left-0 top-0 h-[540px] w-[960px]">
                            <DomScene nodes={slide.root} />
                          </div>
                          {visibleEntries.map((entry) => {
                            const node = entry.node
                            const selected = selectedNodeIds.includes(node.id)
                            const locked = isEffectivelyLocked(entry)
                            const bounds = boxes[node.id]!
                            const rotation = [
                              ...entry.parents.map(
                                (parent) => parent.transform.rotation,
                              ),
                              node.transform.rotation,
                            ].reduce((total, value) => total + value, 0)

                            return (
                              <CanvasBox
                                key={node.id}
                                id={node.id}
                                style={{
                                  zIndex: node.transform.zIndex,
                                  background: 'transparent',
                                }}
                                className={
                                  selected
                                    ? 'cursor-move outline outline-1 outline-[var(--accent)]'
                                    : 'cursor-default'
                                }
                                onDoubleClick={(event) => {
                                  if (locked) return
                                  event.stopPropagation()
                                  if (node.type === 'group') {
                                    enterSelectedGroup(node.id)
                                  } else if (node.type === 'text') {
                                    beginTextEditing(node.id)
                                  }
                                }}
                              >
                                <div className="h-full w-full bg-transparent" />
                                {editingTextId === node.id && node.type === 'text' ? (
                                  <Textarea
                                    ref={textEditorRef}
                                    aria-label={`Edit ${node.name}`}
                                    className="absolute z-10 resize-none rounded-none border border-dashed border-[var(--accent)] p-1 shadow-md focus-visible:ring-0"
                                    wrap={node.typography.wrap ? 'soft' : 'off'}
                                    value={node.text}
                                    style={{
                                      left: (bounds.width - node.transform.width) / 2,
                                      top: (bounds.height - node.transform.height) / 2,
                                      width: node.transform.width,
                                      height: node.transform.height,
                                      transform: `rotate(${rotation}deg)`,
                                      transformOrigin: 'center center',
                                      color: node.fill,
                                      background: 'var(--surface)',
                                      fontFamily: node.typography.fontFamily,
                                      fontSize: `${node.typography.fontSize}px`,
                                      fontWeight: node.typography.fontWeight,
                                      letterSpacing: `${node.typography.letterSpacing}px`,
                                      lineHeight: `${node.typography.fontSize * node.typography.lineHeight}px`,
                                      textAlign: node.typography.textAlign,
                                    }}
                                    onPointerDown={(event) => event.stopPropagation()}
                                    onContextMenu={(event) => event.stopPropagation()}
                                    onFocus={() => {
                                      editGroup.current = false
                                    }}
                                    onBlur={() => {
                                      editGroup.current = false
                                      setEditingTextId(null)
                                    }}
                                    onChange={(event) =>
                                      updateSelectedText(
                                        event.currentTarget.value,
                                        event.currentTarget.selectionStart,
                                        event.currentTarget.selectionEnd,
                                      )
                                    }
                                    onSelect={(event) =>
                                      recordTextSelection(
                                        node.id,
                                        event.currentTarget.selectionStart,
                                        event.currentTarget.selectionEnd,
                                      )
                                    }
                                    onKeyDown={(event) => {
                                      if (
                                        event.key === 'Escape' ||
                                        ((event.metaKey || event.ctrlKey) &&
                                          event.key === 'Enter')
                                      ) {
                                        event.preventDefault()
                                        event.stopPropagation()
                                        setEditingTextId(null)
                                        editGroup.current = false
                                      }
                                    }}
                                  />
                                ) : null}
                                {selected && selectedNodeIds.length === 1 && (
                                  <CanvasHandle
                                    id={node.id}
                                    edge="se"
                                    aria-label={`Resize ${node.name} from the bottom right`}
                                    tabIndex={locked ? -1 : 0}
                                    onPointerDown={(event) => event.stopPropagation()}
                                    className="absolute -bottom-1.5 -right-1.5 size-3 rounded-sm border border-white bg-[var(--accent)] shadow"
                                  />
                                )}
                              </CanvasBox>
                            )
                          })}
                        </CanvasWorld>
                      </CanvasFrame>
                    }
                  />
                  <MenuContent className="z-50 min-w-40 rounded-md border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg outline-none">
                    {selectedNode?.type === 'text' && (
                      <MenuItem
                        value="edit-text"
                        disabled={!selectedEntry || isEffectivelyLocked(selectedEntry)}
                        className="flex h-8 cursor-default items-center rounded px-2 text-xs outline-none data-[highlighted]:bg-[var(--surface-muted)] data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
                      >
                        Edit text
                      </MenuItem>
                    )}
                    {(selectedNode?.type === 'text' || selectedNodeIds.length > 0) && (
                      <MenuSeparator className="my-1 h-px bg-[var(--border)]" />
                    )}
                    <MenuItem
                      value="delete"
                      destructive
                      shortcut="Delete"
                      disabled={!canDeleteSelection}
                      className="flex h-8 cursor-default items-center rounded px-2 text-xs text-[var(--accent-strong)] outline-none data-[highlighted]:bg-[var(--surface-muted)] data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
                    >
                      Delete
                      {selectedNodeIds.length > 1
                        ? ` ${selectedNodeIds.length} layers`
                        : ''}
                    </MenuItem>
                  </MenuContent>
                </Menu>
              </div>
            </div>
          </CanvasRoot>
        </section>

        <aside className="flex min-h-0 flex-col border-l border-[var(--border)] bg-[var(--surface)]">
          <div className="flex h-12 shrink-0 items-center border-b border-[var(--border)] px-4">
            <h2 className="text-xs font-semibold">
              {selectedNode?.name ??
                (selectedNodeIds.length > 1
                  ? `${selectedNodeIds.length} layers selected`
                  : 'Slide')}
            </h2>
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

                <section
                  className="border-t border-[var(--border)] pt-4"
                  aria-labelledby="continuity-heading"
                >
                  <h3
                    id="continuity-heading"
                    className="mb-3 text-[10px] font-semibold uppercase tracking-[.12em] text-[var(--foreground-faint)]"
                  >
                    Continuity
                  </h3>
                  {selectedNode.continuityId ? (
                    <div className="space-y-2">
                      <p className="text-[10px] text-[var(--foreground-muted)]">
                        {continuityMatches.length > 0
                          ? `Linked to ${continuityMatches.map(({ slide: targetSlide, node }) => `${targetSlide.title} · ${node.name}`).join(', ')}`
                          : 'Linked, with no matching layer on another slide'}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={unlinkSelectedNode}
                      >
                        <Link size={13} weight="Outline" />
                        Unlink
                      </Button>
                    </div>
                  ) : continuityTargets.length > 0 ? (
                    <div className="space-y-2">
                      <label className="block space-y-1 text-[10px] text-[var(--foreground-muted)]">
                        <span>Link to a layer on another slide</span>
                        <Select
                          value={continuityTargetId || undefined}
                          onValueChange={setContinuityTargetId}
                        >
                          <SelectTrigger
                            aria-label="Layer to link on another slide"
                            className="h-8 text-[10px]"
                          >
                            <SelectValue placeholder="Choose a layer" />
                          </SelectTrigger>
                          <SelectContent>
                            {continuityTargets.map(({ slide: targetSlide, node }) => (
                              <SelectItem key={node.id} value={node.id}>
                                {targetSlide.title} · {node.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </label>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!continuityTargetId}
                        onClick={linkSelectedNode}
                      >
                        <Link size={13} weight="Outline" />
                        Link layers
                      </Button>
                    </div>
                  ) : (
                    <p className="text-[10px] text-[var(--foreground-muted)]">
                      Add another slide with layers to create a continuity link.
                    </p>
                  )}
                </section>

                <section
                  className="border-t border-[var(--border)] pt-4"
                  aria-labelledby="animation-heading"
                >
                  <h3
                    id="animation-heading"
                    className="mb-2 text-[10px] font-semibold uppercase tracking-[.12em] text-[var(--foreground-faint)]"
                  >
                    Animation
                  </h3>
                  <p className="mb-3 text-[10px] leading-4 text-[var(--foreground-muted)]">
                    Add a fade or motion offset. Present plays the timeline.
                  </p>
                  <div className="mb-3 flex items-center gap-2">
                    <Select
                      value={selectedAnimationProperty}
                      disabled={availableAnimationProperties.length === 0}
                      onValueChange={(value) =>
                        setNewAnimationProperty(value as AnimatableProperty)
                      }
                    >
                      <SelectTrigger
                        aria-label="Animation property"
                        className="h-8 min-w-0 flex-1 text-[10px]"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {availableAnimationProperties.map((property) => (
                          <SelectItem key={property} value={property}>
                            {animationPropertyLabel(property)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={availableAnimationProperties.length === 0}
                      onClick={() => addAnimationTrack(selectedAnimationProperty)}
                    >
                      Add track
                    </Button>
                  </div>
                  {animationTracks.length === 0 ? (
                    <p className="text-[10px] text-[var(--foreground-faint)]">
                      No animation tracks on this layer.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {animationTracks.map((track) => {
                        const isOpacity = track.property === 'opacity'
                        const maxClickSequence = Math.max(
                          0,
                          ...slide.timeline.tracks.flatMap((item) =>
                            item.trigger.type === 'on-click'
                              ? [item.trigger.sequence]
                              : [],
                          ),
                        )
                        const from = track.keyframes[0]?.value ?? 0
                        const to = track.keyframes.at(-1)?.value ?? 0
                        const updateEndpoint = (index: number, value: number) => {
                          if (!Number.isFinite(value)) return
                          const nextValue = isOpacity
                            ? Math.min(1, Math.max(0, value))
                            : value
                          updateAnimationTrack(track.id, (current) => ({
                            ...current,
                            keyframes: current.keyframes.map((keyframe, at) =>
                              at === index
                                ? { ...keyframe, value: nextValue }
                                : keyframe,
                            ),
                          }))
                        }

                        return (
                          <div
                            key={track.id}
                            className="space-y-2 rounded-md border border-[var(--border)] p-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <span className="min-w-0 flex-1 truncate text-[10px] font-medium">
                                {animationPropertyLabel(track.property)}
                              </span>
                              <button
                                type="button"
                                className="text-[10px] text-[var(--foreground-faint)] hover:text-[var(--foreground)]"
                                aria-label={`Remove ${animationPropertyLabel(track.property)} animation`}
                                onClick={() => removeAnimationTrack(track.id)}
                              >
                                Remove
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <label className="space-y-1 text-[9px] text-[var(--foreground-muted)]">
                                <span>From {isOpacity ? 'opacity' : 'offset'}</span>
                                <Input
                                  type="number"
                                  step="any"
                                  min={isOpacity ? 0 : undefined}
                                  max={isOpacity ? 1 : undefined}
                                  value={from}
                                  onFocus={() => {
                                    editGroup.current = false
                                  }}
                                  onBlur={() => {
                                    editGroup.current = false
                                  }}
                                  onChange={(event) =>
                                    updateEndpoint(0, Number(event.target.value))
                                  }
                                />
                              </label>
                              <label className="space-y-1 text-[9px] text-[var(--foreground-muted)]">
                                <span>To {isOpacity ? 'opacity' : 'offset'}</span>
                                <Input
                                  type="number"
                                  step="any"
                                  min={isOpacity ? 0 : undefined}
                                  max={isOpacity ? 1 : undefined}
                                  value={to}
                                  onFocus={() => {
                                    editGroup.current = false
                                  }}
                                  onBlur={() => {
                                    editGroup.current = false
                                  }}
                                  onChange={(event) =>
                                    updateEndpoint(
                                      track.keyframes.length - 1,
                                      Number(event.target.value),
                                    )
                                  }
                                />
                              </label>
                              <label className="space-y-1 text-[9px] text-[var(--foreground-muted)]">
                                <span>Duration (ms)</span>
                                <Input
                                  type="number"
                                  min={1}
                                  step={50}
                                  value={track.durationMs}
                                  onFocus={() => {
                                    editGroup.current = false
                                  }}
                                  onBlur={() => {
                                    editGroup.current = false
                                  }}
                                  onChange={(event) => {
                                    const durationMs = Number(event.target.value)
                                    if (!Number.isFinite(durationMs) || durationMs <= 0)
                                      return
                                    updateAnimationTrack(track.id, (current) => ({
                                      ...current,
                                      durationMs,
                                    }))
                                  }}
                                />
                              </label>
                              <label className="space-y-1 text-[9px] text-[var(--foreground-muted)]">
                                <span>Trigger</span>
                                <Select
                                  value={
                                    track.trigger.type === 'on-click'
                                      ? 'on-click'
                                      : 'on-enter'
                                  }
                                  onValueChange={(value) =>
                                    setAnimationTrigger(
                                      track,
                                      value as 'on-enter' | 'on-click',
                                    )
                                  }
                                >
                                  <SelectTrigger
                                    aria-label={`${animationPropertyLabel(track.property)} trigger`}
                                    className="h-8 text-[10px]"
                                  >
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="on-enter">On enter</SelectItem>
                                    <SelectItem value="on-click">On click</SelectItem>
                                  </SelectContent>
                                </Select>
                              </label>
                              <label className="space-y-1 text-[9px] text-[var(--foreground-muted)]">
                                <span>Easing</span>
                                <Select
                                  value={track.easing}
                                  onValueChange={(value) =>
                                    updateAnimationTrack(track.id, (current) => ({
                                      ...current,
                                      easing: value as Easing,
                                    }))
                                  }
                                >
                                  <SelectTrigger
                                    aria-label={`${animationPropertyLabel(track.property)} easing`}
                                    className="h-8 text-[10px]"
                                  >
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="linear">Linear</SelectItem>
                                    <SelectItem value="ease-in">Ease in</SelectItem>
                                    <SelectItem value="ease-out">Ease out</SelectItem>
                                    <SelectItem value="ease-in-out">
                                      Ease in and out
                                    </SelectItem>
                                  </SelectContent>
                                </Select>
                              </label>
                              {track.trigger.type === 'on-click' && (
                                <label className="space-y-1 text-[9px] text-[var(--foreground-muted)]">
                                  <span>Click step</span>
                                  <Select
                                    value={String(track.trigger.sequence)}
                                    onValueChange={(value) =>
                                      setAnimationSequence(track.id, Number(value))
                                    }
                                  >
                                    <SelectTrigger
                                      aria-label={`${animationPropertyLabel(track.property)} click step`}
                                      className="h-8 text-[10px]"
                                    >
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {Array.from(
                                        { length: maxClickSequence },
                                        (_, index) => index + 1,
                                      ).map((sequence) => (
                                        <SelectItem
                                          key={sequence}
                                          value={String(sequence)}
                                        >
                                          {sequence}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </label>
                              )}
                              <label className="space-y-1 text-[9px] text-[var(--foreground-muted)]">
                                <span>Delay (ms)</span>
                                <Input
                                  type="number"
                                  min={0}
                                  step={50}
                                  value={track.delayMs}
                                  onFocus={() => {
                                    editGroup.current = false
                                  }}
                                  onBlur={() => {
                                    editGroup.current = false
                                  }}
                                  onChange={(event) => {
                                    const delayMs = Number(event.target.value)
                                    if (!Number.isFinite(delayMs) || delayMs < 0) return
                                    updateAnimationTrack(track.id, (current) => ({
                                      ...current,
                                      delayMs,
                                    }))
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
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
                        <Select
                          value={fontFamilyValue}
                          disabled={!hasTextSelection}
                          onOpenChange={setFontPickerOpen}
                          onValueChange={(value) =>
                            applyTextStyle({ fontFamily: value })
                          }
                        >
                          <SelectTrigger
                            aria-label="Font family"
                            className="h-7 max-w-24 text-[10px]"
                            onFocus={() => {
                              editGroup.current = false
                            }}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(selectedFontFamily === 'mixed' || customFontFamily) && (
                              <>
                                <SelectGroup>
                                  <SelectLabel>Current</SelectLabel>
                                  {selectedFontFamily === 'mixed' ? (
                                    <SelectItem value="__mixed__">
                                      Mixed fonts
                                    </SelectItem>
                                  ) : null}
                                  {customFontFamily ? (
                                    <SelectItem value={customFontFamily}>
                                      {primaryFamily(customFontFamily)}
                                    </SelectItem>
                                  ) : null}
                                </SelectGroup>
                                <SelectSeparator />
                              </>
                            )}
                            {(
                              [
                                ['bundled', 'Core'],
                                ['catalogue', 'Catalogue'],
                                ['system', 'System'],
                              ] as const
                            ).map(([source, label]) => {
                              const fonts = fontRegistry.filter(
                                (font) => font.source === source,
                              )
                              if (fonts.length === 0) return null

                              return (
                                <SelectGroup key={source}>
                                  <SelectLabel>{label}</SelectLabel>
                                  {fonts.map((font) => (
                                    <SelectItem
                                      key={font.id}
                                      value={font.stack}
                                      style={{ fontFamily: font.stack }}
                                      onPointerMove={() => previewFont(font)}
                                      onFocus={() => previewFont(font)}
                                    >
                                      {font.label}
                                      {font.source === 'catalogue' &&
                                      catalogueFontCache[font.id] === false
                                        ? ' · Not downloaded yet'
                                        : ''}
                                    </SelectItem>
                                  ))}
                                </SelectGroup>
                              )
                            })}
                          </SelectContent>
                        </Select>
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
            ) : selectedNodeIds.length > 1 ? (
              <section aria-live="polite" className="space-y-2">
                <h3 className="text-xs font-medium">Multiple selection</h3>
                <p className="text-[10px] text-[var(--foreground-muted)]">
                  {selectedNodeIds.length} layers selected. Group them to move and
                  resize them together.
                </p>
                <Button size="sm" onClick={groupSelection}>
                  <Group size={14} weight="Outline" />
                  Group selection
                </Button>
              </section>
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
                className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[.12em] text-[var(--foreground-faint)]"
              >
                <Layers size={13} weight="Outline" />
                Layers{' '}
                <span className="ml-1 font-mono">
                  {[...walkNodes(slide.root)].length}
                </span>
              </h3>
              {slide.root.length > 0 ? (
                <Tree
                  aria-label="Slide layers"
                  className="space-y-0.5"
                  items={layerItems}
                  mode="multiple"
                  value={selectedNodeIds}
                  onValueChange={selectFromLayers}
                  expanded={expandedGroups}
                  onExpandedChange={setExpandedGroups}
                  expandOnPress={false}
                >
                  <LayerTreeItems
                    nodes={slide.root}
                    onEnterGroup={enterSelectedGroup}
                  />
                </Tree>
              ) : (
                <p className="py-2 text-[10px] text-[var(--foreground-faint)]">
                  Add text or a shape to start this slide.
                </p>
              )}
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
  return updateNodeDeep(document, nodeId, (node) =>
    node.type === 'text' ? update(node) : node,
  )
}

const animationProperties = [
  'opacity',
  'x',
  'y',
  'rotation',
] as const satisfies readonly AnimatableProperty[]

function compactClickSequences(tracks: AnimationTrack[]) {
  const sequences = [
    ...new Set(
      tracks.flatMap((track) =>
        track.trigger.type === 'on-click' ? [track.trigger.sequence] : [],
      ),
    ),
  ].sort((a, b) => a - b)
  const compact = new Map(sequences.map((sequence, index) => [sequence, index + 1]))

  return tracks.map((track) =>
    track.trigger.type === 'on-click'
      ? {
          ...track,
          trigger: {
            type: 'on-click' as const,
            sequence: compact.get(track.trigger.sequence)!,
          },
        }
      : track,
  )
}

function animationPropertyLabel(property: AnimatableProperty) {
  switch (property) {
    case 'x':
      return 'Horizontal motion'
    case 'y':
      return 'Vertical motion'
    case 'rotation':
      return 'Rotation'
    case 'opacity':
      return 'Fade'
  }
}

function updateSlideTimeline(
  document: PresentationDocument,
  slideId: string,
  update: (timeline: AnimationTimeline) => AnimationTimeline,
): PresentationDocument {
  let changed = false
  const slides = document.slides.map((slide) => {
    if (slide.id !== slideId) return slide
    const timeline = update(slide.timeline)
    if (timeline === slide.timeline) return slide
    changed = true
    return { ...slide, timeline }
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

function createLayerItems(nodes: readonly SceneNode[]): TreeItemData[] {
  return nodes.map((node) => ({
    value: node.id,
    label: node.name,
    ...(node.type === 'group' ? { children: createLayerItems(node.children) } : {}),
  }))
}

function LayerTreeItems({
  nodes,
  onEnterGroup,
}: {
  nodes: readonly SceneNode[]
  onEnterGroup: (groupId: string) => void
}) {
  return nodes.map((node) => {
    const branch = node.type === 'group'
    const Icon = branch ? Group : node.type === 'text' ? TextTool : Shapes3

    return (
      <TreeItem
        key={node.id}
        value={node.id}
        className="rounded outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
      >
        <TreeItemLabel
          className="flex h-8 items-center gap-1.5 rounded px-1.5 text-[10px] text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] data-[selected]:bg-[#f1e7e0] data-[selected]:text-[#864a36]"
          onDoubleClick={(event) => {
            if (!branch) return
            event.stopPropagation()
            onEnterGroup(node.id)
          }}
        >
          {branch ? (
            <TreeItemIndicator className="grid size-4 shrink-0 place-items-center">
              <ChevronRight
                size={12}
                weight="Outline"
                className="transition-transform data-[expanded]:rotate-90"
              />
            </TreeItemIndicator>
          ) : (
            <span className="w-4 shrink-0" />
          )}
          <Icon size={13} weight="Outline" />
          <span className="truncate">{node.name}</span>
        </TreeItemLabel>
        {branch && (
          <TreeGroup className="ml-3 border-l border-[var(--border)] pl-1">
            <LayerTreeItems nodes={node.children} onEnterGroup={onEnterGroup} />
          </TreeGroup>
        )}
      </TreeItem>
    )
  })
}

export function createWorkspaceDocument() {
  return rendererFixture
}
