import type { StayFacilityGroup } from '../../lib/stayDetail'
import StayIcon from './StayIcon'
import './StayFacilitiesSection.css'

export default function StayFacilitiesSection({
  groups,
  stayName,
  score,
  scoreScale,
}: {
  groups: StayFacilityGroup[]
  stayName: string
  score: number
  scoreScale: 5 | 10
}) {
  if (groups.length === 0) return null

  return (
    <section className="sd-facilities" id="stay-facilities" aria-labelledby="stay-facilities-title">
      <div className="sd-facilities-heading">
        <div>
          <h2 id="stay-facilities-title">Facilities of {stayName}</h2>
          <p>
            Guest score for facilities: <b>{score.toFixed(1)}/{scoreScale === 10 ? 10 : 5}</b>.
            Facilities are curated while live content feeds are connected.
          </p>
        </div>
      </div>

      <div className="sd-facilities-grid">
        {groups.map((group) => (
          <div className="sd-facility-group" key={group.id}>
            <h3>
              <span className="sd-facility-group-icon" aria-hidden="true">
                <StayIcon icon={group.icon} size={17} />
              </span>
              {group.title}
            </h3>
            <ul>
              {group.items.map((item) => (
                <li key={item}>
                  <span className="sd-facility-check" aria-hidden="true">✓</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
