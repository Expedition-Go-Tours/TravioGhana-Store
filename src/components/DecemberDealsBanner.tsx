import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'
import { isCampaignLive, type DecemberDealsConfig } from '../lib/decemberDeals'
import { useCountdown } from '../hooks/useCountdown'
import { useDecemberDealsConfig } from '../hooks/useDecemberDeals'
import './DecemberDealsBanner.css'

/** UTC date label so the campaign end reads as 10 January 2027 everywhere. */
function formatEndDate(endDate: string): string {
  return new Date(endDate).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Seasonal sticky promo band under the homepage hero. Shown only on the main
 * homepage while the Massive December Deals campaign is live; the end date
 * comes from the shared `/travioghana/deals/december` config (bundled fallback on error),
 * so extending the campaign updates the timer, copy and visibility together.
 */
export default function DecemberDealsBanner() {
  const { config } = useDecemberDealsConfig()
  if (!isCampaignLive(config)) return null
  return <LiveDecemberDealsBanner config={config} />
}

function LiveDecemberDealsBanner({ config }: { config: DecemberDealsConfig }) {
  const [ended, setEnded] = useState(false)
  if (ended) return null

  const endLabel = formatEndDate(config.campaign.endDate)

  return (
    <section className="ddb" aria-label="TravioGhana Massive December Deals">
      <div className="ddb-inner">
        <div className="ddb-copy">
          <span className="ddb-badge">
            <Sparkles size={13} aria-hidden="true" /> Massive December Deals
          </span>
          <p className="ddb-title">
            Four signature experiences. Extra savings when you combo.
          </p>
          <p className="ddb-sub">
            Cape Coast &amp; Kakum, Accra City, Shai Hills and Boti Falls — December Sale
            prices, and when you book all four, unlock 3% off your next other Expedition-Go Tours
            tour with the same email. Ends {endLabel}.
          </p>
        </div>

        {/* The ticking state lives inside BannerCountdown so each second only
            updates the four numbers — not the sticky shell, copy or CTA. */}
        <BannerCountdown
          endDate={config.campaign.endDate}
          endLabel={endLabel}
          onEnded={setEnded}
        />

        <Link to="/december-deals" className="ddb-cta" aria-label="See the December deals">
          <span className="ddb-cta-long">See the December deals</span>
          <span className="ddb-cta-short">See deals</span>
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}

function BannerCountdown({
  endDate,
  endLabel,
  onEnded,
}: {
  endDate: string
  endLabel: string
  onEnded: (ended: boolean) => void
}) {
  const { days, hours, minutes, seconds, ended } = useCountdown(endDate)

  useEffect(() => {
    if (ended) onEnded(true)
  }, [ended, onEnded])

  if (ended) return null

  const tiles = [
    { label: 'Days', value: days },
    { label: 'Hours', value: hours },
    { label: 'Mins', value: minutes },
    { label: 'Secs', value: seconds },
  ]

  return (
    <div className="ddb-timer-wrap">
      <span className="ddb-timer-kicker">Sale ends in</span>
      <div
        className="ddb-timer"
        role="timer"
        aria-label={`Time left in the December Deals sale — ends ${endLabel}`}
      >
        {tiles.map((tile) => (
          <div className="ddb-timer-tile" key={tile.label}>
            <span className="ddb-timer-value">{String(tile.value).padStart(2, '0')}</span>
            <span className="ddb-timer-unit">{tile.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
