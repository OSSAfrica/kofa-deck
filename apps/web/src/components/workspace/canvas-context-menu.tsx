import {
  Add,
  ClipboardText,
  Copy,
  DocumentCopy,
  Edit2,
  Group,
  Layers,
  Shapes3,
  TextTool,
  Trash,
} from 'reicon-react'
import { MenuContent, MenuItem, MenuItemIcon, MenuSeparator } from '@ui-sdk/react/menu'
import type { HotkeyChord } from '@tanstack/react-hotkeys'
import { Shortcut } from '@/components/ui/shortcut'
import { cn } from '@/lib/utils'
import { ARRANGE_ACTIONS, type ArrangePosition } from './panels/shape-panel'

const MENU_ACTION: Record<ArrangePosition, CanvasMenuAction> = {
  front: 'bring-to-front',
  forward: 'bring-forward',
  backward: 'send-backward',
  back: 'send-to-back',
}

export type CanvasMenuAction =
  | 'edit-text'
  | 'copy'
  | 'paste'
  | 'duplicate'
  | 'group'
  | 'ungroup'
  | 'bring-to-front'
  | 'bring-forward'
  | 'send-backward'
  | 'send-to-back'
  | 'delete'
  | 'add-text'
  | 'add-shape'

/**
 * The canvas right-click menu, in the shadcn context-menu style: icons on
 * the left, platform shortcuts right-aligned and muted, related actions
 * grouped. On an element it offers editing; on empty space, paste and add.
 */
export function CanvasContextMenu({
  selectionCount,
  canEditText,
  canGroup,
  canUngroup,
  canDelete,
  canArrange,
}: {
  selectionCount: number
  canEditText: boolean
  canGroup: boolean
  canUngroup: boolean
  canDelete: boolean
  /** Bring to front and Send to back work on one element at a time. */
  canArrange: boolean
}) {
  const many = selectionCount > 1
  return (
    <MenuContent className="kd-pop z-50 min-w-52 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--foreground)] shadow-[0_8px_30px_rgba(40,41,37,0.12)] outline-none">
      {selectionCount === 0 ? (
        <>
          <Item value="paste" icon={ClipboardText} shortcut="Mod+V">
            Paste
          </Item>
          <Separator />
          <Item value="add-text" icon={TextTool}>
            Add text
          </Item>
          <Item value="add-shape" icon={Shapes3}>
            Add shape
          </Item>
        </>
      ) : (
        <>
          {canEditText ? (
            <>
              <Item value="edit-text" icon={Edit2} shortcut="Enter">
                Edit text
              </Item>
              <Separator />
            </>
          ) : null}
          <Item value="copy" icon={Copy} shortcut="Mod+C">
            Copy
          </Item>
          <Item value="paste" icon={ClipboardText} shortcut="Mod+V">
            Paste
          </Item>
          <Item value="duplicate" icon={DocumentCopy} shortcut="Mod+D">
            Duplicate
          </Item>
          {canArrange ? (
            <>
              <Separator />
              {ARRANGE_ACTIONS.map(({ position, label, hotkey, Icon }) => (
                <Item
                  key={position}
                  value={MENU_ACTION[position]}
                  icon={Icon}
                  shortcut={hotkey}
                >
                  {label}
                </Item>
              ))}
            </>
          ) : null}
          {canGroup || canUngroup ? <Separator /> : null}
          {canGroup ? (
            <Item value="group" icon={Group} shortcut="Mod+G">
              Group selection
            </Item>
          ) : null}
          {canUngroup ? (
            <Item value="ungroup" icon={Layers} shortcut="Mod+Shift+G">
              Ungroup
            </Item>
          ) : null}
          <Separator />
          <Item
            value="delete"
            icon={Trash}
            shortcut="Delete"
            destructive
            disabled={!canDelete}
          >
            {many ? `Delete ${selectionCount} layers` : 'Delete'}
          </Item>
        </>
      )}
    </MenuContent>
  )
}

function Item({
  value,
  icon: Icon,
  shortcut,
  destructive,
  disabled,
  children,
}: {
  value: CanvasMenuAction
  icon: typeof Add | (typeof ARRANGE_ACTIONS)[number]['Icon']
  shortcut?: HotkeyChord
  destructive?: boolean
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <MenuItem
      value={value}
      destructive={destructive}
      disabled={disabled}
      className={cn(
        'flex h-8 cursor-default select-none items-center gap-2 rounded-md px-2 text-[13px] outline-none',
        'data-[highlighted]:bg-[var(--surface-muted)] data-[disabled]:pointer-events-none data-[disabled]:opacity-45',
        destructive &&
          'text-[var(--accent-strong)] data-[highlighted]:bg-[color-mix(in_srgb,var(--accent)_10%,transparent)]',
      )}
    >
      <MenuItemIcon
        className={cn(
          'grid size-4 shrink-0 place-items-center',
          destructive
            ? 'text-[var(--accent-strong)]'
            : 'text-[var(--foreground-muted)]',
        )}
      >
        <Icon size={15} weight="Outline" />
      </MenuItemIcon>
      {children}
      {shortcut ? <Shortcut hotkey={shortcut} className="ml-auto pl-6" /> : null}
    </MenuItem>
  )
}

function Separator() {
  return <MenuSeparator className="-mx-1 my-1 h-px bg-[var(--border)]" />
}
