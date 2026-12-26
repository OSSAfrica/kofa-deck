import { lt, sql } from 'drizzle-orm'
import type { DrizzleD1Database } from 'drizzle-orm/d1'
import { emailCount } from '../../db/auth-schema.ts'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

/**
 * Codes sent, beyond the limits per visitor (ADR 0030). The first stops anyone
 * from flooding someone else's inbox; the second caps what a day can cost.
 */
export const EMAIL_LIMITS = { perAddressPerHour: 5, perSitePerDay: 5000 }

/** Why a code wasn't sent; the sign-in page has a message for each. */
export type CodeRefusal = 'TOO_MANY_CODES' | 'TOO_MANY_CODES_TODAY'

async function hashed(email: string) {
  const bytes = new TextEncoder().encode(email.trim().toLowerCase())
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Counts one more code to this address, or says which limit is reached. */
export async function takeEmailCode(
  db: DrizzleD1Database,
  email: string,
  now = Date.now(),
): Promise<CodeRefusal | undefined> {
  // One statement each, so requests at the same moment can't both take the last.
  const take = async (key: string, period: number, max: number) => {
    const start = now - (now % period)
    const rows = await db
      .insert(emailCount)
      .values({ key: `${key}:${start}`, count: 1, expiresAt: start + period })
      .onConflictDoUpdate({
        target: emailCount.key,
        set: { count: sql`${emailCount.count} + 1` },
        setWhere: lt(emailCount.count, max),
      })
      .returning({ count: emailCount.count })
    return rows.length > 0
  }
  await db.delete(emailCount).where(lt(emailCount.expiresAt, now))
  if (!(await take(await hashed(email), HOUR, EMAIL_LIMITS.perAddressPerHour)))
    return 'TOO_MANY_CODES'
  if (!(await take('site', DAY, EMAIL_LIMITS.perSitePerDay)))
    return 'TOO_MANY_CODES_TODAY'
  return undefined
}
