import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Mail } from 'lucide-react'
import { useAuthUser } from '../hooks/useAuthUser'
import { optimizedLocalSrcSet } from '../lib/image'
import newsletterImg from '../assets/travel-agents/cape-coast-castle.webp'
import './NewsletterSection.css'

// A landscape Ghana destination shot (Cape Coast Castle) for the band. `src`
// stays the unoptimized file (always resolves; dev renders it); a production
// build swaps in the Vercel image pipeline's candidate set so a 1x screen does
// not pull the full original.
const newsletterSrcSet = optimizedLocalSrcSet(newsletterImg, 1200, import.meta.env.PROD) ?? newsletterImg

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * The form owns the editable email state. The parent gives it a key derived
 * from the signed-in email, so signing in/out (or switching account) remounts
 * the form with the right initial value. A visitor's own edits survive
 * re-renders because the key only changes when the account email changes.
 */
function NewsletterForm({ initialEmail }: { initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  // The mailing-list API isn't wired up yet. A malformed address is reported
  // inline; a valid one shows a local confirmation so the success state is
  // designed rather than a browser default (wire `fetch` here when the list
  // endpoint exists).
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const value = email.trim()
    if (!EMAIL_RE.test(value)) {
      setError('Enter a valid email address — e.g. you@example.com')
      return
    }
    setError(null)
    setSubmitted(true)
  }

  if (submitted) {
    return (
      <div className="newsletter-success" role="status">
        <CheckCircle2 size={20} aria-hidden="true" />
        <span>You're in — your first email lands next month.</span>
      </div>
    )
  }

  return (
    <form className="newsletter-form" onSubmit={handleSubmit} noValidate>
      <div className={`newsletter-input-wrap${error ? ' newsletter-input-wrap--error' : ''}`}>
        <Mail className="newsletter-input-icon" size={18} aria-hidden="true" />
        <input
          type="email"
          className="newsletter-input"
          placeholder="Your email address"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            if (error) setError(null)
          }}
          aria-label="Email address"
          aria-invalid={error ? true : undefined}
          autoComplete="email"
        />
      </div>
      <button type="submit" className="newsletter-btn">
        Get travel ideas
      </button>
      {error && (
        <p className="newsletter-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

export default function NewsletterSection() {
  const user = useAuthUser()

  return (
    <section className="newsletter-section" aria-labelledby="newsletter-title">
      <div className="newsletter-container">
        <div className="newsletter-band">
          <img
            className="newsletter-band__img"
            src={newsletterImg}
            srcSet={newsletterSrcSet}
            sizes="(min-width: 1240px) 1176px, 100vw"
            alt=""
            loading="lazy"
            decoding="async"
          />
          <span className="newsletter-band__scrim" aria-hidden="true" />

          <div className="newsletter-content">
            <span className="newsletter-eyebrow">The Travio Ghana dispatch</span>
            <h2 className="newsletter-title" id="newsletter-title">
              Get a new Ghana escape every month
            </h2>
            <p className="newsletter-sub">
              We send one short email a month with new places to explore and travel tips.
            </p>

            <NewsletterForm
              key={user?.email ?? 'guest'}
              initialEmail={user?.email ?? ''}
            />

            <p className="newsletter-legal">
              Unsubscribe anytime. Read our <Link to="/privacy-policy">Privacy policy</Link>.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
