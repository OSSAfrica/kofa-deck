import { useEffect, useRef, useState } from 'react'

/** A slide title that enters inline rename mode on a double-click. */
export function InlineSlideTitle({
  title,
  ariaLabel,
  className,
  inputClassName,
  onActivate,
  onRename,
}: {
  title: string
  ariaLabel: string
  className: string
  inputClassName: string
  onActivate?: () => void
  onRename: (title: string | null) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(title)
  const finished = useRef(false)

  useEffect(() => {
    if (!editing) setDraft(title)
  }, [editing, title])

  const finish = (value: string | null) => {
    if (finished.current) return
    finished.current = true
    setEditing(false)
    onRename(value)
  }

  if (editing) {
    return (
      <input
        autoFocus
        aria-label={ariaLabel}
        value={draft}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={() => finish(draft)}
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Enter') {
            event.preventDefault()
            finish(draft)
          }
          if (event.key === 'Escape') {
            event.preventDefault()
            finish(null)
          }
        }}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
        className={inputClassName}
      />
    )
  }

  return (
    <button
      type="button"
      aria-label={`${ariaLabel}: ${title}. Double-click to rename.`}
      title="Double-click to rename"
      onClick={onActivate}
      onDoubleClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        finished.current = false
        setDraft(title)
        setEditing(true)
      }}
      onPointerDown={(event) => event.stopPropagation()}
      className={`block truncate bg-transparent p-0 outline-none focus-visible:ring-1 focus-visible:ring-[var(--ring)] ${className}`}
    >
      {title}
    </button>
  )
}
