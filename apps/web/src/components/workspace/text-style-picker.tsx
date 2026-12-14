'use client'

import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@ui-sdk/react/popover'
import { TextTool } from 'reicon-react'
import { useState } from 'react'

export type TextPreset =
  | 'title'
  | 'headline'
  | 'subheadline'
  | 'body'
  | 'small'
  | 'bullet'
  | 'numbered'

export const TEXT_PRESET_STYLE: Record<
  TextPreset,
  {
    name: string
    text: string
    fontSize: number
    fontWeight: number
    lineHeight: number
    width: number
    height: number
    list?: 'bullet' | 'number'
  }
> = {
  title: {
    name: 'Title',
    text: 'Add a title',
    fontSize: 64,
    fontWeight: 700,
    lineHeight: 1.05,
    width: 680,
    height: 100,
  },
  headline: {
    name: 'Headline',
    text: 'Add a headline',
    fontSize: 44,
    fontWeight: 600,
    lineHeight: 1.1,
    width: 600,
    height: 80,
  },
  subheadline: {
    name: 'Subheadline',
    text: 'Add a subheadline',
    fontSize: 30,
    fontWeight: 600,
    lineHeight: 1.2,
    width: 520,
    height: 64,
  },
  body: {
    name: 'Normal text',
    text: 'Add your idea',
    fontSize: 22,
    fontWeight: 400,
    lineHeight: 1.35,
    width: 420,
    height: 120,
  },
  small: {
    name: 'Small text',
    text: 'Add small text',
    fontSize: 16,
    fontWeight: 400,
    lineHeight: 1.35,
    width: 320,
    height: 60,
  },
  bullet: {
    name: 'Bullet list',
    text: 'Add a list item',
    fontSize: 22,
    fontWeight: 400,
    lineHeight: 1.35,
    width: 480,
    height: 72,
    list: 'bullet',
  },
  numbered: {
    name: 'Number list',
    text: 'Add a list item',
    fontSize: 22,
    fontWeight: 400,
    lineHeight: 1.35,
    width: 480,
    height: 72,
    list: 'number',
  },
}

const PRESETS: { id: TextPreset; label: string; preview: string; className: string }[] =
  [
    {
      id: 'title',
      label: 'Title',
      preview: 'Title',
      className: 'text-[36px] font-bold leading-tight',
    },
    {
      id: 'headline',
      label: 'Headline',
      preview: 'Headline',
      className: 'text-[26px] font-semibold leading-tight',
    },
    {
      id: 'subheadline',
      label: 'Subheadline',
      preview: 'Subheadline',
      className: 'text-[19px] font-semibold leading-tight',
    },
    {
      id: 'body',
      label: 'Normal text',
      preview: 'Normal text',
      className: 'text-[16px] leading-normal',
    },
    {
      id: 'small',
      label: 'Small text',
      preview: 'Small text',
      className: 'text-[13px] leading-normal',
    },
    {
      id: 'bullet',
      label: 'Bullet list',
      preview: '•  Bullet list',
      className: 'text-[16px] leading-normal',
    },
    {
      id: 'numbered',
      label: 'Number list',
      preview: '1.  Number list',
      className: 'text-[16px] leading-normal',
    },
  ]

export function TextStylePicker({
  onSelect,
}: {
  onSelect: (preset: TextPreset) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="font-medium text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
          />
        }
      >
        <TextTool size={16} weight="Outline" />
        Text
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={8}
        className="kd-pop z-50 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-0 text-[var(--foreground)] shadow-xl"
      >
        <PopoverTitle className="sr-only">Text styles</PopoverTitle>
        <div className="px-4 pb-2 pt-4 text-sm font-medium text-[var(--foreground-muted)]">
          Text styles
        </div>
        <div className="max-h-[min(560px,calc(100dvh-140px))] overflow-y-auto px-2 pb-3">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`block min-h-10 w-full rounded-lg px-3 py-2 text-left transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${preset.className}`}
              onClick={() => {
                onSelect(preset.id)
                setOpen(false)
              }}
              aria-label={`Add ${preset.label}`}
            >
              {preset.preview}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
