import type { StayHighlight } from '../../lib/stayDetail'
import StayIcon from './StayIcon'
import './StayHighlights.css'

export default function StayHighlights({ highlights }: { highlights: StayHighlight[] }) {
  if (highlights.length === 0) return null

  return (
    <section className="sd-highlights" aria-labelledby="stay-highlights-title">
      <h2 id="stay-highlights-title">Property highlights</h2>
      <div className="sd-highlights-grid">
        {highlights.map((highlight) => (
          <div className="sd-highlight" key={`${highlight.title}-${highlight.subtitle}`}>
            <span className="sd-highlight-icon" aria-hidden="true">
              <StayIcon icon={highlight.icon} size={20} />
            </span>
            <div className="sd-highlight-copy">
              <span className="sd-highlight-title">{highlight.title}</span>
              <span className="sd-highlight-subtitle">{highlight.subtitle}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
