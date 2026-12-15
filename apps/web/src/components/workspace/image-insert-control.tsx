'use client'

import { ImagePlus } from 'reicon-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  findNode,
  normalizeGroup,
  updateNodeDeep,
  type IllustrationAppearance,
  type PresentationDocument,
  walkNodes,
} from '@kofa/engine'
import type { IngestedImage } from '@/lib/assets/ingest'
import {
  IMAGE_ACCEPT,
  ImageIngestError,
  INGEST_FAILED_MESSAGE,
  imageFilesFrom,
  ingestImage,
} from '@/lib/assets/ingest'
import { getAssetStore } from '@/lib/assets/asset-storage'
import {
  addMediaLibraryAssets,
  announceStickerUpload,
} from '@/lib/assets/media-library'
import { createPlacedImageNode } from '@/lib/assets/image-placement'
import { Button } from '@/components/ui/button'

export type ImageDropPoint = { x: number; y: number }
export type ImportedImage = {
  fileName: string
  image: IngestedImage
  illustration?: IllustrationAppearance
  alt?: string
  icon?: boolean
}
export type ImageImportOptions = { preserveAnimation?: boolean }

/** Clipboard implementations expose image files either in `files` or `items`. */
export function clipboardImageFiles(data: DataTransfer | null): File[] {
  const files = imageFilesFrom(data)
  if (files.length > 0 || !data) return files
  return Array.from(data.items)
    .filter((item) => item.kind === 'file')
    .map((item) => item.getAsFile())
    .filter((file): file is File => !!file && file.type.startsWith('image/'))
}

/** Adds imported assets to the active slide and group, then selects them. */
export function useImageInsertion({
  documentRef,
  slideId,
  activeGroupId,
  slideSize,
  commitDocument,
  selectNodes,
}: {
  documentRef: { current: PresentationDocument }
  slideId: string
  activeGroupId: string | undefined
  slideSize: { width: number; height: number }
  commitDocument: (
    update: (current: PresentationDocument) => PresentationDocument,
  ) => boolean
  selectNodes: (ids: string[]) => void
}) {
  const onImages = useCallback(
    (imported: ImportedImage[], point: ImageDropPoint | null) => {
      const current = documentRef.current
      const currentSlide = current.slides.find((item) => item.id === slideId)
      if (!currentSlide) return

      const parentEntry = activeGroupId
        ? findNode(currentSlide.root, activeGroupId)
        : undefined
      const parent = parentEntry?.node.type === 'group' ? parentEntry.node : undefined
      const parentGroups =
        parentEntry?.node.type === 'group'
          ? [...parentEntry.parents, parentEntry.node]
          : []
      const siblings = parent?.children ?? currentSlide.root
      const startZ =
        siblings.reduce(
          (highest, node) => Math.max(highest, node.transform.zIndex),
          -1,
        ) + 1
      const imageNodes = imported.map(
        ({ fileName, image, illustration, alt, icon }, index) => {
          const node = createPlacedImageNode({
            fileName,
            image,
            id: crypto.randomUUID(),
            slideSize,
            point,
            parentGroups,
            zIndex: startZ + index,
            stackIndex: index,
          })
          return {
            ...node,
            ...(icon ? { icon: true } : {}),
            ...(illustration ? { illustration, alt: alt ?? node.alt } : {}),
          }
        },
      )

      const next = parent
        ? updateNodeDeep(current, parent.id, (node) =>
            node.type === 'group'
              ? normalizeGroup({ ...node, children: [...node.children, ...imageNodes] })
              : node,
          )
        : {
            ...current,
            slides: current.slides.map((item) =>
              item.id === currentSlide.id
                ? { ...item, root: [...item.root, ...imageNodes] }
                : item,
            ),
          }

      if (commitDocument(() => next)) selectNodes(imageNodes.map((node) => node.id))
    },
    [activeGroupId, commitDocument, documentRef, selectNodes, slideId, slideSize],
  )
  const importer = useImageImporter(onImages)
  const insertAsset = useCallback(
    (asset: {
      assetId: string
      mime: string
      natural: { width: number; height: number }
      name?: string
      illustration?: IllustrationAppearance
      alt?: string
      icon?: boolean
    }) => {
      onImages(
        [
          {
            fileName: asset.name ?? 'Image',
            image: {
              assetId: asset.assetId,
              mime: asset.mime,
              natural: asset.natural,
              created: false,
              animated: false,
            },
            illustration: asset.illustration,
            alt: asset.alt,
            icon: asset.icon,
          },
        ],
        null,
      )
    },
    [onImages],
  )
  return { ...importer, insertAsset }
}

/** Replaces one image's asset while preserving its authored box and styling. */
export function useImageReplacement({
  documentRef,
  nodeId,
  commitDocument,
}: {
  documentRef: { current: PresentationDocument }
  nodeId: string | undefined
  commitDocument: (
    update: (current: PresentationDocument) => PresentationDocument,
  ) => boolean
}) {
  const onImages = useCallback(
    (images: ImportedImage[]) => {
      const replacement = images[0]?.image
      if (!nodeId || !replacement) return

      const current = documentRef.current
      const entry = current.slides
        .flatMap((slide) => [...walkNodes(slide.root)])
        .find(({ node }) => node.id === nodeId)
      if (entry?.node.type !== 'image') return

      commitDocument((document) =>
        updateNodeDeep(document, nodeId, (node) =>
          node.type === 'image'
            ? {
                ...node,
                assetId: replacement.assetId,
                natural: replacement.natural,
                illustration: undefined,
                icon: undefined,
              }
            : node,
        ),
      )
    },
    [commitDocument, documentRef, nodeId],
  )
  return useImageImporter(onImages, 'Replaced')
}

/** Imports selected, pasted or dropped image files into the local asset store. */
export function useImageImporter(
  onImages: (images: ImportedImage[], point: ImageDropPoint | null) => void,
  successVerb = 'Added',
) {
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 5000)
    return () => window.clearTimeout(timer)
  }, [message])

  const importFiles = useCallback(
    async (
      files: readonly File[],
      point: ImageDropPoint | null = null,
      options: ImageImportOptions = {},
    ) => {
      const images = files.filter((file) => file.type.startsWith('image/'))
      if (images.length === 0) return

      setMessage('')
      const imported: ImportedImage[] = []
      let failed = 0
      let store: Awaited<ReturnType<typeof getAssetStore>>
      try {
        store = await getAssetStore()
      } catch {
        setMessage(INGEST_FAILED_MESSAGE)
        return
      }

      for (const file of images) {
        try {
          const image = await ingestImage(file, store, { ...options, name: file.name })
          imported.push({ fileName: file.name, image })
        } catch (error) {
          failed += 1
          if (!(error instanceof ImageIngestError)) {
            console.error('Could not add image', error)
          }
        }
      }

      const regularIds = imported
        .filter(({ image }) => !image.animated)
        .map(({ image }) => image.assetId)
      const stickerIds = imported
        .filter(({ image }) => image.animated)
        .map(({ image }) => image.assetId)
      try {
        await addMediaLibraryAssets(regularIds, 'image')
        await addMediaLibraryAssets(stickerIds, 'sticker')
        announceStickerUpload(stickerIds.length)
      } catch {
        // Insertion should still work if optional library indexing is unavailable.
      }

      if (imported.length > 0) onImages(imported, point)
      setMessage(
        failed > 0
          ? INGEST_FAILED_MESSAGE
          : `${successVerb} ${imported.length} image${imported.length === 1 ? '' : 's'}`,
      )
    },
    [onImages, successVerb],
  )

  return { importFiles, message }
}

/** Small toolbar control; paste and drop reuse the same importer callback. */
export function ImageInsertButton({
  onFiles,
  message,
  label = 'Image',
  multiple = true,
  variant = 'ghost',
  className,
}: {
  onFiles: (files: readonly File[]) => void
  message: string
  label?: string
  multiple?: boolean
  variant?: 'ghost' | 'outline'
  className?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size="sm"
        className={className}
        onClick={() => inputRef.current?.click()}
      >
        <ImagePlus size={16} weight="Outline" />
        {label}
      </Button>
      <input
        ref={inputRef}
        aria-label="Choose image files"
        type="file"
        accept={IMAGE_ACCEPT}
        multiple={multiple}
        className="sr-only"
        onChange={(event) => {
          onFiles(Array.from(event.currentTarget.files ?? []))
          event.currentTarget.value = ''
        }}
      />
      {message ? (
        <span
          role={message.startsWith('This image') ? 'alert' : 'status'}
          className="max-w-28 truncate text-[10px] text-foreground-muted"
          title={message}
        >
          {message}
        </span>
      ) : null}
    </>
  )
}
