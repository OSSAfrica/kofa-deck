import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { UpdatePrompt } from '../components/app/update-prompt'
import { coreFontStylesheets } from '../lib/fonts/core-fonts'
import { ServiceWorkerRegistration } from '../lib/offline/service-worker'
import { AssetProvider } from '../lib/assets/asset-context'
import { LabStoreProvider } from '../state/lab-store'
import appCss from '../styles.css?url'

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
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <AssetProvider>
          <LabStoreProvider>
            <Outlet />
          </LabStoreProvider>
        </AssetProvider>
        <ServiceWorkerRegistration />
        <UpdatePrompt />
        <Scripts />
      </body>
    </html>
  )
}
