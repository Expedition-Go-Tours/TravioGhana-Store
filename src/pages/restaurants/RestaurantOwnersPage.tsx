import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  Clock3,
  Image,
  MapPin,
  MessageSquareText,
  PenLine,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  UtensilsCrossed,
} from 'lucide-react'
import { toast } from 'sonner'
import SEO from '../../components/SEO'
import Footer from '../../components/Footer'
import OptimizedImage from '../../components/shared/OptimizedImage'
import { useAuthUser } from '../../hooks/useAuthUser'
import { useAuthContext } from '../../context/AuthContext'
import { useRestaurantVenuePage } from '../../hooks/useRestaurantVenues'
import { useSubmitRestaurantDraft } from '../../hooks/useRestaurantActions'
import { locationText, priceLabel } from './RestaurantPageBits'
import '../RestaurantsPage.css'
import './RestaurantPages.css'
import './RestaurantOwnerPages.css'

const PRICE_OPTIONS = [
  { value: 1, label: '₵ Budget' },
  { value: 2, label: '₵₵ Mid-range' },
  { value: 3, label: '₵₵₵ Upscale' },
  { value: 4, label: '₵₵₵₵ Fine dining' },
] as const

function useDebounced(value: string, delay = 280) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(id)
  }, [value, delay])
  return debounced
}

function normalizeList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

type DraftStep = 'identity' | 'details' | 'review'

const STEPS: { key: DraftStep; label: string; title: string; hint: string }[] = [
  { key: 'identity', label: '01', title: 'The restaurant', hint: 'Name, location and what you serve.' },
  { key: 'details', label: '02', title: 'Your connection', hint: 'How we can verify you represent the business.' },
  { key: 'review', label: '03', title: 'Review & submit', hint: 'Confirm the details before sending for review.' },
]

export default function RestaurantOwnersPage() {
  const user = useAuthUser()
  const { promptSignIn } = useAuthContext()
  const submitDraft = useSubmitRestaurantDraft()

  const [query, setQuery] = useState('')
  const debouncedQuery = useDebounced(query.trim())
  const search = useRestaurantVenuePage(
    { q: debouncedQuery || undefined, limit: 6, sort: 'rating', page: 1 },
    { enabled: debouncedQuery.length >= 2 },
  )

  const [showDraft, setShowDraft] = useState(false)
  const [step, setStep] = useState<DraftStep>('identity')
  const [submittedVenue, setSubmittedVenue] = useState<{ name: string; slug: string } | null>(null)
  const [duplicate, setDuplicate] = useState<{ id: string; slug: string; name: string; city?: string | null; status?: string } | null>(null)

  // draft fields
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [region, setRegion] = useState('')
  const [addressLine, setAddressLine] = useState('')
  const [neighbourhood, setNeighbourhood] = useState('')
  const [cuisines, setCuisines] = useState('')
  const [priceBand, setPriceBand] = useState<number | ''>('')
  const [mealTypes, setMealTypes] = useState('')
  const [description, setDescription] = useState('')
  const [phone, setPhone] = useState('')
  const [website, setWebsite] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [role, setRole] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [message, setMessage] = useState('')
  const [evidenceUrl, setEvidenceUrl] = useState('')
  const [honeypot, setHoneypot] = useState('')


  const results = search.data?.venues ?? []
  const showResults = debouncedQuery.length >= 2
  const stepIndex = STEPS.findIndex((s) => s.key === step)

  const identityReady = name.trim().length >= 2 && city.trim().length >= 2
  const detailsReady = (contactEmail || user?.email || '').trim().length > 3 && message.trim().length >= 10

  const openDraft = () => {
    setShowDraft(true)
    setDuplicate(null)
    if (query.trim() && !name) setName(query.trim())
    window.requestAnimationFrame(() => {
      document.getElementById('rvo-draft')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const goToDetails = (e: FormEvent) => {
    e.preventDefault()
    if (!identityReady) {
      toast.error('Add the restaurant name and city to continue.')
      return
    }
    setStep('details')
  }

  const goToReview = (e: FormEvent) => {
    e.preventDefault()
    if (!user) {
      promptSignIn('/restaurants/own')
      return
    }
    if (!detailsReady) {
      toast.error('Add a contact email and a short note so we can verify your request.')
      return
    }
    setDuplicate(null)
    setStep('review')
  }

  const submit = async () => {
    if (!user) {
      promptSignIn('/restaurants/own')
      return
    }
    try {
      const res = await submitDraft.mutateAsync({
        name: name.trim(),
        city: city.trim(),
        region: region.trim() || undefined,
        addressLine: addressLine.trim() || undefined,
        neighbourhood: neighbourhood.trim() || undefined,
        cuisines: normalizeList(cuisines),
        dietary: [],
        amenities: [],
        mealTypes: normalizeList(mealTypes),
        priceBand: priceBand === '' ? undefined : Number(priceBand),
        phone: phone.trim() || undefined,
        website: website.trim() || undefined,
        description: description.trim() || undefined,
        businessName: businessName.trim() || undefined,
        role: role.trim() || undefined,
        contactEmail: (contactEmail || user.email || '').trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        message: message.trim(),
        evidenceUrl: evidenceUrl.trim() || undefined,
        honeypot: honeypot || undefined,
      })
      setSubmittedVenue({ name: res.venue.name, slug: res.venue.slug })
      toast.success('Listing submitted. We’ll review it before it goes live.')
    } catch (error) {
      const err = error as Error & { details?: { venue?: { id: string; slug: string; name: string; city?: string | null; status?: string } }; code?: string }
      const details = err.details
      if (details?.venue) {
        setDuplicate(details.venue)
        setStep('identity')
      }
      toast.error(err instanceof Error ? err.message : 'We could not submit your listing.')
    }
  }

  const summaryRows = useMemo(
    () =>
      [
        { label: 'Restaurant', value: name.trim() },
        { label: 'City', value: [city.trim(), region.trim()].filter(Boolean).join(', ') },
        { label: 'Address', value: [addressLine.trim(), neighbourhood.trim()].filter(Boolean).join(', ') },
        { label: 'Cuisines', value: cuisines.trim() },
        { label: 'Price', value: PRICE_OPTIONS.find((o) => o.value === priceBand)?.label || '' },
        { label: 'Contact', value: (contactEmail || user?.email || '').trim() },
        { label: 'Your role', value: role.trim() },
      ].filter((row) => row.value),
    [name, city, region, addressLine, neighbourhood, cuisines, priceBand, contactEmail, user?.email, role],
  )

  return (
    <div className="restaurants-page">
      <SEO
        title="List your restaurant on Travio"
        description="Own a restaurant in Ghana? Claim your listing or submit your restaurant for review and reach diners across Ghana on Travio."
        canonical="https://www.travioghana.com/restaurants/own"
      />
      <main className="restaurants-page__main rvo-page">
        <nav className="rh-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <ChevronRight size={13} aria-hidden="true" />
          <Link to="/restaurants">Restaurants</Link>
          <ChevronRight size={13} aria-hidden="true" />
          <span>List your restaurant</span>
        </nav>

        <header className="rvo-hero">
          <div>
            <span className="rvo-eyebrow">For restaurant owners</span>
            <h1>Put your restaurant in front of diners across Ghana.</h1>
            <p>
              Claim an existing listing or add your restaurant for review. Once verified, you can
              manage the details diners see — photos, menu, hours, and replies to reviews.
            </p>
          </div>
          <aside className="rvo-hero__note">
            <span>
              <ShieldCheck size={17} aria-hidden="true" />
            </span>
            <div>
              <strong>Verified before it goes live</strong>
              <small>Every new listing is reviewed by a person. Submitting never publishes it.</small>
            </div>
          </aside>
        </header>

        <section className="rvo-find" aria-labelledby="rvo-find-heading">
          <div className="rvo-section__head">
            <span className="rvo-step">01</span>
            <div>
              <h2 id="rvo-find-heading">Find your restaurant</h2>
              <p>Search the Travio restaurant directory. If it’s already listed, you can claim it in minutes.</p>
            </div>
          </div>

          <label className="rvo-search" htmlFor="rvo-restaurant-search">
            <Search size={18} aria-hidden="true" />
            <input
              id="rvo-restaurant-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by restaurant name"
              autoComplete="off"
            />
          </label>

          {showResults && (
            <div className="rvo-results" aria-live="polite">
              {search.isPending && <div className="restaurant-skeleton" style={{ height: 72 }} />}
              {!search.isPending && results.length === 0 && (
                <div className="rvo-results__empty">
                  <p>
                    <strong>No listing found for “{debouncedQuery}”.</strong> If your restaurant isn’t on
                    Travio yet, you can add it below.
                  </p>
                  <button type="button" className="rvo-link-btn" onClick={openDraft}>
                    Add my restaurant <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
              {results.map((venue) => {
                const photo = venue.coverPhoto || venue.photos?.[0] || null
                return (
                  <article key={venue.id} className="rvo-result">
                    {photo ? (
                      <OptimizedImage src={photo} alt="" width={96} height={72} fit="crop" />
                    ) : (
                      <span className="rvo-result__placeholder" aria-hidden="true">
                        <Store size={20} />
                      </span>
                    )}
                    <div className="rvo-result__copy">
                      <strong>{venue.name}</strong>
                      <span>
                        <MapPin size={12} aria-hidden="true" /> {locationText(venue) || 'Ghana'}
                        {venue.priceBand ? ` · ${priceLabel(venue.priceBand)}` : ''}
                      </span>
                    </div>
                    <Link className="rvo-result__cta" to={`/restaurants/${venue.slug}/claim`}>
                      Claim this listing <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </article>
                )
              })}
            </div>
          )}

          <div className="rvo-find__alt">
            <p>
              <strong>Not listed yet?</strong> Add your restaurant and we’ll review it before publishing.
            </p>
            <button type="button" className="rvo-link-btn" onClick={openDraft}>
              Add my restaurant <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </section>

        <section className="rvo-benefits" aria-label="What you get">
          <article className="rvo-benefit">
            <span className="rvo-benefit__icon"><BadgeCheck size={20} aria-hidden="true" /></span>
            <h3>A verified listing</h3>
            <p>Your name, location and contact details, shown clearly to diners looking for where to eat.</p>
          </article>
          <article className="rvo-benefit">
            <span className="rvo-benefit__icon"><Image size={20} aria-hidden="true" /></span>
            <h3>Photos & menu</h3>
            <p>Show your space and what you serve. Add photos and a menu diners can browse before they visit.</p>
          </article>
          <article className="rvo-benefit">
            <span className="rvo-benefit__icon"><MessageSquareText size={20} aria-hidden="true" /></span>
            <h3>Reply to reviews</h3>
            <p>Respond to diners in your own voice and keep your reputation in your hands.</p>
          </article>
          <article className="rvo-benefit">
            <span className="rvo-benefit__icon"><Sparkles size={20} aria-hidden="true" /></span>
            <h3>Offers & visibility</h3>
            <p>Highlight specials and make it easier for people nearby to choose you.</p>
          </article>
        </section>

        {showDraft && (
          <section className="rvo-draft" id="rvo-draft" aria-labelledby="rvo-draft-heading">
            <div className="rvo-layout">
              <div className="rvo-form">
                <div className="rvo-section__head">
                  <span className="rvo-step" aria-hidden="true"><UtensilsCrossed size={14} /></span>
                  <div>
                    <h2 id="rvo-draft-heading">Add your restaurant</h2>
                    <p>Tell us about the restaurant and how to verify you. We’ll review it before it goes live.</p>
                  </div>
                </div>

                {submittedVenue ? (
                  <div className="rvo-state rvo-state--success">
                    <BadgeCheck size={22} aria-hidden="true" />
                    <h2>We’ve received your listing</h2>
                    <p>
                      <strong>{submittedVenue.name}</strong> is under review. We’ll check the details and
                      publish it once it’s verified. You can add photos and more details from your owner tools
                      while you wait.
                    </p>
                    <Link to="/restaurants/manage">Go to owner tools</Link>
                  </div>
                ) : (
                  <>
                    <ol className="rvo-steps" aria-label="Progress">
                      {STEPS.map((s, i) => (
                        <li key={s.key} className={i === stepIndex ? 'is-current' : i < stepIndex ? 'is-done' : ''}>
                          <span>{s.label}</span>
                          {s.title}
                        </li>
                      ))}
                    </ol>

                    {duplicate && (
                      <div className="rvo-state rvo-state--pending" role="alert">
                        <strong>This restaurant may already be listed.</strong>
                        <span>
                          {duplicate.status === 'ACTIVE'
                            ? 'You can claim the existing listing instead of creating a new one.'
                            : 'A listing for this restaurant is already being reviewed.'}
                        </span>
                        {duplicate.status === 'ACTIVE' && duplicate.slug && (
                          <Link to={`/restaurants/${duplicate.slug}/claim`}>Claim “{duplicate.name}”</Link>
                        )}
                      </div>
                    )}

                    {step === 'identity' && (
                      <form className="rvo-form" onSubmit={goToDetails}>
                        <section className="rvo-section">
                          <div className="rvo-section__head">
                            <span className="rvo-step">01</span>
                            <div>
                              <h2>Restaurant details</h2>
                              <p>The basics diners use to find you.</p>
                            </div>
                          </div>
                          <label>
                            Restaurant name *
                            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={160} required placeholder="e.g. Buka Restaurant" />
                          </label>
                          <div className="rvo-row">
                            <label>
                              City / town *
                              <input value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} required placeholder="e.g. Accra" />
                            </label>
                            <label>
                              Region
                              <input value={region} onChange={(e) => setRegion(e.target.value)} maxLength={80} placeholder="e.g. Greater Accra" />
                            </label>
                          </div>
                          <div className="rvo-row">
                            <label>
                              Address / area
                              <input value={addressLine} onChange={(e) => setAddressLine(e.target.value)} maxLength={200} placeholder="Street or landmark" />
                            </label>
                            <label>
                              Neighbourhood
                              <input value={neighbourhood} onChange={(e) => setNeighbourhood(e.target.value)} maxLength={120} placeholder="e.g. Osu" />
                            </label>
                          </div>
                        </section>

                        <section className="rvo-section">
                          <div className="rvo-section__head">
                            <span className="rvo-step">02</span>
                            <div>
                              <h2>What you serve</h2>
                              <p>Help diners know what to expect. You can refine this later.</p>
                            </div>
                          </div>
                          <div className="rvo-row">
                            <label>
                              Cuisines
                              <input value={cuisines} onChange={(e) => setCuisines(e.target.value)} maxLength={200} placeholder="Ghanaian, Seafood, Grill" />
                              <small>Separate with commas.</small>
                            </label>
                            <label>
                              Price range
                              <select value={priceBand} onChange={(e) => setPriceBand(e.target.value ? Number(e.target.value) : '')}>
                                <option value="">Select a range</option>
                                {PRICE_OPTIONS.map((o) => (
                                  <option key={o.value} value={o.value}>{o.label}</option>
                                ))}
                              </select>
                            </label>
                          </div>
                          <div className="rvo-row">
                            <label>
                              Meal types
                              <input value={mealTypes} onChange={(e) => setMealTypes(e.target.value)} maxLength={120} placeholder="Breakfast, Lunch, Dinner" />
                            </label>
                            <label>
                              Phone number
                              <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} placeholder="+233..." inputMode="tel" />
                            </label>
                          </div>
                          <label>
                            Website or social page
                            <input value={website} onChange={(e) => setWebsite(e.target.value)} maxLength={500} placeholder="https://" inputMode="url" />
                          </label>
                          <label>
                            Short description
                            <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={3000} rows={4} placeholder="What makes your restaurant worth a visit?" />
                          </label>
                          {/* honeypot */}
                          <label className="rvo-hp" aria-hidden="true" tabIndex={-1}>
                            Website
                            <input value={honeypot} onChange={(e) => setHoneypot(e.target.value)} tabIndex={-1} autoComplete="off" />
                          </label>
                        </section>

                        <div className="rvo-submit">
                          <span><ShieldCheck size={15} aria-hidden="true" /> Saved details are reviewed before the listing goes live.</span>
                          <button type="submit">Continue</button>
                        </div>
                      </form>
                    )}

                    {step === 'details' && (
                      <form className="rvo-form" onSubmit={goToReview}>
                        <section className="rvo-section">
                          <div className="rvo-section__head">
                            <span className="rvo-step">03</span>
                            <div>
                              <h2>Your connection</h2>
                              <p>We use this to confirm you represent the business. It’s never shown publicly.</p>
                            </div>
                          </div>
                          <div className="rvo-row">
                            <label>
                              Your role
                              <input value={role} onChange={(e) => setRole(e.target.value)} maxLength={80} placeholder="Owner, manager, marketing lead" />
                            </label>
                            <label>
                              Business / trading name
                              <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} maxLength={160} placeholder={name || 'Registered or trading name'} />
                            </label>
                          </div>
                          <div className="rvo-row">
                            <label>
                              Contact email *
                              <input type="email" value={contactEmail || user?.email || ''} onChange={(e) => setContactEmail(e.target.value)} maxLength={200} required placeholder="you@restaurant.com" />
                            </label>
                            <label>
                              Contact phone
                              <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} maxLength={40} placeholder="+233..." inputMode="tel" />
                            </label>
                          </div>
                          <label>
                            How can we verify this? *
                            <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} required rows={5} placeholder="Tell us your role and how we can confirm it — e.g. a business email, social page, or document we can check." />
                          </label>
                          <label>
                            Evidence link
                            <input value={evidenceUrl} onChange={(e) => setEvidenceUrl(e.target.value)} maxLength={500} placeholder="https://… (website, social profile, or document)" inputMode="url" />
                            <small>A link that shows you’re connected to the restaurant.</small>
                          </label>
                        </section>

                        <div className="rvo-submit">
                          <button type="button" className="rvo-btn-secondary" onClick={() => setStep('identity')}>Back</button>
                          <span />
                          <button type="submit">{user ? 'Review submission' : 'Sign in to continue'}</button>
                        </div>
                      </form>
                    )}

                    {step === 'review' && (
                      <div className="rvo-form">
                        <section className="rvo-section">
                          <div className="rvo-section__head">
                            <span className="rvo-step">04</span>
                            <div>
                              <h2>Review your submission</h2>
                              <p>Check the details. You’ll be able to edit the listing after it’s created.</p>
                            </div>
                          </div>
                          <dl className="rvo-summary">
                            {summaryRows.map((row) => (
                              <div key={row.label} className="rvo-summary__row">
                                <dt>{row.label}</dt>
                                <dd>{row.value}</dd>
                              </div>
                            ))}
                            {message.trim() && (
                              <div className="rvo-summary__row rvo-summary__row--full">
                                <dt>Verification note</dt>
                                <dd>{message.trim()}</dd>
                              </div>
                            )}
                          </dl>
                        </section>

                        <div className="rvo-submit">
                          <button type="button" className="rvo-btn-secondary" onClick={() => setStep('details')}>Back</button>
                          <span><Clock3 size={15} aria-hidden="true" /> Reviewed before it goes live.</span>
                          <button type="button" disabled={submitDraft.isPending} onClick={() => void submit()}>
                            {submitDraft.isPending ? 'Submitting…' : 'Submit for review'}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              <aside className="rvo-rail">
                <div className="rvo-card">
                  <div className="rvo-card__head">
                    <span className="rvo-card__icon"><ShieldCheck size={17} aria-hidden="true" /></span>
                    <div>
                      <h3>What happens next</h3>
                      <p>A real person reviews every submission.</p>
                    </div>
                  </div>
                  <ul className="rvo-unlock">
                    <li><PenLine size={17} aria-hidden="true" /> We check your details against the business.</li>
                    <li><BadgeCheck size={17} aria-hidden="true" /> If it checks out, your listing goes live.</li>
                    <li><Store size={17} aria-hidden="true" /> You manage photos, hours, menu and replies.</li>
                  </ul>
                </div>
                <div className="rvo-card rvo-card--muted">
                  <div className="rvo-card__head">
                    <span className="rvo-card__icon"><MapPin size={17} aria-hidden="true" /></span>
                    <div>
                      <h3>Already on Travio?</h3>
                      <p>Claim the existing listing instead of creating a new one.</p>
                    </div>
                  </div>
                  <button type="button" className="rvo-link-btn" onClick={() => { setShowDraft(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
                    Search for my restaurant <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </aside>
            </div>
          </section>
        )}

        <p className="rvo-audience-note">
          Run tours or experiences instead? <Link to="/supplier/list-experience">List an experience on Travio</Link>.
        </p>
      </main>
      <Footer />
    </div>
  )
}
