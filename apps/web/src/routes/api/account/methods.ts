import { createFileRoute } from '@tanstack/react-router'
import type { AccountFeatures } from '@/lib/auth/options'
import { availableSignInMethods, env } from '@/lib/auth/server'

/** Which sign-in methods this deployment offers; the app hides accounts without any. */
export const Route = createFileRoute('/api/account/methods')({
  server: {
    handlers: {
      GET: () =>
        Response.json(
          {
            ...availableSignInMethods(),
            cloud: Boolean(env.FILES),
          } satisfies AccountFeatures,
          { headers: { 'Cache-Control': 'no-store' } },
        ),
    },
  },
})
