import { Link } from 'react-router-dom'
import { ChevronDown, HelpCircle, MessageSquare } from 'lucide-react'
import type { StayFaq } from '../../lib/stayDetail'
import './StayFaqSection.css'

export default function StayFaqSection({ faqs }: { faqs: StayFaq[] }) {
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
          {faqs.map((faq) => (
            <details className="sd-faq-item" key={faq.question}>
              <summary>
                <HelpCircle size={16} aria-hidden="true" />
                <span>{faq.question}</span>
                <ChevronDown size={16} className="sd-faq-chevron" aria-hidden="true" />
              </summary>
              <p>{faq.answer}</p>
            </details>
          ))}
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
