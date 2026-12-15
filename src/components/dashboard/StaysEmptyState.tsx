import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BedDouble } from 'lucide-react'
import './StaysEmptyState.css'

export type StaysEmptyContext =
  | 'bookings'
  | 'wishlist'
  | 'reviews'
  | 'notifications'
  | 'chat'

const COPY: Record<
  StaysEmptyContext,
  { eyebrow: string; title: string; description: string; primary: { label: string; to: string }; secondary?: { label: string; to: string } }
> = {
  bookings: {
    eyebrow: 'Stay bookings',
    title: 'No stay bookings yet',
    description:
      'When you reserve a room, your booking confirmation, payment details and check-in information will live here.',
    primary: { label: 'Browse stays', to: '/stays' },
  },
  wishlist: {
    eyebrow: 'Saved stays',
    title: 'No saved stays yet',
    description:
      'Tap the heart on any stay to keep it here for your next trip.',
    primary: { label: 'Browse stays', to: '/stays' },
  },
  reviews: {
    eyebrow: 'Stay reviews',
    title: 'No stay reviews yet',
    description:
      'After you check out, share your stay experience to help other travellers choose with confidence.',
    primary: { label: 'Browse stays', to: '/stays' },
    secondary: { label: 'My stay bookings', to: '/stays/bookings' },
  },
  notifications: {
    eyebrow: 'Stay updates',
    title: 'No stay updates yet',
    description:
      'Booking confirmations, payment reminders and cancellation updates for your stays will appear here.',
    primary: { label: 'Browse stays', to: '/stays' },
    secondary: { label: 'My stay bookings', to: '/stays/bookings' },
  },
  chat: {
    eyebrow: 'Stay messages',
    title: 'No stay conversations yet',
    description:
      'Message a property from a stay booking to ask about check-in, rooms or your reservation.',
    primary: { label: 'My stay bookings', to: '/stays/bookings' },
    secondary: { label: 'Browse stays', to: '/stays' },
  },
}

interface StaysEmptyStateProps {
  context: StaysEmptyContext
  title?: string
  description?: string
  actions?: ReactNode
  className?: string
  compact?: boolean
}

export default function StaysEmptyState({
  context,
  title,
  description,
  actions,
  className = '',
  compact = false,
}: StaysEmptyStateProps) {
  const copy = COPY[context]
  return (
    <section
      className={`stays-empty${compact ? ' stays-empty--compact' : ''} ${className}`.trim()}
      aria-label={copy.eyebrow}
    >
      <span className="stays-empty__icon" aria-hidden="true">
        <BedDouble size={compact ? 22 : 26} />
      </span>
      <p className="stays-empty__eyebrow">{copy.eyebrow}</p>
      <h3 className="stays-empty__title">{title || copy.title}</h3>
      <p className="stays-empty__text">{description || copy.description}</p>
      <div className="stays-empty__actions">
        {actions ?? (
          <>
            <Link className="stays-empty__cta stays-empty__cta--primary" to={copy.primary.to}>
              {copy.primary.label}
            </Link>
            {copy.secondary && (
              <Link className="stays-empty__cta" to={copy.secondary.to}>
                {copy.secondary.label}
              </Link>
            )}
          </>
        )}
      </div>
    </section>
  )
}
