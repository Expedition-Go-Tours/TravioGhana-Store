import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { useLocationSearch } from '../context/LocationSearchContext'
import './HistorySections.css'
import './RestaurantHistorySections.css'

/**
 * Restaurant counterpart to the tours "Recently searched" pills.
 *
 * Shown on restaurant home when no location is active, it lets a diner re-open
 * one of their two most recent place searches. Picking one goes to restaurant
 * results (rather than staying on home) because restaurant home is not
 * city-scoped the way the tours homepage is.
 */
export default function RestaurantHistorySections() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { hasActiveSearch, previousLocations, setLocation } = useLocationSearch()

  if (hasActiveSearch || previousLocations.length === 0) return null

  return (
    <section className="history-sections restaurant-history-sections">
      <div className="history-sections-container">
        <h2 className="history-sections-title">
          {t('sections.recentlySearched', { defaultValue: 'Recently searched' })}
        </h2>
        <div className="history-sections-cards">
          {previousLocations.map((location) => (
            <button
              key={location}
              type="button"
              className="history-sections-card"
              onClick={() => {
                setLocation(location)
                navigate(`/restaurants?q=${encodeURIComponent(location)}`)
              }}
            >
              <MapPin size={18} className="history-sections-card-icon" />
              <span className="history-sections-card-label">{location}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
