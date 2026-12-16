import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'reicon-react'
import ArrowUpRight from 'reicon-react/icons/ArrowUpRight'
import Loader from 'reicon-react/icons/Loader'
import { Button } from '@/components/ui/button'
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton'
import { DirectionalPresence } from './directional-presence'
import { getAssetStore } from '@/lib/assets/asset-storage'
import {
  renderCatalogIconSvg,
  type CatalogIconComponent,
  type CatalogIcon,
} from '@/lib/icons/additional-icon-packs'
import { REICON_PREVIEW } from '@/lib/icons/reicon-preview'
import {
  TABLER_FILLED_PREVIEW,
  TABLER_OUTLINE_PREVIEW,
} from '@/lib/icons/tabler-preview'
import {
  renderPhosphorSvg,
  type PhosphorIconEntry,
  type PhosphorWeight,
} from '@/lib/icons/phosphor-icons'
import { PHOSPHOR_PREVIEW } from '@/lib/icons/phosphor-preview'

type IconAsset = {
  assetId: string
  mime: string
  width: number
  height: number
  createdAt: string
  name: string
  alt: string
  icon: true
}

type IconOption =
  | { name: string; kind: 'phosphor'; icon: PhosphorIconEntry }
  | { name: string; kind: 'catalog'; icon: CatalogIcon }

type IconPack = {
  id: string
  title: string
  author: string
  sourceUrl: string
  weight?: PhosphorWeight | 'Outline' | 'Filled'
  stroke?: number
  strokeWidth?: number
  kind: 'phosphor' | 'catalog'
  icons: IconOption[]
  loadIcons?: () => Promise<IconOption[]>
}

const makePhosphorPack = (weight: PhosphorWeight, title: string): IconPack => ({
  id: `phosphor-${weight}`,
  title,
  author: 'Phosphor Icons',
  sourceUrl: 'https://phosphoricons.com/',
  weight,
  kind: 'phosphor',
  icons: PHOSPHOR_PREVIEW.map((icon) => ({ name: icon.name, kind: 'phosphor', icon })),
  loadIcons: async () =>
    (await import('@/lib/icons/phosphor-catalog')).PHOSPHOR_ICONS.map((icon) => ({
      name: icon.name,
      kind: 'phosphor',
      icon,
    })),
})

const ICON_PACKS: IconPack[] = [
  makePhosphorPack('regular', 'Phosphor'),
  makePhosphorPack('fill', 'Phosphor Filled'),
  makePhosphorPack('duotone', 'Phosphor Duotone'),
  {
    id: 'reicon-outline',
    title: 'Reicon Outline',
    author: 'Reicon',
    sourceUrl: 'https://reicon.dev/',
    weight: 'Outline',
    strokeWidth: 1.5,
    kind: 'catalog',
    icons: REICON_PREVIEW.map((icon) => ({ name: icon.name, kind: 'catalog', icon })),
    loadIcons: async () =>
      (await import('@/lib/icons/reicon-catalog')).REICON_ICONS.map((icon) => ({
        name: icon.name,
        kind: 'catalog',
        icon,
      })),
  },
  {
    id: 'reicon-filled',
    title: 'Reicon Filled',
    author: 'Reicon',
    sourceUrl: 'https://reicon.dev/',
    weight: 'Filled',
    strokeWidth: 1.5,
    kind: 'catalog',
    icons: REICON_PREVIEW.map((icon) => ({ name: icon.name, kind: 'catalog', icon })),
    loadIcons: async () =>
      (await import('@/lib/icons/reicon-catalog')).REICON_ICONS.map((icon) => ({
        name: icon.name,
        kind: 'catalog',
        icon,
      })),
  },
  {
    id: 'tabler',
    title: 'Tabler Icons',
    author: 'Tabler',
    sourceUrl: 'https://tabler.io/icons',
    stroke: 1.8,
    kind: 'catalog',
    icons: TABLER_OUTLINE_PREVIEW.map((icon) => ({
      name: icon.name,
      kind: 'catalog',
      icon,
    })),
    loadIcons: async () =>
      (await import('@/lib/icons/tabler-outline')).TABLER_OUTLINE_ICONS.map((icon) => ({
        name: icon.name,
        kind: 'catalog',
        icon,
      })),
  },
  {
    id: 'tabler-filled',
    title: 'Tabler Filled',
    author: 'Tabler',
    sourceUrl: 'https://tabler.io/icons',
    kind: 'catalog',
    icons: TABLER_FILLED_PREVIEW.map((icon) => ({
      name: icon.name,
      kind: 'catalog',
      icon,
    })),
    loadIcons: async () =>
      (await import('@/lib/icons/tabler-filled')).TABLER_FILLED_ICONS.map((icon) => ({
        name: icon.name,
        kind: 'catalog',
        icon,
      })),
  },
]

const ICON_PREVIEW_COUNT = 6

export default function IconSetBrowser({
  query,
  onSelectIcon,
}: {
  query: string
  onSelectIcon: (asset: IconAsset) => void
}) {
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null)
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward')
  const [addingIcon, setAddingIcon] = useState(false)
  const [error, setError] = useState('')
  const [loadedIcons, setLoadedIcons] = useState<Record<string, IconOption[]>>({})
  const [loadingPackId, setLoadingPackId] = useState<string | null>(null)
  const [searchingAll, setSearchingAll] = useState(false)
  const [iconSearchIndex, setIconSearchIndex] = useState<Record<
    string,
    readonly string[]
  > | null>(null)
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const selectedPack = ICON_PACKS.find((pack) => pack.id === selectedPackId) ?? null
  const visiblePacks = selectedPack ? [selectedPack] : ICON_PACKS
  const filteredIcons = useMemo(
    () =>
      Object.fromEntries(
        ICON_PACKS.map((pack) => [
          pack.id,
          (loadedIcons[pack.id] ?? pack.icons).filter(
            (icon) =>
              !normalizedQuery ||
              icon.name.toLocaleLowerCase().includes(normalizedQuery),
          ),
        ]),
      ) as Record<string, IconOption[]>,
    [loadedIcons, normalizedQuery],
  )

  useEffect(() => {
    if (!normalizedQuery || selectedPackId || iconSearchIndex) {
      setSearchingAll(false)
      return
    }

    let cancelled = false
    setError('')
    setSearchingAll(true)
    void import('@/lib/icons/icon-search-index')
      .then(({ ICON_SEARCH_INDEX }) => {
        if (!cancelled) setIconSearchIndex(ICON_SEARCH_INDEX)
      })
      .catch(() => {
        if (!cancelled) setError('Icon names could not be searched. Try again.')
      })
      .finally(() => {
        if (!cancelled) setSearchingAll(false)
      })

    return () => {
      cancelled = true
    }
  }, [iconSearchIndex, normalizedQuery, selectedPackId])

  const openPack = async (pack: IconPack) => {
    setDirection('forward')
    setSelectedPackId(pack.id)
    setError('')
    if (!pack.loadIcons || loadedIcons[pack.id]) return
    setLoadingPackId(pack.id)
    try {
      const icons = await pack.loadIcons()
      setLoadedIcons((current) => ({ ...current, [pack.id]: icons }))
    } catch {
      setError('This icon pack could not be opened. Try again.')
    } finally {
      setLoadingPackId(null)
    }
  }

  const addIcon = async (pack: IconPack, icon: IconOption) => {
    setAddingIcon(true)
    setError('')
    try {
      const svg =
        icon.kind === 'phosphor'
          ? renderPhosphorSvg(icon.icon, pack.weight as PhosphorWeight)
          : renderCatalogIconSvg(icon.icon, {
              weight: pack.weight as 'Outline' | 'Filled' | undefined,
              stroke: pack.stroke,
              strokeWidth: pack.strokeWidth,
            })
      const bytes = new TextEncoder().encode(svg)
      const name = `${icon.name} · ${pack.title}`
      const saved = await (
        await getAssetStore()
      ).put(bytes, {
        mime: 'image/svg+xml',
        width: 256,
        height: 256,
        name,
      })
      onSelectIcon({
        assetId: saved.assetId,
        mime: 'image/svg+xml',
        width: 256,
        height: 256,
        createdAt: new Date().toISOString(),
        name,
        alt: `${icon.name} icon`,
        icon: true,
      })
    } catch {
      setError('This icon could not be added. Try again.')
    } finally {
      setAddingIcon(false)
    }
  }

  return (
    <DirectionalPresence
      viewKey={selectedPackId ?? 'all-icon-sets'}
      direction={direction}
      axis="horizontal"
      className="flex min-h-0 flex-1"
    >
      <section className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-5">
        {selectedPack ? (
          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="px-2"
              onClick={() => {
                setDirection('backward')
                setSelectedPackId(null)
              }}
            >
              <ChevronLeft size={15} aria-hidden="true" />
              All icon sets
            </Button>
            <h3 className="min-w-0 truncate text-sm font-semibold">
              {selectedPack.title}
            </h3>
            <a
              href={selectedPack.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-foreground-muted underline decoration-transparent underline-offset-4 transition hover:text-foreground hover:decoration-current"
            >
              by {selectedPack.author}
              <ArrowUpRight size={12} aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        ) : null}
        {searchingAll ? (
          <IconCatalogSkeleton
            label="Searching icon names…"
            groups={selectedPack ? 1 : 3}
          />
        ) : visiblePacks.every((pack) => {
            const matches = iconSearchIndex?.[pack.id]?.filter((name) =>
              name.toLocaleLowerCase().includes(normalizedQuery),
            )
            return matches ? matches.length === 0 : filteredIcons[pack.id].length === 0
          }) ? (
          <div className="grid min-h-0 flex-1 place-items-center px-5 py-8 text-center text-sm text-foreground-muted">
            No icons match “{query}”.
          </div>
        ) : selectedPack && loadingPackId === selectedPack.id ? (
          <IconCatalogSkeleton label={`Loading ${selectedPack.title}…`} />
        ) : selectedPack ? (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {filteredIcons[selectedPack.id].map((icon) => (
              <IconButton
                key={icon.name}
                icon={icon}
                pack={selectedPack}
                disabled={addingIcon}
                onSelect={() => void addIcon(selectedPack, icon)}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            {ICON_PACKS.map((pack) => {
              const icons = filteredIcons[pack.id].slice(0, ICON_PREVIEW_COUNT)
              const matchingCount = iconSearchIndex?.[pack.id]?.filter((name) =>
                name.toLocaleLowerCase().includes(normalizedQuery),
              ).length
              if (normalizedQuery && matchingCount === 0) return null
              if (!normalizedQuery && icons.length === 0) return null
              return (
                <section key={pack.id} aria-labelledby={`icon-pack-${pack.id}`}>
                  <header className="mb-3 flex items-center gap-3">
                    <h3
                      id={`icon-pack-${pack.id}`}
                      className="min-w-0 flex-1 truncate text-sm font-semibold"
                    >
                      {pack.title}{' '}
                      <a
                        href={pack.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-normal text-foreground-muted underline decoration-transparent underline-offset-4 transition hover:text-foreground hover:decoration-current"
                      >
                        by {pack.author}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                      {normalizedQuery && matchingCount !== undefined ? (
                        <span className="ml-2 font-normal text-foreground-muted">
                          {matchingCount} matches
                        </span>
                      ) : null}
                    </h3>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="shrink-0 px-2"
                      onClick={() => void openPack(pack)}
                    >
                      {normalizedQuery ? 'View matches' : 'More'}
                      <ChevronRight size={14} aria-hidden="true" />
                    </Button>
                  </header>
                  {icons.length ? (
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                      {icons.map((icon) => (
                        <IconButton
                          key={icon.name}
                          icon={icon}
                          pack={pack}
                          disabled={addingIcon}
                          onSelect={() => void addIcon(pack, icon)}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-lg border border-border bg-surface px-3 py-4 text-center text-xs text-foreground-muted">
                      Open this pack to browse {matchingCount} matching icons.
                    </p>
                  )}
                </section>
              )
            })}
          </div>
        )}
        {addingIcon ? (
          <p
            role="status"
            className="flex items-center justify-center gap-2 py-3 text-xs text-foreground-muted"
          >
            <Loader
              size={15}
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
            <span>Adding icon…</span>
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="py-3 text-center text-xs text-accent-strong">
            {error}
          </p>
        ) : null}
      </section>
    </DirectionalPresence>
  )
}

function IconCatalogSkeleton({
  label,
  groups = 1,
}: {
  label: string
  groups?: number
}) {
  return (
    <SkeletonRegion label={label} className="space-y-6">
      {Array.from({ length: groups }, (_, group) => (
        <section key={group} className="space-y-3">
          {groups > 1 ? (
            <div className="flex items-center gap-3">
              <Skeleton className="h-3.5 w-32 rounded" />
              <Skeleton className="h-3 w-20 rounded" />
              <Skeleton className="ml-auto h-7 w-16 rounded-md" />
            </div>
          ) : null}
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {Array.from({ length: 12 }, (_, index) => (
              <div
                key={index}
                className="grid aspect-square grid-rows-[1fr_auto] place-items-center rounded-xl border border-border bg-surface p-2"
              >
                <Skeleton className="size-9 rounded-md" />
                <Skeleton className="h-2.5 w-3/5 rounded" />
              </div>
            ))}
          </div>
        </section>
      ))}
    </SkeletonRegion>
  )
}

function IconButton({
  icon,
  pack,
  disabled,
  onSelect,
}: {
  icon: IconOption
  pack: IconPack
  disabled: boolean
  onSelect: () => void
}) {
  const IconComponent = icon.icon.Icon as CatalogIconComponent

  return (
    <button
      type="button"
      aria-label={`Add ${icon.name} icon from ${pack.title}`}
      title={icon.name}
      disabled={disabled}
      onClick={onSelect}
      className="group grid aspect-square min-w-0 grid-rows-[1fr_auto] place-items-center rounded-xl border border-border bg-surface p-2 text-foreground transition hover:border-ring hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60"
    >
      <span className="grid min-h-0 place-items-center text-foreground">
        {icon.kind === 'phosphor' ? (
          <icon.icon.Icon
            size={38}
            color="currentColor"
            weight={pack.weight as PhosphorWeight}
            aria-hidden="true"
          />
        ) : pack.weight === 'Outline' || pack.weight === 'Filled' ? (
          <icon.icon.Icon
            size={38}
            color="currentColor"
            weight={pack.weight}
            strokeWidth={pack.strokeWidth}
            aria-hidden="true"
          />
        ) : (
          <IconComponent
            size={38}
            color="currentColor"
            stroke={pack.stroke}
            aria-hidden="true"
          />
        )}
      </span>
      <span className="max-w-full truncate text-[10px] leading-4 text-foreground-muted">
        {icon.name}
      </span>
    </button>
  )
}
