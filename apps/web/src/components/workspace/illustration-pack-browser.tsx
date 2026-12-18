import { useState } from 'react'
import { MoreDetails } from './panels/panel-parts'
import { ArrowLeft, ArrowUpRight } from 'reicon-react'
import Loader from 'reicon-react/icons/Loader'
import { Button } from '@/components/ui/button'
import { DirectionalPresence } from './directional-presence'
import { getAssetStore } from '@/lib/assets/asset-storage'
import packData from '@/lib/illustrations/packs.json'

type Artwork = { id: string; name: string; src: string }
type IllustrationSet = {
  id: string
  name: string
  folder: string
  artworks: Artwork[]
}
type IllustrationPack = {
  id: string
  name: string
  artist: string
  description: string
  source: string
  license: string
  licenseUrl: string
  sets: IllustrationSet[]
}

const PACKS = packData as IllustrationPack[]

export default function IllustrationPackBrowser({
  query,
  onSelectIllustration,
}: {
  query: string
  onSelectIllustration: (asset: {
    assetId: string
    mime: string
    width: number
    height: number
    createdAt: string
    name: string
    alt: string
  }) => void
}) {
  const [selectedSetId, setSelectedSetId] = useState<string | null>(null)
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward')
  const [addingId, setAddingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const normalizedQuery = query.trim().toLocaleLowerCase()

  const selectedSet = PACKS.flatMap((pack) =>
    pack.sets.map((set) => ({ pack, set })),
  ).find(({ set }) => set.id === selectedSetId)

  const addArtwork = async (pack: IllustrationPack, artwork: Artwork) => {
    setAddingId(artwork.id)
    setError('')
    try {
      const response = await fetch(artwork.src)
      if (!response.ok) throw new Error('Illustration unavailable')
      const bytes = new Uint8Array(await response.arrayBuffer())
      const svg = new TextDecoder().decode(bytes)
      const { width, height } = svgDimensions(svg)
      const name = `${artwork.name} · ${pack.name}`
      const stored = await (
        await getAssetStore()
      ).put(bytes, {
        mime: 'image/svg+xml',
        width,
        height,
        name,
      })
      onSelectIllustration({
        assetId: stored.assetId,
        mime: 'image/svg+xml',
        width,
        height,
        createdAt: new Date().toISOString(),
        name,
        alt: `${artwork.name}, illustration by ${pack.artist}`,
      })
    } catch {
      setError('This illustration could not be added. Try again.')
    } finally {
      setAddingId(null)
    }
  }

  const matches = (artwork: Artwork) =>
    !normalizedQuery || artwork.name.toLocaleLowerCase().includes(normalizedQuery)

  const selectedArtworks = selectedSet
    ? selectedSet.set.artworks.filter(
        (artwork) =>
          !normalizedQuery ||
          `${selectedSet.pack.name} ${selectedSet.set.name}`
            .toLocaleLowerCase()
            .includes(normalizedQuery) ||
          matches(artwork),
      )
    : []
  const visibleSets: { pack: IllustrationPack; set: IllustrationSet }[] = selectedSet
    ? []
    : PACKS.flatMap((pack) =>
        pack.sets
          .filter(
            (set) =>
              !normalizedQuery ||
              `${pack.name} ${pack.artist} ${set.name}`
                .toLocaleLowerCase()
                .includes(normalizedQuery) ||
              set.artworks.some(matches),
          )
          .map((set) => ({ pack, set })),
      )

  const packGroups = PACKS.map((pack) => ({
    pack,
    sets: visibleSets.filter((entry) => entry.pack.id === pack.id),
  })).filter((group) => group.sets.length > 0)

  return (
    <DirectionalPresence
      viewKey={selectedSetId ?? 'all-packs'}
      direction={direction}
      axis="horizontal"
      className="flex min-h-0 flex-1"
    >
      <section className="kd-media-panel">
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          <div className="mb-5 rounded-xl border border-accent/20 bg-accent/5 p-4">
            <p className="text-sm font-semibold">Open illustration packs</p>
            <p className="mt-1 text-xs leading-5 text-foreground-muted">
              Free to use and modify (CC0).
            </p>
            <div className="mt-2">
              <MoreDetails label="About these licenses">
                <p>
                  These selected collections are published under CC0. You can use and
                  modify them freely; Kofa shows the artists and source links for
                  provenance.
                </p>
                <p>Review the source license before using other packs.</p>
              </MoreDetails>
            </div>
          </div>

          {selectedSet ? (
            <div className="mb-4 flex items-center gap-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="shrink-0 px-2"
                onClick={() => {
                  setDirection('backward')
                  setSelectedSetId(null)
                }}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                All packs
              </Button>
              <h3 className="min-w-0 flex-1 truncate text-sm font-semibold">
                {selectedSet.set.name}{' '}
                <a
                  href={selectedSet.pack.source}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-normal text-foreground-muted underline decoration-transparent underline-offset-4 transition hover:text-foreground hover:decoration-current"
                >
                  by {selectedSet.pack.artist}
                  <ArrowUpRight size={12} aria-hidden="true" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </h3>
            </div>
          ) : null}

          {selectedSet ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {selectedArtworks.map((artwork) => (
                <ArtworkCard
                  key={artwork.id}
                  artwork={artwork}
                  disabled={addingId !== null}
                  busy={addingId === artwork.id}
                  onSelect={() => void addArtwork(selectedSet.pack, artwork)}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-7">
              {packGroups.map(({ pack, sets: groupSets }) => (
                <section key={pack.id} aria-labelledby={`illustration-pack-${pack.id}`}>
                  <header className="mb-3 flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <h3
                        id={`illustration-pack-${pack.id}`}
                        className="text-sm font-semibold"
                      >
                        {pack.name}{' '}
                        <a
                          href={pack.source}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-normal text-foreground-muted underline decoration-transparent underline-offset-4 transition hover:text-foreground hover:decoration-current"
                        >
                          by {pack.artist}
                          <ArrowUpRight size={12} aria-hidden="true" />
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      </h3>
                      <p className="mt-1 text-xs text-foreground-muted">
                        {pack.description}
                      </p>
                    </div>
                    <span className="rounded-md bg-surface-muted px-2 py-1 text-[10px] font-medium text-foreground-muted">
                      {pack.license}
                    </span>
                  </header>
                  {groupSets.map(({ set }) => {
                    const artworks = set.artworks.filter(matches)
                    return (
                      <div
                        key={set.id}
                        className="mb-4 rounded-xl border border-border bg-background p-3"
                      >
                        <div className="mb-3 flex items-center gap-3">
                          <h4 className="min-w-0 flex-1 truncate text-xs font-semibold">
                            {set.name}
                            <span className="ml-2 font-normal text-foreground-muted">
                              {set.artworks.length} illustrations
                            </span>
                          </h4>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="shrink-0 px-2"
                            onClick={() => {
                              setDirection('forward')
                              setSelectedSetId(set.id)
                            }}
                          >
                            More <ArrowUpRight size={14} aria-hidden="true" />
                          </Button>
                        </div>
                        {artworks.length ? (
                          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                            {artworks.slice(0, 6).map((artwork) => (
                              <ArtworkCard
                                key={artwork.id}
                                artwork={artwork}
                                disabled={addingId !== null}
                                busy={addingId === artwork.id}
                                onSelect={() => void addArtwork(pack, artwork)}
                              />
                            ))}
                          </div>
                        ) : (
                          <p className="py-5 text-center text-xs text-foreground-muted">
                            No illustrations match “{query}”.
                          </p>
                        )}
                      </div>
                    )
                  })}
                  <p className="text-[10px] text-foreground-muted">
                    <a
                      href={pack.source}
                      target="_blank"
                      rel="noreferrer"
                      className="underline-offset-4 hover:text-foreground hover:underline"
                    >
                      Source: {pack.name}
                    </a>
                    {' · '}
                    <a
                      href={pack.licenseUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline-offset-4 hover:text-foreground hover:underline"
                    >
                      License
                    </a>
                  </p>
                </section>
              ))}
              {normalizedQuery && packGroups.length === 0 ? (
                <p className="py-12 text-center text-sm text-foreground-muted">
                  No illustrations match “{query}”.
                </p>
              ) : null}
            </div>
          )}

          {addingId ? (
            <p
              role="status"
              className="flex items-center justify-center gap-2 py-3 text-xs text-foreground-muted"
            >
              <Loader
                size={15}
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
              Adding illustration…
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="py-3 text-center text-xs text-accent-text">
              {error}
            </p>
          ) : null}
        </div>
      </section>
    </DirectionalPresence>
  )
}

function ArtworkCard({
  artwork,
  disabled,
  busy,
  onSelect,
}: {
  artwork: Artwork
  disabled: boolean
  busy: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      aria-label={`Add ${artwork.name} illustration`}
      title={artwork.name}
      disabled={disabled}
      onClick={onSelect}
      className="group grid aspect-square min-w-0 grid-rows-[1fr_auto] place-items-center overflow-hidden rounded-lg border border-border bg-surface p-2 text-foreground transition hover:border-ring hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60"
    >
      <span className="grid size-full min-h-0 place-items-center overflow-hidden rounded-md bg-[#f3f0e7] p-1">
        <img
          src={artwork.src}
          alt=""
          loading="lazy"
          className="size-full min-h-0 object-contain"
        />
      </span>
      <span className="mt-1 max-w-full truncate text-[10px] leading-4 text-foreground-muted">
        {busy ? (
          <span className="inline-flex items-center gap-1">
            <Loader
              size={12}
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
            Adding…
          </span>
        ) : (
          artwork.name
        )}
      </span>
    </button>
  )
}

function svgDimensions(svg: string) {
  const viewBox = svg.match(/\bviewBox\s*=\s*["']([^"']+)["']/i)?.[1]
  const values = viewBox
    ?.trim()
    .split(/[\s,]+/)
    .map(Number)
  if (values && values.length === 4 && values[2] > 0 && values[3] > 0) {
    return { width: Math.ceil(values[2]), height: Math.ceil(values[3]) }
  }
  return { width: 960, height: 720 }
}
