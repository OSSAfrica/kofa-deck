import { useEffect, useRef, useState, type ReactNode } from 'react'

type Direction = 'forward' | 'backward'
type Axis = 'horizontal' | 'vertical'
type Phase = 'prepare' | 'run'

type PreviousView = {
  viewKey: string
  children: ReactNode
}

type TransitionView = {
  viewKey: string
  previousKey: string
  children: ReactNode
  phase: Phase
}

export function DirectionalPresence({
  viewKey,
  direction,
  axis,
  className,
  children,
}: {
  viewKey: string
  direction: Direction
  axis: Axis
  className?: string
  children: ReactNode
}) {
  const previousView = useRef<PreviousView>({ viewKey, children })
  const [transition, setTransition] = useState<TransitionView | null>(null)

  if (previousView.current.viewKey !== viewKey) {
    const previous = previousView.current
    previousView.current = { viewKey, children }
    setTransition({
      viewKey,
      previousKey: previous.viewKey,
      children: previous.children,
      phase: 'prepare',
    })
  } else {
    previousView.current = { viewKey, children }
  }

  useEffect(() => {
    if (!transition) return

    if (transition.phase === 'prepare') {
      const frame = requestAnimationFrame(() => {
        setTransition((current) =>
          current?.viewKey === transition.viewKey
            ? { ...current, phase: 'run' }
            : current,
        )
      })
      return () => cancelAnimationFrame(frame)
    }

    const timeout = window.setTimeout(
      () => {
        setTransition((current) =>
          current?.viewKey === transition.viewKey ? null : current,
        )
      },
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240,
    )
    return () => window.clearTimeout(timeout)
  }, [transition])

  const incomingPanel = (
    <div key={viewKey} className="kd-directional-presence-panel" data-panel="incoming">
      {children}
    </div>
  )
  const outgoingPanel = transition ? (
    <div
      key={transition.previousKey}
      className="kd-directional-presence-panel"
      data-panel="outgoing"
      inert
      aria-hidden="true"
    >
      {transition.children}
    </div>
  ) : null

  return (
    <div
      className={`kd-directional-presence ${className ?? ''}`}
      data-axis={axis}
      data-direction={direction}
      data-phase={transition?.phase}
    >
      <div className="kd-directional-presence-track">
        {direction === 'forward' ? (
          <>
            {outgoingPanel}
            {incomingPanel}
          </>
        ) : (
          <>
            {transition ? incomingPanel : null}
            {outgoingPanel}
            {!transition ? incomingPanel : null}
          </>
        )}
      </div>
    </div>
  )
}
