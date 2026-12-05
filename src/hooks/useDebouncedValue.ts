import { useEffect, useState } from 'react'

/**
 * Debounces a rapidly-changing value (guest steppers, date selection) before
 * it is allowed to spend a live-inventory API credit.
 */
export default function useDebouncedValue<T>(value: T, delayMs = 400): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}
