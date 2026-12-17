import { readFile, writeFile } from 'node:fs/promises'
import { Resvg } from '@resvg/resvg-js'

const publicDirectory = new URL('../public/', import.meta.url)
const background = await readFile(new URL('og-background.png', publicDirectory))
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <image width="1200" height="630" href="data:image/png;base64,${background.toString('base64')}" preserveAspectRatio="xMidYMid slice" />
  <defs>
    <linearGradient id="paper-wash" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#f6f5f1" stop-opacity=".96" />
      <stop offset=".72" stop-color="#f6f5f1" stop-opacity=".9" />
      <stop offset="1" stop-color="#f6f5f1" stop-opacity="0" />
    </linearGradient>
  </defs>
  <rect width="680" height="630" fill="url(#paper-wash)" />
  <g transform="translate(88 82) scale(1.75)">
    <rect width="32" height="32" rx="7" fill="#282925" />
    <rect x="4.5" y="7.5" width="23" height="17" rx="1.75" fill="#e9dfcd" />
    <path d="M17 7.5h8.75a1.75 1.75 0 0 1 1.75 1.75v13.5a1.75 1.75 0 0 1-1.75 1.75H17z" fill="#d5a17f" />
    <circle cx="22.25" cy="12.75" r="3" fill="#a45139" />
    <rect x="7.5" y="14.5" width="7" height="2" rx="1" fill="#282925" />
    <rect x="7.5" y="18" width="4.5" height="2" rx="1" fill="#945b40" />
  </g>
  <text x="160" y="126" font-family="Poppins" font-size="29" font-weight="600" fill="#282925">Kofa Deck</text>
  <text x="88" y="312" font-family="Poppins" font-size="65" font-weight="600" letter-spacing="-2.3" fill="#282925">Motion-first</text>
  <text x="88" y="390" font-family="Poppins" font-size="65" font-weight="600" letter-spacing="-2.3" fill="#282925">presentations.</text>
  <text x="92" y="453" font-family="Poppins" font-size="22" font-weight="400" fill="#6b6d65">An open-source presentation studio.</text>
  <path d="M92 520h38" stroke="#a45139" stroke-width="3" stroke-linecap="round" />
  <text x="92" y="558" font-family="Poppins" font-size="14" font-weight="600" letter-spacing="2.1" fill="#6b6d65">OFFLINE BY DEFAULT</text>
</svg>`

const renderer = new Resvg(svg, {
  fitTo: { mode: 'original' },
  font: {
    loadSystemFonts: true,
    defaultFontFamily: 'Poppins',
    sansSerifFamily: 'Poppins',
  },
})
const image = renderer.render()
await writeFile(new URL('og-image.png', publicDirectory), image.asPng())
console.log(`Wrote public/og-image.png (${image.width}x${image.height})`)
