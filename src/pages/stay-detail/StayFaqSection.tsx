import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, HelpCircle, MessageSquare } from 'lucide-react'
import type { StayFaq } from '../../lib/stayDetail'
import './StayFaqSection.css'

export default function StayFaqSection({ faqs }: { faqs: StayFaq[] }) {
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null)

  if (faqs.length === 0) return null

  return (
    <section className="sd-faq" id="stay-faqs" aria-labelledby="stay-faqs-title">
      <div className="sd-faq-heading">
        <div>
          <h2 id="stay-faqs-title">Travellers are asking</h2>
          <p>Answers generated from this property&apos;s facilities, live rate and policies.</p>
        </div>
      </div>

      <div className="sd-faq-grid">
        <div className="sd-faq-list">
          {faqs.map((faq, index) => {
            const isExpanded = expandedFaq === faq.question
            const questionId = `stay-faq-question-${index}`
            const answerId = `stay-faq-answer-${index}`

            return (
              <div className={`sd-faq-item${isExpanded ? ' is-open' : ''}`} key={faq.question}>
                <button
                  type="button"
                  id={questionId}
                  className="sd-faq-question"
                  onClick={() => setExpandedFaq(isExpanded ? null : faq.question)}
                  aria-expanded={isExpanded}
                  aria-controls={answerId}
                >
                  <HelpCircle size={18} aria-hidden="true" />
                  <span>{faq.question}</span>
                  <motion.span
                    className="sd-faq-chevron"
                    aria-hidden="true"
                    animate={{ rotate: isExpanded ? 180 : 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <ChevronDown size={18} />
                  </motion.span>
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      id={answerId}
                      role="region"
                      aria-labelledby={questionId}
                      className="sd-faq-answer"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: 'easeInOut' }}
                    >
                      <p>{faq.answer}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>

        <aside className="sd-faq-ask">
          <span className="sd-faq-ask-icon" aria-hidden="true">
            <MessageSquare size={24} />
          </span>
          <h3>Still looking?</h3>
          <p>We have an instant answer to most questions, or our local team can help.</p>
          <Link to="/contact-us" className="sd-faq-ask-link">
            Ask a question
          </Link>
        </aside>
      </div>
    </section>
  )
}
