import { unzipSync, zipSync } from 'fflate'
import type { AssetStore } from '@kofa/persistence'
import { ingestImage, ImageIngestError } from './ingest'

const PACKS_KEY = 'kofa/assets/sticker-packs'
const MAX_PACK_FILE_BYTES = 25 * 1024 * 1024
const MAX_PACK_CONTENT_BYTES = 60 * 1024 * 1024
const MAX_PACK_STICKERS = 80
const ASSET_POLISH_INSTALLED_KEY = 'kofa/assets/assetpolish-happy-motion-installed'
const ASSET_POLISH_PACK_ID = 'assetpolish-happy-motion'
const ASSET_POLISH_STICKERS = [
  ['dancing-flower', 'Dancing flower'],
  ['party-pop', 'Party pop'],
  ['cozy-coffee', 'Cozy coffee'],
  ['tiny-rainbow', 'Tiny rainbow'],
  ['love-note', 'Love note'],
  ['sleepy-moon', 'Sleepy moon'],
  ['happy-plant', 'Happy plant'],
  ['floating-heart', 'Floating heart'],
  ['little-cloud', 'Little cloud'],
  ['you-got-this', 'You got this'],
] as const

export type StickerPack = {
  id: string
  name: string
  creator?: string
  source?: string
  license: string
  licenseUrl?: string
  assetIds: string[]
  createdAt: string
}

type StickerPackManifest = {
  formatVersion: 1
  name: string
  creator?: string
  source?: string
  license: string
  licenseUrl?: string
  stickers: Array<{ file: string; name: string; alt?: string }>
}

const IMAGE_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.apng': 'image/apng',
}

export function readStickerPacks(): StickerPack[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(PACKS_KEY) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isStickerPack)
  } catch {
    return []
  }
}

export function saveStickerPack(pack: StickerPack) {
  const packs = readStickerPacks().filter((item) => item.id !== pack.id)
  packs.unshift(pack)
  localStorage.setItem(PACKS_KEY, JSON.stringify(packs))
}

/** Installs the bundled CC0 pack in a user's library once, on first opening Stickers. */
export async function ensureAssetPolishStickerPack(store: AssetStore) {
  if (localStorage.getItem(ASSET_POLISH_INSTALLED_KEY) === 'true') return []

  const assetIds: string[] = []
  for (const [slug, name] of ASSET_POLISH_STICKERS) {
    const response = await fetch(`/stickers/assetpolish-happy-motion/${slug}.svg`)
    if (!response.ok) throw new Error(`Could not load ${name} from the sticker pack.`)
    const bytes = new Uint8Array(await response.arrayBuffer())
    const svg = new TextDecoder().decode(bytes)
    const { width, height } = validateStickerSvg(svg)
    const asset = await store.put(bytes, {
      mime: 'image/svg+xml',
      width,
      height,
      name: `${name} · Happy Motion Stickers`,
    })
    assetIds.push(asset.assetId)
  }

  saveStickerPack({
    id: ASSET_POLISH_PACK_ID,
    name: 'Happy Motion Stickers',
    creator: 'AssetPolish',
    source: 'https://www.assetpolish.com/assets/happy-motion-stickers/',
    license: 'CC0-1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    assetIds,
    createdAt: new Date().toISOString(),
  })
  localStorage.setItem(ASSET_POLISH_INSTALLED_KEY, 'true')
  return assetIds
}

export async function importStickerPack(file: File, store: AssetStore) {
  if (!file.name.toLowerCase().endsWith('.zip') || file.size > MAX_PACK_FILE_BYTES)
    throw new Error('Choose a ZIP file smaller than 25 MB.')

  let files: Record<string, Uint8Array>
  try {
    const archive = new Uint8Array(await file.arrayBuffer())
    checkZipBudget(archive)
    files = unzipSync(archive)
  } catch {
    throw new Error('This ZIP file could not be opened.')
  }
  const contentBytes = Object.values(files).reduce(
    (sum, bytes) => sum + bytes.length,
    0,
  )
  if (contentBytes > MAX_PACK_CONTENT_BYTES)
    throw new Error('This pack expands beyond the 60 MB limit.')

  let manifest: StickerPackManifest
  try {
    manifest = JSON.parse(
      new TextDecoder().decode(files['manifest.json']),
    ) as StickerPackManifest
  } catch {
    throw new Error('Add a valid manifest.json to the root of the ZIP.')
  }
  validateManifest(manifest)

  const assetIds: string[] = []
  for (const sticker of manifest.stickers) {
    const path = normalizePackPath(sticker.file)
    const bytes = files[path]
    if (!bytes) throw new Error(`The pack is missing ${path}.`)
    const extension = path.slice(path.lastIndexOf('.')).toLowerCase()
    let assetId: string
    if (extension === '.svg') {
      const svg = new TextDecoder().decode(bytes)
      const { width, height } = validateStickerSvg(svg)
      assetId = (
        await store.put(bytes, {
          mime: 'image/svg+xml',
          width,
          height,
          name: `${sticker.name} · ${manifest.name}`,
        })
      ).assetId
    } else {
      const mime = IMAGE_TYPES[extension]
      if (!mime) throw new Error(`${path} uses an unsupported image format.`)
      try {
        assetId = (
          await ingestImage(new Blob([bytes as BlobPart], { type: mime }), store, {
            preserveAnimation: true,
            name: `${sticker.name} · ${manifest.name}`,
          })
        ).assetId
      } catch (error) {
        if (error instanceof ImageIngestError)
          throw new Error(`${path} is not a supported image.`)
        throw error
      }
    }
    assetIds.push(assetId)
  }

  const pack: StickerPack = {
    id: crypto.randomUUID(),
    name: manifest.name.trim(),
    ...(manifest.creator?.trim() ? { creator: manifest.creator.trim() } : {}),
    ...(manifest.source?.trim() ? { source: manifest.source.trim() } : {}),
    license: manifest.license.trim(),
    ...(manifest.licenseUrl?.trim() ? { licenseUrl: manifest.licenseUrl.trim() } : {}),
    assetIds,
    createdAt: new Date().toISOString(),
  }
  return pack
}

export function removeStickerFromPacks(assetId: string) {
  const packs = readStickerPacks()
    .map((pack) => ({
      ...pack,
      assetIds: pack.assetIds.filter((id) => id !== assetId),
    }))
    .filter((pack) => pack.assetIds.length > 0)
  localStorage.setItem(PACKS_KEY, JSON.stringify(packs))
}

export function createStickerPackTemplate() {
  const readme = `# Create a Kofa sticker pack\n\n1. Keep this file and manifest.json at the ZIP root.\n2. Put your own PNG, JPEG, WebP, GIF, APNG, or SVG files in stickers/.\n3. Update the name, license, and sticker file entries in manifest.json.\n4. Zip the files (not their parent folder), then import the ZIP from Media → Stickers.\n\nOnly include artwork you created or have permission to redistribute. Animated SVG files may use embedded CSS animation; external images, scripts, and links are blocked.\n`
  const manifest = {
    formatVersion: 1,
    name: 'My sticker pack',
    creator: 'Your name',
    license: 'CC0-1.0',
    stickers: [
      { file: 'stickers/my-sticker.webp', name: 'My sticker', alt: 'Describe it' },
    ],
  }
  return new Blob(
    [
      zipSync({
        'README.md': new TextEncoder().encode(readme),
        'manifest.json': new TextEncoder().encode(
          `${JSON.stringify(manifest, null, 2)}\n`,
        ),
        'stickers/ADD_YOUR_STICKERS_HERE.txt': new TextEncoder().encode(
          'Replace this file with your own image files. Update manifest.json to match.\n',
        ),
      }),
    ],
    { type: 'application/zip' },
  )
}

function normalizePackPath(path: string) {
  const normalized = path.replaceAll('\\', '/')
  if (
    !normalized ||
    normalized.startsWith('/') ||
    normalized.split('/').some((part) => part === '..' || part === '.')
  )
    throw new Error('Sticker file paths must stay inside the pack folder.')
  return normalized
}

function checkZipBudget(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const minEnd = Math.max(0, bytes.length - 65_557)
  let end = -1
  for (let offset = bytes.length - 22; offset >= minEnd; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      end = offset
      break
    }
  }
  if (end < 0) throw new Error('This ZIP file is missing its directory index.')
  const entryCount = view.getUint16(end + 10, true)
  const directorySize = view.getUint32(end + 12, true)
  let offset = view.getUint32(end + 16, true)
  if (entryCount > 120 || offset + directorySize > bytes.length)
    throw new Error('This pack has too many files or a damaged ZIP index.')
  let expandedBytes = 0
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50)
      throw new Error('This ZIP file has a damaged directory index.')
    const uncompressed = view.getUint32(offset + 24, true)
    if (uncompressed === 0xffffffff)
      throw new Error('ZIP64 sticker packs are not supported yet.')
    expandedBytes += uncompressed
    if (expandedBytes > MAX_PACK_CONTENT_BYTES)
      throw new Error('This pack expands beyond the 60 MB limit.')
    offset +=
      46 +
      view.getUint16(offset + 28, true) +
      view.getUint16(offset + 30, true) +
      view.getUint16(offset + 32, true)
  }
}

function validateManifest(value: StickerPackManifest) {
  if (
    value?.formatVersion !== 1 ||
    typeof value.name !== 'string' ||
    !value.name.trim() ||
    value.name.length > 80 ||
    typeof value.license !== 'string' ||
    !value.license.trim() ||
    !Array.isArray(value.stickers) ||
    value.stickers.length < 1 ||
    value.stickers.length > MAX_PACK_STICKERS
  )
    throw new Error('The manifest needs a name, license, and 1–80 sticker entries.')
  if (
    (value.source && !isHttpUrl(value.source)) ||
    (value.licenseUrl && !isHttpUrl(value.licenseUrl))
  )
    throw new Error('Source and license links must use HTTPS or HTTP.')

  const paths = new Set<string>()
  if (
    (value.creator !== undefined &&
      (typeof value.creator !== 'string' || value.creator.length > 100)) ||
    (value.source !== undefined && typeof value.source !== 'string') ||
    (value.licenseUrl !== undefined && typeof value.licenseUrl !== 'string')
  )
    throw new Error('Creator, source, and license link fields must be valid text.')
  for (const sticker of value.stickers) {
    if (
      !sticker ||
      typeof sticker.file !== 'string' ||
      typeof sticker.name !== 'string' ||
      !sticker.name.trim() ||
      sticker.name.length > 100 ||
      (sticker.alt !== undefined &&
        (typeof sticker.alt !== 'string' || sticker.alt.length > 240))
    )
      throw new Error('Each sticker needs a file path and a short name.')
    const path = normalizePackPath(sticker.file)
    if (paths.has(path)) throw new Error(`The manifest lists ${path} more than once.`)
    paths.add(path)
  }
}

function isHttpUrl(value: string) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

function validateStickerSvg(svg: string) {
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const root = document.documentElement
  if (root.localName !== 'svg' || document.querySelector('parsererror'))
    throw new Error('A sticker SVG is not valid XML.')
  const allowed = new Set([
    'svg',
    'g',
    'path',
    'rect',
    'circle',
    'ellipse',
    'line',
    'polyline',
    'polygon',
    'defs',
    'linearGradient',
    'radialGradient',
    'stop',
    'clipPath',
    'mask',
    'pattern',
    'filter',
    'feGaussianBlur',
    'feColorMatrix',
    'feBlend',
    'feOffset',
    'feFlood',
    'feComposite',
    'feMerge',
    'feMergeNode',
    'feDropShadow',
    'style',
    'metadata',
    'title',
    'desc',
    'text',
    'tspan',
    'use',
  ])
  if (/<!DOCTYPE|<!ENTITY/i.test(svg))
    throw new Error('Sticker SVGs cannot declare external entities or doctypes.')
  for (const element of [root, ...Array.from(root.querySelectorAll('*'))]) {
    if (!allowed.has(element.localName))
      throw new Error(`Sticker SVGs cannot contain <${element.localName}> elements.`)
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase()
      const content = attribute.value.trim()
      if (name.startsWith('on') || name === 'src')
        throw new Error('Sticker SVGs cannot contain scripts or event handlers.')
      if ((name === 'href' || name.endsWith(':href')) && !content.startsWith('#'))
        throw new Error(
          'Sticker SVG links must point to elements inside the same file.',
        )
      if (/(?:url\s*\(\s*(?!#)|@import|javascript:)/i.test(content))
        throw new Error('Sticker SVGs cannot load external files or styles.')
    }
    if (
      element.localName === 'style' &&
      /(?:url\s*\(\s*(?!#)|@import|javascript:)/i.test(element.textContent ?? '')
    )
      throw new Error('Sticker SVG styles cannot load external files.')
  }
  const viewBox = root
    .getAttribute('viewBox')
    ?.trim()
    .split(/[\s,]+/)
    .map(Number)
  const width = numericDimension(root.getAttribute('width')) ?? viewBox?.[2] ?? 512
  const height = numericDimension(root.getAttribute('height')) ?? viewBox?.[3] ?? 512
  if (!(width > 0 && height > 0 && width <= 10000 && height <= 10000))
    throw new Error('Sticker SVG dimensions must be between 1 and 10,000 pixels.')
  return { width: Math.ceil(width), height: Math.ceil(height) }
}

function numericDimension(value: string | null) {
  const match = value?.match(/^([\d.]+)(?:px)?$/)
  const number = match ? Number(match[1]) : NaN
  return Number.isFinite(number) ? number : undefined
}

function isStickerPack(value: unknown): value is StickerPack {
  if (!value || typeof value !== 'object') return false
  const pack = value as Partial<StickerPack>
  return (
    typeof pack.id === 'string' &&
    typeof pack.name === 'string' &&
    typeof pack.license === 'string' &&
    Array.isArray(pack.assetIds) &&
    typeof pack.createdAt === 'string'
  )
}
