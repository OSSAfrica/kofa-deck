import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton'

/** Layout placeholder used while the lazy media browsers load. */
export function MediaBrowserSkeleton({ kind }: { kind: 'icons' | 'illustrations' }) {
  const icons = kind === 'icons'
  return (
    <SkeletonRegion
      label={icons ? 'Loading icon sets…' : 'Loading illustration packs…'}
      className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pb-5"
    >
      <div aria-hidden="true" className="contents">
        {!icons ? (
          <div className="rounded-xl border border-border p-4">
            <Skeleton className="h-3.5 w-40 rounded" />
            <Skeleton className="mt-3 h-2.5 w-full rounded" />
            <Skeleton className="mt-2 h-2.5 w-4/5 rounded" />
          </div>
        ) : null}
        {[0, 1, 2].map((group) => (
          <div key={group} className="space-y-3">
            <div className="flex items-center gap-3">
              <Skeleton className="h-3.5 w-32 rounded" />
              <Skeleton className="h-3 w-20 rounded" />
              <Skeleton className="ml-auto h-7 w-16 rounded-md" />
            </div>
            <div
              className={
                icons
                  ? 'grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6'
                  : 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'
              }
            >
              {Array.from({ length: icons ? 6 : 4 }, (_, index) => (
                <Skeleton
                  key={index}
                  className={
                    icons ? 'aspect-square rounded-xl' : 'aspect-4/3 rounded-lg'
                  }
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </SkeletonRegion>
  )
}
