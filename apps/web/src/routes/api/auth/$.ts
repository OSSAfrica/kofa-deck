import { createFileRoute } from '@tanstack/react-router'
import { getAuth } from '@/lib/auth/server'

function handle({ request }: { request: Request }) {
  const auth = getAuth()
  return auth
    ? auth.handler(request)
    : Response.json({ message: 'Accounts are not set up here.' }, { status: 503 })
}

export const Route = createFileRoute('/api/auth/$')({
  server: { handlers: { GET: handle, POST: handle } },
})
