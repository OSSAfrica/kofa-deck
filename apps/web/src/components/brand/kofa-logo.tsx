import { cn } from '@/lib/utils'

/**
 * The Kofa Deck mark: an ink tile holding a slide in miniature, with the warm
 * panel and terracotta circle. The same drawing as `public/favicon.svg`; keep
 * them in step.
 */
export function KofaLogo({
  size = 28,
  className,
  title,
}: {
  size?: number
  className?: string
  /** Gives the mark an accessible name; leave it out when text beside it says "Kofa Deck". */
  title?: string
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className={cn('shrink-0', className)}
    >
      <rect width="32" height="32" rx="7" fill="#282925" />
      <rect x="4.5" y="7.5" width="23" height="17" rx="1.75" fill="#e9dfcd" />
      <path
        d="M17 7.5h8.75a1.75 1.75 0 0 1 1.75 1.75v13.5a1.75 1.75 0 0 1-1.75 1.75H17z"
        fill="#d5a17f"
      />
      <circle cx="22.25" cy="12.75" r="3" fill="#a45139" />
      <rect x="7.5" y="14.5" width="7" height="2" rx="1" fill="#282925" />
      <rect x="7.5" y="18" width="4.5" height="2" rx="1" fill="#945b40" />
    </svg>
  )
}
