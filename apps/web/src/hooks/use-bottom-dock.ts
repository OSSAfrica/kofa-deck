import { useEffect, useRef, type RefObject } from 'react'

const heights = new Map<symbol, number>()

function syncBottomDock() {
  const style = document.documentElement.style
  if (heights.size === 0) {
    style.removeProperty('--bottom-dock')
    return
  }
  style.setProperty('--bottom-dock', `${Math.max(...heights.values())}px`)
}

/** Publishes the tallest open bottom dock so fixed editor controls clear it. */
export function useBottomDock<T extends HTMLElement>(
  ref: RefObject<T | null>,
  enabled = true,
) {
  const token = useRef(Symbol('bottom-dock'))

  useEffect(() => {
    const element = ref.current
    if (!enabled || !element) return
    const update = () => {
      heights.set(token.current, element.offsetHeight)
      syncBottomDock()
    }
    const observer = new ResizeObserver(update)
    observer.observe(element)
    update()
    return () => {
      observer.disconnect()
      heights.delete(token.current)
      syncBottomDock()
    }
  }, [enabled, ref])
}
