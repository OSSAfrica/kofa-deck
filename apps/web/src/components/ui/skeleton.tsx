import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import './skeleton.css'

/**
 * A placeholder shaped like the content it stands in for (shadcn's Skeleton
 * API). It is decorative: wrap a group of them in `SkeletonRegion`, which
 * tells assistive technology what is loading.
 */
export function Skeleton({
  className,
  tone,
  ...props
}: ComponentProps<'div'> & { tone?: 'dark' }) {
  return (
    <div
      data-slot="skeleton"
      data-tone={tone}
      aria-hidden="true"
      className={cn('kd-skeleton rounded-md', className)}
      {...props}
    />
  )
}

/** A loading region: one status message for screen readers, skeletons inside. */
export function SkeletonRegion({
  label,
  className,
  children,
  ...props
}: ComponentProps<'div'> & { label: string }) {
  return (
    <div role="status" aria-busy="true" className={className} {...props}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}
