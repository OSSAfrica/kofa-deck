import { useWebMCP } from 'use-webmcp-tool'
import {
  customScreenForWidth,
  responsiveIssuesForWidth,
  responsiveModeForWidth,
  responsiveOrderForSlide,
  walkNodes,
  type PresentationDocument,
  type ResponsiveLayoutOptions,
  type ResponsiveSizing,
  type ResponsiveViewport,
  type ShapeGeometry,
  type SlideTransitionType,
  type TransitionDirection,
} from '@kofa/engine'

const GEOMETRIES: readonly ShapeGeometry[] = [
  'rectangle',
  'rounded-rectangle',
  'ellipse',
  'triangle',
  'diamond',
  'star',
  'pill',
  'tag',
  'right-arrow',
  'chevron',
  'hexagon',
  'parallelogram',
  'trapezoid',
]
const TRANSITIONS: readonly SlideTransitionType[] = [
  'none',
  'fade',
  'push',
  'cover',
  'smart-move',
]
const DIRECTIONS: readonly TransitionDirection[] = ['left', 'right', 'up', 'down']
const MAX_NAME_LENGTH = 100
const MAX_TEXT_LENGTH = 4_000

export type AgentElementInput = {
  slideId: string
  type: 'text' | 'shape' | 'sticky'
  text?: string
  geometry?: ShapeGeometry
  name?: string
  fill?: string
  x?: number
  y?: number
  width?: number
  height?: number
}

export type AgentBoundsInput = {
  slideId: string
  elementId: string
  x: number
  y: number
  width: number
  height: number
}

export type AgentTextInput = {
  slideId: string
  elementId: string
  text: string
}

export type AgentTransitionInput = {
  slideId: string
  type: SlideTransitionType
  direction?: TransitionDirection
  durationMs?: number
}

export type AgentSmallScreenInput = {
  slideId: string
  elementId: string
  sizing?: ResponsiveSizing | 'auto'
  hiddenOn?: ResponsiveViewport[]
}

const SIZINGS = ['auto', 'fill', 'keep'] as const
const VIEWPORTS: readonly ResponsiveViewport[] = ['mobile', 'tablet', 'desktop']
const CHECK_WIDTHS = { mobile: 360, tablet: 768 } as const

export type EditorAgentToolActions = {
  enabled: boolean
  getDocument: () => PresentationDocument
  getActiveSlideId: () => string
  selectSlide: (slideId: string) => void
  addElement: (input: AgentElementInput) => string
  setElementBounds: (input: AgentBoundsInput) => string
  setText: (input: AgentTextInput) => string
  setSlideTransition: (input: AgentTransitionInput) => string
  /** Real text measurement when fonts have loaded; estimates otherwise. */
  getResponsiveOptions: () => ResponsiveLayoutOptions
  autoLayoutSlides: (slideIds: string[], replaceExisting: boolean) => string
  setSmallScreen: (input: AgentSmallScreenInput) => string
}

function requireText(value: unknown, label: string, max: number): string {
  if (typeof value !== 'string' || value.length > max)
    throw new Error(`${label} must be text of ${max} characters or fewer.`)
  return value
}

function requireNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new Error(`${label} must be a finite number.`)
  return value
}

function requireSlide(document: PresentationDocument, slideId: string) {
  const slide = document.slides.find((item) => item.id === slideId)
  if (!slide) throw new Error('That slide is no longer in the open presentation.')
  return slide
}

export function useEditorAgentTools(actions: EditorAgentToolActions) {
  const getSummary = useWebMCP<{ slideLimit?: number }, unknown>({
    name: 'get_presentation_summary',
    description:
      'Read a compact outline of the presentation currently open in Kofa, including slide titles and element names.',
    inputSchema: {
      type: 'object',
      properties: {
        slideLimit: {
          type: 'integer',
          minimum: 1,
          maximum: 30,
          description: 'Maximum number of slides to include in the outline.',
        },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    enabled: actions.enabled,
    execute: ({ slideLimit }) => {
      const document = actions.getDocument()
      const limit =
        typeof slideLimit === 'number' && Number.isInteger(slideLimit)
          ? Math.min(30, Math.max(1, slideLimit))
          : 20
      return {
        title: document.title.slice(0, 150),
        size: document.format,
        activeSlideId: actions.getActiveSlideId(),
        slideCount: document.slides.length,
        slides: document.slides.slice(0, limit).map((slide) => {
          const nodes = [...walkNodes(slide.root)]
          return {
            id: slide.id,
            title: slide.title.slice(0, 150),
            elements: nodes.slice(0, 40).map(({ node }) => ({
              id: node.id,
              type: node.type,
              name: node.name.slice(0, MAX_NAME_LENGTH),
            })),
            elementsTruncated: nodes.length > 40,
          }
        }),
        truncated: document.slides.length > limit,
      }
    },
  })

  const getActiveSlide = useWebMCP<Record<string, never>, unknown>({
    name: 'get_active_slide',
    description:
      'Read the active slide’s text and element properties to understand the current composition before editing it.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    enabled: actions.enabled,
    execute: () => {
      const document = actions.getDocument()
      const slide = requireSlide(document, actions.getActiveSlideId())
      const nodes = [...walkNodes(slide.root)]
      return {
        id: slide.id,
        title: slide.title,
        background: slide.background,
        size: document.format,
        elements: nodes.slice(0, 40).map(({ node }) => ({
          id: node.id,
          type: node.type,
          name: node.name.slice(0, MAX_NAME_LENGTH),
          bounds: {
            x: node.transform.x,
            y: node.transform.y,
            width: node.transform.width,
            height: node.transform.height,
          },
          ...(node.type === 'text' || node.type === 'sticky'
            ? { text: node.text.slice(0, 300) }
            : {}),
        })),
        elementsTruncated: nodes.length > 40,
      }
    },
  })

  const selectSlide = useWebMCP<{ slideId: string }, unknown>({
    name: 'select_slide',
    description: 'Make one slide in the open presentation the active editing slide.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: {
          type: 'string',
          minLength: 1,
          description: 'ID of the slide to select.',
        },
      },
      required: ['slideId'],
      additionalProperties: false,
    },
    enabled: actions.enabled,
    execute: ({ slideId }) => {
      const id = requireText(slideId, 'slideId', 128)
      requireSlide(actions.getDocument(), id)
      actions.selectSlide(id)
      return `Selected slide ${id}.`
    },
  })

  const addElement = useWebMCP<AgentElementInput, unknown>({
    name: 'add_element',
    description:
      'Add a text box, shape, or sticky note to a slide in the open presentation.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string', minLength: 1, description: 'Slide to edit.' },
        type: { type: 'string', enum: ['text', 'shape', 'sticky'] },
        text: {
          type: 'string',
          maxLength: MAX_TEXT_LENGTH,
          description: 'Text content for a text box or sticky note.',
        },
        geometry: {
          type: 'string',
          enum: GEOMETRIES,
          description: 'Shape geometry when adding a shape.',
        },
        name: {
          type: 'string',
          maxLength: MAX_NAME_LENGTH,
          description: 'Element name.',
        },
        fill: {
          type: 'string',
          pattern: '^#[0-9a-fA-F]{6}$',
          description: 'Solid hex fill color.',
        },
        x: { type: 'number', description: 'Left edge in slide coordinates.' },
        y: { type: 'number', description: 'Top edge in slide coordinates.' },
        width: { type: 'number', description: 'Element width in slide coordinates.' },
        height: { type: 'number', description: 'Element height in slide coordinates.' },
      },
      required: ['slideId', 'type'],
      additionalProperties: false,
    },
    annotations: { consequentialHint: true },
    enabled: actions.enabled,
    execute: (input) => {
      const document = actions.getDocument()
      requireSlide(document, requireText(input.slideId, 'slideId', 128))
      if (!['text', 'shape', 'sticky'].includes(input.type))
        throw new Error('Choose text, shape, or sticky as the element type.')
      if (input.geometry !== undefined && !GEOMETRIES.includes(input.geometry))
        throw new Error('That shape geometry is not supported.')
      const text =
        input.text === undefined
          ? undefined
          : requireText(input.text, 'text', MAX_TEXT_LENGTH)
      const name =
        input.name === undefined
          ? undefined
          : requireText(input.name, 'name', MAX_NAME_LENGTH)
      const fill = input.fill
      if (fill !== undefined && !/^#[\da-f]{6}$/i.test(fill))
        throw new Error('fill must be a six-digit hex color.')
      const bounds = {
        ...(input.x === undefined ? {} : { x: requireNumber(input.x, 'x') }),
        ...(input.y === undefined ? {} : { y: requireNumber(input.y, 'y') }),
        ...(input.width === undefined
          ? {}
          : { width: requireNumber(input.width, 'width') }),
        ...(input.height === undefined
          ? {}
          : { height: requireNumber(input.height, 'height') }),
      }
      return actions.addElement({
        ...input,
        ...(text === undefined ? {} : { text }),
        ...(name === undefined ? {} : { name }),
        ...(fill === undefined ? {} : { fill }),
        ...bounds,
      })
    },
  })

  const setBounds = useWebMCP<AgentBoundsInput, unknown>({
    name: 'set_element_bounds',
    description:
      'Move or resize an unlocked element on its parent slide or group coordinate plane.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: {
          type: 'string',
          minLength: 1,
          description: 'Slide containing the element.',
        },
        elementId: {
          type: 'string',
          minLength: 1,
          description: 'Element to move or resize.',
        },
        x: { type: 'number', description: 'Left edge in parent coordinates.' },
        y: { type: 'number', description: 'Top edge in parent coordinates.' },
        width: { type: 'number', exclusiveMinimum: 0, description: 'New width.' },
        height: { type: 'number', exclusiveMinimum: 0, description: 'New height.' },
      },
      required: ['slideId', 'elementId', 'x', 'y', 'width', 'height'],
      additionalProperties: false,
    },
    annotations: { consequentialHint: true },
    enabled: actions.enabled,
    execute: (input) =>
      actions.setElementBounds({
        slideId: requireText(input.slideId, 'slideId', 128),
        elementId: requireText(input.elementId, 'elementId', 128),
        x: requireNumber(input.x, 'x'),
        y: requireNumber(input.y, 'y'),
        width: requireNumber(input.width, 'width'),
        height: requireNumber(input.height, 'height'),
      }),
  })

  const setText = useWebMCP<AgentTextInput, unknown>({
    name: 'set_text_content',
    description:
      'Replace the text in an unlocked text box or sticky note on the open presentation.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: {
          type: 'string',
          minLength: 1,
          description: 'Slide containing the text.',
        },
        elementId: {
          type: 'string',
          minLength: 1,
          description: 'Text element to update.',
        },
        text: {
          type: 'string',
          maxLength: MAX_TEXT_LENGTH,
          description:
            'Complete replacement text; existing inline formatting is cleared.',
        },
      },
      required: ['slideId', 'elementId', 'text'],
      additionalProperties: false,
    },
    annotations: { consequentialHint: true, untrustedContentHint: true },
    enabled: actions.enabled,
    execute: (input) => {
      const slideId = requireText(input.slideId, 'slideId', 128)
      const elementId = requireText(input.elementId, 'elementId', 128)
      const text = requireText(input.text, 'text', MAX_TEXT_LENGTH)
      return actions.setText({ slideId, elementId, text })
    },
  })

  const setTransition = useWebMCP<AgentTransitionInput, unknown>({
    name: 'set_slide_transition',
    description:
      'Set the transition used when entering a slide in the open presentation.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string', minLength: 1, description: 'Slide to configure.' },
        type: { type: 'string', enum: TRANSITIONS, description: 'Transition style.' },
        direction: {
          type: 'string',
          enum: DIRECTIONS,
          description: 'Movement direction for push or cover transitions.',
        },
        durationMs: {
          type: 'integer',
          minimum: 100,
          maximum: 5000,
          description: 'Transition duration in milliseconds.',
        },
      },
      required: ['slideId', 'type'],
      additionalProperties: false,
    },
    annotations: { consequentialHint: true },
    enabled: actions.enabled,
    execute: (input) => {
      if (!TRANSITIONS.includes(input.type))
        throw new Error('That slide transition is not supported.')
      if (input.direction !== undefined && !DIRECTIONS.includes(input.direction))
        throw new Error('Choose left, right, up, or down for the direction.')
      const durationMs = input.durationMs
      if (
        durationMs !== undefined &&
        (!Number.isInteger(durationMs) || durationMs < 100 || durationMs > 5000)
      )
        throw new Error('Transition duration must be between 100 and 5000 ms.')
      return actions.setSlideTransition(input)
    },
  })

  const checkSmallScreens = useWebMCP<
    { slideId?: string; screen?: keyof typeof CHECK_WIDTHS },
    unknown
  >({
    name: 'check_slide_on_small_screens',
    description:
      'Report how a slide reflows on a phone or tablet: whether it has a responsive layout, the order elements appear in, and problems a reader would notice, such as shrunken elements, cramped tables, tiny text or a very long scroll. Desktop always shows the authored slide.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: {
          type: 'string',
          minLength: 1,
          description: 'Slide to check. Defaults to the active slide.',
        },
        screen: {
          type: 'string',
          enum: Object.keys(CHECK_WIDTHS),
          description: 'Screen to check. Defaults to mobile (360px wide).',
        },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    enabled: actions.enabled,
    execute: ({ slideId, screen = 'mobile' }) => {
      const document = actions.getDocument()
      const slide = requireSlide(document, slideId ?? actions.getActiveSlideId())
      const width = CHECK_WIDTHS[screen]
      if (width === undefined) throw new Error('Choose mobile or tablet.')
      const byId = new Map(slide.root.map((node) => [node.id, node]))
      return {
        slideId: slide.id,
        screen,
        width,
        hasResponsiveLayout: !!slide.responsiveLayout,
        reflows: responsiveModeForWidth(slide, width) === 'flow',
        arrangedByHand: !!customScreenForWidth(slide, width),
        order: responsiveOrderForSlide(slide).map((id) => ({
          elementId: id,
          name: byId.get(id)?.name ?? id,
          hidden: byId.get(id)?.layoutItem?.hiddenAt?.includes(screen) ?? false,
        })),
        issues: responsiveIssuesForWidth(slide, width, actions.getResponsiveOptions()),
      }
    },
  })

  const autoLayout = useWebMCP<
    { slideIds?: string[]; replaceExisting?: boolean },
    unknown
  >({
    name: 'auto_layout_slides',
    description:
      'Make slides adapt to phones and tablets by stacking their elements in reading order. Desktop keeps the authored composition. Without slideIds, applies to every slide in the deck. Slides that already have a responsive layout are skipped unless replaceExisting is true. One undoable change.',
    inputSchema: {
      type: 'object',
      properties: {
        slideIds: {
          type: 'array',
          items: { type: 'string', minLength: 1 },
          maxItems: 200,
          description: 'Slides to lay out. Defaults to all slides.',
        },
        replaceExisting: {
          type: 'boolean',
          description:
            'Recreate layouts that already exist, discarding a custom order. Defaults to false.',
        },
      },
      additionalProperties: false,
    },
    annotations: { consequentialHint: true },
    enabled: actions.enabled,
    execute: ({ slideIds, replaceExisting = false }) => {
      const document = actions.getDocument()
      const ids = slideIds ?? document.slides.map((slide) => slide.id)
      for (const id of ids) requireSlide(document, id)
      return actions.autoLayoutSlides(ids, replaceExisting === true)
    },
  })

  const setSmallScreen = useWebMCP<AgentSmallScreenInput, unknown>({
    name: 'set_element_small_screen',
    description:
      'Choose how a top-level element fits phones and tablets. sizing: auto (text, tables and charts fill the width; shapes shrink beside them), fill (full width) or keep (keeps size and proportions). hiddenOn lists the screens where the element is hidden; pass an empty list to show it everywhere. Turns on auto layout for the slide if needed.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: {
          type: 'string',
          minLength: 1,
          description: 'Slide with the element.',
        },
        elementId: {
          type: 'string',
          minLength: 1,
          description: 'A top-level element on that slide.',
        },
        sizing: {
          type: 'string',
          enum: SIZINGS,
          description: 'How the element is sized.',
        },
        hiddenOn: {
          type: 'array',
          items: { type: 'string', enum: VIEWPORTS },
          uniqueItems: true,
          description: 'Screens where the element is hidden.',
        },
      },
      required: ['slideId', 'elementId'],
      additionalProperties: false,
    },
    annotations: { consequentialHint: true },
    enabled: actions.enabled,
    execute: (input) => {
      if (input.sizing !== undefined && !SIZINGS.includes(input.sizing))
        throw new Error('Choose auto, fill or keep for sizing.')
      if (
        input.hiddenOn !== undefined &&
        (!Array.isArray(input.hiddenOn) ||
          !input.hiddenOn.every((viewport) => VIEWPORTS.includes(viewport)) ||
          new Set(input.hiddenOn).size !== input.hiddenOn.length)
      )
        throw new Error('hiddenOn may list mobile, tablet and desktop, each once.')
      if (input.sizing === undefined && input.hiddenOn === undefined)
        throw new Error('Pass sizing, hiddenOn, or both.')
      return actions.setSmallScreen(input)
    },
  })

  const tools = [
    getSummary,
    getActiveSlide,
    selectSlide,
    addElement,
    setBounds,
    setText,
    setTransition,
    checkSmallScreens,
    autoLayout,
    setSmallScreen,
  ]
  return {
    supported: tools.every((tool) => tool.supported),
    registered: actions.enabled && tools.every((tool) => tool.registered),
    errors: tools.map((tool) => tool.error).filter((error) => error !== null),
  }
}
