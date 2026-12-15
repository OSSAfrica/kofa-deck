import { useEffect, useRef, useState, type ReactNode } from 'react'

type PanelLayer = { key: string; children: ReactNode }

export function PanelPresence({
  panelKey,
  children,
}: {
  panelKey: string
  children: ReactNode
}) {
  const current = useRef<PanelLayer>({ key: panelKey, children })
  const [outgoing, setOutgoing] = useState<PanelLayer | null>(null)

  if (current.current.key !== panelKey) {
    setOutgoing(current.current)
    current.current = { key: panelKey, children }
  } else {
    current.current.children = children
  }

  useEffect(() => {
    if (!outgoing) return
    const timeout = window.setTimeout(() => setOutgoing(null), 110)
    return () => window.clearTimeout(timeout)
  }, [outgoing])

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      {outgoing ? (
        <div
          key={outgoing.key}
          aria-hidden="true"
          inert
          className="kd-sidebar-panel absolute inset-0 flex min-h-0 flex-col"
          data-panel-phase="exit"
        >
          {outgoing.children}
        </div>
      ) : null}
      {children ? (
        <div
          key={panelKey}
          className="kd-sidebar-panel absolute inset-0 flex min-h-0 flex-col"
          data-panel-phase="enter"
        >
          {children}
        </div>
      ) : null}
    </div>
  )
}
