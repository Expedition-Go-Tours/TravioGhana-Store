import { useEffect, useState } from 'react'

export interface CountdownParts {
  days: number
  hours: number
  minutes: number
  seconds: number
  ended: boolean
}

/**
 * Shared live countdown to an ISO end date. Updates once per second while the
 * deadline is in the future and stops ticking once it has passed, so a mounted
 * but ended campaign banner does not keep a timer running for the rest of the
 * session.
 */
export function useCountdown(endDate: string): CountdownParts {
  const [now, setNow] = useState(() => Date.now())
  const remaining = Math.max(0, new Date(endDate).getTime() - now)
  const ended = remaining <= 0

  useEffect(() => {
    if (ended) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [ended, endDate])

  const days = Math.floor(remaining / 86_400_000)
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000)
  const minutes = Math.floor((remaining % 3_600_000) / 60_000)
  const seconds = Math.floor((remaining % 60_000) / 1000)
  return { days, hours, minutes, seconds, ended }
}

export default useCountdown
