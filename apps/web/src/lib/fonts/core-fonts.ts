/**
 * The bundled core font set (ADR 0007 decision 2, ADR 0010). Imported with
 * `?url` like `styles.css`, so Vite emits hashed, same-origin stylesheets and
 * font files under `/assets/`; nothing is requested from a third party. Each
 * stylesheet declares `unicode-range` subsets, so a browser only downloads
 * the scripts a deck uses. Upright Latin files are pre-cached by the service
 * worker; italics and other scripts are cached on first use.
 */
import bricolage from '@fontsource-variable/bricolage-grotesque/index.css?url'
import fraunces from '@fontsource-variable/fraunces/index.css?url'
import frauncesItalic from '@fontsource-variable/fraunces/wght-italic.css?url'
import instrument from '@fontsource-variable/instrument-sans/index.css?url'
import instrumentItalic from '@fontsource-variable/instrument-sans/wght-italic.css?url'
import jakarta from '@fontsource-variable/plus-jakarta-sans/index.css?url'
import jakartaItalic from '@fontsource-variable/plus-jakarta-sans/wght-italic.css?url'
import sourceSerif from '@fontsource-variable/source-serif-4/index.css?url'
import sourceSerifItalic from '@fontsource-variable/source-serif-4/wght-italic.css?url'
import plexMono400 from '@fontsource/ibm-plex-mono/400.css?url'
import plexMono400Italic from '@fontsource/ibm-plex-mono/400-italic.css?url'
import plexMono700 from '@fontsource/ibm-plex-mono/700.css?url'
import plexMono700Italic from '@fontsource/ibm-plex-mono/700-italic.css?url'

export const coreFontStylesheets: readonly string[] = [
  fraunces,
  frauncesItalic,
  sourceSerif,
  sourceSerifItalic,
  instrument,
  instrumentItalic,
  bricolage,
  jakarta,
  jakartaItalic,
  plexMono400,
  plexMono400Italic,
  plexMono700,
  plexMono700Italic,
]
