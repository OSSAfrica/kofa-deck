import {
  applyAnimationPreset,
  createAutoResponsiveLayout,
  createTableData,
  rendererFixture,
  type AnimationPresetId,
  type AnimationStart,
  type ChartNode,
  type GroupNode,
  type ImageNode,
  type PresentationDocument,
  type SceneNode,
  type Slide,
  type StickyNoteNode,
  type TableNode,
  type TextNode,
} from '@kofa/engine'
import { SANS, shape, slide, text } from './builders.ts'
import type { SampleAsset } from './sample-assets.ts'

/**
 * The Christmas sample: photo cutouts on flat colour, animated stickers and
 * Smart move. Pictures live in `public/samples/christmas` (sources and
 * licences are in its NOTICE.md) and are copied to the device before the deck
 * is saved. Replacing a file means updating its id and size here.
 */
const PICTURES = {
  tree: {
    url: '/samples/christmas/tree.webp',
    assetId: 'adbff047c9209b7c2533016b52ccb6e501784de6fe8051f38f8bd6048c8fb3c7',
    width: 698,
    height: 713,
  },
  baubles: {
    url: '/samples/christmas/baubles.webp',
    assetId: '7d7e5f8843b777de38317e9d3c57a07615cc10d5f4cdd0a7d12af0be6916f24a',
    width: 616,
    height: 537,
  },
  orange: {
    url: '/samples/christmas/orange.webp',
    assetId: 'c2a94a275e23ea3109ed8ea7beed7e553af5465ecf9713fa70e9528db399dc87',
    width: 289,
    height: 282,
  },
  cinnamon: {
    url: '/samples/christmas/cinnamon.webp',
    assetId: 'c1258dbe9a27d0b3b3122f80670b0e4265ea1b3debf2d9f0a206b9ea73e98bfb',
    width: 158,
    height: 497,
  },
  pineCone: {
    url: '/samples/christmas/pine-cone.webp',
    assetId: '4e1e2eb3b52aebd1b6a97dd2e4af1001bbce69ecb4c1f849f57e039b2a1e9431',
    width: 392,
    height: 425,
  },
  gift: {
    url: '/samples/christmas/gift.webp',
    assetId: '8af0923c829e5944c8e66e84b6a0c86c5acf5fcd295d1f0d45eaf09a052dc6fa',
    width: 960,
    height: 587,
  },
  gingerbread: {
    url: '/samples/christmas/gingerbread.webp',
    assetId: '9389a7bad796da7e1d70103bfc4cb2ddf424ab6c2e5c802ddc3019fd33437811',
    width: 476,
    height: 542,
  },
  table: {
    url: '/samples/christmas/table.webp',
    assetId: '90c68814984eab39be3bc935bbd71169d102b35463652d557e4ebc230eb30d18',
    width: 1024,
    height: 683,
  },
  kitchen: {
    url: '/samples/christmas/kitchen.webp',
    assetId: '496c861c593b2bd8665471aa763fcda95b9f09aa69f6958813afcdaed400c015',
    width: 960,
    height: 640,
  },
  snow: {
    url: '/samples/christmas/snow.webp',
    assetId: 'b43c3457626578b8b91b044ab6dacb0eeb5e53755d7413290512909e244de35c',
    width: 960,
    height: 540,
  },
  bell: {
    url: '/samples/christmas/sticker-bell.webp',
    assetId: 'c623b2e2e1eaf29a27a248487a1202c40cade0a0b6017bbd175ea99e55cf0559',
    width: 224,
    height: 224,
  },
  present: {
    url: '/samples/christmas/sticker-gift.webp',
    assetId: '85efd224f5ad0d92a3d6f92fc3e4367e9a2bc8ac60d51d03100dc1d3f3c53a2c',
    width: 224,
    height: 224,
  },
  snowman: {
    url: '/samples/christmas/sticker-snowman.webp',
    assetId: 'd5d39bc730a648e834096e0a006e45e7761b2aba415a0042e055eae1449cf80f',
    width: 224,
    height: 224,
  },
  star: {
    url: '/samples/christmas/sticker-star.webp',
    assetId: '3e0a2351f6bbd996e8e49c54a143a157b52b20bfffd9bf40223f278bbd93eb4b',
    width: 224,
    height: 224,
  },
} satisfies Record<string, SampleAsset>

export const christmasAssets: SampleAsset[] = Object.values(PICTURES)

const PINE = '#0f3d2e'
const BERRY = '#b3123a'
const PINK = '#f7c6cf'
const TANGERINE = '#f28c28'
const WHITE = '#ffffff'
const NIGHT = '#101b3b'
const DISPLAY = "'Bricolage Grotesque Variable', Avenir, 'Segoe UI', sans-serif"

type Box = [x: number, y: number, width: number, height: number]

function picture(
  id: string,
  name: string,
  key: keyof typeof PICTURES,
  alt: string,
  [x, y, width, height]: Box,
  options: Partial<
    Pick<ImageNode, 'fit' | 'crop' | 'appearance' | 'continuityId' | 'locked'>
  > & { rotation?: number; hiddenOnPhone?: boolean } = {},
): ImageNode {
  const { rotation = 0, hiddenOnPhone, ...rest } = options
  const { assetId, width: naturalWidth, height: naturalHeight } = PICTURES[key]
  return {
    id,
    type: 'image',
    name,
    visible: true,
    locked: false,
    assetId,
    fit: 'contain',
    alt,
    natural: { width: naturalWidth, height: naturalHeight },
    ...(hiddenOnPhone ? { layoutItem: { hiddenAt: ['mobile', 'tablet'] } } : {}),
    ...rest,
    transform: { x, y, width, height, rotation, opacity: 1, zIndex: 0 },
  }
}

/** A cutout sized by its width, keeping its proportions. */
function cutout(
  id: string,
  name: string,
  key: keyof typeof PICTURES,
  alt: string,
  x: number,
  y: number,
  width: number,
  options: Parameters<typeof picture>[5] = {},
) {
  const { width: w, height: h } = PICTURES[key]
  return picture(id, name, key, alt, [x, y, width, Math.round((width * h) / w)], {
    appearance: { shadow: { preset: 'regular', strength: 90 } },
    ...options,
  })
}

const snow = (id: string) =>
  picture(id, 'Falling snow', 'snow', '', [0, 0, 960, 540], {
    locked: true,
    hiddenOnPhone: true,
  })

/** A paper shape that sits behind things; small screens don't need it. */
function paper(...args: Parameters<typeof shape>) {
  const node = shape(...args)
  node.layoutItem = { hiddenAt: ['mobile', 'tablet'] }
  return node
}

const headline = (
  id: string,
  value: string,
  [x, y, width, height]: Box,
  size: number,
  fill: string,
): TextNode => {
  const node = text(id, 'Headline', value, x, y, width, height, {
    size,
    weight: 800,
    family: DISPLAY,
    fill,
  })
  node.typography = { ...node.typography, lineHeight: 0.98, letterSpacing: -1 }
  return node
}

const body = (
  id: string,
  value: string,
  [x, y, width, height]: Box,
  fill: string,
  size = 22,
) => text(id, 'Body', value, x, y, width, height, { size, weight: 500, fill })

function letter(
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
    name: 'Letter to Santa',
    visible: true,
    locked: false,
    style,
    text: value,
    fill,
    textColor: NIGHT,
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
    shadow: { preset: 'soft', strength: 70 },
    transform: { x, y, width: 212, height: 166, rotation, opacity: 1, zIndex: 0 },
  }
}

/** A cutout on a paper disc with its label, grouped so they move together. */
function scent(
  id: string,
  label: string,
  x: number,
  disc: string,
  cutouts: ImageNode[],
): GroupNode {
  return {
    id: `scent-${id}`,
    type: 'group',
    name: label,
    visible: true,
    locked: false,
    transform: {
      x,
      y: 222,
      width: 220,
      height: 276,
      rotation: 0,
      opacity: 1,
      zIndex: 0,
    },
    children: [
      shape(`${id}-disc`, `${label} paper`, 'ellipse', 0, 4, 220, 220, disc),
      ...cutouts,
      text(`${id}-label`, `${label} label`, label, 0, 238, 220, 34, {
        size: 25,
        weight: 700,
        family: DISPLAY,
        fill: NIGHT,
        align: 'center',
      }),
    ],
  }
}

type Entrance = [nodeId: string, preset: AnimationPresetId, start: AnimationStart]

function festive(
  id: string,
  title: string,
  background: Slide['background'],
  root: SceneNode[],
  entrances: Entrance[],
  transition: Slide['transition'],
): Slide {
  const animated = entrances.reduce(
    (current, [nodeId, preset, start]) =>
      applyAnimationPreset(current, nodeId, preset, { start }),
    slide(id, title, background, root, [], transition),
  )
  const responsiveLayout = createAutoResponsiveLayout(animated, 960)
  return responsiveLayout ? { ...animated, responsiveLayout } : animated
}

const cookieChart: ChartNode = {
  id: 'cookie-chart',
  type: 'chart',
  name: 'Cookies left on the plate',
  visible: true,
  locked: false,
  chartType: 'column',
  layout: 'grouped',
  reveal: 'staggered',
  title: 'Cookies left on the plate',
  categoryLabel: 'Christmas Eve',
  valueLabel: 'Cookies',
  valueFormat: 'number',
  categories: ['4 pm', '6 pm', '8 pm', '10 pm', 'Midnight'],
  series: [
    { id: 'cookies', name: 'Cookies', color: BERRY, values: [24, 19, 11, 4, 1] },
  ],
  transform: {
    x: 420,
    y: 172,
    width: 490,
    height: 290,
    rotation: 0,
    opacity: 1,
    zIndex: 0,
  },
}

const planTable: TableNode = {
  id: 'plan-table',
  type: 'table',
  name: 'Christmas Eve plan',
  visible: true,
  locked: false,
  ...createTableData(6, 2, {
    textStyle: {
      fontFamily: SANS,
      fontSize: 19,
      fontWeight: 500,
      color: NIGHT,
      textAlign: 'left',
      verticalAlign: 'middle',
    },
    fill: WHITE,
    header: true,
    banded: true,
    bandFill: '#fdeef1',
    borders: { visible: true, color: '#f0c9d1', width: 1 },
  }),
  cells: [
    ['When', 'What'],
    ['Noon', 'Last dash to the shops'],
    ['3 pm', 'Wrap everything, badly'],
    ['6 pm', 'Call home'],
    ['8 pm', 'Eat until we have to sit down'],
    ['Midnight', 'One present. Just one.'],
  ],
  columnWidths: [0.25, 0.75],
  transform: {
    x: 64,
    y: 196,
    width: 540,
    height: 282,
    rotation: 0,
    opacity: 1,
    zIndex: 0,
  },
}

const phone: GroupNode = {
  id: 'plan-phone',
  type: 'group',
  name: 'The call home',
  visible: true,
  locked: false,
  frame: { device: 'iphone-17' },
  transform: {
    x: 680,
    y: 48,
    width: 212,
    height: 444,
    rotation: 5,
    opacity: 1,
    zIndex: 0,
  },
  children: [
    picture(
      'phone-photo',
      'Video call',
      'kitchen',
      'A grandparent and a child baking together in a kitchen decorated for Christmas',
      [6, 6, 200, 432],
      { fit: 'cover', crop: { zoom: 1, x: 0.42, y: 0.5 } },
    ),
    shape('phone-label-back', 'Name tag', 'pill', 46, 44, 120, 30, WHITE),
    text('phone-label', 'Caller', 'Home', 46, 49, 120, 22, {
      size: 15,
      weight: 700,
      fill: NIGHT,
      align: 'center',
    }),
    shape('phone-end', 'End call', 'ellipse', 84, 372, 44, 44, BERRY),
  ],
}

function createChristmasDeck(): PresentationDocument {
  return {
    schemaVersion: rendererFixture.schemaVersion,
    id: 'kofa-christmas',
    title: 'Merry Christmas',
    format: { type: 'fixed', width: 960, height: 540 },
    style: {
      ...structuredClone(rendererFixture.style),
      id: 'kofa-christmas',
      name: 'Christmas',
      category: 'lifestyle',
      colors: {
        background: PINK,
        surface: WHITE,
        text: NIGHT,
        mutedText: '#5b4a55',
        accent: BERRY,
        accentSecondary: PINE,
        border: '#f0c9d1',
        link: BERRY,
        bullet: BERRY,
        chart: [BERRY, PINE, TANGERINE, '#d9a441', NIGHT],
      },
    },
    defaultTransition: { type: 'smart-move', durationMs: 900, easing: 'ease-in-out' },
    slides: [
      festive(
        'christmas-cover',
        'Merry Christmas',
        BERRY,
        [
          snow('cover-snow'),
          headline('cover-title', 'Merry\nChristmas', [56, 134, 500, 200], 96, WHITE),
          body(
            'cover-line',
            'The good bits, cut out and kept.',
            [62, 366, 420, 36],
            PINK,
            25,
          ),
          cutout(
            'cover-tree',
            'Christmas tree',
            'tree',
            'A Christmas tree with red ribbons, baubles and a gold star',
            526,
            44,
            490,
            { continuityId: 'tree' },
          ),
          cutout(
            'cover-baubles',
            'Gold baubles',
            'baubles',
            'Four gold baubles',
            452,
            420,
            128,
            { continuityId: 'baubles', rotation: -8 },
          ),
        ],
        [
          ['cover-tree', 'slide-up', 'on-enter'],
          ['cover-title', 'slide-right', 'with-previous'],
          ['cover-line', 'fade-in', 'after-previous'],
          ['cover-baubles', 'grow', 'with-previous'],
        ],
        { type: 'fade', durationMs: 500 },
      ),
      festive(
        'christmas-tree',
        'Every bauble has a story',
        PINE,
        [
          cutout(
            'tree-tree',
            'Christmas tree',
            'tree',
            'The same tree, much closer',
            -330,
            -150,
            900,
            { continuityId: 'tree' },
          ),
          cutout(
            'tree-baubles',
            'Gold baubles',
            'baubles',
            'Four gold baubles, close up',
            500,
            24,
            330,
            { continuityId: 'baubles', rotation: 4 },
          ),
          headline(
            'tree-title',
            'Every bauble\nhas a story.',
            [500, 326, 430, 104],
            52,
            WHITE,
          ),
          body(
            'tree-line',
            'One was a present. One was made at school. One has been glued twice.',
            [502, 440, 400, 62],
            PINK,
            21,
          ),
        ],
        [],
        { type: 'smart-move', durationMs: 1100, easing: 'ease-in-out' },
      ),
      festive(
        'christmas-smells',
        'You can smell it from the hall',
        PINK,
        [
          headline(
            'smells-title',
            'You can smell it\nfrom the hall.',
            [56, 48, 640, 124],
            60,
            BERRY,
          ),
          scent('orange', 'Orange', 70, WHITE, [
            cutout(
              'orange-slice',
              'Orange slice',
              'orange',
              'A slice of orange',
              18,
              16,
              184,
              {
                rotation: -10,
              },
            ),
          ]),
          scent('cinnamon', 'Cinnamon', 370, TANGERINE, [
            cutout(
              'cinnamon-1',
              'Cinnamon stick',
              'cinnamon',
              'Two cinnamon sticks',
              54,
              0,
              70,
              {
                rotation: -24,
              },
            ),
            cutout('cinnamon-2', 'Second cinnamon stick', 'cinnamon', '', 98, 0, 70, {
              rotation: 32,
            }),
          ]),
          scent('pine', 'Pine', 670, PINE, [
            cutout('pine-cone', 'Pine cone', 'pineCone', 'A pine cone', 18, 4, 186, {
              rotation: 8,
            }),
          ]),
        ],
        [
          ['scent-orange', 'grow', 'on-click'],
          ['scent-cinnamon', 'grow', 'on-click'],
          ['scent-pine', 'grow', 'on-click'],
        ],
        { type: 'push', direction: 'left', durationMs: 600 },
      ),
      festive(
        'christmas-table',
        'Pull up a chair',
        PINE,
        [
          picture(
            'table-photo',
            'Christmas table',
            'table',
            'A table set for Christmas dinner, with a red bauble on a green napkin',
            [0, 0, 960, 540],
            {
              fit: 'cover',
              crop: { zoom: 1.05, x: 0.5, y: 0.55 },
              appearance: { filter: 'dynamic' },
            },
          ),
          paper('table-card', 'Paper card', 'rectangle', 48, 300, 440, 196, BERRY, {
            rotation: -2,
            style: { shadow: { preset: 'regular', strength: 90 } },
          }),
          headline('table-title', 'Pull up\na chair.', [80, 322, 380, 108], 56, WHITE),
          body(
            'table-line',
            'There is always room for one more.',
            [82, 444, 380, 30],
            PINK,
            20,
          ),
        ],
        [
          ['table-card', 'slide-up', 'on-enter'],
          ['table-title', 'slide-up', 'with-previous'],
          ['table-line', 'fade-in', 'after-previous'],
        ],
        { type: 'cover', direction: 'up', durationMs: 640 },
      ),
      festive(
        'christmas-letters',
        'Dear Santa',
        TANGERINE,
        [
          headline('letters-title', 'Dear\nSanta,', [56, 52, 300, 176], 86, NIGHT),
          body(
            'letters-line',
            'A few requests from the family.',
            [60, 238, 260, 60],
            NIGHT,
          ),
          picture(
            'letters-snowman',
            'Snowman sticker',
            'snowman',
            'An animated snowman',
            [82, 322, 170, 170],
          ),
          letter(
            'letter-1',
            'A bike, please. Red. I have been good since Tuesday.',
            392,
            56,
            WHITE,
            'taped',
            -4,
          ),
          letter('letter-2', 'Socks. I mean it this time.', 664, 78, PINK, 'pinned', 3),
          letter(
            'letter-3',
            'Eight hours of sleep, in a row.\n— Mum',
            410,
            292,
            '#cfe5da',
            'peeled',
            3,
          ),
          letter(
            'letter-4',
            'Whatever smells like that in the kitchen.\n— The dog',
            682,
            304,
            '#ffe39a',
            'taped',
            -3,
          ),
        ],
        [
          ['letter-1', 'shrink', 'on-enter'],
          ['letter-2', 'shrink', 'after-previous'],
          ['letter-3', 'shrink', 'after-previous'],
          ['letter-4', 'shrink', 'after-previous'],
        ],
        { type: 'push', direction: 'left', durationMs: 600 },
      ),
      festive(
        'christmas-cookies',
        'The great cookie disappearance',
        PINK,
        [
          headline(
            'cookies-title',
            'The great cookie\ndisappearance',
            [56, 44, 800, 108],
            52,
            BERRY,
          ),
          cutout(
            'cookies-man',
            'Gingerbread man',
            'gingerbread',
            'A hand holding a gingerbread man',
            0,
            178,
            318,
          ),
          cookieChart,
          text(
            'cookies-note',
            'Chart note',
            'Completely made up. Nobody has confessed.',
            420,
            482,
            490,
            26,
            { size: 17, weight: 500, fill: NIGHT, align: 'right' },
          ),
        ],
        [['cookies-man', 'slide-right', 'on-enter']],
        { type: 'push', direction: 'left', durationMs: 600 },
      ),
      festive(
        'christmas-plan',
        'The plan for Christmas Eve',
        BERRY,
        [
          headline(
            'plan-title',
            'The plan for\nChristmas Eve',
            [62, 48, 520, 120],
            58,
            WHITE,
          ),
          planTable,
          phone,
          picture(
            'plan-bell',
            'Bell sticker',
            'bell',
            'A ringing bell',
            [612, 50, 92, 92],
          ),
        ],
        [
          ['plan-phone', 'slide-up', 'on-enter'],
          ['plan-bell', 'grow', 'after-previous'],
        ],
        { type: 'cover', direction: 'left', durationMs: 640 },
      ),
      festive(
        'christmas-close',
        'Now go and be with your people',
        {
          type: 'linear',
          angle: 90,
          stops: [
            { color: NIGHT, offset: 0 },
            { color: '#3a2a63', offset: 62 },
            { color: BERRY, offset: 100 },
          ],
        },
        [
          snow('close-snow'),
          cutout(
            'close-tree',
            'Christmas tree',
            'tree',
            'The Christmas tree',
            596,
            162,
            370,
            {
              continuityId: 'tree',
            },
          ),
          cutout(
            'close-gift',
            'Gold present',
            'gift',
            'A gold present',
            452,
            398,
            220,
            {
              rotation: -4,
            },
          ),
          cutout(
            'close-baubles',
            'Gold baubles',
            'baubles',
            'Four gold baubles',
            852,
            436,
            104,
            { continuityId: 'baubles', rotation: 10 },
          ),
          headline(
            'close-title',
            'Now go and\nbe with your\npeople.',
            [56, 72, 560, 232],
            74,
            WHITE,
          ),
          body(
            'close-line',
            'Merry Christmas from Kofa.',
            [60, 322, 400, 34],
            PINK,
            24,
          ),
          picture(
            'close-star',
            'Star sticker',
            'star',
            'A glowing star',
            [64, 398, 84, 84],
          ),
          picture(
            'close-present',
            'Present sticker',
            'present',
            'A wiggling present',
            [168, 398, 84, 84],
          ),
        ],
        [],
        { type: 'smart-move', durationMs: 1100, easing: 'ease-in-out' },
      ),
    ],
  }
}

export const christmasDeck = createChristmasDeck()
