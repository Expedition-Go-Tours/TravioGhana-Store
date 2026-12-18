/**
 * Recover shared December combo links that land on a malformed/legacy path
 * instead of letting the catch-all route render the 404 page.
 */
export function resolveComboRecovery(
  pathname: string,
  search: string,
  hash = '',
): string | null {
  let decodedPath = pathname
  try {
    decodedPath = decodeURIComponent(pathname)
  } catch {
    /* keep the raw path when it is not valid percent-encoding */
  }

  const collapsed = decodedPath.replace(/\/+/g, '/').replace(/\/+$/, '') || '/'
  if (collapsed.toLowerCase() === '/december-deals') {
    return `/december-deals${search}${hash}`
  }

  const params = new URLSearchParams(search)
  const combo = params.get('combo')
  if (combo && combo.trim()) {
    params.set('combo', combo.trim())
    return `/december-deals?${params.toString()}${hash}`
  }

  return null
}
