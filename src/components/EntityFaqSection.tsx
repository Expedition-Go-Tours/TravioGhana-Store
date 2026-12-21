import type { FaqItem } from '../lib/entityContent'

interface EntityFaqSectionProps {
  faqs: FaqItem[]
  title?: string
  className?: string
}

/** Visible FAQ block; copy matches the FAQPage JSON-LD emitted on the same page. */
export default function EntityFaqSection({
  faqs,
  title = 'Frequently asked questions',
  className,
}: EntityFaqSectionProps) {
  if (!faqs || faqs.length === 0) return null
  return (
    <section className={className} aria-label={title}>
      <h2>{title}</h2>
      <dl className="entity-faq">
        {faqs.map((faq) => (
          <div key={faq.question} className="entity-faq__item">
            <dt>{faq.question}</dt>
            <dd>{faq.answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
