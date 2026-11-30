import { useCallback, useEffect, useRef, useState } from "react";
import type { FocusEvent, FormEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useComingSoon } from "../hooks/useComingSoon";
import {
  identifyAccount,
  signInWithGoogle,
  signInWithEmail,
  registerWithEmail,
  setAuthReturnTo,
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

/** After a successful sign-in/sign-up, honor a pending return path. */
function useAuthSuccessRedirect(onAuthSuccess?: () => void) {
  const navigate = useNavigate()
  return () => {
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

function GoogleButton({ onClick, loading }: { onClick?: () => void; loading?: boolean }) {
  const { t } = useTranslation()
  return (
    <button type="button" className="auth-social" onClick={onClick} disabled={loading}>
      {loading ? <span className="auth-spinner auth-spinner--dark" /> : <GoogleG />}
      <span>{loading ? t("auth.connecting") : t("auth.google")}</span>
    </button>
  )
}

/* --- Modal --- */

export default function AuthForm({ initialEmail = "", onBack, onAuthSuccess }: AuthFormProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const comingSoon = useComingSoon()
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)

  const [step, setStep] = useState<Step>("email")
  const [email, setEmail] = useState(initialEmail)
  const [name, setName] = useState("")
  const [password, setPassword] = useState("")
  const [notice, setNotice] = useState("")
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const handleSuccess = useAuthSuccessRedirect(onAuthSuccess)

  const close = useCallback(() => {
    if (onBack) {
      onBack()
      return
    }
    navigate("/")
  }, [onBack, navigate])

  // Lock the page behind the modal and let Escape dismiss it.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [close])

  // Pin the overlay to the visual viewport. When the on-screen keyboard opens
  // it shrinks `visualViewport`, so the sheet and the focused field stay above
  // the keyboard instead of being covered by it. This is the same technique
  // GetYourGuide-style mobile sheets rely on; `dvh` alone does not react to the
  // keyboard on iOS.
  useEffect(() => {
    const overlay = overlayRef.current
    const viewport = window.visualViewport
    if (!overlay || !viewport) return
    const sync = () => {
      overlay.style.setProperty("--auth-vv-top", `${viewport.offsetTop}px`)
      overlay.style.setProperty("--auth-vv-height", `${viewport.height}px`)
    }
    sync()
    viewport.addEventListener("resize", sync)
    viewport.addEventListener("scroll", sync)
    return () => {
      viewport.removeEventListener("resize", sync)
      viewport.removeEventListener("scroll", sync)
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

  const handleGoogle = async () => {
    if (!getAuthReturnTo()) setAuthReturnTo("/")
    setGoogleLoading(true)
    try {
      const result = await signInWithGoogle({ remember: true })
      if (result && "redirected" in result && result.redirected) return
      toast.success(t("auth.signedIn"))
      handleSuccess()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Google sign in failed")
    } finally {
      setGoogleLoading(false)
    }
  }

  const title =
    step === "password"
      ? t("auth.welcomeBack")
      : step === "signup"
        ? t("auth.createYourAccount")
        : t("auth.logInOrSignUp")

  const overlay = (
    <div
      className="auth-overlay"
      ref={overlayRef}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div
        className="auth-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        ref={dialogRef}
        onKeyDown={handleDialogKeyDown}
      >
        <button type="button" className="auth-close" onClick={close} aria-label={t("common.close")}>
          <CloseIcon />
        </button>

        <h1 className="auth-title" id="auth-title">{title}</h1>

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
            <GoogleButton onClick={handleGoogle} loading={googleLoading} />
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
      </div>
    </div>
  )

  return createPortal(overlay, document.body)
}
