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
import { cn } from '@/lib/utils'

export type CanvasMenuAction =
  | 'edit-text'
  | 'copy'
  | 'paste'
  | 'duplicate'
  | 'group'
  | 'ungroup'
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
}: {
  selectionCount: number
  canEditText: boolean
  canGroup: boolean
  canUngroup: boolean
  canDelete: boolean
}) {
  const many = selectionCount > 1
  return (
    <MenuContent className="z-50 min-w-52 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--foreground)] shadow-[0_8px_30px_rgba(40,41,37,0.12)] outline-none">
      {selectionCount === 0 ? (
        <>
          <Item value="paste" icon={ClipboardText} shortcut="mod+v">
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
              <Item value="edit-text" icon={Edit2} shortcut="enter">
                Edit text
              </Item>
              <Separator />
            </>
          ) : null}
          <Item value="copy" icon={Copy} shortcut="mod+c">
            Copy
          </Item>
          <Item value="paste" icon={ClipboardText} shortcut="mod+v">
            Paste
          </Item>
          <Item value="duplicate" icon={DocumentCopy} shortcut="mod+d">
            Duplicate
          </Item>
          {canGroup || canUngroup ? <Separator /> : null}
          {canGroup ? (
            <Item value="group" icon={Group} shortcut="mod+g">
              Group selection
            </Item>
          ) : null}
          {canUngroup ? (
            <Item value="ungroup" icon={Layers} shortcut="mod+shift+g">
              Ungroup
            </Item>
          ) : null}
          <Separator />
          <Item
            value="delete"
            icon={Trash}
            shortcut="delete"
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
  icon: typeof Add
  shortcut?: string
  destructive?: boolean
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <MenuItem
      value={value}
      shortcut={shortcut}
      destructive={destructive}
      disabled={disabled}
      className={cn(
        'flex h-8 cursor-default select-none items-center gap-2 rounded-md px-2 text-[13px] outline-none',
        'data-[highlighted]:bg-[var(--surface-muted)] data-[disabled]:pointer-events-none data-[disabled]:opacity-45',
        // Shortcut hint: pushed right, muted, a little letter-spaced.
        '[&_[data-slot=menu-shortcut]]:ml-auto [&_[data-slot=menu-shortcut]]:pl-6 [&_[data-slot=menu-shortcut]]:text-[11px] [&_[data-slot=menu-shortcut]]:tracking-widest [&_[data-slot=menu-shortcut]]:text-[var(--foreground-faint)]',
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
    </MenuItem>
  )
}

function Separator() {
  return <MenuSeparator className="-mx-1 my-1 h-px bg-[var(--border)]" />
}
