import { zipSync } from 'fflate'

/**
 * File naming and packaging for exports. Pure, so it can be tested without a
 * browser: rendering happens elsewhere.
 */

/** A title as a safe file name: readable, no path or reserved characters. */
export function safeFileName(title: string, fallback = 'Presentation'): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .slice(0, 80)
    .trim()
    // No trailing dots: "visible." would give "visible..png".
    .replace(/[.\s]+$/, '')
  return cleaned || fallback
}

/** "03 Our plan.png": numbered so they sort in slide order. */
export function slideImageName(
  index: number,
  count: number,
  title: string,
  extension = 'png',
) {
  const digits = Math.max(2, String(count).length)
  const number = String(index + 1).padStart(digits, '0')
  return `${number} ${safeFileName(title, `Slide ${index + 1}`)}.${extension}`
}

/**
 * Packs files into a ZIP. PNGs are already compressed, so they are stored as
 * they are (level 0), which is fast and no larger.
 */
export function zipFiles(
  files: readonly { name: string; bytes: Uint8Array }[],
): Uint8Array {
  const entries: Record<string, Uint8Array> = {}
  for (const file of files) {
    let name = file.name
    for (let copy = 2; name in entries; copy += 1)
      name = file.name.replace(/(\.[^.]+)$/, ` (${copy})$1`)
    entries[name] = file.bytes
  }
  return zipSync(entries, { level: 0 })
}

/** Saves bytes as a file through the browser's download. */
export function downloadFile(bytes: Uint8Array | Blob, name: string, type: string) {
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes as BlobPart], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
