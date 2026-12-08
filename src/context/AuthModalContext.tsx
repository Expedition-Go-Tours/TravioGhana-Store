import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import AuthForm from '../pages/AuthForm'

export type AuthMode = 'signin' | 'signup'

export interface OpenAuthOptions {
  /** Email step is the start for both; `signup` only pre-labels the intent. */
  mode?: AuthMode
  /** Prefill the email — checkout passes the lead traveller address. */
  email?: string
  /** Short reason the dialog appeared, e.g. the checkout gate's lead line. */
  message?: string
  /** Concrete benefits shown under the reason (checkout gate). */
  benefits?: string[]
  /** Runs after a successful sign-in, before the modal closes. */
  onSuccess?: () => void
  /** Runs when the customer dismisses the modal without signing in. */
  onClose?: () => void
}

interface AuthModalContextValue {
  openAuth: (options?: OpenAuthOptions) => void
  closeAuth: () => void
  isAuthOpen: boolean
}

const AuthModalContext = createContext<AuthModalContextValue | null>(null)

type ModalState = OpenAuthOptions & { key: number }

/**
 * App-wide auth modal bridge. Non-React code (session manager, API layer)
 * can open the same dialog through the module-level `openAuthModal`.
 */
let externalOpenAuth: ((options?: OpenAuthOptions) => void) | null = null

/** Open the sign-in / sign-up dialog over the current page. */
export function openAuthModal(options?: OpenAuthOptions) {
  externalOpenAuth?.(options)
}

export function useAuthModal(): AuthModalContextValue {
  const value = useContext(AuthModalContext)
  if (!value) throw new Error('useAuthModal must be used within AuthModalProvider')
  return value
}

/**
 * One dialog for every sign-in surface.
 *
 * The modal renders over whatever route is on screen and, on success, closes
 * in place — the customer never leaves the page they were on. The `/login`
 * route stays available for deep links (email CTAs, expired sessions from a
 * direct URL) and keeps its own return-to behaviour.
 */
export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ModalState | null>(null)
  // Latest state for the close callback, so dismissing can hand control back
  // to the caller (e.g. checkout clears a pending payment).
  const stateRef = useRef<ModalState | null>(null)
  stateRef.current = state

  const closeAuth = useCallback(() => {
    const onClose = stateRef.current?.onClose
    setState(null)
    onClose?.()
  }, [])

  const openAuth = useCallback((options: OpenAuthOptions = {}) => {
    setState((current) => ({
      ...options,
      key: (current?.key ?? 0) + 1,
    }))
  }, [])

  useEffect(() => {
    externalOpenAuth = openAuth
    return () => {
      if (externalOpenAuth === openAuth) externalOpenAuth = null
    }
  }, [openAuth])

  const value = useMemo<AuthModalContextValue>(
    () => ({ openAuth, closeAuth, isAuthOpen: state !== null }),
    [openAuth, closeAuth, state],
  )

  return (
    <AuthModalContext.Provider value={value}>
      {children}
      {state && (
        <AuthForm
          key={state.key}
          initialMode={state.mode ?? 'signin'}
          initialEmail={state.email ?? ''}
          message={state.message}
          benefits={state.benefits}
          stayOnPage
          onBack={closeAuth}
          onAuthSuccess={() => {
            // Close first so the page under the dialog is interactive when the
            // pending action (checkout payment, review, claim) resumes.
            const next = state.onSuccess
            setState(null)
            next?.()
          }}
        />
      )}
    </AuthModalContext.Provider>
  )
}
