import { Monitor, Moon, Sun, Check } from 'reicon-react'
import {
  Menu,
  MenuContent,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@ui-sdk/react/menu'
import { Button } from '@/components/ui/button'
import { useTheme, type ThemePreference } from './theme-provider'

const OPTIONS: {
  value: ThemePreference
  label: string
  detail: string
  Icon: typeof Sun
}[] = [
  { value: 'light', label: 'Light', detail: 'Warm and paper-like', Icon: Sun },
  { value: 'dark', label: 'Dark', detail: 'A low-light workspace', Icon: Moon },
  {
    value: 'system',
    label: 'System default',
    detail: 'Follow this device automatically',
    Icon: Monitor,
  },
]

export function ThemePicker() {
  const { theme, setTheme } = useTheme()
  const active = OPTIONS.find((option) => option.value === theme) ?? OPTIONS[2]
  const ActiveIcon = active.Icon

  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Appearance: ${active.label}`}
            title={`Appearance: ${active.label}`}
            className="size-9 rounded-lg border border-transparent text-[var(--foreground-muted)] hover:border-[var(--border)] hover:text-[var(--foreground)] data-[open]:border-[var(--border)] data-[open]:bg-[var(--surface-muted)]"
          />
        }
      >
        <ActiveIcon size={17} weight="Outline" aria-hidden />
      </MenuTrigger>
      <MenuContent
        align="end"
        side="bottom"
        sideOffset={8}
        className="kd-pop z-50 w-64 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--foreground)] shadow-[0_16px_44px_-22px_rgb(40_41_37/0.34)]"
      >
        <div className="px-2.5 pb-2 pt-1">
          <p className="text-[13px] font-semibold tracking-tight">Appearance</p>
          <p className="mt-0.5 text-[11px] text-[var(--foreground-muted)]">
            Choose how Kofa Deck looks.
          </p>
        </div>
        <MenuRadioGroup
          name="theme"
          value={theme}
          onValueChange={(value) => {
            if (value === 'light' || value === 'dark' || value === 'system') {
              setTheme(value)
            }
          }}
          className="grid gap-1"
        >
          {OPTIONS.map(({ value, label, detail, Icon }) => (
            <MenuRadioItem
              key={value}
              value={value}
              className="group flex min-h-12 w-full items-center gap-2.5 rounded-lg border border-transparent px-2.5 py-1.5 text-left outline-none transition-colors data-[highlighted]:bg-[var(--surface-muted)] data-[checked]:border-[color-mix(in_srgb,var(--accent)_28%,var(--border))] data-[checked]:bg-[color-mix(in_srgb,var(--accent)_7%,var(--surface))]"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-md bg-[var(--surface-muted)] text-[var(--foreground-muted)] group-data-[checked]:text-[var(--accent)]">
                <Icon size={16} weight="Outline" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium">{label}</span>
                <span className="mt-0.5 block text-[10px] leading-tight text-[var(--foreground-muted)]">
                  {detail}
                </span>
              </span>
              <span className="grid size-4 shrink-0 place-items-center text-[var(--accent)]">
                <MenuItemIndicator>
                  <Check size={14} weight="Outline" aria-hidden />
                </MenuItemIndicator>
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  )
}
