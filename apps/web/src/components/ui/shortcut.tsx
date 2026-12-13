import {
  detectPlatform,
  useFormatForAria,
  useFormatForDisplay,
  type HotkeyChord,
} from '@tanstack/react-hotkeys'
import type { ReactNode } from 'react'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { hotkeyParts } from '@/lib/hotkey-parts'

const MAC_MODIFIERS: Record<string, string> = {
  Mod: '⌘',
  Meta: '⌘',
  Shift: '⇧',
  Alt: '⌥',
  Control: '⌃',
}
const OTHER_MODIFIERS: Record<string, string> = {
  Mod: 'Ctrl',
  Meta: 'Win',
  Shift: 'Shift',
  Alt: 'Alt',
  Control: 'Ctrl',
}

/**
 * A shortcut as key caps (shadcn Kbd), in the platform's own notation:
 * ⌘ ⇧ G on a Mac, Ctrl Shift G elsewhere. Pass the hotkey the shortcut is
 * registered with, so the hint can never drift from the real binding.
 */
export function Shortcut({
  hotkey,
  className,
}: {
  hotkey: HotkeyChord
  className?: string
}) {
  const formatForDisplay = useFormatForDisplay()
  const formatForAria = useFormatForAria()
  const modifiers = detectPlatform() === 'mac' ? MAC_MODIFIERS : OTHER_MODIFIERS
  return (
    <KbdGroup className={className} aria-label={formatForAria(hotkey)}>
      {hotkeyParts(hotkey).map((key, index) => (
        <Kbd key={`${key}-${index}`} aria-hidden>
          {modifiers[key] ?? formatForDisplay(key as HotkeyChord)}
        </Kbd>
      ))}
    </KbdGroup>
  )
}

/**
 * A tooltip naming a control and its shortcut, as key caps. Disabled
 * buttons don't receive pointer events, so the trigger is a wrapper.
 */
export function ShortcutTip({
  label,
  hotkey,
  children,
}: {
  label: string
  hotkey: HotkeyChord
  children: ReactNode
}) {
  return (
    <TooltipProvider delayDuration={400}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex">{children}</span>
        </TooltipTrigger>
        <TooltipContent className="flex items-center gap-2">
          {label}
          <Shortcut hotkey={hotkey} />
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
