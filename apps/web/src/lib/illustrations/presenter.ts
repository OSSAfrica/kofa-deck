import type { IllustrationAppearance } from '@kofa/engine'

export const PRESENTER_ARTWORKS: readonly {
  style: IllustrationAppearance['style']
  name: string
  description: string
}[] = [
  {
    style: 'dimensional',
    name: 'Presenter · 3D',
    description: 'Soft shaded forms with gentle depth.',
  },
  {
    style: 'flat',
    name: 'Presenter · flat',
    description: 'Clean shapes and confident color.',
  },
]

export const DEFAULT_PRESENTER_COLORS = {
  clothingColor: '#287a50',
  skinTone: '#c9825f',
} as const

export const SKIN_TONE_SWATCHES = [
  { name: 'Porcelain', value: '#f1cdb8' },
  { name: 'Light', value: '#dfa889' },
  { name: 'Warm', value: '#c9825f' },
  { name: 'Deep', value: '#9b5d43' },
  { name: 'Rich', value: '#68402f' },
] as const

function safeColor(value: string, fallback: string) {
  return /^#[\da-f]{6}$/i.test(value) ? value : fallback
}

function mix(hex: string, withHex: string, amount: number) {
  const parse = (value: string) =>
    [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16))
  const [r, g, b] = parse(hex)
  const [wr, wg, wb] = parse(withHex)
  return `#${[r, g, b]
    .map((channel, index) =>
      Math.round(channel! * (1 - amount) + [wr, wg, wb][index]! * amount)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

function svgDefs(appearance: IllustrationAppearance) {
  const skin = safeColor(appearance.skinTone, DEFAULT_PRESENTER_COLORS.skinTone)
  const clothing = safeColor(
    appearance.clothingColor,
    DEFAULT_PRESENTER_COLORS.clothingColor,
  )
  const skinLight = mix(skin, '#fff1df', 0.38)
  const skinShade = mix(skin, '#46291f', 0.28)
  const clothingLight = mix(clothing, '#ffffff', 0.26)
  const clothingShade = mix(clothing, '#16241d', 0.28)
  const trousers = mix(clothing, '#18211c', 0.36)
  return `
    <linearGradient id="skin" x1="0" y1="0" x2=".9" y2="1">
      <stop offset="0" stop-color="${skinLight}"/><stop offset=".56" stop-color="${skin}"/><stop offset="1" stop-color="${skinShade}"/>
    </linearGradient>
    <linearGradient id="clothing" x1="0" y1="0" x2="1" y2=".35">
      <stop offset="0" stop-color="${clothingLight}"/><stop offset=".44" stop-color="${clothing}"/><stop offset="1" stop-color="${clothingShade}"/>
    </linearGradient>
    <linearGradient id="trousers" x1="0" y1="0" x2="1" y2=".15">
      <stop offset="0" stop-color="${mix(trousers, '#ffffff', 0.12)}"/><stop offset="1" stop-color="${mix(trousers, '#101713', 0.25)}"/>
    </linearGradient>
    <linearGradient id="paper" x1="0" y1="0" x2=".9" y2="1">
      <stop offset="0" stop-color="#fffef9"/><stop offset="1" stop-color="#e9e6dc"/>
    </linearGradient>
    <linearGradient id="board-edge" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d5d1c6"/>
    </linearGradient>
    <filter id="soft-shadow" x="-.2" y="-.2" width="1.4" height="1.5">
      <feGaussianBlur stdDeviation="9"/>
    </filter>
  `
}

function board(dimensional: boolean) {
  return dimensional
    ? `
      <ellipse cx="690" cy="448" rx="203" ry="20" fill="#252921" opacity=".13" filter="url(#soft-shadow)"/>
      <path d="M547 407v92m286-92v92" stroke="#78786e" stroke-width="12" stroke-linecap="round"/>
      <path d="M510 122q0-18 18-18h350q18 0 18 18v278q0 18-18 18H528q-18 0-18-18z" fill="#bbb8ae" opacity=".45" transform="translate(7 10)"/>
      <rect x="510" y="104" width="370" height="314" rx="20" fill="url(#board-edge)"/>
      <rect x="522" y="116" width="346" height="290" rx="13" fill="url(#paper)"/>
      <path d="M549 150h123" stroke="#c6c5bb" stroke-width="7" stroke-linecap="round"/>
      <path d="M549 168h78" stroke="#e1dfd6" stroke-width="5" stroke-linecap="round"/>
      <rect x="557" y="315" width="49" height="66" rx="8" fill="#aec5b6"/>
      <rect x="624" y="278" width="49" height="103" rx="8" fill="#287a50"/>
      <rect x="691" y="239" width="49" height="142" rx="8" fill="#d7886b"/>
      <rect x="758" y="203" width="49" height="178" rx="8" fill="#d7df79"/>
      <path d="M551 382h275" stroke="#b9b7ae" stroke-width="3" stroke-linecap="round"/>
      <path d="M517 500h60m226 0h60" stroke="#78786e" stroke-width="11" stroke-linecap="round"/>
    `
    : `
      <path d="M547 407v92m286-92v92" stroke="#586258" stroke-width="9" stroke-linecap="round"/>
      <path d="M510 122q0-18 18-18h350q18 0 18 18v278q0 18-18 18H528q-18 0-18-18z" fill="#fbfaf7" stroke="#282925" stroke-width="4"/>
      <rect x="528" y="122" width="334" height="270" rx="8" fill="#f0efea"/>
      <path d="M550 151h116m-116 17h76" stroke="#a7aaa1" stroke-width="5" stroke-linecap="round"/>
      <rect x="557" y="315" width="49" height="66" fill="#aec5b6"/>
      <rect x="624" y="278" width="49" height="103" fill="#287a50"/>
      <rect x="691" y="239" width="49" height="142" fill="#d7886b"/>
      <rect x="758" y="203" width="49" height="178" fill="#d7df79"/>
      <path d="M551 382h275" stroke="#777970" stroke-width="3"/>
      <path d="M517 500h60m226 0h60" stroke="#586258" stroke-width="9" stroke-linecap="round"/>
    `
}

function dimensionalPresenter() {
  return `
    <ellipse cx="381" cy="638" rx="130" ry="17" fill="#252921" opacity=".12" filter="url(#soft-shadow)"/>
    <!-- back arm and hand -->
    <path d="M422 331c31-25 53-50 81-75 14-13 33-12 42-2 10 11 4 26-8 39l-53 61c-19 21-43 30-69 22z" fill="url(#skin)"/>
    <path d="M431 325c24-19 45-43 67-61" fill="none" stroke="#fff0df" stroke-width="8" opacity=".24" stroke-linecap="round"/>
    <!-- trousers and shoes -->
    <path d="M324 470h121l-3 128c-1 25-16 39-37 39h-22l-5-112-17 112h-39l-9-142z" fill="url(#trousers)"/>
    <path d="M359 604h42l-2 31c-1 18-17 25-52 25-15 0-22-7-18-17 5-12 21-22 30-39zm67 3h34l20 28c11 15 2 25-16 25h-71c-12 0-18-7-14-16 5-12 26-24 47-37z" fill="#30352f"/>
    <path d="M361 609l-18 36m91-36 24 28" stroke="#85877e" stroke-width="5" opacity=".55"/>
    <!-- hanging arm -->
    <path d="M333 326c-22 8-37 28-42 55l-9 65c-3 18 4 33 17 35 14 1 22-11 25-28l13-64 27-29z" fill="url(#skin)"/>
    <path d="M289 444c-1 14-2 29 5 37 6 8 16 8 22 2 5-7 4-19 1-30z" fill="url(#skin)"/>
    <!-- jacket / clothing region -->
    <path d="M337 278c20-15 83-17 106 2 20 18 28 53 29 96l3 101c-44 20-117 20-166-1l8-111c3-42 0-68 20-87z" fill="url(#clothing)"/>
    <path d="M379 276l22 29-19 31-26-30z" fill="#fff8e9" opacity=".92"/>
    <path d="M379 334v136" stroke="#f6f2e9" stroke-width="3" opacity=".6"/>
    <path d="M350 377h20m-20 18h20" stroke="#f6f2e9" stroke-width="3" opacity=".46" stroke-linecap="round"/>
    <path d="M327 303c-8 26-10 57-11 85" stroke="#ffffff" stroke-width="8" opacity=".16" stroke-linecap="round"/>
    <!-- neck, head and hair -->
    <path d="M360 257h43v42q-18 19-43 0z" fill="url(#skin)"/>
    <path d="M333 194c0-47 22-76 60-76 41 0 64 28 62 76l-6 36c-4 30-25 49-56 49-32 0-53-21-57-49z" fill="url(#skin)"/>
    <path d="M333 202c-13-45 4-96 45-109 37-12 77 6 86 42 7 28-3 55-10 67-8-15-13-32-14-48-21 9-48 12-75 8-8 18-18 31-32 40z" fill="#30322d"/>
    <path d="M348 181c4-19 13-31 26-39m50 33c-2-8-4-14-8-19" fill="none" stroke="#777970" stroke-width="5" opacity=".56" stroke-linecap="round"/>
    <ellipse cx="364" cy="214" rx="4" ry="5" fill="#282925"/>
    <ellipse cx="410" cy="214" rx="4" ry="5" fill="#282925"/>
    <path d="M375 244q12 10 25 0" fill="none" stroke="#754b3d" stroke-width="4" stroke-linecap="round"/>
    <!-- pointing hand in front of the chart -->
    <path d="M509 252c8-10 15-22 21-32 4-7 12-8 17-4 5 4 3 10 0 16l-5 10 22-13c7-4 14-1 15 5 1 5-3 9-8 12l-38 24c-10 7-20 7-29 0z" fill="url(#skin)"/>
    <path d="M527 240l10-18" stroke="#fff0df" stroke-width="4" opacity=".4" stroke-linecap="round"/>
  `
}

function flatPresenter() {
  return `
    <!-- back arm -->
    <path d="M421 331c35-28 57-54 84-77 12-10 28-8 34 3 7 10 2 20-9 32l-52 61c-19 20-42 28-67 21z" fill="var(--skin)"/>
    <path d="M324 470h121l-3 128c-1 25-16 39-37 39h-22l-5-112-17 112h-39l-9-142z" fill="var(--trousers)"/>
    <path d="M359 604h42l-2 31c-1 18-17 25-52 25-15 0-22-7-18-17 5-12 21-22 30-39zm67 3h34l20 28c11 15 2 25-16 25h-71c-12 0-18-7-14-16 5-12 26-24 47-37z" fill="#282925"/>
    <path d="M333 326c-22 8-37 28-42 55l-9 65c-3 18 4 33 17 35 14 1 22-11 25-28l13-64 27-29z" fill="var(--skin)"/>
    <path d="M289 444c-1 14-2 29 5 37 6 8 16 8 22 2 5-7 4-19 1-30z" fill="var(--skin)"/>
    <path d="M337 278c20-15 83-17 106 2 20 18 28 53 29 96l3 101c-44 20-117 20-166-1l8-111c3-42 0-68 20-87z" fill="var(--clothing)"/>
    <path d="M379 276l22 29-19 31-26-30z" fill="#fbfaf7"/>
    <path d="M379 334v136" stroke="#fbfaf7" stroke-width="3" opacity=".8"/>
    <path d="M360 257h43v42q-18 19-43 0z" fill="var(--skin)"/>
    <path d="M333 194c0-47 22-76 60-76 41 0 64 28 62 76l-6 36c-4 30-25 49-56 49-32 0-53-21-57-49z" fill="var(--skin)"/>
    <path d="M333 202c-13-45 4-96 45-109 37-12 77 6 86 42 7 28-3 55-10 67-8-15-13-32-14-48-21 9-48 12-75 8-8 18-18 31-32 40z" fill="#282925"/>
    <ellipse cx="364" cy="214" rx="4" ry="5" fill="#282925"/>
    <ellipse cx="410" cy="214" rx="4" ry="5" fill="#282925"/>
    <path d="M375 244q12 10 25 0" fill="none" stroke="#754b3d" stroke-width="4" stroke-linecap="round"/>
    <path d="M509 252c8-10 15-22 21-32 4-7 12-8 17-4 5 4 3 10 0 16l-5 10 22-13c7-4 14-1 15 5 1 5-3 9-8 12l-38 24c-10 7-20 7-29 0z" fill="var(--skin)"/>
  `
}

/** The same presenter scene in two deliberately different, recolorable styles. */
export function presenterSvg(appearance: IllustrationAppearance) {
  const safeAppearance: IllustrationAppearance = {
    id: 'presenter',
    style: appearance.style === 'flat' ? 'flat' : 'dimensional',
    clothingColor: safeColor(
      appearance.clothingColor,
      DEFAULT_PRESENTER_COLORS.clothingColor,
    ),
    skinTone: safeColor(appearance.skinTone, DEFAULT_PRESENTER_COLORS.skinTone),
  }
  const dimensional = safeAppearance.style === 'dimensional'
  const trousers = mix(safeAppearance.clothingColor, '#18211c', 0.36)
  const artwork = dimensional ? dimensionalPresenter() : flatPresenter()
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="720" viewBox="0 0 960 720">
    <defs>${dimensional ? svgDefs(safeAppearance) : ''}</defs>
    <g style="--skin:${safeAppearance.skinTone};--clothing:${safeAppearance.clothingColor};--trousers:${trousers}">
      ${board(dimensional)}
      ${dimensional ? artwork : artwork.replaceAll('var(--skin)', safeAppearance.skinTone).replaceAll('var(--clothing)', safeAppearance.clothingColor).replaceAll('var(--trousers)', trousers)}
    </g>
  </svg>`
}

export function presenterDataUrl(appearance: IllustrationAppearance) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(presenterSvg(appearance))}`
}

export function defaultPresenterAppearance(
  style: IllustrationAppearance['style'],
): IllustrationAppearance {
  return {
    id: 'presenter',
    style,
    ...DEFAULT_PRESENTER_COLORS,
  }
}
