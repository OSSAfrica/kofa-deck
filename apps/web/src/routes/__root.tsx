import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { UpdatePrompt } from '../components/app/update-prompt'
import { coreFontStylesheets } from '../lib/fonts/core-fonts'
import { ServiceWorkerRegistration } from '../lib/offline/service-worker'
import { AssetProvider } from '../lib/assets/asset-context'
import { LabStoreProvider } from '../state/lab-store'
import { ThemeProvider } from '../components/app/theme-provider'
import appCss from '../styles.css?url'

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
      { title: 'Kofa Deck · Creative Engine Lab' },
      {
        name: 'description',
        content: 'Experiments for the open source Kofa Deck presentation engine.',
      },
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
