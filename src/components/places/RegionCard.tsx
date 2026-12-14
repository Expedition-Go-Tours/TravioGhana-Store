import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import OptimizedImage from '../shared/OptimizedImage'
import { trackPlaceFilter } from '../../lib/analytics'
import { regionImage } from '../../lib/ghanaRegionImages'
import type { PlaceRegionSummary } from '../../hooks/usePlaces'
import './RegionCard.css'

/**
 * One destination tile for the "Explore Ghana by Region" rail: a photo-first
 * card with a shared bottom scrim (so white text reads over any photo), a count
 * pill at a fixed top-left inset and the region name + one context line at the
 * bottom — the GetYourGuide/Airbnb placement rhythm that reads as polished. The
 * arrow slides in on hover. Sized to fill a `PlaceRail` grid cell.
 */
export default function RegionCard({ region }: { region: PlaceRegionSummary }) {
  const places = `${region.count} ${region.count === 1 ? 'place' : 'places'}`
  const context = (region.topPlaces?.length ? region.topPlaces : region.topPlace ? [region.topPlace] : [])
    .slice(0, 2)
    .join(' · ')
  const image = regionImage(region.name) || region.image

  return (
    <Link
      to={`/places?region=${encodeURIComponent(region.name)}`}
      className="region-card"
      aria-label={`Explore the ${region.name} region — ${places}`}
      onClick={() => trackPlaceFilter({ region: region.name })}
    >
      <div className="region-card__media">
        {image ? (
          <OptimizedImage
            src={image}
            alt=""
            width={320}
            height={240}
            fit="crop"
            gravity="auto"
            sizes="(max-width: 530px) 70vw, (max-width: 730px) 45vw, 240px"
            loading="lazy"
          />
        ) : (
          <span className="region-card__fallback" aria-hidden="true" />
        )}
      </div>

      <span className="region-card__scrim" aria-hidden="true" />
      <span className="region-card__pill">{places}</span>

      <div className="region-card__foot">
        <h3 className="region-card__name">{region.name}</h3>
        {context && <p className="region-card__meta">{context}</p>}
      </div>

      <span className="region-card__go" aria-hidden="true">
        <ArrowRight size={16} />
      </span>
    </Link>
  )
}
