import { Home } from 'reicon-react'
import { Link } from '@tanstack/react-router'
import { AccountSection } from '@/components/account/account-section'
import { useTheme } from '@/components/app/theme-provider'
import { KofaLogo } from '@/components/brand/kofa-logo'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useAlwaysShowAdvanced } from '@/state/advanced-sections'

const sections = [
  { id: 'appearance', label: 'Appearance' },
  { id: 'editor', label: 'Editor' },
  { id: 'storage', label: 'Storage' },
] as const

export function SettingsPage({ deckId }: { deckId?: string }) {
  const { theme, setTheme } = useTheme()
  const [alwaysShowAdvanced, setAlwaysShowAdvanced] = useAlwaysShowAdvanced()

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex h-16 items-center gap-4 border-b border-border bg-surface px-5 sm:px-8">
        <Button
          asChild
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label={deckId ? 'Back to presentation' : 'Back to your decks'}
          title={deckId ? 'Back to presentation' : 'Back to your decks'}
        >
          {deckId ? (
            <Link to="/deck/$deckId" params={{ deckId }}>
              <Home size={19} weight="Outline" aria-hidden="true" />
            </Link>
          ) : (
            <Link to="/">
              <Home size={19} weight="Outline" aria-hidden="true" />
            </Link>
          )}
        </Button>
        <KofaLogo size={30} />
        <span className="font-semibold tracking-tight">Kofa Deck</span>
        {deckId && (
          <Link
            to="/"
            className="ml-auto rounded-md px-3 py-2 text-sm text-foreground-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            All presentations
          </Link>
        )}
      </header>

      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-16 lg:py-14">
        <aside>
          <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
          <nav
            aria-label="Settings sections"
            className="mt-7 flex flex-wrap gap-2 lg:sticky lg:top-8 lg:flex-col"
          >
            {sections.map(({ id, label }, index) => (
              <a
                key={id}
                href={`#${id}`}
                className={`inline-flex min-h-11 items-center rounded-md px-3 text-sm transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${index === 0 ? 'bg-surface-muted font-medium text-foreground' : 'text-foreground-muted'}`}
              >
                {label}
              </a>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 space-y-10">
          <section
            id="appearance"
            aria-labelledby="appearance-title"
            className="scroll-mt-8"
          >
            <div className="mb-4">
              <h2 id="appearance-title" className="text-xl font-semibold">
                Appearance
              </h2>
              <p className="mt-1 text-sm text-foreground-secondary">
                Choose how Kofa Deck looks on this device.
              </p>
            </div>
            <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-medium">Color theme</h3>
                <p className="mt-1 text-sm text-foreground-secondary">
                  Use your system setting or choose a theme.
                </p>
              </div>
              <Select
                value={theme}
                onValueChange={(value) => setTheme(value as typeof theme)}
              >
                <SelectTrigger
                  aria-label="Color theme"
                  className="min-h-11 w-full text-sm sm:w-48"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="system" className="py-2.5 text-sm">
                    System
                  </SelectItem>
                  <SelectItem value="light" className="py-2.5 text-sm">
                    Light
                  </SelectItem>
                  <SelectItem value="dark" className="py-2.5 text-sm">
                    Dark
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </section>

          <section id="editor" aria-labelledby="editor-title" className="scroll-mt-8">
            <div className="mb-4">
              <h2 id="editor-title" className="text-xl font-semibold">
                Editor
              </h2>
              <p className="mt-1 text-sm text-foreground-secondary">
                Adjust the controls shown while editing presentations.
              </p>
            </div>
            <div className="flex items-center justify-between gap-5 rounded-xl border border-border bg-surface p-5">
              <div>
                <label htmlFor="always-show-advanced" className="text-sm font-medium">
                  Always show advanced controls
                </label>
                <p
                  id="advanced-description"
                  className="mt-1 text-sm text-foreground-secondary"
                >
                  Keep advanced options open across editor panels.
                </p>
              </div>
              <Switch
                id="always-show-advanced"
                aria-describedby="advanced-description"
                checked={alwaysShowAdvanced}
                onCheckedChange={setAlwaysShowAdvanced}
              />
            </div>
          </section>

          <section id="storage" aria-labelledby="storage-title" className="scroll-mt-8">
            <div className="mb-4">
              <h2 id="storage-title" className="text-xl font-semibold">
                Storage
              </h2>
              <p className="mt-1 text-sm text-foreground-secondary">
                Where your work is kept.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-5">
              <h3 className="text-sm font-medium">Stored on this device</h3>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground-secondary">
                Presentations and editor preferences are saved in this browser. They are
                available offline on this device; use the presentation’s Share menu to
                export a copy. If you’re signed in, you can also save chosen
                presentations to your account from Home.
              </p>
            </div>
          </section>

          <AccountSection />
        </main>
      </div>
    </div>
  )
}
