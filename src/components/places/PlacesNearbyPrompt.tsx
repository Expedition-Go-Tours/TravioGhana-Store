import SectionHeading from '../SectionHeading'
import { useLocationSharing } from '../../hooks/useLocationSharing'
import './PlacesNearbyPrompt.css'

/**
 * The "Places Nearby" slot before the traveller shares a position.
 *
 * The API can only rank by distance when the request carries a fix, and the
 * browser's location prompt may only appear after an explicit gesture — so
 * without this the rail quietly showed a national best-of list under a
 * "Nearby" heading. Instead the slot asks for the one thing the section needs.
 */
export default function PlacesNearbyPrompt({ title }: { title?: string }) {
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
      : 'Use my location'

  const request = () => {
    void (blocked || failed ? retry() : enable())
  }

  return (
    <section className={`place-rail places-nearby${title ? '' : ' places-nearby--inline'}`}>
      {title && <SectionHeading title={title} variant="places" />}
      <div className="places-nearby__panel">
        <p className="places-nearby__copy">
          Turn on location to fill this row with the places around you — nearest
          first, not just the famous ones.
        </p>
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
