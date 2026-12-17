import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { UpdatePrompt } from '../components/app/update-prompt'
import { coreFontStylesheets } from '../lib/fonts/core-fonts'
import { ServiceWorkerRegistration } from '../lib/offline/service-worker'
import { AssetProvider } from '../lib/assets/asset-context'
import { LabStoreProvider } from '../state/lab-store'
import { ThemeProvider } from '../components/app/theme-provider'
import appCss from '../styles.css?url'

const SITE_URL = 'https://kofadeck.ossafrica.org'
const SITE_TITLE = 'Kofa Deck — Motion-first presentations'
const SITE_DESCRIPTION =
  'An open-source presentation studio for motion-first decks. Create, edit, and present offline, with your work kept on your device.'
const OG_IMAGE = `${SITE_URL}/og-image.png`

/**
 * Chrome's WebMCP origin trial token. It is public and tied to one origin, so
 * each deployment supplies its own at build time. Without it, WebMCP in Chrome
 * needs a browser flag.
 */
const webMcpTrialToken: string | undefined = import.meta.env
  .VITE_WEBMCP_ORIGIN_TRIAL_TOKEN

const themeBootstrap = `try {
  const theme = localStorage.getItem('kofa.theme')
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme
  } else {
    document.documentElement.removeAttribute('data-theme')
  }
} catch {}`

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: SITE_TITLE },
      { name: 'description', content: SITE_DESCRIPTION },
      { property: 'og:site_name', content: 'Kofa Deck' },
      { property: 'og:type', content: 'website' },
      { property: 'og:title', content: SITE_TITLE },
      { property: 'og:description', content: SITE_DESCRIPTION },
      { property: 'og:image', content: OG_IMAGE },
      { property: 'og:image:type', content: 'image/png' },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      {
        property: 'og:image:alt',
        content: 'Kofa Deck, an open-source motion-first presentation studio.',
      },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: SITE_TITLE },
      { name: 'twitter:description', content: SITE_DESCRIPTION },
      { name: 'twitter:image', content: OG_IMAGE },
      {
        name: 'twitter:image:alt',
        content: 'Kofa Deck, an open-source motion-first presentation studio.',
      },
      ...(webMcpTrialToken
        ? [{ httpEquiv: 'origin-trial', content: webMcpTrialToken }]
        : []),
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      ...coreFontStylesheets.map((href) => ({ rel: 'stylesheet', href })),
    ],
  }),
  component: RootDocument,
})

function RootDocument() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
        <HeadContent />
      </head>
      <body>
        <ThemeProvider>
          <AssetProvider>
            <LabStoreProvider>
              <Outlet />
            </LabStoreProvider>
          </AssetProvider>
        </ThemeProvider>
        <ServiceWorkerRegistration />
        <UpdatePrompt />
        <Scripts />
      </body>
    </html>
  )
}
