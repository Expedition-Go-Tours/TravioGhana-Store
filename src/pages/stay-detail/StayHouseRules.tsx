import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, Info } from 'lucide-react'
import type { StayHouseRule } from '../../lib/stayDetail'
import StayIcon from './StayIcon'
import './StayHouseRules.css'

export default function StayHouseRules({
  rules,
  stayName,
  liveApiStay = false,
}: {
  rules: StayHouseRule[]
  stayName: string
  liveApiStay?: boolean
}) {
  const [finePrintOpen, setFinePrintOpen] = useState(false)
  const reduceMotion = useReducedMotion()

  return (
    <section className="sd-house-rules" id="stay-house-rules" aria-labelledby="stay-house-rules-title">
      <div className="sd-house-rules-heading">
        <div>
          <h2 id="stay-house-rules-title">House rules</h2>
          <p>{stayName} takes special requests — add them in the next step of your Travio request.</p>
        </div>
      </div>

      <div className="sd-house-rules-card">
        {rules.map((rule) => (
          <div className="sd-house-rule" key={rule.id}>
            <div className="sd-house-rule-label">
              <span className="sd-house-rule-icon" aria-hidden="true">
                <StayIcon icon={rule.icon} size={18} />
              </span>
              <span>{rule.label}</span>
            </div>
            <div className="sd-house-rule-value">
              <p>{rule.value}</p>
              {rule.note && <span>{rule.note}</span>}
            </div>
          </div>
        ))}
      </div>

      <div className={`sd-fine-print${finePrintOpen ? ' is-open' : ''}`}>
        <button
          type="button"
          id="stay-fine-print-toggle"
          className="sd-fine-print-summary"
          aria-expanded={finePrintOpen}
          aria-controls="stay-fine-print-body"
          onClick={() => setFinePrintOpen((current) => !current)}
        >
          <Info size={18} aria-hidden="true" />
          The fine print
          <motion.span
            className="sd-fine-print-chevron"
            aria-hidden="true"
            animate={{ rotate: finePrintOpen ? 180 : 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
          >
            <ChevronDown size={18} />
          </motion.span>
        </button>

        <AnimatePresence initial={false}>
          {finePrintOpen && (
            <motion.div
              id="stay-fine-print-body"
              role="region"
              aria-labelledby="stay-fine-print-toggle"
              className="sd-fine-print-anim"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.3, ease: 'easeInOut' }}
            >
              <div className="sd-fine-print-body">
                {liveApiStay ? (
                  <>
                    <p>
                      This page uses Travio Ghana property content and the Travio Ghana rate for your
                      selected dates. The property confirms the room, final rate and policies before
                      payment.
                    </p>
                    <p>
                      Photos, descriptions and facilities are provided by Travio Ghana. Rates and
                      availability are confirmed by the property before payment.
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      This page combines curated Travio Ghana content with live Booking.com rates and
                      availability for your selected dates. The property confirms the room, final rate and
                      policies before payment.
                    </p>
                    <p>
                      Photos, descriptions, facilities and review cards remain illustrative until partner
                      inventory feeds are connected. Approximate distances and category scores are shown for
                      guidance only.
                    </p>
                    <p>
                      Live rate and availability data are provided by Booking.com via SerpApi. Booking.com
                      remains the source of its own listing data; Travio Ghana is not the merchant of record
                      for Booking.com rates.
                    </p>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  )
}
