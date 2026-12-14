'use client'

import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton'
import { useAssetUrl } from '@/lib/assets/asset-context'
import { getAssetStore } from '@/lib/assets/asset-storage'
import { addMediaLibraryAssets, mediaLibraryAssetIds } from '@/lib/assets/media-library'
import {
  ingestImage,
  ImageIngestError,
  INGEST_FAILED_MESSAGE,
} from '@/lib/assets/ingest'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/react/dialog'
import { Gallery, Search } from 'reicon-react'
import { useEffect, useMemo, useRef, useState } from 'react'

type MediaSection =
  | 'Images'
  | 'Videos'
  | 'Unsplash'
  | 'Giphy'
  | 'Icon sets'
  | 'Brandfetch'
  | 'Stickers'

type MediaAsset = {
  assetId: string
  mime: string
  width: number
  height: number
  createdAt: string
  name: string
}

const INTEGRATIONS: MediaSection[] = [
  'Unsplash',
  'Giphy',
  'Icon sets',
  'Brandfetch',
  'Stickers',
]

const INTEGRATION_COPY: Partial<Record<MediaSection, string>> = {
  Unsplash: 'Search and add photos from Unsplash.',
  Giphy: 'Find short animated GIFs and reactions from Giphy.',
  'Icon sets': 'Browse outline, filled and duotone icon collections.',
  Brandfetch: 'Find logos and brand assets for your presentation.',
}

export function MediaPicker({
  onSelectAsset,
  imageNames,
}: {
  onSelectAsset: (asset: MediaAsset) => void
  imageNames: ReadonlyMap<string, string>
}) {
  const [open, setOpen] = useState(false)
  const [section, setSection] = useState<MediaSection>('Images')
  const [query, setQuery] = useState('')
  const [assets, setAssets] = useState<MediaAsset[]>([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [message, setMessage] = useState('')
  const [reloadToken, setReloadToken] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open || !['Images', 'Stickers'].includes(section)) return

    let active = true
    setLoading(true)
    setLoadError(false)

    void getAssetStore()
      .then(async (store) => {
        const items: MediaAsset[] = []
        const stickerIds = mediaLibraryAssetIds('sticker') ?? []
        const imageIds = mediaLibraryAssetIds('image') ?? []
        const candidates =
          section === 'Stickers'
            ? [...stickerIds].reverse()
            : [
                ...[...imageIds].reverse(),
                ...(await store.list()).filter((id) => !imageIds.includes(id)),
              ]
        for (const assetId of candidates.slice(0, 160)) {
          const asset = await store.get(assetId)
          if (!asset?.mime.startsWith('image/')) continue
          items.push({
            assetId,
            mime: asset.mime,
            width: asset.width,
            height: asset.height,
            createdAt: asset.createdAt,
            name: asset.name ?? imageNames.get(assetId) ?? 'Saved image',
          })
        }
        return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      })
      .then((items) => {
        if (active) setAssets(items)
      })
      .catch(() => {
        if (active) setLoadError(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [imageNames, open, reloadToken, section])

  const filteredAssets = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return assets
    return assets.filter((asset) => asset.name.toLowerCase().includes(normalized))
  }, [assets, query])

  const upload = async (files: readonly File[]) => {
    if (files.length === 0) return
    const preserveAnimation = section === 'Stickers'
    let imported = 0
    let failed = 0
    try {
      const store = await getAssetStore()
      const assetIds: string[] = []
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue
        try {
          const image = await ingestImage(file, store, {
            preserveAnimation,
            name: file.name,
          })
          assetIds.push(image.assetId)
          imported += 1
        } catch (error) {
          failed += 1
          if (!(error instanceof ImageIngestError)) {
            console.error('Could not add media', error)
          }
        }
      }
      await addMediaLibraryAssets(assetIds, preserveAnimation ? 'sticker' : 'image')
    } catch {
      failed = Math.max(failed, files.length)
    }

    setMessage(
      failed > 0
        ? INGEST_FAILED_MESSAGE
        : `Added ${imported} ${section === 'Stickers' ? 'sticker' : 'image'}${imported === 1 ? '' : 's'} to your library`,
    )
    setQuery('')
    setReloadToken((token) => token + 1)
  }

  const sectionButton = (name: MediaSection, soon = false) => (
    <Button
      key={name}
      type="button"
      variant={section === name ? 'default' : 'ghost'}
      aria-pressed={section === name}
      className={`h-9 w-full justify-between px-3 text-left text-sm font-normal ${section === name ? 'bg-[var(--surface-muted)] text-[var(--foreground)] hover:bg-[var(--surface-muted)]' : ''}`}
      onClick={() => {
        setSection(name)
        setQuery('')
      }}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className={`grid size-6 shrink-0 place-items-center rounded-md ${name === 'Stickers' ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface-muted)] text-[var(--foreground-muted)]'}`}
        >
          {name === 'Images' ? <Gallery size={15} weight="Outline" /> : name[0]}
        </span>
        <span className="truncate">{name}</span>
      </span>
      {soon ? (
        <span className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[9px] text-[var(--foreground-faint)]">
          Soon
        </span>
      ) : null}
    </Button>
  )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="font-medium text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
          />
        }
      >
        <Gallery size={16} weight="Outline" />
        Media
      </DialogTrigger>
      <DialogBackdrop className="kd-backdrop fixed inset-0 z-[80] bg-black/25 backdrop-blur-[2px]" />
      <DialogContent className="kd-dialog fixed left-1/2 top-1/2 z-[81] grid h-[min(780px,calc(100dvh-36px))] w-[min(1120px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 grid-cols-[232px_minmax(0,1fr)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] shadow-2xl outline-none">
        <DialogTitle className="sr-only">Media library</DialogTitle>
        <DialogDescription className="sr-only">
          Add images and stickers to this slide, or browse media integrations.
        </DialogDescription>

        <aside className="flex min-h-0 flex-col border-r border-[var(--border)] p-3">
          <p className="px-2 py-2 text-xs font-medium text-[var(--foreground-muted)]">
            Library
          </p>
          {sectionButton('Images')}
          {sectionButton('Videos', true)}

          <p className="mt-4 px-2 py-2 text-xs font-medium text-[var(--foreground-muted)]">
            Integrations
          </p>
          {INTEGRATIONS.map((name) => sectionButton(name, name !== 'Stickers'))}

          <div className="mt-auto space-y-2 pt-4">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/avif,image/gif,image/apng"
              multiple
              className="sr-only"
              aria-label={
                section === 'Stickers' ? 'Choose sticker files' : 'Choose image files'
              }
              onChange={(event) => {
                void upload(Array.from(event.currentTarget.files ?? []))
                event.currentTarget.value = ''
              }}
            />
            <Button
              type="button"
              className="w-full"
              onClick={() => {
                if (section === 'Videos') return
                if (!['Images', 'Stickers'].includes(section)) return
                inputRef.current?.click()
              }}
              disabled={!['Images', 'Stickers'].includes(section)}
            >
              <Gallery size={16} weight="Outline" />
              {section === 'Stickers' ? 'Upload sticker' : 'Upload media'}
            </Button>
            {message ? (
              <p
                role={message.startsWith('This image') ? 'alert' : 'status'}
                className="px-1 text-[10px] text-[var(--foreground-muted)]"
              >
                {message}
              </p>
            ) : null}
          </div>
        </aside>

        <section className="flex min-h-0 flex-col">
          <header className="flex items-center gap-3 p-4 pb-3">
            {section === 'Images' || section === 'Stickers' ? (
              <label className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-lg border border-[var(--border)] px-3 focus-within:border-[var(--ring)] focus-within:ring-2 focus-within:ring-[var(--ring)]">
                <Search
                  size={19}
                  weight="Outline"
                  className="shrink-0 text-[var(--foreground-muted)]"
                />
                <Input
                  aria-label={`Search ${section.toLowerCase()}`}
                  className="h-full min-w-0 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
                  placeholder={
                    section === 'Stickers'
                      ? 'Search saved stickers'
                      : 'Search your images'
                  }
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
            ) : (
              <h2 className="min-w-0 flex-1 text-lg font-semibold">{section}</h2>
            )}
            <DialogClose
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Close media library"
                  className="shrink-0 rounded-full"
                />
              }
            >
              <span aria-hidden="true" className="text-xl leading-none">
                ×
              </span>
            </DialogClose>
          </header>

          {(section === 'Images' || section === 'Stickers') && (
            <>
              {section === 'Stickers' ? (
                <p className="px-5 pb-3 text-xs text-[var(--foreground-muted)]">
                  Static images and animated GIFs work here. GIF animation is preserved
                  on the slide.
                </p>
              ) : null}
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
                {loading ? (
                  // Measured from the loaded library: the same grid, 4:3 tiles.
                  <SkeletonRegion
                    label="Loading your library…"
                    className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
                  >
                    {Array.from({ length: 8 }, (_, index) => (
                      <Skeleton key={index} className="aspect-[4/3] rounded-lg" />
                    ))}
                  </SkeletonRegion>
                ) : loadError ? (
                  <p
                    role="alert"
                    className="py-12 text-center text-sm text-[var(--foreground-muted)]"
                  >
                    Your local library could not be opened. Try again in a moment.
                  </p>
                ) : filteredAssets.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {filteredAssets.map((asset) => (
                      <MediaAssetCard
                        key={asset.assetId}
                        asset={asset}
                        onSelect={() => {
                          onSelectAsset(asset)
                          setOpen(false)
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex min-h-[360px] flex-col items-center justify-center px-8 text-center">
                    <div className="grid size-20 place-items-center rounded-3xl bg-[var(--surface-muted)] text-[var(--foreground-faint)]">
                      <Gallery size={34} weight="Outline" />
                    </div>
                    <h3 className="mt-6 text-lg font-semibold">
                      {query
                        ? 'No matching media'
                        : section === 'Stickers'
                          ? 'No stickers yet'
                          : 'Your image library is empty'}
                    </h3>
                    <p className="mt-2 max-w-sm text-sm leading-6 text-[var(--foreground-muted)]">
                      {query
                        ? 'Try a different search.'
                        : section === 'Stickers'
                          ? 'Upload a PNG for a static sticker or a GIF to keep it animated.'
                          : 'Upload an image from your device. It stays on this device and works offline.'}
                    </p>
                    {!query ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-5"
                        onClick={() => inputRef.current?.click()}
                      >
                        {section === 'Stickers'
                          ? 'Upload a sticker'
                          : 'Upload an image'}
                      </Button>
                    ) : null}
                  </div>
                )}
              </div>
            </>
          )}

          {section === 'Videos' ? (
            <EmptyIntegration
              title="Video support is coming"
              description="Video assets need their own playback and offline-storage flow. Your image library is ready to use today."
            />
          ) : null}

          {section !== 'Images' && section !== 'Videos' && section !== 'Stickers' ? (
            <EmptyIntegration
              title={`${section} is coming later`}
              description={
                INTEGRATION_COPY[section] ?? 'This media source is not connected yet.'
              }
            />
          ) : null}
        </section>
      </DialogContent>
    </Dialog>
  )
}

function MediaAssetCard({
  asset,
  onSelect,
}: {
  asset: MediaAsset
  onSelect: () => void
}) {
  const media = useAssetUrl(asset.assetId)
  const animated = ['image/gif', 'image/apng', 'image/webp'].includes(asset.mime)

  return (
    <button
      type="button"
      aria-label={`Add ${asset.name}${animated ? ', animated' : ''}`}
      onClick={onSelect}
      className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-left outline-none transition hover:border-[var(--ring)] hover:shadow-md focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
    >
      {media.state === 'ready' ? (
        <img src={media.url} alt="" className="size-full object-contain" />
      ) : (
        <div className="grid size-full place-items-center text-[var(--foreground-faint)]">
          <Gallery size={28} weight="Outline" />
        </div>
      )}
      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/65 to-transparent px-2 pb-2 pt-5 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        {asset.name}
      </span>
      {animated ? (
        <span className="absolute right-2 top-2 rounded bg-black/65 px-1.5 py-0.5 text-[9px] font-medium text-white">
          Animated
        </span>
      ) : null}
    </button>
  )
}

function EmptyIntegration({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-8 text-center">
      <div className="grid size-28 place-items-center rounded-[2rem] bg-[var(--surface-muted)] text-[var(--accent)]">
        <Gallery size={52} weight="Outline" />
      </div>
      <h3 className="mt-7 text-xl font-semibold">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-6 text-[var(--foreground-muted)]">
        {description}
      </p>
    </div>
  )
}
