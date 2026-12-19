import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useBackNavigation } from '../hooks/useBackNavigation'
import VerticalSwitch from './VerticalSwitch'
import './BrowseResultsHeader.css'

const VERTICAL_LABELS = {
  tours: 'Tours & Activities',
  places: 'Places',
  restaurants: 'Restaurants',
} as const

const VERTICAL_FALLBACKS = {
  tours: '/',
  places: '/places',
  restaurants: '/restaurants',
} as const

interface BrowseResultsHeaderProps {
  vertical: keyof typeof VERTICAL_LABELS
  className?: string
}

/**
 * Shared header for the three catalogue results pages: breadcrumb + the
 * vertical tab switch in browse mode. Keeping it in one component makes the
 * three verticals line up and keeps tabs pointing at each vertical's filter
 * page instead of its landing page.
 */
export default function BrowseResultsHeader({ vertical, className }: BrowseResultsHeaderProps) {
  const goBack = useBackNavigation(VERTICAL_FALLBACKS[vertical])
  return (
    <div className={`browse-results-header${className ? ` ${className}` : ''}`}>
      <div className="browse-results-header__top">
        <button
          type="button"
          className="browse-results-back"
          onClick={goBack}
          aria-label="Go back"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back</span>
        </button>
        <nav className="browse-results-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{VERTICAL_LABELS[vertical]}</span>
        </nav>
      </div>
      <div className="browse-results-switch">
        <VerticalSwitch mode="browse" />
      </div>
    </div>
  )
}
