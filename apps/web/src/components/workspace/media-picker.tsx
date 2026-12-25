'use client'

import { HelpTip } from './panels/panel-parts'
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton'
import { useAssetUrl } from '@/lib/assets/asset-context'
import { getAssetStore } from '@/lib/assets/asset-storage'
import {
  addMediaLibraryAssets,
  announceStickerUpload,
  mediaLibraryAssetIds,
  removeMediaLibraryAsset,
} from '@/lib/assets/media-library'
import {
  createStickerPackTemplate,
  ensureAssetPolishStickerPack,
  importStickerPack,
  readStickerPacks,
  saveStickerPack,
  type StickerPack,
} from '@/lib/assets/sticker-packs'
import {
  ingestImage,
  ImageIngestError,
  INGEST_FAILED_MESSAGE,
  hasImageAnimationMarkers,
  isAnimatedImage,
} from '@/lib/assets/ingest'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import Loader from 'reicon-react/icons/Loader'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/react/dialog'
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/react/alert-dialog'
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Brush,
  Camera,
  Gallery,
  Search,
  Shapes,
  Sparkles,
  Sticker,
  Trash2,
  Video,
} from 'reicon-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { IllustrationAppearance } from '@kofa/engine'
import { MediaEmptyIllustration } from './media-empty-illustration'
import { MediaBrowserSkeleton } from './media-browser-skeleton'
import { DirectionalPresence } from './directional-presence'
import { StickerUploadToast } from './sticker-upload-toast'

const IconSetBrowser = lazy(() => import('./icon-set-browser'))
const IllustrationPackBrowser = lazy(() => import('./illustration-pack-browser'))

type MediaSection =
  | 'Images'
  | 'Videos'
  | 'Unsplash'
  | 'Giphy'
  | 'Icon sets'
  | 'Brandfetch'
  | 'Stickers'
  | 'Illustrations'

type MediaAsset = {
  assetId: string
  mime: string
  width: number
  height: number
  createdAt: string
  name: string
  illustration?: IllustrationAppearance
  alt?: string
  icon?: boolean
  packId?: string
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
  'Icon sets': 'Browse and add Phosphor icons to your presentation.',
  Brandfetch: 'Find logos and brand assets for your presentation.',
}

export function MediaPicker({
  onSelectAsset,
  imageNames,
  open: controlledOpen,
  onOpenChange: onControlledOpenChange,
}: {
  onSelectAsset: (asset: MediaAsset) => void
  imageNames: ReadonlyMap<string, string>
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const open = controlledOpen ?? uncontrolledOpen
  const setOpen = onControlledOpenChange ?? setUncontrolledOpen
  const [section, setSection] = useState<MediaSection>('Images')
  const [sectionDirection, setSectionDirection] = useState<'forward' | 'backward'>(
    'forward',
  )
  const [query, setQuery] = useState('')
  const [assets, setAssets] = useState<MediaAsset[]>([])
  const [loading, setLoading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{
    done: number
    total: number
  } | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [message, setMessage] = useState('')
  const [deletingAsset, setDeletingAsset] = useState<MediaAsset | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const [isDragOverMedia, setIsDragOverMedia] = useState(false)
  const [stickerPacks, setStickerPacks] = useState<StickerPack[]>([])
  const [activeStickerGroupId, setActiveStickerGroupId] = useState<string | null>(null)
  const [stickerGroupDirection, setStickerGroupDirection] = useState<
    'forward' | 'backward'
  >('forward')
  const packInputRef = useRef<HTMLInputElement>(null)

  const sectionOrder: MediaSection[] = [
    'Images',
    'Illustrations',
    'Videos',
    'Unsplash',
    'Giphy',
    'Icon sets',
    'Brandfetch',
    'Stickers',
  ]

  useEffect(() => {
    if (!open || !['Images', 'Stickers'].includes(section)) return

    let active = true
    setLoading(true)
    setLoadError(false)
    void getAssetStore()
      .then(async (store) => {
        if (section === 'Stickers') {
          const installedAssetIds = await ensureAssetPolishStickerPack(store)
          if (installedAssetIds.length > 0)
            await addMediaLibraryAssets(installedAssetIds, 'sticker')
        }
        const currentPacks = section === 'Stickers' ? readStickerPacks() : []
        if (section === 'Stickers') setStickerPacks(currentPacks)
        const packForAsset = new Map(
          currentPacks.flatMap((pack) =>
            pack.assetIds.map((assetId) => [assetId, pack.id] as const),
          ),
        )
        const items: MediaAsset[] = []
        const recoveredStickers: string[] = []
        const stickerIds = mediaLibraryAssetIds('sticker') ?? []
        const imageIds = mediaLibraryAssetIds('image') ?? []
        const candidates =
          section === 'Stickers' ? [...stickerIds].reverse() : [...imageIds].reverse()
        for (const assetId of candidates.slice(0, 160)) {
          const asset = await store.get(assetId)
          if (!asset?.mime.startsWith('image/')) continue
          if (
            section === 'Images' &&
            hasImageAnimationMarkers(asset.bytes, asset.mime)
          ) {
            recoveredStickers.push(assetId)
            continue
          }
          if (asset.name?.startsWith('Kofa illustration · ')) continue
          items.push({
            assetId,
            mime: asset.mime,
            width: asset.width,
            height: asset.height,
            createdAt: asset.createdAt,
            name: asset.name ?? imageNames.get(assetId) ?? 'Saved image',
            ...(packForAsset.has(assetId) ? { packId: packForAsset.get(assetId) } : {}),
          })
        }
        if (recoveredStickers.length > 0) {
          await addMediaLibraryAssets(recoveredStickers, 'sticker')
          announceStickerUpload(recoveredStickers.length)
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

  const stickerGroups = useMemo(() => {
    if (section !== 'Stickers') return []
    const groupedIds = new Set<string>()
    const groups: Array<{
      id: string
      name: string
      pack: StickerPack | null
      assets: MediaAsset[]
    }> = stickerPacks
      .map((pack) => {
        const packAssets = filteredAssets.filter((asset) => asset.packId === pack.id)
        packAssets.forEach((asset) => groupedIds.add(asset.assetId))
        return { id: pack.id, name: pack.name, pack, assets: packAssets }
      })
      .filter((group) => group.assets.length > 0)
    const looseAssets = filteredAssets.filter((asset) => !groupedIds.has(asset.assetId))
    if (looseAssets.length > 0)
      groups.push({
        id: 'uploads',
        name: 'My uploads',
        pack: null,
        assets: looseAssets,
      })
    return groups.sort(
      (a, b) => Number(b.id === 'uploads') - Number(a.id === 'uploads'),
    )
  }, [filteredAssets, section, stickerPacks])

  const activeStickerGroup = stickerGroups.find(
    (group) => group.id === activeStickerGroupId,
  )

  const removeAsset = async (asset: MediaAsset) => {
    try {
      await removeMediaLibraryAsset(asset.assetId)
      setAssets((current) => current.filter((item) => item.assetId !== asset.assetId))
      setStickerPacks(readStickerPacks())
      setMessage(`${asset.name} removed from your library`)
    } catch {
      setMessage('This media could not be removed. Try again.')
    }
  }

  const importPackFile = async (file: File) => {
    setMessage('Importing sticker pack…')
    try {
      const pack = await importStickerPack(file, await getAssetStore())
      await addMediaLibraryAssets(pack.assetIds, 'sticker')
      saveStickerPack(pack)
      setStickerPacks(readStickerPacks())
      setReloadToken((token) => token + 1)
      setMessage(`Imported “${pack.name}” with ${pack.assetIds.length} stickers`)
    } catch (error) {
      setMessage(
        `This sticker pack could not be imported. ${error instanceof Error ? error.message : 'Check the ZIP and try again.'}`,
      )
    }
  }

  const downloadPackTemplate = () => {
    const url = URL.createObjectURL(createStickerPackTemplate())
    const link = document.createElement('a')
    link.href = url
    link.download = 'kofa-sticker-pack-template.zip'
    link.click()
    URL.revokeObjectURL(url)
  }

  const upload = async (files: readonly File[]) => {
    if (uploadProgress) return
    const imageFiles = files.filter((file) => file.type.startsWith('image/'))
    if (imageFiles.length === 0) return
    let imported = 0
    let failed = 0
    let animatedCount = 0
    setUploadProgress({ done: 0, total: imageFiles.length })
    try {
      const store = await getAssetStore()
      const imageIds: string[] = []
      const stickerIds: string[] = []
      for (const [index, file] of imageFiles.entries()) {
        try {
          const image = await ingestImage(file, store, {
            preserveAnimation: section === 'Stickers',
            name: file.name,
          })
          const asSticker = section === 'Stickers' || image.animated
          ;(asSticker ? stickerIds : imageIds).push(image.assetId)
          if (image.animated) animatedCount += 1
          imported += 1
        } catch (error) {
          failed += 1
          if (!(error instanceof ImageIngestError)) {
            console.error('Could not add media', error)
          }
        } finally {
          setUploadProgress({ done: index + 1, total: imageFiles.length })
        }
      }
      await addMediaLibraryAssets(imageIds, 'image')
      await addMediaLibraryAssets(stickerIds, 'sticker')
      announceStickerUpload(animatedCount)
    } catch {
      failed = Math.max(failed, imageFiles.length)
    }

    setUploadProgress(null)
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
      className={`h-9 w-full justify-between px-3 text-left text-sm font-normal ${section === name ? 'bg-surface-muted text-foreground hover:bg-surface-muted' : ''}`}
      onClick={() => {
        if (name !== section) {
          setSectionDirection(
            sectionOrder.indexOf(name) > sectionOrder.indexOf(section)
              ? 'forward'
              : 'backward',
          )
        }
        setIsDragOverMedia(false)
        dragDepth.current = 0
        setActiveStickerGroupId(null)
        setSection(name)
        setQuery('')
      }}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className={`grid size-6 shrink-0 place-items-center rounded-md ${name === 'Stickers' ? 'bg-accent text-white' : 'bg-surface-muted text-foreground-muted'}`}
        >
          <MediaSectionIcon name={name} />
        </span>
        <span className="truncate">{name}</span>
      </span>
      {soon ? (
        <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[9px] text-foreground-faint">
          Soon
        </span>
      ) : null}
    </Button>
  )

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen)
          if (!nextOpen) setActiveStickerGroupId(null)
        }}
      >
        <DialogTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className="font-medium text-foreground-muted hover:text-foreground"
            />
          }
        >
          <Gallery size={16} weight="Outline" />
          Media
        </DialogTrigger>
        <DialogBackdrop className="kd-backdrop fixed inset-0 z-[80] bg-black/25 backdrop-blur-[2px]" />
        <DialogContent className="kd-dialog fixed left-1/2 top-1/2 z-[81] grid h-[min(780px,calc(100dvh-36px))] w-[min(1120px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 grid-cols-[232px_minmax(0,1fr)] overflow-hidden rounded-2xl border border-border bg-surface text-foreground shadow-2xl outline-none">
          <DialogTitle className="sr-only">Media library</DialogTitle>
          <DialogDescription className="sr-only">
            Add images and stickers to this slide, or browse media integrations.
          </DialogDescription>

          <aside className="flex min-h-0 flex-col border-r border-border p-3">
            <p className="px-2 py-2 text-xs font-medium text-foreground-muted">
              Library
            </p>
            {sectionButton('Images')}
            {sectionButton('Illustrations')}
            {sectionButton('Videos', true)}

            <p className="mt-4 px-2 py-2 text-xs font-medium text-foreground-muted">
              Integrations
            </p>
            {INTEGRATIONS.map((name) =>
              sectionButton(name, name !== 'Stickers' && name !== 'Icon sets'),
            )}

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
              <input
                ref={packInputRef}
                type="file"
                accept=".zip,application/zip"
                className="sr-only"
                aria-label="Choose a sticker pack ZIP"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0]
                  if (file) void importPackFile(file)
                  event.currentTarget.value = ''
                }}
              />
              {section === 'Images' || section === 'Stickers' ? (
                <Button
                  type="button"
                  className="w-full"
                  disabled={uploadProgress !== null}
                  onClick={() => inputRef.current?.click()}
                >
                  <Gallery size={16} weight="Outline" />
                  {section === 'Stickers' ? 'Upload sticker' : 'Upload media'}
                </Button>
              ) : null}
              {section === 'Stickers' ? (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={message === 'Importing sticker pack…'}
                  onClick={() => packInputRef.current?.click()}
                >
                  <Sticker size={16} weight="Outline" />
                  Import sticker pack
                </Button>
              ) : null}
              {message ? (
                <p
                  role={
                    message.startsWith('This media') ||
                    message.startsWith('This sticker pack')
                      ? 'alert'
                      : 'status'
                  }
                  className="flex items-center gap-1.5 px-1 text-[10px] text-foreground-muted"
                >
                  {message === 'Importing sticker pack…' ? (
                    <Loader
                      size={13}
                      aria-hidden="true"
                      className="shrink-0 animate-spin motion-reduce:animate-none"
                    />
                  ) : null}
                  {message}
                </p>
              ) : null}
              {uploadProgress ? (
                <div
                  role="status"
                  className="space-y-1.5 px-1 text-[10px] text-foreground-muted"
                >
                  <div className="flex items-center gap-1.5">
                    <Loader
                      size={13}
                      aria-hidden="true"
                      className="shrink-0 animate-spin motion-reduce:animate-none"
                    />
                    <span>
                      Adding {uploadProgress.done} of {uploadProgress.total} files
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Adding media files"
                    aria-valuemin={0}
                    aria-valuemax={uploadProgress.total}
                    aria-valuenow={uploadProgress.done}
                    className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
                  >
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-200 ease-out motion-reduce:transition-none"
                      style={{
                        width: `${(uploadProgress.done / uploadProgress.total) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          </aside>

          <section className="flex min-h-0 flex-col">
            <header className="flex items-center gap-3 p-4 pb-3">
              {section === 'Images' ||
              section === 'Stickers' ||
              section === 'Icon sets' ||
              section === 'Illustrations' ? (
                <label className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-lg border border-border px-3 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring">
                  <Search
                    size={19}
                    weight="Outline"
                    className="shrink-0 text-foreground-muted"
                  />
                  <Input
                    aria-label={`Search ${section.toLowerCase()}`}
                    className="h-full min-w-0 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
                    placeholder={
                      section === 'Stickers'
                        ? 'Search saved stickers'
                        : section === 'Icon sets'
                          ? 'Search icons'
                          : section === 'Illustrations'
                            ? 'Search illustration packs'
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

            <DirectionalPresence
              viewKey={section}
              direction={sectionDirection}
              axis="vertical"
              className="flex-1"
            >
              <div
                className="kd-media-panel"
                onDragEnter={(event) => {
                  if (
                    !['Images', 'Stickers'].includes(section) ||
                    !event.dataTransfer.types.includes('Files')
                  )
                    return
                  event.preventDefault()
                  dragDepth.current += 1
                  setIsDragOverMedia(true)
                }}
                onDragOver={(event) => {
                  if (
                    ['Images', 'Stickers'].includes(section) &&
                    event.dataTransfer.types.includes('Files')
                  ) {
                    event.preventDefault()
                    event.dataTransfer.dropEffect = 'copy'
                  }
                }}
                onDragLeave={(event) => {
                  if (!['Images', 'Stickers'].includes(section)) return
                  dragDepth.current = Math.max(0, dragDepth.current - 1)
                  if (dragDepth.current === 0) setIsDragOverMedia(false)
                }}
                onDrop={(event) => {
                  if (!['Images', 'Stickers'].includes(section)) return
                  event.preventDefault()
                  dragDepth.current = 0
                  setIsDragOverMedia(false)
                  void upload(Array.from(event.dataTransfer.files))
                }}
              >
                {section === 'Icon sets' ? (
                  <Suspense fallback={<MediaBrowserSkeleton kind="icons" />}>
                    <IconSetBrowser
                      query={query}
                      onSelectIcon={(asset) => {
                        onSelectAsset(asset)
                        setOpen(false)
                      }}
                    />
                  </Suspense>
                ) : null}

                {section === 'Illustrations' ? (
                  <Suspense fallback={<MediaBrowserSkeleton kind="illustrations" />}>
                    <IllustrationPackBrowser
                      query={query}
                      onSelectIllustration={(asset) => {
                        onSelectAsset(asset)
                        setOpen(false)
                      }}
                    />
                  </Suspense>
                ) : null}

                {(section === 'Images' || section === 'Stickers') && (
                  <>
                    {section === 'Stickers' ? (
                      <div className="mx-5 mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-muted/50 p-3">
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1 text-xs font-semibold">
                            Create your own sticker pack
                            <HelpTip label="Sticker packs">
                              <p>
                                Put static or animated images and a manifest in a ZIP.
                                The template shows the folder layout and fields to fill
                                in.
                              </p>
                            </HelpTip>
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={downloadPackTemplate}
                        >
                          Download template
                        </Button>
                        <a
                          href="https://www.assetpolish.com/animated-icons/"
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-foreground-muted underline-offset-4 hover:text-foreground hover:underline"
                        >
                          Browse CC0 animated art
                        </a>
                      </div>
                    ) : null}
                    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
                      {loading ? (
                        // Measured from the loaded library: the same grid, 4:3 tiles.
                        <SkeletonRegion
                          label="Loading your library…"
                          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
                        >
                          {Array.from({ length: 8 }, (_, index) => (
                            <Skeleton key={index} className="aspect-4/3 rounded-lg" />
                          ))}
                        </SkeletonRegion>
                      ) : loadError ? (
                        <div className="grid min-h-full place-items-center px-8 py-10 text-center">
                          <p
                            role="alert"
                            className="max-w-sm text-sm leading-6 text-foreground-muted"
                          >
                            Your local library could not be opened. Try again in a
                            moment.
                          </p>
                        </div>
                      ) : filteredAssets.length > 0 ? (
                        section === 'Stickers' ? (
                          <DirectionalPresence
                            viewKey={activeStickerGroupId ?? 'sticker-groups'}
                            direction={stickerGroupDirection}
                            axis="horizontal"
                          >
                            <div className="kd-media-panel">
                              {activeStickerGroup ? (
                                <section
                                  aria-labelledby={`sticker-pack-${activeStickerGroup.id}`}
                                >
                                  <header className="mb-3 flex items-center gap-3">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      className="shrink-0 px-2"
                                      onClick={() => {
                                        setStickerGroupDirection('backward')
                                        setActiveStickerGroupId(null)
                                      }}
                                    >
                                      <ArrowLeft size={15} aria-hidden="true" />
                                      All stickers
                                    </Button>
                                    <h3
                                      id={`sticker-pack-${activeStickerGroup.id}`}
                                      className="min-w-0 flex-1 truncate text-sm font-semibold"
                                    >
                                      {activeStickerGroup.name}
                                      {activeStickerGroup.pack?.creator &&
                                      activeStickerGroup.pack.source ? (
                                        <a
                                          href={activeStickerGroup.pack.source}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="ml-2 inline-flex items-center gap-1 font-normal text-foreground-muted underline decoration-transparent underline-offset-4 transition hover:text-foreground hover:decoration-current"
                                        >
                                          by {activeStickerGroup.pack.creator}
                                          <ArrowUpRight size={12} aria-hidden="true" />
                                          <span className="sr-only">
                                            {' '}
                                            (opens in a new tab)
                                          </span>
                                        </a>
                                      ) : null}
                                    </h3>
                                    {activeStickerGroup.pack ? (
                                      <span className="shrink-0 rounded-md bg-surface-muted px-2 py-1 text-[10px] font-medium text-foreground-muted">
                                        {activeStickerGroup.pack.license}
                                      </span>
                                    ) : null}
                                  </header>
                                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                                    {activeStickerGroup.assets.map((asset) => (
                                      <MediaAssetCard
                                        key={asset.assetId}
                                        asset={asset}
                                        onSelect={() => {
                                          onSelectAsset(asset)
                                          setOpen(false)
                                        }}
                                        onRemove={() => setDeletingAsset(asset)}
                                      />
                                    ))}
                                  </div>
                                </section>
                              ) : (
                                <div className="space-y-6">
                                  {stickerGroups.map((group) => (
                                    <section
                                      key={group.id}
                                      aria-labelledby={`sticker-pack-${group.id}`}
                                    >
                                      <header className="mb-3 flex items-center gap-3">
                                        <h3
                                          id={`sticker-pack-${group.id}`}
                                          className="min-w-0 flex-1 truncate text-sm font-semibold"
                                        >
                                          {group.name}{' '}
                                          {group.pack?.creator && group.pack.source ? (
                                            <a
                                              href={group.pack.source}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="inline-flex items-center gap-1 font-normal text-foreground-muted underline decoration-transparent underline-offset-4 transition hover:text-foreground hover:decoration-current"
                                            >
                                              by {group.pack.creator}
                                              <ArrowUpRight
                                                size={12}
                                                aria-hidden="true"
                                              />
                                              <span className="sr-only">
                                                {' '}
                                                (opens in a new tab)
                                              </span>
                                            </a>
                                          ) : null}
                                        </h3>
                                        {group.pack ? (
                                          <span className="shrink-0 rounded-md bg-surface-muted px-2 py-1 text-[10px] font-medium text-foreground-muted">
                                            {group.pack.license}
                                          </span>
                                        ) : null}
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="sm"
                                          className="shrink-0 px-2"
                                          onClick={() => {
                                            setStickerGroupDirection('forward')
                                            setActiveStickerGroupId(group.id)
                                          }}
                                        >
                                          More
                                          <ChevronRight size={14} aria-hidden="true" />
                                        </Button>
                                      </header>
                                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                                        {group.assets.slice(0, 4).map((asset) => (
                                          <MediaAssetCard
                                            key={asset.assetId}
                                            asset={asset}
                                            onSelect={() => {
                                              onSelectAsset(asset)
                                              setOpen(false)
                                            }}
                                            onRemove={() => setDeletingAsset(asset)}
                                          />
                                        ))}
                                      </div>
                                    </section>
                                  ))}
                                </div>
                              )}
                            </div>
                          </DirectionalPresence>
                        ) : (
                          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                            {filteredAssets.map((asset) => (
                              <MediaAssetCard
                                key={asset.assetId}
                                asset={asset}
                                onSelect={() => {
                                  onSelectAsset(asset)
                                  setOpen(false)
                                }}
                                onRemove={() => setDeletingAsset(asset)}
                              />
                            ))}
                          </div>
                        )
                      ) : (
                        <div className="flex min-h-full flex-col items-center justify-center px-8 text-center">
                          {!query ? (
                            <MediaEmptyIllustration className="mb-1" />
                          ) : (
                            <div className="grid size-20 place-items-center rounded-3xl bg-surface-muted text-foreground-faint">
                              <Gallery size={34} weight="Outline" />
                            </div>
                          )}
                          <h3 className="mt-6 text-lg font-semibold">
                            {query
                              ? 'No matching media'
                              : section === 'Stickers'
                                ? 'No stickers yet'
                                : 'Your image library is empty'}
                          </h3>
                          <p className="mt-2 max-w-sm text-sm leading-6 text-foreground-muted">
                            {query
                              ? 'Try a different search.'
                              : section === 'Stickers'
                                ? 'Upload a static or animated image, or import a ZIP sticker pack with its metadata.'
                                : 'Upload an image from your device. It’s stored on this device and works offline.'}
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

                {section !== 'Images' &&
                section !== 'Illustrations' &&
                section !== 'Videos' &&
                section !== 'Stickers' &&
                section !== 'Icon sets' ? (
                  <EmptyIntegration
                    title={`${section} is coming later`}
                    description={
                      INTEGRATION_COPY[section] ??
                      'This media source is not connected yet.'
                    }
                  />
                ) : null}
                {['Images', 'Stickers'].includes(section) && isDragOverMedia ? (
                  <div className="pointer-events-none absolute inset-3 z-20 grid place-items-center rounded-xl border-2 border-dashed border-accent bg-surface/95 text-center shadow-lg">
                    <div className="space-y-2 px-6">
                      {section === 'Stickers' ? (
                        <Sticker
                          size={30}
                          weight="Outline"
                          className="mx-auto text-accent"
                        />
                      ) : (
                        <Gallery
                          size={30}
                          weight="Outline"
                          className="mx-auto text-accent"
                        />
                      )}
                      <p className="text-sm font-semibold">
                        {section === 'Stickers'
                          ? 'Drop images to add them as stickers'
                          : 'Drop images to add them'}
                      </p>
                      <p className="text-xs text-foreground-muted">
                        {section === 'Stickers'
                          ? 'Static and animated images are supported'
                          : 'Animated images are saved in Stickers'}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            </DirectionalPresence>
          </section>
        </DialogContent>
      </Dialog>
      <StickerUploadToast
        onOpenStickers={() => {
          setActiveStickerGroupId(null)
          setSection('Stickers')
          setQuery('')
          setOpen(true)
        }}
      />
      <AlertDialog
        open={deletingAsset !== null}
        onOpenChange={(open, details) => {
          const asset = deletingAsset
          if (open) return
          setDeletingAsset(null)
          if (asset && details.returnValue === 'confirm') void removeAsset(asset)
        }}
      >
        <AlertDialogBackdrop className="kd-backdrop fixed inset-0 z-[90] bg-black/30" />
        <AlertDialogContent className="kd-dialog fixed left-1/2 top-1/2 z-[91] w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border border-border bg-surface p-5 text-foreground shadow-xl">
          <div className="space-y-1.5">
            <AlertDialogTitle className="text-base font-semibold">
              Remove “{deletingAsset?.name}” from your library?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-foreground-muted">
              This removes it from your media library. Slides that already use it are
              unchanged.
            </AlertDialogDescription>
          </div>
          <div className="flex justify-end gap-2">
            <AlertDialogClose render={<Button variant="outline" />}>
              Cancel
            </AlertDialogClose>
            <AlertDialogClose
              value="confirm"
              render={<Button className="bg-accent-strong hover:bg-accent" />}
            >
              Remove from library
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function MediaAssetCard({
  asset,
  onSelect,
  onRemove,
}: {
  asset: MediaAsset
  onSelect: () => void
  onRemove: () => void
}) {
  const media = useAssetUrl(asset.assetId)
  const animated = ['image/gif', 'image/apng', 'image/webp'].includes(asset.mime)

  return (
    <div className="group relative aspect-4/3 overflow-hidden rounded-lg border border-border bg-surface-muted transition hover:border-ring hover:shadow-md">
      <button
        type="button"
        aria-label={`Add ${asset.name}${animated ? ', animated' : ''}`}
        onClick={onSelect}
        className="absolute inset-0 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {media.state === 'ready' ? (
          <img src={media.url} alt="" className="size-full object-contain" />
        ) : (
          <div className="grid size-full place-items-center text-foreground-faint">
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
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={`Remove ${asset.name} from library`}
        title="Remove from library"
        className="absolute right-2 top-2 z-10 size-8 rounded-full bg-surface/90 text-foreground opacity-0 shadow-sm transition-opacity hover:bg-surface group-hover:opacity-100 focus-visible:opacity-100"
        onClick={onRemove}
      >
        <Trash2 size={15} weight="Outline" />
      </Button>
    </div>
  )
}

function MediaSectionIcon({ name }: { name: MediaSection }) {
  const props = { size: 15, weight: 'Outline' as const }
  if (name === 'Images') return <Gallery {...props} />
  if (name === 'Illustrations') return <Brush {...props} />
  if (name === 'Videos') return <Video {...props} />
  if (name === 'Stickers') return <Sticker {...props} />
  if (name === 'Unsplash') return <Camera {...props} />
  if (name === 'Giphy') return <Sparkles {...props} />
  if (name === 'Icon sets') return <Shapes {...props} />
  if (name === 'Brandfetch')
    return <span className="text-[10px] font-black tracking-tight">Bf</span>
  return <Gallery {...props} />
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
      <MediaEmptyIllustration />
      <h3 className="mt-3 text-xl font-semibold">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-6 text-foreground-muted">
        {description}
      </p>
    </div>
  )
}
