import { useEffect, useState } from 'react'

const EXIT_DURATION = 120

export function useDockPresence(open: boolean, exitDuration = EXIT_DURATION) {
  const [present, setPresent] = useState(open)
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    if (open) {
      setPresent(true)
      setClosing(false)
      return
    }
    if (!present) return

    setClosing(true)
    const timeout = window.setTimeout(() => {
      setPresent(false)
      setClosing(false)
    }, exitDuration)
    return () => window.clearTimeout(timeout)
  }, [open, present, exitDuration])

  return { present, closing }
}
