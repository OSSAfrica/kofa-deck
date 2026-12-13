'use client'

import { ImagePlus } from 'reicon-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  findNode,
  normalizeGroup,
  updateNodeDeep,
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
import { createPlacedImageNode } from '@/lib/assets/image-placement'
import { Button } from '@/components/ui/button'

export type ImageDropPoint = { x: number; y: number }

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
    (
      imported: { file: File; image: IngestedImage }[],
      point: ImageDropPoint | null,
    ) => {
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
      const imageNodes = imported.map(({ file, image }, index) =>
        createPlacedImageNode({
          fileName: file.name,
          image,
          id: crypto.randomUUID(),
          slideSize,
          point,
          parentGroups,
          zIndex: startZ + index,
          stackIndex: index,
        }),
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
  return useImageImporter(onImages)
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
    (images: { file: File; image: IngestedImage }[]) => {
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
  onImages: (
    images: { file: File; image: IngestedImage }[],
    point: ImageDropPoint | null,
  ) => void,
  successVerb = 'Added',
) {
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 5000)
    return () => window.clearTimeout(timer)
  }, [message])

  const importFiles = useCallback(
    async (files: readonly File[], point: ImageDropPoint | null = null) => {
      const images = files.filter((file) => file.type.startsWith('image/'))
      if (images.length === 0) return

      setMessage('')
      const imported: { file: File; image: IngestedImage }[] = []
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
          const image = await ingestImage(file, store)
          imported.push({ file, image })
        } catch (error) {
          failed += 1
          if (!(error instanceof ImageIngestError)) {
            console.error('Could not add image', error)
          }
        }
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
          className="max-w-28 truncate text-[10px] text-[var(--foreground-muted)]"
          title={message}
        >
          {message}
        </span>
      ) : null}
    </>
  )
}
