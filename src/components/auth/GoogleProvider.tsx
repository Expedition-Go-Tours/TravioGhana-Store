import { useEffect, type ReactNode } from 'react'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { getGoogleClientId } from '../../lib/auth'

/**
 * GIS is initialized by the library on every GoogleLogin mount, and GIS warns
 * that only the last initialization wins. We only ever use one client and one
 * set of options, so collapse the repeats: the first call goes through, later
 * identical ones are ignored. This keeps the console clean without changing
 * behaviour (the button keeps the same client).
 */
const INIT_FLAG = '__travio_gis_deduped'

function dedupeGisInitialize() {
  const w = window as Window & { [INIT_FLAG]?: boolean; google?: any }
  if (w[INIT_FLAG] || !w.google?.accounts?.id?.initialize) return
  const gsi = w.google.accounts.id
  const original = gsi.initialize.bind(gsi)
  let lastKey = ''
  gsi.initialize = (options: Record<string, unknown>) => {
    const key = JSON.stringify(options ?? {})
    if (key === lastKey) return
    lastKey = key
    original(options)
  }
  w[INIT_FLAG] = true
}

/**
 * One Google Identity Services provider for the whole app.
 *
 * GIS keeps module-level state, and every `GoogleOAuthProvider` mount calls
 * `google.accounts.id.initialize()` again — the console warned each time the
 * auth dialog opened, and only the last instance survived. Mounting the
 * provider once at the app root (rather than inside the dialog or the One Tap
 * prompt) makes that a single initialisation per page load.
 *
 * With no client ID configured (local mock auth, tests) the provider is
 * skipped so its children render normally.
 */
export default function GoogleProvider({ children }: { children: ReactNode }) {
  const clientId = getGoogleClientId()

  useEffect(() => {
    // The GIS script loads asynchronously; install the guard as soon as the
    // namespace exists, then stop polling.
    if (!clientId) return
    dedupeGisInitialize()
    const timer = window.setInterval(() => {
      dedupeGisInitialize()
      const w = window as Window & { [INIT_FLAG]?: boolean }
      if (w[INIT_FLAG]) window.clearInterval(timer)
    }, 100)
    return () => window.clearInterval(timer)
  }, [clientId])

  if (!clientId) return <>{children}</>
  return <GoogleOAuthProvider clientId={clientId}>{children}</GoogleOAuthProvider>
}
