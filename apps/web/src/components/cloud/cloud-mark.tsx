import { Cloud, CloudUp, CloudX } from 'reicon-react'
import { cloudMessage, useCloudStore } from '@/lib/cloud/cloud-store'
import { cn } from '@/lib/utils'

/**
 * A cloud for a presentation's place in the account: plain when it is there,
 * with an arrow while it is being sent, with a cross when it couldn't be. Clouds mean the
 * account and nothing else. Shows nothing for decks that only live here.
 */
export function CloudMark({
  deckId,
  saved,
  size = 16,
  className,
}: {
  deckId: string
  saved: boolean
  size?: number
  className?: string
}) {
  const status = useCloudStore((state) => state.status[deckId])
  if (!saved && !status) return null
  const failed = status?.state === 'error'
  const Icon = failed ? CloudX : status ? CloudUp : Cloud
  const label = failed
    ? `Not in your account yet. ${cloudMessage(status.code)}`
    : status
      ? 'Sending to your account'
      : 'In your account'
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn('inline-flex shrink-0', failed && 'text-accent-text', className)}
    >
      <Icon size={size} weight="Outline" aria-hidden />
    </span>
  )
}
