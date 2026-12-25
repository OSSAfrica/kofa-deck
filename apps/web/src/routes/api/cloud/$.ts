import { createFileRoute } from '@tanstack/react-router'
import { cloudResponse } from '@/lib/cloud/server'

const handle = ({ request }: { request: Request }) => cloudResponse(request)

/** Presentations saved to an account (ADR 0030). */
export const Route = createFileRoute('/api/cloud/$')({
  server: { handlers: { GET: handle, PUT: handle, DELETE: handle } },
})
