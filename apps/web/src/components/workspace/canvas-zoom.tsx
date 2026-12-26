import { useHotkeys } from '@tanstack/react-hotkeys'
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
import { popupContainer } from '@/lib/popup-container'
import { Shortcut } from '@/components/ui/shortcut'

const FIT = 'Mod+0'
const ZOOM_IN = 'Mod+='
const ZOOM_OUT = 'Mod+-'

const MENU_ITEM =
  'flex cursor-default items-center justify-between gap-6 rounded px-2 py-1.5 text-xs outline-none data-highlighted:bg-surface-muted'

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
        className="flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[10px] text-foreground-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {Math.round(viewport.zoom * 100)}%
        <ChevronRight size={11} weight="Outline" className="rotate-90" aria-hidden />
      </MenuTrigger>
      <MenuContent
        container={popupContainer()}
        className="kd-pop z-50 min-w-48 rounded-md border border-border bg-surface p-1 shadow-lg outline-none"
      >
        <MenuItem value="fit" className={MENU_ITEM}>
          Fit slide
          <Shortcut hotkey={FIT} />
        </MenuItem>
        <MenuItem value="in" className={MENU_ITEM}>
          Zoom in
          <Shortcut hotkey={ZOOM_IN} />
        </MenuItem>
        <MenuItem value="out" className={MENU_ITEM}>
          Zoom out
          <Shortcut hotkey={ZOOM_OUT} />
        </MenuItem>
        <MenuSeparator className="my-1 h-px bg-border" />
        {ZOOM_PRESETS.map((level) => (
          <MenuItem key={level} value={String(level)} className={MENU_ITEM}>
            {level * 100}%
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  )
}
