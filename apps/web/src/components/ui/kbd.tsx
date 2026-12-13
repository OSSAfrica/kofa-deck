import * as React from 'react'

import { cn } from '@/lib/utils'

/** shadcn/ui Kbd: one key cap. Tokens follow the Kofa theme. */
function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'pointer-events-none inline-flex h-5 w-fit min-w-5 select-none items-center justify-center gap-1 rounded-[4px] border border-[var(--border)] bg-[var(--surface-muted)] px-1 font-sans text-[11px] font-medium text-[var(--foreground-muted)] [&_svg:not([class*=size-])]:size-3',
        // Inside a dark tooltip the caps go light.
        '[[data-slot=tooltip-content]_&]:border-white/15 [[data-slot=tooltip-content]_&]:bg-white/15 [[data-slot=tooltip-content]_&]:text-white',
        className,
      )}
      {...props}
    />
  )
}

/** shadcn/ui KbdGroup: several key caps read as one shortcut. */
function KbdGroup({ className, ...props }: React.ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn('inline-flex items-center gap-1', className)}
      {...props}
    />
  )
}

export { Kbd, KbdGroup }
