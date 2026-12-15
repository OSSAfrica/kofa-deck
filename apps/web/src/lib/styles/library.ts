import { isPresentationStyle, type PresentationStyle } from '@kofa/engine'

const STORAGE_KEY = 'kofa:styles:library:v1'

export function readStyleLibrary(): PresentationStyle[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter(isPresentationStyle) : []
  } catch {
    return []
  }
}

export function writeStyleLibrary(styles: readonly PresentationStyle[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(styles))
  } catch {
    // Keep saved styles available for this session if browser storage is full.
  }
}
