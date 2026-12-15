export function MediaEmptyIllustration({ className = '' }: { className?: string }) {
  return (
    <img
      src="/illustrations/media-empty.png"
      alt=""
      width={144}
      height={144}
      loading="lazy"
      decoding="async"
      aria-hidden="true"
      className={`size-36 object-contain ${className}`.trim()}
    />
  )
}
