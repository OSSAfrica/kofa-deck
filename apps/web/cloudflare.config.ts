import { defineConfig } from 'cf/config'

export default defineConfig({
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
