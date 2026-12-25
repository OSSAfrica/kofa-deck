import { waitUntil } from 'cloudflare:workers'
import { drizzle } from 'drizzle-orm/d1'
import { env, getAuth } from '../auth/server.ts'
import { handleCloudRequest, siteBytesFrom } from './api.ts'

/** Server only: `/api/cloud/*` for the signed-in person. */
export async function cloudResponse(request: Request): Promise<Response> {
  const refuse = (status: number, code: string) =>
    Response.json({ code }, { status, headers: { 'Cache-Control': 'no-store' } })
  const auth = getAuth()
  if (!auth || !env.DB || !env.FILES || !env.BETTER_AUTH_URL)
    return refuse(503, 'not-set-up')
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) return refuse(401, 'signed-out')
  return handleCloudRequest(request, {
    db: drizzle(env.DB),
    bucket: env.FILES,
    userId: session.user.id,
    origin: new URL(env.BETTER_AUTH_URL).origin,
    siteBytes: siteBytesFrom(env.STORAGE_LIMIT_GB),
    runInBackground: waitUntil,
  })
}
