/**
 * Resolves the API base URL every client request is built from.
 *
 * The backend mounts its routes under `/api`, so a bare origin
 * (`https://api.example.com`) is normalised to `https://api.example.com/api`.
 *
 * In `vite dev`, `resolveApiBase` returns the relative `/api` instead, and
 * Vite's dev proxy (vite.config.ts) forwards that to the real API origin.
 * Keeping localhost same-origin means development no longer depends on the
 * backend's CORS allowlist: that list only knows a fixed handful of localhost
 * ports, while Vite silently moves to 5174, 5175, … when 5173 is taken. On a
 * port the backend does not allow, every API request hangs and every
 * API-backed section (homepage tour cards included) renders empty.
 */

/** A bare origin gets the backend's `/api` mount appended. */
export function normalizeApiBase(rawBase: string): string {
  const base = String(rawBase ?? '').trim().replace(/\/+$/, '')
  if (!base) return '/api'
  if (/^https?:\/\/[^/]+$/.test(base)) return `${base}/api`
  return base
}

/**
 * The dev proxy maps `/api/*` to the configured API origin, so it can only
 * serve the standard `/api` mount. A custom path (e.g. `/api/travioghana`)
 * keeps its absolute base and bypasses the proxy.
 */
export function isProxyableApiBase(base: string): boolean {
  return base === '/api' || /^https?:\/\/[^/]+\/api$/.test(base)
}

export function resolveApiBase(rawBase: string, useDevProxy: boolean): string {
  const base = normalizeApiBase(rawBase)
  return useDevProxy && isProxyableApiBase(base) ? '/api' : base
}
