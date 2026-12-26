/**
 * Where popups that open over the resizable workspace panels render.
 *
 * Popups render in place by default. A panel's resize handle takes presses within a few
 * pixels of its line from anything inside its panel group, so a menu crossing the line
 * loses clicks there. Rendering into the body takes the popup out of the group.
 */
export function popupContainer(): Element | undefined {
  return typeof document === 'undefined' ? undefined : document.body
}
