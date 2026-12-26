'use client'

import {
  Add,
  ArrowLeft,
  Chart,
  Copy,
  Cursor,
  Grid2,
  Group,
  Image,
  Note,
  Redo,
  Search,
  Shapes,
  Text,
  Trash,
  Undo,
} from 'reicon-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { HotkeyChord } from '@tanstack/react-hotkeys'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandItemIcon,
  CommandList,
  CommandPage,
  createCommandController,
} from '@ui-sdk/react/command'
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/react/dialog'
import { cn } from '@/lib/utils'
import { Shortcut } from '@/components/ui/shortcut'

export type PaletteShapeOption = {
  value: string
  label: string
  keywords?: string[]
  icon: ReactNode
}

type PaletteCommand = {
  value: string
  label: string
  keywords?: string[]
  hint?: HotkeyChord
  page?: string
  icon: ReactNode
}

const EDIT_COMMANDS: PaletteCommand[] = [
  {
    value: 'tool:text',
    label: 'Text',
    keywords: ['insert', 'type'],
    hint: 'T',
    icon: <Text />,
  },
  {
    value: 'page:shapes',
    label: 'Shapes',
    keywords: ['insert', 'rectangle', 'line'],
    hint: 'S',
    page: 'shapes',
    icon: <Shapes />,
  },
  {
    value: 'tool:select',
    label: 'Select tool',
    keywords: ['cursor', 'pointer'],
    hint: 'V',
    icon: <Cursor />,
  },
  {
    value: 'open:media',
    label: 'Add media',
    keywords: ['image', 'photo', 'sticker'],
    icon: <Image />,
  },
  {
    value: 'open:chart',
    label: 'Add chart',
    keywords: ['graph', 'data'],
    icon: <Chart />,
  },
  {
    value: 'open:table',
    label: 'Add table',
    keywords: ['grid', 'data'],
    icon: <Grid2 />,
  },
  {
    value: 'text:title',
    label: 'Add title',
    keywords: ['heading'],
    icon: <Text />,
  },
  {
    value: 'text:body',
    label: 'Add normal text',
    keywords: ['paragraph'],
    icon: <Text />,
  },
]

const SLIDE_COMMANDS: PaletteCommand[] = [
  {
    value: 'slide:new',
    label: 'New blank slide',
    keywords: ['add', 'page'],
    hint: 'Shift+N',
    icon: <Add />,
  },
  {
    value: 'slide:duplicate',
    label: 'Duplicate slide',
    keywords: ['copy'],
    icon: <Copy />,
  },
]

const SELECTION_COMMANDS: PaletteCommand[] = [
  {
    value: 'selection:copy',
    label: 'Copy selection',
    hint: 'Mod+C',
    icon: <Copy />,
  },
  {
    value: 'selection:paste',
    label: 'Paste',
    hint: 'Mod+V',
    icon: <Copy />,
  },
  {
    value: 'selection:duplicate',
    label: 'Duplicate selection',
    keywords: ['copy'],
    hint: 'Mod+D',
    icon: <Copy />,
  },
  {
    value: 'selection:group',
    label: 'Group selection',
    keywords: ['combine'],
    hint: 'Mod+G',
    icon: <Group />,
  },
  {
    value: 'selection:ungroup',
    label: 'Ungroup selection',
    keywords: ['separate'],
    hint: 'Mod+Shift+G',
    icon: <Group />,
  },
  {
    value: 'selection:delete',
    label: 'Delete selection',
    keywords: ['remove'],
    hint: 'Delete',
    icon: <Trash />,
  },
]

const HISTORY_COMMANDS: PaletteCommand[] = [
  { value: 'history:undo', label: 'Undo', hint: 'Mod+Z', icon: <Undo /> },
  { value: 'history:redo', label: 'Redo', hint: 'Mod+Shift+Z', icon: <Redo /> },
]

function CommandRows({ commands }: { commands: PaletteCommand[] }) {
  return commands.map((command) => (
    <CommandItem
      key={command.value}
      value={command.value}
      label={command.label}
      keywords={command.keywords}
      page={command.page}
      className="group flex min-h-12 cursor-default items-center gap-2.5 rounded-lg px-2 text-[15px] text-foreground outline-none data-[highlighted]:bg-surface-muted"
    >
      <CommandItemIcon className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-foreground-muted group-data-[highlighted]:bg-background [&>svg]:size-5">
        {command.icon}
      </CommandItemIcon>
      <span className="min-w-0 flex-1 truncate">{command.label}</span>
      {command.hint ? <Shortcut hotkey={command.hint} className="ml-auto" /> : null}
    </CommandItem>
  ))
}

export function CommandPalette({
  open,
  onOpenChange,
  initialPage,
  shapes,
  onAction,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialPage: string | null
  shapes: PaletteShapeOption[]
  onAction: (action: string) => void
}) {
  const [controller] = useState(() => createCommandController())
  const [pages, setPages] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setPages(initialPage ? [initialPage] : [])
    setQuery('')
    controller.setValue(null)
  }, [controller, initialPage, open])

  const runAction = (value: string) => {
    if (value === 'back') {
      controller.pop()
      return
    }
    onOpenChange(false)
    onAction(value)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogBackdrop className="kd-backdrop fixed inset-0 z-[90] bg-black/20 backdrop-blur-[2px]" />
      <DialogContent
        initialFocus={() => inputRef.current}
        className="kd-dialog fixed left-1/2 top-[10vh] z-[91] flex max-h-[min(540px,calc(100dvh-32px))] w-[min(560px,calc(100vw-28px))] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-surface p-3 text-foreground shadow-2xl outline-none sm:p-4"
      >
        <DialogTitle className="sr-only">Search and commands</DialogTitle>
        <DialogDescription className="sr-only">
          Search editor actions, shapes, and presentation commands.
        </DialogDescription>
        <Command
          controller={controller}
          pages={pages}
          onPagesChange={setPages}
          query={query}
          onQueryChange={setQuery}
          onAction={runAction}
          // Enter runs the best match once there's a search; nothing is picked before that.
          autoHighlight={query.trim() !== ''}
          className="flex min-h-0 flex-col"
        >
          <div className="mb-1 flex h-12 shrink-0 items-center gap-2.5 rounded-xl border-2 border-ring bg-background px-3.5 focus-within:ring-2 focus-within:ring-ring/20">
            {pages.length ? (
              <button
                type="button"
                aria-label="Back to commands"
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                onClick={() => controller.pop()}
              >
                <ArrowLeft size={18} weight="Outline" />
              </button>
            ) : (
              <Search
                size={20}
                weight="Outline"
                className="shrink-0 text-foreground-muted"
              />
            )}
            <CommandInput
              ref={inputRef}
              aria-label="Search commands"
              placeholder="Search & commands"
              className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-foreground-muted"
            />
          </div>
          <CommandEmpty className="px-3 py-0 text-center text-sm text-foreground-muted data-[empty]:py-8">
            No matching commands.
          </CommandEmpty>
          <CommandList
            key={`${open}:${pages.join('/')}`}
            ref={listRef}
            className="min-h-0 max-h-[min(420px,calc(100dvh-140px))] flex-none overflow-y-auto overscroll-contain"
          >
            <CommandPage>
              <CommandGroup className="space-y-0.5">
                <CommandGroupLabel className="px-2 pb-1 pt-1 text-xs font-medium text-foreground-muted">
                  Insert
                </CommandGroupLabel>
                <CommandRows commands={EDIT_COMMANDS} />
              </CommandGroup>
              <CommandGroup className="mt-2 space-y-0.5">
                <CommandGroupLabel className="px-2 pb-1 pt-1 text-xs font-medium text-foreground-muted">
                  Slide
                </CommandGroupLabel>
                <CommandRows commands={SLIDE_COMMANDS} />
              </CommandGroup>
              <CommandGroup className="mt-2 space-y-0.5">
                <CommandGroupLabel className="px-2 pb-1 pt-1 text-xs font-medium text-foreground-muted">
                  Selection
                </CommandGroupLabel>
                <CommandRows commands={SELECTION_COMMANDS} />
              </CommandGroup>
              <CommandGroup className="mt-2 space-y-0.5">
                <CommandGroupLabel className="px-2 pb-1 pt-1 text-xs font-medium text-foreground-muted">
                  History
                </CommandGroupLabel>
                <CommandRows commands={HISTORY_COMMANDS} />
              </CommandGroup>
            </CommandPage>
            <CommandPage value="shapes">
              <CommandGroup className="space-y-0.5">
                {shapes.map((shape) => (
                  <CommandItem
                    key={shape.value}
                    value={shape.value}
                    label={shape.label}
                    keywords={shape.keywords}
                    className={cn(
                      'group flex min-h-12 cursor-default items-center gap-2.5 rounded-lg px-2 text-[15px] text-foreground outline-none data-[highlighted]:bg-surface-muted',
                    )}
                  >
                    <CommandItemIcon className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-foreground-muted group-data-[highlighted]:bg-background [&>svg]:size-5">
                      {shape.icon}
                    </CommandItemIcon>
                    <span className="min-w-0 flex-1 truncate">{shape.label}</span>
                  </CommandItem>
                ))}
                <CommandItem
                  value="shape:more"
                  label="More shapes"
                  keywords={['process', 'buttons', 'lines', 'catalog']}
                  className="group flex min-h-12 cursor-default items-center gap-2.5 rounded-lg px-2 text-[15px] text-foreground outline-none data-[highlighted]:bg-surface-muted"
                >
                  <CommandItemIcon className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-foreground-muted group-data-[highlighted]:bg-background [&>svg]:size-5">
                    <Shapes />
                  </CommandItemIcon>
                  <span className="min-w-0 flex-1">More shapes…</span>
                </CommandItem>
              </CommandGroup>
            </CommandPage>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
