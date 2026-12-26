import { lazy, Suspense } from 'react'
import { isOwnPicture } from '@/lib/auth/picture'
import { cn } from '@/lib/utils'

// Loaded for signed-in people only. Without it (offline, say) a plain disc stays.
const DrawnAvatar = lazy(() =>
  import('./drawn-avatar').catch(() => ({ default: () => <></> })),
)

/**
 * The person's own picture if they chose one, otherwise a drawn character that
 * is always the same for their account. Decorative: name the person beside it.
 */
export function AccountAvatar({
  user,
  size,
  className,
}: {
  user: { id: string; image?: string | null }
  size: number
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn('block shrink-0 overflow-hidden rounded-full bg-accent', className)}
      style={{ width: size, height: size }}
    >
      {isOwnPicture(user.image) ? (
        <img src={user.image} alt="" width={size} height={size} />
      ) : (
        <Suspense>
          <DrawnAvatar seed={user.id} size={size} />
        </Suspense>
      )}
    </span>
  )
}
