import { defineConfig } from 'cf/config'

export default defineConfig({
  // Set in the ignored `.env.production`; unset, `cf` uses the logged-in account.
  accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
  worker: {
    name: 'kofa-deck',
    entrypoint: '@tanstack/react-start/server-entry',
    compatibilityDate: '2026-12-16',
    observability: {
      enabled: true,
      traces: { enabled: true },
    },
  },
})
