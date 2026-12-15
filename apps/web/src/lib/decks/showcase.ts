import {
  createTableData,
  rendererFixture,
  type AnimationTrack,
  type ChartNode,
  type GroupNode,
  type PresentationDocument,
  type SceneNode,
  type ShapeNode,
  type ShapeStyle,
  type Slide,
  type StickyNoteNode,
  type TextNode,
} from '@kofa/engine'

const INK = '#202b2a'
const MUTED = '#61716d'
const PAPER = '#f5f3ea'
const GREEN = '#256b55'
const LIME = '#d6e77a'
const CORAL = '#ec856c'
const SKY = '#a9d3cf'
const SANS =
  "'Instrument Sans Variable', system-ui, -apple-system, 'Segoe UI', sans-serif"
const SERIF = "'Fraunces Variable', Georgia, serif"

function text(
  id: string,
  name: string,
  value: string,
  x: number,
  y: number,
  width: number,
  height: number,
  options: Partial<Pick<TextNode, 'fill' | 'runs' | 'paragraphs' | 'shrinkToFit'>> & {
    size?: number
    weight?: number
    family?: string
    align?: TextNode['typography']['textAlign']
    rotation?: number
  } = {},
): TextNode {
  const {
    size = 24,
    weight = 400,
    family = SANS,
    align = 'left',
    rotation = 0,
    ...rest
  } = options
  return {
    id,
    type: 'text',
    name,
    visible: true,
    locked: false,
    text: value,
    fill: options.fill ?? INK,
    typography: {
      fontFamily: family,
      fontSize: size,
      fontWeight: weight,
      lineHeight: 1.18,
      letterSpacing: 0,
      textAlign: align,
      wrap: true,
    },
    ...rest,
    transform: { x, y, width, height, rotation, opacity: 1, zIndex: 0 },
  }
}

function shape(
  id: string,
  name: string,
  geometry: ShapeNode['geometry'],
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  options: { rotation?: number; style?: ShapeStyle } = {},
): ShapeNode {
  return {
    id,
    type: 'shape',
    name,
    geometry,
    visible: true,
    locked: false,
    fill,
    ...(options.style ? { style: options.style } : {}),
    transform: {
      x,
      y,
      width,
      height,
      rotation: options.rotation ?? 0,
      opacity: 1,
      zIndex: 0,
    },
  }
}

function line(
  id: string,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color = GREEN,
): ShapeNode {
  return {
    id,
    type: 'shape',
    name,
    geometry: 'line',
    visible: true,
    locked: false,
    fill: 'transparent',
    style: {
      stroke: { color, width: 3, style: 'solid' },
      line: { start: 'none', end: 'arrow' },
    },
    transform: { x, y, width, height, rotation: 0, opacity: 1, zIndex: 0 },
  }
}

function sticky(
  id: string,
  value: string,
  x: number,
  y: number,
  fill: string,
  style: StickyNoteNode['style'],
  rotation: number,
): StickyNoteNode {
  return {
    id,
    type: 'sticky',
    name: `${style ?? 'plain'} note`,
    visible: true,
    locked: false,
    style,
    text: value,
    fill,
    textColor: INK,
    typography: {
      fontFamily: SANS,
      fontSize: 19,
      fontWeight: 500,
      lineHeight: 1.25,
      letterSpacing: 0,
      textAlign: 'left',
      wrap: true,
    },
    verticalAlign: 'top',
    shrinkToFit: true,
    shadow: { preset: 'soft', strength: 0.35 },
    transform: { x, y, width: 188, height: 144, rotation, opacity: 1, zIndex: 0 },
  }
}

function animate(
  id: string,
  targetNodeId: string,
  property: AnimationTrack['property'],
  from: number,
  delayMs = 0,
): AnimationTrack {
  return {
    id,
    targetNodeId,
    property,
    durationMs: 640,
    delayMs,
    easing: 'ease-out',
    trigger: delayMs ? { type: 'after-previous' } : { type: 'on-enter' },
    keyframes: [
      { offset: 0, value: from },
      { offset: 1, value: property === 'opacity' || property === 'scale' ? 1 : 0 },
    ],
  }
}

function slide(
  id: string,
  title: string,
  background: string,
  root: SceneNode[],
  tracks: AnimationTrack[] = [],
  transition: Slide['transition'] = { type: 'fade', durationMs: 520 },
): Slide {
  return { id, title, background, root, timeline: { tracks }, transition }
}

const coverArtwork: GroupNode = {
  id: 'cover-art',
  type: 'group',
  name: 'A connected neighborhood',
  visible: true,
  locked: false,
  transform: {
    x: 585,
    y: 70,
    width: 310,
    height: 390,
    rotation: 0,
    opacity: 1,
    zIndex: 0,
  },
  children: [
    shape('cover-orbit', 'Green orbit', 'ellipse', 7, 0, 280, 280, GREEN),
    shape('cover-sun', 'Lime sun', 'ellipse', 81, 51, 126, 126, LIME),
    shape('cover-home-one-roof', 'Coral roof', 'triangle', 34, 165, 112, 95, CORAL),
    shape('cover-home-one-base', 'Coral home', 'rectangle', 45, 220, 90, 104, CORAL),
    shape('cover-home-two', 'Sky home', 'rounded-rectangle', 166, 208, 116, 143, SKY),
    shape('cover-path', 'Path', 'pill', 37, 335, 238, 22, '#f5f3ea'),
    shape('cover-dot', 'Path marker', 'ellipse', 234, 329, 34, 34, GREEN),
    text('cover-label', 'Illustration label', 'GOOD IDEAS\nTRAVEL', 73, 378, 190, 52, {
      size: 15,
      weight: 700,
      fill: PAPER,
      align: 'center',
    }),
  ],
}

const chart: ChartNode = {
  id: 'pilot-chart',
  type: 'chart',
  name: 'Illustrative pilot index',
  visible: true,
  locked: false,
  chartType: 'column',
  layout: 'grouped',
  showPoints: true,
  reveal: 'staggered',
  title: 'More people complete the trip',
  categoryLabel: 'Small changes tested',
  valueLabel: 'Illustrative index',
  valueFormat: 'number',
  categories: ['Clear signs', 'Safer crossing', 'Bike parking', 'Shade'],
  series: [
    { id: 'before', name: 'Before', color: '#9aa9a3', values: [3, 4, 5, 4] },
    { id: 'after', name: 'After', color: GREEN, values: [5, 8, 7, 8] },
  ],
  transform: {
    x: 95,
    y: 178,
    width: 770,
    height: 278,
    rotation: 0,
    opacity: 1,
    zIndex: 0,
  },
}

function createShowcase(): PresentationDocument {
  const table = {
    ...createTableData(5, 3, {
      textStyle: {
        fontFamily: SANS,
        fontSize: 17,
        fontWeight: 400,
        color: INK,
        textAlign: 'left',
        verticalAlign: 'middle',
      },
      fill: '#fffefa',
      header: true,
      banded: true,
      bandFill: '#edf2e5',
      borders: { visible: true, color: '#d8ddd2', width: 1 },
    }),
    cells: [
      ['Focus', 'First move', 'Signal'],
      ['Wayfinding', 'Add clear route signs', 'Fewer wrong turns'],
      ['Crossings', 'Test a safer crossing', 'More people cross'],
      ['Rest', 'Add shade and seating', 'Longer visits'],
      ['Learning', 'Ask people each week', 'One useful change'],
    ],
    columnWidths: [0.21, 0.47, 0.32],
  }

  const flowGroup: GroupNode = {
    id: 'flow-group',
    type: 'group',
    name: 'Three steps',
    visible: true,
    locked: false,
    transform: {
      x: 98,
      y: 258,
      width: 764,
      height: 142,
      rotation: 0,
      opacity: 1,
      zIndex: 0,
    },
    children: [
      shape('listen-card', 'Listen', 'rounded-rectangle', 0, 0, 205, 126, '#e4eadc'),
      shape('try-card', 'Try', 'rounded-rectangle', 280, 0, 205, 126, '#e8eee4'),
      shape('learn-card', 'Learn', 'rounded-rectangle', 560, 0, 205, 126, '#e4eadc'),
      text('listen-number', 'Step one', '01', 22, 17, 55, 36, {
        size: 19,
        weight: 700,
        fill: GREEN,
      }),
      text('listen-label', 'Listen label', 'Listen', 22, 55, 168, 42, {
        size: 28,
        weight: 600,
      }),
      text('try-number', 'Step two', '02', 302, 17, 55, 36, {
        size: 19,
        weight: 700,
        fill: GREEN,
      }),
      text('try-label', 'Try label', 'Try one change', 302, 55, 178, 48, {
        size: 25,
        weight: 600,
      }),
      text('learn-number', 'Step three', '03', 582, 17, 55, 36, {
        size: 19,
        weight: 700,
        fill: GREEN,
      }),
      text('learn-label', 'Learn label', 'Learn together', 582, 55, 178, 48, {
        size: 25,
        weight: 600,
      }),
      line('listen-to-try', 'Listen to try', 207, 62, 69, 0),
      line('try-to-learn', 'Try to learn', 487, 62, 69, 0),
    ],
  }

  return {
    schemaVersion: rendererFixture.schemaVersion,
    id: 'kofa-showcase',
    title: 'Good ideas, in motion',
    format: { type: 'fixed', width: 960, height: 540 },
    style: structuredClone(rendererFixture.style),
    defaultTransition: {
      type: 'push',
      direction: 'left',
      durationMs: 560,
      easing: 'ease-in-out',
    },
    slides: [
      slide(
        'showcase-cover',
        'A better everyday journey',
        PAPER,
        [
          text(
            'cover-eyebrow',
            'Cover eyebrow',
            'A SMALL-CITY FIELD GUIDE  /  01',
            72,
            67,
            435,
            28,
            {
              size: 15,
              weight: 700,
              fill: GREEN,
            },
          ),
          text(
            'cover-title',
            'Cover title',
            'Good ideas,\nin motion.',
            70,
            126,
            485,
            176,
            {
              size: 68,
              weight: 500,
              family: SERIF,
              fill: INK,
            },
          ),
          text(
            'cover-subtitle',
            'Cover subtitle',
            'A practical way to make everyday journeys feel easier, safer and more human.',
            76,
            326,
            430,
            82,
            {
              size: 23,
              fill: MUTED,
            },
          ),
          text(
            'cover-footer',
            'Cover footer',
            'LISTEN  ·  TRY  ·  LEARN',
            76,
            468,
            420,
            25,
            {
              size: 14,
              weight: 700,
              fill: GREEN,
            },
          ),
          coverArtwork,
        ],
        [
          animate('cover-title-in', 'cover-title', 'opacity', 0),
          animate('cover-art-in', 'cover-art', 'scale', 0.84, 150),
        ],
      ),
      slide(
        'showcase-observation',
        'Start with the small frictions',
        '#f8f7f1',
        [
          text('observe-kicker', 'Section label', '01  /  NOTICE', 72, 54, 300, 24, {
            size: 14,
            weight: 700,
            fill: GREEN,
          }),
          text(
            'observe-title',
            'Observation headline',
            'The hard part is\noften between stops.',
            72,
            92,
            480,
            126,
            { size: 44, weight: 600, family: SERIF },
          ),
          text(
            'observe-copy',
            'Observation note',
            'A missed sign, an awkward crossing, nowhere to pause. Small moments shape the whole trip.',
            76,
            244,
            380,
            112,
            { size: 21, fill: MUTED },
          ),
          text(
            'observe-list',
            'What people need',
            'A route that makes sense\nA crossing that feels safe\nA place to pause',
            76,
            381,
            415,
            102,
            {
              size: 19,
              fill: INK,
              paragraphs: [
                { start: 0, end: 24, style: { list: 'bullet' } },
                { start: 25, end: 51, style: { list: 'bullet' } },
                { start: 52, end: 68, style: { list: 'bullet' } },
              ],
            },
          ),
          sticky(
            'note-plain',
            'I am not sure\nwhere to turn.',
            542,
            83,
            '#f3dc7b',
            'plain',
            -4,
          ),
          sticky(
            'note-pinned',
            'Crossing feels\ntoo fast.',
            735,
            119,
            '#b8d9cb',
            'pinned',
            3,
          ),
          sticky(
            'note-peeled',
            'A little shade\nwould help.',
            555,
            294,
            '#f2a18a',
            'peeled',
            2,
          ),
          sticky(
            'note-taped',
            'Give people a\nreason to stay.',
            747,
            326,
            '#c5c4ed',
            'taped',
            -3,
          ),
        ],
        [animate('observe-headline-in', 'observe-title', 'opacity', 0)],
        { type: 'cover', direction: 'left', durationMs: 560 },
      ),
      slide(
        'showcase-method',
        'Make the next step easy to try',
        '#eef1e8',
        [
          text(
            'method-kicker',
            'Section label',
            '02  /  MAKE A SMALL TEST',
            72,
            55,
            400,
            24,
            { size: 14, weight: 700, fill: GREEN },
          ),
          text(
            'method-title',
            'Method headline',
            'Turn observations\ninto a simple loop.',
            72,
            96,
            590,
            118,
            { size: 43, weight: 600, family: SERIF },
          ),
          text(
            'method-subtitle',
            'Method description',
            'Keep the first experiment small enough to learn from quickly.',
            76,
            221,
            630,
            35,
            { size: 20, fill: MUTED },
          ),
          flowGroup,
          shape('method-highlight', 'Bright idea', 'star', 819, 61, 48, 48, LIME),
          text(
            'method-footnote',
            'Method footer',
            'ONE STREET  ·  ONE WEEK  ·  ONE USEFUL LEARNING',
            100,
            438,
            690,
            26,
            { size: 14, weight: 700, fill: GREEN },
          ),
        ],
        [
          animate('method-title-in', 'method-title', 'opacity', 0),
          animate('method-flow-in', 'flow-group', 'opacity', 0, 130),
        ],
      ),
      slide(
        'showcase-chart',
        'Small improvements add up',
        '#fbfaf6',
        [
          text(
            'chart-kicker',
            'Section label',
            '03  /  LEARN FROM THE PILOT',
            72,
            50,
            400,
            23,
            { size: 14, weight: 700, fill: GREEN },
          ),
          text(
            'chart-title',
            'Chart headline',
            'A few thoughtful changes can move the whole experience.',
            72,
            82,
            810,
            70,
            { size: 36, weight: 600, family: SERIF },
          ),
          chart,
          text(
            'chart-caption',
            'Chart note',
            'Illustrative index for a sample pilot — replace with measured results.',
            96,
            480,
            760,
            22,
            { size: 14, fill: MUTED, align: 'right' },
          ),
        ],
        [animate('chart-title-in', 'chart-title', 'opacity', 0)],
        { type: 'fade', durationMs: 650 },
      ),
      slide(
        'showcase-plan',
        'A 90-day plan to keep learning',
        '#f5f3ea',
        [
          text(
            'plan-kicker',
            'Section label',
            '04  /  PUT IT INTO PRACTICE',
            72,
            51,
            420,
            23,
            { size: 14, weight: 700, fill: GREEN },
          ),
          text(
            'plan-title',
            'Plan headline',
            'Start small. Make progress visible.',
            72,
            84,
            810,
            56,
            { size: 38, weight: 600, family: SERIF },
          ),
          {
            id: 'pilot-table',
            type: 'table',
            name: 'Pilot plan table',
            visible: true,
            locked: false,
            ...table,
            transform: {
              x: 76,
              y: 170,
              width: 808,
              height: 268,
              rotation: 0,
              opacity: 1,
              zIndex: 0,
            },
          },
          text(
            'plan-footer',
            'Plan footer',
            'Keep the questions open. Let what you hear shape what you test next.',
            78,
            466,
            800,
            30,
            { size: 18, fill: MUTED },
          ),
        ],
        [animate('plan-title-in', 'plan-title', 'opacity', 0)],
        { type: 'push', direction: 'up', durationMs: 560 },
      ),
      slide(
        'showcase-close',
        'One useful change is a good beginning',
        GREEN,
        [
          shape('close-circle', 'Closing sun', 'ellipse', 657, 56, 218, 218, LIME),
          shape(
            'close-blob',
            'Closing accent',
            'rounded-rectangle',
            745,
            184,
            112,
            162,
            CORAL,
            { rotation: 10 },
          ),
          text('close-kicker', 'Closing label', 'THE NEXT STEP', 76, 88, 380, 25, {
            size: 15,
            weight: 700,
            fill: LIME,
          }),
          text(
            'close-title',
            'Closing headline',
            'Start close.\nLearn quickly.',
            72,
            139,
            590,
            172,
            { size: 66, weight: 500, family: SERIF, fill: '#fffefa' },
          ),
          text(
            'close-copy',
            'Closing copy',
            'Better journeys are built one thoughtful detail at a time.',
            78,
            347,
            475,
            60,
            { size: 24, fill: '#e3eee6' },
          ),
          text(
            'close-signoff',
            'Sign off',
            'LISTEN  →  TRY  →  LEARN  →  REPEAT',
            78,
            463,
            520,
            25,
            { size: 14, weight: 700, fill: LIME },
          ),
        ],
        [
          animate('close-title-in', 'close-title', 'opacity', 0),
          animate('close-sun-in', 'close-circle', 'scale', 0.7, 110),
        ],
        { type: 'cover', direction: 'left', durationMs: 640 },
      ),
    ],
  }
}

export const showcaseDeck = createShowcase()
