import { useCallback, useEffect, useRef, useState } from "react";
import type { FocusEvent, FormEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import { toast } from "sonner";
import { useComingSoon } from "../hooks/useComingSoon";
import { useModalLock } from "../hooks/useModalLock";
import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import {
  identifyAccount,
  signInWithEmail,
  registerWithEmail,
  signInWithGoogleOneTap,
  signInWithGoogle,
  getGoogleClientId,
  googleOneTapSupported,
  clearAuthReturnTo,
  getAuthReturnTo,
} from "../lib/auth";
import { getSignInErrorMessage } from "../lib/signInErrors";
import "./AuthForm.css";

interface AuthFormProps {
  /** Legacy: the unified modal always starts on the email step. */
  initialMode?: "signin" | "signup";
  /** Prefill only: the guest upsell carries the address they booked with. */
  initialEmail?: string;
  /** Context line under the title, e.g. the checkout gate's reason. */
  message?: string;
  /**
   * Modal usage: after a successful sign-in the dialog closes and the page the
   * customer was on stays exactly as it was. The `/login` route leaves this
   * false so its return-to navigation still works.
   */
  stayOnPage?: boolean;
  onBack?: () => void;
  onAuthSuccess?: () => void;
}

/**
 * `email` is where every session starts (GetYourGuide-style). After the email
 * is identified the modal moves to exactly one of:
 *   password     — an existing password account
 *   signup       — no account yet
 *   google_only  — social-only account, must finish with Google
 */
type Step = "email" | "password" | "signup" | "google_only";

/* Enter/exit are a settled spring in, a short accelerate out. Only opacity and
   transform are animated, so the whole overlay stays on the compositor. */
const overlayVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.18, ease: "easeOut" } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: "easeIn" } },
};

const dialogVariants: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 360, damping: 32, mass: 0.9 },
  },
  exit: { opacity: 0, y: 12, scale: 0.99, transition: { duration: 0.16, ease: "easeIn" } },
};

/** After a successful sign-in/sign-up, honor a pending return path. */
function useAuthSuccessRedirect(onAuthSuccess?: () => void, stayOnPage = false) {
  const navigate = useNavigate()
  return () => {
    // Modal usage: the customer stays exactly where they were. Any return-to
    // left over from an earlier flow would yank them off the page, so drop it.
    if (stayOnPage) {
      clearAuthReturnTo()
      onAuthSuccess?.()
      return
    }
    const returnTo = getAuthReturnTo()
    if (returnTo) {
      clearAuthReturnTo()
      navigate(returnTo)
      return
    }
    onAuthSuccess?.()
  }
}

/* --- Icons --- */

function GoogleG() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="auth-google-g">
      <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.38-.18-2.03H12v3.86h5.38a4.61 4.61 0 0 1-2 3.03v2.5h3.23c1.89-1.74 2.99-4.3 2.99-7.36Z" />
      <path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.62-2.41l-3.23-2.5c-.9.6-2.04.96-3.39.96-2.61 0-4.83-1.77-5.62-4.15H3.05v2.58A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.38 13.9a6 6 0 0 1 0-3.8V7.52H3.05a10 10 0 0 0 0 8.96l3.33-2.58Z" />
      <path fill="#EA4335" d="M12 5.95c1.43 0 2.7.49 3.72 1.45l2.87-2.88A9.57 9.57 0 0 0 12 2a10 10 0 0 0-8.95 5.52l3.33 2.58C7.17 7.72 9.39 5.95 12 5.95Z" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z" />
      <circle cx="12" cy="12" r="2.7" />
      <path d="M4 20 20 4" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M6 6 18 18M18 6 6 18" />
    </svg>
  );
}

/* --- Fields --- */

interface FloatingFieldProps {
  id: string;
  label: string;
  type?: string;
  autoComplete?: string;
  value: string;
  onChange: (value: string) => void;
  reveal?: boolean;
}

function FloatingField({ id, label, type = "text", autoComplete, value, onChange, reveal = false }: FloatingFieldProps) {
  const { t } = useTranslation()
  const [shown, setShown] = useState(false)

  // Mobile: the keyboard opens after the tap and pushes the visual viewport up.
  // Once it has settled, keep the field the customer just tapped on screen.
  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    if (!window.matchMedia?.("(max-width: 640px)")?.matches) return
    const input = event.currentTarget
    window.setTimeout(() => {
      input.scrollIntoView({ block: "center", behavior: "smooth" })
    }, 300)
  }

  return (
    <div className={`auth-field${reveal ? " auth-field--password" : ""}`}>
      <input
        id={id}
        name={id}
        type={reveal && shown ? "text" : type}
        autoComplete={autoComplete}
        placeholder=" "
        required
        value={value}
        onFocus={handleFocus}
        onChange={(event) => onChange(event.target.value)}
      />
      <label htmlFor={id}>{label}</label>
      {reveal && (
        <button
          type="button"
          className="auth-eye"
          aria-label={shown ? t("auth.hidePassword") : t("auth.showPassword")}
          aria-pressed={shown}
          onClick={() => setShown((current) => !current)}
        >
          <EyeIcon />
        </button>
      )}
    </div>
  )
}

function GoogleButton({
  onCredential,
  onUnavailable,
}: {
  onCredential: (credential: string) => void
  onUnavailable: () => void
}) {
  const { t } = useTranslation()
  const hostRef = useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(0)
  const [gisFailed, setGisFailed] = useState(false)
  // Localhost is never in the production Google client's authorised JS origins
  // (and Vite may pick 5173/5174/5175). Use the backend redirect flow in dev so
  // Google login does not depend on a GIS iframe origin registration.
  const localDevRedirect = import.meta.env.MODE === 'development'
    && typeof window !== 'undefined'
    && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

  // GIS renders its own fixed-width iframe. Measure the slot so the button
  // matches the dialog on every screen instead of clipping on phones.
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const measure = () => {
      setWidth(Math.max(200, Math.min(400, Math.floor(host.clientWidth))))
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(host)
    return () => observer.disconnect()
  }, [])

  // GIS loads from Google's CDN. If a blocker or an unauthorised origin stops
  // it, swap to the plain button so the dialog never shows an empty slot.
  useEffect(() => {
    if (!googleOneTapSupported() || gisFailed) return
    const host = hostRef.current
    if (!host) return
    const timer = window.setTimeout(() => {
      if (!host.querySelector("iframe")) setGisFailed(true)
    }, 5000)
    return () => window.clearTimeout(timer)
  }, [gisFailed])

  if (!googleOneTapSupported() || gisFailed || localDevRedirect) {
    // Backend provider without a client ID (local dev, some environments):
    // keep the affordance so the layout is honest, but explain instead of
    // silently doing nothing. In local dev the redirect flow also bypasses
    // GIS origin registration.
    return (
      <button type="button" className="auth-social" onClick={onUnavailable}>
        <GoogleG />
        <span>{t("auth.google")}</span>
      </button>
    )
  }

  return (
    <div className="auth-social-google" ref={hostRef}>
      {width > 0 && (
        <GoogleOAuthProvider clientId={getGoogleClientId()}>
          <GoogleLogin
            onSuccess={(response) => {
              if (response?.credential) onCredential(response.credential)
              else onUnavailable()
            }}
            onError={onUnavailable}
            shape="pill"
            theme="outline"
            size="large"
            text="continue_with"
            logo_alignment="left"
            width={String(width)}
          />
        </GoogleOAuthProvider>
      )}
    </div>
  )
}

/* --- Modal --- */

export default function AuthForm({
  initialEmail = "",
  message = "",
  stayOnPage = false,
  onBack,
  onAuthSuccess,
}: AuthFormProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const comingSoon = useComingSoon()
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)

  const [step, setStep] = useState<Step>("email")
  const [email, setEmail] = useState(initialEmail)
  const [name, setName] = useState("")
  const [password, setPassword] = useState("")
  const [notice, setNotice] = useState(() => {
    if (typeof window === "undefined") return ""
    return new URLSearchParams(window.location.search).get("error") || ""
  })
  const [loading, setLoading] = useState(false)
  const handleSuccess = useAuthSuccessRedirect(onAuthSuccess, stayOnPage)

  // Closing is staged so the exit animation plays before the parent unmounts
  // the modal. The lock (Lenis + html/body overflow + scrollbar compensation)
  // stays held until that unmount, so the page never scrolls mid-exit.
  const [closing, setClosing] = useState(false)
  const requestClose = useCallback(() => setClosing(true), [])

  useModalLock({ onEscape: requestClose })

  const handleExitComplete = useCallback(() => {
    if (onBack) {
      onBack()
      return
    }
    navigate("/")
  }, [onBack, navigate])

  // Pin the overlay to the visual viewport. When the on-screen keyboard opens
  // it shrinks `visualViewport`, so the sheet and the focused field stay above
  // the keyboard instead of being covered by it. The resize/scroll events fire
  // in bursts on iOS, so coalesce them into one rAF and write only on change —
  // otherwise every event re-lays-out the whole sheet mid-animation.
  useEffect(() => {
    const overlay = overlayRef.current
    const viewport = window.visualViewport
    if (!overlay || !viewport) return

    let frame = 0
    let lastTop = -1
    let lastHeight = -1

    const sync = () => {
      frame = 0
      const top = Math.round(viewport.offsetTop)
      const height = Math.round(viewport.height)
      if (top === lastTop && height === lastHeight) return
      lastTop = top
      lastHeight = height
      overlay.style.setProperty("--auth-vv-top", `${top}px`)
      overlay.style.setProperty("--auth-vv-height", `${height}px`)
    }
    const schedule = () => {
      if (frame) return
      frame = window.requestAnimationFrame(sync)
    }

    sync()
    viewport.addEventListener("resize", schedule)
    viewport.addEventListener("scroll", schedule)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      viewport.removeEventListener("resize", schedule)
      viewport.removeEventListener("scroll", schedule)
    }
  }, [])

  // Move focus into the step that just appeared (never straight to the X).
  // Mobile is deliberately excluded: autofocus would pop the keyboard over the
  // sheet before the customer has chosen a field.
  useEffect(() => {
    if (window.matchMedia?.("(max-width: 640px)")?.matches) return
    const input = dialogRef.current?.querySelector<HTMLInputElement>("input")
    const target = input ?? dialogRef.current?.querySelector<HTMLButtonElement>(".auth-close")
    target?.focus({ preventScroll: true })
  }, [step])

  // Keep Tab inside the dialog while it is open.
  const handleDialogKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !dialogRef.current) return
    const nodes = dialogRef.current.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )
    if (nodes.length === 0) return
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const backToEmail = () => {
    setStep("email")
    setName("")
    setPassword("")
    setNotice("")
  }

  const handleIdentify = async (event: FormEvent) => {
    event.preventDefault()
    setNotice("")
    setLoading(true)
    try {
      const state = await identifyAccount(email)
      setStep(state === "new" ? "signup" : state)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("auth.signInFailed"))
    } finally {
      setLoading(false)
    }
  }

  const handlePassword = async (event: FormEvent) => {
    event.preventDefault()
    setNotice("")
    setLoading(true)
    try {
      await signInWithEmail(email, password, { remember: true })
      toast.success(t("auth.signedIn"))
      handleSuccess()
    } catch (error) {
      setNotice(getSignInErrorMessage(error, t("auth.signInFailed")))
    } finally {
      setLoading(false)
    }
  }

  const handleSignup = async (event: FormEvent) => {
    event.preventDefault()
    setNotice("")
    if (password.length < 8) {
      setNotice(t("auth.passwordMinLength"))
      return
    }
    setLoading(true)
    try {
      await registerWithEmail(name, email, password)
      toast.success(`${t("auth.signedUpSuccess")}. ${t("auth.verifyEmailSent")}`)
      handleSuccess()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("auth.registerFailed"))
    } finally {
      setLoading(false)
    }
  }

  const handleGoogle = async (credential: string) => {
    try {
      await signInWithGoogleOneTap(credential, { remember: true })
      toast.success(t("auth.signedIn"))
      handleSuccess()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Google sign in failed")
    }
  }

  const handleGoogleUnavailable = () => {
    // GIS can be blocked by an unauthorised JS origin, a third-party-cookie
    // policy or an extension. The backend redirect flow uses the OAuth
    // callback instead of the GIS popup, so it still works in those cases.
    void signInWithGoogle({ remember: true }).catch((error) => {
      toast.error(error instanceof Error ? error.message : "Google sign in failed")
    })
  }

  const title =
    step === "password"
      ? t("auth.welcomeBack")
      : step === "signup"
        ? t("auth.createYourAccount")
        : t("auth.logInOrSignUp")

  const overlay = (
    <motion.div
      key="auth-modal"
      className="auth-overlay"
      ref={overlayRef}
      variants={overlayVariants}
      initial="hidden"
      animate="show"
      exit="exit"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <motion.div
        className="auth-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        ref={dialogRef}
        data-lenis-prevent
        variants={dialogVariants}
        initial="hidden"
        animate="show"
        exit="exit"
        onKeyDown={handleDialogKeyDown}
      >
        <button type="button" className="auth-close" onClick={requestClose} aria-label={t("common.close")}>
          <CloseIcon />
        </button>

        <h1 className="auth-title" id="auth-title">{title}</h1>
        {message && (step === "email" || step === "signup") && (
          <p className="auth-promo">{message}</p>
        )}

        {step === "email" && (
          <form className="auth-form" onSubmit={handleIdentify}>
            <FloatingField
              id="auth-email"
              label={t("auth.emailAddress")}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(value) => {
                setEmail(value)
                setNotice("")
              }}
            />
            <button type="submit" className="auth-primary" disabled={loading}>
              {loading ? (
                <>
                  <span className="auth-spinner auth-spinner--dark" />
                  {t("auth.connecting")}
                </>
              ) : (
                t("auth.continueWithEmail")
              )}
            </button>
          </form>
        )}

        {step === "password" && (
          <>
            <p className="auth-account">{email}</p>
            <form className="auth-form" onSubmit={handlePassword}>
              <FloatingField
                id="auth-password"
                label={t("auth.password")}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(value) => {
                  setPassword(value)
                  setNotice("")
                }}
                reveal
              />
              <button type="submit" className="auth-primary" disabled={loading}>
                {loading ? (
                  <>
                    <span className="auth-spinner auth-spinner--dark" />
                    {t("auth.signingIn")}
                  </>
                ) : (
                  t("auth.continue")
                )}
              </button>
            </form>
            <button
              type="button"
              className="auth-link"
              onClick={(event) => event.preventDefault()}
              {...comingSoon}
            >
              {t("auth.forgotPassword")}
            </button>
          </>
        )}

        {step === "signup" && (
          <>
            <p className="auth-account">{email}</p>
            <form className="auth-form" onSubmit={handleSignup}>
              <FloatingField
                id="auth-name"
                label={t("auth.fullName")}
                autoComplete="name"
                value={name}
                onChange={(value) => {
                  setName(value)
                  setNotice("")
                }}
              />
              <FloatingField
                id="auth-new-password"
                label={t("auth.password")}
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(value) => {
                  setPassword(value)
                  setNotice("")
                }}
                reveal
              />
              <button type="submit" className="auth-primary" disabled={loading}>
                {loading ? (
                  <>
                    <span className="auth-spinner auth-spinner--dark" />
                    {t("auth.creatingAccount")}
                  </>
                ) : (
                  t("auth.createAccount")
                )}
              </button>
            </form>
          </>
        )}

        {step === "google_only" && (
          <p className="auth-account auth-account--notice">{t("auth.accountUsesGoogle")}</p>
        )}

        {(step === "email" || step === "google_only") && (
          <>
            {step === "email" && (
              <div className="auth-or"><span>{t("auth.or")}</span></div>
            )}
            <GoogleButton onCredential={handleGoogle} onUnavailable={handleGoogleUnavailable} />
          </>
        )}

        {step !== "email" && (
          <button type="button" className="auth-back" onClick={backToEmail}>
            {t("auth.useDifferentEmail")}
          </button>
        )}

        {notice && (
          <p className="auth-notice" role="status" aria-live="polite">{notice}</p>
        )}

        <p className="auth-legal">
          {t("auth.legalPrefix")}{" "}
          <Link to="/terms-and-conditions" target="_blank" rel="noreferrer">
            {t("footer.termsConditions")}
          </Link>.{" "}
          {t("auth.legalSee")}{" "}
          <Link to="/privacy-policy" target="_blank" rel="noreferrer">
            {t("footer.privacyPolicy")}
          </Link>.
        </p>
      </motion.div>
    </motion.div>
  )

  return createPortal(
    <AnimatePresence onExitComplete={handleExitComplete}>
      {!closing && overlay}
    </AnimatePresence>,
    document.body,
  )
}
