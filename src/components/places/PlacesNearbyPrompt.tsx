import SectionHeading from '../SectionHeading'
import { useLocationSharing } from '../../hooks/useLocationSharing'
import './PlacesNearbyPrompt.css'

interface PlacesNearbyPromptProps {
  /** Renders the "Places Nearby" heading (the standalone slot, not the rail). */
  title?: string
  /**
   * Set when a city-level guess already fills the rail. The bar then offers the
   * exact position instead of asking for one at all.
   */
  approximate?: string | null
}

/**
 * The location bar for the "Places Nearby" section.
 *
 * Two states. With no position at all it stands in for the rail and asks for
 * the one thing the section needs — the browser's location prompt may only
 * follow a user gesture, so this button is the gesture. With a network-level
 * guess in hand the rail is already filled; this becomes a one-line offer to
 * sharpen it from "around Accra" to the traveller's actual position.
 */
export default function PlacesNearbyPrompt({ title, approximate }: PlacesNearbyPromptProps) {
  const { status, permission, enable, retry } = useLocationSharing()

  const unsupported = status === 'unsupported' || permission === 'unsupported'
  const blocked = status === 'denied' || permission === 'denied'
  const requesting = status === 'requesting'
  const failed = status === 'error'

  const note = unsupported
    ? 'This device can’t share a location, so this row stays empty.'
    : blocked
      ? 'Your browser is blocking location for this site. Allow it in the address bar, then try again.'
      : failed
        ? 'We couldn’t get your position just now. Try once more.'
        : null

  const label = requesting
    ? 'Finding your location…'
    : blocked || failed
      ? 'Try again'
      : approximate
        ? 'Use my exact location'
        : 'Use my location'

  const copy = approximate
    ? `These are the places around ${approximate}, roughly — your network’s idea of where you are.`
    : 'Turn on location to fill this row with the places around you — nearest first, not just the famous ones.'

  const request = () => {
    void (blocked || failed ? retry() : enable())
  }

  return (
    <section className={`place-rail places-nearby${title ? '' : ' places-nearby--inline'}`}>
      {title && <SectionHeading title={title} variant="places" />}
      <div className="places-nearby__panel">
        <p className="places-nearby__copy">{copy}</p>
        {!unsupported && (
          <button
            type="button"
            className="places-nearby__action"
            onClick={request}
            disabled={requesting}
          >
            {label}
          </button>
        )}
        {note && (
          <p className="places-nearby__note" role="status">
            {note}
          </p>
        )}
      </div>
    </section>
  )
}
