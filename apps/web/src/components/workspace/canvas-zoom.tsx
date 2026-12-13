import { useFormatForDisplay, useHotkeys } from '@tanstack/react-hotkeys'
import { ChevronRight } from 'reicon-react'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/react/menu'
import {
  ZOOM_PRESETS,
  centredAt,
  fitViewport,
  stepZoom,
  type Size,
  type Viewport,
} from '@/lib/canvas/zoom'

const FIT = 'Mod+0'
const ZOOM_IN = 'Mod+='
const ZOOM_OUT = 'Mod+-'

const MENU_ITEM =
  'flex cursor-default items-center justify-between gap-6 rounded px-2 py-1.5 text-xs outline-none data-[highlighted]:bg-[var(--surface-muted)]'

/**
 * The zoom menu (Pitch-style): Fit slide, Zoom in and out, and fixed levels.
 * Its shortcuts replace the browser's own page zoom while the editor is open.
 */
export function CanvasZoomControl({
  viewport,
  stage,
  page,
  onChange,
}: {
  viewport: Viewport
  stage: Size
  page: Size
  /** `fit` is true when the slide should stay fitted as the stage resizes. */
  onChange: (viewport: Viewport, options: { fit: boolean }) => void
}) {
  const formatForDisplay = useFormatForDisplay()
  const fit = () => onChange(fitViewport(stage, page), { fit: true })
  const zoomIn = () => onChange(stepZoom(viewport, 1, stage), { fit: false })
  const zoomOut = () => onChange(stepZoom(viewport, -1, stage), { fit: false })

  useHotkeys([
    { hotkey: FIT, callback: (event) => (event.preventDefault(), fit()) },
    { hotkey: ZOOM_IN, callback: (event) => (event.preventDefault(), zoomIn()) },
    { hotkey: ZOOM_OUT, callback: (event) => (event.preventDefault(), zoomOut()) },
  ])

  const onAction = (value: unknown) => {
    if (value === 'fit') return fit()
    if (value === 'in') return zoomIn()
    if (value === 'out') return zoomOut()
    const level = Number(value)
    if (Number.isFinite(level)) onChange(centredAt(level, stage, page), { fit: false })
  }

  return (
    <Menu onAction={onAction}>
      <MenuTrigger
        aria-label={`Zoom ${Math.round(viewport.zoom * 100)}%`}
        className="flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[10px] text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
      >
        {Math.round(viewport.zoom * 100)}%
        <ChevronRight size={11} weight="Outline" className="rotate-90" aria-hidden />
      </MenuTrigger>
      <MenuContent className="z-50 min-w-48 rounded-md border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg outline-none">
        <MenuItem value="fit" className={MENU_ITEM}>
          Fit slide
          <kbd className="font-sans text-[10px] text-[var(--foreground-faint)]">
            {formatForDisplay(FIT)}
          </kbd>
        </MenuItem>
        <MenuItem value="in" className={MENU_ITEM}>
          Zoom in
          <kbd className="font-sans text-[10px] text-[var(--foreground-faint)]">
            {formatForDisplay(ZOOM_IN)}
          </kbd>
        </MenuItem>
        <MenuItem value="out" className={MENU_ITEM}>
          Zoom out
          <kbd className="font-sans text-[10px] text-[var(--foreground-faint)]">
            {formatForDisplay(ZOOM_OUT)}
          </kbd>
        </MenuItem>
        <MenuSeparator className="my-1 h-px bg-[var(--border)]" />
        {ZOOM_PRESETS.map((level) => (
          <MenuItem key={level} value={String(level)} className={MENU_ITEM}>
            {level * 100}%
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  )
}
