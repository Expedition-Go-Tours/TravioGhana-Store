import logoSrc from '../assets/TravioGhana_Logo.svg'
import { isHolidayDecorLive } from '../lib/decemberDeals'
import './TravioLogo.css'

interface TravioLogoProps {
  /** Sizing/utility class forwarded to the wordmark <img> so every page keeps
      its existing logo dimensions. The hat scales with the wordmark. */
  className?: string
  alt?: string
}

/**
 * TravioGhana wordmark with a seasonal Santa hat perched diagonally at the
 * top-left corner of the "T".
 *
 * The hat is a decorative inline SVG overlay (no extra image request) shown
 * only during the Christmas/December Deals window (`isHolidayDecorLive`).
 * It is absolutely positioned so the logo never shifts layout, and scales in
 * percentages of the wordmark so 30/38/40px logos all get a proportional hat.
 */
export default function TravioLogo({ className = '', alt = 'Travio Ghana' }: TravioLogoProps) {
  const showHat = isHolidayDecorLive()
  return (
    <span className="travio-logo">
      <img src={logoSrc} alt={alt} className={className} />
      {showHat && (
        <svg
          className="travio-logo-hat"
          viewBox="0 0 64 48"
          aria-hidden="true"
          focusable="false"
        >
          {/* Red hat cone leaning over the letter T */}
          <path d="M9 35C12 24 23 12 42 4c4 9 7 20 12 31z" fill="#c93b2e" />
          <path d="M9 35c4-10 13-20 27-27-7 9-11 18-11 27z" fill="#a6281f" opacity="0.55" />
          {/* White fluffy brim */}
          <rect x="5" y="32" width="54" height="12" rx="6" fill="#ffffff" />
          <rect x="8" y="40.6" width="48" height="2.6" rx="1.3" fill="#dbe4df" />
          {/* Pom-pom at the tip */}
          <circle cx="46" cy="9" r="7" fill="#ffffff" />
          <circle cx="43.5" cy="6.5" r="3.4" fill="#ffffff" />
          <circle cx="45" cy="11" r="4.6" fill="#eef3f0" opacity="0.75" />
        </svg>
      )}
    </span>
  )
}
