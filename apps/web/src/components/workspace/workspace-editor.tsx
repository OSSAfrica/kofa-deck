'use client'

import {
  Home,
  Bold,
  Chart as ChartIcon,
  Grid2,
  ChevronRight,
  Copy,
  Designtools,
  DocumentCopy,
  Edit2,
  Gallery,
  Group,
  Italic,
  Link,
  Layers,
  Note,
  OrderedList,
  Play,
  Presentation2,
  Redo,
  Search,
  Shapes3,
  Sparkles,
  Sliders,
  TextTool,
  Trash,
  Undo,
  Underline,
  UnorderedList,
} from 'reicon-react'
import {
  createMenuController,
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
} from '@ui-sdk/react/menu'
import type { HotkeyChord } from '@tanstack/react-hotkeys'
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
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@ui-sdk/react/collapsible'
import {
  applyRunStyle,
  applyParagraphStyle,
  bakeIntoParent,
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
  paintOrdered,
  indentParagraphs,
  reorderNode,
  removeNodes,
  redoHistory,
  nearestWeight,
  primaryFamily,
  rangeStyleValue,
  renameDocument,
  paragraphStyles,
  rendererFixture,
  selectionBounds,
  resizeGroup,
  resizeNode,
  spliceRichText,
  spliceParagraphs,
  insertParagraphBreak,
  undoHistory,
  unlinkContinuity,
  updateTextStyle,
  ungroupNode,
  updateNodeDeep,
  walkNodes,
  worldBounds,
  worldMatrix,
  invert,
  applyToPoint,
  normalizeAngle,
  resizeDocumentFormat,
  resizeRotatedFrame,
  rotateVector,
  snapRotation,
  type FrameHandle,
  type NodeEntry,
  type RotatedFrame,
  worldDeltaToParent,
  type History,
  type HistoryCommitOptions,
  type FontDefinition,
  type PresentationDocument,
  type PresentationStyle,
  type ChartNode,
  type TableNode,
  type ImageNode,
  createTableData,
  deleteTableColumn,
  deleteTableRow,
  insertTableColumn,
  insertTableRow,
  layoutTable,
  resizeTableColumn,
  resizeTableRow,
  setTableCell,
  type ChartType,
  type SceneNode,
  type TextNode,
  type ShapeGeometry,
  type ShapeNode,
  type StickyNoteNode,
  type AnimationTrack,
  type ListKind,
  type TextRunStylePatch,
  setDeckTransition,
  setSlideTransition,
  resolveTextStyle,
  resolveResponsiveSlideLayout,
  responsiveIssuesForWidth,
  responsiveOrderForSlide,
  responsiveViewportForWidth,
  createAutoResponsiveLayout,
  createCustomScreen,
  customScreenForWidth,
  deviceFrameSpec,
  hitTestNode,
  styleAt,
  type DeviceFrameId,
  type ResponsiveCustomScreen,
  type ResponsiveViewport,
  type GroupNode,
} from '@kofa/engine'
import { useMeasure } from '@uidotdev/usehooks'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { Button } from '@/components/ui/button'
import { TooltipIconButton } from '@/components/ui/tooltip-icon-button'
import { Input } from '@/components/ui/input'
import { KofaLogo } from '@/components/brand/kofa-logo'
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
import { ColorPicker } from '@/components/ui/color-picker'
import { FillControl } from './panels/fill-control'
import { SlideSizeControl } from './slide-size-control'
import { cssFill } from '@/lib/fills'
import { isFontCachedForOffline, loadCatalogueFont } from '@/lib/fonts/load-fonts'
import {
  CanvasBox,
  CanvasFrame,
  CanvasHandle,
  CanvasRoot,
  CanvasWorld,
  CanvasMarquee,
} from '@/components/editor/canvas-behavior'
import { CANVAS_CURSORS } from '@/components/editor/canvas-cursors'
import { DomScene } from '@/components/editor/text-renderers'
import { DeviceFrameArtwork } from '@/components/editor/device-frame-artwork'
import { LinePreview, ShapeArtwork } from '@/components/editor/shape-artwork'
import { detectPlatform, useHotkeys } from '@tanstack/react-hotkeys'
import { fitViewport } from '@/lib/canvas/zoom'
import { cn } from '@/lib/utils'
import { CanvasZoomControl } from './canvas-zoom'
import { SharePopover } from '@/components/export/share-popover'
import { ThemePicker } from '@/components/app/theme-picker'
import { useEditorAgentTools } from './use-editor-agent-tools'
import { InlineSlideTitle } from './inline-slide-title'
import { CanvasContextMenu, type CanvasMenuAction } from './canvas-context-menu'
import { Shortcut, ShortcutTip } from '@/components/ui/shortcut'
import { CommandPalette, type PaletteShapeOption } from './command-palette'
import { useWorkspaceStore, type WorkspacePanel } from '@/state/workspace-store'
import {
  createResizableController,
  Resizable,
  ResizableHandle,
  ResizablePanel,
} from '@ui-sdk/react/resizable'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useCanvasPreview } from '@/state/animation-preview'
import { useAdvancedSection } from '@/state/advanced-sections'
import { useDockPresence } from '@/hooks/use-dock-presence'
import { slideTimeline } from '@/lib/motion/timeline'
import { imageFilesFrom } from '@/lib/assets/ingest'
import { isSpreadsheetFile } from '@/lib/charts/spreadsheet-import'
import { recordActivity, openActivityLog } from '@/lib/activity/activity-log'
import { CATEGORY_COLORS } from '@/lib/charts/chart-definition'
import { AgentPanel } from './panels/agent-panel'
import { AnimatePanel } from './panels/animate-panel'
import { ImagePanel } from './panels/image-panel'
import { ImageCropEditor } from './image-crop-editor'
import { RotateZones, RotatedResizeHandle } from './rotation-handles'
import { TimelineScrubber } from './timeline-scrubber'
import { PanelPresence } from './panel-presence'
import { HelpTip, PanelSection } from './panels/panel-parts'
import { TransitionControl } from './panels/transition-control'
import {
  ARRANGE_ACTIONS,
  ArrangeControls,
  type ArrangePosition,
  ShapePanel,
  StickyNotePanel,
  TextAlignmentControl,
} from './panels/shape-panel'
import {
  MultiSelectionPanel,
  type SelectionAlignment,
  type SelectionDistribution,
  type TextSelectionStyle,
} from './panels/selection-panel'
import type { ShadowPreset } from './panels/panel-parts'
import { panelStyles } from './panels/panel-styles'
import { Field } from './panels/panel-parts'
import { SlideRail } from './slide-rail'
import {
  ResponsiveLayoutControls,
  ResponsiveVisibilityControls,
  ScreenFrameControls,
} from './responsive-layout-controls'
import { ResponsivePreviewWindow } from './responsive-preview-window'
import { ResponsivePreviewCanvas } from './responsive-preview-canvas'
import { useResponsiveMeasurement } from '@/lib/responsive/use-responsive-measurement'
import { StylesPanel } from './styles-panel'
import { LayerOrderItem, LayerOrderRoot } from './layer-order-behavior'
import {
  clipboardImageFiles,
  useImageInsertion,
  useImageReplacement,
} from './image-insert-control'
import { MediaPicker } from './media-picker'
import { DirectionalPresence } from './directional-presence'
import { ChartPicker } from './chart-picker'
import { TablePicker } from './table-picker'
import { TableStrips, type TableStripAction } from './table-strips'
import { TableCellEditor, tableCellAtPoint, type TableCell } from './table-cell-editor'
import { TablePanel } from './panels/table-panel'
import { ContinuityPanel } from './panels/continuity-panel'
import { fitChangedTables } from '@/lib/tables/fit'
import { tableMeasureFor } from '@/lib/tables/measure'
import {
  applyPresentationStyle,
  rotatePresentationStyle,
} from '@/lib/styles/apply-style'
import { ChartPanel } from './panels/chart-panel'
import { ChartDataPanel } from './panels/chart-data-panel'
import { ActivityLogDialog } from './activity-log-dialog'
import {
  SpreadsheetImportDialog,
  type SpreadsheetImportRequest,
  type SpreadsheetImportResult,
} from './spreadsheet-import-dialog'
import {
  TextStylePicker,
  TEXT_PRESET_STYLE,
  type TextPreset,
} from './text-style-picker'
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@ui-sdk/react/popover'

const AGENT_ACCESS_KEY = 'kofa:agent-access'

const SHAPE_OPTIONS = [
  { kind: 'rectangle', label: 'Rectangle' },
  { kind: 'rounded-rectangle', label: 'Rounded rectangle' },
  { kind: 'ellipse', label: 'Circle / oval' },
  { kind: 'triangle', label: 'Triangle' },
  { kind: 'diamond', label: 'Diamond' },
  { kind: 'star', label: 'Star' },
] as const

const BUTTON_SHAPES = [
  { kind: 'rectangle', label: 'Button' },
  { kind: 'pill', label: 'Pill button' },
  { kind: 'tag', label: 'Label tab' },
] as const satisfies readonly { kind: ShapeGeometry; label: string }[]

const PROCESS_SHAPES = [
  { kind: 'right-arrow', label: 'Arrow' },
  { kind: 'chevron', label: 'Chevron' },
  { kind: 'hexagon', label: 'Hexagon' },
  { kind: 'parallelogram', label: 'Parallelogram' },
  { kind: 'trapezoid', label: 'Trapezoid' },
] as const satisfies readonly { kind: ShapeGeometry; label: string }[]

const ALL_SHAPE_OPTIONS = [...SHAPE_OPTIONS, ...BUTTON_SHAPES, ...PROCESS_SHAPES]

const SHAPE_COLORS = [
  { name: 'Terracotta', value: '#c66a4e' },
  { name: 'Sand', value: '#d5a17f' },
  { name: 'Olive', value: '#747b62' },
  { name: 'Ink', value: '#282925' },
  { name: 'Sunshine', value: '#fff099' },
  { name: 'Blush', value: '#ffc4b2' },
  { name: 'Lilac', value: '#e7baff' },
  { name: 'Lavender', value: '#cfc5ff' },
  { name: 'Sky', value: '#b6d8ff' },
  { name: 'Mint', value: '#a9e9c2' },
] as const

function ShapePreview({
  geometry,
  fill,
  large = false,
}: {
  geometry: ShapeGeometry
  fill: string
  large?: boolean
}) {
  const node: ShapeNode = {
    id: 'shape-preview',
    type: 'shape',
    name: 'Shape preview',
    geometry,
    fill,
    ...(fill === 'transparent'
      ? {
          style: {
            stroke: { color: 'currentColor', width: 3, style: 'solid' as const },
          },
        }
      : {}),
    visible: true,
    locked: false,
    transform: {
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      rotation: 0,
      opacity: 1,
      zIndex: 0,
    },
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className={`${large ? 'h-12 w-24' : 'size-9'} overflow-visible`}
    >
      <ShapeArtwork node={node} />
    </svg>
  )
}

function ShapeCatalogGrid({
  options,
  fill,
  outlined,
  columns = 6,
  large = false,
  onAdd,
}: {
  options: readonly { kind: ShapeGeometry; label: string }[]
  fill: string
  outlined: boolean
  columns?: 3 | 5 | 6
  large?: boolean
  onAdd: (geometry: ShapeGeometry, outline: boolean, label: string) => void
}) {
  return (
    <div
      className={`grid ${columns === 3 ? 'grid-cols-3' : columns === 5 ? 'grid-cols-5' : 'grid-cols-6'} gap-1`}
    >
      {options.map(({ kind, label }) => (
        <Button
          key={kind}
          type="button"
          variant="ghost"
          className={
            large
              ? 'h-24 flex-col gap-2 px-2 text-xs font-medium'
              : 'h-16 flex-col gap-1 px-1 text-[11px]'
          }
          aria-label={`Add ${outlined ? 'outlined ' : ''}${label}`}
          onClick={() => onAdd(kind, outlined, label)}
        >
          <ShapePreview
            geometry={kind}
            fill={outlined ? 'transparent' : fill}
            large={large}
          />
          {label}
        </Button>
      ))}
    </div>
  )
}

function DeviceFrameCatalog({ onAdd }: { onAdd: (device: DeviceFrameId) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {FRAME_CHOICES.map(({ id, label }) => (
        <Button
          key={id}
          type="button"
          variant="ghost"
          className="h-32 flex-col gap-2 border border-border p-2 text-xs"
          aria-label={`Add ${label} frame`}
          onClick={() => onAdd(id)}
        >
          <span className="grid h-22 w-full place-items-center overflow-hidden rounded-md bg-surface-muted">
            <DeviceFrameArtwork
              device={id}
              part="preview"
              className="h-[86%] w-[86%]"
              preserveAspectRatio="xMidYMid meet"
            />
          </span>
          {label}
        </Button>
      ))}
    </div>
  )
}

type ShapePreset = ShapeGeometry
type ShapeCategory =
  | 'Essential'
  | 'Frames'
  | 'Lines'
  | 'Sticky notes'
  | 'Buttons'
  | 'Process'

const SHAPE_CATEGORIES: readonly ShapeCategory[] = [
  'Essential',
  'Frames',
  'Lines',
  'Sticky notes',
  'Buttons',
  'Process',
]

const FRAME_CHOICES: readonly { id: DeviceFrameId; label: string }[] = [
  { id: 'iphone-17', label: 'iPhone 17' },
  { id: 'galaxy-s25', label: 'Galaxy S25' },
  { id: 'ipad-pro', label: 'iPad Pro' },
  { id: 'macbook-pro', label: 'MacBook Pro' },
]

function responsiveFrameForWidth(width: number): DeviceFrameId {
  const viewport = responsiveViewportForWidth(width)
  return viewport === 'mobile'
    ? 'galaxy-s25'
    : viewport === 'tablet'
      ? 'ipad-pro'
      : 'macbook-pro'
}

function responsiveWidthForViewport(viewport: ResponsiveViewport) {
  return viewport === 'mobile' ? 360 : viewport === 'tablet' ? 768 : 1024
}

/** The right-hand rail: clicking the open tab hides its panel. */
/** A panel tab (size-10, 40 px) plus the 4 px gap to the next. */
const TAB_STEP_PX = 44

const PANEL_TABS: { panel: WorkspacePanel; label: string; Icon: typeof Play }[] = [
  { panel: 'design', label: 'Design', Icon: Designtools },
  { panel: 'styles', label: 'Styles', Icon: Shapes3 },
  { panel: 'layers', label: 'Layers', Icon: Layers },
  { panel: 'animate', label: 'Animate', Icon: Play },
  { panel: 'transition', label: 'Transition', Icon: Presentation2 },
  { panel: 'agent', label: 'Agent', Icon: Sparkles },
]

const RESIZE_HANDLES = [
  {
    edge: 'nw',
    label: 'top left',
    position:
      '-top-3 -left-3 pointer-coarse:-top-5.5 pointer-coarse:-left-5.5 cursor-nwse-resize',
  },
  {
    edge: 'n',
    label: 'top edge',
    position:
      '-top-3 left-1/2 -translate-x-1/2 pointer-coarse:-top-5.5 cursor-ns-resize',
  },
  {
    edge: 'ne',
    label: 'top right',
    position:
      '-top-3 -right-3 pointer-coarse:-top-5.5 pointer-coarse:-right-5.5 cursor-nesw-resize',
  },
  {
    edge: 'e',
    label: 'right edge',
    position:
      'top-1/2 -right-3 -translate-y-1/2 pointer-coarse:-right-5.5 cursor-ew-resize',
  },
  {
    edge: 'se',
    label: 'bottom right',
    position:
      '-bottom-3 -right-3 pointer-coarse:-bottom-5.5 pointer-coarse:-right-5.5 cursor-nwse-resize',
  },
  {
    edge: 's',
    label: 'bottom edge',
    position:
      '-bottom-3 left-1/2 -translate-x-1/2 pointer-coarse:-bottom-5.5 cursor-ns-resize',
  },
  {
    edge: 'sw',
    label: 'bottom left',
    position:
      '-bottom-3 -left-3 pointer-coarse:-bottom-5.5 pointer-coarse:-left-5.5 cursor-nesw-resize',
  },
  {
    edge: 'w',
    label: 'left edge',
    position:
      'top-1/2 -left-3 -translate-y-1/2 pointer-coarse:-left-5.5 cursor-ew-resize',
  },
] as const

/**
 * The in-place editor types in the text's own style at its first character,
 * so editing shows the font, size and colour seen on the canvas. Styling the
 * whole box stores runs over the text, not the base typography.
 */
const editorTextCss = (
  node: Extract<SceneNode, { type: 'text' | 'sticky' }>,
): React.CSSProperties => {
  const style = resolveTextStyle(
    node.typography,
    node.type === 'sticky' ? node.textColor : node.fill,
    styleAt(node.runs ?? [], 0),
  )
  return {
    color: style.fill,
    fontFamily: style.fontFamily,
    fontSize: `${style.fontSize}px`,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    textDecoration: style.underline ? 'underline' : 'none',
    letterSpacing: `${style.letterSpacing}px`,
    lineHeight: `${style.fontSize * style.lineHeight}px`,
  }
}

/** Total rotation of a node's ancestors, in degrees. */
const parentRotation = (entry: NodeEntry) =>
  entry.parents.reduce((total, parent) => total + parent.transform.rotation, 0)

/**
 * A node's frame on the canvas: its own size, unrotated, centred where it is
 * drawn. The canvas box is rotated with CSS, so its outline, handles and
 * hit area follow the element's actual shape.
 */
function worldFrame(entry: NodeEntry) {
  const bounds = worldBounds(entry)
  const { width, height } = entry.node.transform
  return {
    x: bounds.x + bounds.width / 2 - width / 2,
    y: bounds.y + bounds.height / 2 - height / 2,
    width,
    height,
  }
}

/** A world point in the node's parent space (the slide, or its group). */
function worldToParent(entry: NodeEntry, point: { x: number; y: number }) {
  const parent = entry.parents.at(-1)
  if (!parent) return point
  const parentEntry: NodeEntry = {
    node: parent,
    parents: entry.parents.slice(0, -1),
    path: entry.path.slice(0, -1),
  }
  return applyToPoint(invert(worldMatrix(parentEntry)), point)
}

const isLineNode = (node: SceneNode) =>
  node.type === 'shape' && node.geometry === 'line'

const MULTI_SELECTION_FRAME_ID = '__kofa_multi_selection_frame__'

/** A line only gets longer or shorter, from a round handle at each end, as in Pitch. */
const LINE_HANDLES = [
  {
    edge: 'w',
    label: 'start',
    position:
      'top-1/2 -left-3 -translate-y-1/2 pointer-coarse:-left-5.5 cursor-ew-resize',
  },
  {
    edge: 'e',
    label: 'end',
    position:
      'top-1/2 -right-3 -translate-y-1/2 pointer-coarse:-right-5.5 cursor-ew-resize',
  },
] as const

const resizeHandlesFor = (node: SceneNode) =>
  isLineNode(node) ? LINE_HANDLES : RESIZE_HANDLES

/** A hairline between panes that shows the accent while hovered or dragged. */
const RESIZE_HANDLE =
  'w-px shrink-0 bg-transparent transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none data-dragging:bg-accent max-[760px]:hidden'

type NodeClipboard = {
  entries: {
    node: SceneNode
    rootNode: SceneNode
    parentId: string | null
    offset: { x: number; y: number }
  }[]
  tracks: AnimationTrack[]
}

function canHandleWorkspaceShortcut(event: KeyboardEvent, allowControls = false) {
  const target = event.target
  if (!(target instanceof HTMLElement)) return true
  if (
    target.isContentEditable ||
    target.closest(
      'input, textarea, [contenteditable]:not([contenteditable="false"]), [role="region"][tabindex]',
    )
  )
    return false

  if (allowControls) return true
  return (
    !target.closest('button, a, select, [role="menuitem"]') ||
    !!target.closest('[data-node-id]')
  )
}

const TEXT_INPUT_TYPES = new Set([
  '',
  'text',
  'search',
  'url',
  'email',
  'tel',
  'password',
])

/**
 * Undo and redo work from anywhere in the editor (the canvas, the toolbar,
 * the panels) except while typing in a text field, which keeps its own undo.
 */
function canHandleHistoryShortcut(event: KeyboardEvent) {
  const target = event.target
  if (!(target instanceof HTMLElement)) return true
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return false
  if (target instanceof HTMLInputElement) return !TEXT_INPUT_TYPES.has(target.type)
  return true
}

export function WorkspaceEditor({
  document,
  setDocument,
  flush,
}: {
  document: PresentationDocument
  setDocument: (
    update: (document: PresentationDocument) => PresentationDocument,
  ) => void
  flush: () => Promise<void>
}) {
  const selectedSlideId = useWorkspaceStore((state) => state.selectedSlideId)
  const selectedNodeId = useWorkspaceStore((state) => state.selectedNodeId)
  const selectedNodeIds = useWorkspaceStore((state) => state.selectedNodeIds)
  const activeGroupPath = useWorkspaceStore((state) => state.activeGroupPath)
  const activePanel = useWorkspaceStore((state) => state.activePanel)
  const activePanelIndex = PANEL_TABS.findIndex((tab) => tab.panel === activePanel)
  const viewport = useWorkspaceStore((state) => state.viewport)
  const viewportRef = useRef(viewport)
  viewportRef.current = viewport
  const boxesRef = useRef<
    Record<string, { x: number; y: number; width: number; height: number }>
  >({})
  const selectSlide = useWorkspaceStore((state) => state.selectSlide)
  const selectNode = useWorkspaceStore((state) => state.selectNode)
  const selectNodes = useWorkspaceStore((state) => state.selectNodes)
  const setActiveGroupPath = useWorkspaceStore((state) => state.setActiveGroupPath)
  const exitGroup = useWorkspaceStore((state) => state.exitGroup)
  const togglePanel = useWorkspaceStore((state) => state.togglePanel)
  const setActivePanel = useWorkspaceStore((state) => state.setActivePanel)
  const setViewport = useWorkspaceStore((state) => state.setViewport)
  const [stageRef, stageSize] = useMeasure<HTMLDivElement>()
  const [history, setHistory] = useState(() => createHistory(document))
  const historyRef = useRef(history)
  const documentRef = useRef(document)
  const [styleRevertTarget, setStyleRevertTarget] = useState<PresentationStyle | null>(
    null,
  )
  const editGroup = useRef(false)
  const nodeClipboard = useRef<NodeClipboard | null>(null)
  const pendingNodePaste = useRef(false)
  const [titleDraft, setTitleDraft] = useState(document.title)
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
  const [textToolActive, setTextToolActive] = useState(false)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  const [commandPaletteInitialPage, setCommandPaletteInitialPage] = useState<
    string | null
  >(null)
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false)
  const [pendingFrameImageReplacementId, setPendingFrameImageReplacementId] = useState<
    string | null
  >(null)
  const [chartPickerOpen, setChartPickerOpen] = useState(false)
  const [spreadsheetImportRequest, setSpreadsheetImportRequest] =
    useState<SpreadsheetImportRequest | null>(null)
  const [tablePickerOpen, setTablePickerOpen] = useState(false)
  /** The Fill image whose picture is being positioned in its frame (ADR 0022). */
  const [croppingImageId, setCroppingImageId] = useState<string | null>(null)
  useEffect(() => {
    if (croppingImageId && !selectedNodeIds.includes(croppingImageId))
      setCroppingImageId(null)
  }, [croppingImageId, selectedNodeIds])
  /** The table cell being edited in place (ADR 0020). */
  const [editingCell, setEditingCell] = useState<
    (TableCell & { nodeId: string }) | null
  >(null)
  const textEditorRef = useRef<HTMLTextAreaElement>(null)
  const canvasWorldRef = useRef<HTMLDivElement>(null)
  const [expandedGroups, setExpandedGroups] = useState<string[]>(activeGroupPath)
  const [layerMenu] = useState(() => createMenuController<LayerMenuPayload>())
  const [positionAdvanced, setPositionAdvanced] = useAdvancedSection('design.position')
  const [showAnimationTimeline, setShowAnimationTimeline] =
    useAdvancedSection('animate.timeline')
  const [chartDockNode, setChartDockNode] = useState<ChartNode | null>(null)
  const [timelineController] = useState(createResizableController)
  const [timelineMaximized, setTimelineMaximized] = useState(false)
  const [shapeFill, setShapeFill] = useState<string>(SHAPE_COLORS[1].value)
  const [shapeCategory, setShapeCategory] = useState<ShapeCategory>('Essential')
  const [shapeCategoryDirection, setShapeCategoryDirection] = useState<
    'forward' | 'backward'
  >('forward')
  const [shapePickerOpen, setShapePickerOpen] = useState(false)
  const [chartDataOpen, setChartDataOpen] = useState(false)
  const [chartDataController] = useState(createResizableController)
  const [agentAccessEnabled, setAgentAccessEnabledState] = useState(false)
  // Remembered for this tab only, so a refresh keeps access on but a new tab
  // or a closed one starts with it off.
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(AGENT_ACCESS_KEY) === 'on')
        setAgentAccessEnabledState(true)
    } catch {
      // Storage can be unavailable; access then stays off.
    }
  }, [])
  const setAgentAccessEnabled = (enabled: boolean) => {
    setAgentAccessEnabledState(enabled)
    try {
      if (enabled) window.sessionStorage.setItem(AGENT_ACCESS_KEY, 'on')
      else window.sessionStorage.removeItem(AGENT_ACCESS_KEY)
    } catch {
      // Storage can be unavailable; the choice then lasts until the page closes.
    }
  }
  const [responsivePreviewWidth, setResponsivePreviewWidth] = useState<number | null>(
    null,
  )
  const [responsivePreviewDevice, setResponsivePreviewDevice] =
    useState<DeviceFrameId | null>(null)
  useEffect(() => setTitleDraft(document.title), [document.title])
  useEffect(() => {
    try {
      localStorage.setItem(
        `kofa:deck-format:${document.id}`,
        JSON.stringify({
          width: document.format.width,
          height: document.format.height,
        }),
      )
    } catch {
      // The editor works even if local storage is unavailable.
    }
  }, [document.id, document.format.height, document.format.width])
  const slide =
    document.slides.find((item) => item.id === selectedSlideId) ?? document.slides[0]!
  const responsiveMeasurement = useResponsiveMeasurement()
  const responsiveMeasurementRef = useRef(responsiveMeasurement)
  useEffect(() => {
    responsiveMeasurementRef.current = responsiveMeasurement
  }, [responsiveMeasurement])
  const responsiveIssues = useMemo(
    () =>
      slide.responsiveLayout
        ? responsiveIssuesForWidth(slide, 360, {
            format: document.format,
            ...responsiveMeasurement,
          })
        : [],
    [slide, document.format, responsiveMeasurement],
  )
  const responsivePreview = useMemo(
    () =>
      responsivePreviewWidth !== null
        ? resolveResponsiveSlideLayout(slide, responsivePreviewWidth, {
            format: document.format,
            ...responsiveMeasurement,
          })
        : null,
    [document.format, responsiveMeasurement, responsivePreviewWidth, slide],
  )
  const responsiveCustomScreen =
    responsivePreviewWidth === null
      ? undefined
      : customScreenForWidth(slide, responsivePreviewWidth)
  const responsivePreviewViewport =
    responsivePreviewWidth === null
      ? null
      : responsiveViewportForWidth(responsivePreviewWidth)
  // A desktop preview shows the authored slide scaled to the screen width,
  // as Present does.
  const responsivePreviewScale =
    responsivePreview?.mode === 'authored' && responsivePreviewWidth !== null
      ? responsivePreviewWidth / responsivePreview.width
      : 1
  const responsiveFrame =
    responsivePreviewDevice ??
    (responsivePreviewWidth === null
      ? null
      : responsiveFrameForWidth(responsivePreviewWidth))
  const presentSlide = document.slides.findIndex((item) => item.id === slide.id) + 1
  const previewFrame = useCanvasPreview(slide)
  const hasAnimationTimeline = useMemo(
    () => slideTimeline(slide).rows.length > 0,
    [slide],
  )
  const timelineDockWanted =
    activePanel === 'animate' && showAnimationTimeline && hasAnimationTimeline
  const timelineDockPresence = useDockPresence(timelineDockWanted)
  const sidebarPresence = useDockPresence(activePanel !== null, 150)
  const lastSidebarPanel = useRef(activePanel)
  useLayoutEffect(() => {
    if (activePanel !== null) lastSidebarPanel.current = activePanel
  }, [activePanel])
  const sidebarPanel =
    activePanel ?? (sidebarPresence.present ? lastSidebarPanel.current : null)
  const sidebarClosing = activePanel === null && sidebarPresence.present
  const activeGroupId = activeGroupPath.at(-1)
  const activeGroupEntry = activeGroupId
    ? findNode(slide.root, activeGroupId)
    : undefined
  const activeGroup =
    activeGroupEntry?.node.type === 'group' ? activeGroupEntry.node : undefined
  const selectedEntry = selectedNodeId
    ? findNode(slide.root, selectedNodeId)
    : undefined
  const selectedNode = selectedEntry?.node
  const selectedFrameGroup =
    selectedNode?.type === 'group' && selectedNode.frame
      ? selectedNode
      : selectedEntry?.parents.at(-1)?.frame
        ? selectedEntry.parents.at(-1)
        : undefined
  const selectedFrameImage = selectedFrameGroup?.children.find(
    (child): child is ImageNode => child.type === 'image',
  )
  const insertionGroupId = activeGroupId ?? selectedFrameGroup?.id
  const insertionGroupEntry = insertionGroupId
    ? findNode(slide.root, insertionGroupId)
    : undefined
  const insertionGroup =
    insertionGroupEntry?.node.type === 'group' ? insertionGroupEntry.node : undefined
  const nodes = activeGroup?.children ?? slide.root
  const insertionNodes = insertionGroup?.children ?? nodes
  const chartDockPresence = useDockPresence(
    chartDataOpen && selectedNode?.type === 'chart',
  )
  useEffect(() => {
    setChartDataOpen(selectedNode?.type === 'chart')
  }, [selectedNodeId, selectedSlideId])
  useEffect(() => {
    if (selectedNode?.type === 'chart') setChartDockNode(selectedNode)
  }, [selectedNode])
  useEffect(() => {
    if (chartDockPresence.present) {
      if (chartDataController.isCollapsed('chart-data')) {
        chartDataController.expand('chart-data')
      }
    } else {
      chartDataController.collapse('chart-data')
    }
  }, [chartDataController, chartDockPresence.present])
  useEffect(() => {
    if (timelineDockPresence.present) {
      if (timelineController.isCollapsed('animation-timeline')) {
        timelineController.expand('animation-timeline')
      }
    } else {
      timelineController.collapse('animation-timeline')
      setTimelineMaximized(false)
    }
  }, [timelineController, timelineDockPresence.present])
  const selectionEntries = selectedNodeIds
    .map((id) => findNode(slide.root, id))
    .filter((entry): entry is NonNullable<typeof entry> => !!entry)
  const selectionNodes = selectionEntries.map((entry) => entry.node)
  const isMultiSelection = selectionNodes.length > 1
  const selectionParentIds = new Set(
    selectionEntries.map((entry) => entry.parents.at(-1)?.id ?? null),
  )
  const canGroupSelection =
    isMultiSelection &&
    selectionParentIds.size === 1 &&
    selectionEntries.every((entry) => !isEffectivelyLocked(entry))
  const selectionTypes = new Set(selectionNodes.map((node) => node.type))
  const selectionTitle = isMultiSelection
    ? selectionTypes.size > 1
      ? 'Mixed blocks'
      : selectionNodes[0]?.type === 'text'
        ? 'Text'
        : selectionNodes[0]?.type === 'shape'
          ? 'Shapes'
          : selectionNodes[0]?.type === 'sticky'
            ? 'Sticky notes'
            : selectionNodes[0]?.type === 'image'
              ? 'Images'
              : 'Groups'
    : selectedNode?.name
  const selectionOpacityValue = selectionNodes[0]?.transform.opacity ?? 1
  const selectionOpacityMixed = selectionNodes.some(
    (node) => node.transform.opacity !== selectionOpacityValue,
  )
  const shadowValues = selectionNodes.map((node) =>
    node.type === 'shape'
      ? (node.style?.shadow ?? { preset: 'none' as const, strength: 35 })
      : node.type === 'sticky'
        ? (node.shadow ?? { preset: 'none' as const, strength: 35 })
        : null,
  )
  const supportsSharedShadow =
    isMultiSelection && shadowValues.every((value) => value !== null)
  const firstShadow = shadowValues[0] ?? null
  const selectionShadow =
    supportsSharedShadow && firstShadow
      ? {
          preset: firstShadow.preset as ShadowPreset,
          strength: firstShadow.strength,
          mixed: shadowValues.some(
            (value) =>
              !value ||
              value.preset !== firstShadow.preset ||
              value.strength !== firstShadow.strength,
          ),
        }
      : null
  const allSelectedText =
    isMultiSelection &&
    selectionNodes.length === selectedNodeIds.length &&
    selectionNodes.every((node): node is TextNode => node.type === 'text')
  const selectedTextNodesForPanel = allSelectedText
    ? (selectionNodes as TextNode[])
    : []
  const firstSelectedText = selectedTextNodesForPanel[0]
  const readTextStyle = <K extends keyof TextSelectionStyle>(
    key: K,
  ): TextSelectionStyle[K] | 'mixed' => {
    if (!firstSelectedText) return '' as TextSelectionStyle[K]
    const values = selectedTextNodesForPanel.map((node) => {
      if (key === 'textAlign') return node.typography.textAlign
      if (key === 'fontSize') return node.typography.fontSize
      if (key === 'fontWeight')
        return rangeStyleValue(
          node.text,
          node.runs ?? [],
          node.typography,
          node.fill,
          0,
          node.text.length,
          'fontWeight',
        )
      if (key === 'fontFamily')
        return rangeStyleValue(
          node.text,
          node.runs ?? [],
          node.typography,
          node.fill,
          0,
          node.text.length,
          'fontFamily',
        )
      if (key === 'fontStyle')
        return rangeStyleValue(
          node.text,
          node.runs ?? [],
          node.typography,
          node.fill,
          0,
          node.text.length,
          'fontStyle',
        )
      if (key === 'underline')
        return rangeStyleValue(
          node.text,
          node.runs ?? [],
          node.typography,
          node.fill,
          0,
          node.text.length,
          'underline',
        )
      return rangeStyleValue(
        node.text,
        node.runs ?? [],
        node.typography,
        node.fill,
        0,
        node.text.length,
        'fill',
      )
    })
    const first = values[0] as TextSelectionStyle[K]
    return values.some((value) => value !== first) ? 'mixed' : first
  }
  const multiTextStyle: TextSelectionStyle | null = firstSelectedText
    ? {
        fontFamily:
          readTextStyle('fontFamily') === 'mixed'
            ? firstSelectedText.typography.fontFamily
            : (readTextStyle('fontFamily') as string),
        fontSize: firstSelectedText.typography.fontSize,
        fontWeight:
          typeof readTextStyle('fontWeight') === 'number'
            ? (readTextStyle('fontWeight') as number)
            : firstSelectedText.typography.fontWeight,
        fontStyle: readTextStyle('fontStyle') === 'italic' ? 'italic' : 'normal',
        underline: readTextStyle('underline') === true,
        fill:
          readTextStyle('fill') === 'mixed'
            ? firstSelectedText.fill
            : (readTextStyle('fill') as string),
        textAlign: firstSelectedText.typography.textAlign,
      }
    : null
  const mixedMultiTextStyle: Partial<Record<keyof TextSelectionStyle, boolean>> =
    firstSelectedText
      ? {
          fontFamily: readTextStyle('fontFamily') === 'mixed',
          fontSize: selectedTextNodesForPanel.some(
            (node) =>
              node.typography.fontSize !== firstSelectedText.typography.fontSize,
          ),
          fontWeight: readTextStyle('fontWeight') === 'mixed',
          fontStyle: readTextStyle('fontStyle') === 'mixed',
          underline: readTextStyle('underline') === 'mixed',
          fill: readTextStyle('fill') === 'mixed',
          textAlign: selectedTextNodesForPanel.some(
            (node) =>
              node.typography.textAlign !== firstSelectedText.typography.textAlign,
          ),
        }
      : {}
  const canDeleteSelection = selectedNodeIds.some((id) => {
    const entry = findNode(slide.root, id)
    return !!entry && !isEffectivelyLocked(entry)
  })
  const selectedTextNode = selectedNode?.type === 'text' ? selectedNode : null
  const currentTextSelection =
    selectedTextNode && textSelection.nodeId === selectedTextNode.id
      ? textSelection
      : { nodeId: selectedTextNode?.id ?? '', start: 0, end: 0 }
  const hasTextSelection = currentTextSelection.end > currentTextSelection.start
  /**
   * What text styling applies to: the highlighted characters, or the whole
   * text box when nothing is highlighted (as in Pitch). Lists keep using the
   * cursor's paragraph.
   */
  const textStyleRange = hasTextSelection
    ? currentTextSelection
    : {
        nodeId: selectedTextNode?.id ?? '',
        start: 0,
        end: selectedTextNode?.text.length ?? 0,
      }
  const canStyleText = !!selectedTextNode && textStyleRange.end > textStyleRange.start
  const selectedParagraphKinds = selectedTextNode
    ? listKindsInRange(
        selectedTextNode.text,
        selectedTextNode.paragraphs ?? [],
        currentTextSelection.start,
        currentTextSelection.end,
      )
    : []
  const uniqueParagraphKinds = new Set(selectedParagraphKinds)
  const selectedParagraphList: ListKind | 'mixed' | null =
    uniqueParagraphKinds.size > 1 ? 'mixed' : (selectedParagraphKinds[0] ?? null)
  const bulletListState = getListButtonState(selectedParagraphKinds, 'bullet')
  const numberListState = getListButtonState(selectedParagraphKinds, 'number')
  const selectedFontFamily = selectedTextNode
    ? canStyleText
      ? rangeStyleValue(
          selectedTextNode.text,
          selectedTextNode.runs ?? [],
          selectedTextNode.typography,
          selectedTextNode.fill,
          textStyleRange.start,
          textStyleRange.end,
          'fontFamily',
        )
      : selectedTextNode.typography.fontFamily
    : ''
  const selectedFontWeight =
    selectedTextNode && canStyleText
      ? rangeStyleValue(
          selectedTextNode.text,
          selectedTextNode.runs ?? [],
          selectedTextNode.typography,
          selectedTextNode.fill,
          textStyleRange.start,
          textStyleRange.end,
          'fontWeight',
        )
      : (selectedTextNode?.typography.fontWeight ?? 400)
  const selectedFontStyle =
    selectedTextNode && canStyleText
      ? rangeStyleValue(
          selectedTextNode.text,
          selectedTextNode.runs ?? [],
          selectedTextNode.typography,
          selectedTextNode.fill,
          textStyleRange.start,
          textStyleRange.end,
          'fontStyle',
        )
      : 'normal'
  const selectedUnderline =
    selectedTextNode && canStyleText
      ? rangeStyleValue(
          selectedTextNode.text,
          selectedTextNode.runs ?? [],
          selectedTextNode.typography,
          selectedTextNode.fill,
          textStyleRange.start,
          textStyleRange.end,
          'underline',
        )
      : false
  const selectedTextFill =
    selectedTextNode && canStyleText
      ? rangeStyleValue(
          selectedTextNode.text,
          selectedTextNode.runs ?? [],
          selectedTextNode.typography,
          selectedTextNode.fill,
          textStyleRange.start,
          textStyleRange.end,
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
    typeof selectedTextFill === 'string' &&
    /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(selectedTextFill)
      ? selectedTextFill
      : '#282925'
  // The slide is a page on the stage; zoom scales the page (Pitch-style).
  const stage = { width: stageSize.width ?? 640, height: stageSize.height ?? 360 }
  const page = { width: document.format.width, height: document.format.height }
  /** True until the user zooms or pans: the slide stays fitted as the stage resizes. */
  const [fitMode, setFitMode] = useState(true)
  const [dragDraft, setDragDraft] = useState<{
    key: string
    box: { x: number; y: number; width: number; height: number }
    /** Alignment guides to draw while dragging (ADR 0015). */
    guides: readonly { x1: number; y1: number; x2: number; y2: number }[]
  } | null>(null)
  const commitDocument = useCallback(
    (
      update: (current: PresentationDocument) => PresentationDocument,
      options: HistoryCommitOptions = {},
    ) => {
      const current = documentRef.current
      // Tables keep their stored height equal to their laid-out rows (ADR 0020).
      const next = fitChangedTables(update(current), current)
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
  // Change the hand-made arrangement of the previewed phone or tablet screen.
  // Returning undefined removes it, so the screen follows auto layout again.
  const updateCustomScreen = (
    update: (screen: ResponsiveCustomScreen) => ResponsiveCustomScreen | undefined,
  ) => {
    const viewport = responsivePreviewViewport
    if (viewport !== 'mobile' && viewport !== 'tablet') return
    commitDocument((current) => ({
      ...current,
      slides: current.slides.map((item) => {
        const screen = item.responsiveLayout?.screens?.[viewport]
        if (item.id !== slide.id || !item.responsiveLayout || !screen) return item
        const { [viewport]: _previous, ...others } = item.responsiveLayout.screens ?? {}
        const next = update(screen)
        const screens = next ? { ...others, [viewport]: next } : others
        return {
          ...item,
          responsiveLayout: {
            ...item.responsiveLayout,
            screens: Object.keys(screens).length > 0 ? screens : undefined,
          },
        }
      }),
    }))
  }
  const customizeScreen = () => {
    const viewport = responsivePreviewViewport
    if (
      responsivePreviewWidth === null ||
      (viewport !== 'mobile' && viewport !== 'tablet')
    )
      return
    const screen = createCustomScreen(slide, responsivePreviewWidth, {
      format: document.format,
      ...responsiveMeasurement,
    })
    if (!screen) return
    commitDocument((current) => ({
      ...current,
      slides: current.slides.map((item) =>
        item.id === slide.id && item.responsiveLayout
          ? {
              ...item,
              responsiveLayout: {
                ...item.responsiveLayout,
                screens: { ...item.responsiveLayout.screens, [viewport]: screen },
              },
            }
          : item,
      ),
    }))
  }
  const commitEdit = useCallback(
    (update: (current: PresentationDocument) => PresentationDocument) => {
      const committed = commitDocument(update, {
        mode: editGroup.current ? 'replace' : 'push',
      })
      if (committed) editGroup.current = true
    },
    [commitDocument],
  )
  const applyStyle = useCallback(
    (style: PresentationStyle) => {
      setStyleRevertTarget(documentRef.current.style)
      commitDocument((current) => applyPresentationStyle(current, style))
    },
    [commitDocument],
  )
  const revertStyle = useCallback(
    (style: PresentationStyle) => {
      commitDocument((current) => applyPresentationStyle(current, style))
    },
    [commitDocument],
  )
  const rotateStyleColors = useCallback(() => {
    const current = documentRef.current
    setStyleRevertTarget(current.style)
    const style = rotatePresentationStyle(current.style, crypto.randomUUID())
    commitDocument((document) => applyPresentationStyle(document, style))
  }, [commitDocument])
  /**
   * After inserting something, put the keyboard on the canvas, so Delete,
   * arrow nudge and Mod+D act on the new element at once instead of on the
   * toolbar or menu button. Two frames let a closing popover return focus to
   * its trigger before the canvas takes it.
   */
  const focusCanvasSoon = useCallback(() => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        globalThis.document
          .querySelector<HTMLElement>('[aria-label^="Presentation canvas"]')
          ?.focus({ preventScroll: true }),
      ),
    )
  }, [])

  const { importFiles, insertAsset } = useImageInsertion({
    documentRef,
    slideId: slide.id,
    activeGroupId: insertionGroupId,
    slideSize: document.format,
    commitDocument,
    selectNodes: (ids) => {
      const target = insertionGroupId
        ? findNode(slide.root, insertionGroupId)
        : undefined
      const insertedIntoClosedFrame =
        target?.node.type === 'group' &&
        !!target.node.frame &&
        !activeGroupPath.includes(target.node.id)
      if (insertedIntoClosedFrame) {
        selectNodes([target.node.id])
      } else {
        selectNodes(ids)
      }
      settleIn(ids)
      focusCanvasSoon()
    },
  })

  const imageNames = useMemo(() => {
    const names = new Map<string, string>()
    for (const item of document.slides) {
      for (const { node } of walkNodes(item.root)) {
        if (node.type === 'image') names.set(node.assetId, node.name)
      }
    }
    return names
  }, [document.slides])

  const { importFiles: replaceImageFiles, message: replaceImageMessage } =
    useImageReplacement({
      documentRef,
      nodeId: selectedNode?.type === 'image' ? selectedNode.id : undefined,
      commitDocument,
    })

  const recordTextSelection = (nodeId: string, start: number, end: number) => {
    const next = { nodeId, start, end }
    setTextSelection(next)
  }

  const applyTextStyle = (patch: TextRunStylePatch) => {
    if (!selectedTextNode || !canStyleText) return

    const { start, end } = textStyleRange
    editGroup.current = false
    commitDocument((current) =>
      updateTextNode(current, selectedTextNode.id, (node) => ({
        ...node,
        runs: applyRunStyle(node.text, node.runs ?? [], start, end, patch),
      })),
    )
  }

  const applyMultiTextStyle = (patch: Partial<TextSelectionStyle>) => {
    if (selectedTextNodesForPanel.length < 2) return

    const runPatch: TextRunStylePatch = {}
    const typographyPatch: Partial<TextNode['typography']> = {}
    if (patch.fontFamily !== undefined) {
      runPatch.fontFamily = patch.fontFamily
      typographyPatch.fontFamily = patch.fontFamily
    }
    if (patch.fontSize !== undefined) {
      runPatch.fontSize = patch.fontSize
      typographyPatch.fontSize = patch.fontSize
    }
    if (patch.fontWeight !== undefined) {
      runPatch.fontWeight = patch.fontWeight
      typographyPatch.fontWeight = patch.fontWeight
    }
    if (patch.fontStyle !== undefined) runPatch.fontStyle = patch.fontStyle
    if (patch.underline !== undefined) runPatch.underline = patch.underline
    if (patch.fill !== undefined) runPatch.fill = patch.fill
    if (patch.textAlign !== undefined) typographyPatch.textAlign = patch.textAlign

    commitEdit((current) => {
      let updated = current
      for (const { id } of selectedTextNodesForPanel) {
        updated = updateTextNode(updated, id, (node) => {
          if (node.type !== 'text') return node
          const next: TextNode = {
            ...node,
            fill: patch.fill ?? node.fill,
            typography: { ...node.typography, ...typographyPatch },
          }
          if (Object.keys(runPatch).length > 0 && node.text.length > 0) {
            next.runs = applyRunStyle(
              node.text,
              node.runs ?? [],
              0,
              node.text.length,
              runPatch,
            )
          }
          return next
        })
      }
      return updated
    })
  }

  const applyParagraphList = (list: ListKind) => {
    if (!selectedTextNode) return

    const { start, end } = currentTextSelection
    const patch =
      selectedParagraphList === list ? { list: null, level: null } : { list }
    editGroup.current = false
    commitDocument((current) =>
      updateTextNode(current, selectedTextNode.id, (node) => {
        const paragraphs = applyParagraphStyle(
          node.text,
          node.paragraphs ?? [],
          start,
          end,
          patch,
        )
        return sameParagraphRuns(paragraphs, node.paragraphs ?? [])
          ? node
          : { ...node, paragraphs }
      }),
    )
  }

  const handleTextKeyDown = (
    event: ReactKeyboardEvent<HTMLTextAreaElement>,
    node: TextEditableNode,
  ) => {
    const { selectionStart, selectionEnd } = event.currentTarget

    if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault()
      event.stopPropagation()

      let nextText = node.text
      let nextCaret = selectionStart
      const editor = event.currentTarget
      commitEdit((current) =>
        updateTextNode(current, node.id, (currentNode) => {
          if (selectionStart === selectionEnd) {
            const inserted = insertParagraphBreak(
              currentNode.text,
              currentNode.runs ?? [],
              currentNode.paragraphs ?? [],
              selectionStart,
            )
            nextText = inserted.text
            nextCaret = inserted.handled ? selectionStart : selectionStart + 1
            return withTextState(
              currentNode,
              inserted.text,
              inserted.runs,
              inserted.paragraphs,
            )
          }

          const removed = spliceRichText(
            currentNode.text,
            currentNode.runs ?? [],
            selectionStart,
            selectionEnd - selectionStart,
            '',
          )
          const paragraphsAfterRemoval = spliceParagraphs(
            currentNode.text,
            currentNode.paragraphs ?? [],
            selectionStart,
            selectionEnd - selectionStart,
          )
          const inserted = spliceRichText(
            removed.text,
            removed.runs,
            selectionStart,
            0,
            '\n',
          )
          nextText = inserted.text
          nextCaret = selectionStart + 1
          return withTextState(
            currentNode,
            inserted.text,
            inserted.runs,
            spliceParagraphs(
              removed.text,
              paragraphsAfterRemoval,
              selectionStart,
              0,
              '\n',
            ),
          )
        }),
      )

      recordTextSelection(node.id, nextCaret, nextCaret)
      window.requestAnimationFrame(() => {
        if (editor.isConnected && editor.value === nextText) {
          editor.setSelectionRange(nextCaret, nextCaret)
        }
      })
      return
    }

    if (event.key !== 'Tab' || event.metaKey || event.ctrlKey || event.altKey) return

    const styles = paragraphStyles(node.text, node.paragraphs ?? [])
    const hasListParagraph = paragraphIndexesInRange(
      node.text,
      selectionStart,
      selectionEnd,
    ).some((index) => styles[index]?.list)
    if (!hasListParagraph) return

    event.preventDefault()
    event.stopPropagation()
    editGroup.current = false
    commitDocument((current) =>
      updateTextNode(current, node.id, (currentNode) => {
        const paragraphs = indentParagraphs(
          currentNode.text,
          currentNode.paragraphs ?? [],
          selectionStart,
          selectionEnd,
          event.shiftKey ? -1 : 1,
        )
        return sameParagraphRuns(paragraphs, currentNode.paragraphs ?? [])
          ? currentNode
          : { ...currentNode, paragraphs }
      }),
    )
    recordTextSelection(node.id, selectionStart, selectionEnd)
  }

  const updateSelectedText = (
    text: string,
    selectionStart: number,
    selectionEnd: number,
  ) => {
    if (!editingTextId) return

    const nodeId = editingTextId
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
        const paragraphs = spliceParagraphs(
          node.text,
          node.paragraphs ?? [],
          change.start,
          change.deleteCount,
          change.insert,
        )
        return withTextState(node, updated.text, updated.runs, paragraphs)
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
      const previousStyle = historyRef.current.present.style
      if (nextHistory.present.style.id !== previousStyle.id) {
        setStyleRevertTarget(previousStyle)
      }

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
  /**
   * Elements inserted from the toolbar settle in (kd-appear), so the eye finds
   * where they landed. Paste and duplicate are keyboard-fast and stay instant.
   */
  const [appearingIds, setAppearingIds] = useState<ReadonlySet<string>>(() => new Set())
  const appearTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastPastedIds = useRef<string[]>([])

  /** Rotation and rotated-resize drags (canvas): one undo step each. */
  const rotateGesture = useRef<
    | {
        kind: 'node'
        nodeId: string
        world: number
        parent: number
      }
    | {
        kind: 'selection'
        center: { x: number; y: number }
        nodes: Array<{
          id: string
          center: { x: number; y: number }
          world: number
        }>
      }
    | null
  >(null)
  const frameGesture = useRef<{
    nodeId: string
    handle: FrameHandle
    frame: RotatedFrame
    lockAspect: boolean
  } | null>(null)
  const [rotationBadge, setRotationBadge] = useState<{
    angle: number
    x: number
    y: number
  } | null>(null)
  const settleIn = useCallback((ids: readonly string[]) => {
    if (appearTimer.current) clearTimeout(appearTimer.current)
    setAppearingIds(new Set(ids))
    appearTimer.current = setTimeout(() => setAppearingIds(new Set()), 400)
  }, [])
  useEffect(
    () => () => {
      if (appearTimer.current) clearTimeout(appearTimer.current)
    },
    [],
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

  /** Restacks every selected layer within its own group or the slide root. */
  const arrangeSelectedNode = useCallback(
    (position: ArrangePosition) => {
      if (selectedNodeIds.length === 0) return
      commitDocument((current) => {
        const currentSlide = current.slides.find((item) => item.id === slide.id)
        if (!currentSlide) return current

        const parentGroups = new Map<string | null, Set<string>>()
        for (const id of selectedNodeIds) {
          const entry = findNode(currentSlide.root, id)
          if (!entry || isEffectivelyLocked(entry)) continue
          const parentId = entry.parents.at(-1)?.id ?? null
          const group = parentGroups.get(parentId) ?? new Set<string>()
          group.add(id)
          parentGroups.set(parentId, group)
        }

        let updated = current
        for (const [parentId, selectedIds] of parentGroups) {
          const root = updated.slides.find((item) => item.id === slide.id)!.root
          const parent = parentId ? findNode(root, parentId)?.node : undefined
          const siblings = parent?.type === 'group' ? parent.children : root
          const order = paintOrdered(siblings).map((node) => node.id)
          const selectedOrder = order.filter((id) => selectedIds.has(id))
          let nextOrder = [...order]

          if (position === 'front') {
            nextOrder = [
              ...order.filter((id) => !selectedIds.has(id)),
              ...selectedOrder,
            ]
          } else if (position === 'back') {
            nextOrder = [
              ...selectedOrder,
              ...order.filter((id) => !selectedIds.has(id)),
            ]
          } else if (position === 'forward') {
            for (let index = nextOrder.length - 2; index >= 0; index -= 1) {
              if (
                selectedIds.has(nextOrder[index]!) &&
                !selectedIds.has(nextOrder[index + 1]!)
              ) {
                ;[nextOrder[index], nextOrder[index + 1]] = [
                  nextOrder[index + 1]!,
                  nextOrder[index]!,
                ]
              }
            }
          } else {
            for (let index = 1; index < nextOrder.length; index += 1) {
              if (
                selectedIds.has(nextOrder[index]!) &&
                !selectedIds.has(nextOrder[index - 1]!)
              ) {
                ;[nextOrder[index - 1], nextOrder[index]] = [
                  nextOrder[index]!,
                  nextOrder[index - 1]!,
                ]
              }
            }
          }

          nextOrder.forEach((id, index) => {
            if (order[index] !== id) updated = reorderNode(updated, id, index)
          })
        }
        return updated
      })
    },
    [commitDocument, selectedNodeIds, slide.id],
  )

  const alignSelection = useCallback(
    (alignment: SelectionAlignment) => {
      const ids = selectionEntries
        .filter((entry) => !isEffectivelyLocked(entry))
        .map((entry) => entry.node.id)
      if (ids.length < 2) return

      commitDocument((current) => {
        const currentSlide = current.slides.find((item) => item.id === slide.id)
        if (!currentSlide) return current
        const selection = selectionBounds(currentSlide.root, ids)
        if (!selection) return current
        let updated = current

        for (const id of ids) {
          const root = updated.slides.find((item) => item.id === slide.id)!.root
          const entry = findNode(root, id)
          if (!entry) continue
          const bounds = worldBounds(entry)
          const delta = {
            x:
              alignment === 'left'
                ? selection.x - bounds.x
                : alignment === 'horizontal-center'
                  ? selection.x + selection.width / 2 - (bounds.x + bounds.width / 2)
                  : alignment === 'right'
                    ? selection.x + selection.width - (bounds.x + bounds.width)
                    : 0,
            y:
              alignment === 'top'
                ? selection.y - bounds.y
                : alignment === 'vertical-center'
                  ? selection.y + selection.height / 2 - (bounds.y + bounds.height / 2)
                  : alignment === 'bottom'
                    ? selection.y + selection.height - (bounds.y + bounds.height)
                    : 0,
          }
          if (!delta.x && !delta.y) continue
          const local = worldDeltaToParent(entry, delta)
          updated = updateNodeDeep(updated, id, (node) => ({
            ...node,
            transform: {
              ...node.transform,
              x: node.transform.x + local.x,
              y: node.transform.y + local.y,
            },
          }))
        }
        return updated
      })
    },
    [commitDocument, selectionEntries, slide.id],
  )

  const distributeSelection = useCallback(
    (axis: SelectionDistribution) => {
      const entries = selectionEntries.filter((entry) => !isEffectivelyLocked(entry))
      if (entries.length < 3) return
      const positioned = entries
        .map((entry) => ({ entry, bounds: worldBounds(entry) }))
        .sort((a, b) =>
          axis === 'horizontal' ? a.bounds.x - b.bounds.x : a.bounds.y - b.bounds.y,
        )
      const start =
        axis === 'horizontal' ? positioned[0]!.bounds.x : positioned[0]!.bounds.y
      const last = positioned.at(-1)!.bounds
      const end = axis === 'horizontal' ? last.x + last.width : last.y + last.height
      const totalSize = positioned.reduce(
        (sum, item) =>
          sum + (axis === 'horizontal' ? item.bounds.width : item.bounds.height),
        0,
      )
      const gap = (end - start - totalSize) / (positioned.length - 1)
      let cursor = start
      const targets = positioned.map(({ entry, bounds }) => {
        const size = axis === 'horizontal' ? bounds.width : bounds.height
        const target = { id: entry.node.id, start: cursor }
        cursor += size + gap
        return target
      })

      commitDocument((current) => {
        let updated = current
        for (const target of targets) {
          const root = updated.slides.find((item) => item.id === slide.id)?.root
          if (!root) return current
          const entry = findNode(root, target.id)
          if (!entry) continue
          const bounds = worldBounds(entry)
          const currentStart = axis === 'horizontal' ? bounds.x : bounds.y
          const delta =
            axis === 'horizontal'
              ? { x: target.start - currentStart, y: 0 }
              : { x: 0, y: target.start - currentStart }
          if (!delta.x && !delta.y) continue
          const local = worldDeltaToParent(entry, delta)
          updated = updateNodeDeep(updated, target.id, (node) => ({
            ...node,
            transform: {
              ...node.transform,
              x: node.transform.x + local.x,
              y: node.transform.y + local.y,
            },
          }))
        }
        return updated
      })
    },
    [commitDocument, selectionEntries, slide.id],
  )

  const updateSelectionOpacity = (opacity: number) => {
    commitEdit((current) => {
      let updated = current
      for (const entry of selectionEntries) {
        if (isEffectivelyLocked(entry)) continue
        updated = updateNodeDeep(updated, entry.node.id, (node) => ({
          ...node,
          transform: { ...node.transform, opacity },
        }))
      }
      return updated
    })
  }

  const updateSelectionShadow = (shadow: {
    preset: ShadowPreset
    strength: number
  }) => {
    commitEdit((current) => {
      let updated = current
      for (const entry of selectionEntries) {
        if (isEffectivelyLocked(entry)) continue
        updated = updateNodeDeep(updated, entry.node.id, (node) => {
          if (node.type === 'shape')
            return { ...node, style: { ...node.style, shadow } }
          if (node.type === 'sticky') return { ...node, shadow }
          return node
        })
      }
      return updated
    })
  }

  const showCommandPalette = (page: string | null = null) => {
    setTextToolActive(false)
    setCommandPaletteInitialPage(page)
    setCommandPaletteOpen(true)
  }

  useHotkeys(
    ARRANGE_ACTIONS.map(({ position, hotkey }) => ({
      hotkey,
      callback: (event: KeyboardEvent) => {
        if (!canHandleWorkspaceShortcut(event) || selectedNodeIds.length !== 1) return
        event.preventDefault()
        arrangeSelectedNode(position)
      },
    })),
  )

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

  const nudgeSelection = useCallback(
    (x: number, y: number) => {
      if (selectedNodeIds.length === 0) return false

      return commitDocument((current) => {
        let updated = current
        const currentSlide = current.slides.find((item) => item.id === slide.id)
        if (!currentSlide) return current

        for (const nodeId of selectedNodeIds) {
          const entry = findNode(currentSlide.root, nodeId)
          if (!entry || isEffectivelyLocked(entry)) continue
          const delta = worldDeltaToParent(entry, { x, y })
          updated = updateNodeDeep(updated, nodeId, (node) => ({
            ...node,
            transform: {
              ...node.transform,
              x: node.transform.x + delta.x,
              y: node.transform.y + delta.y,
            },
          }))
        }

        return updated
      })
    },
    [commitDocument, selectedNodeIds, slide.id],
  )

  const altDragCopy = useRef(false)
  const copySelection = useCallback(() => {
    const currentSlide = documentRef.current.slides.find((item) => item.id === slide.id)
    if (!currentSlide || selectedNodeIds.length === 0) return false

    const selected = new Set(selectedNodeIds)
    const entries = selectedNodeIds
      .map((nodeId) => findNode(currentSlide.root, nodeId))
      .filter((entry): entry is NonNullable<typeof entry> => !!entry)
      .filter((entry) => !entry.parents.some((parent) => selected.has(parent.id)))
      .map((entry) => ({
        node: entry.node,
        rootNode: entry.parents.reduceRight(
          (node, parent) => bakeIntoParent(parent, node),
          entry.node,
        ),
        parentId: entry.parents.at(-1)?.id ?? null,
        offset: altDragCopy.current
          ? { x: 0, y: 0 }
          : worldDeltaToParent(entry, { x: 20, y: 20 }),
      }))
    if (entries.length === 0) return false

    const copiedNodeIds = new Set(
      entries.flatMap(({ node }) =>
        [...walkNodes([node])].map((entry) => entry.node.id),
      ),
    )
    nodeClipboard.current = {
      entries,
      tracks: currentSlide.timeline.tracks.filter((track) =>
        copiedNodeIds.has(track.targetNodeId),
      ),
    }
    return true
  }, [selectedNodeIds, slide.id])

  const pasteSelection = useCallback(() => {
    const clipboard = nodeClipboard.current
    if (!clipboard || clipboard.entries.length === 0) return false

    const idMap = new Map<string, string>()
    const cloneNode = (
      node: SceneNode,
      offset: { x: number; y: number },
    ): SceneNode => {
      const id = crypto.randomUUID()
      idMap.set(node.id, id)
      const { continuityId: _continuityId, ...withoutContinuity } = node
      const transform = {
        ...node.transform,
        x: node.transform.x + offset.x,
        y: node.transform.y + offset.y,
      }

      return withoutContinuity.type === 'group'
        ? {
            ...withoutContinuity,
            id,
            transform,
            children: withoutContinuity.children.map((child) =>
              cloneNode(child, { x: 0, y: 0 }),
            ),
          }
        : { ...withoutContinuity, id, transform }
    }

    const currentSlide = documentRef.current.slides.find((item) => item.id === slide.id)
    const pasted = clipboard.entries.map(({ node, rootNode, parentId, offset }) => {
      const parent =
        parentId && currentSlide ? findNode(currentSlide.root, parentId) : null
      const canUseParent =
        !!parent && parent.node.type === 'group' && !isEffectivelyLocked(parent)
      const useRootCopy = parentId !== null && !canUseParent
      return {
        node: cloneNode(
          useRootCopy ? rootNode : node,
          useRootCopy ? { x: 20, y: 20 } : offset,
        ),
        parentId: canUseParent ? parentId : null,
      }
    })
    const copiedTracks = clipboard.tracks.flatMap((track) => {
      const targetNodeId = idMap.get(track.targetNodeId)
      return targetNodeId ? [{ ...track, id: crypto.randomUUID(), targetNodeId }] : []
    })
    let insertedIds: string[] = []
    const committed = commitDocument((current) => {
      let updated = current
      if (!current.slides.some((item) => item.id === slide.id)) return current

      for (const { node, parentId } of pasted) {
        if (parentId) {
          const parent = findNode(
            updated.slides.find((item) => item.id === slide.id)!.root,
            parentId,
          )
          if (!parent || parent.node.type !== 'group' || isEffectivelyLocked(parent))
            return current
          const topZ = Math.max(
            -1,
            ...parent.node.children.map((child) => child.transform.zIndex),
          )
          const placed = {
            ...node,
            transform: { ...node.transform, zIndex: topZ + 1 },
          }
          updated = updateNodeDeep(updated, parentId, (group) =>
            group.type === 'group'
              ? normalizeGroup({ ...group, children: [...group.children, placed] })
              : group,
          )
        } else {
          const root = updated.slides.find((item) => item.id === slide.id)!.root
          const topZ = Math.max(-1, ...root.map((child) => child.transform.zIndex))
          const placed = {
            ...node,
            transform: { ...node.transform, zIndex: topZ + 1 },
          }
          updated = {
            ...updated,
            slides: updated.slides.map((item) =>
              item.id === slide.id ? { ...item, root: [...item.root, placed] } : item,
            ),
          }
        }
      }

      const updatedSlide = updated.slides.find((item) => item.id === slide.id)!
      if (copiedTracks.length > 0) {
        updated = {
          ...updated,
          slides: updated.slides.map((item) =>
            item.id === slide.id
              ? {
                  ...item,
                  timeline: {
                    ...item.timeline,
                    tracks: [...updatedSlide.timeline.tracks, ...copiedTracks],
                  },
                }
              : item,
          ),
        }
      }
      insertedIds = pasted.map(({ node }) => node.id)
      return updated
    })

    if (committed) {
      lastPastedIds.current = insertedIds
      selectNodes(insertedIds)
      focusCanvasSoon()
    }
    return committed
  }, [commitDocument, focusCanvasSoon, selectNodes, slide.id])

  const duplicateSelection = useCallback(() => {
    if (!copySelection()) return false
    return pasteSelection()
  }, [copySelection, pasteSelection])

  const duplicateForAltDrag = useCallback(
    (id: string, event: PointerEvent) => {
      if (
        !selectedNodeIds.includes(id) ||
        selectedNodeIds.some((nodeId) => {
          const entry = findNode(slide.root, nodeId)
          return !entry || isEffectivelyLocked(entry)
        })
      )
        return false
      const originalDocument = documentRef.current
      const originalIds = [...selectedNodeIds]
      let duplicateIds: string[] = []
      let duplicateMode = false
      const start = { x: event.clientX, y: event.clientY }
      let moved = false
      let finished = false
      const activeIds = () => (duplicateMode ? duplicateIds : originalIds)
      const changeMode = (duplicate: boolean) => {
        if (finished || duplicateMode === duplicate) return
        commitDocument(() => originalDocument, { mode: 'replace' })
        setDragDraft(null)
        duplicateMode = false
        selectNodes(originalIds)
        if (!duplicate) return
        altDragCopy.current = true
        const created = duplicateSelection()
        altDragCopy.current = false
        if (!created) return
        duplicateIds = [...lastPastedIds.current]
        duplicateMode = true
      }
      const move = (moveEvent: PointerEvent) => {
        const first = activeIds()[0]
        const entry = first
          ? findNode(
              documentRef.current.slides.find((item) => item.id === slide.id)!.root,
              first,
            )
          : undefined
        const origin = first
          ? (boxesRef.current[first] ?? (entry ? worldFrame(entry) : undefined))
          : undefined
        if (!first || !origin) return
        const zoom = Math.max(0.05, viewportRef.current.zoom)
        const dx = (moveEvent.clientX - start.x) / zoom
        const dy = (moveEvent.clientY - start.y) / zoom
        if (Math.hypot(dx, dy) > 2) moved = true
        setDragDraft({
          key: first,
          box: { ...origin, x: origin.x + dx, y: origin.y + dy },
          guides: [],
        })
      }
      const cleanup = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', end, true)
        window.removeEventListener('pointercancel', onCancel, true)
        window.removeEventListener('keydown', onKeyDown, true)
        window.removeEventListener('keyup', onKeyUp, true)
      }
      const end = (upEvent: PointerEvent) => {
        if (finished) return
        finished = true
        cleanup()
        const zoom = Math.max(0.05, viewportRef.current.zoom)
        const dx = (upEvent.clientX - start.x) / zoom
        const dy = (upEvent.clientY - start.y) / zoom
        setDragDraft(null)
        const finalIds = activeIds()
        if (moved && (dx || dy)) {
          commitDocument(
            (current) => {
              let updated = current
              const root = () =>
                updated.slides.find((item) => item.id === slide.id)?.root
              for (const nodeId of finalIds) {
                const entry = root() ? findNode(root()!, nodeId) : undefined
                if (!entry || isEffectivelyLocked(entry)) continue
                const localDelta = worldDeltaToParent(entry, { x: dx, y: dy })
                updated = updateNodeDeep(updated, nodeId, (node) => ({
                  ...node,
                  transform: {
                    ...node.transform,
                    x: node.transform.x + localDelta.x,
                    y: node.transform.y + localDelta.y,
                  },
                }))
              }
              return updated
            },
            { mode: duplicateMode ? 'replace' : 'push' },
          )
        }
        selectNodes(finalIds)
        focusCanvasSoon()
      }
      const onCancel = (cancelEvent: PointerEvent) => end(cancelEvent)
      const onKeyDown = (keyEvent: KeyboardEvent) => {
        if (keyEvent.key === 'Alt' && !keyEvent.repeat) changeMode(true)
      }
      const onKeyUp = (keyEvent: KeyboardEvent) => {
        if (keyEvent.key === 'Alt') changeMode(false)
      }
      changeMode(event.altKey)
      if (!duplicateMode) return false
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', end, true)
      window.addEventListener('pointercancel', onCancel, true)
      window.addEventListener('keydown', onKeyDown, true)
      window.addEventListener('keyup', onKeyUp, true)
      return true
    },
    [
      commitDocument,
      duplicateSelection,
      focusCanvasSoon,
      selectNodes,
      selectedNodeIds,
      slide.id,
      slide.root,
    ],
  )
  const altDragHandlerRef = useRef(duplicateForAltDrag)
  altDragHandlerRef.current = duplicateForAltDrag
  const handleAltDrag = useCallback(
    (id: string, event: PointerEvent) => altDragHandlerRef.current(id, event),
    [],
  )

  const nudge = (
    event: KeyboardEvent,
    x: number,
    y: number,
    emptySelectionSlideDirection?: -1 | 1,
  ) => {
    if (event.defaultPrevented || !canHandleWorkspaceShortcut(event)) return
    if (selectedNodeIds.length === 0 && emptySelectionSlideDirection) {
      const currentIndex = document.slides.findIndex((item) => item.id === slide.id)
      if (currentIndex < 0 || document.slides.length === 0) return
      const nextIndex =
        (currentIndex + emptySelectionSlideDirection + document.slides.length) %
        document.slides.length
      event.preventDefault()
      selectSlide(document.slides[nextIndex]!.id)
      return
    }
    if (!nudgeSelection(x, y)) return
    event.preventDefault()
  }

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target
      if (
        !(target instanceof Element) ||
        target.closest(
          'input, textarea, [contenteditable]:not([contenteditable="false"])',
        )
      )
        return

      const files = clipboardImageFiles(event.clipboardData)
      if (files.length > 0) {
        pendingNodePaste.current = false
        event.preventDefault()
        void importFiles(files)
        return
      }

      if (!pendingNodePaste.current) return
      pendingNodePaste.current = false
      if (pasteSelection()) event.preventDefault()
    }

    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [importFiles, pasteSelection])

  const beginTextEditing = useCallback(
    (nodeId: string) => {
      const entry = findNode(slide.root, nodeId)
      if (!entry || !isEditableTextNode(entry.node) || isEffectivelyLocked(entry))
        return

      selectNode(nodeId)
      editGroup.current = false
      setEditingTextId(nodeId)
    },
    [selectNode, slide.root],
  )

  // A plain function: it calls addNode, which is declared further down.
  const handleCanvasMenuAction = (action: string) => {
    switch (action as CanvasMenuAction) {
      case 'edit-text':
        if (isEditableTextNode(selectedNode)) beginTextEditing(selectedNode.id)
        return
      case 'copy':
        return void copySelection()
      case 'paste':
        return void pasteSelection()
      case 'duplicate':
        return void duplicateSelection()
      case 'group':
        return groupSelection()
      case 'ungroup':
        return ungroupSelection()
      case 'bring-to-front':
        return arrangeSelectedNode('front')
      case 'bring-forward':
        return arrangeSelectedNode('forward')
      case 'send-backward':
        return arrangeSelectedNode('backward')
      case 'send-to-back':
        return arrangeSelectedNode('back')
      case 'delete':
        return deleteSelection()
      case 'add-text':
        return addNode('text')
      case 'add-shape':
        return addNode('shape', { shape: 'rectangle', fill: shapeFill })
    }
  }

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
      setActiveGroupPath([...entry.parents.map((parent) => parent.id), groupId])
      setExpandedGroups((expanded) => [...new Set([...expanded, groupId])])
    },
    [setActiveGroupPath, slide.root],
  )

  /**
   * The layer tree is in multiple mode, but a plain click must select only
   * the clicked layer: Shift extends, and ⌘ (macOS) or Ctrl toggles, as in
   * Finder and Explorer. The tree adds on a plain click, so a plain
   * item-press is narrowed to the layer that changed.
   */
  /** Where a Shift range starts: the last layer clicked without Shift. */
  const layerAnchor = useRef<string | null>(null)
  const onLayersChange = (
    ids: string[],
    details: { reason: string; event?: Event },
  ) => {
    const event = details.event
    if (details.reason !== 'item-press' || !(event instanceof MouseEvent)) {
      selectFromLayers(ids)
      return
    }
    const before = new Set(selectedNodeIds)
    const pressed =
      ids.find((id) => !before.has(id)) ??
      selectedNodeIds.find((id) => !ids.includes(id))
    if (!pressed) {
      selectFromLayers(ids)
      return
    }
    const toggle = detectPlatform() === 'mac' ? event.metaKey : event.ctrlKey
    if (event.shiftKey) {
      // The range runs between siblings, in the order the panel lists them.
      const entry = findNode(slide.root, pressed)
      const siblings = (entry?.parents.at(-1)?.children ?? slide.root).map(
        (node) => node.id,
      )
      const from = siblings.indexOf(layerAnchor.current ?? pressed)
      const to = siblings.indexOf(pressed)
      const range =
        from === -1
          ? [pressed]
          : siblings.slice(Math.min(from, to), Math.max(from, to) + 1)
      selectFromLayers(toggle ? [...new Set([...selectedNodeIds, ...range])] : range)
      return
    }
    layerAnchor.current = pressed
    selectFromLayers(toggle ? ids : [pressed])
  }

  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null)
  const renameSlideTitle = useCallback(
    (slideId: string, title: string | null) => {
      const nextTitle = title?.replace(/\s+/g, ' ').trim()
      if (!nextTitle) return

      commitDocument((current) => {
        let changed = false
        const slides = current.slides.map((item) => {
          if (item.id !== slideId || item.title === nextTitle) return item
          changed = true
          return { ...item, title: nextTitle }
        })
        return changed ? { ...current, slides } : current
      })
    },
    [commitDocument],
  )
  const renameLayer = (nodeId: string, name: string | null) => {
    setRenamingLayerId(null)
    const next = name?.replace(/\s+/g, ' ').trim()
    if (!next) return
    commitDocument((current) =>
      updateNodeDeep(current, nodeId, (node) =>
        node.name === next ? node : { ...node, name: next },
      ),
    )
  }
  /** Double-clicking a layer's icon opens the element for editing. */
  const activateLayer = (nodeId: string) => {
    const entry = findNode(slide.root, nodeId)
    if (!entry) return
    if (isEditableTextNode(entry.node)) return beginTextEditing(nodeId)
    if (entry.node.type === 'group') return enterSelectedGroup(nodeId)
    selectFromLayers([nodeId])
    setActivePanel('design')
  }

  const handleLayerMenuAction = (action: string) => {
    const nodeId = layerMenu.getPayload()?.nodeId
    if (!nodeId) return

    switch (action) {
      case 'edit':
        return activateLayer(nodeId)
      case 'rename':
        return setRenamingLayerId(nodeId)
      case 'copy':
        return void copySelection()
      case 'duplicate':
        return void duplicateSelection()
      case 'bring-to-front':
        return arrangeSelectedNode('front')
      case 'bring-forward':
        return arrangeSelectedNode('forward')
      case 'send-backward':
        return arrangeSelectedNode('backward')
      case 'send-to-back':
        return arrangeSelectedNode('back')
      case 'group':
        return groupSelection()
      case 'ungroup':
        return ungroupSelection()
      case 'delete':
        return deleteSelection()
    }
  }

  const selectLayerFromContextMenu = (nodeId: string) => {
    if (selectedNodeIds.includes(nodeId)) return
    layerAnchor.current = nodeId
    selectNode(nodeId)
  }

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

  useHotkeys(
    [
      {
        hotkey: 'Mod+K',
        callback: (event) => {
          if (!canHandleWorkspaceShortcut(event, true)) return
          event.preventDefault()
          showCommandPalette()
        },
      },
      {
        hotkey: 'S',
        callback: (event) => {
          if (!canHandleWorkspaceShortcut(event, true)) return
          event.preventDefault()
          showCommandPalette('shapes')
        },
      },
      {
        hotkey: 'T',
        callback: (event) => {
          if (!canHandleWorkspaceShortcut(event, true)) return
          event.preventDefault()
          setCommandPaletteOpen(false)
          setTextToolActive(true)
          focusCanvasSoon()
        },
      },
      {
        hotkey: 'V',
        callback: (event) => {
          if (!canHandleWorkspaceShortcut(event, true)) return
          event.preventDefault()
          setTextToolActive(false)
          setCommandPaletteOpen(false)
          focusCanvasSoon()
        },
      },
      {
        hotkey: 'ArrowUp',
        callback: (event) => nudge(event, 0, -1, -1),
      },
      {
        hotkey: 'ArrowDown',
        callback: (event) => nudge(event, 0, 1, 1),
      },
      {
        hotkey: 'ArrowLeft',
        callback: (event) => nudge(event, -1, 0, -1),
      },
      {
        hotkey: 'ArrowRight',
        callback: (event) => nudge(event, 1, 0, 1),
      },
      {
        hotkey: 'Shift+ArrowUp',
        callback: (event) => nudge(event, 0, -10),
      },
      {
        hotkey: 'Shift+ArrowDown',
        callback: (event) => nudge(event, 0, 10),
      },
      {
        hotkey: 'Shift+ArrowLeft',
        callback: (event) => nudge(event, -10, 0),
      },
      {
        hotkey: 'Shift+ArrowRight',
        callback: (event) => nudge(event, 10, 0),
      },
      {
        hotkey: 'Mod+C',
        callback: (event) => {
          if (!canHandleWorkspaceShortcut(event, true) || !copySelection()) return
          event.preventDefault()
        },
      },
      {
        hotkey: 'Mod+V',
        callback: (event) => {
          if (!canHandleWorkspaceShortcut(event, true) || !nodeClipboard.current) return
          pendingNodePaste.current = true
          window.setTimeout(() => {
            pendingNodePaste.current = false
          }, 0)
        },
      },
      {
        hotkey: 'Mod+D',
        callback: (event) => {
          if (!canHandleWorkspaceShortcut(event, true) || !duplicateSelection()) return
          event.preventDefault()
        },
      },
      {
        hotkey: 'Delete',
        callback: (event) => {
          if (!canHandleWorkspaceShortcut(event) || selectedNodeIds.length === 0) return
          event.preventDefault()
          deleteSelection()
        },
      },
      {
        hotkey: 'Backspace',
        callback: (event) => {
          if (!canHandleWorkspaceShortcut(event) || selectedNodeIds.length === 0) return
          event.preventDefault()
          deleteSelection()
        },
      },
      {
        hotkey: 'Escape',
        callback: (event) => {
          if (!canHandleWorkspaceShortcut(event)) return
          if (textToolActive) {
            event.preventDefault()
            setTextToolActive(false)
            return
          }
          if (activeGroupPath.length === 0) return
          event.preventDefault()
          exitGroup()
        },
      },
      {
        hotkey: 'Mod+Shift+G',
        callback: (event) => {
          if (!canHandleWorkspaceShortcut(event) || selectedNodeIds.length !== 1) return
          event.preventDefault()
          ungroupSelection()
        },
      },
      {
        hotkey: 'Mod+G',
        callback: (event) => {
          if (!canHandleWorkspaceShortcut(event) || selectedNodeIds.length < 2) return
          event.preventDefault()
          groupSelection()
        },
      },
      {
        hotkey: 'Mod+Shift+Z',
        callback: (event) => {
          if (!canHandleHistoryShortcut(event)) return
          event.preventDefault()
          redo()
        },
      },
      {
        hotkey: 'Mod+Z',
        callback: (event) => {
          if (!canHandleHistoryShortcut(event)) return
          event.preventDefault()
          undo()
        },
      },
      {
        hotkey: 'Mod+Y',
        callback: (event) => {
          if (!canHandleHistoryShortcut(event)) return
          event.preventDefault()
          redo()
        },
      },
    ],
    {
      preventDefault: false,
      stopPropagation: false,
      ignoreDefaultPrevented: true,
    },
  )

  const entries = useMemo(() => {
    const activeFrameEntries = activeGroupPath.flatMap((groupId) => {
      const entry = findNode(slide.root, groupId)
      return entry?.node.type === 'group' && entry.node.frame ? [entry] : []
    })
    const currentLevelEntries = nodes
      .map((node) => findNode(slide.root, node.id))
      .filter((entry): entry is NonNullable<typeof entry> => !!entry)
    return [...activeFrameEntries, ...currentLevelEntries]
  }, [activeGroupPath, nodes, slide.root])
  const visibleEntries = useMemo(
    () =>
      entries
        .filter(isEffectivelyVisible)
        .filter((entry) =>
          entry.parents
            .filter((parent) => parent.frame)
            .every((parent) => activeGroupPath.includes(parent.id)),
        ),
    [activeGroupPath, entries],
  )
  const boxes = useMemo(() => {
    const result = Object.fromEntries(
      visibleEntries.map((entry) => [entry.node.id, worldFrame(entry)]),
    )
    const transformable =
      selectionEntries.length > 1 &&
      selectionEntries.every((entry) => !isEffectivelyLocked(entry))
    const bounds = transformable
      ? selectionBounds(
          slide.root,
          selectionEntries.map((entry) => entry.node.id),
        )
      : null
    if (bounds) result[MULTI_SELECTION_FRAME_ID] = bounds
    return result
  }, [selectionEntries, slide.root, visibleEntries])
  const lockedIds = useMemo(
    () => visibleEntries.filter(isEffectivelyLocked).map((entry) => entry.node.id),
    [visibleEntries],
  )
  const aspectRatioLockedIds = useMemo(
    () =>
      visibleEntries
        .filter((entry) => entry.node.type === 'group' && !!entry.node.frame)
        .map((entry) => entry.node.id),
    [visibleEntries],
  )
  const layerItems = useMemo(() => createLayerItems(slide.root), [slide.root])
  const lockedLayerIds = useMemo(
    () =>
      [...walkNodes(slide.root)]
        .filter(isEffectivelyLocked)
        .map((entry) => entry.node.id),
    [slide.root],
  )

  const reorderLayers = useCallback(
    (orderedFrontToBack: string[]) => {
      commitDocument((current) =>
        [...orderedFrontToBack]
          .reverse()
          .reduce((updated, id, index) => reorderNode(updated, id, index), current),
      )
    },
    [commitDocument],
  )

  useEffect(() => {
    if (!fitMode || !stageSize.width || !stageSize.height) return
    setViewport(
      fitViewport(
        { width: stageSize.width, height: stageSize.height },
        { width: document.format.width, height: document.format.height },
      ),
    )
  }, [
    fitMode,
    stageSize.width,
    stageSize.height,
    document.format.width,
    document.format.height,
    setViewport,
  ])

  const addSlide = useCallback(() => {
    const current = documentRef.current
    const nextSlide = {
      id: crypto.randomUUID(),
      title: `Slide ${current.slides.length + 1}`,
      background: current.style.colors.background,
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

  const deleteSlide = useCallback(
    (slideId: string) => {
      const current = documentRef.current
      if (current.slides.length <= 1) return

      const deletedIndex = current.slides.findIndex((item) => item.id === slideId)
      if (deletedIndex < 0) return

      const remainingSlides = current.slides.filter((item) => item.id !== slideId)
      commitDocument((document) => ({
        ...document,
        slides: document.slides.filter((item) => item.id !== slideId),
      }))

      if (slide.id === slideId) {
        const nextIndex = Math.min(deletedIndex, remainingSlides.length - 1)
        selectSlide(remainingSlides[nextIndex]!.id)
      }
    },
    [commitDocument, selectSlide, slide.id],
  )

  const reorderSlides = useCallback(
    (orderedIds: string[]) => {
      commitDocument((current) => {
        if (
          orderedIds.length !== current.slides.length ||
          new Set(orderedIds).size !== current.slides.length
        )
          return current

        const slidesById = new Map(current.slides.map((item) => [item.id, item]))
        const slides: typeof current.slides = []
        for (const id of orderedIds) {
          const item = slidesById.get(id)
          if (!item) return current
          slides.push(item)
        }

        if (slides.every((item, index) => item === current.slides[index]))
          return current
        return { ...current, slides }
      })
    },
    [commitDocument],
  )

  const unlinkSelectedNode = () => {
    if (!selectedNode) return
    commitDocument((current) => unlinkContinuity(current, selectedNode.id))
  }

  const addNode = (
    type: 'text' | 'shape' | 'sticky',
    options: {
      shape?: ShapePreset
      textPreset?: TextPreset
      name?: string
      fill?: string
      outline?: boolean
      lineStyle?: 'solid' | 'dashed' | 'dotted'
      startMarker?: 'none' | 'arrow' | 'circle' | 'bar'
      endMarker?: 'none' | 'arrow' | 'circle' | 'bar'
      x?: number
      y?: number
      width?: number
      height?: number
      text?: string
      slideId?: string
      editAfterInsert?: boolean
    } = {},
  ) => {
    const id = crypto.randomUUID()
    const currentDocument = documentRef.current
    const targetSlideId = options.slideId ?? slide.id
    const targetSlide = currentDocument.slides.find((item) => item.id === targetSlideId)
    if (!targetSlide) return ''
    const targetNodes = options.slideId ? targetSlide.root : insertionNodes
    const textPreset = TEXT_PRESET_STYLE[options.textPreset ?? 'body']
    const shapeSize =
      options.shape === 'line'
        ? { width: 220, height: 24 }
        : options.shape === 'ellipse'
          ? { width: 160, height: 160 }
          : options.shape === 'pill' || options.shape === 'tag'
            ? { width: 220, height: 80 }
            : options.shape === 'rectangle' && options.name === 'Button'
              ? { width: 220, height: 76 }
              : options.shape === 'right-arrow' ||
                  options.shape === 'chevron' ||
                  options.shape === 'hexagon' ||
                  options.shape === 'parallelogram' ||
                  options.shape === 'trapezoid'
                ? { width: 200, height: 120 }
                : { width: 240, height: 140 }
    const node: SceneNode =
      type === 'text'
        ? {
            id,
            type,
            name: options.name ?? textPreset.name,
            text: options.text ?? textPreset.text,
            fill: options.fill ?? currentDocument.style.colors.text,
            ...(textPreset.list
              ? {
                  paragraphs: [
                    {
                      start: 0,
                      end: textPreset.text.length,
                      style: { list: textPreset.list },
                    },
                  ],
                }
              : {}),
            visible: true,
            locked: false,
            transform: {
              x: options.x ?? 120,
              y: options.y ?? 150,
              width: options.width ?? textPreset.width,
              height: options.height ?? textPreset.height,
              rotation: 0,
              opacity: 1,
              zIndex: targetNodes.length,
            },
            typography: {
              fontFamily:
                options.textPreset === 'title' ||
                options.textPreset === 'headline' ||
                options.textPreset === 'subheadline'
                  ? currentDocument.style.typography.heading
                  : currentDocument.style.typography.body,
              fontSize: textPreset.fontSize,
              fontWeight: textPreset.fontWeight,
              lineHeight: textPreset.lineHeight,
              letterSpacing: 0,
              textAlign: 'left',
              wrap: true,
            },
          }
        : type === 'sticky'
          ? {
              id,
              type: 'sticky',
              name: options.name ?? 'Sticky note',
              text: options.text ?? 'Add a note…',
              fill: options.fill ?? currentDocument.style.colors.surface,
              textColor: currentDocument.style.colors.text,
              typography: {
                fontFamily: currentDocument.style.typography.body,
                fontSize: 20,
                fontWeight: 400,
                lineHeight: 1.3,
                letterSpacing: 0,
                textAlign: 'left',
                wrap: true,
              },
              verticalAlign: 'top',
              shrinkToFit: true,
              shadow: { preset: 'soft', strength: 35 },
              visible: true,
              locked: false,
              transform: {
                x: options.x ?? 180,
                y: options.y ?? 160,
                width: options.width ?? 220,
                height: options.height ?? 180,
                rotation: 0,
                opacity: 1,
                zIndex: targetNodes.length,
              },
            }
          : {
              id,
              type,
              name:
                options.shape === 'line'
                  ? 'Line'
                  : (options.name ??
                    ALL_SHAPE_OPTIONS.find((option) => option.kind === options.shape)
                      ?.label ??
                    'Rectangle'),
              fill: options.outline
                ? 'transparent'
                : (options.fill ?? currentDocument.style.colors.accent),
              geometry: options.shape ?? 'rectangle',
              visible: true,
              locked: false,
              transform: {
                x: options.x ?? 150,
                y: options.y ?? 160,
                width: options.width ?? shapeSize.width,
                height: options.height ?? shapeSize.height,
                rotation: 0,
                opacity: 1,
                zIndex: targetNodes.length,
              },
              style: {
                ...(options.shape === 'line'
                  ? {
                      stroke: {
                        color: options.fill ?? currentDocument.style.colors.accent,
                        width: 3,
                        style: options.lineStyle ?? 'solid',
                      },
                      line: {
                        start: options.startMarker ?? 'none',
                        end: options.endMarker ?? 'none',
                      },
                    }
                  : {}),
              },
            }

    const committed = commitDocument((current) => {
      if (!options.slideId && insertionGroupId) {
        return updateNodeDeep(current, insertionGroupId, (group) =>
          group.type === 'group'
            ? normalizeGroup({ ...group, children: [...group.children, node] })
            : group,
        )
      }
      return {
        ...current,
        slides: current.slides.map((item) =>
          item.id === targetSlideId ? { ...item, root: [...item.root, node] } : item,
        ),
      }
    })
    if (!committed) return ''
    selectNode(id)
    settleIn([id])
    if (type === 'text' && options.editAfterInsert) setEditingTextId(id)
    focusCanvasSoon()
    return id
  }

  const agentTools = useEditorAgentTools({
    enabled: agentAccessEnabled,
    getDocument: () => documentRef.current,
    getActiveSlideId: () => selectedSlideId,
    selectSlide,
    addElement: (input) => {
      const current = documentRef.current
      const target = current.slides.find((item) => item.id === input.slideId)
      if (!target) throw new Error('That slide is no longer in the open presentation.')
      if (input.text !== undefined && input.text.length > 4_000)
        throw new Error('Text is too long. Keep it under 4,000 characters.')
      if (input.name !== undefined && input.name.length > 100)
        throw new Error('Element names must be 100 characters or fewer.')
      const x = input.x ?? 120
      const y = input.y ?? 120
      const width = input.width ?? (input.type === 'text' ? 360 : 240)
      const height = input.height ?? (input.type === 'text' ? 120 : 140)
      if (
        ![x, y, width, height].every(Number.isFinite) ||
        x < 0 ||
        y < 0 ||
        width <= 0 ||
        height <= 0 ||
        width > 7_680 ||
        height > 7_680 ||
        x + width > current.format.width ||
        y + height > current.format.height
      )
        throw new Error('Element bounds must fit inside the slide.')
      if (input.slideId !== selectedSlideId) selectSlide(input.slideId)
      const id = addNode(input.type, {
        slideId: input.slideId,
        shape: input.geometry,
        name: input.name,
        text: input.text,
        fill: input.fill,
        x,
        y,
        width,
        height,
      })
      if (!id) throw new Error('Kofa could not add that element.')
      return `Added ${input.type} ${id} to slide ${input.slideId}.`
    },
    setElementBounds: ({ slideId, elementId, x, y, width, height }) => {
      const current = documentRef.current
      const targetSlide = current.slides.find((item) => item.id === slideId)
      if (!targetSlide)
        throw new Error('That slide is no longer in the open presentation.')
      const entry = [...walkNodes(targetSlide.root)].find(
        ({ node }) => node.id === elementId,
      )
      if (!entry) throw new Error('That element is no longer on the specified slide.')
      if (isEffectivelyLocked(entry))
        throw new Error('Unlock this element before editing it.')
      const parent = entry.parents.at(-1)
      const parentWidth = parent?.transform.width ?? current.format.width
      const parentHeight = parent?.transform.height ?? current.format.height
      if (
        ![x, y, width, height].every(Number.isFinite) ||
        x < 0 ||
        y < 0 ||
        width <= 0 ||
        height <= 0 ||
        width > 7_680 ||
        height > 7_680 ||
        x + width > parentWidth ||
        y + height > parentHeight
      )
        throw new Error('Element bounds must fit inside its parent slide or group.')
      if (
        entry.node.transform.x === x &&
        entry.node.transform.y === y &&
        entry.node.transform.width === width &&
        entry.node.transform.height === height
      )
        return `Bounds for element ${elementId} are already up to date.`
      const updated = commitDocument((document) => {
        const resized =
          entry.node.type === 'group'
            ? resizeGroup(document, elementId, { width, height })
            : resizeNode(document, elementId, { width, height })
        return updateNodeDeep(resized, elementId, (node) => ({
          ...node,
          transform: { ...node.transform, x, y },
        }))
      })
      if (!updated) throw new Error('Element bounds did not change.')
      return `Updated bounds for element ${elementId}.`
    },
    setText: ({ slideId, elementId, text }) => {
      const current = documentRef.current
      const targetSlide = current.slides.find((item) => item.id === slideId)
      if (!targetSlide)
        throw new Error('That slide is no longer in the open presentation.')
      const entry = [...walkNodes(targetSlide.root)].find(
        ({ node }) => node.id === elementId,
      )
      if (!entry || (entry.node.type !== 'text' && entry.node.type !== 'sticky'))
        throw new Error('Choose a text box or sticky note on that slide.')
      if (isEffectivelyLocked(entry))
        throw new Error('Unlock this element before editing it.')
      if (entry.node.text === text) return `Text in ${elementId} is already up to date.`
      const updated = commitDocument((document) =>
        updateTextNode(document, elementId, (node) =>
          withTextState(node, text, undefined, undefined),
        ),
      )
      if (!updated) throw new Error('Kofa could not update that text element.')
      return `Updated text in element ${elementId}.`
    },
    setSlideTransition: ({ slideId, type, direction, durationMs }) => {
      const currentSlide = documentRef.current.slides.find(
        (item) => item.id === slideId,
      )
      if (!currentSlide)
        throw new Error('That slide is no longer in the open presentation.')
      if (
        currentSlide.transition?.type === type &&
        currentSlide.transition?.direction === direction &&
        currentSlide.transition?.durationMs === durationMs
      )
        return `Slide ${slideId} already uses the ${type} transition.`
      const transition = {
        type,
        ...(direction === undefined ? {} : { direction }),
        ...(durationMs === undefined ? {} : { durationMs }),
      }
      const updated = commitDocument((document) =>
        setSlideTransition(document, slideId, transition),
      )
      if (!updated) throw new Error('Slide transition did not change.')
      return `Set slide ${slideId} transition to ${type}.`
    },
    getResponsiveOptions: () => ({
      format: documentRef.current.format,
      ...responsiveMeasurementRef.current,
    }),
    autoLayoutSlides: (slideIds, replaceExisting) => {
      const wanted = new Set(slideIds)
      const targets = documentRef.current.slides.filter(
        (item) =>
          wanted.has(item.id) &&
          item.root.length > 0 &&
          (replaceExisting || !item.responsiveLayout),
      )
      if (targets.length === 0)
        return 'Those slides already have responsive layouts, or are empty.'
      const targetIds = new Set(targets.map((item) => item.id))
      const updated = commitDocument((current) => ({
        ...current,
        slides: current.slides.map((item) => {
          if (!targetIds.has(item.id)) return item
          const responsiveLayout = createAutoResponsiveLayout(
            item,
            current.format.width,
          )
          return responsiveLayout ? { ...item, responsiveLayout } : item
        }),
      }))
      if (!updated) throw new Error('Kofa could not lay out those slides.')
      return `Applied auto layout to ${targets.length} slide${targets.length === 1 ? '' : 's'}.`
    },
    setSmallScreen: ({ slideId, elementId, sizing, hiddenOn }) => {
      const current = documentRef.current
      const targetSlide = current.slides.find((item) => item.id === slideId)
      if (!targetSlide)
        throw new Error('That slide is no longer in the open presentation.')
      const node = targetSlide.root.find((item) => item.id === elementId)
      if (!node)
        throw new Error(
          'Choose a top-level element on that slide; elements inside groups move with their group.',
        )
      if (node.locked) throw new Error('Unlock this element before editing it.')
      const merged = {
        ...node.layoutItem,
        ...(sizing === undefined
          ? {}
          : { sizing: sizing === 'auto' ? undefined : sizing }),
        ...(hiddenOn === undefined ? {} : { hiddenAt: hiddenOn }),
      }
      const layoutItem = Object.fromEntries(
        Object.entries(merged).filter(
          ([, value]) =>
            value !== undefined && !(Array.isArray(value) && value.length === 0),
        ),
      )
      if (
        targetSlide.responsiveLayout &&
        JSON.stringify(node.layoutItem ?? {}) === JSON.stringify(layoutItem)
      )
        return `Element ${elementId} already uses those settings.`
      const updated = commitDocument((document) => ({
        ...document,
        slides: document.slides.map((item) => {
          if (item.id !== slideId) return item
          return {
            ...item,
            responsiveLayout:
              item.responsiveLayout ??
              createAutoResponsiveLayout(item, document.format.width) ??
              undefined,
            root: item.root.map((child) =>
              child.id === elementId
                ? {
                    ...child,
                    layoutItem:
                      Object.keys(layoutItem).length > 0 ? layoutItem : undefined,
                  }
                : child,
            ),
          }
        }),
      }))
      if (!updated) throw new Error('Kofa could not update that element.')
      return `Updated how element ${elementId} fits smaller screens.`
    },
  })

  const addDeviceFrame = (device: DeviceFrameId) => {
    const spec = deviceFrameSpec(device)
    const id = crypto.randomUUID()
    const parent = activeGroup?.frame ? undefined : activeGroup
    const siblings = parent?.children ?? slide.root
    const siblingFrames = siblings.filter(
      (node) => node.type === 'group' && node.frame,
    ).length
    const availableWidth = parent?.transform.width ?? document.format.width
    const availableHeight = parent?.transform.height ?? document.format.height
    const initialScale = Math.min(
      1,
      Math.max(0.1, (availableWidth - 48) / spec.width),
      Math.max(0.1, (availableHeight - 48) / spec.height),
    )
    const frameWidth = spec.width * initialScale
    const frameHeight = spec.height * initialScale
    const stackOffset = Math.min(28, siblingFrames * 18)
    const frame: GroupNode = {
      id,
      type: 'group',
      name: `${spec.name} frame`,
      visible: true,
      locked: false,
      frame: { device },
      transform: {
        x: Math.max(0, (availableWidth - frameWidth) / 2 + stackOffset),
        y: Math.max(0, (availableHeight - frameHeight) / 2 + stackOffset),
        width: frameWidth,
        height: frameHeight,
        rotation: 0,
        opacity: 1,
        zIndex:
          siblings.reduce(
            (highest, node) => Math.max(highest, node.transform.zIndex),
            -1,
          ) + 1,
      },
      children: [],
    }
    commitDocument((current) => {
      if (activeGroupId && !activeGroup?.frame) {
        return updateNodeDeep(current, activeGroupId, (group) =>
          group.type === 'group'
            ? normalizeGroup({ ...group, children: [...group.children, frame] })
            : group,
        )
      }
      return {
        ...current,
        slides: current.slides.map((item) =>
          item.id === slide.id ? { ...item, root: [...item.root, frame] } : item,
        ),
      }
    })
    selectNode(id)
    settleIn([id])
    setShapePickerOpen(false)
    focusCanvasSoon()
  }

  const placeTextAtClientPoint = (clientX: number, clientY: number) => {
    const world = canvasWorldRef.current
    const bounds = world?.getBoundingClientRect()
    if (!bounds?.width || !bounds.height) return
    const worldPoint = {
      x: ((clientX - bounds.left) / bounds.width) * page.width,
      y: ((clientY - bounds.top) / bounds.height) * page.height,
    }
    const groupEntry = insertionGroupId ? findNode(slide.root, insertionGroupId) : null
    const point =
      groupEntry?.node.type === 'group'
        ? applyToPoint(invert(worldMatrix(groupEntry)), worldPoint)
        : worldPoint
    setTextToolActive(false)
    addNode('text', { x: point.x, y: point.y, editAfterInsert: true })
  }

  const addChart = (
    chart: {
      chartType: ChartType
      layout?: ChartNode['layout']
      showPoints?: boolean
      categoryColors?: string[]
      title: string
      categoryLabel: string
      valueLabel: string
      categories: string[]
      series: ChartNode['series']
    },
    point?: { x: number; y: number },
  ) => {
    const width = 560
    const height = 330
    const slideCenter = point ?? {
      x: document.format.width / 2,
      y: document.format.height / 2,
    }
    const activeGroupEntry =
      point && insertionGroupId ? findNode(slide.root, insertionGroupId) : null
    const center =
      activeGroupEntry?.node.type === 'group'
        ? applyToPoint(invert(worldMatrix(activeGroupEntry)), slideCenter)
        : slideCenter
    const node: ChartNode = {
      id: crypto.randomUUID(),
      type: 'chart',
      name: chart.title || 'Chart',
      visible: true,
      locked: false,
      chartType: chart.chartType,
      layout: chart.layout ?? 'grouped',
      showPoints: chart.showPoints ?? true,
      reveal: 'staggered',
      title: chart.title,
      categoryLabel: chart.categoryLabel,
      valueLabel: chart.valueLabel,
      categories: chart.categories,
      ...(chart.categoryColors ? { categoryColors: chart.categoryColors } : {}),
      series: chart.series.map((series, index) => ({
        ...series,
        color: document.style.colors.chart[index % document.style.colors.chart.length],
      })),
      transform: {
        x: Math.max(0, Math.min(document.format.width - width, center.x - width / 2)),
        y: Math.max(
          0,
          Math.min(document.format.height - height, center.y - height / 2),
        ),
        width,
        height,
        rotation: 0,
        opacity: 1,
        zIndex: insertionNodes.length,
      },
    }
    commitDocument((current) => {
      if (insertionGroupId) {
        return updateNodeDeep(current, insertionGroupId, (group) =>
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
    selectNode(node.id)
    settleIn([node.id])
    focusCanvasSoon()
  }

  const applySpreadsheetImport = (result: SpreadsheetImportResult) => {
    if (result.mode === 'add') {
      addChart(
        {
          chartType: result.chartType,
          title: result.data.title,
          categoryLabel: 'Category',
          valueLabel: 'Value',
          categories: result.data.categories,
          series: result.data.series,
        },
        result.point,
      )
      setSpreadsheetImportRequest(null)
      recordActivity({
        level: 'info',
        code: 'CHART_IMPORT.CHART_ADDED',
        summary: 'A chart was added from spreadsheet data.',
      })
      return
    }

    const target = findNode(
      documentRef.current.slides.find((item) => item.id === slide.id)?.root ?? [],
      result.targetChartId,
    )
    if (target?.node.type !== 'chart') {
      recordActivity({
        level: 'error',
        code: 'CHART_IMPORT.TARGET_NOT_FOUND',
        summary: 'The chart selected for replacement is no longer available.',
        details: 'The spreadsheet was not applied to another object.',
      })
      openActivityLog()
      return
    }
    const committed = commitDocument((current) =>
      updateNodeDeep(current, result.targetChartId, (node) =>
        node.type === 'chart'
          ? {
              ...node,
              categories: result.data.categories,
              categoryColors: result.data.categories.map(
                (_, index) => CATEGORY_COLORS[index % CATEGORY_COLORS.length]!,
              ),
              series: result.data.series,
            }
          : node,
      ),
    )
    if (!committed) return
    selectNode(result.targetChartId)
    setChartDataOpen(true)
    setSpreadsheetImportRequest(null)
    recordActivity({
      level: 'info',
      code: 'CHART_IMPORT.DATA_REPLACED',
      summary: 'Chart data was replaced from a spreadsheet.',
    })
  }

  /** Inserts an empty table of the chosen size, centred on the slide (ADR 0020). */
  const addTable = ({ rows, columns }: { rows: number; columns: number }) => {
    const width = Math.min(820, Math.max(240, columns * 130))
    const height = rows * 44
    const node: TableNode = {
      id: crypto.randomUUID(),
      type: 'table',
      name: 'Table',
      visible: true,
      locked: false,
      ...createTableData(rows, columns),
      transform: {
        x: Math.round((960 - width) / 2),
        y: Math.round((540 - height) / 2),
        width,
        height,
        rotation: 0,
        opacity: 1,
        zIndex: insertionNodes.length,
      },
    }
    commitDocument((current) => {
      if (insertionGroupId) {
        return updateNodeDeep(current, insertionGroupId, (group) =>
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
    selectNode(node.id)
    settleIn([node.id])
    focusCanvasSoon()
  }

  const handlePaletteAction = (action: string) => {
    switch (action) {
      case 'tool:text':
        setTextToolActive(true)
        focusCanvasSoon()
        return
      case 'tool:select':
        setTextToolActive(false)
        focusCanvasSoon()
        return
      case 'text:title':
        addNode('text', { textPreset: 'title' })
        return
      case 'text:body':
        addNode('text', { textPreset: 'body' })
        return
      case 'open:media':
        setMediaPickerOpen(true)
        return
      case 'open:chart':
        setChartPickerOpen(true)
        return
      case 'open:table':
        setTablePickerOpen(true)
        return
      case 'slide:new':
        addSlide()
        return
      case 'slide:duplicate':
        duplicateCurrentSlide(slide.id)
        return
      case 'selection:duplicate':
        duplicateSelection()
        return
      case 'selection:copy':
        copySelection()
        return
      case 'selection:paste':
        pasteSelection()
        return
      case 'selection:group':
        groupSelection()
        return
      case 'selection:ungroup':
        ungroupSelection()
        return
      case 'selection:delete':
        deleteSelection()
        return
      case 'history:undo':
        undo()
        return
      case 'history:redo':
        redo()
        return
      case 'shape:more':
        setShapePickerOpen(true)
        return
      case 'shape:rectangle':
        addNode('shape', { shape: 'rectangle' })
        return
      case 'shape:rounded-rectangle':
        addNode('shape', { shape: 'rounded-rectangle' })
        return
      case 'shape:ellipse':
        addNode('shape', { shape: 'ellipse' })
        return
      case 'shape:line':
        addNode('shape', { shape: 'line' })
        return
      case 'shape:arrow':
        addNode('shape', { shape: 'line', name: 'Arrow', endMarker: 'arrow' })
        return
      case 'shape:sticky':
        addNode('sticky')
        return
      case 'shape:triangle':
        addNode('shape', { shape: 'triangle' })
        return
      case 'shape:diamond':
        addNode('shape', { shape: 'diamond' })
        return
      case 'shape:star':
        addNode('shape', { shape: 'star' })
        return
    }
  }

  const updateTable = (
    nodeId: string,
    update: (node: TableNode) => TableNode,
    mode: 'push' | 'edit' = 'push',
  ) => {
    const apply = (current: PresentationDocument) =>
      updateNodeDeep(current, nodeId, (node) =>
        node.type === 'table' ? update(node) : node,
      )
    if (mode === 'edit') commitEdit(apply)
    else commitDocument(apply)
  }

  /**
   * Opens crop mode on an image. Cropping needs the picture to fill its frame,
   * so a Fit image switches to Fill first, in its own undo step.
   */
  const beginImageCrop = (nodeId: string) => {
    const entry = findNode(slide.root, nodeId)
    if (!entry || entry.node.type !== 'image' || isEffectivelyLocked(entry)) return
    if (entry.node.fit !== 'cover') {
      commitDocument((current) =>
        updateNodeDeep(current, nodeId, (node) =>
          node.type === 'image' ? { ...node, fit: 'cover' } : node,
        ),
      )
    }
    selectNode(nodeId)
    editGroup.current = false
    setCroppingImageId(nodeId)
  }

  const setImageCrop = (nodeId: string, crop: ImageNode['crop']) =>
    commitEdit((current) =>
      updateNodeDeep(current, nodeId, (node) =>
        node.type === 'image' ? { ...node, fit: 'cover', crop } : node,
      ),
    )

  const setWorldRotation = (nodeId: string, parent: number, world: number) =>
    commitEdit((current) =>
      updateNodeDeep(current, nodeId, (node) => ({
        ...node,
        transform: { ...node.transform, rotation: normalizeAngle(world - parent) },
      })),
    )

  const startRotate = (entry: NodeEntry) => {
    editGroup.current = false
    const parent = parentRotation(entry)
    rotateGesture.current = {
      kind: 'node',
      nodeId: entry.node.id,
      parent,
      world: parent + entry.node.transform.rotation,
    }
  }

  const startSelectionRotate = () => {
    const bounds = selectionBounds(slide.root, selectedNodeIds)
    if (!bounds) return
    editGroup.current = false
    rotateGesture.current = {
      kind: 'selection',
      center: { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 },
      nodes: selectionEntries.map((entry) => {
        const nodeBounds = worldBounds(entry)
        return {
          id: entry.node.id,
          center: {
            x: nodeBounds.x + nodeBounds.width / 2,
            y: nodeBounds.y + nodeBounds.height / 2,
          },
          world: parentRotation(entry) + entry.node.transform.rotation,
        }
      }),
    }
  }

  const applyRotate = (
    change:
      | { swept: number; shift: boolean; pointer: { x: number; y: number } }
      | { step: number },
  ) => {
    const gesture = rotateGesture.current
    if (!gesture) return
    if (gesture.kind === 'selection') {
      let delta: number
      if ('step' in change) {
        delta = change.step
      } else {
        const initial = gesture.nodes[0]?.world ?? 0
        delta = normalizeAngle(
          snapRotation(initial + change.swept, { shift: change.shift }) - initial,
        )
        setRotationBadge({
          angle: normalizeAngle(initial + delta),
          x: change.pointer.x,
          y: change.pointer.y,
        })
      }
      commitEdit((current) => {
        let updated = current
        for (const node of gesture.nodes) {
          const currentSlide = updated.slides.find((item) => item.id === slide.id)
          const entry = currentSlide ? findNode(currentSlide.root, node.id) : undefined
          if (!entry) continue
          const offset = rotateVector(
            {
              x: node.center.x - gesture.center.x,
              y: node.center.y - gesture.center.y,
            },
            delta,
          )
          const center = {
            x: gesture.center.x + offset.x,
            y: gesture.center.y + offset.y,
          }
          const localCenter = worldToParent(entry, center)
          updated = updateNodeDeep(updated, node.id, (currentNode) => ({
            ...currentNode,
            transform: {
              ...currentNode.transform,
              x: localCenter.x - currentNode.transform.width / 2,
              y: localCenter.y - currentNode.transform.height / 2,
              rotation: normalizeAngle(node.world + delta - parentRotation(entry)),
            },
          }))
        }
        return updated
      })
      return
    }
    if ('step' in change) {
      setWorldRotation(gesture.nodeId, gesture.parent, gesture.world + change.step)
      return
    }
    const world = snapRotation(gesture.world + change.swept, { shift: change.shift })
    setRotationBadge({ angle: world, x: change.pointer.x, y: change.pointer.y })
    setWorldRotation(gesture.nodeId, gesture.parent, world)
  }

  const endRotate = () => {
    rotateGesture.current = null
    setRotationBadge(null)
    editGroup.current = false
  }

  const startFrameResize = (entry: NodeEntry, handle: FrameHandle) => {
    editGroup.current = false
    const bounds = worldBounds(entry)
    frameGesture.current = {
      nodeId: entry.node.id,
      handle,
      frame: {
        center: { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 },
        width: entry.node.transform.width,
        height: entry.node.transform.height,
        rotation: parentRotation(entry) + entry.node.transform.rotation,
      },
      lockAspect: entry.node.type === 'group' && !!entry.node.frame,
    }
  }

  /** Resizes a rotated element along its own axes, from a drag in screen pixels. */
  const applyFrameResize = (
    delta: { x: number; y: number },
    modifiers: { lockAspect: boolean; fromCenter: boolean },
  ) => {
    const gesture = frameGesture.current
    if (!gesture) return
    const zoom = Math.max(0.05, viewport.zoom)
    const next = resizeRotatedFrame(
      gesture.frame,
      gesture.handle,
      { x: delta.x / zoom, y: delta.y / zoom },
      { ...modifiers, lockAspect: modifiers.lockAspect || gesture.lockAspect },
    )
    commitEdit((current) => {
      const root = current.slides.find((item) => item.id === slide.id)?.root
      const entry = root ? findNode(root, gesture.nodeId) : undefined
      if (!entry) return current
      const size = { width: Math.round(next.width), height: Math.round(next.height) }
      const sized =
        entry.node.type === 'group'
          ? resizeGroup(current, gesture.nodeId, size)
          : resizeNode(current, gesture.nodeId, size)
      const center = worldToParent(entry, next.center)
      return updateNodeDeep(sized, gesture.nodeId, (node) => ({
        ...node,
        transform: {
          ...node.transform,
          x: Math.round(center.x - size.width / 2),
          y: Math.round(center.y - size.height / 2),
        },
      }))
    })
  }

  const endFrameResize = () => {
    frameGesture.current = null
    editGroup.current = false
  }

  /**
   * Marquee selection: elements at the current level (the slide, or the
   * group being edited) that the box touches, except locked ones. With
   * Shift, Command or Control the box adds to what was selected.
   */
  const marqueeBase = useRef<string[] | null>(null)
  const handleMarquee = (
    rect: { x: number; y: number; width: number; height: number } | null,
    { additive }: { additive: boolean },
  ) => {
    if (!rect) {
      marqueeBase.current = null
      return
    }
    marqueeBase.current ??= additive ? selectedNodeIds : []
    const hit = visibleEntries
      .filter((entry) => {
        if (entry.parents.at(-1)?.id !== activeGroupId) return false
        if (isEffectivelyLocked(entry)) return false
        const bounds = worldBounds(entry)
        return (
          bounds.x < rect.x + rect.width &&
          bounds.x + bounds.width > rect.x &&
          bounds.y < rect.y + rect.height &&
          bounds.y + bounds.height > rect.y
        )
      })
      .map((entry) => entry.node.id)
    selectNodes([...new Set([...marqueeBase.current, ...hit])])
  }
  // The canvas keeps the callback it was first given, so it calls through a
  // ref that always holds this render's handler, with current positions.
  const marqueeHandler = useRef(handleMarquee)
  marqueeHandler.current = handleMarquee

  const handleTableStrip = (nodeId: string, action: TableStripAction) => {
    editGroup.current = false
    setEditingCell(null)
    updateTable(nodeId, (node) => {
      switch (action.kind) {
        case 'insert-row':
          return insertTableRow(node, action.index)
        case 'delete-row':
          return deleteTableRow(node, action.index)
        case 'insert-column':
          return insertTableColumn(node, action.index)
        case 'delete-column':
          return deleteTableColumn(node, action.index)
      }
    })
  }

  const updateGeometry = (
    key: 'x' | 'y' | 'width' | 'height' | 'rotation',
    value: number,
  ) => {
    if (!selectedNode || !Number.isFinite(value)) return

    commitEdit((current) =>
      key === 'rotation'
        ? updateNodeDeep(current, selectedNode.id, (node) => ({
            ...node,
            transform: {
              ...node.transform,
              rotation: normalizeAngle(value),
            },
          }))
        : key === 'x' || key === 'y'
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

  /**
   * The document change a set of new boxes means: the moved selection
   * shifted, or the resized node resized. Returned rather than committed, so
   * a drag can draw it live and commit it once on release.
   */
  const boxesChange = (
    nextBoxes: typeof boxes,
  ): ((current: PresentationDocument) => PresentationDocument) | null => {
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
    if (!changedEntry) return null

    const id = changedEntry.node.id
    const previous = boxes[id]!
    const next = nextBoxes[id]!
    const delta = { x: next.x - previous.x, y: next.y - previous.y }
    const resized = next.width !== previous.width || next.height !== previous.height
    const moved = delta.x !== 0 || delta.y !== 0

    return (current) => {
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
    }
  }

  const updateNodeBoxes = (nextBoxes: typeof boxes) => {
    setDragDraft(null)
    const previousFrame = boxes[MULTI_SELECTION_FRAME_ID]
    const nextFrame = nextBoxes[MULTI_SELECTION_FRAME_ID]
    if (
      previousFrame &&
      nextFrame &&
      (previousFrame.x !== nextFrame.x ||
        previousFrame.y !== nextFrame.y ||
        previousFrame.width !== nextFrame.width ||
        previousFrame.height !== nextFrame.height)
    ) {
      const scaleX = nextFrame.width / previousFrame.width
      const scaleY = nextFrame.height / previousFrame.height
      commitDocument((current) => {
        let updated = current
        for (const id of selectedNodeIds) {
          const currentSlide = updated.slides.find((item) => item.id === slide.id)
          const entry = currentSlide ? findNode(currentSlide.root, id) : undefined
          if (!entry || isEffectivelyLocked(entry)) continue
          const bounds = worldBounds(entry)
          const center = {
            x: bounds.x + bounds.width / 2,
            y: bounds.y + bounds.height / 2,
          }
          const nextCenter = {
            x:
              nextFrame.x +
              ((center.x - previousFrame.x) / previousFrame.width) * nextFrame.width,
            y:
              nextFrame.y +
              ((center.y - previousFrame.y) / previousFrame.height) * nextFrame.height,
          }
          const size = {
            width: Math.max(1, entry.node.transform.width * scaleX),
            height: Math.max(1, entry.node.transform.height * scaleY),
          }
          updated =
            entry.node.type === 'group'
              ? resizeGroup(updated, id, size)
              : resizeNode(updated, id, size)
          const resizedEntry = findNode(
            updated.slides.find((item) => item.id === slide.id)!.root,
            id,
          )
          if (!resizedEntry) continue
          const localCenter = worldToParent(resizedEntry, nextCenter)
          updated = updateNodeDeep(updated, id, (node) => ({
            ...node,
            transform: {
              ...node.transform,
              x: localCenter.x - node.transform.width / 2,
              y: localCenter.y - node.transform.height / 2,
            },
          }))
        }
        return updated
      })
      return
    }
    const change = boxesChange(nextBoxes)
    if (change) commitDocument(change)
  }

  // While a node is dragged or resized, draw the slide as it would be on
  // release (render only; the commit happens once, on release).
  /**
   * While a selected element is dragged (moved, not resized), how far the
   * drag has gone, so the other selected elements' outlines follow live.
   */
  boxesRef.current = boxes
  const groupDragOffset = useMemo(() => {
    const origin = dragDraft ? boxes[dragDraft.key] : undefined
    if (!dragDraft || !origin || !selectedNodeIds.includes(dragDraft.key)) return null
    if (dragDraft.box.width !== origin.width || dragDraft.box.height !== origin.height)
      return null
    return {
      key: dragDraft.key,
      x: dragDraft.box.x - origin.x,
      y: dragDraft.box.y - origin.y,
    }
  }, [dragDraft, boxes, selectedNodeIds])

  const draggedSlide = useMemo(() => {
    if (!dragDraft || !boxes[dragDraft.key]) return null
    const change = boxesChange({ ...boxes, [dragDraft.key]: dragDraft.box })
    return change ? change(document).slides.find((item) => item.id === slide.id) : null
    // boxesChange reads the same inputs listed here.
  }, [dragDraft, boxes, document, slide.id, selectedNodeIds, visibleEntries])

  const paletteShapes: PaletteShapeOption[] = [
    {
      value: 'shape:rectangle',
      label: 'Rectangle',
      keywords: ['square', 'box'],
      icon: <ShapePreview geometry="rectangle" fill="transparent" />,
    },
    {
      value: 'shape:rounded-rectangle',
      label: 'Rounded rectangle',
      keywords: ['round', 'box'],
      icon: <ShapePreview geometry="rounded-rectangle" fill="transparent" />,
    },
    {
      value: 'shape:ellipse',
      label: 'Circle',
      keywords: ['oval'],
      icon: <ShapePreview geometry="ellipse" fill="transparent" />,
    },
    {
      value: 'shape:line',
      label: 'Line',
      icon: <LinePreview start="none" end="none" lineStyle="solid" />,
    },
    {
      value: 'shape:arrow',
      label: 'Arrow',
      icon: <LinePreview start="none" end="arrow" lineStyle="solid" />,
    },
    { value: 'shape:sticky', label: 'Sticky note', keywords: ['note'], icon: <Note /> },
    {
      value: 'shape:triangle',
      label: 'Triangle',
      icon: <ShapePreview geometry="triangle" fill="transparent" />,
    },
    {
      value: 'shape:diamond',
      label: 'Diamond',
      icon: <ShapePreview geometry="diamond" fill="transparent" />,
    },
    {
      value: 'shape:star',
      label: 'Star',
      icon: <ShapePreview geometry="star" fill="transparent" />,
    },
  ]

  return (
    <main className="fixed inset-0 flex min-h-130 flex-col overflow-hidden bg-background text-foreground">
      <h1 className="sr-only">{document.title}</h1>
      <header className="grid h-14 shrink-0 grid-cols-[minmax(220px,1fr)_auto_minmax(220px,1fr)] items-center border-b border-border bg-surface px-4 max-[760px]:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 items-center gap-3">
          <Button asChild variant="ghost" size="icon" aria-label="Back" title="Back">
            <a href="/">
              <Home size={17} weight="Outline" />
            </a>
          </Button>
          <KofaLogo />
          <Input
            aria-label="Presentation title"
            className="h-8 min-w-24 max-w-56 border-transparent bg-transparent px-2 text-sm shadow-none hover:border-border focus-visible:border-border"
            value={titleDraft}
            onFocus={() => {
              editGroup.current = false
            }}
            onBlur={() => {
              editGroup.current = false
              commitDocument((current) => renameDocument(current, titleDraft))
            }}
            onChange={(event) => setTitleDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setTitleDraft(document.title)
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
          />
        </div>

        <nav
          aria-label="Insert elements"
          className="flex h-full items-center gap-1 max-[760px]:hidden"
        >
          <TextStylePicker onSelect={(textPreset) => addNode('text', { textPreset })} />
          <MediaPicker
            open={mediaPickerOpen}
            onOpenChange={(open) => {
              setMediaPickerOpen(open)
              if (!open) setPendingFrameImageReplacementId(null)
            }}
            onSelectAsset={(asset) => {
              if (pendingFrameImageReplacementId) {
                commitDocument((current) =>
                  updateNodeDeep(current, pendingFrameImageReplacementId, (node) =>
                    node.type === 'image'
                      ? {
                          ...node,
                          name: asset.name,
                          assetId: asset.assetId,
                          natural: { width: asset.width, height: asset.height },
                          alt: asset.alt ?? '',
                          illustration: asset.illustration,
                          icon: asset.icon,
                        }
                      : node,
                  ),
                )
                setPendingFrameImageReplacementId(null)
                return
              }
              insertAsset({
                ...asset,
                natural: { width: asset.width, height: asset.height },
              })
            }}
            imageNames={imageNames}
          />
          <Popover open={shapePickerOpen} onOpenChange={setShapePickerOpen}>
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  className="font-medium text-foreground-muted hover:text-foreground"
                />
              }
            >
              <Shapes3 size={16} weight="Outline" />
              Shape
              <ChevronRight
                size={12}
                weight="Outline"
                className="rotate-90 text-foreground-faint"
              />
            </PopoverTrigger>
            <PopoverContent
              side="bottom"
              align="center"
              sideOffset={8}
              className="kd-pop z-50 w-[min(560px,calc(100vw-24px))] overflow-hidden rounded-xl border border-border bg-surface p-0 text-foreground shadow-xl"
            >
              <PopoverTitle className="sr-only">Add to slide</PopoverTitle>
              <div className="grid min-h-82.5 grid-cols-[142px_1fr]">
                <div className="space-y-1 border-r border-border p-3">
                  {SHAPE_CATEGORIES.map((category) => (
                    <Button
                      key={category}
                      type="button"
                      variant={shapeCategory === category ? 'default' : 'ghost'}
                      className="h-auto min-h-9 w-full justify-start whitespace-normal px-3 py-2 text-left text-xs leading-tight"
                      aria-pressed={shapeCategory === category}
                      onClick={() => {
                        if (category !== shapeCategory) {
                          setShapeCategoryDirection(
                            SHAPE_CATEGORIES.indexOf(category) >
                              SHAPE_CATEGORIES.indexOf(shapeCategory)
                              ? 'forward'
                              : 'backward',
                          )
                        }
                        setShapeCategory(category)
                      }}
                    >
                      {category}
                    </Button>
                  ))}
                </div>

                <DirectionalPresence
                  viewKey={shapeCategory}
                  direction={shapeCategoryDirection}
                  axis="vertical"
                  className="h-110 max-h-full overflow-hidden"
                >
                  <div className="h-full space-y-4 overflow-y-auto p-4">
                    {shapeCategory === 'Essential' ? (
                      <>
                        <p className="text-xs font-medium text-foreground-muted">
                          Filled shapes
                        </p>
                        <ShapeCatalogGrid
                          options={SHAPE_OPTIONS.map((option) => ({
                            ...option,
                            label:
                              option.kind === 'rounded-rectangle'
                                ? 'Rounded'
                                : option.label.replace('Circle / oval', 'Circle'),
                          }))}
                          fill={shapeFill}
                          outlined={false}
                          onAdd={(kind, outline, name) => {
                            addNode('shape', {
                              shape: kind,
                              name,
                              fill: shapeFill,
                              outline,
                            })
                            setShapePickerOpen(false)
                          }}
                        />
                        <p className="pt-1 text-xs font-medium text-foreground-muted">
                          Outline
                        </p>
                        <ShapeCatalogGrid
                          options={SHAPE_OPTIONS.map((option) => ({
                            ...option,
                            label:
                              option.kind === 'rounded-rectangle'
                                ? 'Rounded'
                                : option.label.replace('Circle / oval', 'Circle'),
                          }))}
                          fill={shapeFill}
                          outlined
                          onAdd={(kind, _outline, name) => {
                            addNode('shape', {
                              shape: kind,
                              name,
                              fill: shapeFill,
                              outline: true,
                            })
                            setShapePickerOpen(false)
                          }}
                        />
                        <div className="flex items-center justify-between border-t border-border pt-3">
                          <span className="text-xs text-foreground-muted">Color</span>
                          <div className="flex gap-1.5">
                            {SHAPE_COLORS.slice(0, 4).map((color) => (
                              <Button
                                key={color.value}
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={color.name}
                                aria-pressed={shapeFill === color.value}
                                onClick={() => setShapeFill(color.value)}
                                className={`size-6 rounded-full border p-0 ${shapeFill === color.value ? 'ring-2 ring-accent ring-offset-1' : ''}`}
                                style={{ background: color.value }}
                              />
                            ))}
                          </div>
                        </div>
                      </>
                    ) : null}

                    {shapeCategory === 'Frames' ? (
                      <>
                        <p className="flex items-center gap-1 text-xs font-medium text-foreground-muted">
                          Device frames
                          <HelpTip label="Device frames">
                            <p>
                              Add a device with an editable screen. Select it and choose
                              Media to fill the screen.
                            </p>
                          </HelpTip>
                        </p>
                        <DeviceFrameCatalog onAdd={addDeviceFrame} />
                      </>
                    ) : null}

                    {shapeCategory === 'Buttons' ? (
                      <>
                        <p className="flex items-center gap-1 text-xs font-medium text-foreground-muted">
                          Buttons and labels
                          <HelpTip label="Buttons and labels">
                            <p>Add text separately, then group it with the shape.</p>
                          </HelpTip>
                        </p>
                        <ShapeCatalogGrid
                          options={BUTTON_SHAPES}
                          fill={shapeFill}
                          outlined={false}
                          columns={3}
                          large
                          onAdd={(kind, outline, name) => {
                            addNode('shape', {
                              shape: kind,
                              name,
                              fill: shapeFill,
                              outline,
                            })
                            setShapePickerOpen(false)
                          }}
                        />
                        <p className="pt-1 text-xs font-medium text-foreground-muted">
                          Outline
                        </p>
                        <ShapeCatalogGrid
                          options={BUTTON_SHAPES}
                          fill={shapeFill}
                          outlined
                          columns={3}
                          large
                          onAdd={(kind, _outline, name) => {
                            addNode('shape', {
                              shape: kind,
                              name,
                              fill: shapeFill,
                              outline: true,
                            })
                            setShapePickerOpen(false)
                          }}
                        />
                      </>
                    ) : null}

                    {shapeCategory === 'Process' ? (
                      <>
                        <p className="text-xs font-medium text-foreground-muted">
                          Process shapes
                        </p>
                        <ShapeCatalogGrid
                          options={PROCESS_SHAPES}
                          fill={shapeFill}
                          outlined={false}
                          columns={5}
                          onAdd={(kind, outline) => {
                            addNode('shape', { shape: kind, fill: shapeFill, outline })
                            setShapePickerOpen(false)
                          }}
                        />
                        <p className="pt-1 text-xs font-medium text-foreground-muted">
                          Outline
                        </p>
                        <ShapeCatalogGrid
                          options={PROCESS_SHAPES}
                          fill={shapeFill}
                          outlined
                          columns={5}
                          onAdd={(kind) => {
                            addNode('shape', {
                              shape: kind,
                              fill: shapeFill,
                              outline: true,
                            })
                            setShapePickerOpen(false)
                          }}
                        />
                      </>
                    ) : null}

                    {shapeCategory === 'Lines' ? (
                      <>
                        <p className="text-xs font-medium text-foreground-muted">
                          Lines and arrows
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              {
                                label: 'Line',
                                start: 'none',
                                end: 'none',
                                style: 'solid',
                              },
                              {
                                label: 'Arrow',
                                start: 'none',
                                end: 'arrow',
                                style: 'solid',
                              },
                              {
                                label: 'Double arrow',
                                start: 'arrow',
                                end: 'arrow',
                                style: 'solid',
                              },
                              {
                                label: 'Dashed line',
                                start: 'none',
                                end: 'none',
                                style: 'dashed',
                              },
                              {
                                label: 'Dotted arrow',
                                start: 'none',
                                end: 'arrow',
                                style: 'dotted',
                              },
                              {
                                label: 'Circle end',
                                start: 'circle',
                                end: 'arrow',
                                style: 'solid',
                              },
                            ] as const
                          ).map((line) => (
                            <Button
                              key={line.label}
                              type="button"
                              variant="ghost"
                              className="h-16 flex-col gap-2 border border-border text-[10px]"
                              onClick={() => {
                                addNode('shape', {
                                  shape: 'line',
                                  fill: '#3f4350',
                                  lineStyle: line.style,
                                  startMarker: line.start,
                                  endMarker: line.end,
                                })
                                setShapePickerOpen(false)
                              }}
                            >
                              <LinePreview
                                start={line.start}
                                end={line.end}
                                lineStyle={line.style}
                              />
                              {line.label}
                            </Button>
                          ))}
                        </div>
                      </>
                    ) : null}

                    {shapeCategory === 'Sticky notes' ? (
                      <>
                        <p className="text-xs font-medium text-foreground-muted">
                          Pick a color
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {SHAPE_COLORS.slice(4).map((color) => (
                            <Button
                              key={color.value}
                              type="button"
                              variant="ghost"
                              className="h-20 flex-col items-start justify-start gap-2 border border-border p-3 text-[10px] text-[#282925] hover:text-[#282925]"
                              style={{ background: color.value }}
                              onClick={() => {
                                addNode('sticky', { fill: color.value })
                                setShapePickerOpen(false)
                              }}
                            >
                              <span className="text-[9px] text-black/65">
                                Add a note…
                              </span>
                              {color.name}
                            </Button>
                          ))}
                        </div>
                      </>
                    ) : null}
                  </div>
                </DirectionalPresence>
              </div>
            </PopoverContent>
          </Popover>
          <ChartPicker
            open={chartPickerOpen}
            onOpenChange={setChartPickerOpen}
            onSelect={addChart}
            onImportFile={(file) =>
              setSpreadsheetImportRequest({
                file,
                point: {
                  x: document.format.width / 2,
                  y: document.format.height / 2,
                },
                targetChart: null,
              })
            }
          />
          <SpreadsheetImportDialog
            request={spreadsheetImportRequest}
            onClose={() => setSpreadsheetImportRequest(null)}
            onApply={applySpreadsheetImport}
          />
          <TablePicker
            open={tablePickerOpen}
            onOpenChange={setTablePickerOpen}
            onSelect={addTable}
          />
        </nav>

        <div className="flex min-w-0 items-center justify-end gap-1">
          <ActivityLogDialog />
          <ShortcutTip label="Search & commands" hotkey="Mod+K">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Search & commands"
              onClick={() => showCommandPalette()}
            >
              <Search size={17} weight="Outline" />
            </Button>
          </ShortcutTip>
          <ShortcutTip label="Undo" hotkey="Mod+Z">
            <Button
              variant="ghost"
              size="icon"
              disabled={history.past.length === 0}
              aria-label="Undo"
              onClick={undo}
            >
              <Undo size={16} weight="Outline" />
            </Button>
          </ShortcutTip>
          <ShortcutTip label="Redo" hotkey="Mod+Shift+Z">
            <Button
              variant="ghost"
              size="icon"
              disabled={history.future.length === 0}
              aria-label="Redo"
              onClick={redo}
            >
              <Redo size={16} weight="Outline" />
            </Button>
          </ShortcutTip>
          <SharePopover document={document} beforePdfExport={flush} />
          <ThemePicker />
          <Button
            asChild
            variant="ghost"
            size="icon"
            aria-label="Settings"
            title="Settings"
          >
            <RouterLink to="/settings" search={{ deck: document.id }}>
              <Sliders size={16} weight="Outline" />
            </RouterLink>
          </Button>
          <Button asChild variant="outline" size="icon">
            <RouterLink
              to="/present"
              search={{ deck: document.id, slide: presentSlide }}
              aria-label={`Present from slide ${presentSlide}`}
              title={`Present from slide ${presentSlide}`}
            >
              <Play size={15} weight="Filled" />
            </RouterLink>
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Sidebars resize by their handles; widths are remembered on this device. */}
        <Resizable autoSaveId="kofa/workspace-layout" className="min-w-0 flex-1">
          <ResizablePanel
            id="slides"
            defaultSize="208px"
            minSize="160px"
            maxSize="360px"
            className="flex min-h-0 flex-col [&>aside]:flex-1 max-[760px]:hidden"
          >
            <SlideRail
              slides={document.slides}
              format={document.format}
              selectedSlideId={slide.id}
              onSelectSlide={selectSlide}
              onAddSlide={addSlide}
              onDuplicateSlide={duplicateCurrentSlide}
              onDeleteSlide={deleteSlide}
              onReorderSlides={reorderSlides}
              onRenameSlide={renameSlideTitle}
            />
          </ResizablePanel>
          <ResizableHandle aria-label="Resize slides" className={RESIZE_HANDLE} />
          <ResizablePanel
            id="canvas"
            minSize="360px"
            className="flex min-h-0 min-w-0 flex-col overflow-hidden"
          >
            <Resizable
              orientation="vertical"
              controller={chartDataController}
              defaultLayout={[100, 0]}
              autoSaveId="kofa/chart-data-layout"
              className="flex min-h-0 flex-1 flex-col"
            >
              <ResizablePanel
                id="chart-stage"
                minSize={25}
                className="flex min-h-0 flex-col"
              >
                <Resizable
                  orientation="vertical"
                  controller={timelineController}
                  defaultLayout={[100, 0]}
                  autoSaveId="kofa/animation-timeline-layout"
                  onLayoutChange={(layout) =>
                    setTimelineMaximized((current) => {
                      const maximized = (layout[1] ?? 0) >= 50
                      return current === maximized ? current : maximized
                    })
                  }
                  className="flex min-h-0 flex-1 flex-col"
                >
                  <ResizablePanel
                    id="canvas-content"
                    minSize={25}
                    className="flex min-h-0 flex-col"
                  >
                    <section
                      className="flex min-h-0 min-w-0 flex-1 flex-col"
                      aria-label="Slide editor"
                    >
                      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
                        <InlineSlideTitle
                          title={slide.title}
                          ariaLabel="Slide title"
                          className="max-w-64 text-left text-xs font-medium hover:text-accent-text"
                          inputClassName="h-7 w-64 max-w-full rounded border border-ring bg-background px-1 text-xs font-medium text-foreground outline-none"
                          onRename={(title) => renameSlideTitle(slide.id, title)}
                        />
                        {activeGroupPath.length > 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-[10px]"
                            onClick={exitGroup}
                          >
                            Exit group
                            <span className="ml-1 text-foreground-faint">Esc</span>
                          </Button>
                        )}
                        <span className="text-[10px] text-foreground-faint">
                          {document.format.width} × {document.format.height}
                        </span>
                        <span className="ml-auto">
                          <CanvasZoomControl
                            viewport={viewport}
                            stage={stage}
                            page={page}
                            onChange={(next, { fit }) => {
                              setFitMode(fit)
                              setViewport(next)
                            }}
                          />
                        </span>
                      </div>

                      <CanvasRoot
                        className="presentation-canvas flex min-h-0 flex-1 flex-col"
                        boxes={boxes}
                        selectedIds={selectedNodeIds}
                        lockedIds={lockedIds}
                        aspectRatioLockedIds={aspectRatioLockedIds}
                        onSelectedIdsChange={selectNodes}
                        onAltDrag={handleAltDrag}
                        viewport={viewport}
                        onBoxesChange={updateNodeBoxes}
                        onDraftChange={(draft) => setDragDraft(draft)}
                        page={page}
                        onMarquee={(rect, details) =>
                          marqueeHandler.current(rect, details)
                        }
                        onViewportChange={(next) => {
                          setFitMode(false)
                          setViewport(next)
                        }}
                      >
                        <div
                          ref={stageRef}
                          className="relative min-h-0 flex-1 overflow-hidden bg-surface-muted"
                        >
                          <div className="absolute inset-0">
                            <Menu onAction={handleCanvasMenuAction}>
                              <MenuContextTrigger
                                tabIndex={0}
                                render={
                                  <CanvasFrame
                                    className="h-full w-full focus-visible:outline-none data-panning:!cursor-grab active:data-panning:!cursor-grabbing"
                                    style={{
                                      cursor: textToolActive
                                        ? CANVAS_CURSORS.text
                                        : CANVAS_CURSORS.default,
                                    }}
                                    onContextMenuCapture={handleCanvasContextMenu}
                                    onClick={(event) => {
                                      if (event.target === event.currentTarget)
                                        selectNode(null)
                                    }}
                                  >
                                    <CanvasWorld
                                      ref={canvasWorldRef}
                                      className="origin-top-left"
                                      style={{
                                        width: page.width,
                                        height: page.height,
                                        cursor: textToolActive
                                          ? CANVAS_CURSORS.text
                                          : undefined,
                                      }}
                                      onDragOver={(event) => {
                                        if (!event.dataTransfer.types.includes('Files'))
                                          return
                                        event.preventDefault()
                                        event.dataTransfer.dropEffect = 'copy'
                                      }}
                                      onDrop={(event) => {
                                        if (!event.dataTransfer.types.includes('Files'))
                                          return
                                        event.preventDefault()
                                        const rect =
                                          event.currentTarget.getBoundingClientRect()
                                        if (!rect.width || !rect.height) return
                                        const point = {
                                          x:
                                            ((event.clientX - rect.left) / rect.width) *
                                            document.format.width,
                                          y:
                                            ((event.clientY - rect.top) / rect.height) *
                                            document.format.height,
                                        }
                                        const spreadsheet = Array.from(
                                          event.dataTransfer.files,
                                        ).find(isSpreadsheetFile)
                                        if (spreadsheet) {
                                          const nodeId =
                                            event.target instanceof Element
                                              ? event.target.closest<HTMLElement>(
                                                  '[data-node-id]',
                                                )?.dataset.nodeId
                                              : undefined
                                          const entry = nodeId
                                            ? findNode(slide.root, nodeId)
                                            : null
                                          setSpreadsheetImportRequest({
                                            file: spreadsheet,
                                            point,
                                            targetChart:
                                              entry?.node.type === 'chart'
                                                ? entry.node
                                                : null,
                                          })
                                          return
                                        }
                                        const files = imageFilesFrom(event.dataTransfer)
                                        if (files.length === 0) return
                                        void importFiles(files, point)
                                      }}
                                      onClick={(event) => {
                                        if (event.target !== event.currentTarget) return
                                        if (textToolActive) {
                                          event.stopPropagation()
                                          placeTextAtClientPoint(
                                            event.clientX,
                                            event.clientY,
                                          )
                                        } else {
                                          selectNode(null)
                                        }
                                      }}
                                    >
                                      {/* The slide itself: a page on the stage that scales with zoom. */}
                                      <div
                                        aria-hidden
                                        className="pointer-events-none absolute left-0 top-0 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_8px_28px_rgba(0,0,0,0.08)] ring-1 ring-black/5"
                                        style={{
                                          width: page.width,
                                          height: page.height,
                                          background: cssFill(slide.background),
                                        }}
                                      />
                                      <div
                                        className="pointer-events-none absolute left-0 top-0 overflow-hidden"
                                        style={{
                                          width: page.width,
                                          height: page.height,
                                        }}
                                      >
                                        <DomScene
                                          nodes={hideNode(
                                            (previewFrame ?? draggedSlide ?? slide)
                                              .root,
                                            editingTextId,
                                          )}
                                          appearingIds={appearingIds}
                                          editingTableCell={(id) =>
                                            editingCell?.nodeId === id
                                              ? editingCell
                                              : null
                                          }
                                        />
                                      </div>
                                      {visibleEntries.map((entry) => {
                                        const node = entry.node
                                        const editableTextNode =
                                          isEditableTextNode(node)
                                        const selected = selectedNodeIds.includes(
                                          node.id,
                                        )
                                        const locked = isEffectivelyLocked(entry)
                                        const bounds = boxes[node.id]!
                                        const editingFrameContainer =
                                          node.type === 'group' &&
                                          !!node.frame &&
                                          activeGroupPath.includes(node.id)
                                        const hitLayer = editingFrameContainer
                                          ? Math.min(
                                              node.transform.zIndex,
                                              ...node.children.map(
                                                (child) => child.transform.zIndex - 1,
                                              ),
                                            )
                                          : node.transform.zIndex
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
                                              zIndex: hitLayer,
                                              background: 'transparent',
                                              rotate: rotation
                                                ? `${rotation}deg`
                                                : undefined,
                                              // Other selected elements follow a drag live.
                                              translate:
                                                groupDragOffset &&
                                                selected &&
                                                node.id !== groupDragOffset.key
                                                  ? `${groupDragOffset.x}px ${groupDragOffset.y}px`
                                                  : undefined,
                                              cursor: selected
                                                ? textToolActive
                                                  ? CANVAS_CURSORS.text
                                                  : CANVAS_CURSORS.move
                                                : textToolActive
                                                  ? CANVAS_CURSORS.text
                                                  : CANVAS_CURSORS.default,
                                            }}
                                            className={cn(
                                              selected &&
                                                'outline outline-1 outline-accent',
                                              // Outlines and handles step aside while an animation previews.
                                              previewFrame && 'invisible',
                                            )}
                                            onDoubleClick={(event) => {
                                              if (locked) return
                                              event.stopPropagation()
                                              if (node.type === 'group') {
                                                enterSelectedGroup(node.id)
                                                if (node.frame) {
                                                  const world = canvasWorldRef.current
                                                  const rect =
                                                    world?.getBoundingClientRect()
                                                  const contentId =
                                                    rect?.width && rect.height
                                                      ? hitTestNode(
                                                          slide.root,
                                                          {
                                                            x:
                                                              ((event.clientX -
                                                                rect.left) /
                                                                rect.width) *
                                                              document.format.width,
                                                            y:
                                                              ((event.clientY -
                                                                rect.top) /
                                                                rect.height) *
                                                              document.format.height,
                                                          },
                                                          [
                                                            ...entry.parents.map(
                                                              (parent) => parent.id,
                                                            ),
                                                            node.id,
                                                          ],
                                                        )
                                                      : null
                                                  const content = contentId
                                                    ? findNode(slide.root, contentId)
                                                    : undefined
                                                  if (content?.node.type === 'image') {
                                                    beginImageCrop(content.node.id)
                                                  } else if (content) {
                                                    selectNode(content.node.id)
                                                  } else {
                                                    selectNode(node.id)
                                                  }
                                                }
                                              } else if (editableTextNode) {
                                                beginTextEditing(node.id)
                                              } else if (node.type === 'image') {
                                                beginImageCrop(node.id)
                                              } else if (node.type === 'table') {
                                                const rect =
                                                  event.currentTarget.getBoundingClientRect()
                                                const zoom = Math.max(
                                                  0.05,
                                                  viewport.zoom,
                                                )
                                                // The click, in the table's own unrotated space.
                                                const local = rotateVector(
                                                  {
                                                    x:
                                                      (event.clientX -
                                                        (rect.left + rect.width / 2)) /
                                                      zoom,
                                                    y:
                                                      (event.clientY -
                                                        (rect.top + rect.height / 2)) /
                                                      zoom,
                                                  },
                                                  -rotation,
                                                )
                                                const layout = layoutTable(
                                                  node,
                                                  node.transform,
                                                  tableMeasureFor,
                                                )
                                                const cell = tableCellAtPoint(
                                                  layout,
                                                  local.x + node.transform.width / 2,
                                                  local.y + node.transform.height / 2,
                                                )
                                                selectNode(node.id)
                                                editGroup.current = false
                                                setEditingCell({
                                                  nodeId: node.id,
                                                  ...cell,
                                                })
                                              }
                                            }}
                                          >
                                            <div className="h-full w-full bg-transparent" />
                                            {node.type === 'table' &&
                                            !locked &&
                                            !previewFrame &&
                                            ((selected &&
                                              selectedNodeIds.length === 1) ||
                                              editingCell?.nodeId === node.id)
                                              ? (() => {
                                                  const layout = layoutTable(
                                                    node,
                                                    node.transform,
                                                    tableMeasureFor,
                                                  )
                                                  return (
                                                    <>
                                                      <TableStrips
                                                        layout={layout}
                                                        zoom={viewport.zoom}
                                                        onAction={(action) =>
                                                          handleTableStrip(
                                                            node.id,
                                                            action,
                                                          )
                                                        }
                                                        onResizeStart={() => {
                                                          editGroup.current = false
                                                        }}
                                                        onResizeColumn={(
                                                          index,
                                                          width,
                                                        ) =>
                                                          updateTable(
                                                            node.id,
                                                            (current) => {
                                                              const next =
                                                                resizeTableColumn(
                                                                  current.columnWidths,
                                                                  current.transform
                                                                    .width,
                                                                  index,
                                                                  width,
                                                                )
                                                              return {
                                                                ...current,
                                                                columnWidths:
                                                                  next.columnWidths,
                                                                transform: {
                                                                  ...current.transform,
                                                                  width: next.width,
                                                                },
                                                              }
                                                            },
                                                            'edit',
                                                          )
                                                        }
                                                        onResizeRow={(index, height) =>
                                                          updateTable(
                                                            node.id,
                                                            (current) =>
                                                              resizeTableRow(
                                                                current,
                                                                layoutTable(
                                                                  current,
                                                                  current.transform,
                                                                  tableMeasureFor,
                                                                ).rows.map(
                                                                  (row) => row.height,
                                                                ),
                                                                index,
                                                                height,
                                                              ),
                                                            'edit',
                                                          )
                                                        }
                                                      />
                                                      {editingCell?.nodeId ===
                                                      node.id ? (
                                                        <TableCellEditor
                                                          node={node}
                                                          layout={layout}
                                                          cell={editingCell}
                                                          onChange={(text) =>
                                                            updateTable(
                                                              node.id,
                                                              (current) =>
                                                                setTableCell(
                                                                  current,
                                                                  editingCell.row,
                                                                  editingCell.column,
                                                                  text,
                                                                ),
                                                              'edit',
                                                            )
                                                          }
                                                          onMove={(cell) => {
                                                            editGroup.current = false
                                                            setEditingCell({
                                                              nodeId: node.id,
                                                              ...cell,
                                                            })
                                                          }}
                                                          onAddRow={() =>
                                                            updateTable(
                                                              node.id,
                                                              (current) =>
                                                                insertTableRow(
                                                                  current,
                                                                  current.cells.length,
                                                                ),
                                                            )
                                                          }
                                                          onClose={() => {
                                                            editGroup.current = false
                                                            setEditingCell(null)
                                                          }}
                                                        />
                                                      ) : null}
                                                    </>
                                                  )
                                                })()
                                              : null}
                                            {editingTextId === node.id &&
                                            editableTextNode ? (
                                              <Textarea
                                                ref={textEditorRef}
                                                aria-label={`Edit ${node.name}`}
                                                className="absolute z-10 resize-none overflow-hidden rounded-none border-0 bg-transparent p-0 shadow-none outline-1 outline-offset-2 outline-dashed outline-accent focus-visible:ring-0"
                                                wrap={
                                                  node.typography.wrap ? 'soft' : 'off'
                                                }
                                                value={node.text}
                                                style={{
                                                  // The canvas box is the node's own frame and
                                                  // already turns with it.
                                                  left: 0,
                                                  top: 0,
                                                  width: node.transform.width,
                                                  height: node.transform.height,
                                                  padding:
                                                    node.type === 'sticky' ? 14 : 0,
                                                  background: 'transparent',
                                                  cursor: CANVAS_CURSORS.text,
                                                  caretColor: 'var(--accent)',
                                                  ...editorTextCss(node),
                                                  textAlign: node.typography.textAlign,
                                                }}
                                                onPointerDown={(event) =>
                                                  event.stopPropagation()
                                                }
                                                onContextMenu={(event) =>
                                                  event.stopPropagation()
                                                }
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
                                                  handleTextKeyDown(event, node)
                                                  if (event.defaultPrevented) return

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
                                            {node.type === 'image' &&
                                            croppingImageId === node.id ? (
                                              <ImageCropEditor
                                                node={node}
                                                canvasZoom={viewport.zoom}
                                                onStart={() => {
                                                  editGroup.current = false
                                                }}
                                                onChange={(crop) =>
                                                  setImageCrop(node.id, crop)
                                                }
                                                onDone={() => {
                                                  editGroup.current = false
                                                  setCroppingImageId(null)
                                                  focusCanvasSoon()
                                                }}
                                              />
                                            ) : null}
                                            {selected &&
                                            selectedNodeIds.length === 1 &&
                                            croppingImageId !== node.id &&
                                            !locked &&
                                            !editingTextId &&
                                            editingCell?.nodeId !== node.id &&
                                            !previewFrame ? (
                                              <RotateZones
                                                name={node.name}
                                                rotation={rotation}
                                                zoom={viewport.zoom}
                                                onStart={() => startRotate(entry)}
                                                onRotate={applyRotate}
                                                onEnd={endRotate}
                                              />
                                            ) : null}
                                            {selected &&
                                              selectedNodeIds.length === 1 &&
                                              croppingImageId !== node.id &&
                                              normalizeAngle(rotation) !== 0 &&
                                              resizeHandlesFor(node).map(
                                                ({ edge, label, position }) => (
                                                  <RotatedResizeHandle
                                                    key={edge}
                                                    handle={edge}
                                                    label={`Resize ${node.name} from the ${label}`}
                                                    rotation={rotation}
                                                    className={`canvas-resize-target absolute z-10 ${isLineNode(node) ? 'canvas-resize-target--line' : ''} ${position}`}
                                                    style={{
                                                      scale: `${1 / Math.max(viewport.zoom, 0.05)}`,
                                                    }}
                                                    onStart={() =>
                                                      startFrameResize(entry, edge)
                                                    }
                                                    onResize={applyFrameResize}
                                                    onEnd={endFrameResize}
                                                  />
                                                ),
                                              )}
                                            {selected &&
                                              selectedNodeIds.length === 1 &&
                                              croppingImageId !== node.id &&
                                              normalizeAngle(rotation) === 0 &&
                                              resizeHandlesFor(node).map(
                                                ({ edge, label, position }) => (
                                                  <CanvasHandle
                                                    key={edge}
                                                    id={`${node.id}-${edge}`}
                                                    targetId={node.id}
                                                    edge={edge}
                                                    aria-label={`Resize ${node.name} from the ${label}`}
                                                    title="Hold Shift to keep proportions. Hold Option, Control or Command to resize from the center."
                                                    tabIndex={locked ? -1 : 0}
                                                    onPointerDown={(event) =>
                                                      event.stopPropagation()
                                                    }
                                                    className={`canvas-resize-target absolute z-10 ${isLineNode(node) ? 'canvas-resize-target--line' : ''} ${position}`}
                                                    style={{
                                                      scale: `${1 / Math.max(viewport.zoom, 0.05)}`,
                                                    }}
                                                  />
                                                ),
                                              )}
                                          </CanvasBox>
                                        )
                                      })}
                                      {selectionEntries.length > 1 &&
                                      boxes[MULTI_SELECTION_FRAME_ID] &&
                                      !editingTextId &&
                                      !editingCell &&
                                      !croppingImageId &&
                                      !previewFrame ? (
                                        <div
                                          data-selection-frame
                                          aria-label={`${selectionEntries.length} selected elements`}
                                          className="pointer-events-none absolute z-20 border-[length:calc(1px/var(--canvas-zoom,1))] border-accent"
                                          style={boxes[MULTI_SELECTION_FRAME_ID]}
                                        >
                                          <RotateZones
                                            name="selection"
                                            rotation={0}
                                            zoom={viewport.zoom}
                                            onStart={startSelectionRotate}
                                            onRotate={applyRotate}
                                            onEnd={endRotate}
                                          />
                                          {RESIZE_HANDLES.map(
                                            ({ edge, label, position }) => (
                                              <CanvasHandle
                                                key={edge}
                                                id={`${MULTI_SELECTION_FRAME_ID}-${edge}`}
                                                targetId={MULTI_SELECTION_FRAME_ID}
                                                edge={edge}
                                                aria-label={`Resize selection from the ${label}`}
                                                title="Hold Shift to keep proportions. Hold Option, Control or Command to resize from the center."
                                                className={`canvas-resize-target pointer-events-auto absolute z-10 ${position}`}
                                                style={{
                                                  scale: `${1 / Math.max(viewport.zoom, 0.05)}`,
                                                }}
                                              />
                                            ),
                                          )}
                                        </div>
                                      ) : null}
                                      {dragDraft && dragDraft.guides.length > 0 ? (
                                        <svg
                                          aria-hidden
                                          className="pointer-events-none absolute left-0 top-0 overflow-visible"
                                          style={{
                                            width: page.width,
                                            height: page.height,
                                          }}
                                          viewBox={`0 0 ${document.format.width} ${document.format.height}`}
                                        >
                                          {dragDraft.guides.map((guide) => (
                                            <line
                                              key={`${guide.x1}:${guide.y1}:${guide.x2}:${guide.y2}`}
                                              {...guide}
                                              stroke="var(--guide)"
                                              strokeWidth={1}
                                              vectorEffect="non-scaling-stroke"
                                              shapeRendering="crispEdges"
                                            />
                                          ))}
                                        </svg>
                                      ) : null}
                                      {/* The selection box, a hairline at any zoom. */}
                                      <CanvasMarquee className="rounded-xs border-[length:calc(1px/var(--canvas-zoom,1))] border-accent bg-[color-mix(in_srgb,var(--accent)_8%,transparent)]" />
                                      {textToolActive ? (
                                        <div
                                          aria-hidden="true"
                                          className="absolute inset-0 z-[100] bg-transparent"
                                          style={{ cursor: CANVAS_CURSORS.text }}
                                          onPointerDown={(event) =>
                                            event.stopPropagation()
                                          }
                                          onPointerMove={(event) =>
                                            event.stopPropagation()
                                          }
                                          onPointerUp={(event) =>
                                            event.stopPropagation()
                                          }
                                          onClick={(event) => {
                                            event.stopPropagation()
                                            placeTextAtClientPoint(
                                              event.clientX,
                                              event.clientY,
                                            )
                                          }}
                                        />
                                      ) : null}
                                    </CanvasWorld>
                                  </CanvasFrame>
                                }
                              />
                              <CanvasContextMenu
                                selectionCount={selectedNodeIds.length}
                                canEditText={
                                  isEditableTextNode(selectedNode) &&
                                  !!selectedEntry &&
                                  !isEffectivelyLocked(selectedEntry)
                                }
                                canGroup={selectedNodeIds.length >= 2}
                                canUngroup={
                                  selectedNodeIds.length === 1 &&
                                  selectedNode?.type === 'group'
                                }
                                canDelete={canDeleteSelection}
                                canArrange={selectedNodeIds.length === 1}
                              />
                            </Menu>
                          </div>
                          {responsivePreview &&
                          responsivePreviewWidth !== null &&
                          responsiveFrame ? (
                            <ResponsivePreviewWindow
                              device={responsiveFrame}
                              viewportWidth={responsivePreviewWidth}
                              contentHeight={
                                responsivePreview.height * responsivePreviewScale
                              }
                              background={cssFill(slide.background)}
                              boundsWidth={stageSize.width ?? 640}
                              boundsHeight={stageSize.height ?? 500}
                              onViewportWidthChange={setResponsivePreviewWidth}
                              onClose={() => {
                                setResponsivePreviewWidth(null)
                                setResponsivePreviewDevice(null)
                              }}
                            >
                              <ResponsivePreviewCanvas
                                layout={responsivePreview}
                                scale={responsivePreviewScale}
                                editable={!!responsiveCustomScreen}
                                selectedId={selectedNode?.id ?? null}
                                onSelect={(nodeId) => selectNode(nodeId)}
                                onMove={(nodeId, dx, dy) => {
                                  if (responsivePreviewWidth === null) return
                                  const k =
                                    (responsiveCustomScreen?.width ??
                                      responsivePreviewWidth) / responsivePreviewWidth
                                  updateCustomScreen((screen) => {
                                    const frame = screen.frames[nodeId]
                                    if (!frame) return screen
                                    return {
                                      ...screen,
                                      frames: {
                                        ...screen.frames,
                                        [nodeId]: {
                                          ...frame,
                                          x: Math.round(frame.x + dx * k),
                                          y: Math.max(0, Math.round(frame.y + dy * k)),
                                        },
                                      },
                                    }
                                  })
                                }}
                              />
                            </ResponsivePreviewWindow>
                          ) : null}
                        </div>
                        {rotationBadge ? (
                          <div
                            aria-live="polite"
                            className="pointer-events-none fixed z-[90] rounded-md bg-foreground px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-background shadow"
                            style={{
                              left: rotationBadge.x + 16,
                              top: rotationBadge.y + 16,
                            }}
                          >
                            {Math.round(rotationBadge.angle)}°
                          </div>
                        ) : null}
                      </CanvasRoot>
                    </section>
                  </ResizablePanel>
                  <ResizableHandle
                    aria-label="Resize animation timeline"
                    disabled={
                      !timelineDockPresence.present || timelineDockPresence.closing
                    }
                    className={`h-2 w-full shrink-0 cursor-row-resize bg-border/70 transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none data-dragging:bg-accent ${timelineDockPresence.present ? '' : 'hidden'}`}
                  />
                  <ResizablePanel
                    id="animation-timeline"
                    defaultSize={28}
                    minSize={15}
                    maxSize={65}
                    collapsible
                    collapsedSize={0}
                    className="min-h-0"
                  >
                    {timelineDockPresence.present ? (
                      <TimelineScrubber
                        slide={slide}
                        maximized={timelineMaximized}
                        closing={timelineDockPresence.closing}
                        onToggleMaximize={(maximized) => {
                          setTimelineMaximized(maximized)
                          timelineController.resize(
                            'animation-timeline',
                            maximized ? 55 : 28,
                          )
                        }}
                      />
                    ) : null}
                  </ResizablePanel>
                </Resizable>
              </ResizablePanel>
              <ResizableHandle
                aria-label="Resize chart data editor"
                disabled={!chartDockPresence.present || chartDockPresence.closing}
                className={`h-2 w-full shrink-0 cursor-row-resize bg-border/70 transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none data-dragging:bg-accent ${chartDockPresence.present ? '' : 'hidden'}`}
              />
              <ResizablePanel
                id="chart-data"
                defaultSize={28}
                minSize={20}
                maxSize={75}
                collapsible
                collapsedSize={0}
                className="min-h-0"
              >
                {chartDockPresence.present && chartDockNode ? (
                  <ChartDataPanel
                    node={chartDockNode}
                    closing={chartDockPresence.closing}
                    onImportFile={(file) =>
                      setSpreadsheetImportRequest({
                        file,
                        point: {
                          x: document.format.width / 2,
                          y: document.format.height / 2,
                        },
                        targetChart: chartDockNode,
                      })
                    }
                    onChange={(nextNode) =>
                      commitEdit((current) =>
                        updateNodeDeep(current, chartDockNode.id, (node) =>
                          node.type === 'chart' ? nextNode : node,
                        ),
                      )
                    }
                    onClose={() => setChartDataOpen(false)}
                    onToggleMaximize={(maximized) =>
                      chartDataController.resize('chart-data', maximized ? 68 : 28)
                    }
                  />
                ) : null}
              </ResizablePanel>
            </Resizable>
          </ResizablePanel>

          {sidebarPresence.present ? (
            <>
              <ResizableHandle
                aria-label="Resize panel"
                disabled={sidebarClosing}
                className={RESIZE_HANDLE}
              />
              <ResizablePanel
                id="inspector"
                defaultSize="272px"
                minSize="240px"
                maxSize="480px"
                className="flex min-h-0 flex-col max-[760px]:hidden"
              >
                <aside
                  aria-hidden={sidebarClosing}
                  inert={sidebarClosing}
                  data-dock-closing={sidebarClosing ? '' : undefined}
                  className="kd-sidebar-shell flex min-h-0 flex-1 flex-col border-l border-border bg-surface"
                >
                  <div className="flex h-12 shrink-0 items-center border-b border-border px-4">
                    <h2 className="text-xs font-semibold">
                      {PANEL_TABS.find((tab) => tab.panel === sidebarPanel)?.label}
                    </h2>
                    {selectionTitle && sidebarPanel !== 'agent' ? (
                      <span className="ml-auto max-w-36 truncate text-xs text-foreground-muted">
                        {selectionTitle}
                      </span>
                    ) : null}
                  </div>

                  <PanelPresence panelKey={sidebarPanel ?? 'closed'}>
                    {sidebarPanel === 'styles' ? (
                      <div className="min-h-0 flex-1">
                        <StylesPanel
                          currentStyle={document.style}
                          revertTarget={styleRevertTarget}
                          onApply={applyStyle}
                          onRotate={rotateStyleColors}
                          onRevert={revertStyle}
                        />
                      </div>
                    ) : sidebarPanel === 'design' ? (
                      <div className={panelStyles.body}>
                        {isMultiSelection ? (
                          <MultiSelectionPanel
                            nodes={selectionNodes}
                            canGroup={canGroupSelection}
                            opacity={selectionOpacityValue}
                            opacityMixed={selectionOpacityMixed}
                            shadow={selectionShadow}
                            textStyle={multiTextStyle}
                            mixedText={mixedMultiTextStyle}
                            onArrange={arrangeSelectedNode}
                            onGroup={groupSelection}
                            onAlign={alignSelection}
                            onDistribute={distributeSelection}
                            onOpacity={updateSelectionOpacity}
                            onShadow={updateSelectionShadow}
                            onEditStart={() => {
                              editGroup.current = false
                            }}
                            onTextStyle={applyMultiTextStyle}
                          />
                        ) : selectedNode ? (
                          <>
                            {responsiveCustomScreen &&
                            (responsivePreviewViewport === 'mobile' ||
                              responsivePreviewViewport === 'tablet') &&
                            responsiveCustomScreen.frames[selectedNode.id] ? (
                              <ScreenFrameControls
                                viewport={responsivePreviewViewport}
                                frame={responsiveCustomScreen.frames[selectedNode.id]!}
                                onChange={(frame) =>
                                  updateCustomScreen((screen) => ({
                                    ...screen,
                                    frames: {
                                      ...screen.frames,
                                      [selectedNode.id]: frame,
                                    },
                                  }))
                                }
                              />
                            ) : null}
                            <ResponsiveVisibilityControls
                              node={selectedNode}
                              responsiveEnabled={!!slide.responsiveLayout}
                              onChange={(nextNode) => {
                                const oldHiddenAt =
                                  selectedNode.layoutItem?.hiddenAt ?? []
                                const nextHiddenAt = nextNode.layoutItem?.hiddenAt ?? []
                                const changedViewport = (
                                  ['mobile', 'tablet', 'desktop'] as const
                                ).find(
                                  (viewport) =>
                                    oldHiddenAt.includes(viewport) !==
                                    nextHiddenAt.includes(viewport),
                                )
                                if (changedViewport) {
                                  const width =
                                    responsiveWidthForViewport(changedViewport)
                                  setResponsivePreviewWidth(width)
                                  setResponsivePreviewDevice(
                                    responsiveFrameForWidth(width),
                                  )
                                } else if (
                                  responsivePreviewWidth === null &&
                                  selectedNode.layoutItem?.sizing !==
                                    nextNode.layoutItem?.sizing
                                ) {
                                  // Show the change where it applies.
                                  setResponsivePreviewWidth(360)
                                  setResponsivePreviewDevice('galaxy-s25')
                                }
                                commitDocument((current) => {
                                  const updated = updateNodeDeep(
                                    current,
                                    nextNode.id,
                                    () => nextNode,
                                  )
                                  if (slide.responsiveLayout) return updated
                                  const currentSlide = updated.slides.find(
                                    (item) => item.id === slide.id,
                                  )
                                  const responsiveLayout = currentSlide
                                    ? createAutoResponsiveLayout(
                                        currentSlide,
                                        document.format.width,
                                      )
                                    : null
                                  return responsiveLayout
                                    ? {
                                        ...updated,
                                        slides: updated.slides.map((item) =>
                                          item.id === slide.id
                                            ? { ...item, responsiveLayout }
                                            : item,
                                        ),
                                      }
                                    : updated
                                })
                              }}
                            />
                            <Collapsible
                              open={positionAdvanced}
                              onOpenChange={setPositionAdvanced}
                            >
                              <section
                                className="space-y-3"
                                aria-labelledby="geometry-heading"
                              >
                                <CollapsibleTrigger
                                  id="geometry-heading"
                                  className="flex h-auto w-full items-center justify-between rounded-none border-0 bg-transparent p-0 text-left text-[13px] font-semibold text-foreground hover:bg-transparent"
                                >
                                  <span>Position and size</span>
                                  <span className="text-[11px] font-medium text-foreground-muted hover:text-foreground">
                                    {positionAdvanced ? 'Hide' : 'Advanced'}
                                  </span>
                                </CollapsibleTrigger>
                                <CollapsiblePanel className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-(--ease-out) data-starting-style:h-0 data-ending-style:h-0">
                                  <div className="grid grid-cols-2 gap-3 pt-3">
                                    {(['x', 'y', 'width', 'height'] as const).map(
                                      (key) => (
                                        <label
                                          key={key}
                                          className="space-y-1.5 text-xs capitalize text-foreground-muted"
                                        >
                                          <span>{key}</span>
                                          <Input
                                            type="number"
                                            min={
                                              key === 'width' || key === 'height'
                                                ? 1
                                                : undefined
                                            }
                                            value={Math.round(
                                              selectedNode.transform[key],
                                            )}
                                            onFocus={() => {
                                              editGroup.current = false
                                            }}
                                            onBlur={() => {
                                              editGroup.current = false
                                            }}
                                            onChange={(event) =>
                                              updateGeometry(
                                                key,
                                                Number(event.target.value),
                                              )
                                            }
                                          />
                                        </label>
                                      ),
                                    )}
                                    <label className="space-y-1.5 text-xs text-foreground-muted">
                                      <span>Rotation (°)</span>
                                      <Input
                                        type="number"
                                        min={-179}
                                        max={180}
                                        step={1}
                                        value={Math.round(
                                          normalizeAngle(
                                            selectedNode.transform.rotation,
                                          ),
                                        )}
                                        onFocus={() => {
                                          editGroup.current = false
                                        }}
                                        onBlur={() => {
                                          editGroup.current = false
                                        }}
                                        onChange={(event) =>
                                          updateGeometry(
                                            'rotation',
                                            Number(event.target.value),
                                          )
                                        }
                                      />
                                    </label>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      className="self-end"
                                      title="Rotate 90° clockwise (Shift-click for counterclockwise)"
                                      onClick={(event) => {
                                        editGroup.current = false
                                        updateGeometry(
                                          'rotation',
                                          selectedNode.transform.rotation +
                                            (event.shiftKey ? -90 : 90),
                                        )
                                      }}
                                    >
                                      Rotate 90°
                                    </Button>
                                  </div>
                                </CollapsiblePanel>
                              </section>
                            </Collapsible>

                            {selectedNode.type === 'group' ? (
                              <PanelSection
                                title={selectedNode.frame ? 'Device frame' : 'Group'}
                                help={
                                  selectedNode.frame ? (
                                    <p>
                                      {deviceFrameSpec(selectedNode.frame.device).name}{' '}
                                      screen contents stay editable and are clipped to
                                      the display.
                                    </p>
                                  ) : undefined
                                }
                              >
                                {selectedNode.frame ? (
                                  <div className="space-y-3">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      className="w-full"
                                      onClick={() => {
                                        setPendingFrameImageReplacementId(
                                          selectedFrameImage?.id ?? null,
                                        )
                                        setMediaPickerOpen(true)
                                      }}
                                    >
                                      {selectedFrameImage
                                        ? 'Replace screen image'
                                        : 'Add screen image'}
                                    </Button>
                                  </div>
                                ) : (
                                  <ArrangeControls
                                    onArrange={arrangeSelectedNode}
                                    onGroup={groupSelection}
                                    canGroup={false}
                                    onUngroup={ungroupSelection}
                                  />
                                )}
                              </PanelSection>
                            ) : null}

                            {selectedNode.type === 'table' ? (
                              <TablePanel
                                node={selectedNode}
                                onArrange={arrangeSelectedNode}
                                onGroup={groupSelection}
                                canGroup={selectedNodeIds.length > 1}
                                onChange={(nextNode) =>
                                  updateTable(selectedNode.id, () => nextNode, 'edit')
                                }
                              />
                            ) : null}

                            {selectedNode.type === 'chart' ? (
                              <ChartPanel
                                node={selectedNode}
                                onEditData={() => setChartDataOpen(true)}
                                onArrange={arrangeSelectedNode}
                                onGroup={groupSelection}
                                canGroup={selectedNodeIds.length > 1}
                                onChange={(nextNode) =>
                                  commitEdit((current) =>
                                    updateNodeDeep(current, selectedNode.id, (node) =>
                                      node.type === 'chart' ? nextNode : node,
                                    ),
                                  )
                                }
                              />
                            ) : null}

                            {selectedNode.type === 'image' ? (
                              <ImagePanel
                                node={selectedNode}
                                onFocus={() => {
                                  editGroup.current = false
                                }}
                                onUpdate={(patch) =>
                                  commitEdit((current) =>
                                    updateNodeDeep(current, selectedNode.id, (node) =>
                                      node.type === 'image'
                                        ? { ...node, ...patch }
                                        : node,
                                    ),
                                  )
                                }
                                onReplace={(files) => void replaceImageFiles(files)}
                                replaceMessage={replaceImageMessage}
                                onAdjustCrop={() => beginImageCrop(selectedNode.id)}
                                onResetCrop={() => {
                                  editGroup.current = false
                                  setImageCrop(selectedNode.id, undefined)
                                }}
                                canUseAsBackground={selectedEntry.parents.length === 0}
                                onUseAsBackground={(enabled) => {
                                  editGroup.current = false
                                  commitEdit((current) =>
                                    updateNodeDeep(current, selectedNode.id, (node) => {
                                      if (node.type !== 'image') return node
                                      if (enabled) {
                                        return {
                                          ...node,
                                          fit: 'cover',
                                          backgroundFrame: {
                                            transform: node.transform,
                                            fit: node.fit,
                                          },
                                          transform: {
                                            ...node.transform,
                                            x: 0,
                                            y: 0,
                                            width: current.format.width,
                                            height: current.format.height,
                                            rotation: 0,
                                            opacity: 1,
                                            zIndex: -100000,
                                            scale: 1,
                                          },
                                        }
                                      }
                                      if (!node.backgroundFrame) return node
                                      const { backgroundFrame, ...rest } = node
                                      return {
                                        ...rest,
                                        fit: backgroundFrame.fit,
                                        transform: backgroundFrame.transform,
                                      }
                                    }),
                                  )
                                }}
                                onOpacity={(opacity) => {
                                  editGroup.current = false
                                  commitEdit((current) =>
                                    updateNodeDeep(current, selectedNode.id, (node) =>
                                      node.type === 'image'
                                        ? {
                                            ...node,
                                            transform: { ...node.transform, opacity },
                                          }
                                        : node,
                                    ),
                                  )
                                }}
                                onArrange={arrangeSelectedNode}
                                onGroup={groupSelection}
                                canGroup={selectedNodeIds.length > 1}
                              />
                            ) : null}

                            {selectedNode.type === 'shape' ? (
                              <ShapePanel
                                node={selectedNode}
                                onArrange={arrangeSelectedNode}
                                onGroup={groupSelection}
                                canGroup={selectedNodeIds.length > 1}
                                onChange={(nextNode) =>
                                  commitEdit((current) =>
                                    updateNodeDeep(current, selectedNode.id, (node) =>
                                      node.type === 'shape' ? nextNode : node,
                                    ),
                                  )
                                }
                              />
                            ) : selectedNode.type === 'sticky' ? (
                              <StickyNotePanel
                                node={selectedNode}
                                onArrange={arrangeSelectedNode}
                                onGroup={groupSelection}
                                canGroup={selectedNodeIds.length > 1}
                                onChange={(nextNode) =>
                                  commitEdit((current) =>
                                    updateNodeDeep(current, selectedNode.id, (node) =>
                                      node.type === 'sticky' ? nextNode : node,
                                    ),
                                  )
                                }
                              />
                            ) : null}

                            <ContinuityPanel
                              document={document}
                              slide={slide}
                              node={selectedNode}
                              onLink={(targetId) =>
                                commitDocument((current) =>
                                  linkContinuity(current, selectedNode.id, targetId),
                                )
                              }
                              onUnlink={unlinkSelectedNode}
                            />

                            {selectedNode.type === 'text' && (
                              <section
                                className={panelStyles.section}
                                aria-labelledby="text-heading"
                              >
                                <h3
                                  id="text-heading"
                                  className={panelStyles.sectionTitle}
                                >
                                  Text
                                </h3>
                                <ArrangeControls
                                  onArrange={arrangeSelectedNode}
                                  onGroup={groupSelection}
                                  canGroup={selectedNodeIds.length > 1}
                                />
                                <label className={panelStyles.field}>
                                  <span>Content</span>
                                  <Textarea
                                    value={selectedNode.text}
                                    onFocus={() => {
                                      editGroup.current = false
                                    }}
                                    onBlur={() => {
                                      editGroup.current = false
                                    }}
                                    onKeyDown={(event) =>
                                      handleTextKeyDown(event, selectedNode)
                                    }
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
                                <Field label="Font">
                                  <label>
                                    <span className="sr-only">Font family</span>
                                    <Select
                                      value={fontFamilyValue}
                                      disabled={!canStyleText}
                                      onOpenChange={setFontPickerOpen}
                                      onValueChange={(value) =>
                                        applyTextStyle({ fontFamily: value })
                                      }
                                    >
                                      <SelectTrigger
                                        aria-label="Font family"
                                        className="h-9 w-full text-xs"
                                        onFocus={() => {
                                          editGroup.current = false
                                        }}
                                      >
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {(selectedFontFamily === 'mixed' ||
                                          customFontFamily) && (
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
                                                  onPointerMove={() =>
                                                    previewFont(font)
                                                  }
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
                                  <div className="flex flex-wrap items-center gap-2">
                                    <ColorPicker
                                      compact
                                      label={
                                        selectedTextFill === 'mixed'
                                          ? 'Text color, mixed selection'
                                          : 'Text color'
                                      }
                                      value={colorValue}
                                      disabled={!canStyleText}
                                      onFocus={() => {
                                        editGroup.current = false
                                      }}
                                      onChange={(fill) => applyTextStyle({ fill })}
                                    />
                                    <Input
                                      aria-label="Font size"
                                      className="h-9 w-16 text-xs tabular-nums"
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
                                    <div
                                      className="flex items-center rounded-md border border-border p-0.5"
                                      role="group"
                                      aria-label="Text formatting"
                                    >
                                      <TooltipIconButton
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className={`size-7 ${isBold ? 'bg-surface-muted text-foreground' : ''}`}
                                        label="Bold"
                                        aria-pressed={
                                          selectedFontWeight === 'mixed'
                                            ? 'mixed'
                                            : isBold
                                        }
                                        disabled={!canStyleText}
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() =>
                                          applyTextStyle({
                                            fontWeight: isBold
                                              ? fontWeightNormal
                                              : fontWeightBold,
                                          })
                                        }
                                      >
                                        <Bold
                                          size={14}
                                          weight={isBold ? 'Filled' : 'Outline'}
                                        />
                                      </TooltipIconButton>
                                      <TooltipIconButton
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className={`size-7 ${isItalic ? 'bg-surface-muted text-foreground' : ''}`}
                                        label="Italic"
                                        aria-pressed={
                                          selectedFontStyle === 'mixed'
                                            ? 'mixed'
                                            : isItalic
                                        }
                                        disabled={!canStyleText}
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() =>
                                          applyTextStyle({
                                            fontStyle: isItalic ? 'normal' : 'italic',
                                          })
                                        }
                                      >
                                        <Italic
                                          size={14}
                                          weight={isItalic ? 'Filled' : 'Outline'}
                                        />
                                      </TooltipIconButton>
                                      <TooltipIconButton
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className={`size-7 ${isUnderlined ? 'bg-surface-muted text-foreground' : ''}`}
                                        label="Underline"
                                        aria-pressed={
                                          selectedUnderline === 'mixed'
                                            ? 'mixed'
                                            : isUnderlined
                                        }
                                        disabled={!canStyleText}
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() =>
                                          applyTextStyle({ underline: !isUnderlined })
                                        }
                                      >
                                        <Underline
                                          size={14}
                                          weight={isUnderlined ? 'Filled' : 'Outline'}
                                        />
                                      </TooltipIconButton>
                                    </div>
                                  </div>
                                </Field>
                                <Field label="Paragraph">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <TextAlignmentControl
                                      showLabel={false}
                                      value={selectedNode.typography.textAlign}
                                      onChange={(textAlign) =>
                                        commitEdit((current) =>
                                          updateTextStyle(current, selectedNode.id, {
                                            textAlign,
                                          }),
                                        )
                                      }
                                    />
                                    <div
                                      className="flex items-center rounded-md border border-border p-0.5"
                                      role="group"
                                      aria-label="Paragraph list style"
                                    >
                                      <TooltipIconButton
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className={`size-7 ${bulletListState === true ? 'bg-surface-muted text-foreground' : ''}`}
                                        label="Bulleted list"
                                        aria-pressed={bulletListState}
                                        disabled={!selectedTextNode}
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() => applyParagraphList('bullet')}
                                      >
                                        <UnorderedList
                                          size={14}
                                          weight={
                                            bulletListState === true
                                              ? 'Filled'
                                              : 'Outline'
                                          }
                                        />
                                      </TooltipIconButton>
                                      <TooltipIconButton
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className={`size-7 ${numberListState === true ? 'bg-surface-muted text-foreground' : ''}`}
                                        label="Numbered list"
                                        aria-pressed={numberListState}
                                        disabled={!selectedTextNode}
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() => applyParagraphList('number')}
                                      >
                                        <OrderedList
                                          size={14}
                                          weight={
                                            numberListState === true
                                              ? 'Filled'
                                              : 'Outline'
                                          }
                                        />
                                      </TooltipIconButton>
                                    </div>
                                  </div>
                                </Field>
                              </section>
                            )}
                          </>
                        ) : (
                          <section
                            className="space-y-3 pt-0"
                            aria-labelledby="background-heading"
                          >
                            <h3
                              id="background-heading"
                              className={panelStyles.sectionTitle}
                            >
                              Background
                            </h3>
                            <FillControl
                              label="Slide background"
                              value={slide.background}
                              onFocus={() => {
                                editGroup.current = false
                              }}
                              onChange={(background) =>
                                commitEdit((current) => ({
                                  ...current,
                                  slides: current.slides.map((item) =>
                                    item.id === slide.id
                                      ? { ...item, background }
                                      : item,
                                  ),
                                }))
                              }
                            />
                            <SlideSizeControl
                              value={{
                                width: document.format.width,
                                height: document.format.height,
                              }}
                              onChange={(size) =>
                                commitDocument((current) =>
                                  resizeDocumentFormat(current, size),
                                )
                              }
                            />
                            <div className="border-t border-border pt-4">
                              <ResponsiveLayoutControls
                                layout={slide.responsiveLayout}
                                nodes={slide.root}
                                order={responsiveOrderForSlide(slide)}
                                issues={responsiveIssues}
                                slidesWithoutLayout={
                                  document.slides.filter(
                                    (item) =>
                                      !item.responsiveLayout && item.root.length > 0,
                                  ).length
                                }
                                onAutoLayoutAll={() => {
                                  setResponsivePreviewWidth(360)
                                  setResponsivePreviewDevice('galaxy-s25')
                                  commitDocument((current) => ({
                                    ...current,
                                    slides: current.slides.map((item) => {
                                      if (item.responsiveLayout) return item
                                      const responsiveLayout =
                                        createAutoResponsiveLayout(
                                          item,
                                          current.format.width,
                                        )
                                      return responsiveLayout
                                        ? { ...item, responsiveLayout }
                                        : item
                                    }),
                                  }))
                                }}
                                onSelectNode={(nodeId) => selectNode(nodeId)}
                                previewWidth={responsivePreviewWidth}
                                previewScreen={
                                  slide.responsiveLayout &&
                                  (responsivePreviewViewport === 'mobile' ||
                                    responsivePreviewViewport === 'tablet')
                                    ? {
                                        viewport: responsivePreviewViewport,
                                        custom: !!responsiveCustomScreen,
                                      }
                                    : null
                                }
                                onCustomizeScreen={customizeScreen}
                                onResetScreen={() =>
                                  updateCustomScreen(() => undefined)
                                }
                                autoLayoutAvailable={slide.root.length > 0}
                                onAutoLayout={() => {
                                  const responsiveLayout = createAutoResponsiveLayout(
                                    slide,
                                    document.format.width,
                                  )
                                  if (!responsiveLayout) return
                                  setResponsivePreviewWidth(360)
                                  setResponsivePreviewDevice('galaxy-s25')
                                  commitDocument((current) => ({
                                    ...current,
                                    slides: current.slides.map((item) =>
                                      item.id === slide.id
                                        ? { ...item, responsiveLayout }
                                        : item,
                                    ),
                                  }))
                                }}
                                onChange={(responsiveLayout) => {
                                  if (!responsiveLayout) {
                                    setResponsivePreviewWidth(null)
                                    setResponsivePreviewDevice(null)
                                  }
                                  commitDocument((current) => ({
                                    ...current,
                                    slides: current.slides.map((item) =>
                                      item.id === slide.id
                                        ? {
                                            ...item,
                                            ...(responsiveLayout
                                              ? { responsiveLayout }
                                              : { responsiveLayout: undefined }),
                                          }
                                        : item,
                                    ),
                                  }))
                                }}
                                onPreviewChange={(width) => {
                                  setResponsivePreviewWidth(width)
                                  setResponsivePreviewDevice(
                                    width === null
                                      ? null
                                      : responsiveFrameForWidth(width),
                                  )
                                }}
                              />
                            </div>
                          </section>
                        )}
                      </div>
                    ) : sidebarPanel === 'transition' ? (
                      <div className={panelStyles.body}>
                        <TransitionControl
                          slide={slide}
                          deckTransition={document.defaultTransition}
                          onChange={(scope, transition) =>
                            commitDocument((current) =>
                              scope === 'slide'
                                ? setSlideTransition(current, slide.id, transition)
                                : setDeckTransition(current, transition),
                            )
                          }
                        />
                      </div>
                    ) : sidebarPanel === 'agent' ? (
                      <AgentPanel
                        supported={agentTools.supported}
                        enabled={agentAccessEnabled}
                        registered={agentTools.registered}
                        hasErrors={agentTools.errors.length > 0}
                        onEnabledChange={setAgentAccessEnabled}
                      />
                    ) : sidebarPanel === 'layers' ? (
                      <div className="min-h-0 flex-1 overflow-y-auto p-3">
                        {slide.root.length > 0 ? (
                          <>
                            <Menu
                              controller={layerMenu}
                              onAction={handleLayerMenuAction}
                            >
                              <Tree
                                aria-label="Slide layers"
                                aria-describedby={`layer-order-help-${slide.id}`}
                                className="space-y-0.5"
                                items={layerItems}
                                mode="multiple"
                                value={selectedNodeIds}
                                onValueChange={onLayersChange}
                                expanded={expandedGroups}
                                onExpandedChange={setExpandedGroups}
                                expandOnPress={false}
                              >
                                <LayerTreeItems
                                  nodes={slide.root}
                                  lockedIds={lockedLayerIds}
                                  menu={layerMenu}
                                  onContextMenu={selectLayerFromContextMenu}
                                  onReorder={reorderLayers}
                                  renamingId={renamingLayerId}
                                  onStartRename={setRenamingLayerId}
                                  onRename={renameLayer}
                                  onActivate={activateLayer}
                                />
                              </Tree>
                              <MenuContent<LayerMenuPayload> className="kd-pop z-50 min-w-52 overflow-hidden rounded-lg border border-border bg-surface p-1 text-foreground shadow-[0_8px_30px_rgba(40,41,37,0.12)] outline-none">
                                {(state) => {
                                  const nodeId = state.payload?.nodeId
                                  const entry = nodeId
                                    ? findNode(slide.root, nodeId)
                                    : null
                                  const node = entry?.node
                                  const locked = !entry || isEffectivelyLocked(entry)

                                  return (
                                    <>
                                      {node?.type === 'text' ? (
                                        <>
                                          <LayerMenuItem
                                            value="edit"
                                            icon={Edit2}
                                            disabled={locked}
                                          >
                                            Edit text
                                          </LayerMenuItem>
                                          <LayerMenuSeparator />
                                        </>
                                      ) : null}
                                      <LayerMenuItem
                                        value="rename"
                                        icon={Edit2}
                                        disabled={locked}
                                      >
                                        Rename
                                      </LayerMenuItem>
                                      <LayerMenuItem
                                        value="copy"
                                        icon={Copy}
                                        disabled={locked}
                                        shortcut="Mod+C"
                                      >
                                        Copy
                                      </LayerMenuItem>
                                      <LayerMenuItem
                                        value="duplicate"
                                        icon={DocumentCopy}
                                        disabled={locked}
                                        shortcut="Mod+D"
                                      >
                                        Duplicate
                                      </LayerMenuItem>
                                      <LayerMenuSeparator />
                                      {ARRANGE_ACTIONS.map(
                                        ({ position, label, hotkey, Icon }) => (
                                          <LayerMenuItem
                                            key={position}
                                            value={LAYER_ARRANGE_ACTION[position]}
                                            icon={Icon}
                                            shortcut={hotkey}
                                            disabled={locked}
                                          >
                                            {label}
                                          </LayerMenuItem>
                                        ),
                                      )}
                                      {selectedNodeIds.length > 1 ? (
                                        <LayerMenuItem
                                          value="group"
                                          icon={Group}
                                          disabled={lockedLayerIds.some((id) =>
                                            selectedNodeIds.includes(id),
                                          )}
                                          shortcut="Mod+G"
                                        >
                                          Group selection
                                        </LayerMenuItem>
                                      ) : null}
                                      {node?.type === 'group' ? (
                                        <LayerMenuItem
                                          value="ungroup"
                                          icon={Layers}
                                          disabled={locked}
                                          shortcut="Mod+Shift+G"
                                        >
                                          Ungroup
                                        </LayerMenuItem>
                                      ) : null}
                                      <LayerMenuSeparator />
                                      <LayerMenuItem
                                        value="delete"
                                        icon={Trash}
                                        disabled={!canDeleteSelection}
                                        destructive
                                        shortcut="Delete"
                                      >
                                        Delete
                                      </LayerMenuItem>
                                    </>
                                  )
                                }}
                              </MenuContent>
                            </Menu>
                            <p id={`layer-order-help-${slide.id}`} className="sr-only">
                              Drag a layer to change its front-to-back order. With the
                              keyboard, focus a layer, press Space, use the arrow keys,
                              then press Space again to drop it.
                            </p>
                          </>
                        ) : (
                          <p className="p-1 text-xs text-foreground-muted">
                            Add text or a shape to start this slide.
                          </p>
                        )}
                      </div>
                    ) : sidebarPanel === 'animate' ? (
                      <div className={panelStyles.body}>
                        <AnimatePanel
                          slide={slide}
                          selectedNode={selectedNode ?? null}
                          showTimeline={showAnimationTimeline}
                          onShowTimelineChange={setShowAnimationTimeline}
                          onUpdateSlide={(update) =>
                            commitDocument((current) => ({
                              ...current,
                              slides: current.slides.map((item) =>
                                item.id === slide.id ? update(item) : item,
                              ),
                            }))
                          }
                          onSelectNode={(nodeId) => selectNode(nodeId)}
                        />
                      </div>
                    ) : null}
                  </PanelPresence>
                </aside>
              </ResizablePanel>
            </>
          ) : null}
        </Resizable>

        <nav
          aria-label="Editor tools"
          className="relative z-20 flex min-h-0 w-13 shrink-0 flex-col items-center gap-1 border-l border-border bg-surface py-3 max-[760px]:hidden"
        >
          <TooltipProvider delayDuration={300}>
            {/* One highlight slides to the active tab (spatial consistency).
                It carries white copies of the icons, which slide back by the
                same amount, so they always sit exactly on the real icons: an
                icon turns white only where the highlight covers it, and no
                icon changes colour on its own. Under reduced motion, neither
                slides. */}
            <div className="relative flex flex-col gap-1">
              <div
                aria-hidden="true"
                className="segmented-highlight pointer-events-none absolute left-0 top-0 z-20 size-10 overflow-hidden rounded-md bg-accent"
                style={{
                  opacity: activePanelIndex >= 0 ? 1 : 0,
                  transform: `translateY(${Math.max(0, activePanelIndex) * TAB_STEP_PX}px)`,
                }}
              >
                <div
                  className="segmented-highlight flex flex-col gap-1 text-white"
                  style={{
                    transform: `translateY(${-Math.max(0, activePanelIndex) * TAB_STEP_PX}px)`,
                  }}
                >
                  {PANEL_TABS.map(({ panel, Icon }) => (
                    <span
                      key={panel}
                      className="grid size-10 shrink-0 place-items-center"
                    >
                      <Icon size={17} weight="Filled" />
                    </span>
                  ))}
                </div>
              </div>
              {PANEL_TABS.map(({ panel, label, Icon }) => {
                const open = activePanel === panel
                return (
                  <Tooltip key={panel}>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={label}
                        aria-pressed={open}
                        className="relative z-10 size-10"
                        onClick={() => togglePanel(panel)}
                      >
                        <Icon size={17} weight="Outline" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="left">
                      {open ? `Hide ${label}` : label}
                    </TooltipContent>
                  </Tooltip>
                )
              })}
            </div>
          </TooltipProvider>
        </nav>
      </div>
      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        initialPage={commandPaletteInitialPage}
        shapes={paletteShapes}
        onAction={handlePaletteAction}
      />
    </main>
  )
}

type TextEditableNode = TextNode | StickyNoteNode

function isEditableTextNode(node: SceneNode | undefined): node is TextEditableNode {
  return node?.type === 'text' || node?.type === 'sticky'
}

function updateTextNode(
  document: PresentationDocument,
  nodeId: string,
  update: (node: TextEditableNode) => TextEditableNode,
): PresentationDocument {
  return updateNodeDeep(document, nodeId, (node) =>
    isEditableTextNode(node) ? update(node) : node,
  )
}

function withTextState(
  node: TextEditableNode,
  text: string,
  runs: TextNode['runs'],
  paragraphs: TextNode['paragraphs'] = node.paragraphs,
) {
  const { runs: _runs, paragraphs: _paragraphs, ...plainNode } = node
  return {
    ...plainNode,
    text,
    ...(runs?.length ? { runs } : {}),
    ...(paragraphs?.length ? { paragraphs } : {}),
  }
}

function paragraphIndexesInRange(text: string, start: number, end: number) {
  const from = Math.min(start, end)
  const to = Math.max(start, end)
  const indexes: number[] = []
  const breaks = /\r\n|\r|\n/g
  let paragraphStart = 0
  let index = 0

  for (const match of text.matchAll(breaks)) {
    const paragraphEnd = match.index
    if (paragraphStart <= to && from <= paragraphEnd) indexes.push(index)
    paragraphStart = match.index + match[0].length
    index += 1
  }

  if (paragraphStart <= to && from <= text.length) indexes.push(index)
  return indexes
}

function listKindsInRange(
  text: string,
  paragraphs: NonNullable<TextNode['paragraphs']>,
  start: number,
  end: number,
) {
  const styles = paragraphStyles(text, paragraphs)
  return paragraphIndexesInRange(text, start, end).map(
    (index) => styles[index]?.list ?? null,
  )
}

function getListButtonState(
  kinds: (ListKind | null)[],
  kind: ListKind,
): boolean | 'mixed' {
  if (kinds.length === 0) return false
  if (kinds.every((value) => value === kind)) return true
  return kinds.some((value) => value === kind) ? 'mixed' : false
}

function sameParagraphRuns(
  a: NonNullable<TextNode['paragraphs']>,
  b: NonNullable<TextNode['paragraphs']>,
) {
  return (
    a.length === b.length &&
    a.every(
      (run, index) =>
        run.start === b[index]!.start &&
        run.end === b[index]!.end &&
        run.style.list === b[index]!.style.list &&
        (run.style.level ?? 0) === (b[index]!.style.level ?? 0),
    )
  )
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
  return paintOrdered(nodes)
    .reverse()
    .map((node) => ({
      value: node.id,
      label: node.name,
      ...(node.type === 'group' ? { children: createLayerItems(node.children) } : {}),
    }))
}

/**
 * Hides the scene's duplicate text while editing. Sticky notes keep their
 * paper and decoration under the transparent textarea.
 */
function hideNode(nodes: SceneNode[], nodeId: string | null): SceneNode[] {
  if (!nodeId) return nodes
  return nodes.map((node) => {
    if (node.id === nodeId) {
      // Keep the sticky paper and its decoration under the transparent text
      // editor while hiding only the rendered copy of its text.
      if (node.type === 'sticky')
        return { ...node, text: '', runs: [], paragraphs: [], visible: true }
      return { ...node, visible: false }
    }

    return node.type === 'group'
      ? { ...node, children: hideNode(node.children, nodeId) }
      : node
  })
}

type LayerMenuPayload = { nodeId: string }

type LayerTreeItemsProps = {
  nodes: readonly SceneNode[]
  lockedIds: string[]
  menu: ReturnType<typeof createMenuController<LayerMenuPayload>>
  onContextMenu: (nodeId: string) => void
  onReorder: (orderedFrontToBack: string[]) => void
  renamingId: string | null
  onStartRename: (nodeId: string) => void
  /** null cancels. */
  onRename: (nodeId: string, name: string | null) => void
  /** Double-click on the icon: edit text, enter a group, or open the element's design. */
  onActivate: (nodeId: string) => void
}

function LayerTreeItems(props: LayerTreeItemsProps) {
  const {
    nodes,
    lockedIds,
    menu,
    onContextMenu,
    onReorder,
    renamingId,
    onStartRename,
    onRename,
    onActivate,
  } = props
  const orderedNodes = paintOrdered(nodes).reverse()
  const nodesById = new Map(orderedNodes.map((node) => [node.id, node]))
  const labels = Object.fromEntries(orderedNodes.map((node) => [node.id, node.name]))

  return (
    <LayerOrderRoot
      value={orderedNodes.map((node) => node.id)}
      labels={labels}
      lockedIds={lockedIds}
      onValueChange={onReorder}
      className="space-y-0.5"
    >
      {({ order }: { order: string[] }) =>
        order.map((id) => {
          const node = nodesById.get(id)
          if (!node) return null

          const branch = node.type === 'group'
          const Icon = branch
            ? Group
            : node.type === 'text'
              ? TextTool
              : node.type === 'image'
                ? Gallery
                : node.type === 'chart'
                  ? ChartIcon
                  : node.type === 'table'
                    ? Grid2
                    : Shapes3

          return (
            <MenuContextTrigger
              key={node.id}
              controller={menu}
              payload={{ nodeId: node.id }}
              tabIndex={-1}
              className="contents"
              onContextMenu={() => onContextMenu(node.id)}
            >
              <LayerOrderItem
                value={node.id}
                className="cursor-grab active:cursor-grabbing data-dragging:opacity-40"
              >
                <TreeItem
                  value={node.id}
                  className="rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <TreeItemLabel className="flex h-8 cursor-default select-none items-center gap-1.5 rounded px-1.5 text-[10px] text-foreground-muted hover:bg-surface-muted data-selected:bg-[#f1e7e0] data-selected:text-[#864a36]">
                    {branch ? (
                      <TreeItemIndicator className="grid size-4 shrink-0 place-items-center">
                        <ChevronRight
                          size={12}
                          weight="Outline"
                          className="transition-transform data-expanded:rotate-90"
                        />
                      </TreeItemIndicator>
                    ) : (
                      <span className="w-4 shrink-0" />
                    )}
                    <span
                      title={
                        branch
                          ? 'Double-click to open the group'
                          : 'Double-click to edit'
                      }
                      className="grid shrink-0 place-items-center"
                      onDoubleClick={(event) => {
                        event.stopPropagation()
                        onActivate(node.id)
                      }}
                    >
                      <Icon size={13} weight="Outline" />
                    </span>
                    {renamingId === node.id ? (
                      <LayerNameField
                        name={node.name}
                        onDone={(name) => onRename(node.id, name)}
                      />
                    ) : (
                      <span
                        className="truncate"
                        title="Double-click to rename"
                        onDoubleClick={(event) => {
                          event.stopPropagation()
                          onStartRename(node.id)
                        }}
                      >
                        {node.name}
                      </span>
                    )}
                  </TreeItemLabel>
                  {branch && (
                    <TreeGroup className="ml-3 border-l border-border pl-1">
                      <LayerTreeItems {...props} nodes={node.children} />
                    </TreeGroup>
                  )}
                </TreeItem>
              </LayerOrderItem>
            </MenuContextTrigger>
          )
        })
      }
    </LayerOrderRoot>
  )
}

const LAYER_ARRANGE_ACTION: Record<ArrangePosition, string> = {
  front: 'bring-to-front',
  forward: 'bring-forward',
  backward: 'send-backward',
  back: 'send-to-back',
}

function LayerMenuItem({
  value,
  icon: Icon,
  shortcut,
  destructive = false,
  disabled = false,
  children,
}: {
  value: string
  icon: typeof Edit2 | (typeof ARRANGE_ACTIONS)[number]['Icon']
  shortcut?: HotkeyChord
  destructive?: boolean
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <MenuItem
      value={value}
      destructive={destructive}
      disabled={disabled}
      className={cn(
        'flex h-8 cursor-default select-none items-center gap-2 rounded-md px-2 text-[13px] outline-none',
        'data-highlighted:bg-surface-muted data-disabled:pointer-events-none data-disabled:opacity-45',
        destructive &&
          'text-accent-text data-highlighted:bg-[color-mix(in_srgb,var(--accent)_10%,transparent)]',
      )}
    >
      <MenuItemIcon
        className={cn(
          'grid size-4 shrink-0 place-items-center',
          destructive ? 'text-accent-text' : 'text-foreground-muted',
        )}
      >
        <Icon size={15} weight="Outline" />
      </MenuItemIcon>
      {children}
      {shortcut ? <Shortcut hotkey={shortcut} className="ml-auto pl-6" /> : null}
    </MenuItem>
  )
}

function LayerMenuSeparator() {
  return <MenuSeparator className="-mx-1 my-1 h-px bg-border" />
}

/** Inline rename in the layer tree: Enter or leaving saves, Escape cancels. */
function LayerNameField({
  name,
  onDone,
}: {
  name: string
  onDone: (name: string | null) => void
}) {
  const [draft, setDraft] = useState(name)
  const done = useRef(false)
  const finish = (value: string | null) => {
    if (done.current) return
    done.current = true
    onDone(value)
  }
  return (
    <input
      autoFocus
      aria-label="Layer name"
      value={draft}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={() => finish(draft)}
      // Keep typing, Space and arrows away from the tree's own keys.
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === 'Enter') finish(draft)
        if (event.key === 'Escape') finish(null)
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      className="h-6 min-w-0 flex-1 rounded border border-ring bg-background px-1 text-[10px] text-foreground outline-none"
    />
  )
}

export function createWorkspaceDocument() {
  return rendererFixture
}
